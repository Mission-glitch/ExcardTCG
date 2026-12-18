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
      'krov-recruit',
      'trig-revealed',
      'krov-trumpeter',
    ]);
    expect(t1.players[0].damage.length).toBe(1);

    const step1 = getTutorialStep(t1);
    expect(step1.step).toBe(1);
    expect(step1.total).toBe(10);
    expect(step1.focusSelector).toBe('[data-hand-def="krov-spearman"]');

    // Walk through Turn 1 Battle -> all units attacked -> must spotlight End Turn button ([data-action="next-phase"])!
    const spear = t1.players[0].hand.find((c) => c.defId === 'krov-spearman')!;
    applyAction(t1, { type: 'play-hand', uid: spear.uid }, 0, { trusted: true });
    expect(getTutorialStep(t1).focusSelector).toBe('[data-slot-id="0:front0"]');
    applyAction(t1, { type: 'answer', answer: { slot: 'front0' } }, 0, { trusted: true });

    const archer = t1.players[0].hand.find((c) => c.defId === 'krov-archer')!;
    applyAction(t1, { type: 'play-hand', uid: archer.uid }, 0, { trusted: true });
    expect(getTutorialStep(t1).focusSelector).toBe('[data-slot-id="0:back0"]');
    applyAction(t1, { type: 'answer', answer: { slot: 'back0' } }, 0, { trusted: true });

    const haunted = t1.players[0].hand.find((c) => c.defId === 'trig-haunted')!;
    expect(getTutorialStep(t1).focusSelector).toBe('[data-hand-def="trig-haunted"]');
    applyAction(t1, { type: 'discard', uid: haunted.uid }, 0, { trusted: true });
    applyAction(t1, { type: 'answer', answer: { drawInstead: false } }, 0, { trusted: true });

    const cav = t1.players[0].hand.find((c) => c.defId === 'krov-cavalry')!;
    expect(getTutorialStep(t1).focusSelector).toBe('[data-hand-def="krov-cavalry"]');
    applyAction(t1, { type: 'play-hand', uid: cav.uid }, 0, { trusted: true });
    applyAction(t1, { type: 'answer', answer: { slot: 'front1' } }, 0, { trusted: true });

    // Enter Battle
    expect(getTutorialStep(t1).focusSelector).toBe('[data-action="next-phase"]');
    applyAction(t1, { type: 'next-phase' }, 0, { trusted: true });

    // Before selecting attacker -> spotlight front0; after selecting -> spotlight enemy leader + banner
    expect(getTutorialStep(t1, false, false).focusSelector).toBe('[data-slot-id="0:front0"]');
    expect(getTutorialStep(t1, false, true).focusSelector).toBe('[data-slot-id="1:leader"], .action-banner');

    const drainChoices = () => {
      while (t1.pendingChoice !== null) {
        const actor = t1.pendingChoice.actor;
        const a = chooseBotAction(t1, actor, 'normal')!;
        applyAction(t1, a, actor, { trusted: true });
      }
    };

    // Attack with both front units -> then MUST spotlight End Turn ([data-action="next-phase"])!
    applyAction(t1, { type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: true }, 0, { trusted: true });
    applyAction(t1, { type: 'intercept', slot: null }, 1, { trusted: true });
    drainChoices();
    applyAction(t1, { type: 'attack', attackerSlot: 'front1', targetSlot: 'leader', useSync: false }, 0, { trusted: true });
    applyAction(t1, { type: 'intercept', slot: null }, 1, { trusted: true });
    drainChoices();
    expect(getTutorialStep(t1, false, false).focusSelector).toBe('[data-action="next-phase"]');

    // End Turn 1 -> Turn 2 (Tutor Bot's turn)
    applyAction(t1, { type: 'next-phase' }, 0, { trusted: true });
    expect(t1.activePlayer).toBe(1);
    expect(getTutorialStep(t1).focusSelector).toBe('.turn-status');

    // Run Tutor Bot until it reaches Turn 3 (P0 intercepts whenever attacked!)
    let safety = 0;
    let sawDefenseStep = false;
    while (t1.activePlayer === 1 && t1.winner === null && safety < 100) {
      safety += 1;
      if (t1.combat && t1.combat.targetOwner === 0 && t1.pendingChoice === null) {
        const defStep = getTutorialStep(t1);
        expect(defStep.step).toBe(6);
        expect(defStep.focusSelector).toBeTruthy();
        sawDefenseStep = true;
        // Follow the tutorial's exact defense guidance
        if (defStep.focusSelector?.startsWith('[data-slot-id="0:')) {
          const slot = defStep.focusSelector.slice('[data-slot-id="0:'.length, -2) as 'front0' | 'front1' | 'front2';
          applyAction(t1, { type: 'intercept', slot }, 0, { trusted: true });
        } else {
          applyAction(t1, { type: 'intercept', slot: null }, 0, { trusted: true });
        }
        continue;
      }
      if (t1.pendingChoice?.actor === 0) {
        const a0 = chooseBotAction(t1, 0, 'normal')!;
        applyAction(t1, a0, 0, { trusted: true });
        continue;
      }
      const a1 = chooseBotAction(t1, 1, 'normal');
      if (!a1) break;
      if (a1.type === 'attack') a1.targetSlot = 'leader'; // matches main.ts tutorial redirect
      applyAction(t1, a1, 1, { trusted: true });
    }
    expect(sawDefenseStep).toBe(true);
    expect(t1.activePlayer).toBe(0);
    expect(t1.turn).toBe(3);

    // Turn 3 Showdown: Step 7 MUST spotlight Leader Skill [เรียกพล] SB(1)!
    expect(getTutorialStep(t1).focusSelector).toBe('[data-action="leader-skill"]');
    applyAction(t1, { type: 'leader-skill' }, 0, { trusted: true });
    if (t1.pendingChoice?.type === 'choose_slot') {
      applyAction(t1, { type: 'answer', answer: { slot: t1.pendingChoice.allowedSlots[0] } }, 0, { trusted: true });
    }

    // Now either Excard is ALREADY ready (4 units!) or Step 8 spotlights a playable unit / discard
    let t3Safety = 0;
    while (!getTutorialStep(t1).completed && t3Safety < 10) {
      t3Safety += 1;
      const st = getTutorialStep(t1);
      if (st.step === 9) {
        expect(st.focusSelector).toContain('excard');
        applyAction(t1, { type: 'activate-excard' }, 0, { trusted: true });
        break;
      }
      const a0 = chooseBotAction(t1, 0, 'normal');
      if (!a0) break;
      applyAction(t1, a0, 0, { trusted: true });
    }

    // Step 10: Excard activated -> Tutorial is COMPLETED and NEVER repeats!
    expect(getTutorialStep(t1)).toMatchObject({ step: 10, completed: true });
    expect(getTutorialStep(t1, true).completed).toBe(true);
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
