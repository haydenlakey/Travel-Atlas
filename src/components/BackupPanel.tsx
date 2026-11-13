import { useState } from 'react';
import { useAtlas, useData } from '../store';
import { useCanEdit } from '../lib/permissions';
import { downloadJson, exportBackup, materializeBackup, parseBackup } from '../data/backup';
import type { AtlasData } from '../data/types';
import { Dialog } from './ui';
export function BackupPanel() {
  const data = useData(),
    canEdit = useCanEdit();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [pending, setPending] = useState<AtlasData | null>(null);
  const download = async () => {
    setBusy(true);
    setMessage('');
    try {
      downloadJson(await exportBackup(data), 'our-atlas-backup.json');
      setMessage('Full backup downloaded, including photo files.');
    } catch (e) {
      setMessage('Full backup failed: ' + (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const read = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setMessage('');
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('Import files up to 100 MB.');
      setPending(parseBackup(JSON.parse(await file.text())));
    } catch (e) {
      setMessage('Import rejected: ' + (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    setMessage('');
    try {
      // A complete pre-import backup must succeed before any records are replaced.
      downloadJson(await exportBackup(data), 'our-atlas-before-import.json');
      const restored = await materializeBackup(pending);
      restored.settings.isPublic = useAtlas.getState().data.settings.isPublic;
      useAtlas.getState().replaceAll(restored);
      await useAtlas.getState().repo.flush?.();
      if (useAtlas.getState().saveState === 'error') throw new Error(useAtlas.getState().saveError);
      setPending(null);
      setMessage('Backup restored. Your previous atlas was downloaded before import.');
    } catch (e) {
      setMessage('Import could not finish: ' + (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        A full JSON backup includes records and compressed photos. Imports replace the current atlas after downloading a safety backup.
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={busy} onClick={() => void download()}>
          {busy ? 'Working…' : 'Export full backup'}
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => downloadJson({ format: 'our-atlas-records', version: 1, data }, 'our-atlas-records.json')}
        >
          Export records only
        </button>
        {canEdit && (
          <label className="btn btn-ghost cursor-pointer">
            Import backup
            <input
              aria-label="Import backup"
              type="file"
              accept="application/json,.json"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                void read(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {pending && (
        <Dialog
          open
          title="Restore this backup?"
          onClose={() => !busy && setPending(null)}
          footer={
            <>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setPending(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy} onClick={() => void restore()}>
                {busy ? 'Restoring…' : 'Download safety backup & replace atlas'}
              </button>
            </>
          }
        >
          <p>
            This replaces the current records with {pending.places.length} places, {pending.trips.length} trips and {pending.photos.length}{' '}
            photos. A full safety backup downloads first. Keep it until you have checked the restored atlas.
          </p>
          {message && (
            <p role="alert" className="mt-3 text-rose-700">
              {message}
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}
