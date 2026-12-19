import { describe, expect, it } from 'vitest';
import { itemDef, itemStats, sellValue } from '../src/data/items.ts';
import { ENEMIES, isSectorUnlocked, isStageUnlocked, nextStageId, SECTORS, STAGE_ORDER, STAGES, stagesInSector } from '../src/data/stages.ts';
import { RECIPES } from '../src/data/recipes.ts';
import { emptyCraftGrid, matchRecipe } from '../src/state/crafting.ts';
import {
  canPlace,
  cellsOf,
  computeLoadout,
  findFreeSpot,
  initialUnlocked,
  itemAt,
  resolveDrop,
  unlockCost,
  unlockedCount,
  usedCells,
} from '../src/state/grid.ts';
import {
  autoArrange as autoArrangeFn,
  addItem,
  AMMO_PRICE,
  baitGear,
  buyAmmo,
  buyShopItem,
  hasMergePartner,
  parseStock,
  refreshShop,
  shopPrice,
  buyWildcardWithCrystals,
  completeStage,
  craft,
  dropItem,
  migrate,
  newGame,
  openWildcard,
  resetLevels,
  SAVE_VERSION,
  settleAmmo,
  totalAmmo,
  sellItem,
  unlockCell,
  upgradeHealth,
  upgradeStat,
} from '../src/state/store.ts';
import type { GridItemInstance } from '../src/data/types.ts';

const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length] ?? 0;
};

function noOverlaps(inv: GridItemInstance[]) {
  const seen = new Set<string>();
  for (const it of inv) {
    for (const c of cellsOf(it)) {
      const k = `${c.x},${c.y}`;
      expect(seen.has(k), `overlap at ${k}`).toBe(false);
      seen.add(k);
    }
  }
}

describe('data', () => {
  it('every recipe uses known parts and outputs known items', () => {
    for (const r of RECIPES) {
      expect(itemDef(r.outputDefId)).toBeTruthy();
      for (const row of r.pattern) for (const c of row) if (c) expect(itemDef(c).category).toBe('part');
    }
  });
  it('stages are ordered with the final boss last', () => {
    expect(STAGES.at(-1)?.type).toBe('final_boss');
    expect(STAGE_ORDER[0]).toBe('1-1');
  });
  it('item stats scale with level', () => {
    const l1 = itemStats('plasma_sword', 1).damage ?? 0;
    const l3 = itemStats('plasma_sword', 3).damage ?? 0;
    expect(l3).toBeGreaterThan(l1 * 2);
  });
});

