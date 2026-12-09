import { useSyncExternalStore } from 'react';

export interface ShipState {
  hull: number;
  fuel: number;
  crew: number;
  landings: number;
}

const KEY = 'bh.ship.v1';

const initial: ShipState = { hull: 100, fuel: 100, crew: 3, landings: 0 };

function load(): ShipState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...initial, ...(JSON.parse(raw) as Partial<ShipState>) };
  } catch {
    /* ignore corrupt storage */
  }
  return { ...initial };
}

let state: ShipState = load();
const listeners = new Set<() => void>();

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
}

export function useShip(): ShipState {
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

export const REPAIR_COST = 25;
export const REFUEL_COST = 20;

/** Fuel a landing on this world costs, scaled by how far out it is. */
export function landingFuelCost(distance: number): number {
  return Math.round(10 + distance / 45);
}

export function canLand(distance: number): boolean {
  return state.fuel >= landingFuelCost(distance) && state.hull > 0;
}

/** Spend the fuel for a landing; returns false when the ship can't make it. */
export function spendLandingFuel(distance: number): boolean {
  const cost = landingFuelCost(distance);
  if (state.fuel < cost || state.hull <= 0) return false;
  state = { ...state, fuel: state.fuel - cost, landings: state.landings + 1 };
  emit();
  return true;
}

export function wearHull(amount: number) {
  state = { ...state, hull: Math.max(0, state.hull - amount) };
  emit();
}

export function repairShip(): boolean {
  if (state.hull >= 100) return false;
  state = { ...state, hull: Math.min(100, state.hull + 30) };
  emit();
  return true;
}

export function refuelShip(): boolean {
  if (state.fuel >= 100) return false;
  state = { ...state, fuel: Math.min(100, state.fuel + 40) };
  emit();
  return true;
}

export function resetShip() {
  state = { ...initial };
  emit();
}
