import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export type PickupKind = 'oxygen' | 'fuel' | 'repair' | 'scrap' | 'coin';

export interface PickupSpot {
  kind: PickupKind;
  x: number;
  z: number;
  y?: number;
}

const LOOK: Record<PickupKind, { color: string; emissive: string; label: string }> = {
  oxygen: { color: '#9ad9ff', emissive: '#4fb3ff', label: 'أكسجين' },
  fuel: { color: '#ffd08a', emissive: '#ff9a3c', label: 'وقود' },
  repair: { color: '#b6ffcf', emissive: '#37e0a2', label: 'قطعة غيار' },
  scrap: { color: '#e8e2c8', emissive: '#b9a86a', label: 'خردة' },
  coin: { color: '#ffe9a3', emissive: '#ffc93c', label: 'عملة' },
};

function Pickup({
  position,
  kind,
  taken,
}: {
  position: THREE.Vector3;
  kind: PickupKind;
  taken: boolean;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const look = LOOK[kind];
  useFrame((state) => {
    if (!mesh.current || taken) return;
    const t = state.clock.elapsedTime;
    mesh.current.rotation.y = t * 1.6;
    mesh.current.position.y = position.y + 1.05 + Math.sin(t * 2.2 + position.x) * 0.14;
  });
  if (taken) return null;
  return (
    <group>
      <mesh ref={mesh} position={[position.x, position.y + 1.05, position.z]}>
        {kind === 'coin' ? (
          <torusGeometry args={[0.38, 0.13, 8, 18]} />
        ) : kind === 'scrap' ? (
          <boxGeometry args={[0.55, 0.55, 0.55]} />
        ) : kind === 'repair' ? (
          <tetrahedronGeometry args={[0.5, 0]} />
        ) : (
          <octahedronGeometry args={[0.45, 0]} />
        )}
        <meshStandardMaterial color={look.color} emissive={look.emissive} emissiveIntensity={2.2} />
      </mesh>
      <pointLight color={look.emissive} intensity={2.6} distance={9} position={[position.x, position.y + 1.1, position.z]} />
    </group>
  );
}

/**
 * Scattered field pickups. Every one has a use: oxygen and fuel refill the suit,
 * spare parts heal, and scrap turns into shop currency.
 */
export function Pickups({
  spots,
  playerPosition,
  onCollect,
  height,
}: {
  spots: PickupSpot[];
  playerPosition: THREE.Vector3;
  onCollect: (kind: PickupKind) => void;
  height: (x: number, z: number) => number;
}) {
  const [taken, setTaken] = useState<boolean[]>(() => spots.map(() => false));
  const cool = useRef(0);
  const positions = useMemo(
    () => spots.map((s) => new THREE.Vector3(s.x, s.y ?? height(s.x, s.z), s.z)),
    [height, spots]
  );

  useFrame((_, delta) => {
    cool.current = Math.max(0, cool.current - Math.min(delta, 0.05));
    if (cool.current > 0) return;
    for (let i = 0; i < positions.length; i += 1) {
      if (taken[i]) continue;
      const p = positions[i];
      const dx = p.x - playerPosition.x;
      const dz = p.z - playerPosition.z;
      const dy = p.y - playerPosition.y;
      if (dx * dx + dz * dz < 2.4 * 2.4 && Math.abs(dy) < 4) {
        cool.current = 0.35;
        setTaken((prev) => {
          const next = [...prev];
          next[i] = true;
          return next;
        });
        onCollect(spots[i].kind);
        return;
      }
    }
  });

  return (
    <group>
      {positions.map((p, i) => (
        <Pickup key={i} position={p} kind={spots[i].kind} taken={taken[i]} />
      ))}
    </group>
  );
}

export const PICKUP_LABEL: Record<PickupKind, string> = {
  oxygen: LOOK.oxygen.label,
  fuel: LOOK.fuel.label,
  repair: LOOK.repair.label,
  scrap: LOOK.scrap.label,
  coin: LOOK.coin.label,
};
