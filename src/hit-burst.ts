// The burst of a blow landing, drawn like a hand-painted animation frame: a white-hot splash with long ragged spikes
// that opens at once, then burns out from the middle until only flying tongues and a few torn pieces are left.
// All shapes are plain canvas paths with flat colours; the soft light around them is the same picture, shrunk and stretched.
import { easeOut, span, TAU } from './excard-paint';

export interface BurstLook {
  /** Radius of the longest spike, page pixels. */
  R: number;
  /** Screen direction the light is thrown in. */
  aim: number;
  color: string;
  /** 0..1: more spikes and pieces. */
  weight: number;
  /** Light splashes back off a shield, with its rim lit up. */
  blocked: boolean;
}

interface Tip {
  a: number;
  r: number;
  /** Radius of the notch after this tip. */
  notch: number;
  /** Sideways lean of the tip, so no spike is a straight triangle. */
  lean: number;
}

interface Piece {
  tips: Tip[] | null; // null: a thin sliver
  a: number;
  from: number;
  to: number;
  size: number;
  turn: number;
  spin: number;
  life: number;
  color: string;
}

interface Crescent {
  a: number;
  half: number;
  thick: number;
}

const rand = (from: number, to: number): number => from + Math.random() * (to - from);

/** '#rrggbb' with its hue turned (degrees) and its lightness set. */
function shade(hex: string, turn: number, light: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const hue = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return `hsl(${Math.round(hue * 60 + turn + 360) % 360} ${d === 0 ? 0 : 95}% ${light}%)`;
}

/** Degrees that take a hue the short way towards yellow (hot) or away from it (cool), as fire does. */
function heatTurn(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (r >= g && g >= b) return 16; // red to orange
  if (b > g && b >= r) return r > g ? 24 : -22; // violet to pink, blue to cyan
  return g > r ? -24 : 14;
}

/** A few long spikes, short ones between them, and barbs beside the long ones. */
function makeTips(aim: number, weight: number, blocked: boolean): Tip[] {
  const at: [number, number][] = [
    [aim + rand(-0.12, 0.12), 1],
    [aim + rand(1.15, 1.6), rand(0.5, 0.72)],
    [aim - rand(1.15, 1.6), rand(0.5, 0.72)],
  ];
  if (!blocked) at.push([aim + Math.PI + rand(-0.45, 0.45), rand(0.6, 0.8)]);
  const long = at.length;
  for (let i = 0; i < long; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    at.push([at[i][0] + side * rand(0.2, 0.32), at[i][1] * rand(0.48, 0.66)]);
  }
  const short = Math.round(3 + weight * 2);
  for (let i = 0; i < short; i++) at.push([aim + ((i + rand(0.2, 0.8)) / short) * TAU, rand(0.36, 0.52)]);
  const tips = at
    .map(([a, r]) => ({ a: ((a % TAU) + TAU) % TAU, r, notch: rand(0.15, 0.23), lean: rand(-0.07, 0.07) }))
    .sort((p, q) => p.a - q.a);
  // Two spikes almost on top of each other would look like a mistake
  return tips.filter((t, i) => i === 0 || t.a - tips[i - 1].a > 0.19);
}

/** A torn scrap with three or four hooked corners. */
function makeScrap(): Tip[] {
  const n = Math.random() < 0.6 ? 3 : 4;
  return Array.from({ length: n }, (_, i) => ({
    a: ((i + rand(-0.2, 0.2)) / n) * TAU,
    r: i === 0 ? 1 : rand(0.4, 0.85),
    notch: rand(0.12, 0.2),
    lean: rand(-0.25, 0.25),
  }));
}

