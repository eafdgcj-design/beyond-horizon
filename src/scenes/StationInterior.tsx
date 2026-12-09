import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { addCollider } from '../systems/colliders';
import { pushToast } from '../game/toast';

export type Rect = { x0: number; x1: number; z0: number; z1: number };

/** Walkable rectangles of the station: main corridor, three rooms and the cargo spine. */
export const WALK_RECTS: Rect[] = [
  { x0: -2.6, x1: 2.6, z0: -59.5, z1: -9.5 },
  { x0: -11.5, x1: 2.6, z0: -19.5, z1: -10.5 },
  { x0: -2.6, x1: 11.5, z0: -35.5, z1: -26.5 },
  { x0: -11.5, x1: 2.6, z0: -51.5, z1: -42.5 },
  { x0: -4.1, x1: 4.1, z0: -127.5, z1: -59.5 },
];

function inside(r: Rect, x: number, z: number) {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

/** Keeps the walker inside the station and slides along walls instead of stopping dead. */
export function clampInterior(pos: THREE.Vector3, prev: THREE.Vector3) {
  if (WALK_RECTS.some((r) => inside(r, pos.x, pos.z))) return;
  const keepX = WALK_RECTS.some((r) => inside(r, pos.x, prev.z));
  const keepZ = WALK_RECTS.some((r) => inside(r, prev.x, pos.z));
  if (keepX) pos.z = prev.z;
  else if (keepZ) pos.x = prev.x;
  else pos.set(prev.x, pos.y, prev.z);
}

function Panel({
  from,
  to,
  height = 4.2,
  color = '#46515f',
  collider = true,
}: {
  from: [number, number];
  to: [number, number];
  height?: number;
  color?: string;
  collider?: boolean;
}) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  const midX = (from[0] + to[0]) / 2;
  const midZ = (from[1] + to[1]) / 2;
  const angle = Math.atan2(dx, dz);
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => {
    if (collider && ref.current) addCollider(ref.current);
  }, [collider]);
  return (
    <group>
      <mesh ref={ref} position={[midX, height / 2, midZ]} rotation={[0, angle, 0]}>
        <boxGeometry args={[0.35, height, len]} />
        <meshStandardMaterial color={color} roughness={0.62} metalness={0.55} />
      </mesh>
      <mesh position={[midX, height - 0.18, midZ]} rotation={[0, angle, 0]}>
        <boxGeometry args={[0.1, 0.12, len * 0.94]} />
        <meshStandardMaterial color="#9fd7ff" emissive="#8ecbff" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
}

function Floor({ rect }: { rect: Rect }) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  return (
    <group>
      <mesh position={[(rect.x0 + rect.x1) / 2, -0.1, (rect.z0 + rect.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#586575" roughness={0.85} metalness={0.2} />
      </mesh>
      <mesh position={[(rect.x0 + rect.x1) / 2, 4.25, (rect.z0 + rect.z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#2b3340" roughness={0.9} metalness={0.2} />
      </mesh>
    </group>
  );
}

function Console({
  position,
  fixed,
  color,
  label,
}: {
  position: [number, number, number];
  fixed: boolean;
  color: string;
  label: string;
}) {
  const glow = fixed ? '#3ee0a0' : color;
  const ring = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (ring.current) {
      const t = s.clock.elapsedTime;
      ring.current.scale.setScalar(1 + Math.sin(t * (fixed ? 2 : 6)) * 0.08);
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[1.1, 1.1, 0.8]} />
        <meshStandardMaterial color="#4a5563" roughness={0.5} metalness={0.7} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[1.3, 0.5, 0.3]} />
        <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={fixed ? 1.2 : 2.6} />
      </mesh>
      <mesh ref={ring} position={[0, 1.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.06, 8, 24]} />
        <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={2.2} />
      </mesh>
      <pointLight color={glow} intensity={fixed ? 2 : 5} distance={9} position={[0, 1.5, 0]} />
      <mesh position={[0, 2.2, 0]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.2, 0.35]} />
        <meshBasicMaterial color="#0b0f14" transparent opacity={0.6} />
      </mesh>
      <group position={[0, 2.2, 0.02]}>{/* label kept in HUD, geometry kept simple for phones */}</group>
      <mesh visible={false} name={label} />
    </group>
  );
}

function Vent({ active }: { active: boolean }) {
  const puffs = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = 90;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      arr[i * 3] = (Math.random() - 0.5) * 2.4;
      arr[i * 3 + 1] = Math.random() * 3;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
    }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    if (!puffs.current) return;
    const p = puffs.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 1) {
      let y = p.getY(i) + dt * (active ? 2.4 : 0.2);
      if (y > 3.4) y = 0;
      p.setY(i, y);
    }
    p.needsUpdate = true;
    puffs.current.visible = active;
  });
  return (
    <points ref={puffs} geometry={geo} position={[-9, 0.2, -15]}>
      <pointsMaterial size={0.16} color="#bfe9ff" transparent opacity={0.6} sizeAttenuation />
    </points>
  );
}

