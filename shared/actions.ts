// Shared "intent" actions. Practice mode applies them locally; online mode sends
// them to the authoritative server, which validates the sender before applying.
import { getCardDef } from './cards';
import {
  activateExcard,
  advancePhase,
  canDiscardForSoulNow,
  completeDiscardForSoul,
  declareAttack,
  discardForSoul,
  mulligan,
  playCardFromHand,
  resolveCombat,
  resolvePendingChoice,
  skipDreamNight,
  soulbreakForSoul,
  useLeaderSkill,
  useUnitSkill,
  useVeraDevour,
} from './engine';
import {
  ALL_SLOTS,
  CardInstance,
  FRONT_SLOTS,
  FrontSlotKey,
  GameState,
  PlayerId,
  SlotKey,
} from './types';

export type PendingAnswer = {
  slot?: SlotKey;
  targetOwner?: PlayerId;
  targetSlot?: SlotKey | 'leader';
  cardUid?: string;
  yes?: boolean;
  putOnTop?: boolean;
  drawInstead?: boolean;
  option?: string;
};

export type GameAction =
  | { type: 'mulligan'; returnUids: string[] }
  | { type: 'next-phase' }
  | { type: 'leader-skill' }
  | { type: 'leader-devour' }
  | { type: 'unit-skill'; slot: SlotKey }
  | { type: 'activate-excard' }
  | { type: 'discard'; uid: string }
  | { type: 'discard-trigger'; uid: string; drawInstead: boolean }
  | { type: 'play-hand'; uid: string }
  | { type: 'soulbreak'; uid: string }
  | { type: 'answer'; answer: PendingAnswer }
  | { type: 'cancel-choice' }
  | {
      type: 'attack';
      attackerSlot: SlotKey | 'leader';
      targetSlot: SlotKey | 'leader';
      useSync: boolean;
    }
  | { type: 'intercept'; slot: FrontSlotKey | null };

export interface ApplyResult {
  ok: boolean;
  error?: string;
}

const SLOT_OR_LEADER = new Set<string>([...ALL_SLOTS, 'leader']);
const isSlot = (v: unknown): v is SlotKey => typeof v === 'string' && (ALL_SLOTS as string[]).includes(v);
const isSlotOrLeader = (v: unknown): v is SlotKey | 'leader' =>
  typeof v === 'string' && SLOT_OR_LEADER.has(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length < 40;
const isPid = (v: unknown): v is PlayerId => v === 0 || v === 1;

/** Validates the raw shape of an action coming from the network. */
export function parseAction(raw: unknown): GameAction | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  switch (a.type) {
    case 'mulligan':
      if (!Array.isArray(a.returnUids) || a.returnUids.length > 10 || !a.returnUids.every(isStr)) return null;
      return { type: 'mulligan', returnUids: a.returnUids as string[] };
    case 'next-phase':
    case 'leader-skill':
    case 'leader-devour':
    case 'activate-excard':
    case 'cancel-choice':
      return { type: a.type };
    case 'unit-skill':
      return isSlot(a.slot) ? { type: 'unit-skill', slot: a.slot } : null;
    case 'discard':
    case 'play-hand':
    case 'soulbreak':
      return isStr(a.uid) ? { type: a.type, uid: a.uid } : null;
    case 'discard-trigger':
      return isStr(a.uid) && typeof a.drawInstead === 'boolean'
        ? { type: 'discard-trigger', uid: a.uid, drawInstead: a.drawInstead }
        : null;
    case 'attack':
      return isSlotOrLeader(a.attackerSlot) && isSlotOrLeader(a.targetSlot) && typeof a.useSync === 'boolean'
        ? { type: 'attack', attackerSlot: a.attackerSlot, targetSlot: a.targetSlot, useSync: a.useSync }
        : null;
    case 'intercept':
      if (a.slot === null) return { type: 'intercept', slot: null };
      return typeof a.slot === 'string' && (FRONT_SLOTS as string[]).includes(a.slot)
        ? { type: 'intercept', slot: a.slot as FrontSlotKey }
        : null;
    case 'answer': {
      const ans = a.answer as Record<string, unknown> | undefined;
      if (!ans || typeof ans !== 'object') return null;
      const out: PendingAnswer = {};
      if (ans.slot !== undefined) {
        if (!isSlot(ans.slot)) return null;
        out.slot = ans.slot;
      }
      if (ans.targetOwner !== undefined) {
        if (!isPid(ans.targetOwner)) return null;
        out.targetOwner = ans.targetOwner;
      }
      if (ans.targetSlot !== undefined) {
        if (!isSlotOrLeader(ans.targetSlot)) return null;
        out.targetSlot = ans.targetSlot;
      }
      if (ans.cardUid !== undefined) {
        if (!isStr(ans.cardUid)) return null;
        out.cardUid = ans.cardUid;
      }
      if (ans.option !== undefined) {
        if (!isStr(ans.option)) return null;
        out.option = ans.option;
      }
      for (const k of ['yes', 'putOnTop', 'drawInstead'] as const) {
        if (ans[k] !== undefined) {
          if (typeof ans[k] !== 'boolean') return null;
          out[k] = ans[k] as boolean;
        }
      }
      return { type: 'answer', answer: out };
    }
    default:
      return null;
  }
}

