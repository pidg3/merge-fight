import type { ItemDefinition } from './types.ts';

export const ITEMS: Record<string, ItemDefinition> = {
  plasma_sword: {
    id: 'plasma_sword', name: 'Plasma Sword', category: 'melee', width: 1, height: 3, maxLevel: 4,
    baseStats: { damage: 10, attackSpeed: 3.2, range: 95 }, shopPrice: 260,
    blurb: 'Fast slashes in a wide arc.',
  },
  stun_axe: {
    id: 'stun_axe', name: 'Stun Axe', category: 'melee', width: 2, height: 2, maxLevel: 4,
    baseStats: { damage: 17, attackSpeed: 2.1, range: 105 }, shopPrice: 320,
    blurb: 'Slower, heavy hits that stun enemies.',
  },
  plasma_axe: {
    id: 'plasma_axe', name: 'Plasma Axe', category: 'melee', width: 2, height: 2, maxLevel: 4,
    baseStats: { damage: 24, attackSpeed: 2.3, range: 115 }, shopPrice: 380,
    blurb: 'Crafted. Huge cleave with knockback.',
  },
  laser_pistol: {
    id: 'laser_pistol', name: 'Laser Pistol', category: 'ranged', width: 2, height: 1, maxLevel: 4,
    baseStats: { damage: 6, attackSpeed: 2.8, range: 520 }, shopPrice: 220,
    blurb: 'Shoots laser bolts.',
  },
  laser_rifle: {
    id: 'laser_rifle', name: 'Laser Rifle', category: 'ranged', width: 2, height: 1, maxLevel: 4,
    baseStats: { damage: 11, attackSpeed: 3.2, range: 640 }, shopPrice: 340,
    blurb: 'Crafted. Bolts pierce through enemies.',
  },
  energy_shield: {
    id: 'energy_shield', name: 'Energy Shield', category: 'shield', width: 2, height: 2, maxLevel: 4,
    baseStats: { defense: 3 }, shopPrice: 240,
    blurb: 'Hold to block hits and laser bolts.',
  },
  alloy_plate: {
    id: 'alloy_plate', name: 'Alloy Plate', category: 'part', width: 1, height: 1, maxLevel: 1,
    shopPrice: 120, blurb: 'Crafting part. Tough metal.',
  },
  laser_coil: {
    id: 'laser_coil', name: 'Laser Coil', category: 'part', width: 1, height: 1, maxLevel: 1,
    shopPrice: 150, blurb: 'Crafting part. Focuses energy.',
  },
  energy_core: {
    id: 'energy_core', name: 'Energy Core', category: 'part', width: 1, height: 1, maxLevel: 1,
    shopPrice: 180, blurb: 'Crafting part. Raw power.',
  },
  ammo_pack: {
    id: 'ammo_pack', name: 'Ammo Pack', category: 'ammo', width: 1, height: 1, maxLevel: 1,
    shopPrice: 60, blurb: 'Blaster ammo. Each pack holds 15 shots.',
  },
  mystery_wildcard: {
    id: 'mystery_wildcard', name: 'Mystery Wildcard', category: 'wildcard', width: 1, height: 1, maxLevel: 1,
    blurb: 'Drop on gear to level it up, or tap to open.',
  },
};

/** Shots in a full ammo pack. */
export const AMMO_PER_PACK = 15;

/** Shop-only listing: a random part or (sometimes) a wildcard. Not a grid item. */
export const MYSTERY_PART = { id: 'mystery_part', name: 'Mystery Part', price: 200 } as const;
/** Wildcards can also be bought with crystals. */
export const WILDCARD_CRYSTAL_PRICE = 3;

export const PART_IDS = ['alloy_plate', 'laser_coil', 'energy_core'] as const;
/** Gear that turns up in the shop's random slot. */
export const SHOP_GEAR_IDS = ['plasma_sword', 'stun_axe', 'laser_pistol', 'energy_shield'] as const;
export const GEAR_IDS = ['plasma_sword', 'stun_axe', 'plasma_axe', 'laser_pistol', 'laser_rifle', 'energy_shield'] as const;

export function isGear(id: string): boolean {
  const c = ITEMS[id]?.category;
  return c === 'melee' || c === 'ranged' || c === 'shield';
}

export function itemDef(id: string): ItemDefinition {
  const d = ITEMS[id];
  if (!d) throw new Error(`Unknown item ${id}`);
  return d;
}

/** Stat multiplier for an item level: Lv1 1x, Lv2 1.6x, Lv3 2.2x, Lv4 2.8x. */
export function levelMultiplier(level: number): number {
  return 1 + 0.6 * (level - 1);
}

/** Effective stats for an item at a level. */
export function itemStats(id: string, level: number) {
  const d = itemDef(id);
  const m = levelMultiplier(level);
  const b = d.baseStats ?? {};
  return {
    damage: b.damage !== undefined ? Math.round(b.damage * m) : undefined,
    defense: b.defense !== undefined ? b.defense + (level - 1) * 2 : undefined,
    attackSpeed: b.attackSpeed !== undefined ? +(b.attackSpeed * (1 + 0.1 * (level - 1))).toFixed(2) : undefined,
    range: b.range,
  };
}

/** Sell value: half the shop price (or a fixed amount for unbuyable items), scaled by level. */
export function sellValue(id: string, level: number, charges?: number): number {
  const d = itemDef(id);
  if (d.category === 'ammo') return Math.max(1, Math.round(((d.shopPrice ?? 60) / 2) * ((charges ?? AMMO_PER_PACK) / AMMO_PER_PACK)));
  const base = d.shopPrice ?? (d.category === 'wildcard' ? 150 : 200);
  return Math.round((base / 2) * Math.pow(2, level - 1));
}
