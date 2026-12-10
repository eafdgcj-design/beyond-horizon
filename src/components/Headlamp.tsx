import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { damp } from '../systems/physics';
import { useLamp } from '../game/feel';

/**
 * Helmet lamp: a spotlight riding on the camera so it always lights whatever
 * the player is facing. Cheap (no shadows) so phones keep their frame rate.
 */
export function Headlamp() {
  const on = useLamp();
  const { camera, scene } = useThree();
  const light = useMemo(() => new THREE.SpotLight('#fff2cf', 0, 70, 0.7, 0.5, 1.1), []);
  const target = useMemo(() => new THREE.Object3D(), []);
  // A faint cone so the beam itself is visible in fog, not just its pool of light.
  const beam = useMemo(() => {
    const geo = new THREE.ConeGeometry(2.6, 15, 18, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffeec2',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, 0, -7.5);
    m.rotation.x = -Math.PI / 2;
    m.frustumCulled = false;
    return m;
  }, []);

  useEffect(() => {
    target.position.set(0, 0, -4);
    light.target = target;
    light.castShadow = false;
    light.add(beam);
    camera.add(light);
    camera.add(target);
    if (!camera.parent) scene.add(camera);
    return () => {
      camera.remove(light);
      camera.remove(target);
    };
  }, [camera, light, target, beam, scene]);

  useFrame((_, delta) => {
    light.intensity = damp(light.intensity, on ? 44 : 0, 7, Math.min(delta, 0.05));
    light.visible = light.intensity > 0.3;
    const mat = beam.material as THREE.MeshBasicMaterial;
    mat.opacity = damp(mat.opacity, on ? 0.05 : 0, 6, Math.min(delta, 0.05));
    beam.visible = mat.opacity > 0.004;
  });

  return null;
}
