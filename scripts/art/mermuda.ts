// Mermuda's deck: a cult of three under a red eclipse. Black robes, bone masks, dead candles, the triangle.
// Lore cards lean cold violet, Entropy cards red or toxic gold.
import { c, crease, e, eyes, fist, g, limb, line, move, p, star, type Layer, type Palette, type Scene } from './kit';

const RED: Palette = { sky: ['#08050d', '#5a0d1c', '#12060d'], glow: '#ff4a4f', light: '#ffe3d6', dark: '#14060d' };
const VIOLET: Palette = { sky: ['#070714', '#33246e', '#0b0a1e'], glow: '#9a7bff', light: '#eee6ff', dark: '#0d0a20' };
const COLD: Palette = { sky: ['#050a16', '#1f3a74', '#080c1e'], glow: '#7aa8ff', light: '#e6f0ff', dark: '#080d1f' };
const TOXIC: Palette = { sky: ['#0b0a04', '#4c4a12', '#100e05'], glow: '#e6d23a', light: '#fdfbdc', dark: '#141205' };
const EMBER: Palette = { sky: ['#0a0509', '#6e2412', '#120707'], glow: '#ff8038', light: '#ffeccb', dark: '#180909' };

const eclipse = (x: number, y: number, r: number, ring = '#ff5a4f', core = '#0a0409'): string =>
  c(x, y, r + 9, `fill="${ring}"`) + c(x, y, r + 3, 'fill="#ffe3c8"') + c(x, y, r, `fill="${core}"`);
const spires = p('M0 576L0 330L20 270L40 330L46 380L70 380L84 300L98 380L120 420L120 576Z M432 576L432 300L408 230L386 300L380 360L352 360L340 310L326 372L306 430L306 576Z', 'fill="#16070f"') + p('M120 576L120 440C180 420 250 424 306 440L306 576Z', 'fill="#1d0a13"');
const coldSpires = spires.replaceAll('#16070f', '#0c0b20').replaceAll('#1d0a13', '#13112c');
/** Glowing outline of the cult's triangle. */
const tri = (x: number, y: number, r: number, w: number, color: string, turn = 0): string =>
  g(p(`M0 ${-r}L${r * 0.92} ${r * 0.6}L${-r * 0.92} ${r * 0.6}Z`, `fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="miter"`), `translate(${x} ${y}) rotate(${turn})`);
