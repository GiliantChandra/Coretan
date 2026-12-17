// Format angka gaya Indonesia: titik untuk ribuan, koma untuk desimal.

export function num(n: number, digits = 0) {
  return n.toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function seconds(ms: number, digits = 1) {
  return (ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function clock(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function pct(part: number, whole: number) {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}
