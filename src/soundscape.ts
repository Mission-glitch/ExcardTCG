import type { AmbientMood, AmbientStyle } from './ambience';
import { getBgmContext, getBgmVolume, isBgmMuted, onBgmLevelChange } from './bgm';

// Background sound made in code: a soft pad on the menus, a place sound for each Leader,
// and a heartbeat in Falsion. Follows the music volume and mute button.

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

/** Slow wobble so a steady sound feels alive. */
function wobble(ctx: AudioContext, param: AudioParam, hz: number, depth: number): void {
  const lfo = ctx.createOscillator();
  const amount = ctx.createGain();
  lfo.frequency.value = hz;
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
}

function build(ctx: AudioContext): Soundscape {
  const channel = (to: AudioNode, gain = 0): GainNode => {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(to);
    return g;
  };
  const filtered = (to: AudioNode, type: BiquadFilterType, freq: number, q: number, sway: number, hz: number) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    wobble(ctx, f.frequency, hz, sway);
    return f;
  };
  const drone = (to: AudioNode, freqs: number[], type: OscillatorType, gain: number) => {
    const g = channel(to, gain);
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f;
      osc.connect(g);
      osc.start();
    }
  };

  const master = channel(ctx.destination);
  const noise = makeBuffer(ctx, 4, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });

  const menu = channel(master);
  drone(filtered(menu, 'lowpass', 700, 0.7, 350, 0.06), [110, 110.6, 164.8, 165.3, 246.9, 261.6], 'triangle', 0.11);

  // Illusia: high airy whisper with a glassy fifth
  const illusion = channel(master);
  loop(ctx, noise, filtered(channel(illusion, 0.16), 'bandpass', 1700, 5, 900, 0.11));
  drone(filtered(illusion, 'bandpass', 900, 2, 400, 0.17), [659.3, 661.5, 987.8], 'sine', 0.035);

  // Krov: wind across a camp with a crackling fire
  const battlefield = channel(master);
  loop(ctx, noise, filtered(channel(battlefield, 0.3), 'bandpass', 330, 1.1, 170, 0.08));
  const fire = makeBuffer(ctx, 7, (d, sr) => {
    for (let n = 0; n < 60; n++) {
      const start = Math.floor(Math.random() * (d.length - sr * 0.03));
      const len = Math.floor(sr * (0.002 + Math.random() * 0.012));
      const amp = 0.15 + Math.random() * 0.5;
      for (let i = 0; i < len; i++) d[start + i] += (Math.random() * 2 - 1) * amp * (1 - i / len);
    }
  });
  loop(ctx, fire, channel(battlefield, 0.22));

  // Vera: low drone and a slow cold wind
  const graveyard = channel(master);
  drone(filtered(graveyard, 'lowpass', 260, 1, 110, 0.07), [55, 58.3, 82.4], 'sawtooth', 0.09);
  loop(ctx, noise, filtered(channel(graveyard, 0.2), 'bandpass', 520, 6, 260, 0.05));

  const heart = channel(master);
  const beat = makeBuffer(ctx, 1.1, (d, sr) => {
    for (const [at, amp] of [[0, 1], [0.24, 0.65]]) {
      for (let i = 0; i < sr * 0.2; i++) {
        const t = i / sr;
        d[Math.floor(at * sr) + i] += Math.sin(2 * Math.PI * (48 * t + 1.2 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 20) * amp * Math.min(1, t * 400);
      }
    }
  });

  return { ctx, master, menu, places: { illusion, battlefield, graveyard }, heart, heartSource: loop(ctx, beat, heart) };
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
  ease(scape.menu.gain, mood.inGame ? 0 : 0.4);
  for (const [style, gain] of Object.entries(scape.places)) {
    ease(gain.gain, mood.inGame && mood.bottom.theme.style === style ? 0.55 : 0);
  }
  const tension = mood.bottom.tension;
  ease(scape.heart.gain, tension > 0 ? 0.6 + tension * 0.9 : 0);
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
