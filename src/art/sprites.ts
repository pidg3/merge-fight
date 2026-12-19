// All game art as SVG strings, rasterised to Phaser textures at boot (see textures.ts).
// Placeholder-quality but in the target style: thick ink outlines, steel + rust, glowing energy.
// Every sprite is a separate texture key, so any one can later be swapped for painted art.
import { C } from './palette.ts';
import { SPRITES_WORLDS } from './sprites-worlds.ts';

import { K, glow, lin, rad, rivet, sv, type SpriteDef } from './svg.ts';

export type { SpriteDef };

// ---------------------------------------------------------------- hero

function hero(frame: 0 | 1): SpriteDef {
  // Facing right. Feet at bottom centre (60, 165).
  const backLeg = frame === 0 ? 'M48 118 L40 150 L54 153 L62 121 Z' : 'M52 118 L52 151 L66 151 L66 120 Z';
  const backBoot = frame === 0 ? 'M34 148 L58 148 L58 162 L32 162 Z' : 'M46 148 L70 148 L70 162 L44 162 Z';
  const frontLeg = frame === 0 ? 'M68 118 L80 148 L93 144 L82 116 Z' : 'M64 118 L66 150 L80 150 L80 118 Z';
  const frontBoot = frame === 0 ? 'M76 144 L100 141 L102 156 L77 159 Z' : 'M60 148 L86 148 L86 162 L58 162 Z';
  return sv(
    124,
    168,
    `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M44 74 C26 78 14 88 4 108 L18 110 C26 96 36 88 50 86 Z" fill="${C.scarf}"/>
      <path d="${backLeg}" fill="${C.steel600}"/><path d="${backBoot}" fill="${C.leatherDark}"/>
      <path d="M40 80 C34 92 36 106 40 112 L50 110 L52 84 Z" fill="${C.steel300}"/>
      <path d="${frontLeg}" fill="${C.steel500}"/><path d="${frontBoot}" fill="${C.leather}"/>
      <path d="M44 74 Q38 104 46 122 L84 122 Q92 104 88 74 Q66 64 44 74 Z" fill="url(#armor)"/>
      <path d="M52 84 Q66 92 82 84 L80 104 Q66 110 54 104 Z" fill="${C.steel200}" stroke-width="3"/>
      <rect x="44" y="108" width="44" height="10" rx="2" fill="${C.leather}"/>
      <rect x="60" y="107" width="10" height="12" rx="2" fill="${C.steel300}" stroke-width="3"/>
      <rect x="76" y="110" width="10" height="13" rx="2" fill="${C.leatherDark}" stroke-width="3"/>
      <circle cx="66" cy="42" r="31" fill="url(#helm)"/>
      <path d="M38 30 Q66 6 94 30" fill="none" stroke="${C.scarf}" stroke-width="6"/>
      <path d="M38 30 Q66 6 94 30" fill="none" stroke-width="2"/>
      <ellipse cx="74" cy="48" rx="19" ry="21" fill="${C.steel500}" stroke-width="4"/>
      <ellipse cx="75" cy="49" rx="15" ry="17" fill="${C.skin}" stroke-width="3"/>
      <path d="M62 55 Q70 62 84 57 L84 66 Q74 70 64 64 Z" fill="${C.skinShade}" stroke="none"/>
      <path d="M66 40 L76 43 M82 43 L89 40" stroke-width="3"/>
      <ellipse cx="72" cy="48" rx="2.6" ry="3.4" fill="${K}" stroke="none"/>
      <ellipse cx="85" cy="48" rx="2.4" ry="3.2" fill="${K}" stroke="none"/>
      <path d="M74 60 L84 59" stroke-width="2.5"/>
      <rect x="40" y="40" width="9" height="16" rx="3" fill="${C.steel400}" stroke-width="3"/>
      <path d="M44 70 Q66 84 90 70 L90 80 Q66 94 44 80 Z" fill="${C.scarf}"/>
      <path d="M50 76 Q66 86 84 76" fill="none" stroke="${C.rustDark}" stroke-width="2"/>
      <ellipse cx="86" cy="82" rx="13" ry="10" fill="${C.steel200}"/>
      <path d="M80 88 C84 96 88 98 94 98" fill="none" stroke-width="4"/>
      <circle cx="56" cy="96" r="3" fill="${C.rust}" stroke="none" opacity=".7"/>
      <circle cx="80" cy="100" r="2.4" fill="${C.rust}" stroke="none" opacity=".7"/>
      <circle cx="50" cy="38" r="3" fill="${C.rust}" stroke="none" opacity=".6"/>
    </g>`,
    lin('armor', [[0, C.steel100], [1, C.steel300]]) + rad('helm', [[0, '#ffffff'], [0.7, C.steel100], [1, C.steel300]]),
  );
}

/** Hand-sized fist overlay so weapons look held. */
const heroHand = sv(26, 26, `<circle cx="13" cy="13" r="9" fill="${C.steel400}" stroke="${K}" stroke-width="4"/>`);

const heroPortrait = sv(
  120,
  120,
  `<g stroke="${K}" stroke-width="4" stroke-linejoin="round">
    <rect x="3" y="3" width="114" height="114" rx="14" fill="${C.steel700}"/>
    <path d="M20 118 Q20 92 60 90 Q100 92 100 118 Z" fill="${C.steel200}"/>
    <path d="M30 96 Q60 110 92 96 L92 106 Q60 120 30 106 Z" fill="${C.scarf}"/>
    <circle cx="60" cy="56" r="38" fill="url(#h)"/>
    <path d="M26 42 Q60 10 94 42" fill="none" stroke="${C.scarf}" stroke-width="7"/>
    <ellipse cx="60" cy="62" rx="24" ry="26" fill="${C.steel500}"/>
    <ellipse cx="60" cy="63" rx="19" ry="21" fill="${C.skin}" stroke-width="3"/>
    <path d="M46 54 L56 57 M64 57 L74 54" stroke-width="3"/>
    <ellipse cx="52" cy="62" rx="2.8" ry="3.6" fill="${K}" stroke="none"/>
    <ellipse cx="68" cy="62" rx="2.8" ry="3.6" fill="${K}" stroke="none"/>
    <path d="M54 75 L66 75" stroke-width="2.5"/>
  </g>`,
  rad('h', [[0, '#ffffff'], [0.7, C.steel100], [1, C.steel300]]),
);

