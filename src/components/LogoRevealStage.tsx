import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ConferenceParticipant, ConferenceSession, EnergyPulse } from '../types/conference';
import { ConferenceEmblem } from './ConferenceEmblem';
import { QuantumEnergyCanvas } from './QuantumEnergyCanvas';
import { FinaleVideoOverlay } from './FinaleVideoOverlay';
import { playStageBeamImpactTone } from '../utils/soundEffects';
import {
  FINALE_VIDEO_CHANGED_EVENT,
  VideoFitMode,
  getLocalVideoForSlot,
  readDualVideoPrefs,
} from '../utils/finaleVideoStore';

interface LogoRevealStageProps {
  session: ConferenceSession;
  participants: ConferenceParticipant[];
  totalEnergy: number;
  totalClicks: number;
  participantCount: number;
  recentPulses: EnergyPulse[];
  isAuthenticated: boolean;
  soundMuted: boolean;
  externalVideoPreviewRequest?: { seq: number; phase: 'finale' | 'loop' } | null;
  onRequestSignIn: () => void;
  onOpenLeaderboard: () => void;
  onOpenHostControls?: () => void;
  onBoostEnergy?: (amount: number) => Promise<void>;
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
  externalVideoPreviewRequest = null,
  onRequestSignIn,
  onOpenLeaderboard,
  onOpenHostControls,
  onBoostEnergy,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const coreVaultRef = useRef<HTMLDivElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showQrDock, setShowQrDock] = useState(true);
  const [demo120Active, setDemo120Active] = useState(false);
  const [demoProgressPct, setDemoProgressPct] = useState<number | null>(null);
  const [isBoosting, setIsBoosting] = useState(false);

  // Dual Admin Videos: 1) Video Finale Utama (1x), 2) Video Looping Akhir (continuous repeat)
  const [finaleVideoSrc, setFinaleVideoSrc] = useState<string>('');
  const [finaleVideoLabel, setFinaleVideoLabel] = useState<string>('');
  const [loopVideoSrc, setLoopVideoSrc] = useState<string>('');
  const [loopVideoLabel, setLoopVideoLabel] = useState<string>('');
  const [finaleFit, setFinaleFit] = useState<VideoFitMode>('contain');
  const [muteLoopVideo, setMuteLoopVideo] = useState<boolean>(true);
  const [isPlayingFinaleVideo, setIsPlayingFinaleVideo] = useState(false);
  const [videoInitialPhase, setVideoInitialPhase] = useState<'finale' | 'loop'>('finale');

  const [qrSvg, setQrSvg] = useState<string>('');
  const [joinUrlDisplay, setJoinUrlDisplay] = useState<string>('');
  const [coreRatio, setCoreRatio] = useState({ x: 0.5, y: 0.5 });
  const [impactPulse, setImpactPulse] = useState(false);

  const autoVideoPlayedRoundRef = useRef<number | null>(null);
  const prevPctRef = useRef<number>(0);

  const target = Math.max(50, session.targetEnergy);
  const realPct =
    session.status === 'revealed'
      ? 100
      : Math.min(100, Math.max(0, (totalEnergy / target) * 100));

  const effectivePct = demoProgressPct !== null ? demoProgressPct : realPct;
  const isFullyRevealed = effectivePct >= 100;

  const topInsetPct = Math.max(0, 100 - effectivePct);
  const revealClipPath = `inset(${topInsetPct.toFixed(1)}% 0% 0% 0%)`;

  const radius = 204;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (effectivePct / 100) * circumference;

  const hasAnyConfiguredVideo = Boolean(finaleVideoSrc || loopVideoSrc);

  // Load & sync both configured Finale & Looping videos from IndexedDB or URL prefs
  const reloadConfiguredVideos = useCallback(async () => {
    const prefs = readDualVideoPrefs();
    setFinaleFit(prefs.fitMode);
    setMuteLoopVideo(prefs.muteLoopVideo);

    const [localFinale, localLoop] = await Promise.all([
      getLocalVideoForSlot('finale').catch(() => null),
      getLocalVideoForSlot('loop').catch(() => null),
    ]);

    if (localFinale && localFinale.blob) {
      const objUrl = URL.createObjectURL(localFinale.blob);
      setFinaleVideoSrc((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return objUrl;
      });
      setFinaleVideoLabel(localFinale.fileName);
    } else {
      setFinaleVideoSrc((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return prefs.finaleUrl;
      });
      setFinaleVideoLabel(prefs.finaleUrl ? 'Link Finale' : '');
    }

    if (localLoop && localLoop.blob) {
      const objUrl = URL.createObjectURL(localLoop.blob);
      setLoopVideoSrc((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return objUrl;
      });
      setLoopVideoLabel(localLoop.fileName);
    } else {
      setLoopVideoSrc((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return prefs.loopUrl;
      });
      setLoopVideoLabel(prefs.loopUrl ? 'Link Looping' : '');
    }
  }, []);

  useEffect(() => {
    void reloadConfiguredVideos();
    const handler = () => {
      void reloadConfiguredVideos();
    };
    window.addEventListener(FINALE_VIDEO_CHANGED_EVENT, handler);
    return () => {
      window.removeEventListener(FINALE_VIDEO_CHANGED_EVENT, handler);
    };
  }, [reloadConfiguredVideos]);

  useEffect(() => {
    if (externalVideoPreviewRequest && externalVideoPreviewRequest.seq > 0 && hasAnyConfiguredVideo) {
      setVideoInitialPhase(externalVideoPreviewRequest.phase);
      setIsPlayingFinaleVideo(true);
    }
  }, [externalVideoPreviewRequest, hasAnyConfiguredVideo]);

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

  // Auto-play the Admin's Finale Video (then Looping End Video) when energy reaches 100%!
  useEffect(() => {
    if (
      effectivePct >= 100 &&
      prevPctRef.current < 100 &&
      hasAnyConfiguredVideo &&
      autoVideoPlayedRoundRef.current !== session.roundNumber
    ) {
      autoVideoPlayedRoundRef.current = session.roundNumber;
      const timer = window.setTimeout(() => {
        setVideoInitialPhase(finaleVideoSrc ? 'finale' : 'loop');
        setIsPlayingFinaleVideo(true);
      }, 1300);
      prevPctRef.current = effectivePct;
      return () => window.clearTimeout(timer);
    }
    prevPctRef.current = effectivePct;
  }, [effectivePct, hasAnyConfiguredVideo, finaleVideoSrc, session.roundNumber]);

  // Reset playback state when starting a new round
  useEffect(() => {
    if (realPct < 100 && demoProgressPct === null) {
      autoVideoPlayedRoundRef.current = null;
      setIsPlayingFinaleVideo(false);
    }
  }, [session.roundNumber, realPct, demoProgressPct]);

  // 120-Participant Rehearsal Simulation climbs smoothly to 100% and triggers the uploaded Finale -> Loop video!
  useEffect(() => {
    if (!demo120Active) {
      setDemoProgressPct(null);
      return;
    }
    setDemoProgressPct((prev) => (prev !== null && prev < 95 ? prev : 15));
    const timer = window.setInterval(() => {
      setDemoProgressPct((prev) => {
        const cur = prev ?? 15;
        if (cur >= 100) {
          window.clearInterval(timer);
          window.setTimeout(() => {
            setDemo120Active(false);
            if (hasAnyConfiguredVideo) {
              setVideoInitialPhase(finaleVideoSrc ? 'finale' : 'loop');
              setIsPlayingFinaleVideo(true);
            }
          }, 1100);
          return 100;
        }
        return Math.min(100, cur + 3.5);
      });
    }, 300);
    return () => window.clearInterval(timer);
  }, [demo120Active, hasAnyConfiguredVideo, finaleVideoSrc]);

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

  const lastImpactToneMsRef = useRef(0);
  const handleCoreImpact = useCallback(() => {
    const now = performance.now();
    if (now - lastImpactToneMsRef.current < 240) return;
    lastImpactToneMsRef.current = now;
    setImpactPulse(true);
    playStageBeamImpactTone(soundMuted);
    window.setTimeout(() => setImpactPulse(false), 180);
  }, [soundMuted]);

  const triggerStageBoost = async (amount: number) => {
    if (!onBoostEnergy || isBoosting || session.status === 'paused') return;
    setIsBoosting(true);
    try {
      await onBoostEnergy(amount);
    } finally {
      setIsBoosting(false);
    }
  };

  return (
    <div>
      {/* Panitia Operator Bar — ONLY visible outside Fullscreen */}
      {!isFullscreen ? (
        <div className="stage-operator-toolbar">
          <div>
            <div className="bnd-kicker-tag">STAGE OPERATOR CONSOLE &bull; CAC TEGAL 52</div>
            <h1 className="operator-heading">{session.eventTitle}</h1>
            <span
              style={{
                fontSize: '0.76rem',
                color: hasAnyConfiguredVideo ? 'var(--emerald-live)' : 'var(--text-secondary)',
              }}
            >
              {hasAnyConfiguredVideo
                ? `🎬 Video Siap: ${finaleVideoLabel || 'Finale'}${loopVideoLabel ? ` ➔ ↻ ${loopVideoLabel}` : ''}`
                : '🎬 Belum ada Video Finale / Looping (Upload di Panel Panitia)'}
            </span>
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

            {onBoostEnergy ? (
              <>
                <button
                  id="stage-boost-50-btn"
                  type="button"
                  className="ghost-btn hud-mini-btn"
                  disabled={isBoosting || session.status === 'paused'}
                  onClick={() => void triggerStageBoost(50)}
                  title="Tambah +50 Power langsung dari panitia"
                >
                  {isBoosting ? '...' : '+50 ⚡'}
                </button>
                <button
                  id="stage-boost-100-btn"
                  type="button"
                  className="ghost-btn hud-mini-btn"
                  disabled={isBoosting || session.status === 'paused'}
                  onClick={() => void triggerStageBoost(100)}
                  title="Tambah +100 Power langsung dari panitia"
                >
                  {isBoosting ? '...' : '+100 ⚡'}
                </button>
                <button
                  id="stage-boost-250-btn"
                  type="button"
                  className="ghost-btn hud-mini-btn"
                  disabled={isBoosting || session.status === 'paused'}
                  onClick={() => void triggerStageBoost(250)}
                  title="Tambah +250 Power langsung dari panitia"
                >
                  {isBoosting ? '...' : '+250 ⚡'}
                </button>
              </>
            ) : null}

            <button
              id="stage-demo-120-btn"
              type="button"
              className="ghost-btn hud-mini-btn"
              onClick={() => {
                setIsPlayingFinaleVideo(false);
                setDemo120Active((v) => !v);
              }}
            >
              {demo120Active ? 'Hentikan Simulasi 120' : 'Simulasi 120 Peserta'}
            </button>

            {finaleVideoSrc ? (
              <button
                id="stage-play-finale-video-btn"
                type="button"
                className="ghost-btn hud-mini-btn"
                onClick={() => {
                  setVideoInitialPhase('finale');
                  setIsPlayingFinaleVideo(true);
                }}
              >
                ▶ Uji Finale
              </button>
            ) : null}

            {loopVideoSrc ? (
              <button
                id="stage-play-loop-video-btn"
                type="button"
                className="ghost-btn hud-mini-btn"
                onClick={() => {
                  setVideoInitialPhase('loop');
                  setIsPlayingFinaleVideo(true);
                }}
              >
                ↻ Uji Looping
              </button>
            ) : null}

            {!hasAnyConfiguredVideo && onOpenHostControls ? (
              <button
                id="stage-upload-video-shortcut-btn"
                type="button"
                className="ghost-btn hud-mini-btn"
                onClick={onOpenHostControls}
              >
                + Upload Video Finale
              </button>
            ) : null}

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
                Panel Panitia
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

      {/* 4K STAGE PROJECTION FRAME */}
      <section
        ref={stageRef}
        className={`stage-frame ${isFullscreen ? 'fullscreen-active pure-logo-focus' : ''}`}
        aria-label="Layar Utama 4K ASO Tegal 52"
      >
        {isPlayingFinaleVideo && hasAnyConfiguredVideo ? (
          <FinaleVideoOverlay
            finaleSrc={finaleVideoSrc}
            loopSrc={loopVideoSrc}
            initialPhase={videoInitialPhase}
            fitMode={finaleFit}
            soundMuted={soundMuted}
            muteLoopVideo={muteLoopVideo}
            isFullscreen={isFullscreen}
            onExitFullscreen={exitFullscreen}
            onCloseVideo={() => setIsPlayingFinaleVideo(false)}
            onOpenLeaderboard={onOpenLeaderboard}
          />
        ) : (
          <>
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

                {!isFullscreen && showQrDock ? (
                  <aside className="stage-side-dock" aria-label="Pindai QR untuk kirim energi">
                    <div className="dock-kicker">SCAN &amp; SHARE ENERGY</div>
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
                      Scan QR, isi nama asli, pilih warna &amp; emot, lalu tembakkan energi ke{' '}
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
                      ASO TEGAL 52 MENYALA PENUH 100%!
                    </strong>
                    <span className="reveal-subcopy">
                      {hasAnyConfiguredVideo
                        ? 'Putar kembali Video Finale / Looping Anda atau buka Podium Pemenang Reward.'
                        : 'Saatnya menampilkan Podium Pemenang Reward.'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    {finaleVideoSrc ? (
                      <button
                        type="button"
                        className="ghost-btn"
                        onClick={() => {
                          setVideoInitialPhase('finale');
                          setIsPlayingFinaleVideo(true);
                        }}
                      >
                        ▶ Putar Video Finale
                      </button>
                    ) : null}
                    {loopVideoSrc ? (
                      <button
                        type="button"
                        className="ghost-btn"
                        onClick={() => {
                          setVideoInitialPhase('loop');
                          setIsPlayingFinaleVideo(true);
                        }}
                      >
                        ↻ Putar Video Looping
                      </button>
                    ) : null}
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
