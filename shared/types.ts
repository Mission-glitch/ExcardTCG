export type Factor =
  | 'Havoc'
  | 'Venator'
  | 'Cascade'
  | 'Resonance'
  | 'Hex'
  | 'Aegis'
  | 'Solace'
  | 'Requiem'
  | 'Lore'
  | 'Entropy'
  | 'None';

export type CardKind =
  | 'leader'
  | 'unit'
  | 'spell'
  | 'quick'
  | 'domain'
  | 'trigger'
  | 'token';

export type TriggerType = 'Haunted' | 'Desire' | 'Recovery' | 'Vengeance' | 'Liar';

export type Keyword = 'counter' | 'invoke' | 'leapGuard';

export type Phase = 'Mulligan' | 'Beginning' | 'Awakening' | 'Draw' | 'Showdown' | 'Battle' | 'End';

export type FrontSlotKey = 'front0' | 'front1' | 'front2';
export type BackSlotKey = 'back0' | 'back1' | 'back2';
export type SlotKey = FrontSlotKey | BackSlotKey;
export type PlayerId = 0 | 1;

export const FRONT_SLOTS: FrontSlotKey[] = ['front0', 'front1', 'front2'];
export const BACK_SLOTS: BackSlotKey[] = ['back0', 'back1', 'back2'];
export const ALL_SLOTS: SlotKey[] = [...FRONT_SLOTS, ...BACK_SLOTS];

export function getColumnIndex(slot: SlotKey): number {
  return Number(slot.slice(-1));
}

export function getBackSlotForFront(slot: FrontSlotKey): BackSlotKey {
  return `back${slot.slice(-1)}` as BackSlotKey;
}

export function getFrontSlotForBack(slot: BackSlotKey): FrontSlotKey {
  return `front${slot.slice(-1)}` as FrontSlotKey;
}

export function isFrontSlot(slot: SlotKey): slot is FrontSlotKey {
  return slot.startsWith('front');
}

export function isBackSlot(slot: SlotKey): slot is BackSlotKey {
  return slot.startsWith('back');
}

export interface CardDef {
  id: string;
  name: string;
  factor: Factor;
  factors?: [Factor, Factor];
  kind: CardKind;
  cost: number;
  soul: number;
  power?: number;
  hp?: number;
  bp?: number;
  triggerType?: TriggerType;
  keywords?: Keyword[];
  /** The ability only works while the owner's Leader has this word in its name. */
  leaderKeyword?: string;
  isTokenSpell?: boolean;
  /** Still being tested: kept out of the Leader list and the deck builder. */
  unreleased?: boolean;
  text: string;
  art?: string;
  exName?: string;
  exText?: string;
  exArt?: string;
  accentColor: string;
}

export interface CardInstance {
  uid: string;
  defId: string;
  owner: PlayerId;
  rested: boolean;
  damageTaken: number;
  faceDown: boolean;
  tempPowerMod: number;
  tempHpMod: number;
  untilNextTurnPowerMod?: number;
  untilNextTurnHpMod?: number;
  nextTurnPowerMod: number;
  tempBpMod: number;
  cantInterceptThisTurn: boolean;
  interceptsUsedThisTurn: number;
  isLiarUnit?: boolean;
  /** Tokens whose size is decided when they are made (Alice's dream tokens). */
  basePower?: number;
  baseHp?: number;
  /** The card leaves the board when this player's turn ends. */
  expiresAfterTurnOf?: PlayerId;
  /** Turn number in which this card reached the board. Back-row attackers must wait one turn. */
  enteredTurn?: number;
  unblockableThisTurn?: boolean;
}

export interface LeaderState {
  defId: string;
  excarded: boolean;
  excardExpiresAfterTurnOf: PlayerId | null;
  rested: boolean;
  tempPowerMod?: number;
  skill1UsedThisTurn: boolean;
  skill2UsedThisTurn: boolean;
  devourUsedThisTurn?: number;
  exShieldUsedThisTurn: boolean;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  leader: LeaderState;
  deck: CardInstance[];
  hand: CardInstance[];
  board: Record<SlotKey, CardInstance | null>;
  damage: CardInstance[];
  graveyard: CardInstance[];
  exile: CardInstance[];
  soulPool: number;
  spellsCastThisTurn: number;
  exiledThisTurnUids: string[];
  towerSoulUsedThisTurn: boolean;
  /** Desire Phenomenons opened by damage checks: extra cards at this player's next Beginning phase. */
  desireDraws?: number;
  soulGainedThisTurn?: boolean;
  /** Unit attacks this turn, by row: Silas's Excard needs both, and any of them uses up "โดดรับ". */
  frontAttackedThisTurn?: boolean;
  backAttackedThisTurn?: boolean;
  /** Back-row hits on the enemy Leader this turn. */
  backHitsThisTurn?: number;
  /** รีดพลัง: the first Soul gain of this player's next turn is 1 smaller. */
  soulDrained?: boolean;
  /** Real spells with printed Cost 3 cast this turn. */
  cost3SpellsThisTurn?: number;
  /** Mermuda: token spells handed out this turn (0..3, in order ① ② ③). */
  mermudaGiven?: number;
  /** Mermuda: which token spells were cast this turn; all three unlock Excard. */
  mermudaUsed?: string[];
  allCantInterceptThisTurn: boolean;
}

