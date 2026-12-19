// Master Duel-inspired Deck Builder UI for Excard
import { FACTOR_META, getCardDef } from '../shared/cards';
import { CardDef, CardKind, Factor } from '../shared/types';
import {
  abilityWorksWithLeader,
  addCardToDeck,
  ALL_COLLECTIBLE_CARDS,
  ALL_LEADERS,
  analyzeDeck,
  cloneStarterForLeader,
  deleteCustomDeck,
  fillDeck,
  getAllDecks,
  getDeckById,
  getDeckCardCount,
  getLeaderFactors,
  getMaxCopiesForCard,
  isCardAllowedForLeader,
  removeCardFromDeck,
  SavedDeck,
  upsertCustomDeck,
  validateDeck,
} from './decks';
import { factorTags } from './factors';
import { factorIcon, uiIcon } from './icons';
import { formatCardTextWithKeywords } from './keywords';
import { playSfx } from './sfx';

export type DeckSortKey = 'cost-asc' | 'cost-desc' | 'soul-desc' | 'power-desc' | 'hp-desc' | 'name-asc';
export type DeckEffectFilter = 'all' | 'quick' | 'sb' | 'invoke' | 'draw' | 'destroy' | 'buff' | 'intercept' | 'counter';

export interface DeckFilterState {
  search: string;
  kind: 'all' | CardKind;
  factor: 'leader' | 'all' | Factor;
  cost: 'all' | '0' | '1' | '2' | '3' | '4' | '5' | '6+';
  soul: 'all' | '0' | '1' | '2' | '3' | '4' | '5';
  effect: DeckEffectFilter;
  sort: DeckSortKey;
  filtersOpen: boolean;
}

