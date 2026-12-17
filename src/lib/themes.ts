// Daftar tema. Nilai warna sebenarnya ada di index.css ([data-theme=...]).
export type ThemeId = 'papan' | 'malam' | 'sage' | 'kertas';

export const THEMES: { id: ThemeId; name: string; desc: string; meta: string }[] = [
  { id: 'sage', name: 'Sage', desc: 'Hijau keabuan yang terang tapi tidak menyilaukan.', meta: '#e2e8de' },
  { id: 'papan', name: 'Papan tulis', desc: 'Hijau tua yang teduh, tulisan seperti kapur.', meta: '#1e2a26' },
  { id: 'malam', name: 'Malam', desc: 'Biru gelap, enak dipakai di ruangan redup.', meta: '#161b2c' },
  { id: 'kertas', name: 'Kertas', desc: 'Buku kotak-kotak dengan garis margin merah.', meta: '#f6f8fd' },
];

export const DEFAULT_THEME: ThemeId = 'sage';

export function applyTheme(id: string | undefined) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0];
  document.documentElement.dataset.theme = t.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.meta);
}
