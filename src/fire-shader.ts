/**
 * Flames drawn by the graphics card. One small off-screen canvas serves every fire on the table:
 * each caller draws its picture here and copies it at once.
 */

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const COMMON = `
precision highp float;
uniform vec2 uSize;    // size of the picture in page pixels
uniform float uScale;  // picture pixels per page pixel
uniform float uTime;
uniform float uLevel;  // 0..1, how close to losing
uniform float uReach;  // 0..1, how far the fire has run from the Leader
uniform float uBlast;  // 0..1, progress of an effect that ends
uniform vec3 uColor;   // colour of the card behind a blow
uniform float uSeed;
uniform sampler2D uNoise;
uniform sampler2D uArt;

// Ready-made random dots; the graphics card blends between them for free
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(uNoise, (i + f + 0.5) / 256.0).r;
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
// Dark red, orange, yellow, nearly white
vec3 ramp(float h) {
  vec3 c = mix(vec3(0.32, 0.02, 0.0), vec3(0.95, 0.2, 0.02), smoothstep(0.0, 0.38, h));
  c = mix(c, vec3(1.0, 0.58, 0.1), smoothstep(0.32, 0.68, h));
  return mix(c, vec3(1.0, 0.93, 0.68), smoothstep(0.68, 1.05, h));
}
`;

