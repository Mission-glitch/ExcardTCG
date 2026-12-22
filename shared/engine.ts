import { ALICE_DECK, CARD_DEFS, DeckRecipe, getCardDef, ILLUSIA_DECK, KROV_DECK, SILAS_DECK, VERA_DECK } from './cards';
import {
  ALL_SLOTS,
  BACK_SLOTS,
  BackSlotKey,
  CardInstance,
  FRONT_SLOTS,
  FrontSlotKey,
  GameState,
  getBackSlotForFront,
  getFrontSlotForBack,
  isBackSlot,
  isFrontSlot,
  Keyword,
  PlayerId,
  PlayerState,
  SlotKey,
} from './types';

function createRng(seed?: number): () => number {
  if (seed === undefined) return Math.random;
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function opponentOf(p: PlayerId): PlayerId {
  return p === 0 ? 1 : 0;
}

function makeInstance(state: { nextUid: number }, defId: string, owner: PlayerId): CardInstance {
  const uid = `c_${state.nextUid++}`;
  return {
    uid,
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
  };
}

function buildPlayer(
  uidGen: { nextUid: number },
  id: PlayerId,
  recipe: DeckRecipe,
  rng: () => number
): PlayerState {
  const rawDeck: CardInstance[] = [];
  for (const entry of recipe.entries) {
    for (let i = 0; i < entry.count; i++) {
      rawDeck.push(makeInstance(uidGen, entry.defId, id));
    }
  }
  const deck = shuffle(rawDeck, rng);
  const hand = deck.splice(0, 6);
  return {
    id,
    name: recipe.name,
    leader: {
      defId: recipe.leaderId,
      excarded: false,
      excardExpiresAfterTurnOf: null,
      rested: false,
      tempPowerMod: 0,
      skill1UsedThisTurn: false,
      skill2UsedThisTurn: false,
      devourUsedThisTurn: 0,
      exShieldUsedThisTurn: false,
    },
    deck,
    hand,
    board: {
      front0: null,
      front1: null,
      front2: null,
      back0: null,
      back1: null,
      back2: null,
    },
    damage: [],
    graveyard: [],
    exile: [],
    soulPool: 0,
    spellsCastThisTurn: 0,
    exiledThisTurnUids: [],
    towerSoulUsedThisTurn: false,
    allCantInterceptThisTurn: false,
  };
}

export function addLog(state: GameState, msg: string): void {
  state.log.unshift(`[T${state.turn}] ${msg}`);
  if (state.log.length > 80) state.log.length = 80;
}

export function createGame(
  deck0: DeckRecipe = ILLUSIA_DECK,
  deck1: DeckRecipe = KROV_DECK,
  seed?: number,
  options: { mulligan?: boolean } = {}
): GameState {
  const rng = createRng(seed);
  const uidGen = { nextUid: 1 };
  const p0 = buildPlayer(uidGen, 0, deck0, rng);
  const p1 = buildPlayer(uidGen, 1, deck1, rng);
  const withMulligan = options.mulligan === true;

  const state: GameState = {
    turn: 1,
    activePlayer: 0,
    phase: withMulligan ? 'Mulligan' : 'Showdown',
    players: [p0, p1],
    combat: null,
    pendingChoice: null,
    winner: null,
    winReason: null,
    log: [],
    nextUid: uidGen.nextUid,
    mulliganDone: withMulligan ? [false, false] : [true, true],
  };

  if (withMulligan) {
    addLog(state, `เฟส Mulligan: ทั้งสองฝ่ายเลือกการ์ดในมือที่ไม่ต้องการเพื่อเปลี่ยนได้ 1 ครั้ง`);
  } else {
    addLog(state, `เริ่มเกม! ${p0.name} เริ่มก่อน (ไม่จั่วเทิร์นแรก) vs ${p1.name}`);
  }
  return state;
}

// ===== MULLIGAN =====

export function canMulligan(state: GameState, player: PlayerId): boolean {
  return state.phase === 'Mulligan' && state.winner === null && !state.mulliganDone?.[player];
}

/**
 * Vanguard-style mulligan: return any chosen hand cards to the deck, shuffle,
 * then draw the same number. Each player may do this exactly once.
 * Passing an empty list = keep the hand.
 */
export function mulligan(
  state: GameState,
  player: PlayerId,
  returnUids: string[],
  rng: () => number = Math.random
): void {
  if (!canMulligan(state, player)) return;
  const p = state.players[player];
  const unique = [...new Set(returnUids)].filter((uid) => p.hand.some((c) => c.uid === uid));

  if (unique.length > 0) {
    const returned = p.hand.filter((c) => unique.includes(c.uid));
    p.hand = p.hand.filter((c) => !unique.includes(c.uid));
    p.deck = shuffle([...p.deck, ...returned], rng);
    p.hand.push(...p.deck.splice(0, returned.length));
    addLog(state, `${p.name} เปลี่ยนการ์ด ${returned.length} ใบ (Mulligan)`);
  } else {
    addLog(state, `${p.name} เก็บมือเดิมไว้ (ไม่ Mulligan)`);
  }

  if (!state.mulliganDone) state.mulliganDone = [false, false];
  state.mulliganDone[player] = true;

  if (state.mulliganDone[0] && state.mulliganDone[1]) {
    state.phase = 'Showdown';
    addLog(
      state,
      `เริ่มเกม! ${state.players[0].name} เริ่มก่อน (ไม่จั่วเทิร์นแรก) vs ${state.players[1].name}`
    );
  }
}

// ===== QUERY HELPERS =====

export function isUnitCard(inst: CardInstance | null): boolean {
  if (!inst) return false;
  if (inst.isLiarUnit) return true;
  const def = getCardDef(inst.defId);
  return def.kind === 'unit' || def.kind === 'token';
}

export function isDomainCard(inst: CardInstance | null): boolean {
  if (!inst) return false;
  return getCardDef(inst.defId).kind === 'domain';
}

export function hasKeyword(inst: CardInstance | null, kw: Keyword): boolean {
  if (!inst) return false;
  return getCardDef(inst.defId).keywords?.includes(kw) === true;
}

/** Tokens made by Leader Alice. */
export function isDreamToken(inst: CardInstance | null): boolean {
  return inst?.defId === 'token-dream-doll' || inst?.defId === 'token-dream-true';
}

export function leaderHasName(p: PlayerState, keyword: string): boolean {
  const def = getCardDef(p.leader.defId);
  return def.name.includes(keyword) || (def.exName ?? '').includes(keyword);
}

/** Cards marked [เฉพาะ Alice] and the like do nothing under another Leader. */
export function leaderKeywordMet(p: PlayerState, defId: string): boolean {
  const word = getCardDef(defId).leaderKeyword;
  return !word || leaderHasName(p, word);
}

/**
 * Keyword "Invoke(n)": flip up to `count` face-down (used SB) damage cards back face-up.
 */
export function invokeDamage(state: GameState, player: PlayerId, count = 1): number {
  const p = state.players[player];
  const faceDown = p.damage.filter((c) => c.faceDown);
  let flipped = 0;
  for (let i = 0; i < Math.min(count, faceDown.length); i++) {
    faceDown[i].faceDown = false;
    flipped += 1;
  }
  if (flipped > 0) {
    addLog(state, `[Invoke(${count})] ${p.name} หงายการ์ดที่คว่ำในโซนดาเมจกลับมาตั้ง ${flipped} ใบ!`);
  } else {
    addLog(state, `[Invoke(${count})] ไม่มีการ์ดคว่ำในโซนดาเมจให้หงาย`);
  }
  return flipped;
}

// ===== SILAS / ENTROPY =====

const SILAS_HITS_PER_TURN = 2;

/** Cascade: this player's back row may attack on its own. */
export function backRowCanAttack(p: PlayerState): boolean {
  return p.leader.defId === 'leader-silas';
}

/** Extra power a unit gets while it attacks from the back row. */
export function backAttackBonus(p: PlayerState, slot: SlotKey | 'leader'): number {
  if (slot === 'leader' || !isBackSlot(slot)) return 0;
  const alleys = ALL_SLOTS.filter((s) => p.board[s]?.defId === 'silas-dark-alley').length;
  return alleys + (p.board[slot]?.defId === 'silas-apprentice' ? 1 : 0);
}

/** กัดกร่อน(n): the top cards of the victim's deck go to Exile. Emptying a deck this way does not end the game by itself. */
function corrode(state: GameState, victim: PlayerId, count: number, source: string): CardInstance[] {
  const v = state.players[victim];
  const cards = v.deck.splice(0, count);
  v.exile.push(...cards);
  if (cards.length > 0) {
    addLog(
      state,
      `[${source}] กัดกร่อน(${count}) → Exile หัวกองของ ${v.name}: ${cards.map((c) => getCardDef(c.defId).name).join(', ')}`
    );
  }
  return cards;
}

/** ปนเปื้อน(1): shuffles one poison card into the victim's deck. */
function plantPoison(state: GameState, victim: PlayerId, source: string): void {
  const v = state.players[victim];
  const at = Math.floor(Math.random() * (v.deck.length + 1));
  v.deck.splice(at, 0, makeInstance(state, 'token-poison', victim));
  addLog(state, `[${source}] ปนเปื้อน → สับ "ยาพิษ" 1 ใบเข้าเด็คของ ${v.name}`);
}

/** ผนึก(1): turns the best face-up damage card face-down. */
function sealDamage(state: GameState, victim: PlayerId, source: string): void {
  const v = state.players[victim];
  const worth = (c: CardInstance) => {
    const d = getCardDef(c.defId);
    return d.triggerType === 'Haunted' ? 6 : d.soul;
  };
  const best = v.damage.filter((c) => !c.faceDown).sort((a, b) => worth(b) - worth(a))[0];
  if (!best) {
    addLog(state, `[${source}] ไม่มีการ์ดหงายในโซนดาเมจศัตรูให้ผนึก`);
    return;
  }
  best.faceDown = true;
  addLog(state, `[${source}] ผนึก "${getCardDef(best.defId).name}" ในโซนดาเมจของ ${v.name}!`);
}

/** Runs when an attack gets through to a Leader, before the damage checks. May open a choice. */
function onLeaderHit(state: GameState, bp: number): void {
  const c = state.combat!;
  const me = state.players[c.attackerOwner];
  const victim = c.targetOwner;
  const attackerId = c.attackerSlot === 'leader' ? undefined : me.board[c.attackerSlot]?.defId;
  if (attackerId === 'mer-zealot') corrode(state, victim, 1, 'ผู้คลั่งศรัทธา');
  if (attackerId === 'silas-debt-collector') {
    state.players[victim].soulDrained = true;
    addLog(state, `[นักทวงหนี้] รีดพลัง → ${state.players[victim].name} ได้ Soul ครั้งแรกในเทิร์นหน้าน้อยลง 1`);
  }
  if (c.attackerSlot !== 'leader' && isBackSlot(c.attackerSlot)) {
    if (attackerId === 'silas-twin-blades') {
      drawCards(state, c.attackerOwner, 1);
      addLog(state, `[มีดคู่ในตรอก] แทงจากเงามืด → จั่ว 1 ใบ`);
    }
    me.backHitsThisTurn = (me.backHitsThisTurn ?? 0) + 1;
    if (me.leader.defId === 'leader-silas' && state.winner === null) {
      if (me.leader.excarded && me.backHitsThisTurn <= SILAS_HITS_PER_TURN) {
        const canSeal = getFaceUpDamageCount(state.players[victim]) > 0;
        state.pendingChoice = {
          type: 'choose_option',
          actor: c.attackerOwner,
          prompt: `[แปรผัน] เลือก 1 อย่าง (ครั้งที่ ${me.backHitsThisTurn}/${SILAS_HITS_PER_TURN} ของเทิร์นนี้)`,
          options: [
            { id: 'corrode', label: 'กัดกร่อน(2): Exile หัวกอง 2 ใบ' },
            { id: 'poison', label: 'ปนเปื้อน(1): สับยาพิษเข้าเด็ค' },
            ...(canSeal ? [{ id: 'seal' as const, label: 'ผนึก(1): คว่ำการ์ดดาเมจ 1 ใบ' }] : []),
          ],
          continueDamageChecks: { targetOwner: victim, remaining: bp },
        };
        return;
      }
      if (!me.leader.excarded && me.backHitsThisTurn === 1) corrode(state, victim, 2, 'Silas');
    }
  }
  performDamageChecks(state, victim, bp);
}

export function isSpellCard(defId: string): boolean {
  const k = getCardDef(defId).kind;
  return k === 'spell' || k === 'quick';
}

// ===== MERMUDA (LORE / ENTROPY) =====

/** The three token spells, in the order the Leader hands them out. */
export const MERMUDA_TOKENS = ['token-mer-see', 'token-mer-devour', 'token-mer-step'];

/** "เวท Cost 3": a real (not token) spell whose printed Cost is exactly 3. */
export function isCost3Spell(defId: string): boolean {
  const d = getCardDef(defId);
  return isSpellCard(defId) && !d.isTokenSpell && d.cost === 3;
}

/** In online play a player's own deck arrives hidden: then the server, which sees it, has the last word. */
function mayHoldCost3Spell(p: PlayerState): boolean {
  return p.deck.some((c) => c.defId === 'hidden' || isCost3Spell(c.defId));
}

/** Leader Mermuda's reaction to a spell that has just been cast. */
function onMermudaSpell(state: GameState, player: PlayerId, defId: string): void {
  const p = state.players[player];
  if (p.leader.defId !== 'leader-mermuda') return;
  if (MERMUDA_TOKENS.includes(defId)) {
    const used = p.mermudaUsed ?? [];
    if (!used.includes(defId)) p.mermudaUsed = [...used, defId];
    return;
  }
  if (!isCost3Spell(defId)) return;
  const given = p.mermudaGiven ?? 0;
  if (given < MERMUDA_TOKENS.length) {
    const tokenId = MERMUDA_TOKENS[given];
    p.hand.push(makeInstance(state, tokenId, player));
    p.mermudaGiven = given + 1;
    const soul = gainSoul(state, player, 1);
    addLog(state, `[พิธีสามเหลี่ยม] ได้รับ "${getCardDef(tokenId).name}" ขึ้นมือ และ Soul +${soul}`);
  }
  if (p.leader.excarded) {
    let buffed = 0;
    for (const s of ALL_SLOTS) {
      const u = p.board[s];
      if (u?.defId !== 'token-mer-clone') continue;
      u.untilNextTurnPowerMod = (u.untilNextTurnPowerMod ?? 0) + 3;
      u.untilNextTurnHpMod = (u.untilNextTurnHpMod ?? 0) + 3;
      buffed++;
    }
    if (buffed > 0) addLog(state, `[สามเป็นหนึ่ง] ร่างแยก Mermuda ${buffed} ตัว พลังและเลือด +3 จนถึงเทิร์นถัดไปของเรา`);
  }
}

export function getEffectiveCost(state: GameState, owner: PlayerId, inst: CardInstance): number {
  const p = state.players[owner];
  const def = getCardDef(inst.defId);
  let cost = def.cost;

  if (def.id === 'ill-mirage-knight' && leaderKeywordMet(p, def.id)) {
    cost = Math.max(2, cost - p.spellsCastThisTurn);
  }
  if (def.id === 'mer-herald' && leaderKeywordMet(p, def.id)) {
    cost = Math.max(1, cost - (p.cost3SpellsThisTurn ?? 0));
  }
  if (def.id === 'vera-maggot-king') {
    const graveUnits = p.graveyard.filter((c) => getCardDef(c.defId).kind === 'unit').length;
    cost = Math.max(2, cost - Math.floor(graveUnits / 2));
  }
  if (isSpellCard(def.id) && p.leader.defId === 'leader-illusia' && p.leader.excarded) {
    cost = Math.max(0, cost - 1);
  }
  return cost;
}

export function getEffectivePower(state: GameState, owner: PlayerId, slot: SlotKey | 'leader'): number {
  const p = state.players[owner];
  if (slot === 'leader') {
    return Math.max(0, p.leader.tempPowerMod ?? 0);
  }
  const inst = p.board[slot];
  if (!inst || !isUnitCard(inst)) return 0;
  const def = getCardDef(inst.defId);
  let power = inst.isLiarUnit ? 0 : (inst.basePower ?? def.power ?? 0);
  power += inst.tempPowerMod + (inst.untilNextTurnPowerMod ?? 0);

  // Krov Lans static aura for cost < 4 units
  if (p.leader.defId === 'leader-krov' && def.cost < 4) {
    power += p.leader.excarded ? 2 : 1;
  }

  // ปีศาจสังเวย: ขณะเราอยู่ในสถานะ Falsion -> พลัง +3
  if (def.id === 'vera-sacrifice-fiend' && isFalsion(p)) {
    power += 3;
  }

  return Math.max(0, power);
}

export function getEffectiveMaxHp(state: GameState, owner: PlayerId, slot: SlotKey): number {
  const p = state.players[owner];
  const inst = p.board[slot];
  if (!inst || !isUnitCard(inst)) return 0;
  const def = getCardDef(inst.defId);
  let hp = inst.isLiarUnit ? 8 : (inst.baseHp ?? def.hp ?? 0);
  hp += inst.tempHpMod + (inst.untilNextTurnHpMod ?? 0);

  // Krov Lans Excard [ทัพกอบกู้]: +2 HP for cost < 4
  if (p.leader.defId === 'leader-krov' && p.leader.excarded && def.cost < 4) {
    hp += 2;
  }

  // Front row auras
  if (isFrontSlot(slot)) {
    // พลธงแนวหลัง in same column back slot: +2 HP
    const backSlot = getBackSlotForFront(slot);
    const backInst = p.board[backSlot];
    if (backInst && backInst.defId === 'krov-bannerman') {
      hp += 2;
    }
    // หัวหน้าหมู่ in other slots: +1 HP to other front units
    for (const s of ALL_SLOTS) {
      if (s === slot) continue;
      const other = p.board[s];
      if (other && other.defId === 'krov-sergeant') {
        hp += 1;
      }
    }
  }

  return Math.max(1, hp);
}

export function getCurrentHp(state: GameState, owner: PlayerId, slot: SlotKey): number {
  return Math.max(0, getEffectiveMaxHp(state, owner, slot) - (state.players[owner].board[slot]?.damageTaken ?? 0));
}

export function getEffectiveBp(state: GameState, owner: PlayerId, slot: SlotKey | 'leader'): number {
  const p = state.players[owner];
  if (slot === 'leader') {
    const def = getCardDef(p.leader.defId);
    let bp = def.bp ?? 1;
    // Veramata Excard [ร่างผสาน] on Leader: 10–13 = BP 2 · 14–17 = BP 3 · 18+ = BP 4
    if (p.leader.defId === 'leader-vera' && p.leader.excarded) {
      const pow = getEffectivePower(state, owner, 'leader');
      if (pow >= 18) bp = Math.max(bp, 4);
      else if (pow >= 14) bp = Math.max(bp, 3);
      else if (pow >= 10) bp = Math.max(bp, 2);
    }
    return bp;
  }
  const inst = p.board[slot];
  if (!inst) return 0;
  const def = getCardDef(inst.defId);
  let bp = def.bp ?? 1;
  if (isDreamToken(inst)) {
    const pow = getEffectivePower(state, owner, slot);
    if (pow >= 15) bp = 3;
    else if (pow >= 10) bp = 2;
  }
  return bp + inst.tempBpMod;
}

export const FALSION_DAMAGE_THRESHOLD = 5;

export function isFalsion(p: PlayerState): boolean {
  return p.damage.length >= FALSION_DAMAGE_THRESHOLD;
}

export function getFaceUpDamageCount(p: PlayerState): number {
  return p.damage.filter((c) => !c.faceDown).length;
}

export function getEmptySlots(p: PlayerState, slots: SlotKey[] = ALL_SLOTS): SlotKey[] {
  return slots.filter((s) => p.board[s] === null);
}

export function getUnitSlots(p: PlayerState, slots: SlotKey[] = ALL_SLOTS): SlotKey[] {
  return slots.filter((s) => isUnitCard(p.board[s]));
}

export function canDiscardForSoulNow(state: GameState, player: PlayerId): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  if (state.activePlayer === player) return true;
  // Enemy turn: only during Battle defense window
  return state.phase === 'Battle' && state.combat !== null && state.combat.targetOwner === player;
}

