// Deterministic (Fixed-RNG) Hand-Holding Interactive Tutorial Mode for Excard
import { getCardDef, ILLUSIA_DECK, KROV_DECK } from './cards';
import {
  canActivateExcard,
  canPlayCardNow,
  canUseLeaderSkill,
  createGame,
  getCurrentHp,
  getUnitSlots,
  getValidInterceptors,
} from './engine';
import { CardInstance, FRONT_SLOTS, GameState, getBackSlotForFront, PlayerState } from './types';

export interface TutorialStepInfo {
  step: number;
  total: number;
  topic: string;
  title: string;
  instruction: string;
  deepExplain?: string;
  tip: string;
  focusSelector?: string;
  completed?: boolean;
}

/** Pulls specific defIds from a player's deck+hand into exact order (fixed RNG). */
function arrangeCards(p: PlayerState, desiredHand: string[], desiredTopDeck: string[]): void {
  const pool: CardInstance[] = [...p.hand, ...p.deck];
  const take = (defId: string): CardInstance | null => {
    const idx = pool.findIndex((c) => c.defId === defId);
    if (idx === -1) {
      // The lesson is scripted: it keeps its cards even when the starter deck no longer has them
      const spare = pool.pop();
      return spare ? { ...spare, defId } : null;
    }
    const [card] = pool.splice(idx, 1);
    return card;
  };

  const newHand: CardInstance[] = [];
  for (const id of desiredHand) {
    const c = take(id);
    if (c) newHand.push(c);
  }
  const newTop: CardInstance[] = [];
  for (const id of desiredTopDeck) {
    const c = take(id);
    if (c) newTop.push(c);
  }

  p.hand = newHand;
  p.deck = [...newTop, ...pool];
}

/**
 * Creates a deterministic (Fixed-RNG) Tutorial match:
 * - P0 (Player): Krov Lans (Resonance / Aegis) with curated hand & top-deck
 * - P1 (Tutor Bot): Illusia (Hex / Lore) with predictable early plays so P0 can practice Defense & Triggers
 */
export function createTutorialGame(): GameState {
  const state = createGame(KROV_DECK, ILLUSIA_DECK, 7777, { mulligan: false });
  const p0 = state.players[0];
  const p1 = state.players[1];

  p0.name = 'ผู้เล่น (ฝึกหัด)';
  p1.name = 'คู่ฝึก Illusia';

  arrangeCards(
    p0,
    [
      'krov-spearman', // Cost 0 แถวหน้า
      'krov-archer', // Cost 0 แถวหลัง (Synchronize +1)
      'krov-cavalry', // Cost 2 แถวหน้า (Synchronize -> BP 2)
      'trig-haunted', // Phenomenon (ทิ้งรับ Soul 5 หรือจั่ว 1)
      'krov-raise-shield', // เวท Quick Cost 1 (ใช้ป้องกัน)
    ],
    [
      'krov-recruit', // จั่วเทิร์น 3 -> Cost 1 มียูนิต 3 ตัวจั่ว 1 + ครบ 4 ตัวปลดล็อก Excard!
      'trig-revealed', // ดาเมจเช็ค/จั่วถัดไป ->  Phenomenon!
      'krov-trumpeter', // Cost 2 ความสามารถเมื่อลงสนาม (+2 พลัง)
      'krov-all-out', // เวทบัฟทั้งสนาม
      'krov-savior-bearer',
    ]
  );

  // Give P0 1 face-up damage card so Soulbreak / SB(1) Leader Skill [เรียกพล] is guaranteed teachable
  const starterDmg = p0.deck.pop();
  if (starterDmg) {
    starterDmg.faceDown = false;
    p0.damage.push(starterDmg);
  }

  arrangeCards(
    p1,
    [
      'ill-apprentice', // Cost 0 (2/2) -> ตีเข้า พลหอกสีเงิน (เลือด 3) รอดพอดี!
      'ill-shadow-doll', // Cost 0 (1/3) -> ตีเข้า ทหารม้าสีเงิน (เลือด 2) รอดพอดี!
      'ill-tower', // Domain Cost 2 (ให้ผู้เล่นเห็น Domain บนสนามด้วย!)
      'trig-liar', // ทิ้งรับ Soul
      'ill-glint', // เวท Quick (คู่ฝึกเก็บไว้ป้องกัน)
    ],
    [
      'trig-heal',
      'ill-glint',
      'ill-mist',
      'ill-conman',
      'ill-mirror-fae',
    ]
  );

  state.log = [
    '[Tutorial] ยินดีต้อนรับสู่โหมดสอนเล่น Excard!',
    '[Tutorial] ลำดับ 6 เฟส: Beginning → Awakening → Draw → Showdown → Battle → End',
  ];

  return state;
}