describe('grid', () => {
  it('starts with 20 unlocked cells and a valid starting kit', () => {
    const s = newGame();
    expect(unlockedCount(s.unlockedCells)).toBe(20);
    noOverlaps(s.inventory);
    for (const it of s.inventory) {
      expect(canPlace(s.unlockedCells, s.inventory, it.defId, it.gridX, it.gridY, [it.instanceId])).toBe(true);
    }
    // There must be room for another 2x2 shield so the first merge is possible.
    expect(findFreeSpot(s.unlockedCells, s.inventory, 'energy_shield')).not.toBeNull();
  });

  it('rejects placement on locked or occupied cells', () => {
    const s = newGame();
    expect(canPlace(s.unlockedCells, s.inventory, 'alloy_plate', 0, 0)).toBe(false); // locked column
    expect(canPlace(s.unlockedCells, s.inventory, 'alloy_plate', 1, 0)).toBe(false); // sword
    expect(canPlace(s.unlockedCells, s.inventory, 'plasma_sword', 1, 3)).toBe(false); // runs into locked row 5
  });

  it('merges two identical items into the next level', () => {
    const s = newGame();
    const second = addItem(s, 'energy_shield');
    expect(second).not.toBeNull();
    const first = s.inventory.find((i) => i.defId === 'energy_shield' && i.instanceId !== second!.instanceId)!;
    const r = dropItem(s, second!.instanceId, { x: first.gridX, y: first.gridY }, { x: first.gridX, y: first.gridY });
    expect(r.ok).toBe(true);
    expect(r.kind).toBe('merge');
    const shields = s.inventory.filter((i) => i.defId === 'energy_shield');
    expect(shields).toHaveLength(1);
    expect(shields[0]?.level).toBe(2);
    noOverlaps(s.inventory);
  });

  it('does not merge different levels or max-level items', () => {
    const inv: GridItemInstance[] = [
      { instanceId: 'a', defId: 'alloy_plate', level: 1, gridX: 1, gridY: 0 },
      { instanceId: 'b', defId: 'alloy_plate', level: 1, gridX: 2, gridY: 0 },
    ];
    const r = resolveDrop(initialUnlocked(), inv, inv[0]!, { x: 2, y: 0 }, { x: 2, y: 0 });
    expect(r.kind).toBe('invalid'); // parts are max level 1
  });

  it('moves items to free space and back', () => {
    const s = newGame();
    const plate = s.inventory.find((i) => i.defId === 'alloy_plate')!;
    const r = dropItem(s, plate.instanceId, { x: 4, y: 4 }, { x: 4, y: 4 });
    expect(r.kind).toBe('move');
    expect(itemAt(s.inventory, 4, 4)?.instanceId).toBe(plate.instanceId);
    noOverlaps(s.inventory);
  });

  it('wildcard upgrades gear but not parts', () => {
    const s = newGame();
    const wild = addItem(s, 'mystery_wildcard')!;
    const plate = s.inventory.find((i) => i.defId === 'alloy_plate')!;
    const r1 = dropItem(s, wild.instanceId, { x: plate.gridX, y: plate.gridY }, { x: plate.gridX, y: plate.gridY });
    expect(r1.kind).not.toBe('wildcard');
    const sword = s.inventory.find((i) => i.defId === 'plasma_sword')!;
    const w = s.inventory.find((i) => i.defId === 'mystery_wildcard')!;
    const r2 = dropItem(s, w.instanceId, { x: sword.gridX, y: sword.gridY + 1 }, { x: sword.gridX, y: sword.gridY + 1 });
    expect(r2.kind).toBe('wildcard');
    expect(s.inventory.find((i) => i.defId === 'plasma_sword')?.level).toBe(2);
    expect(s.inventory.some((i) => i.defId === 'mystery_wildcard')).toBe(false);
  });

  it('opening a wildcard gives an item that fits', () => {
    const s = newGame();
    const wild = addItem(s, 'mystery_wildcard')!;
    const r = openWildcard(s, wild.instanceId, seq(0.1, 0.0)); // gear roll, first gear
    expect(r.ok).toBe(true);
    expect(s.inventory.some((i) => i.defId === 'mystery_wildcard')).toBe(false);
    noOverlaps(s.inventory);
  });

  it('loadout picks the strongest of each category', () => {
    const s = newGame();
    addItem(s, 'plasma_sword', 2);
    const lo = computeLoadout(s.inventory);
    expect(lo.melee?.level).toBe(2);
    expect(lo.ranged?.defId).toBe('laser_pistol');
    expect(lo.shield?.defId).toBe('energy_shield');
  });

  it('auto-arrange keeps every item and never overlaps', () => {
    const s = newGame();
    addItem(s, 'energy_shield');
    addItem(s, 'laser_coil');
    const n = s.inventory.length;
    const { ok: done } = autoArrangeFn(s);
    expect(done).toBe(true);
    expect(s.inventory).toHaveLength(n);
    noOverlaps(s.inventory);
    for (const it of s.inventory) expect(canPlace(s.unlockedCells, s.inventory, it.defId, it.gridX, it.gridY, [it.instanceId])).toBe(true);
  });

  it('unlocking cells costs credits and gets pricier', () => {
    const s = newGame();
    s.credits = 1000;
    const c1 = unlockCost(s.unlockedCells);
    expect(unlockCell(s, 0, 0).ok).toBe(true);
    expect(s.credits).toBe(1000 - c1);
    expect(unlockCost(s.unlockedCells)).toBeGreaterThan(c1);
    expect(unlockCell(s, 0, 0).ok).toBe(false);
    s.credits = 0;
    expect(unlockCell(s, 5, 5).ok).toBe(false);
  });
});