export function canSoulbreakNow(state: GameState, player: PlayerId): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  if (getFaceUpDamageCount(state.players[player]) === 0) return false;
  if (state.activePlayer === player) return true;
  return state.phase === 'Battle' && state.combat !== null && state.combat.targetOwner === player;
}

export function canPlayCardNow(state: GameState, player: PlayerId, inst: CardInstance): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  const p = state.players[player];
  const def = getCardDef(inst.defId);
  if (def.kind === 'trigger' || def.id === 'token-poison') return false;
  // A unit may still be called as a plain body, but a spell or Domain would do nothing at all
  if (def.kind !== 'unit' && !leaderKeywordMet(p, def.id)) return false;

  const cost = getEffectiveCost(state, player, inst);
  if (p.soulPool < cost) return false;

  if (def.kind === 'quick') {
    if (state.activePlayer === player && (state.phase === 'Showdown' || state.phase === 'Battle')) {
      return true;
    }
    if (state.activePlayer !== player && state.phase === 'Battle' && state.combat !== null) {
      return true;
    }
    return false;
  }

  // Unit, Normal Spell, Domain: only own Showdown
  if (state.activePlayer !== player || state.phase !== 'Showdown') return false;
  // Units can Call over existing cards (overcall), while Domains require an empty slot
  if (def.kind === 'domain' && getEmptySlots(p).length === 0) {
    return false;
  }
  return true;
}

export function canUseLeaderSkill(state: GameState, player: PlayerId): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  const p = state.players[player];
  if (p.leader.defId === 'leader-alice') {
    // [ฝันที่เป็นจริง] costs the whole Soul pool instead of SB
    return (
      p.leader.excarded &&
      !p.leader.skill2UsedThisTurn &&
      state.activePlayer === player &&
      state.phase === 'Showdown' &&
      p.soulPool > 0
    );
  }
  // Vera / Veramata keeps [ปลุกซาก] even while Excarded
  if (p.leader.excarded && p.leader.defId !== 'leader-vera') return false;
  if (p.leader.skill2UsedThisTurn) return false;
  if (getFaceUpDamageCount(p) < 1) return false;

  if (p.leader.defId === 'leader-illusia') {
    // [ไพ่ในแขนเสื้อ] Quick timing
    if (state.activePlayer === player && (state.phase === 'Showdown' || state.phase === 'Battle')) return true;
    if (state.activePlayer !== player && state.phase === 'Battle' && state.combat !== null) return true;
    return false;
  }
  if (p.leader.defId === 'leader-krov') {
    // [เรียกพล] Showdown only & needs empty slot
    return state.activePlayer === player && state.phase === 'Showdown' && getEmptySlots(p).length > 0;
  }
  if (p.leader.defId === 'leader-mermuda') {
    // [เรียกคัมภีร์] Showdown only, needs a Cost 3 spell left in the deck
    if (state.activePlayer !== player || state.phase !== 'Showdown') return false;
    return mayHoldCost3Spell(p);
  }
  if (p.leader.defId === 'leader-vera') {
    // [ปลุกซาก] SB(1) (1/turn): summon unit cost <= 3 from graveyard to empty slot
    if (state.activePlayer !== player || state.phase !== 'Showdown') return false;
    if (getEmptySlots(p).length === 0) return false;
    return p.graveyard.some((c) => {
      const d = getCardDef(c.defId);
      return d.kind === 'unit' && d.cost <= 3;
    });
  }
  return false;
}

/** Why the SB(1) skill cannot be used right now, in the player's own turn. Null when it can, or when it does not apply. */
export function leaderSkillBlock(state: GameState, player: PlayerId): string | null {
  const p = state.players[player];
  const id = p.leader.defId;
  if (!['leader-illusia', 'leader-krov', 'leader-mermuda', 'leader-vera'].includes(id)) return null;
  if (state.winner !== null || state.pendingChoice !== null || state.combat !== null) return null;
  if (state.activePlayer !== player || (p.leader.excarded && id !== 'leader-vera')) return null;
  if (canUseLeaderSkill(state, player)) return null;
  if (p.leader.skill2UsedThisTurn) return 'ใช้ไปแล้วในเทิร์นนี้';
  if (p.damage.length === 0) return 'ต้องมีการ์ดดาเมจก่อน';
  if (getFaceUpDamageCount(p) === 0) return 'การ์ดดาเมจคว่ำหมดแล้ว';
  if (state.phase !== 'Showdown') return 'ใช้ได้ในเฟส Showdown';
  if (id === 'leader-mermuda') return 'เวท Cost 3 ในเด็คหมดแล้ว';
  if (getEmptySlots(p).length === 0) return 'ไม่มีช่องว่างบนสนาม';
  return id === 'leader-vera' ? 'ไม่มียูนิต Cost 3 ลงไปในสุสาน' : null;
}

export function canUseVeraDevour(state: GameState, player: PlayerId): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  if (state.activePlayer !== player || state.phase !== 'Showdown') return false;
  const p = state.players[player];
  if (p.leader.defId !== 'leader-vera') return false;
  if ((p.leader.devourUsedThisTurn ?? 0) >= 2) return false;
  // Can feed even a single unit directly to Leader Vera!
  return getUnitSlots(p).length >= 1;
}

export function canUseUnitSkill(state: GameState, player: PlayerId, slot: SlotKey): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  if (state.activePlayer !== player || state.phase !== 'Showdown') return false;
  const p = state.players[player];
  const inst = p.board[slot];
  if (!inst || !isUnitCard(inst)) return false;
  if (inst.defId === 'vera-hungry-fiend') {
    return getFaceUpDamageCount(p) >= 1;
  }
  return false;
}

export function canAttackWith(state: GameState, player: PlayerId, slot: SlotKey | 'leader'): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.combat !== null) return false;
  if (state.activePlayer !== player || state.phase !== 'Battle') return false;
  const p = state.players[player];
  // Rule: Only Leader Vera / Veramata can attack directly (when power > 0; does not rest, loses power after attacking, immune to Counter)
  if (slot === 'leader') {
    return p.leader.defId === 'leader-vera' && getEffectivePower(state, player, 'leader') > 0;
  }
  const inst = p.board[slot];
  if (!isUnitCard(inst) || inst!.rested) return false;
  if (isFrontSlot(slot)) return true;
  return backRowCanAttack(p) && (inst!.enteredTurn !== state.turn || inst!.defId === 'silas-apprentice');
}

export function getValidSyncSlot(state: GameState, player: PlayerId, attackerSlot: SlotKey | 'leader'): BackSlotKey | null {
  const p = state.players[player];
  if (attackerSlot !== 'leader' && isBackSlot(attackerSlot)) return null; // back-row attacks are always solo
  const backSlot: BackSlotKey =
    attackerSlot === 'leader' ? 'back1' : getBackSlotForFront(attackerSlot as FrontSlotKey);
  const backInst = p.board[backSlot];
  if (isUnitCard(backInst) && !backInst!.rested) {
    return backSlot;
  }
  return null;
}

/** Keyword "โดดรับ": enemy units (either row) that the first unit attack of this turn has to hit. A Leader (Vera) ignores it. */
export function getLeapGuardTargets(state: GameState, attackerOwner: PlayerId, attackerSlot: SlotKey | 'leader'): SlotKey[] {
  const me = state.players[attackerOwner];
  if (attackerSlot === 'leader' || me.frontAttackedThisTurn || me.backAttackedThisTurn) return [];
  const defender = state.players[opponentOf(attackerOwner)];
  return ALL_SLOTS.filter((s) => hasKeyword(defender.board[s], 'leapGuard'));
}

export function getValidAttackTargets(
  state: GameState,
  attackerOwner: PlayerId,
  attackerSlot: SlotKey | 'leader'
): Array<SlotKey | 'leader'> {
  const forced = getLeapGuardTargets(state, attackerOwner, attackerSlot);
  if (forced.length > 0) return forced;
  const defender = state.players[opponentOf(attackerOwner)];
  const targets: Array<SlotKey | 'leader'> = ['leader'];
  const hasFrontUnits = FRONT_SLOTS.some((s) => isUnitCard(defender.board[s]));

  for (const s of FRONT_SLOTS) {
    if (defender.board[s] !== null) targets.push(s);
  }
  if (!hasFrontUnits) {
    for (const s of BACK_SLOTS) {
      if (defender.board[s] !== null) targets.push(s);
    }
  }
  return targets;
}

export function getValidInterceptors(state: GameState): FrontSlotKey[] {
  if (!state.combat || state.combat.targetSlot !== 'leader') return [];
  const defPlayer = state.players[state.combat.targetOwner];
  if (defPlayer.allCantInterceptThisTurn) return [];

  const valid: FrontSlotKey[] = [];
  for (const s of FRONT_SLOTS) {
    const inst = defPlayer.board[s];
    if (!isUnitCard(inst)) continue;
    if (inst!.cantInterceptThisTurn) continue;
    if (state.combat.unblockableSlots.includes(s)) continue;
    // Rule: Front units can intercept repeatedly until destroyed (including rested units)
    valid.push(s);
  }
  return valid;
}

export function getPendingAttackStats(state: GameState): { power: number; bp: number } {
  if (!state.combat) return { power: 0, bp: 0 };
  const c = state.combat;
  let power = getEffectivePower(state, c.attackerOwner, c.attackerSlot);
  if (c.syncSlot) {
    const syncInst = state.players[c.attackerOwner].board[c.syncSlot];
    if (syncInst && isUnitCard(syncInst)) {
      power += getEffectivePower(state, c.attackerOwner, c.syncSlot);
      if (syncInst.defId === 'krov-archer') power += 1;
    }
  }
  power = Math.max(0, power + c.tempAttackPowerMod);
  const bp = getEffectiveBp(state, c.attackerOwner, c.attackerSlot) + c.bonusBp;
  return { power, bp };
}

// ===== CORE INTERNAL MUTATIONS =====

function checkDeckOut(state: GameState, player: PlayerId): boolean {
  if (state.players[player].deck.length === 0) {
    state.winner = opponentOf(player);
    state.winReason = `${state.players[player].name} การ์ดในกองหมด (Deck Out)`;
    addLog(state, `🏆 ${state.players[state.winner].name} ชนะ! (${state.winReason})`);
    return true;
  }
  return false;
}

function drawCards(state: GameState, player: PlayerId, count: number): CardInstance[] {
  const p = state.players[player];
  const drawn: CardInstance[] = [];
  for (let i = 0; i < count; i++) {
    if (checkDeckOut(state, player)) break;
    const card = p.deck.shift()!;
    if (card.defId === 'token-poison') {
      p.exile.push(card);
      addLog(state, `[ยาพิษ] ${p.name} จั่วเจอยาพิษ → Exile และเสียการจั่วครั้งนี้`);
      continue;
    }
    p.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

function sendToGraveyard(state: GameState, owner: PlayerId, inst: CardInstance): void {
  const def = getCardDef(inst.defId);
  if (def.kind === 'token' || def.isTokenSpell) {
    return; // Tokens & token spells vanish cleanly
  }
  inst.rested = false;
  inst.damageTaken = 0;
  inst.faceDown = false;
  inst.tempPowerMod = 0;
  inst.tempHpMod = 0;
  inst.untilNextTurnPowerMod = 0;
  inst.untilNextTurnHpMod = 0;
  inst.nextTurnPowerMod = 0;
  inst.tempBpMod = 0;
  inst.cantInterceptThisTurn = false;
  inst.interceptsUsedThisTurn = 0;
  inst.isLiarUnit = false;
  inst.enteredTurn = undefined;
  inst.unblockableThisTurn = false;
  state.players[owner].graveyard.push(inst);
}

/** sacrifice = killed by its owner's effect · replace = called over · expire = its time ran out */
type LeaveCause = 'kill' | 'sacrifice' | 'replace' | 'expire';

/** A unit this strong dying last turn lets Alice enter Excard. */
export const STRONG_UNIT_POWER = 5;

function destroyBoardCard(state: GameState, owner: PlayerId, slot: SlotKey, cause: LeaveCause = 'kill'): void {
  const p = state.players[owner];
  const inst = p.board[slot];
  if (!inst) return;
  const killed = isUnitCard(inst) && (cause === 'kill' || cause === 'sacrifice');
  if (killed && getEffectivePower(state, owner, slot) >= STRONG_UNIT_POWER) {
    state.strongDeathThisTurn = true;
  }
  p.board[slot] = null;
  sendToGraveyard(state, owner, inst);
  if (cause === 'sacrifice' && inst.defId === 'alice-rag-doll' && leaderKeywordMet(p, inst.defId)) {
    drawCards(state, owner, 1);
    addLog(state, `[ตุ๊กตาผ้าเก่า] ถูกส่งลงสุสานด้วยเอฟเฟคของเรา → จั่ว 1 ใบ!`);
  }
}

/** How much Soul the player really receives from a gain of `amount`. */
export function previewSoulGain(state: GameState, player: PlayerId, amount: number): number {
  if (amount <= 0) return 0;
  const p = state.players[player];
  let gain = amount;
  if (p.leader.defId === 'leader-alice') gain += 1;
  if (p.soulDrained && state.activePlayer === player) gain -= 1;
  if (!p.soulGainedThisTurn && leaderKeywordMet(p, 'alice-hatter')) {
    gain += ALL_SLOTS.filter((s) => p.board[s]?.defId === 'alice-hatter').length;
  }
  return Math.max(0, gain);
}

/** Every Soul gain goes through here so bonuses apply to all sources. */
function gainSoul(state: GameState, player: PlayerId, amount: number): number {
  const gain = previewSoulGain(state, player, amount);
  const p = state.players[player];
  if (amount > 0 && state.activePlayer === player) p.soulDrained = false;
  if (gain <= 0) return 0;
  p.soulPool += gain;
  p.soulGainedThisTurn = true;
  return gain;
}

function spendSoulbreak(state: GameState, player: PlayerId, count = 1): CardInstance | null {
  const p = state.players[player];
  const faceUp = p.damage.filter((c) => !c.faceDown);
  if (faceUp.length < count) return null;
  let last: CardInstance | null = null;
  for (let i = 0; i < count; i++) {
    faceUp[i].faceDown = true;
    last = faceUp[i];
  }
  return last;
}

export function canActivateExcard(state: GameState, player: PlayerId): boolean {
  if (state.winner !== null || state.pendingChoice !== null || state.phase === 'Mulligan') return false;
  const p = state.players[player];
  if (p.leader.excarded) return false;

  // Allowed on own turn, or on opponent's turn during Battle defense
  const allowedTiming =
    state.activePlayer === player ||
    (state.phase === 'Battle' && state.combat !== null && state.combat.targetOwner === player);
  if (!allowedTiming) return false;

  if (p.leader.defId === 'leader-illusia') {
    return p.spellsCastThisTurn >= 3;
  }
  if (p.leader.defId === 'leader-krov') {
    const lowCostUnits = ALL_SLOTS.filter((s) => {
      const inst = p.board[s];
      return isUnitCard(inst) && getCardDef(inst!.defId).cost < 4;
    }).length;
    return lowCostUnits >= 4;
  }
  if (p.leader.defId === 'leader-vera') {
    return getEffectivePower(state, player, 'leader') >= 10;
  }
  if (p.leader.defId === 'leader-silas') {
    return state.activePlayer === player && !!p.frontAttackedThisTurn && !!p.backAttackedThisTurn;
  }
  if (p.leader.defId === 'leader-alice') {
    return state.activePlayer === player && state.strongDeathLastTurn === true;
  }
  if (p.leader.defId === 'leader-mermuda') {
    return state.activePlayer === player && (p.mermudaUsed?.length ?? 0) >= MERMUDA_TOKENS.length;
  }
  return false;
}

export function activateExcard(state: GameState, player: PlayerId): void {
  if (!canActivateExcard(state, player)) return;
  const p = state.players[player];

  p.leader.excarded = true;
  // Lasts until end of opponent's turn (if flipped on opponent's turn, expires at end of that opponent's turn)
  p.leader.excardExpiresAfterTurnOf = opponentOf(player);

  const leaderDef = getCardDef(p.leader.defId);
  addLog(state, `✨ EXCARD! ${p.name} พลิกร่างเป็น "${leaderDef.exName}"!`);

  // On-Excard effects
  if (p.leader.defId === 'leader-mermuda') {
    for (const id of MERMUDA_TOKENS) p.hand.push(makeInstance(state, id, player));
    addLog(state, `[การล่มสลาย] ได้รับเวทโทเคนทั้ง 3 ใบขึ้นมืออีกครั้ง`);
  }
  if (p.leader.defId === 'leader-illusia') {
    // [เผยโฉม] นำการ์ดที่ถูก Exile ในเทิร์นนี้กลับเข้ากองแล้วสับ จากนั้นจั่ว 1 ใบ
    const returned: CardInstance[] = [];
    p.exile = p.exile.filter((c) => {
      if (p.exiledThisTurnUids.includes(c.uid)) {
        returned.push(c);
        return false;
      }
      return true;
    });
    if (returned.length > 0) {
      p.deck.push(...returned);
      p.deck = shuffle(p.deck);
      addLog(state, `[เผยโฉม] นำการ์ดที่ Exile เทิร์นนี้ ${returned.length} ใบกลับเข้ากองแล้วสับ`);
    }
    drawCards(state, player, 1);
    addLog(state, `[เผยโฉม] จั่วการ์ด 1 ใบ`);
  } else if (p.leader.defId === 'leader-krov') {
    // [แตรศึก] เลือกยูนิตCostต่ำกว่า 4 ที่นอนอยู่ 1 ตัวให้ตั้งขึ้น
    const restedLowCost = ALL_SLOTS.filter((s) => {
      const inst = p.board[s];
      return isUnitCard(inst) && inst!.rested && getCardDef(inst!.defId).cost < 4;
    });
    if (restedLowCost.length === 1) {
      p.board[restedLowCost[0]]!.rested = false;
      addLog(state, `[แตรศึก] ตั้ง ${getCardDef(p.board[restedLowCost[0]]!.defId).name} ขึ้น!`);
    } else if (restedLowCost.length > 1) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[แตรศึก] เลือกยูนิตCostต่ำกว่า 4 ที่นอนอยู่ 1 ตัวให้ตั้งขึ้น',
        targets: restedLowCost.map((slot) => ({ owner: player, slot })),
        effectKey: 'krov_ex_stand',
      };
    }
  }
}

