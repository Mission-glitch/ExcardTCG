// Canvas effects for the two heaviest moments on the table: a blow landing and a card slamming down.
// The look is the game's own: cut-crystal rays, eight-pointed shockwaves and glowing cracks in the colour of the card.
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

/** Star with eight cut corners, squashed to lie on the table. */
function starPath(ctx: CanvasRenderingContext2D, r: number, turn: number, flat: number): void {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = turn + (i / 16) * TAU;
    const d = i % 2 ? r * 0.84 : r;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d * flat);
  }
  ctx.closePath();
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
  return leader ? 900 + weight * 250 : 560 + weight * 260;
}

export function playImpact(fx: ImpactFx): void {
  const { x, y } = fx;
  const weight = fx.kill ? Math.max(fx.weight, 0.6) : fx.weight;
  if (prefersCalm()) {
    runCanvas(fx.ms * 0.5, 94, (ctx, k) => glow(ctx, fx.color, x, y, 120, 120, 0.6 * (1 - k)));
    return;
  }
  const base = Math.min(window.innerWidth, window.innerHeight);
  const R = fx.leader ? base * (0.4 + weight * 0.18) : base * (0.22 + weight * 0.17);
  // A block answers in cold steel, whatever the attacker's colour is
  const main = fx.blocked ? '#5ab4ff' : vivid(fx.color);
  const hot = tint(main, 0.55);
  const deep = tint(main, -0.35);
  const dx = fx.from ? x - fx.from.x : 0;
  const dy = fx.from ? y - fx.from.y : -1;
  const aim = Math.atan2(dy, dx);

  const rays = Array.from({ length: Math.round((fx.leader ? 54 : 26) + weight * 18) }, (_, i) => {
    const a = aim + ((i + Math.random() * 0.8) / ((fx.leader ? 54 : 26) + weight * 18)) * TAU;
    const lean = 0.75 + 0.45 * Math.cos(a - aim); // longer ahead of the blow
    return {
      a,
      len: R * lean * (0.65 + Math.random() * 0.75),
      w: 6 + Math.random() * (fx.leader ? 28 : 14),
      late: Math.random() * 0.12,
    };
  });
  const shards = Array.from({ length: Math.round((fx.leader ? 34 : 14) + weight * 16) }, (_, i) => {
    const a = aim + (Math.random() - 0.5) * (i % 3 ? 2.2 : TAU);
    return {
      cos: Math.cos(a),
      sin: Math.sin(a),
      far: R * (0.7 + Math.random() * 1.1),
      size: 6 + Math.random() * (fx.leader ? 20 : 12),
      spin: (Math.random() - 0.5) * 16,
      rise: 30 + Math.random() * 90,
    };
  });
  // Burning clouds roll outwards and give the blast its body
  const clouds = Array.from({ length: Math.round((fx.leader ? 22 : 10) + weight * 8) }, () => {
    const a = Math.random() * TAU;
    return {
      cos: Math.cos(a),
      sin: Math.sin(a),
      far: R * (0.2 + Math.random() * 0.75),
      r: R * (0.16 + Math.random() * 0.24),
      late: Math.random() * 0.1,
    };
  });
  const crackCount = fx.leader ? 9 : 5;
  const crackSteps = fx.leader ? 7 : 5;
  const cracks = Array.from({ length: crackCount }, (_, i) => {
    let a = aim + ((i + Math.random() * 0.6) / crackCount) * TAU;
    let px = 0;
    let py = 0;
    return Array.from({ length: crackSteps }, () => {
      a += (Math.random() - 0.5) * 1.1;
      px += (Math.cos(a) * R * 0.95) / crackSteps;
      py += (Math.sin(a) * R * 0.62) / crackSteps;
      return [px, py];
    });
  });

  runCanvas(fx.ms, 94, (ctx, k, ms) => {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const grow = easeOut(span(k, 0, 0.3));
    const fade = 1 - span(k, 0.5, 1);

    // The table goes dark so the blast is the only light
    const dark = (fx.leader ? 0.62 : 0.12 + weight * 0.3) * span(k, 0, 0.04) * (1 - span(k, 0.55, 1));
    ctx.fillStyle = `rgba(3, 4, 14, ${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    // Streak left by the rush
    if (fx.from && ms < 260) {
      const s = 1 - ms / 260;
      const len = Math.hypot(dx, dy);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(aim);
      const g = ctx.createLinearGradient(-len, 0, 0, 0);
      g.addColorStop(0, `${main}00`);
      g.addColorStop(1, hot);
      ctx.fillStyle = g;
      ctx.globalAlpha = s;
      const thick = (16 + weight * 30) * s;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(0, -thick);
      ctx.lineTo(0, thick);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);

    // Cracks glow in the table
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const open = span(k, 0.02, 0.2);
    ctx.globalAlpha = 0.8 * (1 - span(k, 0.45, 0.95));
    for (const wide of [true, false]) {
      ctx.strokeStyle = wide ? main : hot;
      ctx.lineWidth = wide ? (fx.leader ? 9 : 6) : 2.2;
      for (const line of cracks) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        line.slice(0, Math.ceil(open * line.length)).forEach(([px, py]) => ctx.lineTo(px, py));
        ctx.stroke();
      }
    }

    // Body of the blast
    glow(ctx, deep, 0, 0, R * 1.5 * grow, R * 1.15 * grow, 0.85 * fade);
    glow(ctx, main, 0, 0, R * 1.05 * grow, R * 0.8 * grow, 0.95 * fade);

    for (const c of clouds) {
      const s = span(k, c.late, c.late + 0.75);
      if (s <= 0 || s >= 1) continue;
      const out = easeOut(s);
      const px = c.cos * c.far * out;
      const py = c.sin * c.far * 0.75 * out - s * s * 50;
      const r = c.r * (0.45 + out * 0.75);
      glow(ctx, main, px, py, r, r, 0.75 * (1 - s));
      glow(ctx, hot, px, py, r * 0.55, r * 0.55, 0.9 * (1 - span(s, 0, 0.55)));
    }

    // Crystal rays: thrown out at once, then they thin away while creeping on
    for (const ray of rays) {
      const out = easeOut(span(k, ray.late, ray.late + 0.2));
      const thin = 1 - span(k, 0.28 + ray.late, 0.85);
      if (out <= 0 || thin <= 0) continue;
      const len = ray.len * (out + k * 0.25);
      const w = ray.w * thin;
      ctx.save();
      ctx.rotate(ray.a);
      ctx.globalAlpha = 0.85 * thin;
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(R * 0.1, 0);
      ctx.lineTo(len * 0.35, -w);
      ctx.lineTo(len, 0);
      ctx.lineTo(len * 0.35, w);
      ctx.fill();
      ctx.fillStyle = hot;
      ctx.beginPath();
      ctx.moveTo(R * 0.06, 0);
      ctx.lineTo(len * 0.3, -w * 0.4);
      ctx.lineTo(len * 0.72, 0);
      ctx.lineTo(len * 0.3, w * 0.4);
      ctx.fill();
      ctx.restore();
    }

    // Two faceted shockwaves, turning against each other
    for (const [from, to, size, turn] of [
      [0, 0.42, 1.15, 0.5],
      [0.08, 0.62, 1.6, -0.4],
    ]) {
      const s = span(k, from, to);
      if (s <= 0 || s >= 1) continue;
      starPath(ctx, R * size * easeOut(s), turn * s + aim, 0.72);
      ctx.globalAlpha = 1 - s;
      ctx.lineWidth = (fx.leader ? 26 : 12) * (1 - s) + 1;
      ctx.strokeStyle = main;
      ctx.stroke();
      ctx.lineWidth *= 0.3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // White heart, pulsing for as long as the attacker is buried in the target
    const heart = (1 - span(k, 0.18, 0.7)) * (0.85 + 0.15 * Math.sin(ms * 0.06));
    glow(ctx, '#ffffff', 0, 0, R * 0.7 * (0.5 + grow * 0.5), R * 0.58 * (0.5 + grow * 0.5), heart);
    ctx.globalCompositeOperation = 'source-over';

    // Splinters fall back onto the table
    for (const s of shards) {
      const out = easeOut(k);
      const px = s.cos * s.far * out;
      const py = s.sin * s.far * 0.75 * out - s.rise * Math.sin(Math.min(1, k * 1.3) * Math.PI) + k * k * 60;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s.spin * k);
      ctx.scale(Math.cos(s.spin * k * 1.4), 1);
      ctx.globalAlpha = 1 - span(k, 0.6, 1);
      const z = s.size * (1 - k * 0.5);
      for (const side of [1, -1]) {
        ctx.fillStyle = side > 0 ? hot : main;
        ctx.beginPath();
        ctx.moveTo(0, -z * 1.5);
        ctx.lineTo(side * z * 0.6, 0);
        ctx.lineTo(0, z);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // One white blink at contact
    if (ms < 90) {
      ctx.globalAlpha = (1 - ms / 90) * (fx.leader ? 0.5 : 0.1 + weight * 0.3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
    }
  });
}

/** Light gathers where a card of this width has drawn back. */
export function playCharge(at: { x: number; y: number }, width: number, base: string, weight: number, ms: number): void {
  if (prefersCalm()) return;
  const color = vivid(base);
  const hot = tint(color, 0.5);
  const motes = Array.from({ length: Math.round(16 + weight * 26) }, () => ({
    a: Math.random() * TAU,
    far: width * (0.7 + Math.random() * 0.7),
    from: Math.random() * 0.6,
  }));
  runCanvas(ms, 93, (ctx, k) => {
    // The rest of the table dims, so the eye is on the attacker before it moves
    ctx.fillStyle = `rgba(3, 4, 14, ${(0.42 * easeOut(k)).toFixed(3)})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    const r = width * (1.5 + weight * 0.5);
    glow(ctx, color, at.x, at.y, r, r * 0.8, k);
    glow(ctx, hot, at.x, at.y, r * 0.75, r * 0.6, k * k);
    // Two stars close in on the card
    for (const late of [0, 0.35]) {
      const s = span(k, late, late + 0.65);
      if (s <= 0 || s >= 1) continue;
      ctx.save();
      ctx.translate(at.x, at.y);
      starPath(ctx, width * (1.6 - 0.95 * s * s), s * 0.9, 0.72);
      ctx.restore();
      ctx.globalAlpha = Math.sin(s * Math.PI) * 0.9;
      ctx.lineWidth = 2 + 4 * s;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.strokeStyle = hot;
    ctx.lineWidth = 3;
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
