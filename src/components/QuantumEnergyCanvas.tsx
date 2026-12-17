import React, { useEffect, useRef } from 'react';
import { ConferenceParticipant, EnergyPulse } from '../types/conference';

interface QuantumEnergyCanvasProps {
  progressPct: number;
  participants: ConferenceParticipant[];
  incomingPulses: EnergyPulse[];
  demo120Active?: boolean;
  isFullscreen?: boolean;
  onCoreImpact?: () => void;
  targetCenterXRatio?: number;
  targetCenterYRatio?: number;
}

type BeamStyle = 'helix' | 'comet' | 'lightning' | 'prism';

interface BeamPalette {
  core: string;
  primary: string;
  secondary: string;
}

const FESTIVE_PALETTES: BeamPalette[] = [
  { core: '#FFFDF0', primary: '#FFD000', secondary: '#FF6A00' }, // Solar Sunrise Gold
  { core: '#F0FCFF', primary: '#00F0FF', secondary: '#0066FF' }, // Quantum Electric Cyan
  { core: '#FFF0F4', primary: '#FF2452', secondary: '#FF7B00' }, // Tegal 52 Ruby Flame
  { core: '#EEFFF8', primary: '#12F7A8', secondary: '#00C2FF' }, // Aurora Emerald Cyan
  { core: '#FFF8EB', primary: '#FFA800', secondary: '#FF2E63' }, // Horizon Amber Rose
];

const DEMO_120_NAMES: string[] = [
  'Adi Nugroho', 'Budi Santoso', 'Citra Lestari', 'Dimas Pratama', 'Eka Putri',
  'Fajar Hidayat', 'Gita Permata', 'Hendra Wijaya', 'Indah Sari', 'Joko Susilo',
  'Kartika Dewi', 'Lukman Hakim', 'Maya Anggraini', 'Nanda Saputra', 'Oki Setiawan',
  'Putri Maharani', 'Rizky Ramadhan', 'Siti Aminah', 'Taufik Ismail', 'Utami Ningrum',
  'Vino Bastian', 'Wahyu Kurniawan', 'Yuni Shara', 'Zaki Mubarak', 'Agus Salim',
  'Bagas Kara', 'Cahya Gumilar', 'Dian Sastro', 'Endah Laras', 'Farhan Akbar',
  'Galih Prakoso', 'Hani Puspita', 'Irfan Bachdim', 'Jihan Audy', 'Kevin Sanjaya',
  'Laila Sari', 'Miko Wijaya', 'Nadia Vega', 'Oscar Lawalata', 'Pandu Winata',
  'Qori Sandioriva', 'Rama Aditya', 'Siska Amelia', 'Teguh Karya', 'Umar Bakri',
  'Vera Wangsa', 'Wulan Guritno', 'Yoga Pratama', 'Zahra Aulia', 'Arif Rahman',
  'Bayu Skak', 'Chandra Liow', 'Dede Sunandar', 'Erwin Gutawa', 'Ferry Salim',
  'Gilang Dirga', 'Herjunot Ali', 'Imam Darto', 'Judika Sihotang', 'Kunto Aji',
  'Luthfi Aulia', 'Maudy Ayunda', 'Nino Kayam', 'Omesh Ananda', 'Prilly Latuconsina',
  'Raisa Andriana', 'Surya Insomnia', 'Tora Sudiro', 'Uus Komika', 'Vidi Aldiano',
  'Wendy Cagur', 'Yura Yunita', 'Zaskia Gotik', 'Aldi Taher', 'Baim Wong',
  'Cinta Laura', 'Deddy Mahendra', 'Enzy Storia', 'Fadil Jaidi', 'Gading Marten',
  'Habib Jafar', 'Isyana Sarasvati', 'Jerome Polin', 'Kiky Saputri', 'Luna Maya',
  'Melaney Ricardo', 'Najwa Shihab', 'Onadio Leonardo', 'Pevita Pearce', 'Raffi Ahmad',
  ' Sherina Munaf', 'Tulus Rusydi', 'Uya Kuya', 'Vincent Rompies', 'Wika Salim',
  'Yayan Ruhian', 'Ziva Magnolya', 'Ananda Putra', 'Bella Saphira', 'Cakra Khan',
  'Danang Pradana', 'Ersa Mayori', 'Fatin Shidqia', 'Glenn Alinskie', 'Hesti Purwadinata',
  'Iko Uwais', 'Joe Taslim', 'Krisdayanti', 'Lyodra Ginting', 'Mahalini Raharja',
  'Nassar Sungkar', 'Olla Ramlan', 'Pasha Ungu', 'Rossa Roslaina', 'Slamet Rahardjo',
  'Tiara Andini', 'Ungu Cliquers', 'Verrell Bramasta', 'Widi Mulia', 'Yovie Widianto',
];

