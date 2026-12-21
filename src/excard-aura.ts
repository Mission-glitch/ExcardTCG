// Living aura around a Leader in Excard form. The canvases are kept between renders and
// moved into the fresh slot element, so the motion never restarts.
import {
  drawBolt,
  drawCloud,
  drawCrescent,
  drawDagger,
  drawDie,
  drawEye,
  drawRune,
  drawTentacle,
  drawTwinkle,
  drawWisp,
  excardTheme,
  ExcardStyle,
  ExcardTheme,
  glow,
  prefersCalm,
  TAU,
} from './excard-paint';

const PAD = 46; // how far the aura reaches outside the slot

interface Layer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

interface Aura {
  theme: ExcardTheme;
  back: Layer;
  front: Layer;
  w: number;
  h: number;
  born: number;
}

/** Coordinates are the slot's own: (0, 0) to (w, h) is the card. */
type Painter = (ctx: CanvasRenderingContext2D, t: number, w: number, h: number, theme: ExcardTheme) => void;

/** Repeatable 0..1 value for particle i. */
const rnd = (i: number, salt: number): number => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function risingMotes(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  color: string,
  count: number,
  salt: number
): void {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const life = (t * (0.28 + rnd(i, salt) * 0.3) + rnd(i, salt + 1)) % 1;
    const x = -20 + rnd(i, salt + 2) * (w + 40) + Math.sin(t * 2 + i) * 5;
    const r = 3 + rnd(i, salt + 3) * 4;
    glow(ctx, color, x, h + 14 - life * (h + 52), r, r, Math.sin(life * Math.PI));
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Mirror splinters circle the card; half of each orbit passes in front. */
function orbitShards(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  theme: ExcardTheme,
  inFront: boolean
): void {
  for (let i = 0; i < 9; i++) {
    const a = t * 0.7 + (i / 9) * TAU;
    if (Math.sin(a) > 0 !== inFront) continue;
    const s = (5 + rnd(i, 1) * 6) * (1 + Math.sin(a) * 0.3);
    ctx.save();
    ctx.translate(w / 2 + Math.cos(a) * (w / 2 + 24), h * 0.6 + Math.sin(a) * h * 0.42 + Math.cos(a) * 9);
    ctx.rotate(i + t * 0.8);
    ctx.scale(Math.sin(t * 1.7 + i * 2), 1);
    ctx.globalAlpha = inFront ? 0.9 : 0.6;
    ctx.fillStyle = i % 2 ? theme.core : theme.main;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.55, s * 0.1);
    ctx.lineTo(-s * 0.15, s);
    ctx.lineTo(-s * 0.5, -s * 0.1);
    ctx.fill();
    ctx.restore();
  }
}

/** Four daggers circle the card point-first; half of each orbit passes in front. */
function orbitDaggers(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  theme: ExcardTheme,
  inFront: boolean
): void {
  for (let i = 0; i < 4; i++) {
    const a = t * 0.9 + (i / 4) * TAU;
    if (Math.sin(a) > 0 !== inFront) continue;
    ctx.save();
    ctx.translate(w / 2 + Math.cos(a) * (w / 2 + 22), h * 0.56 + Math.sin(a) * h * 0.44);
    ctx.rotate(Math.atan2(Math.cos(a) * h * 0.44, -Math.sin(a) * (w / 2 + 22)) + Math.PI / 2);
    ctx.globalAlpha = inFront ? 1 : 0.75;
    drawDagger(ctx, 12 * (1 + Math.sin(a) * 0.2), theme);
    ctx.restore();
  }
}


/**
 * The thorned triangle halo of Mermuda, lying flat above the card and spinning like a ring seen
 * from the front. Only the edges on the near (inFront) or far side of the turn are drawn.
 */
