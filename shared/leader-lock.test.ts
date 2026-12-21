import { describe, expect, it } from 'vitest';
import { ALICE_DECK, CARD_DEFS, getCardDef, ILLUSIA_DECK, KROV_DECK, MERMUDA_DECK, SILAS_DECK, VERA_DECK } from './cards';
import { canPlayCardNow, createGame, getEffectiveCost } from './engine';
import { CardInstance, PlayerId } from './types';

const mk = (defId: string, owner: PlayerId = 0): CardInstance => ({
  uid: `lock-${defId}`,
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

describe('Cards locked to one Leader', () => {
  it('every locked card says so on the card', () => {
    for (const d of Object.values(CARD_DEFS)) {
      if (d.leaderKeyword) expect(d.text.startsWith(`[เฉพาะ ${d.leaderKeyword}]`), d.id).toBe(true);
    }
  });

  it('each starter deck only holds locked cards of its own Leader', () => {
    for (const deck of [ILLUSIA_DECK, KROV_DECK, VERA_DECK, ALICE_DECK, SILAS_DECK, MERMUDA_DECK]) {
      const leader = getCardDef(deck.leaderId);
      for (const e of deck.entries) {
        const word = getCardDef(e.defId).leaderKeyword;
        if (word) expect(`${leader.name} ${leader.exName}`, `${deck.name}: ${e.defId}`).toContain(word);
      }
    }
  });

  it('a locked spell cannot be cast under another Leader', () => {
    const s = createGame(VERA_DECK, KROV_DECK, 3);
    s.players[0].soulPool = 10;
    expect(canPlayCardNow(s, 0, mk('ill-bolt'))).toBe(false);
    const own = createGame(ILLUSIA_DECK, KROV_DECK, 3);
    own.players[0].soulPool = 10;
    expect(canPlayCardNow(own, 0, mk('ill-bolt'))).toBe(true);
  });

  it("Mirage Knight's discount only works for Illusia", () => {
    const other = createGame(VERA_DECK, KROV_DECK, 3);
    other.players[0].spellsCastThisTurn = 3;
    expect(getEffectiveCost(other, 0, mk('ill-mirage-knight'))).toBe(4);
    const own = createGame(ILLUSIA_DECK, KROV_DECK, 3);
    own.players[0].spellsCastThisTurn = 3;
    expect(getEffectiveCost(own, 0, mk('ill-mirage-knight'))).toBe(2);
  });
});
