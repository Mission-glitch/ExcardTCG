// Two sound sets made to sit inside the battle music. NOT USED BY THE GAME: waiting for the owner to choose.
// The music (measured): 180 BPM, centred on D with F and F# both in use, falling drums at 60 to 200 Hz,
// long strings with vibrato, plucked runs, and very little above 3 kHz. The old sounds fought it with bright
// digital sparks, thirds and free pitches. Both sets therefore use only D E G A C, a darker top and lower levels.
import { n, Palette, recipe, render, renderSound, Sound, SoundId, SoundRecipe, SoundTake } from './sfx-synth';

const SCALE = [0, 2, 5, 7, 10];
/** Set A: drums, strings and plucks, like the instruments in the music. */
const BAND: Palette = { scale: SCALE, presence: 0.6, room: 0.13, level: -3 };
/** Set B: the sounds already in the game, retuned and softened. */
const TUNED: Palette = { scale: SCALE, presence: 0.35, room: 0.1, level: -4, ratio: 2 };

/** One sixteenth at the tempo of the music. */
const S16 = 0.0832;

/** The falling drum of the music; size 0 to 1. */
function drum(s: Sound, at: number, size: number, amp = 1): void {
  s.sub(at, 250 - size * 40, 72 - size * 22, 0.07 + size * 0.15, 1.25 * amp, 1.6 + size);
  s.noise(at, 'band', [[0, 1500 - size * 300], [0.09 + size * 0.1, 320]], [[0, 1.1 * amp], [0.03, 0.5 * amp], [0.12 + size * 0.16, 0]], 0.8);
  s.noise(at, 'band', [[0, 2600], [0.03, 1800]], [[0, 0.5 * amp], [0.035, 0]], 0.9);
}

/** Bowed strings with vibrato. `bend` is the pitch at the start and end of the note. */
function strings(s: Sound, at: number, notes: number[], loud: [number, number][], top: number, bend: [number, number] = [1, 1]): void {
  const dur = loud[loud.length - 1][0];
  const peak = loud.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const steps = Math.max(2, Math.ceil(dur / 0.04));
  const wave: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * dur;
    const x = Math.min(1, t / Math.max(0.05, dur * 0.7));
    return [t, bend[0] * Math.pow(bend[1] / bend[0], x) * (1 + 0.005 * Math.min(1, t * 4) * Math.sin(t * 36))];
  });
  s.saw(at, notes.map(n), loud, [[0, top * 0.35], [Math.max(0.02, peak), top], [dur, top * 0.3]], { bend: wave, detune: 9, voices: 5, q: 0.75 });
}

/** A plucked string: soft body with a short wooden front. */
function pluck(s: Sound, at: number, k: number, amp: number, decay = 0.11, pan = 0): void {
  s.spark(at, n(k), decay, amp, { pan, ratio: 1, bite: 1.5 });
  s.spark(at, n(k), decay * 0.3, amp * 0.35, { pan, ratio: 3, bite: 1.1 });
}

const pluckRun = (s: Sound, at: number, notes: number[], step: number, amp: number, decay = 0.11) =>
  notes.forEach((k, i) => pluck(s, at + i * step, k, amp * (0.75 + (0.25 * i) / notes.length), decay, i % 2 ? 0.4 : -0.4));

/** Cloth, card and air. */
const brush = (s: Sound, at: number, from: number, to: number, dur: number, amp: number) =>
  s.noise(at, 'band', [[0, from], [dur, to]], [[0, 0], [dur * 0.6, amp], [dur, 0]], 1);

