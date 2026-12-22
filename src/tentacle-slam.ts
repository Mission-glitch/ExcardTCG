// Veramata's blow: a thorned limb breaks out of the table in front of him, rises to its full length, draws back,
// swings over and slaps down flat on the target, then drags itself back into the ground. Painted in flat colours like the hit bursts.
import { easeOut, glow, span, TAU } from './excard-paint';
import { makeBurst } from './hit-burst';

const INK = '#12040a';
const SKIN = '#7a1322';
const SHADE = '#470915';
const LIGHT = '#b82a38';
const GLINT = '#ff7a6b';
const EMBER = '#ff3a34';
const HOT = '#ffd2b0';
const STONES = ['#3a2c32', '#46353b', '#30242a'];

/** Milliseconds, before pacing. */
export const SLAM_CONTACT_MS = 940;
export const SLAM_STAY_MS = 440;
export const SLAM_BACK_MS = 360;

const rand = (from: number, to: number): number => from + Math.random() * (to - from);
const easeIn = (k: number): number => k * k * k;
const soft = (k: number): number => k * k * (3 - 2 * k);

interface Point {
  x: number;
  y: number;
}

interface Slab {
  /** Corners around its own middle. */
  shape: Point[];
  a: number;
  r: number;
  lift: number;
  turn: number;
  color: string;
}

interface Rock {
  shape: Point[];
  vx: number;
  vy: number;
  spin: number;
  life: number;
  color: string;
}

function trace(ctx: CanvasRenderingContext2D, pts: Point[], closed = true): void {
  ctx.beginPath();
  for (const p of pts) ctx.lineTo(p.x, p.y);
  if (closed) ctx.closePath();
}

function chunk(size: number): Point[] {
  const n = 4 + Math.floor(Math.random() * 3);
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + rand(-0.25, 0.25)) / n) * TAU;
    const r = size * rand(0.6, 1);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 };
  });
}

