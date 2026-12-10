import { useSyncExternalStore } from 'react';

export interface RadioLine {
  text: string;
  tag?: string;
  ms?: number;
}

let lines: RadioLine[] = [];
let index = -1;
let snapshot: RadioLine | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function radioSay(next: RadioLine[]) {
  lines = next;
  index = next.length > 0 ? 0 : -1;
  snapshot = index >= 0 ? next[0] : null;
  emit();
}

export function radioNext() {
  if (index < 0) return false;
  index += 1;
  snapshot = index < lines.length ? lines[index] : null;
  if (!snapshot) index = -1;
  emit();
  return Boolean(snapshot);
}

export function radioClear() {
  lines = [];
  index = -1;
  snapshot = null;
  emit();
}

export function useRadio(): RadioLine | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => snapshot,
    () => snapshot
  );
}