/**
 * Computes the live hand-holding Tutorial Coach step based on current game state.
 * Designed so it NEVER gets stuck even if the player picks a different slot.
 */
export function getTutorialStep(
  state: GameState,
  alreadyCompleted = false,
  hasSelectedAttacker = false
): TutorialStepInfo {
  const total = 10;
  const p0 = state.players[0];

  if (alreadyCompleted || state.winner !== null) {
    return {
      step: total,
      total,
      topic: 'ผ่านบทสอนแล้ว!',
      title: state.winner === 0 ? 'ยอดเยี่ยม! คุณชนะการฝึกซ้อมแล้ว!' : 'จบการฝึกสอนแล้ว — เล่นต่อได้อิสระ!',
      instruction:
        'คุณเรียนครบทุกพื้นฐานแล้ว เล่นต่อจนจบเกมได้อย่างอิสระเลยครับ!',
      tip: 'กด "เริ่มบทสอนใหม่" หรือ "เมนูหลัก" ด้านซ้ายได้ตลอดเวลา',
      completed: true,
    };
  }

  // ===== CHECK TRIGGER / P0 PENDING CHOICES FIRST (EVEN DURING COMBAT!) =====
  if (state.pendingChoice?.actor === 0) {
    if (state.pendingChoice.type === 'choose_revealed_order' || state.pendingChoice.type === 'choose_heal_damage') {
      return {
        step: 6,
        total,
        topic: 'การใช้งาน Phenomenon จากดาเมจเช็ค',
        title: 'เปิดเจอการ์ด Phenomenon แล้ว!',
        instruction:
          'เมื่อ Leader โดนดาเมจ เราจะเปิดการ์ดหัวกองวางในโซนดาเมจ (ครบ 10 ใบ = แพ้) ถ้าเปิดเจอ Phenomenon เอฟเฟคจะทำงานทันที! กดเลือกคำสั่งบนแถบด้านบนได้เลย',
        deepExplain:
          'Phenomenonทั้ง 5 แบบ: Haunted (SB ได้ Soul 6) · Desire (เทิร์นหน้าจั่วเพิ่ม 1 ใบ) · Recovery (ลดดาเมจ 1 ใบ) · Vengeance (ทำลายตัวที่ตีมา) · Liar (ลงแถวหน้าเป็น 0/8)',
        tip: 'ในทุกเด็ค 60 ใบ จะมีPhenomenon 15 ใบเสมอ',
        focusSelector: '.action-banner',
      };
    }

    if (state.pendingChoice.type === 'choose_slot') {
      const choiceCardUid = state.pendingChoice.cardUid;
      const playingCard = choiceCardUid
        ? p0.hand.find((c) => c.uid === choiceCardUid)
        : null;

      if (playingCard?.defId === 'krov-spearman') {
        return {
          step: 1,
          total,
          topic: 'ลงยูนิตแถวหน้า',
          title: 'คลิกช่อง "หน้า 1" เพื่อวางพลหอกสีเงิน!',
          instruction:
            'คลิกที่ช่อง "หน้า 1" (กรอบสีทอง) เพื่อลงพลหอกสีเงินไว้แถวหน้า — แถวหน้าคือแนวรบที่ใช้ "โจมตี" และ "รับแทน (Intercept)"',
          deepExplain:
            'สนามมี 6 ช่อง: แถวหน้า 3 ช่อง (หน้า 1–3) ใช้โจมตีและป้องกัน · แถวหลัง 3 ช่อง (หลัง 1–3) ใช้ช่วย Synchronize บวกพลังให้ตัวหน้า',
          tip: 'หากช่องมีตัวเดิมอยู่แล้ว เรายังสามารถลงทับ (Overcall) ได้ โดยตัวเก่าจะลงสุสานทันที',
          focusSelector: '[data-slot-id="0:front0"]',
        };
      }

      if (playingCard?.defId === 'krov-archer') {
        const occupiedFront = FRONT_SLOTS.find((s) => p0.board[s] !== null) ?? 'front0';
        const targetBack = getBackSlotForFront(occupiedFront);
        const colNum = Number(targetBack.slice(-1)) + 1;
        return {
          step: 2,
          total,
          topic: 'ลงยูนิตแถวหลัง (Synchronize)',
          title: `คลิกช่อง "หลัง ${colNum}" ด้านหลังยูนิตแถวหน้า!`,
          instruction: `คลิกช่อง "หลัง ${colNum}" เพื่อวางนักธนูแนวหลังไว้คอลัมน์เดียวกัน — เวลาตัวหน้าโจมตี ตัวหลังจะช่วย Synchronize บวกพลังโจมตีให้ทันที!`,
          deepExplain:
            'นักธนูแนวหลังมีพลัง 2 + ความสามารถพิเศษ "เมื่อ Synchronize ให้พลังเพิ่มอีก +1" รวมเป็นบวกพลังให้ตัวหน้าถึง +3!',
          tip: 'Synchronize ใช้ได้เฉพาะยูนิตแถวหลังที่อยู่คอลัมน์เดียวกับตัวโจมตีแถวหน้าเท่านั้น',
          focusSelector: `[data-slot-id="0:${targetBack}"]`,
        };
      }

      if (playingCard?.defId === 'krov-cavalry') {
        const bestFront = FRONT_SLOTS.find((s) => p0.board[s] === null) ?? 'front1';
        const colNum = Number(bestFront.slice(-1)) + 1;
        return {
          step: 4,
          total,
          topic: 'ลงยูนิตแถวหน้าด้วย Soul',
          title: `คลิกช่อง "หน้า ${colNum}" เพื่อลงทหารม้าสีเงิน!`,
          instruction: `คลิกช่อง "หน้า ${colNum}" เพื่อลงทหารม้าสีเงิน (จ่าย 2 Soul จากพูล) ไว้เตรียมบุกในเฟส Battle!`,
          deepExplain:
            'ทหารม้าสีเงิน (4/2) มีความสามารถพิเศษ: ถ้าโจมตีแบบมีตัว Synchronize อยู่ด้านหลัง BP จะกลายเป็น 2 ทันที!',
          tip: 'ตอนนี้พูล Soul จะเหลือ 3 (และ Soul ที่เหลือจะหายไปตอนจบเทิร์น)',
          focusSelector: `[data-slot-id="0:${bestFront}"]`,
        };
      }

      return {
        step: state.turn === 1 ? 4 : 7,
        total,
        topic: 'เลือกช่องลงสนาม',
        title: 'คลิกช่องที่เรืองแสงเพื่อลงการ์ด!',
        instruction: state.pendingChoice.prompt,
        tip: 'เลือกช่องว่างสีเขียว/ทองได้เลย',
        focusSelector: '.slot.highlight-valid, .slot.highlight-overwrite',
      };
    }

    if (state.pendingChoice.type === 'choose_trigger_discard') {
      return {
        step: 3,
        total,
        topic: 'การใช้ Phenomenon บนมือ',
        title: 'กดปุ่ม "รับ Soul +5" ด้านบน!',
        instruction:
          'การ์ด Phenomenon ที่อยู่บนมือจะพิเศษกว่าการ์ดทั่วไป คือตอนทิ้งสามารถเลือกได้ว่าจะ "รับ Soul 5" หรือ "จั่วการ์ด 1 ใบ" — ตอนนี้กด "รับ Soul +5" เพื่อหา Soul มาลงการ์ดกัน!',
        deepExplain:
          'แหล่งหา Soul มี 2 ทาง: (1) ทิ้งการ์ดบนมือรับค่า Soul สีฟ้าของใบนั้น (2) Soulbreak คว่ำการ์ดหงายในโซนดาเมจเพื่อรับค่า Soul (Haunted ได้ถึง 6!)',
        tip: 'ถ้ามือมี Soul พอแล้วแต่การ์ดหมด สามารถทิ้ง Phenomenon เพื่อจั่วการ์ด 1 ใบแทนได้',
        focusSelector: '.action-banner',
      };
    }

    return {
      step: state.turn === 1 ? 3 : 6,
      total,
      topic: 'เลือกเป้าหมายเอฟเฟค',
      title: 'คลิกเป้าหมายที่เรืองแสงอยู่!',
      instruction: state.pendingChoice.prompt,
      tip: 'คลิกตามจุดที่ไฮไลต์สีทองได้เลย',
      focusSelector: '.slot.highlight-valid, .action-banner',
    };
  }

  // ===== OPPONENT'S TURN: GUIDED DEFENSE & TRIGGER LESSONS =====
  if (state.combat !== null && state.combat.targetOwner === 0 && state.pendingChoice === null) {
    const targetingLeader = state.combat.targetSlot === 'leader';
    const validInterceptors = targetingLeader ? getValidInterceptors(state) : [];
    const shieldCard = p0.hand.find((c) => c.defId === 'krov-raise-shield');
    const canCastShieldNow = shieldCard ? canPlayCardNow(state, 0, shieldCard) : false;

    if (canCastShieldNow && getUnitSlots(p0).length > 0) {
      return {
        step: 6,
        total,
        topic: 'การป้องกันด้วยเวท Quick',
        title: 'คลิกเวท Quick "ตั้งโล่!" บนมือเพื่อเพิ่มเลือด +3!',
        instruction:
          'คลิกการ์ดเวท Quick "ตั้งโล่!" (Cost 1) ที่สว่างอยู่ด้านล่าง เพื่อเพิ่มเลือดให้ยูนิตแถวหน้าของเรา +3 ก่อนตั้งรับ!',
        deepExplain:
          'เวท Quick สามารถร่ายแทรกได้แม้ในเฟส Battle และในเทิร์นคู่แข่งตอนที่ถูกโจมตี!',
        tip: 'ใช้เวท Quick บัฟเลือดก่อนรับแทน จะช่วยให้ยูนิตเรารอดชีวิตได้',
        focusSelector: '[data-hand-def="krov-raise-shield"]',
      };
    }

    if (targetingLeader && validInterceptors.length > 0) {
      const pickSlot = [...validInterceptors].sort(
        (a, b) => getCurrentHp(state, 0, b) - getCurrentHp(state, 0, a)
      )[0];
      return {
        step: 6,
        total,
        topic: 'การป้องกัน (Intercept รับแทน)',
        title: 'คลิกยูนิตแถวหน้าสีฟ้าเพื่อ "รับแทน (Intercept)"!',
        instruction:
          'คู่ฝึกกำลังโจมตี Leader ของเรา! คลิกยูนิตแถวหน้าที่สว่างสีฟ้า (มีไอคอนโล่) เพื่อเข้ามารับการโจมตีแทน Leader!',
        deepExplain:
          'กฎรับแทน: ถ้าพลังตี < เลือด ยูนิตจะรอด · พลังตี = เลือด ตายแต่กันพอดีไม่ทะลุ · พลังตี > เลือด ทะลุเข้า Leader ตาม BP! (รับแทนได้ไม่จำกัดครั้งจนกว่าจะตาย)',
        tip: 'เลือดที่ลดไปของยูนิตทุกตัวฝั่งเราจะฟื้นเต็มอัตโนมัติเมื่อเข้า Beginning Phase เทิร์นถัดไปของเรา',
        focusSelector: `[data-slot-id="0:${pickSlot}"]`,
      };
    }

    return {
      step: 6,
      total,
      topic: targetingLeader ? 'ดาเมจเช็ค & Trigger' : 'รับการโจมตี',
      title: targetingLeader ? 'กดปุ่ม "ไม่รับแทน" เพื่อดูดาเมจเช็ค!' : 'กดปุ่ม "ยืนยันรับการโจมตี" ด้านบน!',
      instruction: targetingLeader
        ? 'กดปุ่มสีแดง "ไม่รับแทน (ปล่อยเข้า Leader)" ด้านบน เพื่อเปิดดาเมจเช็คและดูการทำงานของ Phenomenon!'
        : 'คู่ฝึกโจมตีเข้ายูนิตของเราโดยตรง (รับแทนไม่ได้) — กดปุ่มสีแดง "ยืนยันรับการโจมตี" ด้านบนได้เลย!',
      deepExplain: targetingLeader
        ? 'เมื่อ Leader โดนตีเข้า จะเปิดการ์ดหัวกองวางในโซนดาเมจเท่ากับค่า BP ของผู้โจมตี (ครบ 10 ใบ = แพ้) ถ้าเจอ Phenomenon จะทำงานทันที!'
        : 'ยูนิตที่ถูกโจมตีโดยตรงจะรับดาเมจตามพลังโจมตีของผู้บุก ถ้าพลัง ≥ เลือด จะถูกทำลายลงสุสาน',
      tip: 'คลิกที่ปุ่มสีแดงด้านบนที่สว่างอยู่ได้เลย',
      focusSelector: '[data-action="resolve-no-intercept"]',
    };
  }

  if (state.activePlayer === 1) {
    return {
      step: 6,
      total,
      topic: 'ลำดับเทิร์น (เทิร์นคู่แข่ง)',
      title: 'คู่ฝึกกำลังเล่นเทิร์นของตัวเอง...',
      instruction:
        'รอดูคู่ฝึกเล่นสักครู่ เตรียมฝึกการป้องกัน (Intercept / เวท Quick) เมื่อคู่ฝึกสั่งโจมตีเข้ามา!',
      deepExplain:
        'ในเทิร์นศัตรู เราจะทำแอ็กชันได้เฉพาะช่วงที่ถูกโจมตี (ใช้เวท Quick, ทิ้งการ์ดรับ Soul, หรือ Soulbreak เพื่อหา Soul มาร่ายเวท Quick)',
      tip: 'สังเกตแถบเฟส: Beginning → Awakening → Draw → Showdown → Battle → End',
      focusSelector: '.turn-status',
    };
  }

  // ===== PLAYER'S TURN (P0) =====
  const myUnits = getUnitSlots(p0);
  const myFrontUnits = getUnitSlots(p0, FRONT_SLOTS);
  const hasSpearmanInHand = p0.hand.some((c) => c.defId === 'krov-spearman');
  const hasArcherInHand = p0.hand.some((c) => c.defId === 'krov-archer');
  const hasHauntedInHand = p0.hand.some((c) => c.defId === 'trig-haunted');
  const hasCavalryInHand = p0.hand.some((c) => c.defId === 'krov-cavalry');

  // Step 10: Already Excarded! Free play to finish
  if (p0.leader.excarded) {
    return {
      step: 10,
      total,
      topic: 'ผ่านบทสอนครบทุกพื้นฐานแล้ว!',
      title: 'แปลงร่าง General Krov Lans สำเร็จ — ลุยปิดเกมเลย!',
      instruction:
        'ยูนิตCostต่ำกว่า 4 ทุกตัวได้พลัง +2 / เลือด +2 แล้ว! ลองเข้าเฟส Battle แล้วบุกโจมตีปิดเกมใส่คู่ฝึกได้เลย',
      deepExplain:
        'ร่าง Excard จะคงอยู่จนจบเทิร์นถัดไปของคู่แข่ง (ช่วยเสริมพลังทั้งตอนบุกและตอนตั้งรับ!) และอย่าลืมระบบ Falsion เมื่อดาเมจถึง 5 ใบจะได้จั่ว 2 ใบทุกเทิร์น!',
      tip: 'หลังจบเกมนี้ ลองไปจัดเด็คเองใน Deck Builder หรือท้าดวลบอทระดับยากดูครับ!',
      completed: true,
    };
  }

  // Step 9: Excard is ready right now!
  if (canActivateExcard(state, 0)) {
    return {
      step: 9,
      total,
      topic: 'การใช้งาน Excard',
      title: 'เงื่อนไข Excard ครบแล้ว! กดแปลงร่างเลย',
      instruction:
        'ตอนนี้เรามียูนิตCostต่ำกว่า 4 ครบ 4 ตัวแล้ว! คลิกปุ่มสีทอง "EXCARD" บนตัว Leader Krov Lans เพื่อปลุกพลังร่าง Ex!',
      deepExplain:
        'เงื่อนไข Excard ของแต่ละ Leader: Krov Lans (ยูนิตCost <4 ครบ 4 ตัว) · Illusia (ร่ายเวท 3 ใบในเทิร์นเดียว) · Vera (Leader หรือยูนิตพลังถึง 10)',
      tip: 'Krov Lans ร่าง Ex จะให้พลัง +2 / เลือด +2 กับยูนิตCost <4 ทุกตัว และกันได้เหนียวขึ้นมาก!',
      focusSelector: '.leader-slot.excard-ready, .excard-btn-on-leader',
    };
  }

  // ===== TURN 1 SHOWDOWN: STEP 1 -> 2 -> 3 -> 4 -> 5 =====
  if (state.turn === 1 && state.phase === 'Showdown') {
    // Step 1: Play พลหอกสีเงิน (cost 0)
    if (hasSpearmanInHand) {
      return {
        step: 1,
        total,
        topic: 'ลำดับ 6 เฟส & การเรียกยูนิตฟรี',
        title: 'ขั้นที่ 1: คลิก "พลหอกสีเงิน" (Cost 0) บนมือ!',
        instruction:
          'เริ่มจากคลิกการ์ด "พลหอกสีเงิน" ที่สว่างอยู่ด้านล่าง — การ์ดนี้มี Cost 0 (เลขมุมซ้ายบน) จึงเรียกได้ฟรีโดยไม่ต้องจ่าย Soul!',
        deepExplain:
          'ลำดับเทิร์นมี 6 เฟส: (1) Beginning ฟื้นเลือด → (2) Awakening รีเซ็ตตัวตี → (3) Draw จั่ว 1 ใบ (คนเริ่มก่อนเทิร์นแรกไม่จั่ว) → (4) Showdown ลงการ์ด → (5) Battle โจมตี → (6) End จบเทิร์น',
        tip: 'การเรียกยูนิตหรือร่ายเวทที่มีCost 1 ขึ้นไป จะต้องจ่ายด้วย "Soul" จากพูลสีฟ้าด้านซ้ายบนของสนาม',
        focusSelector: '[data-hand-def="krov-spearman"]',
      };
    }

    // Step 2: Play นักธนูแนวหลัง (cost 0)
    if (hasArcherInHand) {
      return {
        step: 2,
        total,
        topic: 'แถวหลัง & ระบบ Synchronize',
        title: 'ขั้นที่ 2: คลิก "นักธนูแนวหลัง" (Cost 0) บนมือ!',
        instruction:
          'คลิกการ์ด "นักธนูแนวหลัง" ที่สว่างอยู่ด้านล่าง แล้วนำไปวางไว้ที่แถวหลังด้านหลังพลหอกสีเงิน เพื่อเตรียมใช้ระบบ Synchronize!',
        deepExplain:
          'ยูนิตแถวหลังไม่สามารถโจมตีตรงๆ ได้ แต่เมื่อตัวหน้าในคอลัมน์เดียวกันโจมตี ตัวแถวหลังจะช่วยบวกพลังโจมตีให้ (Synchronize)',
        tip: 'จำง่ายๆ: ตัวหน้า = บุกและกัน · ตัวหลัง = คอยบูสต์พลังและใช้เอฟเฟคซัพพอร์ต',
        focusSelector: '[data-hand-def="krov-archer"]',
      };
    }

    // Step 3: Discard  Phenomenon for +5 Soul
    if (hasHauntedInHand && p0.soulPool < 2 && hasCavalryInHand) {
      return {
        step: 3,
        total,
        topic: 'วิธีหา Soul & Phenomenonบนมือ',
        title: 'ขั้นที่ 3: กดปุ่ม "+5" มุมขวาล่างของการ์ด  Phenomenon!',
        instruction:
          'ตอนนี้พูล Soul เป็น 0 ยังลง "ทหารม้าสีเงิน" (Cost 2) ไม่ได้ — ให้กดปุ่มสีฟ้า "+5" มุมขวาล่างของการ์ด " Phenomenon" เพื่อทิ้งรับ Soul 5!',
        deepExplain:
          'เราหา Soul ได้ 2 ทางหลัก: (1) กดปุ่ม +Soul มุมขวาล่างเพื่อทิ้งการ์ดบนมือลงสุสาน (2) คลิกการ์ดที่หงายอยู่ใน "โซนดาเมจ" ทางขวาเพื่อคว่ำหน้า (Soulbreak) รับ Soul!',
        tip: 'Soul ที่เหลือในพูลจะหายไปเป็น 0 ตอนจบเทิร์น (End Phase) จึงควรทิ้งการ์ดเท่าที่จำเป็นต้องใช้ในเทิร์นนั้น',
        focusSelector: '[data-hand-def="trig-haunted"]',
      };
    }

    // Step 4: Play ทหารม้าสีเงิน (cost 2)
    if (hasCavalryInHand && p0.soulPool >= 2) {
      return {
        step: 4,
        total,
        topic: 'จ่าย Soul ลงยูนิต',
        title: 'ขั้นที่ 4: คลิก "ทหารม้าสีเงิน" (Cost 2) เพื่อลงสนาม!',
        instruction:
          'ตอนนี้มี Soul ในพูลพอแล้ว! คลิกการ์ด "ทหารม้าสีเงิน" (Cost 2) เพื่อจ่าย 2 Soul เรียกลงช่องแถวหน้าได้เลย',
        deepExplain:
          'ทุกการ์ดที่ลงสนามสามารถโจมตีได้ทันทีในเทิร์นที่ลง (ไม่ต้องรอเทิร์นหน้า!) — ตอนนี้เราพร้อมบุกแล้ว',
        tip: 'ลองเอาเมาส์ชี้การ์ดใบไหนก็ได้ เพื่ออ่านรายละเอียดและชี้ที่คำไฮไลต์คีย์เวิร์ดในช่องด้านขวา',
        focusSelector: '[data-hand-def="krov-cavalry"]',
      };
    }

    // Step 5a: Enter Battle Phase
    return {
      step: 5,
      total,
      topic: 'การโจมตี & Synchronize',
      title: 'ขั้นที่ 5: กดปุ่ม "เข้าสู่เฟส Battle" ด้านซ้าย!',
      instruction:
        'ลงยูนิตครบแล้ว! กดปุ่มสีฟ้า "เข้าสู่เฟส Battle" ทางซ้าย เพื่อเข้าสู่ช่วงโจมตี!',
      deepExplain:
        'ในเฟส Battle จะลงยูนิตหรือร่ายเวทปกติไม่ได้แล้ว จะสั่งโจมตีได้เฉพาะยูนิตแถวหน้า (และใช้เวท Quick ได้)',
      tip: 'การชนะเกมนี้คือทำดาเมจใส่ Leader คู่แข่งให้ครบ 10 ใบ (หรือทำให้คู่แข่งการ์ดหมดกอง)',
      focusSelector: '[data-action="next-phase"]',
    };
  }

  // ===== BATTLE PHASE =====
  if (state.phase === 'Battle') {
    const readyFront = myFrontUnits.find((s) => !p0.board[s]?.rested);
    if (readyFront) {
      return {
        step: 5,
        total,
        topic: 'การโจมตี & Synchronize',
        title: hasSelectedAttacker
          ? 'คลิก Leader Illusia (กรอบแดง) เพื่อโจมตี!'
          : 'คลิกยูนิตแถวหน้าสีทองเพื่อเลือกตัวโจมตี!',
        instruction: hasSelectedAttacker
          ? 'เลือกด้านบนได้ว่าจะ "โจมตี + Synchronize" หรือ "โจมตีเดี่ยว" จากนั้นคลิกที่ Leader Illusia (กรอบแดง) เพื่อสั่งโจมตี!'
          : 'คลิกยูนิตแถวหน้าที่มีไอคอนดาบสีทองเพื่อเตรียมโจมตี!',
        deepExplain:
          'เมื่อโจมตีเข้า Leader จะเกิด "ดาเมจเช็ค" เท่ากับค่า BP ของตัวโจมตี (Synchronize บวกเฉพาะพลังโจมตี ไม่บวก BP ของตัวหลัง!)',
        tip: 'ตัวที่โจมตีแล้วจะหรี่แสงลง (โจมตีได้ 1 ครั้ง/เทิร์น) และจะกลับมามีแสงอีกครั้งใน Awakening Phase เทิร์นถัดไป',
        focusSelector: hasSelectedAttacker
          ? '[data-slot-id="1:leader"], .action-banner'
          : `[data-slot-id="0:${readyFront}"]`,
      };
    }
    return {
      step: 6,
      total,
      topic: 'จบเทิร์น (End Phase)',
      title: 'โจมตีครบแล้ว! กดปุ่ม "จบเทิร์น" ด้านซ้าย',
      instruction:
        'กดปุ่ม "จบเทิร์น" ทางซ้าย เพื่อให้คู่ฝึกเล่นเทิร์นของตัวเอง — เตรียมฝึกการป้องกัน (Intercept + เวท Quick) ในเทิร์นถัดไป!',
      deepExplain:
        'เมื่อเข้า End Phase: Soul ที่เหลือในพูลจะหายไปเป็น 0 และบัฟ "จนจบเทิร์น" จะหมดลง',
      tip: 'คอยดูจังหวะคู่ฝึกสั่งโจมตีเข้ามาในเทิร์นหน้าได้เลย',
      focusSelector: '[data-action="next-phase"]',
    };
  }

  // ===== TURN 3+ SHOWDOWN: STEP 7 (Soulbreak + Leader Skill) & STEP 8 (Falsion + 4th Unit) =====
  if (canUseLeaderSkill(state, 0)) {
    return {
      step: 7,
      total,
      topic: 'โซนดาเมจ, Soulbreak & สกิล Leader',
      title: 'ขั้นที่ 7: กดปุ่ม "[เรียกพล] SB(1)" ด้านซ้าย!',
      instruction:
        'กดปุ่มสีทอง "[เรียกพล] SB(1)" ทางซ้าย เพื่อคว่ำการ์ดหงายในโซนดาเมจ 1 ใบ (Soulbreak) แล้วสร้างโทเคน "พลทหารสีเงิน" ลงสนามฟรี 1 ตัว!',
      deepExplain:
        'การ์ดที่หงายอยู่ในโซนดาเมจทางขวาใช้งานได้ 2 แบบ: (1) ใช้จ่ายค่าสกิล SB(1) เช่นสกิล Leader (2) คลิกที่การ์ดหงายโดยตรงเพื่อคว่ำหน้ารับ Soul เข้าพูล!',
      tip: 'การ์ดที่คว่ำหน้าไปแล้วจะใช้ SB ซ้ำไม่ได้ ยกเว้นมีการ์ดที่มีคีย์เวิร์ด Invoke(n) มาหงายกลับขึ้นมา',
      focusSelector: '[data-action="leader-skill"]',
    };
  }

  // Step 8: Explain Falsion + summon 4th unit to unlock Excard!
  const playableUnit = p0.hand.find((c) => canPlayCardNow(state, 0, c) && getCardDef(c.defId).kind === 'unit');
  if (playableUnit) {
    return {
      step: 8,
      total,
      topic: 'ระบบ Falsion & ปลดล็อก Excard',
      title: `ขั้นที่ 8: คลิกการ์ดที่สว่างเพื่อลงยูนิตให้ครบ 4 ตัว (${myUnits.length}/4)!`,
      instruction:
        'คลิกการ์ดยูนิตที่สว่างอยู่ด้านล่างเพื่อลงสนามให้ครบ 4 ตัว แล้วปุ่ม EXCARD จะปลดล็อกทันที!',
      deepExplain:
        'ระบบ Falsion (ช่องเลข 5 สีส้มในโซนดาเมจ): เมื่อเราโดนดาเมจถึง 5 ใบขึ้นไป จะเข้าสู่โหมด "Falsion" อัตโนมัติ ทำให้เฟส Draw จั่วเพิ่มเป็น 2 ใบทุกเทิร์น (ไม่หมดมือในเลทเกม!)',
      tip: 'พอลงยูนิตCostต่ำกว่า 4 ครบ 4 ตัวเมื่อไหร่ ปุ่มสีทอง EXCARD จะเด้งขึ้นบนตัว Leader ทันที!',
      focusSelector: `[data-hand-uid="${playableUnit.uid}"]`,
    };
  }

  const anyUnitInHand = p0.hand.find((c) => getCardDef(c.defId).kind === 'unit');
  const discardCandidate = anyUnitInHand
    ? p0.hand.find((c) => c.uid !== anyUnitInHand.uid)
    : p0.hand.find((c) => getCardDef(c.defId).kind === 'trigger');

  if (discardCandidate) {
    return {
      step: 8,
      total,
      topic: 'ระบบ Falsion & หา Soul ลงยูนิตตัวที่ 4',
      title: `ขั้นที่ 8: ${anyUnitInHand ? 'หา Soul เพิ่มเพื่อลงยูนิตตัวที่ 4' : 'ทิ้ง Phenomenon เพื่อจั่วการ์ด'} (${myUnits.length}/4)!`,
      instruction: anyUnitInHand
        ? 'Soul ในพูลยังไม่พอลงยูนิต — กดปุ่ม "+Soul" มุมขวาล่างของการ์ดที่สว่างอยู่เพื่อรับ Soul แล้วลงยูนิตให้ครบ 4 ตัว!'
        : 'กดปุ่ม "+5" มุมขวาล่างของการ์ด Phenomenon ที่สว่างอยู่ แล้วเลือก "จั่วการ์ด 1 ใบ" เพื่อหายูนิตมาลงให้ครบ 4 ตัว!',
      deepExplain:
        'ระบบ Falsion (ช่องเลข 5 สีส้มในโซนดาเมจ): เมื่อเราโดนดาเมจถึง 5 ใบขึ้นไป จะเข้าสู่โหมด "Falsion" อัตโนมัติ ทำให้เฟส Draw จั่วเพิ่มเป็น 2 ใบทุกเทิร์น!',
      tip: 'พอลงยูนิตCostต่ำกว่า 4 ครบ 4 ตัวเมื่อไหร่ ปุ่มสีทอง EXCARD จะเด้งขึ้นบนตัว Leader ทันที!',
      focusSelector: `[data-hand-uid="${discardCandidate.uid}"]`,
    };
  }

  // Fallback if no unit/trigger in hand this turn -> advance cleanly to Battle!
  return {
    step: 8,
    total,
    topic: 'ระบบ Falsion & เข้าสู่เฟส Battle',
    title: 'เข้าสู่เฟส Battle เพื่อโจมตีต่อ!',
    instruction:
      'เทิร์นนี้ยังไม่มียูนิตให้ลงเพิ่ม — กดปุ่ม "เข้าสู่เฟส Battle" ด้านซ้ายเพื่อโจมตีต่อได้เลย!',
    deepExplain:
      'ระบบ Falsion (ช่องเลข 5 สีส้มในโซนดาเมจ): เมื่อเราโดนดาเมจถึง 5 ใบขึ้นไป จะเข้าสู่โหมด "Falsion" อัตโนมัติ ทำให้เฟส Draw จั่วเพิ่มเป็น 2 ใบทุกเทิร์น!',
    tip: 'เทิร์นหน้าจะจั่วการ์ดเพิ่มมาลงให้ครบ 4 ตัวเพื่อปลดล็อก Excard ได้ทันที',
    focusSelector: '[data-action="next-phase"]',
  };
}
