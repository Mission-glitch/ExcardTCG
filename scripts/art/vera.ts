// Vera's deck and the Phenomenon cards. Requiem = a sickly teal graveyard, Havoc = blood-red demonic fire.
import { c, crease, e, eyes, fist, flame, g, limb, line, p, star, type Layer, type Mat, type Palette, type Scene } from './kit';

// ===== COLOURS =====
const TEAL: Palette = { sky: ['#03100f', '#14635c', '#041512'], glow: '#3fe0c5', light: '#e6fff4', dark: '#041413' };
const MOSS: Palette = { sky: ['#060d08', '#3c6638', '#08120a'], glow: '#8fe07a', light: '#f4ffdc', dark: '#07130a' };
const DEEP: Palette = { sky: ['#02080f', '#174b63', '#030f14'], glow: '#5cd6e6', light: '#e8fbff', dark: '#03101a' };
const BLOOD: Palette = { sky: ['#120204', '#8e1a14', '#1a0406'], glow: '#ff5a32', light: '#ffe6c2', dark: '#170406' };
const EMBER: Palette = { sky: ['#160602', '#a5400f', '#1c0703'], glow: '#ff8a2e', light: '#fff0c4', dark: '#190702' };
const BRUISE: Palette = { sky: ['#0b0410', '#6a1230', '#150408'], glow: '#ff3f56', light: '#ffdcd2', dark: '#14040c' };
const BONE = '#cdbf9c';

// ===== PIECES =====
const layer = (m: Mat, svg: string, more: Partial<Layer> = {}): Layer => ({ m, svg, ...more });
const at = (x: number, y: number, s = 1, turn = 0, flip = 1): string => `translate(${x} ${y}) rotate(${turn}) scale(${s * flip} ${s})`;

/** A skull about 90 wide at size 1. look = -1 faces left, 1 faces right. */
function skull(x: number, y: number, s: number, turn = 0, look = 0, color = BONE, open = 0): Layer[] {
  const t = at(x, y, s, turn);
  const k = look * 9;
  return [
    layer('bone', g(p(`M${k - 26} ${26 + open}L${k + 26} ${26 + open}L${k + 21} ${56 + open}L${k + 9} ${63 + open}L${k - 9} ${63 + open}L${k - 21} ${56 + open}Z`), t), { color, puff: 7, fold: g([-14, -5, 5, 14].map((q) => line(`M${k + q} ${27 + open}L${k + q * 0.9} ${40 + open}`, 3)).join(''), t) }),
    layer('bone', g(p(`M-4 -52C-36 -54 -50 -28 -45 -2L${-38 + k * 0.5} 14L${k - 30} 20L${k - 24} 38L${k + 24} 38L${k + 30} 20L${38 + k * 0.5} 14L45 -2C49 -28 34 -52 -4 -52Z`), t), {
      color,
      puff: 15,
      fold: g([-15, -5, 5, 15].map((q) => line(`M${k + q} 27L${k + q} 38`, 3)).join('') + crease(-20 + k, -46, -30 + k, -18, 4, 4) + crease(-36 + k, 16, -20 + k, 20, 2, 5) + crease(36 + k, 16, 20 + k, 20, -2, 5), t),
    }),
    layer('shadow', g(p(`M${k - 31} -7L${k - 11} -4L${k - 5} 5L${k - 13} 15L${k - 27} 11Z`) + p(`M${k + 31} -7L${k + 11} -4L${k + 5} 5L${k + 13} 15L${k + 27} 11Z`) + p(`M${k} 10L${k - 7} 23L${k} 20L${k + 7} 23Z`), t), { puff: 4 }),
  ];
}
const sockets = (x: number, y: number, s: number, color: string, look = 0, turn = 0): string =>
  g(c(look * 9 - 18, 4, 4.6, `fill="${color}"`) + c(look * 9 + 18, 4, 4.6, `fill="${color}"`), at(x, y, s, turn));

/** Long bones with knuckled ends. */
const bones = (r: number, ...pts: [number, number][]): string =>
  limb(...pts.map(([x, y]): [number, number, number] => [x, y, r])) + pts.map(([x, y]) => c(x - r * 0.7, y, r * 1.35) + c(x + r * 0.7, y + r * 0.5, r * 1.3)).join('');

/** A grasping skeleton hand; the wrist is at 0,0 and the fingers go up. */
const boneHand = (x: number, y: number, s: number, turn: number, flip = 1): string =>
  g(
    p('M-13 0L-19 -26L-8 -34L10 -33L19 -24L12 0Z') +
      limb([-16, -26, 4.5], [-30, -52, 4], [-22, -76, 2.5]) + limb([-7, -32, 4.5], [-12, -66, 4], [0, -92, 2.5]) + limb([3, -33, 4.5], [8, -68, 4], [18, -92, 2.5]) + limb([13, -29, 4.5], [27, -56, 4], [35, -76, 2.5]) + limb([15, -12, 4.5], [38, -24, 4], [48, -44, 2.5]),
    at(x, y, s, turn, flip)
  );

/** A demon's hand with long nails; wrist at 0,0, fingers up. */
const claw = (x: number, y: number, s: number, turn: number, flip = 1): { flesh: string; nails: string } => {
  const t = at(x, y, s, turn, flip);
  return {
    flesh: g(p('M-17 8L-25 -24L-10 -38L14 -38L25 -22L16 8Z') + limb([-19, -26, 8], [-36, -52, 7], [-34, -74, 5]) + limb([-6, -34, 8], [-12, -68, 7], [-6, -92, 5]) + limb([8, -34, 8], [14, -68, 7], [22, -90, 5]) + limb([19, -24, 8], [42, -38, 7], [52, -58, 5]), t),
    nails: g(p('M-40 -72L-28 -72L-24 -106Z M-12 -90L0 -90L8 -126Z M16 -88L28 -88L40 -120Z M46 -56L58 -56L70 -88Z'), t),
  };
};
/** A ridged horn from its root, curling through the points. */
const horn = (...pts: [number, number, number][]): Layer =>
  layer('bone', limb(...pts), { color: '#4d3a34', puff: 7, fold: pts.slice(0, -1).flatMap(([x1, y1, r1], i) => [0.15, 0.5, 0.85].map((q) => {
    const [x2, y2, r2] = pts[i + 1];
    const x = x1 + (x2 - x1) * q, y = y1 + (y2 - y1) * q, r = r1 + (r2 - r1) * q, a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    return line(`M${x + Math.cos(a) * r} ${y + Math.sin(a) * r}L${x - Math.cos(a) * r} ${y - Math.sin(a) * r}`, 2.6);
  })).join('') });

// ===== PLACES =====
const moon = (x: number, y: number, r: number, color = '#c9f5e6'): string => c(x, y, r, `fill="${color}"`) + c(x - r * 0.3, y - r * 0.2, r * 0.16, 'fill="#000" opacity=".16"') + c(x + r * 0.32, y + r * 0.24, r * 0.24, 'fill="#000" opacity=".13"');
const tree = (x: number, flip: number, color: string): string =>
  g(p('M-14 480C-4 380 -12 300 4 210L-26 150L-20 146L6 184L2 96L9 96L16 178L46 124L52 127L22 212C16 262 20 300 24 330L70 270L76 274L28 362C24 410 30 450 40 480Z', `fill="${color}"`), `translate(${x} 0) scale(${flip} 1)`);
const graves = (color: string, y = 430): string =>
  p(`M0 ${y + 20}C120 ${y - 14} 300 ${y - 10} 432 ${y + 24}L432 576L0 576Z`, `fill="${color}"`) +
  [[40, 1, -6], [112, 0.7, 4], [330, 0.75, -5], [396, 1.05, 7]].map(([x, s, a], i) => g(p(i % 2 ? 'M-6 10L-6 -40L-24 -40L-24 -52L-6 -52L-6 -78L6 -78L6 -52L24 -52L24 -40L6 -40L6 10Z' : 'M-24 10L-24 -48C-24 -76 24 -76 24 -48L24 10Z', `fill="${color}"`), `translate(${x} ${y}) rotate(${a}) scale(${s})`)).join('');
const cemetery = (color = '#062422'): string => tree(24, 1, color) + tree(410, -1, color) + graves(color);
const crags = (color = '#2a0708'): string =>
  p('M0 576L0 250L34 180L52 270L86 230L104 350L150 420L216 440L286 416L330 340L350 220L384 280L404 170L432 240L432 576Z', `fill="${color}"`);
