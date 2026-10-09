import { useMemo, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { geoGraticule } from 'd3-geo';
import type { AtlasData } from '../data/types';
import { countryByIso3 } from '../data/countries';
import type { World } from '../lib/geo';
import { dms, roman } from '../lib/format';
import { CREATURES, type CreatureKind } from '../cartography/creatures';
import { hashString } from '../lib/geo';
import { buildPlate, H, MAP, W, type Ticks } from './model';

const C = {
  sea: '#dce7f0',
  seaLine: '#b9cddd',
  land: '#f3f1ec',
  hatch: '#d9d5cb',
  border: '#b3ad9f',
  coast: '#8f99a5',
  ink: '#141a24',
  muted: '#667085',
  visitedFill: '#ccfbf1',
  visitedEdge: '#0d9488',
  wish: '#b45309',
  home: '#7c3aed',
  paper: '#ffffff',
};

interface Props {
  iso3: string;
  world: World;
  data: AtlasData;
  plateNo?: number;
}

/** A country map: azimuthal equal-area, centred on the country, with our places on it. */
export function Plate({ iso3, world, data, plateNo }: Props) {
  const navigate = useNavigate();
  const feature = world.byKey.get(iso3);
  const info = countryByIso3(iso3);
  const visitedHere = data.places.filter((p) => p.iso3 === iso3 && p.status === 'visited');
  const isVisited = visitedHere.length > 0;
  const model = useMemo(() => (feature ? buildPlate(feature, world, data, iso3) : null), [feature, world, data, iso3]);
  if (!feature || !model || !info) return null;
  const { projection, path, inView, grat, ticks, scale, seaSpot, center, places, routes, countryLabel, compass } = model;

  const inMap = (pt: [number, number] | null): pt is [number, number] =>
    !!pt && pt[0] > MAP.x0 + 4 && pt[0] < MAP.x1 - 4 && pt[1] > MAP.y0 + 4 && pt[1] < MAP.y1 - 4;
  const goCity = (id: string) => navigate(`/city/${id}`);
  const onKey = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      goCity(id);
    }
  };
  const creature: CreatureKind = (['serpent', 'whale', 'ship', 'kraken'] as const)[hashString(iso3) % 4];
  const home = projection([data.settings.home.lng, data.settings.home.lat]) as [number, number] | null;
  const focusD = path(feature) ?? '';
  // Countries too small to see at this scale (Vatican City, Monaco…) get a ring so you can find them.
  const fb = path.bounds(feature);
  const tinyShape = !(fb[1][0] - fb[0][0] >= 10 || fb[1][1] - fb[0][1] >= 10); // also true for an empty (simplified-away) outline
  const centre = Number.isFinite(fb[0][0]) ? ([(fb[0][0] + fb[1][0]) / 2, (fb[0][1] + fb[1][1]) / 2] as [number, number]) : (projection(info.label) as [number, number] | null);
  const tiny = tinyShape ? centre : null;

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full select-none"
        role="img"
        aria-label={`Map of ${info.name}${visitedHere.length ? ` showing ${visitedHere.map((p) => p.city).join(', ')}` : ''}`}
      >
        <defs>
          <clipPath id="map-clip">
            <rect x={MAP.x0} y={MAP.y0} width={MAP.x1 - MAP.x0} height={MAP.y1 - MAP.y0} rx={14} />
          </clipPath>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke={C.hatch} strokeWidth="1" />
          </pattern>
          <pattern id="pending-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <line x1="0" y1="0" x2="0" y2="9" stroke={C.muted} strokeWidth="0.9" strokeOpacity="0.35" />
          </pattern>
          <path id="land-path" d={path(world.land) ?? ''} />
        </defs>

        <g clipPath="url(#map-clip)">
          <rect x={MAP.x0} y={MAP.y0} width={MAP.x1 - MAP.x0} height={MAP.y1 - MAP.y0} fill={C.sea} />
          {/* two soft coastal lines, a quiet nod to engraved water-lining */}
          {[3, 2, 1].map((i) => (
            <g key={i}>
              <use href="#land-path" fill="none" stroke={C.seaLine} strokeOpacity={0.35 + 0.2 * (3 - i)} strokeWidth={i * 10} strokeLinejoin="round" />
              <use href="#land-path" fill="none" stroke={C.sea} strokeWidth={i * 10 - 1.4} strokeLinejoin="round" />
            </g>
          ))}
          <path d={path(geoGraticule().step([grat, grat])()) ?? ''} fill="none" stroke="#9fb3c4" strokeOpacity={0.45} strokeWidth={0.7} />
          <use href="#land-path" fill={C.land} />
          <use href="#land-path" fill="url(#hatch)" opacity={0.6} />

          {/* The subject country */}
          <path d={focusD} fill={isVisited ? C.visitedFill : C.land} />
          {!isVisited && <path d={focusD} fill="url(#pending-hatch)" />}

          <path d={path(world.borders) ?? ''} fill="none" stroke={C.border} strokeWidth={1} strokeDasharray="4 3" />
          <use href="#land-path" fill="none" stroke={C.coast} strokeWidth={1} />
          <path
            d={focusD}
            fill="none"
            stroke={isVisited ? C.visitedEdge : C.muted}
            strokeWidth={isVisited ? 2.2 : 1.5}
            strokeDasharray={isVisited ? undefined : '6 4'}
            strokeLinejoin="round"
          />

          {/* Neighbouring lands */}
          {inView
            .filter((f) => f.properties.k !== iso3)
            .map((f) => {
              const ci = countryByIso3(f.properties.k);
              const pt = ci ? (projection(ci.label) as [number, number] | null) : null;
              if (!ci || !inMap(pt) || pt[0] < MAP.x0 + 60 || pt[0] > MAP.x1 - 60) return null;
              return (
                <text key={f.properties.k} x={pt[0]} y={pt[1]} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={500} fontSize={13} letterSpacing={2.5} fill={C.muted}>
                  {ci.name.toUpperCase()}
                </text>
              );
            })}

          {tiny && (
            <g transform={`translate(${tiny[0]},${tiny[1]})`} aria-hidden>
              <circle r={22} fill={isVisited ? C.visitedFill : C.paper} fillOpacity={0.55} stroke={isVisited ? C.visitedEdge : C.muted} strokeWidth={2} strokeDasharray={isVisited ? undefined : '5 4'} />
              <circle r={3} fill={isVisited ? C.visitedEdge : C.muted} />
            </g>
          )}

          {seaSpot && (
            <g transform={`translate(${seaSpot[0]},${seaSpot[1]})`} aria-hidden opacity={0.75}>
              <g transform={`scale(${seaSpot[0] > W / 2 ? -1 : 1},1)`}>
                {CREATURES[creature].map((s, i) => (
                  <path key={i} d={s.d} fill={s.solid ? '#7b93a8' : s.fill ? C.sea : 'none'} stroke="#7b93a8" strokeWidth={1.1} strokeLinejoin="round" strokeLinecap="round" />
                ))}
              </g>
              <text y={36} textAnchor="middle" fontFamily="'Instrument Serif', serif" fontStyle="italic" fontSize={15} fill="#5f7a91">
                here be dragons
              </text>
            </g>
          )}

          {countryLabel && (
            <text
              x={tiny ? tiny[0] : countryLabel.x}
              y={tiny ? tiny[1] + 46 : countryLabel.y}
              textAnchor="middle"
              fontFamily="Inter, sans-serif"
              fontWeight={700}
              fontSize={countryLabel.size}
              letterSpacing={countryLabel.size * 0.3}
              fill={isVisited ? '#115e59' : C.muted}
              fillOpacity={0.7}
              stroke={C.paper}
              strokeWidth={4}
              strokeOpacity={0.6}
              paintOrder="stroke"
            >
              {info.name.toUpperCase()}
            </text>
          )}

          {routes.map((r) => (
            <path
              key={r.id}
              d={r.d}
              fill="none"
              stroke={r.home ? C.home : C.ink}
              strokeWidth={r.home ? 1.4 : 2}
              strokeDasharray={r.home ? '2 5' : '8 6'}
              strokeLinecap="round"
              opacity={r.home ? 0.6 : 0.8}
            />
          ))}

          {inMap(home) && (
            <g transform={`translate(${home[0]},${home[1]})`}>
              <path d="M-8 1 L0 -7 L8 1 V8 H-8 Z" fill={C.home} stroke={C.paper} strokeWidth={1.5} strokeLinejoin="round" />
              <text x={13} y={5} fontFamily="Inter, sans-serif" fontWeight={600} fontSize={14} fill={C.home}>
                Home
              </text>
            </g>
          )}

          {places.map(({ place: p, pt, label }) => {
            const own = p.iso3 === iso3;
            const wish = p.status === 'wishlist';
            return (
              <g
                key={p.id}
                transform={`translate(${pt[0]},${pt[1]})`}
                role="link"
                tabIndex={0}
                aria-label={`${p.city}${wish ? ' (wishlist)' : ''}`}
                onClick={() => goCity(p.id)}
                onKeyDown={onKey(p.id)}
                className="cursor-pointer outline-none hover:opacity-80 [&:focus-visible>circle:nth-child(2)]:stroke-[#0d9488]"
                opacity={own ? 1 : 0.55}
              >
                <circle r={16} fill="transparent" />
                {wish ? (
                  <circle r={6.5} fill={C.paper} stroke={C.wish} strokeWidth={2} strokeDasharray="3 2.4" />
                ) : (
                  <>
                    <circle r={7} fill={C.paper} stroke={C.ink} strokeWidth={2.2} />
                    <circle r={2.6} fill={C.ink} />
                  </>
                )}
                <text
                  x={label.dx}
                  y={label.dy}
                  textAnchor={label.anchor}
                  fontFamily="Inter, sans-serif"
                  fontWeight={600}
                  fontStyle={wish ? 'italic' : undefined}
                  fontSize={own ? 18 : 14}
                  fill={wish ? C.wish : C.ink}
                  stroke={C.paper}
                  strokeWidth={4}
                  strokeOpacity={0.85}
                  paintOrder="stroke"
                >
                  {p.city}
                </text>
              </g>
            );
          })}

          {/* North arrow */}
          <g transform={`translate(${compass[0]},${compass[1]})`} aria-hidden>
            <circle r={22} fill={C.paper} fillOpacity={0.85} />
            <path d="M0 -15 L6 6 L0 2 L-6 6 Z" fill={C.ink} />
            <text y={-24} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={700} fontSize={12} fill={C.ink}>
              N
            </text>
          </g>

          <ScaleBar kmPerUnit={scale} />
        </g>

        <rect x={MAP.x0} y={MAP.y0} width={MAP.x1 - MAP.x0} height={MAP.y1 - MAP.y0} rx={14} fill="none" stroke="#c9d3dc" strokeWidth={1.2} />
        <TickMarks ticks={ticks} />
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          {plateNo ? `Plate ${roman(plateNo)} · ` : ''}Lambert azimuthal equal-area, centred {dms(center[1], 'lat')} {dms(center[0], 'lng')}
        </span>
        <span>Borders: Natural Earth</span>
      </figcaption>
    </figure>
  );
}

