/**
 * The first-ten-minutes objective chain: one short step on screen at a time,
 * each one a single action a few dozen metres from the last.
 */
export type QuestKind = 'reachRover' | 'drive' | 'beacon' | 'collect' | 'returnShip';

export interface QuestStep {
  kind: QuestKind;
  text: string;
  /** Distance or count the step needs. */
  target: number;
}

export const SURFACE_QUEST: QuestStep[] = [
  { kind: 'reachRover', text: 'روح ناحية المركبة السطحية', target: 6 },
  { kind: 'drive', text: 'اركب المركبة وسوق ٦٠ متر', target: 60 },
  { kind: 'beacon', text: 'شغّل منارة المسح', target: 1 },
  { kind: 'collect', text: 'اجمع ٣ خردة', target: 3 },
  { kind: 'returnShip', text: 'ارجع للمركبة الأم واقلع', target: 1 },
];

export interface QuestState {
  index: number;
  drove: number;
  scrap: number;
}

export function questStep(state: QuestState): QuestStep | null {
  return SURFACE_QUEST[state.index] ?? null;
}

/** Live wording for the current step, so the strip always shows the exact remaining amount. */
export function questText(step: QuestStep, state: QuestState, extra?: { distance?: number }): string {
  switch (step.kind) {
    case 'reachRover':
      return extra?.distance !== undefined
        ? step.text + ' — ' + Math.max(0, Math.round(extra.distance)) + ' م'
        : step.text;
    case 'drive':
      return 'سوق المركبة — ' + Math.min(step.target, Math.round(state.drove)) + '/' + step.target + ' م';
    case 'collect':
      return 'اجمع خردة — ' + Math.min(step.target, state.scrap) + '/' + step.target;
    default:
      return step.text;
  }
}
