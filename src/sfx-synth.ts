// The sound builder and the first approved set: modern digital card game. sfx-set.ts picks what the game plays.
// Built after measuring the owner's references (Pokemon stat raise, Yu-Gi-Oh Master Duel). What they share:
//   1. a bright edge in the first 50 ms, a synth voice in the middle and a deep sub underneath, all at once
//   2. pitch movement carries the meaning (rising = gain, falling = loss)
//   3. thick but short: most actions end within 0.5 to 1.3 s, with a tight room and no long echo
// Everything in SOUNDS is approved by the owner: do not change it.
// Every sound uses the same synth, the same sub, the same sparks and the key of D, so they belong together.

export interface SoundTake {
  left: Float32Array;
  right: Float32Array;
  rate: number;
}

type Curve = [at: number, value: number][];

/** Small repeatable random generator, so each variation always sounds the same. */
function makeRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Value of a curve at time t; joined evenly by ear when both ends are above zero. */
function curveAt(c: Curve, t: number): number {
  if (t <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    const [t1, v1] = c[i];
    if (t <= t1) {
      const [t0, v0] = c[i - 1];
      const x = (t - t0) / (t1 - t0);
      return v0 > 0 && v1 > 0 ? v0 * Math.pow(v1 / v0, x) : v0 + (v1 - v0) * x;
    }
  }
  return c[c.length - 1][1];
}

/** How a whole set of sounds is coloured. Without one, sounds come out exactly as first approved. */
export interface Palette {
  /** Semitones above D that a note may use; others move to the nearest. */
  scale?: number[];
  /** Lift above 1.4 kHz. */
  presence: number;
  /** Level of the room. */
  room: number;
  /** Added to every sound, in dB. */
  level: number;
  /** Replaces the metallic spark ratios. */
  ratio?: number;
}
let palette: Palette | null = null;

function snapToScale(k: number, scale: number[]): number {
  let best = k;
  let gap = 99;
  for (let o = Math.floor(k / 12) - 1; o <= Math.floor(k / 12) + 1; o++) {
    for (const d of scale) {
      const c = o * 12 + d;
      if (Math.abs(c - k) < gap) {
        gap = Math.abs(c - k);
        best = c;
      }
    }
  }
  return best;
}

/** Semitones above D4. */
export const n = (semitones: number) => 293.66 * Math.pow(2, (palette?.scale ? snapToScale(semitones, palette.scale) : semitones) / 12);
const TAU = 2 * Math.PI;
/** Balance measured against the references: how loud the sub is, and how much the range above 1.4 kHz is lifted. */
const SUB = 0.5;
const PRESENCE = 1.5;

export class Sound {
  readonly left: Float32Array;
  readonly right: Float32Array;

  constructor(seconds: number, readonly rate: number, readonly rnd: () => number) {
    this.left = new Float32Array(Math.ceil(seconds * rate));
    this.right = new Float32Array(this.left.length);
  }

