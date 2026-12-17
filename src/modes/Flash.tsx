import { useEffect, useRef, useState } from 'react';
import { Results } from '../components/Results.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { ModeIntro, PenCheck, PenCross, Segmented } from '../components/ui.tsx';
import { flashChain, flashSum } from '../lib/gen.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { num } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys, useSaved, useShowKeypad } from '../lib/hooks.ts';
import { typed } from '../components/QuizRunner.tsx';

const ROUNDS = 5;

interface Round {
  steps: string[];
  answer: number;
}

export default function Flash() {
  const profile = useProfile();
  const showKeypad = useShowKeypad();
  const [cfg, setCfg] = useSaved('flash', { variant: 'jumlah' as 'jumlah' | 'rantai', count: 5, digits: 1, speed: 900 });
  const [phase, setPhase] = useState<'intro' | 'ready' | 'show' | 'answer' | 'reveal' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [data, setData] = useState<Round | null>(null);
  const [step, setStep] = useState(-1);
  const [input, setInputState] = useState('');
  const inputRef = useRef('');
  const setInput = (v: string) => {
    inputRef.current = v;
    setInputState(v);
  };
  const [results, setResults] = useState<boolean[]>([]);
  const [session, setSession] = useState<SessionResult | null>(null);
  const startedAt = useRef(0);

  const newRound = (r: number) => {
    const d = cfg.variant === 'jumlah' ? flashSum(mathRng, cfg.count, cfg.digits) : flashChain(mathRng, cfg.count, cfg.digits);
    setData(d);
    setRound(r);
    setStep(-1);
    setInput('');
    setPhase('ready');
  };

  const start = () => {
    setResults([]);
    setSession(null);
    startedAt.current = Date.now();
    newRound(0);
  };

  // Urutan tampil: "Siap" → angka satu per satu (dengan jeda kosong pendek) → jawab
  useEffect(() => {
    if (phase !== 'ready') return;
    sfx.count();
    const id = window.setTimeout(() => setPhase('show'), 900);
    return () => clearTimeout(id);
  }, [phase, round]);

  useEffect(() => {
    if (phase !== 'show' || !data) return;
    const timers: number[] = [];
    data.steps.forEach((_, i) => {
      timers.push(
        window.setTimeout(() => {
          setStep(i);
          sfx.tap();
        }, i * cfg.speed),
      );
      timers.push(window.setTimeout(() => setStep(-1), i * cfg.speed + cfg.speed * 0.8));
    });
    timers.push(window.setTimeout(() => setPhase('answer'), data.steps.length * cfg.speed));
    return () => timers.forEach((t) => clearTimeout(t));
  }, [phase, data, cfg.speed]);

  const submit = () => {
    const cur = inputRef.current;
    if (!data || !cur || phase !== 'answer') return;
    const ok = Number(cur) === data.answer;
    ok ? sfx.correct() : sfx.wrong();
    setResults((r) => [...r, ok]);
    setPhase('reveal');
  };

  const nextRound = () => {
    if (round + 1 >= ROUNDS) {
      const correct = results.filter(Boolean).length;
      const s = recordSession({
        mode: 'flash',
        score: correct,
        correct,
        answered: ROUNDS,
        timeMs: Date.now() - startedAt.current,
        xp: correct * 8 + Math.round((1000 / cfg.speed) * cfg.count * cfg.digits) + 5,
        flags: { perfect: correct === ROUNDS ? 1 : 0 },
      });
      setSession(s);
      setPhase('done');
    } else newRound(round + 1);
  };

  const press = (k: string) => {
    if (phase !== 'answer') return;
    if (k === 'back') setInput(inputRef.current.slice(0, -1));
    else if (k === 'enter') submit();
    else if (inputRef.current.length < 7) setInput(inputRef.current + k);
  };

  useKeys((e) => {
    if (phase === 'answer') {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') press('enter');
      else return;
      e.preventDefault();
    } else if (phase === 'reveal' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      nextRound();
    } else if (e.key === 'Escape' && phase !== 'intro' && phase !== 'done') setPhase('intro');
  });

  if (phase === 'intro') {
    const best = profile.modes.flash?.best;
    return (
      <ModeIntro
        title="Flash Anzan"
        lead="Angka muncul satu per satu dengan cepat lalu hilang. Hitung di kepala tanpa menulis apa pun. Melatih fokus dan ingatan."
        rules={[
          'Jumlah: jumlahkan semua angka yang muncul.',
          'Rantai: mulai dari angka pertama, lalu ikuti operasinya (+, −, ×, ÷) satu per satu.',
          `${ROUNDS} ronde. Coba naikkan kecepatan kalau sudah lancar.`,
        ]}
        onStart={start}
        best={best !== null && best !== undefined ? `Rekor: ${best}/${ROUNDS} ronde` : null}
      >
        <Segmented label="Jenis" value={cfg.variant} options={[{ value: 'jumlah', label: 'Jumlah' }, { value: 'rantai', label: 'Rantai operasi' }]} onChange={(v) => setCfg({ ...cfg, variant: v })} />
        <Segmented label="Banyak angka" value={cfg.count} options={[5, 8, 12, 15].map((n) => ({ value: n, label: String(n) }))} onChange={(v) => setCfg({ ...cfg, count: v })} />
        <Segmented label="Digit" value={cfg.digits} options={[1, 2, 3].map((n) => ({ value: n, label: `${n} digit` }))} onChange={(v) => setCfg({ ...cfg, digits: v })} />
        <Segmented
          label="Kecepatan"
          value={cfg.speed}
          options={[
            { value: 1400, label: 'Santai' },
            { value: 900, label: 'Sedang' },
            { value: 600, label: 'Cepat' },
            { value: 350, label: 'Kilat' },
          ]}
          onChange={(v) => setCfg({ ...cfg, speed: v })}
        />
      </ModeIntro>
    );
  }

  if (phase === 'done') {
    const correct = results.filter(Boolean).length;
    return (
      <Results
        heading={correct === ROUNDS ? 'Sempurna, matamu tajam!' : 'Latihan selesai'}
        score={`${correct}/${ROUNDS}`}
        scoreLabel="ronde benar"
        stats={[
          { label: 'Jenis', value: cfg.variant === 'jumlah' ? 'Jumlah' : 'Rantai' },
          { label: 'Angka per ronde', value: String(cfg.count) },
          { label: 'Digit', value: String(cfg.digits) },
          { label: 'Per angka', value: `${num(cfg.speed / 1000, 2)} dtk` },
        ]}
        session={session}
        onAgain={start}
      />
    );
  }

  const shown = data && step >= 0 && step < data.steps.length ? data.steps[step] : null;

  return (
    <div className="mx-auto max-w-2xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={() => setPhase('intro')}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">
          Ronde {round + 1}/{ROUNDS}
        </span>
      </div>
      <div className="mt-3 flex justify-center gap-2" aria-label="Hasil ronde">
        {Array.from({ length: ROUNDS }, (_, i) => (
          <span key={i} className={`h-3 w-10 rounded-full border-2 border-edge ${i < results.length ? (results[i] ? 'bg-hl-green' : 'bg-hl-pink') : i === round ? 'bg-hl-yellow' : 'bg-card'}`} />
        ))}
      </div>

      <div className="mt-6 flex min-h-[38vh] items-center justify-center">
        {phase === 'ready' && <span className="hand pop text-5xl text-ink-2">Siap…</span>}
        {phase === 'show' && shown && (
          <span key={step} className="numeral flash-in text-[clamp(5rem,22vw,11rem)] leading-none">
            {shown}
          </span>
        )}
        {(phase === 'answer' || phase === 'reveal') && data && (
          <div className="w-full text-center">
            <p className="text-lg text-ink-2">{cfg.variant === 'jumlah' ? 'Berapa jumlahnya?' : 'Berapa hasil akhirnya?'}</p>
            <div className="mt-3 flex items-end justify-center gap-3">
              <span className={`numeral min-w-[3ch] border-b-4 border-ink/70 px-3 text-[clamp(3.5rem,12vw,6rem)] leading-tight ${phase === 'reveal' && results[results.length - 1] ? 'hl' : ''}`} style={{ ['--hl' as string]: 'var(--color-hl-green)' }}>
                {typed(input) || <span className="caret text-ink/30">_</span>}
              </span>
              {phase === 'reveal' && (results[results.length - 1] ? <PenCheck size={56} /> : <PenCross size={48} />)}
            </div>
            {phase === 'reveal' && (
              <div className="pop mt-6">
                {!results[results.length - 1] && <p className="hand text-2xl text-redpen">Jawabannya {num(data.answer)}</p>}
                <p className="numeral mx-auto mt-3 max-w-[40ch] text-xl text-ink-2">
                  {data.steps.join(cfg.variant === 'jumlah' ? ' + ' : ' ')} = {num(data.answer)}
                </p>
                <button className="btn btn-primary btn-lg mt-6" onClick={nextRound} autoFocus>
                  {round + 1 >= ROUNDS ? 'Lihat hasil' : 'Ronde berikutnya'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {phase === 'answer' && (showKeypad ? <Keypad onKey={press} /> : <p className="text-center text-sm text-pencil">Ketik jawaban lalu tekan Enter.</p>)}
    </div>
  );
}
