import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ConferenceParticipant, ConferenceSession, EnergyPulse } from '../types/conference';
import { ConferenceEmblem } from './ConferenceEmblem';
import { QuantumEnergyCanvas } from './QuantumEnergyCanvas';
import { Ready2027CinemaOverlay } from './Ready2027CinemaOverlay';
import { playStageBeamImpactTone } from '../utils/soundEffects';

interface LogoRevealStageProps {
  session: ConferenceSession;
  participants: ConferenceParticipant[];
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
  participants,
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
  const [demo120Active, setDemo120Active] = useState(false);
  const [demoProgressPct, setDemoProgressPct] = useState<number | null>(null);
  const [showReady2027Cinema, setShowReady2027Cinema] = useState(false);

  const [qrSvg, setQrSvg] = useState<string>('');
  const [joinUrlDisplay, setJoinUrlDisplay] = useState<string>('');
  const [coreRatio, setCoreRatio] = useState({ x: 0.5, y: 0.5 });
  const [impactPulse, setImpactPulse] = useState(false);

  const autoCinemaPlayedRoundRef = useRef<number | null>(null);
  const prevPctRef = useRef<number>(0);

  const target = Math.max(50, session.targetEnergy);
  const realPct =
    session.status === 'revealed'
      ? 100
      : Math.min(100, Math.max(0, (totalEnergy / target) * 100));

  const effectivePct = demoProgressPct !== null ? demoProgressPct : realPct;
  const isFullyRevealed = effectivePct >= 100;

  // Progressive bottom-to-top materialization of the transparent ASO Tegal 52 Tameng
  const topInsetPct = Math.max(0, 100 - effectivePct);
  const revealClipPath = `inset(${topInsetPct.toFixed(1)}% 0% 0% 0%)`;

  // Subtle translucent halo progress arc around the Tameng
  const radius = 204;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (effectivePct / 100) * circumference;

