export const HEROES = [
  {
    id: 'cody',
    name: 'Cody',
    role: 'Shield Guardian',
    ability: 'SHIELD BASH',
    color: '#2563eb',
    icon: '🛡️',
    hp: 130,
    speed: 305,
    jump: 645,
    desc: 'Barrels through alien drones & obstacles!'
  },
  {
    id: 'megan',
    name: 'Megan',
    role: 'Aero Striker',
    ability: 'DOUBLE-JUMP GLIDE',
    color: '#ec4899',
    icon: '✨',
    hp: 105,
    speed: 330,
    jump: 655,
    desc: 'Catch extra air to clear wide gaps!'
  },
  {
    id: 'shep',
    name: 'Shep',
    role: 'Hyper Dasher',
    ability: 'HYPER DASH',
    color: '#f59e0b',
    icon: '⚡',
    hp: 105,
    speed: 375,
    jump: 660,
    desc: 'Fast burst with temporary invincibility!'
  },
  {
    id: 'scooby',
    name: 'Scooby',
    role: 'Heavy Hound',
    ability: 'BELLY SLAM',
    color: '#d97706',
    icon: '🐕',
    hp: 125,
    speed: 320,
    jump: 620,
    desc: 'Heavy ground-pound crushes alien tech!'
  },
  {
    id: 'brigitte',
    name: 'Brigitte',
    role: 'Sonic Pomeranian',
    ability: 'SONIC BARK',
    color: '#f97316',
    icon: '🦊',
    hp: 100,
    speed: 350,
    jump: 675,
    desc: 'Stuns aliens & deflects projectiles!'
  },
  {
    id: 'charlie',
    name: 'Charlie',
    role: 'Scout Tracker',
    ability: 'LOW SPRINT',
    color: '#10b981',
    icon: '🐾',
    hp: 110,
    speed: 365,
    jump: 650,
    desc: 'Slips underneath flying saucers & lasers!'
  }
];

export const SAGAS = [
  {
    id: 1,
    key: 'saga1',
    tag: 'Saga 1 • Levels 1–4',
    title: 'Alien Invasion',
    levels: 'Suburban Twilight → Mothership Showdown',
    startLevel: 1,
    endLevel: 4,
    comicKey: 'comic_1',
    palette: { skyTop: '#1e1b4b', skyBot: '#312e81', ground: '#334155', accent: '#4ade80' },
    musicTempo: 122,
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] // Am - F - C - G
  },
  {
    id: 2,
    key: 'saga2',
    tag: 'Saga 2 • Levels 5–10',
    title: 'Geophysical Event',
    levels: 'Superstorm → Magma Fissures → Megatsunami → Camp',
    startLevel: 5,
    endLevel: 10,
    comicKey: 'comic_2',
    palette: { skyTop: '#7c2d12', skyBot: '#ea580c', ground: '#44403c', accent: '#fb923c' },
    musicTempo: 132,
    chords: [[50, 53, 57], [58, 62, 65], [53, 57, 60], [48, 52, 55]] // Dm - Bb - F - C
  },
  {
    id: 3,
    key: 'saga3',
    tag: 'Saga 3 • Levels 11–15',
    title: 'AI Uprising',
    levels: 'Camp Perimeter → Cyber City → Factory → AI Core',
    startLevel: 11,
    endLevel: 15,
    comicKey: 'comic_3',
    palette: { skyTop: '#0f172a', skyBot: '#0e7490', ground: '#1e293b', accent: '#22d3ee' },
    musicTempo: 138,
    chords: [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]] // Em - C - G - D
  },
  {
    id: 4,
    key: 'saga4',
    tag: 'Saga 4 • Levels 16–20',
    title: 'The Apocalypse',
    levels: 'Dimensional Rift → Obsidian Ruins → Abyssal Bridge',
    startLevel: 16,
    endLevel: 20,
    comicKey: 'comic_4',
    palette: { skyTop: '#2e1065', skyBot: '#701a75', ground: '#18181b', accent: '#c084fc' },
    musicTempo: 144,
    chords: [[48, 51, 55], [56, 60, 63], [51, 55, 58], [58, 62, 65]] // Cm - Ab - Eb - Bb
  }
];

