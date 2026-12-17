let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Tactile futuristic power-injection sound:
 * Layer 1: Punchy sub-bass kinetic thump so every tap feels physically powerful.
 * Layer 2: Rising crystalline harmonic plasma ping that ascends with rapid combo streaks.
 */
export function playEnergyTapTone(comboCount: number, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Layer 1: Sub-bass kinetic punch (135Hz -> 48Hz fast drop)
  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  subOsc.type = 'sine';
  subOsc.frequency.setValueAtTime(142, now);
  subOsc.frequency.exponentialRampToValueAtTime(46, now + 0.085);

  subGain.gain.setValueAtTime(0.001, now);
  subGain.gain.linearRampToValueAtTime(0.14, now + 0.008);
  subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);

  subOsc.connect(subGain);
  subGain.connect(ctx.destination);
  subOsc.start(now);
  subOsc.stop(now + 0.1);

  // Layer 2: Futuristic plasma harmonic beam launch
  const scaleOffsets = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const noteIdx = Math.min(scaleOffsets.length - 1, Math.floor(comboCount / 2));
  const semitone = scaleOffsets[noteIdx];
  const baseFreq = 370 * Math.pow(2, semitone / 12);

  const beamOsc = ctx.createOscillator();
  const beamGain = ctx.createGain();
  beamOsc.type = 'triangle';
  beamOsc.frequency.setValueAtTime(baseFreq * 0.92, now);
  beamOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.11);

  beamGain.gain.setValueAtTime(0.001, now);
  beamGain.gain.exponentialRampToValueAtTime(0.095, now + 0.014);
  beamGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

  beamOsc.connect(beamGain);
  beamGain.connect(ctx.destination);
  beamOsc.start(now);
  beamOsc.stop(now + 0.15);
}

/**
 * Subtle stage impact shimmer when an incoming participant beam hits the ASO Tegal 52 shield.
 */
export function playStageBeamImpactTone(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(587.33, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.24);
}

/**
 * Cinematic Brand New Day 100% Grand Reveal Fanfare.
 */
export function playRevealCelebrationChord(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Majestic D Major 9th sunrise chord + sub foundation
  const notes = [146.83, 293.66, 369.99, 440.0, 587.33, 659.25, 880.0];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.05;

    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.14 : 0.085, start + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.35);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 1.4);
  });
}
