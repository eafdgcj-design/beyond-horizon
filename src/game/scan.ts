/** Pulse scanner state: one shared cooldown and the moment of the last pulse. */
export const SCAN_COOLDOWN_MS = 7000;
export const SCAN_RANGE = 95;
export const SCAN_HIGHLIGHT_MS = 4200;

export const scan = {
  lastPulse: 0,
  readyAt: 0,
};

export function scanReady(now = performance.now()) {
  return now >= scan.readyAt;
}

export function scanCooldownLeft(now = performance.now()) {
  return Math.max(0, scan.readyAt - now);
}

export function fireScan(now = performance.now()) {
  if (!scanReady(now)) return false;
  scan.lastPulse = now;
  scan.readyAt = now + SCAN_COOLDOWN_MS;
  return true;
}
