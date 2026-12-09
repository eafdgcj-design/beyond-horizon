import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ship, type ShipHandle } from '../components/Ship';
import { Player, type Interactable } from '../components/Player';
import { SkyDome } from '../components/SkyDome';
import { WormholePhase } from './WormholePhase';
import { StationInterior, DebrisSpine, clampInterior } from './StationInterior';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { completeChapter, setHud, type Quality } from '../game/state';
import { consumeInteract } from '../systems/input';
import { audio } from '../systems/audio';
import { addCredits } from '../game/progression';
import { pushToast } from '../game/toast';
import { Pickups, type PickupKind, PICKUP_LABEL } from '../components/Pickups';

const STATION_POS = new THREE.Vector3(0, 0, -140);
const PORT_LOCAL = new THREE.Vector3(0, 0, 24);

type Phase = 'repair' | 'debris' | 'approach' | 'docking' | 'wormhole';

const FAULTS = [
  { pos: new THREE.Vector3(-9, 0, -15), label: 'أصلح صمّام تسريب الأكسجين', done: 'تم إصلاح تسريب الأكسجين' },
  { pos: new THREE.Vector3(9, 0, -31), label: 'أصلح لوحة الهوائي', done: 'تم إصلاح الهوائي' },
  { pos: new THREE.Vector3(-9, 0, -47), label: 'أصلح المولّد', done: 'تم إصلاح المولّد' },
];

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

const flatFloor = () => 0;

const PICKUP_SPOTS: { kind: PickupKind; x: number; z: number }[] = [
  { kind: 'oxygen', x: 0, z: -22 },
  { kind: 'scrap', x: -7, z: -15 },
  { kind: 'fuel', x: 6, z: -31 },
  { kind: 'scrap', x: -7, z: -47 },
  { kind: 'repair', x: 0, z: -40 },
  { kind: 'oxygen', x: 0, z: -56 },
  { kind: 'scrap', x: 2, z: -75 },
  { kind: 'oxygen', x: -2, z: -92 },
  { kind: 'fuel', x: 2, z: -110 },
  { kind: 'scrap', x: -2, z: -118 },
];

