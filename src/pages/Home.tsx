import type { CSSProperties } from 'react';
import { CHAPTERS, type ModeMeta, type Tone } from '../modes/registry.ts';
import { currentStreak, levelOf, titleOf, useProfile } from '../lib/store.ts';
import { todayKey } from '../lib/rng.ts';
import { seconds } from '../lib/format.ts';
import { ModeArt } from '../components/ModeArt.tsx';
import { Avatar, LevelBar } from '../components/ui.tsx';

const tone = (t: Tone) => ({ ['--tone' as string]: `var(--color-${t})` }) as CSSProperties;

function Tally({ n }: { n: number }) {
  // turus: empat garis tegak, garis kelima mencoret
  const groups = Math.floor(Math.min(n, 30) / 5);
  const rest = Math.min(n, 30) % 5;
  return (
    <span className="inline-flex items-center gap-2" aria-label={`${n} hari`}>
      {Array.from({ length: groups }, (_, g) => (
        <svg key={g} width="30" height="22" viewBox="0 0 30 22" aria-hidden>
          {[4, 10, 16, 22].map((x) => (
            <line key={x} x1={x} y1="2" x2={x} y2="20" stroke="var(--color-ink)" strokeWidth="2.2" strokeLinecap="round" />
          ))}
          <line x1="1" y1="17" x2="27" y2="5" stroke="var(--color-redpen)" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      ))}
      {rest > 0 && (
        <svg width={rest * 6 + 4} height="22" viewBox={`0 0 ${rest * 6 + 4} 22`} aria-hidden>
          {Array.from({ length: rest }, (_, i) => (
            <line key={i} x1={4 + i * 6} y1="2" x2={4 + i * 6} y2="20" stroke="var(--color-ink)" strokeWidth="2.2" strokeLinecap="round" />
          ))}
        </svg>
      )}
    </span>
  );
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path d="M3.5 1.8 L12 7 L3.5 12.2 Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function ModeCard({ m, best }: { m: ModeMeta; best: string | null }) {
  return (
    <a href={m.route} className="card card-link group h-full overflow-hidden">
      <div className="art-panel relative border-b-2 border-line px-6 pt-4 pb-3">
        <ModeArt id={m.id} className="mx-auto h-28 w-full max-w-[220px]" />
        <span className="play-badge absolute right-3 bottom-3">
          <PlayIcon />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4 pt-3.5">
        <h3 className="text-xl font-extrabold [font-stretch:108%]">{m.name}</h3>
        <p className="mt-1 text-[15px] leading-snug text-ink-2">{m.desc}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className="tag">{m.tag}</span>
          {best ? <span className="hand text-[15px] text-ink">Rekor {best}</span> : <span className="text-sm text-pencil">Belum dicoba</span>}
        </div>
      </div>
    </a>
  );
}

export default function Home() {
  const p = useProfile();
  const l = levelOf(p.xp);
  const streak = currentStreak(p);
  const pr = p.daily[todayKey()];
  const today = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="pt-8">
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" aria-label="Hari ini">
        <a href="#/pr" className="card card-link group overflow-hidden sm:flex-row" style={tone('hl-yellow')}>
          <div className="art-panel flex items-center justify-center border-b-2 border-line px-6 py-4 sm:w-56 sm:border-r-2 sm:border-b-0">
            <ModeArt id="pr" className="h-28 w-full max-w-[200px]" />
          </div>
          <div className="flex flex-1 flex-col p-5">
            <p className="text-sm font-semibold text-pencil first-letter:uppercase">{today}</p>
            <h2 className="display mt-1 text-3xl">PR hari ini</h2>
            <p className="mt-2 max-w-[44ch] text-ink-2">20 soal campuran yang sama untuk semua orang hari ini. Selesaikan secepatnya, lalu bandingkan waktumu dengan teman.</p>
            <div className="mt-auto flex flex-wrap items-center gap-4 pt-4">
              <span className="btn btn-primary btn-sm">{pr ? 'Coba lagi' : 'Kerjakan PR'}</span>
              {pr ? <span className="hand text-lg text-ink">Waktumu {seconds(pr.timeMs + pr.wrong * 5000)} detik</span> : <span className="text-sm text-pencil">Belum dikerjakan</span>}
            </div>
          </div>
        </a>

        <div className="card flex flex-col p-5">
          <div className="flex items-center gap-3">
            <Avatar name={p.name} color={p.color} size={44} />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{p.name}</p>
              <p className="text-sm text-ink-2">
                Level {l.level}, {titleOf(l.level)}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <LevelBar />
          </div>
          <div className="mt-4 flex items-center gap-3 border-t-2 border-line pt-4">
            <span className="numeral text-3xl">{streak}</span>
            <span className="text-ink-2">hari berturut-turut</span>
            {streak > 0 && <Tally n={streak} />}
          </div>
          <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-4 text-sm">
            <a className="link" href="#/rapor">
              Lihat rapor
            </a>
            <a className="link" href="#/pengaturan">
              Ganti tema
            </a>
          </div>
        </div>
      </section>

      <nav className="no-scrollbar sticky top-0 z-20 -mx-4 mt-10 flex gap-2 overflow-x-auto bg-paper px-4 py-3 lg:flex-wrap" aria-label="Lompat ke bagian">
        {CHAPTERS.map((ch) => (
          <button key={ch.id} type="button" className="chip" style={tone(ch.tone)} onClick={() => jump(ch.id)}>
            <span className="h-3 w-3 rounded-full border-2 border-edge" style={{ background: 'var(--tone)' }} aria-hidden />
            {ch.title}
            <span className="text-sm font-medium text-pencil">{ch.modes.length}</span>
          </button>
        ))}
      </nav>

      {CHAPTERS.map((ch) => (
        <section key={ch.id} id={ch.id} className="mt-10 scroll-mt-20" style={tone(ch.tone)} aria-labelledby={`${ch.id}-h`}>
          <div className="flex items-center gap-3">
            <span className="h-8 w-2 rounded-full" style={{ background: 'var(--tone)' }} aria-hidden />
            <h2 id={`${ch.id}-h`} className="display text-3xl sm:text-4xl">
              {ch.title}
            </h2>
          </div>
          <p className="mt-2 text-ink-2">{ch.blurb}</p>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ch.modes.map((m) => (
              <li key={m.id} className="min-w-0">
                <ModeCard m={m} best={m.best(p)} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <footer className="mt-16 border-t-2 border-line pt-6 text-sm text-pencil">
        Progres tersimpan di browser ini. Ganti tema, nama, dan suara di{' '}
        <a className="link" href="#/pengaturan">
          Pengaturan
        </a>
        .
      </footer>
    </div>
  );
}
