import './styles.css';
import { MENU_MOOD, moodFromGame, tensionForDamage, themeForLeader, type AmbientMood } from './ambience';
import { initAmbientBackground, setAmbientMood } from './bg3d';
import {
  adjustBgmVolume,
  getBgmVolume,
  isBgmMuted,
  setBgmMood,
  setBgmVolume,
  startBattleBgm,
  stopBattleBgm,
  toggleBgmMute,
} from './bgm';
import { mountExcardAuras } from './excard-aura';
import { holdFalsionFire, igniteFalsion, mountFalsionFires } from './falsion-fire';
import { warmCamera } from './impact';
import { SLAM_CONTACT_MS } from './tentacle-slam';
import { stopWarmTable, warmTable } from './warm-table';
import { menuLeader, menuMood, renderMenuHall, showMenuLeader, toggleMenuExcard } from './menu';
import { excardTheme } from './excard-paint';
import { cancelExcardScene, excardSceneRemaining, playExcardScene, skipExcardScene } from './excard-scene';
import { type Chronicle, newChronicle, observe, renderChronicle } from './chronicle';
import { renderBattleLog } from './battle-log';
import { cancelFinisher, playFinisher, skipFinisher } from './finisher';
import { factorTags } from './factors';
import { factorGlyph, factorIcon, IconName, slotCrest, statusDot, stripLogEmojis, uiIcon } from './icons';
import {
  animateCardDiscard,
  animateCardDraw,
  animateSpellCast,
  animateDeckExile,
  animateSoulGain,
  animateTentacleSlam,
  animateUnitAttackLunge,
  animateStatChange,
  animateUnitAwaken,
  animateUnitDestroy,
  animateUnitSummon,
  animateVengeanceCinematic,
  atBeat,
  attackWeight,
  cancelPhaseSequence,
  clearCombatTargetingArrows,
  clearCutInQueue,
  countTo,
  effectsRemaining,
  enqueueCutIn,
  hideAirborneCards,
  holdEffects,
  holdStat,
  isFastMode,
  isPhaseSequenceActive,
  isSoundEnabled,
  lungeContactMs,
  paceMs,
  PhaseStep,
  playOnlineMatchIntro,
  playPhaseSequence,
  playSfx,
  pulseZone,
  setFastMode,
  shakeArena,
  skipBeats,
  skipCurrentCutIn,
  skipPhaseStep,
  spawnAttackBeam,
  spawnBurstAt,
  spawnExcardRevert,
  spawnFloatingTextAt,
  spawnRevealSpotlight,
  syncCombatTargetingArrows,
  toggleFastMode,
  toggleSound,
  summonLandMs,
  type SummonGrade,
  phaseBannerHtml,
} from './vfx';
import { applyAction, GameAction, HIDDEN_DEF_ID } from '../shared/actions';
import { FACTOR_META, getCardDef, ILLUSIA_DECK, KROV_DECK } from '../shared/cards';
import {
  canActivateExcard,
  backAttackBonus,
  backRowCanAttack,
  canAttackWith,
  canDiscardForSoulNow,
  canMulligan,
  canPlayCardNow,
  canSoulbreakNow,
  canUseLeaderSkill,
  leaderSkillBlock,
  canUseUnitSkill,
  canUseVeraDevour,
  createGame,
  getCurrentHp,
  getEffectiveBp,
  getEffectiveCost,
  getEffectiveMaxHp,
  getEffectivePower,
  getPendingAttackStats,
  getLeapGuardTargets,
  getValidAttackTargets,
  getValidInterceptors,
  getValidSyncSlot,
  isDreamToken,
  isFalsion,
  previewSoulGain,
  isUnitCard,
  opponentOf,
  shuffle,
} from '../shared/engine';
import { setSoundscapeMood } from './soundscape';
import { DeckKey, isDeckKey, LobbyPlayer, ServerMsg, STARTER_DECKS } from '../shared/protocol';
import { GameConnection, loadSession, NetStatus, saveSession } from './net';
import {
  createDeckBuilderState,
  switchDeck,
  DeckBuilderState,
  DeckSortKey,
  handleDeckBuilderAction,
  renderDeckBuilder,
  updateDeckBuilderHoverPreview,
} from './deckbuilder';
import { initLongPress, isTouchUi } from './touch';
import { findStatChanges, getBaseStats, hpTone, powerTone, StatChange, StatTone } from './stat-changes';
import { getAllDecks, getDeckById, savedDeckToRecipe, validateDeck } from './decks';
import { formatCardTextWithKeywords, hideKeywordTooltip, initKeywordTooltips } from './keywords';
import { BotDifficulty, chooseBotAction } from '../shared/bot';
import { acceptTutorialAction, createTutorialGame, TUTORIAL_CHAPTERS, TUTORIAL_STEPS } from '../shared/tutorial';
import {
  ALL_SLOTS,
  BACK_SLOTS,
  CardDef,
  CardInstance,
  FRONT_SLOTS,
  FrontSlotKey,
  GameState,
  PlayerId,
  PlayerState,
  SlotKey,
} from '../shared/types';

// Initialize 3D ambient background
const bgCanvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
initAmbientBackground(bgCanvas);

// Lives outside #app so its pulse is not restarted by every render
const dangerVignette = document.createElement('div');
dangerVignette.className = 'danger-vignette';
dangerVignette.setAttribute('aria-hidden', 'true');
document.body.appendChild(dangerVignette);

// App UI state
type Screen = 'menu' | 'lobby' | 'deckbuilder' | 'practice-setup' | 'bot-setup' | 'game';
type GameMode = 'practice' | 'online' | 'bot' | 'tutorial';

let screen: Screen = 'menu';
let mode: GameMode = 'practice';
let deckBuilder: DeckBuilderState = createDeckBuilderState();
let practiceDeck0Id = localStorage.getItem('excard-practice-d0') || 'builtin-illusia';
let practiceDeck1Id = localStorage.getItem('excard-practice-d1') || 'builtin-krov';
let pickingPracticeSide: PlayerId | null = null;
let botDeck0Id = localStorage.getItem('excard-bot-d0') || 'builtin-illusia';
let botDeck1Id = localStorage.getItem('excard-bot-d1') || 'builtin-krov';
let botDifficulty: BotDifficulty = localStorage.getItem('excard-bot-diff') === 'hard' ? 'hard' : 'normal';
let pickingBotSide: PlayerId | null = null;
let botTimer: number | null = null;
let tutorialCompleted = false;
/** Where the player is in TUTORIAL_STEPS. */
let tutorialIndex = 0;
let state: GameState = createGame(ILLUSIA_DECK, KROV_DECK, undefined, { mulligan: true });
let undoStack: GameState[] = [];
let viewingSide: PlayerId = 0;
let mySeat: PlayerId = 0;
let mulliganSelected = new Set<string>();
let settingsOpen = false;
let inspectingZone: { player: PlayerId; zone: 'graveyard' | 'exile' | 'deck' } | null = null;
let deckFilter: 'all' | 'trigger' | 'unit' | 'spell' = 'all';

// Online lobby & connection state
let conn: GameConnection | null = null;
let netStatus: NetStatus = 'closed';
let playerName = localStorage.getItem('excard-player-name') || 'ผู้เล่น';
const savedDeckKey = localStorage.getItem('excard-deck');
let selectedDeck: DeckKey = isDeckKey(savedDeckKey) ? savedDeckKey : 'illusia';
let joinCode = '';
let roomCode: string | null = null;
let lobbyPlayers: LobbyPlayer[] = [];
let lobbyError: string | null = null;
let opponentConnected = true;
let onlineToast: { iconHtml: string; text: string } | null = null;
let onlineToastTimer: number | null = null;

function showOnlineNotice(msg: string, iconHtml = ''): void {
  onlineToast = { iconHtml, text: msg };
  if (onlineToastTimer !== null) clearTimeout(onlineToastTimer);
  onlineToastTimer = window.setTimeout(() => {
    onlineToast = null;
    render();
  }, 3200);
  render();
}

function ensureConnection(): GameConnection {
  if (!conn) {
    conn = new GameConnection(handleServerMessage, (st) => {
      netStatus = st;
      if (st === 'error') {
        conn = null;
        lobbyError =
          'เชื่อมต่อเซิร์ฟเวอร์ออนไลน์ไม่ได้ — กรุณาปิดหน้าต่างดำ (START_GAME) อันเก่า แล้วดับเบิลคลิก START_GAME.bat ใหม่อีกครั้งครับ';
      }
      render();
    });
    conn.connect();
  }
  return conn;
}

function handleServerMessage(msg: ServerMsg): void {
  switch (msg.t) {
    case 'room':
      roomCode = msg.code;
      lobbyPlayers = msg.players;
      lobbyError = null;
      saveSession({ code: msg.code, token: msg.token });
      if (msg.seat !== null) {
        mySeat = msg.seat;
        viewingSide = msg.seat;
      }
      if (!msg.started) {
        screen = 'lobby';
      }
      render();
      break;

    case 'state': {
      const wasInGame = screen === 'game' && mode === 'online';
      const prev = wasInGame ? state : null;
      mode = 'online';
      screen = 'game';
      mySeat = msg.seat;
      viewingSide = msg.seat;
      setFastMode(false); // Play-only: fixed normal animation speed
      state = msg.state;
      // Clear local selections if no longer valid
      if (state.phase !== 'Mulligan') mulliganSelected.clear();
      if (state.phase !== 'Battle' || state.activePlayer !== mySeat) {
        selectedAttacker = null;
        selectedAttackForceSync = null;
      }
      contextMenu = null;
      if (prev) {
        renderWithVfx(prev);
      } else {
        resetChronicle();
        clearCutInQueue();
        render();
        // Play cinematic VS Clash + 3D P1/P2 Coin Toss when a new online match begins!
        if (!wasInGame && state.turn === 1 && state.phase === 'Mulligan') {
          const pFirst = state.players[0];
          const pSecond = state.players[1];
          // Determine consistent P1 vs P2 identity across both clients
          let p1IsSeat0 = true;
          if (lobbyPlayers.length >= 2 && lobbyPlayers[0].name !== lobbyPlayers[1].name) {
            p1IsSeat0 = lobbyPlayers[0].name === pFirst.name;
          } else if (roomCode) {
            const hash = roomCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
            p1IsSeat0 = hash % 2 === 0;
          }
          const p1State = p1IsSeat0 ? pFirst : pSecond;
          const p2State = p1IsSeat0 ? pSecond : pFirst;
          const l1 = getCardDef(p1State.leader.defId);
          const l2 = getCardDef(p2State.leader.defId);
          playOnlineMatchIntro({
            p1: {
              label: 'P1',
              playerName: p1State.name,
              leaderName: l1.name,
              art: l1.art,
              accentColor: l1.accentColor,
              factorsHtml: factorTags(l1, 'sm'),
            },
            p2: {
              label: 'P2',
              playerName: p2State.name,
              leaderName: l2.name,
              art: l2.art,
              accentColor: l2.accentColor,
              factorsHtml: factorTags(l2, 'sm'),
            },
            winnerSide: p1IsSeat0 ? 'P1' : 'P2',
            winnerPlayerName: pFirst.name,
            iGoFirst: msg.seat === 0,
          });
        }
      }
      break;
    }

    case 'opponent':
      opponentConnected = msg.connected;
      showOnlineNotice(
        msg.connected ? 'คู่แข่งกลับเข้ามาแล้ว' : 'คู่แข่งหลุดการเชื่อมต่อ กำลังรอ...',
        statusDot(msg.connected ? 'online' : 'offline')
      );
      break;

    case 'error':
      if (msg.fatal) {
        saveSession(null);
        roomCode = null;
        lobbyPlayers = [];
        conn?.close();
        conn = null;
        if (screen === 'game' && mode === 'online') {
          screen = 'lobby';
          lobbyError = msg.msg;
          render();
        } else {
          lobbyError = msg.msg;
          render();
        }
      } else if (screen === 'lobby') {
        lobbyError = msg.msg;
        render();
      } else {
        showOnlineNotice(msg.msg, uiIcon('warning', 15));
      }
      break;
  }
}

function stopBotLoop(): void {
  if (botTimer !== null) {
    clearTimeout(botTimer);
    botTimer = null;
  }
}

function isPhaseTransitionLocked(): boolean {
  return isPhaseSequenceActive() && state.pendingChoice === null;
}

/** Waits until the effects on screen are over, then plays. Checks often so skipping with Space is felt at once. */
function runAfterEffects(run: () => void): void {
  const left = Math.max(effectsRemaining(), excardSceneRemaining());
  if (left <= 0) {
    run();
    return;
  }
  botTimer = window.setTimeout(() => runAfterEffects(run), Math.min(left + 20, 200));
}

function scheduleBotTurnIfNeeded(): void {
  stopBotLoop();
  if (screen !== 'game' || isPhaseTransitionLocked()) return;
  if (mode !== 'bot' && mode !== 'tutorial') return;
  if (state.winner !== null) return;
  if (isPhaseTransitionLocked()) return;

  if (mode === 'tutorial' && !tutorialCompleted) {
    scheduleTrainerStep();
    return;
  }

  const diff: BotDifficulty = mode === 'tutorial' ? 'normal' : botDifficulty;
  const nextAct = chooseBotAction(state, 1, diff);
  if (!nextAct) return;

  // Give the player a comfortable beat to read every bot action & animation
  const play = () => {
    botTimer = null;
    if (screen !== 'game' || (mode !== 'bot' && mode !== 'tutorial') || state.winner !== null) return;
    if (isPhaseTransitionLocked()) return;
    const action = chooseBotAction(state, 1, diff);
    if (!action) return;
    const prev = structuredClone(state);
    const res = applyAction(state, action, 1, { trusted: true });
    if (!res.ok) return;
    syncAutoView();
    renderWithVfx(prev);
    scheduleBotTurnIfNeeded();
  };
  botTimer = window.setTimeout(() => runAfterEffects(play), isFastMode() ? 320 : 720);
}

/** The trainer plays its scripted moves on its own, slowly enough to read along. */
function scheduleTrainerStep(): void {
  const step = TUTORIAL_STEPS[tutorialIndex];
  if (step?.by !== 'foe' || !step.action) return;
  const play = () => {
    botTimer = null;
    if (screen !== 'game' || mode !== 'tutorial' || tutorialCompleted || isPhaseTransitionLocked()) return;
    const prev = structuredClone(state);
    if (!applyAction(state, step.action!(state), 1, { trusted: true }).ok) return;
    tutorialIndex += 1;
    syncAutoView();
    renderWithVfx(prev);
    scheduleBotTurnIfNeeded();
  };
  botTimer = window.setTimeout(() => runAfterEffects(play), isFastMode() ? 700 : 1300);
}

/** Shown when the player clicks something the current step did not ask for. */
function tutorialHint(): void {
  const step = TUTORIAL_STEPS[tutorialIndex];
  showOnlineNotice(
    step?.by === 'player'
      ? `ยังไม่ใช่จุดนี้ · ${step.title}`
      : step?.by === 'read'
        ? 'อ่านกล่องคำแนะนำ แล้วกด "ต่อไป"'
        : 'รอคู่ฝึกสักครู่',
    uiIcon('spark', 15)
  );
}

function enterPracticeMode(): void {
  stopBotLoop();
  leaveOnlineRoom(false);
  const d0 = getDeckById(practiceDeck0Id);
  const d1 = getDeckById(practiceDeck1Id);
  mode = 'practice';
  screen = 'game';
  state = createGame(savedDeckToRecipe(d0), savedDeckToRecipe(d1), undefined, { mulligan: true });
  resetChronicle();
  undoStack = [];
  viewingSide = 0;
  selectedAttacker = null;
  selectedAttackForceSync = null;
  mulliganSelected.clear();
  hoveredCard = null;
  contextMenu = null;
  clearCutInQueue();
  cancelPhaseSequence();
  render();
}

function enterBotMode(): void {
  stopBotLoop();
  leaveOnlineRoom(false);
  const d0 = getDeckById(botDeck0Id);
  const d1 = getDeckById(botDeck1Id);
  const r0 = savedDeckToRecipe(d0);
  const r1 = savedDeckToRecipe(d1);
  r0.name = `${playerName || 'ผู้เล่น'} (${d0.name.split(' ')[0]})`;
  r1.name = `บอท${botDifficulty === 'hard' ? ' (ยาก)' : ' (ธรรมดา)'} · ${d1.name.split(' ')[0]}`;
  mode = 'bot';
  screen = 'game';
  state = createGame(r0, r1, undefined, { mulligan: true });
  resetChronicle();
  undoStack = [];
  viewingSide = 0;
  selectedAttacker = null;
  selectedAttackForceSync = null;
  mulliganSelected.clear();
  hoveredCard = null;
  contextMenu = null;
  clearCutInQueue();
  cancelPhaseSequence();
  render();
  scheduleBotTurnIfNeeded();
}

function enterTutorialMode(): void {
  stopBotLoop();
  leaveOnlineRoom(false);
  mode = 'tutorial';
  screen = 'game';
  tutorialCompleted = false;
  tutorialIndex = 0;
  state = createTutorialGame();
  resetChronicle();
  undoStack = [];
  viewingSide = 0;
  selectedAttacker = null;
  selectedAttackForceSync = null;
  mulliganSelected.clear();
  hoveredCard = null;
  contextMenu = null;
  clearCutInQueue();
  cancelPhaseSequence();
  render();
  scheduleBotTurnIfNeeded();
}

function leaveOnlineRoom(sendLeave = true): void {
  if (sendLeave && conn && roomCode) {
    conn.send({ t: 'leave' });
  }
  saveSession(null);
  conn?.close();
  conn = null;
  roomCode = null;
  lobbyPlayers = [];
  lobbyError = null;
  opponentConnected = true;
  mulliganSelected.clear();
  selectedAttacker = null;
  selectedAttackForceSync = null;
  contextMenu = null;
  clearCutInQueue();
}

function dispatchAction(action: GameAction, actor: PlayerId): void {
  if (isPhaseTransitionLocked()) return;
  // The bot answers its own choices
  if (mode === 'bot' && actor !== viewingSide) return;
  if (mode === 'online') {
    if (!conn) return;
    conn.send({ t: 'action', action });
    return;
  }
  const inLesson = mode === 'tutorial' && !tutorialCompleted;
  if (inLesson) {
    const accepted = acceptTutorialAction(state, tutorialIndex, action);
    if (!accepted) {
      tutorialHint();
      render();
      return;
    }
    action = accepted;
  }
  const prev = structuredClone(state);
  saveUndoSnapshot();
  const res = applyAction(state, action, actor, { trusted: true });
  if (!res.ok) {
    undoStack.pop();
    return;
  }
  if (inLesson) tutorialIndex += 1;
  if (action.type === 'mulligan') mulliganSelected.clear();
  syncAutoView();
  renderWithVfx(prev);
  scheduleBotTurnIfNeeded();
}

function saveUndoSnapshot(): void {
  if (mode === 'online') return;
  const snapshot = structuredClone(state);
  chronicleAt.set(snapshot, structuredClone(chronicle));
  undoStack.push(snapshot);
  if (undoStack.length > 40) undoStack.shift();
}

function performUndo(): void {
  if (mode === 'online') return;
  const prev = undoStack.pop();
  if (!prev) return;
  state = prev;
  chronicle = chronicleAt.get(prev) ?? newChronicle();
  chronicleShown = false;
  selectedAttacker = null;
  selectedAttackForceSync = null;
  mulliganSelected.clear();
  contextMenu = null;
  syncAutoView();
}

/** The attack animation of the current combat already played (a damage check can pause a combat for a choice). */
let blowShown = false;

let newlyDrawnUids = new Set<string>();
/** Units of this cost and up get the big entrance. */
const ACE_COST = 4;

let newlySummonedSlots = new Set<string>();

/** What happened in this match so far, told on the result window. */
let chronicle: Chronicle = newChronicle();
const chronicleAt = new WeakMap<GameState, Chronicle>();
/** The result window plays its entrance once, not on every redraw. */
let chronicleShown = false;

function resetChronicle(): void {
  chronicle = newChronicle();
  chronicleShown = false;
}

/** Holds back the result window while the finishing blow plays. */
let finisherPlaying = false;

function stopFinisher(): void {
  cancelFinisher();
  finisherPlaying = false;
}

/** Veramata strikes with a limb out of the table instead of rushing in. */
function strikesWithTentacle(s: GameState): boolean {
  if (!s.combat || s.combat.attackerSlot !== 'leader') return false;
  const { leader } = s.players[s.combat.attackerOwner];
  return leader.excarded && leader.defId === 'leader-vera';
}

/** When the blow declared in `s` lands, in unscaled milliseconds. */
const blowLandsMs = (s: GameState, weight: number): number => (strikesWithTentacle(s) ? SLAM_CONTACT_MS : lungeContactMs(weight));

function startFinisher(prev: GameState, next: GameState, winner: PlayerId): void {
  const winnerP = next.players[winner];
  const lDef = getCardDef(winnerP.leader.defId);
  // The unit that landed the last hit gets the spotlight; otherwise the winning Leader does
  const c = prev.combat;
  const striker =
    c && c.attackerOwner === winner && c.attackerSlot !== 'leader'
      ? prev.players[winner].board[c.attackerSlot]
      : null;
  const sDef = striker ? getCardDef(striker.defId) : null;
  const lost = mode !== 'practice' && winner !== viewingSide;
  playFinisher({
    title: lost ? 'DEFEAT' : mode === 'practice' ? 'FINISH' : 'VICTORY',
    name: sDef?.name ?? (winnerP.leader.excarded ? lDef.exName ?? lDef.name : lDef.name),
    art: sDef?.art ?? (winnerP.leader.excarded ? lDef.exArt ?? lDef.art : lDef.art),
    color: themeForLeader(winnerP.leader.defId).glow,
    tone: lost ? 'lose' : 'win',
    leadInMs: c ? paceMs(blowLandsMs(prev, 1)) + 800 : 200,
    onDone: () => {
      finisherPlaying = false;
      clearCutInQueue();
      render();
    },
  });
}

/** The card came from the hand, not from a spell, the graveyard or thin air. */
function wasPlayed(before: PlayerState, card: CardInstance): boolean {
  return getCardDef(card.defId).kind !== 'token' && !before.graveyard.some((g) => g.uid === card.uid);
}

/** Big units are shown in the middle of the table before they land. */
function summonGrade(card: CardInstance): SummonGrade {
  const def = getCardDef(card.defId);
  if (def.kind === 'token') return 'token';
  return def.kind === 'unit' && def.cost >= ACE_COST ? 'ace' : 'unit';
}

