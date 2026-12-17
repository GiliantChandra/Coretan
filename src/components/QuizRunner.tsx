import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { QItem } from '../lib/gen.ts';
import { sfx } from '../lib/sound.ts';
import { clock, num } from '../lib/format.ts';
import { useKeys, useNow, useShowKeypad, useTimeoutRef } from '../lib/hooks.ts';
import { Keypad } from './Keypad.tsx';
import { Tip } from './Tip.tsx';
import { Countdown, Heart, PenCheck, PenCross, Ruler } from './ui.tsx';

export interface LogEntry {
  q: QItem;
  given: string;
  ok: boolean;
  ms: number;
  points: number;
  note?: string;
}

export interface RunSummary {
  score: number;
  correct: number;
  answered: number;
  timeMs: number;
  maxCombo: number;
  livesLeft: number;
  reason: 'time' | 'lives' | 'done' | 'quit';
  log: LogEntry[];
}

export interface Grade {
  ok: boolean;
  points?: number;
  note?: string;
}

export interface RunnerProps {
  next: (i: number) => QItem;
  limitSeconds?: number;
  perQuestion?: (i: number) => number;
  lives?: number;
  total?: number;
  autoCheck?: boolean;
  grade?: (q: QItem, given: string) => Grade;
  points?: (combo: number, ms: number) => number;
  onAnswer?: (q: QItem, ok: boolean, ms: number) => void;
  okDelay?: number;
  badDelay?: number;
  countdown?: boolean;
  label: string;
  scoreLabel?: string;
  side?: ReactNode;
  comboMultiplier?: boolean;
  onDone: (s: RunSummary) => void;
  onQuit: () => void;
}

export const comboMult = (combo: number) => Math.min(4, 1 + Math.floor(combo / 5));

export function formatAnswer(q: QItem) {
  if (q.kind === 'choice') return q.choices?.find((c) => c.value === q.answer)?.label ?? String(q.answer);
  return num(q.answer as number, 2);
}

function defaultGrade(q: QItem, given: string): Grade {
  if (q.kind === 'choice') return { ok: given === q.answer };
  const g = Number(given);
  const a = q.answer as number;
  if (Number.isNaN(g)) return { ok: false };
  if (q.tolerance) return { ok: Math.abs(g - a) <= q.tolerance * Math.abs(a) };
  return { ok: Math.abs(g - a) < 1e-9 };
}

type Fb = { ok: boolean; points: number; note?: string; correct?: string } | null;

// Tampilkan ketikan dengan titik ribuan: 162000 → 162.000
export function typed(input: string) {
  const neg = input.startsWith('-');
  const digits = input.replace('-', '');
  const grouped = digits.length > 4 ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : digits;
  return (neg ? '−' : '') + grouped;
}

