// Game state: the save file plus every action that changes it. Pure-ish (no Phaser),
// so it can be unit-tested. Scenes call these and then re-render.
import { AMMO_PER_PACK, GEAR_IDS, MYSTERY_PART, PART_IDS, WILDCARD_CRYSTAL_PRICE, itemDef, sellValue } from '../data/items.ts';
import { RECIPES } from '../data/recipes.ts';
import { STAGE_ORDER, stageDef } from '../data/stages.ts';
import type { GridItemInstance, PlayerState } from '../data/types.ts';
import { matchRecipe, partsNeeded, type CraftGrid } from './crafting.ts';
import {
  applyMerge,
  applyMove,
  canPlace,
  findFreeSpot,
  initialUnlocked,
  isUnlocked,
  resolveDrop,
  unlockCost,
  type Cell,
} from './grid.ts';

export const SAVE_VERSION = 2;
const SAVE_KEY = 'merge-fight-save';

export type Rng = () => number;

export interface Result {
  ok: boolean;
  msg: string;
}

const ok = (msg = ''): Result => ({ ok: true, msg });
const fail = (msg: string): Result => ({ ok: false, msg });

export const MAX_HEARTS = 10;
export const MAX_STAT_LEVEL = 8;
/** Ammo packs a new game starts with. */
export const STARTING_AMMO_PACKS = 2;
export type StatKey = 'meleeAtk' | 'shield' | 'speed';

export function newGame(): PlayerState {
  const s: PlayerState = {
    version: SAVE_VERSION,
    level: 1,
    credits: 250,
    crystals: 0,
    maxHealth: 4,
    stats: { meleeAtk: 1, shield: 1, speed: 1 },
    unlockedCells: initialUnlocked(),
    inventory: [],
    completedStages: [],
    currentStageId: '1-1',
    shopStock: ['laser_coil', 'alloy_plate', MYSTERY_PART.id],
    nextInstanceId: 1,
    discoveredRecipes: RECIPES.map((r) => r.id),
  };
  // Starting kit
  place(s, 'plasma_sword', 1, 1, 0);
  place(s, 'energy_shield', 1, 2, 0);
  place(s, 'laser_pistol', 1, 2, 2);
  place(s, 'alloy_plate', 1, 4, 0);
  place(s, 'alloy_plate', 1, 4, 1);
  place(s, 'ammo_pack', 1, 1, 3);
  place(s, 'ammo_pack', 1, 1, 4);
  return s;
}

function place(s: PlayerState, defId: string, level: number, x: number, y: number): GridItemInstance {
  const it: GridItemInstance = { instanceId: `i${s.nextInstanceId++}`, defId, level, gridX: x, gridY: y };
  if (itemDef(defId).category === 'ammo') it.charges = AMMO_PER_PACK;
  s.inventory.push(it);
  return it;
}

// ---------- persistence ----------

interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadGame(): PlayerState {
  try {
    const raw = storage()?.getItem(SAVE_KEY);
    if (raw) {
      const s = migrate(JSON.parse(raw) as PlayerState);
      if (s && s.version === SAVE_VERSION && Array.isArray(s.inventory)) return s;
    }
  } catch {
    // corrupted save: start fresh
  }
  return newGame();
}

/** Bring an older save up to date. Returns null if it can't be read. */
export function migrate(s: PlayerState): PlayerState | null {
  if (!s || typeof s !== 'object' || !Array.isArray(s.inventory)) return null;
  if (s.version === 1) {
    // v2 added ammo packs (blaster shots are now limited) and more worlds.
    s.inventory = s.inventory.filter((it) => {
      try {
        itemDef(it.defId);
        return true;
      } catch {
        return false;
      }
    });
    for (let i = 0; i < STARTING_AMMO_PACKS; i++) {
      if (!addItem(s, 'ammo_pack')) s.credits += 60;
    }
    s.version = 2;
  }
  return s.version === SAVE_VERSION ? s : null;
}

export function saveGame(s: PlayerState): void {
  try {
    storage()?.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // storage full / unavailable: game still works, just won't persist
  }
}

