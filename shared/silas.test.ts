import { describe, expect, it } from 'vitest';
import { applyAction, parseAction, redactStateFor } from './actions';
import { chooseBotAction } from './bot';
import { getCardDef, KROV_DECK, SILAS_DECK } from './cards';
import {
  canActivateExcard,
  canAttackWith,
  canPlayCardNow,
  createGame,
  getValidInterceptors,
  getValidSyncSlot,
  previewSoulGain,
} from './engine';
import { CardInstance, GameState, PlayerId, SlotKey } from './types';

let uid = 0;
const mk = (defId: string, owner: PlayerId = 0, extra: Partial<CardInstance> = {}): CardInstance => ({
  uid: `s${uid++}`,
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
  ...extra,
});
const act = (s: GameState, a: Parameters<typeof applyAction>[1], who: PlayerId = 0) =>
  expect(applyAction(s, a, who)).toEqual({ ok: true });

/** Enemy deck holds only plain soldiers, so damage checks never open a choice. */
function silasGame(board: Partial<Record<SlotKey, string>> = {}): GameState {
  const s = createGame(SILAS_DECK, KROV_DECK, 5);
  for (const p of s.players) p.hand = [];
  s.players[1].deck = Array.from({ length: 30 }, () => mk('krov-spearman', 1));
  for (const [slot, id] of Object.entries(board)) s.players[0].board[slot as SlotKey] = mk(id);
  return s;
}
const toBattle = (s: GameState) => act(s, { type: 'next-phase' });
/** Attacks the Leader and nobody intercepts. */
function strike(s: GameState, slot: SlotKey, useSync = false): void {
  act(s, { type: 'attack', attackerSlot: slot, targetSlot: 'leader', useSync });
  act(s, { type: 'intercept', slot: null }, 1);
}
function play(s: GameState, defId: string, slot?: SlotKey): void {
  const c = mk(defId);
  s.players[0].hand.push(c);
  s.players[0].soulPool = 10;
  act(s, { type: 'play-hand', uid: c.uid });
  if (slot) act(s, { type: 'answer', answer: { slot } });
}