// ===== PUBLIC ACTIONS =====

export function discardForSoul(state: GameState, player: PlayerId, handUid: string): void {
  if (!canDiscardForSoulNow(state, player)) return;
  const p = state.players[player];
  const idx = p.hand.findIndex((c) => c.uid === handUid);
  if (idx === -1) return;
  const card = p.hand[idx];
  const def = getCardDef(card.defId);

  if (def.kind === 'trigger') {
    state.pendingChoice = {
      type: 'choose_trigger_discard',
      actor: player,
      prompt: `ทิ้งPhenomenon "${def.name}" — เลือกรับ Soul 5 หรือจั่ว 1 ใบ`,
      cardUid: card.uid,
    };
    return;
  }

  completeDiscardForSoul(state, player, handUid, false);
}

export function completeDiscardForSoul(
  state: GameState,
  player: PlayerId,
  handUid: string,
  drawInstead: boolean
): void {
  const p = state.players[player];
  const idx = p.hand.findIndex((c) => c.uid === handUid);
  if (idx === -1) return;
  const [card] = p.hand.splice(idx, 1);
  const def = getCardDef(card.defId);
  sendToGraveyard(state, player, card);

  if (drawInstead) {
    drawCards(state, player, 1);
    addLog(state, `${p.name} ทิ้งPhenomenon "${def.name}" เพื่อจั่วการ์ด 1 ใบ`);
    return;
  }

  const gained = gainSoul(state, player, def.soul);
  addLog(state, `${p.name} ทิ้ง "${def.name}" → ได้ Soul +${gained} (พูล Soul: ${p.soulPool})`);

  if (def.id === 'alice-cheshire' && p.deck.length > 0 && leaderKeywordMet(p, def.id)) {
    promptPeekTop(state, player, 'แมวแสยะยิ้ม');
  }

  // Illusia [ภาพลวง]: (1 ครั้ง/เทิร์น) เมื่อทิ้งการ์ดเวทเพื่อรับ Soul -> ร่ายเวทใบนั้นโดยจ่ายCostจากพูล แล้ว Exile
  if (
    p.leader.defId === 'leader-illusia' &&
    !p.leader.excarded &&
    !p.leader.skill1UsedThisTurn &&
    isSpellCard(def.id)
  ) {
    const canCastTiming =
      def.kind === 'quick'
        ? state.activePlayer === player || (state.phase === 'Battle' && state.combat !== null)
        : state.activePlayer === player && state.phase === 'Showdown';
    const spellCost = getEffectiveCost(state, player, card);
    if (canCastTiming && p.soulPool >= spellCost) {
      state.pendingChoice = {
        type: 'choose_yes_no',
        actor: player,
        prompt: `[ภาพลวง] จ่าย ${spellCost} Soul เพื่อร่าย "${def.name}" ที่เพิ่งทิ้ง แล้วนำออกจากเกม (Exile)?`,
        yesLabel: `ร่ายเลย (จ่าย ${spellCost} Soul)`,
        noLabel: 'ไม่ร่าย',
        purpose: 'illusia_mirage',
        cardUid: card.uid,
      };
    }
  }
}

function promptPeekTop(state: GameState, player: PlayerId, source: string): void {
  const top = state.players[player].deck[0];
  state.pendingChoice = {
    type: 'choose_revealed_order',
    actor: player,
    prompt: `[${source}] การ์ดหัวกองคือ "${getCardDef(top.defId).name}" — วางบนสุดหรือใต้กอง?`,
    card: top,
  };
}

export function soulbreakForSoul(state: GameState, player: PlayerId, damageUid: string): void {
  if (!canSoulbreakNow(state, player)) return;
  const p = state.players[player];
  const card = p.damage.find((c) => c.uid === damageUid && !c.faceDown);
  if (!card) return;

  card.faceDown = true;
  const def = getCardDef(card.defId);
  const gain = gainSoul(state, player, def.triggerType === 'Haunted' ? 6 : def.soul);
  addLog(state, `${p.name} Soulbreak "${def.name}" → ได้ Soul +${gain} (พูล Soul: ${p.soulPool})`);
}

function executeLeaderSkillAfterSb(state: GameState, player: PlayerId): void {
  const p = state.players[player];
  p.leader.skill2UsedThisTurn = true;

  if (p.leader.defId === 'leader-illusia') {
    // [ไพ่ในแขนเสื้อ] SB(1): จั่ว 1 ใบเปิดให้ดู ถ้าเป็นเวท ร่ายได้ทันที Cost ลด 1
    const drawn = drawCards(state, player, 1);
    if (drawn.length === 0) return;
    const card = drawn[0];
    const def = getCardDef(card.defId);
    addLog(state, `${p.name} ใช้ [ไพ่ในแขนเสื้อ] SB(1) → จั่วและเปิดเจอ "${def.name}"`);

    if (isSpellCard(def.id)) {
      const reducedCost = Math.max(0, getEffectiveCost(state, player, card) - 1);
      if (p.soulPool >= reducedCost) {
        state.pendingChoice = {
          type: 'choose_yes_no',
          actor: player,
          prompt: `[ไพ่ในแขนเสื้อ] เปิดเจอเวท "${def.name}" — ร่ายทันทีโดยจ่าย ${reducedCost} Soul (ลดลง 1)?`,
          yesLabel: `ร่ายทันที (${reducedCost} Soul)`,
          noLabel: 'เก็บไว้บนมือ',
          purpose: 'illusia_sleeve',
          cardUid: card.uid,
        };
      }
    }
  } else if (p.leader.defId === 'leader-mermuda') {
    const pool = p.deck.filter((c) => isCost3Spell(c.defId));
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    p.deck = p.deck.filter((c) => c.uid !== pick.uid);
    p.hand.push(pick);
    addLog(state, `${p.name} ใช้ [เรียกคัมภีร์] SB(1) → ได้ "${getCardDef(pick.defId).name}" ขึ้นมือ`);
  } else if (p.leader.defId === 'leader-krov') {
    // [เรียกพล] SB(1): สร้างโทเคนพลทหารสีเงิน 1 ตัว
    addLog(state, `${p.name} ใช้ [เรียกพล] SB(1) → สร้างโทเคนพลทหารสีเงิน`);
    promptSummonTokens(state, player, 1);
  } else if (p.leader.defId === 'leader-vera') {
    // [ปลุกซาก] SB(1): เรียกยูนิต Cost 3 หรือต่ำกว่า 1 ตัวจากสุสานลงช่องว่าง
    const candidates = p.graveyard.filter((c) => {
      const d = getCardDef(c.defId);
      return d.kind === 'unit' && d.cost <= 3;
    });
    addLog(state, `${p.name} ใช้ [ปลุกซาก] SB(1) → ปลุกยูนิตจากสุสาน`);
    if (candidates.length === 1) {
      promptReviveIntoSlot(state, player, candidates[0].uid);
    } else if (candidates.length > 1) {
      state.pendingChoice = {
        type: 'choose_grave_spell',
        actor: player,
        prompt: '[ปลุกซาก] เลือกยูนิต Cost 3 หรือต่ำกว่า 1 ตัวจากสุสานลงช่องว่าง',
        cardUids: candidates.map((c) => c.uid),
        purpose: 'revive_unit',
      };
    }
  }
}

export function useLeaderSkill(state: GameState, player: PlayerId): void {
  if (!canUseLeaderSkill(state, player)) return;
  const p = state.players[player];
  if (p.leader.defId === 'leader-alice') {
    state.pendingChoice = {
      type: 'choose_slot',
      actor: player,
      prompt: `[ฝันที่เป็นจริง] ใช้ Soul ทั้งหมด (${p.soulPool}) — เลือกช่องลงโทเคน ลงทับตัวเดิมได้`,
      allowedSlots: [...ALL_SLOTS],
      purpose: 'dream_come_true',
      canSkip: true,
    };
    return;
  }
  const faceUp = p.damage.filter((c) => !c.faceDown);
  if (faceUp.length === 0) return;

  if (faceUp.length === 1) {
    faceUp[0].faceDown = true;
    executeLeaderSkillAfterSb(state, player);
    return;
  }

  state.pendingChoice = {
    type: 'choose_sb_damage',
    actor: player,
    prompt: 'เลือกการ์ดหงายในโซนดาเมจ 1 ใบเพื่อคว่ำจ่ายค่า SB(1) สำหรับสกิล Leader',
    purpose: 'leader_skill',
  };
}

/** Turns the whole Soul pool into one dream token. */
function summonDreamToken(
  state: GameState,
  player: PlayerId,
  slot: SlotKey,
  defId: 'token-dream-doll' | 'token-dream-true'
): void {
  const p = state.players[player];
  const tables = ALL_SLOTS.filter((s) => p.board[s]?.defId === 'alice-endless-tea').length;
  const size = p.soulPool + tables * 2;
  const replaced = p.board[slot];
  if (replaced) {
    destroyBoardCard(state, player, slot, 'replace');
    addLog(state, `${p.name} Call ทับ "${getCardDef(replaced.defId).name}" (ลงสุสานทันที)`);
  }
  const token = makeInstance(state, defId, player);
  token.enteredTurn = state.turn;
  token.basePower = size;
  token.baseHp = size;
  token.expiresAfterTurnOf = opponentOf(player);
  p.board[slot] = token;
  const spent = p.soulPool;
  p.soulPool = 0;
  addLog(state, `${p.name} ใช้ ${spent} Soul สร้าง "${getCardDef(defId).name}" ${size}/${size} ลงช่อง ${slot}!`);
}

function dreamComeTrue(state: GameState, player: PlayerId, slot: SlotKey): void {
  const p = state.players[player];
  p.leader.skill2UsedThisTurn = true;
  summonDreamToken(state, player, slot, 'token-dream-true');
  const power = getEffectivePower(state, player, slot);
  const opp = opponentOf(player);
  const targets = ALL_SLOTS.filter(
    (s) => state.players[opp].board[s] !== null && getEffectivePower(state, opp, s) < power
  ).map((s) => ({ owner: opp, slot: s }));
  if (targets.length === 0) return;
  state.pendingChoice = {
    type: 'choose_unit',
    actor: player,
    prompt: `[ฝันที่เป็นจริง] เลือกทำลายยูนิตหรือ Domain ศัตรู 1 ใบที่พลังน้อยกว่า ${power}`,
    targets,
    effectKey: 'alice_dream_destroy',
    canSkip: true,
  };
}

/** Leaves [ฝันค้างคืน] unused; the turn still ends. */
export function skipDreamNight(state: GameState): void {
  if (state.pendingChoice?.type !== 'choose_slot' || state.pendingChoice.purpose !== 'dream_night') return;
  state.pendingChoice = null;
  endTurn(state);
}

export function useVeraDevour(state: GameState, player: PlayerId): void {
  if (!canUseVeraDevour(state, player)) return;
  const p = state.players[player];
  const myUnits = getUnitSlots(p);
  state.pendingChoice = {
    type: 'choose_unit',
    actor: player,
    prompt: `[กลืนกิน] (${(p.leader.devourUsedThisTurn ?? 0) + 1}/2) เลือกยูนิตของเรา 1 ตัวเพื่อสังเวยเพิ่มพลังให้ Leader Vera`,
    targets: myUnits.map((slot) => ({ owner: player, slot })),
    effectKey: 'vera_devour_food',
    canSkip: true,
  };
}

function executeUnitSkillAfterSb(state: GameState, player: PlayerId, slot: SlotKey): void {
  const p = state.players[player];
  const inst = p.board[slot];
  if (!inst) return;
  if (inst.defId === 'vera-hungry-fiend') {
    inst.tempPowerMod += 3;
    addLog(state, `[อสูรหิวกระหาย] SB(1) → พลัง +3 จนจบเทิร์น!`);
  }
}

export function useUnitSkill(state: GameState, player: PlayerId, slot: SlotKey): void {
  if (!canUseUnitSkill(state, player, slot)) return;
  const p = state.players[player];
  const faceUp = p.damage.filter((c) => !c.faceDown);
  if (faceUp.length === 0) return;

  if (faceUp.length === 1) {
    faceUp[0].faceDown = true;
    executeUnitSkillAfterSb(state, player, slot);
    return;
  }

  state.pendingChoice = {
    type: 'choose_sb_damage',
    actor: player,
    prompt: '[อสูรหิวกระหาย] เลือกการ์ดหงายในโซนดาเมจ 1 ใบเพื่อคว่ำจ่ายค่า SB(1)',
    purpose: 'unit_skill',
    slot,
  };
}

function millCards(state: GameState, player: PlayerId, count: number): CardInstance[] {
  const p = state.players[player];
  const milled: CardInstance[] = [];
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      checkDeckOut(state, player);
      break;
    }
    const card = p.deck.shift()!;
    sendToGraveyard(state, player, card);
    milled.push(card);
  }
  return milled;
}

function promptReviveIntoSlot(state: GameState, player: PlayerId, cardUid: string): void {
  const p = state.players[player];
  const empty = getEmptySlots(p);
  if (empty.length === 0) return;
  const card = p.graveyard.find((c) => c.uid === cardUid);
  if (!card) return;
  if (empty.length === 1) {
    reviveCardIntoSlot(state, player, cardUid, empty[0]);
    return;
  }
  const def = getCardDef(card.defId);
  state.pendingChoice = {
    type: 'choose_slot',
    actor: player,
    prompt: `เลือกช่องว่างเพื่อปลุก "${def.name}" จากสุสานลงสนาม`,
    allowedSlots: empty,
    purpose: 'revive_unit',
    cardUid,
  };
}

