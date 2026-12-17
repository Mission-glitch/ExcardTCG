import './styles.css';
import { initAmbientBackground } from './bg3d';
import {
  animateCardDiscard,
  animateCardDraw,
  animateUnitDestroy,
  animateUnitSummon,
  clearCutInQueue,
  enqueueCutIn,
  isFastMode,
  isSoundEnabled,
  playSfx,
  pulseZone,
  shakeArena,
  skipCurrentCutIn,
  spawnAttackBeam,
  spawnBurstAt,
  spawnExcardCinematic,
  spawnExcardRevert,
  spawnFloatingTextAt,
  toggleFastMode,
  toggleSound,
} from './vfx';
import { FACTOR_META, getCardDef, ILLUSIA_DECK, KROV_DECK } from '../shared/cards';
import {
  activateExcard,
  advancePhase,
  canActivateExcard,
  canAttackWith,
  canDiscardForSoulNow,
  canPlayCardNow,
  canSoulbreakNow,
  canUseLeaderSkill,
  completeDiscardForSoul,
  createGame,
  declareAttack,
  discardForSoul,
  getCurrentHp,
  getEffectiveBp,
  getEffectiveCost,
  getEffectiveMaxHp,
  getEffectivePower,
  getPendingAttackStats,
  getValidAttackTargets,
  getValidInterceptors,
  getValidSyncSlot,
  isUnitCard,
  opponentOf,
  playCardFromHand,
  resolveCombat,
  resolvePendingChoice,
  soulbreakForSoul,
  useLeaderSkill,
} from '../shared/engine';
import {
  ALL_SLOTS,
  BACK_SLOTS,
  CardDef,
  CardInstance,
  FRONT_SLOTS,
  FrontSlotKey,
  GameState,
  PlayerId,
  PlayerState,
  SlotKey,
} from '../shared/types';

// Initialize 3D ambient background
const bgCanvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
initAmbientBackground(bgCanvas);

// App UI state
let state: GameState = createGame(ILLUSIA_DECK, KROV_DECK);
let undoStack: GameState[] = [];
let viewingSide: PlayerId = 0;

function saveUndoSnapshot(): void {
  undoStack.push(structuredClone(state));
  if (undoStack.length > 40) undoStack.shift();
}

function performUndo(): void {
  const prev = undoStack.pop();
  if (!prev) return;
  state = prev;
  selectedAttacker = null;
  selectedAttackForceSync = null;
  contextMenu = null;
  syncAutoView();
}

let newlyDrawnUids = new Set<string>();
let newlySummonedSlots = new Set<string>();

