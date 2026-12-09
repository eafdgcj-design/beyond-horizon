/**
 * Live radar data: the surface scene writes here every frame, the minimap reads it.
 * Keeping it in a plain mutable module avoids re-rendering React 60 times a second.
 */
export type BlipKind = 'landmark' | 'loot' | 'log' | 'objective' | 'ship' | 'rover';

export interface RadarBlip {
  x: number;
  z: number;
  kind: BlipKind;
  label?: string;
  taken?: boolean;
}

export interface RadarState {
  active: boolean;
  worldSize: number;
  playerX: number;
  playerZ: number;
  yaw: number;
  blips: RadarBlip[];
  hazard: { x: number; z: number; active: boolean } | null;
}

export const radar: RadarState = {
  active: false,
  worldSize: 600,
  playerX: 0,
  playerZ: 0,
  yaw: 0,
  blips: [],
  hazard: null,
};

export function radarEnter(worldSize: number, blips: RadarBlip[]) {
  radar.active = true;
  radar.worldSize = worldSize;
  radar.blips = blips;
  radar.hazard = null;
}

export function radarExit() {
  radar.active = false;
  radar.blips = [];
  radar.hazard = null;
}

export function radarMove(x: number, z: number, yaw: number) {
  radar.playerX = x;
  radar.playerZ = z;
  radar.yaw = yaw;
}

export function radarSetBlips(blips: RadarBlip[]) {
  radar.blips = blips;
}
