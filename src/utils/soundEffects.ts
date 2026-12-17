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

export function playEnergyTapTone(comboCount: number, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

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

export function playStageBeamImpactTone(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(587.33, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.038, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.22);
}

export function playRevealCelebrationChord(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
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

/**
 * Synthesizes an epic 22-second cinematic orchestral & futuristic score
 * synchronized with the Ready 2027 Tegal ascension sequence!
 * Returns a cleanup function to stop scheduled oscillators if closed early.
 */
export function startReady2027CinematicScore(muted: boolean): () => void {
  if (muted) return () => {};
  const ctx = getAudioContext();
  if (!ctx) return () => {};

  const now = ctx.currentTime;
  const activeNodes: OscillatorNode[] = [];

  const schedulePadChord = (
    offsetSec: number,
    durationSec: number,
    freqs: number[],
    peakGain: number,
    wave: OscillatorType = 'sine'
  ) => {
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(f, now + offsetSec);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now + offsetSec);
      filter.frequency.linearRampToValueAtTime(2800, now + offsetSec + durationSec * 0.6);

      gain.gain.setValueAtTime(0.0005, now + offsetSec);
      gain.gain.linearRampToValueAtTime(peakGain, now + offsetSec + durationSec * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + offsetSec + durationSec);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offsetSec);
      osc.stop(now + offsetSec + durationSec + 0.05);
      activeNodes.push(osc);
    });
  };

  const scheduleSubBoom = (offsetSec: number, startHz: number, dur: number, vol: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now + offsetSec);
    osc.frequency.exponentialRampToValueAtTime(34, now + offsetSec + dur);

    gain.gain.setValueAtTime(0.001, now + offsetSec);
    gain.gain.linearRampToValueAtTime(vol, now + offsetSec + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + offsetSec + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offsetSec);
    osc.stop(now + offsetSec + dur + 0.05);
    activeNodes.push(osc);
  };

  // Beat 1 (0.0s): Liftoff Sub Boom + Dadd9 Ignition
  scheduleSubBoom(0.02, 120, 1.8, 0.22);
  schedulePadChord(0.1, 4.2, [146.83, 220.0, 293.66, 369.99, 440.0], 0.048, 'triangle');

  // Beat 2 (3.5s): Majestic Mountain & Valley Dawn Swell (Gmaj7 / Bm)
  schedulePadChord(3.4, 7.4, [98.0, 196.0, 246.94, 293.66, 369.99, 587.33], 0.052, 'sawtooth');

  // Beat 3 (10.5s): Futuristic Metropolis Ascent (A7sus4 -> Bm7 rising tension)
  scheduleSubBoom(10.6, 95, 1.5, 0.16);
  schedulePadChord(10.6, 7.0, [110.0, 220.0, 329.63, 392.0, 493.88, 659.25], 0.054, 'sawtooth');

  // Rising shimmering arpeggio leading into Megatower Summit Docking (15.0s..18.0s)
  const arpFreqs = [293.66, 369.99, 440.0, 587.33, 659.25, 739.99, 880.0, 1174.66];
  arpFreqs.forEach((f, idx) => {
    schedulePadChord(15.2 + idx * 0.34, 1.1, [f], 0.04, 'triangle');
  });

  // Beat 4 (18.0s): MONUMENTAL MEGATOWER CROWN IMPACT — "READY 2027 TEGAL"!
  scheduleSubBoom(18.0, 138, 2.8, 0.28);
  schedulePadChord(
    18.0,
    6.2,
    [73.42, 146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 880.0, 1174.66],
    0.068,
    'sawtooth'
  );

  return () => {
    activeNodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        // Ignore already stopped
      }
    });
  };
}
