// Seamless Battle BGM Engine using Web Audio API
// Plays the full opening intro once, then loops cleanly from loopStart -> loopEnd (skipping the intro & trailing silence).

const BGM_URL = '/assets/audio/battle-bgm.mp3';
const VOL_KEY = 'excard-bgm-volume';
const MUTE_KEY = 'excard-bgm-muted';

// Comfortable default volume (22%) so BGM feels epic without drowning out SFX
const DEFAULT_VOLUME = 0.22;

let ctx: AudioContext | null = null;
let gainNode: GainNode | null = null;
let toneFilter: BiquadFilterNode | null = null;
const levelListeners: Array<() => void> = [];

export interface BgmMood {
  /** Distant and muted, as if heard through a door (before the match and after it ends). */
  muffled: boolean;
  /** 0..1, speeds the music up slightly. */
  tension: number;
}
let bgmMood: BgmMood = { muffled: false, tension: 0 };
const moodCutoff = () => (bgmMood.muffled ? 750 : 20000);
const moodRate = () => 1 + bgmMood.tension * 0.06;
let buffer: AudioBuffer | null = null;
let loadingPromise: Promise<AudioBuffer | null> | null = null;
let source: AudioBufferSourceNode | null = null;
let isPlaying = false;
let shouldBePlaying = false;

let loopStartSec = 14.0;
let loopEndSec = 0;

function loadStoredVolume(): number {
  const raw = localStorage.getItem(VOL_KEY);
  if (raw === null) return DEFAULT_VOLUME;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : DEFAULT_VOLUME;
}

let bgmVolume = loadStoredVolume();
let bgmMuted = localStorage.getItem(MUTE_KEY) === '1';

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    gainNode = ctx.createGain();
    gainNode.gain.value = bgmMuted ? 0 : bgmVolume;
    toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = moodCutoff();
    gainNode.connect(toneFilter).connect(ctx.destination);
  }
  return ctx;
}

/**
 * Analyzes the decoded AudioBuffer to:
 * 1) Trim trailing silence so the loop has no dead gap.
 * 2) Detect where the opening intro ends and the main energetic loop body begins.
 */
function analyzeLoopPoints(buf: AudioBuffer): { start: number; end: number } {
  const data = buf.getChannelData(0);
  const sr = buf.sampleRate;
  const totalSec = buf.duration;

  // 1. Find trailing non-silent end (scan backwards in 50ms windows)
  const win = Math.max(1, Math.floor(sr * 0.05));
  let endSample = data.length;
  for (let i = data.length - win; i > sr * 20; i -= win) {
    let sum = 0;
    for (let j = 0; j < win; j += 8) {
      const v = data[i + j];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / (win / 8));
    if (rms > 0.015) {
      endSample = Math.min(data.length, i + win);
      break;
    }
  }
  const end = Math.max(20, Math.min(totalSec, endSample / sr));

  // 2. Measure average body energy (from 25% to 75% of track)
  const bodyStart = Math.floor(data.length * 0.25);
  const bodyEnd = Math.floor(data.length * 0.75);
  let bodySum = 0;
  let bodyCnt = 0;
  for (let i = bodyStart; i < bodyEnd; i += 64) {
    const v = data[i];
    bodySum += v * v;
    bodyCnt += 1;
  }
  const bodyRms = Math.sqrt(bodySum / Math.max(1, bodyCnt));

  // Scan 0.5s windows from 8s to 32s to find where the main body kicks in (after opening intro)
  const stepWin = Math.floor(sr * 0.5);
  const minIntroSec = 10;
  const maxIntroSec = Math.min(32, end * 0.35);
  let detectedStart = Math.min(16, end * 0.12);

  for (let sec = minIntroSec; sec <= maxIntroSec; sec += 0.5) {
    const startIdx = Math.floor(sec * sr);
    let s = 0;
    let c = 0;
    for (let j = 0; j < stepWin && startIdx + j < data.length; j += 16) {
      const v = data[startIdx + j];
      s += v * v;
      c += 1;
    }
    const rms = Math.sqrt(s / Math.max(1, c));
    if (rms >= bodyRms * 0.78) {
      detectedStart = sec;
      break;
    }
  }

  return { start: detectedStart, end };
}

