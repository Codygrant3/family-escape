import { HEROES } from './levels.js';
import { drawAnimatedHero } from './heroes.js';

/* =========================================================================
   ASSET MANIFEST, SMART SPRITE SLICER & SILENT PER-SAGA PRELOADER
   ========================================================================= */
const DEFAULT_ASSET_MANIFEST = {
  project: 'Family Escape',
  version: '1.2.0',
  heroSelect: 'assets/hero_select.jpg',
  heroes: 'assets/heroes.png',
  core: {
    heroes: 'assets/heroes.png',
    heroSelect: 'assets/hero_select.jpg',
    enemies_anim: 'assets/enemies_anim.png',
    flyers_anim: 'assets/flyers_anim.png',
    bosses_anim: 'assets/bosses_anim.png',
    boss_mothership_anim: 'assets/boss_mothership_anim.png',
    boss_tremor_anim: 'assets/boss_tremor_anim.png'
  },
  heroCards: {
    cody: 'assets/cards/cody.jpg',
    megan: 'assets/cards/megan.jpg',
    shep: 'assets/cards/shep.jpg',
    scooby: 'assets/cards/scooby.jpg',
    brigitte: 'assets/cards/brigitte.jpg',
    charlie: 'assets/cards/charlie.jpg'
  },
  heroAnims: {
    cody: 'assets/heroes/cody_anim.png',
    megan: 'assets/heroes/megan_anim.png',
    shep: 'assets/heroes/shep_anim.png',
    scooby: 'assets/heroes/scooby_anim.png',
    brigitte: 'assets/heroes/brigitte_anim.png',
    charlie: 'assets/heroes/charlie_anim.png'
  },
  comics: [
    'assets/comics/issue_1_first_contact.jpg',
    'assets/comics/issue_2_the_sky_breaks.jpg',
    'assets/comics/issue_3_the_signal_at_camp.jpg',
    'assets/comics/issue_4_the_final_rift.jpg',
    'assets/comics/issue_5_dawn_on_maple_street.jpg'
  ],
  sagas: {
    saga1: {
      name: 'Alien Invasion',
      levels: [1, 2, 3, 4],
      backdrops: ['assets/saga1/bg_suburbs_twilight.jpg'],
      sprites: {
        enemies_hazards: 'assets/saga1/enemies_hazards.png',
        terrain_props: 'assets/saga1/terrain_props.png'
      }
    },
    saga2: {
      name: 'Geophysical Event',
      levels: [5, 6, 7, 8, 9, 10],
      backdrops: [
        'assets/saga2/bg_1_superstorm.jpg',
        'assets/saga2/bg_2_pyroclastic_ash.jpg',
        'assets/saga2/bg_3_megatsunami.jpg',
        'assets/saga2/bg_4_rescue_camp.jpg'
      ],
      sprites: {
        terrain: 'assets/saga2/terrain.png',
        hazards_routes: 'assets/saga2/hazards_routes.png',
        props_effects: 'assets/saga2/props_effects.png'
      }
    },
    saga3: {
      name: 'AI Uprising',
      levels: [11, 12, 13, 14, 15],
      backdrops: [
        'assets/saga3/bg_1_camp_searchlights.jpg',
        'assets/saga3/bg_2_cyber_city.jpg',
        'assets/saga3/bg_3_robot_factory.jpg',
        'assets/saga3/bg_4_ai_mainframe.jpg'
      ],
      sprites: {
        enemies_hazards: 'assets/saga3/enemies_hazards.png',
        terrain_props_set1: 'assets/saga3/terrain_props_set1.png',
        terrain_props_set2: 'assets/saga3/terrain_props_set2.png'
      }
    },
    saga4: {
      name: 'The Apocalypse',
      levels: [16, 17, 18, 19, 20],
      backdrops: [
        'assets/saga4/bg_1_dimensional_rift.jpg',
        'assets/saga4/bg_2_obsidian_ruins.jpg',
        'assets/saga4/bg_3_abyssal_bridge.jpg',
        'assets/saga4/bg_4_vortex_sunrise.jpg'
      ],
      sprites: {
        enemies_hazards: 'assets/saga4/enemies_hazards.png',
        terrain_props_set1: 'assets/saga4/terrain_props_set1.png',
        terrain_props_set2: 'assets/saga4/terrain_props_set2.png'
      }
    }
  },
  references: {
    characters: [
      'assets/references/characters/cody_sheet.png',
      'assets/references/characters/shep_brigitte_megan_sheet.png',
      'assets/references/characters/bridget_sheet.png',
      'assets/references/characters/charlie_sheet.png',
      'assets/references/characters/scooby_sheet.png'
    ],
    level_packs: [
      'assets/references/level_packs/saga2_geophysical_pack.png',
      'assets/references/level_packs/saga3_ai_uprising_pack.jpg',
      'assets/references/level_packs/saga4_apocalypse_pack.jpg'
    ]
  }
};

// Normalized crop definitions for extracting clean right-facing sprites & portraits
// from assets/references/characters/*.png (1536x1024 character turnaround sheets)
const CHARACTER_SHEET_CROPS = {
  char_cody: [
    {
      heroId: 'cody',
      sprite: { x: 848 / 1536, y: 6 / 1024, w: 162 / 1536, h: 628 / 1024, flipX: true, tol: 52 },
      portrait: { x: 115 / 1536, y: 684 / 1024, w: 410 / 1536, h: 340 / 1024 }
    }
  ],
  char_shep_brigitte_megan: [
    {
      heroId: 'shep',
      sprite: { x: 312 / 1536, y: 76 / 1024, w: 184 / 1536, h: 504 / 1024, flipX: false, tol: 62 },
      portrait: { x: 120 / 1536, y: 636 / 1024, w: 356 / 1536, h: 376 / 1024 }
    },
    {
      heroId: 'brigitte',
      sprite: { x: 746 / 1536, y: 338 / 1024, w: 252 / 1536, h: 230 / 1024, flipX: false, tol: 62, clearBellyBg: true },
      portrait: { x: 616 / 1536, y: 660 / 1024, w: 296 / 1536, h: 332 / 1024 }
    },
    {
      heroId: 'megan',
      sprite: { x: 1316 / 1536, y: 74 / 1024, w: 180 / 1536, h: 594 / 1024, flipX: false, tol: 62 },
      portrait: { x: 1108 / 1536, y: 648 / 1024, w: 340 / 1536, h: 372 / 1024 }
    }
  ],
  char_bridget: [
    {
      heroId: 'brigitte',
      onlyIfMissing: true,
      sprite: { x: 486 / 1536, y: 172 / 1024, w: 610 / 1536, h: 572 / 1024, flipX: false, tol: 62, clearBellyBg: true },
      portrait: { x: 1140 / 1536, y: 16 / 1024, w: 360 / 1536, h: 452 / 1024 }
    }
  ],
  char_charlie: [
    {
      heroId: 'charlie',
      sprite: { x: 452 / 1536, y: 196 / 1024, w: 694 / 1536, h: 566 / 1024, flipX: false, tol: 62, clearBellyBg: true },
      portrait: { x: 1196 / 1536, y: 460 / 1024, w: 284 / 1536, h: 492 / 1024 }
    }
  ],
  char_scooby: [
    {
      heroId: 'scooby',
      sprite: { x: 702 / 1536, y: 34 / 1024, w: 670 / 1536, h: 470 / 1024, flipX: false, tol: 62, clearBellyBg: true },
      portrait: { x: 1094 / 1536, y: 568 / 1024, w: 360 / 1536, h: 424 / 1024 }
    }
  ]
};

export const ASSET_MANIFEST = structuredClone(DEFAULT_ASSET_MANIFEST);
export const ASSET_SLOTS = [];

// Exact normalized 1024x576 frame definitions for animated hand-drawn hero sprite sheets
const CODY_SPRITE_FRAMES = {
  idle: [58, 26, 100, 258],
  run: [
    [198, 44, 182, 236],
    [412, 40, 168, 238],
    [590, 42, 180, 238],
    [788, 42, 188, 238]
  ],
  jump: [54, 300, 188, 240],
  land: [258, 386, 180, 168],
  attack: [476, 334, 212, 216],
  special: [696, 334, 268, 218]
};

const FAMILY_SPRITE_ROWS = {
  megan: {
    clearAnkleBg: true,
    idle: [212, 13, 70, 113],
    run: [[356, 17, 93, 109]],
    jump: [536, 13, 71, 113],
    special: [679, 14, 114, 112],
    land: [841, 56, 130, 70]
  },
  shep: {
    clearAnkleBg: true,
    idle: [221, 145, 55, 102],
    run: [[356, 149, 92, 97]],
    jump: [532, 145, 78, 101],
    special: [671, 155, 118, 91],
    land: [843, 179, 125, 67]
  },
  scooby: {
    idle: [193, 266, 110, 81],
    run: [[336, 273, 134, 74]],
    jump: [505, 265, 129, 82],
    special: [675, 267, 133, 80],
    land: [845, 295, 124, 52]
  },
  brigitte: {
    idle: [211, 375, 79, 71],
    run: [[359, 378, 92, 68]],
    jump: [523, 370, 94, 76],
    special: [684, 372, 129, 74],
    land: [873, 395, 82, 51]
  },
  charlie: {
    idle: [194, 463, 105, 85],
    run: [[337, 477, 128, 71]],
    jump: [511, 463, 119, 84],
    special: [651, 488, 159, 60],
    land: [851, 479, 112, 69]
  }
};

// Hand-drawn comic card & face portrait crops on assets/hero_select.jpg (1024x576)
const HERO_SELECT_CARD_CROPS = {
  cody: { card: [48, 154, 126, 232], portrait: [74, 154, 78, 78] },
  megan: { card: [208, 162, 126, 228], portrait: [232, 166, 80, 80] },
  shep: { card: [368, 164, 126, 224], portrait: [392, 174, 80, 80] },
  scooby: { card: [528, 164, 126, 220], portrait: [560, 192, 82, 82] },
  brigitte: { card: [689, 164, 126, 220], portrait: [698, 214, 92, 92] },
  charlie: { card: [850, 164, 126, 220], portrait: [890, 204, 82, 82] }
};

// Normalized square face portrait crops [xFrac, yFrac, wFrac] on HD 9:16 assets/cards/<hero>.jpg
const HERO_HD_PORTRAIT_CROPS = {
  cody: [0.2, 0.01, 0.62],
  megan: [0.19, 0.02, 0.63],
  shep: [0.19, 0.04, 0.63],
  scooby: [0.25, 0.12, 0.65],
  brigitte: [0.07, 0.22, 0.72],
  charlie: [0.3, 0.17, 0.65]
};