function renderWithVfx(prev: GameState): void {
  observe(chronicle, prev, state);
  const justWon = prev.winner === null && state.winner !== null;
  if (justWon) {
    finisherPlaying = true;
    cancelExcardScene();
  }
  newlyDrawnUids.clear();
  newlySummonedSlots.clear();

  // Capture exact pre-render screen rects for hand cards and board slots
  const handRects = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('[data-hand-uid]').forEach((el) => {
    const uid = el.dataset.handUid;
    if (uid) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) handRects.set(uid, r);
    }
  });

  const slotRects = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('[data-slot-id]').forEach((el) => {
    const sid = el.dataset.slotId;
    if (sid) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) slotRects.set(sid, r);
    }
  });

  const drawnCards: { pid: PlayerId; card: CardInstance }[] = [];
  // Cards that are about to leave the board stay visible until the blow or spell that removes them lands
  const leaving = new Map<string, HTMLElement>();

  for (const pid of [0, 1] as PlayerId[]) {
    if (!isFalsion(prev.players[pid]) && isFalsion(state.players[pid])) holdFalsionFire(pid);
    const prevHandUids = new Set(prev.players[pid].hand.map((c) => c.uid));
    for (const c of state.players[pid].hand) {
      if (!prevHandUids.has(c.uid)) {
        newlyDrawnUids.add(c.uid);
        drawnCards.push({ pid, card: c });
      }
    }
    for (const s of ALL_SLOTS) {
      if (!prev.players[pid].board[s] && state.players[pid].board[s]) {
        newlySummonedSlots.add(`${pid}:${s}`);
      }
      if (prev.players[pid].board[s] && !state.players[pid].board[s]) {
        const card = document.querySelector<HTMLElement>(`[data-slot-id="${pid}:${s}"] .card-mini`);
        if (card) leaving.set(`${pid}:${s}`, card.cloneNode(true) as HTMLElement);
      }
    }
  }

  render();

  // A copy, because the steps below run over the next seconds while the game may move on
  const next = structuredClone(state);

  // Order of events, in unscaled milliseconds: the blow or spell first, then what it did, then the damage checks
  const fought = prev.combat;
  if (!fought) blowShown = false;
  const struck =
    fought !== null &&
    !blowShown &&
    (next.combat === null ||
      (prev.pendingChoice === null &&
        next.players[fought.targetOwner].damage.length > prev.players[fought.targetOwner].damage.length));
  blowShown = next.combat !== null && (blowShown || struck);
  const blow = struck ? getPendingAttackStats(prev) : null;
  const blowWeight = blow ? (justWon ? 1 : attackWeight(blow.power, blow.bp)) : 0;
  const didCast = ([0, 1] as PlayerId[]).some(
    (pid) => next.players[pid].spellsCastThisTurn > prev.players[pid].spellsCastThisTurn
  );
  // A played card lands first; what it does on entering follows
  const landings =
    struck || didCast
      ? []
      : ([0, 1] as PlayerId[]).flatMap((pid) =>
          ALL_SLOTS.flatMap((s) => {
            const card = next.players[pid].board[s];
            const arrived = card && card.uid !== prev.players[pid].board[s]?.uid;
            return arrived && wasPlayed(prev.players[pid], card) ? [summonLandMs(summonGrade(card))] : [];
          })
        );
  const resultAt = struck
    ? blowLandsMs(prev, blowWeight)
    : didCast
      ? 950
      : landings.length > 0
        ? Math.max(...landings) + 160
        : 0;
  const newDamage = ([0, 1] as PlayerId[]).map((pid) =>
    next.players[pid].damage.filter((c) => !prev.players[pid].damage.some((d) => d.uid === c.uid))
  );
  const checks = newDamage[0].length + newDamage[1].length;
  // The blast on a Leader has the table to itself before the first check
  const checkAt = resultAt + (struck ? (checks > 0 ? 800 : 480) : 250);
  const checkMs = checks > 1 ? 1300 : 1700;
  const checkedAt = checks > 0 ? checkAt + checks * checkMs : resultAt;
  const turnChanged = next.turn > prev.turn;

  if (resultAt > 0) {
    for (const [key, card] of leaving) {
      card.removeAttribute('data-hover-board');
      card.querySelectorAll('button, [class*="badge"]').forEach((el) => el.remove());
      card.classList.add('fx-leaving');
      document.querySelector(`[data-slot-id="${key}"]`)?.appendChild(card);
    }
  }
  const statChanges = findStatChanges(prev, next);
  const statFx = (c: StatChange) => ({ ...c, slotSelector: `[data-slot-id="${c.pid}:${c.slot}"]` });
  // Temporary effects wearing off at the end of a turn are not worth a scene
  const shownStats = turnChanged ? statChanges.filter((c) => c.to > c.from) : statChanges;
  shownStats.forEach((c) => holdStat(statFx(c)));
  const playStats = (list: StatChange[]) => {
    if (list.length === 0) return;
    // Every card at about the same time; on one card power comes before health
    const order = [...new Set(list.map((c) => `${c.pid}:${c.slot}`))];
    const power = list.some((c) => c.stat === 'power' && c.to > c.from);
    const health = list.some((c) => c.stat === 'hp' && c.to > c.from);
    if (power) playSfx('power_up');
    if (health) playSfx('hp_up', { delayMs: power ? paceMs(420) : 0 });
    // After a blow, the blow is the sound: health lost to it, or an attack bonus running out
    if (list.some((c) => c.to < c.from) && !struck) playSfx('stat_down');
    for (const c of list) {
      const twin = c.stat === 'hp' && list.some((o) => o !== c && o.pid === c.pid && o.slot === c.slot);
      atBeat(order.indexOf(`${c.pid}:${c.slot}`) * 90 + (twin ? 420 : 0), () => animateStatChange(statFx(c)));
    }
    holdEffects(order.length * 90 + 1000);
  };
  for (const pid of [0, 1] as PlayerId[]) {
    if (next.players[pid].soulPool > prev.players[pid].soulPool) {
      const val = document.querySelector<HTMLElement>(`[data-soul-zone="${pid}"] .soul-val`);
      if (val) val.textContent = String(prev.players[pid].soulPool);
    }
  }
  if (next.pendingChoice && resultAt > 0 && !justWon) {
    document.body.classList.add('fx-hold');
    atBeat(checks > 0 ? checkAt + 350 : resultAt, () => document.body.classList.remove('fx-hold'));
  }

  requestAnimationFrame(() => {
    const dropLeaving = (key: string) => document.querySelector(`[data-slot-id="${key}"] .fx-leaving`)?.remove();
    let nextDestroyAt = resultAt;
    let nextSummonAt = resultAt;
    let lastLandAt = 0;

    // Detect  Phenomenon BEFORE board-destroy loop so we can hold the victim for the sword impale!
    let vengeanceVictimKey: string | null = null;
    for (const pid of [0, 1] as PlayerId[]) {
      const pPrev = prev.players[pid];
      const pNext = next.players[pid];
      if (pNext.damage.length > pPrev.damage.length) {
        const addedCards = pNext.damage.slice(pPrev.damage.length);
        const vengCard = addedCards.find((c) => getCardDef(c.defId).triggerType === 'Vengeance');
        if (vengCard) {
          const vDef = getCardDef(vengCard.defId);
          let victimData: {
            slotRect: DOMRect;
            graveSelector: string;
            accentColor: string;
            icon: string;
            name: string;
            art?: string;
          } | null = null;

          if (prev.combat) {
            const atkOwner = prev.combat.attackerOwner;
            const victimSlot =
              prev.combat.attackerSlot === 'leader' ? prev.combat.syncSlot : prev.combat.attackerSlot;
            if (victimSlot) {
              const oldVictim = prev.players[atkOwner].board[victimSlot];
              const newVictim = next.players[atkOwner].board[victimSlot];
              if (oldVictim && !newVictim) {
                const key = `${atkOwner}:${victimSlot}`;
                const rect =
                  slotRects.get(key) ??
                  document.querySelector<HTMLElement>(`[data-slot-id="${key}"]`)?.getBoundingClientRect();
                if (rect) {
                  const vicDef = getCardDef(oldVictim.defId);
                  vengeanceVictimKey = key;
                  victimData = {
                    slotRect: rect,
                    graveSelector: `[data-grave-zone="${atkOwner}"]`,
                    accentColor: vicDef.accentColor,
                    icon: factorIcon(vicDef.factor, 28),
                    name: vicDef.name,
                    art: vicDef.art,
                  };
                }
              }
            }
          }

          const at = checkAt + newDamage[pid].indexOf(vengCard) * checkMs;
          const key = vengeanceVictimKey;
          atBeat(at, () => {
            if (key) dropLeaving(key);
            animateVengeanceCinematic({
              triggerName: vDef.name,
              victim: victimData,
            });
          });
          holdEffects(at + 2300);
        }
      }
    }

    for (const pid of [0, 1] as PlayerId[]) {
      const pPrev = prev.players[pid];
      const pNext = next.players[pid];
      const graveSel = `[data-grave-zone="${pid}"]`;
      const soulSel = `[data-soul-zone="${pid}"]`;

      // 1. Excard flip (full-screen scene per Leader) & Revert (~1.85s power-down)
      if (!pPrev.leader.excarded && pNext.leader.excarded) {
        const lDef = getCardDef(pNext.leader.defId);
        playExcardScene({
          leaderId: lDef.id,
          slotSelector: `[data-slot-id="${pid}:leader"]`,
          exName: lDef.exName ?? lDef.name,
          art: lDef.art,
          exArt: lDef.exArt,
        });
      } else if (pPrev.leader.excarded && !pNext.leader.excarded) {
        const lDef = getCardDef(pNext.leader.defId);
        const revColor = excardTheme(lDef.id).main;
        playSfx('stat_down');
        spawnExcardRevert(`[data-slot-id="${pid}:leader"]`, lDef.name, revColor);
      }

      // 2. Board summon, overcall & destroy (flashy slam + magic circle / crimson cross-slash + shatter)
      for (const s of ALL_SLOTS) {
        const oldC = pPrev.board[s];
        const newC = pNext.board[s];
        const sel = `[data-slot-id="${pid}:${s}"]`;
        if ((!oldC && newC) || (oldC && newC && oldC.uid !== newC.uid)) {
          const def = getCardDef(newC.defId);
          const fromRect =
            handRects.get(newC.uid) ??
            (def.kind === 'token' ? slotRects.get(`${pid}:leader`) ?? null : null);
          if (oldC) {
            pulseZone(graveSel, '#a855f7');
          }
          const card = document.querySelector<HTMLElement>(`${sel} .card-mini`);
          if (card) card.style.opacity = '0';
          const fromHand = !didCast && !struck && wasPlayed(pPrev, newC);
          const grade = summonGrade(newC);
          const startAt = fromHand ? 0 : nextSummonAt;
          const landAt = startAt + summonLandMs(grade);
          atBeat(landAt, () => playSfx('place'));
          atBeat(startAt, () => {
            animateUnitSummon({
              fromRect,
              slotSelector: sel,
              accentColor: def.accentColor,
              name: def.name,
              grade,
              cardHtml: grade === 'ace' ? renderVisualCard(def) : undefined,
            });
          });
          holdEffects(landAt + 500);
          lastLandAt = Math.max(lastLandAt, landAt);
          if (!fromHand) nextSummonAt += 260;
        } else if (oldC && !newC) {
          // If destroyed by  Phenomenon, the slow sword-impale cinematic handles its shatter!
          if (`${pid}:${s}` === vengeanceVictimKey) continue;
          const def = getCardDef(oldC.defId);
          const rect =
            slotRects.get(`${pid}:${s}`) ??
            document.querySelector<HTMLElement>(sel)?.getBoundingClientRect();
          atBeat(nextDestroyAt, () => {
            dropLeaving(`${pid}:${s}`);
            playSfx('crack');
            if (rect) {
              animateUnitDestroy({
                slotRect: rect,
                graveSelector: graveSel,
                accentColor: def.accentColor,
                icon: factorIcon(def.factor, 28),
                name: def.name,
                art: def.art,
              });
            } else {
              spawnBurstAt(sel, '#ef4444', 18, 1.8);
              spawnFloatingTextAt(sel, `${def.name} ถูกทำลาย!`, '#f87171', uiIcon('bolt', 16));
              shakeArena();
            }
          });
          holdEffects(nextDestroyAt + 750);
          nextDestroyAt += 240;
        }
      }

      // 3. Spell cast (arcane flight to center + rotating magic circle + starlight burst!)
      const castSpell = pNext.spellsCastThisTurn > pPrev.spellsCastThisTurn;
      if (castSpell) {
        const prevGraveSet = new Set(pPrev.graveyard.map((c) => c.uid));
        const prevExileSet = new Set(pPrev.exile.map((c) => c.uid));
        const castCard =
          pNext.graveyard.find((c) => {
            if (prevGraveSet.has(c.uid)) return false;
            const k = getCardDef(c.defId).kind;
            return k === 'spell' || k === 'quick';
          }) ??
          pNext.exile.find((c) => {
            if (prevExileSet.has(c.uid)) return false;
            const k = getCardDef(c.defId).kind;
            return k === 'spell' || k === 'quick';
          });

        // The card reaches the middle of the table at 280; 'spell' builds up to that moment by itself
        if (castCard && getCardDef(castCard.defId).kind === 'quick') playSfx('quick', { delayMs: paceMs(280) });
        else playSfx('spell', { delayMs: paceMs(280) - 390 });
        holdEffects(1250);
        if (castCard) {
          const def = getCardDef(castCard.defId);
          animateSpellCast({
            fromRect: handRects.get(castCard.uid) ?? slotRects.get(`${pid}:leader`) ?? null,
            graveSelector: graveSel,
            accentColor: def.accentColor,
            icon: factorIcon(def.factor, 32),
            name: def.name,
            isQuick: def.kind === 'quick',
            art: def.art,
          });
        } else {
          spawnBurstAt(`[data-slot-id="${pid}:leader"]`, '#38bdf8', 16, 1.7);
          spawnFloatingTextAt(`[data-slot-id="${pid}:leader"]`, 'ร่ายเวท!', '#7dd3fc', uiIcon('spark', 16));
        }
      }

      // 4. Discard card animation (hand -> graveyard) & Soul gain
      const soulDiff = pNext.soulPool - pPrev.soulPool;
      const prevGraveUids = new Set(pPrev.graveyard.map((c) => c.uid));
      const newGraveUids = new Set(
        pNext.graveyard.filter((c) => !prevGraveUids.has(c.uid)).map((c) => c.uid)
      );
      const discardedCards = pPrev.hand.filter((c) => {
        if (!newGraveUids.has(c.uid)) return false;
        const def = getCardDef(c.defId);
        if (castSpell && (def.kind === 'spell' || def.kind === 'quick')) return false;
        return true;
      });

      let playedDiscardAnim = false;
      for (const dc of discardedCards) {
        const def = getCardDef(dc.defId);
        const fromRect = handRects.get(dc.uid);
        if (fromRect) {
          playedDiscardAnim = true;
          playSfx('discard');
          animateCardDiscard({
            fromRect,
            graveSelector: graveSel,
            accentColor: def.accentColor,
            icon: factorIcon(def.factor, 30),
            name: def.name,
          });
        }
      }

      if (soulDiff > 0) {
        const open = new Set(pPrev.damage.filter((c) => !c.faceDown).map((c) => c.uid));
        const broken = pNext.damage.filter((c) => c.faceDown && open.has(c.uid));
        const middle = (r: DOMRect | undefined) => (r && r.width > 0 ? [{ x: r.left + r.width / 2, y: r.top + r.height / 2 }] : []);
        const spot = (sel: string) => middle(document.querySelector(sel)?.getBoundingClientRect());
        // From the cards that gave it: discarded ones, turned damage cards, else the hidden hand or the Leader
        let from = [
          ...discardedCards.flatMap((c) => middle(handRects.get(c.uid))),
          ...broken.flatMap((c) => spot(`[data-dmg-zone="${pid}"] [data-uid="${c.uid}"]`)),
        ];
        const gaveHidden = pNext.hand.length < pPrev.hand.length && newGraveUids.size > 0 && !castSpell;
        if (from.length === 0 && gaveHidden && pid !== viewingSide) from = spot('.opp-hand-bar');
        if (from.length === 0) from = spot(`[data-slot-id="${pid}:leader"]`);
        // A discarded card lifts off first
        atBeat(playedDiscardAnim ? 110 : resultAt, () => {
          if (broken.length > 0) playSfx('soulbreak');
          animateSoulGain({ from, soulSelector: soulSel, before: pPrev.soulPool, after: pNext.soulPool });
        });
      }

      // Entropy: cards eaten from the deck, and sealed damage cards
      const exiled = pNext.exile.length - pPrev.exile.length;
      // Nothing else on the table held them before, so they came off the deck
      const seenBefore = new Set([...pPrev.exile, ...pPrev.graveyard, ...pPrev.hand, ...pPrev.damage, ...Object.values(pPrev.board)].map((c) => c?.uid));
      const fromDeck = Math.min(pNext.exile.filter((c) => !seenBefore.has(c.uid)).length, pPrev.deck.length - pNext.deck.length);
      if (exiled > 0 && (!castSpell || fromDeck > 0)) {
        atBeat(resultAt, () => {
          if (fromDeck > 0) animateDeckExile(`[data-deck-zone="${pid}"]`, fromDeck);
          playSfx('discard');
          pulseZone(`[data-exile-zone="${pid}"]`, '#f5b301');
          spawnFloatingTextAt(`[data-exile-zone="${pid}"]`, `Exile +${exiled}`, '#ffcb3d', uiIcon('exile', 14));
        });
        holdEffects(resultAt + 700);
      }
      if (prev.pendingChoice?.type === 'choose_option' || next.log[0]?.includes('ผนึก "')) {
        const open = new Set(pPrev.damage.filter((c) => !c.faceDown).map((c) => c.uid));
        if (pNext.damage.some((c) => c.faceDown && open.has(c.uid))) {
          spawnBurstAt(`[data-dmg-zone="${pid}"]`, '#f5b301', 14, 1.6);
          spawnFloatingTextAt(`[data-dmg-zone="${pid}"]`, 'ผนึก!', '#ffcb3d', uiIcon('soul', 14));
        }
      }

      // 5. Damage check & Triggers (shown via Dear Days Cut-In Queue below + zone burst)
      if (pNext.damage.length > pPrev.damage.length) {
        const dmgSel = `[data-dmg-zone="${pid}"]`;
        const silent = next.log.slice(0, 4).some((l) => l.includes('ดาเมจที่ทำใส่ตัวเอง'));
        newDamage[pid].forEach((added, i) => {
          const def = getCardDef(added.defId);
          const isLast = i === newDamage[pid].length - 1;
          atBeat(checkAt + i * checkMs, () => {
            if (def.kind === 'trigger') {
              playSfx('phenomenon');
              spawnBurstAt(dmgSel, def.accentColor, 18, 2.0);
            } else {
              playSfx('check');
              spawnBurstAt(dmgSel, '#ef4444', 14, 1.6);
              shakeArena();
            }
            // Vengeance has its own cinematic, and a choice banner already shows its card
            if (def.triggerType === 'Vengeance' || (isLast && next.pendingChoice)) return;
            const count = newDamage[pid].length > 1 ? ` ${i + 1}/${newDamage[pid].length}` : '';
            spawnRevealSpotlight({
              kicker:
                def.kind === 'trigger' && !silent
                  ? `${uiIcon('bolt', 14)} DAMAGE CHECK${count} · ${def.triggerType?.toUpperCase()} PHENOMENON!`
                  : `${uiIcon('bolt', 14)} DAMAGE CHECK${count} · เปิดการ์ด`,
              cardHtml: renderVisualCard(def),
              color: def.kind === 'trigger' ? def.accentColor : '#ef4444',
              ms: checkMs,
            });
          });
        });
        // Falsion starts: the blast first, then the banner once the fire has spread
        if (!isFalsion(pPrev) && isFalsion(pNext)) {
          atBeat(checkedAt, () => {
            pulseZone(dmgSel, '#f97316');
            igniteFalsion(pid, paceMs(1200));
            playSfx('heavy');
            shakeArena(2);
          });
          atBeat(checkedAt + 850, () => {
            enqueueCutIn({
              tag: 'FALSION AWAKENED',
              icon: uiIcon('falsion', 32),
              title: `${pNext.name} เข้าสู่สถานะ FALSION!`,
              detail: 'เริ่มเทิร์นจั่วเพิ่ม +1 ใบ (เป็นจั่ว 2 ใบ)',
              color: '#f97316',
            });
          });
        }
      }
    }

    // 6. Phase & Turn Transition Sequencer (slow cinematic phase breakdown)
    const phaseChanged = !turnChanged && prev.phase !== next.phase;

    const playDrawAnims = (list: { pid: PlayerId; card: CardInstance }[], startMs = 0) => {
      if (list.length > 0) holdEffects(startMs + list.length * 170 + 460);
      list.forEach(({ pid, card }, idx) => {
        const def = getCardDef(card.defId);
        const delayMs = startMs + idx * 170;
        atBeat(delayMs, () => playSfx('draw'));
        animateCardDraw({
          deckSelector: `[data-deck-zone="${pid}"]`,
          targetSelector: `[data-hand-uid="${card.uid}"]`,
          accentColor: def.accentColor,
          icon: factorIcon(def.factor, 30),
          name: def.name,
          delayMs,
        });
      });
    };

    const setDisplayedPhase = (phaseName: string, turnNum?: number, pName?: string) => {
      const phEl = document.querySelector<HTMLElement>('.turn-status .phase-name');
      if (phEl) {
        phEl.textContent = phaseName;
        phEl.classList.remove('phase-tick-flash');
        void phEl.offsetWidth;
        phEl.classList.add('phase-tick-flash');
      }
      const pillText = document.querySelector<HTMLElement>('.phase-pill-text');
      if (pillText) {
        pillText.textContent = `EXCARD · ${phaseName}`;
      }
      if (turnNum !== undefined) {
        const tnEl = document.querySelector<HTMLElement>('.turn-status .turn-num');
        if (tnEl) tnEl.textContent = String(turnNum);
      }
      if (pName !== undefined) {
        const tpEl = document.querySelector<HTMLElement>('.turn-status .turn-player');
        if (tpEl) tpEl.textContent = pName;
      }
    };

    const restoreDisplayedPhase = () => {
      const activeName = state.players[state.activePlayer].name.split(' ')[0];
      setDisplayedPhase(state.phase.toUpperCase(), state.turn, activeName);
    };

    if (turnChanged) {
      const prevOwner = prev.activePlayer;
      const nextOwner = next.activePlayer;
      const prevRawName = prev.players[prevOwner].name.split(' ')[0];
      const nextRawName = next.players[nextOwner].name.split(' ')[0];
      const prevName = escapeHtml(prevRawName);
      const nextName = escapeHtml(nextRawName);
      const dreamMade = ALL_SLOTS.some((s) => {
        const made = next.players[prevOwner].board[s];
        return isDreamToken(made) && made!.uid !== prev.players[prevOwner].board[s]?.uid;
      });
      const prevSoulLost = dreamMade ? 0 : prev.players[prevOwner].soulPool;
      const falsionNow = isFalsion(next.players[nextOwner]);

      const healedSlots = ALL_SLOTS.filter(
        (s) => (prev.players[nextOwner].board[s]?.damageTaken ?? 0) > 0 && next.players[nextOwner].board[s]?.damageTaken === 0
      );
      const awakenedSlots = ALL_SLOTS.filter(
        (s) => prev.players[nextOwner].board[s]?.rested && !next.players[nextOwner].board[s]?.rested
      );
      const turnDraws = drawnCards.filter((d) => d.pid === nextOwner);
      const otherDraws = drawnCards.filter((d) => d.pid !== nextOwner);
      if (otherDraws.length > 0) playDrawAnims(otherDraws);

      // Hold the newly drawn turn cards invisible until Draw Phase banner arrives
      const heldEls: HTMLElement[] = [];
      for (const { card } of turnDraws) {
        const el = document.querySelector<HTMLElement>(`[data-hand-uid="${card.uid}"]`);
        if (el) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          heldEls.push(el);
        }
      }

      const steps: PhaseStep[] = [
        {
          kicker: `TURN ${prev.turn} · ${prevName}`,
          title: 'END PHASE',
          detail:
            dreamMade
              ? 'จบเทิร์น · Soul ที่เหลือกลายเป็น "ตุ๊กตาแห่งฝัน"'
              : prevSoulLost > 0
              ? `จบเทิร์น · พูล Soul ที่เหลือ (${prevSoulLost} Soul) หายไป`
              : 'จบเทิร์น · ล้างบัฟชั่วคราวและพูล Soul',
          icon: uiIcon('moon', 32),
          color: '#a78bfa',
          durationMs: 1350,
          onStart: () => {
            setDisplayedPhase('END', prev.turn, prevRawName);
            if (prevSoulLost > 0) {
              const sSel = `[data-soul-zone="${prevOwner}"]`;
              pulseZone(sSel, '#a78bfa');
              spawnFloatingTextAt(sSel, `-${prevSoulLost} Soul หายไป`, '#c4b5fd');
            }
          },
        },
        {
          kicker: `TURN ${next.turn} · ${nextName}`,
          title: 'BEGINNING PHASE',
          detail:
            healedSlots.length > 0
              ? `ฟื้นฟูเลือดยูนิตฝั่งเรา ${healedSlots.length} ตัวเต็มแล้ว!`
              : 'ความสามารถ "เมื่อเริ่มเทิร์น" ทำงาน (ไม่มีเอฟเฟค → ข้าม)',
          icon: healedSlots.length > 0 ? uiIcon('heart', 32) : uiIcon('spark', 32),
          color: healedSlots.length > 0 ? '#22c55e' : '#818cf8',
          durationMs: 1150,
          sfx: 'turn',
          onStart: () => {
            setDisplayedPhase('BEGINNING', next.turn, nextRawName);
            playStats(shownStats);
          },
        },
        {
          kicker: `TURN ${next.turn} · ${nextName}`,
          title: 'AWAKENING PHASE',
          detail:
            awakenedSlots.length > 0
              ? `ยูนิตที่นอนอยู่ ${awakenedSlots.length} ตัว ตั้งขึ้นพร้อมสู้!`
              : 'ยูนิตทุกตัวตั้งพร้อมสู้อยู่แล้ว',
          icon: uiIcon('sun', 32),
          color: '#38bdf8',
          durationMs: 1400,
          sfx: awakenedSlots.length > 0 ? 'draw' : undefined,
          onStart: () => {
            setDisplayedPhase('AWAKENING', next.turn, nextRawName);
            for (const s of awakenedSlots) {
              animateUnitAwaken(`[data-slot-id="${nextOwner}:${s}"]`);
            }
          },
        },
        {
          kicker: `TURN ${next.turn} · ${nextName}`,
          title: 'DRAW PHASE',
          detail: `จั่วการ์ด ${turnDraws.length} ใบ${falsionNow ? ` (${uiIcon('falsion', 14)} สถานะ Falsion จั่วเพิ่ม +1!)` : ''}`,
          icon: uiIcon('cards', 32),
          color: '#fbbf24',
          durationMs: 1550,
          onStart: () => {
            setDisplayedPhase('DRAW', next.turn, nextRawName);
            playDrawAnims(turnDraws);
          },
        },
        {
          kicker: `TURN ${next.turn} · ${nextName}`,
          title: 'SHOWDOWN PHASE',
          detail: 'เล่นการ์ดได้ (ยูนิต, เวทปกติ, เวท Quick, Domain) และทิ้งการ์ดรับ Soul',
          icon: uiIcon('spark', 32),
          color: '#34d399',
          durationMs: 1350,
          onStart: () => {
            setDisplayedPhase('SHOWDOWN', next.turn, nextRawName);
          },
        },
      ];

      playPhaseSequence(steps, () => {
        for (const el of heldEls) {
          el.style.opacity = '';
          el.style.pointerEvents = '';
        }
        restoreDisplayedPhase();
        scheduleBotTurnIfNeeded();
      });
    } else {
      // Normal non-turn-change draws (e.g., Mulligan, Spell draw, Leader skill draw)
      playDrawAnims(drawnCards, checkedAt);

      if (phaseChanged) {
        const curRawName = next.players[next.activePlayer].name.split(' ')[0];
        const curName = escapeHtml(curRawName);
        if (next.phase === 'Battle') {
          playPhaseSequence(
            [
              {
                kicker: `TURN ${next.turn} · ${curName}`,
                title: 'BATTLE PHASE',
                detail: 'โจมตีและตั้งรับ · เล่นการ์ดไม่ได้ ยกเว้นเวท Quick หรือการ์ดที่ระบุ',
                icon: uiIcon('swords', 32),
                color: '#f43f5e',
                durationMs: 1450,
                onStart: () => setDisplayedPhase('BATTLE', next.turn, curRawName),
              },
            ],
            () => {
              restoreDisplayedPhase();
              scheduleBotTurnIfNeeded();
            }
          );
        } else if (next.phase === 'Showdown') {
          playPhaseSequence(
            [
              {
                kicker: `TURN ${next.turn} · ${curName}`,
                title: 'BEGINNING PHASE',
                detail: 'ความสามารถ "เมื่อเริ่มเทิร์น" ทำงาน (ไม่มีเอฟเฟค → ข้าม)',
                icon: uiIcon('spark', 32),
                color: '#818cf8',
                durationMs: 1050,
                sfx: 'turn',
                onStart: () => setDisplayedPhase('BEGINNING', next.turn, curRawName),
              },
              {
                kicker: `TURN ${next.turn} · ${curName}`,
                title: 'AWAKENING PHASE',
                detail: 'ยูนิตทุกตัวตั้งพร้อมสู้อยู่แล้ว',
                icon: uiIcon('sun', 32),
                color: '#38bdf8',
                durationMs: 1100,
                onStart: () => setDisplayedPhase('AWAKENING', next.turn, curRawName),
              },
              {
                kicker: `TURN ${next.turn} · ${curName}`,
                title: 'DRAW PHASE',
                detail: 'ผู้เล่นเริ่มก่อนไม่จั่วการ์ดในเทิร์นแรก',
                icon: uiIcon('cards', 32),
                color: '#fbbf24',
                durationMs: 1250,
                onStart: () => setDisplayedPhase('DRAW', next.turn, curRawName),
              },
              {
                kicker: `TURN ${next.turn} · ${curName}`,
                title: 'SHOWDOWN PHASE',
                detail: 'เริ่มเกม! เล่นการ์ดได้ (ยูนิต, เวทปกติ, เวท Quick, Domain)',
                icon: uiIcon('spark', 32),
                color: '#34d399',
                durationMs: 1350,
                onStart: () => setDisplayedPhase('SHOWDOWN', next.turn, curRawName),
              },
            ],
            () => {
              restoreDisplayedPhase();
              scheduleBotTurnIfNeeded();
            }
          );
        }
      }
    }

    // Damage shows as the blow lands; gains follow once the cards they come from are on the table
    if (!turnChanged) {
      const lost = shownStats.filter((c) => c.to < c.from);
      const gained = shownStats.filter((c) => c.to > c.from);
      if (lost.length > 0) atBeat(resultAt, () => playStats(lost));
      if (gained.length > 0) {
        // An Excard scene covers the table, so its bonuses show after it
        const sceneMs = excardSceneRemaining() / (paceMs(1000) / 1000);
        atBeat(Math.max(sceneMs, lastLandAt > 0 ? lastLandAt + 250 : resultAt), () => playStats(gained));
      }
    }

    // 7. Combat stage 1 (declare -> lock-on + floating attacker + flowing chevron arrows)
    //    & Combat stage 2 (resolve -> unit physically lunges and slams into target/interceptor!)
    if (!prev.combat && next.combat) {
      playSfx('tap');
    } else if (prev.combat && struck) {
      const c = prev.combat;
      const fromSel = `[data-slot-id="${c.attackerOwner}:${c.attackerSlot}"]`;
      // Detect if a front-row defender intercepted so the lunge strikes the interceptor!
      const defPrev = prev.players[c.targetOwner];
      const defNext = next.players[c.targetOwner];
      const interceptedSlot = FRONT_SLOTS.find((fs) => {
        const bPrev = defPrev.board[fs];
        if (!bPrev) return false;
        const bNext = defNext.board[fs];
        if (bNext && bNext.interceptsUsedThisTurn > bPrev.interceptsUsedThisTurn) return true;
        if (!bNext && c.targetSlot === 'leader') return true;
        return false;
      });
      const impactSlot = interceptedSlot ?? c.targetSlot;
      const toSel = `[data-slot-id="${c.targetOwner}:${impactSlot}"]`;
      const syncSel = c.syncSlot ? `[data-slot-id="${c.attackerOwner}:${c.syncSlot}"]` : null;

      const weight = blowWeight;
      // The rush ends 0.4s in, exactly when the blow lands
      playSfx('swing', { delayMs: paceMs(blowLandsMs(prev, weight)) - 400 });
      // A beam needs 110 to reach its target, so it leaves late enough to land with the results
      const beam = () =>
        window.setTimeout(
          () =>
            spawnAttackBeam(
              fromSel,
              toSel,
              themeForLeader(prev.players[c.attackerOwner].leader.defId).glow,
              weight,
              interceptedSlot !== undefined,
              impactSlot === 'leader'
            ),
          paceMs(lungeContactMs(weight) - 110)
        );
      if (c.attackerSlot !== 'leader') {
        const atkCard =
          next.players[c.attackerOwner].board[c.attackerSlot] ??
          prev.players[c.attackerOwner].board[c.attackerSlot];
        if (atkCard) {
          const def = getCardDef(atkCard.defId);
          animateUnitAttackLunge({
            fromSelector: fromSel,
            toSelector: toSel,
            syncSelector: syncSel,
            accentColor: def.accentColor,
            icon: factorIcon(def.factor, 28),
            name: def.name,
            art: def.art,
            weight,
            blocked: interceptedSlot !== undefined,
            leader: impactSlot === 'leader',
            kill: impactSlot !== 'leader' && defNext.board[impactSlot] === null,
          });
        } else {
          beam();
        }
      } else if (strikesWithTentacle(prev)) {
        animateTentacleSlam({
          fromSelector: fromSel,
          toSelector: toSel,
          color: themeForLeader('leader-vera').glow,
          weight,
          blocked: interceptedSlot !== undefined,
          leader: impactSlot === 'leader',
          kill: impactSlot !== 'leader' && defNext.board[impactSlot] === null,
        });
      } else {
        beam();
      }
    }

    // Keep persistent chevron arrows synced with current pending combat
    if (next.combat) {
      syncCombatTargetingArrows(
        `[data-slot-id="${next.combat.attackerOwner}:${next.combat.attackerSlot}"]`,
        `[data-slot-id="${next.combat.targetOwner}:${next.combat.targetSlot}"]`,
        next.combat.syncSlot ? `[data-slot-id="${next.combat.attackerOwner}:${next.combat.syncSlot}"]` : null
      );
    } else {
      clearCombatTargetingArrows();
    }

    // The finishing blow replaces the queue of small banners
    if (justWon && next.winner !== null) {
      clearCutInQueue();
      document.querySelectorAll('.fx-leaving').forEach((el) => el.remove());
      startFinisher(prev, next, next.winner);
      return;
    }

    // 8. Dear Days-style sequential Cut-In queue from new log events
    const prevTop = prev.log[0];
    const newLogs: string[] = [];
    for (const entry of next.log) {
      if (entry === prevTop) break;
      newLogs.push(entry);
    }
    newLogs.reverse(); // chronological order

    let cutInAt = resultAt;
    const cutIn = (ev: Parameters<typeof enqueueCutIn>[0]) => atBeat(cutInAt, () => enqueueCutIn(ev));
    for (const raw of newLogs) {
      const clean = raw.replace(/^\[T\d+\]\s*/, '');
      // Reveal-from-deck visual spotlight when no choice banner is already displaying the card
      if (clean.includes('เปิดเจอ') && !next.pendingChoice && drawnCards.length > 0) {
        const revealed = drawnCards[drawnCards.length - 1];
        const rDef = getCardDef(revealed.card.defId);
        if (revealed.card.defId !== HIDDEN_DEF_ID && checks === 0) {
          spawnRevealSpotlight({
            kicker: `${uiIcon('eye', 14)} เปิดการ์ดจากกอง`,
            cardHtml: renderVisualCard(rDef),
            color: rDef.accentColor,
          });
        }
      }
      // Skip Excard/Revert (already has its own grand cinematic) and plain turn/phase headers
      if (clean.startsWith('✨ EXCARD!') || clean.startsWith('🔄') || clean.startsWith('===') || clean.startsWith('—')) {
        continue;
      }

      // Named card skill `[ชื่อสกิล] ...`
      const skillMatch = clean.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (skillMatch) {
        cutIn({
          tag: 'SKILL ACTIVATE',
          icon: uiIcon('spark', 24),
          title: stripLogEmojis(skillMatch[1]),
          detail: stripLogEmojis(skillMatch[2]),
          color: '#f59e0b',
        });
        continue;
      }

      // Damage checks already show the card itself in the middle of the table
      if (clean.startsWith('⚡ ดาเมจเช็ค')) {
        cutInAt = checkedAt;
        continue;
      }

      // Phenomenon activations (skip Vengeance since it has its own grand sword-impale cinematic)
      if (clean.includes('Phenomenon')) {
        if (clean.includes('Vengeance') || clean.includes('ดาเมจที่ทำใส่ตัวเอง')) continue;
        if (checks > 0) cutInAt = checkedAt;
        const color = clean.includes('Recovery')
            ? '#22c55e'
            : clean.includes('Haunted')
              ? '#a855f7'
              : clean.includes('Liar')
                ? '#ec4899'
                : '#f59e0b';
        cutIn({
          tag: 'PHENOMENON ACTIVATE',
          icon: uiIcon('bolt', 24),
          title: stripLogEmojis(clean),
          detail: '',
          color,
        });
        continue;
      }

      // Overkill pierce / Destroy / Block
      if (clean.startsWith('🔥')) {
        cutIn({
          tag: 'OVERKILL PIERCE!',
          icon: uiIcon('flame', 24),
          title: stripLogEmojis(clean),
          detail: '',
          color: '#f97316',
        });
        continue;
      }
      if (clean.startsWith('🛡')) {
        cutIn({
          tag: 'INTERCEPT',
          icon: uiIcon('shield', 24),
          title: stripLogEmojis(clean),
          detail: '',
          color: '#38bdf8',
        });
        continue;
      }
      if (clean.startsWith('💥')) {
        cutIn({
          tag: 'IMPACT',
          icon: uiIcon('swords', 24),
          title: stripLogEmojis(clean),
          detail: '',
          color: '#ef4444',
        });
        continue;
      }
      if (clean.includes('ร่ายเวท')) {
        // The spell card is flying to the middle right now, so its caption comes with it
        enqueueCutIn({
          tag: 'SPELL CAST',
          icon: uiIcon('book', 24),
          title: stripLogEmojis(clean),
          detail: '',
          color: '#60a5fa',
        });
      }
    }
  });
}

