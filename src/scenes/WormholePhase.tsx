import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { consumeInteract, consumeLook, input, moveVector } from '../systems/input';
import { clamp, damp } from '../systems/physics';
import { setHud, setOverlay } from '../game/state';
import { audio } from '../systems/audio';
import { addCredits } from '../game/progression';

const TUNNEL_RADIUS = 26;
const TUNNEL_LENGTH = 900;
const FLY_SPEED = 44;
const RING_RADIUS = 11.2;

interface Ring {
  z: number;
  x: number;
  y: number;
  spin: number;
}

function makeRings(count: number): Ring[] {
  const out: Ring[] = [];
  let seed = 9137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < count; i += 1) {
    const spread = Math.min(8.5, TUNNEL_RADIUS - RING_RADIUS - 2.5);
    out.push({
      z: -70 - i * 52,
      x: (rand() * 2 - 1) * spread,
      y: (rand() * 2 - 1) * spread,
      spin: rand() * Math.PI * 2,
    });
  }
  return out;
}

const vertexShader = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const fragmentShader = [
  'uniform float uTime;',
  'uniform vec3 uColorA;',
  'uniform vec3 uColorB;',
  'uniform float uRadius;',
  'uniform float uScroll;',
  'varying vec2 vUv;',
  'void main() {',
  '  float a = vUv.x * 6.28318;',
  '  float vy = vUv.y + uScroll;',
  '  float swirl = sin(a * 5.0 + uTime * 1.5 + sin(vy * 8.0 + uTime * 0.7) * 1.8);',
  '  float streak = sin(vy * 90.0 + swirl * 2.2);',
  '  float bands = smoothstep(0.05, 0.95, abs(swirl * 0.6 + streak * 0.4));',
  '  vec3 col = mix(uColorA, uColorB, bands);',
  '  col += vec3(0.55, 0.82, 1.0) * pow(bands, 7.0) * 1.6;',
  '  float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);',
  '  float streaks = pow(max(0.0, sin(a * 40.0 + vy * 260.0)), 24.0);',
  '  col += vec3(0.75, 0.92, 1.0) * streaks * 0.9;',
  '  gl_FragColor = vec4(col * edge, 1.0);',
  '}',
].join('\n');

function Tunnel() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: new THREE.Color('#0a2f5c') },
          uColorB: { value: new THREE.Color('#7fe3ff') },
          uRadius: { value: TUNNEL_RADIUS },
          uScroll: { value: 0 },
        },
        vertexShader,
        fragmentShader,
      }),
    []
  );

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    // flow the tunnel bands toward the camera so forward motion is visible
    material.uniforms.uScroll.value = ((performance.now() / 1000) * FLY_SPEED) / TUNNEL_LENGTH;
  });

  return (
    <mesh position={[0, 0, -TUNNEL_LENGTH / 2 + 40]} rotation={[Math.PI / 2, 0, 0]} material={material}>
      <cylinderGeometry args={[TUNNEL_RADIUS, TUNNEL_RADIUS, TUNNEL_LENGTH, 48, 1, true]} />
    </mesh>
  );
}

function Craft({ refObj }: { refObj: React.MutableRefObject<THREE.Group | null> }) {
  return (
    <group ref={refObj}>
      <mesh>
        <capsuleGeometry args={[0.6, 2.4, 6, 12]} />
        <meshStandardMaterial color="#d7e0ea" roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0.45, 0.7]}>
        <sphereGeometry args={[0.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshStandardMaterial color="#0d2a3d" roughness={0.1} metalness={0.9} emissive="#2a7fa8" emissiveIntensity={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.3, -0.1, 0.4]} rotation={[0, side * 0.1, side * -0.05]}>
          <mesh>
            <boxGeometry args={[1.5, 0.12, 1.3]} />
            <meshStandardMaterial color="#b8c3d1" roughness={0.45} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.14, -0.7]}>
            <cylinderGeometry args={[0.26, 0.32, 0.7, 10]} />
            <meshStandardMaterial color="#39424f" roughness={0.4} metalness={0.85} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, 1.8]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.3, 1.6, 10, 1, true]} />
        <meshBasicMaterial color="#7fd8ff" transparent opacity={0.6} />
      </mesh>
      <pointLight position={[0, 0, 2]} color="#7fd8ff" intensity={2} distance={10} />
    </group>
  );
}

