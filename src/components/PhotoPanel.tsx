import { useState } from 'react';
import { useAtlas } from '../store';
import { useCanEdit } from '../lib/permissions';
import { compressPhoto, deletePhotoFiles, storePhotoBlob } from '../lib/photoStorage';
import type { Photo } from '../data/types';
import { Gallery } from './Gallery';
import { Dialog, ConfirmButton, Field, TextInput } from './ui';
import { EmptyNote } from './Sheet';
export function PhotoPanel({ placeId, photos }: { placeId: string; photos: Photo[] }) {
  const canEdit = useCanEdit();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [selected, setSelected] = useState<Photo | null>(null),
    [caption, setCaption] = useState('');
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const selection = Array.from(files);
    const repo = useAtlas.getState().repo;
    setBusy(true);
    setError('');
    try {
      if (selection.length > 20) throw new Error('Add up to 20 photos at a time.');
      for (const file of selection) {
        const id = crypto.randomUUID();
        const image = await compressPhoto(file);
        if (
          useAtlas.getState().repo !== repo ||
          !useAtlas.getState().canEdit ||
          !useAtlas.getState().data.places.some((p) => p.id === placeId)
        )
          throw new Error('The atlas changed while processing photos. Please try again.');
        const path = await storePhotoBlob(id, 'full', image.full);
        let thumbPath: string;
        try {
          thumbPath = await storePhotoBlob(id, 'thumb', image.thumb);
        } catch (e) {
          await deletePhotoFiles({ path } as Photo).catch(() => undefined);
          throw e;
        }
        useAtlas.getState().upsert('photos', {
          id,
          placeId,
          path,
          thumbPath,
          caption: file.name.replace(/\.[^.]+$/, ''),
          bytes: image.full.size + image.thumb.size,
          width: image.width,
          height: image.height,
        });
      }
      await useAtlas.getState().repo.flush?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      useAtlas.getState().remove('photos', selected.id);
      await useAtlas.getState().repo.flush?.();
      if (useAtlas.getState().saveState === 'error')
        throw new Error('Photo removal is not saved yet. Retry syncing before deleting its files.');
      await deletePhotoFiles(selected);
      setSelected(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label="Photos" className="space-y-4">
      {canEdit && (
        <label className="btn btn-primary cursor-pointer print:hidden">
          {busy ? 'Processing photos…' : 'Add photos'}
          <input
            aria-label="Add photos"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      )}
      <p className="text-xs text-muted">Photos are resized to 1600 px and under 300 KB each. Keep your originals separately.</p>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      {photos.length ? (
        <Gallery
          photos={photos}
          onEdit={
            canEdit
              ? (p) => {
                  setSelected(p);
                  setCaption(p.caption);
                }
              : undefined
          }
        />
      ) : (
        <EmptyNote>No photos yet. Add a few memories when you’re ready.</EmptyNote>
      )}
      {selected && (
        <Dialog
          open
          title="Photo details"
          onClose={() => !busy && setSelected(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => {
                  useAtlas.getState().upsert('photos', { ...selected, caption: caption.trim() });
                  setSelected(null);
                }}
              >
                Save caption
              </button>
              <ConfirmButton onConfirm={() => void remove()}>Delete photo</ConfirmButton>
            </>
          }
        >
          <Field label="Caption">
            <TextInput value={caption} maxLength={2000} onChange={(e) => setCaption(e.target.value)} />
          </Field>
          <p className="mt-3 text-sm text-muted">
            {selected.width} × {selected.height} · {Math.ceil(selected.bytes / 1000)} KB
          </p>
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </section>
  );
}
