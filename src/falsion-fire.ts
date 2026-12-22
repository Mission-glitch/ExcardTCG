// Falsion (5 or more damage): a whirling ring of fire when it starts, then painted flames streaming over that player's half of the table.
// Like the Excard aura, each canvas is kept between renders and moved into the fresh element.
import { drawFire, prepareFire } from './fire-shader';
import { easeOut, glow, prefersCalm, span, TAU } from './excard-paint';
import type { PlayerId } from '../shared/types';

const PAD = 14; // how far the fire reaches outside the half
const SPREAD_MS = 1100; // time for the flames to run from the Leader to the edges
const MAX_HOLD_MS = 12000; // light the fire anyway if its blast was dropped (undo, leaving the game)

interface Fire {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Eases towards target, so healing puts the fire out softly. */
  level: number;
  target: number;
  litAt: number;
  seed: number;
}

const fires = new Map<PlayerId, Fire>();
const held = new Map<PlayerId, number>();
let raf = 0;
let last = 0;

// Slow devices get coarser flames instead of a stuttering game
const FRAME_MS = 28; // the mat burns at about 30 pictures a second, leaving room for the rest of the game
const SCALES = [0.6, 0.42, 0.3];
let coarse = 0;
let lastTick = 0;
let gapSum = 0;
let gapCount = 0;

function watchSpeed(now: number): void {
  const gap = now - lastTick;
  lastTick = now;
  if (gap <= 0 || gap > 250) return; // just started, or the page was hidden
  gapSum += gap;
  if (++gapCount < 60) return;
  if (gapSum / gapCount > 24 && coarse < SCALES.length - 1) coarse++;
  gapSum = 0;
  gapCount = 0;
}

/** Repeatable 0..1 value for particle i. */
const rnd = (i: number, salt: number): number => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const heat = (life: number): string => (life < 0.22 ? '#ffd76a' : life < 0.55 ? '#ff8a1f' : '#e0300f');

function paintFire(fire: Fire, now: number, calm: boolean): void {
  const { ctx, w, h, level } = fire;
  const t = calm ? 3 : now / 1000;
  const reach = calm ? 1 : easeOut(span(now - fire.litAt, 0, SPREAD_MS));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, fire.canvas.width, fire.canvas.height);
  const drawn = drawFire(
    ctx,
    { w: w + PAD * 2, h: h + PAD * 2, scale: SCALES[coarse], time: t, level, reach, kind: 'mat', seed: fire.seed },
    0,
    0
  );
  ctx.translate(PAD, PAD);
  ctx.globalCompositeOperation = 'lighter';
  if (!drawn) paintSimpleFlames(fire, t, reach);
  paintSparks(fire, t, reach);
  ctx.globalCompositeOperation = 'source-over';
}

/** For devices without WebGL. */
function paintSimpleFlames({ ctx, w, h, level }: Fire, t: number, reach: number): void {
  // Warm light lying on the mat
  const breath = 0.85 + 0.15 * Math.sin(t * 2.3) * Math.sin(t * 1.1 + 1);
  glow(ctx, '#ff5a14', w / 2, h, (w / 2) * 1.15 * reach, h * 0.85, 0.34 * level * breath);

  // Tongues of flame: each particle climbs, thins out and cools from yellow to red.
  // One line burns along the bottom edge, weaker ones behind each row of cards.
  const per = Math.round(w / 5);
  for (let i = 0; i < per * 3; i++) {
    const line = i % 3;
    const age = t * (0.7 + rnd(i, 1) * 0.6) + rnd(i, 2);
    const turn = Math.floor(age);
    const life = age - turn;
    const x0 = rnd(i + turn * 13, 3) * w;
    if (Math.abs(x0 / w - 0.5) * 2 > reach) continue;
    // Some spots burn higher than others, and those spots wander
    const gust = 0.5 + 0.5 * Math.sin(x0 * 0.021 + t * 0.9 + line * 2) * Math.sin(x0 * 0.008 - t * 0.5 + line);
    const tall = (34 + 62 * gust) * (line === 0 ? 1 : 0.7) * (0.6 + 0.4 * level);
    const size = (7 + rnd(i, 4) * 8) * (1 - life * 0.7);
    const x = x0 + Math.sin(life * 5 + i) * 7 * life;
    const alpha = Math.sin(Math.min(1, life * 1.3 + 0.15) * Math.PI) * (line === 0 ? 0.95 : 0.45 + 0.3 * gust) * level;
    glow(ctx, heat(life), x, h * (1 - line / 3) + (line === 0 ? 4 : -2) - life * tall, size, size * 2.7, alpha);
  }

}

/** Slivers of light flying the way the painted flames stream; more of them near defeat. */
function paintSparks({ ctx, w, h, level }: Fire, t: number, reach: number): void {
  const count = Math.round(10 + 20 * level);
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const age = t * (0.16 + rnd(i, 11) * 0.16) + rnd(i, 12);
    const turn = Math.floor(age);
    const life = age - turn;
    const y = h - life * h * 0.95;
    const x = rnd(i + turn * 17, 13) * w * 1.2 - w * 0.2 + life * h * 1.2 + Math.sin(t * 1.6 + i * 2) * 6;
    if (x < 0 || x > w || Math.abs(x / w - 0.5) * 2 > reach) continue;
    const long = 2 + rnd(i, 14) * 7;
    ctx.globalAlpha = Math.sin(life * Math.PI) * level;
    ctx.strokeStyle = i % 3 ? '#ffd23c' : '#ff8a2b';
    ctx.lineWidth = 1.2 + rnd(i, 15) * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + long * 0.8, y - long * 0.6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function paint(now: number): void {
  raf = 0;
  const calm = prefersCalm();
  watchSpeed(now);
  if (!calm && now - last < FRAME_MS) {
    raf = requestAnimationFrame(paint);
    return;
  }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const [pid, fire] of fires) {
    if (!fire.canvas.isConnected) {
      fires.delete(pid); // left the game screen
      continue;
    }
    const gap = fire.target - fire.level;
    fire.level = calm || Math.abs(gap) < 0.01 ? fire.target : fire.level + Math.sign(gap) * Math.min(Math.abs(gap), dt * 1.4);
    if (fire.target === 0 && fire.level === 0) {
      fire.canvas.remove();
      fires.delete(pid);
      continue;
    }
    paintFire(fire, now, calm);
  }
  if (fires.size > 0 && !calm) raf = requestAnimationFrame(paint);
}

