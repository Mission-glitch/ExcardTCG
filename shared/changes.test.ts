import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { getCardDef, ILLUSIA_DECK, KROV_DECK, VERA_DECK } from './cards';
import { canActivateExcard, canPlayCardNow, createGame, getEffectivePower } from './engine';
import { CardInstance, GameState, PlayerId, SlotKey } from './types';

let uid = 0;
const mk = (defId: string, owner: PlayerId = 0): CardInstance => ({
  uid: `c${uid++}`, defId, owner, rested: false, damageTaken: 0, faceDown: false, tempPowerMod: 0, tempHpMod: 0,
  nextTurnPowerMod: 0, tempBpMod: 0, cantInterceptThisTurn: false, interceptsUsedThisTurn: 0,
});
const act = (s: GameState, a: Parameters<typeof applyAction>[1], who: PlayerId = 0) =>
  expect(applyAction(s, a, who)).toEqual({ ok: true });
const plain = (n: number, owner: PlayerId) => Array.from({ length: n }, () => mk('krov-spearman', owner));

function game(deck0 = ILLUSIA_DECK, excarded = false): GameState {
  const s = createGame(deck0, KROV_DECK, 5);
  s.players.forEach((p) => { p.hand = []; p.deck = plain(30, p.id); });
  s.players[0].leader.excarded = excarded;
  return s;
}
function play(s: GameState, defId: string, slot?: SlotKey): void {
  const c = mk(defId);
  s.players[0].hand.push(c);
  s.players[0].soulPool = 10;
  act(s, { type: 'play-hand', uid: c.uid });
  if (slot) act(s, { type: 'answer', answer: { slot } });
}
/** Player 0 hits player 1's Leader once, and `top` is what the damage check opens. */
function hit(s: GameState, top: string): void {
  s.players[0].board.front0 = mk('krov-spearman');
  s.players[1].deck.unshift(mk(top, 1));
  act(s, { type: 'next-phase' });
  act(s, { type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: false });
  act(s, { type: 'intercept', slot: null }, 1);
}

describe('Recovery Phenomenon', () => {
  it('heals as the 10th damage and the game goes on', () => {
    const s = game();
    s.players[1].damage = plain(9, 1);
    hit(s, 'trig-heal');
    expect(s.winner).toBeNull();
    expect(s.pendingChoice?.type).toBe('choose_heal_damage');
    act(s, { type: 'answer', answer: { cardUid: s.players[1].damage[0].uid } }, 1);
    expect(s.players[1].damage.length).toBe(9);
    expect(s.winner).toBeNull();
    expect(s.combat).toBeNull();
  });
  it('a second check after the heal can still kill', () => {
    const s = game();
    s.players[1].damage = plain(9, 1);
    s.players[0].board.front1 = mk('ill-queen-lies');
    s.players[1].deck.unshift(mk('trig-heal', 1));
    act(s, { type: 'next-phase' });
    act(s, { type: 'attack', attackerSlot: 'front1', targetSlot: 'leader', useSync: false });
    act(s, { type: 'intercept', slot: null }, 1);
    act(s, { type: 'answer', answer: { cardUid: s.players[1].damage[0].uid } }, 1);
    expect(s.winner).toBe(0);
  });
  it('any other 10th card still loses', () => {
    const s = game();
    s.players[1].damage = plain(9, 1);
    hit(s, 'trig-revealed');
    expect(s.winner).toBe(0);
  });
});

describe('Desire Phenomenon', () => {
  it('draws one more at the next Beginning phase, once', () => {
    const s = game();
    hit(s, 'trig-revealed');
    expect(s.pendingChoice).toBeNull();
    expect(s.players[1].desireDraws).toBe(1);
    act(s, { type: 'next-phase' });
    expect(s.activePlayer).toBe(1);
    expect(s.players[1].hand.length).toBe(2);
    act(s, { type: 'next-phase' }, 1);
    act(s, { type: 'next-phase' }, 1);
    act(s, { type: 'next-phase' });
    act(s, { type: 'next-phase' });
    expect(s.players[1].hand.length).toBe(3);
  });
});

describe('Vera self damage', () => {
  it.each(['trig-heal', 'trig-revealed', 'trig-liar', 'trig-vengeance'])('does not set off %s', (top) => {
    const s = game(VERA_DECK);
    s.players[0].deck.unshift(mk(top));
    play(s, 'vera-price-of-power');
    expect(s.pendingChoice).toBeNull();
    expect(s.players[0].damage.length).toBe(1);
    expect(s.players[0].hand.length).toBe(2);
    expect(s.players[0].desireDraws ?? 0).toBe(0);
  });
  it('Recovery does not save Vera from her own 10th damage', () => {
    const s = game(VERA_DECK);
    s.players[0].damage = plain(9, 0);
    s.players[0].deck.unshift(mk('trig-heal'));
    play(s, 'vera-price-of-power');
    expect(s.winner).toBe(1);
  });
});

describe('Illusia-only cards', () => {
  it('starter deck is legal', () => {
    const sum = (kind: boolean) => ILLUSIA_DECK.entries.filter((e) => (getCardDef(e.defId).kind === 'trigger') === kind).reduce((a, e) => a + e.count, 0);
    expect([sum(false), sum(true)]).toEqual([45, 15]);
  });
  it('กลซ้อนกล counts as two spells, so two cards unlock Excard', () => {
    const s = game();
    play(s, 'ill-double-act');
    expect(s.players[0].spellsCastThisTurn).toBe(2);
    expect(canActivateExcard(s, 0)).toBe(false);
    play(s, 'ill-tome-secret');
    expect(canActivateExcard(s, 0)).toBe(true);
  });
  it('ผู้ช่วยหลังม่าน makes one spark, or two after a spell', () => {
    const s = game();
    play(s, 'ill-assistant', 'front0');
    expect(s.players[0].hand.length).toBe(1);
    s.players[0].spellsCastThisTurn = 1;
    play(s, 'ill-assistant', 'front1');
    expect(s.players[0].hand.length).toBe(3);
  });
  it('มหามายากล hits every enemy, harder in Excard, and never targets the dead', () => {
    const s = game(ILLUSIA_DECK, true);
    s.players[1].board.front0 = mk('krov-spearman', 1);
    s.players[1].board.front1 = mk('ill-queen-lies', 1);
    play(s, 'ill-grand-illusion');
    expect(s.players[1].board.front0).toBeNull();
    expect(s.players[1].board.front1!.damageTaken).toBe(5);
    expect(s.pendingChoice).toMatchObject({ effectKey: 'illusia_ex_hallucination', targets: [{ owner: 1, slot: 'front1' }] });
    act(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'front1' } });
    expect(getEffectivePower(s, 1, 'front1')).toBe(6);
  });
  it('จอมมายาไร้หน้า only reaches units within twice the spells cast', () => {
    const s = game();
    s.players[1].board.front0 = mk('krov-spearman', 1);
    play(s, 'ill-faceless', 'front0');
    expect(s.pendingChoice).toBeNull();
    s.players[0].spellsCastThisTurn = 2;
    play(s, 'ill-faceless', 'front1');
    act(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'front0' } });
    expect(s.players[1].board.front0).toBeNull();
  });
  it('does nothing for another Leader', () => {
    const s = game(KROV_DECK);
    s.players[0].soulPool = 10;
    expect(canPlayCardNow(s, 0, mk('ill-grand-illusion'))).toBe(false);
    play(s, 'ill-assistant', 'front0');
    expect(s.players[0].hand.length).toBe(0);
  });
});