export function Chapter1Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [phase, setPhase] = useState<Phase>('repair');
  const [repaired, setRepaired] = useState([false, false, false]);
  const ship = useRef<ShipHandle | null>(null);
  const portWorld = useMemo(() => STATION_POS.clone().add(PORT_LOCAL), []);
  const forward = useMemo(() => new THREE.Vector3(), []);
  const inward = useMemo(() => new THREE.Vector3(0, 0, -1), []);
  const timer = useRef(0);
  const assist = useMemo(() => ({ target: portWorld, active: false }), [portWorld]);
  const playerPos = useMemo(() => new THREE.Vector3(0, 0, -14), []);
  const playerApi = useRef<{
    position: THREE.Vector3;
    damage: (n: number) => void;
    refill: () => void;
    refillOxygen?: () => void;
    refillFuel?: () => void;
    heal?: (amount: number) => void;
  } | null>(null);
  const leakTimer = useRef(0);
  const leakTick = useRef(0);
  const repairedRef = useRef(repaired);
  repairedRef.current = repaired;

  useEffect(() => {
    audio.setAmbientLevel(0.14);
    return () => audio.setAmbientLevel(0);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('bh-flight', { detail: phase === 'approach' || phase === 'docking' }));
  }, [phase]);

  useEffect(() => {
    if (phase === 'repair') {
      setHud({
        objective: 'المهمة 1: أصلح أعطال محطة إنديورانس الثلاثة (0/3)',
        hint: 'امشي جوه المحطة، اقرب من كل جهاز واضغط زر تفاعل',
        prompt: null,
        gravity: 0.6,
        sticky: true,
      });
    }
    if (phase === 'debris') {
      setHud({
        objective: 'المهمة 2: اعبر ممر الشحن المفتوح لحد المركبة',
        hint: 'الحطام بيتحرك بسرعة — تفاداه، والأكسجين بينفد في الممر المفتوح',
        prompt: null,
        gravity: 0.6,
        sticky: true,
      });
      audio.rumble();
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== 'docking') return;
    const t = setTimeout(() => setPhase('wormhole'), 2400);
    return () => clearTimeout(t);
  }, [phase]);

  const onPlayerReady = useCallback((api: { position: THREE.Vector3; damage: (n: number) => void; refill: () => void }) => {
    playerApi.current = api;
    playerPos.copy(api.position);
    (window as unknown as Record<string, unknown>).__bhPlayer = api.position;
  }, [playerPos]);

  const repair = (index: number) => {
    setRepaired((prev) => {
      if (prev[index]) return prev;
      const next = [...prev];
      next[index] = true;
      const count = next.filter(Boolean).length;
      addCredits(25);
      audio.chime();
      pushToast('+25', 'reward');
      setHud({
        objective: 'المهمة 1: أصلح أعطال محطة إنديورانس الثلاثة (' + count + '/3)',
        hint: FAULTS[index].done,
        prompt: null,
      });
      if (count === 3) {
        setTimeout(() => setPhase('debris'), 900);
      }
      return next;
    });
  };

  const interactables = useMemo<Interactable[]>(
    () =>
      FAULTS.filter((_, i) => !repaired[i]).map((f) => ({
        position: f.pos,
        label: f.label,
        radius: 3.4,
        onInteract: () => repair(FAULTS.indexOf(f)),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repaired]
  );

  // Leak pressure: while the oxygen valve is broken the station keeps venting.
  useFrame((_, delta) => {
    if (phase !== 'repair' || repairedRef.current[0]) return;
    leakTimer.current += delta;
    if (leakTimer.current > 12) {
      leakTimer.current = 0;
      leakTick.current += 1;
      playerApi.current?.damage(5);
      pushToast('تسريب أكسجين', 'danger');
    }
  });

  useFrame((_, delta) => {
    if (phase === 'debris') {
      if (playerApi.current) playerPos.copy(playerApi.current.position);
      if (playerPos.z < -120) {
        setPhase('approach');
        audio.chime();
        addCredits(50);
        pushToast('+50', 'reward');
        setHud({
          objective: 'المهمة 3: ارجع للمركبة والتحم بمحطة إنديورانس',
          hint: 'اقترب من فتحة الالتزام بسرعة أقل من 5 م/ث وزاوية أقل من 35°',
          prompt: null,
          gravity: 0,
          sticky: true,
        });
      }
      return;
    }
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
            ? 'المهمة 3: اقترب من محطة إنديورانس — المسافة ' + distance.toFixed(0) + ' م · زاوية الالتزام ' + angleDeg + '°'
            : 'حاذِ فتحة الالتزام واضغط زر تفاعل',
        hint: 'السرعة النسبية ' + relSpeed.toFixed(1) + ' م/ث · المطلوب أقل من 5 م/ث',
        prompt: canDock ? 'التحام' : null,
        gravity: 0,
        sticky: true,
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

  const onFoot = phase === 'repair' || phase === 'debris';

  return (
    <>
      <color attach="background" args={['#02040a']} />
      <SkyDome top="#01030a" bottom="#0a1524" radius={780} />
      <Stars count={QUALITY[quality].stars} />
      {onFoot ? (
        <>
          <StationInterior repaired={repaired} />
          <Pickups
            spots={PICKUP_SPOTS}
            playerPosition={playerPos}
            height={() => 0}
            onCollect={(kind) => {
              if (kind === 'oxygen') {
                playerApi.current?.refillOxygen?.();
                pushToast('+' + PICKUP_LABEL.oxygen, 'reward');
              } else if (kind === 'fuel') {
                playerApi.current?.refillFuel?.();
                pushToast('+' + PICKUP_LABEL.fuel, 'reward');
              } else if (kind === 'repair') {
                playerApi.current?.heal?.(25);
                pushToast('+' + PICKUP_LABEL.repair, 'reward');
              } else {
                addCredits(10);
                pushToast('خردة +10', 'reward');
              }
              audio.chime();
            }}
          />
          <DebrisSpine
            active={phase === 'debris'}
            playerPosition={playerPos}
            onHit={(d) => playerApi.current?.damage(d)}
          />
          <Player
            gravity={0.6}
            vacuum={phase === 'debris'}
            spawn={[0, 0, -14]}
            floor={flatFloor}
            clampXZ={clampInterior}
            interactables={interactables}
            onReady={onPlayerReady}
          />
        </>
      ) : (
        <>
          <ambientLight intensity={0.6} />
          <hemisphereLight args={['#9fd0ff', '#0a1524', 0.5]} />
          <directionalLight position={[120, 90, 60]} intensity={2.4} color="#fff2dd" />
          <pointLight position={[-60, -40, -120]} intensity={1.2} color="#4fa8ff" />
          <Earth />
          <Endurance />
          <Ship onUpdate={(s) => (ship.current = s)} assist={assist} />
        </>
      )}
      <Effects quality={quality} />
    </>
  );
}
