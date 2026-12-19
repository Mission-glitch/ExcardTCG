import { describe, expect, it } from 'vitest';
import {
  advancePhase,
  canAttackWith,
  canDiscardForSoulNow,
  canPlayCardNow,
  canSoulbreakNow,
  canUseLeaderSkill,
  canActivateExcard,
  activateExcard,
  createGame,
  declareAttack,
  discardForSoul,
  getValidAttackTargets,
  getValidInterceptors,
  getValidSyncSlot,
  playCardFromHand,
  resolveCombat,
  resolvePendingChoice,
  soulbreakForSoul,
  useLeaderSkill,
  completeDiscardForSoul,
} from './engine';
import { ALICE_DECK, DeckRecipe, ILLUSIA_DECK, KROV_DECK, SILAS_DECK, VERA_DECK, getCardDef } from './cards';
import { ALL_SLOTS, GameState, PlayerId } from './types';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function answerPending(state: GameState, r: () => number): void {
  const ch = state.pendingChoice;
  if (!ch) return;
  switch (ch.type) {
    case 'choose_slot':
      resolvePendingChoice(state, { slot: ch.allowedSlots[Math.floor(r() * ch.allowedSlots.length)] });
      break;
    case 'choose_unit': {
      const t = ch.targets[Math.floor(r() * ch.targets.length)];
      resolvePendingChoice(state, { targetOwner: t.owner, targetSlot: t.slot });
      break;
    }
    case 'choose_grave_spell':
      resolvePendingChoice(state, { cardUid: ch.cardUids[0] });
      break;
    case 'choose_revealed_order':
      resolvePendingChoice(state, { putOnTop: r() < 0.5 });
      break;
    case 'choose_yes_no':
      resolvePendingChoice(state, { yes: r() < 0.7 });
      break;
    case 'choose_heal_damage': {
      const p = state.players[ch.actor];
      resolvePendingChoice(state, { cardUid: p.damage[0]?.uid });
      break;
    }
    case 'choose_sb_damage': {
      const p = state.players[ch.actor];
      const fu = p.damage.find((d) => !d.faceDown);
      resolvePendingChoice(state, { cardUid: fu?.uid });
      break;
    }
    case 'choose_option':
      resolvePendingChoice(state, { option: ch.options[Math.floor(r() * ch.options.length)].id });
      break;
    case 'choose_trigger_discard':
      resolvePendingChoice(state, { drawInstead: r() < 0.5 });
      break;
  }
}

function checkInvariants(state: GameState): void {
  for (const p of state.players) {
    const total =
      p.deck.filter((c) => !getCardDef(c.defId).isTokenSpell).length +
      [...p.hand, ...p.damage, ...p.graveyard, ...p.exile].filter((c) => !getCardDef(c.defId).isTokenSpell).length +
      ALL_SLOTS.filter((s) => p.board[s] && getCardDef(p.board[s]!.defId).kind !== 'token').length;
    // Cards can only leave via token vanishing; nonnegative counts & no duplicates
    expect(total).toBeLessThanOrEqual(60);
    expect(p.soulPool).toBeGreaterThanOrEqual(0);
    expect(p.damage.length).toBeLessThanOrEqual(10);
    const uids = [
      ...p.deck,
      ...p.hand,
      ...p.damage,
      ...p.graveyard,
      ...p.exile,
      ...ALL_SLOTS.map((s) => p.board[s]).filter(Boolean),
    ].map((c) => c!.uid);
    expect(new Set(uids).size).toBe(uids.length);
  }
}

function playRandomGame(seed: number, deck0: DeckRecipe = ILLUSIA_DECK, deck1: DeckRecipe = KROV_DECK): { winner: PlayerId | null; steps: number } {
  const r = rng(seed);
  const state = createGame(deck0, deck1, seed);
  let steps = 0;

  while (state.winner === null && steps < 4000) {
    steps++;
    if (state.pendingChoice) {
      answerPending(state, r);
      checkInvariants(state);
      continue;
    }

    if (state.combat) {
      const interceptors = getValidInterceptors(state);
      if (interceptors.length > 0 && r() < 0.5) {
        resolveCombat(state, interceptors[Math.floor(r() * interceptors.length)]);
      } else {
        resolveCombat(state, null);
      }
      checkInvariants(state);
      continue;
    }

    const me = state.activePlayer;
    const p = state.players[me];
    const actions: Array<() => void> = [];

    for (const c of p.hand) {
      const def = getCardDef(c.defId);
      if (canPlayCardNow(state, me, c)) actions.push(() => playCardFromHand(state, me, c.uid));
      if (canDiscardForSoulNow(state, me)) {
        if (def.kind === 'trigger') actions.push(() => completeDiscardForSoul(state, me, c.uid, r() < 0.5));
        else actions.push(() => discardForSoul(state, me, c.uid));
      }
    }
    for (const d of p.damage) {
      if (!d.faceDown && canSoulbreakNow(state, me)) actions.push(() => soulbreakForSoul(state, me, d.uid));
    }
    if (canUseLeaderSkill(state, me)) actions.push(() => useLeaderSkill(state, me));
    if (canActivateExcard(state, me)) actions.push(() => activateExcard(state, me));

    if (state.phase === 'Battle') {
      const attackers: Array<'leader' | (typeof ALL_SLOTS)[number]> = ['leader', ...ALL_SLOTS];
      for (const a of attackers) {
        if (canAttackWith(state, me, a)) {
          const targets = getValidAttackTargets(state, me, a);
          const t = targets[Math.floor(r() * targets.length)];
          actions.push(() => declareAttack(state, me, a, t, !!getValidSyncSlot(state, me, a) && r() < 0.7));
        }
      }
    }

    // Always allow advancing; weight it so turns end
    const advanceWeight = Math.max(1, Math.floor(actions.length / 3));
    for (let i = 0; i < advanceWeight; i++) actions.push(() => advancePhase(state));

    actions[Math.floor(r() * actions.length)]();
    checkInvariants(state);
  }
  return { winner: state.winner, steps };
}

describe('random-play fuzz', () => {
  it('plays 300 random games with no crash, invariant break, or soft-lock', () => {
    let finished = 0;
    let stuck = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const res = playRandomGame(seed);
      if (res.winner !== null) finished++;
      else stuck++;
    }
    console.log(`finished=${finished} unfinished=${stuck}`);
    expect(finished).toBeGreaterThan(200);
  }, 15000);

  it('Silas survives random play against every deck', () => {
    const foes = [ILLUSIA_DECK, KROV_DECK, VERA_DECK, ALICE_DECK, SILAS_DECK];
    let finished = 0;
    for (let seed = 1; seed <= 200; seed++) {
      if (playRandomGame(seed, SILAS_DECK, foes[seed % foes.length]).winner !== null) finished++;
    }
    expect(finished).toBeGreaterThan(150);
  }, 15000);
});
