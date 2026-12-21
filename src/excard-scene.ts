// Full-screen Excard transformation. Each Leader style has its own picture; timing is shared.
import {
  drawBolt,
  drawButterfly,
  drawClock,
  drawDagger,
  drawDie,
  drawEye,
  drawPlayingCard,
  drawRune,
  drawTentacle,
  drawThornTriangle,
  drawWisp,
  easeOut,
  excardTheme,
  ExcardStyle,
  ExcardTheme,
  glow,
  mix,
  prefersCalm,
  span,
  TAU,
} from './excard-paint';
import { playSfx, SfxKind } from './sfx';
import { isFastMode, shakeArena } from './vfx';

// Seconds at normal speed
const FLIP = 1.35; // old form turns into the new one
const LEAVE = 3.3;
const END = 3.75;
const ART_Y = 0.55; // matches .exs-art top in styles.css

type Point = [number, number];

interface Frame {
  ctx: CanvasRenderingContext2D;
  t: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** Where the old form's card stands. */
  card: { x: number; y: number; w: number; h: number };
  theme: ExcardTheme;
  oldArt: HTMLImageElement;
  seeds: number[][];
}

interface StyleDef {
  /** Moments with a sound and a screen shake. */
  hits: Array<{ at: number; sfx: SfxKind; shake: number }>;
  back(f: Frame): void;
  front(f: Frame): void;
  /** How much of the new form shows: opacity, and 0..1 opening from the middle. */
  reveal(t: number): { opacity: number; open: number };
}

/** Draws the old form's art cropped to its card. */
function drawOldArt(f: Frame): void {
  const { ctx, card, oldArt } = f;
  if (!oldArt.complete || oldArt.naturalWidth === 0) {
    ctx.fillStyle = f.theme.deep;
    ctx.fillRect(card.x, card.y, card.w, card.h);
    return;
  }
  const iw = oldArt.naturalWidth;
  const ih = oldArt.naturalHeight;
  const sh = Math.min(ih, (iw * card.h) / card.w);
  const sw = (sh * card.w) / card.h;
  ctx.drawImage(oldArt, (iw - sw) / 2, (ih - sh) * 0.15, sw, sh, card.x, card.y, card.w, card.h);
}

function drawOldCard(f: Frame): void {
  const { ctx, card, t } = f;
  const a = span(t, 0.05, 0.35);
  const s = mix(0.7, 1, easeOut(a));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(f.cx, f.cy);
  ctx.scale(s, s);
  ctx.translate(-f.cx, -f.cy);
  drawOldArt(f);
  ctx.strokeStyle = f.theme.core;
  ctx.lineWidth = 3;
  ctx.strokeRect(card.x, card.y, card.w, card.h);
  ctx.restore();
}

