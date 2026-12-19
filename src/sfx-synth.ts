// Second-generation sound effects, built sample by sample from models of real things: struck wood, glass, steel,
// skin drums, breath and voices in a hall. NOT USED BY THE GAME YET: waiting for the owner to approve the sounds.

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

/** Value of a curve at time t. Points are joined evenly by ear (exponentially) when both are above zero. */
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

/** How struck materials ring: overtone ratio, loudness, and how long each lasts compared with the first. */
const MATERIAL: Record<string, [ratio: number, amp: number, life: number][]> = {
  wood: [[1, 1, 1], [2.57, 0.5, 0.6], [4.95, 0.28, 0.4], [7.9, 0.14, 0.25]],
  glass: [[1, 1, 1], [2.32, 0.65, 0.8], [4.25, 0.5, 0.6], [6.63, 0.3, 0.42], [9.38, 0.18, 0.3]],
  bell: [[0.5, 0.45, 1.5], [1, 1, 1], [1.19, 0.6, 0.85], [1.56, 0.35, 0.7], [2, 0.55, 0.6], [2.66, 0.3, 0.45], [3.01, 0.25, 0.4], [4.16, 0.18, 0.3], [5.43, 0.12, 0.22]],
  chime: [[1, 1, 1], [2.76, 0.42, 0.55], [5.4, 0.2, 0.3], [8.93, 0.1, 0.18]],
  steel: [[1, 0.8, 1], [1.47, 0.9, 0.9], [2.09, 1, 0.85], [2.56, 0.8, 0.8], [3.39, 0.75, 0.65], [4.08, 0.6, 0.6], [5.2, 0.5, 0.5], [6.33, 0.4, 0.4], [8.21, 0.3, 0.3], [10.4, 0.2, 0.2]],
  gong: [[1, 1, 1], [1.35, 0.7, 1], [1.83, 0.6, 0.9], [2.27, 0.6, 0.8], [2.94, 0.5, 0.7], [3.61, 0.4, 0.6], [4.48, 0.35, 0.5], [5.7, 0.25, 0.4]],
};

class Sound {
  readonly left: Float32Array;
  readonly right: Float32Array;

  constructor(readonly seconds: number, readonly rate: number, readonly rnd: () => number) {
    const n = Math.ceil(seconds * rate);
    this.left = new Float32Array(n);
    this.right = new Float32Array(n);
  }

  /** Random number around 1, for small human differences. */
  near(spread: number): number {
    return 1 + (this.rnd() * 2 - 1) * spread;
  }

  private add(at: number, dur: number, pan: number | Curve, sample: (t: number) => number): void {
    const from = Math.max(0, Math.floor(at * this.rate));
    const to = Math.min(this.left.length, Math.floor((at + dur) * this.rate));
    const moving = typeof pan !== 'number';
    let angle = ((moving ? curveAt(pan, 0) : pan) + 1) * (Math.PI / 4);
    let gl = Math.cos(angle);
    let gr = Math.sin(angle);
    for (let i = from; i < to; i++) {
      const t = i / this.rate - at;
      if (moving && (i & 63) === 0) {
        angle = (curveAt(pan, t) + 1) * (Math.PI / 4);
        gl = Math.cos(angle);
        gr = Math.sin(angle);
      }
      const v = sample(t);
      this.left[i] += v * gl;
      this.right[i] += v * gr;
    }
  }

  /** Plain tone that follows a pitch curve and a loudness curve. */
  tone(at: number, pitch: Curve, loud: Curve, o: { shape?: 'sine' | 'tri' | 'saw'; pan?: number | Curve; vibrato?: number; wobble?: number } = {}): this {
    const dur = loud[loud.length - 1][0];
    let phase = this.rnd();
    const vib = o.vibrato ?? 0;
    const hz = o.wobble ?? 5.5;
    this.add(at, dur, o.pan ?? 0, (t) => {
      const f = curveAt(pitch, t) * (1 + vib * Math.sin(2 * Math.PI * hz * t));
      phase += f / this.rate;
      phase -= Math.floor(phase);
      let v: number;
      if (o.shape === 'saw') {
        // Rounded at the jump, so high notes do not buzz
        const d = f / this.rate;
        v = 2 * phase - 1;
        if (phase < d) v -= ((x) => x + x - x * x - 1)(phase / d);
        else if (phase > 1 - d) v -= ((x) => x * x + x + x + 1)((phase - 1) / d);
      } else if (o.shape === 'tri') v = 1 - 4 * Math.abs(phase - 0.5);
      else v = Math.sin(2 * Math.PI * phase);
      return v * curveAt(loud, t);
    });
    return this;
  }

  /** Drum skin or body blow: the pitch falls fast and settles low. */
  thump(at: number, high: number, low: number, decay: number, amp: number, drive = 1.6): this {
    let phase = 0;
    this.add(at, decay * 7, 0, (t) => {
      phase += (low + (high - low) * Math.exp(-t * 26)) / this.rate;
      const env = Math.min(1, t * 900) * Math.exp(-t / decay);
      return Math.tanh(Math.sin(2 * Math.PI * phase) * env * drive) * amp;
    });
    return this;
  }

  /** Air, fire, dust, cloth: noise through a filter that moves. */
  air(at: number, kind: 'low' | 'band' | 'high', freq: Curve, loud: Curve, o: { q?: number; pan?: number | Curve; flutter?: number; flutterHz?: number } = {}): this {
    const dur = loud[loud.length - 1][0];
    const damp = 1 / (o.q ?? 1);
    let low = 0;
    let band = 0;
    let g = 0;
    let n = 0;
    let gust = 1;
    let aim = 1;
    this.add(at, dur, o.pan ?? 0, (t) => {
      if ((n++ & 15) === 0) {
        g = Math.tan((Math.PI * Math.min(curveAt(freq, t), this.rate * 0.45)) / this.rate);
        if (o.flutter && n % Math.max(16, Math.round(this.rate / (o.flutterHz ?? 40) / 16) * 16) < 16) aim = 1 - this.rnd() * o.flutter;
        gust += (aim - gust) * 0.12;
      }
      const x = this.rnd() * 2 - 1;
      const high = (x - (damp + g) * band - low) / (1 + g * (g + damp));
      const b = g * high + band;
      band = g * high + b;
      const l = g * b + low;
      low = g * b + l;
      const v = kind === 'low' ? l : kind === 'band' ? b * damp : high;
      return v * curveAt(loud, t) * (o.flutter ? gust : 1);
    });
    return this;
  }

