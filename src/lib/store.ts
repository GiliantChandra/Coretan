// Semua progres pemain disimpan di localStorage browser (tanpa akun).
import { useSyncExternalStore } from 'react';
import { dayDiff, todayKey } from './rng.ts';
import { DEFAULT_THEME, type ThemeId } from './themes.ts';

export interface ModeStat {
  plays: number;
  best: number | null;
  correct: number;
  answered: number;
  timeMs: number;
}

export interface WeakFact {
  miss: number;
  slow: number;
  seen: number;
}

export interface Settings {
  sound: boolean;
  tips: boolean;
  keypad: 'auto' | 'always' | 'never';
  theme: ThemeId;
  /** true kalau pemain pernah memilih tema sendiri di Pengaturan */
  themePicked?: boolean;
}

export interface Profile {
  version: 1;
  name: string;
  color: string;
  xp: number;
  streak: number;
  bestStreak: number;
  lastPlayDay: string | null;
  daily: Record<string, { timeMs: number; wrong: number }>;
  modes: Record<string, ModeStat>;
  history: Record<string, number>;
  weak: Record<string, WeakFact>;
  levels: Record<string, number>;
  stickers: Record<string, string>;
  battle: { played: number; won: number };
  settings: Settings;
}

export const AVATAR_COLORS = ['#D7332A', '#1B2A6B', '#1F8A4C', '#C46A00', '#7B3FC4', '#0B7FA3'];

function defaults(): Profile {
  return {
    version: 1,
    name: `Pemain${Math.floor(100 + Math.random() * 900)}`,
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    xp: 0,
    streak: 0,
    bestStreak: 0,
    lastPlayDay: null,
    daily: {},
    modes: {},
    history: {},
    weak: {},
    levels: {},
    stickers: {},
    battle: { played: 0, won: 0 },
    settings: { sound: true, tips: true, keypad: 'auto', theme: DEFAULT_THEME },
  };
}

const KEY = 'coretan:v1';

function load(): Profile {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Profile>;
      const settings = { ...d.settings, ...p.settings };
      // tema yang belum pernah dipilih sendiri ikut tema bawaan terbaru
      if (!settings.themePicked) settings.theme = d.settings.theme;
      return { ...d, ...p, settings, battle: { ...d.battle, ...p.battle } };
    }
  } catch {
    /* data rusak: mulai dari awal */
  }
  return d;
}

let profile: Profile = load();
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* penyimpanan penuh atau diblokir */
  }
}

export const getProfile = () => profile;