export interface DeckBuilderState {
  editing: SavedDeck;
  dirty: boolean;
  hoveredDefId: string | null;
  toast: string | null;
  filter: DeckFilterState;
  /** Earlier versions of `editing`, newest last. */
  undo: SavedDeck[];
  /** The question on screen: leaving with unsaved changes (what to do next), or deleting the deck. */
  ask: { type: 'leave'; next: { action: string } | { deckId: string } } | { type: 'delete' } | null;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createDefaultFilter(): DeckFilterState {
  return {
    search: '',
    kind: 'all',
    factor: 'leader',
    cost: 'all',
    soul: 'all',
    effect: 'all',
    sort: 'cost-asc',
    filtersOpen: false,
  };
}

export function createDeckBuilderState(initialDeckId?: string): DeckBuilderState {
  const src = initialDeckId ? getDeckById(initialDeckId) : getAllDecks()[0];
  return {
    editing: structuredClone(src),
    dirty: false,
    hoveredDefId: src.leaderId,
    toast: null,
    filter: createDefaultFilter(),
    undo: [],
    ask: null,
  };
}

function countActiveFilters(f: DeckFilterState): number {
  let n = 0;
  if (f.search.trim()) n++;
  if (f.factor !== 'leader') n++;
  if (f.cost !== 'all') n++;
  if (f.soul !== 'all') n++;
  if (f.effect !== 'all') n++;
  return n;
}

function matchesEffectFilter(def: CardDef, eff: DeckEffectFilter): boolean {
  if (eff === 'all') return true;
  const txt = `${def.name} ${def.text}`.toLowerCase();
  switch (eff) {
    case 'quick':
      return def.kind === 'quick' || txt.includes('quick');
    case 'sb':
      return txt.includes('sb(') || txt.includes('soulbreak') || def.triggerType === 'Haunted';
    case 'invoke':
      return def.keywords?.includes('invoke') === true || txt.includes('invoke');
    case 'draw':
      return txt.includes('จั่ว');
    case 'destroy':
      return txt.includes('ทำลาย') || txt.includes('ลงสุสาน');
    case 'buff':
      return txt.includes('พลัง +') || txt.includes('พลัง -') || txt.includes('เลือด +');
    case 'intercept':
      return txt.includes('รับแทน');
    case 'counter':
      return def.keywords?.includes('counter') === true || txt.includes('สวนกลับ');
  }
}

export function getFilteredCardPool(db: DeckBuilderState): CardDef[] {
  const f = db.filter;
  const q = f.search.trim().toLowerCase();
  const leaderFactors = getLeaderFactors(db.editing.leaderId);

  const list = ALL_COLLECTIBLE_CARDS.filter((def) => {
    if (f.kind !== 'all' && def.kind !== f.kind) return false;

    if (f.factor === 'leader') {
      if (!isCardAllowedForLeader(def, db.editing.leaderId)) return false;
    } else if (f.factor !== 'all') {
      if (def.factor !== f.factor) return false;
    }

    if (f.cost !== 'all') {
      if (f.cost === '6+') {
        if (def.cost < 6) return false;
      } else if (def.cost !== Number(f.cost)) {
        return false;
      }
    }

    if (f.soul !== 'all' && def.soul !== Number(f.soul)) return false;

    if (!matchesEffectFilter(def, f.effect)) return false;

    if (q) {
      const hay = `${def.name} ${def.text} ${def.factor} ${FACTOR_META[def.factor].th} ${def.kind} ${def.triggerType ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  list.sort((a, b) => {
    // Always prioritize Leader-legal cards when factor === 'all'
    if (f.factor === 'all') {
      const aOk = a.kind === 'trigger' || a.factor === 'None' || leaderFactors.includes(a.factor) ? 0 : 1;
      const bOk = b.kind === 'trigger' || b.factor === 'None' || leaderFactors.includes(b.factor) ? 0 : 1;
      if (aOk !== bOk) return aOk - bOk;
    }
    switch (f.sort) {
      case 'cost-asc':
        return a.cost - b.cost || a.name.localeCompare(b.name, 'th');
      case 'cost-desc':
        return b.cost - a.cost || a.name.localeCompare(b.name, 'th');
      case 'soul-desc':
        return b.soul - a.soul || a.cost - b.cost;
      case 'power-desc':
        return (b.power ?? -1) - (a.power ?? -1) || a.cost - b.cost;
      case 'hp-desc':
        return (b.hp ?? -1) - (a.hp ?? -1) || a.cost - b.cost;
      case 'name-asc':
        return a.name.localeCompare(b.name, 'th');
    }
  });

  return list;
}

function renderMiniDeckTile(
  def: CardDef,
  countInDeck: number,
  mode: 'deck' | 'pool',
  allowed: boolean,
  leaderId: string
): string {
  const works = abilityWorksWithLeader(def, leaderId);
  const meta = FACTOR_META[def.factor];
  const maxC = getMaxCopiesForCard(def);
  const atMax = mode === 'pool' && countInDeck >= maxC;
  const action = mode === 'deck' ? 'db-remove-card' : 'db-add-card';

  const artInner = def.art
    ? `<img class="db-tile-img" src="${def.art}" alt="${escapeHtml(def.name)}" decoding="async" />`
    : `<div class="db-tile-emblem" style="color:${meta.color};">${factorIcon(def.factor, 28)}</div>`;

  const statBadge =
    def.kind === 'unit'
      ? `<span class="db-tile-stat">${def.power ?? 0}/${def.hp ?? 0}</span>`
      : `<span class="db-tile-kind">${def.kind === 'quick' ? 'Q' : def.kind === 'domain' ? 'D' : def.kind === 'trigger' ? 'T' : 'S'}</span>`;

  const countBadge =
    mode === 'pool'
      ? `<div class="db-tile-count ${atMax ? 'max' : countInDeck > 0 ? 'has' : ''}">${countInDeck}/${maxC === 15 ? '∞' : maxC}</div>`
      : `<div class="db-tile-copies">×${countInDeck}</div>
         ${countInDeck < maxC ? `<button class="db-tile-plus" data-action="db-add-card" data-def-id="${def.id}" title="เพิ่มอีก 1 ใบ">+</button>` : ''}`;
  const deadBadge = works ? '' : `<div class="db-tile-dead">เฉพาะ ${escapeHtml(def.leaderKeyword!)}</div>`;

  return `
    <div
      class="db-card-tile ${works ? '' : 'no-effect'} ${!allowed ? 'disallowed' : ''} ${atMax ? 'at-max' : ''}"
      style="--tile-accent:${def.accentColor};"
      data-action="${action}"
      data-def-id="${def.id}"
      data-db-hover="${def.id}"
      title="${escapeHtml(def.name)} (Cost ${def.cost} · Soul ${def.soul}) — ${mode === 'deck' ? 'คลิกเพื่อเอาออก 1 ใบ · กด + เพื่อเพิ่ม' : 'คลิกซ้ายเพิ่ม / คลิกขวาเอาออก'}"
    >
      <div class="db-tile-art" style="background: radial-gradient(circle at 50% 35%, ${def.accentColor}55, #0f172a);">
        ${artInner}
      </div>
      <div class="db-tile-top">
        <span class="db-tile-cost">${def.cost}</span>
        <span class="db-tile-soul">${uiIcon('soul', 9)}${def.soul}</span>
      </div>
      ${statBadge}
      ${countBadge}
      ${deadBadge}
      <div class="db-tile-name">${escapeHtml(def.name)}</div>
    </div>
  `;
}

function renderHoverPreview(defId: string | null): string {
  const def = defId ? getCardDef(defId) : null;
  if (!def) {
    return `<div class="db-preview-empty">เอาเมาส์ชี้การ์ดใบใดก็ได้เพื่อดูรายละเอียดเต็ม</div>`;
  }
  const meta = FACTOR_META[def.factor];
  const artHtml = def.art
    ? `<img src="${def.art}" alt="${escapeHtml(def.name)}" />`
    : `<div class="db-preview-emblem" style="color:${meta.color};">${factorIcon(def.factor, 44)}</div>`;

  const tags: string[] = [];
  if (def.kind !== 'leader') {
    tags.push(`Cost ${def.cost}`);
    tags.push(`Soul ${def.soul}`);
  }
  if (def.kind === 'unit') {
    tags.push(`พลัง ${def.power ?? 0}`);
    tags.push(`เลือด ${def.hp ?? 0}`);
    tags.push(`BP ${def.bp ?? 1}`);
  } else if (def.kind === 'trigger') {
    tags.push(`Phenomenon: ${def.triggerType}`);
  } else if (def.kind !== 'leader') {
    tags.push(def.kind === 'quick' ? 'เวท Quick' : def.kind === 'domain' ? 'Domain' : 'เวทปกติ');
  }
  if (def.keywords?.includes('counter')) tags.push('สวนกลับ');
  if (def.keywords?.includes('leapGuard')) tags.push('โดดรับ');
  if (def.keywords?.includes('invoke')) tags.push('Invoke');

  return `
    <div class="db-preview-art" style="border-color:${def.accentColor};">${artHtml}</div>
    <div class="db-preview-info">
      <div class="db-preview-head">
        <span class="db-preview-name">${escapeHtml(def.name)}</span>
        ${factorTags(def)}
        ${tags.map((t) => `<span class="zoom-tag">${t}</span>`).join('')}
      </div>
      <div class="db-preview-text">${formatCardTextWithKeywords(def.text)}</div>
    </div>
  `;
}

function renderAnalysis(deck: SavedDeck): string {
  const a = analyzeDeck(deck);
  const peak = Math.max(1, ...a.curve);
  const bars = a.curve
    .map(
      (n, i) => `
        <div class="db-bar" title="Cost ${i}${i === 5 ? ' ขึ้นไป' : ''}: ${n} ใบ">
          <span class="db-bar-n">${n}</span>
          <div class="db-bar-fill" style="height:${Math.round((n / peak) * 24)}px;"></div>
          <span class="db-bar-cost">${i}${i === 5 ? '+' : ''}</span>
        </div>`
    )
    .join('');
  const tips =
    a.tips.length > 0
      ? a.tips.map((t) => `<div class="db-tip">${uiIcon('warning', 12)} <span>${escapeHtml(t)}</span></div>`).join('')
      : `<div class="db-tip ok">${uiIcon('check', 12)} <span>${a.units + a.spells >= 30 ? 'สัดส่วนการ์ดสมดุลดี' : 'ใส่การ์ดเพิ่มเพื่อดูคำแนะนำ'}</span></div>`;
  return `
    <div class="db-analysis">
      <div class="db-curve-wrap"><span class="db-curve-label">Cost</span><div class="db-curve">${bars}</div></div>
      <div class="db-astats">
        <span>ยูนิต <strong>${a.units}</strong></span>
        <span>เวท/Domain <strong>${a.spells}</strong></span>
        <span>Cost เฉลี่ย <strong>${a.avgCost.toFixed(1)}</strong></span>
        <span>Soul เฉลี่ย <strong>${a.avgSoul.toFixed(1)}</strong></span>
      </div>
      <div class="db-tips">${tips}</div>
    </div>
  `;
}

function renderAsk(db: DeckBuilderState): string {
  if (!db.ask) return '';
  const name = escapeHtml(db.editing.name);
  const [title, buttons] =
    db.ask.type === 'delete'
      ? [
          `ลบเด็ค "${name}" ถาวรใช่ไหม? กู้คืนไม่ได้`,
          `<button class="btn btn-danger" data-action="db-ask-delete">ลบเด็ค</button>`,
        ]
      : [
          `เด็ค "${name}" ยังไม่ได้บันทึก`,
          `<button class="btn btn-gold" data-action="db-ask-save">บันทึกแล้วไปต่อ</button>
           <button class="btn btn-danger" data-action="db-ask-discard">ไม่บันทึก</button>`,
        ];
  return `
    <div class="zone-modal-backdrop" data-action="db-ask-cancel">
      <div class="db-ask" data-action="noop">
        <div class="db-ask-title">${title}</div>
        <div class="db-ask-btns">
          ${buttons}
          <button class="btn" data-action="db-ask-cancel">กลับไปแก้ต่อ</button>
        </div>
      </div>
    </div>
  `;
}

export function renderDeckBuilder(db: DeckBuilderState): string {
  const allDecks = getAllDecks();
  const validation = validateDeck(db.editing);
  const leaderDef = getCardDef(db.editing.leaderId);
  const leaderFactors = getLeaderFactors(db.editing.leaderId);
  const activeFilterCount = countActiveFilters(db.filter);
  const pool = getFilteredCardPool(db);

  // One tile per card with its number of copies, so the whole deck fits on screen
  const deckTiles = (isTrigger: boolean): string =>
    [...db.editing.entries]
      .filter((e) => e.count > 0)
      .map((e) => ({ def: getCardDef(e.defId), count: e.count }))
      .filter(({ def }) => (isTrigger ? def.kind === 'trigger' : def.kind !== 'trigger'))
      .sort((a, b) => a.def.cost - b.def.cost || a.def.name.localeCompare(b.def.name, 'th'))
      .map(({ def, count }) => renderMiniDeckTile(def, count, 'deck', true, db.editing.leaderId))
      .join('');

  const mainTiles = deckTiles(false);
  const triggerTiles = deckTiles(true);

  const deckOptionsHtml = allDecks
    .map(
      (d) =>
        `<option value="${escapeHtml(d.id)}" ${d.id === db.editing.id ? 'selected' : ''}>${d.builtIn ? '[เริ่มต้น] ' : '[ของฉัน] '}${escapeHtml(d.name)}</option>`
    )
    .join('');

  const leaderBtnsHtml = ALL_LEADERS.map((l) => {
    const selected = l.id === db.editing.leaderId;
    return `
      <button class="db-leader-pill ${selected ? 'active' : ''}" data-action="db-set-leader" data-leader-id="${l.id}" data-db-hover="${l.id}">
        ${l.art ? `<img src="${l.art}" alt="" />` : ''}
        <span>
          <strong>${escapeHtml(l.name.split(',')[0])}</strong>
          ${factorTags(l, 'sm')}
        </span>
      </button>
    `;
  }).join('');

  const chip = (action: string, attr: string, val: string, label: string, active: boolean) =>
    `<button class="db-fchip ${active ? 'active' : ''}" data-action="${action}" data-${attr}="${val}">${label}</button>`;

  const filterDrawerHtml = db.filter.filtersOpen
    ? `
      <div class="db-filter-drawer">
        <div class="db-frow">
          <span class="db-flabel">Factor</span>
          <div class="db-fchips">
            ${chip('db-filter-factor', 'val', 'leader', `ตาม Leader (${leaderFactors.join('/')})`, db.filter.factor === 'leader')}
            ${chip('db-filter-factor', 'val', 'all', 'ทั้งหมด', db.filter.factor === 'all')}
            ${(['Hex', 'Lore', 'Resonance', 'Aegis', 'Requiem', 'Havoc', 'Solace', 'Cascade', 'Entropy', 'None'] as Factor[])
              .map((fac) => chip('db-filter-factor', 'val', fac, fac === 'None' ? 'กลาง' : fac, db.filter.factor === fac))
              .join('')}
          </div>
        </div>
        <div class="db-frow">
          <span class="db-flabel">Cost</span>
          <div class="db-fchips">
            ${(['all', '0', '1', '2', '3', '4', '5', '6+'] as const)
              .map((c) => chip('db-filter-cost', 'val', c, c === 'all' ? 'ทั้งหมด' : c, db.filter.cost === c))
              .join('')}
          </div>
        </div>
        <div class="db-frow">
          <span class="db-flabel">Soul</span>
          <div class="db-fchips">
            ${(['all', '0', '1', '2', '3', '4', '5'] as const)
              .map((s) => chip('db-filter-soul', 'val', s, s === 'all' ? 'ทั้งหมด' : s, db.filter.soul === s))
              .join('')}
          </div>
        </div>
        <div class="db-frow">
          <span class="db-flabel">เอฟเฟค</span>
          <div class="db-fchips">
            ${(
              [
                ['all', 'ทั้งหมด'],
                ['quick', 'Quick'],
                ['sb', 'SB'],
                ['invoke', 'Invoke'],
                ['draw', 'จั่ว'],
                ['destroy', 'ทำลาย'],
                ['buff', 'บัฟ/ดีบัฟ'],
                ['intercept', 'รับแทน'],
                ['counter', 'สวนกลับ'],
              ] as const
            )
              .map(([k, lbl]) => chip('db-filter-effect', 'val', k, lbl, db.filter.effect === k))
              .join('')}
          </div>
        </div>
      </div>
    `
    : '';

  return `
    <div class="db-screen">
      <!-- Master Duel Top Bar -->
      <div class="db-topbar">
        <div class="db-topbar-left">
          <button class="btn" data-action="back-menu" style="width:auto;padding:7px 14px;">${uiIcon('home', 14)} หน้าหลัก</button>
          <select id="db-deck-select" class="db-select" title="เลือกเด็คที่จะแก้ไข">
            ${deckOptionsHtml}
          </select>
          <button class="btn" data-action="db-new-deck" style="width:auto;padding:7px 12px;">+ เด็คใหม่</button>
          <button class="btn" data-action="db-duplicate-deck" style="width:auto;padding:7px 12px;">${uiIcon('copy', 13)} ทำสำเนา</button>
          ${
            !db.editing.builtIn
              ? `<button class="btn btn-danger" data-action="db-delete-deck" style="width:auto;padding:7px 12px;">ลบเด็ค</button>`
              : ''
          }
        </div>

        <div class="db-topbar-right">
          <div class="db-status-pill ${validation.valid ? 'valid' : 'invalid'}" title="${escapeHtml(validation.errors.join(' · ') || 'เด็คถูกต้องพร้อมเล่น!')}">
            ${validation.valid ? uiIcon('check', 14) : uiIcon('warning', 14)}
            <span>รวม ${validation.totalCards}/60 · หลัก ${validation.mainCount}/45 · Phenomenon ${validation.triggerCount}/15</span>
          </div>
          <button class="btn btn-primary" data-action="go-practice-setup" style="width:auto;padding:7px 14px;">${uiIcon('flask', 14)} ลองเด็คนี้</button>
          <button class="btn btn-gold db-save-btn" data-action="db-save-deck" style="width:auto;padding:7px 22px;">
            ${uiIcon('check', 14)} SAVE${db.dirty ? ' *' : ''}
          </button>
        </div>
      </div>

      <!-- Main Split Body -->
      <div class="db-body">
        <!-- LEFT: Deck Name, Leader, Main Deck Grid (45), Trigger Grid (15), Hover Preview -->
        <div class="db-left">
          <div class="db-deck-bar">
            <div class="db-name-wrap">
              <span class="db-name-icon">${uiIcon('book', 15)}</span>
              <input
                id="db-deck-name"
                class="db-name-input"
                type="text"
                maxlength="32"
                value="${escapeHtml(db.editing.name)}"
                placeholder="ตั้งชื่อเด็ค..."
              />
            </div>
            <div class="db-leader-row">${leaderBtnsHtml}</div>
            <div class="db-deck-tools">
              <button class="btn" data-action="db-undo" ${db.undo.length === 0 ? 'disabled' : ''} title="ย้อนการแก้ไขล่าสุด">${uiIcon('undo', 12)} ย้อนกลับ</button>
              <button class="btn btn-primary" data-action="db-auto-fill" ${validation.totalCards >= 60 ? 'disabled' : ''} title="เก็บการ์ดที่เลือกไว้ แล้วเติมส่วนที่ขาดให้ครบ 60 ใบ">เติมให้ครบ</button>
              <button class="btn" data-action="db-load-starter" title="เปลี่ยนการ์ดทั้งหมดเป็นเด็คเริ่มต้นของ Leader นี้">ใช้เด็คเริ่มต้น</button>
              <button class="btn btn-danger" data-action="db-clear-deck" title="เอาการ์ดทั้งหมดออก">ล้าง</button>
            </div>
          </div>

          ${
            !validation.valid
              ? `<div class="db-val-banner" title="${escapeHtml(validation.errors.join(' · '))}">${uiIcon('warning', 14)} <span>${escapeHtml(validation.errors.join(' · '))}</span></div>`
              : ''
          }

          ${renderAnalysis(db.editing)}

          <div class="db-deck-scroll">
            <div class="db-section-head">
              <span>Main Deck (การ์ดหลัก · ${escapeHtml(leaderDef.name.split(',')[0])})</span>
              <strong class="${validation.mainCount === 45 ? 'ok' : ''}">${validation.mainCount} / 45</strong>
            </div>
            <div class="db-deck-grid">
              ${
                mainTiles ||
                '<div class="db-grid-empty">คลิกการ์ดทางฝั่งขวาเพื่อใส่เข้า Main Deck (45 ใบ)</div>'
              }
            </div>

            <div class="db-section-head" style="margin-top:12px;">
              <span>Phenomenon Deck (Recovery / Vengeance สูงสุดอย่างละ 4 ใบ)</span>
              <strong class="${validation.triggerCount === 15 ? 'ok' : ''}">${validation.triggerCount} / 15</strong>
            </div>
            <div class="db-deck-grid db-trigger-grid">
              ${
                triggerTiles ||
                '<div class="db-grid-empty">คลิกการ์ด Phenomenon ทางฝั่งขวาเพื่อใส่ให้ครบ 15 ใบ</div>'
              }
            </div>
          </div>

          <div class="db-preview-bar" id="db-preview-bar">
            ${renderHoverPreview(db.hoveredDefId)}
          </div>
        </div>

        <!-- RIGHT: Master Duel Card List + Search + Complete Filters -->
        <div class="db-right">
          <div class="db-right-tabs">
            <div class="db-tab active">${uiIcon('cards', 14)} Card List (${pool.length})</div>
          </div>

          <div class="db-search-bar">
            <input
              id="db-search-input"
              class="db-search-input"
              type="text"
              value="${escapeHtml(db.filter.search)}"
              placeholder="ค้นหาชื่อการ์ด หรือคำในเอฟเฟค..."
            />
          </div>

          <div class="db-filter-toolbar">
            <button class="btn ${db.filter.filtersOpen ? 'btn-primary' : ''}" data-action="db-toggle-filters" style="flex:1;padding:6px 8px;font-size:12px;">
              ตัวกรอง${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
            <select id="db-sort-select" class="db-select db-sort-select" title="เรียงลำดับการ์ด">
              <option value="cost-asc" ${db.filter.sort === 'cost-asc' ? 'selected' : ''}>Cost: น้อย → มาก</option>
              <option value="cost-desc" ${db.filter.sort === 'cost-desc' ? 'selected' : ''}>Cost: มาก → น้อย</option>
              <option value="soul-desc" ${db.filter.sort === 'soul-desc' ? 'selected' : ''}>Soul: มาก → น้อย</option>
              <option value="power-desc" ${db.filter.sort === 'power-desc' ? 'selected' : ''}>พลัง: มาก → น้อย</option>
              <option value="hp-desc" ${db.filter.sort === 'hp-desc' ? 'selected' : ''}>เลือด: มาก → น้อย</option>
              <option value="name-asc" ${db.filter.sort === 'name-asc' ? 'selected' : ''}>ชื่อ: ก → ฮ</option>
            </select>
            <button class="btn" data-action="db-reset-filters" style="width:auto;padding:6px 10px;font-size:12px;" title="ล้างตัวกรองทั้งหมด">ล้าง</button>
          </div>

        <div class="db-fchips db-kind-row">
            ${chip('db-filter-kind', 'val', 'all', 'ทั้งหมด', db.filter.kind === 'all')}
            ${chip('db-filter-kind', 'val', 'unit', 'ยูนิต', db.filter.kind === 'unit')}
            ${chip('db-filter-kind', 'val', 'spell', 'เวทปกติ', db.filter.kind === 'spell')}
            ${chip('db-filter-kind', 'val', 'quick', 'Quick', db.filter.kind === 'quick')}
            ${chip('db-filter-kind', 'val', 'domain', 'Domain', db.filter.kind === 'domain')}
            ${chip('db-filter-kind', 'val', 'trigger', 'Phenomenon', db.filter.kind === 'trigger')}
          </div>

          ${filterDrawerHtml}

          <div class="db-pool-scroll">
            <div class="db-pool-grid">
              ${
                pool.length > 0
                  ? pool
                      .map((def) =>
                        renderMiniDeckTile(
                          def,
                          getDeckCardCount(db.editing, def.id),
                          'pool',
                          isCardAllowedForLeader(def, db.editing.leaderId),
                          db.editing.leaderId
                        )
                      )
                      .join('')
                  : '<div class="db-grid-empty">ไม่พบการ์ดที่ตรงกับตัวกรอง</div>'
              }
            </div>
          </div>
        </div>
      </div>

      ${renderAsk(db)}
      ${db.toast ? `<div class="online-toast">${escapeHtml(db.toast)}</div>` : ''}
    </div>
  `;
}

export function updateDeckBuilderHoverPreview(defId: string): void {
  const el = document.getElementById('db-preview-bar');
  if (el) el.innerHTML = renderHoverPreview(defId);
}

function remember(db: DeckBuilderState): void {
  db.undo.push(structuredClone(db.editing));
  if (db.undo.length > 50) db.undo.shift();
}

function openDeck(db: DeckBuilderState, deck: SavedDeck): void {
  db.editing = structuredClone(deck);
  db.dirty = false;
  db.undo = [];
  db.hoveredDefId = deck.leaderId;
}

function saveDeck(db: DeckBuilderState): void {
  // A starter deck saves as a new deck; do not let it keep the starter's name
  if (db.editing.builtIn && db.editing.name === getDeckById(db.editing.id).name) {
    db.editing.name = `เด็ค ${getCardDef(db.editing.leaderId).name.split(',')[0]} ของฉัน`;
  }
  db.editing = structuredClone(upsertCustomDeck(db.editing));
  db.dirty = false;
}

/** Opens another deck, asking first when the current one has unsaved changes. */
export function switchDeck(db: DeckBuilderState, deckId: string, rerender: () => void): void {
  if (db.dirty) db.ask = { type: 'leave', next: { deckId } };
  else openDeck(db, getDeckById(deckId));
  playSfx('ui_click');
  rerender();
}

/** Actions that would throw away unsaved changes. */
const LEAVING = new Set(['back-menu', 'go-practice-setup', 'db-new-deck']);

/** Handles click/change actions for Deck Builder; returns true if handled. */
export function handleDeckBuilderAction(
  db: DeckBuilderState,
  action: string,
  target: HTMLElement,
  rerender: () => void
): boolean {
  const showToast = (msg: string) => {
    db.toast = msg;
    rerender();
    setTimeout(() => {
      if (db.toast === msg) {
        db.toast = null;
        rerender();
      }
    }, 2400);
  };

  if (db.dirty && LEAVING.has(action)) {
    db.ask = { type: 'leave', next: { action } };
    playSfx('ui_click');
    rerender();
    return true;
  }

  switch (action) {
    case 'db-ask-cancel':
      db.ask = null;
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-ask-save':
    case 'db-ask-discard': {
      if (db.ask?.type !== 'leave') return true;
      const { next } = db.ask;
      db.ask = null;
      if (action === 'db-ask-save') saveDeck(db);
      else openDeck(db, getDeckById(db.editing.id));
      if ('deckId' in next) {
        switchDeck(db, next.deckId, rerender);
      } else {
        rerender();
        // Now that nothing is unsaved, press the button the player wanted
        document.querySelector<HTMLElement>(`.db-topbar [data-action="${next.action}"]`)?.click();
      }
      return true;
    }
    case 'db-ask-delete':
      if (db.ask?.type !== 'delete') return true;
      db.ask = null;
      deleteCustomDeck(db.editing.id);
      openDeck(db, getAllDecks()[0]);
      playSfx('ui_click');
      showToast('ลบเด็คเรียบร้อยแล้ว');
      return true;
    case 'db-undo': {
      const prev = db.undo.pop();
      if (!prev) return true;
      db.editing = prev;
      db.dirty = true;
      playSfx('ui_click');
      rerender();
      return true;
    }
    case 'db-add-card': {
      const defId = target.dataset.defId;
      if (!defId) return true;
      const before = structuredClone(db.editing);
      const res = addCardToDeck(db.editing, defId);
      if (res.ok) {
        db.undo.push(before);
        db.dirty = true;
        playSfx('draw');
        rerender();
      } else {
        playSfx('ui_click');
        showToast(res.reason ?? 'ใส่การ์ดไม่ได้');
      }
      return true;
    }
    case 'db-remove-card': {
      const defId = target.dataset.defId;
      if (!defId) return true;
      if (getDeckCardCount(db.editing, defId) > 0) {
        remember(db);
        removeCardFromDeck(db.editing, defId);
        db.dirty = true;
        playSfx('ui_click');
        rerender();
      }
      return true;
    }
    case 'db-set-leader': {
      const leaderId = target.dataset.leaderId;
      if (!leaderId || leaderId === db.editing.leaderId) return true;
      remember(db);
      const countBefore = validateDeck(db.editing).totalCards;
      db.editing.leaderId = leaderId;
      db.hoveredDefId = leaderId;
      // Remove cards that no longer match the new Leader's Factors
      db.editing.entries = db.editing.entries.filter((e) => {
        const def = getCardDef(e.defId);
        return isCardAllowedForLeader(def, leaderId);
      });
      db.dirty = true;
      playSfx('ui_click');
      const dropped = countBefore - validateDeck(db.editing).totalCards;
      if (dropped > 0) showToast(`เอาการ์ดที่ไม่ตรง Factor ออก ${dropped} ใบ · กด "เติมให้ครบ" ได้เลย`);
      else rerender();
      return true;
    }
    case 'db-auto-fill': {
      remember(db);
      const added = fillDeck(db.editing);
      db.dirty = true;
      playSfx('summon');
      showToast(`เติมการ์ดให้ ${added} ใบ โดยเก็บใบที่คุณเลือกไว้ครบ`);
      return true;
    }
    case 'db-load-starter': {
      remember(db);
      db.editing.entries = cloneStarterForLeader(db.editing.leaderId);
      db.dirty = true;
      playSfx('summon');
      showToast('เปลี่ยนเป็นการ์ดจากเด็คเริ่มต้นแล้ว');
      return true;
    }
    case 'db-clear-deck': {
      if (db.editing.entries.length === 0) return true;
      remember(db);
      db.editing.entries = [];
      db.dirty = true;
      playSfx('ui_click');
      rerender();
      return true;
    }
    case 'db-new-deck': {
      openDeck(db, {
        id: `custom-${Date.now()}`,
        name: 'เด็คใหม่ของฉัน',
        leaderId: db.editing.leaderId,
        entries: [],
        builtIn: false,
      });
      playSfx('ui_click');
      rerender();
      return true;
    }
    case 'db-duplicate-deck': {
      db.editing = {
        id: `custom-${Date.now()}`,
        name: `${db.editing.name} (สำเนา)`,
        leaderId: db.editing.leaderId,
        entries: db.editing.entries.map((e) => ({ ...e })),
        builtIn: false,
      };
      db.dirty = true;
      playSfx('ui_click');
      showToast('ทำสำเนาเด็คแล้ว กด SAVE เพื่อบันทึก');
      return true;
    }
    case 'db-delete-deck': {
      if (db.editing.builtIn) return true;
      db.ask = { type: 'delete' };
      playSfx('ui_click');
      rerender();
      return true;
    }
    case 'db-save-deck': {
      const wasBuiltIn = db.editing.builtIn;
      saveDeck(db);
      playSfx('trigger');
      const { name } = db.editing;
      showToast(
        !validateDeck(db.editing).valid
          ? `บันทึก "${name}" แล้ว แต่ยังใช้เล่นไม่ได้จนกว่าการ์ดจะครบ`
          : wasBuiltIn
            ? `บันทึกเป็นเด็คของคุณแล้ว เด็คเริ่มต้นยังอยู่เหมือนเดิม`
            : `บันทึกเด็ค "${name}" เรียบร้อยแล้ว!`
      );
      return true;
    }
    case 'db-toggle-filters':
      db.filter.filtersOpen = !db.filter.filtersOpen;
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-reset-filters':
      db.filter = { ...createDefaultFilter(), filtersOpen: db.filter.filtersOpen };
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-filter-kind':
      db.filter.kind = (target.dataset.val as DeckFilterState['kind']) ?? 'all';
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-filter-factor':
      db.filter.factor = (target.dataset.val as DeckFilterState['factor']) ?? 'leader';
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-filter-cost':
      db.filter.cost = (target.dataset.val as DeckFilterState['cost']) ?? 'all';
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-filter-soul':
      db.filter.soul = (target.dataset.val as DeckFilterState['soul']) ?? 'all';
      playSfx('ui_click');
      rerender();
      return true;
    case 'db-filter-effect':
      db.filter.effect = (target.dataset.val as DeckEffectFilter) ?? 'all';
      playSfx('ui_click');
      rerender();
      return true;
    default:
      return false;
  }
}