/** The fire that stays on the mat: flat painted colours streaming past at a slant, like a drawn animation background. */
const MAT_FRAG = `${COMMON}
// Streaks pointed at both ends, flying along s in lanes. Distance in page pixels, above 0 inside.
float streaks(float s, float n, float lane, float len, float speed, float some, float seed) {
  float row = floor(n / lane);
  float r1 = noise(vec2(row * 7.0 + seed, seed * 3.0));
  float along = s / (len * (0.6 + 0.8 * r1)) - uTime * speed * (0.7 + 0.6 * r1) + r1 * 37.0;
  float cell = floor(along);
  float r2 = noise(vec2(cell * 5.0 + seed, row * 11.0 + seed));
  float r3 = noise(vec2(cell * 3.0 + 40.0, row * 5.0 + seed));
  float x = along - cell;
  // Thickest near the front, with a long thin tail
  float taper = 6.75 * x * x * (1.0 - x);
  float bow = (r3 - 0.5) * 0.5 * sin(x * 3.1416);
  float off = (n / lane - row - 0.5 + (r2 - 0.5) * 0.25 + bow * 0.4) * lane;
  // Sinks below 0 at both ends, so neither the outline nor the glow is ever cut off
  float ends = 1.0 - smoothstep(0.0, 0.12, x) * (1.0 - smoothstep(0.93, 1.0, x));
  return mix(-60.0, lane * (0.05 + 0.2 * r3) * taper - abs(off) - 4.5 * (1.0 - taper) - 60.0 * ends * ends * ends, step(1.0 - some, r2));
}

void main() {
  vec2 p = gl_FragCoord.xy / uScale; // from the bottom left, in page pixels
  float inset = 14.0;
  vec2 q = p - inset;
  vec2 size = uSize - inset * 2.0;
  float side = min(q.x, size.x - q.x);
  float px = 0.8 / uScale;

  // s runs with the fire, up and to the right; n across it
  float s = dot(p, vec2(0.8, 0.6));
  float n = dot(p, vec2(-0.6, 0.8));
  float bend = fbm(vec2(s * 0.0045 - uTime * 0.3, n * 0.011) + uSeed) - 0.47;
  float m = n + bend * 70.0;

  // The fire runs out from the Leader with a torn front
  vec2 c = (p - uSize * 0.5) / (uSize * 0.5);
  float front = uReach * 1.8 - length(c * vec2(1.0, 0.85)) - fbm(vec2(s * 0.006, m * 0.03) + uSeed) * 0.5;
  float lit = smoothstep(0.0, 0.03, front);

  // Where it burns: thick along the bottom and the sides, open in the middle where the cards are
  float place = 0.3 * exp(-max(q.y, 0.0) / (size.y * 0.2)) + 0.2 * exp(-max(side, 0.0) / 70.0);
  place += 0.07 * smoothstep(0.35, 1.0, (q.x / size.x) * (1.0 - q.y / size.y));
  float big = fbm(vec2(s * 0.0044 - uTime * 0.5, m * 0.019) + uSeed);
  float hook = fbm(vec2(s * 0.013 - uTime * 0.85, m * 0.042) + 60.0);
  float f = big + (hook - 0.47) * 0.42 + place - 0.07 + 0.12 * (uLevel - 0.5);

  // Scorched table under it, then red, orange and yellow, each with a drawn edge
  float soft = 0.008;
  float scorch = lit * (0.42 + 0.2 * uLevel);
  vec3 col = mix(vec3(0.06, 0.035, 0.075), vec3(0.24, 0.015, 0.03), smoothstep(0.35, 0.55, f)) * scorch;
  float a = scorch;
  float warm = smoothstep(0.36, 0.62, f) * lit;
  col += vec3(0.42, 0.05, 0.01) * warm * 0.3;
  float red = smoothstep(0.55 - soft, 0.55 + soft, f) * lit;
  col = mix(col, mix(vec3(0.5, 0.035, 0.03), vec3(0.72, 0.09, 0.03), smoothstep(0.55, 0.64, f)), red * 0.92);
  float orange = smoothstep(0.64 - soft, 0.64 + soft, f) * lit;
  col = mix(col, mix(vec3(0.98, 0.22, 0.0), vec3(1.0, 0.47, 0.03), smoothstep(0.64, 0.84, f)), orange);
  // Dark splinters lying across the bright parts
  float dark = streaks(s, m + 13.0, 34.0, 190.0, 0.32, 0.3, 21.0);
  float splinter = smoothstep(-px, px, dark) * orange;
  col = mix(col, vec3(0.2, 0.01, 0.03), splinter * 0.85);
  float yellow = smoothstep(0.835 - soft, 0.835 + soft, f + (hook - 0.47) * 0.35) * lit * (1.0 - splinter);
  col = mix(col, vec3(1.0, 0.86, 0.2), yellow);
  a = max(a, max(red * 0.9, orange));

  // Bright streaks racing over everything
  float d1 = streaks(s, m, 46.0, 330.0, 0.62, 0.05 + 0.14 * uLevel, 3.0);
  float d2 = streaks(s, m + 7.0, 19.0, 150.0, 1.05, 0.05 + 0.11 * uLevel, 9.0);
  float d = max(d1, d2);
  float lines = smoothstep(0.0, 0.06, front);
  col += vec3(1.0, 0.24, 0.02) * (exp(min(d1, 0.0) * 0.15) * 0.42 + exp(min(d2, 0.0) * 0.45) * 0.3) * lines;
  float rim = smoothstep(-2.6 - px, -2.6 + px, d) * lines;
  float core = smoothstep(-px, px, d) * lines;
  col = mix(col, vec3(1.0, 0.36, 0.02), rim);
  col = mix(col, mix(vec3(1.0, 0.72, 0.1), vec3(1.0, 0.95, 0.32), smoothstep(0.0, 5.0, d)), core);
  a = max(a, rim);

  // White-hot edge while the fire is still running outwards
  float edge = lit * (1.0 - smoothstep(0.03, 0.16, front)) * (1.0 - smoothstep(0.7, 1.0, uReach));
  col = mix(col, vec3(1.0, 0.93, 0.7), edge);
  a = max(a, edge);

  // Licks a little over the border of the half, never in a straight line
  float border = min(side, min(q.y, size.y - q.y)) + inset * (0.95 - 1.5 * smoothstep(0.3, 0.7, hook));
  float keep = smoothstep(-px, px * 2.0, border);
  gl_FragColor = vec4(min(col, 1.0), clamp(a, 0.0, 1.0)) * keep * smoothstep(0.0, 0.3, uLevel);
}`;

