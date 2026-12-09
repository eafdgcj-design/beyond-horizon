import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clamp, damp } from '../systems/physics';
import { consumeLook, input, moveVector } from '../systems/input';
import { appStore } from '../game/state';
import { audio } from '../systems/audio';

export interface ShipHandle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  speed: number;
}

interface ShipProps {
  onUpdate?: (state: ShipHandle) => void;
  /** Docking assist: gentle tractor glide toward the port when the pilot is lined up. */
  assist?: { target: THREE.Vector3; active: boolean };
}

const MAX_SPEED = 34;
const BOOST_SPEED = 58;

/** Ranger spacecraft: arcade 6-DOF flight for the orbit and wormhole chapters. */
export function Ship({ onUpdate, assist }: ShipProps) {
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const engines = useRef<THREE.Group>(null);
  const state = useMemo(
    () => ({
      position: new THREE.Vector3(0, 0, 40),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      yaw: 0,
      pitch: 0,
      roll: 0,
      speed: 0,
    }),
    []
  );
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__bhShipWarp = (x: number, y: number, z: number) => {
      state.position.set(x, y, z);
      state.velocity.set(0, 0, 0);
      state.speed = 0;
    };
  }, [state]);

  const camPos = useMemo(() => new THREE.Vector3(0, 3, 52), []);
  const camInit = useRef(false);
  const tmp = useMemo(
    () => ({ forward: new THREE.Vector3(), up: new THREE.Vector3(), euler: new THREE.Euler(), q: new THREE.Quaternion() }),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const cam = camera as THREE.PerspectiveCamera;
    const wantFov = cam.aspect < 1 ? 84 : 62;
    if (Math.abs(cam.fov - wantFov) > 0.4) {
      cam.fov = wantFov;
      cam.updateProjectionMatrix();
    }
    const sens = appStore.get().settings.lookSensitivity;
    const look = consumeLook();

    state.yaw -= look.dx * 0.0022 * sens;
    state.pitch = clamp(state.pitch - look.dy * 0.0022 * sens, -1.2, 1.2);
    state.roll = damp(state.roll, -look.dx * 0.012, 6, dt);

    const mv = moveVector();
    const boosting = input.jumpHeld;
    const braking = input.sprint;
    // The thrust button alone flies the ship forward, so touch players never need the stick.
    const throttle = clamp(Math.max(mv.y, boosting ? 1 : 0), 0, 1);
    const targetSpeed = braking ? 0 : (boosting ? BOOST_SPEED : MAX_SPEED) * throttle;
    state.speed = damp(state.speed, targetSpeed, braking ? 5 : boosting ? 3.2 : 2.2, dt);

    tmp.euler.set(state.pitch, state.yaw, state.roll, 'YXZ');
    state.quaternion.setFromEuler(tmp.euler);
    tmp.forward.set(0, 0, -1).applyQuaternion(state.quaternion);
    tmp.up.set(0, 1, 0).applyQuaternion(state.quaternion);

    // arcade inertia: mostly along the nose, with a little drift
    state.velocity.lerp(tmp.forward.clone().multiplyScalar(state.speed), 1 - Math.exp(-4.2 * dt));
    // side thrusters from the joystick X axis
    if (Math.abs(mv.x) > 0.2) {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(state.quaternion);
      state.velocity.addScaledVector(right, mv.x * 9 * dt);
    }
    state.position.addScaledVector(state.velocity, dt);

    // Docking assist: once the pilot is lined up and close, glide in slowly and hold.
    if (assist?.active) {
      const toPort = assist.target.clone().sub(state.position);
      const gap = toPort.length();
      if (gap > 0.2) {
        toPort.normalize();
        const glide = Math.min(2.8, Math.max(0.9, gap * 0.32));
        state.velocity.lerp(toPort.multiplyScalar(glide), 1 - Math.exp(-2.2 * dt));
        state.speed = state.velocity.length();
      }
    }

    if (group.current) {
      group.current.position.copy(state.position);
      group.current.quaternion.copy(state.quaternion);
      if (engines.current) {
        const flare = 0.55 + (state.speed / BOOST_SPEED) * 1.9;
        engines.current.scale.set(1, 1, flare);
        engines.current.visible = state.speed > 0.4;
      }
    }

    const back = tmp.forward.clone().multiplyScalar(-1);
    const desired = state.position.clone().addScaledVector(back, 12).addScaledVector(tmp.up, 3.4);
    if (!camInit.current) {
      camPos.copy(desired);
      camInit.current = true;
    } else {
      camPos.lerp(desired, 1 - Math.exp(-6 * dt));
    }
    camera.position.copy(camPos);
    camera.lookAt(state.position.clone().addScaledVector(tmp.forward, 14));

    audio.setJet(state.speed > 3);

    onUpdate?.({
      position: state.position,
      velocity: state.velocity,
      quaternion: state.quaternion,
      speed: state.speed,
    });

  });

  return (
    <group ref={group} position={state.position}>
      <mesh castShadow>
        <capsuleGeometry args={[0.85, 3.4, 6, 14]} />
        <meshStandardMaterial color="#cdd6e2" roughness={0.35} metalness={0.75} />
      </mesh>
      <mesh position={[0, 0.62, 1.1]} castShadow>
        <sphereGeometry args={[0.62, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshStandardMaterial color="#0d2a3d" roughness={0.1} metalness={0.9} emissive="#2a7fa8" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 0, -2.1]} castShadow>
        <coneGeometry args={[0.72, 1.2, 14]} />
        <meshStandardMaterial color="#8f9aa8" roughness={0.5} metalness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.85, -0.15, 0.5]} rotation={[0, side * 0.12, side * -0.06]}>
          <mesh castShadow>
            <boxGeometry args={[2.2, 0.16, 1.9]} />
            <meshStandardMaterial color="#b8c3d1" roughness={0.45} metalness={0.6} />
          </mesh>
          <mesh position={[side * 1.0, 0.16, -0.35]} castShadow>
            <boxGeometry args={[0.28, 0.7, 0.9]} />
            <meshStandardMaterial color="#ff7a1a" roughness={0.5} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.2, -0.9]}>
            <cylinderGeometry args={[0.34, 0.42, 0.9, 12]} />
            <meshStandardMaterial color="#39424f" roughness={0.4} metalness={0.85} />
          </mesh>
        </group>
      ))}
      <group ref={engines} position={[0, 0, 2.35]}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.45, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.34, 2.6, 12, 1, true]} />
            <meshBasicMaterial color="#6fd0ff" transparent opacity={0.55} />
          </mesh>
        ))}
        <pointLight color="#6fd0ff" intensity={2.4} distance={12} position={[0, 0, 1]} />
      </group>
    </group>
  );
}
