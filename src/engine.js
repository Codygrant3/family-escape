import {
  HEROES,
  LEVEL_CONFIGS,
  getHeroById,
  getSagaById,
  getLevelConfig,
  generateLevelEntities,
  loadProgress,
  saveProgress
} from './levels.js';
import { audio } from './audio.js';
import { assets, SPRITE_MAP, getMappedSprite, getHeroAnimFrame, preloadSagaAssets } from './assets.js';
import { drawAnimatedHero } from './heroes.js';
import {
  comicState,
  openComicIssue,
  advanceComicPanel as comicAdvancePanel,
  prevComicPanel as comicPrevPanel,
  closeComicReader,
  renderComicFrame,
  showRadioBanter,
  clearRadioBanter
} from './comic.js';

/* =========================================================================
   CORE 2D PLATFORMER ENGINE & UNIFIED CENTER-BASED HITBOXES
   ========================================================================= */
let canvas = null;
let ctx = null;
let uiCallbacks = {
  onHudUpdate: () => {},
  onComicStatus: () => {},
  onReturnToMenu: () => {},
  onGameComplete: null
};

export const keys = { left: false, right: false, up: false, atk: false };

export const player = {
  x: 140,
  y: 300,
  vx: 0,
  vy: 0,
  w: 46,
  h: 68,
  facing: 1,
  hp: 100,
  maxHp: 100,
  od: 0,
  odActive: false,
  odTimer: 0,
  grounded: false,
  jumps: 0,
  walkPhase: 0,
  landSquash: 0,
  gliding: false,
  atkTimer: 0,
  specTimer: 0,
  invuln: 0,
  swapCooldown: 0,
  swapFlashTimer: 0,
  checkpointX: 140,
  checkpointY: 300
};

export { comicState };

let triggeredBanter = new Set();

function triggerBanterOnce(key) {
  if (triggeredBanter.has(key)) return;
  triggeredBanter.add(key);
  showRadioBanter(key, 3000);
}

const initialSave = loadProgress();

export const engineState = {
  selectedHeroId: initialSave.selectedHeroId || 'cody',
  selectedSagaId: getLevelConfig(initialSave.lastLevel).saga,
  gameState: 'menu', // 'menu' | 'comic' | 'playing' | 'paused'
  currentLevelIdx: Math.max(0, initialSave.lastLevel - 1),
  score: 0,
  cameraX: 0,
  shakeTimer: 0,
  lastTime: 0,
  levelElapsed: 0,
  meteorTimer: 2.2,
  chaserX: -600,
  combo: 0,
  comboTimer: 0,
  hitStop: 0,
  levelDeaths: 0,
  levelStartScore: 0,
  platforms: [],
  hazards: [],
  enemies: [],
  pickups: [],
  projectiles: [],
  particles: [],
  explosions: [],
  popups: [],
  meteors: [],
  boss: null
};

// Unified Center-Based Hitboxes (Verified +24px generous medkit pickup)
export function getPlayerRect() {
  return {
    x: player.x - player.w * 0.42,
    y: player.y - player.h,
    w: player.w * 0.84,
    h: player.h
  };
}

export function getPickupRect(p) {
  const pad = p.kind === 'medkit' ? 24 : 12;
  return {
    x: p.x - p.w * 0.5 - pad,
    y: p.y - p.h - pad,
    w: p.w + pad * 2,
    h: p.h + pad * 2
  };
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function resizeCanvas() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function setSelectedHero(id) {
  engineState.selectedHeroId = id;
  saveProgress({ selectedHeroId: id });
}

export function setSelectedSaga(id) {
  engineState.selectedSagaId = id;
}

export function openComicTransition(sagaId, targetLevel, galleryMode = false) {
  clearRadioBanter();
  engineState.gameState = 'comic';
  openComicIssue({
    issueId: sagaId,
    targetLevel,
    galleryMode,
    finalScore: engineState.score,
    onStatus: uiCallbacks.onComicStatus
  });
}

export function openVictoryEpilogue() {
  clearRadioBanter();
  engineState.gameState = 'comic';
  audio.setPaused(false);
  openComicIssue({
    issueId: 5,
    targetLevel: 20,
    galleryMode: true,
    finalScore: engineState.score,
    onStatus: uiCallbacks.onComicStatus
  });
}

export function advanceComicPanel() {
  comicAdvancePanel();
}

export function prevComicPanel() {
  comicPrevPanel();
}

export function launchFromComic() {
  if (comicState.issueId === 5) {
    returnToMenu();
    return;
  }
  closeComicReader();
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevel(comicState.targetLevel);
}

export function startMission() {
  const saga = getSagaById(engineState.selectedSagaId);
  engineState.currentLevelIdx = saga.startLevel - 1;
  engineState.score = 0;
  saveProgress({ lastLevel: saga.startLevel, selectedHeroId: engineState.selectedHeroId });
  audio.setPaused(false);
  audio.startMusic(saga.id);
  openComicTransition(saga.id, saga.startLevel, false);
}

export function continueMission() {
  const save = loadProgress();
  const targetLv = Math.max(1, Math.min(LEVEL_CONFIGS.length, save.lastLevel || save.highestLevel || 1));
  const cfg = getLevelConfig(targetLv);
  engineState.selectedSagaId = cfg.saga;
  engineState.currentLevelIdx = targetLv - 1;
  engineState.score = 0;
  audio.setPaused(false);
  audio.startMusic(cfg.saga);
  openComicTransition(cfg.saga, targetLv, false);
}

export async function launchSpecificLevel(lvNum) {
  const cfg = getLevelConfig(lvNum);
  engineState.selectedSagaId = cfg.saga;
  engineState.currentLevelIdx = cfg.lv - 1;
  engineState.score = 0;
  closeComicReader();
  const menuEl = document.getElementById('menu-overlay');
  const pauseEl = document.getElementById('pause-overlay');
  const missionsEl = document.getElementById('missions-overlay');
  if (menuEl) menuEl.classList.add('hidden');
  if (pauseEl) pauseEl.classList.add('hidden');
  if (missionsEl) missionsEl.classList.add('hidden');

  await preloadSagaAssets(cfg.saga);

  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevel(cfg.lv);
}

export function openComicGallery() {
  const saga = getSagaById(engineState.selectedSagaId);
  openComicTransition(saga.id, saga.startLevel, true);
}

export function pauseGame() {
  if (engineState.gameState !== 'playing') return;
  engineState.gameState = 'paused';
  audio.setPaused(true);
  const pauseEl = document.getElementById('pause-overlay');
  if (pauseEl) pauseEl.classList.remove('hidden');
}

export function resumeGame() {
  const pauseEl = document.getElementById('pause-overlay');
  if (pauseEl) pauseEl.classList.add('hidden');
  engineState.gameState = 'playing';
  audio.setPaused(false);
}

export function restartCurrentLevel() {
  const pauseEl = document.getElementById('pause-overlay');
  if (pauseEl) pauseEl.classList.add('hidden');
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevel(LEVEL_CONFIGS[engineState.currentLevelIdx].lv);
}

export function returnToMenu() {
  engineState.gameState = 'menu';
  closeComicReader();
  clearRadioBanter();
  audio.setPaused(true);
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  const pauseEl = document.getElementById('pause-overlay');
  const menuEl = document.getElementById('menu-overlay');
  if (hudEl) hudEl.style.display = 'none';
  if (touchEl) touchEl.style.display = 'none';
  if (pauseEl) pauseEl.classList.add('hidden');
  if (menuEl) menuEl.classList.remove('hidden');
  uiCallbacks.onReturnToMenu();
}

export function buildLevel(lvNum) {
  const cfg = getLevelConfig(lvNum);
  const hero = getHeroById(engineState.selectedHeroId);
  const groundY = Math.max(420, window.innerHeight - 96);

  engineState.currentLevelIdx = cfg.lv - 1;

  player.x = 140;
  player.y = groundY;
  player.vx = 0;
  player.vy = 0;
  player.maxHp = hero.hp;
  player.hp = hero.hp;
  player.grounded = true;
  player.jumps = 0;
  player.invuln = 0;
  player.atkTimer = 0;
  player.specTimer = 0;
  player.swapCooldown = 0;
  player.swapFlashTimer = 0;
  player.checkpointX = 140;
  player.checkpointY = groundY;

  engineState.cameraX = 0;
  engineState.levelElapsed = 0;
  engineState.meteorTimer = cfg.lv === 19 ? 1.15 : 2.1;
  engineState.chaserX = cfg.chaser ? -260 : -9999;
  engineState.combo = 0;
  engineState.comboTimer = 0;
  engineState.hitStop = 0;
  engineState.levelDeaths = 0;
  engineState.levelStartScore = engineState.score;
  engineState.projectiles = [];
  engineState.particles = [];
  engineState.explosions = [];
  engineState.popups = [];
  engineState.meteors = [];

  const entities = generateLevelEntities(cfg, groundY);
  engineState.platforms = entities.platforms;
  engineState.hazards = entities.hazards;
  engineState.enemies = entities.enemies;
  engineState.pickups = entities.pickups;
  engineState.boss = entities.boss;

  // Persist level progress to localStorage
  saveProgress({
    highestLevel: cfg.lv,
    lastLevel: cfg.lv,
    bestScore: engineState.score,
    selectedHeroId: engineState.selectedHeroId
  });

  // Ensure Saga assets are loaded if jumped directly into a level
  preloadSagaAssets(cfg.saga);

  // Reset per-level radio banter triggers & fire opening level callout if scripted
  triggeredBanter = new Set();
  clearRadioBanter();
  triggerBanterOnce(`lv${cfg.lv}_start`);

  audio.startMusic(cfg.saga);
  uiCallbacks.onHudUpdate();
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 60 + Math.random() * 200;
    engineState.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 60,
      life: 0.45 + Math.random() * 0.25,
      color,
      size: 4 + Math.random() * 4
    });
  }
}

