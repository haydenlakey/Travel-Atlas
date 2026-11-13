import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import type { Photo } from '../data/types';
import { usePhotoUrl } from '../lib/photos';

/** A simple photo grid with a keyboard-friendly lightbox. */
export function Gallery({ photos, onEdit }: { photos: Photo[]; onEdit?: (p: Photo) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return null;
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id} className="group relative">
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="block w-full overflow-hidden rounded-xl"
              aria-label={`Enlarge photo: ${p.caption || 'untitled'}`}
            >
              <Thumb photo={p} />
            </button>
            {p.caption && <p className="mt-1.5 truncate text-sm text-muted">{p.caption}</p>}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(p)}
                className="absolute right-2 top-2 rounded-full bg-white/90 px-2 text-xs text-rose-700 opacity-100 shadow sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                aria-label={`Edit photo ${p.caption}`}
              >
                Edit
              </button>
            )}
          </li>
        ))}
      </ul>
      {open != null && photos[open] && (
        <Lightbox
          photo={photos[open]}
          onClose={() => setOpen(null)}
          onPrev={() => setOpen((open + photos.length - 1) % photos.length)}
          onNext={() => setOpen((open + 1) % photos.length)}
        />
      )}
    </>
  );
}

function Thumb({ photo }: { photo: Photo }) {
  const url = usePhotoUrl(photo, 'thumb');
  return (
    <div className="aspect-square w-full bg-line">
      {!url && <span className="p-2 text-xs text-muted">Photo unavailable</span>}
      {url && (
        <img
          src={url}
          alt={photo.caption}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      )}
    </div>
  );
}

function Lightbox({ photo, onClose, onPrev, onNext }: { photo: Photo; onClose: () => void; onPrev: () => void; onNext: () => void }) {
  const url = usePhotoUrl(photo, 'full');
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        const buttons = [...closeRef.current!.parentElement!.querySelectorAll<HTMLButtonElement>('button')];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus();
    };
  }, [onClose, onPrev, onNext]);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption || 'Photo'}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <figure className="max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
        {url && <img src={url} alt={photo.caption} className="max-h-[80vh] w-auto rounded-xl" />}
        {photo.caption && <figcaption className="mt-3 text-center text-slate-200">{photo.caption}</figcaption>}
      </figure>
      <button ref={closeRef} type="button" onClick={onClose} className="btn btn-glass absolute right-4 top-4" aria-label="Close">
        ✕
      </button>
      <button
        type="button"
        onClick={(e) => (e.stopPropagation(), onPrev())}
        className="btn btn-glass absolute left-3 top-1/2"
        aria-label="Previous photo"
      >
        ‹
      </button>
      <button
        type="button"
        onClick={(e) => (e.stopPropagation(), onNext())}
        className="btn btn-glass absolute right-3 top-1/2"
        aria-label="Next photo"
      >
        ›
      </button>
    </div>,
    document.body,
  );
}
