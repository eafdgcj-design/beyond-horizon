import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { cancelCinema, cinemaProgress } from '../game/cinema';
import { input } from '../systems/input';

/**
 * Arrival sweep: starts high and to the side, eases down behind the pilot and
 * hands the lens back to the walker when it finishes.
 */
export function CinematicCamera({ target }: { target: THREE.Vector3 }) {
  const { camera } = useThree();
  const from = useMemo(() => new THREE.Vector3(), []);
  const to = useMemo(() => new THREE.Vector3(), []);
  const active = useRef(false);

  useFrame(() => {
    // Any input hands the lens straight back: the player is never locked out.
    if (input.lookDX !== 0 || input.lookDY !== 0 || input.stickActive || input.moveX !== 0 || input.moveY !== 0) {
      cancelCinema();
    }
    const p = cinemaProgress();
    if (p === null) {
      active.current = false;
      return;
    }
    if (!active.current) {
      from.copy(camera.position);
      active.current = true;
    }
    const ease = 1 - Math.pow(1 - p, 3);
    const ang = -1.15 + ease * 1.15;
    const rad = 17 - ease * 9.5;
    to.set(target.x + Math.sin(ang) * rad, target.y + 11 - ease * 7.4, target.z + Math.cos(ang) * rad);
    camera.position.lerpVectors(from, to, ease);
    camera.lookAt(target.x, target.y + 1.5, target.z);
    (window as unknown as Record<string, unknown>).__bhCinemaT = +p.toFixed(2);
  });

  return null;
}
