// Third sound set: few, short, dry, and all made of the same three things, so they belong together.
//   thud = the wooden table, air = a card moving, note = one soft wooden bar (always notes of the same D scale)
// Rule: at most three layers per sound, and no echo tail. NOT USED BY THE GAME YET: waiting for the owner's approval.

export interface SoundTake {
  left: Float32Array;
  right: Float32Array;
  rate: number;
}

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

/** The only notes used anywhere. */
const D3 = 146.83, A3 = 220, D4 = 293.66, F4 = 349.23, G4 = 392, A4 = 440, D5 = 587.33;

class Sound {
  readonly out: Float32Array;
  /** Tiny pitch difference between takes, as no two real taps are identical. */
  private readonly tune: number;

  constructor(seconds: number, readonly rate: number, readonly rnd: () => number) {
    this.out = new Float32Array(Math.ceil(seconds * rate));
    this.tune = 1 + (rnd() - 0.5) * 0.05;
  }

  private add(at: number, dur: number, sample: (t: number) => number): void {
    const from = Math.floor(at * this.rate);
    const to = Math.min(this.out.length, Math.floor((at + dur) * this.rate));
    for (let i = from; i < to; i++) this.out[i] += sample((i - from) / this.rate);
  }

  /** The table: a short low knock that drops in pitch. */
  thud(at: number, high: number, low: number, decay: number, amp: number): this {
    let phase = 0;
    this.add(at, decay * 7, (t) => {
      phase += ((low + (high - low) * Math.exp(-t * 45)) * this.tune) / this.rate;
      return Math.tanh(1.5 * Math.sin(6.2832 * phase) * Math.min(1, t * 700) * Math.exp(-t / decay)) * amp;
    });
    return this;
  }

  /** A card moving through air: soft noise that swells to its loudest at `peak` (0 to 1) and stops. */
  air(at: number, dur: number, from: number, to: number, amp: number, peak = 0.5): this {
    let low = 0;
    let band = 0;
    this.add(at, dur, (t) => {
      const x = t / dur;
      const g = Math.tan((Math.PI * from * Math.pow(to / from, x)) / this.rate);
      const noise = this.rnd() * 2 - 1;
      const high = (noise - (1.1 + g) * band - low) / (1 + g * (g + 1.1));
      const b = g * high + band;
      band = g * high + b;
      const l = g * b + low;
      low = g * b + l;
      const swell = x < peak ? x / peak : (1 - x) / (1 - peak);
      return b * amp * swell * swell;
    });
    return this;
  }

  /** A card's edge touching something. */
  edge(at: number, amp: number, freq = 2200): this {
    return this.air(at, 0.022, freq, freq * 0.7, amp, 0.08);
  }

  /** One soft wooden bar. */
  note(at: number, freq: number, decay: number, amp: number): this {
    this.add(at, decay * 7, (t) => {
      const start = Math.min(1, t * 250);
      return amp * start * (Math.sin(6.2832 * freq * t) * Math.exp(-t / decay) + 0.16 * Math.sin(6.2832 * freq * 3.93 * t) * Math.exp(-t / (decay * 0.14)));
    });
    return this;
  }

  /** Same small dry table for every sound: rounded highs, four close reflections and nothing after them. */
  finish(level: number): SoundTake {
    const n = this.out.length;
    const soft = 1 - Math.exp((-2 * Math.PI * 6500) / this.rate);
    const hp = Math.exp((-2 * Math.PI * 35) / this.rate);
    let a = 0;
    let b = 0;
    let last = 0;
    let y = 0;
    for (let i = 0; i < n; i++) {
      a += (this.out[i] - a) * soft;
      b += (a - b) * soft;
      y = hp * (y + b - last);
      last = b;
      this.out[i] = y;
    }
    const sides = [[[0.007, 0.16], [0.019, 0.08]], [[0.011, 0.16], [0.023, 0.08]]].map((taps) => {
      const ch = Float32Array.from(this.out);
      for (const [delay, gain] of taps) {
        const d = Math.round(delay * this.rate);
        for (let i = d; i < n; i++) ch[i] += this.out[i - d] * gain;
      }
      return ch;
    });
    // Loudest 60 ms decides the level, so short and long sounds can be balanced by ear
    const win = Math.floor(0.06 * this.rate);
    let sum = 0;
    let loudest = 1e-9;
    for (let i = 0; i < n; i++) {
      sum += sides[0][i] ** 2;
      if (i >= win) sum -= sides[0][i - win] ** 2;
      loudest = Math.max(loudest, sum / win);
    }
    const gain = Math.pow(10, level / 20) / Math.sqrt(loudest);
    const fade = Math.floor(0.05 * this.rate);
    for (const ch of sides) for (let i = 0; i < n; i++) ch[i] = Math.tanh(ch[i] * gain) * Math.min(1, (n - i) / fade);
    return { left: sides[0], right: sides[1], rate: this.rate };
  }
}

export interface SoundRecipe {
  /** Short Thai name. */
  name: string;
  /** Every moment in the game that would use it. */
  when: string;
  group: 'card' | 'battle' | 'special';
  seconds: number;
  /** Loudness of the loudest moment in dB. */
  level: number;
  make: (s: Sound) => void;
}

const recipe = (group: SoundRecipe['group'], name: string, when: string, seconds: number, level: number, make: (s: Sound) => void): SoundRecipe => ({ group, name, when, seconds, level, make });

