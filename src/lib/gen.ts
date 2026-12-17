// Pembuat soal untuk semua mode. Semua fungsi menerima Rng supaya
// soal bisa diulang persis dari seed yang sama.
import { type Rng, int, pick, shuffle, weighted, rngFrom } from './rng.ts';
import { evalFlat } from './expr.ts';
import { tipFor } from './tips.ts';
import { num } from './format.ts';

export type Op = '+' | '−' | '×' | '÷';
export const OPS: Op[] = ['+', '−', '×', '÷'];

export interface Choice {
  value: string;
  label: string;
  hotkey?: string;
  hint?: string;
}

export interface QItem {
  id: string;
  prompt: string;
  display?: 'big' | 'text' | 'compare';
  left?: string;
  right?: string;
  context?: string;
  kind: 'number' | 'choice';
  answer: number | string;
  choices?: Choice[];
  tolerance?: number;
  explain?: string;
  tip?: string | null;
  key?: string;
  allowNegative?: boolean;
}

let uid = 0;
const nextId = () => `q${++uid}`;

// ---------------- Aritmetika dasar ----------------

type Range = [number, number, number, number];

const ADD: Range[] = [
  [1, 9, 1, 9],
  [2, 19, 1, 9],
  [10, 49, 2, 19],
  [10, 99, 10, 99],
  [25, 99, 25, 99],
  [100, 499, 10, 99],
  [100, 999, 100, 999],
  [1000, 4999, 100, 999],
  [1000, 9999, 1000, 9999],
  [10000, 99999, 1000, 9999],
];

const MUL: Range[] = [
  [1, 5, 2, 10],
  [2, 9, 2, 9],
  [2, 12, 2, 12],
  [11, 19, 2, 9],
  [12, 25, 3, 9],
  [20, 99, 3, 9],
  [11, 30, 11, 20],
  [20, 99, 11, 30],
  [100, 999, 3, 9],
  [25, 99, 25, 99],
];

const lv = (level: number) => Math.max(1, Math.min(10, Math.floor(level))) - 1;

export function makeArith(a: number, op: Op, b: number, level = 3): QItem {
  const answer = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  const key = level <= 3 ? `${a}${op}${b}` : undefined;
  return {
    id: nextId(),
    prompt: `${num(a)} ${op} ${num(b)}`,
    kind: 'number',
    answer,
    key,
    tip: tipFor(a, op, b),
  };
}

export function arith(op: Op, level: number, r: Rng): QItem {
  const L = lv(level);
  if (op === '+' || op === '−') {
    const [a1, a2, b1, b2] = ADD[L];
    let a = int(r, a1, a2);
    let b = int(r, b1, b2);
    if (r() < 0.5) [a, b] = [b, a];
    if (op === '+') return makeArith(a, '+', b, level);
    return makeArith(a + b, '−', r() < 0.5 ? a : b, level);
  }
  const [a1, a2, b1, b2] = MUL[L];
  let a = int(r, a1, a2);
  let b = int(r, b1, b2);
  if (op === '×') {
    if (r() < 0.5) [a, b] = [b, a];
    return makeArith(a, '×', b, level);
  }
  if (b < 2) b = 2;
  return makeArith(a * b, '÷', b, level);
}

export function fromKey(key: string): QItem | null {
  const m = key.match(/^(\d+)([+−×÷])(\d+)$/);
  if (!m) return null;
  return makeArith(Number(m[1]), m[2] as Op, Number(m[3]), 1);
}

export type Diff = 'mudah' | 'sedang' | 'sulit' | 'master';
export const DIFFS: { value: Diff; label: string }[] = [
  { value: 'mudah', label: 'Mudah' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'sulit', label: 'Sulit' },
  { value: 'master', label: 'Master' },
];

