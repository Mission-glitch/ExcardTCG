import { getCardDef } from '../shared/cards';
import { getCurrentHp, getEffectiveMaxHp, getEffectivePower, isUnitCard } from '../shared/engine';
import type { CardInstance, GameState, PlayerId, SlotKey } from '../shared/types';

/** Compared with the number printed on the card: raised by an effect, lowered, or the same. */
export type StatTone = 'up' | 'down' | '';

export interface StatChange {
  pid: PlayerId;
  slot: SlotKey | 'leader';
  stat: 'power' | 'hp';
  from: number;
  to: number;
  /** hp only: lost health came back, rather than the maximum being raised. */
  healed: boolean;
}

/** Power and health the card has with no effects on it. */
export function getBaseStats(inst: CardInstance): { power: number; hp: number } {
  if (inst.isLiarUnit) return { power: 0, hp: 8 };
  const def = getCardDef(inst.defId);
  return { power: inst.basePower ?? def.power ?? 0, hp: inst.baseHp ?? def.hp ?? 0 };
}

export function powerTone(power: number, base: number): StatTone {
  return power > base ? 'up' : power < base ? 'down' : '';
}

export function hpTone(hp: number, maxHp: number, base: number): StatTone {
  if (hp > base) return 'up';
  return hp < Math.max(base, maxHp) ? 'down' : '';
}

/** Every number on the table that went up or down between two states. Cards that just arrived are not changes. */
export function findStatChanges(prev: GameState, next: GameState): StatChange[] {
  const out: StatChange[] = [];
  for (const pid of [0, 1] as PlayerId[]) {
    const push = (slot: SlotKey | 'leader', stat: 'power' | 'hp', from: number, to: number, healed = false) => {
      if (from !== to) out.push({ pid, slot, stat, from, to, healed });
    };
    if (next.players[pid].leader.defId === 'leader-vera') {
      push('leader', 'power', getEffectivePower(prev, pid, 'leader'), getEffectivePower(next, pid, 'leader'));
    }
    for (const slot of Object.keys(next.players[pid].board) as SlotKey[]) {
      const before = prev.players[pid].board[slot];
      const after = next.players[pid].board[slot];
      if (!before || !after || before.uid !== after.uid || !isUnitCard(after)) continue;
      push(slot, 'power', getEffectivePower(prev, pid, slot), getEffectivePower(next, pid, slot));
      push(
        slot,
        'hp',
        getCurrentHp(prev, pid, slot),
        getCurrentHp(next, pid, slot),
        getEffectiveMaxHp(next, pid, slot) <= getEffectiveMaxHp(prev, pid, slot)
      );
    }
  }
  return out;
}
