import type { CraftingRecipe } from './types.ts';

const P = 'alloy_plate';
const C = 'laser_coil';
const E = 'energy_core';

export const RECIPES: CraftingRecipe[] = [
  {
    // From the spec: 3 plates across the top, coil in the centre, cores in the bottom corners.
    id: 'r_plasma_axe',
    pattern: [
      [P, P, P],
      [null, C, null],
      [E, null, E],
    ],
    outputDefId: 'plasma_axe',
    outputLevel: 1,
  },
  {
    id: 'r_laser_rifle',
    pattern: [
      [null, null, null],
      [C, E, C],
      [null, P, null],
    ],
    outputDefId: 'laser_rifle',
    outputLevel: 1,
  },
  {
    id: 'r_energy_shield',
    pattern: [
      [null, P, null],
      [P, E, P],
      [null, P, null],
    ],
    outputDefId: 'energy_shield',
    outputLevel: 1,
  },
];
