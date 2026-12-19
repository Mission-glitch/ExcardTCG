// Draws a picture for every card that has no painted artwork yet.
// Run: npx tsx scripts/make-card-art.ts   ->  public/assets/cards/<card id>.svg
// To use a painted picture instead, put the image in that folder and change the card's `art` in shared/cards.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { CARD_DEFS } from '../shared/cards';

const W = 432;
const H = 576;

/** solid = silhouette (gets rim light), detail = glowing parts drawn on top */
interface Part {
  solid?: string;
  detail?: string;
}
interface Art extends Part {
  behind?: string;
}

const p = (d: string, extra = '') => `<path d="${d}" ${extra}/>`;
const c = (x: number, y: number, r: number, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;
const e = (x: number, y: number, rx: number, ry: number, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${extra}/>`;
const g = (inner: string, t: string) => `<g transform="${t}">${inner}</g>`;
const line = (d: string, w = 3, color = 'var(--g)') =>
  p(d, `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const GLOW = 'fill="var(--g)"';
const LIGHT = 'fill="var(--l)"';

function join(...parts: Part[]): Art {
  return {
    solid: parts.map((x) => x.solid ?? '').join(''),
    detail: parts.map((x) => x.detail ?? '').join(''),
  };
}
const move = (part: Part, t: string): Part => ({
  solid: part.solid ? g(part.solid, t) : '',
  detail: part.detail ? g(part.detail, t) : '',
});

// ===== FIGURE PARTS (head centre 216,200) =====
const eyes = (y = 200, gap = 14) => p(`M${216 - gap - 9} ${y - 3}L${216 - gap + 7} ${y + 3}L${216 - gap - 6} ${y + 5}Z`, LIGHT) + p(`M${216 + gap + 9} ${y - 3}L${216 + gap - 7} ${y + 3}L${216 + gap + 6} ${y + 5}Z`, LIGHT);

const HEAD: Record<string, Part> = {
  hood: { solid: p('M216 132C170 138 156 190 164 250L268 250C276 190 262 138 216 132Z'), detail: p('M216 160C190 164 184 200 190 236L242 236C248 200 242 164 216 160Z', 'fill="#05060f"') + eyes(204, 11) },
  tophat: { solid: c(216, 204, 36) + p('M180 84L252 84L246 170L186 170Z') + e(216, 170, 64, 11), detail: p('M185 150L247 150L246 164L186 164Z', GLOW) + eyes(202) },
  witch: { solid: c(216, 206, 36) + p('M170 182C186 140 190 108 250 70C238 112 252 146 264 182Z') + e(216, 184, 82, 13), detail: p('M173 168C200 178 236 178 261 168L264 180C236 190 198 190 170 180Z', GLOW) + eyes(206) },
  helm: { solid: p('M174 206C172 146 260 146 258 206L252 246L216 262L180 246Z'), detail: line('M188 206L244 206', 5, 'var(--l)') + line('M216 206L216 246', 3) },
  plume: { solid: p('M174 206C172 146 260 146 258 206L252 246L216 262L180 246Z') + p('M206 156C206 92 280 82 318 138C286 124 250 134 230 162Z'), detail: line('M188 206L244 206', 5, 'var(--l)') + line('M222 148C240 112 274 106 300 124', 3) },
  kettle: { solid: c(216, 208, 35) + p('M176 190C178 148 254 148 256 190Z') + e(216, 190, 60, 9), detail: eyes(208) },
  hair: { solid: c(216, 202, 37) + p('M176 206C168 148 262 138 258 200C282 236 268 278 286 300C252 296 250 250 248 216L184 216C180 250 176 270 158 284C168 250 166 230 176 206Z'), detail: eyes(204) },
  ponytail: { solid: c(216, 202, 36) + p('M178 204C174 150 258 148 256 198L238 186L192 188Z') + p('M250 176C304 160 340 200 332 268C316 226 286 206 250 204Z'), detail: eyes(204) + line('M252 178L258 200', 5) },
  bun: { solid: c(216, 204, 36) + c(216, 152, 20) + p('M178 206C174 156 258 156 254 206L238 184L194 184Z'), detail: eyes(206) + line('M184 206A14 14 0 0 1 212 206A14 14 0 0 1 184 206M220 206A14 14 0 0 1 248 206A14 14 0 0 1 220 206M212 206L220 206', 2.5) },
  horns: { solid: p('M178 206C172 156 260 156 254 206L240 250L216 264L192 250Z') + p('M184 172C140 160 124 118 138 78C152 118 176 134 204 152Z') + p('M248 172C292 160 308 118 294 78C280 118 256 134 228 152Z'), detail: eyes(206) + line('M200 238L208 230L216 238L224 230L232 238', 3) },
  skull: { solid: c(216, 198, 42) + p('M190 220L242 220L236 254L196 254Z'), detail: skull(216, 200, 1) },
};
function skull(x: number, y: number, s: number): string {
  return g(
    p('M0 -38C-28 -38 -38 -18 -36 4C-35 16 -24 18 -22 24L-20 44L20 44L22 24C24 18 35 16 36 4C38 -18 28 -38 0 -38Z', 'fill="#dfe7e2"') +
      e(-15, 2, 10, 11, 'fill="#06070f"') + e(15, 2, 10, 11, 'fill="#06070f"') + c(-15, 3, 4, GLOW) + c(15, 3, 4, GLOW) +
      p('M0 12L-5 22L5 22Z', 'fill="#06070f"') + line('M-10 30L-10 43M0 30L0 43M10 30L10 43', 2.5, '#06070f'),
    `translate(${x} ${y}) scale(${s})`
  );
}

const BODY: Record<string, Part> = {
  cloak: { solid: p('M216 232C150 244 126 296 112 384L78 576L354 576L320 384C306 296 282 244 216 232Z'), detail: line('M216 262L216 576M176 280C168 380 152 480 140 576M256 280C264 380 280 480 292 576', 2.5) + c(216, 268, 9, LIGHT) },
  armor: { solid: p('M152 258L280 258L290 400L312 576L120 576L142 400Z') + e(140, 286, 44, 36) + e(292, 286, 44, 36) + p('M104 300L132 310L126 420L96 416Z') + p('M328 300L300 310L306 420L336 416Z'), detail: line('M162 276L216 330L270 276M216 330L216 420M146 412L286 412M108 284C122 266 150 262 172 276M324 284C310 266 282 262 260 276', 3) },
  robe: { solid: p('M216 236C160 246 142 290 136 360L104 576L328 576L296 360C290 290 272 246 216 236Z') + p('M150 270C110 310 84 360 76 420L130 438C140 390 152 350 168 330Z') + p('M282 270C322 310 348 360 356 420L302 438C292 390 280 350 264 330Z'), detail: line('M188 250L216 300L244 250M216 300L216 576M78 414L130 432M354 414L302 432', 3) },
  coat: { solid: p('M164 252L268 252L300 420L330 576L238 576L216 440L194 576L102 576L132 420Z') + p('M166 258C120 300 104 350 108 410L140 412C142 360 156 330 176 312Z') + p('M266 258C312 300 328 350 324 410L292 412C290 360 276 330 256 312Z'), detail: line('M190 254L216 320L242 254M216 320L216 430', 3) + c(216, 344, 4, LIGHT) + c(216, 372, 4, LIGHT) + c(216, 400, 4, LIGHT) },
  brute: { solid: p('M216 232C110 222 62 290 54 400L34 510L92 536L122 440L112 576L320 576L310 440L340 536L398 510L378 400C370 290 322 222 216 232Z'), detail: line('M170 300C190 320 206 320 216 308C226 320 242 320 262 300M216 320L216 440M180 360L252 360M184 396L248 396M54 506L50 540M70 514L70 548M86 522L92 552M378 506L382 540M362 514L362 548M346 522L340 552', 3.5) },
  bones: { solid: p('M196 250L236 250L232 440L200 440Z') + p('M150 268L282 268L268 400L164 400Z') + p('M152 270L108 360L92 452L112 456L134 372L172 296Z') + p('M280 270L324 360L340 452L320 456L298 372L260 296Z') + p('M170 440L262 440L286 576L246 576L216 480L186 576L146 576Z'), detail: line('M216 256L216 446M216 284C180 270 158 290 162 306M216 284C252 270 274 290 270 306M216 316C180 302 162 320 168 336M216 316C252 302 270 320 264 336M216 348C186 336 170 350 176 364M216 348C246 336 262 350 256 364M180 452C196 470 236 470 252 452', 7, '#dfe7e2') + line('M152 274L118 364L100 450M280 274L314 364L332 450', 7, '#dfe7e2') },
};

/** Things to hold. Left hand is near (100,420), right hand near (332,420). */
const ITEM = {
  wand: { solid: line('M332 420L372 300', 7, 'inherit'), detail: star(376, 288, 24) } as Part,
  orb: { detail: c(346, 372, 44, 'fill="url(#orb)"') + star(346, 372, 22) } as Part,
  sparks: { detail: star(82, 300, 22) + star(350, 290, 30) + star(388, 372, 15) + star(58, 384, 13) + line('M84 320C110 400 320 400 350 316', 2.5) } as Part,
  book: { solid: p('M140 400C170 384 200 388 216 402C232 388 262 384 292 400L292 480C262 466 232 470 216 484C200 470 170 466 140 480Z'), detail: p('M150 406C174 394 200 398 212 410L212 472C196 462 172 460 150 468Z', LIGHT) + p('M282 406C258 394 232 398 220 410L220 472C236 462 260 460 282 468Z', LIGHT) + line('M162 420L200 424M162 436L200 440M232 424L270 420M232 440L270 436', 2.5, '#1b1440') } as Part,
  quill: { solid: p('M322 420C326 360 352 300 396 268C392 330 366 380 330 424Z'), detail: line('M324 428L388 284', 3) + p('M96 372L176 372L170 470L90 470Z', LIGHT) + line('M108 392L160 392M106 410L158 410M104 428L148 428', 3, '#1b1440') } as Part,
  cards: { detail: [-34, -14, 6, 26].map((a, i) => g(p('M-24 -86L24 -86L24 -18L-24 -18Z', `fill="${i % 2 ? '#efe7ff' : '#2a1453'}" stroke="var(--g)" stroke-width="3"`) + p('M0 -66L10 -52L0 -38L-10 -52Z', i % 2 ? 'fill="#7c1fd0"' : LIGHT), `translate(340 424) rotate(${a})`)).join('') } as Part,
  spear: { solid: line('M344 576L344 112', 10, 'inherit') + p('M344 60L364 116L344 140L324 116Z'), detail: line('M344 72L344 128', 3, 'var(--l)') + p('M346 140L386 154L348 172Z', GLOW) } as Part,
  bow: { solid: p('M88 250C40 320 40 440 88 510L98 504C62 440 62 320 98 256Z'), detail: line('M92 254L152 380L92 506', 2.5, 'var(--l)') + line('M30 380L210 380', 5) + p('M14 380L44 366L38 380L44 394Z', LIGHT) } as Part,
  shield: { solid: p('M76 320L216 290L356 320C356 430 310 510 216 560C122 510 76 430 76 320Z'), detail: line('M96 334L216 308L336 334C334 424 296 490 216 536C136 490 98 424 96 334Z', 4) + p('M216 350L232 396L280 398L242 426L256 474L216 446L176 474L190 426L152 398L200 396Z', LIGHT) } as Part,
  sword: { solid: p('M330 440L340 440L352 170L342 130L330 170Z') + p('M306 428L366 432L366 444L306 440Z'), detail: line('M341 150L336 426', 3, 'var(--l)') } as Part,
  twinblades: { solid: p('M92 430L104 426L46 190L30 160L32 200Z') + p('M340 430L328 426L386 190L402 160L400 200Z'), detail: line('M36 180L98 424M396 180L334 424', 3, 'var(--l)') + line('M20 300C80 250 120 250 160 280M412 300C352 250 312 250 272 280', 2.5) } as Part,
  trumpet: { solid: p('M236 226L378 178L398 130L420 250L384 206L240 240Z'), detail: line('M250 230L384 192', 3, 'var(--l)') + line('M404 110C424 126 430 150 428 176M390 96C396 88 404 84 412 82M410 262C420 268 426 278 428 288', 4) + p('M292 218L336 206L340 284L316 264L298 290Z', GLOW) } as Part,
  flag: { solid: line('M344 576L344 70', 9, 'inherit') + p('M344 80C296 60 250 104 196 78C174 70 150 72 132 80L140 190C180 168 220 200 262 190C296 180 320 176 344 186Z'), detail: p('M240 104L250 126L274 128L256 144L262 168L240 154L218 168L224 144L206 128L230 126Z', LIGHT) + line('M140 180C180 158 220 190 262 180C296 170 320 166 340 176', 3) } as Part,
  baton: { solid: line('M332 420L392 250', 10, 'inherit') + line('M100 420L70 300', 14, 'inherit'), detail: c(394, 246, 9, LIGHT) + line('M56 286C66 270 80 268 88 280', 4) } as Part,
  shovel: { solid: line('M340 576L352 220', 10, 'inherit') + p('M326 130L382 132L376 206L352 228L330 204Z'), detail: line('M336 142L372 144', 3, 'var(--l)') + c(96, 400, 22, 'fill="url(#orb)"') + line('M82 378L96 352L110 378M82 424L110 424M82 378L82 424M110 378L110 424', 4) } as Part,
  chains: { detail: [0, 1].map((s) => Array.from({ length: 8 }, (_, i) => g(e(0, 0, 15, 9, 'fill="none" stroke="var(--l)" stroke-width="5"'), `translate(${s ? 328 + i * 13 : 104 - i * 13} ${430 - i * 46}) rotate(${s ? -70 : 70})`)).join('')).join('') } as Part,
  wings: { solid: p('M150 290C90 210 60 160 10 140C24 200 14 240 0 290C40 270 60 290 70 330C96 310 130 320 150 350Z') + p('M282 290C342 210 372 160 422 140C408 200 418 240 432 290C392 270 372 290 362 330C336 310 302 320 282 350Z'), detail: line('M146 300C100 230 60 180 16 148M286 300C332 230 372 180 416 148', 3) } as Part,
};

function star(x: number, y: number, r: number): string {
  const k = r * 0.16;
  return p(`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`, LIGHT);
}
const fig = (head: keyof typeof HEAD, body: keyof typeof BODY, ...items: Part[]) => join(BODY[body], HEAD[head], ...items);
const flame = (x: number, y: number, s: number): string =>
  g(p('M0 0C-44 -14 -40 -64 -12 -92C-14 -66 0 -62 4 -84C6 -108 -4 -118 2 -140C40 -104 56 -30 0 0Z', GLOW) + p('M2 -4C-20 -14 -18 -38 -2 -56C2 -40 10 -44 12 -60C30 -34 24 -10 2 -4Z', LIGHT), `translate(${x} ${y}) scale(${s})`);
const circleRune = (x: number, y: number, r: number): string => {
  const pts = Array.from({ length: 7 }, (_, i) => [x + Math.cos((i * 3 * 2 * Math.PI) / 7 - 1.57) * r * 0.82, y + Math.sin((i * 3 * 2 * Math.PI) / 7 - 1.57) * r * 0.82]);
  return c(x, y, r, 'fill="none" stroke="var(--g)" stroke-width="4"') + c(x, y, r * 0.84, 'fill="none" stroke="var(--g)" stroke-width="2"') + line(`M${pts.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`, 2);
};
const boneHand = (x: number, y: number, s: number): Part => ({
  detail: g(line('M0 150L0 40M-14 44L-34 -8L-38 -46M-6 36L-14 -30L-12 -78M6 36L10 -32L14 -80M16 44L32 -12L40 -50M-12 62L-46 36L-60 12', 11, '#dfe7e2') + c(0, 46, 20, 'fill="#dfe7e2"'), `translate(${x} ${y}) scale(${s})`),
});
const soldier = (x: number, y: number, s: number): Part => move(fig('kettle', 'armor', ITEM.spear), `translate(${x} ${y}) scale(${s})`);

// Wonderland pieces
const heart = (x: number, y: number, r: number, extra = GLOW): string =>
  p(`M${x} ${y + r}C${x - r * 1.7} ${y - r * 0.1} ${x - r * 0.8} ${y - r * 1.3} ${x} ${y - r * 0.45}C${x + r * 0.8} ${y - r * 1.3} ${x + r * 1.7} ${y - r * 0.1} ${x} ${y + r}Z`, extra);
const clock = (x: number, y: number, r: number, turn: number): string => {
  const at = (a: number, d: number) => `${(x + Math.sin(a * 2 * Math.PI) * r * d).toFixed(1)} ${(y - Math.cos(a * 2 * Math.PI) * r * d).toFixed(1)}`;
  return (
    c(x, y, r, 'fill="#fff7ee"') + c(x, y, r, `fill="none" stroke="var(--g)" stroke-width="${(r * 0.1).toFixed(1)}"`) +
    Array.from({ length: 12 }, (_, i) => line(`M${at(i / 12, 0.72)}L${at(i / 12, 0.86)}`, r * 0.05, '#3a2148')).join('') +
    line(`M${x} ${y}L${at(turn, 0.46)}`, r * 0.08, '#3a2148') + line(`M${x} ${y}L${at(turn * 5 + 0.15, 0.68)}`, r * 0.05, '#3a2148') + c(x, y, r * 0.07, GLOW)
  );
};
const suitShape = (suit: string): string =>
  suit === 'heart' ? heart(0, 0, 20, 'fill="#d6184f"')
    : suit === 'diamond' ? p('M0 -24L17 0L0 24L-17 0Z', 'fill="#d6184f"')
      : suit === 'spade' ? g(heart(0, 0, 20, 'fill="#2b1a4a"'), 'rotate(180)') + p('M-3 4L3 4L7 26L-7 26Z', 'fill="#2b1a4a"')
        : c(0, -11, 10, 'fill="#2b1a4a"') + c(-11, 5, 10, 'fill="#2b1a4a"') + c(11, 5, 10, 'fill="#2b1a4a"') + p('M-3 0L3 0L7 26L-7 26Z', 'fill="#2b1a4a"');
const playing = (suit: string): string => `<rect x="-42" y="-60" width="84" height="120" rx="10" fill="#fff7ee" stroke="var(--g)" stroke-width="4"/>${suitShape(suit)}`;
const butterfly = (x: number, y: number, s: number): string =>
  g([1, -1].map((m) => g(p('M0 0C12 -46 56 -42 42 -4C46 30 12 34 0 0Z', GLOW) + e(26, -14, 8, 11, LIGHT), `scale(${m} 1)`)).join('') + line('M0 -18L0 18', 4, 'var(--d)'), `translate(${x} ${y}) scale(${s}) rotate(-12)`);
const CUP = (x: number, y: number, s: number): Part => ({
  solid: g(p('M-62 -40L62 -40C60 20 34 46 0 46C-34 46 -60 20 -62 -40Z') + p('M58 -28C104 -36 100 24 44 22L48 8C80 8 80 -18 56 -14Z') + e(0, 52, 78, 11), `translate(${x} ${y}) scale(${s})`),
  detail: g(e(0, -40, 60, 10, GLOW) + heart(0, 2, 15) + line('M-70 54L70 54', 3), `translate(${x} ${y}) scale(${s})`),
});
const cardGuard = (suit: string, x: number, y: number, s: number): Art => ({
  solid: g(c(216, 150, 36) + p('M176 138C178 96 254 96 256 138Z') + p('M128 210L304 210L304 450L128 450Z') + p('M128 220L84 330L104 340L140 280Z') + p('M304 220L348 330L328 340L292 280Z') + p('M160 450L196 450L190 560L156 560Z') + p('M236 450L272 450L276 560L242 560Z'), `translate(${x} ${y}) scale(${s})`),
  detail: g(`<rect x="140" y="222" width="152" height="216" rx="12" fill="#fff7ee" stroke="var(--g)" stroke-width="5"/>` + g(suitShape(suit), 'translate(216 330) scale(2.4)') + g(suitShape(suit), 'translate(164 250) scale(.6)') + g(suitShape(suit), 'translate(268 410) rotate(180) scale(.6)') + eyes(154), `translate(${x} ${y}) scale(${s})`),
});
const BUNNY_DOLL: Required<Part> = {
  solid: c(216, 220, 70) + p('M172 170C140 110 130 50 158 34C188 50 200 110 204 158Z') + p('M228 158C236 110 260 60 296 76C310 100 290 150 258 176Z') + p('M160 284L272 284L296 456L136 456Z') + p('M162 292L92 372L110 394L178 346Z') + p('M270 292L340 372L322 394L254 346Z') + p('M150 450L204 450L200 546L144 546Z') + p('M228 450L282 450L288 546L232 546Z'),
  detail: c(192, 214, 13, LIGHT) + line('M228 202L252 226M252 202L228 226', 6, 'var(--l)') + line('M190 250L244 250M200 243L200 257M217 243L217 257M234 243L234 257', 3.5) + heart(216, 352, 26) + line('M216 290L216 320M150 452L282 452', 3) + p('M170 290L216 304L170 320ZM262 290L216 304L262 320Z', GLOW),
};

// Back-alley pieces
const bottle = (x: number, y: number, s: number, turn = 0): Part => ({
  solid: g(p('M-16 -70L16 -70L16 -30C50 -18 58 10 58 40C58 76 40 88 0 88C-40 88 -58 76 -58 40C-58 10 -50 -18 -16 -30Z') + p('M-20 -92L20 -92L18 -72L-18 -72Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
  detail: g(p('M-48 30C-20 18 20 44 48 28C52 66 34 78 0 78C-34 78 -52 66 -48 30Z', GLOW) + c(-16, 52, 6, LIGHT) + c(14, 60, 4, LIGHT) + c(8, 44, 3, LIGHT) + line('M-38 10C-36 -4 -28 -12 -16 -16', 4, 'var(--l)') + line('M-18 -60L18 -60', 3), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
});
const dagger = (x: number, y: number, s: number, turn: number): Part => ({
  solid: g(p('M-15 -20L-12 -150L0 -184L12 -150L15 -20Z') + p('M-44 -20C-20 -8 20 -8 44 -20L40 -2C20 4 -20 4 -40 -2Z') + p('M-9 0L9 0L8 62L-8 62Z') + c(0, 72, 13), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
  detail: g(line('M0 -168L0 -26', 4, 'var(--l)') + p('M2 -164L12 -148L14 -24L2 -24Z', 'fill="var(--g)" opacity=".55"') + line('M-8 14L8 22M-8 30L8 38M-8 46L8 54', 3) + c(0, 72, 5, LIGHT), `translate(${x} ${y}) rotate(${turn}) scale(${s})`),
});
const chain = (x: number, y: number, n: number, turn: number): string =>
  g(Array.from({ length: n }, (_, i) => e(i * 24, 0, i % 2 ? 15 : 12, i % 2 ? 4 : 9, 'fill="none" stroke="var(--g)" stroke-width="6"')).join(''), `translate(${x} ${y}) rotate(${turn})`);
const page = (x: number, y: number, s: number, turn: number): string =>
  g(p('M-60 -80L50 -80L60 -70L60 80L-60 80Z', LIGHT) + line('M-42 -54L36 -54M-42 -34L42 -34M-42 -14L30 -14M-42 6L40 6', 5, 'var(--s)'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);
const smoke = (y: number, o: number): string => p(`M0 ${y}C70 ${y - 60} 120 ${y + 30} 200 ${y - 20}C290 ${y - 70} 350 ${y + 20} 432 ${y - 30}L432 576L0 576Z`, `fill="var(--d)" opacity="${o}"`);

// ===== ONE PICTURE PER CARD =====
const ART: Record<string, () => Art> = {
  'token-silver-soldier': () => fig('kettle', 'armor', ITEM.spear),
  'token-ill-spark': () => ({ behind: circleRune(216, 250, 140), detail: star(216, 250, 150) + c(216, 250, 46, 'fill="url(#orb)"') + star(96, 130, 34) + star(340, 390, 42) + star(330, 110, 22) }),
  'token-dream-doll': () => ({ behind: clock(216, 220, 150, 0.8), solid: BUNNY_DOLL.solid, detail: BUNNY_DOLL.detail }),
  'token-dream-true': () => ({ behind: clock(216, 200, 176, 0), solid: join(BODY.robe, HEAD.hair).solid + p('M190 168L174 116L216 138L258 116L242 168Z'), detail: join(BODY.robe, HEAD.hair).detail + star(216, 120, 34) + [[70, 170], [362, 150], [84, 420], [350, 440]].map(([x, y]) => butterfly(x, y, 0.8)).join('') }),
  'token-playing-card': () => cardGuard('heart', 0, 0, 1),
  'alice-clock-rabbit': () => join({ solid: p('M180 170C150 100 150 40 176 20C204 40 204 110 204 164Z') + p('M228 164C228 110 240 44 270 30C290 56 276 120 252 172Z') + c(216, 204, 46) }, BODY.coat, { detail: p('M180 130C170 90 170 60 178 46C190 70 192 110 194 140Z', GLOW) + p('M240 140C242 110 252 72 266 54C274 78 262 116 250 144Z', GLOW) + eyes(202, 18) + p('M208 222L224 222L216 232Z', LIGHT) + line('M184 224L150 216M184 230L152 236M248 224L282 216M248 230L280 236', 2) + clock(338, 420, 46, 0.3) + line('M300 400C280 380 262 372 240 372', 3) }),
  'alice-rag-doll': () => ({ solid: BUNNY_DOLL.solid, detail: BUNNY_DOLL.detail + line('M140 470L180 500M146 494L174 474M262 420L290 440M266 440L286 418', 4, 'var(--l)') }),
  'alice-cheshire': () => ({ solid: p('M110 250C96 170 110 110 124 90L176 140C200 130 232 130 256 140L308 90C322 110 336 170 322 250C316 330 270 366 216 366C162 366 116 330 110 250Z') + p('M330 360C420 330 420 440 350 450C300 458 300 520 380 520C440 520 440 470 420 450C440 520 360 576 300 540C240 500 270 440 330 420C370 406 360 380 330 384Z'), detail: e(168, 216, 26, 18, LIGHT) + e(264, 216, 26, 18, LIGHT) + e(168, 216, 5, 16, 'fill="#1b0a2c"') + e(264, 216, 5, 16, 'fill="#1b0a2c"') + p('M128 262C170 300 262 300 304 262C296 342 136 342 128 262Z', LIGHT) + line('M152 280L156 318M178 290L180 328M204 294L204 332M230 294L230 332M254 290L252 328M280 280L276 318', 3, '#1b0a2c') + line('M190 130L196 164M216 126L216 162M242 130L236 164M336 352C400 344 404 430 350 436', 6) }),
  'alice-tea-guest': () => join(fig('ponytail', 'coat'), { solid: CUP(300, 420, 0.8).solid, detail: CUP(300, 420, 0.8).detail }),
  'alice-hatter': () => join(fig('tophat', 'coat'), { solid: p('M256 130L300 96L296 150Z'), detail: p('M262 126L292 106L288 144Z', LIGHT) + c(98, 400, 15, GLOW) + c(98, 356, 12, LIGHT) + c(98, 320, 9, GLOW) }, move(CUP(0, 0, 1), 'translate(340 412) scale(.62)')),
  'alice-card-soldier': () => join(cardGuard('spade', 0, 0, 1), ITEM.spear),
  'alice-heart-knight': () => join(fig('plume', 'armor', ITEM.shield), { detail: p('M140 380L292 380L292 470L140 470Z', 'fill="var(--d)"') + heart(216, 420, 76) }),
  'alice-dream-keeper': () => ({ behind: p('M300 60A150 150 0 1 0 380 320A120 120 0 1 1 300 60Z', LIGHT), ...join(BODY.cloak, HEAD.hood, { solid: line('M100 576L100 180', 9, 'inherit') + p('M100 190C60 190 50 130 100 120C124 116 140 136 130 150C112 136 84 150 100 190Z'), detail: c(134, 214, 26, 'fill="url(#orb)"') + star(134, 214, 26) + line('M110 160L134 190', 3) + star(330, 300, 16) + star(356, 250, 10) }) }),
  'alice-queen-hearts': () => join(BODY.robe, { solid: c(216, 204, 38) + p('M160 168L150 92L188 132L216 76L244 132L282 92L272 168Z') + p('M120 300C70 260 80 200 130 214C150 180 180 220 176 262Z') + p('M312 300C362 260 352 200 302 214C282 180 252 220 256 262Z') + line('M346 576L346 250', 9, 'inherit') }, { detail: eyes(206) + heart(216, 146, 22) + heart(346, 222, 46) + heart(216, 356, 40) + line('M162 162L270 162', 5) }),
  'alice-afternoon-tea': () => ({ behind: c(216, 220, 150, 'fill="url(#orb)"'), ...join(CUP(216, 350, 1.7), { detail: line('M170 190C140 150 200 130 170 80M220 180C190 140 250 110 220 60M270 190C240 150 300 130 270 80', 6, 'var(--l)') }) }),
  'alice-drink-me': () => ({ behind: c(216, 300, 190, 'fill="url(#orb)"'), solid: p('M184 90L248 90L248 190C320 220 330 300 330 400C330 480 300 510 216 510C132 510 102 480 102 400C102 300 112 220 184 190Z') + p('M190 50L242 50L246 92L186 92Z'), detail: p('M124 340C160 320 200 360 240 338C270 324 296 330 308 340L306 410C304 470 276 488 216 488C156 488 128 470 126 410Z', GLOW) + p('M150 262L282 250L288 316L156 328Z', LIGHT) + heart(220, 290, 26) + c(176, 400, 10, LIGHT) + c(248, 440, 14, LIGHT) + c(226, 382, 7, LIGHT) + line('M200 110L200 190', 5, 'var(--l)') }),
  'alice-wake-up': () => ({ behind: [...Array(12)].map((_, i) => g(p('M-12 -330L12 -330L0 -120Z', 'fill="var(--l)" opacity=".55"'), `translate(216 290) rotate(${i * 30})`)).join(''), solid: c(120, 140, 48) + c(312, 140, 48) + line('M140 440L104 500M292 440L328 500', 18, 'inherit') + c(216, 300, 160), detail: clock(216, 300, 136, 0.08) + line('M216 110L216 140M196 104L236 104', 8) }),
  'alice-rabbit-hole': () => ({ detail: [...Array(9)].map((_, i) => g(`<ellipse cx="0" cy="0" rx="${205 - i * 22}" ry="${250 - i * 27}" fill="${i % 2 ? 'var(--g)' : 'var(--d)'}" opacity="${(0.95 - i * 0.03).toFixed(2)}"/>`, `translate(${216 + Math.round(Math.sin(i * 0.8) * 9)} ${280 + i * 5}) rotate(${i * 14})`)).join('') + g(playing('diamond'), 'translate(110 130) rotate(-30) scale(.9)') + g(playing('heart'), 'translate(318 210) rotate(24) scale(.75)') + g(playing('club'), 'translate(170 330) rotate(50) scale(.5)') + g(clock(0, 0, 40, 0.4), 'translate(290 400) rotate(20)') }),
  'alice-eternal-slumber': () => ({ behind: p('M290 50A130 130 0 1 0 366 270A106 106 0 1 1 290 50Z', LIGHT), solid: p('M30 430C60 380 140 372 180 404C240 380 340 390 402 430L402 500L30 500Z') + c(130, 372, 40) + p('M96 360C90 320 160 310 172 356C190 380 180 400 168 408L96 400Z') + p('M10 500L422 500L422 530L10 530Z') + p('M30 530L50 530L50 576L30 576Z') + p('M382 530L402 530L402 576L382 576Z'), detail: line('M112 376C118 382 126 382 132 376M142 376C148 382 156 382 162 376', 3, 'var(--l)') + [[210, 300, 26], [252, 240, 36], [304, 170, 50]].map(([x, y, s]) => line(`M${x} ${y}L${x + s} ${y}L${x} ${y + s}L${x + s} ${y + s}`, 6, 'var(--g)')).join('') + line('M190 420C250 400 330 410 396 440', 3) }),
  'alice-endless-tea': () => ({ ...join({ solid: p('M20 400L412 400L396 440L36 440Z') + p('M60 440L84 440L72 576L48 576Z') + p('M348 440L372 440L384 576L360 576Z') + p('M170 400C120 360 130 270 216 270C302 270 312 360 262 400Z') + p('M290 330C350 320 340 250 384 250L380 270C364 280 360 360 284 366Z') + p('M146 312C90 290 80 380 150 376L148 360C110 360 116 316 146 330Z') + p('M196 262L236 262L228 240C232 226 200 226 204 240Z') }, CUP(76, 366, 0.6), CUP(350, 372, 0.5), { detail: heart(216, 336, 40) + line('M20 400L412 400', 6) + line('M40 440C60 470 90 470 110 440C130 470 160 470 180 440C200 470 230 470 250 440C270 470 300 470 320 440C340 470 370 470 390 440', 4) }) }),

  'token-poison': () => ({ behind: c(216, 300, 180, 'fill="url(#orb)"'), ...join(bottle(216, 300, 2), { detail: skull(216, 350, 1.25) + line('M170 80C150 50 200 40 180 10M240 90C220 60 270 46 250 16', 6, 'var(--g)') }) }),
  'silas-apprentice': () => join(fig('hood', 'coat'), dagger(340, 400, 0.85, 24)),
  'silas-raven': () => ({ solid: p('M60 300C90 190 160 130 236 132C262 96 320 96 340 132L404 152L344 170C344 250 300 330 220 350L110 470L130 372L40 440L86 346L10 372Z') + p('M214 340L226 440L204 456M248 330L266 430L246 448', 'fill="none" stroke="inherit" stroke-width="9"') + p('M150 452L330 440L334 462L150 474Z'), detail: c(306, 136, 11, LIGHT) + c(308, 136, 5, 'fill="#05060f"') + line('M236 180C190 190 140 230 108 290M250 220C210 236 170 270 140 320M262 258C232 276 200 300 172 336', 4) + p('M344 138L402 152L346 160Z', GLOW) }),
  'silas-twin-blades': () => join(fig('ponytail', 'coat', ITEM.twinblades)),
  'silas-poisoner': () => join(fig('witch', 'robe'), bottle(344, 400, 0.72, 8), bottle(84, 420, 0.5, -12)),
  'silas-shadow-archer': () => join(fig('hood', 'cloak', ITEM.bow)),
  'silas-pathfinder': () => join(fig('hair', 'armor'), { solid: line('M344 470L344 250', 8, 'inherit') + p('M318 250L370 250L378 320L310 320Z') + p('M314 250L344 220L374 250Z'), detail: c(344, 288, 70, 'fill="url(#orb)"') + p('M344 262C326 284 328 306 344 312C360 306 362 284 344 262Z', LIGHT) }),
  'silas-debt-collector': () => join(fig('tophat', 'coat'), { detail: page(98, 410, 0.62, -8) + [0, 1, 2, 3, 4].map((i) => e(340 + (i % 2) * 5, 440 - i * 15, 32, 10, 'fill="var(--g)" stroke="var(--d)" stroke-width="3"')).join('') }),
  'silas-executioner': () => join(fig('horns', 'brute'), { solid: line('M356 576L356 150', 12, 'inherit') + p('M350 110C300 116 276 170 284 226C310 206 334 206 350 216ZM362 110C412 116 436 170 428 226C402 206 378 206 362 216Z'), detail: line('M292 206C286 170 306 134 344 124M420 206C426 170 406 134 368 124', 5, 'var(--l)') }),
  'silas-soul-sealer': () => join(fig('bun', 'robe'), { detail: circleRune(216, 400, 92) + chain(20, 330, 7, 24) + chain(412, 330, 7, 156) + p('M196 390L236 390L242 440L190 440Z', LIGHT) + line('M202 390C202 360 230 360 230 390', 7, 'var(--l)') + c(216, 412, 6, 'fill="var(--d)"') }),
  'silas-nameless': () => ({ behind: [-70, -46, -23, 0, 23, 46, 70].map((a) => { const d = dagger(0, -190, 0.9, 0); return g(g(d.solid ?? '', '') + (d.detail ?? ''), `translate(216 300) rotate(${a})`); }).join(''), ...join(fig('hood', 'cloak'), dagger(96, 440, 0.8, 190), dagger(336, 440, 0.8, 170)) }),
  'silas-backdoor': () => ({ solid: p('M110 500L110 210C110 60 322 60 322 210L322 500Z'), detail: p('M136 500L136 214C136 94 296 94 296 214L296 500Z', GLOW) + p('M136 500L136 214C136 110 206 96 226 130L226 500Z', 'fill="var(--d)"') + c(210, 320, 7, LIGHT) + g(join(BODY.cloak, HEAD.hood).solid ?? '', 'translate(172 296) scale(.42)') + g(eyes(204, 11), 'translate(172 296) scale(.42)') + p('M110 500L322 500L400 576L60 576Z', 'fill="var(--g)" opacity=".35"') }),
  'silas-vanish': () => ({ behind: g((fig('hood', 'cloak').solid ?? ''), 'translate(-70 0)').replace('<g ', '<g opacity=".3" '), solid: g(fig('hood', 'cloak').solid ?? '', 'translate(40 0)'), detail: g(eyes(204, 11), 'translate(40 0)') + [...Array(9)].map((_, i) => line(`M${20 + i * 6} ${190 + i * 40}C${80 + i * 8} ${170 + i * 40} ${120 + i * 6} ${214 + i * 40} ${196 - i * 4} ${188 + i * 40}`, 6 - i * 0.4, i % 2 ? 'var(--l)' : 'var(--g)')).join('') }),
  'silas-acid': () => ({ ...join({ detail: page(216, 360, 2.1, -6) + p('M120 300C150 280 170 330 200 310C240 290 250 340 290 320C330 310 340 360 320 400C330 450 300 440 296 480C290 520 270 470 250 440C230 420 220 470 200 500C186 520 180 450 160 430C120 420 100 340 120 300Z', 'fill="var(--d)"') + line('M120 300C150 280 170 330 200 310C240 290 250 340 290 320C330 310 340 360 320 400', 7) }, bottle(300, 130, 0.95, -118), { detail: p('M204 160C190 200 196 240 208 300C226 250 222 200 222 168Z', GLOW) + c(150, 250, 8, GLOW) + c(250, 240, 6, GLOW) }) }),
  'silas-contract': () => ({ ...join({ detail: page(216, 340, 2.2, 5) }, { detail: c(262, 452, 34, 'fill="#8d1f14"') + c(262, 452, 22, 'fill="none" stroke="var(--g)" stroke-width="4"') }, { detail: g(dagger(216, 250, 1.25, 184).solid ?? '', '').replace('<g ', '<g fill="var(--d)" ') + (dagger(216, 250, 1.25, 184).detail ?? '') }) }),
  'silas-dark-alley': () => ({ detail: p('M0 60L130 170L130 470L0 576Z', 'fill="var(--d)"') + p('M432 60L302 170L302 470L432 576Z', 'fill="var(--d)"') + line('M0 160L130 226M0 260L130 290M0 370L130 360M0 470L130 420M432 160L302 226M432 260L302 290M432 370L302 360M432 470L302 420', 3, 'var(--s)') + p('M130 470L302 470L432 576L0 576Z', 'fill="var(--g)" opacity=".22"') + c(302, 200, 80, 'fill="url(#orb)"') + p('M290 186L314 186L318 222L286 222Z', LIGHT) + line('M302 186L302 170L330 160', 5) + [[176, 330], [240, 372], [206, 420]].map(([x, y]) => p(`M${x - 14} ${y - 4}L${x - 3} ${y}L${x - 13} ${y + 5}ZM${x + 14} ${y - 4}L${x + 3} ${y}L${x + 13} ${y + 5}Z`, LIGHT)).join('') }),

  'trig-haunted': () => ({
    solid: [[216, 230, 1.35], [92, 330, 0.75], [344, 350, 0.8]].map(([x, y, s]) => g(p('M0 -110C-62 -110 -74 -40 -72 30L-84 130L-48 104L-24 138L0 108L26 138L48 104L84 130L72 30C74 -40 62 -110 0 -110Z'), `translate(${x} ${y}) scale(${s})`)).join(''),
    detail: [[216, 230, 1.35], [92, 330, 0.75], [344, 350, 0.8]].map(([x, y, s]) => g(e(-26, -34, 13, 19, LIGHT) + e(26, -34, 13, 19, LIGHT) + e(0, 22, 15, 26, GLOW), `translate(${x} ${y}) scale(${s})`)).join(''),
  }),
  // Desire: a burning heart between two reaching hands
  'trig-revealed': () => ({ behind: c(216, 260, 190, 'fill="url(#orb)"'), solid: p('M216 420C90 330 60 250 84 186C108 128 180 128 216 190C252 128 324 128 348 186C372 250 342 330 216 420Z'), detail: p('M216 382C124 312 102 250 118 204C136 168 184 172 216 232C248 172 296 168 314 204C330 250 308 312 216 382Z', GLOW) + flame(216, 340, 1.25) + [-2, -1, 0, 1, 2].map((i) => line(`M${216 + i * 40} ${112 - (2 - Math.abs(i)) * 16}L${216 + i * 50} ${72 - (2 - Math.abs(i)) * 22}`, 6, 'var(--l)')).join('') + star(70, 420, 24) + star(362, 420, 24) }),
  'ill-assistant': () => join(fig('bun', 'coat', ITEM.sparks), { detail: p('M0 0L92 0C70 180 96 380 40 576L0 576Z', 'fill="var(--s)" opacity=".75"') + p('M432 0L340 0C362 180 336 380 392 576L432 576Z', 'fill="var(--s)" opacity=".75"') + line('M92 0C70 180 96 380 40 576M340 0C362 180 336 380 392 576M50 0C40 200 54 380 16 576M382 0C392 200 378 380 416 576', 4) }),
  'ill-faceless': () => ({ behind: circleRune(216, 210, 190) + [-60, -30, 30, 60].map((a) => g(p('M-34 -44C-12 -54 12 -54 34 -44C38 2 26 36 0 52C-26 36 -38 2 -34 -44Z', LIGHT) + e(-13, -10, 8, 5, 'fill="var(--d)"') + e(13, -10, 8, 5, 'fill="var(--d)"') + line('M-12 20C-4 28 4 28 12 20', 4, 'var(--d)'), `translate(216 300) rotate(${a}) translate(0 -224)`)).join(''), solid: join(BODY.cloak, HEAD.tophat).solid, detail: BODY.cloak.detail + p('M185 150L247 150L246 164L186 164Z', GLOW) + e(216, 206, 27, 31, LIGHT) }),
  'ill-double-act': () => ({ behind: circleRune(216, 280, 200), ...join(...[[-74, -8], [74, 8]].map(([x, a], i) => ({ solid: g(p('M-86 -124L86 -124L86 124L-86 124Z'), `translate(${216 + x} 290) rotate(${a})`), detail: g(line('M-74 -112L74 -112L74 112L-74 112Z', 4) + star(0, 0, 62) + star(-50, -86, 18) + star(50, 86, 18) + (i ? c(0, 0, 18, GLOW) : ''), `translate(${216 + x} 290) rotate(${a})`) }))) }),
  'ill-grand-illusion': () => ({ behind: c(216, 250, 210, 'fill="url(#orb)"') + circleRune(216, 220, 170), solid: p('M96 360L336 360L316 540L116 540Z') + e(216, 360, 138, 26), detail: e(216, 360, 112, 17, GLOW) + p('M106 420L326 420L322 452L110 452Z', GLOW) + flame(216, 360, 1.7) + star(90, 190, 40) + star(342, 170, 46) + star(140, 90, 26) + star(300, 70, 22) + star(216, 60, 30) }),
  'trig-heal': () => ({ behind: c(216, 230, 150, 'fill="url(#orb)"'), solid: p('M120 290L312 290C308 370 270 410 236 418L236 476L290 500L290 520L142 520L142 500L196 476L196 418C162 410 124 370 120 290Z'), detail: p('M196 90L236 90L236 150L296 150L296 190L236 190L236 250L196 250L196 190L136 190L136 150L196 150Z', LIGHT) + e(216, 292, 92, 15, GLOW) + star(90, 220, 22) + star(350, 120, 26) }),
  'trig-liar': () => ({ solid: p('M86 130C150 100 282 100 346 130C356 270 318 390 216 440C114 390 76 270 86 130Z'), detail: p('M216 108L216 436C118 388 80 270 90 134C124 116 170 108 216 108Z', LIGHT) + p('M118 210C140 186 176 190 192 216C168 232 138 232 118 210Z', 'fill="#0a0716"') + p('M314 226C292 190 256 194 240 222C264 232 290 236 314 226Z', LIGHT) + p('M136 320C160 350 190 362 216 360L216 338C186 340 160 332 136 320Z', 'fill="#0a0716"') + line('M216 366C250 340 280 340 300 366', 8, 'var(--l)') + p('M150 236L160 280L142 270Z', GLOW) + line('M86 140C50 130 40 180 60 230M346 140C382 130 392 180 372 230', 6) }),

  'ill-apprentice': () => fig('witch', 'robe', ITEM.wand),
  'ill-shadow-doll': () => ({
    solid: c(216, 196, 44) + p('M180 248L252 248L266 372L166 372Z') + p('M178 254L116 330L128 342L190 282Z') + p('M254 254L316 330L304 342L242 282Z') + c(120, 338, 13) + c(312, 338, 13) + p('M180 372L206 372L200 500L172 500Z') + p('M226 372L252 372L260 500L232 500Z'),
    detail: line('M120 330L120 0M312 330L312 0M196 156L180 0M236 156L252 0', 2, 'var(--l)') + line('M90 30L342 30M90 22L90 40M342 22L342 40', 8) + c(200, 194, 9, LIGHT) + line('M224 186L242 204M242 186L224 204', 5, 'var(--l)') + line('M194 216L238 216M202 210L202 222M216 210L216 222M230 210L230 222', 3) + line('M190 300L242 300M196 330L236 330', 3),
  }),
  'ill-scribe': () => fig('hood', 'robe', ITEM.quill),
  'ill-conman': () => fig('tophat', 'coat', ITEM.cards),
  'ill-librarian': () => fig('bun', 'robe', ITEM.book),
  'ill-conjurer': () => fig('hood', 'cloak', ITEM.sparks),
  'ill-tragedy-troupe': () => join(move(fig('tophat', 'coat'), 'translate(-70 110) scale(.82)'), move(fig('hair', 'robe'), 'translate(150 110) scale(.82)'), move({ solid: p('M86 130C150 100 282 100 346 130C356 270 318 390 216 440C114 390 76 270 86 130Z'), detail: p('M112 148C160 128 272 128 320 148C326 262 296 362 216 408C136 362 106 262 112 148Z', LIGHT) + p('M142 220C164 204 186 210 196 232M0 0', 'fill="none"') + line('M144 236C160 216 184 218 194 238M238 238C248 218 272 216 288 236M160 344C184 306 248 306 272 344', 11, '#150a26') + p('M166 250L176 300L156 300Z', GLOW) }, 'translate(119 60) scale(.45)')),
  'ill-whisper': () => ({ behind: circleRune(216, 230, 170), solid: p('M110 210C150 168 190 184 216 200C242 184 282 168 322 210C296 290 136 290 110 210Z'), detail: p('M128 214C158 190 192 198 216 212C240 198 274 190 304 214C270 226 162 226 128 214Z', GLOW) + p('M140 232C180 244 252 244 292 232C262 272 170 272 140 232Z', LIGHT) + line('M330 180C370 150 372 110 340 90M350 220C410 200 420 130 390 90M102 180C62 150 60 110 92 90M82 220C22 200 12 130 42 90', 4, 'var(--l)') + star(216, 360, 30) + star(150, 400, 16) + star(290, 408, 18) }),
  'ill-glint': () => ({ behind: circleRune(216, 260, 120), solid: p('M216 60L284 220L256 500L216 540L176 500L148 220Z'), detail: p('M216 84L266 222L216 260Z', LIGHT) + p('M216 84L166 222L216 260Z', GLOW) + p('M216 260L266 222L244 490L216 518Z', 'fill="var(--g)" opacity=".55"') + star(100, 150, 46) + star(350, 180, 34) + star(320, 420, 24) + star(84, 400, 20) }),
  'ill-mist': () => ({ solid: move(fig('hood', 'cloak'), 'translate(54 70) scale(.75)').solid, detail: move({ detail: eyes(204, 11) }, 'translate(54 70) scale(.75)').detail + [150, 250, 330, 400, 470].map((y, i) => p(`M-20 ${y + 30}C80 ${y - 40} 150 ${y + 60} 236 ${y + 10}C300 ${y - 26} 370 ${y - 16} 452 ${y + 34}C360 ${y + 22} 320 ${y + 50} 250 ${y + 52}C150 ${y + 84} 90 ${y + 20} -20 ${y + 30}Z`, `fill="${i % 2 ? 'var(--l)' : 'var(--g)'}" opacity="${0.22 + i * 0.07}"`)).join('') }),
  'ill-tome-secret': () => ({ behind: circleRune(216, 190, 150), ...move(ITEM.book, 'translate(-216 -440) scale(2)') }),
  'ill-forked-tongue': () => ({
    solid: p('M120 576C60 470 130 420 220 400C310 380 330 330 280 300C220 270 130 270 130 190C130 120 200 84 280 100C340 112 370 150 372 190C330 216 280 214 236 200C210 194 196 206 214 222C270 250 380 270 372 360C364 450 240 450 214 500C200 530 210 556 224 576Z'),
    detail: p('M300 132L334 148L304 156Z', LIGHT) + line('M372 194C392 204 396 220 392 236M372 194C396 192 412 200 420 212', 5) + line('M360 206C368 214 362 226 356 232M330 212L326 232', 4, 'var(--l)') + line('M150 190C150 250 260 260 310 300M334 344C330 400 220 410 170 450M150 486C140 520 150 550 160 576', 4),
  }),
  'ill-bolt': () => ({ behind: line('M-10 520L190 300M40 570L230 330M-10 420L170 270', 7), detail: p('M-20 576C60 440 150 330 236 160L320 244C200 330 100 440 -20 576Z', 'fill="var(--g)" opacity=".6"') + c(290, 190, 92, 'fill="url(#orb)"') + c(290, 190, 44, LIGHT) + star(290, 190, 128) + star(120, 180, 22) + star(360, 400, 26) }),
  'ill-tower': () => ({ behind: c(216, 190, 150, 'fill="url(#orb)"'), solid: p('M160 576L176 250L150 230L150 180L176 180L176 200L200 200L200 180L232 180L232 200L256 200L256 180L282 180L282 230L256 250L272 576Z') + p('M166 180L216 60L266 180Z') + p('M70 576L82 380L66 364L66 336L122 336L122 364L106 380L118 576Z') + p('M64 338L94 270L124 338Z') + p('M310 576L322 420L308 404L308 380L364 380L364 404L350 420L362 576Z') + p('M306 382L336 316L366 382Z'), detail: p('M204 270C204 250 228 250 228 270L228 304L204 304Z', LIGHT) + p('M200 360C200 340 222 340 222 360L222 392L200 392Z', GLOW) + p('M212 460C212 440 234 440 234 460L234 492L212 492Z', LIGHT) + c(94, 420, 7, LIGHT) + c(336, 460, 7, LIGHT) + star(216, 54, 22) + line('M100 300C180 220 300 240 390 180', 2) }),

  'krov-spearman': () => fig('helm', 'armor', ITEM.spear),
  'krov-archer': () => fig('hood', 'coat', ITEM.bow),
  'krov-recruit': () => fig('hair', 'armor', ITEM.sword),
  'krov-shieldbearer': () => fig('helm', 'armor', ITEM.shield),
  'krov-trumpeter': () => fig('kettle', 'coat', ITEM.trumpet),
  'krov-cavalry': () => join(
    move(fig('plume', 'armor', ITEM.spear), 'translate(66 -14) scale(.66)'),
    { solid: p('M92 250C70 230 60 200 66 176L92 196C130 190 164 226 180 270C230 300 300 296 344 320C382 340 388 400 380 470L396 576L360 576L342 470L300 440L230 446L214 576L178 576L176 440C140 410 122 370 122 316C108 330 84 344 62 340C44 336 40 316 50 300C62 284 78 270 92 250Z') + p('M372 340C412 350 426 410 412 480C396 430 388 400 366 380Z'), detail: c(88, 262, 6, LIGHT) + line('M112 206C150 230 166 270 172 310M56 318L110 288M110 288L190 330M180 330C230 350 300 350 350 350M190 330L184 380L320 380L330 350', 4) }
  ),
  'krov-bannerman': () => fig('kettle', 'armor', ITEM.flag),
  'krov-instructor': () => fig('bun', 'coat', ITEM.baton),
  'krov-sergeant': () => fig('plume', 'armor', ITEM.sword),
  'krov-aida': () => fig('ponytail', 'coat', ITEM.twinblades),
  'krov-raise-shield': () => ({ behind: [0, 45, 90, 135, 180, 225, 270, 315].map((a) => g(p('M-12 -300L12 -300L0 0Z', 'fill="var(--g)" opacity=".5"'), `translate(216 250) rotate(${a})`)).join(''), ...move(ITEM.shield, 'translate(-32 -250) scale(1.15)') }),
  'krov-all-out': () => ({ ...join({ solid: [-32, -16, 0, 16, 32].map((a) => g(p('M-9 -420L0 -456L9 -420L7 0L-7 0Z') + p('M-30 -36L30 -36L30 -22L-30 -22Z'), `translate(216 560) rotate(${a})`)).join(''), detail: [-32, -16, 0, 16, 32].map((a) => g(line('M0 -440L0 -44', 3, 'var(--l)'), `translate(216 560) rotate(${a})`)).join('') + star(216, 110, 56) }) }),
  'krov-reinforce': () => join(soldier(-40, 150, 0.72), soldier(160, 150, 0.72), soldier(42, 70, 0.86)),
  'krov-full-assault': () => join(soldier(-70, 240, 0.6), soldier(20, 260, 0.6), soldier(110, 250, 0.6), soldier(200, 240, 0.6), move(fig('plume', 'armor', ITEM.flag), 'translate(26 10) scale(.88)')),
  'krov-barracks': () => ({ solid: p('M20 576L20 330L50 330L50 300L80 300L80 330L110 330L110 260L96 260L96 220L120 220L120 236L144 236L144 220L168 220L168 260L154 260L154 340L278 340L278 260L264 260L264 220L288 220L288 236L312 236L312 220L336 220L336 260L322 260L322 330L352 330L352 300L382 300L382 330L412 330L412 576Z') + line('M132 224L132 110M300 224L300 110', 6, 'inherit') + p('M132 112L204 130L132 156Z') + p('M300 112L372 130L300 156Z'), detail: p('M176 576L176 450C176 396 256 396 256 450L256 576Z', LIGHT) + line('M196 576L196 420M216 576L216 408M236 576L236 420M176 470L256 470M176 520L256 520', 4, '#2a1c08') + [66, 366].map((x) => p(`M${x - 8} 380L${x + 8} 380L${x + 8} 412L${x - 8} 412Z`, GLOW)).join('') + p('M128 280L136 280L136 306L128 306ZM296 280L304 280L304 306L296 306Z', LIGHT) + p('M134 118L190 131L134 150Z', GLOW) + p('M302 118L358 131L302 150Z', GLOW) }),

  'vera-bone-rat': () => ({ solid: p('M60 400C50 360 96 330 130 336C150 280 250 250 320 300C376 340 380 420 350 460L120 460C90 450 64 430 60 400Z') + c(146, 320, 26) + p('M350 440C420 430 430 350 390 300C380 290 372 298 380 308C408 350 400 400 344 410Z') + p('M150 450L140 500L166 500L182 456Z') + p('M300 450L310 500L336 500L330 450Z'), detail: line('M180 330C172 380 178 420 190 448M214 310C204 370 210 420 222 450M250 300C240 360 246 420 256 450M286 304C280 360 284 420 290 446M170 316C230 280 300 290 340 340', 8, '#dfe7e2') + c(112, 380, 10, LIGHT) + c(112, 380, 5, GLOW) + line('M64 408L110 416M76 412L76 426M88 414L88 428M100 416L100 428', 4, '#dfe7e2') + line('M60 396L16 380M60 402L12 406', 2.5) }),
  'vera-walking-bones': () => fig('skull', 'bones'),
  'vera-soul-thrall': () => fig('hood', 'cloak', ITEM.chains),
  'vera-sacrifice-fiend': () => join(fig('horns', 'brute'), { detail: flame(216, 440, 0.95) }),
  'vera-gravedigger': () => fig('witch', 'coat', ITEM.shovel),
  'vera-hungry-fiend': () => ({ solid: BODY.brute.solid + p('M120 210C110 100 322 100 312 210C320 300 280 340 216 344C152 340 112 300 120 210Z') + p('M140 140L96 60L176 112Z') + p('M292 140L336 60L256 112Z'), detail: eyes(176, 34) + p('M138 226L294 226C290 290 258 318 216 320C174 318 142 290 138 226Z', 'fill="#3d0410"') + p('M138 226L158 264L176 226L196 268L216 226L236 268L256 226L274 264L294 226Z', LIGHT) + p('M164 304L182 268L200 318ZM232 318L250 268L268 304Z', LIGHT) }),
  'vera-risen-knight': () => join(BODY.armor, { solid: HEAD.plume.solid, detail: skull(216, 208, 0.82) }, ITEM.sword),
  'vera-corpse-giant': () => join(move(fig('skull', 'brute'), 'translate(-43 -50) scale(1.2)'), { solid: p('M30 576L30 520C30 500 66 500 66 520L66 576Z') + p('M360 576L360 510C360 488 400 488 400 510L400 576Z'), detail: line('M130 330L180 380M140 372L176 336M256 420L300 460M262 456L296 424', 5) }),
  'vera-maggot-king': () => ({ solid: [[216, 210, 78], [200, 300, 92], [224, 396, 106], [206, 500, 124]].map(([x, y, r]) => e(x, y, r, r * 0.72)).join('') + p('M150 160L140 70L182 112L216 54L250 112L292 70L282 160Z'), detail: p('M152 156L146 92L184 128L216 76L248 128L286 92L280 156Z', GLOW) + c(216, 112, 8, LIGHT) + c(180, 196, 11, LIGHT) + c(252, 196, 11, LIGHT) + c(206, 178, 6, LIGHT) + c(228, 178, 6, LIGHT) + c(216, 236, 24, 'fill="#240a10"') + [0, 60, 120, 180, 240, 300].map((a) => g(p('M-5 -24L5 -24L0 -8Z', LIGHT), `translate(216 236) rotate(${a})`)).join('') + line('M120 312C160 350 250 350 284 312M128 416C180 456 270 456 320 416M96 520C160 560 260 560 318 520', 5) }),
  'vera-calamity-fiend': () => join(ITEM.wings, fig('horns', 'brute'), { detail: flame(64, 510, 0.6) + flame(368, 510, 0.6) }),
  'vera-price-of-power': () => ({ behind: circleRune(216, 220, 160), solid: p('M176 576L170 470C120 450 96 400 92 340L116 336L142 388L136 300L160 296L178 376L196 376L200 300L224 300L230 378L248 380L266 312L288 316L276 400L304 372L322 388L286 466L270 490L276 576Z'), detail: flame(216, 300, 1.25) + p('M216 260C180 220 150 200 168 168C186 146 210 156 216 178C222 156 246 146 264 168C282 200 252 220 216 260Z', 'fill="#5d0717"') + line('M216 180L206 204L224 216L214 244', 4, 'var(--l)') }),
  'vera-rend': () => ({ detail: [0, 1, 2, 3].map((i) => g(p('M-14 -250C10 -120 14 80 -26 270C-6 90 -24 -110 -14 -250Z', LIGHT) + p('M-20 -230C-6 -100 -2 90 -34 256C-34 90 -44 -100 -20 -230Z', GLOW), `translate(${92 + i * 86} ${270 + (i % 2) * 24}) rotate(16)`)).join('') + [[60, 130, 9], [150, 470, 12], [300, 110, 8], [380, 440, 10], [230, 520, 7]].map(([x, y, r]) => c(x, y, r, GLOW)).join('') }),
  'vera-open-grave': () => ({ solid: p('M130 300L130 160C130 70 302 70 302 160L302 300Z') + p('M0 576L0 400L90 360L342 360L432 400L432 576Z'), detail: p('M96 400L336 400L396 530L36 530Z', 'fill="#03040a"') + line('M96 400L336 400L396 530L36 530Z', 5) + line('M216 130L216 230M178 164L254 164', 12) + boneHand(170, 380, 0.8).detail + boneHand(282, 410, 0.62).detail }),
  'vera-revive-ritual': () => ({ behind: g(circleRune(0, 0, 190), 'translate(216 450) scale(1 .42)'), detail: boneHand(96, 380, 0.8).detail + boneHand(336, 380, 0.8).detail + p('M166 450C170 300 190 200 216 60C242 200 262 300 266 450Z', 'fill="var(--g)" opacity=".35"') + skull(216, 250, 1.5) + star(130, 170, 18) + star(316, 190, 22) }),
  'vera-demon-altar': () => ({ solid: p('M60 576L60 500L100 500L100 400L70 400L70 360L362 360L362 400L332 400L332 500L372 500L372 576Z') + p('M120 360C70 320 50 240 80 150C96 230 130 280 176 300L176 360Z') + p('M312 360C362 320 382 240 352 150C336 230 302 280 256 300L256 360Z'), detail: flame(216, 356, 1.6) + line('M120 410L312 410M120 490L312 490', 4) + skull(216, 452, 0.7) + [90, 342].map((x) => p(`M${x - 6} 330L${x + 6} 330L${x + 6} 360L${x - 6} 360Z`, LIGHT)).join('') }),
};

// ===== BACKDROPS =====
function seeded(id: string): () => number {
  let s = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Palette {
  sky: [string, string, string];
  glow: string;
  light: string;
  dark: string;
}
function palette(id: string, factor: string): Palette {
  if (id === 'trig-haunted') return { sky: ['#12062b', '#4a1d8a', '#180a35'], glow: '#b07cff', light: '#efe2ff', dark: '#150a30' };
  if (id === 'trig-revealed') return { sky: ['#2a0f02', '#a34708', '#341404'], glow: '#fb9d2e', light: '#fff2d6', dark: '#230d04' };
  if (id === 'trig-heal') return { sky: ['#04210f', '#15803d', '#052b16'], glow: '#4ade80', light: '#f0ffe9', dark: '#06301a' };
  if (id === 'trig-liar') return { sky: ['#2b0420', '#a11767', '#2c0522'], glow: '#f472b6', light: '#ffe6f3', dark: '#2a0820' };
  if (id === 'token-playing-card' || id === 'alice-card-soldier' || id === 'alice-queen-hearts' || id === 'alice-heart-knight') {
    return { sky: ['#24071f', '#a81e4d', '#2d0a24'], glow: '#ff7a9c', light: '#fff0f2', dark: '#250a1e' };
  }
  if (id === 'token-poison' || id === 'silas-poisoner' || id === 'silas-acid') {
    return { sky: ['#0d1204', '#5f7a14', '#141a06'], glow: '#c4e04a', light: '#fbffd9', dark: '#11170a' };
  }
  const byFactor: Record<string, Palette> = {
    Cascade: { sky: ['#03101f', '#1d5c86', '#071a2c'], glow: '#f2c14e', light: '#fff6d8', dark: '#06111d' },
    Entropy: { sky: ['#140d03', '#94690f', '#1c1204'], glow: '#ffcb3d', light: '#fff5cf', dark: '#170f05' },
    Hex: { sky: ['#14042e', '#7a24b8', '#1c0838'], glow: '#d17bff', light: '#fbe9ff', dark: '#170a2c' },
    Lore: { sky: ['#050f33', '#2f5fd0', '#0b1440'], glow: '#7cb4ff', light: '#eaf3ff', dark: '#0a1230' },
    Resonance: { sky: ['#0d3a44', '#e79a3c', '#4b2a14'], glow: '#ffc861', light: '#fff5d6', dark: '#14262b' },
    Aegis: { sky: ['#3b2c52', '#f0b04a', '#4a3216'], glow: '#ffd98a', light: '#fffbea', dark: '#241d2c' },
    Havoc: { sky: ['#1a0208', '#c4281c', '#26040a'], glow: '#ff6a3d', light: '#ffe9c9', dark: '#1a060a' },
    Solace: { sky: ['#1b1045', '#b0529c', '#2c1250'], glow: '#ff9fcf', light: '#fff3fb', dark: '#271040' },
    Requiem: { sky: ['#02181b', '#147a72', '#04211f'], glow: '#3fe0c5', light: '#e6fff8', dark: '#06191b' },
  };
  return byFactor[factor] ?? { sky: ['#1f2937', '#94a3b8', '#1f2937'], glow: '#e2e8f0', light: '#ffffff', dark: '#111827' };
}

function backdrop(id: string, rnd: () => number): string {
  const r = (a: number, b: number) => Math.round(a + rnd() * (b - a));
  const dots = Array.from({ length: 34 }, () => c(r(0, W), r(0, 400), 0.8 + rnd() * 2, `fill="var(--l)" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"`)).join('');
  const rays = Array.from({ length: 12 }, (_, i) => g(p('M-9 0L9 0L30 -560L-30 -560Z', 'fill="var(--l)" opacity=".07"'), `translate(216 230) rotate(${i * 30 + r(0, 14)})`)).join('');
  const moonX = r(150, 282);
  if (id.includes('ill')) {
    const curtain = (s: number) => g([0, 26, 52].map((x, i) => p(`M${x - 10} -10C${x + 34} 160 ${x + 6} 340 ${x + 18 - i * 8} 590L${x - 30} 590L${x - 30} -10Z`, `fill="${['#1b0730', '#2d0e4d', '#3f1768'][2 - i]}" opacity=".9"`)).reverse().join(''), s > 0 ? '' : `translate(${W} 0) scale(-1 1)`);
    const cards = Array.from({ length: 5 }, () => g(p('M-13 -19L13 -19L13 19L-13 19Z', 'fill="var(--g)" opacity=".4"'), `translate(${r(60, 372)} ${r(40, 420)}) rotate(${r(-60, 60)})`)).join('');
    return dots + c(moonX, 190, 122, 'fill="var(--l)" opacity=".85"') + c(moonX + 34, 168, 108, 'fill="var(--s)" opacity=".85"') + cards + curtain(1) + curtain(-1);
  }
  if (id.includes('krov') || id.includes('silver')) {
    const y = r(370, 410);
    const spears = Array.from({ length: 15 }, (_, i) => line(`M${i * 31 + r(-8, 8)} ${y + 60}l${r(-5, 5)} -${r(90, 150)}`, 3, 'var(--d)')).join('');
    const tents = [40, 350].map((x) => p(`M${x - 70} ${y + 50}L${x} ${y - 56}L${x + 70} ${y + 50}Z`, 'fill="var(--d)" opacity=".75"')).join('');
    return rays + c(216, 220, 108, 'fill="var(--l)" opacity=".8"') + p(`M0 ${y}C90 ${y - 50} 160 ${y + 10} 240 ${y - 20}C320 ${y - 50} 380 ${y - 10} 432 ${y - 30}L432 576L0 576Z`, 'fill="var(--d)" opacity=".5"') + tents + spears + p(`M0 ${y + 50}C120 ${y + 20} 300 ${y + 70} 432 ${y + 36}L432 576L0 576Z`, 'fill="var(--d)" opacity=".85"');
  }
  if (id.startsWith('vera')) {
    const stones = [r(10, 60), r(90, 130), r(300, 340), r(370, 410)].map((x, i) => p(i % 2 ? `M${x - 22} 480L${x - 22} 408C${x - 22} 380 ${x + 22} 380 ${x + 22} 408L${x + 22} 480Z` : `M${x - 6} 480L${x - 6} 424L${x - 24} 424L${x - 24} 412L${x - 6} 412L${x - 6} 386L${x + 6} 386L${x + 6} 412L${x + 24} 412L${x + 24} 424L${x + 6} 424L${x + 6} 480Z`, 'fill="var(--d)" opacity=".9"')).join('');
    const tree = (s: number) => g(line('M0 470C14 380 4 300 20 220C26 180 14 130 24 80M16 260C50 230 60 200 90 180M20 200C0 170 -10 150 -14 120M62 214C80 214 96 222 110 218M22 130C40 110 46 90 64 76', 9, 'var(--d)'), s > 0 ? 'translate(4 0)' : `translate(${W - 4} 0) scale(-1 1)`);
    return dots + c(moonX, 190, 126, 'fill="var(--l)" opacity=".78"') + c(moonX - 40, 160, 18, 'fill="var(--s)" opacity=".3"') + c(moonX + 36, 226, 26, 'fill="var(--s)" opacity=".28"') + tree(1) + tree(-1) + stones + p('M0 470C120 440 310 440 432 470L432 576L0 576Z', 'fill="var(--d)"');
  }
  if (id.startsWith('silas') || id === 'token-poison') {
    // Rooftops at night with a few lit windows, and smoke along the ground
    const houses = [0, 1, 2, 3, 4, 5].map((i) => {
      const x = i * 76 - 14;
      const y = r(150, 290) + (i === 2 || i === 3 ? 90 : 0);
      const panes = Array.from({ length: 5 }, () => `<rect x="${x + r(8, 54)}" y="${y + r(30, 220)}" width="9" height="14" fill="var(--g)" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`).join('');
      return p(`M${x} 576L${x} ${y}L${x + 39} ${y - r(20, 44)}L${x + 78} ${y}L${x + 78} 576Z`, 'fill="var(--d)" opacity=".82"') + panes;
    }).join('');
    return dots + c(moonX, 130, 74, 'fill="var(--l)" opacity=".4"') + houses + smoke(470, 0.5) + smoke(520, 0.75);
  }
  if (id.startsWith('alice') || id.startsWith('token-dream') || id === 'token-playing-card') {
    // Checkered floor running to the horizon under giant mushrooms
    const floor = Array.from({ length: 6 }, (_, row) => {
      const y0 = 440 + row * row * 5.6;
      const y1 = 440 + (row + 1) * (row + 1) * 5.6;
      const at = (n: number, y: number) => (216 + (n - 6) * (26 + (y - 440) * 0.62)).toFixed(0);
      return Array.from({ length: 12 }, (_, n) => ((n + row) % 2 ? '' : p(`M${at(n, y0)} ${y0}L${at(n + 1, y0)} ${y0}L${at(n + 1, y1)} ${y1}L${at(n, y1)} ${y1}Z`, 'fill="var(--l)" opacity=".28"'))).join('');
    }).join('');
    const mushroom = (x: number, y: number, s: number) =>
      g(p('M-16 0L-12 -120L12 -120L16 0Z', 'fill="var(--d)" opacity=".8"') + p('M-84 -108C-80 -190 80 -190 84 -108C50 -92 -50 -92 -84 -108Z', 'fill="var(--d)" opacity=".9"') + c(-34, -136, 12, 'fill="var(--g)" opacity=".7"') + c(14, -150, 15, 'fill="var(--g)" opacity=".7"') + c(50, -124, 9, 'fill="var(--g)" opacity=".7"'), `translate(${x} ${y}) scale(${s})`);
    return dots + rays + c(moonX, 170, 104, 'fill="var(--l)" opacity=".32"') + mushroom(r(20, 60), 470, 1.25) + mushroom(r(370, 410), 478, 1.5) + mushroom(r(90, 120), 462, 0.6) + p('M0 440L432 440L432 576L0 576Z', 'fill="var(--d)" opacity=".75"') + floor;
  }
  return dots + rays;
}

function draw(id: string): string {
  const def = CARD_DEFS[id];
  const pal = palette(id, def.factor);
  const art = ART[id]();
  const vars: Record<string, string> = { g: pal.glow, l: pal.light, d: pal.dark, s: pal.sky[1] };
  const solid = art.solid ?? '';
  // "inherit" strokes follow whichever layer is being drawn
  const layer = (fill: string, t: string) => `<g fill="${fill}" ${t}>${solid.replaceAll('stroke="inherit"', `stroke="${fill}"`)}</g>`;
  const body = `
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#halo)"/>
${backdrop(id, seeded(id))}
${art.behind ?? ''}
${layer('var(--g)', 'transform="translate(-5 -4)"')}
${layer('url(#body)', '')}
${art.detail ?? ''}
<rect width="${W}" height="${H}" fill="url(#floor)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.sky[0]}"/><stop offset=".55" stop-color="${pal.sky[1]}"/><stop offset="1" stop-color="${pal.sky[2]}"/></linearGradient>
<radialGradient id="halo" cx=".5" cy=".38" r=".5"><stop offset="0" stop-color="${pal.glow}" stop-opacity=".75"/><stop offset="1" stop-color="${pal.glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="orb"><stop offset="0" stop-color="${pal.light}"/><stop offset=".45" stop-color="${pal.glow}" stop-opacity=".8"/><stop offset="1" stop-color="${pal.glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="body" gradientUnits="userSpaceOnUse" x1="90" y1="60" x2="330" y2="560"><stop offset="0" stop-color="${pal.sky[1]}"/><stop offset=".3" stop-color="${pal.dark}"/><stop offset="1" stop-color="#04050c"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset=".68" stop-color="${pal.dark}" stop-opacity="0"/><stop offset="1" stop-color="${pal.dark}" stop-opacity=".9"/></linearGradient>
</defs>${body}
</svg>
`.replace(/var\(--(\w)\)/g, (_, k: string) => vars[k]);
}

const outDir = new URL('../public/assets/cards/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const missing = Object.values(CARD_DEFS).filter((d) => d.id !== 'hidden' && d.kind !== 'leader' && !ART[d.id] && (!d.art || d.art.endsWith('.svg')));
if (missing.length > 0) throw new Error(`No drawing for: ${missing.map((d) => d.id).join(', ')}`);
for (const id of Object.keys(ART)) {
  if (!CARD_DEFS[id]) throw new Error(`Unknown card: ${id}`);
  writeFileSync(new URL(`${id}.svg`, outDir), draw(id));
}
console.log(`Drew ${Object.keys(ART).length} cards`);
