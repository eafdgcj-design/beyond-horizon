import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  text: string;
  tone: 'reward' | 'danger';
}

let items: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

/** Short floating feedback: "+15" on a reward, "-18" on damage. */
export function pushToast(text: string, tone: Toast['tone'] = 'reward', duration = 1400) {
  const id = nextId++;
  items = [...items, { id, text, tone }].slice(-4);
  emit();
  window.setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, duration);
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => items,
    () => items
  );
}
