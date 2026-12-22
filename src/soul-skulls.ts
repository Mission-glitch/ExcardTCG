// Soul on its way to the pool: one skull of mint-green fire for every Soul gained. They burst out of the card,
// fan apart and are drawn into the pool one after another. Flat painted colours, like the hit bursts.
import { easeOut, glow, span, TAU } from './excard-paint';

const DARK = '#04231d';
const DEEP = '#0c6a55';
const MINT = '#3fe3ad';
const PALE = '#a6ffdf';
const CORE = '#f1fff9';

/** Milliseconds, before pacing. */
export const SKULL_FLIGHT_MS = 720;
const MAX_SKULLS = 14;

interface Point {
  x: number;
  y: number;
}

/** Time between two skulls; many of them follow each other more closely. */
export const skullGapMs = (count: number): number => (count > 1 ? Math.min(95, 520 / (count - 1)) : 0);

/** From the first skull leaving to the last one arriving. */
export const skullsMs = (count: number): number => SKULL_FLIGHT_MS + skullGapMs(count) * (Math.min(count, MAX_SKULLS) - 1);

const rand = (from: number, to: number): number => from + Math.random() * (to - from);

interface Skull {
  a: Point;
  b: Point;
  c: Point;
  start: number;
  size: number;
  phase: number;
}

const at = (s: Skull, end: Point, k: number): Point => {
  const m = 1 - k;
  const w0 = m * m * m;
  const w1 = 3 * m * m * k;
  const w2 = 3 * m * k * k;
  const w3 = k * k * k;
  return { x: w0 * s.a.x + w1 * s.b.x + w2 * s.c.x + w3 * end.x, y: w0 * s.a.y + w1 * s.b.y + w2 * s.c.y + w3 * end.y };
};

/** Bursts out, floats for a moment, then is pulled in faster and faster. */
const travel = (k: number): number => 0.36 * easeOut(Math.min(1, k / 0.45)) + 0.64 * Math.pow(span(k, 0.2, 1), 2.3);

