// Seamless Battle BGM Engine using Web Audio API
// Plays the opening once, then repeats the loop. The file carries a few extra seconds after LOOP_END that
// match the ones after LOOP_START, so the jump back cannot be heard.

const BGM_URL = '/assets/audio/rising-build.aac';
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
  /** 0..1, kept for callers; the music no longer changes speed (it shifted the song's pitch). */
  tension: number;
}
let bgmMood: BgmMood = { muffled: false, tension: 0 };
const moodCutoff = () => (bgmMood.muffled ? 2400 : 20000);
const moodRate = () => 1;
let buffer: AudioBuffer | null = null;
let loadingPromise: Promise<AudioBuffer | null> | null = null;
let source: AudioBufferSourceNode | null = null;
/** The song that is fading out after a stop; cut at once if the music starts again, so two copies never play together. */
let fadingSource: AudioBufferSourceNode | null = null;

function cutSource(src: AudioBufferSourceNode): void {
  try {
    src.stop();
    src.disconnect();
  } catch {
    // already stopped
  }
}
let isPlaying = false;
let shouldBePlaying = false;

// Measured for this file (44.1 kHz samples); change these only together with the file
const LOOP_START = 73.8;
const LOOP_END = LOOP_START + 5767839 / 44100;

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

  if (fadingSource) {
    cutSource(fadingSource);
    fadingSource = null;
  }

  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = LOOP_START;
  src.loopEnd = LOOP_END;
  src.playbackRate.value = moodRate();
  src.connect(gainNode);

  // Smooth 0.7s fade-in from 0 to target volume
  const now = ac.currentTime;
  const target = bgmMuted ? 0 : bgmVolume;
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(target, now + 0.7);

  // Start at 0s so the opening intro plays once, then the loop repeats forever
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
  toneFilter?.frequency.setTargetAtTime(moodCutoff(), now, 1.2);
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
  fadingSource = srcToStop;
  window.setTimeout(() => {
    if (fadingSource !== srcToStop) return;
    cutSource(srcToStop);
    fadingSource = null;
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
