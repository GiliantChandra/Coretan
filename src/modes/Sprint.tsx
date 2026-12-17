import { useMemo, useRef, useState } from 'react';
import { QuizRunner, type RunSummary } from '../components/QuizRunner.tsx';
import { Results } from '../components/Results.tsx';
import { ModeIntro, Segmented, Toggles } from '../components/ui.tsx';
import { arith, fromKey, mixed, OPS, DIFFS, type Diff, type Op, type QItem } from '../lib/gen.ts';
import { getAdaptive, getProfile, recordSession, setAdaptive, useProfile, weakKeys, type SessionResult } from '../lib/store.ts';
import { mathRng, pick, randomSeed, rngFrom } from '../lib/rng.ts';
import { num, pct, seconds } from '../lib/format.ts';
import { shareOrCopy, useSaved } from '../lib/hooks.ts';
import { shareUrl } from '../lib/router.ts';
import { LinkBox } from '../components/LinkBox.tsx';

type SprintDiff = Diff | 'adaptif';

interface Challenge {
  s: number;
  o: string;
  d: Diff;
  t: number;
  n: string;
  p: number;
}

function decodeChallenge(raw: string | null): Challenge | null {
  if (!raw) return null;
  try {
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/').replace(/ /g, '+');
    const c = JSON.parse(decodeURIComponent(escape(atob(b64)))) as Challenge;
    if (typeof c.s !== 'number' || !c.o) return null;
    return c;
  } catch {
    return null;
  }
}