export const PRESET: Record<Diff, Record<Op, number>> = {
  mudah: { '+': 2, '−': 2, '×': 2, '÷': 2 },
  sedang: { '+': 4, '−': 4, '×': 3, '÷': 3 },
  sulit: { '+': 6, '−': 6, '×': 5, '÷': 5 },
  master: { '+': 8, '−': 7, '×': 7, '÷': 6 },
};

export function mixed(ops: Op[], diff: Diff, r: Rng): QItem {
  const op = pick(r, ops);
  return arith(op, PRESET[diff][op], r);
}

// Pilihan ganda dari soal angka (untuk Duel 1 layar).
export function withChoices(q: QItem, r: Rng, count = 4): QItem {
  const ans = q.answer as number;
  const set = new Set<number>([ans]);
  const offsets = [1, -1, 2, -2, 10, -10, 5, -5, 3, -3, 11, -9];
  let guard = 0;
  while (set.size < count && guard++ < 100) {
    const o = pick(r, offsets) * (Math.abs(ans) > 200 && r() < 0.5 ? 10 : 1);
    const c = ans + o;
    if (c >= 0) set.add(c);
  }
  const values = shuffle(r, [...set]);
  return {
    ...q,
    kind: 'choice',
    answer: String(ans),
    choices: values.map((v) => ({ value: String(v), label: num(v) })),
  };
}

// ---------------- Estimasi ----------------

export function estimation(r: Rng): QItem {
  const t = pick(r, ['mul', 'sum', 'pct', 'div', 'sq'] as const);
  let prompt = '';
  let answer = 0;
  if (t === 'mul') {
    const a = int(r, 120, 989);
    const b = int(r, 12, 97);
    prompt = `${num(a)} × ${num(b)}`;
    answer = a * b;
  } else if (t === 'sum') {
    const xs = [int(r, 1200, 9800), int(r, 300, 4900), int(r, 1100, 8900)];
    prompt = xs.map((x) => num(x)).join(' + ');
    answer = xs.reduce((s, x) => s + x, 0);
  } else if (t === 'pct') {
    const p = pick(r, [7, 12, 13, 17, 19, 23, 27, 33, 38, 41, 47, 53, 62, 68, 73, 87]);
    const n = int(r, 12, 98) * 10 * pick(r, [1, 10]);
    prompt = `${p}% dari ${num(n)}`;
    answer = (p * n) / 100;
  } else if (t === 'div') {
    const b = int(r, 13, 89);
    const a = int(r, 2000, 99000);
    prompt = `${num(a)} ÷ ${num(b)}`;
    answer = a / b;
  } else {
    const a = int(r, 31, 99);
    prompt = `${a}²`;
    answer = a * a;
  }
  return {
    id: nextId(),
    prompt,
    kind: 'number',
    answer,
    tolerance: 0.1,
    explain: `Jawaban tepat: ${num(answer, 2)}`,
  };
}

// ---------------- Mana lebih besar ----------------

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export const sup = (n: number) => String(n).split('').map((c) => SUP[c]).join('');

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const COMPARE_CHOICES: Choice[] = [
  { value: 'L', label: 'Kiri lebih besar', hotkey: 'ArrowLeft', hint: '←' },
  { value: 'S', label: 'Sama', hotkey: 'ArrowDown', hint: '↓' },
  { value: 'R', label: 'Kanan lebih besar', hotkey: 'ArrowRight', hint: '→' },
];