const gem = (x: number, y: number, r: number): Layer => ({
  svg: p(`M${x} ${y - r}L${x + r} ${y + r * 0.72}L${x - r} ${y + r * 0.72}ZM${x} ${y - r * 0.45}L${x - r * 0.52} ${y + r * 0.44}L${x + r * 0.52} ${y + r * 0.44}Z`, 'fill-rule="evenodd"'),
  m: 'gold',
  puff: 4,
});
const flip = (layers: Layer[]): Layer[] => move(layers, 'translate(432 0) scale(-1 1)');
/** A jagged crack or bolt through points. */
const bolt = (pts: string, w: number, color: string): string => p(`M${pts}`, `fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="miter"`);
const card = (x: number, y: number, s: number, turn: number, color = '#d9ccb0'): Layer => ({
  svg: g(p('M-26 -38L26 -38L26 38L-26 38Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
  m: 'paper',
  color,
  fold: g(p('M0 -22L17 14L-17 14Z', 'fill="none" stroke="#fff" stroke-width="4"'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
});
const raven = (x: number, y: number, s: number, turn = 0): Layer[] =>
  move(
    [
      { svg: p('M-10 6L-60 -40L-110 -54L-150 -40L-134 -26L-146 -16L-122 -8L-128 4L-102 8L-104 20L-78 18L-74 30L-46 24L-8 26Z'), m: 'hair', color: '#2a2740', puff: 9, fold: crease(-20, 8, -140, -36, 8, 7) + crease(-24, 14, -124, -6, 6, 6) + crease(-22, 20, -100, 14, 4, 5) },
      { svg: p('M10 0L40 -58L84 -96L132 -104L122 -86L138 -80L116 -66L126 -56L100 -46L106 -34L78 -28L80 -14L50 -10L18 18Z'), m: 'hair', color: '#332f4e', puff: 9, fold: crease(22, 4, 124, -92, -8, 7) + crease(26, 8, 116, -58, -6, 6) + crease(28, 12, 98, -36, -4, 5) },
      { svg: p('M-34 -14L-62 -8L-36 0C-26 16 0 26 26 34L74 66L66 44L88 48L48 22C30 0 6 -18 -18 -22Z'), m: 'hair', color: '#262338', puff: 10 },
    ],
    `translate(${x} ${y}) rotate(${turn}) scale(${s})`
  );

export const ART: Record<string, () => Scene> = {
  // ① The sage who sees: an eye opens in the sky over one who lifts both hands to it
  'token-mer-see': () => ({
    pal: VIOLET,
    light: [216, 190],
    far: coldSpires,
    behind: tri(216, 210, 186, 5, '#b49bff') + [...Array(18)].map((_, i) => g(p('M-2.5 -150L2.5 -150L0 -196Z', 'fill="#cbbaff"'), `translate(216 210) rotate(${i * 20})`)).join(''),
    layers: [
      { svg: p('M58 212C110 120 322 120 374 212C322 306 110 306 58 212Z'), m: 'bone', color: '#d9d3ea', puff: 30, fold: bolt('70 212L104 206L122 216L140 210', 2.5, '#fff') + bolt('364 212L330 220L312 210L296 216', 2.5, '#fff') + bolt('112 176L134 188L142 200', 2, '#fff') + bolt('318 250L300 238L290 236', 2, '#fff') },
      { svg: c(216, 210, 62), m: 'glass', color: '#6a3fe0', puff: 22 },
      { svg: p('M44 214C104 96 328 96 388 214C326 146 106 146 44 214Z'), m: 'flesh', color: '#4a3570', puff: 14, fold: crease(80, 178, 352, 178, -46, 9) },
      { svg: p('M44 212C106 280 326 280 388 212C328 330 104 330 44 212Z'), m: 'flesh', color: '#3d2c60', puff: 14, fold: crease(90, 256, 342, 256, 40, 9) },
      { svg: p('M150 576L166 500L108 420L92 366L112 362L132 408L188 452L198 424L216 408L234 424L244 452L300 408L320 362L340 366L324 420L266 500L282 576Z'), m: 'cloth', color: '#3a2c5c', puff: 13, fold: crease(200, 470, 184, 576, 4, 9) + crease(232, 470, 248, 576, -4, 9) + crease(124, 418, 186, 474, -4, 8) + crease(308, 418, 246, 474, 4, 8) },
    ],
    front: p('M216 150C232 180 232 240 216 270C200 240 200 180 216 150Z', 'fill="#120824"') + c(216, 210, 60, 'fill="none" stroke="#d7c8ff" stroke-width="3"') + c(194, 186, 9, 'fill="#fff"') + star(102, 352, 15, '#efe6ff') + star(330, 352, 15, '#efe6ff'),
    mist: 0.8,
  }),

  // ② The sage who devours: the hood is all mouth, and cards fall into it
  'token-mer-devour': () => {
    const fang = (a: number, len: number, w: number): string => g(p(`M${-w} -100L${w} -100L0 ${-100 + len}Z`), `translate(216 236) scale(.84 1.14) rotate(${a})`);
    return {
      pal: RED,
      light: [216, 60],
      far: spires,
      behind: eclipse(216, 120, 118),
      layers: [
        { svg: p('M216 30L310 96L372 220L388 380L420 590L12 590L44 380L60 220L122 96Z'), m: 'cloth', color: '#3a2034', puff: 30, fold: crease(206, 44, 96, 250, -20, 16) + crease(226, 44, 336, 250, 20, 16) + crease(82, 260, 60, 580, 10, 18) + crease(350, 260, 372, 580, -10, 18) + crease(130, 390, 112, 590, 4, 14) + crease(302, 390, 320, 590, -4, 14) },
        { svg: p('M216 92C290 110 326 180 320 250C314 330 270 372 216 392C162 372 118 330 112 250C106 180 142 110 216 92Z'), m: 'flesh', color: '#8c2430', puff: 16, fold: [...Array(14)].map((_, i) => { const a = (i / 14) * 6.283; return crease(216 + Math.sin(a) * 104, 240 - Math.cos(a) * 148, 216 + Math.sin(a) * 84, 240 - Math.cos(a) * 116, 2, 6); }).join('') },
        { svg: p('M216 122C270 138 300 190 296 246C292 312 258 348 216 364C174 348 140 312 136 246C132 190 162 138 216 122Z'), m: 'shadow', color: '#1c0308', puff: 30 },
        card(196, 206, 0.8, -24, '#cdbfa6'),
        card(244, 268, 0.55, 28, '#a38d80'),
        { svg: [...Array(16)].map((_, i) => fang(i * 22.5, i % 2 ? 34 : 50, i % 2 ? 11 : 14)).join(''), m: 'bone', color: '#e6d8bc', puff: 6 },
        card(120, 74, 0.86, -38),
        card(306, 62, 0.74, 24),
      ],
      front: c(216, 262, 22, 'fill="#ff3a3a" opacity=".55"') + eyes(216, 88, '#ff7a5c', 32, 1.1, 20),
      mist: 0.5,
    };
  },

  // ③ The sage who steps out: a figure walks through a broken triangular mirror
  'token-mer-step': () => ({
    pal: VIOLET,
    light: [226, 190],
    far: coldSpires,
    behind: p('M216 34L366 440L66 440Z', 'fill="#c9b6ff" opacity=".85"') + p('M216 90L330 420L102 420Z', 'fill="#fff" opacity=".6"'),
    layers: [
      { svg: p('M216 6L396 462L36 462ZM216 70L88 430L344 430Z', 'fill-rule="evenodd"'), m: 'gold', color: '#8f7440', puff: 8, fold: line('M216 38L66 446L366 446Z', 3) },
      { svg: p('M88 430L150 256L172 322L134 368L160 430Z') + p('M344 430L300 306L276 352L306 392L284 430Z'), m: 'glass', color: '#8f7bd8', puff: 5 },
      { svg: p('M196 168C150 196 120 260 70 300C116 300 132 290 150 280C136 330 104 372 62 400C120 398 166 360 190 300Z'), m: 'hair', color: '#cfc8e6', puff: 9, fold: crease(186, 200, 88, 298, 14, 8) + crease(184, 240, 84, 396, 18, 8) },
      { svg: p('M196 214L160 330L120 470L96 566L176 552L216 440L262 520L262 590L336 574L322 470L296 340L262 218Z'), m: 'cloth', color: '#3b2f5e', puff: 20, fold: crease(200, 250, 130, 540, 12, 14) + crease(226, 260, 214, 440, 8, 12) + crease(252, 250, 312, 560, -10, 14) + crease(240, 330, 282, 560, -6, 11) },
      { svg: p('M216 420L268 520L262 576L206 576L200 500Z'), m: 'leather', color: '#3b2836', puff: 10, fold: crease(206, 520, 262, 530, 4, 6) },
      { svg: p('M176 236L228 206L286 236L306 300L260 290L228 330L198 290L160 300Z'), m: 'cloth', color: '#54427c', puff: 12, fold: crease(190, 240, 178, 292, 4, 8) + crease(228, 230, 228, 318, 4, 8) + crease(270, 240, 284, 288, -4, 8) },
      { svg: limb([288, 262, 18], [330, 320, 14], [312, 372, 10]), m: 'cloth', color: '#4a3a72', puff: 9, fold: crease(290, 270, 322, 330, 6, 7) },
      { svg: fist(308, 384, 0.85, 20), m: 'bone', puff: 5 },
      { svg: p('M232 98C196 110 178 146 180 184C184 212 202 230 232 240C262 228 276 206 276 178C274 142 262 112 232 98Z'), m: 'cloth', color: '#4b3b74', puff: 15, fold: crease(228, 106, 190, 190, -10, 9) + crease(238, 106, 268, 190, 10, 9) },
      { svg: p('M238 128C216 138 208 162 212 188C216 208 226 220 240 226C256 216 262 196 260 174C258 152 250 136 238 128Z'), m: 'shadow', puff: 14 },
      { svg: p('M238 128C222 140 214 168 218 214L228 184L232 222L240 180L248 210L258 164C256 146 250 136 238 128Z'), m: 'hair', color: '#e4def6', puff: 5, fold: crease(236, 136, 226, 200, 3, 4) + crease(242, 138, 248, 196, -3, 4) },
      gem(228, 262, 14),
      { svg: p('M112 120L136 96L146 132ZM318 150L350 138L336 176ZM96 214L112 200L118 230ZM356 250L378 262L354 282Z'), m: 'glass', color: '#b6a5f2', puff: 4 },
    ],
    front: eyes(238, 192, '#ff6a7c', 11, 0.8, 10) + c(228, 263, 3, 'fill="#ffd0d8"'),
    mist: 0.9,
  }),

  // Mermuda's double: hooded, white hair across the eyes, seen from the side
  'token-mer-clone': () => ({
    pal: RED,
    light: [130, 130],
    far: spires,
    behind: eclipse(140, 170, 124) + tri(140, 180, 164, 4, '#ff6a5c', 8),
    layers: [
      { svg: p('M250 180C330 190 380 240 432 236C400 270 372 276 350 276C390 310 410 340 432 350C380 360 340 340 316 320C340 380 370 420 420 440C340 446 280 400 256 330Z'), m: 'hair', color: '#d6d2e0', puff: 10, fold: crease(270, 210, 414, 246, 14, 9) + crease(280, 250, 416, 346, 16, 9) + crease(276, 290, 396, 434, 20, 9) },
      { svg: p('M168 268L96 330L62 450L40 590L380 590L352 440L306 316L250 262Z'), m: 'cloth', color: '#33293c', puff: 26, fold: crease(170, 320, 96, 590, 14, 16) + crease(214, 330, 186, 590, 10, 15) + crease(258, 330, 284, 590, -8, 15) + crease(296, 340, 350, 590, -8, 14) },
      { svg: p('M150 262L212 236L280 262L322 352L262 344L214 392L166 350L100 372Z'), m: 'cloth', color: '#4a3b50', puff: 14, fold: crease(164, 270, 128, 356, 6, 10) + crease(200, 264, 192, 350, 6, 10) + crease(240, 264, 252, 340, -6, 10) + crease(272, 274, 304, 344, -6, 9), shine: line('M108 364L166 340L214 380L262 334L314 344', 2.5) },
      { svg: p('M222 78C168 92 134 142 136 196C138 238 160 262 190 276L226 288L268 262C294 236 300 200 292 166C282 124 258 92 222 78Z'), m: 'cloth', color: '#453749', puff: 20, fold: crease(216, 88, 148, 200, -20, 11) + crease(232, 90, 286, 190, 18, 11) + crease(284, 210, 246, 268, 6, 9), shine: line('M204 112C172 132 158 170 160 212C164 240 176 258 196 270', 2.5) },
      { svg: p('M200 118C172 136 160 172 164 210C168 240 182 256 204 266C226 256 242 232 244 200C246 164 226 132 200 118Z'), m: 'shadow', puff: 18 },
      { svg: p('M206 116C176 132 160 176 166 268L184 214L188 252L202 196L208 240L222 184L236 226L246 176C240 148 228 128 206 116Z'), m: 'hair', color: '#ece8f4', puff: 7, fold: crease(202, 126, 180, 220, 6, 6) + crease(208, 128, 206, 220, 4, 5) + crease(214, 128, 236, 200, -6, 6) },
      { svg: p('M170 250L150 330L132 420L160 366L156 450L190 350L196 268Z'), m: 'hair', color: '#dcd7ea', puff: 7, fold: crease(180, 262, 146, 400, 6, 6) + crease(188, 270, 164, 430, 6, 5) },
      gem(222, 330, 20),
    ],
    front: eyes(202, 208, '#ff3a4c', 17, 1.1, 8) + c(222, 332, 5, 'fill="#ff5a5a"'),
  }),

  'mer-acolyte': () => {
    const robe: Layer[] = [
      { svg: p('M160 256C104 296 74 380 58 470L44 590L388 590L374 470C358 380 328 296 272 256Z'), m: 'cloth', color: '#2b2333', puff: 30, fold: crease(150, 330, 96, 590, 10, 16) + crease(176, 360, 150, 590, 6, 14) + crease(216, 370, 214, 590, 4, 16) + crease(256, 360, 282, 590, -6, 14) + crease(282, 330, 336, 590, -10, 16) + crease(112, 400, 66, 590, 6, 10) + crease(320, 400, 366, 590, -6, 10) },
      { svg: p('M102 340L150 268L176 300L172 402L230 424L222 462L150 460C116 452 98 410 102 340Z') + p('M330 340L282 268L256 300L260 402L202 424L210 462L282 460C316 452 334 410 330 340Z'), m: 'cloth', color: '#3a2e42', puff: 17, fold: crease(118, 350, 166, 440, -16, 12) + crease(150, 300, 164, 420, -10, 10) + crease(128, 420, 210, 446, 8, 9) + crease(314, 350, 266, 440, 16, 12) + crease(282, 300, 268, 420, 10, 10) + crease(304, 420, 222, 446, -8, 9) },
      { svg: p('M188 418L216 408L244 418L250 446L232 462L200 462L182 446Z'), m: 'bone', puff: 7, fold: crease(204, 412, 204, 458, 3, 5) + crease(216, 410, 216, 460, 0, 5) + crease(228, 412, 228, 458, -3, 5) },
      { svg: p('M150 252L216 230L282 252L304 330L262 352L216 384L170 352L128 330Z'), m: 'cloth', color: '#43324a', puff: 15, fold: crease(160, 268, 150, 334, 6, 10) + crease(190, 270, 184, 350, 6, 10) + crease(242, 270, 248, 350, -6, 10) + crease(272, 268, 282, 334, -6, 10) },
      { svg: p('M216 72C182 92 152 128 144 176C138 214 146 248 168 270L216 290L264 270C286 248 294 214 288 176C280 128 250 92 216 72Z'), m: 'cloth', color: '#3b2d43', puff: 22, fold: crease(210, 84, 160, 190, -18, 12) + crease(222, 84, 272, 190, 18, 12) + crease(152, 200, 176, 264, -8, 10) + crease(280, 200, 256, 264, 8, 10) },
      { svg: p('M216 116C190 130 174 164 174 200C176 232 194 256 216 268C238 256 256 232 258 200C258 164 242 130 216 116Z'), m: 'shadow', puff: 20 },
      { svg: p('M216 300L250 358L182 358ZM216 318L198 349L234 349Z', 'fill-rule="evenodd"'), m: 'gold', puff: 4 },
    ];
    return { pal: RED, light: [216, 120], far: spires, behind: eclipse(216, 176, 128), layers: robe, front: eyes(216, 206, '#ff6a5c', 14, 1, 14) + c(216, 340, 4, 'fill="#ffd0b8"') };
  },

  // Bent under the weight of three dead candles, seen from the side
  'mer-candle': () => {
    const candle = (x: number, y: number, h: number): string => p(`M${x - 13} ${y}L${x + 12} ${y + 4}L${x + 14} ${y + h}L${x - 14} ${y + h}Z`) + p(`M${x - 14} ${y + 8}C${x - 20} ${y + 30} ${x - 10} ${y + 34} ${x - 8} ${y + 52}L${x - 2} ${y + 10}Z`);
    return {
      pal: VIOLET,
      light: [120, 110],
      far: coldSpires,
      behind: eclipse(140, 150, 112, '#a184ff', '#0a0818'),
      layers: [
        { svg: p('M196 214C128 236 80 320 62 440L36 590L330 590L304 440L270 300Z'), m: 'cloth', color: '#352a55', puff: 32, fold: crease(170, 270, 84, 590, 24, 17) + crease(196, 300, 140, 590, 16, 15) + crease(226, 330, 204, 590, 8, 15) + crease(258, 350, 268, 590, -4, 14) },
        { svg: p('M150 250C170 210 220 200 262 216L290 286L250 330L190 336L120 320Z'), m: 'cloth', color: '#4a3b72', puff: 17, fold: crease(178, 236, 146, 316, 8, 10) + crease(210, 226, 200, 326, 6, 10) + crease(244, 230, 256, 312, -4, 9) },
        { svg: p('M310 300L324 300L330 590L304 590Z') + p('M249 278L263 272C266 306 296 314 316 316C338 314 376 306 384 262L398 268C394 320 350 338 317 338C284 338 253 326 249 278Z'), m: 'gold', color: '#9c7a34', puff: 5 },
        { svg: candle(256, 200, 76) + candle(317, 152, 150) + candle(391, 206, 60), m: 'bone', color: '#d9cfc4', puff: 8 },
        { svg: p('M190 274L252 312L300 384L324 404L308 436L262 432L206 388L170 330Z'), m: 'cloth', color: '#54447e', puff: 14, fold: crease(204, 292, 290, 410, 10, 10) + crease(190, 326, 262, 420, 6, 9) },
        { svg: p('M296 394L332 388L342 402L336 424L304 428Z'), m: 'bone', puff: 6, fold: crease(302, 402, 338, 396, 0, 4) + crease(302, 412, 338, 406, 0, 4) },
        { svg: g(p('M168 96C128 112 112 160 124 206C132 236 158 256 192 256L236 240L286 214L262 186C254 142 218 100 168 96Z'), 'translate(-40 6)'), m: 'cloth', color: '#43356a', puff: 20, fold: g(crease(172, 104, 140, 220, -12, 11) + crease(184, 106, 246, 180, 14, 10) + crease(150, 226, 228, 232, 8, 9), 'translate(-40 6)') },
        { svg: g(p('M220 148C200 168 196 204 212 234L236 236L280 212L262 188C256 170 242 154 220 148Z'), 'translate(-40 6)'), m: 'shadow', puff: 14 },
      ],
      front: eyes(197, 211, '#c9b4ff', 9, 0.85, 14) + [[256, 196], [317, 148], [391, 202]].map(([x, y], i) => c(x, y, 3.5, 'fill="#ff9a6a"') + line(`M${x} ${y - 6}C${x - 14} ${y - 26} ${x + 14} ${y - 40} ${x + 2} ${y - 62}C${x - 8} ${y - 78} ${x + 8} ${y - 90} ${x + (i - 1) * 6} ${y - 108}`, 3.5, '#a99cc9')).join(''),
    };
  },

  // Leaping at you with two hooked knives, bone mask first
  'mer-zealot': () => ({
    pal: RED,
    light: [320, 90],
    far: spires,
    behind: eclipse(312, 110, 74) + line('M36 60C120 20 260 40 380 150', 5, '#ff6a5c') + line('M50 90C130 60 230 70 330 150', 2, '#ffc0a8'),
    layers: [
      { svg: p('M236 250L330 300L432 330L396 360L432 402L370 404L400 470L330 440L330 520L270 450L220 500Z'), m: 'cloth', color: '#3c1e2c', puff: 16, fold: crease(260, 280, 416, 336, 8, 12) + crease(256, 310, 410, 396, 10, 12) + crease(246, 340, 380, 456, 8, 11) + crease(236, 360, 318, 496, 6, 10) },
      { svg: p('M150 240L232 214L296 290L270 400L210 470L150 420L128 320Z'), m: 'cloth', color: '#5a2233', puff: 20, fold: crease(170, 260, 176, 420, -10, 11) + crease(216, 250, 226, 440, -8, 12) + crease(256, 290, 244, 420, 6, 10) },
      { svg: p('M136 366L258 378L262 430L318 548L254 506L238 590L200 512L150 590L142 506L62 560L104 450Z'), m: 'cloth', color: '#4a2434', puff: 15, fold: crease(160, 380, 94, 530, 10, 12) + crease(186, 384, 156, 560, 8, 12) + crease(214, 386, 230, 560, -6, 12) + crease(242, 386, 296, 526, -10, 11) },
      { svg: p('M136 330L262 356L258 380L134 356Z'), m: 'leather', puff: 5, fold: crease(140, 344, 256, 368, 0, 4) },
      { svg: limb([164, 262, 23], [92, 210, 17], [74, 128, 11]) + limb([246, 262, 22], [318, 300, 17], [366, 236, 11]), m: 'cloth', color: '#6b2a3a', puff: 11, fold: crease(160, 270, 96, 214, 6, 9) + crease(92, 200, 78, 138, 4, 7) + crease(250, 270, 314, 300, -4, 9) },
      { svg: limb([80, 152, 13], [74, 122, 12]) + limb([350, 256, 13], [368, 232, 12]), m: 'bone', color: '#c9b79c', puff: 5, fold: crease(66, 146, 90, 140, 0, 4) + crease(64, 134, 88, 128, 0, 4) + crease(344, 246, 362, 260, 0, 4) },
      { svg: p('M66 112L84 108L92 74C110 44 104 20 60 4C80 30 74 50 62 74Z') + p('M362 228L380 236L402 206C432 192 434 160 412 128C418 160 404 172 384 186Z'), m: 'steel', puff: 5 },
      { svg: fist(74, 116, 0.95, -8) + fist(368, 232, 0.95, 30), m: 'skin', color: '#8d6a66', puff: 5 },
      { svg: p('M186 100L140 150L126 206L150 256L200 272L250 244L262 190L240 134Z'), m: 'cloth', color: '#4e1f2e', puff: 14, fold: crease(186, 108, 138, 206, -8, 10) + crease(196, 108, 254, 190, 10, 10) },
      { svg: p('M186 134L236 160L232 214L196 262L156 220L146 172Z'), m: 'bone', color: '#e0d0b0', puff: 9, fold: p('M160 184L186 194L180 206L164 200ZM226 178L204 192L208 204L224 194Z', 'fill="#fff"') + bolt('200 138L196 158L206 168L200 180', 2.5, '#fff') + bolt('176 226L186 232L196 228L206 232L214 224', 3, '#fff') + bolt('186 222L184 238', 2, '#fff') + bolt('206 222L206 238', 2, '#fff') },
    ],
    front: c(174, 197, 5, 'fill="#ff4a3a"') + c(215, 192, 5, 'fill="#ff4a3a"'),
    mist: 0.4,
    embers: 1,
  }),

  // Sitting under a wide veiled hat, writing on a scroll that never ends
  'mer-scribe': () => ({
    pal: COLD,
    light: [330, 120],
    far: coldSpires,
    behind: eclipse(330, 130, 64, '#7aa0ff', '#070b1a') + tri(330, 134, 92, 3, '#a8c4ff'),
    layers: [
      { svg: p('M84 446C16 400 14 330 46 280C74 232 66 184 38 142C18 106 30 66 74 48L94 72C66 88 62 112 78 136C112 184 118 238 88 294C64 338 72 384 118 420Z'), m: 'paper', color: '#c8c2b0', puff: 8, fold: [...Array(9)].map((_, i) => line(`M${50 + Math.sin(i * 0.7) * 10} ${130 + i * 26}l26 ${i % 2 ? 3 : -3}`, 3)).join('') },
      { svg: p('M196 236C120 262 84 350 70 450L40 590L400 590L376 460C356 350 322 270 250 238Z'), m: 'cloth', color: '#24305a', puff: 30, fold: crease(170, 290, 100, 570, 14, 15) + crease(284, 290, 346, 570, -14, 15) + crease(226, 300, 224, 420, 4, 13) },
      { svg: p('M78 420C150 396 200 402 226 420C260 400 330 396 392 414L420 480C340 462 280 470 238 494C190 466 110 470 50 494Z'), m: 'paper', color: '#e2d8bc', puff: 9, fold: [0, 1, 2, 3].map((i) => crease(96 - i * 6, 432 + i * 12, 206, 430 + i * 13, -5, 3) + (i < 2 ? crease(254, 432 + i * 13, 340, 422 + i * 12, -4, 3) : '')).join('') },
      { svg: p('M158 296L198 330L190 400L150 440L104 430L120 370Z'), m: 'cloth', color: '#33447a', puff: 14, fold: crease(164, 312, 140, 424, 10, 10) + crease(180, 330, 172, 410, 4, 8) },
      { svg: p('M282 282L336 316L356 370L330 412L286 408L300 366L260 330Z'), m: 'cloth', color: '#384a84', puff: 14, fold: crease(290, 298, 332, 376, -10, 10) + crease(276, 326, 308, 390, -8, 8) },
      { svg: p('M284 396L320 386L330 402L316 424L286 422Z') + p('M112 424L156 428L152 444L108 444Z'), m: 'bone', puff: 6, fold: crease(290, 404, 324, 396, 0, 4) + crease(290, 412, 322, 406, 0, 4) },
      { svg: p('M286 436L300 398C312 330 350 270 404 236C404 300 372 360 310 404L290 438Z'), m: 'paper', color: '#aebcf0', puff: 7, fold: crease(296, 420, 396, 250, -12, 5) },
      { svg: p('M166 160L282 160L300 262L262 312L224 326L186 312L150 262Z'), m: 'silk', color: '#1d2446', puff: 16, fold: crease(180, 172, 170, 300, 6, 9) + crease(206, 172, 206, 318, 4, 9) + crease(240, 172, 244, 318, -4, 9) + crease(268, 172, 282, 290, -6, 9) },
      { svg: p('M84 176L186 134L214 74L240 74L262 134L366 170L300 186L226 194L144 190Z'), m: 'cloth', color: '#3a4a86', puff: 11, fold: crease(190, 140, 260, 138, 8, 7) + crease(216, 82, 204, 130, 2, 6) + crease(110, 174, 340, 170, 16, 7) },
      gem(226, 122, 11),
    ],
    front: eyes(226, 226, '#a9c8ff', 17, 1, 4) + c(289, 440, 4, 'fill="#dbe8ff"') + bolt('240 454L252 446L262 456L274 446L286 442', 2.5, '#a9c8ff'),
    mist: 0.4,
  }),

  // Seen from below, crescent staff held across to parry
  'mer-hooded': () => ({
    pal: COLD,
    light: [216, 60],
    far: g(coldSpires, 'translate(0 60)'),
    behind: c(216, 150, 118, 'fill="#cfe0ff" opacity=".85"') + c(246, 134, 104, 'fill="#1f3a74" opacity=".9"'),
    layers: [
      { svg: p('M150 260L66 330L10 590L422 590L366 330L282 260Z'), m: 'cloth', color: '#1f2b56', puff: 30, fold: crease(150, 320, 60, 590, 14, 18) + crease(188, 340, 150, 590, 8, 16) + crease(244, 340, 282, 590, -8, 16) + crease(282, 320, 372, 590, -14, 18) },
      { svg: p('M196 330L236 330L262 590L170 590Z'), m: 'silk', color: '#5a6aa8', puff: 9, fold: tri(216, 400, 18, 4, '#fff') + tri(216, 460, 20, 4, '#fff') + tri(216, 524, 22, 4, '#fff') },
      { svg: p('M216 96L150 158L112 250L132 300L216 340L300 300L320 250L282 158Z'), m: 'cloth', color: '#33457f', puff: 20, fold: crease(208, 104, 134, 250, -16, 12) + crease(224, 104, 298, 250, 16, 12) + crease(146, 270, 206, 326, 6, 10) + crease(286, 270, 226, 326, -6, 10) },
      { svg: p('M216 146L174 194L166 246L190 288L216 304L242 288L266 246L258 194Z'), m: 'shadow', puff: 18 },
      { svg: p('M56 474L70 486L372 172L358 160Z'), m: 'wood', color: '#57413a', puff: 5 },
      { svg: p('M350 184L336 150C330 100 360 60 416 56C378 80 368 108 380 138L416 160C440 158 432 150 432 150L424 186C400 204 372 202 350 184Z'), m: 'steel', color: '#a9b9dc', puff: 7 },
      { svg: p('M92 300L140 310L164 366L138 420L104 412L78 370Z') + p('M340 290L292 306L258 340L268 306L300 262L334 254Z'), m: 'cloth', color: '#40548f', puff: 12, fold: crease(104, 320, 136, 408, -6, 10) + crease(328, 270, 276, 320, 6, 9) },
      { svg: fist(120, 416, 1.2, -44) + fist(272, 278, 1.15, -44), m: 'bone', puff: 6 },
    ],
    front: eyes(216, 236, '#bcd6ff', 17, 1.25, 16) + line('M356 170L388 66', 1.5, '#e8f2ff'),
    mist: 0.7,
  }),

  // The gate guard: a wall of black iron with a three-sided helm
  'mer-sentinel': () => ({
    pal: EMBER,
    light: [216, 130],
    near: p('M0 0L70 0L70 576L0 576Z M432 0L362 0L362 576L432 576Z M60 0L216 -40L372 0L372 60L216 20L60 60Z', 'fill="#1d0c0c"') + [80, 180, 280, 380, 480].map((y) => line(`M0 ${y}L70 ${y}M362 ${y}L432 ${y}`, 3, '#3a1812')).join(''),
    behind: p('M100 576L100 150L216 40L332 150L332 576Z', 'fill="#ff9a4a" opacity=".75"') + c(216, 170, 90, 'fill="#fff0c8" opacity=".7"'),
    layers: [
      { svg: p('M130 230L60 300L40 470L70 590L370 590L396 470L372 300L302 230Z'), m: 'cloth', color: '#4a1c1a', puff: 24, fold: crease(90, 330, 70, 580, 6, 14) + crease(346, 330, 360, 580, -6, 14) },
      { svg: p('M150 236L282 236L308 330L290 440L216 480L142 440L124 330Z'), m: 'steel', color: '#5d5660', puff: 15, fold: line('M216 246L216 470M140 340L216 372L292 340M146 400L216 432L286 400', 4) },
      { svg: p('M156 214L92 226L40 290L62 340L120 326L164 268Z') + p('M276 214L340 226L392 290L370 340L312 326L268 268Z'), m: 'steel', color: '#74697a', puff: 13, fold: crease(66, 318, 150, 250, -12, 6) + crease(366, 318, 282, 250, 12, 6), shine: line('M54 296L98 238L150 226M378 296L334 238L282 226', 3) },
      { svg: p('M216 62L290 214L262 262L216 284L170 262L142 214Z'), m: 'steel', color: '#8a7f8a', puff: 12, fold: line('M216 70L216 176M156 210L276 210', 4), shine: line('M212 72L150 206', 3) },
      { svg: p('M160 214L272 214L262 232L216 246L170 232Z'), m: 'shadow', puff: 6 },
      { svg: p('M30 332L148 300L252 340L256 452L160 590L60 560L24 440Z'), m: 'steel', color: '#5a4b50', puff: 13, fold: line('M46 344L148 316L238 350L240 446L152 566L72 542L40 436Z', 4) },
      { svg: p('M142 352L206 476L78 476ZM142 388L108 456L176 456Z', 'fill-rule="evenodd"'), m: 'gold', puff: 5 },
      { svg: p('M352 590L362 300L356 130L372 96L388 130L382 300L386 590Z') + p('M330 134L414 134L432 90L424 166L372 152L320 166L312 90Z'), m: 'steel', color: '#8f8590', puff: 5 },
      { svg: fist(370, 372, 1.5, 0), m: 'steel', color: '#74697a', puff: 6 },
    ],
    front: eyes(216, 229, '#ffb35c', 22, 1.2, 14) + c(142, 434, 7, 'fill="#ffb060"'),
    mist: 0.5,
  }),

  // Horned warden leaning over the altar, pulling life out of the bowl
  'mer-warden': () => {
    const horn = 'M176 128C120 124 84 84 88 24C104 70 140 84 190 96Z';
    return {
      pal: RED,
      light: [216, 380],
      far: spires,
      behind: tri(216, 190, 170, 6, '#ff5a4f', 180),
      layers: [
        { svg: p('M160 196C90 210 40 280 26 400L60 480L372 480L406 400C392 280 342 210 272 196Z'), m: 'fur', color: '#4b2a2e', puff: 26, fold: [...Array(9)].map((_, i) => crease(70 + i * 36, 262 + (i % 2) * 20, 58 + i * 39, 350 + (i % 3) * 14, 4, 10)).join('') },
        { svg: p('M172 220L260 220L296 440L136 440Z'), m: 'leather', color: '#5c2a26', puff: 14, fold: line('M160 300L272 300M152 350L280 350M146 398L286 398', 5) + crease(216, 230, 216, 440, 4, 8) },
        { svg: p(horn) + g(p(horn), 'translate(432 0) scale(-1 1)'), m: 'bone', color: '#a8937c', puff: 8, fold: line('M150 100L142 124M124 82L112 102M106 60L92 72M282 100L290 124M308 82L320 102M326 60L340 72', 3) },
        { svg: p('M216 90L266 112L278 176L254 236L216 270L178 236L154 176L166 112Z'), m: 'stone', color: '#87787c', puff: 13, fold: p('M172 170L206 184L200 200L178 192ZM260 170L226 184L232 200L254 192Z', 'fill="#fff"') + line('M216 106L216 176M216 200L206 222L226 222', 4) + bolt('250 116L240 138L252 150L244 166', 3, '#fff') + crease(190, 242, 242, 242, 5, 6) },
        { svg: limb([92, 292, 38], [66, 372, 31], [128, 408, 22]) + limb([340, 292, 38], [366, 372, 31], [304, 408, 22]), m: 'flesh', color: '#6a3834', puff: 17, fold: crease(80, 300, 60, 370, 6, 10) + crease(352, 300, 372, 370, -6, 10) },
        { svg: p('M50 340L98 352L92 384L44 374Z') + p('M382 340L334 352L340 384L388 374Z'), m: 'gold', puff: 6 },
        { svg: p('M124 388L160 396L174 420L166 430L152 416L156 436L144 438L136 420L134 438L122 434Z') + p('M308 388L272 396L258 420L266 430L280 416L276 436L288 438L296 420L298 438L310 434Z'), m: 'flesh', color: '#7c443e', puff: 6 },
        { svg: p('M156 432L276 432L250 480L182 480Z'), m: 'gold', color: '#9a6a2c', puff: 9 },
        { svg: p('M40 476L392 476L410 510L22 510Z') + p('M54 510L378 510L366 590L66 590Z'), m: 'stone', color: '#5f5358', puff: 9, fold: tri(216, 552, 26, 5, '#fff') + line('M66 524L366 524', 3) },
      ],
      front: c(189, 188, 6, 'fill="#ff5a3a"') + c(243, 188, 6, 'fill="#ff5a3a"') + p('M166 432C186 390 196 420 206 370C212 400 224 384 230 408C240 392 252 410 266 432Z', 'fill="#ff5a4a"') + line('M190 420C150 380 200 350 160 410M242 420C284 380 236 350 272 410', 3, '#ffb09a'),
      mist: 0.3,
      embers: 0.9,
    };
  },

  // Comes down from the eclipse on ragged wings, scythe behind it
  'mer-herald': () => {
    const wing: Layer[] = [
      { svg: p('M190 220L130 150L60 70L-10 20L6 110L-14 160L24 190L4 250L52 256L44 320L96 300L104 356L146 310L176 330Z'), m: 'hair', color: '#3a2a5c', puff: 12, fold: crease(180, 230, 10, 50, 14, 10) + crease(178, 240, 12, 156, 10, 10) + crease(176, 252, 20, 244, 6, 10) + crease(174, 266, 58, 312, 4, 9) + crease(172, 280, 110, 344, 2, 8) },
      { svg: limb([190, 226, 11], [118, 142, 8], [44, 62, 5], [-6, 24, 3]), m: 'bone', color: '#9c8fae', puff: 5 },
    ];
    return {
      pal: VIOLET,
      light: [216, 120],
      far: g(coldSpires, 'translate(0 120)'),
      behind: eclipse(216, 140, 108, '#ff5a6a') + tri(216, 130, 170, 4, '#c7a8ff'),
      layers: [
        ...wing,
        ...flip(wing),
        { svg: p('M84 560L98 566L356 56L342 48Z'), m: 'wood', color: '#4c3640', puff: 5 },
        { svg: p('M334 72L360 44C300 4 210 0 140 44C210 34 280 44 334 72Z'), m: 'steel', color: '#b3a9d0', puff: 6 },
        { svg: p('M180 230L252 230L282 340L320 460L276 440L268 540L236 470L214 600L190 470L160 540L156 440L112 460L150 340Z'), m: 'cloth', color: '#43307a', puff: 17, fold: crease(190, 270, 134, 446, 8, 12) + crease(206, 280, 174, 510, 6, 11) + crease(216, 280, 214, 570, 4, 12) + crease(230, 280, 254, 510, -6, 11) + crease(244, 270, 298, 446, -8, 12) },
        { svg: p('M172 226L216 210L260 226L268 290L240 332L216 344L192 332L164 290Z'), m: 'steel', color: '#7a6c98', puff: 11, fold: line('M216 222L216 338M176 280L216 304L256 280', 4) },
        { svg: limb([172, 246, 18], [146, 312, 14], [186, 362, 10]) + limb([260, 246, 18], [300, 230, 14], [292, 170, 10]), m: 'cloth', color: '#5a4690', puff: 9, fold: crease(170, 256, 148, 316, 4, 8) + crease(266, 246, 300, 226, 4, 7) },
        { svg: fist(188, 362, 1, -30) + fist(288, 168, 1, -30), m: 'steel', color: '#8f82b0', puff: 5 },
        { svg: p('M216 92L250 118L256 172L238 212L216 230L194 212L176 172L182 118Z'), m: 'bone', color: '#d8d0e4', puff: 10, fold: p('M188 160L210 170L206 182L190 176ZM244 160L222 170L226 182L242 176Z', 'fill="#fff"') + line('M216 100L216 160M216 188L216 224', 3) },
        { svg: p('M182 120L160 74L192 100L200 48L216 94L232 48L240 100L272 74L250 120L216 108Z'), m: 'gold', puff: 5 },
      ],
      front: c(200, 171, 5, 'fill="#ff5a7a"') + c(232, 171, 5, 'fill="#ff5a7a"') + c(216, 316, 6, 'fill="#ff8aa0"'),
      mist: 0.9,
      embers: 0.8,
    };
  },

  // Bandaged eyes, head tilted to a voice only she hears
  'mer-oracle': () => ({
    pal: VIOLET,
    light: [330, 140],
    far: coldSpires,
    behind: [44, 78, 112, 150, 190].map((r, i) => c(338, 170, r, `fill="none" stroke="#b9a4ff" stroke-width="${5 - i * 0.8}" opacity="${1 - i * 0.16}"`)).join('') + c(338, 170, 14, 'fill="#fff"'),
    layers: [
      { svg: p('M128 150C80 200 70 300 40 370C80 366 96 350 108 330C104 400 80 450 50 500C120 480 160 400 176 300Z'), m: 'hair', color: '#6c5c86', puff: 11, fold: crease(136, 190, 60, 360, 18, 10) + crease(150, 230, 70, 484, 22, 10) },
      { svg: p('M150 268L98 340L80 470L60 590L362 590L330 450L284 330L236 262Z'), m: 'silk', color: '#5b4596', puff: 24, fold: crease(150, 320, 100, 580, 12, 15) + crease(192, 330, 172, 590, 8, 15) + crease(236, 330, 262, 590, -8, 15) + crease(270, 350, 322, 580, -8, 13) },
      { svg: p('M132 288L190 254L250 276L276 350L226 336L186 384L150 340L104 366Z'), m: 'cloth', color: '#7c68b4', puff: 12, fold: crease(154, 282, 128, 350, 4, 8) + crease(190, 276, 188, 368, 4, 9) + crease(236, 284, 256, 338, -4, 8) },
      { svg: p('M176 236L216 240L222 280L190 300L164 274Z'), m: 'bone', color: '#cdbfd2', puff: 9 },
      { svg: p('M176 104C142 116 128 152 138 194C146 228 170 254 204 258L234 238L250 204L246 156C236 122 208 100 176 104Z'), m: 'bone', color: '#d9cbd8', puff: 15, fold: crease(214, 236, 236, 228, 2, 4) },
      { svg: p('M132 150L252 164L254 202L136 194Z'), m: 'cloth', color: '#b8acc8', puff: 7, fold: crease(134, 166, 252, 176, 4, 5) + crease(134, 180, 254, 190, 4, 5) },
      { svg: p('M136 190L254 200L252 232L236 284L212 318L186 296L156 268L140 228Z'), m: 'silk', color: '#7a66b8', puff: 11, fold: crease(156, 200, 178, 280, -5, 7) + crease(186, 202, 206, 300, -3, 7) + crease(226, 204, 222, 296, 4, 7) },
      { svg: p('M136 178L96 214L60 280L82 268L70 320L104 262L140 200Z'), m: 'cloth', color: '#a99cc0', puff: 6, fold: crease(132, 190, 76, 276, 4, 6) },
      { svg: p('M180 86C136 88 108 130 112 184L126 262L150 288L142 200L158 142L206 124L256 152C248 112 220 84 180 86Z'), m: 'silk', color: '#4a3a80', puff: 11, fold: crease(170, 96, 126, 200, -14, 9) + crease(130, 210, 142, 276, 4, 7) + crease(190, 98, 240, 134, 8, 7) },
      { svg: p('M238 286L286 322L274 282L310 272L330 330L366 432L306 418L262 392L232 350Z'), m: 'silk', color: '#6d55aa', puff: 12, fold: crease(250, 304, 300, 400, -8, 9) + crease(284, 290, 348, 416, -6, 10) + crease(304, 284, 328, 350, -3, 7) },
      { svg: p('M280 274L276 240L262 206L270 204L282 226L280 192L288 192L292 224L302 196L310 200L302 232L318 218L322 226L306 256L300 276Z'), m: 'bone', color: '#d9cbd8', puff: 5 },
      gem(190, 332, 15),
    ],
    front: tri(196, 180, 11, 3, '#e6dcff') + star(338, 170, 40, '#ffffff') + c(190, 334, 4, 'fill="#dccbff"'),
  }),

  // Three ravens over a dead tree when the sun goes out
  'mer-omen': () => ({
    pal: VIOLET,
    light: [230, 180],
    far: coldSpires,
    behind: eclipse(236, 186, 100, '#ff5a6a'),
    layers: [
      { svg: limb([70, 590, 34], [92, 470, 24], [84, 380, 17], [112, 290, 12], [96, 210, 7], [116, 130, 3]) + limb([86, 410, 15], [150, 372, 11], [232, 364, 8], [320, 340, 4], [368, 346, 2]) + limb([108, 300, 9], [160, 250, 6], [172, 196, 3]) + limb([86, 420, 11], [34, 350, 7], [22, 280, 3]) + limb([270, 354, 5], [310, 310, 2]), m: 'wood', color: '#4a3a58', puff: 8, fold: crease(70, 570, 88, 400, 6, 8) + crease(86, 560, 98, 440, -4, 6) },
      ...raven(366, 268, 0.4, -14),
      ...raven(66, 300, 0.34, 16),
      { svg: p('M226 246L246 150L292 70L336 14L338 72L368 62L346 114L374 118L338 156L354 172L304 200L262 264Z'), m: 'hair', color: '#332c50', puff: 10, fold: crease(240, 220, 330, 40, -14, 9) + crease(246, 230, 352, 92, -10, 9) + crease(252, 240, 350, 134, -8, 8) },
      { svg: p('M150 326L112 366L74 424L132 396L188 356C238 344 270 306 276 252L282 220L336 212L288 190C278 166 248 162 234 180C224 198 220 214 200 232C170 256 158 290 150 326Z'), m: 'hair', color: '#3d3560', puff: 15, fold: crease(170, 320, 92, 412, 6, 9) + crease(236, 210, 226, 320, -10, 8) + line('M280 208L330 212', 3) },
      { svg: p('M212 246L152 186L98 100L58 36L62 98L30 80L50 138L20 138L52 186L34 200L74 232L60 250L104 268L94 290L150 302L206 306L226 276Z'), m: 'hair', color: '#4a4072', puff: 12, fold: crease(200, 250, 72, 66, 16, 10) + crease(196, 262, 46, 116, 14, 10) + crease(192, 274, 44, 166, 12, 9) + crease(188, 284, 60, 212, 8, 9) + crease(184, 294, 88, 258, 6, 8) },
      { svg: limb([206, 338, 5], [202, 362, 4]) + limb([226, 330, 5], [226, 360, 4]), m: 'bone', color: '#8f7f8c', puff: 3 },
      card(182, 412, 0.86, -22, '#d8cfe6'),
      card(262, 440, 0.8, 14, '#d8cfe6'),
      card(330, 398, 0.7, 40, '#d8cfe6'),
    ],
    front: c(262, 192, 5, 'fill="#ff4a5c"') + tri(262, 440, 15, 3, '#cdb8ff', 14),
    mist: 0.8,
  }),

  // The triangle itself falls as a blade on the one who is judged
  'mer-verdict': () => ({
    pal: VIOLET,
    light: [216, 60],
    far: coldSpires,
    behind: p('M150 0L282 0L330 480L102 480Z', 'fill="#9a7bff" opacity=".3"') + p('M190 0L242 0L262 480L170 480Z', 'fill="#c9b6ff" opacity=".3"') + line('M30 40L402 40', 2, '#b49bff'),
    layers: [
      { svg: p('M206 -10L226 -10L228 70L204 70Z') + p('M70 58L362 58L372 92L60 92Z'), m: 'gold', color: '#94763a', puff: 6, fold: line('M76 76L356 76', 3) },
      { svg: p('M66 92L366 92L216 356Z'), m: 'steel', color: '#9a94c4', puff: 16, fold: p('M116 118L316 118L216 296ZM140 132L216 268L292 132Z', 'fill="#fff" fill-rule="evenodd"') + bolt('246 98L236 136L256 160L242 190', 2.5, '#fff'), shine: line('M70 96L214 350M362 96L218 350', 3.5) },
      { svg: c(216, 176, 28), m: 'bone', puff: 12 },
      { svg: p('M20 590L60 520L130 500L190 520L214 486L240 520L306 498L376 522L412 590Z'), m: 'stone', color: '#4a4468', puff: 10, fold: bolt('214 490L196 530L230 552L210 590', 5, '#fff') + bolt('200 530L150 540L120 570', 4, '#fff') + bolt('226 550L290 540L330 570', 4, '#fff') },
      { svg: p('M146 520L170 470L176 440L150 408L136 366L152 360L170 394L192 414L200 392L216 374L232 392L240 414L262 394L280 360L296 366L282 408L256 440L262 470L286 520Z'), m: 'cloth', color: '#7a2f4c', puff: 11, fold: crease(200, 430, 172, 514, 4, 9) + crease(216, 426, 216, 516, 2, 9) + crease(232, 430, 260, 514, -4, 9) + crease(208, 390, 200, 416, 2, 6) + crease(156, 400, 186, 430, -3, 6) + crease(276, 400, 246, 430, 3, 6) },
    ],
    front: c(216, 176, 14, 'fill="#ff4a6a"') + p('M216 160C222 168 222 184 216 192C210 184 210 168 216 160Z', 'fill="#1a0614"') + star(216, 360, 34, '#ffffff'),
    mist: 0.6,
    embers: 0.9,
  }),

  // Three stone fangs tear up through the front line
  'mer-collapse': () => {
    const fang = (x: number, top: number, w: number, lean: number, color: string): Layer => ({
      svg: p(`M${x - w} 590L${x - w * 0.72} ${top + 170}L${x + lean - w * 0.3} ${top + 60}L${x + lean} ${top}L${x + lean + w * 0.42} ${top + 90}L${x + w * 0.7} ${top + 220}L${x + w} 590Z`),
      m: 'stone',
      color,
      puff: 15,
      fold: bolt(`${x + lean} ${top + 8}L${x + lean * 0.6 - 4} ${top + 90}L${x + 8} ${top + 170}L${x - 4} ${top + 280}L${x + 6} 580`, 5, '#fff') + bolt(`${x + 6} ${top + 170}L${x + w * 0.5} ${top + 220}`, 4, '#fff'),
    });
    const shield = (x: number, y: number, s: number, turn: number): Layer => ({
      svg: g(p('M-34 -44L0 -54L34 -44L30 18L0 50L-30 18Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
      m: 'steel',
      color: '#8d8796',
      puff: 7,
      fold: g(line('M0 -48L0 44M-32 -8L32 -8', 5), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
    });
    return {
      pal: EMBER,
      light: [216, 470],
      far: spires,
      behind: eclipse(330, 90, 46, '#ff8038') + p('M40 576L150 380L216 440L300 370L400 576Z', 'fill="#ff7a30"'),
      layers: [
        fang(88, 200, 66, -26, '#6a4c4c'),
        fang(346, 176, 70, 30, '#6a4c4c'),
        shield(74, 150, 0.95, -36),
        { svg: g(p('M-5 -100L5 -100L6 90L-6 90ZM0 -140L16 -100L-16 -100Z'), 'translate(300 176) rotate(52)'), m: 'steel', puff: 4 },
        fang(214, 70, 92, 6, '#8b625c'),
        shield(334, 262, 1.05, 28),
        shield(116, 322, 0.8, 62),
        { svg: g(p('M-5 -90L5 -90L6 40L14 48L-2 60L-8 40ZM0 -128L15 -90L-15 -90Z'), 'translate(150 214) rotate(-34)'), m: 'steel', puff: 4 },
        { svg: p('M-10 590L0 500L60 470L96 510L140 480L176 530L226 498L270 534L320 484L372 516L442 480L442 590Z'), m: 'stone', color: '#4d3a3c', puff: 10, fold: bolt('60 476L80 520L66 580', 4, '#fff') + bolt('226 504L240 540L228 580', 4, '#fff') + bolt('372 520L356 550L380 586', 4, '#fff') },
        { svg: p('M40 260L62 250L70 276L48 284ZM252 60L270 54L276 74L258 78ZM384 330L404 322L410 346L392 352ZM150 120L164 112L170 128ZM20 380L38 372L40 396Z'), m: 'stone', color: '#7a5a56', puff: 4 },
      ],
      front: bolt('176 526L196 500L226 494L250 510L270 530', 5, '#ffb060') + bolt('96 506L118 492L140 478', 4, '#ffb060') + bolt('320 482L346 500L372 514', 4, '#ffb060'),
      mist: 0.5,
      embers: 1,
    };
  },

  // A three-sided gate over a stair, and hands that wait inside
  'mer-abyss': () => {
    const hand = (x: number, y: number, s: number, turn: number): Layer => ({
      svg: g(p('M-14 120L-12 40L-26 14L-34 -20L-26 -22L-14 4L-16 -40L-8 -42L-2 0L2 -50L10 -50L10 2L20 -34L28 -32L20 12L36 2L40 10L16 44L16 120Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
      m: 'flesh',
      color: '#4d1420',
      puff: 7,
    });
    return {
      pal: RED,
      light: [216, 260],
      far: spires,
      behind: p('M216 40L370 430L62 430Z', 'fill="#ff4a4f"') + [0.82, 0.6, 0.4].map((k, i) => g(p('M0 -200L150 190L-150 190Z', `fill="${['#a01428', '#4a0714', '#0a0206'][i]}"`), `translate(216 ${262 + i * 8}) rotate(${i * 9 - 9}) scale(${k})`)).join('') + [...Array(7)].map((_, i) => line(`M216 270C${216 + Math.cos(i) * 90} ${270 + Math.sin(i) * 60} ${216 + Math.cos(i + 0.8) * 130} ${270 + Math.sin(i + 0.8) * 100} ${216 + Math.cos(i + 1.4) * 120} ${290 + Math.sin(i + 1.4) * 120}`, 2, '#ff8a80')).join(''),
      layers: [
        hand(216, 268, 1.05, 0),
        hand(160, 330, 0.8, -20),
        hand(276, 326, 0.84, 22),
        { svg: p('M216 -6L416 452L330 452L216 122L102 452L16 452Z'), m: 'stone', color: '#5f4650', puff: 16, fold: line('M216 40L60 440M216 40L372 440', 4) + bolt('130 230L146 250L138 276L156 290', 4, '#fff') + bolt('330 300L312 316L324 340', 4, '#fff') + [0, 1, 2, 3].map((i) => crease(66 + i * 34, 400 - i * 88, 104 + i * 32, 412 - i * 88, 0, 5) + crease(366 - i * 34, 400 - i * 88, 328 - i * 32, 412 - i * 88, 0, 5)).join('') },
        { svg: p('M216 34L250 96L182 96Z'), m: 'gold', puff: 6 },
        ...[0, 1, 2, 3].map((i): Layer => ({ svg: p(`M${92 - i * 26} ${430 + i * 38}L${340 + i * 26} ${430 + i * 38}L${352 + i * 26} ${474 + i * 38}L${80 - i * 26} ${474 + i * 38}Z`), m: 'stone', color: ['#6c4c54', '#5e424a', '#4e3740', '#3f2c36'][i], puff: 7 })),
      ],
      front: c(216, 76, 7, 'fill="#ffd0b8"') + [[150, 196], [276, 214], [228, 156]].map(([x, y], i) => eyes(x + 6 - i * 3, y + 20, '#ff7a6a', 7, 0.6, 14)).join(''),
      mist: 0.7,
    };
  },

  // A chained mask cracks, and the soul inside runs out
  'mer-leak': () => {
    const chain = (x: number, y: number, n: number, turn: number): string => g([...Array(n)].map((_, i) => e(i * 26, 0, i % 2 ? 17 : 14, i % 2 ? 4 : 10, 'fill="none" stroke="#fff" stroke-width="7"')).join(''), `translate(${x} ${y}) rotate(${turn})`);
    return {
      pal: TOXIC,
      light: [216, 90],
      behind: c(216, 216, 150, 'fill="none" stroke="#e6d23a" stroke-width="3"') + tri(216, 226, 172, 4, '#f3e36a', 180),
      layers: [
        { svg: chain(-10, 60, 9, 32) + chain(442, 60, 9, 148), m: 'steel', color: '#77745e', puff: 4 },
        { svg: p('M216 70L300 98L326 180L306 280L256 350L216 372L176 350L126 280L106 180L132 98Z'), m: 'bone', color: '#d4c79a', puff: 24, fold: line('M216 84L216 150M190 316C206 324 226 324 242 316', 4) + crease(128, 250, 180, 330, 8, 10) + crease(304, 250, 252, 330, -8, 10) },
        { svg: p('M136 178L196 196L190 224L150 218Z') + p('M296 178L236 196L242 224L282 218Z') + p('M216 226L204 262L228 262Z'), m: 'shadow', puff: 6 },
        { svg: p('M236 74L262 86L250 128L270 156L248 190L262 178L282 154L262 128L276 92Z'), m: 'shadow', puff: 4 },
        { svg: chain(-14, 330, 10, -12) + chain(446, 330, 10, 192), m: 'steel', color: '#8d8968', puff: 4 },
        { svg: p('M190 270L242 270L250 330L216 352L182 330Z'), m: 'gold', puff: 7 },
        { svg: p('M216 288A10 10 0 0 1 222 306L228 330L204 330L210 306A10 10 0 0 1 216 288Z'), m: 'shadow', puff: 3 },
      ],
      front: p('M242 78L256 86L246 128L262 156L244 194L252 156L238 128Z', 'fill="#fffbd0"') + p('M156 206C160 260 140 300 152 360C160 420 130 470 146 560L176 560C166 480 184 430 172 370C164 310 180 260 172 210Z', 'fill="#e8dc5a" opacity=".8"') + p('M262 208C258 260 276 310 266 380C258 440 280 490 270 560L294 560C300 490 284 440 290 376C294 310 274 260 278 208Z', 'fill="#e8dc5a" opacity=".8"') + c(165, 208, 7, 'fill="#fffbd0"') + c(269, 208, 7, 'fill="#fffbd0"') + [[110, 120], [344, 130], [80, 420], [360, 430]].map(([x, y]) => p(`M${x} ${y}C${x + 16} ${y - 10} ${x + 14} ${y - 34} ${x} ${y - 40}C${x - 12} ${y - 30} ${x - 14} ${y - 10} ${x} ${y}Z`, 'fill="#f3e87a" opacity=".6"')).join(''),
      mist: 0.5,
    };
  },

  // A gloved hand tips the vial; three drops fall on the open book
  'mer-drops': () => {
    const drop = (x: number, y: number, s: number): Layer => ({
      svg: g(p('M0 -62C12 -30 32 -8 32 14A32 32 0 0 1 -32 14C-32 -8 -12 -30 0 -62Z'), `translate(${x} ${y}) scale(${s})`),
      m: 'gold',
      color: '#93b81c',
      puff: 13,
      shine: g(line('M-17 14C-17 0 -10 -12 -5 -22', 5), `translate(${x} ${y}) scale(${s})`),
    });
    return {
      pal: TOXIC,
      light: [90, 110],
      far: g(spires, 'translate(0 40)').replaceAll('#16070f', '#141306').replaceAll('#1d0a13', '#1a180a'),
      behind: tri(158, 276, 150, 5, '#b9b03a') + tri(158, 276, 112, 2, '#8d8730'),
      layers: [
        { svg: p('M432 20L340 60L300 110L316 190L360 216L432 200Z'), m: 'cloth', color: '#3a3420', puff: 20, fold: crease(424, 60, 316, 130, 8, 13) + crease(428, 120, 326, 172, 6, 12) + crease(428, 180, 356, 204, 4, 9) },
        { svg: p('M318 96L300 120L306 176L326 196L344 190L332 108Z'), m: 'gold', puff: 6 },
        { svg: g(p('M-26 -96L26 -96L26 -36C66 -22 76 14 72 48C66 84 34 96 0 96C-34 96 -66 84 -72 48C-76 14 -66 -22 -26 -36Z'), 'translate(236 126) rotate(-122) scale(.86)'), m: 'glass', color: '#a9b89a', puff: 16 },
        { svg: g(p('M-66 40C-30 20 20 60 70 30C70 76 36 92 0 92C-36 92 -64 78 -66 40Z M-20 -90L20 -90L18 20L-40 30Z'), 'translate(236 126) rotate(-122) scale(.86)'), m: 'gold', color: '#93b81c', puff: 12 },
        { svg: p('M312 112L270 92L236 94L232 106L262 112L236 122L234 136L266 136L240 150L242 164L272 160L254 176L262 186L292 180L318 176Z'), m: 'leather', color: '#6b4a2c', puff: 8, fold: crease(244, 112, 300, 122, 2, 4) + crease(244, 140, 300, 144, 2, 4) + crease(250, 166, 300, 164, 2, 4) },
        drop(148, 206, 0.62),
        drop(170, 284, 0.9),
        drop(140, 372, 1.2),
        { svg: p('M20 470L150 440L216 462L290 438L412 468L432 590L0 590Z'), m: 'leather', color: '#4a2f1c', puff: 9 },
        { svg: p('M36 462C90 430 160 430 212 462C260 430 340 430 396 460L414 560C340 530 262 540 216 570C160 536 90 534 16 562Z'), m: 'paper', color: '#ddd3a2', puff: 11, fold: [0, 1, 2, 3].map((i) => crease(240, 474 + i * 20, 372, 462 + i * 20, -10, 3)).join('') + crease(214, 462, 216, 568, 0, 8) },
        { svg: p('M92 470L118 452L160 444L196 464L188 500L200 530L160 524L140 552L116 520L78 520L98 494Z'), m: 'shadow', color: '#2a3208', puff: 6 },
      ],
      front: p('M108 474L130 458L160 452L184 468L176 496L184 516L156 512L140 534L122 510L98 510L110 492Z', 'fill="none" stroke="#e8ff5a" stroke-width="4"') + line('M126 452C110 420 136 404 122 378M196 456C212 424 190 410 206 386', 3, '#c9d85a'),
      mist: 0.35,
    };
  },

  // The faithful stand in a ring and sing a buried book back into the air
  'mer-chant': () => {
    const back = (x: number, y: number, s: number, color: string): Layer[] =>
      move(
        [
          { svg: p('M0 -60L-34 -20L-44 26L-86 70L-104 250L104 250L86 70L44 26L34 -20Z'), m: 'cloth', color, puff: 18, fold: crease(-4, -46, -26, 30, -6, 9) + crease(4, -46, 26, 30, 6, 9) + crease(-40, 70, -60, 250, 4, 12) + crease(0, 50, 0, 250, 4, 13) + crease(40, 70, 60, 250, -4, 12) },
        ],
        `translate(${x} ${y}) scale(${s})`
      );
    return {
      pal: VIOLET,
      light: [216, 190],
      far: coldSpires,
      behind: c(216, 190, 118, 'fill="#7a5ae0" opacity=".55"') + c(216, 190, 146, 'fill="none" stroke="#b49bff" stroke-width="3"') + tri(216, 196, 140, 4, '#d7c8ff') + p('M180 420L252 420L300 180L132 180Z', 'fill="#a98cff" opacity=".35"'),
      layers: [
        { svg: p('M96 176C130 146 180 146 214 176L218 176C252 146 302 146 336 176L346 266C300 240 256 246 216 272C176 246 132 240 86 266Z'), m: 'leather', color: '#5a2a4a', puff: 8 },
        { svg: p('M104 164C140 134 184 140 214 168L216 258C180 234 136 230 98 252Z') + p('M328 164C292 134 248 140 218 168L216 258C252 234 296 230 334 252Z'), m: 'paper', color: '#e9e0f4', puff: 9, fold: [0, 1, 2, 3].map((i) => crease(124, 172 + i * 17, 200, 180 + i * 17, 7, 3) + crease(308, 172 + i * 17, 232, 180 + i * 17, -7, 3)).join('') },
        ...back(46, 336, 0.62, '#4a3a78'),
        ...back(386, 336, 0.62, '#4a3a78'),
        ...back(130, 372, 0.78, '#40316c'),
        ...back(302, 372, 0.78, '#40316c'),
        ...back(216, 440, 1.02, '#33275a'),
      ],
      front: tri(158, 196, 15, 3, '#8a5cff') + tri(276, 196, 15, 3, '#8a5cff') + [0, 1, 2].map((i) => line(`M${60 + i * 20} ${300 - i * 24}C${100 + i * 10} ${260 - i * 30} ${70 + i * 20} ${210 - i * 30} ${130 + i * 16} ${150 - i * 36}M${372 - i * 20} ${300 - i * 24}C${332 - i * 10} ${260 - i * 30} ${362 - i * 20} ${210 - i * 30} ${302 - i * 16} ${150 - i * 36}`, 2, '#cbb9ff')).join(''),
      mist: 0.5,
      embers: 0.9,
    };
  },
};
