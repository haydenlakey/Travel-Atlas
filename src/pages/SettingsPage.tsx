import { useState } from 'react';
import { useAtlas, useData } from '../store';
import { SectionTitle, Sheet } from '../components/Sheet';
import { VibeIcon } from '../almanac/VibeIcon';
import { useTitle } from '../lib/hooks';
import { useCanEdit } from '../lib/permissions';
import { AccountPanel } from '../components/AccountPanel';
import { BackupPanel } from '../components/BackupPanel';
import { IdentitySettings } from '../components/IdentitySettings';
import { ConfirmButton } from '../components/ui';
import type { PersonKey, VibeDimension } from '../data/types';

const WEIGHT_WORDS = ['Don’t care', 'Barely', 'A little', 'Somewhat', 'A lot', 'Essential'];

export function SettingsPage() {
  useTitle('Settings');
  const data = useData();
  const canEdit = useCanEdit();
  const cloud = useAtlas((s) => s.cloud);
  const saveState = useAtlas((s) => s.saveState);
  const reload = useAtlas((s) => s.reloadCloud);
  const updateSettings = useAtlas((s) => s.updateSettings);
  const clearSeed = useAtlas((s) => s.clearSeed);
  const restoreSeed = useAtlas((s) => s.restoreSeed);
  const { vibeDimensions: dims, vibeWeights: weights, people } = data.settings;
  const [newDim, setNewDim] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const setWeight = (p: PersonKey, id: string, w: number) =>
    updateSettings({ vibeWeights: { ...weights, [p]: { ...weights[p], [id]: w } } });
  const setDims = (next: VibeDimension[]) => updateSettings({ vibeDimensions: next });
  const rename = (id: string, label: string) => setDims(dims.map((d) => (d.id === id ? { ...d, label } : d)));
  const move = (i: number, by: number) => {
    const next = [...dims];
    const [d] = next.splice(i, 1);
    next.splice(Math.max(0, Math.min(next.length, i + by)), 0, d);
    setDims(next);
  };
  const removeDim = (id: string) => setDims(dims.filter((d) => d.id !== id));
  const addDim = () => {
    const label = newDim.trim();
    if (!label) return;
    const id = `custom-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    setDims([...dims, { id, label, builtIn: false }]);
    updateSettings({ vibeWeights: { a: { ...weights.a, [id]: 3 }, b: { ...weights.b, [id]: 3 } } });
    setNewDim('');
  };

  return (
    <Sheet head="Settings">
      <h1 className="display text-5xl">Settings</h1>

      <SectionTitle>Account & sync</SectionTitle>
      <AccountPanel />
      {cloud && (
        <p className="mt-3 text-sm text-muted">
          {saveState === 'saved'
            ? 'Changes saved. Refresh to load edits from another device.'
            : 'Resolve unsynced changes before refreshing.'}
        </p>
      )}
      {cloud && saveState === 'saved' && (
        <ConfirmButton confirmText="Load shared atlas" onConfirm={() => void reload()}>
          Refresh from shared atlas
        </ConfirmButton>
      )}
      <SectionTitle>Backups & import</SectionTitle>
      <BackupPanel />
      <SectionTitle>Photo storage</SectionTitle>
      <p className="text-sm text-muted">
        {(data.photos.reduce((n, p) => n + p.bytes, 0) / 1_000_000).toFixed(2)} MB referenced by {data.photos.length} photos.{' '}
        {cloud
          ? 'Supabase Free includes 1 GB; also check the Storage dashboard for unused files.'
          : 'Stored in this browser; keep full backups to protect against browser data clearing.'}
      </p>
      {!canEdit && <p className="mt-4 text-sm text-muted">Read-only view. Sign in with an allowed email to change settings.</p>}
      <fieldset disabled={!canEdit} className="min-w-0 disabled:opacity-70">
        <SectionTitle>Our atlas & home</SectionTitle>
        <IdentitySettings key={JSON.stringify(data.settings.home)} />
        <SectionTitle sub="Slide to say how much each of you cares about each thing. This drives every “our vibe” match on the globe, in the almanac and on the wishlist.">
          What matters to us
        </SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="py-2 font-medium">Dimension</th>
                {people.map((p) => (
                  <th key={p.key} className="py-2 font-semibold" style={{ color: p.ink }}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dims.map((d) => (
                <tr key={d.id} className="border-b border-line/70">
                  <th scope="row" className="py-3 pr-4 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <VibeIcon id={d.id} className="text-muted" />
                      {d.label}
                    </span>
                  </th>
                  {people.map((p) => {
                    const w = weights[p.key][d.id] ?? 3;
                    return (
                      <td key={p.key} className="py-3 pr-4">
                        <label className="flex items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={5}
                            step={1}
                            value={w}
                            onChange={(e) => setWeight(p.key, d.id, Number(e.target.value))}
                            className="w-36"
                            style={{ accentColor: p.ink }}
                            aria-label={`${p.name}: how much ${d.label} matters`}
                          />
                          <span className="w-20 text-xs text-muted">{WEIGHT_WORDS[w]}</span>
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <SectionTitle sub="Rename, reorder, add your own (e.g. “Dog-friendly”) or remove any. Custom ones have no baseline: they count once you rate a country yourselves.">
          Vibe dimensions
        </SectionTitle>
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {dims.map((d, i) => (
            <li key={d.id} className="flex items-center gap-2 px-3 py-2">
              <VibeIcon id={d.id} className="shrink-0 text-muted" />
              <input
                value={d.label}
                onChange={(e) => rename(d.id, e.target.value)}
                className="min-w-0 flex-1 rounded-md border border-transparent px-2 py-1 hover:border-line focus:border-teal-500"
                aria-label={`Name of dimension ${i + 1}`}
              />
              {!d.builtIn && <span className="chip !text-[11px]">custom</span>}
              <button
                type="button"
                className="btn btn-ghost !px-2 !py-1"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label={`Move ${d.label} up`}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn btn-ghost !px-2 !py-1"
                onClick={() => move(i, 1)}
                disabled={i === dims.length - 1}
                aria-label={`Move ${d.label} down`}
              >
                ↓
              </button>
              <button
                type="button"
                className="btn btn-ghost !px-2 !py-1 text-rose-700"
                onClick={() => removeDim(d.id)}
                aria-label={`Remove ${d.label}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addDim();
          }}
        >
          <input
            value={newDim}
            onChange={(e) => setNewDim(e.target.value)}
            placeholder="New dimension, e.g. Coffee"
            className="min-w-0 flex-1 rounded-full border border-line bg-white px-4 py-2"
          />
          <button type="submit" className="btn btn-primary" disabled={!newDim.trim()}>
            Add
          </button>
        </form>

        <SectionTitle sub="The atlas ships with six example cities across two trips.">Example data</SectionTitle>
        {data.settings.hasSeed ? (
          confirmClear ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm">
              <span className="flex-1">
                This removes the example places and trips, including anything you added to them. Your own places, trips and settings stay.
              </span>
              <button
                type="button"
                className="btn bg-rose-600 text-white hover:bg-rose-700"
                onClick={() => (clearSeed(), setConfirmClear(false))}
              >
                Yes, clear it
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(true)}>
              Clear example data…
            </button>
          )
        ) : (
          <button type="button" className="btn btn-ghost" onClick={restoreSeed}>
            Load the example data again
          </button>
        )}
      </fieldset>
    </Sheet>
  );
}
