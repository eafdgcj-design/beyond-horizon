import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ship, type ShipHandle } from '../components/Ship';
import { SkyDome } from '../components/SkyDome';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { setHud, type Quality } from '../game/state';
import { consumeInteract } from '../systems/input';
import { audio } from '../systems/audio';

const STATION_POS = new THREE.Vector3(0, 0, -140);
const PORT_LOCAL = new THREE.Vector3(0, 0, 24);

function Earth() {
  return (
    <group position={[0, -520, 0]}>
      <mesh>
        <sphereGeometry args={[430, 48, 32]} />
        <meshStandardMaterial color="#1b4a72" roughness={0.85} metalness={0.05} emissive="#0a2036" emissiveIntensity={0.6} />
      </mesh>
      <mesh scale={1.03}>
        <sphereGeometry args={[430, 32, 24]} />
        <meshBasicMaterial color="#7fc4ff" transparent opacity={0.14} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function Endurance() {
  const ring = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ring.current) ring.current.rotation.z = state.clock.elapsedTime * 0.16;
  });
  return (
    <group position={STATION_POS}>
      <mesh>
        <cylinderGeometry args={[2.6, 2.6, 16, 16]} />
        <meshStandardMaterial color="#9aa5b4" roughness={0.45} metalness={0.8} />
      </mesh>
      <group ref={ring}>
        <mesh>
          <torusGeometry args={[22, 1.9, 14, 48]} />
          <meshStandardMaterial color="#c3ccd8" roughness={0.4} metalness={0.75} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 2]} position={[0, 11, 0]}>
            <boxGeometry args={[1.5, 22, 1.5]} />
            <meshStandardMaterial color="#8b95a4" roughness={0.5} metalness={0.7} />
          </mesh>
        ))}
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 22, Math.sin(a) * 22, 0]}>
              <boxGeometry args={[3.2, 2.4, 3.2]} />
              <meshStandardMaterial color="#dbe3ee" roughness={0.35} metalness={0.5} emissive="#ffb648" emissiveIntensity={0.12} />
            </mesh>
          );
        })}
      </group>
      <group position={PORT_LOCAL}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[3.1, 3.1, 1.2, 20]} />
          <meshStandardMaterial color="#2b3440" roughness={0.4} metalness={0.9} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.8]}>
          <torusGeometry args={[2.9, 0.22, 10, 28]} />
          <meshStandardMaterial color="#3ee0a0" emissive="#3ee0a0" emissiveIntensity={2.4} />
        </mesh>
        <pointLight color="#3ee0a0" intensity={5} distance={22} />
      </group>
    </group>
  );
}

function Stars({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(1 - Math.random() * 1.4);
      const r = 700;
      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      arr[i * 3 + 1] = Math.cos(phi) * r;
      arr[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [count]);
  return (
    <points geometry={geometry}>
      <pointsMaterial size={2.4} color="#dceeff" sizeAttenuation={false} transparent opacity={0.85} />
    </points>
  );
}