function drawRising(f: Frame, color: string, speed: number, size: number): void {
  const { ctx, t, w, h, seeds } = f;
  ctx.globalCompositeOperation = 'lighter';
  for (const [a, b, c, d] of seeds) {
    const y = h * (1.05 - ((b + t * speed * (0.4 + c)) % 1.1));
    const r = size * (0.5 + c);
    glow(ctx, color, a * w + Math.sin(t * 2 + d * TAU) * 18, y, r, r, span(t, 0.2, 0.8) * 0.85);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ===== ILLUSION: the mirror breaks, and something has been watching =====

const SHARD_COUNT = 14;

/** Where a ray from the card's centre meets its border. */
function borderPoint(f: Frame, a: number): Point {
  const hw = f.card.w / 2;
  const hh = f.card.h / 2;
  const k = Math.min(hw / Math.max(1e-4, Math.abs(Math.cos(a))), hh / Math.max(1e-4, Math.abs(Math.sin(a))));
  return [f.cx + Math.cos(a) * k, f.cy + Math.sin(a) * k];
}

function drawShards(f: Frame, angles: number[]): void {
  const { ctx, cx, cy, card, theme, seeds } = f;
  const k = f.t - FLIP;
  const fade = 1 - span(k, 0.7, 1.5);
  const corners = [
    Math.atan2(card.h, card.w),
    Math.atan2(card.h, -card.w),
    Math.atan2(-card.h, card.w) + TAU,
    Math.atan2(-card.h, -card.w) + TAU,
  ];
  angles.forEach((a0, i) => {
    const a1 = i + 1 < angles.length ? angles[i + 1] : angles[0] + TAU;
    const p0 = borderPoint(f, a0);
    const p1 = borderPoint(f, a1);
    const m0: Point = [mix(cx, p0[0], 0.48), mix(cy, p0[1], 0.48)];
    const m1: Point = [mix(cx, p1[0], 0.48), mix(cy, p1[1], 0.48)];
    const corner = corners.flatMap((c) => [c, c + TAU]).find((c) => c > a0 && c < a1);
    const outer: Point[] = corner === undefined ? [m0, p0, p1, m1] : [m0, p0, borderPoint(f, corner), p1, m1];
    const inner: Point[] = [[cx, cy], m0, m1];
    const am = (a0 + a1) / 2;
    [inner, outer].forEach((poly, part) => {
      const dist = (part ? 620 : 360) * easeOut(Math.min(1, k / 1.3)) * (0.7 + seeds[i][2] * 0.8);
      const gx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
      const gy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(gx + Math.cos(am) * dist, gy + Math.sin(am) * dist + k * k * 120);
      ctx.rotate((seeds[i][3] - 0.5) * 5 * k);
      ctx.scale(Math.cos(k * (3 + seeds[i][1] * 5)), 1);
      ctx.translate(-gx, -gy);
      ctx.beginPath();
      poly.forEach((p) => ctx.lineTo(p[0], p[1]));
      ctx.closePath();
      ctx.strokeStyle = theme.core;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.clip();
      drawOldArt(f);
      ctx.restore();
    });
  });
}

const illusion: StyleDef = {
  hits: [
    { at: 0.55, sfx: 'crack', shake: 5 },
    { at: 0.95, sfx: 'crack', shake: 9 },
    { at: FLIP, sfx: 'crack', shake: 22 },
  ],
  reveal: (t) => ({ opacity: span(t, FLIP, FLIP + 0.15), open: 1 }),
  back(f) {
    const { ctx, t, w, h, cx, cy, theme, seeds } = f;
    glow(ctx, theme.main, cx, cy, w * 0.6, h * 0.85, 0.5 * span(t, 0.1, 1));
    const open = easeOut(span(t, FLIP - 0.25, FLIP + 0.5));
    drawEye(ctx, cx, cy, Math.min(w * 0.49, h * 0.95), open, Math.sin(t * 1.3) * 0.03, theme);
    // Smaller eyes open one after another around it
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.35;
      const blink = Math.abs(Math.sin(t * 1.4 + i)) < 0.08 ? 0.1 : 1;
      drawEye(
        ctx,
        cx + Math.cos(a) * w * 0.43,
        cy + Math.sin(a) * h * 0.41,
        24 + seeds[i][2] * 30,
        easeOut(span(t, 0.35 + i * 0.1, 0.7 + i * 0.1)) * blink,
        (Math.cos(a) > 0 ? -1 : 1) * 0.16,
        theme
      );
    }
    // Spell circles
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = theme.main;
    ctx.globalAlpha = 0.75 * span(t, 0.1, 0.6);
    for (let ring = 0; ring < 3; ring++) {
      const r = h * (0.3 + ring * 0.1) * easeOut(span(t, 0.05 + ring * 0.12, 0.8 + ring * 0.12));
      ctx.rotate((ring % 2 ? -1 : 1) * t * 0.5);
      ctx.lineWidth = ring === 1 ? 5 : 2;
      ctx.setLineDash(ring === 1 ? [2, 16] : []);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      if (ring !== 1) {
        ctx.beginPath();
        for (let i = 0; i <= 7; i++) ctx.lineTo(Math.cos((i * 3 * TAU) / 7) * r, Math.sin((i * 3 * TAU) / 7) * r);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  },
  front(f) {
    const { ctx, t, w, h, cx, cy, theme, seeds } = f;
    const angles = Array.from({ length: SHARD_COUNT }, (_, i) => ((i + seeds[i][0] * 0.7) / SHARD_COUNT) * TAU);
    if (t < FLIP) {
      drawOldCard(f);
      // Cracks run from the centre to the frame
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      angles.forEach((a, i) => {
        const k = easeOut(span(t, i % 3 === 0 ? 0.55 : 0.95, i % 3 === 0 ? 0.75 : 1.2));
        if (k <= 0) return;
        const [bx, by] = borderPoint(f, a);
        const bend = (seeds[i][1] - 0.5) * 40;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(mix(cx, bx, k * 0.5) + bend * k, mix(cy, by, k * 0.5) - bend * k);
        ctx.lineTo(mix(cx, bx, k), mix(cy, by, k));
        ctx.stroke();
      });
      return;
    }
    if (t < FLIP + 1.5) drawShards(f, angles);
    // Loose mirror splinters keep drifting
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = theme.core;
    const drift = span(t, FLIP, FLIP + 0.4);
    for (const [a, b, c, d] of seeds) {
      const s = 4 + c * 13;
      ctx.save();
      ctx.globalAlpha = drift * (0.35 + 0.5 * Math.abs(Math.sin(t * 2 + d * TAU)));
      ctx.translate(a * w, ((b + t * 0.05 * (0.3 + c)) % 1) * h);
      ctx.rotate(d * TAU + t);
      ctx.scale(Math.sin(t * 3 * (0.4 + c) + d * TAU), 1);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.5, s * 0.2);
      ctx.lineTo(-s * 0.2, s);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
};

// ===== DAWN: blades of light rain down, the last one splits the old form =====

const BLADES = [
  { at: 0.5, x: -0.33, s: 0.8 },
  { at: 0.72, x: 0.35, s: 0.85 },
  { at: 0.92, x: -0.2, s: 0.62 },
  { at: 1.08, x: 0.22, s: 0.66 },
  { at: FLIP, x: 0, s: 1.25 },
];

function drawBlade(
  ctx: CanvasRenderingContext2D,
  x: number,
  tip: number,
  len: number,
  theme: ExcardTheme,
  alpha: number
): void {
  const half = len * 0.042;
  ctx.save();
  ctx.translate(x, tip);
  glow(ctx, theme.main, 0, -len * 0.5, len * 0.16, len * 0.62, 0.8 * alpha);
  ctx.globalAlpha = alpha;
  // One lit side and one shaded side
  for (const side of [1, -1]) {
    ctx.fillStyle = side > 0 ? theme.core : theme.main;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * half, -len * 0.1);
    ctx.lineTo(side * half, -len * 0.74);
    ctx.lineTo(0, -len * 0.74);
    ctx.fill();
  }
  // Winged guard, grip and pommel
  ctx.fillStyle = theme.core;
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.71);
  ctx.quadraticCurveTo(half * 3, -len * 0.75, half * 5, -len * 0.82);
  ctx.quadraticCurveTo(half * 2.4, -len * 0.79, 0, -len * 0.78);
  ctx.quadraticCurveTo(-half * 2.4, -len * 0.79, -half * 5, -len * 0.82);
  ctx.quadraticCurveTo(-half * 3, -len * 0.75, 0, -len * 0.71);
  ctx.fill();
  ctx.fillRect(-half * 0.45, -len * 0.95, half * 0.9, len * 0.18);
  ctx.beginPath();
  ctx.arc(0, -len * 0.97, half * 0.95, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawArmy(f: Frame): void {
  const { ctx, t, w, h } = f;
  const dark = '#160903';
  const line = (x: number) => h * 0.86 + Math.sin(x * 0.012) * h * 0.02;
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 40; x += 40) ctx.lineTo(x, line(x) + 26);
  ctx.lineTo(w, h);
  ctx.fill();
  for (let i = 0; i < 46; i++) {
    const s = f.seeds[i];
    const x = ((i + s[0]) / 46) * w;
    const up = easeOut(span(t, 0.3 + s[1] * 0.9, 0.9 + s[1] * 0.9));
    const base = mix(h * 1.2, line(x) + 30, up);
    const tall = h * (0.11 + s[2] * 0.08);
    const pole = x + h * 0.022;
    ctx.beginPath();
    ctx.arc(x, base - h * 0.035, h * 0.014, 0, TAU);
    ctx.ellipse(x, base, h * 0.02, h * 0.03, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(pole, base - tall, 3, tall + 30);
    ctx.beginPath();
    ctx.moveTo(pole - 4, base - tall);
    ctx.lineTo(pole + 1.5, base - tall - 20);
    ctx.lineTo(pole + 7, base - tall);
    ctx.fill();
    if (i % 6 !== 2) continue;
    const flap = Math.sin(t * 5 + i) * 8;
    ctx.fillRect(pole, base - tall * 1.27, 3, tall * 0.4);
    ctx.fillStyle = '#8d1f14';
    ctx.beginPath();
    ctx.moveTo(pole + 3, base - tall * 1.25);
    ctx.quadraticCurveTo(x + h * 0.06, base - tall * 1.25 + flap, x + h * 0.12, base - tall * 1.18 - flap);
    ctx.lineTo(x + h * 0.1, base - tall * 1.02 - flap);
    ctx.quadraticCurveTo(x + h * 0.06, base - tall * 0.9 + flap, pole + 3, base - tall * 0.92);
    ctx.fill();
    ctx.fillStyle = dark;
  }
}

const dawn: StyleDef = {
  hits: BLADES.map((b) => ({ at: b.at, sfx: 'heavy' as const, shake: b.at === FLIP ? 26 : 8 })),
  reveal: (t) => ({ opacity: 1, open: easeOut(span(t, FLIP, FLIP + 0.45)) }),
  back(f) {
    const { ctx, t, w, h, cx, theme } = f;
    // The sun climbs behind the new form
    const rise = easeOut(span(t, 0.2, FLIP + 0.6));
    const sy = mix(h * 1.15, h * 0.4, rise);
    glow(ctx, theme.main, cx, sy, w * 0.75, h * 1.05, 0.4 + 0.35 * rise);
    ctx.save();
    ctx.translate(cx, sy);
    ctx.globalCompositeOperation = 'lighter';
    const reach = Math.hypot(w, h);
    const grad = ctx.createRadialGradient(0, 0, h * 0.1, 0, 0, reach * 0.7);
    grad.addColorStop(0, `${theme.core}cc`);
    grad.addColorStop(0.5, `${theme.main}55`);
    grad.addColorStop(1, `${theme.main}00`);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.25 + 0.5 * span(t, FLIP, FLIP + 0.3);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + t * 0.12;
      const half = i % 2 ? 0.035 : 0.085;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - half) * reach, Math.sin(a - half) * reach);
      ctx.lineTo(Math.cos(a + half) * reach, Math.sin(a + half) * reach);
      ctx.fill();
    }
    ctx.restore();
    glow(ctx, theme.core, cx, sy, h * 0.42, h * 0.42, 0.95 * rise);
    // The army answers: spears and banners stand up along the horizon
    drawArmy(f);
  },
  front(f) {
    const { ctx, t, w, h, cx, cy, card, theme } = f;
    if (t < FLIP) {
      drawOldCard(f);
    } else if (t < FLIP + 0.6) {
      // Two halves slide apart
      const k = easeOut(span(t, FLIP, FLIP + 0.6));
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.translate(side * k * w * 0.28 + cx, k * 40 + cy);
        ctx.rotate(side * k * 0.22);
        ctx.translate(-cx, -cy);
        ctx.beginPath();
        ctx.rect(side < 0 ? card.x : cx, card.y, card.w / 2, card.h);
        ctx.clip();
        drawOldArt(f);
        ctx.restore();
      }
    }
    const ground = h * 0.9;
    for (const b of BLADES) {
      const fall = span(t, b.at - 0.13, b.at);
      if (fall <= 0) continue;
      const last = b.at === FLIP;
      const x = cx + b.x * w;
      const alpha = last ? 1 - span(t, FLIP + 0.1, FLIP + 0.5) : 1;
      drawBlade(ctx, x, mix(-h * 0.1, last ? h * 0.97 : ground, fall * fall), h * 0.72 * b.s, theme, alpha);
      const age = t - b.at;
      if (age <= 0 || age >= 0.7) continue;
      const left = 1 - age / 0.7;
      const grow = easeOut(age / 0.7);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = left;
      ctx.strokeStyle = theme.core;
      ctx.lineWidth = 5 * left + 1;
      ctx.beginPath();
      ctx.ellipse(x, ground, grow * w * 0.2 * b.s, grow * h * 0.06, 0, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 14; i++) {
        const s = f.seeds[i];
        const a = -Math.PI * (0.1 + 0.8 * s[0]);
        const d = age * (240 + s[2] * 520) * b.s;
        glow(ctx, theme.core, x + Math.cos(a) * d, ground + Math.sin(a) * d + age * age * 620, 9, 9, left);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    drawRising(f, theme.main, 0.22, 11);
  },
};

// ===== ABYSS: limbs seize the old form, jaws swallow the whole screen =====

const LIMB = '#1b0509';

function drawJaws(f: Frame): void {
  const { ctx, t, w, h, cy, seeds } = f;
  // Snap shut before the flip, then tear open; the tips stay as a frame
  const shut = Math.pow(span(t, 0.98, 1.18), 2);
  const opened = easeOut(span(t, FLIP + 0.12, FLIP + 0.5));
  const gape = t < FLIP ? mix(0.62, 0, shut) : mix(0, 0.5, opened);
  const teeth = 11;
  const tw = w / teeth;
  for (const dir of [-1, 1]) {
    const root = cy + dir * (gape * h + h * 0.11);
    ctx.fillStyle = '#0b0103';
    ctx.fillRect(0, dir < 0 ? root - h : root, w, h);
    for (let i = -1; i <= teeth; i++) {
      const x = (i + (dir < 0 ? 0.5 : 1)) * tw;
      const tip = root - dir * h * (0.17 + 0.07 * seeds[i + 1][0]);
      const tooth = ctx.createLinearGradient(0, root, 0, tip);
      tooth.addColorStop(0, '#2a0509');
      tooth.addColorStop(0.55, '#a88c7b');
      tooth.addColorStop(1, '#fff1df');
      ctx.fillStyle = tooth;
      ctx.beginPath();
      ctx.moveTo(x - tw * 0.52, root);
      ctx.quadraticCurveTo(x - tw * 0.12, mix(root, tip, 0.5), x + tw * 0.06, tip);
      ctx.quadraticCurveTo(x + tw * 0.2, mix(root, tip, 0.45), x + tw * 0.52, root);
      ctx.fill();
    }
  }
}

const abyss: StyleDef = {
  hits: [
    { at: 0.45, sfx: 'heavy', shake: 7 },
    { at: 1.18, sfx: 'heavy', shake: 20 },
    { at: FLIP + 0.15, sfx: 'heavy', shake: 26 },
  ],
  reveal: (t) => ({ opacity: t >= FLIP - 0.1 ? 1 : 0, open: 1 }),
  back(f) {
    const { ctx, t, w, h, cx, cy, theme, seeds } = f;
    const beat = 0.75 + 0.25 * Math.sin(t * 9);
    glow(ctx, theme.main, cx, cy, w * 0.62, h * 0.9, 0.55 * span(t, 0.05, 0.5) * beat);
    // A pair of bolts holds its shape for a third of a second, so it never strobes
    const after = span(t, FLIP, FLIP + 0.5);
    const tick = Math.floor(t * 3);
    ctx.save();
    ctx.globalAlpha = 1 - ((t * 3) % 1);
    for (const side of [-1, 1]) {
      const sx = cx + side * w * (0.2 + 0.25 * Math.abs(Math.sin(tick * 3.1 + side)));
      const ey = h * (0.45 + 0.3 * after);
      drawBolt(ctx, sx, -10, sx + side * 60 * Math.sin(tick), ey, tick * 7 + side, 2 + after * 2, theme);
    }
    ctx.restore();
    for (let i = 0; i < 12; i++) {
      const s = seeds[i];
      const side = i % 2 ? 1 : -1;
      const grow = easeOut(span(t, 0.1 + s[1] * 0.5, 1 + s[1] * 0.5));
      drawTentacle(
        ctx,
        cx + side * w * (0.12 + (i / 12) * 0.4),
        h * 1.05,
        -Math.PI / 2 + side * 0.15,
        h * (0.5 + s[2] * 0.45) * grow,
        h * (0.07 + s[3] * 0.05),
        t * 2.4 + i,
        side * (i % 4 < 2 ? -1.5 : 1.3),
        LIMB,
        theme.main
      );
    }
  },
  front(f) {
    const { ctx, t, w, h, cx, cy, card, theme } = f;
    if (t < FLIP) {
      const crush = span(t, 0.6, 1.2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 40) * 0.012 * crush);
      ctx.scale(1 - crush * 0.08, 1 - crush * 0.08);
      ctx.translate(-cx, -cy);
      drawOldCard(f);
      ctx.fillStyle = `rgba(60, 0, 8, ${0.65 * crush})`;
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.restore();
      // Limbs from both sides wrap the card
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        const row = i - 2.5;
        const grow = easeOut(span(t, 0.3 + i * 0.06, 0.85 + i * 0.06));
        const angle = side > 0 ? Math.PI : 0;
        const y = cy + row * h * 0.15;
        drawTentacle(ctx, cx + side * w * 0.55, y, angle, w * 0.62 * grow, h * 0.085, t * 3 + i, side * row * 0.22, LIMB, theme.main);
      }
    }
    if (t > 0.95) drawJaws(f);
    if (t > FLIP) drawRising(f, theme.main, 0.28, 10);
  },
};

