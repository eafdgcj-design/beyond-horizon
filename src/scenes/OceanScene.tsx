import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

/**
 * Gerstner-style ocean: three summed directional waves with analytic normals,
 * Fresnel sky reflection and a sharp sun glint. No textures, cheap enough for phones.
 */
const oceanVertex = [
  'uniform float uTime;',
  'varying vec3 vWorld;',
  'varying vec3 vNorm;',
  'varying float vHeight;',
  'void main() {',
  '  vec3 pos = position;',
  '  vec2 p = pos.xy;',
  '  float t = uTime;',
  '  vec2 d0 = normalize(vec2(1.0, 0.35));',
  '  vec2 d1 = normalize(vec2(-0.45, 1.0));',
  '  vec2 d2 = normalize(vec2(0.75, -0.65));',
  '  vec2 d3 = normalize(vec2(-0.9, -0.35));',
  '  float k0 = 0.10, a0 = 1.35, s0 = 1.05;',
  '  float k1 = 0.17, a1 = 0.80, s1 = 1.45;',
  '  float k2 = 0.31, a2 = 0.40, s2 = 2.10;',
  '  float k3 = 0.62, a3 = 0.15, s3 = 3.10;',
  '  float ph0 = dot(d0, p) * k0 + t * s0;',
  '  float ph1 = dot(d1, p) * k1 + t * s1;',
  '  float ph2 = dot(d2, p) * k2 + t * s2;',
  '  float ph3 = dot(d3, p) * k3 + t * s3;',
  '  float h = a0 * sin(ph0) + a1 * sin(ph1) + a2 * sin(ph2) + a3 * sin(ph3);',
  '  float dhx = a0 * k0 * d0.x * cos(ph0) + a1 * k1 * d1.x * cos(ph1) + a2 * k2 * d2.x * cos(ph2) + a3 * k3 * d3.x * cos(ph3);',
  '  float dhy = a0 * k0 * d0.y * cos(ph0) + a1 * k1 * d1.y * cos(ph1) + a2 * k2 * d2.y * cos(ph2) + a3 * k3 * d3.y * cos(ph3);',
  '  vec2 chop = d0 * (a0 * 0.45 * cos(ph0)) + d1 * (a1 * 0.40 * cos(ph1)) + d2 * (a2 * 0.30 * cos(ph2));',
  '  p += chop;',
  '  pos.xy = p;',
  '  pos.z = h;',
  '  vec4 wp = modelMatrix * vec4(pos, 1.0);',
  '  vWorld = wp.xyz;',
  '  vHeight = h;',
  '  vNorm = normalize(vec3(-dhx, 1.0, dhy));',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const oceanFragment = [
  'uniform float uTime;',
  'uniform vec3 uDeep;',
  'uniform vec3 uShallow;',
  'uniform vec3 uSky;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunColor;',
  'varying vec3 vWorld;',
  'varying vec3 vNorm;',
  'varying float vHeight;',
  'void main() {',
  '  vec3 N = normalize(vNorm);',
  '  vec3 V = normalize(cameraPosition - vWorld);',
  '  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
  '  vec3 base = mix(uDeep, uShallow, clamp(vHeight * 0.32 + 0.46, 0.0, 1.0));',
  '  vec3 col = mix(base, uSky, clamp(fres * 0.9, 0.0, 1.0));',
  '  vec3 H = normalize(uSunDir + V);',
  '  float spec = pow(max(dot(N, H), 0.0), 110.0);',
  '  float crest = smoothstep(1.1, 2.4, vHeight);',
  '  col += vec3(0.78, 0.92, 1.0) * crest * 0.22;',
  '  col += uSunColor * spec * 2.2;',
  '  float rim = pow(1.0 - max(dot(N, V), 0.0), 6.0);',
  '  col += vec3(0.35, 0.7, 0.95) * rim * 0.15;',
  '  gl_FragColor = vec4(col, 1.0);',
  '}',
].join('\n');

export function Ocean({ level = 0.6 }: { level?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color('#04202f') },
          uShallow: { value: new THREE.Color('#2b8fae') },
          uSky: { value: new THREE.Color('#9ccbe4') },
          uSunDir: { value: new THREE.Vector3(0.42, 0.62, -0.66).normalize() },
          uSunColor: { value: new THREE.Color('#ffe6c4') },
        },
        vertexShader: oceanVertex,
        fragmentShader: oceanFragment,
      }),
    []
  );

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, level, 0]} material={material}>
      <planeGeometry args={[520, 520, 150, 150]} />
    </mesh>
  );
}

