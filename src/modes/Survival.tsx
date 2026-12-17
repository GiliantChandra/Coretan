import { useState } from 'react';
import { QuizRunner, type RunSummary } from '../components/QuizRunner.tsx';
import { Results } from '../components/Results.tsx';
import { ModeIntro, Toggles } from '../components/ui.tsx';
import { arith, OPS, type Op } from '../lib/gen.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng, pick } from '../lib/rng.ts';
import { num, seconds } from '../lib/format.ts';
import { useSaved } from '../lib/hooks.ts';

const timeFor = (i: number) => Math.max(2.5, 9 - i * 0.25);

export default function Survival() {
  const profile = useProfile();
  const [saved, setSaved] = useSaved('survival', { ops: ['+', '−', '×', '÷'] as Op[] });
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<{ sum: RunSummary; session: SessionResult } | null>(null);

  const start = () => {
    setRun((r) => r + 1);
    setPhase('play');
  };

  const onDone = (sum: RunSummary) => {
    if (sum.reason === 'quit') return;
    const session = recordSession({
      mode: 'survival',
      score: sum.correct,
      correct: sum.correct,
      answered: sum.answered,
      timeMs: sum.timeMs,
      xp: sum.correct * 3 + 5,
      facts: sum.log.filter((l) => l.q.key).map((l) => ({ key: l.q.key!, ok: l.ok, ms: l.ms })),
      flags: { maxCombo: sum.maxCombo },
    });
    setResult({ sum, session });
    setPhase('done');
  };

  if (phase === 'play')
    return (
      <QuizRunner
        key={run}
        label="Survival"
        scoreLabel="soal selamat"
        next={(i) => arith(pick(mathRng, saved.ops), Math.min(9, 1.5 + i / 4), mathRng)}
        perQuestion={timeFor}
        lives={3}
        autoCheck
        points={() => 1}
        badDelay={1000}
        onDone={onDone}
        onQuit={() => setPhase('intro')}
      />
    );

  if (phase === 'done' && result) {
    const { sum, session } = result;
    return (
      <Results
        heading={sum.reason === 'lives' ? 'Nyawamu habis' : 'Selesai'}
        score={num(sum.correct)}
        scoreLabel="soal selamat"
        stats={[
          { label: 'Waktu bertahan', value: `${seconds(sum.timeMs, 0)} dtk` },
          { label: 'Combo terbaik', value: num(sum.maxCombo) },
          { label: 'Batas waktu terakhir', value: `${seconds(timeFor(sum.answered) * 1000)} dtk` },
          { label: 'Tingkat tercapai', value: num(Math.min(9, 1.5 + sum.answered / 4), 0) },
        ]}
        session={session}
        log={sum.log.filter((l) => !l.ok)}
        onAgain={start}
      />
    );
  }

  const best = profile.modes.survival?.best;
  return (
    <ModeIntro
      title="Survival"
      lead="Waktu per soal makin pendek dan soalnya makin sulit. Kamu punya tiga nyawa. Seberapa jauh kamu bisa bertahan?"
      rules={['Soal pertama 9 detik, lalu berkurang sampai 2,5 detik.', 'Salah atau kehabisan waktu: satu nyawa hilang.', 'Jawaban benar langsung lanjut.']}
      onStart={start}
      best={best ? `Rekor: ${best} soal` : null}
    >
      <Toggles label="Operasi" values={saved.ops} options={OPS.map((o) => ({ value: o, label: o }))} onChange={(v) => setSaved({ ...saved, ops: v })} />
    </ModeIntro>
  );
}
