// Messages exchanged between the browser and the online game server.
import { ALICE_DECK, DeckRecipe, ILLUSIA_DECK, KROV_DECK, MERMUDA_DECK, SILAS_DECK, VERA_DECK } from './cards';
import { GameAction } from './actions';
import { GameState, PlayerId } from './types';

export type DeckKey = 'illusia' | 'krov' | 'vera' | 'alice' | 'silas' | 'mermuda';

export const STARTER_DECKS: Record<DeckKey, { recipe: DeckRecipe; short: string; factors: string; art?: string }> = {
  illusia: {
    recipe: ILLUSIA_DECK,
    short: 'Illusia',
    factors: 'Hex / Lore',
    art: '/assets/cards/leader-illusia.jpg',
  },
  krov: {
    recipe: KROV_DECK,
    short: 'Krov Lans',
    factors: 'Resonance / Aegis',
    art: '/assets/cards/leader-krov.webp',
  },
  vera: {
    recipe: VERA_DECK,
    short: 'Vera',
    factors: 'Requiem / Havoc',
    art: '/assets/cards/leader-vera.jpg',
  },
  alice: {
    recipe: ALICE_DECK,
    short: 'Alice',
    factors: 'Solace / Requiem',
    art: '/assets/cards/leader-alice.jpg',
  },
  silas: {
    recipe: SILAS_DECK,
    short: 'Silas',
    factors: 'Cascade / Entropy',
    art: '/assets/cards/leader-silas.jpg',
  },
  mermuda: {
    recipe: MERMUDA_DECK,
    short: 'Mermuda',
    factors: 'Lore / Entropy',
    art: '/assets/cards/leader-mermuda.webp',
  },
};

export function isDeckKey(v: unknown): v is DeckKey {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(STARTER_DECKS, v);
}

export interface LobbyPlayer {
  name: string;
  deck: DeckKey;
  connected: boolean;
}

export type ClientMsg =
  | { t: 'create'; name: string; deck: DeckKey }
  | { t: 'join'; code: string; name: string; deck: DeckKey }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'action'; action: GameAction }
  | { t: 'leave' };

export type ServerMsg =
  | {
      t: 'room';
      code: string;
      token: string;
      /** Your seat once the game has started (0 = goes first). */
      seat: PlayerId | null;
      players: LobbyPlayer[];
      started: boolean;
    }
  | { t: 'state'; state: GameState; seat: PlayerId }
  | { t: 'opponent'; connected: boolean }
  | { t: 'error'; msg: string; fatal?: boolean };
