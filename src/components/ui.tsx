import type { ReactNode } from 'react';
import { useProfile, levelOf } from '../lib/store.ts';

// ---------- Coretan pena (SVG yang "digambar") ----------

export function PenCircle({ children, color = 'var(--color-redpen)', delay = 0, className = '' }: { children: ReactNode; color?: string; delay?: number; className?: string }) {
  return (
    <span className={`relative inline-block px-[0.35em] py-[0.15em] ${className}`}>
      {children}
      <svg className="pointer-events-none absolute -inset-[18%] h-[136%] w-[136%] overflow-visible" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden>
        <path
          d="M108 10 C 52 6, 10 26, 12 60 C 14 98, 70 112, 120 108 C 170 104, 194 80, 188 52 C 182 22, 140 8, 84 14"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
          className="pen-draw"
          style={{ ['--draw-ms' as string]: '650ms', ['--draw-delay' as string]: `${delay}ms` }}
        />
      </svg>
    </span>
  );
}

export function PenCheck({ size = 44, color = 'var(--color-redpen)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="overflow-visible">
      <path d="M8 26 L19 37 L41 9" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="pen-draw" style={{ ['--draw-ms' as string]: '220ms' }} />
    </svg>
  );
}

export function PenCross({ size = 40, color = 'var(--color-redpen)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="overflow-visible">
      <path d="M10 10 L38 38" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" pathLength={1} className="pen-draw" style={{ ['--draw-ms' as string]: '140ms' }} />
      <path d="M38 10 L10 38" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" pathLength={1} className="pen-draw" style={{ ['--draw-ms' as string]: '140ms', ['--draw-delay' as string]: '120ms' }} />
    </svg>
  );
}

export function Scribble({ color = 'var(--color-redpen)', className = '' }: { color?: string; className?: string }) {
  return (
    <svg className={`block h-3 w-full ${className}`} viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden>
      <path d="M2 8 C 40 2, 70 11, 110 6 S 170 3, 198 7" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} className="pen-draw" />
    </svg>
  );
}

export function Heart({ full }: { full: boolean }) {
  return (
    <svg width="26" height="24" viewBox="0 0 26 24" aria-hidden>
      <path
        d="M13 21 C 5 15, 1.5 11, 2.5 6.5 C 3.5 2.5, 9 1.5, 13 6 C 17 1.5, 22.5 2.5, 23.5 6.5 C 24.5 11, 21 15, 13 21 Z"
        fill={full ? 'var(--color-hl-pink)' : 'none'}
        stroke="var(--color-ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ---------- Penggaris sebagai pengukur waktu ----------

export function Ruler({ fraction, label, danger = false }: { fraction: number; label?: string; danger?: boolean }) {
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <div className="w-full" role="timer" aria-label={label}>
      <div className="relative h-7 overflow-hidden rounded-md border-2 border-edge bg-card">
        <div
          className="absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear"
          style={{ width: `${f * 100}%`, background: danger ? 'var(--color-hl-pink)' : 'var(--color-hl-yellow)' }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, var(--color-ink) 0 1.5px, transparent 1.5px 10%), repeating-linear-gradient(90deg, var(--color-ink-2) 0 1px, transparent 1px 2%)',
            backgroundSize: '100% 45%, 100% 25%',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: '0 0, 0 0',
            opacity: 0.55,
          }}
        />
        {label && <span className="numeral absolute right-1.5 top-1/2 -translate-y-1/2 rounded bg-card/90 px-1.5 text-sm">{label}</span>}
      </div>
    </div>
  );
}

