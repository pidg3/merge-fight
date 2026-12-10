import type { EnemyKind, StageDefinition } from './types.ts';

export interface EnemyDefinition {
  id: EnemyKind;
  name: string;
  hp: number;
  speed: number; // px/s
  radius: number; // body radius for hits
  credits: number; // coins dropped
  flying?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyDefinition> = {
  pirate: { id: 'pirate', name: 'Space Pirate', hp: 32, speed: 95, radius: 30, credits: 8 },
  gunner: { id: 'gunner', name: 'Pirate Gunner', hp: 26, speed: 80, radius: 30, credits: 10 },
  drone: { id: 'drone', name: 'Scrap Drone', hp: 18, speed: 120, radius: 26, credits: 6, flying: true },
  brute: { id: 'brute', name: 'Scrapjaw', hp: 420, speed: 70, radius: 60, credits: 60 },
  malakor: { id: 'malakor', name: 'Overlord Malakor', hp: 1300, speed: 60, radius: 90, credits: 0 },
};

export const STAGES: StageDefinition[] = [
  {
    id: '1-1', name: 'Docking Bay', type: 'normal', hpScale: 1, rewardCredits: 120,
    waves: [
      { enemies: [{ enemyId: 'pirate', count: 3 }], pickups: [{ type: 'buff_1', count: 2 }, { type: 'crate', count: 1 }] },
      { enemies: [{ enemyId: 'pirate', count: 2 }, { enemyId: 'drone', count: 2 }], pickups: [{ type: 'buff_1', count: 2 }, { type: 'buff_5', count: 1 }] },
    ],
  },
  {
    id: '1-2', name: 'Cargo Hold', type: 'normal', hpScale: 1.1, rewardCredits: 160,
    waves: [
      { enemies: [{ enemyId: 'pirate', count: 3 }, { enemyId: 'gunner', count: 1 }], pickups: [{ type: 'buff_1', count: 2 }, { type: 'crate', count: 1 }] },
      { enemies: [{ enemyId: 'gunner', count: 2 }, { enemyId: 'drone', count: 2 }], pickups: [{ type: 'buff_5', count: 1 }, { type: 'buff_1', count: 1 }] },
      { enemies: [{ enemyId: 'pirate', count: 4 }], pickups: [{ type: 'crate', count: 1 }, { type: 'buff_1', count: 2 }] },
    ],
  },
  {
    id: '1-3', name: 'Reactor Walk', type: 'normal', hpScale: 1.25, rewardCredits: 200,
    waves: [
      { enemies: [{ enemyId: 'pirate', count: 3 }, { enemyId: 'drone', count: 2 }], pickups: [{ type: 'buff_1', count: 2 }, { type: 'crate', count: 1 }] },
      { enemies: [{ enemyId: 'gunner', count: 3 }, { enemyId: 'pirate', count: 2 }], pickups: [{ type: 'buff_5', count: 1 }, { type: 'buff_1', count: 2 }] },
      { enemies: [{ enemyId: 'drone', count: 4 }, { enemyId: 'pirate', count: 2 }], pickups: [{ type: 'crate', count: 1 }, { type: 'buff_5', count: 1 }] },
    ],
  },
  {
    id: '1-4', name: 'Scrapjaw\'s Den', type: 'mini_boss', hpScale: 1, rewardCredits: 300, rewardCrystals: 3,
    rewardItems: ['mystery_wildcard'],
    waves: [
      { enemies: [{ enemyId: 'pirate', count: 3 }], pickups: [{ type: 'buff_1', count: 2 }, { type: 'crate', count: 1 }] },
      { enemies: [{ enemyId: 'brute', count: 1 }, { enemyId: 'drone', count: 2 }], pickups: [{ type: 'buff_5', count: 2 }, { type: 'buff_1', count: 3 }] },
    ],
  },
  {
    id: 'FINAL', name: 'Malakor\'s Citadel', type: 'final_boss', hpScale: 1, rewardCredits: 1000, rewardCrystals: 10,
    waves: [
      { enemies: [{ enemyId: 'malakor', count: 1 }], pickups: [{ type: 'buff_5', count: 3 }, { type: 'buff_1', count: 4 }, { type: 'crate', count: 1 }] },
    ],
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
