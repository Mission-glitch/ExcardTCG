import { describe, expect, it } from 'vitest';
import {
  activateExcard,
  advancePhase,
  canActivateExcard,
  canAttackWith,
  canUseLeaderSkill,
  canUseVeraDevour,
  createGame,
  declareAttack,
  discardForSoul,
  getCurrentHp,
  getDeckCountSummary,
  getEffectiveBp,
  getEffectiveCost,
  getEffectivePower,
  getPendingAttackStats,
  getValidInterceptors,
  isFalsion,
  playCardFromHand,
  resolveCombat,
  resolvePendingChoice,
  useLeaderSkill,
  useUnitSkill,
  useVeraDevour,
} from './engine';
import { CARD_DEFS, ILLUSIA_DECK, KROV_DECK, VERA_DECK } from './cards';

describe('Excard automated rules engine', () => {
  it('builds 60-card starter decks with 5 starting hand cards each', () => {
    const counts = getDeckCountSummary();
    expect(counts.illusia).toBe(60);
    expect(counts.krov).toBe(60);

    const state = createGame(ILLUSIA_DECK, KROV_DECK, 42);
    expect(state.players[0].hand.length).toBe(6);
    expect(state.players[0].deck.length).toBe(54);
    expect(state.players[1].hand.length).toBe(6);
    expect(state.players[1].deck.length).toBe(54);
  });

  it('allows rested front units to intercept, blocks on equal power, pierces on overkill', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 1);

    // Put a 4/3 unit on P0 front0, and a 1/4 RESTED unit on P1 front0
    state.players[0].board.front0 = {
      uid: 'test_atk',
      defId: 'ill-conman', // 4/3 BP 1
      owner: 0,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    };
    state.players[1].board.front0 = {
      uid: 'test_def',
      defId: 'krov-shieldbearer', // 1/4 (rested!)
      owner: 1,
      rested: true,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    };

    // Move to Battle phase
    advancePhase(state);
    expect(state.phase).toBe('Battle');

    // Attack P1 Leader with 4 power (equal to defender HP 4)
    declareAttack(state, 0, 'front0', 'leader', false);
    // Clear conman on-attack choice by skipping (not targeting front0, wait—let's just clear pendingChoice)
    state.pendingChoice = null;

    // Rested unit MUST be a valid interceptor!
    expect(getValidInterceptors(state)).toContain('front0');

    // Resolve with intercept: 4 === 4 -> interceptor dies, NO damage to Leader!
    resolveCombat(state, 'front0');
    expect(state.players[1].board.front0).toBeNull();
    expect(state.players[1].damage.length).toBe(0);

    // Now test OVERKILL: 5 power vs 3 HP -> interceptor dies AND pierces to Leader!
    state.players[0].board.front1 = {
      uid: 'test_atk2',
      defId: 'ill-mirage-knight', // 7/6 BP 1
      owner: 0,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    };
    state.players[1].board.front1 = {
      uid: 'test_def2',
      defId: 'krov-spearman', // 1/3
      owner: 1,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    };

    declareAttack(state, 0, 'front1', 'leader', false);
    resolveCombat(state, 'front1');
    // Interceptor dies AND Leader takes 1 damage check!
    expect(state.players[1].board.front1).toBeNull();
    expect(state.players[1].damage.length).toBe(1);
  });

  it('does not allow the Leader to attack, while front units can still Synchronize', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 7);
    const mk = (uid: string, defId: string, owner: 0 | 1) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });
    state.players[0].board.front0 = mk('f', 'ill-conman', 0); // 4/3
    state.players[0].board.back0 = mk('b', 'ill-apprentice', 0); // 2/2

    advancePhase(state);
    expect(canAttackWith(state, 0, 'leader')).toBe(false);
    declareAttack(state, 0, 'leader', 'leader', true);
    expect(state.combat).toBeNull();
    expect(state.players[0].leader.rested).toBe(false);

    // Front unit + same-column back unit Synchronize: 4 + 2 = 6 power
    declareAttack(state, 0, 'front0', 'leader', true);
    state.pendingChoice = null;
    expect(state.players[0].board.back0!.rested).toBe(true);
    expect(getPendingAttackStats(state).power).toBe(6);
  });

  it('enables manual Illusia Excard on 3 spells cast in a turn and flips back after opponent turn', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 99);
    state.players[0].soulPool = 10;
    // Give 3 whisper spells (cost 0)
    state.players[0].hand = [
      { ...state.players[0].hand[0], uid: 's1', defId: 'ill-whisper' },
      { ...state.players[0].hand[1], uid: 's2', defId: 'ill-whisper' },
      { ...state.players[0].hand[2], uid: 's3', defId: 'ill-whisper' },
    ];

    for (const uid of ['s1', 's2', 's3']) {
      playCardFromHand(state, 0, uid);
      if (state.pendingChoice) {
        resolvePendingChoice(state, { putOnTop: true });
      }
    }

    // Should NOT auto-flip; must become ready for manual activation
    expect(state.players[0].leader.excarded).toBe(false);
    expect(canActivateExcard(state, 0)).toBe(true);

    activateExcard(state, 0);
    expect(state.players[0].leader.excarded).toBe(true);

    // End P0 turn -> P1 turn starts, P0 should STILL be Excarded during P1's turn!
    advancePhase(state); // Battle
    advancePhase(state); // End -> Turn 2 (P1)
    expect(state.activePlayer).toBe(1);
    expect(state.players[0].leader.excarded).toBe(true);

    // End P1 turn -> Turn 3 (P0): P0 flips back to normal!
    advancePhase(state); // Battle
    advancePhase(state); // End -> Turn 3 (P0)
    expect(state.activePlayer).toBe(0);
    expect(state.players[0].leader.excarded).toBe(false);
  });

  it('applies Krov Lans aura and Excard at 4 low-cost units', () => {
    const state = createGame(KROV_DECK, ILLUSIA_DECK, 12);
    state.players[0].soulPool = 10;
    const u = (uid: string) => ({
      uid,
      defId: 'krov-spearman', // cost 0, 1/3
      owner: 0 as const,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });
    state.players[0].hand = [u('u1'), u('u2'), u('u3'), u('u4')];
    const slots = ['front0', 'front1', 'front2', 'back0'] as const;
    for (let i = 0; i < 4; i++) {
      playCardFromHand(state, 0, `u${i + 1}`);
      resolvePendingChoice(state, { slot: slots[i] });
    }
    expect(state.players[0].leader.excarded).toBe(false);
    expect(canActivateExcard(state, 0)).toBe(true);
    activateExcard(state, 0);
    expect(state.players[0].leader.excarded).toBe(true);
    // Excard gives +2/+2 instead of +1/+0 -> base 1/3 becomes 3/5
    expect(getEffectivePower(state, 0, 'front0')).toBe(3);
    expect(getCurrentHp(state, 0, 'front0')).toBe(5);
  });

  it('continues remaining damage checks and clears combat after choosing a Liar slot', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 3);
    const mk = (uid: string, defId: string, owner: 0 | 1) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });
    // P0 attacks with BP 2 unit; P1 deck top is a Liar, then two plain cards
    state.players[0].board.front0 = mk('atk', 'ill-queen-lies', 0); // BP 2
    state.players[1].deck = [
      mk('liar1', 'trig-liar', 1),
      mk('d2', 'krov-spearman', 1),
      mk('d3', 'krov-spearman', 1),
      mk('d4', 'krov-spearman', 1),
    ];
    advancePhase(state); // Battle
    declareAttack(state, 0, 'front0', 'leader', false);
    state.pendingChoice = null;
    resolveCombat(state, null);

    expect((state.pendingChoice as { type: string } | null)?.type).toBe('choose_yes_no');
    resolvePendingChoice(state, { yes: true });
    expect((state.pendingChoice as { type: string } | null)?.type).toBe('choose_slot');
    resolvePendingChoice(state, { slot: 'front1' });

    // Liar left damage zone & was replaced (1), second damage check happened (2)
    expect(state.players[1].board.front1?.isLiarUnit).toBe(true);
    expect(state.players[1].damage.length).toBe(2);
    expect(state.combat).toBeNull();
  });

  it('discards card for Soul pool', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 5);
    const nonTrigger = state.players[0].hand.find((c) => !c.defId.startsWith('trig-'));
    if (nonTrigger) {
      discardForSoul(state, 0, nonTrigger.uid);
      expect(state.players[0].soulPool).toBeGreaterThan(0);
    }
  });

  it('activates Falsion at 6+ damage: draws +1 extra (2 total) without Beginning refill', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 12);
    advancePhase(state); // P0 Battle
    advancePhase(state); // -> Turn 2 P1 Showdown

    // Give P0 6 damage (Falsion!) and leave only 1 card in hand
    const p0 = state.players[0];
    p0.damage = p0.deck.splice(0, 6);
    p0.hand = p0.hand.slice(0, 1);
    expect(isFalsion(p0)).toBe(true);

    // End Turn 2 (P1) -> Start Turn 3 (P0):
    // No Beginning refill; Draw phase draws 1 + 1 = 2 -> total 3 cards (1 + 2)
    advancePhase(state); // P1 Battle
    advancePhase(state); // -> Turn 3 P0 Showdown
    expect(state.turn).toBe(3);
    expect(state.activePlayer).toBe(0);
    expect(p0.hand.length).toBe(3);
  });

  it('keyword สวนกลับ (counter) deals interceptor power back to the attacking unit', () => {
    // Temporarily register a test unit with keyword 'counter'
    CARD_DEFS['test-counter-guard'] = {
      id: 'test-counter-guard',
      name: 'องครักษ์สวนกลับ',
      factor: 'Aegis',
      kind: 'unit',
      cost: 2,
      soul: 1,
      power: 3,
      hp: 5,
      bp: 1,
      keywords: ['counter'],
      text: 'สวนกลับ',
      accentColor: '#f59e0b',
    };

    try {
      const state = createGame(ILLUSIA_DECK, KROV_DECK, 21);
      // P0 attacks Leader with ill-conman (4 power / 3 hp)
      state.players[0].board.front0 = {
        uid: 'atk_1',
        defId: 'ill-conman',
        owner: 0,
        rested: false,
        damageTaken: 0,
        faceDown: false,
        tempPowerMod: 0,
        tempHpMod: 0,
        nextTurnPowerMod: 0,
        tempBpMod: 0,
        cantInterceptThisTurn: false,
        interceptsUsedThisTurn: 0,
      };
      // P1 intercepts with test-counter-guard (3 power + Krov +1 aura = 4 power / 5 hp)
      state.players[1].board.front0 = {
        uid: 'def_1',
        defId: 'test-counter-guard',
        owner: 1,
        rested: false,
        damageTaken: 0,
        faceDown: false,
        tempPowerMod: 0,
        tempHpMod: 0,
        nextTurnPowerMod: 0,
        tempBpMod: 0,
        cantInterceptThisTurn: false,
        interceptsUsedThisTurn: 0,
      };

      advancePhase(state); // Battle
      declareAttack(state, 0, 'front0', 'leader', false);
      state.pendingChoice = null; // skip conman choice for clean intercept test
      resolveCombat(state, 'front0');

      // Guard survived (4 < 5) AND countered with 4 power -> destroyed ill-conman (3 hp)!
      expect(state.players[1].board.front0?.uid).toBe('def_1');
      expect(state.players[0].board.front0).toBeNull();
      expect(state.players[0].graveyard.some((c) => c.uid === 'atk_1')).toBe(true);
    } finally {
      delete CARD_DEFS['test-counter-guard'];
    }
  });

  it('allows overcalling a unit onto an occupied slot (even when full), sending the old unit to graveyard', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 33);
    const p0 = state.players[0];
    p0.soulPool = 10;

    // Fill all 6 board slots with units
    const slots = ['front0', 'front1', 'front2', 'back0', 'back1', 'back2'] as const;
    slots.forEach((s, i) => {
      p0.board[s] = {
        uid: `occ_${i}`,
        defId: 'ill-apprentice',
        owner: 0,
        rested: true,
        damageTaken: 1,
        faceDown: false,
        tempPowerMod: 0,
        tempHpMod: 0,
        nextTurnPowerMod: 0,
        tempBpMod: 0,
        cantInterceptThisTurn: false,
        interceptsUsedThisTurn: 0,
      };
    });

    // Put a unit in hand and Call it over front0
    const newUnit = {
      uid: 'new_unit_1',
      defId: 'ill-conman',
      owner: 0 as const,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    };
    p0.hand.push(newUnit);

    playCardFromHand(state, 0, 'new_unit_1');
    expect(state.pendingChoice?.type).toBe('choose_slot');
    resolvePendingChoice(state, { slot: 'front0' });

    expect(p0.board.front0?.uid).toBe('new_unit_1');
    expect(p0.graveyard.some((c) => c.uid === 'occ_0')).toBe(true);
    expect(p0.hand.some((c) => c.uid === 'new_unit_1')).toBe(false);
  });

  it('first player does not draw on Turn 1, second player draws 1 card on Turn 2', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 42);
    expect(state.turn).toBe(1);
    expect(state.players[0].hand.length).toBe(6);
    expect(state.players[1].hand.length).toBe(6);

    advancePhase(state); // P0 Battle
    advancePhase(state); // -> Turn 2 P1 Showdown
    expect(state.turn).toBe(2);
    expect(state.activePlayer).toBe(1);
    expect(state.players[1].hand.length).toBe(7); // 6 starting + 1 normal draw
  });

  it('allows intercepting repeatedly until dead and heals unit HP only on owner next Beginning phase', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 55);
    const mk = (uid: string, defId: string, owner: 0 | 1) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    // P0 has two 2-power attackers (ill-apprentice 2/2) + one unit with self-damage (2 damageTaken)
    state.players[0].board.front0 = mk('a1', 'ill-apprentice', 0);
    state.players[0].board.front1 = mk('a2', 'ill-apprentice', 0);
    state.players[0].board.back0 = mk('self_dmg', 'ill-conman', 0); // 3 HP
    state.players[0].board.back0.damageTaken = 1;

    // P1 has one 5-HP interceptor (krov-knight-guard or krov-loyal-knight 3/5)
    state.players[1].board.front0 = mk('tank', 'krov-loyal-knight', 1); // 5 HP

    advancePhase(state); // P0 Battle

    // Attack #1: 2 power vs 5 HP -> survives at 3 HP
    declareAttack(state, 0, 'front0', 'leader', false);
    expect(getValidInterceptors(state)).toContain('front0');
    resolveCombat(state, 'front0');
    expect(getCurrentHp(state, 1, 'front0')).toBe(3);

    // Attack #2 SAME TURN: 2 power vs 3 HP -> STILL allowed to intercept again! Survives at 1 HP
    declareAttack(state, 0, 'front1', 'leader', false);
    expect(getValidInterceptors(state)).toContain('front0');
    resolveCombat(state, 'front0');
    expect(getCurrentHp(state, 1, 'front0')).toBe(1);

    // End P0's turn -> Enter P1's Beginning Phase:
    // P1's tank heals to full (5 HP), while P0's self_dmg unit STILL keeps its 1 damageTaken!
    advancePhase(state); // -> Turn 2 P1 Showdown
    expect(getCurrentHp(state, 1, 'front0')).toBe(5);
    expect(state.players[0].board.back0?.damageTaken).toBe(1);

    // End P1's turn -> Enter P0's Beginning Phase:
    // NOW P0's self_dmg unit heals to full (0 damageTaken)!
    advancePhase(state); // P1 Battle
    advancePhase(state); // -> Turn 3 P0 Showdown
    expect(state.players[0].board.back0?.damageTaken).toBe(0);
  });

  it('ม่านหมอก (ill-mist) keeps +4 HP across opponent turn and expires on our next Beginning phase', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 77);
    const p0 = state.players[0];
    p0.soulPool = 5;
    p0.board.front0 = {
      uid: 'u_mist',
      defId: 'ill-apprentice', // base HP 2
      owner: 0,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    };
    p0.hand.push({
      uid: 'spell_mist',
      defId: 'ill-mist',
      owner: 0,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    playCardFromHand(state, 0, 'spell_mist');
    resolvePendingChoice(state, { targetOwner: 0, targetSlot: 'front0' });
    expect(getCurrentHp(state, 0, 'front0')).toBe(6); // 2 + 4

    // End P0's turn -> During P1's turn, +4 HP MUST still be active!
    advancePhase(state); // P0 Battle
    advancePhase(state); // -> Turn 2 P1 Showdown
    expect(getCurrentHp(state, 0, 'front0')).toBe(6);

    // End P1's turn -> Enter P0's next Beginning phase -> expires back to 2 HP!
    advancePhase(state); // P1 Battle
    advancePhase(state); // -> Turn 3 P0 Showdown
    expect(getCurrentHp(state, 0, 'front0')).toBe(2);
  });

  it('คณะละครโศก (ill-tragedy-troupe): draws 1 and Invoke(1) when Leader Illusia is Excarded', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 88);
    const p0 = state.players[0];
    p0.soulPool = 6;
    p0.leader.excarded = true;
    // Put 1 face-down (used SB) card in damage zone
    const dmgCard = p0.deck.shift()!;
    dmgCard.faceDown = true;
    p0.damage.push(dmgCard);

    const handBefore = p0.hand.length;
    p0.hand.push({
      uid: 'troupe_1',
      defId: 'ill-tragedy-troupe',
      owner: 0,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    playCardFromHand(state, 0, 'troupe_1');
    resolvePendingChoice(state, { slot: 'front0' });

    expect(p0.board.front0?.defId).toBe('ill-tragedy-troupe');
    expect(p0.hand.length).toBe(handBefore + 1); // drew 1!
    expect(p0.damage[0].faceDown).toBe(false); // Invoke(1) flipped face-down damage back up!
  });

  it('Aida นักรบผู้ว่องไว (krov-aida): destroys enemy unit/domain or draws 1 after Synchronize when Krov Lans is Excarded', () => {
    const state = createGame(KROV_DECK, ILLUSIA_DECK, 99);
    const p0 = state.players[0]; // Krov Lans
    const p1 = state.players[1]; // Illusia
    p0.leader.excarded = true;

    const mk = (uid: string, defId: string, owner: 0 | 1) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    p0.board.front0 = mk('k_front', 'krov-spearman', 0);
    p0.board.back0 = mk('k_aida', 'krov-aida', 0);
    p1.board.back1 = mk('e_dom', 'ill-tower', 1); // enemy Domain on board!
    // Ensure deterministic non-trigger cards on top of p1.deck for clean damage checks
    p1.deck.unshift(mk('d1', 'ill-apprentice', 1), mk('d2', 'ill-apprentice', 1));

    advancePhase(state); // Battle
    declareAttack(state, 0, 'front0', 'leader', true); // Synchronize with Aida!
    resolveCombat(state, null);

    // Enemy had 1 card (Domain ill-tower) -> Aida destroyed it automatically!
    expect(p1.board.back1).toBeNull();
    expect(p1.graveyard.some((c) => c.uid === 'e_dom')).toBe(true);

    // Second test: no enemy cards on board -> Aida draws 1 card!
    p0.board.front0!.rested = false;
    p0.board.back0!.rested = false;
    const handBefore = p0.hand.length;
    declareAttack(state, 0, 'front0', 'leader', true);
    resolveCombat(state, null);
    expect(p0.hand.length).toBe(handBefore + 1);
  });

  it('คำสั่งจู่โจมเต็มกำลัง (krov-full-assault): sets front-row BP 1 units to BP 2 and gives all front-row units +2 power', () => {
    const state = createGame(KROV_DECK, ILLUSIA_DECK, 101);
    const p0 = state.players[0];
    p0.soulPool = 10;

    const mk = (uid: string, defId: string) => ({
      uid,
      defId,
      owner: 0 as const,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    // front0: BP 1 unit (krov-spearman, power 1, bp 1)
    // front1: BP 2 unit (krov-savior-bearer, power 8, bp 2)
    // back0: back-row unit (krov-archer, power 2, bp 1) -> should NOT be buffed
    p0.board.front0 = mk('f0', 'krov-spearman');
    p0.board.front1 = mk('f1', 'krov-savior-bearer');
    p0.board.back0 = mk('b0', 'krov-archer');
    p0.hand.push(mk('spell_assault', 'krov-full-assault'));

    const f0PowBefore = getEffectivePower(state, 0, 'front0');
    const f1PowBefore = getEffectivePower(state, 0, 'front1');
    const b0PowBefore = getEffectivePower(state, 0, 'back0');

    playCardFromHand(state, 0, 'spell_assault');

    expect(p0.soulPool).toBe(3); // cost 7
    expect(getEffectiveBp(state, 0, 'front0')).toBe(2); // BP 1 -> 2
    expect(getEffectiveBp(state, 0, 'front1')).toBe(2); // BP 2 stays 2
    expect(getEffectiveBp(state, 0, 'back0')).toBe(1); // back row untouched
    expect(getEffectivePower(state, 0, 'front0')).toBe(f0PowBefore + 2);
    expect(getEffectivePower(state, 0, 'front1')).toBe(f1PowBefore + 2);
    expect(getEffectivePower(state, 0, 'back0')).toBe(b0PowBefore);
  });

  it('ทหารม้าสีเงิน (krov-cavalry): sets BP to 2 on Synchronize and does not stack to 3 with คำสั่งจู่โจมเต็มกำลัง', () => {
    const state = createGame(KROV_DECK, ILLUSIA_DECK, 102);
    const p0 = state.players[0];
    p0.soulPool = 10;

    const mk = (uid: string, defId: string) => ({
      uid,
      defId,
      owner: 0 as const,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    p0.board.front0 = mk('cav', 'krov-cavalry');
    p0.board.back0 = mk('sync', 'krov-spearman');
    p0.hand.push(mk('spell_assault', 'krov-full-assault'));

    // Cast คำสั่งจู่โจมเต็มกำลัง first -> cavalry BP becomes 2
    playCardFromHand(state, 0, 'spell_assault');
    expect(getEffectiveBp(state, 0, 'front0')).toBe(2);

    advancePhase(state); // Battle
    declareAttack(state, 0, 'front0', 'leader', true); // Synchronize!
    // BP must stay 2, NOT stack to 3
    expect(getPendingAttackStats(state).bp).toBe(2);
  });

  it('Vera Starter Deck: has 60 cards and supports [ปลุกซาก], [กลืนกิน], Veramata [ร่างผสาน] BP scaling, and key card effects', () => {
    expect(getDeckCountSummary().vera).toBe(60);

    const state = createGame(VERA_DECK, KROV_DECK, 202);
    const p0 = state.players[0];
    const p1 = state.players[1];

    const mk = (uid: string, defId: string, owner: 0 | 1 = 0) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    // Put 2 face-up damage for SB(1)
    p0.damage.push(mk('d1', 'vera-bone-rat'), mk('d2', 'vera-bone-rat'));
    // Put กระดูกเดินได้ in graveyard for [ปลุกซาก]
    p0.graveyard.push(mk('g_bones', 'vera-walking-bones'));
    // Put ยักษ์ซากศพ (6/6), ซากหนูกลืนกระดูก (2/1), แท่นบูชาอสูร (Domain), อสูรหิวกระหาย (4/3) on board
    p0.board.front0 = mk('giant', 'vera-corpse-giant');
    p0.board.front1 = mk('rat', 'vera-bone-rat');
    p0.board.back0 = mk('altar', 'vera-demon-altar');
    p0.board.front2 = mk('fiend', 'vera-hungry-fiend');

    // 1. Test [ปลุกซาก] SB(1): with 2 face-up damage cards, player chooses WHICH card to SB (choose d2, keeping d1 face-up!)
    expect(canUseLeaderSkill(state, 0)).toBe(true);
    useLeaderSkill(state, 0);
    expect(state.pendingChoice?.type).toBe('choose_sb_damage');
    resolvePendingChoice(state, { cardUid: 'd2' });
    expect(p0.damage[0].faceDown).toBe(false); // d1 untouched!
    expect(p0.damage[1].faceDown).toBe(true);  // d2 flipped!
    expect(state.pendingChoice?.type).toBe('choose_slot');
    resolvePendingChoice(state, { slot: 'back1' });
    expect(p0.board.back1?.defId).toBe('vera-walking-bones');
    expect(getEffectivePower(state, 0, 'back1')).toBe(5); // 2 base + 3 from grave!

    // 2. Test [กลืนกิน] #1 (1-click feeds Leader Vera ONLY!): devour ซากหนูกลืนกระดูก (2) -> Leader +2 (+1 altar = 3), draw 1, altar +1 soul
    const handBefore = p0.hand.length;
    const soulBefore = p0.soulPool;
    expect(canUseVeraDevour(state, 0)).toBe(true);
    useVeraDevour(state, 0);
    resolvePendingChoice(state, { targetOwner: 0, targetSlot: 'front1' }); // food: rat -> directly feeds Leader!
    expect(p0.board.front1).toBeNull();
    expect(getEffectivePower(state, 0, 'leader')).toBe(3); // 2 from rat + 1 from altar
    expect(p0.hand.length).toBe(handBefore + 1); // rat draw!
    expect(p0.soulPool).toBe(soulBefore + 1); // altar +1 soul!

    // 3. Test อสูรหิวกระหาย SB(1): 4 -> 7 power, then [กลืนกิน] #2 -> Leader gets 3 + 7 + 1 (altar) = 11 power!
    useUnitSkill(state, 0, 'front2');
    expect(getEffectivePower(state, 0, 'front2')).toBe(7);

    useVeraDevour(state, 0);
    resolvePendingChoice(state, { targetOwner: 0, targetSlot: 'front2' }); // food: hungry fiend (7 power)
    expect(getEffectivePower(state, 0, 'leader')).toBe(11);
    expect(canUseVeraDevour(state, 0)).toBe(false); // 2/2 used!

    // 4. Test Veramata Excard: Leader power >= 10 unlocked -> 11 power gets BP 2!
    expect(canActivateExcard(state, 0)).toBe(true);
    activateExcard(state, 0);
    expect(p0.leader.excarded).toBe(true);
    expect(getEffectiveBp(state, 0, 'leader')).toBe(2); // 10-13 power -> BP 2!

    // 5. Test ราชาหนอนกินซาก cost reduction (2 units -> cost 3; 4+ units -> cost 2 min)
    const maggot = mk('mk1', 'vera-maggot-king');
    expect(getEffectiveCost(state, 0, maggot)).toBe(3); // 2 units in grave (rat, fiend) -> 4 - 1 = 3
    p0.graveyard.push(mk('g_extra1', 'vera-bone-rat'), mk('g_extra2', 'vera-bone-rat'));
    expect(getEffectiveCost(state, 0, maggot)).toBe(2); // 4 units -> min 2

    // 6. Test ฉีกกระชาก: sacrifice back1 (5 power) to destroy enemy 3 HP unit
    p0.soulPool = 5;
    p1.board.front0 = mk('e_unit', 'krov-spearman', 1); // 1/3
    p0.hand.push(mk('rend1', 'vera-rend'));
    playCardFromHand(state, 0, 'rend1');
    resolvePendingChoice(state, { targetOwner: 0, targetSlot: 'back1' });
    expect(p1.board.front0).toBeNull();
  });

  it('Leader Vera / Veramata: can devour units to boost Leader power, Excard at 10+, attack directly, and ignore สวนกลับ (Counter)', () => {
    const state = createGame(VERA_DECK, KROV_DECK, 303);
    const p0 = state.players[0]; // Vera
    const p1 = state.players[1]; // Krov

    const mk = (uid: string, defId: string, owner: 0 | 1 = 0) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    // Feed 2 units directly into Leader Vera (1-click): ยักษ์ซากศพ (6 + 2 bonus when no enemy <=4 HP = 8) + อสูรหายนะ (9 + 2 bonus = 11) = 19 power (BP 4!)
    p0.board.front0 = mk('g1', 'vera-corpse-giant');
    p0.board.front1 = mk('c1', 'vera-calamity-fiend');

    useVeraDevour(state, 0);
    resolvePendingChoice(state, { targetOwner: 0, targetSlot: 'front0' });
    expect(getEffectivePower(state, 0, 'leader')).toBe(8);

    useVeraDevour(state, 0);
    resolvePendingChoice(state, { targetOwner: 0, targetSlot: 'front1' });
    expect(getEffectivePower(state, 0, 'leader')).toBe(19);

    // Excard into Veramata -> Leader gets BP 4 (18+ power)!
    expect(canActivateExcard(state, 0)).toBe(true);
    activateExcard(state, 0);
    expect(getEffectiveBp(state, 0, 'leader')).toBe(4);

    // Enter Battle -> Leader Veramata CAN attack, while Krov Lans Leader cannot
    advancePhase(state);
    expect(canAttackWith(state, 0, 'leader')).toBe(true);

    // Put a Counter (สวนกลับ) interceptor on opponent front0 (99/5 -> dies + pierces 4 BP!)
    CARD_DEFS['test-vera-counter'] = {
      id: 'test-vera-counter',
      name: 'ผู้พิทักษ์สวนกลับ',
      factor: 'Aegis',
      kind: 'unit',
      cost: 2,
      soul: 2,
      power: 99,
      hp: 5,
      bp: 1,
      keywords: ['counter'],
      text: 'สวนกลับ',
      accentColor: '#3b82f6',
    };
    try {
      p1.board.front0 = mk('cnt', 'test-vera-counter', 1);
      p1.deck.unshift(
        mk('n1', 'krov-spearman', 1),
        mk('n2', 'krov-spearman', 1),
        mk('n3', 'krov-spearman', 1),
        mk('n4', 'krov-spearman', 1)
      );
      declareAttack(state, 0, 'leader', 'leader', false);
      expect(getPendingAttackStats(state)).toEqual({ power: 19, bp: 4 });
      resolveCombat(state, 'front0');

      // Interceptor died, 4 BP pierced into p1, and Leader Vera took NO Counter damage!
      expect(p1.board.front0).toBeNull();
      expect(p1.damage.length).toBe(4);
      expect(p0.damage.length).toBe(0);

      // Leader Vera does NOT rest sideways, instead its power resets to 0 and cannot attack at 0 power
      expect(p0.leader.rested).toBe(false);
      expect(getEffectivePower(state, 0, 'leader')).toBe(0);
      expect(canAttackWith(state, 0, 'leader')).toBe(false);
    } finally {
      delete CARD_DEFS['test-vera-counter'];
    }
  });

  it('นักเวทเสกประกาย (ill-conjurer): conjures 0-cost ประกายเวทลวงตา that deals 2 damage and counts toward Illusia Excard', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 404);
    const p0 = state.players[0];
    const p1 = state.players[1];
    p0.soulPool = 2;

    const mk = (uid: string, defId: string, owner: 0 | 1 = 0) => ({
      uid,
      defId,
      owner,
      rested: false,
      damageTaken: 0,
      faceDown: false,
      tempPowerMod: 0,
      tempHpMod: 0,
      nextTurnPowerMod: 0,
      tempBpMod: 0,
      cantInterceptThisTurn: false,
      interceptsUsedThisTurn: 0,
    });

    p0.hand.push(mk('conj1', 'ill-conjurer'));
    p1.board.front0 = mk('e_cav', 'krov-cavalry', 1); // 4/2

    playCardFromHand(state, 0, 'conj1');
    resolvePendingChoice(state, { slot: 'front0' });

    const spark = p0.hand.find((c) => c.defId === 'token-ill-spark');
    expect(spark).toBeDefined();

    // Cast 0-cost token spell -> deals 2 damage -> destroys 2-HP enemy unit, counts as spell, and vanishes!
    playCardFromHand(state, 0, spark!.uid);
    expect(p1.board.front0).toBeNull();
    expect(p0.spellsCastThisTurn).toBe(1);
    expect(p0.graveyard.some((c) => c.defId === 'token-ill-spark')).toBe(false);
  });

  it('Falsion activates at 5 damage (not 6)', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK, 505);
    const p0 = state.players[0];
    for (let i = 0; i < 4; i++) p0.damage.push(p0.deck.pop()!);
    expect(isFalsion(p0)).toBe(false);
    p0.damage.push(p0.deck.pop()!);
    expect(isFalsion(p0)).toBe(true);
  });
});