/** One closed outline through the tips; its sides curve inwards. `long` stretches the tips, `wide` their roots. */
function outline(ctx: CanvasRenderingContext2D, tips: Tip[], long: number, wide: number): void {
  const n = tips.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const t = tips[i];
    const next = tips[(i + 1) % n];
    const gap = (((next.a - t.a) % TAU) + TAU) % TAU || TAU;
    const before = tips[(i + n - 1) % n];
    const gapIn = (((t.a - before.a) % TAU) + TAU) % TAU || TAU;
    const r = t.r * long;
    const inA = t.a - gapIn / 2;
    const inR = before.notch * wide;
    if (i === 0) ctx.moveTo(Math.cos(inA) * inR, Math.sin(inA) * inR);
    // A side bends at two fifths of the spike, a little beside its middle line
    const cos = Math.cos(t.a);
    const sin = Math.sin(t.a);
    const bend = r * 0.4;
    const side = r * 0.1 * wide;
    ctx.quadraticCurveTo(cos * bend + sin * Math.min(side, bend * gapIn * 0.4), sin * bend - cos * Math.min(side, bend * gapIn * 0.4), Math.cos(t.a + t.lean) * r, Math.sin(t.a + t.lean) * r);
    const outA = t.a + gap / 2;
    const outR = t.notch * wide;
    ctx.quadraticCurveTo(cos * bend - sin * Math.min(side, bend * gap * 0.4), sin * bend + cos * Math.min(side, bend * gap * 0.4), Math.cos(outA) * outR, Math.sin(outA) * outR);
  }
  ctx.closePath();
}

/** Part of a ring, thick in the middle and running out to nothing. */
function crescent(ctx: CanvasRenderingContext2D, r: number, c: Crescent, thick: number): void {
  const steps = 14;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = c.a - c.half + (i / steps) * c.half * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let i = steps; i >= 0; i--) {
    const a = c.a - c.half + (i / steps) * c.half * 2;
    const inner = r - thick * Math.sin((i / steps) * Math.PI);
    ctx.lineTo(Math.cos(a) * inner, Math.sin(a) * inner);
  }
  ctx.closePath();
  ctx.fill();
}

// Every burst is painted here first and copied within the same frame, so one set serves them all
let sheet: CanvasRenderingContext2D | null = null;
let half: CanvasRenderingContext2D | null = null;
let haze: CanvasRenderingContext2D | null = null;
const SHEET = 900;
const HALF = 225;
const HAZE = 56;

function newCanvas(size: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d')!;
}

