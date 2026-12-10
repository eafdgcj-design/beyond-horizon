/**
 * Mission chains: one short step on screen at a time. Every world has its own
 * chain, so the ocean asks for a scan and relays, the ice asks for a storm
 * drive and power nodes, and Gargantua asks for gravity walkways.
 */
export type QuestKind =
  | 'reachRover'
  | 'drive'
  | 'beacon'
  | 'collect'
  | 'returnShip'
  | 'scan'
  | 'interact'
  | 'reachSpot';

export interface QuestStep {
  kind: QuestKind;
  text: string;
  /** Distance or count the step needs. */
  target: number;
  /** Landmark the step points at. */
  spot?: 'hull' | 'outpost' | 'cave';
}

export interface QuestState {
  index: number;
  drove: number;
  scrap: number;
  /** Mission nodes (relays / power nodes / gravity walkways) switched on. */
  nodes: number;
}

export const SURFACE_QUEST: QuestStep[] = [
  { kind: 'reachRover', text: 'روح ناحية المركبة السطحية', target: 6 },
  { kind: 'drive', text: 'اركب المركبة وسوق ٦٠ متر', target: 60 },
  { kind: 'beacon', text: 'شغّل منارة المسح', target: 1 },
  { kind: 'collect', text: 'اجمع ٣ خردة', target: 3 },
  { kind: 'returnShip', text: 'ارجع للمركبة الأم واقلع', target: 1 },
];

const MISSION_CHAINS: Record<number, QuestStep[]> = {
  2: [
    { kind: 'scan', text: 'اعمل مسح للسطح (زر مسح)', target: 1 },
    { kind: 'reachSpot', text: 'وصل لحطام السفينة الغارقة', target: 15, spot: 'hull' },
    { kind: 'interact', text: 'فعّل ٣ مرحّلات في الحطام', target: 3, spot: 'hull' },
    { kind: 'returnShip', text: 'اجري للمركبة الأم قبل الموجة التانية', target: 1 },
  ],
  3: [
    { kind: 'drive', text: 'سوق في العاصفة متتبع الإشارة', target: 80 },
    { kind: 'reachSpot', text: 'وصل للمخفر القديم', target: 15, spot: 'outpost' },
    { kind: 'interact', text: 'وصّل ٣ عُقد كهرباء', target: 3, spot: 'outpost' },
    { kind: 'beacon', text: 'ابعت الإشارة من المنارة', target: 1 },
  ],
  4: [
    { kind: 'beacon', text: 'شغّل منارة المسح', target: 1 },
    { kind: 'interact', text: 'وصّل مساري الجاذبية', target: 2, spot: 'outpost' },
    { kind: 'collect', text: 'اجمع ٦ خردة', target: 6 },
    { kind: 'returnShip', text: 'وصّل البيانات للمركبة الأم', target: 1 },
  ],
};

let active: QuestStep[] = SURFACE_QUEST;

export function setQuestWorld(worldId: number) {
  active = MISSION_CHAINS[worldId] ?? SURFACE_QUEST;
}

export function questChain(): QuestStep[] {
  return active;
}

export function questStep(state: QuestState): QuestStep | null {
  return active[state.index] ?? null;
}

/** Live wording for the current step, so the strip always shows the exact remaining amount. */
export function questText(step: QuestStep, state: QuestState, extra?: { distance?: number }): string {
  switch (step.kind) {
    case 'reachRover':
      return extra?.distance !== undefined
        ? step.text + ' — ' + Math.max(0, Math.round(extra.distance)) + ' م'
        : step.text;
    case 'reachSpot':
      return extra?.distance !== undefined
        ? step.text + ' — ' + Math.max(0, Math.round(extra.distance)) + ' م'
        : step.text;
    case 'drive':
      return 'سوق المركبة — ' + Math.min(step.target, Math.round(state.drove)) + '/' + step.target + ' م';
    case 'collect':
      return 'اجمع خردة — ' + Math.min(step.target, state.scrap) + '/' + step.target;
    case 'interact':
      return step.text + ' — ' + Math.min(step.target, state.nodes) + '/' + step.target;
    default:
      return step.text;
  }
}
