// Saved deck storage & official Excard deck validation rules (spec.md §2 & §10)
import { ALICE_DECK, CARD_DEFS, DeckRecipe, getCardDef, ILLUSIA_DECK, KROV_DECK, MERMUDA_DECK, SILAS_DECK, VERA_DECK } from '../shared/cards';
import { CardDef, Factor } from '../shared/types';

export interface SavedDeck {
  id: string;
  name: string;
  leaderId: string;
  entries: Array<{ defId: string; count: number }>;
  builtIn?: boolean;
}

export interface DeckValidation {
  valid: boolean;
  totalCards: number;
  mainCount: number;
  triggerCount: number;
  errors: string[];
}

const STORAGE_KEY = 'excard-custom-decks-v1';

export const BUILTIN_DECKS: SavedDeck[] = [
  {
    id: 'builtin-illusia',
    name: 'Illusia Starter (Hex / Lore)',
    leaderId: ILLUSIA_DECK.leaderId,
    entries: ILLUSIA_DECK.entries.map((e) => ({ ...e })),
    builtIn: true,
  },
  {
    id: 'builtin-krov',
    name: 'Krov Lans Starter (Resonance / Aegis)',
    leaderId: KROV_DECK.leaderId,
    entries: KROV_DECK.entries.map((e) => ({ ...e })),
    builtIn: true,
  },
  {
    id: 'builtin-vera',
    name: 'Vera Starter (Requiem / Havoc)',
    leaderId: VERA_DECK.leaderId,
    entries: VERA_DECK.entries.map((e) => ({ ...e })),
    builtIn: true,
  },
  {
    id: 'builtin-alice',
    name: 'Alice Starter (Solace / Requiem)',
    leaderId: ALICE_DECK.leaderId,
    entries: ALICE_DECK.entries.map((e) => ({ ...e })),
    builtIn: true,
  },
  {
    id: 'builtin-silas',
    name: 'Silas Starter (Cascade / Entropy)',
    leaderId: SILAS_DECK.leaderId,
    entries: SILAS_DECK.entries.map((e) => ({ ...e })),
    builtIn: true,
  },
  {
    id: 'builtin-mermuda',
    name: 'Mermuda Starter (Lore / Entropy)',
    leaderId: MERMUDA_DECK.leaderId,
    entries: MERMUDA_DECK.entries.map((e) => ({ ...e })),
    builtIn: true,
  },
];

export const ALL_LEADERS: CardDef[] = Object.values(CARD_DEFS).filter((c) => c.kind === 'leader' && !c.unreleased);

export const ALL_COLLECTIBLE_CARDS: CardDef[] = Object.values(CARD_DEFS).filter(
  (c) => c.kind !== 'leader' && c.kind !== 'token' && !c.isTokenSpell && c.id !== 'hidden' && !c.unreleased
);

export function getLeaderFactors(leaderId: string): Factor[] {
  const def = CARD_DEFS[leaderId];
  if (!def) return [];
  return def.factors ? [...def.factors] : [def.factor];
}

export function isCardAllowedForLeader(def: CardDef, leaderId: string): boolean {
  if (def.kind === 'trigger' || def.factor === 'None') return true;
  return getLeaderFactors(leaderId).includes(def.factor);
}

export function getMaxCopiesForCard(def: CardDef): number {
  if (def.kind === 'trigger') {
    if (def.triggerType === 'Recovery' || def.triggerType === 'Vengeance') return 4;
    return 15; // Haunted, Desire, Liar: unlimited (up to 15-trigger cap)
  }
  return 3;
}