export const LEVEL_CONFIGS = [
  // Saga 1 (1-4)
  { lv: 1, saga: 1, name: 'Maple Street Contact', bgKey: 'saga1_bg', boss: false, length: 3400 },
  { lv: 2, saga: 1, name: 'Tractor Beam Alley', bgKey: 'saga1_bg', boss: false, length: 3800 },
  { lv: 3, saga: 1, name: 'Suburban Blockade', bgKey: 'saga1_bg', boss: false, length: 4200 },
  { lv: 4, saga: 1, name: 'Mothership Showdown', bgKey: 'saga1_bg', boss: true, bossName: 'ALIEN MOTHERSHIP', length: 3600 },
  // Saga 2 (5-10)
  { lv: 5, saga: 2, name: 'Electromagnetic Superstorm', bgKey: 'saga2_bg_1', boss: false, length: 3800 },
  { lv: 6, saga: 2, name: 'Crustal Shift Quake', bgKey: 'saga2_bg_1', boss: false, length: 4100 },
  { lv: 7, saga: 2, name: 'Pyroclastic Ash Outrun', bgKey: 'saga2_bg_2', boss: false, length: 4400, chaser: 'PYROCLASTIC ASH WALL' },
  { lv: 8, saga: 2, name: 'Shattered Overpass', bgKey: 'saga2_bg_2', boss: false, length: 4400 },
  { lv: 9, saga: 2, name: 'Megatsunami Bridge Surge', bgKey: 'saga2_bg_3', boss: false, length: 4600, chaser: 'MEGATSUNAMI CREST' },
  { lv: 10, saga: 2, name: 'High Ground Evacuation Camp', bgKey: 'saga2_bg_4', boss: true, bossName: 'CATACLYSM MEGA-TREMOR', length: 4200 },
  // Saga 3 (11-15)
  { lv: 11, saga: 3, name: 'Perimeter Searchlights', bgKey: 'saga3_bg_1', boss: false, length: 4000 },
  { lv: 12, saga: 3, name: 'Cyber-Occupied Avenue', bgKey: 'saga3_bg_2', boss: false, length: 4300 },
  { lv: 13, saga: 3, name: 'Automated Assembly Line', bgKey: 'saga3_bg_3', boss: false, length: 4500 },
  { lv: 14, saga: 3, name: 'Tesla Grid Gauntlet', bgKey: 'saga3_bg_3', boss: false, length: 4700 },
  { lv: 15, saga: 3, name: 'AI Central Mainframe Core', bgKey: 'saga3_bg_4', boss: true, bossName: 'OMEGA AI CORE', length: 4200 },
  // Saga 4 (16-20)
  { lv: 16, saga: 4, name: 'The Dimensional Breach', bgKey: 'saga4_bg_1', boss: false, length: 4400 },
  { lv: 17, saga: 4, name: 'Floating Obsidian Monoliths', bgKey: 'saga4_bg_2', boss: false, length: 4600 },
  { lv: 18, saga: 4, name: 'Abyssal Suspension Bridge', bgKey: 'saga4_bg_3', boss: false, length: 4800 },
  { lv: 19, saga: 4, name: 'Void Meteor Storm', bgKey: 'saga4_bg_2', boss: false, length: 5000 },
  { lv: 20, saga: 4, name: 'Sanctuary Dawn Finale', bgKey: 'saga4_bg_4', boss: true, bossName: 'ABYSSAL OVERLORD', length: 4600 }
];

export const COMIC_PANELS = [
  { x: 0, y: 0, w: 1, h: 1, label: 'Full Issue Overview' },
  { x: 0, y: 0, w: 0.52, h: 0.54, label: 'Panel 1' },
  { x: 0, y: 0.46, w: 0.52, h: 0.54, label: 'Panel 2' },
  { x: 0.48, y: 0, w: 0.52, h: 1, label: 'Panel 3 — Action!' }
];

export function getHeroById(id) {
  return HEROES.find(h => h.id === id) || HEROES[0];
}

export function getSagaById(id) {
  return SAGAS[id - 1] || SAGAS[0];
}

export function getLevelConfig(lvNum) {
  return LEVEL_CONFIGS[lvNum - 1] || LEVEL_CONFIGS[0];
}

