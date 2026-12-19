// Art for the Frost Moon and Xeno Hive sectors, plus the ammo pack.
// Same style as sprites.ts: thick ink outlines, chunky shapes, glowing energy.
// Characters face right with their feet at the bottom centre.
import { C } from './palette.ts';
import { K, glow, lin, rad, rivet, sv, type SpriteDef } from './svg.ts';

const ICE = '#d8f4ff';
const ICE_MID = '#8fc6e8';
const ICE_DEEP = '#3f6f99';
const ACID = '#b8ff4a';
const ACID_DEEP = '#4e8a1e';
const HIVE = '#7b3fa8';
const HIVE_DEEP = '#43215e';

// ---------------------------------------------------------------- items

const ammoPack = sv(
  100,
  100,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round">
    <path d="M14 34 L86 34 L86 88 L14 88 Z" fill="url(#am)"/>
    <path d="M10 24 L90 24 L86 38 L14 38 Z" fill="${C.steel300}"/>
    ${[26, 44, 62].map((x) => `<rect x="${x}" y="8" width="12" height="24" rx="5" fill="url(#sh)" filter="url(#g)" stroke-width="3"/>`).join('')}
    <rect x="22" y="50" width="56" height="24" rx="4" fill="${C.hazard}" stroke-width="3"/>
    <path d="M36 54 L30 70 M48 54 L42 70 M60 54 L54 70 M72 54 L66 70" stroke-width="4"/>
    ${rivet(20, 82)}${rivet(80, 82)}
  </g>`,
  lin('am', [[0, '#6b7d5a'], [1, '#3b4a30']]) + lin('sh', [[0, '#ffffff'], [1, C.cyan]], 1, 0) + glow('g', C.cyan, 3),
);

// ---------------------------------------------------------------- projectiles

const grenade = sv(
  44,
  44,
  `<g stroke="${K}" stroke-width="3.5"><circle cx="22" cy="24" r="14" fill="${C.steel700}"/><path d="M8 24 L36 24" stroke="${C.cyan}" stroke-width="4" filter="url(#g)"/><path d="M22 10 L26 4" stroke-width="3"/><circle cx="27" cy="4" r="3.5" fill="${C.gold}" filter="url(#g)"/></g>`,
  glow('g', C.cyan, 2),
);

const boltIce = sv(
  52,
  28,
  `<path d="M2 14 L16 4 L50 14 L16 24 Z" fill="${ICE}" stroke="${ICE_DEEP}" stroke-width="3.5" stroke-linejoin="round" filter="url(#g)"/><path d="M16 9 L40 14" stroke="#ffffff" stroke-width="2.5"/>`,
  glow('g', C.cyan, 3),
);

const boltAcid = sv(
  44,
  44,
  `<path d="M22 4 Q36 18 34 28 Q32 40 22 40 Q12 40 10 28 Q8 18 22 4 Z" fill="${ACID}" stroke="${ACID_DEEP}" stroke-width="4" filter="url(#g)"/><circle cx="18" cy="26" r="4" fill="#ffffff" opacity=".8"/>`,
  glow('g', ACID, 4),
);

// ---------------------------------------------------------------- frost moon enemies

const iceBot = sv(
  140,
  160,
  `<g stroke="${K}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
    <rect x="30" y="126" width="80" height="28" rx="14" fill="${C.steel700}"/>
    ${[46, 70, 94].map((x) => `<circle cx="${x}" cy="140" r="8" fill="${C.steel400}" stroke-width="3"/>`).join('')}
    <rect x="58" y="110" width="24" height="20" fill="${C.steel500}"/>
    <path d="M28 60 L112 60 L106 118 L34 118 Z" fill="url(#ib)"/>
    <path d="M44 74 L60 86 L52 100 M96 72 L86 90" fill="none" stroke="#ffffff" stroke-width="3"/>
    <rect x="58" y="78" width="24" height="24" rx="5" fill="${C.steel700}"/>
    <circle cx="70" cy="90" r="7" fill="${C.cyan}" filter="url(#g)"/>
    <rect x="4" y="66" width="28" height="44" rx="9" fill="${C.steel500}"/>
    <rect x="108" y="66" width="28" height="44" rx="9" fill="${C.steel500}"/>
    <rect x="9" y="104" width="18" height="12" rx="3" fill="${C.cyan}" filter="url(#g)"/>
    <rect x="113" y="104" width="18" height="12" rx="3" fill="${C.cyan}" filter="url(#g)"/>
    <path d="M24 62 L30 44 L38 60 L44 48 L50 62" fill="${ICE}" stroke-width="3.5"/>
    <path d="M90 62 L96 46 L102 60 L110 42 L116 62" fill="${ICE}" stroke-width="3.5"/>
    <rect x="40" y="18" width="60" height="44" rx="12" fill="${C.steel300}"/>
    <rect x="50" y="30" width="46" height="16" rx="8" fill="${C.cyan}" filter="url(#g)"/>
    <path d="M58 34 L86 34" stroke="#ffffff" stroke-width="3"/>
    <path d="M70 18 L70 4" stroke-width="4"/><circle cx="70" cy="4" r="4" fill="${C.cyan}" stroke-width="2.5"/>
    ${rivet(46, 56)}${rivet(94, 56)}
  </g>`,
  lin('ib', [[0, '#eef9ff'], [1, '#6e9fc2']]) + glow('g', C.cyan, 4),
);

const warden = sv(
  380,
  400,
  `<g stroke="${K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <path d="M118 296 L100 384 L158 388 L170 302 Z" fill="${ICE_DEEP}"/>
    <path d="M220 302 L236 386 L290 380 L264 296 Z" fill="${ICE_DEEP}"/>
    <path d="M86 374 L164 374 L166 398 L80 398 Z M224 374 L298 368 L302 394 L226 398 Z" fill="${C.steel800}"/>
    <path d="M78 140 Q52 236 114 308 L268 308 Q330 236 304 140 Q190 96 78 140 Z" fill="url(#wb)"/>
    <path d="M150 170 L192 140 L234 170 L234 238 L192 272 L150 238 Z" fill="${C.steel600}"/>
    <path d="M192 168 L214 204 L192 240 L170 204 Z" fill="${C.cyan}" filter="url(#g)"/>
    <path d="M192 180 L202 204 L192 226" stroke="#ffffff" stroke-width="4" fill="none"/>
    <path d="M60 150 L40 92 L76 128 L84 70 L108 132 L124 96 L130 150 Z" fill="${ICE}" stroke-width="6"/>
    <path d="M322 150 L342 92 L306 128 L298 70 L274 132 L258 96 L252 150 Z" fill="${ICE}" stroke-width="6"/>
    <path d="M60 160 Q30 170 30 230 L80 236 Z" fill="${ICE_MID}"/>
    <path d="M322 160 Q352 170 352 230 L302 236 Z" fill="${ICE_MID}"/>
    <path d="M44 226 L30 300" stroke="${K}" stroke-width="30"/>
    <path d="M44 226 L30 300" stroke="${ICE_MID}" stroke-width="20"/>
    <path d="M30 300 L22 120" stroke="${K}" stroke-width="18"/>
    <path d="M30 300 L22 120" stroke="${C.steel400}" stroke-width="9"/>
    <path d="M4 120 L28 72 L60 118 L44 150 L12 150 Z" fill="url(#hm)" filter="url(#g)"/>
    <path d="M18 118 L28 90 L44 116" stroke="#ffffff" stroke-width="4" fill="none"/>
    <path d="M338 226 L352 300" stroke="${K}" stroke-width="30"/>
    <path d="M338 226 L352 300" stroke="${ICE_MID}" stroke-width="20"/>
    <path d="M330 290 L376 290 L372 340 L334 340 Z" fill="${C.steel600}"/>
    <path d="M336 340 L344 368 L352 340 L360 372 L368 340" fill="${ICE}" stroke-width="4"/>
    <path d="M134 92 Q130 36 192 30 Q254 36 250 92 Q256 140 192 150 Q128 140 134 92 Z" fill="${C.steel300}"/>
    <path d="M136 52 L144 8 L160 40 L176 0 L192 34 L208 0 L224 40 L240 8 L248 52 Z" fill="${ICE}" stroke-width="6"/>
    <path d="M152 84 Q192 66 232 84 L226 108 Q192 96 158 108 Z" fill="${ICE_DEEP}"/>
    <path d="M162 88 L184 92 L180 102 L164 100 Z M222 88 L200 92 L204 102 L220 100 Z" fill="${C.cyan}" filter="url(#g)" stroke-width="4"/>
    <path d="M160 118 L168 150 L176 122 L186 156 L196 122 L206 154 L214 120 L224 146 L230 116" fill="${ICE}" stroke-width="4"/>
  </g>`,
  lin('wb', [[0, '#d6f0ff'], [1, '#41698c']]) + lin('hm', [[0, '#ffffff'], [1, '#6ccdf0']], 1, 1) + glow('g', C.cyan, 6),
);

// ---------------------------------------------------------------- xeno hive enemies

function swarmerArt(frame: 0 | 1): SpriteDef {
  const wingA = frame === 0 ? -28 : -8;
  return sv(
    120,
    96,
    `<g stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cx="44" cy="28" rx="28" ry="11" transform="rotate(${wingA} 44 28)" fill="#d9ecff" opacity=".75"/>
      <ellipse cx="62" cy="26" rx="26" ry="10" transform="rotate(${wingA + 14} 62 26)" fill="#d9ecff" opacity=".75"/>
      <path d="M40 66 L28 90 M54 70 L50 92 M70 70 L76 92 M82 66 L96 88" stroke-width="5"/>
      <ellipse cx="50" cy="56" rx="36" ry="20" fill="url(#sw)"/>
      <path d="M30 44 Q34 56 30 70 M46 38 Q50 56 46 74" fill="none" stroke="${HIVE_DEEP}" stroke-width="4"/>
      <circle cx="90" cy="52" r="17" fill="${HIVE_DEEP}"/>
      <circle cx="94" cy="46" r="5.5" fill="${ACID}" filter="url(#g)" stroke-width="2.5"/>
      <circle cx="102" cy="54" r="4" fill="${ACID}" filter="url(#g)" stroke-width="2.5"/>
      <path d="M104 62 Q116 66 112 76 M98 66 Q104 76 96 82" fill="none" stroke-width="4"/>
      <path d="M84 36 L80 20 M92 36 L96 18" stroke-width="3"/>
    </g>`,
    lin('sw', [[0, '#b06ee0'], [1, HIVE]]) + glow('g', ACID, 3),
  );
}

const spitter = sv(
  150,
  160,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M20 152 Q10 138 34 132 L116 132 Q140 138 130 152 Z" fill="${ACID_DEEP}"/>
    <path d="M36 150 Q16 98 44 70 Q74 44 104 70 Q132 98 114 150 Z" fill="url(#sp)"/>
    <path d="M48 80 L40 64 L56 74 M70 66 L70 48 L82 64 M96 74 L108 60 L106 80" fill="${HIVE}" stroke-width="4"/>
    <circle cx="74" cy="44" r="28" fill="${ACID}" filter="url(#g)"/>
    <circle cx="64" cy="36" r="6" fill="#ffffff" opacity=".8" stroke="none"/>
    <circle cx="84" cy="50" r="4" fill="#e9ffc4" stroke-width="2"/>
    <path d="M96 92 Q122 84 130 98 Q122 112 98 108 Z" fill="${HIVE_DEEP}"/>
    <path d="M110 108 Q112 118 108 124" fill="none" stroke="${ACID}" stroke-width="5"/>
    <circle cx="80" cy="88" r="6" fill="${C.gold}" stroke-width="2.5"/>
    <circle cx="94" cy="80" r="5" fill="${C.gold}" stroke-width="2.5"/>
    <circle cx="66" cy="84" r="4" fill="${C.gold}" stroke-width="2.5"/>
    <path d="M50 110 Q60 124 54 140 M76 116 Q82 128 78 142" fill="none" stroke="${ACID_DEEP}" stroke-width="4"/>
  </g>`,
  lin('sp', [[0, '#a8d86a'], [1, '#4e7a22']]) + glow('g', ACID, 5),
);