export function compare(r: Rng): QItem {
  const t = pick(r, ['frac', 'frac', 'pct', 'pow', 'prod', 'dec', 'sqrt'] as const);
  let left = '';
  let right = '';
  let lv1 = 0;
  let rv = 0;
  let explain = '';
  if (t === 'frac') {
    let a = 0, b = 0, c = 0, d = 0;
    for (let g = 0; g < 50; g++) {
      b = int(r, 3, 15);
      d = int(r, 3, 15);
      a = int(r, 1, b - 1);
      c = int(r, 1, d - 1);
      if (gcd(a, b) === 1 && gcd(c, d) === 1 && b !== d && Math.abs(a / b - c / d) < 0.12 && a * d !== b * c) break;
    }
    left = `${a}/${b}`;
    right = `${c}/${d}`;
    lv1 = a / b;
    rv = c / d;
    explain = `Kali silang: ${a} × ${d} = ${a * d} dan ${c} × ${b} = ${c * b}.`;
  } else if (t === 'pct') {
    const x = pick(r, [12, 15, 18, 24, 25, 30, 36, 40, 45, 60, 75]);
    const y = pick(r, [8, 20, 32, 48, 50, 64, 80, 90, 120]);
    if (r() < 0.55) {
      left = `${x}% dari ${y}`;
      right = `${y}% dari ${x}`;
      lv1 = rv = (x * y) / 100;
      explain = `x% dari y selalu sama dengan y% dari x. Keduanya ${num(lv1, 2)}.`;
    } else {
      const y2 = y + pick(r, [-4, 4, 6, -6]);
      left = `${x}% dari ${y}`;
      right = `${y2}% dari ${x}`;
      lv1 = (x * y) / 100;
      rv = (x * y2) / 100;
      explain = `Tukar persennya: ${y2}% dari ${x} = ${x}% dari ${y2}. Bandingkan ${y} dengan ${y2}.`;
    }
  } else if (t === 'pow') {
    const pairs: [number, number, number, number][] = [
      [2, 10, 10, 3], [2, 5, 5, 2], [3, 4, 4, 3], [2, 6, 6, 2], [2, 8, 4, 4], [3, 5, 5, 3], [2, 9, 3, 6], [5, 3, 11, 2], [2, 7, 11, 2],
    ];
    const [a, b, c, d] = pick(r, pairs);
    const flip = r() < 0.5;
    left = flip ? `${c}${sup(d)}` : `${a}${sup(b)}`;
    right = flip ? `${a}${sup(b)}` : `${c}${sup(d)}`;
    lv1 = flip ? c ** d : a ** b;
    rv = flip ? a ** b : c ** d;
    explain = `${a}${sup(b)} = ${num(a ** b)} dan ${c}${sup(d)} = ${num(c ** d)}.`;
  } else if (t === 'prod') {
    const n = int(r, 12, 60);
    const k = int(r, 1, 6);
    const flip = r() < 0.5;
    const l = `${n - k} × ${n + k}`;
    const rr = `${n} × ${n}`;
    left = flip ? rr : l;
    right = flip ? l : rr;
    lv1 = flip ? n * n : (n - k) * (n + k);
    rv = flip ? (n - k) * (n + k) : n * n;
    explain = `(n − k)(n + k) = n² − k², jadi selalu lebih kecil dari n × n.`;
  } else if (t === 'dec') {
    const b = pick(r, [3, 6, 7, 9, 11, 12]);
    const a = int(r, 1, b - 1);
    const v = a / b;
    const dec = Math.round(v * 100 + pick(r, [-2, -1, 1, 2])) / 100;
    left = num(dec, 2);
    right = `${a}/${b}`;
    lv1 = dec;
    rv = v;
    explain = `${a}/${b} ≈ ${num(v, 3)}.`;
  } else {
    const n = int(r, 3, 12);
    const sq = n * n + pick(r, [-2, -1, 1, 2, 3]);
    const flip = r() < 0.5;
    left = flip ? `${n}` : `√${sq}`;
    right = flip ? `√${sq}` : `${n}`;
    lv1 = flip ? n : Math.sqrt(sq);
    rv = flip ? Math.sqrt(sq) : n;
    explain = `${n} = √${n * n}. Bandingkan ${sq} dengan ${n * n}.`;
  }
  const answer = Math.abs(lv1 - rv) < 1e-9 ? 'S' : lv1 > rv ? 'L' : 'R';
  return {
    id: nextId(),
    prompt: `${left}  vs  ${right}`,
    display: 'compare',
    left,
    right,
    kind: 'choice',
    answer,
    choices: COMPARE_CHOICES,
    explain,
  };
}

