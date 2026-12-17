import { useState } from 'react';
import { QuizRunner, type RunSummary } from '../components/QuizRunner.tsx';
import { Results } from '../components/Results.tsx';
import { ModeIntro } from '../components/ui.tsx';
import { kuantitatif } from '../lib/gen.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { clock, num, pct } from '../lib/format.ts';

const TOTAL = 15;
const LIMIT = 12 * 60;

export default function Kuantitatif() {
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
      mode: 'kuantitatif',
      score: sum.correct,
      correct: sum.correct,
      answered: sum.answered,
      timeMs: sum.timeMs,
      xp: sum.correct * 6 + 5,
    });
    setResult({ sum, session });
    setPhase('done');
  };

  if (phase === 'play')
    return (
      <QuizRunner
        key={run}
        label="Penalaran kuantitatif"
        scoreLabel="benar"
        next={(i) => kuantitatif(mathRng, i)}
        total={TOTAL}
        limitSeconds={LIMIT}
        points={() => 1}
        okDelay={1200}
        badDelay={3200}
        onDone={onDone}
        onQuit={() => setPhase('intro')}
      />
    );

  if (phase === 'done' && result) {
    const { sum, session } = result;
    const nilai = Math.round((sum.correct / TOTAL) * 100);
    return (
      <Results
        heading={sum.reason === 'time' ? 'Waktu ujian habis' : 'Latihan selesai'}
        score={`${sum.correct}/${TOTAL}`}
        scoreLabel="benar"
        stats={[
          { label: 'Nilai', value: num(nilai) },
          { label: 'Dijawab', value: `${sum.answered}/${TOTAL}` },
          { label: 'Akurasi', value: `${pct(sum.correct, sum.answered)}%` },
          { label: 'Waktu', value: clock(sum.timeMs / 1000) },
        ]}
        session={session}
        log={sum.log}
        onAgain={start}
      />
    );
  }

  const best = profile.modes.kuantitatif?.best;
  return (
    <ModeIntro
      title="Penalaran kuantitatif"
      lead="Latihan gaya tes masuk kuliah dan tes kerja: deret angka, soal cerita persen dan perbandingan, serta membandingkan P dan Q."
      rules={['15 soal dalam 12 menit.', 'Setiap jawaban salah langsung diberi pembahasan singkat.', 'Di akhir, semua soal bisa dilihat lagi beserta pembahasannya.']}
      onStart={start}
      best={best ? `Rekor: ${best}/${TOTAL} benar` : null}
    />
  );
}
