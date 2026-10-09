import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import * as THREE from 'three';
import { useNavigate } from 'react-router-dom';
import { useData } from '../store';
import { useUi } from '../ui';
import { countryAt, greatCircle, haversineKm, loadWorld, rng, type World } from '../lib/geo';
import { paintGlobeTexture } from '../cartography/texture';
import { CREATURE_SITES, TERRA_LABELS } from '../cartography/creatures';
import { continentOf } from '../data/countries';
import { tripRoute, tripsSorted, visitedCountries, visitedPlaces, wishlistPlaces } from '../lib/derived';
import { useReducedMotion, useWindowSize } from '../lib/hooks';
import { useMatchShades } from '../almanac/useMatch';
import { CountryCard } from '../components/CountryCard';
import { globeBus } from './bus';
import type { AtlasData, Place } from '../data/types';

interface Marker {
  id: string;
  kind: 'city' | 'wish' | 'home';
  lat: number;
  lng: number;
  label: string;
  more?: number;
}

interface RoutePath {
  id: string;
  tripId?: string;
  kind: 'leg' | 'home';
  name: string;
  points: [number, number, number][];
}

interface Hover {
  iso3: string;
  x: number;
  y: number;
  pinned: boolean; // tapped on a touch screen: stays until dismissed or tapped again
}

const R_KM = 6371;
const hasIdle = typeof window.requestIdleCallback === 'function';

