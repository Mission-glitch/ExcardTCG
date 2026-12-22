import { describe, expect, it } from 'vitest';
import { applyAction, redactStateFor } from '../shared/actions';
import { chooseBotAction } from '../shared/bot';
import { ALICE_DECK, ILLUSIA_DECK, KROV_DECK, MERMUDA_DECK, SILAS_DECK, VERA_DECK } from '../shared/cards';
import { createGame } from '../shared/engine';
import type { PlayerId } from '../shared/types';
import { findSwing, newChronicle, observe, renderChronicle, summarize } from './chronicle';

const DECKS = [ILLUSIA_DECK, KROV_DECK, VERA_DECK, ALICE_DECK, SILAS_DECK, MERMUDA_DECK];

function playMatch(a: number, b: number, seed: number) {
  const s = createGame(DECKS[a], DECKS[b], seed, { mulligan: true });
  const c = newChronicle();
  const online = newChronicle();
  for (let n = 0; s.winner === null && n < 4000; n++) {
    const prev = structuredClone(s);
    const moved = ([0, 1] as PlayerId[]).some((who) => {
      const act = chooseBotAction(s, who, 'hard');
      return act !== null && applyAction(s, act, who).ok;
    });
    if (!moved) applyAction(s, { type: 'next-phase' }, s.activePlayer);
    observe(c, prev, s);
    observe(online, redactStateFor(prev, 1), redactStateFor(s, 1));
  }
  return { s, c, online };
}

describe('บันทึกชะตา', () => {
  it('tells every Leader pairing without losing count', () => {
    for (let a = 0; a < DECKS.length; a++) {
      for (let b = 0; b < DECKS.length; b++) {
        const { s, c, online } = playMatch(a, b, 900 + a * 10 + b);
        // An online player sees hidden cards as backs, and must still get the same story
        expect(online).toEqual(c);
        expect(s.winner).not.toBeNull();
        const last = c.points[c.points.length - 1];
        expect(last.damage).toEqual([s.players[0].damage.length, s.players[1].damage.length]);
        // Healing removes damage cards, so dealt can be more than what is left, never less
        expect(c.totals[1].dealt).toBeGreaterThanOrEqual(last.damage[0]);
        expect(c.totals[0].dealt).toBeGreaterThanOrEqual(last.damage[1]);
        for (const pid of [0, 1] as PlayerId[]) {
          const byCards = Object.values(c.deeds).filter((d) => d.owner === pid).reduce((n, d) => n + d.damage, 0);
          expect(byCards).toBeLessThanOrEqual(c.totals[pid].dealt);
        }
        const turns = c.points.map((p) => p.turn);
        expect(turns).toEqual([...new Set(turns)].sort((x, y) => x - y));

        const sum = summarize(c, s)!;
        expect(sum.moments.length).toBeLessThanOrEqual(6);
        expect(sum.moments[sum.moments.length - 1].kind).toBe('end');
        if (sum.mvp) expect(sum.mvp.owner).toBe(s.winner);
        const html = renderChronicle(c, s, { self: 0, labels: ['คุณ', 'บอท'], animate: true })!;
        expect(html).not.toMatch(/NaN|undefined|null/);
      }
    }
  }, 60000);

  it('finds the turn the winner took the lead for good', () => {
    const pts = [[1, 0], [4, 0], [4, 3], [4, 6], [5, 10]].map(([a, b], i) => ({ turn: i + 1, damage: [a, b] as [number, number] }));
    expect(findSwing(pts, 0)).toEqual({ turn: 4, worst: 4 });
    expect(findSwing(pts.map((p) => ({ turn: p.turn, damage: [0, p.damage[1]] as [number, number] })), 0)).toBeNull();
  });

  it('stays quiet when almost nothing was seen', () => {
    const { s } = playMatch(0, 1, 5);
    expect(summarize(newChronicle(), s)).toBeNull();
  });
});
