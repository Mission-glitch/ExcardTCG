import { factorTooltip } from './factors';

export interface KeywordInfo {
  id: string;
  label: string;
  accent: string;
  description: string;
}

export const KEYWORD_GLOSSARY: Record<string, KeywordInfo> = {
  synchronize: {
    id: 'synchronize',
    label: 'Synchronize',
    accent: '#38bdf8',
    description:
      'ยูนิตแถวหลังในคอลัมน์เดียวกันจะนอนเพื่อบวกพลังโจมตีให้ยูนิตแถวหน้า (Breakpoint นับเฉพาะตัวหน้า)',
  },
  invoke: {
    id: 'invoke',
    label: 'Invoke(n)',
    accent: '#fbbf24',
    description:
      'หงายการ์ดที่คว่ำหน้า (ถูกใช้ Soulbreak ไปแล้ว) ในโซนดาเมจกลับมาตั้งตามจำนวนที่ระบุ',
  },
  sb: {
    id: 'sb',
    label: 'Soulbreak (SB)',
    accent: '#c084fc',
    description:
      'คว่ำการ์ดที่หงายหน้าในโซนดาเมจเพื่อจ่ายค่าความสามารถ เช่น SB(1) หรือรับ Soul เท่าค่า Soul ของการ์ดใบนั้น',
  },
  quick: {
    id: 'quick',
    label: 'Quick',
    accent: '#22d3ee',
    description: 'เวทมนต์ความเร็วสูง สามารถร่ายได้ทั้งในเฟส Showdown และระหว่างการต่อสู้ในเฟส Battle',
  },
  domain: {
    id: 'domain',
    label: 'Domain',
    accent: '#f59e0b',
    description: 'เวทมนต์ที่วางค้างบนช่องสนาม ไม่นับเป็นยูนิต และจะถูกทำลายทันทีเมื่อถูกโจมตี 1 ครั้ง',
  },
  excard: {
    id: 'excard',
    label: 'Excard',
    accent: '#facc15',
    description: 'พลิก Leader เป็นร่าง Ex ที่แข็งแกร่งขึ้นเมื่อทำเงื่อนไขครบ (ใช้งานได้ในเทิร์นของเรา)',
  },
  aliceOnly: {
    id: 'aliceOnly',
    label: 'เฉพาะ Alice',
    accent: '#ff8cc6',
    description:
      'ความสามารถนี้ทำงานเฉพาะเมื่อ Leader ของเราคือ Alice (Leader อื่นลงยูนิตได้แต่ไม่มีความสามารถ ส่วนเวทและ Domain ใช้ไม่ได้)',
  },
  illusiaOnly: {
    id: 'illusiaOnly',
    label: 'เฉพาะ Illusia',
    accent: '#c084fc',
    description:
      'ความสามารถนี้ทำงานเฉพาะเมื่อ Leader ของเราคือ Illusia (Leader อื่นลงยูนิตได้แต่ไม่มีความสามารถ ส่วนเวทใช้ไม่ได้)',
  },
  leaderOnly: {
    id: 'leaderOnly',
    label: 'เฉพาะ Leader',
    accent: '#fcd34d',
    description:
      'ความสามารถนี้ทำงานเฉพาะเมื่อ Leader ของเรามีชื่อตามที่เขียนไว้ (Leader อื่นลงยูนิตได้แต่ไม่มีความสามารถ ส่วนเวทและ Domain ใช้ไม่ได้)',
  },
  corrode: {
    id: 'corrode',
    label: 'กัดกร่อน(n)',
    accent: '#f5b301',
    description: 'นำการ์ดหัวกองของศัตรู n ใบไปโซน Exile (ไม่ลงสุสาน จึงนำกลับมาใช้จากสุสานไม่ได้)',
  },
  taint: {
    id: 'taint',
    label: 'ปนเปื้อน(n)',
    accent: '#a3c62f',
    description:
      'สับการ์ด "ยาพิษ" n ใบเข้าเด็คศัตรู · จั่วเจอ = Exile และเสียการจั่วครั้งนั้น · เปิดเจอในดาเมจเช็ค = ดาเมจเช็คเพิ่มอีก 1 ครั้ง',
  },
  drain: {
    id: 'drain',
    label: 'รีดพลัง',
    accent: '#e0a458',
    description: 'ในเทิร์นถัดไปของศัตรู Soul ที่ได้รับครั้งแรกน้อยลง 1',
  },
  seal: {
    id: 'seal',
    label: 'ผนึก(n)',
    accent: '#c9a227',
    description: 'คว่ำการ์ดหงายที่ให้ Soul สูงสุดในโซนดาเมจศัตรู n ใบ ใบที่ถูกคว่ำใช้จ่าย Soulbreak ไม่ได้',
  },
  shadowStrike: {
    id: 'shadowStrike',
    label: '[เงาจู่โจม]',
    accent: '#0ea5e9',
    description:
      'ความสามารถของ Silas: ยูนิตแถวหลังโจมตีเองได้ ตัวที่เพิ่งลงสนามต้องรอเทิร์นหน้า และใช้ Synchronize ร่วมไม่ได้ (ตัวที่นอน Synchronize ไปแล้วก็โจมตีไม่ได้)',
  },
  counter: {
    id: 'counter',
    label: 'สวนกลับ',
    accent: '#fb7185',
    description:
      'เมื่อยูนิตนี้รับแทน (Intercept) ในการป้องกัน จะเอาพลังโจมตีของตัวเองสวนกลับใส่ยูนิตที่โจมตีด้วย',
  },
  leapGuard: {
    id: 'leapGuard',
    label: 'โดดรับ',
    accent: '#f9a8d4',
    description:
      'การโจมตีครั้งแรกของยูนิตศัตรูในแต่ละเทิร์นต้องตียูนิตนี้ก่อนเท่านั้น (อยู่แถวหน้าหรือแถวหลังก็ได้ · ถ้ามีหลายตัว เลือกตีตัวไหนก็ได้) · Leader ที่โจมตีเอง เช่น Vera ไม่นับเป็นยูนิต จึงไม่ต้องสนใจ',
  },
  intercept: {
    id: 'intercept',
    label: 'รับแทน (Intercept)',
    accent: '#60a5fa',
    description:
      'ยูนิตแถวหน้ารับการโจมตีที่เล็ง Leader แทนได้ (รับได้แม้กำลังนอน และรับได้ไม่จำกัดครั้งจนกว่าจะตาย)',
  },
  falsion: {
    id: 'falsion',
    label: 'Falsion',
    accent: '#f43f5e',
    description: 'สถานะเมื่อมีดาเมจถึง 5 ใบขึ้นไป ทำให้จั่วการ์ดเพิ่ม +1 ใบในเฟส Draw (เป็นจั่ว 2 ใบ)',
  },
  bp: {
    id: 'bp',
    label: 'Breakpoint (BP)',
    accent: '#fb923c',
    description: 'จำนวนดาเมจเช็คที่จะเกิดขึ้นเมื่อโจมตีเข้า Leader สำเร็จ (หรือเมื่อพลังโจมตีทะลุยูนิตที่รับแทน)',
  },
  trigger: {
    id: 'trigger',
    label: 'Phenomenon',
    accent: '#a78bfa',
    description:
      'เอฟเฟคพิเศษที่ทำงานทันทีเมื่อเปิดเจอในดาเมจเช็ค (ถ้าอยู่บนมือ สามารถทิ้งเพื่อรับ Soul หรือจั่ว 1 ใบได้)',
  },
  token: {
    id: 'token',
    label: 'โทเคน',
    accent: '#34d399',
    description: 'ยูนิตที่สร้างจากเอฟเฟคการ์ด ไม่มีค่า Soul และจะหายไปเมื่อออกจากสนาม',
  },
  devour: {
    id: 'devour',
    label: '[กลืนกิน]',
    accent: '#ef4444',
    description:
      'สกิลของ Vera / Veramata (2 ครั้ง/เทิร์น): ส่งยูนิตของเรา 1 ตัวลงสุสาน เพื่อบวกพลังโจมตีของตัวนั้นให้ Leader Vera จนจบเทิร์น',
  },
  revive: {
    id: 'revive',
    label: '[ปลุกซาก]',
    accent: '#14b8a6',
    description:
      'สกิลของ Vera / Veramata — SB(1) (1 ครั้ง/เทิร์น): เรียกยูนิต Cost 3 หรือต่ำกว่า 1 ตัวจากสุสานลงช่องว่างบนสนาม',
  },
};

