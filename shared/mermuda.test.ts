import { describe, expect, it } from 'vitest';
import { applyAction, redactStateFor } from './actions';
import { getCardDef, KROV_DECK, MERMUDA_DECK } from './cards';
import { canActivateExcard, canUseLeaderSkill, createGame, leaderSkillBlock, getEffectiveMaxHp, getEffectivePower } from './engine';
import { CardInstance, GameState, PlayerId, SlotKey } from './types';

let uid = 0;
const mk = (defId: string, owner: PlayerId = 0, extra: Partial<CardInstance> = {}): CardInstance => ({
  uid: `m${uid++}`,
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

/** Both decks hold only plain cards, so nothing opens a surprise choice. */
function mermudaGame(): GameState {
  const s = createGame(MERMUDA_DECK, KROV_DECK, 7);
  for (const p of s.players) p.hand = [];
  s.players[0].deck = Array.from({ length: 30 }, () => mk('mer-acolyte'));
  s.players[1].deck = Array.from({ length: 30 }, () => mk('krov-spearman', 1));
  return s;
}
/** Casts a card from hand, paying with fresh Soul; picks `slot` if a slot is asked. */
function cast(s: GameState, defId: string, slot?: SlotKey): void {
  const c = mk(defId);
  s.players[0].hand.push(c);
  s.players[0].soulPool += 10;
  act(s, { type: 'play-hand', uid: c.uid });
  if (slot && s.pendingChoice) act(s, { type: 'answer', answer: { slot } });
}
const tokensInHand = (s: GameState) => s.players[0].hand.filter((c) => c.defId.startsWith('token-mer-')).map((c) => c.defId);
function castToken(s: GameState, defId: string, slot?: SlotKey): void {
  const t = s.players[0].hand.find((c) => c.defId === defId)!;
  act(s, { type: 'play-hand', uid: t.uid });
  if (slot && s.pendingChoice) act(s, { type: 'answer', answer: { slot } });
}

describe('Leader Mermuda', () => {
  it('[เรียกคัมภีร์] is offered online, where her own deck arrives hidden', () => {
    const s = mermudaGame();
    s.phase = 'Showdown';
    s.activePlayer = 0;
    s.players[0].deck.push(mk('mer-verdict'));
    s.players[0].damage = [mk('mer-acolyte')];
    const view = redactStateFor(s, 0);
    expect(canUseLeaderSkill(view, 0)).toBe(true);
    act(s, { type: 'leader-skill' });
    expect(s.players[0].hand.map((c) => c.defId)).toEqual(['mer-verdict']);
    expect(leaderSkillBlock(s, 0)).toBe('ใช้ไปแล้วในเทิร์นนี้');
  });

  it('says why the skill is blocked after Silas seals the damage zone', () => {
    const s = mermudaGame();
    s.phase = 'Showdown';
    s.activePlayer = 0;
    s.players[0].damage = [mk('mer-acolyte', 0, { faceDown: true })];
    expect(leaderSkillBlock(s, 0)).toBe('การ์ดดาเมจคว่ำหมดแล้ว');
  });

  it('starter deck is legal', () => {
    expect(MERMUDA_DECK.entries.reduce((a, e) => a + e.count, 0)).toBe(60);
    const triggers = MERMUDA_DECK.entries.filter((e) => getCardDef(e.defId).kind === 'trigger');
    expect(triggers.reduce((a, e) => a + e.count, 0)).toBe(15);
    for (const e of MERMUDA_DECK.entries.filter((x) => !triggers.includes(x))) {
      expect(e.count).toBeLessThanOrEqual(3);
      expect(['Lore', 'Entropy']).toContain(getCardDef(e.defId).factor);
    }
  });

  it('each Cost 3 spell hands out the next token and 1 Soul, at most one of each per turn', () => {
    const s = mermudaGame();
    cast(s, 'mer-leak');
    expect(tokensInHand(s)).toEqual(['token-mer-see']);
    expect(s.players[0].soulPool).toBe(10 - 3 + 1);
    cast(s, 'mer-leak');
    cast(s, 'mer-leak');
    expect(tokensInHand(s)).toEqual(['token-mer-see', 'token-mer-devour', 'token-mer-step']);
    const before = s.players[0].soulPool;
    cast(s, 'mer-leak');
    expect(tokensInHand(s)).toHaveLength(3);
    expect(s.players[0].soulPool).toBe(before + 10 - 3); // no Soul back for the 4th
  });

  it('other costs do not count', () => {
    const s = mermudaGame();
    cast(s, 'mer-omen');
    expect(tokensInHand(s)).toEqual([]);
  });

  it('unused tokens fade and the order starts again at ① next turn', () => {
    const s = mermudaGame();
    cast(s, 'mer-leak');
    cast(s, 'mer-leak');
    act(s, { type: 'next-phase' }); // Battle
    act(s, { type: 'next-phase' }); // end turn
    expect(tokensInHand(s)).toEqual([]);
    // opponent passes its turn
    while (s.activePlayer === 1) act(s, { type: 'next-phase' }, 1);
    while (s.phase !== 'Showdown') act(s, { type: 'next-phase' });
    cast(s, 'mer-leak');
    expect(tokensInHand(s)).toEqual(['token-mer-see']);
  });

  it('using all three tokens in one turn unlocks Excard, which gives them again and grows clones +3/+3', () => {
    const s = mermudaGame();
    cast(s, 'mer-leak');
    cast(s, 'mer-leak');
    cast(s, 'mer-leak');
    castToken(s, 'token-mer-see');
    castToken(s, 'token-mer-devour');
    expect(canActivateExcard(s, 0)).toBe(false);
    castToken(s, 'token-mer-step', 'front0');
    expect(s.players[0].board.front0?.defId).toBe('token-mer-clone');
    expect(s.players[1].exile).toHaveLength(2);
    expect(canActivateExcard(s, 0)).toBe(true);
    act(s, { type: 'activate-excard' });
    expect(tokensInHand(s)).toEqual(['token-mer-see', 'token-mer-devour', 'token-mer-step']);
    castToken(s, 'token-mer-step', 'front1');
    cast(s, 'mer-leak');
    for (const slot of ['front0', 'front1'] as const) {
      expect(getEffectivePower(s, 0, slot)).toBe(6);
      expect(getEffectiveMaxHp(s, 0, slot)).toBe(6);
    }
  });

  it('SB(1) pulls a random Cost 3 spell from the deck', () => {
    const s = mermudaGame();
    s.players[0].damage = [mk('trig-heal')];
    s.players[0].deck.splice(10, 0, mk('mer-verdict'));
    expect(canUseLeaderSkill(s, 0)).toBe(true);
    act(s, { type: 'leader-skill' });
    expect(s.players[0].hand.map((c) => c.defId)).toEqual(['mer-verdict']);
    expect(s.players[0].deck.some((c) => c.defId === 'mer-verdict')).toBe(false);
  });

  it('Herald costs 1 less for each Cost 3 spell this turn', () => {
    const s = mermudaGame();
    cast(s, 'mer-leak');
    cast(s, 'mer-leak');
    s.players[0].soulPool = 2;
    const h = mk('mer-herald');
    s.players[0].hand.push(h);
    act(s, { type: 'play-hand', uid: h.uid });
    act(s, { type: 'answer', answer: { slot: 'front2' } });
    expect(s.players[0].board.front2?.defId).toBe('mer-herald');
  });
});
