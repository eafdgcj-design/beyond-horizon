import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { addCollider } from '../systems/colliders';
import { LANDMARKS, type LandmarkDef } from '../world/landmarks';
import type { SurfaceWorld } from '../scenes/SurfaceScene';

function rng(seed: number) {
  let a = Math.floor(seed * 1000) % 2147483647;
  if (a <= 0) a += 2147483646;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function Monolith({ def, y, world }: { def: LandmarkDef; y: number; world: SurfaceWorld }) {
  const ref = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  useEffect(() => {
    if (ref.current) addCollider(ref.current);
  }, []);
  useFrame((state) => {
    if (glow.current) {
      const m = glow.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 1.6 + Math.sin(state.clock.elapsedTime * 1.4) * 0.5;
    }
  });
  const h = 34 * def.scale;
  return (
    <group position={[def.x, y, def.z]}>
      <mesh ref={ref} position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.5 * def.scale, h, 4.2 * def.scale]} />
        <meshStandardMaterial color="#2b3340" roughness={0.7} metalness={0.35} />
      </mesh>
      <mesh ref={glow} position={[0, h * 0.86, 2.2 * def.scale]}>
        <boxGeometry args={[4.4 * def.scale, 0.5, 0.16]} />
        <meshStandardMaterial color={world.accent} emissive={world.accent} emissiveIntensity={2} />
      </mesh>
      <pointLight position={[0, h * 0.86, 3]} color={world.accent} intensity={18} distance={60} />
    </group>
  );
}

function Arch({ def, y, world }: { def: LandmarkDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]}>
      {[-7 * s, 7 * s].map((sx) => (
        <mesh key={sx} position={[sx, 7 * s, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.6 * s, 4 * s, 15 * s, 7]} />
          <meshStandardMaterial color={world.ground} flatShading roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 15.4 * s, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[2.4 * s, 2.4 * s, 16 * s, 7]} />
        <meshStandardMaterial color={world.ground2} flatShading roughness={0.95} />
      </mesh>
    </group>
  );
}

function Wreck({ def, y, world }: { def: LandmarkDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]} rotation={[0.12, 0.7, 0.34]}>
      <mesh position={[0, 2.2 * s, 0]} castShadow receiveShadow>
        <boxGeometry args={[13 * s, 4.2 * s, 5 * s]} />
        <meshStandardMaterial color="#5c6674" roughness={0.7} metalness={0.45} />
      </mesh>
      <mesh position={[6.4 * s, 1.4 * s, 0]} rotation={[0, 0, -0.5]} castShadow>
        <boxGeometry args={[5 * s, 2.6 * s, 4 * s]} />
        <meshStandardMaterial color="#39424e" roughness={0.8} metalness={0.3} />
      </mesh>
      <mesh position={[-2 * s, 5.1 * s, 0]} castShadow>
        <cylinderGeometry args={[0.5 * s, 0.5 * s, 7 * s, 8]} />
        <meshStandardMaterial color="#8892a0" metalness={0.6} roughness={0.5} />
      </mesh>
      <pointLight position={[0, 3.4 * s, 0]} color="#ff8a4c" intensity={6} distance={26} />
    </group>
  );
}

function Ring({ def, y, world }: { def: LandmarkDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]}>
      <mesh position={[0, 16 * s, 0]} rotation={[0, 0, 0.12]} castShadow receiveShadow>
        <torusGeometry args={[15 * s, 2.4 * s, 8, 22]} />
        <meshStandardMaterial color={world.ground2} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 1.2 * s, 0]} castShadow>
        <cylinderGeometry args={[4 * s, 5 * s, 2.4 * s, 8]} />
        <meshStandardMaterial color={world.ground} roughness={0.95} />
      </mesh>
      <pointLight position={[0, 16 * s, 0]} color={world.accent} intensity={12} distance={70} />
    </group>
  );
}

function Pillars({ def, y, world }: { def: LandmarkDef; y: number; world: SurfaceWorld }) {
  const items = useMemo(() => {
    const r = rng(def.x + def.z + 11);
    const out: { x: number; z: number; h: number }[] = [];
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const rad = 6 + r() * 16;
      out.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, h: 6 + r() * 13 });
    }
    return out;
  }, [def.x, def.z]);
  return (
    <group position={[def.x, y, def.z]}>
      {items.map((it, i) => (
        <mesh key={i} position={[it.x, it.h / 2, it.z]} castShadow receiveShadow>
          <cylinderGeometry args={[1.1 * def.scale, 1.6 * def.scale, it.h, 6]} />
          <meshStandardMaterial color={i % 2 ? world.ground : world.ground2} flatShading roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Scatter({ floor, world }: { floor: (x: number, z: number) => number; world: SurfaceWorld }) {
  const items = useMemo(() => {
    const r = rng(world.seed);
    const out: { x: number; z: number; y: number; scale: number; tall: boolean }[] = [];
    for (let i = 0; i < 96; i += 1) {
      const ang = r() * Math.PI * 2;
      const dist = 14 + r() * (world.size * 0.4);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      out.push({ x, z, y: floor(x, z), scale: 0.6 + r() * 3.2, tall: r() > 0.68 });
    }
    return out;
  }, [floor, world.seed, world.size]);
  return (
    <group>
      {items.map((it, i) => (
        <ScatterRock key={i} {...it} color={i % 3 === 0 ? world.ground2 : world.ground} />
      ))}
    </group>
  );
}

function ScatterRock({
  x,
  z,
  y,
  scale,
  color,
  tall,
}: {
  x: number;
  z: number;
  y: number;
  scale: number;
  color: string;
  tall: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => {
    if (ref.current && scale > 2.2) addCollider(ref.current);
  }, [scale]);
  return (
    <mesh ref={ref} position={[x, y + (tall ? scale * 1.6 : scale * 0.5), z]} castShadow receiveShadow>
      {tall ? (
        <coneGeometry args={[scale * 0.72, scale * 4.2, 6]} />
      ) : (
        <dodecahedronGeometry args={[scale, 0]} />
      )}
      <meshStandardMaterial color={color} roughness={0.9} flatShading />
    </mesh>
  );
}

/** Five readable landmarks plus scattered rock detail for one surface world. */
export function Landmarks({ world, floor }: { world: SurfaceWorld; floor: (x: number, z: number) => number }) {
  const defs = LANDMARKS[world.id] ?? LANDMARKS[1];
  return (
    <group>
      <Scatter floor={floor} world={world} />
      {defs.map((def) => {
        const y = floor(def.x, def.z);
        if (def.kind === 'monolith') return <Monolith key={def.kind} def={def} y={y} world={world} />;
        if (def.kind === 'arch') return <Arch key={def.kind} def={def} y={y} world={world} />;
        if (def.kind === 'wreck') return <Wreck key={def.kind} def={def} y={y} world={world} />;
        if (def.kind === 'ring') return <Ring key={def.kind} def={def} y={y} world={world} />;
        return <Pillars key={def.kind} def={def} y={y} world={world} />;
      })}
    </group>
  );
}
