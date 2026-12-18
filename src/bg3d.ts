import * as THREE from 'three';
import { AmbientMood, AmbientSide, AmbientStyle, MENU_MOOD } from './ambience';

let targetMood: AmbientMood = MENU_MOOD;

/** Tell the background which mood to drift towards. Safe to call on every render. */
export function setAmbientMood(mood: AmbientMood): void {
  targetMood = mood;
}

const PARTICLE_COUNT = 180;

// Colours go straight to the screen, so skip Three's linear conversion.
const rawColor = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

/** Weights for the three themed motions; neutral is all zeros. */
const STYLE_WEIGHTS: Record<AmbientStyle, THREE.Vector3> = {
  neutral: new THREE.Vector3(0, 0, 0),
  illusion: new THREE.Vector3(1, 0, 0),
  battlefield: new THREE.Vector3(0, 1, 0),
  graveyard: new THREE.Vector3(0, 0, 1),
};

const SIDE_UNIFORMS = /* glsl */ `
  // Index 0 = bottom half of the screen, 1 = top half
  uniform vec3 uDeep[2];
  uniform vec3 uGlow[2];
  uniform vec3 uStyle[2];
  uniform float uTension[2];
  uniform float uEnergy[2];
  uniform float uClock[2];
  uniform float uBeat;
`;

const MIST_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const MIST_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uAspect;
  uniform float uPresence;
  ${SIDE_UNIFORMS}

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15;
  }

  vec3 sideColor(vec2 p, vec3 deep, vec3 glow, vec3 style, float tension, float energy, float t) {
    // Illusion swirls, battlefield smoke rises, graveyard fog creeps sideways
    vec2 flow = vec2(t * 0.03, 0.0);
    flow += style.x * vec2(sin(p.y * 3.0 + t * 0.35), cos(p.x * 3.0 - t * 0.3)) * 0.35;
    flow += style.y * vec2(0.0, -t * 0.16);
    flow += style.z * vec2(t * 0.09, sin(p.x * 2.0 + t * 0.2) * 0.12);
    vec2 stretch = mix(vec2(1.0), vec2(0.6, 1.9), style.z);
    float n = fbm(p * 2.4 * stretch + flow);
    float veil = smoothstep(0.32, 0.85, n);
    float crest = smoothstep(0.58, 0.82, n);
    vec3 col = deep * (0.35 + veil * 0.9) + glow * crest * 0.42;
    col *= energy;
    vec3 ember = vec3(0.85, 0.13, 0.05) * (0.3 + veil * 0.9 + crest * 0.5);
    return mix(col, ember, tension * (0.5 + 0.3 * uBeat));
  }

  void main() {
    vec2 p = vec2(vUv.x * uAspect, vUv.y);
    vec3 low = sideColor(p, uDeep[0], uGlow[0], uStyle[0], uTension[0], uEnergy[0], uClock[0]);
    vec3 high = sideColor(p + 11.0, uDeep[1], uGlow[1], uStyle[1], uTension[1], uEnergy[1], uClock[1]);
    float wobble = (noise(vec2(p.x * 3.0, uClock[0] * 0.15)) - 0.5) * 0.08;
    vec3 col = mix(low, high, smoothstep(0.44, 0.6, vUv.y + wobble));
    float vignette = 1.0 - 0.5 * smoothstep(0.35, 0.8, distance(vUv, vec2(0.5)));
    gl_FragColor = vec4(col * vignette, uPresence);
  }
`;

const DUST_VERTEX = /* glsl */ `
  attribute vec4 aSeed; // x, y, speed, phase (each 0..1)
  attribute float aSide;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  ${SIDE_UNIFORMS}

  void main() {
    int s = int(aSide + 0.5);
    vec3 style = s == 0 ? uStyle[0] : uStyle[1];
    vec3 glow = s == 0 ? uGlow[0] : uGlow[1];
    float tension = s == 0 ? uTension[0] : uTension[1];
    float energy = s == 0 ? uEnergy[0] : uEnergy[1];
    float t = s == 0 ? uClock[0] : uClock[1];
    float speed = 0.5 + aSeed.z;
    float phase = aSeed.w * 6.2831;
    float calm = 1.0 - (style.x + style.y + style.z);

    // Rising embers, falling ash, hovering motes. fract() loops each inside its half.
    float climb = calm * 0.012 + style.x * 0.01 + style.y * 0.085 - style.z * 0.035 + tension * 0.05;
    float y = fract(aSeed.y + t * climb * speed);
    float x = aSeed.x;
    x += style.x * sin(t * 0.5 * speed + phase) * 0.035;
    x += style.y * sin(t * 1.3 * speed + phase + y * 9.0) * 0.012;
    x += (style.z + calm) * sin(t * 0.25 * speed + phase) * 0.03;
    float yy = y + style.x * cos(t * 0.5 * speed + phase) * 0.05;

    float twinkle = 0.65 + 0.35 * sin(t * (1.0 + style.x * 1.6 + style.y * 2.5) * speed + phase);
    vAlpha = smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.8, y) * twinkle * (0.6 + 0.25 * energy);
    vColor = mix(glow, vec3(1.0, 0.45, 0.15), tension * 0.75);
    gl_Position = vec4(x * 2.0 - 1.0, (yy + aSide) - 1.0, 0.0, 1.0);
    gl_PointSize = (3.5 + aSeed.z * 5.5) * (1.0 + tension * 0.35 * uBeat) * uPixelRatio;
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float soft = pow(max(0.0, 1.0 - d), 1.6);
    gl_FragColor = vec4(mix(vColor, vec3(1.0), soft * 0.35), soft * vAlpha);
  }