/** Not a glossary word: the bracketed name of an ability, like [พิธีสามเหลี่ยม]. */
const ABILITY_NAME = 'abilityName';

interface KeywordRule {
  pattern: RegExp;
  id: string;
}

// Ordered longest / most-specific first to avoid partial collisions
const KEYWORD_RULES: KeywordRule[] = [
  { pattern: /\[เฉพาะ Alice\]/g, id: 'aliceOnly' },
  { pattern: /\[เฉพาะ Illusia\]/g, id: 'illusiaOnly' },
  { pattern: /\[เฉพาะ [A-Za-z][A-Za-z ]{0,20}\]/g, id: 'leaderOnly' },
  { pattern: /\[Quick\]/gi, id: 'quick' },
  { pattern: /\[Domain\]/gi, id: 'domain' },
  { pattern: /Invoke\(\d+\)/gi, id: 'invoke' },
  { pattern: /\bInvoke\b/gi, id: 'invoke' },
  { pattern: /\bSB\(\d+\)/gi, id: 'sb' },
  { pattern: /\bSoulbreak\b/gi, id: 'sb' },
  { pattern: /\bSB\b/g, id: 'sb' },
  { pattern: /\bSynchronize\b/gi, id: 'synchronize' },
  { pattern: /\bExcard\b/gi, id: 'excard' },
  { pattern: /\bFalsion\b/gi, id: 'falsion' },
  { pattern: /\bBreakpoint\b/gi, id: 'bp' },
  { pattern: /\bBP\b/g, id: 'bp' },
  { pattern: /\bQuick\b/gi, id: 'quick' },
  { pattern: /\bDomain\b/gi, id: 'domain' },
  { pattern: /\[กลืนกิน\]/g, id: 'devour' },
  { pattern: /\[ปลุกซาก\]/g, id: 'revive' },
  { pattern: /กัดกร่อน\(\d+\)/g, id: 'corrode' },
  { pattern: /ปนเปื้อน\(\d+\)/g, id: 'taint' },
  { pattern: /รีดพลัง/g, id: 'drain' },
  { pattern: /ผนึก\(\d+\)/g, id: 'seal' },
  { pattern: /\[เงาจู่โจม\]/g, id: 'shadowStrike' },
  { pattern: /สวนกลับ/g, id: 'counter' },
  { pattern: /โดดรับ/g, id: 'leapGuard' },
  { pattern: /รับแทน/g, id: 'intercept' },
  { pattern: /\bPhenomenon\b/gi, id: 'trigger' },
  { pattern: /ทริกเกอร์/g, id: 'trigger' },
  { pattern: /โทเคน/g, id: 'token' },
  // Any other [name] is the name of an ability: coloured so it reads as a heading, no tooltip
  { pattern: /\[[^\]\n]{1,28}\]/g, id: ABILITY_NAME },
];