/** Keeps the half dark until igniteFalsion(), so the fire starts with its blast and not before the damage check is seen. */
export function holdFalsionFire(pid: PlayerId): void {
  held.set(pid, performance.now());
}

/** Call after every render. Each half carries data-falsion: 0 = none, up to 1 = one hit from losing. */
export function mountFalsionFires(): void {
  const now = performance.now();
  document.querySelectorAll<HTMLElement>('.board-half[data-falsion]').forEach((half) => {
    const pid = Number(half.dataset.side) as PlayerId;
    const level = Number(half.dataset.falsion);
    if (level === 0) held.delete(pid);
    const heldAt = held.get(pid);
    if (heldAt !== undefined) {
      if (now - heldAt < MAX_HOLD_MS) return;
      held.delete(pid);
    }
    let fire = fires.get(pid);
    if (!fire) {
      if (level === 0) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'falsion-fire';
      canvas.style.inset = `-${PAD}px`;
      fire = { canvas, ctx: canvas.getContext('2d')!, w: 0, h: 0, level: 0, target: level, litAt: now, seed: 3 + pid * 11 };
      fires.set(pid, fire);
    }
    fire.target = level === 0 ? 0 : 0.5 + level * 0.5; // clearly burning from the start, hotter near defeat
    // Soft shapes need no retina resolution
    fire.w = half.offsetWidth;
    fire.h = half.offsetHeight;
    const cw = fire.w + PAD * 2;
    const ch = fire.h + PAD * 2;
    if (fire.canvas.width !== cw || fire.canvas.height !== ch) {
      fire.canvas.width = cw;
      fire.canvas.height = ch;
      fire.canvas.style.width = `${cw}px`;
      fire.canvas.style.height = `${ch}px`;
    }
    half.prepend(fire.canvas);
  });
  if (raf === 0 && fires.size > 0) {
    last = now;
    raf = requestAnimationFrame(paint);
  }
}

// Ready long before anyone can take five damage
setTimeout(prepareFire, 1500);

window.addEventListener('resize', () => {
  if (fires.size > 0) mountFalsionFires();
});

/** The blast from the Leader; the flames on the mat follow it outwards. `ms` is its full length. */
export function igniteFalsion(pid: PlayerId, ms: number): void {
  held.delete(pid);
  mountFalsionFires();
  const half = document.querySelector<HTMLElement>(`.board-half[data-side="${pid}"]`);
  const leader = half?.querySelector<HTMLElement>('.leader-slot');
  const layer = document.getElementById('vfx-layer');
  if (!half || !leader || !layer || prefersCalm()) return;

  const box = half.getBoundingClientRect();
  const at = leader.getBoundingClientRect();
  const x = at.left + at.width / 2;
  const y = at.top + at.height / 2;
  const far = box.width * 0.5;
  const canvas = document.createElement('canvas');
  canvas.className = 'falsion-blast';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  layer.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  const seed = Math.floor(Math.random() * 1000);
  // Streaks thrown out of the ring
  const bits = Array.from({ length: 26 }, (_, i) => {
    const a = rnd(i, seed) * TAU;
    return {
      cos: Math.cos(a),
      sin: Math.sin(a) * 0.62, // the table is seen from a low angle
      dist: far * (0.45 + rnd(i, seed + 1) * 0.85),
      life: 0.4 + rnd(i, seed + 2) * 0.55,
      wide: 1.2 + rnd(i, seed + 3) * 2,
    };
  });
  const size = far * 2.6;

  const start = performance.now();
  const frame = (now: number): void => {
    const k = (now - start) / ms;
    if (k >= 1 || !canvas.isConnected) {
      canvas.remove();
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const picture = { w: size, h: size * 0.8, scale: SCALES[coarse] * 0.85, time: now / 1000, level: 1, reach: 1, kind: 'blast' as const, progress: k, seed: seed % 50 };
    const drawn = drawFire(ctx, picture, x - size / 2, y - size * 0.4);
    ctx.globalCompositeOperation = 'lighter';
    if (!drawn) {
      const core = span(k, 0, 0.06) * (1 - span(k, 0.1, 0.6));
      glow(ctx, '#fff1c2', x, y, far * 0.42, far * 0.3, core);
      glow(ctx, '#ff7a1a', x, y, far * 0.95, far * 0.62, core * 0.85);
    }
    ctx.lineCap = 'round';
    for (const b of bits) {
      const life = k / b.life;
      if (life >= 1) continue;
      const head = easeOut(life) * b.dist;
      const tail = easeOut(Math.max(0, life - 0.09)) * b.dist;
      const drop = life * life * 46; // sparks are heavy: they fall
      ctx.globalAlpha = Math.pow(1 - life, 1.2);
      ctx.strokeStyle = life < 0.4 ? '#ffd9c2' : '#ff4a30';
      ctx.lineWidth = b.wide * (1 - life * 0.6);
      ctx.beginPath();
      ctx.moveTo(x + b.cos * tail, y + b.sin * tail + drop * 0.8);
      ctx.lineTo(x + b.cos * head, y + b.sin * head + drop);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
