import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { ALICE_DECK, getCardDef, KROV_DECK, VERA_DECK } from './cards';
import {
  canActivateExcard,
  canUseLeaderSkill,
  createGame,
  getCurrentHp,
  getEffectiveBp,
  getEffectivePower,
  getValidAttackTargets,
} from './engine';
import { CardInstance, GameState, PlayerId, SlotKey } from './types';

let uid = 0;
const mk = (defId: string, owner: PlayerId = 0): CardInstance => ({
  uid: `t${uid++}`,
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

function aliceGame(): GameState {
  const s = createGame(ALICE_DECK, KROV_DECK, 5);
  s.players[0].hand = [];
  s.players[1].hand = [];
  return s;
}
const act = (s: GameState, a: Parameters<typeof applyAction>[1], who: PlayerId = 0) =>
  expect(applyAction(s, a, who)).toEqual({ ok: true });

/** Ends Alice's turn with `soul` left over and puts the dream token in `slot`. */
function endWithDream(s: GameState, soul: number, slot: SlotKey = 'front0'): void {
  s.players[0].soulPool = soul;
  act(s, { type: 'next-phase' });
  act(s, { type: 'next-phase' });
  act(s, { type: 'answer', answer: { slot } });
}

describe('Leader Alice', () => {
  it('โดดรับ: the first enemy attack of each turn must hit the dream token, the next one is free', () => {
    for (const slot of ['front0', 'back2'] as SlotKey[]) {
      const s = aliceGame();
      s.players[0].board.front1 = mk('alice-rag-doll');
      endWithDream(s, 6, slot);
      const foe = s.players[1];
      foe.board.front0 = mk('krov-spearman', 1);
      foe.board.front1 = mk('krov-spearman', 1);
      act(s, { type: 'next-phase' }, 1);
      expect(getValidAttackTargets(s, 1, 'front0')).toEqual([slot]);
      applyAction(s, { type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: false }, 1);
      expect(s.combat).toBeNull();
      expect(foe.board.front0!.rested).toBe(false);

      act(s, { type: 'attack', attackerSlot: 'front0', targetSlot: slot, useSync: false }, 1);
      if (s.combat) act(s, { type: 'intercept', slot: null });
      expect(s.players[0].board[slot]?.damageTaken).toBeGreaterThan(0);
      expect(getValidAttackTargets(s, 1, 'front1')).toContain('leader');
      act(s, { type: 'next-phase' }, 1);
      expect(foe.frontAttackedThisTurn).toBe(false);
    }
  });

  it('โดดรับ binds units only: Leader Vera attacks freely, and her units still owe the token a hit', () => {
    const s = createGame(ALICE_DECK, VERA_DECK, 5);
    for (const p of s.players) p.hand = [];
    endWithDream(s, 6, 'back2');
    const vera = s.players[1];
    vera.board.front0 = mk('krov-spearman', 1);
    vera.leader.tempPowerMod = 5;
    act(s, { type: 'next-phase' }, 1);
    expect(getValidAttackTargets(s, 1, 'leader')).toContain('leader');
    expect(getValidAttackTargets(s, 1, 'front0')).toEqual(['back2']);
    act(s, { type: 'attack', attackerSlot: 'leader', targetSlot: 'leader', useSync: false }, 1);
    expect(s.combat?.targetSlot).toBe('leader');
    // Her attack does not use up the keyword
    expect(getValidAttackTargets(s, 1, 'front0')).toEqual(['back2']);
  });

  it('both dream tokens have โดดรับ', () => {
    for (const id of ['token-dream-doll', 'token-dream-true']) expect(getCardDef(id).keywords).toContain('leapGuard');
  });

  it('starter deck is legal: 60 cards, 15 Phenomenon, at most 3 copies, own factors only', () => {
    const count = (f: (id: string) => boolean) =>
      ALICE_DECK.entries.filter((e) => f(e.defId)).reduce((a, e) => a + e.count, 0);
    expect(count(() => true)).toBe(60);
    expect(count((id) => getCardDef(id).kind === 'trigger')).toBe(15);
    for (const e of ALICE_DECK.entries) {
      const d = getCardDef(e.defId);
      if (d.kind === 'trigger') continue;
      expect(e.count).toBeLessThanOrEqual(3);
      expect(['Solace', 'Requiem']).toContain(d.factor);
    }
  });

  it('gains +1 Soul from discards, Soulbreak and card effects; Hatter adds 1 more once a turn', () => {
    const s = aliceGame();
    const p = s.players[0];
    const [a, b] = [mk('alice-rag-doll'), mk('alice-rag-doll')];
    p.hand.push(a, b, mk('alice-afternoon-tea'));
    p.board.back0 = mk('alice-hatter');
    act(s, { type: 'discard', uid: a.uid });
    expect(p.soulPool).toBe(5); // 3 + 1 Alice + 1 Hatter
    act(s, { type: 'discard', uid: b.uid });
    expect(p.soulPool).toBe(9); // Hatter only counts once
    act(s, { type: 'play-hand', uid: p.hand.find((c) => c.defId === 'alice-afternoon-tea')!.uid });
    expect(p.soulPool).toBe(10); // pays 1, gains 1 + 1
    const haunted = mk('trig-haunted');
    p.damage.push(haunted);
    act(s, { type: 'soulbreak', uid: haunted.uid });
    expect(p.soulPool).toBe(17); // 6 + 1
  });

  it('leftover Soul becomes a Counter token that fades at the end of the enemy turn', () => {
    const s = aliceGame();
    s.players[0].board.back1 = mk('alice-endless-tea');
    s.players[0].board.front0 = mk('alice-rag-doll');
    endWithDream(s, 8); // calls over the rag doll
    expect(s.activePlayer).toBe(1);
    expect(s.players[0].soulPool).toBe(0);
    expect(s.players[0].board.front0?.defId).toBe('token-dream-doll');
    expect(getEffectivePower(s, 0, 'front0')).toBe(10);
    expect(getCurrentHp(s, 0, 'front0')).toBe(10);
    expect(getEffectiveBp(s, 0, 'front0')).toBe(2);

    // Counter: an attacker that is blocked takes the token's power
    s.players[1].board.front0 = mk('krov-loyal-knight', 1);
    act(s, { type: 'next-phase' }, 1);
    s.players[1].frontAttackedThisTurn = true; // past โดดรับ
    act(s, { type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: false }, 1);
    act(s, { type: 'intercept', slot: 'front0' });
    expect(s.players[1].board.front0).toBeNull();
    expect(s.players[0].damage).toHaveLength(0);

    act(s, { type: 'next-phase' }, 1);
    expect(s.players[0].board.front0).toBeNull();
    // ...the attacker was a 6-power unit that got killed, so Alice may flip
    expect(canActivateExcard(s, 0)).toBe(true);
  });

  it('a token that fades or is called over does not unlock Excard; one that is killed does', () => {
    const faded = aliceGame();
    endWithDream(faded, 9);
    act(faded, { type: 'next-phase' }, 1);
    act(faded, { type: 'next-phase' }, 1);
    expect(faded.activePlayer).toBe(0);
    expect(canActivateExcard(faded, 0)).toBe(false);

    const killed = aliceGame();
    endWithDream(killed, 6);
    const wake = mk('alice-wake-up');
    const fuel = mk('alice-rag-doll');
    killed.players[0].hand.push(wake, fuel);
    killed.players[1].board.front0 = mk('krov-recruit', 1);
    act(killed, { type: 'next-phase' }, 1);
    killed.players[1].frontAttackedThisTurn = true; // past โดดรับ
    act(killed, { type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: false }, 1);
    act(killed, { type: 'discard', uid: fuel.uid });
    act(killed, { type: 'play-hand', uid: wake.uid });
    act(killed, { type: 'answer', answer: { targetOwner: 0, targetSlot: 'front0' } });
    expect(killed.players[0].hand).toHaveLength(2);
    act(killed, { type: 'intercept', slot: null });
    while (killed.pendingChoice) {
      act(killed, { type: 'answer', answer: { putOnTop: true, cardUid: killed.players[0].damage[0]?.uid } });
    }
    act(killed, { type: 'next-phase' }, 1);
    expect(canActivateExcard(killed, 0)).toBe(true);
    act(killed, { type: 'activate-excard' });
    expect(killed.players[0].leader.excarded).toBe(true);
  });

  it('declining the dream still ends the turn', () => {
    const s = aliceGame();
    s.players[0].soulPool = 4;
    act(s, { type: 'next-phase' });
    act(s, { type: 'next-phase' });
    expect(s.pendingChoice?.type).toBe('choose_slot');
    act(s, { type: 'cancel-choice' });
    expect(s.activePlayer).toBe(1);
    expect(s.players[0].soulPool).toBe(0);
  });

  it('Excard skill spends every Soul, destroys something weaker, and works once a turn', () => {
    const s = aliceGame();
    const p = s.players[0];
    p.leader.excarded = true;
    expect(canUseLeaderSkill(s, 0)).toBe(false); // no Soul yet
    p.soulPool = 7;
    s.players[1].board.front0 = mk('krov-sergeant', 1); // power 4 + 1
    s.players[1].board.back0 = mk('krov-barracks', 1);
    s.players[1].board.front1 = mk('krov-savior-bearer', 1); // power 8: too strong
    act(s, { type: 'leader-skill' });
    act(s, { type: 'answer', answer: { slot: 'front1' } });
    expect(p.soulPool).toBe(0);
    expect(getEffectivePower(s, 0, 'front1')).toBe(7);
    const ch = s.pendingChoice;
    expect(ch?.type === 'choose_unit' && ch.targets.map((t) => t.slot)).toEqual(['front0', 'back0']);
    // An online client may not pick a target that was not offered
    applyAction(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'front1' } }, 0);
    expect(s.players[1].board.front1).not.toBeNull();
    act(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'back0' } });
    expect(s.players[1].board.back0).toBeNull();
    p.soulPool = 5;
    expect(canUseLeaderSkill(s, 0)).toBe(false);
  });

  it('Queen of Hearts trades one of our units for an enemy unit, and Rag Doll then draws', () => {
    const s = aliceGame();
    const p = s.players[0];
    const queen = mk('alice-queen-hearts');
    p.hand.push(queen);
    p.soulPool = 5;
    p.board.back0 = mk('alice-rag-doll');
    s.players[1].board.front0 = mk('krov-savior-bearer', 1);
    act(s, { type: 'play-hand', uid: queen.uid });
    act(s, { type: 'answer', answer: { slot: 'front0' } });
    act(s, { type: 'answer', answer: { targetOwner: 0, targetSlot: 'back0' } });
    act(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'front0' } });
    expect(s.players[1].board.front0).toBeNull();
    expect(p.hand).toHaveLength(1);
  });

  it('Eternal Slumber checks the Soul left after paying', () => {
    const s = aliceGame();
    const p = s.players[0];
    const nap = mk('alice-eternal-slumber');
    p.hand.push(nap);
    p.soulPool = 7;
    s.players[1].board.front0 = mk('krov-trumpeter', 1); // hp 3
    s.players[1].board.front1 = mk('krov-sergeant', 1); // hp 5
    act(s, { type: 'play-hand', uid: nap.uid });
    const ch = s.pendingChoice;
    expect(ch?.type === 'choose_unit' && ch.targets.map((t) => t.slot)).toEqual(['front0']);
    act(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'front0' } });
    expect(p.soulPool).toBe(4);
  });

  it('[เฉพาะ Alice] cards do nothing under another Leader', () => {
    const s = createGame(VERA_DECK, KROV_DECK, 5);
    const p = s.players[0];
    const [rabbit, tea, soldier] = [mk('alice-clock-rabbit'), mk('alice-afternoon-tea'), mk('alice-card-soldier')];
    p.hand = [rabbit, tea, soldier];
    p.soulPool = 3;
    p.board.back0 = mk('alice-hatter');
    act(s, { type: 'play-hand', uid: rabbit.uid });
    act(s, { type: 'answer', answer: { slot: 'front0' } });
    expect(p.board.front0).not.toBeNull();
    expect(p.soulPool).toBe(3); // no Soul from the rabbit
    applyAction(s, { type: 'play-hand', uid: tea.uid }, 0);
    expect(p.hand.some((c) => c.uid === tea.uid)).toBe(true); // refused, still in hand
    expect(p.soulPool).toBe(3);
    act(s, { type: 'discard', uid: tea.uid });
    expect(p.soulPool).toBe(4); // printed value only
  });
});