`;

export function initAmbientBackground(canvas: HTMLCanvasElement): () => void {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  // Everything here is soft, so a low pixel ratio looks the same and saves the GPU.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.Camera(); // Both shaders place themselves on screen

  const sideUniforms = {
    uDeep: { value: [rawColor(MENU_MOOD.bottom.theme.deep), rawColor(MENU_MOOD.top.theme.deep)] },
    uGlow: { value: [rawColor(MENU_MOOD.bottom.theme.glow), rawColor(MENU_MOOD.top.theme.glow)] },
    uStyle: { value: [new THREE.Vector3(), new THREE.Vector3()] },
    uTension: { value: [0, 0] },
    uEnergy: { value: [1, 1] },
    uClock: { value: [0, 40] },
    uBeat: { value: 0 },
  };
  const uPresence = { value: 0 };
  const uAspect = { value: window.innerWidth / window.innerHeight };

  const mistGeo = new THREE.PlaneGeometry(2, 2);
  const mistMat = new THREE.ShaderMaterial({
    uniforms: { ...sideUniforms, uPresence, uAspect },
    vertexShader: MIST_VERTEX,
    fragmentShader: MIST_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const mist = new THREE.Mesh(mistGeo, mistMat);
  mist.frustumCulled = false;
  scene.add(mist);

  const seeds = new Float32Array(PARTICLE_COUNT * 4);
  const sides = new Float32Array(PARTICLE_COUNT);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  for (let i = 0; i < PARTICLE_COUNT; i++) sides[i] = i % 2;

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  dustGeo.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { ...sideUniforms, uPixelRatio: { value: renderer.getPixelRatio() } },
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = 1;
  scene.add(dust);

  // Parsed once per colour so the frame loop allocates nothing
  const colorCache = new Map<string, THREE.Color>();
  const cachedColor = (hex: string): THREE.Color => {
    let c = colorCache.get(hex);
    if (!c) {
      c = rawColor(hex);
      colorCache.set(hex, c);
    }
    return c;
  };

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = 0;
  let last = performance.now();
  let beatClock = 0;

  const onResize = () => {
    uAspect.value = window.innerWidth / window.innerHeight;
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const easeSide = (i: 0 | 1, side: AmbientSide, k: number, dt: number) => {
    const u = sideUniforms;
    u.uDeep.value[i].lerp(cachedColor(side.theme.deep), k);
    u.uGlow.value[i].lerp(cachedColor(side.theme.glow), k);
    u.uStyle.value[i].lerp(STYLE_WEIGHTS[side.theme.style], k);
    u.uTension.value[i] += (side.tension - u.uTension.value[i]) * k;
    u.uEnergy.value[i] += ((side.active ? 1.3 : 0.85) - u.uEnergy.value[i]) * k;
    u.uClock.value[i] += dt * (1 + u.uTension.value[i] * 0.8);
  };

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const calm = reducedMotion.matches;
    const k = 1 - Math.exp(-dt * 2.6); // Same easing speed at any frame rate
    const flowDt = calm ? dt * 0.15 : dt;
    easeSide(0, targetMood.bottom, k, flowDt);
    easeSide(1, targetMood.top, k, flowDt);
    uPresence.value += ((targetMood.inGame ? 1 : 0) - uPresence.value) * k;

    const worst = Math.max(sideUniforms.uTension.value[0], sideUniforms.uTension.value[1]);
    beatClock += dt * (0.7 + worst * 0.5);
    sideUniforms.uBeat.value = calm ? 0.3 : Math.pow(0.5 + 0.5 * Math.sin(beatClock * Math.PI * 2), 3);

    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    mistGeo.dispose();
    mistMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    renderer.dispose();
  };
}
