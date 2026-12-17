// Lightweight 60fps DOM/SVG VFX + Procedural Web Audio SFX

export type SfxKind =
  | 'summon'
  | 'spell'
  | 'attack'
  | 'destroy'
  | 'damage'
  | 'trigger'
  | 'draw'
  | 'discard'
  | 'intercept'
  | 'excard'
  | 'excard_revert';

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let fastMode = false;

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function toggleSound(): boolean {
  soundEnabled = !soundEnabled;
  return soundEnabled;
}

export function isFastMode(): boolean {
  return fastMode;
}

export function toggleFastMode(): boolean {
  fastMode = !fastMode;
  return fastMode;
}

function getAudioCtx(): AudioContext | null {
  if (!soundEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSfx(kind: SfxKind): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    dur: number,
    gainVal: number,
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now + delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
    gain.gain.setValueAtTime(gainVal, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  const noise = (dur: number, gainVal: number, filterFreq: number, delay = 0) => {
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now + delay);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now + delay);
  };

  switch (kind) {
    case 'draw':
      noise(0.11, 0.08, 2200);
      tone('sine', 520, 760, 0.08, 0.04);
      break;
    case 'discard':
      tone('triangle', 660, 1180, 0.16, 0.08);
      tone('sine', 990, 1480, 0.18, 0.06, 0.05);
      break;
    case 'summon':
      tone('triangle', 150, 58, 0.16, 0.16);
      tone('sine', 440, 660, 0.2, 0.07, 0.03);
      break;
    case 'spell':
      tone('sine', 520, 1240, 0.26, 0.08);
      tone('triangle', 780, 1560, 0.22, 0.05, 0.06);
      break;
    case 'attack':
      noise(0.14, 0.14, 1500);
      tone('sawtooth', 320, 95, 0.18, 0.11, 0.04);
      break;
    case 'intercept':
      tone('triangle', 260, 420, 0.12, 0.12);
      tone('sine', 580, 390, 0.16, 0.08, 0.04);
      break;
    case 'destroy':
      noise(0.24, 0.18, 650);
      tone('sawtooth', 180, 42, 0.28, 0.14);
      break;
    case 'damage':
      tone('sawtooth', 140, 48, 0.24, 0.16);
      noise(0.18, 0.14, 900);
      break;
    case 'trigger':
      tone('triangle', 523, 523, 0.15, 0.09, 0);
      tone('triangle', 659, 659, 0.15, 0.09, 0.07);
      tone('triangle', 784, 1046, 0.28, 0.1, 0.14);
      break;
    case 'excard':
      // Grand, longer (~1.35s) multi-voice fanfare chord
      tone('sawtooth', 196, 392, 0.9, 0.08, 0);
      tone('triangle', 261.6, 523.2, 1.0, 0.09, 0.08);
      tone('triangle', 329.6, 659.2, 1.05, 0.08, 0.16);
      tone('sine', 392, 784, 1.15, 0.09, 0.24);
      tone('sine', 523.2, 1046.5, 1.25, 0.08, 0.34);
      break;
    case 'excard_revert':
      // Cool descending crystalline power-down chime
      tone('sine', 784, 392, 0.55, 0.08, 0);
      tone('triangle', 659.2, 329.6, 0.65, 0.07, 0.1);
      tone('sine', 523.2, 220, 0.85, 0.08, 0.2);
      break;
  }
}

// ===== DOM VFX LAYER =====

function getVfxLayer(): HTMLElement {
  let layer = document.getElementById('vfx-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'vfx-layer';
    document.body.appendChild(layer);
  }
  return layer;
}

function getElementCenter(selector: string): { x: number; y: number } | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function spawnBurstAt(
  selector: string,
  color: string,
  particleCount = 12,
  ringScale = 1.4
): void {
  const pt = getElementCenter(selector);
  if (!pt) return;
  const layer = getVfxLayer();

  // Shockwave ring
  const ring = document.createElement('div');
  ring.className = 'vfx-ring';
  ring.style.left = `${pt.x}px`;
  ring.style.top = `${pt.y}px`;
  ring.style.borderColor = color;
  ring.style.boxShadow = `0 0 18px ${color}`;
  ring.style.setProperty('--ring-scale', String(ringScale));
  layer.appendChild(ring);
  setTimeout(() => ring.remove(), 520);

  // Radial sparks
  for (let i = 0; i < particleCount; i++) {
    const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.35;
    const dist = 36 + Math.random() * 48;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const p = document.createElement('div');
    p.className = 'vfx-spark';
    p.style.left = `${pt.x}px`;
    p.style.top = `${pt.y}px`;
    p.style.background = color;
    p.style.boxShadow = `0 0 8px ${color}`;
    p.style.setProperty('--dx', `${dx}px`);
    p.style.setProperty('--dy', `${dy}px`);
    layer.appendChild(p);
    setTimeout(() => p.remove(), 560);
  }
}

