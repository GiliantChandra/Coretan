import { useState } from 'react';
import { QuizRunner, type Grade, type RunSummary } from '../components/QuizRunner.tsx';
import { Results } from '../components/Results.tsx';
import { ModeIntro } from '../components/ui.tsx';
import { estimation, type QItem } from '../lib/gen.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { num } from '../lib/format.ts';

const TOTAL = 10;

function grade(q: QItem, given: string): Grade {
  const g = Number(given);
  const a = q.answer as number;
  const e = Math.abs(g - a) / Math.abs(a);
  const p = Math.round(e * 1000) / 10;
  if (e <= 0.02) return { ok: true, points: 30, note: `Hampir tepat, meleset ${num(p, 1)}%` };
  if (e <= 0.05) return { ok: true, points: 20, note: `Dekat sekali, meleset ${num(p, 1)}%` };
  if (e <= 0.1) return { ok: true, points: 10, note: `Lumayan, meleset ${num(p, 1)}%` };
  return { ok: false, points: 0, note: `Meleset ${num(p, 0)}%` };
}

export default function Estimasi() {
  const profile = useProfile();
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<{ sum: RunSummary; session: SessionResult; sharp: number } | null>(null);

  const start = () => {
    setRun((r) => r + 1);
    setPhase('play');
  };

  const onDone = (sum: RunSummary) => {
    if (sum.reason === 'quit') return;
    const sharp = sum.log.filter((l) => l.points >= 30).length;
    const session = recordSession({
      mode: 'estimasi',
      score: sum.score,
      correct: sum.correct,
      answered: sum.answered,
      timeMs: sum.timeMs,
      xp: Math.round(sum.score / 3) + 5,
      flags: { sharp },
    });
    setResult({ sum, session, sharp });
    setPhase('done');
  };

  if (phase === 'play')
    return (
      <QuizRunner
        key={run}
        label="Estimasi"
        next={() => estimation(mathRng)}
        total={TOTAL}
        perQuestion={() => 12}
        grade={grade}
        okDelay={1300}
        badDelay={1600}
        onDone={onDone}
        onQuit={() => setPhase('intro')}
      />
    );

  if (phase === 'done' && result) {
    const { sum, session, sharp } = result;
    return (
      <Results
        heading="Seberapa tajam perkiraanmu?"
        score={num(sum.score)}
        scoreLabel={`dari ${TOTAL * 30} poin`}
        stats={[
          { label: 'Masuk ±10%', value: `${sum.correct}/${TOTAL}` },
          { label: 'Meleset < 2%', value: num(sharp) },
          { label: 'Waktu', value: `${Math.round(sum.timeMs / 1000)} dtk` },
          { label: 'Poin rata-rata', value: num(sum.score / TOTAL, 1) },
        ]}
        session={session}
        log={sum.log}
        onAgain={start}
      />
    );
  }

  const best = profile.modes.estimasi?.best;
  return (
    <ModeIntro
      title="Estimasi"
      lead="Tidak perlu tepat. Tebak hasilnya secepat mungkin dengan membulatkan angka. Makin dekat, makin besar poinnya."
      rules={['10 soal, 12 detik per soal.', 'Meleset kurang dari 2%: 30 poin. Kurang dari 5%: 20 poin. Kurang dari 10%: 10 poin.', 'Contoh: 487 × 23 ≈ 500 × 23 = 11.500.']}
      onStart={start}
      best={best ? `Rekor: ${best} poin` : null}
    />
  );
}
