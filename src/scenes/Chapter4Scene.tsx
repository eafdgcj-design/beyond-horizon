import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ship, type ShipHandle } from '../components/Ship';
import { SkyDome } from '../components/SkyDome';
import { Effects } from './Effects';
import { QUALITY } from '../game/quality';
import { completeChapter, setHud, type Quality } from '../game/state';
import { consumeInteract } from '../systems/input';
import { audio } from '../systems/audio';
import { addCredits } from '../game/progression';
import { pushToast } from '../game/toast';

const PORTAL = new THREE.Vector3(0, 0, -170);

const diskVertex = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const diskFragment = [
  'uniform float uTime;',
  'varying vec2 vUv;',
  'void main() {',
  '  vec2 p = vUv - 0.5;',
  '  float r = length(p) * 2.0;',
  '  float ang = atan(p.y, p.x);',
  '  float band = smoothstep(0.30, 0.62, r) * smoothstep(1.0, 0.72, r);',
  '  float swirl = sin(ang * 7.0 - r * 24.0 - uTime * 3.0) * 0.5 + 0.5;',
  '  vec3 hot = mix(vec3(1.0, 0.55, 0.18), vec3(1.0, 0.97, 0.88), swirl);',
  '  vec3 col = hot * band * (0.55 + swirl * 0.9);',
  '  float lens = smoothstep(0.34, 0.30, r) * smoothstep(0.20, 0.26, r);',
  '  col += vec3(1.0, 0.92, 0.75) * lens * 2.0;',
  '  float hole = smoothstep(0.24, 0.06, r);',
  '  col *= (1.0 - hole);',
  '  gl_FragColor = vec4(col, clamp(band + lens, 0.0, 1.0));',
  '}',
].join('\n');

/** Gargantua: event horizon, accretion disk and a lensed photon ring. */
function Gargantua({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const disk = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: diskVertex,
        fragmentShader: diskFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    if (disk.current) disk.current.rotation.z = state.clock.elapsedTime * 0.08;
  });
  return (
    <group position={position} scale={scale}>
      <mesh>
        <sphereGeometry args={[34, 32, 24]} />
        <meshBasicMaterial color="#02030a" />
      </mesh>
      <mesh rotation={[Math.PI / 2 - 0.22, 0, 0]} material={material}>
        <planeGeometry args={[300, 300]} />
      </mesh>
      <mesh ref={disk} rotation={[Math.PI / 2 - 0.22, 0, 0]}>
        <torusGeometry args={[44, 0.7, 8, 90]} />
        <meshBasicMaterial color="#ffe6b0" transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[0, 0, 0]}>
        <torusGeometry args={[36, 1.1, 10, 80]} />
        <meshBasicMaterial color="#ffd08a" transparent opacity={0.5} />
      </mesh>
      <pointLight color="#ffb35c" intensity={3.4} distance={600} />
    </group>
  );
}

function Portal({ position, open }: { position: THREE.Vector3; open: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring.current) {
      ring.current.rotation.z = t * 0.8;
      ring.current.scale.setScalar(1 + Math.sin(t * 2.2) * 0.06);
    }
    if (core.current) {
      const mat = core.current.material as THREE.MeshBasicMaterial;
      mat.opacity = open ? 0.45 + Math.sin(t * 3.4) * 0.15 : 0.15;
    }
  });
  return (
    <group position={position}>
      <mesh ref={ring}>
        <torusGeometry args={[16, 1.4, 12, 60]} />
        <meshStandardMaterial color="#9fe8ff" emissive="#4fd0ff" emissiveIntensity={2.6} />
      </mesh>
      <mesh ref={core}>
        <sphereGeometry args={[14, 24, 18]} />
        <meshBasicMaterial color="#bfefff" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <pointLight color="#7fe0ff" intensity={12} distance={140} />
    </group>
  );
}