/** The ring of fire when Falsion starts: painted billows around a white-hot middle, whirling out into dark claws. */
const BLAST_FRAG = `${COMMON}
// fbm around a circle: turn = 0..1 once around, meeting itself without a seam
float around(float turn, float times, float y) {
  float x = turn * times;
  return mix(fbm(vec2(x, y)), fbm(vec2(x - times, y)), smoothstep(0.8, 1.0, turn));
}
// Round puffs: 1 in the middle of each, 0 between them
float puffs(vec2 p) {
  vec2 i = floor(p), f = p - i;
  float near = 2.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 at = o + 0.15 + 0.7 * vec2(noise(i + o), noise(i + o + 71.0)) - f;
    near = min(near, dot(at, at));
  }
  return clamp(1.0 - near, 0.0, 1.0);
}
vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }

// One sheet of the whirl. Above 0 is paint; it gets higher towards the middle of the band.
float whirl(vec2 c, float r, float mid, float wide, float turnBy, float seed, float torn) {
  vec2 v = spun(c, turnBy - 2.1 * log(r + 0.12)); // arms trail behind the turning
  float turn = atan(v.y, v.x) / 6.28318 + 0.5;
  float arms = around(turn, 4.0, r * 3.4 + seed);
  float tears = around(turn, 5.0, r * 12.0 + seed + 20.0); // long thin rips along the turning
  float band = 1.0 - abs(r - mid - (arms - 0.47) * 0.34) / wide;
  return band * 0.7 + (arms - 0.47) * 2.0 + (tears - 0.47) * 1.3 * smoothstep(mid - 0.05, mid + 0.2, r) - torn;
}

void main() {
  vec2 p = gl_FragCoord.xy / uScale;
  vec2 c = (p - uSize * 0.5) / (uSize.y * 0.5);
  c.x *= 0.86;
  float t = uBlast;
  float grow = 1.0 - pow(1.0 - t, 4.0);
  float r = length(c);
  float mid = 0.08 + 0.5 * grow + 0.05 * t;
  float spin = 1.5 * (1.0 - pow(1.0 - t, 2.0)) + uSeed;
  float torn = 1.05 * smoothstep(0.42, 1.12, t);
  float soft = 0.03;

  vec2 cloud = spun(c, spin * 0.8) * 5.2 / (0.45 + grow * 0.75);
  float puff = puffs(cloud + uSeed) * 0.65 + puffs(cloud * 1.9 + 9.0) * 0.35;

  // Pale smoke behind, then the dark whirl
  float ghost = whirl(c, r, mid + 0.14, 0.26, spin * 0.8 + 0.5, uSeed + 5.0, torn + 0.42);
  float f = whirl(c, r, mid + 0.06, 0.36, spin, uSeed, torn + 0.06);
  // Round bites out of the outer edge
  vec2 swept = spun(c, spin - 2.1 * log(r + 0.12));
  float bite = smoothstep(0.72, 0.9, puffs(swept * vec2(3.4, 4.6) / (0.5 + grow * 0.6) + 31.0)) * smoothstep(mid - 0.02, mid + 0.16, r);
  f -= bite * 0.75;
  // The outer edge is a row of claws of uneven length, all swept the same way
  float claw = (atan(swept.y, swept.x) / 6.28318 + 0.5) * 8.0;
  float which = floor(claw), along = claw - which;
  float reach = 0.09 + (0.14 + 0.46 * noise(vec2(which * 3.0 + floor(uSeed), 5.0))) * pow(along, 1.8) * (0.4 + 0.6 * grow);
  f = min(f + 0.3 * (1.0 - bite), (mid + reach - r) * 3.5);
  f -= torn * 0.25;
  float g = smoothstep(-soft, soft, ghost) * 0.5;
  vec3 col = vec3(0.42, 0.13, 0.17) * g;
  float a = g;
  float on = smoothstep(-soft, soft, f);

  // Hotter towards the middle, laid on in steps along the puffs
  float heat = clamp(1.05 - (r - mid + 0.2) * 2.7, 0.0, 1.4) + (puff - 0.55) * 0.75 + f * 0.12 - 0.42 * smoothstep(0.25, 0.9, t);
  vec3 paint = mix(vec3(0.2, 0.015, 0.035), vec3(0.45, 0.03, 0.05), smoothstep(0.02, 0.2, heat));
  paint = mix(paint, vec3(0.82, 0.09, 0.07), smoothstep(0.28, 0.34, heat));
  paint = mix(paint, vec3(1.0, 0.33, 0.2), smoothstep(0.52, 0.58, heat));
  paint = mix(paint, vec3(1.0, 0.64, 0.46), smoothstep(0.76, 0.82, heat));
  paint = mix(paint, vec3(1.0, 0.93, 0.85), smoothstep(0.98, 1.06, heat));
  col = mix(col, paint, on);
  a = max(a, on);
  // Glowing hairlines where the sheets tear
  float hair = exp(-abs(f - 0.05) * 38.0) * on * (1.0 - smoothstep(0.55, 0.95, t));
  col += vec3(0.9, 0.22, 0.12) * hair * 0.7;

  // The white heart fills the ring first, then opens from the middle
  float heart = (mid - 0.02 - r) + (puff - 0.5) * 0.16;
  float open = smoothstep(0.1, 0.5, t);
  float fill = smoothstep(-0.01, 0.03, heart) * (1.0 - smoothstep(0.0, 0.05, open * (mid + 0.12) - r + (puff - 0.5) * 0.2 * step(0.01, open)));
  vec3 white = mix(vec3(1.0, 0.55, 0.36), vec3(1.0, 0.97, 0.92), smoothstep(0.02, 0.12, heart));
  col = mix(col, white, fill * (1.0 - on * 0.55 * smoothstep(0.0, 0.3, t)));
  a = max(a, fill);

  // Light thrown over the table
  col += vec3(1.0, 0.26, 0.12) * exp(-pow(max(r - mid, 0.0) * 3.2, 2.0)) * 0.4 * (1.0 - smoothstep(0.1, 0.8, t));
  col += vec3(1.0, 0.8, 0.65) * exp(-r * r * 5.0) * pow(1.0 - min(t * 4.0, 1.0), 2.0);

  vec2 e = abs(p / uSize - 0.5) * 2.0;
  float keep = 1.0 - smoothstep(0.86, 1.0, max(e.x, e.y));
  gl_FragColor = vec4(min(col, 1.0), clamp(a, 0.0, 1.0)) * keep * (1.0 - smoothstep(0.9, 1.0, t));
}`;

