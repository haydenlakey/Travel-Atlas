import { useEffect, useState } from 'react';
import { geoGraticule, geoOrthographic, geoPath } from 'd3-geo';
import { loadWorld, type World } from '../lib/geo';

/** A small orthographic inset showing where on Earth this page is. */
export function Locator({ lat, lng, iso3, size = 132, wish = false }: { lat: number; lng: number; iso3: string; size?: number; wish?: boolean }) {
  const [world, setWorld] = useState<World | null>(null);
  useEffect(() => {
    loadWorld().then(setWorld).catch(() => undefined);
  }, []);
  const r = size / 2 - 3;
  const projection = geoOrthographic()
    .rotate([-lng, -Math.max(-60, Math.min(60, lat)) * 0.8])
    .scale(r)
    .translate([size / 2, size / 2])
    .clipAngle(90);
  const path = geoPath(projection);
  const pt = projection([lng, lat]);
  const country = world?.byKey.get(iso3);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Locator globe" className="shrink-0">
      <path d={path({ type: 'Sphere' }) ?? ''} fill="#16243b" />
      <path d={path(geoGraticule().step([30, 30])()) ?? ''} fill="none" stroke="#94a3b8" strokeOpacity={0.2} strokeWidth={0.5} />
      {world && <path d={path(world.land) ?? ''} fill="#34435b" />}
      {country && <path d={path(country) ?? ''} fill={wish ? '#fbbf24' : '#2dd4bf'} />}
      {pt && (
        <g transform={`translate(${pt[0]},${pt[1]})`}>
          <circle r={7} fill="none" stroke="#fff" strokeWidth={1.6} />
          <circle r={2.2} fill="#fff" />
        </g>
      )}
    </svg>
  );
}