const queen = sv(
  400,
  400,
  `<g stroke="${K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="120" cy="150" rx="100" ry="40" transform="rotate(-24 120 150)" fill="#e6d9ff" opacity=".6"/>
    <ellipse cx="160" cy="120" rx="96" ry="36" transform="rotate(-50 160 120)" fill="#e6d9ff" opacity=".6"/>
    <path d="M150 300 L110 392 M190 310 L182 396 M250 300 L280 392 M290 290 L340 380" stroke-width="12"/>
    <path d="M150 300 L110 392 M190 310 L182 396 M250 300 L280 392 M290 290 L340 380" stroke="${HIVE}" stroke-width="5"/>
    <ellipse cx="104" cy="284" rx="96" ry="72" fill="url(#ab)"/>
    <path d="M40 240 Q60 290 44 334 M84 216 Q104 284 86 352 M132 214 Q148 284 132 354" fill="none" stroke="${HIVE_DEEP}" stroke-width="7"/>
    <circle cx="70" cy="278" r="10" fill="${ACID}" filter="url(#g)" stroke-width="4"/>
    <circle cx="116" cy="300" r="8" fill="${ACID}" filter="url(#g)" stroke-width="4"/>
    <path d="M10 300 L-2 316 L18 314 Z" fill="${HIVE_DEEP}" stroke-width="5"/>
    <ellipse cx="226" cy="246" rx="82" ry="70" fill="url(#th)"/>
    <path d="M190 200 L262 200 M182 240 L270 240 M190 280 L262 280" stroke="${HIVE_DEEP}" stroke-width="6"/>
    <path d="M272 210 Q340 180 356 250 L334 252 Q320 210 280 236 Z" fill="${HIVE}"/>
    <path d="M356 250 Q372 300 340 330 Q352 290 330 256 Z" fill="${ACID}" filter="url(#g)"/>
    <path d="M250 198 Q300 120 360 170 L344 186 Q300 150 266 214 Z" fill="${HIVE}"/>
    <path d="M360 170 Q392 214 372 248 Q370 212 344 190 Z" fill="${ACID}" filter="url(#g)"/>
    <path d="M232 168 Q226 96 290 92 Q350 96 344 160 Q340 200 290 204 Q238 202 232 168 Z" fill="url(#hd)"/>
    <path d="M240 112 L222 40 L256 96 L262 22 L282 92 L302 18 L310 92 L336 32 L330 108" fill="${HIVE}" stroke-width="6"/>
    <path d="M252 76 L262 50 M282 70 L284 42 M306 70 L314 46" stroke="${ACID}" stroke-width="5" filter="url(#g)"/>
    <circle cx="290" cy="138" r="12" fill="${ACID}" filter="url(#g)" stroke-width="4"/>
    <circle cx="322" cy="134" r="10" fill="${ACID}" filter="url(#g)" stroke-width="4"/>
    <circle cx="268" cy="146" r="7" fill="${ACID}" filter="url(#g)" stroke-width="3"/>
    <circle cx="338" cy="152" r="6" fill="${ACID}" filter="url(#g)" stroke-width="3"/>
    <path d="M296 180 Q318 200 304 222 M326 176 Q352 192 340 218" fill="none" stroke-width="7"/>
    <path d="M296 180 Q318 200 304 222 M326 176 Q352 192 340 218" fill="none" stroke="${C.steel200}" stroke-width="3"/>
  </g>`,
  lin('ab', [[0, '#a764d4'], [1, HIVE_DEEP]]) +
    lin('th', [[0, '#b77ae0'], [1, '#5a2c80']]) +
    rad('hd', [[0, '#c792f0'], [1, '#5a2c80']]) +
    glow('g', ACID, 6),
);

