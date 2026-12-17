import { useEffect, useMemo, useRef, useState } from 'react';
import { QuizRunner } from '../components/QuizRunner.tsx';
import { ExprBuilder } from '../components/ExprBuilder.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { Avatar, BackLink, PenCheck, PenCircle, PenCross, Ruler, Segmented } from '../components/ui.tsx';
import { typed } from '../components/QuizRunner.tsx';
import { arena09, mixed } from '../lib/gen.ts';
import { near, tokensToString } from '../lib/expr.ts';
import { rngFrom } from '../lib/rng.ts';
import { num } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { shareOrCopy, useKeys, useNow, useSaved, useShowKeypad } from '../lib/hooks.ts';
import { shareUrl } from '../lib/router.ts';
import { LinkBox } from '../components/LinkBox.tsx';
import { AVATAR_COLORS, recordBattle, updateProfile, useProfile } from '../lib/store.ts';
import { clearError, connect, disconnect, leaveRoom, send, serverNow, useNet, type BRoom, type GameType, type Level } from '../lib/net.ts';

const GAME_INFO: Record<GameType, { name: string; desc: string }> = {
  balapan: { name: 'Balapan hitung', desc: 'Semua pemain mendapat urutan soal yang sama. Yang pertama menjawab 20 soal dengan benar menang.' },
  rebutan: { name: 'Rebutan', desc: 'Satu soal untuk semua. Yang benar paling cepat dapat poin, yang salah terkunci. Pertama mencapai 7 poin menang.' },
  target: { name: 'Adu target 0–9', desc: 'Pakai kartu 0–9 untuk mencapai angka target. Yang pertama tepat sasaran memenangkan ronde. 3 ronde.' },
};

const LEVELS: { value: Level; label: string }[] = [
  { value: 'mudah', label: 'Mudah' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'sulit', label: 'Sulit' },
];

export default function Battle({ params }: { params: URLSearchParams }) {
  const profile = useProfile();
  const net = useNet();
  const autoJoin = useRef(params.get('room'));

  useEffect(() => {
    connect(profile.name, profile.color);
    return () => disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (net.status === 'open' && net.me && autoJoin.current) {
      send({ t: 'join', code: autoJoin.current });
      autoJoin.current = null;
    }
  }, [net.status, net.me]);

  const room = net.room;
  const me = net.me ?? '';

  let body;
  if (net.status === 'connecting' || net.status === 'idle') body = <p className="hand mt-16 text-center text-2xl text-ink-2">Menghubungkan ke server battle…</p>;
  else if (net.status === 'reconnecting' && !room) body = <p className="hand mt-16 text-center text-2xl text-ink-2">Koneksi terputus. Menyambung ulang…</p>;
  else if (net.status === 'closed') body = <Offline />;
  else if (net.queued) body = <Queue game={net.queued.game} level={net.queued.level} />;
  else if (!room) body = <Menu initialCode={params.get('room') ?? ''} />;
  else if (room.phase === 'lobby') body = <Lobby room={room} me={me} />;
  else if (room.phase === 'countdown') body = <CountdownScreen room={room} />;
  else if (room.phase === 'playing') body = <Playing room={room} me={me} />;
  else body = <Finished room={room} me={me} />;

  return (
    <div className="pb-10">
      {net.status === 'reconnecting' && room && (
        <div className="on-hl mx-auto mt-4 flex max-w-3xl items-center gap-3 rounded-xl border-2 border-edge bg-hl-yellow px-4 py-2.5" role="status">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-redpen" aria-hidden />
          <p className="font-semibold">Koneksi terputus sebentar. Menyambung ulang, kamu tetap di ruangan ini.</p>
        </div>
      )}
      {net.error && (
        <div className="mx-auto mt-4 flex max-w-3xl items-start justify-between gap-4 rounded-xl border-2 border-redpen bg-card px-4 py-3">
          <p className="text-redpen">{net.error}</p>
          <button className="link text-sm" onClick={clearError}>
            Tutup
          </button>
        </div>
      )}
      {body}
    </div>
  );
}

