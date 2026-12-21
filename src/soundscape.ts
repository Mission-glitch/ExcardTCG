import type { AmbientMood, AmbientStyle } from './ambience';
import { getBgmContext, getBgmVolume, isBgmMuted, onBgmLevelChange } from './bgm';

// Background sound made in code: a soft heartbeat in Falsion, under the battle song. Follows the music volume and mute button.

interface Soundscape {
  ctx: AudioContext;
  master: GainNode;
  menu: GainNode;
  places: Record<Exclude<AmbientStyle, 'neutral'>, GainNode>;
  heart: GainNode;
  heartSource: AudioBufferSourceNode;
}

let scape: Soundscape | null = null;
let mood: AmbientMood | null = null;
let unlocked = false;

function makeBuffer(ctx: AudioContext, seconds: number, fill: (data: Float32Array, sr: number) => void): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  fill(buf.getChannelData(0), ctx.sampleRate);
  return buf;
}

function loop(ctx: AudioContext, buffer: AudioBuffer, to: AudioNode): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.connect(to);
  src.start();
  return src;
}

function build(ctx: AudioContext): Soundscape {
  const channel = (to: AudioNode, gain = 0): GainNode => {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(to);
    return g;
  };
  const master = channel(ctx.destination);

  // The menu pad and the Leader place sounds were removed: their fixed notes clashed with the battle song.
  const menu = channel(master);
  const places = { illusion: channel(master), battlefield: channel(master), graveyard: channel(master) };

  const heart = channel(master);
  const beat = makeBuffer(ctx, 1.1, (d, sr) => {
    for (const [at, amp] of [[0, 1], [0.24, 0.65]]) {
      for (let i = 0; i < sr * 0.2; i++) {
        const t = i / sr;
        d[Math.floor(at * sr) + i] += Math.sin(2 * Math.PI * (48 * t + 1.2 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 20) * amp * Math.min(1, t * 400);
      }
    }
  });

  return { ctx, master, menu, places, heart, heartSource: loop(ctx, beat, heart) };
}

function applyMood(): void {
  if (!unlocked || !mood) return;
  if (!scape) {
    const ctx = getBgmContext();
    if (!ctx) return;
    scape = build(ctx);
  }
  const { ctx } = scape;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const ease = (p: AudioParam, v: number, seconds = 0.9) => {
    p.cancelScheduledValues(ctx.currentTime);
    p.setTargetAtTime(v, ctx.currentTime, seconds);
  };
  ease(scape.master.gain, isBgmMuted() ? 0 : getBgmVolume() * 1.6, 0.05);
  ease(scape.menu.gain, 0);
  for (const gain of Object.values(scape.places)) {
    ease(gain.gain, 0);
  }
  const tension = mood.bottom.tension;
  // Kept soft so it sits under the song instead of over it
  ease(scape.heart.gain, tension > 0 ? 0.18 + tension * 0.27 : 0);
  ease(scape.heartSource.playbackRate, 0.85 + tension * 0.45);
}

/** Safe to call on every render: it only acts when the mood really changes. */
export function setSoundscapeMood(next: AmbientMood): void {
  const same =
    mood !== null &&
    mood.inGame === next.inGame &&
    mood.bottom.theme.style === next.bottom.theme.style &&
    mood.bottom.tension === next.bottom.tension;
  mood = next;
  if (!same) applyMood();
}

onBgmLevelChange(applyMood);

// Browsers only allow sound after the first click or key press
if (typeof window !== 'undefined') {
  const unlock = () => {
    unlocked = true;
    applyMood();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}
