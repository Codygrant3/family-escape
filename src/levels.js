import {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  COMIC_PANELS,
  DIFFICULTY_MODES,
  UPGRADES,
  HERO_SKINS,
  FAMILY_PROFILES,
  ACHIEVEMENTS,
  BESTIARY_ENTRIES,
  SANDBOX_PALETTE,
  BONUS_COMICS,
  PHOTO_STICKERS,
  MINI_BOSS_DEFS,
  RESCUE_NPCS,
  HERO_MASTERY_XP,
  MASTERY_MILESTONES,
  HERO_ROLE_PERKS,
  HERO_PASSIVES,
  OST_TRACKS,
  STYLE_RANKS,
  MUTATORS,
  BONE_CHARMS,
  COMIC_BADGES,
  CAMP_RESCUE_TIERS,
  BESTIARY_QUESTS,
  ENDLESS_PERKS,
  BOSS_RUSH_MEDALS,
  DAILY_DISPATCH_TEMPLATES
} from './config.js';

// Canonical data lives in ./config.js — re-exported for consumers & backwards compatibility
export {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  COMIC_PANELS,
  DIFFICULTY_MODES,
  UPGRADES,
  HERO_SKINS,
  FAMILY_PROFILES,
  ACHIEVEMENTS,
  BESTIARY_ENTRIES,
  SANDBOX_PALETTE,
  BONUS_COMICS,
  PHOTO_STICKERS,
  MINI_BOSS_DEFS,
  RESCUE_NPCS,
  HERO_MASTERY_XP,
  MASTERY_MILESTONES,
  HERO_ROLE_PERKS,
  HERO_PASSIVES,
  OST_TRACKS,
  STYLE_RANKS,
  MUTATORS,
  BONE_CHARMS,
  COMIC_BADGES,
  CAMP_RESCUE_TIERS,
  BESTIARY_QUESTS,
  ENDLESS_PERKS,
  BOSS_RUSH_MEDALS,
  DAILY_DISPATCH_TEMPLATES
};

export function getHeroById(id) {
  return HEROES.find(h => h.id === id) || HEROES[0];
}

export function getSagaById(id) {
  return SAGAS[id - 1] || SAGAS[0];
}

export function getLevelConfig(lvNum) {
  return LEVEL_CONFIGS[lvNum - 1] || LEVEL_CONFIGS[0];
}

/* =========================================================================
   BOSS RUSH & ENDLESS SURVIVAL MODE GENERATORS (#12)
   ========================================================================= */
const BOSS_RUSH_LEVEL_NUMS = [4, 10, 15, 20];
const ENDLESS_BG_BY_SAGA = {
  1: 'saga1_bg',
  2: 'saga2_bg_1',
  3: 'saga3_bg_2',
  4: 'saga4_bg_2'
};

export function getBossRushLevelConfig(bossIndex = 0) {
  const idx = Math.max(0, Math.min(BOSS_RUSH_LEVEL_NUMS.length - 1, Math.floor(Number(bossIndex) || 0)));
  const base = getLevelConfig(BOSS_RUSH_LEVEL_NUMS[idx]);
  return {
    ...base,
    name: `Boss Rush ${idx + 1}/4 — ${base.bossName || base.name}`,
    length: 1650,
    boss: true,
    isBossRush: true,
    bossIndex: idx
  };
}

export function getEndlessWaveConfig(waveNum = 1) {
  const w = Math.max(1, Math.floor(Number(waveNum) || 1));
  const saga = ((w - 1) % 4) + 1;
  return {
    lv: 99,
    saga,
    name: `Endless Wave ${w}`,
    bgKey: ENDLESS_BG_BY_SAGA[saga] || 'saga1_bg',
    length: 1700,
    isEndless: true,
    waveNum: w,
    boss: false
  };
}

/* =========================================================================
   SIGNATURE SET-PIECES (#5), DESTRUCTIBLE PROPS (#6) & HIDDEN COLLECTIBLES (#4)
   ========================================================================= */
function getSetPieceBand(cfg) {
  if (cfg.isBossRush || cfg.isEndless) return null;
  if (cfg.lv === 4) return { start: 1580, end: 2240 };
  if (cfg.lv === 8) return { start: 1800, end: 2620 };
  if (cfg.lv === 9) return { start: 1960, end: 3020 };
  if (cfg.lv === 13) return { start: 2020, end: 2740 };
  if (cfg.lv === 17) return { start: 1880, end: 2860 };
  return null;
}

function addSignatureSetPiece(cfg, groundY, platforms, hazards, pickups) {
  if (cfg.isBossRush || cfg.isEndless) return;

  // Lv 4: Twin elevated sniper platforms (mid-level vantage + boss approach deck)
  if (cfg.lv === 4) {
    const spots = [
      { x: 1640, y: groundY - 144, pickup: 'cell' },
      { x: 1960, y: groundY - 144, pickup: 'medkit' },
      { x: cfg.length - 660, y: groundY - 140, pickup: 'cell' },
      { x: cfg.length - 360, y: groundY - 140, pickup: null }
    ];
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      platforms.push({
        x: s.x,
        y: s.y,
        baseY: s.y,
        w: 210,
        h: 38,
        kind: 'plat',
        tileIdx: i % 4,
        conveyorSpeed: 0,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        prevY: s.y,
        crumbleTimer: 0,
        fallen: false,
        setPiece: 'twin_sniper'
      });
      if (s.pickup) {
        pickups.push({
          x: s.x + 105,
          y: s.y,
          baseY: s.y,
          bobAmp: 0,
          bobSpeed: 0,
          bobPhase: 0,
          w: 44,
          h: 38,
          kind: s.pickup,
          collected: false
        });
      }
    }
    return;
  }

  // Lv 8: 3-step crumbling highway overpass gauntlet
  if (cfg.lv === 8) {
    const startX = 1840;
    const steps = [
      { dx: 0, dy: 124, pickup: 'cell' },
      { dx: 255, dy: 172, pickup: 'medkit' },
      { dx: 510, dy: 134, pickup: 'cell' }
    ];
    steps.forEach((st, i) => {
      const py = groundY - st.dy;
      platforms.push({
        x: startX + st.dx,
        y: py,
        baseY: py,
        w: 205,
        h: 38,
        kind: 'crumble',
        tileIdx: i % 4,
        conveyorSpeed: 0,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        prevY: py,
        crumbleTimer: 0,
        fallen: false,
        setPiece: 'crumble_gauntlet'
      });
      pickups.push({
        x: startX + st.dx + 102,
        y: py,
        baseY: py,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 38,
        kind: st.pickup,
        collected: false
      });
    });
    return;
  }

  // Lv 9: High-speed rescue raft bridge chain
  if (cfg.lv === 9) {
    const startX = 2000;
    for (let i = 0; i < 4; i++) {
      const rx = startX + i * 245;
      const py = groundY - (118 + (i % 2) * 36);
      platforms.push({
        x: rx,
        y: py,
        baseY: py,
        w: 200,
        h: 38,
        kind: 'raft',
        tileIdx: i % 4,
        conveyorSpeed: 0,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        prevY: py,
        crumbleTimer: 0,
        fallen: false,
        setPiece: 'raft_chain'
      });
      pickups.push({
        x: rx + 100,
        y: py,
        baseY: py,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 38,
        kind: i === 2 ? 'medkit' : 'cell',
        collected: false
      });
    }
    return;
  }

  // Lv 13: Paired conveyor + crusher factory room
  if (cfg.lv === 13) {
    const startX = 2060;
    const belts = [
      { dx: 0, speed: 155, phase: 0.0, pickup: 'cell' },
      { dx: 310, speed: -145, phase: 1.4, pickup: 'medkit' }
    ];
    belts.forEach((b, i) => {
      const py = groundY - 138;
      platforms.push({
        x: startX + b.dx,
        y: py,
        baseY: py,
        w: 245,
        h: 38,
        kind: 'conveyor',
        tileIdx: i % 4,
        conveyorSpeed: b.speed,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        prevY: py,
        crumbleTimer: 0,
        fallen: false,
        setPiece: 'factory_room'
      });
      hazards.push({
        x: startX + b.dx + 122,
        y: groundY - 228,
        baseY: groundY - 228,
        slamY: groundY - 28,
        w: 80,
        h: 108,
        kind: 'crusher',
        cyclePeriod: 2.8,
        phase: b.phase,
        spriteIdx: 5,
        setPiece: 'factory_room'
      });
      pickups.push({
        x: startX + b.dx + 122,
        y: py,
        baseY: py,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 38,
        kind: b.pickup,
        collected: false
      });
    });
    // Destructible factory crate between the twin conveyors
    hazards.push({
      x: startX + 278,
      y: groundY,
      w: 68,
      h: 54,
      kind: 'obstacle',
      spriteIdx: 1,
      obsIdx: 1,
      propKind: 'crate',
      destructible: true,
      hp: 40,
      maxHp: 40
    });
    return;
  }

  // Lv 17: Ascending floating obsidian monolith stair
  if (cfg.lv === 17) {
    const startX = 1920;
    for (let i = 0; i < 4; i++) {
      const mx = startX + i * 225;
      const py = groundY - (112 + i * 50);
      const bobAmp = 24;
      const bobSpeed = 1.65 + i * 0.2;
      const bobPhase = i * 0.85;
      platforms.push({
        x: mx,
        y: py,
        baseY: py,
        w: 188,
        h: 38,
        kind: 'monolith',
        tileIdx: i % 4,
        conveyorSpeed: 0,
        bobAmp,
        bobSpeed,
        bobPhase,
        prevY: py,
        crumbleTimer: 0,
        fallen: false,
        setPiece: 'monolith_stair'
      });
      if (i === 1 || i === 3) {
        pickups.push({
          x: mx + 94,
          y: py,
          baseY: py,
          bobAmp,
          bobSpeed,
          bobPhase,
          w: 44,
          h: 38,
          kind: i === 3 ? 'medkit' : 'cell',
          collected: false
        });
      }
    }
  }
}

function addHiddenCollectibles(cfg, groundY, platforms, pickups) {
  if (cfg.isBossRush || cfg.isEndless) return;

  const ratios = [0.25, 0.55, 0.82];
  const platKind =
    cfg.saga === 4 ? 'monolith' :
    cfg.saga === 3 && (cfg.lv === 13 || cfg.lv === 14) ? 'conveyor' :
    cfg.saga === 2 && cfg.lv === 9 ? 'raft' :
    'plat';

  ratios.forEach((ratio, idx) => {
    const cx = Math.round(cfg.length * ratio);

    // Check if there is an existing elevated platform near cx we can use as a stepping stone
    const nearbyPlat = platforms.find(
      p => p.kind !== 'ground' && p.y < groundY - 60 && Math.abs((p.x + p.w * 0.5) - cx) < 220
    );

    const perchY = groundY - 216;
    const bobAmp = platKind === 'monolith' ? 20 : 0;
    const bobSpeed = platKind === 'monolith' ? 1.55 + idx * 0.25 : 0;
    const bobPhase = idx * 1.4;

    // Ensure every single-jump hero has a reachable stepping platform below the secret perch
    if (!nearbyPlat) {
      const stepY = groundY - 120;
      platforms.push({
        x: cx - 220,
        y: stepY,
        baseY: stepY,
        w: 155,
        h: 38,
        kind: platKind,
        tileIdx: (idx + 1) % 4,
        conveyorSpeed: 0,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        prevY: stepY,
        crumbleTimer: 0,
        fallen: false,
        isSecretStep: true
      });
    }

    // Secret elevated perch holding the Golden Bone / Family Photo collectible
    platforms.push({
      x: cx - 80,
      y: perchY,
      baseY: perchY,
      w: 160,
      h: 34,
      kind: platKind,
      tileIdx: idx % 4,
      conveyorSpeed: 0,
      bobAmp,
      bobSpeed,
      bobPhase,
      prevY: perchY,
      crumbleTimer: 0,
      fallen: false,
      isSecretPerch: true
    });

    pickups.push({
      x: cx,
      y: perchY,
      baseY: perchY,
      bobAmp,
      bobSpeed,
      bobPhase,
      w: 44,
      h: 44,
      kind: 'collectible',
      type: 'collectible',
      variant: idx % 2 === 0 ? 'bone' : 'photo',
      secretIdx: idx,
      collected: false
    });
  });
}

function makeObstacleHazard(x, groundY, saga, obsIdx, propKind) {
  const isCar = propKind === 'car';
  const hp = isCar ? 55 : 40;
  return {
    x,
    y: groundY,
    w: isCar ? 108 : 68,
    h: isCar ? 62 : 54,
    kind: 'obstacle',
    spriteIdx: obsIdx,
    obsIdx,
    propKind,
    destructible: true,
    hp,
    maxHp: hp
  };
}

function generateBossRushEntities(cfg, groundY) {
  const platforms = [];
  const hazards = [];
  const enemies = [];
  const pickups = [];

  // Continuous solid boss arena ground (no bottomless fissures)
  for (let gx = 0, i = 0; gx < cfg.length + 600; gx += 480, i++) {
    platforms.push({
      x: gx,
      y: groundY,
      w: 480,
      h: 110,
      kind: 'ground',
      conveyorSpeed: 0,
      tileIdx: i % 4
    });
  }

  // Two tactical arena perches with refills
  const arenaPlats = [
    { x: 420, y: groundY - 138, pickup: 'cell' },
    { x: 960, y: groundY - 148, pickup: 'medkit' }
  ];
  arenaPlats.forEach((ap, i) => {
    const isMono = cfg.saga === 4;
    platforms.push({
      x: ap.x,
      y: ap.y,
      baseY: ap.y,
      w: 220,
      h: 38,
      kind: isMono ? 'monolith' : 'plat',
      tileIdx: i % 4,
      conveyorSpeed: 0,
      bobAmp: isMono ? 20 : 0,
      bobSpeed: isMono ? 1.5 : 0,
      bobPhase: i * 1.2,
      prevY: ap.y,
      crumbleTimer: 0,
      fallen: false
    });
    pickups.push({
      x: ap.x + 110,
      y: ap.y,
      baseY: ap.y,
      bobAmp: isMono ? 20 : 0,
      bobSpeed: isMono ? 1.5 : 0,
      bobPhase: i * 1.2,
      w: 44,
      h: 38,
      kind: ap.pickup,
      collected: false
    });
  });

  // Cover barricade / crate on the arena floor
  hazards.push(makeObstacleHazard(720, groundY, cfg.saga, cfg.saga === 2 ? 3 : 0, cfg.saga === 2 ? 'car' : 'barricade'));
  addBossArenaProps(cfg, groundY, hazards);
  const kickProps = buildBossArenaKickProps(cfg, groundY, platforms, hazards);

  const isAnimatedBoss = cfg.saga === 1 || cfg.saga === 2 || cfg.saga === 3 || cfg.saga === 4;
  const baseHp = Math.round((260 + cfg.saga * 90) * 1.3);
  const bossW = cfg.saga === 1 ? 228 : cfg.saga === 2 ? 220 : cfg.saga === 3 ? 196 : 210;
  const bossH = cfg.saga === 1 ? 162 : cfg.saga === 2 ? 196 : cfg.saga === 3 ? 186 : 224;
  const baseY = cfg.saga === 1 ? groundY - 224 : cfg.saga === 2 ? groundY - 208 : cfg.saga === 3 ? groundY - 206 : groundY - 216;
  const boss = {
    name: cfg.bossName,
    saga: cfg.saga,
    x: cfg.length - 260,
    y: baseY,
    baseY,
    w: bossW,
    h: bossH,
    hp: baseHp,
    maxHp: baseHp,
    dir: -1,
    facing: -1,
    vx: 0,
    vy: 0,
    tilt: 0,
    turnSquash: 0,
    cableSway: 0,
    trail: [],
    isAnimatedBoss,
    shootTimer: 1.1,
    phase: 1,
    riftAngle: 0,
    moveIdx: 0,
    movePhase: 'idle',
    moveTimer: 0.9,
    moveName: '',
    yOffset: 0,
    zones: [],
    subParts: buildBossSubParts(cfg.saga),
    armorBroken: false
  };

  return { platforms, hazards, enemies, pickups, boss, miniObjective: null, setPieces: [], kickProps };
}

function generateEndlessEntities(cfg, groundY) {
  const platforms = [];
  const hazards = [];
  const enemies = [];
  const pickups = [];
  const wave = Math.max(1, Number(cfg.waveNum) || 1);

  for (let gx = 0, i = 0; gx < cfg.length + 600; gx += 460, i++) {
    platforms.push({
      x: gx,
      y: groundY,
      w: 460,
      h: 110,
      kind: 'ground',
      conveyorSpeed: 0,
      tileIdx: i % 4
    });
  }

  // Three-tier Maple Street survival platforms
  const arenaPlats = [
    { x: 320, y: groundY - 134, pickup: 'cell' },
    { x: 740, y: groundY - 178, pickup: 'medkit' },
    { x: 1160, y: groundY - 134, pickup: 'cell' }
  ];
  arenaPlats.forEach((ap, i) => {
    const platKind = cfg.saga === 4 ? 'monolith' : 'plat';
    platforms.push({
      x: ap.x,
      y: ap.y,
      baseY: ap.y,
      w: 220,
      h: 38,
      kind: platKind,
      tileIdx: i % 4,
      conveyorSpeed: 0,
      bobAmp: platKind === 'monolith' ? 22 : 0,
      bobSpeed: platKind === 'monolith' ? 1.6 : 0,
      bobPhase: i * 1.1,
      prevY: ap.y,
      crumbleTimer: 0,
      fallen: false
    });
    pickups.push({
      x: ap.x + 110,
      y: ap.y,
      baseY: ap.y,
      bobAmp: platKind === 'monolith' ? 22 : 0,
      bobSpeed: platKind === 'monolith' ? 1.6 : 0,
      bobPhase: i * 1.1,
      w: 44,
      h: 38,
      kind: ap.pickup,
      collected: false
    });
  });

  // Destructible cover props in the survival arena
  hazards.push(makeObstacleHazard(560, groundY, cfg.saga, cfg.saga === 2 ? 3 : 0, cfg.saga === 2 ? 'car' : 'barricade'));
  hazards.push(makeObstacleHazard(1060, groundY, cfg.saga, 1, 'crate'));

  // Initial wave enemies scaled smoothly with waveNum (3x intensity for upgraded family heroes!)
  const count = Math.min(28, 9 + Math.floor(wave * 3.2));
  for (let i = 0; i < count; i++) {
    const isFlyer = i % 3 === 1;
    const isBoulder = cfg.saga === 2 && !isFlyer && i % 4 === 2;
    const isCrashAlien = cfg.saga === 2 && !isBoulder;
    const eSize = cfg.saga === 1 || isCrashAlien ? 92 : isBoulder ? 72 : 86;
    const flyBaseY = groundY - 175 - (i % 3) * 24;
    const hp = Math.round(32 + cfg.saga * 12 + wave * 6);
    enemies.push({
      x: 560 + Math.round((i / Math.max(1, count)) * 1020),
      y: isFlyer ? flyBaseY + 10 : groundY,
      w: eSize,
      h: eSize,
      vx: (-92 - cfg.saga * 12 - Math.min(55, wave * 4)) * (i % 2 === 0 ? 1 : -1),
      flying: isFlyer,
      isBoulder,
      isCrashAlien,
      baseY: flyBaseY,
      hp,
      maxHp: hp,
      spriteIdx: isBoulder ? 2 : i % 6,
      shootCd: Math.max(0.75, 1.8 - wave * 0.06) + (i % 4) * 0.35
    });
  }

  return { platforms, hazards, enemies, pickups, boss: null, miniObjective: null, setPieces: [], kickProps: [] };
}

