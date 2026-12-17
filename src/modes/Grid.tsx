import { useEffect, useState, type ReactNode } from 'react';
import { Results } from '../components/Results.tsx';
import { ModeIntro, Segmented } from '../components/ui.tsx';
import { gridPuzzle, type GridPuzzle, type Op } from '../lib/gen.ts';
import { evalFlat, near } from '../lib/expr.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng, pick } from '../lib/rng.ts';
import { clock } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys, useNow, useSaved } from '../lib/hooks.ts';

type D = 'mudah' | 'sedang' | 'sulit';
const HINT_PENALTY = 15;

type LineState = 'open' | 'ok' | 'bad';

function lineState(vals: (number | null)[], ops: Op[], res: number): LineState {
  if (vals.some((v) => v === null)) return 'open';
  const v = evalFlat(vals as number[], ops);
  return v !== null && near(v, res) ? 'ok' : 'bad';
}

export default function Grid() {
  const profile = useProfile();
  const [cfg, setCfg] = useSaved('grid', { diff: 'mudah' as D });
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [pz, setPz] = useState<GridPuzzle | null>(null);
  const [board, setBoard] = useState<(number | null)[]>(Array(9).fill(null));
  const [locked, setLocked] = useState<boolean[]>(Array(9).fill(false));
  const [sel, setSel] = useState<number | null>(null);
  const [hints, setHints] = useState(0);
  const [startAt, setStartAt] = useState(0);
  const [result, setResult] = useState<{ secs: number; session: SessionResult } | null>(null);
  const now = useNow(500, phase === 'play');

  const start = () => {
    const p = gridPuzzle(mathRng, cfg.diff);
    const b: (number | null)[] = Array(9).fill(null);
    const l = Array(9).fill(false);
    p.givens.forEach((i) => {
      b[i] = p.cells[i];
      l[i] = true;
    });
    setPz(p);
    setBoard(b);
    setLocked(l);
    setSel(b.findIndex((v) => v === null));
    setHints(0);
    setStartAt(Date.now());
    setResult(null);
    setPhase('play');
  };

  const rows = pz ? [0, 1, 2].map((r) => lineState([board[r * 3], board[r * 3 + 1], board[r * 3 + 2]], pz.rowOps[r], pz.rowRes[r])) : [];
  const cols = pz ? [0, 1, 2].map((c) => lineState([board[c], board[c + 3], board[c + 6]], pz.colOps[c], pz.colRes[c])) : [];
  const solved = phase === 'play' && rows.length === 3 && [...rows, ...cols].every((s) => s === 'ok');

  useEffect(() => {
    if (!solved) return;
    const secs = Math.round((Date.now() - startAt) / 1000) + hints * HINT_PENALTY;
    const session = recordSession({
      mode: 'grid',
      score: secs,
      lowerIsBetter: true,
      correct: 1,
      answered: 1,
      timeMs: Date.now() - startAt,
      xp: cfg.diff === 'mudah' ? 25 : cfg.diff === 'sedang' ? 40 : 60,
      flags: { solved: 1 },
    });
    sfx.finish();
    setResult({ secs, session });
    setPhase('done');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved]);

  const place = (d: number) => {
    if (sel === null || locked[sel]) return;
    const b = board.map((v, i) => (v === d && !locked[i] ? null : v));
    if (board.some((v, i) => v === d && locked[i])) return; // angka itu sudah jadi petunjuk tetap
    b[sel] = d;
    setBoard(b);
    sfx.tap();
    const nextEmpty = [...Array(9).keys()].map((k) => (sel + 1 + k) % 9).find((i) => b[i] === null && !locked[i]);
    if (nextEmpty !== undefined) setSel(nextEmpty);
  };

  const clearCell = () => {
    if (sel === null || locked[sel]) return;
    const b = board.slice();
    b[sel] = null;
    setBoard(b);
  };

  const hint = () => {
    if (!pz) return;
    const wrong = [...Array(9).keys()].filter((i) => !locked[i] && board[i] !== pz.cells[i]);
    if (!wrong.length) return;
    const i = pick(mathRng, wrong);
    const d = pz.cells[i];
    const b = board.map((v, k) => (v === d && !locked[k] ? null : v));
    b[i] = d;
    const l = locked.slice();
    l[i] = true;
    setBoard(b);
    setLocked(l);
    setHints((h) => h + 1);
    setSel(b.findIndex((v, k) => v === null && !l[k]));
  };

  useKeys((e) => {
    if (phase !== 'play') return;
    if (/^[1-9]$/.test(e.key)) place(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') clearCell();
    else if (e.key.startsWith('Arrow')) {
      const s = sel ?? 0;
      const r = Math.floor(s / 3);
      const c = s % 3;
      const nr = e.key === 'ArrowUp' ? (r + 2) % 3 : e.key === 'ArrowDown' ? (r + 1) % 3 : r;
      const nc = e.key === 'ArrowLeft' ? (c + 2) % 3 : e.key === 'ArrowRight' ? (c + 1) % 3 : c;
      setSel(nr * 3 + nc);
    } else if (e.key === 'Escape') setPhase('intro');
    else return;
    e.preventDefault();
  });

  if (phase === 'intro') {
    const best = profile.modes.grid?.best;
    return (
      <ModeIntro
        title="Grid persamaan"
        lead="Isi kotak dengan angka 1 sampai 9, masing-masing sekali, supaya semua persamaan mendatar dan menurun benar."
        rules={['Perkalian dan pembagian dikerjakan lebih dulu, seperti biasa.', 'Persamaan yang sudah benar ditandai hijau.', `Butuh bantuan? Tombol petunjuk mengisi satu kotak (+${HINT_PENALTY} detik).`]}
        onStart={start}
        best={best ? `Rekor: ${clock(best)}` : null}
      >
        <Segmented
          label="Tingkat"
          value={cfg.diff}
          options={[
            { value: 'mudah', label: 'Mudah (4 angka diberi)' },
            { value: 'sedang', label: 'Sedang (3 angka)' },
            { value: 'sulit', label: 'Sulit (1 angka)' },
          ]}
          onChange={(v) => setCfg({ diff: v })}
        />
      </ModeIntro>
    );
  }

  if (phase === 'done' && result) {
    return (
      <Results
        heading="Grid terpecahkan!"
        score={clock(result.secs)}
        scoreLabel="menit"
        stats={[
          { label: 'Tingkat', value: cfg.diff[0].toUpperCase() + cfg.diff.slice(1) },
          { label: 'Petunjuk dipakai', value: String(hints) },
          { label: 'Penalti', value: `${hints * HINT_PENALTY} dtk` },
          { label: 'Waktu murni', value: clock(result.secs - hints * HINT_PENALTY) },
        ]}
        session={result.session}
        onAgain={start}
      />
    );
  }

  if (!pz) return null;

  const used = new Set(board.filter((v): v is number => v !== null));
  const stateColor = (s: LineState) => (s === 'ok' ? 'bg-hl-green border-edge' : s === 'bad' ? 'bg-hl-pink border-edge' : 'bg-card border-ink/30');

  const cell = (i: number) => (
    <button
      key={`c${i}`}
      type="button"
      onClick={() => setSel(i)}
      aria-label={`Kotak baris ${Math.floor(i / 3) + 1} kolom ${(i % 3) + 1}${board[i] ? `, isi ${board[i]}` : ', kosong'}`}
      className={`numeral flex aspect-square items-center justify-center rounded-xl border-2 text-[clamp(1.8rem,7vw,2.75rem)] ${
        locked[i] ? 'border-edge bg-card-2 text-ink' : sel === i ? 'border-edge bg-hl-yellow' : 'border-edge bg-card'
      } ${!locked[i] && board[i] ? 'text-ink-2' : ''}`}
    >
      {board[i] ?? ''}
    </button>
  );
  const op = (o: string, k: string) => (
    <span key={k} className="numeral flex items-center justify-center text-2xl text-ink-2">
      {o}
    </span>
  );
  const res = (v: number, s: LineState, k: string) => (
    <span key={k} className={`numeral flex items-center justify-center rounded-lg border-2 text-2xl ${stateColor(s)}`}>
      {v}
    </span>
  );
  const blank = (k: string) => <span key={k} />;

  const cellsGrid: ReactNode[] = [];
  for (let r = 0; r < 3; r++) {
    cellsGrid.push(cell(r * 3), op(pz.rowOps[r][0], `ro${r}0`), cell(r * 3 + 1), op(pz.rowOps[r][1], `ro${r}1`), cell(r * 3 + 2), op('=', `re${r}`), res(pz.rowRes[r], rows[r], `rr${r}`));
    if (r < 2) cellsGrid.push(op(pz.colOps[0][r], `co0${r}`), blank(`b1${r}`), op(pz.colOps[1][r], `co1${r}`), blank(`b2${r}`), op(pz.colOps[2][r], `co2${r}`), blank(`b3${r}`), blank(`b4${r}`));
  }
  cellsGrid.push(op('=', 'e0'), blank('e1'), op('=', 'e2'), blank('e3'), op('=', 'e4'), blank('e5'), blank('e6'));
  cellsGrid.push(res(pz.colRes[0], cols[0], 'cr0'), blank('f1'), res(pz.colRes[1], cols[1], 'cr1'), blank('f3'), res(pz.colRes[2], cols[2], 'cr2'), blank('f5'), blank('f6'));

  return (
    <div className="mx-auto max-w-2xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={() => setPhase('intro')}>
          ‹ Keluar
        </button>
        <span className="numeral text-xl">{clock((now - startAt) / 1000 + hints * HINT_PENALTY)}</span>
      </div>

      <div
        className="mx-auto mt-6 grid w-full max-w-[460px] gap-1.5"
        style={{ gridTemplateColumns: '1fr 0.45fr 1fr 0.45fr 1fr 0.4fr 0.9fr', gridTemplateRows: 'auto 2rem auto 2rem auto 2rem 3rem' }}
      >
        {cellsGrid}
      </div>

      <div className="mx-auto mt-8 grid max-w-[460px] grid-cols-9 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => place(d)}
            className={`numeral flex h-12 items-center justify-center rounded-lg border-2 text-xl ${used.has(d) ? 'border-ink/25 text-ink/35' : 'border-edge bg-card shadow-[0_2px_0_var(--color-shadow)]'}`}
          >
            {d}
          </button>
        ))}
      </div>
      <div className="mx-auto mt-5 flex max-w-[460px] items-center justify-between">
        <button className="btn btn-sm" onClick={clearCell}>
          Kosongkan kotak
        </button>
        <button className="btn btn-sm" onClick={hint}>
          Petunjuk (+{HINT_PENALTY} dtk)
        </button>
      </div>
      <p className="mt-4 text-center text-sm text-pencil">Pilih kotak, lalu ketuk angka. Angka yang sudah dipakai bisa dipindah ke kotak lain.</p>
    </div>
  );
}