  /** Something solid being struck. */
  strike(at: number, material: keyof typeof MATERIAL, freq: number, ring: number, amp: number, o: { pan?: number; bright?: number; soft?: number; spread?: number } = {}): this {
    const bright = o.bright ?? 1;
    const soft = o.soft ?? 0.0012;
    for (const [ratio, level, life] of MATERIAL[material]) {
      const f = freq * ratio * this.near(0.004);
      if (f > this.rate * 0.45) continue;
      const a = amp * level * Math.pow(bright, Math.log2(Math.max(1, ratio)));
      const tau = (ring * life) / 3;
      // Two slightly different copies of each overtone beat against each other like a real object
      const beat = f * (1 + 0.0016 * this.rnd());
      const p = this.rnd() * 6.28;
      const pan = Math.max(-1, Math.min(1, (o.pan ?? 0) + (this.rnd() * 2 - 1) * (o.spread ?? 0.35)));
      this.add(at, Math.min(ring * life * 2.4, this.seconds), pan, (t) =>
        a * Math.min(1, t / soft) * Math.exp(-t / tau) * 0.5 * (Math.sin(6.2832 * f * t + p) + Math.sin(6.2832 * beat * t))
      );
    }
    return this;
  }

  /** Plucked string. */
  pluck(at: number, freq: number, dur: number, amp: number, o: { pan?: number; dull?: number } = {}): this {
    const size = Math.max(2, Math.round(this.rate / freq));
    const line = new Float32Array(size);
    let smooth = 0;
    for (let i = 0; i < size; i++) line[i] = smooth += (this.rnd() * 2 - 1 - smooth) * (1 - (o.dull ?? 0.35));
    let i = 0;
    const keep = Math.pow(0.001, 1 / (freq * dur));
    this.add(at, dur, o.pan ?? 0, (t) => {
      const j = (i + 1) % size;
      const v = line[i];
      line[i] = (line[i] + line[j]) * 0.5 * keep;
      i = j;
      return v * amp * Math.min(1, (dur - t) * 30);
    });
    return this;
  }

  /** Many tiny events scattered in time: shards, sparks, embers, coins. */
  scatter(at: number, dur: number, count: number, make: (at: number, left: number) => void, early = 2): this {
    for (let i = 0; i < count; i++) {
      const x = Math.pow(this.rnd(), early);
      make(at + x * dur, 1 - x);
    }
    return this;
  }

  /** Group of voices singing a vowel. */
  choir(at: number, notes: number[], loud: Curve, o: { vowel?: 'ah' | 'oh' | 'oo'; slide?: number; wide?: number; amp?: number } = {}): this {
    const formants = { ah: [[740, 1], [1180, 0.55], [2650, 0.22]], oh: [[460, 1], [880, 0.5], [2500, 0.12]], oo: [[330, 1], [720, 0.28], [2300, 0.05]] }[o.vowel ?? 'ah'];
    const dur = loud[loud.length - 1][0];
    const group = new Sound(dur, this.rate, this.rnd);
    for (const note of notes) {
      for (const side of [-1, 1]) {
        const f = note * this.near(0.006);
        group.tone(0, [[0, f], [dur, f * (o.slide ?? 1)]], loud, { shape: 'saw', pan: side * (o.wide ?? 0.7), vibrato: 0.005 + this.rnd() * 0.004, wobble: 4.6 + this.rnd() * 1.4 });
      }
      group.air(0, 'band', [[0, note * 2.02], [dur, note * 2.02]], loud.map(([t, v]) => [t, v * 0.35]), { q: 5 });
    }
    const gain = (o.amp ?? 0.3) / Math.sqrt(notes.length);
    for (const [src, dst] of [[group.left, this.left], [group.right, this.right]]) {
      const start = Math.floor(at * this.rate);
      const n = Math.min(src.length, dst.length - start);
      for (const [f, a] of formants) {
        const g = Math.tan((Math.PI * f) / this.rate);
        const k = 1 / 5.5;
        let low = 0;
        let band = 0;
        for (let i = 0; i < n; i++) {
          const high = (src[i] - (k + g) * band - low) / (1 + g * (g + k));
          const b = g * high + band;
          band = g * high + b;
          const l = g * b + low;
          low = g * b + l;
          dst[start + i] += b * k * a * gain * 2.2;
        }
      }
    }
    return this;
  }

  /** Adds another sound played backwards, ending at the given moment: the pull before a burst. */
  backwards(endsAt: number, dur: number, amp: number, make: (s: Sound) => void): this {
    const s = new Sound(dur, this.rate, this.rnd);
    make(s);
    s.hall(0.6, 0.5, 0.4);
    const end = Math.floor(endsAt * this.rate);
    for (let i = 0; i < s.left.length; i++) {
      const to = end - i;
      if (to < 0 || to >= this.left.length) continue;
      const edge = Math.min(1, i / (0.004 * this.rate)) * Math.min(1, (s.left.length - i) / (0.08 * this.rate));
      this.left[to] += s.left[i] * amp * edge;
      this.right[to] += s.right[i] * amp * edge;
    }
    return this;
  }

  /** Echo of the room around everything made so far. */
  hall(size: number, damp: number, wet: number, preDelay = 0.012): this {
    const scale = this.rate / 44100;
    const n = this.left.length;
    const input = new Float32Array(n);
    const pre = Math.floor(preDelay * this.rate);
    for (let i = pre; i < n; i++) input[i] = (this.left[i - pre] + this.right[i - pre]) * 0.5;
    const keep = 0.7 + size * 0.28;
    [this.left, this.right].forEach((out, side) => {
      const sum = new Float32Array(n);
      for (const length of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
        const buf = new Float32Array(Math.round((length + side * 23) * scale));
        let p = 0;
        let store = 0;
        for (let i = 0; i < n; i++) {
          const y = buf[p];
          store = y * (1 - damp) + store * damp;
          buf[p] = input[i] + store * keep;
          if (++p === buf.length) p = 0;
          sum[i] += y;
        }
      }
      for (const length of [556, 441, 341, 225]) {
        const buf = new Float32Array(Math.round((length + side * 23) * scale));
        let p = 0;
        for (let i = 0; i < n; i++) {
          const y = buf[p];
          const x = sum[i];
          buf[p] = x + y * 0.5;
          sum[i] = y - x;
          if (++p === buf.length) p = 0;
        }
      }
      for (let i = 0; i < n; i++) out[i] += sum[i] * wet * 0.12;
    });
    return this;
  }

  /** Removes rumble below hearing, sets the loudness, rounds off peaks and fades the end. */
  finish(level: number): SoundTake {
    const n = this.left.length;
    const hp = Math.exp((-2 * Math.PI * 24) / this.rate);
    for (const ch of [this.left, this.right]) {
      let last = 0;
      let y = 0;
      for (let i = 0; i < n; i++) {
        y = hp * (y + ch[i] - last);
        last = ch[i];
        ch[i] = y;
      }
    }
    // Loudest 60 ms decides the level, so a short tick and a long boom can be balanced by ear
    const win = Math.floor(0.06 * this.rate);
    let sum = 0;
    let loudest = 1e-9;
    for (let i = 0; i < n; i++) {
      sum += this.left[i] ** 2 + this.right[i] ** 2;
      if (i >= win) sum -= this.left[i - win] ** 2 + this.right[i - win] ** 2;
      loudest = Math.max(loudest, sum / win / 2);
    }
    const gain = Math.pow(10, level / 20) / Math.sqrt(loudest);
    const fade = Math.floor(0.12 * this.rate);
    for (const ch of [this.left, this.right]) {
      for (let i = 0; i < n; i++) {
        const x = ch[i] * gain;
        const a = Math.abs(x);
        const v = a <= 0.6 ? x : Math.sign(x) * (0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36));
        ch[i] = v * Math.min(1, (n - i) / fade);
      }
    }
    return { left: this.left, right: this.right, rate: this.rate };
  }
}

