// Excard authoritative online server.
// - Rooms with a 4-letter code, 2 players each
// - Clients only send intents (GameAction); the server validates & applies them
// - Each client receives a copy of the state with hidden info removed
// - Refresh / short disconnects are recovered with a per-seat token
import { randomBytes, randomInt } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { applyAction, parseAction, redactStateFor } from '../shared/actions';
import { createGame } from '../shared/engine';
import { ClientMsg, DeckKey, isDeckKey, LobbyPlayer, ServerMsg, STARTER_DECKS } from '../shared/protocol';
import { GameState, PlayerId } from '../shared/types';

const PORT = Number(process.env.PORT ?? 8787);
const ROOM_IDLE_MS = 15 * 60 * 1000; // delete a room 15 min after everyone left
const MAX_MSG_BYTES = 16 * 1024;

interface Member {
  token: string;
  name: string;
  deck: DeckKey;
  ws: WebSocket | null;
  seat: PlayerId | null;
}

interface Room {
  code: string;
  members: Member[];
  state: GameState | null;
  emptySince: number | null;
}

const rooms = new Map<string, Room>();
const socketInfo = new WeakMap<WebSocket, { room: Room; member: Member }>();

function makeCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O to avoid confusion
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += letters[randomInt(letters.length)];
    if (!rooms.has(code)) return code;
  }
}

function send(ws: WebSocket | null, msg: ServerMsg): void {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f<>]/g, '').trim() : '';
  return (s || 'ผู้เล่น').slice(0, 16);
}

function lobbyPlayers(room: Room): LobbyPlayer[] {
  return room.members.map((m) => ({ name: m.name, deck: m.deck, connected: m.ws !== null }));
}

function broadcastRoom(room: Room): void {
  for (const m of room.members) {
    send(m.ws, {
      t: 'room',
      code: room.code,
      token: m.token,
      seat: m.seat,
      players: lobbyPlayers(room),
      started: room.state !== null,
    });
  }
}

function broadcastState(room: Room): void {
  if (!room.state) return;
  for (const m of room.members) {
    if (m.seat === null) continue;
    send(m.ws, { t: 'state', state: redactStateFor(room.state, m.seat), seat: m.seat });
  }
}

function startGame(room: Room): void {
  // Random first player: seat 0 always goes first in the engine.
  const order = randomInt(2) === 0 ? [0, 1] : [1, 0];
  const first = room.members[order[0]];
  const second = room.members[order[1]];
  first.seat = 0;
  second.seat = 1;

  const recipe = (m: Member) => {
    const d = STARTER_DECKS[m.deck];
    return { ...d.recipe, name: `${m.name} (${d.short})` };
  };
  room.state = createGame(recipe(first), recipe(second), undefined, { mulligan: true });
  console.log(`[room ${room.code}] game started: ${first.name} vs ${second.name}`);
  broadcastRoom(room);
  broadcastState(room);
}

function attach(ws: WebSocket, room: Room, member: Member): void {
  if (member.ws && member.ws !== ws) {
    send(member.ws, { t: 'error', msg: 'มีการเข้าห้องนี้จากหน้าต่างอื่นแล้ว', fatal: true });
    socketInfo.delete(member.ws);
    member.ws.close();
  }
  member.ws = ws;
  room.emptySince = null;
  socketInfo.set(ws, { room, member });
}

function notifyOpponent(room: Room, member: Member, connected: boolean): void {
  for (const m of room.members) {
    if (m !== member) send(m.ws, { t: 'opponent', connected });
  }
}

