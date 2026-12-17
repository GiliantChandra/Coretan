// Parser + evaluator ekspresi kecil untuk mode Arena 0–9, Capai Target, dll.
// Mendukung + − × ÷ ^, kurung, dan minus di depan angka.

export type OpSym = '+' | '−' | '×' | '÷' | '^';

export type Tok =
  | { t: 'num'; v: string; tiles: number[] }
  | { t: 'op'; v: OpSym }
  | { t: '(' }
  | { t: ')' };

export type EvalResult = { ok: true; value: number } | { ok: false; error: string };

class ParseError extends Error {}

export function evaluate(tokens: Tok[]): EvalResult {
  if (tokens.length === 0) return { ok: false, error: 'Belum ada apa-apa' };
  let i = 0;
  const peek = () => tokens[i];

  const expr = (): number => {
    let v = term();
    while (peek()?.t === 'op' && ((peek() as { v: OpSym }).v === '+' || (peek() as { v: OpSym }).v === '−')) {
      const op = (tokens[i++] as { v: OpSym }).v;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };

  const term = (): number => {
    let v = power();
    while (peek()?.t === 'op' && ((peek() as { v: OpSym }).v === '×' || (peek() as { v: OpSym }).v === '÷')) {
      const op = (tokens[i++] as { v: OpSym }).v;
      const r = power();
      if (op === '÷') {
        if (r === 0) throw new ParseError('Tidak bisa dibagi nol');
        v = v / r;
      } else v = v * r;
    }
    return v;
  };

  const power = (): number => {
    const base = unary();
    if (peek()?.t === 'op' && (peek() as { v: OpSym }).v === '^') {
      i++;
      const exp = power();
      if (Math.abs(exp) > 12) throw new ParseError('Pangkat terlalu besar');
      const v = Math.pow(base, exp);
      if (!Number.isFinite(v) || Number.isNaN(v)) throw new ParseError('Hasil tidak valid');
      return v;
    }
    return base;
  };

  const unary = (): number => {
    const tk = peek();
    if (tk?.t === 'op' && tk.v === '−') {
      i++;
      return -unary();
    }
    return primary();
  };

  const primary = (): number => {
    const tk = peek();
    if (!tk) throw new ParseError('Ekspresi belum lengkap');
    if (tk.t === 'num') {
      i++;
      return Number(tk.v);
    }
    if (tk.t === '(') {
      i++;
      const v = expr();
      if (peek()?.t !== ')') throw new ParseError('Kurung belum ditutup');
      i++;
      return v;
    }
    throw new ParseError('Ekspresi belum lengkap');
  };

  try {
    const v = expr();
    if (i < tokens.length) {
      const tk = tokens[i];
      throw new ParseError(tk.t === ')' ? 'Kurung tutup berlebih' : 'Butuh operasi di antara angka');
    }
    if (!Number.isFinite(v)) return { ok: false, error: 'Hasil tidak valid' };
    return { ok: true, value: v };
  } catch (e) {
    return { ok: false, error: e instanceof ParseError ? e.message : 'Ekspresi tidak valid' };
  }
}

export function tokensToString(tokens: Tok[]) {
  return tokens
    .map((t) => (t.t === 'num' ? t.v : t.t === 'op' ? ` ${t.v} ` : t.t))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

// Evaluasi deret datar "a op b op c" dengan urutan operasi biasa.
// exact=true: gagal (null) bila ada pembagian yang tidak habis.
export function evalFlat(nums: number[], ops: ('+' | '−' | '×' | '÷')[], exact = false): number | null {
  const terms: number[] = [];
  const signs: number[] = [1];
  let cur = nums[0];
  for (let k = 0; k < ops.length; k++) {
    const op = ops[k];
    const n = nums[k + 1];
    if (op === '×') cur *= n;
    else if (op === '÷') {
      if (n === 0) return null;
      if (exact && cur % n !== 0) return null;
      cur /= n;
    } else {
      terms.push(cur);
      signs.push(op === '+' ? 1 : -1);
      cur = n;
    }
  }
  terms.push(cur);
  return terms.reduce((s, t, idx) => s + signs[idx] * t, 0);
}

export const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
