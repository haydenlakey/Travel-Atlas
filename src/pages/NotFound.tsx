import { Link } from 'react-router-dom';
import { Sheet } from '../components/Sheet';
import { CREATURES } from '../cartography/creatures';
import { useTitle } from '../lib/hooks';

export function NotFound() {
  useTitle('Uncharted');
  return (
    <Sheet>
      <div className="py-10 text-center">
        <svg viewBox="-90 -60 180 80" className="mx-auto w-56" aria-hidden>
          {CREATURES.serpent.map((s, i) => (
            <path key={i} d={s.d} fill={s.solid ? '#667085' : s.fill ? '#f7f6f2' : 'none'} stroke="#667085" strokeWidth={1.2} strokeLinejoin="round" />
          ))}
        </svg>
        <h1 className="display mt-4 text-5xl">Uncharted waters</h1>
        <p className="mt-2 text-muted">This page isn’t on the map. Here be dragons.</p>
        <Link to="/" className="btn btn-primary mt-6">
          Back to the globe
        </Link>
      </div>
    </Sheet>
  );
}