// ---------------------------------------------------------------- weapons & items
// Inventory icons are drawn in their grid footprint aspect (100px per cell).

const plasmaSword = sv(
  100,
  300,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M50 14 L66 40 L62 196 L38 196 L34 40 Z" fill="url(#blade)" filter="url(#g)"/>
    <path d="M50 30 L54 190" stroke="#ffffff" stroke-width="4" opacity=".85"/>
    <path d="M20 196 L80 196 L76 212 L24 212 Z" fill="${C.steel300}"/>
    <rect x="42" y="212" width="16" height="56" rx="4" fill="${C.leather}"/>
    <path d="M42 226 L58 222 M42 240 L58 236 M42 254 L58 250" stroke-width="3"/>
    <circle cx="50" cy="276" r="10" fill="${C.steel400}"/>
    <circle cx="50" cy="276" r="4" fill="${C.cyan}" stroke="none"/>
  </g>`,
  lin('blade', [[0, '#e8fdff'], [0.5, C.cyan], [1, C.cyanDeep]], 1, 0) + glow('g', C.cyan, 5),
);

function axe(id: 'stun' | 'plasma'): SpriteDef {
  const edge = id === 'plasma' ? C.cyan : '#d6f6ff';
  const bolt =
    id === 'stun'
      ? `<path d="M128 70 L118 92 L132 92 L120 118" fill="none" stroke="${C.cyan}" stroke-width="4" filter="url(#g)"/>`
      : `<path d="M150 50 L140 78 L156 76 L142 110" fill="none" stroke="#ffffff" stroke-width="4" filter="url(#g)"/>`;
  return sv(
    200,
    200,
    `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M44 184 L118 52" stroke="${K}" stroke-width="20"/>
      <path d="M44 184 L118 52" stroke="${C.leather}" stroke-width="11"/>
      <path d="M52 168 L60 172 M66 144 L74 148 M80 120 L88 124" stroke-width="3"/>
      <path d="M104 46 Q150 6 188 40 Q170 86 182 132 Q142 118 112 96 Z" fill="url(#ax)" filter="url(#g)"/>
      <path d="M118 54 Q150 30 176 46 Q166 82 170 116" fill="none" stroke="${edge}" stroke-width="5" filter="url(#g)"/>
      <rect x="96" y="40" width="34" height="46" rx="6" fill="${C.steel400}" transform="rotate(30 113 63)"/>
      <rect x="103" y="54" width="14" height="10" rx="2" fill="${id === 'stun' ? C.gold : C.cyan}" stroke-width="3" transform="rotate(30 110 59)"/>
      ${bolt}
      <circle cx="44" cy="186" r="9" fill="${C.steel400}"/>
    </g>`,
    lin('ax', [[0, '#f2f6f8'], [1, id === 'plasma' ? '#7fd8ef' : C.steel300]], 1, 1) + glow('g', C.cyan, 4),
  );
}

function gun(kind: 'pistol' | 'rifle'): SpriteDef {
  const long = kind === 'rifle';
  return sv(
    200,
    100,
    `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M${long ? 40 : 60} 58 L${long ? 30 : 46} 92 L${long ? 56 : 72} 94 L${long ? 66 : 84} 60 Z" fill="${C.leather}"/>
      ${long ? `<path d="M10 40 L40 36 L44 62 L14 66 Z" fill="${C.leatherDark}"/>` : ''}
      <path d="M${long ? 34 : 44} 30 L${long ? 168 : 150} 28 Q${long ? 178 : 162} 32 ${long ? 176 : 158} 44 L${long ? 172 : 152} 60 L${long ? 36 : 46} 64 Z" fill="url(#gun)"/>
      <rect x="${long ? 150 : 140}" y="36" width="${long ? 44 : 34}" height="14" rx="4" fill="${C.steel500}"/>
      <rect x="${long ? 188 : 170}" y="38" width="8" height="10" rx="2" fill="${long ? C.cyan : C.scarf}" filter="url(#g)"/>
      <rect x="${long ? 70 : 74}" y="38" width="${long ? 70 : 50}" height="10" rx="3" fill="${C.cyan}" stroke-width="3" filter="url(#g)"/>
      <path d="M${long ? 90 : 96} 64 Q${long ? 98 : 102} 80 ${long ? 112 : 112} 66" fill="none" stroke-width="4"/>
      <circle cx="${long ? 56 : 60}" cy="44" r="4" fill="${C.steel300}" stroke-width="2"/>
    </g>`,
    lin('gun', [[0, C.steel200], [1, C.steel500]]) + glow('g', C.cyan, 3),
  );
}

const energyShield = sv(
  200,
  200,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <circle cx="100" cy="100" r="88" fill="url(#sh)" filter="url(#g)"/>
    <circle cx="100" cy="100" r="88" fill="none" stroke="${C.steel300}" stroke-width="9"/>
    <circle cx="100" cy="100" r="88" fill="none"/>
    <circle cx="100" cy="100" r="60" fill="none" stroke="${C.cyan}" stroke-width="3" opacity=".9"/>
    <path d="M100 18 L100 182 M18 100 L182 100 M42 42 L158 158 M158 42 L42 158" stroke="${C.cyan}" stroke-width="3" opacity=".7"/>
    <circle cx="100" cy="100" r="22" fill="${C.steel400}"/>
    <circle cx="100" cy="100" r="12" fill="#e8fdff" stroke="${C.cyan}" stroke-width="4" filter="url(#g)"/>
    ${rivet(100, 18, 4)}${rivet(100, 182, 4)}${rivet(18, 100, 4)}${rivet(182, 100, 4)}
  </g>`,
  rad('sh', [[0, '#bff6ff'], [0.55, '#2f9fc7'], [1, '#164b66']]) + glow('g', C.cyan, 5),
);

const alloyPlate = sv(
  100,
  100,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round">
    <path d="M18 30 L74 16 L86 66 L30 84 Z" fill="url(#p)"/>
    <path d="M26 34 L72 23" stroke="#ffffff" stroke-width="3" opacity=".7"/>
    ${rivet(26, 36)}${rivet(72, 24)}${rivet(78, 64)}${rivet(34, 76)}
  </g>`,
  lin('p', [[0, C.steel100], [1, C.steel400]], 1, 1),
);

const laserCoil = sv(
  100,
  100,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round">
    <rect x="10" y="38" width="18" height="26" rx="4" fill="${C.steel300}"/>
    <rect x="72" y="38" width="18" height="26" rx="4" fill="${C.steel300}"/>
    <rect x="26" y="40" width="48" height="22" rx="6" fill="${C.steel500}"/>
    ${[32, 42, 52, 62].map((x) => `<rect x="${x}" y="34" width="7" height="34" rx="3" fill="${C.rust}" stroke-width="3"/>`).join('')}
    <rect x="4" y="46" width="8" height="10" rx="2" fill="${C.steel200}" stroke-width="3"/>
  </g>`,
);

const energyCore = sv(
  100,
  100,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round">
    <rect x="28" y="12" width="44" height="12" rx="3" fill="${C.steel300}"/>
    <rect x="28" y="76" width="44" height="12" rx="3" fill="${C.steel300}"/>
    <rect x="30" y="22" width="40" height="56" rx="8" fill="url(#c)" filter="url(#g)"/>
    <path d="M52 30 L44 50 L56 50 L48 70" fill="none" stroke="#ffffff" stroke-width="4"/>
  </g>`,
  lin('c', [[0, '#c9fbff'], [1, C.cyanDeep]], 1, 0) + glow('g', C.cyan, 4),
);

const wildcard = sv(
  100,
  100,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round">
    <rect x="12" y="8" width="76" height="84" rx="10" fill="url(#w)" filter="url(#g)"/>
    <rect x="20" y="16" width="60" height="68" rx="7" fill="none" stroke="#e3c2ff" stroke-width="2.5"/>
    <text x="50" y="72" font-family="Arial Black, Arial" font-weight="900" font-size="58" text-anchor="middle" fill="#ffffff" stroke="${K}" stroke-width="3">?</text>
  </g>`,
  lin('w', [[0, '#d08cff'], [1, C.purpleDeep]]) + glow('g', C.purple, 5),
);

const mysteryCube = sv(
  100,
  100,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round">
    <path d="M50 10 L88 28 L88 72 L50 92 L12 72 L12 28 Z" fill="${C.purpleDeep}"/>
    <path d="M50 10 L88 28 L50 46 L12 28 Z" fill="#c487ff"/>
    <path d="M50 46 L88 28 L88 72 L50 92 Z" fill="#7d3bd0"/>
    <path d="M12 28 L22 24 M88 28 L78 24 M50 92 L50 82" stroke="${C.gold}" stroke-width="6"/>
    <text x="32" y="76" font-family="Arial Black" font-size="26" fill="#fff" stroke="${K}" stroke-width="2" text-anchor="middle">?</text>
    <text x="70" y="76" font-family="Arial Black" font-size="26" fill="#fff" stroke="${K}" stroke-width="2" text-anchor="middle">?</text>
  </g>`,
);

// ---------------------------------------------------------------- enemies

function pirate(kind: 'pirate' | 'gunner' | 'bomber', frame: 0 | 1): SpriteDef {
  const skin = kind === 'pirate' ? C.alienGreen : kind === 'bomber' ? '#8fc6e8' : C.alienPurple;
  const skinD = kind === 'pirate' ? C.alienGreenDark : kind === 'bomber' ? '#4f86ab' : C.alienPurpleDark;
  const coat = kind === 'bomber' ? '#e9f1f7' : C.steel500;
  const vest = kind === 'bomber' ? '#3f6f99' : C.alienTan;
  const legA = frame === 0 ? 'M46 116 L40 150 L54 152 L60 118 Z' : 'M50 116 L50 150 L64 150 L64 118 Z';
  const legB = frame === 0 ? 'M66 116 L76 148 L88 144 L78 114 Z' : 'M62 116 L64 150 L78 150 L76 116 Z';
  const weapon =
    kind === 'bomber'
      ? `<path d="M80 96 L98 70" stroke="${K}" stroke-width="13"/><path d="M80 96 L98 70" stroke="${coat}" stroke-width="7"/>
         <circle cx="104" cy="60" r="15" fill="${C.steel700}"/><path d="M90 60 L118 60" stroke="${C.cyan}" stroke-width="5" filter="url(#g)"/>
         <path d="M104 45 L110 34" stroke-width="3"/><circle cx="111" cy="31" r="5" fill="${C.gold}" filter="url(#g)"/>`
      : kind === 'pirate'
      ? `<path d="M92 98 L108 34" stroke="${K}" stroke-width="14"/><path d="M92 98 L108 34" stroke="${C.steel400}" stroke-width="7"/>
         <path d="M104 50 L112 20" stroke="${C.cyan}" stroke-width="9" filter="url(#g)"/>
         <circle cx="92" cy="98" r="8" fill="${skin}"/>`
      : `<path d="M74 90 L122 82 L124 96 L78 104 Z" fill="${C.steel400}"/>
         <rect x="118" y="82" width="12" height="10" rx="2" fill="${C.red}" filter="url(#g)"/>
         <path d="M84 102 L80 116 L92 116 L94 102" fill="${C.leather}"/>
         <circle cx="78" cy="98" r="8" fill="${skin}"/>`;
  return sv(
    140,
    164,
    `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="${legA}" fill="${C.leatherDark}"/><path d="M36 148 L58 148 L58 160 L34 160 Z" fill="${C.leatherDark}"/>
      <path d="${legB}" fill="${C.leather}"/><path d="M72 144 L94 140 L96 154 L74 158 Z" fill="${C.leatherDark}"/>
      <path d="M40 70 Q34 100 44 120 L82 120 Q90 100 84 70 Q62 60 40 70 Z" fill="${coat}"/>
      <path d="M46 76 L78 76 L76 108 L48 108 Z" fill="${vest}"/>
      ${kind === 'bomber' ? `<path d="M34 72 Q62 56 90 72 L86 82 Q62 70 38 82 Z" fill="#ffffff"/>${[52, 64, 76].map((x) => `<circle cx="${x}" cy="98" r="5" fill="${C.steel700}" stroke-width="2.5"/>`).join('')}` : ''}
      <path d="M46 92 L78 92" stroke-width="3"/>
      <rect x="42" y="108" width="42" height="9" rx="2" fill="${C.leatherDark}"/>
      <ellipse cx="38" cy="78" rx="12" ry="10" fill="${C.steel400}"/>
      <path d="M30 70 L26 60 L36 66 Z" fill="${C.steel300}" stroke-width="3"/>
      <path d="M36 86 Q30 100 36 112" fill="none" stroke="${skinD}" stroke-width="12"/>
      <path d="M36 86 Q30 100 36 112" fill="none" stroke="${skin}" stroke-width="6"/>
      ${weapon}
      <path d="M36 44 Q34 14 62 12 Q92 14 90 44 Q92 66 64 70 Q36 68 36 44 Z" fill="${skin}"/>
      <path d="M40 22 L30 8 L48 16 M58 12 L60 -2 L70 12 M80 16 L94 6 L88 24" fill="${skin}"/>
      <path d="M52 32 L66 36 M74 36 L86 30" stroke-width="4"/>
      <ellipse cx="62" cy="42" rx="5" ry="4" fill="${C.gold}" stroke-width="2.5"/>
      <ellipse cx="80" cy="41" rx="5" ry="4" fill="${C.gold}" stroke-width="2.5"/>
      <circle cx="63" cy="42" r="1.8" fill="${K}" stroke="none"/><circle cx="81" cy="41" r="1.8" fill="${K}" stroke="none"/>
      <path d="M62 56 Q72 62 86 54" fill="none" stroke-width="3.5"/>
      <path d="M66 57 L68 62 M74 58 L75 63 M81 56 L82 61" stroke="#ffffff" stroke-width="2.5"/>
      <path d="M40 50 Q46 56 52 52" fill="none" stroke="${skinD}" stroke-width="3"/>
    </g>`,
    glow('g', kind === 'gunner' ? C.red : C.cyan, 3),
  );
}

const drone = sv(
  130,
  110,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M30 34 L10 22 M100 34 L120 22" stroke-width="5"/>
    <ellipse cx="10" cy="20" rx="12" ry="4" fill="${C.steel300}" stroke-width="3"/>
    <ellipse cx="120" cy="20" rx="12" ry="4" fill="${C.steel300}" stroke-width="3"/>
    <path d="M60 14 L56 2 M70 14 L76 4" stroke-width="3"/>
    <path d="M26 28 L104 28 Q112 30 110 42 L104 74 Q100 82 90 82 L40 82 Q30 82 26 74 L20 42 Q18 30 26 28 Z" fill="url(#d)"/>
    <rect x="44" y="40" width="42" height="28" rx="8" fill="${C.steel800}"/>
    <circle cx="65" cy="54" r="11" fill="${C.red}" filter="url(#g)"/>
    <circle cx="62" cy="51" r="3.5" fill="#ffd0d0" stroke="none"/>
    <path d="M40 82 L34 100 M90 82 L96 100 M65 82 L65 104" stroke-width="4"/>
    <path d="M28 70 L102 70" stroke="${C.rust}" stroke-width="3" opacity=".8"/>
    ${rivet(30, 36)}${rivet(100, 36)}
  </g>`,
  lin('d', [[0, C.steel200], [1, C.steel500]]) + glow('g', C.red, 4),
);

interface BrutePal {
  body: string;
  bodyD: string;
  eye: string;
  blade: string;
  extra?: string;
}

function bruteArt(p: BrutePal): SpriteDef {
  return sv(
  240,
  250,
  `<g stroke="${K}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M76 180 L66 236 L96 238 L104 186 Z" fill="${C.leatherDark}"/>
    <path d="M136 180 L150 236 L178 232 L162 178 Z" fill="${C.leather}"/>
    <path d="M58 230 L100 230 L100 248 L54 248 Z" fill="${C.leatherDark}"/>
    <path d="M146 228 L186 224 L188 244 L148 248 Z" fill="${C.leatherDark}"/>
    <path d="M44 92 Q30 150 66 192 L170 192 Q206 150 192 92 Q120 60 44 92 Z" fill="${p.body}"/>
    <path d="M62 110 L174 110 L168 168 L70 168 Z" fill="${C.steel500}"/>
    <path d="M70 118 L104 118 L102 160 L72 160 Z M132 118 L166 118 L162 160 L134 160 Z" fill="${C.steel400}" stroke-width="4"/>
    ${rivet(78, 124)}${rivet(96, 124)}${rivet(140, 124)}${rivet(158, 124)}
    <path d="M44 98 Q20 104 22 140 L44 142 Z" fill="${C.steel400}"/>
    <path d="M192 98 Q216 104 214 140 L192 142 Z" fill="${C.steel400}"/>
    <path d="M28 76 L20 54 L42 70 M206 76 L218 54 L196 70" fill="${C.steel300}"/>
    <path d="M212 140 L232 40" stroke="${K}" stroke-width="22"/>
    <path d="M212 140 L232 40" stroke="${C.steel400}" stroke-width="13"/>
    <path d="M214 76 L236 70 L240 96 L218 100 Z" fill="${p.blade}" stroke-width="4"/>
    <path d="M86 54 Q84 18 120 16 Q156 18 154 54 Q160 86 120 92 Q80 88 86 54 Z" fill="${p.body}"/>
    <path d="M90 66 Q120 104 150 66 L150 84 Q120 112 90 84 Z" fill="${C.steel300}"/>
    <path d="M98 78 L100 90 M110 82 L111 94 M122 83 L122 95 M134 82 L133 94 M144 78 L142 90" stroke-width="3"/>
    <path d="M96 44 L112 50 M128 50 L144 44" stroke-width="5"/>
    <circle cx="108" cy="56" r="6" fill="${p.eye}" stroke-width="3"/><circle cx="134" cy="56" r="6" fill="${p.eye}" stroke-width="3"/>
    <path d="M100 24 L92 6 L112 18 M140 18 L150 4 L148 26" fill="${p.bodyD}"/>
    ${p.extra ?? ''}
  </g>`,
  glow('g', p.eye, 4),
  );
}

const brute = bruteArt({ body: C.alienTan, bodyD: C.alienTanDark, eye: C.red, blade: C.rust });
const frostjaw = bruteArt({
  body: '#a9d4ea',
  bodyD: '#5d8fb0',
  eye: C.cyan,
  blade: '#d8f6ff',
  extra: `<path d="M44 92 L52 70 L60 90 L70 66 L78 88" fill="#e8fbff" stroke-width="4"/><path d="M160 88 L168 64 L176 86 L186 66 L192 92" fill="#e8fbff" stroke-width="4"/><path d="M228 44 L236 20 L240 46 Z" fill="#e8fbff" stroke-width="3"/>`,
});
const toxijaw = bruteArt({
  body: '#93c447',
  bodyD: '#4e7a22',
  eye: C.gold,
  blade: '#b45cff',
  extra: `<circle cx="84" cy="150" r="9" fill="#c6ff5a" filter="url(#g)" stroke-width="3"/><circle cx="150" cy="140" r="7" fill="#c6ff5a" filter="url(#g)" stroke-width="3"/><path d="M106 20 L112 2 L118 18 M124 18 L130 0 L134 20" fill="${C.purple}" stroke-width="4"/>`,
});

const malakor = sv(
  380,
  400,
  `<g stroke="${K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <path d="M120 300 L104 384 L156 388 L168 306 Z" fill="${C.steel700}"/>
    <path d="M222 300 L236 386 L286 380 L262 298 Z" fill="${C.steel700}"/>
    <path d="M90 376 L162 376 L164 398 L84 398 Z M226 376 L294 370 L298 394 L228 398 Z" fill="${C.steel800}"/>
    <path d="M150 304 L232 304 L226 360 L190 372 L156 360 Z" fill="#4a2a24"/>
    <path d="M80 140 Q56 240 116 310 L266 310 Q326 240 302 140 Q190 96 80 140 Z" fill="url(#mb)"/>
    <path d="M140 160 L244 160 L236 250 L192 270 L148 250 Z" fill="${C.steel600}"/>
    <path d="M192 176 L192 250 M160 196 L224 196" stroke="${C.red}" stroke-width="5" filter="url(#g)"/>
    <circle cx="192" cy="214" r="14" fill="${C.red}" filter="url(#g)"/>
    ${rivet(152, 170, 4)}${rivet(232, 170, 4)}${rivet(156, 240, 4)}${rivet(228, 240, 4)}
    <path d="M80 140 Q30 130 26 200 L84 214 Z" fill="${C.steel600}"/>
    <path d="M302 140 Q352 130 356 200 L298 214 Z" fill="${C.steel600}"/>
    <path d="M44 134 L36 104 L64 128 M84 120 L82 92 L104 116 M338 134 L348 104 L318 128 M298 120 L302 92 L278 116" fill="${C.steel300}" stroke-width="5"/>
    <path d="M40 210 L24 290" stroke="${K}" stroke-width="30"/>
    <path d="M40 210 L24 290" stroke="${C.steel500}" stroke-width="20"/>
    <path d="M6 296 L36 286 L60 120 L30 96 Q6 180 6 296 Z" fill="url(#cl)" filter="url(#g)"/>
    <path d="M30 112 L12 280" stroke="#ffd2d2" stroke-width="4" opacity=".8"/>
    <rect x="14" y="282" width="34" height="22" rx="5" fill="${C.steel600}"/>
    <path d="M330 206 L352 300" stroke="${K}" stroke-width="30"/>
    <path d="M330 206 L352 300" stroke="${C.steel500}" stroke-width="20"/>
    <rect x="322" y="282" width="56" height="92" rx="12" fill="${C.steel600}"/>
    <path d="M330 300 L370 300 M330 320 L370 320 M330 340 L370 340" stroke="${C.red}" stroke-width="5" filter="url(#g)"/>
    <ellipse cx="350" cy="372" rx="20" ry="8" fill="${C.red}" filter="url(#g)"/>
    <path d="M136 90 Q132 34 192 30 Q252 34 248 90 Q254 140 192 150 Q130 140 136 90 Z" fill="${C.steel500}"/>
    <path d="M146 58 Q110 40 104 6 Q130 18 150 40" fill="#c9b27a"/>
    <path d="M238 58 Q274 40 280 6 Q254 18 234 40" fill="#c9b27a"/>
    <path d="M156 92 Q192 72 228 92 L222 136 Q192 150 162 136 Z" fill="#d9d2bf"/>
    <path d="M160 96 L184 100 L180 112 L162 110 Z M224 96 L200 100 L204 112 L222 110 Z" fill="${C.red}" filter="url(#g)" stroke-width="4"/>
    <path d="M186 116 L192 126 L198 116" fill="none" stroke-width="4"/>
    <path d="M168 132 L216 132 M176 126 L176 140 M188 128 L188 142 M200 128 L200 142 M212 126 L212 140" stroke-width="3.5"/>
    <path d="M150 64 L234 64" stroke="${C.steel300}" stroke-width="6"/>
  </g>`,
  lin('mb', [[0, C.steel500], [1, C.steel800]]) + lin('cl', [[0, '#ffe2e2'], [1, '#c43a3a']], 1, 0) + glow('g', C.red, 6),
);

// ---------------------------------------------------------------- props & fx

const crate = sv(
  110,
  96,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M8 30 L102 30 L102 88 L8 88 Z" fill="url(#cr)"/>
    <path d="M4 18 L106 18 L102 36 L8 36 Z" fill="${C.steel300}"/>
    <path d="M8 56 L102 56" stroke-width="3"/>
    <rect x="44" y="40" width="22" height="20" rx="3" fill="${C.hazard}" stroke-width="3"/>
    <path d="M14 88 L24 30 M96 88 L86 30" stroke="${C.steel600}" stroke-width="4"/>
    ${rivet(16, 46)}${rivet(94, 46)}${rivet(16, 78)}${rivet(94, 78)}
  </g>`,
  lin('cr', [[0, C.steel300], [1, C.steel600]]),
);

const coin = sv(
  40,
  40,
  `<g stroke="${K}" stroke-width="3.5"><circle cx="20" cy="20" r="16" fill="url(#co)"/><circle cx="20" cy="20" r="10" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/><path d="M15 14 L22 13" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></g>`,
  rad('co', [[0, '#fff3b0'], [0.6, C.gold], [1, C.goldDeep]]),
);

const crystal = sv(
  44,
  48,
  `<g stroke="${K}" stroke-width="3.5" stroke-linejoin="round"><path d="M22 2 L38 16 L30 44 L14 44 L6 16 Z" fill="url(#cy)"/><path d="M22 2 L22 44 M6 16 L38 16" stroke="#e6c8ff" stroke-width="2"/></g>`,
  lin('cy', [[0, '#e2b8ff'], [1, C.purpleDeep]], 1, 1),
);

function heart(full: boolean): SpriteDef {
  return sv(
    48,
    44,
    `<path d="M24 40 C8 28 2 20 4 12 C6 4 16 0 24 10 C32 0 42 4 44 12 C46 20 40 28 24 40 Z" fill="${full ? C.red : C.steel700}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>${
      full ? '<path d="M12 12 Q14 8 18 9" stroke="#ffb0b0" stroke-width="3" fill="none" stroke-linecap="round"/>' : ''
    }`,
  );
}

function cell(big: boolean): SpriteDef {
  const c = big ? C.cyan : C.gold;
  return sv(
    56,
    76,
    `<g stroke="${K}" stroke-width="4" stroke-linejoin="round">
      <rect x="18" y="4" width="20" height="10" rx="3" fill="${C.steel300}"/>
      <rect x="8" y="12" width="40" height="60" rx="9" fill="url(#bc)" filter="url(#g)"/>
      <path d="M16 24 L16 60" stroke="#ffffff" stroke-width="4" opacity=".8" stroke-linecap="round"/>
      <rect x="8" y="${big ? 26 : 40}" width="40" height="8" fill="${C.steel600}" stroke-width="3"/>
    </g>`,
    lin('bc', [[0, '#ffffff'], [0.5, c], [1, big ? C.cyanDeep : C.goldDeep]], 1, 0) + glow('g', c, 5),
  );
}

const boltPlayer = sv(
  56,
  20,
  `<rect x="4" y="4" width="48" height="12" rx="6" fill="#e8fdff" stroke="${C.cyan}" stroke-width="4" filter="url(#g)"/>`,
  glow('g', C.cyan, 3),
);
const boltEnemy = sv(
  40,
  40,
  `<circle cx="20" cy="20" r="11" fill="#ffd0d0" stroke="${C.red}" stroke-width="5" filter="url(#g)"/>`,
  glow('g', C.red, 4),
);
const spark = sv(
  64,
  64,
  `<path d="M32 2 L38 24 L62 18 L42 34 L58 56 L34 42 L26 62 L24 40 L2 44 L20 28 L8 8 L28 22 Z" fill="${C.gold}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M32 16 L35 28 L46 26 L37 33 L44 44 L33 37 L28 48 L27 36 L16 38 L25 30 L20 20 L30 26 Z" fill="#ffffff"/>`,
);
const slashArc = sv(
  200,
  200,
  `<path d="M30 160 Q20 60 110 24 Q170 6 190 40 Q140 30 100 60 Q50 100 52 168 Z" fill="url(#sl)" opacity=".95"/>`,
  lin('sl', [[0, 'rgba(255,255,255,0)'], [0.5, '#bff6ff'], [1, '#ffffff']], 1, 0),
);
const ring = sv(
  200,
  200,
  `<circle cx="100" cy="100" r="92" fill="${C.red}" fill-opacity=".18" stroke="${C.red}" stroke-width="6"/><circle cx="100" cy="100" r="66" fill="none" stroke="${C.red}" stroke-width="3" stroke-dasharray="14 10"/>`,
);
const shadow = sv(100, 40, `<ellipse cx="50" cy="20" rx="46" ry="16" fill="#000000" opacity=".35"/>`);
const softGlow = sv(
  128,
  128,
  `<circle cx="64" cy="64" r="60" fill="url(#sg)"/>`,
  rad('sg', [[0, 'rgba(255,255,255,0.9)'], [0.4, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]),
);

// ---------------------------------------------------------------- environment

const floorTile = (() => {
  const plates = [0, 180]
    .flatMap((y) => [0, 180].map((x) => ({ x, y })))
    .map(
      ({ x, y }) =>
        `<rect x="${x + 3}" y="${y + 3}" width="174" height="174" rx="6" fill="url(#fl)" stroke="${C.steel800}" stroke-width="4"/>` +
        rivet(x + 14, y + 14, 3) + rivet(x + 166, y + 14, 3) + rivet(x + 14, y + 166, 3) + rivet(x + 166, y + 166, 3),
    )
    .join('');
  const grate = (y: number) =>
    `<rect x="0" y="${y}" width="360" height="34" fill="${C.steel900}" stroke="${K}" stroke-width="3"/>` +
    Array.from({ length: 24 }, (_, i) => `<rect x="${i * 15 + 3}" y="${y + 5}" width="8" height="24" rx="2" fill="${C.steel700}"/>`).join('');
  return sv(
    360,
    360,
    `<rect width="360" height="360" fill="${C.steel700}"/>${plates}${grate(163)}
     <path d="M0 40 L360 40" stroke="${C.hazard}" stroke-width="6" stroke-dasharray="40 30" opacity=".75"/>
     <path d="M90 250 q30 10 50 -6 q14 18 40 8" fill="none" stroke="#11161c" stroke-width="2" opacity=".6"/>
     <ellipse cx="270" cy="90" rx="34" ry="14" fill="${C.rust}" opacity=".28"/>
     <ellipse cx="60" cy="300" rx="22" ry="9" fill="${C.rust}" opacity=".25"/>`,
    lin('fl', [[0, C.steel500], [1, C.steel600]]),
  );
})();

function wall(side: 'l' | 'r'): SpriteDef {
  const flip = side === 'r' ? 'transform="translate(110 0) scale(-1 1)"' : '';
  return sv(
    110,
    360,
    `<g ${flip}>
      <rect width="110" height="360" fill="${C.steel800}"/>
      <rect x="0" y="0" width="86" height="360" fill="url(#wl)" stroke="${K}" stroke-width="4"/>
      <rect x="10" y="20" width="60" height="150" rx="6" fill="${C.steel700}" stroke="${K}" stroke-width="4"/>
      <rect x="10" y="190" width="60" height="150" rx="6" fill="${C.steel700}" stroke="${K}" stroke-width="4"/>
      <rect x="30" y="40" width="20" height="110" rx="4" fill="${C.cyan}" opacity=".85" stroke="${K}" stroke-width="3"/>
      <rect x="22" y="230" width="36" height="16" rx="3" fill="${C.steel900}" stroke="${K}" stroke-width="3"/>
      <circle cx="40" cy="300" r="10" fill="${C.green}" opacity=".8" stroke="${K}" stroke-width="3"/>
      <rect x="84" y="0" width="26" height="360" fill="${C.steel600}" stroke="${K}" stroke-width="4"/>
      <path d="M97 0 L97 360" stroke="${C.steel400}" stroke-width="10"/>
      <path d="M97 0 L97 360" stroke="${K}" stroke-width="2" stroke-dasharray="2 58"/>
      <path d="M86 0 L110 0 L110 6 L86 6 Z M86 354 L110 354 L110 360 L86 360 Z" fill="${C.hazard}"/>
      ${rivet(76, 12)}${rivet(76, 180)}${rivet(76, 348)}
    </g>`,
    lin('wl', [[0, C.steel600], [1, C.steel700]], 1, 0),
  );
}

const arenaFloor = (() => {
  return sv(
    360,
    360,
    `<rect width="360" height="360" fill="#3a2c2c"/>
     <rect x="4" y="4" width="352" height="352" rx="8" fill="url(#af)" stroke="#1d1212" stroke-width="5"/>
     <path d="M40 60 L120 90 L110 160 M250 40 L230 120 L300 170 M60 260 L150 230 L200 300" fill="none" stroke="#1d1212" stroke-width="4"/>
     <path d="M40 60 L120 90 L110 160 M250 40 L230 120 L300 170 M60 260 L150 230 L200 300" fill="none" stroke="#ff4b2b" stroke-width="1.5" opacity=".5"/>
     ${rivet(20, 20, 4)}${rivet(340, 20, 4)}${rivet(20, 340, 4)}${rivet(340, 340, 4)}`,
    lin('af', [[0, '#5a4a48'], [1, '#463634']]),
  );
})();

// ---------------------------------------------------------------- UI icons

function icon(body: string, defs = ''): SpriteDef {
  return sv(96, 96, `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${body}</g>`, defs);
}

const icSword = icon(
  `<path d="M70 14 L82 14 L82 26 L40 68 L28 56 Z" fill="#e8fdff"/><path d="M24 50 L46 72" stroke-width="7"/><path d="M30 64 L16 78" stroke="${C.leather}" stroke-width="9"/><path d="M30 64 L16 78" stroke-width="2" fill="none"/>`,
);
const icShield = icon(
  `<path d="M48 10 L80 22 Q80 64 48 86 Q16 64 16 22 Z" fill="#ffffff"/><path d="M48 22 L68 30 Q68 58 48 72 Q28 58 28 30 Z" fill="${C.cyan}" stroke-width="3"/>`,
);
const icDash = icon(
  `<circle cx="58" cy="18" r="8" fill="#ffffff"/><path d="M50 30 L36 52 L52 58 L46 82 M50 30 L66 46 L80 42 M36 52 L22 46 M52 58 L68 70" fill="none" stroke="#ffffff" stroke-width="9"/><path d="M8 34 L24 34 M4 50 L18 50 M10 66 L26 66" stroke="#ffffff" stroke-width="5"/>`,
);
const icBlaster = icon(
  `<path d="M16 38 L72 36 L76 52 L36 56 L30 76 L16 76 Z" fill="#ffffff"/><rect x="72" y="40" width="14" height="10" rx="2" fill="${C.cyan}"/><path d="M84 30 L92 22 M88 46 L94 46" stroke="${C.cyan}" stroke-width="4"/>`,
);
const icBackpack = icon(
  `<rect x="20" y="24" width="56" height="62" rx="12" fill="${C.steel400}"/><path d="M34 24 Q34 10 48 10 Q62 10 62 24" fill="none"/><rect x="30" y="50" width="36" height="22" rx="5" fill="${C.steel300}"/><path d="M40 50 L40 58 M56 50 L56 58" stroke-width="3"/>`,
);
const icTools = icon(
  `<path d="M24 80 L60 44" stroke="${C.leather}" stroke-width="12"/><path d="M24 80 L60 44" stroke-width="3"/><path d="M50 22 L74 46 L82 38 L58 14 Z" fill="${C.steel300}"/><path d="M72 80 L40 48" stroke="${C.steel300}" stroke-width="11"/><path d="M72 80 L40 48" stroke-width="3"/><path d="M30 34 Q26 18 38 12 L40 24 L48 26 L52 18 Q62 30 48 40 Z" fill="${C.steel300}"/>`,
);
const icLock = icon(
  `<path d="M32 44 L32 30 Q32 14 48 14 Q64 14 64 30 L64 44" fill="none" stroke="${C.steel300}" stroke-width="12"/><path d="M32 44 L32 30 Q32 14 48 14 Q64 14 64 30 L64 44" fill="none" stroke-width="3"/><rect x="22" y="42" width="52" height="40" rx="7" fill="${C.steel400}"/><circle cx="48" cy="58" r="6" fill="${K}"/><path d="M48 60 L48 72" stroke-width="5"/>`,
);
const icCheck = icon(`<path d="M18 50 L40 72 L80 26" fill="none" stroke="#ffffff" stroke-width="12"/><path d="M18 50 L40 72 L80 26" fill="none" stroke-width="3"/>`);
const icSkull = icon(
  `<path d="M20 26 L10 4 L32 16 M76 26 L86 4 L64 16" fill="#e6d6b8"/><path d="M48 12 Q82 12 82 46 Q82 62 70 66 L68 82 L28 82 L26 66 Q14 62 14 46 Q14 12 48 12 Z" fill="#ffd6d0"/><path d="M28 40 L42 46 L40 56 L28 54 Z M68 40 L54 46 L56 56 L68 54 Z" fill="${C.red}" stroke-width="3"/><path d="M44 62 L48 68 L52 62" fill="none" stroke-width="3"/><path d="M36 72 L36 82 M48 72 L48 82 M60 72 L60 82" stroke-width="3"/>`,
);
const icStar = icon(
  `<path d="M48 8 L58 36 L88 36 L64 54 L72 84 L48 66 L24 84 L32 54 L8 36 L38 36 Z" fill="${C.gold}"/>`,
);
const icSell = icon(
  `<circle cx="48" cy="48" r="34" fill="${C.gold}"/><text x="48" y="62" font-family="Arial Black" font-size="40" text-anchor="middle" fill="${C.goldDeep}" stroke="${K}" stroke-width="2">$</text>`,
);

// ---------------------------------------------------------------- map art

function citadelArt(top: string, bottom: string, glowC: string, extra = ''): SpriteDef {
  return sv(
  360,
  280,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M20 270 L40 150 L80 150 L80 90 L120 90 L130 40 L150 90 L210 90 L230 40 L240 90 L280 90 L280 150 L320 150 L340 270 Z" fill="url(#ct)"/>
    <path d="M60 170 L60 250 M300 170 L300 250 M110 110 L110 250 M250 110 L250 250" stroke="${C.steel900}" stroke-width="6"/>
    ${[70, 120, 240, 290].map((x) => `<rect x="${x - 8}" y="180" width="16" height="30" rx="3" fill="${glowC}" opacity=".85" stroke-width="3"/>`).join('')}
    <path d="M140 270 L140 190 Q180 150 220 190 L220 270 Z" fill="#2a1414"/>
    <path d="M150 270 L150 196 Q180 166 210 196 L210 270" fill="none" stroke="#ff6a3a" stroke-width="4" opacity=".9"/>
    <path d="M150 110 Q180 60 210 110 Q214 140 180 146 Q146 140 150 110 Z" fill="${C.steel500}"/>
    <path d="M156 92 Q130 78 128 52 Q146 64 160 80 M204 92 Q230 78 232 52 Q214 64 200 80" fill="#c9b27a"/>
    ${extra}
    <path d="M160 112 L174 116 L172 124 L160 122 Z M200 112 L186 116 L188 124 L200 122 Z" fill="${glowC}" stroke-width="3"/>
  </g>`,
  lin('ct', [[0, top], [1, bottom]]),
  );
}