export interface PendingCombat {
  attackerOwner: PlayerId;
  attackerSlot: SlotKey | 'leader';
  syncSlot: BackSlotKey | null;
  targetOwner: PlayerId;
  targetSlot: SlotKey | 'leader';
  unblockableSlots: SlotKey[];
  tempAttackPowerMod: number;
  bonusBp: number;
}

/** What Silas Ex may do each time his back row hits the enemy Leader. */
export type SilasVariation = 'corrode' | 'poison' | 'seal';

export type PendingChoice =
  | {
      type: 'choose_slot';
      actor: PlayerId;
      prompt: string;
      allowedSlots: SlotKey[];
      purpose: 'play_card' | 'summon_token' | 'summon_liar' | 'revive_unit' | 'dream_night' | 'dream_come_true' | 'move_unit';
      /** The unit being moved when purpose is 'move_unit'. */
      fromSlot?: SlotKey;
      cardUid?: string;
      remainingTokens?: number;
      tokenDefId?: string;
      canSkip?: boolean;
      continueDamageChecks?: { targetOwner: PlayerId; remaining: number; afterDrawCount?: number };
    }
  | {
      type: 'choose_unit';
      actor: PlayerId;
      prompt: string;
      targets: Array<{ owner: PlayerId; slot: SlotKey | 'leader' }>;
      effectKey:
        | 'shadow_doll_debuff'
        | 'conman_unblockable'
        | 'glint_debuff'
        | 'mist_buff'
        | 'forked_tongue'
        | 'illusion_bolt'
        | 'mer_verdict'
        | 'trumpeter_buff'
        | 'raise_shield'
        | 'illusia_ex_hallucination'
        | 'krov_ex_stand'
        | 'aida_destroy'
        | 'vera_devour_food'
        | 'vera_devour_host'
        | 'vera_giant_destroy'
        | 'vera_rend_sacrifice'
        | 'vera_rend_target'
        | 'ill_spark_damage'
        | 'ill_phantom_destroy'
        | 'alice_dream_destroy'
        | 'alice_queen_sacrifice'
        | 'alice_queen_destroy'
        | 'alice_drink'
        | 'alice_wake'
        | 'alice_slumber'
        | 'silas_backdoor'
        | 'silas_vanish'
        | 'silas_contract';
      canSkip?: boolean;
      extraSlot?: SlotKey;
      extraPower?: number;
    }
  | {
      type: 'choose_grave_spell';
      actor: PlayerId;
      prompt: string;
      cardUids: string[];
      purpose?: 'grave_to_hand' | 'revive_unit';
    }
  | {
      type: 'choose_revealed_order';
      actor: PlayerId;
      prompt: string;
      card: CardInstance;
      /** Whose deck the card is on; the actor's own when missing. */
      deckOwner?: PlayerId;
      continueDamageChecks?: { targetOwner: PlayerId; remaining: number; afterDrawCount?: number };
    }
  | {
      type: 'choose_yes_no';
      actor: PlayerId;
      prompt: string;
      yesLabel: string;
      noLabel: string;
      purpose: 'illusia_mirage' | 'illusia_sleeve' | 'liar_trigger';
      cardUid: string;
      continueDamageChecks?: { targetOwner: PlayerId; remaining: number; afterDrawCount?: number };
    }
  | {
      type: 'choose_option';
      actor: PlayerId;
      prompt: string;
      options: Array<{ id: SilasVariation; label: string }>;
      continueDamageChecks: { targetOwner: PlayerId; remaining: number; afterDrawCount?: number };
    }
  | {
      type: 'choose_heal_damage';
      actor: PlayerId;
      prompt: string;
      continueDamageChecks?: { targetOwner: PlayerId; remaining: number; afterDrawCount?: number };
    }
  | {
      type: 'choose_sb_damage';
      actor: PlayerId;
      prompt: string;
      purpose: 'leader_skill' | 'unit_skill';
      slot?: SlotKey;
    }
  | {
      type: 'choose_trigger_discard';
      actor: PlayerId;
      prompt: string;
      cardUid: string;
    };

export interface GameState {
  turn: number;
  activePlayer: PlayerId;
  phase: Phase;
  players: [PlayerState, PlayerState];
  combat: PendingCombat | null;
  pendingChoice: PendingChoice | null;
  winner: PlayerId | null;
  winReason: string | null;
  log: string[];
  nextUid: number;
  /** A unit with power 5+ was killed (not expired or called over) this turn / last turn. */
  strongDeathThisTurn?: boolean;
  strongDeathLastTurn?: boolean;
  /** Which players have finished their one-time mulligan (both true = game started). */
  mulliganDone?: [boolean, boolean];
}
