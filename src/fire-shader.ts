/**
 * Flames drawn by the graphics card. One small off-screen canvas serves every fire on the table:
 * each caller draws its picture here and copies it at once.
 */

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uSize;    // size of the picture in page pixels
uniform float uScale;  // picture pixels per page pixel
uniform float uTime;
uniform float uLevel;  // 0..1, how close to losing
uniform float uReach;  // 0..1, how far the fire has run from the Leader
uniform float uBlast;  // below 0: fire on the mat. 0..1: progress of the opening blast
uniform float uSeed;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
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

  if (uBlast < 0.0) {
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
  } else {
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

const UNIFORMS = ['uSize', 'uScale', 'uTime', 'uLevel', 'uReach', 'uBlast', 'uSeed'] as const;

export interface FirePicture {
  /** Page pixels. */
  w: number;
  h: number;
  /** Picture pixels per page pixel; flames are soft, so well under 1 is enough. */
  scale: number;
  time: number;
  level: number;
  reach: number;
  blast: number;
  seed: number;
}

interface Painter {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
}

let painter: Painter | null | undefined;

function build(): Painter | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Falsion fire: falling back to simple flames', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  canvas.addEventListener('webglcontextlost', () => (painter = undefined));
  const at = Object.fromEntries(UNIFORMS.map((u) => [u, gl.getUniformLocation(program, u)])) as Painter['at'];
  return { canvas, gl, at };
}

/** Draws into `ctx` at (x, y). False when this device cannot, so the caller can draw something simpler. */
export function drawFire(ctx: CanvasRenderingContext2D, pic: FirePicture, x: number, y: number): boolean {
  if (painter === undefined) painter = build();
  if (!painter) return false;
  const { canvas, gl, at } = painter;
  const pw = Math.max(1, Math.round(pic.w * pic.scale));
  const ph = Math.max(1, Math.round(pic.h * pic.scale));
  // Only ever grows: two fires of different size must not make it reallocate twice a frame
  if (canvas.width < pw) canvas.width = pw;
  if (canvas.height < ph) canvas.height = ph;
  gl.viewport(0, 0, pw, ph);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(at.uSize, pic.w, pic.h);
  gl.uniform1f(at.uScale, pic.scale);
  gl.uniform1f(at.uTime, pic.time % 600);
  gl.uniform1f(at.uLevel, pic.level);
  gl.uniform1f(at.uReach, pic.reach);
  gl.uniform1f(at.uBlast, pic.blast);
  gl.uniform1f(at.uSeed, pic.seed);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(canvas, 0, canvas.height - ph, pw, ph, x, y, pic.w, pic.h);
  return true;
}
