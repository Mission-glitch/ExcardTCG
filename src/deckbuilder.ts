// Master Duel-inspired Deck Builder UI for Excard
import { FACTOR_META, getCardDef } from '../shared/cards';
import { CardDef, CardKind, Factor } from '../shared/types';
import {
  addCardToDeck,
  ALL_COLLECTIBLE_CARDS,
  ALL_LEADERS,
  cloneStarterForLeader,
  deleteCustomDeck,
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
    filtersOpen: true,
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
  };
}

function countActiveFilters(f: DeckFilterState): number {
  let n = 0;
  if (f.search.trim()) n++;
  if (f.kind !== 'all') n++;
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

function renderMiniDeckTile(def: CardDef, countInDeck: number, mode: 'deck' | 'pool', allowed: boolean): string {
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
      : '';

  return `
    <div
      class="db-card-tile ${!allowed ? 'disallowed' : ''} ${atMax ? 'at-max' : ''}"
      style="--tile-accent:${def.accentColor};"
      data-action="${action}"
      data-def-id="${def.id}"
      data-db-hover="${def.id}"
      title="${escapeHtml(def.name)} (Cost ${def.cost} · Soul ${def.soul}) — ${mode === 'deck' ? 'คลิกเพื่อเอาออก 1 ใบ' : 'คลิกซ้ายเพิ่ม / คลิกขวาเอาออก'}"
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
  if (def.keywords?.includes('invoke')) tags.push('Invoke');

  return `
    <div class="db-preview-art" style="border-color:${def.accentColor};">${artHtml}</div>
    <div class="db-preview-info">
      <div class="db-preview-head">
        <span class="db-preview-name">${escapeHtml(def.name)}</span>
        <span class="zoom-tag" style="border-color:${meta.color};color:${meta.color};">${factorIcon(def.factor, 13)} ${def.factors ? def.factors.join(' / ') : def.factor}</span>
        ${tags.map((t) => `<span class="zoom-tag">${t}</span>`).join('')}
      </div>
      <div class="db-preview-text">${formatCardTextWithKeywords(def.text)}</div>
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

  // Expand entries into individual card tiles sorted by cost -> name (just like Master Duel!)
  const expandEntries = (isTrigger: boolean): CardDef[] => {
    const out: CardDef[] = [];
    const sorted = [...db.editing.entries]
      .filter((e) => e.count > 0)
      .map((e) => ({ def: getCardDef(e.defId), count: e.count }))
      .filter(({ def }) => (isTrigger ? def.kind === 'trigger' : def.kind !== 'trigger'))
      .sort((a, b) => a.def.cost - b.def.cost || a.def.name.localeCompare(b.def.name, 'th'));
    for (const item of sorted) {
      for (let i = 0; i < item.count; i++) out.push(item.def);
    }
    return out;
  };

  const mainCards = expandEntries(false);
  const triggerCards = expandEntries(true);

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
          <small>${l.factors ? l.factors.join(' / ') : l.factor}</small>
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
          <span class="db-flabel">ประเภท</span>
          <div class="db-fchips">
            ${chip('db-filter-kind', 'val', 'all', 'ทั้งหมด', db.filter.kind === 'all')}
            ${chip('db-filter-kind', 'val', 'unit', 'ยูนิต', db.filter.kind === 'unit')}
            ${chip('db-filter-kind', 'val', 'spell', 'เวทปกติ', db.filter.kind === 'spell')}
            ${chip('db-filter-kind', 'val', 'quick', 'Quick', db.filter.kind === 'quick')}
            ${chip('db-filter-kind', 'val', 'domain', 'Domain', db.filter.kind === 'domain')}
            ${chip('db-filter-kind', 'val', 'trigger', 'Phenomenon', db.filter.kind === 'trigger')}
          </div>
        </div>
        <div class="db-frow">
          <span class="db-flabel">Factor</span>
          <div class="db-fchips">
            ${chip('db-filter-factor', 'val', 'leader', `ตาม Leader (${leaderFactors.join('/')})`, db.filter.factor === 'leader')}
            ${chip('db-filter-factor', 'val', 'all', 'ทั้งหมด', db.filter.factor === 'all')}
            ${(['Hex', 'Lore', 'Resonance', 'Aegis', 'None'] as Factor[])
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
          <button class="btn btn-primary" data-action="go-practice-setup" style="width:auto;padding:7px 14px;">${uiIcon('flask', 14)} ไปโหมดทดลอง</button>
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
              <button class="btn" data-action="db-auto-fill" style="width:auto;padding:5px 10px;font-size:11.5px;" title="เติมการ์ดให้ครบจากเด็คเริ่มต้นของ Leader นี้">AUTO</button>
              <button class="btn btn-danger" data-action="db-clear-deck" style="width:auto;padding:5px 10px;font-size:11.5px;" title="ล้างการ์ดทั้งหมดในเด็ค">ล้าง</button>
            </div>
          </div>

          ${
            !validation.valid
              ? `<div class="db-val-banner">${uiIcon('warning', 14)} <span>${escapeHtml(validation.errors.join(' · '))}</span></div>`
              : ''
          }

          <div class="db-deck-scroll">
            <div class="db-section-head">
              <span>Main Deck (การ์ดหลัก · ${escapeHtml(leaderDef.name.split(',')[0])})</span>
              <strong class="${validation.mainCount === 45 ? 'ok' : ''}">${validation.mainCount} / 45</strong>
            </div>
            <div class="db-deck-grid">
              ${
                mainCards.length > 0
                  ? mainCards.map((def) => renderMiniDeckTile(def, getDeckCardCount(db.editing, def.id), 'deck', true)).join('')
                  : '<div class="db-grid-empty">คลิกการ์ดทางฝั่งขวาเพื่อใส่เข้า Main Deck (45 ใบ)</div>'
              }
            </div>

            <div class="db-section-head" style="margin-top:12px;">
              <span>Phenomenon Deck (Heal / Vengeance สูงสุดอย่างละ 4 ใบ)</span>
              <strong class="${validation.triggerCount === 15 ? 'ok' : ''}">${validation.triggerCount} / 15</strong>
            </div>
            <div class="db-deck-grid db-trigger-grid">
              ${
                triggerCards.length > 0
                  ? triggerCards.map((def) => renderMiniDeckTile(def, getDeckCardCount(db.editing, def.id), 'deck', true)).join('')
                  : '<div class="db-grid-empty">คลิกการ์ดPhenomenonทางฝั่งขวาเพื่อใส่ให้ครบ 15 ใบ</div>'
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
                          isCardAllowedForLeader(def, db.editing.leaderId)
                        )
                      )
                      .join('')
                  : '<div class="db-grid-empty">ไม่พบการ์ดที่ตรงกับตัวกรอง</div>'
              }
            </div>
          </div>
        </div>
      </div>

      ${db.toast ? `<div class="online-toast">${escapeHtml(db.toast)}</div>` : ''}
    </div>
  `;
}

export function updateDeckBuilderHoverPreview(defId: string): void {
  const el = document.getElementById('db-preview-bar');
  if (el) el.innerHTML = renderHoverPreview(defId);
}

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

  switch (action) {
    case 'db-add-card': {
      const defId = target.dataset.defId;
      if (!defId) return true;
      const res = addCardToDeck(db.editing, defId);
      if (res.ok) {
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
      if (removeCardFromDeck(db.editing, defId)) {
        db.dirty = true;
        playSfx('ui_click');
        rerender();
      }
      return true;
    }
    case 'db-set-leader': {
      const leaderId = target.dataset.leaderId;
      if (!leaderId || leaderId === db.editing.leaderId) return true;
      db.editing.leaderId = leaderId;
      // Remove cards that no longer match the new Leader's Factors
      db.editing.entries = db.editing.entries.filter((e) => {
        const def = getCardDef(e.defId);
        return isCardAllowedForLeader(def, leaderId);
      });
      db.dirty = true;
      playSfx('ui_click');
      rerender();
      return true;
    }
    case 'db-auto-fill': {
      db.editing.entries = cloneStarterForLeader(db.editing.leaderId);
      db.dirty = true;
      playSfx('summon');
      showToast('เติมการ์ดครบ 60 ใบจากเด็คเริ่มต้นแล้ว');
      return true;
    }
    case 'db-clear-deck': {
      db.editing.entries = [];
      db.dirty = true;
      playSfx('ui_click');
      rerender();
      return true;
    }
    case 'db-new-deck': {
      db.editing = {
        id: `custom-${Date.now()}`,
        name: 'เด็คใหม่ของฉัน',
        leaderId: 'leader-illusia',
        entries: [],
        builtIn: false,
      };
      db.dirty = true;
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
      deleteCustomDeck(db.editing.id);
      db.editing = structuredClone(getAllDecks()[0]);
      db.dirty = false;
      playSfx('ui_click');
      showToast('ลบเด็คเรียบร้อยแล้ว');
      return true;
    }
    case 'db-save-deck': {
      const saved = upsertCustomDeck(db.editing);
      db.editing = structuredClone(saved);
      db.dirty = false;
      playSfx('trigger');
      showToast(`บันทึกเด็ค "${saved.name}" เรียบร้อยแล้ว!`);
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