function reviveCardIntoSlot(state: GameState, player: PlayerId, cardUid: string, slot: SlotKey): void {
  const p = state.players[player];
  if (p.board[slot] !== null) return;
  const idx = p.graveyard.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return;
  const [inst] = p.graveyard.splice(idx, 1);
  inst.rested = false;
  inst.damageTaken = 0;
  inst.enteredTurn = state.turn;
  p.board[slot] = inst;
  const def = getCardDef(inst.defId);
  addLog(state, `${p.name} ปลุก "${def.name}" จากสุสานลงช่อง ${slot}!`);
  triggerOnUnitEnter(state, player, slot, true);
}

function promptSummonTokens(
  state: GameState,
  player: PlayerId,
  count: number,
  tokenDefId = 'token-silver-soldier'
): void {
  const empty = getEmptySlots(state.players[player]);
  if (empty.length === 0 || count <= 0) return;
  if (empty.length === 1) {
    summonTokenInSlot(state, player, empty[0], tokenDefId);
    return;
  }
  state.pendingChoice = {
    type: 'choose_slot',
    actor: player,
    prompt: `เลือกช่องว่างเพื่อลงโทเคน "${getCardDef(tokenDefId).name}" (เหลือ ${count} ตัว)`,
    allowedSlots: empty,
    purpose: 'summon_token',
    remainingTokens: count,
    tokenDefId,
  };
}

function summonTokenInSlot(
  state: GameState,
  player: PlayerId,
  slot: SlotKey,
  tokenDefId = 'token-silver-soldier'
): void {
  const p = state.players[player];
  const token = makeInstance(state, tokenDefId, player);
  token.enteredTurn = state.turn;
  p.board[slot] = token;
  addLog(state, `${p.name} สร้างโทเคน "${getCardDef(tokenDefId).name}" ลงช่อง ${slot}`);
}

export function playCardFromHand(state: GameState, player: PlayerId, handUid: string): void {
  const p = state.players[player];
  const inst = p.hand.find((c) => c.uid === handUid);
  if (!inst || !canPlayCardNow(state, player, inst)) return;
  const def = getCardDef(inst.defId);

  if (def.kind === 'unit') {
    state.pendingChoice = {
      type: 'choose_slot',
      actor: player,
      prompt: `เลือกช่องเพื่อลง "${def.name}" (Cost ${getEffectiveCost(state, player, inst)}) — ลงทับตัวเดิมได้`,
      allowedSlots: [...ALL_SLOTS],
      purpose: 'play_card',
      cardUid: inst.uid,
    };
    return;
  }

  if (def.kind === 'domain') {
    const empty = getEmptySlots(p);
    if (empty.length === 0) return;
    state.pendingChoice = {
      type: 'choose_slot',
      actor: player,
      prompt: `เลือกช่องว่างเพื่อวาง Domain "${def.name}" (Cost ${getEffectiveCost(state, player, inst)})`,
      allowedSlots: empty,
      purpose: 'play_card',
      cardUid: inst.uid,
    };
    return;
  }

  // Spell or Quick Spell
  const cost = getEffectiveCost(state, player, inst);
  p.soulPool -= cost;
  p.hand = p.hand.filter((c) => c.uid !== inst.uid);
  sendToGraveyard(state, player, inst);
  resolveSpellCast(state, player, inst);
}

function playCardIntoSlot(state: GameState, player: PlayerId, handUid: string, slot: SlotKey): void {
  const p = state.players[player];
  const idx = p.hand.findIndex((c) => c.uid === handUid);
  if (idx === -1) return;
  const inst = p.hand[idx];
  const def = getCardDef(inst.defId);
  const cost = getEffectiveCost(state, player, inst);
  if (p.soulPool < cost) return;
  if (def.kind !== 'unit' && p.board[slot] !== null) return;

  const replaced = p.board[slot];
  if (replaced) {
    const replacedDef = getCardDef(replaced.defId);
    destroyBoardCard(state, player, slot, 'replace');
    addLog(state, `${p.name} Call ทับ "${replacedDef.name}" (ลงสุสานทันที)`);
  }

  p.soulPool -= cost;
  p.hand.splice(idx, 1);
  inst.enteredTurn = state.turn;
  p.board[slot] = inst;
  addLog(state, `${p.name} ลง "${def.name}" (จ่าย ${cost} Soul) ที่ช่อง ${slot}`);

  if (def.kind === 'unit') {
    triggerOnUnitEnter(state, player, slot, false);
  }
}

function triggerOnUnitEnter(state: GameState, player: PlayerId, slot: SlotKey, fromGrave: boolean): void {
  const p = state.players[player];
  const inst = p.board[slot];
  if (!inst) return;
  const def = getCardDef(inst.defId);
  if (!leaderKeywordMet(p, def.id)) return;
  const opp = opponentOf(player);
  const oppUnits = getUnitSlots(state.players[opp]);
  const myUnits = getUnitSlots(p);

  if (def.id === 'ill-shadow-doll' && oppUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[หุ่นเงาลวงตา] เลือกยูนิตศัตรู 1 ตัว พลัง -1 จนจบเทิร์น',
      targets: oppUnits.map((s) => ({ owner: opp, slot: s })),
      effectKey: 'shadow_doll_debuff',
    };
  } else if (def.id === 'ill-conjurer') {
    const spark = makeInstance(state, 'token-ill-spark', player);
    p.hand.push(spark);
    addLog(state, `[นักเวทเสกประกาย] สร้างการ์ดเวท "ประกายเวทลวงตา" (Cost 0) 1 ใบขึ้นมือ!`);
  } else if (def.id === 'ill-assistant') {
    const count = p.spellsCastThisTurn > 0 ? 2 : 1;
    for (let i = 0; i < count; i++) p.hand.push(makeInstance(state, 'token-ill-spark', player));
    addLog(state, `[ผู้ช่วยหลังม่าน] สร้าง "ประกายเวทลวงตา" ${count} ใบขึ้นมือ!`);
  } else if (def.id === 'ill-faceless') {
    const limit = p.spellsCastThisTurn * 2;
    const prey = oppUnits.filter((s) => getCurrentHp(state, opp, s) <= limit);
    if (prey.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: `[จอมมายาไร้หน้า] เลือกทำลายยูนิตศัตรูที่เลือด ${limit} หรือน้อยกว่า`,
        targets: prey.map((s) => ({ owner: opp, slot: s })),
        effectKey: 'ill_phantom_destroy',
      };
    }
  } else if (def.id === 'ill-scribe') {
    if (p.spellsCastThisTurn > 0) {
      drawCards(state, player, 1);
      addLog(state, `[ผู้คัดลอกคาถา] เทิร์นนี้ร่ายเวทแล้ว → จั่ว 1 ใบ`);
    }
  } else if (def.id === 'ill-librarian') {
    const graveSpells = p.graveyard.filter((c) => isSpellCard(c.defId));
    if (graveSpells.length > 0) {
      state.pendingChoice = {
        type: 'choose_grave_spell',
        actor: player,
        prompt: '[บรรณารักษ์ต้องห้าม] เลือกการ์ดเวท 1 ใบจากสุสานขึ้นมือ',
        cardUids: graveSpells.map((c) => c.uid),
      };
    }
  } else if (def.id === 'ill-queen-lies') {
    state.players[opp].allCantInterceptThisTurn = true;
    addLog(state, `[ราชินีแห่งคำลวง] ยูนิตศัตรูทุกตัวรับแทนไม่ได้ในเทิร์นนี้!`);
  } else if (def.id === 'ill-tragedy-troupe') {
    if (leaderHasName(p, 'Illusia') && p.leader.excarded) {
      drawCards(state, player, 1);
      addLog(state, `[คณะละครโศก] Leader Illusia อยู่ในสภาพ Excard → จั่ว 1 ใบ และ Invoke(1)!`);
      invokeDamage(state, player, 1);
    }
  } else if (def.id === 'krov-recruit') {
    if (myUnits.length >= 3) {
      drawCards(state, player, 1);
      addLog(state, `[ทหารใหม่ผู้กล้า] มียูนิต 3 ตัวขึ้นไป → จั่ว 1 ใบ`);
    }
  } else if (def.id === 'krov-trumpeter' && myUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[คนเป่าแตร] เลือกยูนิตของเรา 1 ตัว พลัง +2 จนจบเทิร์น',
      targets: myUnits.map((s) => ({ owner: player, slot: s })),
      effectKey: 'trumpeter_buff',
    };
  } else if (def.id === 'krov-instructor') {
    promptSummonTokens(state, player, 1);
  } else if (def.id === 'krov-savior-bearer') {
    for (const s of ALL_SLOTS) {
      const u = p.board[s];
      if (isUnitCard(u) && getCardDef(u!.defId).cost < 4) {
        u!.tempPowerMod += 1;
      }
    }
    addLog(state, `[ผู้ถือธงแห่งการกอบกู้] ยูนิตCostต่ำกว่า 4 ทุกตัวพลัง +1 จนจบเทิร์น!`);
  } else if (def.id === 'vera-walking-bones' && fromGrave) {
    inst.tempPowerMod += 3;
    addLog(state, `[กระดูกเดินได้] ลงสนามจากสุสาน → พลัง +3 จนจบเทิร์น!`);
  } else if (def.id === 'vera-risen-knight' && fromGrave) {
    inst.untilNextTurnPowerMod = (inst.untilNextTurnPowerMod ?? 0) + 2;
    inst.untilNextTurnHpMod = (inst.untilNextTurnHpMod ?? 0) + 2;
    addLog(state, `[ซากอัศวินคืนชีพ] ลงสนามจากสุสาน → พลังและเลือด +2 จนจบเทิร์นศัตรูถัดไป!`);
  } else if (def.id === 'vera-soul-thrall') {
    const milled = millCards(state, player, 2);
    if (milled.length > 0) {
      addLog(
        state,
        `[ทาสวิญญาณ] ส่งหัวกอง ${milled.length} ใบลงสุสาน (${milled.map((c) => getCardDef(c.defId).name).join(', ')})`
      );
    }
  } else if (def.id === 'vera-gravedigger') {
    const graveUnits = p.graveyard.filter((c) => getCardDef(c.defId).kind === 'unit');
    if (graveUnits.length > 0) {
      state.pendingChoice = {
        type: 'choose_grave_spell',
        actor: player,
        prompt: '[ผู้ขุดหลุมศพ] เลือกยูนิต 1 ใบจากสุสานขึ้นมือ',
        cardUids: graveUnits.map((c) => c.uid),
        purpose: 'grave_to_hand',
      };
    }
  } else if (def.id === 'alice-clock-rabbit') {
    const gained = gainSoul(state, player, 1);
    addLog(state, `[กระต่ายนาฬิกา] ได้ Soul +${gained} (พูล Soul: ${p.soulPool})`);
  } else if (def.id === 'alice-tea-guest') {
    if (p.soulPool >= 3) {
      drawCards(state, player, 1);
      addLog(state, `[แขกงานน้ำชา] เหลือ Soul ${p.soulPool} → จั่ว 1 ใบ`);
    }
  } else if (def.id === 'alice-card-soldier') {
    promptSummonTokens(state, player, 1, 'token-playing-card');
  } else if (def.id === 'alice-dream-keeper') {
    if (p.leader.excarded) {
      drawCards(state, player, 1);
      addLog(state, `[ผู้เฝ้าความฝัน] Leader Alice อยู่ในสภาพ Excard → จั่ว 1 ใบ`);
    }
  } else if (def.id === 'alice-queen-hearts') {
    const others = myUnits.filter((s) => s !== slot);
    if (others.length > 0 && oppUnits.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[ราชินีโพแดง] เลือกยูนิตของเรา 1 ตัวส่งลงสุสาน เพื่อทำลายยูนิตศัตรู 1 ตัว (ข้ามได้)',
        targets: others.map((s) => ({ owner: player, slot: s })),
        effectKey: 'alice_queen_sacrifice',
        canSkip: true,
      };
    }
  } else if (def.id === 'silas-raven') {
    const top = state.players[opp].deck[0];
    if (top) {
      state.pendingChoice = {
        type: 'choose_revealed_order',
        actor: player,
        prompt: `[อีกาสอดแนม] การ์ดหัวกองศัตรูคือ "${getCardDef(top.defId).name}" — วางไว้ที่เดิมหรือใต้กอง?`,
        card: top,
        deckOwner: opp,
      };
    }
  } else if (def.id === 'mer-acolyte') {
    corrode(state, opp, 1, 'สาวกสามเหลี่ยม');
  } else if (def.id === 'mer-scribe' && (p.cost3SpellsThisTurn ?? 0) > 0) {
    drawCards(state, player, 1);
    addLog(state, `[ผู้จดคำทำนาย] เทิร์นนี้เล่นเวท Cost 3 แล้ว → จั่ว 1 ใบ`);
  } else if (def.id === 'mer-warden') {
    state.players[opp].soulDrained = true;
    addLog(state, `[ผู้เฝ้าแท่นบูชา] รีดพลัง → ${state.players[opp].name} ได้ Soul ครั้งแรกในเทิร์นหน้าน้อยลง 1`);
  } else if (def.id === 'silas-poisoner') {
    plantPoison(state, opp, 'นักปรุงพิษ');
  } else if (def.id === 'silas-soul-sealer') {
    sealDamage(state, opp, 'ผู้ผนึกวิญญาณ');
  } else if (def.id === 'silas-nameless') {
    corrode(state, opp, 3, 'เจ้าแห่งคมมีดไร้นาม');
    if (state.players[opp].exile.length >= 8 && oppUnits.length > 0) {
      const victim = oppUnits.reduce((a, b) =>
        getEffectivePower(state, opp, b) > getEffectivePower(state, opp, a) ? b : a
      );
      const victimName = getCardDef(state.players[opp].board[victim]!.defId).name;
      destroyBoardCard(state, opp, victim);
      addLog(state, `[เจ้าแห่งคมมีดไร้นาม] ทำลาย "${victimName}" ลงสุสาน!`);
    }
  } else if (def.id === 'vera-calamity-fiend') {
    if (isFalsion(p)) {
      addLog(state, `[อสูรหายนะ] อยู่ในสถานะ Falsion → Invoke(2)!`);
      invokeDamage(state, player, 2);
    }
  }
}

