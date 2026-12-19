// Lightweight 60fps DOM/SVG VFX (SFX delegated to ./sfx)
import { uiIcon } from './icons';
import { isSoundEnabled, playSfx, SfxKind, toggleSound } from './sfx';

export { isSoundEnabled, playSfx, toggleSound };
export type { SfxKind };

function escapeVfxText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let fastMode = false;

export function isFastMode(): boolean {
  return fastMode;
}

export function toggleFastMode(): boolean {
  setFastMode(!fastMode);
  return fastMode;
}

export function setFastMode(v: boolean): void {
  fastMode = v;
  applyPace();
}

// ===== PACING =====
// Card effects are written at their original length and stretched by this much, so a player can follow them.
// Phase banners, Excard scenes and the finisher keep their own timing.
const CARD_PACE = 1.4;
const CARD_PACE_FAST = 0.6;

function speedScale(): number {
  return fastMode ? CARD_PACE_FAST : CARD_PACE;
}

/** Real milliseconds for an effect length written at the original pace. */
export function paceMs(ms: number): number {
  return Math.round(ms * speedScale());
}

/** The stylesheet stretches its own effect animations by the same amount. */
function applyPace(): void {
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--pace', String(speedScale()));
}
applyPace();

/** setTimeout that follows the pace. */
function after(ms: number, fn: () => void): void {
  setTimeout(fn, paceMs(ms));
}

interface Beat {
  timer: number;
  run: () => void;
}
const beats = new Set<Beat>();
let beatsEndAt = 0;

/** Runs one step of a play later, so causes and results are seen in order instead of all at once. */
export function atBeat(ms: number, run: () => void): void {
  if (ms <= 0) {
    run();
    return;
  }
  const beat: Beat = {
    run,
    timer: window.setTimeout(() => {
      beats.delete(beat);
      run();
    }, paceMs(ms)),
  };
  beats.add(beat);
  holdEffects(ms);
}

/** Marks the table as busy, so the bot waits before its next move. */
export function holdEffects(ms: number): void {
  beatsEndAt = Math.max(beatsEndAt, performance.now() + paceMs(ms));
}

/** Milliseconds until the running card effects and cut-ins are over. */
export function effectsRemaining(): number {
  const now = performance.now();
  const cutIns = activeCutInEl ? Math.max(0, cutInEndsAt - now) + cutInQueue.length * cutInMs() : 0;
  return Math.max(0, beatsEndAt - now, cutIns);
}

function dropBeats(): Beat[] {
  const left = [...beats];
  beats.clear();
  beatsEndAt = 0;
  left.forEach((b) => clearTimeout(b.timer));
  return left;
}

/** Space: shows every waiting step at once. Returns false when nothing was waiting. */
export function skipBeats(): boolean {
  const left = dropBeats();
  left.forEach((b) => b.run());
  beatsEndAt = 0;
  return left.length > 0;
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

function getElementRect(selector: string): DOMRect | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return r;
}

export function pulseZone(selector: string, color: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return;
  el.style.setProperty('--pulse-color', color);
  el.classList.remove('vfx-zone-pulse');
  void el.offsetWidth;
  el.classList.add('vfx-zone-pulse');
  after(480, () => el.classList.remove('vfx-zone-pulse'));
}

function spawnBurstAtPoint(
  x: number,
  y: number,
  color: string,
  particleCount = 12,
  ringScale = 1.4
): void {
  const layer = getVfxLayer();

  const ring = document.createElement('div');
  ring.className = 'vfx-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.borderColor = color;
  ring.style.boxShadow = `0 0 18px ${color}`;
  ring.style.setProperty('--ring-scale', String(ringScale));
  layer.appendChild(ring);
  after(520, () => ring.remove());

  for (let i = 0; i < particleCount; i++) {
    const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.35;
    const dist = 36 + Math.random() * 52;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const p = document.createElement('div');
    p.className = 'vfx-spark';
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = color;
    p.style.boxShadow = `0 0 8px ${color}`;
    p.style.setProperty('--dx', `${dx}px`);
    p.style.setProperty('--dy', `${dy}px`);
    layer.appendChild(p);
    after(560, () => p.remove());
  }
}

function spawnSoulOrb(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  delayMs: number,
  onArrive?: () => void
): void {
  const layer = getVfxLayer();
  const dur = Math.round(460 * speedScale());
  const orb = document.createElement('div');
  orb.className = 'vfx-soul-orb';
  orb.style.left = `${fromX}px`;
  orb.style.top = `${fromY}px`;
  orb.style.background = `radial-gradient(circle, #ffffff 15%, ${color} 60%, transparent 100%)`;
  orb.style.boxShadow = `0 0 14px ${color}, 0 0 28px ${color}`;
  layer.appendChild(orb);

  const midX = (fromX + toX) / 2 + (Math.random() - 0.5) * 110;
  const midY = Math.min(fromY, toY) - 55 - Math.random() * 45;

  const anim = orb.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(1.25)', opacity: 1, offset: 0.18 },
      {
        transform: `translate(calc(${midX - fromX}px - 50%), calc(${midY - fromY}px - 50%)) scale(1.05)`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: `translate(calc(${toX - fromX}px - 50%), calc(${toY - fromY}px - 50%)) scale(0.35)`,
        opacity: 0.15,
      },
    ],
    {
      duration: dur,
      delay: delayMs,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => {
    orb.remove();
    onArrive?.();
  };
}

// ===== 1. FLASHY DRAW CARD ANIMATION (3D FLIP ARC FROM DECK -> HAND) =====

export function animateCardDraw(opts: {
  deckSelector: string;
  targetSelector: string;
  accentColor: string;
  icon: string;
  name: string;
  delayMs?: number;
}): void {
  const deckRect = getElementRect(opts.deckSelector);
  const targetEl = document.querySelector<HTMLElement>(opts.targetSelector);
  if (!targetEl) return;
  const targetRect = targetEl.getBoundingClientRect();
  if (targetRect.width === 0 && targetRect.height === 0) return;

  const s = speedScale();
  const delay = Math.round((opts.delayMs ?? 0) * s);
  const dur = Math.round(460 * s);

  const fromX = deckRect ? deckRect.left + deckRect.width / 2 : targetRect.left - 180;
  const fromY = deckRect ? deckRect.top + deckRect.height / 2 : targetRect.top - 120;
  const toX = targetRect.left + targetRect.width / 2;
  const toY = targetRect.top + targetRect.height / 2;

  // Hide real hand card until the flying card lands
  targetEl.style.opacity = '0';
  targetEl.style.pointerEvents = 'none';

  const layer = getVfxLayer();

  // Deck launch glow
  setTimeout(() => {
    pulseZone(opts.deckSelector, '#38bdf8');
    spawnBurstAtPoint(fromX, fromY, '#38bdf8', 7, 1.0);
  }, delay);

  // 3D flipping card
  const wrapper = document.createElement('div');
  wrapper.className = 'vfx-fly-card-wrap';
  wrapper.style.left = `${fromX}px`;
  wrapper.style.top = `${fromY}px`;
  wrapper.style.width = `${Math.max(72, targetRect.width)}px`;
  wrapper.style.height = `${Math.max(96, targetRect.height)}px`;

  const card3d = document.createElement('div');
  card3d.className = 'vfx-fly-card-3d';

  const back = document.createElement('div');
  back.className = 'vfx-fly-face vfx-fly-back';
  back.innerHTML = `<div class="vfx-cardback-sigil">${uiIcon('soul', 22)}</div><div class="vfx-cardback-label">EXCARD</div>`;

  const front = document.createElement('div');
  front.className = 'vfx-fly-face vfx-fly-front';
  front.style.borderColor = opts.accentColor;
  front.style.boxShadow = `0 0 22px ${opts.accentColor}aa, inset 0 0 18px ${opts.accentColor}55`;
  front.style.background = `radial-gradient(circle at 50% 35%, ${opts.accentColor}66, #141c2c 72%)`;

  const iconEl = document.createElement('div');
  iconEl.className = 'vfx-fly-icon';
  iconEl.innerHTML = opts.icon;
  const nameEl = document.createElement('div');
  nameEl.className = 'vfx-fly-name';
  nameEl.textContent = opts.name;
  front.appendChild(iconEl);
  front.appendChild(nameEl);

  card3d.appendChild(back);
  card3d.appendChild(front);
  wrapper.appendChild(card3d);
  layer.appendChild(wrapper);

  const midX = (fromX + toX) / 2;
  const midY = Math.min(fromY, toY) - 95;

  // Arc flight motion
  const moveAnim = wrapper.animate(
    [
      {
        transform: 'translate(-50%, -50%) scale(0.38) rotate(-18deg)',
        opacity: 0.7,
      },
      {
        transform: `translate(calc(${midX - fromX}px - 50%), calc(${midY - fromY}px - 50%)) scale(1.14) rotate(6deg)`,
        opacity: 1,
        offset: 0.52,
      },
      {
        transform: `translate(calc(${toX - fromX}px - 50%), calc(${toY - fromY}px - 50%)) scale(1.03) rotate(0deg)`,
        opacity: 1,
      },
    ],
    {
      duration: dur,
      delay,
      easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
      fill: 'forwards',
    }
  );

  // 3D flip from card-back (0deg) to card-front (180deg)
  card3d.animate(
    [
      { transform: 'rotateY(0deg)' },
      { transform: 'rotateY(180deg)', offset: 0.72 },
      { transform: 'rotateY(180deg)' },
    ],
    {
      duration: dur,
      delay,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  );

  // Motion-trail sparks along the flight arc
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 7;
    const sx = (1 - t) * (1 - t) * fromX + 2 * (1 - t) * t * midX + t * t * toX;
    const sy = (1 - t) * (1 - t) * fromY + 2 * (1 - t) * t * midY + t * t * toY;
    setTimeout(() => {
      const mote = document.createElement('div');
      mote.className = 'vfx-trail-mote';
      mote.style.left = `${sx}px`;
      mote.style.top = `${sy}px`;
      mote.style.background = i % 2 === 0 ? '#7dd3fc' : opts.accentColor;
      mote.style.boxShadow = `0 0 10px ${opts.accentColor}`;
      layer.appendChild(mote);
      after(360, () => mote.remove());
    }, delay + Math.round(dur * t * 0.85));
  }

  const revealCard = () => {
    wrapper.remove();
    targetEl.style.opacity = '';
    targetEl.style.pointerEvents = '';
  };

  moveAnim.onfinish = () => {
    revealCard();
    // Reveal real card with landing bounce + holographic sheen sweep
    targetEl.classList.remove('card-draw-land');
    void targetEl.offsetWidth;
    targetEl.classList.add('card-draw-land');
    after(520, () => targetEl.classList.remove('card-draw-land'));

    spawnBurstAtPoint(toX, toY, '#7dd3fc', 8, 1.05);
  };
  moveAnim.oncancel = revealCard;
}