interface FlyingBeam {
  id: string;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  t: number;
  speed: number;
  style: BeamStyle;
  palette: BeamPalette;
  senderName: string;
  amount: number;
  phaseSeed: number;
  trail: Array<{ x: number; y: number }>;
}

interface FloatingCallout {
  id: string;
  x: number;
  y: number;
  vy: number;
  name: string;
  amount: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CoreShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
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
  isDiamond: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  isSquare: boolean;
}

/**
 * Ultra-Festive 4K 60fps Stage Canvas designed for ~120 Live Conference Participants:
 * - Multi-spectrum rotating volumetric god-rays behind the transparent ASO Tegal 52 Tameng
 * - 360-degree orbital galaxy displaying up to 120+ live participant star nodes with real names
 * - 4 varied beam types (Double-Helix Spiral, Prismatic Comet, High-Voltage Lightning, Solar Stream)
 *   launching directly from participant nodes into the shield center
 * - Staggered holographic name callouts so every participant sees their contribution celebrated
 */
export const QuantumEnergyCanvas: React.FC<QuantumEnergyCanvasProps> = ({
  progressPct,
  participants,
  incomingPulses,
  demo120Active = false,
  isFullscreen = false,
  onCoreImpact,
  targetCenterXRatio = 0.5,
  targetCenterYRatio = 0.5,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(progressPct);
  const participantsRef = useRef(participants);
  const demo120Ref = useRef(demo120Active);
  const isFsRef = useRef(isFullscreen);
  const targetRatioRef = useRef({ x: targetCenterXRatio, y: targetCenterYRatio });
  const onImpactRef = useRef(onCoreImpact);

  const seenPulseIdsRef = useRef<Set<string>>(new Set());
  const initializedPulsesRef = useRef(false);

  const beamsRef = useRef<FlyingBeam[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const shockwavesRef = useRef<CoreShockwave[]>([]);
  const sparksRef = useRef<ImpactSpark[]>([]);
  const nodeFlashMapRef = useRef<Map<string, number>>(new Map());
  const calloutSlotRef = useRef(0);
  const coreFlashRef = useRef(0);
  const sizeRef = useRef({ w: 1280, h: 720 });
  const timeRef = useRef(0);

  useEffect(() => {
    progressRef.current = progressPct;
  }, [progressPct]);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    demo120Ref.current = demo120Active;
  }, [demo120Active]);

  useEffect(() => {
    isFsRef.current = isFullscreen;
  }, [isFullscreen]);

  useEffect(() => {
    targetRatioRef.current = { x: targetCenterXRatio, y: targetCenterYRatio };
  }, [targetCenterXRatio, targetCenterYRatio]);

  useEffect(() => {
    onImpactRef.current = onCoreImpact;
  }, [onCoreImpact]);

  // Deterministic orbital position for participant index i out of total N around the shield sanctuary
  const computeNodeOrbitPosition = (
    idx: number,
    totalCount: number,
    w: number,
    h: number,
    tx: number,
    ty: number,
    time: number
  ) => {
    // 3 concentric orbital rings so 120 names spread out cleanly across the 16:9 4K canvas
    const ringIndex = idx % 3;
    const itemsInRing = Math.max(1, Math.ceil(totalCount / 3));
    const posInRing = Math.floor(idx / 3);

    const baseAngle =
      (posInRing / itemsInRing) * Math.PI * 2 + ringIndex * 0.72;
    const orbitSpeed = ringIndex === 0 ? 0.048 : ringIndex === 1 ? -0.036 : 0.026;
    const angle = baseAngle + time * orbitSpeed;

    const minRx = Math.min(w, h) * 0.27;
    const maxRx = w * 0.465;
    const minRy = Math.min(w, h) * 0.26;
    const maxRy = h * 0.445;

    const tRing = ringIndex / 2; // 0, 0.5, 1
    const rx = minRx + tRing * (maxRx - minRx);
    const ry = minRy + tRing * (maxRy - minRy);

    const x = Math.max(36, Math.min(w - 36, tx + Math.cos(angle) * rx));
    const y = Math.max(28, Math.min(h - 28, ty + Math.sin(angle) * ry));
    return { x, y, ringIndex };
  };

  const spawnCallout = (name: string, amount: number, color: string) => {
    const { w, h } = sizeRef.current;
    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;

    // 10 radial slots outside the central shield so callouts NEVER cover the Tameng and never stack on each other
    const slot = calloutSlotRef.current % 10;
    calloutSlotRef.current += 1;
    const angle = (slot / 10) * Math.PI * 2 - Math.PI * 0.5;
    const rx = Math.min(w * 0.34, Math.max(220, Math.min(w, h) * 0.34));
    const ry = Math.min(h * 0.34, Math.max(185, Math.min(w, h) * 0.31));

    calloutsRef.current.push({
      id: `${Date.now()}_${Math.random()}`,
      x: tx + Math.cos(angle) * rx,
      y: ty + Math.sin(angle) * ry,
      vy: -0.48,
      name: name.trim().slice(0, 24),
      amount,
      color,
      life: 0,
      maxLife: 92,
    });
    if (calloutsRef.current.length > 14) {
      calloutsRef.current.shift();
    }
  };

  const launchBeamFromOrigin = (params: {
    sx: number;
    sy: number;
    senderName: string;
    amount: number;
    ownerKey?: string;
    styleHint?: number;
  }) => {
    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;
    const { sx, sy, senderName, amount, ownerKey, styleHint = 0 } = params;

    if (ownerKey) {
      nodeFlashMapRef.current.set(ownerKey, 1.0);
    }

    const dx = tx - sx;
    const dy = ty - sy;
    // Perpendicular curve control point for sweeping futuristic arc
    const perpX = -dy * (0.28 + Math.random() * 0.24) * (Math.random() > 0.5 ? 1 : -1);
    const perpY = dx * (0.22 + Math.random() * 0.2) * (Math.random() > 0.5 ? 1 : -1);
    const ctrlX = sx + dx * 0.48 + perpX;
    const ctrlY = sy + dy * 0.48 + perpY;

    const palette =
      FESTIVE_PALETTES[
        (Math.floor(Math.random() * FESTIVE_PALETTES.length) + styleHint) %
          FESTIVE_PALETTES.length
      ];

    const styles: BeamStyle[] = ['helix', 'comet', 'lightning', 'prism'];
    const chosenStyle: BeamStyle =
      amount >= 15
        ? 'lightning'
        : styles[(Math.floor(Math.random() * styles.length) + styleHint) % styles.length];

    beamsRef.current.push({
      id: `${Date.now()}_${Math.random()}`,
      startX: sx,
      startY: sy,
      ctrlX,
      ctrlY,
      targetX: tx,
      targetY: ty,
      t: 0,
      speed: 0.016 + Math.min(0.012, amount * 0.0004) + Math.random() * 0.006,
      style: chosenStyle,
      palette,
      senderName,
      amount,
      phaseSeed: Math.random() * Math.PI * 2,
      trail: [],
    });

    if (beamsRef.current.length > 42) {
      beamsRef.current.shift();
    }
  };

  // Launch beams from exact participant star nodes whenever real Firestore pulses arrive!
  useEffect(() => {
    if (!initializedPulsesRef.current) {
      initializedPulsesRef.current = true;
      incomingPulses.forEach((p) => seenPulseIdsRef.current.add(p.pulseId));
      return;
    }

    const { w, h } = sizeRef.current;
    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;
    const list = participantsRef.current;

    const unseen = incomingPulses.filter((p) => !seenPulseIdsRef.current.has(p.pulseId));
    unseen.slice(0, 10).forEach((pulse, idx) => {
      seenPulseIdsRef.current.add(pulse.pulseId);

      const pIdx = list.findIndex((item) => item.ownerId === pulse.ownerId);
      const origin =
        pIdx >= 0
          ? computeNodeOrbitPosition(
              pIdx,
              Math.max(1, list.length),
              w,
              h,
              tx,
              ty,
              timeRef.current
            )
          : {
              x: Math.random() > 0.5 ? w * 0.06 : w * 0.94,
              y: h * (0.2 + Math.random() * 0.7),
            };

      const subCount = pulse.amount >= 16 ? 3 : pulse.amount >= 6 ? 2 : 1;
      for (let s = 0; s < subCount; s++) {
        window.setTimeout(() => {
          launchBeamFromOrigin({
            sx: origin.x + (Math.random() - 0.5) * 18,
            sy: origin.y + (Math.random() - 0.5) * 18,
            senderName: s === 0 ? pulse.senderName : '',
            amount: pulse.amount,
            ownerKey: pulse.ownerId,
            styleHint: idx + s,
          });
        }, s * 95 + idx * 60);
      }
    });
  }, [incomingPulses]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let motes: AmbientMote[] = [];

    const initMotes = (w: number, h: number) => {
      const count = Math.min(130, Math.max(60, Math.floor((w * h) / 14000)));
      motes = Array.from({ length: count }, (_, i) => {
        const pal = FESTIVE_PALETTES[i % FESTIVE_PALETTES.length];
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -(0.28 + Math.random() * 0.85),
          size: 2 + Math.random() * 4.5,
          alpha: 0.22 + Math.random() * 0.58,
          color: i % 2 === 0 ? pal.primary : pal.secondary,
          isSquare: i % 3 !== 0,
        };
      });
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

    let demoTick = 0;
    let ambientTick = 0;

    const renderFrame = () => {
      timeRef.current += 0.016;
      const time = timeRef.current;
      demoTick += 1;
      ambientTick += 1;

      const { w, h } = sizeRef.current;
      const pct = progressRef.current;
      const tx = w * targetRatioRef.current.x;
      const ty = h * targetRatioRef.current.y;

      ctx.clearRect(0, 0, w, h);

      // Build active display roster: either real Firestore participants or 120 simulated attendees when Demo 120 is toggled
      const realRoster = participantsRef.current;
      const useDemo120 = demo120Ref.current;
      const rosterCount = useDemo120 ? 120 : realRoster.length;

      // In Demo 120 mode, fire continuous festive multi-participant beams from random 120 nodes!
      if (useDemo120 && demoTick >= 11) {
        demoTick = 0;
        const rndIdx = Math.floor(Math.random() * 120);
        const demoName = DEMO_120_NAMES[rndIdx % DEMO_120_NAMES.length].trim();
        const origin = computeNodeOrbitPosition(rndIdx, 120, w, h, tx, ty, time);
        const amt = 1 + Math.floor(Math.random() * 14);
        launchBeamFromOrigin({
          sx: origin.x,
          sy: origin.y,
          senderName: demoName,
          amount: amt,
          ownerKey: `demo_${rndIdx}`,
          styleHint: rndIdx,
        });
      } else if (!useDemo120 && ambientTick > 110) {
        // Gentle ambient celebratory streams even during standby so 4K screen is lush & festive
        ambientTick = 0;
        if (realRoster.length > 0) {
          const pick = Math.floor(Math.random() * Math.min(12, realRoster.length));
          const p = realRoster[pick];
          const origin = computeNodeOrbitPosition(pick, realRoster.length, w, h, tx, ty, time);
          launchBeamFromOrigin({
            sx: origin.x,
            sy: origin.y,
            senderName: '',
            amount: 2,
            ownerKey: p.ownerId,
            styleHint: pick,
          });
        } else {
          const edgeAngle = Math.random() * Math.PI * 2;
          launchBeamFromOrigin({
            sx: tx + Math.cos(edgeAngle) * (w * 0.45),
            sy: ty + Math.sin(edgeAngle) * (h * 0.44),
            senderName: '',
            amount: 2,
            styleHint: Math.floor(time * 10),
          });
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1. FESTIVE MULTI-SPECTRUM VOLUMETRIC CROWN RAYS BEHIND THE TAMENG
      const rayCount = 24;
      const baseRayLen = Math.min(w, h) * (0.36 + (pct / 100) * 0.22);
      ctx.save();
      ctx.translate(tx, ty);
      for (let r = 0; r < rayCount; r++) {
        const angle =
          (r / rayCount) * Math.PI * 2 +
          time * (r % 2 === 0 ? 0.14 : -0.09);
        const pulseScale = 0.78 + 0.28 * Math.sin(time * 2.4 + r * 1.3);
        const len = baseRayLen * pulseScale;
        const pal = FESTIVE_PALETTES[r % FESTIVE_PALETTES.length];
        const alpha = 0.065 + (pct / 100) * 0.09 + coreFlashRef.current * 0.06;

        ctx.save();
        ctx.rotate(angle);
        const rGrad = ctx.createLinearGradient(40, 0, len, 0);
        rGrad.addColorStop(0, pal.primary);
        rGrad.addColorStop(0.55, pal.secondary);
        rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rGrad;
        ctx.globalAlpha = Math.min(0.45, alpha);
        ctx.beginPath();
        ctx.moveTo(35, -3);
        ctx.lineTo(len, -(12 + (r % 3) * 7));
        ctx.lineTo(len, 12 + (r % 3) * 7);
        ctx.lineTo(35, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      // 2. FLOWING 4K SILK HORIZON AURORA WAVES
      const ribbonWaves = [
        { y: h * 0.74, amp: 36, freq: 0.0031, spd: 0.9, color: 'rgba(255, 196, 0, 0.18)', lw: 2.5 },
        { y: h * 0.79, amp: 46, freq: 0.0024, spd: -0.7, color: 'rgba(0, 240, 255, 0.19)', lw: 2.3 },
        { y: h * 0.68, amp: 28, freq: 0.0039, spd: 1.15, color: 'rgba(255, 36, 82, 0.15)', lw: 2.0 },
        { y: h * 0.26, amp: 24, freq: 0.0028, spd: -0.55, color: 'rgba(18, 247, 168, 0.12)', lw: 1.7 },
      ];
      for (const rw of ribbonWaves) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 14) {
          const yy =
            rw.y +
            Math.sin(x * rw.freq + time * rw.spd) * rw.amp +
            Math.cos(x * rw.freq * 1.8 - time * rw.spd * 0.6) * (rw.amp * 0.42);
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = rw.color;
        ctx.lineWidth = rw.lw;
        ctx.stroke();
      }

      // 3. CENTRAL SUNRISE QUANTUM CORE HALO
      const coreHaloR = Math.min(w, h) * (0.31 + (pct / 100) * 0.13);
      const coreGrad = ctx.createRadialGradient(tx, ty, 14, tx, ty, coreHaloR);
      const fBoost = coreFlashRef.current * 0.28;
      coreGrad.addColorStop(0, `rgba(255, 224, 120, ${0.26 + fBoost})`);
      coreGrad.addColorStop(0.38, `rgba(255, 115, 0, ${0.14 + fBoost * 0.5})`);
      coreGrad.addColorStop(0.7, `rgba(0, 200, 255, ${0.12 + (pct / 100) * 0.08})`);
      coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(tx, ty, coreHaloR, 0, Math.PI * 2);
      ctx.fill();

      if (coreFlashRef.current > 0.01) coreFlashRef.current *= 0.89;
      else coreFlashRef.current = 0;

      // 4. FLOATING DIGITAL QUANTUM PIXELS SPIRALING INWARD
      for (const m of motes) {
        const dx = tx - m.x;
        const dy = ty - m.y;
        const dist = Math.hypot(dx, dy) || 1;
        const pull = dist < 360 ? 0.0007 : 0.00024;
        m.x += m.vx + dx * pull;
        m.y += m.vy + dy * pull * 0.7;

        if (m.y < -14 || m.x < -14 || m.x > w + 14 || dist < 28) {
          m.x = Math.random() * w;
          m.y = h + 10;
        }

        ctx.fillStyle = m.color;
        ctx.globalAlpha = m.alpha;
        if (m.isSquare) {
          ctx.fillRect(m.x - m.size * 0.5, m.y - m.size * 0.5, m.size, m.size);
        } else {
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // 5. 120-PARTICIPANT LIVE ORBITAL STAR CONSTELLATION (Real Names Around the 4K Perimeter!)
      if (rosterCount > 0) {
        const maxNodes = Math.min(130, rosterCount);
        for (let i = 0; i < maxNodes; i++) {
          const isDemo = useDemo120;
          const pName = isDemo
            ? DEMO_120_NAMES[i % DEMO_120_NAMES.length].trim()
            : realRoster[i].realName;
          const pEnergy = isDemo ? Math.max(5, 160 - i) : realRoster[i].energySent;
          const nodeKey = isDemo ? `demo_${i}` : realRoster[i].ownerId;

          const pos = computeNodeOrbitPosition(i, maxNodes, w, h, tx, ty, time);
          const flash = nodeFlashMapRef.current.get(nodeKey) || 0;
          if (flash > 0.02) {
            nodeFlashMapRef.current.set(nodeKey, flash * 0.9);
          } else if (flash > 0) {
            nodeFlashMapRef.current.delete(nodeKey);
          }

          const isTop3 = i < 3 && pEnergy > 0;
          const isTop12 = i < 12 && pEnergy > 0;
          const orbColor = isTop3
            ? '#FFD700'
            : isTop12
              ? '#FF335F'
              : i % 2 === 0
                ? '#00F0FF'
                : '#12F7A8';
          const orbRadius = (isTop3 ? 5.2 : isTop12 ? 4.0 : 3.0) + flash * 4.5;

          // Subtle tether line when node just fired
          if (flash > 0.15) {
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
            ctx.lineTo(pos.x + (tx - pos.x) * 0.18, pos.y + (ty - pos.y) * 0.18);
            ctx.strokeStyle = orbColor;
            ctx.globalAlpha = flash * 0.45;
            ctx.lineWidth = 1.3;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Glowing Star Orb
          ctx.fillStyle = orbColor;
          ctx.globalAlpha = 0.72 + flash * 0.28;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, orbRadius, 0, Math.PI * 2);
          ctx.fill();

          if (isTop3 || flash > 0.2) {
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, orbRadius + 4.5, 0, Math.PI * 2);
            ctx.strokeStyle = orbColor;
            ctx.globalAlpha = 0.35 + flash * 0.5;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }

          // Crisp Participant Name Label (auto-rotates visibility smoothly when >45 attendees so all 120 names shine without clutter!)
          const waveWindow =
            maxNodes <= 42 ||
            isTop12 ||
            flash > 0.1 ||
            Math.sin(time * 1.15 + i * 0.55) > 0.15;

          if (waveWindow) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            const labelAlpha =
              maxNodes <= 42 || isTop12 || flash > 0.15
                ? 0.92
                : Math.min(0.86, (Math.sin(time * 1.15 + i * 0.55) - 0.15) * 1.2);
            ctx.globalAlpha = Math.max(0, labelAlpha);
            ctx.font = `${isTop3 ? '700' : '600'} ${
              isFsRef.current ? (isTop3 ? 13 : 11.5) : 10.5
            }px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = isTop3 ? '#FFF3B0' : '#E6F4FF';
            ctx.shadowColor = 'rgba(0, 4, 14, 0.95)';
            ctx.shadowBlur = 6;
            const shortName =
              pName.length > 16 ? `${pName.slice(0, 15)}…` : pName;
            const textLabel = isTop3 ? `★ ${shortName}` : shortName;
            ctx.fillText(textLabel, pos.x + orbRadius + 5, pos.y + 3.5);
            ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
      }

      // 6. MULTI-STYLE FLYING ENERGY BEAMS SLAMMING INTO THE TAMENG
      const activeBeams: FlyingBeam[] = [];
      for (const b of beamsRef.current) {
        b.targetX = tx;
        b.targetY = ty;
        b.t = Math.min(1, b.t + b.speed);

        const inv = 1 - b.t;
        const baseX = inv * inv * b.startX + 2 * inv * b.t * b.ctrlX + b.t * b.t * b.targetX;
        const baseY = inv * inv * b.startY + 2 * inv * b.t * b.ctrlY + b.t * b.t * b.targetY;

        // Tangent normal for helix / lightning oscillation
        const tanX = 2 * inv * (b.ctrlX - b.startX) + 2 * b.t * (b.targetX - b.ctrlX);
        const tanY = 2 * inv * (b.ctrlY - b.startY) + 2 * b.t * (b.targetY - b.ctrlY);
        const tanLen = Math.hypot(tanX, tanY) || 1;
        const normX = -tanY / tanLen;
        const normY = tanX / tanLen;

        let curX = baseX;
        let curY = baseY;
        if (b.style === 'helix') {
          const wave = Math.sin(b.t * 18 + b.phaseSeed) * 11 * Math.sin(b.t * Math.PI);
          curX += normX * wave;
          curY += normY * wave;
        } else if (b.style === 'lightning') {
          const jitter = (Math.random() - 0.5) * 18 * Math.sin(b.t * Math.PI);
          curX += normX * jitter;
          curY += normY * jitter;
        }

        b.trail.push({ x: curX, y: curY });
        const maxTrail = b.style === 'lightning' ? 12 : 20;
        if (b.trail.length > maxTrail) {
          b.trail.shift();
        }

        // Draw primary glowing trail
        if (b.trail.length > 1) {
          for (let k = 1; k < b.trail.length; k++) {
            const ratio = k / b.trail.length;
            ctx.beginPath();
            ctx.moveTo(b.trail[k - 1].x, b.trail[k - 1].y);
            ctx.lineTo(b.trail[k].x, b.trail[k].y);
            ctx.strokeStyle = k % 2 === 0 ? b.palette.primary : b.palette.secondary;
            ctx.globalAlpha = ratio * 0.92;
            ctx.lineWidth =
              b.style === 'lightning' ? 1.8 + ratio * 3.5 : 1.6 + ratio * 5.8;
            ctx.lineCap = 'round';
            ctx.stroke();
          }

          // Twin counter-strand for helix beams!
          if (b.style === 'helix') {
            ctx.beginPath();
            for (let k = 0; k < b.trail.length; k++) {
              const p = b.trail[k];
              const mirrorOffset = Math.sin((k / b.trail.length) * 10 + time * 12) * 7;
              const mx = p.x - normX * mirrorOffset;
              const my = p.y - normY * mirrorOffset;
              if (k === 0) ctx.moveTo(mx, my);
              else ctx.lineTo(mx, my);
            }
            ctx.strokeStyle = b.palette.core;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 2.0;
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        // Blazing Photon Head
        const headR = b.amount >= 10 ? 22 : 17;
        const hGrad = ctx.createRadialGradient(curX, curY, 1, curX, curY, headR);
        hGrad.addColorStop(0, b.palette.core);
        hGrad.addColorStop(0.42, b.palette.primary);
        hGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.arc(curX, curY, headR, 0, Math.PI * 2);
        ctx.fill();

        // Name riding the beam mid-flight
        if (b.senderName && b.t > 0.1 && b.t < 0.8) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.font = '700 12.5px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
          ctx.shadowBlur = 7;
          ctx.fillText(`⚡ ${b.senderName} +${b.amount}`, curX + 14, curY - 10);
          ctx.restore();
        }

        if (b.t >= 1) {
          // IMPACT ON ASO TEGAL 52 TAMENG!
          coreFlashRef.current = Math.min(1.6, coreFlashRef.current + 0.5);
          shockwavesRef.current.push({
            x: tx,
            y: ty,
            radius: 42,
            maxRadius: Math.min(w, h) * (b.amount >= 10 ? 0.42 : 0.32),
            alpha: 0.9,
            color: b.palette.primary,
            lineWidth: b.amount >= 10 ? 3.5 : 2.4,
          });

          if (b.senderName) {
            spawnCallout(b.senderName, b.amount, b.palette.primary);
            onImpactRef.current?.();
          }

          const sparkTotal = b.senderName ? 20 : 9;
          for (let s = 0; s < sparkTotal; s++) {
            const ang = (Math.PI * 2 * s) / sparkTotal + Math.random() * 0.35;
            const spd = 2.0 + Math.random() * 5.2;
            sparksRef.current.push({
              x: tx,
              y: ty,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 3 + Math.random() * 4.8,
              life: 0,
              maxLife: 28 + Math.random() * 20,
              color: s % 2 === 0 ? b.palette.core : b.palette.primary,
              isDiamond: s % 2 === 0,
            });
          }
        } else {
          activeBeams.push(b);
        }
      }
      beamsRef.current = activeBeams;

      // 7. EXPANDING MULTI-COLOR SHOCKWAVE RINGS
      const nextWaves: CoreShockwave[] = [];
      for (const sw of shockwavesRef.current) {
        sw.radius += (sw.maxRadius - sw.radius) * 0.11 + 2.6;
        sw.alpha *= 0.92;
        if (sw.alpha > 0.03 && sw.radius < sw.maxRadius) {
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = sw.alpha;
          ctx.lineWidth = sw.lineWidth;
          ctx.stroke();
          ctx.globalAlpha = 1;
          nextWaves.push(sw);
        }
      }
      shockwavesRef.current = nextWaves;

      // 8. PRISMATIC SPARKS ON SHIELD BORDER
      const nextSparks: ImpactSpark[] = [];
      for (const sp of sparksRef.current) {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life += 1;
        if (sp.life < sp.maxLife) {
          ctx.fillStyle = sp.color;
          ctx.globalAlpha = 1 - sp.life / sp.maxLife;
          if (sp.isDiamond) {
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(Math.PI * 0.25);
            ctx.fillRect(-sp.size * 0.5, -sp.size * 0.5, sp.size, sp.size);
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          nextSparks.push(sp);
        }
      }
      sparksRef.current = nextSparks;

      // 9. STAGGERED HOLOGRAPHIC PARTICIPANT CALLOUT POPUPS AROUND THE SHIELD SANCTUARY
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      const nextCallouts: FloatingCallout[] = [];
      for (const c of calloutsRef.current) {
        c.y += c.vy;
        c.life += 1;
        if (c.life < c.maxLife) {
          const fadeIn = Math.min(1, c.life / 10);
          const fadeOut = Math.min(1, (c.maxLife - c.life) / 22);
          const alpha = fadeIn * fadeOut;

          ctx.globalAlpha = alpha;
          ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
          const badgeText = `⚡ ${c.name}  +${c.amount}`;
          const tw = ctx.measureText(badgeText).width;
          const padX = 12;
          const boxW = tw + padX * 2;
          const boxH = 27;
          const bx = Math.max(12, Math.min(w - boxW - 12, c.x - boxW * 0.5));
          const by = Math.max(12, Math.min(h - boxH - 12, c.y - boxH * 0.5));

          ctx.fillStyle = 'rgba(4, 14, 34, 0.84)';
          ctx.strokeStyle = c.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 999);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(badgeText, bx + padX, by + 18);
          nextCallouts.push(c);
        }
      }
      calloutsRef.current = nextCallouts;
      ctx.restore();

      ctx.restore();
      animId = window.requestAnimationFrame(renderFrame);
    };

    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="quantum-stage-canvas" aria-hidden="true" />;
};