/** A destroyed card burns away from the bottom. uLevel = its art is available. The picture is the card with a margin of uReach page pixels. */
const BURN_FRAG = `${COMMON}
void main() {
  vec2 p = gl_FragCoord.xy / uScale;
  vec2 half_ = uSize * 0.5 - uReach;
  vec2 c = p - uSize * 0.5;
  vec2 edge = abs(c) - half_ + 8.0;
  float card = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - 8.0;
  float n = fbm(p * 0.028 + uSeed) * 0.7 + fbm(p * 0.09 + uSeed) * 0.3;
  float left = (n - 0.5) * 0.75 + 0.62 * (0.5 + 0.5 * c.y / half_.y) + 0.3 - uBlast * 1.35; // what is still there
  float inside = 1.0 - smoothstep(-1.0, 1.0, card);
  float paper = smoothstep(0.0, 0.02, left) * inside;
  float line = (1.0 - smoothstep(0.0, 0.09, left)) * paper;
  float halo = exp(-abs(left) * 16.0) * exp(-max(card, 0.0) * 0.12) * (1.0 - smoothstep(0.75, 1.0, uBlast));
  vec3 hot = mix(uColor, vec3(1.0, 0.72, 0.36), 0.6);
  vec3 art = mix(uColor * 0.3, texture2D(uArt, clamp(c / half_ * 0.5 + 0.5, 0.0, 1.0)).rgb, uLevel);
  float char_ = smoothstep(0.32, 0.04, left); // paper darkens before it goes
  vec3 col = mix(art * (1.0 - 0.25 * uBlast), art * vec3(0.3, 0.12, 0.08), char_) * paper;
  col += hot * line * 1.1 + vec3(1.0, 0.92, 0.75) * pow(line, 3.0) + hot * halo * 0.55;
  col += vec3(1.0) * paper * pow(1.0 - min(uBlast * 6.0, 1.0), 2.0) * 0.55;
  gl_FragColor = vec4(min(col, 1.0), paper * 0.94);
}`;

