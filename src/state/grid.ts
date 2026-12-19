// Pure grid-inventory logic: placement, merging, wildcards, loadout. No Phaser here.
import { AMMO_PER_PACK, itemDef, itemStats } from '../data/items.ts';
import type { GridItemInstance } from '../data/types.ts';

export const GRID_SIZE = 6;

export type Unlocked = readonly (readonly boolean[])[];

export interface Cell {
  x: number;
  y: number;
}

export function cellsOf(item: Pick<GridItemInstance, 'defId' | 'gridX' | 'gridY'>): Cell[] {
  const d = itemDef(item.defId);
  const cells: Cell[] = [];
  for (let dy = 0; dy < d.height; dy++) {
    for (let dx = 0; dx < d.width; dx++) cells.push({ x: item.gridX + dx, y: item.gridY + dy });
  }
  return cells;
}

export function isUnlocked(unlocked: Unlocked, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < GRID_SIZE && y < GRID_SIZE && (unlocked[y]?.[x] ?? false);
}

export function itemAt(inventory: readonly GridItemInstance[], x: number, y: number): GridItemInstance | undefined {
  return inventory.find((it) => cellsOf(it).some((c) => c.x === x && c.y === y));
}

/** Can an item of `defId` sit with its top-left at (x, y), ignoring the given instances? */
export function canPlace(
  unlocked: Unlocked,
  inventory: readonly GridItemInstance[],
  defId: string,
  x: number,
  y: number,
  ignore: readonly string[] = [],
): boolean {
  const cells = cellsOf({ defId, gridX: x, gridY: y });
  return cells.every((c) => {
    if (!isUnlocked(unlocked, c.x, c.y)) return false;
    const occ = itemAt(inventory, c.x, c.y);
    return !occ || ignore.includes(occ.instanceId);
  });
}

/** First top-left position (row by row) where the item fits, or null if the backpack is full. */
export function findFreeSpot(unlocked: Unlocked, inventory: readonly GridItemInstance[], defId: string): Cell | null {
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (canPlace(unlocked, inventory, defId, x, y)) return { x, y };
    }
  }
  return null;
}

export function canMerge(a: GridItemInstance, b: GridItemInstance): boolean {
  if (a.instanceId === b.instanceId) return false;
  if (a.defId !== b.defId || a.level !== b.level) return false;
  return a.level < itemDef(a.defId).maxLevel;
}

/** Wildcards upgrade Lv.1-2 gear (not parts or other wildcards) by one level. */
export function canWildcard(wild: GridItemInstance, target: GridItemInstance): boolean {
  if (wild.defId !== 'mystery_wildcard' || wild.instanceId === target.instanceId) return false;
  const d = itemDef(target.defId);
  if (d.category === 'part' || d.category === 'wildcard' || d.category === 'ammo') return false;
  return target.level <= 2 && target.level < d.maxLevel;
}

/** Drop an ammo pack on a part-used one to top it up. */
export function canRefill(moving: GridItemInstance, target: GridItemInstance): boolean {
  if (moving.instanceId === target.instanceId) return false;
  const d = itemDef(target.defId);
  if (d.category !== 'ammo' || moving.defId !== target.defId) return false;
  return (target.charges ?? 0) < AMMO_PER_PACK && (moving.charges ?? 0) > 0;
}

export type DropResult =
  | { kind: 'move'; x: number; y: number }
  | { kind: 'merge'; targetId: string }
  | { kind: 'wildcard'; targetId: string }
  | { kind: 'refill'; targetId: string }
  | { kind: 'invalid'; reason: string };

/**
 * Decide what happens when `moving` is dropped.
 * `pointer` is the cell under the finger (used to find a merge target);
 * `topLeft` is where the item's top-left would land for a plain move.
 */
export function resolveDrop(
  unlocked: Unlocked,
  inventory: readonly GridItemInstance[],
  moving: GridItemInstance,
  pointer: Cell,
  topLeft: Cell,
): DropResult {
  const target = itemAt(inventory, pointer.x, pointer.y);
  if (target && target.instanceId !== moving.instanceId) {
    if (canMerge(moving, target)) return { kind: 'merge', targetId: target.instanceId };
    if (canWildcard(moving, target)) return { kind: 'wildcard', targetId: target.instanceId };
    if (canRefill(moving, target)) return { kind: 'refill', targetId: target.instanceId };
  }
  if (canPlace(unlocked, inventory, moving.defId, topLeft.x, topLeft.y, [moving.instanceId])) {
    return { kind: 'move', x: topLeft.x, y: topLeft.y };
  }
  if (target && target.instanceId !== moving.instanceId) {
    if (target.defId === moving.defId && target.level !== moving.level) {
      return { kind: 'invalid', reason: 'Levels must match to merge' };
    }
    if (target.defId === moving.defId && itemDef(target.defId).category === 'ammo') return { kind: 'invalid', reason: 'That pack is full' };
    if (target.defId === moving.defId) return { kind: 'invalid', reason: 'Already max level' };
  }
  return { kind: 'invalid', reason: "Doesn't fit there" };
}

/** Merge `movingId` into `targetId`: target levels up, moving is removed. */
export function applyMerge(inventory: readonly GridItemInstance[], movingId: string, targetId: string): GridItemInstance[] {
  return inventory
    .filter((it) => it.instanceId !== movingId)
    .map((it) => (it.instanceId === targetId ? { ...it, level: it.level + 1 } : it));
}

export function applyMove(inventory: readonly GridItemInstance[], id: string, x: number, y: number): GridItemInstance[] {
  return inventory.map((it) => (it.instanceId === id ? { ...it, gridX: x, gridY: y } : it));
}

export function usedCells(inventory: readonly GridItemInstance[]): number {
  return inventory.reduce((n, it) => n + cellsOf(it).length, 0);
}

export function unlockedCount(unlocked: Unlocked): number {
  return unlocked.reduce((n, row) => n + row.filter(Boolean).length, 0);
}

export const INITIAL_UNLOCKED = 20;

/** Starting layout: a 4-wide x 5-tall block (20 cells) of the 6x6 frame is open. */
export function initialUnlocked(): boolean[][] {
  return Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_, x) => x >= 1 && x <= 4 && y <= 4),
  );
}

/** Each extra cell costs a bit more than the last. */
export function unlockCost(unlocked: Unlocked): number {
  const extra = unlockedCount(unlocked) - INITIAL_UNLOCKED;
  return 150 + Math.max(0, extra) * 50;
}

export interface Loadout {
  melee?: GridItemInstance;
  ranged?: GridItemInstance;
  shield?: GridItemInstance;
}

function power(it: GridItemInstance): number {
  const s = itemStats(it.defId, it.level);
  return (s.damage ?? 0) * (s.attackSpeed ?? 1) + (s.defense ?? 0) * 10;
}

/** The strongest melee, ranged and shield items in the backpack are what you fight with. */
export function computeLoadout(inventory: readonly GridItemInstance[]): Loadout {
  const best = (cat: string) =>
    inventory
      .filter((it) => itemDef(it.defId).category === cat)
      .sort((a, b) => power(b) - power(a))[0];
  return { melee: best('melee'), ranged: best('ranged'), shield: best('shield') };
}