// ---------- Kontrol pilihan ----------

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold text-ink-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`min-h-10 rounded-lg border-2 px-3.5 py-1.5 font-semibold transition-colors ${on ? 'border-edge bg-hl-yellow shadow-[2px_2px_0_var(--color-shadow)]' : 'border-ink/25 bg-card hover:border-ink/60'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Toggles<T extends string>({
  label,
  values,
  options,
  onChange,
  min = 1,
}: {
  label: string;
  values: T[];
  options: { value: T; label: string }[];
  onChange: (v: T[]) => void;
  min?: number;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold text-ink-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = values.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on && values.length <= min) return;
                onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value]);
              }}
              className={`numeral h-11 min-w-11 rounded-lg border-2 px-3 text-xl transition-colors ${on ? 'border-edge bg-hl-yellow shadow-[2px_2px_0_var(--color-shadow)]' : 'border-ink/25 bg-card text-ink/50 hover:border-ink/60'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

// ---------- Tata letak halaman mode ----------

export function BackLink({ to = '#/', label = 'Beranda' }: { to?: string; label?: string }) {
  return (
    <a href={to} className="hand inline-flex items-center gap-1.5 text-lg text-ink-2 hover:text-ink">
      <span aria-hidden>‹</span> {label}
    </a>
  );
}

export function ModeIntro({
  title,
  lead,
  rules,
  children,
  onStart,
  startLabel = 'Mulai',
  best,
  aside,
}: {
  title: string;
  lead: string;
  rules?: string[];
  children?: ReactNode;
  onStart: () => void;
  startLabel?: string;
  best?: string | null;
  aside?: ReactNode;
}) {
  return (
    <div className="pt-6">
      <BackLink />
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <h1 className="display text-5xl sm:text-6xl">{title}</h1>
          <p className="mt-4 max-w-[60ch] text-lg text-ink-2">{lead}</p>
          {rules && (
            <ul className="mt-5 max-w-[60ch] space-y-1.5">
              {rules.map((r) => (
                <li key={r} className="flex gap-3">
                  <span className="hand mt-0.5 text-redpen" aria-hidden>
                    ✓
                  </span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          )}
          {children && <div className="mt-8 flex flex-col gap-5">{children}</div>}
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <button className="btn btn-primary btn-lg" onClick={onStart} autoFocus>
              {startLabel}
            </button>
            {best && <span className="hand text-xl text-redpen">{best}</span>}
          </div>
        </div>
        {aside && <aside className="min-w-0">{aside}</aside>}
      </div>
    </div>
  );
}

export function Countdown({ n }: { n: number }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" aria-live="assertive">
      <span key={n} className="display pop text-[clamp(7rem,30vw,14rem)] text-ink">
        {n > 0 ? n : 'Mulai!'}
      </span>
    </div>
  );
}

export function LevelBar({ compact = false }: { compact?: boolean }) {
  const p = useProfile();
  const l = levelOf(p.xp);
  return (
    <div className={compact ? 'w-28' : 'w-full'}>
      <div className="h-2.5 overflow-hidden rounded-full border-2 border-edge bg-card">
        <div className="h-full bg-hl-green" style={{ width: `${Math.round(l.progress * 100)}%` }} />
      </div>
      {!compact && (
        <p className="mt-1 text-sm text-pencil">
          {l.into} / {l.need} XP menuju level {l.level + 1}
        </p>
      )}
    </div>
  );
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="hand inline-flex shrink-0 items-center justify-center rounded-full border-2 border-edge font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.45 }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function StickerBadge({ glyph, tint, earned = true, size = 64 }: { glyph: string; tint: string; earned?: boolean; size?: number }) {
  return (
    <span
      className={`numeral inline-flex shrink-0 items-center justify-center rounded-full border-2 ${earned ? 'on-hl border-edge' : 'border-dashed border-ink/30 text-ink/30'}`}
      style={{
        width: size,
        height: size,
        background: earned ? tint : 'transparent',
        fontSize: glyph.length > 2 ? size * 0.26 : size * 0.36,
        boxShadow: earned ? '0 0 0 4px var(--color-paper), 0 6px 12px -6px var(--color-shadow)' : undefined,
      }}
      aria-hidden
    >
      {glyph}
    </span>
  );
}
