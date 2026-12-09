import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Player, type Interactable } from '../components/Player';
import { SkyDome, DistantPlanet } from '../components/SkyDome';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { completeChapter, setHud, type Quality } from '../game/state';
import { terrainHeight } from '../systems/physics';
import { addCollider, clearColliders } from '../systems/colliders';
import { audio } from '../systems/audio';
import { addCredits } from '../game/progression';
import { pushToast } from '../game/toast';
import { Pickups, type PickupKind, PICKUP_LABEL } from '../components/Pickups';

const STATION: [number, number] = [-6, -34];
const NODE_SPOTS: [number, number][] = [
  [10, -26],
  [-22, -30],
  [-4, -52],
];
const GENERATOR_SPOT: [number, number] = [-6, -22];
const SIGNAL_SPOTS: [number, number][] = [
  [11, -2],
  [-15, -14],
  [-4, -27],
];
const BACKUP_SPOTS: [number, number][] = [
  [-21, -31],
  [9, -41],
];
const ROBOT_SPOT: [number, number] = [17, -33];
const PICKUP_SPOTS: { kind: PickupKind; x: number; z: number }[] = [
  { kind: 'oxygen', x: 6, z: 10 },
  { kind: 'fuel', x: -12, z: 6 },
  { kind: 'scrap', x: 14, z: -8 },
  { kind: 'scrap', x: -18, z: -20 },
  { kind: 'repair', x: 0, z: -30 },
  { kind: 'oxygen', x: -24, z: -40 },
  { kind: 'scrap', x: 12, z: -36 },
  { kind: 'fuel', x: -2, z: -46 },
  { kind: 'repair', x: 22, z: -22 },
  { kind: 'scrap', x: -30, z: -12 },
  { kind: 'oxygen', x: 2, z: -20 },
  { kind: 'scrap', x: 26, z: -44 },
];
const MAZE_CENTER: [number, number] = [-17, -70];
const ICE_COLUMNS: [number, number][] = [];
for (const cx of [-24, -17, -10]) {
  for (const cz of [-62, -70, -78]) {
    if (cx === -17 && cz === -70) continue;
    ICE_COLUMNS.push([cx, cz]);
  }
}
const ICE_COL_SIZE = 4.6;

type BlockRect = { x0: number; x1: number; z0: number; z1: number };

const ICE_BLOCKS: BlockRect[] = ICE_COLUMNS.map(([x, z]) => ({
  x0: x - ICE_COL_SIZE / 2,
  x1: x + ICE_COL_SIZE / 2,
  z0: z - ICE_COL_SIZE / 2,
  z1: z + ICE_COL_SIZE / 2,
}));

/** Blocks the walker out of the ice columns, sliding along the face it hit. */
function clampIce(pos: THREE.Vector3, prev: THREE.Vector3) {
  for (const b of ICE_BLOCKS) {
    if (pos.x > b.x0 && pos.x < b.x1 && pos.z > b.z0 && pos.z < b.z1) {
      const wasInX = prev.x > b.x0 && prev.x < b.x1;
      if (wasInX) pos.z = prev.z;
      else pos.x = prev.x;
    }
  }
}

function iceHeight(x: number, z: number) {
  return terrainHeight(x, z) * 0.8 + Math.sin(x * 0.07) * Math.cos(z * 0.05) * 1.1;
}

