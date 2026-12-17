import React, { useEffect, useRef } from 'react';
import { ConferenceParticipant, EnergyPulse } from '../types/conference';
import {
  ENERGY_COLOR_OPTIONS,
  ENERGY_EMOTE_OPTIONS,
  EnergyColorOption,
  decodePulseVisuals,
} from '../firebase/conferenceService';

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
  'Sherina Munaf', 'Tulus Rusydi', 'Uya Kuya', 'Vincent Rompies', 'Wika Salim',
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
  colorOpt: EnergyColorOption;
  emote: string;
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
  emote: string;
  amount: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingEmoteBurst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  emote: string;
  life: number;
  maxLife: number;
  scale: number;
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

const buildCrownRaysSprite = (): HTMLCanvasElement | null => {
  if (typeof document === 'undefined') return null;
  const size = 640;
  const half = size * 0.5;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const rayCount = 24;
  for (let r = 0; r < rayCount; r++) {
    const angle = (r / rayCount) * Math.PI * 2;
    const len = half * (0.76 + (r % 3) * 0.08);
    const pal = ENERGY_COLOR_OPTIONS[r % ENERGY_COLOR_OPTIONS.length];

    octx.save();
    octx.translate(half, half);
    octx.rotate(angle);
    const rGrad = octx.createLinearGradient(28, 0, len, 0);
    rGrad.addColorStop(0, pal.primaryHex);
    rGrad.addColorStop(0.55, pal.secondaryHex);
    rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    octx.fillStyle = rGrad;
    octx.globalAlpha = 0.24;
    octx.beginPath();
    octx.moveTo(26, -3);
    octx.lineTo(len, -(11 + (r % 3) * 7));
    octx.lineTo(len, 11 + (r % 3) * 7);
    octx.lineTo(26, 3);
    octx.closePath();
    octx.fill();
    octx.restore();
  }
  return off;
};

const buildPhotonHeadSprites = (): Map<string, HTMLCanvasElement> => {
  const map = new Map<string, HTMLCanvasElement>();
  if (typeof document === 'undefined') return map;
  const size = 64;
  const half = size * 0.5;

  for (const opt of ENERGY_COLOR_OPTIONS) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (octx) {
      const grad = octx.createRadialGradient(half, half, 1, half, half, half);
      grad.addColorStop(0, opt.coreHex);
      grad.addColorStop(0.42, opt.primaryHex);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(half, half, half, 0, Math.PI * 2);
      octx.fill();
    }
    map.set(opt.id, off);
  }
  return map;
};

/**
 * 4K 60fps Front Projector Stage Engine (GPU-friendly):
 * - Uses pre-rendered offscreen sprites for crown rays & photon heads (zero per-frame gradient allocations)
 * - Zero ctx.shadowBlur in the 60fps loop (uses crisp dark strokeText outlines instead)
 * - Batched polyline beam trails for silky-smooth 120-participant bursts
 */
