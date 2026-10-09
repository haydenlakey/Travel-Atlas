import { CATEGORY_LABELS, type Person } from '../data/types';
import { biggestDisagreement, type RatingRow } from '../lib/derived';

/** Five dots filled to the score (halves allowed). */
export function Pips({ value, color = 'var(--color-ink)', size = 10, label }: { value?: number; color?: string; size?: number; label?: string }) {
  const v = value ?? 0;
  return (
    <span className="inline-flex items-center gap-[3px] align-middle" role="img" aria-label={label ?? (value == null ? 'not rated' : `${round(v)} out of 5`)}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <span
            key={i}
            aria-hidden
            className="inline-block rounded-full"
            style={{
              width: size,
              height: size,
              background: fill >= 1 ? color : fill > 0 ? `linear-gradient(90deg, ${color} ${fill * 100}%, #e4e7ec ${fill * 100}%)` : '#e4e7ec',
              opacity: value == null ? 0.5 : 1,
            }}
          />
        );
      })}
    </span>
  );
}

const round = (v: number) => Math.round(v * 10) / 10;

export function RatingsLedger({ rows, people }: { rows: RatingRow[]; people: [Person, Person] }) {
  const worst = biggestDisagreement(rows);
  if (!rows.some((r) => r.a != null || r.b != null)) return <p className="text-sm text-muted">No ratings yet. The jury is still out (to lunch).</p>;
  const allAgree = rows.every((r) => r.gap === 0);
  return (
    <div>
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Ratings by {people[0].name} and {people[1].name}, out of 5
        </caption>
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="py-2 font-medium" scope="col">
              Category
            </th>
            <th className="py-2 text-center font-semibold" scope="col" style={{ color: people[0].ink }}>
              {people[0].name}
            </th>
            <th className="py-2 text-center font-semibold" scope="col" style={{ color: people[1].ink }}>
              {people[1].name}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const disputed = worst?.category === r.category;
            return (
              <tr key={r.category} className={`border-b border-line/70 ${disputed ? 'bg-rose-50' : ''} ${r.category === 'overall' ? 'font-semibold' : ''}`}>
                <th scope="row" className="py-2 pl-1 pr-2 font-normal">
                  {CATEGORY_LABELS[r.category]}
                  {disputed && (
                    <span className="ml-2 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-800">disputed</span>
                  )}
                </th>
                <td className="py-2 text-center">
                  <Pips value={r.a} color="var(--ink-a)" label={`${people[0].name}: ${r.a ?? 'not rated'}`} />
                </td>
                <td className="py-2 text-center">
                  <Pips value={r.b} color="var(--ink-b)" label={`${people[1].name}: ${r.b ?? 'not rated'}`} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {worst ? (
        <p className="mt-3 text-sm text-muted">
          Biggest disagreement: <strong className="text-ink">{CATEGORY_LABELS[worst.category].toLowerCase()}</strong> ({worst.a} vs {worst.b}). Negotiations
          ongoing.
        </p>
      ) : allAgree ? (
        <p className="mt-3 text-sm text-muted">In perfect agreement. Suspicious.</p>
      ) : null}
    </div>
  );
}