describe('shop & economy', () => {
  it('buys into free space and refuses when broke', () => {
    const s = newGame();
    s.credits = 1000;
    const before = s.inventory.length;
    expect(buyShopItem(s, 0).ok).toBe(true);
    expect(s.inventory.length).toBe(before + 1);
    expect(buyShopItem(s, 0).ok).toBe(false); // sold out
    s.credits = 0;
    expect(buyShopItem(s, 1).ok).toBe(false);
  });

  it('mystery part rolls a part or wildcard', () => {
    const s = newGame();
    s.credits = 1000;
    expect(buyShopItem(s, 2, seq(0.1)).ok).toBe(true);
    expect(s.inventory.some((i) => i.defId === 'mystery_wildcard')).toBe(true);
  });

  it('refuses to buy when the backpack is full', () => {
    const s = newGame();
    s.credits = 100000;
    let guard = 0;
    while (addItem(s, 'alloy_plate') && guard++ < 50);
    expect(usedCells(s.inventory)).toBe(unlockedCount(s.unlockedCells));
    expect(buyShopItem(s, 0).ok).toBe(false);
  });

  it('selling removes the item and pays', () => {
    const s = newGame();
    const plate = s.inventory.find((i) => i.defId === 'alloy_plate')!;
    const c = s.credits;
    expect(sellItem(s, plate.instanceId).ok).toBe(true);
    expect(s.credits).toBeGreaterThan(c);
  });

  it('crystals buy wildcards', () => {
    const s = newGame();
    expect(buyWildcardWithCrystals(s).ok).toBe(false);
    s.crystals = 5;
    expect(buyWildcardWithCrystals(s).ok).toBe(true);
    expect(s.crystals).toBe(2);
  });

  it('hero upgrades cost credits and raise level', () => {
    const s = newGame();
    s.credits = 2000;
    expect(upgradeHealth(s).ok).toBe(true);
    expect(s.maxHealth).toBe(5);
    expect(upgradeStat(s, 'meleeAtk').ok).toBe(true);
    expect(s.stats.meleeAtk).toBe(2);
    expect(s.level).toBe(3);
  });
});

describe('crafting', () => {
  it('matches the plasma axe recipe exactly', () => {
    const g = emptyCraftGrid();
    expect(matchRecipe(g)).toBeUndefined();
    const r = RECIPES[0]!;
    const grid = r.pattern.map((row) => [...row]);
    expect(matchRecipe(grid)?.outputDefId).toBe('plasma_axe');
    grid[0]![0] = null;
    expect(matchRecipe(grid)).toBeUndefined();
  });

  it('crafting consumes parts and adds the result', () => {
    const s = newGame();
    s.unlockedCells = s.unlockedCells.map((row) => row.map(() => true));
    for (let i = 0; i < 2; i++) addItem(s, 'alloy_plate');
    addItem(s, 'laser_coil');
    addItem(s, 'energy_core');
    addItem(s, 'energy_core');
    const grid = RECIPES[0]!.pattern.map((row) => [...row]);
    const r = craft(s, grid);
    expect(r.ok, r.msg).toBe(true);
    expect(s.inventory.some((i) => i.defId === 'plasma_axe')).toBe(true);
    expect(s.inventory.filter((i) => i.defId === 'alloy_plate')).toHaveLength(1);
    expect(s.inventory.filter((i) => i.defId === 'energy_core')).toHaveLength(0);
    noOverlaps(s.inventory);
  });

  it('crafting fails without parts', () => {
    const s = newGame();
    const grid = RECIPES[1]!.pattern.map((row) => [...row]);
    expect(craft(s, grid).ok).toBe(false);
  });
});

describe('stages', () => {
  it('unlocks stages in order', () => {
    expect(isStageUnlocked('1-1', [])).toBe(true);
    expect(isStageUnlocked('1-2', [])).toBe(false);
    expect(isStageUnlocked('1-2', ['1-1'])).toBe(true);
    expect(nextStageId(['1-1'])).toBe('1-2');
  });

  it('completing a stage banks loot and rewards once', () => {
    const s = newGame();
    const c0 = s.credits;
    const sum = completeStage(s, '1-1', { credits: 40, crystals: 0, parts: ['laser_coil'] });
    expect(sum.firstClear).toBe(true);
    expect(s.credits).toBe(c0 + 120 + 40);
    expect(s.completedStages).toContain('1-1');
    expect(s.currentStageId).toBe('1-2');
    const again = completeStage(s, '1-1', { credits: 0, crystals: 0, parts: [] });
    expect(again.firstClear).toBe(false);
    expect(again.credits).toBe(60);
  });

  it('mini-boss gives crystals and a wildcard', () => {
    const s = newGame();
    completeStage(s, '1-4', { credits: 0, crystals: 0, parts: [] });
    expect(s.crystals).toBe(3);
    expect(s.inventory.some((i) => i.defId === 'mystery_wildcard')).toBe(true);
  });
});

