// Canvas effects for the two heaviest moments on the table: a blow landing and a card slamming down.
// A blow is one flowing splash of light in the card's colour, thrown the way it was struck, with a few thin sparks.
// Keep it to that: more shapes on top make it messy, not stronger.
import { drawFire } from './fire-shader';
import { easeOut, glow, prefersCalm, span, TAU } from './excard-paint';

type Frame = (ctx: CanvasRenderingContext2D, k: number, ms: number) => void;

/** '#rrggbb' moved towards white (amount > 0) or black (amount < 0). */
function tint(hex: string, amount: number): string {
  const to = amount > 0 ? 255 : 0;
  const part = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (to - v) * Math.abs(amount)).toString(16).padStart(2, '0');
  };
  return `#${part(1)}${part(3)}${part(5)}`;
}

/** Grey and brown cards burn amber: a blast without colour looks like dust. */
function vivid(hex: string): string {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...rgb) - Math.min(...rgb) < 70 ? '#ff9d3c' : hex;
}

/** Runs a full-window canvas for `ms` real milliseconds; k goes from 0 to 1. */
function runCanvas(ms: number, zIndex: number, paint: Frame): void {
  const layer = document.getElementById('vfx-layer') ?? document.body;
  const canvas = document.createElement('canvas');
  canvas.className = 'vfx-canvas';
  canvas.style.zIndex = String(zIndex);
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  layer.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  const start = performance.now();
  const frame = (now: number): void => {
    const k = Math.max(0, now - start) / ms;
    if (k >= 1 || !canvas.isConnected) {
      canvas.remove();
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paint(ctx, k, k * ms);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

interface Spark {
  cos: number;
  sin: number;
  far: number;
  wide: number;
  life: number;
  late: number;
}

/** Thin sparks: thrown mostly along `aim`, slowing down and falling a little. */
function makeSparks(count: number, aim: number, reach: number): Spark[] {
  return Array.from({ length: count }, (_, i) => {
    // Two random values together crowd the middle of the cone
    const a = aim + (i % 5 === 0 ? Math.random() * TAU : (Math.random() + Math.random() - 1) * 1.15);
    return {
      cos: Math.cos(a),
      sin: Math.sin(a),
      far: reach * (0.45 + Math.random() * 0.85),
      wide: 0.9 + Math.random() * 1.6,
      life: 0.45 + Math.random() * 0.5,
      late: Math.random() * 0.05,
    };
  });
}

function paintSparks(ctx: CanvasRenderingContext2D, sparks: Spark[], k: number, main: string, hot: string): void {
  ctx.lineCap = 'round';
  for (const p of sparks) {
    const life = span(k, p.late, p.late + p.life);
    if (life <= 0 || life >= 1) continue;
    const head = easeOut(life) * p.far;
    const tail = easeOut(Math.max(0, life - 0.1)) * p.far;
    const drop = life * life * 34;
    ctx.globalAlpha = Math.pow(1 - life, 1.3);
    ctx.strokeStyle = life < 0.35 ? hot : main;
    ctx.lineWidth = p.wide * (1 - life * 0.5);
    ctx.beginPath();
    ctx.moveTo(p.cos * tail, p.sin * tail * 0.85 + drop * 0.7);
    ctx.lineTo(p.cos * head, p.sin * head * 0.85 + drop);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export interface ImpactFx {
  x: number;
  y: number;
  /** Where the attacker came from; the blast leans away from it. */
  from?: { x: number; y: number };
  color: string;
  /** 0 = light tap, 1 = crushing. */
  weight: number;
  /** A hit on the Leader fills much more of the screen. */
  leader?: boolean;
  blocked?: boolean;
  /** The target is destroyed: never a small blast, however light the blow. */
  kill?: boolean;
  /** Real length in milliseconds. */
  ms: number;
}

/** Length of a blast before pacing: long enough to be felt, longest on a Leader. */
export function impactMs(weight: number, leader: boolean): number {
  return leader ? 820 + weight * 230 : 520 + weight * 220;
}

export function playImpact(fx: ImpactFx): void {
  const { x, y } = fx;
  const weight = fx.kill ? Math.max(fx.weight, 0.6) : fx.weight;
  if (prefersCalm()) {
    runCanvas(fx.ms * 0.5, 94, (ctx, k) => glow(ctx, fx.color, x, y, 120, 120, 0.6 * (1 - k)));
    return;
  }
  const base = Math.min(window.innerWidth, window.innerHeight);
  const R = fx.leader ? base * (0.3 + weight * 0.13) : base * (0.17 + weight * 0.11);
  // A block answers in cold steel, whatever the attacker's colour is
  const main = fx.blocked ? '#5ab4ff' : vivid(fx.color);
  const hot = tint(main, 0.65);
  const dx = fx.from ? x - fx.from.x : 0;
  const dy = fx.from ? y - fx.from.y : -1;
  const aim = Math.atan2(dy, dx);
  const seed = Math.random() * 60;
  // Sparks bounce back off a shield
  const sparks = makeSparks(Math.round((fx.leader ? 20 : 9) + weight * 12), fx.blocked ? aim + Math.PI : aim, R * 1.35);
  const size = R * 3.3;

  runCanvas(fx.ms, 94, (ctx, k, ms) => {
    // The table dims for a heavy blow, so its light stands out
    const dark = (fx.leader ? 0.4 : weight * 0.24) * span(k, 0, 0.05) * (1 - span(k, 0.35, 0.85));
    if (dark > 0.01) {
      ctx.fillStyle = `rgba(3, 4, 14, ${dark.toFixed(3)})`;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    const picture = { kind: 'hit' as const, w: size * 1.2, h: size, scale: 0.6, time: 0, level: fx.blocked ? 1 : 0, reach: 1, seed };
    const drawn = drawFire(ctx, { ...picture, progress: k, color: main, aim }, x - size * 0.6, y - size / 2);
    ctx.globalCompositeOperation = 'lighter';

    // Short trail left by the rush
    if (fx.from && ms < 200) {
      const s = 1 - ms / 200;
      const len = Math.min(Math.hypot(dx, dy), R * 2.4);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(aim);
      glow(ctx, main, -len * 0.45, 0, len * 0.6, (12 + weight * 16) * s, 0.8 * s);
      ctx.restore();
    }
    if (!drawn) {
      const fade = 1 - span(k, 0.15, 0.8);
      const grow = 0.4 + 0.6 * easeOut(span(k, 0, 0.35));
      glow(ctx, main, x, y, R * grow, R * 0.8 * grow, 0.9 * fade);
      glow(ctx, '#ffffff', x, y, R * 0.45 * grow, R * 0.36 * grow, 1 - span(k, 0, 0.4));
    }
    ctx.translate(x, y);
    paintSparks(ctx, sparks, k, main, hot);
  });
}

/** A destroyed card burns away where it lay, and its embers drift up. */
export function playBurnAway(rect: DOMRect, color: string, ms: number, art?: string): void {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const main = vivid(color);
  if (prefersCalm()) {
    runCanvas(ms * 0.5, 93, (ctx, k) => glow(ctx, main, x, y, rect.width * 0.7, rect.height * 0.7, 0.5 * (1 - k)));
    return;
  }
  const margin = 24;
  const seed = Math.random() * 60;
  // The same crop of the art as the slot shows
  let face: HTMLCanvasElement | null = null;
  if (art) {
    const img = new Image();
    img.src = art;
    const crop = (): void => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(rect.width));
      c.height = Math.max(1, Math.round(rect.height));
      const zoom = Math.max(c.width / img.width, c.height / img.height);
      const w = img.width * zoom;
      const h = img.height * zoom;
      c.getContext('2d')!.drawImage(img, (c.width - w) / 2, (c.height - h) * 0.2, w, h);
      face = c;
    };
    img.decode().then(crop, () => {}); // unpacked in the background; without art the card burns in its colour
  }
  const embers = Array.from({ length: 26 }, () => {
    const v = Math.random();
    return {
      px: (Math.random() - 0.5) * rect.width * 0.95,
      py: (0.5 - v) * rect.height * 0.9,
      late: 0.08 + (1 - v) * 0.4, // the bottom burns first
      up: 40 + Math.random() * 90,
      sway: (Math.random() - 0.5) * 50,
      r: 2 + Math.random() * 3.5,
    };
  });
  runCanvas(ms, 93, (ctx, k) => {
    const picture = { kind: 'burn' as const, w: rect.width + margin * 2, h: rect.height + margin * 2, scale: 1, time: 0, level: face ? 1 : 0, reach: margin, seed, art: face };
    const drawn = drawFire(ctx, { ...picture, progress: Math.min(1, k / 0.8), color: main }, rect.left - margin, rect.top - margin);
    ctx.globalCompositeOperation = 'lighter';
    if (!drawn) glow(ctx, main, x, y, rect.width * 0.8, rect.height * 0.8, 0.8 * (1 - k));
    for (const e of embers) {
      const life = span(k, e.late, e.late + 0.5);
      if (life <= 0 || life >= 1) continue;
      const r = e.r * (1 - life * 0.5);
      glow(ctx, life < 0.5 ? '#ffc879' : main, x + e.px + e.sway * life * life, y + e.py - e.up * easeOut(life), r * 1.6, r * 1.6, Math.sin(life * Math.PI));
    }
  });
}

/** Light gathers where a card of this width has drawn back. */
export function playCharge(at: { x: number; y: number }, width: number, base: string, weight: number, ms: number): void {
  if (prefersCalm()) return;
  const color = vivid(base);
  const hot = tint(color, 0.5);
  const motes = Array.from({ length: Math.round(10 + weight * 12) }, () => ({
    a: Math.random() * TAU,
    far: width * (0.7 + Math.random() * 0.7),
    from: Math.random() * 0.6,
  }));
  runCanvas(ms, 93, (ctx, k) => {
    // The rest of the table dims, so the eye is on the attacker before it moves
    ctx.fillStyle = `rgba(3, 4, 14, ${((0.16 + weight * 0.2) * easeOut(k)).toFixed(3)})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    const r = width * (1.5 + weight * 0.5);
    glow(ctx, color, at.x, at.y, r, r * 0.8, k * 0.8);
    glow(ctx, hot, at.x, at.y, r * 0.75, r * 0.6, k * k);
    ctx.strokeStyle = hot;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const m of motes) {
      const s = span(k, m.from, m.from + 0.4);
      if (s <= 0 || s >= 1) continue;
      const d = m.far * (1 - s * s);
      const tail = d + 12 + 46 * s;
      ctx.globalAlpha = Math.sin(s * Math.PI);
      ctx.beginPath();
      ctx.moveTo(at.x + Math.cos(m.a) * d, at.y + Math.sin(m.a) * d);
      ctx.lineTo(at.x + Math.cos(m.a) * tail, at.y + Math.sin(m.a) * tail);
      ctx.stroke();
    }
  });
}

/** A card hits its slot: its own outline bursts outwards, dust rolls along the table, light stands up. */
export function playSlam(rect: DOMRect, color: string, size: number, ms: number): void {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const w = rect.width / 2;
  const h = rect.height / 2;
  if (prefersCalm()) {
    runCanvas(ms * 0.5, 94, (ctx, k) => glow(ctx, color, x, y, w * 1.3, h * 1.3, 0.5 * (1 - k)));
    return;
  }
  const hot = tint(color, 0.6);
  const reach = 46 + size * 74;
  const dust = Array.from({ length: Math.round(22 + size * 26) }, () => {
    // Start somewhere on the card's edge and move straight out from it
    const u = Math.random() * 2 - 1;
    const out = Math.random() < 0.5 ? -1 : 1;
    const flat = Math.random() < 0.5;
    return {
      px: flat ? u * w : out * w,
      py: flat ? out * h : u * h,
      vx: flat ? u * 0.4 : out,
      vy: flat ? out : u * 0.4,
      far: reach * (0.5 + Math.random()),
      r: 8 + Math.random() * 16,
    };
  });
  const blades = Array.from({ length: Math.round(12 + size * 14) }, () => ({
    u: Math.random() * 2 - 1,
    tall: (50 + Math.random() * 100) * (0.7 + size * 0.9),
    w: 2 + Math.random() * 5,
    late: Math.random() * 0.2,
  }));

  runCanvas(ms, 94, (ctx, k, real) => {
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, color, 0, 0, w * (1.6 + size * 0.6), h * (1.6 + size * 0.6), 0.8 * (1 - span(k, 0, 0.35)));
    for (const d of dust) {
      const out = easeOut(k) * d.far;
      const r = d.r * (0.6 + k);
      glow(ctx, color, d.px + d.vx * out, d.py + d.vy * out * 0.8, r, r, 0.55 * (1 - k));
    }
    // Outlines of the card, cut at the corners
    for (const late of size > 0.5 ? [0, 0.12, 0.26] : [0, 0.14]) {
      const s = span(k, late, late + 0.55);
      if (s <= 0 || s >= 1) continue;
      const g = reach * easeOut(s);
      const hw = w + g;
      const hh = h + g * 0.85;
      const c = 14 + g * 0.35;
      ctx.beginPath();
      ctx.moveTo(-hw + c, -hh);
      ctx.lineTo(hw - c, -hh);
      ctx.lineTo(hw, -hh + c);
      ctx.lineTo(hw, hh - c);
      ctx.lineTo(hw - c, hh);
      ctx.lineTo(-hw + c, hh);
      ctx.lineTo(-hw, hh - c);
      ctx.lineTo(-hw, -hh + c);
      ctx.closePath();
      ctx.globalAlpha = 1 - s;
      ctx.lineWidth = 9 * (1 - s) + 1;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = hot;
      ctx.stroke();
    }
    // Blades of light rise from its back edge, so the card itself stays readable
    ctx.fillStyle = hot;
    for (const b of blades) {
      const up = easeOut(span(k, b.late, b.late + 0.25));
      const thin = 1 - span(k, 0.3 + b.late, 0.95);
      if (up <= 0 || thin <= 0) continue;
      ctx.globalAlpha = 0.8 * thin;
      ctx.beginPath();
      ctx.moveTo(b.u * w - b.w * thin, -h * 0.85);
      ctx.lineTo(b.u * w * 1.12, -h - b.tall * up);
      ctx.lineTo(b.u * w + b.w * thin, -h * 0.85);
      ctx.fill();
    }
    if (real < 110) {
      ctx.globalAlpha = 1 - real / 110;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-w, -h, w * 2, h * 2);
    }
  });
}

let cameraWarm = false;

/** The very first zoom makes the browser prepare the whole table, which froze the first blow. Do it as the match opens. */
export function warmCamera(): void {
  if (cameraWarm) return;
  cameraWarm = true;
  pushCamera(window.innerWidth / 2, window.innerHeight / 2, 1.02, 500);
}

/** The view leans into a blow and eases back. */
export function pushCamera(x: number, y: number, zoom: number, ms: number): void {
  const arena = document.querySelector<HTMLElement>('.arena-wrapper');
  if (!arena || prefersCalm()) return;
  const r = arena.getBoundingClientRect();
  const transformOrigin = `${x - r.left}px ${y - r.top}px`;
  arena.animate(
    [
      { transform: 'scale(1)', transformOrigin, easing: 'cubic-bezier(0.1, 0.9, 0.2, 1)' },
      { transform: `scale(${zoom})`, transformOrigin, offset: 0.12, easing: 'linear' },
      { transform: `scale(${1 + (zoom - 1) * 1.25})`, transformOrigin, offset: 0.6, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
      { transform: 'scale(1)', transformOrigin },
    ],
    { duration: ms }
  );
}