const teethDown = (x1: number, x2: number, y: number, n: number, h: number, sag: number): string =>
  Array.from({ length: n }, (_, i) => {
    const a = (i + 0.5) / n, w = (x2 - x1) / n, x = x1 + (x2 - x1) * a, q = y + sag * Math.sin(a * Math.PI), k = h * (i % 2 ? 0.72 : 1);
    return p(`M${x - w * 0.5} ${q - Math.sign(h) * 5}L${x + w * 0.5} ${q - Math.sign(h) * 5}L${x + (a - 0.5) * -8} ${q + k}Z`);
  }).join('');
/** A rune ring lying on the ground. */
const ring = (x: number, y: number, r: number, flat: number, color: string): string => {
  const pts = Array.from({ length: 7 }, (_, i) => `${(Math.cos((i * 6 * Math.PI) / 7 - 1.57) * r * 0.84).toFixed(1)} ${(Math.sin((i * 6 * Math.PI) / 7 - 1.57) * r * 0.84).toFixed(1)}`);
  return g(c(0, 0, r, `fill="none" stroke="${color}" stroke-width="6"`) + c(0, 0, r * 0.84, `fill="none" stroke="${color}" stroke-width="3"`) + line(`M${pts.join('L')}Z`, 3, color), `translate(${x} ${y}) scale(1 ${flat})`);
};
/** A soul on the wind: a hollow-eyed shred of light with a long tail. */
const wisp = (x: number, y: number, s: number, color: string, turn = 0): string =>
  g(p('M-2 -34C16 -36 26 -16 18 2C12 18 26 34 8 58C14 78 -4 92 4 124C-16 98 -8 80 -14 60C-30 40 -10 24 -20 4C-26 -14 -18 -32 -2 -34Z', `fill="${color}" opacity=".62"`) + p('M-14 -14L-3 -9L-7 0L-14 -4ZM14 -14L4 -9L8 0L14 -4Z', 'fill="#021416"') + p('M-4 8C-3 4 5 4 6 8L4 30L-1 30Z', 'fill="#021416"'), at(x, y, s, turn));