export function updateProfile(fn: (p: Profile) => void) {
  const next = structuredClone(profile);
  fn(next);
  profile = next;
  save();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const useProfile = () => useSyncExternalStore(subscribe, getProfile, getProfile);

export function resetProfile() {
  const keep = { name: profile.name, color: profile.color, settings: profile.settings };
  profile = { ...defaults(), ...keep };
  save();
  listeners.forEach((l) => l());
}

// ---------- Level & XP ----------

export const xpForLevel = (n: number) => 50 * (n - 1) * n;

export function levelOf(xp: number) {
  let n = 1;
  while (xp >= xpForLevel(n + 1)) n++;
  const from = xpForLevel(n);
  const to = xpForLevel(n + 1);
  return { level: n, into: xp - from, need: to - from, progress: (xp - from) / (to - from) };
}

const TITLES: [number, string][] = [
  [1, 'Murid baru'],
  [3, 'Penghitung'],
  [5, 'Juara kelas'],
  [8, 'Juara sekolah'],
  [12, 'Peserta olimpiade'],
  [16, 'Juara olimpiade'],
  [20, 'Profesor'],
  [30, 'Legenda angka'],
];

export function titleOf(level: number) {
  let t = TITLES[0][1];
  for (const [l, name] of TITLES) if (level >= l) t = name;
  return t;
}

export function currentStreak(p: Profile) {
  if (!p.lastPlayDay) return 0;
  return dayDiff(p.lastPlayDay, todayKey()) <= 1 ? p.streak : 0;
}

// ---------- Fakta lemah (soal yang sering salah atau lama) ----------

export function weakKeys(p: Profile, n = 12) {
  return Object.entries(p.weak)
    .map(([k, w]) => ({ k, score: (w.miss * 2 + w.slow) / Math.max(1, Math.sqrt(w.seen)) }))
    .filter((x) => x.score >= 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.k);
}

// ---------- Level adaptif per operasi ----------

export const getAdaptive = (key: string, fallback = 2) => profile.levels[key] ?? fallback;

export function setAdaptive(key: string, v: number) {
  updateProfile((p) => {
    p.levels[key] = Math.max(1, Math.min(10, v));
  });
}

// ---------- Stiker (pencapaian) ----------

export interface SessionInput {
  mode: string;
  score: number;
  lowerIsBetter?: boolean;
  correct: number;
  answered: number;
  timeMs: number;
  xp: number;
  facts?: { key: string; ok: boolean; ms: number }[];
  flags?: Record<string, number | boolean | string>;
}

export interface StickerDef {
  id: string;
  name: string;
  desc: string;
  glyph: string;
  tint: string;
  test: (p: Profile, s: SessionInput | null) => boolean;
}

const f = (s: SessionInput | null, k: string) => (s?.flags?.[k] ?? 0) as number;

export const STICKERS: StickerDef[] = [
  { id: 'first', name: 'Langkah pertama', desc: 'Selesaikan satu permainan apa saja.', glyph: '1', tint: 'var(--color-hl-yellow)', test: (_p, s) => !!s },
  { id: 'sprint20', name: 'Jari kilat', desc: '20 jawaban benar dalam satu Sprint 60 detik.', glyph: '20', tint: 'var(--color-hl-blue)', test: (_p, s) => s?.mode === 'sprint' && f(s, 'duration') === 60 && s.correct >= 20 },
  { id: 'sprint40', name: 'Kalkulator berjalan', desc: '40 jawaban benar dalam satu Sprint 60 detik.', glyph: '40', tint: 'var(--color-hl-pink)', test: (_p, s) => s?.mode === 'sprint' && f(s, 'duration') === 60 && s.correct >= 40 },
  { id: 'combo15', name: 'Beruntun', desc: 'Capai combo 15 tanpa salah.', glyph: '×15', tint: 'var(--color-hl-green)', test: (_p, s) => f(s, 'maxCombo') >= 15 },
  { id: 'survival25', name: 'Tahan banting', desc: 'Jawab 25 soal benar di Survival.', glyph: '25', tint: 'var(--color-hl-orange)', test: (_p, s) => s?.mode === 'survival' && s.correct >= 25 },
  { id: 'flash', name: 'Mata elang', desc: 'Semua ronde benar di Flash Anzan.', glyph: '◉', tint: 'var(--color-hl-blue)', test: (_p, s) => s?.mode === 'flash' && f(s, 'perfect') === 1 },
  { id: 'estimasi', name: 'Mata tajam', desc: '5 tebakan Estimasi meleset kurang dari 2%.', glyph: '≈', tint: 'var(--color-hl-green)', test: (_p, s) => s?.mode === 'estimasi' && f(s, 'sharp') >= 5 },
  { id: 'arena', name: 'Tepat sasaran', desc: 'Capai angka target persis di Arena 0–9.', glyph: '0–9', tint: 'var(--color-hl-pink)', test: (_p, s) => s?.mode === 'arena' && f(s, 'exact') >= 1 },
  { id: 'grid', name: 'Penyusun ulung', desc: 'Selesaikan satu Grid Persamaan.', glyph: '#', tint: 'var(--color-hl-yellow)', test: (_p, s) => s?.mode === 'grid' && f(s, 'solved') === 1 },
  { id: 'kraepelin', name: 'Siap psikotes', desc: 'Selesaikan Kraepelin minimal 20 kolom.', glyph: 'Σ', tint: 'var(--color-hl-orange)', test: (_p, s) => s?.mode === 'kraepelin' && f(s, 'columns') >= 20 },
  { id: 'daily3', name: 'Rajin latihan', desc: 'Main 3 hari berturut-turut.', glyph: '3h', tint: 'var(--color-hl-green)', test: (p) => p.streak >= 3 },
  { id: 'daily7', name: 'Seminggu penuh', desc: 'Main 7 hari berturut-turut.', glyph: '7h', tint: 'var(--color-hl-pink)', test: (p) => p.streak >= 7 },
  { id: 'battle', name: 'Juara arena', desc: 'Menangkan satu battle online.', glyph: 'VS', tint: 'var(--color-hl-orange)', test: (p) => p.battle.won >= 1 },
  { id: 'level5', name: 'Naik kelas', desc: 'Capai level 5.', glyph: 'L5', tint: 'var(--color-hl-blue)', test: (p) => levelOf(p.xp).level >= 5 },
];

export interface SessionResult {
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  newRecord: boolean;
  prevBest: number | null;
  stickers: StickerDef[];
}

function awardStickers(p: Profile, s: SessionInput | null) {
  const earned: StickerDef[] = [];
  for (const st of STICKERS) {
    if (!p.stickers[st.id] && st.test(p, s)) {
      p.stickers[st.id] = todayKey();
      earned.push(st);
    }
  }
  return earned;
}

export function recordSession(s: SessionInput): SessionResult {
  const before = levelOf(profile.xp).level;
  const prev = profile.modes[s.mode]?.best ?? null;
  let newRecord = false;
  let stickers: StickerDef[] = [];
  const xp = Math.max(0, Math.round(s.xp));

  updateProfile((p) => {
    const day = todayKey();
    const m = (p.modes[s.mode] ??= { plays: 0, best: null, correct: 0, answered: 0, timeMs: 0 });
    m.plays++;
    m.correct += s.correct;
    m.answered += s.answered;
    m.timeMs += s.timeMs;
    const better = m.best === null || (s.lowerIsBetter ? s.score < m.best : s.score > m.best);
    if (better && (s.score > 0 || s.lowerIsBetter)) {
      newRecord = m.best !== null;
      m.best = s.score;
    }

    p.xp += xp;
    p.history[day] = (p.history[day] ?? 0) + xp;

    if (p.lastPlayDay !== day) {
      p.streak = p.lastPlayDay && dayDiff(p.lastPlayDay, day) === 1 ? p.streak + 1 : 1;
      p.lastPlayDay = day;
      p.bestStreak = Math.max(p.bestStreak, p.streak);
    }

    for (const fact of s.facts ?? []) {
      const w = (p.weak[fact.key] ??= { miss: 0, slow: 0, seen: 0 });
      w.seen++;
      if (!fact.ok) w.miss++;
      else if (fact.ms > 4000) w.slow++;
      else {
        w.miss = Math.max(0, w.miss - 0.34);
        w.slow = Math.max(0, w.slow - 0.34);
      }
    }

    stickers = awardStickers(p, s);
  });

  return { xpGained: xp, levelBefore: before, levelAfter: levelOf(profile.xp).level, newRecord, prevBest: prev, stickers };
}

export function recordBattle(won: boolean, xp: number) {
  let stickers: StickerDef[] = [];
  updateProfile((p) => {
    p.battle.played++;
    if (won) p.battle.won++;
    p.xp += xp;
    const day = todayKey();
    p.history[day] = (p.history[day] ?? 0) + xp;
    stickers = awardStickers(p, null);
  });
  return stickers;
}

export function recordDaily(day: string, timeMs: number, wrong: number) {
  updateProfile((p) => {
    const prev = p.daily[day];
    if (!prev || timeMs + wrong * 5000 < prev.timeMs + prev.wrong * 5000) p.daily[day] = { timeMs, wrong };
  });
}
