import { useSyncExternalStore } from 'react';

export type Quality = 'high' | 'medium' | 'low';
export type Screen = 'menu' | 'chapters' | 'settings' | 'playing' | 'shop' | 'orbit' | 'surface';

export interface Settings {
  quality: Quality;
  muted: boolean;
  lookSensitivity: number;
}

export interface Progress {
  unlockedChapter: number;
  completed: number[];
}

export interface HudState {
  health: number;
  oxygen: number;
  fuel: number;
  gravity: number;
  objective: string;
  hint: string;
  prompt: string | null;
  jet: boolean;
  /** The suit is standing still and recharging oxygen right now. */
  o2Refill: boolean;
  /** Keeps the objective strip on screen instead of auto-hiding it. */
  sticky: boolean;
}

export interface AppState {
  screen: Screen;
  chapter: number | null;
  /** Which world the open-world surface layer is showing. */
  world: number | null;
  paused: boolean;
  settings: Settings;
  progress: Progress;
  bootError: string | null;
}

const SETTINGS_KEY = 'bh.settings.v1';
const PROGRESS_KEY = 'bh.progress.v1';

const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const defaultSettings: Settings = { quality: isMobileDevice ? 'medium' : 'high', muted: false, lookSensitivity: 1 };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as object) } as T;
  } catch {
    return fallback;
  }
}

let state: AppState = {
  screen: 'menu',
  chapter: null,
  world: null,
  paused: false,
  settings: readJson<Settings>(SETTINGS_KEY, defaultSettings),
  progress: readJson<Progress>(PROGRESS_KEY, { unlockedChapter: 0, completed: [] }),
  bootError: null,
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export const appStore = {
  get: () => state,
  set(partial: Partial<AppState>) {
    state = { ...state, ...partial };
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function persistSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  } catch {
    /* ignore */
  }
}

export function persistProgress() {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.progress));
  } catch {
    /* ignore */
  }
}

export function updateSettings(partial: Partial<Settings>) {
  appStore.set({ settings: { ...state.settings, ...partial } });
  persistSettings();
}

export function completeChapter(id: number) {
  const completed = Array.from(new Set([...state.progress.completed, id]));
  const unlockedChapter = Math.max(state.progress.unlockedChapter, Math.min(id + 1, 4));
  appStore.set({ progress: { completed, unlockedChapter } });
  persistProgress();
}

export function useAppValue<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    appStore.subscribe,
    () => selector(appStore.get()),
    () => selector(appStore.get())
  );
}

export const hud: HudState = {
  health: 100,
  oxygen: 100,
  fuel: 100,
  gravity: 1,
  objective: '',
  hint: '',
  prompt: null,
  sticky: false,
  jet: false,
  o2Refill: false,
};

const hudListeners = new Set<() => void>();
let hudSnapshot: HudState = { ...hud };

export function setHud(partial: Partial<HudState>) {
  let changed = false;
  for (const key of Object.keys(partial) as (keyof HudState)[]) {
    if (hud[key] !== partial[key]) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (hud as any)[key] = partial[key];
      changed = true;
    }
  }
  if (changed) {
    hudSnapshot = { ...hud };
    hudListeners.forEach((l) => l());
  }
}

export function useHud(): HudState {
  return useSyncExternalStore(
    (listener) => {
      hudListeners.add(listener);
      return () => {
        hudListeners.delete(listener);
      };
    },
    () => hudSnapshot,
    () => hudSnapshot
  );
}

export interface OverlayState {
  label: string | null;
  action: (() => void) | null;
}

const overlayListeners = new Set<() => void>();
let overlaySnapshot: OverlayState = { label: null, action: null };

/** A single big tappable action for the current scene (retry, etc). Touch-first. */
export function setOverlay(next: OverlayState) {
  overlaySnapshot = next;
  overlayListeners.forEach((l) => l());
}

export function useOverlay(): OverlayState {
  return useSyncExternalStore(
    (listener) => {
      overlayListeners.add(listener);
      return () => {
        overlayListeners.delete(listener);
      };
    },
    () => overlaySnapshot,
    () => overlaySnapshot
  );
}
