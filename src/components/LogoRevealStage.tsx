import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ConferenceSession, EnergyPulse } from '../types/conference';
import { ConferenceEmblem } from './ConferenceEmblem';
import { QuantumEnergyCanvas } from './QuantumEnergyCanvas';
import { playStageBeamImpactTone } from '../utils/soundEffects';

interface LogoRevealStageProps {
  session: ConferenceSession;
  totalEnergy: number;
  totalClicks: number;
  participantCount: number;
  recentPulses: EnergyPulse[];
  isAuthenticated: boolean;
  soundMuted: boolean;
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
  soundMuted,
  onRequestSignIn,
  onOpenLeaderboard,
  onOpenHostControls,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const coreVaultRef = useRef<HTMLDivElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showQrDock, setShowQrDock] = useState(true);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [joinUrlDisplay, setJoinUrlDisplay] = useState<string>('');
  const [coreRatio, setCoreRatio] = useState({ x: 0.42, y: 0.48 });
  const [impactPulse, setImpactPulse] = useState(false);
  const [manualBeamBurst, setManualBeamBurst] = useState(0);

  const target = Math.max(50, session.targetEnergy);
  const effectivePct =
    session.status === 'revealed'
      ? 100
      : Math.min(100, Math.max(0, (totalEnergy / target) * 100));
  const isFullyRevealed = effectivePct >= 100;

  // Progressive bottom-to-top materialization of ASO Tegal 52 crest
  const topInsetPct = Math.max(0, 100 - effectivePct);
  const revealClipPath = `inset(${topInsetPct.toFixed(1)}% 0% 0% 0%)`;

  // Precision SVG telemetry progress arc
  const radius = 176;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (effectivePct / 100) * circumference;

  // Measure exact logo center relative to stage container so 4K curved beams always slam dead-center into ASO Tegal 52
  const measureCoreCenter = useCallback(() => {
    const stageEl = stageRef.current;
    const coreEl = coreVaultRef.current;
    if (!stageEl || !coreEl) return;
    const sRect = stageEl.getBoundingClientRect();
    const cRect = coreEl.getBoundingClientRect();
    if (sRect.width <= 0 || sRect.height <= 0) return;

    const cx = (cRect.left + cRect.width * 0.5 - sRect.left) / sRect.width;
    const cy = (cRect.top + cRect.height * 0.5 - sRect.top) / sRect.height;
    setCoreRatio({
      x: Math.min(0.85, Math.max(0.15, cx)),
      y: Math.min(0.85, Math.max(0.2, cy)),
    });
  }, []);

  useEffect(() => {
    measureCoreCenter();
    window.addEventListener('resize', measureCoreCenter);
    return () => window.removeEventListener('resize', measureCoreCenter);
  }, [measureCoreCenter, isFullscreen, showQrDock]);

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
          dark: '#040D1F',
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
      window.setTimeout(measureCoreCenter, 80);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [measureCoreCenter]);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignored if blocked by iframe policy
    }
  };

  const handleCoreImpact = useCallback(() => {
    setImpactPulse(true);
    playStageBeamImpactTone(soundMuted);
    window.setTimeout(() => setImpactPulse(false), 230);
  }, [soundMuted]);

  return (
    <section
      ref={stageRef}
      className={`stage-frame ${isFullscreen ? 'fullscreen-active' : ''}`}
      aria-label="Layar Utama 4K Brand New Day CAC Tegal"
    >
      {/* Full-bleed 4K 60fps Quantum Horizon & Multi-Screen Projectile Canvas */}
      <QuantumEnergyCanvas
        progressPct={effectivePct}
        incomingPulses={recentPulses}
        manualTriggerCount={manualBeamBurst}
        onCoreImpact={handleCoreImpact}
        targetCenterXRatio={coreRatio.x}
        targetCenterYRatio={coreRatio.y}
      />

      {/* Horizon V-Light Ribbons inspired by bottom of Brand New Day Key Visual */}
      <div className="horizon-v-ribbons" aria-hidden="true" />

      <div className="stage-content-layer">
        <div className="stage-top-row">
          <div className="stage-headline-block">
            <div className="bnd-chrome-wordmark" aria-hidden="true">
              BRAND NEW DAY
            </div>
            <h1 className="stage-title">{session.eventTitle}</h1>
            <p className="stage-subtitle">{session.eventSubtitle}</p>
          </div>

          <div className="stage-hud-controls">
            {!isAuthenticated ? (
              <button
                id="stage-signin-btn"
                type="button"
                className="primary-btn"
                onClick={onRequestSignIn}
              >
                Sinkronisasi Live
              </button>
            ) : null}
            <button
              id="stage-test-beam-btn"
              type="button"
              className="ghost-btn hud-mini-btn"
              onClick={() => setManualBeamBurst((c) => c + 1)}
              title="Uji animasi pancaran energi masuk ke logo"
            >
              Simulasi Pancaran
            </button>
            <button
              id="stage-toggle-qr-btn"
              type="button"
              className="ghost-btn hud-mini-btn"
              onClick={() => setShowQrDock((v) => !v)}
            >
              {showQrDock ? 'Sembunyikan QR' : 'Tampilkan QR'}
            </button>
            {onOpenHostControls ? (
              <button
                id="stage-host-btn"
                type="button"
                className="ghost-btn hud-mini-btn"
                onClick={onOpenHostControls}
              >
                Atur Target &amp; Logo
              </button>
            ) : null}
            <button
              id="stage-fullscreen-btn"
              type="button"
              className="primary-btn"
              onClick={toggleFullscreen}
            >
              {isFullscreen ? 'Keluar 4K Penuh' : 'Layar Penuh 4K'}
            </button>
          </div>
        </div>

        <div className={`stage-centerpiece ${!showQrDock ? 'qr-hidden' : ''}`}>
          <div className="logo-vault">
            <div
              ref={coreVaultRef}
              className={`logo-orbit-ring ${impactPulse ? 'impact-surge' : ''} ${
                isFullyRevealed ? 'core-complete' : ''
              }`}
            >
              {/* Outer Counter-Rotating Futuristic HUD Telemetry Ring */}
              <div className="telemetry-halo outer-halo" aria-hidden="true" />
              <div className="telemetry-halo inner-halo" aria-hidden="true" />

              <svg
                className="logo-progress-ring-svg"
                viewBox="0 0 380 380"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="bndRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#00C2FF" />
                    <stop offset="50%" stopColor="#FFB800" />
                    <stop offset="100%" stopColor="#FF2E54" />
                  </linearGradient>
                </defs>
                <circle
                  cx="190"
                  cy="190"
                  r={radius}
                  fill="none"
                  stroke="rgba(148, 210, 255, 0.14)"
                  strokeWidth="6"
                />
                <circle
                  cx="190"
                  cy="190"
                  r={radius}
                  fill="none"
                  stroke="url(#bndRingGrad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{
                    transition: 'stroke-dashoffset 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              </svg>

              <div className="logo-layer-stack">
                {/* Layer 1: Pre-Reveal Futuristic Quantum Hologram Blueprint of ASO Tegal 52 */}
                <div className="logo-silhouette-layer" aria-hidden="true">
                  <ConferenceEmblem
                    logoType={session.logoType}
                    logoPreset={session.logoPreset}
                    logoCustomUrl={session.logoCustomUrl}
                    logoLabel={session.logoLabel}
                    renderMode="hologram"
                  />
                </div>

                {/* Layer 2: Progressive Full-Color Materialization as Energy Enters */}
                <div
                  className={`logo-revealed-layer ${isFullyRevealed ? 'fully-revealed' : ''}`}
                  style={{ clipPath: revealClipPath }}
                >
                  <ConferenceEmblem
                    logoType={session.logoType}
                    logoPreset={session.logoPreset}
                    logoCustomUrl={session.logoCustomUrl}
                    logoLabel={session.logoLabel}
                    renderMode="materialized"
                  />
                </div>

                {/* Rising Laser Plasma Wavefront Line while charging (1%..99.5%) */}
                {effectivePct > 0.5 && effectivePct < 99.8 ? (
                  <div
                    className="plasma-wavefront-line"
                    style={{ bottom: `${effectivePct}%` }}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            </div>

            <div className="logo-caption-plate">
              <span className="logo-wordmark">
                {session.logoLabel || 'TEAM TEGAL 52 • MAKE HISTORY'}
              </span>
            </div>

            <div className="pulse-feed-rail" aria-live="polite">
              {recentPulses.length === 0 ? (
                <span className="awaiting-stream-text">
                  {isAuthenticated
                    ? 'Inti Quantum ASO Tegal 52 siap menerima pancaran energi dari layar seluruh peserta...'
                    : 'Masuk dengan Google untuk menyambungkan aliran energi live di layar panggung.'}
                </span>
              ) : (
                recentPulses.slice(0, 6).map((pulse) => (
                  <span key={pulse.pulseId} className="pulse-chip">
                    <span className="pulse-bolt" aria-hidden="true">
                      ⚡
                    </span>
                    <span>{pulse.senderName}</span>
                    <strong>+{pulse.amount}</strong>
                  </span>
                ))
              )}
            </div>
          </div>

          {showQrDock ? (
            <aside className="stage-side-dock" aria-label="Pindai QR untuk kirim energi">
              <div className="dock-kicker">SCAN &amp; KIRIM POWER</div>
              <div className="qr-frame">
                {qrSvg ? (
                  <div
                    style={{ width: '100%', height: '100%' }}
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                ) : (
                  <span style={{ color: '#040D1F', fontSize: '0.8rem' }}>Memuat QR...</span>
                )}
              </div>
              <p className="qr-caption">
                Arahkan kamera HP, login nama asli, dan tembakkan energi Anda ke dalam emblem{' '}
                <strong>ASO Tegal 52</strong>!
              </p>
              {joinUrlDisplay ? (
                <div className="qr-domain-tag mono-num">{joinUrlDisplay}</div>
              ) : null}
            </aside>
          ) : null}
        </div>

        <div className="stage-bottom-bar">
          <div className="stage-stats-row">
            <div>
              <div className="telemetry-label">
                QUANTUM ENERGY CONVERGENCE &bull; RONDE #{session.roundNumber}
              </div>
              <div className="stage-energy-readout">
                <span className="stage-pct">{effectivePct.toFixed(1)}%</span>
                <span className="mono-num stage-fraction">
                  {totalEnergy.toLocaleString('id-ID')} / {target.toLocaleString('id-ID')} POWER
                </span>
              </div>
            </div>

            <div className="stage-telemetry-metrics">
              <div className="telemetry-stat">
                <span className="telemetry-stat-label">Layar Peserta</span>
                <span className="mono-num telemetry-stat-val">
                  {participantCount.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="telemetry-stat">
                <span className="telemetry-stat-label">Total Klik Masuk</span>
                <span className="mono-num telemetry-stat-val">
                  {totalClicks.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="telemetry-stat">
                <span className="telemetry-stat-label">Reward Gimmick</span>
                <span className="telemetry-reward-val">{session.rewardTitle}</span>
              </div>
            </div>
          </div>

          <div className="progress-track stage-track">
            <div className="progress-fill" style={{ width: `${effectivePct}%` }} />
          </div>

          {isFullyRevealed ? (
            <div className="stage-reveal-banner">
              <div>
                <strong className="reveal-headline">
                  BRAND NEW DAY IGNITED — ASO TEGAL 52 MENYALA 100%!
                </strong>
                <span className="reveal-subcopy">
                  Seluruh energi peserta telah menyatu! Saatnya mengumumkan peraih{' '}
                  <strong>{session.rewardTitle}</strong>.
                </span>
              </div>
              <button
                id="stage-view-winners-btn"
                type="button"
                className="primary-btn"
                onClick={onOpenLeaderboard}
              >
                Buka Podium Pemenang Reward
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};
