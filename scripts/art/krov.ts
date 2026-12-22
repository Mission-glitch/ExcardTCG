// Krov's deck: the silver army at dawn. Silver plate with gold trim, forest-green cloaks, dust and spears.
import { c, crease, e, eyes, flame, g, limb, line, move, p, seeded, star, type Layer, type Mat, type Palette, type Scene } from './kit';

// ===== COLOURS =====
const WARM: Palette = { sky: ['#2b2036', '#cf7a30', '#2a1712'], glow: '#ffae45', light: '#fff1d0', dark: '#1d1212' };
const GOLDEN: Palette = { sky: ['#5a2f1c', '#e0953a', '#33190e'], glow: '#ffc65c', light: '#fff6dc', dark: '#21130c' };
const EMBER: Palette = { sky: ['#1d1320', '#b0481f', '#210d0a'], glow: '#ff8b38', light: '#ffeccb', dark: '#1a0c0c' };
const COOL: Palette = { sky: ['#0f1c38', '#6487ab', '#121c2e'], glow: '#a6d4ff', light: '#f5fbff', dark: '#0c1424' };
const COOL_DAWN: Palette = { sky: ['#152344', '#8d93a8', '#1c1f30'], glow: '#ffd9a0', light: '#f8fbff', dark: '#0e1526' };
const PALE: Palette = { sky: ['#232c3c', '#97a5b6', '#1c222e'], glow: '#dbe8f5', light: '#ffffff', dark: '#10151f' };

const GREEN = '#1f5a3d';
const DEEP_GREEN = '#163f2c';
const SILVER = '#9eabc0';
const MAIL = '#525c70';

const L = (svg: string, m: Mat, more: Partial<Layer> = {}): Layer => ({ svg, m, ...more });
const at = (layers: Layer[], x: number, y: number, s = 1, turn = 0, flip = false): Layer[] =>
  move(layers, `translate(${x} ${y}) rotate(${turn}) scale(${flip ? -s : s} ${s})`);
const trim = (d: string, w = 4): Layer => L(line(d, w), 'gold', { puff: 2 });

// ===== ARMOUR =====
type P2 = [number, number];
/** An angular plate from one point to another. */
function plate([x1, y1]: P2, [x2, y2]: P2, w1: number, w2: number): string {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const q = (t: number, w: number) => `${(x1 + ux * len * t - uy * w).toFixed(1)} ${(y1 + uy * len * t + ux * w).toFixed(1)}`;
  return p(`M${q(0, w1 * 0.7)}L${q(0.18, w1)}L${q(0.85, w2)}L${q(1, w2 * 1.15)}L${q(1.04, 0)}L${q(1, -w2 * 1.15)}L${q(0.85, -w2)}L${q(0.18, -w1)}L${q(0, -w1 * 0.7)}Z`);
}
/** Shoulder to elbow to wrist, in plate, with a closed gauntlet at the end. */
function arm(a: P2, b: P2, w: P2, size = 1, hand = true): Layer[] {
  const turn = (Math.atan2(w[1] - b[1], w[0] - b[0]) * 180) / Math.PI;
  const out = [
    L(limb([a[0], a[1], 20 * size], [b[0], b[1], 17 * size], [w[0], w[1], 12 * size]), 'steel', { color: MAIL, puff: 8 }),
    L(plate(a, b, 26 * size, 20 * size), 'steel', { color: SILVER, puff: 9, fold: crease(a[0], a[1], b[0], b[1], 3, 5 * size) }),
    L(plate(b, w, 23 * size, 15 * size), 'steel', { color: SILVER, puff: 8, fold: crease(b[0], b[1], w[0], w[1], -3, 4 * size) }),
    L(g(p('M-22 0L-9 -24L13 -21L24 0L13 21L-9 24Z'), `translate(${b[0]} ${b[1]}) rotate(${turn}) scale(${size})`), 'gold', { puff: 6 }),
  ];
  if (hand)
    out.push(
      L(g(p('M-12 -15L2 -18L18 -14L22 0L18 14L2 17L-12 14Z'), `translate(${w[0]} ${w[1]}) rotate(${turn}) scale(${size})`), 'steel', {
        color: '#7f8ba0', puff: 6,
        fold: g(line('M2 -8L20 -8M3 0L22 0M2 8L20 8', 2.6), `translate(${w[0]} ${w[1]}) rotate(${turn}) scale(${size})`),
      })
    );
  return out;
}
const PAULDRON: Layer[] = [
  L(p('M-40 34L-46 60L-10 54L26 56L38 34Z'), 'steel', { color: '#8390a6', puff: 6 }),
  L(p('M-46 12L-48 40L-8 34L34 40L46 14Z'), 'steel', { color: SILVER, puff: 7 }),
  L(p('M-50 18L-44 -14L-18 -36L14 -36L42 -14L50 14L16 8L-14 10Z'), 'steel', { color: '#aab6c8', puff: 11 }),
  trim('M-49 17L-14 9L16 7L49 13', 4.5),
];
const CUIRASS: Layer[] = [
  L(p('M-60 -52L-26 -70L26 -70L60 -52L68 4L46 62L0 78L-46 62L-68 4Z'), 'steel', { color: SILVER, puff: 20, fold: crease(0, -62, 0, 76, 0, 6) + crease(-58, 14, -4, 44, 10, 7) + crease(58, 14, 4, 44, -10, 7) }),
  trim('M-52 -54L-18 -34L0 -14L18 -34L52 -54', 5),
  L(p('M0 -24L12 -6L0 22L-12 -6Z'), 'gold', { puff: 5 }),
];
/** Mail collar from the chest up into the helm. */
const neck = (x1: number, y1: number, x2: number, y2: number, w = 30): Layer =>
  L(plate([x1, y1], [x2, y2], w * 1.25, w * 0.8), 'steel', { color: MAIL, puff: 9, fold: crease(x1 - w * 0.6, y1, x2 - w * 0.3, y2, 0, 5) + crease(x1 + w * 0.6, y1, x2 + w * 0.3, y2, 0, 5) });
const FAULD: Layer[] = [
  L(p('M-46 58L46 58L58 150L20 168L0 200L-20 168L-58 150Z'), 'cloth', { color: GREEN, puff: 10, fold: crease(-18, 80, -26, 164, 3, 9) + crease(18, 80, 26, 164, -3, 9) }),
  L(p('M-48 56L48 56L62 92L36 88L0 100L-36 88L-62 92Z'), 'steel', { color: '#8592a8', puff: 8 }),
  L(p('M-60 88L-34 84L-20 134L-66 140Z') + p('M60 88L34 84L20 134L66 140Z'), 'steel', { color: SILVER, puff: 8 }),
  L(p('M-50 50L50 50L53 63L-53 63Z'), 'leather', { puff: 4 }),
];

