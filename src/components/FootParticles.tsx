import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export interface StepBurstHandle {
  push: (x: number, y: number, z: number, color: string) => void;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  color: string;
}

const COUNT = 30;

/**
 * Surface kicks: a few grains of water / snow / dust thrown up on each step.
 * Fixed-size pool, no allocation per frame.
 */
export const FootParticles = forwardRef<StepBurstHandle, { none?: never }>(function FootParticles(_, ref) {
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const pool = useMemo<Particle[]>(
    () =>
      Array.from({ length: COUNT }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, color: '#ffffff' })),
    []
  );
  const cursor = useRef(0);

  useImperativeHandle(
    ref,
    () => ({
      push(x, y, z, color) {
        for (let i = 0; i < 5; i += 1) {
          const p = pool[cursor.current % COUNT];
          cursor.current += 1;
          const a = Math.random() * Math.PI * 2;
          const speed = 0.5 + Math.random() * 1.3;
          p.x = x + Math.cos(a) * 0.22;
          p.y = y + 0.1;
          p.z = z + Math.sin(a) * 0.22;
          p.vx = Math.cos(a) * speed;
          p.vz = Math.sin(a) * speed;
          p.vy = 0.9 + Math.random() * 1.4;
          p.life = 0.7 + Math.random() * 0.45;
          p.color = color;
        }
      },
    }),
    [pool]
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < COUNT; i += 1) {
      const m = meshes.current[i];
      if (!m) continue;
      const p = pool[i];
      if (p.life <= 0) {
        if (m.visible) m.visible = false;
        continue;
      }
      p.life -= dt;
      p.vy -= 8.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      m.visible = p.life > 0;
      m.position.set(p.x, p.y, p.z);
      m.scale.setScalar(0.13 + (0.85 - Math.max(0, p.life)) * 0.2);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, Math.min(1, p.life * 1.9));
      mat.color.set(p.color);
    }
  });

  return (
    <>
      {pool.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            meshes.current[i] = m;
          }}
          visible={false}
          frustumCulled={false}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
});
