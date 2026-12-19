// The sounds the game plays, chosen by the owner to sit inside the battle music. Do not change a chosen one.
// The music (measured): 180 BPM, centred on D with F and F# both in use, falling drums at 60 to 200 Hz,
// long strings with vibrato, plucked runs, and very little above 3 kHz. So new sounds use only D E G A C,
// a darker top and lower levels.
import { n, Palette, recipe, render, renderSound, Sound, SoundId, SoundRecipe, SoundTake } from './sfx-synth';

const SCALE = [0, 2, 5, 7, 10];
/** Drums, strings and plucks, like the instruments in the music. */
const BAND: Palette = { scale: SCALE, presence: 0.6, room: 0.13, level: -3 };
/** A sound from sfx-synth.ts, retuned and softened. */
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

/** Made new for the music. */
const BAND_SOUNDS = {
  soul: recipe('card', 'ได้ Soul', 'สายดีดไล่ขึ้นสามโน้ต', 0.75, -20, (s) => {
    pluckRun(s, 0, [12, 17, 24], S16, 0.6, 0.14);
    strings(s, 0, [0], [[0, 0], [0.18, 0.35], [0.5, 0]], 1800);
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
  crack: recipe('battle', 'ยูนิตถูกทำลาย', 'กลองแตก เศษร่วง สายรูดลง', 1.15, -12, (s) => {
    drum(s, 0, 0.6);
    for (let i = 0; i < 14; i++) {
      const x = s.rnd() ** 1.5;
      s.noise(0.02 + x * 0.45, 'band', [[0, 1500 + s.rnd() * 2000], [0.03, 1100]], [[0, 0.95 * (1 - x * 0.75)], [0.03, 0]], 2.4);
    }
    strings(s, 0.03, [-12, 0], [[0, 0.7], [0.25, 0.5], [0.85, 0]], 2200, [1, 0.5]);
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
  defeat: recipe('special', 'แพ้', 'เครื่องสายถอยลงสามขั้น', 2.9, -14, (s) => {
    [[0, [-12, 0, 7], 0.6], [S16 * 6, [-14, -2, 5], 0.6], [S16 * 12, [-19, -7, 0], 1.7]].forEach(([at, notes, len]) => {
      drum(s, at as number, 0.6, 0.7);
      strings(s, at as number, notes as number[], [[0, 0.4], [0.1, 0.9], [(len as number) * 0.5, 0.6], [len as number, 0]], 1900);
    });
  }),
  stat_down: recipe('stat', 'พลัง/เลือดลด', 'เครื่องสายรูดลง', 0.95, -17, (s) => {
    strings(s, 0, [7, 12], [[0, 0.8], [0.35, 0.6], [0.8, 0]], 2600, [1, 0.5]);
    drum(s, S16 * 4, 0.1, 0.5);
  }),
  swing: recipe('battle', 'พุ่งโจมตี', 'ลมวูบกับสายรูดขึ้น (ปะทะที่ 0.4 วินาที)', 0.55, -18, (s) => {
    s.noise(0.06, 'band', [[0, 500], [0.33, 3200]], [[0, 0], [0.3, 1], [0.35, 0]], 1.1);
    strings(s, 0.1, [0, 7], [[0, 0], [0.26, 0.6], [0.31, 0]], 3000, [0.5, 1]);
  }),
  phenomenon: recipe('special', 'Phenomenon', 'กลองลึก เครื่องสายสั่นลึกลับ', 1.9, -13, (s) => {
    drum(s, 0, 0.9, 0.9);
    strings(s, 0, [-12, -10, -5, 2], [[0, 0.2], [0.35, 0.9], [0.8, 0.6], [1.6, 0]], 2200, [0.944, 1]);
    [26, 19, 22, 14].forEach((k, i) => pluck(s, S16 * (2 + i * 2), k, 0.4, 0.22, i % 2 ? 0.6 : -0.6));
  }),
} satisfies Partial<Record<SoundId, SoundRecipe>>;

/** Kept as first approved. The last three wait for a pick from OPTIONS. */
const UNCHANGED = new Set<SoundId>(['draw', 'discard', 'place', 'turn']);

export function renderGameSound(id: SoundId, variation = 0, rate = 44100): SoundTake {
  if (id in BAND_SOUNDS) return render(BAND_SOUNDS[id as keyof typeof BAND_SOUNDS], `${id}-band`, variation, rate, BAND);
  return renderSound(id, variation, rate, UNCHANGED.has(id) ? null : TUNED);
}

/** NOT USED BY THE GAME: waiting for the owner to pick one of each. */
export const OPTIONS = {
  discard: [
    recipe('card', 'ปัดเร็ว', 'แนวเดียวกับเสียงจั่วการ์ดที่ชอบ แต่ปัดลง', 0.45, -18, (s) => {
      s.noise(0, 'band', [[0, 5200], [0.15, 1000]], [[0, 0], [0.03, 1], [0.17, 0]], 1.3);
      s.snap(0.14, 0.4, 3600, 0.025).sub(0.14, 170, 80, 0.035, 0.6);
      pluck(s, 0.14, 7, 0.3, 0.06);
    }),
    recipe('card', 'สลายเป็นละออง', 'สายดีดร่วงลงสามโน้ต แนวเดียวกับได้ Soul ที่ชอบ', 0.8, -18, (s) => {
      brush(s, 0, 3400, 1200, 0.3, 0.6);
      pluckRun(s, 0.03, [24, 17, 12], S16, 0.55, 0.13);
      strings(s, 0.03, [0], [[0, 0.3], [0.2, 0.25], [0.5, 0]], 1800, [1, 0.749]);
    }),
    recipe('card', 'ถูกดูดลงหลุม', 'ลมม้วนลงแล้วหายไป', 0.6, -17, (s) => {
      s.noise(0, 'band', [[0, 3000], [0.36, 260]], [[0, 0.3], [0.2, 1], [0.4, 0]], 1.8);
      strings(s, 0, [0, 7], [[0, 0.2], [0.18, 0.7], [0.4, 0]], 2600, [1, 0.45]);
      s.sub(0.3, 110, 55, 0.04, 0.7);
    }),
  ],
  place: [
    recipe('card', 'วางการ์ดหนักๆ', 'ตบลงโต๊ะแน่นๆ สั้น ไม่มีโน้ต', 0.5, -13, (s) => {
      s.snap(0, 0.8, 3200, 0.035).sub(0, 230, 62, 0.1, 1.3, 2.6);
      s.noise(0, 'band', [[0, 2400], [0.1, 600]], [[0, 1.6], [0.03, 0.8], [0.13, 0]], 0.9);
      s.noise(0.01, 'low', [[0, 900], [0.2, 160]], [[0, 0.8], [0.22, 0]]);
    }),
    recipe('card', 'เรียกออกมา', 'ตบลงแล้วแสงวาบขึ้น แนวเดียวกับร่ายเวทที่ชอบ', 1.1, -14, (s) => {
      s.sub(0, 220, 58, 0.09, 1.1, 2.2).noise(0, 'band', [[0, 2800], [0.12, 700]], [[0, 1.3], [0.04, 0.6], [0.15, 0]], 0.9);
      strings(s, 0.04, [0, 7, 14], [[0, 0.2], [0.22, 0.8], [0.8, 0]], 3000, [0.89, 1]);
      pluckRun(s, 0.08, [12, 19, 24], S16 / 1.5, 0.4, 0.15);
    }),
    recipe('card', 'พลังลงพื้น', 'กระแทกแล้วคลื่นพลังแผ่ออก แนวเดียวกับโจมตีหนัก', 0.95, -13, (s) => {
      s.snap(0, 0.7, 3000, 0.05).sub(0, 240, 50, 0.16, 1.2, 2.8);
      s.saw(0, [n(-12), n(-5)], [[0, 0.9], [0.12, 0.6], [0.5, 0]], [[0, 5200], [0.45, 300]], { bend: [[0, 2], [0.06, 1]], detune: 18 });
      s.noise(0.02, 'low', [[0, 2600], [0.6, 160]], [[0, 0.8], [0.18, 0.5], [0.7, 0]]);
    }),
  ],
  turn: [
    recipe('card', 'ระฆังทุ้ม', 'ระฆังนุ่มๆ หนึ่งที บอกว่าถึงตาแล้ว', 1.3, -19, (s) => {
      [[0, 0.5, 0.3], [12, 0.3, 0.22], [19, 0.16, 0.14], [26, 0.08, 0.08]].forEach(([k, a, d]) => s.spark(0, n(k), d, a, { ratio: 1, bite: 0.5 }));
      s.sub(0, 120, 73, 0.1, 0.5);
    }),
    recipe('card', 'พลิกเข้าเทิร์น', 'ลมวูบแล้วสายดีดสองโน้ตขึ้น', 0.85, -18, (s) => {
      brush(s, 0, 700, 3600, 0.2, 0.9);
      pluck(s, S16 * 2, 12, 0.6, 0.12, -0.3);
      pluck(s, S16 * 3, 19, 0.65, 0.2, 0.3);
      s.sub(S16 * 2, 150, 73, 0.06, 0.6);
    }),
    recipe('card', 'ชาร์จพร้อมสู้', 'เครื่องสายปาดขึ้นแล้วหยุดฉับ', 0.75, -18, (s) => {
      strings(s, 0, [0, 7], [[0, 0.1], [0.3, 0.9], [0.36, 0.5], [0.6, 0]], 3200, [0.667, 1]);
      s.noise(0, 'band', [[0, 600], [0.32, 3200]], [[0, 0], [0.3, 0.6], [0.36, 0]], 1.2);
      s.sub(S16 * 4, 180, 73, 0.07, 0.9).snap(S16 * 4, 0.35, 3000, 0.03);
    }),
  ],
} satisfies Partial<Record<SoundId, SoundRecipe[]>>;
export type OptionId = keyof typeof OPTIONS;

export const renderOption = (id: OptionId, option: number, variation = 0, rate = 44100): SoundTake =>
  render(OPTIONS[id][option], `${id}-opt${option}`, variation, rate, BAND);
