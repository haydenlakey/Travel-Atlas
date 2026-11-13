import { useAtlas } from '../store';
import type { Photo } from '../data/types';

let dbPromise: Promise<IDBDatabase> | undefined;
function database() {
  return (dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('our-atlas-photos', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = undefined;
      reject(request.error);
    };
  }));
}
export async function localPhoto(key: string, value?: Blob): Promise<Blob | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', value ? 'readwrite' : 'readonly');
    const req = value ? tx.objectStore('photos').put(value, key) : tx.objectStore('photos').get(key);
    tx.oncomplete = () => resolve(value ?? req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export async function removeLocalPhoto(key: string) {
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite');
    tx.objectStore('photos').delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
export async function photoBlob(path: string): Promise<Blob> {
  if (path.startsWith('idb:')) {
    const blob = await localPhoto(path.slice(4));
    if (!blob) throw new Error('A local photo is missing. Restore it from a full backup.');
    return blob;
  }
  let url = path;
  if (!path.startsWith('data:')) {
    if (!path.startsWith('atlas/')) throw new Error('Unsupported photo location.');
    const { cloudClient } = await import('../data/cloud');
    const { data, error } = await cloudClient().storage.from('photos').createSignedUrl(path, 120);
    if (error) throw error;
    url = data.signedUrl;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('Photo download failed.');
  return response.blob();
}
export async function storePhotoBlob(id: string, size: 'full' | 'thumb', blob: Blob): Promise<string> {
  if (useAtlas.getState().cloud) {
    const { cloudClient } = await import('../data/cloud');
    const path = `atlas/${id}/${size}.jpg`;
    const { error } = await cloudClient().storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    return path;
  }
  const key = `${id}/${size}`;
  await localPhoto(key, blob);
  return 'idb:' + key;
}
export async function deletePhotoFiles(photo: Photo) {
  for (const path of [photo.path, photo.thumbPath]) {
    if (!path || path.startsWith('data:')) continue;
    if (path.startsWith('idb:')) await removeLocalPhoto(path.slice(4));
    else if (path.startsWith('atlas/')) {
      const { cloudClient } = await import('../data/cloud');
      const { error } = await cloudClient().storage.from('photos').remove([path]);
      if (error) throw error;
    }
  }
}

/** Re-encode to JPEG: strips location metadata and bounds size on phones. */
export async function compressPhoto(file: Blob) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type))
    throw new Error('Choose a JPEG, PNG, WebP, GIF or AVIF image. Convert HEIC photos to JPEG first.');
  if (file.size > 30 * 1024 * 1024) throw new Error('Choose a photo smaller than 30 MB.');
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    if (image.width * image.height > 80_000_000) throw new Error('This image is too large to process safely.');
    const render = async (max: number, quality: number) => {
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Image processing is unavailable.');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image compression failed.'))), 'image/jpeg', quality),
      );
      return { blob, width: canvas.width, height: canvas.height };
    };
    let full = await render(1600, 0.85);
    for (const [max, quality] of [
      [1600, 0.7],
      [1400, 0.6],
      [1200, 0.5],
      [1000, 0.4],
      [800, 0.35],
    ]) {
      if (full.blob.size <= 300_000) break;
      full = await render(max, quality);
    }
    if (full.blob.size > 300_000) throw new Error('Could not reduce this photo below 300 KB. Choose a smaller image.');
    const thumb = await render(360, 0.65);
    return { full: full.blob, thumb: thumb.blob, width: full.width, height: full.height };
  } finally {
    image.close();
  }
}
