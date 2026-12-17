import { useEffect, useRef, useState } from 'react';
import { evaluate, near, type OpSym, type Tok } from '../lib/expr.ts';
import { num } from '../lib/format.ts';
import { sfx } from '../lib/sound.ts';
import { useKeys } from '../lib/hooks.ts';

const OPS: OpSym[] = ['+', '−', '×', '÷', '^'];
const KEYMAP: Record<string, OpSym | '(' | ')'> = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', ':': '÷', '^': '^', '(': '(', ')': ')' };

export interface BuilderApi {
  tokens: Tok[];
  value: number | null;
  allUsed: boolean;
}

// Papan menyusun ekspresi dari kartu angka. Dipakai oleh Arena 0–9, Capai Target, dan battle.
export function ExprBuilder({
  tiles,
  concat,
  target,
  onSubmit,
  disabled = false,
  submitLabel = 'Kumpulkan',
  allowPartial = false,
  keyboard = true,
  onChange,
}: {
  tiles: number[];
  concat: boolean;
  target: number;
  onSubmit: (tokens: Tok[], value: number) => void;
  disabled?: boolean;
  submitLabel?: string;
  allowPartial?: boolean;
  keyboard?: boolean;
  onChange?: (api: BuilderApi) => void;
}) {
  const [tokens, setTokensState] = useState<Tok[]>([]);
  // ref supaya ketikan cepat tidak membaca state lama
  const tokRef = useRef<Tok[]>([]);
  const setTokens = (next: Tok[]) => {
    tokRef.current = next;
    setTokensState(next);
  };
  const snap = () => {
    const cur = tokRef.current;
    return {
      cur,
      last: cur[cur.length - 1] as Tok | undefined,
      used: new Set(cur.flatMap((t) => (t.t === 'num' ? t.tiles : []))),
      opens: cur.filter((t) => t.t === '(').length - cur.filter((t) => t.t === ')').length,
    };
  };
  const [msg, setMsg] = useState('');
  const [shake, setShake] = useState(0);

  const used = new Set(tokens.flatMap((t) => (t.t === 'num' ? t.tiles : [])));
  const allUsed = used.size === tiles.length;
  const res = evaluate(tokens);
  const value = res.ok ? res.value : null;

  useEffect(() => {
    onChange?.({ tokens, value, allUsed });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens]);

  const reject = (m: string) => {
    setMsg(m);
    setShake((k) => k + 1);
    sfx.wrong();
  };

  const tapTile = (i: number) => {
    const { cur: tokens, last, used } = snap();
    if (disabled || used.has(i)) return;
    setMsg('');
    const v = tiles[i];
    if (last?.t === 'num') {
      if (concat && v < 10 && last.v !== '0' && last.v.length < 2 && last.tiles.every((ti) => tiles[ti] < 10)) {
        setTokens([...tokens.slice(0, -1), { t: 'num', v: last.v + String(v), tiles: [...last.tiles, i] }]);
        sfx.tap();
        return;
      }
      return reject(concat && last.v === '0' ? 'Angka tidak boleh diawali 0. Pilih operasi dulu.' : concat && last.v.length >= 2 ? 'Kartu hanya bisa digabung jadi dua digit. Pilih operasi dulu.' : 'Pilih operasi dulu di antara dua angka.');
    }
    if (last?.t === ')') return reject('Pilih operasi dulu setelah kurung tutup.');
    setTokens([...tokens, { t: 'num', v: String(v), tiles: [i] }]);
    sfx.tap();
  };

  const tapOp = (op: OpSym | '(' | ')') => {
    const { cur: tokens, last, opens } = snap();
    if (disabled) return;
    setMsg('');
    if (op === '(') {
      if (last && (last.t === 'num' || last.t === ')')) return reject('Pilih operasi sebelum membuka kurung.');
      setTokens([...tokens, { t: '(' }]);
    } else if (op === ')') {
      if (opens <= 0) return reject('Belum ada kurung yang dibuka.');
      if (!last || last.t === 'op' || last.t === '(') return reject('Isi dulu angka di dalam kurung.');
      setTokens([...tokens, { t: ')' }]);
    } else {
      const operandMissing = !last || last.t === 'op' || last.t === '(';
      if (operandMissing) {
        // minus di depan angka masih boleh
        if (op === '−' && !(last?.t === 'op' && last.v === '−')) setTokens([...tokens, { t: 'op', v: '−' }]);
        else return reject('Mulai dengan angka atau kurung buka.');
      } else setTokens([...tokens, { t: 'op', v: op }]);
    }
    sfx.tap();
  };

  const back = () => {
    const { cur: tokens, last } = snap();
    if (disabled || !last) return;
    setMsg('');
    if (last.t === 'num' && last.v.length > 1) {
      setTokens([...tokens.slice(0, -1), { t: 'num', v: last.v.slice(0, -1), tiles: last.tiles.slice(0, -1) }]);
    } else setTokens(tokens.slice(0, -1));
  };

  const clear = () => {
    if (disabled) return;
    setTokens([]);
    setMsg('');
  };


  const submit = () => {
    const { cur, used: usedNow } = snap();
    const r = evaluate(cur);
    const full = usedNow.size === tiles.length;
    if (disabled) return;
    if (!full && !allowPartial) return reject(`Semua kartu harus dipakai (${tiles.length - usedNow.size} lagi).`);
    if (!r.ok) return reject(r.error);
    onSubmit(cur, r.value);
  };

  useKeys((e) => {
    if (!keyboard || disabled) return;
    if (/^[0-9]$/.test(e.key)) {
      const d = Number(e.key);
      const usedNow = snap().used;
      const idx = tiles.findIndex((t, i) => t === d && !usedNow.has(i));
      if (idx >= 0) tapTile(idx);
      else reject(`Kartu ${d} sudah dipakai atau tidak ada.`);
    } else if (KEYMAP[e.key]) tapOp(KEYMAP[e.key]);
    else if (e.key === 'Backspace') back();
    else if (e.key === 'Delete') clear();
    else if (e.key === 'Enter') submit();
    else return;
    e.preventDefault();
  }, keyboard);

  const diff = value !== null ? value - target : null;
  const isExact = value !== null && near(value, target);

  return (
    <div>
      {/* Ekspresi yang sedang disusun */}
      <div key={shake} className={`flex min-h-24 flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-2xl border-2 border-dashed border-ink/30 bg-card/70 px-4 py-3 ${msg ? 'shake' : ''}`}>
        {tokens.length === 0 && <span className="hand text-xl text-pencil">Ketuk kartu angka untuk mulai menyusun</span>}
        {tokens.map((t, i) => (
          <span key={i} className={`numeral text-[clamp(1.6rem,5vw,2.6rem)] leading-none ${t.t === 'op' || t.t === '(' || t.t === ')' ? 'text-ink-2' : ''}`}>
            {t.t === 'num' ? t.v : t.t === 'op' ? (t.v === '^' ? '^' : t.v) : t.t}
          </span>
        ))}
      </div>
      <div className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-x-4 text-center">
        {value !== null ? (
          <span className={`numeral text-2xl ${isExact ? 'hl' : ''}`} style={isExact ? ({ ['--hl' as string]: 'var(--color-hl-green)' }) : undefined}>
            = {Number.isInteger(value) ? num(value) : num(value, 3)}
          </span>
        ) : tokens.length > 0 ? (
          <span className="text-sm text-pencil">{res.ok ? '' : res.error}</span>
        ) : null}
        {diff !== null && !isExact && <span className="hand text-lg text-ink-2">selisih {num(Math.abs(diff), 2)} dari target</span>}
      </div>
      {msg && <p className="hand text-center text-lg text-redpen">{msg}</p>}

      {/* Kartu angka */}
      <div className={`mx-auto mt-4 grid max-w-2xl gap-2 ${tiles.length > 6 ? 'grid-cols-5 sm:grid-cols-10' : 'grid-cols-4'}`}>
        {tiles.map((v, i) => {
          const u = used.has(i);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => tapTile(i)}
              aria-label={`Kartu ${v}${u ? ', sudah dipakai' : ''}`}
              className={`numeral relative flex aspect-square items-center justify-center rounded-xl border-2 text-[clamp(1.4rem,4.5vw,2.2rem)] transition-transform ${
                u ? 'border-ink/20 bg-transparent text-ink/25' : 'border-edge bg-card shadow-[0_3px_0_var(--color-shadow)] active:translate-y-0.5 active:shadow-[0_1px_0_var(--color-shadow)]'
              }`}
            >
              {v}
              {u && (
                <svg className="pointer-events-none absolute inset-2" viewBox="0 0 40 40" aria-hidden>
                  <path d="M6 34 L34 6" stroke="var(--color-redpen)" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
                </svg>
              )}
            </button>
          );
        })}
      </div>

      {/* Operasi */}
      <div className="mx-auto mt-4 grid max-w-2xl grid-cols-7 gap-2">
        {OPS.map((o) => (
          <button key={o} type="button" className="key h-12 text-2xl" disabled={disabled} onClick={() => tapOp(o)} aria-label={o === '^' ? 'pangkat' : o}>
            {o}
          </button>
        ))}
        <button type="button" className="key h-12 text-2xl" disabled={disabled} onClick={() => tapOp('(')}>
          (
        </button>
        <button type="button" className="key h-12 text-2xl" disabled={disabled} onClick={() => tapOp(')')}>
          )
        </button>
      </div>
      <div className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button type="button" className="btn btn-sm" onClick={back} disabled={disabled || !tokens.length}>
            ⌫ Hapus
          </button>
          <button type="button" className="btn btn-sm" onClick={clear} disabled={disabled || !tokens.length}>
            Ulang
          </button>
        </div>
        <button type="button" className="btn btn-primary" onClick={submit} disabled={disabled}>
          {submitLabel}
          {!allUsed && !allowPartial && <span className="text-sm font-medium text-ink-2">({tiles.length - used.size} kartu lagi)</span>}
        </button>
      </div>
    </div>
  );
}