// ===== HELMS (middle at 0,0; about 120 high) =====
/** Seen from the side, looking right. */
const SALLET: Layer[] = [
  L(p('M10 6L54 -4L68 12L52 38L26 52L-14 50L-16 20Z'), 'steel', { color: '#7f8ca2', puff: 8, fold: line('M34 20L52 18M32 28L48 28', 3) }),
  L(p('M-6 4L58 -10L62 2L0 16Z'), 'shadow', { puff: 3 }),
  L(p('M-44 14L-48 -16L-32 -46L2 -60L32 -46L46 -20L50 -6L8 4L-10 24L-72 38Z'), 'steel', { color: '#a9b5c8', puff: 15 }),
  trim('M-71 37L-10 23L8 3L50 -7', 4),
  trim('M-44 -20L-30 -45L2 -58L31 -44L44 -20', 3.5),
];
const GREAT_HELM: Layer[] = [
  L(p('M-34 -46L0 -60L34 -46L44 26L24 56L0 68L-24 56L-44 26Z'), 'steel', { color: '#9ba8bd', puff: 15, fold: line('M14 28L26 26M14 37L25 35M-14 28L-26 26M-14 37L-25 35', 3.5) }),
  L(p('M-36 -2L-7 2L-7 11L-36 6Z') + p('M36 -2L7 2L7 11L36 6Z'), 'shadow', { puff: 2 }),
  L(p('M-5 -58L5 -58L6 -13L39 -17L40 -6L6 -2L5 64L-5 64L-6 -2L-40 -6L-39 -17L-6 -13Z'), 'gold', { puff: 3 }),
];
/** Turned a little to the right, with a T-shaped opening. */
const BARBUTE: Layer[] = [
  L(p('M-42 12L-42 -22L-24 -54L6 -64L34 -48L44 -14L40 26L26 60L8 66L-22 60Z'), 'steel', { color: '#a4b0c4', puff: 17 }),
  L(p('M-20 -8L8 -3L36 -14L38 0L18 10L16 58L4 58L2 11L-19 4Z'), 'shadow', { puff: 5 }),
  trim('M-21 -9L8 -4L37 -15M2 11L4 58M18 10L16 58M-19 5L2 11M38 1L18 10', 3),
  trim('M-32 -42L4 -34L36 -46', 3.5),
];
const KETTLE: Layer[] = [
  L(p('M-34 -8L34 -8L46 38L24 66L-24 66L-46 38Z'), 'steel', { color: MAIL, puff: 10, fold: line('M-38 24L-24 34M-34 42L-20 50M38 24L24 34M34 42L20 50', 3) }),
  L(p('M-22 -8L22 -8L22 22L0 40L-22 22Z'), 'shadow', { puff: 8 }),
  L(p('M-40 -14L-34 -44L0 -64L34 -44L40 -14Z'), 'steel', { color: '#a9b5c8', puff: 13, fold: crease(0, -62, 0, -14, 0, 5) }),
  L(p('M-78 10L-46 -20L46 -20L78 10L42 0L-42 0Z'), 'steel', { color: '#8f9cb2', puff: 6 }),
  trim('M-46 -20L46 -20', 4),
];
/** From the side, long beak pointing right. */
const HOUND: Layer[] = [
  L(p('M-30 26L30 30L44 66L-46 70Z'), 'steel', { color: MAIL, puff: 8 }),
  L(p('M-42 32L-46 -12L-28 -48L4 -66L26 -44L34 -16L26 34Z'), 'steel', { color: '#a6b2c6', puff: 15 }),
  L(p('M-8 -30L30 -28L48 -12L84 12L44 32L4 38L-12 6Z'), 'steel', { color: '#8b98ae', puff: 10, fold: line('M46 14L60 13M44 21L54 21', 3) }),
  L(p('M10 -14L46 -8L48 -1L10 -5Z'), 'shadow', { puff: 2 }),
  L(c(-6, 4, 8), 'gold', { puff: 4 }),
];

const spear = (x1: number, y1: number, x2: number, y2: number, s = 1): Layer[] => {
  const turn = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90;
  return [
    L(line(`M${x1} ${y1}L${x2} ${y2}`, 8 * s), 'wood', { color: '#6b4526', puff: 3 }),
    ...at([L(p('M-6 6L6 6L16 -18L0 -72L-16 -18Z'), 'steel', { color: '#c4cede', puff: 6, fold: crease(0, 0, 0, -64, 0, 4) }), L(p('M-9 4L9 4L7 22L-7 22Z'), 'gold', { puff: 3 })], x2, y2, s, turn),
  ];
};
/** Blade points up from the hand at 0,0. */
const SWORD: Layer[] = [
  L(p('M-9 -22L-8 -178L0 -206L8 -178L9 -22Z'), 'steel', { color: '#cbd5e4', puff: 5, fold: crease(0, -190, 0, -26, 0, 4) }),
  L(p('M-38 -26L-30 -14L30 -14L38 -26L34 -30L0 -24L-34 -30Z'), 'gold', { puff: 4 }),
  L(p('M-5 -14L5 -14L5 26L-5 26Z'), 'leather', { puff: 3 }),
  L(p('M0 24L10 34L0 46L-10 34Z'), 'gold', { puff: 4 }),
];

// ===== SCENERY =====
const hill = (y: number, bend: number, col: string): string => p(`M0 ${y}C110 ${y - bend} 210 ${y + bend * 0.6} 300 ${y - bend * 0.3}C360 ${y - bend * 0.8} 400 ${y - bend * 0.2} 432 ${y - bend * 0.5}L432 576L0 576Z`, `fill="${col}"`);
function host(id: string, y: number, n: number, tall: number, col: string): string {
  const r = seeded(id);
  return Array.from({ length: n }, (_, i) => {
    const x = (i + r()) * (440 / n) - 4;
    const h = tall * (0.75 + r() * 0.5);
    const lean = (r() - 0.5) * 14;
    const flag = r() < 0.18 ? p(`M${x + lean} ${y - h}l${26 + r() * 14} 8l-10 9l8 10l-26 4Z`, `fill="${col}"`) : '';
    return line(`M${x} ${y + 30}L${x + lean} ${y - h}`, 2.6, col) + p(`M${x + lean} ${y - h - 12}l4 12l-8 0Z`, `fill="${col}"`) + c(x + 3, y, 8, `fill="${col}"`) + p(`M${x - 11} ${y + 40}L${x - 8} ${y + 8}L${x + 14} ${y + 8}L${x + 17} ${y + 40}Z`, `fill="${col}"`) + flag;
  }).join('');
}
const castle = (x: number, y: number, s: number, col: string): string =>
  g(p('M-90 60L-90 -10L-84 -10L-84 -20L-76 -20L-76 -10L-66 -10L-66 -70L-50 -112L-34 -70L-34 -30L-10 -30L-10 -110L8 -164L26 -110L26 -30L48 -30L48 -60L62 -94L76 -60L76 -8L96 -8L96 60Z', `fill="${col}"`), `translate(${x} ${y}) scale(${s})`);
const sun = (x: number, y: number, r: number, col = '#fff2cf'): string => c(x, y, r, `fill="${col}" opacity=".9"`);
const emblem = (x: number, y: number, s: number): string => g(p('M0 -46L10 -12L44 -22L16 2L30 38L0 16L-30 38L-16 2L-44 -22L-10 -12Z'), `translate(${x} ${y}) scale(${s})`);

