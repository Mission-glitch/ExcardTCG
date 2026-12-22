// Illusia's deck: a sinister magic theatre. Velvet, porcelain masks, mirrors and moonlight.
// Hex cards are violet to magenta, Lore cards deep blue.
import { c, crease, e, eyes, g, limb, line, move, p, seeded, star, type Layer, type Palette, type Scene } from './kit';

const HEX: Palette = { sky: ['#0b0316', '#5c1a90', '#16061f'], glow: '#c95cff', light: '#fbe8ff', dark: '#150722' };
const ROSE: Palette = { sky: ['#12031a', '#8a1a6c', '#1b0520'], glow: '#ff62c8', light: '#ffe9f8', dark: '#1c0620' };
const LORE: Palette = { sky: ['#040a22', '#1f4cab', '#070d28'], glow: '#5ea9ff', light: '#eaf5ff', dark: '#070d26' };
const TIDE: Palette = { sky: ['#03101f', '#13658f', '#05121f'], glow: '#5fe2ff', light: '#e9fdff', dark: '#05141f' };

const PORCELAIN = '#d9cfe2';
const GLOVE = '#d8d2e6';

// ===== STAGE =====
/** One hanging velvet curtain, gathered at height `tie`. side 1 = left edge, -1 = right edge. */
const curtain = (side: 1 | -1, wide: number, tones: [string, string, string], tie = 380): string => {
  const strips = [1, 0.8, 0.6, 0.42, 0.24].map((k, i) => {
    const x = wide * k;
    return p(`M-10 -10L${x} -10C${x + 16} ${tie * 0.4} ${x * 0.92} ${tie * 0.75} ${x * 0.5} ${tie}C${x * 0.72} ${tie + 70} ${x * 0.8} 520 ${x * 0.84} 590L-10 590Z`, `fill="${tones[i % 3]}"`);
  });
  const rope = p(`M-10 ${tie - 10}L${wide * 0.56} ${tie - 6}L${wide * 0.54} ${tie + 8}L-10 ${tie + 8}Z`, 'fill="#b07b34"');
  return g(strips.join('') + rope, side > 0 ? '' : 'translate(432 0) scale(-1 1)');
};
const VELVET: [string, string, string] = ['#3a0f52', '#531a72', '#260a38'];
const WINE: [string, string, string] = ['#5a0f3a', '#7a1a50', '#390824'];
const NAVY: [string, string, string] = ['#0e2358', '#173579', '#091638'];
const moon = (x: number, y: number, r: number, light: string, shade: string): string =>
  c(x, y, r, `fill="${light}" opacity=".9"`) + c(x - r * 0.3, y - r * 0.2, r * 0.18, `fill="${shade}" opacity=".35"`) + c(x + r * 0.32, y + r * 0.26, r * 0.24, `fill="${shade}" opacity=".3"`) + c(x + r * 0.1, y - r * 0.5, r * 0.1, `fill="${shade}" opacity=".3"`);
const boards = (color: string, y = 470): string =>
  p(`M0 ${y}L432 ${y}L432 576L0 576Z`, `fill="${color}"`) + [-300, -180, -90, -30, 30, 90, 180, 300].map((x) => line(`M${216 + x * 0.5} ${y}L${216 + x * 1.5} 576`, 2, '#05030c')).join('');
const shelves = (tone: string, books: string[], seed: string): string => {
  const rnd = seeded(seed);
  let out = p('M0 0L432 0L432 576L0 576Z', `fill="${tone}"`);
  for (let row = 0; row < 6; row++) {
    const y = 90 + row * 94;
    for (let x = 4; x < 428; ) {
      const w = 9 + rnd() * 14;
      const h = 48 + rnd() * 28;
      if (rnd() > 0.12) out += p(`M${x} ${y}L${x} ${y - h}L${x + w} ${y - h}L${x + w} ${y}Z`, `fill="${books[Math.floor(rnd() * books.length)]}"`);
      x += w + 2;
    }
    out += p(`M0 ${y}L432 ${y}L432 ${y + 9}L0 ${y + 9}Z`, 'fill="#0a0a18"');
  }
  return out;
};

// ===== PROPS =====
const at = (layers: Layer[], x: number, y: number, s = 1, turn = 0): Layer[] => move(layers, `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
const topHat = (color: string, band: string): Layer[] => [
  { svg: p('M-46 2C-40 -40 -48 -78 -58 -112C-30 -124 30 -124 58 -112C48 -78 40 -40 46 2Z'), m: 'silk', color, puff: 18, fold: crease(-30, -100, -26, -6, 5, 8) + crease(26, -104, 22, -8, -5, 8) },
  { svg: p('M-46 -26C-20 -16 20 -16 46 -26L47 0C20 10 -20 10 -47 0Z'), m: 'silk', color: band, puff: 6 },
  { svg: p('M-94 -8C-60 4 -44 -6 -44 -2C-20 10 20 10 44 -2C44 -6 60 4 94 -8C82 24 40 30 0 30C-40 30 -82 24 -94 -8Z'), m: 'silk', color, puff: 8 },
];
/** Back of a playing card. */
const card = (x: number, y: number, s: number, turn: number, color = '#5b2aa0', trim = '#e7c9ff'): Layer => ({
  svg: g(p('M-34 -52L34 -52L40 -46L40 46L34 52L-34 52L-40 46L-40 -46Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
  m: 'paper',
  color,
  puff: 5,
  shine: g(p('M-31 -43L31 -43L31 43L-31 43Z', `fill="none" stroke="${trim}" stroke-width="3"`) + p('M0 -30L16 0L0 30L-16 0Z', `fill="${trim}"`) + p('M0 -17L9 0L0 17L-9 0Z', 'fill="#000" opacity="0"'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
});
/** Porcelain mask, 100 wide and 140 high. mood 1 = smiling, -1 = weeping. */
const mask = (mood: 1 | -1, color = PORCELAIN): Layer[] => [
  { svg: p('M0 -72C-34 -72 -54 -52 -54 -18C-54 24 -30 60 0 76C30 60 54 24 54 -18C54 -52 34 -72 0 -72Z'), m: 'skin', color, puff: 16, fold: crease(0, -18, 6, 14, -3, 6) + crease(-46, -40, -12, -34, -8 * mood, 4) + crease(46, -40, 12, -34, 8 * mood, 4) },
  {
    svg:
      mood > 0
        ? p('M-42 -10C-32 -28 -16 -26 -10 -10C-20 -16 -32 -16 -42 -10Z') + p('M42 -10C32 -28 16 -26 10 -10C20 -16 32 -16 42 -10Z') + p('M-34 22C-18 34 18 34 34 22C26 54 -26 54 -34 22Z')
        : p('M-42 -22C-30 -20 -16 -14 -10 -4C-22 2 -38 -4 -42 -22Z') + p('M42 -22C30 -20 16 -14 10 -4C22 2 38 -4 42 -22Z') + p('M-24 50C-16 24 16 24 24 50C12 40 -12 40 -24 50Z'),
    m: 'shadow',
    puff: 3,
  },
];
const tears = (x: number, y: number, s: number, color: string): string => g(p('M-28 2L-24 40L-28 58L-32 40Z', `fill="${color}"`) + p('M28 2L32 34L28 48L24 34Z', `fill="${color}"`), `translate(${x} ${y}) scale(${s})`);
/** Open gloved hand reaching up; the wrist is at 0,60. */
const hand = (color = GLOVE): Layer[] => [
  { svg: limb([-26, 22, 10], [-54, 2, 8], [-70, -28, 4]), m: 'silk', color, puff: 6 },
  { svg: limb([24, -16, 8], [38, -50, 7], [50, -84, 3.5]) + limb([9, -24, 8.5], [15, -68, 7.5], [22, -108, 3.5]) + limb([-7, -24, 8.5], [-10, -70, 7.5], [-10, -114, 3.5]) + limb([-22, -18, 8.5], [-33, -58, 7], [-40, -98, 3.5]), m: 'silk', color, puff: 6, fold: crease(10, -62, 22, -66, 2, 4) + crease(-18, -64, -4, -66, 2, 4) + crease(-40, -54, -28, -58, 2, 4) },
  { svg: p('M-24 70L-32 18L-32 -14L-20 -30L24 -30L34 -10L30 24L22 70Z'), m: 'silk', color, puff: 11, fold: crease(-24, 34, 8, -16, -10, 6) },
];
const ruff = (x: number, y: number, rx: number, ry: number, n = 9): string =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 0.5) / n) * Math.PI * 2;
    const d = ((i + 1) / n) * Math.PI * 2;
    const q = (t: number, k: number) => `${(x + Math.cos(t) * rx * k).toFixed(1)} ${(y + Math.sin(t) * ry * k).toFixed(1)}`;
    return p(`M${x} ${y}L${q(a, 0.82)}L${q(b, 1.16)}L${q(d, 0.82)}Z`);
  }).join('');
const loose = (id: string, n: number, color: string, y0 = 60, y1 = 420): string => {
  const rnd = seeded(id);
  return Array.from({ length: n }, () => g(p('M-9 -13L9 -13L9 13L-9 13Z', `fill="${color}" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"`), `translate(${(rnd() * 432).toFixed(0)} ${(y0 + rnd() * (y1 - y0)).toFixed(0)}) rotate(${(rnd() * 180).toFixed(0)}) skewX(${(rnd() * 40 - 20).toFixed(0)}) scale(${(0.6 + rnd() * 0.9).toFixed(2)})`)).join('');
};
const burst = (x: number, y: number, r: number, color: string, n = 10, turn = 0): string =>
  Array.from({ length: n }, (_, i) => g(p(`M-2.5 ${-r * 0.2}L0 ${-r * (i % 2 ? 0.65 : 1)}L2.5 ${-r * 0.2}Z`, `fill="${color}"`), `translate(${x} ${y}) rotate(${turn + (i * 360) / n})`)).join('');