// ---------------- Lengkapi operator ----------------

export interface OpPuzzle {
  nums: number[];
  result: number;
  solution: Op[];
}

export function opPuzzle(r: Rng, level: number): OpPuzzle {
  const count = level < 3 ? 3 : level < 6 ? 4 : 5;
  const max = level < 3 ? 9 : level < 6 ? 12 : 20;
  for (let g = 0; g < 500; g++) {
    const nums = Array.from({ length: count }, () => int(r, 1, max));
    const ops = Array.from({ length: count - 1 }, () => weighted<Op>(r, [['+', 3], ['−', 2], ['×', 3], ['÷', 1.5]]));
    const res = evalFlat(nums, ops, true);
    if (res === null || res < 0 || res > 400) continue;
    if (ops.every((o) => o === ops[0]) && r() < 0.7) continue;
    return { nums, result: res, solution: ops };
  }
  return { nums: [2, 3, 4], result: 14, solution: ['+', '×'] };
}

// ---------------- Pohon ekspresi acak (Capai Target & Arena 0–9) ----------------

interface Node {
  v: number;
  s: string;
  prec: number; // 3 = angka/kurung, 2 = × ÷, 1 = + −
}

function combine(a: Node, b: Node, op: Op): Node | null {
  const P = op === '+' || op === '−' ? 1 : 2;
  let v: number;
  if (op === '+') v = a.v + b.v;
  else if (op === '−') {
    if (a.v < b.v) return null;
    v = a.v - b.v;
  } else if (op === '×') v = a.v * b.v;
  else {
    if (b.v === 0 || b.v === 1 || a.v % b.v !== 0) return null;
    v = a.v / b.v;
  }
  const ls = a.prec < P ? `(${a.s})` : a.s;
  const rightNeedsParen = b.prec < P || (b.prec === P && (op === '−' || op === '÷'));
  const rs = rightNeedsParen ? `(${b.s})` : b.s;
  return { v, s: `${ls} ${op} ${rs}`, prec: P };
}

function randomTree(r: Rng, values: number[], weights: [Op, number][]): Node | null {
  let items: Node[] = values.map((v) => ({ v, s: String(v), prec: 3 }));
  let guard = 0;
  while (items.length > 1 && guard++ < 200) {
    const i = int(r, 0, items.length - 1);
    let j = int(r, 0, items.length - 2);
    if (j >= i) j++;
    const op = weighted(r, weights);
    const c = combine(items[i], items[j], op);
    if (!c) continue;
    items = items.filter((_, k) => k !== i && k !== j);
    items.push(c);
  }
  return items.length === 1 ? items[0] : null;
}

export interface TargetPuzzle {
  nums: number[];
  target: number;
  solution: string;
}

export function target4(r: Rng, diff: 'mudah' | 'sedang' | 'sulit'): TargetPuzzle {
  const [lo, hi] = diff === 'mudah' ? [10, 40] : diff === 'sedang' ? [20, 100] : [80, 400];
  for (let g = 0; g < 2000; g++) {
    let nums: number[];
    if (diff === 'mudah') nums = Array.from({ length: 4 }, () => int(r, 1, 9));
    else if (diff === 'sedang') nums = Array.from({ length: 4 }, () => int(r, 1, 12));
    else nums = [...Array.from({ length: 3 }, () => int(r, 1, 10)), pick(r, [25, 50, 75, 100])];
    const t = randomTree(r, nums, [['+', 3], ['−', 2], ['×', 3], ['÷', 1.5]]);
    if (!t || t.v < lo || t.v > hi || nums.includes(t.v)) continue;
    if (!t.s.includes('×') && !t.s.includes('÷') && r() < 0.8) continue;
    return { nums: shuffle(r, nums), target: t.v, solution: t.s };
  }
  return { nums: [3, 4, 6, 8], target: 24, solution: '(8 − 6) × 3 × 4' };
}

