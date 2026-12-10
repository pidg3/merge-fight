// Pure crafting logic: shaped 3x3 recipes, like Minecraft (position matters, no shifting).
import { RECIPES } from '../data/recipes.ts';
import type { CraftingRecipe } from '../data/types.ts';

export type CraftGrid = (string | null)[][]; // [row][col] of part ids

export function emptyCraftGrid(): CraftGrid {
  return [
    [null, null, null],
    [null, null, null],
    [null, null, null],
  ];
}

export function matchRecipe(grid: CraftGrid, recipes: readonly CraftingRecipe[] = RECIPES): CraftingRecipe | undefined {
  return recipes.find((r) => r.pattern.every((row, y) => row.every((cell, x) => (grid[y]?.[x] ?? null) === cell)));
}

/** How many of each part id the grid uses. */
export function partsNeeded(grid: CraftGrid): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of grid) for (const cell of row) if (cell) counts[cell] = (counts[cell] ?? 0) + 1;
  return counts;
}

export function recipeParts(recipe: CraftingRecipe): Record<string, number> {
  return partsNeeded(recipe.pattern);
}