function renderWithVfx(prev: GameState): void {
  newlyDrawnUids.clear();
  newlySummonedSlots.clear();

  // Capture exact pre-render screen rects for hand cards and board slots
  const handRects = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('[data-hand-uid]').forEach((el) => {
    const uid = el.dataset.handUid;
    if (uid) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) handRects.set(uid, r);
    }
  });

  const slotRects = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('[data-slot-id]').forEach((el) => {
    const sid = el.dataset.slotId;
    if (sid) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) slotRects.set(sid, r);
    }
  });

  const drawnCards: { pid: PlayerId; card: CardInstance }[] = [];

  for (const pid of [0, 1] as PlayerId[]) {
    const prevHandUids = new Set(prev.players[pid].hand.map((c) => c.uid));
    for (const c of state.players[pid].hand) {
      if (!prevHandUids.has(c.uid)) {
        newlyDrawnUids.add(c.uid);
        drawnCards.push({ pid, card: c });
      }
    }
    for (const s of ALL_SLOTS) {
      if (!prev.players[pid].board[s] && state.players[pid].board[s]) {
        newlySummonedSlots.add(`${pid}:${s}`);
      }
    }
  }

  render();

  const next = state;
  requestAnimationFrame(() => {
    for (const pid of [0, 1] as PlayerId[]) {
      const pPrev = prev.players[pid];
      const pNext = next.players[pid];
      const graveSel = `[data-grave-zone="${pid}"]`;
      const soulSel = `[data-soul-zone="${pid}"]`;

      // 1. Excard flip (grand ~2.5s cinematic) & Revert (~1.85s power-down)
      if (!pPrev.leader.excarded && pNext.leader.excarded) {
        const lDef = getCardDef(pNext.leader.defId);
        const exColor = pNext.leader.defId === 'leader-krov' ? '#f59e0b' : '#d946ef';
        playSfx('excard');
        spawnExcardCinematic(
          `[data-slot-id="${pid}:leader"]`,
          lDef.exName ?? lDef.name,
          exColor,
          lDef.exArt
        );
        shakeArena();
      } else if (pPrev.leader.excarded && !pNext.leader.excarded) {
        const lDef = getCardDef(pNext.leader.defId);
        const revColor = pNext.leader.defId === 'leader-krov' ? '#fbbf24' : '#c084fc';
        playSfx('excard_revert');
        spawnExcardRevert(`[data-slot-id="${pid}:leader"]`, lDef.name, revColor);
      }

      // 2. Board summon & destroy (flashy slam + magic circle / crimson cross-slash + shatter)
      for (const s of ALL_SLOTS) {
        const oldC = pPrev.board[s];
        const newC = pNext.board[s];
        const sel = `[data-slot-id="${pid}:${s}"]`;
        if (!oldC && newC) {
          const def = getCardDef(newC.defId);
          const meta = FACTOR_META[def.factor];
          const fromRect =
            handRects.get(newC.uid) ??
            (def.kind === 'token' ? slotRects.get(`${pid}:leader`) ?? null : null);
          playSfx('summon');
          animateUnitSummon({
            fromRect,
            slotSelector: sel,
            accentColor: def.accentColor,
            icon: meta.icon,
            name: def.name,
          });
        } else if (oldC && !newC) {
          const def = getCardDef(oldC.defId);
          const meta = FACTOR_META[def.factor];
          const rect =
            slotRects.get(`${pid}:${s}`) ??
            document.querySelector<HTMLElement>(sel)?.getBoundingClientRect();
          playSfx('destroy');
          if (rect) {
            animateUnitDestroy({
              slotRect: rect,
              graveSelector: graveSel,
              accentColor: def.accentColor,
              icon: meta.icon,
              name: def.name,
            });
          } else {
            spawnBurstAt(sel, '#ef4444', 18, 1.8);
            spawnFloatingTextAt(sel, `💥 ${def.name} ถูกทำลาย!`, '#f87171');
            shakeArena();
          }
        }
      }

      // 3. Spell cast
      const castSpell = pNext.spellsCastThisTurn > pPrev.spellsCastThisTurn;
      if (castSpell) {
        playSfx('spell');
        spawnBurstAt(`[data-slot-id="${pid}:leader"]`, '#38bdf8', 16, 1.7);
        spawnFloatingTextAt(`[data-slot-id="${pid}:leader"]`, '✨ ร่ายเวท!', '#7dd3fc');
      }

      // 4. Discard card animation (hand -> graveyard) & Soul gain
      const soulDiff = pNext.soulPool - pPrev.soulPool;
      const prevGraveUids = new Set(pPrev.graveyard.map((c) => c.uid));
      const newGraveUids = new Set(
        pNext.graveyard.filter((c) => !prevGraveUids.has(c.uid)).map((c) => c.uid)
      );
      const discardedCards = pPrev.hand.filter((c) => {
        if (!newGraveUids.has(c.uid)) return false;
        const def = getCardDef(c.defId);
        if (castSpell && (def.kind === 'spell' || def.kind === 'quick')) return false;
        return true;
      });

      let playedDiscardAnim = false;
      for (const dc of discardedCards) {
        const def = getCardDef(dc.defId);
        const meta = FACTOR_META[def.factor];
        const fromRect = handRects.get(dc.uid);
        if (fromRect) {
          playedDiscardAnim = true;
          playSfx('discard');
          animateCardDiscard({
            fromRect,
            graveSelector: graveSel,
            soulSelector: soulDiff > 0 ? soulSel : undefined,
            soulGain: soulDiff > 0 ? soulDiff : 0,
            accentColor: def.accentColor,
            icon: meta.icon,
            name: def.name,
          });
        }
      }

      if (soulDiff > 0) {
        if (!playedDiscardAnim) {
          playSfx('discard');
          pulseZone(soulSel, '#46c8ff');
          spawnBurstAt(soulSel, '#46c8ff', 12, 1.4);
        }
        spawnFloatingTextAt(soulSel, `+${soulDiff} Soul ◆`, '#46c8ff');
      }

      // 5. Damage check & Triggers (shown via Dear Days Cut-In Queue below + zone burst)
      if (pNext.damage.length > pPrev.damage.length) {
        const added = pNext.damage[pNext.damage.length - 1];
        const def = getCardDef(added.defId);
        const dmgSel = `[data-dmg-zone="${pid}"]`;
        if (def.kind === 'trigger') {
          playSfx('trigger');
          spawnBurstAt(dmgSel, def.accentColor, 18, 2.0);
        } else {
          playSfx('damage');
          spawnBurstAt(dmgSel, '#ef4444', 14, 1.6);
          shakeArena();
        }
      }
    }

    // 6. Newly drawn cards (3D arc flip from Deck -> Hand with stagger)
    drawnCards.forEach(({ pid, card }, idx) => {
      const def = getCardDef(card.defId);
      const meta = FACTOR_META[def.factor];
      const delayMs = idx * 95;
      setTimeout(() => playSfx('draw'), Math.round(delayMs * (isFastMode() ? 0.55 : 1)));
      animateCardDraw({
        deckSelector: `[data-deck-zone="${pid}"]`,
        targetSelector: `[data-hand-uid="${card.uid}"]`,
        accentColor: def.accentColor,
        icon: meta.icon,
        name: def.name,
        delayMs,
      });
    });

    // 7. Attack beam declared
    if (!prev.combat && next.combat) {
      const fromSel = `[data-slot-id="${next.combat.attackerOwner}:${next.combat.attackerSlot}"]`;
      const toSel = `[data-slot-id="${next.combat.targetOwner}:${next.combat.targetSlot}"]`;
      playSfx('attack');
      spawnAttackBeam(fromSel, toSel, '#f59e0b');
    }

    // 8. Dear Days-style sequential Cut-In queue from new log events
    const prevTop = prev.log[0];
    const newLogs: string[] = [];
    for (const entry of next.log) {
      if (entry === prevTop) break;
      newLogs.push(entry);
    }
    newLogs.reverse(); // chronological order

    for (const raw of newLogs) {
      const clean = raw.replace(/^\[T\d+\]\s*/, '');
      // Skip Excard/Revert (already has its own grand cinematic) and plain turn/phase headers
      if (clean.startsWith('✨ EXCARD!') || clean.startsWith('🔄') || clean.startsWith('===') || clean.startsWith('—')) {
        continue;
      }

      // Named card skill `[ชื่อสกิล] ...`
      const skillMatch = clean.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (skillMatch) {
        enqueueCutIn({
          tag: 'SKILL ACTIVATE',
          icon: '✦',
          title: skillMatch[1],
          detail: skillMatch[2],
          color: '#f59e0b',
        });
        continue;
      }

      // Trigger activations
      if (clean.includes('Trigger')) {
        const color = clean.includes('Vengeance')
          ? '#ef4444'
          : clean.includes('Heal')
            ? '#22c55e'
            : clean.includes('Haunted')
              ? '#a855f7'
              : clean.includes('Liar')
                ? '#ec4899'
                : '#38bdf8';
        enqueueCutIn({
          tag: 'TRIGGER ACTIVATE',
          icon: '⚡',
          title: clean,
          detail: '',
          color,
        });
        continue;
      }

      // Damage Check
      if (clean.startsWith('⚡ ดาเมจเช็ค')) {
        enqueueCutIn({
          tag: 'DAMAGE CHECK',
          icon: '⚡',
          title: clean.replace('⚡ ', ''),
          detail: '',
          color: '#ef4444',
        });
        continue;
      }

      // Overkill pierce / Destroy / Block
      if (clean.startsWith('🔥')) {
        enqueueCutIn({
          tag: 'OVERKILL PIERCE!',
          icon: '🔥',
          title: clean.replace('🔥 ', ''),
          detail: '',
          color: '#f97316',
        });
        continue;
      }
      if (clean.startsWith('🛡')) {
        enqueueCutIn({
          tag: 'INTERCEPT',
          icon: '🛡',
          title: clean.replace('🛡 ', ''),
          detail: '',
          color: '#38bdf8',
        });
        continue;
      }
      if (clean.startsWith('💥')) {
        enqueueCutIn({
          tag: 'IMPACT',
          icon: '💥',
          title: clean.replace('💥 ', ''),
          detail: '',
          color: '#ef4444',
        });
        continue;
      }
      if (clean.includes('ร่ายเวท')) {
        enqueueCutIn({
          tag: 'SPELL CAST',
          icon: '📖',
          title: clean,
          detail: '',
          color: '#60a5fa',
        });
      }
    }
  });
}

function isCancellableChoice(): boolean {
  const ch = state.pendingChoice;
  if (!ch) return false;
  if (ch.type === 'choose_slot' && ch.purpose === 'play_card') return true;
  if (ch.type === 'choose_trigger_discard') return true;
  return false;
}
let autoSwitch = true;
let autoSync = true;
let selectedAttacker: SlotKey | 'leader' | null = null;
let selectedAttackForceSync: boolean | null = null;