async function ensureBufferLoaded(): Promise<AudioBuffer | null> {
  if (buffer) return buffer;
  if (loadingPromise) return loadingPromise;
  const ac = getAudioContext();
  if (!ac) return null;

  loadingPromise = fetch(BGM_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((arr) => (arr ? ac.decodeAudioData(arr) : null))
    .then((decoded) => {
      if (decoded) {
        buffer = decoded;
        const pts = analyzeLoopPoints(decoded);
        loopStartSec = pts.start;
        loopEndSec = pts.end;
      }
      return buffer;
    })
    .catch(() => null);

  return loadingPromise;
}

function startSourceNow(): void {
  const ac = getAudioContext();
  if (!ac || !gainNode || !buffer || isPlaying) return;

  if (ac.state === 'suspended') {
    ac.resume().catch(() => {});
  }

  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = loopStartSec;
  src.loopEnd = loopEndSec > loopStartSec + 5 ? loopEndSec : buffer.duration;
  src.playbackRate.value = moodRate();
  src.connect(gainNode);

  // Smooth 0.7s fade-in from 0 to target volume
  const now = ac.currentTime;
  const target = bgmMuted ? 0 : bgmVolume;
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(target, now + 0.7);

  // Start at 0s so the opening intro plays once, then seamlessly loops [loopStartSec .. loopEndSec] forever
  src.start(0, 0);
  source = src;
  isPlaying = true;
}

/** Safe to call on every render: it only acts when the mood changes. */
export function setBgmMood(next: BgmMood): void {
  if (next.muffled === bgmMood.muffled && next.tension === bgmMood.tension) return;
  bgmMood = next;
  if (!ctx) return;
  const now = ctx.currentTime;
  toneFilter?.frequency.cancelScheduledValues(now);
  toneFilter?.frequency.setTargetAtTime(moodCutoff(), now, 0.5);
  source?.playbackRate.setTargetAtTime(moodRate(), now, 1.2);
}

/** Shared with the soundscape so the game uses one audio context for music and ambience. */
export function getBgmContext(): AudioContext | null {
  return getAudioContext();
}

/** Runs the callback whenever the music volume or mute changes. */
export function onBgmLevelChange(cb: () => void): void {
  levelListeners.push(cb);
}

export function startBattleBgm(): void {
  shouldBePlaying = true;
  if (isPlaying) {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  ensureBufferLoaded().then((buf) => {
    if (buf && shouldBePlaying && !isPlaying) {
      startSourceNow();
    }
  });
}

export function stopBattleBgm(): void {
  shouldBePlaying = false;
  if (!isPlaying || !source || !ctx || !gainNode) return;
  const srcToStop = source;
  source = null;
  isPlaying = false;

  const now = ctx.currentTime;
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setValueAtTime(gainNode.gain.value, now);
  gainNode.gain.linearRampToValueAtTime(0.0001, now + 0.4);
  window.setTimeout(() => {
    try {
      srcToStop.stop();
      srcToStop.disconnect();
    } catch {
      // already stopped
    }
  }, 450);
}

export function getBgmVolume(): number {
  return bgmVolume;
}

export function isBgmMuted(): boolean {
  return bgmMuted;
}

export function setBgmVolume(vol: number): void {
  bgmVolume = Math.max(0, Math.min(1, vol));
  if (bgmVolume > 0 && bgmMuted) {
    bgmMuted = false;
    localStorage.setItem(MUTE_KEY, '0');
  }
  localStorage.setItem(VOL_KEY, String(bgmVolume));
  applyCurrentGain();
}

export function adjustBgmVolume(delta: number): void {
  setBgmVolume(Math.round((bgmVolume + delta) * 20) / 20); // 5% steps
}

export function toggleBgmMute(): boolean {
  bgmMuted = !bgmMuted;
  localStorage.setItem(MUTE_KEY, bgmMuted ? '1' : '0');
  applyCurrentGain();
  return !bgmMuted;
}

function applyCurrentGain(): void {
  levelListeners.forEach((cb) => cb());
  if (!ctx || !gainNode) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setTargetAtTime(bgmMuted ? 0 : bgmVolume, now, 0.04);
}

// Unlock AudioContext on first user gesture if BGM was requested before interaction
if (typeof window !== 'undefined') {
  const unlock = () => {
    if (shouldBePlaying && ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}