export function WormholePhase({ onComplete }: { onComplete: () => void }) {
  const { camera } = useThree();
  const rings = useMemo(() => makeRings(14), []);
  const craft = useRef<THREE.Group | null>(null);
  const state = useRef({
    x: 0,
    y: 0,
    z: 0,
    prevZ: 0,
    health: 100,
    hits: 0,
    shake: 0,
    done: false,
    startMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    lastHitMs: 0,
  });
  const camPos = useMemo(() => new THREE.Vector3(0, 1.4, 9), []);
  const lookAt = useMemo(() => new THREE.Vector3(), []);
  const hudTimer = useRef(0);

  const retry = useRef<() => void>(() => undefined);
  retry.current = () => {
    const s = state.current;
    s.health = 100;
    s.z = 0;
    s.prevZ = 0;
    s.x = 0;
    s.y = 0;
    s.hits = 0;
    s.shake = 0;
    s.done = false;
    s.startMs = performance.now();
    s.lastHitMs = 0;
    input.interactQueued = false;
    overlayShown.current = false;
    setOverlay({ label: null, action: null });
    setHud({ health: 100, objective: 'اعبر الثقب الدودي — 0%', hint: 'تفادى الحلقات البرتقالية — المركبة بتتقدم لوحدها', prompt: null });
  };

  useEffect(() => () => setOverlay({ label: null, action: null }), []);

  const overlayShown = useRef(false);
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__bhHurt = (amount: number) => {
      const s = state.current;
      s.health = Math.max(0, s.health - amount);
      if (s.health <= 0) s.done = true;
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const s = state.current;

    // Dead: keep the scene alive so the touch retry can still fire.
    if (s.done) {
      if (s.health <= 0) {
        if (input.interactQueued || consumeInteract()) {
          retry.current();
        } else if (!overlayShown.current) {
          overlayShown.current = true;
          setOverlay({ label: 'إعادة المحاولة', action: () => retry.current() });
        }
      }
      return;
    }

    const look = consumeLook();
    const mv = moveVector();
    s.x = clamp(s.x + look.dx * 0.055 + mv.x * 13 * dt, -(TUNNEL_RADIUS - 4), TUNNEL_RADIUS - 4);
    s.y = clamp(s.y - look.dy * 0.055 + mv.y * 7 * dt, -(TUNNEL_RADIUS - 4), TUNNEL_RADIUS - 4);

    s.prevZ = s.z;
    const nowMs = performance.now();
    s.z = -((nowMs - s.startMs) / 1000) * FLY_SPEED;

    for (const ring of rings) {
      if (s.prevZ > ring.z && s.z <= ring.z) {
        const dx = s.x - ring.x;
        const dy = s.y - ring.y;
        const radial = Math.hypot(dx, dy);
        if (radial > RING_RADIUS - 1.6 && nowMs - s.lastHitMs > 1200) {
          s.lastHitMs = nowMs;
          s.health = Math.max(0, s.health - 15);
          s.hits += 1;
          s.shake = 0.5;
          audio.rumble();
          if (s.health <= 0) {
            s.done = true;
            setHud({
              objective: 'تحطّمت المركبة في الثقب الدودي',
              hint: 'اضغط زر إعادة المحاولة على الشاشة',
              prompt: null,
            });
            setOverlay({ label: 'إعادة المحاولة', action: () => retry.current() });
          }
        } else {
          audio.lock();
          addCredits(2);
        }
      }
    }

    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt);

    if (craft.current) {
      craft.current.position.set(s.x, s.y, -4);
      const tiltX = clamp((lookAt.x - s.x) * 0.02, -0.4, 0.4);
      craft.current.rotation.z = damp(craft.current.rotation.z, -look.dx * 0.02, 6, dt);
      craft.current.rotation.x = damp(craft.current.rotation.x, tiltX, 6, dt);
    }

    camPos.set(s.x * 0.55, s.y * 0.55 + 1.6, 9);
    camera.position.lerp(camPos, 1 - Math.exp(-6 * dt));
    if (s.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * s.shake * 0.9;
      camera.position.y += (Math.random() - 0.5) * s.shake * 0.9;
    }
    lookAt.set(s.x * 0.8, s.y * 0.8, -34);
    camera.lookAt(lookAt);

    hudTimer.current += dt;
    if (hudTimer.current > 0.14) {
      hudTimer.current = 0;
      if (!s.done) {
        const goal = TUNNEL_LENGTH - 150;
        const pct = Math.max(0, Math.min(100, Math.round((-s.z / goal) * 100)));
        setHud({
          health: Math.round(s.health),
          objective: pct < 100 ? 'اعبر الثقب الدودي — ' + pct + '%' : 'الخروج من الثقب الدودي',
          hint: 'تفادى الحلقات البرتقالية — المركبة بتتقدم لوحدها',
          prompt: null,
          gravity: 0,
        });
      }
      window.__bh = {
        phase: 'wormhole',
        x: +s.x.toFixed(2),
        y: +s.y.toFixed(2),
        z: +s.z.toFixed(1),
        health: Math.round(s.health),
        hits: s.hits,
        done: s.done,
        progress: Math.max(0, Math.min(100, Math.round((-s.z / (TUNNEL_LENGTH - 150)) * 100))),
      };
    }

    if (!s.done && s.z < -(TUNNEL_LENGTH - 150)) {
      s.done = true;
      audio.chime();
      setOverlay({ label: null, action: null });
      onComplete();
    }
  });

  return (
    <>
      <color attach="background" args={['#02030a']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[6, 10, 4]} intensity={1.4} color="#dff1ff" />
      <Tunnel />
      {rings.map((ring, i) => (
        <mesh key={i} position={[ring.x, ring.y, ring.z]} rotation={[0, 0, ring.spin]}>
          <torusGeometry args={[RING_RADIUS, 0.85, 10, 40]} />
          <meshStandardMaterial
            color="#ffb648"
            emissive="#ff8a1e"
            emissiveIntensity={1.8}
            roughness={0.4}
            metalness={0.5}
          />
        </mesh>
      ))}
      <Craft refObj={craft} />
    </>
  );
}
