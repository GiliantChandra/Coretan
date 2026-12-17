import { useState } from 'react';
import { Avatar, BackLink, Segmented } from '../components/ui.tsx';
import { AVATAR_COLORS, resetProfile, updateProfile, useProfile } from '../lib/store.ts';
import { THEMES, type ThemeId } from '../lib/themes.ts';

// Pratinjau kecil yang memakai warna tema itu sendiri (data-theme di elemen ini).
function ThemePreview({ id }: { id: ThemeId }) {
  return (
    <div data-theme={id} className="pointer-events-none rounded-xl bg-paper p-3 text-ink" aria-hidden>
      <div className="flex items-center justify-between">
        <span className="display text-base">Coretan</span>
        <span className="h-2 w-10 rounded-full bg-ink/30" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(['hl-yellow', 'hl-blue', 'hl-pink'] as const).map((t) => (
          <div key={t} className="overflow-hidden rounded-lg border-2 border-line bg-card">
            <div className="h-7" style={{ background: `color-mix(in oklab, var(--color-${t}) var(--tint), var(--tint-base, var(--color-card)))` }} />
            <div className="space-y-1 p-1.5">
              <div className="h-1.5 w-3/4 rounded-full bg-ink/70" />
              <div className="h-1.5 w-1/2 rounded-full bg-ink/30" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="numeral rounded-md border-2 border-edge bg-hl-yellow px-2 text-xs">Mulai</span>
        <span className="hand text-sm text-redpen">benar!</span>
      </div>
    </div>
  );
}

export default function Pengaturan() {
  const p = useProfile();
  const [name, setName] = useState(p.name);

  const set = (k: 'sound' | 'tips', v: boolean) =>
    updateProfile((pp) => {
      pp.settings[k] = v;
    });

  return (
    <div className="pt-6">
      <BackLink />
      <h1 className="display mt-6 text-5xl sm:text-6xl">Pengaturan</h1>

      <section className="mt-10" aria-labelledby="set-tema">
        <h2 id="set-tema" className="display text-3xl">
          Tema warna
        </h2>
        <p className="mt-2 text-ink-2">Pilih yang paling nyaman untuk matamu. Langsung berlaku di semua halaman.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Tema warna">
          {THEMES.map((t) => {
            const on = p.settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() =>
                  updateProfile((pp) => {
                    pp.settings.theme = t.id;
                    pp.settings.themePicked = true;
                  })
                }
                className={`card flex flex-col p-2 text-left transition-[border-color,transform] hover:-translate-y-0.5 ${on ? 'border-edge shadow-[0_4px_0_var(--color-shadow)]' : 'hover:border-edge'}`}
              >
                <ThemePreview id={t.id} />
                <div className="flex items-start justify-between gap-2 px-1.5 pt-3 pb-1.5">
                  <div>
                    <p className="font-bold">
                      {t.name}
                      {t.id === 'sage' && <span className="ml-2 text-sm font-medium text-pencil">bawaan</span>}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-2">{t.desc}</p>
                  </div>
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-edge bg-hl-green' : 'border-line'}`} aria-hidden>
                    {on && (
                      <svg width="12" height="12" viewBox="0 0 12 12">
                        <path d="M2 6.5 L5 9.5 L10 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-14 max-w-2xl" aria-labelledby="set-profil">
        <h2 id="set-profil" className="display text-3xl">
          Profil
        </h2>
        <div className="mt-5 flex flex-wrap items-end gap-5">
          <Avatar name={name || p.name} color={p.color} size={56} />
          <div>
            <label htmlFor="set-name" className="text-sm font-semibold text-ink-2">
              Nama
            </label>
            <input
              id="set-name"
              className="mt-1.5 block rounded-lg border-2 border-edge bg-card px-3 py-2 text-lg"
              value={name}
              maxLength={16}
              onChange={(e) => setName(e.target.value)}
              onBlur={() =>
                updateProfile((pp) => {
                  pp.name = name.trim() || pp.name;
                })
              }
            />
          </div>
        </div>
        <fieldset className="mt-5">
          <legend className="mb-1.5 text-sm font-semibold text-ink-2">Warna avatar</legend>
          <div className="flex flex-wrap gap-2.5">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Warna ${c}`}
                aria-pressed={p.color === c}
                onClick={() =>
                  updateProfile((pp) => {
                    pp.color = c;
                  })
                }
                className={`h-9 w-9 rounded-full border-2 border-edge ${p.color === c ? 'ring-4 ring-ink/30' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
      </section>

      <section className="mt-14 max-w-2xl space-y-6" aria-labelledby="set-main">
        <h2 id="set-main" className="display text-3xl">
          Permainan
        </h2>
        <Segmented label="Efek suara" value={p.settings.sound ? 'on' : 'off'} options={[{ value: 'on', label: 'Nyala' }, { value: 'off', label: 'Mati' }]} onChange={(v) => set('sound', v === 'on')} />
        <Segmented label="Catatan trik di bawah soal" value={p.settings.tips ? 'on' : 'off'} options={[{ value: 'on', label: 'Tampilkan' }, { value: 'off', label: 'Sembunyikan' }]} onChange={(v) => set('tips', v === 'on')} />
        <Segmented
          label="Keypad angka di layar"
          value={p.settings.keypad}
          options={[
            { value: 'auto', label: 'Otomatis' },
            { value: 'always', label: 'Selalu' },
            { value: 'never', label: 'Tidak pernah' },
          ]}
          onChange={(v) =>
            updateProfile((pp) => {
              pp.settings.keypad = v;
            })
          }
        />
      </section>

      <section className="mt-14 max-w-2xl border-t-2 border-line pt-8" aria-labelledby="set-data">
        <h2 id="set-data" className="display text-3xl">
          Data
        </h2>
        <p className="mt-2 text-ink-2">Semua progres disimpan di browser ini saja, tanpa akun.</p>
        <button
          className="btn btn-sm mt-4"
          onClick={() => {
            if (window.confirm('Hapus semua XP, rekor, stiker, dan riwayat di browser ini? Nama, warna, dan tema tetap disimpan. Ini tidak bisa dibatalkan.')) resetProfile();
          }}
        >
          Hapus semua progres
        </button>
      </section>
    </div>
  );
}