const QuantumEnergyCanvasInner: React.FC<QuantumEnergyCanvasProps> = ({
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
  const emoteBurstsRef = useRef<FloatingEmoteBurst[]>([]);
  const shockwavesRef = useRef<CoreShockwave[]>([]);
  const sparksRef = useRef<ImpactSpark[]>([]);

  const nodeFlashMapRef = useRef<Map<string, number>>(new Map());
  const nodeCustomVisualRef = useRef<
    Map<string, { primaryHex: string; emote: string }>
  >(new Map());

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

  const computeNodeOrbitPosition = (
    idx: number,
    totalCount: number,
    w: number,
    h: number,
    tx: number,
    ty: number,
    time: number
  ) => {
    const ringIndex = idx % 3;
    const itemsInRing = Math.max(1, Math.ceil(totalCount / 3));
    const posInRing = Math.floor(idx / 3);

    const baseAngle = (posInRing / itemsInRing) * Math.PI * 2 + ringIndex * 0.72;
    const orbitSpeed = ringIndex === 0 ? 0.045 : ringIndex === 1 ? -0.034 : 0.025;
    const angle = baseAngle + time * orbitSpeed;

    const minRx = Math.min(w, h) * 0.285;
    const maxRx = w * 0.468;
    const minRy = Math.min(w, h) * 0.275;
    const maxRy = h * 0.45;

    const tRing = ringIndex / 2;
    const rx = minRx + tRing * (maxRx - minRx);
    const ry = minRy + tRing * (maxRy - minRy);

    const x = Math.max(38, Math.min(w - 38, tx + Math.cos(angle) * rx));
    const y = Math.max(30, Math.min(h - 30, ty + Math.sin(angle) * ry));
    return { x, y, ringIndex };
  };

  const spawnCallout = (name: string, emote: string, amount: number, color: string) => {
    const { w, h } = sizeRef.current;
    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;

    const slot = calloutSlotRef.current % 10;
    calloutSlotRef.current += 1;
    const angle = (slot / 10) * Math.PI * 2 - Math.PI * 0.5;
    const rx = Math.min(w * 0.35, Math.max(225, Math.min(w, h) * 0.35));
    const ry = Math.min(h * 0.35, Math.max(190, Math.min(w, h) * 0.32));

    calloutsRef.current.push({
      id: `${Date.now()}_${Math.random()}`,
      x: tx + Math.cos(angle) * rx,
      y: ty + Math.sin(angle) * ry,
      vy: -0.52,
      name: name.trim().slice(0, 22),
      emote,
      amount,
      color,
      life: 0,
      maxLife: 96,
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
    colorOpt: EnergyColorOption;
    emote: string;
    ownerKey?: string;
    styleHint?: number;
  }) => {
    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;
    const { sx, sy, senderName, amount, colorOpt, emote, ownerKey, styleHint = 0 } = params;

    if (ownerKey) {
      nodeFlashMapRef.current.set(ownerKey, 1.0);
      nodeCustomVisualRef.current.set(ownerKey, {
        primaryHex: colorOpt.primaryHex,
        emote,
      });
    }

    const dx = tx - sx;
    const dy = ty - sy;
    const perpX = -dy * (0.28 + Math.random() * 0.24) * (Math.random() > 0.5 ? 1 : -1);
    const perpY = dx * (0.22 + Math.random() * 0.2) * (Math.random() > 0.5 ? 1 : -1);
    const ctrlX = sx + dx * 0.48 + perpX;
    const ctrlY = sy + dy * 0.48 + perpY;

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
      speed: 0.016 + Math.min(0.012, amount * 0.0004) + Math.random() * 0.005,
      style: chosenStyle,
      colorOpt,
      emote,
      senderName,
      amount,
      phaseSeed: Math.random() * Math.PI * 2,
      trail: [],
    });

    if (beamsRef.current.length > 28) {
      beamsRef.current.shift();
    }
  };

  // Decode each live Firestore pulse's exact chosen color & emote!
  useEffect(() => {
    if (!initializedPulsesRef.current) {
      initializedPulsesRef.current = true;
      incomingPulses.forEach((p) => {
        seenPulseIdsRef.current.add(p.pulseId);
        const vis = decodePulseVisuals(p.pulseId);
        if (!nodeCustomVisualRef.current.has(p.ownerId)) {
          nodeCustomVisualRef.current.set(p.ownerId, {
            primaryHex: vis.colorOption.primaryHex,
            emote: vis.emote,
          });
        }
      });
      return;
    }

    const { w, h } = sizeRef.current;
    const tx = w * targetRatioRef.current.x;
    const ty = h * targetRatioRef.current.y;
    const list = participantsRef.current;

    const unseen = incomingPulses.filter((p) => !seenPulseIdsRef.current.has(p.pulseId));
    unseen.slice(0, 8).forEach((pulse, idx) => {
      seenPulseIdsRef.current.add(pulse.pulseId);
      const { colorOption, emote } = decodePulseVisuals(pulse.pulseId);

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
            colorOpt: colorOption,
            emote,
            ownerKey: pulse.ownerId,
            styleHint: idx + s,
          });
        }, s * 95 + idx * 55);
      }
    });
  }, [incomingPulses]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const crownSprite = buildCrownRaysSprite();
    const headSprites = buildPhotonHeadSprites();

    let animId = 0;
    let motes: AmbientMote[] = [];

    const initMotes = (w: number, h: number) => {
      const count = Math.min(85, Math.max(44, Math.floor((w * h) / 20000)));
      motes = Array.from({ length: count }, (_, i) => {
        const pal = ENERGY_COLOR_OPTIONS[i % ENERGY_COLOR_OPTIONS.length];
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -(0.28 + Math.random() * 0.85),
          size: 2 + Math.random() * 4,
          alpha: 0.22 + Math.random() * 0.52,
          color: i % 2 === 0 ? pal.primaryHex : pal.secondaryHex,
          isSquare: i % 3 !== 0,
        };
      });
    };

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      // Cap DPR at 1.5 so 4K/Retina screens stay locked at 60fps
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

      const realRoster = participantsRef.current;
      const useDemo120 = demo120Ref.current;
      const rosterCount = useDemo120 ? 120 : realRoster.length;

      // Demo 120 Simulation: showcases all 5 colors & all 8 emotes flying from 120 attendee nodes!
      if (useDemo120 && demoTick >= 11) {
        demoTick = 0;
        const rndIdx = Math.floor(Math.random() * 120);
        const demoName = DEMO_120_NAMES[rndIdx % DEMO_120_NAMES.length].trim();
        const origin = computeNodeOrbitPosition(rndIdx, 120, w, h, tx, ty, time);
        const amt = 1 + Math.floor(Math.random() * 14);
        const demoColor = ENERGY_COLOR_OPTIONS[rndIdx % ENERGY_COLOR_OPTIONS.length];
        const demoEmote = ENERGY_EMOTE_OPTIONS[rndIdx % ENERGY_EMOTE_OPTIONS.length];
        launchBeamFromOrigin({
          sx: origin.x,
          sy: origin.y,
          senderName: demoName,
          amount: amt,
          colorOpt: demoColor,
          emote: demoEmote,
          ownerKey: `demo_${rndIdx}`,
          styleHint: rndIdx,
        });
      } else if (!useDemo120 && ambientTick > 110) {
        ambientTick = 0;
        const ambColor =
          ENERGY_COLOR_OPTIONS[Math.floor(Math.random() * ENERGY_COLOR_OPTIONS.length)];
        const ambEmote =
          ENERGY_EMOTE_OPTIONS[Math.floor(Math.random() * ENERGY_EMOTE_OPTIONS.length)];
        if (realRoster.length > 0) {
          const pick = Math.floor(Math.random() * Math.min(14, realRoster.length));
          const p = realRoster[pick];
          const origin = computeNodeOrbitPosition(pick, realRoster.length, w, h, tx, ty, time);
          const customVis = nodeCustomVisualRef.current.get(p.ownerId);
          const matchedColor =
            ENERGY_COLOR_OPTIONS.find((c) => c.primaryHex === customVis?.primaryHex) ||
            ambColor;
          launchBeamFromOrigin({
            sx: origin.x,
            sy: origin.y,
            senderName: '',
            amount: 2,
            colorOpt: matchedColor,
            emote: customVis?.emote || ambEmote,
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
            colorOpt: ambColor,
            emote: ambEmote,
            styleHint: Math.floor(time * 10),
          });
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1. 4K MULTI-SPECTRUM CROWN RAYS (Hardware-accelerated offscreen sprite rotation)
      if (crownSprite) {
        const crownSpan = Math.min(w, h) * (0.88 + (pct / 100) * 0.34);
        const halfSpan = crownSpan * 0.5;
        ctx.globalAlpha = Math.min(1, 0.55 + (pct / 100) * 0.45 + coreFlashRef.current * 0.25);

        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(time * 0.11);
        ctx.drawImage(crownSprite, -halfSpan, -halfSpan, crownSpan, crownSpan);
        ctx.rotate(-time * 0.19);
        ctx.scale(0.86, 0.86);
        ctx.drawImage(crownSprite, -halfSpan, -halfSpan, crownSpan, crownSpan);
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      // 2. FLOWING 4K SILK HORIZON AURORA WAVES
      const ribbonWaves = [
        { y: h * 0.75, amp: 36, freq: 0.003, spd: 0.88, color: 'rgba(255, 204, 0, 0.19)', lw: 2.5 },
        { y: h * 0.8, amp: 46, freq: 0.0024, spd: -0.68, color: 'rgba(0, 240, 255, 0.2)', lw: 2.3 },
        { y: h * 0.69, amp: 28, freq: 0.0038, spd: 1.12, color: 'rgba(255, 36, 82, 0.16)', lw: 2.0 },
        { y: h * 0.24, amp: 24, freq: 0.0028, spd: -0.54, color: 'rgba(18, 247, 168, 0.13)', lw: 1.7 },
      ];
      for (const rw of ribbonWaves) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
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
      const coreHaloR = Math.min(w, h) * (0.32 + (pct / 100) * 0.13);
      const coreGrad = ctx.createRadialGradient(tx, ty, 12, tx, ty, coreHaloR);
      const fBoost = coreFlashRef.current * 0.3;
      coreGrad.addColorStop(0, `rgba(255, 226, 128, ${0.26 + fBoost})`);
      coreGrad.addColorStop(0.38, `rgba(255, 118, 0, ${0.14 + fBoost * 0.5})`);
      coreGrad.addColorStop(0.72, `rgba(0, 208, 255, ${0.12 + (pct / 100) * 0.08})`);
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
        const pull = dist < 360 ? 0.00072 : 0.00024;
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

      // 5. 120-PARTICIPANT LIVE ORBITAL CONSTELLATION (Zero shadowBlur!)
      if (rosterCount > 0) {
        const maxNodes = Math.min(125, rosterCount);
        const labelQueue: Array<{
          x: number;
          y: number;
          text: string;
          alpha: number;
          isTop3: boolean;
        }> = [];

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

          const customVis = nodeCustomVisualRef.current.get(nodeKey);
          const isTop3 = i < 3 && pEnergy > 0;
          const fallbackColor =
            ENERGY_COLOR_OPTIONS[i % ENERGY_COLOR_OPTIONS.length].primaryHex;
          const orbColor = customVis?.primaryHex || (isTop3 ? '#FFD000' : fallbackColor);
          const nodeEmote =
            customVis?.emote || (isTop3 ? '🏆' : ENERGY_EMOTE_OPTIONS[i % 4]);
          const orbRadius = (isTop3 ? 5.5 : 3.4) + flash * 4.8;

          if (flash > 0.15) {
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
            ctx.lineTo(pos.x + (tx - pos.x) * 0.2, pos.y + (ty - pos.y) * 0.2);
            ctx.strokeStyle = orbColor;
            ctx.globalAlpha = flash * 0.5;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          ctx.fillStyle = orbColor;
          ctx.globalAlpha = 0.78 + flash * 0.22;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, orbRadius, 0, Math.PI * 2);
          ctx.fill();

          if (isTop3 || flash > 0.2) {
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, orbRadius + 4.8, 0, Math.PI * 2);
            ctx.strokeStyle = orbColor;
            ctx.globalAlpha = 0.4 + flash * 0.5;
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }

          const waveSin = Math.sin(time * 1.15 + i * 0.55);
          const waveWindow =
            maxNodes <= 40 || i < 12 || flash > 0.1 || waveSin > 0.32;

          if (waveWindow) {
            const labelAlpha =
              maxNodes <= 40 || i < 12 || flash > 0.15
                ? 0.94
                : Math.min(0.9, (waveSin - 0.32) * 1.4);
            if (labelAlpha > 0.04) {
              const shortName = pName.length > 16 ? `${pName.slice(0, 15)}…` : pName;
              labelQueue.push({
                x: pos.x + orbRadius + 5,
                y: pos.y + 4,
                text: `${nodeEmote} ${shortName}`,
                alpha: labelAlpha,
                isTop3,
              });
            }
          }
        }

        // Batch all participant name labels in a single source-over pass with fast dark outline
        if (labelQueue.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = 'rgba(2, 8, 22, 0.92)';
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';
          const baseSize = isFsRef.current ? 12 : 11;
          const topSize = isFsRef.current ? 13.5 : 11.5;

          for (const lbl of labelQueue) {
            ctx.globalAlpha = lbl.alpha;
            ctx.font = `${lbl.isTop3 ? '700' : '600'} ${
              lbl.isTop3 ? topSize : baseSize
            }px "Plus Jakarta Sans", sans-serif`;
            ctx.strokeText(lbl.text, lbl.x, lbl.y);
            ctx.fillStyle = lbl.isTop3 ? '#FFF4B8' : '#ECF7FF';
            ctx.fillText(lbl.text, lbl.x, lbl.y);
          }
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // 6. MULTI-STYLE COLORED BEAMS (Batched polyline trails + offscreen photon head sprites)
      const activeBeams: FlyingBeam[] = [];
      for (const b of beamsRef.current) {
        b.targetX = tx;
        b.targetY = ty;
        b.t = Math.min(1, b.t + b.speed);

        const inv = 1 - b.t;
        const baseX = inv * inv * b.startX + 2 * inv * b.t * b.ctrlX + b.t * b.t * b.targetX;
        const baseY = inv * inv * b.startY + 2 * inv * b.t * b.ctrlY + b.t * b.t * b.targetY;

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
        const maxTrail = b.style === 'lightning' ? 10 : 14;
        if (b.trail.length > maxTrail) {
          b.trail.shift();
        }

        if (b.trail.length > 1) {
          // Outer glow polyline pass
          ctx.beginPath();
          ctx.moveTo(b.trail[0].x, b.trail[0].y);
          for (let k = 1; k < b.trail.length; k++) {
            ctx.lineTo(b.trail[k].x, b.trail[k].y);
          }
          ctx.strokeStyle = b.colorOpt.primaryHex;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = b.style === 'lightning' ? 5.5 : 7;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Bright inner core polyline pass (front half of trail)
          const midIdx = Math.floor(b.trail.length * 0.4);
          ctx.beginPath();
          ctx.moveTo(b.trail[midIdx].x, b.trail[midIdx].y);
          for (let k = midIdx + 1; k < b.trail.length; k++) {
            ctx.lineTo(b.trail[k].x, b.trail[k].y);
          }
          ctx.strokeStyle = b.colorOpt.coreHex;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Pre-rendered Blazing Photon Head Sprite
        const headR = b.amount >= 10 ? 24 : 18;
        const headSprite = headSprites.get(b.colorOpt.id);
        if (headSprite) {
          ctx.drawImage(headSprite, curX - headR, curY - headR, headR * 2, headR * 2);
        }

        // Crisp Emote & Participant Name Riding the Beam (Zero shadowBlur!)
        if (b.t > 0.08 && b.t < 0.84) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          if (b.senderName) {
            const label = `${b.emote} ${b.senderName} +${b.amount}`;
            ctx.font = `700 ${isFsRef.current ? 14 : 12.5}px "Plus Jakarta Sans", sans-serif`;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
            ctx.lineWidth = 3.2;
            ctx.lineJoin = 'round';
            ctx.strokeText(label, curX + 14, curY - 10);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(label, curX + 14, curY - 10);
          } else {
            ctx.font = '15px sans-serif';
            ctx.fillText(b.emote, curX - 7, curY + 5);
          }
          ctx.restore();
        }

        if (b.t >= 1) {
          coreFlashRef.current = Math.min(1.6, coreFlashRef.current + 0.48);
          shockwavesRef.current.push({
            x: tx,
            y: ty,
            radius: 44,
            maxRadius: Math.min(w, h) * (b.amount >= 10 ? 0.42 : 0.32),
            alpha: 0.88,
            color: b.colorOpt.primaryHex,
            lineWidth: b.amount >= 10 ? 3.4 : 2.3,
          });
          if (shockwavesRef.current.length > 12) {
            shockwavesRef.current.shift();
          }

          if (b.senderName) {
            spawnCallout(b.senderName, b.emote, b.amount, b.colorOpt.primaryHex);
            onImpactRef.current?.();

            for (let eb = 0; eb < 2; eb++) {
              const eAng = Math.random() * Math.PI * 2;
              emoteBurstsRef.current.push({
                x: tx + Math.cos(eAng) * 34,
                y: ty + Math.sin(eAng) * 34,
                vx: Math.cos(eAng) * (1.4 + Math.random() * 1.8),
                vy: Math.sin(eAng) * (1.2 + Math.random() * 1.6) - 0.8,
                emote: b.emote,
                life: 0,
                maxLife: 44,
                scale: isFsRef.current ? 1.2 : 1.0,
              });
            }
            if (emoteBurstsRef.current.length > 16) {
              emoteBurstsRef.current.splice(0, emoteBurstsRef.current.length - 16);
            }
          }

          const sparkTotal = b.senderName ? 12 : 6;
          for (let s = 0; s < sparkTotal; s++) {
            const ang = (Math.PI * 2 * s) / sparkTotal + Math.random() * 0.35;
            const spd = 2.1 + Math.random() * 5.1;
            sparksRef.current.push({
              x: tx,
              y: ty,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 3 + Math.random() * 4.2,
              life: 0,
              maxLife: 24 + Math.random() * 16,
              color: s % 2 === 0 ? b.colorOpt.coreHex : b.colorOpt.primaryHex,
              isDiamond: s % 2 === 0,
            });
          }
          if (sparksRef.current.length > 90) {
            sparksRef.current.splice(0, sparksRef.current.length - 90);
          }
        } else {
          activeBeams.push(b);
        }
      }
      beamsRef.current = activeBeams;

      // 7. EXPANDING COLORED SHOCKWAVE RINGS
      const nextWaves: CoreShockwave[] = [];
      for (const sw of shockwavesRef.current) {
        sw.radius += (sw.maxRadius - sw.radius) * 0.11 + 2.6;
        sw.alpha *= 0.91;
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
          ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
          ctx.globalAlpha = 1;
          nextSparks.push(sp);
        }
      }
      sparksRef.current = nextSparks;

      // 9. FLOATING EMOTE BURSTS & HOLOGRAPHIC PARTICIPANT CALLOUT POPUPS
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';

      const nextEmotes: FloatingEmoteBurst[] = [];
      for (const eb of emoteBurstsRef.current) {
        eb.x += eb.vx;
        eb.y += eb.vy;
        eb.life += 1;
        if (eb.life < eb.maxLife) {
          ctx.globalAlpha = 1 - eb.life / eb.maxLife;
          ctx.font = `${Math.round(22 * eb.scale)}px sans-serif`;
          ctx.fillText(eb.emote, eb.x - 11, eb.y + 8);
          nextEmotes.push(eb);
        }
      }
      emoteBurstsRef.current = nextEmotes;

      const nextCallouts: FloatingCallout[] = [];
      for (const c of calloutsRef.current) {
        c.y += c.vy;
        c.life += 1;
        if (c.life < c.maxLife) {
          const fadeIn = Math.min(1, c.life / 9);
          const fadeOut = Math.min(1, (c.maxLife - c.life) / 22);
          const alpha = fadeIn * fadeOut;

          ctx.globalAlpha = alpha;
          ctx.font = `700 ${isFsRef.current ? 14 : 13}px "Plus Jakarta Sans", sans-serif`;
          const badgeText = `${c.emote} ${c.name}  +${c.amount}`;
          const tw = ctx.measureText(badgeText).width;
          const padX = 13;
          const boxW = tw + padX * 2;
          const boxH = isFsRef.current ? 31 : 28;
          const bx = Math.max(12, Math.min(w - boxW - 12, c.x - boxW * 0.5));
          const by = Math.max(12, Math.min(h - boxH - 12, c.y - boxH * 0.5));

          ctx.fillStyle = 'rgba(3, 12, 30, 0.88)';
          ctx.strokeStyle = c.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 999);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(badgeText, bx + padX, by + (isFsRef.current ? 20.5 : 18.5));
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

export const QuantumEnergyCanvas = React.memo(QuantumEnergyCanvasInner);
