import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Player, type Interactable } from '../components/Player';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { completeChapter, setHud, type Quality } from '../game/state';
import { telemetry } from '../game/telemetry';
import { terrainHeight } from '../systems/physics';
import { addCollider, clearColliders } from '../systems/colliders';
import { audio } from '../systems/audio';
import { SkyDome, DistantPlanet } from '../components/SkyDome';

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

function Terrain({ quality }: { quality: Quality }) {
  const geometry = useMemo(() => {
    const segments = quality === 'low' ? 64 : quality === 'medium' ? 96 : 140;
    const geo = new THREE.PlaneGeometry(180, 180, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const low = new THREE.Color('#242832');
    const high = new THREE.Color('#6d6455');
    const dust = new THREE.Color('#4b4034');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = terrainHeight(x, z);
      pos.setY(i, h);
      const t = THREE.MathUtils.clamp((h + 4) / 9, 0, 1);
      c.copy(low).lerp(high, t).lerp(dust, 0.28);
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
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0.04} />
    </mesh>
  );
}

function Rocks({ quality }: { quality: Quality }) {
  const rocks = useMemo(() => {
    const rand = mulberry32(20261209);
    const count = QUALITY[quality].rocks;
    const out: { pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = rand() * Math.PI * 2;
      const radius = 10 + rand() * 62;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const s = 0.9 + rand() * 2.6;
      out.push({
        pos: [x, terrainHeight(x, z) + s * 0.32, z],
        scale: [s, s * (0.6 + rand() * 0.7), s * (0.8 + rand() * 0.5)],
        rot: [rand() * 3, rand() * 3, rand() * 3],
      });
    }
    return out;
  }, [quality]);

  return (
    <group>
      {rocks.map((rock, i) => (
        <mesh
          key={i}
          position={rock.pos}
          scale={rock.scale}
          rotation={rock.rot}
          castShadow
          receiveShadow
          ref={(m) => {
            if (m) addCollider(m);
          }}
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#4c4a48" roughness={0.92} metalness={0.08} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Stars({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const rand = mulberry32(777);
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(1 - rand() * 0.85);
      const r = 420;
      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      arr[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 60;
      arr[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [count]);

  return (
    <points geometry={geometry}>
      <pointsMaterial size={2.1} color="#cfe6ff" sizeAttenuation={false} transparent opacity={0.9} />
    </points>
  );
}

function CrashSite({ onConsole }: { onConsole: (p: THREE.Vector3) => void }) {
  const beacon = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const group = useRef<THREE.Group>(null);
  const base = useMemo(() => new THREE.Vector3(7, 0, -19), []);
  base.y = terrainHeight(base.x, base.z);

  useEffect(() => {
    if (group.current) {
      group.current.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) addCollider(o);
      });
    }
    onConsole(new THREE.Vector3(base.x - 1.9, base.y + 0.9, base.z + 1.4));
  }, [base, onConsole]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (light.current) light.current.intensity = 6 + Math.sin(t * 3.2) * 3.4;
    if (beacon.current) {
      const s = 1 + Math.sin(t * 3.2) * 0.16;
      beacon.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={group} position={[base.x, base.y, base.z]} rotation={[0.12, -0.6, 0.34]}>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.35, 1.15, 3.6, 18]} />
        <meshStandardMaterial color="#9aa3ad" roughness={0.42} metalness={0.72} />
      </mesh>
      <mesh position={[0, 3.5, 0]} castShadow>
        <coneGeometry args={[1.35, 1.6, 18]} />
        <meshStandardMaterial color="#c9d2dc" roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[1.5, 1.6, 0.5, 18]} />
        <meshStandardMaterial color="#2f343c" roughness={0.85} metalness={0.3} />
      </mesh>
      <mesh position={[1.28, 1.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.18, 16]} />
        <meshStandardMaterial color="#1b2028" roughness={0.3} metalness={0.9} />
      </mesh>
      <mesh position={[-1.35, 1.6, 0.1]} rotation={[0, 0, 0.1]} castShadow>
        <boxGeometry args={[0.14, 2.1, 1.2]} />
        <meshStandardMaterial color="#ff7a1a" roughness={0.5} metalness={0.2} emissive="#ff5a00" emissiveIntensity={0.25} />
      </mesh>
      {/* console */}
      <group position={[-1.9, 0.75, 1.4]} rotation={[0, 0.5, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.9, 1.2, 0.35]} />
          <meshStandardMaterial color="#2b3038" roughness={0.6} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.28, 0.19]} rotation={[0.35, 0, 0]}>
          <boxGeometry args={[0.68, 0.42, 0.03]} />
          <meshStandardMaterial color="#0d2a38" emissive="#3ec7ff" emissiveIntensity={1.7} />
        </mesh>
        <mesh ref={beacon} position={[0, 0.66, 0]}>
          <sphereGeometry args={[0.09, 12, 10]} />
          <meshStandardMaterial color="#8ff0ff" emissive="#8ff0ff" emissiveIntensity={3} />
        </mesh>
        <pointLight ref={light} position={[0, 0.7, 0]} color="#4fd2ff" intensity={6} distance={16} />
      </group>
    </group>
  );
}