export interface ArenaPuzzle {
  target: number;
  solution: string;
  concat: boolean;
}

export function arena09(r: Rng, diff: 'mudah' | 'sedang' | 'sulit'): ArenaPuzzle {
  const [lo, hi] = diff === 'mudah' ? [40, 200] : diff === 'sedang' ? [200, 999] : [1000, 5000];
  const concat = diff !== 'sulit';
  for (let g = 0; g < 4000; g++) {
    const digits = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const values: number[] = [];
    for (let k = 0; k < digits.length; k++) {
      if (concat && k < digits.length - 1 && digits[k] !== 0 && r() < 0.18) {
        values.push(digits[k] * 10 + digits[k + 1]);
        k++;
      } else values.push(digits[k]);
    }
    const weights: [Op, number][] =
      diff === 'mudah'
        ? [['+', 6], ['−', 2], ['×', 2.2], ['÷', 0.6]]
        : diff === 'sedang'
          ? [['+', 4], ['−', 2], ['×', 3.2], ['÷', 0.8]]
          : [['+', 3], ['−', 1.5], ['×', 4.2], ['÷', 0.8]];
    const t = randomTree(r, values, weights);
    if (!t || t.v < lo || t.v > hi) continue;
    return { target: t.v, solution: t.s, concat };
  }
  return { target: 100, solution: '1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 × 9 + 0 − 8', concat };
}

// ---------------- Grid Persamaan 3×3 ----------------

export interface GridPuzzle {
  cells: number[];
  rowOps: Op[][];
  colOps: Op[][];
  rowRes: number[];
  colRes: number[];
  givens: number[];
}

export function gridPuzzle(r: Rng, diff: 'mudah' | 'sedang' | 'sulit'): GridPuzzle {
  const opW: [Op, number][] = [['+', 4], ['−', 3], ['×', 3], ['÷', 1]];
  for (let g = 0; g < 5000; g++) {
    const cells = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const rowOps = [0, 1, 2].map(() => [weighted(r, opW), weighted(r, opW)]);
    const colOps = [0, 1, 2].map(() => [weighted(r, opW), weighted(r, opW)]);
    const rowRes = [0, 1, 2].map((i) => evalFlat([cells[i * 3], cells[i * 3 + 1], cells[i * 3 + 2]], rowOps[i], true));
    const colRes = [0, 1, 2].map((j) => evalFlat([cells[j], cells[j + 3], cells[j + 6]], colOps[j], true));
    const all = [...rowRes, ...colRes];
    if (all.some((v) => v === null || v < 0 || v > 99)) continue;
    const opsFlat = [...rowOps.flat(), ...colOps.flat()];
    if (opsFlat.filter((o) => o === '×' || o === '÷').length < 2) continue;
    const giveCount = diff === 'mudah' ? 4 : diff === 'sedang' ? 3 : 1;
    const givens = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, giveCount);
    return { cells, rowOps, colOps, rowRes: rowRes as number[], colRes: colRes as number[], givens };
  }
  throw new Error('Gagal membuat grid');
}

// ---------------- Flash Anzan ----------------

export function flashSum(r: Rng, count: number, digits: number) {
  const lo = digits === 1 ? 1 : 10 ** (digits - 1);
  const hi = 10 ** digits - 1;
  const nums: number[] = [];
  for (let i = 0; i < count; i++) {
    let n = int(r, lo, hi);
    if (nums.length && n === nums[nums.length - 1]) n = n === hi ? lo : n + 1;
    nums.push(n);
  }
  return { steps: nums.map((n) => (num(n))), answer: nums.reduce((s, n) => s + n, 0) };
}

