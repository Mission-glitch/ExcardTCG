import { describe, expect, it } from 'vitest';
import { getCardDef } from '../shared/cards';
import {
  abilityWorksWithLeader,
  addCardToDeck,
  ALL_LEADERS,
  analyzeDeck,
  BUILTIN_DECKS,
  fillDeck,
  getDeckCardCount,
  SavedDeck,
  validateDeck,
} from './decks';

const empty = (leaderId: string): SavedDeck => ({ id: 't', name: 't', leaderId, entries: [] });

describe('Deck builder rules', () => {
  it('starter decks are legal and get no warnings', () => {
    expect(BUILTIN_DECKS.map((d) => d.leaderId).sort()).toEqual(ALL_LEADERS.map((l) => l.id).sort());
    for (const d of BUILTIN_DECKS) {
      expect(validateDeck(d).errors, d.name).toEqual([]);
      expect(analyzeDeck(d).tips, d.name).toEqual([]);
    }
  });

  it('"เติมให้ครบ" turns any start into a legal deck and keeps the chosen cards', () => {
    for (const leader of ALL_LEADERS) {
      const blank = empty(leader.id);
      expect(fillDeck(blank)).toBe(60);
      expect(validateDeck(blank).errors, leader.name).toEqual([]);

      // Cards the starter deck does not use, or uses fewer of
      const mine = empty(leader.id);
      for (let i = 0; i < 9; i++) addCardToDeck(mine, 'trig-haunted');
      const other = BUILTIN_DECKS.find((d) => d.leaderId === leader.id)!.entries.find(
        (e) => getCardDef(e.defId).kind !== 'trigger'
      )!;
      while (addCardToDeck(mine, other.defId).ok);
      const before = mine.entries.map((e) => ({ ...e }));
      fillDeck(mine);
      expect(validateDeck(mine).errors, leader.name).toEqual([]);
      for (const e of before) expect(getDeckCardCount(mine, e.defId)).toBeGreaterThanOrEqual(e.count);
      for (const e of mine.entries) expect(abilityWorksWithLeader(getCardDef(e.defId), leader.id)).toBe(true);

      expect(fillDeck(mine)).toBe(0);
    }
  });

  it('warns about Leader-only cards and lopsided decks', () => {
    const vera = empty('leader-vera');
    expect(addCardToDeck(vera, 'alice-rag-doll').ok).toBe(true);
    expect(abilityWorksWithLeader(getCardDef('alice-rag-doll'), 'leader-vera')).toBe(false);
    expect(analyzeDeck(vera).tips.join()).toContain(getCardDef('alice-rag-doll').name);
    expect(abilityWorksWithLeader(getCardDef('alice-rag-doll'), 'leader-alice')).toBe(true);

    const spells = structuredClone(BUILTIN_DECKS[0]);
    spells.entries = spells.entries.filter((e) => getCardDef(e.defId).kind !== 'unit');
    spells.entries.forEach((e) => (e.count *= 3));
    expect(analyzeDeck(spells).tips.join()).toContain('ยูนิตน้อยไป');
  });
});