function spawnPopup(x, y, text, color = '#facc15', scale = 1.0) {
  engineState.popups.push({
    x,
    y,
    vy: -62,
    text,
    color,
    scale,
    life: 0.85,
    maxLife: 0.85
  });
}

function spawnExplosion(x, y, size = 92, specOverride = null) {
  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx] || LEVEL_CONFIGS[0];
  const sagaMap = SPRITE_MAP[cfg.saga] || SPRITE_MAP[1];
  engineState.explosions.push({
    x,
    y,
    size,
    life: 0.42,
    maxLife: 0.42,
    spec: specOverride || sagaMap.explosion || null,
    color: getSagaById(cfg.saga).palette.accent
  });
}

const COMIC_HIT_VERBS = ['POW!', 'ZAP!', 'BAM!', 'WHAM!', 'KAPOW!'];

function registerEnemyKill(e, verb = null) {
  engineState.combo = Math.min(8, engineState.combo + 1);
  engineState.comboTimer = 3.2;
  const pts = 150 * engineState.combo;
  engineState.score += pts;
  player.od = Math.min(100, player.od + 16);
  engineState.hitStop = 0.032;
  spawnExplosion(e.x, e.y - e.h * 0.5, 96);
  const word = verb || COMIC_HIT_VERBS[engineState.combo % COMIC_HIT_VERBS.length];
  spawnPopup(e.x, e.y - e.h - 10, `${word} +${pts}`, '#facc15', 1.08);
  if (engineState.combo >= 2) {
    spawnPopup(e.x, e.y - e.h - 36, `${engineState.combo}x COMBO!`, '#38bdf8', 1.15);
  }
}

function damageBoss(dmg, hitX, hitY, color = '#38bdf8') {
  const boss = engineState.boss;
  if (!boss || boss.hp <= 0) return false;
  if (boss.shielded) {
    spawnParticles(hitX, hitY, '#22d3ee', 10);
    spawnPopup(hitX, hitY - 24, 'SHIELDED!', '#22d3ee', 0.95);
    audio.sfx('page');
    return false;
  }
  boss.hp = Math.max(0, boss.hp - dmg);
  boss.hitFlash = 0.14;
  spawnParticles(hitX, hitY, color, 12);
  if (boss.hp <= 0) {
    engineState.score += 1200;
    engineState.hitStop = 0.075;
    engineState.shakeTimer = 0.55;
    audio.sfx('krakoom');
    const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx] || LEVEL_CONFIGS[0];
    const burstSpec = cfg.lv === 20 ? SPRITE_MAP[4].dawnBurst : null;
    spawnExplosion(boss.x, boss.y, 210, burstSpec);
    spawnExplosion(boss.x - 45, boss.y - 25, 130);
    spawnExplosion(boss.x + 45, boss.y + 15, 130);
    spawnPopup(boss.x, boss.y - 50, 'BOSS DEFEATED! +1200', '#4ade80', 1.35);
  }
  return true;
}

export function damagePlayer(amt) {
  if (player.invuln > 0 || player.odActive) return;
  player.hp = Math.max(0, player.hp - amt);
  player.invuln = 1.05;
  engineState.combo = 0;
  engineState.comboTimer = 0;
  engineState.shakeTimer = 0.25;
  audio.sfx('hit');
  spawnParticles(player.x, player.y - 34, '#ef4444', 12);
  spawnPopup(player.x, player.y - 68, `-${amt}`, '#f87171', 0.95);
  if (player.hp <= 0) {
    // Respawn at checkpoint with 65% HP
    engineState.levelDeaths++;
    player.hp = Math.round(player.maxHp * 0.65);
    player.x = player.checkpointX;
    player.y = player.checkpointY - 10;
    player.vx = 0;
    player.vy = 0;
    player.invuln = 1.5;
    spawnPopup(player.x, player.y - 78, 'CHECKPOINT RESPAWN!', '#f59e0b', 1.05);
  }
  uiCallbacks.onHudUpdate();
}

export function triggerJump() {
  if (engineState.gameState !== 'playing') return;
  const hero = getHeroById(engineState.selectedHeroId);
  const maxJumps = hero.id === 'megan' ? 2 : 1;
  if (player.grounded || player.jumps < maxJumps) {
    player.vy = -hero.jump;
    player.grounded = false;
    player.jumps++;
    audio.sfx('jump');
    spawnParticles(player.x, player.y, '#38bdf8', 6);
  }
}

export function swapHero(targetIdOrDir = 1) {
  if (engineState.gameState !== 'playing') return false;
  if (player.swapCooldown > 0) return false;

  const curIdx = Math.max(0, HEROES.findIndex(h => h.id === engineState.selectedHeroId));
  let nextHero = null;
  if (typeof targetIdOrDir === 'string') {
    nextHero = HEROES.find(h => h.id === targetIdOrDir) || null;
  } else {
    const dir = targetIdOrDir < 0 ? -1 : 1;
    nextHero = HEROES[(curIdx + dir + HEROES.length) % HEROES.length];
  }
  if (!nextHero || nextHero.id === engineState.selectedHeroId) return false;

  // Preserve exact HP percentage across different hero HP pools
  const hpRatio = Math.max(0.05, Math.min(1, player.hp / Math.max(1, player.maxHp)));
  engineState.selectedHeroId = nextHero.id;
  player.maxHp = nextHero.hp;
  player.hp = Math.max(1, Math.min(nextHero.hp, Math.round(hpRatio * nextHero.hp)));

  // Preserve momentum; if tagging Megan mid-air, ensure her double-jump glide is available
  if (nextHero.id === 'megan' && !player.grounded) {
    player.jumps = Math.min(player.jumps, 1);
  }
  player.gliding = false;
  player.swapCooldown = 0.28;
  player.swapFlashTimer = 0.28;
  player.invuln = Math.max(player.invuln, 0.28);
  player.landSquash = 0.5;

  saveProgress({ selectedHeroId: nextHero.id });
  audio.sfx('swap');
  spawnParticles(player.x, player.y - 34, nextHero.color || '#facc15', 14);
  spawnParticles(player.x, player.y - 34, '#ffffff', 8);
  spawnPopup(player.x, player.y - 84, `⇄ ${nextHero.name.toUpperCase()}!`, nextHero.color || '#facc15', 1.12);
  uiCallbacks.onHudUpdate();
  return true;
}

function getHeroProjectileSpec(heroId) {
  switch (heroId) {
    case 'cody':
      return { style: 'shield', color: '#38bdf8', accent: '#facc15', speed: 680, dmg: 34, size: 1.1 };
    case 'megan':
      return { style: 'star', color: '#f472b6', accent: '#fef08a', speed: 700, dmg: 30, size: 1.05 };
    case 'shep':
      return { style: 'lightning', color: '#f59e0b', accent: '#fef08a', speed: 780, dmg: 32, size: 1.1 };
    case 'scooby':
      return { style: 'magma', color: '#fb923c', accent: '#fef08a', speed: 620, dmg: 40, size: 1.2 };
    case 'brigitte':
      return { style: 'sonic', color: '#38bdf8', accent: '#fb923c', speed: 650, dmg: 32, size: 1.15 };
    case 'charlie':
      return { style: 'plasma', color: '#10b981', accent: '#bbf7d0', speed: 740, dmg: 30, size: 1.0 };
    default:
      return { style: 'plasma', color: '#38bdf8', accent: '#e0f2fe', speed: 680, dmg: 32, size: 1.0 };
  }
}

function getEnemyProjectileSpec(sagaId, isFlying, isBoss) {
  if (sagaId === 1) {
    return isFlying || isBoss
      ? { style: 'laser', color: '#d946ef', accent: '#f5d0fe', speed: isBoss ? 430 : 390 }
      : { style: 'plasma', color: '#4ade80', accent: '#dcfce7', speed: 390 };
  }
  if (sagaId === 2) {
    return { style: 'magma', color: '#f97316', accent: '#fef08a', speed: isBoss ? 420 : 380 };
  }
  if (sagaId === 3) {
    return isFlying
      ? { style: 'laser', color: '#ef4444', accent: '#fecaca', speed: 430 }
      : { style: 'lightning', color: '#22d3ee', accent: '#ecfeff', speed: isBoss ? 440 : 400 };
  }
  return { style: 'void', color: '#c084fc', accent: '#f5d0fe', speed: isBoss ? 440 : 410 };
}

