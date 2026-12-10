import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Player, type Interactable } from '../components/Player';
import { Rover, type RoverHandle } from '../components/Rover';
import { Landmarks } from '../components/Landmarks';
import { Outposts } from '../components/Outposts';
import { ScanPulse, type ScanTarget } from '../components/ScanPulse';
import { saveLanding } from '../game/save';
import { Pickups, PICKUP_LABEL, type PickupSpot } from '../components/Pickups';
import { SkyDome } from '../components/SkyDome';
import { Effects } from './Effects';
import { setHud, type Quality } from '../game/state';
import { addCollider } from '../systems/colliders';
import { addCredits } from '../game/progression';
import { SURFACE_QUEST, questStep, questText, setQuestWorld, type QuestKind, type QuestState } from '../game/quest';
import { MissionProps } from '../components/MissionProps';
import { pushToast } from '../game/toast';
import { audio } from '../systems/audio';
import { radarEnter, radarExit, radarMove, radarSetBlips, type RadarBlip } from '../game/radar';
import { MISSION_LOGS } from '../world/story';
import { STRUCTURES } from '../world/density';
import { openLog } from '../game/logs';
import { fireScan } from '../game/scan';
import { consumeInteract, consumeLamp, consumeScan } from '../systems/input';
import { FootParticles, type StepBurstHandle } from '../components/FootParticles';
import { Headlamp } from '../components/Headlamp';
import { toggleLamp } from '../game/feel';
import { radioSay } from '../game/radio';
import { requestCinema } from '../game/cinema';
import { CinematicCamera } from '../components/CinematicCamera';
import { LANDING_RADIO } from '../world/radio';

export interface SurfaceWorld {
  id: number;
  name: string;
  gravity: number;
  vacuum: boolean;
  sky: [string, string];
  ground: string;
  ground2: string;
  accent: string;
  seed: number;
  size: number;
}

export const SURFACE_WORLDS: Record<number, SurfaceWorld> = {
  1: {
    id: 1,
    name: 'محطة إنديورانس',
    gravity: 0.6,
    vacuum: true,
    sky: ['#01030a', '#0b1726'],
    ground: '#5a6270',
    ground2: '#8a93a3',
    accent: '#8ecbff',
    seed: 1.7,
    size: 620,
  },
  2: {
    id: 2,
    name: 'الكوكب المائي',
    gravity: 1.3,
    vacuum: false,
    sky: ['#04121a', '#0d3a4d'],
    ground: '#2c4a52',
    ground2: '#4d7a80',
    accent: '#7fd8ff',
    seed: 4.2,
    size: 700,
  },
  3: {
    id: 3,
    name: 'الكوكب الجليدي',
    gravity: 0.8,
    vacuum: false,
    sky: ['#0a1520', '#33505f'],
    ground: '#a8c4cf',
    ground2: '#e6f6ff',
    accent: '#cfeeff',
    seed: 8.9,
    size: 680,
  },
  4: {
    id: 4,
    name: 'غارغانتوا',
    gravity: 1.6,
    vacuum: true,
    sky: ['#05040a', '#1a1220'],
    ground: '#3a3038',
    ground2: '#6b5a5f',
    accent: '#ffcf6a',
    seed: 13.3,
    size: 700,
  },
};

/** Deterministic ground height for a world: rolling hills, ridges and a carved canyon. */
export function makeFloor(seed: number) {
  return (x: number, z: number) => {
    const s = seed;
    const hills = Math.sin(x * 0.013 + s) * Math.cos(z * 0.011 - s) * 11;
    const ridges = Math.sin(x * 0.047 + s * 2.1) * Math.cos(z * 0.039 + s) * 3.1;
    const dunes = Math.sin((x + z) * 0.0075 + s * 3.3) * 7;
    const canyon = Math.exp(-Math.pow((x - 70) / 34, 2)) * -13;
    const crater = Math.exp(-((x + 150) ** 2 + (z - 130) ** 2) / 5200) * -9;
    return hills + ridges + dunes + canyon + crater;
  };
}