/** Skipping Alice's [ฝันค้างคืน] ends the turn, so a stray Esc must not do it. */
function endsTurnIfSkipped(): boolean {
  return state.pendingChoice?.type === 'choose_slot' && state.pendingChoice.purpose === 'dream_night';
}

/** Soul the player would really get from Soulbreaking this card. */
function soulbreakGain(pid: PlayerId, def: CardDef): number {
  return previewSoulGain(state, pid, def.triggerType === 'Haunted' ? 6 : def.soul);
}

function isCancellableChoice(): boolean {
  const ch = state.pendingChoice;
  if (!ch) return false;
  if (ch.type === 'choose_slot' && (ch.purpose === 'play_card' || ch.canSkip)) return true;
  if (ch.type === 'choose_trigger_discard') return true;
  if (ch.type === 'choose_sb_damage') return true;
  if (ch.type === 'choose_unit' && ch.canSkip) return true;
  return false;
}
let autoSwitch = true;
/** Phones only: the battle log is folded away until the turn bar is tapped. */
let logOpen = false;
let autoSync = true;
let selectedAttacker: SlotKey | 'leader' | null = null;
let selectedAttackForceSync: boolean | null = null;

interface ContextMenuItem {
  label: string;
  icon?: IconName;
  tone?: 'accent' | 'danger';
  run: () => void;
}

let contextMenu: {
  x: number;
  y: number;
  title: string;
  items: ContextMenuItem[];
  /** Phones: shown as a sheet with the whole card on it. */
  sheet?: boolean;
  note?: string;
} | null = null;
let hoveredCard: {
  def: CardDef;
  isEx?: boolean;
  effectivePower?: number;
  /** Numbers with no effects on them. */
  base?: { power: number; hp: number };
  effectiveHp?: number;
  effectiveMaxHp?: number;
  effectiveCost?: number;
  effectiveBp?: number;
} | null = null;