export function validateDeck(deck: SavedDeck): DeckValidation {
  const errors: string[] = [];
  let mainCount = 0;
  let triggerCount = 0;

  for (const e of deck.entries) {
    if (e.count <= 0) continue;
    const def = CARD_DEFS[e.defId];
    if (!def) continue;
    if (def.kind === 'trigger') triggerCount += e.count;
    else mainCount += e.count;

    const maxC = getMaxCopiesForCard(def);
    if (e.count > maxC) {
      errors.push(`"${def.name}" ใส่เกินกำหนด (${e.count}/${maxC} ใบ)`);
    }
    if (!isCardAllowedForLeader(def, deck.leaderId)) {
      errors.push(`"${def.name}" (${def.factor}) ไม่ตรง Factor ของ Leader`);
    }
  }

  const totalCards = mainCount + triggerCount;
  if (totalCards !== 60) {
    errors.push(`เด็คต้องมีครบ 60 ใบพอดี (ตอนนี้ ${totalCards}/60)`);
  }
  if (triggerCount !== 15) {
    errors.push(`ต้องมี Phenomenon 15 ใบพอดี (ตอนนี้ ${triggerCount}/15)`);
  }

  return {
    valid: errors.length === 0,
    totalCards,
    mainCount,
    triggerCount,
    errors,
  };
}

export function loadCustomDecks(): SavedDeck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is SavedDeck =>
        d && typeof d.id === 'string' && typeof d.name === 'string' && typeof d.leaderId === 'string' && Array.isArray(d.entries)
    );
  } catch {
    return [];
  }
}