  /** The house synth: detuned saws spread left to right, through a filter that opens and closes. */
  saw(at: number, notes: number[], loud: Curve, cutoff: Curve, o: { bend?: Curve; detune?: number; voices?: number; q?: number } = {}): this {
    const dur = loud[loud.length - 1][0];
    const start = Math.floor(at * this.rate);
    const count = Math.min(Math.floor(dur * this.rate), this.left.length - start);
    const per = o.voices ?? 4;
    const voices = notes.flatMap((f) =>
      Array.from({ length: per }, (_, i) => {
        const x = per === 1 ? 0 : (i / (per - 1)) * 2 - 1;
        const angle = ((x * 0.8 + 1) * Math.PI) / 4;
        return { f: f * Math.pow(2, (x * (o.detune ?? 11)) / 1200), p: this.rnd(), l: Math.cos(angle), r: Math.sin(angle) };
      })
    );
    const norm = 0.9 / Math.sqrt(voices.length);
    const damp = 1 / (o.q ?? 0.9);
    const state = [0, 0, 0, 0];
    let g = 0;
    let bend = 1;
    let amp = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.rate;
      if ((i & 15) === 0) {
        g = Math.tan((Math.PI * Math.min(curveAt(cutoff, t), this.rate * 0.42)) / this.rate);
        if (o.bend) bend = curveAt(o.bend, t);
      }
      amp += (curveAt(loud, t) - amp) * 0.02;
      let l = 0;
      let r = 0;
      for (const v of voices) {
        const d = (v.f * bend) / this.rate;
        v.p += d;
        if (v.p >= 1) v.p -= 1;
        let s = 2 * v.p - 1;
        // Rounded at the jump, so high notes do not buzz
        if (v.p < d) s -= ((x) => x + x - x * x - 1)(v.p / d);
        else if (v.p > 1 - d) s -= ((x) => x * x + x + x + 1)((v.p - 1) / d);
        l += s * v.l;
        r += s * v.r;
      }
      for (let c = 0; c < 2; c++) {
        const x = c ? r : l;
        const high = (x - (damp + g) * state[c * 2 + 1] - state[c * 2]) / (1 + g * (g + damp));
        const b = g * high + state[c * 2 + 1];
        state[c * 2 + 1] = g * high + b;
        const low = g * b + state[c * 2];
        state[c * 2] = g * b + low;
        (c ? this.right : this.left)[start + i] += low * amp * norm;
      }
    }
    return this;
  }

  /** Deep body: pitch falls fast and settles in the chest. */
  sub(at: number, high: number, low: number, decay: number, amp: number, drive = 2): this {
    const start = Math.floor(at * this.rate);
    const count = Math.min(Math.floor(decay * 6 * this.rate), this.left.length - start);
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.rate;
      phase += (low + (high - low) * Math.exp(-t * 32)) / this.rate;
      const v = Math.tanh(Math.sin(TAU * phase) * drive * Math.min(1, t * 900) * Math.exp(-t / decay)) * amp * SUB;
      this.left[start + i] += v;
      this.right[start + i] += v;
    }
    return this;
  }

  /** Air, crackle and impact dust, different in each ear so it feels wide. */
  noise(at: number, kind: 'band' | 'high' | 'low', freq: Curve, loud: Curve, q = 0.9): this {
    const dur = loud[loud.length - 1][0];
    const start = Math.floor(at * this.rate);
    const count = Math.min(Math.floor(dur * this.rate), this.left.length - start);
    const damp = 1 / q;
    for (const ch of [this.left, this.right]) {
      let low = 0;
      let band = 0;
      let g = 0;
      for (let i = 0; i < count; i++) {
        const t = i / this.rate;
        if ((i & 15) === 0) g = Math.tan((Math.PI * Math.min(curveAt(freq, t), this.rate * 0.42)) / this.rate);
        const x = this.rnd() * 2 - 1;
        const high = (x - (damp + g) * band - low) / (1 + g * (g + damp));
        const b = g * high + band;
        band = g * high + b;
        const l = g * b + low;
        low = g * b + l;
        ch[start + i] += (kind === 'band' ? b * damp : kind === 'high' ? high : l) * curveAt(loud, t);
      }
    }
    return this;
  }

  /** The bright edge on the front of a sound. */
  snap(at: number, amp: number, freq = 4200, dur = 0.045): this {
    return this.noise(at, 'high', [[0, freq], [dur, freq * 1.5]], [[0, amp], [dur * 0.25, amp * 0.45], [dur, 0]]);
  }

  /** Digital glass spark (two-operator FM). A ratio that is not whole sounds metallic. */
  spark(at: number, freq: number, decay: number, amp: number, o: { pan?: number; ratio?: number; bite?: number } = {}): this {
    const start = Math.floor(at * this.rate);
    const count = Math.min(Math.floor(decay * 7 * this.rate), this.left.length - start);
    const angle = (((o.pan ?? 0) + 1) * Math.PI) / 4;
    const l = Math.cos(angle) * 1.2;
    const r = Math.sin(angle) * 1.2;
    const ratio = palette?.ratio ?? o.ratio ?? 2;
    const bite = o.bite ?? 1.6;
    for (let i = 0; i < count; i++) {
      const t = i / this.rate;
      const v = amp * Math.min(1, t * 700) * Math.exp(-t / decay) * Math.sin(TAU * freq * t + bite * Math.exp(-t / (decay * 0.5)) * Math.sin(TAU * freq * ratio * t));
      this.left[start + i] += v * l;
      this.right[start + i] += v * r;
    }
    return this;
  }

  /** Quick run of synth notes; each is a short pluck. Brightness goes from `from` to `to`. */
  run(at: number, notes: number[], step: number, amp: number, from: number, to: number, hold = 1.7): this {
    notes.forEach((k, i) => {
      const x = notes.length > 1 ? i / (notes.length - 1) : 1;
      const open = from * Math.pow(to / from, x);
      const len = step * hold;
      this.saw(at + i * step, [n(k)], [[0, amp], [len * 0.45, amp * 0.6], [len, 0]], [[0, open], [len, open * 0.45]], { voices: 3, detune: 8 });
    });
    return this;
  }

  /** Same tight room, glue and loudness for every sound. */
  finish(level: number): SoundTake {
    const len = this.left.length;
    const scale = this.rate / 44100;
    const room = palette?.room ?? 0.07;
    const presence = palette?.presence ?? PRESENCE;
    const dry = [Float32Array.from(this.left), Float32Array.from(this.right)];
    [this.left, this.right].forEach((out, side) => {
      for (const [size, gain] of [[613, 0.5], [887, 0.46], [1151, 0.42], [1429, 0.38]]) {
        const buf = new Float32Array(Math.round((size + side * 37) * scale));
        let p = 0;
        let soft = 0;
        for (let i = 0; i < len; i++) {
          const y = buf[p];
          soft += (y - soft) * 0.55;
          buf[p] = (dry[side][i] * 0.7 + dry[1 - side][i] * 0.3) + soft * gain;
          if (++p === buf.length) p = 0;
          out[i] += y * room;
        }
      }
    });
    const hp = Math.exp((-TAU * 30) / this.rate);
    const split = 1 - Math.exp((-TAU * 1400) / this.rate);
    for (const ch of [this.left, this.right]) {
      let last = 0;
      let y = 0;
      let dull = 0;
      for (let i = 0; i < len; i++) {
        y = hp * (y + ch[i] - last);
        last = ch[i];
        dull += (y - dull) * split;
        ch[i] = y + (y - dull) * presence;
      }
    }
    // Loudest 60 ms decides the level, so short and long sounds can be balanced by ear
    const win = Math.floor(0.06 * this.rate);
    let sum = 0;
    let loudest = 1e-9;
    for (let i = 0; i < len; i++) {
      sum += this.left[i] ** 2 + this.right[i] ** 2;
      if (i >= win) sum -= this.left[i - win] ** 2 + this.right[i - win] ** 2;
      loudest = Math.max(loudest, sum / win / 2);
    }
    const gain = Math.pow(10, (level + (palette?.level ?? 0)) / 20) / Math.sqrt(loudest);
    const fade = Math.floor(0.06 * this.rate);
    for (const ch of [this.left, this.right]) for (let i = 0; i < len; i++) ch[i] = 0.96 * Math.tanh(ch[i] * gain * 1.05) * Math.min(1, (len - i) / fade);
    return { left: this.left, right: this.right, rate: this.rate };
  }
}

