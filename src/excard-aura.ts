// Living aura around a Leader in Excard form. The canvases are kept between renders and
// moved into the fresh slot element, so the motion never restarts.
import {
  drawBolt,
  drawButterfly,
  drawClock,
  drawEye,
  drawPlayingCard,
  drawTentacle,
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

/** Playing cards parade around the Leader; half of the loop passes in front. */
function paradeCards(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, inFront: boolean): void {
  for (let i = 0; i < 8; i++) {
    const a = t * 0.55 + (i / 8) * TAU;
    if (Math.sin(a) > 0 !== inFront) continue;
    ctx.save();
    ctx.translate(
      w / 2 + Math.cos(a) * (w / 2 + 24),
      h * 0.55 + Math.sin(a) * h * 0.5 + Math.sin(t * 2 + i) * 3
    );
    ctx.rotate(Math.sin(t * 1.3 + i) * 0.5);
    ctx.scale(Math.cos(t * 1.4 + i * 1.7), 1);
    ctx.globalAlpha = inFront ? 1 : 0.8;
    drawPlayingCard(ctx, 17 * (1 + Math.sin(a) * 0.2), i % 4);
    ctx.restore();
  }
}

const RIBBONS = ['#8f5bff', '#ff5ce1', '#5cc8ff'];
const LIMB = '#1d060a';

const BACK: Record<ExcardStyle, Painter> = {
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
    glow(ctx, theme.main, w / 2, h / 2, w * 0.76, h * 1.05, 0.7 + 0.12 * Math.sin(t * 1.4));
    // Two pocket watches peek out from behind, one of them running backwards
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side < 0 ? 2 : w - 2, 2 + Math.sin(t * 1.1 + side) * 3);
      ctx.rotate(Math.sin(t * 1.5 + side) * 0.18);
      ctx.fillStyle = theme.deep;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, TAU);
      ctx.fill();
      drawClock(ctx, 25, side * t * 0.05, side * t * 0.6, theme);
      ctx.restore();
    }
    // Soap bubbles
    ctx.strokeStyle = theme.core;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const life = (t * (0.16 + rnd(i, 31) * 0.12) + rnd(i, 32)) % 1;
      const x = -24 + rnd(i, 33) * (w + 48) + Math.sin(t * 1.5 + i) * 7;
      ctx.globalAlpha = 0.85 * Math.sin(life * Math.PI);
      ctx.beginPath();
      ctx.arc(x, h + 18 - life * (h + 58), 3 + rnd(i, 34) * 5, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    paradeCards(ctx, t, w, h, false);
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
};

const FRONT: Record<ExcardStyle, Painter> = {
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
    paradeCards(ctx, t, w, h, true);
    for (let i = 0; i < 3; i++) {
      const a = t * (0.5 + i * 0.13) + i * 2.3;
      ctx.save();
      ctx.translate(w / 2 + Math.cos(a) * (w / 2 + 14), h / 2 + Math.sin(a * 1.6) * (h / 2 + 12));
      ctx.rotate(Math.cos(a) * 0.5);
      drawButterfly(ctx, 8.5, Math.abs(Math.sin(t * 7 + i * 2)), theme);
      ctx.restore();
    }
    risingMotes(ctx, t, w, h, theme.core, 6, 41);
  },
  abyss(ctx, t, w, h, theme) {
    // Two limbs hold the lower corners
    for (const side of [-1, 1]) {
      const angle = side < 0 ? -0.9 : Math.PI + 0.9;
      drawTentacle(ctx, side < 0 ? -10 : w + 10, h + 12, angle, 44, 12, t * 1.6 + side, side * -1.1, LIMB, theme.main);
    }
    risingMotes(ctx, t, w, h, theme.main, 10, 23);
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