export default function GlobeView({ active, until }: { active: boolean; until?: string }) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const data = useData();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { width, height } = useWindowSize();
  const globeMode = useUi((s) => s.globeMode);
  const [world, setWorld] = useState<World | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const [altitude, setAltitude] = useState(2.4);
  const pointerType = useRef<string>('mouse');

  useEffect(() => {
    loadWorld().then(setWorld).catch(console.error);
  }, []);

  // --- Texture canvases: a quick preview at once, the full-resolution globe when idle. ---
  const { canvas, preview, material, texture } = useMemo(() => {
    // 4096 px is crisp on desktops; phones get 2048 (paint time and GPU memory). ?tex= overrides.
    const param = Number(new URLSearchParams(window.location.search).get('tex'));
    const size = param >= 512 && param <= 8192 ? param : Math.min(window.screen.width, window.screen.height) >= 700 ? 4096 : 2048;
    const make = (w: number) => Object.assign(document.createElement('canvas'), { width: w, height: w / 2 });
    const canvas = make(size);
    const preview = make(Math.min(1024, size));
    const texture = new THREE.CanvasTexture(preview);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshPhongMaterial({ map: texture, shininess: 14, specular: new THREE.Color('#1e293b') });
    return { canvas, preview, material, texture };
  }, []);

  const visited = useMemo(() => visitedCountries(data, until), [data, until]);
  const shownPlaces = useMemo(() => placesUntil(data, until), [data, until]);
  const wish = useMemo(() => new Set(wishlistPlaces(data).map((p) => p.iso3)), [data]);
  const shade = useMatchShades(globeMode === 'match');

  const creatures = useMemo(
    () => (globeMode === 'match' ? [] : CREATURE_SITES.filter((c) => !shownPlaces.some((p) => haversineKm(p, c) < 3000))),
    [shownPlaces, globeMode],
  );
  const terra = useMemo(() => {
    if (globeMode === 'match') return [];
    const seen = new Set(shownPlaces.map((p) => continentOf(p.iso3)));
    seen.add(continentOf(data.settings.home.iso3));
    return TERRA_LABELS.filter((t) => !seen.has(t.continent));
  }, [shownPlaces, data.settings.home.iso3, globeMode]);

  const [painted, setPainted] = useState(false);
  useEffect(() => {
    if (!world) return;
    let cancelled = false;
    let idle: number | undefined;
    const input = { world, visited, wish, homeIso: data.settings.home.iso3, creatures, terra, shade: shade ?? undefined };
    const show = (c: HTMLCanvasElement) => {
      if (texture.image !== c) {
        texture.dispose(); // size changes need a fresh GPU allocation
        texture.image = c;
      }
      texture.needsUpdate = true;
    };
    const fonts = Promise.all([
      document.fonts.load('500 20px Inter'),
      document.fonts.load('700 20px Inter'),
      document.fonts.load('italic 20px "Instrument Serif"'),
    ]).catch(() => undefined);
    Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(() => {
      if (cancelled) return;
      paintGlobeTexture(preview, input);
      show(preview);
      setPainted(true);
      const full = () => {
        if (cancelled) return;
        paintGlobeTexture(canvas, input);
        show(canvas);
      };
      idle = hasIdle ? window.requestIdleCallback(full, { timeout: 1500 }) : window.setTimeout(full, 300);
    });
    return () => {
      cancelled = true;
      if (idle !== undefined) {
        if (hasIdle) window.cancelIdleCallback(idle);
        else window.clearTimeout(idle);
      }
    };
  }, [world, visited, wish, creatures, terra, shade, canvas, preview, texture, data.settings.home.iso3]);

  // --- Markers, clustered so Kyoto and Osaka don't sit on each other's laps. ---
  const markers = useMemo<Marker[]>(() => {
    const home = data.settings.home;
    const out: Marker[] = [{ id: 'home', kind: 'home', lat: home.lat, lng: home.lng, label: 'Home' }];
    const threshold = Math.max(60, altitude * 420);
    const cluster = (places: Place[], kind: Marker['kind']) => {
      const used = new Set<string>();
      for (const p of places) {
        if (used.has(p.id)) continue;
        const near = places.filter((q) => !used.has(q.id) && haversineKm(p, q) < threshold);
        near.forEach((q) => used.add(q.id));
        out.push({ id: p.id, kind, lat: p.lat, lng: p.lng, label: p.city, more: near.length - 1 });
      }
    };
    cluster(shownPlaces, 'city');
    cluster(wishlistPlaces(data), 'wish');
    return out;
  }, [data, shownPlaces, altitude]);

  // --- Trip routes as great circles with a slight hand-drawn tremble. ---
  const paths = useMemo<RoutePath[]>(() => {
    const out: RoutePath[] = [];
    const home = data.settings.home;
    const shown = new Set(shownPlaces.map((p) => p.id));
    for (const trip of tripsSorted(data)) {
      const route = tripRoute(data, trip.id).filter((p) => shown.has(p.id));
      if (!route.length) continue;
      route.slice(1).forEach((b, i) =>
        out.push({ id: `${trip.id}-${i}`, tripId: trip.id, kind: 'leg', name: trip.name, points: arc(route[i], b, trip.id + i) }),
      );
      out.push({ id: `${trip.id}-out`, tripId: trip.id, kind: 'home', name: `${trip.name} (outbound)`, points: arc(home, route[0], trip.id + 'o') });
      if (until === undefined || trip.endDate <= until)
        out.push({ id: `${trip.id}-back`, tripId: trip.id, kind: 'home', name: `${trip.name} (homeward)`, points: arc(route[route.length - 1], home, trip.id + 'b') });
    }
    return out;
  }, [data, shownPlaces, until]);

  // --- Camera & motion ---
  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const controls = g.controls();
    controls.autoRotate = active && !reduced && !hover?.pinned;
    controls.autoRotateSpeed = 0.35;
    controls.enableDamping = true;
    controls.minDistance = 130;
    controls.maxDistance = 700;
    let timer: number | undefined;
    const onStart = () => {
      controls.autoRotate = false;
      window.clearTimeout(timer);
    };
    const onEnd = () => {
      timer = window.setTimeout(() => (controls.autoRotate = active && !reduced), 9000);
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);
    if (active) g.resumeAnimation();
    else timer = window.setTimeout(() => g.pauseAnimation(), 1200); // rest the GPU behind pages
    return () => {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      window.clearTimeout(timer);
    };
  }, [active, reduced, painted, hover?.pinned]);

  // Leaving the globe dismisses any tooltip.
  useEffect(() => {
    if (!active) setHover(null);
  }, [active]);

  const onReady = useCallback(() => {
    // Narrow portrait screens need the camera further out to see the whole globe.
    globeRef.current?.pointOfView({ lat: 18, lng: 12, altitude: window.innerWidth < 640 ? 3.4 : 2.4 }, 0);
  }, []);

  // External requests (compass "fly home", the dart, the gazetteer).
  useEffect(
    () =>
      globeBus.on((cmd) => {
        const g = globeRef.current;
        if (!g) return;
        g.controls().autoRotate = false;
        if (cmd.type === 'fly') g.pointOfView({ lat: cmd.lat, lng: cmd.lng, altitude: cmd.altitude ?? 1.6 }, reduced ? 0 : (cmd.ms ?? 1600));
        if (cmd.type === 'spin') spinTo(g, cmd.lat, cmd.lng, reduced ? 0 : (cmd.ms ?? 3200));
      }),
    [reduced],
  );

  const openCountry = useCallback(
    (iso3: string, lat?: number, lng?: number) => {
      setHover(null);
      const g = globeRef.current;
      if (g && !reduced && lat != null && lng != null) {
        g.controls().autoRotate = false;
        g.pointOfView({ lat, lng, altitude: 1.3 }, 600);
        window.setTimeout(() => navigate(`/country/${iso3}`, { state: { from: 'globe' } }), 420);
      } else navigate(`/country/${iso3}`, { state: { from: 'globe' } });
    },
    [navigate, reduced],
  );

  const lookup = useCallback(
    (clientX: number, clientY: number) => {
      const g = globeRef.current;
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!g || !rect || !world) return null;
      const c = g.toGlobeCoords(clientX - rect.left, clientY - rect.top);
      return c ? countryAt(world, c.lng, c.lat)?.properties.k ?? null : null;
    },
    [world],
  );

  // Mouse: hover shows the card (no network — bundled data only), click opens the country.
  const raf = useRef(0);
  const onPointerMove = (e: React.PointerEvent) => {
    pointerType.current = e.pointerType;
    if (e.pointerType !== 'mouse' || hover?.pinned) return;
    const { clientX: x, clientY: y } = e;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const iso3 = lookup(x, y);
      setHover(iso3 ? { iso3, x, y, pinned: false } : null);
    });
  };

  // Touch: first tap pins the card, a second tap on the same country opens it.
  const onGlobeClick = ({ lat, lng }: { lat: number; lng: number }, event: MouseEvent) => {
    if (!world) return;
    const iso3 = countryAt(world, lng, lat)?.properties.k;
    if (!iso3) return setHover(null);
    if (pointerType.current === 'mouse') return openCountry(iso3, lat, lng);
    if (hover?.pinned && hover.iso3 === iso3) return openCountry(iso3, lat, lng);
    setHover({ iso3, x: event.clientX, y: event.clientY, pinned: true });
  };

  return (
    <div
      ref={wrapRef}
      className="absolute inset-0"
      style={{ cursor: hover && !hover.pinned ? 'pointer' : 'grab' }}
      onPointerMove={onPointerMove}
      onPointerDown={(e) => (pointerType.current = e.pointerType)}
      onPointerLeave={() => !hover?.pinned && setHover(null)}
      aria-hidden={!active}
    >
      <Globe
        ref={globeRef}
        width={width}
        height={height}
        backgroundColor="rgba(0,0,0,0)"
        globeMaterial={material}
        showAtmosphere
        atmosphereColor="#5eead4"
        atmosphereAltitude={0.16}
        showGraticules={false}
        animateIn={!reduced}
        onGlobeReady={onReady}
        onZoom={(pov) => setAltitude(Math.round(pov.altitude * 4) / 4)}
        onGlobeClick={onGlobeClick}
        pathsData={paths}
        pathPoints="points"
        pathColor={(p: object) => ((p as RoutePath).kind === 'leg' ? 'rgba(204,251,241,0.95)' : 'rgba(196,181,253,0.7)')}
        pathStroke={(p: object) => ((p as RoutePath).kind === 'leg' ? 2 : 1.2)}
        pathDashLength={(p: object) => ((p as RoutePath).kind === 'leg' ? 0.04 : 0.006)}
        pathDashGap={(p: object) => ((p as RoutePath).kind === 'leg' ? 0.015 : 0.012)}
        pathDashAnimateTime={reduced ? 0 : 50000}
        pathTransitionDuration={0}
        pathLabel={(p: object) => `<div class="globe-tip">${escapeHtml((p as RoutePath).name)}</div>`}
        onPathClick={(p: object) => {
          const t = (p as RoutePath).tripId;
          if (t) navigate(`/trip/${t}`, { state: { from: 'globe' } });
        }}
        htmlElementsData={markers}
        htmlElement={(d: object) => markerElement(d as Marker, navigate)}
        htmlElementVisibilityModifier={(el: HTMLElement, visible: boolean) => {
          el.style.opacity = visible ? '1' : '0';
          el.style.pointerEvents = visible ? 'auto' : 'none';
        }}
        htmlTransitionDuration={0}
      />
      {hover && active && (
        <CountryCard
          iso3={hover.iso3}
          x={hover.x}
          y={hover.y}
          pinned={hover.pinned}
          onOpen={() => openCountry(hover.iso3)}
          onClose={() => setHover(null)}
        />
      )}
    </div>
  );
}

