import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { BotDifficulty, chooseBotAction } from './bot';
import { ILLUSIA_DECK, KROV_DECK, VERA_DECK } from './cards';
import { createGame } from './engine';

function runBotMatch(
  deck0: typeof ILLUSIA_DECK,
  deck1: typeof KROV_DECK,
  diff0: BotDifficulty,
  diff1: BotDifficulty,
  seed: number
) {
  const state = createGame(deck0, deck1, seed, { mulligan: true });
  let steps = 0;
  const maxSteps = 1200;

  while (state.winner === null && steps < maxSteps) {
    const a0 = chooseBotAction(state, 0, diff0);
    if (a0) {
      const res = applyAction(state, a0, 0, { trusted: true });
      expect(res.ok).toBe(true);
      steps += 1;
      continue;
    }
    const a1 = chooseBotAction(state, 1, diff1);
    if (a1) {
      const res = applyAction(state, a1, 1, { trusted: true });
      expect(res.ok).toBe(true);
      steps += 1;
      continue;
    }
    break;
  }
  return { state, steps };
}

describe('AI Bot', () => {
  it('plays complete Normal vs Hard bot matches across Illusia, Krov Lans, and Vera without soft-locks', () => {
    const m1 = runBotMatch(ILLUSIA_DECK, KROV_DECK, 'normal', 'hard', 1001);
    expect(m1.state.winner).not.toBeNull();

    const m2 = runBotMatch(VERA_DECK, ILLUSIA_DECK, 'hard', 'normal', 2002);
    expect(m2.state.winner).not.toBeNull();

    const m3 = runBotMatch(KROV_DECK, VERA_DECK, 'hard', 'hard', 3003);
    expect(m3.state.winner).not.toBeNull();
  });
});
