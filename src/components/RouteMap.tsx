import { useEffect, useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { geoAzimuthalEqualArea, geoCentroid, geoInterpolate, geoPath } from 'd3-geo';
import type { Place } from '../data/types';
import { haversineKm, loadWorld, type World } from '../lib/geo';
import { fmtKm } from '../lib/format';

/** A clean route map for a trip: numbered stops joined by a dashed line, leg distances on the way. */
export function RouteMap({
  route,
  width = 1000,
  height = 560,
  detailed = true,
  framed = true,
  className,
}: {
  route: Place[];
  width?: number;
  height?: number;
  detailed?: boolean;
  framed?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const navigate = useNavigate();
  const [world, setWorld] = useState<World | null>(null);
  useEffect(() => {
    loadWorld().then(setWorld).catch(() => undefined);
  }, []);

  const model = useMemo(() => {
    if (!route.length) return null;
    const pts = { type: 'MultiPoint' as const, coordinates: route.map((p) => [p.lng, p.lat]) };
    const c = geoCentroid(pts);
    const pad = detailed ? 90 : 50;
    const projection = geoAzimuthalEqualArea()
      .rotate([-c[0], -c[1]])
      .clipAngle(90)
      .fitExtent(
        [
          [pad, pad],
          [width - pad, height - pad],
        ],
        pts,
      );
    // keep at least ~500 km across so a single-city trip isn't a blank sheet
    const a = projection.invert!([0, height / 2])!;
    const b = projection.invert!([width, height / 2])!;
    const km = haversineKm({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] });
    // A single stop fits to a zero-size box (NaN scale), so set the scale directly in that case.
    if (!Number.isFinite(projection.scale()) || !Number.isFinite(km) || km < 500)
      projection.scale(width / (500 / 6371)).translate([width / 2, height / 2]);
    projection.clipExtent([
      [0, 0],
      [width, height],
    ]);
    const path = geoPath(projection);
    const stops = route.map((p) => ({ p, xy: projection([p.lng, p.lat]) as [number, number] }));
    const legs = route.slice(1).map((b, i) => {
      const a = route[i];
      const mid = geoInterpolate([a.lng, a.lat], [b.lng, b.lat])(0.5);
      return {
        d: path({ type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] }) ?? '',
        km: haversineKm(a, b),
        mid: projection(mid) as [number, number],
      };
    });
    return { path, stops, legs };
  }, [route, width, height, detailed]);

  if (!model) return null;
  const { path, stops, legs } = model;
  const countries = new Set(route.map((p) => p.iso3));
  const s = width / 1000; // type scale

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className ?? 'block h-auto w-full'} role="img" aria-label={`Route: ${route.map((p) => p.city).join(' to ')}`}>
      <defs>
        <clipPath id={`rc-${uid}`}>
          <rect width={width} height={height} />
        </clipPath>
        <path id={`land-${uid}`} d={world ? (path(world.land) ?? '') : ''} />
      </defs>
      <g clipPath={`url(#rc-${uid})`}>
        <rect width={width} height={height} fill="#dce7f0" />
        {world && (
          <>
            <use href={`#land-${uid}`} fill="none" stroke="#b9cddd" strokeOpacity={0.6} strokeWidth={14} strokeLinejoin="round" />
            <use href={`#land-${uid}`} fill="#f3f1ec" />
            {world.countries
              .filter((f) => countries.has(f.properties.k))
              .map((f) => (
                <path key={f.properties.k} d={path(f) ?? ''} fill="#ccfbf1" />
              ))}
            <path d={path(world.borders) ?? ''} fill="none" stroke="#b3ad9f" strokeDasharray="3 3" />
            <use href={`#land-${uid}`} fill="none" stroke="#8f99a5" strokeWidth={1} />
          </>
        )}
        {legs.map((l, i) => (
          <g key={i}>
            <path d={l.d} fill="none" stroke="#141a24" strokeWidth={detailed ? 2.6 : 3.4} strokeDasharray="10 7" strokeLinecap="round" />
            {detailed && l.mid && (
              <text x={l.mid[0]} y={l.mid[1] - 12} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={600} fontSize={15 * s} fill="#475467" stroke="#fff" strokeWidth={4} paintOrder="stroke">
                {fmtKm(l.km)}
              </text>
            )}
          </g>
        ))}
        {stops.map(({ p, xy }, i) =>
          xy ? (
            <g key={p.id} transform={`translate(${xy[0]},${xy[1]})`} className={detailed ? 'cursor-pointer' : undefined} onClick={detailed ? () => navigate(`/city/${p.id}`) : undefined}>
              <circle r={detailed ? 15 : 18} fill="#141a24" stroke="#fff" strokeWidth={3} />
              <text y={5.5} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={700} fontSize={detailed ? 15 : 18} fill="#fff">
                {i + 1}
              </text>
              {detailed && (
                <text x={24} y={6} fontFamily="Inter, sans-serif" fontWeight={600} fontSize={20 * s} fill="#141a24" stroke="#fff" strokeWidth={5} paintOrder="stroke">
                  {p.city}
                </text>
              )}
            </g>
          ) : null,
        )}
      </g>
      {framed && <rect x={0.5} y={0.5} width={width - 1} height={height - 1} rx={12} fill="none" stroke="#e7e5df" />}
    </svg>
  );
}