const holeVertex = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const holeFragment = [
  'uniform float uTime;',
  'varying vec2 vUv;',
  'void main() {',
  '  vec2 p = vUv - 0.5;',
  '  float r = length(p) * 2.0;',
  '  float ang = atan(p.y, p.x);',
  '  float disk = smoothstep(0.66, 0.30, r) * smoothstep(0.20, 0.32, r);',
  '  float swirl = sin(ang * 6.0 + r * 26.0 - uTime * 2.2) * 0.5 + 0.5;',
  '  vec3 hot = mix(vec3(1.0, 0.66, 0.26), vec3(1.0, 0.97, 0.9), swirl);',
  '  vec3 col = hot * disk * (0.8 + swirl * 0.7);',
  '  float ring = smoothstep(0.40, 0.33, r) * smoothstep(0.22, 0.30, r);',
  '  col += vec3(1.0, 0.92, 0.74) * ring * 1.8;',
  '  float core = smoothstep(0.26, 0.02, r);',
  '  col *= (1.0 - core * 0.96);',
  '  float halo = smoothstep(0.95, 0.30, r) * 0.35;',
  '  col += vec3(1.0, 0.72, 0.4) * halo;',
  '  float alpha = clamp(disk + ring + halo * 0.6, 0.0, 1.0);',
  '  gl_FragColor = vec4(col, alpha);',
  '}',
].join('\n');

/** Gargantua: accretion disk + photon ring, drawn as a billboard in the sky. */
export function BlackHole({ position, size = 90 }: { position: [number, number, number]; size?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: holeVertex,
        fragmentShader: holeFragment,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh position={position} material={material} renderOrder={-1}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}

/** A single sweeping tidal wave wall, driven by refs so it moves every frame. */
export function TidalWave({
  zRef,
  activeRef,
}: {
  zRef: { current: number };
  activeRef: { current: boolean };
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color('#0b3b52') },
          uFoam: { value: new THREE.Color('#dff4ff') },
        },
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform float uTime;',
          'varying float vY;',
          'void main() {',
          '  vec3 pos = position;',
          '  float crest = smoothstep(2.0, 4.6, pos.y);',
          '  pos.x += sin(pos.x * 0.08 + uTime * 2.4) * 0.5 * crest;',
          '  pos.z += sin(pos.x * 0.11 - uTime * 1.7) * 0.35;',
          '  vY = pos.y;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}',
        ].join('\n'),
        fragmentShader: [
          'uniform float uTime;',
          'uniform vec3 uDeep;',
          'uniform vec3 uFoam;',
          'varying float vY;',
          'void main() {',
          '  float t = clamp((vY + 4.5) / 9.0, 0.0, 1.0);',
          '  vec3 col = mix(uDeep, uFoam, pow(t, 1.6));',
          '  float foam = smoothstep(0.55, 0.95, t) * (0.6 + 0.4 * sin(uTime * 6.0 + vY * 3.0));',
          '  col = mix(col, uFoam, foam * 0.7);',
          '  gl_FragColor = vec4(col, 0.92);',
          '}',
        ].join('\n'),
      }),
    []
  );

  useFrame((state) => {
    if (!mesh.current) return;
    const t = state.clock.elapsedTime;
    material.uniforms.uTime.value = t;
    mesh.current.position.z = zRef.current;
    mesh.current.position.y = 4.2 + Math.sin(t * 2.1) * 0.4;
    mesh.current.rotation.z = Math.sin(t * 1.3) * 0.03;
    mesh.current.visible = activeRef.current;
  });

  return (
    <mesh ref={mesh} position={[0, 4.2, zRef.current]} visible={activeRef.current} material={material}>
      <boxGeometry args={[420, 9, 5, 60, 8, 1]} />
    </mesh>
  );
}