const BONUS_PORTAL_LEVELS = new Set([2, 6, 8, 12, 14, 17, 19]);

const CUSTOM_BG_BY_SAGA = {
  1: 'saga1_bg',
  2: 'saga2_bg_1',
  3: 'saga3_bg_2',
  4: 'saga4_bg_2'
};

const CUSTOM_BOSS_BY_SAGA = {
  1: 'ALIEN MOTHERSHIP',
  2: 'CATACLYSM MEGA-TREMOR',
  3: 'OMEGA AI CORE',
  4: 'ABYSSAL OVERLORD'
};

const VALID_SANDBOX_TYPES = new Set(SANDBOX_PALETTE.map(p => p.id));

function addBonusWarpPortal(cfg, groundY, platforms, hazards) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  if (!BONUS_PORTAL_LEVELS.has(Number(cfg.lv))) return;

  const px = Math.round(cfg.length * 0.62);
  const perchY = groundY - 196;
  const platKind =
    cfg.saga === 4 ? 'monolith' :
    cfg.saga === 3 && (cfg.lv === 13 || cfg.lv === 14) ? 'conveyor' :
    cfg.saga === 2 && cfg.lv === 9 ? 'raft' :
    'plat';

  const nearbyPlat = platforms.find(
    p => p.kind !== 'ground' && p.y < groundY - 60 && Math.abs((p.x + p.w * 0.5) - px) < 220
  );
  if (!nearbyPlat) {
    const stepY = groundY - 112;
    platforms.push({
      x: px - 230,
      y: stepY,
      baseY: stepY,
      w: 150,
      h: 36,
      kind: platKind,
      tileIdx: 2,
      conveyorSpeed: 0,
      bobAmp: 0,
      bobSpeed: 0,
      bobPhase: 0,
      prevY: stepY,
      crumbleTimer: 0,
      fallen: false,
      isBonusStep: true
    });
  }

  platforms.push({
    x: px - 88,
    y: perchY,
    baseY: perchY,
    w: 176,
    h: 34,
    kind: platKind,
    tileIdx: 1,
    conveyorSpeed: 0,
    bobAmp: 0,
    bobSpeed: 0,
    bobPhase: 0,
    prevY: perchY,
    crumbleTimer: 0,
    fallen: false,
    isBonusPerch: true
  });

  hazards.push({
    x: px,
    y: perchY,
    w: 72,
    h: 96,
    kind: 'bonus_portal',
    entered: false
  });
}

function assignSpecialistEnemies(cfg, groundY, enemies) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  const lv = Number(cfg.lv) || 1;

  // Frontal-Shielded Riot Bots (~30% of non-boulder ground enemies in Sagas 3-4 Lv 11-19 and Lv 4/10)
  const allowRiot = (lv >= 11 && lv <= 19) || lv === 4 || lv === 10;
  if (allowRiot) {
    const shieldMax = 45 + cfg.saga * 10;
    let groundIdx = 0;
    for (const e of enemies) {
      if (e.flying || e.isBoulder) continue;
      if (groundIdx % 3 === 1) {
        e.specialist = 'riot';
        e.shieldHp = shieldMax;
        e.maxShieldHp = shieldMax;
      }
      groundIdx++;
    }
  }

  // Laser-Sight Snipers (~30% of flying/elevated enemies in Sagas 2-4 Lv 6-19)
  if (lv >= 6 && lv <= 19) {
    let flyerIdx = 0;
    for (const e of enemies) {
      if (!e.flying) continue;
      if (flyerIdx % 3 === 1) {
        e.specialist = 'sniper';
        e.sniperAimTimer = 0;
        e.sniperAimX = 0;
        e.sniperAimY = 0;
        e.sniperCooldown = 2.2;
      }
      flyerIdx++;
    }
  }

  // Flying Repair Drones (1-2 hovering near enemy clusters in Sagas 3-4 Lv 12-19)
  if (lv >= 12 && lv <= 19) {
    const clusterAnchors = enemies.filter(e => !e.flying && !e.isBoulder);
    if (clusterAnchors.length > 0) {
      const droneCount = cfg.length >= 4400 ? 2 : 1;
      const anchorIndices =
        droneCount === 2
          ? [
              Math.min(clusterAnchors.length - 1, Math.max(0, Math.floor(clusterAnchors.length * 0.35))),
              Math.min(clusterAnchors.length - 1, Math.max(0, Math.floor(clusterAnchors.length * 0.8)))
            ]
          : [Math.min(clusterAnchors.length - 1, Math.max(0, Math.floor(clusterAnchors.length * 0.55)))];
      const usedX = new Set();
      for (const aIdx of anchorIndices) {
        const anchor = clusterAnchors[aIdx];
        if (!anchor) continue;
        const dx = Math.min(cfg.length - 520, Math.round(anchor.x + 45));
        if (usedX.has(dx)) continue;
        usedX.add(dx);
        const hoverY = groundY - 195;
        enemies.push({
          x: dx,
          y: hoverY,
          w: 68,
          h: 56,
          vx: -78 - cfg.saga * 12,
          flying: true,
          isFlyer: true,
          isBoulder: false,
          isCrashAlien: false,
          baseY: hoverY,
          hp: 55,
          maxHp: 55,
          spriteIdx: 0,
          shootCd: 99,
          specialist: 'healer',
          healTargetIdx: -1
        });
      }
    }
  }
}

const SWITCH_STAGE_LEVELS = new Set([11, 13, 14, 16, 18]);

function addStageSwitchesAndTraps(cfg, groundY, platforms, hazards, enemies) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  const lv = Number(cfg.lv) || 0;
  if (!SWITCH_STAGE_LEVELS.has(lv)) return;

  const linkNearbyLaserGate = (switchX, switchId) => {
    let bestGate = null;
    let bestDist = Infinity;
    for (const h of hazards) {
      if (h.kind !== 'laser_gate' || h.linkedSwitchId) continue;
      const d = h.x - switchX;
      if (d > 20 && d < 420 && d < bestDist) {
        bestDist = d;
        bestGate = h;
      }
    }
    if (bestGate) {
      bestGate.linkedSwitchId = switchId;
    }
    return bestGate;
  };

  const findGroundEnemyNear = desiredX => {
    let best = null;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (e.flying || e.isBoulder) continue;
      const d = Math.abs(e.x - desiredX);
      if (d < 360 && d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  };

  const pushSwitch = (x, switchId, targetKind) => {
    hazards.push({
      x,
      y: groundY,
      w: 48,
      h: 56,
      kind: 'switch',
      switchId,
      triggered: false,
      targetKind
    });
  };

  const pushTrapCrate = (desiredX, switchId) => {
    const enemy = findGroundEnemyNear(desiredX);
    const targetX = Math.round(enemy ? enemy.x : desiredX);
    hazards.push({
      x: targetX,
      y: groundY - 255,
      baseY: groundY - 255,
      w: 78,
      h: 66,
      kind: 'trap_crate',
      switchId,
      dropped: false,
      vy: 0,
      crushed: false
    });
  };

  const pushDrawbridge = (targetX, switchId) => {
    platforms.push({
      x: targetX,
      y: groundY - 125,
      baseY: groundY - 125,
      prevY: groundY - 125,
      w: 220,
      h: 32,
      kind: 'drawbridge',
      switchId,
      extended: false,
      tileIdx: 0,
      conveyorSpeed: 0,
      bobAmp: 0,
      bobSpeed: 0,
      bobPhase: 0,
      crumbleTimer: 0,
      fallen: false
    });
  };

  if (lv === 11 || lv === 14) {
    // Switch 1: crate_drop above Riot Bot on seg 2 + powers down linked laser_gate
    const sw1 = `sw_${lv}_1`;
    pushSwitch(1015, sw1, 'crate_drop');
    pushTrapCrate(1247, sw1);
    linkNearbyLaserGate(1015, sw1);

    // Switch 2: laser_disable for the seg 6 laser_gate
    const sw2 = `sw_${lv}_2`;
    pushSwitch(3205, sw2, 'laser_disable');
    linkNearbyLaserGate(3205, sw2);
  } else if (lv === 13) {
    // Switch 1: laser_disable for seg 2 laser_gate
    const sw1 = 'sw_13_1';
    pushSwitch(1015, sw1, 'laser_disable');
    linkNearbyLaserGate(1015, sw1);

    // Switch 2: extends Energy Drawbridge over seg 6/7 fissure gap + powers down seg 6 laser_gate
    const sw2 = 'sw_13_2';
    pushSwitch(3220, sw2, 'bridge');
    pushDrawbridge(3600, sw2);
    linkNearbyLaserGate(3220, sw2);
  } else if (lv === 16) {
    // Switch 1: extends Energy Drawbridge across Fissure Gap #1 (2022..2137)
    const sw1 = 'sw_16_1';
    pushSwitch(1860, sw1, 'bridge');
    pushDrawbridge(1970, sw1);

    // Switch 2: extends Energy Drawbridge across Fissure Gap #2 (3652..3767)
    const sw2 = 'sw_16_2';
    pushSwitch(3490, sw2, 'bridge');
    pushDrawbridge(3600, sw2);
  } else if (lv === 18) {
    // Switch 1: crate_drop above ground enemy on seg 4
    const sw1 = 'sw_18_1';
    pushSwitch(2215, sw1, 'crate_drop');
    pushTrapCrate(2447, sw1);

    // Switch 2: crate_drop above Riot Bot on seg 7
    const sw2 = 'sw_18_2';
    pushSwitch(3855, sw2, 'crate_drop');
    pushTrapCrate(4077, sw2);
  }
}

function findClearGroundX(desiredX, groundY, platforms, hazards = [], halfClearance = 56) {
  const groundPlats = platforms.filter(
    p => p.y === groundY && (p.kind === 'ground' || p.kind === 'conveyor') && p.w >= halfClearance * 2
  );
  if (groundPlats.length === 0) return Math.round(desiredX);

  let bestPlat = groundPlats[0];
  let bestX = Math.max(bestPlat.x + halfClearance, Math.min(bestPlat.x + bestPlat.w - halfClearance, desiredX));
  let bestDist = Math.abs(bestX - desiredX);

  for (let i = 1; i < groundPlats.length; i++) {
    const p = groundPlats[i];
    const cx = Math.max(p.x + halfClearance, Math.min(p.x + p.w - halfClearance, desiredX));
    const d = Math.abs(cx - desiredX);
    if (d < bestDist) {
      bestDist = d;
      bestPlat = p;
      bestX = cx;
    }
  }

  if (hazards.length > 0) {
    const minX = bestPlat.x + halfClearance;
    const maxX = bestPlat.x + bestPlat.w - halfClearance;
    const isBlocked = x =>
      hazards.some(
        h =>
          h.kind !== 'fissure' &&
          h.kind !== 'bonus_portal' &&
          h.kind !== 'portal' &&
          h.kind !== 'crusher' &&
          h.kind !== 'trap_crate' &&
          Math.abs(h.x - x) < 76
      );
    if (isBlocked(bestX)) {
      const offsets = [88, -88, 140, -140, 190, -190];
      for (const off of offsets) {
        const cand = bestX + off;
        if (cand >= minX && cand <= maxX && !isBlocked(cand)) {
          bestX = cand;
          break;
        }
      }
    }
  }

  return Math.round(bestX);
}

function addEliteMiniBosses(cfg, groundY, platforms, enemies) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  const def = MINI_BOSS_DEFS[cfg.lv];
  if (!def) return;

  const spawns = def.twin
    ? [
        { ratio: 0.54, suffix: 'α' },
        { ratio: 0.6, suffix: 'β' }
      ]
    : [{ ratio: 0.56, suffix: '' }];

  for (const sp of spawns) {
    const rawX = Math.round(cfg.length * sp.ratio);
    const x = def.flying ? rawX : findClearGroundX(rawX, groundY, platforms, [], 70);
    const y = def.flying ? groundY - 195 : groundY;
    const label = sp.suffix ? `${def.name} ${sp.suffix}` : def.name;
    enemies.push({
      x,
      y,
      baseY: y,
      w: def.w,
      h: def.h,
      vx: 0,
      vy: 0,
      dir: -1,
      facing: -1,
      flying: def.flying,
      isFlyer: def.flying,
      isBoulder: false,
      isCrashAlien: false,
      hp: def.hp,
      maxHp: def.hp,
      shieldHp: def.shieldHp || 0,
      maxShieldHp: def.shieldHp || 0,
      specialist: def.shieldHp ? 'riot' : null,
      customSprite: def.sprite,
      spriteIdx: def.sprite?.idx ?? 0,
      name: label,
      isMiniBoss: true,
      miniBossId: def.id,
      miniBossName: label,
      miniBossSub: def.subtitle,
      miniBossColor: def.color,
      miniBossScore: def.score,
      ambushTriggered: false,
      shootTimer: 1.4,
      shootCd: 1.4,
      leapTimer: 2.2,
      patrolMin: x - 240,
      patrolMax: x + 240
    });
  }
}

function addRescuePods(cfg, groundY, platforms, hazards) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  if (!Array.isArray(RESCUE_NPCS) || RESCUE_NPCS.length === 0) return;

  const ratios = [0.34, 0.72];
  const podStyle = cfg.saga === 2 ? 'rubble' : 'stasis';

  ratios.forEach((ratio, idx) => {
    const desiredX = Math.round(cfg.length * ratio);
    const x = findClearGroundX(desiredX, groundY, platforms, hazards, 56);
    const npc = RESCUE_NPCS[(cfg.lv * 2 + idx) % RESCUE_NPCS.length];
    hazards.push({
      x,
      y: groundY,
      w: 64,
      h: 86,
      kind: 'rescue_pod',
      podStyle,
      npc: { ...npc },
      hp: 30,
      maxHp: 30,
      rescued: false
    });
  });
}

function generateCustomLevelEntities(cfg, groundY) {
  const platforms = [];
  const hazards = [];
  const enemies = [];
  const pickups = [];
  let boss = null;

  const saga = Math.max(1, Math.min(4, Math.round(Number(cfg.saga) || 1)));
  const length = Math.max(2000, Math.round(Number(cfg.length) || 3200));
  const rawItems = Array.isArray(cfg.customItems) ? cfg.customItems : [];

  // 1. Collect fissure gaps first so continuous ground slabs cleanly skip placed fissures
  const rawFissures = [];
  for (const raw of rawItems) {
    const type = raw?.type || raw?.kind;
    if (type !== 'fissure') continue;
    const fx = Math.max(260, Math.min(length - 280, Math.round(Number(raw.x) || 0)));
    const fw = 136;
    rawFissures.push({ start: fx - Math.round(fw / 2), end: fx + Math.round(fw / 2) });
  }
  rawFissures.sort((a, b) => a.start - b.start);

  const mergedGaps = [];
  for (const f of rawFissures) {
    const prev = mergedGaps[mergedGaps.length - 1];
    if (prev && f.start <= prev.end + 24) {
      prev.end = Math.max(prev.end, f.end);
    } else {
      mergedGaps.push({ start: f.start, end: f.end });
    }
  }

  // Emit continuous solid ground slabs across [0, length + 600], carving out merged fissure gaps
  const totalSpan = length + 600;
  let cursor = 0;
  let tileIdx = 0;
  const emitGroundSpan = (startX, endX) => {
    let x = startX;
    while (x < endX) {
      const w = Math.min(480, endX - x);
      if (w >= 24) {
        platforms.push({
          x,
          y: groundY,
          w,
          h: 110,
          kind: 'ground',
          conveyorSpeed: 0,
          tileIdx: tileIdx++ % 4
        });
      }
      x += w;
    }
  };

  for (const gap of mergedGaps) {
    if (gap.start > cursor) {
      emitGroundSpan(cursor, gap.start);
    }
    const gapW = Math.max(64, gap.end - gap.start);
    hazards.push({
      x: gap.start + 6,
      y: groundY + 12,
      w: Math.max(48, gapW - 12),
      h: 46,
      kind: 'fissure'
    });
    cursor = Math.max(cursor, gap.end);
  }
  if (cursor < totalSpan) {
    emitGroundSpan(cursor, totalSpan);
  }

  // 2. Spawn all other placed sandbox items
  let enemyCount = 0;
  let platCount = 0;
  let collectIdx = 0;

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;
    const type = item.type || item.kind;
    if (!type || type === 'fissure') continue;

    const x = Math.max(120, Math.min(length - 80, Math.round(Number(item.x) || 0)));
    const dy = Number.isFinite(Number(item.dy))
      ? Math.max(0, Math.min(360, Math.round(Number(item.dy))))
      : (Number.isFinite(Number(item.y)) ? Math.max(0, Math.min(360, Math.round(groundY - Number(item.y)))) : 0);

    if (type === 'overpass') {
      const py = groundY - Math.max(76, dy || 136);
      const isMono = saga === 4;
      platforms.push({
        x: Math.round(x - 110),
        y: py,
        baseY: py,
        w: 220,
        h: 38,
        kind: isMono ? 'monolith' : 'plat',
        tileIdx: platCount++ % 4,
        conveyorSpeed: 0,
        bobAmp: isMono ? 20 : 0,
        bobSpeed: isMono ? 1.5 : 0,
        bobPhase: platCount * 0.9,
        prevY: py,
        crumbleTimer: 0,
        fallen: false
      });
    } else if (type === 'hydrant') {
      hazards.push({
        x,
        y: groundY - dy,
        w: 64,
        h: 52,
        kind: 'hydrant',
        spriteIdx: i % 4
      });
    } else if (type === 'car') {
      hazards.push(makeObstacleHazard(x, groundY - dy, saga, saga === 2 ? 3 : 0, 'car'));
    } else if (type === 'barricade') {
      hazards.push(makeObstacleHazard(x, groundY - dy, saga, 0, 'barricade'));
    } else if (type === 'enemy_ground') {
      const isCrashAlien = saga === 2;
      const eSize = saga === 1 || isCrashAlien ? 92 : 86;
      const ey = groundY - dy;
      const hp = 32 + saga * 15;
      enemies.push({
        x,
        y: ey,
        w: eSize,
        h: eSize,
        vx: (isCrashAlien ? -78 : -94) - saga * 14,
        flying: false,
        isBoulder: false,
        isCrashAlien,
        baseY: ey,
        hp,
        maxHp: hp,
        spriteIdx: enemyCount % 2,
        shootCd: 1.5 + (enemyCount % 3) * 0.45
      });
      enemyCount++;
    } else if (type === 'enemy_fly') {
      const isCrashAlien = saga === 2;
      const eSize = saga === 1 || isCrashAlien ? 92 : 86;
      const flyBaseY = groundY - Math.max(120, dy || 185);
      const hp = 30 + saga * 14;
      enemies.push({
        x,
        y: flyBaseY + 10,
        w: eSize,
        h: eSize,
        vx: -96 - saga * 14,
        flying: true,
        isBoulder: false,
        isCrashAlien,
        baseY: flyBaseY,
        hp,
        maxHp: hp,
        spriteIdx: enemyCount % 6,
        shootCd: 1.45 + (enemyCount % 3) * 0.45
      });
      enemyCount++;
    } else if (type === 'medkit' || type === 'cell') {
      const py = groundY - dy;
      pickups.push({
        x,
        y: py,
        baseY: py,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 38,
        kind: type,
        collected: false
      });
    } else if (type === 'collectible') {
      const py = groundY - dy;
      pickups.push({
        x,
        y: py,
        baseY: py,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 44,
        kind: 'collectible',
        type: 'collectible',
        variant: collectIdx % 2 === 0 ? 'bone' : 'photo',
        secretIdx: collectIdx,
        collected: false
      });
      collectIdx++;
    } else if (type === 'checkpoint') {
      pickups.push({
        x,
        y: groundY - dy,
        w: 46,
        h: 74,
        kind: 'flag',
        collected: false
      });
    } else if (type === 'portal') {
      hazards.push({
        x,
        y: groundY - dy,
        w: 72,
        h: 96,
        kind: 'bonus_portal',
        entered: false
      });
    } else if (type === 'boss') {
      const bossScale = saga === 1 || saga === 2 ? 1.54 : 1.3;
      const baseHp = Math.round((260 + saga * 90) * 1.25);
      boss = {
        name: cfg.bossName || CUSTOM_BOSS_BY_SAGA[saga] || 'ALIEN MOTHERSHIP',
        saga,
        x: Math.max(600, Math.min(length - 160, x)),
        y: saga === 1 || saga === 2 ? groundY - 225 : groundY - 210,
        w: Math.round(150 * bossScale),
        h: Math.round(95 * bossScale),
        hp: baseHp,
        maxHp: baseHp,
        dir: -1,
        shootTimer: 1.2,
        phase: 1,
        riftAngle: 0,
        moveIdx: 0,
        movePhase: 'idle',
        moveTimer: 1.0,
        moveName: '',
        yOffset: 0,
        zones: [],
        subParts: buildBossSubParts(saga),
        armorBroken: false
      };
    }
  }

  return { platforms, hazards, enemies, pickups, boss, miniObjective: null, setPieces: [], kickProps: [] };
}