const STEPS = [
  {
    objective: 'توجّه إلى حطام المسبار واضغط زر تفاعل عند الكونسول',
    hint: 'الجويستيك للحركة، واسحب بإصبعك على يمين الشاشة للنظر',
  },
  {
    objective: 'اقفز، ثم استمر ضاغطًا على زر القفز في الهواء لتشغيل الدفع النفاث',
    hint: 'الدفع النفاث يستهلك الوقود، والوقود يتجدد على الأرض',
  },
  {
    objective: 'اجرِ مسافة 20 مترًا: اضغط زر جري ثم حرّك الجويستيك',
    hint: 'الجري غير محدود في هذه اللعبة',
  },
  {
    objective: 'أكملت التدريب. الفصل الأول قيد البناء',
    hint: 'تقدّمك محفوظ تلقائيًا',
  },
];

export function Stage1Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const consolePos = useRef(new THREE.Vector3(5, 0, -17));

  useEffect(() => {
    clearColliders();
    telemetry.reset();
  }, []);

  useEffect(() => {
    setHud({ objective: STEPS[step].objective, hint: STEPS[step].hint });
  }, [step]);

  useFrame(() => {
    if (step === 1 && telemetry.jetSeconds > 0.8) setStep(2);
    if (step === 2 && telemetry.sprintDistance > 20) {
      setStep(3);
      completeChapter(0);
      audio.chime();
      onComplete();
    }
  });

  const interactable = useMemo<Interactable | null>(
    () =>
      step === 0
        ? {
            position: consolePos.current,
            label: 'تفاعل مع الكونسول',
            radius: 3.2,
            onInteract: () => {
              audio.chime();
              setStep(1);
            },
          }
        : null,
    [step]
  );

  return (
    <>
      <color attach="background" args={['#05080f']} />
      <fogExp2 attach="fog" args={['#0a1220', QUALITY[quality].fogDensity]} />
      <ambientLight intensity={0.22} />
      <hemisphereLight args={['#5d7fa8', '#2a221c', 0.55]} />
      <directionalLight
        position={[38, 54, 22]}
        intensity={2.1}
        color="#ffe6c4"
        castShadow
        shadow-mapSize-width={QUALITY[quality].shadowMap}
        shadow-mapSize-height={QUALITY[quality].shadowMap}
        shadow-camera-left={-46}
        shadow-camera-right={46}
        shadow-camera-top={46}
        shadow-camera-bottom={-46}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-bias={-0.0006}
      />
      <SkyDome top="#03060d" bottom="#22344f" />
      <DistantPlanet position={[-150, 120, -240]} radius={34} color="#2b4f74" glow="#6fb4ff" />
      <Stars count={QUALITY[quality].stars} />
      <Terrain quality={quality} />
      <Rocks quality={quality} />
      <CrashSite onConsole={(p) => consolePos.current.copy(p)} />
      <Player gravity={1.0} spawn={[0, 0, 10]} interactable={interactable} />
      <Effects quality={quality} />
    </>
  );
}