export const ART: Record<string, () => Scene> = {
  // ===== REQUIEM =====
  'vera-bone-rat': () => ({
    pal: MOSS,
    light: [290, 110],
    far: graves('#0b2212', 450) + tree(400, -1, '#0b2212'),
    behind: moon(286, 176, 112, '#dff5c4'),
    layers: [
      layer('flesh', limb([318, 330, 13], [376, 336, 9], [402, 280, 7], [380, 214, 5], [398, 160, 2]), { color: '#8b6a68', puff: 7, fold: [[340, 336], [362, 336], [386, 318], [398, 290], [392, 258], [384, 232]].map(([x, y]) => line(`M${x - 8} ${y - 6}L${x + 8} ${y + 6}`, 2.5)).join('') }),
      layer('bone', skull(120, 468, 0.9, -14)[1].svg + bones(8, [40, 520], [190, 486]) + bones(9, [180, 520], [330, 470]) + bones(8, [250, 540], [400, 506]) + skull(330, 500, 0.8, 18)[1].svg, { color: '#a89c7c', puff: 10 }),
      layer('fur', p('M138 270L150 214L186 170L212 178L232 148L262 168L290 164L316 206L344 232L348 300L370 356L342 412L280 420L276 384L206 390L160 372Z'), { color: '#6a5a4c', puff: 30, fold: crease(290, 190, 330, 300, -14, 12) + crease(320, 260, 300, 380, -12, 12) }),
      layer('shadow', p('M176 236L222 204L286 214L306 268L292 330L232 352L186 324Z'), { puff: 16 }),
      layer('bone', [0, 1, 2, 3, 4].map((i) => line(`M${188 + i * 23} ${212 - Math.sin(i * 0.8) * 10}C${212 + i * 24} ${250} ${206 + i * 22} ${312} ${184 + i * 21} ${338 - i * 5}`, 9, '#fff')).join('') + line('M166 226C214 186 270 188 316 222', 13, '#fff'), { puff: 5 }),
      layer('fur', p('M318 330L356 352L352 420L374 446L296 448L304 420L282 380Z'), { color: '#77665a', puff: 14 }),
      layer('flesh', limb([176, 340, 15], [142, 392, 9], [120, 414, 7]) + limb([210, 352, 14], [196, 408, 9], [176, 432, 7]), { color: '#8b6a68', puff: 8 }),
      layer('flesh', p('M176 190L190 118L236 142L228 204Z') + p('M128 196L116 134L160 142L176 190Z'), { color: '#9b6f6c', puff: 12, fold: crease(200, 140, 206, 190, 0, 14) + crease(128, 150, 148, 186, 0, 10) }),
      layer('bone', p('M224 226L212 184L168 178L132 200L84 244L46 282L50 302L88 312L140 316L190 300Z'), { puff: 17, fold: crease(150, 206, 70, 284, 8, 6) + crease(202, 206, 180, 288, -8, 9) + crease(112, 232, 182, 208, 5, 9) }),
      layer('bone', p('M60 312L142 322L188 306L168 344L110 352L74 334Z') + p('M50 298L60 340L70 302ZM76 304L84 336L94 308Z'), { color: '#e2d6b0', puff: 6, fold: [104, 118, 132, 146].map((x) => line(`M${x} 312L${x} 326`, 3)).join('') }),
      layer('shadow', p('M118 238L140 226L174 222L166 246L142 254L124 252Z') + p('M52 282L66 272L68 286Z'), { puff: 5 }),
    ],
    front: p('M132 242L166 230L158 244L142 249Z', 'fill="#e2ff7a"') + line('M58 296L16 282M58 302L14 306M62 310L24 334', 1.6, '#dff5c4'),
    mist: 0.5,
  }),
  'vera-walking-bones': () => ({
    pal: TEAL,
    light: [120, 130],
    far: cemetery(),
    behind: moon(140, 176, 104),
    layers: [
      layer('cloth', p('M196 210L280 186L352 236L404 340L380 356L418 452L372 436L382 540L330 480L300 580L262 470L214 420Z'), { color: '#3f5654', puff: 22, fold: crease(290, 220, 380, 430, -20, 14) + crease(262, 240, 330, 470, -16, 14) + crease(240, 260, 290, 500, -10, 12) }),
      layer('bone', bones(10, [274, 412], [330, 484], [316, 590]), { puff: 7 }),
      layer('bone', bones(9, [308, 236], [352, 318], [338, 336]), { puff: 6 }),
      layer('shadow', p('M186 232L292 214L308 320L262 376L206 344Z'), { puff: 14 }),
      layer('bone', line('M230 208C250 270 254 340 262 412', 15, '#fff') + [0, 1, 2, 3, 4].map((i) => line(`M${234 + i * 4} ${234 + i * 25}C${190 + i * 6} ${228 + i * 25} ${172 + i * 8} ${254 + i * 25} ${204 + i * 8} ${278 + i * 23}M${240 + i * 4} ${234 + i * 25}C${290 + i * 2} ${222 + i * 25} ${318 - i * 4} ${248 + i * 22} ${290 - i * 3} ${272 + i * 20}`, 8, '#fff')).join(''), { puff: 5 }),
      layer('bone', p('M222 396L262 388L308 396L302 432L268 446L228 434Z'), { puff: 9 }),
      layer('bone', bones(11, [240, 428], [168, 480], [178, 590]), { puff: 7 }),
      layer('bone', bones(9, [340, 330], [236, 370], [150, 348]) + boneHand(146, 346, 1.1, -96, -1), { puff: 6 }),
      layer('bone', bones(10, [206, 240], [140, 286], [84, 252]), { puff: 7 }),
      layer('bone', boneHand(80, 250, 1.2, -58), { puff: 6, color: '#dccfaa' }),
      ...skull(208, 160, 1.12, -16, -0.7, BONE, 9),
      layer('steel', p('M160 128L176 98L222 84L262 106L270 142L214 128Z'), { color: '#5d6b63', puff: 7, fold: crease(222, 86, 214, 128, 4, 6) + line('M184 104L196 120L190 128', 2.5) }),
    ],
    front: sockets(208, 160, 1.12, '#8ffff0', -0.7, -16),
  }),
  'vera-soul-thrall': () => ({
    pal: DEEP,
    light: [216, 96],
    far: p('M0 0L70 0L88 576L0 576Z M432 0L362 0L344 576L432 576Z M70 0C120 90 312 90 362 0Z', 'fill="#06202c"'),
    behind: wisp(216, 118, 1.3, '#a6f2f5') + wisp(130, 150, 0.8, '#6fdbe6', -18) + wisp(306, 146, 0.8, '#6fdbe6', 18) + line('M216 190C206 230 226 250 216 290', 5, '#8fe9ee'),
    layers: [
      layer('steel', [0, 1, 2, 3, 4, 5].map((i) => g(e(0, 0, 14, 8, 'fill="none" stroke="#fff" stroke-width="6"'), at(84 - i * 15, 122 - i * 25, 1, 60)) + g(e(0, 0, 14, 8, 'fill="none" stroke="#fff" stroke-width="6"'), at(348 + i * 15, 122 - i * 25, 1, -60))).join(''), { color: '#6d8590', puff: 3 }),
      layer('skin', limb([168, 318, 20], [118, 234, 15], [94, 154, 11]) + limb([264, 318, 20], [314, 234, 15], [338, 154, 11]) + fist(90, 134, 1.2, -14) + fist(342, 134, 1.2, 14), { color: '#6f8d92', puff: 10, fold: crease(150, 290, 116, 226, 5, 7) + crease(282, 290, 316, 226, -5, 7) + line('M108 206L128 198M104 192L124 184M304 198L324 206M308 184L328 192', 3) }),
      layer('steel', p('M76 148L112 142L116 166L80 172Z') + p('M356 148L320 142L316 166L352 172Z'), { puff: 5, fold: line('M84 158L112 154M348 158L320 154', 2) }),
      layer('cloth', p('M150 306L216 270L282 306L312 372L330 470L380 590L52 590L102 470L120 372Z'), { color: '#2f4954', puff: 30, fold: crease(168, 340, 110, 590, 14, 16) + crease(196, 380, 170, 590, 8, 14) + crease(236, 380, 262, 590, -8, 14) + crease(264, 340, 322, 590, -14, 16) }),
      layer('leather', p('M120 396L312 396L318 420L114 420Z') + p('M196 420L236 420L228 520L216 540L204 520Z'), { puff: 6, fold: line('M150 408L286 408', 2) }),
      layer('cloth', p('M140 318L166 262L216 236L266 262L292 318L262 344L216 364L170 344Z'), { color: '#3f626c', puff: 15, fold: crease(160, 286, 186, 346, -8, 10) + crease(272, 286, 246, 346, 8, 10) + crease(204, 250, 200, 350, 6, 8) }),
      layer('cloth', p('M216 196L176 216L154 262L160 312L186 348L216 366L246 348L272 312L278 262L256 216Z'), { color: '#365460', puff: 20, fold: crease(212, 204, 172, 290, -12, 10) + crease(220, 204, 260, 290, 12, 10) }),
      layer('shadow', p('M178 294L216 274L254 294L250 330L216 360L182 330Z'), { puff: 16 }),
      layer('steel', p('M176 352L216 372L256 352L258 368L216 392L174 368Z'), { puff: 5 }),
    ],
    front: eyes(216, 322, '#b6fbff', 14, 0.85, -14),
    mist: 0.8,
  }),
  'vera-gravedigger': () => ({
    pal: TEAL,
    light: [96, 250],
    far: cemetery(),
    behind: moon(320, 140, 66, '#9fdccb'),
    layers: [
      layer('leather', p('M196 236L292 232L352 300L372 430L398 590L108 590L148 450L156 320Z'), { color: '#4b4436', puff: 28, fold: crease(230, 300, 206, 590, 12, 16) + crease(280, 300, 320, 590, -12, 16) + crease(180, 380, 146, 590, 8, 12) + crease(330, 340, 364, 590, -8, 12) }),
      layer('leather', limb([204, 280, 26], [142, 318, 19], [104, 258, 14]), { color: '#5a513f', puff: 13, fold: crease(200, 300, 150, 324, 4, 9) + crease(150, 310, 116, 270, -4, 8) }),
      layer('wood', limb([370, 128, 6], [212, 520, 7]), { puff: 5 }),
      layer('steel', p('M176 494L250 522L238 560L204 600L160 590L156 546Z'), { color: '#7c8a86', puff: 7, fold: crease(208, 512, 190, 580, 2, 7) }),
      layer('wood', p('M348 112L398 130L392 146L342 128Z'), { puff: 5 }),
      layer('leather', limb([318, 280, 27], [362, 360, 20], [288, 384, 15]) , { color: '#5a513f', puff: 13, fold: crease(326, 290, 360, 354, -6, 10) + crease(350, 372, 296, 390, 4, 8) }),
      layer('skin', fist(272, 374, 1.35, -66) + fist(100, 244, 1.2, 0), { color: '#6e7f72', puff: 7 }),
      layer('cloth', p('M182 232L200 200L262 196L300 222L316 262L268 290L212 286L190 330L172 270Z'), { color: '#7a3c34', puff: 13, fold: crease(198, 224, 296, 240, 10, 9) + crease(196, 250, 290, 266, 10, 9) }),
      layer('shadow', p('M194 156L284 150L280 204L240 226L200 208Z'), { puff: 14 }),
      layer('leather', p('M118 178L180 142L200 78L238 58L292 84L296 138L362 146L300 172L206 184Z'), { color: '#3a3830', puff: 15, fold: crease(196, 138, 296, 134, 9, 12) + crease(236, 64, 250, 126, 6, 7) }),
      layer('steel', p('M84 262L120 262L130 278L126 336L78 336L74 278Z M88 282L88 326L116 326L116 282Z', 'fill-rule="evenodd"') + line('M88 262C88 242 116 242 116 262', 4, '#fff'), { color: '#4d5a55', puff: 4 }),
    ],
    front: p('M88 282L116 282L116 326L88 326Z', 'fill="#5af2d2" opacity=".55"') + flame(102, 324, 0.26, '#8ffbe2', '#ffffff') + eyes(236, 188, '#8ffbe2', 15, 0.85, 12),
  }),
  'vera-risen-knight': () => ({
    pal: DEEP,
    light: [312, 110],
    far: cemetery('#06222c'),
    behind: moon(306, 170, 108, '#cdeef2'),
    layers: [
      layer('cloth', p('M230 214L170 226L96 268L20 260L56 306L8 342L70 360L30 420L104 416L82 470L200 440L262 330Z'), { color: '#4a2f38', puff: 20, fold: crease(200, 250, 40, 290, 14, 14) + crease(200, 290, 40, 350, 14, 14) + crease(196, 330, 60, 420, 12, 14) }),
      layer('steel', p('M176 430L252 414L270 480L236 520L250 590L150 590L158 500Z'), { color: '#5c6f78', puff: 13, fold: crease(172, 486, 262, 476, 8, 8) + crease(166, 520, 240, 520, 8, 8) }),
      layer('steel', p('M160 498L200 476L244 498L232 536L198 552L166 534Z') + p('M200 470L188 440L212 446Z'), { color: '#8296a4', puff: 10, fold: crease(200, 480, 200, 546, 0, 7) }),
      layer('steel', p('M250 404L330 404L380 444L384 484L350 506L280 480Z') + p('M342 486L386 474L394 590L326 590Z'), { color: '#6b7f88', puff: 12, fold: crease(280, 430, 366, 456, 6, 7) + crease(344, 500, 386, 490, 4, 6) + crease(340, 540, 392, 534, 5, 7) }),
      layer('steel', p('M184 238L250 218L308 240L320 320L296 412L216 420L180 340Z'), { color: '#75899a', puff: 17, fold: crease(252, 230, 248, 410, 6, 8) + crease(196, 330, 306, 330, 12, 8) + crease(204, 368, 300, 368, 10, 7), shine: line('M214 262L206 300', 3) }),
      layer('steel', p('M182 400L238 412L232 470L186 462L168 430Z') + p('M244 412L300 402L322 436L296 470L250 468Z'), { color: '#8296a4', puff: 9, fold: crease(178, 432, 234, 442, 5, 6) + crease(248, 442, 312, 432, 5, 6) }),
      layer('shadow', p('M268 268L300 262L306 306L284 322L262 304Z') , { puff: 6 }),
      layer('bone', line('M268 278C282 272 294 274 302 282M268 294C282 288 294 290 302 298', 5, '#fff'), { puff: 3 }),
      layer('steel', p('M322 84L342 84L350 392L332 420L314 392Z'), { color: '#a9bccb', puff: 7, fold: crease(332, 100, 332, 380, 0, 7) + p('M314 210L324 216L314 226ZM350 280L338 286L350 296Z') }),
      layer('gold', p('M276 408L388 408L394 424L270 424Z') + p('M324 424L340 424L338 474L326 474Z') + c(332, 482, 11), { color: '#7d6a3a', puff: 5 }),
      layer('steel', limb([294, 268, 24], [352, 330, 19], [340, 400, 15]) + limb([204, 270, 25], [222, 356, 20], [312, 408, 15]), { color: '#6b7f88', puff: 11, fold: crease(300, 290, 350, 324, 4, 8) + crease(196, 300, 218, 350, 4, 8) + crease(236, 372, 300, 406, -4, 7) }),
      layer('steel', p('M156 268L172 214L220 206L250 236L226 282L182 292Z') + p('M280 232L316 212L350 240L344 284L306 276Z') + p('M164 222L132 176L190 210Z'), { color: '#8ea2b2', puff: 10, fold: crease(170, 262, 236, 252, 7, 7) + crease(290, 262, 340, 264, 7, 6) }),
      ...skull(250, 166, 0.92, 8, 0.6),
      layer('steel', p('M202 176L196 122L222 88L262 76L296 104L304 160L294 200L282 160L262 142L226 148L216 196Z'), { color: '#7d92a2', puff: 10, fold: crease(262, 78, 256, 142, 4, 6) + line('M288 100L276 122L286 138', 3) }),
      layer('cloth', p('M260 80L240 34L190 22L140 46L112 96L150 80L176 100L200 78L226 96Z'), { color: '#7a3440', puff: 11, fold: crease(250, 70, 140, 66, -14, 9) }),
    ],
    front: sockets(250, 166, 0.92, '#a6fbff', 0.6, 8) + line('M332 130L332 340', 2, '#9ff3ff'),
    mist: 0.9,
  }),
  'vera-maggot-king': () => {
    const seg = (x: number, y: number, rx: number, ry: number, a: number, i: number): Layer =>
      layer('flesh', g(p(`M${-rx} 0C${-rx} ${-ry * 1.1} ${rx} ${-ry * 1.1} ${rx} 0C${rx * 1.04} ${ry} ${-rx * 1.04} ${ry} ${-rx} 0Z`), at(x, y, 1, a)), { color: i % 2 ? '#b9b78a' : '#a7a87c', puff: 22, fold: g(crease(-rx * 0.9, ry * 0.3, rx * 0.9, ry * 0.3, 14, 9) + crease(-rx * 0.5, -ry * 0.5, -rx * 0.2, ry * 0.2, 5, 6), at(x, y, 1, a)) });
    return {
      pal: MOSS,
      light: [130, 90],
      far: graves('#0b2212', 440) + tree(20, 1, '#0b2212'),
      behind: moon(150, 150, 96, '#e2f5bd'),
      layers: [
        seg(346, 520, 96, 70, -30, 1), seg(280, 540, 112, 78, -8, 0), seg(190, 512, 108, 74, 16, 1), seg(160, 448, 100, 66, 34, 0), seg(196, 384, 96, 60, 20, 1), seg(236, 326, 92, 58, 6, 0), seg(248, 270, 86, 56, -8, 1),
        layer('bone', limb([170, 330, 9], [110, 318, 7], [74, 270, 3]) + limb([178, 372, 9], [112, 376, 7], [66, 338, 3]) + limb([318, 330, 9], [368, 344, 7], [404, 302, 3]) + limb([310, 376, 9], [362, 396, 7], [408, 366, 3]), { color: '#6e5a38', puff: 5 }),
        layer('cloth', p('M150 300L182 262L330 256L352 300L396 420L340 392L330 340L240 320L170 340L132 400L98 388Z'), { color: '#5c2440', puff: 13, fold: crease(180, 290, 130, 380, 8, 11) + crease(320, 290, 366, 396, -8, 11) + crease(200, 296, 310, 292, 10, 9) }),
        layer('flesh', p('M152 206C150 150 196 124 240 126C292 128 326 164 318 214C312 262 272 286 232 284C186 282 154 252 152 206Z'), { color: '#c3bf92', puff: 26, fold: crease(172, 170, 300, 168, -12, 7) }),
        layer('shadow', c(228, 222, 38), { color: '#2a0d14', puff: 14 }),
        layer('bone', Array.from({ length: 11 }, (_, i) => g(p('M-8 -41L8 -41L0 -15Z'), `translate(228 222) rotate(${i * 32.7})`)).join(''), { color: '#e6dab4', puff: 3 }),
        layer('bone', p('M160 160L138 82L176 118L194 50L222 108L250 34L268 110L306 58L302 122L344 96L314 166C270 138 204 136 160 160Z'), { color: '#d8c89c', puff: 9, fold: crease(172, 150, 306, 152, -13, 8) + crease(194, 70, 200, 130, 2, 5) + crease(250, 56, 246, 126, 0, 5) + crease(304, 76, 288, 132, -2, 5) }),
      ],
      front: [[176, 188, 5], [190, 172, 6.5], [270, 170, 6.5], [288, 186, 5], [282, 204, 3.6]].map(([x, y, r]) => c(x, y, r, 'fill="#e4ff7a"')).join('') + c(222, 142, 6, 'fill="#b6ff6a"'),
      mist: 0.5,
    };
  },
  'vera-open-grave': () => ({
    pal: TEAL,
    light: [216, 330],
    far: tree(30, 1, '#062422') + tree(404, -1, '#062422') + p('M0 330C120 306 310 306 432 334L432 576L0 576Z', 'fill="#07302c"'),
    near: g(p('M-22 10L-22 -46C-22 -72 22 -72 22 -46L22 10Z', 'fill="#0a3a35"'), 'translate(60 340) rotate(-8)') + g(p('M-5 10L-5 -34L-20 -34L-20 -44L-5 -44L-5 -66L5 -66L5 -44L20 -44L20 -34L5 -34L5 10Z', 'fill="#0a3a35"'), 'translate(376 344) rotate(8)'),
    behind: p('M120 380L40 -20L190 -20L176 380ZM250 380L246 -20L400 -20L320 380Z', 'fill="#3fe0c5" opacity=".16"') + wisp(112, 96, 0.95, '#a6ffe9', -14) + wisp(330, 100, 0.95, '#a6ffe9', 16),
    layers: [
      layer('stone', p('M136 340L132 206C136 146 178 122 220 124C266 126 298 156 300 208L306 338Z'), { color: '#6f7f7a', puff: 15, fold: crease(150, 210, 290, 206, -40, 9) + line('M262 142L246 176L262 200L250 226', 4) }),
      layer('stone', p('M208 184L228 184L228 212L254 212L254 230L228 230L230 294L208 294L208 230L182 230L182 212L208 212Z'), { color: '#8fa29b', puff: 5 }),
      layer('stone', p('M0 460L96 356L336 354L432 452L432 590L0 590Z'), { color: '#3d3a2e', puff: 18, fold: crease(20, 480, 100, 380, 4, 9) + crease(412, 474, 340, 376, -4, 9) }),
      layer('shadow', p('M116 376L318 374L382 520L50 522Z'), { color: '#05302b', puff: 18 }),
      layer('wood', p('M330 372L356 360L432 500L402 520Z') + p('M318 392L366 368L372 380L324 404Z'), { puff: 6 }),
      layer('bone', bones(11, [168, 520], [162, 420]) + boneHand(162, 416, 1.5, -6), { puff: 7, color: '#d6cba8' }),
      layer('bone', bones(9, [292, 470], [286, 430]) + boneHand(286, 426, 1.05, 14, -1), { puff: 6 }),
      layer('stone', p('M0 500L70 470L110 520L180 506L236 532L320 512L372 474L432 494L432 590L0 590Z'), { color: '#4a4436', puff: 13 }),
    ],
    front: e(222, 470, 90, 10, 'fill="#6affdf" opacity=".5"'),
    mist: 0.4,
    embers: 0.9,
  }),
  'vera-revive-ritual': () => ({
    pal: TEAL,
    light: [216, 70],
    far: p('M0 0L60 0L74 420L0 460Z M432 0L372 0L358 420L432 460Z M60 0C100 120 332 120 372 0Z', 'fill="#062622"') + p('M0 430L432 430L432 576L0 576Z', 'fill="#062a26"'),
    behind: p('M96 460L150 0L282 0L336 460Z', 'fill="#7affe6" opacity=".3"') + ring(216, 456, 184, 0.3, '#5af2d2'),
    layers: [
      layer('wood', g(p('M-44 -196L44 -196L78 -110L46 172L-46 172L-78 -110Z'), at(316, 292, 0.94, 17)), { color: '#5a4430', puff: 9, fold: g(line('M-34 -182L34 -182L64 -108L36 158L-36 158L-64 -108Z', 4) + line('M0 -150L0 40M-30 -92L30 -92', 9), at(316, 292, 0.94, 17)) }),
      layer('wood', p('M160 74L256 74L298 172L262 452L154 452L118 172Z'), { color: '#6b5038', puff: 9 }),
      layer('shadow', p('M170 90L246 90L282 172L250 438L166 438L134 172Z'), { color: '#06332e', puff: 14 }),
      layer('cloth', p('M178 214L150 246L158 330L176 440L240 440L258 330L266 246L238 214Z'), { color: '#b9bfa4', puff: 20, fold: crease(160, 330, 256, 316, 8, 8) + crease(162, 352, 254, 344, 8, 8) + crease(168, 378, 250, 366, 8, 8) + crease(170, 402, 246, 394, 8, 8) + crease(176, 426, 242, 416, 6, 8) }),
      layer('cloth', limb([158, 246, 15], [170, 300, 12], [226, 264, 9]), { color: '#a7ae93', puff: 8, fold: crease(152, 262, 172, 256, 2, 5) + crease(156, 282, 178, 276, 2, 5) + crease(186, 298, 180, 282, 2, 5) + crease(206, 286, 198, 272, 2, 5) }),
      layer('cloth', limb([258, 246, 15], [246, 300, 12], [190, 264, 9]), { color: '#c4caae', puff: 8, fold: crease(264, 262, 244, 256, -2, 5) + crease(260, 282, 238, 276, -2, 5) + crease(230, 298, 236, 282, -2, 5) + crease(210, 286, 218, 272, -2, 5) }),
      layer('bone', boneHand(232, 262, 0.52, 42) + boneHand(184, 262, 0.52, -42, -1), { puff: 4 }),
      ...skull(208, 158, 0.98, 0, 0, '#cfc5a2', 6),
      layer('cloth', p('M162 150C162 100 184 98 208 98C232 98 254 100 254 150L236 138L180 144Z') + p('M170 192L246 206L240 220L176 210Z'), { color: '#b9bfa4', puff: 9, fold: crease(168, 134, 248, 118, -6, 6) + crease(178, 112, 236, 106, -4, 5) }),
      ...[[52, 470, 1], [380, 470, 1], [110, 410, 0.7], [322, 410, 0.7]].map(([x, y, s]) => layer('paper', g(p('M-15 0L-13 -62L-6 -70L10 -66L14 0Z') + p('M-15 -40L-22 -6L-10 -14ZM12 -50L20 -12L8 -18Z') + e(0, 2, 26, 8), at(x, y, s)), { color: '#cfc7a4', puff: 8 })),
      layer('stone', p('M0 520L60 500L140 528L216 516L300 530L380 502L432 518L432 590L0 590Z'), { color: '#2f4642', puff: 12 }),
    ],
    front: [[50, 402, 0.34], [378, 402, 0.34], [109, 362, 0.24], [321, 362, 0.24]].map(([x, y, s]) => flame(x, y, s, '#5af2d2', '#f0fffb')).join('') + sockets(208, 158, 1.15, '#a6ffef'),
    mist: 0.4,
    embers: 1,
  }),

  // ===== HAVOC =====
  'vera-sacrifice-fiend': () => {
    const hand = claw(116, 420, 0.8, -150);
    return {
      pal: BRUISE,
      light: [300, 96],
      far: crags('#2a0716'),
      behind: ring(280, 176, 128, 1, '#ff4a5e'),
      layers: [
        layer('flesh', limb([258, 420, 36], [330, 476, 26], [300, 590, 18]) + limb([190, 420, 36], [110, 500, 25], [146, 590, 18]), { color: '#5c1f2c', puff: 16 }),
        layer('flesh', p('M150 262L204 224L286 226L330 266L300 348L286 426L236 450L170 430L160 350Z'), { color: '#7a2a34', puff: 26, fold: crease(232, 256, 226, 420, 6, 10) + crease(168, 296, 220, 320, 10, 10) + crease(300, 296, 238, 322, -10, 10) + crease(186, 366, 270, 366, 8, 8) }),
        layer('cloth', p('M160 414L296 410L322 470L286 462L276 560L236 480L206 566L190 470L146 484Z'), { color: '#3a1420', puff: 12, fold: crease(200, 430, 206, 540, 4, 9) + crease(262, 430, 272, 540, -4, 9) }),
        layer('flesh', limb([170, 268, 30], [102, 330, 21], [112, 404, 14]) + hand.flesh, { color: '#6a2430', puff: 13, fold: crease(160, 290, 106, 330, -5, 9) }),
        layer('bone', hand.nails, { color: '#2e2024', puff: 3 }),
        layer('flesh', limb([312, 268, 30], [372, 202, 21], [344, 116, 14]), { color: '#7a2a34', puff: 13, fold: crease(326, 262, 370, 206, 5, 9) + crease(366, 190, 346, 130, 4, 7) }),
        layer('steel', p('M340 82L336 58L268 22L190 26L120 62L196 52L262 62L318 96Z'), { color: '#b0a0a4', puff: 6, fold: crease(150, 54, 320, 76, -13, 6) }),
        layer('gold', p('M318 74L346 50L354 60L328 88Z') + limb([334, 78, 8], [350, 128, 7]), { puff: 4 }),
        layer('flesh', fist(344, 104, 1.45, 16), { color: '#7a2a34', puff: 7 }),
        horn([196, 146, 15], [146, 124, 13], [112, 158, 10], [120, 204, 6], [146, 214, 2]),
        horn([256, 142, 15], [298, 108, 12], [286, 56, 8], [254, 44, 2]),
        layer('bone', p('M184 142L216 120L256 128L272 160L258 196L240 232L226 282L204 292L186 278L190 232L178 188Z'), { puff: 14, fold: crease(222, 132, 208, 280, 4, 7) + crease(190, 200, 196, 262, 4, 5) + line('M200 278L202 290M212 276L212 290', 2.5) }),
        layer('shadow', p('M186 172L212 178L208 200L190 196Z') + p('M234 178L262 172L252 200L236 200Z') + p('M198 256L206 246L207 264ZM214 246L222 254L214 264Z'), { puff: 4 }),
      ],
      front: c(200, 188, 4.6, 'fill="#ffb0a0"') + c(247, 188, 4.6, 'fill="#ffb0a0"') + flame(230, 352, 0.42, '#ff4a4a', '#ffe6c2'),
    };
  },
  'vera-hungry-fiend': () => {
    const l = claw(76, 400, 1.35, 8, -1);
    const r = claw(356, 400, 1.35, -8);
    return {
      pal: BLOOD,
      light: [216, 60],
      far: crags(),
      layers: [
        layer('flesh', p('M60 590L22 470L30 350L84 270L120 190L312 190L350 270L402 350L410 470L372 590Z'), { color: '#5a1714', puff: 34, fold: crease(70, 330, 60, 480, -8, 14) + crease(362, 330, 372, 480, 8, 14) }),
        layer('bone', [[84, 268, -40], [58, 318, -58], [348, 268, 40], [374, 318, 58], [112, 214, -26], [320, 214, 26]].map(([x, y, a]) => g(p('M-15 8L0 -58L15 8Z'), at(x, y, 1, a))).join(''), { color: '#3b2622', puff: 6 }),
        horn([128, 160, 21], [82, 124, 17], [72, 66, 10], [102, 22, 3]),
        horn([304, 160, 21], [350, 124, 17], [360, 66, 10], [330, 22, 3]),
        layer('flesh', p('M108 236L112 158L150 108L188 124L216 100L244 124L282 108L320 158L324 236L340 330L302 424L216 456L130 424L92 330Z'), { color: '#8a2a20', puff: 26, fold: crease(150, 130, 196, 176, 8, 11) + crease(282, 130, 236, 176, -8, 11) + crease(110, 230, 120, 330, 10, 11) + crease(322, 230, 312, 330, -10, 11) + crease(216, 110, 216, 170, 0, 9) }),
        layer('shadow', p('M124 214L170 226L216 214L262 226L308 214L322 316L286 402L216 428L146 402L110 316Z'), { color: '#2b0505', puff: 20 }),
        layer('flesh', p('M172 414L166 356L196 322L222 338L244 318L270 360L262 414L216 428Z'), { color: '#b04038', puff: 15, fold: crease(218, 336, 216, 420, 4, 9) }),
        layer('bone', teethDown(122, 310, 220, 7, 74, 6) + teethDown(130, 302, 384, 7, -66, 38), { color: '#e0cda4', puff: 6 }),
        layer('flesh', l.flesh + r.flesh, { color: '#7a231c', puff: 11 }),
        layer('bone', l.nails + r.nails, { color: '#33211e', puff: 4 }),
      ],
      front: eyes(216, 180, '#ffd66a', 54, 1.7, 24) + eyes(216, 152, '#ff9a4a', 30, 0.8, 20) + e(216, 330, 40, 26, 'fill="#ff4a1e" opacity=".5"'),
      mist: 0.5,
    };
  },
  'vera-corpse-giant': () => ({
    pal: EMBER,
    light: [330, 120],
    far: p('M0 576L0 470L40 452L40 410L66 410L66 450L130 462L130 430L150 430L150 466L280 470L300 440L320 468L372 452L372 400L396 400L396 456L432 462L432 576Z', 'fill="#2c0c04"'),
    behind: c(318, 170, 98, 'fill="#ffc27a"'),
    layers: [
      layer('flesh', p('M132 420L300 420L322 590L232 590L218 500L196 590L96 590Z'), { color: '#5a4a34', puff: 24 }),
      layer('flesh', p('M88 236L150 178L262 170L342 214L364 300L324 380L312 452L122 456L104 370L70 306Z'), { color: '#8b7a56', puff: 34, fold: crease(216, 230, 216, 440, 6, 12) + crease(110, 288, 206, 316, 16, 14) + crease(338, 280, 226, 316, -16, 14) + crease(140, 390, 300, 390, 14, 11) + line('M126 250L176 366M130 276L148 266M140 300L158 290M150 324L168 314M162 348L178 338', 4) }),
      layer('leather', p('M112 420L318 416L324 446L108 450Z') , { puff: 7 }),
      layer('steel', p('M194 412L238 410L242 456L190 458Z'), { puff: 6, fold: line('M204 424L230 424L230 446L204 446Z', 3) }),
      layer('flesh', limb([330, 262, 48], [382, 380, 34], [350, 480, 30]) + fist(346, 498, 2.7, 12), { color: '#7d6c4a', puff: 22, fold: crease(330, 290, 374, 380, -10, 14) + crease(388, 400, 360, 470, 4, 10) + line('M344 300L372 292M350 322L378 312', 4) }),
      layer('stone', p('M44 40L128 22L150 112L142 150L60 168L34 126Z'), { color: '#7d7f86', puff: 13, fold: line('M76 58L84 118M58 86L108 76', 8) + line('M120 26L108 56L124 82', 3) }),
      layer('flesh', limb([110, 264, 48], [46, 212, 36], [96, 146, 27]) + fist(98, 134, 2.5, 6), { color: '#97855e', puff: 22, fold: crease(120, 290, 56, 230, -10, 14) + crease(44, 190, 84, 146, -5, 10) }),
      layer('flesh', p('M184 172L190 112L216 90L252 92L272 118L270 176L228 196Z'), { color: '#8b7a56', puff: 14 }),
      layer('steel', p('M182 128L194 98L230 82L264 98L276 130L268 186L246 206L212 206L190 184Z'), { color: '#6a5f58', puff: 11, fold: crease(230, 86, 228, 200, 4, 7) + crease(188, 128, 272, 128, 5, 8) + [210, 222, 236, 248].map((x) => line(`M${x} 176L${x} 196`, 4)).join('') }),
      layer('shadow', p('M194 142L222 146L218 160L198 156Z') + p('M264 142L236 146L240 160L260 156Z'), { puff: 3 }),
      layer('steel', p('M150 184L208 206L258 206L322 192L318 216L260 232L206 230L150 208Z'), { color: '#5a5350', puff: 7 }),
    ],
    front: c(208, 151, 4.4, 'fill="#ffc46a"') + c(250, 151, 4.4, 'fill="#ffc46a"'),
    mist: 0.8,
  }),
  'vera-calamity-fiend': () => {
    const wing = (s: number): Layer[] => {
      const t = s > 0 ? 'translate(0 0)' : 'translate(432 0) scale(-1 1)';
      return [
        layer('leather', g(p('M176 250L112 120L30 60L-8 90L-20 420L22 356L46 440L78 350L112 424L134 334L172 370Z'), t), { color: '#6a1a16', puff: 16, fold: g(crease(112, 124, 24, 356, 8, 12) + crease(114, 128, 78, 350, 8, 11) + crease(118, 132, 134, 334, 6, 10), t) }),
        layer('bone', g(limb([178, 262, 11], [112, 124, 9], [30, 58, 6], [-10, 88, 3]) + p('M100 128L104 76L122 120Z') + limb([112, 124, 6], [22, 352, 3]) + limb([112, 124, 6], [78, 348, 3]) + limb([112, 124, 6], [134, 332, 3]), t), { color: '#43211e', puff: 5 }),
      ];
    };
    const l = claw(96, 408, 1, 172, -1);
    const r = claw(336, 408, 1, -172);
    return {
      pal: BLOOD,
      light: [216, 140],
      far: crags('#240506'),
      behind: c(216, 172, 124, 'fill="#ff8a4a"') + ring(216, 172, 142, 1, '#ffb06a'),
      layers: [
        ...wing(1),
        ...wing(-1),
        layer('flesh', limb([176, 440, 42], [128, 520, 32], [146, 600, 24]) + limb([256, 440, 42], [304, 520, 32], [286, 600, 24]), { color: '#3a1412', puff: 18 }),
        layer('flesh', p('M122 268L170 226L262 226L310 268L292 350L268 446L216 474L164 446L140 350Z'), { color: '#4a1a18', puff: 28, fold: crease(136, 300, 210, 318, 14, 13) + crease(296, 300, 222, 318, -14, 13) + crease(168, 366, 264, 366, 10, 9) + crease(172, 400, 260, 400, 9, 8) }),
        layer('flesh', limb([128, 276, 36], [66, 334, 25], [92, 398, 18]) + limb([304, 276, 36], [366, 334, 25], [340, 398, 18]) + l.flesh + r.flesh, { color: '#54201c', puff: 16, fold: crease(120, 304, 72, 334, -5, 10) + crease(312, 304, 360, 334, 5, 10) }),
        layer('bone', l.nails + r.nails, { color: '#2a1a18', puff: 4 }),
        layer('steel', p('M98 282L88 220L52 190L118 196L176 226L166 284L126 300Z') + p('M334 282L344 220L380 190L314 196L256 226L266 284L306 300Z'), { color: '#4c3e42', puff: 10, fold: crease(102, 270, 168, 258, 8, 8) + crease(330, 270, 264, 258, -8, 8) }),
        horn([184, 148, 18], [132, 128, 16], [104, 76, 11], [122, 26, 7], [150, 4, 2]),
        horn([248, 148, 18], [300, 128, 16], [328, 76, 11], [310, 26, 7], [282, 4, 2]),
        layer('bone', p('M216 92L190 116L174 156L180 196L198 220L206 254L216 264L226 254L234 220L252 196L258 156L242 116Z') + p('M216 96L208 60L216 34L224 60Z'), { color: '#5b3a34', puff: 13, fold: crease(216, 98, 216, 200, 0, 8) + crease(184, 160, 206, 180, 3, 7) + crease(248, 160, 226, 180, -3, 7) + crease(190, 200, 208, 236, 3, 6) + crease(242, 200, 224, 236, -3, 6) }),
        layer('bone', p('M198 222L204 244L210 224ZM234 222L228 244L222 224Z'), { color: '#e6d3ae', puff: 2 }),
      ],
      front: eyes(216, 182, '#ffe08a', 21, 1.25, 26) + line('M216 330L200 296L176 288M216 330L236 300L262 292M216 330L206 366L218 400L208 432M216 330L240 352L250 384', 3.4, '#ff7a2e') + p('M216 308L232 330L216 354L200 330Z', 'fill="#ffd08a"') + flame(74, 494, 0.4, '#ff5a1e', '#ffe6a8') + flame(358, 494, 0.4, '#ff5a1e', '#ffe6a8'),
      mist: 0.5,
      embers: 1,
    };
  },
  'vera-price-of-power': () => ({
    pal: BRUISE,
    light: [216, 170],
    far: crags('#260614'),
    behind: ring(216, 196, 150, 1, '#ff3f56') + flame(216, 330, 1.75, '#ff3a3a', '#ff9a6a'),
    layers: [
      ...[[132, 176, -20], [300, 176, 20]].flatMap(([x, y, a]) => [
        layer('leather', g(p('M-42 -62L42 -62L42 62L-42 62Z'), at(x, y, 1, a)), { color: '#7a1c2a', puff: 6, fold: g(line('M-32 -52L32 -52L32 52L-32 52Z', 3), at(x, y, 1, a)) }),
        layer('gold', g(p('M0 -34L20 0L0 34L-20 0ZM0 -16L-9 0L0 16L9 0Z', 'fill-rule="evenodd"') + p('M-42 -62L-24 -62L-42 -44ZM42 62L24 62L42 44ZM42 -62L24 -62L42 -44ZM-42 62L-24 62L-42 44Z'), at(x, y, 1, a)), { puff: 3 }),
      ]),
      layer('steel', p('M160 590L150 470L172 430L262 430L284 470L272 590Z'), { color: '#5d4a55', puff: 17, fold: crease(160, 480, 276, 480, 10, 9) + crease(164, 520, 272, 520, 10, 9) }),
      layer('steel', p('M150 470L128 440L166 446ZM284 470L306 440L268 446Z'), { color: '#7d6a74', puff: 4 }),
      layer('steel', limb([176, 400, 14], [134, 346, 12], [140, 290, 9], [154, 266, 4]) + limb([262, 404, 14], [306, 360, 12], [308, 310, 9], [294, 284, 4]), { color: '#6f5b66', puff: 7, fold: line('M126 350L146 338M130 312L150 308M296 366L316 354M298 324L318 322', 3) }),
      layer('steel', p('M160 440L156 392L184 366L250 366L276 392L272 440L216 456Z'), { color: '#6f5b66', puff: 15, fold: crease(170, 410, 264, 410, 10, 9) + crease(190, 376, 196, 440, 3, 6) + crease(240, 376, 236, 440, -3, 6) }),
      layer('glass', p('M216 372C166 330 152 296 170 270C188 250 208 262 216 284C224 262 246 250 262 270C280 296 266 330 216 372Z'), { color: '#c4182c', puff: 16, shine: line('M178 288C176 306 184 320 192 330', 5) }),
      layer('steel', limb([200, 398, 14], [186, 350, 11], [198, 312, 6]) + limb([232, 398, 14], [250, 352, 11], [238, 314, 6]), { color: '#7d6a74', puff: 7, fold: line('M176 354L198 348M240 356L260 350', 3) }),
    ],
    front: line('M216 286L208 304L222 320L212 338L218 362', 3.6, '#ffd9b0') + flame(216, 278, 0.6, '#ff5a3a', '#fff0c8'),
    embers: 1,
    mist: 0.4,
  }),
  'vera-rend': () => {
    const k = claw(330, 128, 1.75, 208);
    return {
      pal: BLOOD,
      light: [330, 90],
      far: crags('#2c0708'),
      layers: [
        layer('wood', p('M52 210L118 176L186 196L170 258L196 300L160 356L186 410L150 500L92 440L58 340Z'), { color: '#5c4030', puff: 14, fold: line('M86 204L98 440M124 190L136 470M160 200L150 480', 4) }),
        layer('steel', p('M52 210L118 176L186 196L180 216L118 200L74 224L78 336L106 426L152 474L150 500L92 440L58 340Z'), { color: '#8a7a78', puff: 6 }),
        layer('wood', p('M226 220L300 206L356 250L350 356L306 446L220 520L238 430L208 380L246 318L214 272Z'), { color: '#6a4a36', puff: 14, fold: line('M260 224L262 470M300 218L296 440M332 240L326 380', 4) }),
        layer('steel', p('M226 220L300 206L356 250L350 356L306 446L220 520L226 490L288 432L328 350L332 262L294 228L232 240Z'), { color: '#9b8a86', puff: 6 }),
        layer('gold', p('M170 330L146 320L136 344L150 372L172 366L162 350Z') + p('M250 324L286 314L296 346L276 374L236 370L254 350Z'), { puff: 7 }),
        layer('steel', p('M188 150L206 120L204 166ZM196 470L214 500L190 512ZM206 250L222 238L218 262Z') + p('M120 130L142 112L136 140Z') + p('M340 470L364 462L352 490Z'), { color: '#a8989a', puff: 3 }),
        layer('flesh', limb([446, -20, 60], [386, 50, 44], [336, 118, 32]) + k.flesh, { color: '#7a231c', puff: 20, fold: crease(420, 10, 350, 100, 8, 14) + crease(440, 40, 372, 104, 6, 10) }),
        layer('bone', [[404, 60, 130], [372, 96, 134]].map(([x, y, a]) => g(p('M-14 6L0 -48L14 6Z'), at(x, y, 1, a))).join('') + k.nails, { color: '#3a2622', puff: 5 }),
      ],
      front: [[0, 1], [44, 0.92], [-46, 0.86]].map(([x, s]) => g(p('M88 -150C30 -40 -30 70 -88 170C-14 84 46 -20 88 -150Z', 'fill="#ff5a2a"') + p('M80 -132C28 -30 -24 62 -72 146C-8 70 44 -20 80 -132Z', 'fill="#fff0cc"'), `translate(${206 + x} ${316 + x * 0.25}) scale(${s})`)).join(''),
      embers: 1,
      mist: 0.4,
    };
  },
  'vera-demon-altar': () => ({
    pal: EMBER,
    light: [216, 130],
    far: p('M0 0L54 0L70 440L0 470Z M432 0L378 0L362 440L432 470Z M94 60L128 50L134 420L88 430Z M338 60L304 50L298 420L344 430Z', 'fill="#2c0c05"') + p('M0 436L432 436L432 576L0 576Z', 'fill="#2a0b05"'),
    behind: flame(216, 200, 1.5, '#ff6a1e', '#ffe08a') + flame(166, 206, 0.85, '#ff5414', '#ffb45a') + flame(268, 206, 0.85, '#ff5414', '#ffb45a'),
    layers: [
      layer('stone', p('M30 590L52 500L380 500L402 590Z'), { color: '#4c3a38', puff: 10 }),
      layer('stone', p('M78 504L96 440L336 440L354 504Z'), { color: '#5c4744', puff: 10, fold: crease(90, 470, 342, 470, 3, 7) }),
      layer('stone', p('M112 444L126 300L306 300L320 444Z'), { color: '#58423f', puff: 16, fold: crease(142, 310, 134, 440, 3, 8) + crease(290, 310, 298, 440, -3, 8) }),
      layer('stone', p('M72 270L112 236L320 236L360 270L336 306L96 306Z'), { color: '#7a5f58', puff: 11, fold: crease(90, 282, 342, 282, 5, 8) }),
      layer('gold', p('M132 206L300 206L282 246L150 246Z') + p('M124 198L308 198L304 212L128 212Z'), { color: '#8c5a22', puff: 10 }),
      horn([174, 320, 20], [104, 318, 18], [54, 268, 13], [48, 194, 9], [84, 146, 3]),
      horn([258, 320, 20], [328, 318, 18], [378, 268, 13], [384, 194, 9], [348, 146, 3]),
      layer('bone', p('M168 316L190 288L242 288L264 316L258 354L240 392L230 448L216 462L202 448L192 392L174 354Z'), { color: '#d9c49a', puff: 16, fold: crease(216, 296, 216, 440, 0, 8) + crease(184, 370, 204, 440, 4, 7) + crease(248, 370, 228, 440, -4, 7) + crease(180, 310, 206, 322, 3, 5) + crease(252, 310, 226, 322, -3, 5) }),
      layer('shadow', p('M176 334L206 344L200 364L182 356Z') + p('M256 334L226 344L232 364L250 356Z') + p('M206 418L214 406L214 432ZM226 418L218 406L218 432Z'), { puff: 5 }),
      ...[[92, 238, 0.7], [340, 238, 0.7], [66, 502, 1], [366, 502, 1]].map(([x, y, s]) => layer('paper', g(p('M-13 0L-12 -48L10 -54L13 0Z') + p('M-13 -34L-20 -4L-9 -12Z'), at(x, y, s)), { color: '#d9c49a', puff: 7 })),
    ],
    front: c(194, 351, 5, 'fill="#ff9a3a"') + c(238, 351, 5, 'fill="#ff9a3a"') + [[92, 204, 0.2], [340, 204, 0.2], [65, 450, 0.3], [365, 450, 0.3]].map(([x, y, s]) => flame(x, y, s, '#ff8a2e', '#fff3c8')).join(''),
    embers: 1,
    mist: 0.4,
  }),

  // ===== PHENOMENON =====
  'trig-haunted': () => {
    const ghost = (x: number, y: number, s: number, a: number, f: number, color: string): Layer[] => [
      layer('silk', g(p('M-4 -110C-58 -108 -76 -56 -70 0L-92 44L-116 40L-92 74L-66 62L-62 130L-84 196L-40 164L-18 236L10 168L50 214L46 142L66 60L96 66L112 34L90 38L66 -8C70 -62 46 -110 -4 -110Z'), at(x, y, s, a, f)), { color, puff: 24, fold: g(crease(-48, 20, -40, 150, 8, 12) + crease(-10, 50, -14, 210, 6, 13) + crease(34, 30, 34, 170, -6, 12), at(x, y, s, a, f)) }),
      layer('shadow', g(p('M-54 -40L-34 -42L-14 -26L-18 -6L-36 4L-50 -14Z') + p('M48 -40L28 -42L8 -26L12 -6L30 4L44 -14Z') + p('M-20 26C-18 8 12 8 14 26L10 78L2 98L-8 98L-16 78Z'), at(x, y, s, a, f)), { puff: 6 }),
    ];
    return {
      pal: { sky: ['#0a0418', '#4c1d95', '#100726'], glow: '#b06bff', light: '#f3e8ff', dark: '#12062a' },
      light: [216, 80],
      far: tree(20, 1, '#1a0a38') + tree(412, -1, '#1a0a38') + graves('#1a0a38', 470),
      behind: c(216, 180, 120, 'fill="#c79bff" opacity=".8"'),
      layers: [...ghost(94, 262, 0.62, -14, 1, '#6d3fc0'), ...ghost(342, 256, 0.62, 14, -1, '#6d3fc0'), ...ghost(218, 218, 1.12, 0, 1, '#a98be8')],
      front: [[182, 196, 5], [247, 196, 5], [74, 253, 3.2], [113, 243, 3.2], [324, 238, 3.2], [362, 247, 3.2]].map(([x, y, r]) => c(x, y, r, 'fill="#f0d9ff"')).join('') + wisp(60, 400, 0.6, '#b98bff', -20) + wisp(376, 410, 0.6, '#b98bff', 20),
      mist: 0.9,
      embers: 0.8,
    };
  },
  'trig-revealed': () => ({
    pal: { sky: ['#1a0a02', '#b45a0c', '#1f0c03'], glow: '#ffa62e', light: '#fff4cf', dark: '#1c0b03' },
    light: [216, 110],
    behind: flame(216, 330, 2.1, '#ff7a14', '#ffc14a') + flame(130, 330, 1.2, '#ff6a10', '#ffa93a') + flame(302, 330, 1.2, '#ff6a10', '#ffa93a'),
    layers: [
      layer('gold', p('M70 230L20 190L48 262L10 272L62 306L40 342L100 330Z') + p('M362 230L412 190L384 262L422 272L370 306L392 342L332 330Z'), { color: '#b0681c', puff: 9, fold: crease(32, 210, 90, 310, 6, 8) + crease(400, 210, 342, 310, -6, 8) }),
      layer('gold', p('M216 460C130 392 66 320 78 236C88 168 164 144 216 206C268 144 344 168 354 236C366 320 302 392 216 460Z'), { color: '#c4761c', puff: 24, fold: crease(96, 246, 210, 440, 22, 9) + crease(336, 246, 222, 440, -22, 9) }),
      layer('shadow', p('M216 418C150 362 104 304 112 246C122 200 180 190 216 246C252 190 310 200 320 246C328 304 282 362 216 418Z'), { color: '#6a2404', puff: 16 }),
      layer('glass', p('M216 404C158 352 118 302 124 252C134 212 184 206 210 252L196 288L222 316L204 350Z'), { color: '#ff8a1e', puff: 17, shine: line('M142 252C142 284 158 310 176 330', 6) }),
      layer('glass', p('M224 398L216 352L238 316L212 286L224 250C254 206 300 212 308 252C314 302 276 350 224 398Z'), { color: '#ffa02e', puff: 17 }),
    ],
    front: line('M216 250L203 287L230 316L210 350L219 400', 5, '#fff6d0') + flame(216, 356, 0.85, '#ffb43a', '#fffbe6') + [0, 1, 2, 3, 4].map((i) => g(p('M-4 0L0 -46L4 0Z', 'fill="#ffe9a8"'), `translate(${216 + (i - 2) * 46} ${132 + Math.abs(i - 2) * 12}) rotate(${(i - 2) * 17})`)).join(''),
    embers: 1,
    mist: 0.3,
  }),
  'trig-heal': () => {
    const leaf = (x: number, y: number, s: number, a: number): Layer => layer('silk', g(p('M0 0C-26 -22 -24 -62 0 -92C24 -62 26 -22 0 0Z'), at(x, y, s, a)), { color: '#2f9a4a', puff: 9, fold: g(crease(0, -4, 0, -84, 0, 5) + crease(-2, -30, -15, -48, 0, 3) + crease(2, -30, 15, -48, 0, 3), at(x, y, s, a)) });
    return {
      pal: { sky: ['#02130a', '#167a3c', '#04170c'], glow: '#4dee7c', light: '#f0ffe8', dark: '#04190c' },
      light: [216, 170],
      behind: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => g(p('M-7 -70L7 -70L22 -300L-22 -300Z', 'fill="#a6ffbe" opacity=".28"'), `translate(216 186) rotate(${i * 45 + 22})`)).join('') + c(216, 186, 112, 'fill="none" stroke="#8dffac" stroke-width="4"'),
      layers: [
        leaf(150, 380, 1.25, -58), leaf(282, 380, 1.25, 58), leaf(126, 420, 1.05, -92), leaf(306, 420, 1.05, 92), leaf(168, 350, 1.1, -30), leaf(264, 350, 1.1, 30),
        layer('gold', p('M198 440L234 440L240 492L282 520L290 540L142 540L150 520L192 492Z'), { puff: 11, fold: crease(160, 526, 272, 526, 3, 6) }),
        layer('gold', c(216, 446, 19), { puff: 9 }),
        layer('gold', p('M112 316C112 384 150 438 216 442C282 438 320 384 320 316Z'), { color: '#c9962e', puff: 22, fold: crease(120, 344, 312, 344, 14, 7) + crease(134, 380, 298, 380, 14, 6) }),
        layer('glass', p('M216 358L236 384L216 412L196 384Z'), { color: '#3df07a', puff: 7 }),
        layer('gold', e(216, 316, 106, 18), { color: '#e0b24a', puff: 6 }),
        layer('shadow', e(216, 317, 94, 13), { color: '#0c5a2c', puff: 5 }),
      ],
      front: e(216, 316, 78, 8, 'fill="#aaffc0"') + p('M200 118L232 118L232 168L284 168L284 200L232 200L232 262L216 292L200 262L200 200L148 200L148 168L200 168Z', 'fill="#eafff0"') + star(100, 150, 22, '#d8ffe0') + star(330, 128, 28, '#d8ffe0') + star(344, 262, 16, '#d8ffe0') + star(84, 254, 14, '#d8ffe0'),
      embers: 1,
      mist: 0.3,
    };
  },
  'trig-liar': () => ({
    pal: { sky: ['#17030f', '#a3185c', '#1c0412'], glow: '#ff5fa2', light: '#ffeaf2', dark: '#1c0412' },
    light: [130, 90],
    far: p('M0 0L84 0C70 180 96 340 60 576L0 576Z M432 0L348 0C362 180 336 340 372 576L432 576Z', 'fill="#5a0c30"') + p('M22 0L46 0C36 190 58 360 28 576L4 576Z M410 0L386 0C396 190 374 360 404 576L428 576Z', 'fill="#7a1444"'),
    layers: [
      layer('silk', p('M96 196L30 176L48 214L8 262L44 290L22 372L58 356L70 432L104 330L84 262Z') + p('M336 196L402 176L384 214L424 262L388 290L410 372L374 356L362 432L328 330L348 262Z'), { color: '#c42a64', puff: 11, fold: crease(90, 216, 40, 350, 14, 9) + crease(342, 216, 392, 350, -14, 9) }),
      layer('shadow', p('M88 150L216 124L344 150L340 290L302 392L216 472L130 392L92 290Z'), { puff: 10, color: '#22040f' }),
      layer('bone', p('M218 116L208 176L226 236L206 300L222 356L212 462L134 384L98 288L94 146L150 146Z'), { color: '#f2e2de', puff: 26, fold: crease(118, 180, 184, 172, -12, 7) + crease(196, 220, 192, 292, 5, 6) + line('M96 200L118 216L112 236L130 252', 2.5) }),
      layer('leather', p('M222 118L282 146L338 146L334 288L298 384L216 462L226 356L210 300L230 236L212 176Z'), { color: '#5a1636', puff: 26, fold: crease(314, 196, 248, 180, -12, 9) + crease(236, 220, 240, 292, -5, 6) + crease(300, 250, 280, 370, 8, 8) }),
      layer('shadow', p('M122 226L150 202L192 222L172 244L144 246Z') + p('M310 232L282 206L240 222L258 240L286 246Z') + p('M150 324C168 360 196 376 216 374L216 392C184 394 156 366 150 324Z') + p('M292 390C278 364 248 352 218 362L217 378C246 368 268 376 292 390Z'), { puff: 5 }),
      layer('gold', p('M88 150L118 118L160 138L178 84L216 112L254 84L272 138L314 118L344 150L280 160L216 134L152 160Z'), { puff: 7, fold: crease(178, 92, 190, 136, 2, 5) + crease(254, 92, 242, 136, -2, 5) }),
      layer('glass', p('M216 104L228 120L216 140L204 120Z') + p('M156 254C162 268 170 276 164 288C158 296 146 290 146 280C146 270 154 264 156 254Z'), { color: '#ff3f86', puff: 6 }),
    ],
    front: c(158, 226, 5, 'fill="#ff8dbb"') + c(276, 226, 5, 'fill="#ffd0e2"') + line('M218 122L210 176L228 236L208 300L224 356L214 460', 2.4, '#ff9cc4'),
    embers: 0.7,
    mist: 0.3,
  }),
};
