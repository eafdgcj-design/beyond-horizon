import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Player, type Interactable } from '../components/Player';
import { Ocean, BlackHole, TidalWave } from './OceanScene';
import { SkyDome } from '../components/SkyDome';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { completeChapter, setHud, type Quality } from '../game/state';
import { terrainHeight } from '../systems/physics';
import { addCollider, clearColliders } from '../systems/colliders';
import { audio } from '../systems/audio';
import { addCredits } from '../game/progression';
import { pushToast } from '../game/toast';
import { Pickups, type PickupKind, PICKUP_LABEL } from '../components/Pickups';

const WATER_LEVEL = 0.6;

const PYLON_SPOTS: [number, number][] = [
  [19, -24],
  [-26, -16],
  [8, 27],
];

const BLACK_BOX_SPOT: [number, number] = [-15, 9];
const VEHICLE_SPOT: [number, number] = [0, 20];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Rocks({ quality }: { quality: Quality }) {
  const rocks = useMemo(() => {
    const rand = mulberry32(1337);
    const count = quality === 'low' ? 16 : quality === 'medium' ? 24 : 32;
    const list: { x: number; z: number; y: number; r: number; h: number; rot: number }[] = [];
    let guard = 0;
    while (list.length < count && guard < 400) {
      guard += 1;
      const a = rand() * Math.PI * 2;
      const d = 14 + rand() * 66;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (Math.hypot(x - VEHICLE_SPOT[0], z - VEHICLE_SPOT[1]) < 9) continue;
      if (Math.hypot(x - BLACK_BOX_SPOT[0], z - BLACK_BOX_SPOT[1]) < 7) continue;
      if (PYLON_SPOTS.some(([px, pz]) => Math.hypot(x - px, z - pz) < 7)) continue;
      const h = 2.4 + rand() * 7.5;
      list.push({ x, z, y: terrainHeight(x, z) - 0.6, r: 0.9 + rand() * 2.1, h, rot: rand() * Math.PI });
    }
    return list;
  }, [quality]);

  return (
    <group>
      {rocks.map((r, i) => (
        <mesh
          key={i}
          position={[r.x, r.y + r.h / 2, r.z]}
          rotation={[0, r.rot, 0]}
          castShadow
          ref={(m) => {
            if (m) addCollider(m);
          }}
        >
          <coneGeometry args={[r.r, r.h, 5, 1]} />
          <meshStandardMaterial color={i % 3 === 0 ? '#2b3a40' : '#384a50'} roughness={0.95} metalness={0.05} flatShading />
        </mesh>
      ))}
    </group>
  );
}

const ISLANDS: [number, number, number][] = [
  [26, -20, 7.5],
  [42, 8, 6],
  [-42, 34, 8.5],
  [58, -44, 9],
];