// ===== 2. FLASHY DISCARD CARD ANIMATION (SOUL BURN + VORTEX TO GRAVE + SOUL ORBS) =====

export function animateCardDiscard(opts: {
  fromRect: DOMRect;
  graveSelector: string;
  soulSelector?: string;
  soulGain?: number;
  accentColor: string;
  icon: string;
  name: string;
}): void {
  const layer = getVfxLayer();
  const s = speedScale();
  const dur = Math.round(520 * s);

  const fromX = opts.fromRect.left + opts.fromRect.width / 2;
  const fromY = opts.fromRect.top + opts.fromRect.height / 2;
  const gravePt = getElementCenter(opts.graveSelector) ?? { x: fromX - 180, y: fromY - 180 };

  // 1. Dissolve ember burst at origin
  spawnBurstAtPoint(fromX, fromY, '#46c8ff', 14, 1.35);

  // 2. Burning ghost card that lifts, ignites, spins & streaks into Graveyard
  const ghost = document.createElement('div');
  ghost.className = 'vfx-discard-ghost';
  ghost.style.left = `${fromX}px`;
  ghost.style.top = `${fromY}px`;
  ghost.style.width = `${opts.fromRect.width}px`;
  ghost.style.height = `${opts.fromRect.height}px`;
  ghost.style.setProperty('--disc-color', opts.accentColor);
  ghost.style.background = `radial-gradient(circle at 50% 35%, ${opts.accentColor}77, #131b2b 75%)`;

  const iconEl = document.createElement('div');
  iconEl.className = 'vfx-fly-icon';
  iconEl.innerHTML = opts.icon;
  const nameEl = document.createElement('div');
  nameEl.className = 'vfx-fly-name';
  nameEl.textContent = opts.name;
  ghost.appendChild(iconEl);
  ghost.appendChild(nameEl);
  layer.appendChild(ghost);

  const midX = (fromX + gravePt.x) / 2 + (fromX > gravePt.x ? 45 : -45);
  const midY = fromY - 90;

  const anim = ghost.animate(
    [
      {
        transform: 'translate(-50%, -50%) scale(1) rotate(0deg)',
        filter: 'brightness(1.2)',
        opacity: 1,
      },
      {
        transform: 'translate(-50%, calc(-50% - 34px)) scale(1.12) rotate(-7deg)',
        filter: 'brightness(1.9) drop-shadow(0 0 18px #46c8ff)',
        opacity: 1,
        offset: 0.28,
      },
      {
        transform: `translate(calc(${midX - fromX}px - 50%), calc(${midY - fromY}px - 50%)) scale(0.68) rotate(140deg)`,
        filter: 'brightness(2.2) saturate(1.8) drop-shadow(0 0 22px #a855f7)',
        opacity: 0.85,
        offset: 0.65,
      },
      {
        transform: `translate(calc(${gravePt.x - fromX}px - 50%), calc(${gravePt.y - fromY}px - 50%)) scale(0.16) rotate(320deg)`,
        filter: 'brightness(2.5)',
        opacity: 0,
      },
    ],
    {
      duration: dur,
      easing: 'cubic-bezier(0.32, 0, 0.2, 1)',
      fill: 'forwards',
    }
  );

  anim.onfinish = () => {
    ghost.remove();
    pulseZone(opts.graveSelector, '#a855f7');
    spawnBurstAtPoint(gravePt.x, gravePt.y, '#c084fc', 10, 1.15);
  };

  // 3. Rising flame embers at discard spot
  for (let i = 0; i < 10; i++) {
    const ember = document.createElement('div');
    ember.className = 'vfx-ember';
    ember.style.left = `${fromX + (Math.random() - 0.5) * 66}px`;
    ember.style.top = `${fromY + (Math.random() - 0.5) * 44}px`;
    ember.style.background = i % 2 === 0 ? '#46c8ff' : '#c084fc';
    ember.style.boxShadow = `0 0 10px ${i % 2 === 0 ? '#46c8ff' : '#c084fc'}`;
    ember.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
    ember.style.setProperty('--dy', `${-(55 + Math.random() * 75)}px`);
    ember.style.animationDelay = `${Math.random() * 0.14}s`;
    layer.appendChild(ember);
    after(700, () => ember.remove());
  }

  // 4. Soul Orbs streaking into the Soul Pool!
  if (opts.soulSelector && (opts.soulGain ?? 0) > 0) {
    const soulPt = getElementCenter(opts.soulSelector);
    if (soulPt) {
      const orbCount = Math.min(5, Math.max(2, opts.soulGain ?? 2));
      for (let i = 0; i < orbCount; i++) {
        spawnSoulOrb(
          fromX + (Math.random() - 0.5) * 24,
          fromY - 12,
          soulPt.x,
          soulPt.y,
          '#46c8ff',
          Math.round((70 + i * 55) * s),
          i === orbCount - 1
            ? () => {
                pulseZone(opts.soulSelector!, '#46c8ff');
                spawnBurstAtPoint(soulPt.x, soulPt.y, '#46c8ff', 10, 1.25);
              }
            : undefined
        );
      }
    }
  }
}

// ===== 3. FLASHY UNIT SUMMON ANIMATION (ENERGY LAUNCH + MAGIC CIRCLE + LIGHT PILLAR + SLAM) =====

