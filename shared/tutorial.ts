// Scripted tutorial: a fixed list of steps, each with the one action that completes it.
// Nothing else is accepted while the lesson runs, so no topic can be skipped or got stuck on.
import { GameAction } from './actions';
import { ILLUSIA_DECK, KROV_DECK } from './cards';
import { createGame } from './engine';
import { CardInstance, GameState, PlayerState, SlotKey } from './types';

export interface TutorialStep {
  chapter: number;
  title: string;
  instruction: string;
  deepExplain?: string;
  tip?: string;
  /** What to light up. */
  focus?: string;
  /** Lit up instead once the player has picked an attacker. */
  focusTarget?: string;
  /** read = press "next" · player = do `action` · foe = the trainer does `action` by itself */
  by: 'read' | 'player' | 'foe';
  action?: (state: GameState) => GameAction;
}

export const TUTORIAL_CHAPTERS = [
  'เป้าหมายและสนาม',
  'ลงยูนิต',
  'หา Soul จากการ์ดบนมือ',
  'โจมตีและ Synchronize',
  'ป้องกันในเทิร์นศัตรู',
  'ใช้ SB กับสกิล Leader',
  'ดึง Soul จากโซนดาเมจ',
  'แปลงร่าง Excard',
];

// ===== ACTION HELPERS =====

const inHand = (s: GameState, owner: 0 | 1, defId: string): string =>
  s.players[owner].hand.find((c) => c.defId === defId)?.uid ?? '';
const inDamage = (s: GameState, defId: string): string =>
  s.players[0].damage.find((c) => c.defId === defId && !c.faceDown)?.uid ?? '';
const playCard =
  (defId: string, owner: 0 | 1 = 0) =>
  (s: GameState): GameAction => ({ type: 'play-hand', uid: inHand(s, owner, defId) });
const toSlot = (slot: SlotKey) => (): GameAction => ({ type: 'answer', answer: { slot } });
const hitLeader = (attackerSlot: SlotKey, useSync: boolean) => (): GameAction => ({
  type: 'attack',
  attackerSlot,
  targetSlot: 'leader',
  useSync,
});
const foeDiscards =
  (defId: string) =>
  (s: GameState): GameAction => ({ type: 'discard-trigger', uid: inHand(s, 1, defId), drawInstead: false });
const noBlock = (): GameAction => ({ type: 'intercept', slot: null });
const nextPhase = (): GameAction => ({ type: 'next-phase' });

const hand = (defId: string) => `[data-hand-def="${defId}"]`;
const slotOf = (slot: string, owner = 0) => `[data-slot-id="${owner}:${slot}"]`;
const PHASE_BTN = '[data-action="next-phase"]';
const MY_DAMAGE = '[data-dmg-zone="0"]';
const FOE_DAMAGE = '[data-dmg-zone="1"]';

const foeMove = (title: string, action: TutorialStep['action']): TutorialStep => ({
  chapter: 5,
  by: 'foe',
  title,
  instruction: 'นี่คือเทิร์นของคู่ฝึก รอดูสักครู่ อีกเดี๋ยวเราต้องป้องกัน',
  action,
});

// ===== THE LESSON =====