export function flashChain(r: Rng, count: number, digits: number) {
  const cap = digits === 1 ? 60 : digits === 2 ? 300 : 2000;
  const addMax = digits === 1 ? 9 : digits === 2 ? 40 : 300;
  let v = int(r, 2, digits === 1 ? 9 : digits === 2 ? 30 : 200);
  const steps = [num(v)];
  for (let i = 1; i < count; i++) {
    for (let g = 0; g < 50; g++) {
      const op = weighted<Op>(r, [['+', 3], ['−', 3], ['×', 1.5], ['÷', 1.2]]);
      let n = 0;
      let nv = v;
      if (op === '+') { n = int(r, 2, addMax); nv = v + n; }
      else if (op === '−') { n = int(r, 2, addMax); nv = v - n; }
      else if (op === '×') { n = int(r, 2, digits === 1 ? 4 : 6); nv = v * n; }
      else {
        const divs = [2, 3, 4, 5, 6, 7, 8, 9].filter((d) => v % d === 0 && v / d >= 2);
        if (!divs.length) continue;
        n = pick(r, divs);
        nv = v / n;
      }
      if (nv < 0 || nv > cap) continue;
      steps.push(`${op} ${num(n)}`);
      v = nv;
      break;
    }
  }
  return { steps, answer: v };
}

// ---------------- Kuantitatif (gaya tes masuk kuliah) ----------------

const PQ_CHOICES: Choice[] = [
  { value: 'gt', label: 'P > Q', hotkey: '1', hint: '1' },
  { value: 'lt', label: 'P < Q', hotkey: '2', hint: '2' },
  { value: 'eq', label: 'P = Q', hotkey: '3', hint: '3' },
  { value: 'na', label: 'Tidak dapat ditentukan', hotkey: '4', hint: '4' },
];

function seriesQ(r: Rng): QItem {
  const t = pick(r, ['arit', 'geo', 'second', 'alt', 'fib', 'sq'] as const);
  let seq: number[] = [];
  let next = 0;
  let explain = '';
  if (t === 'arit') {
    const a = int(r, 2, 40), d = pick(r, [3, 4, 6, 7, 9, 11, 13, -3, -4, -7]);
    seq = Array.from({ length: 6 }, (_, i) => a + d * i + (d < 0 ? 60 : 0));
    next = seq[5] + d;
    explain = `Selisih tetap ${d > 0 ? '+' : ''}${d}.`;
  } else if (t === 'geo') {
    const a = int(r, 1, 5), k = pick(r, [2, 3]);
    seq = Array.from({ length: 5 }, (_, i) => a * k ** i);
    next = seq[4] * k;
    explain = `Setiap suku dikali ${k}.`;
  } else if (t === 'second') {
    const a = int(r, 1, 20), d = int(r, 1, 6), c = int(r, 1, 4);
    seq = [a];
    let diff = d;
    for (let i = 1; i < 6; i++) { seq.push(seq[i - 1] + diff); diff += c; }
    next = seq[5] + diff;
    explain = `Selisihnya bertambah ${c} setiap langkah: ${d}, ${d + c}, ${d + 2 * c}, …`;
  } else if (t === 'alt') {
    const a = int(r, 1, 10), d1 = int(r, 2, 5), b = int(r, 10, 30), d2 = int(r, 3, 8);
    seq = [];
    for (let i = 0; i < 7; i++) seq.push(i % 2 === 0 ? a + d1 * (i / 2) : b + d2 * ((i - 1) / 2));
    next = b + d2 * 3;
    explain = `Dua deret berselang-seling: ${a}, ${a + d1}, … (+${d1}) dan ${b}, ${b + d2}, … (+${d2}).`;
  } else if (t === 'fib') {
    const a = int(r, 1, 6), b = int(r, 2, 8);
    seq = [a, b];
    for (let i = 2; i < 6; i++) seq.push(seq[i - 1] + seq[i - 2]);
    next = seq[4] + seq[5];
    explain = 'Setiap suku = jumlah dua suku sebelumnya.';
  } else {
    const k = pick(r, [-1, 1, 2, -2, 3]), s = int(r, 1, 4);
    seq = Array.from({ length: 5 }, (_, i) => (s + i) ** 2 + k);
    next = (s + 5) ** 2 + k;
    explain = `Bilangan kuadrat ${k > 0 ? 'ditambah' : 'dikurangi'} ${Math.abs(k)}: ${s}² ${k > 0 ? '+' : '−'} ${Math.abs(k)}, …`;
  }
  return { id: nextId(), prompt: `${seq.join(', ')}, …`, context: 'Bilangan berikutnya dari deret ini?', display: 'text', kind: 'number', answer: next, explain, allowNegative: true };
}

