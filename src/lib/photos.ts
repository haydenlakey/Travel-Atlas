import { useEffect, useState } from 'react';
import type { Photo } from '../data/types';

/**
 * Resolves a photo record to a displayable URL.
 * Phase 1 handles seed prints (data: URLs); local IndexedDB and Supabase Storage
 * resolvers are registered later.
 */
type Resolver = (photo: Photo, size: 'thumb' | 'full') => Promise<string | null>;
let resolver: Resolver = async (p) => (p.path.startsWith('data:') || p.path.startsWith('http') ? p.path : null);

export function setPhotoResolver(r: Resolver) {
  resolver = r;
}

export function usePhotoUrl(photo: Photo, size: 'thumb' | 'full') {
  const [url, setUrl] = useState<string | null>(photo.path.startsWith('data:') ? photo.path : null);
  useEffect(() => {
    let alive = true;
    resolver(photo, size).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [photo, size]);
  return url;
}