function Islands() {
  return (
    <group>
      {ISLANDS.map(([x, z, r], i) => (
        <mesh key={i} position={[x, terrainHeight(x, z) - r * 0.55, z]} castShadow>
          <sphereGeometry args={[r, 12, 8]} />
          <meshStandardMaterial color={i % 2 ? '#3c4a3c' : '#45503f'} roughness={0.95} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

function BigWreck({ position }: { position: THREE.Vector3 }) {
  return (
    <group position={position} rotation={[0, 0.6, 0.22]}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <boxGeometry args={[9, 3.4, 22]} />
        <meshStandardMaterial color="#5a4a3c" roughness={0.85} metalness={0.35} />
      </mesh>
      <mesh position={[0, 4.4, -6]}>
        <boxGeometry args={[5, 3, 8]} />
        <meshStandardMaterial color="#4a3d31" roughness={0.9} metalness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[-4.6, 2.2, -8 + i * 4]}>
          <boxGeometry args={[0.4, 3.8, 0.5]} />
          <meshStandardMaterial color="#3b3026" roughness={0.9} metalness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 1.2, 11.6]} rotation={[0.5, 0, 0]}>
        <boxGeometry args={[2.4, 0.4, 6]} />
        <meshStandardMaterial color="#6a5646" roughness={0.85} metalness={0.3} />
      </mesh>
    </group>
  );
}

function Wreck({ position }: { position: THREE.Vector3 }) {
  return (
    <group position={position} rotation={[0, 0.6, 0]}>
      <mesh position={[1.6, 0.35, 0.8]} rotation={[0.3, 0.4, 0.6]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <boxGeometry args={[2.4, 0.5, 1.6]} />
        <meshStandardMaterial color="#4a565c" roughness={0.85} metalness={0.3} flatShading />
      </mesh>
      <mesh position={[-1.4, 0.4, -1.1]} rotation={[0.7, 0.9, 0.2]} castShadow>
        <boxGeometry args={[1.7, 0.35, 1.1]} />
        <meshStandardMaterial color="#3d4a50" roughness={0.9} metalness={0.25} flatShading />
      </mesh>
      <mesh position={[0.2, 0.9, -0.4]} rotation={[0.2, 0.2, 1.1]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 2.6, 6]} />
        <meshStandardMaterial color="#6b767c" roughness={0.7} metalness={0.5} />
      </mesh>
    </group>
  );
}

function Terrain({ quality }: { quality: Quality }) {
  const geometry = useMemo(() => {
    const segments = quality === 'low' ? 64 : quality === 'medium' ? 96 : 132;
    const geo = new THREE.PlaneGeometry(180, 180, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const wet = new THREE.Color('#12303c');
    const rock = new THREE.Color('#3a4a4f');
    const sand = new THREE.Color('#5d6a63');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = terrainHeight(x, z);
      pos.setY(i, h);
      const above = THREE.MathUtils.clamp((h - WATER_LEVEL) / 7, 0, 1);
      c.copy(wet).lerp(rock, above).lerp(sand, above * 0.35);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [quality]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.9} metalness={0.08} />
    </mesh>
  );
}

const PYLON_TONES = ['#ff6a5a', '#4dd6ff', '#5dffa1'];
const PYLON_NAMES = ['الأحمر', 'الأزرق', 'الأخضر'];
const PYLON_ORDER = [1, 2, 0];
const CAPSULE_SPOT: [number, number] = [26, -20];
const PICKUP_SPOTS: { kind: PickupKind; x: number; z: number }[] = [
  { kind: 'oxygen', x: 6, z: 6 },
  { kind: 'fuel', x: -8, z: -6 },
  { kind: 'scrap', x: 14, z: -10 },
  { kind: 'scrap', x: -18, z: 4 },
  { kind: 'repair', x: 4, z: -18 },
  { kind: 'oxygen', x: -22, z: -22 },
  { kind: 'scrap', x: 22, z: 12 },
  { kind: 'fuel', x: -6, z: 18 },
  { kind: 'repair', x: 30, z: -30 },
  { kind: 'scrap', x: -30, z: -8 },
  { kind: 'oxygen', x: 16, z: 24 },
  { kind: 'scrap', x: -12, z: -34 },
];

function Pylon({
  position,
  active,
  tone,
  needed,
}: {
  position: THREE.Vector3;
  active: boolean;
  tone: string;
  needed: boolean;
}) {
  const arrow = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!arrow.current) return;
    arrow.current.visible = needed && !active;
    arrow.current.position.y = 4.4 + Math.sin(state.clock.elapsedTime * 3) * 0.35;
    arrow.current.rotation.y = state.clock.elapsedTime * 1.6;
  });
  const glow = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!glow.current) return;
    const t = state.clock.elapsedTime;
    const mat = glow.current.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = active ? 2.6 + Math.sin(t * 6) * 0.4 : 0.25;
  });
  return (
    <group position={position}>
      <mesh
        position={[0, 1.4, 0]}
        castShadow
        ref={(m) => {
          if (m) addCollider(m);
        }}
      >
        <cylinderGeometry args={[0.75, 1.05, 2.8, 8]} />
        <meshStandardMaterial color="#4c5b63" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh ref={glow} position={[0, 2.9, 0]}>
        <octahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={active ? 2.8 : 1.1} />
      </mesh>
      <pointLight color={tone} intensity={active ? 9 : needed ? 8 : 3.4} distance={20} position={[0, 2.9, 0]} />
      <mesh ref={arrow} position={[0, 4.4, 0]} rotation={[Math.PI, 0, 0]} visible={false}>
        <coneGeometry args={[0.5, 1.1, 4]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={3} />
      </mesh>
    </group>
  );
}