export const SOUNDS = {
  tap: recipe('card', 'กดปุ่ม', 'กดปุ่มในเมนู', 0.15, -31, (s) => s.thud(0, 340, 250, 0.014, 0.6).edge(0, 0.3)),
  draw: recipe('card', 'จั่วการ์ด', 'จั่วการ์ด และยูนิตตั้งขึ้นต้นเทิร์น', 0.25, -27, (s) => s.air(0, 0.13, 1500, 2900, 0.8, 0.7).edge(0.12, 0.9)),
  discard: recipe('card', 'ทิ้งการ์ด', 'ทิ้งการ์ด และการ์ดถูก Exile', 0.35, -26, (s) => s.air(0, 0.2, 2300, 700, 0.8, 0.3).thud(0.16, 130, 85, 0.03, 0.35)),
  place: recipe('card', 'ลงการ์ด', 'ยูนิตลงสนาม', 0.5, -19, (s) => s.edge(0, 1).thud(0, 170, 72, 0.06, 1)),
  soul: recipe('card', 'ได้ Soul', 'ได้ Soul และใช้ Soulbreak', 0.6, -25, (s) => s.note(0, A4, 0.06, 0.6).note(0.09, D5, 0.09, 0.6)),
  up: recipe('card', 'ค่าเพิ่มขึ้น', 'พลังหรือเลือดเพิ่ม', 0.6, -23, (s) => s.note(0, D4, 0.06, 0.7).note(0.08, G4, 0.1, 0.7)),
  turn: recipe('card', 'เริ่มเทิร์น', 'ดังครั้งเดียวตอนเริ่มเทิร์น เฟสอื่นเงียบ', 0.5, -27, (s) => s.note(0, D3, 0.09, 0.8)),

  swing: recipe('battle', 'พุ่งโจมตี', 'ยูนิตพุ่งเข้าหาเป้า', 0.45, -27, (s) => s.air(0.1, 0.32, 350, 1500, 1, 0.82)),
  hit: recipe('battle', 'โจมตีโดน', 'การโจมตีธรรมดาถึงเป้า', 0.4, -17, (s) => s.thud(0, 220, 80, 0.045, 1).air(0, 0.05, 1500, 600, 1.6, 0.06)),
  heavy: recipe('battle', 'โจมตีโดนหนัก', 'การโจมตีพลังสูง และการตีปิดเกม', 0.8, -13, (s) => s.thud(0, 210, 52, 0.1, 1.2).air(0, 0.11, 1300, 300, 2, 0.04)),
  block: recipe('battle', 'รับแทน', 'ยูนิตเข้ารับการโจมตีแทน', 0.4, -18, (s) => s.thud(0, 260, 130, 0.035, 1).note(0, A3, 0.05, 0.5)),
  crack: recipe('battle', 'ยูนิตถูกทำลาย', 'การ์ดแตก', 0.5, -18, (s) => s.thud(0, 190, 70, 0.05, 1).edge(0, 2.2, 1900).edge(0.045, 1.5, 1500).edge(0.11, 0.9, 1100)),
  check: recipe('battle', 'ดาเมจเช็ค', 'พลิกการ์ดดาเมจหนึ่งใบ', 0.5, -20, (s) => s.edge(0, 0.9).thud(0.1, 120, 62, 0.07, 1)),

  spell: recipe('special', 'ร่ายเวท', 'ใช้เวททุกแบบ รวมถึง Quick', 1.1, -22, (s) => s.air(0, 0.4, 500, 1900, 0.45, 0.93).note(0.39, D4, 0.13, 0.7).note(0.39, A4, 0.11, 0.4)),
  phenomenon: recipe('special', 'Phenomenon', 'เปิดเจอ Phenomenon ทุกสี', 1.2, -21, (s) => s.note(0, D4, 0.12, 0.7).note(0.12, A4, 0.12, 0.6).note(0.24, D5, 0.16, 0.6)),
  excard: recipe('special', 'แปลงร่าง Excard', 'ใช้เสียงเดียวกันทุก Leader', 1.6, -13, (s) => s.air(0, 0.41, 250, 1600, 0.6, 0.95).thud(0.42, 200, 50, 0.13, 1.2).note(0.42, D3, 0.2, 0.5)),
  victory: recipe('special', 'ชนะ', 'ป้าย VICTORY', 1.5, -20, (s) => s.note(0, D4, 0.1, 0.7).note(0.14, G4, 0.1, 0.7).note(0.28, D5, 0.2, 0.8)),
  defeat: recipe('special', 'แพ้', 'ป้าย DEFEAT', 1.6, -21, (s) => s.note(0, A4, 0.1, 0.6).note(0.2, F4, 0.1, 0.6).note(0.4, D3 * 2, 0.2, 0.7)),
} satisfies Record<string, SoundRecipe>;

export type SoundId = keyof typeof SOUNDS;

/** Makes one take. Different variations differ slightly, so a repeated action never sounds copied. */
export function renderSound(id: SoundId, variation = 0, rate = 44100): SoundTake {
  const r: SoundRecipe = SOUNDS[id];
  let seed = 17 + variation * 7919;
  for (const ch of id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const s = new Sound(r.seconds, rate, makeRandom(seed));
  r.make(s);
  return s.finish(r.level);
}
