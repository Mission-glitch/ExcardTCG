// Shared canvas helpers for the Excard transformation scene and the Excard aura.
export type ExcardStyle = 'illusion' | 'dawn' | 'abyss';

export interface ExcardTheme {
  style: ExcardStyle;
  deep: string;
  main: string;
  core: string;
}

const DEFAULT_THEME: ExcardTheme = { style: 'illusion', deep: '#1c0838', main: '#c45cff', core: '#f6dcff' };

/** Add a line here when a new Leader is made. Unknown Leaders use the illusion look. */
const THEMES: Record<string, ExcardTheme> = {
  'leader-illusia': DEFAULT_THEME,
  'leader-krov': { style: 'dawn', deep: '#33180a', main: '#ffb02e', core: '#fff3c4' },
  'leader-vera': { style: 'abyss', deep: '#170206', main: '#ff2a3c', core: '#ffc2b8' },
};

export const excardTheme = (leaderId: string): ExcardTheme => THEMES[leaderId] ?? DEFAULT_THEME;

export const TAU = Math.PI * 2;
export const span = (t: number, from: number, to: number): number =>
  Math.max(0, Math.min(1, (t - from) / (to - from)));
export const easeOut = (k: number): number => 1 - Math.pow(1 - k, 3);
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export const prefersCalm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const glowCache = new Map<string, HTMLCanvasElement>();

/** Soft light blob. A cached sprite is far cheaper than shadowBlur. */
export function glow(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number
): void {
  if (alpha <= 0.004) return;
  let sprite = glowCache.get(color);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const c = sprite.getContext('2d')!;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(0.35, `${color}88`);
    g.addColorStop(1, `${color}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    glowCache.set(color, sprite);
  }
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
}

/** Almond eye with a slit pupil. open 0 = shut, 1 = wide. */
export function drawEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  open: number,
  look: number,
  theme: ExcardTheme
): void {
  if (open <= 0.02) return;
  const lid = size * 0.62 * open;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.quadraticCurveTo(0, -lid * 1.7, size, 0);
  ctx.quadraticCurveTo(0, lid * 1.7, -size, 0);
  ctx.closePath();
  ctx.fillStyle = '#0c0318';
  ctx.fill();
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.strokeStyle = theme.main;
  ctx.stroke();
  ctx.clip();
  const r = size * 0.56;
  const iris = ctx.createRadialGradient(look * size, 0, r * 0.1, look * size, 0, r);
  iris.addColorStop(0, theme.core);
  iris.addColorStop(0.35, theme.main);
  iris.addColorStop(0.85, '#4a129c');
  iris.addColorStop(1, '#160530');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(look * size, 0, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#07010f';
  ctx.beginPath();
  ctx.ellipse(look * size, 0, r * 0.13, r * 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Tapered, waving tentacle that starts at (x, y) and grows towards angle. */
export function drawTentacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  wave: number,
  curl: number,
  fill: string,
  edge: string
): void {
  if (length < 2) return;
  const steps = 18;
  const left: number[] = [];
  const right: number[] = [];
  let px = x;
  let py = y;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const a = angle + Math.sin(wave + k * 4.2) * 0.5 * k + curl * k * k;
    if (i > 0) {
      px += (Math.cos(a) * length) / steps;
      py += (Math.sin(a) * length) / steps;
    }
    const half = (width / 2) * Math.pow(1 - k, 0.8);
    left.push(px - Math.sin(a) * half, py + Math.cos(a) * half);
    right.push(px + Math.sin(a) * half, py - Math.cos(a) * half);
  }
  ctx.beginPath();
  ctx.moveTo(left[0], left[1]);
  for (let i = 2; i < left.length; i += 2) ctx.lineTo(left[i], left[i + 1]);
  for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1, width * 0.05);
  ctx.stroke();
  // Glowing spots down the middle, like the eyes on Veramata's limbs
  ctx.fillStyle = edge;
  for (let i = 3; i < steps - 3; i += 3) {
    const r = width * 0.09 * (1 - i / steps);
    ctx.beginPath();
    ctx.arc((left[i * 2] + right[i * 2]) / 2, (left[i * 2 + 1] + right[i * 2 + 1]) / 2, r, 0, TAU);
    ctx.fill();
  }
}

/** Jagged bolt. The same seed always gives the same shape. */
export function drawBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  width: number,
  theme: ExcardTheme
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < 10; i++) {
    const k = i / 10;
    const off = Math.sin(seed * 12.9 + i * 78.2) * len * 0.07;
    ctx.lineTo(mix(x1, x2, k) - ((y2 - y1) / len) * off, mix(y1, y2, k) + ((x2 - x1) / len) * off);
  }
  ctx.lineTo(x2, y2);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `${theme.main}66`;
  ctx.lineWidth = width * 4;
  ctx.stroke();
  ctx.strokeStyle = theme.core;
  ctx.lineWidth = width;
  ctx.stroke();
}