function Offline() {
  const profile = useProfile();
  return (
    <div className="mx-auto max-w-2xl pt-10">
      <BackLink />
      <h1 className="display mt-6 text-5xl">Server battle tidak tersambung</h1>
      <p className="mt-4 max-w-[60ch] text-lg text-ink-2">
        {/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? (
          <>
            Battle online butuh server kecil yang ikut di proyek ini. Pastikan perintah <code className="rounded bg-card px-1.5 py-0.5">npm run dev</code> masih berjalan, lalu coba lagi.
          </>
        ) : (
          'Periksa koneksi internetmu, lalu coba sambungkan lagi. Kalau masih gagal, server mungkin sedang diperbarui; tunggu sebentar.'
        )}
      </p>
      <div className="mt-8 flex flex-wrap gap-4">
        <button className="btn btn-primary btn-lg" onClick={() => connect(profile.name, profile.color)}>
          Coba sambungkan lagi
        </button>
        <a className="btn btn-lg" href="#/duel">
          Main duel satu layar
        </a>
      </div>
    </div>
  );
}

// ---------- Menu awal ----------

function Menu({ initialCode }: { initialCode: string }) {
  const profile = useProfile();
  const [cfg, setCfg] = useSaved('battle', { game: 'balapan' as GameType, level: 'sedang' as Level });
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [name, setName] = useState(profile.name);

  const saveName = (n = name, color = profile.color) => {
    const clean = n.trim().slice(0, 16) || profile.name;
    updateProfile((p) => {
      p.name = clean;
      p.color = color;
    });
    setName(clean);
    send({ t: 'hello', name: clean, color });
  };

  return (
    <div className="pt-6">
      <BackLink />
      <div className="mt-6 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <h1 className="display text-5xl sm:text-6xl">Battle online</h1>
          <p className="mt-4 max-w-[58ch] text-lg text-ink-2">Lawan teman lewat kode ruangan, atau cari lawan acak yang sedang online. Soalnya sama untuk semua pemain.</p>

          <fieldset className="mt-8">
            <legend className="mb-2 text-sm font-semibold text-ink-2">Jenis battle</legend>
            <div className="space-y-2">
              {(Object.keys(GAME_INFO) as GameType[]).map((g) => {
                const on = cfg.game === g;
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setCfg({ ...cfg, game: g })}
                    className={`flex w-full max-w-2xl items-start gap-4 rounded-xl border-2 px-4 py-3 text-left transition-colors ${on ? 'border-edge bg-card shadow-[3px_3px_0_var(--color-shadow)]' : 'border-transparent hover:border-ink/30'}`}
                  >
                    <span className={`mt-1 h-5 w-5 shrink-0 rounded-full border-2 border-edge ${on ? 'bg-hl-yellow' : 'bg-card'}`} aria-hidden />
                    <span>
                      <span className="block text-lg font-bold">{GAME_INFO[g].name}</span>
                      <span className="block text-ink-2">{GAME_INFO[g].desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6">
            <Segmented label="Tingkat" value={cfg.level} options={LEVELS} onChange={(v) => setCfg({ ...cfg, level: v })} />
          </div>

          <div className="mt-8 flex flex-wrap gap-4">
            <button className="btn btn-primary btn-lg" onClick={() => send({ t: 'quick', game: cfg.game, level: cfg.level })}>
              Cari lawan acak
            </button>
            <button className="btn btn-lg" onClick={() => send({ t: 'create', game: cfg.game, level: cfg.level })}>
              Buat ruangan
            </button>
          </div>

          <form
            className="mt-10 max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === 4) send({ t: 'join', code });
            }}
          >
            <label htmlFor="room-code" className="text-sm font-semibold text-ink-2">
              Punya kode dari teman?
            </label>
            <div className="mt-1.5 flex gap-3">
              <input
                id="room-code"
                className="numeral w-40 rounded-lg border-2 border-edge bg-card px-3 py-2 text-2xl uppercase tracking-[0.2em]"
                value={code}
                maxLength={4}
                placeholder="ABCD"
                autoComplete="off"
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
              <button className="btn" type="submit" disabled={code.length !== 4}>
                Gabung
              </button>
            </div>
          </form>
        </div>

        <aside className="note self-start rounded-sm p-6">
          <p className="hand text-xl">Kartu namamu</p>
          <label htmlFor="nick" className="mt-4 block text-sm font-semibold text-ink-2">
            Nama yang dilihat lawan
          </label>
          <input
            id="nick"
            className="mt-1 w-full rounded-lg border-2 border-edge bg-card px-3 py-2 text-lg"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => saveName()}
          />
          <p className="mt-4 text-sm font-semibold text-ink-2">Warna</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Warna ${c}`}
                aria-pressed={profile.color === c}
                onClick={() => saveName(name, c)}
                className={`h-9 w-9 rounded-full border-2 border-edge ${profile.color === c ? 'ring-4 ring-ink/25' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <Avatar name={name || '?'} color={profile.color} size={44} />
            <span className="text-lg font-bold">{name}</span>
          </div>
          <p className="mt-5 text-sm text-ink-2">
            Menang: {profile.battle.won} dari {profile.battle.played} battle
          </p>
        </aside>
      </div>
    </div>
  );
}

function Queue({ game, level }: { game: GameType; level: Level }) {
  const now = useNow(500);
  const [since] = useState(Date.now());
  const dots = '.'.repeat(1 + (Math.floor(now / 500) % 3));
  return (
    <div className="mx-auto max-w-xl pt-20 text-center">
      <p className="display text-5xl">Mencari lawan{dots}</p>
      <p className="mt-4 text-lg text-ink-2">
        {GAME_INFO[game].name}, tingkat {level}. Sudah {Math.floor((now - since) / 1000)} detik.
      </p>
      <p className="mt-2 text-sm text-pencil">Belum ada yang datang? Buat ruangan dan kirim kodenya ke teman.</p>
      <button className="btn btn-lg mt-10" onClick={() => send({ t: 'cancelQuick' })}>
        Batal
      </button>
    </div>
  );
}

// ---------- Ruang tunggu ----------

function Lobby({ room, me }: { room: BRoom; me: string }) {
  const isHost = room.hostId === me;
  const [copied, setCopied] = useState('');
  const link = shareUrl(`/battle?room=${room.code}`);

  const copy = async () => {
    const r = await shareOrCopy(`Ayo battle matematika di Coretan! Kode ruangan: ${room.code}`, link);
    setCopied(r === 'copied' ? 'Link disalin' : r === 'shared' ? 'Terkirim' : 'Salin link di bawah');
  };

  return (
    <div className="mx-auto max-w-3xl pt-6">
      <button className="hand text-lg text-ink-2 hover:text-ink" onClick={leaveRoom}>
        ‹ Keluar ruangan
      </button>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm font-semibold text-ink-2">Kode ruangan</p>
          <p className="numeral text-7xl tracking-[0.12em]">{room.code}</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn" onClick={copy}>
            Bagikan link
          </button>
          {copied && <span className="hand text-redpen">{copied}</span>}
        </div>
      </div>
      <div className="mt-4">
        <LinkBox url={link} label="Atau kirim link ini" />
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div>
          <p className="font-semibold">Pemain ({room.players.length}/6)</p>
          <ul className="mt-3 space-y-2">
            {room.players.map((p) => (
              <li key={p.id} className="flex items-center gap-3 border-b border-ink/10 pb-2">
                <span className={p.connected ? '' : 'opacity-40'}>
                  <Avatar name={p.name} color={p.color} />
                </span>
                <span className={`font-semibold ${p.connected ? '' : 'text-pencil'}`}>{p.name}</span>
                {p.id === me && <span className="text-sm text-pencil">(kamu)</span>}
                {!p.connected && <span className="text-sm text-pencil">terputus, menunggu…</span>}
                {p.id === room.hostId && <span className="hand ml-auto text-redpen">host</span>}
              </li>
            ))}
          </ul>
          {room.players.length < 2 && <p className="hand mt-4 text-lg text-ink-2">Menunggu pemain lain bergabung…</p>}
        </div>

        <div>
          {isHost ? (
            <div className="space-y-5">
              <Segmented
                label="Jenis battle"
                value={room.game}
                options={(Object.keys(GAME_INFO) as GameType[]).map((g) => ({ value: g, label: GAME_INFO[g].name }))}
                onChange={(v) => send({ t: 'settings', game: v })}
              />
              <p className="text-ink-2">{GAME_INFO[room.game].desc}</p>
              <Segmented label="Tingkat" value={room.level} options={LEVELS} onChange={(v) => send({ t: 'settings', level: v })} />
              <button className="btn btn-primary btn-lg" disabled={room.players.length < 2} onClick={() => send({ t: 'start' })}>
                Mulai battle
              </button>
            </div>
          ) : (
            <div>
              <p className="text-lg font-bold">{GAME_INFO[room.game].name}</p>
              <p className="mt-1 text-ink-2">{GAME_INFO[room.game].desc}</p>
              <p className="mt-1 text-ink-2">Tingkat: {room.level}</p>
              <p className="hand mt-6 text-xl">Menunggu host memulai…</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CountdownScreen({ room }: { room: BRoom }) {
  const now = useNow(100);
  void now;
  const left = Math.ceil((room.startAt - serverNow()) / 1000);
  const last = useRef(99);
  useEffect(() => {
    if (left !== last.current) {
      last.current = left;
      if (left > 0 && left <= 3) sfx.count();
      if (left === 0) sfx.go();
    }
  }, [left]);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-lg text-ink-2">{GAME_INFO[room.game].name}</p>
      <span key={left} className="display pop text-[clamp(7rem,28vw,13rem)]">
        {left > 0 ? left : 'Mulai!'}
      </span>
      <Scoreboard room={room} me="" compact />
    </div>
  );
}

// ---------- Saat bermain ----------

function Playing({ room, me }: { room: BRoom; me: string }) {
  if (room.game === 'balapan') return <Balapan room={room} me={me} />;
  if (room.game === 'rebutan') return <Rebutan room={room} me={me} />;
  return <TargetBattle room={room} me={me} />;
}

function Scoreboard({ room, me, compact = false }: { room: BRoom; me: string; compact?: boolean }) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  return (
    <ul className={`flex flex-wrap justify-center gap-x-6 gap-y-2 ${compact ? 'mt-6' : ''}`}>
      {sorted.map((p) => (
        <li key={p.id} className={`flex items-center gap-2 ${p.connected ? '' : 'opacity-40'}`}>
          <Avatar name={p.name} color={p.color} size={28} />
          <span className={p.id === me ? 'font-bold' : ''}>{p.name}</span>
          <span className="numeral text-xl">{p.score}</span>
        </li>
      ))}
    </ul>
  );
}

function RaceLanes({ room, me }: { room: BRoom; me: string }) {
  return (
    <div className="space-y-2 rounded-xl border-2 border-ink/20 bg-card/80 p-3">
      {room.players.map((p) => (
        <div key={p.id} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2 text-sm">
          <span className={`truncate ${p.id === me ? 'font-bold' : ''}`}>{p.name}</span>
          <div className="relative h-5 border-b-2 border-dashed border-ink/30">
            <span
              className="absolute -top-0.5 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border-2 border-edge transition-[left] duration-300"
              style={{ left: `${(p.score / room.goal) * 100}%`, background: p.color }}
            />
            <span className="absolute -top-1 right-0 text-xs" aria-hidden>
              ⚑
            </span>
          </div>
          <span className="numeral text-right">{p.score}</span>
        </div>
      ))}
    </div>
  );
}

function Balapan({ room, me }: { room: BRoom; me: string }) {
  const st = useRef({ correct: 0, wrong: 0 });
  return (
    <QuizRunner
      key={room.seed}
      countdown={false}
      label={`Balapan hitung · pertama ke ${room.goal}`}
      scoreLabel="benar"
      next={(i) => mixed(['+', '−', '×', '÷'], room.level, rngFrom('balapan', room.seed, i))}
      autoCheck
      points={() => 1}
      badDelay={700}
      onAnswer={(_q, ok) => {
        if (ok) st.current.correct++;
        else st.current.wrong++;
        send({ t: 'progress', correct: st.current.correct, wrong: st.current.wrong });
      }}
      onDone={() => {}}
      onQuit={leaveRoom}
      side={<RaceLanes room={room} me={me} />}
    />
  );
}

function Rebutan({ room, me }: { room: BRoom; me: string }) {
  const showKeypad = useShowKeypad();
  const now = useNow(100);
  void now;
  const q = useMemo(() => mixed(['+', '−', '×', '÷'], room.level, rngFrom('rebutan', room.seed, room.q)), [room.seed, room.q, room.level]);
  const [input, setInputState] = useState('');
  const inputRef = useRef('');
  const setInput = (v: string) => {
    inputRef.current = v;
    setInputState(v);
  };
  const [mine, setMine] = useState<null | boolean>(null);
  const mineRef = useRef<null | boolean>(null);

  useEffect(() => {
    setInput('');
    setMine(null);
    mineRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.q]);

  useEffect(() => {
    if (room.qState === 'closed' && room.qWinner && room.qWinner !== me && mine === null) sfx.wrong();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.qState]);

  const lockedMe = room.locked.includes(me);
  const open = room.qState === 'open' && !lockedMe && mine === null;
  const ans = String(q.answer);

  const press = (k: string) => {
    if (!open || mineRef.current !== null) return;
    if (k === 'back') return setInput(inputRef.current.slice(0, -1));
    if (k === 'enter') return;
    const v = inputRef.current + k;
    setInput(v);
    if (v === ans) {
      mineRef.current = true;
      setMine(true);
      sfx.correct();
      send({ t: 'answer', q: room.q, correct: true });
    } else if (v.length >= ans.length) {
      mineRef.current = false;
      setMine(false);
      sfx.wrong();
      send({ t: 'answer', q: room.q, correct: false });
    } else sfx.tap();
  };

  useKeys((e) => {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('back');
    else return;
    e.preventDefault();
  });

  const winner = room.players.find((p) => p.id === room.qWinner);
  const left = Math.max(0, (room.qEndsAt - serverNow()) / 1000);

  return (
    <div className="mx-auto max-w-3xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={leaveRoom}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">
          Rebutan · soal {room.q + 1} · pertama ke {room.goal}
        </span>
      </div>
      <div className="mt-4">
        <Scoreboard room={room} me={me} />
      </div>
      <div className="mt-4">
        <Ruler fraction={room.qState === 'open' ? left / 15 : 0} label={room.qState === 'open' ? `${Math.ceil(left)} dtk` : ''} danger={left <= 3} />
      </div>

      <p className="numeral mt-10 text-center text-[clamp(3.5rem,12vw,7rem)] leading-none">
        {q.prompt} <span className="text-ink-2">=</span>
      </p>
      <div className="mt-4 flex items-end justify-center gap-3">
        <span className={`numeral min-w-[2.5ch] border-b-4 border-ink/70 px-2 text-center text-[clamp(3rem,10vw,6rem)] leading-[1.1] ${mine === true ? 'hl' : ''} ${mine === false ? 'text-ink/40 line-through decoration-redpen' : ''}`} style={{ ['--hl' as string]: 'var(--color-hl-green)' }}>
          {typed(input) || <span className="caret text-ink/30">_</span>}
        </span>
        {mine === true && <PenCheck size={52} />}
        {mine === false && <PenCross size={44} />}
      </div>
      <div className="mt-4 min-h-16 text-center">
        {room.qState === 'closed' ? (
          <p className="hand pop text-2xl text-redpen">
            {winner ? (winner.id === me ? 'Poin untukmu!' : `${winner.name} lebih cepat!`) : 'Tidak ada yang benar.'} Jawabannya {num(q.answer as number)}
          </p>
        ) : lockedMe || mine === false ? (
          <p className="hand text-xl text-redpen">Salah. Kamu terkunci sampai soal berikutnya.</p>
        ) : mine === true ? (
          <p className="hand text-xl text-ink-2">Benar! Menunggu server…</p>
        ) : null}
      </div>
      {showKeypad ? <Keypad onKey={press} enter={false} disabled={!open} /> : <p className="text-center text-sm text-pencil">Ketik jawaban. Jawaban langsung terkirim begitu jumlah digitnya pas.</p>}
    </div>
  );
}

function TargetBattle({ room, me }: { room: BRoom; me: string }) {
  const now = useNow(250);
  void now;
  const puzzle = useMemo(() => arena09(rngFrom('target', room.seed, room.round), room.level), [room.seed, room.round, room.level]);
  const [msg, setMsg] = useState('');
  const left = Math.max(0, (room.roundEndsAt - serverNow()) / 1000);
  const roundOver = !!room.roundWinner || left <= 0;
  const solver = room.players.find((p) => p.id === room.roundWinner);

  useEffect(() => setMsg(''), [room.round]);
  useEffect(() => {
    if (room.roundWinner) room.roundWinner === me ? sfx.finish() : sfx.lose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.roundWinner]);

  return (
    <div className="mx-auto max-w-3xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={leaveRoom}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">
          Adu target · ronde {room.round + 1}/{room.rounds}
        </span>
      </div>
      <div className="mt-4">
        <Scoreboard room={room} me={me} />
      </div>
      <div className="mt-4">
        <Ruler fraction={roundOver ? 0 : left / 150} label={roundOver ? 'ronde selesai' : `${Math.ceil(left)} dtk`} danger={left <= 10} />
      </div>
      <div className="mt-6 text-center">
        <p className="mb-4 text-sm font-semibold text-ink-2">Target</p>
        <PenCircle key={room.round}>
          <span className="numeral text-[clamp(4rem,14vw,7rem)] leading-none">{num(puzzle.target)}</span>
        </PenCircle>
      </div>

      {roundOver ? (
        <div className="pop mt-10 text-center">
          {solver ? (
            <>
              <p className="hand text-3xl text-redpen">{solver.id === me ? 'Kamu tepat sasaran duluan!' : `${solver.name} tepat sasaran duluan`}</p>
              {room.lastSolve && <p className="numeral mt-3 text-2xl">{room.lastSolve.expr} = {num(puzzle.target)}</p>}
            </>
          ) : (
            <>
              <p className="hand text-3xl text-redpen">Waktu habis, belum ada yang kena.</p>
              <p className="mt-3 text-ink-2">
                Contoh: <span className="numeral text-ink">{puzzle.solution}</span>
              </p>
            </>
          )}
          <p className="mt-4 text-sm text-pencil">Ronde berikutnya segera dimulai…</p>
        </div>
      ) : (
        <div className="mt-8">
          <ExprBuilder
            key={`${room.seed}-${room.round}`}
            tiles={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]}
            concat={puzzle.concat}
            target={puzzle.target}
            submitLabel="Kirim jawaban"
            onSubmit={(tokens, value) => {
              if (near(value, puzzle.target)) send({ t: 'solve', round: room.round, expr: tokensToString(tokens) });
              else {
                setMsg(`Hasilnya ${num(value, 2)}, belum ${num(puzzle.target)}. Ubah sedikit lalu kirim lagi.`);
                sfx.wrong();
              }
            }}
          />
          {msg && <p className="hand mt-3 text-center text-lg text-redpen">{msg}</p>}
        </div>
      )}
    </div>
  );
}

// ---------- Hasil ----------

function Finished({ room, me }: { room: BRoom; me: string }) {
  const recorded = useRef<number | null>(null);
  const isHost = room.hostId === me;
  const res = room.results ?? { game: room.game, players: room.players };
  const winner = res.players.find((p) => p.id === room.winnerId);
  const won = room.winnerId === me;

  useEffect(() => {
    if (recorded.current === room.seed) return;
    recorded.current = room.seed;
    recordBattle(won, won ? 30 : 10);
    won ? sfx.finish() : sfx.lose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.seed]);

  const sorted = [...res.players].sort((a, b) => b.score - a.score || a.wrong - b.wrong);
  const here = new Set(room.players.map((p) => p.id));

  return (
    <div className="mx-auto max-w-2xl pt-12">
      <p className="hand text-2xl text-ink-2">{GAME_INFO[res.game].name} selesai</p>
      <h1 className="display pop mt-3 text-6xl">{won ? 'Kamu menang!' : winner ? `${winner.name} menang` : 'Seri!'}</h1>
      <p className="hand mt-2 text-xl text-redpen">{won ? '+30 XP' : '+10 XP untuk ikut bertanding'}</p>
      <ol className="mt-10 space-y-3">
        {sorted.map((p, i) => (
          <li key={p.id} className="flex items-center gap-4 border-b border-ink/10 pb-3">
            <span className="numeral w-6 text-2xl text-pencil">{i + 1}</span>
            <Avatar name={p.name} color={p.color} />
            <span className={`text-lg ${p.id === me ? 'font-bold' : ''}`}>
              {p.name}
              {p.id === me && <span className="text-sm font-normal text-pencil"> (kamu)</span>}
              {!here.has(p.id) && <span className="text-sm font-normal text-pencil"> (sudah keluar)</span>}
            </span>
            <span className="numeral ml-auto text-3xl">{p.score}</span>
          </li>
        ))}
      </ol>
      {isHost && (
        <div className="mt-10 space-y-4">
          <Segmented
            label="Ronde berikutnya"
            value={room.game}
            options={(Object.keys(GAME_INFO) as GameType[]).map((g) => ({ value: g, label: GAME_INFO[g].name }))}
            onChange={(v) => send({ t: 'settings', game: v })}
          />
          <Segmented label="Tingkat" value={room.level} options={LEVELS} onChange={(v) => send({ t: 'settings', level: v })} />
        </div>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        {isHost ? (
          <button className="btn btn-primary btn-lg" disabled={room.players.length < 2} onClick={() => send({ t: 'start' })}>
            Main lagi
          </button>
        ) : (
          <p className="hand text-xl">Menunggu host memulai lagi…</p>
        )}
        <button className="btn btn-lg" onClick={leaveRoom}>
          Keluar ruangan
        </button>
      </div>
      {room.players.length < 2 && <p className="mt-4 text-ink-2">Lawanmu sudah keluar. Bagikan kode {room.code} untuk mengajak pemain lain.</p>}
    </div>
  );
}
