import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VideoFitMode, extractYouTubeVideoId } from '../utils/finaleVideoStore';

interface FinaleVideoOverlayProps {
  finaleSrc: string;
  loopSrc: string;
  initialPhase?: 'finale' | 'loop';
  fitMode: VideoFitMode;
  soundMuted: boolean;
  muteLoopVideo?: boolean;
  isFullscreen: boolean;
  onExitFullscreen?: () => void;
  onCloseVideo: () => void;
  onOpenLeaderboard?: () => void;
}

/**
 * Broadcast-clean 4K Dual-Stage Video Player:
 * 1. Phase 'finale': Plays the Admin's main 100% Finale Video once.
 * 2. Phase 'loop': Automatically transitions into the Admin's Looping End Video
 *    on continuous repeat (muted by default so stage audio stays clean) until closed.
 */
export const FinaleVideoOverlay: React.FC<FinaleVideoOverlayProps> = ({
  finaleSrc,
  loopSrc,
  initialPhase = 'finale',
  fitMode,
  soundMuted,
  muteLoopVideo = true,
  isFullscreen,
  onExitFullscreen,
  onCloseVideo,
  onOpenLeaderboard,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const resolvedStartPhase: 'finale' | 'loop' =
    initialPhase === 'loop' && loopSrc
      ? 'loop'
      : finaleSrc
        ? 'finale'
        : 'loop';

  const [phase, setPhase] = useState<'finale' | 'loop'>(resolvedStartPhase);
  const [hudVisible, setHudVisible] = useState(true);
  const [hasEnded, setHasEnded] = useState(false);
  const [needsSoundUnmutePrompt, setNeedsSoundUnmutePrompt] = useState(false);

  useEffect(() => {
    setPhase(resolvedStartPhase);
    setHasEnded(false);
  }, [resolvedStartPhase, finaleSrc, loopSrc]);

  const activeSrc = phase === 'loop' && loopSrc ? loopSrc : finaleSrc || loopSrc;
  const isLoopingActive = phase === 'loop' && Boolean(loopSrc);
  const effectiveMuted = soundMuted || (isLoopingActive && muteLoopVideo);
  const youtubeId = extractYouTubeVideoId(activeSrc);

  const scheduleHideHud = useCallback(() => {
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
    setHudVisible(true);
    idleTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 2300);
  }, []);

  useEffect(() => {
    scheduleHideHud();
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [scheduleHideHud]);

  const startPlayback = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || !activeSrc) return;
    setHasEnded(false);
    vid.currentTime = 0;
    vid.muted = effectiveMuted;
    setNeedsSoundUnmutePrompt(false);

    try {
      await vid.play();
    } catch {
      try {
        vid.muted = true;
        await vid.play();
        if (!effectiveMuted) {
          setNeedsSoundUnmutePrompt(true);
        }
      } catch {
        // Ignore if user interaction required
      }
    }
  }, [activeSrc, effectiveMuted]);

  useEffect(() => {
    if (youtubeId) return;
    void startPlayback();
  }, [activeSrc, phase, youtubeId, startPlayback]);

  useEffect(() => {
    if (videoRef.current && !needsSoundUnmutePrompt) {
      videoRef.current.muted = effectiveMuted;
    }
  }, [effectiveMuted, needsSoundUnmutePrompt]);

  const handleManualUnmute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = false;
    vid.play().catch(() => {});
    setNeedsSoundUnmutePrompt(false);
  };

  const handleNativeEnded = () => {
    if (phase === 'finale' && loopSrc) {
      // Seamless automatic transition to the Looping End Video!
      setPhase('loop');
      setHasEnded(false);
      return;
    }
    setHasEnded(true);
    setHudVisible(true);
  };

  return (
    <div
      className={`finale-video-overlay ${!hudVisible && !hasEnded ? 'cursor-hidden' : ''}`}
      onMouseMove={scheduleHideHud}
      onTouchStart={scheduleHideHud}
      role="region"
      aria-label={isLoopingActive ? 'Video Looping Penutup' : 'Pemutar Video Finale 100%'}
    >
      {youtubeId ? (
        <iframe
          key={`${phase}_${youtubeId}`}
          className="finale-youtube-frame"
          src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1&controls=0&playsinline=1${
            effectiveMuted ? '&mute=1' : ''
          }${isLoopingActive ? `&loop=1&playlist=${youtubeId}` : ''}`}
          title="Finale Video"
          allow="autoplay; fullscreen; encrypted-media"
          allowFullScreen
        />
      ) : (
        <video
          key={`${phase}_${activeSrc}`}
          ref={videoRef}
          src={activeSrc}
          className={`finale-native-video ${fitMode === 'cover' ? 'fit-cover' : 'fit-contain'}`}
          playsInline
          preload="auto"
          muted={effectiveMuted}
          loop={isLoopingActive}
          onEnded={handleNativeEnded}
        />
      )}

      {/* Rescue pill ONLY if browser blocked unmuted autoplay */}
      {needsSoundUnmutePrompt ? (
        <button
          id="finale-unmute-rescue-btn"
          type="button"
          className="unmute-rescue-pill"
          onClick={handleManualUnmute}
        >
          🔊 Aktifkan Suara Video
        </button>
      ) : null}

      {/* Top-Right Minimalist Close / Exit Fullscreen Button (auto-hides when mouse is idle) */}
      <div className={`cinema-top-right-ctrl ${hudVisible || hasEnded ? 'visible' : 'hidden'}`}>
        {isFullscreen && onExitFullscreen ? (
          <button
            id="video-exit-fullscreen-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={onExitFullscreen}
          >
            ✕ Tutup Layar Penuh
          </button>
        ) : (
          <button
            id="video-close-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={onCloseVideo}
          >
            ✕ Tutup Video (Kembali ke Logo)
          </button>
        )}
      </div>

      {/* Discreet Bottom-Right Controls (auto-hides during playback; reappears on mouse move) */}
      <div className={`cinema-end-dock ${hudVisible || hasEnded ? 'visible' : 'hidden'}`}>
        {finaleSrc && phase === 'loop' ? (
          <button
            id="video-replay-finale-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={() => {
              setPhase('finale');
              setHasEnded(false);
            }}
          >
            ↻ Putar Ulang Video Finale
          </button>
        ) : !youtubeId ? (
          <button
            id="video-replay-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={() => void startPlayback()}
          >
            ↻ Putar Ulang
          </button>
        ) : null}

        {loopSrc && phase === 'finale' ? (
          <button
            id="video-jump-loop-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={() => {
              setPhase('loop');
              setHasEnded(false);
            }}
          >
            ⏭ Lanjut ke Video Looping
          </button>
        ) : null}

        <button
          id="video-back-logo-btn"
          type="button"
          className="fs-minimal-close-btn"
          onClick={onCloseVideo}
        >
          Tampilkan Logo
        </button>

        {!isFullscreen && (hasEnded || isLoopingActive) && onOpenLeaderboard ? (
          <button
            id="video-winners-btn"
            type="button"
            className="primary-btn"
            onClick={onOpenLeaderboard}
          >
            Podium Pemenang Reward
          </button>
        ) : null}
      </div>
    </div>
  );
};
