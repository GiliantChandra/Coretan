import { useState, type ReactNode } from 'react';

// Grafik kolom kecil dengan tooltip saat disorot, plus tampilan tabel.
// series: satu atau dua deret dengan satuan yang sama (satu sumbu).

export interface Series {
  name: string;
  color: string;
  values: number[];
  kind: 'bar' | 'line';
}

const W = 640;
const H = 220;
const PAD = { l: 36, r: 12, t: 14, b: 28 };

function niceMax(v: number) {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

// Batang dengan ujung atas membulat 4px dan dasar rata di garis nol
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

export function ColumnChart({
  labels,
  series,
  caption,
  unit,
  tableLabel = 'Lihat sebagai tabel',
}: {
  labels: string[];
  series: Series[];
  caption: ReactNode;
  unit: string;
  tableLabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = labels.length;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const innerW = W - PAD.l - PAD.r;
  const band = innerW / n;
  const x = (i: number) => PAD.l + band * i + band / 2;
  const y = (v: number) => H - PAD.b - (v / max) * (H - PAD.t - PAD.b);
  const ticks = [0, max / 2, max];
  const bars = series.filter((s) => s.kind === 'bar');
  const barW = Math.max(3, Math.min(28, (band - 2) / Math.max(1, bars.length) - 2));
  const labelEvery = n > 16 ? Math.ceil(n / 8) : n > 10 ? 2 : 1;

  return (
    <figure className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <figcaption className="font-semibold">{caption}</figcaption>
        {series.length > 1 && (
          <ul className="flex flex-wrap gap-4 text-sm text-ink-2" aria-label="Keterangan">
            {series.map((s) => (
              <li key={s.name} className="flex items-center gap-1.5">
                {s.kind === 'bar' ? (
                  <span className="inline-block h-3 w-3 rounded-sm" style={{ background: s.color }} />
                ) : (
                  <span className="inline-block h-0.5 w-4" style={{ background: s.color }} />
                )}
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={typeof caption === 'string' ? caption : 'Grafik'} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-pencil)">
                {Math.round(t)}
              </text>
            </g>
          ))}
          {hover !== null && <rect x={PAD.l + band * hover} y={PAD.t} width={band} height={H - PAD.t - PAD.b} fill="var(--color-ink)" opacity="0.05" />}
          {bars.map((s, si) =>
            s.values.map((v, i) => {
              if (v <= 0) return null;
              const bx = x(i) - (bars.length * (barW + 2) - 2) / 2 + si * (barW + 2);
              return <path key={`${s.name}${i}`} d={barPath(bx, y(v), barW, H - PAD.b - y(v))} fill={s.color} />;
            }),
          )}
          {series
            .filter((s) => s.kind === 'line')
            .map((s) => (
              <g key={s.name}>
                <path d={s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {s.values.map((v, i) => (
                  <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5.5 : 4.5} fill={s.color} stroke="var(--color-paper)" strokeWidth="2" />
                ))}
              </g>
            ))}
          <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="var(--color-ink)" strokeOpacity="0.35" strokeWidth="1.5" />
          {labels.map((l, i) =>
            (n - 1 - i) % labelEvery === 0 ? (
              <text key={i} x={x(i)} y={H - 9} textAnchor="middle" fontSize="12" fill="var(--color-pencil)">
                {l}
              </text>
            ) : null,
          )}
          {/* area sorot yang lebih lebar dari batangnya */}
          {labels.map((_, i) => (
            <rect key={`hit${i}`} x={PAD.l + band * i} y={0} width={band} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
          ))}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border-2 border-edge bg-card px-3 py-2 text-sm shadow-[2px_2px_0_var(--color-shadow)]"
            style={{ left: `${(x(hover) / W) * 100}%` }}
          >
            <p className="font-semibold">{labels[hover]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                {s.name}: <b>{s.values[hover]}</b> {unit}
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="link cursor-pointer text-sm">{tableLabel}</summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead>
            <tr className="border-b-2 border-ink/20">
              <th className="py-1 pr-4 font-semibold"></th>
              {series.map((s) => (
                <th key={s.name} className="py-1 pr-4 font-semibold">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((l, i) => (
              <tr key={i} className="border-b border-ink/10">
                <td className="py-1 pr-4">{l}</td>
                {series.map((s) => (
                  <td key={s.name} className="numeral py-1 pr-4">
                    {s.values[i]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