function encodeChallenge(c: Challenge) {
  // base64 versi aman-URL: tanpa + / =
  return btoa(unescape(encodeURIComponent(JSON.stringify(c)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export default function Sprint({ params }: { params: URLSearchParams }) {
  const profile = useProfile();
  const challenge = useMemo(() => decodeChallenge(params.get('c')), [params]);
  const weakMode = params.get('latih') === 'lemah';
  const [saved, setSaved] = useSaved('sprint', { ops: ['+', '−', '×', '÷'] as Op[], diff: 'adaptif' as SprintDiff, duration: 60 });
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<{ sum: RunSummary; session: SessionResult; seed: number } | null>(null);
  const [shareMsg, setShareMsg] = useState('');
  const [shareLink, setShareLink] = useState('');

  const ops: Op[] = challenge ? (challenge.o.split('') as Op[]) : saved.ops;
  const diff: SprintDiff = challenge ? challenge.d : weakMode ? 'adaptif' : saved.diff;
  const duration = challenge ? challenge.t : saved.duration;
  const weak = useMemo(() => weakKeys(getProfile(), 20), [run]);

  const seedRef = useRef(challenge?.s ?? randomSeed());
  const levels = useRef<Record<string, number>>({});

  const start = () => {
    seedRef.current = challenge?.s ?? randomSeed();
    levels.current = Object.fromEntries(OPS.map((o) => [o, getAdaptive(`op${o}`, 2)]));
    setRun((r) => r + 1);
    setPhase('play');
    setShareMsg('');
    setShareLink('');
  };

  const next = (i: number): QItem => {
    if (weakMode && weak.length && mathRng() < 0.7) {
      const q = fromKey(pick(mathRng, weak));
      if (q) return q;
    }
    if (diff === 'adaptif') {
      if (weak.length && mathRng() < 0.2) {
        const q = fromKey(pick(mathRng, weak));
        if (q && ops.includes(q.prompt.match(/[+−×÷]/)?.[0] as Op)) return q;
      }
      const op = pick(mathRng, ops);
      return arith(op, levels.current[op], mathRng);
    }
    return mixed(ops, diff, rngFrom('sprint', seedRef.current, i));
  };

  const onAnswer = (q: QItem, ok: boolean, ms: number) => {
    if (diff !== 'adaptif') return;
    const op = q.prompt.match(/[+−×÷]/)?.[0] as Op | undefined;
    if (!op) return;
    const delta = ok ? (ms < 2500 ? 0.35 : ms < 5000 ? 0.15 : -0.1) : -0.6;
    levels.current[op] = Math.max(1, Math.min(10, levels.current[op] + delta));
  };

  const onDone = (sum: RunSummary) => {
    if (sum.reason === 'quit') return;
    if (diff === 'adaptif') OPS.forEach((o) => setAdaptive(`op${o}`, levels.current[o]));
    const session = recordSession({
      mode: duration === 60 ? 'sprint' : `sprint-${duration}`,
      score: sum.score,
      correct: sum.correct,
      answered: sum.answered,
      timeMs: sum.timeMs,
      xp: sum.correct * 3 + (sum.maxCombo >= 10 ? 10 : 0) + 5,
      facts: sum.log.filter((l) => l.q.key).map((l) => ({ key: l.q.key!, ok: l.ok, ms: l.ms })),
      flags: { duration, maxCombo: sum.maxCombo },
    });
    setResult({ sum, session, seed: seedRef.current });
    setPhase('done');
  };

  const sendChallenge = async () => {
    if (!result || diff === 'adaptif') return;
    const c: Challenge = { s: result.seed, o: ops.join(''), d: diff, t: duration, n: profile.name, p: result.sum.score };
    const url = shareUrl(`/sprint?c=${encodeChallenge(c)}`);
    setShareLink(url);
    const res = await shareOrCopy(`${profile.name} dapat ${num(result.sum.score)} poin di Sprint ${duration} detik Coretan. Bisa kalahkan?`, url);
    setShareMsg(res === 'copied' ? 'Link tantangan disalin. Kirim ke temanmu.' : res === 'shared' ? 'Tantangan terkirim.' : 'Salin link di bawah ini lalu kirim ke temanmu.');
  };

  if (phase === 'play')
    return (
      <QuizRunner
        key={run}
        label={challenge ? `Tantangan dari ${challenge.n}` : weakMode ? 'Latih soal lemah' : `Sprint ${duration} detik`}
        next={next}
        limitSeconds={duration}
        autoCheck
        comboMultiplier
        onAnswer={onAnswer}
        onDone={onDone}
        onQuit={() => setPhase('intro')}
        side={
          challenge ? (
            <p className="hand text-center text-lg text-ink-2">
              Target {challenge.n}: <b className="text-redpen">{num(challenge.p)}</b> poin
            </p>
          ) : null
        }
      />
    );

  if (phase === 'done' && result) {
    const { sum, session } = result;
    const avg = sum.answered ? sum.timeMs / sum.answered : 0;
    const beat = challenge ? sum.score > challenge.p : false;
    return (
      <Results
        heading={challenge ? (beat ? `Kamu mengalahkan ${challenge.n}!` : sum.score === challenge.p ? 'Seri!' : `${challenge.n} masih unggul`) : 'Waktu habis!'}
        score={num(sum.score)}
        scoreLabel="poin"
        sad={!!challenge && !beat}
        stats={[
          { label: 'Benar', value: num(sum.correct) },
          { label: 'Salah', value: num(sum.answered - sum.correct) },
          { label: 'Akurasi', value: `${pct(sum.correct, sum.answered)}%` },
          { label: 'Rata-rata per soal', value: `${seconds(avg)} dtk` },
        ]}
        session={session}
        onAgain={start}
        extra={
          <div className="space-y-2">
            <p>
              Combo terbaik: <b>{sum.maxCombo}</b>. Setiap 5 jawaban benar berturut-turut, poin per soal naik (sampai ×4).
            </p>
            {challenge && (
              <p className="hand text-xl">
                {challenge.n}: {num(challenge.p)} poin · Kamu: {num(sum.score)} poin
              </p>
            )}
            {diff === 'adaptif' && !challenge && (
              <p className="text-sm text-pencil">Mau menantang teman? Pilih tingkat tetap (bukan Adaptif) supaya soal kalian sama.</p>
            )}
            {shareMsg && <p className="hand text-lg text-redpen">{shareMsg}</p>}
            {shareLink && <LinkBox url={shareLink} label="Link tantangan" />}
          </div>
        }
        actions={
          diff !== 'adaptif' ? (
            <button className="btn" onClick={sendChallenge}>
              Tantang teman
            </button>
          ) : null
        }
      />
    );
  }

  const best = profile.modes[duration === 60 ? 'sprint' : `sprint-${duration}`]?.best;

  if (challenge)
    return (
      <ModeIntro
        title="Ada yang menantangmu"
        lead={`${challenge.n} mendapat ${num(challenge.p)} poin di Sprint ${challenge.t} detik. Soalnya sama persis untukmu. Kalahkan skornya!`}
        rules={[`Operasi: ${challenge.o.split('').join(' ')}`, `Tingkat: ${DIFFS.find((d) => d.value === challenge.d)?.label}`, 'Jawaban benar langsung lanjut ke soal berikutnya.']}
        onStart={start}
        startLabel="Terima tantangan"
      />
    );

  return (
    <ModeIntro
      title={weakMode ? 'Latih soal lemah' : 'Sprint'}
      lead={
        weakMode
          ? `Soal yang sering kamu salah atau lama dijawab akan lebih sering muncul. Saat ini ada ${weak.length} soal di daftar ini.`
          : 'Jawab soal sebanyak mungkin sebelum penggaris waktu habis. Jawaban benar langsung lanjut, tanpa tekan Enter.'
      }
      rules={['Benar 5 kali berturut-turut: poin per soal naik sampai ×4.', 'Salah: combo kembali ke awal dan jawaban benarnya ditunjukkan.', 'Mode Adaptif menyesuaikan kesulitan dengan kemampuanmu.']}
      onStart={start}
      best={best ? `Rekor: ${num(best)} poin` : null}
    >
      <Toggles label="Operasi" values={saved.ops} options={OPS.map((o) => ({ value: o, label: o }))} onChange={(v) => setSaved({ ...saved, ops: v })} />
      {!weakMode && (
        <Segmented
          label="Tingkat"
          value={saved.diff}
          options={[{ value: 'adaptif' as SprintDiff, label: 'Adaptif' }, ...DIFFS]}
          onChange={(v) => setSaved({ ...saved, diff: v })}
        />
      )}
      <Segmented
        label="Durasi"
        value={saved.duration}
        options={[
          { value: 30, label: '30 detik' },
          { value: 60, label: '60 detik' },
          { value: 120, label: '2 menit' },
        ]}
        onChange={(v) => setSaved({ ...saved, duration: v })}
      />
    </ModeIntro>
  );
}