function placesUntil(data: AtlasData, until?: string) {
  const places = visitedPlaces(data);
  if (!until) return places;
  const ok = new Set(data.visits.filter((v) => v.startDate <= until).map((v) => v.placeId));
  return places.filter((p) => ok.has(p.id));
}

/** A great circle with a slight tremble and a gentle lift off the surface. */
function arc(a: { lat: number; lng: number }, b: { lat: number; lng: number }, seed: string): [number, number, number][] {
  const dist = haversineKm(a, b);
  const n = Math.max(24, Math.min(120, Math.round(dist / 60)));
  const pts = greatCircle(a, b, n);
  const r = rng(seed);
  const p1 = r() * Math.PI * 2;
  const amp = Math.min(0.8, (dist / R_KM) * 2) * (0.5 + r() * 0.5);
  const lift = Math.min(0.32, 0.015 + dist / 30000);
  return pts.map(([lng, lat], i) => {
    const t = i / n;
    const env = Math.sin(Math.PI * t);
    const [lng2, lat2] = pts[Math.min(n, i + 1)];
    const [lng0, lat0] = pts[Math.max(0, i - 1)];
    let dx = (lng2 - lng0) * Math.cos((lat * Math.PI) / 180);
    const dy = lat2 - lat0;
    if (Math.abs(dx) > 180) dx = 0;
    const len = Math.hypot(dx, dy) || 1;
    const wob = env * amp * Math.sin(t * 7 + p1);
    return [lat + (dx / len) * wob, lng - ((dy / len) * wob) / Math.max(0.2, Math.cos((lat * Math.PI) / 180)), 0.003 + lift * env];
  });
}

