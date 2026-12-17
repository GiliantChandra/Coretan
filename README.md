# Coretan

Game latihan matematika dan hitung cepat, dengan battle online melawan teman.
Dibuat oleh [Giliant Chandra](https://github.com/GiliantChandra).

Main di **https://giliantchandra.github.io/Coretan/**

## Mode

| Bagian | Mode |
|---|---|
| Hitung cepat | Sprint, Survival, Flash Anzan |
| Rasa angka | Estimasi, Mana lebih besar? |
| Teka-teki | Arena 0–9, Capai target, Lengkapi operator, Grid persamaan |
| Latihan tes | Tes Kraepelin, Penalaran kuantitatif |
| Main bareng | Battle online, Duel satu layar |

Ada juga PR harian (soal yang sama untuk semua orang tiap hari), level dan XP, stiker,
rapor perkembangan, serta empat tema warna (Sage, Papan, Malam, Kertas) di Pengaturan.
Progres disimpan di browser masing-masing.

## Battle online

Buat ruangan, kirim link-nya ke teman, lalu mulai. Ada tiga jenis: Balapan (pertama ke 20
soal benar), Rebutan (soal yang sama, yang tercepat dapat poin) dan Adu target 0–9.
Kalau koneksi putus sebentar, pemain otomatis tersambung lagi ke ruangan yang sama.

Website disajikan GitHub Pages; server battle berjalan di Cloudflare Workers
(satu Durable Object, `worker/index.js`). Logika battle ada di `server/battle.js` dan dipakai
bersama oleh server lokal dan versi Cloudflare.

## Menjalankan di komputer

Perlu Node.js 20 atau lebih baru.

```
npm install
npm run dev
```

Lalu buka http://localhost:5173. Perintah ini menjalankan website dan server battle sekaligus.

## Menerbitkan

| Yang berubah | Caranya |
|---|---|
| Website (`src/`, `index.html`) | Push ke `main`; GitHub Actions membangun dan menerbitkan ke GitHub Pages |
| Server battle (`server/`, `worker/`) | `npm run deploy` (perlu `npx wrangler login` sekali) |

## File

| Folder | Isi |
|---|---|
| `src/pages` | Beranda, Battle, Rapor, Pengaturan |
| `src/modes` | Tiap mode permainan dan daftarnya (`registry.ts`) |
| `src/components` | Komponen bersama: keypad, ilustrasi mode, grafik, layar hasil |
| `src/lib` | Penyimpanan profil, pembuat soal, tema, koneksi battle |
| `server` | Logika battle dan server Node untuk development |
| `worker` | Versi Cloudflare Workers dari server battle |