export function animateUnitSummon(opts: {
  fromRect?: DOMRect | null;
  slotSelector: string;
  accentColor: string;
  icon: string;
  name: string;
}): void {
  const slotEl = document.querySelector<HTMLElement>(opts.slotSelector);
  if (!slotEl) return;
  const slotRect = slotEl.getBoundingClientRect();
  if (slotRect.width === 0 && slotRect.height === 0) return;

  const layer = getVfxLayer();
  const s = speedScale();
  const toX = slotRect.left + slotRect.width / 2;
  const toY = slotRect.top + slotRect.height / 2;
  const cardMini = slotEl.querySelector<HTMLElement>('.card-mini');

  const triggerImpact = () => {
    if (cardMini) {
      cardMini.style.opacity = '';
      cardMini.classList.remove('card-summon-slam');
      void cardMini.offsetWidth;
      cardMini.classList.add('card-summon-slam');
      after(520, () => cardMini.classList.remove('card-summon-slam'));
    }

    // 1. Rotating Arcane Magic Circle
    const circle = document.createElement('div');
    circle.className = 'vfx-magic-circle';
    circle.style.left = `${toX}px`;
    circle.style.top = `${toY}px`;
    circle.style.setProperty('--mc-color', opts.accentColor);
    circle.innerHTML = `
      <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="10 6" />
        <circle cx="60" cy="60" r="42" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.85" />
        <polygon points="60,10 103,85 17,85" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9" />
        <polygon points="60,110 103,35 17,35" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9" />
      </svg>
    `;
    layer.appendChild(circle);
    setTimeout(() => circle.remove(), Math.round(780 * s));

    // 2. Vertical Light Pillar
    const pillar = document.createElement('div');
    pillar.className = 'vfx-summon-pillar';
    pillar.style.left = `${toX}px`;
    pillar.style.top = `${toY}px`;
    pillar.style.setProperty('--pillar-color', opts.accentColor);
    layer.appendChild(pillar);
    setTimeout(() => pillar.remove(), Math.round(620 * s));

    // 3. Dual Shockwave Rings + 18 Factor-colored sparks
    spawnBurstAtPoint(toX, toY, opts.accentColor, 18, 1.85);
    setTimeout(() => spawnBurstAtPoint(toX, toY, '#ffffff', 6, 1.25), 55);

    // 4. Floating summon callout + subtle impact shake
    spawnFloatingTextAt(opts.slotSelector, opts.name, opts.accentColor, uiIcon('spark', 15));
    shakeArena();
  };

  if (opts.fromRect) {
    // Launch glowing phantom card from hand/origin and slam onto slot!
    if (cardMini) cardMini.style.opacity = '0';

    const fromX = opts.fromRect.left + opts.fromRect.width / 2;
    const fromY = opts.fromRect.top + opts.fromRect.height / 2;
    const flyDur = Math.round(300 * s);

    const comet = document.createElement('div');
    comet.className = 'vfx-summon-comet';
    comet.style.left = `${fromX}px`;
    comet.style.top = `${fromY}px`;
    comet.style.width = `${Math.max(82, slotRect.width * 0.85)}px`;
    comet.style.height = `${Math.max(94, slotRect.height * 0.95)}px`;
    comet.style.borderColor = opts.accentColor;
    comet.style.boxShadow = `0 0 28px ${opts.accentColor}, 0 0 50px #ffffffaa`;
    comet.style.background = `radial-gradient(circle, #ffffff 0%, ${opts.accentColor} 55%, #0f172a 100%)`;

    const iconEl = document.createElement('div');
    iconEl.className = 'vfx-fly-icon';
    iconEl.innerHTML = opts.icon;
    comet.appendChild(iconEl);
    layer.appendChild(comet);

    const apexX = (fromX + toX) / 2;
    const apexY = Math.min(fromY, toY) - 115;

    const anim = comet.animate(
      [
        {
          transform: 'translate(-50%, -50%) scale(0.85) rotate(-8deg)',
          opacity: 0.9,
        },
        {
          transform: `translate(calc(${apexX - fromX}px - 50%), calc(${apexY - fromY}px - 50%)) scale(1.28) rotate(5deg)`,
          opacity: 1,
          offset: 0.55,
        },
        {
          transform: `translate(calc(${toX - fromX}px - 50%), calc(${toY - fromY}px - 50%)) scale(1.06) rotate(0deg)`,
          opacity: 1,
        },
      ],
      {
        duration: flyDur,
        easing: 'cubic-bezier(0.35, 0, 0.2, 1)',
        fill: 'forwards',
      }
    );

    anim.onfinish = () => {
      comet.remove();
      triggerImpact();
    };
    anim.oncancel = () => {
      comet.remove();
      if (cardMini) cardMini.style.opacity = '';
    };
  } else {
    triggerImpact();
  }
}

// ===== 4. FLASHY UNIT DESTROYED ANIMATION (CROSS-SLASH + GLASS SHATTER + SOUL WISP TO GRAVE) =====

export function animateUnitDestroy(opts: {
  slotRect: DOMRect;
  graveSelector: string;
  accentColor: string;
  icon: string;
  name: string;
}): void {
  const layer = getVfxLayer();
  const s = speedScale();

  const cx = opts.slotRect.left + opts.slotRect.width / 2;
  const cy = opts.slotRect.top + opts.slotRect.height / 2;

  // 1. Brief crimson-white impact flash on the slot
  const flash = document.createElement('div');
  flash.className = 'vfx-destroy-flash';
  flash.style.left = `${cx}px`;
  flash.style.top = `${cy}px`;
  flash.style.width = `${opts.slotRect.width * 1.15}px`;
  flash.style.height = `${opts.slotRect.height * 1.15}px`;
  layer.appendChild(flash);
  after(340, () => flash.remove());

  // 2. Razor Crimson Cross-Slash (X)
  for (const angle of [-34, 34]) {
    const slash = document.createElement('div');
    slash.className = 'vfx-destroy-slash';
    slash.style.left = `${cx}px`;
    slash.style.top = `${cy}px`;
    slash.style.setProperty('--slash-rot', `${angle}deg`);
    slash.style.animationDelay = angle > 0 ? '45ms' : '0ms';
    layer.appendChild(slash);
    after(420, () => slash.remove());
  }

  // 3. Shattering Card Shards (10 polygonal fragments flying out with 3D spin + gravity)
  const shardClips = [
    'polygon(0% 0%, 55% 0%, 38% 52%, 0% 40%)',
    'polygon(55% 0%, 100% 0%, 100% 45%, 38% 52%)',
    'polygon(0% 40%, 38% 52%, 28% 100%, 0% 100%)',
    'polygon(38% 52%, 100% 45%, 100% 100%, 28% 100%)',
    'polygon(15% 10%, 82% 20%, 60% 70%, 10% 55%)',
    'polygon(30% 0%, 90% 15%, 70% 60%, 20% 40%)',
  ];

  const shardDur = Math.round(640 * s);
  for (let i = 0; i < 10; i++) {
    const shard = document.createElement('div');
    shard.className = 'vfx-destroy-shard';
    const w = 22 + Math.random() * 24;
    const h = 22 + Math.random() * 26;
    const offsetX = (Math.random() - 0.5) * opts.slotRect.width * 0.65;
    const offsetY = (Math.random() - 0.5) * opts.slotRect.height * 0.65;
    shard.style.left = `${cx + offsetX}px`;
    shard.style.top = `${cy + offsetY}px`;
    shard.style.width = `${w}px`;
    shard.style.height = `${h}px`;
    shard.style.clipPath = shardClips[i % shardClips.length];
    shard.style.background =
      i % 3 === 0
        ? `linear-gradient(135deg, #fecaca, #ef4444)`
        : `linear-gradient(135deg, ${opts.accentColor}, #1e293b 70%, #ef4444)`;
    layer.appendChild(shard);

    const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.45;
    const dist = 55 + Math.random() * 95;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist + 38; // slight gravity fall
    const rotZ = (Math.random() - 0.5) * 420;
    const rotX = (Math.random() - 0.5) * 260;

    const anim = shard.animate(
      [
        {
          transform: 'translate(-50%, -50%) scale(1.05) rotateZ(0deg) rotateX(0deg)',
          opacity: 1,
          filter: 'brightness(2)',
        },
        {
          transform: `translate(calc(${dx * 0.55}px - 50%), calc(${dy * 0.45 - 16}px - 50%)) scale(0.9) rotateZ(${rotZ * 0.5}deg) rotateX(${rotX * 0.5}deg)`,
          opacity: 0.95,
          filter: 'brightness(1.2)',
          offset: 0.45,
        },
        {
          transform: `translate(calc(${dx}px - 50%), calc(${dy}px - 50%)) scale(0.25) rotateZ(${rotZ}deg) rotateX(${rotX}deg)`,
          opacity: 0,
          filter: 'brightness(0.6)',
        },
      ],
      {
        duration: shardDur,
        delay: Math.round(35 + Math.random() * 45),
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }
    );
    anim.onfinish = () => shard.remove();
  }

  // 4. Crimson Shockwave + Sparks + Shake
  spawnBurstAtPoint(cx, cy, '#ef4444', 20, 1.95);
  shakeArena();

  // 5. Floating destruction label
  const textEl = document.createElement('div');
  textEl.className = 'vfx-float-text';
  textEl.innerHTML = `${uiIcon('bolt', 16)}<span>${escapeVfxText(opts.name)} ถูกทำลาย!</span>`;
  textEl.style.left = `${cx}px`;
  textEl.style.top = `${cy - 12}px`;
  textEl.style.color = '#f87171';
  layer.appendChild(textEl);
  after(950, () => textEl.remove());

  // 6. Soul wisps streaming from wreckage into Graveyard
  const gravePt = getElementCenter(opts.graveSelector);
  if (gravePt) {
    for (let i = 0; i < 3; i++) {
      spawnSoulOrb(
        cx + (Math.random() - 0.5) * 30,
        cy + (Math.random() - 0.5) * 20,
        gravePt.x,
        gravePt.y,
        i === 0 ? '#ef4444' : '#a855f7',
        Math.round((130 + i * 70) * s),
        i === 2
          ? () => {
              pulseZone(opts.graveSelector, '#ef4444');
              spawnBurstAtPoint(gravePt.x, gravePt.y, '#ef4444', 10, 1.2);
            }
          : undefined
      );
    }
  }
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
  after(520, () => ring.remove());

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
    after(560, () => p.remove());
  }
}