function spinningHalo(ctx: CanvasRenderingContext2D, t: number, w: number, theme: ExcardTheme, inFront: boolean): void {
  const r = w * 0.4;
  const tilt = 0.28; // how flat the ring looks
  const cy = -16 + Math.sin(t * 1.2) * 2;
  const pts = [0, 1, 2].map((i) => {
    const a = t * 0.9 + (i / 3) * TAU;
    return { x: w / 2 + Math.cos(a) * r, y: cy + Math.sin(a) * r * tilt, z: Math.sin(a) };
  });
  ctx.save();
  ctx.lineCap = 'round';
  for (let e = 0; e < 3; e++) {
    const p = pts[e];
    const q = pts[(e + 1) % 3];
    const z = (p.z + q.z) / 2;
    if (z > 0 !== inFront) continue;
    const near = 0.6 + 0.4 * (z + 1) / 2;
    for (const [color, size] of [[`${theme.main}66`, 10], [theme.main, 3.6], [theme.core, 1.4]] as Array<[string, number]>) {
      ctx.globalAlpha = near;
      ctx.strokeStyle = color;
      ctx.lineWidth = size * near;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    // Thorns stick up out of the ring
    ctx.fillStyle = theme.main;
    for (let k = 1; k <= 3; k++) {
      const f = k / 4;
      const x = p.x + (q.x - p.x) * f;
      const y = p.y + (q.y - p.y) * f;
      const len = (k === 2 ? 12 : 8) * near;
      ctx.beginPath();
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x, y - len);
      ctx.lineTo(x + 2, y);
      ctx.fill();
    }
  }
  // The corners glow as they swing past the front
  for (const p of pts) {
    if (p.z > 0 !== inFront) continue;
    glow(ctx, theme.core, p.x, p.y, 10, 10, 0.5 + 0.5 * (p.z + 1) / 2);
  }
  ctx.restore();
}

/** Red lightning now and then around the card; each bolt fades instead of flashing. */
function redLightning(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, theme: ExcardTheme): void {
  const step = 0.42;
  const slot = Math.floor(t / step);
  for (const lane of [0, 1]) {
    const id = slot * 2 + lane;
    if (rnd(id, 91) < 0.35) continue;
    const side = rnd(id, 92) < 0.5 ? -1 : 1;
    const x0 = side < 0 ? -PAD * 0.7 : w + PAD * 0.7;
    const y0 = h * (0.1 + rnd(id, 93) * 0.5);
    const x1 = side < 0 ? 2 + rnd(id, 94) * 10 : w - 2 - rnd(id, 94) * 10;
    const y1 = y0 + h * (0.15 + rnd(id, 95) * 0.3);
    const fade = Math.pow(1 - ((t / step) % 1), 1.2);
    ctx.globalAlpha = fade;
    glow(ctx, theme.main, (x0 + x1) / 2, (y0 + y1) / 2, 30, 30, 0.6 * fade);
    drawBolt(ctx, x0, y0, x1, y1, id, 2.2, theme);
  }
  ctx.globalAlpha = 1;
}

const RIBBONS = ['#8f5bff', '#ff5ce1', '#5cc8ff'];
const LIMB = '#1d060a';

