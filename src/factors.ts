// Factor badges (one coloured chip per Factor) and their play-style hover text.
import { FACTOR_META } from '../shared/cards';
import { CardDef, Factor } from '../shared/types';
import { factorGlyph } from './icons';

/** Play style per Factor, taken from the table in spec.md. */
const FACTOR_STYLE: Record<Factor, string> = {
  Havoc: 'ยิ่งดาเมจเยอะยิ่งแรง ใช้ SB หนัก ยอมเสียเพื่อได้พลัง',
  Venator: 'โจมตีเป้าเดียว Breakpoint สูง ฆ่ายูนิตที่รับแทน',
  Cascade: 'เล่นกับยูนิตแถวหลัง โจมตีจากแถวหลังได้ และใช้แถวหลังทำเอฟเฟคอื่นนอกจาก Synchronize',
  Resonance: 'Synchronize และบัฟจากแถวหลัง',
  Hex: 'ลดพลัง ห้ามรับแทน',
  Aegis: 'แถวหน้าเลือดหนา เก่งรับแทน',
  Solace: 'ปั่นพูล Soul เก็บ Soul ข้ามเทิร์น และใช้ Soul ที่เกินมาทำเอฟเฟคพิเศษ',
  Requiem: 'เล่นกับสุสาน เรียกกลับ สร้างโทเคน',
  Lore: 'สายเวทมนต์ สะสม Chant ร่ายซ้ำจากสุสาน',
  Entropy: 'กัดกินเด็คและทรัพยากรของศัตรู (Soul, SB) ยิ่งเกมนานศัตรูยิ่งเหลือทางเล่นน้อยลง · ยูนิตตัวเล็ก เลือดน้อย',
  None: 'การ์ดกลาง ไม่สังกัด Factor ใด',
};

/** Tooltip content for a chip whose data-kw-id is "factor:<Factor>". */
export function factorTooltip(kwId: string): { label: string; accent: string; description: string } | null {
  if (!kwId.startsWith('factor:')) return null;
  const factor = kwId.slice('factor:'.length) as Factor;
  const meta = FACTOR_META[factor];
  if (!meta) return null;
  return {
    label: `${factor} · ${meta.th}`,
    accent: meta.color,
    description: factor === 'None' ? FACTOR_STYLE.None : `สไตล์การเล่น: ${FACTOR_STYLE[factor]}`,
  };
}

/** One chip per Factor, each in its own colour. Leaders have two, other cards one. */
export function factorTags(def: Pick<CardDef, 'factor' | 'factors'>, size: 'md' | 'sm' = 'md'): string {
  const chips = (def.factors ?? [def.factor]).map(
    (f) =>
      `<b class="factor-tag kw-chip" data-kw-id="factor:${f}" style="--kw-accent:${FACTOR_META[f].color};">${factorGlyph(f, size === 'md' ? 17 : 14)}${f}</b>`
  );
  return `<b class="factor-tags factor-tags-${size}">${chips.join('')}</b>`;
}