export function spawnFloatingTextAt(
  selector: string,
  text: string,
  color = '#fde047'
): void {
  const pt = getElementCenter(selector);
  if (!pt) return;
  const layer = getVfxLayer();
  const el = document.createElement('div');
  el.className = 'vfx-float-text';
  el.textContent = text;
  el.style.left = `${pt.x}px`;
  el.style.top = `${pt.y - 10}px`;
  el.style.color = color;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

export function spawnAttackBeam(
  fromSelector: string,
  toSelector: string,
  color = '#f59e0b'
): void {
  const from = getElementCenter(fromSelector);
  const to = getElementCenter(toSelector);
  if (!from || !to) return;

  const layer = getVfxLayer();
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

  const beam = document.createElement('div');
  beam.className = 'vfx-beam';
  beam.style.left = `${from.x}px`;
  beam.style.top = `${from.y}px`;
  beam.style.width = `${length}px`;
  beam.style.transform = `rotate(${angle}deg)`;
  beam.style.background = `linear-gradient(90deg, transparent, ${color}, #ffffff)`;
  beam.style.boxShadow = `0 0 16px ${color}`;
  layer.appendChild(beam);
  setTimeout(() => beam.remove(), 420);

  // Impact burst at target
  setTimeout(() => {
    spawnBurstAt(toSelector, color, 14, 1.6);
    shakeArena();
  }, 110);
}

export function shakeArena(): void {
  const mat = document.querySelector<HTMLElement>('.tabletop-mat');
  if (!mat) return;
  mat.classList.remove('vfx-shake');
  void mat.offsetWidth;
  mat.classList.add('vfx-shake');
  setTimeout(() => mat.classList.remove('vfx-shake'), 320);
}

export function spawnCenterToast(
  title: string,
  subtitle: string,
  color = '#f59e0b'
): void {
  const layer = getVfxLayer();
  const toast = document.createElement('div');
  toast.className = 'vfx-toast';
  toast.style.borderColor = color;
  toast.style.boxShadow = `0 0 32px ${color}88, 0 12px 30px rgba(0,0,0,0.8)`;
  toast.innerHTML = `
    <div class="vfx-toast-title" style="color:${color}">${title}</div>
    <div class="vfx-toast-sub">${subtitle}</div>
  `;
  layer.appendChild(toast);
  setTimeout(() => toast.remove(), 1450);
}

export function spawnExcardCinematic(
  leaderSelector: string,
  exName: string,
  color = '#d946ef',
  exArt?: string
): void {
  const layer = getVfxLayer();

  // 1. Soft full-screen radial flash (non-blocking)
  const flash = document.createElement('div');
  flash.className = 'vfx-excard-flash';
  flash.style.setProperty('--ex-color', color);
  layer.appendChild(flash);
  setTimeout(() => flash.remove(), 2500);

  // 2. Slow twin shockwave rings + 32 sparks at Leader slot
  const pt = getElementCenter(leaderSelector);
  if (pt) {
    for (let r = 0; r < 2; r++) {
      const ring = document.createElement('div');
      ring.className = 'vfx-excard-ring';
      ring.style.left = `${pt.x}px`;
      ring.style.top = `${pt.y}px`;
      ring.style.borderColor = r === 0 ? color : '#fde047';
      ring.style.boxShadow = `0 0 28px ${r === 0 ? color : '#fde047'}`;
      ring.style.animationDelay = `${r * 0.22}s`;
      layer.appendChild(ring);
      setTimeout(() => ring.remove(), 1700);
    }

    for (let i = 0; i < 32; i++) {
      const angle = (Math.PI * 2 * i) / 32 + (Math.random() - 0.5) * 0.2;
      const dist = 70 + Math.random() * 110;
      const p = document.createElement('div');
      p.className = 'vfx-excard-spark';
      p.style.left = `${pt.x}px`;
      p.style.top = `${pt.y}px`;
      p.style.background = i % 2 === 0 ? color : '#fde047';
      p.style.boxShadow = `0 0 12px ${i % 2 === 0 ? color : '#fde047'}`;
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      p.style.animationDelay = `${Math.random() * 0.18}s`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1650);
    }
  }

  // 3. Grand 2.5s center banner with optional Excard artwork
  const banner = document.createElement('div');
  banner.className = 'vfx-excard-banner';
  banner.style.setProperty('--ex-color', color);
  const artHtml = exArt
    ? `<img class="vfx-excard-art" src="${exArt}" alt="" />`
    : `<div class="vfx-excard-emblem">👑</div>`;
  banner.innerHTML = `
    ${artHtml}
    <div class="vfx-excard-text">
      <div class="vfx-excard-kicker">★ EXCARD AWAKENING ★</div>
      <div class="vfx-excard-name">${exName}</div>
    </div>
  `;
  layer.appendChild(banner);
  setTimeout(() => banner.remove(), 2550);
}

