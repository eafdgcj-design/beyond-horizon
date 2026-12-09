import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ship, type ShipHandle } from '../components/Ship';
import { SkyDome } from '../components/SkyDome';
import { WormholePhase } from './WormholePhase';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { completeChapter, setHud, type Quality } from '../game/state';
import { consumeInteract } from '../systems/input';
import { audio } from '../systems/audio';
import { addCredits } from '../game/progression';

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
              <meshStandardMaterial
                color="#dbe3ee"
                roughness={0.35}
                metalness={0.5}
                emissive="#ffb648"
                emissiveIntensity={0.12}
              />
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

export function Chapter1Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [phase, setPhase] = useState<'approach' | 'docking' | 'wormhole'>('approach');
  const ship = useRef<ShipHandle | null>(null);
  const portWorld = useMemo(() => STATION_POS.clone().add(PORT_LOCAL), []);
  const forward = useMemo(() => new THREE.Vector3(), []);
  const inward = useMemo(() => new THREE.Vector3(0, 0, -1), []);
  const timer = useRef(0);
  const assist = useMemo(() => ({ target: portWorld, active: false }), [portWorld]);

  useEffect(() => {
    audio.setAmbientLevel(0.14);
    return () => audio.setAmbientLevel(0);
  }, []);

  useEffect(() => {
    if (phase !== 'docking') return;
    const t = setTimeout(() => setPhase('wormhole'), 2400);
    return () => clearTimeout(t);
  }, [phase]);

  useFrame((_, delta) => {
    if (phase !== 'approach' || !ship.current) return;
    const s = ship.current;
    const distance = s.position.distanceTo(portWorld);
    forward.set(0, 0, -1).applyQuaternion(s.quaternion);
    const alignment = THREE.MathUtils.clamp(forward.dot(inward), -1, 1);
    const angleDeg = Math.round((Math.acos(alignment) * 180) / Math.PI);
    const relSpeed = s.velocity.length();
    assist.active = distance < 45 && angleDeg < 35;

    timer.current += delta;
    const canDock = distance < 12 && angleDeg < 35 && relSpeed < 5;
    const autoDock = distance < 3 && relSpeed < 3;
    if (timer.current > 0.12) {
      timer.current = 0;
      setHud({
        objective:
          distance > 8
            ? 'اقترب من محطة إنديورانس — المسافة ' + distance.toFixed(0) + ' م · زاوية الالتزام ' + angleDeg + '°'
            : 'حاذِ فتحة الالتزام واضغط زر تفاعل',
        hint: 'السرعة النسبية ' + relSpeed.toFixed(1) + ' م/ث · المطلوب أقل من 5 م/ث',
        prompt: canDock ? 'التحام' : null,
        gravity: 0,
      });
      window.__bh = {
        phase: 'approach',
        distance: +distance.toFixed(1),
        angle: angleDeg,
        speed: +relSpeed.toFixed(2),
        canDock,
        pos: { x: +s.position.x.toFixed(1), y: +s.position.y.toFixed(1), z: +s.position.z.toFixed(1) },
      };
    }

    if (autoDock || (canDock && consumeInteract())) {
      setPhase('docking');
      audio.chime();
      setHud({
        objective: 'تم الالتزام بمحطة إنديورانس',
        hint: 'داخل النفق المركبة بتتقدم لوحدها — تفادى الحلقات البرتقالية باليمين والشمال وفوق وتحت',
        prompt: null,
      });
    }
  });

  if (phase === 'wormhole') {
    return (
      <>
        <WormholePhase
          onComplete={() => {
            completeChapter(1);
            addCredits(120);
            onComplete();
          }}
        />
        <Effects quality={quality} />
      </>
    );
  }

  return (
    <>
      <color attach="background" args={['#02040a']} />
      <SkyDome top="#01030a" bottom="#0a1524" radius={780} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={['#9fd0ff', '#0a1524', 0.5]} />
      <directionalLight position={[120, 90, 60]} intensity={2.4} color="#fff2dd" />
      <pointLight position={[-60, -40, -120]} intensity={1.2} color="#4fa8ff" />
      <Stars count={QUALITY[quality].stars} />
      <Earth />
      <Endurance />
      <Ship onUpdate={(s) => (ship.current = s)} assist={assist} />
      <Effects quality={quality} />
    </>
  );
}
