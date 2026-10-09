import { useState } from 'react';
import { VibeIcon } from './VibeIcon';

export interface RadarSeries {
  key: string;
  label: string;
  colour: string;
  values: (number | null)[]; // 0–10, one per axis
  dashed?: boolean; // context series (the editorial baseline)
}

/**
 * Radar of vibe scores. Grid and axes are recessive; series are 2px lines with light fills.
 * Each spoke has a hover/focus target that reads out every series' value, and the page always
 * shows the same numbers in a table, so colour is never the only channel.
 */
export function Radar({ axes, series, size = 340 }: { axes: { id: string; label: string }[]; series: RadarSeries[]; size?: number }) {
  const [hot, setHot] = useState<number | null>(null);
  const n = axes.length;
  const pad = 58;
  const R = size / 2 - pad;
  const cx = size / 2;
  const cy = size / 2;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number) => [cx + Math.cos(angle(i)) * (R * v) / 10, cy + Math.sin(angle(i)) * (R * v) / 10] as const;

  if (n < 3) return <p className="text-sm text-muted">Add at least three dimensions to draw the chart.</p>;

  return (
    <div className="relative">
      <svg viewBox={`-44 0 ${size + 88} ${size}`} className="block h-auto w-full max-w-[28rem]" role="img" aria-label={`Vibe radar: ${series.map((s) => s.label).join(', ')}`}>
        {/* grid */}
        {[2, 4, 6, 8, 10].map((v) => (
          <polygon key={v} points={axes.map((_, i) => pt(i, v).join(',')).join(' ')} fill="none" stroke="#e4e7ec" strokeWidth={v === 10 ? 1.2 : 1} />
        ))}
        {axes.map((_, i) => {
          const [x, y] = pt(i, 10);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#e4e7ec" />;
        })}
        <text x={cx + 3} y={cy - (R * 5) / 10 + 3} fontSize={9} fill="#98a2b3">
          5
        </text>
        <text x={cx + 3} y={cy - R + 3} fontSize={9} fill="#98a2b3">
          10
        </text>

        {/* series */}
        {series.map((s) => {
          // A shape only when every axis is scored; with gaps, just the dots (no fake zeros).
          const complete = s.values.every((v) => v != null);
          const pts = s.values.map((v, i) => pt(i, v ?? 0).join(',')).join(' ');
          return (
            <g key={s.key}>
              {complete && <polygon
                points={pts}
                fill={s.dashed ? 'none' : s.colour}
                fillOpacity={0.1}
                stroke={s.colour}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                strokeLinejoin="round"
              />}
              {s.values.map((v, i) =>
                v == null ? null : <circle key={i} cx={pt(i, v)[0]} cy={pt(i, v)[1]} r={hot === i ? 5 : complete ? 3 : 4} fill={s.dashed ? '#fff' : s.colour} stroke={s.colour} strokeWidth={1.5} />,
              )}
            </g>
          );
        })}

        {/* axis labels + hover targets */}
        {axes.map((a, i) => {
          const [x, y] = pt(i, 12.4);
          const [hx, hy] = pt(i, 10);
          return (
            <g key={a.id}>
              <line
                x1={cx}
                y1={cy}
                x2={hx}
                y2={hy}
                stroke="transparent"
                strokeWidth={26}
                tabIndex={0}
                role="button"
                aria-label={`${a.label}: ${series.map((s) => `${s.label} ${s.values[i] ?? 'not rated'}`).join(', ')}`}
                onMouseEnter={() => setHot(i)}
                onMouseLeave={() => setHot(null)}
                onFocus={() => setHot(i)}
                onBlur={() => setHot(null)}
                className="cursor-help outline-none"
              />
              <foreignObject x={x - 46} y={y - 18} width={92} height={36} className="pointer-events-none">
                <div className={`flex flex-col items-center text-[10.5px] leading-tight ${hot === i ? 'font-semibold text-ink' : 'text-muted'}`}>
                  <VibeIcon id={a.id} size={13} />
                  <span className="text-center">{a.label}</span>
                </div>
              </foreignObject>
            </g>
          );
        })}
      </svg>

      {hot != null && (
        <div className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg">
          <div className="mb-1 font-semibold">{axes[hot].label}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-3" style={{ background: s.colour }} />
              <span className="flex-1">{s.label}</span>
              <span className="tabular font-semibold">{s.values[hot] == null ? '—' : s.values[hot]!.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}

      {series.some((s) => s.values.some((v) => v == null)) && (
        <p className="mt-1 text-[11px] text-faint">Dots without a shape: only some dimensions rated so far.</p>
      )}
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" y1="3" x2="18" y2="3" stroke={s.colour} strokeWidth="2" strokeDasharray={s.dashed ? '4 3' : undefined} />
            </svg>
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