function rng(seed: number) {
  let a = Math.floor(seed * 1000) % 2147483647;
  if (a <= 0) a += 2147483646;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function Terrain({ floor, world }: { floor: (x: number, z: number) => number; world: SurfaceWorld }) {
  const seg = world.size > 660 ? 104 : 96;
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(world.size, world.size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const low = new THREE.Color(world.ground);
    const high = new THREE.Color(world.ground2);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = floor(x, z);
      pos.setY(i, y);
      const t = THREE.MathUtils.clamp((y + 12) / 34, 0, 1);
      tmp.copy(low).lerp(high, t);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [floor, seg, world.ground, world.ground2, world.size]);

  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} metalness={0.05} flatShading />
    </mesh>
  );
}

/** The mothership on the ground: your hub, refuel and way home. */
function Lander({ y, accent, near }: { y: number; accent: string; near: boolean }) {
  const glow = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!glow.current) return;
    const m = glow.current.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 1.4 + Math.sin(state.clock.elapsedTime * 3) * (near ? 1.6 : 0.6);
  });
  return (
    <group position={[0, y, -8]}>
      {/* hull */}
      <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.1, 3.7, 6.4, 12]} />
        <meshStandardMaterial color="#b9c4d2" roughness={0.45} metalness={0.65} />
      </mesh>
      {/* nose cone */}
      <mesh position={[0, 8.1, 0]} castShadow>
        <coneGeometry args={[3.1, 3.4, 12]} />
        <meshStandardMaterial color="#dfe8f2" roughness={0.35} metalness={0.7} />
      </mesh>
      {/* accent band */}
      <mesh position={[0, 5.4, 0]} castShadow>
        <cylinderGeometry args={[3.16, 3.2, 0.55, 12]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.7} roughness={0.4} metalness={0.5} />
      </mesh>
      {/* cockpit windows */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.sin(a) * 2.5, 6.5, Math.cos(a) * 2.5]} rotation={[0, a, 0]}>
            <boxGeometry args={[1.15, 0.85, 0.14]} />
            <meshStandardMaterial color="#0a2436" emissive="#2f7fb5" emissiveIntensity={1.1} metalness={0.4} roughness={0.2} />
          </mesh>
        );
      })}
      {/* landing legs */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <group key={i} position={[Math.sin(a) * 3.1, 0.9, Math.cos(a) * 3.1]} rotation={[0, -a, 0.32]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.28, 0.34, 3.2, 6]} />
              <meshStandardMaterial color="#4b5563" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[0, -1.65, 0]} castShadow>
              <cylinderGeometry args={[0.75, 0.55, 0.35, 8]} />
              <meshStandardMaterial color="#2f3742" metalness={0.6} roughness={0.5} />
            </mesh>
          </group>
        );
      })}
      {/* engine bells */}
      {[-1.6, 1.6].map((sx) => (
        <mesh key={sx} position={[sx, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.85, 1.15, 1.4, 10, 1, true]} />
          <meshStandardMaterial color="#6b7280" metalness={0.8} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* beacon light */}
      <mesh ref={glow} position={[0, 10.1, 0]}>
        <sphereGeometry args={[0.4, 10, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} />
      </mesh>
      <pointLight position={[0, 3, 0]} color={accent} intensity={near ? 26 : 14} distance={36} />
    </group>
  );
}

/** Survey beacon: the first real objective on every surface. */
function Beacon({ position, done }: { position: THREE.Vector3; done: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ring.current) return;
    ring.current.rotation.y = state.clock.elapsedTime * 1.2;
    ring.current.rotation.x = Math.PI / 2 + Math.sin(state.clock.elapsedTime) * 0.2;
  });
  const color = done ? '#6dffb0' : '#ffb45c';
  return (
    <group position={position}>
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.3, 5.2, 8]} />
        <meshStandardMaterial color="#8e98a6" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[0, 5.5, 0]}>
        <octahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.4} />
      </mesh>
      <mesh ref={ring} position={[0, 5.5, 0]}>
        <torusGeometry args={[1.5, 0.06, 6, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
      </mesh>
      <pointLight position={[0, 5.5, 0]} color={color} intensity={16} distance={30} />
    </group>
  );
}

