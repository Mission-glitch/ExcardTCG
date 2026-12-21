import { FALSION_DAMAGE_THRESHOLD, opponentOf } from '../shared/engine';
import type { GameState, PlayerId, PlayerState } from '../shared/types';

/** How the particles on one side of the table move. */
export type AmbientStyle = 'neutral' | 'illusion' | 'battlefield' | 'graveyard';

export interface AmbientTheme {
  style: AmbientStyle;
  /** Deep colour of the drifting mist. */
  deep: string;
  /** Bright colour of the mist highlights, particles and board glow. */
  glow: string;
}

export interface AmbientSide {
  theme: AmbientTheme;
  /** 0 = calm, above 0 = Falsion, 1 = one hit from losing. */
  tension: number;
  active: boolean;
}

export interface AmbientMood {
  inGame: boolean;
  top: AmbientSide;
  bottom: AmbientSide;
}

export const NEUTRAL_THEME: AmbientTheme = { style: 'neutral', deep: '#1d1a4b', glow: '#7c8cf8' };

/** Add a line here when a new Leader is made. Unknown Leaders use the neutral theme. */
const LEADER_THEMES: Record<string, AmbientTheme> = {
  'leader-illusia': { style: 'illusion', deep: '#4c1d95', glow: '#d08bff' },
  'leader-krov': { style: 'battlefield', deep: '#7a4510', glow: '#ffc35c' },
  'leader-vera': { style: 'graveyard', deep: '#6b0f22', glow: '#ff5468' },
  'leader-silas': { style: 'illusion', deep: '#3d2a08', glow: '#ffca45' },
  'leader-alice': { style: 'illusion', deep: '#1d3a78', glow: '#a9cdff' },
  'leader-mermuda': { style: 'graveyard', deep: '#4a0710', glow: '#ff3646' },
};

const LOSING_DAMAGE = 10;

export function themeForLeader(defId: string): AmbientTheme {
  return LEADER_THEMES[defId] ?? NEUTRAL_THEME;
}

/** Starts at 0.4 when Falsion begins and reaches 1 on the last damage before losing. */
export function tensionForDamage(damage: number): number {
  if (damage < FALSION_DAMAGE_THRESHOLD) return 0;
  const steps = LOSING_DAMAGE - 1 - FALSION_DAMAGE_THRESHOLD;
  return Math.min(1, 0.4 + (0.6 * (damage - FALSION_DAMAGE_THRESHOLD)) / steps);
}

/** Reads the game state only; it never changes it. */
export function moodFromGame(state: GameState, viewingSide: PlayerId): AmbientMood {
  const side = (p: PlayerState): AmbientSide => ({
    theme: themeForLeader(p.leader.defId),
    tension: state.winner !== null ? 0 : tensionForDamage(p.damage.length),
    active: state.phase !== 'Mulligan' && state.activePlayer === p.id,
  });
  return {
    inGame: true,
    top: side(state.players[opponentOf(viewingSide)]),
    bottom: side(state.players[viewingSide]),
  };
}

export const MENU_MOOD: AmbientMood = {
  inGame: false,
  top: { theme: NEUTRAL_THEME, tension: 0, active: false },
  bottom: { theme: NEUTRAL_THEME, tension: 0, active: false },
};
