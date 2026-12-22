import { CARD_DEFS } from '../shared/cards';
import type { CardDef, GameState, PlayerId } from '../shared/types';
import { stripLogEmojis } from './icons';

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

const byName = new Map<string, CardDef>();
for (const def of Object.values(CARD_DEFS)) {
  for (const name of [def.name, def.exName]) if (name && !byName.has(name)) byName.set(name, def);
}

// Longest first, so a name that contains a shorter one wins
const NAMES = [...byName.keys()].sort((a, b) => b.length - a.length);
const TOKEN = new RegExp(
  `(${NAMES.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})|(\\[[^\\]\\n]{1,28}\\])`,
  'g'
);

/** Whose line it is: the side named first. Null when the line names nobody, or both players share a name. */
export function sideOfLine(text: string, state: GameState): PlayerId | null {
  const [a, b] = state.players.map((p) => p.name);
  if (a === b) return null;
  const at = [text.indexOf(a), text.indexOf(b)];
  if (at[0] < 0 && at[1] < 0) return null;
  if (at[1] < 0) return 0;
  if (at[0] < 0) return 1;
  if (at[0] === at[1]) return a.length > b.length ? 0 : 1;
  return at[0] < at[1] ? 0 : 1;
}

/** The only side this card has been seen on. Null when both have one, as in a mirror match. */
function holderOf(defId: string, state: GameState): PlayerId | null {
  const has = state.players.map(
    (p) =>
      p.leader.defId === defId ||
      [...Object.values(p.board), ...p.graveyard, ...p.damage, ...p.exile, ...p.hand].some((c) => c?.defId === defId)
  );
  return has[0] === has[1] ? null : has[0] ? 0 : 1;
}

/** One line of the battle log, with its cards shown and named so they can be pointed at. */
export function renderLogLine(raw: string, state: GameState, self: PlayerId): string {
  const turn = raw.match(/^\[T(\d+)\]\s*/);
  const text = stripLogEmojis(turn ? raw.slice(turn[0].length) : raw);
  if (/^(===|—)/.test(text.trim())) {
    return `<div class="log-entry log-divider">${esc(text.replace(/[=—]+/g, ' ').trim())}</div>`;
  }

  let thumb = '';
  let first: string | null = null;
  let html = '';
  let from = 0;
  for (const m of text.matchAll(TOKEN)) {
    html += esc(text.slice(from, m.index));
    from = m.index + m[0].length;
    // A card's own effect is logged as [card name]
    const name = m[1] ?? m[2].slice(1, -1);
    const def = byName.get(name);
    if (def) {
      first ??= def.id;
      const ex = name !== def.name;
      const point = `data-hover-def="${esc(def.id)}"${ex ? ' data-hover-ex' : ''}`;
      const art = ex ? def.exArt ?? def.art : def.art;
      if (!thumb && art) thumb = `<img class="log-thumb" src="${esc(art)}" alt="" loading="lazy" decoding="async" ${point}>`;
      html += `<span class="log-card" ${point}>${esc(m[0])}</span>`;
    } else {
      html += `<b class="ability-name">${esc(m[0])}</b>`;
    }
  }
  html += esc(text.slice(from));

  const side = sideOfLine(text, state) ?? (first ? holderOf(first, state) : null);
  const cls = side === null ? '' : side === self ? 'log-self' : 'log-foe';
  return `<div class="log-entry ${cls}">${thumb}<p>${html}</p></div>`;
}

export function renderBattleLog(state: GameState, self: PlayerId): string {
  return state.log.map((l) => renderLogLine(l, state, self)).join('');
}