export function StationInterior({ repaired }: { repaired: boolean[] }) {
  return (
    <group>
      {WALK_RECTS.map((r, i) => (
        <Floor key={i} rect={r} />
      ))}
      {/* corridor walls with doorway gaps into the three rooms */}
      <Panel from={[-3, -9.5]} to={[-3, -10]} />
      <Panel from={[-3, -20]} to={[-3, -42]} />
      <Panel from={[-3, -52]} to={[-3, -60]} />
      <Panel from={[3, -9.5]} to={[3, -26]} />
      <Panel from={[3, -36]} to={[3, -60]} />
      <Panel from={[-3, -9.5]} to={[3, -9.5]} />
      {/* room A: oxygen leak */}
      <Panel from={[-12, -10]} to={[-12, -20]} />
      <Panel from={[-12, -10]} to={[-3, -10]} />
      <Panel from={[-12, -20]} to={[-3, -20]} />
      {/* room B: antenna */}
      <Panel from={[12, -26]} to={[12, -36]} />
      <Panel from={[3, -26]} to={[12, -26]} />
      <Panel from={[3, -36]} to={[12, -36]} />
      {/* room C: generator */}
      <Panel from={[-12, -42]} to={[-12, -52]} />
      <Panel from={[-12, -42]} to={[-3, -42]} />
      <Panel from={[-12, -52]} to={[-3, -52]} />
      {/* cargo spine */}
      <Panel from={[-4.5, -60]} to={[-4.5, -128]} color="#20262f" />
      <Panel from={[4.5, -60]} to={[4.5, -128]} color="#20262f" />
      <Panel from={[-4.5, -128]} to={[4.5, -128]} color="#20262f" />
      <Panel from={[-4.5, -60]} to={[-3, -60]} color="#20262f" />
      <Panel from={[3, -60]} to={[4.5, -60]} color="#20262f" />

      <Console position={[-9, 0, -15]} fixed={repaired[0]} color="#ff5a4d" label="o2" />
      <Console position={[9, 0, -31]} fixed={repaired[1]} color="#ffb648" label="antenna" />
      <Console position={[-9, 0, -47]} fixed={repaired[2]} color="#ff7ad9" label="generator" />
      <Vent active={!repaired[0]} />

      <ambientLight intensity={1.25} />
      <hemisphereLight args={['#bcdcff', '#2b3340', 1.1]} />
      <pointLight position={[0, 3.4, -12]} intensity={9} distance={26} color="#cfe7ff" />
      <pointLight position={[0, 3.4, -34]} intensity={9} distance={26} color="#cfe7ff" />
      <pointLight position={[0, 3.4, -54]} intensity={9} distance={26} color="#cfe7ff" />
      <pointLight position={[-8, 3.2, -15]} intensity={5} distance={18} color="#ffb3ad" />
      <pointLight position={[8, 3.2, -31]} intensity={5} distance={18} color="#ffe0a8" />
      <pointLight position={[-8, 3.2, -47]} intensity={5} distance={18} color="#ffb6ea" />
    </group>
  );
}

type Hazard = { x: number; z: number; y: number; sx: number; sy: number; sz: number; speed: number; dir: number; spin: number };

export function DebrisSpine({
  active,
  playerPosition,
  onHit,
}: {
  active: boolean;
  playerPosition: THREE.Vector3;
  onHit: (damage: number) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const hazards = useMemo<Hazard[]>(() => {
    const list: Hazard[] = [];
    for (let i = 0; i < 12; i += 1) {
      list.push({
        x: (Math.random() - 0.5) * 7,
        z: -66 - i * 4.6 - Math.random() * 1.8,
        y: 0.9 + Math.random() * 1.9,
        sx: 0.9 + Math.random() * 1.4,
        sy: 0.9 + Math.random() * 1.2,
        sz: 0.9 + Math.random() * 1.4,
        speed: 5 + Math.random() * 6,
        dir: Math.random() > 0.5 ? 1 : -1,
        spin: (Math.random() - 0.5) * 2,
      });
    }
    return list;
  }, []);
  const meshes = useRef<THREE.Mesh[]>([]);
  const cool = useRef(0);

  useFrame((_, dt) => {
    if (!group.current) return;
    group.current.visible = active;
    cool.current = Math.max(0, cool.current - dt);
    meshes.current.forEach((m, i) => {
      const h = hazards[i];
      if (!m) return;
      m.position.x += h.dir * h.speed * dt;
      if (m.position.x > 6) {
        m.position.x = -6;
        m.position.z -= 0.6;
      } else if (m.position.x < -6) {
        m.position.x = 6;
        m.position.z -= 0.6;
      }
      m.rotation.x += h.spin * dt;
      m.rotation.z += h.spin * 0.7 * dt;
      if (!active || cool.current > 0) return;
      const dx = m.position.x - playerPosition.x;
      const dy = m.position.y - (playerPosition.y + 0.9);
      const dz = m.position.z - playerPosition.z;
      if (dx * dx + dy * dy + dz * dz < 2.6 * 2.6) {
        cool.current = 1.6;
        onHit(10);
        pushToast('حطام', 'danger');
      }
    });
  });

  return (
    <group ref={group} visible={false}>
      {hazards.map((h, i) => (
        <mesh
          key={i}
          ref={(m) => {
            if (m) meshes.current[i] = m;
          }}
          position={[h.x, h.y, h.z]}
        >
          <boxGeometry args={[h.sx, h.sy, h.sz]} />
          <meshStandardMaterial color="#5d6874" roughness={0.75} metalness={0.6} />
        </mesh>
      ))}
      <pointLight position={[0, 3, -80]} intensity={7} distance={40} color="#7fb6ff" />
      <pointLight position={[0, 3, -110]} intensity={7} distance={40} color="#7fb6ff" />
    </group>
  );
}