/* =========================================================================
   WAVE 7 LEVEL-GEN HELPERS:
   Hero Route Obstacles, High Road / Low Road, Boss Arena Props, Speed Pads
   ========================================================================= */
function addHeroRouteObstacles(cfg, groundY, platforms, hazards, pickups) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  const lv = Number(cfg.lv) || 1;
  const obstacleDefs = [
    { kind: 'heavy_door', requiredHero: ['cody', 'scooby'], w: 64, h: 112, hp: 90, label: 'BASH / SLAM' },
    { kind: 'sonic_glass', requiredHero: ['brigitte'], w: 58, h: 112, hp: 70, label: 'SONIC BARK' },
    { kind: 'laser_duct', requiredHero: ['charlie'], w: 88, h: 64, hp: 0, label: 'SCOUT SLIP' },
    { kind: 'high_vault', requiredHero: ['megan'], w: 150, h: 32, hp: 0, label: 'AERO VAULT' }
  ];

  // Rotate 2 distinct hero obstacles per level so every hero feels rewarded
  const pickIndices = [lv % obstacleDefs.length, (lv + 2) % obstacleDefs.length];
  const ratios = [0.3, 0.68];

  pickIndices.forEach((defIdx, slot) => {
    const def = obstacleDefs[defIdx];
    const desiredX = Math.round(cfg.length * ratios[slot]);
    const clearX = findClearGroundX(desiredX, groundY, platforms, hazards, 72);

    if (def.kind === 'high_vault') {
      const vaultY = groundY - 242;
      platforms.push({
        x: clearX - Math.round(def.w / 2),
        y: vaultY,
        baseY: vaultY,
        prevY: vaultY,
        w: def.w,
        h: def.h,
        kind: 'high_vault',
        requiredHero: def.requiredHero,
        routeHint: def.label,
        tileIdx: slot % 4,
        conveyorSpeed: 0,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        crumbleTimer: 0,
        fallen: false
      });
      pickups.push({
        x: clearX,
        y: vaultY,
        baseY: vaultY,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 44,
        kind: slot === 0 ? 'collectible' : 'cell',
        type: slot === 0 ? 'collectible' : 'cell',
        variant: 'bone',
        secretLoot: true,
        collected: false
      });
    } else {
      const oy = def.kind === 'laser_duct' ? groundY - 56 : groundY;
      hazards.push({
        x: clearX,
        y: oy,
        w: def.w,
        h: def.h,
        kind: def.kind,
        requiredHero: def.requiredHero,
        routeHint: def.label,
        destructible: def.hp > 0,
        passThroughLow: def.kind === 'laser_duct',
        hp: def.hp,
        maxHp: def.hp,
        broken: false
      });
      pickups.push({
        x: clearX + 76,
        y: groundY - 12,
        baseY: groundY - 12,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 44,
        kind: slot === 0 ? 'cell' : 'collectible',
        type: slot === 0 ? 'cell' : 'collectible',
        variant: 'bone',
        secretLoot: true,
        collected: false
      });
    }
  });
}

function addHighRoadPath(cfg, groundY, platforms, pickups) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  const startX = Math.round(cfg.length * 0.36);
  const count = cfg.length >= 4200 ? 3 : 2;
  const platKind = cfg.saga === 4 ? 'monolith' : cfg.saga === 3 ? 'conveyor' : 'plat';

  // Entry stepping stone so Low-Road heroes can hop onto the High Road cleanly
  const stepY = groundY - 124;
  platforms.push({
    x: startX - 185,
    y: stepY,
    baseY: stepY,
    prevY: stepY,
    w: 140,
    h: 34,
    kind: 'plat',
    tileIdx: 0,
    conveyorSpeed: 0,
    bobAmp: 0,
    bobSpeed: 0,
    bobPhase: 0,
    crumbleTimer: 0,
    fallen: false,
    isHighRoad: true
  });

  for (let i = 0; i < count; i++) {
    const px = startX + i * 240;
    const py = groundY - (214 + (i % 2) * 30);
    const bobAmp = platKind === 'monolith' ? 16 : 0;
    const bobSpeed = platKind === 'monolith' ? 1.5 : 0;
    const bobPhase = i * 1.1;
    platforms.push({
      x: px,
      y: py,
      baseY: py,
      prevY: py,
      w: 196,
      h: 36,
      kind: platKind,
      tileIdx: i % 4,
      conveyorSpeed: platKind === 'conveyor' ? 95 : 0,
      bobAmp,
      bobSpeed,
      bobPhase,
      crumbleTimer: 0,
      fallen: false,
      isHighRoad: true
    });
    pickups.push({
      x: px + 98,
      y: py,
      baseY: py,
      bobAmp,
      bobSpeed,
      bobPhase,
      w: 44,
      h: 38,
      kind: i === count - 1 ? 'collectible' : 'cell',
      type: i === count - 1 ? 'collectible' : 'cell',
      variant: 'photo',
      secretLoot: i === count - 1,
      isHighRoadLoot: true,
      collected: false
    });
  }
}

function addBossArenaProps(cfg, groundY, hazards) {
  if (!cfg.boss || cfg.isEndless || cfg.isCustom) return;
  const xs = [cfg.length - 510, cfg.length - 245];
  const propBySaga = {
    1: { kind: 'boss_car', w: 112, h: 64, hp: 50, maxHp: 50, destructible: true },
    2: { kind: 'boss_magma_vent', w: 76, h: 42, cyclePeriod: 3.4, activeWindow: 1.3, active: false, warning: false },
    3: { kind: 'boss_relay', w: 58, h: 96, hp: 45, maxHp: 45, destructible: true },
    4: { kind: 'boss_crystal', w: 64, h: 92, hp: 50, maxHp: 50, destructible: true }
  };
  const def = propBySaga[cfg.saga] || propBySaga[1];
  xs.forEach((px, i) => {
    hazards.push({
      x: Math.max(260, px),
      y: groundY,
      ...def,
      phase: i * 1.6,
      bossProp: true
    });
  });
}

function addChaserSpeedPads(cfg, groundY, platforms, hazards) {
  if (!cfg.chaser || cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;
  const ratios = [0.26, 0.52, 0.76];
  ratios.forEach((ratio, i) => {
    const x = findClearGroundX(Math.round(cfg.length * ratio), groundY, platforms, hazards, 56);
    hazards.push({
      x,
      y: groundY,
      w: 96,
      h: 20,
      kind: 'speed_pad',
      boostMult: 1.45,
      boostDur: 2.2,
      padIdx: i
    });
  });
}

/* =========================================================================
   WAVE 8 LEVEL-GEN HELPERS:
   Boss Sub-Parts (#3), Traversal Toys (#7), Kickable Props (#9),
   Playable Cinematic Micro-Set-Pieces (#10)
   ========================================================================= */
const KICK_PROP_BY_SAGA = {
  1: 'kick_barrel',
  2: 'kick_boulder',
  3: 'kick_battery',
  4: 'kick_drone'
};

function buildBossSubParts(saga) {
  const s = Number(saga) || 1;
  if (s === 1) {
    return [
      { id: 'left_cannon', label: 'PLASMA CANNON A', hp: 85, maxHp: 85, offsetX: -72, offsetY: 42, r: 30, destroyed: false, hitFlash: 0 },
      { id: 'right_cannon', label: 'PLASMA CANNON B', hp: 85, maxHp: 85, offsetX: -40, offsetY: 56, r: 30, destroyed: false, hitFlash: 0 }
    ];
  }
  if (s === 2) {
    return [
      { id: 'left_plate', label: 'MAGMA PAULDRON', hp: 105, maxHp: 105, offsetX: -48, offsetY: -44, r: 32, destroyed: false, hitFlash: 0 },
      { id: 'right_plate', label: 'SEISMIC DRILL', hp: 105, maxHp: 105, offsetX: -74, offsetY: 24, r: 32, destroyed: false, hitFlash: 0 }
    ];
  }
  if (s === 3) {
    return [
      { id: 'upper_gyro', label: 'GYRO EMITTER', hp: 120, maxHp: 120, offsetX: -28, offsetY: -64, r: 30, destroyed: false, hitFlash: 0 },
      { id: 'lower_gyro', label: 'PLASMA POD', hp: 120, maxHp: 120, offsetX: -72, offsetY: 30, r: 30, destroyed: false, hitFlash: 0 }
    ];
  }
  return [
    { id: 'rift_shard_a', label: 'VOID CREST', hp: 135, maxHp: 135, offsetX: -44, offsetY: -62, r: 32, destroyed: false, hitFlash: 0 },
    { id: 'rift_shard_b', label: 'ABYSSAL CLAW', hp: 135, maxHp: 135, offsetX: -70, offsetY: 10, r: 32, destroyed: false, hitFlash: 0 }
  ];
}

function makeKickProp(kind, x, groundY) {
  return {
    kind,
    x: Math.round(x),
    y: groundY,
    vx: 0,
    vy: 0,
    w: 42,
    h: 42,
    kicked: false,
    kickDir: 1,
    alive: true,
    rot: 0,
    dmg: 70,
    explodeRadius: 125,
    hitSet: []
  };
}

function buildBossArenaKickProps(cfg, groundY, platforms, hazards) {
  if (!cfg.boss) return [];
  const kind = KICK_PROP_BY_SAGA[cfg.saga] || 'kick_barrel';
  const targetX = cfg.isBossRush ? cfg.length - 560 : cfg.length - 420;
  const x = findClearGroundX(targetX, groundY, platforms, hazards, 48);
  return [makeKickProp(kind, x, groundY)];
}

function buildCampaignKickProps(cfg, groundY, platforms, hazards) {
  const kind = KICK_PROP_BY_SAGA[cfg.saga] || 'kick_barrel';
  const kickProps = [];
  const placedXs = [];

  const placeAt = desiredX => {
    let x = findClearGroundX(desiredX, groundY, platforms, hazards, 48);
    if (placedXs.some(px => Math.abs(px - x) < 180)) {
      const alt = findClearGroundX(desiredX + 220, groundY, platforms, hazards, 48);
      if (!placedXs.some(px => Math.abs(px - alt) < 180)) x = alt;
    }
    placedXs.push(x);
    kickProps.push(makeKickProp(kind, x, groundY));
  };

  placeAt(Math.round(cfg.length * 0.22));
  placeAt(Math.round(cfg.length * 0.52));

  if (cfg.boss) {
    placeAt(cfg.length - 420);
  } else if (cfg.length >= 3600) {
    placeAt(Math.round(cfg.length * 0.78));
  }

  return kickProps;
}

function addTraversalToys(cfg, groundY, platforms, hazards) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return;

  // Sagas 1 & 2: 1–2 Power-Line Ziplines spanning mid-stage hazards/gaps
  if (cfg.saga === 1 || cfg.saga === 2) {
    const maxZips = cfg.length >= 3600 ? 2 : 1;
    const minX1 = 420;
    const maxX1 = cfg.length - 820;
    const fissures = hazards
      .filter(h => h.kind === 'fissure' && h.x >= minX1 && h.x + h.w <= cfg.length - 420)
      .sort((a, b) => a.x - b.x);

    const chosenX1 = [];
    const tryAddZip = rawX1 => {
      const x1 = Math.max(minX1, Math.min(maxX1, Math.round(rawX1)));
      if (chosenX1.some(cx => Math.abs(cx - x1) < 650)) return false;
      chosenX1.push(x1);
      return true;
    };

    for (const f of fissures) {
      if (chosenX1.length >= maxZips) break;
      tryAddZip(f.x + f.w * 0.5 - 190);
    }
    const fallbacks = [Math.round(cfg.length * 0.30), Math.round(cfg.length * 0.60)];
    for (const fx of fallbacks) {
      if (chosenX1.length >= maxZips) break;
      tryAddZip(fx);
    }

    for (const x1 of chosenX1) {
      const y1 = groundY - 230;
      hazards.push({
        kind: 'zipline',
        x: x1,
        y: y1,
        x1,
        y1,
        x2: x1 + 380,
        y2: groundY - 125
      });
    }
    return;
  }

  // Saga 3: 2 Hydraulic Launch Pads near High Road platforms
  if (cfg.saga === 3) {
    const highRoadEntryX = Math.round(cfg.length * 0.36) - 120;
    const secondPadTargetX = Math.round(cfg.length * 0.62);
    const pad1X = findClearGroundX(highRoadEntryX, groundY, platforms, hazards, 56);
    let pad2X = findClearGroundX(secondPadTargetX, groundY, platforms, hazards, 56);
    if (Math.abs(pad2X - pad1X) < 480) {
      pad2X = findClearGroundX(Math.min(cfg.length - 540, pad1X + 560), groundY, platforms, hazards, 56);
    }
    for (const x of [pad1X, pad2X]) {
      hazards.push({
        kind: 'launch_pad',
        x,
        y: groundY,
        w: 68,
        h: 24,
        launchVy: -880,
        cd: 0,
        bounceAnim: 0
      });
    }
    return;
  }

  // Saga 4: 1 linked pair of Twin Rift Mirrors across a void gap to an elevated amethyst platform
  if (cfg.saga === 4) {
    const midFissures = hazards
      .filter(h => h.kind === 'fissure' && h.x >= cfg.length * 0.25 && h.x <= cfg.length * 0.72)
      .sort((a, b) => a.x - b.x);
    const gap = midFissures[Math.floor(midFissures.length / 2)] || null;
    const xA = gap
      ? findClearGroundX(gap.x - 110, groundY, platforms, hazards, 56)
      : findClearGroundX(Math.round(cfg.length * 0.42), groundY, platforms, hazards, 56);
    const xB = gap ? Math.round(gap.x + gap.w + 170) : xA + 420;

    // Guarantee an elevated amethyst monolith perch under Mirror B
    const perchY = groundY - 170;
    const hasPerch = platforms.some(
      p => p.kind !== 'ground' && Math.abs(p.y - perchY) <= 40 && xB >= p.x + 24 && xB <= p.x + p.w - 24
    );
    if (!hasPerch) {
      platforms.push({
        x: xB - 95,
        y: perchY,
        baseY: perchY,
        prevY: perchY,
        w: 190,
        h: 36,
        kind: 'monolith',
        tileIdx: 1,
        conveyorSpeed: 0,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        crumbleTimer: 0,
        fallen: false
      });
    }

    hazards.push({
      kind: 'rift_mirror',
      mirrorId: 'a',
      pairX: xB,
      pairY: perchY,
      x: xA,
      y: groundY - 96,
      w: 44,
      h: 96,
      color: '#c084fc',
      cd: 0
    });
    hazards.push({
      kind: 'rift_mirror',
      mirrorId: 'b',
      pairX: xA,
      pairY: groundY - 96,
      x: xB,
      y: perchY,
      w: 44,
      h: 96,
      color: '#38bdf8',
      cd: 0
    });
  }
}

function buildSetPieces(cfg, groundY, platforms) {
  if (cfg.isBossRush || cfg.isEndless || cfg.isCustom) return [];
  const lv = Number(cfg.lv) || 0;
  const setPieces = [];

  // Saga 2 Collapsing Overpass (Lv 6, 8, 10)
  if (cfg.saga === 2 && (lv === 6 || lv === 8 || lv === 10)) {
    const xStart = 1780;
    const xEnd = cfg.boss ? Math.min(cfg.length - 820, 2760) : 2760;

    // Tag existing non-ground, non-secret/non-bonus platforms in [xStart, xEnd] as collapsing strips
    for (const p of platforms) {
      if (
        p.kind !== 'ground' &&
        !p.isSecretPerch &&
        !p.isSecretStep &&
        !p.isBonusPerch &&
        !p.isBonusStep &&
        !p.isHighRoad &&
        p.x + p.w > xStart &&
        p.x < xEnd
      ) {
        p.isCollapseStrip = true;
      }
    }

    // Ensure a crisp runnable chain of 4 collapse strips along [xStart, xEnd]
    if (lv === 8) {
      if (!platforms.some(p => p.isCollapseStrip && p.x >= 2540)) {
        const py = groundY - 118;
        platforms.push({
          x: 2560,
          y: py,
          baseY: py,
          prevY: py,
          w: 185,
          h: 36,
          kind: 'crumble',
          tileIdx: 3,
          conveyorSpeed: 0,
          bobAmp: 0,
          bobSpeed: 0,
          bobPhase: 0,
          crumbleTimer: 0,
          fallen: false,
          isCollapseStrip: true
        });
      }
    } else {
      for (let bx = xStart + 20, idx = 0; bx + 185 <= xEnd; bx += 225, idx++) {
        const py = groundY - 108 - (idx % 2) * 18;
        platforms.push({
          x: bx,
          y: py,
          baseY: py,
          prevY: py,
          w: 185,
          h: 36,
          kind: 'crumble',
          tileIdx: idx % 4,
          conveyorSpeed: 0,
          bobAmp: 0,
          bobSpeed: 0,
          bobPhase: 0,
          crumbleTimer: 0,
          fallen: false,
          isCollapseStrip: true
        });
      }
    }

    setPieces.push({
      kind: 'collapsing_bridge',
      title: '⚠️ COLLAPSING OVERPASS!',
      xStart,
      xEnd,
      triggered: false,
      crumbleX: xStart
    });
  }

  // Saga 3 Grid Blackout Corridor (Lv 11, 13, 14)
  if (cfg.saga === 3 && (lv === 11 || lv === 13 || lv === 14)) {
    const xStart = Math.round(cfg.length * 0.42);
    const xEnd = xStart + 920;
    setPieces.push({
      kind: 'blackout_zone',
      title: '🔦 GRID BLACKOUT CORRIDOR',
      xStart,
      xEnd
    });
  }

  // Saga 4 Zero-G Rift Anomaly (Lv 16, 17, 19)
  if (cfg.saga === 4 && (lv === 16 || lv === 17 || lv === 19)) {
    const xStart = Math.round(cfg.length * 0.44);
    const xEnd = xStart + 960;
    setPieces.push({
      kind: 'low_grav_pocket',
      title: '🌀 ZERO-G RIFT ANOMALY',
      xStart,
      xEnd,
      gravMult: 0.44
    });
  }

  return setPieces;
}

