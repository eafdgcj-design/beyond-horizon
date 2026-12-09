import type { Quality } from './state';

export interface QualityProfile {
  shadowMap: number;
  stars: number;
  rocks: number;
  particles: number;
  bloom: boolean;
  dpr: [number, number];
  fogDensity: number;
}

export const QUALITY: Record<Quality, QualityProfile> = {
  high: { shadowMap: 2048, stars: 1400, rocks: 30, particles: 260, bloom: true, dpr: [1, 1.8], fogDensity: 0.0055 },
  medium: { shadowMap: 1024, stars: 800, rocks: 20, particles: 130, bloom: true, dpr: [1, 1.4], fogDensity: 0.0062 },
  low: { shadowMap: 512, stars: 380, rocks: 12, particles: 60, bloom: false, dpr: [1, 1], fogDensity: 0.007 },
};
