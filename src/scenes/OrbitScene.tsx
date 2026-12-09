import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ship, type ShipHandle } from '../components/Ship';
import { SkyDome } from '../components/SkyDome';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { setHud, type Quality } from '../game/state';
import { consumeInteract } from '../systems/input';
import { audio } from '../systems/audio';

export interface WorldDestination {
  id: number;
  name: string;
  subtitle: string;
  position: [number, number, number];
  radius: number;
  color: string;
  glow: string;
}

export const DESTINATIONS: WorldDestination[] = [
  {
    id: 1,
    name: 'محطة إنديورانس',
    subtitle: 'مدار الأرض · الثقب الدودي',
    position: [0, 0, -260],
    radius: 34,
    color: '#9aa5b4',
    glow: '#8ecbff',
  },
  {
    id: 2,
    name: 'الكوكب المائي',
    subtitle: 'جاذبية 1.30G · موجات مد',
    position: [520, -60, -520],
    radius: 78,
    color: '#1f5f7a',
    glow: '#7fd8ff',
  },
  {
    id: 3,
    name: 'الكوكب الجليدي',
    subtitle: 'جاذبية 0.80G · عواصف',
    position: [-520, 90, -560],
    radius: 70,
    color: '#8fd3e8',
    glow: '#cfeeff',
  },
  {
    id: 4,
    name: 'غارغانتوا',
    subtitle: 'ثقب أسود · التيسراكت',
    position: [140, 220, -900],
    radius: 120,
    color: '#0a0a12',
    glow: '#ffcf6a',
  },
];

function Planet({ d }: { d: WorldDestination }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ring.current) ring.current.rotation.z = state.clock.elapsedTime * 0.25;
  });
  return (
    <group position={d.position}>
      <mesh>
        <sphereGeometry args={[d.radius, 40, 28]} />
        <meshStandardMaterial
          color={d.color}
          roughness={0.85}
          metalness={0.1}
          emissive={d.glow}
          emissiveIntensity={d.id === 4 ? 0.05 : 0.16}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[d.radius * 1.04, 24, 18]} />
        <meshBasicMaterial color={d.glow} transparent opacity={0.12} side={THREE.BackSide} />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[d.radius * 1.45, d.radius * 0.012, 8, 64]} />
        <meshBasicMaterial color={d.glow} transparent opacity={0.55} />
      </mesh>
      <pointLight color={d.glow} intensity={d.id === 4 ? 4 : 2.4} distance={d.radius * 6} />
    </group>
  );
}

function Stars({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(1 - Math.random() * 1.6);
      const r = 1400;
      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      arr[i * 3 + 1] = Math.cos(phi) * r;
      arr[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [count]);
  return (
    <points geometry={geometry}>
      <pointsMaterial size={2.6} color="#dceeff" sizeAttenuation={false} transparent opacity={0.9} />
    </points>
  );
}

/**
 * Open-world layer: one star map you fly the mothership across, with every
 * landing site in the same sky. Fly close to a world and land there.
 */
export function OrbitScene({
  quality,
  onLand,
}: {
  quality: Quality;
  onLand: (chapterId: number) => void;
}) {
  const ship = useRef<ShipHandle | null>(null);
  const hudTimer = useRef(0);
  const { camera } = useThree();

  useEffect(() => {
    audio.setAmbientLevel(0.18);
    return () => audio.setAmbientLevel(0);
  }, []);

  useFrame((_, delta) => {
    const s = ship.current;
    if (!s) return;
    const dt = Math.min(delta, 0.05);
    hudTimer.current += dt;
    if (hudTimer.current < 0.12) return;
    hudTimer.current = 0;

    let best: WorldDestination | null = null;
    let bestDist = Infinity;
    for (const d of DESTINATIONS) {
      const dist = s.position.distanceTo(new THREE.Vector3(...d.position));
      const gap = dist - d.radius;
      if (gap < bestDist) {
        bestDist = gap;
        best = d;
      }
    }
    const canLand = bestDist < 60;
    const distText = best ? Math.max(0, Math.round(bestDist)) : 0;
    setHud({
      objective: canLand && best ? 'اهبط على ' + best.name : 'سافر بين العوالم — ' + (best ? best.name + ' على ' + distText + ' م' : 'اختر وجهة'),
      hint: canLand ? 'اضغط زر تفاعل للهبوط على السطح' : 'دفعة = محركات · فرامل = إبطاء · التفاف بالجويستيك',
      prompt: canLand && best ? 'الهبوط على ' + best.name : null,
      gravity: 0,
      sticky: true,
    });
    (window as unknown as Record<string, unknown>).__bhOrbit = {
      near: best ? best.id : null,
      gap: +bestDist.toFixed(1),
      pos: { x: +s.position.x.toFixed(1), y: +s.position.y.toFixed(1), z: +s.position.z.toFixed(1) },
    };
    if (canLand && best && consumeInteract()) {
      audio.chime();
      onLand(best.id);
    }
  });

  useEffect(() => {
    camera.far = 4000;
    camera.updateProjectionMatrix();
  }, [camera]);

  return (
    <>
      <color attach="background" args={['#01030a']} />
      <SkyDome top="#01030a" bottom="#081020" radius={1800} />
      <Stars count={QUALITY[quality].stars} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#9fd0ff', '#081020', 0.4]} />
      <directionalLight position={[300, 260, 160]} intensity={2.2} color="#fff2dd" />
      {DESTINATIONS.map((d) => (
        <Planet key={d.id} d={d} />
      ))}
      <Ship onUpdate={(s) => (ship.current = s)} assist={{ target: new THREE.Vector3(), active: false }} />
      <Effects quality={quality} />
    </>
  );
}
