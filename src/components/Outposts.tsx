import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { addCollider } from '../systems/colliders';
import { STRUCTURES, type StructureDef } from '../world/density';
import type { SurfaceWorld } from '../scenes/SurfaceScene';

function Reg({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    if (ref.current) addCollider(ref.current);
  }, []);
  return <group ref={ref}>{children}</group>;
}

function Pod({ def, y }: { def: StructureDef; y: number }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]} rotation={[0, def.rot, 0.18]}>
      <mesh position={[0, 1.5 * s, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[1.6 * s, 2.6 * s, 6, 12]} />
        <meshStandardMaterial color="#c9d3e0" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.5 * s, 1.6 * s]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[1.2 * s, 1.2 * s, 0.2, 12]} />
        <meshStandardMaterial color="#2a3644" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.5 * s, 1.72 * s]}>
        <circleGeometry args={[0.95 * s, 14]} />
        <meshStandardMaterial color="#ff6b4a" emissive="#ff5a2a" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[1.9 * s, 0.35 * s, 0]} rotation={[0, 0, 0.5]} castShadow>
        <boxGeometry args={[2.4 * s, 0.16, 1.1 * s]} />
        <meshStandardMaterial color="#7d8896" metalness={0.6} roughness={0.4} />
      </mesh>
      <pointLight position={[0, 2 * s, 1.9 * s]} color="#ff8a5c" intensity={7} distance={18} />
    </group>
  );
}

function Solar({ def, y, world }: { def: StructureDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]} rotation={[0, def.rot, 0]}>
      <mesh position={[0, 1.6 * s, 0]} castShadow>
        <cylinderGeometry args={[0.22 * s, 0.32 * s, 3.2 * s, 8]} />
        <meshStandardMaterial color="#6f7a88" metalness={0.7} roughness={0.4} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.1 * s, 2.9 * s, 0]} rotation={[0.5, 0, side * 0.25]}>
          <mesh castShadow>
            <boxGeometry args={[3.8 * s, 0.12, 2.2 * s]} />
            <meshStandardMaterial color="#16324f" metalness={0.6} roughness={0.25} emissive={world.accent} emissiveIntensity={0.18} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <boxGeometry args={[3.6 * s, 0.02, 2.0 * s]} />
            <meshStandardMaterial color="#2b5c86" metalness={0.4} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.9 * s, 0.3 * s, 0.8 * s]} rotation={[0.2, 0.6, 0.9]} castShadow>
        <boxGeometry args={[2.6 * s, 0.1, 1.4 * s]} />
        <meshStandardMaterial color="#16324f" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Hull({ def, y, world }: { def: StructureDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]} rotation={[0.14, def.rot, 0.28]}>
      <mesh position={[0, 2.4 * s, 0]} castShadow receiveShadow>
        <boxGeometry args={[16 * s, 5.2 * s, 6 * s]} />
        <meshStandardMaterial color="#4d5866" roughness={0.75} metalness={0.4} />
      </mesh>
      <mesh position={[7.6 * s, 1.4 * s, 0]} rotation={[0, 0, -0.6]} castShadow>
        <boxGeometry args={[6 * s, 3 * s, 4.6 * s]} />
        <meshStandardMaterial color="#39424e" roughness={0.85} metalness={0.3} />
      </mesh>
      <mesh position={[-1 * s, 5.6 * s, 0]} castShadow>
        <cylinderGeometry args={[0.6 * s, 0.6 * s, 8 * s, 8]} />
        <meshStandardMaterial color="#8d97a5" metalness={0.65} roughness={0.45} />
      </mesh>
      {/* open hatch you can walk up to */}
      <mesh position={[0, 1.6 * s, 3.1 * s]} castShadow>
        <boxGeometry args={[3.4 * s, 3.2 * s, 0.3 * s]} />
        <meshStandardMaterial color="#0d1720" emissive={world.accent} emissiveIntensity={0.5} />
      </mesh>
      <pointLight position={[0, 2.4 * s, 4 * s]} color={world.accent} intensity={10} distance={26} />
    </group>
  );
}

