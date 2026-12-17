import { useState } from 'react';
import { QuizRunner, type RunSummary } from '../components/QuizRunner.tsx';
import { Results } from '../components/Results.tsx';
import { ModeIntro } from '../components/ui.tsx';
import { arith, OPS } from '../lib/gen.ts';
import { recordDaily, recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { rngFrom, todayKey } from '../lib/rng.ts';
import { seconds } from '../lib/format.ts';
import { shareOrCopy } from '../lib/hooks.ts';
import { shareUrl } from '../lib/router.ts';

const TOTAL = 20;
const PENALTY = 5000;

export const prQuestion = (day: string, i: number) => arith(OPS[i % 4], 2 + Math.floor(i / 4), rngFrom('pr', day, i));

export default function PR() {
  const profile = useProfile();
  const day = todayKey();
  const dateLabel = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<{ sum: RunSummary; session: SessionResult; total: number } | null>(null);
  const [shareMsg, setShareMsg] = useState('');
  const today = profile.daily[day];

  const start = () => {
    setRun((r) => r + 1);
    setShareMsg('');
    setPhase('play');
  };

  const onDone = (sum: RunSummary) => {
    if (sum.reason === 'quit') return;
    const wrong = sum.answered - sum.correct;
    const total = sum.timeMs + wrong * PENALTY;
    recordDaily(day, sum.timeMs, wrong);
    const session = recordSession({
      mode: 'pr',
      score: Math.round(total / 100) / 10,
      lowerIsBetter: true,
      correct: sum.correct,
      answered: sum.answered,
      timeMs: sum.timeMs,
      xp: sum.correct * 3 + (today ? 0 : 15),
      facts: sum.log.filter((l) => l.q.key).map((l) => ({ key: l.q.key!, ok: l.ok, ms: l.ms })),
    });
    setResult({ sum, session, total });
    setPhase('done');
  };

  if (phase === 'play')
    return <QuizRunner key={run} label={`PR ${dateLabel}`} scoreLabel="benar" next={(i) => prQuestion(day, i)} total={TOTAL} autoCheck points={() => 1} onDone={onDone} onQuit={() => setPhase('intro')} />;

  if (phase === 'done' && result) {
    const { sum, session, total } = result;
    const wrong = sum.answered - sum.correct;
    const share = async () => {
      const r = await shareOrCopy(`PR Coretan ${dateLabel}: ${seconds(total)} detik, ${wrong} salah. Coba soal yang sama:`, shareUrl('/pr'));
      setShareMsg(r === 'copied' ? 'Hasil disalin. Tempel di chat temanmu.' : r === 'shared' ? 'Terkirim.' : `Salin teks ini: PR Coretan ${dateLabel}: ${seconds(total)} detik, ${wrong} salah. ${shareUrl('/pr')}`);
    };
    return (
      <Results
        heading={`PR ${dateLabel} selesai`}
        score={seconds(total)}
        scoreLabel="detik"
        stats={[
          { label: 'Benar', value: `${sum.correct}/${TOTAL}` },
          { label: 'Salah', value: String(wrong) },
          { label: 'Penalti', value: `${(wrong * PENALTY) / 1000} dtk` },
          { label: 'Waktu murni', value: `${seconds(sum.timeMs)} dtk` },
        ]}
        session={session}
        log={sum.log.filter((l) => !l.ok)}
        onAgain={start}
        actions={
          <button className="btn" onClick={share}>
            Bagikan hasil
          </button>
        }
        extra={shareMsg ? <p className="hand text-lg text-redpen">{shareMsg}</p> : <p className="text-ink-2">Soal PR besok berbeda lagi. Main setiap hari untuk menjaga streak.</p>}
      />
    );
  }

  return (
    <ModeIntro
      title="PR hari ini"
      lead={`${dateLabel}. Dua puluh soal campuran yang sama untuk semua orang hari ini. Selesaikan secepat mungkin, lalu bandingkan waktumu dengan teman.`}
      rules={['Soal makin sulit setiap empat soal.', `Setiap jawaban salah menambah ${PENALTY / 1000} detik.`, 'Bonus 15 XP untuk penyelesaian pertama setiap hari.']}
      onStart={start}
      startLabel={today ? 'Kerjakan lagi' : 'Kerjakan PR'}
      best={today ? `Waktu terbaik hari ini: ${seconds(today.timeMs + today.wrong * PENALTY)} dtk` : null}
    />
  );
}