  const isCleanCustomLogo =
    session.logoType === 'custom' &&
    Boolean(session.logoCustomUrl) &&
    !session.logoCustomUrl.startsWith('data:image/jpeg');
  const activeLogoSrc = isCleanCustomLogo ? session.logoCustomUrl : '/aso-tegal-52.png';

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
      y: Math.min(0.85, Math.max(0.15, cy)),
    });
  }, []);

  useEffect(() => {
    measureCoreCenter();
    window.addEventListener('resize', measureCoreCenter);
    return () => window.removeEventListener('resize', measureCoreCenter);
  }, [measureCoreCenter, isFullscreen, showQrDock]);

  // Auto-launch the Grand Finale "READY 2027 TEGAL" Cinematic Movie when energy reaches 100%!
  useEffect(() => {
    if (
      effectivePct >= 100 &&
      prevPctRef.current < 100 &&
      autoCinemaPlayedRoundRef.current !== session.roundNumber
    ) {
      autoCinemaPlayedRoundRef.current = session.roundNumber;
      const timer = window.setTimeout(() => {
        setShowReady2027Cinema(true);
      }, 1150);
      prevPctRef.current = effectivePct;
      return () => window.clearTimeout(timer);
    }
    prevPctRef.current = effectivePct;
  }, [effectivePct, session.roundNumber]);

  // Reset auto-cinema tracker when starting a new round
  useEffect(() => {
    if (realPct < 100 && demoProgressPct === null) {
      autoCinemaPlayedRoundRef.current = null;
      setShowReady2027Cinema(false);
    }
  }, [session.roundNumber, realPct, demoProgressPct]);

  // Optional 120-Participant Rehearsal Simulation climbs smoothly from current % to 100% and triggers Ready 2027 cinema!
  useEffect(() => {
    if (!demo120Active) {
      setDemoProgressPct(null);
      return;
    }
    setDemoProgressPct((prev) => (prev !== null && prev < 95 ? prev : 12));
    const timer = window.setInterval(() => {
      setDemoProgressPct((prev) => {
        const cur = prev ?? 12;
        if (cur >= 100) {
          window.clearInterval(timer);
          window.setTimeout(() => {
            setDemo120Active(false);
            setShowReady2027Cinema(true);
          }, 900);
          return 100;
        }
        return Math.min(100, cur + 3.4);
      });
    }, 320);
    return () => window.clearInterval(timer);
  }, [demo120Active]);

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
      window.setTimeout(measureCoreCenter, 90);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [measureCoreCenter]);

  const enterFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      }
    } catch {
      // Fallback CSS fullscreen if browser blocks requestFullscreen
      setIsFullscreen(true);
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore
    }
    setIsFullscreen(false);
  };

  const handleCoreImpact = useCallback(() => {
    setImpactPulse(true);
    playStageBeamImpactTone(soundMuted);
    window.setTimeout(() => setImpactPulse(false), 210);
  }, [soundMuted]);

  return (
    <div>
      {/* Panitia Control Bar — ONLY shown outside Fullscreen so Fullscreen stays 100% pure Logo & Animation! */}
      {!isFullscreen ? (
        <div className="stage-operator-toolbar">
          <div>
            <div className="bnd-kicker-tag">STAGE OPERATOR CONSOLE &bull; CAC TEGAL 52</div>
            <h1 className="operator-heading">{session.eventTitle}</h1>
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
              id="stage-demo-120-btn"
              type="button"
              className="ghost-btn hud-mini-btn"
              onClick={() => {
                setShowReady2027Cinema(false);
                setDemo120Active((v) => !v);
              }}
            >
              {demo120Active ? 'Hentikan Simulasi 120' : 'Simulasi 120 Peserta'}
            </button>

            <button
              id="stage-play-cinema-btn"
              type="button"
              className="ghost-btn hud-mini-btn"
              onClick={() => setShowReady2027Cinema(true)}
            >
              Putar Video Ready 2027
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
                Atur Target &amp; Sesi
              </button>
            ) : null}

            <button
              id="stage-fullscreen-btn"
              type="button"
              className="primary-btn"
              onClick={enterFullscreen}
            >
              Layar Penuh 4K (Fokus Logo)
            </button>
          </div>
        </div>
      ) : null}

      {/* THE 4K STAGE CANVAS CONTAINER */}
      <section
        ref={stageRef}
        className={`stage-frame ${isFullscreen ? 'fullscreen-active pure-logo-focus' : ''}`}
        aria-label="Layar Utama 4K ASO Tegal 52"
      >
        {/* Post-100% Grand Finale Cinematic Movie: Mountains -> Valleys -> Futuristic Megatower ("READY 2027 TEGAL") */}
        {showReady2027Cinema ? (
          <Ready2027CinemaOverlay
            logoSrc={activeLogoSrc}
            soundMuted={soundMuted}
            isFullscreen={isFullscreen}
            onExitFullscreen={exitFullscreen}
            onCloseCinema={() => setShowReady2027Cinema(false)}
            onOpenLeaderboard={onOpenLeaderboard}
          />
        ) : (
          <>
            {/* 4K 60fps Multi-Spectrum Rays + 120 Participant Star Constellation + Incoming Energy Beams */}
            <QuantumEnergyCanvas
              progressPct={effectivePct}
              participants={participants}
              incomingPulses={recentPulses}
              demo120Active={demo120Active}
              isFullscreen={isFullscreen}
              onCoreImpact={handleCoreImpact}
              targetCenterXRatio={coreRatio.x}
              targetCenterYRatio={coreRatio.y}
            />

            <div className="horizon-v-ribbons" aria-hidden="true" />

            {/* IN FULLSCREEN: ONLY ONE DISCREET CLOSE FULLSCREEN BUTTON — ZERO OTHER SETTINGS OR CLUTTER! */}
            {isFullscreen ? (
              <button
                id="exit-pure-fullscreen-btn"
                type="button"
                className="fs-minimal-close-btn fs-corner-anchor"
                onClick={exitFullscreen}
                title="Keluar Layar Penuh"
              >
                ✕ Tutup Layar Penuh
              </button>
            ) : null}

            <div className="stage-content-layer">
              <div
                className={`stage-centerpiece ${
                  isFullscreen || !showQrDock ? 'qr-hidden' : ''
                }`}
              >
                <div className="logo-vault">
                  {/* Pure Transparent Tameng Core (No dark background box — merges seamlessly into the festive rays!) */}
                  <div
                    ref={coreVaultRef}
                    className={`tameng-sanctuary ${impactPulse ? 'impact-surge' : ''} ${
                      isFullyRevealed ? 'core-complete' : ''
                    }`}
                  >
                    <div className="telemetry-halo outer-halo" aria-hidden="true" />
                    <div className="telemetry-halo inner-halo" aria-hidden="true" />

                    <svg
                      className="logo-progress-ring-svg"
                      viewBox="0 0 440 440"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="bndRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#00F0FF" />
                          <stop offset="35%" stopColor="#12F7A8" />
                          <stop offset="68%" stopColor="#FFD000" />
                          <stop offset="100%" stopColor="#FF2452" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="220"
                        cy="220"
                        r={radius}
                        fill="none"
                        stroke="rgba(148, 220, 255, 0.14)"
                        strokeWidth="4"
                      />
                      <circle
                        cx="220"
                        cy="220"
                        r={radius}
                        fill="none"
                        stroke="url(#bndRingGrad)"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        style={{
                          transition: 'stroke-dashoffset 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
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
                          renderMode="hologram"
                        />
                      </div>

                      <div
                        className={`logo-revealed-layer ${
                          isFullyRevealed ? 'fully-revealed' : ''
                        }`}
                        style={{ clipPath: revealClipPath }}
                      >
                        <ConferenceEmblem
                          logoType={session.logoType}
                          logoPreset={session.logoPreset}
                          logoCustomUrl={session.logoCustomUrl}
                          logoLabel={session.logoLabel}
                          renderMode="materialized"
                        />
                        <div className="shield-metallic-sheen" aria-hidden="true" />
                      </div>

                      {effectivePct > 0.5 && effectivePct < 99.8 ? (
                        <div
                          className="plasma-wavefront-line"
                          style={{ bottom: `${effectivePct}%` }}
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  </div>

                  {/* Minimalist Sleek Charge Readout floating gently below the shield tip */}
                  <div className="pure-charge-badge">
                    <span className="pure-charge-pct">{effectivePct.toFixed(0)}%</span>
                    {!isFullscreen ? (
                      <span className="pure-charge-sub mono-num">
                        {totalEnergy.toLocaleString('id-ID')} / {target.toLocaleString('id-ID')}{' '}
                        POWER &bull;{' '}
                        {(demo120Active ? 120 : participantCount).toLocaleString('id-ID')} PESERTA{' '}
                        &bull; {totalClicks.toLocaleString('id-ID')} KLIK
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* QR Code Join Dock ONLY shown outside Fullscreen so Fullscreen is 100% pure Logo & Festive Animation */}
                {!isFullscreen && showQrDock ? (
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
                      Scan dengan kamera HP, masuk nama asli, dan kirimkan energi ke tameng{' '}
                      <strong>ASO Tegal 52</strong>!
                    </p>
                    {joinUrlDisplay ? (
                      <div className="qr-domain-tag mono-num">{joinUrlDisplay}</div>
                    ) : null}
                  </aside>
                ) : null}
              </div>

              {!isFullscreen && isFullyRevealed ? (
                <div className="stage-reveal-banner">
                  <div>
                    <strong className="reveal-headline">
                      ASO TEGAL 52 MENYALA 100% — READY 2027 TEGAL!
                    </strong>
                    <span className="reveal-subcopy">
                      Putar kembali video sinematik puncak menara atau tampilkan podium peraih{' '}
                      <strong>{session.rewardTitle}</strong>.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => setShowReady2027Cinema(true)}
                    >
                      Putar Video Ready 2027
                    </button>
                    <button
                      id="stage-view-winners-btn"
                      type="button"
                      className="primary-btn"
                      onClick={onOpenLeaderboard}
                    >
                      Podium Pemenang Reward
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
