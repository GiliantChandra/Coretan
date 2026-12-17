import { useEffect, useRef, useState } from 'react';
import { Results } from '../components/Results.tsx';
import { Countdown, ModeIntro, PenCheck, Ruler } from '../components/ui.tsx';
import { comboMult } from '../components/QuizRunner.tsx';
import { opPuzzle, type Op, type OpPuzzle } from '../lib/gen.ts';
import { evalFlat, near } from '../lib/expr.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { num, pct } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys, useNow, useTimeoutRef } from '../lib/hooks.ts';

const LIMIT = 90;
const OPS: Op[] = ['+', '−', '×', '÷'];
const KEYMAP: Record<string, Op> = { '+': '+', '-': '−', '*': '×', x: '×', X: '×', '/': '÷', ':': '÷' };

export default function Operator() {
  const profile = useProfile();
  const later = useTimeoutRef();
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'done'>('intro');
  const [count, setCount] = useState(3);
  const [puzzle, setPuzzle] = useState<OpPuzzle>(() => opPuzzle(mathRng, 1));
  const [slots, setSlots] = useState<(Op | null)[]>([]);
  const [sel, setSel] = useState(0);
  const [state, setState] = useState<'idle' | 'ok' | 'bad' | 'skip'>('idle');
  const [shake, setShake] = useState(0);
  const st = useRef({ score: 0, correct: 0, wrong: 0, skipped: 0, combo: 0, maxCombo: 0, start: 0 });
  const [session, setSession] = useState<SessionResult | null>(null);
  const now = useNow(100, phase === 'play');

  const load = () => {
    const level = 1 + Math.floor(st.current.correct / 3);
    const p = opPuzzle(mathRng, level);
    setPuzzle(p);
    setSlots(Array(p.nums.length - 1).fill(null));
    setSel(0);
    setState('idle');
  };

  const start = () => {
    st.current = { score: 0, correct: 0, wrong: 0, skipped: 0, combo: 0, maxCombo: 0, start: 0 };
    setSession(null);
    load();
    setCount(3);
    setPhase('count');
    sfx.count();
    let n = 3;
    const id = setInterval(() => {
      n--;
      setCount(n);
      if (n > 0) sfx.count();
      if (n === 0) sfx.go();
      if (n < 0) {
        clearInterval(id);
        st.current.start = Date.now();
        setPhase('play');
      }
    }, 600);
  };

  const finish = () => {
    if (phase !== 'play') return;
    setPhase('done');
    const s = st.current;
    const res = recordSession({
      mode: 'operator',
      score: s.score,
      correct: s.correct,
      answered: s.correct + s.wrong,
      timeMs: LIMIT * 1000,
      xp: s.correct * 4 + 5,
      flags: { maxCombo: s.maxCombo },
    });
    setSession(res);
    setPhase('done');
  };

  const left = phase === 'play' ? LIMIT - (now - st.current.start) / 1000 : LIMIT;
  useEffect(() => {
    if (phase === 'play' && left <= 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const check = (filled: (Op | null)[]) => {
    if (filled.some((o) => o === null)) return;
    const v = evalFlat(puzzle.nums, filled as Op[]);
    const s = st.current;
    if (v !== null && near(v, puzzle.result)) {
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.score += 10 * comboMult(s.combo - 1);
      s.correct++;
      setState('ok');
      sfx.correct(s.combo);
      later(load, 450);
    } else {
      s.combo = 0;
      s.wrong++;
      setState('bad');
      setShake((k) => k + 1);
      sfx.wrong();
      later(() => {
        setSlots(Array(puzzle.nums.length - 1).fill(null));
        setSel(0);
        setState('idle');
      }, 600);
    }
  };

  const place = (op: Op) => {
    if (phase !== 'play' || state !== 'idle') return;
    const next = slots.slice();
    next[sel] = op;
    setSlots(next);
    sfx.tap();
    const empty = next.findIndex((o) => o === null);
    if (empty >= 0) setSel(empty);
    else check(next);
  };

  const skip = () => {
    if (phase !== 'play' || state !== 'idle') return;
    st.current.skipped++;
    st.current.combo = 0;
    setSlots(puzzle.solution);
    setState('skip');
    later(load, 1400);
  };

  useKeys((e) => {
    if (phase !== 'play') return;
    const op = KEYMAP[e.key];
    if (op) {
      e.preventDefault();
      place(op);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      const filled = slots.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
      const last = filled[filled.length - 1];
      if (last !== undefined) {
        const next = slots.slice();
        next[last] = null;
        setSlots(next);
        setSel(last);
      }
    } else if (e.key === 'ArrowLeft') setSel((s) => Math.max(0, s - 1));
    else if (e.key === 'ArrowRight') setSel((s) => Math.min(slots.length - 1, s + 1));
    else if (e.key === 'Escape') setPhase('intro');
  });

  if (phase === 'intro') {
    const best = profile.modes.operator?.best;
    return (
      <ModeIntro
        title="Lengkapi operator"
        lead="Angka dan hasilnya sudah ada. Isi kotak kosong dengan +, −, × atau ÷ supaya persamaannya benar. Perkalian dan pembagian dikerjakan lebih dulu."
        rules={[`${LIMIT} detik, selesaikan sebanyak mungkin.`, 'Makin banyak benar, makin panjang persamaannya.', 'Keyboard: + - * / untuk mengisi, Backspace untuk menghapus.']}
        onStart={start}
        best={best ? `Rekor: ${best} poin` : null}
      />
    );
  }

  if (phase === 'count') return <Countdown n={count} />;

  if (phase === 'done') {
    const s = st.current;
    return (
      <Results
        heading="Waktu habis!"
        score={num(s.score)}
        scoreLabel="poin"
        stats={[
          { label: 'Benar', value: num(s.correct) },
          { label: 'Salah coba', value: num(s.wrong) },
          { label: 'Dilewati', value: num(s.skipped) },
          { label: 'Akurasi', value: `${pct(s.correct, s.correct + s.wrong)}%` },
        ]}
        session={session}
        onAgain={start}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={() => setPhase('intro')}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">Lengkapi operator</span>
      </div>
      <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-4">
        <div className="hand min-w-20 text-4xl text-redpen">{num(st.current.score)}</div>
        <Ruler fraction={left / LIMIT} label={`${Math.max(0, Math.ceil(left))} dtk`} danger={left <= 5} />
      </div>

      <div key={shake} className={`mt-14 flex flex-wrap items-center justify-center gap-x-2 gap-y-4 ${state === 'bad' ? 'shake' : ''}`}>
        {puzzle.nums.map((n, i) => (
          <span key={i} className="flex items-center gap-2">
            <span className="numeral text-[clamp(2.5rem,9vw,4.5rem)] leading-none">{n}</span>
            {i < slots.length && (
              <button
                type="button"
                onClick={() => {
                  if (state !== 'idle') return;
                  if (slots[i]) {
                    const next = slots.slice();
                    next[i] = null;
                    setSlots(next);
                  }
                  setSel(i);
                }}
                aria-label={`Kotak operator ${i + 1}`}
                className={`numeral flex h-14 w-14 items-center justify-center rounded-xl border-2 text-3xl sm:h-16 sm:w-16 ${
                  state === 'skip' ? 'border-redpen bg-card text-redpen' : state === 'ok' ? 'border-edge bg-hl-green' : sel === i ? 'border-edge bg-hl-yellow' : 'border-dashed border-ink/50 bg-card'
                }`}
              >
                {slots[i] ?? ''}
              </button>
            )}
          </span>
        ))}
        <span className="numeral text-[clamp(2.5rem,9vw,4.5rem)] leading-none text-ink-2">= {puzzle.result}</span>
        {state === 'ok' && <PenCheck size={56} />}
      </div>
      <div className="mt-3 h-8 text-center">{state === 'skip' && <p className="hand text-lg text-redpen">Salah satu jawabannya seperti ini</p>}</div>

      <div className="mx-auto mt-8 grid max-w-md grid-cols-4 gap-3">
        {OPS.map((o) => (
          <button key={o} className="key h-16 text-3xl" onPointerDown={(e) => { e.preventDefault(); place(o); }} onClick={(e) => e.detail === 0 && place(o)}>
            {o}
          </button>
        ))}
      </div>
      <div className="mt-6 text-center">
        <button className="link text-sm" onClick={skip}>
          Lewati soal ini
        </button>
      </div>
    </div>
  );
}