const COMBINED_REGEX = new RegExp(
  KEYWORD_RULES.map((r) => `(${r.pattern.source})`).join('|'),
  'gi'
);

function escapeHtmlBasic(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function matchKeywordId(token: string): string | null {
  for (const rule of KEYWORD_RULES) {
    const testRe = new RegExp(`^(?:${rule.pattern.source})$`, rule.pattern.flags.replace('g', ''));
    if (testRe.test(token)) return rule.id;
  }
  return null;
}

/**
 * Escapes card text and wraps recognized Excard keywords in interactive highlighted spans.
 */
export function formatCardTextWithKeywords(text: string): string {
  if (!text) return '';
  let out = '';
  let lastIdx = 0;
  COMBINED_REGEX.lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = COMBINED_REGEX.exec(text)) !== null) {
    const start = m.index;
    const token = m[0];
    const kwId = matchKeywordId(token);
    if (!kwId) continue;

    if (start > lastIdx) {
      out += escapeHtmlBasic(text.slice(lastIdx, start));
    }
    if (kwId === ABILITY_NAME) {
      out += `<b class="ability-name">${escapeHtmlBasic(token)}</b>`;
      lastIdx = start + token.length;
      continue;
    }
    const info = KEYWORD_GLOSSARY[kwId];
    out += `<span class="kw-chip" data-kw-id="${kwId}" style="--kw-accent:${info.accent};" tabindex="0">${escapeHtmlBasic(token)}</span>`;
    lastIdx = start + token.length;
  }

  if (lastIdx < text.length) {
    out += escapeHtmlBasic(text.slice(lastIdx));
  }
  return out;
}

