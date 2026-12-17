// Trik hitung cepat yang muncul sebagai catatan kecil di bawah soal yang cocok.
import type { Op } from './gen.ts';

export function tipFor(a: number, op: Op, b: number): string | null {
  if (op === '×') {
    const x = Math.min(a, b);
    const y = Math.max(a, b);
    if (x === y && x % 10 === 5 && x < 100 && x > 10) {
      const t = Math.floor(x / 10);
      return `Berakhiran 5 dikuadratkan: ${t} × ${t + 1} = ${t * (t + 1)}, lalu tempel 25 di belakangnya.`;
    }
    if (x === 11 && y >= 12 && y <= 99) {
      const d1 = Math.floor(y / 10);
      const d2 = y % 10;
      return d1 + d2 < 10
        ? `Kali 11: tulis ${d1} dan ${d2}, sisipkan ${d1} + ${d2} = ${d1 + d2} di tengahnya.`
        : `Kali 11: sisipkan ${d1} + ${d2} = ${d1 + d2} di tengah ${d1}_${d2}, puluhannya dibawa ke depan.`;
    }
    if (x === 25 && y > 4) return `Kali 25 sama dengan kali 100 lalu dibagi 4: ${y * 100} ÷ 4.`;
    if (x === 5 && y > 10) return `Kali 5 sama dengan kali 10 lalu dibagi 2: ${y * 10} ÷ 2.`;
    if (x === 9 && y > 10) return `Kali 9 sama dengan kali 10 dikurangi sekali: ${y * 10} − ${y}.`;
    if (x >= 88 && y < 100 && x !== y) {
      return `Dekat 100: ${y} − ${100 - x} = ${y - (100 - x)} jadi depannya, ${100 - x} × ${100 - y} jadi dua digit belakang.`;
    }
    if (y - x === 2 && x > 10) {
      const n = x + 1;
      return `${x} × ${y} = ${n}² − 1. Cukup kuadratkan ${n} lalu kurangi 1.`;
    }
    if (x === 4 && y > 12) return `Kali 4 = gandakan dua kali: ${y} → ${y * 2} → …`;
    if (x <= 9 && y >= 11 && y <= 99 && y % 10 !== 0) {
      const tens = Math.floor(y / 10) * 10;
      return `Pecah jadi puluhan dan satuan: ${tens} × ${x} + ${y - tens} × ${x}.`;
    }
  }
  if (op === '+') {
    if (b > 9 && b % 10 === 9) return `Tambah ${b} = tambah ${b + 1}, lalu kurangi 1.`;
    if (a > 9 && a % 10 === 9) return `Bulatkan ${a} jadi ${a + 1}, jumlahkan, lalu kurangi 1.`;
    if (b > 9 && b % 10 === 8) return `Tambah ${b} = tambah ${b + 2}, lalu kurangi 2.`;
  }
  if (op === '−') {
    if (b > 9 && (b % 10 === 9 || b % 10 === 8 || b % 10 === 7)) {
      const up = Math.ceil(b / 10) * 10;
      return `Kurang ${b} = kurang ${up}, lalu tambah ${up - b}.`;
    }
    if (a % 100 === 0 && a > 0) return `Dari ${a}: hitung berapa yang perlu ditambahkan ke ${b} supaya jadi ${a}.`;
  }
  if (op === '÷') {
    if (b === 5 && a > 50) return `Bagi 5 sama dengan kali 2 lalu dibagi 10: ${a * 2} ÷ 10.`;
    if (b === 25) return `Bagi 25 sama dengan kali 4 lalu dibagi 100: ${a * 4} ÷ 100.`;
    if (b === 4 && a > 40) return `Bagi 4 = bagi 2 dua kali: ${a} → ${a / 2} → …`;
    if (b === 9 || b === 3) return `Cek cepat: angka habis dibagi ${b} kalau jumlah digitnya habis dibagi ${b}.`;
  }
  return null;
}