/** Body of every blow; size 0 to 1. */
function blow(s: Sound, at: number, size: number): void {
  s.snap(at, 1, 3200 - size * 900, 0.04 + size * 0.04);
  s.sub(at, 230, 58 - size * 10, 0.07 + size * 0.15, 1.05, 2 + size * 1.5);
  s.noise(at, 'band', [[0, 3000], [0.12 + size * 0.24, 700]], [[0, 1.5], [0.04, 0.9], [0.17 + size * 0.28, 0]], 0.8);
  s.saw(at, [n(-12)], [[0, 0.9], [0.07 + size * 0.1, 0.55], [0.18 + size * 0.34, 0]], [[0, 8000], [0.18 + size * 0.3, 700]], { bend: [[0, 4], [0.05 + size * 0.06, 1], [0.5, 0.5]], detune: 22 });
}

export interface SoundRecipe {
  /** Short Thai name. */
  name: string;
  /** Every moment in the game that would use it. */
  when: string;
  group: 'card' | 'stat' | 'battle' | 'special';
  seconds: number;
  /** Loudness of the loudest moment in dB. */
  level: number;
  make: (s: Sound) => void;
}

export const recipe = (group: SoundRecipe['group'], name: string, when: string, seconds: number, level: number, make: (s: Sound) => void): SoundRecipe => ({ group, name, when, seconds, level, make });