function pqQ(r: Rng): QItem {
  const t = pick(r, ['swap', 'square', 'pow', 'undet', 'avg', 'dec'] as const);
  let context = '';
  let p = '';
  let q = '';
  let answer = 'eq';
  let explain = '';
  if (t === 'swap') {
    const x = pick(r, [16, 24, 35, 45, 64]), y = pick(r, [25, 40, 75, 80]);
    p = `${x}% dari ${y}`; q = `${y}% dari ${x}`; answer = 'eq';
    explain = 'x% dari y = (x × y) / 100 = y% dari x.';
  } else if (t === 'square') {
    const a = int(r, 2, 9), b = int(r, 2, 9);
    context = `a = ${a}, b = ${b}`;
    p = '(a + b)²'; q = 'a² + b²'; answer = 'gt';
    explain = `(a + b)² = a² + 2ab + b². Selisihnya 2ab = ${2 * a * b} > 0.`;
  } else if (t === 'pow') {
    context = 'x > 1';
    p = 'x²'; q = 'x³'; answer = 'lt';
    explain = 'Untuk x > 1, setiap kali dikali x hasilnya makin besar, jadi x³ > x².';
  } else if (t === 'undet') {
    context = 'x bilangan real';
    p = 'x²'; q = '2x'; answer = 'na';
    explain = 'Jika x = 1: P = 1 < Q = 2. Jika x = 3: P = 9 > Q = 6. Hubungannya berubah-ubah.';
  } else if (t === 'avg') {
    const n = int(r, 3, 6), avg = int(r, 11, 30), qv = n * avg + pick(r, [-3, -2, 2, 3, 0]);
    context = `Rata-rata ${n} bilangan adalah ${avg}.`;
    p = `Jumlah ${n} bilangan itu`; q = `${qv}`;
    const pv = n * avg;
    answer = pv > qv ? 'gt' : pv < qv ? 'lt' : 'eq';
    explain = `Jumlah = rata-rata × banyak = ${avg} × ${n} = ${pv}.`;
  } else {
    const a = pick(r, [0.25, 0.5, 0.2]), b = pick(r, [0.4, 0.6, 0.8]);
    const prod = Math.round(a * b * 1000) / 1000;
    const den = Math.round(1 / prod);
    const exact = Math.abs(1 / den - prod) < 1e-9;
    p = `${num(a, 2)} × ${num(b, 2)}`; q = `1/${den}`;
    answer = exact ? 'eq' : prod > 1 / den ? 'gt' : 'lt';
    explain = `${num(a, 2)} × ${num(b, 2)} = ${num(prod, 3)}, sedangkan 1/${den} ≈ ${num(1 / den, 3)}.`;
  }
  return {
    id: nextId(),
    prompt: `P: ${p}\nQ: ${q}`,
    context: context ? `${context} Bandingkan P dan Q.` : 'Bandingkan P dan Q.',
    display: 'text',
    kind: 'choice',
    answer,
    choices: PQ_CHOICES,
    explain,
  };
}

