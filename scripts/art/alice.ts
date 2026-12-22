// Alice's deck: a plush, porcelain dream. Solace cards are pastel daylight, Requiem cards the same place after dark.
import { c, crease as fold, e, eyes, flame, g, limb, line, move, p, seeded, star, type Layer, type Palette, type Scene } from './kit';

const PINK: Palette = { sky: ['#4a5fc0', '#e79ac6', '#7d4c9e'], glow: '#ffb0da', light: '#fff7ec', dark: '#3a2358' };
const BLUE: Palette = { sky: ['#2f4fa8', '#8db9ef', '#6a559f'], glow: '#a4d4ff', light: '#fffaf0', dark: '#272a5e' };
const DUSK: Palette = { sky: ['#2b2a78', '#b478cf', '#4a2c78'], glow: '#e7a8ff', light: '#fff4e6', dark: '#2a1a4c' };
const NIGHT: Palette = { sky: ['#120a36', '#1f7480', '#1b0f3e'], glow: '#5ff0d8', light: '#eafff4', dark: '#120b30' };
const VIOLET: Palette = { sky: ['#120a32', '#4a2f92', '#0f2436'], glow: '#a88bff', light: '#eafcff', dark: '#120b30' };

const CREAM = '#f3e6dc';
const RED = '#c2224a';

/** Softer folds than the other decks: this cloth is stuffed and ironed. */
const crease = (x1: number, y1: number, x2: number, y2: number, bend = 0, w = 7): string => fold(x1, y1, x2, y2, bend, w * 0.62);