export function spawnExcardRevert(
  leaderSelector: string,
  normalName: string,
  color = '#94a3b8'
): void {
  const layer = getVfxLayer();
  const pt = getElementCenter(leaderSelector);

  if (pt) {
    // Imploding dissipating ring
    const ring = document.createElement('div');
    ring.className = 'vfx-revert-ring';
    ring.style.left = `${pt.x}px`;
    ring.style.top = `${pt.y}px`;
    ring.style.borderColor = color;
    ring.style.boxShadow = `0 0 22px ${color}`;
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 1150);

    // 18 embers drifting upward and dissolving
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('div');
      p.className = 'vfx-revert-mote';
      const offsetX = (Math.random() - 0.5) * 140;
      const offsetY = (Math.random() - 0.5) * 60;
      const driftX = (Math.random() - 0.5) * 50;
      const driftY = -(55 + Math.random() * 75);
      p.style.left = `${pt.x + offsetX}px`;
      p.style.top = `${pt.y + offsetY}px`;
      p.style.background = i % 2 === 0 ? color : '#e2e8f0';
      p.style.boxShadow = `0 0 10px ${color}`;
      p.style.setProperty('--dx', `${driftX}px`);
      p.style.setProperty('--dy', `${driftY}px`);
      p.style.animationDelay = `${Math.random() * 0.25}s`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1450);
    }
  }

  // Sleek revert banner (~1.85s)
  const banner = document.createElement('div');
  banner.className = 'vfx-revert-banner';
  banner.style.setProperty('--rev-color', color);
  banner.innerHTML = `
    <div class="vfx-revert-kicker">◇ EXCARD ENDED ◇</div>
    <div class="vfx-revert-name">${normalName} กลับสู่ร่างปกติ</div>
  `;
  layer.appendChild(banner);
  setTimeout(() => banner.remove(), 1900);
}

// ===== VANGUARD DEAR DAYS-STYLE SEQUENTIAL EFFECT CUT-IN QUEUE =====

export interface CutInEvent {
  tag: string;
  icon: string;
  title: string;
  detail: string;
  color: string;
  sfx?: SfxKind;
  highlightSelector?: string;
}

const cutInQueue: CutInEvent[] = [];
let activeCutInEl: HTMLElement | null = null;
let activeCutInTimer: number | null = null;
let activeHighlightEl: HTMLElement | null = null;

export function enqueueCutIn(ev: CutInEvent): void {
  cutInQueue.push(ev);
  if (!activeCutInEl) {
    playNextCutIn();
  }
}

export function skipCurrentCutIn(): void {
  if (!activeCutInEl) return;
  if (activeCutInTimer !== null) {
    clearTimeout(activeCutInTimer);
    activeCutInTimer = null;
  }
  activeCutInEl.remove();
  activeCutInEl = null;
  if (activeHighlightEl) {
    activeHighlightEl.classList.remove('vfx-spotlight-card');
    activeHighlightEl = null;
  }
  playNextCutIn();
}

export function clearCutInQueue(): void {
  cutInQueue.length = 0;
  skipCurrentCutIn();
}

function playNextCutIn(): void {
  const ev = cutInQueue.shift();
  if (!ev) return;

  const layer = getVfxLayer();
  const duration = fastMode ? 550 : 1200;

  if (ev.sfx) {
    playSfx(ev.sfx);
  }

  if (ev.highlightSelector) {
    const el = document.querySelector<HTMLElement>(ev.highlightSelector);
    if (el) {
      el.classList.add('vfx-spotlight-card');
      activeHighlightEl = el;
    }
  }

  const strip = document.createElement('div');
  strip.className = 'vfx-cutin';
  strip.style.setProperty('--ci-color', ev.color);
  strip.style.setProperty('--ci-dur', `${duration}ms`);
  strip.innerHTML = `
    <div class="vfx-cutin-icon">${ev.icon}</div>
    <div class="vfx-cutin-body">
      <div class="vfx-cutin-tag">${ev.tag}</div>
      <div class="vfx-cutin-title">${ev.title}</div>
      ${ev.detail ? `<div class="vfx-cutin-detail">${ev.detail}</div>` : ''}
    </div>
    <div class="vfx-cutin-bar"></div>
  `;
  layer.appendChild(strip);
  activeCutInEl = strip;

  activeCutInTimer = window.setTimeout(() => {
    strip.remove();
    activeCutInEl = null;
    activeCutInTimer = null;
    if (activeHighlightEl) {
      activeHighlightEl.classList.remove('vfx-spotlight-card');
      activeHighlightEl = null;
    }
    playNextCutIn();
  }, duration);
}