// Runtime registries (can also be populated by Standalone Export)
window.EMBEDDED_ASSETS = window.EMBEDDED_ASSETS || {};
export const assets = {}; // key -> { img, slices: [canvas...], grid, dataUrl }
export const heroSprites = {}; // heroId -> { sprite: canvas, portrait: dataUrl }
export const heroAnimations = {}; // heroId -> { idle, run: [...], jump, land, attack, special }
export const enemyAnimations = {}; // enemyId -> { idle, run: [f1, f2], shoot: f3 }
export const flyerAnimations = {}; // flyerId -> { idle, fly: [f1, f2], shoot: f3 }
export const bossAnimations = {}; // 'mothership' | 'mega_tremor' | 'ai_core' | 'rift_overlord' -> { idle, charge, telegraph, attack }
export const heroCardArt = {}; // heroId -> URL/dataUrl (HD comic full-body art for SELECT YOUR HERO cards)
const heroCardArtHd = {}; // heroId -> true once crisp assets/cards/<hero>.jpg has loaded

const inFlightLoads = new Map();
const updateListeners = new Set();

export function onAssetsUpdated(fn) {
  updateListeners.add(fn);
  return () => updateListeners.delete(fn);
}

function notifyAssetsUpdated() {
  updateListeners.forEach(fn => {
    try {
      fn();
    } catch (_) {}
  });
}

function buildSlotsFromManifest(manifest) {
  const comicLabels = [
    'Issue #1: First Contact',
    'Issue #2: The Sky Breaks',
    'Issue #3: The Signal at Camp',
    'Issue #4: The Final Rift',
    'Issue #5: Dawn on Maple Street (Epilogue)'
  ];

  const charMeta = [
    { match: 'cody', key: 'char_cody', label: 'Cody Character Sheet' },
    { match: 'shep_brigitte_megan', key: 'char_shep_brigitte_megan', label: 'Shep, Brigitte & Megan Sheet' },
    { match: 'bridget', key: 'char_bridget', label: 'Brigitte Alternate Sheet' },
    { match: 'charlie', key: 'char_charlie', label: 'Charlie Character Sheet' },
    { match: 'scooby', key: 'char_scooby', label: 'Scooby Character Sheet' }
  ];

  const slots = [];

  // Comics
  (manifest.comics || []).forEach((path, i) => {
    slots.push({
      key: `comic_${i + 1}`,
      tab: 'Comics',
      label: comicLabels[i] || `Issue #${i + 1}`,
      path,
      type: 'comic',
      sagaId: i < 4 ? i + 1 : 5,
      boot: i === 0
    });
  });

  // Heroes: master 6x4 transparent comic sprite sheet + SELECT YOUR HERO comic menu art
  slots.push({
    key: 'heroes',
    tab: 'Heroes',
    label: 'Family Heroes Master Sheet (6×4 Animated)',
    path:
      typeof manifest.core?.heroes === 'string'
        ? manifest.core.heroes
        : typeof manifest.heroes === 'string'
        ? manifest.heroes
        : 'assets/heroes.png',
    type: 'hero_master_grid',
    boot: true
  });

  // Ground Adversaries: master 4x5 transparent comic sprite sheet (auto-loads on boot!)
  slots.push({
    key: 'enemies_anim',
    tab: 'Heroes',
    label: 'Ground Adversaries Master Sheet (5×4 Animated)',
    path:
      typeof manifest.core?.enemies_anim === 'string'
        ? manifest.core.enemies_anim
        : typeof manifest.enemies_anim === 'string'
        ? manifest.enemies_anim
        : 'assets/enemies_anim.png',
    type: 'enemy_anim_grid',
    boot: true
  });

  // Flying Adversaries: master 4x5 transparent comic sprite sheet (auto-loads on boot!)
  slots.push({
    key: 'flyers_anim',
    tab: 'Heroes',
    label: 'Flying Adversaries Master Sheet (5×4 Animated)',
    path:
      typeof manifest.core?.flyers_anim === 'string'
        ? manifest.core.flyers_anim
        : typeof manifest.flyers_anim === 'string'
        ? manifest.flyers_anim
        : 'assets/flyers_anim.png',
    type: 'flyer_anim_grid',
    boot: true
  });

  slots.push({
    key: 'bosses_anim',
    tab: 'Heroes',
    label: 'Saga 3 & 4 Animated Bosses (2×4 Sheet)',
    path:
      typeof manifest.core?.bosses_anim === 'string'
        ? manifest.core.bosses_anim
        : typeof manifest.bosses_anim === 'string'
        ? manifest.bosses_anim
        : 'assets/bosses_anim.png',
    type: 'boss_anim_grid',
    boot: true
  });

  slots.push({
    key: 'boss_mothership_anim',
    tab: 'Heroes',
    label: 'Saga 1 Animated Alien Mothership (1×4 Sheet)',
    path:
      typeof manifest.core?.boss_mothership_anim === 'string'
        ? manifest.core.boss_mothership_anim
        : typeof manifest.boss_mothership_anim === 'string'
        ? manifest.boss_mothership_anim
        : 'assets/boss_mothership_anim.png',
    type: 'boss_mothership_grid',
    boot: true
  });

  slots.push({
    key: 'boss_tremor_anim',
    tab: 'Heroes',
    label: 'Saga 2 Animated Cataclysm Mega-Tremor (1×4 Sheet)',
    path:
      typeof manifest.core?.boss_tremor_anim === 'string'
        ? manifest.core.boss_tremor_anim
        : typeof manifest.boss_tremor_anim === 'string'
        ? manifest.boss_tremor_anim
        : 'assets/boss_tremor_anim.png',
    type: 'boss_tremor_grid',
    boot: true
  });

  const heroSelectPath = manifest.core?.heroSelect || manifest.heroSelect;
  if (heroSelectPath) {
    slots.push({
      key: 'hero_select',
      tab: 'Heroes',
      label: 'Select Your Hero! Comic Menu Art',
      path: heroSelectPath,
      type: 'hero_select',
      boot: true
    });
  }

  const heroCardsMap = manifest.heroCards || DEFAULT_ASSET_MANIFEST.heroCards || {};
  HEROES.forEach(h => {
    const cardPath = heroCardsMap[h.id];
    if (cardPath) {
      slots.push({
        key: `hero_card_${h.id}`,
        tab: 'Heroes',
        label: `${h.name} HD Comic Card`,
        path: cardPath,
        type: 'hero_card',
        heroId: h.id,
        boot: true
      });
    }
  });

  const heroAnimsMap = manifest.heroAnims || DEFAULT_ASSET_MANIFEST.heroAnims || {};
  HEROES.forEach(h => {
    const animPath = heroAnimsMap[h.id];
    if (animPath) {
      slots.push({
        key: `hero_anim_${h.id}`,
        tab: 'Heroes',
        label: `${h.name} 8-Frame Run/Jump Sheet (4×2)`,
        path: animPath,
        type: 'hero_anim_strip',
        heroId: h.id,
        boot: true
      });
    }
  });

  // ART LOCK: photorealistic turnaround sheets are identity references ONLY.
  // They are never auto-loaded, never GPU-warmed, and never feed in-game sprites or UI portraits.
  (manifest.references?.characters || []).forEach(path => {
    const lower = path.toLowerCase();
    const meta = charMeta.find(m => lower.includes(m.match));
    if (meta) {
      slots.push({
        key: meta.key,
        tab: 'Heroes',
        label: `${meta.label} (Identity Reference Only)`,
        path,
        type: 'character_sheet',
        boot: false,
        autoLoad: false
      });
    }
  });

  // Sagas 1–4
  const s1 = manifest.sagas?.saga1;
  if (s1) {
    if (s1.backdrops?.[0]) {
      slots.push({ key: 'saga1_bg', tab: 'Saga 1', label: 'Suburbs Twilight BG (21:9)', path: s1.backdrops[0], type: 'bg', sagaId: 1 });
    }
    if (s1.sprites?.enemies_hazards) {
      slots.push({ key: 'saga1_enemies', tab: 'Saga 1', label: 'Aliens & UFOs Sheet', path: s1.sprites.enemies_hazards, type: 'sheet', sagaId: 1 });
    }
    if (s1.sprites?.terrain_props) {
      slots.push({ key: 'saga1_props', tab: 'Saga 1', label: 'Suburban Props & Terrain', path: s1.sprites.terrain_props, type: 'sheet', sagaId: 1 });
    }
  }

  const s2 = manifest.sagas?.saga2;
  if (s2) {
    const bgLabels2 = [
      'BG 1: Superstorm (21:9)',
      'BG 2: Pyroclastic Ash (21:9)',
      'BG 3: Megatsunami (21:9)',
      'BG 4: Rescue Camp (21:9)'
    ];
    (s2.backdrops || []).forEach((path, i) => {
      slots.push({ key: `saga2_bg_${i + 1}`, tab: 'Saga 2', label: bgLabels2[i] || `Saga 2 BG ${i + 1}`, path, type: 'bg', sagaId: 2 });
    });
    if (s2.sprites?.terrain) {
      slots.push({ key: 'saga2_terrain', tab: 'Saga 2', label: 'Geophysical Terrain Sheet', path: s2.sprites.terrain, type: 'sheet', sagaId: 2 });
    }
    if (s2.sprites?.hazards_routes) {
      slots.push({ key: 'saga2_hazards', tab: 'Saga 2', label: 'Hazards & Routes Sheet', path: s2.sprites.hazards_routes, type: 'sheet', sagaId: 2 });
    }
    if (s2.sprites?.props_effects) {
      slots.push({ key: 'saga2_props', tab: 'Saga 2', label: 'Props & Effects Sheet', path: s2.sprites.props_effects, type: 'sheet', sagaId: 2 });
    }
  }

  const s3 = manifest.sagas?.saga3;
  if (s3) {
    const bgLabels3 = [
      'BG 1: Camp Searchlights',
      'BG 2: Cyber City',
      'BG 3: Robot Factory',
      'BG 4: AI Mainframe'
    ];
    (s3.backdrops || []).forEach((path, i) => {
      slots.push({ key: `saga3_bg_${i + 1}`, tab: 'Saga 3', label: bgLabels3[i] || `Saga 3 BG ${i + 1}`, path, type: 'bg', sagaId: 3 });
    });
    if (s3.sprites?.enemies_hazards) {
      slots.push({ key: 'saga3_enemies', tab: 'Saga 3', label: 'Robots & Hazards Sheet', path: s3.sprites.enemies_hazards, type: 'sheet', sagaId: 3 });
    }
    if (s3.sprites?.terrain_props_set1) {
      slots.push({ key: 'saga3_props1', tab: 'Saga 3', label: 'Cyber Terrain & Props 1', path: s3.sprites.terrain_props_set1, type: 'sheet', sagaId: 3 });
    }
    if (s3.sprites?.terrain_props_set2) {
      slots.push({ key: 'saga3_props2', tab: 'Saga 3', label: 'Cyber Terrain & Props 2', path: s3.sprites.terrain_props_set2, type: 'sheet', sagaId: 3 });
    }
  }

  const s4 = manifest.sagas?.saga4;
  if (s4) {
    const bgLabels4 = [
      'BG 1: Dimensional Rift',
      'BG 2: Obsidian Ruins',
      'BG 3: Abyssal Bridge',
      'BG 4: Vortex Sunrise'
    ];
    (s4.backdrops || []).forEach((path, i) => {
      slots.push({ key: `saga4_bg_${i + 1}`, tab: 'Saga 4', label: bgLabels4[i] || `Saga 4 BG ${i + 1}`, path, type: 'bg', sagaId: 4 });
    });
    if (s4.sprites?.enemies_hazards) {
      slots.push({ key: 'saga4_enemies', tab: 'Saga 4', label: 'Evil Entities Sheet', path: s4.sprites.enemies_hazards, type: 'sheet', sagaId: 4 });
    }
    if (s4.sprites?.terrain_props_set1) {
      slots.push({ key: 'saga4_props1', tab: 'Saga 4', label: 'Obsidian Terrain & Props 1', path: s4.sprites.terrain_props_set1, type: 'sheet', sagaId: 4 });
    }
    if (s4.sprites?.terrain_props_set2) {
      slots.push({ key: 'saga4_props2', tab: 'Saga 4', label: 'Obsidian Terrain & Props 2', path: s4.sprites.terrain_props_set2, type: 'sheet', sagaId: 4 });
    }
  }

  ASSET_SLOTS.length = 0;
  ASSET_SLOTS.push(...slots);
}

