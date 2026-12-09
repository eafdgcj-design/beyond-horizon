/**
 * Hand-placed structures that carry the story: escape pods, broken solar arrays,
 * sunken hulls, ridges, walkable outposts and ice caves.
 */
export type StructureKind = 'pod' | 'solar' | 'hull' | 'ridge' | 'outpost' | 'cave';

export interface StructureDef {
  kind: StructureKind;
  x: number;
  z: number;
  rot: number;
  scale: number;
}

export const STRUCTURES: Record<number, StructureDef[]> = {
  // Station world: the quiet hub, only a small abandoned outpost and debris.
  1: [
    { kind: 'outpost', x: -60, z: 70, rot: 0.3, scale: 1 },
    { kind: 'pod', x: 40, z: -110, rot: 1.1, scale: 1 },
  ],
  2: [
    { kind: 'hull', x: 60, z: 150, rot: 0.4, scale: 1.2 },
    { kind: 'pod', x: -70, z: 40, rot: 0.8, scale: 1 },
    { kind: 'pod', x: 120, z: -120, rot: 2.1, scale: 1 },
    { kind: 'solar', x: -140, z: -60, rot: 0.2, scale: 1.1 },
    { kind: 'outpost', x: 150, z: 40, rot: 1.4, scale: 1 },
    { kind: 'ridge', x: -20, z: -170, rot: 0.6, scale: 1.3 },
  ],
  3: [
    { kind: 'cave', x: -150, z: 60, rot: 0.5, scale: 1.1 },
    { kind: 'pod', x: 40, z: -140, rot: 1.7, scale: 1 },
    { kind: 'hull', x: 130, z: 90, rot: 2.4, scale: 1.1 },
    { kind: 'solar', x: -60, z: -40, rot: 0.9, scale: 1 },
    { kind: 'outpost', x: 20, z: 130, rot: 0.1, scale: 1 },
    { kind: 'ridge', x: 160, z: -60, rot: 1.2, scale: 1.4 },
  ],
  4: [
    { kind: 'hull', x: 60, z: -150, rot: 0.6, scale: 1.4 },
    { kind: 'pod', x: -120, z: 20, rot: 1.9, scale: 1 },
    { kind: 'outpost', x: 120, z: 120, rot: 0.4, scale: 1.1 },
    { kind: 'ridge', x: -60, z: 160, rot: 0.2, scale: 1.5 },
    { kind: 'solar', x: 170, z: -40, rot: 1.1, scale: 1.1 },
  ],
};
