import { describe, expect, it } from 'vitest';
import { applyAction } from '../shared/actions';
import { chooseBotAction } from '../shared/bot';
import { ALICE_DECK, CARD_DEFS, ILLUSIA_DECK, KROV_DECK, MERMUDA_DECK, SILAS_DECK, VERA_DECK } from '../shared/cards';
import { createGame } from '../shared/engine';
import type { PlayerId } from '../shared/types';
import { renderLogLine, sideOfLine } from './battle-log';

const plain = (html: string) =>
  html.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

describe('battle log with cards', () => {
  it('marks every card named in real matches and keeps the words', () => {
    const names = new Set(Object.values(CARD_DEFS).map((d) => d.name));
    for (const [i, pair] of ([[ILLUSIA_DECK, KROV_DECK], [VERA_DECK, ALICE_DECK], [SILAS_DECK, MERMUDA_DECK]] as const).entries()) {
      const s = createGame(pair[0], pair[1], 40 + i, { mulligan: true });
      const lines = new Set<string>();
      for (let n = 0; s.winner === null && n < 4000; n++) {
        const moved = ([0, 1] as PlayerId[]).some((who) => {
          const act = chooseBotAction(s, who, 'hard');
          return act !== null && applyAction(s, act, who).ok;
        });
        if (!moved) applyAction(s, { type: 'next-phase' }, s.activePlayer);
        s.log.forEach((l) => lines.add(l));
      }
      expect(lines.size).toBeGreaterThan(30);
      for (const l of lines) {
        const html = renderLogLine(l, s, 0);
        for (const [, quoted] of l.matchAll(/"([^"]+)"/g)) {
          if (names.has(quoted)) expect(html).toContain('data-hover-def');
        }
        if (!html.includes('log-divider')) expect(l.replace(/\s/g, '')).toContain(plain(html).replace(/\s/g, '').slice(0, 12));
      }
    }
  });

  it('never lets a player name become markup, and knows whose line it is', () => {
    const s = createGame(ILLUSIA_DECK, KROV_DECK, 1, { mulligan: true });
    s.players[0].name = '<img src=x>';
    s.players[1].name = 'บอท';
    const line = '[T3] บอท โจมตี <img src=x>';
    expect(renderLogLine(line, s, 0)).not.toContain('<img src=x>');
    expect(sideOfLine(line, s)).toBe(1);
    s.players[1].name = s.players[0].name;
    expect(sideOfLine(line, s)).toBeNull();
  });
});
