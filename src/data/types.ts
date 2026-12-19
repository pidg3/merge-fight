// Core data models (from the design spec, section 4), plus a few prototype extras.

export type ItemCategory = 'melee' | 'ranged' | 'shield' | 'part' | 'wildcard' | 'ammo';

export interface ItemDefinition {
  id: string; // e.g. "energy_shield", "plasma_sword", "alloy_plate"
  name: string;
  category: ItemCategory;
  width: number; // grid tiles wide (1-2)
  height: number; // grid tiles tall (1-3)
  maxLevel: number; // e.g. 3 for gear, 1 for parts
  baseStats?: {
    damage?: number;
    defense?: number;
    attackSpeed?: number; // attacks per second
    range?: number; // px
  };
  shopPrice?: number;
  /** Short flavour/explanation line shown in item info. */
  blurb: string;
}

export interface GridItemInstance {
  instanceId: string;
  defId: string;
  level: number; // 1, 2, 3...
  gridX: number;
  gridY: number;
  /** Ammo packs only: shots left in this pack. */
  charges?: number;
}

export interface CraftingRecipe {
  id: string;
  pattern: (string | null)[][]; // 3x3 matrix of ItemDefinition.id or null
  outputDefId: string;
  outputLevel: number;
}

export interface PlayerState {
  version: number;
  level: number;
  credits: number;
  crystals: number;
  maxHealth: number; // hearts
  stats: {
    meleeAtk: number;
    shield: number;
    speed: number;
  };
  unlockedCells: boolean[][]; // [y][x] 6x6 grid unlock state
  inventory: GridItemInstance[];
  completedStages: string[];
  currentStageId: string;
  /** Item ids currently offered in the shop (refreshed after each battle). */
  shopStock: string[];
  nextInstanceId: number;
  /** Recipes the player has seen (all shown in the book for the prototype). */
  discoveredRecipes: string[];
}

export type EnemyKind =
  | 'pirate'
  | 'gunner'
  | 'drone'
  | 'brute'
  | 'malakor'
  // Sector 2: Frost Moon
  | 'bomber'
  | 'ice_bot'
  | 'frostjaw'
  | 'warden'
  // Sector 3: Xeno Hive
  | 'swarmer'
  | 'spitter'
  | 'toxijaw'
  | 'queen';

export interface StageDefinition {
  id: string; // e.g. "1-1", "1-4", "FINAL"
  name: string;
  type: 'normal' | 'mini_boss' | 'final_boss';
  /** Which world this stage is in (1 = Scrap Belt, 2 = Frost Moon, 3 = Xeno Hive). */
  sector: number;
  waves: {
    enemies: { enemyId: EnemyKind; count: number }[];
    pickups: { type: 'buff_1' | 'buff_5' | 'crate'; count: number }[];
  }[];
  rewardCredits: number;
  rewardCrystals?: number;
  rewardItems?: string[];
  /** Enemy health multiplier for this stage. */
  hpScale: number;
}