const book = (cover: string): Layer[] => [
  { svg: p('M0 26L-128 6L-122 -74L0 -44L122 -74L128 6Z'), m: 'leather', color: cover, puff: 6 },
  { svg: p('M0 12C-34 -10 -78 -16 -116 -6L-110 -84C-74 -92 -30 -80 0 -56C30 -80 74 -92 110 -84L116 -6C78 -16 34 -10 0 12Z'), m: 'paper', puff: 9, fold: crease(0, -56, 0, 12, 0, 9) + [-66, -52, -38, -24].map((y) => crease(-98, y - 2, -24, y + 14, -5, 2.6) + crease(98, y - 2, 24, y + 14, 5, 2.6)).join('') },
];

// ===== PICTURES =====
export const ART: Record<string, () => Scene> = {
  // A small boy lost under a huge hat, stretching to throw his first real spell
  'ill-apprentice': () => ({
    pal: LORE,
    light: [318, 120],
    far: moon(120, 170, 74, '#a9ccff', '#1f4cab') + boards('#0a1738', 480),
    near: curtain(1, 96, NAVY, 330) + curtain(-1, 60, NAVY, 380),
    layers: [
      { svg: p('M184 300C120 320 60 390 22 500L70 486L74 540L124 506L150 576L236 440Z'), m: 'silk', color: '#8a2348', puff: 20, fold: crease(178, 320, 66, 500, -18, 16) + crease(196, 340, 120, 520, -10, 14) + crease(204, 380, 160, 550, -4, 12) },
      { svg: p('M196 470L186 590L228 590L236 480Z') + p('M238 470L262 590L306 590L276 460Z'), m: 'cloth', color: '#28324f', puff: 12, fold: crease(208, 490, 204, 580, 3, 8) + crease(262, 480, 284, 580, 3, 8) },
      { svg: p('M184 300L262 288L292 386L286 486L180 494L172 386Z'), m: 'cloth', color: '#33508f', puff: 17, fold: crease(228, 306, 236, 486, -5, 9) + crease(192, 380, 220, 330, 5, 9) + crease(276, 390, 250, 330, -5, 9) },
      { svg: limb([192, 322, 18], [150, 380, 16], [172, 430, 12]), m: 'cloth', color: '#3a5aa0', puff: 11, fold: crease(150, 356, 172, 372, 5, 7) },
      { svg: p('M158 424L190 424L196 452L172 462L156 446Z'), m: 'silk', color: GLOVE, puff: 6 },
      { svg: p('M178 286L228 276L270 284L262 316L222 326L182 314Z') + p('M186 306L152 352L172 360L206 318Z'), m: 'cloth', color: '#c9a13e', puff: 9, fold: crease(190, 298, 256, 298, 6, 7) },
      { svg: p('M174 236C172 270 196 298 224 298C254 296 276 268 270 230Z'), m: 'shadow', puff: 12 },
      ...at(topHat('#26346b', '#c9a13e'), 214, 224, 1.02, -12),
      { svg: limb([252, 318, 18], [296, 264, 15], [322, 208, 11]), m: 'cloth', color: '#3a5aa0', puff: 11, fold: crease(270, 284, 296, 296, 5, 7) + crease(292, 244, 314, 254, 4, 6) },
      { svg: line('M312 214L354 116', 8), m: 'wood', color: '#2a2030', puff: 4 },
      { svg: p('M304 198L318 182L338 188L340 210L322 222L306 214Z'), m: 'silk', color: GLOVE, puff: 6, fold: crease(312, 194, 334, 200, 2, 4) },
    ],
    front: c(206, 262, 6, 'fill="#cfe8ff"') + c(238, 258, 6, 'fill="#cfe8ff"') + burst(358, 106, 62, '#dff0ff', 14, 8) + star(358, 106, 38, '#ffffff') + star(290, 70, 14, '#bfe0ff') + star(396, 176, 12, '#bfe0ff') + star(300, 150, 9, '#bfe0ff'),
    mist: 0.5,
  }),

  // A broken puppet whose shadow on the curtain is far larger than itself
  'ill-shadow-doll': () => ({
    pal: HEX,
    light: [240, 60],
    far: p('M0 0L432 0L432 576L0 576Z', 'fill="#6a26a0" opacity=".55"') + [40, 100, 160, 220, 280, 340, 400].map((x) => p(`M${x - 14} 0C${x + 8} 200 ${x - 18} 400 ${x} 576L${x + 18} 576C${x + 6} 400 ${x + 26} 200 ${x + 8} 0Z`, 'fill="#2a0c44" opacity=".6"')).join(''),
    near: p('M250 90C330 70 392 130 384 210C404 230 428 300 432 350L432 576L60 576C60 480 90 420 130 380C90 330 70 260 40 200L70 170L88 210L96 150L118 196L140 140L150 210C160 250 180 280 200 270C180 190 190 110 250 90Z', 'fill="#12041f" opacity=".8"'),
    layers: [
      { svg: limb([214, 420, 13], [186, 486, 11], [204, 560, 9]) + limb([244, 420, 13], [292, 470, 11], [276, 548, 9]), m: 'wood', color: '#8a5a48', puff: 7, fold: crease(178, 480, 196, 492, 0, 5) + crease(282, 464, 302, 474, 0, 5) },
      { svg: p('M180 286L268 276L282 360L300 440L246 424L226 452L204 424L158 446L172 360Z'), m: 'silk', color: '#6b2a86', puff: 15, fold: crease(200, 296, 184, 430, 6, 10) + crease(228, 296, 228, 440, 3, 10) + crease(254, 294, 280, 424, -6, 10) },
      { svg: limb([184, 298, 11], [134, 262, 10], [96, 190, 8]) + limb([266, 290, 11], [318, 326, 10], [340, 398, 8]), m: 'wood', color: '#9a6850', puff: 7, fold: crease(126, 268, 142, 256, 0, 5) + crease(310, 334, 326, 318, 0, 5) },
      { svg: c(134, 262, 13) + c(318, 326, 13) + c(184, 300, 14) + c(266, 292, 14) + p('M84 196L78 164L92 178L98 152L108 178L116 164L110 198Z') + p('M330 398L326 430L340 416L348 440L354 414L364 422L352 394Z'), m: 'bone', color: '#c9a68c', puff: 6 },
      { svg: ruff(224, 282, 56, 20, 11), m: 'cloth', color: '#d9c6e6', puff: 5 },
      ...at(
        [
          { svg: p('M-54 -30C-50 -72 50 -72 54 -30L46 34L20 62L-20 62L-46 34Z'), m: 'bone', color: '#c8b2c6', puff: 16, fold: crease(-34, 22, -34, 58, 0, 4) + crease(34, 22, 34, 58, 0, 4) + crease(12, -60, 28, -10, 6, 4) + crease(28, -10, 18, 6, -3, 3) },
          { svg: c(-22, -6, 15) + p('M10 -18L18 -10L26 -18L32 -12L24 -4L32 4L26 10L18 2L10 10L4 4L12 -4L4 -12Z') + p('M-30 28L30 28L26 46L-26 46Z'), m: 'shadow', puff: 3 },
          { svg: [-22, -11, 0, 11, 22].map((x) => p(`M${x - 4} 27L${x + 4} 27L${x + 3} 47L${x - 3} 47Z`)).join(''), m: 'bone', puff: 2 },
          { svg: p('M-60 -10L-72 -44L-54 -44L-60 -78L-36 -64L-30 -98L-10 -70L6 -104L18 -70L44 -92L42 -60L70 -66L56 -38L66 -6L48 -26L40 -44L22 -30L10 -48L-8 -30L-20 -46L-36 -24L-44 -38Z'), m: 'hair', color: '#3b1a4a', puff: 9, fold: crease(-54, -70, -34, -34, 3, 5) + crease(-26, -88, -14, -40, 3, 5) + crease(6, -92, 10, -50, 0, 5) + crease(38, -82, 26, -40, -3, 5) },
        ],
        230,
        206,
        0.98,
        16
      ),
    ],
    front: line('M94 176L120 -6', 1.6, '#f2d9ff') + line('M340 400L300 -6', 1.6, '#f2d9ff') + line('M246 146L226 -6', 1.6, '#f2d9ff') + line('M190 296L170 -6', 1.6, '#d9a8ff') + c(210, 195, 5, 'fill="#ff7ae0"'),
    mist: 0.6,
  }),

  // Bent over an endless scroll, writing with a feather larger than himself
  'ill-scribe': () => ({
    pal: TIDE,
    light: [128, 110],
    far: shelves('#07182c', ['#10314f', '#184a6b', '#0c2440', '#3a4a6a'], 'scribe'),
    behind: moon(128, 124, 62, '#d6f7ff', '#13658f'),
    layers: [
      { svg: p('M300 214C376 240 420 330 424 460L432 590L150 590C160 500 150 430 176 360C200 290 240 220 300 214Z'), m: 'cloth', color: '#274a6e', puff: 32, fold: crease(320, 240, 386, 580, -34, 18) + crease(290, 270, 330, 580, -20, 16) + crease(250, 310, 262, 580, -14, 14) + crease(210, 360, 200, 580, -4, 12) },
      { svg: p('M306 166C266 150 214 176 190 224C180 246 176 270 182 292C210 304 250 310 286 300C330 286 350 240 340 206C334 186 322 172 306 166Z'), m: 'cloth', color: '#32608a', puff: 19, fold: crease(300, 178, 212, 226, 16, 10) + crease(326, 200, 268, 296, -20, 11) },
      { svg: p('M202 212C186 232 182 262 190 288C206 298 232 298 248 290C260 262 254 230 232 208Z'), m: 'shadow', puff: 11 },
      { svg: p('M190 262L240 256L238 274L214 306L194 288Z'), m: 'cloth', color: '#b9d2da', puff: 8, fold: crease(204, 266, 212, 298, 3, 5) + crease(226, 262, 218, 296, -3, 5) },
      { svg: p('M-10 420C60 380 120 440 190 424C260 408 330 430 442 398L442 474C330 500 270 474 196 494C120 512 60 460 -10 496Z'), m: 'paper', color: '#efe4c4', puff: 5, fold: [0, 1, 2, 3].map((i) => crease(20, 432 + i * 15, 168, 446 + i * 13, 6, 2.6) + crease(210, 440 + i * 13, 380, 428 + i * 14, 6, 2.6)).join('') },
      { svg: limb([282, 356, 25], [216, 402, 20], [158, 392, 12]), m: 'cloth', color: '#38698f', puff: 14, fold: crease(250, 360, 236, 408, 6, 9) + crease(216, 384, 204, 412, 5, 8) },
      { svg: p('M136 440C126 330 90 210 116 60C160 110 196 210 172 320C164 360 152 400 142 442Z'), m: 'bone', color: '#cfeef4', puff: 13, fold: crease(118, 80, 138, 436, 22, 5) + [140, 180, 220, 260, 300].map((y) => crease(134, y + 26, 174, y - 6, -6, 3) + crease(128, y + 26, 106, y - 4, 6, 3)).join('') },
      { svg: p('M130 372L156 366L168 388L156 410L134 408L124 390Z'), m: 'cloth', color: '#d2dbe0', puff: 7, fold: crease(132, 382, 160, 380, 3, 4) + crease(132, 396, 160, 394, 3, 4) },
    ],
    front: eyes(212, 246, '#a9f6ff', 12, 0.9, 10) + star(138, 444, 20, '#ffffff') + line('M50 448C80 446 100 456 134 452', 3.5, '#7ff0ff') + line('M60 470C90 468 110 474 136 472', 3, '#7ff0ff'),
    mist: 0.35,
  }),

  // A street cheat leaning in, fanning marked cards right at you
  'ill-conman': () => ({
    pal: ROSE,
    light: [330, 110],
    far: p('M0 576L0 120L70 90L70 200L120 190L120 576ZM432 576L432 60L350 100L350 230L310 226L310 576Z', 'fill="#2a0a2c"') + [[24, 200], [44, 280], [92, 260], [374, 180], [400, 290], [330, 300]].map(([x, y]) => p(`M${x} ${y}L${x + 13} ${y}L${x + 13} ${y + 22}L${x} ${y + 22}Z`, 'fill="#ffb45e"')).join(''),
    behind: moon(330, 110, 48, '#ffe2f6', '#8a1a6c'),
    layers: [
      { svg: p('M246 240C320 232 384 300 404 420L430 590L120 590L150 430C160 330 190 262 246 240Z'), m: 'leather', color: '#5a2748', puff: 28, fold: crease(280, 262, 360, 580, -30, 18) + crease(240, 270, 230, 580, 12, 16) + crease(200, 310, 170, 580, 6, 13) },
      { svg: p('M232 262L276 262L290 420L250 500L212 420Z'), m: 'silk', color: '#c2417e', puff: 10, fold: crease(252, 276, 250, 480, 0, 7) },
      { svg: p('M196 226L250 262L300 226L330 292L282 332L250 290L210 338L172 292Z'), m: 'leather', color: '#7a3560', puff: 11, fold: crease(204, 244, 210, 322, 6, 8) + crease(296, 244, 290, 318, -6, 8) },
      { svg: p('M194 180C190 226 214 264 244 264C276 262 296 224 290 178Z'), m: 'shadow', puff: 12 },
      ...at(
        [
          { svg: p('M-50 0C-54 -40 -44 -66 -20 -62C-8 -74 14 -74 22 -60C46 -62 52 -34 50 0Z'), m: 'leather', color: '#4c2142', puff: 13, fold: crease(-16, -58, 12, -10, 8, 9) },
          { svg: p('M-49 -16C-20 -4 20 -4 50 -16L50 2C20 14 -20 14 -50 2Z'), m: 'silk', color: '#e06aa8', puff: 4 },
          { svg: p('M-112 -8C-70 12 -52 -2 -50 2C-20 14 20 14 50 2C54 -4 70 6 118 -22C104 30 46 34 0 34C-50 34 -96 28 -112 -8Z'), m: 'leather', color: '#4c2142', puff: 8 },
        ],
        242,
        184,
        1.04,
        9
      ),
      { svg: limb([336, 330, 27], [372, 420, 23], [318, 470, 15]), m: 'leather', color: '#6b2f55', puff: 15, fold: crease(340, 370, 380, 400, 8, 10) + crease(336, 440, 358, 466, 5, 8) },
      { svg: limb([176, 336, 28], [116, 420, 22], [122, 392, 16]), m: 'leather', color: '#6b2f55', puff: 15, fold: crease(120, 372, 166, 396, 8, 10) },
      ...[-62, -38, -14, 10, 34].map((a, i): Layer => {
        const r = ((a - 90) * Math.PI) / 180;
        return card(118 + Math.cos(r) * 84, 392 + Math.sin(r) * 84, 0.98, a, i % 2 ? '#8a2a78' : '#5b2aa0', '#ffd9f4');
      }),
      { svg: p('M94 372L122 362L146 376L146 402L120 414L96 402Z') + limb([98, 384, 7], [84, 356, 6]) + limb([140, 380, 7], [150, 352, 6]), m: 'silk', color: GLOVE, puff: 7, fold: crease(106, 380, 142, 384, 3, 4) + crease(106, 394, 140, 396, 3, 4) },
    ],
    front: p('M214 236C230 250 260 250 278 230C268 260 226 262 214 236Z', 'fill="#ffd0ee"') + p('M256 212C264 204 276 204 284 208C276 216 264 218 256 212Z', 'fill="#ff7ad0"') + star(44, 306, 13, '#ffe6f8'),
    mist: 0.5,
  }),

  // Tall and veiled; chained books lift their covers around her like wings
  'ill-librarian': () => ({
    pal: LORE,
    light: [216, 96],
    far: shelves('#0a1536', ['#1d3a7c', '#2b4f9c', '#14285a', '#4a3f7c'], 'librarian'),
    behind: c(216, 150, 104, 'fill="none" stroke="#9fd0ff" stroke-width="3"') + c(216, 150, 92, 'fill="none" stroke="#5ea9ff" stroke-width="1.5"') + c(216, 130, 34, 'fill="#dbeeff" opacity=".8"'),
    layers: [
      ...at(book('#7a2e3a'), 86, 220, 0.6, -28),
      ...at(book('#2f6a5a'), 350, 206, 0.6, 26),
      ...at(book('#6a4a1e'), 62, 356, 0.5, 14),
      ...at(book('#4a2c78'), 374, 344, 0.5, -16),
      { svg: p('M176 250C140 330 120 460 96 590L336 590C312 460 292 330 256 250Z'), m: 'silk', color: '#25386f', puff: 28, fold: crease(190, 290, 146, 580, 10, 15) + crease(214, 300, 212, 580, 3, 14) + crease(242, 290, 286, 580, -10, 15) + crease(166, 340, 116, 580, 6, 10) + crease(266, 340, 316, 580, -6, 10) },
      { svg: p('M150 176L186 262L216 290L246 262L282 176L300 262L262 324L216 344L170 324L132 262Z'), m: 'leather', color: '#3c4f96', puff: 11, fold: crease(152, 200, 180, 306, 8, 9) + crease(280, 200, 252, 306, -8, 9) },
      { svg: p('M216 118L166 34L150 96C136 140 140 200 158 262L186 292L216 304L246 292L274 262C292 200 296 140 282 96L266 34Z'), m: 'silk', color: '#4a62bc', puff: 15, fold: crease(168, 48, 164, 250, 16, 11) + crease(264, 48, 268, 250, -16, 11) + crease(158, 210, 200, 290, 8, 8) + crease(274, 210, 232, 290, -8, 8) },
      { svg: p('M216 122C188 132 176 158 176 190C178 226 196 254 216 268C236 254 254 226 256 190C256 158 244 132 216 122Z'), m: 'shadow', puff: 15 },
      { svg: p('M180 206L216 218L252 206C250 238 234 260 216 272C198 260 182 238 180 206Z'), m: 'silk', color: '#8a2b5e', puff: 8, fold: crease(190, 218, 212, 258, 4, 6) + crease(242, 218, 220, 258, -4, 6) },
      { svg: p('M216 100L240 118L216 136L192 118Z') + p('M196 118L160 100L166 112L194 126ZM236 118L272 100L266 112L238 126Z'), m: 'gold', puff: 4 },
      ...at(book('#1c2450'), 216, 420, 0.86, 0),
      { svg: p('M96 380L132 372L144 392L128 408L100 404Z') + p('M336 380L300 372L288 392L304 408L332 404Z'), m: 'bone', color: '#c9cbe0', puff: 6, fold: crease(104, 386, 138, 384, 2, 4) + crease(104, 396, 136, 396, 2, 4) + crease(328, 386, 294, 384, 2, 4) + crease(328, 396, 296, 396, 2, 4) },
    ],
    front: c(198, 178, 14, 'fill="none" stroke="#bfe0ff" stroke-width="3"') + c(234, 178, 14, 'fill="none" stroke="#bfe0ff" stroke-width="3"') + c(198, 178, 6, 'fill="#e8f5ff"') + c(234, 178, 6, 'fill="#e8f5ff"') + p('M160 366L216 310L272 366L216 380Z', 'fill="#bfe2ff" opacity=".35"') + star(216, 336, 22, '#ffffff') + loose('lib', 9, '#dcebff', 280, 370),
    mist: 0.4,
  }),

  // Three masks, one stage, one costume of grief
  'ill-tragedy-troupe': () => ({
    pal: HEX,
    light: [216, 70],
    near: curtain(1, 92, VELVET, 420) + curtain(-1, 92, VELVET, 420) + boards('#1c0a2c', 500),
    behind: p('M176 -10L256 -10L380 500L52 500Z', 'fill="#f3d8ff" opacity=".22"') + p('M200 -10L232 -10L300 500L132 500Z', 'fill="#ffffff" opacity=".25"'),
    layers: [
      { svg: p('M106 292C54 330 32 440 22 590L212 590L170 320Z'), m: 'silk', color: '#a02a6a', puff: 22, fold: crease(100, 320, 60, 580, 10, 13) + crease(130, 320, 126, 580, 6, 12) },
      { svg: p('M326 292C378 330 400 440 410 590L220 590L262 320Z'), m: 'silk', color: '#3a3f9a', puff: 22, fold: crease(332, 320, 372, 580, -10, 13) + crease(302, 320, 306, 580, -6, 12) },
      { svg: ruff(108, 300, 62, 22, 11) + ruff(324, 300, 62, 22, 11), m: 'cloth', color: '#d6c4e2', puff: 5 },
      { svg: p('M54 236C30 180 60 120 104 136C120 96 172 122 160 176C176 200 170 232 160 250Z') + c(62, 150, 9), m: 'silk', color: '#c23a80', puff: 14, fold: crease(70, 160, 86, 236, 8, 8) + crease(124, 140, 142, 226, -8, 8) },
      { svg: p('M378 236C402 180 372 120 328 136C312 96 260 122 272 176C256 200 262 232 272 250Z') + c(370, 150, 9), m: 'silk', color: '#5058c0', puff: 14, fold: crease(362, 160, 346, 236, -8, 8) + crease(308, 140, 290, 226, 8, 8) },
      ...at(mask(1, '#dcc6da'), 110, 226, 0.92, -14),
      ...at(mask(1, '#c4c8e2'), 322, 226, 0.92, 14),
      { svg: p('M216 250C150 280 128 400 104 590L328 590C304 400 282 280 216 250Z'), m: 'silk', color: '#4b2170', puff: 26, fold: crease(190, 300, 146, 580, 10, 15) + crease(216, 310, 216, 580, 0, 15) + crease(242, 300, 286, 580, -10, 15) },
      { svg: limb([164, 350, 18], [140, 420, 15], [196, 412, 10]) + limb([268, 350, 18], [292, 420, 15], [236, 412, 10]), m: 'silk', color: '#61308c', puff: 11, fold: crease(140, 390, 168, 396, 5, 7) + crease(292, 390, 264, 396, -5, 7) },
      { svg: p('M190 398L216 386L242 398L236 426L216 436L196 426Z'), m: 'silk', color: GLOVE, puff: 6, fold: crease(204, 394, 206, 428, 0, 4) + crease(228, 394, 226, 428, 0, 4) },
      { svg: ruff(216, 268, 78, 27, 13), m: 'cloth', color: '#ece0f4', puff: 5 },
      { svg: p('M216 20C180 60 150 90 146 170C156 230 180 250 216 262C252 250 276 230 286 170C282 90 252 60 216 20Z'), m: 'silk', color: '#32124e', puff: 18, fold: crease(212, 40, 162, 180, -14, 10) + crease(220, 40, 270, 180, 14, 10) },
      ...at(mask(-1, '#efe6f4'), 216, 172, 1.14, 0),
    ],
    front: tears(216, 172, 1.14, '#d97bff') + c(186, 158, 3.5, 'fill="#f3c8ff"') + c(246, 158, 3.5, 'fill="#f3c8ff"'),
    mist: 0.5,
  }),

  // Half a figure in the gap of the curtain, passing a spark out in secret
  'ill-assistant': () => ({
    pal: ROSE,
    light: [130, 150],
    far: moon(120, 130, 60, '#ffd6f2', '#8a1a6c') + boards('#260a28', 480),
    layers: [
      { svg: p('M246 250C200 270 180 340 182 430L172 590L380 590L372 270Z'), m: 'silk', color: '#3d2a6a', puff: 22, fold: crease(226, 280, 200, 580, 12, 13) + crease(262, 280, 252, 580, 6, 12) },
      { svg: p('M224 252L262 300L300 252L296 300L262 330L226 300Z'), m: 'cloth', color: '#e8d6ea', puff: 6 },
      { svg: p('M204 146C172 100 156 40 176 10C204 20 226 80 232 140Z') + p('M256 136C258 90 276 30 306 20C322 50 306 110 284 150Z'), m: 'fur', color: '#cdb6d6', puff: 11, fold: crease(180, 28, 216, 140, -8, 13) + crease(300, 36, 268, 142, 8, 13) },
      { svg: p('M252 122C210 122 190 156 194 196C198 236 224 264 254 268C290 262 312 230 312 190C310 150 290 122 252 122Z'), m: 'skin', color: '#e2d3e6', puff: 19, fold: crease(236, 226, 252, 236, 3, 5) + crease(268, 226, 252, 236, -3, 5) + crease(252, 212, 252, 238, 0, 4) },
      { svg: p('M206 184C216 166 238 168 244 188C232 200 214 200 206 184Z') + p('M298 184C288 166 266 168 260 188C272 200 290 200 298 184Z') + p('M244 208L260 208L252 218Z'), m: 'shadow', puff: 3 },
      { svg: limb([214, 330, 21], [156, 380, 18], [116, 330, 12]), m: 'silk', color: '#4b3682', puff: 13, fold: crease(180, 336, 190, 384, 6, 9) + crease(134, 344, 160, 356, 4, 7) },
      ...at(hand(), 104, 306, 0.72, -14),
      { svg: p('M262 -10C250 120 300 240 262 350C240 430 276 500 268 590L450 590L450 -10Z'), m: 'silk', color: '#a01c5a', puff: 24, fold: crease(290, -10, 292, 590, -34, 20) + crease(330, -10, 336, 590, -26, 22) + crease(376, -10, 380, 590, -20, 22) + crease(414, -10, 416, 590, -12, 18) },
      { svg: p('M250 330L286 322L318 334L320 352L290 358L252 352Z') + limb([262, 336, 7], [304, 336, 6]) + limb([262, 348, 7], [306, 350, 6]), m: 'silk', color: GLOVE, puff: 6, fold: crease(258, 342, 312, 343, 2, 4) },
      { svg: p('M-10 -10L60 -10C70 160 40 330 -10 420Z'), m: 'silk', color: '#7a1548', puff: 20, fold: crease(36, -10, 20, 340, 14, 14) + crease(8, -10, 2, 380, 8, 12) },
    ],
    front: eyes(225, 184, '#ff8adf', 0.1, 0.9, 0) + eyes(279, 184, '#ff8adf', 0.1, 0.9, 0) + star(96, 214, 46, '#ffffff') + burst(96, 214, 56, '#ffc0ec', 12, 15) + star(146, 168, 15, '#ffd9f4') + star(52, 160, 12, '#ffd9f4') + star(152, 262, 10, '#ffd9f4'),
    mist: 0.45,
  }),

  // Floating above you with arms wide; the face is simply missing
  'ill-faceless': () => ({
    pal: HEX,
    light: [216, 150],
    behind: moon(216, 170, 128, '#efd0ff', '#5c1a90'),
    far: curtain(1, 70, VELVET, 480) + curtain(-1, 70, VELVET, 480),
    layers: [
      { svg: p('M216 236C160 190 90 190 10 110C26 190 6 230 24 300C50 290 60 320 58 366C88 344 106 370 110 420C140 392 160 420 168 500L216 590L264 500C272 420 292 392 322 420C326 370 344 344 374 366C372 320 382 290 408 300C426 230 406 190 422 110C342 190 272 190 216 236Z'), m: 'silk', color: '#5a1c86', puff: 22, fold: crease(196, 252, 34, 160, 20, 15) + crease(190, 270, 44, 290, 16, 15) + crease(194, 290, 90, 370, 12, 14) + crease(202, 310, 154, 430, 8, 13) + crease(236, 252, 398, 160, -20, 15) + crease(242, 270, 388, 290, -16, 15) + crease(238, 290, 342, 370, -12, 14) + crease(230, 310, 278, 430, -8, 13) },
      { svg: p('M184 260L248 260L262 360L238 470L216 580L194 470L170 360Z'), m: 'silk', color: '#241236', puff: 16, fold: crease(200, 280, 206, 540, -5, 9) + crease(232, 280, 226, 540, 5, 9) },
      { svg: limb([184, 278, 15], [122, 268, 12], [66, 214, 8]) + limb([248, 278, 15], [310, 268, 12], [366, 214, 8]), m: 'silk', color: '#341a4e', puff: 9, fold: crease(130, 256, 122, 280, 2, 7) + crease(302, 256, 310, 280, -2, 7) },
      ...at(hand(), 48, 182, 0.56, -42),
      ...at(hand(), 384, 182, 0.56, 42).map((l) => l),
      { svg: p('M172 244L216 282L260 244L276 214L246 236L216 246L186 236L156 214Z'), m: 'silk', color: '#8a2fb4', puff: 8 },
      { svg: p('M216 100C178 100 166 138 170 176C174 216 194 246 216 252C238 246 258 216 262 176C266 138 254 100 216 100Z'), m: 'skin', color: '#e6daf0', puff: 24, fold: crease(236, 112, 246, 176, 8, 4) + crease(246, 176, 228, 206, -5, 3.4) + crease(246, 176, 258, 190, 3, 3) },
      ...at(topHat('#2b1240', '#c93fd8'), 216, 118, 0.78, -5),
      ...at(mask(1), 82, 330, 0.42, -20),
      ...at(mask(-1), 352, 326, 0.42, 18),
      ...at(mask(-1), 120, 108, 0.34, 22),
      ...at(mask(1), 324, 104, 0.34, -20),
    ],
    front: star(216, 316, 20, '#ff9cf4') + line('M82 300C60 250 90 160 118 132M352 298C376 250 346 160 322 128', 1.6, '#e8a8ff'),
    mist: 0.6,
  }),

  // Lunging sideways, a storm of sparks turning between both hands
  'ill-conjurer': () => ({
    pal: TIDE,
    light: [104, 220],
    far: p('M0 576L0 380L60 330L110 390L170 300L240 390L320 280L432 400L432 576Z', 'fill="#0a2a44"') + moon(330, 100, 40, '#cdf6ff', '#13658f'),
    behind: c(112, 226, 78, 'fill="none" stroke="#7ff0ff" stroke-width="3"') + c(112, 226, 92, 'fill="none" stroke="#4fc8f0" stroke-width="1.5" stroke-dasharray="20 12"'),
    layers: [
      { svg: p('M270 280C350 300 410 380 440 500L396 480L410 560L350 510L330 590L250 520Z'), m: 'silk', color: '#1c5b86', puff: 20, fold: crease(290, 300, 410, 490, -20, 15) + crease(280, 330, 370, 540, -14, 14) },
      { svg: p('M232 282L304 288L322 400L372 590L280 590L262 470L176 590L104 590L206 420Z'), m: 'cloth', color: '#256a8c', puff: 20, fold: crease(260, 300, 254, 450, 8, 11) + crease(290, 320, 326, 580, -12, 13) + crease(216, 430, 136, 580, -8, 12) },
      { svg: p('M214 398L320 392L324 414L210 424Z'), m: 'gold', puff: 5 },
      { svg: limb([284, 304, 20], [232, 366, 17], [168, 300, 11]), m: 'cloth', color: '#2f7fa4', puff: 12, fold: crease(236, 326, 258, 354, 5, 9) + crease(186, 330, 210, 318, -4, 7) },
      { svg: p('M236 296C224 266 216 236 232 208L292 206C314 236 310 280 296 304Z'), m: 'cloth', color: '#2a7396', puff: 13, fold: crease(290, 220, 280, 296, -6, 8) },
      { svg: p('M214 196C208 226 218 262 238 272C262 270 282 240 280 200Z'), m: 'shadow', puff: 10 },
      { svg: p('M180 214C220 226 270 218 318 178C300 170 292 160 296 136C304 100 344 90 372 118C358 60 290 40 254 84C234 110 228 160 214 190C204 200 190 206 180 214Z'), m: 'cloth', color: '#1a4f78', puff: 16, fold: crease(230, 196, 270, 92, -16, 11) + crease(262, 196, 288, 120, -10, 10) + crease(292, 80, 352, 90, -10, 8) },
      { svg: p('M216 186C244 196 276 186 300 164L306 178C280 204 242 212 212 202Z'), m: 'gold', puff: 4 },
      { svg: limb([246, 306, 19], [190, 250, 15], [150, 182, 10]), m: 'cloth', color: '#3690b4', puff: 12, fold: crease(196, 236, 216, 262, 4, 8) + crease(164, 206, 180, 196, -3, 6) },
      ...at(hand('#c8dde6'), 130, 158, 0.5, -62),
      ...at(hand('#c8dde6'), 150, 292, 0.5, -96),
    ],
    front: eyes(236, 224, '#9ff6ff', 13, 0.95, 10) + burst(98, 226, 70, '#d8fbff', 16, 5) + c(98, 226, 16, 'fill="#ffffff"') + star(98, 226, 52, '#ffffff') + star(48, 152, 15, '#bff6ff') + star(50, 310, 13, '#bff6ff') + star(166, 226, 10, '#bff6ff') + star(120, 110, 10, '#bff6ff'),
    mist: 0.5,
  }),

  // One card goes into the mirror, another hand takes a second one out
  'ill-double-act': () => ({
    pal: ROSE,
    light: [216, 200],
    near: curtain(1, 74, WINE, 460) + curtain(-1, 74, WINE, 460),
    layers: [
      { svg: p('M216 46C120 60 84 150 92 260C98 370 140 450 216 474C292 450 334 370 340 260C348 150 312 60 216 46ZM216 74C290 88 318 160 312 258C306 356 274 426 216 446C158 426 126 356 120 258C114 160 142 88 216 74Z', 'fill-rule="evenodd"') + p('M196 52L216 16L236 52Z') + p('M176 456L216 520L256 456Z'), m: 'gold', puff: 8, fold: crease(104, 200, 112, 330, 4, 6) + crease(328, 200, 320, 330, -4, 6) },
      { svg: p('M216 74C290 88 318 160 312 258C306 356 274 426 216 446C158 426 126 356 120 258C114 160 142 88 216 74Z'), m: 'glass', color: '#7a4ac0', puff: 24, shine: crease(150, 170, 220, 90, 4, 10) + crease(150, 210, 250, 100, 4, 6) },
      card(154, 210, 1.12, -17, '#6d2bb8', '#ffe2fa'),
      card(280, 210, 1.12, 17, '#c2307e', '#ffe2fa'),
      { svg: limb([-20, 500, 40], [64, 400, 30]), m: 'silk', color: '#4a1a6a', puff: 18, fold: crease(10, 430, 50, 456, 6, 11) },
      { svg: limb([452, 500, 40], [368, 400, 30]), m: 'silk', color: '#8a1a58', puff: 18, fold: crease(422, 430, 382, 456, -6, 11) },
      { svg: p('M44 382L84 340L112 366L74 424Z') + p('M388 382L348 340L320 366L358 424Z'), m: 'cloth', color: '#f0e2f2', puff: 7 },
      { svg: p('M78 356L104 306L136 300L150 326L136 356L104 380Z') + limb([112, 312, 9], [134, 270, 7], [142, 250, 4]) + limb([126, 306, 9], [154, 282, 7], [170, 262, 4]), m: 'silk', color: GLOVE, puff: 8, fold: crease(104, 350, 138, 318, 6, 6) },
      { svg: p('M354 356L328 306L296 300L282 326L296 356L328 380Z') + limb([320, 312, 9], [298, 270, 7], [290, 250, 4]) + limb([306, 306, 9], [278, 282, 7], [262, 262, 4]), m: 'silk', color: GLOVE, puff: 8, fold: crease(328, 350, 294, 318, -6, 6) },
    ],
    front: p('M216 84L222 180L212 230L222 300L216 436L206 300L198 232L210 180Z', 'fill="#ffffff"') + line('M216 200L176 152M216 206L262 150M214 262L166 312M218 262L270 316', 2, '#ffd2f4') + star(216, 216, 60, '#ffffff') + star(154, 130, 12, '#ffd9f4') + star(284, 126, 12, '#ffd9f4'),
    mist: 0.4,
  }),

  // The hat opens and the whole night comes out of it
  'ill-grand-illusion': () => ({
    pal: LORE,
    light: [216, 200],
    near: curtain(1, 84, NAVY, 440) + curtain(-1, 84, NAVY, 440) + boards('#0a1433', 490),
    behind: p('M150 380C110 280 40 160 -10 -20L442 -20C392 160 322 280 282 380Z', 'fill="#5ea9ff" opacity=".3"') + p('M176 380C150 260 120 140 100 -20L332 -20C312 140 282 260 256 380Z', 'fill="#eaf5ff" opacity=".32"') + moon(216, 128, 62, '#ffffff', '#3a6cc8'),
    layers: [
      { svg: p('M206 196C168 186 128 160 96 116L112 118C94 96 84 74 82 50C112 84 148 98 176 122C196 138 210 156 220 176Z'), m: 'skin', color: '#c9d8f4', puff: 8, fold: crease(98, 74, 196, 172, 10, 5) + crease(118, 126, 196, 180, 6, 5) },
      { svg: p('M214 190C210 150 232 104 276 66C290 54 316 44 342 40C336 62 326 80 312 96L330 98C314 122 294 134 282 142L294 148C276 172 250 190 232 200Z'), m: 'skin', color: '#e6eeff', puff: 9, fold: crease(322, 54, 230, 176, 12, 5) + crease(314, 100, 238, 182, 8, 5) + crease(284, 146, 240, 190, 5, 4) },
      { svg: p('M168 176C178 164 196 164 206 174C224 180 244 194 252 214L292 250L262 250L254 268L232 238C206 236 186 218 180 196L158 186Z'), m: 'skin', color: '#f2f6ff', puff: 12, fold: crease(252, 222, 276, 246, 0, 4) },
      card(100, 214, 0.62, -34, '#2f5fc8', '#e6f2ff'),
      card(336, 206, 0.62, 30, '#5b2aa0', '#e6f2ff'),
      card(138, 290, 0.52, 22, '#5b2aa0', '#e6f2ff'),
      card(298, 292, 0.52, -24, '#2f5fc8', '#e6f2ff'),
      card(56, 304, 0.44, 48, '#2f5fc8', '#e6f2ff'),
      card(382, 308, 0.44, -50, '#5b2aa0', '#e6f2ff'),
      { svg: e(216, 380, 126, 30), m: 'silk', color: '#1c2a5e', puff: 6 },
      { svg: e(216, 380, 92, 19), m: 'shadow', color: '#a9d4ff', puff: 5 },
      { svg: p('M118 384C150 406 282 406 314 384C300 440 306 500 322 552C260 574 172 574 110 552C126 500 132 440 118 384Z'), m: 'silk', color: '#22357a', puff: 24, fold: crease(152, 410, 146, 550, 8, 12) + crease(276, 410, 284, 550, -8, 12) + crease(214, 416, 214, 560, 2, 10) },
      { svg: p('M120 396C152 420 280 420 312 396L308 430C274 450 158 450 124 430Z'), m: 'silk', color: '#8a2ac0', puff: 7 },
      { svg: p('M190 420L216 432L242 420L242 448L216 438L190 448Z'), m: 'gold', puff: 4 },
    ],
    front: line('M216 372L196 330L226 306L200 262L228 236L214 204', 5, '#ffffff') + line('M226 372L262 336L250 314L290 268', 3, '#bfe0ff') + line('M204 372L166 342L180 318L146 262', 3, '#bfe0ff') + e(216, 378, 70, 9, 'fill="#ffffff" opacity=".7"') + c(182, 180, 2.5, 'fill="#16307a"') + star(66, 160, 14, '#ffffff') + star(362, 146, 16, '#ffffff') + star(272, 236, 12, '#dcefff') + star(166, 226, 12, '#dcefff'),
    mist: 0.5,
    embers: 1,
  }),

  // A porcelain mouth tells the top card of the deck what it will be
  'ill-whisper': () => ({
    pal: LORE,
    light: [120, 80],
    far: moon(116, 96, 70, '#cfe4ff', '#1f4cab') + curtain(-1, 120, NAVY, 520),
    layers: [
      { svg: p('M340 44C306 60 282 92 262 128C250 150 214 170 206 192C204 204 224 204 228 212C216 220 212 232 222 240C216 250 222 262 232 266C232 288 250 306 290 304C318 318 340 320 356 314C392 230 392 120 340 44C306 60 282 92 262 128C250 150 214 170 206 192Z'), m: 'skin', color: '#cdd3ea', puff: 20, fold: crease(208, 200, 244, 196, -5, 6) + crease(244, 268, 280, 262, 4, 6) + crease(318, 62, 330, 118, 5, 4) + crease(322, 152, 316, 232, -6, 4) },
      { svg: p('M262 140C284 118 326 116 346 136C326 154 286 158 262 140Z'), m: 'shadow', puff: 4 },
      { svg: p('M452 -20C380 -30 316 0 300 52C330 40 350 60 362 100C380 170 376 260 344 318C330 350 380 420 452 430Z'), m: 'silk', color: '#2b3f96', puff: 24, fold: crease(330, 30, 392, 330, -30, 16) + crease(372, 10, 424, 380, -26, 16) },
      { svg: p('M222 222C240 212 264 214 288 234C262 240 240 240 226 238Z') + p('M224 242C244 246 266 246 286 238C272 262 242 268 230 262Z'), m: 'silk', color: '#5a3bd0', puff: 6 },
      ...[0, 1, 2, 3, 4, 5].map((i): Layer => ({ svg: p(`M44 ${470 - i * 9}L196 ${440 - i * 9}L300 ${478 - i * 9}L142 ${518 - i * 9}Z`), m: 'paper', color: i % 2 ? '#e4ecff' : '#6f92ea', puff: 3 })),
      { svg: limb([352, 590, 44], [330, 500, 30], [286, 436, 18]), m: 'silk', color: '#2a3f8c', puff: 18, fold: crease(316, 530, 358, 516, 6, 11) + crease(296, 470, 330, 460, 4, 9) },
      { svg: p('M76 404L58 296L166 262L196 372Z'), m: 'paper', color: '#2f56c0', puff: 6, shine: p('M86 392L70 304L160 276L184 366Z', 'fill="none" stroke="#dcecff" stroke-width="3"') + p('M80 336C106 304 146 300 170 326C144 352 108 356 80 336Z', 'fill="none" stroke="#dcecff" stroke-width="3.5"') },
      { svg: p('M276 416L304 430L300 458L270 456L252 436Z') + limb([270, 432, 9], [226, 402, 7], [190, 374, 4.5]) + limb([264, 446, 9], [226, 428, 7], [192, 404, 4.5]), m: 'silk', color: GLOVE, puff: 7, fold: crease(226, 396, 222, 410, 0, 4) },
    ],
    front: line('M214 244C170 238 176 276 150 270C126 266 128 296 122 318', 5, '#bfe2ff') + line('M210 250C182 256 186 290 162 288', 2.5, '#8cc6ff') + c(125, 328, 13, 'fill="#e8f5ff"') + c(125, 328, 5, 'fill="#1a3a90"') + star(60, 250, 12, '#dcefff') + star(196, 300, 10, '#dcefff') + p('M286 137C300 128 320 128 332 137C320 144 300 144 286 137Z', 'fill="#8cc6ff"'),
    mist: 0.4,
  }),

  // A broken hand mirror flashes; every splinter shows the same eye
  'ill-glint': () => ({
    pal: HEX,
    light: [226, 190],
    far: curtain(1, 110, VELVET, 560) + curtain(-1, 110, VELVET, 560),
    layers: [
      { svg: limb([120, 590, 42], [150, 500, 30]), m: 'silk', color: '#5a1c86', puff: 18, fold: crease(110, 540, 170, 530, 6, 11) },
      ...at(
        [
          { svg: p('M-15 96L-11 250L-20 290L20 290L11 250L15 96Z'), m: 'gold', color: '#b98a3a', puff: 7, fold: crease(-10, 130, 10, 136, 0, 5) + crease(-10, 170, 10, 176, 0, 5) },
          { svg: p('M0 -126C-74 -122 -112 -66 -108 0C-104 62 -58 104 0 112C58 104 104 62 108 0C112 -66 74 -122 0 -126ZM0 -98C56 -96 84 -54 82 0C80 48 46 82 0 88C-46 82 -80 48 -82 0C-84 -54 -56 -96 0 -98Z', 'fill-rule="evenodd"') + p('M-22 -120L0 -158L22 -120Z') + p('M-104 -20L-134 0L-104 20Z') + p('M104 -20L134 0L104 20Z'), m: 'gold', color: '#c69a48', puff: 8 },
          { svg: p('M-4 -96L-78 -40L-30 -10Z') + p('M-80 -30L-34 -4L-72 42Z') + p('M-28 0L-64 52L-10 86Z') + p('M4 -96L-22 -14L30 -30L58 -72Z') + p('M64 -66L38 -26L82 -2Z'), m: 'glass', color: '#a77cf0', puff: 6 },
          { svg: p('M-16 2L2 86L36 74L18 14Z') + p('M36 -18L82 10L46 66L26 10Z'), m: 'glass', color: '#d7a8ff', puff: 6 },
        ],
        206,
        212,
        1,
        14
      ),
      { svg: p('M330 90L372 60L364 118Z') + p('M356 190L410 200L372 236Z') + p('M330 300L380 330L336 346Z') + p('M70 120L38 84L92 92Z') + p('M50 270L18 300L66 306Z'), m: 'glass', color: '#d3aaff', puff: 4 },
      { svg: p('M120 480L126 432L170 424L190 450L184 490L150 506Z') + limb([132, 446, 9], [178, 440, 7]) + limb([132, 464, 9], [180, 458, 7]) + limb([136, 482, 9], [178, 476, 7]), m: 'silk', color: GLOVE, puff: 7, fold: crease(132, 455, 182, 449, 2, 4) + crease(134, 473, 182, 467, 2, 4) },
    ],
    front:
      [[162, 178, 0.8, -20], [246, 142, 0.7, 10], [146, 232, 0.6, 30], [252, 244, 0.75, -10], [204, 270, 0.5, 40]].map(([x, y, s, a]) => g(p('M-20 0C-8 -12 8 -12 20 0C8 11 -8 11 -20 0Z', 'fill="none" stroke="#ffd6ff" stroke-width="3"') + c(0, 0, 6, 'fill="#ff8af0"'), `translate(${x} ${y}) rotate(${a}) scale(${s})`)).join('') + star(276, 118, 84, '#ffffff') + burst(276, 118, 70, '#f3c4ff', 12, 22) + star(366, 214, 13, '#ffffff') + star(58, 98, 11, '#ffffff'),
    mist: 0.5,
  }),

  // Fog hangs like stage curtains and closes round one lantern bearer
  'ill-mist': () => ({
    pal: TIDE,
    light: [216, 170],
    far: p('M0 576L0 300L40 200L70 300L110 250L140 330L432 330L432 576Z M432 340L400 180L372 300L340 220L310 330Z', 'fill="#0b2c44"'),
    behind: moon(216, 156, 86, '#e2fbff', '#2f86ac'),
    layers: [
      { svg: p('M216 170C196 172 184 196 188 224C166 250 160 330 146 450L290 450C276 330 268 250 244 224C250 196 238 172 216 170Z'), m: 'cloth', color: '#1b3f5c', puff: 17, fold: crease(206, 240, 182, 440, 6, 9) + crease(228, 240, 252, 440, -6, 9) + crease(216, 176, 196, 220, -5, 6) },
      { svg: limb([238, 262, 12], [280, 266, 10], [300, 236, 7]), m: 'cloth', color: '#24526f', puff: 8 },
      { svg: p('M290 244L316 244L322 292L284 292Z') + p('M294 244L304 226L314 244Z'), m: 'gold', color: '#8a7a3a', puff: 4 },
      { svg: p('M-10 -10L130 -10C150 90 90 150 110 240C128 320 60 350 84 440C96 490 60 540 70 590L-10 590Z'), m: 'glass', color: '#7fc3d8', puff: 26, fold: crease(96, 0, 60, 590, 24, 18) + crease(50, 0, 26, 590, 16, 18) },
      { svg: p('M442 -10L306 -10C280 80 350 140 326 226C308 300 372 350 350 430C340 490 374 540 364 590L442 590Z'), m: 'glass', color: '#7fc3d8', puff: 26, fold: crease(336, 0, 374, 590, -24, 18) + crease(384, 0, 404, 590, -16, 18) },
      { svg: p('M-10 400C70 350 130 420 210 384C290 350 350 420 442 372L442 590L-10 590Z'), m: 'glass', color: '#5fb0c8', puff: 34 },
      { svg: p('M-10 470C90 430 160 500 250 456C320 424 380 480 442 450L442 590L-10 590Z'), m: 'glass', color: '#8fd6e6', puff: 34 },
    ],
    front: c(303, 268, 12, 'fill="#fff6d2"') + star(303, 268, 34, '#fff3c0') + eyes(216, 206, '#aef6ff', 9, 0.7, 6),
    mist: 1,
    embers: 0.3,
  }),

  // The chain snaps and the book looks back
  'ill-tome-secret': () => ({
    pal: LORE,
    light: [216, 170],
    far: shelves('#081232', ['#16306e', '#203f8a', '#101f4a', '#3a2f6a'], 'tome'),
    behind: p('M120 330L40 -20L392 -20L312 330Z', 'fill="#bfe0ff" opacity=".28"') + p('M170 330L136 -20L296 -20L262 330Z', 'fill="#ffffff" opacity=".3"'),
    layers: [
      { svg: p('M60 470L372 470L412 560L20 560Z') + p('M120 430L312 430L336 474L96 474Z'), m: 'stone', color: '#3a4470', puff: 9, fold: crease(120, 500, 320, 500, 0, 8) },
      { svg: p('M28 350L206 408L216 416L226 408L404 350L412 372L230 436L216 442L202 436L20 372Z'), m: 'leather', color: '#6a2a58', puff: 7 },
      { svg: p('M216 412C170 370 100 346 34 352L56 214C116 210 176 236 216 280C256 236 316 210 376 214L398 352C332 346 262 370 216 412Z'), m: 'paper', color: '#e2d9c0', puff: 15, fold: crease(216, 280, 216, 412, 0, 14) + [0, 1, 2, 3, 4].map((i) => crease(74, 240 + i * 21, 186, 278 + i * 23, -9, 3) + crease(358, 240 + i * 21, 246, 278 + i * 23, 9, 3)).join('') },
      { svg: p('M56 214C116 210 176 236 216 280C190 214 150 170 104 158C92 176 72 196 56 214Z'), m: 'paper', color: '#f2ead4', puff: 9, fold: crease(100, 180, 196, 250, -10, 4) },
      { svg: Array.from({ length: 7 }, (_, i) => g(p('M-15 -8L15 -8L18 0L15 8L-15 8L-18 0ZM-9 -3L9 -3L9 3L-9 3Z', 'fill-rule="evenodd"'), `translate(${40 + i * 23} ${442 - i * 9 + (i % 2) * 5}) rotate(${-22 + (i % 2) * 40})`)).join('') + Array.from({ length: 7 }, (_, i) => g(p('M-15 -8L15 -8L18 0L15 8L-15 8L-18 0ZM-9 -3L9 -3L9 3L-9 3Z', 'fill-rule="evenodd"'), `translate(${392 - i * 23} ${442 - i * 9 + (i % 2) * 5}) rotate(${22 - (i % 2) * 40})`)).join(''), m: 'steel', puff: 3 },
      { svg: p('M196 420L240 414L248 462L200 470Z') + p('M202 420C192 380 226 366 236 392', 'fill="none" stroke="#fff" stroke-width="9"'), m: 'gold', puff: 6, fold: p('M218 432L226 431L224 444L230 456L216 458L221 444Z', 'fill="#000"') },
    ],
    front: p('M126 176C160 120 272 120 306 176C272 230 160 230 126 176Z', 'fill="none" stroke="#dff0ff" stroke-width="5"') + c(216, 176, 34, 'fill="#5ea9ff"') + c(216, 176, 34, 'fill="none" stroke="#ffffff" stroke-width="3"') + p('M216 146L226 176L216 206L206 176Z', 'fill="#061030"') + burst(216, 176, 120, '#bfe0ff', 18, 10) + star(110, 110, 14, '#ffffff') + star(324, 104, 14, '#ffffff') + star(92, 280, 9, '#dcefff') + star(340, 282, 9, '#dcefff'),
    mist: 0.4,
  }),

  // The mask smiles; what comes out of it does not
  'ill-forked-tongue': () => ({
    pal: ROSE,
    light: [290, 80],
    behind: moon(280, 110, 90, '#ffd2f0', '#8a1a6c'),
    near: curtain(1, 70, WINE, 520),
    layers: [
      { svg: p('M96 20C30 90 20 260 60 400L110 590L420 590C400 460 432 300 372 150C330 60 200 -20 96 20Z'), m: 'silk', color: '#5a1548', puff: 30, fold: crease(110, 40, 74, 400, 24, 18) + crease(330, 90, 386, 440, 20, 18) + crease(120, 430, 150, 590, 4, 14) + crease(330, 440, 320, 590, 4, 14) },
      { svg: p('M212 62C140 60 98 112 100 190C102 280 152 352 214 382C276 350 324 276 324 188C324 112 284 62 212 62Z'), m: 'skin', color: '#e8d8e8', puff: 32, fold: crease(212, 176, 226, 236, -8, 9) + crease(270, 74, 296, 160, 10, 5) + crease(296, 160, 262, 196, -8, 4) + crease(296, 160, 318, 200, 4, 4) + crease(116, 124, 188, 134, -16, 7) + crease(310, 124, 238, 134, 16, 7) },
      { svg: p('M120 178C138 142 180 146 194 180C174 170 146 168 120 178Z') + p('M306 178C288 142 246 146 232 180C252 170 280 168 306 178Z') + p('M136 254C176 282 250 282 290 254C284 330 240 352 214 352C186 352 144 330 136 254Z'), m: 'shadow', puff: 6 },
      { svg: p('M150 262L162 292L174 270ZM276 262L264 292L252 270Z') + p('M176 344L186 316L198 350ZM250 344L240 316L228 350Z'), m: 'bone', color: '#fff4fb', puff: 3 },
      { svg: p('M190 312C196 296 236 296 240 312C248 370 300 380 300 430C300 470 262 476 240 470C260 490 246 520 214 520C190 520 168 506 154 486C178 494 200 492 204 474C214 440 262 452 262 432C262 410 192 392 190 312Z') + p('M172 494C140 500 104 484 92 452C112 468 140 470 160 456C172 448 196 462 190 480Z') + p('M196 500C186 540 150 566 112 562C136 552 154 530 158 504Z'), m: 'flesh', color: '#d62a68', puff: 11, fold: crease(214, 316, 278, 420, 20, 8) + crease(276, 440, 190, 490, -12, 7) },
    ],
    front: p('M150 170C162 162 176 164 184 174C172 176 160 176 150 170Z', 'fill="#ff7ad0"') + p('M276 170C264 162 250 164 242 174C254 176 266 176 276 170Z', 'fill="#ff7ad0"') + c(150, 476, 3, 'fill="#ffd0f0"') + star(322, 330, 12, '#ffd9f4') + star(78, 320, 10, '#ffd9f4'),
    mist: 0.5,
  }),

  // A crystal bolt tears through the air and through the glass in front of you
  'ill-bolt': () => ({
    pal: LORE,
    light: [330, 100],
    far: moon(340, 96, 52, '#d8eaff', '#1f4cab'),
    behind: p('M440 -30L250 190L210 230L180 210Z', 'fill="#9fd0ff" opacity=".55"') + p('M450 40L260 220L230 250Z', 'fill="#5ea9ff" opacity=".5"') + p('M380 -30L200 200L190 190Z', 'fill="#ffffff" opacity=".6"'),
    layers: [
      card(340, 176, 0.72, 58, '#2f5fc8', '#e6f2ff'),
      card(276, 84, 0.66, 20, '#5b2aa0', '#e6f2ff'),
      card(386, 262, 0.56, 80, '#5b2aa0', '#e6f2ff'),
      card(196, 104, 0.5, -10, '#2f5fc8', '#e6f2ff'),
      { svg: p('M70 370L130 206L262 104L322 164L226 300Z'), m: 'skin', color: '#a9d2ff', puff: 6 },
      { svg: p('M70 370L200 230L226 300Z') + p('M130 206L262 104L200 230Z'), m: 'skin', color: '#5f9cf0', puff: 5, shine: crease(74, 366, 200, 232, 0, 7) + crease(134, 206, 200, 230, 0, 4) },
      { svg: p('M200 230L262 104L322 164Z'), m: 'skin', color: '#7a5ae0', puff: 5, shine: crease(202, 230, 260, 110, 0, 6) + crease(202, 230, 318, 164, 0, 6) },
      { svg: p('M44 300L20 256L66 270Z') + p('M106 420L96 474L138 430Z') + p('M36 392L4 420L48 424Z') + p('M150 372L204 392L160 408Z') + p('M60 214L58 170L92 206Z') + p('M194 330L250 326L214 356Z') + p('M20 340L-6 330L18 318Z'), m: 'glass', color: '#c4e0ff', puff: 4 },
    ],
    front: line('M70 370L20 440M70 370L-6 372M70 370L52 470M70 370L10 290M70 370L128 456M70 370L190 440M70 370L66 250', 2, '#dff0ff') + burst(70, 370, 92, '#ffffff', 16, 6) + c(70, 370, 16, 'fill="#ffffff"') + star(70, 370, 62, '#ffffff') + star(220, 180, 12, '#ffffff') + line('M260 196L420 20M284 214L432 90', 2, '#bfe0ff'),
    mist: 0.3,
    embers: 0.9,
  }),

  // A tower that turns the wrong way and hangs below itself as well
  'ill-tower': () => {
    const half: Layer[] = [
      { svg: p('M150 300L166 214L270 206L286 300Z'), m: 'stone', color: '#4a5a94', puff: 14, fold: crease(160, 260, 278, 250, 6, 6) + crease(158, 284, 280, 276, 6, 6) },
      { svg: p('M150 222L290 196L300 214L156 240Z'), m: 'stone', color: '#6b7cc0', puff: 5 },
      { svg: p('M176 218L190 142L266 128L264 202Z'), m: 'stone', color: '#4f60a0', puff: 12, fold: crease(186, 184, 262, 172, 5, 6) },
      { svg: p('M164 148L278 116L290 132L174 164Z'), m: 'stone', color: '#7486cc', puff: 5 },
      { svg: p('M196 142L206 92L250 82L254 128Z'), m: 'stone', color: '#5667aa', puff: 10 },
      { svg: p('M186 96L236 14L268 80Z'), m: 'silk', color: '#5a2aa8', puff: 11, fold: crease(234, 24, 216, 88, 4, 7) + crease(238, 24, 250, 82, -3, 6) },
      { svg: p('M282 260L330 246L334 196L306 150L284 202Z') + p('M302 156L306 116L312 154Z'), m: 'stone', color: '#46558e', puff: 8, fold: crease(286, 228, 332, 214, 4, 5) },
      { svg: p('M156 268L112 276L106 226L128 180L154 224Z') + p('M124 186L128 146L132 184Z'), m: 'stone', color: '#46558e', puff: 8, fold: crease(110, 246, 154, 240, 4, 5) },
    ];
    return {
      pal: LORE,
      light: [320, 110],
      far: p('M0 576L0 400L90 350L160 410L250 360L340 420L432 370L432 576Z', 'fill="#0c1c48"'),
      behind: moon(290, 150, 116, '#dcebff', '#3a6cc8'),
      layers: [
        ...move(half, 'translate(436 592) rotate(180) scale(1 .86)').map((l) => ({ ...l, color: '#2a3568' })),
        { svg: p('M70 300L370 288L340 326L262 352L206 340L130 346Z'), m: 'stone', color: '#39457c', puff: 14, fold: crease(120, 316, 320, 308, 6, 7) },
        ...half,
        { svg: p('M52 210L86 200L80 226Z') + p('M352 300L392 280L384 318Z') + p('M50 330L84 324L70 350Z') + p('M340 120L366 108L362 130Z'), m: 'stone', color: '#5a6ab0', puff: 5 },
      ],
      front:
        [[208, 262], [240, 256], [216, 178], [240, 172], [226, 112], [310, 216], [130, 238]].map(([x, y]) => p(`M${x - 5} ${y + 9}L${x - 5} ${y - 4}L${x} ${y - 11}L${x + 5} ${y - 4}L${x + 5} ${y + 9}Z`, 'fill="#ffe9a8"')).join('') +
        line('M96 320C60 250 130 190 216 196C320 204 360 150 300 96', 2.2, '#9fd0ff') + star(236, 14, 16, '#ffffff') + star(300, 96, 10, '#ffffff'),
      mist: 0.7,
    };
  },

  // A single spark of false light resting above an open glove
  'token-ill-spark': () => ({
    pal: LORE,
    light: [216, 180],
    behind: c(216, 186, 96, 'fill="none" stroke="#7fbcff" stroke-width="2.5"') + g(p('M0 -96L83 48L-83 48Z', 'fill="none" stroke="#5ea9ff" stroke-width="2"') + p('M0 96L-83 -48L83 -48Z', 'fill="none" stroke="#5ea9ff" stroke-width="2"'), 'translate(216 186)'),
    layers: [
      { svg: limb([222, 620, 54], [216, 510, 34]), m: 'silk', color: '#26398a', puff: 20, fold: crease(180, 546, 256, 540, 8, 12) },
      ...at(hand(), 216, 420, 1.16, 0),
      { svg: p('M178 482L254 482L262 512L170 512Z'), m: 'gold', color: '#b08a3e', puff: 6 },
      { svg: p('M216 96L236 166L216 272L196 166Z'), m: 'glass', color: '#bfe0ff', puff: 7 },
      { svg: p('M126 186L196 166L306 186L236 206Z') + p('M216 96L236 166L216 186L196 166Z'), m: 'glass', color: '#7fb6ff', puff: 6 },
      { svg: p('M130 100L152 112L138 128Z') + p('M300 96L322 118L298 124Z') + p('M106 262L128 258L122 282Z') + p('M312 262L330 280L306 286Z'), m: 'glass', color: '#bfe0ff', puff: 3 },
    ],
    front: c(216, 184, 20, 'fill="#ffffff"') + star(216, 184, 92, '#ffffff') + burst(216, 184, 74, '#bfe0ff', 12, 15) + star(110, 130, 12, '#dcefff') + star(326, 142, 12, '#dcefff') + star(326, 238, 9, '#dcefff') + star(108, 226, 9, '#dcefff'),
    mist: 0.4,
    embers: 0.9,
  }),
};
