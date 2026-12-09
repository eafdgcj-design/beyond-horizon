import { useMemo } from 'react';
import * as THREE from 'three';

/** Gradient sky dome: cheap, no textures, works on low-end phones. */
export function SkyDome({
  top = '#04070f',
  bottom = '#1c2b44',
  radius = 500,
  stars = 1,
}: {
  top?: string;
  bottom?: string;
  radius?: number;
  stars?: number;
}) {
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
          starAmount: { value: stars },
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
          'uniform float starAmount;',
          'varying vec3 vWorld;',
          'float hash13(vec3 p) {',
          '  p = fract(p * 0.1031);',
          '  p += dot(p, p.yzx + 33.33);',
          '  return fract((p.x + p.y) * p.z);',
          '}',
          'void main() {',
          '  float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;',
          '  float t = pow(max(h, 0.0), exponent);',
          '  vec3 col = mix(bottomColor, topColor, t);',
          '  vec3 dir = normalize(vWorld);',
          '  vec3 cell = floor(dir * 900.0);',
          '  float rnd = hash13(cell);',
          '  float star = step(0.9985, rnd) * smoothstep(-0.02, 0.30, dir.y);',
          '  float twinkle = 0.65 + 0.35 * hash13(cell + 7.0);',
          '  col += vec3(0.82, 0.90, 1.0) * star * twinkle * starAmount;',
          '  gl_FragColor = vec4(col, 1.0);',
          '}',
        ].join('\n'),
      }),
    [top, bottom, stars]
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