function resolveSpellCast(state: GameState, player: PlayerId, inst: CardInstance): void {
  const p = state.players[player];
  const opp = opponentOf(player);
  const def = getCardDef(inst.defId);
  const previousSpells = p.spellsCastThisTurn;
  p.spellsCastThisTurn += def.id === 'ill-double-act' ? 2 : 1;

  addLog(state, `${p.name} ร่ายเวท "${def.name}" (ร่ายเวทเทิร์นนี้ ${p.spellsCastThisTurn} ใบ)`);
  if (isCost3Spell(def.id)) {
    p.cost3SpellsThisTurn = (p.cost3SpellsThisTurn ?? 0) + 1;
    for (const s of ALL_SLOTS) {
      const u = p.board[s];
      if (u?.defId === 'mer-candle' && leaderKeywordMet(p, u.defId)) u.tempPowerMod += 1;
    }
  }
  onMermudaSpell(state, player, def.id);

  // Trigger passive "when we cast a spell" effects
  // 1. เด็กฝึกมายากล (+1 power)
  for (const s of ALL_SLOTS) {
    const u = p.board[s];
    if (u && u.defId === 'ill-apprentice') {
      u.tempPowerMod += 1;
    }
  }
  // 2. หอคอยแห่งภาพลวง (first spell each turn -> +1 Soul)
  if (!p.towerSoulUsedThisTurn) {
    const hasTower = ALL_SLOTS.some((s) => p.board[s]?.defId === 'ill-tower');
    if (hasTower) {
      p.towerSoulUsedThisTurn = true;
      const gained = gainSoul(state, player, 1);
      addLog(state, `[หอคอยแห่งภาพลวง] ร่ายเวทครั้งแรกของเทิร์น → ได้ Soul +${gained}`);
    }
  }

  // Main spell effect
  const allUnits: Array<{ owner: PlayerId; slot: SlotKey }> = [
    ...getUnitSlots(p).map((slot) => ({ owner: player, slot })),
    ...getUnitSlots(state.players[opp]).map((slot) => ({ owner: opp, slot })),
  ];
  const myUnits = getUnitSlots(p).map((slot) => ({ owner: player, slot }));
  const oppUnits = getUnitSlots(state.players[opp]).map((slot) => ({ owner: opp, slot }));

  if (def.id === 'ill-whisper') {
    if (p.deck.length > 0) {
      const top = p.deck[0];
      state.pendingChoice = {
        type: 'choose_revealed_order',
        actor: player,
        prompt: `[กระซิบชะตา] การ์ดหัวกองคือ "${getCardDef(top.defId).name}" — วางบนสุดหรือใต้กอง?`,
        card: top,
      };
    }
  } else if (def.id === 'ill-glint' && allUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[ประกายลวงตา] เลือกยูนิต 1 ตัว พลัง -3 จนจบเทิร์น',
      targets: allUnits,
      effectKey: 'glint_debuff',
    };
  } else if (def.id === 'ill-double-act' && oppUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[กลซ้อนกล] เลือกยูนิตศัตรู 1 ตัว พลัง -3 จนจบเทิร์น',
      targets: oppUnits,
      effectKey: 'glint_debuff',
    };
  } else if (def.id === 'ill-grand-illusion') {
    const dmg = p.leader.excarded ? 5 : 3;
    const fallen: string[] = [];
    for (const t of oppUnits) {
      const u = state.players[t.owner].board[t.slot]!;
      if (getCurrentHp(state, t.owner, t.slot) <= dmg) {
        fallen.push(getCardDef(u.defId).name);
        destroyBoardCard(state, t.owner, t.slot);
      } else {
        u.damageTaken += dmg;
      }
    }
    addLog(state, `[มหามายากล] ทำดาเมจ ${dmg} ใส่ยูนิตศัตรูทุกตัว${fallen.length > 0 ? ` → ทำลาย ${fallen.join(', ')}` : ''}!`);
  } else if (def.id === 'ill-mist' && myUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[ม่านหมอก] เลือกยูนิตเรา 1 ตัว เลือด +4 จนถึงเริ่มเทิร์นถัดไปของเรา',
      targets: myUnits,
      effectKey: 'mist_buff',
    };
  } else if (def.id === 'ill-tome-secret') {
    const count = previousSpells > 0 ? 2 : 1;
    drawCards(state, player, count);
    addLog(state, `[ความลับในคัมภีร์] จั่วการ์ด ${count} ใบ`);
  } else if (def.id === 'ill-forked-tongue' && oppUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[คำสาปลิ้นสองแฉก] เลือกยูนิตศัตรู 1 ตัว รับแทนไม่ได้ และพลัง -2 จนจบเทิร์น',
      targets: oppUnits,
      effectKey: 'forked_tongue',
    };
  } else if (def.id === 'ill-bolt') {
    const eligible = oppUnits.filter((t) => getCurrentHp(state, t.owner, t.slot) <= 4);
    if (eligible.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[กระสุนมายา] เลือกทำลายยูนิตศัตรูที่มีเลือด 4 หรือน้อยกว่า',
        targets: eligible,
        effectKey: 'illusion_bolt',
      };
    } else {
      addLog(state, `[กระสุนมายา] ไม่มียูนิตศัตรูที่มีเลือด 4 หรือน้อยกว่า`);
    }
  } else if (def.id === 'krov-raise-shield' && myUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[ตั้งโล่!] เลือกยูนิตของเรา 1 ตัว เลือด +3 จนจบเทิร์น',
      targets: myUnits,
      effectKey: 'raise_shield',
    };
  } else if (def.id === 'krov-all-out') {
    for (const s of ALL_SLOTS) {
      const u = p.board[s];
      if (isUnitCard(u) && getCardDef(u!.defId).cost < 4) {
        u!.tempPowerMod += 1;
      }
    }
    addLog(state, `[บุกพร้อมกัน] ยูนิตCostต่ำกว่า 4 ทุกตัวพลัง +1 จนจบเทิร์น!`);
  } else if (def.id === 'krov-reinforce') {
    promptSummonTokens(state, player, 2);
  } else if (def.id === 'krov-full-assault') {
    let bpBoosted = 0;
    let powerBoosted = 0;
    for (const s of FRONT_SLOTS) {
      const u = p.board[s];
      if (isUnitCard(u)) {
        if (getEffectiveBp(state, player, s) === 1) {
          u!.tempBpMod += 1;
          bpBoosted += 1;
        }
        u!.tempPowerMod += 2;
        powerBoosted += 1;
      }
    }
    addLog(
      state,
      `[คำสั่งจู่โจมเต็มกำลัง] ยูนิตแถวหน้า ${powerBoosted} ตัวพลัง +2${bpBoosted > 0 ? ` และเพิ่ม BP เป็น 2 ให้ ${bpBoosted} ตัว` : ''} จนจบเทิร์น!`
    );
  } else if (def.id === 'alice-afternoon-tea') {
    drawCards(state, player, 1);
    const gained = gainSoul(state, player, 1);
    addLog(state, `[น้ำชายามบ่าย] จั่ว 1 ใบ และได้ Soul +${gained} (พูล Soul: ${p.soulPool})`);
  } else if (def.id === 'alice-drink-me' && myUnits.length > 0) {
    state.pendingChoice = {
      type: 'choose_unit',
      actor: player,
      prompt: '[ดื่มฉันสิ] เลือกยูนิตของเรา 1 ตัว เลือด +3 จนจบเทิร์น (โทเคน: พลัง +3 ด้วย)',
      targets: myUnits,
      effectKey: 'alice_drink',
    };
  } else if (def.id === 'alice-wake-up') {
    if (myUnits.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[ตื่นจากฝัน] เลือกยูนิตของเรา 1 ตัวส่งลงสุสาน (พลัง 5 ขึ้นไป จั่ว 2 ใบ)',
        targets: myUnits,
        effectKey: 'alice_wake',
      };
    } else {
      addLog(state, `[ตื่นจากฝัน] ไม่มียูนิตฝั่งเราให้ปลุก`);
    }
  } else if (def.id === 'alice-rabbit-hole') {
    const opened = millCards(state, player, 3).filter((c) => !getCardDef(c.defId).isTokenSpell);
    addLog(state, `[โพรงกระต่าย] เปิดหัวกอง: ${opened.map((c) => getCardDef(c.defId).name).join(', ')}`);
    if (opened.length > 0 && state.winner === null) {
      state.pendingChoice = {
        type: 'choose_grave_spell',
        actor: player,
        prompt: '[โพรงกระต่าย] เลือกการ์ด 1 ใบขึ้นมือ ที่เหลืออยู่ในสุสาน',
        cardUids: opened.map((c) => c.uid),
        purpose: 'grave_to_hand',
      };
    }
  } else if (def.id === 'alice-eternal-slumber') {
    const eligible = oppUnits.filter((t) => getCurrentHp(state, t.owner, t.slot) <= p.soulPool);
    if (eligible.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: `[นิทรานิรันดร์] เลือกทำลายยูนิตศัตรูที่มีเลือด ${p.soulPool} หรือน้อยกว่า`,
        targets: eligible,
        effectKey: 'alice_slumber',
      };
    } else {
      addLog(state, `[นิทรานิรันดร์] ไม่มียูนิตศัตรูที่มีเลือด ${p.soulPool} หรือน้อยกว่า`);
    }
  } else if (def.id === 'silas-acid') {
    corrode(state, opp, 3, 'น้ำกรดกัดตำรา');
    drawCards(state, player, 1);
  } else if (def.id === 'silas-backdoor') {
    const back = myUnits.filter((t) => isBackSlot(t.slot));
    if (back.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[ลอบเข้าข้างหลัง] เลือกยูนิตแถวหลังของเรา 1 ตัว การโจมตีในเทิร์นนี้รับแทนไม่ได้',
        targets: back,
        effectKey: 'silas_backdoor',
      };
    } else {
      addLog(state, `[ลอบเข้าข้างหลัง] ไม่มียูนิตแถวหลังของเรา`);
    }
  } else if (def.id === 'silas-vanish') {
    const c = state.combat;
    if (c && c.attackerOwner === opp) {
      c.tempAttackPowerMod -= 2;
      addLog(state, `[หายตัวในเงา] ผู้โจมตีพลัง -2!`);
    }
    // A unit in the middle of its own attack cannot slip away
    const movable = myUnits.filter(
      (t) => !(c && c.attackerOwner === player && (c.attackerSlot === t.slot || c.syncSlot === t.slot))
    );
    if (movable.length > 0 && getEmptySlots(p).length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[หายตัวในเงา] เลือกยูนิตของเรา 1 ตัวที่จะย้ายไปช่องว่าง (ข้ามได้)',
        targets: movable,
        effectKey: 'silas_vanish',
        canSkip: true,
      };
    }
  } else if (def.id === 'silas-contract') {
    const limit = state.players[opp].exile.length >= 6 ? 5 : 3;
    const eligible = oppUnits.filter((t) => getCurrentHp(state, t.owner, t.slot) <= limit);
    if (eligible.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: `[สัญญาฆ่า] เลือกทำลายยูนิตศัตรู 1 ตัวที่เลือด ${limit} หรือน้อยกว่า`,
        targets: eligible,
        effectKey: 'silas_contract',
      };
    } else {
      addLog(state, `[สัญญาฆ่า] ไม่มียูนิตศัตรูที่เลือด ${limit} หรือน้อยกว่า`);
    }
  } else if (def.id === 'vera-price-of-power') {
    addLog(state, `[ราคาแห่งพลัง] ดาเมจเช็คตัวเอง 1 ครั้ง แล้วจั่วการ์ด 2 ใบ!`);
    performDamageChecks(state, player, 1, 2, true);
  } else if (def.id === 'vera-rend') {
    if (myUnits.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[ฉีกกระชาก] เลือกยูนิตของเรา 1 ตัวที่จะส่งลงสุสาน (ทำลายศัตรูที่เลือดไม่เกินพลังตัวนั้น)',
        targets: myUnits,
        effectKey: 'vera_rend_sacrifice',
      };
    } else {
      addLog(state, `[ฉีกกระชาก] ไม่มียูนิตฝั่งเราให้สังเวย`);
    }
  } else if (def.id === 'vera-open-grave') {
    const milled = millCards(state, player, 3);
    const milledUnits = milled.filter((c) => getCardDef(c.defId).kind === 'unit');
    addLog(
      state,
      `[หลุมฝังศพเปิด] ส่งหัวกอง ${milled.length} ใบลงสุสาน (${milled.map((c) => getCardDef(c.defId).name).join(', ')})`
    );
    if (milledUnits.length === 1) {
      const idx = p.graveyard.findIndex((c) => c.uid === milledUnits[0].uid);
      if (idx !== -1) {
        const [picked] = p.graveyard.splice(idx, 1);
        p.hand.push(picked);
        addLog(state, `[หลุมฝังศพเปิด] นำ "${getCardDef(picked.defId).name}" ขึ้นมือ!`);
      }
    } else if (milledUnits.length > 1) {
      state.pendingChoice = {
        type: 'choose_grave_spell',
        actor: player,
        prompt: '[หลุมฝังศพเปิด] เลือกยูนิต 1 ใบจากการ์ดที่เพิ่งส่งลงสุสานขึ้นมือ',
        cardUids: milledUnits.map((c) => c.uid),
        purpose: 'grave_to_hand',
      };
    } else {
      addLog(state, `[หลุมฝังศพเปิด] ไม่มียูนิตใน 3 ใบที่ส่งลงสุสาน`);
    }
  } else if (def.id === 'token-mer-see') {
    drawCards(state, player, 1);
    addLog(state, `[ปราชญ์ผู้เห็น] จั่ว 1 ใบ`);
  } else if (def.id === 'token-mer-devour') {
    corrode(state, opp, 2, 'ปราชญ์ผู้กลืน');
  } else if (def.id === 'token-mer-step') {
    if (getEmptySlots(p).length === 0) addLog(state, `[ปราชญ์ผู้ก้าวออก] ไม่มีช่องว่างให้ร่างแยก`);
    promptSummonTokens(state, player, 1, 'token-mer-clone');
  } else if (def.id === 'mer-omen') {
    const opened = p.deck.splice(0, 3);
    const found = opened.find((c) => isCost3Spell(c.defId));
    if (found) p.hand.push(found);
    p.deck.push(...opened.filter((c) => c !== found));
    addLog(state, found ? `[ลางร้าย] เจอ "${getCardDef(found.defId).name}" ขึ้นมือ` : `[ลางร้าย] ไม่เจอเวท Cost 3 ใน 3 ใบ`);
  } else if (def.id === 'mer-verdict') {
    const eligible = oppUnits.filter((t) => getCurrentHp(state, t.owner, t.slot) <= 4);
    if (eligible.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[คำพิพากษาแห่งสามเหลี่ยม] เลือกทำลายยูนิตศัตรูที่เลือดเหลือไม่เกิน 4',
        targets: eligible,
        effectKey: 'mer_verdict',
      };
    } else {
      addLog(state, `[คำพิพากษาแห่งสามเหลี่ยม] ไม่มียูนิตศัตรูที่เลือดเหลือไม่เกิน 4`);
    }
  } else if (def.id === 'mer-collapse') {
    const oppP = state.players[opp];
    for (const s of FRONT_SLOTS) {
      const u = oppP.board[s];
      if (!isUnitCard(u)) continue;
      const name = getCardDef(u!.defId).name;
      if (getCurrentHp(state, opp, s) <= 3) {
        destroyBoardCard(state, opp, s);
        addLog(state, `[ทลายแนวหน้า] ทำดาเมจ 3 ใส่ ${name} → ถูกทำลาย!`);
      } else {
        u!.damageTaken += 3;
        addLog(state, `[ทลายแนวหน้า] ทำดาเมจ 3 ใส่ ${name}`);
      }
    }
  } else if (def.id === 'mer-abyss') {
    const gone = corrode(state, opp, 3, 'ประตูสู่ห้วงล่มสลาย');
    if (gone.some((c) => getCardDef(c.defId).cost === 3 && getCardDef(c.defId).kind !== 'trigger')) {
      drawCards(state, player, 1);
      addLog(state, `[ประตูสู่ห้วงล่มสลาย] กลืนการ์ด Cost 3 → จั่ว 1 ใบ`);
    }
  } else if (def.id === 'mer-leak') {
    state.players[opp].soulDrained = true;
    addLog(state, `[รอยรั่วแห่งวิญญาณ] รีดพลัง → ${state.players[opp].name} ได้ Soul ครั้งแรกในเทิร์นหน้าน้อยลง 1`);
    sealDamage(state, opp, 'รอยรั่วแห่งวิญญาณ');
  } else if (def.id === 'mer-drops') {
    plantPoison(state, opp, 'พิษสามหยด');
    corrode(state, opp, 2, 'พิษสามหยด');
  } else if (def.id === 'mer-chant') {
    const order = ['mer-verdict', 'mer-collapse', 'mer-abyss', 'mer-drops', 'mer-leak'];
    const pool = p.graveyard.filter((c) => isCost3Spell(c.defId) && c.uid !== inst.uid && c.defId !== 'mer-chant');
    pool.sort((a, b) => {
      const rank = (id: string) => (order.indexOf(id) === -1 ? 99 : order.indexOf(id));
      return rank(a.defId) - rank(b.defId);
    });
    const back = pool.find((c) => c.defId !== 'mer-verdict' || oppUnits.length > 0) ?? pool[0];
    if (back) {
      p.graveyard = p.graveyard.filter((c) => c.uid !== back.uid);
      p.hand.push(back);
      addLog(state, `[บทสวดซ้ำของสาวก] นำ "${getCardDef(back.defId).name}" จากสุสานขึ้นมือ`);
    } else {
      addLog(state, `[บทสวดซ้ำของสาวก] ไม่มีเวท Cost 3 ใบอื่นในสุสาน`);
    }
  } else if (def.id === 'token-ill-spark') {
    if (oppUnits.length === 1) {
      const only = oppUnits[0];
      const u = state.players[only.owner].board[only.slot]!;
      const uName = getCardDef(u.defId).name;
      const hp = getCurrentHp(state, only.owner, only.slot);
      if (2 >= hp) {
        destroyBoardCard(state, only.owner, only.slot);
        addLog(state, `[ประกายเวทลวงตา] ทำดาเมจ 2 ใส่ ${uName} → ถูกทำลายลงสุสาน!`);
      } else {
        u.damageTaken += 2;
        addLog(state, `[ประกายเวทลวงตา] ทำดาเมจ 2 ใส่ ${uName} (เหลือเลือด ${hp - 2})`);
      }
    } else if (oppUnits.length > 1) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[ประกายเวทลวงตา] เลือกยูนิตศัตรู 1 ตัว ทำดาเมจ 2 หน่วย',
        targets: oppUnits,
        effectKey: 'ill_spark_damage',
      };
    } else {
      addLog(state, `[ประกายเวทลวงตา] ไม่มียูนิตศัตรูบนสนาม (นับเป็นเวท 1 ใบ)`);
    }
  } else if (def.id === 'vera-revive-ritual') {
    const empty = getEmptySlots(p);
    const candidates = p.graveyard.filter((c) => {
      const d = getCardDef(c.defId);
      return d.kind === 'unit' && d.cost <= 3;
    });
    if (empty.length === 0) {
      addLog(state, `[พิธีปลุกศพ] ไม่มีช่องว่างบนสนาม`);
    } else if (candidates.length === 0) {
      addLog(state, `[พิธีปลุกศพ] ไม่มียูนิต Cost 3 หรือต่ำกว่าในสุสาน`);
    } else if (candidates.length === 1) {
      promptReviveIntoSlot(state, player, candidates[0].uid);
    } else {
      state.pendingChoice = {
        type: 'choose_grave_spell',
        actor: player,
        prompt: '[พิธีปลุกศพ] เลือกยูนิต Cost 3 หรือต่ำกว่า 1 ตัวจากสุสานลงช่องว่าง',
        cardUids: candidates.map((c) => c.uid),
        purpose: 'revive_unit',
      };
    }
  }

  // Illusia Excard [ภาพหลอน]: ทุกครั้งที่ร่ายเวท ยูนิตศัตรู 1 ตัวพลัง -2 (if no pendingChoice blocking, prompt now; else auto-apply to strongest enemy)
  // (the spell itself may already have destroyed some of them)
  const standing = oppUnits.filter((t) => isUnitCard(state.players[t.owner].board[t.slot]));
  if (p.leader.defId === 'leader-illusia' && p.leader.excarded && standing.length > 0) {
    if (!state.pendingChoice) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: player,
        prompt: '[ภาพหลอน] เลือกยูนิตศัตรู 1 ตัว พลัง -2 จนจบเทิร์น',
        targets: standing,
        effectKey: 'illusia_ex_hallucination',
      };
    } else {
      // Apply to first enemy unit automatically if spell itself already opened a targeting prompt
      const first = standing[0];
      state.players[first.owner].board[first.slot]!.tempPowerMod -= 2;
      addLog(
        state,
        `[ภาพหลอน] ลดพลัง ${getCardDef(state.players[first.owner].board[first.slot]!.defId).name} -2`
      );
    }
  }
}

