import { HEROES, SAGAS, LEVEL_CONFIGS, COMIC_PANELS } from './config.js';

// Canonical data now lives in ./config.js — re-exported for backwards compatibility
export { HEROES, SAGAS, LEVEL_CONFIGS, COMIC_PANELS };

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

    // Mid-level elevated platforms (calibrated headroom & reachable jump clearance for foreground scale)
    if (segIdx > 0 && segIdx % 2 === 1) {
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
        x: gx + 90,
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
        } else {
          hazards.push({
            x: gx + 220,
            y: groundY,
            w: cfg.saga === 2 ? 64 : 68,
            h: cfg.saga === 2 ? 52 : 54,
            kind: cfg.saga === 2 ? 'hydrant' : 'obstacle',
            spriteIdx: segIdx % 4
          });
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
   LOCALSTORAGE SAVE PROGRESS (PERSISTS ACROSS SESSIONS)
   ========================================================================= */
const SAVE_KEY = 'family_escape_save_v1';

export const DEFAULT_SETTINGS = {
  musicVolume: 0.8,
  sfxVolume: 0.9,
  screenShake: true,
  haptics: true,
  unlockAll: false
};

function cleanSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    if (Number.isFinite(Number(raw.musicVolume))) s.musicVolume = Math.max(0, Math.min(1, Number(raw.musicVolume)));
    if (Number.isFinite(Number(raw.sfxVolume))) s.sfxVolume = Math.max(0, Math.min(1, Number(raw.sfxVolume)));
    if (typeof raw.screenShake === 'boolean') s.screenShake = raw.screenShake;
    if (typeof raw.haptics === 'boolean') s.haptics = raw.haptics;
    if (typeof raw.unlockAll === 'boolean') s.unlockAll = raw.unlockAll;
  }
  return s;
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
    settings: { ...DEFAULT_SETTINGS }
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
    const cleanScores = {};
    if (parsed.levelScores && typeof parsed.levelScores === 'object') {
      Object.entries(parsed.levelScores).forEach(([k, v]) => {
        const lv = Number(k);
        const sc = Math.round(Number(v) || 0);
        if (lv >= 1 && lv <= 20 && sc > 0) cleanScores[lv] = sc;
      });
    }
    return {
      highestLevel: Math.max(1, Math.min(20, Number(parsed.highestLevel) || 1)),
      lastLevel: Math.max(1, Math.min(20, Number(parsed.lastLevel) || 1)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      selectedHeroId: HEROES.some(h => h.id === parsed.selectedHeroId) ? parsed.selectedHeroId : 'cody',
      completedGame: Boolean(parsed.completedGame),
      levelStars: cleanStars,
      levelScores: cleanScores,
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
    const next = {
      highestLevel: Math.max(cur.highestLevel, Number(patch.highestLevel) || cur.highestLevel),
      lastLevel: patch.lastLevel ? Math.max(1, Math.min(20, Number(patch.lastLevel))) : cur.lastLevel,
      bestScore: Math.max(cur.bestScore, Number(patch.bestScore) || cur.bestScore),
      selectedHeroId: patch.selectedHeroId || cur.selectedHeroId,
      completedGame: Boolean(cur.completedGame || patch.completedGame),
      levelStars: mergedStars,
      levelScores: mergedScores,
      settings: cleanSettings({ ...cur.settings, ...(patch.settings || {}) })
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

export function isLevelUnlocked(lvNum, save = null) {
  const s = save || loadProgress();
  if (s.settings?.unlockAll) return true;
  return Number(lvNum) <= Math.max(1, s.highestLevel || 1);
}

export function resetProgress() {
  // Keep audio/accessibility settings when clearing campaign progress
  const keepSettings = loadProgress().settings;
  try {
    window.localStorage?.removeItem(SAVE_KEY);
    window.localStorage?.setItem(SAVE_KEY, JSON.stringify({ ...loadProgress(), settings: keepSettings }));
  } catch (_) {}
  return loadProgress();
}
