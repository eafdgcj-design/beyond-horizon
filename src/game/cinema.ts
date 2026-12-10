/**
 * Short scripted camera moves (arrival sweeps). Timing lives in this module
 * and is debounced, so a scene that re-renders or re-mounts can neither restart
 * the move nor freeze the camera halfway.
 */
let startAt = 0;
let duration = 1;
let lastRequest = -1e9;

export function requestCinema(seconds: number) {
  const now = performance.now();
  if (now - lastRequest < 4000) return;
  lastRequest = now;
  startAt = now;
  duration = seconds;
}

/** 0 → just started, 1 → done, null → nothing running. */
export function cinemaProgress(): number | null {
  if (!startAt) return null;
  // Watchdog: the walker's camera is locked while this runs, so a stuck timer
  // must never outlive the move itself.
  if (performance.now() - startAt > duration * 1000 + 1200) {
    startAt = 0;
    return null;
  }
  const p = (performance.now() - startAt) / (duration * 1000);
  if (p >= 1) {
    startAt = 0;
    return null;
  }
  return Math.max(0, p);
}

export function cinemaRunning(): boolean {
  return cinemaProgress() !== null;
}

export function cancelCinema() {
  startAt = 0;
}