export function generateLevelEntities(cfg, groundY) {
  const platforms = [];
  const hazards = [];
  const enemies = [];
  const pickups = [];
  let boss = null;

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

    // Mid-level elevated platforms (with Saga-specific mechanics)
    if (segIdx > 0 && segIdx % 2 === 1) {
      const py = groundY - 125 - ((segIdx * 43) % 75);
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
        x: gx + 90,
        y: py,
        baseY: py,
        w: 195,
        h: 32,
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
        x: gx + 185,
        y: py,
        baseY: py,
        bobAmp,
        bobSpeed,
        bobPhase,
        w: 34,
        h: 30,
        kind: segIdx % 4 === 1 ? 'medkit' : 'cell',
        collected: false
      });
    }

    // Orange checkpoint flag halfway through
    if (Math.abs(gx - cfg.length * 0.5) < 350 && !pickups.some(p => p.kind === 'flag')) {
      pickups.push({ x: gx + 160, y: groundY, w: 36, h: 58, kind: 'flag', collected: false });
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
              y: groundY - 210,
              baseY: groundY - 210,
              slamY: groundY - 24,
              w: 66,
              h: 90,
              kind: 'crusher',
              cyclePeriod: 2.8,
              phase: (segIdx * 0.7) % 2.8,
              spriteIdx: 5
            });
          } else {
            hazards.push({
              x: gx + 225,
              y: groundY,
              w: 58,
              h: 118,
              kind: 'laser_gate',
              cyclePeriod: 3.0,
              activeWindow: 1.45,
              phase: (segIdx * 0.85) % 3.0,
              active: true,
              warning: false,
              spriteIdx: 3
            });
          }
        } else {
          hazards.push({
            x: gx + 220,
            y: groundY,
            w: 54,
            h: 42,
            kind: cfg.saga === 2 ? 'hydrant' : 'obstacle',
            spriteIdx: segIdx % 4
          });
        }
      }

      const enemyScale = cfg.saga === 1 ? 1.4 : 1.0;
      const eSize = Math.round(56 * enemyScale);
      const isFlyer = segIdx % 3 === 0;
      const flyBaseY = cfg.saga === 1 ? groundY - 165 : groundY - 150;
      enemies.push({
        x: gx + 310,
        y: isFlyer ? flyBaseY + 10 : groundY,
        w: eSize,
        h: eSize,
        vx: -95 - cfg.saga * 18,
        flying: isFlyer,
        baseY: flyBaseY,
        hp: 30 + cfg.saga * 15,
        maxHp: 30 + cfg.saga * 15,
        spriteIdx: segIdx % 6,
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

  // End-of-stage Boss if applicable
  if (cfg.boss) {
    const bossScale = cfg.saga === 1 ? 1.4 : 1.0;
    boss = {
      name: cfg.bossName,
      saga: cfg.saga,
      x: cfg.length - 180,
      y: cfg.saga === 1 ? groundY - 210 : groundY - 190,
      w: Math.round(150 * bossScale),
      h: Math.round(95 * bossScale),
      hp: 260 + cfg.saga * 90,
      maxHp: 260 + cfg.saga * 90,
      dir: -1,
      shootTimer: 1.2,
      phase: 1,
      riftAngle: 0
    };
  }

  return { platforms, hazards, enemies, pickups, boss };
}

/* =========================================================================
   LOCALSTORAGE SAVE PROGRESS (PERSISTS ACROSS SESSIONS)
   ========================================================================= */
const SAVE_KEY = 'family_escape_save_v1';

export function loadProgress() {
  const defaults = {
    highestLevel: 1,
    lastLevel: 1,
    bestScore: 0,
    selectedHeroId: 'cody',
    completedGame: false,
    levelStars: {}
  };
  try {
    const raw = window.localStorage?.getItem(SAVE_KEY);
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
    return {
      highestLevel: Math.max(1, Math.min(20, Number(parsed.highestLevel) || 1)),
      lastLevel: Math.max(1, Math.min(20, Number(parsed.lastLevel) || 1)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      selectedHeroId: HEROES.some(h => h.id === parsed.selectedHeroId) ? parsed.selectedHeroId : 'cody',
      completedGame: Boolean(parsed.completedGame),
      levelStars: cleanStars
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
    const next = {
      highestLevel: Math.max(cur.highestLevel, Number(patch.highestLevel) || cur.highestLevel),
      lastLevel: patch.lastLevel ? Math.max(1, Math.min(20, Number(patch.lastLevel))) : cur.lastLevel,
      bestScore: Math.max(cur.bestScore, Number(patch.bestScore) || cur.bestScore),
      selectedHeroId: patch.selectedHeroId || cur.selectedHeroId,
      completedGame: Boolean(cur.completedGame || patch.completedGame),
      levelStars: mergedStars
    };
    window.localStorage?.setItem(SAVE_KEY, JSON.stringify(next));
    return next;
  } catch (_) {
    return loadProgress();
  }
}

export function getTotalStars(save = null) {
  const s = save || loadProgress();
  return Object.values(s.levelStars || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
}

export function resetProgress() {
  try {
    window.localStorage?.removeItem(SAVE_KEY);
  } catch (_) {}
  return loadProgress();
}
