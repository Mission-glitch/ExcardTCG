// Shared drawing kit for the card pictures. A picture is a list of layers; paint.js gives each one light and texture.
// Canvas: 432 x 576. Keep faces near y 150-210: the table shows only the upper-middle band of a picture.

export type Mat = 'cloth' | 'silk' | 'leather' | 'steel' | 'gold' | 'skin' | 'bone' | 'wood' | 'stone' | 'paper' | 'hair' | 'fur' | 'glass' | 'shadow' | 'flesh';

/** One solid piece, drawn from back to front. */
export interface Layer {
  svg: string;
  m: Mat;
  /** Its own colour. Without it the material's usual colour is used. */
  color?: string;
  /** How round it looks: 6 = flat plate, 18 = body, 40 = big soft mass. */
  puff?: number;
  /** Lines pressed into it (folds, seams, engraving), as stroked paths. */
  fold?: string;
  /** Lines that catch the light. */
  shine?: string;
}

export interface Palette {
  /** Sky from top to bottom. */
  sky: [string, string, string];
  glow: string;
  light: string;
  dark: string;
}

export interface Scene {
  pal: Palette;
  /** Far background, slightly out of focus. */
  far?: string;
  /** Closer background, sharp but hazy. */
  near?: string;
  /** Shining things behind the figure (moon, rune circle, portal). */
  behind?: string;
  layers: Layer[];
  /** Shining things in front (eyes, flames, sparks). They glow. */
  front?: string;
  /** Where the main light stands. Default is behind the head, up and left. */
  light?: [number, number];
  /** 0 = clear, 1 = thick mist around the feet. Default 0.6. */
  mist?: number;
  /** Rising sparks: 0 = none, 1 = many. Default 0.5. */
  embers?: number;
}

export const W = 432;
export const H = 576;

export const p = (d: string, extra = ''): string => `<path d="${d}" ${extra}/>`;
export const c = (x: number, y: number, r: number, extra = ''): string => `<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;
export const e = (x: number, y: number, rx: number, ry: number, extra = ''): string => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${extra}/>`;
export const g = (inner: string, t: string): string => `<g transform="${t}">${inner}</g>`;
/** A stroked line. In a solid layer leave the colour out. */
export const line = (d: string, w = 3, color = '#fff'): string =>
  p(d, `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);

/** A tapered arm, leg, horn or handle through any number of [x, y, half-width] points. */
export function limb(...pts: [number, number, number][]): string {
  const out: string[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1, r1] = pts[i];
    const [x2, y2, r2] = pts[i + 1];
    const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    const q = (x: number, y: number, r: number, s: number) => `${(x + Math.cos(a) * r * s).toFixed(1)} ${(y + Math.sin(a) * r * s).toFixed(1)}`;
    out.push(p(`M${q(x1, y1, r1, 1)}L${q(x2, y2, r2, 1)}L${q(x2, y2, r2, -1)}L${q(x1, y1, r1, -1)}Z`));
  }
  return out.join('') + pts.map(([x, y, r]) => c(x, y, r)).join('');
}

/** A fold in cloth: a long blade shape, thin at both ends. bend pushes its middle sideways, w is the widest part. Use in `fold` or `shine`. */
export function crease(x1: number, y1: number, x2: number, y2: number, bend = 0, w = 7): string {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const at = (d: number) => `${(mx + nx * d * 2).toFixed(1)} ${(my + ny * d * 2).toFixed(1)}`;
  return p(`M${x1} ${y1}Q${at(bend / 2 + w / 2)} ${x2} ${y2}Q${at(bend / 2 - w / 2)} ${x1} ${y1}Z`, 'fill="#fff"');
}

/** A closed fist holding something; turn in degrees. */
export const fist = (x: number, y: number, s = 1, turn = 0): string =>
  g(p('M-13 -10C-14 -18 12 -20 14 -10L15 8C14 17 -11 18 -13 9Z') + p('M-15 -4C-22 -2 -20 10 -12 8Z'), `translate(${x} ${y}) rotate(${turn}) scale(${s})`);

/** Narrow glowing eyes. gap = distance from the middle, tilt > 0 looks angry. */
export const eyes = (x: number, y: number, color: string, gap = 13, size = 1, tilt = 12): string =>
  g(
    g(p('M-9 0C-4 -5 4 -5 9 0C4 3 -4 3 -9 0Z', `fill="${color}"`), `translate(${-gap} 0) rotate(${tilt}) scale(${size})`) +
      g(p('M-9 0C-4 -5 4 -5 9 0C4 3 -4 3 -9 0Z', `fill="${color}"`), `translate(${gap} 0) rotate(${-tilt}) scale(${size})`),
    `translate(${x} ${y})`
  );

export const star = (x: number, y: number, r: number, color: string): string => {
  const k = r * 0.13;
  return p(`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`, `fill="${color}"`);
};

export const flame = (x: number, y: number, s: number, outer: string, inner: string): string =>
  g(p('M0 0C-44 -14 -40 -64 -12 -92C-14 -66 0 -62 4 -84C6 -108 -4 -118 2 -140C40 -104 56 -30 0 0Z', `fill="${outer}"`) + p('M2 -4C-20 -14 -18 -38 -2 -56C2 -40 10 -44 12 -60C30 -34 24 -10 2 -4Z', `fill="${inner}"`), `translate(${x} ${y}) scale(${s})`);

export const move = (layers: Layer[], t: string): Layer[] =>
  layers.map((l) => ({ ...l, svg: g(l.svg, t), fold: l.fold && g(l.fold, t), shine: l.shine && g(l.shine, t) }));

/** Always the same random numbers for the same card. */
export function seeded(id: string): () => number {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5;
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };
}
