import React, { useEffect, useRef } from 'react';
import { EnergyPulse } from '../types/conference';

export interface BeamTrigger {
  id: string;
  senderName: string;
  amount: number;
}

interface QuantumEnergyCanvasProps {
  progressPct: number;
  incomingPulses: EnergyPulse[];
  manualTriggerCount?: number;
  onCoreImpact?: () => void;
  targetCenterYRatio?: number;
  targetCenterXRatio?: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hueType: 'gold' | 'cyan' | 'crimson';
  isSquare: boolean;
}

interface FlyingEnergyProjectile {
  id: string;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  t: number;
  speed: number;
  colorCore: string;
  colorGlow: string;
  senderName: string;
  amount: number;
  trail: Array<{ x: number; y: number }>;
}

interface CoreShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface ImpactSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  isSquare: boolean;
}

/**
 * 4K HiDPI 60fps Canvas Engine ("Brand New Day" Futuristic Quantum Horizon):
 * - Renders flowing multi-harmonic aurora/solar silk waves across the screen
 * - Renders floating digital quantum pixels (cyan, solar gold, Tegal crimson)
 * - Launches curved parabolic plasma beams from multi-screen perimeter nodes straight into the ASO Tegal 52 core
 * - Triggers radial shockwaves & pixel bursts when beams slam into the logo
 */