export function generateLevelEntities(cfg, groundY) {
  if (cfg.isBossRush) return generateBossRushEntities(cfg, groundY);
  if (cfg.isEndless) return generateEndlessEntities(cfg, groundY);
  if (cfg.isCustom && Array.isArray(cfg.customItems)) return generateCustomLevelEntities(cfg, groundY);

  const platforms = [];
  const hazards = [];
  const enemies = [];
  const pickups = [];
  let boss = null;

  const setPieceBand = getSetPieceBand(cfg);

  let gx = 0;
  let segIdx = 0;
  while (gx < cfg.length + 600) {
    const segW = 420 + ((segIdx * 97) % 240);

    // Saga 3 Robot Factory / Assembly Line Conveyor Belts on ground segments
    const isConveyorGround =
      cfg.saga === 3 &&
      segIdx > 0 &&
      gx < cfg.length - 500 &&
      (cfg.lv === 13 || cfg.lv === 14 ? segIdx % 2 === 1 : segIdx % 3 === 2);

    platforms.push({
      x: gx,
      y: groundY,
      w: segW,
      h: 110,
      kind: isConveyorGround ? 'conveyor' : 'ground',
      conveyorSpeed: isConveyorGround ? (segIdx % 4 === 1 ? -140 : 155) : 0,
      tileIdx: segIdx % 4
    });

    // Mid-level elevated platforms (skip overlap with hand-crafted signature set-piece bands)
    const platX = gx + 90;
    const inSetPieceBand = setPieceBand && platX + 220 > setPieceBand.start && platX < setPieceBand.end;
    if (segIdx > 0 && segIdx % 2 === 1 && !inSetPieceBand) {
      const py = groundY - 134 - ((segIdx * 37) % 48);
      let platKind = 'plat';
      let bobAmp = 0;
      let bobSpeed = 0;
      let bobPhase = 0;
      let conveyorSpeed = 0;

      if (cfg.saga === 2 && cfg.lv === 8) {
        platKind = 'crumble';
      } else if (cfg.saga === 2 && cfg.lv === 9) {
        platKind = 'raft';
      } else if (cfg.saga === 3 && (cfg.lv === 13 || cfg.lv === 14)) {
        platKind = 'conveyor';
        conveyorSpeed = segIdx % 4 === 1 ? 130 : -120;
      } else if (cfg.saga === 4) {
        // Floating Obsidian Monoliths (bobbing vertically across Saga 4)
        platKind = 'monolith';
        bobAmp = cfg.lv === 17 ? 46 : 32;
        bobSpeed = 1.6 + (segIdx % 3) * 0.45;
        bobPhase = segIdx * 1.15;
      }

      platforms.push({
        x: platX,
        y: py,
        baseY: py,
        w: 220,
        h: 38,
        kind: platKind,
        tileIdx: segIdx % 4,
        conveyorSpeed,
        bobAmp,
        bobSpeed,
        bobPhase,
        prevY: py,
        crumbleTimer: 0,
        fallen: false
      });

      // Medkit or Energy Cell on elevated platform
      pickups.push({
        x: gx + 200,
        y: py,
        baseY: py,
        bobAmp,
        bobSpeed,
        bobPhase,
        w: 44,
        h: 38,
        kind: segIdx % 4 === 1 ? 'medkit' : 'cell',
        collected: false
      });
    }

    // Orange checkpoint flag halfway through
    if (Math.abs(gx - cfg.length * 0.5) < 350 && !pickups.some(p => p.kind === 'flag')) {
      pickups.push({ x: gx + 160, y: groundY, w: 46, h: 74, kind: 'flag', collected: false });
    }

    // Hazards & Enemies
    if (segIdx > 0 && gx < cfg.length - 450) {
      if (segIdx % 2 === 0) {
        if (cfg.saga === 3) {
          // Saga 3 unique hazards: Timed Laser Gates & Overhead Factory Crushers
          const useCrusher = (cfg.lv === 13 || cfg.lv === 14) && segIdx % 4 === 0;
          if (useCrusher) {
            hazards.push({
              x: gx + 235,
              y: groundY - 228,
              baseY: groundY - 228,
              slamY: groundY - 28,
              w: 80,
              h: 108,
              kind: 'crusher',
              cyclePeriod: 2.8,
              phase: (segIdx * 0.7) % 2.8,
              spriteIdx: 5
            });
          } else {
            hazards.push({
              x: gx + 225,
              y: groundY,
              w: 68,
              h: 138,
              kind: 'laser_gate',
              cyclePeriod: 3.0,
              activeWindow: 1.45,
              phase: (segIdx * 0.85) % 3.0,
              active: true,
              warning: false,
              spriteIdx: 3
            });
          }
        } else if (cfg.saga === 2 && segIdx % 4 === 0) {
          // Saga 2 sparking downed utility pole, transformer drum & live whipping power lines
          hazards.push({
            x: gx + 235,
            y: groundY,
            w: 138,
            h: 78,
            kind: 'downed_pole',
            cyclePeriod: 2.6,
            activeWindow: 1.15,
            phase: (segIdx * 0.65) % 2.6,
            active: false,
            warning: false
          });
        } else if (cfg.saga === 2) {
          // Saga 2 bursting hydrant launch boost
          hazards.push({
            x: gx + 220,
            y: groundY,
            w: 64,
            h: 52,
            kind: 'hydrant',
            spriteIdx: segIdx % 4
          });
        } else {
          // Saga 1 & Saga 4 destructible barricades / crates (shootable cover!)
          const obsIdx = Math.floor(segIdx / 2) % 2;
          const propKind = obsIdx === 1 ? 'crate' : 'barricade';
          hazards.push(makeObstacleHazard(gx + 220, groundY, cfg.saga, obsIdx, propKind));
        }
      } else {
        // Odd segments: place destructible abandoned cars (Saga 2 obsIdx === 3), barricades & factory crates
        if (cfg.saga === 2 && segIdx % 4 === 1) {
          hazards.push(makeObstacleHazard(gx + 255, groundY, 2, 3, 'car'));
        } else if (cfg.saga === 2 && segIdx % 4 === 3) {
          hazards.push(makeObstacleHazard(gx + 255, groundY, 2, 1, 'barricade'));
        } else if (cfg.saga === 3) {
          const obsIdx = segIdx % 4 === 1 ? 1 : 0;
          hazards.push(makeObstacleHazard(gx + 215, groundY, 3, obsIdx, obsIdx === 1 ? 'crate' : 'barricade'));
        }
      }

      // Saga 1: UFO tractor-beam lift zones that float heroes up to elevated platforms
      if (cfg.saga === 1 && cfg.lv >= 2 && segIdx % 4 === 3) {
        hazards.push({ x: gx + 52, y: groundY, w: 92, h: 275, kind: 'lift_beam' });
      }
      // Saga 2: superstorm lightning strikes with ground telegraph warnings (Lv 5, 6 & 10)
      if (cfg.saga === 2 && (cfg.lv === 5 || cfg.lv === 6 || cfg.lv === 10) && segIdx % 2 === 0) {
        hazards.push({
          x: gx + 365,
          y: groundY,
          w: 76,
          h: 48,
          kind: 'lightning',
          cyclePeriod: 3.4,
          phase: (segIdx * 0.9) % 3.4,
          active: false,
          warning: false
        });
      }
      // Saga 3: destructible Tesla coil turrets (all AI Uprising levels except the conveyor-heavy Lv 13)
      if (cfg.saga === 3 && cfg.lv !== 13 && segIdx % 4 === 1) {
        hazards.push({ x: gx + 365, y: groundY, w: 56, h: 118, kind: 'tesla', hp: 90, fireCd: 1.2 + (segIdx % 3) * 0.6 });
      }
      // Saga 4: floating dimensional portal hazards (Lv 16, 18 & 20)
      if (cfg.saga === 4 && cfg.lv !== 17 && cfg.lv !== 19 && segIdx % 4 === 2) {
        hazards.push({ x: gx + 120, y: groundY - 132, w: 84, h: 84, r: 38, kind: 'portal' });
      }

      // Smooth difficulty-ramped enemy squad per segment (Balance #2)
      const lvNum = Number(cfg.lv) || 1;
      const enemySoftCap =
        lvNum <= 2 ? 12 :
        lvNum <= 4 ? 16 :
        cfg.saga === 2 ? 18 :
        24;
      const desiredPerSeg =
        lvNum <= 2 ? 2 :
        lvNum <= 4 ? (segIdx % 2 === 0 ? 3 : 2) :
        cfg.saga === 2 ? (segIdx % 3 === 0 ? 3 : 2) :
        3;
      const squadSlots = [
        { offsetX: Math.round(segW * 0.24), flyerBias: false, dirSign: -1, altOffset: 0 },
        { offsetX: Math.round(segW * 0.56), flyerBias: (segIdx % 2 === 0), dirSign: 1, altOffset: -24 },
        { offsetX: Math.round(segW * 0.86), flyerBias: (segIdx % 3 === 1), dirSign: -1, altOffset: 12 }
      ];
      for (let slot = 0; slot < Math.min(desiredPerSeg, squadSlots.length); slot++) {
        if (enemies.length >= enemySoftCap) break;
        const sDef = squadSlots[slot];
        const isFlyer = sDef.flyerBias;
        const isBoulder = cfg.saga === 2 && !isFlyer && slot === 1 && segIdx % 3 === 2;
        const isCrashAlien = cfg.saga === 2 && !isBoulder;
        // Perspective-calibrated adversary sizes (~19 px/ft at 720p): aliens 92px (~106px sprite), robots/brutes 86px (~99px), boulders 72px
        const eSize = cfg.saga === 1 || isCrashAlien ? 92 : isBoulder ? 72 : 86;
        const flyBaseY = groundY - 185 + sDef.altOffset;
        const spriteIdx = isBoulder
          ? 2
          : cfg.saga === 2 && !isFlyer
            ? (segIdx + slot) % 2
            : (segIdx * 3 + slot) % 6;
        const speedMag = (isCrashAlien && !isFlyer ? 78 : 95) + cfg.saga * 16 + slot * 8;
        enemies.push({
          x: gx + sDef.offsetX,
          y: isFlyer ? flyBaseY + 10 : groundY,
          w: eSize,
          h: eSize,
          vx: speedMag * sDef.dirSign,
          flying: isFlyer,
          isBoulder,
          isCrashAlien,
          baseY: flyBaseY,
          hp: 30 + cfg.saga * 15,
          maxHp: 30 + cfg.saga * 15,
          spriteIdx,
          shootCd: 1.25 + ((segIdx + slot) % 4) * 0.45
        });
      }
    }

    // Add gap between segments after intro
    const gap = segIdx > 1 && segIdx % 3 === 0 && gx < cfg.length - 600 ? 115 : 0;
    if (gap > 0) {
      hazards.push({ x: gx + segW + 8, y: groundY + 12, w: gap - 16, h: 46, kind: 'fissure' });
    }
    gx += segW + gap;
    segIdx++;
  }

  // Hand-crafted signature set-pieces (#5)
  addSignatureSetPiece(cfg, groundY, platforms, hazards, pickups);

  // 3 Hidden Golden Bone / Family Photo Collectibles per campaign level (#4)
  addHiddenCollectibles(cfg, groundY, platforms, pickups);

  // Hidden Golden Bonus Warp Portal on select campaign stages (#7)
  addBonusWarpPortal(cfg, groundY, platforms, hazards);

  // Tactical Specialist Enemies: Riot Bots, Laser Snipers & Repair Drones (#2)
  assignSpecialistEnemies(cfg, groundY, enemies);

  // Interactive Power Relay Switches, Suspended Trap Crates & Energy Drawbridges (#3)
  addStageSwitchesAndTraps(cfg, groundY, platforms, hazards, enemies);

  // Mid-Level Elite Mini-Boss Ambushes (#6 — Lv 3, 8, 14, 18)
  addEliteMiniBosses(cfg, groundY, platforms, enemies);

  // Rescuable Maple Street Neighbors & Lost Pets (#7 — 2 pods per campaign level)
  addRescuePods(cfg, groundY, platforms, hazards);

  // Wave 7: Hero-specific secret route obstacles & Multi-path High Road
  addHeroRouteObstacles(cfg, groundY, platforms, hazards, pickups);
  addHighRoadPath(cfg, groundY, platforms, pickups);

  // Wave 7 Balance #6: Chaser Speed-Boost Pads on Lv 7 & Lv 9
  addChaserSpeedPads(cfg, groundY, platforms, hazards);

  // Wave 8 Gameplay #7: Interactive Traversal Toys (Ziplines, Launch Pads, Twin Rift Mirrors)
  addTraversalToys(cfg, groundY, platforms, hazards);

  // Wave 8 Gameplay #9: Kickable & Throwable World Props
  const kickProps = buildCampaignKickProps(cfg, groundY, platforms, hazards);

  // Wave 8 Gameplay #10: Playable Cinematic Micro-Set-Pieces
  const setPieces = buildSetPieces(cfg, groundY, platforms);

  // End-of-stage Boss if applicable (+30% stronger HP + 3-move boss attack sequencer)
  if (cfg.boss) {
    addBossArenaProps(cfg, groundY, hazards);
    const isAnimatedBoss = cfg.saga === 1 || cfg.saga === 2 || cfg.saga === 3 || cfg.saga === 4;
    const baseHp = Math.round((260 + cfg.saga * 90) * 1.3);
    const bossW = cfg.saga === 1 ? 228 : cfg.saga === 2 ? 220 : cfg.saga === 3 ? 196 : 210;
    const bossH = cfg.saga === 1 ? 162 : cfg.saga === 2 ? 196 : cfg.saga === 3 ? 186 : 224;
    const baseY = cfg.saga === 1 ? groundY - 224 : cfg.saga === 2 ? groundY - 208 : cfg.saga === 3 ? groundY - 206 : groundY - 216;
    boss = {
      name: cfg.bossName,
      saga: cfg.saga,
      x: cfg.length - 180,
      y: baseY,
      baseY,
      w: bossW,
      h: bossH,
      hp: baseHp,
      maxHp: baseHp,
      dir: -1,
      facing: -1,
      vx: 0,
      vy: 0,
      tilt: 0,
      turnSquash: 0,
      cableSway: 0,
      trail: [],
      isAnimatedBoss,
      shootTimer: 1.2,
      phase: 1,
      riftAngle: 0,
      moveIdx: 0,
      movePhase: 'idle',
      moveTimer: 1.0,
      moveName: '',
      yOffset: 0,
      zones: [],
      subParts: buildBossSubParts(cfg.saga),
      armorBroken: false
    };
  }

  // Wave 7 Gameplay #10: Mid-Stage Mini-Objective metadata
  const miniObjective = {
    kind: cfg.saga % 2 === 1 ? 'hack_relays' : 'defend_zone',
    triggerX: Math.round(cfg.length * 0.48),
    duration: 10,
    targetCount: 2,
    title: cfg.saga % 2 === 1 ? 'HACK 2 POWER RELAYS!' : 'HOLD THE RESCUE ZONE!',
    rewardScore: 450,
    rewardOd: 25
  };

  return { platforms, hazards, enemies, pickups, boss, miniObjective, setPieces, kickProps };
}

/* =========================================================================
   LOCALSTORAGE SAVE PROGRESS, PROFILES (#1), TROPHIES (#2), BESTIARY (#3),
   CUSTOM SANDBOX LEVELS (#4) & SPEEDRUN GHOSTS (#9)
   ========================================================================= */
const LEGACY_SAVE_KEY = 'family_escape_save_v1';
const ACTIVE_PROFILE_KEY = 'family_escape_active_profile_v1';
const PROFILE_NAMES_KEY = 'family_escape_profile_names_v1';
const LEADERBOARD_KEY = 'family_escape_leaderboard_v1';
const RIVALRY_KEY = 'family_escape_rivalries_v1';

const VALID_ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map(a => a.id));
const VALID_BESTIARY_IDS = new Set(BESTIARY_ENTRIES.map(b => b.id));
const VALID_MUTATOR_IDS = new Set(MUTATORS.map(m => m.id));
const VALID_BONE_CHARM_IDS = new Set(BONE_CHARMS.map(c => c.id));
const VALID_BADGE_IDS = new Set(COMIC_BADGES.map(b => b.id));
const DEFAULT_BADGE_IDS = COMIC_BADGES.filter(b => b.unlockType === 'default').map(b => b.id);
const VALID_BOSS_RUSH_MEDAL_IDS = new Set(BOSS_RUSH_MEDALS.map(m => m.id));
const BOSS_RUSH_MEDAL_ORDER = ['bronze', 'silver', 'gold', 's_rank'];
const ENDLESS_MILESTONE_WAVES = [5, 10, 15, 20];
const STYLE_RANK_ORDER = new Map(STYLE_RANKS.map((r, idx) => [r.id, idx]));
const EX_SAGA_BOSS_KEYS = ['4', '10', '15', '20'];
const VALID_EX_BOSS_KEYS = new Set([...EX_SAGA_BOSS_KEYS, 'boss_rush']);

export const DEFAULT_SETTINGS = {
  musicVolume: 0.8,
  sfxVolume: 0.9,
  musicMode: 'ost',
  voiceMode: 'studio',
  screenShake: true,
  haptics: true,
  unlockAll: false,
  difficulty: 'family',
  coopEnabled: false,
  p2HeroId: 'shep',
  checkpointRespawn: true,
  showGhost: false,
  exBossMode: false,
  precisionAim: false,
  precisionAimV2: true,
  activeMutators: [],
  keybinds: {
    jump: 'Space',
    attack: 'KeyJ',
    special: 'KeyE',
    swap: 'KeyQ',
    ultimate: 'KeyF'
  }
};