function storyQ(r: Rng): QItem {
  const t = pick(r, ['disc', 'ratio', 'speed', 'work', 'change', 'avgnew'] as const);
  let prompt = '';
  let answer = 0;
  let explain = '';
  if (t === 'disc') {
    const price = int(r, 8, 50) * 10000, d1 = pick(r, [10, 20, 25, 30, 40, 50]), d2 = pick(r, [10, 20]);
    answer = Math.round(price * (1 - d1 / 100) * (1 - d2 / 100));
    prompt = `Harga tas Rp${num(price)}. Diskon ${d1}%, lalu diskon lagi ${d2}% dari harga setelah diskon. Berapa rupiah harga akhirnya?`;
    explain = `${num(price)} × ${100 - d1}% = ${num(price * (1 - d1 / 100))}, lalu × ${100 - d2}% = ${num(answer)}. Bukan diskon ${d1 + d2}%.`;
  } else if (t === 'ratio') {
    const a = int(r, 2, 5), b = int(r, a + 1, 9), k = int(r, 3, 12);
    prompt = `Perbandingan kelereng Andi dan Budi ${a} : ${b}. Jumlah kelereng mereka ${(a + b) * k}. Berapa kelereng Budi?`;
    answer = b * k;
    explain = `Satu bagian = ${(a + b) * k} ÷ ${a + b} = ${k}. Budi = ${b} × ${k} = ${answer}.`;
  } else if (t === 'speed') {
    const tt = pick(r, [1.5, 2, 2.5, 3, 4]), v = pick(r, [40, 50, 60, 70, 80, 90]);
    const dist = v * tt;
    prompt = `Motor menempuh ${num(dist)} km dalam ${num(tt, 1)} jam. Berapa km/jam kecepatan rata-ratanya?`;
    answer = v;
    explain = `Kecepatan = jarak ÷ waktu = ${num(dist)} ÷ ${num(tt, 1)} = ${v}.`;
  } else if (t === 'work') {
    const combos: [number, number, number][] = [[4, 6, 3], [6, 4, 8], [3, 8, 4], [5, 6, 3], [8, 3, 6], [6, 10, 5], [9, 4, 6]];
    const [w, d, w2] = pick(r, combos);
    prompt = `${w} pekerja menyelesaikan pagar dalam ${d} hari. Berapa hari jika dikerjakan ${w2} pekerja dengan kecepatan sama?`;
    answer = (w * d) / w2;
    explain = `Total kerja = ${w} × ${d} = ${w * d} hari-orang. Dibagi ${w2} pekerja = ${answer} hari.`;
  } else if (t === 'change') {
    const from = pick(r, [40, 50, 80, 120, 200, 250]) * 1000, p = pick(r, [10, 20, 25, 40, 50, 75]);
    const to = from * (1 + p / 100);
    prompt = `Harga naik dari Rp${num(from)} menjadi Rp${num(to)}. Naik berapa persen?`;
    answer = p;
    explain = `Kenaikan ${num(to - from)} ÷ ${num(from)} × 100% = ${p}%.`;
  } else {
    const n = int(r, 4, 9), avg = int(r, 60, 80), up = int(r, 1, 3);
    prompt = `Rata-rata nilai ${n} siswa adalah ${avg}. Satu siswa baru masuk dan rata-ratanya menjadi ${avg + up}. Berapa nilai siswa baru?`;
    answer = (n + 1) * (avg + up) - n * avg;
    explain = `Total baru ${n + 1} × ${avg + up} = ${(n + 1) * (avg + up)}, total lama ${n} × ${avg} = ${n * avg}. Selisihnya ${answer}.`;
  }
  return { id: nextId(), prompt, display: 'text', kind: 'number', answer, explain };
}

export function kuantitatif(r: Rng, index: number): QItem {
  const t = index % 3;
  return t === 0 ? seriesQ(r) : t === 1 ? storyQ(r) : pqQ(r);
}

// ---------------- Kraepelin ----------------

export function kraepelinColumns(seed: number, columns: number, rows: number) {
  const r = rngFrom('kraepelin', seed);
  return Array.from({ length: columns }, () => Array.from({ length: rows }, () => int(r, 0, 9)));
}