export function triggerAttack() {
  if (engineState.gameState !== 'playing' || player.atkTimer > 0) return;
  const id = engineState.selectedHeroId;
  player.atkTimer = player.odActive ? 0.12 : 0.18;
  audio.sfx('attack');

  // Close-range melee cleave
  const reach = {
    x: player.facing > 0 ? player.x : player.x - 90,
    y: player.y - 72,
    w: 90,
    h: 68
  };
  engineState.enemies.forEach(e => {
    if (e.hp > 0 && rectsOverlap(reach, { x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h })) {
      e.hp -= player.odActive ? 75 : 42;
      e.hitFlash = 0.14;
      spawnParticles(e.x, e.y - 28, '#facc15', 10);
      if (e.hp <= 0) {
        registerEnemyKill(e, 'SMASH!');
      }
    }
  });
  const boss = engineState.boss;
  if (boss && boss.hp > 0 && rectsOverlap(reach, { x: boss.x - boss.w * 0.5, y: boss.y - boss.h * 0.5, w: boss.w, h: boss.h })) {
    damageBoss(player.odActive ? 65 : 35, boss.x, boss.y, '#38bdf8');
  }

  // Emit fast hero comic projectile on every attack (twin volley in Overdrive!)
  const spec = getHeroProjectileSpec(id);
  const muzzleX = player.x + player.facing * 32;
  const muzzleY = player.y - (id === 'charlie' || id === 'brigitte' || id === 'scooby' ? 28 : 42);
  const angles = player.odActive ? [-0.1, 0.1] : [0];
  angles.forEach(ang => {
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(ang) * player.facing * spec.speed,
      vy: Math.sin(ang) * spec.speed,
      friendly: true,
      life: 1.25,
      dmg: player.odActive ? Math.round(spec.dmg * 1.4) : spec.dmg,
      style: spec.style,
      color: spec.color,
      accent: spec.accent,
      size: spec.size
    });
  });
  spawnParticles(muzzleX, muzzleY, spec.color, 4);

  // Cody Shield Bash & Brigitte Sonic Bark deflect enemy projectiles!
  if (id === 'cody' || id === 'brigitte') {
    engineState.projectiles.forEach(pr => {
      if (!pr.friendly && Math.abs(pr.x - (player.x + player.facing * 42)) < 64 && Math.abs(pr.y - (player.y - 34)) < 56) {
        pr.friendly = true;
        pr.vx = player.facing * 640;
        pr.vy *= -0.35;
        pr.color = '#38bdf8';
        pr.accent = '#fef08a';
        pr.dmg = 55;
        spawnParticles(pr.x, pr.y, '#38bdf8', 10);
      }
    });
  }
}

export function triggerSpecial() {
  if (engineState.gameState !== 'playing') return;
  if (player.od >= 100 && !player.odActive) {
    player.odActive = true;
    player.odTimer = 6.0;
    player.od = 0;
    audio.overdrive = true;
    spawnParticles(player.x, player.y - 34, '#a855f7', 24);
    return;
  }
  if (player.specTimer > 0) return;
  player.specTimer = 0.38;
  const id = engineState.selectedHeroId;

  // Signature hero abilities from SELECT YOUR HERO cards
  if (id === 'shep') {
    player.invuln = Math.max(player.invuln, 0.65);
    player.vx = player.facing * 760;
  } else if (id === 'scooby') {
    player.vx = player.facing * 520;
    engineState.shakeTimer = 0.2;
    spawnParticles(player.x, player.y - 10, '#f59e0b', 18);
    engineState.enemies.forEach(e => {
      if (e.hp > 0 && Math.abs(e.x - player.x) < 175) {
        e.hp -= 60;
        if (e.hp <= 0) engineState.score += 150;
      }
    });
  } else if (id === 'brigitte') {
    engineState.projectiles.forEach(pr => {
      if (!pr.friendly && Math.abs(pr.x - player.x) < 200) {
        pr.friendly = true;
        pr.vx = player.facing * 640;
        pr.color = '#38bdf8';
        pr.accent = '#fef08a';
        pr.dmg = 55;
      }
    });
    player.vx = player.facing * 420;
  } else {
    player.vx = player.facing * 640;
  }

  audio.sfx('ufo');
  const spec = getHeroProjectileSpec(id);
  const muzzleX = player.x + player.facing * 32;
  const muzzleY = player.y - (id === 'charlie' ? 24 : 38);

  // High-volume 3-shot signature barrage on Special!
  const spread =
    id === 'shep'
      ? [
          { ang: 0, dy: -10 },
          { ang: 0, dy: 8 },
          { ang: -0.14, dy: -4 }
        ]
      : [
          { ang: -0.18, dy: -6 },
          { ang: 0, dy: 0 },
          { ang: 0.18, dy: 6 }
        ];

  spread.forEach(s => {
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY + s.dy,
      vx: Math.cos(s.ang) * player.facing * (spec.speed + 60),
      vy: Math.sin(s.ang) * (spec.speed + 60),
      friendly: true,
      life: 1.35,
      dmg: Math.round(spec.dmg * 1.35),
      style: spec.style,
      color: spec.color,
      accent: spec.accent,
      size: spec.size * 1.22
    });
  });
  spawnParticles(muzzleX, muzzleY, spec.accent, 10);
}

