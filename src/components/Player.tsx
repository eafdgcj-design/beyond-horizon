import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Astronaut, type AstronautHandle } from './Astronaut';
import { colliders } from '../systems/colliders';
import {
  PLAYER,
  clamp,
  damp,
  fuelBurnPerSecond,
  gravityAccel,
  jumpVelocity,
  terrainHeight,
} from '../systems/physics';
import { audio } from '../systems/audio';
import { consumeInteract, consumeLook, input, moveVector } from '../systems/input';
import { appStore, setHud } from '../game/state';
import { telemetry } from '../game/telemetry';
import { addCredits, playerStats } from '../game/progression';
import { pushToast } from '../game/toast';
import { takeShake } from '../game/feel';
import { cinemaRunning } from '../game/cinema';

export interface Interactable {
  position: THREE.Vector3;
  label: string;
  radius?: number;
  onInteract: () => void;
}

interface PlayerProps {
  gravity: number;
  vacuum?: boolean;
  spawn?: [number, number, number];
  interactable?: Interactable | null;
  interactables?: Interactable[];
  /** Ground height for this scene; defaults to the planet terrain. */
  floor?: (x: number, z: number) => number;
  /** Keeps the walker inside a built space (station interiors). */
  clampXZ?: (pos: THREE.Vector3, prev: THREE.Vector3) => void;
  /** What the boots are standing on: drives footstep sound and kicked dust. */
  surface?: 'rock' | 'water' | 'snow' | 'metal';
  /** Fires on every footfall so the scene can kick up particles. */
  onStep?: (pos: THREE.Vector3, speed: number) => void;
  onReady?: (api: {
    position: THREE.Vector3;
    damage: (amount: number) => void;
    teleport: (x: number, z: number) => void;
    refill: () => void;
    drainOxygen: (amount: number) => void;
    refillOxygen: () => void;
    refillFuel: () => void;
    heal: (amount: number) => void;
  }) => void;
}

declare global {
  interface Window {
    __bh?: Record<string, unknown>;
  }
}

const MAX_FRAME_TIME = 0.25;
const FIXED_STEP = 1 / 60;