const DEFAULT_UPGRADES = {
  od_turbo: 0,
  shield_amp: 0,
  rapid_fire: 0,
  iron_heart: 0,
  magnet_pulse: 0
};

const DEFAULT_SKINS = {
  cody: 'default',
  megan: 'default',
  shep: 'default',
  scooby: 'default',
  brigitte: 'default',
  charlie: 'default'
};

const DEFAULT_HERO_XP = {
  cody: 0,
  megan: 0,
  shep: 0,
  scooby: 0,
  brigitte: 0,
  charlie: 0
};

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch (_) {
    return null;
  }
}

function normalizeProfileId(profileId) {
  return FAMILY_PROFILES.some(p => p.id === profileId) ? profileId : 'cody';
}

function getProfileSaveKey(profileId) {
  return `${LEGACY_SAVE_KEY}_${normalizeProfileId(profileId)}`;
}

function ensureLegacyMigration(storage) {
  if (!storage) return;
  try {
    const codyKey = getProfileSaveKey('cody');
    if (storage.getItem(codyKey) == null) {
      const legacy = storage.getItem(LEGACY_SAVE_KEY);
      if (legacy != null) {
        storage.setItem(codyKey, legacy);
      }
    }
  } catch (_) {}
}

export function getActiveProfileId() {
  try {
    const storage = getStorage();
    ensureLegacyMigration(storage);
    const stored = storage?.getItem(ACTIVE_PROFILE_KEY);
    return normalizeProfileId(stored || 'cody');
  } catch (_) {
    return 'cody';
  }
}

export function setActiveProfile(profileId) {
  const id = normalizeProfileId(profileId);
  try {
    const storage = getStorage();
    ensureLegacyMigration(storage);
    storage?.setItem(ACTIVE_PROFILE_KEY, id);
  } catch (_) {}
  return loadProgressForProfile(id);
}

function readProfileNames() {
  try {
    const raw = getStorage()?.getItem(PROFILE_NAMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

export function getProfileMeta(profileId = null) {
  const id = normalizeProfileId(profileId || getActiveProfileId());
  const base = FAMILY_PROFILES.find(p => p.id === id) || FAMILY_PROFILES[0];
  const names = readProfileNames();
  const customName = typeof names[id] === 'string' && names[id].trim() ? names[id].trim() : null;
  return {
    id: base.id,
    name: customName || base.defaultName,
    defaultName: base.defaultName,
    icon: base.icon,
    color: base.color,
    defaultHero: base.defaultHero
  };
}

export function renameProfile(profileId, newName) {
  const id = normalizeProfileId(profileId);
  const base = FAMILY_PROFILES.find(p => p.id === id) || FAMILY_PROFILES[0];
  const cleaned = String(newName ?? '').trim().slice(0, 18);
  try {
    const names = readProfileNames();
    if (cleaned) {
      names[id] = cleaned;
    } else {
      delete names[id];
    }
    getStorage()?.setItem(PROFILE_NAMES_KEY, JSON.stringify(names));
  } catch (_) {}
  return {
    ...getProfileMeta(id),
    name: cleaned || base.defaultName
  };
}

function cleanSettings(raw) {
  const s = {
    ...DEFAULT_SETTINGS,
    keybinds: { ...DEFAULT_SETTINGS.keybinds }
  };
  if (raw && typeof raw === 'object') {
    if (Number.isFinite(Number(raw.musicVolume))) s.musicVolume = Math.max(0, Math.min(1, Number(raw.musicVolume)));
    if (Number.isFinite(Number(raw.sfxVolume))) s.sfxVolume = Math.max(0, Math.min(1, Number(raw.sfxVolume)));
    s.musicMode = raw.musicMode === 'chiptune' ? 'chiptune' : 'ost';
    s.voiceMode = raw.voiceMode === 'blips' ? 'blips' : 'studio';
    if (typeof raw.screenShake === 'boolean') s.screenShake = raw.screenShake;
    if (typeof raw.haptics === 'boolean') s.haptics = raw.haptics;
    if (typeof raw.unlockAll === 'boolean') s.unlockAll = raw.unlockAll;
    if (typeof raw.difficulty === 'string' && Object.prototype.hasOwnProperty.call(DIFFICULTY_MODES, raw.difficulty)) {
      s.difficulty = raw.difficulty;
    }
    if (typeof raw.coopEnabled === 'boolean') s.coopEnabled = raw.coopEnabled;
    if (typeof raw.p2HeroId === 'string' && HEROES.some(h => h.id === raw.p2HeroId)) {
      s.p2HeroId = raw.p2HeroId;
    }
    if (typeof raw.checkpointRespawn === 'boolean') s.checkpointRespawn = raw.checkpointRespawn;
    if (typeof raw.showGhost === 'boolean') s.showGhost = raw.showGhost;
    if (typeof raw.exBossMode === 'boolean') s.exBossMode = raw.exBossMode;
    if (raw.precisionAimV2 === true && typeof raw.precisionAim === 'boolean') {
      s.precisionAim = raw.precisionAim;
    } else {
      s.precisionAim = false;
    }
    s.precisionAimV2 = true;
    if (Array.isArray(raw.activeMutators)) {
      s.activeMutators = [...new Set(raw.activeMutators.filter(id => VALID_MUTATOR_IDS.has(id)))];
    }
    if (raw.keybinds && typeof raw.keybinds === 'object') {
      for (const action of Object.keys(DEFAULT_SETTINGS.keybinds)) {
        const code = raw.keybinds[action];
        if (typeof code === 'string' && code.trim()) {
          s.keybinds[action] = code.trim();
        }
      }
    }
  }
  return s;
}

function cleanUpgrades(raw) {
  const out = { ...DEFAULT_UPGRADES };
  if (raw && typeof raw === 'object') {
    for (const id of Object.keys(DEFAULT_UPGRADES)) {
      const val = Number(raw[id]);
      if (Number.isFinite(val)) {
        out[id] = Math.max(0, Math.min(3, Math.round(val)));
      }
    }
  }
  return out;
}

function cleanSkins(raw) {
  const out = { ...DEFAULT_SKINS };
  if (raw && typeof raw === 'object') {
    for (const heroId of Object.keys(DEFAULT_SKINS)) {
      const skinId = raw[heroId];
      if (typeof skinId === 'string' && HERO_SKINS[heroId]?.some(sk => sk.id === skinId)) {
        out[heroId] = skinId;
      }
    }
  }
  return out;
}

function cleanHeroXp(raw) {
  const out = { ...DEFAULT_HERO_XP };
  if (raw && typeof raw === 'object') {
    for (const heroId of Object.keys(DEFAULT_HERO_XP)) {
      const val = Number(raw[heroId]);
      if (Number.isFinite(val)) {
        out[heroId] = Math.max(0, Math.round(val));
      }
    }
  }
  return out;
}

function cleanAchievements(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([id, ts]) => {
      const n = Number(ts);
      if (VALID_ACHIEVEMENT_IDS.has(id) && Number.isFinite(n) && n > 0) {
        out[id] = Math.round(n);
      }
    });
  }
  return out;
}

function cleanBestiary(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([id, rec]) => {
      if (!VALID_BESTIARY_IDS.has(id) || !rec || typeof rec !== 'object') return;
      const defeated = Math.max(0, Math.round(Number(rec.defeated) || 0));
      const seen = Math.max(defeated, Math.max(0, Math.round(Number(rec.seen) || 0)));
      if (seen > 0 || defeated > 0) {
        out[id] = { seen, defeated };
      }
    });
  }
  return out;
}

function compactGhostSamples(samples, maxPoints = 160) {
  if (!Array.isArray(samples) || samples.length === 0) return [];
  const valid = [];
  for (const pt of samples) {
    if (!pt || typeof pt !== 'object') continue;
    const t = Number(pt.t);
    const x = Number(pt.x);
    const y = Number(pt.y);
    if (!Number.isFinite(t) || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    const h = HEROES.some(hero => hero.id === pt.h) ? pt.h : 'cody';
    valid.push({
      t: Math.round(Math.max(0, t) * 100) / 100,
      x: Math.round(x),
      y: Math.round(y),
      h
    });
  }
  if (valid.length <= maxPoints) return valid;
  const out = [];
  const lastIdx = valid.length - 1;
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.round((i * lastIdx) / (maxPoints - 1));
    out.push(valid[idx]);
  }
  return out;
}

function cleanSplits(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map(v => Number(v))
      .filter(v => Number.isFinite(v) && v >= 0)
      .map(v => Math.round(v * 100) / 100)
      .slice(0, 12);
  }
  if (raw && typeof raw === 'object') {
    const out = {};
    Object.entries(raw).forEach(([k, v]) => {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) {
        out[String(k).slice(0, 24)] = Math.round(n * 100) / 100;
      }
    });
    return out;
  }
  return {};
}

function cleanSpeedrunGhosts(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, g]) => {
      const lv = Number(k);
      if (!(lv >= 1 && lv <= 20) || !g || typeof g !== 'object') return;
      const timeSec = Number(g.timeSec);
      if (!Number.isFinite(timeSec) || timeSec <= 0) return;
      out[lv] = {
        timeSec: Math.round(timeSec * 100) / 100,
        splits: cleanSplits(g.splits),
        samples: compactGhostSamples(g.samples, 160)
      };
    });
  }
  return out;
}

function sanitizeCustomItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = raw.type || raw.kind;
  if (!VALID_SANDBOX_TYPES.has(type)) return null;
  const x = Math.max(120, Math.min(4600, Math.round(Number(raw.x) || 0)));
  const dy = Math.max(0, Math.min(360, Math.round(Number(raw.dy) || 0)));
  return { type, x, dy };
}

