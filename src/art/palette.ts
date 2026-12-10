// Shared colours for SVG art and Phaser UI. Comic-book sci-fi: ink outlines,
// weathered steel, rust, cyan plasma, neon-green merges, purple mystery, red danger.
export const C = {
  ink: '#15131a',
  steel900: '#1b2129',
  steel800: '#242c36',
  steel700: '#2f3945',
  steel600: '#3d4856',
  steel500: '#566271',
  steel400: '#76828f',
  steel300: '#9aa4ae',
  steel200: '#c3cad1',
  steel100: '#e4e8ec',
  rust: '#b5652f',
  rustDark: '#7d3f1c',
  scarf: '#d0602c',
  skin: '#e2ab7d',
  skinShade: '#c48a5d',
  leather: '#6b4a2f',
  leatherDark: '#4a3220',
  cyan: '#4fe3ff',
  cyanDeep: '#1aa7d6',
  green: '#7dff5a',
  greenDeep: '#2fb53a',
  purple: '#b45cff',
  purpleDeep: '#6a2bb8',
  red: '#ff3b3b',
  redDeep: '#a8141c',
  gold: '#ffd23f',
  goldDeep: '#c98a12',
  hazard: '#f2c230',
  alienGreen: '#8bc34a',
  alienGreenDark: '#557a2c',
  alienPurple: '#b07ab8',
  alienPurpleDark: '#6f4277',
  alienTan: '#c9a27a',
  alienTanDark: '#8a6745',
} as const;

/** Same colours as numbers for Phaser. */
export function hex(c: string): number {
  return parseInt(c.replace('#', ''), 16);
}
