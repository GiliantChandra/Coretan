// Ilustrasi kecil untuk setiap mode. Garis memakai warna tinta tema (currentColor),
// isian memakai warna stabilo, jadi gambarnya ikut berubah saat tema diganti.
import type { ReactNode } from 'react';

const T = ({ x, y, size = 20, cls = 'fill-current', hand = false, anchor = 'middle', children }: { x: number; y: number; size?: number; cls?: string; hand?: boolean; anchor?: 'start' | 'middle' | 'end'; children: ReactNode }) => (
  <text x={x} y={y} fontSize={size} textAnchor={anchor} stroke="none" className={`${hand ? 'hand' : 'numeral'} ${cls}`}>
    {children}
  </text>
);

const HEART = 'M13 21 C 5 15, 1.5 11, 2.5 6.5 C 3.5 2.5, 9 1.5, 13 6 C 17 1.5, 22.5 2.5, 23.5 6.5 C 24.5 11, 21 15, 13 21 Z';

const ART: Record<string, (day: number) => ReactNode> = {
  sprint: () => (
    <>
      <path d="M18 54 H44 M10 68 H40 M20 82 H44" opacity="0.45" />
      <rect x="88" y="14" width="20" height="10" rx="3" className="fill-card" />
      <path d="M98 24 V31" />
      <circle cx="98" cy="68" r="37" className="fill-card" />
      <path d="M98 68 L98 37 A31 31 0 0 1 124.8 83.5 Z" className="fill-hl-yellow" stroke="none" />
      <path d="M98 35 V41 M131 68 H125 M98 101 V95 M65 68 H71" />
      <path d="M98 68 L124 83" />
      <circle cx="98" cy="68" r="4" className="fill-current" stroke="none" />
      <path d="M156 24 L138 60 H153 L142 96 L174 52 H158 L170 24 Z" className="fill-hl-orange" />
    </>
  ),
  survival: () => (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${34 + i * 46} 14) scale(1.55)`}>
          <path d={HEART} className={i < 2 ? 'fill-hl-pink' : 'fill-card'} strokeWidth={2} />
          {i === 2 && <path d="M13 7 L11 12 L15 14 L12.5 19" strokeWidth={1.6} />}
        </g>
      ))}
      <rect x="34" y="78" width="132" height="14" rx="7" className="fill-card" />
      <rect x="34" y="78" width="56" height="14" rx="7" className="fill-hl-yellow" />
      <T x={100} y={112} size={13} hand cls="fill-current">makin cepat!</T>
    </>
  ),
  flash: () => (
    <>
      <rect x="44" y="24" width="60" height="80" rx="10" transform="rotate(-16 74 64)" className="fill-card-2" />
      <rect x="62" y="20" width="60" height="80" rx="10" transform="rotate(-6 92 60)" className="fill-card" />
      <rect x="84" y="16" width="62" height="86" rx="10" className="fill-hl-yellow" />
      <T x={115} y={74} size={40} cls="fill-on-hl">+7</T>
      <path d="M156 20 L168 10 M160 40 L176 38 M152 6 L154 0" className="stroke-hl-yellow" strokeWidth={4} />
      <path d="M156 20 L168 10 M160 40 L176 38" opacity="0.35" strokeWidth={1.5} />
    </>
  ),
  estimasi: () => (
    <>
      <rect x="54" y="10" width="92" height="38" rx="12" className="fill-card" />
      <path d="M108 48 L116 60 L120 48" className="fill-card" />
      <T x={100} y={37} size={22}>≈ 310</T>
      <path d="M18 86 H182" />
      {[18, 50, 82, 114, 146, 182].map((x) => (
        <path key={x} d={`M${x} 80 V92`} />
      ))}
      <circle cx="118" cy="86" r="8" className="fill-hl-blue" />
      <T x={18} y={112} size={13} hand>0</T>
      <T x={182} y={112} size={13} hand>500</T>
    </>
  ),
  banding: () => (
    <>
      <path d="M100 30 V104 M84 110 H116 L100 102 Z" />
      <path d="M40 46 L160 28" />
      <circle cx="100" cy="37" r="5" className="fill-current" stroke="none" />
      <path d="M40 46 V56 M160 28 V38" strokeWidth={2.5} />
      <rect x="25" y="56" width="30" height="20" rx="5" className="fill-hl-blue" strokeWidth={2.5} />
      <T x={40} y={72} size={15} cls="fill-on-hl">¾</T>
      <rect x="140" y="38" width="40" height="20" rx="5" className="fill-card" strokeWidth={2.5} />
      <T x={160} y={53} size={13}>70%</T>
      <path d="M16 78 Q40 92 64 78" />
      <path d="M136 60 Q160 74 184 60" />
    </>
  ),
  operator: () => (
    <>
      <T x={30} y={58} size={32}>6</T>
      <rect x="48" y="30" width="36" height="36" rx="8" className="fill-hl-yellow" />
      <T x={66} y={59} size={28} cls="fill-on-hl">×</T>
      <T x={104} y={58} size={32}>4</T>
      <T x={128} y={58} size={32}>=</T>
      <T x={166} y={58} size={32}>24</T>
      {['+', '−', '×', '÷'].map((o, i) => (
        <g key={o} opacity={o === '×' ? 0.35 : 1}>
          <rect x={46 + i * 30} y="80" width="24" height="24" rx="6" className="fill-card" strokeWidth={2.5} />
          <T x={58 + i * 30} y={98} size={17}>{o}</T>
        </g>
      ))}
    </>
  ),
  target: () => (
    <>
      <circle cx="100" cy="62" r="46" className="fill-card" />
      <circle cx="100" cy="62" r="31" className="fill-card-2" />
      <circle cx="100" cy="62" r="17" className="fill-hl-pink" />
      <T x={100} y={69} size={18} cls="fill-on-hl">24</T>
      {[
        [14, 12, '3'],
        [160, 12, '8'],
        [14, 84, '4'],
        [160, 84, '6'],
      ].map(([x, y, d]) => (
        <g key={d as string}>
          <rect x={x as number} y={y as number} width="26" height="26" rx="6" className="fill-card" strokeWidth={2.5} />
          <T x={(x as number) + 13} y={(y as number) + 19} size={16}>{d}</T>
        </g>
      ))}
    </>
  ),
  arena: () => (
    <>
      <rect x="66" y="6" width="68" height="36" rx="10" className="fill-hl-pink" />
      <T x={100} y={33} size={24} cls="fill-on-hl">100</T>
      {Array.from({ length: 10 }, (_, d) => {
        const x = 23 + (d % 5) * 32;
        const y = d < 5 ? 52 : 84;
        const on = d === 1 || d === 2;
        const used = d === 7 || d === 4;
        return (
          <g key={d} opacity={used ? 0.4 : 1}>
            <rect x={x} y={y} width="26" height="26" rx="6" className={on ? 'fill-hl-yellow' : 'fill-card'} strokeWidth={2.5} />
            <T x={x + 13} y={y + 19} size={16} cls={on ? 'fill-on-hl' : 'fill-current'}>{d}</T>
          </g>
        );
      })}
    </>
  ),
  grid: () => (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const x = 40 + (i % 3) * 34;
        const y = 8 + Math.floor(i / 3) * 36;
        const digits: Record<number, string> = { 0: '2', 4: '5', 8: '9', 5: '1' };
        const sel = i === 4;
        return (
          <g key={i}>
            <rect x={x} y={y} width="28" height="30" rx="6" className={sel ? 'fill-hl-yellow' : digits[i] ? 'fill-card-2' : 'fill-card'} strokeWidth={2.5} />
            {digits[i] && (
              <T x={x + 14} y={y + 22} size={17} cls={sel ? 'fill-on-hl' : 'fill-current'}>
                {digits[i]}
              </T>
            )}
          </g>
        );
      })}
      {[0, 1, 2].map((r) => (
        <T key={r} x={146} y={30 + r * 36} size={16} anchor="start">
          = {['12', '30', '18'][r]}
        </T>
      ))}
    </>
  ),
  kraepelin: () => (
    <>
      {['7', '3', '8', '5', '2', '6'].map((d, i) => (
        <T key={i} x={64} y={22 + i * 18} size={17}>
          {d}
        </T>
      ))}
      {['0', '1', '3', '7', '8'].map((d, i) => (
        <T key={i} x={90} y={31 + i * 18} size={16} hand cls="fill-redpen">
          {d}
        </T>
      ))}
      <g transform="rotate(-38 140 70)">
        <rect x="112" y="62" width="70" height="16" rx="3" className="fill-hl-green" />
        <rect x="176" y="62" width="10" height="16" rx="2" className="fill-hl-pink" />
        <path d="M112 62 L94 70 L112 78 Z" className="fill-card" strokeWidth={2.5} />
        <path d="M99 67.5 L94 70 L99 72.5 Z" className="fill-current" stroke="none" />
      </g>
    </>
  ),
  kuantitatif: () => (
    <>
      {['1', '3', '9', '27'].map((d, i) => (
        <T key={d} x={24 + i * 40} y={86} size={24}>
          {d}
        </T>
      ))}
      <rect x="160" y="62" width="34" height="34" rx="8" className="fill-hl-green" />
      <T x={177} y={87} size={22} cls="fill-on-hl">?</T>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <path d={`M${28 + i * 40} 58 Q${46 + i * 40} 34 ${64 + i * 40} 58`} strokeWidth={2.5} />
          <path d={`M${58 + i * 40} 52 L${64 + i * 40} 58 L${56 + i * 40} 59`} strokeWidth={2.5} />
          <T x={46 + i * 40} y={32} size={13} hand cls="fill-redpen">
            ×3
          </T>
        </g>
      ))}
    </>
  ),
  duel: () => (
    <>
      <rect x="44" y="8" width="112" height="104" rx="14" className="fill-card" />
      <path d="M48 12 H152 V58 H48 Z" className="fill-hl-blue" stroke="none" opacity="0.55" />
      <path d="M48 62 H152 V108 H48 Z" className="fill-hl-orange" stroke="none" opacity="0.55" />
      <rect x="44" y="8" width="112" height="104" rx="14" />
      <path d="M50 60 H150" strokeDasharray="5 6" strokeWidth={2} />
      <g transform="rotate(180 100 35)">
        <T x={100} y={43} size={22}>5 + 3</T>
      </g>
      <T x={100} y={93} size={22}>5 + 3</T>
    </>
  ),
  battle: () => (
    <>
      <path d="M86 22 Q100 10 114 22 M80 14 Q100 -4 120 14" strokeWidth={2.5} opacity="0.6" />
      <circle cx="46" cy="70" r="28" className="fill-hl-blue" />
      <circle cx="154" cy="70" r="28" className="fill-hl-orange" />
      {[46, 154].map((cx) => (
        <g key={cx} className="text-on-hl" stroke="currentColor">
          <circle cx={cx - 9} cy={66} r="2.5" className="fill-current" stroke="none" />
          <circle cx={cx + 9} cy={66} r="2.5" className="fill-current" stroke="none" />
          <path d={`M${cx - 9} 78 Q${cx} 86 ${cx + 9} 78`} strokeWidth={2.5} />
        </g>
      ))}
      <path d="M104 40 L88 72 H101 L94 100 L116 64 H103 L110 40 Z" className="fill-hl-yellow" />
    </>
  ),
  pr: (day) => (
    <>
      <rect x="48" y="18" width="104" height="92" rx="12" className="fill-card" />
      <path d="M48 44 V30 Q48 18 60 18 H140 Q152 18 152 30 V44 Z" className="fill-hl-yellow" />
      <rect x="70" y="8" width="8" height="20" rx="4" className="fill-card" strokeWidth={2.5} />
      <rect x="122" y="8" width="8" height="20" rx="4" className="fill-card" strokeWidth={2.5} />
      <T x={100} y={92} size={40}>
        {day}
      </T>
      <path d="M150 74 L162 88 L184 56" className="stroke-redpen" strokeWidth={5} />
    </>
  ),
};

export function ModeArt({ id, className = '' }: { id: string; className?: string }) {
  const draw = ART[id];
  if (!draw) return null;
  return (
    <svg viewBox="0 0 200 120" className={className} role="img" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        {draw(new Date().getDate())}
      </g>
    </svg>
  );
}