export function Player({
  gravity,
  vacuum = false,
  spawn = [0, 0, 6],
  interactable,
  interactables,
  floor,
  clampXZ,
  surface = 'rock',
  onStep,
  onReady,
}: PlayerProps) {
  const { camera, gl } = useThree();
  const floorAt = floor ?? terrainHeight;
  const body = useRef<THREE.Group>(null);
  const astronaut = useRef<AstronautHandle>(null);

  const posRef = useRef<THREE.Vector3 | null>(null);
  if (!posRef.current) {
    posRef.current = new THREE.Vector3(spawn[0], floorAt(spawn[0], spawn[2]), spawn[2]);
  }
  const pos = posRef.current;

  const vel = useMemo(() => new THREE.Vector3(), []);
  const grounded = useRef(true);
  const camYaw = useRef(0);
  const camPitch = useRef(0.2);
  const stats = useRef(playerStats());
  const fuel = useRef(stats.current.maxFuel);
  const oxygen = useRef(stats.current.maxOxygen);
  const health = useRef(stats.current.maxHealth);
  const shake = useRef(0);
  const o2Starving = useRef(0);
  const o2Idle = useRef(0);
  const o2Refilling = useRef(false);
  const checkpoint = useRef(new THREE.Vector3(spawn[0], floorAt(spawn[0], spawn[2]), spawn[2]));
  const checkpointTimer = useRef(0);
  const prevJump = useRef(false);
  const jumpHold = useRef(0);
  const facing = useRef(Math.PI);
  const stepAccum = useRef(0);
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const camSmooth = useMemo(() => new THREE.Vector3(), []);
  const camInit = useRef(false);
  const hudTimer = useRef(0);
  const fpsSmooth = useRef(60);
  const sprintingRef = useRef(false);
  const jettingRef = useRef(false);

  const tmpPrev = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(
    () => ({
      forward: new THREE.Vector3(),
      right: new THREE.Vector3(),
      wish: new THREE.Vector3(),
      pivot: new THREE.Vector3(),
      camTarget: new THREE.Vector3(),
      lookAt: new THREE.Vector3(),
      rayDir: new THREE.Vector3(),
      ray: new THREE.Raycaster(),
    }),
    []
  );

  useEffect(() => {
    const api = {
      position: pos,
      damage: (amount: number) => {
        const dealt = Math.max(1, Math.round(amount * stats.current.damageMult));
        health.current = Math.max(0, health.current - dealt);
        shake.current = Math.min(0.55, shake.current + 0.32);
        pushToast('-' + dealt, 'danger');
        audio.rumble();
      },
      refill: () => {
        oxygen.current = stats.current.maxOxygen;
        fuel.current = stats.current.maxFuel;
      },
      drainOxygen: (amount: number) => {
        oxygen.current = Math.max(0, oxygen.current - amount);
      },
      refillOxygen: () => {
        oxygen.current = stats.current.maxOxygen;
      },
      refillFuel: () => {
        fuel.current = stats.current.maxFuel;
      },
      heal: (amount: number) => {
        health.current = Math.min(stats.current.maxHealth, health.current + amount);
      },
      teleport: (x: number, z: number) => {
        pos.set(x, floorAt(x, z) + 0.1, z);
        vel.set(0, 0, 0);
        camInit.current = false;
      },
    };
    onReady?.(api);
    (window as unknown as Record<string, unknown>).__bhTeleport = api.teleport;
  }, [onReady, pos, vel]);

  /** One fixed physics step: movement, gravity, jetpack, ground contact. */
  const stepPhysics = (dt: number) => {
    const mv = moveVector();
    const inputLen = Math.min(1, Math.hypot(mv.x, mv.y));
    tmp.forward.set(-Math.sin(camYaw.current), 0, -Math.cos(camYaw.current));
    tmp.right.set(Math.cos(camYaw.current), 0, -Math.sin(camYaw.current));
    tmp.wish.set(0, 0, 0).addScaledVector(tmp.forward, mv.y).addScaledVector(tmp.right, mv.x);
    if (tmp.wish.lengthSq() > 0.0001) tmp.wish.normalize();

    const sprinting = input.sprint && inputLen > 0.25;
    sprintingRef.current = sprinting;
    const maxSpeed = (sprinting ? PLAYER.runSpeed : PLAYER.walkSpeed) * stats.current.speedMult;
    const targetSpeed = maxSpeed * inputLen;
    const accel = grounded.current ? PLAYER.accel : PLAYER.airAccel;
    vel.x = damp(vel.x, tmp.wish.x * targetSpeed, accel, dt);
    vel.z = damp(vel.z, tmp.wish.z * targetSpeed, accel, dt);

    vel.y -= gravityAccel(gravity) * dt;

    const jumpEdge = input.jumpHeld && !prevJump.current;
    if (jumpEdge && grounded.current) {
      vel.y = jumpVelocity();
      grounded.current = false;
      jumpHold.current = 0;
      telemetry.jumps += 1;
      audio.footstep(0.45);
    }

    if (input.jumpHeld && !grounded.current) jumpHold.current += dt;
    else if (grounded.current) jumpHold.current = 0;

    const jetting = input.jumpHeld && !grounded.current && jumpHold.current > 0.14 && fuel.current > 0.5;
    jettingRef.current = jetting;
    if (jetting) {
      vel.y = Math.min(vel.y + PLAYER.jetAccel * dt, 4.4);
      fuel.current = Math.max(0, fuel.current - fuelBurnPerSecond(gravity) * dt);
      telemetry.jetSeconds += dt;
      shake.current = Math.min(0.3, shake.current + dt * 0.85);
    }
    prevJump.current = input.jumpHeld;

    const prevX = pos.x;
    const prevZ = pos.z;
    const limit = clampXZ ? 1000 : 88;
    pos.x = clamp(pos.x + vel.x * dt, -limit, limit);
    pos.z = clamp(pos.z + vel.z * dt, -limit, limit);
    if (clampXZ) {
      const prevVec = tmpPrev.set(prevX, pos.y, prevZ);
      clampXZ(pos, prevVec);
    }
    pos.y += vel.y * dt;

    const groundY = floorAt(pos.x, pos.z);
    if (pos.y <= groundY) {
      const impact = -vel.y;
      pos.y = groundY;
      if (vel.y < 0) vel.y = 0;
      if (!grounded.current && impact > 5.5) {
        shake.current = Math.min(0.65, shake.current + impact * 0.03);
        audio.thud(Math.min(1, impact / 15));
      }
      grounded.current = true;
    } else if (pos.y - groundY < 0.32 && vel.y <= 0) {
      // Snap down small drops so running downhill stays grounded.
      pos.y = groundY;
      vel.y = 0;
      grounded.current = true;
    } else {
      grounded.current = false;
    }

    if (grounded.current) fuel.current = Math.min(stats.current.maxFuel, fuel.current + 9 * dt);
    if (vacuum) {
      // Slow, forgiving drain: a full tank lasts a whole trip, not a minute.
      const still = grounded.current && Math.hypot(vel.x, vel.z) < 0.6;
      o2Idle.current = still ? o2Idle.current + dt : 0;
      const canRecharge = o2Idle.current > 1.6 && oxygen.current < stats.current.maxOxygen;
      o2Refilling.current = canRecharge;
      if (canRecharge) {
        oxygen.current = Math.min(stats.current.maxOxygen, oxygen.current + 16 * dt);
      } else {
        let drain = 0.34;
        if (sprinting) drain += 0.18;
        if (jetting) drain += 0.3;
        oxygen.current = Math.max(0, oxygen.current - drain * dt);
        if (oxygen.current <= 0) {
          // Running dry never kills: the suit just feels heavy until you stop and breathe.
          o2Starving.current += dt;
          if (o2Starving.current > 9) {
            o2Starving.current = 0;
            pushToast('قف ساكن ٢ ثانية عشان تترمّل', 'danger');
          }
        }
      }
    } else {
      o2Idle.current = 0;
      o2Refilling.current = false;
      oxygen.current = Math.min(stats.current.maxOxygen, oxygen.current + 6 * dt);
    }

    checkpointTimer.current += dt;
    if (grounded.current && health.current > 45 && checkpointTimer.current > 6) {
      checkpointTimer.current = 0;
      checkpoint.current.copy(pos);
    }

    const horizontalSpeed = Math.hypot(vel.x, vel.z);

    if (tmp.wish.lengthSq() > 0.0001 && inputLen > 0.15) {
      const target = Math.atan2(tmp.wish.x, tmp.wish.z);
      let diff = target - facing.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facing.current += diff * Math.min(1, dt * 12);
    }

    if (sprinting && grounded.current) telemetry.sprintDistance += horizontalSpeed * dt;

    if (grounded.current && horizontalSpeed > 0.6) {
      stepAccum.current += horizontalSpeed * dt;
      const stride = surface === 'water' ? 2.05 : surface === 'snow' ? 2.3 : surface === 'metal' ? 1.7 : 1.85;
      if (stepAccum.current > stride) {
        stepAccum.current = 0;
        const power = 0.55 + 0.45 * Math.min(1, horizontalSpeed / PLAYER.runSpeed);
        audio.footstep(power, surface);
        onStepRef.current?.(pos, horizontalSpeed);
      }
    }
  };

  useFrame((_, delta) => {
    const settings = appStore.get().settings;

    const look = consumeLook();
    camYaw.current -= look.dx * 0.0034 * settings.lookSensitivity;
    camPitch.current = clamp(camPitch.current + look.dy * 0.0026 * settings.lookSensitivity, -0.42, 1.02);

    let remaining = Math.min(delta, MAX_FRAME_TIME);
    let guard = 0;
    while (remaining > 0.0001 && guard < 24) {
      const h = Math.min(remaining, FIXED_STEP);
      stepPhysics(h);
      remaining -= h;
      guard += 1;
    }

    if (body.current) {
      body.current.position.copy(pos);
      body.current.rotation.y = facing.current;
    }

    (window as unknown as Record<string, unknown>).__bhCam = {
      yaw: +camYaw.current.toFixed(2),
      facing: +facing.current.toFixed(2),
      moveX: +input.moveX.toFixed(2),
      moveY: +input.moveY.toFixed(2),
      stick: input.stickActive,
      x: +pos.x.toFixed(1),
      z: +pos.z.toFixed(1),
      cam: { x: +camera.position.x.toFixed(1), y: +camera.position.y.toFixed(1), z: +camera.position.z.toFixed(1) },
    };

    if (health.current <= 0) {
      health.current = stats.current.maxHealth;
      oxygen.current = stats.current.maxOxygen;
      fuel.current = stats.current.maxFuel;
      pos.copy(checkpoint.current);
      pos.y = floorAt(pos.x, pos.z) + 0.1;
      pushToast('عدت لآخر نقطة تحقق', 'danger');
      vel.set(0, 0, 0);
      camInit.current = false;
      audio.rumble();
    }

    const horizontalSpeed = Math.hypot(vel.x, vel.z);
    astronaut.current?.animate({
      speed: horizontalSpeed,
      maxSpeed: PLAYER.runSpeed,
      grounded: grounded.current,
      jetting: jettingRef.current,
      dt: Math.min(delta, 0.1),
    });
    audio.setJet(jettingRef.current);

    // Portrait phones need a wider vertical lens so the character and the
    // ground ahead stay readable instead of filling the frame.
    const cam = camera as THREE.PerspectiveCamera;
    const baseFov = cam.aspect < 1 ? 84 : 62;
    const boost = (sprintingRef.current && horizontalSpeed > 2.2 ? 6 : 0) + (jettingRef.current ? 10 : 0);
    const wantFov = baseFov + boost;
    if (Math.abs(cam.fov - wantFov) > 0.25) {
      cam.fov = damp(cam.fov, wantFov, 6, Math.min(delta, 0.1));
      cam.updateProjectionMatrix();
    }

    if (!cinemaRunning()) {
    tmp.pivot.set(pos.x, pos.y + PLAYER.eyeHeight - 0.15, pos.z);
    const cp = Math.cos(camPitch.current);
    const sp = Math.sin(camPitch.current);
    const dist = 5.15;
    tmp.rayDir.set(Math.sin(camYaw.current) * cp, sp, Math.cos(camYaw.current) * cp).normalize();

    let finalDist = dist;
    tmp.ray.set(tmp.pivot, tmp.rayDir);
    tmp.ray.far = dist + 0.8;
    const hits = tmp.ray.intersectObjects(colliders, false);
    const minDist = clampXZ ? 1.3 : 2.0;
    if (hits.length > 0) finalDist = Math.max(minDist, hits[0].distance - 0.35);

    tmp.camTarget.copy(tmp.pivot).addScaledVector(tmp.rayDir, finalDist).addScaledVector(tmp.right, 0.62);
    tmp.camTarget.y = Math.max(tmp.camTarget.y, floorAt(tmp.camTarget.x, tmp.camTarget.z) + 0.75);

    if (!camInit.current) {
      camSmooth.copy(tmp.camTarget);
      camInit.current = true;
    } else {
      camSmooth.lerp(tmp.camTarget, 1 - Math.exp(-14 * Math.min(delta, 0.1)));
    }
    camera.position.copy(camSmooth);
    const kick = takeShake();
    if (kick > 0) shake.current = Math.min(0.75, shake.current + kick);
    if (shake.current > 0.001) {
      shake.current = Math.max(0, shake.current - Math.min(delta, 0.05) * 1.6);
      camera.position.x += (Math.random() - 0.5) * shake.current;
      camera.position.y += (Math.random() - 0.5) * shake.current;
      camera.position.z += (Math.random() - 0.5) * shake.current;
    }
    tmp.lookAt.copy(tmp.pivot).addScaledVector(tmp.right, 0.46).addScaledVector(tmp.forward, 1.25);
    camera.lookAt(tmp.lookAt);
    }

    const pressed = consumeInteract();
    let prompt: string | null = null;
    const list = interactables ?? (interactable ? [interactable] : []);
    if (list.length > 0) {
      let best: Interactable | null = null;
      let bestDist = Infinity;
      for (const item of list) {
        const d = pos.distanceTo(item.position);
        if (d < (item.radius ?? 3.4) && d < bestDist) {
          best = item;
          bestDist = d;
        }
      }
      if (best) {
        prompt = best.label;
        if (pressed) best.onInteract();
      }
    }

    fpsSmooth.current = fpsSmooth.current * 0.9 + (1 / Math.max(delta, 0.0001)) * 0.1;
    hudTimer.current += delta;
    if (hudTimer.current > 0.12) {
      hudTimer.current = 0;
      setHud({
        health: Math.round(health.current),
        oxygen: Math.round(oxygen.current),
        fuel: Math.round(fuel.current),
        gravity,
        prompt,
        jet: jettingRef.current,
        o2Refill: o2Refilling.current,
      });
      window.__bh = {
        pos: { x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2) },
        grounded: grounded.current,
        speed: +horizontalSpeed.toFixed(2),
        fuel: Math.round(fuel.current),
        jet: jettingRef.current,
        sprint: sprintingRef.current,
        sprintDist: Math.round(telemetry.sprintDistance),
        jetSec: +telemetry.jetSeconds.toFixed(2),
        fps: Math.round(fpsSmooth.current),
        calls: gl.info.render.calls,
      };
    }
  });

  return (
    <group ref={body} position={pos}>
      <Astronaut ref={astronaut} />
    </group>
  );
}
