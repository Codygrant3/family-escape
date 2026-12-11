import {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  COMIC_PANELS,
  DIFFICULTY_MODES,
  UPGRADES,
  HERO_SKINS
} from './config.js';

// Canonical data lives in ./config.js — re-exported for consumers & backwards compatibility
export {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  COMIC_PANELS,
  DIFFICULTY_MODES,
  UPGRADES,
  HERO_SKINS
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

  const bossScale = cfg.saga === 1 || cfg.saga === 2 ? 1.54 : 1.3;
  const baseHp = Math.round((260 + cfg.saga * 90) * 1.3);
  const boss = {
    name: cfg.bossName,
    saga: cfg.saga,
    x: cfg.length - 260,
    y: cfg.saga === 1 || cfg.saga === 2 ? groundY - 225 : groundY - 210,
    w: Math.round(150 * bossScale),
    h: Math.round(95 * bossScale),
    hp: baseHp,
    maxHp: baseHp,
    dir: -1,
    shootTimer: 1.1,
    phase: 1,
    riftAngle: 0,
    moveIdx: 0,
    movePhase: 'idle',
    moveTimer: 0.9,
    moveName: '',
    yOffset: 0,
    zones: []
  };

  return { platforms, hazards, enemies, pickups, boss };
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

  // Initial wave enemies scaled smoothly with waveNum
  const count = Math.min(10, 3 + Math.floor(wave * 1.15));
  for (let i = 0; i < count; i++) {
    const isFlyer = i % 3 === 1;
    const isBoulder = cfg.saga === 2 && !isFlyer && i % 4 === 2;
    const isCrashAlien = cfg.saga === 2 && !isBoulder;
    const eSize = cfg.saga === 1 || isCrashAlien ? 92 : isBoulder ? 72 : 86;
    const flyBaseY = groundY - 185;
    const hp = Math.round(32 + cfg.saga * 12 + wave * 6);
    enemies.push({
      x: 620 + i * Math.round(920 / Math.max(1, count)),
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
      shootCd: Math.max(0.75, 1.8 - wave * 0.06) + (i % 3) * 0.35
    });
  }

  return { platforms, hazards, enemies, pickups, boss: null };
}

export function generateLevelEntities(cfg, groundY) {
  if (cfg.isBossRush) return generateBossRushEntities(cfg, groundY);
  if (cfg.isEndless) return generateEndlessEntities(cfg, groundY);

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

      const isFlyer = segIdx % 3 === 0;
      const isBoulder = cfg.saga === 2 && !isFlyer && segIdx % 3 === 2;
      const isCrashAlien = cfg.saga === 2 && !isBoulder;
      // Perspective-calibrated adversary sizes (~19 px/ft at 720p): aliens 92px (~106px sprite), robots/brutes 86px (~99px), boulders 72px
      const eSize = cfg.saga === 1 || isCrashAlien ? 92 : isBoulder ? 72 : 86;
      const flyBaseY = groundY - 185;
      const spriteIdx = isBoulder ? 2 : cfg.saga === 2 && !isFlyer ? segIdx % 2 : segIdx % 6;
      enemies.push({
        x: gx + 310,
        y: isFlyer ? flyBaseY + 10 : groundY,
        w: eSize,
        h: eSize,
        vx: (isCrashAlien && !isFlyer ? -78 : -95) - cfg.saga * 16,
        flying: isFlyer,
        isBoulder,
        isCrashAlien,
        baseY: flyBaseY,
        hp: 30 + cfg.saga * 15,
        maxHp: 30 + cfg.saga * 15,
        spriteIdx,
        shootCd: 1.6 + (segIdx % 3) * 0.5
      });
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

  // End-of-stage Boss if applicable (+30% stronger HP + 3-move boss attack sequencer)
  if (cfg.boss) {
    const bossScale = cfg.saga === 1 || cfg.saga === 2 ? 1.54 : 1.3;
    const baseHp = Math.round((260 + cfg.saga * 90) * 1.3);
    boss = {
      name: cfg.bossName,
      saga: cfg.saga,
      x: cfg.length - 180,
      y: cfg.saga === 1 || cfg.saga === 2 ? groundY - 225 : groundY - 210,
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
      zones: []
    };
  }

  return { platforms, hazards, enemies, pickups, boss };
}

/* =========================================================================
   LOCALSTORAGE SAVE PROGRESS & PROGRESSION HELPERS (#9, #10, #11, #12)
   ========================================================================= */
const SAVE_KEY = 'family_escape_save_v1';

export const DEFAULT_SETTINGS = {
  musicVolume: 0.8,
  sfxVolume: 0.9,
  screenShake: true,
  haptics: true,
  unlockAll: false,
  difficulty: 'family',
  coopEnabled: false,
  p2HeroId: 'shep',
  checkpointRespawn: true,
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

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch (_) {
    return null;
  }
}