export function spawnFloatingTextAt(
  selector: string,
  text: string,
  color = '#fde047',
  iconHtml?: string
): void {
  const pt = getElementCenter(selector);
  if (!pt) return;
  const layer = getVfxLayer();
  const el = document.createElement('div');
  el.className = 'vfx-float-text';
  el.innerHTML = iconHtml
    ? `${iconHtml}<span>${escapeVfxText(text)}</span>`
    : escapeVfxText(text);
  el.style.left = `${pt.x}px`;
  el.style.top = `${pt.y - 10}px`;
  el.style.color = color;
  layer.appendChild(el);
  after(950, () => el.remove());
}

export function spawnAttackBeam(
  fromSelector: string,
  toSelector: string,
  color = '#f59e0b',
  weight = 0.25,
  blocked = false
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
  after(420, () => beam.remove());

  // Impact burst at target
  after(110, () => spawnImpact(to.x, to.y, weight, blocked));
}

// ===== UNIT ATTACK LUNGE / CHARGE ANIMATION =====

/** Point in the lunge (0..1) where the attacker touches its target. */
const LUNGE_CONTACT = 0.46;

const lungeMs = (weight: number) => 620 + weight * 200;

/** When the blow lands, in unscaled milliseconds for atBeat(). */
export function lungeContactMs(weight: number): number {
  return lungeMs(weight) * LUNGE_CONTACT;
}

export function animateUnitAttackLunge(opts: {
  fromSelector: string;
  toSelector: string;
  syncSelector?: string | null;
  accentColor: string;
  icon: string;
  name: string;
  art?: string;
  /** From attackWeight(): sets the freeze, shake and burst size. */
  weight?: number;
  /** A unit stepped in front of the target. */
  blocked?: boolean;
}): void {
  const weight = opts.weight ?? 0.25;
  const fromEl = document.querySelector<HTMLElement>(opts.fromSelector);
  const toEl = document.querySelector<HTMLElement>(opts.toSelector);
  if (!fromEl || !toEl) return;

  const fromRect = fromEl.getBoundingClientRect();
  const toRect = toEl.getBoundingClientRect();
  if ((fromRect.width === 0 && fromRect.height === 0) || (toRect.width === 0 && toRect.height === 0)) return;

  const layer = getVfxLayer();
  const s = speedScale();
  const dur = Math.round(lungeMs(weight) * s);

  const fromX = fromRect.left + fromRect.width / 2;
  const fromY = fromRect.top + fromRect.height / 2;
  const toX = toRect.left + toRect.width / 2;
  const toY = toRect.top + toRect.height / 2;

  const vx = toX - fromX;
  const vy = toY - fromY;
  const dist = Math.hypot(vx, vy) || 1;
  const nx = vx / dist;
  const ny = vy / dist;
  const angleDeg = (Math.atan2(vy, vx) * 180) / Math.PI;

  // Optional Synchronize energy tether from back-row booster into attacker!
  if (opts.syncSelector) {
    const syncPt = getElementCenter(opts.syncSelector);
    if (syncPt) {
      const sdx = fromX - syncPt.x;
      const sdy = fromY - syncPt.y;
      const sLen = Math.hypot(sdx, sdy);
      const sAng = (Math.atan2(sdy, sdx) * 180) / Math.PI;
      const tether = document.createElement('div');
      tether.className = 'vfx-beam';
      tether.style.left = `${syncPt.x}px`;
      tether.style.top = `${syncPt.y}px`;
      tether.style.width = `${sLen}px`;
      tether.style.transform = `rotate(${sAng}deg)`;
      tether.style.background = `linear-gradient(90deg, #38bdf8, #fde047, #ffffff)`;
      tether.style.boxShadow = `0 0 18px #38bdf8`;
      layer.appendChild(tether);
      after(380, () => tether.remove());
      spawnBurstAtPoint(fromX, fromY, '#fde047', 10, 1.25);
    }
  }

  // Temporarily hide the underlying rested card while the lunge phantom charges
  const cardMini = fromEl.querySelector<HTMLElement>('.card-mini');
  if (cardMini) cardMini.style.opacity = '0.18';

  const makeGhost = (extraClass = '') => {
    const g = document.createElement('div');
    g.className = `vfx-lunge-card ${extraClass}`;
    g.style.left = `${fromX}px`;
    g.style.top = `${fromY}px`;
    g.style.width = `${fromRect.width - 4}px`;
    g.style.height = `${fromRect.height - 4}px`;
    g.style.borderColor = '#fde047';
    g.style.boxShadow = `0 0 24px ${opts.accentColor}, 0 0 14px #fde047`;
    if (opts.art) {
      const img = document.createElement('img');
      img.className = 'vfx-lunge-art';
      img.src = opts.art;
      img.alt = '';
      g.appendChild(img);
    } else {
      g.style.background = `radial-gradient(circle at 50% 35%, ${opts.accentColor}88, #141b29 75%)`;
      const iconEl = document.createElement('div');
      iconEl.className = 'vfx-fly-icon';
      iconEl.innerHTML = opts.icon;
      g.appendChild(iconEl);
    }
    const nameEl = document.createElement('div');
    nameEl.className = 'vfx-lunge-name';
    nameEl.textContent = opts.name;
    g.appendChild(nameEl);
    return g;
  };

  // Pull-back & lunge target points
  const pull = 18 + weight * 34;
  const pullX = -nx * pull;
  const pullY = -ny * pull;
  const hitX = vx * 0.84;
  const hitY = vy * 0.84;
  const tilt = nx >= 0 ? 10 : -10;

  // Main charging card
  const charger = makeGhost();
  layer.appendChild(charger);

  const anim = charger.animate(
    [
      {
        transform: 'translate(-50%, -50%) scale(1.02) rotate(0deg)',
        filter: 'brightness(1.15)',
        easing: 'ease-out',
      },
      {
        transform: `translate(calc(${pullX}px - 50%), calc(${pullY}px - 50%)) scale(1.16) rotate(${-tilt * 0.6}deg)`,
        filter: 'brightness(1.55) drop-shadow(0 0 16px #fde047)',
        offset: 0.3,
        easing: 'cubic-bezier(0.7, 0, 1, 0.6)',
      },
      {
        transform: `translate(calc(${hitX}px - 50%), calc(${hitY}px - 50%)) scale(1.24) rotate(${tilt}deg)`,
        filter: 'brightness(2.0) drop-shadow(0 0 26px #f59e0b)',
        offset: LUNGE_CONTACT,
        easing: 'ease-out',
      },
      {
        transform: `translate(calc(${hitX * 0.72}px - 50%), calc(${hitY * 0.72}px - 50%)) scale(1.08) rotate(${tilt * 0.4}deg)`,
        filter: 'brightness(1.2)',
        offset: 0.66,
      },
      {
        transform: 'translate(-50%, -50%) scale(0.84) rotate(90deg)',
        filter: 'brightness(0.95)',
        opacity: 0.9,
      },
    ],
    {
      duration: dur,
      fill: 'forwards',
    }
  );

  // Two glowing afterimage trails during the high-speed lunge
  for (let i = 1; i <= 2; i++) {
    const t = i * 0.28;
    setTimeout(() => {
      const trail = makeGhost('vfx-lunge-afterimage');
      trail.style.left = `${fromX + hitX * t}px`;
      trail.style.top = `${fromY + hitY * t}px`;
      layer.appendChild(trail);
      after(220, () => trail.remove());
    }, Math.round(dur * (0.36 + i * 0.04)));
  }

  // Impact clash burst + diagonal kinetic slash right at peak collision!
  setTimeout(() => {
    // Hit-stop: hold the card on the target for a moment, longer for heavier blows
    anim.currentTime = dur * LUNGE_CONTACT;
    anim.pause();
    setTimeout(() => anim.play(), Math.round((30 + weight * 130) * s));

    const slash = document.createElement('div');
    slash.className = 'vfx-lunge-slash';
    slash.style.left = `${toX}px`;
    slash.style.top = `${toY}px`;
    slash.style.setProperty('--lunge-ang', `${angleDeg + 35}deg`);
    layer.appendChild(slash);
    after(340, () => slash.remove());

    spawnImpact(toX, toY, weight, opts.blocked);
  }, Math.round(dur * LUNGE_CONTACT));

  const cleanup = () => {
    charger.remove();
    if (cardMini) cardMini.style.opacity = '';
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
}

// ===== PERSISTENT ANIMATED COMBAT CHEVRON ARROWS (DEAR DAYS STYLE) =====

let combatArrowLayer: HTMLElement | null = null;

export function clearCombatTargetingArrows(): void {
  if (combatArrowLayer) {
    combatArrowLayer.remove();
    combatArrowLayer = null;
  }
}

export function syncCombatTargetingArrows(
  fromSelector: string | null,
  toSelector: string | null,
  syncSelector?: string | null
): void {
  clearCombatTargetingArrows();
  if (!fromSelector || !toSelector) return;

  const from = getElementCenter(fromSelector);
  const to = getElementCenter(toSelector);
  if (!from || !to) return;

  const layer = getVfxLayer();
  const group = document.createElement('div');
  group.className = 'vfx-combat-arrows-group';

  const addChevronStream = (
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    variant: 'attack' | 'sync'
  ) => {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 20) return;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

    const track = document.createElement('div');
    track.className = `vfx-chevron-track ${variant}`;
    track.style.left = `${p1.x}px`;
    track.style.top = `${p1.y}px`;
    track.style.width = `${dist}px`;
    track.style.transform = `translateY(-50%) rotate(${angle}deg)`;

    const count = variant === 'attack' ? Math.max(4, Math.min(7, Math.floor(dist / 42))) : 3;
    for (let i = 0; i < count; i++) {
      const chev = document.createElement('div');
      chev.className = 'vfx-chevron';
      chev.style.left = `${((i + 0.5) / count) * 100}%`;
      chev.style.animationDelay = `${(i * 0.14).toFixed(2)}s`;
      chev.innerHTML = `
        <svg viewBox="0 0 28 36" width="28" height="36" aria-hidden="true">
          <polygon points="4,2 16,2 26,18 16,34 4,34 14,18" fill="currentColor" stroke="#082f49" stroke-width="2" stroke-linejoin="round" />
        </svg>
      `;
      track.appendChild(chev);
    }
    group.appendChild(track);
  };

  addChevronStream(from, to, 'attack');
  if (syncSelector) {
    const syncPt = getElementCenter(syncSelector);
    if (syncPt) addChevronStream(syncPt, from, 'sync');
  }

  layer.appendChild(group);
  combatArrowLayer = group;
}

