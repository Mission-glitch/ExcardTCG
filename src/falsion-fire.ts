// Falsion (5 or more damage): a short fire blast when it starts, then low flames on that player's half of the table.
// Like the Excard aura, each canvas is kept between renders and moved into the fresh element.
import { easeOut, glow, prefersCalm, span, TAU } from './excard-paint';
import type { PlayerId } from '../shared/types';

const PAD = 14; // how far the fire reaches outside the half
const SPREAD_MS = 650; // time for the flames to run from the Leader to the edges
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
}

const fires = new Map<PlayerId, Fire>();
const held = new Map<PlayerId, number>();
let raf = 0;
let last = 0;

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
  ctx.translate(PAD, PAD);
  ctx.globalCompositeOperation = 'lighter';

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

  // Sparks drifting up through the whole half
  for (let i = 0; i < 30; i++) {
    const age = t * (0.16 + rnd(i, 11) * 0.16) + rnd(i, 12);
    const turn = Math.floor(age);
    const life = age - turn;
    const x = rnd(i + turn * 17, 13) * w + Math.sin(t * 1.6 + i * 2) * 9;
    if (Math.abs(x / w - 0.5) * 2 > reach) continue;
    const r = 3 + rnd(i, 14) * 3;
    const twinkle = 0.65 + 0.35 * Math.sin(t * 9 + i * 3);
    glow(ctx, '#ffae42', x, h - life * h * 0.95, r, r, Math.sin(life * Math.PI) * twinkle * level);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function paint(now: number): void {
  raf = 0;
  const calm = prefersCalm();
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
      fire = { canvas, ctx: canvas.getContext('2d')!, w: 0, h: 0, level: 0, target: level, litAt: now };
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
  const bits = Array.from({ length: 110 }, (_, i) => {
    const a = rnd(i, seed) * TAU;
    return {
      cos: Math.cos(a),
      sin: Math.sin(a) * 0.62, // the table is seen from a low angle
      dist: far * (0.15 + rnd(i, seed + 1) * 0.75),
      size: 14 + rnd(i, seed + 2) * 34,
      life: 0.55 + rnd(i, seed + 3) * 0.45,
      spark: i % 3 === 0,
    };
  });

  const start = performance.now();
  const frame = (now: number): void => {
    const k = (now - start) / ms;
    if (k >= 1 || !canvas.isConnected) {
      canvas.remove();
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    // White-hot core
    const core = span(k, 0, 0.06) * (1 - span(k, 0.1, 0.42));
    glow(ctx, '#fff1c2', x, y, far * 0.42, far * 0.3, core);
    glow(ctx, '#ff7a1a', x, y, far * 0.95, far * 0.62, core * 0.85);
    // Fireballs thrown outwards, then lifted by their own heat
    for (const b of bits) {
      const life = k / b.life;
      if (life >= 1) continue;
      const out = easeOut(life) * b.dist * (b.spark ? 1.25 : 1);
      const size = b.spark ? 4 : b.size * (0.5 + easeOut(life) * 0.8);
      const lift = life * life * 70;
      const alpha = span(life, 0, 0.06) * Math.pow(1 - life, 1.3);
      glow(ctx, b.spark ? '#ffe3a0' : heat(life * 0.95), x + b.cos * out, y + b.sin * out - lift, size, size * 1.15, alpha * (b.spark ? 1 : 0.8));
    }
    // Ring of fire running along the mat
    const ring = easeOut(span(k, 0.02, 0.7));
    const fade = 1 - span(k, 0.25, 0.7);
    if (fade > 0 && ring > 0) {
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * TAU;
        const r = far * ring * (0.94 + rnd(i, seed + 4) * 0.12);
        const size = (12 + rnd(i, seed + 5) * 16) * (0.6 + ring * 0.6);
        const flick = 0.6 + 0.4 * Math.sin(now * 0.03 + i * 2.4);
        glow(ctx, i % 4 ? '#ff6a14' : '#ffc45c', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5 - size * 0.4, size, size * 1.5, fade * flick * 0.9);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