// Initialize slots immediately with default manifest so UI renders synchronously
buildSlotsFromManifest(ASSET_MANIFEST);

/* =========================================================================
   SMART CONNECTED-COMPONENT SPRITE SLICER & BORDER FLOOD-FILL BG REMOVAL
   ========================================================================= */
export function processSpriteSheet(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Detect if image already has transparent border pixels
  let hasAlphaBorder = false;
  for (let x = 0; x < w; x += 4) {
    if (d[x * 4 + 3] < 20 || d[((h - 1) * w + x) * 4 + 3] < 20) {
      hasAlphaBorder = true;
      break;
    }
  }

  // Border flood-fill for near-white backgrounds (preserves interior whites like medkit cross)
  if (!hasAlphaBorder) {
    const visited = new Uint8Array(w * h);
    const q = new Int32Array(w * h);
    let head = 0;
    let tail = 0;
    const isBg = idx => {
      const p = idx * 4;
      return d[p] > 236 && d[p + 1] > 236 && d[p + 2] > 236;
    };
    for (let x = 0; x < w; x++) {
      if (isBg(x)) {
        visited[x] = 1;
        q[tail++] = x;
      }
      const b = (h - 1) * w + x;
      if (isBg(b)) {
        visited[b] = 1;
        q[tail++] = b;
      }
    }
    for (let y = 0; y < h; y++) {
      const l = y * w;
      if (isBg(l)) {
        visited[l] = 1;
        q[tail++] = l;
      }
      const r = y * w + (w - 1);
      if (isBg(r)) {
        visited[r] = 1;
        q[tail++] = r;
      }
    }
    while (head < tail) {
      const cur = q[head++];
      d[cur * 4 + 3] = 0;
      const cx = cur % w;
      const cy = (cur / w) | 0;
      if (cx > 0 && !visited[cur - 1] && isBg(cur - 1)) {
        visited[cur - 1] = 1;
        q[tail++] = cur - 1;
      }
      if (cx < w - 1 && !visited[cur + 1] && isBg(cur + 1)) {
        visited[cur + 1] = 1;
        q[tail++] = cur + 1;
      }
      if (cy > 0 && !visited[cur - w] && isBg(cur - w)) {
        visited[cur - w] = 1;
        q[tail++] = cur - w;
      }
      if (cy < h - 1 && !visited[cur + w] && isBg(cur + w)) {
        visited[cur + w] = 1;
        q[tail++] = cur + w;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Connected-component island detection on downsampled mask (with 6px dilation so detached FX stay grouped)
  const scale = Math.max(1, Math.floor(Math.max(w, h) / 480));
  const mw = Math.ceil(w / scale);
  const mh = Math.ceil(h / scale);
  const mask = new Uint8Array(mw * mh);
  for (let my = 0; my < mh; my++) {
    for (let mx = 0; mx < mw; mx++) {
      const sx = Math.min(w - 1, mx * scale);
      const sy = Math.min(h - 1, my * scale);
      if (d[(sy * w + sx) * 4 + 3] > 28) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = mx + dx;
            const ny = my + dy;
            if (nx >= 0 && nx < mw && ny >= 0 && ny < mh) mask[ny * mw + nx] = 1;
          }
        }
      }
    }
  }

  const vis = new Uint8Array(mw * mh);
  const bfs = new Int32Array(mw * mh);
  const boxes = [];
  for (let i = 0; i < mw * mh; i++) {
    if (!mask[i] || vis[i]) continue;
    let hPtr = 0;
    let tPtr = 0;
    vis[i] = 1;
    bfs[tPtr++] = i;
    let minX = mw;
    let minY = mh;
    let maxX = 0;
    let maxY = 0;
    while (hPtr < tPtr) {
      const cur = bfs[hPtr++];
      const x = cur % mw;
      const y = (cur / mw) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && mask[cur - 1] && !vis[cur - 1]) {
        vis[cur - 1] = 1;
        bfs[tPtr++] = cur - 1;
      }
      if (x < mw - 1 && mask[cur + 1] && !vis[cur + 1]) {
        vis[cur + 1] = 1;
        bfs[tPtr++] = cur + 1;
      }
      if (y > 0 && mask[cur - mw] && !vis[cur - mw]) {
        vis[cur - mw] = 1;
        bfs[tPtr++] = cur - mw;
      }
      if (y < mh - 1 && mask[cur + mw] && !vis[cur + mw]) {
        vis[cur + mw] = 1;
        bfs[tPtr++] = cur + mw;
      }
    }
    const bx = Math.max(0, minX * scale - 2);
    const by = Math.max(0, minY * scale - 2);
    const bw = Math.min(w - bx, (maxX - minX + 1) * scale + 4);
    const bh = Math.min(h - by, (maxY - minY + 1) * scale + 4);
    if (bw > 24 && bh > 24) boxes.push({ x: bx, y: by, w: bw, h: bh });
  }

  // Sort top-to-bottom rows, then left-to-right columns
  boxes.sort((a, b) => (Math.abs(a.y - b.y) < h * 0.14 ? a.x - b.x : a.y - b.y));

  const slices = boxes.map(b => {
    const sc = document.createElement('canvas');
    sc.width = b.w;
    sc.height = b.h;
    sc.getContext('2d').drawImage(c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    return sc;
  });

  // Also extract exact 4x2 semantic grid cells (0..7) tight-trimmed to opaque pixels
  // so detached sparks/droplets never shift sprite indices on 4x2 sheets
  const grid = [];
  const aspect = w / Math.max(1, h);
  if (aspect >= 1.35 && aspect <= 2.2) {
    const cellW = w / 4;
    const cellH = h / 2;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const x0 = Math.floor(col * cellW);
        const y0 = Math.floor(row * cellH);
        const x1 = Math.min(w, Math.ceil((col + 1) * cellW));
        const y1 = Math.min(h, Math.ceil((row + 1) * cellH));
        let minX = x1;
        let minY = y1;
        let maxX = x0;
        let maxY = y0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            if (d[(y * w + x) * 4 + 3] > 28) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX > minX + 8 && maxY > minY + 8) {
          const tw = maxX - minX + 1;
          const th = maxY - minY + 1;
          const gc = document.createElement('canvas');
          gc.width = tw;
          gc.height = th;
          gc.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
          grid.push(gc);
        } else {
          grid.push(null);
        }
      }
    }
  }

  return { cleanCanvas: c, slices, grid };
}

/* =========================================================================
   EXACT SEMANTIC SPRITE-SLOT MAP (4x2 GRID INDICES PER SAGA)
   ========================================================================= */