export const SOUNDS = {
  tap: recipe('card', 'กดปุ่ม', 'กดปุ่มในเมนู', 0.25, -25, (s) => {
    s.snap(0, 0.5, 6000, 0.015).spark(0, n(31), 0.018, 0.5).spark(0.035, n(36), 0.03, 0.45).sub(0, 200, 130, 0.016, 0.35);
  }),
  draw: recipe('card', 'จั่วการ์ด', 'จั่วการ์ดเข้ามือ', 0.45, -21, (s) => {
    s.noise(0, 'band', [[0, 1000], [0.15, 5600]], [[0, 0], [0.11, 0.9], [0.16, 0]], 1.3);
    s.snap(0.15, 0.7, 4500, 0.03).sub(0.15, 190, 95, 0.03, 0.5).spark(0.15, n(24), 0.05, 0.3).spark(0.18, n(31), 0.05, 0.2);
  }),
  discard: recipe('card', 'ทิ้งการ์ด', 'ทิ้งการ์ดลงสุสาน และ Exile', 0.6, -20, (s) => {
    s.noise(0, 'band', [[0, 5200], [0.28, 480]], [[0, 0.5], [0.06, 0.8], [0.3, 0]], 1.2);
    s.saw(0, [n(0)], [[0, 0.4], [0.2, 0.3], [0.32, 0]], [[0, 3600], [0.3, 320]], { bend: [[0, 1], [0.3, 0.5]] });
    s.sub(0.2, 120, 52, 0.06, 0.8);
  }),
  place: recipe('card', 'ลงยูนิต', 'ยูนิตลงสนาม', 0.9, -14, (s) => {
    s.snap(0, 0.9, 3600, 0.05).sub(0, 210, 50, 0.12, 1.1, 2.4);
    s.noise(0, 'low', [[0, 5200], [0.25, 260]], [[0, 0.8], [0.06, 0.4], [0.28, 0]]);
    s.saw(0.01, [n(-12), n(-5), n(0)], [[0, 0.75], [0.12, 0.5], [0.5, 0]], [[0, 5200], [0.4, 320]], { q: 1.3 });
    s.spark(0.07, n(19), 0.09, 0.2, { pan: -0.5 }).spark(0.12, n(24), 0.11, 0.2, { pan: 0.5 });
  }),
  turn: recipe('card', 'เริ่มเทิร์น', 'ดังครั้งเดียวตอนเริ่มเทิร์น เฟสอื่นเงียบ', 0.8, -20, (s) => {
    s.noise(0, 'band', [[0, 700], [0.12, 4200], [0.35, 900]], [[0, 0], [0.11, 0.8], [0.38, 0]], 1.1);
    s.sub(0.1, 140, 62, 0.09, 0.8).saw(0.1, [n(-5), n(2)], [[0, 0.55], [0.1, 0.35], [0.45, 0]], [[0, 3800], [0.4, 350]]);
    s.spark(0.1, n(26), 0.1, 0.18);
  }),
  soul: recipe('card', 'ได้ Soul', 'แสง Soul ไหลเข้าพูล', 0.7, -20, (s) => {
    s.noise(0, 'band', [[0, 2200], [0.2, 8000]], [[0, 0], [0.14, 0.4], [0.24, 0]], 1.6);
    [12, 19, 24, 31].forEach((k, i) => s.spark(i * 0.05, n(k), 0.07 + i * 0.015, 0.5, { pan: i % 2 ? 0.5 : -0.5, bite: 2 }));
    s.saw(0, [n(0)], [[0, 0], [0.12, 0.3], [0.32, 0]], [[0, 600], [0.2, 4200], [0.32, 900]], { bend: [[0, 0.75], [0.15, 1]] }).sub(0.15, 150, 74, 0.05, 0.5);
  }),
  soulbreak: recipe('card', 'Soulbreak (SB)', 'ดึง Soul จากการ์ดดาเมจ', 1.1, -15, (s) => {
    s.snap(0, 1, 3000, 0.06).sub(0, 220, 52, 0.1, 1);
    for (let i = 0; i < 8; i++) s.spark(0.01 + i * 0.022, n(26 + s.rnd() * 14), 0.035, 0.28, { pan: s.rnd() * 1.6 - 0.8, ratio: 2.76 });
    s.run(0.14, [0, 5, 7, 12, 17, 19, 24], 0.045, 0.6, 1800, 7500);
    s.noise(0.12, 'band', [[0, 800], [0.35, 7000]], [[0, 0], [0.32, 0.6], [0.4, 0]], 1.4);
    s.sub(0.46, 170, 64, 0.08, 0.7).spark(0.46, n(31), 0.12, 0.35);
  }),

  power_up: recipe('stat', 'เพิ่มพลัง', 'ตัวเลขพลังเพิ่มขึ้น', 1.1, -15, (s) => {
    // Two interlocking lines that keep climbing, over a rising engine
    s.run(0, [0, 19, 3, 22, 5, 24, 7, 27, 10, 29, 12, 31], 0.048, 0.8, 4500, 10000);
    s.saw(0, [n(-12), n(-5)], [[0, 0.2], [0.5, 0.6], [0.62, 0.5], [0.85, 0]], [[0, 400], [0.56, 4200], [0.85, 500]], { bend: [[0, 0.75], [0.56, 1.5]] });
    s.noise(0, 'band', [[0, 500], [0.56, 6500]], [[0, 0], [0.52, 0.55], [0.6, 0]], 1.5);
    s.snap(0.575, 0.6, 5000, 0.05).sub(0.575, 190, 73, 0.09, 0.85).spark(0.575, n(31), 0.13, 0.35, { pan: 0.3 }).spark(0.6, n(36), 0.1, 0.22, { pan: -0.4 });
  }),
  hp_up: recipe('stat', 'เพิ่ม/ฟื้นเลือด', 'ตัวเลขเลือดเพิ่มขึ้น', 1.2, -17, (s) => {
    // Same climb as power, in major and with glass instead of saws
    [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => s.spark(i * 0.07, n(k + 12), 0.14, 0.42, { pan: i % 2 ? 0.45 : -0.45, bite: 0.9 }));
    s.saw(0, [n(0), n(4), n(7)], [[0, 0], [0.35, 0.5], [0.55, 0.4], [1, 0]], [[0, 500], [0.45, 3000], [1, 500]]);
    s.noise(0.05, 'band', [[0, 2500], [0.5, 8500]], [[0, 0], [0.4, 0.22], [0.75, 0]], 1.2).sub(0.42, 150, 73, 0.09, 0.5);
  }),

  heavy: recipe('battle', 'โจมตีโดนหนัก', 'การโจมตีพลังสูงหรือ BP สูง', 1.2, -9, (s) => {
    blow(s, 0, 0.8);
    s.sub(0.07, 120, 46, 0.16, 0.6).noise(0.05, 'low', [[0, 2600], [0.6, 140]], [[0, 0.7], [0.15, 0.5], [0.7, 0]]);
  }),
  crack: recipe('battle', 'ยูนิตถูกทำลาย', 'การ์ดแตก', 1.1, -12, (s) => {
    blow(s, 0, 0.35);
    for (let i = 0; i < 18; i++) {
      const x = s.rnd() ** 1.6;
      s.spark(0.015 + x * 0.42, n(24 + s.rnd() * 19), 0.03 + s.rnd() * 0.03, 0.34 * (1 - x * 0.7), { pan: s.rnd() * 1.8 - 0.9, ratio: 2.76, bite: 2.4 });
    }
    s.saw(0.06, [n(0), n(1)], [[0, 0.4], [0.3, 0.3], [0.7, 0]], [[0, 3200], [0.65, 250]], { bend: [[0, 1], [0.65, 0.4]] });
  }),
  check: recipe('battle', 'ดาเมจเช็ค', 'พลิกการ์ดดาเมจหนึ่งใบ', 0.95, -14, (s) => {
    s.noise(0, 'band', [[0, 1600], [0.1, 6200]], [[0, 0], [0.08, 0.7], [0.11, 0]], 1.2);
    s.snap(0.11, 0.8, 4000, 0.04).sub(0.11, 170, 52, 0.12, 1.05, 2.4);
    s.saw(0.11, [n(-24), n(-12), n(-9)], [[0, 0.7], [0.15, 0.5], [0.6, 0]], [[0, 3800], [0.5, 220]], { q: 1.4, detune: 18 });
    s.spark(0.11, n(13), 0.1, 0.25, { ratio: 1.41 });
  }),
  finisher: recipe('battle', 'ตีปิดเกม', 'การโจมตีสุดท้ายที่ชนะ', 2.2, -8, (s) => {
    s.noise(0, 'band', [[0, 900], [0.2, 8000]], [[0, 0], [0.17, 0.7], [0.19, 0]], 1.2);
    blow(s, 0.21, 1);
    s.saw(0.21, [n(-24), n(-12), n(-5)], [[0, 0.8], [0.5, 0.5], [1.6, 0]], [[0, 7000], [1.4, 160]], { bend: [[0, 1], [0.3, 1], [1.6, 0.4]], detune: 24 });
    s.sub(0.36, 110, 42, 0.32, 0.8).noise(0.24, 'low', [[0, 4200], [1.4, 110]], [[0, 0.8], [0.3, 0.5], [1.5, 0]]);
  }),

  spell: recipe('special', 'ร่ายเวท', 'การ์ดเวทบินมากลางจอแล้ววงเวทบาน', 1.5, -14, (s) => {
    s.run(0, [0, 7, 12, 14, 19, 24, 26, 31], 0.047, 0.38, 900, 5200);
    s.noise(0, 'band', [[0, 500], [0.38, 6800]], [[0, 0], [0.36, 0.6], [0.4, 0]], 1.5);
    s.snap(0.39, 0.8, 4200, 0.06).sub(0.39, 200, 55, 0.14, 0.9);
    s.saw(0.39, [n(0), n(7), n(12), n(14)], [[0, 0.9], [0.2, 0.6], [0.85, 0]], [[0, 8500], [0.7, 450]], { q: 1.2, detune: 14 });
    [24, 31, 26, 36].forEach((k, i) => s.spark(0.43 + i * 0.07, n(k), 0.1, 0.22, { pan: i % 2 ? 0.7 : -0.7 }));
  }),
  quick: recipe('special', 'เวท Quick', 'ใช้เวท Quick แทรก', 0.8, -13, (s) => {
    s.snap(0, 1, 5000, 0.06).sub(0.02, 240, 62, 0.07, 0.9);
    s.saw(0, [n(12), n(19)], [[0, 0.9], [0.08, 0.5], [0.3, 0]], [[0, 9500], [0.25, 600]], { bend: [[0, 3], [0.07, 1]], detune: 16 });
    s.spark(0.09, n(31), 0.07, 0.35, { pan: -0.5 }).spark(0.13, n(36), 0.09, 0.3, { pan: 0.5 });
  }),
  excard: recipe('special', 'แปลงร่าง Excard', 'ฉากแปลงร่าง (ระเบิดที่ 0.42 วินาที)', 2.6, -8, (s) => {
    s.saw(0, [n(-12), n(-5)], [[0, 0.1], [0.38, 0.9], [0.4, 0]], [[0, 300], [0.4, 7500]], { bend: [[0, 0.5], [0.4, 2]], detune: 20 });
    s.noise(0, 'band', [[0, 400], [0.4, 8500]], [[0, 0], [0.37, 0.9], [0.4, 0]], 1.2);
    blow(s, 0.42, 1);
    s.sub(0.42, 180, 36.7 * 1.2, 0.4, 0.8, 3);
    s.saw(0.43, [n(-24), n(-12), n(-5), n(0), n(3), n(7)], [[0, 1.1], [0.5, 0.8], [1.9, 0]], [[0, 9000], [0.5, 3200], [1.8, 300]], { q: 1.1, detune: 17 });
    s.run(0.5, [12, 15, 19, 24, 27, 31], 0.075, 0.4, 5000, 9000, 2.2);
    s.noise(0.45, 'low', [[0, 5000], [1, 160]], [[0, 0.7], [0.25, 0.4], [1.1, 0]]);
  }),
  defeat: recipe('special', 'แพ้', 'ป้าย DEFEAT', 2.8, -14, (s) => {
    const fall = (at: number, notes: number[], len: number) => {
      s.sub(at, 130, n(notes[0] - 12), 0.22, 0.9);
      s.saw(at, notes.map(n), [[0, 0.85], [len * 0.4, 0.6], [len, 0]], [[0, 2600], [len, 220]], { detune: 20 });
    };
    s.snap(0, 0.5, 3000, 0.05);
    fall(0, [0 - 12, 0, 3, 7], 0.55);
    fall(0.5, [-16, -4, 0, 3], 0.55);
    fall(1, [-17, -5, -1, 2], 1.6);
    s.spark(1, n(14), 0.3, 0.16);
  }),

  stat_down: recipe('stat', 'พลัง/เลือดลด', 'ตัวเลขลดลงจากเอฟเฟค', 0.9, -16, (s) => {
    s.snap(0, 0.4, 4500, 0.03);
    s.saw(0, [n(12), n(19)], [[0, 0.8], [0.45, 0.6], [0.75, 0]], [[0, 6500], [0.7, 500]], { bend: [[0, 1], [0.12, 0.94], [0.7, 0.3]], detune: 12, q: 1.6 });
    s.noise(0, 'band', [[0, 6000], [0.6, 600]], [[0, 0.3], [0.3, 0.25], [0.65, 0]], 1.4);
  }),
  swing: recipe('battle', 'พุ่งโจมตี', 'ยูนิตพุ่งเข้าหาเป้า (ปะทะที่ 0.4 วินาที)', 0.55, -17, (s) => {
    s.saw(0.14, [n(0), n(7)], [[0, 0], [0.18, 0.7], [0.26, 0]], [[0, 900], [0.25, 9000]], { bend: [[0, 0.5], [0.25, 2]], detune: 10, q: 1.5 });
    s.noise(0.12, 'band', [[0, 1200], [0.27, 7500]], [[0, 0], [0.24, 0.9], [0.29, 0]], 1.4);
  }),
  block: recipe('battle', 'รับแทน', 'ยูนิตเข้ารับการโจมตีแทน', 0.8, -13, (s) => {
    blow(s, 0, 0.1);
    s.run(0.05, [12, 19, 24, 31], 0.04, 0.7, 6000, 10000, 2.2);
    s.spark(0.17, n(36), 0.12, 0.4).noise(0.04, 'band', [[0, 1500], [0.2, 8000]], [[0, 0], [0.14, 0.5], [0.22, 0]], 1.4);
  }),
  phenomenon: recipe('special', 'Phenomenon', 'เปิดเจอ Phenomenon ทุกสี', 1.8, -13, (s) => {
    s.snap(0, 0.6, 3500, 0.06).sub(0, 160, 46, 0.22, 1);
    s.saw(0, [n(-12), n(-5), n(1), n(8)], [[0, 0.5], [0.25, 0.9], [0.6, 0.6], [1.3, 0]], [[0, 700], [0.28, 6500], [1.2, 350]], { q: 1.7, detune: 24 });
    [32, 25, 37, 30, 42].forEach((k, i) => s.spark(0.16 + i * 0.075, n(k), 0.12, 0.3, { pan: i % 2 ? 0.8 : -0.8, ratio: 1.41, bite: 1.2 }));
  }),
  victory: recipe('special', 'ชนะ', 'ป้าย VICTORY', 2.4, -11, (s) => {
    blow(s, 0, 0.7);
    s.saw(0, [-24, -12, 0, 7, 14, 16].map(n), [[0, 1.1], [0.5, 0.8], [1.8, 0]], [[0, 10000], [0.6, 3800], [1.7, 450]], { detune: 15 });
    [43, 40, 36, 31, 40, 36, 28, 24].forEach((k, i) => s.spark(0.12 + i * 0.085, n(k), 0.15, 0.32, { pan: i % 2 ? 0.7 : -0.7, bite: 1.1 }));
  }),
  hit: recipe('battle', 'โจมตีโดน', 'การโจมตีธรรมดาถึงเป้า', 0.7, -12.5, (s) => {
    blow(s, 0, 0.2);
    for (let i = 0; i < 7; i++) s.spark(0.02 + i * 0.022, n(24 + s.rnd() * 14), 0.03, 0.36 * (1 - i * 0.1), { pan: s.rnd() * 1.6 - 0.8, ratio: 2.76, bite: 2.2 });
    s.noise(0.03, 'high', [[0, 4000], [0.2, 7500]], [[0, 0.5], [0.2, 0]]);
  }),
} satisfies Record<string, SoundRecipe>;

