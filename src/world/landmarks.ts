/**
 * Hand-placed landmarks, five per world, so the horizon always has something
 * recognisable to steer by instead of an empty plain.
 */
export type LandmarkKind = 'monolith' | 'arch' | 'wreck' | 'ring' | 'pillars';

export interface LandmarkDef {
  kind: LandmarkKind;
  x: number;
  z: number;
  /** Overall size multiplier. */
  scale: number;
  label: string;
}

export const LANDMARKS: Record<number, LandmarkDef[]> = {
  1: [
    { kind: 'monolith', x: 140, z: -60, scale: 1, label: 'المسلة' },
    { kind: 'arch', x: 70, z: 60, scale: 1, label: 'البوابة' },
    { kind: 'wreck', x: -110, z: -120, scale: 1, label: 'الحطام' },
    { kind: 'ring', x: -170, z: 100, scale: 1, label: 'الحلقة الحجرية' },
    { kind: 'pillars', x: 20, z: 170, scale: 1, label: 'حقل الأعمدة' },
  ],
  2: [
    { kind: 'monolith', x: -130, z: -90, scale: 1.2, label: 'المسلة الغارقة' },
    { kind: 'arch', x: 110, z: -40, scale: 1.1, label: 'قوس الموجة' },
    { kind: 'wreck', x: 60, z: 150, scale: 1, label: 'السفينة الغارقة' },
    { kind: 'ring', x: 180, z: 60, scale: 1, label: 'حلقة المد' },
    { kind: 'pillars', x: -60, z: 120, scale: 1.1, label: 'أعمدة الملح' },
  ],
  3: [
    { kind: 'monolith', x: -150, z: 60, scale: 1.2, label: 'الجرف الأزرق' },
    { kind: 'arch', x: 40, z: -140, scale: 1.1, label: 'قوس الجليد' },
    { kind: 'wreck', x: 130, z: 90, scale: 1, label: 'المسبار المدفون' },
    { kind: 'ring', x: -40, z: 150, scale: 1.1, label: 'حلقة الصقيع' },
    { kind: 'pillars', x: 120, z: -60, scale: 1, label: 'أعمدة الثلج' },
  ],
  4: [
    { kind: 'monolith', x: 120, z: 120, scale: 1.4, label: 'المسلة السوداء' },
    { kind: 'arch', x: -140, z: -60, scale: 1.2, label: 'بوابة الجاذبية' },
    { kind: 'wreck', x: 60, z: -150, scale: 1.2, label: 'حطام الرحلة السابقة' },
    { kind: 'ring', x: -90, z: 140, scale: 1.2, label: 'حلقة الزمن' },
    { kind: 'pillars', x: 170, z: -40, scale: 1.1, label: 'أعمدة الرمال' },
  ],
};