// ===== COMBAT =====

export function declareAttack(
  state: GameState,
  attackerOwner: PlayerId,
  attackerSlot: SlotKey | 'leader',
  targetSlot: SlotKey | 'leader',
  useSynchronize: boolean
): void {
  if (!canAttackWith(state, attackerOwner, attackerSlot)) return;
  const validTargets = getValidAttackTargets(state, attackerOwner, attackerSlot);
  if (!validTargets.includes(targetSlot)) return;

  const p = state.players[attackerOwner];
  const opp = opponentOf(attackerOwner);

  // Rest attacker (Leader Vera does not rest sideways; its power resets to 0 after combat)
  if (attackerSlot !== 'leader') {
    p.board[attackerSlot]!.rested = true;
  }

  // Optional Synchronize
  let syncSlot: BackSlotKey | null = null;
  if (useSynchronize) {
    const validSync = getValidSyncSlot(state, attackerOwner, attackerSlot);
    if (validSync) {
      syncSlot = validSync;
      p.board[validSync]!.rested = true;
    }
  }

  // Counts the attacker itself; a Synchronize partner did not attack
  if (attackerSlot !== 'leader') {
    if (isBackSlot(attackerSlot)) p.backAttackedThisTurn = true;
    else p.frontAttackedThisTurn = true;
  }

  let bonusBp = 0;
  const attackerName =
    attackerSlot === 'leader'
      ? p.leader.excarded
        ? getCardDef(p.leader.defId).exName!
        : getCardDef(p.leader.defId).name
      : getCardDef(p.board[attackerSlot]!.defId).name;

  // On-attack: ทหารม้าสีเงิน (if Synchronized and BP < 2 -> set BP to 2)
  if (attackerSlot !== 'leader' && p.board[attackerSlot]?.defId === 'krov-cavalry' && syncSlot) {
    const currentBp = getEffectiveBp(state, attackerOwner, attackerSlot);
    if (currentBp < 2) {
      bonusBp += 2 - currentBp;
      addLog(state, `[ทหารม้าสีเงิน] มี Synchronize → BP กลายเป็น 2!`);
    }
  }

  state.combat = {
    attackerOwner,
    attackerSlot,
    syncSlot,
    targetOwner: opp,
    targetSlot,
    unblockableSlots: [],
    tempAttackPowerMod: backAttackBonus(p, attackerSlot),
    bonusBp,
  };
  const attacker = attackerSlot === 'leader' ? null : p.board[attackerSlot];
  if (attacker && attackerSlot !== 'leader') {
    if (isBackSlot(attackerSlot)) {
      if (attacker.defId === 'silas-executioner') state.combat.bonusBp += 1;
      if (attacker.defId === 'silas-shadow-archer') {
        state.combat.unblockableSlots.push(getFrontSlotForBack(attackerSlot));
      }
    } else if (attacker.defId === 'silas-pathfinder') {
      const behind = p.board[getBackSlotForFront(attackerSlot as FrontSlotKey)];
      if (isUnitCard(behind)) {
        behind!.tempPowerMod += 2;
        addLog(state, `[ผู้เปิดทาง] ${getCardDef(behind!.defId).name} พลัง +2 จนจบเทิร์น`);
      }
    }
    if (attacker.unblockableThisTurn) state.combat.unblockableSlots.push(...FRONT_SLOTS);
  }

  const targetName =
    targetSlot === 'leader'
      ? `Leader ${state.players[opp].name}`
      : getCardDef(state.players[opp].board[targetSlot]!.defId).name;
  const syncText = syncSlot ? ` + Synchronize(${getCardDef(p.board[syncSlot]!.defId).name})` : '';
  const stats = getPendingAttackStats(state);
  addLog(
    state,
    `⚔ ${attackerName}${syncText} โจมตี ${targetName}! (พลัง ${stats.power} · BP ${stats.bp})`
  );

  // On-attack: นักต้มตุ๋นริมทาง
  if (attackerSlot !== 'leader' && p.board[attackerSlot]?.defId === 'ill-conman') {
    const oppFrontUnits = FRONT_SLOTS.filter((s) => isUnitCard(state.players[opp].board[s]));
    if (oppFrontUnits.length > 0) {
      state.pendingChoice = {
        type: 'choose_unit',
        actor: attackerOwner,
        prompt: '[นักต้มตุ๋นริมทาง] เลือกยูนิตศัตรู 1 ตัว ห้ามรับแทนการโจมตีนี้',
        targets: oppFrontUnits.map((slot) => ({ owner: opp, slot })),
        effectKey: 'conman_unblockable',
      };
    }
  }
}

export function resolveCombat(state: GameState, interceptSlot: FrontSlotKey | null): void {
  if (!state.combat || state.pendingChoice !== null || state.winner !== null) return;
  const c = state.combat;
  const defender = state.players[c.targetOwner];

  // Validate intercept
  if (interceptSlot !== null) {
    const valid = getValidInterceptors(state);
    if (!valid.includes(interceptSlot)) return;
    const interceptor = defender.board[interceptSlot]!;
    interceptor.interceptsUsedThisTurn += 1;

    const intDef = getCardDef(interceptor.defId);
    addLog(state, `🛡 ${intDef.name} รับแทนการโจมตีให้ Leader!`);

    // On-intercept: ภูตกระจก (ผู้โจมตีพลัง -2)
    if (interceptor.defId === 'ill-mirror-fae') {
      c.tempAttackPowerMod -= 2;
      addLog(state, `[ภูตกระจก] ลดพลังผู้โจมตี -2!`);
    }

    // On-intercept: Krov Lans Excard [กำแพงเงิน] (1 ครั้ง/เทิร์นศัตรู) cost < 4 -> เลือด +3
    let combatTempHp = 0;
    if (
      defender.leader.defId === 'leader-krov' &&
      defender.leader.excarded &&
      !defender.leader.exShieldUsedThisTurn &&
      intDef.cost < 4
    ) {
      defender.leader.exShieldUsedThisTurn = true;
      combatTempHp = 3;
      addLog(state, `[กำแพงเงิน] ${intDef.name} เลือด +3 จนจบการต่อสู้!`);
    }

    const { power, bp } = getPendingAttackStats(state);
    const intHp = getCurrentHp(state, c.targetOwner, interceptSlot) + combatTempHp;

    // Keyword "สวนกลับ" (Counter): capture interceptor's power before resolution
    const counterPower = hasKeyword(interceptor, 'counter')
      ? getEffectivePower(state, c.targetOwner, interceptSlot)
      : 0;

    const applyCounterStrike = () => {
      if (counterPower <= 0 || c.attackerSlot === 'leader') return;
      const attackerInst = state.players[c.attackerOwner].board[c.attackerSlot];
      if (!attackerInst || !isUnitCard(attackerInst)) return;
      const atkDef = getCardDef(attackerInst.defId);
      const atkHp = getCurrentHp(state, c.attackerOwner, c.attackerSlot);
      if (counterPower >= atkHp) {
        destroyBoardCard(state, c.attackerOwner, c.attackerSlot);
        addLog(
          state,
          `[สวนกลับ] ${intDef.name} สวนกลับพลัง ${counterPower} → ${atkDef.name} ถูกทำลาย!`
        );
      } else {
        attackerInst.damageTaken += counterPower;
        addLog(
          state,
          `[สวนกลับ] ${intDef.name} สวนกลับพลัง ${counterPower} ใส่ ${atkDef.name} (เหลือเลือด ${atkHp - counterPower})`
        );
      }
    };

    if (power < intHp) {
      // Survived!
      const effectiveDamage = Math.max(0, power - combatTempHp);
      interceptor.damageTaken += effectiveDamage;
      addLog(state, `🛡 ${intDef.name} รับได้สำเร็จ! (รับพลัง ${power} / เลือด ${intHp})`);

      // On-survive effects
      if (interceptor.defId === 'krov-spearman') {
        interceptor.nextTurnPowerMod += 1;
        addLog(state, `[พลหอกสีเงิน] รอดชีวิต → พลัง +1 จนจบเทิร์นถัดไป!`);
      } else if (interceptor.defId === 'krov-loyal-knight') {
        drawCards(state, c.targetOwner, 1);
        addLog(state, `[อัศวินเงินผู้ภักดี] รอดชีวิต → จั่วการ์ด 1 ใบ!`);
      }

      applyCounterStrike();
      finishCombat(state);
      return;
    }

    if (power === intHp) {
      // Died, but EXACTLY blocked -> NO pierce!
      destroyBoardCard(state, c.targetOwner, interceptSlot);
      addLog(state, `💥 ${intDef.name} ตาย แต่กันพลังได้พอดี (${power} = ${intHp}) — ไม่ทะลุเข้า Leader!`);
      applyCounterStrike();
      finishCombat(state);
      return;
    }

    // power > intHp -> Died AND pierces through to Leader!
    destroyBoardCard(state, c.targetOwner, interceptSlot);
    addLog(
      state,
      `🔥 ${intDef.name} ตาย และพลังตีเกิน (${power} > ${intHp}) — ทะลุเข้า Leader! เกิดดาเมจเช็ค ${bp} ครั้ง!`
    );
    applyCounterStrike();
    onLeaderHit(state, bp);
    return;
  }

  // No intercept
  const { power, bp } = getPendingAttackStats(state);

  if (c.targetSlot === 'leader') {
    addLog(state, `💥 โจมตีเข้า Leader ${defender.name}! เกิดดาเมจเช็ค ${bp} ครั้ง`);
    onLeaderHit(state, bp);
    return;
  }

  // Target is a board unit or domain
  const targetInst = defender.board[c.targetSlot];
  if (!targetInst) {
    addLog(state, `💨 เป้าหมายหายไปแล้ว การโจมตีพลาด!`);
    finishCombat(state);
    return;
  }
  const targetDef = getCardDef(targetInst.defId);

  if (isDomainCard(targetInst)) {
    destroyBoardCard(state, c.targetOwner, c.targetSlot);
    addLog(state, `💥 Domain "${targetDef.name}" ถูกโจมตีพังทันที!`);
    finishCombat(state);
    return;
  }

  const targetHp = getCurrentHp(state, c.targetOwner, c.targetSlot);
  if (power >= targetHp) {
    destroyBoardCard(state, c.targetOwner, c.targetSlot);
    addLog(state, `💥 ${targetDef.name} ถูกทำลาย! (พลัง ${power} ≥ เลือด ${targetHp})`);
  } else {
    targetInst.damageTaken += power;
    addLog(state, `⚔ ${targetDef.name} รับดาเมจ ${power} (เหลือเลือด ${targetHp - power})`);
  }
  finishCombat(state);
}

function finishCombat(state: GameState): void {
  const c = state.combat;
  state.combat = null;
  if (!c) return;

  // Leader Vera / Veramata does not rest on attack; its stored power resets to 0 after combat finishes
  if (c.attackerSlot === 'leader') {
    state.players[c.attackerOwner].leader.tempPowerMod = 0;
  }

  if (state.winner !== null) return;

  // End-of-Synchronize-attack trigger: Aida นักรบผู้ว่องไว
  if (c.syncSlot) {
    const atkP = state.players[c.attackerOwner];
    const syncInst = atkP.board[c.syncSlot];
    if (syncInst?.defId === 'krov-aida' && leaderHasName(atkP, 'Krov Lans') && atkP.leader.excarded) {
      const oppId = opponentOf(c.attackerOwner);
      const oppP = state.players[oppId];
      const oppBoardSlots = ALL_SLOTS.filter((s) => oppP.board[s] !== null);
      if (oppBoardSlots.length === 0) {
        drawCards(state, c.attackerOwner, 1);
        addLog(state, `[Aida นักรบผู้ว่องไว] ไม่มี Unit/Domain คู่ต่อสู้บนสนาม → จั่วการ์ด 1 ใบ!`);
      } else if (oppBoardSlots.length === 1) {
        const s = oppBoardSlots[0];
        const tName = getCardDef(oppP.board[s]!.defId).name;
        destroyBoardCard(state, oppId, s);
        addLog(state, `[Aida นักรบผู้ว่องไว] ทำลาย "${tName}" บนสนามคู่ต่อสู้!`);
      } else {
        state.pendingChoice = {
          type: 'choose_unit',
          actor: c.attackerOwner,
          prompt: '[Aida นักรบผู้ว่องไว] เลือกทำลาย Unit/Domain ของคู่ต่อสู้ 1 ใบบนสนาม',
          targets: oppBoardSlots.map((s) => ({ owner: oppId, slot: s })),
          effectKey: 'aida_destroy',
        };
      }
    }
  }
}

function performDamageChecks(
  state: GameState,
  targetOwner: PlayerId,
  remaining: number,
  afterDrawCount = 0,
  /** Checks a player makes on themselves don't set off Phenomenons. */
  silent = false
): void {
  if (remaining <= 0 || state.winner !== null) {
    if (afterDrawCount > 0 && state.winner === null) {
      drawCards(state, targetOwner, afterDrawCount);
      addLog(state, `${state.players[targetOwner].name} จั่วการ์ด ${afterDrawCount} ใบ`);
    }
    if (state.combat) {
      finishCombat(state);
    }
    return;
  }
  const p = state.players[targetOwner];
  if (checkDeckOut(state, targetOwner)) {
    state.combat = null;
    return;
  }

  const card = p.deck.shift()!;
  card.faceDown = false;
  p.damage.push(card);
  const def = getCardDef(card.defId);
  addLog(state, `⚡ ดาเมจเช็ค (${p.damage.length}/10): เปิดเจอ "${def.name}"`);

  // Recovery still works as the 10th card and saves the player
  const saved = !silent && def.triggerType === 'Recovery';
  if (p.damage.length >= 10 && !saved) {
    state.winner = opponentOf(targetOwner);
    state.winReason = `${p.name} ได้รับดาเมจครบ 10 ใบ`;
    state.combat = null;
    addLog(state, `🏆 ${state.players[state.winner].name} ชนะ! (${state.winReason})`);
    return;
  }

  let nextRem = remaining - 1;
  if (def.id === 'token-poison') {
    nextRem += 1;
    addLog(state, `[ยาพิษ] พิษกำเริบ → ดาเมจเช็คเพิ่มอีก 1 ครั้ง!`);
  }
  const cont = { targetOwner, remaining: nextRem, afterDrawCount };

  if (def.kind === 'trigger' && silent) {
    addLog(state, `"${def.name}" ไม่ทำงาน เพราะเป็นดาเมจที่ทำใส่ตัวเอง`);
  } else if (def.kind === 'trigger') {
    if (def.triggerType === 'Haunted') {
      addLog(state, `🟣  Phenomenon! (นับเป็น Soul 6 เมื่อ SB)`);
    } else if (def.triggerType === 'Vengeance') {
      if (state.combat) {
        const atkOwner = state.combat.attackerOwner;
        if (state.combat.attackerSlot === 'leader') {
          if (state.combat.syncSlot && state.players[atkOwner].board[state.combat.syncSlot]) {
            const syncName = getCardDef(state.players[atkOwner].board[state.combat.syncSlot]!.defId).name;
            destroyBoardCard(state, atkOwner, state.combat.syncSlot);
            addLog(state, `🔴  Phenomenon! ทำลายตัวที่ Synchronize "${syncName}" ลงสุสาน!`);
          } else {
            addLog(state, `🔴  Phenomenon! (Leader โจมตีโดยไม่มีตัว Synchronize)`);
          }
        } else if (state.players[atkOwner].board[state.combat.attackerSlot]) {
          const atkName = getCardDef(state.players[atkOwner].board[state.combat.attackerSlot]!.defId).name;
          destroyBoardCard(state, atkOwner, state.combat.attackerSlot);
          addLog(state, `🔴  Phenomenon! ทำลายผู้โจมตี "${atkName}" ลงสุสาน!`);
        }
      }
    } else if (def.triggerType === 'Desire') {
      p.desireDraws = (p.desireDraws ?? 0) + 1;
      addLog(state, `🟠 Desire Phenomenon! เฟส Beginning เทิร์นถัดไปของ ${p.name} จะจั่วเพิ่ม ${p.desireDraws} ใบ`);
    } else if (def.triggerType === 'Recovery') {
      const oppDamage = state.players[opponentOf(targetOwner)].damage.length;
      if (p.damage.length >= oppDamage) {
        state.pendingChoice = {
          type: 'choose_heal_damage',
          actor: targetOwner,
          prompt: `🟢 Recovery Phenomenon! เลือกการ์ด 1 ใบในโซนดาเมจลงสุสาน`,
          continueDamageChecks: cont,
        };
        return;
      } else {
        addLog(state, `🟢 Recovery Phenomenon (ไม่ทำงาน เพราะดาเมจเราน้อยกว่าคู่แข่ง)`);
      }
    } else if (def.triggerType === 'Liar') {
      const emptyFront = getEmptySlots(p, FRONT_SLOTS);
      if (emptyFront.length > 0 && p.deck.length > 0) {
        state.pendingChoice = {
          type: 'choose_yes_no',
          actor: targetOwner,
          prompt: `🩷  Phenomenon! เรียกลงแถวหน้าเป็นยูนิต 0/8 แล้วนำหัวกองลงโซนดาเมจแทน (ไม่Phenomenon)?`,
          yesLabel: 'เรียกลงแถวหน้า (0/8)',
          noLabel: 'เก็บไว้ในโซนดาเมจ',
          purpose: 'liar_trigger',
          cardUid: card.uid,
          continueDamageChecks: cont,
        };
        return;
      }
    }
  }

  performDamageChecks(state, targetOwner, nextRem, afterDrawCount, silent);
}

