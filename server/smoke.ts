// Quick 2-player online smoke test: run the server (npm run dev:server) then `npx tsx server/smoke.ts`.
import { WebSocket } from 'ws';
import { getCardDef } from '../shared/cards';
import { ServerMsg } from '../shared/protocol';
import { GameState } from '../shared/types';

const URL = process.env.WS_URL ?? 'ws://localhost:8787/ws';

function client(label: string) {
  const ws = new WebSocket(URL);
  const inbox: ServerMsg[] = [];
  let waiter: (() => void) | null = null;
  ws.on('message', (d) => {
    inbox.push(JSON.parse(d.toString()));
    waiter?.();
  });
  const next = async (pred: (m: ServerMsg) => boolean, ms = 3000): Promise<ServerMsg> => {
    const deadline = Date.now() + ms;
    for (;;) {
      const i = inbox.findIndex(pred);
      if (i >= 0) return inbox.splice(i, 1)[0];
      if (Date.now() > deadline) throw new Error(`${label}: timeout waiting for message`);
      await new Promise<void>((r) => {
        waiter = r;
        setTimeout(r, 100);
      });
    }
  };
  const open = new Promise<void>((r) => ws.on('open', () => r()));
  return { ws, next, open, send: (m: unknown) => ws.send(JSON.stringify(m)), inbox };
}

function check(cond: unknown, msg: string) {
  if (!cond) throw new Error('FAIL: ' + msg);
  console.log('  ok -', msg);
}

const A = client('A');
const B = client('B');
await Promise.all([A.open, B.open]);

A.send({ t: 'create', name: 'Alice', deck: 'illusia' });
const roomA = (await A.next((m) => m.t === 'room')) as Extract<ServerMsg, { t: 'room' }>;
check(/^[A-Z]{4}$/.test(roomA.code), `room created with code ${roomA.code}`);

B.send({ t: 'join', code: roomA.code.toLowerCase(), name: 'Bob', deck: 'krov' });
const sA = (await A.next((m) => m.t === 'state')) as Extract<ServerMsg, { t: 'state' }>;
const sB = (await B.next((m) => m.t === 'state')) as Extract<ServerMsg, { t: 'state' }>;
check(sA.seat !== sB.seat, `seats differ (A=${sA.seat}, B=${sB.seat})`);
check(sA.state.phase === 'Mulligan', 'game starts in Mulligan phase');

const oppOfA = sA.state.players[sA.seat === 0 ? 1 : 0];
check(oppOfA.hand.every((c) => c.defId === 'hidden'), "A cannot see B's hand");
check(sA.state.players[sA.seat].hand.every((c) => c.defId !== 'hidden'), 'A sees own hand');
check(sA.state.players[sA.seat].deck.every((c) => c.defId === 'hidden'), 'deck order hidden');

// Cheating attempt: B tries to act for the wrong phase / turn
B.send({ t: 'action', action: { type: 'next-phase' } });
const errB = await B.next((m) => m.t === 'error');
check(errB.t === 'error', `illegal action rejected: "${(errB as { msg: string }).msg}"`);

// Mulligan: A returns 2 cards, B keeps
const aHand = sA.state.players[sA.seat].hand;
A.send({ t: 'action', action: { type: 'mulligan', returnUids: aHand.slice(0, 2).map((c) => c.uid) } });
const afterA = (await A.next((m) => m.t === 'state')) as Extract<ServerMsg, { t: 'state' }>;
check(
  afterA.state.players[sA.seat].hand.length === aHand.length,
  `A still has ${aHand.length} cards after mulligan`
);
check(afterA.state.mulliganDone?.[sA.seat] === true, 'A mulligan recorded');

B.send({ t: 'action', action: { type: 'mulligan', returnUids: [] } });
const started = (await B.next((m) => m.t === 'state' && m.state.phase === 'Showdown')) as Extract<
  ServerMsg,
  { t: 'state' }
>;
check(started.state.phase === 'Showdown', 'both mulligans done -> Showdown');

// First player discards a card for Soul
const first = started.seat === 0 ? B : A;
const firstState: GameState = started.seat === 0 ? started.state : ((await A.next((m) => m.t === 'state' && m.state.phase === 'Showdown')) as Extract<ServerMsg, { t: 'state' }>).state;
const nonTrigger = firstState.players[0].hand.find((c) => getCardDef(c.defId).kind !== 'trigger');
if (nonTrigger) {
  first.send({ t: 'action', action: { type: 'discard', uid: nonTrigger.uid } });
  const s = (await first.next((m) => m.t === 'state' && m.state.players[0].soulPool > 0)) as Extract<ServerMsg, { t: 'state' }>;
  check(s.state.players[0].soulPool > 0, `first player discarded for Soul (pool=${s.state.players[0].soulPool})`);
}

// Rejoin after disconnect (simulates a page refresh)
const roomB = (await B.next((m) => m.t === 'room')) as Extract<ServerMsg, { t: 'room' }>;
B.ws.close();
const offline = await A.next((m) => m.t === 'opponent' && !m.connected);
check(offline.t === 'opponent', 'A is told B disconnected');
const B2 = client('B2');
await B2.open;
B2.send({ t: 'rejoin', code: roomB.code, token: roomB.token });
const resumed = (await B2.next((m) => m.t === 'state')) as Extract<ServerMsg, { t: 'state' }>;
check(resumed.seat === sB.seat, 'B rejoined the same seat after refresh');
await A.next((m) => m.t === 'opponent' && m.connected);
check(true, 'A is told B is back');

A.ws.close();
B2.ws.close();
console.log('ALL ONLINE SMOKE CHECKS PASSED');
process.exit(0);