// ===== FLOATING TOOLTIP CONTROLLER =====
let tooltipEl: HTMLDivElement | null = null;
let initialized = false;

function ensureTooltip(): HTMLDivElement {
  if (tooltipEl && document.body.contains(tooltipEl)) return tooltipEl;
  tooltipEl = document.createElement('div');
  tooltipEl.id = 'kw-tooltip';
  tooltipEl.className = 'kw-tooltip';
  tooltipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tooltipEl);
  return tooltipEl;
}

function showKeywordTooltip(target: HTMLElement): void {
  const kwId = target.dataset.kwId;
  if (!kwId) return;
  const info = factorTooltip(kwId) ?? KEYWORD_GLOSSARY[kwId];
  if (!info) return;

  const tip = ensureTooltip();
  tip.style.setProperty('--kw-accent', info.accent);
  tip.innerHTML = `
    <div class="kw-tooltip-title">${escapeHtmlBasic(info.label)}</div>
    <div class="kw-tooltip-desc">${escapeHtmlBasic(info.description)}</div>
  `;
  tip.classList.add('is-visible');

  // Measure and position cleanly within viewport
  const rect = target.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();
  const margin = 10;

  // Prefer placing to the right of the chip if in left sidebar, else above
  let left = rect.right + 10;
  let top = rect.top + rect.height / 2 - tipRect.height / 2;

  if (left + tipRect.width + margin > window.innerWidth) {
    // Place above centered on chip
    left = rect.left + rect.width / 2 - tipRect.width / 2;
    top = rect.top - tipRect.height - 10;
  }
  if (top < margin) {
    top = rect.bottom + 10;
  }
  if (top + tipRect.height + margin > window.innerHeight) {
    top = Math.max(margin, window.innerHeight - tipRect.height - margin);
  }
  left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));

  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
}

export function hideKeywordTooltip(): void {
  if (tooltipEl) {
    tooltipEl.classList.remove('is-visible');
  }
}

export function initKeywordTooltips(): void {
  if (initialized) return;
  initialized = true;

  document.addEventListener('mouseover', (e) => {
    const chip = (e.target as HTMLElement | null)?.closest<HTMLElement>('.kw-chip');
    if (chip) {
      showKeywordTooltip(chip);
    } else {
      // A re-render can remove the hovered chip, and then no mouseout is fired
      hideKeywordTooltip();
    }
  });

  document.addEventListener('mouseout', (e) => {
    const fromChip = (e.target as HTMLElement | null)?.closest<HTMLElement>('.kw-chip');
    if (!fromChip) return;
    const toChip = (e.relatedTarget as HTMLElement | null)?.closest<HTMLElement>('.kw-chip');
    if (toChip !== fromChip) {
      hideKeywordTooltip();
    }
  });

  document.addEventListener('focusin', (e) => {
    const chip = (e.target as HTMLElement | null)?.closest<HTMLElement>('.kw-chip');
    if (chip) showKeywordTooltip(chip);
  });

  document.addEventListener('focusout', (e) => {
    const chip = (e.target as HTMLElement | null)?.closest<HTMLElement>('.kw-chip');
    if (chip) hideKeywordTooltip();
  });

  window.addEventListener('scroll', hideKeywordTooltip, true);
  window.addEventListener('blur', hideKeywordTooltip);
}
