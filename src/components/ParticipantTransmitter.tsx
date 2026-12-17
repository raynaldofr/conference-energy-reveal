import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ConferenceParticipant, ConferenceSession } from '../types/conference';
import { computeInitials } from '../firebase/conferenceService';

interface FloatingSpark {
  id: number;
  x: number;
  y: number;
  amount: number;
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
  const [comboStreak, setComboStreak] = useState(0);
  const [isPressing, setIsPressing] = useState(false);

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
    }, 1800);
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

  const handleCoreClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isPaused) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX ? e.clientX - rect.left : rect.width / 2;
    const relY = e.clientY ? e.clientY - rect.top : rect.height / 2;
    const sparkId = Date.now() + Math.random();

    setIsPressing(true);
    window.setTimeout(() => setIsPressing(false), 95);

    if (user) {
      setSparks((prev) => [...prev.slice(-14), { id: sparkId, x: relX, y: relY, amount: 1 }]);
      setComboStreak((prev) => prev + 1);
      window.setTimeout(() => {
        setSparks((prev) => prev.filter((s) => s.id !== sparkId));
      }, 780);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(14);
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
      <section className="surface-card" aria-label="Pemancar Energi Peserta">
        <h1 className="hero-heading">{session.eventTitle}</h1>
        <p className="hero-subtitle">{session.eventSubtitle}</p>

        <div className="stage-progress-box">
          <div className="progress-meta">
            <span className="progress-label">
              Energi Logo Layar Utama (Ronde #{session.roundNumber})
            </span>
            <span className="progress-numbers">
              {displayTotalEnergy.toLocaleString('id-ID')} / {target.toLocaleString('id-ID')} (
              {progressPct.toFixed(1)}%)
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div
            style={{
              marginTop: '0.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.77rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>{participantCount.toLocaleString('id-ID')} peserta berpartisipasi</span>
            <span>Reward: {session.rewardTitle}</span>
          </div>
        </div>

        <div className="core-arena">
          <button
            id="energy-core-tap-btn"
            type="button"
            className={`energy-core-btn ${isPressing ? 'pressing' : ''}`}
            disabled={isPaused}
            onClick={handleCoreClick}
            aria-label="Tap untuk mengirim energi ke layar utama"
          >
            <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden="true">
              <path
                d="M21 4L8 21.5H18.5L17 34L30 16.5H19.5L21 4Z"
                fill="currentColor"
              />
            </svg>
            <span className="core-btn-title">
              {isPaused
                ? 'Sesi Dijeda'
                : user
                  ? 'KIRIM ENERGY'
                  : 'MASUK & KIRIM'}
            </span>
            <span className="core-btn-hint">
              {isPaused
                ? 'Menunggu aba-aba MC / Panitia'
                : user
                  ? 'Tap berulang kali secepat mungkin!'
                  : 'Login Nama Asli via Google'}
            </span>

            <div className="spark-layer" aria-hidden="true">
              {sparks.map((s) => (
                <span
                  key={s.id}
                  className="floating-spark"
                  style={{ left: `${s.x}px`, top: `${s.y}px` }}
                >
                  +{s.amount}
                </span>
              ))}
            </div>
          </button>

          <div className="combo-readout" aria-live="polite">
            {!user ? (
              <span>
                Masuk dengan akun Google agar nama asli Anda tercatat untuk klaim{' '}
                <strong>{session.rewardTitle}</strong>.
              </span>
            ) : comboStreak >= 3 ? (
              <span>
                Rangkaian Klik Aktif:{' '}
                <span className="combo-highlight">{comboStreak}x COMBO!</span> Terus kirim energi!
              </span>
            ) : pendingEnergy > 0 ? (
              <span>Menyalurkan pancaran energi ke layar panggung...</span>
            ) : progressPct >= 100 ? (
              <span style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>
                Logo telah menyala 100%! Klik tambahan tetap dihitung untuk klasemen reward!
              </span>
            ) : (
              <span>Setiap tap mengirimkan +1 Energy langsung ke logo di layar utama.</span>
            )}
          </div>
        </div>
      </section>

      <aside className="surface-card" aria-label="Identitas Nama Asli dan Statistik Saya">
        {!user ? (
          <div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.22rem',
                margin: '0 0 0.5rem',
              }}
            >
              Registrasi Peserta (Nama Asli)
            </h2>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.9rem',
                lineHeight: 1.55,
                margin: '0 0 1.25rem',
              }}
            >
              Gunakan akun Google Anda untuk masuk dengan cepat. Nama asli Anda otomatis digunakan
              pada papan peringkat pemenang <strong>{session.rewardTitle}</strong> dan dapat
              disesuaikan kapan saja.
            </p>
            <button
              id="participant-google-signin-btn"
              type="button"
              className="primary-btn"
              style={{ width: '100%', padding: '0.78rem 1.1rem' }}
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
                <p>{organization || 'Peserta Terverifikasi'}</p>
              </div>
            </div>

            <div className="personal-metrics">
              <div className="metric-tile">
                <span className="metric-tile-label">Energy Saya</span>
                <span className="metric-tile-value gold">
                  {myEnergy.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-tile-label">Total Klik</span>
                <span className="metric-tile-value">{myClicks.toLocaleString('id-ID')}</span>
              </div>
              <div className="metric-tile">
                <span className="metric-tile-label">Peringkat Saat Ini</span>
                <span className="metric-tile-value">
                  {currentRank ? `#${currentRank}` : '-'}
                </span>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit}>
              <div className="form-field">
                <label htmlFor="real-name-input">
                  Nama Lengkap Asli (untuk Pengumuman Pemenang Reward)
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
                  Instansi / Divisi / Meja (Opsional)
                </label>
                <input
                  id="organization-input"
                  type="text"
                  className="text-input"
                  maxLength={60}
                  value={orgDraft}
                  onChange={(e) => setOrgDraft(e.target.value)}
                  placeholder="Contoh: Divisi Digital / Meja VIP 3"
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button
                  id="save-profile-btn"
                  type="submit"
                  className="ghost-btn"
                  disabled={isSavingProfile || !nameDraft.trim()}
                >
                  {isSavingProfile ? 'Menyimpan...' : 'Simpan Identitas Peserta'}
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
