import { useState } from 'react';
import { ModeIntro, Segmented } from '../components/ui.tsx';
import { target4 } from '../lib/gen.ts';
import { useProfile } from '../lib/store.ts';
import { mathRng } from '../lib/rng.ts';
import { num } from '../lib/format.ts';
import { useSaved } from '../lib/hooks.ts';
import { TargetGame, type TargetGameConfig } from './TargetGame.tsx';

type D = 'mudah' | 'sedang' | 'sulit';
const SECONDS: Record<D, number> = { mudah: 60, sedang: 90, sulit: 120 };

export default function Target() {
  const profile = useProfile();
  const [cfg, setCfg] = useSaved('target', { diff: 'mudah' as D });
  const [playing, setPlaying] = useState(0);

  if (playing) {
    const game: TargetGameConfig = {
      mode: 'target',
      label: 'Capai target',
      rounds: 5,
      seconds: SECONDS[cfg.diff],
      exactBase: 50,
      make: () => {
        const p = target4(mathRng, cfg.diff);
        return { tiles: p.nums, target: p.target, solution: p.solution, concat: false };
      },
    };
    return <TargetGame key={playing} cfg={game} onQuit={() => setPlaying(0)} />;
  }

  const best = profile.modes.target?.best;
  return (
    <ModeIntro
      title="Capai target"
      lead="Empat kartu angka dan satu target. Gabungkan keempatnya dengan + − × ÷ dan kurung sampai hasilnya tepat sama dengan target."
      rules={['Setiap kartu dipakai tepat sekali.', 'Tepat sasaran: 50 poin + sisa detik.', '5 ronde. Selalu ada setidaknya satu jawaban.']}
      onStart={() => setPlaying((p) => p + 1)}
      best={best ? `Rekor: ${num(best)} poin` : null}
    >
      <Segmented
        label="Tingkat"
        value={cfg.diff}
        options={[
          { value: 'mudah', label: 'Mudah (1–9)' },
          { value: 'sedang', label: 'Sedang (1–12)' },
          { value: 'sulit', label: 'Sulit (ada 25–100)' },
        ]}
        onChange={(v) => setCfg({ diff: v })}
      />
    </ModeIntro>
  );
}
