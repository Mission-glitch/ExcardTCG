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
uniform float uAim;    // direction of a blow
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

/** The fire that stays on the mat. */
const MAT_FRAG = `${COMMON}
// Tongues standing on a line: up = height above it, tall = how high they climb
float tongues(float x, float up, float tall, float seed) {
  float sway = (noise(vec2(x * 0.012 + seed, uTime * 0.9)) - 0.5) * up * 0.7;
  vec2 q = vec2((x + sway) * 0.03 + seed * 7.0, up * 0.012 - uTime * 1.7);
  float n = fbm(q + vec2(fbm(q * 1.7) * 0.9, 0.0));
  float gust = 0.55 + 0.9 * noise(vec2(x * 0.009 + seed * 3.0, uTime * 0.45));
  float k = max(up, 0.0) / (tall * gust);
  return (n * 1.75 + 0.12 - k * 1.25) * smoothstep(-9.0, 5.0, up);
}

// Small fires here and there behind a row of cards: ragged at the foot, with gaps that wander
float patches(float x, float up, float tall, float seed) {
  float foot = (fbm(vec2(x * 0.022 + seed, uTime * 0.12)) - 0.5) * 60.0;
  float here = smoothstep(0.4, 0.66, noise(vec2(x * 0.011 + seed * 5.0, uTime * 0.1)));
  float u = up - foot;
  return tongues(x, u + 6.0, tall, seed) * here * smoothstep(-16.0, 16.0, u);
}

void main() {
  vec2 p = gl_FragCoord.xy / uScale; // from the bottom left, in page pixels
  vec3 col = vec3(0.0);
  float a = 0.0;

  {
    vec2 c = (p - uSize * 0.5) / (uSize * 0.5);
    float edge = fbm(p * 0.02 + uSeed) * 0.34;
    float front = uReach * 1.75 - length(c * vec2(1.0, 0.85)) - edge;
    float lit = smoothstep(0.0, 0.12, front);

    // Burning rim of the half: tall at the bottom, climbing both sides, low behind the two upper rows
    float inset = 14.0;
    float x = p.x, y = p.y - inset;
    float side = min(p.x - inset, uSize.x - inset - p.x);
    float f = tongues(x, y, mix(62.0, 118.0, uLevel), 1.0);
    float wall = 1.0 - smoothstep(4.0, mix(30.0, 54.0, uLevel), side + (fbm(vec2(p.x * 0.03, p.y * 0.018 - uTime * 1.1)) - 0.5) * 46.0);
    float climb = fbm(vec2(p.x * 0.05, p.y * 0.016 - uTime * 1.5)) * 1.5 * wall * smoothstep(-12.0, 6.0, side) * smoothstep(-9.0, 5.0, y);
    f = max(f, climb * (0.62 + 0.38 * uLevel) * (1.0 - 0.45 * p.y / uSize.y));
    f = max(f, patches(x, y - uSize.y * 0.31, mix(24.0, 56.0, uLevel), 4.0) * mix(0.62, 0.78, uLevel));
    f = max(f, patches(x, y - uSize.y * 0.64, mix(18.0, 48.0, uLevel), 9.0) * mix(0.55, 0.72, uLevel));
    float body = smoothstep(0.2, 0.52, f) * lit;
    col += ramp((f - 0.24) * 1.35 + 0.1 * uLevel) * body;
    a = max(a, body * 0.9);

    // Embers glowing in cracks of the scorched mat
    float inside = smoothstep(-6.0, 10.0, min(side, min(y, uSize.y - inset - p.y)));
    float vein = 1.0 - abs(fbm(p * 0.019 + uSeed) * 2.0 - 0.95) * 14.0;
    float pulse = 0.45 + 0.55 * noise(vec2(p.x * 0.012, p.y * 0.012 - uTime * 0.35));
    float ember = smoothstep(0.1, 1.0, vein) * pulse * lit * inside * (0.12 + 0.5 * uLevel * uLevel + 0.1 * uLevel);
    col += vec3(1.0, 0.3, 0.05) * ember;
    a = max(a, max(ember * 0.6, 0.34 * lit * inside * uLevel));

    // Warm light above the flames
    float warm = exp(-max(y, 0.0) / (uSize.y * 0.4)) * 0.2 * lit * inside * uLevel;
    col += vec3(1.0, 0.33, 0.06) * warm;

    // White-hot edge while the fire is still running outwards
    float rim = smoothstep(-0.02, 0.05, front) * (1.0 - smoothstep(0.05, 0.3, front)) * (1.0 - smoothstep(0.75, 1.0, uReach)) * inside;
    col += ramp(0.75 + rim * 0.4) * rim * 1.1;
    a = max(a, rim * 0.8);
  }
  // Colour may exceed its cover: that part is added to the table as light
  gl_FragColor = vec4(min(col, 1.0), clamp(a, 0.0, 1.0));
}`;

