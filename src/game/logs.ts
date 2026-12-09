import { useSyncExternalStore } from 'react';
import { MISSION_LOGS, type MissionLog } from '../world/story';

const KEY = 'bh.logs.v1';

function load(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch {
    /* ignore */
  }
  return [];
}

let readIds: string[] = load();
let open: MissionLog | null = null;
const listeners = new Set<() => void>();
let snapshot: { read: string[]; open: MissionLog | null } = { read: readIds, open };

function emit() {
  snapshot = { read: readIds, open };
  listeners.forEach((l) => l());
}

export function useLogs() {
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

export function isLogRead(id: string) {
  return readIds.includes(id);
}

export function openLog(log: MissionLog) {
  open = log;
  if (!readIds.includes(log.id)) {
    readIds = [...readIds, log.id];
    try {
      localStorage.setItem(KEY, JSON.stringify(readIds));
    } catch {
      /* storage blocked */
    }
  }
  emit();
}

export function closeLog() {
  open = null;
  emit();
}

/** How many logs of this world have been found. */
export function logsFound(worldId: number) {
  const all = MISSION_LOGS[worldId] ?? [];
  return { found: all.filter((l) => readIds.includes(l.id)).length, total: all.length };
}
