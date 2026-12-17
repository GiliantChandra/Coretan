import { useState } from 'react';
import { ModeIntro, Segmented } from '../components/ui.tsx';
import { arena09 } from '../lib/gen.ts';
import { useProfile } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { num } from '../lib/format.ts';
import { useSaved } from '../lib/hooks.ts';
import { TargetGame, type TargetGameConfig } from './TargetGame.tsx';

type D = 'mudah' | 'sedang' | 'sulit';
const SECONDS: Record<D, number> = { mudah: 150, sedang: 180, sulit: 240 };

export default function Arena() {
  const profile = useProfile();
  const [cfg, setCfg] = useSaved('arena', { diff: 'mudah' as D });
  const [playing, setPlaying] = useState(0);

  if (playing) {
    const game: TargetGameConfig = {
      mode: 'arena',
      label: 'Arena 0–9',
      rounds: 3,
      seconds: SECONDS[cfg.diff],
      exactBase: 100,
      nearPoints: (d) => (d <= 5 ? 40 : d <= 10 ? 20 : 0),
      make: () => {
        const p = arena09(mathRng, cfg.diff);
        return { tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], target: p.target, solution: p.solution, concat: p.concat };
      },
    };
    return <TargetGame key={playing} cfg={game} onQuit={() => setPlaying(0)} />;
  }

  const best = profile.modes.arena?.best;
  return (
    <ModeIntro
      title="Arena 0–9"
      lead="Ada satu angka target. Pakai semua kartu 0 sampai 9, masing-masing tepat sekali, dengan operasi apa saja untuk mencapainya."
      rules={[
        'Operasi: + − × ÷, pangkat (^), dan kurung.',
        cfg.diff === 'sulit' ? 'Di tingkat Sulit, kartu tidak boleh digabung.' : 'Kartu boleh digabung jadi angka puluhan: ketuk 1 lalu 2 untuk membuat 12.',
        'Tepat sasaran: 100 poin + sisa detik. Selisih ≤ 5: 40 poin. Selisih ≤ 10: 20 poin.',
        '3 ronde. Kalau waktu habis, susunan yang sudah lengkap otomatis dikumpulkan.',
      ]}
      onStart={() => setPlaying((p) => p + 1)}
      best={best ? `Rekor: ${num(best)} poin` : null}
      aside={
        <div className="note rounded-sm p-5">
          <p className="hand text-lg">Contoh, target 100:</p>
          <p className="numeral mt-2 text-xl leading-snug">1 + 2 + 3 + 4 + 5 + 6 + 7 + 0 + 8 × 9</p>
          <p className="hand mt-2 text-sm text-ink-2">Semua kartu 0–9 terpakai sekali, dan 8 × 9 dihitung lebih dulu. Hasilnya 100.</p>
        </div>
      }
    >
      <Segmented
        label="Tingkat"
        value={cfg.diff}
        options={[
          { value: 'mudah', label: 'Mudah (40–200)' },
          { value: 'sedang', label: 'Sedang (200–999)' },
          { value: 'sulit', label: 'Sulit (1000+)' },
        ]}
        onChange={(v) => setCfg({ diff: v })}
      />
    </ModeIntro>
  );
}