function Submarine({
  active,
  playerPosition,
  onHit,
}: {
  active: boolean;
  playerPosition: THREE.Vector3;
  onHit: (damage: number) => void;
}) {
  const body = useRef<THREE.Group>(null);
  const cool = useRef(0);
  const pos = useRef(new THREE.Vector3(40, 0, 40));
  const first = useRef(true);
  useFrame((state, dt) => {
    if (!body.current) return;
    body.current.visible = active;
    if (!active) return;
    cool.current = Math.max(0, cool.current - dt);
    if (first.current) {
      first.current = false;
      pos.current.set(playerPosition.x + 45, 0, playerPosition.z + 45);
    }
    const dir = new THREE.Vector3(playerPosition.x - pos.current.x, 0, playerPosition.z - pos.current.z);
    const dist = dir.length();
    if (dist > 0.01) dir.multiplyScalar(1 / dist);
    pos.current.addScaledVector(dir, 5.2 * dt);
    pos.current.y = terrainHeight(pos.current.x, pos.current.z) + 0.55;
    body.current.position.copy(pos.current);
    body.current.rotation.y = Math.atan2(dir.x, dir.z);
    body.current.position.y += Math.sin(state.clock.elapsedTime * 3) * 0.08;
    if (cool.current <= 0 && dist < 5.2) {
      cool.current = 2;
      onHit(14);
      pushToast('الغواصة ضربتك', 'danger');
    }
  });
  return (
    <group ref={body} visible={false}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[1.1, 6.5, 8, 16]} />
        <meshStandardMaterial color="#3a4650" roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[1.2, 1.4, 1.8]} />
        <meshStandardMaterial color="#2c363f" roughness={0.5} metalness={0.7} />
      </mesh>
      <mesh position={[0, 2.3, 0]}>
        <sphereGeometry args={[0.28, 10, 8]} />
        <meshStandardMaterial color="#ff5a4d" emissive="#ff5a4d" emissiveIntensity={3} />
      </mesh>
      <pointLight color="#ff5a4d" intensity={7} distance={26} position={[0, 2.3, 0]} />
    </group>
  );
}

function Capsule({ position, saved }: { position: THREE.Vector3; saved: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ring.current) return;
    ring.current.rotation.z = state.clock.elapsedTime * (saved ? 3 : 1.2);
    ring.current.scale.setScalar(saved ? 1 : 1 + Math.sin(state.clock.elapsedTime * 4) * 0.06);
  });
  const tone = saved ? '#5dffa1' : '#ffb648';
  return (
    <group position={position}>
      <mesh position={[0, 0.9, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <capsuleGeometry args={[0.9, 1.1, 8, 14]} />
        <meshStandardMaterial color="#d8e2ec" roughness={0.35} metalness={0.6} emissive={tone} emissiveIntensity={0.25} />
      </mesh>
      <mesh ref={ring} position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.5, 0.09, 8, 28]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={2.4} />
      </mesh>
      <pointLight color={tone} intensity={6} distance={22} position={[0, 1.6, 0]} />
    </group>
  );
}

function Beacon({ position, lit }: { position: THREE.Vector3; lit: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ring.current) return;
    ring.current.rotation.y = state.clock.elapsedTime * (lit ? 2.4 : 0.4);
  });
  return (
    <group position={position}>
      <mesh position={[0, 2.2, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <cylinderGeometry args={[1.5, 2.2, 4.4, 10]} />
        <meshStandardMaterial color="#3d4a52" roughness={0.55} metalness={0.5} />
      </mesh>
      <mesh ref={ring} position={[0, 4.7, 0]}>
        <torusGeometry args={[1.15, 0.16, 8, 26]} />
        <meshStandardMaterial
          color={lit ? '#ffe9a8' : '#5c6a70'}
          emissive={lit ? '#ffcc66' : '#1a2226'}
          emissiveIntensity={lit ? 3 : 0.2}
        />
      </mesh>
      <pointLight color="#ffcc66" intensity={lit ? 22 : 1.2} distance={60} position={[0, 5, 0]} />
    </group>
  );
}

function BlackBox({ position, taken }: { position: THREE.Vector3; taken: boolean }) {
  const box = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!box.current) return;
    box.current.rotation.y = state.clock.elapsedTime * 0.5;
    box.current.position.y = position.y + 0.75 + Math.sin(state.clock.elapsedTime * 1.6) * 0.08;
  });
  return (
    <group>
      <mesh ref={box} position={[position.x, position.y + 0.75, position.z]} castShadow>
        <boxGeometry args={[0.9, 0.7, 0.6]} />
        <meshStandardMaterial
          color={taken ? '#6a7a80' : '#1d2a30'}
          emissive={taken ? '#2a3a40' : '#ff8a3c'}
          emissiveIntensity={taken ? 0.2 : 1.4}
          roughness={0.5}
          metalness={0.5}
        />
      </mesh>
      <pointLight color="#ff8a3c" intensity={taken ? 0 : 3.5} distance={9} position={[position.x, position.y + 1, position.z]} />
    </group>
  );
}

