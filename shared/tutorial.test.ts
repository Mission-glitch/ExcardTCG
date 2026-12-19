import { describe, expect, it } from 'vitest';
import { applyAction, GameAction } from './actions';
import { chooseBotAction } from './bot';
import { acceptTutorialAction, createTutorialGame, TUTORIAL_CHAPTERS, TUTORIAL_STEPS } from './tutorial';
import { GameState } from './types';

/** Plays the script; `before` sees the state in front of every step. */
function walk(before: (s: GameState, i: number) => void = () => {}): GameState {
  const s = createTutorialGame();
  TUTORIAL_STEPS.forEach((step, i) => {
    before(s, i);
    if (step.by === 'read') {
      expect(s.pendingChoice, step.title).toBeNull();
      return;
    }
    let action = step.action!(s);
    if (step.by === 'player') {
      const accepted = acceptTutorialAction(s, i, action);
      expect(accepted, step.title).not.toBeNull();
      action = accepted!;
    }
    const snapshot = JSON.stringify(s);
    expect(applyAction(s, action, step.by === 'foe' ? 1 : 0), step.title).toEqual({ ok: true });
    expect(JSON.stringify(s), `"${step.title}" did nothing`).not.toBe(snapshot);
  });
  return s;
}

describe('Tutorial', () => {
  it('every step works in order and ends in Excard, with the game still going', () => {
    const s = walk();
    expect(s.winner).toBeNull();
    expect(s.pendingChoice).toBeNull();
    expect(s.combat).toBeNull();
    expect(s.players[0].leader.excarded).toBe(true);
    expect(s.players[1].damage.length).toBe(4);
    expect(new Set(TUTORIAL_STEPS.map((x) => x.chapter)).size).toBe(TUTORIAL_CHAPTERS.length);
  });

  it('teaches paying SB for the Leader skill, then pulling Soul from damage', () => {
    const seen: string[] = [];
    walk((s, i) => {
      const step = TUTORIAL_STEPS[i];
      if (step.by !== 'player') return;
      const a = step.action!(s);
      const me = s.players[0];
      if (a.type === 'leader-skill') {
        seen.push('skill');
        expect(me.damage.filter((c) => !c.faceDown).map((c) => c.defId)).toEqual(['krov-loyal-knight', 'trig-haunted']);
      }
      if (s.pendingChoice?.type === 'choose_sb_damage') seen.push('pay');
      if (a.type === 'play-hand' && seen.includes('soulbreak')) {
        expect(me.soulPool).toBe(6);
        expect(me.damage.every((c) => c.faceDown)).toBe(true);
      }
      if (a.type === 'soulbreak') {
        seen.push('soulbreak');
        expect(me.soulPool).toBe(0);
        expect(me.board.front2?.defId).toBe('token-silver-soldier');
      }
    });
    expect(seen).toEqual(['skill', 'pay', 'soulbreak']);
  });

  it('refuses anything the step did not ask for', () => {
    const others: GameAction[] = [
      { type: 'next-phase' },
      { type: 'leader-skill' },
      { type: 'activate-excard' },
      { type: 'cancel-choice' },
      { type: 'intercept', slot: null },
      { type: 'intercept', slot: 'front1' },
      { type: 'soulbreak', uid: 'x' },
      { type: 'answer', answer: { slot: 'back2' } },
      { type: 'answer', answer: {} },
    ];
    walk((s, i) => {
      const step = TUTORIAL_STEPS[i];
      const want = step.by === 'player' ? JSON.stringify(step.action!(s)) : '';
      for (const a of others) {
        if (JSON.stringify(a) !== want) expect(acceptTutorialAction(s, i, a)).toBeNull();
      }
    });
  });

  it('keeps Synchronize on track whatever Auto-Sync says', () => {
    walk((s, i) => {
      const want = TUTORIAL_STEPS[i].action?.(s);
      if (TUTORIAL_STEPS[i].by === 'player' && want?.type === 'attack') {
        expect(acceptTutorialAction(s, i, { ...want, useSync: !want.useSync })).toEqual(want);
      }
    });
  });

  it('can be played to the end afterwards', () => {
    const s = walk();
    for (let n = 0; s.winner === null && n < 3000; n++) {
      const a = chooseBotAction(s, 0, 'normal');
      const b = a ? null : chooseBotAction(s, 1, 'normal');
      if (!a && !b) break;
      applyAction(s, (a ?? b)!, a ? 0 : 1, { trusted: true });
    }
    expect(s.winner).not.toBeNull();
  });
});