/** Shapes are chosen once; the returned function paints them at (x, y) for k = 0..1. */
export function makeBurst(look: BurstLook): (ctx: CanvasRenderingContext2D, x: number, y: number, k: number) => void {
  const { R, aim, weight, blocked } = look;
  const turn = heatTurn(look.color);
  const deep = shade(look.color, -turn * 0.6, turn < 0 || turn > 20 ? 58 : 50); // blue and violet look darker than fire
  const main = shade(look.color, 0, 63);
  const hot = shade(look.color, turn, 78);
  const cream = blocked ? '#eaf6ff' : '#fff0c4';
  const tips = makeTips(aim, weight, blocked);
  const hole = makeTips(aim + 0.5, 0.6, false).map((t) => ({ ...t, r: 0.55 + t.r * 0.6, notch: 0.42 }));

  const rings: Crescent[] = blocked
    ? [{ a: aim, half: 1.15, thick: 0.13 }]
    : [
        { a: aim + rand(0.5, 1), half: rand(0.7, 1), thick: 0.05 },
        { a: aim + rand(2.6, 3.4), half: rand(0.5, 0.8), thick: 0.035 },
      ];

  const pieces: Piece[] = [];
  const thrown = (spread: number): number => aim + (rand(-1, 1) + rand(-1, 1)) * spread;
  const scraps = Math.round(4 + weight * 4);
  for (let i = 0; i < scraps; i++) {
    pieces.push({
      tips: makeScrap(),
      a: aim + ((i + rand(0.1, 0.9)) / scraps) * TAU,
      from: rand(0.35, 0.5),
      to: rand(0.75, 1.15),
      size: rand(0.1, 0.2),
      turn: rand(0, TAU),
      spin: rand(-1.6, 1.6),
      life: rand(0.5, 0.85),
      color: i % 3 === 0 ? cream : i % 3 === 1 ? main : hot,
    });
  }
  const slivers = Math.round(5 + weight * 7);
  for (let i = 0; i < slivers; i++) {
    pieces.push({
      tips: null,
      a: i % 4 === 0 ? rand(0, TAU) : thrown(0.8),
      from: rand(0.3, 0.6),
      to: rand(0.95, 1.4),
      size: rand(0.08, 0.19),
      turn: 0,
      spin: 0,
      life: rand(0.4, 0.75),
      color: i % 2 ? cream : hot,
    });
  }

  const box = R * 3; // everything stays inside this square
  const zoom = SHEET / box;

  return (ctx, x, y, k) => {
    sheet ??= newCanvas(SHEET);
    half ??= newCanvas(HALF);
    haze ??= newCanvas(HAZE);
    const s = sheet;
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.globalCompositeOperation = 'source-over';
    s.globalAlpha = 1;
    s.clearRect(0, 0, SHEET, SHEET);
    s.setTransform(zoom * R, 0, 0, zoom * R * 0.92, SHEET / 2, SHEET / 2); // from here on 1 = R

    // The rim behind the splash
    const wave = easeOut(span(k, 0.02, 0.5));
    const rim = 1 - span(k, 0.12, 0.62);
    if (rim > 0) {
      s.fillStyle = blocked ? hot : deep;
      for (const c of rings) crescent(s, blocked ? 0.5 + wave * 0.16 : 0.42 + wave * 0.4, c, c.thick * rim);
    }

    // Splash: opens within a few frames, keeps creeping outwards, cools from white to the card's colour
    const open = 1 - Math.pow(1 - span(k, 0, 0.13), 3);
    const long = 0.35 + 0.65 * open + 0.16 * span(k, 0.13, 0.7);
    const wide = (0.8 + 0.3 * open) * (1 + 0.15 * span(k, 0.13, 0.4));
    const cool = span(k, 0.05, 0.42);
    const gone = span(k, 0.18, 0.8);
    const thin = wide * (1 - gone * 0.75); // spikes thin out to slivers as they burn
    if (gone < 1) {
      s.fillStyle = deep;
      outline(s, tips, long, thin * 1.22);
      s.fill();
      s.fillStyle = main;
      outline(s, tips, long * 0.9, thin * 1.02);
      s.fill();
      s.fillStyle = hot;
      outline(s, tips, long * (0.84 - cool * 0.22), thin * (0.92 - cool * 0.12));
      s.fill();
      s.fillStyle = '#ffffff';
      outline(s, tips, long * (0.74 - cool * 0.4), thin * (0.84 - cool * 0.3));
      s.fill();
      if (gone > 0) {
        // Eaten away from the middle, faster and faster
        const h = 1.35 * Math.pow(gone, 0.85);
        s.globalCompositeOperation = 'destination-out';
        outline(s, hole, h, h);
        s.fill();
        s.globalCompositeOperation = 'source-over';
      }
    }

    for (const p of pieces) {
      const life = span(k, 0.03, 0.03 + p.life);
      if (life <= 0 || life >= 1) continue;
      const far = p.from + (p.to - p.from) * easeOut(life);
      // Pieces shrink away instead of turning transparent: flat colour stays flat
      const size = p.size * Math.min(1, life * 8) * (1 - life * life);
      s.save();
      s.rotate(p.a);
      s.translate(far, 0);
      s.fillStyle = p.color;
      if (p.tips) {
        s.rotate(p.turn + p.spin * life);
        outline(s, p.tips, size, size);
      } else {
        const w = size * 0.2;
        s.beginPath();
        s.moveTo(-size, 0);
        s.quadraticCurveTo(size * 0.3, -w, size, 0);
        s.quadraticCurveTo(size * 0.3, w, -size, 0);
      }
      s.fill();
      s.restore();
    }

    // Light around the shapes: shrunk in two steps, or thin lines would turn into dots
    half.clearRect(0, 0, HALF, HALF);
    half.drawImage(s.canvas, 0, 0, HALF, HALF);
    haze.clearRect(0, 0, HAZE, HAZE);
    haze.drawImage(half.canvas, 0, 0, HAZE, HAZE);
    const left = x - box / 2;
    const top = y - box / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    ctx.drawImage(haze.canvas, left, top, box, box);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(s.canvas, left, top, box, box);
  };
}
