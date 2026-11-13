import { Link } from 'react-router-dom';
import { useData } from '../store';
import { achievements, passportStamps } from '../lib/stats';
import { useTitle } from '../lib/hooks';
import { fmtDate } from '../lib/format';
import { Sheet, SectionTitle, EmptyNote } from '../components/Sheet';
export function PassportPage() {
  useTitle('Our passport');
  const data = useData(),
    stamps = passportStamps(data),
    badges = achievements(data);
  return (
    <Sheet head="Our passport">
      <h1 className="display text-5xl">Our passport</h1>
      <p className="mt-2 text-muted">Every stamp is a place we made part of our story.</p>
      <SectionTitle>Country stamps · {stamps.length}</SectionTitle>
      {stamps.length ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {stamps.map((s, i) => (
            <li key={s.iso3}>
              <Link
                to={'/country/' + s.iso3}
                className="passport-stamp flex min-h-44 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-teal-700 p-4 text-center text-teal-900"
                style={{ transform: `rotate(${((i % 3) - 1) * 2}deg)` }}
              >
                <span className="text-xs uppercase tracking-[.2em]">{s.continent}</span>
                <strong className="display my-2 text-3xl">{s.iso3}</strong>
                <span className="text-sm font-semibold">{s.name}</span>
                <span className="mt-2 text-xs">{s.date ? fmtDate(s.date) : 'Visit date not recorded'}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote>No stamps yet. Mark a place as visited to start your passport.</EmptyNote>
      )}
      <SectionTitle>Achievements</SectionTitle>
      <ul className="grid gap-3 sm:grid-cols-2">
        {badges.map((b) => (
          <li key={b.id} className={'card p-4 ' + (b.unlocked ? '' : 'opacity-65')}>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{b.unlocked ? 'Unlocked' : 'Still to come'}</span>
            <h3 className="mt-1 font-semibold">{b.title}</h3>
            <p className="mt-1 text-sm text-muted">{b.description}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">
        Stamps and achievements follow your current recorded visits and update when you correct or remove them.
      </p>
    </Sheet>
  );
}