// ===== small props =====
const heartD = 'M0 34C-58 -4 -34 -48 0 -18C34 -48 58 -4 0 34Z';
const heart = (x: number, y: number, s: number, extra = '', turn = 0): string => g(p(heartD, extra), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
const spade = (x: number, y: number, s: number, turn = 0): string =>
  g(p('M0 -36C10 -14 40 -2 36 18C32 34 12 34 4 20L12 40L-12 40L-4 20C-12 34 -32 34 -36 18C-40 -2 -10 -14 0 -36Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
const diamond = (x: number, y: number, s: number, turn = 0): string => g(p('M0 -36L25 0L0 36L-25 0Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
const at = (x: number, y: number, s = 1, turn = 0): string => `translate(${x} ${y}) rotate(${turn}) scale(${s})`;

const stars = (id: string, n: number, color: string, top = 420): string => {
  const rnd = seeded(id);
  return Array.from({ length: n }, () => star(rnd() * 432, rnd() * top, 4 + rnd() * 9, color)).join('');
};
/** Stars and moons hanging on threads, as in Alice's own picture. */
const mobile = (items: [number, number, 'star' | 'moon', string][]): string =>
  items
    .map(([x, y, kind, col]) =>
      line(`M${x} 0L${x} ${y - 14}`, 1.6, '#fff3e0') +
      (kind === 'star'
        ? g(p('M0 -19L6 -6L20 -5L9 4L13 18L0 10L-13 18L-9 4L-20 -5L-6 -6Z', `fill="${col}"`), at(x, y))
        : p(`M${x + 6} ${y - 16}A17 17 0 1 0 ${x + 14} ${y + 10}A14 14 0 0 1 ${x + 6} ${y - 16}Z`, `fill="${col}"`))
    )
    .join('');
const clouds = (y: number, a: string, b: string): string =>
  p(`M-20 ${y + 40}C0 ${y - 20} 60 ${y - 26} 84 ${y + 6}C110 ${y - 40} 180 ${y - 30} 190 ${y + 12}C220 ${y - 20} 280 ${y - 16} 290 ${y + 14}C320 ${y - 40} 400 ${y - 36} 452 ${y + 10}L452 600L-20 600Z`, `fill="${a}" opacity=".75"`) +
  p(`M-20 ${y + 80}C20 ${y + 26} 90 ${y + 30} 120 ${y + 62}C160 ${y + 20} 230 ${y + 30} 250 ${y + 66}C300 ${y + 24} 380 ${y + 30} 452 ${y + 70}L452 600L-20 600Z`, `fill="${b}" opacity=".9"`);
const mushroom = (x: number, y: number, s: number, cap: string, stem: string): string =>
  g(p('M-13 0C-6 -60 -8 -100 -10 -130L10 -130C8 -100 8 -60 15 0Z', `fill="${stem}"`) + p('M-86 -112C-78 -196 78 -196 86 -112C40 -128 -40 -128 -86 -112Z', `fill="${cap}"`) + e(-36, -146, 13, 8, 'fill="#fff" opacity=".5"') + e(14, -158, 16, 9, 'fill="#fff" opacity=".5"') + e(52, -134, 9, 6, 'fill="#fff" opacity=".5"'), at(x, y, s));
const checker = (y0: number, a: string, b: string): string => {
  let out = p(`M0 ${y0}L432 ${y0}L432 576L0 576Z`, `fill="${a}"`);
  for (let r = 0; r < 6; r++) {
    const ya = y0 + (576 - y0) * (r / 6) ** 1.7;
    const yb = y0 + (576 - y0) * ((r + 1) / 6) ** 1.7;
    const x = (n: number, y: number) => (216 + (n - 7) * (20 + (y - y0) * 0.75)).toFixed(0);
    for (let n = 0; n < 14; n++) if ((n + r) % 2) out += p(`M${x(n, ya)} ${ya}L${x(n + 1, ya)} ${ya}L${x(n + 1, yb)} ${yb}L${x(n, yb)} ${yb}Z`, `fill="${b}"`);
  }
  return out;
};
const bareTrees = (col: string): string =>
  line('M-6 480C30 380 6 280 40 180C46 140 34 90 52 40M22 300C60 270 80 230 118 214M36 190C14 160 8 130 -6 110M44 130C70 110 84 84 104 70', 13, col) +
  line('M438 500C400 400 424 300 392 210C384 160 398 110 380 60M410 320C370 290 356 250 322 236M394 220C416 190 420 160 438 140', 13, col);

const cup = (x: number, y: number, s: number, color = CREAM, turn = 0): Layer[] =>
  move(
    [
      { svg: e(0, 54, 88, 15), m: 'skin', color, puff: 6 },
      { svg: p('M54 -30C112 -44 112 34 38 32L42 16C84 14 82 -20 54 -12Z'), m: 'gold', puff: 4 },
      { svg: p('M-68 -42C-66 16 -46 50 -22 54L22 54C46 50 66 16 68 -42Z'), m: 'skin', color, puff: 15, shine: crease(-50, -30, -26, 40, -12, 8) },
      { svg: heart(0, 6, 0.6), m: 'silk', color: '#e06a9c', puff: 4 },
      { svg: e(0, -42, 68, 13), m: 'gold', puff: 3 },
      { svg: e(0, -41, 60, 9.5), m: 'silk', color: '#a8542e', puff: 3 },
    ],
    at(x, y, s, turn)
  );
const watch = (x: number, y: number, s: number, turn = 0): { layers: Layer[]; glow: string } => ({
  layers: move(
    [
      { svg: c(0, -70, 13) + p('M-8 -62L8 -62L10 -48L-10 -48Z'), m: 'gold', puff: 4 },
      { svg: c(0, 0, 58), m: 'gold', puff: 9 },
      { svg: c(0, 0, 47), m: 'skin', color: '#fff3df', puff: 5, fold: Array.from({ length: 12 }, (_, i) => g(p('M-2.5 -44L2.5 -44L1.5 -34L-1.5 -34Z'), `rotate(${i * 30})`)).join('') + p('M-4 6L0 -38L4 6Z') + g(p('M-4 6L0 -26L4 6Z'), 'rotate(118)') + c(0, 0, 5) },
    ],
    at(x, y, s, turn)
  ),
  glow: '',
});
/** One playing card, face up. */
const card = (x: number, y: number, s: number, turn: number, suit: 'heart' | 'spade' | 'diamond', color = CREAM): Layer[] =>
  move(
    [
      { svg: p('M-44 -56C-44 -62 -40 -66 -34 -66L34 -66C40 -66 44 -62 44 -56L44 56C44 62 40 66 34 66L-34 66C-40 66 -44 62 -44 56Z'), m: 'skin', color, puff: 6, fold: line('M-36 -56L36 -56L36 56L-36 56Z', 2) },
      { svg: suit === 'heart' ? heart(0, 0, 0.72) : suit === 'spade' ? spade(0, 0, 0.7) : diamond(0, 0, 0.8), m: 'silk', color: suit === 'spade' ? '#33245e' : RED, puff: 5 },
    ],
    at(x, y, s, turn)
  );

const ribbonBow = (x: number, y: number, s: number, color: string, turn = 0): Layer[] =>
  move(
    [
      { svg: p('M-6 4L-34 62L-14 54L-4 70L4 8Z') + p('M6 4L36 58L16 54L8 70L-4 8Z'), m: 'silk', color, puff: 6 },
      { svg: p('M0 0C-22 -32 -58 -30 -56 -4C-56 26 -22 24 0 4Z') + p('M0 0C22 -32 58 -30 56 -4C56 26 22 24 0 4Z'), m: 'silk', color, puff: 9, fold: crease(-6, 0, -44, -8, 3, 6) + crease(6, 0, 44, -8, -3, 6) },
      { svg: p('M-10 -10L10 -10L9 12L-9 12Z'), m: 'silk', color, puff: 4 },
    ],
    at(x, y, s, turn)
  );

const PLUSH = '#f4ece6';
const PATCH = '#8fb2e2';

export const ART: Record<string, () => Scene> = {
  // ===== SOLACE UNITS =====
  'alice-clock-rabbit': () => ({
    // Mid-leap, in profile, dragging a watch far too big for it
    pal: BLUE,
    light: [330, 80],
    far: clouds(400, '#c9d8fb', '#f2c6e2') + mobile([[60, 120, 'star', '#ffe9a8'], [120, 70, 'moon', '#fff0c0']]),
    behind: c(320, 130, 74, 'fill="#ffe9b8" opacity=".4"') + stars('rab', 9, '#fffbe8', 330),
    layers: [
      { svg: line('M196 300C150 330 120 330 104 350', 5) , m: 'gold', puff: 2 },
      ...watch(92, 402, 1, -24).layers,
      { svg: limb([164, 362, 34], [112, 330, 17], [62, 300, 13], [26, 304, 9]), m: 'skin', color: '#d8cfd4', puff: 12 },
      { svg: limb([286, 300, 17], [338, 318, 12], [382, 290, 9]), m: 'skin', color: '#cdc4cc', puff: 9 },
      { svg: c(120, 296, 23), m: 'skin', color: '#ffffff', puff: 10 },
      { svg: p('M132 330C140 268 200 226 266 222C300 230 316 262 304 300C280 342 226 384 170 388C140 384 128 360 132 330Z'), m: 'skin', color: PLUSH, puff: 24 },
      { svg: p('M186 254C226 224 270 214 298 236C318 262 312 300 292 322C262 350 226 368 200 370C184 330 176 290 186 254Z'), m: 'silk', color: '#4a74c8', puff: 18, fold: crease(204, 254, 214, 362, 12, 10) + crease(244, 236, 262, 336, 12, 9) + crease(280, 236, 290, 310, 8, 8) },
      { svg: c(300, 276, 5) + c(292, 304, 5) + c(272, 328, 5), m: 'gold', puff: 2 },
      { svg: limb([172, 360, 32], [214, 418, 20], [280, 432, 13], [322, 420, 10]), m: 'skin', color: PLUSH, puff: 13, fold: crease(160, 380, 214, 408, -10, 9) },
      { svg: limb([282, 262, 18], [334, 262, 13], [384, 230, 10]), m: 'silk', color: '#5a86d8', puff: 9 },
      { svg: c(388, 226, 14), m: 'skin', color: '#ffffff', puff: 6 },
      { svg: p('M282 150C250 116 190 92 134 98C146 122 214 150 262 182Z'), m: 'skin', color: '#ddd3da', puff: 9, fold: crease(150, 104, 258, 166, 6, 9) },
      { svg: p('M296 140C280 96 236 54 182 44C186 74 236 124 270 168Z'), m: 'skin', color: PLUSH, puff: 10, fold: crease(196, 56, 274, 146, -8, 12) },
      { svg: p('M256 188C252 150 284 126 320 134C350 142 380 168 386 188C384 204 366 212 346 214C324 236 280 236 262 218C256 210 256 198 256 188Z'), m: 'skin', color: '#fbf4ef', puff: 19 },
      { svg: p('M378 180C388 178 392 186 386 194C378 194 374 186 378 180Z'), m: 'flesh', color: '#e07a98', puff: 3 },
      { svg: p('M256 214C274 240 306 244 334 226L330 244C304 262 270 258 250 232Z'), m: 'silk', color: '#e8709e', puff: 6 },
      ...ribbonBow(296, 246, 0.42, '#f088b4', 10),
    ],
    front: e(330, 172, 7, 9, 'fill="#ff5c8e"') + c(332, 169, 2.4, 'fill="#fff"') + star(92, 338, 14, '#fff4c4') + star(150, 440, 10, '#fff4c4') + star(40, 440, 8, '#fff'),
    mist: 0.4,
  }),

  'alice-cheshire': () => ({
    // Draped over a branch, tail hanging, fading from the back
    pal: DUSK,
    light: [250, 110],
    far: clouds(440, '#7a55b8', '#5a3a94'),
    near: mushroom(30, 560, 1.1, '#c65fa6', '#8f6fb8') + mushroom(404, 576, 0.9, '#7a6ae0', '#7a62ae'),
    behind: p('M286 26A124 124 0 1 1 156 210A104 104 0 1 0 286 26Z', 'fill="#fff0cc"') + stars('che', 12, '#ffe6ff', 300),
    layers: [
      { svg: limb([-10, 372, 22], [120, 352, 18], [260, 346, 15], [446, 306, 10]) + limb([330, 330, 9], [372, 384, 6], [402, 396, 3]), m: 'wood', color: '#5a3c66', puff: 9, fold: crease(0, 366, 200, 346, 4, 7) + crease(180, 356, 420, 314, 3, 6) },
      { svg: limb([356, 316, 23], [394, 376, 20], [370, 440, 18], [322, 470, 15], [300, 440, 10]), m: 'silk', color: '#b06ad0', puff: 12, fold: line('M338 338L388 336M366 372L416 366M362 408L402 424M346 432L374 466M312 452L326 486', 9) },
      { svg: p('M170 330C180 250 270 222 340 250C392 272 402 320 372 344C310 366 220 366 170 330Z'), m: 'silk', color: '#c07ade', puff: 24, fold: crease(256, 236, 246, 312, 10, 16) + crease(298, 238, 294, 322, 10, 16) + crease(338, 250, 340, 326, 10, 15) },
      { svg: limb([120, 322, 22], [106, 392, 17], [112, 430, 16]) + limb([222, 330, 20], [226, 390, 15], [214, 420, 15]), m: 'silk', color: '#b872d6', puff: 10, fold: line('M88 360L128 362M90 386L126 388M210 366L244 368', 7) },
      { svg: p('M54 190L58 84L118 134C146 124 182 124 210 136L268 92L268 196C282 240 262 296 216 316C186 328 136 328 106 314C62 294 42 240 54 190Z'), m: 'silk', color: '#cf8cec', puff: 24, fold: crease(162, 126, 162, 176, 0, 12) + crease(132, 132, 142, 172, 0, 9) + crease(192, 132, 182, 172, 0, 9) + crease(60, 214, 92, 222, 0, 9) + crease(264, 214, 230, 222, 0, 9) + crease(62, 246, 92, 244, 0, 8) + crease(262, 246, 232, 244, 0, 8) },
      { svg: p('M68 108L72 176L104 142Z') + p('M258 112L254 178L222 144Z'), m: 'flesh', color: '#f0a0c8', puff: 6 },
      { svg: p('M76 226C104 262 220 262 252 222C252 274 212 306 164 306C114 306 78 274 76 226Z'), m: 'shadow', color: '#3a0f3c', puff: 6 },
      { svg: p('M155 224L173 224L164 236Z'), m: 'flesh', color: '#f07aa8', puff: 3 },
    ],
    front:
      p('M82 234C110 262 216 262 246 230C244 272 208 298 164 298C118 298 84 272 82 234Z', 'fill="#fff6e4"') +
      line('M104 250L106 280M124 255L126 292M144 258L145 297M164 259L164 298M184 258L183 297M204 255L201 292M224 250L220 281M92 262C130 284 200 284 236 260', 2.6, '#8a3a86') +
      g(p('M-24 2C-14 -20 14 -20 24 2C12 14 -12 14 -24 2Z', 'fill="#ffe25c"') + e(2, 0, 4.5, 12, 'fill="#3a0f3c"'), at(118, 196, 1, 12)) +
      g(p('M-24 2C-14 -20 14 -20 24 2C12 14 -12 14 -24 2Z', 'fill="#ffe25c"') + e(-2, 0, 4.5, 12, 'fill="#3a0f3c"'), at(212, 196, 1, -12)),
    mist: 0.7,
  }),

  'alice-tea-guest': () => ({
    // A flamingo in a lace collar who came for the biscuits
    pal: PINK,
    light: [120, 110],
    far: clouds(430, '#f5c1dc', '#c98fd0') + mobile([[330, 90, 'star', '#ffe39a'], [386, 150, 'moon', '#fff0c4'], [42, 70, 'moon', '#fff0c4']]),
    behind: c(130, 150, 92, 'fill="#ffdfae" opacity=".4"'),
    layers: [
      { svg: p('M352 330C410 310 440 360 446 420C420 400 396 404 372 420C390 440 392 470 380 500C340 470 300 440 296 390Z'), m: 'silk', color: '#e86a9a', puff: 14, fold: crease(330, 360, 430, 390, -8, 12) + crease(326, 390, 380, 470, -6, 12) },
      { svg: p('M136 420C140 352 200 306 270 314C336 322 372 372 366 440C362 500 350 550 340 590L150 590C138 530 132 470 136 420Z'), m: 'silk', color: '#7ca6e6', puff: 28, fold: crease(200, 380, 178, 590, 14, 16) + crease(250, 380, 246, 590, 6, 16) + crease(306, 372, 314, 590, -12, 16) + crease(340, 400, 346, 560, -8, 12) },
      { svg: limb([286, 340, 30], [298, 262, 23], [258, 218, 20], [234, 166, 20], [246, 122, 22]), m: 'silk', color: '#f58ab4', puff: 14, fold: crease(290, 330, 296, 250, 8, 9) + crease(284, 250, 246, 210, 8, 9) },
      { svg: p('M196 330C210 300 350 296 368 330C380 352 366 366 350 360C340 380 320 382 306 368C292 386 268 386 258 370C242 384 220 380 212 362C196 364 186 346 196 330Z'), m: 'skin', color: '#fffaf2', puff: 10, fold: crease(230, 318, 222, 360, 4, 6) + crease(262, 312, 260, 368, 3, 6) + crease(302, 312, 306, 366, -3, 6) + crease(336, 318, 346, 358, -4, 6) },
      { svg: p('M206 128C206 92 240 76 268 90C292 104 294 140 270 156C246 170 218 166 204 160C186 168 172 186 166 208C150 206 146 184 156 164C166 144 184 132 206 128Z'), m: 'silk', color: '#f793ba', puff: 15 },
      { svg: p('M190 144C172 154 158 172 158 206C162 214 170 212 174 204C178 186 188 172 206 164Z'), m: 'skin', color: '#fbe6d2', puff: 5 },
      { svg: p('M157 184C154 200 158 214 166 214C174 210 176 198 180 188Z'), m: 'shadow', color: '#2a1838', puff: 4 },
      { svg: p('M222 92C206 58 216 34 240 20C240 46 250 60 262 86Z') + p('M250 84C254 48 278 32 306 34C290 52 284 74 278 96Z'), m: 'silk', color: '#ffb6d2', puff: 6, fold: crease(236, 34, 238, 86, 4, 5) + crease(296, 40, 264, 88, 4, 5) },
      { svg: limb([172, 400, 27], [112, 420, 17], [90, 356, 12]), m: 'silk', color: '#93b8f0', puff: 12, fold: crease(170, 410, 118, 424, 4, 9) },
      ...cup(98, 306, 0.62, '#fff4ea', -8),
      ...ribbonBow(282, 392, 0.7, '#f27ba9'),
    ],
    front: e(232, 122, 6, 7, 'fill="#fff6c8"') + c(231, 122, 3, 'fill="#5a1440"') + line('M84 262C72 240 100 226 88 200M112 262C104 244 124 232 114 212', 4, '#fff7ee') + star(60, 236, 9, '#fff4c4') + star(150, 250, 7, '#fff'),
    mist: 0.5,
  }),

  'alice-hatter': () => ({
    // Bows so deeply that only the hat looks at you; a giant pair of shears at his side
    pal: { sky: ['#4b4fae', '#f0a58c', '#7d3f7c'], glow: '#ffc58f', light: '#fff6e0', dark: '#3a1f48' },
    light: [350, 100],
    far: clouds(450, '#d98aa6', '#8f5596') + mobile([[70, 100, 'star', '#ffe39a'], [40, 190, 'moon', '#ffe9c0'], [398, 230, 'star', '#ffd0e0']]),
    behind: c(330, 130, 90, 'fill="#fff0cc" opacity=".5"'),
    layers: [
      { svg: p('M120 330C80 400 60 500 40 590L220 590L226 380Z') + p('M310 340C360 400 392 490 404 590L236 590L240 400Z'), m: 'silk', color: '#8a3f6e', puff: 18, fold: crease(130, 370, 84, 590, 12, 16) + crease(180, 400, 160, 590, 8, 14) + crease(310, 380, 356, 590, -12, 16) },
      { svg: p('M146 290C190 262 262 264 300 296C316 352 306 420 288 474L160 474C138 420 132 350 146 290Z'), m: 'cloth', color: '#e8a03c', puff: 22, fold: crease(216, 330, 218, 470, 0, 10) + crease(178, 330, 186, 460, 8, 9) + crease(260, 330, 252, 460, -8, 9) },
      { svg: diamond(196, 380, 0.42) + diamond(238, 380, 0.42) + diamond(196, 430, 0.42) + diamond(238, 430, 0.42), m: 'silk', color: '#5a7ad0', puff: 3 },
      { svg: limb([146, 312, 34], [82, 372, 22], [128, 432, 15]), m: 'silk', color: '#a24a80', puff: 14, fold: crease(140, 330, 84, 384, 8, 11) + crease(82, 390, 126, 430, 6, 9) },
      { svg: limb([300, 312, 34], [358, 344, 22], [352, 286, 14]), m: 'silk', color: '#b4568c', puff: 14, fold: crease(302, 330, 356, 352, -6, 11) },
      { svg: p('M346 300L336 90L352 30L366 92L362 300Z') + p('M352 300L396 106L418 60L416 118L374 304Z'), m: 'steel', color: '#b9c6e2', puff: 6 },
      { svg: p('M330 344A26 34 0 1 0 356 306A26 34 0 0 0 330 344ZM342 344A14 21 0 1 1 356 362A14 21 0 0 1 342 344Z', 'fill-rule="evenodd"') + p('M366 316A26 30 0 1 0 404 316A24 26 0 0 0 366 316ZM376 326A14 17 0 1 1 392 342A14 17 0 0 1 376 326Z', 'fill-rule="evenodd"') + c(359, 296, 9), m: 'gold', puff: 4 },
      { svg: p('M330 288C326 274 340 266 354 270C366 272 370 290 362 300C350 306 334 302 330 288Z'), m: 'skin', color: '#fff4e4', puff: 6, fold: crease(338, 276, 364, 280, 0, 3) + crease(336, 288, 364, 290, 0, 3) },
      { svg: p('M156 268L216 316L280 270L266 330L216 306L168 330Z'), m: 'silk', color: '#5a86d8', puff: 7 },
      { svg: p('M150 226C154 270 188 294 220 294C254 292 282 262 284 222Z'), m: 'shadow', color: '#2a1534', puff: 10 },
      { svg: p('M118 236C130 214 160 230 154 262C140 280 116 266 118 236Z') + p('M318 212C302 200 280 220 288 250C304 264 324 242 318 212Z'), m: 'hair', color: '#f2905a', puff: 8 },
      { svg: p('M70 232C96 186 330 156 372 198C372 232 310 250 226 258C140 264 78 262 70 232Z'), m: 'silk', color: '#7c3a78', puff: 11 },
      { svg: p('M124 214C118 150 96 96 72 62C136 20 244 4 330 30C320 80 316 130 322 186C274 214 172 230 124 214Z'), m: 'silk', color: '#93468c', puff: 26, fold: crease(140, 60, 158, 200, -10, 16) + crease(290, 40, 284, 180, 10, 16) + crease(214, 36, 222, 190, 0, 10) },
      { svg: p('M118 176C180 194 270 182 319 146L322 188C274 216 172 232 125 216Z'), m: 'silk', color: '#f2b04a', puff: 8 },
      { svg: heart(0, 0, 0.8), m: 'gold', puff: 4 },
      ...card(280, 136, 0.52, 18, 'heart'),
    ].map((l, i) => (i === 15 ? { ...l, svg: g(l.svg, 'translate(150 198) scale(.6)') } : l)) as Layer[],
    front: eyes(214, 270, '#ffd867', 20, 1.1, -10) + star(398, 72, 16, '#fffbe6') + star(352, 40, 10, '#fff'),
    mist: 0.5,
  }),

  'alice-heart-knight': () => ({
    // Braced behind a great heart shield, sword drawn back for the counterblow
    pal: { sky: ['#3f4aa6', '#f093b4', '#7c3470'], glow: '#ffa3c4', light: '#fff4ea', dark: '#3c1840' },
    light: [120, 80],
    far: clouds(440, '#e79ac0', '#a2559a') + p('M300 576L300 330L318 280L336 330L346 330L346 260L366 210L388 260L388 330L410 330L424 290L440 330L440 576Z', 'fill="#b4649e" opacity=".7"'),
    behind: stars('kni', 8, '#fff0c8', 260),
    layers: [
      { svg: p('M250 230C330 240 400 330 424 590L180 590C200 460 214 330 250 230Z'), m: 'cloth', color: '#a81c44', puff: 26, fold: crease(280, 270, 350, 590, -20, 18) + crease(310, 270, 402, 590, -20, 16) + crease(258, 280, 280, 590, -10, 16) },
      { svg: p('M262 262L330 180L360 60L372 52L370 66L346 186L286 280Z'), m: 'shadow', color: '#6a2038', puff: 6 },
      { svg: p('M318 172L334 158L412 -30L428 -44L424 -20L348 172L338 188Z'), m: 'steel', color: '#dbe4f6', puff: 6, shine: line('M334 168L416 -26', 3) },
      { svg: p('M296 160L364 196L358 208L290 172Z') + c(318, 204, 9), m: 'gold', puff: 4 },
      { svg: limb([270, 280, 32], [342, 270, 22], [332, 204, 15]), m: 'steel', color: '#e9dbe2', puff: 10, fold: crease(300, 256, 296, 300, 4, 6) + crease(326, 250, 356, 262, 4, 5) },
      { svg: p('M160 262C200 238 260 238 292 268C300 330 288 400 270 460L160 460C146 390 146 320 160 262Z'), m: 'steel', color: '#f0e2e8', puff: 16, fold: crease(228, 262, 232, 450, 0, 8) + crease(170, 380, 280, 380, 6, 7) },
      { svg: p('M224 256C226 226 292 222 314 258C322 290 300 314 268 306C240 300 222 284 224 256Z'), m: 'steel', color: '#f2536f', puff: 12, fold: crease(236, 274, 306, 272, 10, 6) },
      { svg: p('M152 178C146 118 184 88 224 94C262 102 276 146 264 196L240 246L196 258L168 236Z'), m: 'steel', color: '#f4e8ee', puff: 15, fold: crease(214, 100, 206, 180, 6, 7) + crease(238, 196, 210, 244, 4, 5) },
      { svg: p('M150 178L206 188L262 172L256 194L206 208L154 198Z'), m: 'shadow', puff: 4 },
      { svg: p('M206 100C200 60 244 20 306 30C290 44 292 56 316 66C280 70 256 86 240 108Z'), m: 'silk', color: '#e63a62', puff: 9, fold: crease(222, 96, 296, 40, -12, 8) + crease(234, 100, 300, 64, -8, 6) },
      { svg: g(p(heartD), at(142, 382, 3.7, -8)), m: 'gold', puff: 8 },
      { svg: g(p(heartD), at(142, 381, 3.25, -8)), m: 'steel', color: '#d8244c', puff: 30, shine: crease(60, 300, 96, 280, -14, 14) },
      { svg: g(p(heartD), at(142, 384, 1.5, -8)), m: 'gold', puff: 7 },
    ],
    front: p('M168 188L200 194L200 198L168 193Z', 'fill="#ffd1e0"') + p('M212 195L246 187L246 192L212 199Z', 'fill="#ffd1e0"') + star(412, 24, 24, '#fffaf0') + star(74, 296, 14, '#fff'),
    mist: 0.5,
  }),

  'alice-dream-keeper': () => ({
    // Sits on the crescent and holds the lamp that keeps sleepers safe
    pal: { sky: ['#151c5c', '#5f6fd0', '#3a2a7a'], glow: '#b8c4ff', light: '#fff6da', dark: '#161a48' },
    light: [330, 170],
    far: clouds(470, '#5a68c0', '#6f58b0'),
    behind: stars('kee', 26, '#fff6d8', 470) + p('M112 60C10 150 6 330 110 430C220 520 370 490 420 380C340 440 220 420 160 340C104 262 96 150 112 60Z', 'fill="#fff0c4"'),
    layers: [
      { svg: p('M196 250C140 300 120 380 138 450C150 500 120 540 86 576L220 560C280 540 330 500 318 430C306 350 280 290 262 250Z'), m: 'silk', color: '#4450b4', puff: 28, fold: crease(196, 300, 170, 540, 22, 16) + crease(236, 300, 236, 540, 0, 16) + crease(270, 320, 290, 480, -12, 14) + crease(160, 360, 130, 560, 14, 12) },
      { svg: p('M250 412C300 396 350 410 356 440C352 470 330 500 318 530L292 524C296 490 290 470 262 466Z'), m: 'silk', color: '#3b459f', puff: 16, fold: crease(290, 420, 320, 510, -10, 10) },
      { svg: p('M170 268C190 236 268 234 290 266C312 312 312 352 300 378C262 398 196 396 160 374C152 340 154 302 170 268Z'), m: 'silk', color: '#5c6ad0', puff: 18, fold: crease(190, 280, 180, 380, 10, 11) + crease(228, 276, 230, 388, 0, 11) + crease(268, 280, 280, 376, -10, 11) },
      { svg: line('M352 560L342 96', 9), m: 'wood', color: '#8a6a9c', puff: 3 },
      { svg: p('M342 104C336 60 372 46 386 74C388 96 370 104 364 92C372 80 360 72 354 84C352 92 352 98 350 106Z'), m: 'gold', puff: 4 },
      { svg: limb([274, 300, 27], [310, 348, 19], [346, 324, 13]), m: 'silk', color: '#6876dc', puff: 12, fold: crease(276, 318, 312, 356, 6, 10) },
      { svg: p('M334 312C330 322 336 336 350 336C360 334 362 318 354 310Z'), m: 'skin', color: '#fff4e4', puff: 5 },
      { svg: p('M236 74C186 84 160 130 162 180C164 226 186 256 226 262C266 260 292 230 294 188C296 160 288 120 300 78C276 90 260 82 236 74Z'), m: 'silk', color: '#5562c8', puff: 22, fold: crease(230, 84, 184, 200, -16, 12) + crease(270, 92, 278, 200, 10, 12) + crease(176, 210, 206, 254, -6, 9) },
      { svg: p('M240 126C212 138 200 168 206 200C212 230 230 246 246 248C268 242 282 220 280 188C278 156 262 134 240 126Z'), m: 'shadow', color: '#10123c', puff: 14 },
      { svg: p('M208 186C230 178 258 178 280 186C284 216 272 244 246 262C222 246 206 218 208 186Z'), m: 'glass', color: '#c4ccff', puff: 6, fold: crease(228, 190, 238, 250, 4, 4) + crease(262, 190, 254, 250, -4, 4) },
      { svg: g(p('M352 112L376 112L386 128L380 172L348 172L342 128Z') + p('M356 96L372 96L384 114L344 114Z') + p('M344 170L384 170L380 182L348 182Z'), 'translate(-255 -76) scale(1.7)'), m: 'gold', puff: 5 },
      { svg: g(p('M350 122L378 122L374 167L354 167Z'), 'translate(-255 -76) scale(1.7)'), m: 'glass', color: '#ffe27a', puff: 5 },
      { svg: star(196, 330, 15, '#fff') + star(262, 352, 12, '#fff') + star(214, 440, 15, '#fff') + star(170, 470, 11, '#fff') + star(276, 450, 12, '#fff'), m: 'gold', color: '#ffe08a', puff: 2 },
    ],
    front: c(364, 172, 15, 'fill="#ffe9a0"') + star(364, 172, 58, '#fff6c8') + eyes(243, 174, '#fff0b0', 15, 0.95, -14) + star(296, 74, 12, '#fff6c8'),
    mist: 0.5,
  }),

  // ===== REQUIEM UNITS =====
  'alice-rag-doll': () => ({
    // Left behind on a grave-cold shelf, one button eye hanging by its thread
    pal: NIGHT,
    light: [320, 100],
    far: bareTrees('#0d1c38') + p('M0 470C140 446 300 446 432 474L432 576L0 576Z', 'fill="#0d1a34"'),
    near: mushroom(384, 520, 0.7, '#3b7f94', '#28506c'),
    behind: c(318, 110, 66, 'fill="#a8efe0" opacity=".6"') + stars('rag', 8, '#d8fff4', 240),
    layers: [
      { svg: p('M-10 484L442 460L442 590L-10 590Z'), m: 'stone', color: '#4a5a78', puff: 10, fold: crease(60, 500, 200, 540, 4, 5) + crease(280, 490, 400, 500, 3, 5) },
      { svg: limb([238, 440, 27], [318, 458, 24], [366, 500, 22]), m: 'cloth', color: '#b8a894', puff: 13, fold: line('M306 434L312 482M330 446L322 488', 4) },
      { svg: p('M352 480C380 474 400 496 396 530L352 532C340 516 340 490 352 480Z'), m: 'leather', color: '#2f6a78', puff: 9 },
      { svg: p('M136 292C176 276 232 280 262 300C282 350 292 410 286 464C230 484 150 482 104 462C104 400 116 340 136 292Z'), m: 'cloth', color: '#5b4f9c', puff: 24, fold: crease(160, 330, 134, 466, 10, 14) + crease(198, 330, 196, 474, 0, 14) + crease(238, 330, 260, 470, -10, 14) },
      { svg: p('M104 440C160 462 240 464 287 442L296 480C240 500 146 500 94 478Z'), m: 'skin', color: '#cdd8d4', puff: 7, fold: crease(130, 456, 124, 490, 0, 5) + crease(170, 462, 168, 496, 0, 5) + crease(212, 462, 214, 496, 0, 5) + crease(252, 456, 260, 490, 0, 5) },
      { svg: limb([172, 452, 27], [126, 496, 24], [96, 546, 23]), m: 'cloth', color: '#c6b69e', puff: 13, fold: line('M104 480L146 512M120 470L156 500', 4) },
      { svg: p('M136 306C110 330 88 380 84 440C82 458 106 462 114 446C124 402 140 370 166 346Z'), m: 'cloth', color: '#bcac96', puff: 12, fold: line('M88 410L124 416', 4) },
      { svg: p('M254 310C288 330 306 370 300 420C296 440 274 438 272 420C272 390 258 364 236 350Z'), m: 'cloth', color: '#bcac96', puff: 12 },
      { svg: p('M284 388C300 372 322 384 318 404C328 418 312 432 298 426C282 436 266 420 274 406C268 394 276 386 284 388Z'), m: 'skin', color: '#eef6ee', puff: 6 },
      ...ribbonBow(200, 304, 0.72, '#2f9c98', 6),
      { svg: p('M96 188C70 200 48 250 52 316C70 300 84 306 92 330C108 300 118 260 124 226Z') + p('M262 214C290 246 300 290 284 340C270 322 256 322 244 334C244 300 238 262 236 236Z'), m: 'hair', color: '#7a4a6e', puff: 10, fold: crease(98, 210, 70, 310, 10, 8) + crease(112, 220, 96, 316, 6, 8) + crease(256, 232, 276, 320, -8, 8) },
      { svg: p('M88 206C80 140 124 88 186 92C248 98 282 150 270 216C260 270 214 298 168 288C124 278 94 250 88 206Z'), m: 'cloth', color: '#d3c3a8', puff: 26, fold: line('M176 94C186 150 180 220 170 288', 2.5) + line('M168 118L190 124M170 146L192 150M168 262L186 266', 4) },
      { svg: p('M84 200C76 130 124 76 192 82C254 90 284 140 274 200C258 176 246 160 238 136C214 160 176 166 150 154C132 180 108 194 84 200Z'), m: 'hair', color: '#8c5680', puff: 12, fold: crease(186, 86, 110, 184, -18, 9) + crease(200, 88, 258, 170, 14, 9) + crease(194, 88, 178, 156, -6, 8) },
      { svg: c(140, 214, 17), m: 'wood', color: '#2a2348', puff: 5, fold: c(135, 210, 2.6) + c(145, 210, 2.6) + c(135, 219, 2.6) + c(145, 219, 2.6) },
      { svg: line('M208 204L236 226M236 204L208 226', 5) + line('M126 254C152 268 192 270 226 252M144 250L142 270M164 254L163 275M184 256L185 275M206 250L210 268', 3), m: 'shadow', color: '#3a2348', puff: 2 },
      { svg: line('M222 214C246 250 236 290 250 330', 2), m: 'paper', puff: 1 },
      { svg: c(252, 344, 15), m: 'wood', color: '#2a2348', puff: 5, fold: c(247, 340, 2.4) + c(257, 340, 2.4) + c(247, 349, 2.4) + c(257, 349, 2.4) },
    ],
    front: c(140, 214, 3.5, 'fill="#8ffff0"') + heart(180, 372, 0.42, 'fill="#5ff0d8" opacity=".85"') ,
    mist: 0.7,
  }),

  'alice-card-soldier': () => ({
    // The card itself bends as he throws his weight behind the pike
    pal: { sky: ['#170b3c', '#2a7a88', '#3a1040'], glow: '#6ff0dc', light: '#f2fff6', dark: '#160c34' },
    light: [96, 110],
    far: bareTrees('#101c3e') + checker(470, '#152044', '#2c5a74'),
    behind: c(100, 116, 70, 'fill="#a8efe0" opacity=".55"'),
    layers: [
      { svg: limb([210, 430, 20], [130, 470, 15], [60, 540, 13]) + p('M70 520L36 556L88 566L84 536Z'), m: 'leather', color: '#7a1c3c', puff: 8 },
      { svg: limb([286, 420, 21], [350, 450, 16], [348, 540, 14]) + p('M334 530L396 560L330 566Z'), m: 'leather', color: '#8c2244', puff: 8 },
      { svg: p('M158 190C220 206 276 202 338 176C326 260 334 350 352 430C290 462 220 466 160 446C168 360 170 270 158 190Z'), m: 'skin', color: '#f6e9d8', puff: 16, fold: line('M172 206C224 218 276 214 324 194C314 270 322 350 337 420C286 446 226 450 175 434C182 350 182 280 172 206Z', 3) },
      { svg: spade(252, 322, 1.9, -4), m: 'silk', color: '#2c2060', puff: 10 },
      { svg: spade(200, 236, 0.42, -4) + spade(306, 416, 0.42, 176), m: 'silk', color: '#2c2060', puff: 3 },
      { svg: limb([330, 214, 22], [392, 264, 17], [346, 306, 14]), m: 'steel', color: '#a8b8cc', puff: 9, fold: crease(364, 222, 352, 250, 0, 5) },
      { svg: line('M440 344L36 214', 10), m: 'wood', color: '#6a3a52', puff: 3 },
      { svg: p('M58 208L46 232L-34 192Z') + p('M70 206C80 180 104 172 122 186C106 190 98 204 92 222Z') + p('M58 234C52 256 66 280 88 280C80 266 84 250 92 240Z'), m: 'steel', color: '#c8dcea', puff: 5 },
      { svg: limb([172, 224, 22], [118, 292, 17], [142, 250, 13]), m: 'steel', color: '#b8c8da', puff: 9, fold: crease(136, 240, 158, 264, 0, 5) },
      { svg: p('M130 242C132 232 148 232 156 240L158 262C148 268 132 264 128 254Z') + p('M336 298C344 290 360 294 362 304L358 322C346 324 334 318 334 308Z'), m: 'leather', color: '#8c2244', puff: 5 },
      { svg: p('M196 196C184 150 196 98 246 84C296 92 312 146 298 190L262 214L228 214Z'), m: 'steel', color: '#c6d2e2', puff: 14, fold: crease(246, 90, 234, 150, -4, 7) + crease(214, 176, 236, 208, 0, 5) },
      { svg: p('M184 148L244 160L306 140L304 158L244 180L190 168Z'), m: 'shadow', puff: 4 },
      { svg: spade(250, 58, 0.95, 6), m: 'gold', color: '#c9a04a', puff: 5 },
    ],
    front: p('M206 157L234 163L234 168L207 163Z', 'fill="#8ffff0"') + p('M254 163L286 153L286 159L254 168Z', 'fill="#8ffff0"') + star(-6, 200, 0.1, '#fff') + star(40, 212, 20, '#eafff4'),
    mist: 0.6,
  }),

  'alice-queen-hearts': () => ({
    // Seen from the floor of her court: one pointed finger is a sentence
    pal: { sky: ['#1a0a34', '#7a1f5c', '#180a2e'], glow: '#ff6f9e', light: '#ffeef0', dark: '#1c0a28' },
    light: [216, 90],
    far: p('M40 576L40 120L70 70L100 120L100 576Z M332 576L332 120L362 70L392 120L392 576Z', 'fill="#3a1450"') + checker(500, '#200c34', '#5a1c50'),
    behind: heart(216, 150, 4.4, 'fill="#ff5c8c" opacity=".55"') + heart(216, 150, 3.9, 'fill="#4a0f3c"'),
    layers: [
      ...[-64, -42, -20, 20, 42, 64].flatMap((a, i) => move(card(0, -150, 0.92, 0, i % 2 ? 'spade' : 'heart', '#e9dcd6'), `translate(216 250) rotate(${a})`)),
      { svg: p('M178 300C120 360 50 470 6 590L426 590C382 470 312 360 254 300Z'), m: 'silk', color: '#a01840', puff: 34, fold: crease(186, 330, 70, 590, 14, 20) + crease(200, 340, 148, 590, 8, 18) + crease(216, 340, 216, 590, 0, 18) + crease(232, 340, 284, 590, -8, 18) + crease(246, 330, 362, 590, -14, 20) },
      { svg: p('M196 380L236 380L292 590L140 590Z'), m: 'silk', color: '#2a1440', puff: 14, fold: crease(206, 400, 182, 590, 0, 10) + crease(228, 400, 252, 590, 0, 10) },
      { svg: heart(216, 440, 0.5) + heart(216, 500, 0.65), m: 'gold', puff: 3 },
      { svg: p('M160 262L216 300L272 262C280 310 262 350 244 392L188 392C170 350 152 310 160 262Z'), m: 'silk', color: '#c22450', puff: 15, fold: crease(186, 290, 200, 384, 6, 8) + crease(246, 290, 232, 384, -6, 8) },
      { svg: p('M166 270C120 250 96 280 96 316C110 338 150 336 172 312Z') + p('M266 270C312 250 336 280 336 316C322 338 282 336 260 312Z'), m: 'silk', color: '#d23a64', puff: 15, fold: crease(160, 276, 114, 318, 6, 10) + crease(168, 292, 140, 330, 4, 8) + crease(272, 276, 318, 318, -6, 10) + crease(264, 292, 292, 330, -4, 8) },
      { svg: limb([112, 318, 17], [72, 368, 12], [48, 340, 9]), m: 'silk', color: '#2a1440', puff: 8 },
      { svg: line('M40 470L52 170', 8), m: 'gold', puff: 3 },
      { svg: heart(53, 150, 0.95), m: 'glass', color: '#ff4a7c', puff: 9 },
      { svg: limb([318, 322, 17], [352, 384, 13], [330, 420, 9]) , m: 'silk', color: '#2a1440', puff: 8 },
      { svg: p('M318 410L346 412L344 434L330 446L334 500L322 502L312 444Z'), m: 'skin', color: '#f4e2e4', puff: 5, fold: crease(328, 416, 326, 440, 0, 3) },
      { svg: p('M160 184C150 130 180 104 216 104C252 104 282 130 272 184C290 214 282 244 262 262L170 262C150 244 142 214 160 184Z'), m: 'hair', color: '#3a1030', puff: 13, fold: crease(170, 130, 160, 240, 10, 9) + crease(262, 130, 272, 240, -10, 9) },
      { svg: p('M216 132C184 134 172 162 176 196C180 226 198 248 216 256C234 248 252 226 256 196C260 162 248 134 216 132Z'), m: 'skin', color: '#fbf0ea', puff: 15, fold: line('M236 134L230 160L240 174L232 196', 1.8) },
      { svg: p('M184 178C196 166 208 172 212 184C204 194 190 194 184 178Z') + p('M248 178C236 166 224 172 220 184C228 194 242 194 248 178Z'), m: 'shadow', color: '#24061c', puff: 3 },
      { svg: heart(216, 222, 0.3) + p('M194 192L198 212L190 206Z') + heart(192, 208, 0.12), m: 'silk', color: '#d01c4a', puff: 3 },
      { svg: p('M158 132L146 62L182 96L192 40L216 84L240 40L250 96L286 62L274 132C240 118 192 118 158 132Z'), m: 'gold', puff: 6, fold: crease(166, 122, 266, 122, 6, 5) },
      { svg: heart(216, 104, 0.42), m: 'glass', color: '#ff2f66', puff: 4 },
      { svg: p('M158 262L216 302L274 262L292 286L216 330L140 286Z'), m: 'skin', color: '#fff6f0', puff: 7, fold: crease(168, 274, 160, 292, 0, 5) + crease(190, 288, 184, 308, 0, 5) + crease(242, 288, 248, 308, 0, 5) + crease(264, 274, 272, 292, 0, 5) },
    ],
    front: c(199, 182, 3.6, 'fill="#ff7aa0"') + c(233, 182, 3.6, 'fill="#ff7aa0"') + heart(53, 150, 0.4, 'fill="#ffd0de"') + star(216, 100, 10, '#ffe4ec'),
    mist: 0.6,
  }),

  // ===== SPELLS =====
  'alice-afternoon-tea': () => ({
    // The pot pours a ribbon of light and the cup already holds a small sky
    pal: PINK,
    light: [250, 170],
    far: clouds(420, '#f7c6de', '#d79bd4') + mobile([[40, 120, 'star', '#ffe39a'], [400, 250, 'moon', '#fff0c4']]),
    behind: c(236, 230, 80, 'fill="#ffe0b0" opacity=".25"'),
    layers: [
      { svg: e(200, 520, 240, 50), m: 'silk', color: '#f0a9c8', puff: 16, fold: crease(40, 510, 120, 560, 0, 8) + crease(330, 516, 380, 550, 0, 8) },
      ...move(
        [
          { svg: p('M84 -6C140 -30 150 60 70 58L74 40C112 40 112 0 84 14Z'), m: 'gold', puff: 5 },
          { svg: p('M-70 10C-104 4 -112 -30 -134 -42L-118 -56C-90 -46 -86 -20 -62 -22Z'), m: 'skin', color: '#eaf2ff', puff: 7 },
          { svg: p('M-78 14C-84 -40 -44 -66 0 -66C46 -66 86 -40 82 14C78 60 40 80 0 80C-40 80 -72 60 -78 14Z'), m: 'skin', color: '#eaf2ff', puff: 24, shine: crease(-50, -30, -56, 34, 10, 12) },
          { svg: p('M-44 -62C-40 -84 40 -84 44 -62C20 -54 -20 -54 -44 -62Z') + c(0, -90, 10), m: 'gold', puff: 5 },
          { svg: heart(4, 10, 0.95), m: 'silk', color: '#ef7fae', puff: 7 },
        ] as Layer[],
        at(290, 156, 1.05, -24)
      ),
      ...cup(164, 430, 1.35),
      ...ribbonBow(330, 480, 0.8, '#8db4f0', -8),
      { svg: p('M40 500C36 470 96 466 100 496L96 516L44 518Z'), m: 'skin', color: '#ffd9a8', puff: 8 },
      { svg: p('M38 500C36 466 102 462 102 496C90 486 82 504 70 494C60 508 48 492 38 500Z'), m: 'silk', color: '#ff9dc2', puff: 6 },
    ],
    front:
      p('M150 180C142 230 158 290 158 372L172 372C174 290 164 230 164 180Z', 'fill="#ffd9a0"') +
      e(166, 373, 62, 8, 'fill="#ffe6bc" opacity=".85"') +
      star(130, 352, 16, '#fff6d0') + star(206, 344, 12, '#fff6d0') + star(182, 310, 8, '#fff') + star(118, 300, 9, '#fff') + star(222, 292, 7, '#fff6d0') +
      p('M100 330A20 20 0 1 0 114 364A17 17 0 0 1 100 330Z', 'fill="#fff2c4"'),
    mist: 0.3,
  }),

  'alice-drink-me': () => ({
    pal: { sky: ['#22338c', '#5a9fd8', '#5b55b0'], glow: '#8fe4ff', light: '#fffdf0', dark: '#1c265e' },
    light: [100, 110],
    far: clouds(470, '#86aee6', '#7f76cc'),
    near: mushroom(44, 540, 1.7, '#e97fb4', '#e0bfdc') + mushroom(398, 560, 1.95, '#7f8ff0', '#bcbcec') + mushroom(330, 566, 0.7, '#f2a7c8', '#e8cfe4'),
    layers: [
      ...move(
        [
          { svg: p('M-24 -124L24 -124L22 -60C70 -38 96 8 92 66C88 118 52 142 0 142C-52 142 -88 118 -92 66C-96 8 -70 -38 -22 -60Z'), m: 'skin', color: '#7fb4e4', puff: 26 },
          { svg: p('M-80 14C-44 -8 8 30 81 -2C90 38 90 80 76 104C60 126 34 132 0 132C-46 132 -76 114 -82 72Z'), m: 'silk', color: '#ff6fae', puff: 24, shine: fold(-66, 40, -36, 116, -10, 12) },
          { svg: p('M-80 14C-44 -8 8 30 81 -2C60 -16 20 -14 -10 -10C-40 -8 -66 -2 -80 14Z'), m: 'skin', color: '#ffc4de', puff: 4 },
          { svg: fold(-78, 70, -22, -46, -24, 15) + fold(82, 74, 58, -10, 9, 7) + line('M-13 -112L-13 -68', 5), m: 'skin', color: '#f4fcff', puff: 3 },
          { svg: p('M-34 -134C-34 -142 34 -142 34 -134L32 -116L-32 -116Z'), m: 'gold', puff: 5 },
        ] as Layer[],
        at(208, 292, 1.12, 10)
      ),
      ...ribbonBow(226, 206, 0.7, '#ffd36a', 14),
      { svg: p('M246 216L318 226L342 256L316 286L244 272Z') + line('M230 210L254 240', 3), m: 'skin', color: '#fff2da', puff: 6, fold: line('M254 226L311 236L329 256L310 276L252 264Z', 2) },
      { svg: heart(286, 252, 0.5), m: 'silk', color: '#e8558c', puff: 3 },
      { svg: p('M-18 -22L18 -22L13 24L-13 24Z', 'transform="translate(304 84) rotate(38)"'), m: 'wood', color: '#c4906a', puff: 5 },
    ],
    front:
      star(176, 372, 24, '#fff4fa') + star(236, 392, 15, '#fff4fa') + star(220, 332, 11, '#fff') + star(144, 340, 9, '#fff') +
      c(150, 386, 5, 'fill="#ffe4f2"') + c(262, 352, 6, 'fill="#ffe4f2"') + c(198, 414, 4, 'fill="#ffe4f2"') + c(196, 300, 4, 'fill="#ffe4f2"') +
      line('M238 130C232 106 258 104 254 80C250 62 268 54 280 60', 4, '#ffc4e2') + star(236, 96, 13, '#fff') + star(330, 128, 10, '#fff4c4') + star(200, 80, 9, '#fff4c4'),
    mist: 0.4,
  }),

  'alice-wake-up': () => {
    // A porcelain sleeping mask splits and daylight pours through
    const half = (t: string): Layer[] =>
      move(
        [
          { svg: p('M4 -128L-14 -88L10 -52L-16 -14L8 24L-10 66L4 118C-46 98 -90 44 -96 -20C-100 -90 -58 -130 4 -128Z'), m: 'skin', color: '#eef2ee', puff: 26, fold: line('M-16 -88L-46 -76L-56 -50L-74 -44M-16 -14L-36 -34M-10 66L-38 58L-50 74', 2) },
          { svg: p('M-78 -12C-64 10 -36 12 -22 -8C-34 0 -62 0 -78 -12Z') + line('M-74 -6L-84 6M-62 2L-67 17M-48 4L-48 20M-34 1L-29 15', 3), m: 'shadow', color: '#2a1a4c', puff: 2 },
          { svg: p('M-80 -46C-64 -62 -40 -62 -26 -48C-42 -54 -62 -54 -80 -46Z'), m: 'shadow', color: '#5a4488', puff: 2 },
          { svg: e(-60, 36, 16, 9), m: 'skin', color: '#f4a4bc', puff: 7 },
          { svg: p('M-1 60C-14 56 -22 62 -28 66C-18 76 -8 76 -4 74Z'), m: 'silk', color: '#d84a78', puff: 3 },
        ] as Layer[],
        t
      );
    return {
      pal: NIGHT,
      light: [216, 210],
      far: bareTrees('#0d1c38') + p('M0 500C140 476 300 476 432 500L432 576L0 576Z', 'fill="#0d1a34"'),
      behind: [...Array(13)].map((_, i) => p(`M-2 -60L2 -60L${10 + (i % 3) * 7} -420L${-10 - (i % 3) * 7} -420Z`, `fill="#bff5e6" opacity=".2" transform="translate(216 226) rotate(${i * 27.7 + 8})"`)).join(''),
      layers: [
        { svg: p('M118 196C70 220 40 280 60 340C36 380 40 440 74 470C66 420 74 390 96 372C70 320 86 270 128 246Z') + p('M314 196C362 220 392 280 372 340C396 380 392 440 358 470C366 420 358 390 336 372C362 320 346 270 304 246Z'), m: 'silk', color: '#6a55c8', puff: 9, fold: crease(80, 260, 72, 440, 8, 9) + crease(352, 260, 360, 440, -8, 9) },
        ...half('translate(196 232) rotate(-9) scale(1.18)'),
        ...half('translate(238 232) rotate(9) scale(-1.18 1.18)'),
        { svg: g(p('M-16 -12L10 -18L18 6L-6 18Z'), at(150, 424, 1, 20)) + g(p('M-12 -12L14 -6L6 16L-10 10Z'), at(210, 450, 1.2, 60)) + g(p('M-14 -8L10 -14L14 10Z'), at(278, 416, 1.2)) + g(p('M-10 -8L10 -10L4 12Z'), at(312, 470, 1)) + g(p('M-8 -8L10 -10L4 12Z'), at(206, 62, 1.1)) + g(p('M-8 -8L10 -10L4 12Z'), at(244, 40, 1.3, 40)), m: 'skin', color: '#eef2ee', puff: 4 },
      ],
      front: p('M216 84L200 126L228 168L204 216L230 262L210 312L218 368L226 312L246 262L220 216L244 168L216 126Z', 'fill="#eafff6"') + star(217, 214, 74, '#ffffff') + star(170, 396, 9, '#dffff4') + star(290, 382, 11, '#dffff4') + star(236, 416, 7, '#fff'),
      mist: 0.6,
    };
  },

  'alice-rabbit-hole': () => {
    // Falling: rings of root and rock spin away towards a small bright door
    const ring = (cx: number, cy: number, r: number, turn: number, n = 13): string => {
      const rnd = seeded(`ring${r}`);
      const pts = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.283 + turn;
        const d = r * (0.9 + rnd() * 0.22);
        return `${(cx + Math.cos(a) * d).toFixed(0)} ${(cy + Math.sin(a) * d * 1.12).toFixed(0)}`;
      });
      return p(`M-200 -200L632 -200L632 776L-200 776ZM${pts.join('L')}Z`, 'fill-rule="evenodd"');
    };
    return {
      pal: NIGHT,
      light: [226, 226],
      behind: c(226, 226, 50, 'fill="#f0fff8"'),
      layers: [
        { svg: ring(224, 228, 48, 0.2), m: 'cloth', color: '#4c9aa4', puff: 8 },
        { svg: ring(220, 234, 82, 0.7), m: 'cloth', color: '#3f7f96', puff: 11 },
        { svg: ring(214, 244, 126, 1.1), m: 'cloth', color: '#41608c', puff: 14 },
        { svg: line('M-10 120C70 130 90 190 150 176M440 330C370 330 350 290 300 306M90 590C110 500 170 470 176 380', 9), m: 'wood', color: '#5a4478', puff: 4 },
        ...card(292, 158, 0.42, 34, 'heart'),
        ...card(160, 300, 0.56, -28, 'spade'),
        { svg: ring(208, 262, 186, 0.4, 15), m: 'cloth', color: '#4a3f7c', puff: 18 },
        ...watch(116, 164, 0.62, -30).layers,
        ...card(318, 372, 0.98, 22, 'diamond'),
        ...cup(108, 418, 0.7, '#e8f2f0', 28),
      ],
      front: g(p('M-10 26C-16 10 -10 0 -6 -4C-14 -22 -12 -34 -6 -36C-1 -30 0 -16 0 -8C2 -18 6 -32 12 -34C16 -26 10 -10 6 -4C14 4 14 18 10 26Z', 'fill="#0f3a4a"'), at(226, 232, 0.95, 8)) + star(270, 262, 9, '#eafff4') + star(186, 190, 8, '#eafff4') + star(216, 330, 10, '#c8fff0') + star(330, 250, 8, '#c8fff0'),
      mist: 0,
      embers: 0.8,
    };
  },

  'alice-eternal-slumber': () => ({
    // A plush sleeper under glass, and the briar that will not let anyone wake it
    pal: VIOLET,
    light: [120, 60],
    far: bareTrees('#120e36') + p('M0 440C140 420 300 420 432 440L432 576L0 576Z', 'fill="#140f3a"'),
    behind: c(216, 140, 104, 'fill="#b0a8f0" opacity=".6"') + c(180, 116, 16, 'fill="#8f86d8" opacity=".5"') + c(256, 170, 24, 'fill="#8f86d8" opacity=".45"') + stars('slu', 12, '#e8e4ff', 300),
    layers: [
      { svg: p('M26 400L406 400L390 540L42 540Z'), m: 'stone', color: '#4a4a8c', puff: 13, fold: line('M50 424L382 424L372 518L60 518Z', 5) },
      { svg: g(p(heartD), at(216, 472, 1)), m: 'gold', color: '#8c8ad0', puff: 6 },
      { svg: p('M40 372C120 340 320 340 392 372L402 404L30 404Z'), m: 'silk', color: '#e4dcff', puff: 13, fold: crease(120, 364, 100, 400, 0, 9) + crease(300, 364, 330, 400, 0, 9) },
      { svg: p('M24 398C20 280 100 214 216 210C332 214 412 280 408 398Z'), m: 'glass', color: '#6478d8', puff: 22 },
      { svg: p('M66 366C58 326 100 306 146 318C172 330 172 366 150 380C120 388 76 388 66 366Z'), m: 'silk', color: '#b9aef0', puff: 14, fold: crease(80, 350, 140, 372, 0, 8) },
      { svg: p('M140 322C130 288 80 268 46 286C54 306 100 316 128 344Z') + p('M150 312C160 276 120 236 82 234C82 258 116 290 128 326Z'), m: 'skin', color: '#dfe0f4', puff: 9 },
      { svg: p('M122 336C120 296 160 280 194 292C224 304 226 346 200 364C168 378 126 370 122 336Z'), m: 'skin', color: '#f0eefc', puff: 18 },
      { svg: p('M190 372C200 316 280 298 342 330C376 348 384 374 380 392L180 392Z'), m: 'silk', color: '#3f8c9c', puff: 20, fold: crease(230, 330, 214, 390, 6, 12) + crease(276, 318, 276, 390, 0, 12) + crease(322, 330, 340, 390, -6, 12) },
      { svg: limb([208, 336, 14], [240, 352, 12], [262, 340, 11]), m: 'skin', color: '#f0eefc', puff: 7 },
      { svg: line('M150 334C156 342 166 342 172 334M190 330C196 338 204 336 208 328', 3.4) + p('M176 344L186 342L182 350Z'), m: 'shadow', color: '#3a2a6c', puff: 1 },
      { svg: line('M-10 470C40 400 40 320 90 270C130 226 180 250 230 214C290 176 330 230 372 280C410 330 400 400 446 440M60 560C100 500 70 450 120 420M330 590C320 520 380 480 356 430', 9), m: 'wood', color: '#2c6a68', puff: 4 },
      { svg: p('M54 356L34 344L58 338ZM88 280L78 256L102 266ZM150 240L150 214L166 238ZM222 224L232 196L240 214ZM300 204L312 180L318 208ZM366 268L392 256L380 284ZM398 344L420 334L404 360ZM78 470L56 462L82 454ZM340 500L316 492L342 484Z'), m: 'wood', color: '#357c76', puff: 3 },
      ...[[104, 262, 1], [262, 200, 1.15], [386, 306, 0.95], [100, 440, 0.9]].flatMap(([x, y, s]): Layer[] => [
        { svg: g(p('M0 -20C14 -24 24 -10 20 4C22 18 6 24 -4 20C-20 22 -24 6 -20 -6C-18 -18 -8 -24 0 -20Z'), at(x, y, s)), m: 'silk', color: '#7c5ae0', puff: 7, fold: g(line('M-10 -6C-2 -16 12 -8 8 4C4 12 -8 10 -8 2C-8 -4 2 -6 2 0', 3), at(x, y, s)) },
      ]),
    ],
    front: (fold(52, 350, 150, 236, -22, 12) + fold(376, 350, 330, 262, 12, 7)).replaceAll('fill="#fff"', 'fill="#ffffff" opacity=".55"') + star(200, 262, 9, '#f0ecff') + star(228, 240, 6, '#f0ecff') + star(178, 236, 5, '#f0ecff'),
    mist: 0.8,
  }),

  'alice-endless-tea': () => {
    // A table that runs all the way to the moon
    const vx = 226;
    const vy = 176;
    const near = (t: number, off: number): [number, number, number] => {
      const k = t * t;
      return [vx + off * (0.04 + k * 1.0), vy + 10 + k * 330, 0.06 + k * 0.9];
    };
    const settings: Layer[] = [];
    [0.3, 0.42, 0.56, 0.74].forEach((t, i) => {
      for (const side of [-1, 1]) {
        const [x, y, s] = near(t, side * 118);
        settings.push(...cup(x, y - 20 * s, s * 0.95, (i + (side > 0 ? 1 : 0)) % 2 ? '#fff1e6' : '#cfe2ff', side * 4));
      }
    });
    const chair = (t: number, side: number): Layer => {
      const [x, y, s] = near(t, side * 262);
      return { svg: g(p('M-40 90L-46 -70C-40 -124 40 -124 46 -70L40 90Z') , at(x, y - 60 * s, s * 1.15)), m: 'silk', color: side > 0 ? '#e67aa8' : '#7ba0ea', puff: 16 * s + 3, fold: g(line('M-28 60L-32 -60C-28 -98 28 -98 32 -60L28 60', 4) + heart(0, -36, 0.5), at(x, y - 60 * s, s * 1.15)) };
    };
    return {
      pal: { sky: ['#34409c', '#f0a0c4', '#8a5cae'], glow: '#ffc0dc', light: '#fff8e4', dark: '#3a2460' },
      light: [90, 60],
      far: clouds(196, '#f3bcd8', '#d596cc') + mobile([[60, 110, 'star', '#ffe39a'], [118, 60, 'moon', '#fff0c4'], [344, 74, 'moon', '#fff0c4'], [392, 130, 'star', '#ffd0e4']]),
      behind: c(226, 120, 76, 'fill="#ffdca0" opacity=".55"') + c(200, 104, 12, 'fill="#f3c9a8" opacity=".5"') + c(250, 140, 17, 'fill="#f3c9a8" opacity=".45"'),
      layers: [
        ...[0.34, 0.46, 0.62, 0.84].flatMap((t) => [chair(t, -1), chair(t, 1)]),
        { svg: p(`M${vx - 8} ${vy + 8}L${vx + 8} ${vy + 8}L432 500L432 590L0 590L0 500Z`), m: 'silk', color: '#fbeef2', puff: 20, fold: crease(222, 220, 120, 580, 0, 9) + crease(230, 220, 330, 580, 0, 9) },
        { svg: p(`M${vx - 2} ${vy + 8}L${vx + 2} ${vy + 8}L290 590L150 590Z`), m: 'silk', color: '#f08fb6', puff: 10 },
        ...settings,
        ...move(
          [
            { svg: p('M-52 30L52 30L44 46L-44 46Z') + p('M-6 -90L6 -90L8 34L-8 34Z') + e(0, -2, 62, 11) + e(0, -50, 42, 8), m: 'gold', puff: 4 },
            { svg: p('M-52 -4C-52 -30 -22 -30 -20 -6Z') + p('M22 -6C22 -30 52 -30 52 -4Z') + p('M-32 -54C-32 -76 -8 -76 -6 -54Z'), m: 'silk', color: '#ff9dc2', puff: 7 },
            { svg: p('M-16 -6C-16 -32 16 -32 18 -6Z') + p('M6 -54C8 -76 32 -76 34 -54Z'), m: 'silk', color: '#a8c8ff', puff: 7 },
            { svg: heart(0, -104, 0.5), m: 'silk', color: '#e0487c', puff: 5 },
          ] as Layer[],
          at(222, 318, 0.95)
        ),
      ],
      front: [0.24, 0.3, 0.38, 0.48].map((t) => { const [x, y, s] = near(t, 0); return c(x, y - 24 * s, 3 + 5 * s, 'fill="#fff2b8"'); }).join('') + star(226, 120, 8, '#fff') + star(140, 260, 8, '#fff') + star(320, 250, 9, '#fff'),
      mist: 0.4,
    };
  },

  // ===== TOKENS =====
  'token-dream-doll': () => ({
    // The plush from Alice's arms, awake and leaping in front of her
    pal: BLUE,
    light: [140, 90],
    far: clouds(430, '#d5e0ff', '#f1c4e2') + mobile([[350, 90, 'star', '#ffb9d6'], [398, 60, 'moon', '#fff0c4'], [30, 150, 'star', '#a8d4ff']]),
    behind: c(216, 230, 128, 'fill="#ffe6b0" opacity=".3"'),
    layers: [
      { svg: p('M258 124C268 70 316 34 356 48C372 86 340 136 292 166Z'), m: 'silk', color: PATCH, puff: 13, fold: crease(278, 132, 346, 64, 8, 14) },
      { svg: limb([262, 388, 32], [312, 426, 27], [340, 470, 25]), m: 'skin', color: PLUSH, puff: 15 },
      { svg: e(346, 480, 30, 24), m: 'silk', color: PATCH, puff: 11 },
      { svg: limb([264, 300, 25], [328, 280, 21], [372, 236, 22]), m: 'skin', color: PLUSH, puff: 13, fold: crease(300, 280, 296, 306, 0, 6) },
      { svg: p('M150 288C180 262 254 262 282 292C304 340 300 400 268 430C232 448 176 444 148 420C122 388 126 330 150 288Z'), m: 'skin', color: PLUSH, puff: 28, fold: line('M214 284C222 330 220 390 210 436', 2.4) },
      { svg: limb([166, 402, 32], [122, 416, 28], [92, 384, 26]), m: 'skin', color: PLUSH, puff: 15, fold: crease(140, 390, 140, 440, 0, 7) },
      { svg: e(84, 374, 24, 30), m: 'skin', color: '#fff8f2', puff: 11, fold: e(84, 382, 9, 10) + c(72, 360, 4) + c(84, 355, 4) + c(96, 360, 4) },
      { svg: limb([164, 306, 25], [108, 296, 21], [64, 250, 22]), m: 'silk', color: PATCH, puff: 13, fold: crease(132, 286, 132, 316, 0, 6) },
      { svg: p('M154 142C124 96 72 80 46 104C48 148 98 180 150 186Z'), m: 'skin', color: PLUSH, puff: 13, fold: crease(64, 112, 150, 168, -6, 14) },
      { svg: p('M124 198C120 138 164 104 214 106C268 110 306 146 302 202C296 256 254 280 210 280C162 278 128 250 124 198Z'), m: 'skin', color: '#fbf3ee', puff: 28 },
      { svg: p('M222 108C270 112 304 146 302 202C300 226 290 246 276 258C250 240 236 200 240 170C242 146 236 124 222 108Z'), m: 'silk', color: PATCH, puff: 18 },
      { svg: e(212, 228, 34, 25), m: 'skin', color: '#ffffff', puff: 11, fold: line('M212 224L212 236C206 246 196 244 194 238M212 236C218 246 228 244 230 238', 3) },
      { svg: p('M203 214L222 214L212 226Z'), m: 'flesh', color: '#f07aa0', puff: 3 },
      { svg: e(152, 226, 15, 9) + e(272, 226, 15, 9), m: 'flesh', color: '#f7a8c0', puff: 6 },
      ...ribbonBow(212, 290, 0.85, '#6f9cec'),
    ],
    front: c(170, 196, 11, 'fill="#2f2a5c"') + c(254, 196, 11, 'fill="#2f2a5c"') + c(166, 191, 4, 'fill="#fff"') + c(250, 191, 4, 'fill="#fff"') + heart(216, 370, 0.6, 'fill="#ffb0d4"') + star(40, 214, 18, '#fff6d0') + star(392, 196, 16, '#fff6d0') + star(330, 360, 10, '#fff') + star(66, 460, 9, '#fff'),
    mist: 0.4,
  }),

  'token-dream-true': () => ({
    // The same dream grown up: an antlered hare with butterfly wings, crowned in stars
    pal: { sky: ['#3a49b4', '#f2abd6', '#9a72d0'], glow: '#ffd0ee', light: '#fffbe8', dark: '#3a2a6c' },
    light: [216, 90],
    far: clouds(450, '#ffd6ea', '#c9a4ec'),
    behind: c(216, 160, 128, 'fill="none" stroke="#fff4cc" stroke-width="4"') + [...Array(12)].map((_, i) => star(216 + Math.cos(i * 0.5236) * 128, 160 + Math.sin(i * 0.5236) * 128, i % 3 ? 11 : 22, '#fff6d0')).join('') + stars('tru', 10, '#fff', 460),
    layers: [
      ...[1, -1].flatMap((s): Layer[] => {
        const t = s > 0 ? '' : 'translate(432 0) scale(-1 1)';
        return [
          { svg: g(p('M190 330C120 320 40 370 30 450C50 520 130 510 190 420Z'), t), m: 'silk', color: '#8fb4ff', puff: 14, fold: g(crease(184, 350, 50, 450, 10, 6) + crease(184, 370, 90, 494, 6, 6), t), shine: g(c(76, 440, 13) + c(110, 478, 8), t) },
          { svg: g(p('M196 330C150 230 60 130 -10 130C-20 230 20 340 120 360C150 364 180 352 196 330Z'), t), m: 'silk', color: '#ff9fcc', puff: 18, fold: g(crease(190, 320, 6, 150, -8, 7) + crease(180, 330, 10, 240, 8, 6) + crease(170, 340, 50, 318, 4, 6), t), shine: g(c(34, 190, 16) + c(36, 246, 11) + c(66, 296, 9), t) },
        ];
      }),
      { svg: limb([176, 96, 6], [146, 56, 5], [112, 40, 3], [92, 10, 1.5]) + limb([144, 54, 4], [140, 16, 1.5]) + limb([256, 96, 6], [286, 56, 5], [320, 40, 3], [340, 10, 1.5]) + limb([288, 54, 4], [292, 16, 1.5]), m: 'gold', color: '#f0c068', puff: 4 },
      { svg: p('M190 122C160 84 158 24 186 -14C214 20 222 84 214 126Z') + p('M242 122C272 84 274 24 246 -14C218 20 210 84 218 126Z'), m: 'skin', color: '#f2e6ee', puff: 11 },
      { svg: p('M196 108C176 78 174 38 188 14C202 40 208 80 206 110Z') + p('M236 108C256 78 258 38 244 14C230 40 224 80 226 110Z'), m: 'silk', color: '#ff9cc6', puff: 8 },
      { svg: p('M216 262C156 282 112 360 96 590L336 590C320 360 276 282 216 262Z'), m: 'silk', color: '#7a6ae0', puff: 30, fold: crease(176, 330, 136, 590, 10, 16) + crease(256, 330, 296, 590, -10, 16) + crease(150, 360, 110, 570, 8, 12) + crease(282, 360, 322, 570, -8, 12) },
      { svg: p('M216 300C196 340 184 440 180 590L252 590C248 440 236 340 216 300Z'), m: 'skin', color: '#fff4f4', puff: 16 },
      { svg: star(140, 470, 14, '#fff') + star(292, 440, 16, '#fff') + star(158, 390, 10, '#fff') + star(272, 520, 11, '#fff') + star(266, 372, 9, '#fff'), m: 'gold', color: '#ffe08a', puff: 2 },
      { svg: p('M216 252L170 262L140 300L160 298L158 330L182 316L188 348L208 322L216 356L224 322L244 348L250 316L274 330L272 298L292 300L262 262Z'), m: 'skin', color: '#ffffff', puff: 12, fold: crease(180, 280, 168, 316, 3, 6) + crease(252, 280, 264, 316, -3, 6) + crease(204, 284, 200, 326, 2, 6) + crease(228, 284, 232, 326, -2, 6) },
      { svg: p('M216 102C164 100 134 140 138 190C142 240 178 268 216 270C254 268 290 240 294 190C298 140 268 100 216 102Z'), m: 'skin', color: '#fff6f4', puff: 28 },
      { svg: e(216, 226, 32, 22), m: 'skin', color: '#ffffff', puff: 10, fold: line('M216 222L216 233C210 242 201 240 198 235M216 233C222 242 231 240 234 235', 2.6) },
      { svg: p('M207 213L225 213L216 224Z'), m: 'skin', color: '#f07aa8', puff: 3 },
      { svg: e(158, 222, 15, 8) + e(274, 222, 15, 8), m: 'skin', color: '#ffb0ca', puff: 6 },
      { svg: p('M140 150C160 116 272 116 292 150L290 134C262 100 170 100 142 134Z') + diamond(216, 116, 0.55), m: 'gold', color: '#f0c068', puff: 4 },
      { svg: diamond(216, 116, 0.32), m: 'glass', color: '#ff5ea4', puff: 4 },
    ],
    front: [176, 256].map((x) => e(x, 190, 12, 14, 'fill="#40307c"') + e(x, 196, 8, 6, 'fill="#9c7cff"') + star(x - 3, 184, 8, '#fff')).join('') + star(216, 116, 24, '#fff') + star(216, 372, 22, '#fff4c8') + star(60, 380, 10, '#fff') + star(376, 384, 10, '#fff'),
    mist: 0.5,
    embers: 0.9,
  }),

  'token-playing-card': () => {
    // Three little cards on the march, the first one far too eager
    const trooper = (x: number, y: number, s: number, turn: number, suit: 'heart' | 'spade' | 'diamond'): Layer[] =>
      move(
        [
          { svg: limb([-18, 60, 7], [-44, 92, 6], [-66, 88, 6]) + limb([18, 60, 7], [40, 94, 6], [28, 122, 6]), m: 'leather', color: '#8c2348', puff: 4 },
          { svg: p('M-80 78L-60 78L-60 100L-84 100Z') + p('M16 116L48 118L46 132L14 132Z'), m: 'leather', color: '#4a1c44', puff: 4 },
          { svg: line('M78 96L62 -120', 6), m: 'wood', color: '#6a4468', puff: 2 },
          { svg: p('M60 -166L76 -130L62 -112L46 -128Z'), m: 'steel', color: '#c8f0f0', puff: 4 },
          ...card(0, 0, 1.12, 0, suit),
          { svg: limb([-46, -10, 7], [-72, 16, 6], [-58, 34, 6]) + limb([46, -14, 7], [76, -2, 6], [69, -20, 6]), m: 'leather', color: '#8c2348', puff: 4 },
          { svg: p('M-46 -66C-42 -108 42 -108 46 -66L58 -58C20 -48 -20 -48 -58 -58Z'), m: 'steel', color: '#a9b6d0', puff: 9, fold: crease(0, -98, 0, -62, 0, 5) },
          { svg: p('M-6 -96C-10 -124 12 -136 26 -126C16 -120 14 -108 8 -96Z'), m: 'silk', color: '#e63a62', puff: 4 },
        ] as Layer[],
        at(x, y, s, turn)
      );
    const look = (x: number, y: number, s: number, turn: number): string => g(eyes(0, -40, '#7ffff0', 17, 1.05, 10), at(x, y, s, turn));
    return {
      pal: { sky: ['#160b3a', '#2b7c8c', '#241048'], glow: '#6ff0dc', light: '#f2fff6', dark: '#140c32' },
      light: [330, 90],
      far: bareTrees('#101c3e') + checker(410, '#152044', '#2c5a74'),
      near: mushroom(396, 470, 0.8, '#7a3f8c', '#3c3a70'),
      behind: c(326, 100, 58, 'fill="#a8efe0" opacity=".55"'),
      layers: [...trooper(330, 260, 0.62, 6, 'diamond'), ...trooper(92, 280, 0.76, -8, 'spade'), ...trooper(218, 284, 1.36, 9, 'heart')],
      front: look(330, 260, 0.62, 6) + look(92, 280, 0.76, -8) + look(218, 284, 1.36, 9) + flame(-300, 0, 0.1, '#fff', '#fff'),
      mist: 0.6,
    };
  },
};
