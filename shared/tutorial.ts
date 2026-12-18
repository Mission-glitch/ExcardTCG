// Deterministic (Fixed-RNG) Interactive Tutorial Mode for Excard
import { ILLUSIA_DECK, KROV_DECK } from './cards';
import { canActivateExcard, createGame, getUnitSlots } from './engine';
import { CardInstance, FRONT_SLOTS, GameState, PlayerState } from './types';

export interface TutorialStepInfo {
  step: number;
  total: number;
  topic: string;
  title: string;
  instruction: string;
  tip: string;
  focusSelector?: string;
  completed?: boolean;
}

/** Pulls specific defIds from a player's deck+hand into exact order (fixed RNG). */
function arrangeCards(p: PlayerState, desiredHand: string[], desiredTopDeck: string[]): void {
  const pool: CardInstance[] = [...p.hand, ...p.deck];
  const take = (defId: string): CardInstance | null => {
    const idx = pool.findIndex((c) => c.defId === defId);
    if (idx === -1) return null;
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
  // Skip Mulligan in tutorial so player immediately sees the exact curated 5-card hand
  const state = createGame(KROV_DECK, ILLUSIA_DECK, 7777, { mulligan: false });
  const p0 = state.players[0];
  const p1 = state.players[1];

  p0.name = 'ผู้เล่น (ฝึกหัด)';
  p1.name = 'คู่ฝึก Illusia';

  // Curated hand & deck order for Player (P0)
  arrangeCards(
    p0,
    [
      'krov-spearman', // คอส 0 แถวหน้า
      'krov-archer', // คอส 0 แถวหลัง (Synchronize)
      'krov-cavalry', // คอส 2 แถวหน้า (Synchronize -> BP 2)
      'trig-haunted', // ทริกเกอร์ (ทิ้งรับ Soul 5 หรือจั่ว 1)
      'krov-raise-shield', // เวท Quick คอส 1 (ใช้ป้องกัน)
    ],
    [
      'trig-revealed', // ดาเมจเช็คใบแรก -> เปิดเจอ Revealed Trigger!
      'krov-recruit', // จั่วเทิร์น 3 -> คอส 1 มียูนิต 3 ตัวจั่ว 1 + ครบ 4 ตัวปลดล็อก Excard!
      'krov-trumpeter', // คอส 2 ความสามารถเมื่อลงสนาม (+2 พลัง)
      'krov-all-out', // เวทบัฟทั้งสนาม
      'krov-savior-bearer',
    ]
  );

  // Give P0 1 face-up damage card so SB(1) Leader Skill [เรียกพล] is guaranteed teachable
  const starterDmg = p0.deck.pop();
  if (starterDmg) {
    starterDmg.faceDown = false;
    p0.damage.push(starterDmg);
  }

  // Curated hand & deck order for Tutor Bot (P1)
  arrangeCards(
    p1,
    [
      'ill-apprentice', // คอส 0 (2/2)
      'ill-shadow-doll', // คอส 0 (1/3)
      'ill-conman', // คอส 2 (4/3)
      'trig-liar', // ทิ้งรับ Soul
      'ill-secret', // เวทจั่ว
    ],
    [
      'trig-heal',
      'ill-scribe',
      'ill-glint',
      'ill-librarian',
      'ill-mirage-knight',
    ]
  );

  state.log = [
    '[Tutorial] ยินดีต้อนรับสู่โหมดสอนเล่น Excard! (สุ่มการ์ดแบบล็อกค่าเพื่อสอนทีละขั้น)',
    '[Tutorial] ลำดับเทิร์น: Beginning → Awakening → Draw → Showdown → Battle → End',
  ];

  return state;
}

/**
 * Computes the live Tutorial Coach step based on current game state.
 */
export function getTutorialStep(state: GameState): TutorialStepInfo {
  const total = 7;
  const p0 = state.players[0];

  if (state.winner !== null) {
    return {
      step: total,
      total,
      topic: 'จบการฝึกซ้อม',
      title: state.winner === 0 ? 'ยอดเยี่ยม! คุณชนะการฝึกซ้อมแล้ว!' : 'จบการฝึกซ้อมแล้ว!',
      instruction:
        'คุณได้เรียนรู้ครบทั้งลำดับเทิร์น, การลงการ์ด, ความสามารถ, Trigger, โจมตี, ป้องกัน และ Excard แล้ว ลองไปลุยโหมดสู้กับบอทหรือเล่นออนไลน์กับเพื่อนได้เลย!',
      tip: 'สามารถกด "เริ่มบทสอนใหม่" หรือ "กลับหน้าหลัก" ได้ตลอดเวลา',
      completed: true,
    };
  }

  // Step 4: Defense window during opponent's turn (Intercept + Quick spell + Trigger)
  if (state.combat !== null && state.combat.targetOwner === 0) {
    return {
      step: 5,
      total,
      topic: 'การป้องกัน (Intercept & Quick)',
      title: 'คู่แข่งกำลังโจมตี! ลองตั้งรับดู',
      instruction:
        'คลิกยูนิตแถวหน้าสีฟ้า (ที่มีไอคอนโล่) เพื่อ "รับแทน (Intercept)" หรือกดใช้เวท Quick "ตั้งโล่!" บนมือเพื่อเพิ่มเลือด +3 ก่อนรับแทน (หรือกดปล่อยเข้า Leader เพื่อดู Trigger จากดาเมจเช็ค)',
      tip: 'ถ้าพลังโจมตี < เลือด ยูนิตจะรอด · ถ้าพลัง = เลือด ตายแต่ไม่ทะลุ · ถ้าพลัง > เลือด จะทะลุเข้า Leader!',
      focusSelector: '.slot.highlight-intercept, [data-hand-def="krov-raise-shield"], .action-banner',
    };
  }

  if (state.pendingChoice?.type === 'choose_revealed_order' || state.pendingChoice?.type === 'choose_heal_damage') {
    return {
      step: 5,
      total,
      topic: 'การใช้งาน Trigger',
      title: 'เปิดเจอ Trigger จากดาเมจเช็ค!',
      instruction:
        'เมื่อโดนดาเมจแล้วเปิดเจอการ์ด Trigger ความสามารถพิเศษจะทำงานทันที! เลือกคำสั่งบนแถบด้านบนได้เลย',
      tip: 'Trigger ในเด็คมี 15 ใบเสมอ (Haunted, Revealed, Heal, Vengeance, Liar)',
      focusSelector: '.action-banner',
    };
  }

  if (state.activePlayer === 1) {
    return {
      step: 5,
      total,
      topic: 'ลำดับเทิร์น (เทิร์นคู่แข่ง)',
      title: 'คู่ฝึกกำลังเล่นเทิร์นของตัวเอง...',
      instruction:
        'สังเกตลำดับเฟส: Beginning → Awakening (ยูนิตตั้งขึ้น) → Draw (จั่ว) → Showdown (ลงการ์ด) → Battle (โจมตี) เตรียมตั้งรับเมื่อคู่ฝึกสั่งโจมตี!',
      tip: 'ในเทิร์นศัตรู เราจะเล่นการ์ดได้เฉพาะช่วงที่ถูกโจมตี (เวท Quick / ทิ้งการ์ดรับ Soul / Soulbreak)',
      focusSelector: '.turn-status',
    };
  }

  // Player's own turn (P0)
  const myUnits = getUnitSlots(p0);
  const myFrontUnits = getUnitSlots(p0, FRONT_SLOTS);

  // Step 7: Already Excarded!
  if (p0.leader.excarded) {
    return {
      step: 7,
      total,
      topic: 'Excard & ปิดเกม',
      title: 'แปลงร่าง General Krov Lans สำเร็จ!',
      instruction:
        'ยูนิตคอสต่ำกว่า 4 ทุกตัวได้พลัง +2 / เลือด +2 แล้ว! ลองเข้าเฟส Battle แล้วบุกโจมตีพร้อม Synchronize เพื่อปิดเกมได้เลย',
      tip: 'ร่าง Excard จะอยู่ยาวไปจนจบเทิร์นถัดไปของคู่แข่ง (ช่วยเสริมพลังตอนตั้งรับด้วย!)',
      completed: true,
    };
  }

  // Step 6: Excard is ready right now!
  if (canActivateExcard(state, 0)) {
    return {
      step: 6,
      total,
      topic: 'การใช้งาน Excard',
      title: 'เงื่อนไข Excard ครบแล้ว! กดแปลงร่างเลย',
      instruction:
        'ตอนนี้เรามียูนิตคอสต่ำกว่า 4 ครบ 4 ตัวแล้ว — กดปุ่มสีทอง "EXCARD" บนตัว Leader Krov Lans เพื่อปลุกพลังร่าง Ex!',
      tip: 'Leader แต่ละตัวมีเงื่อนไข Excard ต่างกัน (Illusia ร่ายเวท 3 ใบ · Krov มียูนิต 4 ตัว · Vera พลังถึง 10)',
      focusSelector: '.leader-slot.excard-ready, .excard-btn-on-leader',
    };
  }

  // If player is currently choosing a board slot or trigger discard choice, spotlight those!
  if (state.pendingChoice?.actor === 0) {
    if (state.pendingChoice.type === 'choose_slot') {
      return {
        step: state.turn === 1 ? (myUnits.length < 2 ? 1 : 2) : 6,
        total,
        topic: 'เลือกช่องลงสนาม',
        title: 'คลิกช่องที่เรืองแสงเพื่อลงการ์ด!',
        instruction: state.pendingChoice.prompt,
        tip: 'แถวหน้าใช้โจมตีและรับแทน · แถวหลังใช้ช่วย Synchronize บวกพลังให้ตัวแถวหน้าในคอลัมน์เดียวกัน',
        focusSelector: '.slot.highlight-valid, .slot.highlight-overwrite, .action-banner',
      };
    }
    return {
      step: state.turn === 1 ? 2 : 6,
      total,
      topic: 'เลือกคำสั่ง',
      title: 'เลือกตัวเลือกบนแถบด้านบน',
      instruction: state.pendingChoice.prompt,
      tip: 'เลือกตามคำสั่งที่ไฮไลต์ได้เลย',
      focusSelector: '.action-banner, .slot.highlight-valid',
    };
  }

  // Turn 1 Showdown: Step 1 (Free units) -> Step 2 (Trigger discard & Soul) -> Step 3 (Battle & Synchronize)
  if (state.turn === 1 && state.phase === 'Showdown') {
    if (myUnits.length < 2) {
      return {
        step: 1,
        total,
        topic: 'ลำดับเทิร์น & การลงการ์ด',
        title: 'เฟส Showdown: ลงยูนิตคอส 0 ฟรี!',
        instruction:
          'คลิก "พลหอกสีเงิน" (คอส 0) ลงช่องแถวหน้า แล้วคลิก "นักธนูแนวหลัง" (คอส 0) ลงช่องแถวหลังในคอลัมน์เดียวกัน (เพื่อเตรียม Synchronize)',
        tip: 'ลำดับเทิร์นคือ Beginning → Awakening → Draw (คนเริ่มก่อนเทิร์นแรกไม่จั่ว) → Showdown → Battle → End',
        focusSelector: '[data-hand-def="krov-spearman"], [data-hand-def="krov-archer"]',
      };
    }
    const hasTriggerInHand = p0.hand.some((c) => c.defId === 'trig-haunted');
    if (hasTriggerInHand && p0.soulPool < 2 && myUnits.length < 3) {
      return {
        step: 2,
        total,
        topic: 'การใช้งาน Trigger & Soul',
        title: 'ทิ้งการ์ด Trigger เพื่อรับ Soul 5',
        instruction:
          'กดปุ่ม "ทิ้งรับ Soul" ที่การ์ด "Haunted Trigger" บนมือ → เลือก "รับ Soul 5" จากนั้นลง "ทหารม้าสีเงิน" (คอส 2) ไว้ที่แถวหน้า!',
        tip: 'การ์ดทุกใบในเกมจ่ายคอสด้วย Soul · พิเศษสำหรับ Trigger บนมือ สามารถเลือกทิ้งรับ Soul 5 หรือทิ้งเพื่อจั่ว 1 ใบก็ได้',
        focusSelector: '[data-hand-def="trig-haunted"]',
      };
    }
    if (p0.hand.some((c) => c.defId === 'krov-cavalry') && p0.soulPool >= 2) {
      return {
        step: 2,
        total,
        topic: 'การใช้งานการ์ด',
        title: 'ลงยูนิตด้วย Soul ในพูล',
        instruction:
          'ตอนนี้มี Soul พอแล้ว! คลิกการ์ด "ทหารม้าสีเงิน" (คอส 2) เพื่อลงช่องแถวหน้า (คอลัมน์เดียวกับนักธนูแนวหลังยิ่งดี!)',
        tip: 'Soul ที่เหลือในพูลจะหายไปตอนจบเทิร์น (End Phase) ดังนั้นวางแผนใช้ให้คุ้ม!',
        focusSelector: '[data-hand-def="krov-cavalry"]',
      };
    }
    return {
      step: 3,
      total,
      topic: 'การโจมตี & Synchronize',
      title: 'พร้อมบุกแล้ว! เข้าสู่เฟส Battle',
      instruction:
        'กดปุ่มสีฟ้า "เข้าสู่เฟส Battle" ด้านซ้าย เพื่อเริ่มสั่งยูนิตแถวหน้าโจมตี!',
      tip: 'ในเฟส Battle จะลงยูนิตหรือร่ายเวทปกติไม่ได้แล้ว (ใช้ได้เฉพาะเวท Quick)',
      focusSelector: '[data-action="next-phase"]',
    };
  }

  // Battle Phase
  if (state.phase === 'Battle') {
    const canAnyAttack = myFrontUnits.some((s) => !p0.board[s]?.rested);
    if (canAnyAttack) {
      return {
        step: 3,
        total,
        topic: 'การโจมตี & Synchronize',
        title: 'คลิกยูนิตที่เรืองแสงสีทองเพื่อโจมตี!',
        instruction:
          'คลิกยูนิตแถวหน้าที่มีไอคอนดาบสีทอง → เลือก "โจมตี + Synchronize" (ให้ตัวแถวหลังช่วยบวกพลัง) หรือ "โจมตีเดี่ยว" → คลิก Leader หรือยูนิตฝั่งตรงข้าม!',
        tip: 'ทหารม้าสีเงินถ้าโจมตีพร้อม Synchronize จะเปลี่ยน BP เป็น 2 (ทำดาเมจ 2 ใบทันทีถ้าตีเข้า Leader!)',
        focusSelector: '.slot.highlight-attack, .slot.selected-attacker, .slot.highlight-target, .action-banner',
      };
    }
    return {
      step: 4,
      total,
      topic: 'ลำดับเทิร์น (จบเทิร์น)',
      title: 'โจมตีครบแล้ว กดจบเทิร์น',
      instruction:
        'กดปุ่ม "จบเทิร์น" ด้านซ้าย เพื่อให้คู่ฝึกเล่นเทิร์นของตัวเอง (เตรียมฝึกการป้องกันในเทิร์นถัดไป!)',
      tip: 'เมื่อจบเทิร์น Soul ที่เหลือจะรีเซ็ตเป็น 0 และเทิร์นถัดไปของเรา ยูนิตทุกตัวจะฟื้นเลือดเต็ม + ตั้งพร้อมโจมตีใหม่',
      focusSelector: '[data-action="next-phase"]',
    };
  }

  // Turn 3+ Showdown: Teach Leader Skill SB(1) & Unit Enter Skill -> Unlock Excard!
  if (!p0.leader.skill2UsedThisTurn && p0.damage.some((d) => !d.faceDown)) {
    return {
      step: 6,
      total,
      topic: 'การใช้งานความสามารถ (Leader Skill)',
      title: 'ลองใช้สกิล Leader [เรียกพล] SB(1)',
      instruction:
        'กดปุ่มสีทอง "[เรียกพล] SB(1)" ด้านซ้าย เพื่อคว่ำการ์ดในโซนดาเมจ 1 ใบ (Soulbreak) แล้วสร้างโทเคนพลทหารสีเงินลงสนาม — และลงยูนิตให้ครบ 4 ตัวเพื่อปลดล็อก EXCARD!',
      tip: 'SB(1) คือการคว่ำการ์ดหงายในโซนดาเมจ 1 ใบเพื่อจ่ายค่าสกิล · การ์ด "ทหารใหม่ผู้กล้า" เมื่อลงตอนมียูนิต 3 ตัวขึ้นไปจะจั่วการ์ดฟรี 1 ใบด้วย!',
      focusSelector: '[data-action="leader-skill"]',
    };
  }

  return {
    step: 6,
    total,
    topic: 'เตรียมปลดล็อก Excard',
    title: 'ลงยูนิตให้ครบ 4 ตัวเพื่อเปิด EXCARD!',
    instruction:
      'ลงยูนิตคอสต่ำกว่า 4 ให้ครบ 4 ตัวบนสนาม (ตอนนี้มี ' +
      myUnits.length +
      '/4 ตัว) แล้วปุ่ม EXCARD จะปรากฏบนตัว Leader ทันที!',
    tip: 'หาก Soul ไม่พอ สามารถทิ้งการ์ดบนมือ หรือคลิกการ์ดหงายในโซนดาเมจ (Soulbreak) เพื่อรับ Soul ได้',
    focusSelector: '.my-hand-bar .hand-card',
  };
}