// ---------------------------------------------------------------- map art

const hive = sv(
  360,
  280,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M14 272 Q20 150 90 110 Q120 40 180 30 Q240 40 270 110 Q340 150 346 272 Z" fill="url(#hv)"/>
    <path d="M60 180 Q90 150 120 176 M240 176 Q270 150 300 180 M140 100 Q180 80 220 100" fill="none" stroke="${HIVE_DEEP}" stroke-width="6"/>
    ${[[80, 220], [280, 220], [180, 150], [120, 130], [240, 130]]
      .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="18" ry="14" fill="${ACID}" opacity=".9" filter="url(#g)"/>`)
      .join('')}
    <path d="M140 272 L140 210 Q180 170 220 210 L220 272 Z" fill="#1e0f26"/>
    <path d="M150 272 L150 214 Q180 186 210 214 L210 272" fill="none" stroke="${ACID}" stroke-width="4" opacity=".9"/>
    <path d="M150 40 L140 6 L166 32 M210 40 L220 6 L194 32 M100 110 L78 84 L110 96 M260 110 L282 84 L250 96" fill="${HIVE}" stroke-width="4"/>
  </g>`,
  lin('hv', [[0, '#9a5bc8'], [1, '#2e1640']]) + glow('g', ACID, 4),
);

const iceCrystal = sv(
  130,
  130,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M30 124 L22 60 L40 30 L54 124 Z" fill="${ICE_MID}"/>
    <path d="M48 124 L56 24 L72 4 L88 30 L84 124 Z" fill="url(#ic)"/>
    <path d="M80 124 L96 54 L112 70 L108 124 Z" fill="${ICE_MID}"/>
    <path d="M64 30 L66 110" stroke="#ffffff" stroke-width="4"/>
  </g>`,
  lin('ic', [[0, '#ffffff'], [1, '#6ab0dc']], 1, 1),
);

const eggPod = sv(
  120,
  120,
  `<g stroke="${K}" stroke-width="5" stroke-linejoin="round">
    <path d="M10 116 Q14 98 40 96 L84 96 Q108 98 110 116 Z" fill="${ACID_DEEP}"/>
    <path d="M60 10 Q96 20 96 70 Q96 106 60 106 Q24 106 24 70 Q24 20 60 10 Z" fill="url(#eg)"/>
    <path d="M44 40 Q60 52 76 40 M40 66 Q60 80 80 66" fill="none" stroke="${HIVE_DEEP}" stroke-width="4"/>
    <ellipse cx="60" cy="56" rx="12" ry="18" fill="${ACID}" opacity=".9" filter="url(#g)"/>
  </g>`,
  rad('eg', [[0, '#d6a8f2'], [1, HIVE]]) + glow('g', ACID, 4),
);

export const SPRITES_WORLDS: Record<string, SpriteDef> = {
  item_ammo_pack: ammoPack,
  grenade,
  bolt_ice: boltIce,
  bolt_acid: boltAcid,
  enemy_ice_bot: iceBot,
  enemy_warden: warden,
  enemy_swarmer_0: swarmerArt(0),
  enemy_swarmer_1: swarmerArt(1),
  enemy_spitter: spitter,
  enemy_queen: queen,
  map_hive: hive,
  map_ice: iceCrystal,
  map_egg: eggPod,
};