/** A ghostly skull looking along +x; 1 = its radius. It has no back: the skull thins out into the fire behind it. */
function paintSkull(ctx: CanvasRenderingContext2D, bite: number): void {
  const drop = 0.12 + bite * 0.34; // how far the jaw hangs
  const shape = (tail: number): void => {
    ctx.beginPath();
    ctx.moveTo(-tail, 0.1);
    ctx.bezierCurveTo(-tail * 0.55, -0.45, -0.75, -0.98, 0.1, -0.98);
    ctx.bezierCurveTo(0.62, -0.98, 0.98, -0.72, 0.98, -0.36);
    ctx.quadraticCurveTo(0.94, -0.16, 1.08, 0.02); // brow, then the bridge of the nose
    ctx.quadraticCurveTo(1.22, 0.2, 1.14, 0.42);
    // Upper teeth
    ctx.quadraticCurveTo(1.06, 0.56, 1.02, 0.66);
    ctx.lineTo(0.92, 0.48);
    ctx.lineTo(0.78, 0.6);
    ctx.lineTo(0.68, 0.44);
    ctx.lineTo(0.54, 0.54);
    // Deep into the open mouth and out along the jaw
    ctx.quadraticCurveTo(0.34, 0.36, 0.14, 0.52);
    ctx.quadraticCurveTo(0.2, 0.62 + drop, 0.5, 0.66 + drop);
    ctx.lineTo(0.6, 0.52 + drop);
    ctx.lineTo(0.72, 0.68 + drop);
    ctx.lineTo(0.9, 0.5 + drop);
    ctx.quadraticCurveTo(1.0, 0.86 + drop, 0.66, 0.98 + drop);
    ctx.quadraticCurveTo(0.1, 1.05 + drop, -0.28, 0.72);
    ctx.bezierCurveTo(-0.8, 0.5, -tail * 0.6, 0.62, -tail, 0.1);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(-0.14, 0.03);
  ctx.scale(1.13, 1.13);
  shape(2.5);
  ctx.fillStyle = DEEP;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = DARK; // inside the mouth
  ctx.beginPath();
  ctx.ellipse(0.62, 0.55 + drop * 0.5, 0.42, 0.24 + drop * 0.4, 0, 0, TAU);
  ctx.fill();
  shape(2.2);
  ctx.fillStyle = MINT;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = PALE; // light on the face, running back in strands
  ctx.beginPath();
  ctx.moveTo(1.3, -1.1);
  ctx.quadraticCurveTo(-0.3, -1.25, -1.7, -0.12);
  ctx.quadraticCurveTo(-0.6, -0.62, -0.12, -0.42);
  ctx.quadraticCurveTo(-0.9, -0.1, -1.3, 0.24);
  ctx.quadraticCurveTo(-0.3, 0.02, 0.06, 0.3);
  ctx.quadraticCurveTo(0.5, 0.42, 1.3, 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CORE;
  ctx.beginPath();
  ctx.moveTo(1.1, -0.42);
  ctx.quadraticCurveTo(0.5, -0.72, -0.5, -0.66);
  ctx.quadraticCurveTo(0.2, -1.15, 1.1, -0.9);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); // cheekbone
  ctx.moveTo(1.14, 0.26);
  ctx.quadraticCurveTo(0.6, 0.42, 0.1, 0.24);
  ctx.quadraticCurveTo(0.6, 0.26, 1.1, 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = DARK;
  ctx.beginPath(); // hollow eye, slanting down to the nose
  ctx.moveTo(0.12, -0.42);
  ctx.bezierCurveTo(0.36, -0.56, 0.64, -0.34, 0.72, -0.06);
  ctx.bezierCurveTo(0.66, 0.16, 0.38, 0.2, 0.22, 0.06);
  ctx.bezierCurveTo(0.06, -0.06, 0.02, -0.3, 0.12, -0.42);
  ctx.fill();
  ctx.beginPath(); // the far one
  ctx.moveTo(0.86, -0.32);
  ctx.quadraticCurveTo(1.0, -0.22, 0.96, -0.04);
  ctx.quadraticCurveTo(0.84, -0.06, 0.86, -0.32);
  ctx.fill();
  ctx.beginPath(); // nose
  ctx.moveTo(0.98, 0.08);
  ctx.lineTo(1.1, 0.26);
  ctx.lineTo(0.94, 0.26);
  ctx.closePath();
  ctx.fill();
}

/** `ms` in the returned function is unpaced time, as in the constants above. The skulls stay inside `width`. */
export function makeSkulls(from: Point[], to: Point, count: number, unit: number, width: number): (ctx: CanvasRenderingContext2D, ms: number) => void {
  const n = Math.min(count, MAX_SKULLS);
  const gap = skullGapMs(count);
  const inside = (x: number): number => Math.max(unit * 1.6, Math.min(width - unit * 1.6, x));
  const skulls: Skull[] = Array.from({ length: n }, (_, i) => {
    const a = from[i % from.length];
    const dx = to.x - a.x;
    const dy = to.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Fanned out on both sides of the straight line, alternating
    const lane = n === 1 ? 0.25 : ((i % 2 ? 1 : -1) * (Math.floor(i / 2) + 0.6)) / (n / 2);
    const side = lane * Math.min(dist * 0.42, unit * 8) + rand(-0.6, 0.6) * unit;
    const nx = -dy / dist;
    const ny = dx / dist;
    return {
      a,
      b: { x: inside(a.x + dx * 0.22 + nx * side * 1.5), y: a.y + dy * 0.22 + ny * side * 1.5 - unit * 1.5 },
      c: { x: inside(a.x + dx * 0.68 + nx * side * 0.9), y: a.y + dy * 0.68 + ny * side * 0.9 },
      start: i * gap,
      size: unit * rand(0.88, 1.12),
      phase: rand(0, TAU),
    };
  });

  const steps = 14;
  /** Fire streaming behind a skull, along the way it came. */
  const ribbon = (ctx: CanvasRenderingContext2D, s: Skull, k: number, long: number, wide: number, shift: number, wave: number, color: string): void => {
    long = Math.min(long, k * 0.96); // never past the card it came from
    const left: number[] = [];
    const right: number[] = [];
    let back = at(s, to, travel(k));
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const p = at(s, to, travel(Math.max(0, k - f * long)));
      const ahead = i === 0 ? at(s, to, travel(Math.min(1, k + 0.02))) : back;
      const dx = ahead.x - p.x;
      const dy = ahead.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const sway = (shift + Math.sin(s.phase + f * 7 - k * 22 + shift * 3) * wave * f) * s.size * (0.4 + f);
      const x = p.x - (dy / d) * sway;
      const y = p.y + (dx / d) * sway;
      const h = wide * s.size * Math.pow(1 - f, 0.85) * (1 + 0.22 * Math.sin(f * 11 - k * 30 + s.phase));
      left.push(x - (dy / d) * h, y + (dx / d) * h);
      right.push(x + (dy / d) * h, y - (dx / d) * h);
      back = p;
    }
    ctx.beginPath();
    for (let i = 0; i < left.length; i += 2) ctx.lineTo(left[i], left[i + 1]);
    for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  return (ctx, ms) => {
    // Where they come from: a breath of fire
    const open = span(ms, 0, 340);
    if (open < 1) for (const p of from) glow(ctx, MINT, p.x, p.y, unit * (2 + 3 * easeOut(open)), unit * (2 + 3 * easeOut(open)), 0.9 * (1 - open));

    for (const s of skulls) {
      const k = (ms - s.start) / SKULL_FLIGHT_MS;
      if (k <= 0) continue;
      if (k >= 1) {
        // Swallowed by the pool: a ring of light and a few flying drops
        const e = (ms - s.start - SKULL_FLIGHT_MS) / 260;
        if (e < 1) {
          glow(ctx, PALE, to.x, to.y, unit * (1.2 + 2.2 * e), unit * (1.2 + 2.2 * e), 0.8 * (1 - e));
          ctx.fillStyle = PALE;
          for (let i = 0; i < 5; i++) {
            const a = s.phase + (i / 5) * TAU;
            const r = unit * (0.9 + 2.1 * easeOut(e));
            const w = unit * 0.16 * (1 - e);
            ctx.save();
            ctx.translate(to.x + Math.cos(a) * r, to.y + Math.sin(a) * r);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(-w * 5, 0);
            ctx.quadraticCurveTo(w, -w, w * 2.5, 0);
            ctx.quadraticCurveTo(w, w, -w * 5, 0);
            ctx.fill();
            ctx.restore();
          }
        }
        continue;
      }
      const p = at(s, to, travel(k));
      const q = at(s, to, travel(Math.min(1, k + 0.025)));
      const angle = Math.atan2(q.y - p.y, q.x - p.x);
      const grow = easeOut(span(k, 0, 0.18)) * (1 - 0.55 * span(k, 0.86, 1));
      glow(ctx, MINT, p.x, p.y, s.size * 2.5 * grow, s.size * 2.5 * grow, 0.6);
      ribbon(ctx, s, k, 0.36, 0.4 * grow, 0.62, 1, DARK);
      ribbon(ctx, s, k, 0.34, 0.4 * grow, -0.62, 1, DARK);
      ribbon(ctx, s, k, 0.33, 0.78 * grow, 0, 0.6, DEEP);
      ribbon(ctx, s, k, 0.27, 0.3 * grow, 0.4, 0.7, MINT);
      ribbon(ctx, s, k, 0.24, 0.32 * grow, -0.36, 0.7, MINT);
      ribbon(ctx, s, k, 0.17, 0.24 * grow, 0.02, 0.4, PALE);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      // Never upside down
      ctx.scale(s.size * grow, s.size * grow * (Math.cos(angle) < 0 ? -1 : 1));
      paintSkull(ctx, 0.5 + 0.5 * Math.sin(k * 17 + s.phase));
      ctx.restore();
    }
  };
}