function spinTo(g: GlobeMethods, lat: number, lng: number, ms: number) {
  if (!ms) return g.pointOfView({ lat, lng, altitude: 1.8 }, 0);
  const start = g.pointOfView();
  // shortest way round, plus two theatrical full turns
  const dLng = ((((lng - start.lng) % 360) + 540) % 360) - 180 + 720;
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    g.pointOfView({ lat: start.lat + (lat - start.lat) * e, lng: start.lng + dLng * e, altitude: 2.2 - 0.5 * e }, 0);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function markerElement(m: Marker, navigate: (to: string, opts?: object) => void): HTMLElement {
  const el = document.createElement(m.kind === 'home' ? 'div' : 'button');
  el.className = `globe-marker globe-${m.kind}`;
  const more = m.more ? `<sup> +${m.more}</sup>` : '';
  if (m.kind === 'city') {
    el.innerHTML = `<svg width="12" height="12" viewBox="-7 -7 14 14"><circle r="5.2" fill="#0b1120" stroke="#5eead4" stroke-width="2"/><circle r="2" fill="#f0fdfa"/></svg><span>${escapeHtml(m.label)}${more}</span>`;
    el.setAttribute('aria-label', `${m.label}, open city page`);
  } else if (m.kind === 'wish') {
    el.innerHTML = `<svg width="13" height="13" viewBox="-7 -7 14 14"><circle r="5" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="2.2 1.8"/></svg><span>${escapeHtml(m.label)}${more}</span>`;
    el.setAttribute('aria-label', `${m.label} (wishlist), open page`);
  } else {
    el.innerHTML = `<svg width="15" height="15" viewBox="-8 -8 16 16"><path d="M-6 0 0-6 6 0V6H-6Z" fill="#8b5cf6" stroke="#ede9fe" stroke-width="1.2" stroke-linejoin="round"/></svg><span>Home</span>`;
  }
  if (m.kind !== 'home') {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      navigate(`/city/${m.id}`, { state: { from: 'globe' } });
    });
  }
  return el;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