export const SPRITE_MAP = {
  1: {
    ground: [
      { sheet: 'saga1_props', idx: 0 }  // Clean suburban asphalt road (no floating grass/earth slab)
    ],
    plat: [
      { sheet: 'saga2_terrain', idx: 4 } // Concrete overpass deck fallback
    ],
    fissure: { sheet: 'saga1_enemies', idx: 6 }, // Glowing toxic green alien slime puddle
    obstacles: [
      { sheet: 'saga1_props', idx: 6 },   // Yellow-black barricade
      { sheet: 'saga1_props', idx: 4 }    // Trash can
    ],
    groundEnemies: [
      { sheet: 'saga1_enemies', idx: 0 }, // Green alien blaster
      { sheet: 'saga1_enemies', idx: 1 }  // Purple alien trooper
    ],
    flyingEnemies: [
      { sheet: 'saga1_enemies', idx: 2 }, // Green UFO
      { sheet: 'saga1_enemies', idx: 3 }, // Purple UFO
      { sheet: 'saga1_enemies', idx: 5 }  // Alien energy drone
    ],
    boss: { sheet: 'saga1_enemies', idx: 4 }, // Alien Mothership
    explosion: { sheet: 'saga1_enemies', idx: 7 }, // Green plasma explosion
    medkit: { sheet: 'saga1_props', idx: 7 },
    cell: { sheet: 'saga3_props1', idx: 6 },       // Glowing blue energy battery canister
    flag: { sheet: 'saga2_props', idx: 5 }         // Orange checkpoint flag
  },
  2: {
    ground: [
      { sheet: 'saga2_terrain', idx: 0 }, // Intact full-width road
      { sheet: 'saga2_terrain', idx: 1 }  // Cracked full-width quake road
    ],
    plat: [
      { sheet: 'saga2_terrain', idx: 4 }, // Concrete overpass block
      { sheet: 'saga2_terrain', idx: 7 }  // Wooden trestle
    ],
    crumble: { sheet: 'saga2_terrain', idx: 5 }, // Shattered overpass slab
    raft: { sheet: 'saga2_hazards', idx: 6 },       // Orange rescue raft
    hydrant: { sheet: 'saga2_hazards', idx: 3 },    // Bursting fire hydrant (fallback)
    hydrantBody: { sheet: 'saga1_props', idx: 5 },  // Clean red hydrant body for animated water spray & puddle
    downedPole: { sheet: 'saga2_hazards', idx: 1 }, // Painterly fallen utility pole & mounted steel transformer
    boulder: { sheet: 'saga2_hazards', idx: 2 },    // Falling/tumbling quake boulder
    fissure: { sheet: 'saga2_hazards', idx: 0 }, // Magma fissure
    obstacles: [
      { sheet: 'saga2_hazards', idx: 1 }, // Fallen utility pole
      { sheet: 'saga2_props', idx: 0 },   // Road barricade
      { sheet: 'saga2_props', idx: 1 },   // Traffic cone
      { sheet: 'saga2_props', idx: 2 }    // Abandoned car
    ],
    groundEnemies: [
      { sheet: 'saga1_enemies', idx: 0 }, // Crash-injured green alien trooper
      { sheet: 'saga1_enemies', idx: 1 }, // Crash-injured purple alien trooper
      { sheet: 'saga2_hazards', idx: 2 }  // Tumbling quake boulder (occasional)
    ],
    flyingEnemies: [
      { sheet: 'saga1_enemies', idx: 2 }, // Smoking damaged green scout UFO
      { sheet: 'saga1_enemies', idx: 3 }, // Smoking damaged purple scout UFO
      { sheet: 'saga1_enemies', idx: 5 }  // Malfunctioning alien escape drone
    ],
    boss: { sheet: 'saga1_enemies', idx: 4 }, // Wrecked Mothership Core (Cataclysm Mega-Tremor)
    explosion: { sheet: 'saga2_props', idx: 6 }, // Pyroclastic dust burst
    medkit: { sheet: 'saga2_props', idx: 4 },
    cell: { sheet: 'saga3_props1', idx: 6 },       // Glowing blue energy battery canister
    flag: { sheet: 'saga2_props', idx: 5 }
  },
  3: {
    ground: [
      { sheet: 'saga3_props1', idx: 0 }, // Full-width cyber road
      { sheet: 'saga3_props1', idx: 1 }  // Full-width caution steel floor
    ],
    plat: [
      { sheet: 'saga3_props1', idx: 2 }, // Blue hover-jet platform
      { sheet: 'saga3_props2', idx: 3 }  // Hydraulic lift platform
    ],
    conveyor: { sheet: 'saga3_props1', idx: 3 },   // Assembly conveyor belt
    fissure: { sheet: 'saga3_props2', idx: 6 },    // Electrified cyber arc pit
    laserGate: { sheet: 'saga3_enemies', idx: 3 }, // Vertical red laser gate
    crusher: { sheet: 'saga3_enemies', idx: 5 },   // Overhead factory crusher claw
    tesla: { sheet: 'saga3_enemies', idx: 4 },     // Painterly AA Tesla coil turret
    obstacles: [
      { sheet: 'saga3_enemies', idx: 6 }, // Cyan holo-shield barrier
      { sheet: 'saga3_props1', idx: 5 },  // Metal factory crate
      { sheet: 'saga3_enemies', idx: 4 }  // Tesla coil
    ],
    groundEnemies: [
      { sheet: 'saga3_enemies', idx: 1 }, // Armored robot trooper
      { sheet: 'saga3_enemies', idx: 2 }  // Spider-bot mech
    ],
    flyingEnemies: [
      { sheet: 'saga3_enemies', idx: 0 }  // Flying scout drone
    ],
    boss: { sheet: 'saga3_enemies', idx: 4 }, // Omega AI Core (Tesla Core)
    bossShield: { sheet: 'saga3_enemies', idx: 6 }, // Cyan holo-shield dome
    explosion: { sheet: 'saga3_props2', idx: 7 }, // Cyber explosion
    medkit: { sheet: 'saga3_props1', idx: 7 },
    cell: { sheet: 'saga3_props1', idx: 6 },
    flag: { sheet: 'saga2_props', idx: 5 }
  },
  4: {
    ground: [
      { sheet: 'saga4_props1', idx: 0 }, // Full-width violet-veined obsidian ground
      { sheet: 'saga4_props2', idx: 0 }  // Full-width cracked rift asphalt
    ],
    plat: [
      { sheet: 'saga4_props1', idx: 1 }, // Floating amethyst crystal platform
      { sheet: 'saga4_props1', idx: 3 }  // Runic golden altar
    ],
    monolith: [
      { sheet: 'saga4_props2', idx: 1 }, // Floating obsidian monolith 1
      { sheet: 'saga4_props2', idx: 2 }, // Floating obsidian monolith 2
      { sheet: 'saga4_props1', idx: 1 }  // Floating amethyst platform
    ],
    fissure: { sheet: 'saga4_enemies', idx: 3 },    // Violet hellfire pit
    meteor: { sheet: 'saga4_enemies', idx: 7 },     // Falling void meteor
    riftVortex: { sheet: 'saga4_enemies', idx: 6 }, // Dimensional rift vortex
    obstacles: [
      { sheet: 'saga4_enemies', idx: 4 }, // Amethyst crystal spikes
      { sheet: 'saga4_props1', idx: 4 }   // Fire brazier
    ],
    groundEnemies: [
      { sheet: 'saga4_enemies', idx: 1 }  // Lava-veined rift brute
    ],
    flyingEnemies: [
      { sheet: 'saga4_enemies', idx: 0 }, // Winged shadow imp
      { sheet: 'saga4_enemies', idx: 2 }, // Hooded void wraith
      { sheet: 'saga4_enemies', idx: 5 }  // Eldritch tentacle eye
    ],
    boss: { sheet: 'saga4_enemies', idx: 1 }, // Abyssal Overlord
    explosion: { sheet: 'saga4_props2', idx: 6 }, // Void smoke burst
    dawnBurst: { sheet: 'saga4_props2', idx: 7 }, // Golden dawn burst
    medkit: { sheet: 'saga4_props1', idx: 6 },
    cell: { sheet: 'saga4_props1', idx: 5 },
    flag: { sheet: 'saga4_props1', idx: 7 }
  }
};

export function getMappedSprite(spec) {
  if (!spec) return null;
  const entry = assets[spec.sheet];
  if (!entry) return null;
  if (entry.grid && entry.grid[spec.idx]) return entry.grid[spec.idx];
  if (entry.slices && entry.slices.length > 0) {
    return entry.slices[spec.idx % entry.slices.length];
  }
  return null;
}

/* =========================================================================
   CHARACTER REFERENCE SHEET HERO EXTRACTOR (ADAPTIVE BORDER FLOOD-FILL)
   ========================================================================= */
function sampleSheetBgColor(img) {
  const sc = document.createElement('canvas');
  sc.width = 16;
  sc.height = 16;
  const sctx = sc.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 4, 4, 16, 16, 0, 0, 16, 16);
  const sd = sctx.getImageData(0, 0, 16, 16).data;
  let r = 0;
  let g = 0;
  let b = 0;
  const n = 256;
  for (let i = 0; i < n; i++) {
    r += sd[i * 4];
    g += sd[i * 4 + 1];
    b += sd[i * 4 + 2];
  }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
}

