import { describe, expect, it } from 'vitest';
import { ILLUSIA_DECK, KROV_DECK } from '../shared/cards';
import { createGame } from '../shared/engine';
import { moodFromGame, NEUTRAL_THEME, tensionForDamage, themeForLeader } from './ambience';

describe('ambience', () => {
  it('stays calm before Falsion, then rises to full just before losing', () => {
    expect(tensionForDamage(4)).toBe(0);
    expect(tensionForDamage(5)).toBeCloseTo(0.4);
    expect(tensionForDamage(7)).toBeGreaterThan(tensionForDamage(6));
    expect(tensionForDamage(9)).toBe(1);
    expect(tensionForDamage(10)).toBe(1);
  });

  it('puts the viewing player at the bottom', () => {
    const state = createGame(ILLUSIA_DECK, KROV_DECK);
    expect(moodFromGame(state, 0).bottom.theme.style).toBe('illusion');
    expect(moodFromGame(state, 0).top.theme.style).toBe('battlefield');
    expect(moodFromGame(state, 1).bottom.theme.style).toBe('battlefield');
  });

  it('falls back to the neutral theme for a Leader without one', () => {
    expect(themeForLeader('leader-not-made-yet')).toBe(NEUTRAL_THEME);
  });
});
