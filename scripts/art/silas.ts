// Silas's deck: hired knives in brick back alleys. Cascade = midnight blue and one warm lantern, Entropy = toxic gold-green.
import { c, crease as fullCrease, e, eyes, flame, g, line, p, seeded, star, type Layer, type Palette, type Scene } from './kit';

const LANTERN: Palette = { sky: ['#050a1c', '#1c3a6e', '#070b1a'], glow: '#ffb545', light: '#fff0cf', dark: '#070b1c' };
const MOON: Palette = { sky: ['#050b20', '#24508f', '#070d20'], glow: '#6db6ff', light: '#eaf5ff', dark: '#060b1e' };
const TOXIC: Palette = { sky: ['#0a0d06', '#5d6414', '#0c1006'], glow: '#d9e63c', light: '#fdffd8', dark: '#0d1206' };
const AMBER: Palette = { sky: ['#0d0904', '#7a5512', '#110c05'], glow: '#ffc83a', light: '#fff6d4', dark: '#140e05' };

/** Long folds are kept thin here, otherwise a cloak turns into stripes; each starts a little higher or lower. */
function crease(x1: number, y1: number, x2: number, y2: number, bend = 0, w = 7): string {
  const long = Math.hypot(x2 - x1, y2 - y1) > 150;
  if (!long) return fullCrease(x1, y1, x2, y2, bend, w * 0.8);
  const k = ((Math.round(x1 * 7 + x2 * 3) % 10) / 10) * 0.32;
  return fullCrease(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, x2, y2, bend, w * 0.55) + fullCrease(x1 + 9, y1 + 6, x1 + 9 + (x2 - x1) * 0.4, y1 + (y2 - y1) * 0.36, bend * 0.5, w * 0.4);
}

const MUSTARD = '#b98518';
const SAND = '#a58a64';
const BLACK = '#26242f';
const NAVY = '#26365a';

/** Rooftops against the sky, some windows lit. */
function roofs(id: string, wall: string, lamp: string, low = 0): string {
  const rnd = seeded(id);
  let out = '';
  for (let i = 0; i < 7; i++) {
    const x = i * 68 - 24 + rnd() * 12;
    const y = 250 + low + Math.abs(i - 3) * -34 + rnd() * 50;
    const w = 74 + rnd() * 16;
    const peak = 30 + rnd() * 34;
    out += p(`M${x} 576L${x} ${y}L${x - 7} ${y}L${x + w * 0.45} ${y - peak}L${x + w + 7} ${y}L${x + w} ${y}L${x + w} 576Z`, `fill="${wall}"`);
    out += `<rect x="${x + w * 0.65}" y="${y - peak - 8}" width="11" height="${peak + 6}" fill="${wall}"/>`;
    for (let k = 0; k < 5; k++) if (rnd() < 0.5) out += `<rect x="${x + 12 + (k % 2) * 34}" y="${y + 20 + k * 30}" width="10" height="15" fill="${lamp}" opacity="${(0.4 + rnd() * 0.5).toFixed(2)}"/>`;
  }
  return out;
}

/** A brick wall running away from the viewer. side = 1 left, -1 right; edge = how far it reaches in. */
function wall(id: string, side: 1 | -1, edge: number, color: string, joint: string): string {
  const rnd = seeded(id + side);
  const end = [150, 440];
  let out = p(`M-10 -80L${edge} ${end[0]}L${edge} ${end[1]}L-10 640Z`, `fill="${color}"`);
  const rows = 17;
  const y = (r: number, x: number): number => -80 + (r / rows) * 720 + (x / edge) * (end[0] + (r / rows) * (end[1] - end[0]) - (-80 + (r / rows) * 720));
  for (let r = 1; r < rows; r++) out += line(`M-10 ${y(r, -10).toFixed(0)}L${edge} ${y(r, edge).toFixed(0)}`, 1.6, joint);
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < 4; k++) {
      const x = edge * (1 - Math.pow(0.55, k + (r % 2) * 0.5)) * 1.05 + rnd() * 3;
      if (x < edge) out += line(`M${x.toFixed(0)} ${y(r, x).toFixed(0)}L${x.toFixed(0)} ${y(r + 1, x).toFixed(0)}`, 1.6, joint);
    }
  return side === 1 ? out : g(out, 'translate(432 0) scale(-1 1)');
}
const rain = (id: string, color: string, n = 40): string => {
  const rnd = seeded('rain' + id);
  return Array.from({ length: n }, () => {
    const x = rnd() * 460;
    const y = rnd() * 540;
    const l = 14 + rnd() * 30;
    return line(`M${x.toFixed(0)} ${y.toFixed(0)}l${(-l * 0.22).toFixed(1)} ${l.toFixed(1)}`, 0.9, color);
  }).join('');
};
const moon = (x: number, y: number, r: number, color = '#dfeeff'): string => c(x, y, r, `fill="${color}"`);

