// Inti battle online Coretan, tanpa ketergantungan ke jenis server.
// Dipakai oleh server Node (server/index.js) dan Cloudflare Worker (worker/index.js).
//
// Setiap koneksi WebSocket menjadi "link". Pemain ("client") dikenali lewat token,
// jadi kalau koneksi putus sebentar (misalnya HP pindah ke WhatsApp untuk membagikan
// link), pemain bisa tersambung lagi dan tetap berada di ruangannya.

const GAMES = {
  balapan: { goal: 20, maxMs: 180_000 },
  rebutan: { goal: 7, questionMs: 15_000 },
  target: { rounds: 3, roundMs: 150_000 },
};
const LEVELS = ['mudah', 'sedang', 'sulit'];
const MAX_PLAYERS = 6;
const COUNTDOWN_MS = 3500;
const PAUSE_MS = 1600;
/** pemain yang terputus masih ditunggu selama ini sebelum dikeluarkan */
const GRACE_MS = 120_000;
/** koneksi yang tidak mengirim apa pun selama ini dianggap mati (klien ping tiap 15 detik) */
const STALE_MS = 70_000;
/** koneksi yang hanya diam di menu ditutup setelah ini, supaya server tidak terus menyala */
const IDLE_MS = 10 * 60_000;
const SWEEP_MS = 20_000;
const MAX_MESSAGE = 8 * 1024;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const clean = (s, max = 16) =>
  String(s ?? '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, max);

export function createHub() {
  /** @type {Map<string, any>} */ const rooms = new Map();
  /** @type {Map<string, any>} token → pemain */ const sessions = new Map();
  /** @type {Map<string, any[]>} */ const queues = new Map();
  /** @type {Set<any>} */ const links = new Set();
  let nextId = 1;
  let sweeper = null;

  // ---------- kirim ----------

  function send(client, msg) {
    const link = client?.link;
    if (!link || link.closed) return;
    try {
      link.conn.send(JSON.stringify(msg));
    } catch {
      /* koneksi sudah tertutup */
    }
  }

  function publicRoom(room) {
    return {
      code: room.code,
      game: room.game,
      level: room.level,
      hostId: room.hostId,
      quick: room.quick,
      phase: room.phase,
      seed: room.seed,
      startAt: room.startAt,
      goal: room.goal,
      q: room.q,
      qState: room.qState,
      qWinner: room.qWinner,
      qEndsAt: room.qEndsAt,
      locked: room.locked,
      round: room.round,
      rounds: room.rounds,
      roundEndsAt: room.roundEndsAt,
      roundWinner: room.roundWinner,
      lastSolve: room.lastSolve,
      endsAt: room.endsAt,
      winnerId: room.winnerId,
      results: room.results,
      players: [...room.players.values()].map((p) => ({
        id: p.id,
        name: p.client.name,
        color: p.client.color,
        score: p.score,
        wrong: p.wrong,
        connected: !!p.client.link,
      })),
    };
  }

  function broadcast(room) {
    const msg = { t: 'room', room: publicRoom(room), now: Date.now() };
    for (const p of room.players.values()) send(p.client, msg);
  }

  // ---------- ruangan ----------

  function makeCode() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!rooms.has(c)) return c;
    }
  }

  function clearTimers(room) {
    for (const t of room.timers) clearTimeout(t);
    room.timers = [];
  }

  function later(room, ms, fn) {
    room.timers.push(setTimeout(fn, ms));
  }

  function createRoom(game, level, quick = false) {
    const room = {
      code: makeCode(),
      game: GAMES[game] ? game : 'balapan',
      level: LEVELS.includes(level) ? level : 'sedang',
      hostId: null,
      quick,
      phase: 'lobby',
      seed: 0,
      startAt: 0,
      goal: 0,
      q: 0,
      qState: 'open',
      qWinner: null,
      qEndsAt: 0,
      locked: [],
      round: 0,
      rounds: 0,
      roundEndsAt: 0,
      roundWinner: null,
      lastSolve: null,
      endsAt: 0,
      winnerId: null,
      results: null,
      players: new Map(),
      timers: [],
    };
    rooms.set(room.code, room);
    return room;
  }

  function joinRoom(client, room) {
    if (client.room === room.code) return broadcast(room);
    if (room.players.size >= MAX_PLAYERS) return send(client, { t: 'error', message: 'Ruangan sudah penuh.' });
    if (room.phase !== 'lobby' && room.phase !== 'finished') return send(client, { t: 'error', message: 'Permainan di ruangan ini sedang berlangsung. Tunggu sampai selesai.' });
    leaveRoom(client);
    room.players.set(client.id, { id: client.id, client, score: 0, wrong: 0 });
    if (!room.hostId || !room.players.has(room.hostId)) room.hostId = client.id;
    client.room = room.code;
    broadcast(room);
  }

  function leaveRoom(client) {
    const room = client.room && rooms.get(client.room);
    client.room = null;
    if (!room) return;
    room.players.delete(client.id);
    if (room.players.size === 0) {
      clearTimers(room);
      rooms.delete(room.code);
      return;
    }
    if (room.hostId === client.id) {
      // host baru: utamakan pemain yang masih tersambung
      const next = [...room.players.values()].find((p) => p.client.link) ?? room.players.values().next().value;
      room.hostId = next.id;
    }
    if (room.phase === 'playing' || room.phase === 'countdown') {
      if (room.players.size === 1) return finish(room, room.players.keys().next().value);
      if (room.game === 'rebutan') checkAllLocked(room);
    }
    broadcast(room);
  }

  function startGame(room) {
    clearTimers(room);
    for (const p of room.players.values()) {
      p.score = 0;
      p.wrong = 0;
    }
    Object.assign(room, {
      phase: 'countdown',
      seed: Math.floor(Math.random() * 2 ** 31),
      startAt: Date.now() + COUNTDOWN_MS,
      winnerId: null,
      results: null,
      q: 0,
      qState: 'open',
      qWinner: null,
      locked: [],
      round: 0,
      roundWinner: null,
      lastSolve: null,
      goal: GAMES[room.game].goal ?? 0,
      rounds: GAMES[room.game].rounds ?? 0,
    });
    broadcast(room);
    later(room, COUNTDOWN_MS, () => {
      room.phase = 'playing';
      if (room.game === 'balapan') {
        room.endsAt = Date.now() + GAMES.balapan.maxMs;
        later(room, GAMES.balapan.maxMs, () => finishByScore(room));
      } else if (room.game === 'rebutan') openQuestion(room, 0);
      else openRound(room, 0);
      broadcast(room);
    });
  }

  function finishByScore(room) {
    if (room.phase !== 'playing') return;
    const ranked = [...room.players.values()].sort((a, b) => b.score - a.score || a.wrong - b.wrong);
    const top = ranked[0];
    const tie = ranked[1] && ranked[1].score === top.score && ranked[1].wrong === top.wrong;
    finish(room, tie ? null : top.id);
  }

  function finish(room, winnerId) {
    clearTimers(room);
    room.phase = 'finished';
    room.winnerId = winnerId;
    // hasil disimpan, supaya layar hasil tetap benar walau ada pemain yang keluar
    room.results = {
      game: room.game,
      players: [...room.players.values()].map((p) => ({ id: p.id, name: p.client.name, color: p.client.color, score: p.score, wrong: p.wrong, connected: true })),
    };
    broadcast(room);
  }

  // --- Rebutan: satu soal untuk semua, yang benar duluan dapat poin ---

  function openQuestion(room, q) {
    room.q = q;
    room.qState = 'open';
    room.qWinner = null;
    room.locked = [];
    room.qEndsAt = Date.now() + GAMES.rebutan.questionMs;
    later(room, GAMES.rebutan.questionMs, () => {
      if (room.phase === 'playing' && room.q === q && room.qState === 'open') closeQuestion(room, null);
    });
  }

  function closeQuestion(room, winnerId) {
    room.qState = 'closed';
    room.qWinner = winnerId;
    broadcast(room);
    later(room, PAUSE_MS, () => {
      if (room.phase !== 'playing') return;
      const w = winnerId && room.players.get(winnerId);
      if (w && w.score >= room.goal) return finish(room, w.id);
      openQuestion(room, room.q + 1);
      broadcast(room);
    });
  }

  function checkAllLocked(room) {
    if (room.qState !== 'open') return;
    const active = [...room.players.values()].filter((p) => p.client.link);
    if (active.length && active.every((p) => room.locked.includes(p.id))) closeQuestion(room, null);
  }

  // --- Adu target: Arena 0–9, yang pertama tepat sasaran menang ronde ---

  function openRound(room, r) {
    room.round = r;
    room.roundWinner = null;
    room.lastSolve = null;
    room.roundEndsAt = Date.now() + GAMES.target.roundMs;
    later(room, GAMES.target.roundMs, () => {
      if (room.phase === 'playing' && room.round === r && !room.roundWinner) endRound(room);
    });
  }

  function endRound(room) {
    broadcast(room);
    later(room, PAUSE_MS + 1800, () => {
      if (room.phase !== 'playing') return;
      if (room.round + 1 >= room.rounds) return finishByScore(room);
      openRound(room, room.round + 1);
      broadcast(room);
    });
  }

  // ---------- antrean cari lawan ----------

  function cancelQuick(client) {
    if (!client.queue) return;
    const q = queues.get(client.queue) ?? [];
    queues.set(
      client.queue,
      q.filter((c) => c !== client),
    );
    client.queue = null;
  }

  // ---------- pesan dari pemain ----------

  function handle(client, msg) {
    const room = client.room ? rooms.get(client.room) : null;
    const me = room?.players.get(client.id);

    switch (msg.t) {
      case 'create': {
        cancelQuick(client);
        const r = createRoom(msg.game, msg.level);
        return joinRoom(client, r);
      }

      case 'join': {
        cancelQuick(client);
        const r = rooms.get(clean(msg.code, 4).toUpperCase());
        if (!r) return send(client, { t: 'error', message: 'Kode ruangan tidak ditemukan. Cek lagi 4 hurufnya.' });
        return joinRoom(client, r);
      }

      case 'quick': {
        leaveRoom(client);
        cancelQuick(client);
        const game = GAMES[msg.game] ? msg.game : 'balapan';
        const level = LEVELS.includes(msg.level) ? msg.level : 'sedang';
        const key = `${game}:${level}`;
        const q = queues.get(key) ?? [];
        const other = q.find((c) => c !== client && c.link);
        if (other) {
          queues.set(
            key,
            q.filter((c) => c !== other),
          );
          other.queue = null;
          const r = createRoom(game, level, true);
          joinRoom(other, r);
          joinRoom(client, r);
          later(r, 1200, () => startGame(r));
        } else {
          q.push(client);
          queues.set(key, q);
          client.queue = key;
          send(client, { t: 'queued', game, level });
        }
        return;
      }

      case 'cancelQuick':
        cancelQuick(client);
        return send(client, { t: 'unqueued' });

      case 'leave':
        return leaveRoom(client);

      case 'settings':
        if (!room || room.hostId !== client.id || room.phase === 'playing' || room.phase === 'countdown') return;
        if (GAMES[msg.game]) room.game = msg.game;
        if (LEVELS.includes(msg.level)) room.level = msg.level;
        return broadcast(room);

      case 'start':
        if (!room || room.hostId !== client.id) return;
        if (room.phase === 'playing' || room.phase === 'countdown') return;
        if (room.players.size < 2) return send(client, { t: 'error', message: 'Butuh minimal 2 pemain untuk mulai.' });
        return startGame(room);

      case 'progress': {
        if (!room || !me || room.phase !== 'playing' || room.game !== 'balapan') return;
        // skor hanya boleh naik satu per pesan
        const correct = Math.max(0, Math.min(room.goal, Number(msg.correct) || 0));
        me.score = Math.min(correct, me.score + 1);
        me.wrong = Math.max(me.wrong, Math.min(me.wrong + 1, Number(msg.wrong) || 0));
        if (me.score >= room.goal && !room.winnerId) return finish(room, me.id);
        return broadcast(room);
      }

      case 'answer':
        if (!room || !me || room.phase !== 'playing' || room.game !== 'rebutan') return;
        if (msg.q !== room.q || room.qState !== 'open' || room.locked.includes(me.id)) return;
        if (msg.correct) {
          me.score++;
          closeQuestion(room, me.id);
        } else {
          me.wrong++;
          room.locked.push(me.id);
          broadcast(room);
          checkAllLocked(room);
        }
        return;

      case 'solve':
        if (!room || !me || room.phase !== 'playing' || room.game !== 'target') return;
        if (msg.round !== room.round || room.roundWinner) return;
        me.score++;
        room.roundWinner = me.id;
        room.lastSolve = { name: client.name, expr: clean(msg.expr, 120) };
        return endRound(room);
    }
  }

  // ---------- sesi pemain ----------

  function hello(link, msg) {
    const name = clean(msg.name);
    const color = /^#[0-9a-fA-F]{6}$/.test(msg.color) ? msg.color : '#1B2A6B';
    let client = typeof msg.token === 'string' ? sessions.get(msg.token) : null;
    const resumed = !!client;
    if (client) {
      clearTimeout(client.grace);
      if (client.link && client.link !== link) dropLink(client.link, 4000, 'Tersambung dari tab lain');
    } else {
      const id = String(nextId++);
      client = { id, token: crypto.randomUUID(), name: '', color, room: null, queue: null, link: null, grace: null, lastActive: Date.now() };
      sessions.set(client.token, client);
    }
    client.name = name || client.name || `Pemain${client.id}`;
    client.color = color;
    client.link = link;
    client.lastActive = Date.now();
    link.client = client;
    send(client, { t: 'welcome', id: client.id, token: client.token, resumed, now: Date.now() });
    const room = client.room && rooms.get(client.room);
    if (room) broadcast(room);
  }

  function bye(client) {
    clearTimeout(client.grace);
    cancelQuick(client);
    leaveRoom(client);
    sessions.delete(client.token);
  }

  // koneksi putus: pemain tetap di ruangan selama GRACE_MS, menunggu tersambung lagi
  function linkClosed(link) {
    if (link.closed) return;
    link.closed = true;
    links.delete(link);
    const client = link.client;
    if (!client || client.link !== link) return stopSweeperIfIdle();
    client.link = null;
    cancelQuick(client);
    const room = client.room && rooms.get(client.room);
    if (room) {
      if (room.game === 'rebutan' && room.phase === 'playing') checkAllLocked(room);
      broadcast(room);
    }
    clearTimeout(client.grace);
    client.grace = setTimeout(() => {
      if (client.link) return;
      bye(client);
      stopSweeperIfIdle();
    }, GRACE_MS);
  }

  function dropLink(link, code, reason) {
    try {
      link.conn.close(code, reason);
    } catch {
      /* sudah tertutup */
    }
    linkClosed(link);
  }

  function sweep() {
    const now = Date.now();
    for (const link of [...links]) {
      if (now - link.lastSeen > STALE_MS) {
        dropLink(link, 4001, 'Tidak ada respons');
        continue;
      }
      const c = link.client;
      if (c && !c.room && !c.queue && now - c.lastActive > IDLE_MS) {
        send(c, { t: 'idle' });
        bye(c);
        dropLink(link, 4002, 'Lama tidak dipakai');
      }
    }
  }

  function stopSweeperIfIdle() {
    if (links.size === 0 && sweeper) {
      clearInterval(sweeper);
      sweeper = null;
    }
  }

  return {
    /**
     * Daftarkan koneksi baru.
     * @param {{ send: (text: string) => void, close: (code?: number, reason?: string) => void }} conn
     */
    open(conn) {
      const link = { conn, client: null, closed: false, lastSeen: Date.now() };
      links.add(link);
      if (!sweeper) sweeper = setInterval(sweep, SWEEP_MS);
      return {
        message(text) {
          if (link.closed || typeof text !== 'string' || text.length > MAX_MESSAGE) return;
          link.lastSeen = Date.now();
          let msg;
          try {
            msg = JSON.parse(text);
          } catch {
            return;
          }
          if (!msg || typeof msg.t !== 'string') return;
          if (msg.t === 'ping') {
            try {
              conn.send(JSON.stringify({ t: 'pong', now: Date.now() }));
            } catch {
              /* abaikan */
            }
            return;
          }
          if (msg.t === 'hello') return hello(link, msg);
          const client = link.client;
          if (!client || client.link !== link) return;
          client.lastActive = Date.now();
          if (msg.t === 'bye') {
            bye(client);
            link.client = null;
            return;
          }
          handle(client, msg);
        },
        close() {
          linkClosed(link);
        },
      };
    },
    stats() {
      return { ok: true, rooms: rooms.size, players: sessions.size, connections: links.size };
    },
  };
}