// ===== PENDING CHOICE RESOLUTION =====

export function resolvePendingChoice(
  state: GameState,
  answer: {
    slot?: SlotKey;
    targetOwner?: PlayerId;
    targetSlot?: SlotKey | 'leader';
    cardUid?: string;
    yes?: boolean;
    putOnTop?: boolean;
    drawInstead?: boolean;
    option?: string;
  }
): void {
  const ch = state.pendingChoice;
  if (!ch) return;
  state.pendingChoice = null;

  if (ch.type === 'choose_trigger_discard') {
    completeDiscardForSoul(state, ch.actor, ch.cardUid, !!answer.drawInstead);
    return;
  }

  if (ch.type === 'choose_option') {
    const picked = ch.options.find((o) => o.id === answer.option);
    if (!picked) {
      state.pendingChoice = ch;
      return;
    }
    const { targetOwner, remaining } = ch.continueDamageChecks;
    if (picked.id === 'corrode') corrode(state, targetOwner, 2, 'แปรผัน');
    else if (picked.id === 'poison') plantPoison(state, targetOwner, 'แปรผัน');
    else sealDamage(state, targetOwner, 'แปรผัน');
    performDamageChecks(state, targetOwner, remaining);
    return;
  }

  if (ch.type === 'choose_slot') {
    if (!answer.slot || !ch.allowedSlots.includes(answer.slot)) {
      state.pendingChoice = ch;
      return;
    }
    if (ch.purpose === 'play_card' && ch.cardUid) {
      playCardIntoSlot(state, ch.actor, ch.cardUid, answer.slot);
    } else if (ch.purpose === 'revive_unit' && ch.cardUid) {
      reviveCardIntoSlot(state, ch.actor, ch.cardUid, answer.slot);
    } else if (ch.purpose === 'summon_token') {
      summonTokenInSlot(state, ch.actor, answer.slot, ch.tokenDefId);
      const rem = (ch.remainingTokens ?? 1) - 1;
      if (rem > 0) {
        promptSummonTokens(state, ch.actor, rem, ch.tokenDefId);
      }
    } else if (ch.purpose === 'move_unit' && ch.fromSlot) {
      const board = state.players[ch.actor].board;
      const moved = board[ch.fromSlot];
      if (moved && board[answer.slot] === null) {
        board[answer.slot] = moved;
        board[ch.fromSlot] = null;
        addLog(state, `[หายตัวในเงา] ${getCardDef(moved.defId).name} ย้ายไปช่อง ${answer.slot}`);
      }
    } else if (ch.purpose === 'dream_night') {
      summonDreamToken(state, ch.actor, answer.slot, 'token-dream-doll');
      endTurn(state);
    } else if (ch.purpose === 'dream_come_true') {
      dreamComeTrue(state, ch.actor, answer.slot);
    } else if (ch.purpose === 'summon_liar' && ch.cardUid) {
      const p = state.players[ch.actor];
      const idx = p.damage.findIndex((c) => c.uid === ch.cardUid);
      if (idx !== -1) {
        const [liarCard] = p.damage.splice(idx, 1);
        liarCard.isLiarUnit = true;
        liarCard.rested = false;
        liarCard.damageTaken = 0;
        p.board[answer.slot] = liarCard;
        addLog(state, `🩷 Liar ลงแถวหน้าช่อง ${answer.slot} เป็นยูนิต 0/8!`);
        if (p.deck.length > 0) {
          const replacement = p.deck.shift()!;
          replacement.faceDown = false;
          p.damage.push(replacement);
          addLog(state, `นำหัวกอง "${getCardDef(replacement.defId).name}" ลงโซนดาเมจแทน (ไม่Phenomenon)`);
        }
      }
    }
    if (ch.purpose === 'summon_liar' && ch.continueDamageChecks) {
      performDamageChecks(
        state,
        ch.continueDamageChecks.targetOwner,
        ch.continueDamageChecks.remaining,
        ch.continueDamageChecks.afterDrawCount ?? 0
      );
    }
    return;
  }

  if (ch.type === 'choose_unit') {
    // Only the targets that were offered are legal (online clients could send anything)
    if (!ch.targets.some((t) => t.owner === answer.targetOwner && t.slot === answer.targetSlot)) {
      state.pendingChoice = ch;
      return;
    }
    if (answer.targetOwner === undefined || !answer.targetSlot) return;

    // Special case: Vera [กลืนกิน] feeding Leader Vera directly
    if (ch.effectKey === 'vera_devour_host' && answer.targetSlot === 'leader') {
      const actorP = state.players[ch.actor];
      const foodSlot = ch.extraSlot;
      if (!foodSlot) return;
      const foodInst = actorP.board[foodSlot];
      if (!foodInst) return;
      const foodDefId = foodInst.defId;
      const foodName = getCardDef(foodDefId).name;
      const foodPower = getEffectivePower(state, ch.actor, foodSlot);

      destroyBoardCard(state, ch.actor, foodSlot, 'sacrifice');
      actorP.leader.devourUsedThisTurn = (actorP.leader.devourUsedThisTurn ?? 0) + 1;
      actorP.leader.tempPowerMod = (actorP.leader.tempPowerMod ?? 0) + foodPower;
      const leaderDef = getCardDef(actorP.leader.defId);
      const leaderName = actorP.leader.excarded ? (leaderDef.exName ?? leaderDef.name) : leaderDef.name;
      addLog(
        state,
        `[กลืนกิน] ${leaderName} กลืน "${foodName}" → พลัง +${foodPower} (พลังรวม ${getEffectivePower(state, ch.actor, 'leader')})! (ใช้แล้ว ${actorP.leader.devourUsedThisTurn}/2)`
      );

      if (foodDefId === 'vera-bone-rat') {
        drawCards(state, ch.actor, 1);
        addLog(state, `[ซากหนูกลืนกระดูก] ถูกกลืน → จั่วการ์ด 1 ใบ!`);
      }

      let altarSoul = 0;
      for (const s of ALL_SLOTS) {
        if (actorP.board[s]?.defId === 'vera-demon-altar') {
          altarSoul += 1;
        }
      }
      if (altarSoul > 0) {
        gainSoul(state, ch.actor, altarSoul);
        addLog(state, `[แท่นบูชาอสูร] ได้ Soul +${altarSoul} (พูล Soul: ${actorP.soulPool})`);
      }
      return;
    }

    if (answer.targetSlot === 'leader') return;
    const targetInst = state.players[answer.targetOwner].board[answer.targetSlot];
    if (!targetInst) return;
    const tName = getCardDef(targetInst.defId).name;

    switch (ch.effectKey) {
      case 'shadow_doll_debuff':
        targetInst.tempPowerMod -= 1;
        addLog(state, `[หุ่นเงาลวงตา] ${tName} พลัง -1 จนจบเทิร์น`);
        break;
      case 'conman_unblockable':
        if (state.combat) {
          state.combat.unblockableSlots.push(answer.targetSlot);
          addLog(state, `[นักต้มตุ๋นริมทาง] ${tName} รับแทนการโจมตีนี้ไม่ได้!`);
        }
        break;
      case 'glint_debuff':
        targetInst.tempPowerMod -= 3;
        addLog(state, `${tName} พลัง -3 จนจบเทิร์น`);
        break;
      case 'mist_buff':
        targetInst.untilNextTurnHpMod = (targetInst.untilNextTurnHpMod ?? 0) + 4;
        addLog(state, `[ม่านหมอก] ${tName} เลือด +4 จนถึงเริ่มเทิร์นถัดไปของเรา`);
        break;
      case 'forked_tongue':
        targetInst.cantInterceptThisTurn = true;
        targetInst.tempPowerMod -= 2;
        addLog(state, `[คำสาปลิ้นสองแฉก] ${tName} รับแทนไม่ได้ และพลัง -2 จนจบเทิร์น`);
        break;
      case 'illusion_bolt':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[กระสุนมายา] ทำลาย ${tName} ลงสุสาน!`);
        break;
      case 'ill_phantom_destroy':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[จอมมายาไร้หน้า] ทำลาย ${tName} ลงสุสาน!`);
        break;
      case 'trumpeter_buff':
        targetInst.tempPowerMod += 2;
        addLog(state, `[คนเป่าแตร] ${tName} พลัง +2 จนจบเทิร์น`);
        break;
      case 'raise_shield':
        targetInst.tempHpMod += 3;
        addLog(state, `[ตั้งโล่!] ${tName} เลือด +3 จนจบเทิร์น`);
        break;
      case 'illusia_ex_hallucination':
        targetInst.tempPowerMod -= 2;
        addLog(state, `[ภาพหลอน] ${tName} พลัง -2 จนจบเทิร์น`);
        break;
      case 'krov_ex_stand':
        targetInst.rested = false;
        addLog(state, `[แตรศึก] ${tName} ตั้งขึ้นพร้อมลุยต่อ!`);
        break;
      case 'aida_destroy':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[Aida นักรบผู้ว่องไว] ทำลาย "${tName}" บนสนามคู่ต่อสู้!`);
        break;
      case 'ill_spark_damage': {
        const hp = getCurrentHp(state, answer.targetOwner, answer.targetSlot);
        if (2 >= hp) {
          destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
          addLog(state, `[ประกายเวทลวงตา] ทำดาเมจ 2 ใส่ ${tName} → ถูกทำลายลงสุสาน!`);
        } else {
          targetInst.damageTaken += 2;
          addLog(state, `[ประกายเวทลวงตา] ทำดาเมจ 2 ใส่ ${tName} (เหลือเลือด ${hp - 2})`);
        }
        break;
      }
      case 'vera_giant_destroy':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[ยักษ์ซากศพ] ถูกกลืน → ทำลาย "${tName}" ลงสุสาน!`);
        break;
      case 'vera_devour_food': {
        // [กลืนกิน] feeds Leader Vera ONLY in 1 click!
        const actorP = state.players[ch.actor];
        const foodDefId = targetInst.defId;
        const foodPower = getEffectivePower(state, ch.actor, answer.targetSlot);

        destroyBoardCard(state, ch.actor, answer.targetSlot, 'sacrifice');
        actorP.leader.devourUsedThisTurn = (actorP.leader.devourUsedThisTurn ?? 0) + 1;
        actorP.leader.tempPowerMod = (actorP.leader.tempPowerMod ?? 0) + foodPower;
        const leaderDef = getCardDef(actorP.leader.defId);
        const leaderName = actorP.leader.excarded ? (leaderDef.exName ?? leaderDef.name) : leaderDef.name;
        addLog(
          state,
          `[กลืนกิน] ${leaderName} กลืน "${tName}" → พลัง +${foodPower} (พลังรวม ${getEffectivePower(state, ch.actor, 'leader')})! (ใช้แล้ว ${actorP.leader.devourUsedThisTurn}/2)`
        );

        // แท่นบูชาอสูร (Domain): ทุกครั้งที่ใช้ [กลืนกิน] -> ได้ Soul +1 และ Leader Vera พลัง +1
        let altarCount = 0;
        for (const s of ALL_SLOTS) {
          if (actorP.board[s]?.defId === 'vera-demon-altar') {
            altarCount += 1;
          }
        }
        if (altarCount > 0) {
          gainSoul(state, ch.actor, altarCount);
          actorP.leader.tempPowerMod = (actorP.leader.tempPowerMod ?? 0) + altarCount;
          addLog(
            state,
            `[แท่นบูชาอสูร] ได้ Soul +${altarCount} และ Leader Vera พลัง +${altarCount} (พลังรวม ${getEffectivePower(state, ch.actor, 'leader')})`
          );
        }

        // ซากหนูกลืนกระดูก: เมื่อถูกกลืน -> จั่ว 1 ใบ
        if (foodDefId === 'vera-bone-rat') {
          drawCards(state, ch.actor, 1);
          addLog(state, `[ซากหนูกลืนกระดูก] ถูกกลืน → จั่วการ์ด 1 ใบ!`);
        }

        // อสูรหายนะ: เมื่อถูกกลืน -> Leader Vera พลัง +2 เพิ่ม
        if (foodDefId === 'vera-calamity-fiend') {
          actorP.leader.tempPowerMod = (actorP.leader.tempPowerMod ?? 0) + 2;
          addLog(
            state,
            `[อสูรหายนะ] ถูกกลืน → Leader Vera พลัง +2 เพิ่ม (พลังรวม ${getEffectivePower(state, ch.actor, 'leader')})!`
          );
        }

        // ยักษ์ซากศพ: เมื่อถูกกลืน -> ทำลายยูนิตศัตรู 1 ตัวที่มีเลือด ≤ 4 (หากไม่มี ให้ Leader Vera พลัง +2 เพิ่ม)
        if (foodDefId === 'vera-corpse-giant') {
          const oppId = opponentOf(ch.actor);
          const oppP = state.players[oppId];
          const killable = getUnitSlots(oppP)
            .filter((s) => getCurrentHp(state, oppId, s) <= 4)
            .map((slot) => ({ owner: oppId, slot }));
          if (killable.length === 1) {
            const victim = oppP.board[killable[0].slot]!;
            const vName = getCardDef(victim.defId).name;
            destroyBoardCard(state, oppId, killable[0].slot);
            addLog(state, `[ยักษ์ซากศพ] ถูกกลืน → ทำลาย "${vName}" ลงสุสาน!`);
          } else if (killable.length > 1) {
            state.pendingChoice = {
              type: 'choose_unit',
              actor: ch.actor,
              prompt: '[ยักษ์ซากศพ] เลือกทำลายยูนิตศัตรู 1 ตัวที่มีเลือด ≤ 4',
              targets: killable,
              effectKey: 'vera_giant_destroy',
            };
          } else {
            actorP.leader.tempPowerMod = (actorP.leader.tempPowerMod ?? 0) + 2;
            addLog(
              state,
              `[ยักษ์ซากศพ] ไม่มียูนิตศัตรูเลือด ≤ 4 → Leader Vera พลัง +2 เพิ่ม (พลังรวม ${getEffectivePower(state, ch.actor, 'leader')})!`
            );
          }
        }
        break;
      }
      case 'vera_devour_host': {
        const actorP = state.players[ch.actor];
        const foodSlot = ch.extraSlot;
        if (!foodSlot || foodSlot === answer.targetSlot) break;
        const foodInst = actorP.board[foodSlot];
        if (!foodInst) break;
        const foodDefId = foodInst.defId;
        const foodName = getCardDef(foodDefId).name;
        const foodPower = getEffectivePower(state, ch.actor, foodSlot);

        destroyBoardCard(state, ch.actor, foodSlot, 'sacrifice');
        actorP.leader.devourUsedThisTurn = (actorP.leader.devourUsedThisTurn ?? 0) + 1;
        targetInst.tempPowerMod += foodPower;
        addLog(
          state,
          `[กลืนกิน] ${tName} กลืน "${foodName}" → พลัง +${foodPower} จนจบเทิร์น! (ใช้แล้ว ${actorP.leader.devourUsedThisTurn}/2)`
        );

        // ซากหนูกลืนกระดูก: เมื่อถูกกลืน -> จั่ว 1 ใบ
        if (foodDefId === 'vera-bone-rat') {
          drawCards(state, ch.actor, 1);
          addLog(state, `[ซากหนูกลืนกระดูก] ถูกกลืน → จั่วการ์ด 1 ใบ!`);
        }

        // ยักษ์ซากศพ: เมื่อได้รับพลังจาก [กลืนกิน] -> เลือด +3 จนจบเทิร์น
        if (targetInst.defId === 'vera-corpse-giant') {
          targetInst.tempHpMod += 3;
          addLog(state, `[ยักษ์ซากศพ] ได้รับพลังจาก [กลืนกิน] → เลือด +3 จนจบเทิร์น!`);
        }

        // แท่นบูชาอสูร (Domain): ทุกครั้งที่ใช้ [กลืนกิน] -> ได้ Soul 1
        let altarSoul = 0;
        for (const s of ALL_SLOTS) {
          if (actorP.board[s]?.defId === 'vera-demon-altar') {
            altarSoul += 1;
          }
        }
        if (altarSoul > 0) {
          gainSoul(state, ch.actor, altarSoul);
          addLog(state, `[แท่นบูชาอสูร] ได้ Soul +${altarSoul} (พูล Soul: ${actorP.soulPool})`);
        }
        break;
      }
      case 'vera_rend_sacrifice': {
        const sacPower = getEffectivePower(state, answer.targetOwner, answer.targetSlot);
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot, 'sacrifice');
        addLog(state, `[ฉีกกระชาก] สังเวย "${tName}" (พลัง ${sacPower}) ลงสุสาน!`);
        const oppId = opponentOf(ch.actor);
        const oppP = state.players[oppId];
        const killable = getUnitSlots(oppP)
          .filter((s) => getCurrentHp(state, oppId, s) <= sacPower)
          .map((slot) => ({ owner: oppId, slot }));
        if (killable.length === 1) {
          const victim = oppP.board[killable[0].slot]!;
          const vName = getCardDef(victim.defId).name;
          destroyBoardCard(state, oppId, killable[0].slot);
          addLog(state, `[ฉีกกระชาก] ทำลาย "${vName}" ลงสุสาน!`);
        } else if (killable.length > 1) {
          state.pendingChoice = {
            type: 'choose_unit',
            actor: ch.actor,
            prompt: `[ฉีกกระชาก] เลือกทำลายยูนิตศัตรู 1 ตัวที่มีเลือด ≤ ${sacPower}`,
            targets: killable,
            effectKey: 'vera_rend_target',
          };
        } else {
          addLog(state, `[ฉีกกระชาก] ไม่มียูนิตศัตรูที่มีเลือด ≤ ${sacPower}`);
        }
        break;
      }
      case 'alice_dream_destroy':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[ฝันที่เป็นจริง] ทำลาย "${tName}" ลงสุสาน!`);
        break;
      case 'alice_queen_sacrifice': {
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot, 'sacrifice');
        addLog(state, `[ราชินีโพแดง] สั่งตัดหัว "${tName}"!`);
        const oppId = opponentOf(ch.actor);
        const victims = getUnitSlots(state.players[oppId]).map((slot) => ({ owner: oppId, slot }));
        if (victims.length > 0 && state.winner === null) {
          state.pendingChoice = {
            type: 'choose_unit',
            actor: ch.actor,
            prompt: '[ราชินีโพแดง] เลือกทำลายยูนิตศัตรู 1 ตัว',
            targets: victims,
            effectKey: 'alice_queen_destroy',
          };
        }
        break;
      }
      case 'alice_queen_destroy':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[ราชินีโพแดง] ทำลาย "${tName}" ลงสุสาน!`);
        break;
      case 'alice_drink': {
        targetInst.tempHpMod += 3;
        const isToken = getCardDef(targetInst.defId).kind === 'token';
        if (isToken) targetInst.tempPowerMod += 3;
        addLog(state, `[ดื่มฉันสิ] ${tName} ${isToken ? 'พลังและเลือด' : 'เลือด'} +3 จนจบเทิร์น`);
        break;
      }
      case 'alice_wake': {
        const draw = getEffectivePower(state, answer.targetOwner, answer.targetSlot) >= STRONG_UNIT_POWER ? 2 : 1;
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot, 'sacrifice');
        drawCards(state, ch.actor, draw);
        addLog(state, `[ตื่นจากฝัน] "${tName}" ลงสุสาน → จั่ว ${draw} ใบ`);
        break;
      }
      case 'alice_slumber':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[นิทรานิรันดร์] "${tName}" หลับไปตลอดกาล!`);
        break;
      case 'silas_backdoor':
        targetInst.unblockableThisTurn = true;
        addLog(state, `[ลอบเข้าข้างหลัง] การโจมตีของ ${tName} รับแทนไม่ได้ในเทิร์นนี้!`);
        break;
      case 'silas_vanish':
        state.pendingChoice = {
          type: 'choose_slot',
          actor: ch.actor,
          prompt: `[หายตัวในเงา] เลือกช่องว่างที่จะย้าย "${tName}" ไป`,
          allowedSlots: getEmptySlots(state.players[ch.actor]),
          purpose: 'move_unit',
          fromSlot: answer.targetSlot,
          canSkip: true,
        };
        break;
      case 'mer_verdict':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[คำพิพากษาแห่งสามเหลี่ยม] ทำลาย "${tName}" ลงสุสาน!`);
        break;
      case 'silas_contract':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[สัญญาฆ่า] ทำลาย "${tName}" ลงสุสาน!`);
        break;
      case 'vera_rend_target':
        destroyBoardCard(state, answer.targetOwner, answer.targetSlot);
        addLog(state, `[ฉีกกระชาก] ทำลาย "${tName}" ลงสุสาน!`);
        break;
    }
    return;
  }

  if (ch.type === 'choose_grave_spell') {
    if (!answer.cardUid || !ch.cardUids.includes(answer.cardUid)) {
      state.pendingChoice = ch;
      return;
    }
    const p = state.players[ch.actor];
    if (ch.purpose === 'revive_unit') {
      promptReviveIntoSlot(state, ch.actor, answer.cardUid);
      return;
    }
    const idx = p.graveyard.findIndex((c) => c.uid === answer.cardUid);
    if (idx !== -1) {
      const [card] = p.graveyard.splice(idx, 1);
      p.hand.push(card);
      addLog(state, `${p.name} นำ "${getCardDef(card.defId).name}" จากสุสานขึ้นมือ`);
    }
    return;
  }

  if (ch.type === 'choose_revealed_order') {
    const p = state.players[ch.deckOwner ?? ch.actor];
    if (ch.deckOwner !== undefined) {
      // The owner must not learn which card it was
      if (p.deck.length > 0 && !answer.putOnTop) p.deck.push(p.deck.shift()!);
      addLog(state, `[อีกาสอดแนม] วางการ์ดหัวกองของ ${p.name} ไว้${answer.putOnTop ? 'ที่เดิม' : 'ใต้กอง'}`);
    } else if (p.deck.length > 0 && !answer.putOnTop) {
      const top = p.deck.shift()!;
      p.deck.push(top);
      addLog(state, `วาง "${getCardDef(top.defId).name}" ไว้ใต้กอง`);
    } else if (p.deck.length > 0) {
      addLog(state, `วาง "${getCardDef(p.deck[0].defId).name}" ไว้บนสุดของกอง`);
    }
    if (ch.continueDamageChecks) {
      performDamageChecks(
        state,
        ch.continueDamageChecks.targetOwner,
        ch.continueDamageChecks.remaining,
        ch.continueDamageChecks.afterDrawCount ?? 0
      );
    }
    return;
  }

  if (ch.type === 'choose_sb_damage') {
    const p = state.players[ch.actor];
    const card = p.damage.find((c) => c.uid === answer.cardUid && !c.faceDown);
    if (!card) {
      state.pendingChoice = ch;
      return;
    }
    card.faceDown = true;
    addLog(state, `${p.name} คว่ำ "${getCardDef(card.defId).name}" จ่ายค่า SB(1)`);
    if (ch.purpose === 'leader_skill') {
      executeLeaderSkillAfterSb(state, ch.actor);
    } else if (ch.purpose === 'unit_skill' && ch.slot) {
      executeUnitSkillAfterSb(state, ch.actor, ch.slot);
    }
    return;
  }

  if (ch.type === 'choose_heal_damage') {
    const p = state.players[ch.actor];
    const picked = p.damage.findIndex((c) => c.uid === answer.cardUid);
    // At 10 damage the heal is what keeps them alive, so it always happens
    const idx = picked === -1 && p.damage.length >= 10 ? p.damage.length - 1 : picked;
    if (idx !== -1) {
      const [healed] = p.damage.splice(idx, 1);
      sendToGraveyard(state, ch.actor, healed);
      addLog(state, `🟢 Recovery Phenomenon! นำ "${getCardDef(healed.defId).name}" จากโซนดาเมจลงสุสาน (เหลือ ${p.damage.length}/10)`);
    }
    if (ch.continueDamageChecks) {
      performDamageChecks(
        state,
        ch.continueDamageChecks.targetOwner,
        ch.continueDamageChecks.remaining,
        ch.continueDamageChecks.afterDrawCount ?? 0
      );
    }
    return;
  }

  if (ch.type === 'choose_yes_no') {
    const p = state.players[ch.actor];
    if (ch.purpose === 'illusia_mirage' && answer.yes) {
      const idx = p.graveyard.findIndex((c) => c.uid === ch.cardUid);
      if (idx !== -1) {
        const [spell] = p.graveyard.splice(idx, 1);
        const cost = getEffectiveCost(state, ch.actor, spell);
        if (p.soulPool >= cost) {
          p.soulPool -= cost;
          p.leader.skill1UsedThisTurn = true;
          p.exile.push(spell);
          p.exiledThisTurnUids.push(spell.uid);
          addLog(state, `[ภาพลวง] จ่าย ${cost} Soul ร่าย "${getCardDef(spell.defId).name}" แล้ว Exile!`);
          resolveSpellCast(state, ch.actor, spell);
        } else {
          p.graveyard.push(spell);
        }
      }
    } else if (ch.purpose === 'illusia_sleeve' && answer.yes) {
      const idx = p.hand.findIndex((c) => c.uid === ch.cardUid);
      if (idx !== -1) {
        const [spell] = p.hand.splice(idx, 1);
        const reducedCost = Math.max(0, getEffectiveCost(state, ch.actor, spell) - 1);
        if (p.soulPool >= reducedCost) {
          p.soulPool -= reducedCost;
          sendToGraveyard(state, ch.actor, spell);
          addLog(state, `[ไพ่ในแขนเสื้อ] จ่าย ${reducedCost} Soul ร่าย "${getCardDef(spell.defId).name}" ทันที!`);
          resolveSpellCast(state, ch.actor, spell);
        } else {
          p.hand.push(spell);
        }
      }
    } else if (ch.purpose === 'liar_trigger') {
      if (answer.yes) {
        const emptyFront = getEmptySlots(p, FRONT_SLOTS);
        if (emptyFront.length === 1) {
          const idx = p.damage.findIndex((c) => c.uid === ch.cardUid);
          if (idx !== -1) {
            const [liarCard] = p.damage.splice(idx, 1);
            liarCard.isLiarUnit = true;
            liarCard.rested = false;
            liarCard.damageTaken = 0;
            p.board[emptyFront[0]] = liarCard;
            addLog(state, `🩷 Liar ลงแถวหน้าช่อง ${emptyFront[0]} เป็นยูนิต 0/8!`);
            if (p.deck.length > 0) {
              const replacement = p.deck.shift()!;
              replacement.faceDown = false;
              p.damage.push(replacement);
              addLog(state, `นำหัวกอง "${getCardDef(replacement.defId).name}" ลงโซนดาเมจแทน (ไม่Phenomenon)`);
            }
          }
        } else if (emptyFront.length > 1) {
          state.pendingChoice = {
            type: 'choose_slot',
            actor: ch.actor,
            prompt: 'เลือกช่องแถวหน้าสำหรับ Liar (0/8)',
            allowedSlots: emptyFront,
            purpose: 'summon_liar',
            cardUid: ch.cardUid,
            continueDamageChecks: ch.continueDamageChecks,
          };
          return;
        }
      }
      if (ch.continueDamageChecks) {
        performDamageChecks(
          state,
          ch.continueDamageChecks.targetOwner,
          ch.continueDamageChecks.remaining,
          ch.continueDamageChecks.afterDrawCount ?? 0
        );
      }
    }
  }
}

// ===== PHASE & TURN PROGRESSION =====

export function advancePhase(state: GameState): void {
  if (state.winner !== null || state.pendingChoice !== null || state.combat !== null) return;
  if (state.phase === 'Mulligan') return;

  if (state.phase === 'Showdown') {
    state.phase = 'Battle';
    addLog(state, `— เข้าสู่เฟส Battle (${state.players[state.activePlayer].name}) —`);
    return;
  }

  if (state.phase === 'Battle') {
    const p = state.players[state.activePlayer];
    // Alice [ฝันค้างคืน]: leftover Soul becomes a token before the turn ends
    if (p.leader.defId === 'leader-alice' && !p.leader.excarded && p.soulPool > 0) {
      state.pendingChoice = {
        type: 'choose_slot',
        actor: p.id,
        prompt: `[ฝันค้างคืน] Soul ที่เหลือ ${p.soulPool} จะกลายเป็น "ตุ๊กตาแห่งฝัน" — เลือกช่อง ลงทับตัวเดิมได้`,
        allowedSlots: [...ALL_SLOTS],
        purpose: 'dream_night',
        canSkip: true,
      };
      return;
    }
    endTurn(state);
    return;
  }
}

function endTurn(state: GameState): void {
  const active = state.activePlayer;
  const p = state.players[active];

  // End-of-turn Domain: ค่ายทหารสีเงิน (สร้างโทเคน 1 ตัวถ้ามีช่องว่าง)
  for (const s of ALL_SLOTS) {
    if (p.board[s]?.defId === 'krov-barracks') {
      const empty = getEmptySlots(p);
      if (empty.length > 0) {
        summonTokenInSlot(state, active, empty[0]);
      }
    }
  }

  // Mermuda's unused token spells fade at the end of her turn
  if (p.hand.some((c) => MERMUDA_TOKENS.includes(c.defId))) {
    p.hand = p.hand.filter((c) => !MERMUDA_TOKENS.includes(c.defId));
    addLog(state, `[พิธีสามเหลี่ยม] เวทโทเคนที่ไม่ได้ใช้สลายไป`);
  }

  // Cleanup for BOTH players at End phase
  for (const pl of state.players) {
    pl.soulPool = 0;
    pl.cost3SpellsThisTurn = 0;
    pl.mermudaGiven = 0;
    pl.mermudaUsed = [];
    pl.spellsCastThisTurn = 0;
    pl.exiledThisTurnUids = [];
    pl.towerSoulUsedThisTurn = false;
    pl.soulGainedThisTurn = false;
    pl.allCantInterceptThisTurn = false;
    pl.frontAttackedThisTurn = false;
    pl.backAttackedThisTurn = false;
    pl.backHitsThisTurn = 0;
    if (pl.id === active) pl.soulDrained = false;
    pl.leader.tempPowerMod = 0;
    pl.leader.skill1UsedThisTurn = false;
    pl.leader.skill2UsedThisTurn = false;
    pl.leader.devourUsedThisTurn = 0;
    pl.leader.exShieldUsedThisTurn = false;

    for (const s of ALL_SLOTS) {
      const inst = pl.board[s];
      if (!inst) continue;
      if (inst.isLiarUnit) {
        destroyBoardCard(state, pl.id, s, 'expire');
        addLog(state, `Liar ยูนิตลงสุสานเมื่อจบเทิร์น`);
        continue;
      }
      if (inst.expiresAfterTurnOf === active) {
        destroyBoardCard(state, pl.id, s, 'expire');
        addLog(state, `"${getCardDef(inst.defId).name}" ของ ${pl.name} สลายไปพร้อมรุ่งเช้า`);
        continue;
      }
      inst.tempPowerMod = inst.nextTurnPowerMod;
      inst.nextTurnPowerMod = 0;
      inst.tempHpMod = 0;
      inst.tempBpMod = 0;
      inst.cantInterceptThisTurn = false;
      inst.unblockableThisTurn = false;
      inst.interceptsUsedThisTurn = 0;
    }

    // Excard expiration: if expires at end of active player's turn
    if (pl.leader.excarded && pl.leader.excardExpiresAfterTurnOf === active) {
      pl.leader.excarded = false;
      pl.leader.excardExpiresAfterTurnOf = null;
      addLog(state, `🔄 ${pl.name} กลับสู่ร่างปกติ (หมดเวลา Excard)`);
    }
  }

  state.strongDeathLastTurn = state.strongDeathThisTurn === true;
  state.strongDeathThisTurn = false;

  // Start next turn
  state.turn += 1;
  state.activePlayer = opponentOf(active);
  const nextP = state.players[state.activePlayer];
  const falsion = isFalsion(nextP);

  // Beginning phase: heal all units of the active player & expire "until our next turn" buffs
  let healedUnits = 0;
  for (const s of ALL_SLOTS) {
    const inst = nextP.board[s];
    if (!inst) continue;
    if (inst.damageTaken > 0) {
      inst.damageTaken = 0;
      healedUnits += 1;
    }
    if (inst.untilNextTurnPowerMod) {
      inst.untilNextTurnPowerMod = 0;
    }
    if (inst.untilNextTurnHpMod) {
      inst.untilNextTurnHpMod = 0;
    }
  }
  if (healedUnits > 0) {
    addLog(state, `💚 [Beginning] ฟื้นฟูเลือดยูนิตของ ${nextP.name} ครบเต็ม (${healedUnits} ตัว)`);
  }

  // Desire Phenomenons opened since the last turn
  if (nextP.desireDraws && state.winner === null) {
    const extra = nextP.desireDraws;
    nextP.desireDraws = 0;
    drawCards(state, state.activePlayer, extra);
    addLog(state, `[Desire] เฟส Beginning: ${nextP.name} จั่วเพิ่ม ${extra} ใบ`);
  }

  // Awakening: stand up all rested units & leader of active player
  nextP.leader.rested = false;
  for (const s of ALL_SLOTS) {
    if (nextP.board[s]) nextP.board[s]!.rested = false;
  }

  // Draw phase: normal draw 1 (+1 extra in Falsion when damage >= 5)
  // First player does not draw on Turn 1; second player draws 1 normally on Turn 2.
  const baseDraw = 1;
  const drawCount = baseDraw + (falsion ? 1 : 0);
  if (state.winner === null) {
    drawCards(state, state.activePlayer, drawCount);
  }

  state.phase = 'Showdown';
  addLog(
    state,
    `=== เทิร์นที่ ${state.turn}: ${nextP.name}${falsion ? ' [🔥 FALSION]' : ''} (Awakening + จั่ว ${drawCount} ใบ → Showdown) ===`
  );
}

export function getDeckCountSummary(): { illusia: number; krov: number; vera: number; alice: number; silas: number } {
  const sum = (r: DeckRecipe) => r.entries.reduce((acc, e) => acc + e.count, 0);
  return { illusia: sum(ILLUSIA_DECK), krov: sum(KROV_DECK), vera: sum(VERA_DECK), alice: sum(ALICE_DECK), silas: sum(SILAS_DECK) };
}

export { CARD_DEFS };