const made: Record<SoundId, SoundRecipe> = {
  tap: recipe('card', 'กดปุ่ม', 'เคาะไม้เบาๆ', 0.22, -26, (s) => {
    s.noise(0, 'band', [[0, 1900], [0.03, 900]], [[0, 0.8], [0.035, 0]], 1.4).sub(0, 240, 150, 0.018, 0.5);
    pluck(s, 0, 12, 0.25, 0.03);
  }),
  draw: recipe('card', 'จั่วการ์ด', 'ปัดการ์ด แล้วดีดสายหนึ่งที', 0.5, -22, (s) => {
    brush(s, 0, 800, 3000, 0.16, 0.9);
    pluck(s, 0.14, 12, 0.6, 0.08);
  }),
  discard: recipe('card', 'ทิ้งการ์ด', 'ปัดลง แล้ววางทุ้มๆ', 0.55, -21, (s) => {
    brush(s, 0, 2800, 500, 0.24, 0.9);
    drum(s, 0.2, 0.05, 0.6);
    pluck(s, 0.2, 0, 0.35, 0.08);
  }),
  place: recipe('card', 'ลงยูนิต', 'กลองหนึ่งทีกับเครื่องสายรับ', 0.9, -14, (s) => {
    drum(s, 0, 0.35);
    strings(s, 0.01, [-12, -5, 0], [[0, 0.5], [0.05, 0.8], [0.25, 0.4], [0.65, 0]], 2400);
    pluck(s, 0.02, 12, 0.35, 0.16);
  }),
  turn: recipe('card', 'เริ่มเทิร์น', 'กลองสองทีกับสายดีด', 0.95, -19, (s) => {
    drum(s, 0, 0.1, 0.6);
    drum(s, S16 * 2, 0.3);
    strings(s, S16 * 2, [-5, 2], [[0, 0.3], [0.1, 0.6], [0.6, 0]], 2000);
    pluck(s, S16 * 2, 14, 0.4, 0.18);
  }),
  soul: recipe('card', 'ได้ Soul', 'สายดีดไล่ขึ้นสามโน้ต', 0.75, -20, (s) => {
    pluckRun(s, 0, [12, 17, 24], S16, 0.6, 0.14);
    strings(s, 0, [0], [[0, 0], [0.18, 0.35], [0.5, 0]], 1800);
  }),
  soulbreak: recipe('card', 'Soulbreak (SB)', 'กลองกระแทก แล้วสายดีดพุ่งขึ้น', 1.2, -15, (s) => {
    drum(s, 0, 0.45);
    pluckRun(s, S16, [0, 5, 7, 12, 17, 19, 24], S16 / 1.5, 0.6, 0.12);
    strings(s, S16, [-12, -5], [[0, 0.1], [0.38, 0.8], [0.8, 0]], 2800, [0.75, 1]);
    drum(s, S16 * 6, 0.2, 0.7);
  }),

  power_up: recipe('stat', 'เพิ่มพลัง', 'เครื่องสายไต่ขึ้น กลองรับตอนจบ', 1.25, -15, (s) => {
    strings(s, 0, [-12, -5, 0], [[0, 0.2], [0.48, 0.9], [0.62, 0.6], [1.05, 0]], 3400, [0.749, 1]);
    pluckRun(s, 0, [0, 5, 7, 12, 17, 19], S16, 0.55, 0.12);
    drum(s, S16 * 6, 0.35, 0.9);
    pluck(s, S16 * 6, 24, 0.5, 0.2);
  }),
  hp_up: recipe('stat', 'เพิ่ม/ฟื้นเลือด', 'พิณไล่ขึ้นนุ่มๆ', 1.3, -17, (s) => {
    pluckRun(s, 0, [7, 12, 14, 19, 24], S16, 0.55, 0.22);
    strings(s, 0, [0, 7, 14], [[0, 0], [0.4, 0.55], [1.1, 0]], 1800);
  }),
  stat_down: recipe('stat', 'พลัง/เลือดลด', 'เครื่องสายรูดลง', 0.95, -17, (s) => {
    strings(s, 0, [7, 12], [[0, 0.8], [0.35, 0.6], [0.8, 0]], 2600, [1, 0.5]);
    drum(s, S16 * 4, 0.1, 0.5);
  }),

  swing: recipe('battle', 'พุ่งโจมตี', 'ลมวูบกับสายรูดขึ้น (ปะทะที่ 0.4 วินาที)', 0.55, -18, (s) => {
    s.noise(0.06, 'band', [[0, 500], [0.33, 3200]], [[0, 0], [0.3, 1], [0.35, 0]], 1.1);
    strings(s, 0.1, [0, 7], [[0, 0], [0.26, 0.6], [0.31, 0]], 3000, [0.5, 1]);
  }),
  hit: recipe('battle', 'โจมตีโดน', 'กลองแน่นๆ กับเสียงไม้แตกสั้นๆ', 0.65, -13, (s) => {
    drum(s, 0, 0.25);
    s.noise(0, 'band', [[0, 3400], [0.1, 1500]], [[0, 1.2], [0.03, 0.5], [0.11, 0]], 0.8);
    strings(s, 0, [-12, 0], [[0, 0.8], [0.06, 0.5], [0.22, 0]], 3000);
    for (let i = 0; i < 4; i++) s.noise(0.03 + i * 0.03 + s.rnd() * 0.01, 'band', [[0, 2800 - i * 300], [0.02, 1600]], [[0, 0.7 - i * 0.12], [0.022, 0]], 2.2);
  }),
  heavy: recipe('battle', 'โจมตีโดนหนัก', 'กลองใหญ่กับเครื่องสายกระแทก', 1.3, -9, (s) => {
    drum(s, 0, 1, 1.1);
    s.noise(0, 'band', [[0, 3000], [0.25, 700]], [[0, 1.4], [0.05, 0.7], [0.3, 0]], 0.7);
    strings(s, 0, [-24, -12, -5], [[0, 1], [0.12, 0.7], [0.75, 0]], 3000);
    s.noise(0.05, 'low', [[0, 1600], [0.8, 120]], [[0, 0.7], [0.2, 0.5], [1, 0]]);
  }),
  block: recipe('battle', 'รับแทน', 'โล่ไม้รับแรง แล้วสายดีดกระเด็น', 0.85, -13, (s) => {
    drum(s, 0, 0.15);
    s.noise(0, 'band', [[0, 2300], [0.12, 1300]], [[0, 1.4], [0.04, 0.6], [0.14, 0]], 2);
    pluckRun(s, 0.04, [12, 19, 24], S16 / 2, 0.7, 0.16);
  }),
  crack: recipe('battle', 'ยูนิตถูกทำลาย', 'กลองแตก เศษร่วง สายรูดลง', 1.15, -12, (s) => {
    drum(s, 0, 0.6);
    for (let i = 0; i < 14; i++) {
      const x = s.rnd() ** 1.5;
      s.noise(0.02 + x * 0.45, 'band', [[0, 1500 + s.rnd() * 2000], [0.03, 1100]], [[0, 0.95 * (1 - x * 0.75)], [0.03, 0]], 2.4);
    }
    strings(s, 0.03, [-12, 0], [[0, 0.7], [0.25, 0.5], [0.85, 0]], 2200, [1, 0.5]);
  }),
  check: recipe('battle', 'ดาเมจเช็ค', 'พลิกการ์ด แล้วกลองทุ้มลุ้นๆ', 1, -14, (s) => {
    brush(s, 0, 900, 2800, 0.13, 0.9);
    drum(s, 0.11, 0.6);
    strings(s, 0.11, [-24, -12], [[0, 0.5], [0.08, 0.8], [0.7, 0]], 1500);
    pluck(s, 0.11, 7, 0.4, 0.14);
  }),
  finisher: recipe('battle', 'ตีปิดเกม', 'กลองใหญ่สองทีกับเครื่องสายเต็มวง', 2.3, -8, (s) => {
    s.noise(0, 'band', [[0, 600], [0.2, 3600]], [[0, 0], [0.18, 1], [0.21, 0]], 1);
    drum(s, 0.21, 1, 1.2);
    s.noise(0.21, 'band', [[0, 3200], [0.5, 600]], [[0, 1.5], [0.08, 0.7], [0.6, 0]], 0.7);
    strings(s, 0.21, [-24, -12, -5, 0], [[0, 1.1], [0.4, 0.8], [1.7, 0]], 3400);
    drum(s, 0.21 + S16 * 4, 0.8, 0.7);
    s.noise(0.25, 'low', [[0, 1800], [1.5, 110]], [[0, 0.8], [0.4, 0.5], [1.7, 0]]);
  }),

  spell: recipe('special', 'ร่ายเวท', 'สายดีดวนขึ้น แล้วเครื่องสายบาน', 1.5, -14, (s) => {
    pluckRun(s, 0, [0, 7, 12, 14, 19, 24], 0.065, 0.5, 0.12);
    brush(s, 0, 500, 3000, 0.42, 0.6);
    drum(s, 0.39, 0.35, 0.8);
    strings(s, 0.39, [0, 7, 14], [[0, 0.4], [0.12, 0.9], [0.95, 0]], 3000);
    pluck(s, 0.39, 26, 0.35, 0.25);
  }),
  quick: recipe('special', 'เวท Quick', 'สายกระชากสั้นๆ กับกลองเบา', 0.75, -14, (s) => {
    drum(s, 0, 0.15, 0.9);
    strings(s, 0, [12, 19], [[0, 1], [0.07, 0.6], [0.3, 0]], 3800, [1.5, 1]);
    pluckRun(s, S16, [19, 24], S16, 0.5, 0.12);
  }),
  phenomenon: recipe('special', 'Phenomenon', 'กลองลึก เครื่องสายสั่นลึกลับ', 1.9, -13, (s) => {
    drum(s, 0, 0.9, 0.9);
    strings(s, 0, [-12, -10, -5, 2], [[0, 0.2], [0.35, 0.9], [0.8, 0.6], [1.6, 0]], 2200, [0.944, 1]);
    [26, 19, 22, 14].forEach((k, i) => pluck(s, S16 * (2 + i * 2), k, 0.4, 0.22, i % 2 ? 0.6 : -0.6));
  }),
  excard: recipe('special', 'แปลงร่าง Excard', 'เครื่องสายไต่ขึ้น แล้วระเบิดเต็มวง (ที่ 0.42 วินาที)', 2.7, -8, (s) => {
    strings(s, 0, [-12, -5], [[0, 0.15], [0.39, 1], [0.42, 0]], 3800, [0.5, 1]);
    s.noise(0, 'band', [[0, 400], [0.4, 3600]], [[0, 0], [0.38, 1], [0.42, 0]], 1);
    drum(s, 0.42, 1, 1.2);
    s.noise(0.42, 'band', [[0, 3400], [0.6, 600]], [[0, 1.4], [0.1, 0.7], [0.8, 0]], 0.7);
    strings(s, 0.42, [-24, -12, -5, 0, 7, 12], [[0, 1.1], [0.5, 0.85], [2.1, 0]], 3800);
    drum(s, 0.42 + S16 * 4, 0.6, 0.7);
    drum(s, 0.42 + S16 * 8, 0.8, 0.7);
    pluckRun(s, 0.42 + S16 * 2, [12, 17, 19, 24, 26, 31], S16, 0.4, 0.2);
  }),
  victory: recipe('special', 'ชนะ', 'กลองรัว แล้วเครื่องสายประกาศชัย', 2.6, -11, (s) => {
    drum(s, 0, 0.5, 0.8);
    drum(s, S16 * 2, 0.5, 0.8);
    drum(s, S16 * 4, 1);
    strings(s, 0, [-5, 2], [[0, 0.8], [0.2, 0.6], [0.36, 0]], 3000);
    strings(s, S16 * 4, [-24, -12, 0, 7, 12], [[0, 0.8], [0.15, 1.1], [0.8, 0.8], [2, 0]], 3800);
    pluckRun(s, S16 * 4, [12, 19, 24, 31, 24, 19], S16 * 2, 0.4, 0.22);
  }),
  defeat: recipe('special', 'แพ้', 'เครื่องสายถอยลงสามขั้น', 2.9, -14, (s) => {
    [[0, [-12, 0, 7], 0.6], [S16 * 6, [-14, -2, 5], 0.6], [S16 * 12, [-19, -7, 0], 1.7]].forEach(([at, notes, len]) => {
      drum(s, at as number, 0.6, 0.7);
      strings(s, at as number, notes as number[], [[0, 0.4], [0.1, 0.9], [(len as number) * 0.5, 0.6], [len as number, 0]], 1900);
    });
  }),
};

export const SETS = {
  A: { name: 'กลองกับเครื่องสาย', what: 'ทำใหม่หมดด้วยเสียงแนวเดียวกับเครื่องดนตรีในเพลง' },
  B: { name: 'เสียงเดิมปรับเข้าเพลง', what: 'จังหวะเดิมที่คุณเคยเลือก แต่จูนโน้ตให้ตรงเพลง แหลมน้อยลง และเบาลง' },
} as const;
export type SetId = keyof typeof SETS;
export const WHAT_A = made;

export const renderFromSet = (set: SetId, id: SoundId, variation = 0, rate = 44100): SoundTake =>
  set === 'A' ? render(made[id], `${id}-band`, variation, rate, BAND) : renderSound(id, variation, rate, TUNED);
