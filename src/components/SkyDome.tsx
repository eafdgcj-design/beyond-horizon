import { useMemo } from 'react';
import * as THREE from 'three';

/** Gradient sky dome: cheap, no textures, works on low-end phones. */
export function SkyDome({ top = '#04070f', bottom = '#1c2b44', radius = 500 }: { top?: string; bottom?: string; radius?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          topColor: { value: new THREE.Color(top) },
          bottomColor: { value: new THREE.Color(bottom) },
          offset: { value: 40 },
          exponent: { value: 0.85 },
        },
        vertexShader: [
          'varying vec3 vWorld;',
          'void main() {',
          '  vec4 wp = modelMatrix * vec4(position, 1.0);',
          '  vWorld = wp.xyz;',
          '  gl_Position = projectionMatrix * viewMatrix * wp;',
          '}',
        ].join('\n'),
        fragmentShader: [
          'uniform vec3 topColor;',
          'uniform vec3 bottomColor;',
          'uniform float offset;',
          'uniform float exponent;',
          'varying vec3 vWorld;',
          'void main() {',
          '  float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;',
          '  float t = pow(max(h, 0.0), exponent);',
          '  gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);',
          '}',
        ].join('\n'),
      }),
    [top, bottom]
  );

  return (
    <mesh material={material} frustumCulled={false}>
      <sphereGeometry args={[radius, 32, 20]} />
    </mesh>
  );
}

/** A distant world hanging in the sky for scale and atmosphere. */
export function DistantPlanet({
  position,
  radius,
  color,
  glow,
}: {
  position: [number, number, number];
  radius: number;
  color: string;
  glow: string;
}) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[radius, 32, 24]} />
        <meshStandardMaterial color={color} roughness={0.9} metalness={0.05} emissive={glow} emissiveIntensity={0.35} />
      </mesh>
      <mesh scale={1.06}>
        <sphereGeometry args={[radius, 24, 18]} />
        <meshBasicMaterial color={glow} transparent opacity={0.12} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}
