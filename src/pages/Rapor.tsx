import { ALL_MODES } from '../modes/registry.ts';
import { ColumnChart } from '../components/Chart.tsx';
import { Avatar, BackLink, LevelBar, StickerBadge } from '../components/ui.tsx';
import { STICKERS, currentStreak, levelOf, titleOf, useProfile, weakKeys } from '../lib/store.ts';
import { num, pct } from '../lib/format.ts';
import { todayKey } from '../lib/rng.ts';

function grade(acc: number) {
  return acc >= 90 ? 'A' : acc >= 75 ? 'B' : acc >= 60 ? 'C' : 'D';
}

export default function Rapor() {
  const p = useProfile();
  const l = levelOf(p.xp);
  const weak = weakKeys(p, 12);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return d;
  });
  const xpByDay = days.map((d) => p.history[todayKey(d)] ?? 0);
  const dayLabels = days.map((d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }));

  const extra = [
    { id: 'sprint-30', route: '#/sprint', name: 'Sprint 30 detik', desc: '', best: (pp: typeof p) => (pp.modes['sprint-30']?.best != null ? `${num(pp.modes['sprint-30'].best!)} poin` : null) },
    { id: 'sprint-120', route: '#/sprint', name: 'Sprint 2 menit', desc: '', best: (pp: typeof p) => (pp.modes['sprint-120']?.best != null ? `${num(pp.modes['sprint-120'].best!)} poin` : null) },
    { id: 'pr', route: '#/pr', name: 'PR harian', desc: '', best: (pp: typeof p) => (pp.modes.pr?.best != null ? `${num(pp.modes.pr.best!, 1)} dtk` : null) },
  ];
  const rows = [...ALL_MODES.map((m) => (m.id === 'sprint' ? { ...m, name: 'Sprint 60 detik' } : m)), ...extra].filter((m) => p.modes[m.id]).map((m) => {
    const s = p.modes[m.id];
    const acc = pct(s.correct, s.answered);
    return { m, s, acc };
  });

  return (
    <div className="pt-6">
      <BackLink />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <h1 className="display text-5xl sm:text-6xl">Rapor</h1>
        <div className="flex items-center gap-4">
          <Avatar name={p.name} color={p.color} size={52} />
          <div>
            <p className="text-xl font-bold">{p.name}</p>
            <p className="text-ink-2">
              Level {l.level}, {titleOf(l.level)}
            </p>
          </div>
        </div>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
        {[
          { label: 'Total XP', value: num(p.xp) },
          { label: 'Main berturut-turut', value: `${currentStreak(p)} hari` },
          { label: 'Rekor beruntun', value: `${p.bestStreak} hari` },
          { label: 'Battle menang', value: `${p.battle.won}/${p.battle.played}` },
        ].map((s) => (
          <div key={s.label} className="border-t-2 border-ink/15 pt-2">
            <dt className="text-sm text-pencil">{s.label}</dt>
            <dd className="numeral text-2xl">{s.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 max-w-md">
        <LevelBar />
      </div>

      <section className="mt-12">
        <ColumnChart caption="XP per hari, 14 hari terakhir" unit="XP" labels={dayLabels} series={[{ name: 'XP', color: 'var(--color-chart-a)', values: xpByDay, kind: 'bar' }]} />
      </section>

      <section className="mt-12">
        <h2 className="display text-3xl">Nilai per latihan</h2>
        {rows.length === 0 ? (
          <p className="mt-4 text-ink-2">
            Belum ada nilai. <a className="link" href="#/sprint">Mainkan Sprint</a> untuk mengisi rapor pertamamu.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="border-b-2 border-edge">
                  <th className="py-2 pr-4 font-semibold">Latihan</th>
                  <th className="py-2 pr-4 font-semibold">Dimainkan</th>
                  <th className="py-2 pr-4 font-semibold">Rekor</th>
                  <th className="py-2 pr-4 font-semibold">Akurasi</th>
                  <th className="py-2 font-semibold">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ m, s, acc }) => (
                  <tr key={m.id} className="border-b border-ink/10">
                    <td className="py-2.5 pr-4">
                      <a className="font-semibold hover:underline" href={m.route}>
                        {m.name}
                      </a>
                    </td>
                    <td className="numeral py-2.5 pr-4">{s.plays}×</td>
                    <td className="py-2.5 pr-4">{m.best(p) ?? '—'}</td>
                    <td className="numeral py-2.5 pr-4">{s.answered ? `${acc}%` : '—'}</td>
                    <td className="hand py-2.5 text-2xl text-redpen">{s.answered ? grade(acc) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-sm text-pencil">Nilai dari akurasi: A ≥ 90%, B ≥ 75%, C ≥ 60%.</p>
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="display text-3xl">Perlu latihan lagi</h2>
        {weak.length === 0 ? (
          <p className="mt-3 text-ink-2">Belum ada soal yang sering salah. Soal yang sering keliru atau lama dijawab akan muncul di sini.</p>
        ) : (
          <>
            <p className="mt-2 text-ink-2">Soal yang paling sering salah atau lama kamu jawab:</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {weak.map((k) => (
                <li key={k} className="numeral rounded-lg border-2 border-edge bg-card px-3 py-1 text-lg">
                  {k.replace(/([+−×÷])/, ' $1 ')}
                </li>
              ))}
            </ul>
            <a className="btn btn-primary mt-5" href="#/sprint?latih=lemah">
              Latih soal-soal ini
            </a>
          </>
        )}
      </section>

      <section className="mt-12">
        <h2 className="display text-3xl">Stiker</h2>
        <p className="mt-2 text-ink-2">
          {Object.keys(p.stickers).length} dari {STICKERS.length} terkumpul.
        </p>
        <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {STICKERS.map((st) => {
            const got = !!p.stickers[st.id];
            return (
              <li key={st.id} className="flex items-center gap-3">
                <StickerBadge glyph={st.glyph} tint={st.tint} earned={got} size={54} />
                <div className="min-w-0">
                  <p className={`font-bold ${got ? '' : 'text-ink/50'}`}>{st.name}</p>
                  <p className="text-sm text-ink-2">{st.desc}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-14 border-t-2 border-line pt-6 text-sm text-pencil">
        Mau ganti nama, warna avatar, atau tema? Buka{' '}
        <a className="link" href="#/pengaturan">
          Pengaturan
        </a>
        .
      </p>
    </div>
  );
}
