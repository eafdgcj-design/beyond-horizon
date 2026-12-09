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
  const startedAt = useRef(0);
  const lastPulse = useRef(0);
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
    const now = performance.now();
    // the animation starts on the first frame that sees the new pulse, so a
    // stalled frame (slow device, background tab) can never eat the whole wave
    if (pulseAt > 0 && pulseAt !== lastPulse.current) {
      lastPulse.current = pulseAt;
      startedAt.current = now;
    }
    const hold = (window as any).__bhScanHold as number | null | undefined;
    const t = typeof hold === 'number' ? hold : (now - startedAt.current) / 1000;
    const live = typeof hold === 'number' || (pulseAt > 0 && t < SCAN_HIGHLIGHT_MS / 1000);
    const grow = Math.min(1, t / 2.2);
    for (const m of [ring.current, ring2.current]) {
      if (!m) continue;
      m.visible = live && grow < 1;
      const s = 1 + grow * SCAN_RANGE;
      m.scale.set(s, m === ring2.current ? 1 : s, s);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = live ? Math.max(0, (m === ring2.current ? 0.55 : 0.95) * (1 - grow * grow)) : 0;
    }
    (window as any).__bhScanDebug = { live, grow, ringVis: ring.current?.visible ?? null, op: (ring.current?.material as any)?.opacity ?? null, gp: group.current ? [group.current.position.x, group.current.position.y, group.current.position.z] : null, t };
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
        <ringGeometry args={[0.955, 1, 72]} />
        <meshBasicMaterial
          color="#d6feff"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={ring2} position={[0, 0.75, 0]}>
        <cylinderGeometry args={[1, 1, 1.5, 64, 1, true]} />
        <meshBasicMaterial
          color="#7fe9ff"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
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
