// Shared AI Bot for Excard (supports 'normal' resource-preserving & 'hard' lethal-focused play)
import { GameAction } from './actions';
import { getCardDef } from './cards';
import {
  backAttackBonus,
  backRowCanAttack,
  canActivateExcard,
  canAttackWith,
  canDiscardForSoulNow,
  canPlayCardNow,
  canSoulbreakNow,
  canUseLeaderSkill,
  canUseUnitSkill,
  canUseVeraDevour,
  getCurrentHp,
  getEffectiveBp,
  getEffectiveCost,
  getEffectivePower,
  getEmptySlots,
  getPendingAttackStats,
  getUnitSlots,
  getLeapGuardTargets,
  getValidAttackTargets,
  getValidInterceptors,
  getValidSyncSlot,
  isDomainCard,
  isDreamToken,
  isFalsion,
  isSpellCard,
  isCost3Spell,
  isUnitCard,
  opponentOf,
  STRONG_UNIT_POWER,
} from './engine';
import {
  ALL_SLOTS,
  BACK_SLOTS,
  CardInstance,
  FRONT_SLOTS,
  FrontSlotKey,
  GameState,
  PlayerId,
  PlayerState,
  SlotKey,
} from './types';

export type BotDifficulty = 'normal' | 'hard';

const BACK_PREFERRED_IDS = new Set([
  'krov-archer',
  'krov-bannerman',
  'ill-tower',
  'krov-barracks',
  'vera-demon-altar',
  'krov-aida',
  'alice-endless-tea',
  'silas-apprentice',
  'silas-twin-blades',
  'silas-shadow-archer',
  'silas-executioner',
  'silas-debt-collector',
  'silas-dark-alley',
  'alice-hatter',
]);

function unitThreatScore(state: GameState, owner: PlayerId, slot: SlotKey): number {
  const inst = state.players[owner].board[slot];
  if (!inst) return 0;
  if (isDomainCard(inst)) return 4;
  if (!isUnitCard(inst)) return 0;
  const pow = getEffectivePower(state, owner, slot);
  const hp = getCurrentHp(state, owner, slot);
  const bp = getEffectiveBp(state, owner, slot);
  return pow * 1.4 + hp * 0.7 + bp * 3;
}

/** Front slot for a dream token made from the current pool, or null when it is not worth a slot. */
function dreamTokenSlot(state: GameState, botId: PlayerId): SlotKey | null {
  const me = state.players[botId];
  const emptyFront = FRONT_SLOTS.find((s) => me.board[s] === null);
  if (emptyFront) return emptyFront;
  const weakest = [...FRONT_SLOTS].sort(
    (a, b) => unitThreatScore(state, botId, a) - unitThreatScore(state, botId, b)
  )[0];
  return me.soulPool * 2.1 + 3 > unitThreatScore(state, botId, weakest) + 2 ? weakest : null;
}

/** A back-row unit that will be able to attack in this turn's Battle phase. */
function canStrikeNow(state: GameState, botId: PlayerId, slot: SlotKey): boolean {
  const p = state.players[botId];
  const inst = p.board[slot];
  return (
    backRowCanAttack(p) &&
    isUnitCard(inst) &&
    !inst!.rested &&
    (inst!.enteredTurn !== state.turn || inst!.defId === 'silas-apprentice')
  );
}

/** Silas: joining forces is only worth it when the pair beats the best blocker and neither does alone. */
function syncBeatsBlocker(state: GameState, botId: PlayerId, front: SlotKey, back: SlotKey): boolean {
  const oppId = opponentOf(botId);
  const hps = getUnitSlots(state.players[oppId], FRONT_SLOTS).map((s) => getCurrentHp(state, oppId, s));
  if (hps.length === 0) return false;
  const wall = Math.max(...hps);
  const a = getEffectivePower(state, botId, front);
  const b = getEffectivePower(state, botId, back);
  return a <= wall && b <= wall && a + b > wall;
}

function chooseBestDiscardCard(state: GameState, botId: PlayerId, excludeUid: string, difficulty: BotDifficulty): CardInstance | null {
  const p = state.players[botId];
  const candidates = p.hand.filter((c) => c.uid !== excludeUid);
  if (candidates.length === 0) return null;

  // Prefer discarding triggers (5 Soul!) or high-Soul/low-immediate-value cards
  const sorted = [...candidates].sort((a, b) => {
    const da = getCardDef(a.defId);
    const db = getCardDef(b.defId);
    const scoreCard = (c: CardInstance, d: ReturnType<typeof getCardDef>) => {
      let s = d.soul * 3;
      if (d.kind === 'trigger') s += 12; // Triggers give 5 Soul!
      if (d.kind === 'quick' && difficulty === 'normal') s -= 6; // Normal preserves Quick spells
      const effCost = getEffectiveCost(state, botId, c);
      if (effCost >= 5 && p.soulPool + 4 < effCost) s += 3; // Unplayable expensive card
      if (d.id === 'vera-price-of-power' && p.damage.length >= 8) s += 10; // Too risky to play
      return s;
    };
    return scoreCard(b, db) - scoreCard(a, da);
  });
  return sorted[0] ?? null;
}