/** The table broken open around a point. `t` = seconds since it broke, `fade` 1..0 at the end. */
function makeBreak(at: Point, R: number, aim: number): (ctx: CanvasRenderingContext2D, t: number, fade: number, lip?: number) => void {
  const flat = 0.78; // the table is seen at a slant
  const cracks = Array.from({ length: 9 }, (_, i) => {
    let a = ((i + rand(0.15, 0.85)) / 9) * TAU;
    let r = R * 0.3;
    const far = R * rand(1.15, 2);
    const pts: Point[] = [{ x: Math.cos(a) * r, y: Math.sin(a) * r * flat }];
    while (r < far) {
      r += R * rand(0.16, 0.34);
      a += rand(-0.22, 0.22);
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * flat });
    }
    return pts;
  });
  const hole = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * TAU;
    const r = R * (i % 2 ? rand(0.5, 0.62) : rand(0.66, 0.84));
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * flat };
  });
  // Two uneven rings of plates; the outer ones have barely moved
  const slabs: Slab[] = [13, 8].flatMap((count, ring) => {
    const slabsHere: Slab[] = [];
    const inner = ring === 1;
    let from = rand(0, 1);
    while (from < TAU + 0.2) {
      const wideness = (TAU / count) * rand(0.6, 1.4);
      const half = (wideness / 2) * 0.93;
      const a = from + wideness / 2;
      from += wideness;
      if (!inner && Math.random() < 0.3) continue; // the ground is not broken everywhere
      const r1 = R * (inner ? rand(0.44, 0.58) : rand(0.98, 1.08));
      const r2 = R * (inner ? rand(0.82, 0.98) : rand(1.2, 1.55));
      const mid = (r1 + r2) / 2;
      const corner = (b: number, r: number): Point => ({ x: Math.cos(a + b) * r - Math.cos(a) * mid, y: (Math.sin(a + b) * r - Math.sin(a) * mid) * flat });
      const shape = [corner(-half, r1 * rand(1, 1.15)), corner(half * rand(-0.5, 0.5), r1 * rand(0.92, 1.05)), corner(half, r1 * rand(1, 1.15)), corner(half * rand(0.85, 1), r2 * rand(0.85, 1))];
      if (Math.random() < 0.6) shape.push(corner(half * rand(-0.4, 0.4), r2 * rand(0.98, 1.1)));
      shape.push(corner(-half * rand(0.85, 1), r2 * rand(0.85, 1)));
      slabsHere.push({ shape, a, r: mid, lift: (inner ? rand(0.12, 0.34) : rand(0.02, 0.09)) * R, turn: inner ? rand(-0.2, 0.2) : rand(-0.04, 0.04), color: STONES[slabsHere.length % 3] });
    }
    return slabsHere;
  });
  const rocks: Rock[] = Array.from({ length: 13 }, (_, i) => {
    const a = i % 3 ? aim + rand(-1.3, 1.3) : rand(0, TAU);
    const speed = R * rand(2.2, 5.5);
    return { shape: chunk(R * rand(0.05, 0.15)), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.7 - R * rand(2, 5), spin: rand(-9, 9), life: rand(0.45, 0.85), color: STONES[i % 3] };
  });

  const paintHole = (ctx: CanvasRenderingContext2D, open: number, cool: number, fade: number): void => {
    glow(ctx, EMBER, 0, 0, R * 2.4, R * 1.9, (0.75 - cool * 0.4) * fade);
    ctx.globalAlpha = fade;
    for (const [color, wide] of [[INK, 0.11], [EMBER, 0.055], [HOT, 0.02]] as const) {
      ctx.strokeStyle = color;
      if (color === HOT) ctx.globalAlpha = fade * (1 - cool);
      for (const pts of cracks) {
        const upTo = 1 + (pts.length - 1) * open;
        for (let i = 1; i < upTo; i++) {
          ctx.lineWidth = Math.max(0.6, R * wide * (1 - (i - 1) / pts.length));
          ctx.beginPath();
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = fade;
    ctx.save();
    ctx.scale(open, open);
    trace(ctx, hole);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.scale(0.88, 0.88);
    trace(ctx, hole);
    ctx.fillStyle = '#c4142a';
    ctx.fill();
    ctx.scale(0.6, 0.6);
    trace(ctx, hole);
    ctx.fillStyle = cool > 0.15 ? '#ff5a3c' : HOT;
    ctx.fill();
    ctx.restore();
  };

  /** `lip`: only the plates in front of a limb leaving in that direction. */
  return (ctx, t, fade, lip) => {
    if (t < 0 || fade <= 0) return;
    const open = easeOut(span(t, 0, 0.14));
    const cool = span(t, 0.25, 1);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.lineJoin = ctx.lineCap = 'round';
    if (lip === undefined) paintHole(ctx, open, cool, fade);
    ctx.globalAlpha = fade;

    // Broken plates tip up around the hole and settle
    const bounce = open * (1 + 0.5 * Math.sin(span(t, 0, 0.3) * Math.PI));
    for (const s of slabs) {
      if (lip !== undefined && (s.r > R || Math.cos(s.a - lip) > -0.1)) continue;
      const r = s.r * (0.85 + 0.25 * open);
      ctx.save();
      ctx.translate(Math.cos(s.a) * r, Math.sin(s.a) * r * flat - s.lift * bounce * 0.6);
      ctx.rotate(s.turn * bounce);
      const thick = Math.max(2, s.lift * 0.45 * bounce);
      ctx.translate(0, thick);
      trace(ctx, s.shape);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.translate(0, -thick);
      ctx.fillStyle = s.color;
      trace(ctx, s.shape);
      ctx.fill();
      // The side facing the hole catches the red light
      ctx.beginPath();
      for (let i = 0; i < 3; i++) ctx.lineTo(s.shape[i].x, s.shape[i].y);
      ctx.strokeStyle = s.r > R ? '#8a2530' : '#ff6a55';
      ctx.lineWidth = Math.max(1, R * (s.r > R ? 0.018 : 0.028));
      ctx.stroke();
      ctx.restore();
    }
    if (lip === undefined) for (const p of rocks) {
      const life = t / p.life;
      if (life >= 1) continue;
      ctx.save();
      ctx.translate(p.vx * t, p.vy * t + R * 9 * t * t);
      ctx.rotate(p.spin * t);
      const size = 1 - life * life;
      ctx.scale(size, size);
      trace(ctx, p.shape);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = life < 0.5 ? EMBER : INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };
}

const JOINTS = 44;

/** Paints the whole blow; `u` = time with 1 = contact, `t` = the same in seconds. */
export function makeSlam(opts: { root: Point; target: Point; side: number; weight: number; contact: number; stay: number; back: number }): (ctx: CanvasRenderingContext2D, ms: number) => void {
  const { root, target, side, weight, contact, stay, back } = opts;
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const dist = Math.hypot(dx, dy);
  const aim = Math.atan2(dy, dx);
  const L = dist / 0.84;
  const wide = Math.max(26, Math.min(120, dist * (0.2 + weight * 0.05)));
  const up = -Math.PI / 2;
  const rootBreak = makeBreak(root, wide * 0.95, up);
  const hitBreak = makeBreak(target, wide * (1.05 + weight * 0.3), aim);
  // It lands along its whole length: the table splits under it and dust is pressed out on both sides
  const along = (k: number, off = 0): Point => ({ x: root.x + dx * k - (dy / dist) * off, y: root.y + dy * k + (dx / dist) * off });
  const split = Array.from({ length: 12 }, (_, i) => along(i / 11, i === 0 || i === 11 ? 0 : (i % 2 ? 1 : -1) * wide * rand(0.1, 0.34)));
  const ribs = split.slice(1, -1).flatMap((p) =>
    (Math.random() < 0.55 ? [Math.random() < 0.5 ? -1 : 1] : []).map((face) => {
      const out = wide * rand(0.55, 1.3) * face;
      const slip = rand(0.1, 1.1) * wide; // they run on in the direction of the blow
      const to = { x: p.x - (dy / dist) * out + (dx / dist) * slip, y: p.y + (dx / dist) * out + (dy / dist) * slip };
      return [p, { x: (p.x + to.x) / 2 + rand(-0.1, 0.1) * wide, y: (p.y + to.y) / 2 + rand(-0.1, 0.1) * wide }, to];
    })
  );
  const dust = Array.from({ length: 12 }, (_, i) => ({ at: along(0.16 + (i / 12) * 0.8 + rand(-0.03, 0.03)), face: i % 2 ? 1 : -1, far: wide * rand(0.7, 1.7), size: wide * rand(0.16, 0.3), life: rand(0.32, 0.55), turn: rand(-0.5, 0.5), color: ['#4a2029', '#371822', '#62242e'][i % 3] }));
  const spray = makeBurst({ R: wide * 1.9, aim: up, color: EMBER, weight: 0.6, blocked: false });
  const vein = Array.from({ length: 19 }, () => 0.12 + rand(-0.26, 0.26));
  const eyes = Array.from({ length: 6 }, (_, i) => ({ k: 0.13 + i * 0.12 + rand(-0.015, 0.015), v: -0.42 + rand(-0.08, 0.08), size: rand(0.8, 1.15) }));

  const xs = new Float32Array(JOINTS + 1);
  const ys = new Float32Array(JOINTS + 1);
  const nx = new Float32Array(JOINTS + 1);
  const ny = new Float32Array(JOINTS + 1);
  const hs = new Float32Array(JOINTS + 1);
  /** Height above the table, already taken off ys. */
  const zs = new Float32Array(JOINTS + 1);

  /** Works out where every joint is at this moment. */
  const pose = (ms: number): void => {
    const u = ms / contact;
    const t = ms / 1000;
    const rise = easeOut(span(u, 0.02, 0.4));
    const cock = soft(span(u, 0.14, 0.5));
    const draw = soft(span(u, 0.46, 0.8)); // the slow pull back just before the swing
    const sink = easeIn(span(ms, contact + stay, contact + stay + back));
    const after = Math.max(0, ms - contact) / 1000;
    // High up it is nearer to us, so it looks larger and its shadow falls far from it
    const fall = span(u, 0.8, 1);
    const high = soft(span(u, 0.08, 0.6)) * (1 + 0.15 * draw) * (1 - fall * fall) + 0.16 * Math.sin(Math.PI * span(after, 0.02, 0.17));
    const squash = after > 0 ? 0.28 * Math.exp(-after * 14) : 0;
    const len = L * rise * (0.94 + 0.06 * fall) * (1 - sink);
    // Starts a little behind the middle of the hole, so it fills it
    const lead = aim + side * 0.8 * (1 - fall);
    let x = root.x - Math.cos(lead) * wide * 0.28;
    let y = root.y - Math.sin(lead) * wide * 0.22;
    for (let i = 0; i <= JOINTS; i++) {
      const k = i / JOINTS;
      const curled = 0.7 + 3.1 * k * k; // coming out of the ground
      // Raised like a scorpion's tail: up and away from the target, its end hooked back behind it
      const reared = 0.6 + 0.35 * draw + (1.5 + 0.5 * draw) * k * k + 0.06 * Math.sin(t * 8 - k * 5);
      // The root turns first and pulls the rest over; every part reaches the table together
      const whip = Math.pow(span(u, 0.79 + 0.07 * k, 0.95 + 0.05 * k), 2.2 - 0.5 * k);
      const tail = span(k, 0.88, 1);
      const lying = 0.07 * Math.sin(k * 6.6) - 0.9 * tail * tail * easeOut(span(after, 0, 0.12)) + 0.05 * Math.exp(-after * 10) * Math.sin(after * 55 - k * 9) * (after > 0 ? 1 : 0);
      const dragged = sink * 0.55 * Math.sin(k * 7 - t * 12);
      const a = aim + side * ((curled + (reared - curled) * cock) * (1 - whip) + (lying + dragged) * whip);
      if (i > 0) {
        x += (Math.cos(a) * len) / JOINTS;
        y += (Math.sin(a) * len) / JOINTS;
      }
      xs[i] = x;
      zs[i] = high * Math.pow(k, 0.75) * wide * 2.1;
      ys[i] = y - zs[i];
      // Normals point to the outer side of the bend, where the thorns are
      nx[i] = -Math.sin(a) * side;
      ny[i] = Math.cos(a) * side;
      const belly = 0.82 + 0.18 * Math.sin(Math.min(1, k * 2.6) * Math.PI);
      hs[i] = (wide / 2) * belly * Math.pow(1 - k, 0.56) * Math.sqrt(Math.min(1, 0.25 + k / 0.06)) * (0.55 + 0.45 * rise) * (1 + 0.5 * high * (0.35 + 0.65 * k) + squash) * (1 - sink * 0.35);
    }
  };

  /** A strip of the limb between two heights across it (-1..1), thinning out towards both its ends. */
  const strip = (ctx: CanvasRenderingContext2D, low: number, high: number, color: string, k0 = 0, k1 = 1, extra = 0): void => {
    const from = Math.round(k0 * JOINTS);
    const to = Math.round(k1 * JOINTS);
    ctx.beginPath();
    for (let i = from; i <= to; i++) ctx.lineTo(xs[i] + nx[i] * (hs[i] * high + extra), ys[i] + ny[i] * (hs[i] * high + extra));
    for (let i = to; i >= from; i--) {
      const s = k0 === 0 && k1 === 1 ? 1 : Math.sin(((i - from) / (to - from)) * Math.PI);
      const v = high + (low - high) * s;
      ctx.lineTo(xs[i] + nx[i] * (hs[i] * v - extra), ys[i] + ny[i] * (hs[i] * v - extra));
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  const thorn = (ctx: CanvasRenderingContext2D, k: number, face: number, size: number): void => {
    const i = Math.round(k * JOINTS);
    const h = hs[i];
    const tx = ny[i] * side; // along the limb, towards the tip
    const ty = -nx[i] * side;
    const bx = xs[i] + nx[i] * h * face * 0.82;
    const by = ys[i] + ny[i] * h * face * 0.82;
    const w = h * 0.36 * size + 1.5;
    const tall = h * 1.05 * size + 3;
    const px = bx + nx[i] * face * tall - tx * tall * 0.5;
    const py = by + ny[i] * face * tall - ty * tall * 0.5;
    const half = (from: number, to: number, color: string, grow: number): void => {
      ctx.beginPath();
      ctx.moveTo(bx + tx * (from * w - grow), by + ty * (from * w - grow));
      ctx.quadraticCurveTo(bx + nx[i] * face * tall * 0.45 + tx * from * w * 0.6, by + ny[i] * face * tall * 0.45 + ty * from * w * 0.6, px + nx[i] * face * grow * 2, py + ny[i] * face * grow * 2);
      ctx.quadraticCurveTo(bx + nx[i] * face * tall * 0.4 + tx * to * w * 0.9, by + ny[i] * face * tall * 0.4 + ty * to * w * 0.9, bx + tx * (to * w + grow), by + ty * (to * w + grow));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    half(-1, 1, INK, Math.max(1.4, wide * 0.022));
    half(-1, 1, SHADE, 0);
    half(0.05, 1, LIGHT, 0);
  };

  return (ctx, ms) => {
    const u = ms / contact;
    const end = contact + stay + back;
    const t = ms / 1000;
    const fade = 1 - span(ms, end - back * 0.35, end);
    const line = Math.max(1.6, wide * 0.028);

    // The table darkens while the limb is in the air
    const dark = 0.34 * span(u, 0, 0.3) * (1 - span(ms, contact + stay * 0.5, end));
    ctx.fillStyle = `rgba(6, 1, 6, ${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const since = (ms - contact) / 1000;
    if (since > 0) {
      const spread = easeOut(span(since, 0, 0.09));
      ctx.lineCap = ctx.lineJoin = 'round';
      glow(ctx, EMBER, (root.x + target.x) / 2, (root.y + target.y) / 2, dist * 0.7, dist * 0.7, 0.5 * (1 - span(since, 0, 0.5)));
      ctx.globalAlpha = fade;
      for (const [color, w] of [[INK, 0.2], [EMBER, 0.1], [HOT, 0.03]] as const) {
        if (color === HOT) ctx.globalAlpha = fade * (1 - span(since, 0.1, 0.5));
        ctx.strokeStyle = color;
        ctx.lineWidth = wide * w * spread;
        trace(ctx, split, false);
        ctx.stroke();
        ctx.lineWidth = wide * w * 0.55 * spread;
        for (const rib of ribs) {
          trace(ctx, rib, false);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    rootBreak(ctx, t, fade);
    hitBreak(ctx, (ms - contact) / 1000, fade);
    const sprayK = ms / (contact * 0.75);
    if (sprayK < 1) spray(ctx, root.x, root.y, sprayK);

    pose(ms);
    // Its shadow stays on the table while the limb is in the air
    ctx.globalAlpha = 0.42;
    for (let i = 0; i <= JOINTS; i++) ys[i] += zs[i] * 1.35 + wide * 0.09;
    strip(ctx, -0.9, 0.9, '#04000a');
    ctx.globalAlpha = 1;

    // The path it swept through, a broad crescent behind the falling limb
    const rush = Math.sin(Math.PI * span(u, 0.83, 1.06));
    if (rush > 0) {
      pose(ms);
      const nowX = Float32Array.from(xs);
      const nowY = Float32Array.from(ys);
      const start = Math.round(JOINTS * 0.25);
      for (const [ago, color, alpha] of [[0.1, '#8c1226', 0.45], [0.055, EMBER, 0.6], [0.025, HOT, 0.55]] as const) {
        pose(ms - contact * ago);
        ctx.beginPath();
        for (let i = start; i <= JOINTS; i++) ctx.lineTo(nowX[i], nowY[i]);
        for (let i = JOINTS; i >= start; i--) {
          const w = Math.pow((i - start) / (JOINTS - start), 0.7);
          ctx.lineTo(nowX[i] + (xs[i] - nowX[i]) * w, nowY[i] + (ys[i] - nowY[i]) * w);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * rush;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    pose(ms);
    for (const d of dust) {
      const life = since / d.life;
      if (life <= 0 || life >= 1) continue;
      const out = d.face * (wide * 0.35 + d.far * easeOut(life));
      const r = d.size * (0.6 + easeOut(life)) * (1 - life * life);
      ctx.fillStyle = d.color;
      // A low cloud of three lobes, rolling away from the limb
      const cx = d.at.x - (dy / dist) * out;
      const cy = d.at.y + (dx / dist) * out - r * 0.5;
      ctx.beginPath();
      for (const [shift, size] of [[-0.9, 0.7], [0, 1], [0.95, 0.6]]) {
        const lx = cx + (dx / dist) * r * shift + d.turn * r * shift;
        const ly = cy + (dy / dist) * r * shift;
        ctx.moveTo(lx + r * size, ly);
        ctx.arc(lx, ly, r * size, 0, TAU);
      }
      ctx.fill();
    }

    for (let i = 0; i < 6; i++) thorn(ctx, 0.14 + i * 0.13, -1, 0.5);
    strip(ctx, -1, 1, INK, 0, 1, line);
    for (let i = 0; i < 10; i++) thorn(ctx, 0.07 + i * 0.088, 1, i % 2 ? 0.75 : 1.1);
    strip(ctx, -1, 1, SKIN);
    strip(ctx, -0.98, -0.3, SHADE);
    strip(ctx, 0.5, 0.92, LIGHT, 0.04, 0.96);
    // Folds across the skin
    ctx.strokeStyle = SHADE;
    ctx.lineCap = 'round';
    for (let i = 3; i < JOINTS - 6; i += 2) {
      const h = hs[i];
      const j = i + 1;
      ctx.lineWidth = Math.max(0.8, h * 0.07);
      ctx.beginPath();
      ctx.moveTo(xs[i] + nx[i] * h * 0.86, ys[i] + ny[i] * h * 0.86);
      ctx.quadraticCurveTo(xs[j] + nx[j] * h * 0.3, ys[j] + ny[j] * h * 0.3, xs[i] - nx[i] * h * 0.4, ys[i] - ny[i] * h * 0.4);
      ctx.stroke();
    }
    strip(ctx, 0.7, 0.84, GLINT, 0.1, 0.42);
    strip(ctx, 0.72, 0.84, GLINT, 0.5, 0.74);

    // Light runs through the veins to the tip and flares as it lands
    const flare = Math.max(span(u, 0.5, 0.95) * 0.8, 1 - span(ms, contact, contact + 350)) * (u < 1.5 ? 1 : 0.6);
    for (const [color, w, alpha] of [[EMBER, 0.13, 0.35], ['#ff4a40', 0.055, 1], [HOT, 0.022, 0.5 + 0.5 * flare]] as const) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      for (let s = 1; s < vein.length; s++) {
        if (s % 7 === 5) continue; // broken, not a cable
        const i = Math.round((0.03 + (s - 1) * 0.049) * JOINTS);
        const j = Math.round((0.03 + s * 0.049) * JOINTS);
        ctx.lineWidth = Math.max(0.7, hs[i] * w * (0.8 + 0.9 * flare));
        ctx.beginPath();
        ctx.moveTo(xs[i] + nx[i] * hs[i] * vein[s - 1], ys[i] + ny[i] * hs[i] * vein[s - 1]);
        ctx.lineTo(xs[j] + nx[j] * hs[j] * vein[s], ys[j] + ny[j] * hs[j] * vein[s]);
        ctx.stroke();
        if (s % 3 === 0) {
          // A twig off the main vein
          const v = vein[s] + (vein[s] > 0.12 ? 0.34 : -0.34);
          const e = Math.min(JOINTS, j + 2);
          ctx.lineWidth *= 0.6;
          ctx.beginPath();
          ctx.moveTo(xs[j] + nx[j] * hs[j] * vein[s], ys[j] + ny[j] * hs[j] * vein[s]);
          ctx.lineTo(xs[e] + nx[e] * hs[e] * v, ys[e] + ny[e] * hs[e] * v);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // Red eyes along the shaded side, as in his portrait; they open as the limb rears up
    const awake = easeOut(span(u, 0.3, 0.6)) * (1 - span(ms, contact + stay, end) * 0.8);
    if (awake > 0.05) {
      for (const e of eyes) {
        const i = Math.round(e.k * JOINTS);
        const size = hs[i] * 0.34 * e.size;
        ctx.save();
        ctx.translate(xs[i] + nx[i] * hs[i] * e.v, ys[i] + ny[i] * hs[i] * e.v);
        ctx.rotate(Math.atan2(-nx[i] * side, ny[i] * side));
        for (const [color, grow] of [[INK, 1.35], [EMBER, 1], [HOT, 0.42]] as const) {
          const w = size * grow;
          const h = size * 0.75 * grow * awake;
          ctx.beginPath();
          ctx.moveTo(-w, 0);
          ctx.quadraticCurveTo(0, -h, w, 0);
          ctx.quadraticCurveTo(0, h, -w, 0);
          ctx.fillStyle = color;
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // The front lip of the hole hides where the limb comes out
    glow(ctx, EMBER, root.x, root.y, wide * 0.8, wide * 0.5, 0.7 * fade);
    const mid = Math.round(JOINTS * 0.2);
    rootBreak(ctx, t, fade, Math.atan2(ys[mid] - root.y, xs[mid] - root.x));
  };
}