function IceTerrain({ quality }: { quality: Quality }) {
  const geometry = useMemo(() => {
    const segments = quality === 'low' ? 64 : quality === 'medium' ? 96 : 132;
    const geo = new THREE.PlaneGeometry(200, 200, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const deep = new THREE.Color('#5f7d92');
    const snow = new THREE.Color('#dfeef8');
    const ice = new THREE.Color('#8fc4de');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = iceHeight(x, z);
      pos.setY(i, h);
      const t = THREE.MathUtils.clamp((h + 4) / 10, 0, 1);
      c.copy(deep).lerp(ice, t).lerp(snow, t * 0.55);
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
      <meshStandardMaterial vertexColors roughness={0.72} metalness={0.12} />
    </mesh>
  );
}

const snowVertex = [
  'uniform float uTime;',
  'uniform float uSize;',
  'attribute float aSpeed;',
  'attribute float aPhase;',
  'varying float vAlpha;',
  'void main() {',
  '  vec3 p = position;',
  '  p.y = mod(p.y - uTime * aSpeed, 70.0) - 4.0;',
  '  p.x = mod(p.x + uTime * (5.0 + aPhase) + 90.0, 180.0) - 90.0;',
  '  p.z += sin(uTime * 0.9 + aPhase) * 2.4;',
  '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
  '  gl_PointSize = min(uSize * (260.0 / max(-mv.z, 1.0)), 13.0);',
  '  vAlpha = clamp(1.0 - (-mv.z) / 120.0, 0.0, 1.0);',
  '  gl_Position = projectionMatrix * mv;',
  '}',
].join('\n');

const snowFragment = [
  'varying float vAlpha;',
  'void main() {',
  '  vec2 d = gl_PointCoord - 0.5;',
  '  float r = length(d);',
  '  if (r > 0.5) discard;',
  '  float soft = smoothstep(0.5, 0.05, r);',
  '  gl_FragColor = vec4(vec3(0.94, 0.98, 1.0), soft * vAlpha * 0.85);',
  '}',
].join('\n');

function Blizzard({ quality }: { quality: Quality }) {
  const count = quality === 'low' ? 1400 : quality === 'medium' ? 2600 : 4000;
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uSize: { value: quality === 'low' ? 2.0 : 2.6 } },
        vertexShader: snowVertex,
        fragmentShader: snowFragment,
        transparent: true,
        depthWrite: false,
      }),
    [quality]
  );

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() * 2 - 1) * 90;
      pos[i * 3 + 1] = Math.random() * 70;
      pos[i * 3 + 2] = (Math.random() * 2 - 1) * 90;
      speed[i] = 5 + Math.random() * 9;
      phase[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return geo;
  }, [count]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function Station({ position }: { position: THREE.Vector3 }) {
  const mast = useRef<THREE.Mesh>(null);
  const pulse = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (mast.current) mast.current.rotation.y = t * 0.35;
    if (pulse.current) {
      const s = 1 + (t % 2.2) * 0.9;
      pulse.current.scale.set(s, 1, s);
      (pulse.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 - (t % 2.2) * 0.25);
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 2.4, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <cylinderGeometry args={[4.4, 5.0, 4.8, 12]} />
        <meshStandardMaterial color="#7d8b96" roughness={0.6} metalness={0.45} />
      </mesh>
      <mesh position={[0, 5.4, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <sphereGeometry args={[3.4, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#98a6b1" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh ref={mast} position={[0, 9, 0]}>
        <cylinderGeometry args={[0.24, 0.34, 7.4, 8]} />
        <meshStandardMaterial color="#c3ced6" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh position={[0, 12.9, 0]}>
        <coneGeometry args={[1.5, 1.6, 10, 1, true]} />
        <meshStandardMaterial color="#aab7c1" roughness={0.4} metalness={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={pulse} position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.6, 6.1, 40]} />
        <meshBasicMaterial color="#5fd8ff" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <pointLight color="#5fd8ff" intensity={6} distance={34} position={[0, 7, 0]} />
      <mesh position={[0, 1.4, 4.7]}>
        <boxGeometry args={[2.4, 1.6, 0.3]} />
        <meshStandardMaterial color="#16262f" emissive="#2b6f8a" emissiveIntensity={0.7} />
      </mesh>
    </group>
  );
}

function PowerNode({ position, active }: { position: THREE.Vector3; active: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ring.current) return;
    ring.current.rotation.y = state.clock.elapsedTime * (active ? 2.6 : 0.5);
    const mat = ring.current.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = active ? 2.6 : 0.35;
  });
  return (
    <group position={position}>
      <mesh position={[0, 1.1, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <boxGeometry args={[1.1, 2.2, 1.1]} />
        <meshStandardMaterial color="#54646e" roughness={0.55} metalness={0.5} />
      </mesh>
      <mesh ref={ring} position={[0, 2.4, 0]}>
        <torusGeometry args={[0.5, 0.1, 8, 20]} />
        <meshStandardMaterial
          color={active ? '#8ff2ff' : '#37505c'}
          emissive={active ? '#3ee0ff' : '#12262e'}
          emissiveIntensity={active ? 2.6 : 0.35}
        />
      </mesh>
      <pointLight color="#3ee0ff" intensity={active ? 7 : 0.6} distance={14} position={[0, 2.4, 0]} />
    </group>
  );
}

function Generator({ position, on }: { position: THREE.Vector3; on: boolean }) {
  const rotor = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (rotor.current && on) rotor.current.rotation.y = state.clock.elapsedTime * 3.4;
  });
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} castShadow ref={(m) => { if (m) addCollider(m); }}>
        <boxGeometry args={[3.6, 3, 2.4]} />
        <meshStandardMaterial color="#5b6b74" roughness={0.6} metalness={0.5} />
      </mesh>
      <mesh ref={rotor} position={[0, 3.3, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 0.3, 10]} />
        <meshStandardMaterial color={on ? '#ffd88a' : '#3d4a52'} emissive={on ? '#ffb648' : '#101a20'} emissiveIntensity={on ? 2.2 : 0.3} />
      </mesh>
      <pointLight color="#ffb648" intensity={on ? 8 : 0.5} distance={18} position={[0, 3.3, 0]} />
    </group>
  );
}