function Lattice({ offset, scale = 1 }: { offset?: [number, number, number]; scale?: number } = {}) {
  const geometry = useMemo(() => {
    const pts: number[] = [];
    const layers = [-60, -30, 0, 30, 60];
    const extent = 190;
    const step = 38;
    for (const y of layers) {
      for (let x = -extent; x <= extent; x += step) {
        pts.push(x, y, -extent, x, y, extent);
      }
      for (let z = -extent; z <= extent; z += step) {
        pts.push(-extent, y, z, extent, y, z);
      }
    }
    for (const x of [-152, -76, 76, 152]) {
      for (const z of [-152, -76, 76, 152]) {
        pts.push(x, -60, z, x, 60, z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);

  const threads = useMemo(
    () =>
      Array.from({ length: 26 }).map((_, i) => {
        const a = (i / 26) * Math.PI * 2;
        const r = 60 + (i % 5) * 24;
        return {
          pos: [Math.cos(a) * r, Math.sin(i * 1.7) * 46, -70 + Math.sin(a) * r] as [number, number, number],
          len: 26 + (i % 4) * 22,
          rot: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI] as [number, number, number],
        };
      }),
    []
  );

  return (
    <group position={offset} scale={scale}>
      <lineSegments geometry={geometry}>
        <lineBasicMaterial color="#5fd8ff" transparent opacity={0.22} />
      </lineSegments>
      {threads.map((t, i) => (
        <mesh key={i} position={t.pos} rotation={t.rot}>
          <cylinderGeometry args={[0.16, 0.16, t.len, 5, 1, true]} />
          <meshBasicMaterial color={i % 3 === 0 ? '#ffd08a' : '#7fe8ff'} transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

interface QuantumNode {
  id: number;
  pos: THREE.Vector3;
}

export function Chapter4Scene({ quality, onComplete }: { quality: Quality; onComplete: () => void }) {
  const [phase, setPhase] = useState<'slingshot' | 'tesseract'>('slingshot');
  const [aligned, setAligned] = useState<boolean[]>([false, false, false, false]);
  const [level, setLevel] = useState<1 | 2>(1);
  const [chosen, setChosen] = useState<'send' | 'stay' | null>(null);
  const ship = useRef<ShipHandle | null>(null);
  const done = useRef(false);
  const hudTimer = useRef(0);
  const mirror = useRef({ aligned: [false, false, false, false] });

  const nodes = useMemo<QuantumNode[]>(
    () => [
      { id: 0, pos: new THREE.Vector3(-72, -28, -70) },
      { id: 1, pos: new THREE.Vector3(78, 26, -96) },
      { id: 2, pos: new THREE.Vector3(-60, 34, -140) },
      { id: 3, pos: new THREE.Vector3(64, -32, -150) },
    ],
    []
  );
  const corePos = useMemo(() => new THREE.Vector3(0, 0, -186), []);
  const gatePos = useMemo(() => new THREE.Vector3(0, -62, -186), []);
  const core2Pos = useMemo(() => new THREE.Vector3(0, -30, -252), []);
  const sendPos = useMemo(() => new THREE.Vector3(-34, -30, -252), []);
  const stayPos = useMemo(() => new THREE.Vector3(34, -30, -252), []);
  const activeCore = level === 1 ? corePos : core2Pos;
  const allAligned = aligned.every(Boolean);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).__bh4 = {
      nodes: nodes.map((n) => ({ x: n.pos.x, y: n.pos.y, z: n.pos.z })),
      core: { x: corePos.x, y: corePos.y, z: corePos.z },
      portal: { x: PORTAL.x, y: PORTAL.y, z: PORTAL.z },
      phase,
      aligned: [...aligned],
    };
  }, [aligned, corePos, nodes, phase]);

  useEffect(() => {
    audio.setAmbientLevel(0.2);
    return () => audio.setAmbientLevel(0);
  }, []);

  const finish = (ending: 'send' | 'stay') => {
    if (done.current) return;
    done.current = true;
    setChosen(ending);
    try {
      localStorage.setItem('bh.ending.v1', ending);
    } catch {
      /* storage can be blocked; the ending still shows this session */
    }
    audio.chime();
    addCredits(150);
    pushToast('+150');
    completeChapter(4);
    onComplete();
  };

  const assist = useMemo(() => ({ target: PORTAL, active: false }), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = ship.current;
    hudTimer.current += dt;
    if (!s) return;

    if (phase === 'slingshot') {
      const distance = s.position.distanceTo(PORTAL);
      assist.active = false;
      if (hudTimer.current > 0.14) {
        hudTimer.current = 0;
        setHud({
          objective: 'انزلق حول غارغانتوا وادخل إلى التيسراكت — ' + distance.toFixed(0) + ' م',
          hint: 'دفعة = محركات، فرامل = إبطاء · حاذِ الحلقة المتوهجة',
          prompt: distance < 26 ? 'دخول التيسراكت' : null,
          gravity: 0,
          sticky: true,
        });
      }
      if (distance < 26 || (distance < 40 && consumeInteract())) {
        setPhase('tesseract');
        audio.lock();
        setHud({ objective: 'حاذِ عقد البيانات الكمية الأربع', hint: 'اقترب من العقدة واضغط تفاعل', prompt: null });
      }
      return;
    }

    // tesseract: align four quantum nodes, then transmit from the core
    let prompt: string | null = null;
    const m = mirror.current;
    if (!m.aligned.every(Boolean)) {
      let best = -1;
      let bestDist = 22;
      nodes.forEach((n, i) => {
        if (m.aligned[i]) return;
        const d = s.position.distanceTo(n.pos);
        if (d < bestDist) {
          best = i;
          bestDist = d;
        }
      });
      if (best >= 0) {
        prompt = 'محاذاة عقدة البيانات';
        if (consumeInteract()) {
          m.aligned = m.aligned.map((v, i) => (i === best ? true : v));
          setAligned([...m.aligned]);
          audio.lock();
          addCredits(15);
          pushToast('+15');
        }
      }
    } else if (level === 1) {
      if (s.position.distanceTo(gatePos) < 26) {
        prompt = 'انزل للمستوى الثاني';
        if (consumeInteract()) {
          setLevel(2);
          audio.lock();
          addCredits(30);
          pushToast('+30', 'reward');
        }
      }
    } else {
      const dSend = s.position.distanceTo(sendPos);
      const dStay = s.position.distanceTo(stayPos);
      if (dSend < 22 && dSend <= dStay) {
        prompt = 'ابعت الرسالة للأرض';
        if (consumeInteract()) finish('send');
      } else if (dStay < 22) {
        prompt = 'ابقَ في التيسراكت';
        if (consumeInteract()) finish('stay');
      }
    }

    if (hudTimer.current > 0.14) {
      hudTimer.current = 0;
      const count = m.aligned.filter(Boolean).length;
      const objective = !m.aligned.every(Boolean)
        ? 'حاذِ عقد البيانات الكمية — ' + count + ' من 4'
        : level === 1
          ? 'انزل للحلقة السفلية — المستوى الثاني من التيسراكت (' + s.position.distanceTo(gatePos).toFixed(0) + ' م)'
          : 'اقترب من أحد القرارين واضغط تفاعل: «ابعت الرسالة» أو «ابقَ»';
      const hint = !m.aligned.every(Boolean)
        ? 'العقد في طبقات مختلفة: لف المركبة بالجويستيك واصعد فوق أو تحت'
        : level === 1
          ? 'الحلقة المتوهجة تحتك في نفس المستوى — نزّل المركبة عليها'
          : 'القرار النهائي: الرسالة بتوصل الأرض، والبقاء بيسيبك جوه التيسراكت';
      setHud({ objective, hint, prompt, gravity: 0, sticky: true });
      (window as unknown as Record<string, unknown>).__bh = {
        phase: 'tesseract',
        aligned: [...m.aligned],
        level,
        pos: { x: +s.position.x.toFixed(1), y: +s.position.y.toFixed(1), z: +s.position.z.toFixed(1) },
        coreDist: +s.position.distanceTo(corePos).toFixed(1),
      };
    }
  });

  return (
    <>
      <color attach="background" args={['#010206']} />
      <SkyDome top="#01030a" bottom="#0a1424" radius={900} stars={1.4} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={['#9fd0ff', '#0a1020', 0.45]} />
      <directionalLight position={[120, 90, 60]} intensity={1.2} color="#fff2dd" />
      <Gargantua position={[-260, 40, -520]} scale={1.6} />
      {phase === 'slingshot' && <Portal position={PORTAL} open />}
      {phase === 'tesseract' && (
        <>
          <Lattice />
          {nodes.map((n, i) => (
            <group key={n.id} position={n.pos}>
              <mesh>
                <octahedronGeometry args={[3.4, 0]} />
                <meshStandardMaterial
                  color={aligned[i] ? '#a8f2ff' : '#2f5464'}
                  emissive={aligned[i] ? '#4fe0ff' : '#0d2430'}
                  emissiveIntensity={aligned[i] ? 3 : 0.5}
                />
              </mesh>
              <pointLight color="#4fe0ff" intensity={aligned[i] ? 12 : 3} distance={40} />
            </group>
          ))}
          <group position={gatePos}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[9, 0.6, 10, 40]} />
              <meshStandardMaterial
                color={allAligned ? '#7ff2ff' : '#2b4652'}
                emissive={allAligned ? '#4fe0ff' : '#102a34'}
                emissiveIntensity={allAligned ? 3 : 0.4}
              />
            </mesh>
            <pointLight color="#4fe0ff" intensity={allAligned ? 14 : 2} distance={70} />
          </group>
          {level === 2 && (
            <group>
              <Lattice offset={[0, -30, -252]} scale={0.7} />
              <group position={core2Pos}>
                <mesh>
                  <icosahedronGeometry args={[6, 1]} />
                  <meshStandardMaterial color="#fff2c4" emissive="#ffcf6a" emissiveIntensity={3} />
                </mesh>
                <pointLight color="#ffcf6a" intensity={22} distance={90} />
              </group>
              {[
                { pos: sendPos, tone: '#7ff2ff', label: 'send' },
                { pos: stayPos, tone: '#ff9ad6', label: 'stay' },
              ].map((d) => (
                <group key={d.label} position={d.pos}>
                  <mesh position={[0, 4, 0]}>
                    <boxGeometry args={[4, 10, 4]} />
                    <meshStandardMaterial color="#1b2a36" emissive={d.tone} emissiveIntensity={0.9} />
                  </mesh>
                  <mesh position={[0, 10.4, 0]}>
                    <octahedronGeometry args={[2.2, 0]} />
                    <meshStandardMaterial color={d.tone} emissive={d.tone} emissiveIntensity={2.6} />
                  </mesh>
                  <pointLight color={d.tone} intensity={12} distance={50} position={[0, 8, 0]} />
                </group>
              ))}
            </group>
          )}
          <group position={corePos}>
            <mesh>
              <icosahedronGeometry args={[7, 1]} />
              <meshStandardMaterial
                color={allAligned ? '#fff2c4' : '#3a4a55'}
                emissive={allAligned ? '#ffcf6a' : '#121c24'}
                emissiveIntensity={allAligned ? 3.2 : 0.6}
              />
            </mesh>
            <pointLight color="#ffcf6a" intensity={allAligned ? 26 : 4} distance={90} />
          </group>
        </>
      )}
      <Ship onUpdate={(s) => (ship.current = s)} assist={assist} />
      <Effects quality={quality} />
    </>
  );
}
