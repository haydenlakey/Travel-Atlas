import { useEffect, useRef } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Spot } from '../data/types';
import { atlasStyle, maplibregl } from './style';

/** Street plan of a city with our numbered spots. Lazy-loaded (MapLibre is heavy). */
export default function CityMap({
  center,
  spots,
  selectedId,
  onSelect,
}: {
  center: { lat: number; lng: number };
  spots: Spot[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLElement }>());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    const store = markers.current;
    atlasStyle()
      .then((style) => {
        if (cancelled || !el.current) return;
        const m = new maplibregl.Map({
          container: el.current,
          style,
          center: [center.lng, center.lat],
          zoom: 12.5,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        map.current = m;
        if (spots.length > 1) {
          const b = new maplibregl.LngLatBounds();
          spots.forEach((s) => b.extend([s.lng, s.lat]));
          m.fitBounds(b, { padding: 60, maxZoom: 15, duration: 0 });
        } else if (spots.length === 1) m.setCenter([spots[0].lng, spots[0].lat]).setZoom(14);
        spots.forEach((s, i) => {
          const node = document.createElement('button');
          node.type = 'button';
          node.className = 'spot-pin';
          node.dataset.person = s.person ?? '';
          node.innerHTML = `<span>${i + 1}</span>`;
          node.setAttribute('aria-label', `${i + 1}. ${s.name}`);
          node.addEventListener('click', () => onSelectRef.current?.(s.id));
          const popup = new maplibregl.Popup({ offset: 16, closeButton: false }).setHTML(
            `<strong>${escape(s.name)}</strong>${s.note ? `<br/><span style="color:#667085">${escape(s.note)}</span>` : ''}`,
          );
          const marker = new maplibregl.Marker({ element: node }).setLngLat([s.lng, s.lat]).setPopup(popup).addTo(m);
          store.set(s.id, { marker, el: node });
        });
      })
      .catch(() => {
        if (el.current) el.current.innerHTML = '<p style="padding:1.5rem;text-align:center;color:#667085">The street map couldn’t be loaded. Are you offline?</p>';
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      store.clear();
    };
    // spots identity changes on every edit; re-create only when positions or the list change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, spots.map((s) => `${s.id}:${s.lat}:${s.lng}:${s.person ?? ''}:${s.name}`).join('|')]);

  useEffect(() => {
    if (!selectedId || !map.current) return;
    const entry = markers.current.get(selectedId);
    if (!entry) return;
    markers.current.forEach((m) => m.el.classList.remove('is-selected'));
    entry.el.classList.add('is-selected');
    map.current.easeTo({ center: entry.marker.getLngLat(), zoom: Math.max(map.current.getZoom(), 14) });
    if (!entry.marker.getPopup()?.isOpen()) entry.marker.togglePopup();
  }, [selectedId]);

  return <div ref={el} className="city-map h-full w-full" role="region" aria-label="Street map with our favourite spots" />;
}

/** A small map for choosing a point: tap or drag the pin. */
export function PickMap({
  center,
  value,
  onChange,
}: {
  center: { lat: number; lng: number };
  value: { lat: number; lng: number } | null;
  onChange: (p: { lat: number; lng: number }) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    atlasStyle()
      .then((style) => {
        if (cancelled || !el.current) return;
        const start = value ?? center;
        const m = new maplibregl.Map({ container: el.current, style, center: [start.lng, start.lat], zoom: value ? 15 : 12.5, attributionControl: { compact: true } });
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        const node = document.createElement('div');
        node.className = 'spot-pin';
        node.innerHTML = '<span>＋</span>';
        const mk = new maplibregl.Marker({ element: node, draggable: true }).setLngLat([start.lng, start.lat]);
        if (value) mk.addTo(m);
        mk.on('dragend', () => {
          const p = mk.getLngLat();
          onChangeRef.current({ lat: p.lat, lng: p.lng });
        });
        m.on('click', (e) => {
          mk.setLngLat(e.lngLat).addTo(m);
          onChangeRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        });
        map.current = m;
        marker.current = mk;
      })
      .catch(() => {
        if (el.current) el.current.innerHTML = '<p style="padding:1rem;text-align:center;color:#667085">Map unavailable offline.</p>';
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // the map is created once; later value changes move the pin below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng]);

  // Search results move the pin and the view.
  useEffect(() => {
    if (!value || !map.current || !marker.current) return;
    marker.current.setLngLat([value.lng, value.lat]).addTo(map.current);
    map.current.easeTo({ center: [value.lng, value.lat], zoom: Math.max(map.current.getZoom(), 15) });
  }, [value]);

  return <div ref={el} className="h-full w-full" role="application" aria-label="Map: tap to place the pin, or drag it" />;
}

function escape(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
