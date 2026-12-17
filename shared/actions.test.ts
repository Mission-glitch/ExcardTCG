import { describe, expect, it } from 'vitest';
import { applyAction, HIDDEN_DEF_ID, parseAction, redactStateFor } from './actions';
import { ILLUSIA_DECK, KROV_DECK } from './cards';
import { canDiscardForSoulNow, createGame, mulligan } from './engine';

describe('Mulligan phase', () => {
  it('starts in Mulligan and blocks normal actions until both players finish', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 7, { mulligan: true });
    expect(s.phase).toBe('Mulligan');
    expect(canDiscardForSoulNow(s, 0)).toBe(false);

    const r = applyAction(s, { type: 'next-phase' }, 0);
    expect(r.ok).toBe(false);
    expect(s.phase).toBe('Mulligan');
  });

  it('returns chosen cards, keeps hand size 5 and deck size 55, once per player', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 7, { mulligan: true });
    const p0 = s.players[0];
    const keep = p0.hand.slice(2).map((c) => c.uid);
    const back = p0.hand.slice(0, 2).map((c) => c.uid);

    mulligan(s, 0, back, () => 0.5);
    expect(p0.hand.length).toBe(5);
    expect(p0.deck.length).toBe(55);
    for (const uid of keep) expect(p0.hand.some((c) => c.uid === uid)).toBe(true);
    expect(s.mulliganDone).toEqual([true, false]);

    // Second mulligan is ignored
    const handBefore = p0.hand.map((c) => c.uid).join();
    mulligan(s, 0, p0.hand.map((c) => c.uid));
    expect(p0.hand.map((c) => c.uid).join()).toBe(handBefore);
    expect(s.phase).toBe('Mulligan');

    // Player 2 keeps -> game starts
    mulligan(s, 1, []);
    expect(s.phase).toBe('Showdown');
    expect(s.activePlayer).toBe(0);
  });

  it('ignores uids that are not in the hand', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 3, { mulligan: true });
    const deckTop = s.players[0].deck[0].uid;
    mulligan(s, 0, [deckTop, 'fake']);
    expect(s.players[0].hand.length).toBe(5);
    expect(s.players[0].deck.length).toBe(55);
  });
});

describe('Online action permissions', () => {
  it('rejects actions from the player whose turn it is not', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 11);
    const r = applyAction(s, { type: 'next-phase' }, 1);
    expect(r.ok).toBe(false);
    expect(s.phase).toBe('Showdown');

    const ok = applyAction(s, { type: 'next-phase' }, 0);
    expect(ok.ok).toBe(true);
    expect(s.phase).toBe('Battle');
  });

  it('practice (trusted) mode lets one person drive both sides', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 11, { mulligan: true });
    expect(applyAction(s, { type: 'mulligan', returnUids: [] }, 0, { trusted: true }).ok).toBe(true);
    expect(applyAction(s, { type: 'mulligan', returnUids: [] }, 1, { trusted: true }).ok).toBe(true);
    expect(s.phase).toBe('Showdown');
  });

  it('parses only well-formed actions', () => {
    expect(parseAction({ type: 'next-phase' })).toEqual({ type: 'next-phase' });
    expect(parseAction({ type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: true })).not.toBeNull();
    expect(parseAction({ type: 'attack', attackerSlot: 'x', targetSlot: 'leader', useSync: true })).toBeNull();
    expect(parseAction({ type: 'hack', damage: 99 })).toBeNull();
    expect(parseAction({ type: 'mulligan', returnUids: [1, 2] })).toBeNull();
    expect(parseAction(null)).toBeNull();
  });
});

describe('Hidden information', () => {
  it('hides the opponent hand and both decks but not your own hand', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 5);
    const view0 = redactStateFor(s, 0);
    expect(view0.players[0].hand.every((c) => c.defId !== HIDDEN_DEF_ID)).toBe(true);
    expect(view0.players[1].hand.every((c) => c.defId === HIDDEN_DEF_ID)).toBe(true);
    expect(view0.players[0].deck.every((c) => c.defId === HIDDEN_DEF_ID)).toBe(true);
    expect(view0.players[1].deck.length).toBe(55);
    // original untouched
    expect(s.players[1].hand.every((c) => c.defId !== HIDDEN_DEF_ID)).toBe(true);
  });
});