// ===== SPELL / QUICK SPELL CAST ARCANE ANIMATION =====

export function animateSpellCast(opts: {
  fromRect?: DOMRect | null;
  graveSelector: string;
  accentColor: string;
  icon: string;
  name: string;
  isQuick: boolean;
  art?: string;
}): void {
  const layer = getVfxLayer();
  const s = speedScale();

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.44;
  const fromX = opts.fromRect ? opts.fromRect.left + opts.fromRect.width / 2 : cx;
  const fromY = opts.fromRect ? opts.fromRect.top + opts.fromRect.height / 2 : cy + 160;

  const flyDur = Math.round(280 * s);
  const holdDur = Math.round(900 * s);

  // 1. Flying spell card soaring from hand -> arena center
  const card = document.createElement('div');
  card.className = `vfx-spell-card ${opts.isQuick ? 'is-quick' : ''}`;
  card.style.left = `${fromX}px`;
  card.style.top = `${fromY}px`;
  card.style.setProperty('--sp-color', opts.accentColor);
  if (opts.art) {
    const img = document.createElement('img');
    img.className = 'vfx-lunge-art';
    img.src = opts.art;
    img.alt = '';
    card.appendChild(img);
  } else {
    card.style.background = `radial-gradient(circle at 50% 38%, ${opts.accentColor}88, #0f172a 76%)`;
    const iconEl = document.createElement('div');
    iconEl.className = 'vfx-fly-icon';
    iconEl.innerHTML = opts.icon;
    card.appendChild(iconEl);
  }
  const tagEl = document.createElement('div');
  tagEl.className = 'vfx-spell-tag';
  tagEl.textContent = opts.isQuick ? 'QUICK SPELL' : 'SPELL CAST';
  const nameEl = document.createElement('div');
  nameEl.className = 'vfx-lunge-name';
  nameEl.textContent = opts.name;
  card.appendChild(tagEl);
  card.appendChild(nameEl);
  layer.appendChild(card);

  const flyAnim = card.animate(
    [
      {
        transform: 'translate(-50%, -50%) scale(0.75) rotate(-10deg)',
        opacity: 0.85,
      },
      {
        transform: `translate(calc(${cx - fromX}px - 50%), calc(${cy - fromY}px - 50%)) scale(1.22) rotate(0deg)`,
        opacity: 1,
        filter: 'brightness(1.45)',
        offset: 0.36,
      },
      {
        transform: `translate(calc(${cx - fromX}px - 50%), calc(${cy - fromY}px - 50%)) scale(1.14) rotate(0deg)`,
        opacity: 1,
        filter: 'brightness(1.2)',
        offset: 0.78,
      },
      {
        transform: `translate(calc(${cx - fromX}px - 50%), calc(${cy - fromY - 26}px - 50%)) scale(1.45) rotate(0deg)`,
        opacity: 0,
        filter: 'brightness(2.4) blur(3px)',
      },
    ],
    {
      duration: flyDur + holdDur,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  );
  flyAnim.onfinish = () => card.remove();
  flyAnim.oncancel = () => card.remove();

  // 2. Twin rotating Arcane Magic Circle blossoms behind the card at center!
  setTimeout(() => {
    const sigil = document.createElement('div');
    sigil.className = 'vfx-spell-sigil';
    sigil.style.left = `${cx}px`;
    sigil.style.top = `${cy}px`;
    sigil.style.setProperty('--sp-color', opts.accentColor);
    sigil.style.setProperty('--sp-dur', `${Math.round(860 * s)}ms`);
    sigil.innerHTML = `
      <svg viewBox="0 0 180 180" width="180" height="180" aria-hidden="true">
        <circle cx="90" cy="90" r="82" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="14 7" />
        <circle cx="90" cy="90" r="64" fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.85" />
        <circle cx="90" cy="90" r="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="6 6" />
        <polygon points="90,12 158,128 22,128" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.9" />
        <polygon points="90,168 158,52 22,52" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.9" />
      </svg>
    `;
    layer.appendChild(sigil);
    setTimeout(() => sigil.remove(), Math.round(920 * s));

    // Radial arcane starlight burst
    spawnBurstAtPoint(cx, cy, opts.accentColor, 18, 2.25);
    if (opts.isQuick) {
      setTimeout(() => spawnBurstAtPoint(cx, cy, '#38bdf8', 10, 1.8), 60);
    }

    // Dissolving spell energy orbs streaming into Graveyard
    const gravePt = getElementCenter(opts.graveSelector);
    if (gravePt) {
      for (let i = 0; i < 3; i++) {
        spawnSoulOrb(
          cx + (Math.random() - 0.5) * 44,
          cy + (Math.random() - 0.5) * 32,
          gravePt.x,
          gravePt.y,
          opts.accentColor,
          Math.round((260 + i * 75) * s),
          i === 2
            ? () => {
                pulseZone(opts.graveSelector, opts.accentColor);
                spawnBurstAtPoint(gravePt.x, gravePt.y, opts.accentColor, 8, 1.1);
              }
            : undefined
        );
      }
    }
  }, flyDur);
}

// ===== POWER / HEALTH GOING UP OR DOWN =====

export interface StatChangeFx {
  slotSelector: string;
  stat: 'power' | 'hp';
  from: number;
  to: number;
  healed: boolean;
}

const STAT_BADGE = { power: '.stat-hex-power', hp: '.stat-shield-hp' } as const;
const STAT_NAME = { power: 'พลัง', hp: 'เลือด' } as const;

function statBadge(fx: StatChangeFx): HTMLElement | null {
  return document.querySelector<HTMLElement>(`${fx.slotSelector} .card-mini ${STAT_BADGE[fx.stat]}`);
}

function setStatTone(badge: HTMLElement, tone: string): void {
  badge.classList.toggle('is-up', tone === 'up');
  badge.classList.toggle('is-down', tone === 'down');
}

/** Counts a number on screen up or down, and always ends on the real value. */
export function countTo(el: HTMLElement | null, from: number, to: number, ms = 420): void {
  if (!el) return;
  const start = performance.now();
  const dur = paceMs(ms);
  const tick = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / dur));
    el.textContent = String(Math.round(from + (to - from) * t));
    if (t < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  el.textContent = String(from);
  requestAnimationFrame(tick);
}

