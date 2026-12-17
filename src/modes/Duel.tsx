import { useState } from 'react';
import { ModeIntro, Segmented } from '../components/ui.tsx';
import { mixed, withChoices, type QItem } from '../lib/gen.ts';
import { recordSession } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys, useSaved, useTimeoutRef } from '../lib/hooks.ts';

type D = 'mudah' | 'sedang' | 'sulit';
const KEYS: [string[], string[]] = [
  ['1', '2', '3', '4'],
  ['7', '8', '9', '0'],
];

const newQ = (diff: D): QItem => withChoices(mixed(['+', '−', '×', '÷'], diff, mathRng), mathRng);

export default function Duel() {
  const later = useTimeoutRef();
  const [cfg, setCfg] = useSaved('duel', { diff: 'mudah' as D, goal: 10, p1: 'Kiri', p2: 'Kanan' });
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [q, setQ] = useState<QItem>(() => newQ('mudah'));
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [locked, setLocked] = useState<[boolean, boolean]>([false, false]);
  const [resolved, setResolved] = useState<{ winner: 0 | 1 | null } | null>(null);

  const names = [cfg.p1 || 'Pemain 1', cfg.p2 || 'Pemain 2'];

  const start = () => {
    setScores([0, 0]);
    setLocked([false, false]);
    setResolved(null);
    setQ(newQ(cfg.diff));
    setPhase('play');
    sfx.go();
  };

  const nextQ = () => {
    setQ(newQ(cfg.diff));
    setLocked([false, false]);
    setResolved(null);
  };

  const answer = (p: 0 | 1, idx: number) => {
    if (phase !== 'play' || resolved || locked[p]) return;
    const c = q.choices?.[idx];
    if (!c) return;
    if (c.value === q.answer) {
      const s: [number, number] = [...scores] as [number, number];
      s[p]++;
      setScores(s);
      setResolved({ winner: p });
      sfx.correct(s[p]);
      later(() => {
        if (s[p] >= cfg.goal) {
          recordSession({ mode: 'duel', score: 0, correct: 0, answered: 0, timeMs: 0, xp: 10 });
          sfx.finish();
          setPhase('done');
        } else nextQ();
      }, 900);
    } else {
      sfx.wrong();
      const l: [boolean, boolean] = [...locked] as [boolean, boolean];
      l[p] = true;
      setLocked(l);
      if (l[0] && l[1]) {
        setResolved({ winner: null });
        later(nextQ, 1300);
      }
    }
  };

  useKeys((e) => {
    if (phase !== 'play') return;
    for (const p of [0, 1] as const) {
      const i = KEYS[p].indexOf(e.key);
      if (i >= 0) {
        e.preventDefault();
        answer(p, i);
      }
    }
    if (e.key === 'Escape') setPhase('intro');
  });

  if (phase === 'intro')
    return (
      <ModeIntro
        title="Duel satu layar"
        lead="Dua pemain, satu perangkat. Soal yang sama muncul untuk keduanya. Siapa yang menjawab benar duluan dapat poin."
        rules={[
          'Salah jawab: kamu terkunci sampai soal berikutnya.',
          'Di laptop: pemain kiri pakai tombol 1–4, pemain kanan pakai 7, 8, 9, 0.',
          'Di HP atau tablet: letakkan di meja, pemain duduk berhadapan.',
        ]}
        onStart={start}
      >
        <div className="grid max-w-md grid-cols-2 gap-4">
          <label className="text-sm font-semibold text-ink-2">
            Pemain 1
            <input className="mt-1 block w-full rounded-lg border-2 border-edge bg-card px-3 py-2 text-base text-ink" maxLength={14} value={cfg.p1} onChange={(e) => setCfg({ ...cfg, p1: e.target.value })} />
          </label>
          <label className="text-sm font-semibold text-ink-2">
            Pemain 2
            <input className="mt-1 block w-full rounded-lg border-2 border-edge bg-card px-3 py-2 text-base text-ink" maxLength={14} value={cfg.p2} onChange={(e) => setCfg({ ...cfg, p2: e.target.value })} />
          </label>
        </div>
        <Segmented label="Tingkat" value={cfg.diff} options={[{ value: 'mudah', label: 'Mudah' }, { value: 'sedang', label: 'Sedang' }, { value: 'sulit', label: 'Sulit' }]} onChange={(v) => setCfg({ ...cfg, diff: v })} />
        <Segmented label="Main sampai" value={cfg.goal} options={[5, 10, 15].map((n) => ({ value: n, label: `${n} poin` }))} onChange={(v) => setCfg({ ...cfg, goal: v })} />
      </ModeIntro>
    );

  if (phase === 'done') {
    const w = scores[0] > scores[1] ? 0 : 1;
    return (
      <div className="mx-auto max-w-2xl pt-16 text-center">
        <p className="hand text-2xl text-ink-2">Pemenangnya</p>
        <p className="display pop mt-3 text-6xl sm:text-7xl">{names[w]}</p>
        <p className="numeral mt-6 text-4xl">
          {scores[0]} : {scores[1]}
        </p>
        <div className="mt-10 flex justify-center gap-4">
          <button className="btn btn-primary btn-lg" onClick={start} autoFocus>
            Tanding ulang
          </button>
          <a className="btn btn-lg" href="#/">
            Beranda
          </a>
        </div>
      </div>
    );
  }

  const panel = (p: 0 | 1) => {
    const won = resolved?.winner === p;
    const accent = p === 0 ? 'var(--color-hl-blue)' : 'var(--color-hl-orange)';
    return (
      <section
        className={`flex min-h-[46dvh] flex-col justify-between rounded-2xl border-2 border-edge p-4 transition-colors md:min-h-[70dvh] ${p === 0 ? 'max-md:rotate-180' : ''} ${locked[p] ? 'opacity-50' : ''}`}
        style={{ background: won ? 'var(--color-hl-green)' : 'var(--color-card)', ...(won ? { ['--color-ink' as string]: 'var(--color-on-hl)', color: 'var(--color-on-hl)' } : {}) }}
        aria-label={names[p]}
      >
        <div className="flex items-center justify-between">
          <span className="on-hl rounded-md border-2 border-edge px-2 font-bold" style={{ background: accent }}>
            {names[p]}
          </span>
          <span className="numeral text-4xl">{scores[p]}</span>
        </div>
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: cfg.goal }, (_, i) => (
            <span key={i} className="h-2 flex-1 rounded-full border border-edge" style={{ background: i < scores[p] ? accent : 'transparent' }} />
          ))}
        </div>
        <p className="numeral my-4 text-center text-[clamp(2.5rem,8vw,4rem)] leading-none">{q.prompt} = ?</p>
        <div className="grid grid-cols-2 gap-2">
          {q.choices!.map((c, i) => {
            const show = resolved && c.value === q.answer;
            return (
              <button
                key={c.value}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  answer(p, i);
                }}
                className={`numeral flex h-16 items-center justify-between rounded-xl border-2 border-edge px-4 text-2xl shadow-[0_3px_0_var(--color-shadow)] ${show ? 'bg-hl-green' : 'bg-card'}`}
              >
                <span>{c.label}</span>
                <span className="text-xs font-medium text-pencil max-md:hidden">{KEYS[p][i]}</span>
              </button>
            );
          })}
        </div>
        <p className="hand mt-2 h-6 text-center text-redpen">{locked[p] ? 'Salah! Tunggu soal berikutnya' : won ? 'Poin!' : ''}</p>
      </section>
    );
  };

  return (
    <div className="pt-3">
      <div className="mb-2 flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={() => setPhase('intro')}>
          ‹ Keluar
        </button>
        <span className="text-sm text-pencil">Pertama mencapai {cfg.goal} poin menang</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {panel(0)}
        {panel(1)}
      </div>
    </div>
  );
}
