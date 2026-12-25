export type SoundPackId = 'wood' | 'tournament' | 'chime';

export const SOUND_PACKS: { id: SoundPackId; name: string; desc: string }[] = [
  { id: 'wood', name: 'Classic Wood', desc: 'Warm tabletop wood clacks' },
  { id: 'tournament', name: 'Pro Clock', desc: 'Snappy tournament taps' },
  { id: 'chime', name: 'Crystal Chime', desc: 'Soft harmonic bell tones' },
];

const SOUND_PACK_KEY = 'eos_sound_pack';
let currentSoundPack: SoundPackId = (() => {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(SOUND_PACK_KEY) : null;
    if (saved === 'wood' || saved === 'tournament' || saved === 'chime') return saved;
  } catch {
    // ignore
  }
  return 'wood';
})();

export function getSoundPack(): SoundPackId {
  return currentSoundPack;
}

export function setSoundPack(pack: SoundPackId) {
  currentSoundPack = pack;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SOUND_PACK_KEY, pack);
    }
  } catch {
    // ignore
  }
}

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function haptic(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported browsers
    }
  }
}

function jitter(base: number, amount = 0.06): number {
  return base * (1 + (Math.random() * 2 - 1) * amount);
}

function playNoiseBurst(duration: number, filterFreq: number, volume: number) {
  const ctx = getCtx();
  if (!ctx) return;
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.25));
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  slideTo?: number,
  delaySec = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export function playSelectSound(muted: boolean) {
  haptic(6);
  if (muted) return;
  if (currentSoundPack === 'chime') {
    tone(jitter(740), 0.06, 'sine', 0.055, 880);
    return;
  }
  if (currentSoundPack === 'tournament') {
    playNoiseBurst(0.018, 1900, 0.09);
    tone(jitter(480), 0.025, 'square', 0.025, 320);
    return;
  }
  playNoiseBurst(0.028, 1200, 0.08);
  tone(jitter(320), 0.035, 'sine', 0.05, 420);
}

export function playMoveSound(muted: boolean, isAdvance = false) {
  haptic(12);
  if (muted) return;
  if (currentSoundPack === 'chime') {
    tone(jitter(isAdvance ? 587.33 : 523.25), 0.14, 'sine', 0.08, isAdvance ? 659.25 : 587.33);
    return;
  }
  if (currentSoundPack === 'tournament') {
    playNoiseBurst(0.032, isAdvance ? 1600 : 1300, 0.16);
    tone(jitter(isAdvance ? 290 : 240), 0.05, 'triangle', 0.14, 110);
    return;
  }
  playNoiseBurst(0.045, isAdvance ? 950 : 720, 0.14);
  tone(jitter(isAdvance ? 225 : 185), 0.085, 'triangle', 0.16, 88);
  tone(jitter(isAdvance ? 440 : 360), 0.04, 'sine', 0.06, 190);
}

export function playCaptureSound(muted: boolean) {
  haptic([16, 22, 16]);
  if (muted) return;
  if (currentSoundPack === 'chime') {
    tone(jitter(880), 0.12, 'triangle', 0.09, 440);
    tone(jitter(1174), 0.16, 'sine', 0.07, 587, 0.03);
    return;
  }
  if (currentSoundPack === 'tournament') {
    playNoiseBurst(0.05, 2100, 0.22);
    tone(jitter(360), 0.09, 'triangle', 0.2, 110);
    return;
  }
  playNoiseBurst(0.065, 1650, 0.22);
  tone(jitter(310), 0.12, 'triangle', 0.2, 95);
  tone(jitter(620), 0.09, 'sine', 0.11, 240);
}

export function playDangerSound(muted: boolean) {
  haptic([24, 30, 24]);
  if (muted) return;
  tone(196, 0.18, 'triangle', 0.1, 147);
  tone(293.66, 0.18, 'sine', 0.07, 220, 0.05);
}

export function playNotifyPing(muted: boolean) {
  haptic([12, 18]);
  if (muted) return;
  tone(659.25, 0.12, 'sine', 0.09);
  tone(880, 0.18, 'sine', 0.09, undefined, 0.08);
}

export function playVictorySound(muted: boolean) {
  haptic([20, 30, 35]);
  if (muted) return;
  tone(392.0, 0.16, 'triangle', 0.12, undefined, 0);
  tone(493.88, 0.16, 'triangle', 0.12, undefined, 0.09);
  tone(587.33, 0.22, 'triangle', 0.13, undefined, 0.18);
  tone(783.99, 0.36, 'sine', 0.14, undefined, 0.27);
}

export function playEndSound(muted: boolean, won?: boolean) {
  if (won === true) {
    playVictorySound(muted);
    return;
  }
  haptic(25);
  if (muted) return;
  tone(392, 0.16, 'sine', 0.11, undefined, 0);
  tone(329.63, 0.26, 'sine', 0.11, undefined, 0.12);
}
