import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SCAN_HIGHLIGHT_MS, SCAN_RANGE } from '../game/scan';

export interface ScanTarget {
  x: number;
  y: number;
  z: number;
  color: string;
}

/**
 * The scanner's visual answer: a glowing sonar ring running out over the ground
 * plus soft vertical beams over everything it found.
 */
export function ScanPulse({
  targets,
  origin,
  pulseAt,
}: {
  targets: ScanTarget[];
  origin: THREE.Vector3;
  pulseAt: number;
}) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const beams = useRef<THREE.Group>(null);

  const found = useMemo(
    () => targets.filter((t) => Math.hypot(t.x - origin.x, t.z - origin.z) <= SCAN_RANGE),
    // recomputed for every pulse, not every frame
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pulseAt]
  );

  useFrame(() => {
    if (group.current) group.current.position.set(origin.x, origin.y, origin.z);
    const t = (performance.now() - pulseAt) / 1000;
    const live = pulseAt > 0 && t < SCAN_HIGHLIGHT_MS / 1000;
    const grow = Math.min(1, t / 2.2);
    for (const m of [ring.current, ring2.current]) {
      if (!m) continue;
      m.visible = live && grow < 1;
      const s = 1 + grow * SCAN_RANGE;
      m.scale.set(s, m === ring2.current ? 1 : s, s);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = live ? Math.max(0, (m === ring2.current ? 0.8 : 1) * (1 - grow)) : 0;
    }
    if (beams.current) {
      beams.current.visible = live;
      beams.current.children.forEach((child, i) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        const flicker = 0.35 + Math.abs(Math.sin(t * 6 + i)) * 0.5;
        mat.opacity = live ? Math.max(0, flicker * (1 - t / (SCAN_HIGHLIGHT_MS / 1000))) : 0;
      });
    }
  });

  return (
    <group ref={group}>
      <mesh ref={ring} position={[0, 0.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.93, 1, 64]} />
        <meshBasicMaterial color="#e8ffff" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={ring2} position={[0, 4.5, 0]}>
        <cylinderGeometry args={[1, 1, 9, 56, 1, true]} />
        <meshBasicMaterial
          color="#bff4ff"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <group ref={beams}>
        {found.slice(0, 28).map((t, i) => (
          <mesh key={i} position={[t.x - origin.x, t.y + 3 - origin.y, t.z - origin.z]}>
            <cylinderGeometry args={[0.12, 0.12, 6, 6]} />
            <meshBasicMaterial color={t.color} transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
