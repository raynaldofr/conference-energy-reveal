import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  ActiveTab,
  ConferenceParticipant,
  ConferenceSession,
  EnergyColorId,
  EnergyPulse,
} from './types/conference';
import {
  auth,
  getStandaloneBrowserUrl,
  isEmbeddedIframe,
  normalizeLocalhostIfNeeded,
  signInWithGoogle,
  signOutGoogle,
} from './firebase/firebase';
import {
  DEFAULT_SESSION_TEMPLATE,
  MAX_DELTA_PER_FLUSH,
  adminBoostEnergy,
  ensureMainSessionInitialized,
  ensureParticipantRegisteredForRound,
  getExistingPrivateProfile,
  isPrimaryOrganizerAdmin,
  sanitizeOrganization,
  sanitizeRealName,
  subscribeToMainSession,
  subscribeToMyCommitteeAccess,
  subscribeToRoundParticipants,
  subscribeToRoundPulses,
  syncPrivateProfile,
  transmitEnergyBatch,
} from './firebase/conferenceService';
import { playEnergyTapTone, playRevealCelebrationChord } from './utils/soundEffects';
import { ParticipantTransmitter } from './components/ParticipantTransmitter';
import { LogoRevealStage } from './components/LogoRevealStage';
import { LeaderboardRewards } from './components/LeaderboardRewards';
import { HostControlModal } from './components/HostControlModal';
import { AttendeeNameModal } from './components/AttendeeNameModal';

function resolveInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'transmit';
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  if (view === 'stage' || view === 'leaderboard' || view === 'transmit') {
    return view;
  }
  return 'transmit';
}

function readStoredColor(): EnergyColorId {
  if (typeof window === 'undefined') return 'gold';
  const v = window.localStorage.getItem('conf_energy_color');
  if (v === 'gold' || v === 'cyan' || v === 'crimson' || v === 'emerald' || v === 'amber') {
    return v;
  }
  return 'gold';
}

function readStoredEmote(): string {
  if (typeof window === 'undefined') return '⚡';
  return window.localStorage.getItem('conf_energy_emote') || '⚡';
}