export function QuizRunner(props: RunnerProps) {
  const {
    next,
    limitSeconds,
    perQuestion,
    lives,
    total,
    autoCheck = false,
    okDelay = 160,
    badDelay = 900,
    countdown = true,
  } = props;

  const S = useRef({
    phase: (countdown ? 'count' : 'play') as 'count' | 'play' | 'over',
    count: 3,
    idx: 0,
    q: null as QItem | null,
    input: '',
    fb: null as Fb,
    score: 0,
    combo: 0,
    maxCombo: 0,
    correct: 0,
    answered: 0,
    lives: lives ?? 0,
    start: Date.now(),
    qStart: Date.now(),
    busy: false,
    log: [] as LogEntry[],
    shake: 0,
    lastTick: -1,
  });
  const s = S.current;
  if (!s.q) s.q = next(0);

  const [, setTick] = useState(0);
  const render = () => setTick((t) => t + 1);
  const later = useTimeoutRef();
  const showKeypad = useShowKeypad();
  const now = useNow(100, s.phase === 'play');

  // Hitung mundur 3-2-1
  useEffect(() => {
    if (!countdown) return;
    sfx.count();
    const id = setInterval(() => {
      const st = S.current;
      st.count--;
      if (st.count > 0) sfx.count();
      if (st.count === 0) sfx.go();
      if (st.count < 0) {
        clearInterval(id);
        st.phase = 'play';
        st.start = Date.now();
        st.qStart = Date.now();
      }
      render();
    }, 600);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (reason: RunSummary['reason']) => {
    const st = S.current;
    if (st.phase === 'over') return;
    st.phase = 'over';
    props.onDone({
      score: st.score,
      correct: st.correct,
      answered: st.answered,
      timeMs: Date.now() - st.start,
      maxCombo: st.maxCombo,
      livesLeft: st.lives,
      reason,
      log: st.log,
    });
  };

  const advance = () => {
    const st = S.current;
    if (st.phase !== 'play') return;
    if (lives && st.lives <= 0) return finish('lives');
    if (total && st.idx + 1 >= total) return finish('done');
    st.idx++;
    st.q = next(st.idx);
    st.input = '';
    st.fb = null;
    st.busy = false;
    st.qStart = Date.now();
    render();
  };

  const submit = (given: string | null) => {
    const st = S.current;
    if (st.phase !== 'play' || st.busy || !st.q) return;
    const q = st.q;
    const ms = Date.now() - st.qStart;
    let g: Grade = { ok: false };
    if (given !== null) g = props.grade ? props.grade(q, given) : defaultGrade(q, given);
    let pts = 0;
    st.answered++;
    if (g.ok) {
      const base = props.points ? props.points(st.combo, ms) : 10;
      pts = g.points ?? (props.comboMultiplier ? base * comboMult(st.combo) : base);
      st.correct++;
      st.combo++;
      st.maxCombo = Math.max(st.maxCombo, st.combo);
      st.score += pts;
      sfx.correct(st.combo);
    } else {
      pts = g.points ?? 0;
      st.score += pts;
      st.combo = 0;
      if (lives) st.lives--;
      st.shake++;
      sfx.wrong();
    }
    st.log.push({ q, given: given ?? '', ok: g.ok, ms, points: pts, note: g.note });
    props.onAnswer?.(q, g.ok, ms);
    st.fb = { ok: g.ok, points: pts, note: g.note ?? (given === null ? 'Waktu habis' : undefined), correct: g.ok ? undefined : formatAnswer(q) };
    st.busy = true;
    render();
    later(advance, g.ok ? okDelay : q.tolerance || q.kind === 'choice' ? Math.max(badDelay, 1100) : badDelay);
  };

  const press = (k: string) => {
    const st = S.current;
    if (st.phase !== 'play' || st.busy || !st.q || st.q.kind !== 'number') return;
    if (k === 'back') st.input = st.input.slice(0, -1);
    else if (k === 'enter') {
      if (st.input && st.input !== '-') submit(st.input);
      return;
    } else if (k === 'neg') st.input = st.input.startsWith('-') ? st.input.slice(1) : '-' + st.input;
    else {
      if (st.input.replace('-', '').length >= 9) return;
      st.input += k;
      sfx.tap();
    }
    render();
    const q = st.q;
    if (autoCheck && k !== 'back' && !q.tolerance) {
      const ans = String(q.answer);
      if (st.input === ans || st.input.length >= ans.length) submit(st.input);
    }
  };

  // Batas waktu total dan per soal
  useEffect(() => {
    const st = S.current;
    if (st.phase !== 'play') return;
    const t = Date.now();
    if (limitSeconds) {
      const left = limitSeconds - (t - st.start) / 1000;
      if (left <= 0) return finish('time');
      const sec = Math.ceil(left);
      if (sec <= 5 && sec !== st.lastTick) {
        st.lastTick = sec;
        sfx.tick();
      }
    }
    if (perQuestion && !st.busy && t - st.qStart >= perQuestion(st.idx) * 1000) submit(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  useKeys((e) => {
    const st = S.current;
    if (e.key === 'Escape') {
      props.onQuit();
      return;
    }
    if (st.phase !== 'play' || !st.q) return;
    if (st.q.kind === 'number') {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') press('enter');
      else if (e.key === '-' && st.q.allowNegative) press('neg');
      else return;
      e.preventDefault();
    } else {
      const choices = st.q.choices ?? [];
      const byHot = choices.find((c) => c.hotkey === e.key);
      const byNum = /^[1-9]$/.test(e.key) ? choices[Number(e.key) - 1] : undefined;
      const c = byHot ?? byNum;
      if (c) {
        e.preventDefault();
        submit(c.value);
      }
    }
  });

  if (s.phase === 'count') return <Countdown n={s.count} />;

  const q = s.q!;
  const elapsed = (now - s.start) / 1000;
  let ruler: ReactNode = null;
  if (limitSeconds) {
    const left = Math.max(0, limitSeconds - elapsed);
    ruler = <Ruler fraction={left / limitSeconds} label={limitSeconds > 120 ? clock(left) : `${Math.ceil(left)} dtk`} danger={left <= 5} />;
  } else if (perQuestion) {
    const lim = perQuestion(s.idx);
    const left = s.busy ? lim : Math.max(0, lim - (now - s.qStart) / 1000);
    ruler = <Ruler fraction={left / lim} label={`${left.toFixed(1).replace('.', ',')} dtk`} danger={left <= 2} />;
  } else if (total) {
    ruler = <Ruler fraction={s.idx / total} label={`Soal ${s.idx + 1}/${total}`} />;
  }

  const mult = comboMult(s.combo);

  return (
    <div className="mx-auto flex max-w-3xl flex-col pt-5">
      <div className="flex items-center justify-between gap-3">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={props.onQuit}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">{props.label}</span>
      </div>

      <div className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-4">
        <div className="min-w-20">
          <div className="hand text-4xl leading-none text-redpen" aria-label="Skor">
            {num(s.score)}
          </div>
          <div className="text-xs text-pencil">{props.scoreLabel ?? 'poin'}</div>
        </div>
        <div>{ruler}</div>
        <div className="flex min-w-14 justify-end gap-0.5">
          {lives ? Array.from({ length: lives }, (_, i) => <Heart key={i} full={i < s.lives} />) : null}
          {props.comboMultiplier && mult > 1 && (
            <span key={mult} className="numeral pop rounded-md border-2 border-edge bg-hl-green px-2 text-lg">
              ×{mult}
            </span>
          )}
        </div>
      </div>
      {props.side && <div className="mt-3">{props.side}</div>}
      <div className="mt-2 h-6 text-center">
        {s.combo >= 3 && <span className="hand text-ink-2">{s.combo} benar berturut-turut</span>}
      </div>

      <QuestionView q={q} input={s.input} fb={s.fb} shake={s.shake} onChoice={submit} />

      <Tip key={q.id} text={q.tip} />

      {q.kind === 'number' && (
        <div className="mt-4">
          {showKeypad ? (
            <Keypad onKey={press} neg={!!q.allowNegative} enter={!autoCheck || !!q.tolerance} disabled={s.busy} />
          ) : (
            <p className="text-center text-sm text-pencil">
              {autoCheck ? 'Ketik jawaban, langsung lanjut kalau benar.' : 'Ketik jawaban lalu tekan Enter.'} Esc untuk keluar.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function QuestionView({ q, input, fb, shake, onChoice }: { q: QItem; input: string; fb: Fb; shake: number; onChoice: (v: string) => void }) {
  const answerLine =
    q.kind === 'number' ? (
      <div key={shake} className={`relative mx-auto mt-4 flex min-h-[1.2em] items-end justify-center gap-3 ${fb && !fb.ok ? 'shake' : ''}`}>
        <span
          className={`numeral relative inline-block min-w-[2.5ch] border-b-4 border-ink/70 px-2 text-center text-[clamp(3rem,10vw,6rem)] leading-[1.1] ${fb?.ok ? 'hl hl-swipe' : ''} ${fb && !fb.ok ? 'text-ink/40 line-through decoration-redpen decoration-4' : ''}`}
          style={fb?.ok ? ({ ['--hl' as string]: 'var(--color-hl-green)' } as CSSProperties) : undefined}
        >
          {typed(input) || (fb ? '·' : <span className="caret text-ink/30">_</span>)}
          {fb?.ok && fb.points > 0 && (
            <span className="hand float-up absolute -top-2 left-1/2 text-2xl text-redpen">+{fb.points}</span>
          )}
        </span>
        <span className="absolute -right-2 top-1/2 translate-x-full -translate-y-1/2">
          {fb && (fb.ok ? <PenCheck size={52} /> : <PenCross size={44} />)}
        </span>
      </div>
    ) : null;

  return (
    <div className="mt-2 text-center" aria-live="polite">
      {q.context && <p className="mx-auto max-w-[56ch] text-lg text-ink-2">{q.context}</p>}

      {q.display === 'compare' ? (
        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          <div className={`numeral rounded-2xl border-2 border-edge px-3 py-6 text-[clamp(2rem,7vw,3.75rem)] leading-none ${fb && q.answer === 'L' ? 'bg-hl-green' : 'bg-card'}`}>{q.left}</div>
          <span className="hand text-2xl text-pencil">vs</span>
          <div className={`numeral rounded-2xl border-2 border-edge px-3 py-6 text-[clamp(2rem,7vw,3.75rem)] leading-none ${fb && q.answer === 'R' ? 'bg-hl-green' : 'bg-card'}`}>{q.right}</div>
        </div>
      ) : q.display === 'text' ? (
        <p className="numeral mx-auto mt-4 max-w-[30ch] whitespace-pre-line text-[clamp(1.5rem,4.5vw,2.4rem)] leading-tight">{q.prompt}</p>
      ) : (
        <p className="numeral mt-4 text-[clamp(3.5rem,12vw,7.5rem)] leading-none">
          {q.prompt} <span className="text-ink-2">=</span>
        </p>
      )}

      {answerLine}

      {q.kind === 'choice' && (
        <div key={shake} className={`mx-auto mt-8 grid max-w-2xl gap-3 ${q.choices!.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} ${fb && !fb.ok ? 'shake' : ''}`}>
          {q.choices!.map((c, i) => {
            const isAns = fb && c.value === q.answer;
            return (
              <button
                key={c.value}
                type="button"
                disabled={!!fb}
                onClick={() => onChoice(c.value)}
                className={`btn min-h-16 flex-col !gap-0.5 text-lg disabled:!opacity-100 ${isAns ? '!bg-hl-green' : ''}`}
              >
                <span>{c.label}</span>
                <span className="text-xs font-medium text-pencil">{c.hint ?? i + 1}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 min-h-14">
        {fb && !fb.ok && (
          <p className="hand pop text-xl text-redpen">
            {fb.note ? `${fb.note}. ` : ''}Jawabannya {fb.correct}
          </p>
        )}
        {fb && fb.ok && fb.note && <p className="hand pop text-xl text-redpen">{fb.note}</p>}
        {fb && q.explain && (!fb.ok || q.kind === 'choice' || q.tolerance) && <p className="mx-auto mt-1 max-w-[56ch] text-sm text-ink-2">{q.explain}</p>}
      </div>
    </div>
  );
}
