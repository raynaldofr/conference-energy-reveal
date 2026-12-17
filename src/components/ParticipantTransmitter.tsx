import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { ConferenceParticipant, ConferenceSession } from '../types/conference';
import { computeInitials } from '../firebase/conferenceService';
import { ConferenceEmblem } from './ConferenceEmblem';

interface FloatingSpark {
  id: number;
  x: number;
  y: number;
  amount: number;
}

interface UpwardLaserBeam {
  id: number;
  offsetX: number;
  hue: 'gold' | 'cyan' | 'crimson';
}

interface ParticipantTransmitterProps {
  user: User | null;
  session: ConferenceSession;
  currentParticipant: ConferenceParticipant | null;
  currentRank: number | null;
  pendingEnergy: number;
  totalEnergy: number;
  participantCount: number;
  realName: string;
  organization: string;
  onSaveIdentity: (realName: string, organization: string) => Promise<void>;
  onTapEnergy: () => void;
  onRequestSignIn: () => void;
}

export const ParticipantTransmitter: React.FC<ParticipantTransmitterProps> = ({
  user,
  session,
  currentParticipant,
  currentRank,
  pendingEnergy,
  totalEnergy,
  participantCount,
  realName,
  organization,
  onSaveIdentity,
  onTapEnergy,
  onRequestSignIn,
}) => {
  const [nameDraft, setNameDraft] = useState(realName);
  const [orgDraft, setOrgDraft] = useState(organization);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);

  const [sparks, setSparks] = useState<FloatingSpark[]>([]);
  const [upwardBeams, setUpwardBeams] = useState<UpwardLaserBeam[]>([]);
  const [comboStreak, setComboStreak] = useState(0);
  const [isPressing, setIsPressing] = useState(false);
  const [targetAbsorbing, setTargetAbsorbing] = useState(false);

  useEffect(() => {
    setNameDraft(realName);
  }, [realName]);

  useEffect(() => {
    setOrgDraft(organization);
  }, [organization]);

  useEffect(() => {
    if (comboStreak === 0) return;
    const timer = window.setTimeout(() => {
      setComboStreak(0);
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [comboStreak]);

  const target = Math.max(50, session.targetEnergy);
  const displayTotalEnergy = totalEnergy + pendingEnergy;
  const progressPct =
    session.status === 'revealed'
      ? 100
      : Math.min(100, Math.max(0, (displayTotalEnergy / target) * 100));

  const myEnergy = (currentParticipant?.energySent || 0) + pendingEnergy;
  const myClicks = (currentParticipant?.clickCount || 0) + pendingEnergy;
  const isPaused = session.status === 'paused';

  const overdriveTier = useMemo(() => {
    if (comboStreak >= 25) {
      return { label: 'BRAND NEW DAY MAX POWER!', level: 'tier-max' };
    }
    if (comboStreak >= 12) {
      return { label: 'TEGAL 52 HYPER SURGE!', level: 'tier-crimson' };
    }
    if (comboStreak >= 5) {
      return { label: 'SOLAR DAWN OVERDRIVE!', level: 'tier-gold' };
    }
    if (comboStreak >= 1) {
      return { label: 'QUANTUM STREAM ACTIVE', level: 'tier-cyan' };
    }
    return { label: 'REACTOR READY', level: 'tier-idle' };
  }, [comboStreak]);

  const handleCoreClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isPaused) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX ? e.clientX - rect.left : rect.width / 2;
    const relY = e.clientY ? e.clientY - rect.top : rect.height / 2;
    const effectId = Date.now() + Math.random();

    setIsPressing(true);
    window.setTimeout(() => setIsPressing(false), 85);

    if (user) {
      const hues: Array<'gold' | 'cyan' | 'crimson'> = ['gold', 'cyan', 'crimson'];
      const beamHue =
        comboStreak >= 20
          ? hues[Math.floor(Math.random() * 3)]
          : comboStreak >= 10
            ? 'crimson'
            : comboStreak >= 4
              ? 'gold'
              : 'cyan';

      const spreadOffset = (Math.random() - 0.5) * 64;

      setSparks((prev) => [...prev.slice(-14), { id: effectId, x: relX, y: relY, amount: 1 }]);
      setUpwardBeams((prev) => [
        ...prev.slice(-10),
        { id: effectId, offsetX: spreadOffset, hue: beamHue },
      ]);
      setComboStreak((prev) => prev + 1);

      // Flash the mini ASO Tegal 52 target shield when the upward beam hits it (~190ms flight)
      window.setTimeout(() => {
        setTargetAbsorbing(true);
        window.setTimeout(() => setTargetAbsorbing(false), 140);
      }, 160);

      window.setTimeout(() => {
        setSparks((prev) => prev.filter((s) => s.id !== effectId));
        setUpwardBeams((prev) => prev.filter((b) => b.id !== effectId));
      }, 650);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(comboStreak >= 12 ? [18, 12, 18] : 16);
        } catch {
          // Ignore unsupported vibration
        }
      }
    }

    onTapEnergy();
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequestSignIn();
      return;
    }
    setIsSavingProfile(true);
    setProfileSavedNotice(false);
    try {
      await onSaveIdentity(nameDraft, orgDraft);
      setProfileSavedNotice(true);
      window.setTimeout(() => setProfileSavedNotice(false), 2500);
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="transmitter-grid">
      <section
        className={`surface-card reactor-surface ${overdriveTier.level}`}
        aria-label="Pemancar Power Peserta CAC Tegal"
      >
        <div className="bnd-kicker-tag">BRAND NEW DAY &bull; CAC TEGAL 52</div>
        <h1 className="hero-heading">{session.eventTitle}</h1>
        <p className="hero-subtitle">{session.eventSubtitle}</p>

        {/* Live Mini Target Core: ASO Tegal 52 receiving upward beams from participant taps */}
        <div className="mini-target-bay">
          <div className={`mini-crest-pod ${targetAbsorbing ? 'absorbing-hit' : ''}`}>
            <div className="mini-crest-hologram">
              <ConferenceEmblem
                logoType={session.logoType}
                logoPreset={session.logoPreset}
                logoCustomUrl={session.logoCustomUrl}
                renderMode="hologram"
              />
            </div>
            <div
              className="mini-crest-materialized"
              style={{ clipPath: `inset(${Math.max(0, 100 - progressPct).toFixed(1)}% 0% 0% 0%)` }}
            >
              <ConferenceEmblem
                logoType={session.logoType}
                logoPreset={session.logoPreset}
                logoCustomUrl={session.logoCustomUrl}
                renderMode="materialized"
              />
            </div>
          </div>

          <div className="mini-target-telemetry">
            <div className="progress-meta">
              <span className="progress-label">
                DAYA LOGO ASO TEGAL 52 (RONDE #{session.roundNumber})
              </span>
              <span className="progress-numbers">{progressPct.toFixed(1)}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="mini-target-subrow">
              <span className="mono-num">
                {displayTotalEnergy.toLocaleString('id-ID')} / {target.toLocaleString('id-ID')}{' '}
                POWER
              </span>
              <span>{participantCount.toLocaleString('id-ID')} layar aktif</span>
            </div>
          </div>
        </div>

        {/* Kinetic Beam Conduit + Tactile Power Reactor Button */}
        <div className="core-arena">
          {/* Upward Projectile Plasma Bolts shooting from button into the ASO Tegal 52 Target */}
          <div className="upward-beam-conduit" aria-hidden="true">
            {upwardBeams.map((beam) => (
              <span
                key={beam.id}
                className={`upward-plasma-bolt bolt-${beam.hue}`}
                style={{ left: `calc(50% + ${beam.offsetX}px)` }}
              />
            ))}
          </div>

          <div className={`reactor-outer-turret ${overdriveTier.level}`}>
            <div className="turret-spin-ring" aria-hidden="true" />
            <button
              id="energy-core-tap-btn"
              type="button"
              className={`energy-core-btn ${isPressing ? 'pressing' : ''} ${overdriveTier.level}`}
              disabled={isPaused}
              onClick={handleCoreClick}
              aria-label="Tap untuk menembakkan power energi ke logo ASO Tegal 52"
            >
              <svg width="42" height="42" viewBox="0 0 38 38" fill="none" aria-hidden="true">
                <path
                  d="M21.5 3L7.5 21.5H18.5L16.5 35L30.5 16.5H19.5L21.5 3Z"
                  fill="currentColor"
                />
              </svg>
              <span className="core-btn-title">
                {isPaused
                  ? 'SESI DIJEDA'
                  : user
                    ? 'TEMBAK POWER!'
                    : 'MASUK & KIRIM'}
              </span>
              <span className="core-btn-hint">
                {isPaused
                  ? 'Menunggu aba-aba MC'
                  : user
                    ? 'Tap cepat & bertubi-tubi!'
                    : 'Login Nama Asli via Google'}
              </span>

              <div className="spark-layer" aria-hidden="true">
                {sparks.map((s) => (
                  <React.Fragment key={s.id}>
                    <span
                      className="tap-shockwave"
                      style={{ left: `${s.x}px`, top: `${s.y}px` }}
                    />
                    <span
                      className="floating-spark"
                      style={{ left: `${s.x}px`, top: `${s.y}px` }}
                    >
                      +{s.amount} POWER
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </button>
          </div>

          <div className="combo-readout" aria-live="polite">
            {!user ? (
              <span>
                Masuk dengan akun Google agar nama asli Anda tercatat untuk peraih{' '}
                <strong>{session.rewardTitle}</strong>.
              </span>
            ) : comboStreak >= 2 ? (
              <div className="overdrive-pill">
                <span className="overdrive-count">{comboStreak}x SURGE</span>
                <span className="overdrive-label">{overdriveTier.label}</span>
              </div>
            ) : pendingEnergy > 0 ? (
              <span style={{ color: 'var(--cyan-bright)' }}>
                Menembakkan paket gelombang energi ke layar utama...
              </span>
            ) : progressPct >= 100 ? (
              <span style={{ color: 'var(--gold-bright)', fontWeight: 700 }}>
                ASO Tegal 52 telah menyala penuh! Terus tap untuk memimpin klasemen reward!
              </span>
            ) : (
              <span>Setiap tap menembakkan pancaran energi langsung masuk ke perisai ASO Tegal 52!</span>
            )}
          </div>
        </div>
      </section>

      <aside className="surface-card" aria-label="Identitas Nama Asli dan Statistik Peserta">
        {!user ? (
          <div>
            <div className="bnd-kicker-tag">VERIFIED ATTENDEE</div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.18rem',
                margin: '0.35rem 0 0.6rem',
                letterSpacing: '0.02em',
              }}
            >
              LOGIN NAMA ASLI PESERTA
            </h2>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.9rem',
                lineHeight: 1.6,
                margin: '0 0 1.35rem',
              }}
            >
              Masuk sekali klik dengan Google agar setiap pancaran energi Anda memunculkan nama asli
              di layar panggung 4K dan dihitung untuk pemenang{' '}
              <strong>{session.rewardTitle}</strong>.
            </p>
            <button
              id="participant-google-signin-btn"
              type="button"
              className="primary-btn"
              style={{ width: '100%', padding: '0.82rem 1.1rem' }}
              onClick={onRequestSignIn}
            >
              Masuk dengan Google
            </button>
          </div>
        ) : (
          <div>
            <div className="identity-header">
              <div className="avatar-circle">{computeInitials(realName)}</div>
              <div className="identity-meta">
                <h2>{realName}</h2>
                <p>{organization || 'TEAM TEGAL 52 • Peserta Terverifikasi'}</p>
              </div>
            </div>

            <div className="personal-metrics">
              <div className="metric-tile">
                <span className="metric-tile-label">Power Dikirim</span>
                <span className="metric-tile-value gold">
                  {myEnergy.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-tile-label">Total Klik</span>
                <span className="metric-tile-value">{myClicks.toLocaleString('id-ID')}</span>
              </div>
              <div className="metric-tile">
                <span className="metric-tile-label">Peringkat</span>
                <span className="metric-tile-value cyan">
                  {currentRank ? `#${currentRank}` : '-'}
                </span>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit}>
              <div className="form-field">
                <label htmlFor="real-name-input">
                  Nama Lengkap Asli (Tampil di Layar &amp; Podium Reward)
                </label>
                <input
                  id="real-name-input"
                  type="text"
                  className="text-input"
                  maxLength={60}
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                />
              </div>

              <div className="form-field">
                <label htmlFor="organization-input">
                  Area / Rayon / Meja (Opsional)
                </label>
                <input
                  id="organization-input"
                  type="text"
                  className="text-input"
                  maxLength={60}
                  value={orgDraft}
                  onChange={(e) => setOrgDraft(e.target.value)}
                  placeholder="Contoh: ASO Tegal 52 / Meja VIP"
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button
                  id="save-profile-btn"
                  type="submit"
                  className="ghost-btn"
                  disabled={isSavingProfile || !nameDraft.trim()}
                >
                  {isSavingProfile ? 'Menyimpan...' : 'Perbarui Identitas'}
                </button>
                {profileSavedNotice ? (
                  <span style={{ fontSize: '0.8rem', color: 'var(--emerald-live)' }}>
                    Tersimpan!
                  </span>
                ) : null}
              </div>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
};