describe('ammo', () => {
  it('a new game starts with two full ammo packs', () => {
    const s = newGame();
    expect(s.inventory.filter((i) => i.defId === 'ammo_pack')).toHaveLength(2);
    expect(totalAmmo(s)).toBe(30);
    noOverlaps(s.inventory);
  });

  it('ammo packs are not weapons and cannot take wildcards', () => {
    const s = newGame();
    const lo = computeLoadout(s.inventory);
    expect([lo.melee, lo.ranged, lo.shield].some((it) => it?.defId === 'ammo_pack')).toBe(false);
    const wild = addItem(s, 'mystery_wildcard')!;
    const pack = s.inventory.find((i) => i.defId === 'ammo_pack')!;
    const r = dropItem(s, wild.instanceId, { x: pack.gridX, y: pack.gridY }, { x: pack.gridX, y: pack.gridY });
    expect(r.kind).not.toBe('wildcard');
  });

  it('settling after a fight refills packs in order and drops empty ones', () => {
    const s = newGame();
    expect(settleAmmo(s, 20)).toBe(0);
    const packs = s.inventory.filter((i) => i.defId === 'ammo_pack');
    expect(packs.map((p) => p.charges)).toEqual([15, 5]);
    settleAmmo(s, 7);
    expect(s.inventory.filter((i) => i.defId === 'ammo_pack').map((p) => p.charges)).toEqual([7]);
    settleAmmo(s, 0);
    expect(s.inventory.some((i) => i.defId === 'ammo_pack')).toBe(false);
    expect(totalAmmo(s)).toBe(0);
  });

  it('extra ammo found becomes new packs', () => {
    const s = newGame();
    settleAmmo(s, 40);
    expect(totalAmmo(s)).toBe(40);
    expect(s.inventory.filter((i) => i.defId === 'ammo_pack')).toHaveLength(3);
    noOverlaps(s.inventory);
  });

  it('buys ammo from the shop and combines part-used packs', () => {
    const s = newGame();
    s.credits = AMMO_PRICE;
    expect(buyAmmo(s).ok).toBe(true);
    expect(s.credits).toBe(0);
    expect(totalAmmo(s)).toBe(45);
    expect(buyAmmo(s).ok).toBe(false);
    settleAmmo(s, 20); // packs now 15, 5
    const [a, b] = s.inventory.filter((i) => i.defId === 'ammo_pack');
    a!.charges = 8;
    b!.charges = 5;
    const r = dropItem(s, b!.instanceId, { x: a!.gridX, y: a!.gridY }, { x: a!.gridX, y: a!.gridY });
    expect(r.kind).toBe('refill');
    expect(s.inventory.filter((i) => i.defId === 'ammo_pack').map((p) => p.charges)).toEqual([13]);
  });

  it('a part-used pack sells for less', () => {
    expect(sellValue('ammo_pack', 1, 15)).toBe(30);
    expect(sellValue('ammo_pack', 1, 5)).toBe(10);
  });

  it('old saves get ammo packs when loaded', () => {
    const s = newGame();
    s.inventory = s.inventory.filter((i) => i.defId !== 'ammo_pack');
    s.version = 1;
    const m = migrate(s)!;
    expect(m.version).toBe(SAVE_VERSION);
    expect(totalAmmo(m)).toBe(30);
  });
});