const note = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);

// ===== Things that happen at a card table =====

/** Fingers sliding a card off the deck. */
function cardSlide(s: Sound, at: number, dur: number, amp: number, rise = 1): void {
  s.air(at, 'band', [[0, 2300], [dur * 0.6, 4600 * rise], [dur, 3800 * rise]], [[0, 0], [dur * 0.3, amp], [dur * 0.75, amp * 0.7], [dur, 0]], { q: 0.9, flutter: 0.75, flutterHz: 95, pan: [[0, -0.3], [dur, 0.2]] });
}

/** The springy snap of a card's edge. */
function cardSnap(s: Sound, at: number, amp: number): void {
  s.air(at, 'high', [[0, 2600], [0.03, 4200]], [[0, amp], [0.006, amp * 0.5], [0.035, 0]], { q: 0.8 });
  s.strike(at, 'wood', 1150 * s.near(0.06), 0.05, amp * 0.5, { bright: 0.8 });
}

/** A card or figure landing on a heavy wooden table. */
function tableHit(s: Sound, at: number, amp: number, weight = 1): void {
  s.thump(at, 170, 62 - weight * 12, 0.07 + weight * 0.05, amp);
  s.strike(at, 'wood', 190 * s.near(0.05), 0.16, amp * 0.55, { bright: 0.75 });
  s.air(at, 'low', [[0, 2600], [0.12, 350]], [[0, amp * 0.8], [0.02, amp * 0.35], [0.16, 0]]);
}

function shards(s: Sound, at: number, dur: number, count: number, amp: number, low = 1900): void {
  s.scatter(at, dur, count, (t, left) =>
    s.strike(t, 'glass', low * (1 + s.rnd() * 2.2), 0.06 + s.rnd() * 0.2, amp * (0.25 + left * 0.75) * (0.5 + s.rnd() * 0.5), { pan: s.rnd() * 1.6 - 0.8 })
  );
}

function embers(s: Sound, at: number, dur: number, count: number, amp: number): void {
  s.scatter(at, dur, count, (t, left) => {
    const f = 1200 + s.rnd() * 4200;
    s.air(t, 'band', [[0, f], [0.012, f * 0.7]], [[0, amp * (0.3 + left * 0.7) * (0.4 + s.rnd())], [0.004 + s.rnd() * 0.01, 0]], { q: 1.6, pan: s.rnd() * 1.4 - 0.7 });
  }, 1.4);
}

/** A drop of Soul falling into the pool: the pitch flicks upward as a water drop does. */
function drop(s: Sound, at: number, freq: number, amp: number, pan = 0): void {
  s.tone(at, [[0, freq * 0.72], [0.035, freq], [0.2, freq * 1.1]], [[0, 0], [0.004, amp], [0.05, amp * 0.5], [0.22, 0]], { pan });
  s.strike(at + 0.012, 'chime', freq * 2, 0.55, amp * 0.35, { pan });
}

/** Blade through the air, loudest as it passes. */
function bladeAir(s: Sound, at: number, dur: number, amp: number, from = -0.7, to = 0.6): void {
  s.air(at, 'band', [[0, 380], [dur * 0.72, 2700], [dur, 1300]], [[0, 0], [dur * 0.45, amp * 0.25], [dur * 0.78, amp], [dur, 0]], { q: 1.5, pan: [[0, from], [dur, to]] });
  s.air(at, 'high', [[0, 3000], [dur, 7000]], [[0, 0], [dur * 0.6, amp * 0.1], [dur * 0.8, amp * 0.2], [dur, 0]], { pan: [[0, from], [dur, to]] });
}

export interface SoundRecipe {
  /** Short Thai name. */
  name: string;
  /** When the game would play it. */
  when: string;
  /** What to listen for. */
  about: string;
  group: 'card' | 'magic' | 'battle' | 'phenomenon' | 'turn' | 'excard' | 'end';
  seconds: number;
  /** Loudness of the loudest moment in dB. */
  level: number;
  make: (s: Sound) => void;
}

const recipe = (group: SoundRecipe['group'], name: string, when: string, about: string, seconds: number, level: number, make: (s: Sound) => void): SoundRecipe => ({ group, name, when, about, seconds, level, make });