export type SoundId = keyof typeof SOUNDS;

const stab = (s: Sound, at: number, notes: number[], len: number, amp = 0.9, bright = 8000) =>
  s.saw(at, notes.map(n), [[0, amp], [len * 0.4, amp * 0.65], [len, 0]], [[0, bright], [len, 700]], { q: 1.1, detune: 13 });

/** These were approved from a page of options; the option number keeps the random details the owner heard. */
const APPROVED_TAKE: Partial<Record<SoundId, string>> = {
  stat_down: 'stat_down1',
  swing: 'swing2',
  hit: 'hit1',
  block: 'block2',
  phenomenon: 'phenomenon1',
  victory: 'victory2',
};

export function render(r: SoundRecipe, key: string, variation: number, rate: number, colour: Palette | null = null): SoundTake {
  let seed = 17 + variation * 7919;
  for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const s = new Sound(r.seconds, rate, makeRandom(seed));
  palette = colour;
  try {
    r.make(s);
    return s.finish(r.level);
  } finally {
    palette = null;
  }
}

/** Makes one take. Different variations differ slightly, so a repeated action never sounds copied. */
export const renderSound = (id: SoundId, variation = 0, rate = 44100, colour: Palette | null = null): SoundTake => render(SOUNDS[id], APPROVED_TAKE[id] ?? id, variation, rate, colour);