/** A card settles on the table: a breath of coloured mist rolls out from under it. uLevel = how big the card is. The picture is the card with a margin of uReach page pixels. */
const LAND_FRAG = `${COMMON}
void main() {
  vec2 c = gl_FragCoord.xy / uScale - uSize * 0.5;
  vec2 half_ = uSize * 0.5 - uReach;
  // Distance from the card, with corners so round that the mist never shows a frame
  float soft = min(half_.x, half_.y) * 0.9;
  vec2 e = abs(c) - half_ + soft;
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - soft;
  vec2 tight = abs(c) - half_ + 7.0;
  float card = length(max(tight, 0.0)) + min(max(tight.x, tight.y), 0.0) - 7.0;
  vec2 away = normalize(c / half_ + 0.0001);
  float t = uBlast;
  float grow = 1.0 - pow(1.0 - t, 3.2);
  float far = uReach * (0.2 + 0.52 * grow);
  float u = d / uReach;

  // The mist is carried outwards while it curls
  vec2 w = (c - away * uReach * 0.55 * grow) * 0.0125 * mix(1.25, 0.8, uLevel) + uSeed;
  vec2 curl = vec2(fbm(w * 1.1 + vec2(t * 0.7, 0.0)), fbm(w * 1.1 + 23.0 - vec2(0.0, t * 0.6))) - 0.5;
  float n = fbm(w * 1.5 + curl * 2.6);
  float silk = 1.0 - abs(fbm(w * 1.2 - curl * 3.0 + 9.0) * 2.0 - 0.95) * 2.4;
  // Some sides reach further than others, so the edge is a tide and not a ring
  float tide = far * (0.5 + 1.05 * smoothstep(0.2, 0.75, fbm(away * 1.15 + w * 0.16 + 41.0)));
  float k = d / max(tide, uReach * 0.26);
  float behind = smoothstep(-0.25, 0.55, k + (n - 0.5) * 0.5);        // hollow near the card once it has left
  float body = (1.0 - smoothstep(0.35, 1.15, k + (0.5 - n) * 1.5)) * mix(1.0, behind, 0.75 * smoothstep(0.1, 0.6, t));
  float fade = pow(1.0 - t, 1.5);
  float crest = exp(-pow((k - 0.78 + (n - 0.5) * 1.1) * 3.0, 2.0)) * (0.45 + 0.75 * max(silk, 0.0));
  float outside = smoothstep(-5.0, 4.0, card);
  float mist = body * (0.3 + 0.7 * n + 0.35 * max(silk, 0.0)) * fade * outside;
  float heat = crest * fade * (1.0 - 0.5 * t) * outside;
  vec3 deep = uColor * 0.55;
  vec3 col = mix(deep, uColor, clamp(n * 1.3 + silk * 0.3, 0.0, 1.0)) * mist * mix(0.75, 1.0, uLevel);
  col += mix(uColor, vec3(1.0), 0.65 * smoothstep(0.35, 0.9, heat)) * heat * heat * mix(0.75, 0.95, uLevel);

  // Light squeezed out from under the edge at the moment of contact
  float press = pow(1.0 - min(t * 3.4, 1.0), 2.0);
  float line = exp(-abs(card) * 0.32);
  float under = exp(-max(card, 0.0) / (uReach * 0.16)) * outside;
  col += mix(uColor, vec3(1.0), 0.7) * line * press + mix(uColor, vec3(1.0), 0.2) * under * press * 0.75;
  float inside = 1.0 - smoothstep(-2.0, 1.0, card);
  col += mix(uColor, vec3(1.0), 0.6) * inside * pow(1.0 - min(t * 6.0, 1.0), 2.0) * mix(0.25, 0.5, uLevel);

  float keep = 1.0 - smoothstep(0.72, 0.98, u);
  gl_FragColor = vec4(min(col, 1.0), clamp(mist * 0.4, 0.0, 1.0)) * keep;
}`;

const UNIFORMS = ['uSize', 'uScale', 'uTime', 'uLevel', 'uReach', 'uBlast', 'uSeed', 'uColor'] as const;

/** Flames on the mat, the Falsion fireball, a destroyed card, a card settling on the table. */
export type FireKind = 'mat' | 'blast' | 'burn' | 'land';
const FRAGS: Record<FireKind, string> = { mat: MAT_FRAG, blast: BLAST_FRAG, burn: BURN_FRAG, land: LAND_FRAG };
const KINDS = Object.keys(FRAGS) as FireKind[];

export interface FirePicture {
  kind: FireKind;
  /** 0..1, for effects that end. */
  progress?: number;
  /** '#rrggbb', for 'burn' and 'land'. */
  color?: string;
  /** The card's own picture, for 'burn'. */
  art?: HTMLCanvasElement | null;
  /** Page pixels. */
  w: number;
  h: number;
  /** Picture pixels per page pixel; flames are soft, so well under 1 is enough. */
  scale: number;
  time: number;
  level: number;
  reach: number;
  seed: number;
}