const citadel = citadelArt(C.steel500, C.steel800, C.red);
const fortress = citadelArt('#e8f6ff', '#5a86a8', C.cyan, `<path d="M40 150 L50 120 L60 150 M300 150 L310 116 L320 150 M80 90 L92 60 L104 90 M256 90 L268 56 L280 90" fill="#ffffff" stroke-width="4"/>`);


const wreck = sv(
  220,
  120,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M10 80 L120 40 L200 52 L214 70 L180 96 L40 104 Z" fill="${C.steel400}"/>
    <path d="M90 50 L130 4 L150 10 L130 54 Z" fill="${C.steel300}"/>
    <path d="M60 70 L150 60" stroke="${C.rust}" stroke-width="8" opacity=".8"/>
    <rect x="150" y="56" width="40" height="20" rx="6" fill="${C.steel700}"/>
    <path d="M20 96 L12 112 M70 104 L66 118" stroke-width="4"/>
  </g>`,
);

const building = sv(
  160,
  130,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M10 120 L10 50 L60 30 L150 40 L150 120 Z" fill="${C.steel500}"/>
    <path d="M10 50 L60 30 L150 40 L100 60 Z" fill="${C.steel300}"/>
    <rect x="30" y="76" width="30" height="44" fill="${C.steel800}"/>
    <rect x="80" y="70" width="50" height="16" fill="${C.cyan}" opacity=".7"/>
    <path d="M120 36 L124 6 M118 6 L130 6" stroke-width="4"/>
  </g>`,
);