export const ART: Record<string, () => Scene> = {
  // Marching away into the light, round shield on the back
  'token-silver-soldier': () => ({
    pal: PALE,
    light: [250, 110],
    far: hill(360, 40, '#4b5668') + host('tok', 356, 15, 120, '#3a4456'),
    behind: sun(250, 150, 78, '#ffffff'),
    layers: [
      ...spear(330, 590, 306, 100, 1),
      L(p('M150 250L112 330L82 590L350 590L322 330L280 250Z'), 'cloth', { color: '#46566a', puff: 28, fold: crease(150, 320, 116, 590, 8, 16) + crease(186, 420, 176, 590, 4, 14) + crease(250, 420, 262, 590, -4, 14) + crease(292, 320, 322, 590, -8, 16) }),
      ...at(PAULDRON, 142, 272, 0.95, -12, true),
      ...at(PAULDRON, 292, 270, 0.95, 12),
      ...arm([310, 300], [350, 370], [322, 420], 0.85),
      L(p('M178 236L254 236L272 272L216 288L160 272Z'), 'steel', { color: MAIL, puff: 9 }),
      L(p('M176 200L174 152L190 118L216 104L242 118L258 152L256 200L278 226L216 240L154 226Z'), 'steel', { color: '#aeb9ca', puff: 18, fold: crease(216, 108, 216, 226, 0, 6) + crease(176, 196, 256, 196, -5, 5) }),
      trim('M154 226L216 240L278 226', 4),
      L(p('M216 286L268 306L296 354L286 410L246 446L186 446L146 410L136 354L164 306Z'), 'steel', { color: '#8e9bb0', puff: 16, fold: line('M216 304L216 430M154 366L278 366', 4) }),
      trim('M216 290L266 309L292 355L282 408L245 442L187 442L150 408L140 355L166 309Z', 6),
      L(c(216, 366, 22), 'gold', { puff: 10 }),
    ],
    mist: 0.8,
    embers: 0.3,
  }),

  // Braced low, the long spear crosses the whole picture
  'krov-spearman': () => ({
    pal: COOL_DAWN,
    light: [330, 110],
    far: castle(90, 330, 1, '#3f4a66') + hill(370, 34, '#38425c'),
    near: line('M20 576L70 330M60 576L96 350M400 576L380 390', 5, '#1c2438'),
    behind: sun(320, 150, 52),
    layers: [
      L(p('M150 236L70 280L22 380L0 520L60 500L90 560L150 470L190 330Z'), 'cloth', { color: GREEN, puff: 22, fold: crease(140, 262, 40, 500, 26, 18) + crease(156, 280, 94, 530, 16, 16) + crease(120, 262, 24, 420, 16, 12) }),
      L(p('M150 440L232 440L300 500L330 590L240 590L200 530L160 590L70 590Z'), 'steel', { color: '#76839a', puff: 16, fold: crease(160, 460, 110, 590, 10, 12) + crease(230, 460, 290, 590, -12, 12) }),
      ...arm([238, 306], [282, 384], [318, 318], 0.9, false),
      ...at([...FAULD, ...CUIRASS], 188, 342, 0.98, 10),
      neck(204, 284, 218, 240, 32),
      ...at(GREAT_HELM, 222, 206, 1, 10),
      L(p('M196 150C170 110 120 96 84 118C116 124 126 142 118 164C146 146 172 150 204 160Z'), 'fur', { color: '#2c7350', puff: 8, fold: crease(196, 154, 104, 124, 12, 6) + crease(190, 156, 128, 150, 5, 5) }),
      ...spear(-20, 512, 402, 238, 1.15),
      ...arm([128, 306], [92, 394], [152, 402], 1),
      ...at([L(p('M-12 -16L4 -18L18 -13L20 2L14 14L-12 14Z'), 'steel', { color: '#7f8ba0', puff: 6, fold: line('M-4 -14L-2 12M5 -14L7 12M13 -12L15 10', 2.6) })], 318, 294, 1.05, -30),
      ...at(PAULDRON, 132, 290, 1.02, -6, true),
    ],
    front: star(424, 224, 26, '#fff8e6'),
    mist: 0.7,
  }),

  // From the side, the string drawn to the cheek
  'krov-archer': () => ({
    pal: GOLDEN,
    light: [90, 130],
    far: hill(410, 40, '#7a4420') + host('arc', 404, 12, 90, '#5c3218'),
    behind: sun(84, 160, 60),
    layers: [
      L(p('M300 236L360 290L420 420L432 590L240 590L250 330Z'), 'cloth', { color: DEEP_GREEN, puff: 24, fold: crease(310, 270, 400, 580, -20, 18) + crease(290, 300, 340, 590, -12, 16) + crease(330, 280, 424, 470, -16, 12) }),
      L(p('M210 260L316 256L330 380L346 590L190 590L206 400Z'), 'leather', { color: '#6b4628', puff: 22, fold: crease(230, 280, 316, 420, -8, 9) + crease(256, 420, 246, 590, 4, 12) + crease(300, 420, 312, 590, -4, 12) }),
      L(p('M196 392L338 380L342 402L196 414Z'), 'leather', { color: '#2f1d14', puff: 5 }),
      L(p('M256 384L276 384L278 416L258 418Z'), 'gold', { puff: 4 }),
      ...arm([238, 292], [160, 300], [78, 296], 0.88),
      L(p('M66 60L82 78C36 150 36 420 82 510L66 528C8 430 8 150 66 60Z'), 'wood', { color: '#8a5a2c', puff: 7, shine: crease(62, 96, 62, 490, -28, 5) }),
      L(p('M34 258L56 256L58 336L36 336Z'), 'leather', { color: '#3a2417', puff: 5 }),
      trim('M58 82L74 78M58 506L74 510', 8),
      L(line('M72 72L246 236L72 516', 2.6), 'bone', { puff: 1 }),
      L(line('M250 236L14 290', 5), 'wood', { color: '#b98a55', puff: 2 }),
      L(p('M20 280L-30 300L24 299L34 289Z'), 'steel', { color: '#d6dfec', puff: 4 }),
      L(p('M252 226L292 212L286 226L300 230L262 244Z'), 'fur', { color: '#2f7a55', puff: 4 }),
      L(p('M282 92L228 106L196 152L186 190L206 230L236 262L300 276L344 250L346 180L326 118Z'), 'cloth', { color: GREEN, puff: 22, fold: crease(286, 104, 232, 190, 18, 11) + crease(306, 116, 314, 256, -10, 12) + crease(328, 160, 318, 256, -4, 9) + crease(216, 226, 300, 262, 8, 9) }),
      L(p('M224 126L194 158L186 190L206 230L232 244L246 204L244 156Z'), 'shadow', { puff: 14 }),
      L(p('M192 206L214 202L240 212L234 246L206 232Z'), 'cloth', { color: '#8d3b22', puff: 7, fold: crease(196, 214, 236, 222, -4, 5) }),
      ...arm([316, 286], [372, 250], [272, 238], 0.92),
      ...at(PAULDRON, 316, 284, 0.8, 20),
    ],
    front: g(p('M-9 0C-4 -5 4 -5 9 0C4 3 -4 3 -9 0Z', 'fill="#ffe2a0"'), 'translate(208 184) rotate(-14)') + star(-14, 298, 18, '#fff'),
    mist: 0.5,
  }),

  // A boy in a helm too large for him, sword high above his head
  'krov-recruit': () => ({
    pal: WARM,
    light: [216, 60],
    far: hill(420, 30, '#6d3c22') + host('rec', 420, 14, 70, '#4e2a1a'),
    behind: g(p('M0 0L-60 460L60 460Z', 'fill="#ffdf9c" opacity=".22"'), 'translate(212 -40)'),
    layers: [
      L(p('M150 380L96 470L70 590L370 590L340 470L284 380Z'), 'cloth', { color: GREEN, puff: 24, fold: crease(150, 420, 112, 590, 10, 16) + crease(200, 430, 192, 590, 5, 14) + crease(246, 430, 260, 590, -5, 14) + crease(290, 420, 330, 590, -10, 16) }),
      L(p('M156 330L278 330L292 440L262 486L170 486L142 440Z'), 'leather', { color: '#7a5532', puff: 20, fold: line('M170 356L200 384M200 356L170 384M232 356L262 384M262 356L232 384M170 404L200 432M232 404L262 432', 4) + crease(217, 336, 217, 484, 0, 6) }),
      L(p('M146 436L288 436L290 456L144 456Z'), 'leather', { color: '#332015', puff: 5 }),
      ...at(SWORD, 216, 152, 0.86, 7),
      ...arm([162, 352], [104, 262], [198, 160], 0.8),
      ...arm([272, 352], [330, 262], [226, 172], 0.8),
      L(p('M132 334L150 316L182 326L186 362L142 372Z') + p('M302 334L284 316L252 326L248 362L292 372Z'), 'steel', { color: SILVER, puff: 8 }),
      ...at(KETTLE, 214, 284, 1.02, -9),
      L(p('M160 330L216 346L274 324L282 346L218 372L152 354Z'), 'cloth', { color: '#2c7350', puff: 8, fold: crease(164, 340, 216, 358, -4, 6) + crease(270, 334, 218, 358, 4, 6) }),
    ],
    front: eyes(212, 292, '#ffd58a', 10, 0.75, -6) + star(238, -20, 0.1, '#fff') + star(229, 28, 40, '#fff6dc'),
    mist: 0.6,
    embers: 0.8,
  }),

  // Nothing to see but a wall of silver and two eyes above it
  'krov-shieldbearer': () => ({
    pal: COOL,
    light: [130, 80],
    far: castle(320, 340, 1.2, '#33466a') + hill(400, 36, '#2b3c5c'),
    behind: sun(120, 110, 46, '#ffffff'),
    layers: [
      L(p('M262 230L350 270L410 400L424 590L240 590Z'), 'cloth', { color: GREEN, puff: 24, fold: crease(290, 260, 384, 590, -18, 18) + crease(330, 280, 414, 520, -14, 14) }),
      ...at(PAULDRON, 326, 276, 1.15, 14),
      ...at(BARBUTE, 226, 166, 1.02, -4, true),
      L(p('M178 118L160 60L196 92L212 40L232 92L276 66L262 122L216 104Z'), 'gold', { color: '#d09a3a', puff: 5 }),
      L(p('M62 226L186 190L300 238L318 420L282 560L190 600L96 552L56 420Z'), 'steel', { color: '#8f9db4', puff: 18, fold: line('M82 250L186 218L282 256L298 418L266 540L190 574L112 534L76 418Z', 4) }),
      trim('M66 230L186 195L296 241L313 420L279 556L190 594L100 548L61 420Z', 9),
      L(p('M178 200L196 204L198 588L180 588Z') + p('M66 372L308 366L310 388L66 394Z'), 'gold', { puff: 5 }),
      L(p('M188 296L246 336L240 420L188 470L134 422L128 338Z'), 'steel', { color: '#bcc8da', puff: 14 }),
      L(emblem(188, 380, 0.95), 'gold', { puff: 5 }),
      L(line('M96 300L30 266M112 462L38 480', 5), 'wood', { puff: 2 }),
      L(p('M294 268L330 262L340 292L322 312L298 304Z'), 'steel', { color: '#7f8ba0', puff: 7, fold: line('M302 274L332 272M302 284L336 283M302 294L332 295', 3) }),
    ],
    front: eyes(216, 160, '#d9f0ff', 13, 0.9, 12) + star(98, 300, 20, '#ffffff') + star(114, 462, 16, '#ffffff'),
    mist: 0.7,
  }),

  // Head thrown back, the great horn lifted to the sky
  'krov-trumpeter': () => ({
    pal: GOLDEN,
    light: [330, 90],
    far: hill(430, 36, '#8a4f22') + host('tru', 430, 13, 80, '#663818'),
    behind: [64, 100, 140].map((r, i) => p(`M${366 - r * 0.9} ${104 - r * 0.75}A${r * 1.2} ${r * 1.2} 0 0 1 ${366 + r * 0.55} ${104 + r}`, `fill="none" stroke="#fff0c0" stroke-width="${6 - i * 1.6}" opacity="${0.8 - i * 0.22}"`)).join(''),
    layers: [
      L(p('M120 280L50 330L4 450L-10 590L190 590L180 330Z'), 'cloth', { color: GREEN, puff: 24, fold: crease(120, 310, 20, 560, 26, 18) + crease(140, 330, 90, 590, 14, 16) }),
      ...at([...FAULD, ...CUIRASS], 172, 392, 1.08, -8),
      ...arm([220, 340], [288, 330], [276, 236], 0.95, false),
      neck(178, 332, 164, 258, 32),
      ...at(SALLET, 160, 236, 0.94, -32),
      L(p('M126 196C90 160 40 160 10 200C44 192 60 208 58 236C84 206 108 214 128 226Z'), 'fur', { color: '#a83a26', puff: 9, fold: crease(122, 204, 34, 190, 16, 7) + crease(120, 214, 70, 212, 6, 6) }),
      L(p('M212 230L220 240L346 150L396 152L372 30L326 122Z'), 'gold', { color: '#d29a38', puff: 11, fold: crease(230, 226, 340, 138, 0, 5) + line('M262 198L272 210M296 172L306 186', 5) }),
      L(g(e(0, 0, 15, 63), 'translate(384 91) rotate(-11)'), 'shadow', { color: '#5e3512', puff: 9 }),
      L(p('M250 212L330 154L352 262L322 246L312 292L288 262L262 300Z'), 'cloth', { color: GREEN, puff: 9, fold: crease(272, 206, 278, 268, 6, 8) + crease(306, 178, 322, 244, 6, 8) }),
      L(emblem(302, 222, 0.42), 'gold', { puff: 3 }),
      ...at([L(p('M-15 -15L4 -19L18 -12L20 4L12 16L-13 15Z'), 'steel', { color: '#7f8ba0', puff: 6, fold: line('M-6 -14L-4 13M4 -16L6 13M12 -12L14 11', 2.6) })], 268, 208, 1.1, -30),
      ...arm([110, 340], [140, 420], [226, 256], 1),
      ...at(PAULDRON, 106, 330, 1.05, -8, true),
    ],
    mist: 0.5,
    embers: 0.8,
  }),

  // An armoured warhorse fills the frame, its rider leans over the lance
  'krov-cavalry': () => ({
    pal: WARM,
    light: [90, 90],
    far: hill(420, 40, '#6e3a1e') + host('cav', 420, 12, 90, '#4f2916'),
    layers: [
      L(p('M130 150L60 170L8 240L-20 340L40 330L70 380L140 280Z'), 'cloth', { color: GREEN, puff: 18, fold: crease(120, 176, 6, 320, 24, 14) + crease(130, 200, 70, 350, 14, 13) }),
      ...at(CUIRASS, 150, 236, 0.78, 16),
      neck(158, 196, 172, 146, 25),
      ...at(HOUND, 178, 134, 0.8, 10),
      L(p('M158 88C140 40 84 26 44 50C80 56 92 74 84 98C110 82 136 88 158 100Z'), 'fur', { color: '#c8d2e2', puff: 8, fold: crease(152, 92, 64, 56, 12, 6) }),
      ...spear(-10, 300, 416, 176, 1),
      L(p('M-10 380L60 320L150 300L230 330L270 420L280 590L-10 590Z'), 'cloth', { color: DEEP_GREEN, puff: 26, fold: crease(80, 340, 60, 590, 12, 16) + crease(150, 330, 160, 590, -8, 16) + crease(210, 350, 240, 590, -12, 14) }),
      trim('M-6 384L62 326L150 307', 5),
      L(p('M190 440L170 330L206 250L262 196L330 214L346 262L300 330L290 440L250 530Z'), 'fur', { color: '#d5d9e0', puff: 24, fold: crease(262, 230, 220, 430, 16, 12) }),
      L(p('M176 330L196 262L246 206L262 236L226 300L214 380L190 420Z'), 'steel', { color: '#8d9ab0', puff: 9, fold: line('M196 292L236 284M184 326L222 326M184 360L216 366', 4) }),
      L(p('M178 326L148 270L190 276L176 220L218 238L214 186L250 208L236 240L206 290Z'), 'hair', { color: '#f1ead9', puff: 7, fold: crease(152, 274, 206, 280, 6, 6) + crease(180, 226, 226, 246, 6, 6) }),
      L(p('M120 380L190 396L244 452L306 404L334 440L330 590L90 590Z'), 'cloth', { color: '#1d5238', puff: 20, fold: crease(190, 420, 170, 590, 8, 15) + crease(246, 470, 244, 590, 0, 14) + crease(300, 430, 312, 590, -6, 14) }),
      trim('M120 380L190 396L244 452L306 404L334 440', 6),
      L(p('M262 200L262 150L286 180L306 146L314 206Z'), 'fur', { color: '#c9cdd6', puff: 7 }),
      L(p('M256 200L318 196L350 240L392 330L396 366L372 386L342 376L300 316L262 262Z'), 'fur', { color: '#dfe2e8', puff: 17 }),
      L(p('M268 194L316 192L346 236L384 326L360 342L322 290L280 244Z'), 'steel', { color: '#a9b5c8', puff: 12, fold: crease(296, 200, 372, 330, -4, 6) }),
      trim('M268 196L280 244L322 290L360 342L384 326', 5),
      L(p('M292 194L304 116L316 192Z'), 'gold', { puff: 5 }),
      L(p('M294 248L312 240L320 256L304 262Z'), 'shadow', { puff: 3 }),
      L(e(382, 356, 5, 8), 'shadow', { puff: 2 }),
      L(line('M356 372L302 324L250 370', 6), 'leather', { color: '#6a3a1e', puff: 2 }),
      ...arm([110, 226], [84, 296], [150, 254], 0.76),
      ...at(PAULDRON, 116, 208, 0.74, 4, true),
    ],
    front: c(307, 251, 4, 'fill="#ffd27a"') + star(430, 172, 20, '#fff'),
    mist: 1,
    embers: 0.9,
  }),

  // Seen from behind on a crest, a huge banner streams across the sky
  'krov-bannerman': () => ({
    pal: COOL_DAWN,
    light: [120, 200],
    far: hill(400, 44, '#48546e') + host('ban', 400, 16, 60, '#333f58') + castle(60, 380, 0.6, '#5a6580'),
    behind: sun(112, 236, 48),
    layers: [
      L(line('M282 590L268 26', 9), 'wood', { color: '#6b4526', puff: 3 }),
      L(p('M268 6L280 30L268 52L256 30Z'), 'gold', { puff: 4 }),
      L(p('M268 58L212 42L150 78L84 56L18 84L44 122L14 170L78 176L112 214L172 186L222 220L272 198Z'), 'cloth', { color: '#21684a', puff: 15, fold: crease(212, 48, 220, 212, -16, 18) + crease(150, 80, 166, 184, -12, 16) + crease(86, 62, 104, 204, -12, 14) + crease(250, 58, 256, 200, -6, 10), shine: crease(184, 70, 196, 190, -14, 7) }),
      trim('M268 58L212 42L150 78L84 56L18 84', 5),
      trim('M14 170L78 176L112 214L172 186L222 220L272 198', 5),
      L(emblem(150, 134, 0.95), 'gold', { color: '#e0b04a', puff: 5 }),
      L(p('M236 330L180 400L150 590L400 590L382 420L330 330Z'), 'cloth', { color: '#2b4d63', puff: 26, fold: crease(244, 360, 190, 590, 14, 17) + crease(280, 370, 274, 590, 5, 16) + crease(322, 360, 366, 590, -14, 17) }),
      ...at(PAULDRON, 228, 352, 0.86, -10, true),
      ...at(PAULDRON, 346, 350, 0.86, 14),
      ...arm([336, 372], [330, 310], [276, 262], 0.78),
      ...arm([228, 372], [198, 440], [278, 424], 0.78),
      L(p('M250 306L252 268L270 240L292 230L314 242L328 270L326 308L342 330L290 342L238 330Z'), 'steel', { color: '#aab6c8', puff: 15, fold: crease(290, 234, 290, 334, 0, 5) }),
      trim('M238 330L290 342L342 330', 4),
      L(p('M290 226C300 196 340 186 366 206C344 210 340 226 348 246C326 234 306 236 292 244Z'), 'fur', { color: '#2f7a55', puff: 7, fold: crease(296, 230, 352, 208, 6, 5) }),
    ],
    mist: 0.8,
    embers: 0.4,
  }),

  // An old veteran leaning on his sword; the recruits drill behind him
  'krov-instructor': () => ({
    pal: WARM,
    light: [320, 110],
    far: castle(350, 330, 0.9, '#7d4524') + hill(380, 24, '#6b3a20'),
    near: [30, 84, 372, 414].map((x, i) => g(p('M-12 60L-10 6L10 6L12 60Z') + c(0, -6, 10) + p('M-17 -6L17 -6L10 -12L-10 -12Z') + line('M12 60L16 -60', 3, '#3a2016') + p('M-14 14L-20 40L0 46L4 14Z'), `translate(${x} ${392 + (i % 2) * 14}) scale(1.15)`)).join('').replace(/<g /, '<g fill="#3a2016" ').replaceAll('<g transform', '<g fill="#3a2016" transform'),
    layers: [
      L(p('M130 236L70 300L40 440L30 590L396 590L392 440L356 300L300 236Z'), 'cloth', { color: '#5f2a1c', puff: 30, fold: crease(120, 290, 60, 590, 18, 20) + crease(320, 290, 380, 590, -18, 20) + crease(90, 330, 40, 560, 10, 14) }),
      ...at([...FAULD, ...CUIRASS], 216, 336, 1.28),
      L(p('M112 262L150 226L216 250L282 226L320 262L330 300L262 292L216 312L168 292L104 300Z'), 'fur', { color: '#7d6a58', puff: 15, fold: crease(130, 260, 160, 290, 4, 9) + crease(180, 256, 196, 298, 4, 8) + crease(300, 260, 270, 290, -4, 9) + crease(250, 256, 236, 298, -4, 8) }),
      L(p('M160 206L272 206L282 236L252 288L230 340L216 372L200 340L180 288L150 236Z'), 'hair', { color: '#cfd3da', puff: 14, fold: crease(178, 224, 210, 340, 12, 9) + crease(254, 224, 222, 340, -12, 9) + crease(216, 236, 216, 360, 3, 8) + crease(164, 226, 192, 290, 6, 7) + crease(268, 226, 240, 290, -6, 7) }),
      L(p('M174 168L258 168L262 212L238 230L194 230L170 212Z'), 'shadow', { puff: 9 }),
      L(p('M208 176L224 176L228 216L216 224L204 216Z'), 'steel', { color: '#99a5b8', puff: 4 }),
      L(p('M164 196L162 148L184 112L216 98L248 112L270 148L268 196L256 168L216 176L176 168Z'), 'steel', { color: '#a6b2c6', puff: 15 }),
      trim('M164 194L176 168L216 176L256 168L268 194', 5),
      L(p('M206 112C196 70 172 44 126 44C150 60 150 72 146 88C170 84 184 100 196 124ZM226 112C236 70 260 44 306 44C282 60 282 72 286 88C262 84 248 100 236 124Z') + p('M200 118C200 70 206 40 216 22C226 40 232 70 232 118Z'), 'fur', { color: '#a83a26', puff: 8, fold: crease(216, 34, 216, 114, 0, 6) + crease(200, 108, 144, 54, 10, 6) + crease(232, 108, 288, 54, -10, 6) }),
      ...at(SWORD, 216, 398, 1.05, 180),
      ...arm([108, 330], [96, 432], [200, 412], 1.12),
      ...arm([324, 330], [336, 432], [232, 402], 1.12),
      ...at(PAULDRON, 106, 312, 1.15, -8, true),
      ...at(PAULDRON, 326, 312, 1.15, 8),
    ],
    front: eyes(216, 194, '#ffc46b', 19, 0.95, 14),
    mist: 0.7,
  }),

  // One arm thrown forward: "hold the line"
  'krov-sergeant': () => ({
    pal: COOL,
    light: [120, 100],
    far: hill(420, 40, '#2c3e60') + host('ser', 420, 12, 110, '#22314f'),
    behind: sun(110, 130, 40, '#fff'),
    layers: [
      ...at([...KETTLE], 352, 300, 0.62, 4).concat(at([L(p('M-60 70L60 70L84 300L-84 300Z'), 'steel', { color: '#66728a', puff: 16 })], 352, 290, 0.75)),
      ...spear(414, 590, 396, 176, 0.72),
      L(p('M196 244L288 250L372 330L410 470L432 590L150 590L150 380Z'), 'cloth', { color: GREEN, puff: 28, fold: crease(280, 280, 392, 590, -22, 20) + crease(240, 300, 300, 590, -12, 18) + crease(320, 300, 420, 540, -16, 14) }),
      ...at([...FAULD, ...CUIRASS], 206, 366, 1.12, -8),
      ...at(SWORD, 350, 250, 0.96, 14),
      ...arm([274, 326], [350, 340], [348, 252], 1),
      ...at(PAULDRON, 278, 304, 1.05, 10),
      ...at(GREAT_HELM, 194, 200, 1.05, -8),
      L(p('M112 152C120 96 160 64 206 66C250 66 278 92 286 134L262 142C250 122 230 112 204 114C174 116 152 132 138 162Z'), 'fur', { color: '#2f7a55', puff: 9, fold: line('M128 136L148 148M146 106L162 128M174 84L182 112M206 78L206 110M238 84L230 114M264 104L248 124', 4) }),
      trim('M138 164C152 134 174 118 204 116C230 114 250 124 262 144', 5),
      ...arm([140, 336], [112, 280], [76, 226], 1.12, false),
      L(g(p('M52 266L26 254L8 224L-14 196L-8 188L16 206L30 218L52 226L62 248Z'), 'translate(34 -26)'), 'steel', { color: '#8592a8', puff: 7, fold: crease(54, 188, 88, 230, 4, 5) }),
      ...at(PAULDRON, 142, 322, 1.18, -16, true),
    ],
    mist: 0.8,
    embers: 0.4,
  }),

  // Too fast to follow: a low dash, twin blades, wings on the helm
  'krov-aida': () => ({
    pal: EMBER,
    light: [340, 110],
    far: hill(430, 34, '#5a2414'),
    behind: [[-20, 420, 300, 250], [-20, 470, 330, 330], [-20, 330, 260, 190], [40, 560, 380, 420]].map(([a, b, d, f], i) => p(`M${a} ${b}Q${(a + d) / 2} ${(b + f) / 2 - 26} ${d} ${f}Q${(a + d) / 2} ${(b + f) / 2 - 14} ${a} ${b}Z`, `fill="#ffd08a" opacity="${0.55 - i * 0.08}"`)).join(''),
    layers: [
      L(p('M224 236L140 250L70 220L0 250L-20 300L50 290L100 330L170 306L230 280Z'), 'silk', { color: '#2a8058', puff: 12, fold: crease(220, 256, 80, 246, -10, 12) + crease(200, 276, 60, 280, -14, 11) }),
      L(p('M250 216C190 160 120 150 40 180C90 180 110 196 96 214C140 196 170 206 180 226C200 216 230 232 250 250Z'), 'hair', { color: '#e8b75a', puff: 9, fold: crease(246, 226, 80, 180, 22, 9) + crease(244, 236, 130, 204, 12, 8) }),
      L(p('M196 380L120 430L40 540L20 590L90 590L130 520L220 450Z'), 'steel', { color: '#7c899f', puff: 13, fold: crease(190, 402, 60, 570, 10, 10) }),
      L(p('M226 400L300 420L356 470L330 590L280 590L288 500L220 460Z'), 'steel', { color: SILVER, puff: 13, fold: crease(240, 430, 330, 480, -8, 9) }),
      L(p('M300 448L334 442L352 470L330 496L300 482Z'), 'gold', { puff: 7 }),
      ...at(SWORD, 60, 372, 0.9, -112),
      ...arm([196, 300], [120, 330], [66, 372], 0.86),
      ...at([...FAULD.slice(0, 3), ...CUIRASS], 236, 342, 0.86, 34),
      neck(262, 290, 286, 226, 28),
      L(p('M208 262L282 244L312 268L290 292L224 300Z'), 'cloth', { color: '#2a8058', puff: 9, fold: crease(216, 280, 300, 266, 6, 7) }),
      ...at(SALLET, 290, 208, 0.94, 12),
      L(p('M276 196L252 150L262 112L236 84L206 26L262 62L304 122L306 182Z'), 'gold', { color: '#e0c07a', puff: 7, fold: crease(290, 180, 226, 50, 10, 6) + crease(280, 186, 256, 120, 6, 5) + crease(300, 176, 262, 74, 6, 5) }),
      ...at(SWORD, 370, 372, 0.98, 62),
      ...arm([282, 318], [310, 392], [370, 372], 0.92),
      ...at(PAULDRON, 272, 306, 0.86, 24),
    ],
    front: p('M200 506Q360 470 432 250Q392 460 200 506Z', 'fill="#fff2d2" opacity=".85"') + g(p('M-10 0L12 -3L10 3Z', 'fill="#ffe08a"'), 'translate(322 214) rotate(2)'),
    mist: 0.8,
    embers: 1,
  }),

  // Shields lock edge to edge and the arrows break on the light in front of them
  'krov-raise-shield': () => {
    const one: Layer[] = [
      L(p('M-66 -92L0 -112L66 -92L70 20L44 92L0 126L-44 92L-70 20Z'), 'steel', { color: '#93a1b8', puff: 17, fold: line('M-50 -78L0 -94L50 -78L54 18L34 78L0 104L-34 78L-54 18Z', 4) }),
      trim('M-63 -89L0 -108L63 -89L67 20L42 90L0 121L-42 90L-67 20Z', 8),
      L(emblem(0, -4, 1.05), 'gold', { puff: 5 }),
    ];
    const lances = [40, 118, 206, 292, 380].flatMap((x, i) => spear(x - 26, 420, x + 36, 96 + (i % 2) * 26, 0.7));
    return {
      pal: COOL,
      light: [216, 70],
      far: hill(300, 30, '#30456b') + host('shd', 300, 14, 90, '#253758'),
      behind: g([0, 1, 2].map((i) => e(0, 0, 200 + i * 26, 150 + i * 22, `fill="none" stroke="#cfe9ff" stroke-width="${5 - i * 1.5}" opacity="${0.8 - i * 0.25}"`)).join(''), 'translate(216 300)'),
      layers: [
        ...lances,
        ...[[60, 236], [152, 216], [282, 216], [374, 236]].map(([x, y]) => neck(x, y + 50, x, y - 10, 40)),
        ...at(KETTLE, 60, 196, 0.8, -4), ...at(BARBUTE, 150, 172, 0.84), ...at(BARBUTE, 284, 172, 0.84, 0, true), ...at(KETTLE, 374, 196, 0.8, 4),
        ...at(one, 40, 342, 0.92, -7), ...at(one, 392, 342, 0.92, 7),
        ...at(one, 124, 356, 1.04, -4), ...at(one, 308, 356, 1.04, 4),
        ...at(one, 216, 376, 1.3),
        L(line('M250 330L318 244M150 402L92 300', 5), 'wood', { color: '#7a5230', puff: 2 }),
        L(p('M312 238L340 210L334 246L322 256Z') + p('M88 306L62 280L74 274L98 294Z'), 'fur', { color: '#a83a26', puff: 3 }),
      ],
      front: star(250, 332, 34, '#ffffff') + star(150, 404, 26, '#ffffff') + p('M10 262Q216 206 422 262Q216 220 10 262Z', 'fill="#d7edff" opacity=".55"'),
      mist: 0.8,
      embers: 0.6,
    };
  },

  // The whole rank drops its spears and runs
  'krov-all-out': () => {
    const runner = (helm: Layer[], x: number, y: number, s: number, cape: string): Layer[] => [
      ...at([L(p('M-30 40L-110 60L-170 130L-150 220L-70 190L-20 150Z'), 'cloth', { color: cape, puff: 16, fold: crease(-34, 62, -150, 180, 18, 14) + crease(-30, 90, -90, 190, 8, 12) }), L(p('M-46 150L30 170L60 260L20 330L-90 330L-80 240Z'), 'cloth', { color: '#2f3a4e', puff: 18 }), ...at([...FAULD, ...CUIRASS], 0, 126, 0.98, 20), neck(12, 74, 24, 26, 30), ...at(helm, 26, 0, 0.86, 14), ...at(PAULDRON, -20, 92, 0.86, 12)], x, y, s),
      ...spear(x - 150 * s, y + 190 * s, x + 200 * s, y - 40 * s, s),
      ...move(arm([-22, 104], [-8, 168], [52, 140], 0.86), `translate(${x} ${y}) scale(${s})`),
    ];
    return {
      pal: GOLDEN,
      light: [380, 90],
      far: hill(330, 26, '#a5602a') + host('all', 330, 15, 70, '#7f4820'),
      behind: sun(380, 130, 70),
      layers: [...runner(KETTLE, 372, 176, 0.62, DEEP_GREEN), ...runner(SALLET, 262, 172, 0.78, GREEN), ...runner(HOUND, 88, 196, 0.98, GREEN), ...runner(BARBUTE, 226, 290, 1.3, '#2b7350')],
      mist: 1,
      embers: 1,
    };
  },

  // The gate opens and fresh soldiers step out of the light
  'krov-reinforce': () => {
    const guard = (x: number, y: number, s: number, helm: Layer[], flip: boolean): Layer[] => [
      ...at([
        L(p('M-60 70L-96 420L96 420L60 70Z'), 'cloth', { color: GREEN, puff: 20, fold: crease(-40, 110, -62, 300, 6, 14) + crease(40, 110, 62, 300, -6, 14) }),
        ...at([...FAULD, ...CUIRASS], 0, 136, 0.92),
        neck(0, 84, 0, 36, 30),
        ...at(helm, 0, 0, 0.92),
        ...at(PAULDRON, -62, 96, 0.78, -8, true), ...at(PAULDRON, 62, 96, 0.78, 8),
      ], x, y, s, 0, flip),
      ...spear(x + (flip ? -88 : 88) * s, y + 320 * s, x + (flip ? -88 : 88) * s, y - 96 * s, s),
      ...move([...arm([66, 116], [100, 176], [88, 120], 0.8)], `translate(${x} ${y}) scale(${flip ? -s : s} ${s})`),
    ];
    const bricks = Array.from({ length: 9 }, (_, r) => line(`M${r % 2 ? -10 : 0} ${70 + r * 56}L442 ${70 + r * 56}`, 3) + [0, 1, 2, 3, 4, 5].map((k) => line(`M${k * 84 + (r % 2) * 42} ${70 + r * 56}L${k * 84 + (r % 2) * 42} ${126 + r * 56}`, 3)).join('')).join('');
    return {
      pal: WARM,
      light: [216, 150],
      behind: p('M96 590L96 200C96 90 160 50 216 40C272 50 336 90 336 200L336 590Z', 'fill="#ffe9b8"') + g(host('rei', 330, 9, 90, '#c97a34'), 'translate(96 30) scale(.55 .9)'),
      layers: [
        L(p('M-10 -10L442 -10L442 590L340 590L340 206C340 96 272 58 216 44C160 58 92 96 92 206L92 590L-10 590Z'), 'stone', { color: '#6f6a70', puff: 12, fold: bricks }),
        L(p('M92 590L92 206C92 96 160 58 216 44L216 24C140 40 66 86 66 206L66 590Z') + p('M340 590L340 206C340 96 272 58 216 44L216 24C292 40 366 86 366 206L366 590Z'), 'gold', { color: '#9a6c2c', puff: 8 }),
        L(Array.from({ length: 7 }, (_, i) => p(`M${106 + i * 34} 30L${116 + i * 34} 30L${116 + i * 34} ${104 - Math.abs(i - 3) * 8}L${111 + i * 34} ${122 - Math.abs(i - 3) * 8}L${106 + i * 34} ${104 - Math.abs(i - 3) * 8}Z`)).join('') + p('M96 62L336 62L336 72L96 72Z'), 'steel', { color: '#4b5262', puff: 4 }),
        ...guard(150, 250, 0.86, KETTLE, true),
        ...guard(290, 268, 1, BARBUTE, false),
      ],
      mist: 0.9,
      embers: 0.8,
    };
  },

  // The commander's fist and blade over a sea of banners
  'krov-full-assault': () => ({
    pal: EMBER,
    light: [210, 60],
    far: hill(430, 30, '#7a2f16') + host('fa1', 420, 18, 110, '#57200f'),
    near: g(host('fa2', 500, 11, 170, '#2a0f0b'), 'translate(0 20)') + [[40, 330], [330, 310], [388, 370]].map(([x, y]) => line(`M${x} 576L${x} ${y}`, 5, '#2a0f0b') + p(`M${x} ${y}l58 10l-18 20l16 26l-56 6Z`, 'fill="#17402c"')).join(''),
    behind: c(222, 110, 96, 'fill="none" stroke="#ffdf9e" stroke-width="3" opacity=".7"') + c(222, 110, 70, 'fill="#ffcf86" opacity=".4"'),
    layers: [
      ...at(SWORD, 214, 300, 1.42, 4),
      L(p('M150 400L280 392L330 590L120 590Z'), 'cloth', { color: GREEN, puff: 20, fold: crease(170, 420, 150, 590, 6, 14) + crease(220, 410, 224, 590, 0, 13) + crease(266, 420, 296, 590, -6, 14) }),
      L(p('M156 372L272 366L292 520L256 590L176 590L140 520Z'), 'steel', { color: SILVER, puff: 20, fold: crease(214, 380, 216, 580, 0, 8) + crease(170, 392, 176, 560, 6, 8) + crease(260, 390, 256, 560, -6, 8) }),
      trim('M142 516L214 540L290 514', 7),
      L(p('M144 354L214 336L286 350L296 392L214 410L136 396Z'), 'steel', { color: '#aab6c8', puff: 11 }),
      trim('M136 396L214 410L296 392', 7),
      L(p('M166 268L186 250L250 250L270 270L276 330L250 356L182 358L160 332Z'), 'steel', { color: '#76839a', puff: 13 }),
      ...[0, 1, 2, 3].map((i) => L(p(`M156 ${258 + i * 24}L176 ${250 + i * 24}L244 ${250 + i * 24}L254 ${260 + i * 24}L250 ${274 + i * 24}L176 ${276 + i * 24}L158 ${272 + i * 24}Z`), 'steel', { color: '#a2aec2', puff: 6, fold: line(`M198 ${254 + i * 24}L198 ${272 + i * 24}M226 ${254 + i * 24}L226 ${272 + i * 24}`, 3) })),
      L(p('M250 262L276 276L280 316L262 334L240 318L246 288Z'), 'steel', { color: '#8f9cb2', puff: 8 }),
      L(p('M200 366L230 364L234 388L215 400L198 390Z'), 'gold', { puff: 5 }),
    ],
    front: star(236, 22, 78, '#fff4d6') + p('M228 40L236 40L238 250L226 250Z', 'fill="#fff1cc" opacity=".45"'),
    mist: 0.6,
    embers: 1,
  }),

  // The camp before sunrise: tents, tower, fire, racks of spears
  'krov-barracks': () => {
    const tent = (x: number, y: number, s: number, col: string): Layer[] =>
      at([
        L(p('M-110 110L-84 0L0 -86L84 0L110 110Z'), 'cloth', { color: col, puff: 24, fold: crease(-6, -80, -66, 106, 8, 12) + crease(6, -80, 66, 106, -8, 12) + crease(-10, -76, -100, 100, 6, 9) + crease(10, -76, 100, 100, -6, 9) }),
        L(p('M0 -50L26 110L-26 110Z'), 'shadow', { color: '#c98436', puff: 7 }),
        trim('M-85 1L0 -85L85 1', 6),
        L(line('M0 -84L0 -132', 5), 'wood', { puff: 2 }),
        L(p('M0 -132L46 -122L32 -112L44 -98L0 -96Z'), 'cloth', { color: '#2b7350', puff: 4 }),
      ], x, y, s);
    return {
      pal: { ...COOL_DAWN, glow: '#ffc783' },
      light: [250, 200],
      far: hill(270, 40, '#44537a') + castle(80, 250, 0.7, '#3b4a70') + g([0, 1, 2, 3, 4].map((i) => p(`M${i * 92 - 20} 300L${i * 92 + 24} 246L${i * 92 + 68} 300Z`, 'fill="#54628a"')).join(''), ''),
      behind: sun(250, 230, 36),
      layers: [
        L(p('M330 250L346 130L396 130L412 250L420 420L322 420Z'), 'wood', { color: '#5a432f', puff: 12, fold: line('M342 160L402 220M400 160L336 220M334 260L410 330M408 260L330 330', 6) }),
        L(p('M316 132L326 84L416 84L426 132Z'), 'wood', { color: '#6d5138', puff: 7, fold: line('M340 88L340 130M362 88L362 130M384 88L384 130M404 88L404 130', 4) }),
        L(p('M304 86L371 26L438 86Z'), 'cloth', { color: GREEN, puff: 10, fold: crease(371, 32, 346, 84, 0, 7) + crease(371, 32, 396, 84, 0, 7) }),
        ...tent(246, 306, 0.6, '#8b94a8'),
        ...tent(112, 330, 1.15, '#a3acbd'),
        ...tent(330, 392, 0.98, '#8a94a8'),
        L(line('M22 520L22 400M150 520L150 400M12 420L162 420M12 470L162 470', 9), 'wood', { color: '#6b4a2e', puff: 4 }),
        ...[44, 74, 104, 134].flatMap((x, i) => spear(x, 540, x + (i % 2 ? 6 : -4), 330, 0.72)),
        L(line('M208 520L272 494M208 494L272 520', 13), 'wood', { color: '#4a2d1a', puff: 5 }),
        L(p('M190 520L206 508L222 522L240 510L258 522L276 508L292 522L280 536L202 536Z'), 'stone', { puff: 6 }),
      ],
      front: flame(240, 506, 0.72, '#ff9a3c', '#fff0b8') + c(376, 112, 5, 'fill="#ffd890"'),
      mist: 0.7,
      embers: 0.7,
    };
  },
};
