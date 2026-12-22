// Plays the game's sound effects. sfx-set.ts decides which version of each sound the game uses.
import { renderGameSound } from './sfx-set';
import { SOUNDS, SoundId, type SoundTake } from './sfx-synth';

export type SfxKind = SoundId;

const STORAGE_KEY = 'excard-sound-enabled';
const MASTER_VOLUME = 0.8;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let soundEnabled = loadInitialSoundEnabled();

function loadInitialSoundEnabled(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved !== 'false' && saved !== '0';
  } catch {
    return true; // Storage can be blocked
  }
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function toggleSound(): boolean {
  soundEnabled = !soundEnabled;
  try {
    localStorage.setItem(STORAGE_KEY, soundEnabled ? 'true' : 'false');
  } catch {
    // Storage can be blocked
  }
  if (ctx && master) {
    master.gain.setTargetAtTime(soundEnabled ? MASTER_VOLUME : 0, ctx.currentTime, 0.015);
    if (soundEnabled) ctx.resume().catch(() => {});
  }
  return soundEnabled;
}

function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx || !master) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = soundEnabled ? MASTER_VOLUME : 0;
    // Only catches the peaks when several big sounds land together
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 4;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    master.connect(limiter).connect(ctx.destination);
    if (workerDied) warmUp(ctx);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

const buffers = new Map<SfxKind, AudioBuffer>();
/** Sounds made by the worker, waiting for the first use. */
const takes = new Map<SfxKind, SoundTake>();
let workerDied = false;

// Starts once the page has shown itself. Until a sound arrives, bufferFor makes it on the spot as before.
if (typeof Worker !== 'undefined') {
  setTimeout(() => {
    try {
      const worker = new Worker(new URL('./sfx-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ kind: SfxKind; take: SoundTake }>) => {
        if (!buffers.has(e.data.kind)) takes.set(e.data.kind, e.data.take);
      };
      worker.onerror = () => {
        workerDied = true;
        if (ctx) warmUp(ctx);
      };
    } catch {
      workerDied = true;
    }
  }, 600);
} else {
  workerDied = true;
}

function bufferFor(audio: AudioContext, kind: SfxKind): AudioBuffer {
  let buffer = buffers.get(kind);
  if (!buffer) {
    const take = takes.get(kind) ?? renderGameSound(kind);
    takes.delete(kind);
    buffer = audio.createBuffer(2, take.left.length, take.rate);
    buffer.getChannelData(0).set(take.left);
    buffer.getChannelData(1).set(take.right);
    buffers.set(kind, buffer);
  }
  return buffer;
}

/** Makes every sound ahead of time, one per pause, so the first use of each never stutters. */
function warmUp(audio: AudioContext): void {
  const waiting = Object.keys(SOUNDS) as SfxKind[];
  const step = () => {
    const kind = waiting.shift();
    if (!kind) return;
    bufferFor(audio, kind);
    setTimeout(step, 40);
  };
  setTimeout(step, 40);
}

// Browsers only allow sound after the first click, tap or key
if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    if (soundEnabled) ensureAudio();
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
  };
  window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
}

export function playSfx(kind: SfxKind, o: { volume?: number; delayMs?: number } = {}): void {
  if (!soundEnabled) return;
  const audio = ensureAudio();
  if (!audio || !master) return;
  const source = audio.createBufferSource();
  source.buffer = bufferFor(audio, kind);
  // Tiny pitch differences, so repeated actions do not sound copied
  source.playbackRate.value = 0.985 + Math.random() * 0.03;
  let out: AudioNode = source;
  if (o.volume !== undefined) {
    const gain = audio.createGain();
    gain.gain.value = o.volume;
    out = source.connect(gain);
  }
  out.connect(master);
  source.start(audio.currentTime + Math.max(0, o.delayMs ?? 0) / 1000);
}