// ===== DREAM: the old form falls down the rabbit hole while the clock runs backwards =====

/** Checkered rings rushing outwards, like falling down a tunnel. */
function drawRabbitHole(f: Frame): void {
  const { ctx, t, w, h, cx, cy, theme } = f;
  const reach = Math.hypot(w, h) * 0.62;
  const rings = 11;
  const tiles = 18;
  // Falling speeds up until the flip, then nearly stops
  const depth = t < FLIP ? t * t * 2.2 : FLIP * FLIP * 2.2 + (t - FLIP) * 0.25;
  const edge = (k: number) => reach * Math.pow(2, (k - rings) * 0.62);
  ctx.fillStyle = theme.main;
  for (let i = 0; i < rings + 1; i++) {
    const k = i + (depth % 1);
    const row = Math.floor(depth) - i;
    const r0 = edge(k);
    const r1 = edge(k + 1);
    ctx.globalAlpha = 0.07 + 0.34 * Math.min(1, k / rings);
    ctx.beginPath();
    for (let j = 0; j < tiles; j++) {
      if ((j + row) % 2 !== 0) continue;
      const twist = t * 0.25 + k * 0.1;
      const a0 = (j / tiles) * TAU + twist;
      const a1 = ((j + 1) / tiles) * TAU + twist;
      ctx.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0);
      ctx.arc(cx, cy, r0, a0, a1);
      ctx.arc(cx, cy, r1, a1 + 0.1, a0 + 0.1, true);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const dream: StyleDef = {
  hits: [
    { at: 0.35, sfx: 'soul', shake: 2 },
    { at: 0.85, sfx: 'soul', shake: 4 },
    { at: FLIP, sfx: 'soul', shake: 16 },
  ],
  reveal: (t) => ({ opacity: span(t, FLIP, FLIP + 0.3), open: 1 }),
  back(f) {
    const { ctx, t, w, h, cx, cy, theme } = f;
    drawRabbitHole(f);
    const bloom = easeOut(span(t, FLIP, FLIP + 0.6));
    glow(ctx, theme.main, cx, cy, w * 0.5, h * 0.8, 0.45 * span(t, 0.1, 0.8) + 0.35 * bloom);
    // Hands race backwards, then both stop at twelve
    const left = 1 - span(t, 0.1, FLIP + 0.15);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 1.2) * 0.05);
    ctx.globalAlpha = 0.85 * span(t, 0.1, 0.5);
    const size = h * mix(0.36, 0.45, bloom);
    drawClock(ctx, size, left * left * 1.5, left * left * 18, theme);
    ctx.restore();
  },
  front(f) {
    const { ctx, t, w, h, cx, cy, theme, seeds } = f;
    if (t < FLIP) {
      // The old form spins away down the hole
      const fall = Math.pow(span(t, 0.6, FLIP), 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(fall * 5.5);
      ctx.scale(1 - fall * 0.98, 1 - fall * 0.98);
      ctx.translate(-cx, -cy);
      drawOldCard(f);
      ctx.restore();
    } else {
      // A whole deck bursts out and keeps drifting
      const k = t - FLIP;
      const out = easeOut(Math.min(1, k / 1.1));
      seeds.slice(0, 34).forEach(([a, b, c, d], i) => {
        // Fly out to the sides so no card covers the Leader's face
        const angle = (a - 0.5) * 1.7 + (i % 2) * Math.PI;
        const dist = out * (0.58 + 0.5 * b) * w * 0.62;
        ctx.save();
        ctx.globalAlpha = span(k, 0, 0.12);
        ctx.translate(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist * 0.72 + k * 16 * (0.5 + c));
        ctx.rotate(d * TAU + k * (c - 0.5) * 3);
        ctx.scale(Math.cos(d * TAU + k * (1.5 + c * 2)), 1);
        drawPlayingCard(ctx, h * (0.05 + c * 0.055), i % 4);
        ctx.restore();
      });
      seeds.slice(34, 46).forEach(([a, b, c, d]) => {
        const side = a < 0.5 ? -1 : 1;
        ctx.save();
        ctx.globalAlpha = span(k, 0.1 + c * 0.4, 0.5 + c * 0.4);
        ctx.translate(
          cx + side * w * (0.18 + b * 0.28) + Math.sin(t * 1.6 + d * TAU) * 34,
          h * (0.85 - c * 0.65) - k * 26 + Math.cos(t * 2.1 + d * TAU) * 18
        );
        ctx.rotate(Math.sin(t + d * TAU) * 0.4);
        drawButterfly(ctx, h * (0.02 + c * 0.02), Math.abs(Math.sin(t * 8 + d * TAU)), theme);
        ctx.restore();
      });
    }
    drawRising(f, theme.core, 0.14, 8);
  },
};

// ===== TRICK: the old form multiplies, the copies trade places, and every one of them was a lie =====

const CUTS = [
  { at: 0.5, angle: -0.5 },
  { at: 0.86, angle: 0.62 },
  { at: FLIP, angle: -0.24 },
];

const trick: StyleDef = {
  hits: CUTS.map((c) => ({ at: c.at, sfx: 'quick' as const, shake: c.at === FLIP ? 22 : 6 })),
  reveal: (t) => ({ opacity: span(t, FLIP, FLIP + 0.12), open: 1 }),
  back(f) {
    const { ctx, t, w, h, cx, cy, theme } = f;
    const after = easeOut(span(t, FLIP, FLIP + 0.7));
    glow(ctx, theme.main, cx, cy, w * 0.55, h * 0.8, 0.32 * span(t, 0.1, 0.8) - 0.1 * after);
    // The die of Entropy turns behind him, then flies apart
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = 0.5 * span(t, 0.15, 0.6);
    ctx.rotate(t * 0.35);
    drawDie(ctx, h * mix(0.3, 0.44, after), mix(0.04 + 0.1 * span(t, 0.5, FLIP), 0.75, after) + (t > FLIP ? (t - FLIP) * 0.05 : 0), theme);
    ctx.restore();
    for (let i = 0; i < 12; i++) {
      const s = f.seeds[i];
      const grow = easeOut(span(t, 0.05 + s[1] * 0.4, 0.8 + s[1] * 0.4));
      const reach = (0.26 + (i / 12) * 0.42) * grow * (1 + after * 0.18);
      drawWisp(ctx, cx, cy, w * reach, h * (0.3 + (i / 12) * 0.32) * grow, (i % 2 ? -1 : 1) * t * (0.9 + s[0]) + i * 1.7, 1.2 + s[2] * 1.3, h * (0.035 + s[3] * 0.045), theme);
    }
  },
  front(f) {
    const { ctx, t, w, h, cx, cy, card, theme, seeds } = f;
    if (t < FLIP + 0.5) {
      // Copies slide out from the real one and swap seats like cups in a shell game
      const copies = 5;
      const fan = easeOut(span(t, 0.4, 0.75)) * (1 - 0.6 * span(t, 1.1, FLIP));
      const gone = span(t, FLIP, FLIP + 0.5);
      const shuffle = span(t, 0.75, 1.2) * Math.PI * 2;
      const seats = Array.from({ length: copies }, (_, i) => {
        const a = (i / copies) * TAU + shuffle;
        return { i, x: Math.sin(a), depth: Math.cos(a) };
      }).sort((a, b) => a.depth - b.depth);
      for (const { i, x, depth } of seats) {
        const real = i === 0;
        if (!real && fan <= 0) continue;
        const size = mix(1, 0.74 + 0.2 * depth, fan);
        ctx.save();
        ctx.globalAlpha = (real ? 1 : fan) * (1 - gone) * span(t, 0.05, 0.35);
        ctx.translate(cx + x * w * 0.3 * fan + (seeds[i][0] - 0.5) * gone * 240, cy - gone * 80);
        ctx.scale(size, size);
        ctx.translate(-cx, -cy);
        drawOldArt(f);
        ctx.fillStyle = `rgba(10, 7, 2, ${(0.2 - 0.2 * depth) * fan})`;
        ctx.fillRect(card.x, card.y, card.w, card.h);
        ctx.strokeStyle = theme.main;
        ctx.lineWidth = 3;
        ctx.strokeRect(card.x, card.y, card.w, card.h);
        ctx.restore();
      }
    }
    // Gold cuts across the whole screen
    for (const c of CUTS) {
      const k = span(t, c.at - 0.06, c.at + 0.05);
      const fade = 1 - span(t, c.at + 0.08, c.at + 0.55);
      if (k <= 0 || fade <= 0) continue;
      const reach = Math.hypot(w, h) * 0.62;
      const thick = h * (c.at === FLIP ? 0.028 : 0.013) * fade;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(c.angle);
      ctx.globalAlpha = fade;
      const end = mix(-reach, reach, k);
      for (const [color, size] of [[`${theme.main}66`, 4], [theme.core, 1]] as Array<[string, number]>) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-reach, 0);
        ctx.quadraticCurveTo((end - reach) / 2, -thick * size, end, 0);
        ctx.quadraticCurveTo((end - reach) / 2, thick * size, -reach, 0);
        ctx.fill();
      }
      ctx.restore();
    }
    if (t > FLIP) {
      const k = t - FLIP;
      const out = easeOut(Math.min(1, k / 0.8));
      // Daggers burst out to the sides and hang in the air, pointing away from him
      seeds.slice(0, 18).forEach(([a, b, c], i) => {
        const angle = (a - 0.5) * 1.9 + (i % 2) * Math.PI;
        const dist = out * (0.5 + 0.6 * b) * w * 0.56 + k * 10;
        ctx.save();
        ctx.translate(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist * 0.7);
        ctx.rotate(angle + Math.PI / 2 + Math.sin(t * 2 + i) * 0.05);
        drawDagger(ctx, h * (0.035 + c * 0.035), theme);
        ctx.restore();
      });
      seeds.slice(18, 42).forEach(([a, b, c, d], i) => {
        const side = i % 2 ? 1 : -1;
        ctx.save();
        ctx.globalAlpha = span(k, 0.1 + c * 0.5, 0.4 + c * 0.5) * (0.55 + 0.45 * Math.sin(t * 3 + d * TAU));
        ctx.translate(cx + side * w * (0.2 + a * 0.3), h * b - k * 22);
        drawRune(ctx, h * (0.01 + c * 0.013), i, theme.core);
        ctx.restore();
      });
    }
    drawRising(f, theme.main, 0.2, 7);
  },
};