interface Program {
  program: WebGLProgram;
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
}

interface Painter {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  programs: Record<FireKind, Program>;
  artShown: HTMLCanvasElement | null;
}

// Preparing the programs can take a second, so it happens ahead of time and nobody waits for it
let painter: Painter | null = null;
let state: 'idle' | 'preparing' | 'ready' | 'unavailable' = 'idle';

function startProgram(gl: WebGLRenderingContext, frag: string): WebGLProgram {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  return program;
}

function makeNoise(gl: WebGLRenderingContext): void {
  const dots = new Uint8Array(256 * 256);
  for (let i = 0; i < dots.length; i++) dots[i] = Math.random() * 256;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, dots);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}

/** Get the flames ready in the background. Safe to call often. */
export function prepareFire(): void {
  if (state !== 'idle') return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) {
    state = 'unavailable';
    return;
  }
  state = 'preparing';
  canvas.addEventListener('webglcontextlost', () => {
    painter = null;
    state = 'idle';
  });
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const programs = KINDS.map((kind) => startProgram(gl, FRAGS[kind]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  makeNoise(gl);

  const finish = (): void => {
    if (gl.isContextLost()) return;
    // Asking for the result before it is there would freeze the page
    if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      setTimeout(finish, 60);
      return;
    }
    const failed = programs.find((p) => !gl.getProgramParameter(p, gl.LINK_STATUS));
    if (failed) {
      console.warn('Falsion fire: using simple flames', gl.getProgramInfoLog(failed));
      state = 'unavailable';
      return;
    }
    const ready = KINDS.map((kind, i) => {
      const at = Object.fromEntries(UNIFORMS.map((u) => [u, gl.getUniformLocation(programs[i], u)])) as Program['at'];
      return [kind, { program: programs[i], at }];
    });
    gl.activeTexture(gl.TEXTURE1); // stays the active one: only the art ever changes
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
    for (const program of programs) {
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program, 'uArt'), 1);
    }
    painter = { artShown: null, canvas, gl, programs: Object.fromEntries(ready) as Painter['programs'] };
    state = 'ready';
    // The first drawing is slow too, so do it now on a tiny picture
    const tiny = document.createElement('canvas').getContext('2d')!;
    const pic = { w: 8, h: 8, scale: 1, time: 0, level: 1, reach: 1, seed: 1 };
    for (const kind of KINDS) drawFire(tiny, { ...pic, kind, progress: 0.5 }, 0, 0);
  };
  setTimeout(finish, 60);
}

/** Draws into `ctx` at (x, y). False when not ready or not possible here, so the caller can draw something simpler. */
export function drawFire(ctx: CanvasRenderingContext2D, pic: FirePicture, x: number, y: number): boolean {
  if (!painter) {
    prepareFire();
    return false;
  }
  const { canvas, gl } = painter;
  const { program, at } = painter.programs[pic.kind];
  gl.useProgram(program);
  const pw = Math.max(1, Math.round(pic.w * pic.scale));
  const ph = Math.max(1, Math.round(pic.h * pic.scale));
  // Only ever grows: two fires of different size must not make it reallocate twice a frame
  if (canvas.width < pw) canvas.width = pw;
  if (canvas.height < ph) canvas.height = ph;
  if (pic.art && pic.art !== painter.artShown) {
    painter.artShown = pic.art;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic.art);
    // Card sizes are not powers of two
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.viewport(0, 0, pw, ph);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(at.uSize, pic.w, pic.h);
  gl.uniform1f(at.uScale, pic.scale);
  gl.uniform1f(at.uTime, pic.time % 600);
  gl.uniform1f(at.uLevel, pic.level);
  gl.uniform1f(at.uReach, pic.reach);
  gl.uniform1f(at.uBlast, pic.progress ?? 0);
  const rgb = parseInt((pic.color ?? '#ffffff').slice(1, 7), 16);
  gl.uniform3f(at.uColor, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
  gl.uniform1f(at.uSeed, pic.seed);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(canvas, 0, canvas.height - ph, pw, ph, x, y, pic.w, pic.h);
  return true;
}
