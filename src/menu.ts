// The title screen: one Leader fills the stage, and the player chooses whose fate to look at.
// Picking a Leader changes the page in place, so the picture can fade instead of being rebuilt.
import { getCardDef } from '../shared/cards';
import { STARTER_DECKS } from '../shared/protocol';
import type { DeckKey } from '../shared/protocol';
import { AmbientMood, MENU_MOOD, themeForLeader } from './ambience';
import { factorTags } from './factors';
import { uiIcon } from './icons';

/** How each form plays, in one plain line, and where the face is in each picture (% from the top). */
const STAGE: Record<DeckKey, { line: string; exLine: string; y: number; exY: number }> = {
  illusia: {
    line: 'ทิ้งเวทเพื่อรับ Soul แล้วยังร่ายใบนั้นต่อได้ เทิร์นละครั้ง',
    exLine: 'เวททุกใบ Cost ลดลง 1 และทุกครั้งที่ร่าย ยูนิตศัตรูจะอ่อนแรงลง',
    y: 8,
    exY: 8,
  },
  krov: {
    line: 'ระดมยูนิต Cost ต่ำให้เต็มสนาม แล้วเสริมพลังทั้งกองทัพ',
    exLine: 'ยูนิต Cost ต่ำทั้งกองทัพได้พลังและเลือดเพิ่มอย่างละ 2',
    y: 0,
    exY: 0,
  },
  vera: {
    line: 'ปลุกยูนิตจากสุสานกลับมา และลงมือโจมตีด้วยตัวเอง',
    exLine: 'ยิ่งสะสมพลังได้มาก การโจมตีเข้า Leader ยิ่งรุนแรง',
    y: 14,
    exY: 8,
  },
  alice: {
    line: 'เก็บ Soul ที่เหลือไว้ แล้วเปลี่ยนเป็นตุ๊กตาตอนจบเทิร์น',
    exLine: 'ทุ่ม Soul ทั้งหมดสร้างฝันที่เป็นจริง ทำลายศัตรูที่อ่อนกว่า',
    y: 14,
    exY: 10,
  },
  silas: {
    line: 'ลอบโจมตีจากแถวหลัง และกัดกร่อนเด็คของคู่แข่ง',
    exLine: 'แถวหลังตีเข้า Leader แล้วเลือกได้ว่าจะกัดกร่อน ปนเปื้อน หรือผนึก',
    y: 0,
    exY: 62,
  },
  mermuda: {
    line: 'ร่ายเวท Cost 3 ต่อเนื่อง จนพิธีสามเหลี่ยมสมบูรณ์',
    exLine: 'ได้เวทพิธีครบ 3 ใบอีกครั้ง และร่างแยกแกร่งขึ้นตามเวท Cost 3',
    y: 6,
    exY: 6,
  },
};
const KEYS = Object.keys(STARTER_DECKS) as DeckKey[];
const SEEN_KEY = 'excard-menu-leader';

// Every visit opens on the next Leader, so nobody always meets the same face
let shown: DeckKey = KEYS[(KEYS.indexOf(localStorage.getItem(SEEN_KEY) as DeckKey) + 1) % KEYS.length];
let ex = false;
localStorage.setItem(SEEN_KEY, shown);

export const menuLeader = (): DeckKey => shown;

/** The mist behind the menu takes the colours of the Leader on stage. */
export function menuMood(): AmbientMood {
  const side = { theme: themeForLeader(getLeaderId(shown)), tension: 0, active: true };
  return { ...MENU_MOOD, top: side, bottom: side };
}

const getLeaderId = (key: DeckKey): string => STARTER_DECKS[key].recipe.leaderId;

function artLayer(): string {
  const def = getCardDef(getLeaderId(shown));
  const { y, exY } = STAGE[shown];
  return `<div class="hall-art" style="background-image:url('${ex ? def.exArt : def.art}');background-position:50% ${ex ? exY : y}%"></div>`;
}

