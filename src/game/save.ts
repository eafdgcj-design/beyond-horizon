import { useSyncExternalStore } from 'react';

export interface SaveState {
  /** Last world the pilot was on, or null before the first landing. */
  world: number | null;
  /** True when the pilot left off on a planet surface rather than in orbit. */
  surface: boolean;
  at: number;
}

const KEY = 'bh.save.v1';

function load(): SaveState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      return { world: parsed.world ?? null, surface: Boolean(parsed.surface), at: parsed.at ?? 0 };
    }
  } catch {
    /* ignore */
  }
  return { world: null, surface: false, at: 0 };
}

let state: SaveState = load();
const listeners = new Set<() => void>();

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
}

export function useSave(): SaveState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => state,
    () => state
  );
}

export function saveLanding(world: number) {
  state = { world, surface: true, at: Date.now() };
  emit();
}

export function saveOrbit(world: number | null) {
  state = { world, surface: false, at: Date.now() };
  emit();
}

export function clearSave() {
  state = { world: null, surface: false, at: 0 };
  emit();
}

export function currentSave() {
  return state;
}
