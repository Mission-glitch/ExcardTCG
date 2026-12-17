// Browser-side WebSocket connection to the Excard game server, with auto-reconnect.
import type { ClientMsg, ServerMsg } from '../shared/protocol';

export type NetStatus = 'connecting' | 'open' | 'reconnecting' | 'closed' | 'error';

const SESSION_KEY = 'excard-online-session';

export interface OnlineSession {
  code: string;
  token: string;
}

export function loadSession(): OnlineSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return typeof s?.code === 'string' && typeof s?.token === 'string' ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: OnlineSession | null): void {
  if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else sessionStorage.removeItem(SESSION_KEY);
}

function wsUrl(): string {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}

export class GameConnection {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private retry = 0;
  private queue: ClientMsg[] = [];

  constructor(
    private onMessage: (msg: ServerMsg) => void,
    private onStatus: (status: NetStatus) => void
  ) {}

  connect(): void {
    this.closedByUser = false;
    this.open(false);
  }

  private open(isRetry: boolean): void {
    this.onStatus(isRetry ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(wsUrl());
    this.ws = ws;
    let opened = false;

    ws.onopen = () => {
      opened = true;
      this.retry = 0;
      this.onStatus('open');
      // After a drop, resume our seat automatically.
      const session = loadSession();
      if (isRetry && session) {
        ws.send(JSON.stringify({ t: 'rejoin', code: session.code, token: session.token } satisfies ClientMsg));
      }
      for (const m of this.queue.splice(0)) ws.send(JSON.stringify(m));
    };

    ws.onmessage = (ev) => {
      try {
        this.onMessage(JSON.parse(String(ev.data)) as ServerMsg);
      } catch {
        /* ignore malformed */
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.closedByUser) {
        this.onStatus('closed');
        return;
      }
      // If we never even connected and have no active room session, report an error clearly.
      if (!opened && !loadSession()) {
        this.queue = [];
        this.onStatus('error');
        return;
      }
      // Reconnect with backoff (max ~5s), only if we have a room to go back to.
      if (!loadSession()) {
        this.onStatus('closed');
        return;
      }
      this.retry++;
      this.onStatus('reconnecting');
      setTimeout(() => {
        if (!this.closedByUser) this.open(true);
      }, Math.min(5000, 500 * this.retry));
    };
  }

  send(msg: ClientMsg): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.queue.push(msg);
      if (!this.ws && !this.closedByUser) {
        this.open(false);
      }
    }
  }

  close(): void {
    this.closedByUser = true;
    this.queue = [];
    this.ws?.close();
    this.ws = null;
  }
}