function extractHeroSpriteFromCrop(img, crop, sheetBg) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const sx = Math.max(0, Math.round(crop.x * iw));
  const sy = Math.max(0, Math.round(crop.y * ih));
  const sw = Math.min(iw - sx, Math.round(crop.w * iw));
  const sh = Math.min(ih - sy, Math.round(crop.h * ih));

  // Scale down gently for crisp, fast runtime sprites (~260px tall max)
  const scale = Math.min(1, 260 / Math.max(sw, sh));
  const cw = Math.max(24, Math.round(sw * scale));
  const ch = Math.max(24, Math.round(sh * scale));

  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (crop.flipX) {
    ctx.translate(cw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;

  // Use true sheet margin background color (immune to shadows/adjacent poses in crop corners)
  const [bgR, bgG, bgB] = sheetBg;

  const tol = crop.tol || 60;
  const distToBg = idx => {
    const p = idx * 4;
    return Math.abs(d[p] - bgR) + Math.abs(d[p + 1] - bgG) + Math.abs(d[p + 2] - bgB);
  };

  // Border flood-fill removes outer backdrop while preserving interior whites/highlights
  const visited = new Uint8Array(cw * ch);
  const q = new Int32Array(cw * ch);
  let head = 0;
  let tail = 0;

  const trySeed = (idx, extraTol = 0) => {
    if (!visited[idx] && (d[idx * 4 + 3] < 20 || distToBg(idx) <= tol + extraTol)) {
      visited[idx] = 1;
      q[tail++] = idx;
    }
  };

  for (let x = 0; x < cw; x++) {
    trySeed(x);
    // Allow slightly looser tolerance on bottom row so faint ground shadows don't trap under-belly gaps
    trySeed((ch - 1) * cw + x, 24);
  }
  for (let y = 0; y < ch; y++) {
    trySeed(y * cw);
    trySeed(y * cw + (cw - 1));
  }

  // For quadrupeds, also seed enclosed under-belly paper gaps trapped by thin ground shadows
  if (crop.clearBellyBg) {
    const startY = Math.floor(ch * 0.56);
    const minXSeed = Math.floor(cw * 0.22);
    const maxXSeed = Math.floor(cw * 0.78);
    for (let y = startY; y < ch; y++) {
      for (let x = minXSeed; x < maxXSeed; x++) {
        const idx = y * cw + x;
        if (!visited[idx] && distToBg(idx) <= 22) {
          visited[idx] = 1;
          q[tail++] = idx;
        }
      }
    }
  }

  while (head < tail) {
    const cur = q[head++];
    d[cur * 4 + 3] = 0;
    const cx = cur % cw;
    const cy = (cur / cw) | 0;
    const extra = cy >= ch - 4 ? 24 : 0;
    if (cx > 0) trySeed(cur - 1, extra);
    if (cx < cw - 1) trySeed(cur + 1, extra);
    if (cy > 0) trySeed(cur - cw, extra);
    if (cy < ch - 1) trySeed(cur + cw, extra);
  }

  // Keep only the largest connected opaque silhouette (drops stray shadow dust / neighbor fragments)
  const compId = new Int32Array(cw * ch);
  const bfs = new Int32Array(cw * ch);
  let nextId = 1;
  let bestId = 0;
  let bestSize = 0;
  for (let i = 0; i < cw * ch; i++) {
    if (d[i * 4 + 3] <= 30 || compId[i] !== 0) continue;
    let hPtr = 0;
    let tPtr = 0;
    compId[i] = nextId;
    bfs[tPtr++] = i;
    while (hPtr < tPtr) {
      const cur = bfs[hPtr++];
      const cx = cur % cw;
      const cy = (cur / cw) | 0;
      if (cx > 0 && d[(cur - 1) * 4 + 3] > 30 && compId[cur - 1] === 0) {
        compId[cur - 1] = nextId;
        bfs[tPtr++] = cur - 1;
      }
      if (cx < cw - 1 && d[(cur + 1) * 4 + 3] > 30 && compId[cur + 1] === 0) {
        compId[cur + 1] = nextId;
        bfs[tPtr++] = cur + 1;
      }
      if (cy > 0 && d[(cur - cw) * 4 + 3] > 30 && compId[cur - cw] === 0) {
        compId[cur - cw] = nextId;
        bfs[tPtr++] = cur - cw;
      }
      if (cy < ch - 1 && d[(cur + cw) * 4 + 3] > 30 && compId[cur + cw] === 0) {
        compId[cur + cw] = nextId;
        bfs[tPtr++] = cur + cw;
      }
    }
    if (tPtr > bestSize) {
      bestSize = tPtr;
      bestId = nextId;
    }
    nextId++;
  }
  if (bestId > 0) {
    for (let i = 0; i < cw * ch; i++) {
      if (compId[i] !== bestId) d[i * 4 + 3] = 0;
    }
  }

  // Soft 1px fringe cleanup for pixels bordering transparency that are still close to backdrop
  for (let y = 1; y < ch - 1; y++) {
    for (let x = 1; x < cw - 1; x++) {
      const idx = y * cw + x;
      if (d[idx * 4 + 3] === 0) continue;
      const touchesAlpha =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - cw) * 4 + 3] === 0 ||
        d[(idx + cw) * 4 + 3] === 0;
      if (touchesAlpha) {
        const dist = distToBg(idx);
        if (dist <= tol + 32) {
          d[idx * 4 + 3] = Math.round(((dist - tol) / 32) * 140);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Trim to tight opaque bounding box so feet sit cleanly on the platform line
  let minX = cw;
  let minY = ch;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (d[(y * cw + x) * 4 + 3] > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return c;
  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  trimmed.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
  return trimmed;
}

function extractHeroPortraitFromCrop(img, crop) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const sx = Math.max(0, Math.round(crop.x * iw));
  const sy = Math.max(0, Math.round(crop.y * ih));
  const sw = Math.min(iw - sx, Math.round(crop.w * iw));
  const sh = Math.min(ih - sy, Math.round(crop.h * ih));

  const pc = document.createElement('canvas');
  pc.width = 112;
  pc.height = 112;
  const pctx = pc.getContext('2d');
  // Cover-fit square portrait
  const aspect = sw / Math.max(1, sh);
  let dx = 0;
  let dy = 0;
  let dw = 112;
  let dh = 112;
  if (aspect > 1) {
    dw = 112 * aspect;
    dx = -(dw - 112) * 0.5;
  } else {
    dh = 112 / aspect;
    dy = -(dh - 112) * 0.25;
  }
  pctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  return pc.toDataURL('image/jpeg', 0.85);
}

function processCharacterReferenceSheet(key, img, isManualOverride = false) {
  // ART LOCK: produce preview-only slices for the Asset Loader. Photorealistic turnaround
  // sheets must NEVER overwrite the hand-inked comic hero sprites or portraits.
  const specs = CHARACTER_SHEET_CROPS[key];
  const slices = [];
  if (specs) {
    const sheetBg = sampleSheetBgColor(img);
    specs.forEach(spec => {
      slices.push(extractHeroSpriteFromCrop(img, spec.sprite, sheetBg));
    });
  }
  return slices;
}

/* =========================================================================
   HAND-DRAWN MULTI-FRAME HERO SPRITE SLICER & SELECT-YOUR-HERO CARD EXTRACTOR
   ========================================================================= */
function cutTransparentFrame(img, box, sheetBg, tol = 46, clearAnkleBg = false) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scaleX = iw / 1024;
  const scaleY = ih / 576;
  const sx = Math.max(0, Math.round(box[0] * scaleX));
  const sy = Math.max(0, Math.round(box[1] * scaleY));
  const sw = Math.min(iw - sx, Math.round(box[2] * scaleX));
  const sh = Math.min(ih - sy, Math.round(box[3] * scaleY));

  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const [bgR, bgG, bgB] = sheetBg;

  const distToBg = idx => {
    const p = idx * 4;
    return Math.abs(d[p] - bgR) + Math.abs(d[p + 1] - bgG) + Math.abs(d[p + 2] - bgB);
  };

  const visited = new Uint8Array(sw * sh);
  const q = new Int32Array(sw * sh);
  let head = 0;
  let tail = 0;

  const trySeed = idx => {
    if (!visited[idx] && (d[idx * 4 + 3] < 20 || distToBg(idx) <= tol)) {
      visited[idx] = 1;
      q[tail++] = idx;
    }
  };

  for (let x = 0; x < sw; x++) {
    trySeed(x);
    trySeed((sh - 1) * sw + x);
  }
  for (let y = 0; y < sh; y++) {
    trySeed(y * sw);
    trySeed(y * sw + (sw - 1));
  }

  // Clear tiny cream gaps trapped between standing ankles & thin ground shadow
  if (clearAnkleBg) {
    const startY = Math.floor(sh * 0.68);
    const minX = Math.floor(sw * 0.25);
    const maxX = Math.floor(sw * 0.75);
    for (let y = startY; y < sh; y++) {
      for (let x = minX; x < maxX; x++) {
        const idx = y * sw + x;
        if (!visited[idx] && distToBg(idx) <= 22) {
          visited[idx] = 1;
          q[tail++] = idx;
        }
      }
    }
  }

  while (head < tail) {
    const cur = q[head++];
    d[cur * 4 + 3] = 0;
    const cx = cur % sw;
    const cy = (cur / sw) | 0;
    if (cx > 0) trySeed(cur - 1);
    if (cx < sw - 1) trySeed(cur + 1);
    if (cy > 0) trySeed(cur - sw);
    if (cy < sh - 1) trySeed(cur + sw);
  }

  // Soft 1px anti-alias fringe cleanup
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const idx = y * sw + x;
      if (d[idx * 4 + 3] === 0) continue;
      const touchesAlpha =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - sw) * 4 + 3] === 0 ||
        d[(idx + sw) * 4 + 3] === 0;
      if (touchesAlpha) {
        const dist = distToBg(idx);
        if (dist <= tol + 28) {
          d[idx * 4 + 3] = Math.round(((dist - tol) / 28) * 140);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (d[(y * sw + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return c;
  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  trimmed.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
  return trimmed;
}

function processHeroMasterGrid(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // If uploaded replacement has an opaque near-white background, border flood-fill it first
  let hasAlphaBorder = false;
  for (let x = 0; x < w; x += 4) {
    if (d[x * 4 + 3] < 20 || d[((h - 1) * w + x) * 4 + 3] < 20) {
      hasAlphaBorder = true;
      break;
    }
  }
  if (!hasAlphaBorder) {
    const { cleanCanvas } = processSpriteSheet(img);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(cleanCanvas, 0, 0);
  }

  const cleanData = ctx.getImageData(0, 0, w, h).data;
  const heroOrder = ['cody', 'megan', 'shep', 'scooby', 'brigitte', 'charlie'];
  const cellW = w / 4;
  const cellH = h / 6;
  const allSlices = [];

  heroOrder.forEach((heroId, row) => {
    const frames = [];
    for (let col = 0; col < 4; col++) {
      const x0 = Math.floor(col * cellW);
      const y0 = Math.floor(row * cellH);
      const x1 = Math.min(w, Math.ceil((col + 1) * cellW));
      const y1 = Math.min(h, Math.ceil((row + 1) * cellH));

      let minX = x1;
      let minY = y1;
      let maxX = x0;
      let maxY = y0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          if (cleanData[(y * w + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX + 6 && maxY > minY + 6) {
        const tw = maxX - minX + 1;
        const th = maxY - minY + 1;
        const fc = document.createElement('canvas');
        fc.width = tw;
        fc.height = th;
        fc.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
        frames.push(fc);
        allSlices.push(fc);
      } else {
        frames.push(null);
      }
    }

    const idle = frames[0] || frames[1];
    const run1 = frames[1] || idle;
    const run2 = frames[2] || run1;
    const action = frames[3] || run2;
    if (idle) {
      const existing = heroAnimations[heroId];
      if (existing && existing.hasHighResStrip) {
        // Preserve high-res 6-frame run + jump/fall strip; fill idle/attack/special from master sheet
        heroAnimations[heroId] = {
          ...existing,
          idle,
          land: existing.land || idle,
          attack: action,
          special: action
        };
      } else {
        heroAnimations[heroId] = {
          idle,
          run: [run1, run2],
          jump: run2,
          fall: run1,
          land: idle,
          attack: action,
          special: action
        };
      }
      heroSprites[heroId] = { ...(heroSprites[heroId] || {}), sprite: idle };
    }
  });

  return { cleanCanvas: c, slices: allSlices };
}

function processHeroAnimStrip(heroId, img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;

  const cols = 4;
  const rows = 2;
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);

  // Measure shared vertical content bounds across all 8 cells so idle/run/jump heights match 1:1
  // while preserving authentic per-frame squash/rise head motion & locked foot baseline!
  let sharedMinY = cellH;
  let sharedMaxY = 0;
  let sharedMinX = cellW;
  let sharedMaxX = 0;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = col * cellW;
      const y0 = row * cellH;
      for (let ly = 0; ly < cellH; ly++) {
        for (let lx = 0; lx < cellW; lx++) {
          if (data[((y0 + ly) * w + (x0 + lx)) * 4 + 3] > 28) {
            if (ly < sharedMinY) sharedMinY = ly;
            if (ly > sharedMaxY) sharedMaxY = ly;
            if (lx < sharedMinX) sharedMinX = lx;
            if (lx > sharedMaxX) sharedMaxX = lx;
          }
        }
      }
    }
  }

  // Keep symmetric horizontal crop centered on cellW/2 so torso center stays rock-steady
  const halfSpanX = Math.max(
    Math.ceil(cellW * 0.5 - sharedMinX),
    Math.ceil(sharedMaxX - cellW * 0.5),
    32
  );
  const cropX = Math.max(0, Math.floor(cellW * 0.5 - halfSpanX));
  const cropW = Math.min(cellW - cropX, halfSpanX * 2);
  const cropY = sharedMaxY > sharedMinY + 8 ? sharedMinY : 0;
  const cropH = sharedMaxY > sharedMinY + 8 ? sharedMaxY - sharedMinY + 1 : cellH;

  const frames = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const fc = document.createElement('canvas');
      fc.width = cropW;
      fc.height = cropH;
      fc.getContext('2d').drawImage(
        c,
        col * cellW + cropX,
        row * cellH + cropY,
        cropW,
        cropH,
        0,
        0,
        cropW,
        cropH
      );
      frames.push(fc);
    }
  }

  const runFrames = frames.slice(0, 6).filter(Boolean);
  const jumpFrame = frames[6] || runFrames[2] || frames[0];
  const fallFrame = frames[7] || jumpFrame;
  const prev = heroAnimations[heroId] || {};

  heroAnimations[heroId] = {
    idle: prev.idle || runFrames[0] || jumpFrame,
    run: runFrames,
    jump: jumpFrame,
    fall: fallFrame,
    land: runFrames[1] || prev.land || prev.idle || runFrames[0],
    attack: prev.attack || runFrames[2] || jumpFrame,
    special: prev.special || prev.attack || jumpFrame,
    hasHighResStrip: true
  };
  if (!heroSprites[heroId]?.sprite) {
    heroSprites[heroId] = { ...(heroSprites[heroId] || {}), sprite: heroAnimations[heroId].idle };
  }
  return { cleanCanvas: c, slices: frames };
}

function processEnemyAnimGrid(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // If uploaded replacement has an opaque near-white background, border flood-fill it first
  let hasAlphaBorder = false;
  for (let x = 0; x < w; x += 4) {
    if (d[x * 4 + 3] < 20 || d[((h - 1) * w + x) * 4 + 3] < 20) {
      hasAlphaBorder = true;
      break;
    }
  }
  if (!hasAlphaBorder) {
    const { cleanCanvas } = processSpriteSheet(img);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(cleanCanvas, 0, 0);
  }

  const cleanData = ctx.getImageData(0, 0, w, h).data;
  const enemyOrder = ['alien_green', 'alien_violet', 'aegis_bot', 'spider_mech', 'rift_brute'];
  const cellW = w / 4;
  const cellH = h / 5;
  const allSlices = [];

  enemyOrder.forEach((enemyId, row) => {
    const frames = [];
    for (let col = 0; col < 4; col++) {
      const x0 = Math.floor(col * cellW);
      const y0 = Math.floor(row * cellH);
      const x1 = Math.min(w, Math.ceil((col + 1) * cellW));
      const y1 = Math.min(h, Math.ceil((row + 1) * cellH));

      let minX = x1;
      let minY = y1;
      let maxX = x0;
      let maxY = y0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          if (cleanData[(y * w + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX + 6 && maxY > minY + 6) {
        const tw = maxX - minX + 1;
        const th = maxY - minY + 1;
        const fc = document.createElement('canvas');
        fc.width = tw;
        fc.height = th;
        fc.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
        frames.push(fc);
        allSlices.push(fc);
      } else {
        frames.push(null);
      }
    }

    const idle = frames[0] || frames[1];
    const run1 = frames[1] || idle;
    const run2 = frames[2] || run1;
    const shoot = frames[3] || idle;
    if (idle) {
      enemyAnimations[enemyId] = {
        idle,
        run: [run1, run2],
        shoot
      };
    }
  });

  return { cleanCanvas: c, slices: allSlices };
}

function processFlyerAnimGrid(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // If uploaded replacement has an opaque near-white background, border flood-fill it first
  let hasAlphaBorder = false;
  for (let x = 0; x < w; x += 4) {
    if (d[x * 4 + 3] < 20 || d[((h - 1) * w + x) * 4 + 3] < 20) {
      hasAlphaBorder = true;
      break;
    }
  }
  if (!hasAlphaBorder) {
    const { cleanCanvas } = processSpriteSheet(img);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(cleanCanvas, 0, 0);
  }

  const cleanData = ctx.getImageData(0, 0, w, h).data;
  const flyerOrder = ['ufo_green', 'ufo_purple', 'aegis_drone', 'shadow_imp', 'void_wraith'];
  const cellW = w / 4;
  const cellH = h / 5;
  const allSlices = [];

  flyerOrder.forEach((flyerId, row) => {
    const frames = [];
    for (let col = 0; col < 4; col++) {
      const x0 = Math.floor(col * cellW);
      const y0 = Math.floor(row * cellH);
      const x1 = Math.min(w, Math.ceil((col + 1) * cellW));
      const y1 = Math.min(h, Math.ceil((row + 1) * cellH));

      let minX = x1;
      let minY = y1;
      let maxX = x0;
      let maxY = y0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          if (cleanData[(y * w + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX + 6 && maxY > minY + 6) {
        const tw = maxX - minX + 1;
        const th = maxY - minY + 1;
        const fc = document.createElement('canvas');
        fc.width = tw;
        fc.height = th;
        fc.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
        frames.push(fc);
        allSlices.push(fc);
      } else {
        frames.push(null);
      }
    }

    const idle = frames[0] || frames[1];
    const fly1 = frames[1] || idle;
    const fly2 = frames[2] || fly1;
    const shoot = frames[3] || idle;
    if (idle) {
      flyerAnimations[flyerId] = {
        idle,
        fly: [fly1, fly2],
        shoot
      };
    }
  });

  return { cleanCanvas: c, slices: allSlices };
}

function processBossAnimGrid(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);

  const bossOrder = ['ai_core', 'rift_overlord'];
  const cellW = Math.floor(w / 4);
  const cellH = Math.floor(h / 2);
  const allSlices = [];

  bossOrder.forEach((bossId, row) => {
    const frames = [];
    for (let col = 0; col < 4; col++) {
      const fc = document.createElement('canvas');
      fc.width = cellW;
      fc.height = cellH;
      fc.getContext('2d').drawImage(c, col * cellW, row * cellH, cellW, cellH, 0, 0, cellW, cellH);
      frames.push(fc);
      allSlices.push(fc);
    }
    bossAnimations[bossId] = {
      idle: frames[0] || null,
      charge: frames[1] || frames[0] || null,
      telegraph: frames[2] || frames[0] || null,
      attack: frames[3] || frames[2] || frames[0] || null
    };
  });

  return { cleanCanvas: c, slices: allSlices };
}

function processMothershipAnimGrid(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0);

  const cellW = Math.floor(w / 4);
  const cellH = h;
  const frames = [];
  for (let col = 0; col < 4; col++) {
    const fc = document.createElement('canvas');
    fc.width = cellW;
    fc.height = cellH;
    fc.getContext('2d').drawImage(c, col * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
    frames.push(fc);
  }
  bossAnimations.mothership = {
    idle: frames[0] || null,
    charge: frames[1] || frames[0] || null,
    telegraph: frames[2] || frames[0] || null,
    attack: frames[3] || frames[2] || frames[0] || null
  };
  return { cleanCanvas: c, slices: frames };
}

function processTremorAnimGrid(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0);

  const cellW = Math.floor(w / 4);
  const cellH = h;
  const frames = [];
  for (let col = 0; col < 4; col++) {
    const fc = document.createElement('canvas');
    fc.width = cellW;
    fc.height = cellH;
    fc.getContext('2d').drawImage(c, col * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
    frames.push(fc);
  }
  bossAnimations.mega_tremor = {
    idle: frames[0] || null,
    charge: frames[1] || frames[0] || null,
    telegraph: frames[2] || frames[0] || null,
    attack: frames[3] || frames[2] || frames[0] || null
  };
  return { cleanCanvas: c, slices: frames };
}

function processCodySpriteSheet(img) {
  const sheetBg = sampleSheetBgColor(img);
  const idle = cutTransparentFrame(img, CODY_SPRITE_FRAMES.idle, sheetBg, 44);
  const run = CODY_SPRITE_FRAMES.run.map(b => cutTransparentFrame(img, b, sheetBg, 44));
  const jump = cutTransparentFrame(img, CODY_SPRITE_FRAMES.jump, sheetBg, 44);
  const land = cutTransparentFrame(img, CODY_SPRITE_FRAMES.land, sheetBg, 44);
  const attack = cutTransparentFrame(img, CODY_SPRITE_FRAMES.attack, sheetBg, 44);
  const special = cutTransparentFrame(img, CODY_SPRITE_FRAMES.special, sheetBg, 44);

  heroAnimations.cody = { idle, run, jump, land, attack, special };
  heroSprites.cody = { ...(heroSprites.cody || {}), sprite: idle };
  return [idle, ...run, jump, land, attack, special];
}

function processFamilySpriteSheet(img) {
  const sheetBg = sampleSheetBgColor(img);
  const allSlices = [];

  Object.entries(FAMILY_SPRITE_ROWS).forEach(([heroId, def]) => {
    const idle = cutTransparentFrame(img, def.idle, sheetBg, 46, Boolean(def.clearAnkleBg));
    const run = def.run.map(b => cutTransparentFrame(img, b, sheetBg, 46));
    const jump = cutTransparentFrame(img, def.jump, sheetBg, 46);
    const special = cutTransparentFrame(img, def.special, sheetBg, 46);
    const land = cutTransparentFrame(img, def.land, sheetBg, 46);

    heroAnimations[heroId] = {
      idle,
      run,
      jump,
      land,
      attack: special,
      special
    };
    heroSprites[heroId] = { ...(heroSprites[heroId] || {}), sprite: idle };
    allSlices.push(idle, ...run, jump, special, land);
  });

  return allSlices;
}

function processHeroCardHd(heroId, img, srcUrl) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  heroCardArtHd[heroId] = true;
  heroCardArt[heroId] = srcUrl || `assets/cards/${heroId}.jpg`;

  // Crisp 224x224 high-DPI face portrait for Roster Dock, HUD Avatar, Speech Bubbles & Radio Banter
  const [xf, yf, wf] = HERO_HD_PORTRAIT_CROPS[heroId] || [0.18, 0.04, 0.64];
  const side = Math.min(iw, ih, Math.round(iw * wf));
  const sx = Math.max(0, Math.min(iw - side, Math.round(iw * xf)));
  const sy = Math.max(0, Math.min(ih - side, Math.round(ih * yf)));
  const portCanvas = document.createElement('canvas');
  portCanvas.width = 224;
  portCanvas.height = 224;
  const pctx = portCanvas.getContext('2d');
  pctx.imageSmoothingEnabled = true;
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(img, sx, sy, side, side, 0, 0, 224, 224);
  heroSprites[heroId] = {
    ...(heroSprites[heroId] || {}),
    portrait: portCanvas.toDataURL('image/jpeg', 0.92)
  };
  return [portCanvas];
}

function processHeroSelectSheet(img) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scaleX = iw / 1024;
  const scaleY = ih / 576;
  const slices = [];

  Object.entries(HERO_SELECT_CARD_CROPS).forEach(([heroId, def]) => {
    // Never overwrite crisp HD hero cards once loaded
    if (heroCardArtHd[heroId]) return;

    // Fallback comic card artwork (used only if HD assets/cards/<hero>.jpg is unavailable)
    const [cx, cy, cw, ch] = def.card;
    const cardCanvas = document.createElement('canvas');
    cardCanvas.width = Math.round(cw * scaleX);
    cardCanvas.height = Math.round(ch * scaleY);
    cardCanvas
      .getContext('2d')
      .drawImage(
        img,
        Math.round(cx * scaleX),
        Math.round(cy * scaleY),
        cardCanvas.width,
        cardCanvas.height,
        0,
        0,
        cardCanvas.width,
        cardCanvas.height
      );
    heroCardArt[heroId] = cardCanvas.toDataURL('image/jpeg', 0.9);
    slices.push(cardCanvas);

    // Fallback face portrait
    const [px, py, pw, ph] = def.portrait;
    const portCanvas = document.createElement('canvas');
    portCanvas.width = 160;
    portCanvas.height = 160;
    portCanvas
      .getContext('2d')
      .drawImage(
        img,
        Math.round(px * scaleX),
        Math.round(py * scaleY),
        Math.round(pw * scaleX),
        Math.round(ph * scaleY),
        0,
        0,
        160,
        160
      );
    heroSprites[heroId] = {
      ...(heroSprites[heroId] || {}),
      portrait: portCanvas.toDataURL('image/jpeg', 0.92)
    };
  });

  return slices;
}

export function getHeroCardArt(heroId) {
  return heroCardArt[heroId] || buildProceduralHeroArt(heroId, 'card');
}

export function getHeroAnimFrame(heroId, state) {
  const anim = heroAnimations[heroId];
  if (!anim) return null;

  if (state.gliding && heroId === 'megan' && anim.fall) {
    return anim.fall;
  }
  if (state.specTimer > 0 || state.gliding) {
    return anim.special || anim.attack || anim.jump || anim.idle;
  }
  if (state.atkTimer > 0) {
    return anim.attack || anim.special || anim.idle;
  }
  if (!state.grounded) {
    if ((state.downSlamActive || (state.vy || 0) > 105) && anim.fall) {
      return anim.fall;
    }
    return anim.jump || anim.idle;
  }
  if ((state.skidTimer || 0) > 0 && anim.fall) {
    return anim.fall;
  }
  if (state.landSquash > 0.42 && anim.land) {
    return anim.land;
  }
  if (Math.abs(state.vx || 0) > 20 && anim.run && anim.run.length > 0) {
    if (anim.hasHighResStrip && anim.run.length >= 6) {
      const idx = Math.floor(Math.abs(state.walkPhase || 0)) % anim.run.length;
      return anim.run[idx];
    }
    if (anim.run.length > 1) {
      const idx = Math.floor(Math.abs(state.walkPhase || 0) * 1.15) % anim.run.length;
      return anim.run[idx];
    }
    // For 1-frame run sheets (Megan/Shep/dogs), alternate crisp stride frame & jump/leap on dogs
    const isDog = heroId === 'scooby' || heroId === 'brigitte' || heroId === 'charlie';
    if (isDog && Math.abs(state.vx) > 220 && Math.floor(Math.abs(state.walkPhase || 0) * 0.95) % 2 === 1) {
      return anim.jump || anim.run[0];
    }
    return anim.run[0];
  }
  return anim.idle;
}

export function hasHighResHeroAnim(heroId) {
  return Boolean(heroAnimations[heroId]?.hasHighResStrip);
}

export function getGroundEnemyAnimFrame(saga, spriteIdx = 0, state = {}) {
  const st = state || {};
  if (st.isBoulder) return null;

  const idx = Number.isFinite(spriteIdx) ? Math.abs(Math.trunc(spriteIdx)) : 0;
  let enemyId = null;
  if (saga === 1 || saga === 2) {
    enemyId = idx % 2 === 0 ? 'alien_green' : 'alien_violet';
  } else if (saga === 3) {
    enemyId = idx % 2 === 1 ? 'spider_mech' : 'aegis_bot';
  } else if (saga === 4) {
    enemyId = 'rift_brute';
  } else {
    return null;
  }

  const anim = enemyAnimations[enemyId];
  if (!anim) return null;

  if ((st.recoil || 0) > 0.25 || st.charging) {
    return anim.shoot || anim.idle || null;
  }
  if (st.airborne || Math.abs(st.speed || 0) > 22) {
    const runFrames = anim.run;
    if (runFrames && runFrames.length > 0) {
      const frameIdx = Math.floor(Math.abs(st.walkPhase || 0) / Math.PI) % runFrames.length;
      return runFrames[frameIdx] || anim.idle || null;
    }
  }
  return anim.idle || null;
}

export function getFlyingEnemyAnimFrame(saga, spriteIdx = 0, state = {}) {
  const st = state || {};
  const idx = Number.isFinite(spriteIdx) ? Math.abs(Math.trunc(spriteIdx)) : 0;
  let flyerId = null;
  if (saga === 1 || saga === 2) {
    flyerId = idx % 2 === 1 ? 'ufo_purple' : 'ufo_green';
  } else if (saga === 3) {
    flyerId = 'aegis_drone';
  } else if (saga === 4) {
    flyerId = idx % 2 === 0 ? 'shadow_imp' : 'void_wraith';
  } else {
    return null;
  }

  const anim = flyerAnimations[flyerId];
  if (!anim) return null;

  if ((st.recoil || 0) > 0.22 || st.aiming) {
    return anim.shoot || anim.idle || null;
  }

  const hasSpeed = Number.isFinite(st.speed);
  const speed = hasSpeed ? Math.abs(st.speed) : 0;
  const flyPhase = Number.isFinite(st.flyPhase) ? st.flyPhase : 0;
  const isStationary = st.stationary === true || (hasSpeed && speed < 8);
  if (isStationary) {
    return anim.idle || null;
  }

  const flyFrames = anim.fly;
  if (flyFrames && flyFrames.length > 0) {
    const frameIdx = Math.floor(Math.abs(flyPhase) / Math.PI) % flyFrames.length;
    return flyFrames[frameIdx] || anim.idle || null;
  }
  return anim.idle || null;
}

export function getHeroSprite(heroId, heroIdx) {
  // Manual override combined heroes.png takes precedence if explicitly uploaded
  const manualHeroes = assets.heroes;
  if (manualHeroes && manualHeroes.slices && manualHeroes.slices.length > heroIdx && heroIdx >= 0) {
    return manualHeroes.slices[heroIdx];
  }
  return heroAnimations[heroId]?.idle || heroSprites[heroId]?.sprite || null;
}

export function getBossAnimFrame(sagaId, state = {}) {
  const bossId =
    sagaId === 1 ? 'mothership' : sagaId === 2 ? 'mega_tremor' : sagaId === 3 ? 'ai_core' : sagaId === 4 ? 'rift_overlord' : null;
  if (!bossId) return null;
  const anim = bossAnimations[bossId];
  if (!anim) return null;

  const st = state || {};
  const elapsed = Number(st.elapsed) || 0;
  if (st.movePhase === 'telegraph') {
    return anim.telegraph || anim.idle;
  }
  if (st.movePhase === 'execute' || (st.recoilTimer || 0) > 0.04) {
    if (st.laserActive || st.beamActive || st.novaWarn || (st.recoilTimer || 0) > 0.04) {
      return anim.attack || anim.telegraph || anim.idle;
    }
    return Math.floor(elapsed * 6.5) % 2 === 0 ? anim.attack || anim.idle : anim.telegraph || anim.charge || anim.idle;
  }
  if ((st.speedRatio || 0) > 0.42) {
    return anim.charge || anim.idle;
  }
  return Math.sin(elapsed * 2.4) > 0.35 ? anim.charge || anim.idle : anim.idle;
}

export function getHeroPortrait(heroId) {
  return heroSprites[heroId]?.portrait || buildProceduralHeroArt(heroId, 'portrait');
}

// Hand-inked procedural comic art fallback (used only when heroes.png / hero_select.jpg are missing)
const proceduralArtCache = {};
function buildProceduralHeroArt(heroId, kind = 'portrait') {
  const cacheKey = `${heroId}:${kind}`;
  if (proceduralArtCache[cacheKey]) return proceduralArtCache[cacheKey];
  const hero = HEROES.find(h => h.id === heroId);
  if (!hero || typeof document === 'undefined') return null;
  try {
    const isDog = heroId === 'scooby' || heroId === 'brigitte' || heroId === 'charlie';
    const W = kind === 'card' ? 200 : 128;
    const H = kind === 'card' ? 300 : 128;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const bg = g.createRadialGradient(W * 0.5, H * 0.42, 6, W * 0.5, H * 0.5, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#fef3c7');
    bg.addColorStop(0.55, hero.color);
    bg.addColorStop(1, '#0f172a');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.save();
    if (kind === 'card') {
      g.translate(W * 0.5, H * 0.93);
      g.scale(isDog ? 3.1 : 3.0, isDog ? 3.1 : 3.0);
    } else {
      g.translate(W * 0.5, isDog ? H * 1.02 : H * 1.55);
      g.scale(isDog ? 2.5 : 2.4, isDog ? 2.5 : 2.4);
    }
    drawAnimatedHero(g, heroId, {
      vx: 0, vy: 0, grounded: true, walkPhase: 0, landSquash: 0,
      atkTimer: 0, specTimer: 0, odActive: false, gliding: false, elapsed: 0
    });
    g.restore();
    g.strokeStyle = '#090d16';
    g.lineWidth = 6;
    g.strokeRect(0, 0, W, H);
    proceduralArtCache[cacheKey] = c.toDataURL('image/png');
    return proceduralArtCache[cacheKey];
  } catch (_) {
    return null;
  }
}

export function hasLoadedHeroArt(heroId) {
  return Boolean(heroSprites[heroId]?.portrait || heroCardArt[heroId]);
}

/* =========================================================================
   ASSET REGISTRATION, BOOT AUTO-LOADER & SILENT PER-SAGA PRELOADING
   ========================================================================= */
export function registerAsset(key, img, dataUrl = null, isManualOverride = false) {
  const slot = ASSET_SLOTS.find(s => s.key === key);
  if (slot && slot.type === 'sheet') {
    const { cleanCanvas, slices, grid } = processSpriteSheet(img);
    assets[key] = { img: cleanCanvas, slices, grid, dataUrl };
  } else if (slot && slot.type === 'hero_master_grid') {
    const { cleanCanvas, slices } = processHeroMasterGrid(img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'enemy_anim_grid') {
    const { cleanCanvas, slices } = processEnemyAnimGrid(img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'flyer_anim_grid') {
    const { cleanCanvas, slices } = processFlyerAnimGrid(img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'boss_anim_grid') {
    const { cleanCanvas, slices } = processBossAnimGrid(img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'boss_mothership_grid') {
    const { cleanCanvas, slices } = processMothershipAnimGrid(img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'boss_tremor_grid') {
    const { cleanCanvas, slices } = processTremorAnimGrid(img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'hero_anim_cody') {
    const slices = processCodySpriteSheet(img);
    assets[key] = { img, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'hero_anim_family') {
    const slices = processFamilySpriteSheet(img);
    assets[key] = { img, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'hero_card') {
    const slices = processHeroCardHd(slot.heroId, img, dataUrl || slot.path);
    assets[key] = { img, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'hero_anim_strip') {
    const { cleanCanvas, slices } = processHeroAnimStrip(slot.heroId, img);
    assets[key] = { img: cleanCanvas, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'hero_select') {
    const slices = processHeroSelectSheet(img);
    assets[key] = { img, slices, grid: [], dataUrl };
  } else if (slot && slot.type === 'character_sheet') {
    const slices = processCharacterReferenceSheet(key, img, isManualOverride);
    assets[key] = { img, slices, grid: [], dataUrl };
  } else {
    assets[key] = { img, slices: [], grid: [], dataUrl };
  }
  notifyAssetsUpdated();
}

export function loadImageFromSrc(key, src, isEmbedded = false) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      registerAsset(key, img, isEmbedded ? src : null, isEmbedded);
      resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

export function loadAssetByKey(key) {
  if (assets[key]) return Promise.resolve(true);
  if (inFlightLoads.has(key)) return inFlightLoads.get(key);

  const slot = ASSET_SLOTS.find(s => s.key === key);
  if (!slot || slot.autoLoad === false) return Promise.resolve(false);

  const embedded = window.EMBEDDED_ASSETS?.[key];
  const p = loadImageFromSrc(key, embedded || slot.path, Boolean(embedded)).finally(() => {
    inFlightLoads.delete(key);
  });
  inFlightLoads.set(key, p);
  return p;
}

async function hydrateManifest() {
  try {
    const res = await fetch('./assets/asset-manifest.json', { cache: 'no-cache' });
    if (res.ok) {
      const json = await res.json();
      Object.assign(ASSET_MANIFEST, json);
      buildSlotsFromManifest(ASSET_MANIFEST);
      notifyAssetsUpdated();
      return true;
    }
  } catch (_) {
    // Fallback to DEFAULT_ASSET_MANIFEST when running offline/file://
  }
  return false;
}

export function warmUpSagaGPU(sagaId) {
  const off = document.createElement('canvas');
  off.width = 256;
  off.height = 144;
  const octx = off.getContext('2d');
  const prefix = `saga${sagaId}_`;

  Object.keys(assets).forEach(k => {
    if (k.startsWith(prefix) || k === 'heroes' || k === 'enemies_anim' || k === 'flyers_anim' || k === 'bosses_anim' || k === 'boss_mothership_anim' || k === 'boss_tremor_anim') {
      const entry = assets[k];
      if (entry.img) octx.drawImage(entry.img, 0, 0, 256, 144);
      entry.slices.forEach(s => octx.drawImage(s, 0, 0, 64, 64));
    }
  });
  HEROES.forEach(h => {
    const sp = heroSprites[h.id]?.sprite;
    if (sp) octx.drawImage(sp, 0, 0, 64, 64);
  });
}

export async function preloadSagaAssets(sagaId, onProgress = null) {
  // Include any cross-saga prop sheets referenced by SPRITE_MAP[sagaId] (e.g. energy cell canister, checkpoint flag)
  const extraSheets = new Set();
  const sMap = SPRITE_MAP[sagaId];
  if (sMap) {
    Object.values(sMap).forEach(val => {
      if (Array.isArray(val)) {
        val.forEach(item => item?.sheet && extraSheets.add(item.sheet));
      } else if (val?.sheet) {
        extraSheets.add(val.sheet);
      }
    });
  }
  const targetSlots = ASSET_SLOTS.filter(
    s => s.autoLoad !== false && (s.sagaId === sagaId || s.key === `comic_${sagaId}` || extraSheets.has(s.key))
  );
  const total = targetSlots.length;
  let done = 0;
  let loaded = 0;

  await Promise.all(
    targetSlots.map(async slot => {
      const ok = await loadAssetByKey(slot.key);
      if (ok) loaded++;
      done++;
      if (onProgress) onProgress(done, total);
    })
  );

  warmUpSagaGPU(sagaId);

  // Silently warm next Saga's comic cover (including Issue #5 Epilogue during Saga 4)
  if (sagaId <= 4) {
    loadAssetByKey(`comic_${sagaId + 1}`);
  }

  return { loaded, total };
}

export async function preloadAllAssets(onProgress = null) {
  const autoSlots = ASSET_SLOTS.filter(s => s.autoLoad !== false);
  const total = autoSlots.length;
  let done = 0;
  let loaded = 0;

  await Promise.all(
    autoSlots.map(async slot => {
      const ok = await loadAssetByKey(slot.key);
      if (ok) loaded++;
      done++;
      if (onProgress) onProgress(done, total);
    })
  );

  return { loaded, total };
}

export async function autoBootAssets(onStatus = () => {}) {
  // 1. Check embedded standalone assets first
  const embeddedKeys = Object.keys(window.EMBEDDED_ASSETS || {});
  if (embeddedKeys.length > 0) {
    let loaded = 0;
    for (const k of embeddedKeys) {
      if (await loadImageFromSrc(k, window.EMBEDDED_ASSETS[k], true)) loaded++;
    }
    onStatus(`✅ Standalone Pack Active (${loaded} assets embedded)`);
    return;
  }

  // 2. Load ./assets/asset-manifest.json and boot-load heroes + Issue #1 comic
  onStatus('⚡ Loading manifest, Family Heroes & Issue #1...');
  await hydrateManifest();

  const bootSlots = ASSET_SLOTS.filter(s => s.boot);
  const results = await Promise.all(bootSlots.map(s => loadAssetByKey(s.key)));
  const bootLoaded = results.filter(Boolean).length;
  const heroCount = Object.keys(heroAnimations).length || Object.keys(heroSprites).length;

  if (bootLoaded > 0) {
    onStatus(`✅ Boot Ready: ${heroCount}/6 Animated Comic Heroes & Issue #1 loaded • Sagas preload on transition`);
  } else {
    onStatus('⚡ Ready (Procedural art active • Drop ./assets/ or load in Assets)');
  }
}

/* =========================================================================
   BULK FILENAME AUTO-ROUTER & STANDALONE EXPORT FALLBACK
   ========================================================================= */
export function routeBulkFilename(name, relativePath = '') {
  const full = `${relativePath}/${name}`.toLowerCase();
  const n = name.toLowerCase();

  if (n.includes('issue_1') || n.includes('comic_1')) return 'comic_1';
  if (n.includes('issue_2') || n.includes('comic_2')) return 'comic_2';
  if (n.includes('issue_3') || n.includes('comic_3')) return 'comic_3';
  if (n.includes('issue_4') || n.includes('comic_4')) return 'comic_4';
  if (n.includes('issue_5') || n.includes('comic_5') || n.includes('epilogue')) return 'comic_5';
  if (n.includes('enemies_anim')) return 'enemies_anim';
  if (n.includes('flyers_anim')) return 'flyers_anim';
  if (n.includes('bosses_anim')) return 'bosses_anim';
  if (n.includes('boss_mothership_anim')) return 'boss_mothership_anim';
  if (n.includes('boss_tremor_anim')) return 'boss_tremor_anim';
  if (n.includes('hero')) return 'heroes';
  if (n.includes('cody')) return 'char_cody';
  if (n.includes('shep_brigitte_megan')) return 'char_shep_brigitte_megan';
  if (n.includes('bridget')) return 'char_bridget';
  if (n.includes('charlie')) return 'char_charlie';
  if (n.includes('scooby')) return 'char_scooby';

  if (n.includes('suburb')) return 'saga1_bg';
  if (n.includes('superstorm')) return 'saga2_bg_1';
  if (n.includes('pyroclastic') || n.includes('ash')) return 'saga2_bg_2';
  if (n.includes('tsunami')) return 'saga2_bg_3';
  if (n.includes('rescue_camp')) return 'saga2_bg_4';
  if (n.includes('searchlight')) return 'saga3_bg_1';
  if (n.includes('cyber_city')) return 'saga3_bg_2';
  if (n.includes('factory')) return 'saga3_bg_3';
  if (n.includes('mainframe')) return 'saga3_bg_4';
  if (n.includes('rift')) return 'saga4_bg_1';
  if (n.includes('obsidian')) return 'saga4_bg_2';
  if (n.includes('bridge')) return 'saga4_bg_3';
  if (n.includes('vortex')) return 'saga4_bg_4';

  if (n.includes('hazards_routes')) return 'saga2_hazards';
  if (n.includes('props_effects')) return 'saga2_props';
  if (n.includes('terrain') && !n.includes('prop')) return 'saga2_terrain';

  // Disambiguate shared filenames across sagas using path hints
  if (full.includes('saga1')) {
    if (n.includes('enemies')) return 'saga1_enemies';
    if (n.includes('terrain_props') || n.includes('props')) return 'saga1_props';
  }
  if (full.includes('saga3')) {
    if (n.includes('enemies')) return 'saga3_enemies';
    if (n.includes('set1')) return 'saga3_props1';
    if (n.includes('set2')) return 'saga3_props2';
  }
  if (full.includes('saga4')) {
    if (n.includes('enemies')) return 'saga4_enemies';
    if (n.includes('set1')) return 'saga4_props1';
    if (n.includes('set2')) return 'saga4_props2';
  }

  return null;
}

export async function exportStandaloneHtml() {
  // Ensure all assets are loaded before exporting
  await preloadAllAssets();

  const pack = {};
  Object.keys(assets).forEach(k => {
    if (assets[k].dataUrl) {
      pack[k] = assets[k].dataUrl;
    } else if (assets[k].img) {
      try {
        const tmp = document.createElement('canvas');
        tmp.width = assets[k].img.naturalWidth || assets[k].img.width;
        tmp.height = assets[k].img.naturalHeight || assets[k].img.height;
        tmp.getContext('2d').drawImage(assets[k].img, 0, 0);
        pack[k] = tmp.toDataURL('image/png');
      } catch (_) {}
    }
  });

  // Inline styles + bundled script modules so the exported file runs standalone via file://
  const moduleOrder = [
    'src/levels.js',
    'src/audio.js',
    'src/assets.js',
    'src/heroes.js',
    'src/comic.js',
    'src/engine.js',
    'src/ui.js'
  ];

  try {
    const [cssText, ...jsTexts] = await Promise.all([
      fetch('./src/styles.css').then(r => r.text()),
      ...moduleOrder.map(m => fetch(`./${m}`).then(r => r.text()))
    ]);

    const bundledJs = jsTexts
      .map(code =>
        code
          .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
          .replace(/^export\s+(?=(const|let|var|function|async\s+function|class)\b)/gm, '')
      )
      .join('\n\n');

    const bodyHtml = document.body.innerHTML.replace(
      /<script[^>]*src="src\/ui\.js"[^>]*><\/script>/i,
      ''
    );

    const out = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>Family Escape — Standalone Complete Edition</title>
  <style>\n${cssText}\n</style>
  <script>window.EMBEDDED_ASSETS = ${JSON.stringify(pack)};<\/script>
</head>
<body>
${bodyHtml}
<script>
(() => {
'use strict';
${bundledJs}
})();
<\/script>
</body>
</html>`;

    const blob = new Blob([out], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'family_escape_complete.html';
    a.click();
  } catch (err) {
    console.error('Standalone export failed:', err);
  }
}