function Lander({ position }: { position: THREE.Vector3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 2.1, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <cylinderGeometry args={[1.5, 1.8, 3.4, 12]} />
        <meshStandardMaterial color="#b9c3c8" roughness={0.4} metalness={0.65} />
      </mesh>
      <mesh position={[0, 4.1, 0]}>
        <coneGeometry args={[1.5, 1.6, 12]} />
        <meshStandardMaterial color="#8e9aa1" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.9, 0.1]}>
        <boxGeometry args={[1.1, 0.7, 0.12]} />
        <meshStandardMaterial color="#0d2a33" emissive="#3ee0ff" emissiveIntensity={1.6} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.6, 0.55, Math.sin(a) * 1.6]} rotation={[Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]}>
            <cylinderGeometry args={[0.13, 0.13, 2.4, 6]} />
            <meshStandardMaterial color="#6f7b82" roughness={0.6} metalness={0.4} />
          </mesh>
        );
      })}
      <pointLight color="#3ee0ff" intensity={4} distance={14} position={[0, 2.4, 1]} />
    </group>
  );
}

export function Chapter2Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [activePylons, setActivePylons] = useState<boolean[]>([false, false, false]);
  const [boxFound, setBoxFound] = useState(false);
  const [capsuleSaved, setCapsuleSaved] = useState(false);
  const [waveStage, setWaveStage] = useState<'idle' | 'active' | 'done'>('idle');
  const waveStageRef = useRef<'idle' | 'active' | 'done'>('idle');
  const waveLeft = useRef(20);
  const waveStart = useRef(0);
  const [seqStep, setSeqStep] = useState(0);
  const [done, setDone] = useState(false);
  const waveZ = useRef(-120);
  const waveTimer = useRef(0);
  const waveActive = useRef(true);
  const waveHit = useRef(false);
  const playerApi = useRef<{
    position: THREE.Vector3;
    damage: (n: number) => void;
    refill?: () => void;
    refillOxygen?: () => void;
    refillFuel?: () => void;
    heal?: (amount: number) => void;
  } | null>(null);
  const hudTimer = useRef(0);
  const lastHint = useRef('');
  const playerPosRef = useRef(new THREE.Vector3());
  // Mirrors of the puzzle state, so the HUD frame loop never reads a stale closure.
  const mirror = useRef({ boxFound: false, lit: [false, false, false], capsule: false, step: 0 });

  const pylonPositions = useMemo(
    () => PYLON_SPOTS.map(([x, z]) => new THREE.Vector3(x, terrainHeight(x, z), z)),
    []
  );
  const beaconPosition = useMemo(() => new THREE.Vector3(0, terrainHeight(0, -2), -2), []);
  const capsulePosition = useMemo(
    () => new THREE.Vector3(CAPSULE_SPOT[0], terrainHeight(CAPSULE_SPOT[0], CAPSULE_SPOT[1]), CAPSULE_SPOT[1]),
    []
  );
  const blackBoxPosition = useMemo(
    () => new THREE.Vector3(BLACK_BOX_SPOT[0], terrainHeight(BLACK_BOX_SPOT[0], BLACK_BOX_SPOT[1]), BLACK_BOX_SPOT[1]),
    []
  );
  const vehiclePosition = useMemo(
    () => new THREE.Vector3(VEHICLE_SPOT[0], terrainHeight(VEHICLE_SPOT[0], VEHICLE_SPOT[1]), VEHICLE_SPOT[1]),
    []
  );
  const litCount = activePylons.filter(Boolean).length;
  const allLit = litCount === 3;

  useEffect(() => {
    clearColliders();
    audio.setAmbientLevel(0.16);
    return () => audio.setAmbientLevel(0);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (waveStageRef.current === 'idle' && mirror.current.capsule) {
      waveStageRef.current = 'active';
      waveStart.current = performance.now();
      waveLeft.current = 20;
      setWaveStage('active');
      audio.rumble();
    } else if (waveStageRef.current === 'active') {
      waveLeft.current = 20 - (performance.now() - waveStart.current) / 1000;
      if (waveLeft.current <= 0) {
        waveStageRef.current = 'done';
        setWaveStage('done');
        addCredits(40);
        pushToast('+40', 'reward');
        audio.chime();
      }
    }

    waveTimer.current += dt;
    if (!waveActive.current && waveTimer.current > 8) {
      waveActive.current = true;
      waveHit.current = false;
      waveZ.current = -120;
      audio.rumble();
    }
    if (waveActive.current) {
      waveZ.current += 34 * dt;
      const p = playerApi.current?.position;
      if (p) playerPosRef.current.copy(p);
      if (p && !waveHit.current && Math.abs(waveZ.current - p.z) < 3.4) {
        waveHit.current = true;
        if (p.y < WATER_LEVEL + 1.8) {
          playerApi.current?.damage(18);
          audio.rumble();
        }
      }
      if (waveZ.current > 130) {
        waveActive.current = false;
        waveTimer.current = 0;
      }
    }

    hudTimer.current += dt;
    if (hudTimer.current > 0.25) {
      hudTimer.current = 0;
      const p = playerApi.current?.position;
      if (p) playerPosRef.current.copy(p);
      const incoming = waveActive.current && p ? waveZ.current < p.z && p.z - waveZ.current < 55 : false;
      const m = mirror.current;
      const litNow = m.lit.filter(Boolean).length;
      const litAll = litNow === 3;
      let objective = m.capsule ? 'ابحث عن الصندوق الأسود قرب الحطام' : 'أنقذ كبسولة النجاة قبل ما تجرفها الأمواج';
      let hint = 'موجات المد تجرف كل ما يلامس الماء — ابقَ على المرتفعات';
      if (m.capsule && !m.boxFound) {
        if (waveStageRef.current === 'active') {
          objective = 'تحدي الأمواج: اصمد فوق المرتفع — باقي ' + Math.max(0, Math.ceil(waveLeft.current)) + ' ثانية';
          hint = 'اقفز بالدفع النفاث لما الموجة توصل، ماتنزلش للمية';
        } else {
          hint = 'الكبسولة على الجزيرة الضحلة شرق نقطة الهبوط';
        }
      }
      if (m.boxFound && !litAll) {
        const wanted = PYLON_NAMES[PYLON_ORDER[Math.min(m.step, 2)]];
        objective = 'اقترب من العمود ' + wanted + ' واضغط زر تفاعل (' + litNow + ' من 3)';
        hint = 'الترتيب: ' + PYLON_NAMES[PYLON_ORDER[0]] + ' ← ' + PYLON_NAMES[PYLON_ORDER[1]] + ' ← ' + PYLON_NAMES[PYLON_ORDER[2]] + ' · السهم اللي فوق العمود بيدل عليه';
      }
      if (litAll) {
        objective = 'اهرب إلى المركبة واضغط تفاعل عندها — الغواصة بتطاردك';
        hint = 'ماتقفش في مكان: الغواصة بتتبعك، والدفع النفاث بيساعدك تهرب';
      }
      if (incoming) {
        hint = 'موجة مدّ قادمة — اضغط الدفع النفاث لتقفز فوقها';
      }
      if (hint !== lastHint.current) lastHint.current = hint;
      setHud({ objective, hint, gravity: 1.3, sticky: true });
    }
  });

  const finish = () => {
    if (done) return;
    setDone(true);
    audio.chime();
    addCredits(120);
    pushToast('+120');
    completeChapter(2);
    onComplete();
  };

  const interactables = useMemo<Interactable[]>(() => {
    const list: Interactable[] = [];
    list.push({
      position: new THREE.Vector3(vehiclePosition.x + 4, vehiclePosition.y, vehiclePosition.z),
      label: 'تعبئة أكسجين ووقود',
      radius: 5.2,
      onInteract: () => {
        playerApi.current?.refill?.();
        audio.chime();
        pushToast('تعبئة كاملة');
      },
    });
    if (!capsuleSaved) {
      list.push({
        position: capsulePosition,
        label: 'إنقاذ رائدة الكبسولة',
        radius: 5.4,
        onInteract: () => {
          mirror.current.capsule = true;
          setCapsuleSaved(true);
          audio.chime();
          addCredits(40);
          pushToast('+40', 'reward');
        },
      });
    }
    if (capsuleSaved && waveStage === 'done' && !boxFound) {
      list.push({
        position: blackBoxPosition,
        label: 'فحص الصندوق الأسود',
        radius: 5.2,
        onInteract: () => {
          mirror.current.boxFound = true;
          setBoxFound(true);
          audio.lock();
          audio.chime();
        },
      });
    }
    if (boxFound) {
      pylonPositions.forEach((p, i) => {
        if (activePylons[i]) return;
        list.push({
          position: p,
          label: 'إشعال عمود الطاقة',
          radius: 5.4,
          onInteract: () => {
            if (mirror.current.lit[i]) return;
            const wanted = PYLON_ORDER[mirror.current.step];
            if (i !== wanted) {
              mirror.current.step = 0;
              mirror.current.lit = [false, false, false];
              setSeqStep(0);
              setActivePylons([false, false, false]);
              audio.rumble();
              pushToast('الترتيب غلط — ابدأ بـ' + PYLON_NAMES[PYLON_ORDER[0]], 'danger', 3200);
              return;
            }
            mirror.current.step += 1;
            setSeqStep(mirror.current.step);
            mirror.current.lit = mirror.current.lit.map((v, idx) => (idx === i ? true : v));
            setActivePylons((prev) => {
              if (prev[i]) return prev;
              const next = [...prev];
              next[i] = true;
              audio.lock();
              addCredits(15);
              pushToast('+15', 'reward');
              return next;
            });
          },
        });
      });
    }
    if (allLit) {
      list.push({
        position: vehiclePosition,
        label: 'الإقلاع بالمركبة',
        radius: 7,
        onInteract: finish,
      });
    }
    return list;
  }, [activePylons, allLit, blackBoxPosition, boxFound, capsuleSaved, waveStage, capsulePosition, pylonPositions, vehiclePosition, done]);

  return (
    <>
      <color attach="background" args={['#071018']} />
      <SkyDome top="#05080f" bottom="#2a4358" radius={640} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={['#8fc4e8', '#0b2230', 0.55]} />
      <directionalLight
        position={[-90, 60, 40]}
        intensity={1.9}
        color="#ffe3c2"
        castShadow
        shadow-mapSize-width={QUALITY[quality].shadowMap}
        shadow-mapSize-height={QUALITY[quality].shadowMap}
      />
      <BlackHole position={[-120, 62, -330]} size={230} />
      <Terrain quality={quality} />
      <Rocks quality={quality} />
      <Ocean level={WATER_LEVEL} />
      <TidalWave zRef={waveZ} activeRef={waveActive} />
      <Wreck position={blackBoxPosition} />
      <BigWreck position={new THREE.Vector3(-34, terrainHeight(-34, -26), -26)} />
      <Islands />
      <Beacon position={beaconPosition} lit={allLit} />
      <BlackBox position={blackBoxPosition} taken={boxFound} />
      <Lander position={vehiclePosition} />
      {!capsuleSaved && <Capsule position={capsulePosition} saved={capsuleSaved} />}
      <Pickups
        spots={PICKUP_SPOTS}
        playerPosition={playerPosRef.current}
        height={(x, z) => terrainHeight(x, z)}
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
      <Submarine active={allLit && !done} playerPosition={playerPosRef.current} onHit={(d) => playerApi.current?.damage(d)} />
      {pylonPositions.map((p, i) => (
        <Pylon
          key={i}
          position={p}
          active={activePylons[i]}
          tone={PYLON_TONES[i]}
          needed={boxFound && !allLit && PYLON_ORDER[Math.min(seqStep, 2)] === i}
        />
      ))}
      {activePylons.map((on, i) =>
        on ? (
          <mesh key={i}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[
                  new Float32Array([
                    pylonPositions[i].x,
                    pylonPositions[i].y + 2.9,
                    pylonPositions[i].z,
                    beaconPosition.x,
                    beaconPosition.y + 4.7,
                    beaconPosition.z,
                    beaconPosition.x,
                    beaconPosition.y + 4.7,
                    beaconPosition.z,
                  ]),
                  3,
                ]}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#7ff2ff" transparent opacity={0.9} />
          </mesh>
        ) : null
      )}
      <Player
        gravity={1.3}
        vacuum
        spawn={[0, 0, 14]}
        interactables={interactables}
        onReady={(api) => {
          playerApi.current = api;
        }}
      />
      <Effects quality={quality} />
    </>
  );
}