/** The fireball when Falsion starts. Separate, so that each program is quick to prepare. */
const BLAST_FRAG = `${COMMON}
void main() {
  vec2 p = gl_FragCoord.xy / uScale;
  vec3 col = vec3(0.0);
  float a = 0.0;
  {
    // The opening blast: a rolling fireball that hollows out and rises
    vec2 c = (p - uSize * 0.5) / (uSize.y * 0.5);
    c.y -= uBlast * uBlast * 0.22;
    float grow = 1.0 - pow(1.0 - uBlast, 3.0);
    float r = length(c * vec2(0.72, 1.0)) / (0.12 + grow * 0.72);
    // Billows that swell with the ball and roll upwards; even in every direction, so no spokes appear
    vec2 q = c * 3.4 / (0.35 + grow * 0.75) + uSeed;
    q += (vec2(fbm(q + uBlast * 1.6), fbm(q + 31.0 - uBlast * 1.3)) - 0.5) * 1.8;
    float n = fbm(q - vec2(0.0, uBlast * 1.8));
    float shell = 1.0 - r + (n - 0.5) * 1.9;
    float hollow = smoothstep(0.18, 0.95, uBlast) * (1.35 - r * 0.7);
    float f = shell * 1.5 - hollow * 1.25;
    float body = smoothstep(0.0, 0.3, f) * (1.0 - smoothstep(0.62, 1.0, uBlast));
    col = ramp(f * 1.1 + 0.45 - uBlast * 0.75) * body;
    a = body * 0.95;
    float flash = (1.0 - smoothstep(0.0, 0.3, uBlast)) * exp(-dot(c, c) * 3.5);
    col += vec3(1.0, 0.8, 0.48) * flash;
    // Nothing may touch the border of the picture
    float keep = 1.0 - smoothstep(0.82, 1.0, max(abs(p.x / uSize.x - 0.5), abs(p.y / uSize.y - 0.5)) * 2.0);
    col *= keep;
    a *= keep;
  }
  // Colour may exceed its cover: that part is added to the table as light
  gl_FragColor = vec4(min(col, 1.0), clamp(a, 0.0, 1.0));
}`;