/** Keeps the old number on the card until its effect plays. */
export function holdStat(fx: StatChangeFx): void {
  const badge = statBadge(fx);
  const num = badge?.querySelector<HTMLElement>('.stat-num');
  if (!badge || !num) return;
  num.textContent = String(fx.from);
  setStatTone(badge, '');
}

/** Raised: light and arrows climb the card while the number counts up. Lowered: the number drops with a shake. */
export function animateStatChange(fx: StatChangeFx): void {
  const badge = statBadge(fx);
  const rect = getElementRect(fx.slotSelector);
  if (!badge || !rect) return;
  const up = fx.to > fx.from;
  const layer = getVfxLayer();

  countTo(badge.querySelector<HTMLElement>('.stat-num'), fx.from, fx.to);
  setStatTone(badge, badge.dataset.tone ?? '');
  const move = up ? 'stat-rise' : 'stat-fall';
  badge.classList.remove('stat-rise', 'stat-fall');
  void badge.offsetWidth;
  badge.classList.add(move);
  after(900, () => badge.classList.remove(move));

  const color = up ? (fx.stat === 'power' ? '#ffb02e' : '#4ade80') : fx.stat === 'power' ? '#93b4ff' : '#ff6b6b';
  // Power on the left and health on the right, the same sides as on the card
  const x = rect.left + rect.width * (fx.stat === 'power' ? 0.3 : 0.7);

  if (up) {
    const glow = document.createElement('div');
    glow.className = 'vfx-stat-up';
    glow.style.setProperty('--su', color);
    glow.style.left = `${rect.left}px`;
    glow.style.top = `${rect.top}px`;
    glow.style.width = `${rect.width}px`;
    glow.style.height = `${rect.height}px`;
    const mark =
      fx.stat === 'power'
        ? '<path d="M12 2 22 13h-6v9H8v-9H2z"/>'
        : '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>';
    glow.innerHTML = [0, 1, 2, 3, 4]
      .map(
        (i) =>
          `<svg viewBox="0 0 24 24" aria-hidden="true" style="left:${12 + i * 18}%;--d:${(i * 37) % 5};--z:${0.75 + ((i * 3) % 4) * 0.16}">${mark}</svg>`
      )
      .join('');
    layer.appendChild(glow);
    after(1150, () => glow.remove());
  }

  const text = document.createElement('div');
  text.className = 'vfx-stat-text';
  text.style.left = `${x}px`;
  text.style.top = `${rect.top + rect.height * 0.42}px`;
  text.style.color = color;
  const amount = Math.abs(fx.to - fx.from);
  text.innerHTML = `<b>${up ? '+' : '−'}${amount}</b><small>${up && fx.healed ? 'ฟื้นเลือด' : STAT_NAME[fx.stat]}</small>`;
  layer.appendChild(text);
  after(1350, () => text.remove());
}

let shakeTimer: number | null = null;

/** strength 1 = the normal shake; about 0.5 is a tap and 3 is a huge blow. */
export function shakeArena(strength = 1): void {
  const mat = document.querySelector<HTMLElement>('.tabletop-mat');
  if (!mat) return;
  const ms = Math.round(220 + strength * 70);
  if (shakeTimer !== null) clearTimeout(shakeTimer);
  mat.style.setProperty('--shake', strength.toFixed(2));
  mat.style.setProperty('--shake-ms', `${ms}ms`);
  mat.classList.remove('vfx-shake');
  void mat.offsetWidth;
  mat.classList.add('vfx-shake');
  shakeTimer = window.setTimeout(() => {
    mat.classList.remove('vfx-shake');
    shakeTimer = null;
  }, ms + 30);
}

/** Turns an attack's power and Breakpoint into 0 (light tap) .. 1 (crushing blow). */
export function attackWeight(power: number, bp: number): number {
  const raw = Math.max(0, power - 2) / 12 + Math.max(0, bp - 1) * 0.25;
  return Math.min(1, raw);
}

/** Flash, shockwave and shake at the moment of contact, all scaled by weight. */
function spawnImpact(x: number, y: number, weight: number, blocked = false): void {
  const layer = getVfxLayer();
  const wave = document.createElement('div');
  wave.className = 'vfx-shockwave';
  wave.style.left = `${x}px`;
  wave.style.top = `${y}px`;
  wave.style.setProperty('--wave', `${Math.round(130 + weight * 330)}px`);
  layer.appendChild(wave);
  after(520, () => wave.remove());

  spawnBurstAtPoint(x, y, '#f59e0b', Math.round(10 + weight * 22), 1.3 + weight * 1.2);
  spawnBurstAtPoint(x, y, '#ffffff', Math.round(4 + weight * 8), 1 + weight * 0.6);
  if (weight >= 0.5) {
    const flash = document.createElement('div');
    flash.className = 'vfx-impact-flash';
    flash.style.setProperty('--flash', (weight * 0.4).toFixed(2));
    layer.appendChild(flash);
    after(260, () => flash.remove());
  }
  if (blocked) playSfx('block');
  if (!blocked || weight >= 0.35) playSfx('heavy', { volume: weight >= 0.35 ? 1 : 0.5 });
  shakeArena(0.5 + weight * 2.3);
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
  after(1450, () => toast.remove());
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
    after(1150, () => ring.remove());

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
      after(1450, () => p.remove());
    }
  }

  // Sleek revert banner (~1.85s)
  const banner = document.createElement('div');
  banner.className = 'vfx-revert-banner';
  banner.style.setProperty('--rev-color', color);
  banner.innerHTML = `
    <div class="vfx-revert-kicker">${uiIcon('soul', 12)} EXCARD ENDED ${uiIcon('soul', 12)}</div>
    <div class="vfx-revert-name">${escapeVfxText(normalName)} กลับสู่ร่างปกติ</div>
  `;
  layer.appendChild(banner);
  after(1900, () => banner.remove());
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

/** Drops every waiting effect and cut-in (leaving the game, restart, undo, the last blow). */
export function clearCutInQueue(): void {
  dropBeats();
  cutInQueue.length = 0;
  skipCurrentCutIn();
  document.body.classList.remove('fx-hold');
}

let cutInEndsAt = 0;

function cutInMs(): number {
  return fastMode ? 550 : 1500;
}

