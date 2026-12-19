import type { EnemyKind, StageDefinition } from './types.ts';

export interface EnemyDefinition {
  id: EnemyKind;
  name: string;
  hp: number;
  speed: number; // px/s
  radius: number; // body radius for hits
  credits: number; // coins dropped
  flying?: boolean;
  /** Bosses drop in from above and get a big health bar. */
  boss?: 'mini' | 'final';
  /** Shown on the boss banner, e.g. "Dodge the red warnings!" */
  tip?: string;
  /** Number of segments in the boss health bar. */
  segs?: number;
  /** Sprite scale before the arena-height fit. */
  scale?: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDefinition> = {
  pirate: { id: 'pirate', name: 'Space Pirate', hp: 32, speed: 95, radius: 30, credits: 8 },
  gunner: { id: 'gunner', name: 'Pirate Gunner', hp: 26, speed: 80, radius: 30, credits: 10 },
  drone: { id: 'drone', name: 'Scrap Drone', hp: 18, speed: 120, radius: 26, credits: 6, flying: true },
  brute: { id: 'brute', name: 'Scrapjaw', hp: 420, speed: 70, radius: 60, credits: 60, boss: 'mini', tip: 'Mini-boss!', segs: 3, scale: 0.95 },
  malakor: { id: 'malakor', name: 'Overlord Malakor', hp: 1100, speed: 60, radius: 90, credits: 0, boss: 'final', tip: 'Dodge the red warnings!', segs: 4, scale: 0.86 },
  bomber: { id: 'bomber', name: 'Snow Bomber', hp: 30, speed: 80, radius: 30, credits: 10 },
  ice_bot: { id: 'ice_bot', name: 'Ice Bot', hp: 34, speed: 70, radius: 32, credits: 12 },
  frostjaw: { id: 'frostjaw', name: 'Frostjaw', hp: 520, speed: 75, radius: 62, credits: 80, boss: 'mini', tip: 'Watch for ice spikes!', segs: 3, scale: 0.95 },
  warden: { id: 'warden', name: 'Frost Warden', hp: 1150, speed: 55, radius: 92, credits: 0, boss: 'final', tip: 'Ice breath freezes!', segs: 4, scale: 0.86 },
  swarmer: { id: 'swarmer', name: 'Hive Swarmer', hp: 12, speed: 165, radius: 22, credits: 3 },
  spitter: { id: 'spitter', name: 'Acid Spitter', hp: 36, speed: 60, radius: 34, credits: 12 },
  toxijaw: { id: 'toxijaw', name: 'Toxijaw', hp: 620, speed: 80, radius: 62, credits: 90, boss: 'mini', tip: 'Stay out of the acid!', segs: 3, scale: 0.95 },
  queen: { id: 'queen', name: 'Hive Queen', hp: 1400, speed: 60, radius: 95, credits: 0, boss: 'final', tip: 'Her babies are coming!', segs: 5, scale: 0.86 },
};

export function isBossKind(kind: EnemyKind): boolean {
  return !!ENEMIES[kind].boss;
}

export interface SectorDefinition {
  id: number;
  name: string;
  bossName: string;
  /** Shown on the victory screen after beating the sector boss for the first time. */
  outro: string;
}

export const SECTORS: SectorDefinition[] = [
  { id: 1, name: 'Scrap Belt', bossName: 'Malakor', outro: 'Overlord Malakor is defeated!\nHis map points to the FROST MOON...' },
  { id: 2, name: 'Frost Moon', bossName: 'Frost Warden', outro: 'The Frost Warden has melted!\nSomething stirs in the XENO HIVE...' },
  { id: 3, name: 'Xeno Hive', bossName: 'Hive Queen', outro: 'The Hive Queen is beaten!\nThe galaxy is safe. You are a hero!' },
];

type Wave = StageDefinition['waves'][number];
const w = (enemies: [EnemyKind, number][], pickups: [Wave['pickups'][number]['type'], number][]): Wave => ({
  enemies: enemies.map(([enemyId, count]) => ({ enemyId, count })),
  pickups: pickups.map(([type, count]) => ({ type, count })),
});

export const STAGES: StageDefinition[] = [
  // ---------------- Sector 1: Scrap Belt
  {
    id: '1-1', name: 'Docking Bay', type: 'normal', sector: 1, hpScale: 1, rewardCredits: 120,
    waves: [
      w([['pirate', 3]], [['buff_1', 2], ['crate', 1]]),
      w([['pirate', 2], ['drone', 2]], [['buff_1', 2], ['buff_5', 1]]),
    ],
  },
  {
    id: '1-2', name: 'Cargo Hold', type: 'normal', sector: 1, hpScale: 1.1, rewardCredits: 160,
    waves: [
      w([['pirate', 3], ['gunner', 1]], [['buff_1', 2], ['crate', 1]]),
      w([['gunner', 2], ['drone', 2]], [['buff_5', 1], ['buff_1', 1]]),
      w([['pirate', 4]], [['crate', 1], ['buff_1', 2]]),
    ],
  },
  {
    id: '1-3', name: 'Reactor Walk', type: 'normal', sector: 1, hpScale: 1.25, rewardCredits: 200,
    waves: [
      w([['pirate', 3], ['drone', 2]], [['buff_1', 2], ['crate', 1]]),
      w([['gunner', 3], ['pirate', 2]], [['buff_5', 1], ['buff_1', 2]]),
      w([['drone', 4], ['pirate', 2]], [['crate', 1], ['buff_5', 1]]),
    ],
  },
  {
    id: '1-4', name: "Scrapjaw's Den", type: 'mini_boss', sector: 1, hpScale: 1, rewardCredits: 300, rewardCrystals: 3,
    rewardItems: ['mystery_wildcard'],
    waves: [
      w([['pirate', 3]], [['buff_1', 2], ['crate', 1]]),
      w([['brute', 1], ['drone', 2]], [['buff_5', 2], ['buff_1', 3]]),
    ],
  },
  {
    id: 'FINAL', name: "Malakor's Citadel", type: 'final_boss', sector: 1, hpScale: 1, rewardCredits: 1000, rewardCrystals: 10,
    waves: [w([['malakor', 1]], [['buff_5', 3], ['buff_1', 4], ['crate', 1]])],
  },
  // ---------------- Sector 2: Frost Moon
  {
    id: '2-1', name: 'Frozen Landing', type: 'normal', sector: 2, hpScale: 1.4, rewardCredits: 260,
    waves: [
      w([['pirate', 2], ['bomber', 2]], [['buff_1', 2], ['crate', 1]]),
      w([['ice_bot', 2], ['drone', 2]], [['buff_1', 2], ['buff_5', 1]]),
    ],
  },
  {
    id: '2-2', name: 'Ice Caves', type: 'normal', sector: 2, hpScale: 1.5, rewardCredits: 300,
    waves: [
      w([['pirate', 3], ['bomber', 1]], [['buff_1', 2], ['crate', 1]]),
      w([['ice_bot', 2], ['bomber', 2]], [['buff_5', 1], ['buff_1', 1]]),
      w([['drone', 3], ['pirate', 2]], [['crate', 1], ['buff_1', 2]]),
    ],
  },
  {
    id: '2-3', name: 'Cryo Labs', type: 'normal', sector: 2, hpScale: 1.6, rewardCredits: 340,
    waves: [
      w([['ice_bot', 2], ['pirate', 2]], [['buff_1', 2], ['crate', 1]]),
      w([['bomber', 3], ['drone', 2]], [['buff_5', 1], ['buff_1', 2]]),
      w([['ice_bot', 2], ['bomber', 1], ['pirate', 2]], [['crate', 1], ['buff_5', 1]]),
    ],
  },
  {
    id: '2-4', name: "Frostjaw's Lair", type: 'mini_boss', sector: 2, hpScale: 1.25, rewardCredits: 450, rewardCrystals: 4,
    rewardItems: ['mystery_wildcard'],
    waves: [
      w([['bomber', 2], ['ice_bot', 1]], [['buff_1', 2], ['crate', 1]]),
      w([['frostjaw', 1], ['drone', 2]], [['buff_5', 2], ['buff_1', 3]]),
    ],
  },
  {
    id: '2-B', name: 'Frost Fortress', type: 'final_boss', sector: 2, hpScale: 1, rewardCredits: 1500, rewardCrystals: 12,
    rewardItems: ['mystery_wildcard'],
    waves: [w([['warden', 1]], [['buff_5', 3], ['buff_1', 4], ['crate', 2]])],
  },
  // ---------------- Sector 3: Xeno Hive
  {
    id: '3-1', name: 'Hive Gate', type: 'normal', sector: 3, hpScale: 1.9, rewardCredits: 400,
    waves: [
      w([['swarmer', 4], ['spitter', 1]], [['buff_1', 2], ['crate', 1]]),
      w([['pirate', 3], ['swarmer', 3]], [['buff_1', 2], ['buff_5', 1]]),
    ],
  },
  {
    id: '3-2', name: 'Egg Tunnels', type: 'normal', sector: 3, hpScale: 2.0, rewardCredits: 450,
    waves: [
      w([['swarmer', 5]], [['buff_1', 2], ['crate', 1]]),
      w([['spitter', 2], ['swarmer', 3]], [['buff_5', 1], ['buff_1', 1]]),
      w([['spitter', 1], ['gunner', 2], ['swarmer', 2]], [['crate', 1], ['buff_1', 2]]),
    ],
  },
  {
    id: '3-3', name: 'Acid Pools', type: 'normal', sector: 3, hpScale: 2.2, rewardCredits: 500,
    waves: [
      w([['spitter', 2], ['swarmer', 3]], [['buff_1', 2], ['crate', 1]]),
      w([['swarmer', 5], ['drone', 2]], [['buff_5', 1], ['buff_1', 2]]),
      w([['spitter', 2], ['bomber', 1], ['swarmer', 3]], [['crate', 1], ['buff_5', 1]]),
    ],
  },
  {
    id: '3-4', name: "Toxijaw's Nest", type: 'mini_boss', sector: 3, hpScale: 1.35, rewardCredits: 650, rewardCrystals: 5,
    rewardItems: ['mystery_wildcard'],
    waves: [
      w([['swarmer', 4], ['spitter', 1]], [['buff_1', 2], ['crate', 1]]),
      w([['toxijaw', 1], ['swarmer', 3]], [['buff_5', 2], ['buff_1', 3]]),
    ],
  },
  {
    id: '3-B', name: "Hive Queen's Throne", type: 'final_boss', sector: 3, hpScale: 1.2, rewardCredits: 2500, rewardCrystals: 15,
    rewardItems: ['mystery_wildcard', 'mystery_wildcard'],
    waves: [w([['queen', 1]], [['buff_5', 3], ['buff_1', 4], ['crate', 2]])],
  },
];

export const STAGE_ORDER = STAGES.map((s) => s.id);

export function stageDef(id: string): StageDefinition {
  const s = STAGES.find((st) => st.id === id);
  if (!s) throw new Error(`Unknown stage ${id}`);
  return s;
}

/** A stage is playable if it's the first one, already completed, or the one after a completed stage. */
export function isStageUnlocked(id: string, completed: readonly string[]): boolean {
  const i = STAGE_ORDER.indexOf(id);
  if (i <= 0) return i === 0;
  const prev = STAGE_ORDER[i - 1];
  return completed.includes(id) || (prev !== undefined && completed.includes(prev));
}

/** The furthest playable stage (what the PLAY button starts). */
export function nextStageId(completed: readonly string[]): string {
  for (const id of STAGE_ORDER) if (!completed.includes(id)) return id;
  return STAGE_ORDER[STAGE_ORDER.length - 1] ?? '1-1';
}

export function sectorDef(id: number): SectorDefinition {
  return SECTORS.find((s) => s.id === id) ?? SECTORS[0]!;
}

export function stagesInSector(sector: number): StageDefinition[] {
  return STAGES.filter((s) => s.sector === sector);
}

/** A sector is open once its first stage is playable (i.e. the previous boss is beaten). */
export function isSectorUnlocked(sector: number, completed: readonly string[]): boolean {
  const first = stagesInSector(sector)[0];
  return !!first && isStageUnlocked(first.id, completed);
}
