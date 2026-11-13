import { create } from 'zustand';
import type { PlaceStatus } from './data/types';

export interface AddPlaceRequest {
  status?: PlaceStatus;
  tripId?: string; // adding a stop to this trip
}

/** Ephemeral UI state that outlives a single page. */
interface UiState {
  until: string | null;
  setUntil(date: string | null): void;
  dart: string | null; // place id the dart landed on
  setDart(id: string | null): void;
  /** 'atlas': where we've been. 'match': unvisited countries shaded by how well they suit us. */
  globeMode: 'atlas' | 'match';
  setGlobeMode(m: 'atlas' | 'match'): void;
  /** The global "add a place" dialog. */
  addPlace: AddPlaceRequest | null;
  openAddPlace(req?: AddPlaceRequest): void;
  closeAddPlace(): void;
}

export const useUi = create<UiState>((set) => ({
  until: null,
  setUntil: (until) => set({ until }),
  dart: null,
  setDart: (dart) => set({ dart }),
  globeMode: 'atlas',
  setGlobeMode: (globeMode) => set({ globeMode }),
  addPlace: null,
  openAddPlace: (req = {}) => set({ addPlace: req }),
  closeAddPlace: () => set({ addPlace: null }),
}));