interface ContextMenuItem {
  label: string;
  tone?: 'accent' | 'danger';
  run: () => void;
}

let contextMenu: {
  x: number;
  y: number;
  title: string;
  items: ContextMenuItem[];
} | null = null;
let hoveredCard: {
  def: CardDef;
  isEx?: boolean;
  effectivePower?: number;
  effectiveHp?: number;
  effectiveMaxHp?: number;
  effectiveCost?: number;
  effectiveBp?: number;
} | null = null;

function syncAutoView(): void {
  if (!autoSwitch) return;
  if (state.pendingChoice) {
    viewingSide = state.pendingChoice.actor;
  } else if (state.combat) {
    viewingSide = state.combat.targetOwner;
  } else {
    viewingSide = state.activePlayer;
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSoulDiamonds(count: number): string {
  if (count <= 0) return '<span style="opacity:0.45">0</span>';
  return '◆'.repeat(Math.min(count, 6));
}

function renderPortrait(p: PlayerState, isActive: boolean): string {
  const def = getCardDef(p.leader.defId);
  const ex = p.leader.excarded;
  const art = ex ? def.exArt : def.art;
  const displayName = ex ? def.exName ?? def.name : def.name;
  const cls = `portrait-box ${ex ? 'excarded' : ''} ${isActive ? 'active-turn' : ''}`;

  const imgHtml = art
    ? `<img class="portrait-img" src="${art}" alt="${escapeHtml(displayName)}" />`
    : `<div class="portrait-krov">${ex ? '👑' : '🛡'}</div>`;

  const badgeHtml = ex
    ? `<div class="portrait-badge ex">EXCARD</div>`
    : `<div class="portrait-badge">P${p.id + 1} · ดาเมจ ${p.damage.length}/10</div>`;

  return `
    <div class="${cls}" data-hover-leader="${p.id}">
      ${imgHtml}
      ${badgeHtml}
      <div class="portrait-name">${escapeHtml(displayName)}</div>
    </div>
  `;
}

function renderHandCard(
  p: PlayerState,
  inst: CardInstance,
  isBottom: boolean
): string {
  const def = getCardDef(inst.defId);
  const meta = FACTOR_META[def.factor];
  const effCost = getEffectiveCost(state, p.id, inst);
  const playable = isBottom && canPlayCardNow(state, p.id, inst);
  const canDiscard = isBottom && canDiscardForSoulNow(state, p.id);

  const statsHtml =
    def.kind === 'unit' || def.kind === 'token'
      ? `<div class="hc-stats">
           <span class="stat-hex-power">${def.power ?? 0}</span>
           <span class="stat-shield-hp">${def.hp ?? 0}</span>
         </div>`
      : `<div class="hc-stats">
           <span class="stat-bp">${def.kind === 'quick' ? 'Quick' : def.kind === 'domain' ? 'Domain' : def.kind === 'trigger' ? def.triggerType : 'เวท'}</span>
         </div>`;

  const discardBtn = canDiscard
    ? `<button class="hc-discard-btn" data-action="discard" data-player="${p.id}" data-uid="${inst.uid}" title="ทิ้งการ์ดนี้เพื่อรับ Soul">◆+${def.soul}</button>`
    : '';

  return `
    <div
      class="hand-card ${isBottom ? '' : 'opp-card'} ${playable ? 'playable' : ''}"
      data-action="${isBottom ? 'play-hand' : 'noop'}"
      data-player="${p.id}"
      data-uid="${inst.uid}"
      data-hand-uid="${inst.uid}"
      data-hover-hand="${p.id}:${inst.uid}"
    >
      <div class="hc-top">
        <div class="hc-cost">${effCost}</div>
        <div class="hc-soul-bar">${renderSoulDiamonds(def.soul)}</div>
        ${isBottom ? statsHtml : ''}
      </div>
      <div class="hc-art" style="border: 1px solid ${def.accentColor}55; background: radial-gradient(circle at 50% 40%, ${def.accentColor}44, #0f172a);">
        <span>${meta.icon}</span>
      </div>
      <div class="hc-banner" style="background: linear-gradient(90deg, ${meta.bg}, ${def.accentColor});">
        <span>${meta.icon}</span>
        <span>${escapeHtml(def.name)}</span>
      </div>
      ${isBottom ? `<div class="hc-text">${escapeHtml(def.text)}</div>` : ''}
      ${discardBtn}
    </div>
  `;
}

function renderBoardSlot(p: PlayerState, slot: SlotKey, isBottom: boolean): string {
  const inst = p.board[slot];
  const label = slot.startsWith('front')
    ? `หน้า ${Number(slot.slice(-1)) + 1}`
    : `หลัง ${Number(slot.slice(-1)) + 1}`;

  let cls = 'slot';
  let clickAction = '';

  // Pending slot choice
  if (
    state.pendingChoice?.type === 'choose_slot' &&
    state.pendingChoice.actor === p.id &&
    state.pendingChoice.allowedSlots.includes(slot)
  ) {
    cls += ' highlight-valid';
    clickAction = 'pick-slot';
  }
  // Pending unit choice
  else if (
    state.pendingChoice?.type === 'choose_unit' &&
    state.pendingChoice.targets.some((t) => t.owner === p.id && t.slot === slot)
  ) {
    cls += ' highlight-valid';
    clickAction = 'pick-unit';
  }
  // Combat: intercept highlight on defending side
  else if (
    state.combat &&
    state.combat.targetOwner === p.id &&
    state.pendingChoice === null &&
    getValidInterceptors(state).includes(slot as FrontSlotKey)
  ) {
    cls += ' highlight-intercept';
    clickAction = 'pick-intercept';
  }
  // Battle: selecting attacker on active side
  else if (
    state.phase === 'Battle' &&
    state.combat === null &&
    state.pendingChoice === null &&
    state.activePlayer === p.id &&
    isBottom &&
    canAttackWith(state, p.id, slot)
  ) {
    cls += selectedAttacker === slot ? ' selected-attacker' : ' highlight-attack';
    clickAction = 'select-attacker';
  }
  // Battle: selecting target on enemy side
  else if (
    selectedAttacker !== null &&
    state.activePlayer !== p.id &&
    getValidAttackTargets(state, state.activePlayer).includes(slot)
  ) {
    cls += ' highlight-target';
    clickAction = 'attack-target';
  }

  let inner = `<span class="slot-label">${label}</span>`;
  if (inst) {
    const def = getCardDef(inst.defId);
    const meta = FACTOR_META[def.factor];
    const unit = isUnitCard(inst);
    const pow = unit ? getEffectivePower(state, p.id, slot) : 0;
    const hp = unit ? getCurrentHp(state, p.id, slot) : 0;
    const bp = unit ? getEffectiveBp(state, p.id, slot) : 0;

    const topStats = unit
      ? `<div class="card-mini-top">
           <span class="stat-hex-power">⚔${pow}</span>
           <span class="stat-bp">BP${bp}</span>
           <span class="stat-shield-hp">❤${hp}</span>
         </div>`
      : `<div class="card-mini-top"><span class="stat-bp">Domain</span></div>`;

    inner = `
      <div class="card-mini ${inst.rested ? 'rested' : ''}" style="background: radial-gradient(circle at 50% 35%, ${def.accentColor}55, #141b29);" data-hover-board="${p.id}:${slot}">
        ${topStats}
        <div style="text-align:center;font-size:18px;line-height:1;">${meta.icon}</div>
        <div class="card-mini-name">${escapeHtml(def.name)}</div>
      </div>
    `;
  }

  return `
    <div class="${cls}" data-action="${clickAction}" data-player="${p.id}" data-slot="${slot}" data-slot-id="${p.id}:${slot}">
      ${inner}
    </div>
  `;
}

function renderLeaderSlot(p: PlayerState, isBottom: boolean): string {
  const def = getCardDef(p.leader.defId);
  const ex = p.leader.excarded;
  const art = ex ? def.exArt : def.art;
  const name = ex ? def.exName ?? def.name : def.name;
  const bp = getEffectiveBp(state, p.id, 'leader');

  const exReady = isBottom && canActivateExcard(state, p.id);

  let cls = 'slot leader-slot';
  if (ex) {
    cls += p.leader.defId === 'leader-krov' ? ' excard-aura aura-krov' : ' excard-aura';
  } else if (exReady) {
    cls += ' excard-ready';
  }
  let clickAction = '';

  if (
    state.phase === 'Battle' &&
    state.combat === null &&
    state.pendingChoice === null &&
    state.activePlayer === p.id &&
    isBottom &&
    canAttackWith(state, p.id, 'leader')
  ) {
    cls += selectedAttacker === 'leader' ? ' selected-attacker' : ' highlight-attack';
    clickAction = 'select-attacker';
  } else if (
    selectedAttacker !== null &&
    state.activePlayer !== p.id &&
    getValidAttackTargets(state, state.activePlayer).includes('leader')
  ) {
    cls += ' highlight-target';
    clickAction = 'attack-target';
  }

  const bgHtml = art
    ? `<img class="card-mini-bg" src="${art}" alt="${escapeHtml(name)}" />`
    : `<div style="position:absolute;inset:0;background:radial-gradient(circle,#475569,#0f172a);display:flex;align-items:center;justify-content:center;font-size:26px;">${ex ? '👑' : '🛡'}</div>`;

  const exBtnHtml = exReady
    ? `<button class="excard-btn-on-leader" data-action="activate-excard" data-player="${p.id}" title="กดเพื่อปลุกพลัง Excard!">★ EXCARD ★</button>`
    : '';

  return `
    <div class="${cls}" data-action="${clickAction}" data-player="${p.id}" data-slot="leader" data-slot-id="${p.id}:leader" data-hover-leader="${p.id}">
      <div class="card-mini ${p.leader.rested ? 'rested' : ''} ${ex ? 'excarded' : ''}">
        ${bgHtml}
        <div class="card-mini-top">
          <span class="stat-bp">${ex ? '★ EX' : 'LEADER'}</span>
          <span class="stat-bp">BP ${bp}</span>
        </div>
        <div class="card-mini-name">${escapeHtml(name)}</div>
      </div>
      ${exBtnHtml}
    </div>
  `;
}

function renderSideZonesLeft(p: PlayerState): string {
  return `
    <div class="side-zones">
      <div class="soul-pill" data-soul-zone="${p.id}">
        <span>◆ พูล Soul</span>
        <span class="soul-val">${p.soulPool}</span>
      </div>
      <div class="pile-row">
        <div class="pile-box" data-deck-zone="${p.id}">
          <div>กอง</div>
          <div class="pile-num">${p.deck.length}</div>
        </div>
        <div class="pile-box" data-grave-zone="${p.id}">
          <div>สุสาน</div>
          <div class="pile-num">${p.graveyard.length}</div>
        </div>
        <div class="pile-box">
          <div>Exile</div>
          <div class="pile-num">${p.exile.length}</div>
        </div>
      </div>
      <div class="pile-box" style="font-size:10px;color:#94a3b8;">
        เวทเทิร์นนี้: <strong style="color:#38bdf8">${p.spellsCastThisTurn}</strong>
      </div>
    </div>
  `;
}

function renderSideZonesRight(p: PlayerState, isBottom: boolean): string {
  const canSB = isBottom && canSoulbreakNow(state, p.id);
  const chips = p.damage
    .map((c) => {
      const def = getCardDef(c.defId);
      const soulVal = def.triggerType === 'Haunted' ? 6 : def.soul;
      const isHealPick =
        state.pendingChoice?.type === 'choose_heal_damage' &&
        state.pendingChoice.actor === p.id;
      const sbReady = !c.faceDown && canSB;
      const act = isHealPick ? 'pick-heal-damage' : sbReady ? 'soulbreak' : 'noop';
      return `
        <div
          class="dmg-chip ${c.faceDown ? 'face-down' : ''} ${sbReady || isHealPick ? 'sb-ready' : ''}"
          data-action="${act}"
          data-player="${p.id}"
          data-uid="${c.uid}"
          data-hover-dmg="${p.id}:${c.uid}"
          title="${c.faceDown ? 'คว่ำแล้ว' : `${def.name} (คลิกเพื่อ SB รับ Soul +${soulVal})`}"
        >
          ${c.faceDown ? '×' : soulVal}
        </div>
      `;
    })
    .join('');

  return `
    <div class="side-zones">
      <div class="damage-zone" data-dmg-zone="${p.id}">
        <div class="zone-header">
          <span>โซนดาเมจ</span>
          <span style="color:${p.damage.length >= 8 ? '#ef4444' : '#fca5a5'}">${p.damage.length}/10</span>
        </div>
        <div class="damage-cards">
          ${chips || '<span style="font-size:10px;color:#64748b;">ยังไม่มีดาเมจ</span>'}
        </div>
        ${canSB ? '<div style="font-size:9px;color:#7dd3fc;margin-top:auto;">คลิกการ์ดหงายเพื่อ SB รับ Soul</div>' : ''}
      </div>
    </div>
  `;
}

function renderBoardHalf(p: PlayerState, isBottom: boolean): string {
  const frontRow = `<div class="board-row">${FRONT_SLOTS.map((s) => renderBoardSlot(p, s, isBottom)).join('')}</div>`;
  const leaderRow = `<div class="leader-row">${renderLeaderSlot(p, isBottom)}</div>`;
  const backRow = `<div class="board-row">${BACK_SLOTS.map((s) => renderBoardSlot(p, s, isBottom)).join('')}</div>`;

  // Bottom player: Front (top), Leader (middle), Back (bottom)
  // Top player (mirror): Back (top), Leader (middle), Front (bottom facing us)
  const centerHtml = isBottom
    ? `<div class="side-313">${frontRow}${leaderRow}${backRow}</div>`
    : `<div class="side-313">${backRow}${leaderRow}${frontRow}</div>`;

  return `
    <div class="board-half">
      ${renderSideZonesLeft(p)}
      ${centerHtml}
      ${renderSideZonesRight(p, isBottom)}
    </div>
  `;
}

function renderActionBanner(): string {
  // Pending choice banner
  if (state.pendingChoice) {
    const ch = state.pendingChoice;
    if (ch.type === 'choose_yes_no') {
      return `
        <div class="action-banner">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          <div class="action-banner-btns">
            <button class="btn btn-primary" data-action="choice-yes">${escapeHtml(ch.yesLabel)}</button>
            <button class="btn" data-action="choice-no">${escapeHtml(ch.noLabel)}</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_trigger_discard') {
      return `
        <div class="action-banner">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          <div class="action-banner-btns">
            <button class="btn btn-primary" data-action="trigger-soul">รับ Soul +5</button>
            <button class="btn btn-gold" data-action="trigger-draw">จั่วการ์ด 1 ใบ</button>
            <button class="btn" data-action="cancel-choice">ยกเลิก</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_revealed_order') {
      return `
        <div class="action-banner">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          <div class="action-banner-btns">
            <button class="btn btn-primary" data-action="reveal-top">วางบนสุดของกอง</button>
            <button class="btn btn-gold" data-action="reveal-bottom">วางใต้กอง</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_grave_spell') {
      const p = state.players[ch.actor];
      const btns = ch.cardUids
        .map((uid) => {
          const c = p.graveyard.find((g) => g.uid === uid);
          if (!c) return '';
          const def = getCardDef(c.defId);
          return `<button class="btn btn-primary" data-action="pick-grave-spell" data-uid="${uid}">${escapeHtml(def.name)}</button>`;
        })
        .join('');
      return `
        <div class="action-banner">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          <div class="action-banner-btns">${btns}</div>
        </div>
      `;
    }
    return `
      <div class="action-banner">
        <div class="action-banner-title">👉 ${escapeHtml(ch.prompt)} (คลิกช่องที่เรืองแสงบนกระดาน)</div>
        ${
          isCancellableChoice()
            ? `<div class="action-banner-btns"><button class="btn" data-action="cancel-choice">ยกเลิก</button></div>`
            : ''
        }
      </div>
    `;
  }

  // Combat defense banner
  if (state.combat) {
    const stats = getPendingAttackStats(state);
    const validInterceptors = getValidInterceptors(state);
    const targetingLeader = state.combat.targetSlot === 'leader';
    const defName = state.players[state.combat.targetOwner].name;

    const hint =
      targetingLeader && validInterceptors.length > 0
        ? 'คลิกยูนิตแถวหน้าสีฟ้าเพื่อ "รับแทน" หรือใช้เวท Quick / Soulbreak ก่อนกดยืนยัน'
        : 'สามารถใช้เวท Quick / ทิ้งการ์ดรับ Soul / Soulbreak ได้ก่อนกดยืนยัน';

    return `
      <div class="action-banner">
        <div class="action-banner-title">
          ⚔ กำลังโจมตี ${targetingLeader ? `Leader (${escapeHtml(defName)})` : 'ยูนิต/Domain'} — พลังโจมตี ${stats.power} · BP ${stats.bp}
        </div>
        <div style="font-size:11px;color:#cbd5e1;">${hint}</div>
        <div class="action-banner-btns">
          <button class="btn btn-danger" data-action="resolve-no-intercept">
            ${targetingLeader ? 'ไม่รับแทน (ปล่อยเข้า Leader)' : 'ยืนยันรับการโจมตี'}
          </button>
        </div>
      </div>
    `;
  }

  // Selected attacker banner
  if (selectedAttacker !== null) {
    const syncSlot = getValidSyncSlot(state, state.activePlayer, selectedAttacker);
    const willSync = selectedAttackForceSync ?? autoSync;
    const syncHint = syncSlot
      ? ` · Synchronize: ${willSync ? 'เปิด (จะบูสต์พร้อมแถวหลัง)' : 'ปิด (โจมตีเดี่ยว)'}`
      : '';
    return `
      <div class="action-banner">
        <div class="action-banner-title">🎯 คลิกเป้าหมายที่เรืองแสงสีแดงฝั่งตรงข้ามเพื่อโจมตี${syncHint}</div>
        <div class="action-banner-btns">
          <button class="btn" data-action="cancel-attack">ยกเลิกการเลือก</button>
        </div>
      </div>
    `;
  }

  return '';
}

function renderZoomPanel(): string {
  if (!hoveredCard) {
    return `<div class="zoom-empty">เอาเมาส์ชี้การ์ดใบใดก็ได้<br/>เพื่อดูรายละเอียดและเอฟเฟคภาษาไทยชัดๆ</div>`;
  }
  const { def, isEx, effectivePower, effectiveHp, effectiveMaxHp, effectiveCost, effectiveBp } =
    hoveredCard;
  const art = isEx ? def.exArt : def.art;
  const name = isEx ? def.exName ?? def.name : def.name;
  const text = isEx ? def.exText ?? def.text : def.text;
  const meta = FACTOR_META[def.factor];

  const stats: string[] = [];
  if (def.kind !== 'leader') {
    stats.push(`คอส: ${effectiveCost ?? def.cost}`);
    stats.push(`Soul: ${def.soul}`);
  } else {
    stats.push(`BP: ${effectiveBp ?? def.bp ?? 1}`);
    stats.push(isEx ? 'ร่าง EXCARD' : 'ร่างปกติ');
  }
  if (def.kind === 'unit' || def.kind === 'token') {
    stats.push(`พลัง: ${effectivePower ?? def.power ?? 0}`);
    stats.push(`เลือด: ${effectiveHp ?? def.hp ?? 0}/${effectiveMaxHp ?? def.hp ?? 0}`);
    stats.push(`BP: ${effectiveBp ?? def.bp ?? 1}`);
  }

  return `
    ${
      art
        ? `<div class="zoom-card-art"><img src="${art}" alt="${escapeHtml(name)}" /></div>`
        : `<div class="zoom-card-art" style="padding:18px;text-align:center;font-size:36px;background:radial-gradient(circle,${def.accentColor}66,#0f172a);">${meta.icon}</div>`
    }
    <div style="font-size:13px;font-weight:700;color:var(--gold-bright);">${escapeHtml(name)}</div>
    <div class="zoom-stat-row">
      <span class="zoom-tag" style="border-color:${meta.color};color:${meta.color};">${meta.icon} ${def.factors ? def.factors.join(' / ') : def.factor}</span>
      ${stats.map((s) => `<span class="zoom-tag">${s}</span>`).join('')}
    </div>
    <div class="zoom-card-meta">${escapeHtml(text)}</div>
  `;
}

function render(): void {
  const app = document.getElementById('app')!;
  const bottomP = state.players[viewingSide];
  const topP = state.players[opponentOf(viewingSide)];
  const activeP = state.players[state.activePlayer];

  const phaseBtnLabel =
    state.phase === 'Showdown' ? 'เข้าสู่เฟส Battle ⚔' : 'จบเทิร์น ⏭';
  const phaseBtnDisabled =
    state.winner !== null || state.pendingChoice !== null || state.combat !== null;

  const leaderSkillReady = canUseLeaderSkill(state, viewingSide);
  const leaderSkillLabel =
    bottomP.leader.defId === 'leader-illusia'
      ? '✨ [ไพ่ในแขนเสื้อ] SB(1)'
      : '🛡 [เรียกพล] SB(1)';

  const winnerHtml =
    state.winner !== null
      ? `
      <div class="winner-overlay">
        <div class="winner-card">
          <h2>🏆 ${escapeHtml(state.players[state.winner].name)} ชนะ!</h2>
          <p style="color:#cbd5e1;margin-bottom:18px;">${escapeHtml(state.winReason ?? '')}</p>
          <button class="btn btn-gold" data-action="restart" style="width:auto;padding:10px 24px;">เล่นใหม่อีกครั้ง</button>
        </div>
      </div>`
      : '';

  app.innerHTML = `
    <!-- Top-left: Bottom player's portrait (like reference layout) -->
    <div class="corner-portrait" style="grid-column:1;grid-row:1;">
      ${renderPortrait(bottomP, state.activePlayer === bottomP.id)}
    </div>

    <!-- Top-center: Opponent Hand -->
    <div class="opp-hand-bar">
      ${topP.hand.map((c) => renderHandCard(topP, c, false)).join('')}
    </div>

    <!-- Top-right: Top player's portrait -->
    <div class="corner-portrait" style="grid-column:3;grid-row:1;">
      ${renderPortrait(topP, state.activePlayer === topP.id)}
    </div>

    <!-- Left Controls & Battle Log -->
    <div class="left-panel">
      <div class="turn-status">
        <div class="turn-player">เทิร์น ${state.turn} · ${escapeHtml(activeP.name.split(' ')[0])}</div>
        <div class="phase-name">${state.phase} Phase</div>
      </div>
      <button class="btn btn-primary" data-action="next-phase" ${phaseBtnDisabled ? 'disabled' : ''}>
        ${phaseBtnLabel}
      </button>
      <button class="btn btn-gold" data-action="leader-skill" ${leaderSkillReady ? '' : 'disabled'}>
        ${leaderSkillLabel}
      </button>
      <button class="btn btn-toggle ${autoSync ? 'on' : ''}" data-action="toggle-sync">
        Auto-Sync: ${autoSync ? 'ON' : 'OFF'}
      </button>
      <button class="btn btn-toggle ${isSoundEnabled() ? 'on' : ''}" data-action="toggle-sound">
        🔊 Sound: ${isSoundEnabled() ? 'ON' : 'OFF'}
      </button>
      <button class="btn btn-toggle ${isFastMode() ? '' : 'on'}" data-action="toggle-speed">
        ⚡ เอฟเฟค: ${isFastMode() ? 'เร็ว' : 'ปกติ (Dear Days)'}
      </button>
      <button class="btn" data-action="undo" ${undoStack.length === 0 ? 'disabled' : ''}>
        ↩ ย้อนกลับ (Undo${undoStack.length > 0 ? ` ${undoStack.length}` : ''})
      </button>
      <button class="btn" data-action="restart">Restart Game</button>
      <div class="log-box">
        ${state.log.map((l) => `<div class="log-entry">${escapeHtml(l)}</div>`).join('')}
      </div>
    </div>

    <!-- Center 2.5D Tilted Tabletop -->
    <div class="arena-wrapper">
      <div class="tabletop-mat">
        ${renderBoardHalf(topP, false)}
        <div class="mat-divider">
          <div class="phase-pill-center">EXCARD · ${state.phase.toUpperCase()}</div>
        </div>
        ${renderBoardHalf(bottomP, true)}
      </div>
    </div>

    <!-- Right Controls & Zoom Preview -->
    <div class="right-panel">
      <button class="btn btn-primary" data-action="switch-side">Switch Side (P${viewingSide + 1})</button>
      <button class="btn btn-toggle ${autoSwitch ? 'on' : ''}" data-action="toggle-autoswitch">
        Auto-Switch: ${autoSwitch ? 'ON' : 'OFF'}
      </button>
      <div class="zoom-panel" id="zoom-panel">
        ${renderZoomPanel()}
      </div>
    </div>

    <!-- Bottom Hand -->
    <div class="my-hand-bar">
      ${bottomP.hand.map((c) => renderHandCard(bottomP, c, true)).join('')}
    </div>

    ${renderActionBanner()}
    ${renderContextMenu()}
    ${winnerHtml}
  `;
}

function renderContextMenu(): string {
  if (!contextMenu || contextMenu.items.length === 0) return '';
  const menuWidth = 215;
  const estHeight = 40 + contextMenu.items.length * 42;
  const left = Math.min(contextMenu.x, window.innerWidth - menuWidth - 10);
  const top = Math.min(contextMenu.y, window.innerHeight - estHeight - 10);

  return `
    <div class="context-menu" style="left:${Math.max(8, left)}px;top:${Math.max(8, top)}px;">
      <div class="context-menu-header">${escapeHtml(contextMenu.title)}</div>
      ${contextMenu.items
        .map(
          (item, i) => `
        <button class="context-menu-item ${item.tone ?? ''}" data-action="ctx-item" data-ctx-idx="${i}">
          ${escapeHtml(item.label)}
        </button>`
        )
        .join('')}
    </div>
  `;
}

// Event delegation
document.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!target) {
    if (contextMenu) {
      contextMenu = null;
      render();
    }
    return;
  }
  const action = target.dataset.action;
  if (action === 'ctx-item') {
    const idx = Number(target.dataset.ctxIdx);
    const item = contextMenu?.items[idx];
    contextMenu = null;
    if (item) {
      const prev = structuredClone(state);
      saveUndoSnapshot();
      item.run();
      syncAutoView();
      renderWithVfx(prev);
      return;
    }
    render();
    return;
  }

  contextMenu = null;
  if (!action || action === 'noop') {
    render();
    return;
  }

  const prevSnapshot = structuredClone(state);
  const player = Number(target.dataset.player) as PlayerId;
  const uid = target.dataset.uid ?? '';
  const slot = target.dataset.slot as SlotKey | 'leader';

  switch (action) {
    case 'restart':
      state = createGame(ILLUSIA_DECK, KROV_DECK);
      undoStack = [];
      viewingSide = 0;
      selectedAttacker = null;
      selectedAttackForceSync = null;
      hoveredCard = null;
      break;
    case 'undo':
      performUndo();
      break;
    case 'cancel-choice':
      if (isCancellableChoice()) {
        state.pendingChoice = null;
      }
      break;
    case 'switch-side':
      viewingSide = opponentOf(viewingSide);
      selectedAttacker = null;
      selectedAttackForceSync = null;
      break;
    case 'toggle-autoswitch':
      autoSwitch = !autoSwitch;
      break;
    case 'toggle-sync':
      autoSync = !autoSync;
      break;
    case 'toggle-sound':
      toggleSound();
      break;
    case 'toggle-speed':
      toggleFastMode();
      break;
    case 'next-phase':
      saveUndoSnapshot();
      selectedAttacker = null;
      selectedAttackForceSync = null;
      advancePhase(state);
      syncAutoView();
      break;
    case 'leader-skill':
      saveUndoSnapshot();
      useLeaderSkill(state, viewingSide);
      syncAutoView();
      break;
    case 'activate-excard':
      e.stopPropagation();
      saveUndoSnapshot();
      activateExcard(state, player);
      syncAutoView();
      break;
    case 'discard':
      e.stopPropagation();
      saveUndoSnapshot();
      discardForSoul(state, player, uid);
      syncAutoView();
      break;
    case 'play-hand':
      saveUndoSnapshot();
      playCardFromHand(state, player, uid);
      syncAutoView();
      break;
    case 'soulbreak':
      saveUndoSnapshot();
      soulbreakForSoul(state, player, uid);
      break;
    case 'pick-slot':
      saveUndoSnapshot();
      resolvePendingChoice(state, { slot: slot as SlotKey });
      syncAutoView();
      break;
    case 'pick-unit':
      saveUndoSnapshot();
      resolvePendingChoice(state, { targetOwner: player, targetSlot: slot as SlotKey });
      syncAutoView();
      break;
    case 'pick-grave-spell':
      saveUndoSnapshot();
      resolvePendingChoice(state, { cardUid: uid });
      syncAutoView();
      break;
    case 'pick-heal-damage':
      saveUndoSnapshot();
      resolvePendingChoice(state, { cardUid: uid });
      syncAutoView();
      break;
    case 'choice-yes':
      saveUndoSnapshot();
      resolvePendingChoice(state, { yes: true });
      syncAutoView();
      break;
    case 'choice-no':
      saveUndoSnapshot();
      resolvePendingChoice(state, { yes: false });
      syncAutoView();
      break;
    case 'trigger-soul':
      saveUndoSnapshot();
      resolvePendingChoice(state, { drawInstead: false });
      syncAutoView();
      break;
    case 'trigger-draw':
      saveUndoSnapshot();
      resolvePendingChoice(state, { drawInstead: true });
      syncAutoView();
      break;
    case 'reveal-top':
      saveUndoSnapshot();
      resolvePendingChoice(state, { putOnTop: true });
      syncAutoView();
      break;
    case 'reveal-bottom':
      saveUndoSnapshot();
      resolvePendingChoice(state, { putOnTop: false });
      syncAutoView();
      break;
    case 'select-attacker':
      selectedAttacker = selectedAttacker === slot ? null : slot;
      selectedAttackForceSync = null;
      break;
    case 'cancel-attack':
      selectedAttacker = null;
      selectedAttackForceSync = null;
      break;
    case 'attack-target':
      if (selectedAttacker !== null) {
        saveUndoSnapshot();
        const useSync = selectedAttackForceSync ?? autoSync;
        declareAttack(state, state.activePlayer, selectedAttacker, slot, useSync);
        selectedAttacker = null;
        selectedAttackForceSync = null;
        syncAutoView();
      }
      break;
    case 'pick-intercept':
      saveUndoSnapshot();
      playSfx('intercept');
      resolveCombat(state, slot as FrontSlotKey);
      syncAutoView();
      break;
    case 'resolve-no-intercept':
      saveUndoSnapshot();
      resolveCombat(state, null);
      syncAutoView();
      break;
  }

  if (action === 'restart' || action === 'undo') {
    clearCutInQueue();
    newlyDrawnUids.clear();
    newlySummonedSlots.clear();
    render();
  } else {
    renderWithVfx(prevSnapshot);
  }
});

// Hover preview updates ONLY the zoom panel (no full re-render flicker!)
document.addEventListener('mouseover', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>(
    '[data-hover-hand], [data-hover-board], [data-hover-leader], [data-hover-dmg]'
  );
  if (!el) return;

  if (el.dataset.hoverLeader !== undefined) {
    const pid = Number(el.dataset.hoverLeader) as PlayerId;
    const p = state.players[pid];
    hoveredCard = {
      def: getCardDef(p.leader.defId),
      isEx: p.leader.excarded,
      effectiveBp: getEffectiveBp(state, pid, 'leader'),
    };
  } else if (el.dataset.hoverHand) {
    const [pidStr, uid] = el.dataset.hoverHand.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].hand.find((h) => h.uid === uid);
    if (c) {
      hoveredCard = {
        def: getCardDef(c.defId),
        effectiveCost: getEffectiveCost(state, pid, c),
      };
    }
  } else if (el.dataset.hoverBoard) {
    const [pidStr, slot] = el.dataset.hoverBoard.split(':');
    const pid = Number(pidStr) as PlayerId;
    const s = slot as SlotKey;
    const c = state.players[pid].board[s];
    if (c) {
      hoveredCard = {
        def: getCardDef(c.defId),
        effectivePower: getEffectivePower(state, pid, s),
        effectiveHp: getCurrentHp(state, pid, s),
        effectiveMaxHp: getEffectiveMaxHp(state, pid, s),
        effectiveBp: getEffectiveBp(state, pid, s),
      };
    }
  } else if (el.dataset.hoverDmg) {
    const [pidStr, uid] = el.dataset.hoverDmg.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].damage.find((d) => d.uid === uid);
    if (c && !c.faceDown) {
      hoveredCard = { def: getCardDef(c.defId) };
    }
  }

  const zoom = document.getElementById('zoom-panel');
  if (zoom) zoom.innerHTML = renderZoomPanel();
});

render();

// Right-click context menu on any actionable card
document.addEventListener('contextmenu', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>(
    '[data-hover-hand], [data-hover-board], [data-hover-leader], [data-hover-dmg]'
  );
  if (!el) {
    if (contextMenu) {
      contextMenu = null;
      render();
    }
    return;
  }

  const items: ContextMenuItem[] = [];
  let title = '';

  if (el.dataset.hoverHand) {
    const [pidStr, uid] = el.dataset.hoverHand.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].hand.find((h) => h.uid === uid);
    if (c && pid === viewingSide) {
      const def = getCardDef(c.defId);
      title = def.name;
      if (canPlayCardNow(state, pid, c)) {
        const cost = getEffectiveCost(state, pid, c);
        const verb =
          def.kind === 'unit'
            ? 'ลงสนาม'
            : def.kind === 'domain'
              ? 'วาง Domain'
              : 'ร่ายเวท';
        items.push({
          label: `${verb} (จ่าย ${cost} Soul)`,
          tone: 'accent',
          run: () => playCardFromHand(state, pid, uid),
        });
      }
      if (canDiscardForSoulNow(state, pid)) {
        if (def.kind === 'trigger') {
          items.push({
            label: 'ทิ้งรับ Soul (+5)',
            run: () => completeDiscardForSoul(state, pid, uid, false),
          });
          items.push({
            label: 'ทิ้งเพื่อจั่ว 1 ใบ',
            run: () => completeDiscardForSoul(state, pid, uid, true),
          });
        } else {
          items.push({
            label: `ทิ้งรับ Soul (+${def.soul})`,
            run: () => discardForSoul(state, pid, uid),
          });
        }
      }
    }
  } else if (el.dataset.hoverBoard) {
    const [pidStr, slotStr] = el.dataset.hoverBoard.split(':');
    const pid = Number(pidStr) as PlayerId;
    const s = slotStr as SlotKey;
    const c = state.players[pid].board[s];
    if (c && pid === viewingSide) {
      const def = getCardDef(c.defId);
      title = def.name;
      if (canAttackWith(state, pid, s)) {
        const syncSlot = getValidSyncSlot(state, pid, s);
        if (syncSlot) {
          items.push({
            label: '⚔ โจมตี + Synchronize',
            tone: 'danger',
            run: () => {
              selectedAttacker = s;
              selectedAttackForceSync = true;
            },
          });
          items.push({
            label: '⚔ โจมตีเดี่ยว (ไม่ Sync)',
            run: () => {
              selectedAttacker = s;
              selectedAttackForceSync = false;
            },
          });
        } else {
          items.push({
            label: '⚔ โจมตี (เลือกเป้าหมาย)',
            tone: 'danger',
            run: () => {
              selectedAttacker = s;
              selectedAttackForceSync = false;
            },
          });
        }
      }
      if (
        state.combat &&
        state.combat.targetOwner === pid &&
        state.pendingChoice === null &&
        getValidInterceptors(state).includes(s as FrontSlotKey)
      ) {
        items.push({
          label: '🛡 รับแทนให้ Leader',
          tone: 'accent',
          run: () => resolveCombat(state, s as FrontSlotKey),
        });
      }
    }
  } else if (el.dataset.hoverLeader !== undefined) {
    const pid = Number(el.dataset.hoverLeader) as PlayerId;
    if (pid === viewingSide) {
      const p = state.players[pid];
      const def = getCardDef(p.leader.defId);
      title = p.leader.excarded ? (def.exName ?? def.name) : def.name;
      if (canActivateExcard(state, pid)) {
        items.push({
          label: '★ ปลุกพลัง EXCARD!',
          tone: 'accent',
          run: () => activateExcard(state, pid),
        });
      }
      if (canUseLeaderSkill(state, pid)) {
        const skillName =
          p.leader.defId === 'leader-illusia'
            ? '✨ ใช้ [ไพ่ในแขนเสื้อ] SB(1)'
            : '🛡 ใช้ [เรียกพล] SB(1)';
        items.push({
          label: skillName,
          tone: 'accent',
          run: () => useLeaderSkill(state, pid),
        });
      }
      if (canAttackWith(state, pid, 'leader')) {
        const syncSlot = getValidSyncSlot(state, pid, 'leader');
        if (syncSlot) {
          items.push({
            label: '⚔ Leader โจมตี + Synchronize',
            tone: 'danger',
            run: () => {
              selectedAttacker = 'leader';
              selectedAttackForceSync = true;
            },
          });
          items.push({
            label: '⚔ Leader โจมตีเดี่ยว',
            run: () => {
              selectedAttacker = 'leader';
              selectedAttackForceSync = false;
            },
          });
        } else {
          items.push({
            label: '⚔ Leader โจมตี (เลือกเป้าหมาย)',
            tone: 'danger',
            run: () => {
              selectedAttacker = 'leader';
              selectedAttackForceSync = false;
            },
          });
        }
      }
    }
  } else if (el.dataset.hoverDmg) {
    const [pidStr, uid] = el.dataset.hoverDmg.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].damage.find((d) => d.uid === uid);
    if (c && pid === viewingSide) {
      const def = getCardDef(c.defId);
      title = c.faceDown ? 'การ์ดคว่ำ' : def.name;
      if (state.pendingChoice?.type === 'choose_heal_damage' && state.pendingChoice.actor === pid) {
        items.push({
          label: '🟢 เลือก Heal ลงสุสาน',
          tone: 'accent',
          run: () => resolvePendingChoice(state, { cardUid: uid }),
        });
      } else if (!c.faceDown && canSoulbreakNow(state, pid)) {
        const gain = def.triggerType === 'Haunted' ? 6 : def.soul;
        items.push({
          label: `◆ Soulbreak รับ Soul (+${gain})`,
          tone: 'accent',
          run: () => soulbreakForSoul(state, pid, uid),
        });
      }
    }
  }

  if (items.length > 0) {
    e.preventDefault();
    contextMenu = { x: e.clientX, y: e.clientY, title, items };
    render();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (contextMenu) {
      contextMenu = null;
      render();
    } else if (selectedAttacker !== null) {
      selectedAttacker = null;
      selectedAttackForceSync = null;
      render();
    } else if (isCancellableChoice()) {
      state.pendingChoice = null;
      render();
    }
  } else if (e.key === ' ') {
    skipCurrentCutIn();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    performUndo();
    render();
  }
});
