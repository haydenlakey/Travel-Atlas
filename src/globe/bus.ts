// A tiny event bus so pages can steer the (lazily loaded, persistent) globe.
export type GlobeCommand =
  | { type: 'fly'; lat: number; lng: number; altitude?: number; ms?: number }
  | { type: 'spin'; lat: number; lng: number; ms?: number };

type Listener = (cmd: GlobeCommand) => void;
const listeners = new Set<Listener>();
let pending: GlobeCommand | null = null;

export const globeBus = {
  emit(cmd: GlobeCommand) {
    if (listeners.size === 0) pending = cmd; // globe not mounted yet: deliver on arrival
    listeners.forEach((l) => l(cmd));
  },
  on(l: Listener) {
    listeners.add(l);
    if (pending) {
      const cmd = pending;
      pending = null;
      setTimeout(() => l(cmd), 400);
    }
    return () => {
      listeners.delete(l);
    };
  },
};