export const SOUNDS = {
  // ----- Cards -----
  ui_click: recipe('card', 'กดปุ่ม', 'กดปุ่มในเมนู', 'เสียงวางตัวหมากไม้เบาๆ', 0.25, -27, (s) => {
    s.strike(0.002, 'wood', 1480 * s.near(0.03), 0.07, 0.6, { bright: 0.7 });
    s.thump(0.002, 260, 170, 0.014, 0.4);
    s.air(0.001, 'high', [[0, 4500], [0.01, 5000]], [[0, 0.14], [0.01, 0]]);
  }),
  draw: recipe('card', 'จั่วการ์ด', 'การ์ดบินจากกองเข้ามือ', 'ไพ่ไถลออกจากกอง ดีดขอบ แล้ววางลงมือ', 0.7, -21, (s) => {
    cardSlide(s, 0, 0.2, 0.8);
    cardSnap(s, 0.2, 0.55);
    s.air(0.22, 'band', [[0, 900], [0.3, 1900]], [[0, 0], [0.12, 0.16], [0.3, 0]], { q: 1.2, pan: [[0, 0], [0.3, 0.3]] });
    cardSnap(s, 0.47, 0.22);
    s.thump(0.47, 150, 95, 0.025, 0.22);
    s.hall(0.35, 0.5, 0.16);
  }),
  discard: recipe('card', 'ทิ้งการ์ด', 'ทิ้งการ์ดจากมือลงสุสาน', 'การ์ดติดไฟ ปลิวเป็นเถ้า', 1.15, -19, (s) => {
    cardSnap(s, 0, 0.4);
    s.air(0.02, 'low', [[0, 300], [0.22, 1900], [0.8, 260]], [[0, 0], [0.16, 0.75], [0.45, 0.4], [0.85, 0]], { q: 0.9, flutter: 0.5, flutterHz: 28, pan: [[0, 0.2], [0.8, -0.45]] });
    embers(s, 0.06, 0.75, 46, 0.5);
    s.tone(0.05, [[0, 210], [0.7, 88]], [[0, 0], [0.12, 0.16], [0.7, 0]], { shape: 'tri' });
    s.hall(0.55, 0.45, 0.3);
  }),
  soul_gain: recipe('card', 'ได้ Soul', 'แสง Soul ไหลเข้าพูล', 'หยดน้ำแก้วตกลงสระทีละหยด', 1.5, -19, (s) => {
    [[0, -5], [0.1, -2], [0.21, 3], [0.33, 7]].forEach(([t, n], i) => drop(s, t, note(n) * s.near(0.004), 0.42, i % 2 ? 0.4 : -0.35));
    s.air(0.05, 'band', [[0, 1400], [0.6, 5200]], [[0, 0], [0.3, 0.07], [0.7, 0]], { q: 2 });
    s.choir(0.1, [note(-9), note(-2)], [[0, 0], [0.35, 0.5], [0.9, 0]], { vowel: 'oo', amp: 0.16 });
    s.hall(0.78, 0.25, 0.5);
  }),
  soulbreak: recipe('card', 'Soulbreak (SB)', 'ดึง Soul จากการ์ดดาเมจ', 'ผนึกแก้วแตก พลังพุ่งขึ้น', 1.8, -15, (s) => {
    s.strike(0, 'glass', 940, 0.12, 0.6);
    s.strike(0.07, 'glass', 1180, 0.2, 0.75);
    s.air(0.07, 'high', [[0, 2600], [0.12, 5200]], [[0, 0.65], [0.02, 0.35], [0.14, 0]]);
    s.thump(0.07, 190, 58, 0.11, 0.7);
    shards(s, 0.08, 0.5, 20, 0.22);
    s.air(0.1, 'band', [[0, 320], [0.55, 3400]], [[0, 0], [0.32, 0.45], [0.62, 0]], { q: 2.2 });
    [0.28, 0.36, 0.44, 0.54].forEach((t, i) => drop(s, t, note([-2, 3, 7, 10][i]), 0.26, i % 2 ? 0.5 : -0.5));
    s.hall(0.75, 0.3, 0.4);
  }),
  summon: recipe('card', 'ลงยูนิต', 'ยูนิตลงสนาม', 'การ์ดฟาดโต๊ะไม้หนักๆ วงเวทก้องรับ', 2, -13, (s) => {
    s.air(0, 'band', [[0, 500], [0.1, 1700]], [[0, 0], [0.085, 0.35], [0.11, 0]], { q: 1.2 });
    tableHit(s, 0.1, 0.95, 1.2);
    s.strike(0.104, 'gong', 98, 1.3, 0.2, { soft: 0.02 });
    s.air(0.12, 'low', [[0, 900], [0.6, 240]], [[0, 0.22], [0.2, 0.12], [0.7, 0]], { flutter: 0.4 });
    s.choir(0.14, [note(-21), note(-14), note(-9)], [[0, 0], [0.22, 0.7], [0.6, 0.45], [1.3, 0]], { vowel: 'oh', amp: 0.3 });
    s.strike(0.2, 'bell', note(-2), 1.2, 0.12, { soft: 0.006 });
    s.strike(0.27, 'bell', note(3), 1.1, 0.08, { soft: 0.006, pan: 0.3 });
    s.hall(0.72, 0.4, 0.42);
  }),
  exile: recipe('card', 'Exile', 'การ์ดถูกนำออกจากเกม', 'ถูกดูดหายเข้าความว่างเปล่า แล้วปิดสนิท', 1.4, -15, (s) => {
    s.backwards(0.62, 0.62, 0.9, (r) => {
      r.air(0, 'band', [[0, 1800], [0.5, 300]], [[0, 0.7], [0.5, 0]], { q: 1.8 });
      r.choir(0, [note(-12), note(-11)], [[0, 0.8], [0.5, 0]], { vowel: 'oo', amp: 0.4 });
    });
    s.thump(0.63, 120, 38, 0.13, 0.95, 2);
    s.strike(0.63, 'steel', 240, 0.12, 0.16, { bright: 0.6 });
    [0.82, 0.92, 1.02].forEach((t, i) => s.strike(t, 'wood', 2100 + i * 90, 0.03, 0.11 - i * 0.025));
    s.hall(0.5, 0.55, 0.22);
  }),

  // ----- Magic and numbers -----
  spell: recipe('magic', 'ร่ายเวท', 'การ์ดเวทบินมากลางจอแล้ววงเวทบาน', 'เวทถูกดูดเข้ามารวมกัน แล้วระเบิดออก', 2.3, -14, (s) => {
    s.backwards(0.39, 0.39, 0.75, (r) => {
      [0, 4, 7, 12].forEach((n, i) => r.strike(i * 0.02, 'glass', note(n), 0.4, 0.2, { pan: i % 2 ? 0.6 : -0.6 }));
      r.air(0, 'band', [[0, 4200], [0.35, 700]], [[0, 0.5], [0.35, 0]], { q: 1.6 });
    });
    s.thump(0.39, 150, 48, 0.14, 0.75);
    s.air(0.39, 'band', [[0, 3800], [0.5, 900]], [[0, 0.5], [0.08, 0.3], [0.6, 0]], { q: 0.8, flutter: 0.3 });
    [-9, -2, 3, 7, 10].forEach((n, i) => s.strike(0.39 + i * 0.012, 'bell', note(n), 1.5, 0.16, { pan: (i - 2) * 0.3, bright: 0.9 }));
    s.choir(0.39, [note(-21), note(-14), note(-5)], [[0, 0], [0.08, 0.8], [0.5, 0.5], [1.3, 0]], { amp: 0.34 });
    s.scatter(0.5, 1, 16, (t, left) => s.strike(t, 'chime', note(7 + [0, 3, 5, 8, 12, 15][Math.floor(s.rnd() * 6)]), 0.35, 0.07 * left, { pan: s.rnd() * 1.6 - 0.8 }), 1.2);
    s.hall(0.85, 0.28, 0.5);
  }),
  quick: recipe('magic', 'เวท Quick', 'ใช้เวท Quick แทรก', 'สายฟ้าฉับเดียว คม สั้น', 1.2, -14, (s) => {
    s.air(0, 'band', [[0, 900], [0.11, 6200]], [[0, 0], [0.1, 0.5], [0.115, 0]], { q: 2 });
    s.air(0.115, 'high', [[0, 1500], [0.25, 4200]], [[0, 1], [0.03, 0.4], [0.28, 0]], { flutter: 0.95, flutterHz: 120 });
    s.tone(0.115, [[0, 1900], [0.05, 240], [0.25, 120]], [[0, 0.5], [0.05, 0.25], [0.25, 0]], { shape: 'saw' });
    s.thump(0.115, 210, 60, 0.07, 0.7);
    [10, 15].forEach((n, i) => s.strike(0.15 + i * 0.05, 'chime', note(n), 0.7, 0.16, { pan: i ? 0.5 : -0.5 }));
    s.hall(0.6, 0.3, 0.32);
  }),
  power_up: recipe('magic', 'เพิ่มพลัง', 'ตัวเลขพลังเพิ่มขึ้น', 'ไล่ระดับขึ้นเหมือนลับดาบ จบด้วยประกายเหล็ก', 1.6, -15, (s) => {
    s.tone(0, [[0, 82], [0.5, 247]], [[0, 0], [0.3, 0.3], [0.5, 0.42], [0.62, 0]], { shape: 'tri' });
    s.air(0, 'band', [[0, 260], [0.5, 2600]], [[0, 0], [0.45, 0.42], [0.58, 0]], { q: 3 });
    [-14, -7, -2].forEach((n, i) => s.strike(0.06 + i * 0.15, 'steel', note(n) * 0.5, 0.4, 0.15 + i * 0.05, { bright: 0.75, pan: (i - 1) * 0.4 }));
    s.thump(0.5, 160, 70, 0.1, 0.55);
    s.strike(0.5, 'steel', note(3), 1, 0.3, { bright: 0.95 });
    s.strike(0.5, 'bell', note(10), 1, 0.16);
    s.hall(0.6, 0.3, 0.34);
  }),
  hp_up: recipe('magic', 'เพิ่ม/ฟื้นเลือด', 'ตัวเลขเลือดเพิ่มขึ้น', 'พิณอุ่นๆ กับลมหายใจโล่ง', 2, -17, (s) => {
    [-9, -5, -2, 3].forEach((n, i) => s.pluck(0.02 + i * 0.1, note(n), 1.3, 0.75, { pan: (i - 1.5) * 0.35, dull: 0.5 }));
    s.strike(0.42, 'chime', note(7), 1.2, 0.14);
    s.strike(0.52, 'chime', note(15), 0.9, 0.07, { pan: 0.4 });
    s.choir(0.05, [note(-9), note(-5), note(-2)], [[0, 0], [0.4, 0.6], [0.8, 0.4], [1.4, 0]], { vowel: 'oo', amp: 0.28 });
    s.air(0.05, 'band', [[0, 700], [0.5, 1500], [1.1, 600]], [[0, 0], [0.4, 0.09], [1.1, 0]], { q: 1 });
    s.hall(0.75, 0.35, 0.42);
  }),
  power_down: recipe('magic', 'พลัง/เลือดลด', 'ตัวเลขลดลงจากเอฟเฟค', 'แรงหมด จมลงต่ำ', 1.2, -17, (s) => {
    s.tone(0, [[0, 262], [0.6, 98]], [[0, 0], [0.03, 0.35], [0.6, 0]], { shape: 'tri', vibrato: 0.025, wobble: 9 });
    s.tone(0, [[0, 278], [0.6, 101]], [[0, 0], [0.03, 0.28], [0.6, 0]], { shape: 'tri', vibrato: 0.02, wobble: 7 });
    s.air(0, 'band', [[0, 2100], [0.55, 280]], [[0, 0.3], [0.2, 0.2], [0.6, 0]], { q: 2.4 });
    s.thump(0.5, 90, 42, 0.1, 0.5);
    s.hall(0.55, 0.5, 0.28);
  }),

  // ----- Battle -----
  attack: recipe('battle', 'พุ่งโจมตี', 'ยูนิตถอยง้างแล้วพุ่งใส่เป้า', 'เงื้อดาบ แล้วแหวกอากาศเข้าไป', 0.6, -17, (s) => {
    s.air(0, 'low', [[0, 260], [0.18, 700]], [[0, 0], [0.14, 0.3], [0.2, 0]]);
    s.strike(0.02, 'steel', 1250, 0.25, 0.05, { soft: 0.02 });
    bladeAir(s, 0.12, 0.34, 1);
    s.hall(0.4, 0.5, 0.14);
  }),
  hit_light: recipe('battle', 'โดนตี (เบา)', 'การโจมตีถึงเป้า พลังน้อย', 'ดาบกระทบเกราะ สั้นและแน่น', 0.9, -12, (s) => {
    s.air(0, 'high', [[0, 2200], [0.04, 3600]], [[0, 0.8], [0.008, 0.4], [0.05, 0]]);
    s.strike(0, 'steel', 610 * s.near(0.04), 0.32, 0.38, { bright: 0.85 });
    s.thump(0, 200, 72, 0.06, 0.9, 2);
    s.air(0, 'low', [[0, 1900], [0.12, 300]], [[0, 0.7], [0.03, 0.3], [0.14, 0]]);
    s.hall(0.5, 0.45, 0.22);
  }),
  hit_heavy: recipe('battle', 'โดนตี (หนัก)', 'การโจมตีพลังสูงหรือ BP สูง', 'กระแทกจนโต๊ะสะเทือน เศษหินร่วง', 1.9, -8.5, (s) => {
    s.air(0, 'high', [[0, 1600], [0.07, 3000]], [[0, 1], [0.012, 0.5], [0.09, 0]]);
    s.strike(0, 'steel', 340, 0.7, 0.4, { bright: 0.8 });
    s.thump(0, 220, 46, 0.22, 1.2, 2.8);
    s.thump(0.03, 120, 46, 0.12, 0.6, 2);
    s.air(0.005, 'low', [[0, 3200], [0.5, 120]], [[0, 1], [0.08, 0.6], [0.6, 0]], { flutter: 0.35 });
    s.scatter(0.12, 0.7, 16, (t, left) => s.strike(t, 'wood', 240 + s.rnd() * 700, 0.06, 0.2 * left, { pan: s.rnd() * 1.6 - 0.8 }));
    s.hall(0.7, 0.45, 0.32);
  }),
  intercept: recipe('battle', 'รับแทน', 'ยูนิตเอาตัวเข้ารับแทน Leader', 'ยกโล่ขึ้นรับ เสียงเหล็กก้องยาว', 1.9, -11.5, (s) => {
    s.air(0, 'band', [[0, 400], [0.08, 1300]], [[0, 0], [0.07, 0.4], [0.09, 0]], { q: 1.2 });
    s.air(0.09, 'high', [[0, 2400], [0.05, 4200]], [[0, 0.8], [0.01, 0.35], [0.06, 0]]);
    s.strike(0.09, 'steel', 232, 1.5, 0.4, { bright: 0.9 });
    s.strike(0.09, 'gong', 155, 1.3, 0.24);
    s.thump(0.09, 170, 64, 0.11, 0.95, 2);
    s.scatter(0.1, 0.25, 9, (t, left) => s.strike(t, 'steel', 2300 + s.rnd() * 2000, 0.1, 0.07 * left, { pan: s.rnd() * 1.4 - 0.7 }));
    s.hall(0.65, 0.35, 0.3);
  }),
  destroy: recipe('battle', 'ยูนิตถูกทำลาย', 'การ์ดแตกลงสุสาน', 'แตกเป็นเสี่ยง แล้ววิญญาณหลุดลอย', 2.2, -12, (s) => {
    s.air(0, 'high', [[0, 1500], [0.06, 3500]], [[0, 1], [0.01, 0.5], [0.08, 0]]);
    s.thump(0, 190, 46, 0.12, 0.95, 2);
    s.strike(0, 'glass', 620, 0.25, 0.4);
    shards(s, 0.01, 0.75, 38, 0.26, 1500);
    s.air(0.02, 'low', [[0, 2400], [0.4, 260]], [[0, 0.5], [0.1, 0.3], [0.45, 0]]);
    s.choir(0.22, [note(-12), note(-9)], [[0, 0], [0.3, 0.5], [1.3, 0]], { slide: 0.72, amp: 0.26 });
    s.air(0.25, 'band', [[0, 1300], [1.1, 420]], [[0, 0], [0.3, 0.16], [1.2, 0]], { q: 2.6, pan: [[0, 0.2], [1.2, -0.6]] });
    s.hall(0.8, 0.4, 0.42);
  }),
  damage: recipe('battle', 'ดาเมจเช็ค', 'พลิกการ์ดลงโซนดาเมจ', 'พลิกไพ่ แล้วหัวใจกระตุกสองจังหวะ', 1.7, -13, (s) => {
    cardSlide(s, 0, 0.09, 0.5);
    cardSnap(s, 0.09, 0.8);
    s.thump(0.16, 130, 44, 0.12, 1, 2.2);
    s.thump(0.4, 105, 40, 0.1, 0.65, 2);
    s.strike(0.16, 'gong', 73, 1.4, 0.2, { soft: 0.02, bright: 0.7 });
    [note(-24), note(-23)].forEach((f, i) => s.tone(0.16, [[0, f], [1.2, f * 0.97]], [[0, 0], [0.12, 0.13], [1.2, 0]], { shape: 'saw', pan: i ? 0.5 : -0.5 }));
    s.hall(0.65, 0.6, 0.34);
  }),

  // ----- Phenomenon -----
  trigger: recipe('phenomenon', 'เกิด Phenomenon', 'เปิดเจอการ์ด Phenomenon', 'ฟ้าเปิด ระฆังใหญ่กับเสียงประสาน', 2.8, -12, (s) => {
    s.backwards(0.3, 0.3, 0.7, (r) => {
      r.strike(0, 'bell', note(3), 0.5, 0.5);
      r.air(0, 'band', [[0, 5200], [0.28, 900]], [[0, 0.4], [0.28, 0]], { q: 1.2 });
    });
    s.thump(0.3, 160, 50, 0.16, 0.75);
    s.strike(0.3, 'bell', note(-9), 2.2, 0.42);
    s.strike(0.305, 'bell', note(-2), 1.8, 0.2, { pan: 0.4 });
    s.strike(0.31, 'bell', note(3), 1.6, 0.16, { pan: -0.4 });
    s.choir(0.3, [note(-21), note(-14), note(-9), note(-5)], [[0, 0], [0.06, 0.9], [0.8, 0.5], [1.8, 0]], { amp: 0.42 });
    s.hall(0.86, 0.3, 0.46);
  }),
  trigger_haunted: recipe('phenomenon', 'Haunted', 'Phenomenon สีม่วง', 'เสียงกระซิบวนรอบหัว กล่องเพลงเพี้ยน', 2.8, -14, (s) => {
    for (let i = 0; i < 5; i++) {
      const p = s.rnd() * 1.8 - 0.9;
      s.air(0.05 + i * 0.22, 'band', [[0, 900 + s.rnd() * 500], [0.18, 2300], [0.42, 1200]], [[0, 0], [0.12, 0.42], [0.22, 0.14], [0.3, 0.36], [0.45, 0]], { q: 3.2, flutter: 0.6, flutterHz: 22, pan: [[0, p], [0.45, -p]] });
    }
    s.choir(0, [note(-9), note(-8)], [[0, 0], [0.5, 0.6], [1.2, 0.4], [2, 0]], { vowel: 'oo', slide: 0.94, amp: 0.36 });
    s.tone(0.1, [[0, 622], [0.8, 587], [1.6, 466]], [[0, 0], [0.4, 0.13], [1.6, 0]], { vibrato: 0.025, wobble: 6 });
    [10, 9, 4].forEach((n, i) => s.strike(0.35 + i * 0.28, 'chime', note(n) * 0.99, 0.9, 0.14, { pan: i - 1 }));
    s.hall(0.9, 0.35, 0.55);
  }),
  trigger_desire: recipe('phenomenon', 'Desire', 'Phenomenon สีส้ม', 'พิณทองไล่ขึ้น อบอุ่นและเย้ายวน', 2.5, -14, (s) => {
    [-14, -10, -7, -2, 2, 5, 10].forEach((n, i) => s.pluck(i * 0.06, note(n), 1.6, 0.7, { pan: (i - 3) * 0.25, dull: 0.25 }));
    s.thump(0.42, 120, 55, 0.12, 0.5);
    s.choir(0.4, [note(-14), note(-10), note(-7)], [[0, 0], [0.12, 0.9], [0.7, 0.5], [1.6, 0]], { amp: 0.38 });
    s.scatter(0.42, 1, 14, (t, left) => s.strike(t, 'chime', note([10, 14, 17, 22][Math.floor(s.rnd() * 4)]), 0.4, 0.09 * left, { pan: s.rnd() * 1.6 - 0.8 }));
    s.hall(0.8, 0.3, 0.44);
  }),
  trigger_recovery: recipe('phenomenon', 'Recovery', 'Phenomenon สีเขียว', 'น้ำพุใส กับระฆังใบเล็ก', 2.6, -15, (s) => {
    s.air(0, 'band', [[0, 1700], [0.8, 3100], [1.6, 1900]], [[0, 0], [0.5, 0.13], [1.6, 0]], { q: 1.1, flutter: 0.6, flutterHz: 30 });
    s.scatter(0.05, 1.3, 22, (t, left) => drop(s, t, 700 + s.rnd() * 1300, 0.12 * (0.4 + left * 0.6), s.rnd() * 1.6 - 0.8), 1);
    [-2, 3, 7, 10].forEach((n, i) => s.strike(0.12 + i * 0.16, 'bell', note(n), 1.5, 0.2, { pan: (i - 1.5) * 0.4, soft: 0.004 }));
    s.choir(0.3, [note(-14), note(-9), note(-5)], [[0, 0], [0.4, 0.6], [1.6, 0]], { vowel: 'oo', amp: 0.3 });
    s.hall(0.84, 0.28, 0.46);
  }),
  trigger_liar: recipe('phenomenon', 'Liar', 'Phenomenon สีชมพู', 'ละครสัตว์หลอกตา หัวเราะเยาะแล้วหายวับ', 2.2, -14, (s) => {
    [3, 7, 10, 9, 6, 2].forEach((n, i) => s.strike(i * 0.105, 'chime', note(n) * (1 - i * 0.006), 0.4, 0.26, { pan: i % 2 ? 0.7 : -0.7 }));
    for (let i = 0; i < 5; i++) s.choir(0.68 + i * 0.12, [note(3 - i * 1.6)], [[0, 0], [0.025, 1], [0.1, 0]], { slide: 0.86, amp: 0.42 - i * 0.05, wide: 0.3 });
    s.air(1.3, 'band', [[0, 2500], [0.16, 600]], [[0, 0], [0.05, 0.5], [0.18, 0]], { q: 1.1 });
    s.thump(1.33, 210, 95, 0.05, 0.55);
    s.hall(0.6, 0.35, 0.32);
  }),
  vengeance: recipe('phenomenon', 'Vengeance: ชักดาบ', 'เริ่มฉากดาบล้างแค้น', 'ชักดาบช้าๆ กลองศึกไล่เข้ามา', 1.9, -12, (s) => {
    s.air(0, 'band', [[0, 2400], [0.5, 5600]], [[0, 0], [0.08, 0.35], [0.44, 0.5], [0.56, 0]], { q: 3, flutter: 0.4, flutterHz: 140, pan: [[0, -0.5], [0.55, 0.4]] });
    s.strike(0.5, 'steel', 880, 1.3, 0.22, { soft: 0.01, bright: 1.05 });
    [0.1, 0.62, 1.02, 1.3, 1.5].forEach((t, i) => s.thump(t, 115, 48, 0.13, 0.6 + i * 0.1, 2));
    [note(-33), note(-26), note(-25)].forEach((f, i) => s.tone(0, [[0, f], [1.7, f * 1.06]], [[0, 0], [1.3, 0.16], [1.75, 0]], { shape: 'saw', pan: i - 1 }));
    s.hall(0.75, 0.5, 0.36);
  }),
  vengeance_impale: recipe('phenomenon', 'Vengeance: ดาบปัก', 'ดาบยักษ์ปักลงยูนิต', 'เหล็กทะลุพื้น แตกกระจาย', 2.4, -8.5, (s) => {
    s.air(0, 'high', [[0, 1800], [0.08, 4200]], [[0, 1], [0.015, 0.5], [0.1, 0]]);
    s.thump(0, 230, 44, 0.26, 1.2, 3);
    s.strike(0, 'steel', 208, 1.7, 0.42, { bright: 0.92 });
    s.strike(0.015, 'steel', 415, 1.1, 0.24, { pan: 0.4 });
    s.air(0.01, 'low', [[0, 2800], [0.6, 110]], [[0, 0.9], [0.1, 0.5], [0.65, 0]], { flutter: 0.3 });
    shards(s, 0.05, 0.6, 22, 0.18);
    s.choir(0.06, [note(-33), note(-26), note(-21)], [[0, 0], [0.05, 0.9], [1.5, 0]], { vowel: 'oh', amp: 0.42 });
    s.hall(0.82, 0.42, 0.4);
  }),

  // ----- Turns -----
  phase: recipe('turn', 'เปลี่ยนเฟส', 'แถบบอกเฟสขึ้นมา', 'กลองวัดหนึ่งที กับเคาะไม้', 0.95, -19, (s) => {
    s.thump(0, 118, 74, 0.1, 0.85);
    s.strike(0.002, 'wood', 620 * s.near(0.03), 0.1, 0.24);
    s.strike(0.06, 'chime', note(-2), 0.6, 0.08);
    s.hall(0.6, 0.5, 0.26);
  }),
  awaken: recipe('turn', 'ยูนิตตั้งขึ้น', 'เฟส Awakening ยูนิตที่นอนตั้งขึ้น', 'ผ้าคลุมสะบัด เกราะขยับพร้อมรบ', 1.2, -18, (s) => {
    s.air(0, 'band', [[0, 420], [0.14, 1500], [0.28, 700]], [[0, 0], [0.11, 0.65], [0.28, 0]], { q: 0.9, flutter: 0.5, flutterHz: 45 });
    [0.1, 0.15, 0.22].forEach((t, i) => s.strike(t, 'steel', 1450 + i * 260, 0.16, 0.12, { pan: i * 0.4 - 0.4 }));
    s.thump(0.24, 150, 82, 0.05, 0.5);
    [-2, 5].forEach((n, i) => s.strike(0.26 + i * 0.08, 'bell', note(n), 0.8, 0.14, { pan: i ? 0.3 : -0.3 }));
    s.hall(0.6, 0.35, 0.3);
  }),

  // ----- Excard -----
  excard: recipe('excard', 'แปลงร่าง Excard', 'ฉากแปลงร่าง (ใช้กับทุก Leader)', 'พลังอัดแน่นจนเงียบ แล้วระเบิดพร้อมคณะประสานเสียง', 3.8, -8, (s) => {
    s.backwards(0.4, 0.4, 0.9, (r) => {
      r.strike(0, 'gong', 110, 0.5, 0.7);
      r.air(0, 'band', [[0, 3800], [0.36, 300]], [[0, 0.8], [0.36, 0]], { q: 1 });
    });
    s.thump(0.42, 220, 42, 0.36, 1.3, 3.2);
    s.strike(0.42, 'gong', 82, 3, 0.4);
    s.air(0.42, 'low', [[0, 5200], [1, 140]], [[0, 1], [0.12, 0.55], [1.1, 0]]);
    s.choir(0.42, [note(-33), note(-21), note(-14), note(-9), note(-5)], [[0, 0], [0.05, 1], [1.2, 0.7], [2.9, 0]], { amp: 0.72 });
    [note(-33), note(-26), note(-21)].forEach((f, i) => s.tone(0.42, [[0, f], [2.4, f]], [[0, 0], [0.06, 0.2], [1.2, 0.12], [2.5, 0]], { shape: 'saw', pan: (i - 1) * 0.6, vibrato: 0.003 }));
    [0.62, 0.84].forEach((t) => s.thump(t, 130, 44, 0.16, 0.7, 2));
    s.scatter(0.6, 1.8, 20, (t, left) => s.strike(t, 'bell', note([3, 7, 10, 15][Math.floor(s.rnd() * 4)]), 0.9, 0.06 * left, { pan: s.rnd() * 1.6 - 0.8 }));
    s.hall(0.9, 0.35, 0.5);
  }),
  excard_glass: recipe('excard', 'Excard: กระจกแตก', 'ฉากของ Illusia', 'กระจกบานใหญ่ร้าวแล้วแตก', 1.9, -12, (s) => {
    [0, 0.05, 0.085].forEach((t) => s.strike(t, 'glass', 1500 + s.rnd() * 900, 0.08, 0.3, { pan: s.rnd() - 0.5 }));
    s.air(0.12, 'high', [[0, 2200], [0.15, 5200]], [[0, 1], [0.02, 0.5], [0.2, 0]]);
    s.strike(0.12, 'glass', 520, 0.4, 0.45);
    s.thump(0.12, 170, 60, 0.08, 0.6);
    shards(s, 0.13, 1.1, 55, 0.28, 1600);
    s.hall(0.8, 0.22, 0.4);
  }),
  excard_blade: recipe('excard', 'Excard: ปักดาบ', 'ฉากของ Krov Lans', 'ดาบเงินปักพื้นหิน ก้องทั้งสนามรบ', 2.1, -11, (s) => {
    bladeAir(s, 0, 0.16, 0.6, 0, 0);
    s.thump(0.14, 200, 44, 0.17, 1.1, 2.3);
    s.strike(0.14, 'steel', 293, 1.8, 0.45, { bright: 0.95 });
    s.air(0.14, 'low', [[0, 2600], [0.3, 200]], [[0, 0.7], [0.05, 0.35], [0.35, 0]]);
    s.scatter(0.2, 0.5, 9, (t, left) => s.strike(t, 'wood', 420 + s.rnd() * 900, 0.04, 0.14 * left, { pan: s.rnd() * 1.4 - 0.7 }));
    s.hall(0.78, 0.4, 0.36);
  }),
  excard_maw: recipe('excard', 'Excard: อสูรคำราม', 'ฉากของ Vera', 'ปากนรกอ้า คำรามแล้วงับ', 2.3, -10, (s) => {
    for (const [f, p] of [[58, -0.6], [61, 0.6], [87, 0]]) s.tone(0, [[0, f * 0.8], [0.35, f * 1.5], [1.1, f * 0.7]], [[0, 0], [0.25, 0.42], [0.8, 0.3], [1.15, 0]], { shape: 'saw', vibrato: 0.09, wobble: 23, pan: p });
    s.air(0, 'band', [[0, 260], [0.35, 820], [1.1, 240]], [[0, 0], [0.28, 0.8], [0.8, 0.5], [1.15, 0]], { q: 1.6, flutter: 0.85, flutterHz: 34 });
    s.choir(0.05, [note(-24), note(-23), note(-17)], [[0, 0], [0.3, 0.8], [1.1, 0]], { slide: 0.8, amp: 0.4 });
    s.thump(1.16, 190, 36, 0.2, 1.1, 2.6);
    s.strike(1.16, 'wood', 310, 0.12, 0.5);
    s.hall(0.75, 0.5, 0.36);
  }),
  excard_chime: recipe('excard', 'Excard: ระฆังฝัน', 'ฉากของ Alice', 'นาฬิกาตีบอกเวลา ในห้วงฝัน', 2.8, -14, (s) => {
    [0, 0.5].forEach((t) => s.strike(t, 'bell', note(-21), 2.2, 0.36, { soft: 0.004 }));
    [3, 10, 7, 15, 12].forEach((n, i) => s.strike(0.12 + i * 0.13, 'chime', note(n), 1.2, 0.2, { pan: i % 2 ? 0.6 : -0.6 }));
    s.choir(0.1, [note(-9), note(-2), note(2)], [[0, 0], [0.6, 0.6], [2, 0]], { vowel: 'oo', amp: 0.32 });
    s.hall(0.92, 0.25, 0.55);
  }),
  excard_slash: recipe('excard', 'Excard: ฟันอากาศ', 'จังหวะฟันในฉากแปลงร่าง', 'ใบมีดผ่านหน้าไปอย่างเร็ว', 0.9, -13, (s) => {
    bladeAir(s, 0, 0.2, 1, -0.9, 0.9);
    s.strike(0.15, 'steel', 1900, 0.5, 0.2, { pan: 0.4 });
    s.hall(0.6, 0.35, 0.28);
  }),
  excard_revert: recipe('excard', 'กลับร่างปกติ', 'หมดเวลา Excard', 'พลังค่อยๆ ดับ เหลือแต่ลมหายใจ', 2.2, -17, (s) => {
    s.choir(0, [note(-9), note(-14), note(-21)], [[0, 0], [0.1, 0.8], [1.5, 0]], { vowel: 'oh', slide: 0.76, amp: 0.4 });
    [7, 3, -2, -9].forEach((n, i) => s.strike(0.04 + i * 0.17, 'bell', note(n), 1, 0.15, { pan: (1.5 - i) * 0.4 }));
    s.air(0.2, 'band', [[0, 1500], [1.3, 320]], [[0, 0], [0.4, 0.24], [1.4, 0]], { q: 1.3 });
    s.hall(0.8, 0.45, 0.42);
  }),

  // ----- End of the match -----
  finisher: recipe('end', 'ตีปิดเกม', 'การโจมตีสุดท้ายที่ชนะ', 'อากาศหายไปชั่วขณะ แล้วโลกถล่ม', 3.6, -7, (s) => {
    s.backwards(0.2, 0.2, 0.9, (r) => r.air(0, 'band', [[0, 6000], [0.18, 700]], [[0, 1], [0.18, 0]], { q: 1 }));
    s.thump(0.21, 240, 41, 0.45, 1.4, 3.4);
    s.air(0.21, 'high', [[0, 1400], [0.1, 3200]], [[0, 1], [0.02, 0.5], [0.14, 0]]);
    s.strike(0.21, 'steel', 196, 2.2, 0.4, { bright: 0.85 });
    s.strike(0.21, 'gong', 65, 3, 0.45);
    s.air(0.22, 'low', [[0, 4200], [1.8, 90]], [[0, 1], [0.2, 0.6], [1.9, 0]], { flutter: 0.3 });
    s.scatter(0.4, 1.6, 26, (t, left) => s.strike(t, 'wood', 180 + s.rnd() * 600, 0.07, 0.2 * left, { pan: s.rnd() * 1.8 - 0.9 }));
    s.hall(0.88, 0.45, 0.42);
  }),
  victory: recipe('end', 'ชนะ', 'ป้าย VICTORY', 'แตรประโคมสามจังหวะ คณะประสานเสียงรับ', 4.2, -11, (s) => {
    const brass = (t: number, notes: number[], d: number) =>
      notes.forEach((n, i) => {
        s.choir(t, [note(n)], [[0, 0], [0.035, 1], [d * 0.5, 0.75], [d, 0]], { vowel: 'ah', amp: 0.2, wide: 0.25 + i * 0.2 });
        s.tone(t, [[0, note(n - 12) * 0.985], [0.05, note(n - 12)], [d, note(n - 12)]], [[0, 0], [0.04, 0.12], [d * 0.6, 0.08], [d, 0]], { shape: 'saw', pan: (i - 1) * 0.5 });
      });
    brass(0, [-14, -10, -7], 0.22);
    brass(0.2, [-14, -10, -7], 0.22);
    brass(0.4, [-9, -5, -2], 0.5);
    brass(0.85, [-7, -2, 2, 5], 2.2);
    [0, 0.2, 0.4, 0.85].forEach((t, i) => s.thump(t, 130, 55, 0.16, 0.5 + i * 0.12, 2));
    s.choir(0.85, [note(-26), note(-14), note(-10), note(-7), note(-2)], [[0, 0], [0.15, 0.9], [1.4, 0.7], [2.7, 0]], { amp: 0.5 });
    s.scatter(0.9, 1.8, 22, (t, left) => s.strike(t, 'bell', note([10, 14, 17, 22][Math.floor(s.rnd() * 4)]), 0.8, 0.07 * left, { pan: s.rnd() * 1.6 - 0.8 }), 1.2);
    s.hall(0.84, 0.35, 0.42);
  }),
  defeat: recipe('end', 'แพ้', 'ป้าย DEFEAT', 'ระฆังเศร้าตีช้าๆ เสียงจมหายในหมอก', 4, -13, (s) => {
    [0, 1.1].forEach((t, i) => s.strike(t, 'bell', note(-21), 2.6, 0.4 - i * 0.12, { soft: 0.004, bright: 0.8 }));
    s.choir(0.05, [note(-21), note(-18), note(-14)], [[0, 0], [0.5, 0.7], [1.6, 0.4], [3.2, 0]], { vowel: 'oh', slide: 0.89, amp: 0.46 });
    [-2, -4, -6, -9].forEach((n, i) => s.pluck(0.35 + i * 0.42, note(n - 12), 1.8, 0.5, { pan: (i - 1.5) * 0.3, dull: 0.7 }));
    s.air(0, 'band', [[0, 420], [1.6, 700], [3.4, 260]], [[0, 0], [1.2, 0.12], [3.5, 0]], { q: 1.6 });
    s.hall(0.9, 0.5, 0.5);
  }),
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