export function update(dt) {
  if (engineState.gameState !== 'playing') return;

  // Micro hit-stop for weighty arcade impacts while keeping explosions/popups smooth
  if (engineState.hitStop > 0) {
    engineState.hitStop = Math.max(0, engineState.hitStop - dt);
    return;
  }

  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx];
  const hero = getHeroById(engineState.selectedHeroId);
  const groundY = Math.max(420, window.innerHeight - 96);

  engineState.levelElapsed += dt;
  const elapsed = engineState.levelElapsed;

  if (engineState.comboTimer > 0) {
    engineState.comboTimer -= dt;
    if (engineState.comboTimer <= 0) engineState.combo = 0;
  }

  if (player.invuln > 0) player.invuln -= dt;
  if (player.atkTimer > 0) player.atkTimer -= dt;
  if (player.specTimer > 0) player.specTimer -= dt;
  if (player.swapCooldown > 0) player.swapCooldown = Math.max(0, player.swapCooldown - dt);
  if (player.swapFlashTimer > 0) player.swapFlashTimer = Math.max(0, player.swapFlashTimer - dt);
  if (engineState.shakeTimer > 0) engineState.shakeTimer -= dt;

  // Support hold-to-rapid-fire on Attack (J / Z / Touch Attack)
  if (keys.atk && player.atkTimer <= 0) {
    triggerAttack();
  }

  if (player.odActive) {
    player.odTimer -= dt;
    if (player.odTimer <= 0) {
      player.odActive = false;
      audio.overdrive = false;
    }
  }

  // Update dynamic platforms (Saga 4 Floating Obsidian Monoliths) & synced pickups
  for (const p of engineState.platforms) {
    if (p.kind === 'monolith' && p.bobAmp > 0) {
      p.prevY = p.y;
      p.y = p.baseY + Math.sin(elapsed * p.bobSpeed + p.bobPhase) * p.bobAmp;
    }
  }
  for (const item of engineState.pickups) {
    if (!item.collected && item.bobAmp > 0) {
      item.y = item.baseY + Math.sin(elapsed * item.bobSpeed + item.bobPhase) * item.bobAmp;
    }
  }

  // Horizontal movement
  const spd = hero.speed * (player.odActive ? 1.25 : 1.0);
  if (keys.left) {
    player.vx = -spd;
    player.facing = -1;
  } else if (keys.right) {
    player.vx = spd;
    player.facing = 1;
  } else {
    player.vx *= 0.78;
  }

  player.x = Math.max(40, player.x + player.vx * dt);

  // Gravity & Megan glide
  const wasGrounded = player.grounded;
  let grav = 1650;
  player.gliding = hero.id === 'megan' && !player.grounded && player.vy > 0 && keys.up;
  if (player.gliding) grav = 420;
  player.vy += grav * dt;
  const prevY = player.y;
  player.y += player.vy * dt;
  player.grounded = false;

  // Platform collisions (including Saga 3 Conveyor Belts & Saga 4 Floating Monoliths)
  for (const p of engineState.platforms) {
    if (p.fallen) continue;
    if (p.kind === 'crumble' && p.crumbleTimer > 0) {
      p.crumbleTimer += dt;
      if (p.crumbleTimer > 1.3) {
        p.fallen = true;
        continue;
      }
    }
    const landingTolerance = p.kind === 'monolith' ? 18 : 10;
    if (
      player.vy >= 0 &&
      prevY <= (p.prevY ?? p.y) + landingTolerance &&
      player.y >= p.y &&
      player.x + 18 > p.x &&
      player.x - 18 < p.x + p.w
    ) {
      if (!wasGrounded && player.vy > 220) {
        player.landSquash = 1.0;
      }
      player.y = p.y;
      player.vy = 0;
      player.grounded = true;
      player.jumps = 0;
      if (p.kind === 'crumble' && p.crumbleTimer === 0) p.crumbleTimer = 0.01;
      if (p.kind === 'conveyor' && p.conveyorSpeed) {
        player.x = Math.max(40, player.x + p.conveyorSpeed * dt);
      }
    }
  }

  // Update hand-drawn animation phase & landing squash decay
  if (player.grounded && Math.abs(player.vx) > 25) {
    player.walkPhase += Math.abs(player.vx) * dt * 0.058;
  }
  if (player.landSquash > 0) {
    player.landSquash = Math.max(0, player.landSquash - dt * 5.5);
  }

  // Pit fall check
  if (player.y > window.innerHeight + 80) {
    damagePlayer(35);
    player.x = player.checkpointX;
    player.y = player.checkpointY - 20;
    player.vy = 0;
  }

  // Disaster Chaser (Levels 7 & 9)
  if (cfg.chaser) {
    engineState.chaserX += 210 * dt;
    if (player.x - 40 < engineState.chaserX) damagePlayer(30);
  }

  // Pickups (Unified center-based hitbox + verified Medkit +24px pad & instant +35 HP healing)
  const pRect = getPlayerRect();
  for (const item of engineState.pickups) {
    if (item.collected) continue;
    if (rectsOverlap(pRect, getPickupRect(item))) {
      item.collected = true;
      if (item.kind === 'medkit') {
        player.hp = Math.min(player.maxHp, player.hp + 35);
        engineState.score += 100;
        audio.sfx('heal');
        spawnParticles(item.x, item.y - 16, '#22c55e', 14);
        spawnPopup(item.x, item.y - 36, '+35 HP!', '#4ade80', 1.1);
      } else if (item.kind === 'cell') {
        player.od = Math.min(100, player.od + 35);
        engineState.score += 120;
        audio.sfx('heal');
        spawnParticles(item.x, item.y - 16, '#38bdf8', 12);
        spawnPopup(item.x, item.y - 36, '+OD CHARGE!', '#38bdf8', 1.0);
      } else if (item.kind === 'flag') {
        player.checkpointX = item.x;
        player.checkpointY = item.y;
        engineState.score += 250;
        audio.sfx('heal');
        spawnParticles(item.x, item.y - 30, '#f59e0b', 16);
        spawnPopup(item.x, item.y - 68, 'CHECKPOINT! +250', '#fb923c', 1.15);
        triggerBanterOnce('checkpoint');
      }
    }
  }

  // Hazards (including Saga 3 Timed Laser Gates & Overhead Factory Crushers)
  for (const h of engineState.hazards) {
    if (h.kind === 'laser_gate') {
      const tCycle = (elapsed + h.phase) % h.cyclePeriod;
      h.active = tCycle < h.activeWindow;
      h.warning = !h.active && tCycle > h.cyclePeriod - 0.5;
      if (h.active) {
        // Charlie's Low Sprint slips cleanly underneath cyber laser gates!
        const charlieLowSlip =
          hero.id === 'charlie' && player.grounded && (Math.abs(player.vx) > 220 || player.specTimer > 0);
        if (!charlieLowSlip) {
          const gRect = { x: h.x - h.w * 0.35, y: h.y - h.h, w: h.w * 0.7, h: h.h };
          if (rectsOverlap(pRect, gRect)) damagePlayer(22);
        }
      }
      continue;
    }

    if (h.kind === 'crusher') {
      const tCycle = (elapsed + h.phase) % h.cyclePeriod;
      h.shaking = false;
      if (tCycle < 1.1) {
        h.y = h.baseY;
      } else if (tCycle < 1.55) {
        h.y = h.baseY;
        h.shaking = true;
      } else if (tCycle < 1.82) {
        const frac = (tCycle - 1.55) / 0.27;
        h.y = h.baseY + (h.slamY - h.baseY) * frac;
      } else if (tCycle < 2.15) {
        h.y = h.slamY;
      } else {
        const frac = (tCycle - 2.15) / (h.cyclePeriod - 2.15);
        h.y = h.slamY + (h.baseY - h.slamY) * frac;
      }
      const cRect = { x: h.x - h.w * 0.42, y: h.y - h.h * 0.5, w: h.w * 0.84, h: h.h * 0.9 };
      if (rectsOverlap(pRect, cRect)) damagePlayer(24);
      continue;
    }

    if (h.kind === 'fissure') {
      const fRect = { x: h.x + 8, y: h.y - 4, w: Math.max(12, h.w - 16), h: h.h };
      if (rectsOverlap(pRect, fRect)) damagePlayer(20);
      continue;
    }

    const hRect = { x: h.x - h.w * 0.4, y: h.y - h.h * 0.85, w: h.w * 0.8, h: h.h * 0.85 };
    if (rectsOverlap(pRect, hRect)) {
      if (h.kind === 'hydrant') {
        player.vy = -780;
        player.grounded = false;
        audio.sfx('jump');
      } else {
        damagePlayer(20);
      }
    }
  }

  // Saga 4 Void Meteors (Levels 17–20 + extra intensity in Level 19 & Boss Phase 2)
  const meteorActive =
    (cfg.saga === 4 && cfg.lv >= 17) ||
    (engineState.boss && engineState.boss.phase === 2);
  if (meteorActive) {
    engineState.meteorTimer -= dt;
    if (engineState.meteorTimer <= 0) {
      const interval =
        cfg.lv === 19
          ? 1.15
          : engineState.boss?.phase === 2
          ? 1.35
          : 2.35;
      engineState.meteorTimer = interval + Math.random() * 0.55;
      const targetX = player.x + 180 + Math.random() * 420;
      engineState.meteors.push({
        x: targetX + 180,
        y: -50,
        targetX,
        groundY,
        vx: -145,
        vy: 330,
        size: 56,
        alive: true
      });
    }
  }
  for (const m of engineState.meteors) {
    if (!m.alive) continue;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const mRect = { x: m.x - 22, y: m.y - 22, w: 44, h: 44 };
    if (rectsOverlap(pRect, mRect)) {
      m.alive = false;
      damagePlayer(20);
      spawnParticles(m.x, m.y, '#c084fc', 14);
    } else if (m.y >= m.groundY - 12) {
      m.alive = false;
      spawnParticles(m.x, m.groundY - 10, '#a855f7', 12);
    }
  }
  engineState.meteors = engineState.meteors.filter(m => m.alive);

  // Enemies (dynamic hero-facing AI + animated stride/hover/recoil state)
  let nearbyCount = 0;
  for (const e of engineState.enemies) {
    if (e.hp <= 0) continue;
    const distToPlayer = Math.abs(e.x - player.x);
    if (distToPlayer < 620) nearbyCount++;

    // Advance animation phase, recoil, and hit-flash timers
    e.animPhase = (e.animPhase || (e.spriteIdx || 0) * 1.7) + dt * (e.flying ? 6.5 : 10.5);
    if (e.recoilTimer > 0) e.recoilTimer = Math.max(0, e.recoilTimer - dt);
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    // Face the hero when engaging/shooting; otherwise face movement direction
    const dirToHero = player.x < e.x ? -1 : 1;
    e.facing = distToPlayer < 780 ? dirToHero : e.vx < 0 ? -1 : 1;

    // Move briskly toward/across the hero's lane
    e.x += e.vx * dt;
    if (e.flying) {
      e.y = e.baseY + Math.sin(elapsed * 3.8 + (e.spriteIdx || 0) * 1.3 + e.x * 0.008) * 26;
    }
    if (e.x < engineState.cameraX - 160) e.hp = 0;

    e.shootCd -= dt;
    if (e.shootCd <= 0 && distToPlayer < 740) {
      e.shootCd = Math.max(1.15, 1.75 - cfg.saga * 0.14);
      e.facing = dirToHero;
      e.recoilTimer = 0.2;
      if (cfg.saga === 1) audio.sfx('ufo');
      const eSpec = getEnemyProjectileSpec(cfg.saga, e.flying, false);
      e.muzzleColor = eSpec.color;
      const emitX = e.x + e.facing * 26;
      const emitY = e.y - (e.flying ? 18 : 30);

      if (e.flying) {
        // Flying UFOs / Drones / Wraiths fire aimed twin energy bursts!
        const aim = Math.atan2(player.y - 36 - emitY, player.x - emitX);
        [-0.12, 0.12].forEach(off => {
          engineState.projectiles.push({
            x: emitX,
            y: emitY,
            vx: Math.cos(aim + off) * eSpec.speed,
            vy: Math.sin(aim + off) * eSpec.speed,
            friendly: false,
            life: 2.3,
            style: eSpec.style,
            color: eSpec.color,
            accent: eSpec.accent,
            size: 1.05
          });
        });
      } else {
        // Ground troopers fire brisk plasma/laser bolts directly from their weapon side!
        engineState.projectiles.push({
          x: emitX,
          y: emitY,
          vx: e.facing * eSpec.speed,
          vy: 0,
          friendly: false,
          life: 2.2,
          style: eSpec.style,
          color: eSpec.color,
          accent: eSpec.accent,
          size: 1.05
        });
      }
      spawnParticles(emitX, emitY, eSpec.color, 5);
    }

    const eRect = { x: e.x - e.w * 0.42, y: e.y - e.h * 0.9, w: e.w * 0.84, h: e.h * 0.9 };
    if (rectsOverlap(pRect, eRect)) {
      // Stomp check
      if (player.vy > 80 && prevY <= e.y - e.h * 0.45) {
        e.hp -= 50;
        e.hitFlash = 0.16;
        player.vy = -520;
        audio.sfx('attack');
        spawnParticles(e.x, e.y - 24, '#4ade80', 12);
        if (e.hp <= 0) {
          registerEnemyKill(e, 'STOMP!');
        } else {
          spawnPopup(e.x, e.y - e.h - 10, 'STOMP!', '#4ade80', 1.0);
        }
      } else {
        damagePlayer(18);
      }
    }
  }

  // Boss Logic (All 4 Signature Multi-Phase Saga Bosses!)
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    nearbyCount += 3;
    const bossNear = Math.abs(boss.x - player.x) < 880;
    if (bossNear) {
      triggerBanterOnce(`lv${cfg.lv}_boss`);
    }

    // Universal Phase 2 Trigger at <=50% HP with unique Saga-specific escalations!
    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      engineState.shakeTimer = 0.5;
      engineState.hitStop = 0.055;
      audio.sfx('krakoom');
      spawnExplosion(boss.x, boss.y, 160);
      spawnPopup(boss.x, boss.y - 68, 'PHASE 2 OVERLOAD!', '#f43f5e', 1.3);

      if (cfg.lv === 4) {
        // Lv 4 Alien Mothership Phase 2: deploys 2 interceptor UFO drones!
        [-140, 140].forEach((dx, i) => {
          engineState.enemies.push({
            x: boss.x + dx,
            y: boss.y + 40,
            w: 76,
            h: 76,
            vx: -115,
            flying: true,
            baseY: groundY - 175 - i * 28,
            hp: 45,
            maxHp: 45,
            spriteIdx: 2 + i,
            shootCd: 0.9 + i * 0.4
          });
        });
        showRadioBanter(
          { heroId: 'cody', tag: 'PHASE 2 • MOTHERSHIP', text: 'Mothership deploying interceptor UFOs—watch its tractor beam!' },
          3000
        );
      } else if (cfg.lv === 10) {
        showRadioBanter(
          { heroId: 'scooby', tag: 'PHASE 2 • MEGA-TREMOR', text: 'Woof! Massive quake surge—jump over the seismic shockwaves!' },
          3000
        );
      } else if (cfg.lv === 15) {
        showRadioBanter(
          { heroId: 'megan', tag: 'PHASE 2 • OMEGA CORE', text: 'Omega Core overcharging! Strike fast when its holo-shield drops!' },
          3000
        );
      } else if (cfg.lv === 20) {
        showRadioBanter(
          { heroId: 'all', tag: 'PHASE 2 • RIFT CLOSING', text: 'The Abyssal Rift is surging! Dodge the void fan and seal it shut!' },
          3000
        );
      }
    }

    // Boss-specific signature mechanics
    boss.beamActive = false;
    boss.beamWarn = false;
    boss.shielded = false;

    if (cfg.lv === 4 && bossNear) {
      // Lv 4 Alien Mothership: Sweeping Green Tractor Beam directly below hull
      const period = boss.phase === 2 ? 3.2 : 4.2;
      const tBeam = elapsed % period;
      if (tBeam > period - 1.35) {
        boss.beamActive = true;
        const beamRect = { x: boss.x - 44, y: boss.y + 10, w: 88, h: Math.max(80, groundY - boss.y) };
        if (rectsOverlap(pRect, beamRect)) {
          damagePlayer(18);
          player.vy = -340;
        }
      } else if (tBeam > period - 1.95) {
        boss.beamWarn = true;
      }
    } else if (cfg.lv === 10 && bossNear) {
      // Lv 10 Cataclysm Mega-Tremor: Seismic ground-slam shockwaves & falling boulders
      boss.slamTimer = (boss.slamTimer ?? 2.6) - dt;
      if (boss.slamTimer <= 0) {
        boss.slamTimer = boss.phase === 2 ? 2.5 : 3.4;
        engineState.shakeTimer = 0.35;
        audio.sfx('kraaak');
        spawnExplosion(boss.x, groundY - 22, 125);
        spawnPopup(boss.x, groundY - 76, 'SEISMIC SLAM!', '#f97316', 1.15);
        [-1, 1].forEach(dir => {
          engineState.projectiles.push({
            x: boss.x + dir * 30,
            y: groundY - 18,
            vx: dir * (boss.phase === 2 ? 430 : 350),
            vy: 0,
            friendly: false,
            life: 2.2,
            style: 'magma',
            color: '#f97316',
            accent: '#fef08a',
            size: 1.35
          });
        });
        const count = boss.phase === 2 ? 3 : 2;
        for (let b = 0; b < count; b++) {
          const tx = player.x + (b - 1) * 170 + 60;
          engineState.meteors.push({
            x: tx + 90,
            y: -40 - b * 55,
            targetX: tx,
            groundY,
            vx: -70,
            vy: 340,
            size: 50,
            alive: true
          });
        }
      }
    } else if (cfg.lv === 15 && bossNear) {
      // Lv 15 Omega AI Core: Cycling Cyan Holo-Shield barrier
      const onDur = boss.phase === 2 ? 1.85 : 2.3;
      const offDur = boss.phase === 2 ? 2.75 : 3.2;
      const tShield = elapsed % (onDur + offDur);
      boss.shielded = tShield < onDur;
    }

    boss.facing = player.x < boss.x ? -1 : 1;
    if (boss.recoilTimer > 0) boss.recoilTimer = Math.max(0, boss.recoilTimer - dt);
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    boss.riftAngle = (boss.riftAngle || 0) + dt * (boss.phase === 2 ? 3.2 : 1.4);
    const bossSpd = boss.phase === 2 ? 195 : 130;
    boss.x += boss.dir * bossSpd * dt;
    if (boss.x < cfg.length - 520) boss.dir = 1;
    if (boss.x > cfg.length - 120) boss.dir = -1;
    boss.shootTimer -= dt;
    if (boss.shootTimer <= 0 && Math.abs(boss.x - player.x) < 820) {
      boss.shootTimer = boss.phase === 2 ? 0.92 : 1.12;
      boss.recoilTimer = 0.22;
      if (cfg.saga === 1) audio.sfx('ufo');
      const bSpec = getEnemyProjectileSpec(cfg.saga, true, true);
      const ang = Math.atan2(player.y - 34 - boss.y, player.x - boss.x);
      const fan = boss.phase === 2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.2, 0, 0.2];
      fan.forEach((offset, idx) => {
        const useAlt = cfg.saga === 1 && idx === 1;
        engineState.projectiles.push({
          x: boss.x,
          y: boss.y + 20,
          vx: Math.cos(ang + offset) * bSpec.speed,
          vy: Math.sin(ang + offset) * bSpec.speed,
          friendly: false,
          life: 2.6,
          style: useAlt ? 'plasma' : bSpec.style,
          color: boss.phase === 2 ? '#c084fc' : useAlt ? '#4ade80' : bSpec.color,
          accent: boss.phase === 2 ? '#f5d0fe' : bSpec.accent,
          size: 1.25
        });
      });
      spawnParticles(boss.x, boss.y + 20, bSpec.color, 8);
    }
  }

  // Projectiles
  for (const pr of engineState.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.friendly) {
      engineState.enemies.forEach(e => {
        if (pr.life > 0 && e.hp > 0 && Math.abs(pr.x - e.x) < 40 && Math.abs(pr.y - (e.y - 28)) < 40) {
          e.hp -= pr.dmg || 40;
          e.hitFlash = 0.14;
          pr.life = 0;
          spawnParticles(e.x, e.y - 28, pr.color || '#38bdf8', 12);
          if (e.hp <= 0) {
            registerEnemyKill(e);
          }
        }
      });
      if (pr.life > 0 && boss && boss.hp > 0 && Math.abs(pr.x - boss.x) < 84 && Math.abs(pr.y - boss.y) < 58) {
        const hit = damageBoss(pr.dmg || 36, pr.x, pr.y, pr.color || '#38bdf8');
        if (!hit && boss.shielded) {
          // Deflect hero bolt harmlessly off Omega Core's cyan holo-shield
          pr.vx = -pr.vx * 0.7;
          pr.vy = -180;
          pr.life = Math.min(pr.life, 0.25);
        } else {
          pr.life = 0;
          engineState.score += 50;
        }
      }
    } else if (rectsOverlap(pRect, { x: pr.x - 11, y: pr.y - 11, w: 22, h: 22 })) {
      pr.life = 0;
      damagePlayer(15);
    }
  }
  engineState.projectiles = engineState.projectiles.filter(p => p.life > 0);

  // Particles, Explosions & Floating Comic Pop-Ups
  engineState.particles.forEach(pt => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 400 * dt;
    pt.life -= dt;
  });
  engineState.particles = engineState.particles.filter(pt => pt.life > 0);

  engineState.explosions.forEach(ex => {
    ex.life -= dt;
  });
  engineState.explosions = engineState.explosions.filter(ex => ex.life > 0);

  engineState.popups.forEach(pop => {
    pop.y += pop.vy * dt;
    pop.vy *= 0.94;
    pop.life -= dt;
  });
  engineState.popups = engineState.popups.filter(pop => pop.life > 0);

  // Adaptive MIDI Stems
  audio.tension = nearbyCount >= 2;
  audio.danger = player.hp < player.maxHp * 0.35;

  // Camera follow
  const targetCam = Math.max(
    0,
    Math.min(cfg.length - window.innerWidth + 200, player.x - window.innerWidth * 0.32)
  );
  engineState.cameraX += (targetCam - engineState.cameraX) * 0.12;

  // Level Completion Check & 1–3 Star Mastery Rating!
  const bossCleared = !boss || boss.hp <= 0;
  if (player.x >= cfg.length && bossCleared) {
    engineState.score += 500;
    const levelEarned = engineState.score - engineState.levelStartScore;
    let earnedStars = 1;
    if (levelEarned >= 650) earnedStars = 2;
    if (engineState.levelDeaths === 0 && (player.hp >= player.maxHp * 0.45 || levelEarned >= 1000)) {
      earnedStars = 3;
    }
    const starStr = '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);
    audio.sfx('victory');

    if (engineState.currentLevelIdx + 1 < LEVEL_CONFIGS.length) {
      const nextCfg = LEVEL_CONFIGS[engineState.currentLevelIdx + 1];
      engineState.currentLevelIdx++;
      saveProgress({
        highestLevel: nextCfg.lv,
        lastLevel: nextCfg.lv,
        bestScore: engineState.score,
        selectedHeroId: engineState.selectedHeroId,
        levelStars: { [cfg.lv]: earnedStars }
      });
      if (nextCfg.saga !== cfg.saga) {
        openComicTransition(nextCfg.saga, nextCfg.lv);
      } else {
        buildLevel(nextCfg.lv);
        showRadioBanter(
          {
            heroId: engineState.selectedHeroId,
            tag: `LV ${cfg.lv} CLEAR • ${starStr}`,
            text: `Sector cleared with ${earnedStars}/3 Stars! Advancing to Lv ${nextCfg.lv}: ${nextCfg.name}!`
          },
          3000
        );
      }
    } else {
      saveProgress({
        highestLevel: 20,
        lastLevel: 20,
        bestScore: engineState.score,
        selectedHeroId: engineState.selectedHeroId,
        completedGame: true,
        levelStars: { [cfg.lv]: earnedStars }
      });
      if (typeof uiCallbacks.onGameComplete === 'function') {
        uiCallbacks.onGameComplete(engineState.score);
      } else {
        openVictoryEpilogue();
      }
    }
  }

  uiCallbacks.onHudUpdate();
}