export function resetSave(): PlayerState {
  try {
    storage()?.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
  return newGame();
}

// ---------- inventory ----------

/** Put a new item in the first free spot. */
export function addItem(s: PlayerState, defId: string, level = 1): GridItemInstance | null {
  const spot = findFreeSpot(s.unlockedCells, s.inventory, defId);
  if (!spot) return null;
  return place(s, defId, level, spot.x, spot.y);
}

export function dropItem(s: PlayerState, id: string, pointer: Cell, topLeft: Cell): Result & { kind?: string } {
  const moving = s.inventory.find((it) => it.instanceId === id);
  if (!moving) return fail('Item missing');
  const r = resolveDrop(s.unlockedCells, s.inventory, moving, pointer, topLeft);
  switch (r.kind) {
    case 'move':
      s.inventory = applyMove(s.inventory, id, r.x, r.y);
      return { ...ok(), kind: 'move' };
    case 'merge': {
      s.inventory = applyMerge(s.inventory, id, r.targetId);
      const t = s.inventory.find((it) => it.instanceId === r.targetId);
      return { ...ok(`Merged! ${itemDef(moving.defId).name} Lv.${t?.level}`), kind: 'merge' };
    }
    case 'refill': {
      const target = s.inventory.find((it) => it.instanceId === r.targetId);
      if (!target) return { ...fail('Item missing'), kind: 'invalid' };
      const move = Math.min(AMMO_PER_PACK - (target.charges ?? 0), moving.charges ?? 0);
      target.charges = (target.charges ?? 0) + move;
      moving.charges = (moving.charges ?? 0) - move;
      if ((moving.charges ?? 0) <= 0) s.inventory = s.inventory.filter((it) => it.instanceId !== id);
      return { ...ok(`Ammo combined: ${target.charges} shots`), kind: 'refill' };
    }
    case 'wildcard': {
      s.inventory = s.inventory
        .filter((it) => it.instanceId !== id)
        .map((it) => (it.instanceId === r.targetId ? { ...it, level: it.level + 1 } : it));
      const t = s.inventory.find((it) => it.instanceId === r.targetId);
      return { ...ok(`Wildcard! ${t ? itemDef(t.defId).name : ''} Lv.${t?.level}`), kind: 'wildcard' };
    }
    default:
      return { ...fail(r.reason), kind: 'invalid' };
  }
}

/** CHANGE button: repack everything tidily (big items first). Leaves things as-is if it can't fit all. */
export function autoArrange(s: PlayerState): Result {
  const order = [...s.inventory].sort((a, b) => {
    const da = itemDef(a.defId);
    const db = itemDef(b.defId);
    const catOrder = ['melee', 'shield', 'ranged', 'wildcard', 'ammo', 'part'];
    return (
      db.width * db.height - da.width * da.height ||
      catOrder.indexOf(da.category) - catOrder.indexOf(db.category) ||
      b.level - a.level ||
      a.defId.localeCompare(b.defId) ||
      (b.charges ?? 0) - (a.charges ?? 0)
    );
  });
  const placed: GridItemInstance[] = [];
  for (const it of order) {
    const spot = findFreeSpot(s.unlockedCells, placed, it.defId);
    if (!spot) return fail('Could not tidy, backpack too full');
    placed.push({ ...it, gridX: spot.x, gridY: spot.y });
  }
  s.inventory = placed;
  return ok('Tidied');
}

export function sellItem(s: PlayerState, id: string): Result {
  const it = s.inventory.find((i) => i.instanceId === id);
  if (!it) return fail('Item missing');
  const value = sellValue(it.defId, it.level, it.charges);
  s.inventory = s.inventory.filter((i) => i.instanceId !== id);
  s.credits += value;
  return ok(`Sold for ${value}`);
}

export function unlockCell(s: PlayerState, x: number, y: number): Result {
  if (isUnlocked(s.unlockedCells, x, y)) return fail('Already open');
  const cost = unlockCost(s.unlockedCells);
  if (s.credits < cost) return fail(`Need ${cost} credits`);
  s.credits -= cost;
  const row = s.unlockedCells[y];
  if (row) row[x] = true;
  return ok(`Slot unlocked (-${cost})`);
}

/** Tap a wildcard: it turns into a random Lv.2 weapon/shield, or an Energy Core. */
export function openWildcard(s: PlayerState, id: string, rng: Rng = Math.random): Result {
  const wild = s.inventory.find((i) => i.instanceId === id);
  if (!wild || wild.defId !== 'mystery_wildcard') return fail('Not a wildcard');
  const roll = rng();
  const defId = roll < 0.75 ? GEAR_IDS[Math.floor(rng() * GEAR_IDS.length)] ?? 'plasma_sword' : 'energy_core';
  const level = itemDef(defId).maxLevel >= 2 ? 2 : 1;
  const others = s.inventory.filter((i) => i.instanceId !== id);
  // Prefer the wildcard's own spot, otherwise anywhere it fits.
  const spot: Cell | null = canPlace(s.unlockedCells, others, defId, wild.gridX, wild.gridY)
    ? { x: wild.gridX, y: wild.gridY }
    : findFreeSpot(s.unlockedCells, others, defId);
  if (!spot) return fail(`No room for a ${itemDef(defId).name}!`);
  s.inventory = others;
  place(s, defId, level, spot.x, spot.y);
  return ok(`You got ${itemDef(defId).name}${level > 1 ? ` Lv.${level}` : ''}!`);
}

// ---------- shop ----------

export function shopPrice(stockId: string): number {
  if (stockId === MYSTERY_PART.id) return MYSTERY_PART.price;
  return itemDef(stockId).shopPrice ?? 0;
}

export function buyShopItem(s: PlayerState, slot: number, rng: Rng = Math.random): Result {
  const stockId = s.shopStock[slot];
  if (!stockId) return fail('Sold out');
  const price = shopPrice(stockId);
  if (s.credits < price) return fail(`Need ${price} credits`);
  let defId = stockId;
  if (stockId === MYSTERY_PART.id) {
    defId = rng() < 0.2 ? 'mystery_wildcard' : PART_IDS[Math.floor(rng() * PART_IDS.length)] ?? 'alloy_plate';
  }
  const it = addItem(s, defId);
  if (!it) return fail('Backpack full!');
  s.credits -= price;
  s.shopStock = s.shopStock.map((v, i) => (i === slot ? '' : v));
  return ok(`Bought ${itemDef(defId).name}`);
}

/** The shop always sells ammo packs. */
export const AMMO_PRICE = 60;

export function buyAmmo(s: PlayerState): Result {
  if (s.credits < AMMO_PRICE) return fail(`Need ${AMMO_PRICE} credits`);
  const it = addItem(s, 'ammo_pack');
  if (!it) return fail('Backpack full!');
  s.credits -= AMMO_PRICE;
  return ok(`Bought Ammo Pack (+${AMMO_PER_PACK} shots)`);
}

export function buyWildcardWithCrystals(s: PlayerState): Result {
  if (s.crystals < WILDCARD_CRYSTAL_PRICE) return fail(`Need ${WILDCARD_CRYSTAL_PRICE} crystals`);
  const it = addItem(s, 'mystery_wildcard');
  if (!it) return fail('Backpack full!');
  s.crystals -= WILDCARD_CRYSTAL_PRICE;
  return ok('Got a Mystery Wildcard');
}

export function refreshShop(s: PlayerState, rng: Rng = Math.random): void {
  const pick = () => {
    if (rng() < 0.25) {
      const gear = ['plasma_sword', 'stun_axe', 'laser_pistol', 'energy_shield'];
      return gear[Math.floor(rng() * gear.length)] ?? 'plasma_sword';
    }
    return PART_IDS[Math.floor(rng() * PART_IDS.length)] ?? 'alloy_plate';
  };
  s.shopStock = [pick(), pick(), MYSTERY_PART.id];
}

// ---------- ammo ----------

function ammoPacks(s: PlayerState): GridItemInstance[] {
  return s.inventory
    .filter((it) => itemDef(it.defId).category === 'ammo')
    .sort((a, b) => a.gridY - b.gridY || a.gridX - b.gridX);
}

/** Blaster shots carried into a fight: every ammo pack's charges added up. */
export function totalAmmo(s: PlayerState): number {
  return ammoPacks(s).reduce((n, it) => n + (it.charges ?? 0), 0);
}

/**
 * After a fight, put the shots left back into packs: fill packs in backpack order,
 * throw away empty ones, and make new packs for extra ammo found (if there's room).
 * Returns how many shots didn't fit.
 */
export function settleAmmo(s: PlayerState, shots: number): number {
  let left = Math.max(0, Math.floor(shots));
  const empty: string[] = [];
  for (const p of ammoPacks(s)) {
    const n = Math.min(AMMO_PER_PACK, left);
    p.charges = n;
    left -= n;
    if (n === 0) empty.push(p.instanceId);
  }
  s.inventory = s.inventory.filter((it) => !empty.includes(it.instanceId));
  while (left > 0) {
    const it = addItem(s, 'ammo_pack');
    if (!it) break;
    it.charges = Math.min(AMMO_PER_PACK, left);
    left -= it.charges;
  }
  return left;
}

// ---------- levels ----------

/** Start the levels again from 1-1, keeping gear, credits and upgrades. */
export function resetLevels(s: PlayerState): void {
  s.completedStages = [];
  s.currentStageId = STAGE_ORDER[0] ?? '1-1';
}

// ---------- crafting ----------

export function partCounts(s: PlayerState): Record<string, number> {
  const c: Record<string, number> = {};
  for (const it of s.inventory) if (itemDef(it.defId).category === 'part') c[it.defId] = (c[it.defId] ?? 0) + 1;
  return c;
}

export function craft(s: PlayerState, grid: CraftGrid): Result {
  const recipe = matchRecipe(grid);
  if (!recipe) return fail('No recipe matches');
  const need = partsNeeded(grid);
  const have = partCounts(s);
  for (const [id, n] of Object.entries(need)) {
    if ((have[id] ?? 0) < n) return fail(`Not enough ${itemDef(id).name}`);
  }
  // Remove parts (last ones first), then make sure the result fits.
  let remaining = [...s.inventory];
  for (const [id, n] of Object.entries(need)) {
    for (let k = 0; k < n; k++) {
      const idx = remaining.map((it) => it.defId).lastIndexOf(id);
      remaining = remaining.filter((_, i) => i !== idx);
    }
  }
  const spot = findFreeSpot(s.unlockedCells, remaining, recipe.outputDefId);
  if (!spot) return fail('No room in backpack for it');
  s.inventory = remaining;
  place(s, recipe.outputDefId, recipe.outputLevel, spot.x, spot.y);
  return ok(`Crafted ${itemDef(recipe.outputDefId).name}!`);
}

// ---------- hero upgrades ----------

export function healthUpgradeCost(s: PlayerState): number {
  return 300 + (s.maxHealth - 4) * 200;
}

export function statUpgradeCost(s: PlayerState, stat: StatKey): number {
  return 150 * s.stats[stat];
}

function recomputeLevel(s: PlayerState): void {
  s.level = 1 + (s.maxHealth - 4) + (s.stats.meleeAtk - 1) + (s.stats.shield - 1) + (s.stats.speed - 1);
}

export function upgradeHealth(s: PlayerState): Result {
  if (s.maxHealth >= MAX_HEARTS) return fail('Max health reached');
  const cost = healthUpgradeCost(s);
  if (s.credits < cost) return fail(`Need ${cost} credits`);
  s.credits -= cost;
  s.maxHealth += 1;
  recomputeLevel(s);
  return ok('+1 Max Health!');
}

export function upgradeStat(s: PlayerState, stat: StatKey): Result {
  if (s.stats[stat] >= MAX_STAT_LEVEL) return fail('Max level');
  const cost = statUpgradeCost(s, stat);
  if (s.credits < cost) return fail(`Need ${cost} credits`);
  s.credits -= cost;
  s.stats[stat] += 1;
  recomputeLevel(s);
  return ok('Upgraded!');
}

// ---------- stages ----------

export interface BattleLoot {
  credits: number;
  crystals: number;
  parts: string[];
}

export interface StageClearSummary {
  credits: number;
  crystals: number;
  items: string[];
  /** Items that didn't fit and were auto-sold. */
  soldForSpace: string[];
  firstClear: boolean;
}

export function completeStage(s: PlayerState, stageId: string, loot: BattleLoot, rng: Rng = Math.random): StageClearSummary {
  const st = stageDef(stageId);
  const firstClear = !s.completedStages.includes(stageId);
  // Replays pay half the stage reward (still worth farming).
  const stageCredits = firstClear ? st.rewardCredits : Math.round(st.rewardCredits / 2);
  const stageCrystals = firstClear ? (st.rewardCrystals ?? 0) : 0;
  const credits = stageCredits + loot.credits;
  s.credits += credits;
  s.crystals += stageCrystals + loot.crystals;
  const items = [...loot.parts, ...(firstClear ? (st.rewardItems ?? []) : [])];
  const soldForSpace: string[] = [];
  for (const id of items) {
    if (!addItem(s, id)) {
      soldForSpace.push(id);
      s.credits += sellValue(id, 1);
    }
  }
  if (firstClear) s.completedStages.push(stageId);
  const idx = STAGE_ORDER.indexOf(stageId);
  const next = STAGE_ORDER[idx + 1];
  s.currentStageId = firstClear && next ? next : s.currentStageId;
  refreshShop(s, rng);
  return { credits, crystals: stageCrystals + loot.crystals, items, soldForSpace, firstClear };
}