const BACK: Record<ExcardStyle, Painter> = {
  ritual(ctx, t, w, h, theme) {
    const beat = 0.5 + 0.5 * Math.sin(t * 2.2);
    glow(ctx, theme.main, w / 2, h / 2, w * 0.7, h * 0.98, 0.5 + 0.15 * beat);
    // Black smoke with a red rim, thinner than Silas's
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 ? -1 : 1;
      const out = 6 + (i % 2) * 8 + Math.sin(t * 1.2 + i) * 4;
      drawWisp(ctx, w / 2, h / 2, w / 2 + out, h / 2 + out, dir * t * (0.45 + rnd(i, 86) * 0.4) + i * 1.6, 1.3 + rnd(i, 87), 11, { ...theme, main: '#b3121f' });
    }
    redLightning(ctx, t, w, h, theme);
    spinningHalo(ctx, t, w, theme, false);
  },
  illusion(ctx, t, w, h, theme) {
    glow(ctx, theme.main, w / 2, h / 2, w * 0.72, h * 0.95, 0.6 + 0.12 * Math.sin(t * 1.6));
    // Aurora ribbons wind around the card
    ctx.globalCompositeOperation = 'lighter';
    RIBBONS.forEach((color, ring) => {
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * TAU;
        const out = 9 + ring * 5 + 8 * Math.sin(a * (3 + ring) + t * (1.3 + ring * 0.4) * (ring % 2 ? -1 : 1));
        const c = Math.cos(a);
        const s = Math.sin(a);
        // Rounded rectangle path rather than a plain ellipse
        ctx.lineTo(
          w / 2 + Math.sign(c) * Math.pow(Math.abs(c), 0.45) * (w / 2 + out),
          h / 2 + Math.sign(s) * Math.pow(Math.abs(s), 0.45) * (h / 2 + out)
        );
      }
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const side of [0, 1]) {
      const beat = (t + side * 1.7) % 4.6;
      const blink = beat < 0.22 ? Math.abs(beat - 0.11) / 0.11 : 1;
      const y = -14 + Math.sin(t * 1.2 + side) * 4;
      drawEye(ctx, side ? w + 16 : -16, y, 17, blink, Math.sin(t * 0.7) * 0.18, theme);
    }
    orbitShards(ctx, t, w, h, theme, false);
  },
  dawn(ctx, t, w, h, theme) {
    glow(ctx, theme.main, w / 2, h / 2, w * 0.74, h * 1.05, 0.75 + 0.1 * Math.sin(t * 1.3));
    // Turning sun rays
    ctx.globalCompositeOperation = 'lighter';
    const reach = w / 2 + PAD;
    const rays = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, reach);
    rays.addColorStop(0, theme.core);
    rays.addColorStop(1, `${theme.main}00`);
    ctx.fillStyle = rays;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU + t * 0.16;
      const half = i % 2 ? 0.03 : 0.07;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2 + Math.cos(a - half) * reach, h / 2 + Math.sin(a - half) * reach);
      ctx.lineTo(w / 2 + Math.cos(a + half) * reach, h / 2 + Math.sin(a + half) * reach);
      ctx.fill();
    }
    // Blades of light stand behind the General like a crown
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = theme.core;
    for (let i = -4; i <= 4; i++) {
      const len = 34 - Math.abs(i) * 3 + Math.sin(t * 1.8 + i) * 3;
      ctx.save();
      ctx.translate(w / 2 + i * w * 0.115, 6);
      ctx.rotate(i * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(3.6, -len + 9);
      ctx.lineTo(2.4, 8);
      ctx.lineTo(-2.4, 8);
      ctx.lineTo(-3.6, -len + 9);
      ctx.fill();
      ctx.restore();
    }
    risingMotes(ctx, t, w, h, theme.main, 18, 3);
  },
  dream(ctx, t, w, h, theme) {
    // Night sky: no ring of things flying around, only a moon rising over a sea of clouds
    glow(ctx, theme.main, w / 2, h / 2, w * 0.74, h * 1.02, 0.62 + 0.08 * Math.sin(t * 0.9));
    ctx.fillStyle = theme.core;
    for (let i = 0; i < 12; i++) {
      const left = i % 2 === 0;
      const x = i < 6 ? w * (0.04 + i * 0.12) : left ? -10 - rnd(i, 52) * 26 : w + 10 + rnd(i, 52) * 26;
      const y = i < 6 ? -10 - rnd(i, 53) * 28 : rnd(i, 53) * h * 0.6;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (1 + rnd(i, 54)) + i * 2), 2);
      drawTwinkle(ctx, 3 + rnd(i, 55) * 4);
      ctx.restore();
    }
    // Moonrise, then a slow rocking like a cradle
    const rise = 1 - Math.pow(1 - Math.min(1, t / 1.6), 3);
    const moonX = w - 1;
    const moonY = 1 + (1 - rise) * 46 + Math.sin(t * 0.8) * 2;
    glow(ctx, theme.core, moonX, moonY, 45, 45, (0.75 + 0.15 * Math.sin(t * 1.1)) * rise);
    ctx.save();
    ctx.translate(moonX, moonY);
    // The bright side faces away from the card, so the whole crescent stays visible
    ctx.rotate(Math.PI - 0.72 + Math.sin(t * 0.8) * 0.09);
    drawCrescent(ctx, 38, theme);
    ctx.restore();
    // Far clouds peek out on both sides
    for (const [x, y, size, speed] of [
      [-14, h * 0.5, 74, 0.5],
      [w + 14, h * 0.56, 78, 0.42],
      [w * 0.2, 2, 62, 0.36],
    ]) {
      ctx.globalAlpha = 0.85;
      drawCloud(ctx, x + Math.sin(t * speed + x) * 7, y + Math.cos(t * speed * 1.3 + x) * 2, size, '#9fb6f2');
    }
    ctx.globalAlpha = 1;
  },
  abyss(ctx, t, w, h, theme) {
    const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 2.6), 3);
    glow(ctx, theme.main, w / 2, h / 2, w * 0.74 + beat * 8, h * 1.02 + beat * 8, 0.7 + 0.3 * beat);
    // Roots are spread along the top edge and down both sides
    for (let i = 0; i < 11; i++) {
      const lean = (i / 10 - 0.5) * 2;
      const x = w * (0.5 + 0.46 * lean);
      const y = 12 + Math.abs(lean) * h * 0.5;
      const len = 52 + rnd(i, 5) * 14;
      drawTentacle(ctx, x, y, -Math.PI / 2 + lean * 1.1, len, 13, t * 2 + i * 1.3, i % 2 ? 0.9 : -0.9, LIMB, theme.main);
    }
    for (const side of [-1, 1]) {
      const angle = side < 0 ? Math.PI * 0.9 : Math.PI * 0.1;
      drawTentacle(ctx, side < 0 ? 8 : w - 8, h - 10, angle, 46, 15, t * 1.8 + side, side * 1.2, LIMB, theme.main);
    }
    // A crackle every couple of seconds, fading out instead of flashing
    const slot = Math.floor(t / 0.5);
    if (rnd(slot, 9) > 0.72) {
      const left = rnd(slot, 10) > 0.5;
      ctx.globalAlpha = 1 - ((t / 0.5) % 1);
      drawBolt(ctx, left ? -8 : w + 8, h + 8, w * (0.2 + 0.6 * rnd(slot, 11)), -22, slot, 1.5, theme);
      ctx.globalAlpha = 1;
    }
  },
  trick(ctx, t, w, h, theme) {
    glow(ctx, theme.main, w / 2, h / 2, w * 0.72, h * 1, 0.55 + 0.1 * Math.sin(t * 1.7));
    // Black smoke with a gold rim coils around him in both directions
    for (let i = 0; i < 7; i++) {
      const dir = i % 2 ? -1 : 1;
      const out = 6 + (i % 4) * 7 + Math.sin(t * 1.3 + i) * 4;
      drawWisp(ctx, w / 2, h / 2, w / 2 + out, h / 2 + out, dir * t * (0.5 + rnd(i, 61) * 0.5) + i * 0.95, 1.5 + rnd(i, 62), 13, theme);
    }
    // The cracked die of Entropy breaks apart and closes again above him
    ctx.save();
    ctx.translate(w / 2, -16 + Math.sin(t * 1.1) * 2.5);
    glow(ctx, theme.main, 0, 0, 34, 34, 0.7);
    ctx.rotate(Math.sin(t * 0.6) * 0.35);
    drawDie(ctx, 18, 0.12 + 0.28 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.4), 3), theme);
    ctx.restore();
    orbitDaggers(ctx, t, w, h, theme, false);
  },
};

