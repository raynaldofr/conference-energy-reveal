import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  ActiveTab,
  ConferenceParticipant,
  ConferenceSession,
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
  canManageSession,
  ensureMainSessionInitialized,
  ensureParticipantRegisteredForRound,
  sanitizeOrganization,
  sanitizeRealName,
  subscribeToMainSession,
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

function resolveInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'transmit';
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  if (view === 'stage' || view === 'leaderboard' || view === 'transmit') {
    return view;
  }
  return 'transmit';
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>(resolveInitialTab);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<ConferenceSession | null>(null);
  const [participants, setParticipants] = useState<ConferenceParticipant[]>([]);
  const [recentPulses, setRecentPulses] = useState<EnergyPulse[]>([]);

  const [realName, setRealName] = useState('Peserta Conference');
  const [organization, setOrganization] = useState('');
  const [pendingEnergy, setPendingEnergy] = useState(0);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showHostModal, setShowHostModal] = useState(false);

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
  const roundNumberRef = useRef(1);

  useEffect(() => {
    realNameRef.current = realName;
  }, [realName]);

  useEffect(() => {
    organizationRef.current = organization;
  }, [organization]);

  useEffect(() => {
    normalizeLocalhostIfNeeded();
  }, []);

  const effectiveSession: ConferenceSession = useMemo(() => {
    if (session) {
      const isLegacyTitle = session.eventTitle === 'Grand Conference Energy Reveal';
      const isLegacyLabel = session.logoLabel === 'CONFERENCE 2026';
      const hasOpaqueJpegLogo =
        session.logoType === 'custom' && session.logoCustomUrl.startsWith('data:image/jpeg');
      return {
        ...session,
        eventTitle: isLegacyTitle ? DEFAULT_SESSION_TEMPLATE.eventTitle : session.eventTitle,
        eventSubtitle: isLegacyTitle
          ? DEFAULT_SESSION_TEMPLATE.eventSubtitle
          : session.eventSubtitle,
        logoLabel: isLegacyLabel ? DEFAULT_SESSION_TEMPLATE.logoLabel : session.logoLabel,
        logoType: hasOpaqueJpegLogo ? 'preset' : session.logoType,
        logoCustomUrl: hasOpaqueJpegLogo ? '' : session.logoCustomUrl,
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

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubSession?.();
      unsubSession = null;

      setUser(currentUser);

      if (!currentUser) {
        setSession(null);
        setParticipants([]);
        setRecentPulses([]);
        setPendingEnergy(0);
        pendingClicksRef.current = 0;
        return;
      }

      setAuthBannerMsg(null);
      const initialName = sanitizeRealName(currentUser.displayName);
      setRealName(initialName);

      try {
        await ensureMainSessionInitialized(currentUser);
        const savedProfile = await syncPrivateProfile(currentUser);
        if (savedProfile) {
          setRealName(savedProfile.realName);
          setOrganization(savedProfile.organization);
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
      unsubAuth();
    };
  }, []);

  // Subscribe to active round participants and energy pulses when authenticated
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

  // Periodic 850ms batch transmitter for smooth 60fps tapping without single-doc contention
  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (pendingClicksRef.current > 0) {
        void flushPendingEnergy();
      }
    }, 850);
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

  // Deferred sign-in on tap per build-application guidelines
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

  // Play celebration fanfare once per round when energy hits 100%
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

  const isHost = canManageSession(user, session);
  const standaloneUrl = typeof window !== 'undefined' ? getStandaloneBrowserUrl() : '/';

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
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
                src="/aso-tegal-52.png"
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
                  BRAND NEW DAY &bull; Ronde #{effectiveSession.roundNumber} &bull;{' '}
                  {effectiveSession.status === 'paused'
                    ? 'Standby'
                    : effectiveSession.status === 'revealed'
                      ? '100% Menyala'
                      : 'Live'}
                </span>
              </span>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Mode Tampilan Aplikasi">
            <button
              id="tab-transmit"
              type="button"
              className={`nav-tab ${activeTab === 'transmit' ? 'active' : ''}`}
              onClick={() => switchTab('transmit')}
            >
              Kirim Energy
            </button>
            <button
              id="tab-stage"
              type="button"
              className={`nav-tab ${activeTab === 'stage' ? 'active' : ''}`}
              onClick={() => switchTab('stage')}
            >
              Layar Utama (Logo)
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

          <div className="topbar-actions">
            <button
              id="toggle-sound-btn"
              type="button"
              className="icon-btn"
              onClick={() => setSoundMuted((m) => !m)}
              title={soundMuted ? 'Nyalakan Efek Suara' : 'Bisukan Efek Suara'}
              aria-label={soundMuted ? 'Nyalakan Efek Suara' : 'Bisukan Efek Suara'}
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

            {user && isHost ? (
              <button
                id="host-settings-btn"
                type="button"
                className="ghost-btn"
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
                Masuk dengan Google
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
            onSaveIdentity={handleSaveIdentity}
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
            onRequestSignIn={handleSignIn}
            onOpenLeaderboard={() => switchTab('leaderboard')}
            onOpenHostControls={user && isHost ? () => setShowHostModal(true) : undefined}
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

      {showHostModal && user && isHost ? (
        <HostControlModal
          session={effectiveSession}
          onClose={() => setShowHostModal(false)}
        />
      ) : null}
    </div>
  );
};

export default App;
