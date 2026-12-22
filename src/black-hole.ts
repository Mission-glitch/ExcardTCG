// A black hole opens over the deck for a moment and swallows the cards that are exiled from it.
import { easeOut, glow, span, TAU } from './excard-paint';

const VOID = '#07010e';
const DEEP = '#4a0fa6';
const VIOLET = '#9a2bff';
const PINK = '#e07bff';
const PALE = '#ffd9ff';

/** Milliseconds, before pacing. */
export const HOLE_MS = 1050;
const MAX_CARDS = 7;

const rand = (from: number, to: number): number => from + Math.random() * (to - from);

/** `k` in the returned function runs from 0 to 1. */
export function makeBlackHole(R: number, count: number): (ctx: CanvasRenderingContext2D, x: number, y: number, k: number) => void {
  const seed = rand(0, TAU);
  const arms = Array.from({ length: 4 }, (_, i) => ({ a: seed + (i / 4) * TAU + rand(-0.18, 0.18), far: rand(2.6, 3.5), wide: rand(0.5, 0.72) }));
  const strokes = Array.from({ length: 24 }, (_, i) => ({ a: rand(0, TAU), r: rand(1.35, 2.5), half: rand(0.12, 0.42), thick: rand(0.06, 0.2), late: rand(0, 0.45), color: i % 3 ? PALE : PINK }));
  const cards = Array.from({ length: Math.min(count, MAX_CARDS) }, (_, i) => ({ a: seed + rand(-0.4, 0.4) + (i / Math.min(count, MAX_CARDS)) * TAU, late: 0.12 + (i / Math.min(count, MAX_CARDS)) * 0.26, turn: rand(-1, 1) }));

  /** A ring whose outer edge is torn like brushwork. */
  const ragged = (ctx: CanvasRenderingContext2D, r: number, rough: number, spin: number, color: string): void => {
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU;
      const w = Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 7 - seed * 2) * 0.32 + Math.abs(Math.sin(a * 11 + seed * 3)) * 0.4;
      const q = r * (1 + rough * w);
      ctx.lineTo(Math.cos(a + spin) * q, Math.sin(a + spin) * q);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  return (ctx, x, y, k) => {
    // Tears open with a small overshoot, then snaps shut
    const born = span(k, 0, 0.2);
    const open = easeOut(born) * (1 + 0.22 * Math.sin(born * Math.PI)) * (1 - Math.pow(span(k, 0.76, 1), 2));
    const spin = k * 5;
    glow(ctx, VIOLET, x, y, R * 3.6, R * 3.6, 0.7 * Math.min(1, open));
    if (open > 0.01) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(R * open, R * open * 0.94);

      // Light bent into four long curved arms
      for (const [color, size, long] of [[DEEP, 1, 1], [VIOLET, 0.72, 0.86], [PINK, 0.36, 0.7]] as const) {
        ctx.fillStyle = color;
        for (const m of arms) {
          const a = m.a + spin * 0.22;
          const tip = 1 + (m.far - 1) * long;
          const w = m.wide * size;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - w) * 1.05, Math.sin(a - w) * 1.05);
          ctx.quadraticCurveTo(Math.cos(a - 0.02) * 1.45, Math.sin(a - 0.02) * 1.45, Math.cos(a - 0.3) * tip, Math.sin(a - 0.3) * tip);
          ctx.quadraticCurveTo(Math.cos(a + 0.1) * 1.6, Math.sin(a + 0.1) * 1.6, Math.cos(a + w) * 1.05, Math.sin(a + w) * 1.05);
          ctx.closePath();
          ctx.fill();
        }
      }
      ragged(ctx, 1.34, 0.13, -spin * 0.5, DEEP);
      ragged(ctx, 1.22, 0.1, -spin * 0.8 + 1, VIOLET);
      ragged(ctx, 1.12, 0.07, -spin * 1.1 + 2, PALE);

      // Brush strokes dragged round and inwards
      for (const s of strokes) {
        const life = span(k, s.late, s.late + 0.5);
        if (life <= 0 || life >= 1) continue;
        const r = 1.1 + (s.r - 1.1) * (1 - life * life);
        const a = s.a - spin * 0.5 - life * 1.6;
        const thick = s.thick * Math.sin(life * Math.PI);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) ctx.lineTo(Math.cos(a - s.half + (i / 5) * s.half) * r, Math.sin(a - s.half + (i / 5) * s.half) * r);
        for (let i = 10; i >= 0; i--) {
          const q = r - thick * Math.sin((i / 10) * Math.PI);
          ctx.lineTo(Math.cos(a - s.half + (i / 5) * s.half) * q, Math.sin(a - s.half + (i / 5) * s.half) * q);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = VOID;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // The exiled cards spiral in, stretched towards the hole
    for (const c of cards) {
      const life = span(k, c.late, c.late + 0.42);
      if (life <= 0 || life >= 1) continue;
      const r = R * 1.9 * (1 - Math.pow(life, 1.7));
      const a = c.a - life * 4.4;
      const size = R * 0.62 * Math.min(1, life * 7) * (1 - life * 0.85);
      ctx.save();
      ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.94);
      ctx.rotate(a + c.turn * (1 - life));
      ctx.scale(size * (1 + life * 0.9), size * (1 - life * 0.35));
      ctx.fillStyle = PINK;
      ctx.fillRect(-0.76, -0.56, 1.52, 1.12);
      ctx.fillStyle = '#1a1240';
      ctx.fillRect(-0.68, -0.48, 1.36, 0.96);
      ctx.fillStyle = VIOLET;
      ctx.beginPath();
      ctx.moveTo(-0.3, 0);
      ctx.quadraticCurveTo(0, -0.05, 0, -0.3);
      ctx.quadraticCurveTo(0, -0.05, 0.3, 0);
      ctx.quadraticCurveTo(0, 0.05, 0, 0.3);
      ctx.quadraticCurveTo(0, 0.05, -0.3, 0);
      ctx.fill();
      ctx.restore();
    }

    // The last light as it shuts
    const shut = Math.sin(Math.PI * span(k, 0.86, 1));
    if (shut > 0) {
      glow(ctx, PALE, x, y, R * 1.5 * shut, R * 1.5 * shut, shut);
      glow(ctx, PALE, x, y, R * 3 * shut, R * 0.16, shut);
    }
  };
}