/** A street lantern: its iron cage, and the light that belongs in `front`. */
const cage = (x: number, y: number, s: number, turn = 0): Layer => ({
  svg: g(p('M-22 -30L0 -48L22 -30L22 -26L-22 -26Z') + p('M-20 34L20 34L15 44L-15 44Z') + line('M-18 -26L-15 34M18 -26L15 34M0 -26L0 34', 4) + line('M-7 -52A8 8 0 1 1 7 -52', 3.5), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
  m: 'gold',
  color: '#6b4a1c',
  puff: 4,
});
const lampLight = (x: number, y: number, s: number): string => g(p('M-16 -25L16 -25L13 33L-13 33Z', 'fill="#ffc45a" opacity=".75"') + flame(0, 28, 0.3, '#ffdf8a', '#fffdf0'), `translate(${x} ${y}) scale(${s})`);

/** A dagger pointing up from its grip at 0,0. */
const blade = (x: number, y: number, s: number, turn: number, len = 150, w = 12): Layer[] => {
  const t = `translate(${x} ${y}) rotate(${turn}) scale(${s})`;
  return [
    { svg: g(p(`M${-w} -18L${-w * 1.15} ${-len * 0.55}L0 ${-len}L${w} ${-len * 0.6}L${w * 0.8} -18Z`), t), m: 'steel', color: '#a9b8cc', puff: 7, fold: g(crease(0, -20, 0, -len * 0.9, 0, 4), t), shine: g(crease(-w * 0.6, -24, -w * 0.5, -len * 0.75, 0, 3), t) },
    { svg: g(p('M-30 -22L-22 -12L22 -12L30 -22L26 -6L-26 -6Z') + p('M-6 -8L6 -8L7 34L-7 34Z') + p('M0 30L10 40L0 52L-10 40Z'), t), m: 'gold', puff: 4, fold: g(line('M-7 4L7 10M-7 14L7 20M-7 24L7 30', 2), t) },
  ];
};
/** Gold filigree for leather. */
const curl = (x: number, y: number, s: number, turn = 0): string => g(line('M0 0C10 -14 26 -10 24 2C22 10 12 8 14 1M0 0C-10 14 -26 10 -24 -2C-22 -10 -12 -8 -14 -1', 2.6), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
const link = (x: number, y: number, turn: number, s = 1): string => g(e(0, 0, 14, 8.5, 'fill="none" stroke="#fff" stroke-width="5.5"'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
function chainPath(pts: [number, number][], s = 1): string {
  let out = '';
  let n = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const d = Math.hypot(x2 - x1, y2 - y1);
    const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    const count = Math.max(1, Math.round(d / (20 * s)));
    for (let k = 0; k < count; k++) out += link(x1 + ((x2 - x1) * k) / count, y1 + ((y2 - y1) * k) / count, a + (n++ % 2 ? 12 : -12), s);
  }
  return out;
}

export const ART: Record<string, () => Scene> = {
  // Crouched on a roof ridge, ready to spring
  'silas-apprentice': () => ({
    pal: MOON,
    light: [262, 110],
    far: roofs('ap', '#0b1530', '#ffc45a', 70),
    behind: moon(262, 176, 118),
    layers: [
      { svg: p('M-10 470L110 432L330 430L442 478L442 590L-10 590Z'), m: 'stone', color: '#2c3a58', puff: 14, fold: [0, 1, 2, 3, 4, 5, 6].map((i) => crease(20 + i * 62, 440, i * 72 - 20, 590, 0, 7)).join('') + crease(0, 500, 432, 500, 6, 7) + crease(0, 545, 432, 545, 6, 7) },
      { svg: p('M186 208C130 190 90 214 60 184C54 226 20 226 0 206C22 262 74 262 108 246C90 276 60 284 44 280C94 306 160 276 208 240Z'), m: 'silk', color: MUSTARD, puff: 12, fold: crease(190, 224, 40, 214, 14, 9) + crease(190, 236, 70, 280, -14, 8) },
      { svg: p('M196 226L132 268L98 344L86 432L150 420L200 440L268 360L266 262Z'), m: 'cloth', color: NAVY, puff: 24, fold: crease(190, 250, 110, 410, -14, 14) + crease(214, 262, 160, 420, -8, 12) + crease(236, 270, 214, 400, -6, 10) },
      { svg: p('M150 372L262 330L322 352L300 388L212 420L176 446L130 440Z') + p('M286 356L322 350L304 420L338 440L336 452L272 450Z'), m: 'leather', color: BLACK, puff: 13, fold: crease(170, 400, 290, 362, 4, 9) + crease(300, 380, 288, 436, 4, 7) },
      { svg: p('M156 432L222 408L232 430L196 452L128 454Z'), m: 'leather', color: '#4c3422', puff: 8 },
      { svg: p('M206 246L262 254L300 306L356 316L352 340L286 340L226 300Z'), m: 'cloth', color: '#33487a', puff: 14, fold: crease(226, 264, 290, 324, 8, 10) + crease(300, 316, 350, 328, 0, 6) },
      { svg: p('M302 304L346 312L344 340L296 336Z'), m: 'leather', color: '#4c3422', puff: 6, shine: curl(322, 324, 0.6) },
      ...blade(364, 318, 0.86, 16, 160, 12),
      { svg: p('M352 312L374 312L380 330L368 344L350 340Z'), m: 'leather', color: BLACK, puff: 5, fold: crease(356, 322, 378, 324, 0, 3) + crease(356, 330, 378, 332, 0, 3) },
      { svg: p('M236 116C200 118 176 148 180 190L190 236L238 252L276 222L286 176L264 132Z'), m: 'cloth', color: NAVY, puff: 18, fold: crease(232, 122, 194, 220, -14, 11) + crease(214, 140, 216, 236, -10, 9) },
      { svg: p('M250 146L282 176L276 214L244 228L228 196L232 162Z'), m: 'shadow', puff: 14 },
      { svg: p('M226 198L284 192L278 222L244 246L206 232Z'), m: 'silk', color: MUSTARD, puff: 9, fold: crease(226, 212, 280, 204, 4, 6) + crease(222, 226, 268, 224, 5, 5) },
    ],
    front: eyes(260, 182, '#bfe3ff', 11, 0.8, 14) + star(446, 262, 1, '#fff'),
    mist: 0.5,
  }),

  // A scout with one golden lens
  'silas-raven': () => ({
    pal: AMBER,
    light: [150, 120],
    far: roofs('ra', '#1c1406', '#ffd45a', 90),
    behind: moon(206, 196, 122, '#ffe9a8'),
    layers: [
      { svg: p('M236 262C290 200 330 120 424 74L404 122L438 116L408 160L440 160L402 198L430 206L384 236L404 252L352 270L362 292L290 306Z'), m: 'fur', color: '#2b2c40', puff: 14, fold: crease(260, 270, 408, 104, -10, 10) + crease(276, 276, 414, 148, -8, 8) + crease(286, 284, 410, 188, -6, 8) + crease(294, 292, 392, 230, -4, 7) },
      { svg: p('M190 268C140 210 96 160 16 142L40 180L4 184L42 214L10 226L58 246L34 264L88 276L78 298L150 306Z'), m: 'fur', color: '#24253a', puff: 14, fold: crease(170, 270, 34, 162, 10, 10) + crease(158, 280, 34, 202, 8, 8) + crease(148, 290, 46, 240, 6, 8) },
      { svg: p('M-10 420L442 404L442 428L-10 446Z') + p('M344 416L364 416L372 590L340 590Z'), m: 'steel', color: '#4c4a4a', puff: 7 },
      { svg: p('M180 380L232 376L276 520L250 500L246 548L226 508L212 540L200 498L184 512Z'), m: 'fur', color: '#1f2032', puff: 10, fold: crease(204, 390, 226, 510, 0, 8) + crease(222, 390, 248, 520, 0, 7) },
      { svg: p('M212 180L262 224L276 290L254 366L214 402L170 382L148 320L162 240Z'), m: 'fur', color: '#30314a', puff: 24, fold: crease(172, 260, 190, 370, 12, 9) + crease(204, 250, 210, 392, 6, 9) + crease(240, 250, 232, 380, -8, 9) },
      { svg: p('M160 262L262 250L268 282L158 296Z'), m: 'leather', color: '#5b3c1c', puff: 6, shine: curl(214, 272, 0.8, -6) },
      { svg: p('M178 396L188 388L200 420L192 428ZM224 392L236 388L240 416L230 424Z') + p('M170 416L212 412L214 424L172 430ZM216 410L254 406L256 418L218 424Z'), m: 'bone', color: '#6d5a30', puff: 4 },
      { svg: p('M220 122C186 120 162 144 162 178C162 212 182 236 214 240C244 236 264 214 262 180C260 146 246 126 220 122Z') + p('M224 124L214 98L238 116L240 94L252 124L262 112L262 146Z'), m: 'fur', color: '#363752', puff: 20, fold: crease(232, 134, 244, 220, 8, 7) },
      { svg: p('M184 168L112 186L96 206L120 204L186 208Z'), m: 'bone', color: '#4d4a44', puff: 8, fold: crease(186, 190, 104, 202, 3, 4) },
      { svg: c(200, 176, 25) + line('M222 170L262 158', 7), m: 'gold', puff: 5 },
      { svg: c(200, 176, 17), m: 'glass', color: '#e8d25a', puff: 7 },
    ],
    front: c(200, 176, 7, 'fill="#fff7c0"') + star(192, 168, 14, '#fffbe0'),
    mist: 0.4,
    embers: 0.3,
  }),

  // Two crossed knives coming straight at the viewer
  'silas-twin-blades': () => ({
    pal: LANTERN,
    light: [330, 100],
    far: roofs('tw', '#0c1630', '#ffc45a', 40),
    near: wall('tw', 1, 118, '#1d2440', '#0b1024') + wall('tw', -1, 96, '#3a2c30', '#150f18'),
    layers: [
      { svg: p('M174 236L70 300L20 420L-4 590L160 590L250 440L262 270Z'), m: 'cloth', color: SAND, puff: 24, fold: crease(160, 262, 40, 540, -22, 16) + crease(186, 276, 96, 570, -14, 14) + crease(214, 290, 152, 560, -8, 12) },
      { svg: p('M250 246L330 300L392 420L420 590L230 590L210 430Z'), m: 'cloth', color: '#8d7450', puff: 24, fold: crease(270, 270, 380, 550, 20, 15) + crease(250, 300, 312, 570, 12, 13) },
      { svg: p('M170 260L264 256L280 350L268 470L300 590L140 590L172 470L156 360Z'), m: 'leather', color: BLACK, puff: 18, fold: crease(216, 280, 216, 470, 0, 9) + crease(180, 300, 250, 340, 4, 7) + crease(250, 300, 182, 340, -4, 7), shine: curl(192, 380, 0.8, 40) + curl(244, 380, 0.8, -40) },
      ...blade(270, 372, 1.35, -44, 220, 12),
      ...blade(158, 372, 1.35, 44, 220, 12),
      { svg: p('M160 262L122 300L108 356L140 398L186 388L172 356L160 344L186 300Z'), m: 'cloth', color: '#3b4770', puff: 14, fold: crease(150, 280, 128, 370, -10, 10) + crease(168, 290, 150, 350, -6, 7) },
      { svg: p('M268 258L310 296L324 356L292 400L244 388L258 356L272 344L246 300Z'), m: 'cloth', color: '#3b4770', puff: 14, fold: crease(282, 280, 304, 370, 10, 10) + crease(262, 290, 282, 350, 6, 7) },
      { svg: p('M136 360L170 352L184 384L156 404L132 392Z') + p('M296 360L262 352L246 384L274 404L300 392Z'), m: 'leather', color: '#543820', puff: 7, fold: crease(142, 376, 178, 372, 0, 4) + crease(148, 390, 180, 384, 0, 4) + crease(290, 376, 254, 372, 0, 4) + crease(284, 390, 252, 384, 0, 4) },
      { svg: p('M216 92L166 124L148 190L162 244L216 270L272 240L284 186L264 122Z'), m: 'cloth', color: SAND, puff: 20, fold: crease(212, 98, 170, 220, -18, 12) + crease(222, 98, 264, 220, 18, 12) },
      { svg: p('M216 132L184 156L176 200L190 232L216 246L244 230L256 198L248 154Z'), m: 'shadow', puff: 16 },
      { svg: p('M176 200L216 208L256 198L250 240L216 266L182 242Z'), m: 'leather', color: '#3b2a24', puff: 9, fold: crease(216, 210, 216, 260, 0, 6) + crease(184, 220, 212, 226, 2, 5) + crease(248, 220, 220, 226, -2, 5) },
    ],
    front: eyes(216, 188, '#ffd98a', 15, 1, 16) + line('M352 60L352 86', 3, '#5a3b18') + c(352, 98, 9, 'fill="#fff0c8"'),
    mist: 0.7,
  }),

  // Plague doctor weighing a drop
  'silas-poisoner': () => ({
    pal: TOXIC,
    light: [330, 60],
    far: roofs('po', '#161b08', '#e6f06a', 40),
    near: wall('po', -1, 84, '#2c2d16', '#0f1206'),
    layers: [
      { svg: p('M236 250L172 292L140 380L120 590L420 590L402 420L360 296L300 252Z'), m: 'leather', color: '#3b3326', puff: 28, fold: crease(200, 300, 166, 570, 10, 14) + crease(250, 310, 246, 580, 6, 14) + crease(320, 300, 352, 570, -14, 15) + crease(350, 330, 398, 560, -10, 12) },
      { svg: p('M208 262L274 238L346 262L384 350L320 326L264 356L212 324L170 338Z'), m: 'cloth', color: '#7a6a24', puff: 15, fold: crease(230, 262, 206, 320, 6, 9) + crease(272, 256, 266, 346, 4, 10) + crease(318, 262, 346, 330, -8, 10) },
      { svg: p('M206 302L150 340L96 316L82 288L108 276L150 296L196 268Z'), m: 'leather', color: '#4a3d2a', puff: 14, fold: crease(190, 296, 146, 324, 6, 8) + crease(146, 314, 100, 298, 0, 7) },
      { svg: p('M68 268L106 256L124 284L116 312L76 308Z'), m: 'leather', color: '#1f1b16', puff: 7, fold: crease(78, 280, 112, 276, 0, 4) + crease(80, 294, 116, 290, 0, 4) },
      { svg: p('M94 150L122 150L120 184C150 196 158 226 146 254C136 274 80 274 70 254C58 226 66 196 96 184Z') , m: 'silk', color: '#4d6414', puff: 11, shine: line('M80 240C74 222 80 208 92 200', 5) },
      { svg: p('M92 136L124 136L122 152L94 152Z'), m: 'wood', puff: 4 },
      { svg: p('M262 128C232 132 214 160 216 196C220 232 246 254 280 254C314 248 330 218 326 182C320 148 296 126 262 128Z'), m: 'leather', color: '#5a4630', puff: 18, fold: crease(300, 150, 310, 236, 10, 9) },
      { svg: p('M226 172C190 180 158 206 134 248C166 238 204 240 244 238L262 206Z'), m: 'leather', color: '#8b7347', puff: 13, fold: crease(236, 206, 142, 244, 6, 6) + crease(230, 186, 176, 214, -4, 4), shine: crease(222, 180, 160, 218, -5, 4) },
      { svg: c(252, 184, 21), m: 'gold', puff: 5 },
      { svg: c(252, 184, 14), m: 'glass', color: '#dcea48', puff: 5 },
      { svg: p('M130 152L214 134L346 128L404 152L342 164L214 166Z') + p('M218 144L232 74L280 62L322 78L334 138Z'), m: 'leather', color: '#2b2720', puff: 13, fold: crease(240, 84, 232, 138, 4, 7) + crease(300, 78, 314, 134, -6, 8) },
      { svg: p('M224 124L332 116L335 132L221 142Z'), m: 'gold', puff: 4 },
    ],
    front: p('M70 232C90 224 124 240 148 230C150 244 146 256 140 260C126 268 88 268 76 258C70 250 68 240 70 232Z', 'fill="#c8dc2e" opacity=".85"') + line('M94 150L122 150L120 184C150 196 158 226 146 254C136 274 80 274 70 254C58 226 66 196 96 184Z', 2.6, '#e9f7a0') + c(98, 224, 4, 'fill="#ffffe0"') + c(118, 214, 3, 'fill="#ffffe0"') + c(108, 200, 2.5, 'fill="#ffffe0"') + c(252, 184, 5, 'fill="#fbffc0"') + line('M108 130C98 112 120 104 110 84C104 70 118 62 114 48', 2.5, '#b9c840'),
    mist: 0.9,
  }),

  // Kneeling on a ledge, the bow drawn to the full
  'silas-shadow-archer': () => ({
    pal: MOON,
    light: [130, 90],
    far: roofs('ar', '#0a142e', '#ffc45a', 110),
    behind: moon(124, 150, 78),
    layers: [
      { svg: p('M290 220L356 262L420 380L440 590L250 590L230 420Z'), m: 'cloth', color: '#22315a', puff: 26, fold: crease(310, 250, 410, 560, 20, 15) + crease(290, 280, 340, 580, 12, 14) + crease(268, 300, 280, 580, 6, 12) },
      { svg: p('M226 244L312 236L322 340L300 440L330 590L180 590L216 450L212 330Z'), m: 'leather', color: '#2c2c3e', puff: 18, fold: crease(250, 270, 256, 440, 6, 9) + crease(290, 270, 276, 430, -6, 9), shine: curl(266, 330, 0.9, 20) },
      { svg: p('M214 384L320 372L322 398L212 410Z'), m: 'leather', color: '#5c4020', puff: 6 },
      { svg: p('M300 236L366 214L402 236L384 262L330 262L296 276Z') + p('M394 224L404 250L332 206L282 184L290 170L344 188Z'), m: 'cloth', color: '#34508a', puff: 13, fold: crease(312, 250, 384, 238, 6, 8) + crease(384, 230, 300, 184, -4, 7) },
      { svg: p('M118 26C64 96 46 170 60 250C72 310 104 350 148 388L156 378C120 340 96 300 88 246C78 172 92 104 130 34Z'), m: 'wood', color: '#4c351f', puff: 6, shine: crease(100, 60, 74, 220, -14, 4) },
      { svg: p('M52 172L90 166L92 228L54 232Z'), m: 'leather', color: '#7a5418', puff: 5, fold: crease(56, 190, 90, 186, 0, 4) + crease(56, 206, 90, 203, 0, 4) + crease(56, 220, 90, 218, 0, 4) },
      { svg: p('M236 246L250 276L150 234L88 214L90 188L160 200Z'), m: 'cloth', color: '#34508a', puff: 12, fold: crease(236, 260, 130, 212, 4, 8) },
      { svg: p('M96 184L146 194L142 226L92 214Z'), m: 'leather', color: '#5c4020', puff: 6, shine: curl(120, 205, 0.6, 10) },
      { svg: p('M58 180L92 180L96 212L62 218Z'), m: 'leather', color: '#1d1d2a', puff: 6, fold: crease(60, 192, 94, 190, 0, 3) + crease(60, 204, 94, 202, 0, 3) },
      { svg: p('M242 104C214 116 200 148 206 186L222 232L268 250L310 226L318 180L302 132L274 106Z'), m: 'cloth', color: '#2a3f74', puff: 19, fold: crease(262, 108, 296, 226, 16, 12) + crease(240, 112, 216, 190, -8, 9) },
      { svg: p('M228 140L204 172L212 214L244 226L262 196L254 156Z'), m: 'shadow', puff: 13 },
      { svg: p('M206 194L262 190L268 226L234 244L212 226Z'), m: 'silk', color: MUSTARD, puff: 8, fold: crease(210, 208, 262, 204, 4, 5) },
      { svg: p('M276 166L304 172L300 196L272 192Z'), m: 'leather', color: '#1d1d2a', puff: 5 },
      { svg: line('M292 184L36 196', 4), m: 'steel', puff: 2 },
      { svg: p('M44 184L4 198L44 208L38 196Z') , m: 'steel', color: '#c7d8ee', puff: 3 },
    ],
    front: line('M124 32L290 184L152 382', 1.8, '#cfe8ff') + eyes(230, 180, '#bfe3ff', 11, 0.8, 12) + star(22, 196, 26, '#eaf6ff'),
    mist: 0.6,
  }),

  // Seen from behind: the lantern goes first, the others follow
  'silas-pathfinder': () => ({
    pal: LANTERN,
    light: [300, 130],
    far: p('M-10 -10L442 -10L442 440L-10 440Z', 'fill="#1c3a6e" opacity=".85"') + moon(200, 214, 34, '#cfe2ff') + p('M150 440L150 300L176 274L204 306L204 330L236 330L236 280L260 262L282 286L282 440Z', 'fill="#0d1a38"'),
    near: wall('pa', 1, 152, '#202a4a', '#0a1022') + wall('pa', -1, 150, '#5a3d30', '#1d1216') + p('M152 440L282 440L450 600L-20 600Z', 'fill="#1a2140"') + line('M168 460L270 460M140 490L300 490M100 530L340 530M216 440L216 600M190 440L110 600M244 440L330 600', 2, '#0a1022'),
    layers: [
      { svg: p('M176 224L122 268L84 380L58 590L330 590L306 390L270 268L230 226Z'), m: 'cloth', color: MUSTARD, puff: 32, fold: crease(160, 270, 96, 570, 12, 17) + crease(182, 280, 150, 580, 8, 15) + crease(206, 290, 204, 580, 4, 16) + crease(234, 280, 256, 580, -8, 15) + crease(256, 280, 302, 560, -12, 14) },
      { svg: p('M250 262L288 244L300 190L326 194L326 252L304 296L262 318Z'), m: 'cloth', color: '#8a6416', puff: 13, fold: crease(266, 290, 304, 250, 6, 9) + crease(308, 206, 312, 256, 4, 6) },
      { svg: p('M296 170L328 172L328 200L298 198Z'), m: 'leather', color: BLACK, puff: 6, fold: crease(300, 180, 326, 182, 0, 4) + crease(300, 190, 326, 192, 0, 4) },
      { svg: line('M312 178L312 96', 5) + line('M312 100C326 88 344 92 350 108', 5), m: 'wood', puff: 3 },
      cage(350, 168, 1.05, 4),
      { svg: p('M200 102C160 108 138 140 140 184L148 236L202 262L254 236L262 184C262 140 240 108 200 102Z'), m: 'cloth', color: '#c0922c', puff: 22, fold: crease(200, 108, 204, 252, 0, 13) + crease(178, 116, 158, 226, -10, 10) + crease(226, 116, 244, 226, 10, 10) },
      { svg: p('M130 262L200 236L276 262L256 320L202 354L146 320Z'), m: 'leather', color: '#2b2733', puff: 13, fold: crease(200, 250, 202, 346, 0, 8), shine: curl(170, 288, 0.9, 20) + curl(234, 288, 0.9, -20) },
      ...blade(228, 420, 0.8, 148, 120, 11),
    ],
    front: lampLight(350, 168, 1.05),
    mist: 0.8,
    embers: 0.7,
  }),

  // Looming from below, a purse of coins on a chain
  'silas-debt-collector': () => ({
    pal: AMBER,
    light: [96, 90],
    far: roofs('de', '#1f1606', '#ffd45a', 0),
    behind: moon(100, 118, 58, '#ffeeb0'),
    layers: [
      { svg: p('M150 206L70 250L36 380L20 590L420 590L410 370L372 246L290 206Z'), m: 'leather', color: '#43301c', puff: 34, fold: crease(120, 270, 74, 570, 12, 17) + crease(330, 270, 374, 570, -12, 17) + crease(290, 320, 306, 580, -6, 13) + crease(160, 320, 142, 580, 6, 13) },
      { svg: p('M172 230L262 228L282 380L268 590L166 590L152 380Z'), m: 'cloth', color: '#7a5e1c', puff: 16, fold: crease(216, 260, 216, 570, 0, 9), shine: curl(188, 320, 1, 80) + curl(246, 320, 1, 100) + curl(190, 400, 1, 80) + curl(246, 400, 1, 100) },
      { svg: p('M148 200L216 250L180 360L126 262Z') + p('M290 200L220 250L256 360L316 262Z'), m: 'fur', color: '#8f7450', puff: 14, fold: crease(150, 220, 180, 340, 6, 9) + crease(290, 220, 256, 340, -6, 9) },
      { svg: p('M70 256L30 350L42 440L100 452L128 424L104 392L116 318Z'), m: 'leather', color: '#4e3820', puff: 18, fold: crease(78, 280, 66, 420, -10, 11) + crease(56, 400, 116, 420, 4, 8) },
      { svg: p('M364 250L402 330L372 372L306 352L250 320L262 292L330 306Z'), m: 'leather', color: '#4e3820', puff: 17, fold: crease(364, 274, 366, 352, 8, 11) + crease(350, 330, 270, 304, 4, 9) },
      { svg: p('M260 284L226 280L214 300L222 326L252 330Z'), m: 'leather', color: '#1e1812', puff: 7, fold: crease(222, 296, 254, 298, 0, 4) + crease(222, 310, 252, 312, 0, 4) },
      { svg: chainPath([[232, 306], [228, 350], [196, 384], [150, 380], [112, 412]], 0.9), m: 'gold', puff: 3 },
      { svg: chainPath([[230, 320], [234, 384]], 0.9), m: 'gold', puff: 3 },
      { svg: p('M216 394L256 392L282 440C290 480 268 504 236 504C204 504 184 482 192 440Z') + p('M212 384L262 382L254 398L220 398Z'), m: 'leather', color: '#8a5a20', puff: 14, fold: crease(224, 398, 206, 470, 6, 7) + crease(238, 398, 238, 480, 0, 7) + crease(250, 398, 268, 470, -6, 7) },
      { svg: p('M220 118L176 130L166 186L190 222L222 234L256 220L276 182L266 128Z'), m: 'shadow', puff: 16 },
      { svg: p('M168 180L222 196L276 178L270 222L222 254L174 226Z'), m: 'cloth', color: '#6b1f18', puff: 9, fold: crease(176, 196, 266, 196, -10, 6) + crease(182, 218, 262, 214, -10, 6) },
      { svg: p('M98 142L160 112L286 108L350 136L280 150L222 156L160 152Z') + p('M158 128L170 52L200 62L224 48L252 60L276 50L288 124Z'), m: 'leather', color: '#33251a', puff: 13, fold: crease(190, 66, 180, 120, 4, 8) + crease(254, 64, 266, 118, -4, 8) },
      { svg: p('M160 110L286 104L288 122L158 128Z'), m: 'gold', puff: 4 },
    ],
    front: eyes(222, 172, '#ffe27a', 20, 1.05, 14) + star(236, 404, 16, '#fff3b8') + star(150, 380, 10, '#fff3b8') + star(224, 118, 12, '#fff3b8'),
    mist: 0.6,
  }),

  // A huge headsman's blade lies across the whole picture
  'silas-executioner': () => ({
    pal: LANTERN,
    light: [84, 120],
    far: roofs('ex', '#0c1730', '#ffc45a', 30),
    near: wall('ex', -1, 74, '#1f2745', '#0a1022'),
    behind: c(70, 118, 26, 'fill="#ffd98a"'),
    layers: [
      { svg: p('M236 196L148 240L100 360L70 590L430 590L412 370L366 250L300 200Z'), m: 'cloth', color: '#232b48', puff: 34, fold: crease(180, 260, 116, 570, 14, 17) + crease(210, 330, 188, 580, 8, 14) + crease(340, 260, 396, 570, -14, 17) + crease(300, 340, 330, 580, -8, 14) },
      { svg: p('M200 240L330 238L344 360L330 590L196 590L186 360Z'), m: 'leather', color: '#33262a', puff: 18, fold: crease(264, 260, 264, 560, 0, 10) + crease(204, 300, 330, 296, 8, 8) + crease(204, 420, 330, 416, 8, 8), shine: curl(230, 356, 1, 30) + curl(298, 356, 1, -30) },
      { svg: p('M160 230L216 220L228 270L190 312L124 322L118 276Z') + p('M314 220L362 236L402 280L392 326L330 306L302 268Z'), m: 'steel', color: '#5b6a88', puff: 13, fold: crease(136, 288, 214, 262, -8, 7) + crease(326, 262, 390, 298, -8, 7), shine: curl(172, 268, 0.8, -20) + curl(354, 270, 0.8, 30) },
      { svg: p('M-14 292L10 276L40 292L292 230L316 290L74 414L-14 452Z'), m: 'steel', color: '#a7b7cf', puff: 10, fold: crease(20, 338, 296, 256, 0, 10), shine: crease(-10, 440, 308, 288, 4, 9) },
      { svg: p('M286 224L304 218L326 290L306 296Z'), m: 'gold', puff: 5 },
      { svg: p('M306 236L442 190L446 212L316 266Z'), m: 'leather', color: '#5c3c20', puff: 7, fold: [0, 1, 2, 3, 4].map((i) => crease(330 + i * 22, 230 - i * 7, 336 + i * 22, 252 - i * 7, 0, 4)).join('') },
      { svg: p('M390 290L410 240L386 200L354 208L350 236L364 262L352 300Z'), m: 'leather', color: '#33262a', puff: 12, fold: crease(394, 280, 374, 214, 0, 8) },
      { svg: p('M150 306L126 350L148 372L184 356L206 316L196 296Z'), m: 'leather', color: '#33262a', puff: 12, fold: crease(140, 346, 196, 316, 0, 8) },
      { svg: p('M264 66L214 96L194 160L206 222L264 252L322 222L332 158L314 96Z'), m: 'cloth', color: '#2b3558', puff: 22, fold: crease(260, 72, 214, 200, -18, 12) + crease(268, 72, 314, 200, 18, 12) },
      { svg: p('M264 108L232 130L222 172L236 212L264 230L292 212L304 170L296 130Z'), m: 'bone', color: '#b9a98a', puff: 13, fold: crease(264, 112, 264, 226, 0, 5) + crease(232, 196, 296, 196, 4, 4) + line('M242 190L242 204M254 192L254 208M274 192L274 208M286 190L286 204', 2.5) },
      { svg: p('M228 154L260 164L256 178L234 174ZM300 154L268 164L272 178L294 174Z'), m: 'shadow', puff: 3 },
    ],
    front: c(246, 168, 3.6, 'fill="#ffd27a"') + c(282, 168, 3.6, 'fill="#ffd27a"') + star(60, 330, 24, '#fff4d8'),
    mist: 0.8,
  }),

  // Veiled, holding a soul shut with chain and lock
  'silas-soul-sealer': () => ({
    pal: TOXIC,
    light: [216, 330],
    far: roofs('se', '#141a08', '#e6f06a', 30),
    behind: c(216, 160, 116, 'fill="none" stroke="#c9b53a" stroke-width="3"') + c(216, 160, 102, 'fill="none" stroke="#c9b53a" stroke-width="1.5"') + Array.from({ length: 12 }, (_, i) => g(p('M-3 -102L3 -102L0 -116Z', 'fill="#e8d860"'), `translate(216 160) rotate(${i * 30})`)).join(''),
    layers: [
      { svg: p('M216 200L150 238L104 340L70 590L362 590L328 340L282 238Z'), m: 'silk', color: '#5a5220', puff: 32, fold: crease(160, 260, 106, 570, 12, 16) + crease(190, 280, 164, 580, 8, 14) + crease(242, 280, 268, 580, -8, 14) + crease(272, 260, 326, 570, -12, 16) },
      { svg: p('M150 238L84 268L22 230L6 252L40 316L104 344L176 300Z') + p('M282 238L348 268L410 230L426 252L392 316L328 344L256 300Z'), m: 'silk', color: '#8c6d1e', puff: 17, fold: crease(150, 262, 50, 270, 14, 11) + crease(156, 286, 60, 306, 14, 10) + crease(282, 262, 382, 270, -14, 11) + crease(276, 286, 372, 306, -14, 10) },
      { svg: p('M8 234L36 222L44 244L22 258Z') + p('M424 234L396 222L388 244L410 258Z'), m: 'leather', color: '#1e1c14', puff: 5 },
      { svg: p('M216 82C176 86 154 118 154 160L138 280L176 256L216 304L256 256L294 280L278 160C278 118 256 86 216 82Z'), m: 'silk', color: '#c9b98a', puff: 20, fold: crease(200, 96, 164, 260, -10, 11) + crease(216, 96, 216, 296, 0, 10) + crease(232, 96, 268, 260, 10, 11) },
      { svg: p('M156 146L276 146L274 164L158 164Z') + p('M166 146L174 110L190 134L216 92L242 134L258 110L266 146Z'), m: 'gold', puff: 5, fold: c(216, 154, 5) + c(184, 154, 4) + c(248, 154, 4) },
      { svg: chainPath([[26, 246], [90, 306], [160, 344], [216, 354]], 1.05) + chainPath([[406, 246], [342, 306], [272, 344], [216, 354]], 1.05), m: 'steel', color: '#b09c58', puff: 3 },
      { svg: line('M184 344L184 318A32 32 0 0 1 248 318L248 344', 13), m: 'steel', color: '#a8a68a', puff: 5 },
      { svg: p('M162 340L270 340L276 416L216 446L156 416Z'), m: 'gold', color: '#b3842a', puff: 11, shine: curl(184, 398, 0.8, 50) + curl(248, 398, 0.8, -50) },
      { svg: c(216, 376, 13) + p('M209 380L223 380L228 414L204 414Z'), m: 'shadow', puff: 3 },
    ],
    front: c(216, 376, 7, 'fill="#f2ff8a"') + p('M213 380L219 380L222 408L210 408Z', 'fill="#e2f05a"') + p('M216 360C190 330 206 320 196 296C222 310 218 330 228 318C240 338 232 350 216 360Z', 'fill="#e8f56a" opacity=".5"'),
    mist: 0.9,
    embers: 0.8,
  }),

  // The boss: a gilded faceless mask inside a wheel of knives
  'silas-nameless': () => ({
    pal: AMBER,
    light: [216, 150],
    far: roofs('na', '#1d1505', '#ffd45a', 60),
    behind: c(216, 190, 100, 'fill="#ffe08a" opacity=".6"') + c(216, 190, 150, 'fill="none" stroke="#ffcf4a" stroke-width="2.5"'),
    layers: [
      ...[-104, -78, -52, -26, 0, 26, 52, 78, 104].flatMap((a, i) => {
        const r = (a * Math.PI) / 180;
        return blade(216 + Math.sin(r) * 96, 196 - Math.cos(r) * 96, i % 2 ? 0.62 : 0.74, a, 130, 13);
      }),
      { svg: p('M170 246L78 290L20 420L-6 590L438 590L412 420L354 290L262 246Z'), m: 'cloth', color: MUSTARD, puff: 34, fold: crease(120, 300, 30, 570, 18, 18) + crease(150, 340, 104, 580, 12, 15) + crease(312, 300, 402, 570, -18, 18) + crease(282, 340, 328, 580, -12, 15) },
      { svg: p('M168 252L264 252L286 370L270 590L162 590L146 370Z'), m: 'leather', color: '#231f28', puff: 18, fold: crease(216, 280, 216, 560, 0, 8), shine: curl(186, 330, 1.1, 40) + curl(246, 330, 1.1, -40) + curl(186, 410, 1.1, 40) + curl(246, 410, 1.1, -40) },
      { svg: p('M160 240L216 276L272 240L342 268L330 316L262 306L216 346L170 306L102 316L90 268Z'), m: 'cloth', color: SAND, puff: 16, fold: crease(120, 280, 200, 316, 10, 10) + crease(312, 280, 232, 316, -10, 10) + crease(150, 260, 212, 300, 8, 8) + crease(282, 260, 220, 300, -8, 8) },
      { svg: p('M88 266L140 254L134 312L92 338L62 320Z') + p('M344 266L292 254L298 312L340 338L370 320Z'), m: 'gold', color: '#8e6722', puff: 8, fold: curl(102, 298, 0.9, -30) + curl(330, 298, 0.9, 30) },
      { svg: p('M216 88L162 116L146 180L158 246L216 280L274 246L286 180L270 116Z'), m: 'cloth', color: '#2c2733', puff: 20, fold: crease(212, 94, 166, 230, -16, 11) + crease(220, 94, 266, 230, 16, 11) },
      { svg: p('M216 122L182 142L174 188L188 232L216 254L244 232L258 188L250 142Z'), m: 'gold', color: '#d09a34', puff: 13, fold: crease(216, 126, 216, 250, 0, 4) + crease(184, 178, 212, 186, 3, 8) + crease(248, 178, 220, 186, -3, 8) + crease(196, 224, 236, 224, 3, 3), shine: curl(198, 156, 0.6, 60) + curl(234, 156, 0.6, 120) },
      { svg: p('M150 372L282 372L284 396L148 396Z') + p('M216 362L238 384L216 408L194 384Z'), m: 'gold', puff: 6 },
      ...blade(100, 420, 1.1, 28, 150, 11),
      ...blade(332, 420, 1.1, -28, 150, 11),
      { svg: p('M84 398L116 392L124 420L104 440L80 428Z') + p('M348 398L316 392L308 420L328 440L352 428Z'), m: 'leather', color: '#1c1920', puff: 7, fold: crease(86, 410, 120, 404, 0, 4) + crease(88, 424, 120, 418, 0, 4) + crease(346, 410, 312, 404, 0, 4) + crease(344, 424, 312, 418, 0, 4) },
    ],
    front: p('M184 180L212 188L206 194L188 188ZM248 180L220 188L226 194L244 188Z', 'fill="#fffbd0"') + star(216, 384, 14, '#fff3b8') + star(216, 26, 18, '#fff6d0'),
    mist: 0.6,
    embers: 0.9,
  }),

  // A door left ajar: the target has not noticed the hand
  'silas-backdoor': () => ({
    pal: LANTERN,
    light: [250, 200],
    near: `<rect x="-10" y="-10" width="460" height="600" fill="#1b2442"/>` + Array.from({ length: 19 }, (_, r) => line(`M0 ${r * 32}L432 ${r * 32}`, 2, '#0a0f20') + Array.from({ length: 8 }, (_, k) => line(`M${k * 62 + (r % 2) * 31} ${r * 32}l0 32`, 2, '#0a0f20')).join('')).join(''),
    behind: p('M168 96L330 70L330 590L168 590Z', 'fill="#b8641c"') + p('M190 120L318 100L318 590L190 590Z', 'fill="#ffcf85"'),
    layers: [
      { svg: p('M148 80L166 80L166 590L148 590Z') + p('M334 50L354 48L354 590L334 590Z') + p('M140 66L362 34L362 56L140 86Z'), m: 'wood', color: '#5a3a22', puff: 6 },
      // the target, from behind
      { svg: p('M262 230L214 262L190 370L182 590L344 590L336 370L312 262Z'), m: 'cloth', color: '#5b2430', puff: 24, fold: crease(236, 270, 212, 570, 8, 13) + crease(262, 270, 262, 580, 0, 13) + crease(290, 270, 314, 570, -8, 13) },
      { svg: p('M262 146C236 148 222 170 224 200L232 238L262 252L292 238L300 200C302 170 288 148 262 146Z'), m: 'hair', color: '#4b3226', puff: 13, fold: crease(250, 152, 242, 236, -6, 7) + crease(274, 152, 282, 236, 6, 7) },
      // the open door in front
      { svg: p('M-10 20L150 78L150 590L-10 590Z'), m: 'wood', color: '#3f3038', puff: 10, fold: crease(40, 40, 40, 590, 0, 7) + crease(84, 56, 84, 590, 0, 7) + crease(122, 70, 122, 590, 0, 6) },
      { svg: p('M-10 150L150 176L150 196L-10 174Z') + p('M-10 430L150 430L150 450L-10 454Z') + c(134, 330, 8), m: 'steel', color: '#56607c', puff: 4 },
      // the hand
      { svg: p('M-14 372L70 300L132 268L148 296L96 344L10 440L-14 452Z'), m: 'cloth', color: '#33487a', puff: 16, fold: crease(10, 400, 120, 288, 6, 11) + crease(20, 366, 100, 300, -4, 8) },
      { svg: p('M106 276L138 256L156 288L126 312Z'), m: 'leather', color: '#7a5418', puff: 6, shine: curl(131, 284, 0.5, -30) },
      ...blade(168, 262, 0.9, 62, 130, 11),
      { svg: p('M136 256L168 240L186 256L180 280L152 290Z'), m: 'leather', color: BLACK, puff: 7, fold: crease(150, 252, 182, 262, 0, 4) + crease(148, 266, 180, 274, 0, 4) },
    ],
    front: star(270, 208, 18, '#fffbe8'),
    mist: 0.6,
    embers: 0.4,
  }),

  // The cloak is still falling, but nobody is in it
  'silas-vanish': () => ({
    pal: MOON,
    light: [216, 96],
    far: roofs('va', '#0a142e', '#ffc45a', 90),
    near: wall('va', 1, 70, '#17213f', '#080e20') + wall('va', -1, 70, '#17213f', '#080e20'),
    behind: moon(216, 180, 104),
    layers: [
      { svg: p('M216 84L168 116L150 184L166 232L104 256L70 330L88 372L54 420L104 412L120 470L158 420L196 500L222 424L262 486L278 416L326 458L330 398L380 404L344 356L366 312L324 252L268 232L284 184L266 116Z'), m: 'cloth', color: '#2c4274', puff: 26, fold: crease(160, 250, 100, 400, 14, 14) + crease(188, 260, 152, 420, 10, 13) + crease(216, 260, 204, 470, 4, 13) + crease(244, 260, 268, 450, -8, 13) + crease(274, 250, 330, 390, -14, 14) + crease(212, 92, 170, 214, -16, 10) + crease(222, 92, 262, 214, 16, 10) },
      { svg: p('M216 116L186 144L178 190L194 226L216 240L240 226L254 190L248 144Z'), m: 'shadow', color: '#0d1c3c', puff: 14 },
      { svg: p('M160 230L216 256L272 230L282 254L216 284L150 254Z'), m: 'leather', color: '#54401f', puff: 7, shine: curl(188, 252, 0.6, 20) + curl(244, 252, 0.6, -20) },
      { svg: p('M216 262L230 276L216 294L202 276Z'), m: 'gold', puff: 4 },
      ...[[84, 150, 0.8, -16], [356, 130, 0.9, 18], [48, 262, 0.55, 8], [384, 252, 0.6, -10], [330, 208, 0.45, 12]].map(([x, y, s, a]): Layer => ({ svg: g(p('M0 6C-14 -14 -34 -26 -58 -20L-44 -10L-54 -2L-36 2L-38 10L-14 14L0 26L14 14L38 6L34 -2L52 -10L40 -16L52 -30C30 -30 12 -14 0 6Z'), `translate(${x} ${y}) rotate(${a}) scale(${s})`), m: 'fur', color: '#1c2a50', puff: 6 })),
    ],
    front: p('M196 216C176 180 216 176 206 146C230 158 236 186 226 200C240 196 236 216 216 228Z', 'fill="#8cc6ff" opacity=".45"'),
    mist: 1,
    embers: 0.7,
  }),

  // Acid eats a thick book
  'silas-acid': () => ({
    pal: TOXIC,
    light: [120, 90],
    far: roofs('ac', '#141a08', '#e6f06a', 20),
    layers: [
      { svg: p('M-10 430L442 416L442 590L-10 590Z'), m: 'wood', color: '#4a3a1c', puff: 14, fold: crease(0, 470, 432, 462, 4, 8) + crease(0, 520, 432, 516, 4, 8) },
      { svg: p('M34 372L214 416L400 366L404 392L216 452L30 398Z'), m: 'leather', color: '#6b3a1a', puff: 8, shine: line('M44 386L206 428M228 428L392 378', 2.5) },
      { svg: p('M42 356L214 404L392 350L396 374L216 432L38 384Z'), m: 'paper', color: '#bfae78', puff: 5, fold: line('M44 366L214 414L394 360M42 374L215 422L394 367', 1.6) },
      { svg: p('M40 356C70 300 160 300 214 356L214 408C160 366 90 366 40 382Z'), m: 'paper', puff: 14, fold: line('M72 340C110 326 150 332 190 356M66 356C108 342 150 348 190 372', 3) },
      { svg: p('M214 356L238 336L250 350L270 322L292 340L306 316L330 326L344 306L372 322L394 350L394 376C340 356 268 366 214 408Z'), m: 'paper', color: '#d6c88e', puff: 12, fold: crease(236, 372, 300, 346, -4, 5) },
      { svg: p('M226 350L246 344L254 358L272 334L290 348L308 326L330 336L346 318L364 334L350 352L324 350L300 368L276 362L246 384Z'), m: 'shadow', color: '#3a4408', puff: 5 },
      // tilted flask, top right, pouring
      { svg: g(p('M-17 -84L17 -84L17 -30C52 -14 64 16 58 48C50 82 -50 82 -58 48C-64 16 -52 -14 -17 -30Z') + p('M-24 -94L24 -94L22 -82L-22 -82Z'), 'translate(330 132) rotate(-128)'), m: 'silk', color: '#4d6414', puff: 13, shine: g(line('M-42 40C-46 16 -34 0 -22 -8', 6), 'translate(330 132) rotate(-128)') },
      { svg: p('M416 60L442 52L442 178L404 170L372 150L376 122L392 100L372 88L380 70Z'), m: 'leather', color: '#3a3022', puff: 12, fold: crease(384, 80, 436, 86, 0, 6) + crease(388, 110, 436, 112, 0, 6) + crease(380, 138, 436, 142, 0, 6) },
    ],
    front:
      g(line('M-17 -84L17 -84L17 -30C52 -14 64 16 58 48C50 82 -50 82 -58 48C-64 16 -52 -14 -17 -30Z', 3, '#e9f7a0') + p('M-17 -84L17 -84L17 -30C44 -18 40 10 12 30C-14 48 -40 40 -56 20C-54 -6 -40 -22 -17 -30Z', 'fill="#c8dc2e" opacity=".8"'), 'translate(330 132) rotate(-128)') +
      p('M250 194C262 196 268 206 270 222C274 262 268 296 272 336C284 356 260 366 254 350C250 300 260 250 248 214Z', 'fill="#e6f64a"') +
      p('M236 366C262 344 286 366 312 348C330 340 346 336 352 340C330 356 300 372 276 372C262 380 246 388 236 384Z', 'fill="#dcee3a" opacity=".9"') +
      [[226, 322, 5], [300, 306, 6], [322, 288, 4], [240, 296, 4], [290, 268, 3], [214, 290, 3]].map(([x, y, r]) => c(x, y, r, 'fill="#f4ffa0"')).join('') +
      line('M246 330C226 300 250 282 232 250M316 316C336 286 312 270 330 244', 3, '#9db030') + star(262, 344, 26, '#fbffd0'),
    mist: 0.5,
    embers: 0.7,
  }),

  // A name crossed out, pinned to the table
  'silas-contract': () => ({
    pal: AMBER,
    light: [80, 110],
    near: `<rect x="-10" y="-10" width="460" height="600" fill="#4a3014"/>` + [0, 1, 2, 3, 4].map((i) => line(`M${i * 100 - 10} -10L${i * 104 - 20} 590`, 5, '#1c1006') + line(`M${i * 100 + 36} 0C${i * 100 + 50} 200 ${i * 100 + 22} 380 ${i * 100 + 40} 590`, 1.8, '#2c1a0a')).join(''),
    layers: [
      { svg: g(p('M-120 -180L-60 -174L10 -184L118 -176L124 -60L116 40L126 176L40 184L-20 176L-122 182L-116 60L-126 -40Z'), 'translate(222 262) rotate(7)'), m: 'paper', puff: 7, fold: g([-96, -78, 66, 88, 110].map((y, i) => line(`M-88 ${y}C-50 ${y - 5} -20 ${y + 5} 20 ${y}S70 ${y - 4} ${i % 2 ? 58 : 88} ${y}`, 4)).join(''), 'translate(222 262) rotate(7)') },
      { svg: g(p('M-120 182L-60 178L-104 128L-122 120Z'), 'translate(222 262) rotate(7)'), m: 'paper', color: '#a8925e', puff: 5 },
      // the target's portrait: a helm
      { svg: g(p('M-40 -6C-44 -62 44 -62 40 -6L34 32L0 48L-34 32Z'), 'translate(226 246) rotate(7) scale(1.4)'), m: 'steel', color: '#4a4c5c', puff: 8, fold: g(line('M-30 -4L30 -4', 6) + line('M0 -4L0 40M-14 14L-14 30M14 14L14 30', 3), 'translate(226 246) rotate(7) scale(1.4)') },
      { svg: p('M276 372C300 356 334 368 336 396C342 424 316 442 292 434C266 438 250 412 260 392C262 382 268 376 276 372Z'), m: 'flesh', color: '#a01c18', puff: 9, fold: p('M298 382L306 398L322 400L310 412L314 426L298 418L282 426L286 412L274 400L290 398Z', 'fill="none" stroke="#fff" stroke-width="3"') },
      { svg: p('M44 214L88 214L90 330L42 330Z') + p('M46 220C40 250 50 256 48 280L58 224Z'), m: 'bone', color: '#d9c691', puff: 10 },
      { svg: e(66, 334, 46, 13), m: 'gold', puff: 6 },
      ...blade(238, 92, 0.95, 188, 84, 13),
    ],
    front: line('M172 196L282 304M280 192L172 306', 8, '#c8201c') + flame(66, 214, 0.52, '#ffb03a', '#fffbe0') + star(230, 168, 16, '#fff8dc'),
    mist: 0.1,
    embers: 0.5,
  }),

  // One lantern, and more eyes than it can count
  'silas-dark-alley': () => ({
    pal: LANTERN,
    light: [286, 176],
    far: p('M-10 -10L442 -10L442 440L-10 440Z', 'fill="#1d427a" opacity=".85"') + moon(196, 150, 26, '#e2efff') + p('M150 440L150 290L170 262L196 300L196 250L224 226L250 256L250 300L282 280L282 440Z', 'fill="#0f1f42"') + `<rect x="212" y="280" width="9" height="14" fill="#ffc45a"/><rect x="166" y="320" width="8" height="12" fill="#ffc45a"/>`,
    near:
      wall('al', 1, 158, '#26325a', '#0b1126') + wall('al', -1, 152, '#6a4634', '#22141a') +
      p('M158 440L280 440L450 600L-20 600Z', 'fill="#202a4e"') + line('M176 458L270 458M150 484L298 484M112 520L330 520M60 562L380 562M216 440L212 600M190 440L96 600M246 440L340 600', 2.2, '#0b1126') +
      p('M196 470L250 470L300 560L160 560Z', 'fill="#ffb545" opacity=".35"') +
      p('M34 210L84 226L84 330L34 336Z', 'fill="#080c1a"') + line('M34 210L84 226L84 330L34 336ZM59 218L59 333M34 272L84 276', 4, '#4a3a2c'),
    layers: [
      { svg: line('M-10 96C120 150 300 132 442 70', 3), m: 'leather', puff: 2 },
      { svg: p('M96 124L150 134L146 212L122 190L98 206Z') + p('M176 136L226 134L222 196L200 182L180 200Z'), m: 'cloth', color: MUSTARD, puff: 8, fold: crease(112, 130, 110, 196, 3, 6) + crease(134, 134, 136, 200, -3, 6) + crease(200, 140, 200, 184, 0, 6) },
      { svg: p('M442 98L326 118L326 126L442 114Z') + line('M330 122C318 122 306 124 306 134M360 116C352 140 380 150 420 146', 5), m: 'steel', color: '#4e5568', puff: 4 },
      cage(306, 186, 1),
      { svg: p('M-10 590L-10 420L40 400L62 440L78 590Z'), m: 'wood', color: '#3b2b22', puff: 14, fold: crease(10, 430, 14, 590, 0, 6) + crease(40, 420, 48, 590, 0, 6) },
      { svg: p('M352 590L346 470L372 440L442 432L442 590Z'), m: 'wood', color: '#5a3b24', puff: 12, fold: crease(350, 490, 440, 474, 0, 7) + crease(350, 540, 440, 530, 0, 7) + crease(394, 440, 398, 590, 0, 6) },
      { svg: p('M196 470L186 420L196 376L190 350L206 326L224 324L238 348L234 374L248 420L240 470Z'), m: 'cloth', color: '#1c2544', puff: 12, fold: crease(206, 380, 200, 464, 2, 6) + crease(226, 380, 230, 464, -2, 6) },
    ],
    front: lampLight(306, 186, 1) + eyes(214, 350, '#ffd98a', 6, 0.5, 12) + eyes(60, 262, '#ffd98a', 9, 0.75, 14) + eyes(116, 372, '#ffc860', 7, 0.55, 14) + eyes(400, 330, '#ffc860', 8, 0.65, 14) + rain('al', '#9cc0ff', 26),
    mist: 1,
    embers: 0.3,
  }),

  // A pretty little bottle that should never have been in the deck
  'token-poison': () => ({
    pal: TOXIC,
    light: [140, 90],
    far: roofs('tp', '#12180a', '#e6f06a', 60),
    behind: c(216, 250, 140, 'fill="none" stroke="#c8d83a" stroke-width="2"'),
    layers: [
      { svg: p('M-10 440L442 440L442 590L-10 590Z'), m: 'stone', color: '#3f4426', puff: 12, fold: crease(0, 480, 432, 484, 0, 7) + crease(150, 446, 110, 590, 0, 6) + crease(300, 446, 340, 590, 0, 6) },
      { svg: p('M190 128L242 128L242 196L300 244L322 330L296 420L252 452L180 452L136 420L110 330L132 244L190 196Z'), m: 'silk', color: '#5a7414', puff: 20, fold: crease(132, 250, 216, 330, 0, 5) + crease(300, 250, 216, 330, 0, 5) + crease(216, 330, 216, 450, 0, 5), shine: crease(142, 262, 124, 332, -4, 7) + crease(198, 140, 198, 192, 0, 5) },
      { svg: p('M182 178L250 178L254 200L178 200Z') + p('M184 122L248 122L250 138L182 138Z') + p('M106 326L132 330L150 412L136 424ZM326 326L300 330L282 412L296 424Z'), m: 'gold', puff: 5 },
      // skull stopper
      { svg: p('M216 48C184 48 172 72 178 94L190 104L192 124L240 124L242 104L254 94C260 72 248 48 216 48Z'), m: 'bone', puff: 11, fold: line('M208 110L208 124M216 110L216 124M224 110L224 124', 2.5) },
      { svg: p('M188 82L208 86L204 100L190 98ZM244 82L224 86L228 100L242 98ZM216 98L221 108L211 108Z'), m: 'shadow', puff: 3 },
    ],
    front: p('M124 300C160 284 200 316 240 300C270 290 296 296 310 304L320 330L296 418L252 450L180 450L136 418L112 330Z', 'fill="#b9d024" opacity=".5"') + line('M190 128L190 196L132 244L110 330L136 420L180 452L252 452L296 420L322 330L300 244L242 196L242 128', 2.6, '#e9f7a0') + c(200, 92, 3, 'fill="#e6f65a"') + c(232, 92, 3, 'fill="#e6f65a"') + [[180, 390, 6], [232, 400, 5], [256, 312, 4], [170, 292, 4], [214, 216, 3], [206, 372, 3]].map(([x, y, r]) => c(x, y, r, 'fill="#f6ffb0" opacity=".8"')).join(''),
    mist: 0.7,
    embers: 0.6,
  }),
};
