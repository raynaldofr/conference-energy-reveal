import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VideoFitMode, extractYouTubeVideoId } from '../utils/finaleVideoStore';

interface FinaleVideoOverlayProps {
  videoSrc: string;
  loopVideo: boolean;
  fitMode: VideoFitMode;
  soundMuted: boolean;
  isFullscreen: boolean;
  onExitFullscreen?: () => void;
  onCloseVideo: () => void;
  onOpenLeaderboard?: () => void;
}

/**
 * Broadcast-clean 4K Finale Video Player:
 * - Automatically plays the admin-uploaded MP4/WebM (or video URL) when energy reaches 100%
 * - Auto-hides mouse cursor and HUD controls during playback for pure 4K cinema projection
 * - Holds cleanly on the final frame when playback finishes (unless loopVideo is true)
 * - Gracefully rescues sound if browser autoplay policy blocks unmuted start
 */
export const FinaleVideoOverlay: React.FC<FinaleVideoOverlayProps> = ({
  videoSrc,
  loopVideo,
  fitMode,
  soundMuted,
  isFullscreen,
  onExitFullscreen,
  onCloseVideo,
  onOpenLeaderboard,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const [hudVisible, setHudVisible] = useState(true);
  const [hasEnded, setHasEnded] = useState(false);
  const [needsSoundUnmutePrompt, setNeedsSoundUnmutePrompt] = useState(false);

  const youtubeId = extractYouTubeVideoId(videoSrc);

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
    if (!vid) return;
    setHasEnded(false);
    vid.currentTime = 0;
    vid.muted = soundMuted;

    try {
      await vid.play();
      setNeedsSoundUnmutePrompt(false);
    } catch {
      // Fallback if browser autoplay requires initial mute before user gesture
      try {
        vid.muted = true;
        await vid.play();
        if (!soundMuted) {
          setNeedsSoundUnmutePrompt(true);
        }
      } catch {
        // User can tap play manually if completely restricted
      }
    }
  }, [soundMuted]);

  useEffect(() => {
    if (youtubeId) return;
    void startPlayback();
  }, [videoSrc, youtubeId, startPlayback]);

  useEffect(() => {
    if (videoRef.current && !needsSoundUnmutePrompt) {
      videoRef.current.muted = soundMuted;
    }
  }, [soundMuted, needsSoundUnmutePrompt]);

  const handleManualUnmute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = false;
    vid.play().catch(() => {});
    setNeedsSoundUnmutePrompt(false);
  };

  return (
    <div
      className={`finale-video-overlay ${!hudVisible && !hasEnded ? 'cursor-hidden' : ''}`}
      onMouseMove={scheduleHideHud}
      onTouchStart={scheduleHideHud}
      role="region"
      aria-label="Pemutar Video Finale 100%"
    >
      {youtubeId ? (
        <iframe
          className="finale-youtube-frame"
          src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1&controls=0&playsinline=1${
            loopVideo ? `&loop=1&playlist=${youtubeId}` : ''
          }`}
          title="Finale Video"
          allow="autoplay; fullscreen; encrypted-media"
          allowFullScreen
        />
      ) : (
        <video
          ref={videoRef}
          src={videoSrc}
          className={`finale-native-video ${fitMode === 'cover' ? 'fit-cover' : 'fit-contain'}`}
          playsInline
          preload="auto"
          loop={loopVideo}
          onEnded={() => {
            setHasEnded(true);
            setHudVisible(true);
          }}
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
            ✕ Kembali ke Logo
          </button>
        )}
      </div>

      {/* Discreet Bottom-Right Controls (shown on hover or when video finishes) */}
      <div className={`cinema-end-dock ${hudVisible || hasEnded ? 'visible' : 'hidden'}`}>
        {!youtubeId ? (
          <button
            id="video-replay-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={() => void startPlayback()}
          >
            ↻ Putar Ulang Video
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

        {!isFullscreen && hasEnded && onOpenLeaderboard ? (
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
