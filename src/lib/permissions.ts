import { useAtlas } from '../store';
export function useCanEdit(): boolean {
  return useAtlas((s) => s.status === 'ready' && s.canEdit);
}
