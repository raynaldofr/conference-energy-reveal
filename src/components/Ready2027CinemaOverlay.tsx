import React, { useEffect, useRef, useState } from 'react';
import { startReady2027CinematicScore } from '../utils/soundEffects';

interface Ready2027CinemaOverlayProps {
  logoSrc: string;
  soundMuted: boolean;
  isFullscreen: boolean;
  onExitFullscreen?: () => void;
  onCloseCinema: () => void;
  onOpenLeaderboard?: () => void;
}

interface CloudBank {
  xRatio: number;
  yRatio: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
}

interface ThrusterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Full-bleed 4K 60fps Cinematic Sequence ("READY 2027 TEGAL"):
 * - 0.0s - 3.4s: 100% Supernova Liftoff — ASO Tegal 52 shield ignites and launches skyward
 * - 3.0s - 11.2s: Soaring across majestic Indonesian volcanic mountains & golden dawn river valleys
 * - 10.5s - 18.0s: Breaking through clouds into the futuristic smart metropolis, rising up the skyscrapers
 * - 18.0s - 24.0s+: Crowning the pinnacle of the central Megatower with skyward beacon & "READY 2027 TEGAL"
 */
export const Ready2027CinemaOverlay: React.FC<Ready2027CinemaOverlayProps> = ({
  logoSrc,
  soundMuted,
  isFullscreen,
  onExitFullscreen,
  onCloseCinema,
  onOpenLeaderboard,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [replayNonce, setReplayNonce] = useState(0);
  const [showEndControls, setShowEndControls] = useState(false);

  useEffect(() => {
    setShowEndControls(false);
    const stopScore = startReady2027CinematicScore(soundMuted);
    const controlsTimer = window.setTimeout(() => {
      setShowEndControls(true);
    }, 19800);

    return () => {
      stopScore();
      window.clearTimeout(controlsTimer);
    };
  }, [replayNonce, soundMuted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logoImg = new Image();
    logoImg.src = logoSrc || '/aso-tegal-52.png';

    const mountainImg = new Image();
    mountainImg.src = '/cinema-mountains-valley.jpg';

    const cityImg = new Image();
    cityImg.src = '/cinema-futuristic-megatower.jpg';

    let animId = 0;
    const size = { w: window.innerWidth, h: window.innerHeight };

    const handleResize = () => {
      const parent = canvas.parentElement;
      const rect = parent
        ? parent.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      size.w = Math.max(320, rect.width);
      size.h = Math.max(320, rect.height);
      canvas.width = Math.round(size.w * dpr);
      canvas.height = Math.round(size.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const clouds: CloudBank[] = Array.from({ length: 14 }, (_, i) => ({
      xRatio: (i / 14) * 1.2 - 0.1,
      yRatio: 0.25 + (i % 5) * 0.16,
      rx: 180 + (i % 4) * 95,
      ry: 54 + (i % 3) * 28,
      speed: (i % 2 === 0 ? 1 : -1) * (0.008 + (i % 4) * 0.004),
      alpha: 0.16 + (i % 3) * 0.07,
    }));

    const particles: ThrusterParticle[] = [];
    const startMs = performance.now();
    let dockedFlashTriggered = false;
    let dockShockRadius = 0;
    let dockShockAlpha = 0;

    /**
     * Draws an image with virtual camera zoom and normalized focus target (focusX, focusY in 0..1 image coords)
     * and returns a converter mapping image normalized coords (u, v) -> screen pixel coords (sx, sy)!
     */
    const drawCameraPlate = (
      img: HTMLImageElement,
      zoom: number,
      focusU: number,
      focusV: number,
      alpha: number
    ) => {
      const { w, h } = size;
      if (!img.complete || img.naturalWidth === 0 || alpha <= 0.001) {
        return (u: number, v: number) => ({ x: u * w, y: v * h, scale: 1 });
      }

      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const coverScale = Math.max(w / iw, h / ih) * zoom;
      const dw = iw * coverScale;
      const dh = ih * coverScale;

      // Center desired focus point (focusU, focusV) near screen center while clamping within plate bounds
      let dx = w * 0.5 - focusU * dw;
      let dy = h * 0.5 - focusV * dh;
      dx = Math.min(0, Math.max(w - dw, dx));
      dy = Math.min(0, Math.max(h - dh, dy));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();

      return (u: number, v: number) => ({
        x: dx + u * dw,
        y: dy + v * dh,
        scale: coverScale,
      });
    };

    const render = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      const { w, h } = size;

      ctx.clearRect(0, 0, w, h);

      // Deep quantum sky base
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#020B1E');
      skyGrad.addColorStop(0.55, '#0A2756');
      skyGrad.addColorStop(1, '#1E162B');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // ======================================================================
      // ACT 1 & 2: MOUNTAINS & GOLDEN DAWN RIVER VALLEYS (2.2s -> 12.2s)
      // ======================================================================
      const mtnFadeIn = smoothstep(1.8, 3.8, elapsed);
      const mtnFadeOut = 1 - smoothstep(10.2, 12.4, elapsed);
      const mtnAlpha = mtnFadeIn * mtnFadeOut;

      if (mtnAlpha > 0.005) {
        const mtnProgress = clamp01((elapsed - 2.0) / 10.2);
        // Camera ascends from lower emerald river valley (focusV 0.78 -> 0.28) while gently zooming
        const mtnZoom = 1.28 - mtnProgress * 0.2;
        const mtnFocusV = 0.78 - easeInOutCubic(mtnProgress) * 0.5;
        drawCameraPlate(mountainImg, mtnZoom, 0.5, mtnFocusV, mtnAlpha);

        // Warm golden dawn sunbeams sweeping across the valley
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sunX = w * 0.56;
        const sunY = h * (0.18 - mtnProgress * 0.08);
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.55);
        sunGlow.addColorStop(0, `rgba(255, 224, 140, ${0.32 * mtnAlpha})`);
        sunGlow.addColorStop(0.45, `rgba(255, 148, 36, ${0.14 * mtnAlpha})`);
        sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // ======================================================================
      // ACT 3 & 4: FUTURISTIC METROPOLIS & CENTRAL MEGATOWER (10.2s -> 24s+)
      // ======================================================================
      const cityAlpha = smoothstep(10.2, 12.5, elapsed);
      // Megatower circular halo summit in cinema-futuristic-megatower.jpg is at (u = 0.499, v = 0.155)
      let towerCrownScreen = { x: w * 0.5, y: h * 0.34, scale: 1 };

      if (cityAlpha > 0.005) {
        // Camera sweeps majestically from lower futuristic bridges/avenues (v = 0.76) up to frame the Megatower crown (v = 0.30)
        const cityClimb = easeInOutCubic(clamp01((elapsed - 10.4) / 7.4));
        const postDockSettle = smoothstep(18.0, 22.5, elapsed) * 0.04;
        const cityZoom = 1.32 - cityClimb * 0.24 + postDockSettle;
        const cityFocusV = 0.76 - cityClimb * 0.46;

        const mapCityPoint = drawCameraPlate(
          cityImg,
          cityZoom,
          0.5,
          cityFocusV,
          cityAlpha
        );
        towerCrownScreen = mapCityPoint(0.499, 0.152);

        // Subtle dark atmospheric top vignette after docking so "READY 2027 TEGAL" 3D headline gleams in 4K contrast!
        const titleShade = smoothstep(17.5, 19.5, elapsed);
        if (titleShade > 0.01) {
          const topVig = ctx.createLinearGradient(0, 0, 0, h * 0.42);
          topVig.addColorStop(0, `rgba(2, 10, 28, ${0.68 * titleShade})`);
          topVig.addColorStop(0.6, `rgba(4, 16, 42, ${0.28 * titleShade})`);
          topVig.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = topVig;
          ctx.fillRect(0, 0, w, h * 0.42);
        }

        // Futuristic high-speed holographic energy transit streams gliding across the lower metropolis
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 6; k++) {
          const streamT = ((elapsed * (0.22 + k * 0.04) + k * 0.19) % 1);
          const sy = h * (0.68 + (k % 3) * 0.09);
          const sx = k % 2 === 0 ? streamT * w : (1 - streamT) * w;
          const sGrad = ctx.createLinearGradient(sx - 70, sy, sx + 70, sy);
          sGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
          sGrad.addColorStop(0.5, k % 2 === 0 ? `rgba(0, 240, 255, ${0.35 * cityAlpha})` : `rgba(255, 196, 0, ${0.35 * cityAlpha})`);
          sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.strokeStyle = sGrad;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx - 70, sy);
          ctx.lineTo(sx + 70, sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // ======================================================================
      // VOLUMETRIC STRATOSPHERIC CLOUD TRANSITION WIPE (9.6s -> 13.0s)
      // ======================================================================
      const cloudTransitionPeak =
        smoothstep(9.4, 11.2, elapsed) * (1 - smoothstep(11.3, 13.4, elapsed));
      const ambientMist =
        elapsed < 13.5 ? 0.25 + cloudTransitionPeak * 0.75 : 0.12;

      ctx.save();
      for (const cl of clouds) {
        const cx = ((cl.xRatio + elapsed * cl.speed + 2) % 1.4 - 0.2) * w;
        const cy =
          cl.yRatio * h +
          (elapsed < 12 ? (elapsed * 22) % (h * 0.5) : 0);
        const cGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, cl.rx);
        const a = cl.alpha * ambientMist;
        cGrad.addColorStop(0, `rgba(255, 248, 232, ${a})`);
        cGrad.addColorStop(0.55, `rgba(186, 224, 255, ${a * 0.5})`);
        cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cGrad;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, cl.ry / cl.rx);
        ctx.beginPath();
        ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // ======================================================================
      // COMPUTE ASCENDING ASO TEGAL 52 TAMENG TRAJECTORY & DOCKING AT SUMMIT!
      // ======================================================================
      let logoX = w * 0.5;
      let logoY = h * 0.5;
      let logoH = Math.min(w, h) * 0.38;

      if (elapsed < 3.2) {
        // Act 1: Ignition & Skyward Launch from Stage Center
        const p = easeInOutCubic(elapsed / 3.2);
        logoX = w * 0.5;
        logoY = h * (0.52 - p * 0.12);
        logoH = Math.min(w, h) * (0.38 - p * 0.11);
      } else if (elapsed < 17.8) {
        // Act 2 & 3: Soaring Heroically Over Mountains, Valleys & Skyscrapers
        const flightT = (elapsed - 3.2) / 14.6;
        const dockApproach = smoothstep(14.0, 17.8, elapsed);

        const flightX = w * 0.5 + Math.sin(flightT * Math.PI * 2) * (w * 0.035) * (1 - dockApproach);
        const flightY = h * (0.42 - flightT * 0.08) + Math.cos(flightT * Math.PI * 3) * 14 * (1 - dockApproach);
        const flightSize = Math.min(w, h) * 0.27;

        const targetCrownSize = Math.min(w, h) * 0.185;
        const targetCrownY = towerCrownScreen.y - targetCrownSize * 0.34;

        logoX = flightX * (1 - dockApproach) + towerCrownScreen.x * dockApproach;
        logoY = flightY * (1 - dockApproach) + targetCrownY * dockApproach;
        logoH = flightSize * (1 - dockApproach) + targetCrownSize * dockApproach;
      } else {
        // Act 4: LOCKED MAJESTICALLY AS THE PINNACLE CROWN OF THE CENTRAL MEGATOWER!
        logoH = Math.min(w, h) * 0.185;
        logoX = towerCrownScreen.x;
        logoY = towerCrownScreen.y - logoH * 0.34;

        if (!dockedFlashTriggered) {
          dockedFlashTriggered = true;
          dockShockRadius = 30;
          dockShockAlpha = 1.0;

          // Burst celebratory golden crown sparks!
          for (let s = 0; s < 75; s++) {
            const ang = (Math.PI * 2 * s) / 75 + Math.random() * 0.2;
            const spd = 2.2 + Math.random() * 7.5;
            particles.push({
              x: logoX,
              y: logoY,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.2,
              size: 3 + Math.random() * 5.5,
              life: 0,
              maxLife: 70 + Math.random() * 55,
              color: s % 3 === 0 ? '#00F0FF' : s % 2 === 0 ? '#FFD700' : '#FFFFFF',
            });
          }
        }
      }

      // ======================================================================
      // SKYWARD GOLDEN-CYAN BEACON PILLAR & THRUSTER STREAM
      // ======================================================================
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (elapsed < 17.8) {
        // Ascending Golden-Cyan Energy Thruster Ribbon below the flying Tameng
        const tailLen = Math.min(h * 0.55, 220 + elapsed * 12);
        const tailGrad = ctx.createLinearGradient(logoX, logoY + logoH * 0.35, logoX, logoY + logoH * 0.35 + tailLen);
        tailGrad.addColorStop(0, 'rgba(255, 230, 140, 0.85)');
        tailGrad.addColorStop(0.35, 'rgba(0, 224, 255, 0.45)');
        tailGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(logoX - logoH * 0.16, logoY + logoH * 0.32);
        ctx.lineTo(logoX + logoH * 0.16, logoY + logoH * 0.32);
        ctx.lineTo(logoX + logoH * 0.42, logoY + logoH * 0.35 + tailLen);
        ctx.lineTo(logoX - logoH * 0.42, logoY + logoH * 0.35 + tailLen);
        ctx.closePath();
        ctx.fill();

        // Spawn downward golden stardust motes along flight path
        for (let p = 0; p < 3; p++) {
          particles.push({
            x: logoX + (Math.random() - 0.5) * logoH * 0.42,
            y: logoY + logoH * 0.34,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 2.8 + Math.random() * 3.8,
            size: 2.2 + Math.random() * 3.8,
            life: 0,
            maxLife: 38 + Math.random() * 24,
            color: Math.random() > 0.35 ? '#FFD000' : '#00F0FF',
          });
        }
      } else {
        // ACT 4 CROWNED MEGATOWER SKYWARD LIGHT PILLAR & ROTATING GOD-RAYS!
        const beaconFade = smoothstep(17.8, 18.8, elapsed);

        // Vertical Skyward Beacon Beam shooting from Megatower crown into the heavens
        const bWidth = logoH * 0.36;
        const bGrad = ctx.createLinearGradient(logoX, towerCrownScreen.y, logoX, 0);
        bGrad.addColorStop(0, `rgba(255, 232, 150, ${0.75 * beaconFade})`);
        bGrad.addColorStop(0.45, `rgba(0, 224, 255, ${0.38 * beaconFade})`);
        bGrad.addColorStop(1, 'rgba(0, 194, 255, 0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(logoX - bWidth * 0.5, 0, bWidth, towerCrownScreen.y);

        // Rotating Crown Sunbeams around the Megatower Pinnacle
        ctx.save();
        ctx.translate(logoX, logoY);
        ctx.rotate(elapsed * 0.16);
        const rays = 16;
        const rLen = Math.min(w, h) * 0.44;
        for (let r = 0; r < rays; r++) {
          ctx.rotate((Math.PI * 2) / rays);
          const rg = ctx.createLinearGradient(20, 0, rLen, 0);
          rg.addColorStop(0, r % 2 === 0 ? `rgba(255, 208, 64, ${0.24 * beaconFade})` : `rgba(0, 230, 255, ${0.2 * beaconFade})`);
          rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(16, -4);
          ctx.lineTo(rLen, -20);
          ctx.lineTo(rLen, 20);
          ctx.lineTo(16, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Continuous celebratory golden sky-sparks around the Megatower summit
        if (Math.random() < 0.45) {
          particles.push({
            x: logoX + (Math.random() - 0.5) * w * 0.55,
            y: logoY + (Math.random() - 0.3) * h * 0.35,
            vx: (Math.random() - 0.5) * 0.9,
            vy: -(0.7 + Math.random() * 1.4),
            size: 2 + Math.random() * 3.8,
            life: 0,
            maxLife: 65,
            color: Math.random() > 0.4 ? '#FFD700' : '#00F0FF',
          });
        }
      }

      // Render Docking Horizon Shockwave
      if (dockShockAlpha > 0.02) {
        dockShockRadius += 16;
        dockShockAlpha *= 0.94;
        ctx.beginPath();
        ctx.arc(logoX, towerCrownScreen.y, dockShockRadius, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFD700';
        ctx.globalAlpha = dockShockAlpha;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Render Particles
      const liveParticles: ThrusterParticle[] = [];
      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life += 1;
        if (pt.life < pt.maxLife) {
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = 1 - pt.life / pt.maxLife;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          liveParticles.push(pt);
        }
      }
      particles.length = 0;
      particles.push(...liveParticles);

      // Radiant Halo behind the ASO Tegal 52 Tameng
      const shieldHalo = ctx.createRadialGradient(logoX, logoY, 6, logoX, logoY, logoH * 0.85);
      shieldHalo.addColorStop(0, 'rgba(255, 224, 128, 0.55)');
      shieldHalo.addColorStop(0.5, 'rgba(0, 210, 255, 0.24)');
      shieldHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shieldHalo;
      ctx.beginPath();
      ctx.arc(logoX, logoY, logoH * 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // ======================================================================
      // DRAW THE TRANSPARENT ASO TEGAL 52 TAMENG
      // ======================================================================
      if (logoImg.complete && logoImg.naturalWidth > 0) {
        const aspect = logoImg.naturalWidth / logoImg.naturalHeight;
        const drawH = logoH;
        const drawW = drawH * aspect;
        ctx.save();
        ctx.shadowColor = 'rgba(255, 196, 36, 0.65)';
        ctx.shadowBlur = 28;
        ctx.drawImage(logoImg, logoX - drawW * 0.5, logoY - drawH * 0.5, drawW, drawH);
        ctx.restore();
      }

      // Initial 0.0s..0.9s White-Gold Supernova Ignition Flash
      if (elapsed < 1.1) {
        const flashAlpha = 1 - elapsed / 1.1;
        ctx.fillStyle = `rgba(255, 248, 220, ${flashAlpha * 0.85})`;
        ctx.fillRect(0, 0, w, h);
      }

      // ======================================================================
      // MONUMENTAL "READY 2027 TEGAL" CINEMA TITLE REVEAL (18.2s+)
      // ======================================================================
      if (elapsed > 18.1) {
        const titleT = smoothstep(18.1, 19.8, elapsed);
        const riseOffset = (1 - titleT) * 22;

        ctx.save();
        ctx.globalAlpha = titleT;
        ctx.textAlign = 'center';

        const headlineY = Math.max(58, Math.min(logoY - logoH * 0.64, h * 0.13)) + riseOffset;
        const mainFontPx = Math.round(Math.max(28, Math.min(68, w * 0.046)));

        ctx.font = `900 ${mainFontPx}px "Orbitron", "Plus Jakarta Sans", sans-serif`;
        const titleGrad = ctx.createLinearGradient(0, headlineY - mainFontPx, 0, headlineY + 8);
        titleGrad.addColorStop(0, '#FFFFFF');
        titleGrad.addColorStop(0.48, '#FFE28A');
        titleGrad.addColorStop(1, '#FFA800');
        ctx.fillStyle = titleGrad;
        ctx.shadowColor = 'rgba(0, 194, 255, 0.65)';
        ctx.shadowBlur = 26;
        ctx.fillText('READY 2027 TEGAL', w * 0.5, headlineY);

        const subFontPx = Math.round(Math.max(12, Math.min(20, w * 0.0135)));
        ctx.font = `800 ${subFontPx}px "Orbitron", "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#E6F6FF';
        ctx.shadowColor = 'rgba(0, 6, 20, 0.95)';
        ctx.shadowBlur = 12;
        ctx.fillText(
          'BRAND NEW DAY  •  TEAM TEGAL 52  •  MAKE HISTORY',
          w * 0.5,
          headlineY + subFontPx + 14
        );
        ctx.restore();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [logoSrc, replayNonce]);

  return (
    <div className="cinema-overlay-root" role="region" aria-label="Sinematik Ready 2027 Tegal">
      <canvas ref={canvasRef} className="cinema-overlay-canvas" />

      {/* Top-right subtle close / exit fullscreen button ONLY */}
      <div className="cinema-top-right-ctrl">
        {isFullscreen && onExitFullscreen ? (
          <button
            id="cinema-exit-fullscreen-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={onExitFullscreen}
            title="Keluar Layar Penuh"
          >
            ✕ Tutup Layar Penuh
          </button>
        ) : (
          <button
            id="cinema-close-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={onCloseCinema}
          >
            ✕ Kembali ke Logo
          </button>
        )}
      </div>

      {/* Subtle bottom-right controls appearing ONLY after climax finishes */}
      {showEndControls ? (
        <div className="cinema-end-dock">
          <button
            id="cinema-replay-btn"
            type="button"
            className="fs-minimal-close-btn"
            onClick={() => setReplayNonce((n) => n + 1)}
          >
            ↻ Putar Ulang
          </button>
          {!isFullscreen && onOpenLeaderboard ? (
            <button
              id="cinema-winners-btn"
              type="button"
              className="primary-btn"
              onClick={onOpenLeaderboard}
            >
              Podium Pemenang Reward
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