/** Which player is allowed to act right now for this action (null = nobody). */
function requiredActor(state: GameState, action: GameAction, requester: PlayerId): PlayerId | null {
  switch (action.type) {
    case 'mulligan':
    case 'discard':
    case 'discard-trigger':
    case 'play-hand':
    case 'soulbreak':
    case 'leader-skill':
    case 'leader-devour':
    case 'unit-skill':
    case 'activate-excard':
      // Engine checks timing for the requester's own resources.
      return requester;
    case 'next-phase':
    case 'attack':
      return state.activePlayer;
    case 'answer':
    case 'cancel-choice':
      return state.pendingChoice ? state.pendingChoice.actor : null;
    case 'intercept':
      return state.combat ? state.combat.targetOwner : null;
  }
}

/**
 * Apply an action to the game state.
 * @param actor   the seat sending the action. In practice mode this is the side
 *                the action is for (the card owner / the viewed side).
 * @param trusted practice mode (one person controls both sides): skip the
 *                "is it your turn" seat check.
 */
export function applyAction(
  state: GameState,
  action: GameAction,
  actor: PlayerId,
  opts: { trusted?: boolean } = {}
): ApplyResult {
  if (state.winner !== null) return { ok: false, error: 'เกมจบแล้ว' };

  if (state.phase === 'Mulligan' && action.type !== 'mulligan') {
    return { ok: false, error: 'ยังอยู่ในเฟส Mulligan' };
  }

  const needed = requiredActor(state, action, actor);
  if (needed === null) return { ok: false, error: 'ยังทำสิ่งนี้ไม่ได้ตอนนี้' };
  if (!opts.trusted && needed !== actor) return { ok: false, error: 'ไม่ใช่ตาของคุณ' };

  const who = needed;

  switch (action.type) {
    case 'mulligan':
      mulligan(state, who, action.returnUids);
      break;
    case 'next-phase':
      advancePhase(state);
      break;
    case 'leader-skill':
      useLeaderSkill(state, who);
      break;
    case 'leader-devour':
      useVeraDevour(state, who);
      break;
    case 'unit-skill':
      useUnitSkill(state, who, action.slot);
      break;
    case 'activate-excard':
      activateExcard(state, who);
      break;
    case 'discard':
      discardForSoul(state, who, action.uid);
      break;
    case 'discard-trigger': {
      // Direct trigger discard (from the context menu) — validate timing + card type here.
      if (!canDiscardForSoulNow(state, who)) return { ok: false, error: 'ทิ้งการ์ดตอนนี้ไม่ได้' };
      const card: CardInstance | undefined = state.players[who].hand.find((c) => c.uid === action.uid);
      if (!card || getCardDef(card.defId).kind !== 'trigger') return { ok: false, error: 'การ์ดไม่ถูกต้อง' };
      completeDiscardForSoul(state, who, action.uid, action.drawInstead);
      break;
    }
    case 'play-hand':
      playCardFromHand(state, who, action.uid);
      break;
    case 'soulbreak':
      soulbreakForSoul(state, who, action.uid);
      break;
    case 'answer':
      resolvePendingChoice(state, action.answer);
      break;
    case 'cancel-choice': {
      const ch = state.pendingChoice;
      const cancellable =
        !!ch &&
        ((ch.type === 'choose_slot' && (ch.purpose === 'play_card' || !!ch.canSkip)) ||
          ch.type === 'choose_trigger_discard' ||
          ch.type === 'choose_sb_damage' ||
          (ch.type === 'choose_unit' && !!ch.canSkip));
      if (!cancellable) return { ok: false, error: 'ยกเลิกไม่ได้' };
      if (ch.type === 'choose_slot' && ch.purpose === 'dream_night') skipDreamNight(state);
      else state.pendingChoice = null;
      break;
    }
    case 'attack':
      declareAttack(state, who, action.attackerSlot, action.targetSlot, action.useSync);
      break;
    case 'intercept':
      resolveCombat(state, action.slot);
      break;
  }
  return { ok: true };
}

// ===== HIDDEN INFORMATION =====

export const HIDDEN_DEF_ID = 'hidden';

function hideCard(c: CardInstance): CardInstance {
  return { ...c, defId: HIDDEN_DEF_ID };
}

/**
 * Returns a copy of the state that is safe to send to `viewer`:
 * - the opponent's hand is hidden (card backs only)
 * - both decks are hidden (order is secret)
 * - a Revealed-trigger peek is hidden from the non-actor
 */
export function redactStateFor(state: GameState, viewer: PlayerId): GameState {
  const copy: GameState = structuredClone(state);
  for (const pid of [0, 1] as PlayerId[]) {
    const p = copy.players[pid];
    p.deck = p.deck.map(hideCard);
    if (pid !== viewer) p.hand = p.hand.map(hideCard);
  }
  const ch = copy.pendingChoice;
  if (ch && ch.type === 'choose_revealed_order' && ch.actor !== viewer) {
    ch.card = hideCard(ch.card);
    ch.prompt =
      ch.deckOwner === viewer ? 'คู่แข่งกำลังดูการ์ดหัวกองของคุณ' : 'คู่แข่งกำลังดูการ์ดหัวกองของตัวเอง';
  }
  return copy;
}