export const TUTORIAL_STEPS: TutorialStep[] = [
  // --- 1 ---
  {
    chapter: 1,
    by: 'read',
    title: 'ชนะด้วยการทำดาเมจใส่ Leader ศัตรูให้ครบ 10 ใบ',
    instruction:
      'ตรงกลางฝั่งบนคือ Leader ของศัตรู ทุกครั้งที่ตีเข้า ศัตรูต้องเปิดการ์ดหัวกองไปวางในโซนดาเมจ ใครครบ 10 ใบก่อนแพ้',
    tip: 'การ์ดในกองหมดก็แพ้เหมือนกัน',
    focus: `${slotOf('leader', 1)}, ${FOE_DAMAGE}`,
  },
  {
    chapter: 1,
    by: 'read',
    title: 'ฝั่งเรามี 6 ช่องวางการ์ด',
    instruction: 'แถวหน้า 3 ช่อง ใช้โจมตีและป้องกัน ส่วนแถวหลัง 3 ช่อง ช่วยเพิ่มพลังให้ตัวหน้าในแนวเดียวกัน',
    tip: 'เอาเมาส์ชี้การ์ดใบไหนก็ได้เพื่ออ่านรายละเอียด',
    focus: ['front0', 'front1', 'front2', 'back0', 'back1', 'back2'].map((s) => slotOf(s)).join(', '),
  },
  // --- 2 ---
  {
    chapter: 2,
    by: 'player',
    title: 'คลิก "พลหอกสีเงิน" บนมือ',
    instruction: 'เลขมุมซ้ายบนของการ์ดคือ Cost ใบนี้ Cost 0 จึงลงได้ฟรี',
    focus: hand('krov-spearman'),
    action: playCard('krov-spearman'),
  },
  {
    chapter: 2,
    by: 'player',
    title: 'คลิกช่อง "หน้า 1"',
    instruction: 'วางไว้แถวหน้า เพื่อให้โจมตีและรับการโจมตีแทน Leader ได้',
    deepExplain: 'เลขสีแดงคือพลังโจมตี เลขสีเขียวคือเลือด',
    focus: slotOf('front0'),
    action: toSlot('front0'),
  },
  {
    chapter: 2,
    by: 'player',
    title: 'คลิก "นักธนูแนวหลัง" บนมือ',
    instruction: 'อีกใบที่ Cost 0 เราจะให้ตัวนี้คอยช่วยพลหอกจากแถวหลัง',
    focus: hand('krov-archer'),
    action: playCard('krov-archer'),
  },
  {
    chapter: 2,
    by: 'player',
    title: 'คลิกช่อง "หลัง 1"',
    instruction: 'ต้องอยู่หลังพลหอกพอดี เพราะช่วยได้เฉพาะตัวหน้าในแนวเดียวกัน',
    focus: slotOf('back0'),
    action: toSlot('back0'),
  },
  // --- 3 ---
  {
    chapter: 3,
    by: 'player',
    title: 'กดปุ่ม "+2" บนการ์ด "บุกพร้อมกัน"',
    instruction:
      'การ์ดที่ Cost มากกว่า 0 ต้องจ่ายด้วย Soul วิธีแรกที่หา Soul ได้คือทิ้งการ์ดบนมือ เอาเมาส์ชี้การ์ดแล้วกดปุ่ม +2 มุมขวาล่าง',
    tip: 'Soul ที่ใช้ไม่หมดจะหายไปเมื่อจบเทิร์น ทิ้งเท่าที่ต้องใช้ก็พอ',
    focus: hand('krov-all-out'),
    action: (s) => ({ type: 'discard', uid: inHand(s, 0, 'krov-all-out') }),
  },
  {
    chapter: 3,
    by: 'player',
    title: 'คลิก "ทหารม้าสีเงิน" (Cost 2)',
    instruction: 'ตอนนี้ช่อง "พูล Soul" มี 2 พอดี ใช้จ่ายค่าการ์ดใบนี้ได้เลย',
    focus: `${hand('krov-cavalry')}, [data-soul-zone="0"]`,
    action: playCard('krov-cavalry'),
  },
  {
    chapter: 3,
    by: 'player',
    title: 'คลิกช่อง "หน้า 2"',
    instruction: 'วางทหารม้าไว้แถวหน้าเตรียมบุก',
    focus: slotOf('front1'),
    action: toSlot('front1'),
  },
  // --- 4 ---
  {
    chapter: 4,
    by: 'player',
    title: 'กดปุ่ม "เข้าสู่เฟส Battle"',
    instruction: 'เฟส Showdown ใช้ลงการ์ด ส่วนเฟส Battle ใช้โจมตี ยูนิตที่เพิ่งลงก็โจมตีได้ทันที',
    focus: PHASE_BTN,
    action: nextPhase,
  },
  {
    chapter: 4,
    by: 'player',
    title: 'คลิกพลหอก แล้วคลิก Leader ศัตรู',
    instruction: 'นักธนูข้างหลังจะช่วยโจมตีด้วย เรียกว่า Synchronize พลังเพิ่มจาก 2 เป็น 6',
    deepExplain: 'ตัวหลังที่ช่วยโจมตีแล้วจะนอนไปด้วย และช่วยซ้ำในเทิร์นเดียวกันไม่ได้',
    focus: slotOf('front0'),
    focusTarget: slotOf('leader', 1),
    action: hitLeader('front0', true),
  },
  {
    chapter: 4,
    by: 'foe',
    title: 'ตีเข้า Leader แล้ว!',
    instruction: 'ศัตรูไม่มีใครรับแทน จึงต้องเปิดการ์ดหัวกอง 1 ใบลงโซนดาเมจ เรียกว่า "ดาเมจเช็ค"',
    focus: FOE_DAMAGE,
    action: noBlock,
  },
  {
    chapter: 4,
    by: 'player',
    title: 'คลิกทหารม้า แล้วคลิก Leader ศัตรู',
    instruction: 'ตัวนี้ไม่มีใครอยู่ข้างหลัง จึงโจมตีเดี่ยว',
    tip: 'BP บนการ์ดคือจำนวนดาเมจเช็คที่ทำได้ต่อการตีเข้าหนึ่งครั้ง',
    focus: slotOf('front1'),
    focusTarget: slotOf('leader', 1),
    action: hitLeader('front1', false),
  },
  {
    chapter: 4,
    by: 'foe',
    title: 'เข้าอีกหนึ่งดาเมจ!',
    instruction: 'ศัตรูกำลังจะมีดาเมจ 2 จาก 10 ใบ',
    focus: FOE_DAMAGE,
    action: noBlock,
  },
  {
    chapter: 4,
    by: 'player',
    title: 'กดปุ่ม "จบเทิร์น"',
    instruction: 'ทุกตัวโจมตีครบแล้ว ส่งเทิร์นให้คู่ฝึก',
    focus: PHASE_BTN,
    action: nextPhase,
  },
  // --- 5 ---
  foeMove('คู่ฝึกทิ้งการ์ดเพื่อหา Soul', foeDiscards('trig-liar')),
  foeMove('คู่ฝึกทิ้งการ์ดเพื่อหา Soul', foeDiscards('trig-haunted')),
  foeMove('คู่ฝึกกำลังลงยูนิต', playCard('ill-mirror-fae', 1)),
  foeMove('คู่ฝึกกำลังลงยูนิต', toSlot('front0')),
  foeMove('คู่ฝึกกำลังลงยูนิต', playCard('ill-faceless', 1)),
  foeMove('คู่ฝึกกำลังลงยูนิต', toSlot('front1')),
  foeMove('คู่ฝึกกำลังจะโจมตี', nextPhase),
  foeMove('คู่ฝึกสั่งโจมตี!', hitLeader('front0', false)),
  {
    chapter: 5,
    by: 'player',
    title: 'กดปุ่ม "+3" บนการ์ด "ผู้ถือโล่สีเงิน"',
    instruction:
      'ภูตกระจกพลัง 4 กำลังตี Leader เรา แต่พลหอกมีเลือดแค่ 3 ใช้เวทช่วยก่อน ตอนถูกโจมตีเราทิ้งการ์ดหา Soul ได้แม้เป็นเทิร์นศัตรู',
    focus: hand('krov-shieldbearer'),
    action: (s) => ({ type: 'discard', uid: inHand(s, 0, 'krov-shieldbearer') }),
  },
  {
    chapter: 5,
    by: 'player',
    title: 'คลิกเวท "ตั้งโล่!" บนมือ',
    instruction: 'เวทที่มีคำว่า Quick ใช้ตอนถูกโจมตีได้',
    focus: hand('krov-raise-shield'),
    action: playCard('krov-raise-shield'),
  },
  {
    chapter: 5,
    by: 'player',
    title: 'เลือกพลหอกสีเงิน',
    instruction: 'เลือดจะเพิ่มจาก 3 เป็น 6 จนจบเทิร์น',
    focus: slotOf('front0'),
    action: () => ({ type: 'answer', answer: { targetOwner: 0, targetSlot: 'front0' } }),
  },
  {
    chapter: 5,
    by: 'player',
    title: 'คลิกพลหอกเพื่อ "รับแทน"',
    instruction: 'ยูนิตแถวหน้ารับการโจมตีแทน Leader ได้ เลือด 6 มากกว่าพลัง 4 จึงรอด',
    deepExplain: 'พลังเท่ากับเลือด: ยูนิตตายแต่กันได้ · พลังมากกว่าเลือด: ยูนิตตายและทะลุเข้า Leader',
    focus: slotOf('front0'),
    action: () => ({ type: 'intercept', slot: 'front0' }),
  },
  {
    chapter: 5,
    by: 'foe',
    title: 'กันได้สำเร็จ! แต่ยังมีอีกตัว',
    instruction: 'จอมมายาไร้หน้ากำลังจะโจมตี ตัวนี้พลัง 7 และ BP 2',
    action: hitLeader('front1', false),
  },
  {
    chapter: 5,
    by: 'player',
    title: 'ครั้งนี้กดปุ่ม "ไม่รับแทน"',
    instruction: 'พลัง 7 แรงเกินไป รับแทนก็ตายและทะลุอยู่ดี ยอมรับดาเมจ 2 ใบเพื่อเก็บยูนิตไว้',
    tip: 'ดาเมจที่โดนไม่ได้เสียเปล่า เดี๋ยวบทต่อไปเราจะเอามาใช้',
    focus: '[data-action="resolve-no-intercept"]',
    action: noBlock,
  },
  {
    chapter: 5,
    by: 'read',
    title: 'เราได้การ์ดในโซนดาเมจ 2 ใบ',
    instruction:
      'หนึ่งในนั้นคือ Phenomenon การ์ดพิเศษที่ทำงานเมื่อเปิดเจอตอนดาเมจเช็ค ใบนี้ชื่อ Haunted ให้ Soul มากกว่าปกติ',
    deepExplain:
      'อีก 4 แบบ: Recovery นำดาเมจออก 1 ใบ · Desire เทิร์นหน้าจั่วเพิ่ม · Vengeance ทำลายตัวที่ตีมา · Liar ลงมาเป็นกำแพง 0/8',
    tip: 'ถ้า Phenomenon อยู่บนมือ ทิ้งแล้วเลือกได้ว่าจะรับ Soul 5 หรือจั่ว 1 ใบ',
    focus: MY_DAMAGE,
  },
  {
    chapter: 5,
    by: 'foe',
    title: 'คู่ฝึกจบเทิร์น',
    instruction: 'ต่อไปเป็นเทิร์นของเรา ยูนิตที่นอนจะลุกขึ้น เลือดจะเต็ม และได้จั่วการ์ด 1 ใบ',
    action: nextPhase,
  },
  // --- 6 ---
  {
    chapter: 6,
    by: 'read',
    title: 'การ์ดหงายในโซนดาเมจใช้ได้ 2 ทาง',
    instruction:
      'ทางที่ 1 คว่ำเพื่อจ่ายค่า "SB" ของสกิล · ทางที่ 2 คว่ำเพื่อดึง Soul แต่ละใบใช้ได้ครั้งเดียว เราจะลองทั้งสองทาง',
    deepExplain: 'SB ย่อมาจาก Soulbreak ตัวเลขในวงเล็บคือจำนวนการ์ดที่ต้องคว่ำ เช่น SB(1) คือคว่ำ 1 ใบ',
    focus: MY_DAMAGE,
  },
  {
    chapter: 6,
    by: 'player',
    title: 'กดปุ่ม "[เรียกพล] SB(1)" ด้านซ้าย',
    instruction: 'นี่คือสกิลของ Krov Lans จ่ายด้วยการคว่ำดาเมจ 1 ใบ แล้วได้พลทหารฟรี 1 ตัว ไม่ต้องใช้ Soul',
    tip: 'ใช้ได้เทิร์นละ 1 ครั้ง ปุ่มจะสว่างเมื่อมีการ์ดหงายพอจ่าย',
    focus: '[data-action="leader-skill"]',
    action: () => ({ type: 'leader-skill' }),
  },
  {
    chapter: 6,
    by: 'player',
    title: 'คลิก "อัศวินเงินผู้ภักดี" เพื่อคว่ำจ่าย',
    instruction: 'เลือกใบที่จะคว่ำ ใบนี้ให้ Soul แค่ 1 จึงเหมาะเอามาจ่ายค่าสกิล เก็บใบที่ให้ Soul 6 ไว้ก่อน',
    tip: 'จำง่ายๆ: ใบ Soul น้อยจ่ายสกิล ใบ Soul มากเก็บไว้ดึง Soul',
    focus: '.action-banner [data-hover-def="krov-loyal-knight"]',
    action: (s) => ({ type: 'answer', answer: { cardUid: inDamage(s, 'krov-loyal-knight') } }),
  },
  {
    chapter: 6,
    by: 'player',
    title: 'คลิกช่อง "หน้า 3" เพื่อวางพลทหาร',
    instruction: 'การ์ดที่ใช้จ่ายถูกคว่ำแล้ว และพลทหารสีเงินมาฟรี 1 ตัว',
    focus: slotOf('front2'),
    action: toSlot('front2'),
  },
  {
    chapter: 6,
    by: 'read',
    title: 'Leader แต่ละตัวใช้ SB ต่างกัน',
    instruction:
      'Illusia จ่าย SB(1) เพื่อจั่วและร่ายเวทในราคาถูก · Vera จ่าย SB(1) เพื่อปลุกยูนิตจากสุสาน · ยูนิตบางใบก็มีสกิล SB ของตัวเอง',
    tip: 'Alice กับ Silas ไม่มีสกิล SB จึงเก็บดาเมจไว้ดึง Soul ได้เต็มที่',
    focus: slotOf('leader'),
  },
  // --- 7 ---
  {
    chapter: 7,
    by: 'player',
    title: 'คลิก "Haunted" ในโซนดาเมจ',
    instruction:
      'ทีนี้ดึง Soul จากดาเมจ คลิกการ์ดหงายในโซนดาเมจตรงๆ การ์ดจะคว่ำและได้ Soul ตามเลขบนการ์ด ใบนี้ให้ถึง 6',
    tip: 'ทำได้ในเทิร์นเรา และตอนที่เราถูกโจมตี',
    focus: '[data-tut="trig-haunted"]',
    action: (s) => ({ type: 'soulbreak', uid: inDamage(s, 'trig-haunted') }),
  },
  {
    chapter: 7,
    by: 'player',
    title: 'คลิก "ผู้ถือธงแห่งการกอบกู้" (Cost 5)',
    instruction: 'ได้ Soul 6 โดยไม่เสียการ์ดบนมือเลย พอลงการ์ดใบใหญ่ได้ทันที',
    focus: `${hand('krov-savior-bearer')}, [data-soul-zone="0"]`,
    action: playCard('krov-savior-bearer'),
  },
  {
    chapter: 7,
    by: 'player',
    title: 'คลิกช่อง "หลัง 2"',
    instruction: 'วางหลังทหารม้า ให้ช่วย Synchronize ด้วยพลัง 8',
    focus: slotOf('back1'),
    action: toSlot('back1'),
  },
  {
    chapter: 7,
    by: 'read',
    title: 'การ์ดที่คว่ำแล้วใช้ซ้ำไม่ได้',
    instruction: 'ตอนนี้ดาเมจทั้ง 2 ใบคว่ำหมดแล้ว แต่ยังนับเป็นดาเมจอยู่ ต้องรอโดนดาเมจใบใหม่ถึงจะใช้ได้อีก',
    deepExplain:
      'ความสามารถ Invoke หงายการ์ดที่คว่ำกลับมาใช้ใหม่ได้ · ดาเมจครบ 5 ใบจะเข้าสถานะ Falsion จั่วเพิ่มอีก 1 ใบทุกเทิร์น',
    focus: MY_DAMAGE,
  },
  // --- 8 ---
  {
    chapter: 8,
    by: 'player',
    title: 'กดปุ่ม "EXCARD" บนตัว Leader',
    instruction: 'Krov Lans แปลงร่างได้เมื่อมียูนิต Cost ต่ำกว่า 4 ครบ 4 ตัว พลทหารจากสกิล SB ช่วยให้ครบพอดี',
    deepExplain: 'แต่ละ Leader มีเงื่อนไขไม่เหมือนกัน อ่านได้โดยเอาเมาส์ชี้ที่ Leader · ร่างนี้อยู่จนจบเทิร์นถัดไปของศัตรู',
    focus: '.excard-btn-on-leader',
    action: () => ({ type: 'activate-excard' }),
  },
  {
    chapter: 8,
    by: 'player',
    title: 'กดปุ่ม "เข้าสู่เฟส Battle"',
    instruction: 'ยูนิตของเราแข็งแกร่งขึ้นแล้ว ได้เวลาบุก',
    focus: PHASE_BTN,
    action: nextPhase,
  },
  {
    chapter: 8,
    by: 'player',
    title: 'คลิกทหารม้า แล้วคลิก Leader ศัตรู',
    instruction: 'ทหารม้าที่มีตัวช่วยข้างหลังจะได้ BP 2 ตีเข้าครั้งเดียวได้ 2 ดาเมจ',
    focus: slotOf('front1'),
    focusTarget: slotOf('leader', 1),
    action: hitLeader('front1', true),
  },
  {
    chapter: 8,
    by: 'foe',
    title: 'โจมตีเต็มแรง!',
    instruction: 'คู่ฝึกเลือกไม่รับแทน จึงโดนดาเมจเช็ค 2 ครั้ง',
    focus: FOE_DAMAGE,
    action: noBlock,
  },
  {
    chapter: 8,
    by: 'read',
    title: 'เรียนจบแล้ว!',
    instruction:
      'หา Soul ได้ 2 ทาง: ทิ้งการ์ดบนมือ หรือคว่ำดาเมจ ส่วนสกิล SB ก็จ่ายด้วยดาเมจเหมือนกัน เลือกใช้ให้คุ้ม จากนี้เล่นต่อกับคู่ฝึกได้อย่างอิสระ',
    tip: 'พร้อมแล้วลอง "สู้กับบอท" ระดับธรรมดาต่อได้เลย',
  },
];