function TickMarks({ ticks }: { ticks: Ticks }) {
  const len = 7;
  return (
    <g stroke="#9aa6b2" strokeWidth={1}>
      {ticks.top.map((x, i) => <line key={`t${i}`} x1={x} x2={x} y1={MAP.y0 - len} y2={MAP.y0} />)}
      {ticks.bottom.map((x, i) => <line key={`b${i}`} x1={x} x2={x} y1={MAP.y1} y2={MAP.y1 + len} />)}
      {ticks.left.map((y, i) => <line key={`l${i}`} y1={y} y2={y} x1={MAP.x0 - len} x2={MAP.x0} />)}
      {ticks.right.map((y, i) => <line key={`r${i}`} y1={y} y2={y} x1={MAP.x1} x2={MAP.x1 + len} />)}
      {ticks.labels.map((t, i) => (
        <text
          key={i}
          x={t.x}
          y={t.y}
          stroke="none"
          textAnchor="middle"
          fontFamily="Inter, sans-serif"
          fontSize={11}
          fill="#8a96a3"
          transform={t.rotate ? `rotate(${t.rotate},${t.x},${t.y})` : undefined}
        >
          {t.text}
        </text>
      ))}
    </g>
  );
}

function niceKm(target: number) {
  const pow = 10 ** Math.floor(Math.log10(target));
  const n = target / pow;
  return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * pow;
}

/** A plain kilometre bar, plus the scale every couple actually navigates by. */
function ScaleBar({ kmPerUnit }: { kmPerUnit: number }) {
  const total = niceKm(200 * kmPerUnit);
  const len = total / kmPerUnit;
  const x = MAP.x0 + 22;
  const y = MAP.y1 - 46;
  return (
    <g transform={`translate(${x},${y})`} fontFamily="Inter, sans-serif" fill={C.ink}>
      <rect x={-10} y={-20} width={len + 70} height={50} rx={8} fill={C.paper} fillOpacity={0.85} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={(i * len) / 4} y={0} width={len / 4} height={5} fill={i % 2 ? '#d0d5dd' : C.ink} />
      ))}
      <text x={0} y={-6} fontSize={11} fill={C.muted}>
        0
      </text>
      <text x={len} y={-6} fontSize={11} textAnchor="end" fill={C.muted}>
        {total.toLocaleString('en-GB')} km
      </text>
      <text x={0} y={22} fontSize={10.5} fontStyle="italic" fill={C.muted}>
        ≈ {Math.max(1, Math.round(total / 3.2)).toLocaleString('en-GB')} arguments about directions
      </text>
    </g>
  );
}