// ---------------------------------------------------------------- registry

export const SPRITES: Record<string, SpriteDef> = {
  hero_0: hero(0),
  hero_1: hero(1),
  hero_hand: heroHand,
  hero_portrait: heroPortrait,
  item_plasma_sword: plasmaSword,
  item_stun_axe: axe('stun'),
  item_plasma_axe: axe('plasma'),
  item_laser_pistol: gun('pistol'),
  item_laser_rifle: gun('rifle'),
  item_energy_shield: energyShield,
  item_alloy_plate: alloyPlate,
  item_laser_coil: laserCoil,
  item_energy_core: energyCore,
  item_mystery_wildcard: wildcard,
  item_mystery_part: mysteryCube,
  enemy_pirate_0: pirate('pirate', 0),
  enemy_pirate_1: pirate('pirate', 1),
  enemy_gunner_0: pirate('gunner', 0),
  enemy_gunner_1: pirate('gunner', 1),
  enemy_drone: drone,
  enemy_brute: brute,
  enemy_frostjaw: frostjaw,
  enemy_toxijaw: toxijaw,
  enemy_bomber_0: pirate('bomber', 0),
  enemy_bomber_1: pirate('bomber', 1),
  enemy_malakor: malakor,
  crate,
  coin,
  crystal,
  heart: heart(true),
  heart_empty: heart(false),
  cell_1: cell(false),
  cell_5: cell(true),
  bolt_player: boltPlayer,
  bolt_enemy: boltEnemy,
  spark,
  slash: slashArc,
  ring,
  shadow,
  glow: softGlow,
  floor: floorTile,
  arena_floor: arenaFloor,
  wall_l: wall('l'),
  wall_r: wall('r'),
  ic_sword: icSword,
  ic_shield: icShield,
  ic_dash: icDash,
  ic_blaster: icBlaster,
  ic_backpack: icBackpack,
  ic_tools: icTools,
  ic_lock: icLock,
  ic_check: icCheck,
  ic_skull: icSkull,
  ic_star: icStar,
  ic_sell: icSell,
  map_citadel: citadel,
  map_fortress: fortress,
  map_wreck: wreck,
  map_building: building,
  ...SPRITES_WORLDS,
};