function handleMessage(ws: WebSocket, msg: ClientMsg): void {
  const info = socketInfo.get(ws);

  switch (msg.t) {
    case 'create': {
      if (info) return send(ws, { t: 'error', msg: 'คุณอยู่ในห้องอยู่แล้ว' });
      if (!isDeckKey(msg.deck)) return send(ws, { t: 'error', msg: 'เด็คไม่ถูกต้อง' });
      const room: Room = { code: makeCode(), members: [], state: null, emptySince: null };
      const member: Member = {
        token: randomBytes(16).toString('hex'),
        name: cleanName(msg.name),
        deck: msg.deck,
        ws: null,
        seat: null,
      };
      room.members.push(member);
      rooms.set(room.code, room);
      attach(ws, room, member);
      console.log(`[room ${room.code}] created by ${member.name}`);
      broadcastRoom(room);
      return;
    }

    case 'join': {
      if (info) return send(ws, { t: 'error', msg: 'คุณอยู่ในห้องอยู่แล้ว' });
      if (!isDeckKey(msg.deck)) return send(ws, { t: 'error', msg: 'เด็คไม่ถูกต้อง' });
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
      const room = rooms.get(code);
      if (!room) return send(ws, { t: 'error', msg: `ไม่พบห้อง "${code}" ลองเช็ครหัสอีกครั้ง` });
      if (room.members.length >= 2) return send(ws, { t: 'error', msg: 'ห้องนี้เต็มแล้ว' });
      const member: Member = {
        token: randomBytes(16).toString('hex'),
        name: cleanName(msg.name),
        deck: msg.deck,
        ws: null,
        seat: null,
      };
      room.members.push(member);
      attach(ws, room, member);
      console.log(`[room ${room.code}] ${member.name} joined`);
      broadcastRoom(room);
      startGame(room);
      return;
    }

    case 'rejoin': {
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
      const room = rooms.get(code);
      const member = room?.members.find((m) => m.token === msg.token);
      if (!room || !member) {
        return send(ws, { t: 'error', msg: 'ห้องเดิมหมดอายุแล้ว', fatal: true });
      }
      attach(ws, room, member);
      broadcastRoom(room);
      notifyOpponent(room, member, true);
      if (room.state && member.seat !== null) {
        send(ws, { t: 'state', state: redactStateFor(room.state, member.seat), seat: member.seat });
      }
      return;
    }

    case 'action': {
      if (!info) return send(ws, { t: 'error', msg: 'ยังไม่ได้เข้าห้อง' });
      const { room, member } = info;
      if (!room.state || member.seat === null) return send(ws, { t: 'error', msg: 'เกมยังไม่เริ่ม' });
      const action = parseAction(msg.action);
      if (!action) return send(ws, { t: 'error', msg: 'คำสั่งไม่ถูกต้อง' });
      const result = applyAction(room.state, action, member.seat);
      if (!result.ok) {
        // Re-sync the sender so their screen matches the server.
        send(ws, { t: 'state', state: redactStateFor(room.state, member.seat), seat: member.seat });
        return send(ws, { t: 'error', msg: result.error ?? 'ทำไม่ได้' });
      }
      broadcastState(room);
      return;
    }

    case 'leave': {
      if (!info) return;
      const { room, member } = info;
      socketInfo.delete(ws);
      room.members = room.members.filter((m) => m !== member);
      console.log(`[room ${room.code}] ${member.name} left`);
      if (room.members.length === 0) {
        rooms.delete(room.code);
      } else {
        for (const m of room.members) send(m.ws, { t: 'error', msg: `${member.name} ออกจากห้องแล้ว`, fatal: true });
        rooms.delete(room.code);
      }
      return;
    }
  }
}

// ===== HTTP (serves the built game in production) + WebSocket =====

const DIST_DIR = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

const http = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end(`ok rooms=${rooms.size}`);
    return;
  }
  if (!existsSync(DIST_DIR)) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Excard game server is running. (Dev mode: open the Vite page instead.)');
    return;
  }
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let filePath = normalize(join(DIST_DIR, urlPath));
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end();
    return;
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = join(DIST_DIR, 'index.html');
  res.writeHead(200, { 'content-type': MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream' });
  createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_MSG_BYTES });
const alive = new WeakMap<WebSocket, boolean>();

wss.on('connection', (ws) => {
  alive.set(ws, true);
  ws.on('pong', () => alive.set(ws, true));

  ws.on('message', (data) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return send(ws, { t: 'error', msg: 'ข้อมูลเสียหาย' });
    }
    if (!msg || typeof msg !== 'object') return;
    try {
      handleMessage(ws, msg);
    } catch (err) {
      console.error('handleMessage failed', err);
      send(ws, { t: 'error', msg: 'เซิร์ฟเวอร์ผิดพลาด' });
    }
  });

  ws.on('close', () => {
    const info = socketInfo.get(ws);
    if (!info) return;
    socketInfo.delete(ws);
    const { room, member } = info;
    if (member.ws === ws) member.ws = null;
    notifyOpponent(room, member, false);
    broadcastRoom(room);
    if (room.members.every((m) => m.ws === null)) room.emptySince = Date.now();
  });
});

// Heartbeat (detect dead connections) + idle room cleanup
setInterval(() => {
  for (const ws of wss.clients) {
    if (alive.get(ws) === false) {
      ws.terminate();
      continue;
    }
    alive.set(ws, false);
    ws.ping();
  }
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.emptySince !== null && now - room.emptySince > ROOM_IDLE_MS) {
      rooms.delete(code);
      console.log(`[room ${code}] removed (idle)`);
    }
  }
}, 30_000);

http.listen(PORT, '0.0.0.0', () => {
  console.log(`Excard server listening on http://localhost:${PORT} (WebSocket /ws)`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received: shutting down Excard server gracefully...');
  for (const ws of wss.clients) {
    try {
      ws.close(1001, 'Server restarting');
    } catch {
      // ignore
    }
  }
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
});
