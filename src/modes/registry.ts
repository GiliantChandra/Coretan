import type { Profile } from '../lib/store.ts';
import { clock, num } from '../lib/format.ts';

export interface ModeMeta {
  id: string;
  route: string;
  name: string;
  desc: string;
  /** label singkat di kartu, misalnya "60 detik" */
  tag: string;
  best: (p: Profile) => string | null;
}

export type Tone = 'hl-yellow' | 'hl-blue' | 'hl-pink' | 'hl-green' | 'hl-orange';

const bestOf = (p: Profile, id: string) => p.modes[id]?.best ?? null;
const pts = (id: string, unit = 'poin') => (p: Profile) => {
  const b = bestOf(p, id);
  return b === null ? null : `${num(b)} ${unit}`;
};

export const CHAPTERS: { id: string; title: string; blurb: string; tone: Tone; modes: ModeMeta[] }[] = [
  {
    id: 'hitung-cepat',
    title: 'Hitung cepat',
    blurb: 'Jawab soal sebanyak mungkin sebelum waktunya habis.',
    tone: 'hl-yellow',
    modes: [
      { id: 'sprint', route: '#/sprint', name: 'Sprint', desc: 'Soal beruntun selama 60 detik. Jawaban benar berturut-turut melipatgandakan poin.', tag: '60 detik', best: (p) => {
        const b = bestOf(p, 'sprint');
        if (b !== null) return `${num(b)} poin`;
        const alt = (['sprint-30', 'sprint-120'] as const).find((k) => bestOf(p, k) !== null);
        return alt ? `${num(bestOf(p, alt)!)} poin (${alt === 'sprint-30' ? '30 dtk' : '2 mnt'})` : null;
      } },
      { id: 'survival', route: '#/survival', name: 'Survival', desc: 'Tiga nyawa. Waktu per soal makin pendek setiap kali kamu benar.', tag: '3 nyawa', best: pts('survival', 'soal') },
      { id: 'flash', route: '#/flash', name: 'Flash Anzan', desc: 'Angka muncul satu per satu dengan cepat. Jumlahkan di kepala.', tag: '5 ronde', best: (p) => (bestOf(p, 'flash') === null ? null : `${bestOf(p, 'flash')}/5 ronde`) },
    ],
  },
  {
    id: 'rasa-angka',
    title: 'Rasa angka',
    blurb: 'Kira-kira dan bandingkan angka tanpa menghitung sampai habis.',
    tone: 'hl-blue',
    modes: [
      { id: 'estimasi', route: '#/estimasi', name: 'Estimasi', desc: 'Tebak hasil yang mendekati. Makin dekat, makin besar poinnya.', tag: '10 soal', best: pts('estimasi') },
      { id: 'banding', route: '#/banding', name: 'Mana lebih besar?', desc: 'Bandingkan pecahan, persen, pangkat, dan akar secepatnya.', tag: '15 soal', best: pts('banding') },
    ],
  },
  {
    id: 'teka-teki',
    title: 'Teka-teki',
    blurb: 'Susun angka dan operasi sampai hasilnya pas.',
    tone: 'hl-pink',
    modes: [
      { id: 'arena', route: '#/arena', name: 'Arena 0–9', desc: 'Pakai semua kartu 0 sampai 9, masing-masing sekali, untuk mencapai target.', tag: '3 ronde', best: pts('arena') },
      { id: 'target', route: '#/target', name: 'Capai target', desc: 'Empat angka dan operasi bebas. Bisakah kamu mendapat angka targetnya?', tag: '5 ronde', best: pts('target') },
      { id: 'operator', route: '#/operator', name: 'Lengkapi operator', desc: 'Isi tanda + − × ÷ yang hilang supaya persamaannya benar.', tag: '90 detik', best: pts('operator') },
      { id: 'grid', route: '#/grid', name: 'Grid persamaan', desc: 'Isi kotak 3×3 dengan angka 1–9 supaya semua baris dan kolom benar.', tag: '1 teka-teki', best: (p) => (bestOf(p, 'grid') === null ? null : clock(bestOf(p, 'grid')!)) },
    ],
  },
  {
    id: 'latihan-tes',
    title: 'Latihan tes',
    blurb: 'Persiapan psikotes kerja dan tes masuk kuliah.',
    tone: 'hl-green',
    modes: [
      { id: 'kraepelin', route: '#/kraepelin', name: 'Tes Kraepelin', desc: 'Jumlahkan dua angka berdekatan, kolom demi kolom. Lihat grafik ketahananmu.', tag: 'Psikotes', best: pts('kraepelin', 'benar') },
      { id: 'kuantitatif', route: '#/kuantitatif', name: 'Penalaran kuantitatif', desc: 'Deret angka, soal cerita, dan perbandingan P dan Q ala tes masuk.', tag: '15 soal', best: (p) => (bestOf(p, 'kuantitatif') === null ? null : `${bestOf(p, 'kuantitatif')}/15`) },
    ],
  },
  {
    id: 'main-bareng',
    title: 'Main bareng',
    blurb: 'Tanding dengan teman, online atau di satu layar.',
    tone: 'hl-orange',
    modes: [
      { id: 'battle', route: '#/battle', name: 'Battle online', desc: 'Buat ruangan dan bagikan kodenya, atau cari lawan acak.', tag: '2–6 pemain', best: (p) => (p.battle.played ? `${p.battle.won} menang` : null) },
      { id: 'duel', route: '#/duel', name: 'Duel satu layar', desc: 'Dua pemain berhadapan di satu HP atau laptop. Siapa paling cepat?', tag: '2 pemain', best: () => null },
    ],
  },
];

export const ALL_MODES = CHAPTERS.flatMap((c) => c.modes);