/**
 * The action to apply when the player tries `action` at step `index`, or null when it is not what the step asks for.
 * Synchronize follows the lesson whatever the Auto-Sync switch says.
 */
export function acceptTutorialAction(state: GameState, index: number, action: GameAction): GameAction | null {
  const step = TUTORIAL_STEPS[index];
  if (step?.by !== 'player' || !step.action) return null;
  const want = step.action(state);
  const tried = action.type === 'attack' && want.type === 'attack' ? { ...action, useSync: want.useSync } : action;
  const same = (a: object, b: object): boolean =>
    Object.entries(b).every(([k, v]) => {
      const other = (a as Record<string, unknown>)[k];
      return v !== null && typeof v === 'object' ? !!other && same(other, v) : other === v;
    });
  return same(tried, want) ? want : null;
}

/** Gives a player exactly these cards, whatever their starter deck holds. */
function arrangeCards(p: PlayerState, handIds: string[], topDeck: string[]): void {
  const pool: CardInstance[] = [...p.hand, ...p.deck];
  const take = (defId: string): CardInstance => {
    const idx = pool.findIndex((c) => c.defId === defId);
    return idx === -1 ? { ...pool.pop()!, defId } : pool.splice(idx, 1)[0];
  };
  p.hand = handIds.map(take);
  p.deck = [...topDeck.map(take), ...pool];
}

export function createTutorialGame(): GameState {
  const state = createGame(KROV_DECK, ILLUSIA_DECK, 7777, { mulligan: false });
  const [me, foe] = state.players;
  me.name = 'ผู้เล่น (ฝึกหัด)';
  foe.name = 'คู่ฝึก Illusia';
  arrangeCards(
    me,
    ['krov-spearman', 'krov-archer', 'krov-cavalry', 'krov-all-out', 'krov-raise-shield', 'krov-shieldbearer'],
    // two damage checks, then the turn 3 draw
    ['krov-loyal-knight', 'trig-haunted', 'krov-savior-bearer', 'krov-recruit']
  );
  arrangeCards(
    foe,
    ['trig-liar', 'trig-haunted', 'ill-mirror-fae', 'ill-faceless', 'ill-apprentice', 'ill-librarian'],
    // two damage checks, the turn 2 draw, then two more damage checks: none of them opens a choice
    ['ill-scribe', 'ill-apprentice', 'ill-conjurer', 'ill-librarian', 'ill-scribe']
  );
  state.log = ['[Tutorial] ยินดีต้อนรับสู่โหมดสอนเล่น Excard!'];
  return state;
}