function chooseBestSoulbreakCard(p: PlayerState): CardInstance | null {
  const faceUp = p.damage.filter((c) => !c.faceDown);
  if (faceUp.length === 0) return null;
  // Prefer Haunted trigger (6 Soul!), then highest Soul value
  const sorted = [...faceUp].sort((a, b) => {
    const da = getCardDef(a.defId);
    const db = getCardDef(b.defId);
    const ga = da.triggerType === 'Haunted' ? 6 : da.soul;
    const gb = db.triggerType === 'Haunted' ? 6 : db.soul;
    return gb - ga;
  });
  return sorted[0] ?? null;
}

function handlePendingChoice(state: GameState, botId: PlayerId, difficulty: BotDifficulty): GameAction | null {
  const ch = state.pendingChoice;
  if (!ch || ch.actor !== botId) return null;
  const me = state.players[botId];
  const oppId = opponentOf(botId);
  const opp = state.players[oppId];

  switch (ch.type) {
    case 'choose_trigger_discard': {
      // Normal draws when hand is low; Hard takes 5 Soul if it helps play a card or push lethal
      const needSoul = me.hand.some((c) => {
        if (c.uid === ch.cardUid) return false;
        const d = getCardDef(c.defId);
        return d.kind !== 'trigger' && getEffectiveCost(state, botId, c) > me.soulPool;
      });
      const drawInstead = difficulty === 'normal' ? me.hand.length <= 3 && !needSoul : !needSoul;
      return { type: 'answer', answer: { drawInstead } };
    }

    case 'choose_option': {
      // Seal first, then poison on the second hit of the turn, else eat the deck
      const has = (id: string) => ch.options.some((o) => o.id === id);
      const second = (me.backHitsThisTurn ?? 0) >= 2;
      return { type: 'answer', answer: { option: !second && has('seal') ? 'seal' : second ? 'poison' : 'corrode' } };
    }

    case 'choose_slot': {
      if (ch.purpose === 'move_unit') return { type: 'cancel-choice' };
      if (ch.purpose === 'dream_night' || ch.purpose === 'dream_come_true') {
        // A dream token is only useful in front: block with it, or attack with it
        const slot = dreamTokenSlot(state, botId);
        return slot ? { type: 'answer', answer: { slot } } : { type: 'cancel-choice' };
      }
      const card =
        (ch.cardUid && me.hand.find((c) => c.uid === ch.cardUid)) ||
        (ch.cardUid && me.graveyard.find((c) => c.uid === ch.cardUid)) ||
        null;
      const def = card ? getCardDef(card.defId) : null;
      const wantBack =
        ch.purpose === 'play_card' && def && (def.kind === 'domain' || BACK_PREFERRED_IDS.has(def.id));

      const emptyAllowed = ch.allowedSlots.filter((s) => me.board[s] === null);
      if (emptyAllowed.length > 0) {
        const preferredOrder: SlotKey[] = wantBack
          ? [...BACK_SLOTS, ...FRONT_SLOTS]
          : [...FRONT_SLOTS, ...BACK_SLOTS];
        const pick = preferredOrder.find((s) => emptyAllowed.includes(s)) ?? emptyAllowed[0];
        return { type: 'answer', answer: { slot: pick } };
      }

      // Overcall: replace weakest unit (prefer rested or lowest threat)
      const sorted = [...ch.allowedSlots].sort((a, b) => {
        const ia = me.board[a];
        const ib = me.board[b];
        const sa = unitThreatScore(state, botId, a) - (ia?.rested ? 2 : 0);
        const sb = unitThreatScore(state, botId, b) - (ib?.rested ? 2 : 0);
        return sa - sb;
      });
      return { type: 'answer', answer: { slot: sorted[0] } };
    }

    case 'choose_unit': {
      if (ch.targets.length === 0) return { type: 'cancel-choice' };
      const pickBest = (scoreFn: (t: { owner: PlayerId; slot: SlotKey | 'leader' }) => number) => {
        const sorted = [...ch.targets].sort((a, b) => scoreFn(b) - scoreFn(a));
        return sorted[0];
      };

      switch (ch.effectKey) {
        case 'silas_vanish':
          return { type: 'cancel-choice' }; // the bot only wants the power cut
        case 'silas_backdoor': {
          const t = pickBest((x) =>
            x.slot === 'leader' || !canStrikeNow(state, botId, x.slot)
              ? -1
              : getEffectivePower(state, botId, x.slot) + (me.board[x.slot]?.defId === 'silas-executioner' ? 10 : 0)
          );
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'shadow_doll_debuff':
        case 'glint_debuff':
        case 'illusia_ex_hallucination': {
          const t = pickBest((x) =>
            x.slot === 'leader' ? 0 : getEffectivePower(state, x.owner, x.slot) * 2 + (x.owner === oppId ? 10 : -10)
          );
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'conman_unblockable':
        case 'forked_tongue': {
          const t = pickBest((x) => (x.slot === 'leader' ? 0 : getCurrentHp(state, x.owner, x.slot)));
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'illusion_bolt':
        case 'mer_verdict':
        case 'ill_phantom_destroy':
        case 'aida_destroy':
        case 'vera_rend_target':
        case 'vera_giant_destroy':
        case 'alice_dream_destroy':
        case 'alice_queen_destroy':
        case 'alice_slumber':
        case 'silas_contract':
        case 'ill_spark_damage': {
          const t = pickBest((x) => (x.slot === 'leader' ? 0 : unitThreatScore(state, x.owner, x.slot)));
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'mist_buff':
        case 'alice_drink':
        case 'raise_shield':
        case 'trumpeter_buff': {
          const t = pickBest((x) => {
            if (x.slot === 'leader') return 0;
            const frontBonus = FRONT_SLOTS.includes(x.slot as FrontSlotKey) ? 6 : 0;
            const standBonus = me.board[x.slot]?.rested ? 0 : 4;
            return unitThreatScore(state, x.owner, x.slot) + frontBonus + standBonus;
          });
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'alice_queen_sacrifice': {
          // Trade the weakest unit (Rag Doll draws a card) only when the enemy loses something better
          const value = (slot: SlotKey) =>
            unitThreatScore(state, botId, slot) - (me.board[slot]?.defId === 'alice-rag-doll' ? 6 : 0);
          const t = pickBest((x) => (x.slot === 'leader' ? -999 : -value(x.slot)));
          const best = Math.max(0, ...getUnitSlots(opp).map((s) => unitThreatScore(state, oppId, s)));
          if (t.slot === 'leader' || value(t.slot) >= best) return { type: 'cancel-choice' };
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'alice_wake': {
          // The dream token fades tonight anyway; waking it unlocks Excard and draws 2
          const t = pickBest((x) => {
            if (x.slot === 'leader') return -999;
            const dream = isDreamToken(me.board[x.slot]);
            const strong = getEffectivePower(state, x.owner, x.slot) >= STRONG_UNIT_POWER;
            return (dream && strong ? 100 : 0) - unitThreatScore(state, x.owner, x.slot);
          });
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'krov_ex_stand': {
          const t = pickBest((x) => (x.slot === 'leader' ? 0 : getEffectivePower(state, x.owner, x.slot)));
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'vera_devour_food': {
          // Prefer bone rat (draw 1!), then rested units, then highest power when feeding Leader for Veramata
          const t = pickBest((x) => {
            if (x.slot === 'leader') return -999;
            const inst = me.board[x.slot];
            if (!inst) return -999;
            const pow = getEffectivePower(state, x.owner, x.slot);
            let s = 0;
            if (inst.defId === 'vera-bone-rat') s += 15;
            if (inst.rested) s += 6;
            if (difficulty === 'hard') s += pow * 1.2;
            else s -= getCardDef(inst.defId).cost * 2;
            return s;
          });
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
        case 'vera_devour_host': {
          // Vera's core wincon: feed Leader Vera! (Or Corpse Giant in normal if building tank)
          const leaderTarget = ch.targets.find((t) => t.slot === 'leader');
          if (leaderTarget && (difficulty === 'hard' || ch.targets.length === 1)) {
            return { type: 'answer', answer: { targetOwner: leaderTarget.owner, targetSlot: 'leader' } };
          }
          const giant = ch.targets.find((t) => t.slot !== 'leader' && me.board[t.slot]?.defId === 'vera-corpse-giant');
          if (giant && difficulty === 'normal' && getEffectivePower(state, botId, 'leader') === 0) {
            return { type: 'answer', answer: { targetOwner: giant.owner, targetSlot: giant.slot } };
          }
          const pick = leaderTarget ?? ch.targets[0];
          return { type: 'answer', answer: { targetOwner: pick.owner, targetSlot: pick.slot } };
        }
        case 'vera_rend_sacrifice': {
          const oppHps = getUnitSlots(opp).map((s) => getCurrentHp(state, oppId, s));
          const maxOppHp = oppHps.length > 0 ? Math.max(...oppHps) : 0;
          const t = pickBest((x) => {
            if (x.slot === 'leader') return -999;
            const pow = getEffectivePower(state, x.owner, x.slot);
            const hp = getCurrentHp(state, x.owner, x.slot);
            const canKillBest = pow >= maxOppHp ? 15 : 0;
            const canKillAny = oppHps.some((h) => pow >= h) ? 10 : -10;
            return canKillBest + canKillAny - hp;
          });
          return { type: 'answer', answer: { targetOwner: t.owner, targetSlot: t.slot } };
        }
      }
      return { type: 'answer', answer: { targetOwner: ch.targets[0].owner, targetSlot: ch.targets[0].slot } };
    }

    case 'choose_grave_spell': {
      const cards = ch.cardUids
        .map((uid) => me.graveyard.find((c) => c.uid === uid))
        .filter((c): c is CardInstance => !!c);
      if (cards.length === 0) return { type: 'answer', answer: { cardUid: ch.cardUids[0] } };
      const sorted = [...cards].sort((a, b) => {
        const da = getCardDef(a.defId);
        const db = getCardDef(b.defId);
        const score = (d: ReturnType<typeof getCardDef>) => {
          if (ch.purpose === 'revive_unit') {
            if (d.id === 'vera-risen-knight') return 30;
            if (d.id === 'vera-walking-bones') return 22;
            if (d.id === 'vera-bone-rat') return 18;
            return (d.power ?? 0) * 2 + (d.hp ?? 0);
          }
          return (d.power ?? 3) + (d.kind === 'quick' ? 4 : 0) + d.cost;
        };
        return score(db) - score(da);
      });
      return { type: 'answer', answer: { cardUid: sorted[0].uid } };
    }

    case 'choose_revealed_order': {
      const d = getCardDef(ch.card.defId);
      // Looking at the enemy's deck: leave them only weak cards
      if (ch.deckOwner !== undefined) return { type: 'answer', answer: { putOnTop: d.kind !== 'trigger' && d.cost < 3 } };
      if (d.id === 'token-poison') return { type: 'answer', answer: { putOnTop: false } };
      const wantTop =
        d.kind === 'trigger' || (d.cost <= 3 && d.kind === 'unit') || (d.kind === 'quick' && me.damage.length >= 5);
      return { type: 'answer', answer: { putOnTop: wantTop } };
    }

    case 'choose_heal_damage': {
      // Heal face-down damage first (preserves face-up cards for SB), then non-Haunted
      const sorted = [...me.damage].sort((a, b) => {
        const sa = (a.faceDown ? 10 : 0) + (getCardDef(a.defId).triggerType === 'Haunted' ? -5 : 0);
        const sb = (b.faceDown ? 10 : 0) + (getCardDef(b.defId).triggerType === 'Haunted' ? -5 : 0);
        return sb - sa;
      });
      return { type: 'answer', answer: { cardUid: sorted[0]?.uid } };
    }

    case 'choose_sb_damage': {
      // Pay SB(1) cost using the lowest-Soul non-Haunted face-up card (saves Haunted 6 Soul for Soul generation!)
      const faceUp = me.damage.filter((d) => !d.faceDown);
      const sorted = [...faceUp].sort((a, b) => {
        const da = getCardDef(a.defId);
        const db = getCardDef(b.defId);
        const sa = da.triggerType === 'Haunted' ? 100 : da.soul;
        const sb = db.triggerType === 'Haunted' ? 100 : db.soul;
        return sa - sb;
      });
      return { type: 'answer', answer: { cardUid: sorted[0]?.uid } };
    }

    case 'choose_yes_no': {
      if (ch.purpose === 'liar_trigger') {
        const wantBlocker = me.damage.length >= 4 || getUnitSlots(me, FRONT_SLOTS).length < 2;
        return { type: 'answer', answer: { yes: wantBlocker } };
      }
      return { type: 'answer', answer: { yes: true } };
    }
  }
}

function handleCombatDefense(state: GameState, botId: PlayerId, difficulty: BotDifficulty): GameAction | null {
  const c = state.combat;
  if (!c || c.targetOwner !== botId) return null;
  const me = state.players[botId];
  const { power, bp } = getPendingAttackStats(state);
  const lethalIncoming = c.targetSlot === 'leader' && me.damage.length + bp >= 10;

  // 0. Alice: on the last attack of the turn, wake a strong dream token to unlock Excard next turn
  const wake = me.hand.find((h) => h.defId === 'alice-wake-up');
  if (wake && me.leader.defId === 'leader-alice' && !state.strongDeathThisTurn && !lethalIncoming && bp === 1) {
    const hasStrongDream = getUnitSlots(me).some(
      (s) => isDreamToken(me.board[s]) && getEffectivePower(state, botId, s) >= STRONG_UNIT_POWER
    );
    const enemy = c.attackerOwner;
    const moreAttacks = FRONT_SLOTS.some(
      (s) => s !== c.attackerSlot && isUnitCard(state.players[enemy].board[s]) && !state.players[enemy].board[s]!.rested
    );
    if (hasStrongDream && !moreAttacks) {
      if (canPlayCardNow(state, botId, wake)) return { type: 'play-hand', uid: wake.uid };
      const fuel = chooseBestDiscardCard(state, botId, wake.uid, difficulty);
      if (fuel && me.hand.length >= 3 && canDiscardForSoulNow(state, botId)) {
        return { type: 'discard', uid: fuel.uid };
      }
    }
  }

  // 1. Check if we can cast a defensive Quick spell (ประกายลวงตา / ตั้งโล่! / ม่านหมอก / ฉีกกระชาก)
  const quickInHand = me.hand.find((card) => {
    if (!canPlayCardNow(state, botId, card)) return false;
    const def = getCardDef(card.defId);
    if (def.kind !== 'quick') return false;
    if (def.id === 'ill-glint' || def.id === 'ill-double-act') {
      // Worth casting if enemy attack is strong or lethal
      return c.attackerSlot !== 'leader' && (lethalIncoming || power >= 5);
    }
    if (def.id === 'silas-vanish') {
      return getValidInterceptors(state).some((s) => {
        const hp = getCurrentHp(state, botId, s);
        return hp < power && hp + 2 >= power;
      });
    }
    if (def.id === 'krov-raise-shield' || def.id === 'ill-mist' || def.id === 'alice-drink-me') {
      const interceptors = getValidInterceptors(state);
      // Worth casting if it turns a lethal/piercing hit into a clean block
      return (
        interceptors.length > 0 &&
        (lethalIncoming || bp >= 2 || difficulty === 'normal') &&
        interceptors.some((s) => {
          const hp = getCurrentHp(state, botId, s);
          const bonus = def.id === 'ill-mist' ? 4 : 3;
          return hp < power && hp + bonus >= power;
        })
      );
    }
    if (def.id === 'vera-rend' && (lethalIncoming || bp >= 2)) {
      const myUnits = getUnitSlots(me);
      const atkSlot = c.attackerSlot;
      if (atkSlot !== 'leader') {
        const atkHp = getCurrentHp(state, c.attackerOwner, atkSlot);
        return myUnits.some((s) => getEffectivePower(state, botId, s) >= atkHp);
      }
    }
    return false;
  });
  if (quickInHand) {
    return { type: 'play-hand', uid: quickInHand.uid };
  }

  // 2. Intercept decision when Leader is targeted
  if (c.targetSlot === 'leader') {
    const valid = getValidInterceptors(state);
    if (valid.length > 0) {
      // Surviving blocks (hp > power) — unit takes damage, Leader takes 0!
      const survivors = valid
        .filter((s) => getCurrentHp(state, botId, s) > power)
        .sort((a, b) => getCurrentHp(state, botId, a) - getCurrentHp(state, botId, b));

      if (survivors.length > 0) {
        // Hard may intentionally take 1 early damage to reach Falsion faster if safe
        const wantFalsion =
          difficulty === 'hard' &&
          me.leader.defId === 'leader-vera' &&
          me.damage.length < 5 &&
          bp === 1 &&
          !lethalIncoming;
        if (!wantFalsion) {
          return { type: 'intercept', slot: survivors[0] };
        }
      }

      // Exact blocks (hp === power) — unit dies, NO pierce!
      const exactBlocks = valid
        .filter((s) => getCurrentHp(state, botId, s) === power)
        .sort((a, b) => unitThreatScore(state, botId, a) - unitThreatScore(state, botId, b));
      if (exactBlocks.length > 0) {
        const weakest = me.board[exactBlocks[0]]!;
        const cheap = weakest.isLiarUnit || getCardDef(weakest.defId).cost <= 1;
        if (lethalIncoming || bp >= 2 || me.damage.length >= 7 || (difficulty === 'normal' && cheap)) {
          return { type: 'intercept', slot: exactBlocks[0] };
        }
      }
    }
  }

  return { type: 'intercept', slot: null };
}

function handleShowdown(state: GameState, botId: PlayerId, difficulty: BotDifficulty): GameAction {
  const me = state.players[botId];
  const oppId = opponentOf(botId);
  const opp = state.players[oppId];

  // 1. Activate Excard as soon as unlocked!
  if (canActivateExcard(state, botId)) {
    return { type: 'activate-excard' };
  }

  // 2. Vera [กลืนกิน] strategy: feed units into Leader Vera!
  if (canUseVeraDevour(state, botId)) {
    const myUnits = getUnitSlots(me);
    const leaderPow = getEffectivePower(state, botId, 'leader');
    const maxUnitPow = Math.max(0, ...myUnits.map((s) => getEffectivePower(state, botId, s)));
    const hasRat = myUnits.some((s) => me.board[s]?.defId === 'vera-bone-rat');
    if (difficulty === 'hard') {
      // Hard aggressively feeds Leader Vera to hit 10+ (Veramata!) or 14+/18+
      if (leaderPow < 14 && (myUnits.length >= 2 || hasRat || leaderPow + maxUnitPow >= 10)) {
        return { type: 'leader-devour' };
      }
    } else {
      // Normal preserves board presence, only devours when >= 2 units or rat on board
      if (myUnits.length >= 2 && (hasRat || leaderPow < 10)) {
        return { type: 'leader-devour' };
      }
    }
  }

  // 3. Unit activated skill (อสูรหิวกระหาย SB(1) +3)
  for (const s of ALL_SLOTS) {
    if (canUseUnitSkill(state, botId, s)) {
      const faceUpCount = me.damage.filter((d) => !d.faceDown).length;
      if (difficulty === 'hard' || faceUpCount >= 2) {
        return { type: 'unit-skill', slot: s };
      }
    }
  }

  // 4a. Alice Excard: gather Soul, then pour all of it into one big token
  if (me.leader.defId === 'leader-alice' && me.leader.excarded && !me.leader.skill2UsedThisTurn) {
    const goal = difficulty === 'hard' ? 15 : 10;
    if (me.soulPool < goal) {
      const haunted = me.damage.find((d) => !d.faceDown && getCardDef(d.defId).triggerType === 'Haunted');
      if (haunted && canSoulbreakNow(state, botId)) return { type: 'soulbreak', uid: haunted.uid };
      const fuel = me.hand.length > 2 ? chooseBestDiscardCard(state, botId, '', difficulty) : null;
      if (fuel && getCardDef(fuel.defId).soul >= 3 && canDiscardForSoulNow(state, botId)) {
        return { type: 'discard', uid: fuel.uid };
      }
    }
    if (me.soulPool >= 4 && canUseLeaderSkill(state, botId) && dreamTokenSlot(state, botId)) return { type: 'leader-skill' };
  }

  // 4. Leader Skill (SB(1))
  if (me.leader.defId !== 'leader-alice' && canUseLeaderSkill(state, botId)) {
    const faceUpCount = me.damage.filter((d) => !d.faceDown).length;
    if (difficulty === 'hard' || faceUpCount >= 2 || me.leader.defId === 'leader-vera') {
      return { type: 'leader-skill' };
    }
  }

  // 5. Evaluate playable cards from hand
  const oppUnits = getUnitSlots(opp);
  const myUnits = getUnitSlots(me);
  const scorePlayable = (card: CardInstance): number => {
    const d = getCardDef(card.defId);
    if (d.kind === 'trigger') return -999;

    // Skip useless spells right now
    if (d.id === 'ill-glint' || d.id === 'krov-raise-shield' || d.id === 'ill-mist' || d.id === 'vera-rend') {
      return -50; // Save defensive Quick spells for Battle!
    }
    if (d.id === 'silas-vanish') return -50;
    if (d.id === 'silas-backdoor' && (oppUnits.length === 0 || !BACK_SLOTS.some((s) => canStrikeNow(state, botId, s)))) return -50;
    if (d.id === 'silas-contract') {
      const limit = opp.exile.length >= 6 ? 5 : 3;
      if (!oppUnits.some((s) => getCurrentHp(state, oppId, s) <= limit)) return -50;
    }
    if (d.id === 'alice-drink-me' || d.id === 'alice-wake-up') return -50;
    if (
      d.id === 'alice-eternal-slumber' &&
      !oppUnits.some((s) => getCurrentHp(state, oppId, s) <= Math.max(me.soulPool, d.cost) - d.cost)
    ) {
      return -50;
    }
    if (d.id === 'ill-grand-illusion' && oppUnits.length === 0) return -50;
    if (d.id === 'ill-forked-tongue' && oppUnits.length === 0) return -50;
    if (d.id === 'ill-bolt' && !oppUnits.some((s) => getCurrentHp(state, oppId, s) <= 4)) return -50;
    if (d.id === 'vera-price-of-power' && me.damage.length >= 8) return -50;
    if (d.id === 'vera-revive-ritual') {
      const hasTarget = me.graveyard.some((g) => {
        const gd = getCardDef(g.defId);
        return gd.kind === 'unit' && gd.cost <= 3;
      });
      if (!hasTarget || getEmptySlots(me).length === 0) return -50;
    }
    if (d.id === 'krov-full-assault' && getUnitSlots(me, FRONT_SLOTS).length < 2) return -50;
    // Mermuda
    if (d.id === 'token-mer-step' && getEmptySlots(me).length === 0) return -50;
    if (d.id === 'mer-verdict' && !oppUnits.some((s) => getCurrentHp(state, oppId, s) <= 4)) return -50;
    if (d.id === 'mer-collapse' && getUnitSlots(opp, FRONT_SLOTS).length === 0) return -50;
    if (d.id === 'mer-chant' && !me.graveyard.some((g) => isCost3Spell(g.defId) && g.defId !== 'mer-chant')) return -50;

    // Don't overcall a full board unless new unit is clearly stronger
    if (d.kind === 'unit' && getEmptySlots(me).length === 0) {
      const weakest = Math.min(...ALL_SLOTS.map((s) => unitThreatScore(state, botId, s)));
      const newScore = (d.power ?? 0) * 1.4 + (d.hp ?? 0) * 0.7 + (d.bp ?? 1) * 3;
      if (newScore <= weakest + 2) return -40;
    }

    let score = 10;
    if (d.kind === 'domain') score += 16;
    if (d.kind === 'unit') {
      score += (d.power ?? 0) * 1.5 + (d.hp ?? 0) + (d.bp ?? 1) * 3;
      if (d.id === 'ill-conjurer') score += 16;
      if (d.id === 'ill-assistant') score += 18;
      if (d.id === 'ill-faceless' && oppUnits.some((s) => getCurrentHp(state, oppId, s) <= me.spellsCastThisTurn * 2)) score += 16;
      if (d.id === 'ill-queen-lies' && oppUnits.length > 0) score += difficulty === 'hard' ? 25 : 12;
      if (d.id === 'krov-savior-bearer' && myUnits.length >= 2) score += 14;
      if (d.id === 'vera-calamity-fiend' && isFalsion(me)) score += 18;
      if (d.id === 'vera-corpse-giant' || d.id === 'vera-hungry-fiend') score += 8;
      if (d.id === 'alice-queen-hearts' && oppUnits.length > 0 && myUnits.length > 0) score += 14;
    }
    if (isSpellCard(d.id)) {
      if (d.id === 'token-ill-spark') score += 24;
      if (d.id === 'ill-grand-illusion') score += oppUnits.length * 7;
      if (d.id === 'ill-double-act' && me.leader.defId === 'leader-illusia' && !me.leader.excarded) score += 10;
      if (d.id === 'krov-full-assault') score += difficulty === 'hard' ? 28 : 14;
      if (d.id === 'ill-secret' || d.id === 'vera-open-grave' || d.id === 'vera-price-of-power') score += 15;
      if (d.id === 'alice-afternoon-tea' || d.id === 'alice-rabbit-hole') score += 15;
      if (d.id === 'ill-bolt' || d.id === 'ill-forked-tongue' || d.id === 'alice-eternal-slumber') score += 14;
      if (d.id === 'krov-all-out' && myUnits.length >= 2) score += 14;
      if (d.id === 'krov-reinforce' && getEmptySlots(me).length >= 2) score += 16;
      if (me.leader.defId === 'leader-illusia' && !me.leader.excarded) score += 8; // Push 3 spells for Excard
      if (d.id.startsWith('token-mer-')) score += 30; // free and they unlock Excard
      if (me.leader.defId === 'leader-mermuda' && isCost3Spell(d.id)) score += 12;
      if (d.id === 'mer-verdict') score += 14;
      if (d.id === 'mer-collapse') score += getUnitSlots(opp, FRONT_SLOTS).length * 6;
    }
    return score;
  };

  // Play best immediately-affordable card
  const affordable = me.hand
    .filter((c) => canPlayCardNow(state, botId, c))
    .map((c) => ({ card: c, score: scorePlayable(c) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (affordable.length > 0) {
    return { type: 'play-hand', uid: affordable[0].card.uid };
  }

  // 6. Generate Soul (Soulbreak or Discard) to afford a high-value card in hand
  const wantToPlay = me.hand
    .map((c) => ({ card: c, cost: getEffectiveCost(state, botId, c), score: scorePlayable(c) }))
    .filter((x) => x.score > 0 && x.cost > me.soulPool)
    .sort((a, b) => b.score - a.score);

  if (wantToPlay.length > 0) {
    const goal = wantToPlay[0];
    const deficit = goal.cost - me.soulPool;

    // Soulbreak first when Haunted (6 Soul) or Hard mode pushing tempo
    if (canSoulbreakNow(state, botId)) {
      const sbCard = chooseBestSoulbreakCard(me);
      if (sbCard) {
        const sbDef = getCardDef(sbCard.defId);
        const sbGain = sbDef.triggerType === 'Haunted' ? 6 : sbDef.soul;
        const worthSb =
          difficulty === 'hard'
            ? sbGain >= 3 || deficit <= sbGain
            : sbDef.triggerType === 'Haunted' || (me.damage.filter((d) => !d.faceDown).length >= 3 && sbGain >= deficit);
        if (worthSb) {
          return { type: 'soulbreak', uid: sbCard.uid };
        }
      }
    }

    // Discard from hand to pay Soul
    if (canDiscardForSoulNow(state, botId)) {
      // Normal preserves at least 2 cards in hand (keeps resources); Hard pushes aggressively for lethal/big plays
      const minHandReserve = difficulty === 'normal' ? 2 : 1;
      if (me.hand.length > minHandReserve) {
        const disc = chooseBestDiscardCard(state, botId, goal.card.uid, difficulty);
        if (disc) {
          const discDef = getCardDef(disc.defId);
          // Only discard if it actually gets us meaningfully closer to playing the goal card
          if (discDef.soul > 0 && (discDef.soul >= deficit || difficulty === 'hard' || me.hand.length >= 4)) {
            return { type: 'discard', uid: disc.uid };
          }
        }
      }
    }
  }

  // Alice keeps Soul for tonight's dream token
  if (me.leader.defId === 'leader-alice' && !me.leader.excarded && me.soulPool < 6) {
    const fuel = chooseBestDiscardCard(state, botId, '', difficulty);
    if (fuel && me.hand.length >= 4 && getCardDef(fuel.defId).soul >= 4 && canDiscardForSoulNow(state, botId)) {
      return { type: 'discard', uid: fuel.uid };
    }
  }

  // Done with Showdown -> enter Battle!
  return { type: 'next-phase' };
}

/** The first unit attack has to hit a "โดดรับ" unit: kill it with the smallest force that can, else spend the weakest attacker. */
function hitLeapGuard(
  state: GameState,
  botId: PlayerId,
  attackers: SlotKey[],
  targets: SlotKey[]
): GameAction {
  const oppId = opponentOf(botId);
  const me = state.players[botId];
  const options = attackers.flatMap((atk) => {
    const solo = getEffectivePower(state, botId, atk) + backAttackBonus(me, atk);
    const partner = getValidSyncSlot(state, botId, atk);
    const pair = partner
      ? solo + getEffectivePower(state, botId, partner) + (me.board[partner]?.defId === 'krov-archer' ? 1 : 0)
      : solo;
    return targets.flatMap((target) => {
      const hp = getCurrentHp(state, oppId, target);
      return [
        { atk, target, useSync: false, power: solo, kills: solo >= hp },
        ...(partner ? [{ atk, target, useSync: true, power: pair, kills: pair >= hp }] : []),
      ];
    });
  });
  options.sort((a, b) => Number(b.kills) - Number(a.kills) || a.power - b.power);
  const { atk, target, useSync } = options[0];
  return { type: 'attack', attackerSlot: atk, targetSlot: target, useSync };
}

function handleBattle(state: GameState, botId: PlayerId, difficulty: BotDifficulty): GameAction {
  const me = state.players[botId];
  const oppId = opponentOf(botId);
  const opp = state.players[oppId];

  if (canActivateExcard(state, botId)) return { type: 'activate-excard' };

  const attackers: Array<SlotKey | 'leader'> = [];
  if (canAttackWith(state, botId, 'leader')) attackers.push('leader');
  for (const s of ALL_SLOTS) {
    if (canAttackWith(state, botId, s)) attackers.push(s);
  }

  if (attackers.length === 0) {
    return { type: 'next-phase' };
  }

  const oppFrontUnits = getUnitSlots(opp, FRONT_SLOTS);
  const oppHpLeft = 10 - opp.damage.length;

  // Order attackers: in Hard mode, send conman first (disables blocker), then lower-BP pokes, then big BP finishers!
  attackers.sort((a, b) => {
    const da = a === 'leader' ? null : me.board[a]?.defId;
    const db = b === 'leader' ? null : me.board[b]?.defId;
    if (da === 'ill-conman' && db !== 'ill-conman') return -1;
    if (db === 'ill-conman' && da !== 'ill-conman') return 1;
    // Silas: one attack from each row first, to open Excard for the rest of the turn
    if (me.leader.defId === 'leader-silas' && !me.leader.excarded) {
      const opens = (s: SlotKey | 'leader') =>
        (BACK_SLOTS as string[]).includes(s) ? !me.backAttackedThisTurn : !me.frontAttackedThisTurn;
      if (opens(a) !== opens(b)) return opens(a) ? -1 : 1;
    }
    const bpa = getEffectiveBp(state, botId, a);
    const bpb = getEffectiveBp(state, botId, b);
    return difficulty === 'hard' ? a === 'leader' ? 1 : b === 'leader' ? -1 : bpa - bpb : bpb - bpa;
  });

  const atk = attackers[0];
  const forced = getLeapGuardTargets(state, botId, atk);
  if (forced.length > 0) {
    return hitLeapGuard(state, botId, attackers.filter((s): s is SlotKey => s !== 'leader'), forced);
  }
  const validTargets = getValidAttackTargets(state, botId, atk);
  const atkPow = getEffectivePower(state, botId, atk) + backAttackBonus(me, atk);
  const atkBp = getEffectiveBp(state, botId, atk);
  const partner = getValidSyncSlot(state, botId, atk);
  // A partner that can strike on its own is usually worth more as a second attack
  const syncSlot =
    partner && atk !== 'leader' && canStrikeNow(state, botId, partner) && !syncBeatsBlocker(state, botId, atk, partner)
      ? null
      : partner;
  const syncPow = syncSlot
    ? getEffectivePower(state, botId, syncSlot) + (me.board[syncSlot]?.defId === 'krov-archer' ? 1 : 0)
    : 0;
  const totalPow = atkPow + syncPow;

  // Check if going straight to Leader is lethal or unblockable
  const unblockable = oppFrontUnits.length === 0 || opp.allCantInterceptThisTurn;
  if (unblockable || (difficulty === 'hard' && (atkBp >= oppHpLeft || totalPow >= 10 || atk === 'leader'))) {
    const useSync =
      syncSlot !== null &&
      (!unblockable ||
        (atk !== 'leader' && me.board[atk]?.defId === 'krov-cavalry') ||
        (me.board[syncSlot]?.defId === 'krov-aida' && me.leader.excarded));
    return { type: 'attack', attackerSlot: atk, targetSlot: 'leader', useSync };
  }

  // Check if we can cleanly destroy a threatening enemy unit
  const enemyBoardTargets = validTargets.filter((t): t is SlotKey => t !== 'leader');
  const killableEnemies = enemyBoardTargets
    .filter((s) => {
      const inst = opp.board[s];
      if (!inst) return false;
      if (isDomainCard(inst)) return true;
      return totalPow >= getCurrentHp(state, oppId, s);
    })
    .sort((a, b) => unitThreatScore(state, oppId, b) - unitThreatScore(state, oppId, a));

  if (killableEnemies.length > 0 && (difficulty === 'normal' || atkBp === 1)) {
    const target = killableEnemies[0];
    const targetInst = opp.board[target]!;
    const targetHp = isDomainCard(targetInst) ? 0 : getCurrentHp(state, oppId, target);
    // Only use Synchronize if needed to kill the target (or triggers Aida!)
    const needSync = atkPow < targetHp;
    const bonusSync = syncSlot !== null && me.board[syncSlot]?.defId === 'krov-aida' && me.leader.excarded;
    return { type: 'attack', attackerSlot: atk, targetSlot: target, useSync: syncSlot !== null && (needSync || bonusSync) };
  }

  // Otherwise attack Leader with Synchronize to force heavy intercept or pierce!
  return { type: 'attack', attackerSlot: atk, targetSlot: 'leader', useSync: syncSlot !== null };
}

/**
 * Picks the next legal action for the AI bot, or null if it's currently the human's turn to act.
 */
export function chooseBotAction(state: GameState, botId: PlayerId, difficulty: BotDifficulty): GameAction | null {
  if (state.winner !== null) return null;

  // 1. Mulligan phase
  if (state.phase === 'Mulligan') {
    if (state.mulliganDone?.[botId]) return null;
    const me = state.players[botId];
    const returnUids = me.hand
      .filter((c) => {
        const d = getCardDef(c.defId);
        if (d.kind === 'trigger') return false;
        return d.cost >= 4;
      })
      .map((c) => c.uid);
    return { type: 'mulligan', returnUids };
  }

  // 2. Pending choice
  if (state.pendingChoice !== null) {
    return handlePendingChoice(state, botId, difficulty);
  }

  // 3. Combat defense window
  if (state.combat !== null) {
    return handleCombatDefense(state, botId, difficulty);
  }

  // 4. Bot's own turn
  if (state.activePlayer !== botId) return null;

  if (state.phase === 'Showdown') {
    return handleShowdown(state, botId, difficulty);
  }
  if (state.phase === 'Battle') {
    return handleBattle(state, botId, difficulty);
  }
  return null;
}