function SignalMarker({ position, reached }: { position: THREE.Vector3; reached: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ring.current) return;
    ring.current.rotation.z = state.clock.elapsedTime * (reached ? 3 : 1.4);
    ring.current.scale.setScalar(reached ? 1 : 1 + Math.sin(state.clock.elapsedTime * 3) * 0.1);
  });
  const tone = reached ? '#5dffa1' : '#4dd6ff';
  return (
    <group position={position}>
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.18, 0.28, 2.2, 6]} />
        <meshStandardMaterial color="#46525c" roughness={0.6} metalness={0.5} />
      </mesh>
      <mesh ref={ring} position={[0, 2.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.85, 0.07, 8, 22]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={2.6} />
      </mesh>
      <pointLight color={tone} intensity={reached ? 2 : 7} distance={20} position={[0, 2.4, 0]} />
    </group>
  );
}

function GuardRobot({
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
  const pos = useRef(new THREE.Vector3(17, 0, -33));
  useFrame((state, dt) => {
    if (!body.current) return;
    const d = Math.min(dt, 0.05);
    cool.current = Math.max(0, cool.current - d);
    if (!active) {
      body.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.6) * 0.4;
      return;
    }
    const dir = new THREE.Vector3(playerPosition.x - pos.current.x, 0, playerPosition.z - pos.current.z);
    const dist = dir.length();
    if (dist > 0.01) dir.multiplyScalar(1 / dist);
    pos.current.addScaledVector(dir, 4.1 * d);
    pos.current.y = iceHeight(pos.current.x, pos.current.z);
    body.current.position.copy(pos.current);
    body.current.rotation.y = Math.atan2(dir.x, dir.z);
    if (cool.current <= 0 && dist < 3.6) {
      cool.current = 2;
      onHit(12);
      pushToast('الروبوت ضربك', 'danger');
    }
  });
  const tone = active ? '#ff5a4d' : '#3f4a52';
  return (
    <group ref={body} position={[17, iceHeight(17, -33), -33]}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[1.5, 2.2, 1.1]} />
        <meshStandardMaterial color="#5d6a73" roughness={0.5} metalness={0.7} />
      </mesh>
      <mesh position={[0, 2.9, 0]}>
        <boxGeometry args={[0.9, 0.7, 0.8]} />
        <meshStandardMaterial color="#3c464e" roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh position={[0, 2.9, 0.45]}>
        <boxGeometry args={[0.6, 0.16, 0.06]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={active ? 3 : 0.4} />
      </mesh>
      {[-0.45, 0.45].map((x) => (
        <mesh key={x} position={[x, 0.45, 0]}>
          <boxGeometry args={[0.3, 0.9, 0.4]} />
          <meshStandardMaterial color="#4a555d" roughness={0.6} metalness={0.6} />
        </mesh>
      ))}
      <pointLight color={tone} intensity={active ? 8 : 0.6} distance={20} position={[0, 2.9, 0.6]} />
    </group>
  );
}