function syncAutoView(): void {
  if (mode === 'online') {
    viewingSide = mySeat;
    return;
  }
  if (mode === 'bot' || mode === 'tutorial') {
    viewingSide = 0;
    return;
  }
  if (!autoSwitch) return;
  if (state.phase === 'Mulligan') {
    if (!state.mulliganDone?.[0]) viewingSide = 0;
    else if (!state.mulliganDone?.[1]) viewingSide = 1;
    return;
  }
  if (state.pendingChoice) {
    viewingSide = state.pendingChoice.actor;
  } else if (state.combat) {
    viewingSide = state.combat.targetOwner;
  } else {
    viewingSide = state.activePlayer;
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSoulDiamonds(count: number): string {
  if (count <= 0) return '<span class="soul-none">0</span>';
  return uiIcon('soul', 11).repeat(Math.min(count, 6));
}

/** Style attribute with the colours used by the Excard frames in styles.css. */
function excardColors(p: PlayerState): string {
  const { core, main } = excardTheme(p.leader.defId);
  return ` style="--aura-core:${core};--aura-main:${main};"`;
}

function renderPortrait(p: PlayerState, isActive: boolean): string {
  const def = getCardDef(p.leader.defId);
  const ex = p.leader.excarded;
  const art = ex ? def.exArt : def.art;
  const displayName = ex ? def.exName ?? def.name : def.name;
  const cls = `portrait-box ${ex ? 'excarded' : ''} ${isActive ? 'active-turn' : ''}`;

  const imgHtml = art
    ? `<img class="portrait-img" src="${art}" alt="${escapeHtml(displayName)}" />`
    : `<div class="portrait-krov">${ex ? uiIcon('crown', 38) : uiIcon('shield', 38)}</div>`;

  const badgeHtml = ex
    ? `<div class="portrait-badge ex">EXCARD</div>`
    : `<div class="portrait-badge">P${p.id + 1} · ดาเมจ ${p.damage.length}/10</div>`;

  const falsionBadge = isFalsion(p)
    ? `<div class="portrait-badge falsion" title="สถานะ Falsion (ดาเมจ ≥ 5): เฟส Draw จั่วเพิ่ม +1 (เป็น 2 ใบ)">${uiIcon('falsion', 16)} FALSION</div>`
    : '';

  const desireBadge = p.desireDraws
    ? `<div class="portrait-badge desire" title="Desire Phenomenon: เฟส Beginning เทิร์นหน้าจั่วเพิ่ม ${p.desireDraws} ใบ">DESIRE +${p.desireDraws}</div>`
    : '';

  return `
    <div class="${cls}" data-hover-leader="${p.id}"${ex ? excardColors(p) : ''}>
      ${imgHtml}
      ${badgeHtml}
      ${falsionBadge}
      ${desireBadge}
      <div class="portrait-name">${escapeHtml(displayName)}</div>
    </div>
  `;
}

function renderHandCard(
  p: PlayerState,
  inst: CardInstance,
  isBottom: boolean
): string {
  // Hidden opponent cards in Online / Bot / Tutorial Mode -> render sleek card back
  if (inst.defId === HIDDEN_DEF_ID || (!isBottom && (mode === 'bot' || mode === 'tutorial'))) {
    return `
      <div class="hand-card opp-card card-back" data-hand-uid="${inst.uid}">
        <div class="card-back-sigil">${uiIcon('soul', 18)}</div>
        <div class="card-back-brand">EXCARD</div>
      </div>
    `;
  }

  const def = getCardDef(inst.defId);
  const meta = FACTOR_META[def.factor];
  const effCost = getEffectiveCost(state, p.id, inst);
  const inMulligan = isBottom && canMulligan(state, p.id);
  const isMullPicked = inMulligan && mulliganSelected.has(inst.uid);
  const playable = isBottom && !inMulligan && canPlayCardNow(state, p.id, inst);
  const canDiscard = isBottom && !inMulligan && canDiscardForSoulNow(state, p.id);

  const statsHtml =
    def.kind === 'unit' || def.kind === 'token'
      ? `<div class="hc-stats">
           <span class="stat-hex-power">${def.power ?? 0}</span>
           <span class="stat-shield-hp">${def.hp ?? 0}</span>
         </div>`
      : `<div class="hc-stats">
           <span class="stat-bp">${def.kind === 'quick' ? 'Quick' : def.kind === 'domain' ? 'Domain' : def.kind === 'trigger' ? def.triggerType : 'เวท'}</span>
         </div>`;

  const discardBtn = canDiscard
    ? `<button class="hc-discard-btn" data-action="discard" data-player="${p.id}" data-uid="${inst.uid}" title="ทิ้งการ์ดนี้เพื่อรับ Soul">${uiIcon('soul', 9)}+${previewSoulGain(state, p.id, def.soul)}</button>`
    : '';

  const mullBadge = isMullPicked ? `<div class="hc-mulligan-badge">${uiIcon('mulligan', 11)} เปลี่ยน</div>` : '';

  return `
    <div
      class="hand-card ${isBottom ? '' : 'opp-card'} ${playable ? 'playable' : ''} ${inMulligan ? 'mulligan-pickable' : ''} ${isMullPicked ? 'mulligan-selected' : ''}"
      data-action="${inMulligan ? 'toggle-mulligan' : isBottom ? 'play-hand' : 'noop'}"
      data-player="${p.id}"
      data-uid="${inst.uid}"
      data-hand-def="${inst.defId}"
      data-hand-uid="${inst.uid}"
      data-hover-hand="${p.id}:${inst.uid}"
    >
      ${mullBadge}
      <div class="hc-top">
        <div class="hc-cost">${effCost}</div>
        <div class="hc-soul-bar">${renderSoulDiamonds(def.soul)}</div>
        ${isBottom ? statsHtml : ''}
      </div>
      <div class="hc-art ${def.art ? 'has-art' : ''}" style="border: 1px solid ${def.accentColor}55; background: radial-gradient(circle at 50% 40%, ${def.accentColor}44, #0f172a); color: ${meta.color};">
        ${def.art ? `<img class="hc-art-img" src="${def.art}" alt="${escapeHtml(def.name)}" decoding="async" />` : factorIcon(def.factor, 28)}
      </div>
      <div class="hc-banner" style="background: linear-gradient(90deg, ${meta.bg}, ${def.accentColor});">
        ${factorGlyph(def.factor, 13)}
        <span>${escapeHtml(def.name)}</span>
      </div>
      ${isBottom ? `<div class="hc-text">${escapeHtml(def.text)}</div>` : ''}
      ${discardBtn}
    </div>
  `;
}

function statBadge(stat: 'power' | 'hp', value: number, tone: StatTone): string {
  const [cls, icon] = stat === 'power' ? (['stat-hex-power', 'sword'] as const) : (['stat-shield-hp', 'heart'] as const);
  return `<span class="${cls}${tone ? ` is-${tone}` : ''}" data-tone="${tone}">${uiIcon(icon, 11)}<b class="stat-num">${value}</b></span>`;
}

/** "(เดิม 2 +3)" when effects moved the number away from the one printed on the card. */
function statNote(value: number | undefined, base: number | undefined): string {
  if (value === undefined || base === undefined || value === base) return '';
  const diff = value - base;
  return ` <small class="stat-note ${diff > 0 ? 'is-up' : 'is-down'}">(เดิม ${base} ${diff > 0 ? '+' : '−'}${Math.abs(diff)})</small>`;
}

function renderBoardSlot(p: PlayerState, slot: SlotKey, isBottom: boolean): string {
  const inst = p.board[slot];
  const isFront = slot.startsWith('front');
  const label = isFront
    ? `หน้า ${Number(slot.slice(-1)) + 1}`
    : `หลัง ${Number(slot.slice(-1)) + 1}`;

  let cls = `slot ${isFront ? 'front-slot' : 'back-slot'}`;
  let clickAction = '';

  // Pending slot choice
  if (
    state.pendingChoice?.type === 'choose_slot' &&
    state.pendingChoice.actor === p.id &&
    state.pendingChoice.allowedSlots.includes(slot)
  ) {
    cls += inst ? ' highlight-overwrite' : ' highlight-valid';
    clickAction = 'pick-slot';
  }
  // Pending unit choice
  else if (
    state.pendingChoice?.type === 'choose_unit' &&
    state.pendingChoice.targets.some((t) => t.owner === p.id && t.slot === slot)
  ) {
    cls += ' highlight-valid';
    clickAction = 'pick-unit';
  }
  // Combat: intercept highlight on defending side
  else if (
    state.combat &&
    state.combat.targetOwner === p.id &&
    state.pendingChoice === null &&
    getValidInterceptors(state).includes(slot as FrontSlotKey)
  ) {
    cls += ' highlight-intercept';
    clickAction = 'pick-intercept';
  }
  // Battle: toggling back-row Synchronize unit for currently selected attacker
  else if (
    selectedAttacker !== null &&
    selectedAttacker !== slot &&
    state.phase === 'Battle' &&
    state.combat === null &&
    state.pendingChoice === null &&
    state.activePlayer === p.id &&
    isBottom &&
    getValidSyncSlot(state, p.id, selectedAttacker) === slot
  ) {
    const willSync = selectedAttackForceSync ?? autoSync;
    cls += willSync ? ' highlight-sync-on' : ' highlight-sync-off';
    clickAction = 'toggle-selected-sync';
  }
  // Battle: selecting attacker on active side
  else if (
    state.phase === 'Battle' &&
    state.combat === null &&
    state.pendingChoice === null &&
    state.activePlayer === p.id &&
    isBottom &&
    canAttackWith(state, p.id, slot)
  ) {
    cls += selectedAttacker === slot ? ' selected-attacker' : ' highlight-attack';
    clickAction = 'select-attacker';
  }
  // Battle: selecting target on enemy side
  else if (
    selectedAttacker !== null &&
    state.activePlayer !== p.id &&
    getValidAttackTargets(state, state.activePlayer, selectedAttacker).includes(slot)
  ) {
    cls += ' highlight-target';
    clickAction = 'attack-target';
  }

  const isCombatTarget =
    state.combat !== null &&
    state.combat.targetOwner === p.id &&
    state.combat.targetSlot === slot;
  if (isCombatTarget) {
    cls += ' combat-target-lock';
  }

  let inner = `
    <div class="slot-crest ${isFront ? 'crest-front' : 'crest-back'}" aria-hidden="true">${slotCrest(isFront ? 'front' : 'back')}</div>
    <span class="slot-label">${label}</span>
  `;
  if (inst) {
    const def = getCardDef(inst.defId);
    const meta = FACTOR_META[def.factor];
    const unit = isUnitCard(inst);
    const pow = unit ? getEffectivePower(state, p.id, slot) : 0;
    const hp = unit ? getCurrentHp(state, p.id, slot) : 0;
    const bp = unit ? getEffectiveBp(state, p.id, slot) : 0;
    const base = getBaseStats(inst);

    const topStats = unit
      ? `<div class="card-mini-top">
           ${statBadge('power', pow, powerTone(pow, base.power))}
           <span class="stat-bp"><small>BP</small>${bp}</span>
           ${statBadge('hp', hp, hpTone(hp, getEffectiveMaxHp(state, p.id, slot), base.hp))}
         </div>`
      : `<div class="card-mini-top"><span class="stat-bp">Domain</span></div>`;

    const isPendingAttacker =
      state.combat !== null &&
      state.combat.attackerOwner === p.id &&
      state.combat.attackerSlot === slot;

    const isSyncToggleSlot = clickAction === 'toggle-selected-sync';
    const syncWillJoin = selectedAttackForceSync ?? autoSync;
    const syncBadge = isSyncToggleSlot
      ? `<div class="sync-slot-badge ${syncWillJoin ? 'on' : 'off'}">${syncWillJoin ? `SYNC +${pow}` : 'ไม่ SYNC'}</div>`
      : '';

    const unitSkillBtn =
      isBottom && canUseUnitSkill(state, p.id, slot)
        ? `<button class="unit-skill-pill" data-action="unit-skill" data-player="${p.id}" data-slot="${slot}" title="ใช้สกิลยูนิต SB(1): พลัง +3">SB(1) +3</button>`
        : '';

    const readyAttackBadge =
      clickAction === 'select-attacker'
        ? `<div class="ready-attack-badge" title="พร้อมโจมตี">${uiIcon('swords', 13)}</div>`
        : clickAction === 'pick-intercept'
          ? `<div class="ready-intercept-badge" title="คลิกเพื่อรับแทน (Intercept)">${uiIcon('shield', 13)}</div>`
          : clickAction === 'pick-unit'
            ? `<div class="ready-skill-target-badge" title="คลิกเพื่อเลือกเป้าหมายสกิล/เวทมนต์">${uiIcon('target', 13)}</div>`
            : '';

    inner = `
      <div class="card-mini ${isPendingAttacker ? 'attacking-hover' : inst.rested ? 'rested' : ''} ${def.art ? 'has-art' : ''}" style="background: radial-gradient(circle at 50% 35%, ${def.accentColor}55, #141b29);" data-hover-board="${p.id}:${slot}">
        ${def.art ? `<img class="card-mini-bg" src="${def.art}" alt="${escapeHtml(def.name)}" decoding="async" />` : ''}
        ${topStats}
        ${syncBadge}
        ${unitSkillBtn}
        ${readyAttackBadge}
        ${def.art ? '' : `<div class="card-mini-crest" style="color:${meta.color};">${factorIcon(def.factor, 22)}</div>`}
        <div class="card-mini-name">${escapeHtml(def.name)}</div>
      </div>
    `;
  }

  return `
    <div class="${cls}" data-action="${clickAction}" data-player="${p.id}" data-slot="${slot}" data-slot-id="${p.id}:${slot}">
      ${inner}
    </div>
  `;
}

function renderLeaderSlot(p: PlayerState, isBottom: boolean): string {
  const def = getCardDef(p.leader.defId);
  const ex = p.leader.excarded;
  const art = ex ? def.exArt : def.art;
  const name = ex ? def.exName ?? def.name : def.name;
  const bp = getEffectiveBp(state, p.id, 'leader');
  const isVera = p.leader.defId === 'leader-vera';
  const leaderPow = isVera ? getEffectivePower(state, p.id, 'leader') : 0;

  const exReady = isBottom && canActivateExcard(state, p.id);

  let cls = 'slot leader-slot';
  if (ex) {
    cls += ' excard-aura';
  } else if (exReady) {
    cls += ' excard-ready';
  }
  let clickAction = '';

  if (
    state.pendingChoice?.type === 'choose_unit' &&
    state.pendingChoice.targets.some((t) => t.owner === p.id && t.slot === 'leader')
  ) {
    cls += ' highlight-valid';
    clickAction = 'pick-unit';
  } else if (
    state.phase === 'Battle' &&
    state.combat === null &&
    state.pendingChoice === null &&
    state.activePlayer === p.id &&
    isBottom &&
    canAttackWith(state, p.id, 'leader')
  ) {
    cls += selectedAttacker === 'leader' ? ' selected-attacker' : ' highlight-attack';
    clickAction = 'select-attacker';
  } else if (
    selectedAttacker !== null &&
    state.activePlayer !== p.id &&
    getValidAttackTargets(state, state.activePlayer, selectedAttacker).includes('leader')
  ) {
    cls += ' highlight-target';
    clickAction = 'attack-target';
  }

  if (
    state.combat !== null &&
    state.combat.targetOwner === p.id &&
    state.combat.targetSlot === 'leader'
  ) {
    cls += ' combat-target-lock';
  }

  const isPendingAttacker =
    state.combat !== null &&
    state.combat.attackerOwner === p.id &&
    state.combat.attackerSlot === 'leader';

  const bgHtml = art
    ? `<img class="card-mini-bg" src="${art}" alt="${escapeHtml(name)}" />`
    : `<div class="leader-fallback-bg">${ex ? uiIcon('crown', 28) : uiIcon('shield', 28)}</div>`;

  const exBtnHtml = exReady
    ? `<button class="excard-btn-on-leader" data-action="activate-excard" data-player="${p.id}" title="กดเพื่อปลุกพลัง Excard!">${uiIcon('spark', 11)} EXCARD ${uiIcon('spark', 11)}</button>`
    : '';

  const leaderReadyAttackBadge =
    clickAction === 'select-attacker'
      ? `<div class="ready-attack-badge" title="พร้อมโจมตี">${uiIcon('swords', 13)}</div>`
      : clickAction === 'pick-unit'
        ? `<div class="ready-skill-target-badge" title="คลิกเพื่อเลือกเป้าหมายสกิล/เวทมนต์">${uiIcon('target', 13)}</div>`
        : '';

  return `
    <div class="${cls}" data-action="${clickAction}" data-player="${p.id}" data-slot="leader" data-slot-id="${p.id}:leader" data-leader-id="${p.leader.defId}" data-hover-leader="${p.id}"${ex ? excardColors(p) : ''}>
      <div class="card-mini ${isPendingAttacker ? 'attacking-hover' : p.leader.rested ? 'rested' : ''} ${ex ? 'excarded' : ''}">
        ${bgHtml}
        <div class="card-mini-top">
          ${isVera ? statBadge('power', leaderPow, powerTone(leaderPow, 0)) : `<span class="stat-bp">${ex ? `${uiIcon('crown', 11)} EX` : 'LEADER'}</span>`}
          <span class="stat-bp"><small>BP</small>${bp}</span>
        </div>
        ${leaderReadyAttackBadge}
        <div class="card-mini-name">${escapeHtml(name)}</div>
      </div>
      ${exBtnHtml}
    </div>
  `;
}

function renderVisualCard(
  def: CardDef,
  opts: {
    action?: string;
    uid?: string;
    player?: PlayerId;
    badge?: string;
    clickable?: boolean;
  } = {}
): string {
  const meta = FACTOR_META[def.factor];
  const statsHtml =
    def.kind === 'unit' || def.kind === 'token'
      ? `<div class="vc-stats">
           <span class="stat-hex-power">${def.power ?? 0}</span>
           <span class="stat-shield-hp">${def.hp ?? 0}</span>
           <span class="stat-bp"><small>BP</small>${def.bp ?? 1}</span>
         </div>`
      : `<div class="vc-stats">
           <span class="stat-bp">${def.kind === 'quick' ? 'Quick' : def.kind === 'domain' ? 'Domain' : def.kind === 'trigger' ? def.triggerType : 'เวท'}</span>
         </div>`;

  const actionAttr = opts.action ? `data-action="${opts.action}"` : '';
  const uidAttr = opts.uid ? `data-uid="${opts.uid}"` : '';
  const playerAttr = opts.player !== undefined ? `data-player="${opts.player}"` : '';
  const cls = `visual-card ${opts.clickable || opts.action ? 'clickable' : ''}`;

  return `
    <div class="${cls}" ${actionAttr} ${uidAttr} ${playerAttr} data-hover-def="${def.id}">
      ${opts.badge ? `<div class="vc-badge">${escapeHtml(opts.badge)}</div>` : ''}
      <div class="vc-top">
        <div class="hc-cost">${def.cost}</div>
        <div class="hc-soul-bar">${renderSoulDiamonds(def.soul)}</div>
        ${statsHtml}
      </div>
      <div class="vc-art ${def.art ? 'has-art' : ''}" style="border-color:${def.accentColor}66; background: radial-gradient(circle at 50% 38%, ${def.accentColor}55, #0f172a); color: ${meta.color};">
        ${def.art ? `<img class="vc-art-img" src="${def.art}" alt="${escapeHtml(def.name)}" decoding="async" />` : factorIcon(def.factor, 32)}
      </div>
      <div class="vc-banner" style="background: linear-gradient(90deg, ${meta.bg}, ${def.accentColor});">
        ${factorGlyph(def.factor, 15)}
        <span>${escapeHtml(def.name)}</span>
      </div>
      <div class="vc-text">${escapeHtml(def.text)}</div>
    </div>
  `;
}

function findCardByUid(p: PlayerState, uid: string): CardInstance | undefined {
  return (
    p.hand.find((c) => c.uid === uid) ??
    p.graveyard.find((c) => c.uid === uid) ??
    p.damage.find((c) => c.uid === uid) ??
    p.exile.find((c) => c.uid === uid)
  );
}

function renderZoneInspectorModal(): string {
  if (!inspectingZone) return '';
  const p = state.players[inspectingZone.player];

  // Practice-only Deck Order Editor!
  if (inspectingZone.zone === 'deck') {
    if (mode !== 'practice') return '';
    const indexed = p.deck.map((card, idx) => ({ card, idx, def: getCardDef(card.defId) }));
    const filtered = indexed.filter(({ def }) => {
      if (deckFilter === 'all') return true;
      if (deckFilter === 'trigger') return def.kind === 'trigger';
      if (deckFilter === 'unit') return def.kind === 'unit' || def.kind === 'token';
      return def.kind === 'spell' || def.kind === 'quick' || def.kind === 'domain';
    });

    const filterBtns = (
      [
        ['all', `ทั้งหมด (${p.deck.length})`],
        ['trigger', 'Phenomenon'],
        ['unit', 'ยูนิต'],
        ['spell', 'เวท / Domain'],
      ] as const
    )
      .map(
        ([k, label]) =>
          `<button class="btn ${deckFilter === k ? 'btn-primary' : ''}" data-action="deck-filter" data-filter="${k}" style="width:auto;padding:4px 12px;font-size:12px;">${label}</button>`
      )
      .join('');

    const cardsHtml =
      filtered.length === 0
        ? `<div class="zone-modal-empty">ไม่พบการ์ดในหมวดนี้</div>`
        : `<div class="zone-modal-grid">
            ${filtered
              .map(({ card, idx, def }) => {
                const badge = idx === 0 ? '#1 บนสุด (ใบถัดไป)' : `#${idx + 1}`;
                return `
                  <div class="deck-order-item ${idx === 0 ? 'is-top-card' : ''}">
                    ${renderVisualCard(def, { badge })}
                    <div class="deck-order-controls">
                      <button class="deck-ord-btn primary" data-action="deck-move" data-player="${p.id}" data-uid="${card.uid}" data-dir="top" ${idx === 0 ? 'disabled' : ''} title="ย้ายไปใบบนสุด (#1)">บนสุด</button>
                      <button class="deck-ord-btn" data-action="deck-move" data-player="${p.id}" data-uid="${card.uid}" data-dir="up" ${idx === 0 ? 'disabled' : ''} title="เลื่อนขึ้น 1 อันดับ">←</button>
                      <button class="deck-ord-btn" data-action="deck-move" data-player="${p.id}" data-uid="${card.uid}" data-dir="down" ${idx === p.deck.length - 1 ? 'disabled' : ''} title="เลื่อนลง 1 อันดับ">→</button>
                      <button class="deck-ord-btn" data-action="deck-move" data-player="${p.id}" data-uid="${card.uid}" data-dir="bottom" ${idx === p.deck.length - 1 ? 'disabled' : ''} title="ย้ายไปใต้กอง">ใต้กอง</button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>`;

    return `
      <div class="zone-modal-backdrop" data-action="close-zone-modal">
        <div class="zone-modal zone-modal-deck" data-action="noop">
          <div class="zone-modal-header">
            <div class="zone-modal-title">${uiIcon('cards', 18)} <span>จัดเรียงกองการ์ดของ ${escapeHtml(p.name)} (${p.deck.length} ใบ · โหมดทดลอง)</span></div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button class="btn btn-gold" data-action="deck-shuffle" data-player="${p.id}" style="width:auto;padding:5px 12px;font-size:12px;">${uiIcon('mulligan', 13)} สับกอง</button>
              <button class="btn" data-action="close-zone-modal" style="width:auto;padding:5px 14px;">${uiIcon('close', 13)} ปิด</button>
            </div>
          </div>
          <div class="deck-filter-bar">
            <div class="deck-filter-tabs">${filterBtns}</div>
            <div class="deck-order-hint">#1 คือใบบนสุดที่จะถูกจั่วหรือเปิดดาเมจเช็คเป็นใบถัดไป</div>
          </div>
          <div class="zone-modal-body">
            ${cardsHtml}
          </div>
        </div>
      </div>
    `;
  }

  const isGrave = inspectingZone.zone === 'graveyard';
  const cards = isGrave ? [...p.graveyard].reverse() : [...p.exile].reverse();
  const titleHtml = isGrave
    ? `${uiIcon('grave', 18)} <span>สุสานของ ${escapeHtml(p.name)} (${cards.length} ใบ)</span>`
    : `${uiIcon('exile', 18)} <span>โซน Exile ของ ${escapeHtml(p.name)} (${cards.length} ใบ)</span>`;

  const bodyHtml =
    cards.length === 0
      ? `<div class="zone-modal-empty">ยังไม่มีการ์ดในโซนนี้</div>`
      : `<div class="zone-modal-grid">
          ${cards
            .map((c, idx) =>
              renderVisualCard(getCardDef(c.defId), {
                badge: idx === 0 ? 'ล่าสุด' : undefined,
              })
            )
            .join('')}
        </div>`;

  return `
    <div class="zone-modal-backdrop" data-action="close-zone-modal">
      <div class="zone-modal" data-action="noop">
        <div class="zone-modal-header">
          <div class="zone-modal-title">${titleHtml}</div>
          <button class="btn" data-action="close-zone-modal" style="width:auto;padding:5px 14px;">${uiIcon('close', 13)} ปิด</button>
        </div>
        <div class="zone-modal-body">
          ${bodyHtml}
        </div>
      </div>
    </div>
  `;
}

function renderSideZonesLeft(p: PlayerState): string {
  const canEditDeck = mode === 'practice';
  return `
    <div class="side-zones">
      <div class="soul-pill" data-soul-zone="${p.id}">
        <span class="soul-pill-label">${uiIcon('soul', 13)} พูล Soul</span>
        <span class="soul-val">${p.soulPool}</span>
      </div>
      <div class="pile-row">
        <div
          class="pile-box deck-pile ${canEditDeck ? 'pile-clickable' : ''}"
          data-deck-zone="${p.id}"
          ${canEditDeck ? `data-action="inspect-zone" data-player="${p.id}" data-zone="deck" title="คลิกเพื่อดูและจัดเรียงลำดับการ์ดในกอง (โหมดทดลอง)"` : ''}
        >
          <div class="pile-tag">${uiIcon('cards', 11)} DECK</div>
          <div class="pile-num">${p.deck.length}</div>
        </div>
        <div
          class="pile-box grave-pile pile-clickable"
          data-grave-zone="${p.id}"
          data-action="inspect-zone"
          data-player="${p.id}"
          data-zone="graveyard"
          title="คลิกเพื่อดูการ์ดในสุสาน"
        >
          <div class="pile-tag">${uiIcon('grave', 11)} สุสาน</div>
          <div class="pile-num">${p.graveyard.length}</div>
        </div>
        <div
          class="pile-box exile-pile pile-clickable"
          data-exile-zone="${p.id}"
          data-action="inspect-zone"
          data-player="${p.id}"
          data-zone="exile"
          title="คลิกเพื่อดูการ์ดในโซน Exile"
        >
          <div class="pile-tag">${uiIcon('exile', 11)} Exile</div>
          <div class="pile-num">${p.exile.length}</div>
        </div>
      </div>
      <div class="pile-box" style="font-size:10px;color:#94a3b8;">
        เวทเทิร์นนี้: <strong style="color:#38bdf8">${p.spellsCastThisTurn}</strong>
      </div>
    </div>
  `;
}

function renderSideZonesRight(p: PlayerState, isBottom: boolean): string {
  const canSB = isBottom && canSoulbreakNow(state, p.id);
  const isHealPick =
    state.pendingChoice?.type === 'choose_heal_damage' &&
    state.pendingChoice.actor === p.id;
  const isSbCostPick =
    state.pendingChoice?.type === 'choose_sb_damage' &&
    state.pendingChoice.actor === p.id;

  const slotsHtml: string[] = [];
  for (let i = 0; i < 10; i++) {
    const c = p.damage[i];
    if (c) {
      const def = getCardDef(c.defId);
      const soulVal = soulbreakGain(p.id, def);
      const sbReady = !c.faceDown && canSB;
      const sbCostReady = !c.faceDown && isSbCostPick;
      const act = isHealPick
        ? 'pick-heal-damage'
        : sbCostReady
          ? 'pick-sb-damage'
          : sbReady
            ? 'soulbreak'
            : 'noop';
      slotsHtml.push(`
        <div
          class="dmg-chip ${c.faceDown ? 'face-down' : ''} ${sbReady || isHealPick || sbCostReady ? 'sb-ready' : ''} ${sbCostReady ? 'sb-cost-pick' : ''}"
          style="${c.faceDown ? '' : `background: linear-gradient(135deg, ${def.accentColor}cc, #1e293b 85%); border-color: ${def.accentColor};`}"
          data-action="${act}"
          data-player="${p.id}"
          data-uid="${c.uid}"
          data-hover-dmg="${p.id}:${c.uid}"
          ${isBottom && !c.faceDown ? `data-tut="${c.defId}"` : ''}
          title="${c.faceDown ? 'คว่ำแล้ว (ใช้ SB ไปแล้ว)' : sbCostReady ? `คลิกเพื่อคว่ำ "${def.name}" จ่ายค่า SB(1)` : `${def.name} (คลิกเพื่อ SB รับ Soul +${soulVal})`}"
        >
          ${
            c.faceDown
              ? `<span class="dmg-fd-mark">${uiIcon('close', 11)}</span>`
              : `<span class="dmg-icon">${factorGlyph(def.factor, 16)}</span><span class="dmg-soul">${uiIcon('soul', 11)}${soulVal}</span>`
          }
        </div>
      `);
    } else {
      const isFalsionMark = i === 4;
      slotsHtml.push(`
        <div class="dmg-slot-empty ${isFalsionMark ? 'falsion-mark' : ''}" title="${isFalsionMark ? 'ดาเมจใบที่ 5: เปิดสถานะ Falsion!' : `ช่องดาเมจ ${i + 1}`}">
          ${isFalsionMark ? `${uiIcon('falsion', 14)}5` : i + 1}
        </div>
      `);
    }
  }

  const falsion = isFalsion(p);
  return `
    <div class="side-zones">
      <div class="damage-zone ${falsion ? 'falsion-active' : ''}" data-dmg-zone="${p.id}">
        <div class="zone-header">
          <span class="zone-header-label">${falsion ? `${uiIcon('falsion', 16)} FALSION` : 'โซนดาเมจ'}</span>
          <span style="color:${p.damage.length >= 8 ? '#ef4444' : falsion ? '#fb923c' : '#fca5a5'}">${p.damage.length}/10</span>
        </div>
        <div class="damage-cards">
          ${slotsHtml.join('')}
        </div>
        ${canSB ? '<div style="font-size:9px;color:#7dd3fc;text-align:center;">คลิกการ์ดหงายเพื่อ SB</div>' : ''}
      </div>
    </div>
  `;
}

function renderBoardHalf(p: PlayerState, isBottom: boolean): string {
  const frontRow = `<div class="board-row">${FRONT_SLOTS.map((s) => renderBoardSlot(p, s, isBottom)).join('')}</div>`;
  const leaderRow = `<div class="leader-row">${renderLeaderSlot(p, isBottom)}</div>`;
  const backRow = `<div class="board-row">${BACK_SLOTS.map((s) => renderBoardSlot(p, s, isBottom)).join('')}</div>`;

  // Bottom player: Front (top), Leader (middle), Back (bottom)
  // Top player (mirror): Back (top), Leader (middle), Front (bottom facing us)
  const centerHtml = isBottom
    ? `<div class="side-313">${frontRow}${leaderRow}${backRow}</div>`
    : `<div class="side-313">${backRow}${leaderRow}${frontRow}</div>`;

  return `
    <div class="board-half" data-side="${p.id}" data-falsion="${tensionForDamage(p.damage.length)}">
      ${renderSideZonesLeft(p)}
      ${centerHtml}
      ${renderSideZonesRight(p, isBottom)}
    </div>
  `;
}

function renderActionBanner(): string {
  // Mulligan phase banner
  if (state.phase === 'Mulligan') {
    const canMe = canMulligan(state, viewingSide);
    if (canMe) {
      const count = mulliganSelected.size;
      const pName = state.players[viewingSide].name;
      return `
        <div class="action-banner mulligan-banner">
          <div class="action-banner-title">
            ${uiIcon('mulligan', 15)} เฟส Mulligan (${escapeHtml(pName)}) — คลิกการ์ดในมือที่อยากเปลี่ยนได้กี่ใบก็ได้ (1 ครั้ง)
          </div>
          <div style="font-size:11.5px;color:#cbd5e1;">
            ${count > 0 ? `เลือกไว้แล้ว ${count} ใบ · จะใส่กลับกอง สับ แล้วจั่วใหม่ ${count} ใบ` : 'ถ้าพอใจมือนี้แล้ว กด "เก็บมือนี้" ได้เลย'}
          </div>
          <div class="action-banner-btns">
            <button class="btn ${count > 0 ? 'btn-gold' : 'btn-primary'}" data-action="confirm-mulligan">
              ${count > 0 ? `${uiIcon('mulligan', 14)} เปลี่ยน ${count} ใบที่เลือก` : `${uiIcon('check', 14)} เก็บมือนี้ (ไม่เปลี่ยน)`}
            </button>
            ${
              count > 0
                ? `<button class="btn" data-action="clear-mulligan">ล้างที่เลือก</button>`
                : ''
            }
          </div>
        </div>
      `;
    }
    return `
      <div class="action-banner mulligan-banner">
        <div class="action-banner-title">${uiIcon('clock', 15)} เปลี่ยนมือเรียบร้อยแล้ว — กำลังรออีกฝั่งเลือก Mulligan...</div>
        ${
          mode === 'practice'
            ? `<div class="action-banner-btns"><button class="btn btn-primary" data-action="switch-side">สลับไปเลือกให้อีกฝั่ง</button></div>`
            : ''
        }
      </div>
    `;
  }

  // Pending choice banner
  if (state.pendingChoice) {
    const ch = state.pendingChoice;
    if ((mode === 'online' || mode === 'bot' || mode === 'tutorial') && ch.actor !== viewingSide) {
      return `
        <div class="action-banner">
          <div class="action-banner-title">${uiIcon('clock', 15)} ${mode === 'online' ? 'รอคู่แข่งตัดสินใจ...' : 'บอทกำลังคิด...'}</div>
        </div>
      `;
    }
    if (ch.type === 'choose_sb_damage') {
      const p = state.players[ch.actor];
      const faceUp = p.damage.filter((d) => !d.faceDown);
      const cardsHtml = faceUp
        .map((c) => {
          const d = getCardDef(c.defId);
          const soulVal = soulbreakGain(ch.actor, d);
          return renderVisualCard(d, {
            action: 'pick-sb-damage',
            uid: c.uid,
            badge: `Soul +${soulVal}`,
          });
        })
        .join('');
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${uiIcon('soul', 15)} ${escapeHtml(ch.prompt)}</div>
          <div class="banner-card-grid">${cardsHtml}</div>
          <div class="action-banner-btns">
            <button class="btn" data-action="cancel-choice">ยกเลิก</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_yes_no') {
      const actorP = state.players[ch.actor];
      const revealedCard = findCardByUid(actorP, ch.cardUid);
      const cardVisual =
        revealedCard && revealedCard.defId !== HIDDEN_DEF_ID
          ? `<div class="banner-card-showcase">${renderVisualCard(getCardDef(revealedCard.defId), { badge: 'การ์ดที่เปิดเจอ' })}</div>`
          : '';
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          ${cardVisual}
          <div class="action-banner-btns">
            <button class="btn btn-primary" data-action="choice-yes">${escapeHtml(ch.yesLabel)}</button>
            <button class="btn" data-action="choice-no">${escapeHtml(ch.noLabel)}</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_option') {
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${uiIcon('spark', 15)} ${escapeHtml(ch.prompt)}</div>
          <div class="action-banner-btns">
            ${ch.options.map((o) => `<button class="btn btn-gold" data-action="choice-option" data-option="${o.id}">${escapeHtml(o.label)}</button>`).join('')}
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_trigger_discard') {
      const actorP = state.players[ch.actor];
      const trigCard = findCardByUid(actorP, ch.cardUid);
      const cardVisual =
        trigCard && trigCard.defId !== HIDDEN_DEF_ID
          ? `<div class="banner-card-showcase">${renderVisualCard(getCardDef(trigCard.defId))}</div>`
          : '';
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          ${cardVisual}
          <div class="action-banner-btns">
            <button class="btn btn-primary" data-action="trigger-soul">รับ Soul +${previewSoulGain(state, ch.actor, 5)}</button>
            <button class="btn btn-gold" data-action="trigger-draw">จั่วการ์ด 1 ใบ</button>
            <button class="btn" data-action="cancel-choice">ยกเลิก</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_revealed_order') {
      const cardVisual =
        ch.card.defId !== HIDDEN_DEF_ID
          ? `<div class="banner-card-showcase">${renderVisualCard(getCardDef(ch.card.defId), { badge: 'หัวกองที่เปิดดู' })}</div>`
          : '';
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          ${cardVisual}
          <div class="action-banner-btns">
            <button class="btn btn-primary" data-action="reveal-top">วางบนสุดของกอง</button>
            <button class="btn btn-gold" data-action="reveal-bottom">วางใต้กอง</button>
          </div>
        </div>
      `;
    }
    if (ch.type === 'choose_grave_spell') {
      const p = state.players[ch.actor];
      const cardsHtml = ch.cardUids
        .map((uid) => {
          const c = p.graveyard.find((g) => g.uid === uid);
          if (!c) return '';
          const def = getCardDef(c.defId);
          return renderVisualCard(def, {
            action: 'pick-grave-spell',
            uid,
            badge: 'คลิกเพื่อร่าย',
            clickable: true,
          });
        })
        .join('');
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          <div class="banner-card-grid">${cardsHtml}</div>
        </div>
      `;
    }
    if (ch.type === 'choose_heal_damage') {
      const p = state.players[ch.actor];
      const cardsHtml = p.damage
        .map((c) => {
          const def = getCardDef(c.defId);
          return renderVisualCard(def, {
            action: 'pick-heal-damage',
            uid: c.uid,
            badge: c.faceDown ? 'คว่ำ · คลิกเพื่อฟื้น' : 'หงาย · คลิกเพื่อฟื้น',
            clickable: true,
          });
        })
        .join('');
      return `
        <div class="action-banner action-banner-visual">
          <div class="action-banner-title">${escapeHtml(ch.prompt)}</div>
          <div class="banner-card-grid">${cardsHtml}</div>
        </div>
      `;
    }
    return `
      <div class="action-banner">
        <div class="action-banner-title">${uiIcon('target', 15)} ${escapeHtml(ch.prompt)} (คลิกช่องที่เรืองแสงบนกระดาน)</div>
        ${
          isCancellableChoice()
            ? `<div class="action-banner-btns"><button class="btn" data-action="cancel-choice">${endsTurnIfSkipped() ? 'ไม่สร้าง · จบเทิร์น' : 'ยกเลิก'}</button></div>`
            : ''
        }
      </div>
    `;
  }

  // Combat defense banner
  if (state.combat) {
    const stats = getPendingAttackStats(state);
    const validInterceptors = getValidInterceptors(state);
    const targetingLeader = state.combat.targetSlot === 'leader';
    const defName = state.players[state.combat.targetOwner].name;

    if ((mode === 'online' || mode === 'bot' || mode === 'tutorial') && state.combat.targetOwner !== viewingSide) {
      return `
        <div class="action-banner">
          <div class="action-banner-title">
            ${uiIcon('swords', 15)} กำลังโจมตี ${targetingLeader ? `Leader (${escapeHtml(defName)})` : 'ยูนิต/Domain'} — พลังโจมตี ${stats.power} · BP ${stats.bp}
          </div>
          <div style="font-size:11px;color:#cbd5e1;">${uiIcon('clock', 13)} ${mode === 'online' ? 'รอคู่แข่งตั้งรับ / รับแทน...' : 'บอทกำลังตัดสินใจตั้งรับ...'}</div>
        </div>
      `;
    }

    const hint =
      targetingLeader && validInterceptors.length > 0
        ? 'คลิกยูนิตแถวหน้าสีฟ้าเพื่อ "รับแทน" หรือใช้เวท Quick / Soulbreak ก่อนกดยืนยัน'
        : 'สามารถใช้เวท Quick / ทิ้งการ์ดรับ Soul / Soulbreak ได้ก่อนกดยืนยัน';

    return `
      <div class="action-banner">
        <div class="action-banner-title">
          ${uiIcon('swords', 15)} กำลังโจมตี ${targetingLeader ? `Leader (${escapeHtml(defName)})` : 'ยูนิต/Domain'} — พลังโจมตี ${stats.power} · BP ${stats.bp}
        </div>
        <div style="font-size:11px;color:#cbd5e1;">${hint}</div>
        <div class="action-banner-btns">
          <button class="btn btn-danger" data-action="resolve-no-intercept">
            ${targetingLeader ? 'ไม่รับแทน (ปล่อยเข้า Leader)' : 'ยืนยันรับการโจมตี'}
          </button>
        </div>
      </div>
    `;
  }

  // Selected attacker banner
  if (selectedAttacker !== null) {
    const syncSlot = getValidSyncSlot(state, state.activePlayer, selectedAttacker);
    const willSync = selectedAttackForceSync ?? autoSync;
    const atkPow =
      getEffectivePower(state, state.activePlayer, selectedAttacker) +
      backAttackBonus(state.players[state.activePlayer], selectedAttacker);
    if (syncSlot !== null) {
      const syncInst = state.players[state.activePlayer].board[syncSlot];
      const syncBonus = syncInst?.defId === 'krov-archer' ? 1 : 0;
      const syncPow = getEffectivePower(state, state.activePlayer, syncSlot) + syncBonus;
      return `
        <div class="action-banner is-target-pick">
          <div class="action-banner-title">
            ${uiIcon('target', 15)} คลิกเป้าหมายฝั่งตรงข้ามเพื่อโจมตี · เลือกรูปแบบการโจมตีด้านล่าง (หรือคลิกตัวแถวหลังเพื่อสลับ)
          </div>
          <div class="action-banner-btns">
            <button class="btn sync-choice-btn ${willSync ? 'btn-gold is-selected' : ''}" data-action="set-attack-sync" data-sync="on">
              ${willSync ? uiIcon('check', 13) : uiIcon('spark', 13)} โจมตี + Synchronize (พลัง ${atkPow + syncPow})
            </button>
            <button class="btn sync-choice-btn ${!willSync ? 'btn-primary is-selected' : ''}" data-action="set-attack-sync" data-sync="off">
              ${!willSync ? uiIcon('check', 13) : uiIcon('sword', 13)} โจมตีเดี่ยว (พลัง ${atkPow})
            </button>
            <button class="btn" data-action="cancel-attack">ยกเลิกการเลือก</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="action-banner is-target-pick">
        <div class="action-banner-title">${uiIcon('target', 15)} คลิกเป้าหมายที่เรืองแสงสีแดงฝั่งตรงข้ามเพื่อโจมตี (พลัง ${atkPow})</div>
        <div class="action-banner-btns">
          <button class="btn" data-action="cancel-attack">ยกเลิกการเลือก</button>
        </div>
      </div>
    `;
  }

  return '';
}

function renderZoomPanel(): string {
  if (!hoveredCard) {
    return `<div class="zoom-empty">เอาเมาส์ชี้การ์ดใบใดก็ได้<br/>เพื่อดูรายละเอียดและเอฟเฟคภาษาไทยชัดๆ</div>`;
  }
  const { def, isEx, effectivePower, effectiveHp, effectiveMaxHp, effectiveCost, effectiveBp, base } =
    hoveredCard;
  const art = isEx ? def.exArt : def.art;
  const name = isEx ? def.exName ?? def.name : def.name;
  const text = isEx ? def.exText ?? def.text : def.text;
  const meta = FACTOR_META[def.factor];

  const stats: string[] = [];
  if (def.kind !== 'leader') {
    stats.push(`Cost: ${effectiveCost ?? def.cost}`);
    stats.push(`Soul: ${def.soul}`);
  } else {
    if (def.id === 'leader-vera') {
      stats.push(`พลัง: ${effectivePower ?? 0}`);
    }
    stats.push(`BP: ${effectiveBp ?? def.bp ?? 1}`);
    stats.push(isEx ? 'ร่าง EXCARD' : 'ร่างปกติ');
  }
  if (def.kind === 'unit' || def.kind === 'token') {
    stats.push(`พลัง: ${effectivePower ?? def.power ?? 0}${statNote(effectivePower, base?.power)}`);
    stats.push(`เลือด: ${effectiveHp ?? def.hp ?? 0}/${effectiveMaxHp ?? def.hp ?? 0}${statNote(effectiveMaxHp, base?.hp)}`);
    stats.push(`BP: ${effectiveBp ?? def.bp ?? 1}`);
  }
  if (def.keywords?.includes('counter')) {
    stats.push(
      `<span class="kw-chip" data-kw-id="counter" style="--kw-accent:#fb7185;" tabindex="0">${uiIcon('bolt', 12)} สวนกลับ</span>`
    );
  }
  if (def.keywords?.includes('leapGuard')) {
    stats.push(
      `<span class="kw-chip" data-kw-id="leapGuard" style="--kw-accent:#f9a8d4;" tabindex="0">${uiIcon('shield', 12)} โดดรับ</span>`
    );
  }

  return `
    ${
      art
        ? `<div class="zoom-card-art"><img src="${art}" alt="${escapeHtml(name)}" /></div>`
        : `<div class="zoom-card-art zoom-card-art-crest" style="background:radial-gradient(circle,${def.accentColor}66,#0f172a);color:${meta.color};">${factorIcon(def.factor, 42)}</div>`
    }
    <div style="font-size:13px;font-weight:700;color:var(--gold-bright);">${escapeHtml(name)}</div>
    <div class="zoom-stat-row">
      ${factorTags(def)}
      ${stats.map((s) => `<span class="zoom-tag">${s}</span>`).join('')}
    </div>
    <div class="zoom-card-meta">${formatCardTextWithKeywords(text)}</div>
  `;
}

/** Gear button contents: everything that is not a game move lives here. */
function renderSettings(): string {
  if (!settingsOpen) return '';
  const inGame = screen === 'game';
  const speedBtn =
    inGame && mode !== 'online'
      ? `<button class="btn btn-toggle ${isFastMode() ? '' : 'on'}" data-action="toggle-speed">
        ${uiIcon('fast', 14)} เอฟเฟค: ${isFastMode() ? 'เร็ว' : 'ปกติ'}
      </button>`
      : '';
  const leaveBtns = !inGame
    ? ''
    : mode === 'online'
      ? `<button class="btn btn-danger" data-action="leave-online">${uiIcon('exit', 14)} ออกจากห้อง</button>`
      : `<button class="btn" data-action="restart">${uiIcon('undo', 14)} ${mode === 'tutorial' ? 'เริ่มบทสอนใหม่' : 'เริ่มเกมใหม่'}</button>
      <button class="btn" data-action="back-menu">${uiIcon('home', 14)} เมนูหลัก</button>`;
  return `
    <div class="settings-pop ${inGame ? '' : 'settings-pop-menu'}" data-action="settings-hold" role="dialog" aria-label="ตั้งค่า">
      <div class="settings-title">${uiIcon('gear', 15)} ตั้งค่า</div>
      <button class="btn btn-toggle ${isSoundEnabled() ? 'on' : ''}" data-action="toggle-sound">
        ${isSoundEnabled() ? uiIcon('soundOn', 14) : uiIcon('soundOff', 14)} เสียงเอฟเฟค: ${isSoundEnabled() ? 'เปิด' : 'ปิด'}
      </button>
      <div class="bgm-control-bar" title="ปรับระดับเสียงเพลงประกอบ (BGM)">
        <button class="bgm-mini-btn ${isBgmMuted() ? 'muted' : ''}" data-action="bgm-toggle" title="${isBgmMuted() ? 'เปิดเพลง' : 'ปิดเสียงเพลง'}">
          ${isBgmMuted() ? uiIcon('soundOff', 13) : uiIcon('soundOn', 13)}
        </button>
        <button class="bgm-mini-btn" data-action="bgm-down" title="ลดเสียงเพลง">−</button>
        <input id="bgm-vol-slider" class="bgm-slider" type="range" min="0" max="100" step="1" value="${isBgmMuted() ? 0 : Math.round(getBgmVolume() * 100)}" />
        <button class="bgm-mini-btn" data-action="bgm-up" title="เพิ่มเสียงเพลง">+</button>
        <span id="bgm-vol-pct" class="bgm-pct">${isBgmMuted() ? 'ปิด' : `${Math.round(getBgmVolume() * 100)}%`}</span>
      </div>
      ${speedBtn}
      ${leaveBtns}
    </div>
  `;
}

function renderMenu(): string {
  return `
    <button class="btn settings-btn settings-btn-menu" data-action="toggle-settings" title="ตั้งค่า" aria-label="ตั้งค่า">${uiIcon('gear', 18)}</button>
    ${renderSettings()}
    ${renderMenuHall()}
  `;
}

function renderPracticeSetup(): string {
  const decks = getAllDecks();
  const d0 = getDeckById(practiceDeck0Id);
  const d1 = getDeckById(practiceDeck1Id);
  const v0 = validateDeck(d0);
  const v1 = validateDeck(d1);
  const canStart = v0.valid && v1.valid;

  const renderSelectedDeckShowcase = (side: 0 | 1, d: typeof d0, val: typeof v0) => {
    const lDef = getCardDef(d.leaderId);
    return `
      <div class="ps-selected-box ${val.valid ? '' : 'invalid'}">
        <div class="ps-selected-art">
          ${lDef.art ? `<img src="${lDef.art}" alt="" />` : `<div class="deck-choice-fallback">${uiIcon('shield', 34)}</div>`}
        </div>
        <div class="ps-deck-info">
          <div class="ps-deck-name" style="font-size:16px;">${escapeHtml(d.name)}</div>
          <div class="ps-deck-meta">
            <span>${d.builtIn ? 'เด็คเริ่มต้น' : 'เด็คที่จัดเอง'}</span>
            <span>·</span>
            ${factorTags(lDef, 'sm')}
          </div>
          <div class="ps-deck-badge ${val.valid ? 'ok' : 'bad'}">
            ${val.valid ? `${uiIcon('check', 12)} พร้อมเล่น (60 ใบ)` : `${uiIcon('warning', 12)} ${val.totalCards}/60 · Phenomenon ${val.triggerCount}/15`}
          </div>
          <div style="margin-top:8px;">
            <button class="btn btn-primary" data-action="ps-open-picker" data-side="${side}" style="width:auto;padding:6px 14px;font-size:12.5px;">
              ${uiIcon('cards', 13)} เปลี่ยนเด็ค (${decks.length} เด็ค)
            </button>
          </div>
        </div>
      </div>
    `;
  };

  const pickerModalHtml =
    pickingPracticeSide !== null
      ? (() => {
          const side = pickingPracticeSide;
          const currentId = side === 0 ? d0.id : d1.id;
          const listHtml = decks
            .map((d) => {
              const lDef = getCardDef(d.leaderId);
              const val = validateDeck(d);
              const active = d.id === currentId;
              return `
                <button
                  class="ps-deck-card ${active ? 'selected' : ''} ${!val.valid ? 'invalid' : ''}"
                  data-action="ps-pick-deck"
                  data-side="${side}"
                  data-deck-id="${escapeHtml(d.id)}"
                  type="button"
                >
                  <div class="deck-choice-art">
                    ${lDef.art ? `<img src="${lDef.art}" alt="" />` : `<div class="deck-choice-fallback">${uiIcon('shield', 28)}</div>`}
                  </div>
                  <div class="ps-deck-info">
                    <div class="ps-deck-name">${escapeHtml(d.name)}</div>
                    <div class="ps-deck-meta">
                      <span>${d.builtIn ? 'เด็คเริ่มต้น' : 'เด็คที่จัดเอง'}</span>
                      <span>·</span>
                      ${factorTags(lDef, 'sm')}
                    </div>
                    <div class="ps-deck-badge ${val.valid ? 'ok' : 'bad'}">
                      ${val.valid ? `${uiIcon('check', 11)} พร้อมเล่น (60 ใบ)` : `${uiIcon('warning', 11)} ${val.totalCards}/60 · Phenomenon ${val.triggerCount}/15`}
                    </div>
                  </div>
                  ${active ? `<div class="deck-choice-check">${uiIcon('check', 12)} ใช้อยู่</div>` : ''}
                </button>
              `;
            })
            .join('');
          return `
            <div class="zone-modal-backdrop" data-action="ps-close-picker">
              <div class="zone-modal" style="width:min(560px,92vw);" data-action="noop">
                <div class="zone-modal-header">
                  <div class="zone-modal-title">${uiIcon('cards', 17)} <span>เลือกเด็คให้ผู้เล่นฝั่งที่ ${side + 1} (P${side + 1})</span></div>
                  <button class="btn" data-action="ps-close-picker" style="width:auto;padding:5px 14px;">${uiIcon('close', 13)} ปิด</button>
                </div>
                <div class="zone-modal-body">
                  <div class="ps-deck-list" style="max-height:58vh;">${listHtml}</div>
                </div>
              </div>
            </div>
          `;
        })()
      : '';

  return `
    <div class="menu-screen" style="max-width: 920px;">
      <div class="lobby-card">
        <div class="lobby-header">
          <button class="btn" data-action="back-menu" style="width:auto;padding:6px 14px;">← กลับหน้าหลัก</button>
          <h2 class="lobby-title">${uiIcon('flask', 20)} เลือกเด็คก่อนเริ่มโหมดทดลอง</h2>
          <button class="btn btn-gold" data-action="go-deckbuilder" style="width:auto;padding:6px 14px;">${uiIcon('cards', 14)} จัดเด็คใหม่ / แก้ไข</button>
        </div>

        <div class="ps-grid">
          <div class="ps-col">
            <div class="ps-col-title">ผู้เล่นฝั่งที่ 1 (P1 · เริ่มก่อน)</div>
            ${renderSelectedDeckShowcase(0, d0, v0)}
          </div>
          <div class="ps-col">
            <div class="ps-col-title">ผู้เล่นฝั่งที่ 2 (P2 · เริ่มหลัง)</div>
            ${renderSelectedDeckShowcase(1, d1, v1)}
          </div>
        </div>

        ${
          !canStart
            ? `<div class="lobby-error">${uiIcon('warning', 14)} กรุณาเลือกเด็คที่จัดครบ 60 ใบและPhenomenon 15 ใบทั้ง 2 ฝั่ง (หรือเข้าไปเติมการ์ดใน Deck Builder)</div>`
            : ''
        }

        <div class="ps-footer">
          <button class="btn btn-primary lobby-big-btn" data-action="start-practice" ${canStart ? '' : 'disabled'} style="max-width:340px;">
            ${uiIcon('swords', 16)} เริ่มโหมดทดลอง (P1 vs P2)
          </button>
        </div>
      </div>
    </div>
    ${pickerModalHtml}
  `;
}

function renderBotSetup(): string {
  const decks = getAllDecks();
  const d0 = getDeckById(botDeck0Id);
  const d1 = getDeckById(botDeck1Id);
  const v0 = validateDeck(d0);
  const v1 = validateDeck(d1);
  const canStart = v0.valid && v1.valid;

  const renderSelectedDeckShowcase = (side: 0 | 1, d: typeof d0, val: typeof v0) => {
    const lDef = getCardDef(d.leaderId);
    return `
      <div class="ps-selected-box ${val.valid ? '' : 'invalid'}">
        <div class="ps-selected-art">
          ${lDef.art ? `<img src="${lDef.art}" alt="" />` : `<div class="deck-choice-fallback">${uiIcon('shield', 34)}</div>`}
        </div>
        <div class="ps-deck-info">
          <div class="ps-deck-name" style="font-size:16px;">${escapeHtml(d.name)}</div>
          <div class="ps-deck-meta">
            <span>${d.builtIn ? 'เด็คเริ่มต้น' : 'เด็คที่จัดเอง'}</span>
            <span>·</span>
            ${factorTags(lDef, 'sm')}
          </div>
          <div class="ps-deck-status ${val.valid ? 'ok' : 'bad'}">
            ${val.valid ? `${uiIcon('check', 12)} พร้อมเล่น (${val.totalCards} ใบ)` : `${uiIcon('warning', 12)} ${escapeHtml(val.errors[0] ?? 'ไม่ครบเงื่อนไข')}`}
          </div>
          <div class="ps-selected-actions">
            <button class="btn btn-gold" data-action="bot-open-picker" data-side="${side}" style="width:auto;padding:6px 14px;">
              ${uiIcon('cards', 13)} เปลี่ยนเด็ค
            </button>
          </div>
        </div>
      </div>
    `;
  };

  const pickerModalHtml =
    pickingBotSide !== null
      ? (() => {
          const side = pickingBotSide;
          const activeId = side === 0 ? botDeck0Id : botDeck1Id;
          const listHtml = decks
            .map((d) => {
              const lDef = getCardDef(d.leaderId);
              const val = validateDeck(d);
              const selected = d.id === activeId;
              return `
                <button class="ps-deck-card ${selected ? 'selected' : ''} ${val.valid ? '' : 'invalid'}"
                  data-action="bot-pick-deck" data-side="${side}" data-deck-id="${escapeHtml(d.id)}">
                  <div class="ps-deck-art">
                    ${lDef.art ? `<img src="${lDef.art}" alt="" />` : `<div class="deck-choice-fallback">${uiIcon('shield', 24)}</div>`}
                  </div>
                  <div class="ps-deck-info">
                    <div class="ps-deck-name">${escapeHtml(d.name)}</div>
                    <div class="ps-deck-meta">
                      <span>${d.builtIn ? 'เด็คเริ่มต้น' : 'เด็คที่จัดเอง'}</span>
                      <span>·</span>
                      ${factorTags(lDef, 'sm')}
                    </div>
                    <div class="ps-deck-status ${val.valid ? 'ok' : 'bad'}">
                      ${val.valid ? `${uiIcon('check', 12)} พร้อมเล่น (${val.totalCards} ใบ)` : `${uiIcon('warning', 12)} ${escapeHtml(val.errors[0] ?? 'ไม่ครบเงื่อนไข')}`}
                    </div>
                  </div>
                  ${selected ? `<div class="ps-selected-badge">${uiIcon('check', 13)} เลือกอยู่</div>` : ''}
                </button>
              `;
            })
            .join('');
          return `
            <div class="zone-modal-backdrop" data-action="bot-close-picker">
              <div class="zone-modal" style="width:min(560px,92vw);" data-action="noop">
                <div class="zone-modal-header">
                  <div class="zone-modal-title">${uiIcon('cards', 17)} <span>${side === 0 ? 'เลือกเด็คของคุณ' : 'เลือกเด็คให้บอท'}</span></div>
                  <button class="btn" data-action="bot-close-picker" style="width:auto;padding:5px 14px;">${uiIcon('close', 13)} ปิด</button>
                </div>
                <div class="zone-modal-body">
                  <div class="ps-deck-list" style="max-height:58vh;">${listHtml}</div>
                </div>
              </div>
            </div>
          `;
        })()
      : '';

  return `
    <div class="menu-screen" style="max-width: 920px;">
      <div class="lobby-card">
        <div class="lobby-header">
          <button class="btn" data-action="back-menu" style="width:auto;padding:6px 14px;">← กลับหน้าหลัก</button>
          <h2 class="lobby-title">${uiIcon('crown', 20)} สู้กับบอท (VS Bot)</h2>
          <button class="btn btn-gold" data-action="go-deckbuilder" style="width:auto;padding:6px 14px;">${uiIcon('cards', 14)} จัดเด็คใหม่ / แก้ไข</button>
        </div>

        <div class="ps-grid">
          <div class="ps-col">
            <div class="ps-col-title">เด็คของคุณ (เริ่มก่อน)</div>
            ${renderSelectedDeckShowcase(0, d0, v0)}
          </div>
          <div class="ps-col">
            <div class="ps-col-title">เด็คของบอท</div>
            ${renderSelectedDeckShowcase(1, d1, v1)}
          </div>
        </div>

        <div class="bot-diff-section">
          <div class="ps-col-title" style="margin-bottom:8px;">เลือกระดับความยากของบอท</div>
          <div class="bot-diff-grid">
            <button class="bot-diff-card ${botDifficulty === 'normal' ? 'selected normal' : ''}" data-action="bot-set-diff" data-diff="normal">
              <div class="bot-diff-title">${uiIcon('shield', 16)} ระดับธรรมดา</div>
              <div class="bot-diff-desc">เหมาะสำหรับฝึกเล่นและทดลองเด็คใหม่</div>
            </button>
            <button class="bot-diff-card ${botDifficulty === 'hard' ? 'selected hard' : ''}" data-action="bot-set-diff" data-diff="hard">
              <div class="bot-diff-title">${uiIcon('swords', 16)} ระดับยาก</div>
              <div class="bot-diff-desc">คู่ต่อสู้สุดท้าทายสำหรับผู้เล่นที่พร้อมลุยจริง</div>
            </button>
          </div>
        </div>

        <div class="ps-footer">
          <button class="btn btn-primary lobby-big-btn" data-action="start-bot" ${canStart ? '' : 'disabled'} style="max-width:360px;">
            ${uiIcon('swords', 16)} เริ่มสู้กับบอท (${botDifficulty === 'hard' ? 'ระดับยาก' : 'ระดับธรรมดา'})
          </button>
        </div>
      </div>
    </div>
    ${pickerModalHtml}
  `;
}

function renderTutorialCoach(): string {
  const step = TUTORIAL_STEPS[tutorialIndex];
  if (tutorialCompleted || !step) return '';
  const pct = Math.round(((tutorialIndex + 1) / TUTORIAL_STEPS.length) * 100);
  const last = tutorialIndex === TUTORIAL_STEPS.length - 1;
  return `
    <div class="tutorial-coach">
      <div class="tc-head">
        <span class="tc-step-pill">${uiIcon('spark', 12)} บทที่ ${step.chapter}/${TUTORIAL_CHAPTERS.length}</span>
        <span class="tc-topic">${escapeHtml(TUTORIAL_CHAPTERS[step.chapter - 1])}</span>
      </div>
      <div class="tc-progress"><div class="tc-progress-bar" style="width:${pct}%;"></div></div>
      <div class="tc-title">${escapeHtml(step.title)}</div>
      <div class="tc-inst">${escapeHtml(step.instruction)}</div>
      ${step.deepExplain ? `<div class="tc-deep">${escapeHtml(step.deepExplain)}</div>` : ''}
      ${step.tip ? `<div class="tc-tip">${uiIcon('bolt', 12)} <span>${escapeHtml(step.tip)}</span></div>` : ''}
      ${step.by === 'read' ? `<button class="btn btn-gold tc-next" data-action="tutorial-next">${last ? 'เล่นต่ออย่างอิสระ' : 'เข้าใจแล้ว ต่อไป'}</button>` : ''}
    </div>
  `;
}

function renderDeckPicker(): string {
  const keys = Object.keys(STARTER_DECKS) as DeckKey[];
  return `
    <div class="deck-picker-grid">
      ${keys
        .map((k) => {
          const d = STARTER_DECKS[k];
          const active = selectedDeck === k;
          return `
            <button class="deck-choice ${active ? 'selected' : ''}" data-action="pick-deck" data-deck="${k}" type="button">
              <div class="deck-choice-art">
                ${
                  d.art
                    ? `<img src="${d.art}" alt="${escapeHtml(d.short)}" />`
                    : `<div class="deck-choice-fallback">${factorIcon(getCardDef(d.recipe.leaderId).factor, 32)}</div>`
                }
              </div>
              <div class="deck-choice-info">
                <div class="deck-choice-name">${escapeHtml(d.short)}</div>
                <div class="deck-choice-factors">${factorTags(getCardDef(d.recipe.leaderId), 'sm')}</div>
              </div>
              ${active ? `<div class="deck-choice-check">${uiIcon('check', 12)} เลือกแล้ว</div>` : ''}
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderLobby(): string {
  const waitingHtml = roomCode
    ? `
      <div class="lobby-waiting-box">
        <div class="lobby-waiting-label">ส่งรหัสห้องนี้ให้เพื่อน</div>
        <div class="lobby-room-code">${escapeHtml(roomCode)}</div>
        <div class="lobby-waiting-actions">
          <button class="btn btn-primary" data-action="copy-code" style="width:auto;padding:8px 18px;">${uiIcon('copy', 14)} คัดลอกรหัสห้อง</button>
          <button class="btn btn-danger" data-action="cancel-room" style="width:auto;padding:8px 18px;">ยกเลิกห้อง</button>
        </div>
        <div class="lobby-waiting-status">
          ${uiIcon('clock', 14)} กำลังรอเพื่อนเข้าห้อง... (${lobbyPlayers.length}/2 คน)
        </div>
        <div class="lobby-player-list">
          ${lobbyPlayers
            .map(
              (lp) => `
            <div class="lobby-player-pill">
              <span class="lobby-player-name">${statusDot(lp.connected ? 'online' : 'offline')} ${escapeHtml(lp.name)}</span>
              <span class="lobby-player-deck">${escapeHtml(STARTER_DECKS[lp.deck].short)}</span>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `
    : `
      <div class="lobby-section">
        <label class="lobby-label" for="player-name-input">ชื่อของคุณ</label>
        <input
          id="player-name-input"
          class="lobby-input"
          type="text"
          maxlength="16"
          value="${escapeHtml(playerName)}"
          placeholder="ใส่ชื่อผู้เล่น..."
        />
      </div>

      <div class="lobby-section">
        <div class="lobby-label">เลือกเด็คเริ่มต้น (60 ใบ)</div>
        ${renderDeckPicker()}
      </div>

      <div class="lobby-actions-row">
        <div class="lobby-action-col">
          <button class="btn btn-gold lobby-big-btn" data-action="create-room">
            ${uiIcon('spark', 14)} สร้างห้องใหม่
          </button>
        </div>
        <div class="lobby-or">หรือ</div>
        <div class="lobby-action-col lobby-join-row">
          <input
            id="room-code-input"
            class="lobby-input lobby-code-input"
            type="text"
            maxlength="4"
            value="${escapeHtml(joinCode)}"
            placeholder="รหัส 4 ตัว"
          />
          <button class="btn btn-primary lobby-big-btn" data-action="join-room" style="width:auto;padding:10px 20px;">
            เข้าห้อง
          </button>
        </div>
      </div>
    `;

  return `
    <div class="menu-screen">
      <div class="lobby-card">
        <div class="lobby-header">
          <button class="btn" data-action="back-menu" style="width:auto;padding:6px 14px;">← กลับหน้าหลัก</button>
          <h2 class="lobby-title">${uiIcon('swords', 18)} เล่นกับเพื่อนออนไลน์</h2>
          <div class="lobby-net-pill ${netStatus === 'open' ? 'ok' : ''}">
            ${
              netStatus === 'open'
                ? `${statusDot('online')} เชื่อมต่อแล้ว`
                : netStatus === 'connecting' || netStatus === 'reconnecting'
                  ? `${statusDot('pending')} กำลังเชื่อมต่อ...`
                  : netStatus === 'error'
                    ? `${statusDot('offline')} เชื่อมต่อไม่ได้`
                    : `${statusDot('idle')} พร้อมเชื่อมต่อ`
            }
          </div>
        </div>

        ${lobbyError ? `<div class="lobby-error">${uiIcon('warning', 15)} <span>${escapeHtml(lobbyError)}</span></div>` : ''}
        ${waitingHtml}
      </div>
    </div>
  `;
}

function render(): void {
  const app = document.getElementById('app')!;
  const mood = screen === 'game' ? moodFromGame(state, viewingSide) : MENU_MOOD;
  setAmbientMood(screen === 'menu' ? menuMood() : mood);
  setSoundscapeMood(mood);
  setBgmMood({
    muffled: screen === 'game' && (state.phase === 'Mulligan' || state.winner !== null),
    tension: Math.max(mood.bottom.tension, mood.top.tension),
  });
  dangerVignette.style.setProperty('--danger', String(mood.bottom.tension));
  dangerVignette.classList.toggle('on', mood.bottom.tension > 0);
  if (screen !== 'game' || state.winner === null) stopFinisher();
  if (screen !== 'game') {
    cancelExcardScene();
    stopBattleBgm();
    clearTutorialSpotlight();
  }
  if (screen === 'menu') {
    clearCombatTargetingArrows();
    app.className = 'screen-full';
    app.innerHTML = renderMenu();
    return;
  }
  if (screen === 'lobby') {
    clearCombatTargetingArrows();
    app.className = 'screen-full';
    app.innerHTML = renderLobby();
    return;
  }
  if (screen === 'deckbuilder') {
    clearCombatTargetingArrows();
    const prevPoolScroll = document.querySelector<HTMLElement>('.db-pool-scroll')?.scrollTop ?? 0;
    const prevDeckScroll = document.querySelector<HTMLElement>('.db-deck-scroll')?.scrollTop ?? 0;
    app.className = 'screen-deckbuilder';
    app.innerHTML = renderDeckBuilder(deckBuilder);
    const nextPool = document.querySelector<HTMLElement>('.db-pool-scroll');
    const nextDeck = document.querySelector<HTMLElement>('.db-deck-scroll');
    if (nextPool) nextPool.scrollTop = prevPoolScroll;
    if (nextDeck) nextDeck.scrollTop = prevDeckScroll;
    return;
  }
  if (screen === 'practice-setup') {
    clearCombatTargetingArrows();
    app.className = 'screen-full';
    app.innerHTML = renderPracticeSetup();
    return;
  }
  if (screen === 'bot-setup') {
    clearCombatTargetingArrows();
    app.className = 'screen-full';
    app.innerHTML = renderBotSetup();
    return;
  }

  stopWarmTable();
  app.className = 'screen-game';
  const logScroll = app.querySelector('.log-box')?.scrollTop ?? 0;
  startBattleBgm();
  app.innerHTML = gameHtml(mood);

  if (logScroll > 0) app.querySelector('.log-box')!.scrollTop = logScroll;
  mountExcardAuras();
  mountFalsionFires();
  warmCamera();
  hideAirborneCards();

  if (state.combat) {
    const c = state.combat;
    requestAnimationFrame(() => {
      syncCombatTargetingArrows(
        `[data-slot-id="${c.attackerOwner}:${c.attackerSlot}"]`,
        `[data-slot-id="${c.targetOwner}:${c.targetSlot}"]`,
        c.syncSlot ? `[data-slot-id="${c.attackerOwner}:${c.syncSlot}"]` : null
      );
    });
  } else {
    clearCombatTargetingArrows();
  }

  if (mode === 'tutorial') {
    requestAnimationFrame(syncTutorialSpotlight);
  } else {
    clearTutorialSpotlight();
  }
}

/** The whole table as HTML, for the state of the match right now. */
function gameHtml(mood: AmbientMood): string {
  const isOnline = mode === 'online';
  const isBotMode = mode === 'bot';
  const isTutorial = mode === 'tutorial';
  const isSingleSeat = isOnline || isBotMode || isTutorial;
  const bottomP = state.players[viewingSide];
  const topP = state.players[opponentOf(viewingSide)];
  const activeP = state.players[state.activePlayer];

  const phaseBtnLabel =
    state.phase === 'Mulligan'
      ? 'เฟส Mulligan'
      : state.phase === 'Showdown'
        ? `เข้าสู่เฟส Battle ${uiIcon('swords', 14)}`
        : `จบเทิร์น ${uiIcon('fast', 14)}`;
  const phaseBtnDisabled =
    state.winner !== null ||
    state.pendingChoice !== null ||
    state.combat !== null ||
    state.phase === 'Mulligan' ||
    (isSingleSeat && state.activePlayer !== viewingSide);

  const leaderSkillReady = canUseLeaderSkill(state, viewingSide);
  const skillBlock = leaderSkillBlock(state, viewingSide);
  const leaderSkillLabel =
    bottomP.leader.defId === 'leader-illusia'
      ? `${uiIcon('spark', 14)} [ไพ่ในแขนเสื้อ] SB(1)`
      : bottomP.leader.defId === 'leader-vera'
        ? `${uiIcon('grave', 14)} [ปลุกซาก] SB(1)`
        : bottomP.leader.defId === 'leader-alice'
          ? bottomP.leader.excarded
            ? `${uiIcon('moon', 14)} [ฝันที่เป็นจริง] ใช้ ${bottomP.soulPool} Soul`
            : `${uiIcon('moon', 14)} [ฝันค้างคืน] ทำงานตอนจบเทิร์น`
          : bottomP.leader.defId === 'leader-mermuda'
            ? bottomP.leader.excarded
              ? `${uiIcon('spark', 14)} [สามเป็นหนึ่ง] เวท Cost 3 → ร่างแยก +3/+3`
              : `${uiIcon('spark', 14)} [เรียกคัมภีร์] SB(1) · พิธี ${bottomP.mermudaUsed?.length ?? 0}/3`
          : bottomP.leader.defId === 'leader-silas'
            ? bottomP.leader.excarded
              ? `${uiIcon('spark', 14)} [แปรผัน] ${Math.min(2, bottomP.backHitsThisTurn ?? 0)}/2`
              : `${uiIcon('swords', 14)} หน้า ${bottomP.frontAttackedThisTurn ? 1 : 0}/1 · หลัง ${bottomP.backAttackedThisTurn ? 1 : 0}/1 → Excard`
            : `${uiIcon('shield', 14)} [เรียกพล] SB(1)`;
  const veraDevourBtn =
    bottomP.leader.defId === 'leader-vera'
      ? `<button class="btn btn-danger" data-action="leader-devour" ${canUseVeraDevour(state, viewingSide) ? '' : 'disabled'}>
           ${uiIcon('bolt', 14)} [กลืนกิน] (${bottomP.leader.devourUsedThisTurn ?? 0}/2)
         </button>`
      : '';

  let winnerHtml = '';
  if (state.winner !== null && !finisherPlaying) {
    const story = renderChronicle(chronicle, state, {
      self: isSingleSeat ? viewingSide : 0,
      labels: isSingleSeat
        ? viewingSide === 0
          ? ['คุณ', isOnline ? 'คู่แข่ง' : 'บอท']
          : ['คู่แข่ง', 'คุณ']
        : ['ฝั่ง 1', 'ฝั่ง 2'],
      animate: !chronicleShown,
    });
    chronicleShown = true;
    const buttons = isOnline
      ? `<button class="btn btn-gold" data-action="leave-online">กลับหน้าล็อบบี้</button>`
      : `<button class="btn" data-action="back-menu">${uiIcon('home', 14)} เมนูหลัก</button>
         <button class="btn btn-gold" data-action="restart">เล่นใหม่อีกครั้ง</button>`;
    winnerHtml = `
      <div class="winner-overlay">
        <div class="winner-card ${story ? 'has-chronicle' : ''}">
          ${
            story ??
            `<h2 class="winner-title">${uiIcon('trophy', 26)} ${escapeHtml(state.players[state.winner].name)} ชนะ!</h2>
             <p class="winner-reason">${escapeHtml(state.winReason ?? '')}</p>`
          }
          <div class="winner-actions">${buttons}</div>
        </div>
      </div>`;
  }

  const onlineStatusHtml = isOnline
    ? `
      <div class="online-room-bar">
        <span>ห้อง: <strong>${escapeHtml(roomCode ?? '----')}</strong></span>
        <span class="online-opp-status ${opponentConnected ? 'opp-on' : 'opp-off'}">${statusDot(opponentConnected ? 'online' : 'offline')} ${opponentConnected ? 'คู่แข่งพร้อม' : 'คู่แข่งหลุด'}</span>
      </div>
    `
    : isBotMode
      ? `
      <div class="online-room-bar">
        <span>${uiIcon('crown', 13)} <strong>VS Bot</strong></span>
        <span class="online-opp-status ${botDifficulty === 'hard' ? 'opp-off' : 'opp-on'}">${botDifficulty === 'hard' ? 'ระดับยาก' : 'ระดับธรรมดา'}</span>
      </div>
    `
      : isTutorial
        ? `
      <div class="online-room-bar">
        <span>${uiIcon('spark', 13)} <strong>Tutorial</strong></span>
        <span class="online-opp-status opp-on">โหมดสอนเล่น</span>
      </div>
    `
        : '';

  const undoBtn =
    mode === 'practice'
      ? `<button class="btn" data-action="undo" ${undoStack.length === 0 ? 'disabled' : ''}>
        ${uiIcon('undo', 14)} ย้อนกลับ (Undo${undoStack.length > 0 ? ` ${undoStack.length}` : ''})
      </button>`
      : '';

  const rightTopControls = isSingleSeat
    ? ''
    : `
      <div class="seat-controls">
      <button class="btn btn-primary" data-action="switch-side">Switch Side (P${viewingSide + 1})</button>
      <button class="btn btn-toggle ${autoSwitch ? 'on' : ''}" data-action="toggle-autoswitch">
        Auto-Switch: ${autoSwitch ? 'ON' : 'OFF'}
      </button>
      </div>
    `;

  const tutorialCoachHtml = isTutorial ? renderTutorialCoach() : '';

  const onlineToastHtml = onlineToast
    ? `<div class="online-toast">${onlineToast.iconHtml}<span>${escapeHtml(onlineToast.text)}</span></div>`
    : '';

  return `
    <!-- Top-left: Bottom player's portrait (like reference layout) -->
    <div class="corner-portrait" style="grid-column:1;grid-row:1;">
      ${renderPortrait(bottomP, state.activePlayer === bottomP.id)}
    </div>

    <!-- Top-center: Opponent Hand -->
    <div class="opp-hand-bar" style="--hand-count:${topP.hand.length};">
      ${topP.hand.map((c) => renderHandCard(topP, c, false)).join('')}
    </div>

    <!-- Top-right: Top player's portrait -->
    <div class="corner-portrait" style="grid-column:3;grid-row:1;">
      ${renderPortrait(topP, state.activePlayer === topP.id)}
    </div>

    <!-- Left Controls & Battle Log -->
    <div class="left-panel ${logOpen ? 'log-open' : ''}">
      ${onlineStatusHtml}
      <div class="turn-status ${state.phase === 'Mulligan' ? 'turn-mulligan' : state.activePlayer === viewingSide ? 'turn-mine' : 'turn-opp'}" data-action="toggle-log">
        <div class="turn-header-row">
          <span class="turn-kicker">${state.phase === 'Mulligan' ? 'PREPARATION' : state.activePlayer === viewingSide ? 'YOUR TURN' : 'ENEMY TURN'}</span>
          <span class="turn-num">${state.turn}</span>
        </div>
        <div class="phase-name">${state.phase.toUpperCase()}</div>
        <div class="turn-player">${escapeHtml(activeP.name.split(' ')[0])}</div>
      </div>
      <div class="game-actions">
      <button class="btn btn-primary" data-action="next-phase" ${phaseBtnDisabled ? 'disabled' : ''}>
        ${phaseBtnLabel}
      </button>
      <button class="btn btn-gold" data-action="leader-skill" ${leaderSkillReady ? '' : 'disabled'}>
        ${leaderSkillLabel}${skillBlock ? `<small class="btn-why">${skillBlock}</small>` : ''}
      </button>
      ${veraDevourBtn}
      <button class="btn btn-toggle ${autoSync ? 'on' : ''}" data-action="toggle-sync">
        Auto-Sync: ${autoSync ? 'ON' : 'OFF'}
      </button>
      ${undoBtn}
      </div>
      <button class="btn settings-btn" data-action="toggle-settings" aria-expanded="${settingsOpen}">${uiIcon('gear', 14)} ตั้งค่า</button>
      <div class="log-box">
        ${renderBattleLog(state, isSingleSeat ? viewingSide : 0)}
      </div>
    </div>

    <!-- Center 2.5D Tilted Tabletop -->
    <div class="arena-wrapper">
      <div class="tabletop-mat ${state.pendingChoice?.type === 'choose_unit' && state.pendingChoice.actor === viewingSide ? 'choosing-target' : ''}" style="--aura-top:${mood.top.theme.glow};--aura-bottom:${mood.bottom.theme.glow};">
        <svg class="mat-circuits" viewBox="0 0 860 560" preserveAspectRatio="none" aria-hidden="true">
          <g stroke="rgba(56, 189, 248, 0.34)" stroke-width="1.6" fill="none">
            <path d="M 145 140 L 245 140 L 270 115 L 430 115 L 590 115 L 615 140 L 715 140" />
            <path d="M 145 420 L 245 420 L 270 445 L 430 445 L 590 445 L 615 420 L 715 420" />
            <path d="M 210 280 L 365 280 M 495 280 L 650 280" stroke="rgba(125, 211, 252, 0.45)" stroke-width="2" />
            <path d="M 320 140 L 320 220 L 390 220 M 540 140 L 540 220 L 470 220" />
            <path d="M 320 420 L 320 340 L 390 340 M 540 420 L 540 340 L 470 340" />
          </g>
          <g fill="rgba(125, 211, 252, 0.65)">
            <circle cx="245" cy="140" r="3" /><circle cx="615" cy="140" r="3" />
            <circle cx="245" cy="420" r="3" /><circle cx="615" cy="420" r="3" />
            <circle cx="320" cy="220" r="2.8" /><circle cx="540" cy="220" r="2.8" />
            <circle cx="320" cy="340" r="2.8" /><circle cx="540" cy="340" r="2.8" />
          </g>
        </svg>
        ${renderBoardHalf(topP, false)}
        <div class="mat-divider">
          <div class="phase-pill-center">
            <span class="phase-pill-gem">${uiIcon('soul', 11)}</span>
            <span class="phase-pill-text">EXCARD · ${state.phase.toUpperCase()}</span>
            <span class="phase-pill-gem">${uiIcon('soul', 11)}</span>
          </div>
        </div>
        ${renderBoardHalf(bottomP, true)}
      </div>
    </div>

    <!-- Right Controls & Zoom Preview -->
    <div class="right-panel">
      ${rightTopControls}
      <div class="zoom-panel" id="zoom-panel">
        ${renderZoomPanel()}
      </div>
    </div>

    <!-- Bottom Hand -->
    <div class="my-hand-bar" style="--hand-count:${bottomP.hand.length};">
      ${bottomP.hand.map((c) => renderHandCard(bottomP, c, true)).join('')}
    </div>

    ${renderActionBanner()}
    <div class="rotate-hint">หมุนมือถือเป็นแนวตั้ง<br/>เพื่อให้เห็นสนามครบทั้งสองฝั่ง</div>
    ${tutorialCoachHtml}
    ${renderZoneInspectorModal()}
    ${renderSettings()}
    ${renderContextMenu()}
    ${onlineToastHtml}
    ${winnerHtml}
  `;
}

function clearTutorialSpotlight(): void {
  document.getElementById('tutorial-spotlight-svg')?.remove();
}

function syncTutorialSpotlight(): void {
  if (screen !== 'game' || mode !== 'tutorial' || tutorialCompleted) {
    clearTutorialSpotlight();
    return;
  }
  const step = TUTORIAL_STEPS[tutorialIndex];
  const focus = (selectedAttacker !== null && step?.focusTarget) || step?.focus;
  if (!focus) {
    clearTutorialSpotlight();
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const cutouts: Array<{ x: number; y: number; w: number; h: number; r: number; isTarget: boolean }> = [];

  // Always keep the Tutorial Coach box brightly lit
  const coachEl = document.querySelector<HTMLElement>('.tutorial-coach');
  if (coachEl) {
    const r = coachEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      cutouts.push({ x: r.left - 4, y: r.top - 4, w: r.width + 8, h: r.height + 8, r: 14, isTarget: false });
    }
  }

  // Spotlight every interactive target for the current step
  const targets = document.querySelectorAll<HTMLElement>(focus);
  if (coachEl && isTouchUi() && targets.length > 0) {
    const spot = targets[0].getBoundingClientRect();
    const high = spot.top + spot.height / 2 < h / 2;
    if (coachEl.classList.contains('at-top') === high) {
      coachEl.classList.toggle('at-top', !high);
      cutouts.length = 0;
      const c = coachEl.getBoundingClientRect();
      cutouts.push({ x: c.left - 4, y: c.top - 4, w: c.width + 8, h: c.height + 8, r: 14, isTarget: false });
    }
  }
  targets.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      cutouts.push({ x: r.left - 5, y: r.top - 5, w: r.width + 10, h: r.height + 10, r: 12, isTarget: true });
    }
  });

  if (cutouts.length === 0) {
    clearTutorialSpotlight();
    return;
  }

  let svg = document.getElementById('tutorial-spotlight-svg') as SVGSVGElement | null;
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'tutorial-spotlight-svg';
    svg.setAttribute('class', 'tutorial-spotlight-svg');
    document.body.appendChild(svg);
  }

  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const maskRects = cutouts
    .map((c) => `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="${c.r}" fill="black" />`)
    .join('');
  const glowRings = cutouts
    .filter((c) => c.isTarget)
    .map(
      (c) =>
        `<rect class="tut-focus-ring" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="${c.r}" fill="none" stroke="#fde047" stroke-width="2.5" />`
    )
    .join('');

  svg.innerHTML = `
    <defs>
      <mask id="tut-spot-mask">
        <rect x="0" y="0" width="${w}" height="${h}" fill="white" />
        ${maskRects}
      </mask>
    </defs>
    <rect x="0" y="0" width="${w}" height="${h}" fill="rgba(3, 7, 18, 0.56)" mask="url(#tut-spot-mask)" />
    ${glowRings}
  `;
}

window.addEventListener('resize', () => {
  if (screen === 'game' && mode === 'tutorial') {
    syncTutorialSpotlight();
  }
});

document.addEventListener('transitionend', (e) => {
  if (screen === 'game' && mode === 'tutorial' && (e.target as HTMLElement).closest?.('.hand-card')) {
    syncTutorialSpotlight();
  }
});

function renderCardSheet(): string {
  if (!contextMenu) return '';
  return `
    <div class="card-sheet-shade" data-action="noop"></div>
    <div class="context-menu card-sheet" data-action="settings-hold" role="dialog" aria-label="รายละเอียดการ์ด">
      <div class="card-sheet-info">${renderZoomPanel()}</div>
      ${contextMenu.note ? `<p class="card-sheet-note">${escapeHtml(contextMenu.note)}</p>` : ''}
      <div class="card-sheet-actions">
        ${contextMenu.items
          .map(
            (item, i) =>
              `<button class="btn ${item.tone === 'danger' ? 'btn-danger' : item.tone === 'accent' ? 'btn-primary' : ''}" data-action="ctx-item" data-ctx-idx="${i}">${item.icon ? uiIcon(item.icon, 15) : ''} ${escapeHtml(item.label)}</button>`
          )
          .join('')}
        <button class="btn" data-action="noop">ปิด</button>
      </div>
    </div>`;
}

function renderContextMenu(): string {
  if (contextMenu?.sheet) return renderCardSheet();
  if (!contextMenu || contextMenu.items.length === 0) return '';
  const menuWidth = 215;
  const estHeight = 40 + contextMenu.items.length * 42;
  const left = Math.min(contextMenu.x, window.innerWidth - menuWidth - 10);
  const top = Math.min(contextMenu.y, window.innerHeight - estHeight - 10);

  return `
    <div class="context-menu" style="left:${Math.max(8, left)}px;top:${Math.max(8, top)}px;">
      <div class="context-menu-header">${escapeHtml(contextMenu.title)}</div>
      ${contextMenu.items
        .map(
          (item, i) => `
        <button class="context-menu-item ${item.tone ?? ''}" data-action="ctx-item" data-ctx-idx="${i}">
          ${item.icon ? uiIcon(item.icon, 14) : ''}<span>${escapeHtml(item.label)}</span>
        </button>`
        )
        .join('')}
    </div>
  `;
}

// Input syncing for lobby & deck builder fields (without losing focus while typing)
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'player-name-input') {
    playerName = el.value;
    localStorage.setItem('excard-player-name', playerName);
  } else if (el.id === 'room-code-input') {
    joinCode = el.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    el.value = joinCode;
  } else if (el.id === 'db-deck-name') {
    deckBuilder.editing.name = el.value;
    deckBuilder.dirty = true;
  } else if (el.id === 'bgm-vol-slider') {
    const pct = Math.max(0, Math.min(100, Number(el.value) || 0));
    setBgmVolume(pct / 100);
    const pctEl = document.getElementById('bgm-vol-pct');
    if (pctEl) pctEl.textContent = pct === 0 ? 'ปิด' : `${pct}%`;
  } else if (el.id === 'db-search-input') {
    deckBuilder.filter.search = el.value;
    const cursorPos = el.selectionStart ?? el.value.length;
    render();
    const fresh = document.getElementById('db-search-input') as HTMLInputElement | null;
    if (fresh) {
      fresh.focus();
      fresh.setSelectionRange(cursorPos, cursorPos);
    }
  }
});

document.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.id === 'db-deck-select') {
    switchDeck(deckBuilder, el.value, render);
  } else if (el.id === 'db-sort-select') {
    deckBuilder.filter.sort = el.value as DeckSortKey;
    playSfx('tap');
    render();
  }
});

// Subtle tactile UI click for menu, lobby, modal, and toggle controls
const UI_CLICK_ACTIONS = new Set([
  'inspect-zone',
  'close-zone-modal',
  'go-practice',
  'go-lobby',
  'back-menu',
  'pick-deck',
  'create-room',
  'join-room',
  'copy-code',
  'cancel-room',
  'leave-online',
  'toggle-mulligan',
  'clear-mulligan',
  'restart',
  'undo',
  'switch-side',
  'toggle-autoswitch',
  'toggle-sync',
  'toggle-speed',
  'toggle-settings',
  'select-attacker',
  'set-attack-sync',
  'toggle-selected-sync',
  'cancel-attack',
]);

// Event delegation
document.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (target?.dataset.action === 'settings-hold') return;
  if (screen === 'game' && isTouchUi() && !contextMenu && !settingsOpen && tapReadsCard(target?.dataset.action)) {
    if (openCardSheet(e.target as HTMLElement)) return;
    if (skipEffects()) return;
  }
  // Any click outside the settings panel closes it and still does its normal job
  const closeSettings =
    settingsOpen &&
    target?.dataset.action !== 'toggle-settings' &&
    !(e.target as HTMLElement).closest('.settings-pop');
  if (closeSettings) settingsOpen = false;
  if (!target) {
    if (contextMenu || closeSettings) {
      contextMenu = null;
      render();
    }
    return;
  }
  const action = target.dataset.action;
  if (action === 'ctx-item') {
    const idx = Number(target.dataset.ctxIdx);
    const item = contextMenu?.items[idx];
    contextMenu = null;
    if (item) {
      item.run();
      return;
    }
    render();
    return;
  }

  contextMenu = null;
  if (!action || action === 'noop') {
    render();
    return;
  }

  const player = Number(target.dataset.player) as PlayerId;
  const uid = target.dataset.uid ?? '';
  const slot = target.dataset.slot as SlotKey | 'leader';

  if (UI_CLICK_ACTIONS.has(action)) {
    playSfx('tap');
  }

  if (screen === 'deckbuilder' && handleDeckBuilderAction(deckBuilder, action, target, render)) {
    return;
  }

  switch (action) {
    // ===== DECK BUILDER & PRACTICE DECK SELECTOR =====
    case 'go-deckbuilder':
      playSfx('tap');
      deckBuilder = createDeckBuilderState(deckBuilder.editing.id);
      screen = 'deckbuilder';
      render();
      return;
    case 'go-practice-setup':
      playSfx('tap');
      // Coming from the deck builder: the deck on screen is the one to try
      if (screen === 'deckbuilder' && validateDeck(getDeckById(deckBuilder.editing.id)).valid) {
        practiceDeck0Id = getDeckById(deckBuilder.editing.id).id;
        localStorage.setItem('excard-practice-d0', practiceDeck0Id);
      }
      pickingPracticeSide = null;
      screen = 'practice-setup';
      render();
      return;
    case 'ps-open-picker': {
      const side = Number(target.dataset.side) as PlayerId;
      playSfx('tap');
      pickingPracticeSide = side;
      render();
      return;
    }
    case 'ps-close-picker':
      playSfx('tap');
      pickingPracticeSide = null;
      render();
      return;
    case 'ps-pick-deck': {
      const side = Number(target.dataset.side);
      const id = target.dataset.deckId;
      if (id) {
        playSfx('tap');
        if (side === 0) {
          practiceDeck0Id = id;
          localStorage.setItem('excard-practice-d0', id);
        } else {
          practiceDeck1Id = id;
          localStorage.setItem('excard-practice-d1', id);
        }
        pickingPracticeSide = null;
        render();
      }
      return;
    }
    case 'start-practice':
      playSfx('tap');
      enterPracticeMode();
      return;
    case 'go-bot-setup':
      playSfx('tap');
      pickingBotSide = null;
      screen = 'bot-setup';
      render();
      return;
    case 'menu-leader': {
      const key = target.dataset.leader;
      if (!isDeckKey(key)) return;
      playSfx('tap');
      showMenuLeader(key);
      setAmbientMood(menuMood());
      return;
    }
    case 'menu-ex':
      playSfx('tap');
      toggleMenuExcard();
      return;
    case 'menu-play':
      playSfx('tap');
      botDeck0Id = `builtin-${menuLeader()}`;
      localStorage.setItem('excard-bot-d0', botDeck0Id);
      pickingBotSide = null;
      screen = 'bot-setup';
      render();
      return;
    case 'bot-set-diff': {
      const diff = target.dataset.diff === 'hard' ? 'hard' : 'normal';
      playSfx('tap');
      botDifficulty = diff;
      localStorage.setItem('excard-bot-diff', diff);
      render();
      return;
    }
    case 'bot-open-picker': {
      const side = Number(target.dataset.side) as PlayerId;
      playSfx('tap');
      pickingBotSide = side;
      render();
      return;
    }
    case 'bot-close-picker':
      playSfx('tap');
      pickingBotSide = null;
      render();
      return;
    case 'bot-pick-deck': {
      const side = Number(target.dataset.side);
      const id = target.dataset.deckId;
      if (id) {
        playSfx('tap');
        if (side === 0) {
          botDeck0Id = id;
          localStorage.setItem('excard-bot-d0', id);
        } else {
          botDeck1Id = id;
          localStorage.setItem('excard-bot-d1', id);
        }
        pickingBotSide = null;
        render();
      }
      return;
    }
    case 'start-bot':
      playSfx('tap');
      enterBotMode();
      return;
    case 'start-tutorial':
      playSfx('tap');
      enterTutorialMode();
      return;
    // ===== ZONE INSPECTOR MODAL =====
    case 'inspect-zone': {
      const z = target.dataset.zone;
      if (z === 'graveyard' || z === 'exile' || (z === 'deck' && mode === 'practice')) {
        if (z === 'deck') deckFilter = 'all';
        inspectingZone = { player, zone: z };
        render();
      }
      return;
    }
    case 'deck-filter': {
      const f = target.dataset.filter;
      if (f === 'all' || f === 'trigger' || f === 'unit' || f === 'spell') {
        playSfx('tap');
        deckFilter = f;
        render();
      }
      return;
    }
    case 'deck-move': {
      if (mode !== 'practice') return;
      const dir = target.dataset.dir;
      const deck = state.players[player].deck;
      const idx = deck.findIndex((c) => c.uid === uid);
      if (idx === -1) return;
      saveUndoSnapshot();
      const [card] = deck.splice(idx, 1);
      if (dir === 'top') deck.unshift(card);
      else if (dir === 'bottom') deck.push(card);
      else if (dir === 'up') deck.splice(Math.max(0, idx - 1), 0, card);
      else if (dir === 'down') deck.splice(Math.min(deck.length, idx + 1), 0, card);
      playSfx('tap');
      render();
      return;
    }
    case 'deck-shuffle': {
      if (mode !== 'practice') return;
      saveUndoSnapshot();
      state.players[player].deck = shuffle(state.players[player].deck);
      playSfx('draw');
      render();
      return;
    }
    case 'close-zone-modal':
      inspectingZone = null;
      render();
      return;

    // ===== MENU & LOBBY ACTIONS =====
    case 'go-practice':
      enterPracticeMode();
      return;
    case 'go-lobby':
      screen = 'lobby';
      lobbyError = null;
      render();
      return;
    case 'back-menu':
      settingsOpen = false;
      stopBotLoop();
      leaveOnlineRoom(true);
      screen = 'menu';
      render();
      return;
    case 'pick-deck': {
      const dk = target.dataset.deck as DeckKey | undefined;
      if (isDeckKey(dk)) {
        selectedDeck = dk;
        localStorage.setItem('excard-deck', dk);
        render();
      }
      return;
    }
    case 'create-room': {
      lobbyError = null;
      const c = ensureConnection();
      c.send({ t: 'create', name: playerName.trim() || 'ผู้เล่น', deck: selectedDeck });
      render();
      return;
    }
    case 'join-room': {
      const code = joinCode.trim().toUpperCase();
      if (code.length !== 4) {
        lobbyError = 'กรุณาใส่รหัสห้อง 4 ตัวอักษร';
        render();
        return;
      }
      lobbyError = null;
      const c = ensureConnection();
      c.send({ t: 'join', code, name: playerName.trim() || 'ผู้เล่น', deck: selectedDeck });
      render();
      return;
    }
    case 'copy-code':
      if (roomCode && navigator.clipboard) {
        navigator.clipboard.writeText(roomCode).catch(() => {});
        lobbyError = null;
        showOnlineNotice(`คัดลอกรหัสห้อง ${roomCode} แล้ว`, uiIcon('copy', 15));
      }
      return;
    case 'cancel-room':
      leaveOnlineRoom(true);
      screen = 'lobby';
      render();
      return;
    case 'leave-online':
      settingsOpen = false;
      leaveOnlineRoom(true);
      screen = 'lobby';
      render();
      return;

    // ===== MULLIGAN ACTIONS =====
    case 'toggle-mulligan':
      if (canMulligan(state, viewingSide) && uid) {
        if (mulliganSelected.has(uid)) mulliganSelected.delete(uid);
        else mulliganSelected.add(uid);
        render();
      }
      return;
    case 'clear-mulligan':
      mulliganSelected.clear();
      render();
      return;
    case 'confirm-mulligan':
      if (canMulligan(state, viewingSide)) {
        const list = [...mulliganSelected];
        mulliganSelected.clear();
        dispatchAction({ type: 'mulligan', returnUids: list }, viewingSide);
      }
      return;

    // ===== PRACTICE-ONLY & LOCAL UI CONTROLS =====
    case 'restart':
      settingsOpen = false;
      if (mode === 'online') return;
      if (mode === 'bot') enterBotMode();
      else if (mode === 'tutorial') enterTutorialMode();
      else enterPracticeMode();
      return;
    case 'undo':
      if (mode === 'online') return;
      performUndo();
      clearCutInQueue();
      cancelPhaseSequence();
      newlyDrawnUids.clear();
      newlySummonedSlots.clear();
      render();
      return;
    case 'switch-side':
      if (mode === 'online') return;
      viewingSide = opponentOf(viewingSide);
      selectedAttacker = null;
      selectedAttackForceSync = null;
      mulliganSelected.clear();
      render();
      return;
    case 'toggle-autoswitch':
      if (mode === 'online') return;
      autoSwitch = !autoSwitch;
      render();
      return;
    case 'toggle-sync':
      autoSync = !autoSync;
      render();
      return;
    case 'toggle-log':
      if (isTouchUi()) logOpen = !logOpen;
      render();
      return;
    case 'toggle-settings':
      settingsOpen = !settingsOpen;
      render();
      return;
    case 'toggle-sound':
      if (toggleSound()) playSfx('tap');
      render();
      return;
    case 'bgm-toggle':
      toggleBgmMute();
      playSfx('tap');
      render();
      return;
    case 'bgm-down':
      adjustBgmVolume(-0.05);
      playSfx('tap');
      render();
      return;
    case 'bgm-up':
      adjustBgmVolume(0.05);
      playSfx('tap');
      render();
      return;
    case 'toggle-speed':
      if (mode === 'online') return;
      toggleFastMode();
      render();
      return;
    case 'tutorial-next':
      if (mode !== 'tutorial' || TUTORIAL_STEPS[tutorialIndex]?.by !== 'read' || isPhaseTransitionLocked()) return;
      playSfx('tap');
      tutorialIndex += 1;
      tutorialCompleted = tutorialIndex >= TUTORIAL_STEPS.length;
      render();
      scheduleBotTurnIfNeeded();
      return;
    case 'select-attacker':
      if (isPhaseTransitionLocked()) return;
      if (mode === 'tutorial' && !tutorialCompleted) {
        const want = TUTORIAL_STEPS[tutorialIndex]?.action?.(state);
        if (want?.type !== 'attack' || want.attackerSlot !== slot) {
          tutorialHint();
          render();
          return;
        }
      }
      selectedAttacker = selectedAttacker === slot ? null : slot;
      selectedAttackForceSync = null;
      if (selectedAttacker !== null && backRowCanAttack(state.players[state.activePlayer])) {
        // Silas: a partner that could still attack on its own must not be spent on Synchronize by accident
        const partner = getValidSyncSlot(state, state.activePlayer, selectedAttacker);
        if (partner && canAttackWith(state, state.activePlayer, partner)) selectedAttackForceSync = false;
      }
      const forced = selectedAttacker !== null ? getLeapGuardTargets(state, state.activePlayer, selectedAttacker) : [];
      if (forced.length > 0) {
        const defender = state.players[opponentOf(state.activePlayer)];
        const names = forced.map((s) => `"${getCardDef(defender.board[s]!.defId).name}"`).join(' หรือ ');
        showOnlineNotice(`โดดรับ · การโจมตีแรกของยูนิตต้องตี ${names} ก่อน`, uiIcon('shield', 15));
      }
      render();
      return;
    case 'set-attack-sync':
      if (selectedAttacker !== null) {
        selectedAttackForceSync = target.dataset.sync === 'on';
        render();
      }
      return;
    case 'toggle-selected-sync':
      if (selectedAttacker !== null) {
        const current = selectedAttackForceSync ?? autoSync;
        selectedAttackForceSync = !current;
        render();
      }
      return;
    case 'cancel-attack':
      selectedAttacker = null;
      selectedAttackForceSync = null;
      render();
      return;

    // ===== GAMEPLAY ACTIONS (SHARED BETWEEN PRACTICE & ONLINE) =====
    case 'cancel-choice':
      if (isCancellableChoice()) {
        dispatchAction({ type: 'cancel-choice' }, state.pendingChoice!.actor);
      }
      return;
    case 'next-phase':
      selectedAttacker = null;
      selectedAttackForceSync = null;
      dispatchAction({ type: 'next-phase' }, viewingSide);
      return;
    case 'leader-skill':
      dispatchAction({ type: 'leader-skill' }, viewingSide);
      return;
    case 'leader-devour':
      dispatchAction({ type: 'leader-devour' }, viewingSide);
      return;
    case 'unit-skill':
      e.stopPropagation();
      dispatchAction({ type: 'unit-skill', slot: slot as SlotKey }, player);
      return;
    case 'activate-excard':
      e.stopPropagation();
      dispatchAction({ type: 'activate-excard' }, player);
      return;
    case 'discard':
      e.stopPropagation();
      dispatchAction({ type: 'discard', uid }, player);
      return;
    case 'play-hand':
      dispatchAction({ type: 'play-hand', uid }, player);
      return;
    case 'soulbreak':
      dispatchAction({ type: 'soulbreak', uid }, player);
      return;
    case 'pick-slot':
      dispatchAction({ type: 'answer', answer: { slot: slot as SlotKey } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'pick-unit':
      dispatchAction(
        { type: 'answer', answer: { targetOwner: player, targetSlot: slot as SlotKey | 'leader' } },
        state.pendingChoice?.actor ?? viewingSide
      );
      return;
    case 'pick-grave-spell':
      dispatchAction({ type: 'answer', answer: { cardUid: uid } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'pick-heal-damage':
      dispatchAction({ type: 'answer', answer: { cardUid: uid } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'pick-sb-damage':
      dispatchAction({ type: 'answer', answer: { cardUid: uid } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'choice-yes':
      dispatchAction({ type: 'answer', answer: { yes: true } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'choice-no':
      dispatchAction({ type: 'answer', answer: { yes: false } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'choice-option':
      dispatchAction({ type: 'answer', answer: { option: target.dataset.option } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'trigger-soul':
      dispatchAction({ type: 'answer', answer: { drawInstead: false } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'trigger-draw':
      dispatchAction({ type: 'answer', answer: { drawInstead: true } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'reveal-top':
      dispatchAction({ type: 'answer', answer: { putOnTop: true } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'reveal-bottom':
      dispatchAction({ type: 'answer', answer: { putOnTop: false } }, state.pendingChoice?.actor ?? viewingSide);
      return;
    case 'attack-target':
      if (selectedAttacker !== null) {
        const atk = selectedAttacker;
        const useSync = selectedAttackForceSync ?? autoSync;
        selectedAttacker = null;
        selectedAttackForceSync = null;
        dispatchAction({ type: 'attack', attackerSlot: atk, targetSlot: slot, useSync }, state.activePlayer);
      }
      return;
    case 'pick-intercept':
      dispatchAction({ type: 'intercept', slot: slot as FrontSlotKey }, state.combat?.targetOwner ?? viewingSide);
      return;
    case 'resolve-no-intercept':
      dispatchAction({ type: 'intercept', slot: null }, state.combat?.targetOwner ?? viewingSide);
      return;
  }
});

// Hover preview updates ONLY the zoom panel (no full re-render flicker!)
document.addEventListener('mouseover', (e) => {
  if (screen === 'deckbuilder') {
    const dbEl = (e.target as HTMLElement).closest<HTMLElement>('[data-db-hover]');
    if (dbEl && dbEl.dataset.dbHover && dbEl.dataset.dbHover !== deckBuilder.hoveredDefId) {
      deckBuilder.hoveredDefId = dbEl.dataset.dbHover;
      updateDeckBuilderHoverPreview(dbEl.dataset.dbHover);
    }
    return;
  }

  // A tap also sends this event; on a phone the card sheet reads the card instead
  if (isTouchUi()) return;
  const el = (e.target as HTMLElement).closest<HTMLElement>(CARD_SELECTOR);
  if (!el) return;
  pointAtCard(el);

  hideKeywordTooltip();
  const zoom = document.getElementById('zoom-panel');
  if (zoom) zoom.innerHTML = renderZoomPanel();
});

/** Any card face on the table, in a hand or in a list. */
const CARD_SELECTOR =
  '[data-hover-hand], [data-hover-board], [data-hover-leader], [data-hover-dmg], [data-hover-def]';

/** Makes this the card the zoom panel (or the card sheet on a phone) describes. False when its face is hidden. */
function pointAtCard(el: HTMLElement): boolean {
  const before = hoveredCard;
  hoveredCard = null;
  if (el.dataset.hoverDef) {
    const defId = el.dataset.hoverDef;
    if (defId !== HIDDEN_DEF_ID) {
      hoveredCard = { def: getCardDef(defId), isEx: el.dataset.hoverEx !== undefined };
    }
  } else if (el.dataset.hoverLeader !== undefined) {
    const pid = Number(el.dataset.hoverLeader) as PlayerId;
    const p = state.players[pid];
    hoveredCard = {
      def: getCardDef(p.leader.defId),
      isEx: p.leader.excarded,
      effectivePower: p.leader.defId === 'leader-vera' ? getEffectivePower(state, pid, 'leader') : undefined,
      effectiveBp: getEffectiveBp(state, pid, 'leader'),
    };
  } else if (el.dataset.hoverHand) {
    const [pidStr, uid] = el.dataset.hoverHand.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].hand.find((h) => h.uid === uid);
    if (c && c.defId !== HIDDEN_DEF_ID) {
      hoveredCard = {
        def: getCardDef(c.defId),
        effectiveCost: getEffectiveCost(state, pid, c),
      };
    }
  } else if (el.dataset.hoverBoard) {
    const [pidStr, slot] = el.dataset.hoverBoard.split(':');
    const pid = Number(pidStr) as PlayerId;
    const s = slot as SlotKey;
    const c = state.players[pid].board[s];
    if (c) {
      hoveredCard = {
        def: getCardDef(c.defId),
        effectivePower: getEffectivePower(state, pid, s),
        base: getBaseStats(c),
        effectiveHp: getCurrentHp(state, pid, s),
        effectiveMaxHp: getEffectiveMaxHp(state, pid, s),
        effectiveBp: getEffectiveBp(state, pid, s),
      };
    }
  } else if (el.dataset.hoverDmg) {
    const [pidStr, uid] = el.dataset.hoverDmg.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].damage.find((d) => d.uid === uid);
    if (c && !c.faceDown) {
      hoveredCard = { def: getCardDef(c.defId) };
    }
  }
  if (hoveredCard) return true;
  hoveredCard = before;
  return false;
}

/** Phones: everything about one card, with what can be done with it right now. */
function openCardSheet(from: HTMLElement): boolean {
  const el = from.closest<HTMLElement>(CARD_SELECTOR);
  if (screen !== 'game' || !el || !pointAtCard(el)) return false;
  const { title, items } = isPhaseTransitionLocked() ? { title: '', items: [] } : cardActions(el);
  let note = '';
  if (el.dataset.hoverHand) {
    const [pidStr, uid] = el.dataset.hoverHand.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].hand.find((h) => h.uid === uid);
    const lacking = c ? getEffectiveCost(state, pid, c) - state.players[pid].soulPool : 0;
    if (pid === viewingSide && state.activePlayer === pid && lacking > 0) note = `ขาดอีก ${lacking} Soul จึงจะเล่นใบนี้ได้`;
  }
  playSfx('tap');
  contextMenu = { x: 0, y: 0, title, items, sheet: true, note };
  render();
  return true;
}

initLongPress((el) => (el.closest('.context-menu') ? false : openCardSheet(el)));

/** On a phone these taps open the card first instead of acting at once: a finger is easy to misplace. */
function tapReadsCard(action: string | undefined): boolean {
  return !action || action === 'noop' || action === 'play-hand' || action === 'soulbreak';
}

// Auto-rejoin if user refreshed during an active online match
const savedSession = loadSession();
if (savedSession) {
  screen = 'lobby';
  const c = ensureConnection();
  c.send({ t: 'rejoin', code: savedSession.code, token: savedSession.token });
}
render();

/** What a table looks like in the middle of a match, for warmTable. Nothing here touches the real match. */
function rehearsalHtml(phase: 'Mulligan' | 'Showdown'): string {
  const real = state;
  state = structuredClone(real);
  try {
    if (phase === 'Showdown') {
      state.phase = 'Showdown';
      for (const p of state.players) {
        const units = p.deck.filter((c) => getCardDef(c.defId).kind === 'unit').slice(0, 2);
        [p.board.front0, p.board.back1] = units;
        if (units[1]) units[1].rested = true;
        p.damage = p.deck.slice(-2);
        p.graveyard = p.deck.slice(-4, -2);
        p.soulPool = 5;
      }
    }
    return gameHtml(moodFromGame(state, viewingSide)) + phaseBannerHtml();
  } finally {
    state = real;
  }
}
// After the page has settled and the flames are ready
setTimeout(() => {
  if (screen !== 'game') void warmTable([() => rehearsalHtml('Mulligan'), () => rehearsalHtml('Showdown')]);
}, 2200);

// Right-click context menu on any actionable card
document.addEventListener('contextmenu', (e) => {
  if (screen === 'deckbuilder') {
    const tile = (e.target as HTMLElement).closest<HTMLElement>('[data-def-id]');
    if (tile && tile.dataset.defId) {
      e.preventDefault();
      handleDeckBuilderAction(deckBuilder, 'db-remove-card', tile, render);
    }
    return;
  }
  if (screen === 'game' && isTouchUi()) {
    // Android sends this for a long press, which already opened the card sheet
    e.preventDefault();
    return;
  }
  if (screen !== 'game' || isPhaseTransitionLocked()) return;
  const el = (e.target as HTMLElement).closest<HTMLElement>(
    '[data-hover-hand], [data-hover-board], [data-hover-leader], [data-hover-dmg]'
  );
  if (!el) {
    if (contextMenu) {
      contextMenu = null;
      render();
    }
    return;
  }

  const { title, items } = cardActions(el);
  if (items.length > 0) {
    e.preventDefault();
    contextMenu = { x: e.clientX, y: e.clientY, title, items };
    render();
  }
});

/** Every move this card allows its owner to make right now. */
function cardActions(el: HTMLElement): { title: string; items: ContextMenuItem[] } {
  const items: ContextMenuItem[] = [];
  let title = '';

  if (el.dataset.hoverHand) {
    const [pidStr, uid] = el.dataset.hoverHand.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].hand.find((h) => h.uid === uid);
    if (c && c.defId !== HIDDEN_DEF_ID && pid === viewingSide) {
      const def = getCardDef(c.defId);
      title = def.name;
      if (canPlayCardNow(state, pid, c)) {
        const cost = getEffectiveCost(state, pid, c);
        const verb =
          def.kind === 'unit'
            ? 'ลงสนาม'
            : def.kind === 'domain'
              ? 'วาง Domain'
              : 'ร่ายเวท';
        items.push({
          label: `${verb} (จ่าย ${cost} Soul)`,
          tone: 'accent',
          run: () => dispatchAction({ type: 'play-hand', uid }, pid),
        });
      }
      if (canDiscardForSoulNow(state, pid)) {
        if (def.kind === 'trigger') {
          items.push({
            label: `ทิ้งรับ Soul (+${previewSoulGain(state, pid, 5)})`,
            run: () => dispatchAction({ type: 'discard-trigger', uid, drawInstead: false }, pid),
          });
          items.push({
            label: 'ทิ้งเพื่อจั่ว 1 ใบ',
            run: () => dispatchAction({ type: 'discard-trigger', uid, drawInstead: true }, pid),
          });
        } else {
          items.push({
            label: `ทิ้งรับ Soul (+${previewSoulGain(state, pid, def.soul)})`,
            run: () => dispatchAction({ type: 'discard', uid }, pid),
          });
        }
      }
    }
  } else if (el.dataset.hoverBoard) {
    const [pidStr, slotStr] = el.dataset.hoverBoard.split(':');
    const pid = Number(pidStr) as PlayerId;
    const s = slotStr as SlotKey;
    const c = state.players[pid].board[s];
    if (c && pid === viewingSide) {
      const def = getCardDef(c.defId);
      title = def.name;
      if (canAttackWith(state, pid, s)) {
        const syncSlot = getValidSyncSlot(state, pid, s);
        if (syncSlot) {
          items.push({
            label: 'โจมตี + Synchronize',
            icon: 'swords',
            tone: 'danger',
            run: () => {
              selectedAttacker = s;
              selectedAttackForceSync = true;
              render();
            },
          });
          items.push({
            label: 'โจมตีเดี่ยว (ไม่ Sync)',
            icon: 'sword',
            run: () => {
              selectedAttacker = s;
              selectedAttackForceSync = false;
              render();
            },
          });
        } else {
          items.push({
            label: 'โจมตี (เลือกเป้าหมาย)',
            icon: 'swords',
            tone: 'danger',
            run: () => {
              selectedAttacker = s;
              selectedAttackForceSync = false;
              render();
            },
          });
        }
      }
      if (
        state.combat &&
        state.combat.targetOwner === pid &&
        state.pendingChoice === null &&
        getValidInterceptors(state).includes(s as FrontSlotKey)
      ) {
        items.push({
          label: 'รับแทนให้ Leader',
          icon: 'shield',
          tone: 'accent',
          run: () => {
            dispatchAction({ type: 'intercept', slot: s as FrontSlotKey }, pid);
          },
        });
      }
    }
  } else if (el.dataset.hoverLeader !== undefined) {
    const pid = Number(el.dataset.hoverLeader) as PlayerId;
    if (pid === viewingSide) {
      const p = state.players[pid];
      const def = getCardDef(p.leader.defId);
      title = p.leader.excarded ? (def.exName ?? def.name) : def.name;
      if (canActivateExcard(state, pid)) {
        items.push({
          label: 'ปลุกพลัง EXCARD!',
          icon: 'crown',
          tone: 'accent',
          run: () => dispatchAction({ type: 'activate-excard' }, pid),
        });
      }
      if (canUseLeaderSkill(state, pid)) {
        const isIllusia = p.leader.defId === 'leader-illusia';
        const isVera = p.leader.defId === 'leader-vera';
        const isAlice = p.leader.defId === 'leader-alice';
        items.push({
          label: isIllusia
            ? 'ใช้ [ไพ่ในแขนเสื้อ] SB(1)'
            : isVera
              ? 'ใช้ [ปลุกซาก] SB(1)'
              : isAlice
                ? `ใช้ [ฝันที่เป็นจริง] (${p.soulPool} Soul)`
                : p.leader.defId === 'leader-mermuda'
                  ? 'ใช้ [เรียกคัมภีร์] SB(1)'
                  : 'ใช้ [เรียกพล] SB(1)',
          icon: isIllusia ? 'spark' : isVera ? 'grave' : isAlice ? 'moon' : 'shield',
          tone: 'accent',
          run: () => dispatchAction({ type: 'leader-skill' }, pid),
        });
      }
      if (canUseVeraDevour(state, pid)) {
        items.push({
          label: `ใช้ [กลืนกิน] (${p.leader.devourUsedThisTurn ?? 0}/2)`,
          icon: 'bolt',
          tone: 'danger',
          run: () => dispatchAction({ type: 'leader-devour' }, pid),
        });
      }
    }
  } else if (el.dataset.hoverDmg) {
    const [pidStr, uid] = el.dataset.hoverDmg.split(':');
    const pid = Number(pidStr) as PlayerId;
    const c = state.players[pid].damage.find((d) => d.uid === uid);
    if (c && pid === viewingSide) {
      const def = getCardDef(c.defId);
      title = c.faceDown ? 'การ์ดคว่ำ' : def.name;
      if (state.pendingChoice?.type === 'choose_heal_damage' && state.pendingChoice.actor === pid) {
        items.push({
          label: 'เลือกใบนี้ลงสุสาน',
          icon: 'heart',
          tone: 'accent',
          run: () => dispatchAction({ type: 'answer', answer: { cardUid: uid } }, pid),
        });
      } else if (!c.faceDown && canSoulbreakNow(state, pid)) {
        const gain = soulbreakGain(pid, def);
        items.push({
          label: `Soulbreak รับ Soul (+${gain})`,
          icon: 'soul',
          tone: 'accent',
          run: () => dispatchAction({ type: 'soulbreak', uid }, pid),
        });
      }
    }
  }

  return { title, items };
}

/** Jumps past whatever is playing: Space on a keyboard, a tap on an empty spot on a phone. */
function skipEffects(): boolean {
  return skipFinisher() || skipExcardScene() || skipPhaseStep() || skipBeats();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && settingsOpen) {
    settingsOpen = false;
    render();
    return;
  }
  if (screen !== 'game') return;
  if (e.key === 'Escape') {
    if (inspectingZone) {
      inspectingZone = null;
      render();
    } else if (contextMenu) {
      contextMenu = null;
      render();
    } else if (selectedAttacker !== null) {
      selectedAttacker = null;
      selectedAttackForceSync = null;
      render();
    } else if (isCancellableChoice() && !endsTurnIfSkipped()) {
      dispatchAction({ type: 'cancel-choice' }, state.pendingChoice!.actor);
    }
  } else if (e.key === ' ') {
    if (!skipEffects()) skipCurrentCutIn();
  } else if (mode === 'practice' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    performUndo();
    render();
  }
});

initKeywordTooltips();