/** A blow lands: a splash of light in the card's colour, thrown the way the attacker was moving. uLevel = blocked. */
const HIT_FRAG = `${COMMON}
void main() {
  vec2 c = (gl_FragCoord.xy / uScale - uSize * 0.5) / (uSize.y * 0.5);
  float t = uBlast;
  float grow = 1.0 - pow(1.0 - t, 4.0);
  float ca = cos(uAim), sa = sin(uAim);
  vec2 q = vec2(c.x * ca + c.y * sa, -c.x * sa + c.y * ca); // +x is where the blow is going
  vec2 lie = c * vec2(1.0, 1.3);                            // things on the table look flatter
  float r = length(lie);

  // Splash: silky folds that stretch forward, then tear apart into wisps
  vec2 s = q - vec2(0.2 * grow, 0.0);
  s *= vec2(s.x > 0.0 ? 0.72 : 1.3, 1.25);
  float d = length(s) / (0.12 + 0.62 * grow);
  vec2 w = q * 2.6 / (0.4 + grow * 0.8) + uSeed;
  w += (vec2(fbm(w * 0.9 - vec2(t * 1.4, 0.0)), fbm(w * 0.9 + 19.0)) - 0.5) * 2.4;
  float fold = 1.0 - abs(fbm(w - vec2(t * 1.6, 0.0)) * 2.0 - 0.95) * 2.6;
  float body = fbm(w * 1.4 + 7.0);
  float f = 1.05 - d + (body - 0.5) * 1.3 + fold * 0.22 - t * 0.95;
  float on = smoothstep(0.0, 0.42, f) * (1.0 - smoothstep(0.55, 0.95, t));
  float heat = clamp(f * 0.75 + fold * 0.3 - t * 0.5, 0.0, 1.0);
  vec3 light = mix(uColor * 0.42, uColor, smoothstep(0.05, 0.4, heat));
  light = mix(light, mix(uColor, vec3(1.0), 0.62), smoothstep(0.4, 0.75, heat));
  light = mix(light, vec3(1.0), smoothstep(0.75, 1.0, heat));
  vec3 col = light * on;
  float a = on * mix(0.35, 0.8, heat);

  // A torn breath of air ahead of the splash, gone before it can read as a drawn circle. A block keeps only the side that faced the blow, like a shield
  float front = 0.12 + 0.5 * (1.0 - pow(1.0 - min(t * 2.4, 1.0), 2.0)) + (fbm(lie * 2.2 + uSeed) - 0.5) * 0.3 * (1.0 - uLevel);
  float wide = 0.025 + 0.16 * t;
  float wave = exp(-pow((r - front) / wide, 2.0)) * pow(1.0 - min(t * 2.4, 1.0), 1.5);
  float facing = smoothstep(0.1, 0.95, -q.x / (length(q) + 0.001));
  wave *= mix(0.75 * smoothstep(0.35, 0.75, noise(lie * 2.6 + uSeed)), facing * 2.0, uLevel);
  col += mix(uColor, vec3(1.0), 0.45) * wave;

  // Flash: round glow with a long thin glint across the blow
  float flash = pow(1.0 - min(t * 3.2, 1.0), 2.0);
  float glint = exp(-abs(q.x) * 26.0 - abs(q.y) * 3.6);
  col += mix(uColor, vec3(1.0), 0.75) * flash * (exp(-dot(c, c) * 9.0) + glint);

  vec2 e = abs(c / vec2(uSize.x / uSize.y, 1.0));
  float keep = 1.0 - smoothstep(0.8, 1.0, max(e.x, e.y));
  gl_FragColor = vec4(min(col, 1.0), clamp(a, 0.0, 1.0)) * keep;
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

const UNIFORMS = ['uSize', 'uScale', 'uTime', 'uLevel', 'uReach', 'uBlast', 'uSeed', 'uColor', 'uAim'] as const;

/** Flames on the mat, the Falsion fireball, a blow landing, a destroyed card, a card settling on the table. */
export type FireKind = 'mat' | 'blast' | 'hit' | 'burn' | 'land';
const FRAGS: Record<FireKind, string> = { mat: MAT_FRAG, blast: BLAST_FRAG, hit: HIT_FRAG, burn: BURN_FRAG, land: LAND_FRAG };
const KINDS = Object.keys(FRAGS) as FireKind[];

export interface FirePicture {
  kind: FireKind;
  /** 0..1, for effects that end. */
  progress?: number;
  /** '#rrggbb', for 'hit', 'burn' and 'land'. */
  color?: string;
  /** The card's own picture, for 'burn'. */
  art?: HTMLCanvasElement | null;
  /** Direction of the blow on screen, for 'hit'. */
  aim?: number;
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
  gl.uniform1f(at.uAim, -(pic.aim ?? 0)); // the picture's y axis points up
  gl.uniform1f(at.uSeed, pic.seed);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(canvas, 0, canvas.height - ph, pw, ph, x, y, pic.w, pic.h);
  return true;
}