function cleanSettings(raw) {
  const s = {
    ...DEFAULT_SETTINGS,
    keybinds: { ...DEFAULT_SETTINGS.keybinds }
  };
  if (raw && typeof raw === 'object') {
    if (Number.isFinite(Number(raw.musicVolume))) s.musicVolume = Math.max(0, Math.min(1, Number(raw.musicVolume)));
    if (Number.isFinite(Number(raw.sfxVolume))) s.sfxVolume = Math.max(0, Math.min(1, Number(raw.sfxVolume)));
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

export function loadProgress() {
  const defaults = {
    highestLevel: 1,
    lastLevel: 1,
    bestScore: 0,
    selectedHeroId: 'cody',
    completedGame: false,
    levelStars: {},
    levelScores: {},
    levelCollectibles: {},
    upgrades: { ...DEFAULT_UPGRADES },
    selectedSkins: { ...DEFAULT_SKINS },
    bossRushBestTime: null,
    endlessBestScore: 0,
    endlessBestWave: 0,
    settings: cleanSettings(null)
  };
  try {
    const raw = getStorage()?.getItem(SAVE_KEY);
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

    return {
      highestLevel: Math.max(1, Math.min(20, Number(parsed.highestLevel) || 1)),
      lastLevel: Math.max(1, Math.min(20, Number(parsed.lastLevel) || 1)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      selectedHeroId: HEROES.some(h => h.id === parsed.selectedHeroId) ? parsed.selectedHeroId : 'cody',
      completedGame: Boolean(parsed.completedGame),
      levelStars: cleanStars,
      levelScores: cleanScores,
      levelCollectibles: cleanCollectibles,
      upgrades: cleanUpgrades(parsed.upgrades),
      selectedSkins: cleanSkins(parsed.selectedSkins),
      bossRushBestTime,
      endlessBestScore: Math.max(0, Math.round(Number(parsed.endlessBestScore) || 0)),
      endlessBestWave: Math.max(0, Math.round(Number(parsed.endlessBestWave) || 0)),
      settings: cleanSettings(parsed.settings)
    };
  } catch (_) {
    return defaults;
  }
}

export function saveProgress(patch = {}) {
  try {
    const cur = loadProgress();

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

    let nextBossRushBestTime = cur.bossRushBestTime;
    if (patch.bossRushBestTime != null) {
      const candidate = Number(patch.bossRushBestTime);
      if (Number.isFinite(candidate) && candidate > 0) {
        const rounded = Math.round(candidate * 100) / 100;
        nextBossRushBestTime = nextBossRushBestTime == null ? rounded : Math.min(nextBossRushBestTime, rounded);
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

    const next = {
      highestLevel: Math.max(cur.highestLevel, Number(patch.highestLevel) || cur.highestLevel),
      lastLevel: patch.lastLevel ? Math.max(1, Math.min(20, Number(patch.lastLevel))) : cur.lastLevel,
      bestScore: Math.max(cur.bestScore, Number(patch.bestScore) || cur.bestScore),
      selectedHeroId: HEROES.some(h => h.id === patch.selectedHeroId) ? patch.selectedHeroId : cur.selectedHeroId,
      completedGame: Boolean(cur.completedGame || patch.completedGame),
      levelStars: mergedStars,
      levelScores: mergedScores,
      levelCollectibles: mergedCollectibles,
      upgrades: cleanUpgrades({ ...cur.upgrades, ...(patch.upgrades || {}) }),
      selectedSkins: cleanSkins({ ...cur.selectedSkins, ...(patch.selectedSkins || {}) }),
      bossRushBestTime: nextBossRushBestTime,
      endlessBestScore: Math.max(cur.endlessBestScore || 0, Math.round(Number(patch.endlessBestScore) || 0)),
      endlessBestWave: Math.max(cur.endlessBestWave || 0, Math.round(Number(patch.endlessBestWave) || 0)),
      settings: cleanSettings(mergedSettingsInput)
    };
    getStorage()?.setItem(SAVE_KEY, JSON.stringify(next));
    return next;
  } catch (_) {
    return loadProgress();
  }
}

export function getTotalStars(save = null) {
  const s = save || loadProgress();
  return Object.values(s.levelStars || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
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

export function isSkinUnlocked(heroId, skinId, save = null) {
  const s = save || loadProgress();
  const list = HERO_SKINS[heroId];
  if (!list) return false;
  const skin = list.find(sk => sk.id === skinId);
  if (!skin) return false;
  if (skin.id === 'default' || (skin.reqStars || 0) <= 0) return true;
  if (s.settings?.unlockAll) return true;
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
  // Keep audio/accessibility/control settings when clearing campaign progress
  const keepSettings = loadProgress().settings;
  try {
    const storage = getStorage();
    storage?.removeItem(SAVE_KEY);
    storage?.setItem(SAVE_KEY, JSON.stringify({ ...loadProgress(), settings: keepSettings }));
  } catch (_) {}
  return loadProgress();
}
