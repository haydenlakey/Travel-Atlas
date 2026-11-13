import { useData } from '../store';
import { useUi } from '../ui';
import { fmtDate } from '../lib/format';
export function Timeline() {
  const data = useData(),
    until = useUi((s) => s.until),
    setUntil = useUi((s) => s.setUntil);
  const dates = [...new Set(data.visits.map((v) => v.startDate))].sort();
  if (!dates.length) return null;
  const index = until ? Math.max(0, dates.findIndex((d) => d === until) + 1) : dates.length + 1;
  return (
    <div className="glass w-[min(18rem,calc(100vw-6rem))] rounded-2xl p-3 text-xs text-slate-200">
      <label htmlFor="travel-timeline" className="mb-2 flex items-center justify-between gap-2">
        <span>Travel timeline</span>
        <strong>{until === '0001-01-01' ? 'Before first visit' : until ? fmtDate(until) : 'All travels'}</strong>
      </label>
      <input
        id="travel-timeline"
        aria-label="Travel timeline"
        type="range"
        min={0}
        max={dates.length + 1}
        step={1}
        value={index}
        onChange={(e) => {
          const i = Number(e.target.value);
          setUntil(i === dates.length + 1 ? null : i === 0 ? '0001-01-01' : dates[i - 1]);
        }}
        className="w-full accent-teal-300"
      />
      {until && (
        <button className="mt-1 text-teal-300 underline" onClick={() => setUntil(null)}>
          Show all travels
        </button>
      )}
    </div>
  );
}
