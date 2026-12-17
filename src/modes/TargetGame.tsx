import { useEffect, useRef, useState } from 'react';
import { ExprBuilder, type BuilderApi } from '../components/ExprBuilder.tsx';
import { Results } from '../components/Results.tsx';
import { Countdown, PenCircle, Ruler } from '../components/ui.tsx';
import { tokensToString, near, type Tok } from '../lib/expr.ts';
import { recordSession, type SessionResult } from '../lib/store.ts';
import { num } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys, useNow } from '../lib/hooks.ts';

export interface TargetRound {
  tiles: number[];
  target: number;
  solution: string;
  concat: boolean;
}

export interface TargetGameConfig {
  mode: string;
  label: string;
  rounds: number;
  seconds: number;
  make: () => TargetRound;
  // poin untuk hasil yang tidak tepat (selisih absolut)
  nearPoints?: (diff: number) => number;
  exactBase: number;
}

interface RoundResult {
  expr: string | null;
  value: number | null;
  points: number;
  exact: boolean;
  solution: string;
  target: number;
}

export function TargetGame({ cfg, onQuit }: { cfg: TargetGameConfig; onQuit: () => void }) {
  const [phase, setPhase] = useState<'count' | 'play' | 'round' | 'done'>('count');
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [puzzle, setPuzzle] = useState<TargetRound>(() => cfg.make());
  const [results, setResults] = useState<RoundResult[]>([]);
  const [session, setSession] = useState<SessionResult | null>(null);
  const [run, setRun] = useState(0);
  const roundStart = useRef(Date.now());
  const current = useRef<BuilderApi | null>(null);
  const now = useNow(200, phase === 'play');

  useEffect(() => {
    if (phase !== 'count') return;
    sfx.count();
    let n = 3;
    const id = setInterval(() => {
      n--;
      setCount(n);
      if (n > 0) sfx.count();
      if (n === 0) sfx.go();
      if (n < 0) {
        clearInterval(id);
        roundStart.current = Date.now();
        setPhase('play');
      }
    }, 600);
    return () => clearInterval(id);
  }, [phase, run]);

  const left = cfg.seconds - (now - roundStart.current) / 1000;

  const endRound = (tokens: Tok[] | null, value: number | null) => {
    if (phase !== 'play') return;
    const secsLeft = Math.max(0, Math.ceil(cfg.seconds - (Date.now() - roundStart.current) / 1000));
    let points = 0;
    let exact = false;
    if (value !== null) {
      if (near(value, puzzle.target)) {
        exact = true;
        points = cfg.exactBase + secsLeft;
      } else points = cfg.nearPoints?.(Math.abs(value - puzzle.target)) ?? 0;
    }
    exact ? sfx.finish() : points > 0 ? sfx.correct() : sfx.wrong();
    setResults((r) => [...r, { expr: tokens ? tokensToString(tokens) : null, value, points, exact, solution: puzzle.solution, target: puzzle.target }]);
    setPhase('round');
  };

  useEffect(() => {
    if (phase === 'play' && left <= 0) {
      const c = current.current;
      if (c && c.value !== null && c.allUsed) endRound(c.tokens, c.value);
      else endRound(null, null);
    } else if (phase === 'play' && left <= 5 && left > 4.8) sfx.tick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const nextRound = () => {
    if (round + 1 >= cfg.rounds) {
      const total = results.reduce((s, r) => s + r.points, 0);
      const exact = results.filter((r) => r.exact).length;
      setSession(
        recordSession({
          mode: cfg.mode,
          score: total,
          correct: exact,
          answered: cfg.rounds,
          timeMs: 0,
          xp: Math.round(total / 5) + exact * 5 + 5,
          flags: { exact },
        }),
      );
      setPhase('done');
      return;
    }
    setRound((r) => r + 1);
    setPuzzle(cfg.make());
    current.current = null;
    roundStart.current = Date.now();
    setPhase('play');
  };

  const restart = () => {
    setResults([]);
    setRound(0);
    setPuzzle(cfg.make());
    setSession(null);
    setCount(3);
    setRun((r) => r + 1);
    setPhase('count');
  };

  useKeys(
    (e) => {
      if (e.key === 'Escape') onQuit();
      if (phase === 'round' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        nextRound();
      }
    },
    phase !== 'done',
  );

  if (phase === 'count') return <Countdown n={count} />;

  if (phase === 'done') {
    const total = results.reduce((s, r) => s + r.points, 0);
    const exact = results.filter((r) => r.exact).length;
    return (
      <Results
        heading={exact === cfg.rounds ? 'Semua target kena!' : 'Permainan selesai'}
        score={num(total)}
        scoreLabel="poin"
        stats={[
          { label: 'Tepat sasaran', value: `${exact}/${cfg.rounds}` },
          { label: 'Ronde', value: String(cfg.rounds) },
          { label: 'Poin rata-rata', value: num(total / cfg.rounds, 0) },
          { label: 'Waktu per ronde', value: `${cfg.seconds} dtk` },
        ]}
        session={session}
        onAgain={restart}
        extra={
          <ol className="space-y-2">
            {results.map((r, i) => (
              <li key={i} className="flex flex-wrap gap-x-3">
                <span className="font-semibold">Target {num(r.target)}:</span>
                <span className="numeral">{r.expr ?? '—'}</span>
                <span className={`hand ${r.exact ? 'text-ink-2' : 'text-redpen'}`}>{r.exact ? 'tepat' : r.value !== null ? `= ${num(r.value, 2)}` : 'tidak menjawab'}</span>
              </li>
            ))}
          </ol>
        }
      />
    );
  }

  const last = results[results.length - 1];

  return (
    <div className="mx-auto max-w-3xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={onQuit}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">
          {cfg.label} · Ronde {round + 1}/{cfg.rounds}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-4">
        <div className="hand min-w-20 text-4xl text-redpen">{num(results.reduce((s, r) => s + r.points, 0))}</div>
        <Ruler fraction={phase === 'play' ? left / cfg.seconds : 0} label={phase === 'play' ? `${Math.max(0, Math.ceil(left))} dtk` : 'selesai'} danger={left <= 10} />
      </div>

      <div className="mt-6 text-center">
        <p className="mb-4 text-sm font-semibold text-ink-2">Target</p>
        <PenCircle key={`${run}-${round}`}>
          <span className="numeral text-[clamp(4rem,14vw,7rem)] leading-none">{num(puzzle.target)}</span>
        </PenCircle>
      </div>

      {phase === 'play' && (
        <div className="mt-8">
          <ExprBuilder
            key={`${run}-${round}`}
            tiles={puzzle.tiles}
            concat={puzzle.concat}
            target={puzzle.target}
            onChange={(api) => (current.current = api)}
            onSubmit={(tokens, value) => endRound(tokens, value)}
          />
          <div className="mt-6 text-center">
            <button className="link text-sm" onClick={() => endRound(null, null)}>
              Menyerah, lihat contoh jawaban
            </button>
          </div>
        </div>
      )}

      {phase === 'round' && last && (
        <div className="pop mx-auto mt-10 max-w-xl text-center">
          <p className="hand text-3xl text-redpen">
            {last.exact ? `Tepat sasaran! +${last.points}` : last.value !== null ? `Selisih ${num(Math.abs(last.value - last.target), 2)}: +${last.points}` : 'Belum kena kali ini'}
          </p>
          {last.expr && (
            <p className="numeral mt-4 text-2xl">
              {last.expr} = {num(last.value ?? 0, 2)}
            </p>
          )}
          {!last.exact && (
            <p className="mt-4 text-ink-2">
              Contoh jawaban: <span className="numeral text-ink">{last.solution} = {num(last.target)}</span>
            </p>
          )}
          <button className="btn btn-primary btn-lg mt-8" onClick={nextRound} autoFocus>
            {round + 1 >= cfg.rounds ? 'Lihat hasil' : 'Ronde berikutnya'}
          </button>
        </div>
      )}
    </div>
  );
}