describe('sectors & reset', () => {
  it('has three sectors, each ending in a boss', () => {
    expect(SECTORS).toHaveLength(3);
    for (const sec of SECTORS) {
      const st = stagesInSector(sec.id);
      expect(st.length).toBe(5);
      expect(st[st.length - 1]?.type).toBe('final_boss');
      for (const stage of st) for (const wv of stage.waves) for (const e of wv.enemies) expect(ENEMIES[e.enemyId]).toBeDefined();
    }
  });

  it('a sector opens once the previous boss is beaten', () => {
    const sector1 = stagesInSector(1).map((s) => s.id);
    expect(isSectorUnlocked(1, [])).toBe(true);
    expect(isSectorUnlocked(2, sector1.slice(0, 4))).toBe(false);
    expect(isSectorUnlocked(2, sector1)).toBe(true);
    expect(isSectorUnlocked(3, sector1)).toBe(false);
    expect(nextStageId(sector1)).toBe('2-1');
  });

  it('restarting levels keeps gear and credits', () => {
    const s = newGame();
    completeStage(s, '1-1', { credits: 0, crystals: 0, parts: [] });
    const credits = s.credits;
    const items = s.inventory.length;
    resetLevels(s);
    expect(s.completedStages).toEqual([]);
    expect(s.currentStageId).toBe('1-1');
    expect(s.credits).toBe(credits);
    expect(s.inventory.length).toBe(items);
  });

  it('gear can now merge up to level 4', () => {
    const inv: GridItemInstance[] = [
      { instanceId: 'a', defId: 'laser_pistol', level: 3, gridX: 1, gridY: 0 },
      { instanceId: 'b', defId: 'laser_pistol', level: 3, gridX: 1, gridY: 1 },
    ];
    expect(resolveDrop(initialUnlocked(), inv, inv[0]!, { x: 1, y: 1 }, { x: 1, y: 1 }).kind).toBe('merge');
  });
});

describe('merge supply', () => {
  it('the first shop sells a spare sword you can afford and merge', () => {
    const s = newGame();
    expect(s.shopStock[0]).toBe('plasma_sword');
    expect(s.credits).toBeGreaterThanOrEqual(shopPrice('plasma_sword'));
    const r = buyShopItem(s, 0);
    expect(r.ok).toBe(true);
    expect(r.msg).toContain('MERGE');
    const swords = s.inventory.filter((i) => i.defId === 'plasma_sword');
    expect(swords).toHaveLength(2);
    const m = dropItem(s, swords[1]!.instanceId, { x: swords[0]!.gridX, y: swords[0]!.gridY }, { x: swords[0]!.gridX, y: swords[0]!.gridY });
    expect(m.kind).toBe('merge');
  });

  it('restocks always include a copy of gear you own', () => {
    const s = newGame();
    for (let k = 0; k < 20; k++) {
      refreshShop(s);
      const bait = parseStock(s.shopStock[0]!);
      expect(hasMergePartner(s, bait.defId, bait.level)).toBe(true);
    }
  });

  it('bait is Lv1 in sector 1 and can be Lv2 from sector 2', () => {
    const s = newGame();
    s.inventory.forEach((i) => (i.level = i.defId === 'plasma_sword' ? 2 : i.level));
    s.inventory = s.inventory.filter((i) => ['plasma_sword', 'ammo_pack'].includes(i.defId));
    expect(baitGear(s, () => 0)).toEqual({ defId: 'plasma_sword', level: 1 });
    s.completedStages = stagesInSector(1).map((x) => x.id);
    expect(baitGear(s, () => 0)).toEqual({ defId: 'plasma_sword', level: 2 });
  });

  it('Lv2 stock costs a bit less than two Lv1s', () => {
    expect(parseStock('plasma_sword@2')).toEqual({ defId: 'plasma_sword', level: 2 });
    expect(shopPrice('plasma_sword@2')).toBe(470);
    const s = newGame();
    s.credits = 1000;
    s.shopStock = ['plasma_sword@2', '', ''];
    expect(buyShopItem(s, 0).ok).toBe(true);
    expect(s.inventory.some((i) => i.defId === 'plasma_sword' && i.level === 2)).toBe(true);
  });

  it('gear picked up in a fight lands in the backpack at its level', () => {
    const s = newGame();
    completeStage(s, '1-1', { credits: 0, crystals: 0, parts: ['laser_coil'], gear: [{ defId: 'laser_pistol', level: 2 }] });
    expect(s.inventory.some((i) => i.defId === 'laser_pistol' && i.level === 2)).toBe(true);
    expect(s.inventory.some((i) => i.defId === 'laser_coil')).toBe(true);
  });

  it('gear that does not fit merges into a matching item instead of being sold', () => {
    const s = newGame();
    // Fill every free cell with 1x1 junk so nothing new fits.
    for (let n = 0; n < 40 && addItem(s, 'alloy_plate'); n++);
    const sum = completeStage(s, '1-1', { credits: 0, crystals: 0, parts: [], gear: [{ defId: 'plasma_sword', level: 1 }] });
    expect(sum.autoMerged).toEqual(['Plasma Sword Lv.2']);
    expect(s.inventory.filter((i) => i.defId === 'plasma_sword').map((i) => i.level)).toEqual([2]);
  });
});