export { renderComicFrame };

export function renderGame() {
  if (!ctx) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx];
  const saga = getSagaById(cfg.saga);
  const hero = getHeroById(engineState.selectedHeroId);
  const cameraX = engineState.cameraX;

  ctx.save();
  if (engineState.shakeTimer > 0) {
    ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
  }

  // 1. Seamless 21:9 Panoramic Backdrop
  const bgAsset = assets[cfg.bgKey];
  if (bgAsset && bgAsset.img) {
    const iw = bgAsset.img.naturalWidth || bgAsset.img.width;
    const ih = bgAsset.img.naturalHeight || bgAsset.img.height;
    const drawW = h * (iw / ih);
    const scroll = (cameraX * 0.35) % drawW;
    for (let x = -scroll; x < w + drawW; x += drawW) {
      ctx.drawImage(bgAsset.img, x, 0, drawW, h);
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, saga.palette.skyTop);
    grad.addColorStop(1, saga.palette.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.save();
  ctx.translate(-cameraX, 0);

  const sagaMap = SPRITE_MAP[cfg.saga] || SPRITE_MAP[1];
  const elapsed = engineState.levelElapsed;

  // 2. Terrain Platforms (Exact 4x2 semantic sprite mapping + Conveyor & Monolith visuals)
  for (const p of engineState.platforms) {
    if (p.fallen || p.x + p.w < cameraX - 80 || p.x > cameraX + w + 80) continue;

    let sprite = null;
    if (p.kind === 'crumble' && sagaMap.crumble) {
      sprite = getMappedSprite(sagaMap.crumble);
    } else if (p.kind === 'raft' && sagaMap.raft) {
      sprite = getMappedSprite(sagaMap.raft);
    } else if (p.kind === 'conveyor' && sagaMap.conveyor) {
      sprite = getMappedSprite(sagaMap.conveyor);
    } else if (p.kind === 'monolith' && sagaMap.monolith) {
      sprite = getMappedSprite(sagaMap.monolith[(p.tileIdx || 0) % sagaMap.monolith.length]);
    } else if (p.kind === 'plat' && sagaMap.plat) {
      sprite = getMappedSprite(sagaMap.plat[(p.tileIdx || 0) % sagaMap.plat.length]);
    } else if (sagaMap.ground) {
      sprite = getMappedSprite(sagaMap.ground[(p.tileIdx || 0) % sagaMap.ground.length]);
    }

    if (sprite) {
      ctx.drawImage(sprite, p.x, p.y - 6, p.w, p.h + 6);
    } else {
      ctx.fillStyle = p.kind === 'crumble' ? '#f59e0b' : p.kind === 'conveyor' ? '#0284c7' : saga.palette.ground;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = saga.palette.accent;
      ctx.fillRect(p.x, p.y, p.w, 6);
    }

    // Animated directional chevrons on Saga 3 Conveyor Belts
    if (p.kind === 'conveyor') {
      const dir = p.conveyorSpeed >= 0 ? 1 : -1;
      const offset = ((elapsed * Math.abs(p.conveyorSpeed)) % 36) * dir;
      ctx.save();
      ctx.fillStyle = dir > 0 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(250, 204, 21, 0.85)';
      ctx.font = '900 13px sans-serif';
      const arrow = dir > 0 ? '»' : '«';
      for (let ax = p.x + 18; ax < p.x + p.w - 18; ax += 36) {
        const drawX = ax + offset * 0.4;
        if (drawX > p.x + 8 && drawX < p.x + p.w - 16) {
          ctx.fillText(arrow, drawX, p.y + 15);
        }
      }
      ctx.restore();
    }
  }

  // 3. Hazards & Obstacles (Exact mapped sprites: Hydrants, Fissures, Laser Gates, Crushers)
  for (const hz of engineState.hazards) {
    if (hz.x + hz.w < cameraX - 100 || hz.x > cameraX + w + 100) continue;

    if (hz.kind === 'laser_gate') {
      const gateSprite = getMappedSprite(sagaMap.laserGate);
      ctx.save();
      if (hz.active) {
        if (gateSprite) {
          ctx.drawImage(gateSprite, hz.x - hz.w * 0.55, hz.y - hz.h, hz.w * 1.1, hz.h);
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.fillRect(hz.x - 10, hz.y - hz.h, 20, hz.h);
        }
      } else {
        // Safe off-state emitter posts + warning beam flicker right before activating
        ctx.fillStyle = '#475569';
        ctx.fillRect(hz.x - 18, hz.y - 12, 36, 12);
        ctx.fillRect(hz.x - 18, hz.y - hz.h, 36, 12);
        if (hz.warning && Math.floor(elapsed * 20) % 2 === 0) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(hz.x, hz.y - hz.h + 12);
          ctx.lineTo(hz.x, hz.y - 12);
          ctx.stroke();
        }
      }
      ctx.restore();
      continue;
    }

    if (hz.kind === 'crusher') {
      const crusherSprite = getMappedSprite(sagaMap.crusher);
      const jitterX = hz.shaking ? (Math.random() - 0.5) * 8 : 0;
      ctx.save();
      // Hydraulic piston shaft extending from top of screen
      ctx.fillStyle = '#334155';
      ctx.fillRect(hz.x - 12 + jitterX, 0, 24, Math.max(0, hz.y - hz.h * 0.45));
      if (hz.shaking) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fillRect(hz.x - hz.w * 0.4, hz.y + hz.h * 0.35, hz.w * 0.8, 12);
      }
      if (crusherSprite) {
        ctx.drawImage(crusherSprite, hz.x - hz.w * 0.55 + jitterX, hz.y - hz.h * 0.5, hz.w * 1.1, hz.h);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(hz.x - hz.w * 0.45 + jitterX, hz.y - hz.h * 0.45, hz.w * 0.9, hz.h * 0.9);
      }
      ctx.restore();
      continue;
    }

    if (hz.kind === 'fissure') {
      const fisSprite = getMappedSprite(sagaMap.fissure);
      if (fisSprite) {
        ctx.drawImage(fisSprite, hz.x - 14, hz.y - 30, hz.w + 28, hz.h + 32);
      } else {
        const pitColor =
          cfg.saga === 1 ? '#22c55e' : cfg.saga === 3 ? '#38bdf8' : cfg.saga === 4 ? '#9333ea' : '#ea580c';
        ctx.fillStyle = pitColor;
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
      }
    } else if (hz.kind === 'hydrant' && sagaMap.hydrant) {
      const hydSprite = getMappedSprite(sagaMap.hydrant);
      if (hydSprite) {
        ctx.drawImage(hydSprite, hz.x - hz.w * 0.65, hz.y - hz.h * 1.25, hz.w * 1.3, hz.h * 1.25);
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(hz.x - hz.w * 0.4, hz.y - hz.h, hz.w * 0.8, hz.h);
      }
    } else {
      const obsList = sagaMap.obstacles || [];
      const obsSprite = obsList.length > 0 ? getMappedSprite(obsList[(hz.spriteIdx || 0) % obsList.length]) : null;
      if (obsSprite) {
        ctx.drawImage(obsSprite, hz.x - hz.w * 0.6, hz.y - hz.h * 1.2, hz.w * 1.2, hz.h * 1.2);
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(hz.x - hz.w * 0.5, hz.y - hz.h, hz.w, hz.h);
      }
    }
  }

  // 4. Pickups (Animated bobbing & glowing Medkits, Energy Cells, Orange Checkpoint Flags)
  for (const item of engineState.pickups) {
    if (item.collected) continue;
    const bob = item.kind === 'flag' ? 0 : Math.sin(elapsed * 4.6 + item.x * 0.025) * 4.5;
    if (item.kind === 'medkit') {
      ctx.save();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
      ctx.beginPath();
      ctx.ellipse(item.x, item.y - 16 + bob, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const medSprite = getMappedSprite(sagaMap.medkit);
      if (medSprite) {
        ctx.drawImage(medSprite, item.x - 20, item.y - 34 + bob, 40, 32);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(item.x - 16, item.y - 28 + bob, 32, 24);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(item.x - 3, item.y - 23 + bob, 6, 14);
        ctx.fillRect(item.x - 7, item.y - 19 + bob, 14, 6);
      }
    } else if (item.kind === 'cell') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(item.x, item.y - 18 + bob, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const cellSprite = getMappedSprite(sagaMap.cell);
      if (cellSprite) {
        ctx.drawImage(cellSprite, item.x - 16, item.y - 34 + bob, 32, 32);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(item.x, item.y - 16 + bob, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.kind === 'flag') {
      const flagSprite = getMappedSprite(sagaMap.flag);
      if (flagSprite) {
        ctx.drawImage(flagSprite, item.x - 18, item.y - 62, 46, 62);
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(item.x - 2, item.y - 56, 4, 56);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(item.x + 2, item.y - 56);
        ctx.lineTo(item.x + 34, item.y - 44);
        ctx.lineTo(item.x + 2, item.y - 32);
        ctx.fill();
      }
    }
  }

  // 5. Enemies (Hero-facing orientation + lively animated gait, hover, recoil & hit flash!)
  for (const e of engineState.enemies) {
    if (e.hp <= 0) continue;
    const pool = e.flying ? sagaMap.flyingEnemies : sagaMap.groundEnemies;
    const sl = pool && pool.length > 0 ? getMappedSprite(pool[(e.spriteIdx || 0) % pool.length]) : null;
    const facing = e.facing || (player.x < e.x ? -1 : 1);
    const phase = e.animPhase || 0;
    const recoil = e.recoilTimer > 0 ? (e.recoilTimer / 0.2) : 0;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Grounded contact shadow pulsing with stride, or pulsing thruster/tractor glow under flyers
    if (!e.flying) {
      const stepPulse = Math.abs(Math.sin(phase));
      ctx.fillStyle = 'rgba(5, 8, 17, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 0, e.w * (0.44 - stepPulse * 0.08), 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (cfg.saga === 1 || cfg.saga === 3) {
      const beamAlpha = 0.16 + Math.sin(elapsed * 8 + phase) * 0.07;
      const beamTop = e.w * 0.24;
      const beamBot = e.w * 0.52;
      const beamH = e.h * 1.05;
      const beamGrad = ctx.createLinearGradient(0, -10, 0, beamH);
      beamGrad.addColorStop(0, cfg.saga === 1 ? `rgba(74, 222, 128, ${beamAlpha * 1.5})` : `rgba(56, 189, 248, ${beamAlpha * 1.5})`);
      beamGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-beamTop, -8);
      ctx.lineTo(beamTop, -8);
      ctx.lineTo(beamBot, beamH);
      ctx.lineTo(-beamBot, beamH);
      ctx.closePath();
      ctx.fill();
    }

    // Flip sprite horizontally so it ALWAYS faces the hero when advancing & shooting!
    ctx.scale(facing, 1);

    // Apply lively movement animation (stride bounce + tilt + squash, rolling boulder, or banking hover)
    const hitJitter = e.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0;
    if (cfg.saga === 2 && !e.flying && (e.spriteIdx || 0) % 2 === 0) {
      // Saga 2 rolling boulder spins continuously as it charges
      ctx.translate(hitJitter, -e.h * 0.55);
      ctx.rotate(-phase * 0.7);
      if (sl) {
        ctx.drawImage(sl, -e.w * 0.65, -e.h * 0.6, e.w * 1.3, e.h * 1.2);
      } else {
        ctx.fillStyle = saga.palette.accent;
        ctx.beginPath();
        ctx.arc(0, 0, e.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.flying) {
      const bank = Math.sin(phase * 0.7) * 0.12 - recoil * 0.16;
      const wingSquash = 1 + Math.sin(phase * 1.9) * 0.06;
      ctx.translate(hitJitter - recoil * 6, 0);
      ctx.rotate(bank);
      ctx.scale(1 / wingSquash, wingSquash);
      if (sl) {
        ctx.drawImage(sl, -e.w * 0.65, -e.h * 1.15, e.w * 1.3, e.h * 1.15);
      } else {
        ctx.fillStyle = saga.palette.accent;
        ctx.beginPath();
        ctx.arc(0, -e.h * 0.5, e.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Ground enemy lively running stride: bounce, lean, footstep squash-and-stretch, shoot recoil!
      const stride = Math.sin(phase);
      const lift = -Math.abs(stride) * 6.5;
      const tilt = stride * 0.1 - recoil * 0.18;
      const sqX = 1 + Math.abs(stride) * 0.06;
      const sqY = 1 - Math.abs(stride) * 0.05;
      ctx.translate(hitJitter - recoil * 7, lift);
      ctx.rotate(tilt);
      ctx.scale(sqX, sqY);
      if (sl) {
        ctx.drawImage(sl, -e.w * 0.65, -e.h * 1.15, e.w * 1.3, e.h * 1.15);
      } else {
        ctx.fillStyle = saga.palette.accent;
        ctx.beginPath();
        ctx.arc(0, -e.h * 0.5, e.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bright comic muzzle flash burst right in front of the weapon when shooting!
    if (recoil > 0.35) {
      const mfR = 11 * recoil;
      ctx.fillStyle = e.muzzleColor || '#4ade80';
      ctx.beginPath();
      ctx.arc(e.w * 0.52, -e.h * 0.52, mfR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.w * 0.52, -e.h * 0.52, mfR * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brief comic hit highlight flash when struck
    if (e.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, -e.h * 0.55, e.w * 0.5, e.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // 6. Boss (Hero-facing orientation, animated hover/banking, recoil & Level 20 Phase 2 Rift Vortex!)
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    const bossHoverY = boss.y + Math.sin(elapsed * 3.2) * 12;
    const bossBank = Math.sin(elapsed * 2.4) * 0.06;
    const bossRecoil = boss.recoilTimer > 0 ? boss.recoilTimer / 0.22 : 0;
    const bossFacing = boss.facing || (player.x < boss.x ? -1 : 1);

    // Lv 4 Alien Mothership sweeping green tractor beam (telegraph + active!)
    if (cfg.lv === 4 && (boss.beamWarn || boss.beamActive)) {
      const beamH = Math.max(120, h - bossHoverY);
      ctx.save();
      if (boss.beamActive) {
        const bgGrad = ctx.createLinearGradient(boss.x, bossHoverY + 10, boss.x, bossHoverY + beamH);
        bgGrad.addColorStop(0, 'rgba(74, 222, 128, 0.78)');
        bgGrad.addColorStop(1, 'rgba(34, 197, 94, 0.22)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.moveTo(boss.x - 28, bossHoverY + 14);
        ctx.lineTo(boss.x + 28, bossHoverY + 14);
        ctx.lineTo(boss.x + 68, bossHoverY + beamH);
        ctx.lineTo(boss.x - 68, bossHoverY + beamH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(boss.x - 10, bossHoverY + 14, 20, beamH);
      } else if (Math.floor(elapsed * 18) % 2 === 0) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(boss.x, bossHoverY + 14);
        ctx.lineTo(boss.x, bossHoverY + beamH);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (cfg.lv === 20 && boss.phase === 2) {
      const vortex = getMappedSprite(sagaMap.riftVortex);
      ctx.save();
      ctx.translate(boss.x, bossHoverY);
      ctx.rotate(boss.riftAngle || 0);
      if (vortex) {
        ctx.drawImage(vortex, -boss.w * 0.9, -boss.w * 0.9, boss.w * 1.8, boss.w * 1.8);
      } else {
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, boss.w * 0.75, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const bossSlice = getMappedSprite(sagaMap.boss);
    ctx.save();
    ctx.translate(boss.x + (boss.hitFlash > 0 ? (Math.random() - 0.5) * 8 : 0), bossHoverY - bossRecoil * 6);
    ctx.scale(bossFacing, 1);
    ctx.rotate(bossBank - bossRecoil * 0.08);
    if (bossSlice) {
      ctx.drawImage(bossSlice, -boss.w * 0.6, -boss.h * 0.6, boss.w * 1.2, boss.h * 1.2);
    } else {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, boss.w * 0.5, boss.h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (boss.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, boss.w * 0.52, boss.h * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Lv 15 Omega AI Core cycling Cyan Holo-Shield Dome
    if (boss.shielded) {
      const shieldSprite = getMappedSprite(sagaMap.bossShield);
      ctx.save();
      ctx.globalAlpha = 0.68 + Math.sin(elapsed * 12) * 0.14;
      if (shieldSprite) {
        ctx.drawImage(shieldSprite, boss.x - boss.w * 0.78, bossHoverY - boss.h * 0.72, boss.w * 1.56, boss.h * 1.44);
      }
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(boss.x, bossHoverY, boss.w * 0.72, boss.h * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Inline Boss HP Bar
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(boss.x - 86, bossHoverY - boss.h * 0.9, 172, 14);
    ctx.fillStyle = boss.shielded ? '#22d3ee' : boss.phase === 2 ? '#c084fc' : '#ef4444';
    ctx.fillRect(boss.x - 84, bossHoverY - boss.h * 0.9 + 2, 168 * (boss.hp / boss.maxHp), 10);
  }

  // 6b. Saga 4 Falling Void Meteors & Impact Warning Rings
  const meteorSprite = getMappedSprite(SPRITE_MAP[4].meteor);
  for (const m of engineState.meteors) {
    if (!m.alive) continue;
    // Ground impact reticle
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(m.targetX, m.groundY - 4, 24, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (meteorSprite) {
      ctx.drawImage(meteorSprite, m.x - m.size * 0.5, m.y - m.size * 0.5, m.size, m.size);
    } else {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Player Hero (6×4 Master Hand-Drawn Animated Sprite Sheet -> procedural fallback)
  // Brief comic star-burst ring on Tag-Team Swap (behind hero, fades in 0.28s)
  if (player.swapFlashTimer > 0) {
    const fFrac = player.swapFlashTimer / 0.28;
    const heroCol = getHeroById(engineState.selectedHeroId).color || '#facc15';
    const ringR = 26 + (1 - fFrac) * 46;
    ctx.save();
    ctx.translate(player.x, player.y - 36);
    ctx.globalAlpha = fFrac * 0.85;
    ctx.strokeStyle = heroCol;
    ctx.lineWidth = 4 * fFrac + 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = fFrac * 0.45;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? ringR * 0.92 : ringR * 0.42;
      const a = (i * Math.PI) / 6 + (1 - fFrac) * 0.7;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (!(player.invuln > 0 && player.swapFlashTimer <= 0 && Math.floor(player.invuln * 16) % 2 === 0)) {
    const animState = {
      vx: player.vx,
      vy: player.vy,
      grounded: player.grounded,
      walkPhase: player.walkPhase,
      landSquash: player.landSquash,
      atkTimer: player.atkTimer,
      specTimer: player.specTimer,
      odActive: player.odActive,
      gliding: player.gliding,
      elapsed: engineState.levelElapsed
    };

    const sheetFrame = getHeroAnimFrame(engineState.selectedHeroId, animState);

    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.facing < 0) ctx.scale(-1, 1);

    if (sheetFrame) {
      // Subtle Overdrive energy aura behind hand-drawn sprite
      if (player.odActive) {
        ctx.save();
        const grad = ctx.createRadialGradient(0, -38, 8, 0, -38, 48);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
        grad.addColorStop(0.6, 'rgba(168, 85, 247, 0.3)');
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, -38, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const sw = sheetFrame.naturalWidth || sheetFrame.width;
      const sh = sheetFrame.naturalHeight || sheetFrame.height;
      const aspect = sw / Math.max(1, sh);
      const isDog =
        engineState.selectedHeroId === 'scooby' ||
        engineState.selectedHeroId === 'brigitte' ||
        engineState.selectedHeroId === 'charlie';
      const isLowPose = player.specTimer > 0 && engineState.selectedHeroId === 'charlie';
      const targetH = isDog
        ? isLowPose
          ? player.h * 0.72
          : player.h * 0.94
        : player.h * 1.3;
      const drawW = targetH * aspect;
      const runBob =
        player.grounded && Math.abs(player.vx) > 28
          ? -Math.abs(Math.sin(player.walkPhase)) * 4.5
          : 0;
      const squashX = player.landSquash > 0 ? 1 + player.landSquash * 0.1 : 1;
      const squashY = player.landSquash > 0 ? 1 - player.landSquash * 0.08 : 1;

      ctx.scale(squashX, squashY);
      ctx.drawImage(sheetFrame, -drawW * 0.5, -targetH + runBob, drawW, targetH);

      // Subtle golden impact arc on melee attack (Brigitte & Cody already have shield/sonic bark drawn!)
      if (player.atkTimer > 0 && engineState.selectedHeroId !== 'brigitte') {
        ctx.strokeStyle = engineState.selectedHeroId === 'cody' ? '#38bdf8' : '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(26, -36, 34, -0.75, 0.75);
        ctx.stroke();
      }
    } else {
      ctx.scale(1.12, 1.12);
      drawAnimatedHero(ctx, engineState.selectedHeroId, animState);
    }
    ctx.restore();
  }

  // 8. Hand-Drawn Comic Projectiles, Sprite Explosions, Particles & Floating Comic Pop-Ups
  for (const pr of engineState.projectiles) {
    drawComicProjectile(ctx, pr, elapsed);
  }
  for (const ex of engineState.explosions) {
    const progress = 1 - ex.life / ex.maxLife;
    const scale = 0.55 + progress * 0.85;
    const alpha = Math.max(0, 1 - progress * 0.92);
    const sp = getMappedSprite(ex.spec);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ex.x, ex.y);
    ctx.scale(scale, scale);
    if (sp) {
      ctx.drawImage(sp, -ex.size * 0.5, -ex.size * 0.5, ex.size, ex.size);
    } else {
      ctx.fillStyle = ex.color || '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, ex.size * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const pt of engineState.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
  }
  for (const pop of engineState.popups) {
    const tNorm = pop.life / pop.maxLife;
    const alpha = Math.min(1, tNorm * 2.2);
    const popScale = (pop.scale || 1) * (tNorm > 0.8 ? 1 + (tNorm - 0.8) * 1.4 : 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pop.x, pop.y);
    ctx.scale(popScale, popScale);
    ctx.font = 'italic 900 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#090d16';
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle = pop.color || '#facc15';
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }

  // Disaster Chaser Wall
  if (cfg.chaser) {
    const chaserX = engineState.chaserX;
    const cg = ctx.createLinearGradient(chaserX - 180, 0, chaserX + 40, 0);
    cg.addColorStop(0, 'rgba(15,23,42,0.95)');
    cg.addColorStop(1, cfg.lv === 9 ? 'rgba(6,182,212,0.85)' : 'rgba(234,88,12,0.85)');
    ctx.fillStyle = cg;
    ctx.fillRect(chaserX - 400, 0, 440, h);
  }

  // Finish Goal Arch
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(cfg.length, 120, 14, h);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 16px sans-serif';
  ctx.fillText('NEXT SECTOR ➔', cfg.length - 50, 110);

  ctx.restore();

  // 9. Screen-Space Arcade Overlays: Named Boss HUD Bar & Active Combo Badge
  if (boss && boss.hp > 0 && Math.abs(boss.x - player.x) < 1150) {
    const barW = Math.min(460, w - 80);
    const bx = (w - barW) * 0.5;
    const by = 60;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = boss.shielded ? '#22d3ee' : boss.phase === 2 ? '#c084fc' : '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx - 12, by - 22, barW + 24, 42, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 12px "Segoe UI", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    const phaseTag = boss.shielded
      ? ' • 🛡️ SHIELDED'
      : boss.phase === 2
      ? ' • ⚡ PHASE 2 OVERLOAD'
      : ' • PHASE 1';
    ctx.fillText(`👑 ${boss.name}${phaseTag}`, bx, by - 6);

    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(bx, by + 1, barW, 12);
    const hpGrad = ctx.createLinearGradient(bx, 0, bx + barW, 0);
    if (boss.shielded) {
      hpGrad.addColorStop(0, '#06b6d4');
      hpGrad.addColorStop(1, '#38bdf8');
    } else if (boss.phase === 2) {
      hpGrad.addColorStop(0, '#a855f7');
      hpGrad.addColorStop(1, '#f43f5e');
    } else {
      hpGrad.addColorStop(0, '#ef4444');
      hpGrad.addColorStop(1, '#f59e0b');
    }
    ctx.fillStyle = hpGrad;
    ctx.fillRect(bx + 1, by + 2, Math.max(0, (barW - 2) * (boss.hp / boss.maxHp)), 10);
    ctx.restore();
  }

  if (engineState.combo >= 2 && engineState.comboTimer > 0) {
    ctx.save();
    const cx = 18;
    const cy = 66;
    ctx.font = 'italic 900 22px "Segoe UI", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#090d16';
    const label = `🔥 ${engineState.combo}x COMBO!`;
    ctx.strokeText(label, cx, cy);
    ctx.fillStyle = '#facc15';
    ctx.fillText(label, cx, cy);
    ctx.restore();
  }

  ctx.restore();
}

function drawComicProjectile(ctx, pr, elapsed) {
  const ang = Math.atan2(pr.vy, pr.vx);
  const s = pr.size || 1;
  const col = pr.color || '#4ade80';
  const acc = pr.accent || '#ffffff';
  const style = pr.style || 'plasma';

  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.rotate(ang);
  ctx.scale(s, s);

  if (style === 'laser') {
    // Glowing neon beam with sharp spear tip & hot white core
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-18, -5.5);
    ctx.lineTo(-24, 0);
    ctx.lineTo(-18, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-14, -2.5);
    ctx.lineTo(-14, 2.5);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'sonic') {
    // Expanding concentric comic Sonic Bark soundwave arcs
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.lineCap = 'round';
    ctx.strokeStyle = acc;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-2, 0, 15, -0.85, 0.85);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(-8, 0, 10, -0.8, 0.8);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, -0.7, 0.7);
    ctx.stroke();
  } else if (style === 'shield') {
    // Cody's curved steel-cyan Kinetic Shield Wave
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, 0, 16, -0.95, 0.95);
    ctx.quadraticCurveTo(4, 0, -4 + Math.cos(-0.95) * 16, Math.sin(-0.95) * 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = acc;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-1, 0, 13, -0.75, 0.75);
    ctx.stroke();
  } else if (style === 'lightning') {
    // Crackling jagged electric bolt
    const jitter = Math.sin(elapsed * 55 + pr.x * 0.2) * 3;
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-22, jitter);
    ctx.lineTo(-8, -5 - jitter * 0.5);
    ctx.lineTo(4, 5 + jitter * 0.5);
    ctx.lineTo(18, -1);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else if (style === 'magma') {
    // Blazing fireball comet with fiery tail
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.quadraticCurveTo(0, -11, -22, 0);
    ctx.quadraticCurveTo(0, 11, 13, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(3, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.arc(5, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'star') {
    // Megan's spinning pink-gold Aero Starburst
    ctx.rotate(elapsed * 14);
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 12 : 5;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'void') {
    // Swirling purple void energy sphere with dark rift core
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, elapsed * 10, elapsed * 10 + 2.4);
    ctx.stroke();
  } else {
    // Classic tapered green/emerald Plasma Comet teardrop
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(6, -9, -20, 0);
    ctx.quadraticCurveTo(6, 9, 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.ellipse(5, 0, 6.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - engineState.lastTime) / 1000 || 0.016);
  engineState.lastTime = ts;
  if (engineState.gameState === 'playing') {
    update(dt);
    renderGame();
  } else if (engineState.gameState === 'comic') {
    renderComicFrame();
  }
  requestAnimationFrame(loop);
}

export function initEngine(callbacks = {}) {
  uiCallbacks = { ...uiCallbacks, ...callbacks };
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(loop);
}
