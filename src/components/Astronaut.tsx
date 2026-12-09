import { forwardRef, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';

export interface AstronautAnimState {
  speed: number;
  maxSpeed: number;
  grounded: boolean;
  jetting: boolean;
  dt: number;
}

export interface AstronautHandle {
  animate: (s: AstronautAnimState) => void;
}

const SUIT = '#e6ecf4';
const SUIT_SHADE = '#b9c4d2';
const ACCENT = '#ff7a1a';
const JOINT = '#232a34';
const VISOR = '#0a2a3d';

export const Astronaut = forwardRef<AstronautHandle, { scale?: number }>(function Astronaut(
  { scale = 1 },
  ref
) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const flames = useRef<THREE.Group>(null);
  const phase = useRef(0);

  useImperativeHandle(ref, () => ({
    animate({ speed, maxSpeed, grounded, jetting, dt }: AstronautAnimState) {
      const t = performance.now() / 1000;
      const norm = Math.min(1, speed / Math.max(0.001, maxSpeed));

      if (grounded) phase.current += dt * (2.2 + norm * 7.5);

      const swing = grounded ? Math.sin(phase.current) * (0.12 + norm * 0.72) : 0;

      if (leftLeg.current && rightLeg.current) {
        if (grounded) {
          leftLeg.current.rotation.x = swing;
          rightLeg.current.rotation.x = -swing;
        } else {
          leftLeg.current.rotation.x += (0.42 - leftLeg.current.rotation.x) * Math.min(1, dt * 8);
          rightLeg.current.rotation.x += (-0.22 - rightLeg.current.rotation.x) * Math.min(1, dt * 8);
        }
      }

      if (leftArm.current && rightArm.current) {
        if (jetting) {
          leftArm.current.rotation.x += (0.95 - leftArm.current.rotation.x) * Math.min(1, dt * 9);
          rightArm.current.rotation.x += (0.95 - rightArm.current.rotation.x) * Math.min(1, dt * 9);
          leftArm.current.rotation.z += (0.35 - leftArm.current.rotation.z) * Math.min(1, dt * 9);
          rightArm.current.rotation.z += (-0.35 - rightArm.current.rotation.z) * Math.min(1, dt * 9);
        } else {
          leftArm.current.rotation.x = -swing * 0.85;
          rightArm.current.rotation.x = swing * 0.85;
          leftArm.current.rotation.z += (0.08 - leftArm.current.rotation.z) * Math.min(1, dt * 6);
          rightArm.current.rotation.z += (-0.08 - rightArm.current.rotation.z) * Math.min(1, dt * 6);
        }
      }

      if (torso.current) {
        const breath = Math.sin(t * 1.6) * 0.008;
        torso.current.position.y = 0.92 + (grounded ? Math.abs(Math.sin(phase.current)) * 0.035 * norm : 0) + breath;
        torso.current.rotation.z = Math.sin(phase.current * 0.5) * 0.02 * norm;
        torso.current.rotation.x = norm * 0.09;
      }

      if (head.current) {
        head.current.rotation.y = Math.sin(t * 0.6) * 0.08 * (1 - norm);
        head.current.rotation.x = -norm * 0.08;
      }

      if (flames.current) {
        const visible = jetting;
        flames.current.visible = visible;
        if (visible) {
          const flicker = 0.8 + Math.random() * 0.5;
          flames.current.scale.set(1, flicker, 1);
        }
      }
    },
  }));

  return (
    <group ref={root} scale={scale} name="astronaut">
      {/* legs */}
      <group ref={leftLeg} position={[-0.16, 0.92, 0]}>
        <mesh position={[0, -0.45, 0]} castShadow>
          <capsuleGeometry args={[0.128, 0.52, 4, 12]} />
          <meshStandardMaterial color={SUIT} roughness={0.6} metalness={0.05} />
        </mesh>
        <mesh position={[0, -0.85, 0.04]} castShadow>
          <boxGeometry args={[0.23, 0.19, 0.36]} />
          <meshStandardMaterial color={JOINT} roughness={0.75} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.16, 0.92, 0]}>
        <mesh position={[0, -0.45, 0]} castShadow>
          <capsuleGeometry args={[0.128, 0.52, 4, 12]} />
          <meshStandardMaterial color={SUIT} roughness={0.6} metalness={0.05} />
        </mesh>
        <mesh position={[0, -0.85, 0.04]} castShadow>
          <boxGeometry args={[0.23, 0.19, 0.36]} />
          <meshStandardMaterial color={JOINT} roughness={0.75} />
        </mesh>
      </group>

      {/* pelvis */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.12, 4, 12]} />
        <meshStandardMaterial color={SUIT_SHADE} roughness={0.6} metalness={0.08} />
      </mesh>

      {/* torso */}
      <group ref={torso} position={[0, 0.92, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <capsuleGeometry args={[0.24, 0.34, 6, 14]} />
          <meshStandardMaterial color={SUIT} roughness={0.55} metalness={0.08} />
        </mesh>
        {/* chest plate */}
        <mesh position={[0, 0.34, 0.17]} castShadow>
          <boxGeometry args={[0.3, 0.22, 0.08]} />
          <meshStandardMaterial color={SUIT_SHADE} roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.34, 0.22]}>
          <boxGeometry args={[0.09, 0.09, 0.02]} />
          <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={1.4} />
        </mesh>
        {/* backpack / life support */}
        <mesh position={[0, 0.34, -0.2]} castShadow>
          <boxGeometry args={[0.42, 0.44, 0.18]} />
          <meshStandardMaterial color={SUIT_SHADE} roughness={0.6} metalness={0.15} />
        </mesh>
        <mesh position={[-0.1, 0.0, -0.3]} castShadow>
          <cylinderGeometry args={[0.048, 0.052, 0.22, 10]} />
          <meshStandardMaterial color={JOINT} roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0.1, 0.0, -0.3]} castShadow>
          <cylinderGeometry args={[0.048, 0.052, 0.22, 10]} />
          <meshStandardMaterial color={JOINT} roughness={0.4} metalness={0.6} />
        </mesh>
        <group ref={flames} visible={false} position={[0, -0.02, -0.3]}>
          <mesh position={[-0.12, -0.22, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.075, 0.55, 8, 1, true]} />
            <meshBasicMaterial color="#7fd4ff" transparent opacity={0.75} />
          </mesh>
          <mesh position={[0.12, -0.22, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.075, 0.55, 8, 1, true]} />
            <meshBasicMaterial color="#7fd4ff" transparent opacity={0.75} />
          </mesh>
          <pointLight color="#6fc9ff" intensity={2.2} distance={4} />
        </group>
        {/* head + helmet */}
        <group ref={head} position={[0, 0.66, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.21, 20, 16]} />
            <meshStandardMaterial color={SUIT} roughness={0.35} metalness={0.25} />
          </mesh>
          <mesh position={[0, -0.01, 0.1]}>
            <sphereGeometry args={[0.165, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial
              color={VISOR}
              roughness={0.06}
              metalness={0.95}
              emissive="#0d4a66"
              emissiveIntensity={0.5}
            />
          </mesh>
          <mesh position={[0.17, 0.06, 0.1]}>
            <sphereGeometry args={[0.026, 8, 8]} />
            <meshStandardMaterial color="#9ff0ff" emissive="#9ff0ff" emissiveIntensity={2.2} />
          </mesh>
        </group>
        {/* arms */}
        <group ref={leftArm} position={[-0.3, 0.56, 0]}>
          <mesh position={[0, -0.26, 0]} castShadow>
            <capsuleGeometry args={[0.088, 0.34, 4, 10]} />
            <meshStandardMaterial color={SUIT} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.5, 0]} castShadow>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color={ACCENT} roughness={0.5} />
          </mesh>
        </group>
        <group ref={rightArm} position={[0.3, 0.56, 0]}>
          <mesh position={[0, -0.26, 0]} castShadow>
            <capsuleGeometry args={[0.088, 0.34, 4, 10]} />
            <meshStandardMaterial color={SUIT} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.5, 0]} castShadow>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color={ACCENT} roughness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
});