function Ridge({ def, y, world }: { def: StructureDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  const rocks = [0, 1, 2, 3, 4, 5];
  return (
    <group position={[def.x, y, def.z]} rotation={[0, def.rot, 0]}>
      {rocks.map((i) => (
        <mesh key={i} position={[(i - 2.5) * 5.5 * s, 3.2 * s + (i % 2) * 1.4 * s, (i % 3) * 1.4 * s]} castShadow receiveShadow>
          <dodecahedronGeometry args={[4.2 * s, 0]} />
          <meshStandardMaterial color={i % 2 ? world.ground : world.ground2} flatShading roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Outpost({ def, y, world }: { def: StructureDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]} rotation={[0, def.rot, 0]}>
      {/* floor */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[13 * s, 0.24, 11 * s]} />
        <meshStandardMaterial color="#5d6875" roughness={0.9} metalness={0.2} />
      </mesh>
      {/* walls with a doorway on the +z side */}
      <Reg>
        <mesh position={[0, 1.7 * s, -5.2 * s]} castShadow receiveShadow>
          <boxGeometry args={[13 * s, 3.4 * s, 0.4 * s]} />
          <meshStandardMaterial color="#6a7583" roughness={0.8} metalness={0.3} />
        </mesh>
        <mesh position={[6.3 * s, 1.7 * s, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4 * s, 3.4 * s, 11 * s]} />
          <meshStandardMaterial color="#6a7583" roughness={0.8} metalness={0.3} />
        </mesh>
        <mesh position={[-6.3 * s, 1.7 * s, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4 * s, 3.4 * s, 11 * s]} />
          <meshStandardMaterial color="#6a7583" roughness={0.8} metalness={0.3} />
        </mesh>
        <mesh position={[-3.4 * s, 1.7 * s, 5.2 * s]} castShadow receiveShadow>
          <boxGeometry args={[6.2 * s, 3.4 * s, 0.4 * s]} />
          <meshStandardMaterial color="#6a7583" roughness={0.8} metalness={0.3} />
        </mesh>
        <mesh position={[3.4 * s, 2.9 * s, 5.2 * s]} castShadow>
          <boxGeometry args={[6.2 * s, 1.0 * s, 0.4 * s]} />
          <meshStandardMaterial color="#6a7583" roughness={0.8} metalness={0.3} />
        </mesh>
      </Reg>
      {/* roof beams */}
      <mesh position={[0, 3.6 * s, 0]} castShadow>
        <boxGeometry args={[13.4 * s, 0.3, 11.4 * s]} />
        <meshStandardMaterial color="#4a5462" roughness={0.8} metalness={0.35} />
      </mesh>
      {/* console inside */}
      <mesh position={[-3 * s, 0.9 * s, -2 * s]} castShadow>
        <boxGeometry args={[1.8 * s, 1.3 * s, 0.7 * s]} />
        <meshStandardMaterial color="#2b3644" emissive={world.accent} emissiveIntensity={0.35} />
      </mesh>
      <pointLight position={[0, 3 * s, 0]} color={world.accent} intensity={12} distance={22} />
    </group>
  );
}

function Cave({ def, y, world }: { def: StructureDef; y: number; world: SurfaceWorld }) {
  const s = def.scale;
  return (
    <group position={[def.x, y, def.z]} rotation={[0, def.rot, 0]}>
      <mesh position={[0, 3 * s, -6 * s]} castShadow receiveShadow>
        <boxGeometry args={[14 * s, 7 * s, 12 * s]} />
        <meshStandardMaterial color="#8fb6c9" roughness={0.5} metalness={0.15} transparent opacity={0.92} />
      </mesh>
      {/* tunnel opening */}
      <mesh position={[0, 2.2 * s, 0.1 * s]}>
        <circleGeometry args={[2.6 * s, 16]} />
        <meshStandardMaterial color="#0a1a24" emissive="#123c50" emissiveIntensity={0.7} />
      </mesh>
      <pointLight position={[0, 2.4 * s, 0.4 * s]} color={world.accent} intensity={9} distance={18} />
    </group>
  );
}

/** Detailed structures that make a world feel lived-in. */
export function Outposts({ world, floor }: { world: SurfaceWorld; floor: (x: number, z: number) => number }) {
  const defs = STRUCTURES[world.id] ?? [];
  return (
    <group>
      {defs.map((def, i) => {
        const y = floor(def.x, def.z);
        if (def.kind === 'pod') return <Pod key={i} def={def} y={y} />;
        if (def.kind === 'solar') return <Solar key={i} def={def} y={y} world={world} />;
        if (def.kind === 'hull') return <Hull key={i} def={def} y={y} world={world} />;
        if (def.kind === 'ridge') return <Ridge key={i} def={def} y={y} world={world} />;
        if (def.kind === 'cave') return <Cave key={i} def={def} y={y} world={world} />;
        return <Outpost key={i} def={def} y={y} world={world} />;
      })}
    </group>
  );
}