function IceMaze({ crystalTaken }: { crystalTaken: boolean }) {
  const glow = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!glow.current) return;
    glow.current.rotation.y = state.clock.elapsedTime * 1.1;
    glow.current.position.y = iceHeight(MAZE_CENTER[0], MAZE_CENTER[1]) + 1.5 + Math.sin(state.clock.elapsedTime * 2) * 0.18;
  });
  return (
    <group>
      {ICE_COLUMNS.map(([x, z], i) => {
        const base = iceHeight(x, z);
        return (
          <group key={i} position={[x, base, z]}>
            <mesh position={[0, 3.2, 0]} castShadow>
              <boxGeometry args={[ICE_COL_SIZE, 7, ICE_COL_SIZE]} />
              <meshStandardMaterial color="#8fd3e8" roughness={0.25} metalness={0.15} transparent opacity={0.92} />
            </mesh>
            <mesh position={[0, 7.1, 0]}>
              <boxGeometry args={[ICE_COL_SIZE + 0.5, 0.4, ICE_COL_SIZE + 0.5]} />
              <meshStandardMaterial color="#cfeaf5" roughness={0.2} metalness={0.1} />
            </mesh>
            <pointLight color="#8fe6ff" intensity={2.4} distance={16} position={[0, 2.2, 0]} />
          </group>
        );
      })}
      {/* cave roof over the maze so it reads as a cave, not a pillar field */}
      <mesh position={[MAZE_CENTER[0], iceHeight(MAZE_CENTER[0], MAZE_CENTER[1]) + 8.2, MAZE_CENTER[1]]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#5f9fb8" roughness={0.4} metalness={0.1} transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
      {!crystalTaken && (
        <mesh ref={glow} position={[MAZE_CENTER[0], iceHeight(MAZE_CENTER[0], MAZE_CENTER[1]) + 1.5, MAZE_CENTER[1]]}>
          <octahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial color="#c9f6ff" emissive="#5ee7ff" emissiveIntensity={2.8} />
        </mesh>
      )}
      {!crystalTaken && <pointLight color="#5ee7ff" intensity={9} distance={26} position={[MAZE_CENTER[0], iceHeight(MAZE_CENTER[0], MAZE_CENTER[1]) + 2, MAZE_CENTER[1]]} />}
    </group>
  );
}

