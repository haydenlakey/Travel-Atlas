import { useEffect, useState } from 'react';
import type { Photo } from '../data/types';
import { photoBlob } from './photoStorage';
export function usePhotoUrl(photo: Photo, size: 'thumb' | 'full') {
  const key = size === 'thumb' ? (photo.thumbPath ?? photo.path) : photo.path;
  const [resolved, setResolved] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    let alive = true,
      objectUrl: string | undefined;
    photoBlob(key)
      .then((blob) => {
        if (alive) {
          objectUrl = URL.createObjectURL(blob);
          setResolved({ key, url: objectUrl });
        }
      })
      .catch(() => {
        /* The gallery shows a missing-photo placeholder. */
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key]);
  return resolved?.key === key ? resolved.url : null;
}
