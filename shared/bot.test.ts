import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { BotDifficulty, chooseBotAction } from './bot';
import { ILLUSIA_DECK, KROV_DECK, VERA_DECK } from './cards';
import { createGame } from './engine';
import { createTutorialGame, getTutorialStep } from './tutorial';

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

describe('AI Bot & Fixed-RNG Tutorial Mode', () => {
  it('Tutorial Mode has deterministic fixed-RNG hand and deck order every time', () => {
    const t1 = createTutorialGame();
    const t2 = createTutorialGame();
    expect(t1.players[0].hand.map((c) => c.defId)).toEqual([
      'krov-spearman',
      'krov-archer',
      'krov-cavalry',
      'trig-haunted',
      'krov-raise-shield',
    ]);
    expect(t1.players[0].hand.map((c) => c.defId)).toEqual(t2.players[0].hand.map((c) => c.defId));
    expect(t1.players[0].deck.slice(0, 3).map((c) => c.defId)).toEqual([
      'trig-revealed',
      'krov-recruit',
      'krov-trumpeter',
    ]);
    expect(t1.players[0].damage.length).toBe(1);

    const step1 = getTutorialStep(t1);
    expect(step1.step).toBe(1);
    expect(step1.total).toBe(10);
  });

  it('plays complete Normal vs Hard bot matches across Illusia, Krov Lans, and Vera without soft-locks', () => {
    const m1 = runBotMatch(ILLUSIA_DECK, KROV_DECK, 'normal', 'hard', 1001);
    expect(m1.state.winner).not.toBeNull();

    const m2 = runBotMatch(VERA_DECK, ILLUSIA_DECK, 'hard', 'normal', 2002);
    expect(m2.state.winner).not.toBeNull();

    const m3 = runBotMatch(KROV_DECK, VERA_DECK, 'hard', 'hard', 3003);
    expect(m3.state.winner).not.toBeNull();
  });
});