const FRONT: Record<ExcardStyle, Painter> = {
  ritual(ctx, t, w, h, theme) {
    spinningHalo(ctx, t, w, theme, true);
    risingMotes(ctx, t, w, h, theme.main, 7, 83);
  },
  illusion: (ctx, t, w, h, theme) => orbitShards(ctx, t, w, h, theme, true),
  dawn(ctx, t, w, h, theme) {
    // A band of light sweeps over the card now and then
    const k = (t % 4.2) / 0.9;
    if (k < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(3, 3, w - 6, h - 6, 9);
      ctx.clip();
      const x = -w * 0.3 + k * w * 1.6;
      const band = ctx.createLinearGradient(x - 34, 0, x + 34, 22);
      band.addColorStop(0, `${theme.core}00`);
      band.addColorStop(0.5, `${theme.core}88`);
      band.addColorStop(1, `${theme.core}00`);
      ctx.fillStyle = band;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    risingMotes(ctx, t, w, h, theme.core, 5, 17);
  },
  dream(ctx, t, w, h, theme) {
    // The card rests on a cloud bank; the name in the middle stays readable
    for (const [x, y, size, speed, shade] of [
      [w * 0.36, h + 4, 46, 0.45, '#a9bdf5'],
      [w * 0.64, h + 4, 46, 0.38, '#a9bdf5'],
      [w * 0.5, h + 5, 46, 0.5, '#c3c8fa'],
      [w * 0.19, h + 3, 50, 0.42, '#b4c4f8'],
      [w * 0.81, h + 3, 50, 0.47, '#b4c4f8'],
      [-6, h - 2, 66, 0.55, '#c9bdf4'],
      [w + 6, h - 2, 66, 0.6, '#c9bdf4'],
    ] as Array<[number, number, number, number, string]>) {
      drawCloud(ctx, x + Math.sin(t * speed + x * 0.05) * 5, y + Math.sin(t * speed * 1.7 + x) * 1.5, size, shade);
    }
    // Now and then a shooting star crosses above the card
    const k = (t % 5) / 0.9;
    if (k < 1) {
      const x = -20 + k * (w * 0.75);
      const y = -36 + k * 26;
      const tail = ctx.createLinearGradient(x - 34, y - 9, x, y);
      tail.addColorStop(0, `${theme.core}00`);
      tail.addColorStop(1, theme.core);
      ctx.strokeStyle = tail;
      ctx.lineWidth = 2;
      ctx.globalAlpha = Math.sin(k * Math.PI);
      ctx.beginPath();
      ctx.moveTo(x - 34, y - 9);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  },
  abyss(ctx, t, w, h, theme) {
    // Two limbs hold the lower corners
    for (const side of [-1, 1]) {
      const angle = side < 0 ? -0.9 : Math.PI + 0.9;
      drawTentacle(ctx, side < 0 ? -10 : w + 10, h + 12, angle, 44, 12, t * 1.6 + side, side * -1.1, LIMB, theme.main);
    }
    risingMotes(ctx, t, w, h, theme.main, 10, 23);
  },
  trick(ctx, t, w, h, theme) {
    // Wisps lick over the lower corners only, so the art and the name stay clear
    for (const side of [0, 1]) {
      const base = side ? 0.12 : Math.PI - 0.95;
      drawWisp(ctx, w / 2, h / 2, w / 2 + 3, h / 2 + 5, base + Math.sin(t * 0.9 + side * 2) * 0.16, 0.83, 11, theme);
    }
    orbitDaggers(ctx, t, w, h, theme, true);
    // Signs appear, drift up and go out; each one is different from the last
    for (let i = 0; i < 6; i++) {
      const age = t * (0.28 + rnd(i, 71) * 0.14) + rnd(i, 72);
      const turn = Math.floor(age);
      const life = age - turn;
      const left = rnd(i + turn * 7, 73) < 0.5;
      ctx.save();
      ctx.translate(left ? -10 - rnd(i + turn, 74) * 22 : w + 10 + rnd(i + turn, 74) * 22, h * (0.95 - life * 0.9));
      ctx.globalAlpha = Math.sin(life * Math.PI);
      drawRune(ctx, 5, i + turn, theme.core);
      ctx.restore();
    }
  },
};

const auras = new Map<string, Aura>();
let raf = 0;

const pixelRatio = (): number => Math.min(window.devicePixelRatio || 1, 2);

function makeLayer(kind: 'back' | 'front'): Layer {
  const canvas = document.createElement('canvas');
  canvas.className = `excard-aura-canvas excard-aura-${kind}`;
  canvas.style.left = canvas.style.top = `${-PAD}px`;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function paint(now: number): void {
  raf = 0;
  const dpr = pixelRatio();
  const calm = prefersCalm();
  for (const [key, aura] of auras) {
    if (!aura.back.canvas.isConnected) {
      auras.delete(key); // left the game screen
      continue;
    }
    const t = calm ? 2 : Math.max(0, (now - aura.born) / 1000);
    const { style } = aura.theme;
    for (const [{ canvas, ctx }, painter] of [
      [aura.back, BACK[style]],
      [aura.front, FRONT[style]],
    ] as Array<[Layer, Painter]>) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
      painter(ctx, t, aura.w, aura.h, aura.theme);
    }
  }
  if (auras.size > 0 && !calm) raf = requestAnimationFrame(paint);
}

/** Call after every render: puts each running aura into its Leader's new slot element. */
export function mountExcardAuras(): void {
  const seen = new Set<string>();
  const dpr = pixelRatio();
  document.querySelectorAll<HTMLElement>('.leader-slot.excard-aura').forEach((slot) => {
    const leaderId = slot.dataset.leaderId ?? '';
    const key = `${slot.dataset.player}:${leaderId}`;
    seen.add(key);
    let aura = auras.get(key);
    if (!aura) {
      aura = {
        theme: excardTheme(leaderId),
        back: makeLayer('back'),
        front: makeLayer('front'),
        w: 0,
        h: 0,
        born: performance.now(),
      };
      auras.set(key, aura);
    }
    const w = slot.clientWidth;
    const h = slot.clientHeight;
    for (const { canvas } of [aura.back, aura.front]) {
      const pw = Math.round((w + PAD * 2) * dpr);
      const ph = Math.round((h + PAD * 2) * dpr);
      if (canvas.width === pw && canvas.height === ph) continue;
      canvas.width = pw;
      canvas.height = ph;
      canvas.style.width = `${w + PAD * 2}px`;
      canvas.style.height = `${h + PAD * 2}px`;
    }
    aura.w = w;
    aura.h = h;
    slot.prepend(aura.back.canvas);
    slot.append(aura.front.canvas);
  });
  for (const key of [...auras.keys()]) if (!seen.has(key)) auras.delete(key);
  if (raf === 0 && auras.size > 0) raf = requestAnimationFrame(paint);
}

// The slots change size with the window, not only on a render
window.addEventListener('resize', () => {
  if (auras.size > 0) mountExcardAuras();
});
