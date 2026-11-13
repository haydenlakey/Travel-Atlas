import { useEffect } from 'react';
import { useAtlas } from '../store';
import { ConfirmButton } from './ui';
export function SaveStatus() {
  const state = useAtlas((s) => s.saveState),
    error = useAtlas((s) => s.saveError),
    cloud = useAtlas((s) => s.cloud),
    retry = useAtlas((s) => s.retrySave),
    reload = useAtlas((s) => s.reloadCloud);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (useAtlas.getState().saveState !== 'saved') {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  if (state === 'saved') return null;
  return (
    <div
      role={state === 'error' ? 'alert' : 'status'}
      className="fixed left-3 right-3 top-20 z-[85] mx-auto max-w-2xl rounded-xl border border-line bg-white p-3 text-sm text-ink shadow-xl print:hidden"
    >
      <p>{state === 'saving' ? 'Saving changes…' : error}</p>
      {state === 'error' && cloud && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => void retry()}>
            Retry saving
          </button>
          <ConfirmButton confirmText="Discard unsynced edits & reload" onConfirm={() => void reload()}>
            Reload shared atlas
          </ConfirmButton>
        </div>
      )}
    </div>
  );
}