// ===== RITUAL: the three sages take the corners of the triangle, then fall into one =====

/** Edges of the ritual triangle finish being drawn at these moments. */
const EDGES = [0.6, 0.85, 1.1];

/** Where sage i stands at time t: out on the corners, then spiralling into the middle. */
function sageSpot(f: Frame, i: number): { x: number; y: number; size: number; alpha: number } {
  const { t, cx, cy, h } = f;
  const out = easeOut(span(t, 0.3, 0.62));
  const fall = Math.pow(span(t, 1.12, FLIP), 1.6);
  const turn = fall * 2.4 + 0.15 * Math.sin(t * 2);
  const a = -Math.PI / 2 + (i / 3) * TAU + turn;
  const r = h * 0.3 * out * (1 - fall);
  return {
    x: cx + Math.cos(a) * r,
    y: cy + Math.sin(a) * r * 0.92,
    size: mix(1, 0.4, out) * (1 - fall * 0.85),
    alpha: span(t, 0.05, 0.3) * (1 - span(t, FLIP - 0.08, FLIP)),
  };
}

const ritual: StyleDef = {
  hits: [
    ...EDGES.map((at, i) => ({ at, sfx: 'heavy' as const, shake: 4 + i * 3 })),
    { at: FLIP, sfx: 'crack', shake: 26 },
  ],
  reveal: (t) => ({ opacity: span(t, FLIP, FLIP + 0.18), open: 1 }),
  back(f) {
    const { ctx, t, w, h, cx, cy, theme } = f;
    const after = easeOut(span(t, FLIP, FLIP + 0.8));
    const charge = span(t, 0.2, FLIP);
    glow(ctx, theme.main, cx, cy, w * 0.6, h * 0.85, 0.25 + 0.4 * charge * charge + 0.25 * after);
    // Seal on the ground: the triangle is drawn edge by edge between the sages
    if (t < FLIP + 0.2) {
      const drawn = span(t, 0.35, EDGES[2]);
      const shrink = Math.pow(span(t, 1.12, FLIP), 1.6);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.92);
      ctx.globalAlpha = 1 - span(t, FLIP, FLIP + 0.2);
      const r = h * 0.3 * (1 - shrink * 0.9);
      drawThornTriangle(ctx, r, shrink * 2.4 + 0.15 * Math.sin(t * 2), theme, { drawn, width: 4, thorns: 0 });
      // A second, upside-down triangle fades in as the seal fills with power
      drawThornTriangle(ctx, r * 0.62, Math.PI - t * 0.8, theme, { width: 2, thorns: 0, alpha: 0.6 * charge });
      ctx.restore();
    }
    // After the flip: the thorned halo of the god hangs behind her
    if (t >= FLIP) {
      const k = t - FLIP;
      ctx.save();
      ctx.translate(cx, cy - h * 0.12);
      ctx.globalCompositeOperation = 'lighter';
      // Red rays out of the halo
      ctx.globalAlpha = 0.35 * after;
      ctx.fillStyle = theme.main;
      const reach = Math.hypot(w, h);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i / 9) * TAU + k * 0.08;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.04) * reach, Math.sin(a - 0.04) * reach);
        ctx.lineTo(Math.cos(a + 0.04) * reach, Math.sin(a + 0.04) * reach);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const grow = mix(0.2, 1, easeOut(span(k, 0, 0.45)));
      drawThornTriangle(ctx, h * 0.42 * grow, Math.sin(k * 0.7) * 0.05, theme, { width: 6, thorns: 6 });
      drawThornTriangle(ctx, h * 0.5 * grow, Math.PI + k * 0.12, theme, { width: 2, thorns: 0, alpha: 0.45 });
      ctx.restore();
    }
  },
  front(f) {
    const { ctx, t, w, h, cx, cy, card, theme, seeds } = f;
    if (t < FLIP) {
      // The three sages: three copies of the old card, each on a corner
      for (let i = 0; i < 3; i++) {
        const spot = sageSpot(f, i);
        if (spot.alpha <= 0) continue;
        ctx.save();
        ctx.globalAlpha = spot.alpha;
        ctx.translate(spot.x, spot.y);
        ctx.scale(spot.size, spot.size);
        ctx.translate(-cx, -cy);
        drawOldArt(f);
        // Each copy burns redder as its edge of the seal closes
        ctx.fillStyle = `rgba(150, 8, 20, ${0.45 * span(t, EDGES[i] - 0.2, EDGES[i])})`;
        ctx.fillRect(card.x, card.y, card.w, card.h);
        ctx.strokeStyle = theme.main;
        ctx.lineWidth = 4 / Math.max(0.3, spot.size);
        ctx.strokeRect(card.x, card.y, card.w, card.h);
        ctx.restore();
        // A burst of light on the sage when the edge reaches them
        const pop = span(t, EDGES[i], EDGES[i] + 0.35);
        if (pop > 0 && pop < 1) glow(ctx, theme.core, spot.x, spot.y, h * 0.16, h * 0.16, 0.8 * (1 - pop));
      }
      if (t > 1.1) glow(ctx, theme.core, cx, cy, h * 0.2, h * 0.2, span(t, 1.1, FLIP));
    } else {
      // Splinters of the seal fly out as small red triangles
      const k = t - FLIP;
      const out = easeOut(Math.min(1, k / 0.9));
      seeds.slice(0, 26).forEach(([a, b, c, d], i) => {
        const angle = (a - 0.5) * 1.8 + (i % 2) * Math.PI;
        const dist = out * (0.5 + 0.55 * b) * w * 0.56;
        ctx.save();
        ctx.globalAlpha = (1 - span(k, 1.2, 2)) * span(k, 0, 0.1);
        ctx.translate(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist * 0.75 + k * 12);
        drawThornTriangle(ctx, h * (0.012 + c * 0.02), d * TAU + k * (c - 0.5) * 4, theme, { width: 2, thorns: 0 });
        ctx.restore();
      });
    }
    drawRising(f, theme.main, 0.22, 8);
  },
};