function sanitizeCustomLevelDef(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const saga = Math.max(1, Math.min(4, Math.round(Number(raw.saga) || 1)));
  const name = String(raw.name || 'Maple Street Custom').trim().slice(0, 36) || 'Maple Street Custom';
  const length = Math.max(2400, Math.min(4800, Math.round(Number(raw.length) || 3200)));
  const items = Array.isArray(raw.items)
    ? raw.items.map(sanitizeCustomItem).filter(Boolean).slice(0, 120)
    : [];
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 48)
      : `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name,
    saga,
    length,
    items,
    updatedAt: Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0 ? Math.round(Number(raw.updatedAt)) : Date.now()
  };
}

function cleanCustomLevels(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    const clean = sanitizeCustomLevelDef(entry);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    out.push(clean);
    if (out.length >= 20) break;
  }
  return out;
}

function cleanExBossClears(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      const key = String(k);
      if (VALID_EX_BOSS_KEYS.has(key) && Boolean(v)) {
        out[key] = true;
      }
    });
  }
  return out;
}

function cleanLevelRescues(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      const lv = Number(k);
      const cnt = Math.max(0, Math.round(Number(v) || 0));
      if (lv >= 1 && lv <= 20 && cnt > 0) out[lv] = cnt;
    });
  }
  return out;
}

function normalizeStyleRank(rank) {
  if (typeof rank !== 'string') return null;
  const upper = rank.trim().toUpperCase();
  return STYLE_RANK_ORDER.has(upper) ? upper : null;
}

function cleanLevelBestStyle(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      const lv = Number(k);
      const rank = normalizeStyleRank(v);
      if (lv >= 1 && lv <= 20 && rank) {
        out[lv] = rank;
      }
    });
  }
  return out;
}

function cleanStringList(raw, validSet, maxLen = 64) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (typeof item === 'string' && validSet.has(item) && !out.includes(item)) {
      out.push(item);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function cleanNumberMap(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      const key = String(k).trim();
      const num = Math.max(0, Math.round(Number(v) || 0));
      if (key && num > 0) out[key] = num;
    });
  }
  return out;
}

function cleanBoolMap(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      const key = String(k).trim();
      if (key && v) out[key] = typeof v === 'number' && v > 0 ? Math.round(v) : true;
    });
  }
  return out;
}

function cleanEndlessMilestones(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(ENDLESS_MILESTONE_WAVES);
  const out = [];
  for (const v of raw) {
    const n = Math.round(Number(v) || 0);
    if (valid.has(n) && !out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

function cleanDailyCompleted(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v) return;
      if (typeof v === 'object') {
        out[k] = {
          score: Math.max(0, Math.round(Number(v.score) || 0)),
          timeSec: v.timeSec != null && Number.isFinite(Number(v.timeSec)) ? Math.round(Number(v.timeSec) * 100) / 100 : null,
          ts: Number.isFinite(Number(v.ts)) ? Math.round(Number(v.ts)) : Date.now()
        };
      } else {
        out[k] = { score: 0, timeSec: null, ts: Date.now() };
      }
    });
  }
  return out;
}

function loadProgressForProfile(profileId) {
  const id = normalizeProfileId(profileId);
  const profileBase = FAMILY_PROFILES.find(p => p.id === id) || FAMILY_PROFILES[0];
  const defaults = {
    highestLevel: 1,
    lastLevel: 1,
    bestScore: 0,
    selectedHeroId: profileBase.defaultHero || 'cody',
    completedGame: false,
    levelStars: {},
    levelScores: {},
    levelCollectibles: {},
    levelBestStyle: {},
    upgrades: { ...DEFAULT_UPGRADES },
    selectedSkins: { ...DEFAULT_SKINS },
    heroXp: { ...DEFAULT_HERO_XP },
    bossRushBestTime: null,
    bestBossRushMedal: null,
    bossRushBonusStars: 0,
    endlessBestScore: 0,
    endlessBestWave: 0,
    endlessMilestones: [],
    endlessBonusStars: 0,
    achievements: {},
    bestiary: {},
    speedrunGhosts: {},
    customLevels: [],
    exBossClears: {},
    totalRescues: 0,
    levelRescues: {},
    boughtCharms: [],
    equippedCharms: [],
    unlockedBadges: [...DEFAULT_BADGE_IDS],
    equippedBadges: [],
    skinFeats: {},
    diffBossStars: {},
    questProgress: {},
    claimedQuests: {},
    dailyCompleted: {},
    dailyBonusStars: 0,
    winStreak: 0,
    settings: cleanSettings(null)
  };
  try {
    const storage = getStorage();
    ensureLegacyMigration(storage);
    const raw = storage?.getItem(getProfileSaveKey(id));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);

    const cleanStars = {};
    if (parsed.levelStars && typeof parsed.levelStars === 'object') {
      Object.entries(parsed.levelStars).forEach(([k, v]) => {
        const lv = Number(k);
        const st = Number(v);
        if (lv >= 1 && lv <= 20 && st >= 1 && st <= 3) {
          cleanStars[lv] = Math.round(st);
        }
      });
    }

    const cleanScores = {};
    if (parsed.levelScores && typeof parsed.levelScores === 'object') {
      Object.entries(parsed.levelScores).forEach(([k, v]) => {
        const lv = Number(k);
        const sc = Math.round(Number(v) || 0);
        if (lv >= 1 && lv <= 20 && sc > 0) cleanScores[lv] = sc;
      });
    }

    const cleanCollectibles = {};
    if (parsed.levelCollectibles && typeof parsed.levelCollectibles === 'object') {
      Object.entries(parsed.levelCollectibles).forEach(([k, v]) => {
        const lv = Number(k);
        const cnt = Math.max(0, Math.min(3, Math.round(Number(v) || 0)));
        if (lv >= 1 && lv <= 20 && cnt > 0) cleanCollectibles[lv] = cnt;
      });
    }

    const rawBrTime = Number(parsed.bossRushBestTime);
    const bossRushBestTime =
      parsed.bossRushBestTime != null && Number.isFinite(rawBrTime) && rawBrTime > 0
        ? Math.round(rawBrTime * 100) / 100
        : null;

    const boughtCharms = cleanStringList(parsed.boughtCharms, VALID_BONE_CHARM_IDS, BONE_CHARMS.length);
    const equippedCharms = cleanStringList(parsed.equippedCharms, VALID_BONE_CHARM_IDS, 3).filter(c => boughtCharms.includes(c));
    const parsedBadges = cleanStringList(parsed.unlockedBadges, VALID_BADGE_IDS, COMIC_BADGES.length);
    const unlockedBadges = [...new Set([...DEFAULT_BADGE_IDS, ...parsedBadges])];
    const equippedBadges = cleanStringList(parsed.equippedBadges, VALID_BADGE_IDS, 2).filter(b => unlockedBadges.includes(b));
    const bestBossRushMedal = VALID_BOSS_RUSH_MEDAL_IDS.has(parsed.bestBossRushMedal) ? parsed.bestBossRushMedal : null;

    return {
      highestLevel: Math.max(1, Math.min(20, Number(parsed.highestLevel) || 1)),
      lastLevel: Math.max(1, Math.min(20, Number(parsed.lastLevel) || 1)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      selectedHeroId: HEROES.some(h => h.id === parsed.selectedHeroId)
        ? parsed.selectedHeroId
        : (profileBase.defaultHero || 'cody'),
      completedGame: Boolean(parsed.completedGame),
      levelStars: cleanStars,
      levelScores: cleanScores,
      levelCollectibles: cleanCollectibles,
      levelBestStyle: cleanLevelBestStyle(parsed.levelBestStyle),
      upgrades: cleanUpgrades(parsed.upgrades),
      selectedSkins: cleanSkins(parsed.selectedSkins),
      heroXp: cleanHeroXp(parsed.heroXp),
      bossRushBestTime,
      bestBossRushMedal,
      bossRushBonusStars: Math.max(0, Math.round(Number(parsed.bossRushBonusStars) || 0)),
      endlessBestScore: Math.max(0, Math.round(Number(parsed.endlessBestScore) || 0)),
      endlessBestWave: Math.max(0, Math.round(Number(parsed.endlessBestWave) || 0)),
      endlessMilestones: cleanEndlessMilestones(parsed.endlessMilestones),
      endlessBonusStars: Math.max(0, Math.round(Number(parsed.endlessBonusStars) || 0)),
      achievements: cleanAchievements(parsed.achievements),
      bestiary: cleanBestiary(parsed.bestiary),
      speedrunGhosts: cleanSpeedrunGhosts(parsed.speedrunGhosts),
      customLevels: cleanCustomLevels(parsed.customLevels),
      exBossClears: cleanExBossClears(parsed.exBossClears),
      totalRescues: Math.max(0, Math.round(Number(parsed.totalRescues) || 0)),
      levelRescues: cleanLevelRescues(parsed.levelRescues),
      boughtCharms,
      equippedCharms,
      unlockedBadges,
      equippedBadges,
      skinFeats: cleanBoolMap(parsed.skinFeats),
      diffBossStars: cleanBoolMap(parsed.diffBossStars),
      questProgress: cleanNumberMap(parsed.questProgress),
      claimedQuests: cleanBoolMap(parsed.claimedQuests),
      dailyCompleted: cleanDailyCompleted(parsed.dailyCompleted),
      dailyBonusStars: Math.max(0, Math.round(Number(parsed.dailyBonusStars) || 0)),
      winStreak: Math.max(0, Math.round(Number(parsed.winStreak) || 0)),
      settings: cleanSettings(parsed.settings)
    };
  } catch (_) {
    return defaults;
  }
}

export function loadProgress() {
  return loadProgressForProfile(getActiveProfileId());
}

export function saveProgress(patch = {}) {
  const activeId = getActiveProfileId();
  try {
    const cur = loadProgressForProfile(activeId);

    const mergedStars = { ...cur.levelStars };
    if (patch.levelStars && typeof patch.levelStars === 'object') {
      Object.entries(patch.levelStars).forEach(([k, v]) => {
        const lv = Number(k);
        const st = Math.max(1, Math.min(3, Math.round(Number(v) || 0)));
        if (lv >= 1 && lv <= 20 && st > (mergedStars[lv] || 0)) {
          mergedStars[lv] = st;
        }
      });
    }

    const mergedScores = { ...cur.levelScores };
    if (patch.levelScores && typeof patch.levelScores === 'object') {
      Object.entries(patch.levelScores).forEach(([k, v]) => {
        const lv = Number(k);
        const sc = Math.round(Number(v) || 0);
        if (lv >= 1 && lv <= 20 && sc > (mergedScores[lv] || 0)) {
          mergedScores[lv] = sc;
        }
      });
    }

    const mergedCollectibles = { ...cur.levelCollectibles };
    if (patch.levelCollectibles && typeof patch.levelCollectibles === 'object') {
      Object.entries(patch.levelCollectibles).forEach(([k, v]) => {
        const lv = Number(k);
        const cnt = Math.max(0, Math.min(3, Math.round(Number(v) || 0)));
        if (lv >= 1 && lv <= 20 && cnt > (mergedCollectibles[lv] || 0)) {
          mergedCollectibles[lv] = cnt;
        }
      });
    }

    const mergedBestStyle = { ...cur.levelBestStyle };
    if (patch.levelBestStyle && typeof patch.levelBestStyle === 'object') {
      Object.entries(patch.levelBestStyle).forEach(([k, v]) => {
        const lv = Number(k);
        const nextRank = normalizeStyleRank(v);
        if (!(lv >= 1 && lv <= 20) || !nextRank) return;
        const prevRank = normalizeStyleRank(mergedBestStyle[lv]);
        const prevOrder = prevRank != null ? STYLE_RANK_ORDER.get(prevRank) : -1;
        const nextOrder = STYLE_RANK_ORDER.get(nextRank);
        if (nextOrder > prevOrder) {
          mergedBestStyle[lv] = nextRank;
        }
      });
    }

    const mergedAchievements = { ...cur.achievements };
    if (patch.achievements && typeof patch.achievements === 'object') {
      Object.entries(patch.achievements).forEach(([id, ts]) => {
        const n = Number(ts);
        if (VALID_ACHIEVEMENT_IDS.has(id) && Number.isFinite(n) && n > 0 && !mergedAchievements[id]) {
          mergedAchievements[id] = Math.round(n);
        }
      });
    }

    const mergedBestiary = { ...cur.bestiary };
    if (patch.bestiary && typeof patch.bestiary === 'object') {
      Object.entries(patch.bestiary).forEach(([id, rec]) => {
        if (!VALID_BESTIARY_IDS.has(id) || !rec || typeof rec !== 'object') return;
        const prev = mergedBestiary[id] || { seen: 0, defeated: 0 };
        const defeated = Math.max(prev.defeated || 0, Math.max(0, Math.round(Number(rec.defeated) || 0)));
        const seen = Math.max(defeated, prev.seen || 0, Math.max(0, Math.round(Number(rec.seen) || 0)));
        if (seen > 0 || defeated > 0) {
          mergedBestiary[id] = { seen, defeated };
        }
      });
    }

    const mergedGhosts = { ...cur.speedrunGhosts };
    if (patch.speedrunGhosts && typeof patch.speedrunGhosts === 'object') {
      const cleanedPatchGhosts = cleanSpeedrunGhosts(patch.speedrunGhosts);
      Object.entries(cleanedPatchGhosts).forEach(([lv, g]) => {
        const prev = mergedGhosts[lv];
        if (!prev || g.timeSec < prev.timeSec) {
          mergedGhosts[lv] = g;
        }
      });
    }

    const nextCustomLevels = Array.isArray(patch.customLevels)
      ? cleanCustomLevels(patch.customLevels)
      : cur.customLevels;

    const mergedExBossClears = { ...cur.exBossClears };
    if (patch.exBossClears && typeof patch.exBossClears === 'object') {
      Object.entries(patch.exBossClears).forEach(([k, v]) => {
        const key = String(k);
        if (VALID_EX_BOSS_KEYS.has(key) && Boolean(v)) {
          mergedExBossClears[key] = true;
        }
      });
    }

    const mergedLevelRescues = { ...cur.levelRescues };
    if (patch.levelRescues && typeof patch.levelRescues === 'object') {
      Object.entries(patch.levelRescues).forEach(([k, v]) => {
        const lv = Number(k);
        const cnt = Math.max(0, Math.round(Number(v) || 0));
        if (lv >= 1 && lv <= 20 && cnt > (mergedLevelRescues[lv] || 0)) {
          mergedLevelRescues[lv] = cnt;
        }
      });
    }

    let nextTotalRescues = Math.max(0, Math.round(Number(cur.totalRescues) || 0));
    const addRescues = Math.round(Number(patch.addRescues) || 0);
    if (addRescues > 0) {
      nextTotalRescues += addRescues;
    }
    if (patch.totalRescues != null) {
      const candidate = Math.max(0, Math.round(Number(patch.totalRescues) || 0));
      nextTotalRescues = Math.max(nextTotalRescues, candidate);
    }

    let nextBossRushBestTime = cur.bossRushBestTime;
    if (patch.bossRushBestTime != null) {
      const candidate = Number(patch.bossRushBestTime);
      if (Number.isFinite(candidate) && candidate > 0) {
        const rounded = Math.round(candidate * 100) / 100;
        nextBossRushBestTime = nextBossRushBestTime == null ? rounded : Math.min(nextBossRushBestTime, rounded);
      }
    }

    const mergedHeroXp = cleanHeroXp(cur.heroXp);
    if (patch.heroXp && typeof patch.heroXp === 'object') {
      for (const heroId of Object.keys(DEFAULT_HERO_XP)) {
        const val = Number(patch.heroXp[heroId]);
        if (Number.isFinite(val)) {
          mergedHeroXp[heroId] = Math.max(mergedHeroXp[heroId], Math.max(0, Math.round(val)));
        }
      }
    }

    const mergedSettingsInput = {
      ...cur.settings,
      ...(patch.settings || {}),
      keybinds: {
        ...(cur.settings?.keybinds || DEFAULT_SETTINGS.keybinds),
        ...(patch.settings?.keybinds || {})
      }
    };

    const nextBoughtCharms = Array.isArray(patch.boughtCharms)
      ? cleanStringList(patch.boughtCharms, VALID_BONE_CHARM_IDS, BONE_CHARMS.length)
      : cur.boughtCharms;
    const rawEquippedCharms = Array.isArray(patch.equippedCharms)
      ? cleanStringList(patch.equippedCharms, VALID_BONE_CHARM_IDS, 3)
      : cur.equippedCharms;
    const nextEquippedCharms = rawEquippedCharms.filter(c => nextBoughtCharms.includes(c));

    const nextUnlockedBadgesRaw = Array.isArray(patch.unlockedBadges)
      ? cleanStringList(patch.unlockedBadges, VALID_BADGE_IDS, COMIC_BADGES.length)
      : cur.unlockedBadges;
    const nextUnlockedBadges = [...new Set([...DEFAULT_BADGE_IDS, ...nextUnlockedBadgesRaw])];
    const rawEquippedBadges = Array.isArray(patch.equippedBadges)
      ? cleanStringList(patch.equippedBadges, VALID_BADGE_IDS, 2)
      : cur.equippedBadges;
    const nextEquippedBadges = rawEquippedBadges.filter(b => nextUnlockedBadges.includes(b));

    const nextSkinFeats = { ...cur.skinFeats, ...(patch.skinFeats ? cleanBoolMap(patch.skinFeats) : {}) };
    const nextDiffBossStars = { ...cur.diffBossStars, ...(patch.diffBossStars ? cleanBoolMap(patch.diffBossStars) : {}) };
    const nextQuestProgress = { ...cur.questProgress };
    if (patch.questProgress && typeof patch.questProgress === 'object') {
      Object.entries(patch.questProgress).forEach(([k, v]) => {
        const key = String(k).trim();
        const n = Math.max(0, Math.round(Number(v) || 0));
        if (key && n > (nextQuestProgress[key] || 0)) nextQuestProgress[key] = n;
      });
    }
    const nextClaimedQuests = { ...cur.claimedQuests, ...(patch.claimedQuests ? cleanBoolMap(patch.claimedQuests) : {}) };
    const nextDailyCompleted = { ...cur.dailyCompleted, ...(patch.dailyCompleted ? cleanDailyCompleted(patch.dailyCompleted) : {}) };
    const nextEndlessMilestones = Array.isArray(patch.endlessMilestones)
      ? cleanEndlessMilestones([...cur.endlessMilestones, ...patch.endlessMilestones])
      : cur.endlessMilestones;
    const nextBestBossRushMedal = VALID_BOSS_RUSH_MEDAL_IDS.has(patch.bestBossRushMedal)
      ? (BOSS_RUSH_MEDAL_ORDER.indexOf(patch.bestBossRushMedal) > BOSS_RUSH_MEDAL_ORDER.indexOf(cur.bestBossRushMedal || '')
          ? patch.bestBossRushMedal
          : cur.bestBossRushMedal)
      : cur.bestBossRushMedal;

    const next = {
      highestLevel: Math.max(cur.highestLevel, Number(patch.highestLevel) || cur.highestLevel),
      lastLevel: patch.lastLevel ? Math.max(1, Math.min(20, Number(patch.lastLevel))) : cur.lastLevel,
      bestScore: Math.max(cur.bestScore, Number(patch.bestScore) || cur.bestScore),
      selectedHeroId: HEROES.some(h => h.id === patch.selectedHeroId) ? patch.selectedHeroId : cur.selectedHeroId,
      completedGame: Boolean(cur.completedGame || patch.completedGame),
      levelStars: mergedStars,
      levelScores: mergedScores,
      levelCollectibles: mergedCollectibles,
      levelBestStyle: mergedBestStyle,
      upgrades: cleanUpgrades({ ...cur.upgrades, ...(patch.upgrades || {}) }),
      selectedSkins: cleanSkins({ ...cur.selectedSkins, ...(patch.selectedSkins || {}) }),
      heroXp: mergedHeroXp,
      bossRushBestTime: nextBossRushBestTime,
      bestBossRushMedal: nextBestBossRushMedal,
      bossRushBonusStars: Math.max(cur.bossRushBonusStars || 0, Math.round(Number(patch.bossRushBonusStars) || 0)),
      endlessBestScore: Math.max(cur.endlessBestScore || 0, Math.round(Number(patch.endlessBestScore) || 0)),
      endlessBestWave: Math.max(cur.endlessBestWave || 0, Math.round(Number(patch.endlessBestWave) || 0)),
      endlessMilestones: nextEndlessMilestones,
      endlessBonusStars: Math.max(cur.endlessBonusStars || 0, Math.round(Number(patch.endlessBonusStars) || 0)),
      achievements: mergedAchievements,
      bestiary: mergedBestiary,
      speedrunGhosts: mergedGhosts,
      customLevels: nextCustomLevels,
      exBossClears: mergedExBossClears,
      totalRescues: nextTotalRescues,
      levelRescues: mergedLevelRescues,
      boughtCharms: nextBoughtCharms,
      equippedCharms: nextEquippedCharms,
      unlockedBadges: nextUnlockedBadges,
      equippedBadges: nextEquippedBadges,
      skinFeats: nextSkinFeats,
      diffBossStars: nextDiffBossStars,
      questProgress: nextQuestProgress,
      claimedQuests: nextClaimedQuests,
      dailyCompleted: nextDailyCompleted,
      dailyBonusStars: Math.max(cur.dailyBonusStars || 0, Math.round(Number(patch.dailyBonusStars) || 0)),
      winStreak: patch.winStreak != null ? Math.max(0, Math.round(Number(patch.winStreak) || 0)) : (cur.winStreak || 0),
      settings: cleanSettings(mergedSettingsInput)
    };
    const storage = getStorage();
    ensureLegacyMigration(storage);
    storage?.setItem(getProfileSaveKey(activeId), JSON.stringify(next));
    return next;
  } catch (_) {
    return loadProgressForProfile(activeId);
  }
}

export function getAllProfilesSummary() {
  const activeId = getActiveProfileId();
  return FAMILY_PROFILES.map(p => {
    const meta = getProfileMeta(p.id);
    const save = loadProgressForProfile(p.id);
    const totalStars = getTotalStars(save);
    const availableStars = getAvailableStars(save);
    const achievementsCount = Object.keys(save.achievements || {}).length;
    const bestiaryCount = Object.values(save.bestiary || {}).filter(b => b && (b.seen > 0 || b.defeated > 0)).length;
    const isActive = meta.id === activeId;
    return {
      ...meta,
      active: isActive,
      isActive,
      campaignStars: getCampaignStars(save),
      totalStars,
      availableStars,
      totalCollectibles: getTotalCollectibles(save),
      trophyCount: achievementsCount,
      achievementsCount,
      achievementsTotal: ACHIEVEMENTS.length,
      bestiaryCount,
      bestiaryTotal: BESTIARY_ENTRIES.length,
      highestLevel: save.highestLevel,
      lastLevel: save.lastLevel,
      bestScore: save.bestScore,
      completedGame: save.completedGame,
      selectedHeroId: save.selectedHeroId,
      bossRushBestTime: save.bossRushBestTime,
      endlessBestScore: save.endlessBestScore,
      endlessBestWave: save.endlessBestWave,
      customLevelsCount: (save.customLevels || []).length,
      exBossClearsCount: getExBossClearCount(save),
      totalRescues: save.totalRescues || 0
    };
  });
}

/* =========================================================================
   SHARED FAMILY LEADERBOARD (#1)
   ========================================================================= */
function readLeaderboardMap() {
  try {
    const raw = getStorage()?.getItem(LEADERBOARD_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

function sortLeaderboardEntries(key, entries) {
  const isTimeRanked = key === 'boss_rush' || String(key).startsWith('boss_rush');
  return entries.slice().sort((a, b) => {
    if (isTimeRanked) {
      const ta = Number.isFinite(a.timeSec) && a.timeSec > 0 ? a.timeSec : Infinity;
      const tb = Number.isFinite(b.timeSec) && b.timeSec > 0 ? b.timeSec : Infinity;
      if (ta !== tb) return ta - tb;
      return (b.score || 0) - (a.score || 0);
    }
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    if (key === 'endless' && (b.wave || 0) !== (a.wave || 0)) return (b.wave || 0) - (a.wave || 0);
    const ta = Number.isFinite(a.timeSec) && a.timeSec > 0 ? a.timeSec : Infinity;
    const tb = Number.isFinite(b.timeSec) && b.timeSec > 0 ? b.timeSec : Infinity;
    if (ta !== tb) return ta - tb;
    return (b.date || 0) - (a.date || 0);
  });
}

export function recordLeaderboardEntry({
  key = 'campaign',
  profileId = null,
  profileName = null,
  heroId = null,
  score = 0,
  timeSec = null,
  wave = null
} = {}) {
  const boardKey = String(key || 'campaign').trim().slice(0, 32) || 'campaign';
  const pid = normalizeProfileId(profileId || getActiveProfileId());
  const meta = getProfileMeta(pid);
  const resolvedName = String(profileName || meta.name).trim().slice(0, 20) || meta.name;
  const resolvedHero = HEROES.some(h => h.id === heroId) ? heroId : meta.defaultHero;
  const parsedTime = Number(timeSec);
  const parsedWave = Number(wave);
  const entry = {
    profileId: pid,
    profileName: resolvedName,
    heroId: resolvedHero,
    score: Math.max(0, Math.round(Number(score) || 0)),
    timeSec: timeSec != null && Number.isFinite(parsedTime) && parsedTime > 0 ? Math.round(parsedTime * 100) / 100 : null,
    wave: wave != null && Number.isFinite(parsedWave) && parsedWave > 0 ? Math.round(parsedWave) : null,
    date: Date.now()
  };

  try {
    const map = readLeaderboardMap();
    const existing = Array.isArray(map[boardKey]) ? map[boardKey] : [];
    const next = sortLeaderboardEntries(boardKey, [...existing, entry]).slice(0, 5);
    map[boardKey] = next;
    getStorage()?.setItem(LEADERBOARD_KEY, JSON.stringify(map));
    return next;
  } catch (_) {
    return [entry];
  }
}

export function getLeaderboard(key = null) {
  const map = readLeaderboardMap();
  if (key == null) return map;
  const boardKey = String(key).trim();
  const list = Array.isArray(map[boardKey]) ? map[boardKey] : [];
  return sortLeaderboardEntries(boardKey, list).slice(0, 5);
}

/* =========================================================================
   ACHIEVEMENTS (#2), BESTIARY (#3) & SPEEDRUN GHOSTS (#9)
   ========================================================================= */
export function unlockAchievement(id) {
  const ach = ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return null;
  const cur = loadProgress();
  if (cur.achievements && cur.achievements[id]) return null;
  saveProgress({ achievements: { [id]: Date.now() } });
  return ach;
}

export function recordBestiaryEncounter(entryId, defeated = false) {
  if (!VALID_BESTIARY_IDS.has(entryId)) return null;
  const cur = loadProgress();
  const prev = cur.bestiary?.[entryId] || { seen: 0, defeated: 0 };
  const nextDefeated = (prev.defeated || 0) + (defeated ? 1 : 0);
  const nextSeen = defeated
    ? Math.max(prev.seen || 0, nextDefeated, 1)
    : (prev.seen || 0) + 1;
  saveProgress({
    bestiary: {
      [entryId]: { seen: nextSeen, defeated: nextDefeated }
    }
  });
  return {
    id: entryId,
    seen: nextSeen,
    defeated: nextDefeated,
    isNew: (prev.seen || 0) === 0
  };
}

export function getBestiaryIdForEnemy(saga, isFlyer, isBoulder, spriteIdx = 0) {
  const s = Number(saga) || 1;
  const idx = Math.abs(Math.round(Number(spriteIdx) || 0));
  if (s === 1) {
    if (isFlyer) return 'ufo_scout';
    return idx % 2 === 1 ? 'alien_heavy' : 'alien_trooper';
  }
  if (s === 2) {
    if (isBoulder) return 'quake_boulder';
    if (isFlyer) return 'damaged_ufo';
    return 'crash_alien';
  }
  if (s === 3) {
    if (isFlyer) return 'scout_drone';
    return idx % 2 === 1 ? 'spider_mech' : 'cyber_trooper';
  }
  if (s === 4) {
    if (isFlyer) return idx % 2 === 1 ? 'void_wraith' : 'shadow_imp';
    return 'rift_brute';
  }
  return 'alien_trooper';
}

export function getBestiaryIdForBoss(saga) {
  const s = Number(saga) || 1;
  if (s === 1) return 'boss_mothership';
  if (s === 2) return 'boss_tremor';
  if (s === 3) return 'boss_aegis';
  if (s === 4) return 'boss_overlord';
  return 'boss_mothership';
}

export function saveSpeedrunGhost(lv, timeSec, splits = {}, samples = []) {
  const levelNum = Math.round(Number(lv));
  const t = Number(timeSec);
  if (!(levelNum >= 1 && levelNum <= 20) || !Number.isFinite(t) || t <= 0) {
    return { saved: false, isNewPb: false, prevTimeSec: null, ghost: null };
  }
  const roundedTime = Math.round(t * 100) / 100;
  const cur = loadProgress();
  const prev = cur.speedrunGhosts?.[levelNum] || null;
  if (prev && Number.isFinite(prev.timeSec) && prev.timeSec <= roundedTime) {
    return { saved: false, isNewPb: false, prevTimeSec: prev.timeSec, ghost: prev };
  }
  const ghost = {
    timeSec: roundedTime,
    splits: cleanSplits(splits),
    samples: compactGhostSamples(samples, 160)
  };
  saveProgress({ speedrunGhosts: { [levelNum]: ghost } });
  return {
    saved: true,
    isNewPb: true,
    prevTimeSec: prev ? prev.timeSec : null,
    ghost
  };
}

export function getSpeedrunGhost(lv) {
  const levelNum = Math.round(Number(lv));
  if (!(levelNum >= 1 && levelNum <= 20)) return null;
  return loadProgress().speedrunGhosts?.[levelNum] || null;
}

/* =========================================================================
   CUSTOM LEVEL BUILDER CONFIG & PERSISTENCE (#4)
   ========================================================================= */
export function buildCustomLevelConfig(def = {}) {
  const clean = sanitizeCustomLevelDef(def) || {
    id: null,
    name: 'Maple Street Custom',
    saga: 1,
    length: 3200,
    items: []
  };
  const hasBoss = clean.items.some(it => it.type === 'boss');
  const maxItemX = clean.items.reduce((m, it) => Math.max(m, it.x), 0);
  const length = Math.max(2400, Math.min(4800, Math.max(clean.length, maxItemX + 360)));
  return {
    lv: 100,
    saga: clean.saga,
    name: clean.name,
    bgKey: CUSTOM_BG_BY_SAGA[clean.saga] || 'saga1_bg',
    boss: hasBoss,
    bossName: CUSTOM_BOSS_BY_SAGA[clean.saga] || 'ALIEN MOTHERSHIP',
    length,
    isCustom: true,
    customId: clean.id,
    customItems: clean.items
  };
}

export function loadCustomLevels() {
  return loadProgress().customLevels || [];
}

export function saveCustomLevel(def) {
  const clean = sanitizeCustomLevelDef({ ...(def || {}), updatedAt: Date.now() });
  if (!clean) return null;
  const cur = loadCustomLevels();
  const next = [clean, ...cur.filter(c => c.id !== clean.id)].slice(0, 20);
  saveProgress({ customLevels: next });
  return clean;
}

export function deleteCustomLevel(id) {
  const cur = loadCustomLevels();
  const next = cur.filter(c => c.id !== id);
  saveProgress({ customLevels: next });
  return next;
}

function toBase64Utf8(str) {
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  return Buffer.from(str, 'utf8').toString('base64');
}

function fromBase64Utf8(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function encodeCustomLevel(def) {
  const clean = sanitizeCustomLevelDef(def);
  if (!clean) return '';
  const compact = {
    v: 1,
    n: clean.name,
    s: clean.saga,
    l: clean.length,
    i: clean.items.map(it => [it.type, it.x, it.dy])
  };
  return `FE1:${toBase64Utf8(JSON.stringify(compact))}`;
}

export function decodeCustomLevel(str) {
  if (typeof str !== 'string' || !str.trim()) return null;
  const trimmed = str.trim();
  let parsed = null;
  try {
    if (trimmed.startsWith('{')) {
      parsed = JSON.parse(trimmed);
    } else {
      const payload = trimmed.startsWith('FE1:') ? trimmed.slice(4).trim() : trimmed;
      parsed = JSON.parse(fromBase64Utf8(payload));
    }
  } catch (_) {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  // Support both compact format { v:1, n, s, l, i: [[type, x, dy]] } and full JSON { name, saga, length, items }
  const items = Array.isArray(parsed.i)
    ? parsed.i.map(row => (Array.isArray(row) ? { type: row[0], x: row[1], dy: row[2] } : row))
    : Array.isArray(parsed.items)
      ? parsed.items
      : [];

  return sanitizeCustomLevelDef({
    name: parsed.n ?? parsed.name ?? 'Imported Stage',
    saga: parsed.s ?? parsed.saga ?? 1,
    length: parsed.l ?? parsed.length ?? 3200,
    items
  });
}

export function getCampaignStars(save = null) {
  const s = save || loadProgress();
  return Object.values(s.levelStars || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
}

export function getTotalStars(save = null) {
  const s = save || loadProgress();
  const campaign = getCampaignStars(s);
  const trophyStars = Object.keys(s.achievements || {}).length;
  const exStars = getExBossClearCount(s) * 3;
  const questStars = Object.keys(s.claimedQuests || {}).length;
  const diffBossStars = Object.keys(s.diffBossStars || {}).length;
  const bossRushBonus = Math.max(0, Math.round(Number(s.bossRushBonusStars) || 0));
  const dailyBonus = Math.max(0, Math.round(Number(s.dailyBonusStars) || 0));
  const endlessBonus = Math.max(0, Math.round(Number(s.endlessBonusStars) || 0));
  return campaign + trophyStars + exStars + questStars + diffBossStars + bossRushBonus + dailyBonus + endlessBonus;
}

export function refundAllUpgrades() {
  return saveProgress({
    upgrades: {
      od_turbo: 0,
      shield_amp: 0,
      rapid_fire: 0,
      iron_heart: 0,
      magnet_pulse: 0
    }
  });
}

export function getSpentStars(save = null) {
  const s = save || loadProgress();
  const up = s.upgrades || {};
  let spent = 0;
  for (const u of UPGRADES) {
    const tier = Math.max(0, Math.min(u.costs.length, Math.round(Number(up[u.id]) || 0)));
    for (let i = 0; i < tier; i++) {
      spent += u.costs[i] || 0;
    }
  }
  return spent;
}

export function getAvailableStars(save = null) {
  const s = save || loadProgress();
  return Math.max(0, getTotalStars(s) - getSpentStars(s));
}

export function getTotalCollectibles(save = null) {
  const s = save || loadProgress();
  const sum = Object.values(s.levelCollectibles || {}).reduce(
    (acc, v) => acc + Math.max(0, Math.min(3, Math.round(Number(v) || 0))),
    0
  );
  return Math.min(60, sum);
}

export function getExBossClearCount(save = null) {
  const s = save || loadProgress();
  const clears = s.exBossClears || {};
  let count = 0;
  for (const key of EX_SAGA_BOSS_KEYS) {
    if (clears[key]) count++;
  }
  return count;
}

export function isBonusComicUnlocked(bonusId, save = null) {
  const s = save || loadProgress();
  if (s.settings?.unlockAll) return true;
  return getTotalCollectibles(s) >= (BONUS_COMICS[bonusId]?.reqBones ?? 999);
}

export function isSkinUnlocked(heroId, skinId, save = null) {
  const s = save || loadProgress();
  const list = HERO_SKINS[heroId];
  if (!list) return false;
  const skin = list.find(sk => sk.id === skinId);
  if (!skin) return false;
  if (skin.id === 'default' || (skin.reqStars || 0) <= 0) return true;
  if (s.settings?.unlockAll) return true;
  if (skin.reqFeat && Boolean(s.skinFeats?.[skin.reqFeat])) return true;
  const totalStars = getTotalStars(s);
  if (skin.reqStars != null && totalStars >= skin.reqStars) return true;
  if (skin.reqLevel != null && (s.highestLevel || 1) >= skin.reqLevel) return true;
  return false;
}

export function getHeroSkin(heroId, save = null) {
  const s = save || loadProgress();
  const list = HERO_SKINS[heroId] || HERO_SKINS.cody;
  const wantedId = s.selectedSkins?.[heroId] || 'default';
  const found = list.find(sk => sk.id === wantedId);
  if (found && isSkinUnlocked(heroId, found.id, s)) return found;
  return list[0];
}

export function getHeroMastery(heroId, save = null) {
  const s = save || loadProgress();
  const resolvedId = Object.prototype.hasOwnProperty.call(DEFAULT_HERO_XP, heroId) ? heroId : 'cody';
  const xpMap = cleanHeroXp(s.heroXp);
  const xp = xpMap[resolvedId] || 0;
  const maxLevel = HERO_MASTERY_XP.length;
  let level = 1;
  for (let i = maxLevel - 1; i >= 0; i--) {
    if (xp >= HERO_MASTERY_XP[i]) {
      level = i + 1;
      break;
    }
  }
  const isMax = level >= maxLevel;
  const curLvXp = HERO_MASTERY_XP[level - 1] ?? 0;
  const nextLvXp = isMax
    ? HERO_MASTERY_XP[maxLevel - 1]
    : (HERO_MASTERY_XP[level] ?? HERO_MASTERY_XP[maxLevel - 1]);
  const span = Math.max(1, nextLvXp - curLvXp);
  const pct = isMax
    ? 100
    : Math.max(0, Math.min(99, Math.round(((xp - curLvXp) / span) * 100)));
  const passive = HERO_PASSIVES[resolvedId] || null;
  const passiveUnlocked = level >= 5 || Boolean(s.settings?.unlockAll);
  const isLv5 = level >= 5;
  const milestones = {
    lv3: level >= 3,
    lv5: level >= 5,
    lv7: level >= 7,
    lv10: level >= 10
  };
  return {
    heroId: resolvedId,
    xp,
    level,
    maxLevel,
    isMax,
    curLvXp,
    nextLvXp,
    pct,
    passive,
    passiveUnlocked,
    isLv5,
    milestones,
    milestoneDefs: MASTERY_MILESTONES
  };
}

export function addHeroXp(heroId, amount = 0) {
  const resolvedId = Object.prototype.hasOwnProperty.call(DEFAULT_HERO_XP, heroId) ? heroId : 'cody';
  const rawNum = Number(amount);
  const gained = Number.isFinite(rawNum) ? Math.max(0, Math.round(rawNum)) : 0;
  const curSave = loadProgress();
  const prevMastery = getHeroMastery(resolvedId, curSave);
  const nextSave = gained > 0
    ? saveProgress({ heroXp: { [resolvedId]: prevMastery.xp + gained } })
    : curSave;
  const mastery = getHeroMastery(resolvedId, nextSave);
  return {
    heroId: resolvedId,
    prevLevel: prevMastery.level,
    newLevel: mastery.level,
    leveledUp: mastery.level > prevMastery.level,
    gained,
    mastery
  };
}

export function getUpgradeBonus(save = null) {
  const s = save || loadProgress();
  const up = cleanUpgrades(s.upgrades);
  return {
    odGainMult: +(1 + up.od_turbo * 0.2).toFixed(2),
    specialMult: +(1 + up.shield_amp * 0.18).toFixed(2),
    fireRateMult: +(1 + up.rapid_fire * 0.12).toFixed(2),
    dmgMult: +(1 + up.rapid_fire * 0.12).toFixed(2),
    bonusHp: up.iron_heart * 15,
    bonusHeal: up.iron_heart * 5,
    magnetPx: up.magnet_pulse * 45,
    comboBonusSec: +(up.magnet_pulse * 0.8).toFixed(2)
  };
}

export function getDifficultyConfig(save = null) {
  const s = save || loadProgress();
  const diffId = s.settings?.difficulty || 'family';
  return DIFFICULTY_MODES[diffId] || DIFFICULTY_MODES.family;
}

export function isLevelUnlocked(lvNum, save = null) {
  const s = save || loadProgress();
  if (s.settings?.unlockAll) return true;
  return Number(lvNum) <= Math.max(1, s.highestLevel || 1);
}

export function resetProgress() {
  // Keep audio/accessibility/control settings and custom sandbox levels when clearing campaign progress
  const activeId = getActiveProfileId();
  const cur = loadProgressForProfile(activeId);
  const keepSettings = cur.settings;
  const keepCustomLevels = cur.customLevels || [];
  try {
    const storage = getStorage();
    const key = getProfileSaveKey(activeId);
    storage?.removeItem(key);
    if (activeId === 'cody') {
      storage?.removeItem(LEGACY_SAVE_KEY);
    }
    const fresh = loadProgressForProfile(activeId);
    storage?.setItem(key, JSON.stringify({ ...fresh, settings: keepSettings, customLevels: keepCustomLevels }));
  } catch (_) {}
  return loadProgressForProfile(activeId);
}

/* =========================================================================
   WAVE 7 ECONOMY, PROGRESSION & REPLAYABILITY LOOPS
   ========================================================================= */

// --- Economy #3: Golden Bones Doggy Treat Shop ---
export function getSpentBones(save = null) {
  const s = save || loadProgress();
  const bought = Array.isArray(s.boughtCharms) ? s.boughtCharms : [];
  let spent = 0;
  for (const id of bought) {
    const charm = BONE_CHARMS.find(c => c.id === id);
    if (charm) spent += charm.cost || 0;
  }
  return spent;
}

export function getAvailableBones(save = null) {
  const s = save || loadProgress();
  return Math.max(0, getTotalCollectibles(s) - getSpentBones(s));
}

export function buyBoneCharm(charmId) {
  const charm = BONE_CHARMS.find(c => c.id === charmId);
  const cur = loadProgress();
  if (!charm) return { ok: false, reason: 'invalid_charm', charm: null, save: cur, availableBones: getAvailableBones(cur) };
  if (cur.boughtCharms.includes(charmId)) {
    return { ok: false, reason: 'already_owned', charm, save: cur, availableBones: getAvailableBones(cur) };
  }
  const avail = getAvailableBones(cur);
  if (avail < charm.cost) {
    return { ok: false, reason: 'insufficient_bones', charm, save: cur, availableBones: avail };
  }
  const nextBought = [...cur.boughtCharms, charmId];
  const nextEquipped = cur.equippedCharms.length < 3
    ? [...cur.equippedCharms, charmId]
    : cur.equippedCharms;
  const saved = saveProgress({ boughtCharms: nextBought, equippedCharms: nextEquipped });
  return {
    ok: true,
    charm,
    autoEquipped: nextEquipped.includes(charmId) && !cur.equippedCharms.includes(charmId),
    save: saved,
    availableBones: getAvailableBones(saved)
  };
}

export function toggleBoneCharm(charmId) {
  const cur = loadProgress();
  if (!cur.boughtCharms.includes(charmId)) {
    return { ok: false, reason: 'not_owned', equipped: false, equippedCharms: cur.equippedCharms, save: cur };
  }
  let nextEquipped = cur.equippedCharms.slice();
  let equipped = false;
  if (nextEquipped.includes(charmId)) {
    nextEquipped = nextEquipped.filter(id => id !== charmId);
    equipped = false;
  } else {
    if (nextEquipped.length >= 3) nextEquipped.shift();
    nextEquipped.push(charmId);
    equipped = true;
  }
  const saved = saveProgress({ equippedCharms: nextEquipped });
  return { ok: true, equipped, equippedCharms: saved.equippedCharms, save: saved };
}

export function getActiveCharmEffects(save = null) {
  const s = save || loadProgress();
  const active = new Set((s.equippedCharms || []).filter(id => (s.boughtCharms || []).includes(id)));
  return {
    critBonus: active.has('lucky_bone') ? 0.15 : 0,
    extraAirBounce: active.has('bounce_shoes') ? 1 : 0,
    reviveCollar: active.has('revive_collar'),
    reviveHp: active.has('revive_collar') ? 15 : 0,
    chaserSpeedMult: active.has('turbo_boots') ? 1.14 : 1,
    odBonus: active.has('overdrive_snack') ? 1.18 : 1,
    odGainMult: active.has('overdrive_snack') ? 1.18 : 1,
    startShield: active.has('shield_treat'),
    startBarrier: active.has('shield_treat') ? 1 : 0
  };
}

// --- Loops #5 & Economy #4: Rescue Camp Base Milestones ---
export function getCampRescueBonuses(save = null) {
  const s = save || loadProgress();
  const rescued = Math.max(0, Math.round(Number(s.totalRescues) || 0));
  const unlockedTiers = CAMP_RESCUE_TIERS.filter(t => rescued >= t.count);
  const nextTier = CAMP_RESCUE_TIERS.find(t => rescued < t.count) || null;
  let xpMult = 1;
  let scoreMult = 1;
  let startOd = 0;
  let extraCheckpointMedkit = false;
  let bossIntroShield = false;
  for (const tier of unlockedTiers) {
    if (tier.effect?.xpMult) xpMult = Math.max(xpMult, tier.effect.xpMult);
    if (tier.effect?.scoreMult) scoreMult = Math.max(scoreMult, tier.effect.scoreMult);
    if (tier.effect?.startOd) startOd = Math.max(startOd, tier.effect.startOd);
    if (tier.effect?.checkpointMedkit) extraCheckpointMedkit = true;
    if (tier.effect?.bossIntroBarrier) bossIntroShield = true;
  }
  return {
    rescued,
    unlockedTiers,
    nextTier,
    xpMult,
    scoreMult,
    startOd,
    extraCheckpointMedkit,
    bossIntroShield
  };
}

// --- Economy #5, #7 & Loops #10: Score-to-XP & Difficulty Boss Stars ---
const STYLE_XP_BONUS = { D: 0, C: 10, B: 20, A: 35, S: 55, SS: 75, SSS: 100 };

export function computeStageMasteryXp({
  baseScore = 0,
  styleRankId = null,
  difficultyId = 'family',
  streakCount = 0,
  campXpMult = 1
} = {}) {
  const scoreXp = Math.max(40, Math.round(Math.max(0, Number(baseScore) || 0) / 25));
  const styleKey = typeof styleRankId === 'string' ? styleRankId.trim().toUpperCase() : '';
  const styleBonus = STYLE_XP_BONUS[styleKey] || 0;
  const diffMode = DIFFICULTY_MODES[difficultyId] || DIFFICULTY_MODES.family;
  const diffMult = Number(diffMode?.xpMult) || 1.0;
  const streakMult = 1 + Math.min(0.5, Math.max(0, Math.floor(Number(streakCount) || 0)) * 0.1);
  const campMult = Math.max(1, Number(campXpMult) || 1);
  return Math.round((scoreXp + styleBonus) * diffMult * streakMult * campMult);
}

export function recordDifficultyBossClear(lv, diffId) {
  const lvNum = Math.round(Number(lv) || 0);
  const isSagaBoss = EX_SAGA_BOSS_KEYS.includes(String(lvNum));
  const diffMode = DIFFICULTY_MODES[diffId];
  const cur = loadProgress();
  if (!isSagaBoss || !diffMode || !diffMode.bossBonusStar) {
    return {
      newlyEarned: false,
      key: null,
      bonusStars: 0,
      totalDiffBossStars: Object.keys(cur.diffBossStars || {}).length,
      save: cur
    };
  }
  const key = `${lvNum}_${diffId}`;
  if (cur.diffBossStars?.[key]) {
    return {
      newlyEarned: false,
      key,
      bonusStars: 0,
      totalDiffBossStars: Object.keys(cur.diffBossStars || {}).length,
      save: cur
    };
  }
  const saved = saveProgress({ diffBossStars: { [key]: true } });
  return {
    newlyEarned: true,
    key,
    bonusStars: 1,
    totalDiffBossStars: Object.keys(saved.diffBossStars || {}).length,
    save: saved
  };
}

// --- Economy #6: Per-Hero 2-Slot Comic Badges ---
export function unlockBadge(badgeId) {
  const badge = COMIC_BADGES.find(b => b.id === badgeId);
  const cur = loadProgress();
  if (!badge) return { unlocked: false, badge: null, save: cur };
  if (cur.unlockedBadges.includes(badgeId)) return { unlocked: false, badge, save: cur };
  const saved = saveProgress({ unlockedBadges: [...cur.unlockedBadges, badgeId] });
  return { unlocked: true, badge, save: saved };
}

export function syncBadgeUnlocks(save = null, extraCounters = {}) {
  const isActive = save == null;
  const s = save || loadProgress();
  const totalStars = extraCounters.totalStars ?? getTotalStars(s);
  const totalBones = extraCounters.totalBones ?? getTotalCollectibles(s);
  const totalRescues = extraCounters.totalRescues ?? (s.totalRescues || 0);
  const exBossClears = extraCounters.exBossClears ?? getExBossClearCount(s);
  const parriesLanded = extraCounters.parriesLanded ?? (s.questProgress?.parriesLanded || 0);
  const miniBossesDefeated = extraCounters.miniBossesDefeated ?? (s.questProgress?.miniBossesDefeated || 0);
  const bestiaryProgress = extraCounters.bestiaryProgress ?? Object.values(s.bestiary || {}).filter(b => b && (b.defeated > 0 || b.seen > 0)).length;
  const styleBestCount = Object.values(s.levelBestStyle || {}).filter(r => r === 'S' || r === 'SS' || r === 'SSS').length;
  const sRankCount = extraCounters.sRankCount ?? Math.max(s.questProgress?.styleSRanks || 0, styleBestCount);

  const unlockedSet = new Set([...DEFAULT_BADGE_IDS, ...(s.unlockedBadges || [])]);
  const newlyUnlocked = [];

  for (const badge of COMIC_BADGES) {
    if (unlockedSet.has(badge.id)) continue;
    let meets = false;
    switch (badge.unlockType) {
      case 'default': meets = true; break;
      case 'stars': meets = totalStars >= badge.unlockVal; break;
      case 'parries': meets = parriesLanded >= badge.unlockVal; break;
      case 'level': meets = (s.highestLevel || 1) >= badge.unlockVal || Boolean(s.levelStars?.[badge.unlockVal]); break;
      case 'bones': meets = totalBones >= badge.unlockVal; break;
      case 'rescues': meets = totalRescues >= badge.unlockVal; break;
      case 'minibosses': meets = miniBossesDefeated >= badge.unlockVal; break;
      case 'exboss': meets = exBossClears >= badge.unlockVal; break;
      case 'srank': meets = sRankCount >= badge.unlockVal; break;
      case 'bestiary': meets = bestiaryProgress >= badge.unlockVal; break;
      default: meets = false;
    }
    if (meets) {
      unlockedSet.add(badge.id);
      newlyUnlocked.push(badge.id);
    }
  }

  const nextUnlockedList = [...unlockedSet];
  const saved = isActive && newlyUnlocked.length > 0
    ? saveProgress({ unlockedBadges: nextUnlockedList })
    : { ...s, unlockedBadges: nextUnlockedList };
  return { newlyUnlocked, unlockedBadges: saved.unlockedBadges, save: saved };
}

export function toggleEquipBadge(badgeId) {
  const synced = syncBadgeUnlocks();
  const cur = synced.save;
  if (!cur.unlockedBadges.includes(badgeId)) {
    return { ok: false, reason: 'locked', equipped: false, equippedBadges: cur.equippedBadges, save: cur };
  }
  let nextEquipped = cur.equippedBadges.slice();
  let equipped = false;
  if (nextEquipped.includes(badgeId)) {
    nextEquipped = nextEquipped.filter(id => id !== badgeId);
    equipped = false;
  } else {
    if (nextEquipped.length >= 2) nextEquipped.shift();
    nextEquipped.push(badgeId);
    equipped = true;
  }
  const saved = saveProgress({ equippedBadges: nextEquipped });
  return { ok: true, equipped, equippedBadges: saved.equippedBadges, save: saved };
}

export function getActiveBadgeBonuses(save = null) {
  const s = save || loadProgress();
  const unlocked = new Set([...DEFAULT_BADGE_IDS, ...(s.unlockedBadges || [])]);
  const active = new Set((s.equippedBadges || []).filter(id => unlocked.has(id)));
  return {
    chargeSpeedMult: active.has('quick_charge') ? 0.7 : 1,
    vampiricEvery10: active.has('vampiric_combo') ? 4 : 0,
    assistDmgMult: active.has('super_assist') ? 1.35 : 1,
    parryWindowBonus: active.has('parry_master') ? 60 : 0,
    parryOdBonus: active.has('parry_master') ? 10 : 0,
    extraPierce: active.has('pierce_core') ? 1 : 0,
    bossDmgMult: active.has('boss_slayer') ? 1.15 : 1,
    extraMagnet: active.has('magnet_king') ? 90 : 0,
    dashSpark: active.has('dash_spark'),
    hazardDmgMult: active.has('guardian_plate') ? 0.85 : 1,
    styleGainMult: active.has('style_star') ? 1.25 : 1,
    styleDecayMult: active.has('style_star') ? 0.78 : 1
  };
}

// --- Economy #8: Skin Thematic Feats ---
export function unlockSkinFeat(featId) {
  const key = String(featId || '').trim();
  const cur = loadProgress();
  if (!key) return { newlyUnlocked: false, featId: null, save: cur };
  if (cur.skinFeats?.[key]) return { newlyUnlocked: false, featId: key, save: cur };
  const saved = saveProgress({ skinFeats: { [key]: true } });
  return { newlyUnlocked: true, featId: key, save: saved };
}

// --- Loops #1: Daily Dispatch ---
function getTodayDateKey(dateStr = null) {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return dateStr.trim();
  }
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashDateKey(dateKey) {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function getDailyDispatchChallenge(dateStr = null) {
  const dateKey = getTodayDateKey(dateStr);
  const idx = hashDateKey(dateKey) % DAILY_DISPATCH_TEMPLATES.length;
  const template = DAILY_DISPATCH_TEMPLATES[idx];
  const s = loadProgress();
  return {
    dateKey,
    ...template,
    completed: Boolean(s.dailyCompleted?.[dateKey])
  };
}

export function completeDailyDispatch(score = 0, timeSec = null) {
  const challenge = getDailyDispatchChallenge();
  const cur = loadProgress();
  if (challenge.completed) {
    return {
      newlyCompleted: false,
      dateKey: challenge.dateKey,
      rewardStars: 0,
      rewardXp: 0,
      challenge,
      save: cur
    };
  }
  const entry = {
    score: Math.max(0, Math.round(Number(score) || 0)),
    timeSec: timeSec != null && Number.isFinite(Number(timeSec)) ? Math.round(Number(timeSec) * 100) / 100 : null,
    ts: Date.now()
  };
  const rewardStars = challenge.rewardStars || 2;
  const rewardXp = challenge.rewardXp || 180;
  saveProgress({
    dailyCompleted: { [challenge.dateKey]: entry },
    dailyBonusStars: (cur.dailyBonusStars || 0) + rewardStars
  });
  const xpResult = addHeroXp(cur.selectedHeroId, rewardXp);
  const saved = loadProgress();
  return {
    newlyCompleted: true,
    dateKey: challenge.dateKey,
    rewardStars,
    rewardXp,
    xpResult,
    challenge: { ...challenge, completed: true },
    save: saved
  };
}

// --- Loops #2: Cross-Profile Family Rivalry ---
function readRivalries() {
  try {
    const raw = getStorage()?.getItem(RIVALRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeRivalries(list) {
  try {
    getStorage()?.setItem(RIVALRY_KEY, JSON.stringify(list.slice(0, 20)));
  } catch (_) {}
}

export function recordProfileRivalry(lv, score = 0, timeSec = null) {
  const lvNum = Math.round(Number(lv) || 0);
  if (!(lvNum >= 1 && lvNum <= 20)) return [];
  const activeId = getActiveProfileId();
  const activeMeta = getProfileMeta(activeId);
  const activeSave = loadProgressForProfile(activeId);
  const prevMyScore = activeSave.levelScores?.[lvNum] || 0;
  const prevMyTime = activeSave.speedrunGhosts?.[lvNum]?.timeSec ?? null;
  const parsedScore = Math.max(0, Math.round(Number(score) || 0));
  const parsedTime = timeSec != null && Number.isFinite(Number(timeSec)) && Number(timeSec) > 0
    ? Math.round(Number(timeSec) * 100) / 100
    : null;

  const existing = readRivalries();
  const created = [];

  for (const p of FAMILY_PROFILES) {
    if (p.id === activeId) continue;
    const otherSave = loadProgressForProfile(p.id);
    const otherMeta = getProfileMeta(p.id);

    const otherScore = otherSave.levelScores?.[lvNum] || 0;
    if (otherScore > 0 && parsedScore > otherScore && prevMyScore <= otherScore) {
      const id = `riv_sc_${lvNum}_${activeId}_${p.id}_${parsedScore}`;
      if (!existing.some(r => r.id === id)) {
        created.push({
          id,
          lv: lvNum,
          attackerId: activeId,
          attackerName: activeMeta.name,
          victimId: p.id,
          victimName: otherMeta.name,
          metric: 'score',
          value: parsedScore,
          prevValue: otherScore,
          headline: `${activeMeta.name} stole ${otherMeta.name}’s Lv ${lvNum} score record (${parsedScore.toLocaleString()} pts)!`,
          ts: Date.now(),
          dismissed: false
        });
      }
    }

    const otherTime = otherSave.speedrunGhosts?.[lvNum]?.timeSec ?? null;
    if (otherTime != null && otherTime > 0 && parsedTime != null && parsedTime < otherTime && (prevMyTime == null || prevMyTime >= otherTime)) {
      const id = `riv_tm_${lvNum}_${activeId}_${p.id}_${Math.round(parsedTime * 10)}`;
      if (!existing.some(r => r.id === id)) {
        created.push({
          id,
          lv: lvNum,
          attackerId: activeId,
          attackerName: activeMeta.name,
          victimId: p.id,
          victimName: otherMeta.name,
          metric: 'time',
          value: parsedTime,
          prevValue: otherTime,
          headline: `${activeMeta.name} beat ${otherMeta.name}’s Lv ${lvNum} speedrun (${parsedTime.toFixed(1)}s)!`,
          ts: Date.now(),
          dismissed: false
        });
      }
    }
  }

  if (created.length > 0) {
    writeRivalries([...created, ...existing]);
  }
  return created;
}

export function getPendingRivalries() {
  const activeId = getActiveProfileId();
  return readRivalries()
    .filter(r => r && !r.dismissed)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .map(r => ({ ...r, isVictim: r.victimId === activeId }));
}

export function dismissRivalry(id) {
  const list = readRivalries().map(r => (r && r.id === id ? { ...r, dismissed: true } : r));
  writeRivalries(list);
  return getPendingRivalries();
}

// --- Loops #6: Boss Rush Medals & Endless Wave Milestones ---
export function recordBossRushMedal(timeSec) {
  const t = Number(timeSec);
  const cur = loadProgress();
  if (!Number.isFinite(t) || t <= 0) {
    return { medal: null, isNewBestMedal: false, bonusStarsEarned: 0, totalBossRushBonusStars: cur.bossRushBonusStars || 0, save: cur };
  }
  const rounded = Math.round(t * 100) / 100;
  const sortedMedals = BOSS_RUSH_MEDALS.slice().sort((a, b) => a.maxSec - b.maxSec);
  const medal = sortedMedals.find(m => rounded <= m.maxSec) || sortedMedals[sortedMedals.length - 1];
  const prevIdx = BOSS_RUSH_MEDAL_ORDER.indexOf(cur.bestBossRushMedal || '');
  const nextIdx = BOSS_RUSH_MEDAL_ORDER.indexOf(medal.id);
  const isNewBestMedal = nextIdx > prevIdx;
  const prevStars = cur.bossRushBonusStars || 0;
  const nextStars = Math.max(prevStars, medal.rewardStars || 1);
  const bonusStarsEarned = Math.max(0, nextStars - prevStars);
  const saved = saveProgress({
    bossRushBestTime: rounded,
    bestBossRushMedal: medal.id,
    bossRushBonusStars: nextStars
  });
  return {
    medal,
    isNewBestMedal,
    bonusStarsEarned,
    totalBossRushBonusStars: saved.bossRushBonusStars || 0,
    save: saved
  };
}

export function recordEndlessWaveMilestone(wave) {
  const w = Math.max(0, Math.round(Number(wave) || 0));
  const cur = loadProgress();
  const reachedSet = new Set(cur.endlessMilestones || []);
  const newlyReached = [];
  for (const m of ENDLESS_MILESTONE_WAVES) {
    if (w >= m && !reachedSet.has(m)) {
      reachedSet.add(m);
      newlyReached.push(m);
    }
  }
  const bonusStarsEarned = newlyReached.length;
  if (w >= 5) unlockAchievement('endless_5');
  const saved = saveProgress({
    endlessBestWave: Math.max(cur.endlessBestWave || 0, w),
    endlessMilestones: [...reachedSet],
    endlessBonusStars: (cur.endlessBonusStars || 0) + bonusStarsEarned
  });
  const synced = syncBadgeUnlocks();
  return {
    newlyReached,
    totalMilestones: synced.save.endlessMilestones,
    bonusStarsEarned,
    save: synced.save
  };
}

// --- Loops #7: Comic Mutators ---
export function getActiveMutators(save = null) {
  const s = save || loadProgress();
  const list = s.settings?.activeMutators;
  return Array.isArray(list) ? list.filter(id => VALID_MUTATOR_IDS.has(id)) : [];
}

export function toggleMutator(mutatorId) {
  if (!VALID_MUTATOR_IDS.has(mutatorId)) return getActiveMutators();
  const cur = loadProgress();
  const list = getActiveMutators(cur);
  const next = list.includes(mutatorId)
    ? list.filter(id => id !== mutatorId)
    : [...list, mutatorId];
  const saved = saveProgress({ settings: { activeMutators: next } });
  return getActiveMutators(saved);
}

export function getMutatorScoreMult(mutatorIds = null) {
  const ids = Array.isArray(mutatorIds) ? mutatorIds : getActiveMutators();
  let mult = 1;
  for (const id of ids) {
    const def = MUTATORS.find(m => m.id === id);
    if (def && Number.isFinite(def.scoreMult)) mult *= def.scoreMult;
  }
  return +(mult.toFixed(2));
}

// --- Loops #9: Bestiary Field Research Quests ---
export function recordBestiaryQuestProgress(metric, delta = 1) {
  const key = String(metric || '').trim();
  const d = Math.max(0, Math.round(Number(delta) || 0));
  if (!key || d <= 0) return 0;
  const cur = loadProgress();
  const nextVal = (cur.questProgress?.[key] || 0) + d;
  const saved = saveProgress({ questProgress: { [key]: nextVal } });
  syncBadgeUnlocks();
  return saved.questProgress?.[key] || nextVal;
}

export function getBestiaryQuestStatus(save = null) {
  const s = save || loadProgress();
  const prog = s.questProgress || {};
  const claimedMap = s.claimedQuests || {};
  return BESTIARY_QUESTS.map(q => {
    const progress = Math.max(0, Math.round(Number(prog[q.metric]) || 0));
    const claimed = Boolean(claimedMap[q.id]);
    return {
      ...q,
      progress,
      completed: progress >= q.target,
      claimed
    };
  });
}

export function claimBestiaryQuest(questId) {
  const quest = BESTIARY_QUESTS.find(q => q.id === questId);
  const cur = loadProgress();
  if (!quest) return { ok: false, reason: 'invalid_quest', rewardStars: 0, rewardXp: 0, save: cur };
  const progress = Math.max(0, Math.round(Number(cur.questProgress?.[quest.metric]) || 0));
  if (progress < quest.target) return { ok: false, reason: 'incomplete', rewardStars: 0, rewardXp: 0, save: cur };
  if (cur.claimedQuests?.[questId]) return { ok: false, reason: 'already_claimed', rewardStars: 0, rewardXp: 0, save: cur };
  saveProgress({ claimedQuests: { [questId]: Date.now() } });
  const xpResult = addHeroXp(cur.selectedHeroId, quest.rewardXp || 120);
  const synced = syncBadgeUnlocks();
  return {
    ok: true,
    quest,
    rewardStars: quest.rewardStars || 1,
    rewardXp: quest.rewardXp || 120,
    xpResult,
    save: synced.save
  };
}

// --- Economy #9: Menu Notification Badges ---
export function getMenuNotificationCounts(save = null) {
  const s = save || loadProgress();
  const availStars = getAvailableStars(s);
  const availBones = getAvailableBones(s);
  const upgrades = cleanUpgrades(s.upgrades);
  const affordableUpgrades = UPGRADES.filter(u => {
    const tier = upgrades[u.id] || 0;
    return tier < u.costs.length && availStars >= u.costs[tier];
  }).length;
  const boughtSet = new Set(s.boughtCharms || []);
  const affordableCharms = BONE_CHARMS.filter(c => !boughtSet.has(c.id) && availBones >= c.cost).length;
  const claimableQuests = getBestiaryQuestStatus(s).filter(q => q.completed && !q.claimed).length;
  let unlockedSkinsCount = 0;
  for (const h of HEROES) {
    const skins = HERO_SKINS[h.id] || [];
    for (const sk of skins) {
      if (sk.id !== 'default' && isSkinUnlocked(h.id, sk.id, s)) unlockedSkinsCount++;
    }
  }
  const hasPendingRivalry = getPendingRivalries().length > 0;
  const todayKey = getTodayDateKey();
  const dailyAvailable = !Boolean(s.dailyCompleted?.[todayKey]);
  return {
    affordableUpgrades,
    affordableCharms,
    claimableQuests,
    unlockedSkinsCount,
    hasPendingRivalry,
    dailyAvailable
  };
}