export const QuantumEnergyCanvas: React.FC<QuantumEnergyCanvasProps> = ({
  progressPct,
  incomingPulses,
  manualTriggerCount = 0,
  onCoreImpact,
  targetCenterXRatio = 0.5,
  targetCenterYRatio = 0.46,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(progressPct);
  const targetRatioRef = useRef({ x: targetCenterXRatio, y: targetCenterYRatio });
  const onImpactRef = useRef(onCoreImpact);

  const seenPulseIdsRef = useRef<Set<string>>(new Set());
  const initializedPulsesRef = useRef(false);
  const projectilesRef = useRef<FlyingEnergyProjectile[]>([]);
  const shockwavesRef = useRef<CoreShockwave[]>([]);
  const sparksRef = useRef<ImpactSpark[]>([]);
  const coreFlashRef = useRef(0);
  const sizeRef = useRef({ w: 1280, h: 720 });

  useEffect(() => {
    progressRef.current = progressPct;
  }, [progressPct]);

  useEffect(() => {
    targetRatioRef.current = { x: targetCenterXRatio, y: targetCenterYRatio };
  }, [targetCenterXRatio, targetCenterYRatio]);

  useEffect(() => {
    onImpactRef.current = onCoreImpact;
  }, [onCoreImpact]);

  const spawnBeamProjectile = (senderName: string, amount: number, indexOffset = 0) => {
    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;

    // Perimeter screen portals representing attendee devices around the conference hall
    const portals = [
      { x: w * 0.04, y: h * 0.86 },
      { x: w * 0.16, y: h * 0.96 },
      { x: w * 0.34, y: h * 0.98 },
      { x: w * 0.66, y: h * 0.98 },
      { x: w * 0.84, y: h * 0.96 },
      { x: w * 0.96, y: h * 0.86 },
      { x: w * 0.02, y: h * 0.58 },
      { x: w * 0.98, y: h * 0.58 },
      { x: w * 0.06, y: h * 0.28 },
      { x: w * 0.94, y: h * 0.28 },
    ];

    const slot =
      portals[Math.floor(Math.random() * portals.length + indexOffset) % portals.length];
    const jitterX = (Math.random() - 0.5) * 45;
    const jitterY = (Math.random() - 0.5) * 35;
    const sx = slot.x + jitterX;
    const sy = slot.y + jitterY;

    const midX = (sx + tx) * 0.5 + (Math.random() - 0.5) * w * 0.24;
    const midY = Math.min(sy, ty) - (80 + Math.random() * 140);

    const palettes = [
      { core: '#FFF6D6', glow: '#FFB800' }, // Solar Dawn Gold
      { core: '#E0F7FF', glow: '#00C2FF' }, // Quantum Electric Cyan
      { core: '#FFE4EA', glow: '#FF2E54' }, // Tegal 52 Crimson Surge
    ];
    const chosen = palettes[Math.floor(Math.random() * palettes.length)];

    projectilesRef.current.push({
      id: `${Date.now()}_${Math.random()}`,
      startX: sx,
      startY: sy,
      ctrlX: midX,
      ctrlY: midY,
      targetX: tx,
      targetY: ty,
      t: 0,
      speed: 0.017 + Math.min(0.012, amount * 0.0004) + Math.random() * 0.006,
      colorCore: chosen.core,
      colorGlow: chosen.glow,
      senderName,
      amount,
      trail: [],
    });
  };

  // Watch live Firestore energy pulses and launch multi-screen beams into the logo!
  useEffect(() => {
    if (!initializedPulsesRef.current) {
      initializedPulsesRef.current = true;
      incomingPulses.forEach((p) => seenPulseIdsRef.current.add(p.pulseId));
      // Launch 2 welcoming intro beams on initial mount so the stage immediately feels alive
      if (incomingPulses.length > 0) {
        const latest = incomingPulses[0];
        spawnBeamProjectile(latest.senderName, latest.amount, 0);
      }
      return;
    }

    const unseen = incomingPulses.filter((p) => !seenPulseIdsRef.current.has(p.pulseId));
    unseen.slice(0, 8).forEach((pulse, idx) => {
      seenPulseIdsRef.current.add(pulse.pulseId);
      // Higher energy bursts launch multiple synchronized sub-streams!
      const streamCount = pulse.amount >= 15 ? 3 : pulse.amount >= 5 ? 2 : 1;
      for (let s = 0; s < streamCount; s++) {
        window.setTimeout(() => {
          spawnBeamProjectile(pulse.senderName, pulse.amount, idx + s * 3);
        }, s * 110 + idx * 70);
      }
    });
  }, [incomingPulses]);

  // Support rehearsal test beam button or local tap reaction
  useEffect(() => {
    if (manualTriggerCount <= 0) return;
    for (let i = 0; i < 3; i++) {
      window.setTimeout(() => {
        spawnBeamProjectile(' TEAM TEGAL 52 ', 5, i * 2);
      }, i * 95);
    }
  }, [manualTriggerCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let motes: AmbientMote[] = [];

    const initMotes = (w: number, h: number) => {
      const count = Math.min(110, Math.max(48, Math.floor((w * h) / 16000)));
      const types: Array<'gold' | 'cyan' | 'crimson'> = ['gold', 'cyan', 'gold', 'cyan', 'crimson'];
      motes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -(0.25 + Math.random() * 0.75),
        size: 2 + Math.random() * 4.8,
        alpha: 0.18 + Math.random() * 0.55,
        hueType: types[i % types.length],
        isSquare: i % 3 !== 0, // Digital quantum squares inspired by Brand New Day KV
      }));
    };

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = Math.max(320, rect.width);
      const h = Math.max(320, rect.height);
      sizeRef.current = { w, h };

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initMotes(w, h);
    };

    handleResize();
    const resizeObserver = new ResizeObserver(() => handleResize());
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    let time = 0;
    let ambientBeamCooldown = 0;

    const renderFrame = () => {
      time += 0.016;
      ambientBeamCooldown += 1;

      const { w, h } = sizeRef.current;
      const pct = progressRef.current;
      const tx = w * targetRatioRef.current.x;
      const ty = h * targetRatioRef.current.y;

      ctx.clearRect(0, 0, w, h);

      // 1. Subtle Ambient Quantum Energy Stream every ~3.4s before 100% reveal so 4K fullscreen feels alive & breathing
      if (ambientBeamCooldown > 210) {
        ambientBeamCooldown = 0;
        if (projectilesRef.current.length < 2) {
          spawnBeamProjectile('', 1, Math.floor(time * 10));
        }
      }

      // 2. Flowing 4K Luxury Silk Horizon Waves ("Brand New Day" Dawn & Quantum Azure)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const waveConfigs = [
        {
          yBase: h * 0.68,
          amp: 34,
          freq: 0.0032,
          speed: 0.85,
          stroke: 'rgba(255, 176, 24, 0.16)',
          width: 2.4,
        },
        {
          yBase: h * 0.73,
          amp: 44,
          freq: 0.0025,
          speed: -0.62,
          stroke: 'rgba(0, 194, 255, 0.17)',
          width: 2.2,
        },
        {
          yBase: h * 0.62,
          amp: 26,
          freq: 0.0041,
          speed: 1.12,
          stroke: 'rgba(255, 62, 96, 0.12)',
          width: 1.8,
        },
        {
          yBase: h * 0.52,
          amp: 30,
          freq: 0.0029,
          speed: 0.52,
          stroke: 'rgba(56, 189, 248, 0.11)',
          width: 1.5,
        },
      ];

      for (const wc of waveConfigs) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 14) {
          const y =
            wc.yBase +
            Math.sin(x * wc.freq + time * wc.speed) * wc.amp +
            Math.cos(x * wc.freq * 1.7 - time * wc.speed * 0.7) * (wc.amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wc.stroke;
        ctx.lineWidth = wc.width;
        ctx.stroke();
      }

      // 3. Sunrise Horizon Radial Glow behind the ASO Tegal 52 Core
      const coreRadius = Math.min(w, h) * (0.28 + (pct / 100) * 0.14);
      const sunGrad = ctx.createRadialGradient(tx, ty, 12, tx, ty, coreRadius);
      const flashBoost = coreFlashRef.current * 0.25;
      sunGrad.addColorStop(0, `rgba(255, 214, 102, ${0.22 + flashBoost + (pct / 100) * 0.18})`);
      sunGrad.addColorStop(0.42, `rgba(255, 122, 0, ${0.11 + flashBoost * 0.5})`);
      sunGrad.addColorStop(0.72, `rgba(0, 168, 255, ${0.09 + (pct / 100) * 0.07})`);
      sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(tx, ty, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      if (coreFlashRef.current > 0.01) {
        coreFlashRef.current *= 0.88;
      } else {
        coreFlashRef.current = 0;
      }

      // 4. Zenith & Core Futuristic Telemetry Rings (like top of Brand New Day KV)
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(time * 0.12);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.13)';
      ctx.lineWidth = 1;
      ctx.setLineDash([10, 18, 4, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.33, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(-time * 0.26);
      ctx.strokeStyle = 'rgba(255, 196, 54, 0.15)';
      ctx.setLineDash([24, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 5. Floating Digital Quantum Pixels & Solar Motes attracted gently toward the Core
      for (const m of motes) {
        const dx = tx - m.x;
        const dy = ty - m.y;
        const dist = Math.hypot(dx, dy) || 1;
        // Subtle gravitational pull into the logo core
        const pull = dist < 340 ? 0.00055 : 0.00018;
        m.x += m.vx + dx * pull;
        m.y += m.vy + dy * pull * 0.65;

        if (m.y < -12 || m.x < -12 || m.x > w + 12 || dist < 24) {
          m.x = Math.random() * w;
          m.y = h + 10;
        }

        const color =
          m.hueType === 'gold'
            ? `rgba(255, 194, 46, ${m.alpha})`
            : m.hueType === 'cyan'
              ? `rgba(34, 211, 238, ${m.alpha})`
              : `rgba(255, 64, 96, ${m.alpha * 0.85})`;
        ctx.fillStyle = color;
        if (m.isSquare) {
          ctx.fillRect(m.x - m.size * 0.5, m.y - m.size * 0.5, m.size, m.size);
        } else {
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Flying Multi-Screen Energy Projectiles (Curved Quadratic Bezier Plasma Streams!)
      const remainingProjectiles: FlyingEnergyProjectile[] = [];
      for (const p of projectilesRef.current) {
        // Keep target locked to dynamic logo center
        p.targetX = tx;
        p.targetY = ty;
        p.t = Math.min(1, p.t + p.speed);

        const inv = 1 - p.t;
        const curX = inv * inv * p.startX + 2 * inv * p.t * p.ctrlX + p.t * p.t * p.targetX;
        const curY = inv * inv * p.startY + 2 * inv * p.t * p.ctrlY + p.t * p.t * p.targetY;

        p.trail.push({ x: curX, y: curY });
        if (p.trail.length > 18) {
          p.trail.shift();
        }

        // Draw launch portal flare at edge of screen during early flight
        if (p.t < 0.42) {
          const portalAlpha = (1 - p.t / 0.42) * 0.65;
          ctx.fillStyle = p.colorGlow;
          ctx.globalAlpha = portalAlpha;
          ctx.beginPath();
          ctx.arc(p.startX, p.startY, 9 * (1 - p.t), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // Draw tapered glowing plasma ribbon trail
        if (p.trail.length > 1) {
          for (let i = 1; i < p.trail.length; i++) {
            const ratio = i / p.trail.length;
            ctx.beginPath();
            ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
            ctx.lineTo(p.trail[i].x, p.trail[i].y);
            ctx.strokeStyle = p.colorGlow;
            ctx.globalAlpha = ratio * 0.85;
            ctx.lineWidth = 1.5 + ratio * 5.5;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        // Draw blazing photon head
        const headGrad = ctx.createRadialGradient(curX, curY, 1, curX, curY, 18);
        headGrad.addColorStop(0, p.colorCore);
        headGrad.addColorStop(0.4, p.colorGlow);
        headGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.arc(curX, curY, 18, 0, Math.PI * 2);
        ctx.fill();

        // Draw sender real-name floating tag riding alongside real participant beams
        if (p.senderName && p.t > 0.08 && p.t < 0.82) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
          const label = `${p.senderName.trim()} +${p.amount}`;
          ctx.fillStyle = 'rgba(255, 248, 225, 0.92)';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
          ctx.shadowBlur = 6;
          ctx.fillText(label, curX + 14, curY - 10);
          ctx.restore();
        }

        if (p.t >= 1) {
          // IMPACT! Beam slams into the ASO Tegal 52 logo!
          coreFlashRef.current = Math.min(1.4, coreFlashRef.current + 0.55);
          shockwavesRef.current.push({
            x: tx,
            y: ty,
            radius: 36,
            maxRadius: Math.min(w, h) * 0.34,
            alpha: 0.85,
            color: p.colorGlow,
          });

          // Spawn digital quantum pixel explosion around the shield
          const burstParticles = p.senderName ? 18 : 8;
          for (let k = 0; k < burstParticles; k++) {
            const angle = (Math.PI * 2 * k) / burstParticles + Math.random() * 0.35;
            const spd = 1.8 + Math.random() * 4.6;
            sparksRef.current.push({
              x: tx,
              y: ty,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              size: 3 + Math.random() * 4.5,
              life: 0,
              maxLife: 28 + Math.random() * 18,
              color: k % 2 === 0 ? p.colorCore : p.colorGlow,
              isSquare: k % 3 !== 0,
            });
          }

          if (p.senderName) {
            onImpactRef.current?.();
          }
        } else {
          remainingProjectiles.push(p);
        }
      }
      projectilesRef.current = remainingProjectiles;

      // 7. Expanding Core Shockwave Rings on Logo Impact
      const activeWaves: CoreShockwave[] = [];
      for (const sw of shockwavesRef.current) {
        sw.radius += (sw.maxRadius - sw.radius) * 0.11 + 2.4;
        sw.alpha *= 0.92;
        if (sw.alpha > 0.03 && sw.radius < sw.maxRadius) {
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = sw.alpha;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.globalAlpha = 1;
          activeWaves.push(sw);
        }
      }
      shockwavesRef.current = activeWaves;

      // 8. Digital Quantum Pixel Impact Sparks
      const activeSparks: ImpactSpark[] = [];
      for (const sp of sparksRef.current) {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life += 1;
        if (sp.life < sp.maxLife) {
          const alpha = 1 - sp.life / sp.maxLife;
          ctx.fillStyle = sp.color;
          ctx.globalAlpha = alpha;
          if (sp.isSquare) {
            ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
          } else {
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          activeSparks.push(sp);
        }
      }
      sparksRef.current = activeSparks;

      // 9. Grand 100% Reveal Golden Dawn Crown Rays
      if (pct >= 100) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(time * 0.18);
        const rayCount = 12;
        for (let r = 0; r < rayCount; r++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const rayGrad = ctx.createLinearGradient(0, 0, Math.min(w, h) * 0.42, 0);
          rayGrad.addColorStop(0, 'rgba(255, 206, 84, 0.18)');
          rayGrad.addColorStop(1, 'rgba(255, 206, 84, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(Math.min(w, h) * 0.42, -26);
          ctx.lineTo(Math.min(w, h) * 0.42, 26);
          ctx.lineTo(0, 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
      animId = window.requestAnimationFrame(renderFrame);
    };

    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="quantum-stage-canvas"
      aria-hidden="true"
    />
  );
};