const STYLES: Record<ExcardStyle, StyleDef> = { illusion, dawn, abyss, dream, trick, ritual };

let active: { finish: (landed: boolean) => void; endsAt: number } | null = null;

/** Milliseconds until the running transformation ends, 0 when there is none. */
export function excardSceneRemaining(): number {
  return active ? Math.max(0, active.endsAt - performance.now()) : 0;
}

/** Returns true when there was a transformation to skip. */
export function skipExcardScene(): boolean {
  if (!active) return false;
  active.finish(true);
  return true;
}

/** Removes a running transformation at once (leaving the game, or the match just ended). */
export function cancelExcardScene(): void {
  active?.finish(false);
}

/** Click or Space skips it. The game state is already updated underneath. */
export function playExcardScene(opts: {
  leaderId: string;
  slotSelector: string;
  exName: string;
  art?: string;
  exArt?: string;
}): void {
  cancelExcardScene();
  const theme = excardTheme(opts.leaderId);
  const style = STYLES[theme.style];
  const calm = prefersCalm();
  const scale = isFastMode() ? 0.6 : 1;

  const root = document.createElement('div');
  root.className = 'exs';
  root.style.setProperty('--exs-main', theme.main);
  root.style.setProperty('--exs-core', theme.core);
  root.style.setProperty('--exs-deep', theme.deep);
  root.innerHTML = `
    <div class="exs-world">
      <canvas></canvas>
      <img class="exs-art" alt="" />
      <canvas></canvas>
    </div>
    <div class="exs-flash"></div>
    <div class="exs-text"><div class="exs-kicker">EXCARD AWAKENING</div><div class="exs-name"></div></div>
  `;
  const world = root.querySelector<HTMLElement>('.exs-world')!;
  const art = root.querySelector<HTMLImageElement>('.exs-art')!;
  const flash = root.querySelector<HTMLElement>('.exs-flash')!;
  const text = root.querySelector<HTMLElement>('.exs-text')!;
  root.querySelector('.exs-name')!.textContent = opts.exName;
  if (opts.exArt) art.src = opts.exArt;
  const oldArt = new Image();
  if (opts.art) oldArt.src = opts.art;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const [back, front] = [...root.querySelectorAll('canvas')].map((c) => {
    c.width = w;
    c.height = h;
    return c.getContext('2d')!;
  });
  const cy = h * 0.47;
  const cardH = Math.min(h * 0.66, w * 0.95);
  const card = { w: cardH * 0.72, h: cardH, x: w / 2 - cardH * 0.36, y: cy - cardH / 2 };
  const seeds = Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
  const frame: Frame = { ctx: back, t: 0, w, h, cx: w / 2, cy, card, theme, oldArt, seeds };
  const slot = document.querySelector(opts.slotSelector)?.getBoundingClientRect();

  const start = performance.now();
  const timers: number[] = [];
  let raf = 0;
  const finish = (landed: boolean): void => {
    if (active?.finish !== finish) return;
    active = null;
    timers.forEach((id) => clearTimeout(id));
    cancelAnimationFrame(raf);
    root.remove();
    if (landed && !calm) shakeArena(1.6);
  };
  active = { finish, endsAt: start + END * 1000 * scale };

  const draw = (now: number): void => {
    raf = requestAnimationFrame(draw);
    // With reduced motion, show the finished picture and only fade it
    const real = Math.max(0, (now - start) / 1000 / scale);
    const t = calm ? FLIP + 1.2 : real;
    const leave = span(real, LEAVE, END);
    root.style.opacity = String(span(real, 0, 0.22) * (1 - leave * leave));

    for (const ctx of [back, front]) ctx.clearRect(0, 0, w, h);
    frame.t = t;
    frame.ctx = back;
    style.back(frame);
    frame.ctx = front;
    style.front(frame);

    const { opacity, open } = style.reveal(t);
    art.style.opacity = String(opacity);
    art.style.clipPath = `inset(0 ${(1 - open) * 50}%)`;
    const zoom = mix(1.16, 1, easeOut(span(t, FLIP, FLIP + 1.3)));
    // Leaving: the new form flies back into its slot on the board
    const k = calm || !slot ? 0 : leave * leave;
    const dx = slot ? (slot.x + slot.width / 2 - w / 2) * k : 0;
    const dy = slot ? (slot.y + slot.height / 2 - h * ART_Y) * k : 0;
    art.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(${zoom * mix(1, 0.14, k)})`;

    let sx = 0;
    let sy = 0;
    if (!calm) {
      for (const hit of style.hits) {
        const age = t - hit.at;
        if (age < 0 || age > 0.6) continue;
        const power = hit.shake * Math.exp(-age * 8);
        sx += Math.sin(age * 70) * power;
        sy += Math.cos(age * 83) * power;
      }
    }
    world.style.transform = `translate(${sx}px, ${sy}px) scale(1.03)`;
    flash.style.opacity = String(calm || t < FLIP ? 0 : 0.8 * Math.exp(-(t - FLIP) * 7));
    const say = easeOut(span(t, FLIP + 0.3, FLIP + 0.75));
    text.style.opacity = String(say * (1 - leave));
    text.style.transform = `translateY(${(1 - say) * 36}px)`;
  };

  root.addEventListener('click', (e) => {
    e.stopPropagation();
    skipExcardScene();
  });
  document.body.appendChild(root);
  draw(start);

  const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, Math.max(0, ms)));
  // The main sound builds up for 0.42s before its own impact
  at(FLIP * 1000 * scale - 420, () => playSfx('excard'));
  if (!calm) style.hits.forEach((hit) => at(hit.at * 1000 * scale, () => playSfx(hit.sfx, { volume: 0.5 })));
  at(END * 1000 * scale, () => finish(true));
}
