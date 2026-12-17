import { useEffect, useRef, useState } from 'react';
import { Results } from '../components/Results.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { ColumnChart } from '../components/Chart.tsx';
import { Countdown, ModeIntro, Ruler, Segmented } from '../components/ui.tsx';
import { kraepelinColumns } from '../lib/gen.ts';
import { recordSession, useProfile, type SessionResult } from '../lib/store.ts';
import { randomSeed } from '../lib/rng.ts';
import { num, pct } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys, useNow, useSaved, useShowKeypad } from '../lib/hooks.ts';

const ROWS = 60;
const ROW_H = 46;

interface ColStat {
  answered: number;
  wrong: number;
}

export default function Kraepelin() {
  const profile = useProfile();
  const showKeypad = useShowKeypad();
  const [cfg, setCfg] = useSaved('kraepelin', { columns: 20, secs: 15, dir: 'naik' as 'naik' | 'turun' });
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'done'>('intro');
  const [count, setCount] = useState(3);
  const [, force] = useState(0);
  const [session, setSession] = useState<SessionResult | null>(null);
  const [switchFlash, setSwitchFlash] = useState(0);
  const G = useRef({ cols: [] as number[][], col: 0, pos: 0, colStart: 0, answers: [] as number[][], stats: [] as ColStat[], done: false });
  const now = useNow(100, phase === 'play');

  const start = () => {
    G.current = { cols: kraepelinColumns(randomSeed(), cfg.columns, ROWS), col: 0, pos: 0, colStart: 0, answers: [[]], stats: [{ answered: 0, wrong: 0 }], done: false };
    setSession(null);
    setPhase('count');
    setCount(3);
    sfx.count();
    let n = 3;
    const id = setInterval(() => {
      n--;
      setCount(n);
      if (n > 0) sfx.count();
      if (n === 0) sfx.go();
      if (n < 0) {
        clearInterval(id);
        G.current.colStart = Date.now();
        setPhase('play');
      }
    }, 600);
  };

  const finish = () => {
    const g = G.current;
    if (g.done) return;
    g.done = true;
    const answered = g.stats.reduce((s, c) => s + c.answered, 0);
    const wrong = g.stats.reduce((s, c) => s + c.wrong, 0);
    const res = recordSession({
      mode: 'kraepelin',
      score: answered - wrong,
      correct: answered - wrong,
      answered,
      timeMs: cfg.columns * cfg.secs * 1000,
      xp: Math.round((answered - wrong) / 3) + 10,
      flags: { columns: cfg.columns },
    });
    setSession(res);
    setPhase('done');
  };

  // Pindah kolom saat waktunya habis
  useEffect(() => {
    if (phase !== 'play') return;
    const g = G.current;
    if (now - g.colStart >= cfg.secs * 1000) {
      if (g.col + 1 >= cfg.columns) return finish();
      g.col++;
      g.pos = 0;
      g.colStart = Date.now();
      g.answers.push([]);
      g.stats.push({ answered: 0, wrong: 0 });
      sfx.switch();
      setSwitchFlash((k) => k + 1);
      force((k) => k + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const press = (k: string) => {
    if (phase !== 'play' || !/^[0-9]$/.test(k)) return;
    const g = G.current;
    const col = g.cols[g.col];
    if (g.pos >= col.length - 1) return;
    const v = Number(k);
    const ok = (col[g.pos] + col[g.pos + 1]) % 10 === v;
    g.answers[g.col].push(v);
    g.stats[g.col].answered++;
    if (!ok) g.stats[g.col].wrong++;
    g.pos++;
    force((x) => x + 1);
  };

  useKeys((e) => {
    if (phase !== 'play') return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      press(e.key);
    } else if (e.key === 'Escape') setPhase('intro');
  });

  if (phase === 'intro') {
    const best = profile.modes.kraepelin?.best;
    return (
      <ModeIntro
        title="Tes Kraepelin"
        lead="Latihan untuk psikotes kerja. Jumlahkan dua angka yang bersebelahan dan tulis digit terakhirnya saja. Setiap beberapa detik kamu harus pindah ke kolom berikutnya."
        rules={['Contoh: 7 dan 8 → 15 → ketik 5.', 'Kraepelin dikerjakan dari bawah ke atas, Pauli dari atas ke bawah.', 'Di akhir ada grafik kecepatan, ketelitian, keajegan, dan ketahanan.']}
        onStart={start}
        best={best ? `Rekor: ${best} jawaban benar` : null}
      >
        <Segmented label="Jumlah kolom" value={cfg.columns} options={[10, 20, 30, 45].map((n) => ({ value: n, label: `${n} kolom` }))} onChange={(v) => setCfg({ ...cfg, columns: v })} />
        <Segmented label="Waktu per kolom" value={cfg.secs} options={[15, 20, 30].map((n) => ({ value: n, label: `${n} detik` }))} onChange={(v) => setCfg({ ...cfg, secs: v })} />
        <Segmented
          label="Arah"
          value={cfg.dir}
          options={[
            { value: 'naik', label: 'Bawah ke atas (Kraepelin)' },
            { value: 'turun', label: 'Atas ke bawah (Pauli)' },
          ]}
          onChange={(v) => setCfg({ ...cfg, dir: v })}
        />
        <p className="text-sm text-pencil">Total waktu: {Math.round((cfg.columns * cfg.secs) / 60 * 10) / 10} menit.</p>
      </ModeIntro>
    );
  }

  if (phase === 'count') return <Countdown n={count} />;

  const g = G.current;

  if (phase === 'done') {
    const counts = g.stats.map((s) => s.answered);
    const answered = counts.reduce((a, b) => a + b, 0);
    const wrong = g.stats.reduce((a, s) => a + s.wrong, 0);
    const avg = answered / g.stats.length;
    const range = Math.max(...counts) - Math.min(...counts);
    const n = counts.length;
    const mx = (n - 1) / 2;
    const slope = n > 1 ? counts.reduce((s, y, x) => s + (x - mx) * (y - avg), 0) / counts.reduce((s, _y, x) => s + (x - mx) ** 2, 0) : 0;
    return (
      <Results
        heading="Tes selesai"
        score={num(answered - wrong)}
        scoreLabel="jawaban benar"
        stats={[
          { label: 'Kecepatan', value: `${num(avg, 1)} / kolom` },
          { label: 'Ketelitian', value: `${pct(answered - wrong, answered)}%` },
          { label: 'Keajegan (selisih)', value: `${range}` },
          { label: 'Ketahanan (tren)', value: `${slope >= 0 ? '+' : ''}${num(slope, 2)}` },
        ]}
        session={session}
        onAgain={start}
        extra={<KraepelinChart stats={g.stats} />}
      />
    );
  }

  const col = g.cols[g.col];
  const left = cfg.secs - (now - g.colStart) / 1000;
  const from = Math.max(0, g.pos - 3);
  const to = Math.min(col.length - 1, g.pos + 5);
  const idxs = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const answers = g.answers[g.col];

  return (
    <div className="mx-auto max-w-2xl pt-5">
      <div className="flex items-center justify-between">
        <button className="hand text-lg text-ink-2 hover:text-ink" onClick={() => setPhase('intro')}>
          ‹ Keluar
        </button>
        <span className="text-sm font-semibold text-pencil">
          Kolom {g.col + 1}/{cfg.columns}
        </span>
      </div>
      <div className="mt-4">
        <Ruler fraction={left / cfg.secs} label={`${Math.max(0, Math.ceil(left))} dtk`} danger={left <= 3} />
      </div>

      <div className="relative mt-6 flex justify-center">
        {switchFlash > 0 && (
          <span key={switchFlash} className="hand pop pointer-events-none absolute -top-2 right-0 -rotate-6 text-3xl text-redpen sm:right-10">
            Pindah!
          </span>
        )}
        <div className={`flex ${cfg.dir === 'naik' ? 'flex-col-reverse' : 'flex-col'} items-center`} style={{ minHeight: ROW_H * 9 }}>
          {idxs.map((i) => {
            const inPair = i === g.pos || i === g.pos + 1;
            const ans = answers[i];
            const ok = ans !== undefined ? (col[i] + col[i + 1]) % 10 === ans : null;
            return (
              <div key={`${g.col}-${i}`} className="relative flex items-center" style={{ height: ROW_H }}>
                <span
                  className={`numeral flex h-[42px] w-16 items-center justify-center rounded-lg text-4xl ${inPair ? 'bg-hl-yellow ring-2 ring-ink' : i < g.pos ? 'text-ink/30' : 'text-ink'}`}
                >
                  {col[i]}
                </span>
                {ans !== undefined && (
                  <span
                    className={`hand absolute left-full ml-3 text-2xl ${ok ? 'text-ink-2' : 'text-redpen'}`}
                    style={{ transform: `translateY(${cfg.dir === 'naik' ? '-' : ''}${ROW_H / 2}px)` }}
                  >
                    {ans}
                  </span>
                )}
                {i === g.pos && (
                  <span className="hand absolute right-full mr-3 text-xl text-pencil" style={{ transform: `translateY(${cfg.dir === 'naik' ? '-' : ''}${ROW_H / 2}px)` }}>
                    ?
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6">
        {showKeypad ? <Keypad onKey={press} enter={false} back={false} compact /> : <p className="text-center text-sm text-pencil">Ketik digit terakhir dari jumlah dua angka yang ditandai.</p>}
      </div>
    </div>
  );
}

function KraepelinChart({ stats }: { stats: ColStat[] }) {
  return (
    <div>
      <ColumnChart
        caption="Jawaban per kolom"
        unit="jawaban"
        labels={stats.map((_, i) => String(i + 1))}
        series={[
          { name: 'Dijawab', color: 'var(--color-chart-a)', values: stats.map((s) => s.answered), kind: 'line' },
          { name: 'Salah', color: 'var(--color-chart-b)', values: stats.map((s) => s.wrong), kind: 'bar' },
        ]}
      />
      <p className="mt-1 text-sm text-ink-2">Garis yang stabil atau naik menunjukkan ketahanan yang baik. Angka di bawah grafik adalah nomor kolom.</p>
    </div>
  );
}
