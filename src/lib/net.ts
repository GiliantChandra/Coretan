// Koneksi WebSocket ke server battle (server/battle.js, lewat server/index.js atau worker/index.js).
import { useSyncExternalStore } from 'react';

export type GameType = 'balapan' | 'rebutan' | 'target';
export type Level = 'mudah' | 'sedang' | 'sulit';

export interface BPlayer {
  id: string;
  name: string;
  color: string;
  score: number;
  wrong: number;
  connected: boolean;
}

export interface BRoom {
  code: string;
  game: GameType;
  level: Level;
  hostId: string;
  quick: boolean;
  phase: 'lobby' | 'countdown' | 'playing' | 'finished';
  seed: number;
  startAt: number;
  goal: number;
  q: number;
  qState: 'open' | 'closed';
  qWinner: string | null;
  qEndsAt: number;
  locked: string[];
  round: number;
  rounds: number;
  roundEndsAt: number;
  roundWinner: string | null;
  lastSolve: { name: string; expr: string } | null;
  endsAt: number;
  winnerId: string | null;
  /** snapshot saat permainan selesai */
  results: { game: GameType; players: BPlayer[] } | null;
  players: BPlayer[];
}

export interface NetState {
  /** reconnecting: koneksi putus sebentar, sedang mencoba tersambung lagi */
  status: 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';
  me: string | null;
  room: BRoom | null;
  queued: { game: GameType; level: Level } | null;
  error: string | null;
  offset: number;
}

let state: NetState = { status: 'idle', me: null, room: null, queued: null, error: null, offset: 0 };
let ws: WebSocket | null = null;
let hello: { name: string; color: string } | null = null;
let pingTimer: number | undefined;
let retryTimer: number | undefined;
let attempts = 0;
/** true kalau pemain sendiri yang memutus (keluar dari halaman battle) */
let manual = false;
const listeners = new Set<() => void>();

// Token per tab: kalau koneksi putus lalu tersambung lagi, server tahu ini pemain yang sama.
const TOKEN_KEY = 'coretan:battle-token';
const readToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
const saveToken = (t: string) => {
  try {
    sessionStorage.setItem(TOKEN_KEY, t);
  } catch {
    /* mode privat: tidak apa-apa */
  }
};

function set(patch: Partial<NetState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function wsUrl() {
  const fromEnv = import.meta.env.VITE_WS_URL as string | undefined;
  if (fromEnv) return fromEnv;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

const RETRY_MS = [400, 1000, 2000, 3000, 5000, 5000, 8000, 8000, 10000, 10000];

function scheduleRetry() {
  clearTimeout(retryTimer);
  if (attempts >= RETRY_MS.length) {
    set({ status: 'closed', room: null, queued: null });
    return;
  }
  set({ status: 'reconnecting' });
  retryTimer = window.setTimeout(open, RETRY_MS[attempts++]);
}

function open() {
  if (!hello) return;
  const sock = new WebSocket(wsUrl());
  ws = sock;
  sock.onopen = () => {
    attempts = 0;
    send({ t: 'hello', ...hello, token: readToken() });
    clearInterval(pingTimer);
    pingTimer = window.setInterval(() => send({ t: 'ping' }), 15000);
  };
  sock.onmessage = (ev) => {
    let msg: any;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    const offset = typeof msg.now === 'number' ? msg.now - Date.now() : state.offset;
    switch (msg.t) {
      case 'welcome':
        saveToken(msg.token);
        if (!msg.resumed && state.room) {
          // server tidak mengenali kita lagi (terlalu lama terputus): ruangan lama sudah hilang
          set({ status: 'open', me: msg.id, offset, room: null, queued: null, error: 'Koneksi sempat terputus terlalu lama, jadi kamu sudah keluar dari ruangan.' });
        } else set({ status: 'open', me: msg.id, offset, ...(msg.resumed ? {} : { queued: null }) });
        break;
      case 'room':
        set({ room: msg.room, queued: null, error: null, offset });
        break;
      case 'queued':
        set({ queued: { game: msg.game, level: msg.level }, room: null, error: null });
        break;
      case 'unqueued':
        set({ queued: null });
        break;
      case 'error':
        set({ error: msg.message });
        break;
      case 'idle':
        manual = true;
        set({ error: 'Koneksi battle ditutup karena lama tidak dipakai.' });
        break;
      case 'pong':
        set({ offset });
        break;
    }
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    clearInterval(pingTimer);
    ws = null;
    if (manual) {
      set({ status: 'closed', room: null, queued: null });
      return;
    }
    // antrean cari lawan dibatalkan server saat koneksi putus
    set({ queued: null });
    scheduleRetry();
  };
  sock.onerror = () => {
    /* ditangani di onclose */
  };
}

export function connect(name: string, color: string) {
  hello = { name, color };
  manual = false;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    if (ws.readyState === WebSocket.OPEN) send({ t: 'hello', ...hello, token: readToken() });
    return;
  }
  clearTimeout(retryTimer);
  attempts = 0;
  set({ status: state.room ? 'reconnecting' : 'connecting', error: null });
  open();
}

// Saat tab kembali terlihat (misalnya setelah membagikan link lewat WhatsApp), langsung sambung lagi.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || manual || !hello) return;
    if (state.status === 'reconnecting' || (state.status === 'closed' && readToken())) {
      clearTimeout(retryTimer);
      attempts = 0;
      if (!ws) open();
    }
  });
}

export function disconnect() {
  manual = true;
  clearInterval(pingTimer);
  clearTimeout(retryTimer);
  const sock = ws;
  ws = null;
  if (sock?.readyState === WebSocket.OPEN) sock.send(JSON.stringify({ t: 'bye' }));
  sock?.close();
  set({ status: 'idle', room: null, queued: null, me: null, error: null });
}

export function send(msg: Record<string, unknown>) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

export const clearError = () => set({ error: null });
export const leaveRoom = () => {
  send({ t: 'leave' });
  set({ room: null });
};

export const serverNow = () => Date.now() + state.offset;

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const useNet = () => useSyncExternalStore(subscribe, () => state, () => state);
