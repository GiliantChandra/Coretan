import { useState } from 'react';
import { QuizRunner, type RunSummary } from '../components/QuizRunner.tsx';
import { Results } from '../components/Results.tsx';
import { ModeIntro } from '../components/ui.tsx';
import { compare } from '../lib/gen.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { num, pct, seconds } from '../lib/format.ts';

const TOTAL = 15;

export default function Banding() {
  const profile = useProfile();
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
      mode: 'banding',
      score: sum.score,
      correct: sum.correct,
      answered: sum.answered,
      timeMs: sum.timeMs,
      xp: sum.correct * 3 + 5,
      flags: { maxCombo: sum.maxCombo },
    });
    setResult({ sum, session });
    setPhase('done');
  };

  if (phase === 'play')
    return (
      <QuizRunner
        key={run}
        label="Mana lebih besar?"
        next={() => compare(mathRng)}
        total={TOTAL}
        perQuestion={() => 9}
        comboMultiplier
        okDelay={700}
        badDelay={1800}
        onDone={onDone}
        onQuit={() => setPhase('intro')}
      />
    );

  if (phase === 'done' && result) {
    const { sum, session } = result;
    return (
      <Results
        heading="Rasa angkamu"
        score={num(sum.score)}
        scoreLabel="poin"
        stats={[
          { label: 'Benar', value: `${sum.correct}/${TOTAL}` },
          { label: 'Akurasi', value: `${pct(sum.correct, sum.answered)}%` },
          { label: 'Combo terbaik', value: num(sum.maxCombo) },
          { label: 'Rata-rata', value: `${seconds(sum.timeMs / Math.max(1, sum.answered))} dtk` },
        ]}
        session={session}
        log={sum.log}
        onAgain={start}
      />
    );
  }

  const best = profile.modes.banding?.best;
  return (
    <ModeIntro
      title="Mana lebih besar?"
      lead="Dua bilangan, satu keputusan. Pecahan, persen, pangkat, dan akar. Cari jalan pintas daripada menghitung penuh."
      rules={['15 soal, 9 detik per soal.', 'Tombol panah: ← kiri, ↓ sama, → kanan.', 'Setelah menjawab, ada penjelasan singkat.']}
      onStart={start}
      best={best ? `Rekor: ${best} poin` : null}
    />
  );
}
