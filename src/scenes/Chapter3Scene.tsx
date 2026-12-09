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

const STATION: [number, number] = [-6, -34];
const NODE_SPOTS: [number, number][] = [
  [10, -26],
  [-22, -30],
  [-4, -52],
];
const GENERATOR_SPOT: [number, number] = [-6, -22];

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

export function Chapter3Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [nodes, setNodes] = useState<boolean[]>([false, false, false]);
  const [generatorOn, setGeneratorOn] = useState(false);
  const [done, setDone] = useState(false);
  const playerApi = useRef<{
    position: THREE.Vector3;
    damage: (n: number) => void;
    refill?: () => void;
    drainOxygen?: (amount: number) => void;
  } | null>(null);
  const stormOn = useRef(false);
  const mirror = useRef({ nodes: [false, false, false], generator: false, done: false });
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
    hudTimer.current += dt;
    if (hudTimer.current < 0.25) return;
    hudTimer.current = 0;
    const p = playerApi.current?.position;
    const m = mirror.current;
    const lit = m.nodes.filter(Boolean).length;
    let objective = 'اتبع نبض الإشارة للوصول إلى المحطة المهجورة';
    let hint = 'الجاذبية 0.80G — قفزاتك أطول، استغلها لتجاوز الشقوق';
    if (p) {
      const d = Math.hypot(p.x - stationPos.x, p.z - stationPos.z);
      if (d > 14) hint = 'إشارة الراديو: ' + d.toFixed(0) + ' م — اتبع الضوء الأزرق النابض';
    }
    if (lit > 0 || m.generator || true) {
      if (!allNodes && p && Math.hypot(p.x - stationPos.x, p.z - stationPos.z) < 40) {
        objective = 'أعد تشغيل عقد الطاقة الثلاث — ' + lit + ' من 3';
        hint = 'اضغط تفاعل عند كل عقدة';
      }
    }
    if (allNodes && !m.generator) {
      objective = 'شغّل المولّد الرئيسي';
      hint = 'اضغط تفاعل عند المولّد أمام المحطة';
    }
    if (m.generator) {
      objective = 'أعد تشغيل جهاز الإرسال';
      hint = 'اضغط تفاعل عند لوحة المحطة';
    }
    if (stormOn.current) hint = 'عاصفة جليدية — الرؤية شبه معدومة والأكسجين بينفد أسرع';
    setHud({ objective, hint, gravity: 0.8 });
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
      list.push({
        position: consolePos,
        label: 'إعادة تشغيل جهاز الإرسال',
        radius: 4.2,
        onInteract: finish,
      });
    }
    return list;
  }, [allNodes, consolePos, done, generatorOn, generatorPos, nodePositions, nodes, stationPos]);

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
      <Player
        gravity={0.8}
        vacuum
        spawn={[0, 0, 16]}
        interactables={interactables}
        onReady={(api) => {
          playerApi.current = api;
        }}
      />
      <Effects quality={quality} />
    </>
  );
}
