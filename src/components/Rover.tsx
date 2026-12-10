import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { clamp, damp } from '../systems/physics';
import { input, moveVector } from '../systems/input';
import { audio } from '../systems/audio';

export interface RoverHandle {
  position: THREE.Vector3;
  speed: number;
}

const TRACK_LIMIT = 96;
const MAX_FORWARD = 19;
const MAX_REVERSE = -6;
const ACCEL = 11;
const DRAG = 0.9;

/**
 * Surface rover: park it, mount it, drive it. Heavier and faster than walking,
 * with its own chase camera and a real turning radius feel.
 */
export function Rover({
  spawn,
  floor,
  mounted,
  gravity = 1,
  tracks = false,
  onUpdate,
}: {
  spawn: [number, number, number];
  floor: (x: number, z: number) => number;
  mounted: boolean;
  /** Local gravity: lighter worlds make the suspension bounce more. */
  gravity?: number;
  /** Leave tyre tracks in the ground (snow worlds). */
  tracks?: boolean;
  onUpdate: (state: RoverHandle) => void;
}) {
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Mesh[]>([]);
  const body = useRef<THREE.Group>(null);
  const state = useMemo(
    () => ({
      pos: new THREE.Vector3(spawn[0], floor(spawn[0], spawn[2]), spawn[2]),
      heading: Math.PI,
      speed: 0,
      roll: 0,
      bob: 0,
    }),
    // spawn/floor are stable for the lifetime of one world
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const trackMesh = useRef<THREE.InstancedMesh>(null);
  const trackIdx = useRef(0);
  const lastTrack = useRef(new THREE.Vector3(1e9, 0, 0));
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bounce = 0.028 + Math.max(0, 1.35 - gravity) * 0.1;
  const camInit = useRef(false);
  const tmp = useMemo(() => ({ fwd: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3() }), []);

  useEffect(() => {
    onUpdate({ position: state.pos, speed: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const mv = mounted ? moveVector() : { x: 0, y: 0 };
    const braking = mounted && input.sprint;

    if (mounted) {
      const throttle = clamp(mv.y, -1, 1);
      if (braking) {
        state.speed = damp(state.speed, 0, 6, dt);
      } else {
        state.speed = damp(state.speed, throttle * (throttle >= 0 ? MAX_FORWARD : -MAX_REVERSE), 2.4, dt);
      }
      // speed-scaled steering: the rover has weight, it doesn't pivot on the spot
      const grip = clamp(Math.abs(state.speed) / 6, 0, 1);
      state.heading -= mv.x * 1.9 * dt * grip * Math.sign(state.speed || 1);
      state.roll = damp(state.roll, -mv.x * 0.14 * grip, 5, dt);
    } else {
      state.speed = damp(state.speed, 0, 8, dt);
      state.roll = damp(state.roll, 0, 5, dt);
    }

    state.speed -= state.speed * DRAG * dt * 0.14;
    tmp.fwd.set(Math.sin(state.heading), 0, Math.cos(state.heading));
    state.pos.addScaledVector(tmp.fwd, state.speed * dt);

    const groundY = floor(state.pos.x, state.pos.z);
    state.pos.y = damp(state.pos.y, groundY, 14, dt);
    state.bob += Math.abs(state.speed) * dt * 2.4;

    if (group.current) {
      group.current.position.set(state.pos.x, state.pos.y + Math.sin(state.bob) * bounce, state.pos.z);
      group.current.rotation.set(0, state.heading, state.roll);
    }
    if (body.current) body.current.rotation.x = clamp(state.speed / MAX_FORWARD, -1, 1) * 0.06;
    for (const w of wheels.current) {
      if (w) w.rotation.x += state.speed * dt * 2.2;
    }

    if (mounted) {
      audio.setJet(Math.abs(state.speed) > 2);
      const cam = camera as THREE.PerspectiveCamera;
      const wantFov = cam.aspect < 1 ? 82 : 66;
      if (Math.abs(cam.fov - wantFov) > 0.4) {
        cam.fov = wantFov;
        cam.updateProjectionMatrix();
      }
      tmp.target
        .copy(state.pos)
        .addScaledVector(tmp.fwd, -7.4)
        .add(new THREE.Vector3(0, 3.5, 0));
      tmp.target.y = Math.max(tmp.target.y, floor(tmp.target.x, tmp.target.z) + 1.2);
      if (!camInit.current) {
        camPos.copy(tmp.target);
        camInit.current = true;
      } else {
        camPos.lerp(tmp.target, 1 - Math.exp(-8 * dt));
      }
      camera.position.copy(camPos);
      tmp.look.copy(state.pos).addScaledVector(tmp.fwd, 5).add(new THREE.Vector3(0, 1.2, 0));
      camera.lookAt(tmp.look);
    } else {
      camInit.current = false;
    }

    // Tyre tracks: two flat quads dropped behind the wheels while rolling.
    if (tracks && trackMesh.current && Math.abs(state.speed) > 1.2) {
      const gap = Math.hypot(state.pos.x - lastTrack.current.x, state.pos.z - lastTrack.current.z);
      if (gap > 0.9) {
        lastTrack.current.set(state.pos.x, 0, state.pos.z);
        const rx = Math.cos(state.heading);
        const rz = -Math.sin(state.heading);
        for (const side of [1, -1]) {
          const tx = state.pos.x + rx * 0.95 * side;
          const tz = state.pos.z + rz * 0.95 * side;
          dummy.position.set(tx, floor(tx, tz) + 0.09, tz);
          dummy.rotation.set(-Math.PI / 2, 0, -state.heading);
          dummy.scale.set(0.46, 0.85, 1);
          dummy.updateMatrix();
          trackMesh.current.setMatrixAt(trackIdx.current % TRACK_LIMIT, dummy.matrix);
          trackIdx.current += 1;
        }
        trackMesh.current.count = Math.min(TRACK_LIMIT, trackIdx.current);
        trackMesh.current.instanceMatrix.needsUpdate = true;
        (window as unknown as Record<string, unknown>).__bhTracks = trackIdx.current;
        (window as unknown as Record<string, unknown>).__bhTrackProbe = () => {
          const mesh = trackMesh.current;
          if (!mesh) return null;
          const m = new THREE.Matrix4();
          mesh.getMatrixAt(Math.max(0, trackIdx.current - 1), m);
          const p = new THREE.Vector3().setFromMatrixPosition(m);
          return {
            count: mesh.count,
            visible: mesh.visible,
            x: +p.x.toFixed(2),
            y: +p.y.toFixed(2),
            z: +p.z.toFixed(2),
            ground: +floor(p.x, p.z).toFixed(2),
            parentVisible: !!mesh.parent?.visible,
          };
        };
      }
    }

    onUpdate({ position: state.pos, speed: state.speed });
  });

  const wheel = (x: number, z: number) => (
    <mesh
      ref={(m) => {
        if (m) wheels.current[wheelIndex(x, z)] = m;
      }}
      position={[x, 0.34, z]}
      rotation={[0, 0, Math.PI / 2]}
      castShadow
    >
      <cylinderGeometry args={[0.5, 0.5, 0.36, 12]} />
      <meshStandardMaterial color="#1d2430" roughness={0.85} />
    </mesh>
  );

  return (
    <>
      {/* world-space: the quads must not inherit the rover's transform */}
      <instancedMesh ref={trackMesh} args={[undefined, undefined, TRACK_LIMIT]} frustumCulled={false} count={0}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#2b4351" transparent opacity={0.62} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
    <group ref={group}>
      <group ref={body}>
        {/* chassis */}
        <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 0.55, 4.1]} />
          <meshStandardMaterial color="#8d99a8" metalness={0.5} roughness={0.45} />
        </mesh>
        {/* cabin */}
        <mesh position={[0, 1.25, -0.35]} castShadow>
          <boxGeometry args={[1.9, 0.85, 1.7]} />
          <meshStandardMaterial color="#5f6b7a" metalness={0.45} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.3, 0.55]} castShadow>
          <boxGeometry args={[1.65, 0.6, 0.1]} />
          <meshStandardMaterial color="#123246" emissive="#2f8fc4" emissiveIntensity={0.9} roughness={0.2} metalness={0.4} />
        </mesh>
        {/* cargo bed */}
        <mesh position={[0, 0.95, 1.5]} castShadow>
          <boxGeometry args={[2.0, 0.5, 1.2]} />
          <meshStandardMaterial color="#6d7887" roughness={0.7} metalness={0.35} />
        </mesh>
        {/* lamps */}
        <mesh position={[0.7, 1.0, -2.05]}>
          <boxGeometry args={[0.32, 0.22, 0.1]} />
          <meshStandardMaterial color="#ffe9b0" emissive="#ffd27a" emissiveIntensity={2.2} />
        </mesh>
        <mesh position={[-0.7, 1.0, -2.05]}>
          <boxGeometry args={[0.32, 0.22, 0.1]} />
          <meshStandardMaterial color="#ffe9b0" emissive="#ffd27a" emissiveIntensity={2.2} />
        </mesh>
        <spotLight position={[0, 1.1, -2.2]} target-position={[0, 0, -14]} angle={0.6} penumbra={0.5} intensity={22} distance={34} color="#ffe6b8" />
      </group>
      {wheel(0.95, -1.3)}
      {wheel(-0.95, -1.3)}
      {wheel(0.95, 1.35)}
      {wheel(-0.95, 1.35)}
    </group>
    </>
  );
}

function wheelIndex(x: number, z: number) {
  return (x > 0 ? 0 : 1) + (z > 0 ? 2 : 0);
}