/** Keeps the shadow-casting sun centred on the player so shadows never drop out. */
function Sun({ target, color }: { target: THREE.Vector3; color: string }) {
  const light = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    if (!light.current) return;
    light.current.position.set(target.x + 70, target.y + 95, target.z + 55);
    light.current.target.position.copy(target);
    light.current.target.updateMatrixWorld();
  });
  return (
    <>
      <directionalLight
        ref={light}
        intensity={2.3}
        color={color}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={320}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-bias={-0.0012}
      />
      <ambientLight intensity={0.42} />
      <hemisphereLight args={[color, '#0a1018', 0.5]} />
    </>
  );
}

export function SurfaceScene({
  worldId,
  quality,
  onBoard,
  resume,
}: {
  worldId: number;
  quality: Quality;
  onBoard: (result: { scrap: number; beacon: boolean }) => void;
  resume?: { x: number; z: number } | null;
}) {
  const world = SURFACE_WORLDS[worldId] ?? SURFACE_WORLDS[1];
  const floor = useMemo(() => makeFloor(world.seed), [world.seed]);
  const { camera } = useThree();
  const playerPos = useMemo(() => new THREE.Vector3(0, floor(0, 0), 0), [floor]);
  const api = useRef<{
    position: THREE.Vector3;
    damage: (n: number) => void;
    refill: () => void;
    refillOxygen: () => void;
    refillFuel: () => void;
    heal: (n: number) => void;
  } | null>(null);
  const [beaconDone, setBeaconDone] = useState(false);
  const [scrap, setScrap] = useState(0);
  const [quest, setQuest] = useState<QuestState>({ index: 0, drove: 0, scrap: 0, nodes: 0 });
  const questRef = useRef<QuestState>(quest);
  questRef.current = quest;
  const droveRef = useRef(0);
  const radarRefresh = useRef(0);
  const [pulseAt, setPulseAt] = useState(0);
  const particles = useRef<StepBurstHandle | null>(null);
  const surfaceKind: 'rock' | 'water' | 'snow' | 'metal' =
    worldId === 2 ? 'water' : worldId === 3 ? 'snow' : worldId === 1 ? 'metal' : 'rock';
  const stepColor = surfaceKind === 'water' ? '#bfe9ff' : surfaceKind === 'snow' ? '#f2fbff' : surfaceKind === 'metal' ? '#d7dee6' : '#c2b0a0';
  const scrapRef = useRef(0);
  const [driving, setDriving] = useState(false);
  const [mountKey, setMountKey] = useState(0);
  const [spawnAt, setSpawnAt] = useState<[number, number, number]>(() =>
    resume ? [resume.x, floor(resume.x, resume.z), resume.z] : [0, 0, 4]
  );
  const rover = useRef<RoverHandle | null>(null);
  const roverSpeed = useRef(0);
  const drivingRef = useRef(false);
  const nearShip = useRef(false);
  const hudTimer = useRef(0);

  const missionSpot = useMemo(() => {
    const structs = STRUCTURES[world.id] ?? [];
    const want = worldId === 2 ? 'hull' : 'outpost';
    const found = structs.find((st) => st.kind === want) ?? structs[0];
    return new THREE.Vector3(found?.x ?? 60, 0, found?.z ?? 60);
  }, [world.id, worldId]);
  const nodeSpots = useMemo(() => {
    const total = worldId === 4 ? 2 : 3;
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i < total; i += 1) {
      const a = (i / total) * Math.PI * 2 + 0.6;
      out.push({ x: missionSpot.x + Math.cos(a) * 9, z: missionSpot.z + Math.sin(a) * 9 });
    }
    return out;
  }, [missionSpot, worldId]);
  const [nodesLit, setNodesLit] = useState<boolean[]>([]);

  const beaconPos = useMemo(() => new THREE.Vector3(150, floor(150, -170), -170), [floor]);
  const shipPos = useMemo(() => new THREE.Vector3(0, floor(0, -8), -8), [floor]);
  const roverPos = useMemo(() => new THREE.Vector3(9, floor(9, 3), 3), [floor]);
  // Live anchor: the mount prompt has to follow the rover wherever it is parked.
  const roverAnchor = useMemo(() => new THREE.Vector3(9, floor(9, 3), 3), [floor]);

  const spots = useMemo<PickupSpot[]>(() => {
    const r = rng(world.seed + 5.5);
    const out: PickupSpot[] = [];
    for (let i = 0; i < 9; i += 1) {
      const ang = r() * Math.PI * 2;
      const dist = 24 + r() * 190;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      out.push({ kind: 'scrap', x, z, y: floor(x, z) });
    }
    for (let i = 0; i < 3; i += 1) {
      const x = -30 - r() * 150;
      const z = 20 + r() * 150;
      out.push({ kind: 'oxygen', x, z, y: floor(x, z) });
    }
    for (let i = 0; i < 2; i += 1) {
      const x = 40 + r() * 120;
      const z = 40 + r() * 120;
      out.push({ kind: 'fuel', x, z, y: floor(x, z) });
    }
    out.push({ kind: 'repair', x: -110 + 4, z: -120 + 6, y: floor(-106, -114) });
    // loot tucked around every structure: exploring wreckage pays
    const structs = STRUCTURES[world.id] ?? [];
    structs.forEach((st, i) => {
      const kinds: PickupSpot['kind'][] = ['oxygen', 'coin', 'fuel', 'coin'];
      for (let k = 0; k < 2; k += 1) {
        const a = r() * Math.PI * 2;
        const rad = 6 + r() * 6;
        const x = st.x + Math.cos(a) * rad;
        const z = st.z + Math.sin(a) * rad;
        out.push({ kind: kinds[(i + k) % kinds.length], x, z, y: floor(x, z) });
      }
    });
    // a coin beside each mission log
    (MISSION_LOGS[world.id] ?? []).forEach((log) => {
      const x = log.x + 2.2;
      const z = log.z + 1.4;
      out.push({ kind: 'coin', x, z, y: floor(x, z) });
    });
    return out;
  }, [floor, world.seed, world.id]);

  const scanTargets = useMemo<ScanTarget[]>(
    () => [
      ...(STRUCTURES[world.id] ?? []).map((st) => ({ x: st.x, y: floor(st.x, st.z), z: st.z, color: '#8fd7ff' })),
      ...(MISSION_LOGS[world.id] ?? []).map((l) => ({ x: l.x, y: floor(l.x, l.z), z: l.z, color: '#c9a2ff' })),
      ...spots.map((sp) => ({
        x: sp.x,
        y: sp.y ?? floor(sp.x, sp.z),
        z: sp.z,
        color: sp.kind === 'oxygen' ? '#9ad9ff' : sp.kind === 'fuel' ? '#ffd08a' : sp.kind === 'coin' ? '#ffd75e' : '#b6ffcf',
      })),
    ],
    [floor, spots, world.id]
  );

  /** Advances the objective chain when the current step's action is done. */
  const tryAdvance = (kind: QuestKind) => {
    const step = questStep(questRef.current);
    if (!step || step.kind !== kind) return;
    const next: QuestState = { ...questRef.current, index: questRef.current.index + 1 };
    questRef.current = next;
    setQuest(next);
    audio.chime();
    if (next.index >= SURFACE_QUEST.length) {
      addCredits(80);
      pushToast('خلصت سلسلة البداية +80', 'reward');
    } else {
      pushToast('تمام ✓', 'reward');
    }
  };

  useEffect(() => {
    setQuestWorld(worldId);
    const fresh: QuestState = { index: 0, drove: 0, scrap: 0, nodes: 0 };
    questRef.current = fresh;
    setQuest(fresh);
    setNodesLit([]);
    droveRef.current = 0;
  }, [worldId]);

  useEffect(() => {
    radioSay(LANDING_RADIO[worldId] ?? []);
    requestCinema(2.2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldId]);

  useEffect(() => {
    const id = window.setInterval(() => saveLanding(worldId, playerPos.x, playerPos.z), 5000);
    return () => window.clearInterval(id);
  }, [worldId, playerPos]);

  useEffect(() => {
    const structs = STRUCTURES[world.id] ?? [];
    const logs = MISSION_LOGS[world.id] ?? [];
    const baseBlips: RadarBlip[] = [
      ...structs.map((st) => ({ x: st.x, z: st.z, kind: 'landmark' as const, label: st.kind })),
      ...logs.map((l) => ({ x: l.x, z: l.z, kind: 'log' as const, label: l.title })),
    ];
    radarEnter(world.size, baseBlips);
    (window as unknown as Record<string, unknown>).__bhRadarBase = baseBlips;
    return () => radarExit();
  }, [world.id, world.size]);

  useEffect(() => {
    audio.init();
    audio.setAmbientLevel(0.3);
    camera.far = 1600;
    camera.updateProjectionMatrix();
    setHud({
      objective: 'ابدأ المهمة — الشريط بيقولك الخطوة الجاية',
      hint: 'اتبع السهم في الخريطة — المسافة تظهر في الشريط',
      prompt: null,
      gravity: world.gravity,
      sticky: true,
    });
    return () => audio.setAmbientLevel(0);
  }, [camera, world.gravity]);

  const interactables = useMemo<Interactable[]>(() => {
    if (driving) return [];
    const list: Interactable[] = [
      {
        position: shipPos,
        label: 'الصعود للمركبة الأم',
        radius: 9,
        onInteract: () => {
          audio.chime();
          onBoard({ scrap, beacon: beaconDone });
        },
      },
      {
        position: roverAnchor,
        label: 'اركب المركبة',
        radius: 6,
        onInteract: () => {
          audio.chime();
          setDriving(true);
        },
      },
    ];
    for (const log of MISSION_LOGS[world.id] ?? []) {
      list.push({
        position: new THREE.Vector3(log.x, floor(log.x, log.z), log.z),
        label: 'قراءة سجل البعثة',
        radius: 3.6,
        onInteract: () => {
          audio.chime();
          openLog(log);
        },
      });
    }
    // The relays only wake up when the chain actually asks for them.
    const stepNow = questStep(questRef.current);
    if (stepNow?.kind === 'interact') nodeSpots.forEach((spot, i) => {
      if (nodesLit[i]) return;
      list.push({
        position: new THREE.Vector3(spot.x, floor(spot.x, spot.z), spot.z),
        label: worldId === 4 ? 'توصيل مسار الجاذبية' : worldId === 2 ? 'تشغيل المرحّل' : 'توصيل عقدة الكهرباء',
        radius: 3.6,
        onInteract: () => {
          audio.chime();
          setNodesLit((prev) => {
            const next = [...prev];
            next[i] = true;
            return next;
          });
          const next: QuestState = { ...questRef.current, nodes: questRef.current.nodes + 1 };
          questRef.current = next;
          setQuest(next);
          pushToast('وصّلت ' + next.nodes + ' ✓', 'reward');
        },
      });
    });

    if (!beaconDone) {
      list.push({
        position: beaconPos,
        label: 'تشغيل منارة المسح',
        radius: 4.2,
        onInteract: () => {
          setBeaconDone(true);
          addCredits(40);
          audio.chime();
          pushToast('المنارة اشتغلت +40', 'reward');
          tryAdvance('beacon');
        },
      });
    }
    return list;
  }, [beaconDone, beaconPos, shipPos, scrap, onBoard, driving, roverAnchor, floor, world.id, nodeSpots, nodesLit, worldId]);

  useFrame((_, delta) => {
    if (api.current) playerPos.copy(api.current.position);
    const camInfo = (window as unknown as { __bhCam?: { yaw?: number; facing?: number } }).__bhCam;
    radarMove(playerPos.x, playerPos.z, camInfo?.yaw ?? camInfo?.facing ?? 0);
    radarRefresh.current += delta;
    if (radarRefresh.current > 0.4) {
      radarRefresh.current = 0;
      const base = ((window as unknown as { __bhRadarBase?: RadarBlip[] }).__bhRadarBase ?? []).slice();
      const extra: RadarBlip[] = spots.map((sp) => ({ x: sp.x, z: sp.z, kind: 'loot' as const }));
      // The radar arrow follows the current mission step, not a fixed beacon.
      const stepNow = questStep(questRef.current);
      const spotStep = stepNow?.kind === 'reachSpot' || stepNow?.kind === 'interact';
      const objective = spotStep
        ? { x: missionSpot.x, z: missionSpot.z, kind: 'objective' as const, label: stepNow?.text ?? 'الهدف' }
        : stepNow?.kind === 'returnShip'
          ? { x: shipPos.x, z: shipPos.z, kind: 'objective' as const, label: 'المركبة الأم' }
          : { x: beaconPos.x, z: beaconPos.z, kind: 'objective' as const, label: stepNow?.text ?? 'المنارة' };
      radarSetBlips([...base, ...extra, objective, { x: shipPos.x, z: shipPos.z, kind: 'ship' as const }, { x: roverAnchor.x, z: roverAnchor.z, kind: 'rover' as const }]);
    }
    if (consumeLamp()) toggleLamp();
    if (consumeScan()) {
      if (fireScan()) {
        setPulseAt(performance.now());
        audio.chime();
        pushToast('مسح', 'reward');
        tryAdvance('scan');
      } else {
        pushToast('الماسح لسه بيشحن', 'danger');
      }
    }
    drivingRef.current = driving;
    if (rover.current) roverAnchor.copy(rover.current.position);
    if (driving) {
      if (rover.current) {
        playerPos.copy(rover.current.position);
        roverSpeed.current = rover.current.speed;
      }
      if (consumeInteract()) {
        const p = rover.current?.position;
        setSpawnAt([(p?.x ?? 0) + 2.4, 0, (p?.z ?? 0) + 2.4]);
        setMountKey((k) => k + 1);
        setDriving(false);
        audio.chime();
        return;
      }
      droveRef.current += Math.abs(roverSpeed.current) * delta;
      hudTimer.current += delta;
      if (hudTimer.current >= 0.12) {
        hudTimer.current = 0;
        const step = questStep(questRef.current);
        if (step?.kind === 'drive') {
          const withDrive = { ...questRef.current, drove: droveRef.current };
          questRef.current = withDrive;
          setQuest(withDrive);
          if (droveRef.current >= step.target) tryAdvance('drive');
        }
        const shown = questStep(questRef.current);
        setHud({
          objective: shown ? questText(shown, questRef.current) : 'استكشف بحرية — ارجع للمركبة الأم في أي وقت',
          hint: 'سرعة ' + Math.abs(roverSpeed.current).toFixed(0) + ' م/ث · جويستيك للقيادة · تفاعل = انزل',
          prompt: null,
          gravity: world.gravity,
          sticky: true,
        });
        (window as unknown as Record<string, unknown>).__bhSurface = {
          world: world.id,
          x: +playerPos.x.toFixed(1),
          z: +playerPos.z.toFixed(1),
          toShip: +playerPos.distanceTo(shipPos).toFixed(1),
          toBeacon: Math.round(playerPos.distanceTo(beaconPos)),
          beaconDone,
          scrap,
          driving: true,
          rover: rover.current
            ? {
                x: +rover.current.position.x.toFixed(1),
                z: +rover.current.position.z.toFixed(1),
                speed: +rover.current.speed.toFixed(1),
              }
            : null,
        };
      }
      return;
    }
    const gap = playerPos.distanceTo(shipPos);
    nearShip.current = gap < 11;
    hudTimer.current += delta;
    if (hudTimer.current < 0.12) return;
    hudTimer.current = 0;

    const toBeacon = Math.round(playerPos.distanceTo(beaconPos));
    const step = questStep(questRef.current);
    const toRover = playerPos.distanceTo(roverAnchor);
    const toSpot = playerPos.distanceTo(missionSpot);
    if (step?.kind === 'reachRover' && toRover < step.target) tryAdvance('reachRover');
    if (step?.kind === 'returnShip' && gap < 11) tryAdvance('returnShip');
    if (step?.kind === 'reachSpot' && toSpot < step.target) tryAdvance('reachSpot');
    if (step?.kind === 'interact' && questRef.current.nodes >= step.target) tryAdvance('interact');
    const shownStep = questStep(questRef.current);
    const objective = shownStep
      ? questText(shownStep, questRef.current, {
          distance:
            shownStep.kind === 'reachRover' ? toRover : shownStep.kind === 'reachSpot' ? toSpot : undefined,
        })
      : 'استكشف بحرية — ارجع للمركبة الأم واقلع متى شئت';
    setHud({
      objective,
      hint: nearShip.current ? 'اضغط زر تفاعل للصعود والتحم بالمركبة الأم' : 'المركبة الأم هي مركزك: إصلاح وشحن ووجهة جديدة',
      prompt: nearShip.current ? 'الصعود للمركبة الأم' : null,
      gravity: world.gravity,
      sticky: true,
    });
    (window as unknown as Record<string, unknown>).__bhSurface = {
      world: world.id,
      x: +playerPos.x.toFixed(1),
      z: +playerPos.z.toFixed(1),
      toShip: +gap.toFixed(1),
      toBeacon,
      beaconDone,
      scrap,
      driving,
      pulseAt: Math.round(pulseAt),
      scanReady: performance.now() >= 0,
      rover: rover.current
        ? { x: +rover.current.position.x.toFixed(1), z: +rover.current.position.z.toFixed(1), speed: +rover.current.speed.toFixed(1) }
        : null,
    };
  });

  return (
    <>
      <color attach="background" args={[world.sky[0]]} />
      <fogExp2 attach="fog" args={[world.sky[1], 0.0022]} />
      <SkyDome top={world.sky[0]} bottom={world.sky[1]} radius={1500} />
      <Sun target={playerPos} color={world.id === 4 ? '#ffd9a8' : '#fff4e2'} />
      <Terrain floor={floor} world={world} />
      <Landmarks world={world} floor={floor} />
      <Outposts world={world} floor={floor} />
      <Lander y={shipPos.y} accent={world.accent} near={nearShip.current} />
      <Beacon position={beaconPos} done={beaconDone} />
      <MissionProps spots={nodeSpots} lit={nodesLit} floor={floor} color={world.accent} />
      <ScanPulse targets={scanTargets} origin={playerPos} pulseAt={pulseAt} />
      <Pickups
        spots={spots}
        playerPosition={playerPos}
        height={floor}
        onCollect={(kind) => {
          if (kind === 'oxygen') {
            api.current?.refillOxygen();
            pushToast('+' + PICKUP_LABEL.oxygen, 'reward');
          } else if (kind === 'fuel') {
            api.current?.refillFuel();
            pushToast('+' + PICKUP_LABEL.fuel, 'reward');
          } else if (kind === 'coin') {
            addCredits(15);
            pushToast('عملة +15', 'reward');
          } else if (kind === 'repair') {
            api.current?.heal(25);
            pushToast('+' + PICKUP_LABEL.repair, 'reward');
          } else {
            addCredits(10);
            scrapRef.current += 1;
            setScrap(scrapRef.current);
            if (questStep(questRef.current)?.kind === 'collect') {
              const next = { ...questRef.current, scrap: scrapRef.current };
              questRef.current = next;
              setQuest(next);
              const target = questStep(next)?.target ?? 3;
              if (scrapRef.current >= target) tryAdvance('collect');
            }
            pushToast('خردة +10', 'reward');
          }
          audio.chime();
        }}
      />
      <Rover
        spawn={[roverPos.x, roverPos.y, roverPos.z]}
        floor={floor}
        mounted={driving}
        gravity={world.gravity}
        tracks={worldId === 3}
        onUpdate={(state) => {
          rover.current = state;
        }}
      />
      <Headlamp />
      <CinematicCamera target={playerPos} />
      <FootParticles ref={particles} />
      {!driving && (
      <Player
        key={mountKey}
        gravity={world.gravity}
        vacuum={world.vacuum}
        spawn={spawnAt}
        surface={surfaceKind}
        onStep={(p) => particles.current?.push(p.x, p.y, p.z, stepColor)}
        floor={floor}
        clampXZ={(p) => {
          const lim = world.size / 2 - 12;
          p.x = THREE.MathUtils.clamp(p.x, -lim, lim);
          p.z = THREE.MathUtils.clamp(p.z, -lim, lim);
        }}
        interactables={interactables}
        onReady={(a) => {
          api.current = a;
          (window as unknown as Record<string, unknown>).__bhTeleport = (x: number, z: number) => {
            a.position.set(x, floor(x, z) + 0.2, z);
          };
          (window as unknown as Record<string, unknown>).__bhO2 = (n: number) => a.drainOxygen(n);
        }}
      />
      )}
      <Effects quality={quality} />
    </>
  );
}