function stageText(): string {
  const def = getCardDef(getLeaderId(shown));
  const [name, title] = ((ex ? def.exName : def.name) ?? def.name).split(', ');
  return `
    <h2 class="hall-name">${name}${title ? `<span>${title}</span>` : ''}</h2>
    <div class="hall-factors">${factorTags(def, 'sm')}</div>
    <p class="hall-line">${ex ? STAGE[shown].exLine : STAGE[shown].line}</p>
    <div class="hall-stage-btns">
      <button class="btn btn-gold" data-action="menu-play">${uiIcon('swords', 15)} เล่นด้วย ${STARTER_DECKS[shown].short}</button>
      <button class="btn hall-ex" data-action="menu-ex" aria-pressed="${ex}">${uiIcon('crown', 15)} ${ex ? 'ดูร่างปกติ' : 'ดูร่าง Excard'}</button>
    </div>`;
}

const mode = (action: string, icon: Parameters<typeof uiIcon>[0], name: string, desc: string, main = false): string => `
  <button class="hall-mode ${main ? 'is-main' : ''}" data-action="${action}">
    <span class="hall-mode-icon">${uiIcon(icon, main ? 26 : 20)}</span>
    <span><b>${name}</b><small>${desc}</small></span>
  </button>`;

export function renderMenuHall(): string {
  return `
    <div class="menu-hall" style="--glow:${themeForLeader(getLeaderId(shown)).glow}">
      <div class="hall-stage" aria-hidden="true">${artLayer()}</div>
      <h1 class="hall-title">EXCARD</h1>
      <nav class="hall-modes">
        ${mode('go-bot-setup', 'crown', 'สู้กับบอท', 'เลือกเด็คแล้วเริ่มดวลได้ทันที', true)}
        ${mode('go-lobby', 'swords', 'เล่นกับเพื่อนออนไลน์', 'สร้างห้อง หรือใส่รหัส 4 ตัวของเพื่อน', true)}
        ${mode('start-tutorial', 'spark', 'โหมดสอนเล่น', 'เรียนกติกาทีละขั้น')}
        ${mode('go-deckbuilder', 'cards', 'จัดเด็ค', 'สร้างเด็ค 60 ใบของคุณเอง')}
        ${mode('go-practice-setup', 'flask', 'โหมดทดลอง', 'ลองคอมโบ ควบคุมได้ทั้งสองฝั่ง')}
      </nav>
      <section class="hall-info">
        <div class="hall-text">${stageText()}</div>
        <div class="hall-fates">
          ${KEYS.map(
            (key) => `
            <button class="hall-fate ${key === shown ? 'on' : ''}" data-action="menu-leader" data-leader="${key}" aria-label="${STARTER_DECKS[key].short}"
              style="--fate:${themeForLeader(getLeaderId(key)).glow}">
              <img src="${STARTER_DECKS[key].art}" alt="" draggable="false" />
            </button>`
          ).join('')}
        </div>
      </section>
    </div>`;
}

function refresh(): void {
  const hall = document.querySelector<HTMLElement>('.menu-hall');
  const stage = hall?.querySelector<HTMLElement>('.hall-stage');
  if (!hall || !stage) return;
  hall.style.setProperty('--glow', themeForLeader(getLeaderId(shown)).glow);
  hall.querySelector('.hall-text')!.innerHTML = stageText();
  hall.querySelectorAll<HTMLElement>('.hall-fate').forEach((b) => b.classList.toggle('on', b.dataset.leader === shown));
  // The new picture fades in over the old one, once it is ready to be seen
  const def = getCardDef(getLeaderId(shown));
  const want = `${shown}:${ex}`;
  const img = new Image();
  img.src = (ex ? def.exArt : def.art) ?? '';
  const swap = (): void => {
    if (want !== `${shown}:${ex}` || !stage.isConnected) return;
    const old = [...stage.children];
    stage.insertAdjacentHTML('beforeend', artLayer());
    stage.classList.toggle('is-ex', ex);
    setTimeout(() => old.forEach((el) => el.remove()), 900);
  };
  img.decode().then(swap, swap);
}

export function showMenuLeader(key: DeckKey): void {
  if (key === shown && !ex) return;
  shown = key;
  ex = false;
  localStorage.setItem(SEEN_KEY, key);
  refresh();
}

export function toggleMenuExcard(): void {
  ex = !ex;
  refresh();
  // The button was redrawn, so keyboard players would otherwise lose their place
  document.querySelector<HTMLElement>('.hall-ex')?.focus({ preventScroll: true });
}
