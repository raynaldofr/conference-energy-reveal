import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ConferenceSession, EnergyPulse } from '../types/conference';
import { ConferenceEmblem } from './ConferenceEmblem';

interface LogoRevealStageProps {
  session: ConferenceSession;
  totalEnergy: number;
  totalClicks: number;
  participantCount: number;
  recentPulses: EnergyPulse[];
  isAuthenticated: boolean;
  onRequestSignIn: () => void;
  onOpenLeaderboard: () => void;
  onOpenHostControls?: () => void;
}

export const LogoRevealStage: React.FC<LogoRevealStageProps> = ({
  session,
  totalEnergy,
  totalClicks,
  participantCount,
  recentPulses,
  isAuthenticated,
  onRequestSignIn,
  onOpenLeaderboard,
  onOpenHostControls,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [joinUrlDisplay, setJoinUrlDisplay] = useState<string>('');

  const target = Math.max(50, session.targetEnergy);
  const effectivePct =
    session.status === 'revealed'
      ? 100
      : Math.min(100, Math.max(0, (totalEnergy / target) * 100));
  const isFullyRevealed = effectivePct >= 100;

  // Progressive bottom-to-top reveal clip-path
  const topInsetPct = Math.max(0, 100 - effectivePct);
  const revealClipPath = `inset(${topInsetPct.toFixed(1)}% 0% 0% 0%)`;

  // SVG Ring circumference (r = 158)
  const radius = 158;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (effectivePct / 100) * circumference;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const joinUrl = new URL(window.location.href);
    if (joinUrl.hostname === '127.0.0.1') {
      joinUrl.hostname = 'localhost';
    }
    joinUrl.searchParams.set('view', 'transmit');
    const urlStr = joinUrl.toString();
    setJoinUrlDisplay(joinUrl.host + joinUrl.pathname);

    QRCode.toString(
      urlStr,
      {
        type: 'svg',
        margin: 1,
        color: {
          dark: '#0D1117',
          light: '#FFFFFF',
        },
      },
      (err, svg) => {
        if (!err && svg) {
          setQrSvg(svg);
        }
      }
    );
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in embedded frames
    }
  };

  return (
    <section
      ref={stageRef}
      className={`stage-frame ${isFullscreen ? 'fullscreen-active' : ''}`}
      aria-label="Layar Utama Panggung Conference"
    >
      <div className="stage-top-row">
        <div>
          <h1 className="stage-title">{session.eventTitle}</h1>
          <p className="stage-subtitle">{session.eventSubtitle}</p>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          {!isAuthenticated ? (
            <button
              id="stage-signin-btn"
              type="button"
              className="primary-btn"
              onClick={onRequestSignIn}
            >
              Masuk dengan Google untuk Sinkronisasi Live
            </button>
          ) : null}
          {onOpenHostControls ? (
            <button
              id="stage-host-btn"
              type="button"
              className="ghost-btn"
              onClick={onOpenHostControls}
            >
              Atur Logo &amp; Target
            </button>
          ) : null}
          <button
            id="stage-fullscreen-btn"
            type="button"
            className="ghost-btn"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? 'Keluar Layar Penuh' : 'Mode Proyektor Penuh'}
          </button>
        </div>
      </div>

      <div className="stage-centerpiece">
        <div className="logo-vault">
          <div className="logo-orbit-ring">
            <svg
              className="logo-progress-ring-svg"
              viewBox="0 0 340 340"
              aria-hidden="true"
            >
              <circle
                cx="170"
                cy="170"
                r={radius}
                fill="none"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="7"
              />
              <circle
                cx="170"
                cy="170"
                r={radius}
                fill="none"
                stroke="#F2B636"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{
                  transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </svg>

            <div className="logo-layer-stack">
              <div className="logo-silhouette-layer" aria-hidden="true">
                <ConferenceEmblem
                  logoType={session.logoType}
                  logoPreset={session.logoPreset}
                  logoCustomUrl={session.logoCustomUrl}
                  logoLabel={session.logoLabel}
                />
              </div>

              <div
                className={`logo-revealed-layer ${isFullyRevealed ? 'fully-revealed' : ''}`}
                style={{ clipPath: revealClipPath }}
              >
                <ConferenceEmblem
                  logoType={session.logoType}
                  logoPreset={session.logoPreset}
                  logoCustomUrl={session.logoCustomUrl}
                  logoLabel={session.logoLabel}
                />
              </div>
            </div>
          </div>

          <div className="pulse-feed-rail" aria-live="polite">
            {recentPulses.length === 0 ? (
              <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {isAuthenticated
                  ? 'Menunggu kiriman energi pertama dari peserta di ruangan...'
                  : 'Masuk untuk menampilkan pancaran energi real-time dari peserta.'}
              </span>
            ) : (
              recentPulses.slice(0, 6).map((pulse) => (
                <span key={pulse.pulseId} className="pulse-chip">
                  <span>{pulse.senderName}</span>
                  <strong>+{pulse.amount}</strong>
                </span>
              ))
            )}
          </div>
        </div>

        <aside className="stage-side-dock" aria-label="Pindai QR untuk bergabung">
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--gold-bright)',
              textAlign: 'center',
            }}
          >
            Scan untuk Kirim Energy
          </div>
          <div className="qr-frame">
            {qrSvg ? (
              <div
                style={{ width: '100%', height: '100%' }}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <span style={{ color: '#0D1117', fontSize: '0.8rem' }}>Memuat QR...</span>
            )}
          </div>
          <p className="qr-caption">
            Buka kamera HP Anda, masuk dengan nama asli, dan tap untuk menyalakan logo acara!
          </p>
          {joinUrlDisplay ? (
            <div
              className="mono-num"
              style={{
                fontSize: '0.72rem',
                color: 'var(--text-muted)',
                textAlign: 'center',
                wordBreak: 'break-all',
              }}
            >
              {joinUrlDisplay}
            </div>
          ) : null}
        </aside>
      </div>

      <div className="stage-bottom-bar">
        <div className="stage-stats-row">
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Progres Pembukaan Logo Utama (Ronde #{session.roundNumber})
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.85rem', marginTop: '0.2rem' }}>
              <span className="stage-pct">{effectivePct.toFixed(1)}%</span>
              <span className="mono-num" style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>
                {totalEnergy.toLocaleString('id-ID')} / {target.toLocaleString('id-ID')} Energy
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Peserta Aktif</div>
              <div className="mono-num" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {participantCount.toLocaleString('id-ID')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Total Klik Masuk</div>
              <div className="mono-num" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {totalClicks.toLocaleString('id-ID')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Reward Gimmick</div>
              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--gold-bright)' }}>
                {session.rewardTitle}
              </div>
            </div>
          </div>
        </div>

        <div className="progress-track" style={{ height: '13px' }}>
          <div className="progress-fill" style={{ width: `${effectivePct}%` }} />
        </div>

        {isFullyRevealed ? (
          <div className="stage-reveal-banner">
            <div>
              <strong style={{ fontSize: '1rem', color: 'var(--gold-bright)', display: 'block' }}>
                Logo Acara Berhasil Terbuka 100%!
              </strong>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                Terima kasih atas seluruh energi peserta. Saatnya melihat peraih{' '}
                <strong>{session.rewardTitle}</strong>!
              </span>
            </div>
            <button
              id="stage-view-winners-btn"
              type="button"
              className="primary-btn"
              onClick={onOpenLeaderboard}
            >
              Tampilkan Podium Pemenang Reward
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
};