function playNextCutIn(): void {
  const ev = cutInQueue.shift();
  if (!ev) return;

  const layer = getVfxLayer();
  const duration = cutInMs();
  cutInEndsAt = performance.now() + duration;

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

// ===== SLOW CINEMATIC PHASE TRANSITION SEQUENCER =====

export interface PhaseStep {
  kicker: string;
  title: string;
  detail: string;
  icon: string;
  color: string;
  durationMs?: number;
  sfx?: SfxKind;
  onStart?: () => void;
}

let phaseQueue: PhaseStep[] = [];
let phaseCleanupFns: Array<() => void> = [];
let activePhaseEl: HTMLElement | null = null;
let activePhaseTimer: number | null = null;

export function isPhaseSequenceActive(): boolean {
  return activePhaseEl !== null || phaseQueue.length > 0;
}

export function animateUnitAwaken(slotSelector: string): void {
  const slotEl = document.querySelector<HTMLElement>(slotSelector);
  if (!slotEl) return;
  const card = slotEl.querySelector<HTMLElement>('.card-mini');
  if (card) {
    card.classList.remove('card-awaken-anim');
    void card.offsetWidth;
    card.classList.add('card-awaken-anim');
    after(720, () => card.classList.remove('card-awaken-anim'));
  }
  const rect = slotEl.getBoundingClientRect();
  if (rect.width > 0 || rect.height > 0) {
    spawnBurstAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, '#38bdf8', 10, 1.35);
  }
}

export function cancelPhaseSequence(): void {
  phaseQueue = [];
  if (activePhaseTimer !== null) {
    clearTimeout(activePhaseTimer);
    activePhaseTimer = null;
  }
  if (activePhaseEl) {
    activePhaseEl.remove();
    activePhaseEl = null;
  }
  for (const fn of phaseCleanupFns.splice(0)) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }
}

export function skipPhaseStep(): boolean {
  if (!activePhaseEl && phaseQueue.length === 0) return false;
  if (activePhaseTimer !== null) {
    clearTimeout(activePhaseTimer);
    activePhaseTimer = null;
  }
  if (activePhaseEl) {
    activePhaseEl.remove();
    activePhaseEl = null;
  }
  // Advance immediately to the next step (or finish & run cleanups)
  runNextPhaseStep();
  return true;
}

export function playPhaseSequence(steps: PhaseStep[], onCleanup?: () => void): void {
  cancelPhaseSequence();
  if (steps.length === 0) {
    onCleanup?.();
    return;
  }
  if (onCleanup) phaseCleanupFns.push(onCleanup);
  phaseQueue = [...steps];
  runNextPhaseStep();
}

function runNextPhaseStep(): void {
  const step = phaseQueue.shift();
  if (!step) {
    for (const fn of phaseCleanupFns.splice(0)) {
      try {
        fn();
      } catch {
        /* ignore */
      }
    }
    return;
  }

  const layer = getVfxLayer();
  const dur = Math.round((step.durationMs ?? 1250) * (fastMode ? 0.55 : 1));

  if (step.sfx) playSfx(step.sfx);
  try {
    step.onStart?.();
  } catch {
    /* ignore */
  }

  const banner = document.createElement('div');
  banner.className = 'vfx-phase-banner';
  banner.style.setProperty('--ph-color', step.color);
  banner.style.setProperty('--ph-dur', `${dur}ms`);
  banner.innerHTML = `
    <div class="vfx-phase-stripe"></div>
    <div class="vfx-phase-inner">
      <div class="vfx-phase-icon">${step.icon}</div>
      <div class="vfx-phase-text">
        <div class="vfx-phase-kicker">${step.kicker}</div>
        <div class="vfx-phase-title">${step.title}</div>
        <div class="vfx-phase-detail">${step.detail}</div>
      </div>
    </div>
    <div class="vfx-phase-progress"></div>
    <div class="vfx-phase-hint">กด Space เพื่อข้ามไปขั้นถัดไป</div>
  `;
  layer.appendChild(banner);
  activePhaseEl = banner;

  activePhaseTimer = window.setTimeout(() => {
    banner.remove();
    activePhaseEl = null;
    activePhaseTimer = null;
    runNextPhaseStep();
  }, dur);
}

// ===== VENGEANCE TRIGGER SLOW CINEMATIC + GIANT SWORD IMPALE =====

export function animateVengeanceCinematic(opts: {
  triggerName: string;
  victim?: {
    slotRect: DOMRect;
    graveSelector: string;
    accentColor: string;
    icon: string;
    name: string;
  } | null;
}): void {
  const layer = getVfxLayer();
  const s = speedScale();

  const revealMs = Math.round(1050 * s);
  const impactMs = Math.round(1280 * s);
  const totalMs = Math.round(2550 * s);

  // The sword falls for 0.4s before it strikes
  if (opts.victim) playSfx('swing', { delayMs: impactMs - 400 });

  // 1. Dark crimson dramatic vignette
  const vignette = document.createElement('div');
  vignette.className = 'vfx-vengeance-vignette';
  vignette.style.setProperty('--v-dur', `${totalMs}ms`);
  layer.appendChild(vignette);
  setTimeout(() => vignette.remove(), totalMs + 80);

  // 2. Dramatic Vengeance Trigger Banner (top-center so victim slot stays clearly visible!)
  const banner = document.createElement('div');
  banner.className = 'vfx-vengeance-banner';
  banner.style.setProperty('--v-dur', `${Math.round(2350 * s)}ms`);
  const subText = opts.victim
    ? `ลงทัณฑ์ผู้โจมตี! ดาบแห่งการล้างแค้นทำลาย "${opts.victim.name}" ลงสุสาน!`
    : 'Vengeance Phenomenon ทำงาน!';
  banner.innerHTML = `
    <div class="vfx-vengeance-emblem">${uiIcon('swords', 32)}</div>
    <div class="vfx-vengeance-body">
      <div class="vfx-vengeance-kicker">${uiIcon('spark', 12)} VENGEANCE PHENOMENON ${uiIcon('spark', 12)}</div>
      <div class="vfx-vengeance-title">${escapeVfxText(opts.triggerName)}</div>
      <div class="vfx-vengeance-sub">${escapeVfxText(subText)}</div>
    </div>
  `;
  layer.appendChild(banner);
  setTimeout(() => banner.remove(), Math.round(2400 * s));

  if (!opts.victim) return;

  const { slotRect, graveSelector, accentColor, icon, name } = opts.victim;
  const cx = slotRect.left + slotRect.width / 2;
  const cy = slotRect.top + slotRect.height / 2;

  // 3. Hold a phantom of the victim unit on its slot until the sword impales it!
  const ghost = document.createElement('div');
  ghost.className = 'vfx-vengeance-victim';
  ghost.style.left = `${cx}px`;
  ghost.style.top = `${cy}px`;
  ghost.style.width = `${slotRect.width - 4}px`;
  ghost.style.height = `${slotRect.height - 4}px`;
  ghost.style.background = `radial-gradient(circle at 50% 35%, ${accentColor}66, #141b29)`;
  const gIcon = document.createElement('div');
  gIcon.className = 'vfx-fly-icon';
  gIcon.innerHTML = icon;
  const gName = document.createElement('div');
  gName.className = 'vfx-fly-name';
  gName.textContent = name;
  ghost.appendChild(gIcon);
  ghost.appendChild(gName);
  layer.appendChild(ghost);

  // 4. Spinning Crimson Target Reticle locking onto the victim unit
  const reticle = document.createElement('div');
  reticle.className = 'vfx-vengeance-reticle';
  reticle.style.left = `${cx}px`;
  reticle.style.top = `${cy}px`;
  reticle.innerHTML = `
    <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
      <circle cx="60" cy="60" r="48" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="14 8" />
      <circle cx="60" cy="60" r="32" fill="none" stroke="#fde047" stroke-width="1.6" />
      <line x1="60" y1="2" x2="60" y2="24" stroke="#ef4444" stroke-width="3" />
      <line x1="60" y1="96" x2="60" y2="118" stroke="#ef4444" stroke-width="3" />
      <line x1="2" y1="60" x2="24" y2="60" stroke="#ef4444" stroke-width="3" />
      <line x1="96" y1="60" x2="118" y2="60" stroke="#ef4444" stroke-width="3" />
    </svg>
  `;
  layer.appendChild(reticle);

  // 5. Giant Crimson Spectral Sword plunges straight down into the unit!
  setTimeout(() => {
    const sword = document.createElement('div');
    sword.className = 'vfx-vengeance-sword';
    sword.style.left = `${cx}px`;
    sword.style.top = `${cy}px`;
    sword.style.setProperty('--sw-dur', `${Math.round(1350 * s)}ms`);
    sword.innerHTML = `
      <svg viewBox="0 0 96 260" width="96" height="260" aria-hidden="true">
        <defs>
          <linearGradient id="vSwordBlade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#991b1b" />
            <stop offset="45%" stop-color="#ffffff" />
            <stop offset="55%" stop-color="#fecaca" />
            <stop offset="100%" stop-color="#dc2626" />
          </linearGradient>
          <linearGradient id="vSwordGuard" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde047" />
            <stop offset="50%" stop-color="#b45309" />
            <stop offset="100%" stop-color="#fde047" />
          </linearGradient>
        </defs>
        <!-- Pommel & Hilt -->
        <polygon points="48,6 56,18 48,28 40,18" fill="url(#vSwordGuard)" stroke="#fef08a" stroke-width="1.2" />
        <rect x="43" y="26" width="10" height="36" rx="2" fill="#450a0a" stroke="#f59e0b" stroke-width="1.4" />
        <!-- Ornate Winged Crossguard -->
        <polygon points="10,64 48,54 86,64 76,76 48,70 20,76" fill="url(#vSwordGuard)" stroke="#fef08a" stroke-width="1.5" />
        <polygon points="48,58 55,66 48,74 41,66" fill="#ef4444" stroke="#ffffff" stroke-width="1.2" />
        <!-- Long Execution Blade -->
        <polygon points="36,72 60,72 56,214 48,254 40,214" fill="url(#vSwordBlade)" stroke="#fee2e2" stroke-width="1.5" />
        <!-- Center Fuller Glow -->
        <line x1="48" y1="76" x2="48" y2="236" stroke="#ffffff" stroke-width="2.5" opacity="0.9" />
      </svg>
    `;
    layer.appendChild(sword);
    setTimeout(() => sword.remove(), Math.round(1420 * s));
  }, revealMs);

  // 6. Sword Impact -> Impale Shockwave + Crimson Pillar + Victim Shatter!
  setTimeout(() => {
    ghost.remove();
    reticle.remove();
    playSfx('heavy');
    playSfx('crack');

    // Tall crimson impact pillar
    const pillar = document.createElement('div');
    pillar.className = 'vfx-summon-pillar';
    pillar.style.left = `${cx}px`;
    pillar.style.top = `${cy}px`;
    pillar.style.setProperty('--pillar-color', '#ef4444');
    layer.appendChild(pillar);
    after(680, () => pillar.remove());

    // Extra giant crimson shockwave ring
    spawnBurstAtPoint(cx, cy, '#ef4444', 24, 2.5);
    setTimeout(() => spawnBurstAtPoint(cx, cy, '#fde047', 10, 1.7), 65);

    // Full shatter + soul wisps into Graveyard!
    animateUnitDestroy({
      slotRect,
      graveSelector,
      accentColor,
      icon,
      name,
    });
  }, impactMs);
}