export function Chapter3Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [nodes, setNodes] = useState<boolean[]>([false, false, false]);
  const [generatorOn, setGeneratorOn] = useState(false);
  const [backups, setBackups] = useState<boolean[]>([false, false]);
  const [signalIdx, setSignalIdx] = useState(0);
  const [coreTaken, setCoreTaken] = useState(false);
  const [crystalTaken, setCrystalTaken] = useState(false);
  const [done, setDone] = useState(false);
  const playerApi = useRef<{
    position: THREE.Vector3;
    damage: (n: number) => void;
    refill?: () => void;
    drainOxygen?: (amount: number) => void;
    refillOxygen?: () => void;
    refillFuel?: () => void;
    heal?: (amount: number) => void;
  } | null>(null);
  const stormOn = useRef(false);
  const mirror = useRef({
    nodes: [false, false, false],
    generator: false,
    backups: [false, false],
    signal: 0,
    crystal: false,
    core: false,
    done: false,
  });
  const playerPosRef = useRef(new THREE.Vector3());
  const hudTimer = useRef(0);

  const stationPos = useMemo(() => new THREE.Vector3(STATION[0], iceHeight(STATION[0], STATION[1]), STATION[1]), []);
  const nodePositions = useMemo(
    () => NODE_SPOTS.map(([x, z]) => new THREE.Vector3(x, iceHeight(x, z), z)),
    []
  );
  const generatorPos = useMemo(
    () => new THREE.Vector3(GENERATOR_SPOT[0], iceHeight(GENERATOR_SPOT[0], GENERATOR_SPOT[1]), GENERATOR_SPOT[1]),
    []
  );
  const signalPositions = useMemo(
    () => SIGNAL_SPOTS.map(([x, z]) => new THREE.Vector3(x, iceHeight(x, z), z)),
    []
  );
  const backupPositions = useMemo(
    () => BACKUP_SPOTS.map(([x, z]) => new THREE.Vector3(x, iceHeight(x, z), z)),
    []
  );
  const crystalPos = useMemo(
    () => new THREE.Vector3(MAZE_CENTER[0], iceHeight(MAZE_CENTER[0], MAZE_CENTER[1]), MAZE_CENTER[1]),
    []
  );
  const robotPos = useMemo(
    () => new THREE.Vector3(ROBOT_SPOT[0], iceHeight(ROBOT_SPOT[0], ROBOT_SPOT[1]), ROBOT_SPOT[1]),
    []
  );
  const consolePos = useMemo(
    () => new THREE.Vector3(stationPos.x, stationPos.y, stationPos.z + 4.7),
    [stationPos]
  );

  useEffect(() => {
    clearColliders();
    audio.setAmbientLevel(0.22);
    return () => audio.setAmbientLevel(0);
  }, []);

  const allNodes = nodes.every(Boolean);
  const { scene } = useThree();

  // Storm cycle: 10 s of whiteout every 30 s. It kills visibility and burns oxygen faster.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const phase = (performance.now() / 1000) % 30;
    const on = phase > 20;
    stormOn.current = on;
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      const k = Math.min(1, dt * 1.6);
      fog.near += ((on ? 5 : 22) - fog.near) * k;
      fog.far += ((on ? 38 : 130) - fog.far) * k;
    }
    if (on) playerApi.current?.drainOxygen?.(1.2 * dt);
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const pp = playerApi.current?.position;
    if (pp) {
      playerPosRef.current.copy(pp);
      if (mirror.current.signal < signalPositions.length) {
        const target = signalPositions[mirror.current.signal];
        if (Math.hypot(pp.x - target.x, pp.z - target.z) < 7) {
          mirror.current.signal += 1;
          setSignalIdx(mirror.current.signal);
          audio.lock();
          addCredits(20);
          pushToast('+20', 'reward');
        }
      }
    }
    hudTimer.current += dt;
    if (hudTimer.current < 0.25) return;
    hudTimer.current = 0;
    const p = playerApi.current?.position;
    const m = mirror.current;
    const lit = m.nodes.filter(Boolean).length;
    const signalDone = m.signal >= signalPositions.length;
    let objective = 'اتبع نبض الإشارة — ' + Math.min(m.signal, signalPositions.length) + ' من ' + signalPositions.length;
    let hint = 'الجاذبية 0.80G — قفزاتك أطول، استغلها لتجاوز الشقوق';
    if (!signalDone && p) {
      const target = signalPositions[m.signal];
      const d = Math.hypot(p.x - target.x, p.z - target.z);
      hint = 'أقرب علامة إشارة على ' + d.toFixed(0) + ' م — اتبع الحلقة الزرقاء النابضة';
    }
    if (signalDone) {
      if (!allNodes) {
        objective = 'أعد تشغيل عقد الطاقة الثلاث — ' + lit + ' من 3';
        hint = 'اضغط تفاعل عند كل عقدة';
      } else if (!m.generator) {
        objective = 'شغّل المولّد الرئيسي';
        hint = 'اضغط تفاعل عند المولّد أمام المحطة';
      } else {
        const on = m.backups.filter(Boolean).length;
        if (on < 2) {
          objective = 'شغّل المولّدات الاحتياطية — ' + on + ' من 2';
          hint = 'المولّدان على طرفي الحقل — خُد بالك من العاصفة ومن الوقود';
        } else if (!m.crystal) {
          objective = 'ادخل متاهة الكهوف الجليدية وخُد بلورة الطاقة';
          hint = 'المتاهة غرب الحقل — أعمدة جليد سدّت الممرات، البلورة بتلمع في النص';
        } else if (!m.core) {
          objective = 'خُد قلب الطاقة من الروبوت المعطّل';
          hint = 'الروبوت بيحرس القلب — خُده واهرب بسرعة، هيصحى ويطاردك';
        } else {
          objective = 'أعد تشغيل جهاز الإرسال';
          hint = 'اضغط تفاعل عند لوحة المحطة';
        }
      }
    }
    if (stormOn.current) hint = 'عاصفة جليدية — الرؤية شبه معدومة والأكسجين بينفد أسرع';
    setHud({ objective, hint, gravity: 0.8, sticky: true });
  });

  const finish = () => {
    if (done) return;
    setDone(true);
    mirror.current.done = true;
    audio.chime();
    addCredits(120);
    pushToast('+120');
    completeChapter(3);
    onComplete();
  };

  const interactables = useMemo<Interactable[]>(() => {
    const list: Interactable[] = [];
    list.push({
      position: new THREE.Vector3(stationPos.x + 6, stationPos.y, stationPos.z + 2),
      label: 'تعبئة أكسجين ووقود',
      radius: 3.6,
      onInteract: () => {
        playerApi.current?.refill?.();
        audio.chime();
        pushToast('تعبئة كاملة');
      },
    });
    nodePositions.forEach((pos, i) => {
      if (nodes[i]) return;
      list.push({
        position: pos,
        label: 'تشغيل عقدة الطاقة',
        radius: 3.6,
        onInteract: () => {
          if (mirror.current.nodes[i]) return;
          mirror.current.nodes = mirror.current.nodes.map((v, idx) => (idx === i ? true : v));
          setNodes((prev) => prev.map((v, idx) => (idx === i ? true : v)));
          audio.lock();
          addCredits(15);
          pushToast('+15');
        },
      });
    });
    if (allNodes && !generatorOn) {
      list.push({
        position: generatorPos,
        label: 'تشغيل المولّد',
        radius: 4.2,
        onInteract: () => {
          mirror.current.generator = true;
          setGeneratorOn(true);
          audio.chime();
          addCredits(20);
          pushToast('+20');
        },
      });
    }
    if (generatorOn) {
      backupPositions.forEach((pos, i) => {
        if (backups[i]) return;
        list.push({
          position: pos,
          label: 'تشغيل مولّد احتياطي',
          radius: 4,
          onInteract: () => {
            if (mirror.current.backups[i]) return;
            mirror.current.backups = mirror.current.backups.map((v, idx) => (idx === i ? true : v));
            setBackups((prev) => prev.map((v, idx) => (idx === i ? true : v)));
            audio.lock();
            addCredits(25);
            pushToast('+25', 'reward');
          },
        });
      });
      if (backups.every(Boolean) && !crystalTaken) {
        list.push({
          position: crystalPos,
          label: 'خذ بلورة الطاقة',
          radius: 3.6,
          onInteract: () => {
            mirror.current.crystal = true;
            setCrystalTaken(true);
            audio.chime();
            addCredits(40);
            pushToast('+40', 'reward');
          },
        });
      }
      if (crystalTaken && !coreTaken) {
        list.push({
          position: new THREE.Vector3(robotPos.x, robotPos.y, robotPos.z - 2.2),
          label: 'خذ قلب الطاقة',
          radius: 3.6,
          onInteract: () => {
            mirror.current.core = true;
            setCoreTaken(true);
            audio.chime();
            addCredits(35);
            pushToast('+35', 'reward');
            audio.rumble();
          },
        });
      }
    }
    if (generatorOn && backups.every(Boolean) && coreTaken) {
      list.push({
        position: consolePos,
        label: 'إعادة تشغيل جهاز الإرسال',
        radius: 4.2,
        onInteract: finish,
      });
    }
    return list;
  }, [allNodes, backups, backupPositions, consolePos, coreTaken, crystalPos, crystalTaken, done, generatorOn, generatorPos, nodePositions, nodes, robotPos, stationPos]);

  return (
    <>
      <color attach="background" args={['#0a1720']} />
      <fog attach="fog" args={['#0d1e28', 22, 130]} />
      <SkyDome top="#061019" bottom="#16303f" radius={640} stars={0.6} />
      <DistantPlanet position={[-220, 90, -300]} radius={70} color="#2d5f7a" glow="#7fd8ff" />
      <ambientLight intensity={0.75} color="#cfe6f2" />
      <hemisphereLight args={['#dceef8', '#20323d', 0.85]} />
      <directionalLight
        position={[60, 90, 30]}
        intensity={1.7}
        color="#e8f4ff"
        castShadow
        shadow-mapSize-width={QUALITY[quality].shadowMap}
        shadow-mapSize-height={QUALITY[quality].shadowMap}
      />
      <IceTerrain quality={quality} />
      <Blizzard quality={quality} />
      <Station position={stationPos} />
      <Generator position={generatorPos} on={generatorOn} />
      {nodePositions.map((p, i) => (
        <PowerNode key={i} position={p} active={nodes[i]} />
      ))}
      {signalPositions.map((p, i) => (
        <SignalMarker key={i} position={p} reached={signalIdx > i} />
      ))}
      {backupPositions.map((p, i) => (
        <Generator key={'b' + i} position={p} on={backups[i]} />
      ))}
      <Pickups
        spots={PICKUP_SPOTS}
        playerPosition={playerPosRef.current}
        height={(x, z) => iceHeight(x, z)}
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
      <IceMaze crystalTaken={crystalTaken} />
      <GuardRobot active={coreTaken} playerPosition={playerPosRef.current} onHit={(d) => playerApi.current?.damage(d)} />
      {!coreTaken && (
        <mesh position={[robotPos.x, robotPos.y + 1.3, robotPos.z - 2.2]}>
          <octahedronGeometry args={[0.6, 0]} />
          <meshStandardMaterial color="#7ff2ff" emissive="#3ee0ff" emissiveIntensity={2.6} />
        </mesh>
      )}
      <Player
        gravity={0.8}
        vacuum
        spawn={[0, 0, 16]}
        clampXZ={clampIce}
        interactables={interactables}
        onReady={(api) => {
          playerApi.current = api;
        }}
      />
      <Effects quality={quality} />
    </>
  );
}
