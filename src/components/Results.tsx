import { useEffect, useState, type ReactNode } from 'react';
import type { SessionResult } from '../lib/store.ts';
import { titleOf } from '../lib/store.ts';
import { sfx } from '../lib/sound.ts';
import { num } from '../lib/format.ts';
import { useKeys } from '../lib/hooks.ts';
import type { LogEntry } from './QuizRunner.tsx';
import { formatAnswer } from './QuizRunner.tsx';
import { LevelBar, PenCircle, StickerBadge } from './ui.tsx';

export interface StatItem {
  label: string;
  value: string;
}

export function Results({
  heading,
  score,
  scoreLabel,
  stats,
  session,
  log,
  onAgain,
  onBack,
  extra,
  actions,
  sad = false,
}: {
  heading: string;
  score: string;
  scoreLabel: string;
  stats: StatItem[];
  session: SessionResult | null;
  log?: LogEntry[];
  onAgain: () => void;
  onBack?: () => void;
  extra?: ReactNode;
  actions?: ReactNode;
  sad?: boolean;
}) {
  const [showLog, setShowLog] = useState(false);
  const [mountedAt] = useState(() => Date.now());
  useEffect(() => {
    if (sad) sfx.lose();
    else sfx.finish();
  }, [sad]);
  useKeys((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // jeda kecil supaya Enter dari soal terakhir tidak langsung memulai ulang
      if (Date.now() - mountedAt < 900) return;
      e.preventDefault();
      onAgain();
    }
  });

  const wrong = log?.filter((l) => !l.ok) ?? [];

  return (
    <div className="mx-auto max-w-3xl pt-8">
      <p className="hand text-2xl text-ink-2">{heading}</p>
      <div className="mt-6 flex flex-wrap items-end gap-x-10 gap-y-6">
        <div className="flex items-end gap-4">
          <PenCircle delay={150}>
            <span className="numeral text-[clamp(4.5rem,16vw,8rem)] leading-none">{score}</span>
          </PenCircle>
          <span className="mb-3 text-lg text-ink-2">{scoreLabel}</span>
        </div>
        {session?.newRecord && (
          <p className="hand pop mb-4 -rotate-3 text-3xl text-redpen">
            Rekor baru!
            {session.prevBest !== null && <span className="block text-base text-ink-2">sebelumnya {num(session.prevBest)}</span>}
          </p>
        )}
      </div>

      <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border-t-2 border-ink/15 pt-2">
            <dt className="text-sm text-pencil">{s.label}</dt>
            <dd className="numeral text-2xl">{s.value}</dd>
          </div>
        ))}
      </dl>

      {extra && <div className="mt-8">{extra}</div>}

      {session && (
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <p className="hand text-2xl text-redpen">+{session.xpGained} XP</p>
          <div className="min-w-56 flex-1">
            <LevelBar />
          </div>
          {session.levelAfter > session.levelBefore && (
            <p className="pop w-full text-lg font-bold">
              Naik ke level {session.levelAfter}: <span className="hl">{titleOf(session.levelAfter)}</span>
            </p>
          )}
        </div>
      )}

      {session && session.stickers.length > 0 && (
        <div className="mt-8">
          <p className="font-semibold">Stiker baru</p>
          <div className="mt-3 flex flex-wrap gap-6">
            {session.stickers.map((st) => (
              <div key={st.id} className="pop flex items-center gap-3">
                <StickerBadge glyph={st.glyph} tint={st.tint} size={56} />
                <div>
                  <p className="font-bold">{st.name}</p>
                  <p className="text-sm text-ink-2">{st.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <button className="btn btn-primary btn-lg" onClick={onAgain} autoFocus>
          Main lagi
        </button>
        {actions}
        <a className="btn" href="#/" onClick={onBack}>
          Beranda
        </a>
      </div>

      {log && log.length > 0 && (
        <div className="mt-10">
          <button className="link" onClick={() => setShowLog((v) => !v)}>
            {showLog ? 'Sembunyikan pembahasan' : wrong.length ? `Lihat pembahasan (${wrong.length} salah)` : 'Lihat semua soal'}
          </button>
          {showLog && (
            <ol className="mt-4 space-y-3">
              {log.map((l, i) => (
                <li key={i} className="grid grid-cols-[2rem_1fr] gap-2 border-b border-ink/10 pb-3">
                  <span className={`hand text-xl ${l.ok ? 'text-ink-2' : 'text-redpen'}`}>{l.ok ? '✓' : '✗'}</span>
                  <div>
                    {l.q.context && <p className="text-sm text-ink-2">{l.q.context}</p>}
                    <p className="numeral whitespace-pre-line">{l.q.prompt}</p>
                    <p className="text-sm">
                      Jawabanmu: <b>{l.given ? (l.q.kind === 'choice' ? l.q.choices?.find((c) => c.value === l.given)?.label : l.given.replace('-', '−')) : '—'}</b>
                      {!l.ok && (
                        <>
                          {' '}
                          · Benar: <b>{formatAnswer(l.q)}</b>
                        </>
                      )}
                    </p>
                    {l.q.explain && <p className="mt-0.5 text-sm text-ink-2">{l.q.explain}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
