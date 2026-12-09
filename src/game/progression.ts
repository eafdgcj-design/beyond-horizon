import { useSyncExternalStore } from 'react';

export type UpgradeId = 'speed' | 'fuel' | 'oxygen' | 'armor';

export interface Upgrades {
  speed: number;
  fuel: number;
  oxygen: number;
  armor: number;
}

interface ProgressState {
  credits: number;
  upgrades: Upgrades;
}

const KEY = 'bh.upgrades.v1';
const MAX_LEVEL = 5;

const emptyUpgrades: Upgrades = { speed: 0, fuel: 0, oxygen: 0, armor: 0 };

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressState>;
      return {
        credits: typeof parsed.credits === 'number' ? parsed.credits : 0,
        upgrades: { ...emptyUpgrades, ...(parsed.upgrades ?? {}) },
      };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { credits: 0, upgrades: { ...emptyUpgrades } };
}

let state: ProgressState = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
}

function emit() {
  persist();
  listeners.forEach((l) => l());
}

export function useProgression(): ProgressState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => state,
    () => state
  );
}

export function addCredits(amount: number) {
  if (amount === 0) return;
  state = { ...state, credits: Math.max(0, state.credits + amount) };
  emit();
}

export function upgradeCost(id: UpgradeId): number {
  const level = state.upgrades[id];
  return 60 + level * 45;
}

export function buyUpgrade(id: UpgradeId): boolean {
  const level = state.upgrades[id];
  if (level >= MAX_LEVEL) return false;
  const cost = upgradeCost(id);
  if (state.credits < cost) return false;
  state = {
    credits: state.credits - cost,
    upgrades: { ...state.upgrades, [id]: level + 1 },
  };
  emit();
  return true;
}

export interface DerivedStats {
  maxHealth: number;
  maxOxygen: number;
  maxFuel: number;
  speedMult: number;
  damageMult: number;
}

/** Suit and ship upgrades turned into real numbers the physics uses. */
export function playerStats(): DerivedStats {
  const u = state.upgrades;
  return {
    maxHealth: 100,
    maxOxygen: 100 + u.oxygen * 22,
    maxFuel: 100 + u.fuel * 20,
    speedMult: 1 + u.speed * 0.07,
    damageMult: Math.max(0.4, 1 - u.armor * 0.12),
  };
}

export const UPGRADE_INFO: { id: UpgradeId; title: string; desc: string }[] = [
  { id: 'speed', title: 'سرعة الحركة', desc: 'سرعة المشي والجري +7% لكل مستوى' },
  { id: 'fuel', title: 'سعة الوقود', desc: 'وقود الدفع النفاث +20 لكل مستوى' },
  { id: 'oxygen', title: 'سعة الأكسجين', desc: 'أكسجين البدلة +22 لكل مستوى' },
  { id: 'armor', title: 'تدريع البدلة', desc: 'الضرر الواقع أقل 12% لكل مستوى' },
];

export { MAX_LEVEL };
