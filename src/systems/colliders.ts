import * as THREE from 'three';

/** Meshes the third-person camera should not clip through. */
export const colliders: THREE.Object3D[] = [];

export function addCollider(object: THREE.Object3D) {
  if (!colliders.includes(object)) colliders.push(object);
}

export function clearColliders() {
  colliders.length = 0;
}