// ===== REVEAL CARD FROM DECK SPOTLIGHT =====

export function spawnRevealSpotlight(opts: {
  kicker: string;
  cardHtml: string;
  color: string;
  /** Unscaled length. */
  ms?: number;
}): void {
  const layer = getVfxLayer();
  document.querySelectorAll('.vfx-reveal-spotlight').forEach((el) => el.remove());
  const dur = paceMs(opts.ms ?? 1700);
  holdEffects(opts.ms ?? 1700);

  const wrap = document.createElement('div');
  wrap.className = 'vfx-reveal-spotlight';
  wrap.style.setProperty('--rev-c', opts.color);
  wrap.style.setProperty('--rev-dur', `${dur}ms`);
  wrap.innerHTML = `
    <div class="vfx-reveal-kicker">${opts.kicker}</div>
    ${opts.cardHtml}
  `;
  layer.appendChild(wrap);
  setTimeout(() => wrap.remove(), dur + 60);
}

// ===== ONLINE MATCH-START VS CLASH + 3D P1/P2 COIN TOSS =====

export interface MatchIntroSide {
  label: 'P1' | 'P2';
  playerName: string;
  leaderName: string;
  art?: string;
  accentColor: string;
  /** Trusted markup from factorTags(). */
  factorsHtml: string;
}

export function playOnlineMatchIntro(opts: {
  p1: MatchIntroSide;
  p2: MatchIntroSide;
  winnerSide: 'P1' | 'P2';
  winnerPlayerName: string;
  iGoFirst: boolean;
}): void {
  // Remove any previous intro overlay
  document.getElementById('match-intro-overlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'match-intro-overlay';
  overlay.className = 'match-intro-overlay';

  const renderPanel = (side: MatchIntroSide, align: 'left' | 'right') => `
    <div class="mi-fighter mi-${align}" style="--mi-accent:${side.accentColor};">
      <div class="mi-art-frame">
        ${
          side.art
            ? `<img src="${side.art}" alt="${escapeVfxText(side.leaderName)}" />`
            : `<div class="mi-art-fallback">${side.label}</div>`
        }
        <div class="mi-badge">${side.label}</div>
      </div>
      <div class="mi-info">
        <div class="mi-player-name">${escapeVfxText(side.playerName)}</div>
        <div class="mi-leader-name">${escapeVfxText(side.leaderName)}</div>
        <div class="mi-factors">${side.factorsHtml}</div>
      </div>
    </div>
  `;

  overlay.innerHTML = `
    <div class="mi-bg-slash" aria-hidden="true"></div>

    <!-- Stage 1: VS Clash -->
    <div class="mi-stage-vs">
      ${renderPanel(opts.p1, 'left')}
      <div class="mi-vs-center">
        <div class="mi-vs-ring"></div>
        <div class="mi-vs-text">VS</div>
      </div>
      ${renderPanel(opts.p2, 'right')}
    </div>

    <!-- Stage 2: 3D Two-Sided Coin Toss (P1 / P2) -->
    <div class="mi-stage-coin">
      <div class="mi-coin-kicker">ตัดสินผู้เริ่มก่อน — ทอยเหรียญ</div>
      <div class="mi-coin-arena">
        <div class="mi-coin-shadow"></div>
        <div class="mi-coin-wrap">
          <div class="mi-coin ${opts.winnerSide === 'P1' ? 'land-p1' : 'land-p2'}">
            <div class="mi-coin-face mi-coin-p1">
              <div class="mi-coin-rim"></div>
              <div class="mi-coin-label">P1</div>
              <div class="mi-coin-sub">${escapeVfxText(opts.p1.playerName)}</div>
            </div>
            <div class="mi-coin-face mi-coin-p2">
              <div class="mi-coin-rim"></div>
              <div class="mi-coin-label">P2</div>
              <div class="mi-coin-sub">${escapeVfxText(opts.p2.playerName)}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="mi-coin-result">
        <div class="mi-result-main">${opts.winnerSide} · ${escapeVfxText(opts.winnerPlayerName)} ได้เริ่มก่อน!</div>
        <div class="mi-result-sub ${opts.iGoFirst ? 'is-first' : 'is-second'}">
          ${opts.iGoFirst ? 'คุณได้เริ่มก่อน (เทิร์นแรกไม่จั่ว)' : 'คุณเริ่มหลัง (ได้จั่วการ์ดในเทิร์นแรกของคุณ)'}
        </div>
      </div>
    </div>

    <div class="mi-skip-hint">คลิกเพื่อข้าม</div>
  `;

  document.body.appendChild(overlay);
  playSfx('excard');

  const timers: number[] = [];
  const finish = () => {
    timers.forEach((id) => clearTimeout(id));
    overlay.classList.add('is-fading');
    window.setTimeout(() => overlay.remove(), 320);
  };

  overlay.addEventListener('click', finish, { once: true });

  // Switch from VS Clash -> Coin Toss at 2.0s
  timers.push(
    window.setTimeout(() => {
      overlay.classList.add('phase-coin');
      playSfx('draw');
    }, 2000)
  );

  // Coin lands & reveals winner at 3.55s
  timers.push(
    window.setTimeout(() => {
      overlay.classList.add('phase-result');
      playSfx('place');
    }, 3550)
  );

  // Auto-dismiss smoothly into Mulligan at 5.2s
  timers.push(
    window.setTimeout(() => {
      finish();
    }, 5200)
  );
}
