import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/engine';
import type { CardInstance, GameState } from '../shared/types';
import { findStatChanges, getBaseStats, hpTone, powerTone } from './stat-changes';

const unit = (over: Partial<CardInstance> = {}): CardInstance => ({
  uid: 'u1',
  defId: 'vera-walking-bones',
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
  basePower: 2,
  baseHp: 5,
  ...over,
});

/** Player 0 plays Illusia, who has no aura, so only the card itself changes the numbers. */
function table(inst: CardInstance | null): GameState {
  const s = createGame();
  s.players[0].board.front0 = inst;
  return s;
}

describe('stat changes shown on the table', () => {
  it('reports a raise of power and health', () => {
    const found = findStatChanges(table(unit()), table(unit({ tempPowerMod: 3, tempHpMod: 2 })));
    expect(found).toEqual([
      { pid: 0, slot: 'front0', stat: 'power', from: 2, to: 5, healed: false },
      { pid: 0, slot: 'front0', stat: 'hp', from: 5, to: 7, healed: false },
    ]);
  });

  it('tells healing apart from extra health', () => {
    const [change] = findStatChanges(table(unit({ damageTaken: 3 })), table(unit()));
    expect(change).toMatchObject({ stat: 'hp', from: 2, to: 5, healed: true });
  });

  it('ignores cards that just arrived or were replaced', () => {
    expect(findStatChanges(table(null), table(unit({ tempPowerMod: 3 })))).toEqual([]);
    expect(findStatChanges(table(unit()), table(unit({ uid: 'u2', tempPowerMod: 3 })))).toEqual([]);
  });

  it('colours a number by comparing it with the card itself', () => {
    expect(powerTone(5, 2)).toBe('up');
    expect(powerTone(1, 2)).toBe('down');
    expect(powerTone(2, 2)).toBe('');
    expect(hpTone(7, 7, 5)).toBe('up');
    expect(hpTone(3, 5, 5)).toBe('down');
    expect(hpTone(5, 5, 5)).toBe('');
    // Raised to 7, then hurt down to the printed 5
    expect(hpTone(5, 7, 5)).toBe('down');
    expect(getBaseStats(unit({ isLiarUnit: true }))).toEqual({ power: 0, hp: 8 });
  });
});