export const App: React.FC = () => {
  const [requestedTab, setRequestedTab] = useState<ActiveTab>(resolveInitialTab);
  const [user, setUser] = useState<User | null>(null);
  const [isCommitteeMember, setIsCommitteeMember] = useState(false);

  const [session, setSession] = useState<ConferenceSession | null>(null);
  const [participants, setParticipants] = useState<ConferenceParticipant[]>([]);
  const [recentPulses, setRecentPulses] = useState<EnergyPulse[]>([]);

  const [realName, setRealName] = useState('Peserta CAC Tegal');
  const [organization, setOrganization] = useState('');
  const [selectedColorId, setSelectedColorId] = useState<EnergyColorId>(readStoredColor);
  const [selectedEmote, setSelectedEmote] = useState<string>(readStoredEmote);

  const [pendingEnergy, setPendingEnergy] = useState(0);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showHostModal, setShowHostModal] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [isFirstNameSetup, setIsFirstNameSetup] = useState(false);
  const [videoPreviewRequest, setVideoPreviewRequest] = useState<{
    seq: number;
    phase: 'finale' | 'loop';
  } | null>(null);

  const [authBannerMsg, setAuthBannerMsg] = useState<string | null>(null);
  const [showStandaloneLink, setShowStandaloneLink] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isEmbeddedIframe() : false
  );

  const pendingClicksRef = useRef(0);
  const isFlushingRef = useRef(false);
  const tapStreakRef = useRef(0);
  const celebratedRoundRef = useRef<number | null>(null);
  const realNameRef = useRef(realName);
  const organizationRef = useRef(organization);
  const colorIdRef = useRef<EnergyColorId>(selectedColorId);
  const emoteRef = useRef<string>(selectedEmote);
  const roundNumberRef = useRef(1);

  useEffect(() => {
    realNameRef.current = realName;
  }, [realName]);

  useEffect(() => {
    organizationRef.current = organization;
  }, [organization]);

  useEffect(() => {
    colorIdRef.current = selectedColorId;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('conf_energy_color', selectedColorId);
    }
  }, [selectedColorId]);

  useEffect(() => {
    emoteRef.current = selectedEmote;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('conf_energy_emote', selectedEmote);
    }
  }, [selectedEmote]);

  useEffect(() => {
    normalizeLocalhostIfNeeded();
  }, []);

  // Strict Role Separation: Non-committee attendees ALWAYS stay on 'transmit' (Pure Share Energy UX)
  const activeTab: ActiveTab = isCommitteeMember ? requestedTab : 'transmit';

  const effectiveSession: ConferenceSession = useMemo(() => {
    if (session) {
      const isLegacyTitle = session.eventTitle === 'Grand Conference Energy Reveal';
      const isLegacyLabel = session.logoLabel === 'CONFERENCE 2026';
      const hasLegacyOpaqueLogo =
        session.logoType === 'custom' &&
        (session.logoCustomUrl.startsWith('data:image/jpeg') ||
          session.logoCustomUrl.startsWith('data:image/webp'));
      return {
        ...session,
        eventTitle: isLegacyTitle ? DEFAULT_SESSION_TEMPLATE.eventTitle : session.eventTitle,
        eventSubtitle: isLegacyTitle
          ? DEFAULT_SESSION_TEMPLATE.eventSubtitle
          : session.eventSubtitle,
        logoLabel: isLegacyLabel ? DEFAULT_SESSION_TEMPLATE.logoLabel : session.logoLabel,
        logoType: hasLegacyOpaqueLogo ? 'preset' : session.logoType,
        logoCustomUrl: hasLegacyOpaqueLogo ? '' : session.logoCustomUrl,
      };
    }
    const now = new Date().toISOString();
    return {
      ...DEFAULT_SESSION_TEMPLATE,
      hostUid: user?.uid || '',
      hostName: sanitizeRealName(user?.displayName),
      createdAt: now,
      updatedAt: now,
    };
  }, [session, user]);

  useEffect(() => {
    roundNumberRef.current = effectiveSession.roundNumber;
  }, [effectiveSession.roundNumber]);

  // Gate all Firestore subscriptions strictly inside onAuthStateChanged
  useEffect(() => {
    if (!auth) return;

    let unsubSession: (() => void) | null = null;
    let unsubCommittee: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubSession?.();
      unsubSession = null;
      unsubCommittee?.();
      unsubCommittee = null;

      setUser(currentUser);

      if (!currentUser) {
        setIsCommitteeMember(false);
        setSession(null);
        setParticipants([]);
        setRecentPulses([]);
        setPendingEnergy(0);
        pendingClicksRef.current = 0;
        setShowNameModal(false);
        return;
      }

      setAuthBannerMsg(null);
      const fallbackGmailName = sanitizeRealName(currentUser.displayName);
      setRealName(fallbackGmailName);

      // Subscribe to committee capability status (reimundoraynaldo@gmail.com or added panitia email)
      unsubCommittee = subscribeToMyCommitteeAccess(currentUser, (allowed) => {
        setIsCommitteeMember(allowed);
      });

      try {
        await ensureMainSessionInitialized(currentUser);
        const existingProfile = await getExistingPrivateProfile(currentUser);
        const confirmStorageKey = `conf_name_confirmed_${currentUser.uid}`;
        const hasConfirmedLocally =
          typeof window !== 'undefined' &&
          window.localStorage.getItem(confirmStorageKey) === '1';

        if (existingProfile) {
          setRealName(existingProfile.realName);
          setOrganization(existingProfile.organization);
          if (!hasConfirmedLocally && !isPrimaryOrganizerAdmin(currentUser)) {
            setIsFirstNameSetup(true);
            setShowNameModal(true);
          }
        } else {
          const createdProfile = await syncPrivateProfile(currentUser);
          if (createdProfile) {
            setRealName(createdProfile.realName);
            setOrganization(createdProfile.organization);
          }
          // Prompt non-admin attendee right after first Gmail login to confirm/fill their Real Name!
          if (!isPrimaryOrganizerAdmin(currentUser)) {
            setIsFirstNameSetup(true);
            setShowNameModal(true);
          }
        }
      } catch (err) {
        setAuthBannerMsg(
          err instanceof Error ? err.message : 'Gagal menyinkronkan profil peserta.'
        );
      }

      unsubSession = subscribeToMainSession(
        (liveSession) => {
          setSession(liveSession);
        },
        (err) => setAuthBannerMsg(err.message)
      );
    });

    return () => {
      unsubSession?.();
      unsubCommittee?.();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const activeRound = session?.roundNumber ?? 1;

    const unsubParticipants = subscribeToRoundParticipants(
      activeRound,
      (list) => setParticipants(list),
      (err) => setAuthBannerMsg(err.message)
    );

    const unsubPulses = subscribeToRoundPulses(
      activeRound,
      (pulses) => setRecentPulses(pulses),
      (err) => setAuthBannerMsg(err.message)
    );

    return () => {
      unsubParticipants();
      unsubPulses();
    };
  }, [user, session?.roundNumber]);

  const flushPendingEnergy = useCallback(async () => {
    if (!user || isFlushingRef.current || pendingClicksRef.current <= 0) return;

    isFlushingRef.current = true;
    const chunk = Math.min(MAX_DELTA_PER_FLUSH, pendingClicksRef.current);
    pendingClicksRef.current -= chunk;
    setPendingEnergy(pendingClicksRef.current);

    try {
      await transmitEnergyBatch({
        user,
        roundNumber: roundNumberRef.current,
        realName: realNameRef.current,
        organization: organizationRef.current,
        energyDelta: chunk,
        clickDelta: chunk,
        colorId: colorIdRef.current,
        emote: emoteRef.current,
      });
    } catch (err) {
      pendingClicksRef.current += chunk;
      setPendingEnergy(pendingClicksRef.current);
      setAuthBannerMsg(
        err instanceof Error ? err.message : 'Gagal mengirim pancaran energi.'
      );
    } finally {
      isFlushingRef.current = false;
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (pendingClicksRef.current > 0) {
        void flushPendingEnergy();
      }
    }, 820);
    return () => window.clearInterval(interval);
  }, [user, flushPendingEnergy]);

  const handleSignIn = useCallback(async () => {
    setAuthBannerMsg(null);
    const result = await signInWithGoogle();
    if (!result.ok) {
      if (result.needsStandaloneBrowser) {
        setShowStandaloneLink(true);
      }
      if (result.errorMessage) {
        setAuthBannerMsg(result.errorMessage);
      }
    }
  }, []);

  const handleTapEnergy = useCallback(async () => {
    if (effectiveSession.status === 'paused') return;

    if (!auth?.currentUser) {
      const outcome = await signInWithGoogle();
      if (!outcome.ok || !outcome.user) {
        if (outcome.needsStandaloneBrowser) setShowStandaloneLink(true);
        if (outcome.errorMessage) setAuthBannerMsg(outcome.errorMessage);
        return;
      }
      try {
        const liveSession = await ensureMainSessionInitialized(outcome.user);
        if (liveSession && liveSession.status === 'paused') {
          return;
        }
        const activeRound = liveSession?.roundNumber ?? roundNumberRef.current;
        playEnergyTapTone(1, soundMuted);
        await transmitEnergyBatch({
          user: outcome.user,
          roundNumber: activeRound,
          realName: sanitizeRealName(outcome.user.displayName),
          organization: '',
          energyDelta: 1,
          clickDelta: 1,
          colorId: colorIdRef.current,
          emote: emoteRef.current,
        });
      } catch (err) {
        setAuthBannerMsg(err instanceof Error ? err.message : 'Gagal mencatat energi awal.');
      }
      return;
    }

    tapStreakRef.current += 1;
    playEnergyTapTone(tapStreakRef.current, soundMuted);
    pendingClicksRef.current += 1;
    setPendingEnergy(pendingClicksRef.current);

    if (pendingClicksRef.current >= MAX_DELTA_PER_FLUSH) {
      void flushPendingEnergy();
    }
  }, [effectiveSession.status, soundMuted, flushPendingEnergy]);

  const handleSaveIdentity = useCallback(
    async (newName: string, newOrg: string) => {
      if (!user) return;
      const cleanName = sanitizeRealName(newName);
      const cleanOrg = sanitizeOrganization(newOrg);
      setRealName(cleanName);
      setOrganization(cleanOrg);

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(`conf_name_confirmed_${user.uid}`, '1');
      }
      setIsFirstNameSetup(false);

      await syncPrivateProfile(user, cleanName, cleanOrg);
      await ensureParticipantRegisteredForRound(
        user,
        effectiveSession.roundNumber,
        cleanName,
        cleanOrg
      );
    },
    [user, effectiveSession.roundNumber]
  );

  const totalEnergy = useMemo(
    () => participants.reduce((sum, p) => sum + p.energySent, 0),
    [participants]
  );
  const totalClicks = useMemo(
    () => participants.reduce((sum, p) => sum + p.clickCount, 0),
    [participants]
  );

  useEffect(() => {
    if (!user) return;
    const pct =
      effectiveSession.status === 'revealed'
        ? 100
        : (totalEnergy / Math.max(50, effectiveSession.targetEnergy)) * 100;
    if (pct >= 100 && celebratedRoundRef.current !== effectiveSession.roundNumber) {
      celebratedRoundRef.current = effectiveSession.roundNumber;
      playRevealCelebrationChord(soundMuted);
    }
  }, [
    user,
    totalEnergy,
    effectiveSession.targetEnergy,
    effectiveSession.status,
    effectiveSession.roundNumber,
    soundMuted,
  ]);

  const { myParticipant, myRank } = useMemo(() => {
    if (!user) return { myParticipant: null, myRank: null };
    const idx = participants.findIndex((p) => p.ownerId === user.uid);
    if (idx === -1) return { myParticipant: null, myRank: null };
    return { myParticipant: participants[idx], myRank: idx + 1 };
  }, [participants, user]);

  const standaloneUrl = typeof window !== 'undefined' ? getStandaloneBrowserUrl() : '/';

  const switchTab = (tab: ActiveTab) => {
    setRequestedTab(tab);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('view', tab);
      window.history.replaceState({}, '', nextUrl.toString());
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-cluster">
            <div className="brand-mark" aria-hidden="true">
              <img
                src="/aso-tegal-52-official.png"
                alt=""
                style={{ width: '28px', height: '28px', objectFit: 'contain' }}
              />
            </div>
            <div className="brand-titles">
              <p className="brand-name">{effectiveSession.eventTitle}</p>
              <span className="brand-round">
                <span
                  className={`status-dot ${effectiveSession.status === 'paused' ? 'paused' : ''}`}
                />
                <span>
                  {isCommitteeMember ? 'MODE PANITIA' : 'SHARE ENERGY'} &bull; Ronde #
                  {effectiveSession.roundNumber}
                </span>
              </span>
            </div>
          </div>

          {/* ONLY Committee Members see Stage & Leaderboard Navigation Tabs! */}
          {isCommitteeMember ? (
            <nav className="nav-tabs" aria-label="Menu Operator Panitia">
              <button
                id="tab-transmit"
                type="button"
                className={`nav-tab ${activeTab === 'transmit' ? 'active' : ''}`}
                onClick={() => switchTab('transmit')}
              >
                Mode Peserta
              </button>
              <button
                id="tab-stage"
                type="button"
                className={`nav-tab ${activeTab === 'stage' ? 'active' : ''}`}
                onClick={() => switchTab('stage')}
              >
                Layar Utama 4K
              </button>
              <button
                id="tab-leaderboard"
                type="button"
                className={`nav-tab ${activeTab === 'leaderboard' ? 'active' : ''}`}
                onClick={() => switchTab('leaderboard')}
              >
                Statistik &amp; Reward
              </button>
            </nav>
          ) : null}

          <div className="topbar-actions">
            {user ? (
              <button
                id="topbar-edit-name-btn"
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setIsFirstNameSetup(false);
                  setShowNameModal(true);
                }}
              >
                ✎ Isi Nama
              </button>
            ) : null}

            <button
              id="toggle-sound-btn"
              type="button"
              className="icon-btn"
              onClick={() => setSoundMuted((m) => !m)}
              title={soundMuted ? 'Nyalakan Suara' : 'Bisukan Suara'}
              aria-label={soundMuted ? 'Nyalakan Suara' : 'Bisukan Suara'}
            >
              {soundMuted ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>

            {user && isCommitteeMember ? (
              <button
                id="host-settings-btn"
                type="button"
                className="primary-btn"
                onClick={() => setShowHostModal(true)}
              >
                Panel Panitia
              </button>
            ) : null}

            {!user ? (
              <button
                id="topbar-signin-btn"
                type="button"
                className="primary-btn"
                onClick={handleSignIn}
              >
                Masuk Gmail
              </button>
            ) : (
              <button
                id="topbar-signout-btn"
                type="button"
                className="ghost-btn"
                onClick={() => void signOutGoogle()}
              >
                Keluar
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        {authBannerMsg || showStandaloneLink ? (
          <div className="alert-banner" role="alert">
            <p>
              {authBannerMsg ||
                'Jika pratinjau menyematkan halaman ini di dalam bingkai, buka halaman di tab browser penuh untuk melakukan Login Google.'}
            </p>
            <a
              id="open-standalone-browser-link"
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ghost-btn"
            >
              Open in Browser to Sign In
            </a>
          </div>
        ) : null}

        {activeTab === 'transmit' ? (
          <ParticipantTransmitter
            user={user}
            session={effectiveSession}
            currentParticipant={myParticipant}
            currentRank={myRank}
            pendingEnergy={pendingEnergy}
            totalEnergy={totalEnergy}
            participantCount={participants.length}
            realName={realName}
            organization={organization}
            selectedColorId={selectedColorId}
            selectedEmote={selectedEmote}
            onSelectColor={setSelectedColorId}
            onSelectEmote={setSelectedEmote}
            onOpenNameModal={() => {
              setIsFirstNameSetup(false);
              setShowNameModal(true);
            }}
            onTapEnergy={handleTapEnergy}
            onRequestSignIn={handleSignIn}
          />
        ) : activeTab === 'stage' ? (
          <LogoRevealStage
            session={effectiveSession}
            participants={participants}
            totalEnergy={totalEnergy}
            totalClicks={totalClicks}
            participantCount={participants.length}
            recentPulses={recentPulses}
            isAuthenticated={Boolean(user)}
            soundMuted={soundMuted}
            externalVideoPreviewRequest={videoPreviewRequest}
            onRequestSignIn={handleSignIn}
            onOpenLeaderboard={() => switchTab('leaderboard')}
            onOpenHostControls={
              user && isCommitteeMember ? () => setShowHostModal(true) : undefined
            }
            onBoostEnergy={
              user && isCommitteeMember
                ? async (amount: number) => {
                    await adminBoostEnergy({
                      user,
                      roundNumber: effectiveSession.roundNumber,
                      amount,
                      realName: realNameRef.current || 'Panitia CAC Tegal',
                      organization: 'Panitia CAC Tegal 52',
                      colorId: colorIdRef.current,
                      emote: emoteRef.current,
                    });
                  }
                : undefined
            }
          />
        ) : (
          <LeaderboardRewards
            user={user}
            session={effectiveSession}
            participants={participants}
            onRequestSignIn={handleSignIn}
          />
        )}
      </main>

      {showNameModal && user ? (
        <AttendeeNameModal
          initialName={realName}
          initialOrganization={organization}
          gmailAddress={user.email}
          isFirstSetup={isFirstNameSetup}
          onSave={handleSaveIdentity}
          onClose={() => setShowNameModal(false)}
        />
      ) : null}

      {showHostModal && user && isCommitteeMember ? (
        <HostControlModal
          user={user}
          session={effectiveSession}
          onClose={() => setShowHostModal(false)}
          onPreviewFinaleVideo={(phase) => {
            switchTab('stage');
            setVideoPreviewRequest((prev) => ({ seq: (prev?.seq || 0) + 1, phase }));
          }}
          onBoostEnergy={async (amount: number) => {
            await adminBoostEnergy({
              user,
              roundNumber: effectiveSession.roundNumber,
              amount,
              realName: realNameRef.current || 'Panitia CAC Tegal',
              organization: 'Panitia CAC Tegal 52',
              colorId: colorIdRef.current,
              emote: emoteRef.current,
            });
          }}
        />
      ) : null}
    </div>
  );
};

export default App;