describe('Leader Silas', () => {
  it('starter deck is legal', () => {
    expect(SILAS_DECK.entries.reduce((a, e) => a + e.count, 0)).toBe(60);
    const triggers = SILAS_DECK.entries.filter((e) => getCardDef(e.defId).kind === 'trigger');
    expect(triggers.reduce((a, e) => a + e.count, 0)).toBe(15);
    for (const e of SILAS_DECK.entries.filter((x) => !triggers.includes(x))) {
      expect(e.count).toBeLessThanOrEqual(3);
      expect(['Cascade', 'Entropy']).toContain(getCardDef(e.defId).factor);
    }
  });

  it('back row attacks alone, but a fresh unit waits a turn (Apprentice does not)', () => {
    const s = silasGame({ back0: 'silas-poisoner', front0: 'silas-poisoner' });
    play(s, 'silas-executioner', 'back1');
    play(s, 'silas-apprentice', 'back2');
    toBattle(s);
    expect(canAttackWith(s, 0, 'back0')).toBe(true);
    expect(canAttackWith(s, 0, 'back1')).toBe(false);
    expect(canAttackWith(s, 0, 'back2')).toBe(true);
    expect(getValidSyncSlot(s, 0, 'back0')).toBeNull();
    strike(s, 'front0', true); // the partner rests, so it cannot attack any more
    expect(canAttackWith(s, 0, 'back0')).toBe(false);
  });

  it('back row cannot attack under another Leader', () => {
    const s = silasGame({ back0: 'silas-apprentice' });
    s.players[0].leader.defId = 'leader-krov';
    toBattle(s);
    expect(canAttackWith(s, 0, 'back0')).toBe(false);
  });

  it('only the first back-row hit of a turn corrodes 2 cards to Exile', () => {
    const s = silasGame({ front0: 'silas-poisoner', back0: 'silas-poisoner', back1: 'silas-twin-blades' });
    toBattle(s);
    strike(s, 'front0');
    expect(s.players[1].exile).toHaveLength(0);
    strike(s, 'back0');
    expect(s.players[1].exile).toHaveLength(2);
    strike(s, 'back1');
    expect(s.players[1].exile).toHaveLength(2);
    expect(s.players[0].hand).toHaveLength(1); // Twin Blades drew
    expect(s.players[1].damage).toHaveLength(3);
  });

  it('Excard needs one front and one back attack in the same turn', () => {
    const board = {
      front0: 'silas-poisoner', front1: 'silas-poisoner', front2: 'silas-poisoner',
      back0: 'silas-poisoner', back1: 'silas-poisoner', back2: 'silas-poisoner',
    };
    // Front row only, even with Synchronize, is not enough
    const front = silasGame(board);
    toBattle(front);
    strike(front, 'front0', true);
    strike(front, 'front1');
    strike(front, 'front2');
    expect(canActivateExcard(front, 0)).toBe(false);
    strike(front, 'back1');
    expect(canActivateExcard(front, 0)).toBe(true);

    // Back row only is not enough either, and the count starts over each turn
    const back = silasGame(board);
    toBattle(back);
    strike(back, 'back0');
    strike(back, 'back1');
    expect(canActivateExcard(back, 0)).toBe(false);
    act(back, { type: 'next-phase' });
    expect(back.players[0].backAttackedThisTurn).toBe(false);
  });

  it('Ex picks an effect, at most 2 hits a turn', () => {
    const s = silasGame({
      front0: 'silas-poisoner', front1: 'silas-poisoner', front2: 'silas-poisoner',
      back0: 'silas-poisoner', back1: 'silas-poisoner', back2: 'silas-poisoner',
    });
    toBattle(s);
    strike(s, 'front0');
    strike(s, 'front1');
    // Already in Ex form, to see both picks of one turn
    s.players[0].leader.excarded = true;
    const deck = s.players[1].deck.length;

    strike(s, 'back0');
    expect(s.pendingChoice?.type).toBe('choose_option');
    expect(applyAction(s, { type: 'answer', answer: { option: 'seal' } }, 1).ok).toBe(false);
    act(s, { type: 'answer', answer: { option: 'nonsense' } });
    expect(s.pendingChoice?.type).toBe('choose_option');
    act(s, { type: 'answer', answer: { option: 'seal' } });
    expect(s.players[1].damage.filter((c) => c.faceDown)).toHaveLength(1);
    expect(s.players[1].damage).toHaveLength(3); // the damage check still happened

    strike(s, 'back1');
    act(s, { type: 'answer', answer: { option: 'poison' } });
    expect(s.combat).toBeNull();
    // +1 poison, -2 damage checks, and one more check if the poison itself came up
    const seen = s.players[1].damage.some((c) => c.defId === 'token-poison') ? 1 : 0;
    expect(s.players[1].deck).toHaveLength(deck + 1 - 2 - seen);

    strike(s, 'back2');
    expect(s.pendingChoice).toBeNull();
    expect(s.players[1].exile).toHaveLength(0);
  });

  it('poison: a draw is lost, a damage check continues, and it can never be played', () => {
    const s = silasGame({ front0: 'silas-poisoner' });
    s.players[1].deck.unshift(mk('token-poison', 1));
    toBattle(s);
    strike(s, 'front0');
    expect(s.players[1].damage.map((c) => c.defId)).toEqual(['token-poison', 'krov-spearman']);
    s.players[1].deck.unshift(mk('token-poison', 1));
    act(s, { type: 'next-phase' });
    expect(s.players[1].hand).toHaveLength(0);
    expect(s.players[1].exile.map((c) => c.defId)).toEqual(['token-poison']);
    const held = mk('token-poison', 1);
    s.players[1].hand.push(held);
    expect(canPlayCardNow(s, 1, held)).toBe(false);
  });

  it('Debt Collector shrinks only the first Soul gain of the next enemy turn', () => {
    const s = silasGame({ front0: 'silas-debt-collector' });
    toBattle(s);
    strike(s, 'front0');
    expect(previewSoulGain(s, 1, 4)).toBe(4); // not during our own turn
    act(s, { type: 'next-phase' });
    const [a, b] = [mk('krov-spearman', 1), mk('krov-spearman', 1)];
    s.players[1].hand = [a, b];
    act(s, { type: 'discard', uid: a.uid }, 1);
    expect(s.players[1].soulPool).toBe(3);
    act(s, { type: 'discard', uid: b.uid }, 1);
    expect(s.players[1].soulPool).toBe(7);
  });

  it('attack effects: Archer, Executioner, Pathfinder, Alley, Backdoor', () => {
    const s = silasGame({
      front1: 'silas-pathfinder', back0: 'silas-shadow-archer', back1: 'silas-executioner', back2: 'silas-dark-alley',
    });
    for (const f of ['front0', 'front1', 'front2'] as const) s.players[1].board[f] = mk('krov-loyal-knight', 1);
    play(s, 'silas-backdoor');
    act(s, { type: 'answer', answer: { targetOwner: 0, targetSlot: 'back1' } });
    toBattle(s);
    act(s, { type: 'attack', attackerSlot: 'back0', targetSlot: 'leader', useSync: false });
    expect(getValidInterceptors(s)).toEqual(['front1', 'front2']);
    act(s, { type: 'intercept', slot: 'front1' }, 1); // 4 + 1 alley = exactly 5 HP
    expect(s.players[1].board.front1).toBeNull();
    strike(s, 'front1');
    expect(s.players[0].board.back1!.tempPowerMod).toBe(2);
    act(s, { type: 'attack', attackerSlot: 'back1', targetSlot: 'leader', useSync: false });
    expect(getValidInterceptors(s)).toEqual([]);
    const before = s.players[1].damage.length;
    act(s, { type: 'intercept', slot: null }, 1);
    expect(s.players[1].damage).toHaveLength(before + 2);
  });

  it('Vanish cuts the attacker and lets the target dodge', () => {
    const s = silasGame({ front0: 'silas-nameless' });
    s.players[1].board.front0 = mk('krov-savior-bearer', 1);
    toBattle(s);
    act(s, { type: 'next-phase' });
    act(s, { type: 'next-phase' }, 1);
    act(s, { type: 'attack', attackerSlot: 'front0', targetSlot: 'front0', useSync: false }, 1);
    const c = mk('silas-vanish');
    s.players[0].hand.push(c);
    s.players[0].soulPool = 1;
    act(s, { type: 'play-hand', uid: c.uid });
    expect(s.combat!.tempAttackPowerMod).toBe(-2);
    act(s, { type: 'answer', answer: { targetOwner: 0, targetSlot: 'front0' } });
    act(s, { type: 'answer', answer: { slot: 'back2' } });
    act(s, { type: 'intercept', slot: null });
    expect(s.combat).toBeNull();
    expect(s.players[0].board.back2?.damageTaken).toBe(0);
  });

  it('Vanish cannot pull out the unit that is attacking, and may be skipped', () => {
    const s = silasGame({ front0: 'silas-poisoner', front1: 'silas-poisoner' });
    const c = mk('silas-vanish');
    s.players[0].hand.push(c);
    s.players[0].soulPool = 1;
    toBattle(s);
    act(s, { type: 'attack', attackerSlot: 'front0', targetSlot: 'leader', useSync: false });
    act(s, { type: 'play-hand', uid: c.uid });
    expect(s.pendingChoice).toMatchObject({ targets: [{ owner: 0, slot: 'front1' }] });
    act(s, { type: 'cancel-choice' });
    act(s, { type: 'intercept', slot: null }, 1);
    expect(s.players[1].damage).toHaveLength(1);
  });

  it('Raven may bury the enemy top card without telling its owner which one', () => {
    const s = silasGame();
    const top = s.players[1].deck[0].uid;
    play(s, 'silas-raven', 'front0');
    const enemyView = redactStateFor(s, 1).pendingChoice as { card: CardInstance; prompt: string };
    expect(enemyView.card.defId).toBe('hidden');
    expect(enemyView.prompt).not.toContain(getCardDef('krov-spearman').name);
    act(s, { type: 'answer', answer: { putOnTop: false } });
    expect(s.players[1].deck.at(-1)!.uid).toBe(top);
    expect(s.log[0]).not.toContain(getCardDef('krov-spearman').name);
  });

  it('Sealer, Acid, Contract and Nameless', () => {
    const s = silasGame();
    const opp = s.players[1];
    opp.damage = [mk('krov-aida', 1), mk('trig-haunted', 1)];
    play(s, 'silas-soul-sealer', 'front0');
    expect(opp.damage.map((c) => c.faceDown)).toEqual([false, true]); // Haunted is worth 6

    opp.board.front0 = mk('krov-loyal-knight', 1); // 5/5
    play(s, 'silas-contract');
    expect(s.pendingChoice).toBeNull();
    play(s, 'silas-acid');
    play(s, 'silas-acid');
    expect(opp.exile).toHaveLength(6);
    play(s, 'silas-contract');
    act(s, { type: 'answer', answer: { targetOwner: 1, targetSlot: 'front0' } });
    expect(opp.board.front0).toBeNull();

    opp.board.front0 = mk('krov-archer', 1);
    opp.board.back0 = mk('krov-savior-bearer', 1);
    play(s, 'silas-nameless', 'front1');
    expect(opp.exile).toHaveLength(9);
    expect(opp.board.back0).toBeNull();
    expect(opp.board.front0).not.toBeNull();
  });

  it('network answers accept a short option and reject anything else', () => {
    expect(parseAction({ type: 'answer', answer: { option: 'seal' } })).toEqual({ type: 'answer', answer: { option: 'seal' } });
    expect(parseAction({ type: 'answer', answer: { option: 5 } })).toBeNull();
  });

  it('the bot finishes Silas games, attacks from the back row and reaches Excard', () => {
    let back = 0;
    let ex = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = createGame(SILAS_DECK, KROV_DECK, seed, { mulligan: true });
      for (let n = 0; s.winner === null && n < 4000; n++) {
        const a = chooseBotAction(s, 0, 'hard');
        const b = a ? null : chooseBotAction(s, 1, 'hard');
        expect(a ?? b).not.toBeNull();
        if (a?.type === 'attack' && a.attackerSlot.startsWith('back')) back++;
        if (a?.type === 'activate-excard') ex++;
        applyAction(s, (a ?? b)!, a ? 0 : 1, { trusted: true });
      }
      expect(s.winner).not.toBeNull();
    }
    expect(back).toBeGreaterThan(20);
    expect(ex).toBeGreaterThan(5);
  });
});
