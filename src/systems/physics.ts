export const EARTH_G = 9.81;

export const PLAYER = {
  radius: 0.42,
  eyeHeight: 1.62,
  walkSpeed: 4.3,
  runSpeed: 7.6,
  accel: 26,
  airAccel: 9,
  jumpSpeed: 5.0,
  jetAccel: 11.5,
  jetFuelPerSecond: 15,
  maxHealth: 100,
  maxOxygen: 100,
  maxFuel: 100,
};

/** Ground height for the training launch site (matches the rendered terrain). */
export function terrainHeight(x: number, z: number): number {
  const a = Math.sin(x * 0.045) * Math.cos(z * 0.038) * 2.4;
  const b = Math.sin(x * 0.13 + 1.7) * Math.cos(z * 0.11 - 0.6) * 0.75;
  const c = Math.sin((x + z) * 0.022) * 1.6;
  const plateau = Math.exp(-(x * x + z * z) / 1100) * 3.4;
  return a + b + c + plateau;
}

export function gravityAccel(gravityG: number): number {
  return EARTH_G * gravityG;
}

/** Same jump impulse everywhere, so low gravity gives visibly higher jumps. */
export function jumpVelocity(): number {
  return PLAYER.jumpSpeed;
}

export function jetAccel(gravityG: number): number {
  // Thrusters are rated in newtons; a heavier world needs more fuel for the same lift.
  return PLAYER.jetAccel;
}

export function fuelBurnPerSecond(gravityG: number): number {
  return PLAYER.jetFuelPerSecond * (0.55 + gravityG * 0.75);
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