export function saveCustomDecks(decks: SavedDeck[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
}

export function getAllDecks(): SavedDeck[] {
  return [...BUILTIN_DECKS, ...loadCustomDecks()];
}

export function getDeckById(id: string): SavedDeck {
  return getAllDecks().find((d) => d.id === id) ?? BUILTIN_DECKS[0];
}

export function upsertCustomDeck(deck: SavedDeck): SavedDeck {
  const customs = loadCustomDecks();
  const clean: SavedDeck = {
    id: deck.builtIn ? `custom-${Date.now()}` : deck.id,
    name: deck.name.trim() || 'เด็คใหม่',
    leaderId: deck.leaderId,
    entries: deck.entries.filter((e) => e.count > 0 && CARD_DEFS[e.defId]),
    builtIn: false,
  };
  const idx = customs.findIndex((d) => d.id === clean.id);
  if (idx >= 0) customs[idx] = clean;
  else customs.push(clean);
  saveCustomDecks(customs);
  return clean;
}

export function deleteCustomDeck(id: string): void {
  const customs = loadCustomDecks().filter((d) => d.id !== id);
  saveCustomDecks(customs);
}

export function savedDeckToRecipe(deck: SavedDeck): DeckRecipe {
  return {
    leaderId: deck.leaderId,
    name: deck.name,
    entries: deck.entries.map((e) => ({ defId: e.defId, count: e.count })),
  };
}

export function cloneStarterForLeader(leaderId: string): Array<{ defId: string; count: number }> {
  const src =
    [KROV_DECK, VERA_DECK, ALICE_DECK, SILAS_DECK, MERMUDA_DECK].find((d) => d.leaderId === leaderId) ?? ILLUSIA_DECK;
  return src.entries.map((e) => ({ ...e }));
}

export function getDeckCardCount(deck: SavedDeck, defId: string): number {
  return deck.entries.find((e) => e.defId === defId)?.count ?? 0;
}

export function addCardToDeck(deck: SavedDeck, defId: string): { ok: boolean; reason?: string } {
  const def = getCardDef(defId);
  if (!isCardAllowedForLeader(def, deck.leaderId)) {
    return { ok: false, reason: `การ์ดสาย ${def.factor} ไม่ตรงกับ Leader นี้` };
  }
  const cur = getDeckCardCount(deck, defId);
  const maxC = getMaxCopiesForCard(def);
  if (cur >= maxC) {
    return { ok: false, reason: `ใส่ "${def.name}" ครบสูงสุด ${maxC} ใบแล้ว` };
  }
  const v = validateDeck(deck);
  if (def.kind === 'trigger' && v.triggerCount >= 15) {
    return { ok: false, reason: 'Phenomenon ครบ 15 ใบแล้ว' };
  }
  if (def.kind !== 'trigger' && v.mainCount >= 45) {
    return { ok: false, reason: 'การ์ดหลักครบ 45 ใบแล้ว (ต้องเว้น 15 ใบให้ Phenomenon)' };
  }

  const existing = deck.entries.find((e) => e.defId === defId);
  if (existing) existing.count += 1;
  else deck.entries.push({ defId, count: 1 });
  return { ok: true };
}

export function removeCardFromDeck(deck: SavedDeck, defId: string): boolean {
  const idx = deck.entries.findIndex((e) => e.defId === defId);
  if (idx === -1) return false;
  deck.entries[idx].count -= 1;
  if (deck.entries[idx].count <= 0) deck.entries.splice(idx, 1);
  return true;
}

/** False for an "[เฉพาะ ...]" card under another Leader: it may go in the deck, but its ability never works. */
export function abilityWorksWithLeader(def: CardDef, leaderId: string): boolean {
  return !def.leaderKeyword || getCardDef(leaderId).name.includes(def.leaderKeyword);
}

const MAIN_SIZE = 45;
const TRIGGER_SIZE = 15;

/** Tops the deck up to 45 + 15. Cards already chosen stay; the rest comes from the Leader's starter deck first. */
export function fillDeck(deck: SavedDeck): number {
  let added = 0;
  const starter = cloneStarterForLeader(deck.leaderId);
  const spare = ALL_COLLECTIBLE_CARDS.filter(
    (c) => isCardAllowedForLeader(c, deck.leaderId) && abilityWorksWithLeader(c, deck.leaderId)
  );
  const top = (isTrigger: boolean, size: number) => {
    const same = (defId: string) => (getCardDef(defId).kind === 'trigger') === isTrigger;
    let room = size - deck.entries.filter((e) => same(e.defId)).reduce((n, e) => n + e.count, 0);
    const wanted = [
      ...starter.filter((e) => same(e.defId)),
      ...spare.filter((c) => same(c.id)).map((c) => ({ defId: c.id, count: getMaxCopiesForCard(c) })),
    ];
    for (const want of wanted) {
      while (room > 0 && getDeckCardCount(deck, want.defId) < want.count && addCardToDeck(deck, want.defId).ok) {
        room -= 1;
        added += 1;
      }
    }
  };
  top(false, MAIN_SIZE);
  top(true, TRIGGER_SIZE);
  return added;
}

export interface DeckAnalysis {
  /** Main-deck cards by Cost: 0, 1, 2, 3, 4, 5+ */
  curve: number[];
  units: number;
  spells: number;
  avgCost: number;
  avgSoul: number;
  /** Plain-language advice; the numbers behind it are the range of the five starter decks. */
  tips: string[];
}

export function analyzeDeck(deck: SavedDeck): DeckAnalysis {
  const curve = [0, 0, 0, 0, 0, 0];
  let units = 0;
  let main = 0;
  let cost = 0;
  let soul = 0;
  const dead: string[] = [];
  for (const e of deck.entries) {
    const def = CARD_DEFS[e.defId];
    if (!def || def.kind === 'trigger' || e.count <= 0) continue;
    main += e.count;
    cost += def.cost * e.count;
    soul += def.soul * e.count;
    curve[Math.min(5, def.cost)] += e.count;
    if (def.kind === 'unit') units += e.count;
    if (!abilityWorksWithLeader(def, deck.leaderId)) dead.push(`"${def.name}"`);
  }
  const tips: string[] = [];
  if (dead.length > 0) tips.push(`ความสามารถของ ${dead.join(', ')} ไม่ทำงานกับ Leader นี้`);
  // Balance only means something once most of the deck is there
  if (main >= 30) {
    const share = (n: number) => n / main;
    if (share(units) < 0.55) tips.push('ยูนิตน้อยไป อาจไม่มีตัวโจมตีและรับแทน');
    if (share(curve[0] + curve[1]) < 0.3) tips.push('การ์ด Cost 0–1 น้อยไป เทิร์นแรกๆ อาจลงอะไรไม่ได้');
    if (share(curve[4] + curve[5]) > 0.2) tips.push('การ์ด Cost 4 ขึ้นไปเยอะไป มือจะค้างง่าย');
    if (soul / main < 1.5) tips.push('ค่า Soul รวมต่ำ ทิ้งการ์ดแล้วได้ Soul น้อย');
  }
  return {
    curve,
    units,
    spells: main - units,
    avgCost: main ? cost / main : 0,
    avgSoul: main ? soul / main : 0,
    tips,
  };
}
