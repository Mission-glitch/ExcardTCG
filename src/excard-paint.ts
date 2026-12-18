// Shared canvas helpers for the Excard transformation scene and the Excard aura.
export type ExcardStyle = 'illusion' | 'dawn' | 'abyss' | 'dream';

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
  'leader-alice': { style: 'dream', deep: '#141c4a', main: '#6fa8ff', core: '#fff0b8' },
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

/** Playing card centred on the origin. suit 0 = heart, 1 = diamond, 2 = club, 3 = spade. */
export function drawPlayingCard(ctx: CanvasRenderingContext2D, h: number, suit: number): void {
  const w = h * 0.7;
  ctx.fillStyle = '#fffaf5';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.1);
  ctx.fill();
  ctx.strokeStyle = '#d9a4c2';
  ctx.lineWidth = Math.max(0.6, h * 0.025);
  ctx.stroke();
  const r = h * 0.2;
  ctx.fillStyle = suit < 2 ? '#e11d5c' : '#33235c';
  ctx.beginPath();
  if (suit === 1) {
    ctx.moveTo(0, -r * 1.2);
    ctx.lineTo(r * 0.85, 0);
    ctx.lineTo(0, r * 1.2);
    ctx.lineTo(-r * 0.85, 0);
  } else if (suit === 2) {
    for (const [x, y] of [[0, -r * 0.5], [-r * 0.55, r * 0.25], [r * 0.55, r * 0.25]]) {
      ctx.moveTo(x + r * 0.5, y);
      ctx.arc(x, y, r * 0.5, 0, TAU);
    }
    ctx.rect(-r * 0.12, 0, r * 0.24, r * 1.1);
  } else {
    // A spade is an upside-down heart with a stem
    const d = suit === 3 ? -1 : 1;
    ctx.moveTo(0, r * d);
    ctx.bezierCurveTo(-r * 1.7, -r * 0.1 * d, -r * 0.8, -r * 1.3 * d, 0, -r * 0.45 * d);
    ctx.bezierCurveTo(r * 0.8, -r * 1.3 * d, r * 1.7, -r * 0.1 * d, 0, r * d);
    if (suit === 3) ctx.rect(-r * 0.12, 0, r * 0.24, r * 1.1);
  }
  ctx.fill();
}

/** Butterfly centred on the origin. flap goes from 0 (wings shut) to 1 (wide open). */
export function drawButterfly(ctx: CanvasRenderingContext2D, size: number, flap: number, theme: ExcardTheme): void {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * (0.2 + 0.8 * flap), 1);
    ctx.fillStyle = theme.main;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * 0.3, -size * 1.1, size * 1.3, -size, size, -size * 0.1);
    ctx.bezierCurveTo(size * 1.1, size * 0.7, size * 0.3, size * 0.8, 0, 0);
    ctx.fill();
    ctx.fillStyle = theme.core;
    ctx.beginPath();
    ctx.ellipse(size * 0.62, -size * 0.36, size * 0.2, size * 0.26, 0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#3b1d52';
  ctx.fillRect(-size * 0.06, -size * 0.45, size * 0.12, size * 0.9);
}

/** Pocket-watch face centred on the origin. Angles are in turns. */
export function drawClock(ctx: CanvasRenderingContext2D, r: number, hour: number, minute: number, theme: ExcardTheme): void {
  ctx.strokeStyle = theme.core;
  ctx.lineWidth = r * 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = r * 0.012;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const big = i % 5 === 0;
    ctx.lineWidth = r * (big ? 0.03 : 0.008);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * (big ? 0.74 : 0.84), Math.sin(a) * r * (big ? 0.74 : 0.84));
    ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
    ctx.stroke();
  }
  ctx.fillStyle = theme.core;
  for (const [turn, len, wide] of [
    [hour, 0.48, 0.05],
    [minute, 0.76, 0.034],
  ]) {
    ctx.save();
    ctx.rotate(turn * TAU);
    ctx.beginPath();
    ctx.moveTo(0, -r * len);
    ctx.lineTo(r * wide, -r * len * 0.62);
    ctx.lineTo(r * 0.014, r * 0.08);
    ctx.lineTo(-r * 0.014, r * 0.08);
    ctx.lineTo(-r * wide, -r * len * 0.62);
    ctx.fill();
    ctx.restore();
  }
}

/** Crescent moon centred on the origin, lit from the left. */
export function drawCrescent(ctx: CanvasRenderingContext2D, r: number, theme: ExcardTheme): void {
  const gold = ctx.createLinearGradient(-r, -r, r * 0.5, r);
  gold.addColorStop(0, '#fffbe6');
  gold.addColorStop(0.45, theme.core);
  gold.addColorStop(1, '#f2b84b');
  ctx.fillStyle = gold;
  ctx.beginPath();
  // Outer edge, then a smaller circle set to the right cuts the hollow; both pass the same tips
  const tip = Math.acos(0.6);
  ctx.arc(0, 0, r, -tip, tip, true);
  const cut = Math.atan2(0.8, 0.18);
  ctx.arc(r * 0.42, 0, r * 0.82, cut, -cut);
  ctx.fill();
}

/** Four-pointed twinkle centred on the origin. */
export function drawTwinkle(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
}

// Puffs of one cloud: x, y, radius on a 200 x 100 sheet
const CLOUD_PUFFS = [
  [34, 68, 22],
  [64, 50, 28],
  [102, 40, 34],
  [140, 54, 27],
  [168, 70, 20],
  [100, 70, 24],
];
const clouds = new Map<string, HTMLCanvasElement>();

/** Fluffy cloud centred on (x, y), drawn from a cached picture. */
export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, shade: string): void {
  let sprite = clouds.get(shade);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = 400;
    sprite.height = 200;
    const c = sprite.getContext('2d')!;
    c.scale(2, 2);
    c.fillStyle = '#fff';
    c.beginPath();
    for (const [px, py, r] of CLOUD_PUFFS) {
      c.moveTo(px + r, py);
      c.arc(px, py, r, 0, TAU);
    }
    c.roundRect(20, 64, 162, 27, 13);
    c.fill();
    // Moonlit top, coloured underside
    c.globalCompositeOperation = 'source-atop';
    const tone = c.createLinearGradient(0, 8, 0, 94);
    tone.addColorStop(0, '#fffdf2');
    tone.addColorStop(0.45, '#eaf1ff');
    tone.addColorStop(1, shade);
    c.fillStyle = tone;
    c.fillRect(0, 0, 200, 100);
    c.strokeStyle = '#ffffff99';
    c.lineWidth = 2.5;
    for (const [px, py, r] of CLOUD_PUFFS.slice(1, 4)) {
      c.beginPath();
      c.arc(px, py + 4, r * 0.72, Math.PI * 1.05, Math.PI * 1.6);
      c.stroke();
    }
    clouds.set(shade, sprite);
  }
  ctx.drawImage(sprite, x - width / 2, y - width / 4, width, width / 2);
}
