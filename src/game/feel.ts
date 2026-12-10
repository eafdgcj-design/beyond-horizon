import { useSyncExternalStore } from 'react';

/**
 * Small feel knobs shared between the HUD, the walker and the scenes:
 * the helmet lamp switch and one-shot camera shakes.
 */
const KEY = 'bh.lamp.v1';

function readLamp(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let lampOn = readLamp();
const listeners = new Set<() => void>();
let pendingShake = 0;

export function useLamp(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => lampOn,
    () => lampOn
  );
}

export function lampState(): boolean {
  return lampOn;
}

export function toggleLamp() {
  lampOn = !lampOn;
  try {
    localStorage.setItem(KEY, lampOn ? '1' : '0');
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
}

/** Ask the walker for a camera shake (waves, landings, bumps). */
export function kickShake(amount: number) {
  pendingShake = Math.min(1.1, pendingShake + amount);
}

export function takeShake(): number {
  const v = pendingShake;
  pendingShake = 0;
  return v;
}
