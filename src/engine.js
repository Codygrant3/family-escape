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
import { rumbleGamepad } from './gamepad.js';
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
  w: 56,
  h: 84,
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
  coyoteTimer: 0,
  jumpBuffer: 0,
  jumpCutReady: false,
  dashTimer: 0,
  dashVx: 0,
  dashKind: null,
  knockTimer: 0,
  knockVx: 0,
  poundPending: false,
  aeroTimer: 0,
  surgeDashes: 0,
  magnetTimer: 0,
  checkpointX: 140,
  checkpointY: 300
};

// AA game-feel tuning constants
const COYOTE_TIME = 0.1; // 100ms grace to jump after walking off a ledge
const JUMP_BUFFER = 0.12; // 120ms early-press jump buffering
const FIXED_DT = 1 / 60; // fixed-timestep physics
const CRIT_CHANCE = 0.12;

export { comicState };

let triggeredBanter = new Set();

function triggerBanterOnce(key) {
  if (triggeredBanter.has(key)) return;
  triggeredBanter.add(key);
  showRadioBanter(key);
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
  rings: [],
  meteors: [],
  boss: null,
  groundY: 540,
  settings: { screenShake: true, haptics: true }
};

export function setEngineSettings(s = {}) {
  engineState.settings = {
    ...engineState.settings,
    screenShake: s.screenShake !== undefined ? Boolean(s.screenShake) : engineState.settings.screenShake,
    haptics: s.haptics !== undefined ? Boolean(s.haptics) : engineState.settings.haptics
  };
}

function vibrate(ms) {
  if (!engineState.settings.haptics) return;
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (_) {}
  const intensity = ms >= 100 ? 0.85 : ms >= 50 ? 0.55 : 0.35;
  rumbleGamepad(Math.max(45, ms), intensity, intensity * 0.75);
}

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

const MIN_VIEW_HEIGHT = 560;

function getViewSize() {
  const cssW = window.visualViewport?.width || window.innerWidth || 1280;
  const cssH = window.visualViewport?.height || window.innerHeight || 720;
  const scale = cssH < MIN_VIEW_HEIGHT ? cssH / MIN_VIEW_HEIGHT : 1;
  return {
    cssW,
    cssH,
    scale,
    w: cssW / scale,
    h: cssH / scale
  };
}

export function resizeCanvas() {
  if (!canvas || !ctx) return;
  const { cssW, cssH, scale, h } = getViewSize();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);

  // Re-anchor groundY and all active level entities smoothly when the viewport height changes
  const newGroundY = Math.max(420, Math.round(h - 96));
  if (engineState.platforms.length > 0 && engineState.groundY && Math.abs(newGroundY - engineState.groundY) > 1) {
    const dy = newGroundY - engineState.groundY;
    engineState.groundY = newGroundY;
    player.y += dy;
    player.checkpointY += dy;
    for (const p of engineState.platforms) {
      p.y += dy;
      if (p.baseY !== undefined) p.baseY += dy;
      if (p.prevY !== undefined) p.prevY += dy;
    }
    for (const h of engineState.hazards) {
      h.y += dy;
      if (h.baseY !== undefined) h.baseY += dy;
      if (h.slamY !== undefined) h.slamY += dy;
    }
    for (const item of engineState.pickups) {
      item.y += dy;
      if (item.baseY !== undefined) item.baseY += dy;
    }
    for (const e of engineState.enemies) {
      e.y += dy;
      if (e.baseY !== undefined) e.baseY += dy;
    }
    if (engineState.boss) engineState.boss.y += dy;
    for (const m of engineState.meteors) {
      m.y += dy;
      m.groundY = newGroundY;
    }
  } else {
    engineState.groundY = newGroundY;
  }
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

export function startMission(lvNum = null) {
  const saga = getSagaById(engineState.selectedSagaId);
  const requested = Number(lvNum);
  const target =
    Number.isFinite(requested) && requested >= 1 && getLevelConfig(requested).saga === saga.id
      ? requested
      : saga.startLevel;
  engineState.currentLevelIdx = target - 1;
  engineState.score = 0;
  saveProgress({ lastLevel: target, selectedHeroId: engineState.selectedHeroId });
  audio.setPaused(false);
  audio.startMusic(saga.id);
  openComicTransition(saga.id, target, false);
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
  const { h: viewH } = getViewSize();
  const groundY = Math.max(420, Math.round(viewH - 96));
  engineState.groundY = groundY;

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
  player.coyoteTimer = 0;
  player.jumpBuffer = 0;
  player.jumpCutReady = false;
  player.dashTimer = 0;
  player.dashVx = 0;
  player.dashKind = null;
  player.knockTimer = 0;
  player.poundPending = false;
  player.aeroTimer = 0;
  player.surgeDashes = 0;
  player.magnetTimer = 0;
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
  engineState.rings = [];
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
  engineState.hitStop = Math.max(engineState.hitStop, 0.04);
  spawnExplosion(e.x, e.y - e.h * 0.5, 96);
  const word = verb || COMIC_HIT_VERBS[engineState.combo % COMIC_HIT_VERBS.length];
  spawnPopup(e.x, e.y - e.h - 10, `${word} +${pts}`, '#facc15', 1.08);
  if (engineState.combo >= 2) {
    spawnPopup(e.x, e.y - e.h - 36, `${engineState.combo}x COMBO!`, '#38bdf8', 1.15);
  }
}

function spawnRing(x, y, maxR, color, life = 0.42) {
  engineState.rings.push({ x, y, r: 12, maxR, color, life, maxLife: life });
}

// Unified enemy damage: crits, directional knockback, stun, damage numbers & KO handling
function hitEnemy(e, dmg, srcX, opts = {}) {
  if (!e || e.hp <= 0) return false;
  let amount = dmg;
  const crit = opts.canCrit && Math.random() < CRIT_CHANCE;
  if (crit) amount = Math.round(amount * 2);
  e.hp -= amount;
  e.hitFlash = 0.14;
  const dir = e.x >= srcX ? 1 : -1;
  e.knockVx = dir * (opts.knock ?? 170);
  if (opts.stun) e.stunTimer = Math.max(e.stunTimer || 0, opts.stun);
  spawnParticles(e.x, e.y - e.h * 0.5, opts.color || '#facc15', crit ? 16 : 10);
  if (e.hp <= 0) {
    if (crit) engineState.hitStop = Math.max(engineState.hitStop, 0.05);
    registerEnemyKill(e, crit ? 'CRIT!' : opts.verb || null);
  } else {
    if (opts.heavy) engineState.hitStop = Math.max(engineState.hitStop, 0.04);
    spawnPopup(e.x + (Math.random() - 0.5) * 18, e.y - e.h - 6, crit ? `CRIT! -${amount}` : `-${amount}`, crit ? '#f472b6' : '#f8fafc', crit ? 1.0 : 0.72);
  }
  return true;
}

// Smashable obstacles (barricades) & destructible Tesla turrets
function smashHazard(h, verb = 'SMASH!') {
  if (!h || h.destroyed) return false;
  h.destroyed = true;
  engineState.score += 100;
  engineState.hitStop = Math.max(engineState.hitStop, 0.04);
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.18);
  spawnExplosion(h.x, (h.y || 0) - (h.h || 40) * 0.5, 104);
  spawnPopup(h.x, (h.y || 0) - (h.h || 40) - 16, `${verb} +100`, '#facc15', 1.05);
  audio.sfx('hit');
  return true;
}

function startDash(duration, speed, kind) {
  player.dashTimer = duration;
  player.dashVx = player.facing * speed;
  player.dashKind = kind;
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
    vibrate(140);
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

export function damagePlayer(amt, srcX = null) {
  if (player.invuln > 0 || player.odActive) return;
  player.hp = Math.max(0, player.hp - amt);
  player.invuln = 1.05;
  engineState.combo = 0;
  engineState.comboTimer = 0;
  engineState.shakeTimer = 0.25;
  // Directional knockback away from the damage source
  const dir = srcX !== null && Number.isFinite(srcX) ? (player.x >= srcX ? 1 : -1) : -player.facing;
  player.knockTimer = 0.16;
  player.knockVx = dir * 260;
  player.dashTimer = 0;
  if (player.grounded) {
    player.vy = -230;
    player.grounded = false;
  }
  vibrate(35);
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
    player.knockTimer = 0;
    player.invuln = 1.5;
    spawnPopup(player.x, player.y - 78, 'CHECKPOINT RESPAWN!', '#f59e0b', 1.05);
  }
  uiCallbacks.onHudUpdate();
}

export function triggerJump() {
  if (engineState.gameState !== 'playing') return;
  // 120ms jump buffer: an early press is remembered and fires on landing
  player.jumpBuffer = JUMP_BUFFER;
  tryConsumeJump();
}

function tryConsumeJump() {
  if (player.jumpBuffer <= 0) return false;
  const hero = getHeroById(engineState.selectedHeroId);
  const maxJumps = hero.id === 'megan' ? 2 : 1;
  const canGroundJump = (player.grounded || player.coyoteTimer > 0) && player.jumps === 0;
  const canAirJump = !player.grounded && !canGroundJump && player.jumps >= 1 && player.jumps < maxJumps;
  if (!canGroundJump && !canAirJump) return false;

  player.vy = -hero.jump;
  player.grounded = false;
  player.coyoteTimer = 0;
  player.jumps = canGroundJump ? 1 : player.jumps + 1;
  player.jumpBuffer = 0;
  player.jumpCutReady = true;
  audio.sfx('jump');
  spawnParticles(player.x, player.y, canAirJump ? hero.color || '#38bdf8' : '#38bdf8', canAirJump ? 10 : 6);
  return true;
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
    x: player.facing > 0 ? player.x : player.x - 108,
    y: player.y - 88,
    w: 108,
    h: 84
  };
  engineState.enemies.forEach(e => {
    if (e.hp > 0 && rectsOverlap(reach, { x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h })) {
      hitEnemy(e, player.odActive ? 75 : 42, player.x, { verb: 'SMASH!', knock: 260, heavy: true, canCrit: true });
    }
  });
  const boss = engineState.boss;
  if (boss && boss.hp > 0 && rectsOverlap(reach, { x: boss.x - boss.w * 0.5, y: boss.y - boss.h * 0.5, w: boss.w, h: boss.h })) {
    damageBoss(player.odActive ? 65 : 35, boss.x, boss.y, '#38bdf8');
  }

  // Emit fast hero comic projectile on every attack (twin volley in Overdrive!)
  const spec = getHeroProjectileSpec(id);
  const muzzleX = player.x + player.facing * 38;
  const muzzleY = player.y - (id === 'charlie' || id === 'brigitte' || id === 'scooby' ? 35 : 54);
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
    spawnPopup(player.x, player.y - 92, 'OVERDRIVE!', '#c084fc', 1.25);
    return;
  }
  if (player.specTimer > 0) return;
  player.specTimer = 0.38;
  const id = engineState.selectedHeroId;
  const hero = getHeroById(id);
  const boss = engineState.boss;

  if (id === 'cody') {
    // SHIELD BASH: energy-shield charge that reflects fire & smashes heavy obstacles
    startDash(0.2, 640, 'cody');
    player.invuln = Math.max(player.invuln, 0.25);
    engineState.projectiles.forEach(pr => {
      const ahead = (pr.x - player.x) * player.facing;
      if (!pr.friendly && ahead > -30 && ahead < 190 && Math.abs(pr.y - (player.y - 36)) < 90) {
        pr.friendly = true;
        pr.vx = player.facing * 700;
        pr.vy *= -0.25;
        pr.color = '#38bdf8';
        pr.accent = '#fef08a';
        pr.dmg = 60;
        spawnParticles(pr.x, pr.y, '#38bdf8', 8);
      }
    });
    engineState.hazards.forEach(h => {
      const ahead = (h.x - player.x) * player.facing;
      if ((h.kind === 'obstacle' || h.kind === 'tesla' || h.kind === 'downed_pole') && !h.destroyed && ahead > -20 && ahead < 170) {
        smashHazard(h, 'SHIELD BASH!');
      }
    });
    engineState.enemies.forEach(e => {
      const ahead = (e.x - player.x) * player.facing;
      if (e.hp > 0 && ahead > -20 && ahead < 140 && Math.abs(e.y - player.y) < 110) {
        hitEnemy(e, 60, player.x, { knock: 420, stun: 0.6, heavy: true, canCrit: true, color: '#38bdf8', verb: 'BASH!' });
      }
    });
    spawnRing(player.x + player.facing * 40, player.y - 36, 90, '#38bdf8', 0.3);
  } else if (id === 'megan') {
    // AERO GLIDE: updraft boost + 1.6s auto hover-glide window
    player.vy = Math.min(player.vy, player.grounded ? -hero.jump * 0.92 : -520);
    player.grounded = false;
    player.jumps = Math.max(player.jumps, 1);
    player.aeroTimer = 1.6;
    spawnRing(player.x, player.y - 20, 80, '#f472b6', 0.35);
  } else if (id === 'shep') {
    // HYPER DASH: lightning phase dash with i-frames that damages anything it passes through
    startDash(0.26, 940, 'shep');
    player.invuln = Math.max(player.invuln, 0.6);
    player.hitDuringDash = new Set();
  } else if (id === 'scooby') {
    // SEISMIC GROUND-POUND: hop (if grounded) then slam down for a stunning shockwave
    if (player.grounded) {
      player.vy = -520;
      player.grounded = false;
    } else {
      player.vy = Math.max(player.vy, 1250);
    }
    player.poundPending = true;
    player.jumps = Math.max(player.jumps, 1);
  } else if (id === 'brigitte') {
    // SONIC BARK: 360° soundwave turns hostile shots outward & repels drones
    const cx = player.x;
    const cy = player.y - 26;
    engineState.projectiles.forEach(pr => {
      const dx = pr.x - cx;
      const dy = pr.y - cy;
      if (!pr.friendly && dx * dx + dy * dy < 270 * 270) {
        const a = Math.atan2(dy, dx);
        pr.friendly = true;
        pr.vx = Math.cos(a) * 640;
        pr.vy = Math.sin(a) * 640;
        pr.color = '#38bdf8';
        pr.accent = '#fb923c';
        pr.dmg = 50;
        pr.life = Math.max(pr.life, 0.9);
      }
    });
    engineState.enemies.forEach(e => {
      if (e.hp <= 0) return;
      const dx = e.x - cx;
      const dy = e.y - e.h * 0.5 - cy;
      const d2 = dx * dx + dy * dy;
      if (e.flying && d2 < 290 * 290) {
        e.baseY = Math.max(60, (e.baseY || e.y) - 46);
        hitEnemy(e, 34, cx, { knock: 460, stun: 1.1, color: '#fb923c', verb: 'ARF!!' });
      } else if (!e.flying && d2 < 210 * 210) {
        hitEnemy(e, 26, cx, { knock: 320, stun: 0.9, color: '#fb923c', verb: 'ARF!!' });
      }
    });
    if (boss && boss.hp > 0 && Math.abs(boss.x - cx) < 300) {
      damageBoss(30, boss.x, boss.y, '#fb923c');
    }
    spawnRing(cx, cy, 270, '#fb923c', 0.45);
    spawnRing(cx, cy, 190, '#38bdf8', 0.35);
    spawnPopup(cx, player.y - 96, 'SONIC BARK!', '#fb923c', 1.1);
  } else if (id === 'charlie') {
    // TRACKER SURGE: rapid triple-dash + 5s supercharged pickup magnet
    player.surgeDashes = 3;
    player.magnetTimer = 5;
    player.dashTimer = 0;
    spawnPopup(player.x, player.y - 96, 'TRACKER SURGE!', '#34d399', 1.05);
  }

  audio.sfx(id === 'scooby' || id === 'brigitte' ? 'hit' : 'ufo');

  // High-volume 3-shot signature barrage on Special (projectile heroes)
  if (id !== 'scooby' && id !== 'brigitte') {
    const spec = getHeroProjectileSpec(id);
    const muzzleX = player.x + player.facing * 38;
    const muzzleY = player.y - (id === 'charlie' ? 32 : 50);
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
}

// Scooby's seismic shockwave on landing after a Ground-Pound
function resolveGroundPound() {
  player.poundPending = false;
  const cx = player.x;
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.38);
  engineState.hitStop = Math.max(engineState.hitStop, 0.05);
  vibrate(60);
  audio.sfx('krakoom');
  spawnRing(cx, player.y - 6, 240, '#f59e0b', 0.45);
  spawnParticles(cx, player.y - 6, '#f59e0b', 22);
  spawnPopup(cx, player.y - 92, 'KRA-KOOM!', '#f59e0b', 1.2);
  engineState.enemies.forEach(e => {
    if (e.hp > 0 && Math.abs(e.x - cx) < 240 && Math.abs(e.y - player.y) < 230) {
      hitEnemy(e, 55, cx, { knock: 300, stun: 1.6, heavy: true, canCrit: true, color: '#f59e0b', verb: 'QUAKE!' });
    }
  });
  engineState.hazards.forEach(h => {
    if ((h.kind === 'obstacle' || h.kind === 'tesla' || h.kind === 'downed_pole') && !h.destroyed && Math.abs(h.x - cx) < 230) {
      smashHazard(h, 'SHATTER!');
    }
  });
  const boss = engineState.boss;
  if (boss && boss.hp > 0 && Math.abs(boss.x - cx) < 280) {
    damageBoss(42, boss.x, boss.y, '#f59e0b');
  }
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
  const { w: viewW, h: viewH } = getViewSize();
  const groundY = engineState.groundY || Math.max(420, Math.round(viewH - 96));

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
  if (player.knockTimer > 0) player.knockTimer = Math.max(0, player.knockTimer - dt);
  if (player.aeroTimer > 0) player.aeroTimer = Math.max(0, player.aeroTimer - dt);
  if (player.magnetTimer > 0) player.magnetTimer = Math.max(0, player.magnetTimer - dt);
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

  // Horizontal movement: special dash > damage knockback > crisp directional input (full air control)
  const spd = hero.speed * (player.odActive ? 1.25 : 1.0);
  if (player.dashTimer <= 0 && player.surgeDashes > 0) {
    // Charlie's Tracker Surge chains three rapid dashes
    player.surgeDashes--;
    startDash(0.12, 860, 'charlie');
    player.invuln = Math.max(player.invuln, 0.16);
    player.hitDuringDash = new Set();
    audio.sfx('jump');
  }
  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.vx = player.dashVx;
    const dashCol = player.dashKind === 'shep' ? '#fde047' : player.dashKind === 'charlie' ? '#34d399' : '#38bdf8';
    spawnParticles(player.x - player.facing * 20, player.y - 30, dashCol, 2);
    if (player.dashKind === 'shep' || player.dashKind === 'charlie') {
      const dRect = getPlayerRect();
      engineState.enemies.forEach(e => {
        if (e.hp > 0 && !player.hitDuringDash?.has(e) && rectsOverlap(dRect, { x: e.x - e.w * 0.45, y: e.y - e.h, w: e.w * 0.9, h: e.h })) {
          player.hitDuringDash?.add(e);
          hitEnemy(e, player.dashKind === 'shep' ? 48 : 30, player.x - player.facing * 40, {
            knock: 300,
            canCrit: true,
            color: dashCol,
            verb: 'ZAP!'
          });
        }
      });
    }
    if (player.dashTimer <= 0) player.dashKind = null;
  } else if (player.knockTimer > 0) {
    player.vx = player.knockVx;
    player.knockVx *= 0.86;
  } else if (keys.left) {
    player.vx = -spd;
    player.facing = -1;
  } else if (keys.right) {
    player.vx = spd;
    player.facing = 1;
  } else {
    player.vx *= 0.78;
  }

  player.x = Math.max(40, player.x + player.vx * dt);

  // Gravity, Megan's Aero Glide, Scooby's slam & variable jump height
  const wasGrounded = player.grounded;
  let grav = 1520;
  player.gliding = hero.id === 'megan' && !player.grounded && player.vy > 0 && (keys.up || player.aeroTimer > 0);
  if (player.gliding) grav = player.aeroTimer > 0 ? 300 : 420;
  if (player.poundPending && player.vy > 0) grav = 3400;
  if (player.jumpCutReady && !keys.up && player.vy < -200) {
    player.vy *= 0.5;
    player.jumpCutReady = false;
  }
  if (player.vy >= 0) player.jumpCutReady = false;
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

  // 100ms Coyote Time + 120ms Jump Buffer resolution
  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
    if (player.poundPending) resolveGroundPound();
    if (player.jumpBuffer > 0) tryConsumeJump();
  } else if (player.coyoteTimer > 0) {
    player.coyoteTimer -= dt;
    if (player.coyoteTimer <= 0 && player.jumps === 0) player.jumps = 1;
  } else if (player.jumps === 0) {
    player.jumps = 1;
  }
  if (player.jumpBuffer > 0) player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

  // Update hand-drawn animation phase & landing squash decay
  if (player.grounded && Math.abs(player.vx) > 25) {
    player.walkPhase += Math.abs(player.vx) * dt * 0.058;
  }
  if (player.landSquash > 0) {
    player.landSquash = Math.max(0, player.landSquash - dt * 5.5);
  }

  // Pit fall check
  if (player.y > viewH + 80) {
    damagePlayer(35);
    player.x = player.checkpointX;
    player.y = player.checkpointY - 20;
    player.vy = 0;
    player.knockTimer = 0;
    player.dashTimer = 0;
    player.poundPending = false;
  }

  // Disaster Chaser (Levels 7 & 9)
  if (cfg.chaser) {
    engineState.chaserX += 210 * dt;
    if (player.x - 40 < engineState.chaserX) damagePlayer(30, engineState.chaserX);
  }

  // Pickups (Unified center-based hitbox + verified Medkit +24px pad & instant +35 HP healing)
  const pRect = getPlayerRect();
  const magnetR = hero.id === 'charlie' ? (player.magnetTimer > 0 ? 300 : 95) : 0;
  for (const item of engineState.pickups) {
    if (item.collected) continue;
    // Charlie's tracker magnet pulls medkits & energy cells toward him
    if (magnetR > 0 && item.kind !== 'flag') {
      const mdx = player.x - item.x;
      const mdy = player.y - 30 - (item.y - item.h * 0.5);
      const md = Math.hypot(mdx, mdy);
      if (md < magnetR && md > 2) {
        const pull = Math.min(md, 600 * dt);
        item.x += (mdx / md) * pull;
        item.y += (mdy / md) * pull;
        item.baseY = item.y;
        item.bobAmp = 0;
      }
    }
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

  // Hazards (Saga 1 Lift Beams, Saga 2 Lightning, Saga 3 Laser Gates/Crushers/Tesla, Saga 4 Portals)
  for (const h of engineState.hazards) {
    if (h.destroyed) continue;

    if (h.kind === 'lift_beam') {
      // Saga 1 UFO tractor-beam lift zone: float the hero up toward elevated platforms
      const inBeam = Math.abs(player.x - h.x) < h.w * 0.5 && player.y > h.y - h.h - 12 && player.y <= h.y + 4;
      h.playerInside = inBeam;
      if (inBeam) {
        const topY = h.y - h.h;
        if (player.y > topY + 30) {
          player.vy = Math.max(player.vy - 2900 * dt, -340);
        } else {
          player.vy = Math.min(player.vy, 30);
        }
        player.grounded = false;
        if (Math.random() < 0.3) spawnParticles(player.x, player.y - 10, '#86efac', 1);
      }
      continue;
    }

    if (h.kind === 'lightning') {
      // Saga 2 superstorm strike: ground telegraph ring, then a damaging bolt
      const tCycle = (elapsed + h.phase) % h.cyclePeriod;
      const strikeAt = h.cyclePeriod - 0.24;
      const wasActive = h.active;
      h.warning = tCycle > strikeAt - 0.95 && tCycle < strikeAt;
      h.active = tCycle >= strikeAt;
      if (h.active && !wasActive && Math.abs(h.x - player.x) < 760) {
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.12);
        spawnParticles(h.x, h.y - 6, '#fde047', 14);
        audio.sfx('hit');
      }
      if (h.active && Math.abs(player.x - h.x) < h.w * 0.5 + 10) damagePlayer(22, h.x);
      continue;
    }

    if (h.kind === 'downed_pole') {
      // Saga 2 sparking downed transformer & live power lines: periodic high-voltage arc surge
      const tCycle = (elapsed + (h.phase || 0)) % (h.cyclePeriod || 2.6);
      const actWin = h.activeWindow || 1.15;
      h.active = tCycle < actWin;
      h.warning = !h.active && tCycle > (h.cyclePeriod || 2.6) - 0.45;
      if (h.active) {
        const dRect = { x: h.x - h.w * 0.46, y: h.y - 36, w: h.w * 0.92, h: 36 };
        if (rectsOverlap(pRect, dRect)) damagePlayer(18, h.x);
      }
      continue;
    }

    if (h.kind === 'tesla') {
      // Saga 3 Tesla coil turret: charges (telegraph) then fires an aimed arc bolt
      h.fireCd = (h.fireCd ?? 1.8) - dt;
      h.charging = h.fireCd < 0.55;
      if (h.fireCd <= 0) {
        h.fireCd = 2.6;
        if (Math.abs(player.x - h.x) < 560) {
          const ex = h.x;
          const ey = h.y - h.h + 8;
          const aim = Math.atan2(player.y - 36 - ey, player.x - ex);
          engineState.projectiles.push({
            x: ex,
            y: ey,
            vx: Math.cos(aim) * 430,
            vy: Math.sin(aim) * 430,
            friendly: false,
            life: 2.0,
            style: 'lightning',
            color: '#22d3ee',
            accent: '#ecfeff',
            size: 1.1
          });
          spawnParticles(ex, ey, '#22d3ee', 8);
        }
      }
      const tRect = { x: h.x - h.w * 0.4, y: h.y - h.h, w: h.w * 0.8, h: h.h };
      if (rectsOverlap(pRect, tRect)) damagePlayer(16, h.x);
      continue;
    }

    if (h.kind === 'portal') {
      // Saga 4 dimensional portal: gravitational pull, contact damage & void bolts
      h.spin = (h.spin || 0) + dt * 3;
      const dx = h.x - player.x;
      const dy = h.y - (player.y - 34);
      const d = Math.hypot(dx, dy);
      if (d < 180 && d > 1 && player.dashTimer <= 0) {
        player.x += (dx / d) * (1 - d / 180) * 130 * dt;
      }
      if (d < h.r + 14) damagePlayer(18, h.x);
      h.fireCd = (h.fireCd ?? 1.6) - dt;
      if (h.fireCd <= 0) {
        h.fireCd = 3.6;
        if (Math.abs(dx) < 620) {
          const aim = Math.atan2(player.y - 36 - h.y, player.x - h.x);
          engineState.projectiles.push({
            x: h.x,
            y: h.y,
            vx: Math.cos(aim) * 360,
            vy: Math.sin(aim) * 360,
            friendly: false,
            life: 2.4,
            style: 'void',
            color: '#a855f7',
            accent: '#f5d0fe',
            size: 1.05
          });
        }
      }
      continue;
    }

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
          if (rectsOverlap(pRect, gRect)) damagePlayer(22, h.x);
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
      if (rectsOverlap(pRect, cRect)) damagePlayer(24, h.x);
      continue;
    }

    if (h.kind === 'fissure') {
      const fRect = { x: h.x + 8, y: h.y - 4, w: Math.max(12, h.w - 16), h: h.h };
      if (rectsOverlap(pRect, fRect)) damagePlayer(20);
      continue;
    }

    if (h.boostTimer > 0) h.boostTimer = Math.max(0, h.boostTimer - dt);

    const hRect = { x: h.x - h.w * 0.4, y: h.y - h.h * 0.85, w: h.w * 0.8, h: h.h * 0.85 };
    if (rectsOverlap(pRect, hRect)) {
      if (h.kind === 'hydrant') {
        player.vy = -780;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumps = Math.max(player.jumps, 1);
        h.boostTimer = 0.55;
        spawnParticles(h.x, h.y - h.h, '#38bdf8', 14);
        spawnParticles(h.x, h.y - h.h, '#e0f2fe', 8);
        audio.sfx('jump');
      } else {
        damagePlayer(20, h.x);
      }
    }
  }

  // Saga 4 Void Meteors (Levels 17–20 + extra intensity in Level 19 & Lv 20 Boss Phase 2 only)
  const meteorActive =
    cfg.saga === 4 &&
    (cfg.lv >= 17 || (engineState.boss && engineState.boss.phase === 2));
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
      const mStartX = targetX + 180;
      const mVx = -145;
      const mVy = 330;
      engineState.meteors.push({
        kind: 'void_meteor',
        x: mStartX,
        y: -50,
        targetX,
        // Predicted ground impact point for the warning reticle
        landX: mStartX + mVx * ((groundY - 12 + 50) / mVy),
        groundY,
        vx: mVx,
        vy: mVy,
        size: 62,
        rot: Math.random() * Math.PI * 2,
        alive: true
      });
    }
  }
  for (const m of engineState.meteors) {
    if (!m.alive) continue;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.rot = (m.rot || 0) + dt * (m.kind === 'magma_boulder' ? 4.8 : 3.2);
    const isMagma = m.kind === 'magma_boulder';
    const hitCol = isMagma ? '#fb923c' : '#c084fc';
    const ringCol = isMagma ? '#f97316' : '#a855f7';
    const mRect = { x: m.x - 22, y: m.y - 22, w: 44, h: 44 };
    if (rectsOverlap(pRect, mRect)) {
      m.alive = false;
      damagePlayer(20, m.x);
      spawnParticles(m.x, m.y, hitCol, 14);
    } else if (m.y >= m.groundY - 12) {
      m.alive = false;
      spawnParticles(m.x, m.groundY - 10, ringCol, 14);
      spawnRing(m.x, m.groundY - 8, 72, hitCol, 0.32);
      if (Math.abs(m.x - engineState.cameraX - viewW * 0.5) < viewW) {
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.12);
      }
      // Splash damage on impact
      if (Math.abs(player.x - m.x) < 52 && player.y > m.groundY - 60) damagePlayer(14, m.x);
    }
  }
  engineState.meteors = engineState.meteors.filter(m => m.alive);

  // Enemies (dynamic hero-facing AI + animated stride/hover/recoil state)
  let nearbyCount = 0;
  for (const e of engineState.enemies) {
    if (e.hp <= 0) continue;
    const distToPlayer = Math.abs(e.x - player.x);
    if (distToPlayer < 620) nearbyCount++;

    // Advance animation phase, recoil, hit-flash, stun & knockback
    e.animPhase = (e.animPhase || (e.spriteIdx || 0) * 1.7) + dt * (e.flying ? 6.5 : 10.5);
    if (e.recoilTimer > 0) e.recoilTimer = Math.max(0, e.recoilTimer - dt);
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
    if (e.knockVx) {
      e.x += e.knockVx * dt;
      e.knockVx *= 0.86;
      if (Math.abs(e.knockVx) < 8) e.knockVx = 0;
    }
    const stunned = e.stunTimer > 0;

    // Face the hero when engaging/shooting; otherwise face movement direction
    const dirToHero = player.x < e.x ? -1 : 1;
    e.facing = distToPlayer < 780 ? dirToHero : e.vx < 0 ? -1 : 1;

    // Move briskly toward/across the hero's lane (frozen while stunned)
    if (!stunned) e.x += e.vx * dt;
    if (e.flying) {
      e.y = e.baseY + Math.sin(elapsed * 3.8 + (e.spriteIdx || 0) * 1.3 + e.x * 0.008) * 26;
    }
    if (e.x < engineState.cameraX - 160) e.hp = 0;

    if (!stunned) e.shootCd -= dt;
    if (!stunned && e.shootCd <= 0 && distToPlayer < 740) {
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
        player.vy = -520;
        player.jumpCutReady = false;
        audio.sfx('attack');
        hitEnemy(e, 50, player.x, { verb: 'STOMP!', knock: 120, stun: 0.5, heavy: true, color: '#4ade80' });
      } else if (!stunned) {
        damagePlayer(18, e.x);
      }
    }
  }

  // Boss Logic (Revamped Multi-Phase 3-Move Saga Bosses!)
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    nearbyCount += 3;
    updateBossFight(boss, cfg, groundY, pRect, dt, elapsed);
  }

  // Projectiles
  for (const pr of engineState.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.friendly) {
      engineState.enemies.forEach(e => {
        if (
          pr.life > 0 &&
          e.hp > 0 &&
          Math.abs(pr.x - e.x) < Math.max(40, e.w * 0.55) &&
          Math.abs(pr.y - (e.y - e.h * 0.5)) < Math.max(40, e.h * 0.6)
        ) {
          pr.life = 0;
          hitEnemy(e, pr.dmg || 40, pr.x - (pr.vx || 0) * 0.05, { canCrit: true, color: pr.color || '#38bdf8' });
        }
      });
      // Destructible Tesla turrets
      if (pr.life > 0) {
        for (const h of engineState.hazards) {
          if (h.kind === 'tesla' && !h.destroyed && Math.abs(pr.x - h.x) < h.w * 0.55 && pr.y > h.y - h.h - 10 && pr.y < h.y) {
            pr.life = 0;
            h.hp = (h.hp ?? 90) - (pr.dmg || 36);
            h.hitFlash = 0.12;
            spawnParticles(pr.x, pr.y, '#22d3ee', 6);
            if (h.hp <= 0) smashHazard(h, 'SHORT-CIRCUIT!');
            break;
          }
        }
      }
      if (
        pr.life > 0 &&
        boss &&
        boss.hp > 0 &&
        Math.abs(pr.x - boss.x) < Math.max(84, boss.w * 0.46) &&
        Math.abs(pr.y - boss.y) < Math.max(58, boss.h * 0.62)
      ) {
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
      damagePlayer(15, pr.x - (pr.vx || 0) * 0.05);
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

  engineState.rings.forEach(rg => {
    rg.life -= dt;
    rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 12);
  });
  engineState.rings = engineState.rings.filter(rg => rg.life > 0);

  // Adaptive MIDI Stems
  audio.tension = nearbyCount >= 2;
  audio.danger = player.hp < player.maxHp * 0.35;

  // Camera follow
  const targetCam = Math.max(
    0,
    Math.min(cfg.length - viewW + 200, player.x - viewW * 0.32)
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
        levelStars: { [cfg.lv]: earnedStars },
        levelScores: { [cfg.lv]: levelEarned }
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
          }
        );
      }
    } else {
      saveProgress({
        highestLevel: 20,
        lastLevel: 20,
        bestScore: engineState.score,
        selectedHeroId: engineState.selectedHeroId,
        completedGame: true,
        levelStars: { [cfg.lv]: earnedStars },
        levelScores: { [cfg.lv]: levelEarned }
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
  const { w, h } = getViewSize();
  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx];
  const saga = getSagaById(cfg.saga);
  const hero = getHeroById(engineState.selectedHeroId);
  const cameraX = engineState.cameraX;

  ctx.save();
  if (engineState.shakeTimer > 0 && engineState.settings.screenShake) {
    const mag = Math.min(10, 4 + engineState.shakeTimer * 18);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // 1. Multi-layer 21:9 parallax: far panoramic backdrop (0.3x)
  const bgAsset = assets[cfg.bgKey];
  if (bgAsset && bgAsset.img) {
    const iw = bgAsset.img.naturalWidth || bgAsset.img.width;
    const ih = bgAsset.img.naturalHeight || bgAsset.img.height;
    const drawW = h * (iw / ih);
    const scroll = (cameraX * 0.3) % drawW;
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
  // Mid atmospheric parallax layer (0.55x): saga-specific drifting FX
  drawParallaxAtmosphere(ctx, cfg, w, h, cameraX, engineState.levelElapsed, 'mid');

  ctx.save();
  ctx.translate(-cameraX, 0);

  const sagaMap = SPRITE_MAP[cfg.saga] || SPRITE_MAP[1];
  const elapsed = engineState.levelElapsed;
  const groundY = engineState.groundY || Math.max(420, h - 96);

  // 2. Terrain Platforms (Architectural Highway Overpass for Sagas 1–2 elevated decks + Semantic Sprites)
  for (const p of engineState.platforms) {
    if (p.fallen || p.x + p.w < cameraX - 80 || p.x > cameraX + w + 80) continue;

    // Render believable hand-inked Concrete & Steel Highway Overpass for elevated decks in Sagas 1 & 2
    if ((p.kind === 'plat' || p.kind === 'crumble') && (cfg.saga === 1 || cfg.saga === 2)) {
      drawOverpassPlatform(ctx, p, groundY, cfg.saga, elapsed);
      continue;
    }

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
      // Raise 2.5D ground-level road decks by 22px so heroes & props stand squarely IN the asphalt lane (not on the back curb)
      const isGroundDeck = p.kind === 'ground' || (p.kind === 'conveyor' && Math.abs(p.y - groundY) < 12);
      const yPad = isGroundDeck ? 22 : 6;
      ctx.drawImage(sprite, p.x, p.y - yPad, p.w, p.h + yPad);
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

  // 3. Hazards & Obstacles (Exact mapped sprites: Hydrants, Fissures, Laser Gates, Crushers + new Saga hazards)
  for (const hz of engineState.hazards) {
    if (hz.destroyed) continue;
    if (hz.x + hz.w < cameraX - 100 || hz.x > cameraX + w + 100) continue;

    if (hz.kind === 'lift_beam' || hz.kind === 'lightning' || hz.kind === 'tesla' || hz.kind === 'portal') {
      drawSagaHazard(ctx, hz, sagaMap, elapsed, h);
      continue;
    }

    if (hz.kind === 'downed_pole') {
      drawDownedPowerLine(ctx, hz, sagaMap, elapsed);
      continue;
    }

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
      drawRoadFissure(ctx, hz, groundY, cfg.saga, elapsed, h);
    } else if (hz.kind === 'hydrant') {
      drawAnimatedHydrant(ctx, hz, sagaMap, elapsed);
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
    if (item.collected && item.kind !== 'flag') continue;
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
        ctx.drawImage(medSprite, item.x - 26, item.y - 44 + bob, 52, 42);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(item.x - 20, item.y - 36 + bob, 40, 30);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(item.x - 4, item.y - 30 + bob, 8, 18);
        ctx.fillRect(item.x - 9, item.y - 25 + bob, 18, 8);
      }
    } else if (item.kind === 'cell') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(item.x, item.y - 24 + bob, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const cellSprite = getMappedSprite(sagaMap.cell);
      if (cellSprite) {
        const cw = cellSprite.naturalWidth || cellSprite.width || 40;
        const ch = cellSprite.naturalHeight || cellSprite.height || 40;
        const targetH = 54;
        const targetW = targetH * (cw / Math.max(1, ch));
        ctx.drawImage(cellSprite, item.x - targetW * 0.5, item.y - targetH - 2 + bob, targetW, targetH);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(item.x, item.y - 16 + bob, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.kind === 'flag') {
      drawWavingFlag(ctx, item, cfg.saga, elapsed);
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

    // Apply lively movement animation (stride bounce + tilt + squash, limping crash-alien, rolling boulder, or sputtering UFO)
    const hitJitter = e.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0;
    if (e.isBoulder) {
      // Saga 2 rolling quake boulder spins continuously as it charges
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
      const sputter = e.isCrashAlien ? Math.sin(elapsed * 18 + phase) * 0.16 + 0.14 : 0;
      const bank = Math.sin(phase * 0.7) * 0.12 + sputter - recoil * 0.16;
      const wingSquash = 1 + Math.sin(phase * 1.9) * 0.06;
      ctx.translate(hitJitter - recoil * 6, e.isCrashAlien ? Math.sin(elapsed * 14 + phase) * 3 : 0);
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
      // Ground enemy running stride (or asymmetric limping hobble for Saga 2 crash-injured aliens!)
      const stride = Math.sin(phase * (e.isCrashAlien ? 0.78 : 1.0));
      const limpDip = e.isCrashAlien ? (stride > 0 ? -stride * 9 : -stride * 2.5) : -Math.abs(stride) * 6.5;
      const tilt = (e.isCrashAlien ? 0.14 + stride * 0.14 : stride * 0.1) - recoil * 0.18;
      const sqX = 1 + Math.abs(stride) * 0.06;
      const sqY = 1 - Math.abs(stride) * 0.05;
      ctx.translate(hitJitter - recoil * 7, limpDip);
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

    // Dizzy comic stars while stunned (Ground-Pound / Sonic Bark / Shield Bash)
    if (e.stunTimer > 0) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.2;
      for (let si = 0; si < 3; si++) {
        const sa = elapsed * 5 + (si * Math.PI * 2) / 3;
        const sx = Math.cos(sa) * e.w * 0.32;
        const sy = -e.h * 1.08 + Math.sin(sa) * 6;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rr = k % 2 === 0 ? 6 : 2.6;
          const ka = (k * Math.PI) / 5 - Math.PI / 2;
          if (k === 0) ctx.moveTo(sx + Math.cos(ka) * rr, sy + Math.sin(ka) * rr);
          else ctx.lineTo(sx + Math.cos(ka) * rr, sy + Math.sin(ka) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Saga 2 Crash-Survivor Distress FX (bandages & panic alerts on injured troopers; smoke & sparks on damaged UFOs!)
    if (e.isCrashAlien) {
      drawCrashAlienDistress(ctx, e, elapsed);
    }

    ctx.restore();
  }

  // 6. Revamped Visually Striking Multi-Phase Bosses & Telegraphed 3-Move Attack FX!
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    drawBossSpectacle(ctx, boss, cfg, sagaMap, groundY, h, elapsed);
  }

  // 6b. Falling Sky Hazards: Saga 2 Magma Boulders & Saga 4 Hand-Inked Void Meteors (zero sprite-box edges)
  const magmaBoulderSprite = getMappedSprite(SPRITE_MAP[2].boulder);
  for (const m of engineState.meteors) {
    if (!m.alive) continue;
    const isMagma = m.kind === 'magma_boulder';
    const landX = m.landX ?? m.targetX;
    const nearFrac = Math.max(0, Math.min(1, m.y / Math.max(1, m.groundY)));
    const pulse = 1 + Math.sin(elapsed * (10 + nearFrac * 16)) * 0.15;

    ctx.save();
    // Ground impact reticle at the predicted landing point
    ctx.strokeStyle = isMagma
      ? `rgba(249, 115, 22, ${0.5 + nearFrac * 0.5})`
      : `rgba(239, 68, 68, ${0.5 + nearFrac * 0.5})`;
    ctx.fillStyle = isMagma
      ? `rgba(251, 146, 60, ${0.14 + nearFrac * 0.24})`
      : `rgba(192, 132, 252, ${0.14 + nearFrac * 0.22})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(landX, m.groundY - 4, 30 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(landX - 10, m.groundY - 4);
    ctx.lineTo(landX + 10, m.groundY - 4);
    ctx.stroke();

    // Fiery comic atmospheric reentry tail & leading bow-shock oriented along velocity vector
    const tailAngle = Math.atan2(-(m.vy || 1), -(m.vx || 0));
    const tailLen = 74 + nearFrac * 34;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(tailAngle);
    ctx.globalCompositeOperation = 'lighter';
    // Outer streaking flame plume
    const tGrad = ctx.createLinearGradient(-m.size * 0.25, 0, tailLen, 0);
    if (isMagma) {
      tGrad.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
      tGrad.addColorStop(0.28, 'rgba(249, 115, 22, 0.8)');
      tGrad.addColorStop(0.7, 'rgba(220, 38, 38, 0.35)');
      tGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      tGrad.addColorStop(0, 'rgba(250, 232, 255, 0.95)');
      tGrad.addColorStop(0.28, 'rgba(192, 132, 252, 0.82)');
      tGrad.addColorStop(0.7, 'rgba(124, 58, 237, 0.38)');
      tGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');
    }
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.moveTo(-m.size * 0.32, 0);
    ctx.quadraticCurveTo(-m.size * 0.1, -m.size * 0.46, m.size * 0.15, -m.size * 0.36);
    ctx.quadraticCurveTo(tailLen * 0.55, -m.size * 0.18, tailLen, 0);
    ctx.quadraticCurveTo(tailLen * 0.55, m.size * 0.18, m.size * 0.15, m.size * 0.36);
    ctx.quadraticCurveTo(-m.size * 0.1, m.size * 0.46, -m.size * 0.32, 0);
    ctx.closePath();
    ctx.fill();
    // Trailing ember streaks
    ctx.strokeStyle = isMagma ? 'rgba(253, 224, 71, 0.85)' : 'rgba(240, 171, 252, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let s = -1; s <= 1; s += 2) {
      const sy = s * m.size * 0.22;
      const sx = 24 + ((elapsed * 90 + (s > 0 ? 18 : 0)) % 36);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 16, sy * 0.72);
      ctx.stroke();
    }
    ctx.restore();

    // Meteor body: clean Saga 2 boulder sprite for Magma Boulders, or bespoke AA hand-inked Obsidian Rift Meteor
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.rot || 0);
    if (isMagma && magmaBoulderSprite) {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 18;
      const ar = magmaBoulderSprite.width / Math.max(1, magmaBoulderSprite.height);
      const dw = ar >= 1 ? m.size : m.size * ar;
      const dh = ar >= 1 ? m.size / ar : m.size;
      ctx.drawImage(magmaBoulderSprite, -dw * 0.5, -dh * 0.5, dw, dh);
    } else {
      // Painterly hand-inked chiseled basalt/obsidian meteor matching the comic monolith art (zero box edge)
      const r = m.size * 0.44;
      const pts = [
        [0.0, -1.04], [0.68, -0.78], [1.02, -0.18], [0.84, 0.56],
        [0.32, 0.98], [-0.46, 0.9], [-0.96, 0.34], [-0.88, -0.44], [-0.44, -0.88]
      ];
      // Base faceted rock silhouette
      const rockGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r * 1.1);
      if (isMagma) {
        rockGrad.addColorStop(0, '#78716c');
        rockGrad.addColorStop(0.55, '#44403c');
        rockGrad.addColorStop(1, '#1c1917');
      } else {
        rockGrad.addColorStop(0, '#581c87');
        rockGrad.addColorStop(0.45, '#2e1065');
        rockGrad.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px * r, py * r);
        else ctx.lineTo(px * r, py * r);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Comic lit top-left bevel highlight facet
      ctx.fillStyle = isMagma ? 'rgba(251, 146, 60, 0.28)' : 'rgba(216, 180, 254, 0.26)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.94);
      ctx.lineTo(r * 0.56, -r * 0.68);
      ctx.lineTo(r * 0.12, -r * 0.14);
      ctx.lineTo(-r * 0.72, -r * 0.36);
      ctx.lineTo(-r * 0.38, -r * 0.78);
      ctx.closePath();
      ctx.fill();

      // Glowing molten / amethyst rift fracture veins inside the meteor
      ctx.shadowColor = isMagma ? '#f97316' : '#e879f9';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = isMagma ? '#facc15' : '#f0abfc';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.22);
      ctx.lineTo(-r * 0.08, r * 0.08);
      ctx.lineTo(r * 0.54, -r * 0.28);
      ctx.moveTo(-r * 0.08, r * 0.08);
      ctx.lineTo(r * 0.22, r * 0.62);
      ctx.moveTo(-r * 0.08, r * 0.08);
      ctx.lineTo(-r * 0.42, r * 0.56);
      ctx.stroke();

      // Incandescent core crystal node
      ctx.fillStyle = isMagma ? '#fef08a' : '#fae8ff';
      ctx.beginPath();
      ctx.arc(-r * 0.06, r * 0.06, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
      const isDog =
        engineState.selectedHeroId === 'scooby' ||
        engineState.selectedHeroId === 'brigitte' ||
        engineState.selectedHeroId === 'charlie';

      // Grounded contact shadow directly beneath the hero's paws/feet (scales cleanly when airborne)
      const distOffGround = Math.max(0, groundY - player.y);
      const shadowAlpha = player.grounded ? 0.44 : Math.max(0.08, 0.36 - distOffGround * 0.0014);
      const shadowScale = player.grounded ? 1.0 : Math.max(0.45, 1.0 - distOffGround * 0.0022);
      ctx.save();
      ctx.fillStyle = `rgba(5, 8, 17, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(0, player.grounded ? 1 : Math.min(26, distOffGround), (isDog ? 35 : 26) * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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
      const isLowPose = player.specTimer > 0 && engineState.selectedHeroId === 'charlie';
      // Perspective-calibrated foreground heights (~19 px/ft at 720p): Cody/Megan ~114px, Shep ~104px, Scooby/Charlie ~80px, Brigitte ~69px
      const targetH =
        engineState.selectedHeroId === 'brigitte'
          ? player.h * 0.82
          : isDog
          ? isLowPose
            ? player.h * 0.72
            : player.h * 0.96
          : engineState.selectedHeroId === 'shep'
          ? player.h * 1.24
          : player.h * 1.36;
      const drawW = targetH * aspect;
      const runBob =
        player.grounded && Math.abs(player.vx) > 28
          ? -Math.abs(Math.sin(player.walkPhase)) * 4.5
          : 0;
      const squashX = player.landSquash > 0 ? 1 + player.landSquash * 0.1 : 1;
      const squashY = player.landSquash > 0 ? 1 - player.landSquash * 0.08 : 1;

      ctx.scale(squashX, squashY);
      ctx.drawImage(sheetFrame, -drawW * 0.5, -targetH + runBob, drawW, targetH);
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

  // Shockwave / soundwave rings (Scooby Ground-Pound, Brigitte Sonic Bark, Cody Shield Bash, meteors)
  for (const rg of engineState.rings) {
    const a = Math.max(0, rg.life / rg.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = 3 + a * 5;
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = a * 0.35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rg.r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Charlie Tracker Surge magnet aura
  if (engineState.selectedHeroId === 'charlie' && player.magnetTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(elapsed * 8) * 0.06;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.arc(player.x, player.y - 30, 120 + Math.sin(elapsed * 4) * 8, elapsed * 1.5, elapsed * 1.5 + Math.PI * 2);
    ctx.stroke();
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

  // Near foreground parallax layer (1.25x): soft drifting motes for depth (low alpha, never blocks play)
  drawParallaxAtmosphere(ctx, cfg, w, h, cameraX, elapsed, 'near');

  // 9. Screen-Space Arcade Overlays: AA Named Boss HUD Bar (+ Live Move Telegraph Pill) & Combo Badge
  if (boss && boss.hp > 0 && Math.abs(boss.x - player.x) < 1150) {
    const barW = Math.min(500, w - 80);
    const bx = (w - barW) * 0.5;
    const by = 82;
    const hasMoveBanner = Boolean(boss.moveName && (boss.movePhase === 'telegraph' || boss.movePhase === 'execute'));
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.strokeStyle = boss.shielded ? '#22d3ee' : boss.phase === 2 ? '#f43f5e' : '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bx - 14, by - 22, barW + 28, hasMoveBanner ? 62 : 44, 13);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 12px "Segoe UI", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    const phaseTag = boss.shielded
      ? ' • 🛡️ SHIELDED'
      : boss.phase === 2
      ? ' • 🔥 PHASE 2 ENRAGED'
      : ' • PHASE 1';
    ctx.fillText(`👑 ${boss.name}${phaseTag}`, bx, by - 6);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${Math.ceil(boss.hp)} / ${boss.maxHp} HP`, bx + barW, by - 6);

    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.beginPath();
    ctx.roundRect(bx, by + 1, barW, 13, 6);
    ctx.fill();

    const hpGrad = ctx.createLinearGradient(bx, 0, bx + barW, 0);
    if (boss.shielded) {
      hpGrad.addColorStop(0, '#06b6d4');
      hpGrad.addColorStop(1, '#67e8f9');
    } else if (boss.phase === 2) {
      hpGrad.addColorStop(0, '#a855f7');
      hpGrad.addColorStop(0.5, '#f43f5e');
      hpGrad.addColorStop(1, '#fb923c');
    } else {
      hpGrad.addColorStop(0, '#ef4444');
      hpGrad.addColorStop(1, '#facc15');
    }
    ctx.fillStyle = hpGrad;
    const fillW = Math.max(0, (barW - 2) * (boss.hp / boss.maxHp));
    if (fillW > 2) {
      ctx.beginPath();
      ctx.roundRect(bx + 1, by + 2, fillW, 11, 5);
      ctx.fill();
    }

    // 50% Phase 2 threshold notch
    ctx.fillStyle = '#090d16';
    ctx.fillRect(bx + barW * 0.5 - 1, by + 1, 2.5, 13);

    // Live Boss Move Telegraph / Execution Pill
    if (hasMoveBanner) {
      ctx.textAlign = 'center';
      ctx.font = '900 11px "Segoe UI", sans-serif';
      ctx.fillStyle = boss.movePhase === 'telegraph' ? '#fde047' : '#fb7185';
      const prefix = boss.movePhase === 'telegraph' ? '⚠️ INCOMING: ' : '💥 ACTIVE: ';
      ctx.fillText(`${prefix}${boss.moveName}`, bx + barW * 0.5, by + 31);
    }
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

/* =========================================================================
   REVAMPED 4-SAGA BOSS FIGHT SYSTEM (3 TELEGRAPHED DODGEABLE MOVES EACH)
   ========================================================================= */
const BOSS_MOVE_NAMES = {
  4: ['TRACTOR BEAM SWEEP', 'ORBITAL PLASMA STRIKE', 'PLASMA NOVA FAN'],
  10: ['SEISMIC GROUND SLAM', 'MAGMA BOULDER RAIN', 'LAVA FISSURE GEYSERS'],
  15: ['OMEGA SWEEP LASER', 'HOLO-SHIELD BARRAGE', 'EMP ORBITAL GRID'],
  20: ['VOID METEOR STORM', 'ABYSSAL RIFT CURTAIN', 'SINGULARITY NOVA BLAST']
};

function updateBossFight(boss, cfg, groundY, pRect, dt, elapsed) {
  const bossNear = Math.abs(boss.x - player.x) < 960;
  if (bossNear) triggerBanterOnce(`lv${cfg.lv}_boss`);

  // Phase 2 Overload at <= 50% HP
  if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
    boss.phase = 2;
    engineState.shakeTimer = 0.55;
    engineState.hitStop = 0.06;
    vibrate(110);
    audio.sfx('krakoom');
    spawnExplosion(boss.x, boss.y, 175);
    spawnRing(boss.x, boss.y, 260, '#f43f5e', 0.55);
    spawnPopup(boss.x, boss.y - 72, 'PHASE 2 ENRAGED!', '#f43f5e', 1.35);

    if (cfg.lv === 4) {
      [-150, 150].forEach((dx, i) => {
        engineState.enemies.push({
          x: boss.x + dx,
          y: boss.y + 40,
          w: 88,
          h: 88,
          vx: -115,
          flying: true,
          baseY: groundY - 190 - i * 30,
          hp: 45,
          maxHp: 45,
          spriteIdx: 2 + i,
          shootCd: 0.9 + i * 0.4
        });
      });
      showRadioBanter({ heroId: 'cody', tag: 'PHASE 2 • MOTHERSHIP', text: 'Mothership deploying interceptor UFOs—watch the orbital strikes!' });
    } else if (cfg.lv === 10) {
      showRadioBanter({ heroId: 'scooby', tag: 'PHASE 2 • MEGA-TREMOR', text: 'Woof! Massive quake surge—dodge the lava geysers and shockwaves!' });
    } else if (cfg.lv === 15) {
      showRadioBanter({ heroId: 'megan', tag: 'PHASE 2 • OMEGA CORE', text: 'Omega Core overcharging! Jump the sweep laser and watch the EMP grid!' });
    } else if (cfg.lv === 20) {
      showRadioBanter({ heroId: 'all', tag: 'PHASE 2 • RIFT CLOSING', text: 'The Abyssal Rift is surging! Escape its gravity pull before Nova Blast!' });
    }
  }

  boss.facing = player.x < boss.x ? -1 : 1;
  if (boss.recoilTimer > 0) boss.recoilTimer = Math.max(0, boss.recoilTimer - dt);
  if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);
  boss.riftAngle = (boss.riftAngle || 0) + dt * (boss.phase === 2 ? 3.6 : 1.7);
  boss.yOffset = boss.yOffset || 0;
  boss.zones = boss.zones || [];

  // Default hover patrol (modified during specific boss moves)
  const isP2 = boss.phase === 2;
  let moveSpd = isP2 ? 195 : 135;
  if (cfg.lv === 4 && boss.moveIdx === 0 && boss.movePhase === 'execute') moveSpd = isP2 ? 290 : 225;
  if (boss.movePhase === 'telegraph' && ((cfg.lv === 10 && boss.moveIdx === 0) || (cfg.lv === 15 && boss.moveIdx === 0) || (cfg.lv === 20 && boss.moveIdx === 2))) {
    moveSpd = 35;
  }
  boss.x += boss.dir * moveSpd * dt;
  const arenaMin = cfg.length - 620;
  const arenaMax = cfg.length - 110;
  if (boss.x < arenaMin) boss.dir = 1;
  if (boss.x > arenaMax) boss.dir = -1;

  // Reset per-frame transient flags
  boss.beamActive = false;
  boss.beamWarn = false;
  boss.shielded = false;
  boss.laserWarn = false;
  boss.laserActive = false;
  boss.novaWarn = false;
  boss.novaRadius = 0;

  // Smoothly return yOffset toward 0 unless slamming
  if (!(cfg.lv === 10 && boss.moveIdx === 0 && boss.movePhase !== 'idle')) {
    boss.yOffset += (0 - boss.yOffset) * Math.min(1, dt * 6);
  }

  if (!bossNear) return;

  // 3-Move State Machine: idle -> telegraph -> execute -> next move
  const names = BOSS_MOVE_NAMES[cfg.lv] || BOSS_MOVE_NAMES[4];
  boss.movePhase = boss.movePhase || 'idle';
  boss.moveIdx = boss.moveIdx ?? 0;
  boss.moveTimer = (boss.moveTimer ?? 1.0) - dt;
  boss.moveName = names[boss.moveIdx % 3];

  if (boss.movePhase === 'idle') {
    boss.zones = [];
    if (boss.moveTimer <= 0) {
      boss.movePhase = 'telegraph';
      boss.moveTimer = isP2 ? 0.8 : 1.0;
      boss.moveExecuted = false;
      boss.subBurstTimer = 0;
      boss.laserAngle = Math.atan2(groundY - 24 - boss.y, player.x - 160 - boss.x);
      spawnPopup(boss.x, boss.y - boss.h * 0.65, `⚠️ ${boss.moveName}!`, '#fde047', 1.05);

      // Setup ground strike zones during telegraph so player has full 0.8–1.0s to reposition!
      if ((cfg.lv === 4 && boss.moveIdx === 1) || (cfg.lv === 10 && boss.moveIdx === 2) || (cfg.lv === 15 && boss.moveIdx === 2)) {
        const count = isP2 ? 5 : 4;
        const baseX = Math.max(arenaMin - 80, player.x - 240);
        const spacing = 165;
        const jitter = (Math.random() - 0.5) * 35;
        boss.zones = [];
        for (let i = 0; i < count; i++) {
          boss.zones.push({
            x: baseX + i * spacing + jitter,
            w: 66,
            kind: cfg.lv === 4 ? 'plasma_pillar' : cfg.lv === 10 ? 'lava_geyser' : 'emp_pillar',
            active: false
          });
        }
      }
    }
  } else if (boss.movePhase === 'telegraph') {
    // Telegraph visuals & wind-up physics
    if (cfg.lv === 4 && boss.moveIdx === 0) boss.beamWarn = true;
    if (cfg.lv === 10 && boss.moveIdx === 0) {
      boss.yOffset += (-62 - boss.yOffset) * Math.min(1, dt * 5);
    }
    if (cfg.lv === 15 && boss.moveIdx === 0) {
      boss.laserWarn = true;
    }
    if (cfg.lv === 15 && boss.moveIdx === 1) {
      boss.shielded = true;
    }
    if (cfg.lv === 20 && boss.moveIdx === 2) {
      boss.novaWarn = true;
      const frac = 1 - Math.max(0, boss.moveTimer) / (isP2 ? 0.8 : 1.0);
      boss.novaRadius = 60 + frac * 220;
      // Gentle singularity gravity pull toward boss during telegraph—player must sprint/dash away!
      const dx = boss.x - player.x;
      if (Math.abs(dx) < 360 && player.dashTimer <= 0) {
        player.x += Math.sign(dx) * 145 * dt;
      }
    }

    if (boss.moveTimer <= 0) {
      boss.movePhase = 'execute';
      boss.moveTimer =
        (cfg.lv === 15 && boss.moveIdx === 1)
          ? (isP2 ? 2.1 : 2.5)
          : (cfg.lv === 4 && boss.moveIdx === 0) || (cfg.lv === 15 && boss.moveIdx === 0)
          ? (isP2 ? 1.55 : 1.8)
          : 1.25;
      boss.moveExecuted = false;
      boss.subBurstTimer = 0;
    }
  } else if (boss.movePhase === 'execute') {
    // ---------------- LV 4: ALIEN MOTHERSHIP ----------------
    if (cfg.lv === 4) {
      if (boss.moveIdx === 0) {
        // Move 1: Sweeping Green Tractor Beam
        boss.beamActive = true;
        const beamRect = { x: boss.x - 52, y: boss.y + 10, w: 104, h: Math.max(100, groundY - boss.y) };
        if (rectsOverlap(pRect, beamRect)) {
          damagePlayer(18, boss.x);
          player.vy = -360;
        }
      } else if (boss.moveIdx === 1) {
        // Move 2: Orbital Plasma Strikes on telegraphed ground markers
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          engineState.shakeTimer = 0.28;
          audio.sfx('ufo');
        }
        boss.zones.forEach(z => {
          z.active = true;
          const zRect = { x: z.x - z.w * 0.42, y: 0, w: z.w * 0.84, h: groundY };
          if (rectsOverlap(pRect, zRect)) damagePlayer(20, z.x);
        });
      } else {
        // Move 3: Staggered 5-bolt Plasma Nova Fan
        boss.subBurstTimer -= dt;
        if (boss.subBurstTimer <= 0) {
          boss.subBurstTimer = isP2 ? 0.5 : 0.65;
          boss.recoilTimer = 0.22;
          audio.sfx('ufo');
          const ang = Math.atan2(player.y - 44 - boss.y, player.x - boss.x);
          const fan = isP2 ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.32, -0.16, 0, 0.16, 0.32];
          fan.forEach((off, idx) => {
            engineState.projectiles.push({
              x: boss.x,
              y: boss.y + 24,
              vx: Math.cos(ang + off) * 430,
              vy: Math.sin(ang + off) * 430,
              friendly: false,
              life: 2.5,
              style: idx % 2 === 0 ? 'plasma' : 'laser',
              color: idx % 2 === 0 ? '#4ade80' : '#c084fc',
              accent: '#fef08a',
              size: 1.25
            });
          });
          spawnParticles(boss.x, boss.y + 24, '#4ade80', 10);
        }
      }
    }

    // ---------------- LV 10: CATACLYSM MEGA-TREMOR ----------------
    else if (cfg.lv === 10) {
      if (boss.moveIdx === 0) {
        // Move 1: Seismic Ground Slam + twin low shockwaves
        boss.yOffset += (70 - boss.yOffset) * Math.min(1, dt * 16);
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          engineState.shakeTimer = 0.45;
          vibrate(65);
          audio.sfx('kraaak');
          spawnExplosion(boss.x, groundY - 22, 145);
          spawnRing(boss.x, groundY - 12, 230, '#f97316', 0.45);
          [-1, 1].forEach(dir => {
            engineState.projectiles.push({
              x: boss.x + dir * 32,
              y: groundY - 22,
              vx: dir * (isP2 ? 460 : 370),
              vy: 0,
              friendly: false,
              life: 2.4,
              style: 'magma',
              color: '#f97316',
              accent: '#fef08a',
              size: 1.45
            });
          });
        }
      } else if (boss.moveIdx === 1) {
        // Move 2: Magma Boulder Rain from the sky
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          audio.sfx('kraaak');
          const count = isP2 ? 5 : 4;
          for (let b = 0; b < count; b++) {
            const tx = player.x + (b - (count - 1) * 0.5) * 155 + 40;
            const startX = tx + 110;
            const vx = -80;
            const vy = 350;
            engineState.meteors.push({
              kind: 'magma_boulder',
              x: startX,
              y: -45 - b * 65,
              targetX: tx,
              landX: startX + vx * ((groundY - 12 + 45 + b * 65) / vy),
              groundY,
              vx,
              vy,
              size: 62,
              rot: b * 1.1,
              alive: true
            });
          }
        }
      } else {
        // Move 3: Pyroclastic Lava Fissure Geysers erupting on marked road cracks
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          engineState.shakeTimer = 0.32;
          audio.sfx('krakoom');
        }
        boss.zones.forEach(z => {
          z.active = true;
          const zRect = { x: z.x - z.w * 0.42, y: groundY - 260, w: z.w * 0.84, h: 260 };
          if (rectsOverlap(pRect, zRect)) damagePlayer(20, z.x);
        });
      }
    }

    // ---------------- LV 15: OMEGA AI CORE ----------------
    else if (cfg.lv === 15) {
      if (boss.moveIdx === 0) {
        // Move 1: Sweeping Crimson Hyper-Laser across the arena
        boss.laserActive = true;
        boss.laserAngle += (boss.facing > 0 ? -0.42 : 0.42) * dt;
        const bx0 = boss.x;
        const by0 = boss.y + 10;
        const bx1 = bx0 + Math.cos(boss.laserAngle) * 760;
        const by1 = by0 + Math.sin(boss.laserAngle) * 760;
        // Point-to-segment distance check against hero center
        const px = player.x;
        const py = player.y - player.h * 0.5;
        const ldx = bx1 - bx0;
        const ldy = by1 - by0;
        const tProj = Math.max(0, Math.min(1, ((px - bx0) * ldx + (py - by0) * ldy) / Math.max(1, ldx * ldx + ldy * ldy)));
        const dist = Math.hypot(px - (bx0 + tProj * ldx), py - (by0 + tProj * ldy));
        if (dist < 28) damagePlayer(20, boss.x);
      } else if (boss.moveIdx === 1) {
        // Move 2: Hexagonal Holo-Shield Dome + Rapid Lightning Barrage
        boss.shielded = true;
        boss.subBurstTimer -= dt;
        if (boss.subBurstTimer <= 0) {
          boss.subBurstTimer = isP2 ? 0.52 : 0.72;
          boss.recoilTimer = 0.18;
          audio.sfx('attack');
          const ang = Math.atan2(player.y - 44 - boss.y, player.x - boss.x);
          [-0.22, 0, 0.22].forEach(off => {
            engineState.projectiles.push({
              x: boss.x,
              y: boss.y + 16,
              vx: Math.cos(ang + off) * 480,
              vy: Math.sin(ang + off) * 480,
              friendly: false,
              life: 2.3,
              style: 'lightning',
              color: '#22d3ee',
              accent: '#ecfeff',
              size: 1.2
            });
          });
        }
      } else {
        // Move 3: EMP Orbital Grid Strikes
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          engineState.shakeTimer = 0.28;
          audio.sfx('ufo');
        }
        boss.zones.forEach(z => {
          z.active = true;
          const zRect = { x: z.x - z.w * 0.42, y: 0, w: z.w * 0.84, h: groundY };
          if (rectsOverlap(pRect, zRect)) damagePlayer(20, z.x);
        });
      }
    }

    // ---------------- LV 20: ABYSSAL OVERLORD ----------------
    else if (cfg.lv === 20) {
      if (boss.moveIdx === 0) {
        // Move 1: Void Meteor Storm
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          audio.sfx('krakoom');
          const count = isP2 ? 6 : 5;
          for (let m = 0; m < count; m++) {
            const tx = player.x + (m - (count - 1) * 0.5) * 145 + 60;
            const startX = tx + 160;
            const vx = -140;
            const vy = 350;
            engineState.meteors.push({
              kind: 'void_meteor',
              x: startX,
              y: -50 - m * 60,
              targetX: tx,
              landX: startX + vx * ((groundY - 12 + 50 + m * 60) / vy),
              groundY,
              vx,
              vy,
              size: 64,
              rot: m * 0.9,
              alive: true
            });
          }
        }
      } else if (boss.moveIdx === 1) {
        // Move 2: Staggered Abyssal Rift Curtain (low ground wave + mid-air spread fan)
        boss.subBurstTimer -= dt;
        if (boss.subBurstTimer <= 0) {
          boss.subBurstTimer = isP2 ? 0.55 : 0.7;
          boss.recoilTimer = 0.22;
          audio.sfx('ufo');
          // Low ground wave to jump over
          engineState.projectiles.push({
            x: boss.x,
            y: groundY - 24,
            vx: boss.facing * 430,
            vy: 0,
            friendly: false,
            life: 2.5,
            style: 'void',
            color: '#c084fc',
            accent: '#f5d0fe',
            size: 1.4
          });
          // High aimed fan
          const ang = Math.atan2(player.y - 54 - boss.y, player.x - boss.x);
          const fan = isP2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];
          fan.forEach(off => {
            engineState.projectiles.push({
              x: boss.x,
              y: boss.y + 18,
              vx: Math.cos(ang + off) * 440,
              vy: Math.sin(ang + off) * 440,
              friendly: false,
              life: 2.5,
              style: 'void',
              color: '#a855f7',
              accent: '#f5d0fe',
              size: 1.25
            });
          });
        }
      } else {
        // Move 3: Singularity Nova Blast detonation!
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          engineState.shakeTimer = 0.5;
          vibrate(90);
          audio.sfx('krakoom');
          spawnRing(boss.x, boss.y, 290, '#c084fc', 0.55);
          spawnRing(boss.x, boss.y, 240, '#f43f5e', 0.45);
          spawnExplosion(boss.x, boss.y, 210);
          const dist = Math.hypot(player.x - boss.x, player.y - 42 - boss.y);
          if (dist < 280) damagePlayer(26, boss.x);
        }
      }
    }

    if (boss.moveTimer <= 0) {
      boss.movePhase = 'idle';
      boss.moveIdx = (boss.moveIdx + 1) % 3;
      boss.moveTimer = isP2 ? 0.85 : 1.15;
      boss.zones = [];
    }
  }
}

function drawBossSpectacle(ctx, boss, cfg, sagaMap, groundY, viewH, elapsed) {
  const bossHoverY = boss.y + (boss.yOffset || 0) + Math.sin(elapsed * 3.2) * 10;
  const bossBank = Math.sin(elapsed * 2.4) * 0.06;
  const bossRecoil = boss.recoilTimer > 0 ? boss.recoilTimer / 0.22 : 0;
  const bossFacing = boss.facing || (player.x < boss.x ? -1 : 1);
  const isP2 = boss.phase === 2;

  // 1. Boss Ground Strike Zones (Orbital Plasma / Lava Geysers / EMP Grid Pillars)
  if (boss.zones && boss.zones.length > 0) {
    boss.zones.forEach(z => {
      ctx.save();
      const col = z.kind === 'plasma_pillar' ? '#4ade80' : z.kind === 'lava_geyser' ? '#f97316' : '#22d3ee';
      const hot = z.kind === 'plasma_pillar' ? '#dcfce7' : z.kind === 'lava_geyser' ? '#fef08a' : '#ecfeff';
      if (!z.active) {
        // Flashing warning reticle on road
        const blink = Math.floor(elapsed * 16) % 2 === 0;
        ctx.strokeStyle = blink ? hot : col;
        ctx.fillStyle = z.kind === 'lava_geyser' ? 'rgba(249, 115, 22, 0.28)' : z.kind === 'emp_pillar' ? 'rgba(34, 211, 238, 0.25)' : 'rgba(74, 222, 128, 0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(z.x, groundY + 2, z.w * 0.55, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(z.x, z.kind === 'lava_geyser' ? groundY - 120 : 0);
        ctx.lineTo(z.x, groundY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = blink ? '#fde047' : col;
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠', z.x, groundY - 16);
      } else {
        // Active blazing column!
        ctx.globalCompositeOperation = 'lighter';
        const topY = z.kind === 'lava_geyser' ? groundY - 265 : 0;
        const colH = groundY - topY + 6;
        const grad = ctx.createLinearGradient(z.x - z.w * 0.5, 0, z.x + z.w * 0.5, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.25, col);
        grad.addColorStop(0.5, hot);
        grad.addColorStop(0.75, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(z.x - z.w * 0.58, topY, z.w * 1.16, colH);
        ctx.beginPath();
        ctx.ellipse(z.x, groundY + 2, z.w * 0.85, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // 2. Dramatic Boss-Specific Background Aura & Special Move Beams
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraCol =
    cfg.lv === 4
      ? isP2 ? 'rgba(217, 70, 239, 0.34)' : 'rgba(74, 222, 128, 0.28)'
      : cfg.lv === 10
      ? 'rgba(249, 115, 22, 0.32)'
      : cfg.lv === 15
      ? isP2 ? 'rgba(244, 63, 94, 0.34)' : 'rgba(34, 211, 238, 0.3)'
      : 'rgba(168, 85, 247, 0.38)';
  const aR = boss.w * (isP2 ? 0.95 : 0.78) + Math.sin(elapsed * 6) * 14;
  const aGrad = ctx.createRadialGradient(boss.x, bossHoverY, 12, boss.x, bossHoverY, aR);
  aGrad.addColorStop(0, auraCol);
  aGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.arc(boss.x, bossHoverY, aR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lv 4 Sweeping Tractor Beam
  if (cfg.lv === 4 && (boss.beamWarn || boss.beamActive)) {
    const beamH = Math.max(140, viewH - bossHoverY);
    ctx.save();
    if (boss.beamActive) {
      ctx.globalCompositeOperation = 'lighter';
      const bgGrad = ctx.createLinearGradient(boss.x, bossHoverY + 10, boss.x, bossHoverY + beamH);
      bgGrad.addColorStop(0, 'rgba(134, 239, 172, 0.9)');
      bgGrad.addColorStop(0.5, 'rgba(34, 197, 94, 0.55)');
      bgGrad.addColorStop(1, 'rgba(34, 197, 94, 0.15)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.moveTo(boss.x - 36, bossHoverY + 16);
      ctx.lineTo(boss.x + 36, bossHoverY + 16);
      ctx.lineTo(boss.x + 86, bossHoverY + beamH);
      ctx.lineTo(boss.x - 86, bossHoverY + beamH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fillRect(boss.x - 14, bossHoverY + 16, 28, beamH);
    } else if (Math.floor(elapsed * 18) % 2 === 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(boss.x - 24, bossHoverY + 16);
      ctx.lineTo(boss.x - 62, groundY);
      ctx.moveTo(boss.x + 24, bossHoverY + 16);
      ctx.lineTo(boss.x + 62, groundY);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Lv 15 Counter-Rotating Holographic Energy Rings & Sweeping Crimson Hyper-Laser
  if (cfg.lv === 15) {
    ctx.save();
    ctx.translate(boss.x, bossHoverY);
    ctx.strokeStyle = isP2 ? 'rgba(244, 63, 94, 0.75)' : 'rgba(34, 211, 238, 0.72)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([22, 14]);
    ctx.rotate(elapsed * 1.8);
    ctx.beginPath();
    ctx.arc(0, 0, boss.w * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-elapsed * 3.8);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
    ctx.setLineDash([12, 18]);
    ctx.beginPath();
    ctx.arc(0, 0, boss.w * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (boss.laserWarn || boss.laserActive) {
      const ang = boss.laserAngle ?? Math.PI * 0.75;
      const ex = boss.x + Math.cos(ang) * 760;
      const ey = bossHoverY + 10 + Math.sin(ang) * 760;
      ctx.save();
      if (boss.laserActive) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 24;
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(boss.x, bossHoverY + 10);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
        ctx.stroke();
      } else {
        ctx.strokeStyle = Math.floor(elapsed * 20) % 2 === 0 ? '#fde047' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(boss.x, bossHoverY + 10);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Lv 10 Wrecked Mothership billowing crash smoke & volcanic hull arcs
  if (cfg.lv === 10) {
    ctx.save();
    ctx.translate(boss.x, bossHoverY);
    for (let i = 0; i < 5; i++) {
      const sf = (elapsed * 0.9 + i * 0.2) % 1;
      const sx = (i % 2 === 0 ? -48 : 42) + Math.sin(elapsed * 2 + i) * 16;
      const sy = -28 - sf * 84;
      ctx.fillStyle = `rgba(30, 41, 59, ${(1 - sf) * 0.68})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 14 + sf * 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Lv 20 Abyssal Overlord Spinning Rift Vortex + Singularity Nova Warning Ring
  if (cfg.lv === 20) {
    const vortex = getMappedSprite(sagaMap.riftVortex);
    ctx.save();
    ctx.translate(boss.x, bossHoverY);
    ctx.rotate(boss.riftAngle || 0);
    const vScale = isP2 ? 1.95 : 1.5;
    if (vortex) {
      ctx.globalAlpha = isP2 ? 0.95 : 0.72;
      ctx.drawImage(vortex, -boss.w * vScale * 0.5, -boss.w * vScale * 0.5, boss.w * vScale, boss.w * vScale);
    }
    ctx.restore();

    if (boss.novaWarn && boss.novaRadius > 10) {
      ctx.save();
      ctx.strokeStyle = Math.floor(elapsed * 18) % 2 === 0 ? '#f43f5e' : '#e879f9';
      ctx.fillStyle = 'rgba(168, 85, 247, 0.18)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(boss.x, bossHoverY, boss.novaRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Main Boss Sprite (with banking, recoil, Phase 2 glow, and Lv 4 pulsing saucer rim lights!)
  const bossSlice = getMappedSprite(sagaMap.boss);
  ctx.save();
  ctx.translate(boss.x + (boss.hitFlash > 0 ? (Math.random() - 0.5) * 9 : 0), bossHoverY - bossRecoil * 6);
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

  // Lv 4 animated rotating rim lights along the Mothership saucer hull
  if (cfg.lv === 4) {
    const lightCols = ['#4ade80', '#38bdf8', '#facc15', '#f472b6'];
    for (let li = 0; li < 6; li++) {
      const lx = -boss.w * 0.42 + (li / 5) * (boss.w * 0.84);
      const ly = Math.sin((li / 5) * Math.PI) * 14 + 4;
      const col = lightCols[(li + Math.floor(elapsed * 6)) % lightCols.length];
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  if (boss.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 0, boss.w * 0.52, boss.h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Lv 15 Omega AI Core Cycling Cyan Holo-Shield Dome
  if (boss.shielded) {
    const shieldSprite = getMappedSprite(sagaMap.bossShield);
    ctx.save();
    ctx.globalAlpha = 0.72 + Math.sin(elapsed * 12) * 0.14;
    if (shieldSprite) {
      ctx.drawImage(shieldSprite, boss.x - boss.w * 0.78, bossHoverY - boss.h * 0.72, boss.w * 1.56, boss.h * 1.44);
    }
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(boss.x, bossHoverY, boss.w * 0.68, boss.h * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/* =========================================================================
   SAGA 2 SPARKING DOWNED TRANSFORMER, LIVE WIRES & DYNAMIC SURFACE LIGHTING
   ========================================================================= */
function drawDownedPowerLine(ctx, hz, sagaMap, elapsed) {
  const x = hz.x;
  const y = hz.y;
  const active = Boolean(hz.active);
  const warn = Boolean(hz.warning);

  // High-frequency electrical flicker envelope (strongest during active surge, simmering sparks between)
  const flicker = active
    ? 0.68 + 0.32 * Math.abs(Math.sin(elapsed * 46 + x))
    : warn
    ? 0.38 + 0.25 * Math.abs(Math.sin(elapsed * 26))
    : 0.18 + 0.14 * Math.max(0, Math.sin(elapsed * 13 + x * 0.1));

  ctx.save();

  // 1. Dynamic additive electrical lighting bouncing off surrounding asphalt & background structures!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Wide cyan-blue reflection pool illuminated directly across the asphalt road surface
  const roadLightR = 115 + flicker * 48;
  const roadGrad = ctx.createRadialGradient(x + 12, y + 4, 4, x + 12, y + 6, roadLightR);
  roadGrad.addColorStop(0, `rgba(186, 230, 253, ${0.55 * flicker})`);
  roadGrad.addColorStop(0.35, `rgba(56, 189, 248, ${0.38 * flicker})`);
  roadGrad.addColorStop(0.75, `rgba(14, 165, 233, ${0.15 * flicker})`);
  roadGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.ellipse(x + 12, y + 6, roadLightR, 28 + flicker * 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Upward ambient bounce halo lighting nearby ruined walls, rubble, and ash clouds
  const haloR = 148 + flicker * 58;
  const haloGrad = ctx.createRadialGradient(x + 8, y - 34, 8, x + 8, y - 34, haloR);
  haloGrad.addColorStop(0, `rgba(224, 242, 254, ${0.36 * flicker})`);
  haloGrad.addColorStop(0.45, `rgba(56, 189, 248, ${0.24 * flicker})`);
  haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(x + 8, y - 34, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 2. Painterly AA Fallen Utility Pole & Mounted Steel Transformer Sprite (saga2_hazards:1)
  const poleSprite = getMappedSprite(sagaMap?.downedPole);
  const vibX = active ? (Math.random() - 0.5) * 2.2 : 0;
  let tx = x + 16;
  let ty = y - 48;
  let tip1X = x + 52 + Math.sin(elapsed * (active ? 15 : 6) + x) * (active ? 10 : 4);
  let tip1Y = y - 6 - Math.abs(Math.cos(elapsed * (active ? 12 : 5))) * (active ? 12 : 4);
  let tip2X = x - 36 + Math.cos(elapsed * (active ? 13 : 5) + x) * (active ? 9 : 3);
  let tip2Y = y - 8 - Math.abs(Math.sin(elapsed * (active ? 11 : 4))) * (active ? 10 : 3);

  if (poleSprite) {
    const pw = poleSprite.naturalWidth || poleSprite.width || 160;
    const ph = poleSprite.naturalHeight || poleSprite.height || 120;
    const targetH = 136;
    const targetW = targetH * (pw / Math.max(1, ph));
    ctx.drawImage(poleSprite, x - targetW * 0.48 + vibX, y - targetH + 8, targetW, targetH);
    // Align transformer spark origin right onto the mounted steel cylinder on the painterly sprite
    tx = x + targetW * 0.08 + vibX;
    ty = y - targetH * 0.48;
  } else {
    // Fallback inked pole & drum
    ctx.save();
    ctx.translate(x - 24, y + 2);
    ctx.rotate(0.55);
    ctx.fillStyle = '#5c4033';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-7, -76, 14, 78);
    ctx.strokeRect(-7, -76, 14, 78);
    ctx.restore();
  }

  // Rising dark scorched smoke wisp billowing from the damaged steel transformer
  for (let s = 0; s < 3; s++) {
    const sf = (elapsed * 0.85 + s * 0.33 + x * 0.01) % 1;
    ctx.fillStyle = `rgba(30, 41, 59, ${(1 - sf) * 0.52})`;
    ctx.beginPath();
    ctx.arc(tx + Math.sin(elapsed * 2 + s) * 9, ty - 12 - sf * 48, 5 + sf * 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Extra live dangling power wire whipping down onto the asphalt
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx + 6, ty - 14);
  ctx.quadraticCurveTo(x + 42, y - 34, tip1X, tip1Y);
  ctx.moveTo(tx - 16, ty - 18);
  ctx.quadraticCurveTo(x - 24, y - 36, tip2X, tip2Y);
  ctx.stroke();

  // 4. Crackling electrical arcs & bouncing hot sparks!
  const drawArc = (ax, ay, bx, by, segs, col, width) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const mx = ax + (bx - ax) * f + (Math.random() - 0.5) * 14;
      const my = ay + (by - ay) * f + (Math.random() - 0.5) * 12;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(bx, by);
    ctx.stroke();
  };

  if (active || (warn && Math.floor(elapsed * 20) % 2 === 0)) {
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = active ? 20 : 10;
    // Primary arc from transformer bushings down to live wire tip on road
    drawArc(tx, ty - 8, tip1X, tip1Y, 5, '#38bdf8', active ? 4.2 : 2.5);
    drawArc(tx, ty - 8, tip1X, tip1Y, 5, '#ffffff', active ? 1.8 : 1.1);
    if (active) {
      // Secondary arc snapping to left wire tip & grounding on the road
      drawArc(tx - 8, ty - 4, tip2X, tip2Y, 4, '#22d3ee', 3.2);
      drawArc(tx - 8, ty - 4, tip2X, tip2Y, 4, '#fef08a', 1.4);
      drawArc(tip1X, tip1Y, x + 64, y + 1, 3, '#38bdf8', 2.4);
    }
    ctx.restore();
  }

  // Hot looping sparks spraying out from the transformer & wire tips and bouncing off the asphalt
  const sparkCount = active ? 9 : 3;
  for (let i = 0; i < sparkCount; i++) {
    const sf = (elapsed * (active ? 3.2 : 1.8) + i * (1 / sparkCount)) % 1;
    const ox = i % 2 === 0 ? tip1X : tx;
    const oy = i % 2 === 0 ? tip1Y : ty - 4;
    const dir = (i % 2 === 0 ? 1 : -1) * (20 + (i % 3) * 14);
    const sx = ox + dir * sf;
    const arcH = Math.sin(sf * Math.PI) * (active ? 28 : 14);
    const sy = Math.min(y + 1, oy - arcH + sf * sf * 28);
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#38bdf8';
    ctx.globalAlpha = 1 - sf * 0.85;
    ctx.beginPath();
    ctx.arc(sx, sy, active ? 2.5 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

/* =========================================================================
   HIGH-WIND CLOTH-PHYSICS WAVING CHECKPOINT FLAG
   ========================================================================= */
function drawWavingFlag(ctx, item, sagaId, elapsed) {
  const x = item.x;
  const y = item.y;
  const tagged = Boolean(item.collected);

  // High-wind gust profile (extra fierce in Saga 2 geophysical storms & Saga 4 rift)
  const highWind = sagaId === 2 || sagaId === 4;
  const baseSpeed = highWind ? 15.5 : 10.5;
  const gust = 0.8 + 0.35 * Math.sin(elapsed * 2.1 + x * 0.01) + 0.22 * Math.sin(elapsed * 5.3);
  // Extra whoosh gust when the hero dashes or runs right past the flag
  const nearHero = Math.abs(player.x - x) < 110 ? Math.min(1, Math.abs(player.vx) / 300) * 0.55 : 0;
  const wind = (highWind ? 1.25 : 0.9) * gust + nearHero;

  const poleH = 74;
  const poleBend = Math.min(6.5, wind * 3.1 + Math.sin(elapsed * baseSpeed * 0.5) * 0.8);
  const topX = x + poleBend;
  const topY = y - poleH;

  ctx.save();

  // 1. Anchored stone/rubble mound at the base of the pole
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 12, 4.5, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Slightly flexing metallic flagpole + finial ball
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + poleBend * 0.3, y - poleH * 0.55, topX, topY);
  ctx.stroke();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 1);
  ctx.quadraticCurveTo(x + poleBend * 0.3, y - poleH * 0.55, topX, topY);
  ctx.stroke();

  // Pole top finial
  ctx.fillStyle = tagged ? '#4ade80' : '#f8fafc';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(topX, topY - 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. Multi-segment cloth wave simulation (10 cloth nodes from hoist to fly tip)
  const segs = 10;
  const flagLen = 46 + Math.min(6, wind * 3);
  const hoistH = 27;
  const hoistTopY = topY + 3;
  const topPts = [];
  const botPts = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // Pin tightly at pole (u = 0); whip progressively harder toward trailing tip (u = 1)
    const env = u * (0.45 + 0.55 * u);
    const wave1 = Math.sin(u * 5.6 - elapsed * baseSpeed) * (4.8 * wind);
    const wave2 = Math.sin(u * 11.4 - elapsed * baseSpeed * 1.65 + 0.8) * (1.8 * wind);
    const lift = -u * (2.5 * wind); // Strong wind lifts the trailing tail slightly
    const dx = topX + 2 + u * flagLen - Math.abs(wave1) * 0.14 * u;
    const dyMid = (wave1 + wave2) * env + lift;
    // Tapered pennant height (full at hoist, crisp pennant tip at fly)
    const localH = hoistH * (1 - u * 0.72);
    const topYNode = hoistTopY + dyMid + (hoistH - localH) * 0.35;
    const botYNode = topYNode + localH;
    topPts.push({ x: dx, y: topYNode, slope: Math.cos(u * 5.6 - elapsed * baseSpeed) });
    botPts.push({ x: dx, y: botYNode });
  }

  // Fill comic pennant body (orange checkpoint flag, gold in Saga 4, glowing brighter when tagged)
  const fGrad = ctx.createLinearGradient(topX, hoistTopY, topX + flagLen, hoistTopY + hoistH);
  if (sagaId === 4) {
    fGrad.addColorStop(0, '#fde047');
    fGrad.addColorStop(0.6, '#f59e0b');
    fGrad.addColorStop(1, '#d97706');
  } else {
    fGrad.addColorStop(0, tagged ? '#fbbf24' : '#fb923c');
    fGrad.addColorStop(0.55, '#f97316');
    fGrad.addColorStop(1, '#ea580c');
  }

  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i <= segs; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
  for (let i = segs; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
  ctx.closePath();
  ctx.fillStyle = fGrad;
  ctx.fill();

  // Dynamic cel-shaded cloth fold highlights & shadow troughs synced to the traveling wave slope
  ctx.save();
  ctx.clip();
  for (let i = 1; i < segs; i++) {
    const p0 = topPts[i];
    const b0 = botPts[i];
    const p1 = topPts[i + 1];
    const b1 = botPts[i + 1];
    if (p0.slope > 0.2) {
      ctx.fillStyle = `rgba(255, 251, 235, ${Math.min(0.42, p0.slope * 0.38)})`;
    } else if (p0.slope < -0.2) {
      ctx.fillStyle = `rgba(124, 45, 18, ${Math.min(0.45, -p0.slope * 0.42)})`;
    } else {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp dark-ink comic outline around the waving pennant
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i <= segs; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
  for (let i = segs; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
  ctx.closePath();
  ctx.stroke();

  // Tagged checkpoint emerald beacon glow at finial
  if (tagged) {
    ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
    ctx.beginPath();
    ctx.arc(topX, topY - 2, 9 + Math.sin(elapsed * 6) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fast subtle wind-streak wisps whipping past the fluttering flag tip in high wind
  if (highWind || nearHero > 0.1) {
    const tip = topPts[segs];
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      const wf = (elapsed * 2.8 + wIdx * 0.5) % 1;
      const wx = tip.x - 4 + wf * 26;
      const wy = tip.y + (wIdx === 0 ? -3 : 7) + Math.sin(elapsed * 12 + wIdx) * 2;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - wf) * 0.55})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 12 * (1 - wf * 0.4), wy - 1);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/* =========================================================================
   SAGA 2 CRASH-INJURED ALIEN & DAMAGED UFO DISTRESS OVERLAYS
   ========================================================================= */
function drawCrashAlienDistress(ctx, e, elapsed) {
  ctx.save();
  if (e.flying) {
    // Rising dark crash smoke puffs billowing from the damaged saucer hull
    for (let i = 0; i < 3; i++) {
      const sf = (elapsed * 1.2 + i * 0.33 + (e.spriteIdx || 0) * 0.2) % 1;
      const sx = -10 - sf * 18 + Math.sin(elapsed * 3 + i) * 5;
      const sy = -e.h * 0.78 - sf * 44;
      ctx.fillStyle = `rgba(30, 41, 59, ${(1 - sf) * 0.68})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 6 + sf * 13, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crackling orange-yellow electrical short-circuit spark on hull
    if (Math.floor(elapsed * 12 + (e.spriteIdx || 0) * 3) % 3 !== 0) {
      const spX = 12;
      const spY = -e.h * 0.66;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(spX - 8, spY);
      ctx.lineTo(spX - 1, spY - 8);
      ctx.lineTo(spX + 5, spY - 2);
      ctx.lineTo(spX + 11, spY - 11);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Blinking red distress beacon above dome
    if (Math.floor(elapsed * 6) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, -e.h * 1.02, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  } else {
    // Ground crash-injured alien: white comic bandage wrap + red cross on head/shoulder
    const headY = -e.h * 0.88;
    ctx.save();
    ctx.translate(2, headY);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-13, -5, 26, 9, 3);
    ctx.fill();
    ctx.stroke();
    // Little bandage patch red cross
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-1.5, -3.5, 3, 6);
    ctx.fillRect(-3, -2, 6, 3);
    ctx.restore();

    // Animated blue comic sweat drop flying off panicked alien
    const dropF = (elapsed * 2.1 + (e.spriteIdx || 0) * 0.4) % 1;
    const dx = -16 - dropF * 10;
    const dy = -e.h * 0.94 - Math.sin(dropF * Math.PI) * 10 + dropF * 8;
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(dx, dy, 3.2 * (1 - dropF * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle rising wisp of crash smoke from singed armor
    const smF = (elapsed * 1.05 + (e.spriteIdx || 0) * 0.3) % 1;
    ctx.fillStyle = `rgba(51, 65, 85, ${(1 - smF) * 0.45})`;
    ctx.beginPath();
    ctx.arc(-6 - smF * 10, -e.h * 0.55 - smF * 28, 4 + smF * 8, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing comic distress "!" alert badge above head
    const bob = Math.sin(elapsed * 8) * 3;
    const badgeY = -e.h * 1.22 + bob;
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, badgeY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, badgeY + 0.5);
  }
  ctx.restore();
}

/* =========================================================================
   ROAD-ALIGNED HAND-INKED CREVASSE / FISSURE (FLUSH WITH ROAD GEOMETRY)
   ========================================================================= */
function drawRoadFissure(ctx, hz, groundY, sagaId, elapsed, viewH) {
  // Align top lip flush with the raised 2.5D asphalt back edge (groundY - 20) and extend chasm to bottom of viewport
  const topY = groundY - 20;
  const botY = Math.max(groundY + 124, viewH + 8);
  const lx = hz.x - 10;
  const rx = hz.x + hz.w + 10;
  const cx = (lx + rx) * 0.5;
  const span = rx - lx;

  // Palette per Saga: 1=Toxic Slime, 2=Molten Magma, 3=Cyber Electric Trench, 4=Violet Void Rift
  const themes = {
    1: {
      deep: '#052e16',
      mid: '#15803d',
      glow: '#4ade80',
      hot: '#dcfce7',
      rock: '#334155',
      rockDark: '#1e293b',
      asphalt: '#475569'
    },
    2: {
      deep: '#1c0a00',
      mid: '#c2410c',
      glow: '#f97316',
      hot: '#fde047',
      rock: '#44403c',
      rockDark: '#292524',
      asphalt: '#57534e'
    },
    3: {
      deep: '#082f49',
      mid: '#0284c7',
      glow: '#22d3ee',
      hot: '#ecfeff',
      rock: '#334155',
      rockDark: '#0f172a',
      asphalt: '#475569'
    },
    4: {
      deep: '#1e0836',
      mid: '#7e22ce',
      glow: '#c084fc',
      hot: '#f5d0fe',
      rock: '#3b0764',
      rockDark: '#18181b',
      asphalt: '#3f3f46'
    }
  };
  const pal = themes[sagaId] || themes[2];
  const pulse = 0.78 + Math.sin(elapsed * 4.5 + hz.x * 0.02) * 0.22;

  ctx.save();

  // 1. Recessed chasm cavity extending cleanly from road surface to the bottom edge
  const cavGrad = ctx.createLinearGradient(0, topY, 0, botY);
  cavGrad.addColorStop(0, pal.deep);
  cavGrad.addColorStop(0.45, pal.mid);
  cavGrad.addColorStop(0.82, pal.glow);
  cavGrad.addColorStop(1, pal.hot);
  ctx.fillStyle = cavGrad;
  ctx.beginPath();
  ctx.moveTo(lx + 4, topY);
  ctx.lineTo(rx - 4, topY);
  ctx.lineTo(rx + 6, botY);
  ctx.lineTo(lx - 6, botY);
  ctx.closePath();
  ctx.fill();

  // 2. Pulsing upward glow from deep inside the crevasse
  const glowGrad = ctx.createRadialGradient(cx, topY + 62, 6, cx, topY + 52, span * 0.65);
  glowGrad.addColorStop(0, pal.hot);
  glowGrad.addColorStop(0.42, pal.glow);
  glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.55 * pulse;
  ctx.fillStyle = glowGrad;
  ctx.fillRect(lx, topY - 14, span, botY - topY + 14);
  ctx.globalAlpha = 1;

  // 3. Left & Right jagged fractured basalt/asphalt cliff walls matching the road's perspective slant
  const drawWall = side => {
    const isLeft = side < 0;
    const edgeX = isLeft ? lx : rx;
    const inDir = isLeft ? 1 : -1;

    // Dark fractured cliff wall face descending down the chasm
    ctx.fillStyle = pal.rockDark;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(edgeX - inDir * 14, topY);
    ctx.lineTo(edgeX + inDir * 16, topY + 2);
    ctx.lineTo(edgeX + inDir * 24, topY + 22);
    ctx.lineTo(edgeX + inDir * 15, topY + 46);
    ctx.lineTo(edgeX + inDir * 28, topY + 74);
    ctx.lineTo(edgeX + inDir * 20, botY);
    ctx.lineTo(edgeX - inDir * 14, botY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner rock facet highlight catching the magma/energy light
    ctx.fillStyle = pal.rock;
    ctx.beginPath();
    ctx.moveTo(edgeX + inDir * 8, topY + 6);
    ctx.lineTo(edgeX + inDir * 16, topY + 2);
    ctx.lineTo(edgeX + inDir * 24, topY + 22);
    ctx.lineTo(edgeX + inDir * 15, topY + 46);
    ctx.lineTo(edgeX + inDir * 22, topY + 72);
    ctx.lineTo(edgeX + inDir * 10, topY + 68);
    ctx.closePath();
    ctx.fill();

    // Broken asphalt overhang lip flush with the top road deck
    ctx.fillStyle = pal.asphalt;
    ctx.beginPath();
    ctx.moveTo(edgeX - inDir * 16, topY);
    ctx.lineTo(edgeX + inDir * 18, topY);
    ctx.lineTo(edgeX + inDir * 12, topY + 11);
    ctx.lineTo(edgeX - inDir * 12, topY + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  drawWall(-1);
  drawWall(1);

  // 4. Saga-specific animated hazard detail inside the crevasse
  if (sagaId === 3) {
    // Crackling horizontal cyan electric arcs jumping across the cyber trench
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 12;
    for (let row = 0; row < 2; row++) {
      const ay = topY + 24 + row * 28;
      ctx.beginPath();
      ctx.moveTo(lx + 16, ay);
      for (let s = 1; s < 6; s++) {
        const ax = lx + 16 + ((span - 32) * s) / 6;
        const j = Math.sin(elapsed * 32 + s * 2.1 + row * 4) * 7;
        ctx.lineTo(ax, ay + j);
      }
      ctx.lineTo(rx - 16, ay);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (sagaId === 1) {
    // Bubbling toxic green alien slime surface recessed cleanly inside the pit
    const slimeY = topY + 22;
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.ellipse(cx, slimeY + 8, span * 0.34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let b = 0; b < 4; b++) {
      const bf = (elapsed * 1.1 + b * 0.27) % 1;
      const bx = cx + (b - 1.5) * 16;
      const by = slimeY + 6 - bf * 14;
      ctx.fillStyle = pal.hot;
      ctx.globalAlpha = 1 - bf;
      ctx.beginPath();
      ctx.arc(bx, by, 2.5 + bf * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Rising molten magma embers (Saga 2) or violet void wisps (Saga 4)
    for (let i = 0; i < 6; i++) {
      const f = (elapsed * 0.85 + i * 0.19) % 1;
      const ex = cx + Math.sin(elapsed * 2.4 + i * 2.1) * (span * 0.22);
      const ey = topY + 68 - f * 78;
      ctx.globalAlpha = Math.sin(f * Math.PI) * 0.95;
      ctx.fillStyle = i % 2 === 0 ? pal.hot : pal.glow;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2 + (1 - f) * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/* =========================================================================
   ANIMATED BURSTING FIRE HYDRANT (PRESSURIZED JET, DROPLETS & POOLING PUDDLE)
   ========================================================================= */
function drawAnimatedHydrant(ctx, hz, sagaMap, elapsed) {
  const x = hz.x;
  const y = hz.y;
  const boost = hz.boostTimer > 0 ? hz.boostTimer / 0.55 : 0;
  const phase = elapsed * 10 + x * 0.03;

  ctx.save();

  // 1. Shimmering pooled water on the road stretching right from the hydrant
  const puddleCx = x + 46;
  const puddleRx = 46 + Math.sin(elapsed * 2.8 + x) * 3.5 + boost * 8;
  const puddleRy = 6.5 + Math.sin(elapsed * 3.4) * 0.9;
  const pGrad = ctx.createRadialGradient(puddleCx - 4, y + 1, 4, puddleCx, y + 2, puddleRx);
  pGrad.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
  pGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.84)');
  pGrad.addColorStop(1, 'rgba(2, 132, 199, 0.58)');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.ellipse(puddleCx, y + 2, puddleRx, puddleRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(12, 74, 110, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Subtle smaller secondary puddle lobe pooling near the hydrant base
  ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 3, 22, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Specular water shimmer highlights along the puddle surface
  ctx.fillStyle = 'rgba(240, 249, 255, 0.72)';
  const shimOff = Math.sin(elapsed * 4.5 + x) * 6;
  ctx.beginPath();
  ctx.ellipse(puddleCx + 14 + shimOff, y + 1.5, 11, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated concentric splash ripples expanding outward from the stream impact point
  const hitX = x + 50;
  for (let r = 0; r < 3; r++) {
    const rf = (elapsed * 1.45 + r / 3) % 1;
    const rx = 6 + rf * 34;
    const ry = 2 + rf * 5.2;
    ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rf) * 0.85})`;
    ctx.lineWidth = 1.8 * (1 - rf) + 0.6;
    ctx.beginPath();
    ctx.ellipse(hitX, y + 1.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Clean Red Fire Hydrant Body (subtle pressure rumble when spraying/boosting)
  const vibX = Math.sin(elapsed * 42) * (0.6 + boost * 1.6);
  const bodySprite = getMappedSprite(sagaMap.hydrantBody) || getMappedSprite(sagaMap.hydrant);
  if (bodySprite) {
    const bw = bodySprite.naturalWidth || bodySprite.width || 44;
    const bh = bodySprite.naturalHeight || bodySprite.height || 54;
    const targetH = 66;
    const targetW = targetH * (bw / Math.max(1, bh));
    ctx.drawImage(bodySprite, x - targetW * 0.5 + vibX, y - targetH + 3, targetW, targetH);
  } else {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.5;
    ctx.fillRect(x - 11 + vibX, y - 42, 22, 42);
    ctx.strokeRect(x - 11 + vibX, y - 42, 22, 42);
  }

  // 3. Animated Pressurized Water Jet arcing from the right nozzle into the puddle
  const nozX = x + 13 + vibX;
  const nozY = y - 35;
  const ctrlX = x + 44 + Math.sin(phase) * 2.8;
  const ctrlY = y - 50 + Math.cos(phase * 1.2) * 2.5;
  const endX = hitX + Math.sin(phase * 0.9) * 3;
  const endY = y + 1;

  ctx.lineCap = 'round';
  // Comic dark-ink outer edge of the stream
  ctx.strokeStyle = 'rgba(12, 74, 110, 0.82)';
  ctx.lineWidth = 11.5 + Math.sin(phase * 1.5) * 1.2;
  ctx.beginPath();
  ctx.moveTo(nozX, nozY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();

  // Bright cyan-blue water stream core
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8.2 + Math.sin(phase * 1.5) * 1.1;
  ctx.beginPath();
  ctx.moveTo(nozX, nozY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();

  // Fast-scrolling white foam pressure streaks along the jet
  ctx.strokeStyle = '#f0f9ff';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([9, 10]);
  ctx.lineDashOffset = -elapsed * 135;
  ctx.beginPath();
  ctx.moveTo(nozX, nozY - 1);
  ctx.quadraticCurveTo(ctrlX, ctrlY - 1.5, endX, endY - 1);
  ctx.stroke();
  ctx.setLineDash([]);

  // Pulsing foam splash crown where the jet impacts the puddle
  for (let s = 0; s < 5; s++) {
    const sf = (elapsed * 3.8 + s * 0.21) % 1;
    const ang = -Math.PI * 0.15 - (s / 4) * Math.PI * 0.7;
    const dist = 4 + sf * 16;
    const sx = endX + Math.cos(ang) * dist;
    const sy = endY + Math.sin(ang) * dist - (1 - sf) * 2;
    ctx.fillStyle = `rgba(224, 242, 254, ${(1 - sf) * 0.95})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2 + (1 - sf) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Looping flying water droplets arcing off the nozzle & stream
  for (let d = 0; d < 6; d++) {
    const df = (elapsed * 2.3 + d * 0.17) % 1;
    const inv = 1 - df;
    const dx = inv * inv * nozX + 2 * inv * df * (ctrlX + (d % 2 === 0 ? 7 : -4)) + df * df * (endX + (d - 2.5) * 8);
    const dy = inv * inv * nozY + 2 * inv * df * (ctrlY - 6 - (d % 3) * 4) + df * df * (endY - 2);
    ctx.fillStyle = d % 2 === 0 ? '#bae6fd' : '#38bdf8';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dx, dy, 2.1 + (1 - df) * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 5. Vertical Geyser Surge when the hero bounces off the hydrant!
  if (boost > 0) {
    const geyserH = 96 * Math.sin(boost * Math.PI);
    const gGrad = ctx.createLinearGradient(x, y - 44, x, y - 44 - geyserH);
    gGrad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
    gGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.8)');
    gGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 42);
    ctx.lineTo(x + 10, y - 42);
    ctx.lineTo(x + 22, y - 44 - geyserH);
    ctx.lineTo(x - 22, y - 44 - geyserH);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/* =========================================================================
   HAND-INKED ARCHITECTURAL HIGHWAY OVERPASS (CONCRETE DECK, STEEL I-BEAM & PIERS)
   ========================================================================= */
function drawOverpassPlatform(ctx, p, groundY, sagaId, elapsed) {
  const isCrumble = p.kind === 'crumble';
  const shaking = isCrumble && p.crumbleTimer > 0;
  const jx = shaking ? (Math.random() - 0.5) * 6 : 0;
  const jy = shaking ? (Math.random() - 0.5) * 3 : 0;
  const x = p.x + jx;
  const y = p.y + jy;
  const w = p.w;
  const deckH = 26;
  const girderH = 14;

  ctx.save();

  // 1. Concrete support piers extending cleanly down to the street (subtle depth so they anchor the overpass)
  const pierTop = y + deckH + girderH - 2;
  const pierH = Math.max(0, groundY - pierTop + 8);
  if (pierH > 6) {
    const pierW = 22;
    const pierXs = [x + 22, x + w - 22 - pierW];
    pierXs.forEach(px => {
      // Pier column body
      const pGrad = ctx.createLinearGradient(px, 0, px + pierW, 0);
      pGrad.addColorStop(0, sagaId === 2 ? '#57534e' : '#475569');
      pGrad.addColorStop(0.5, sagaId === 2 ? '#78716c' : '#64748b');
      pGrad.addColorStop(1, sagaId === 2 ? '#292524' : '#334155');
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = pGrad;
      ctx.fillRect(px, pierTop, pierW, pierH);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, pierTop, pierW, pierH);

      // Pier cap / corbel bracket under girder
      ctx.fillStyle = sagaId === 2 ? '#44403c' : '#334155';
      ctx.fillRect(px - 6, pierTop, pierW + 12, 10);
      ctx.strokeRect(px - 6, pierTop, pierW + 12, 10);
    });
    ctx.globalAlpha = 1;
  }

  // 2. Back steel highway guardrail (posts + galvanized horizontal rail)
  const railY = y - 13;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2;
  const postStep = Math.max(36, Math.floor((w - 20) / 4));
  for (let px = x + 12; px <= x + w - 12; px += postStep) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(px - 2.5, railY - 2, 5, 16);
    ctx.strokeRect(px - 2.5, railY - 2, 5, 16);
  }
  const railGrad = ctx.createLinearGradient(0, railY, 0, railY + 7);
  railGrad.addColorStop(0, '#cbd5e1');
  railGrad.addColorStop(0.5, '#94a3b8');
  railGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = railGrad;
  ctx.fillRect(x + 4, railY, w - 8, 7);
  ctx.strokeRect(x + 4, railY, w - 8, 7);

  // 3. Riveted steel I-beam girder underneath the concrete deck (no grass or dirt!)
  const gY = y + deckH - 2;
  ctx.fillStyle = sagaId === 2 ? '#451a03' : '#1e293b';
  ctx.fillRect(x + 6, gY, w - 12, girderH);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x + 6, gY, w - 12, girderH);

  // Steel I-beam bottom flange highlight + rivets
  ctx.fillStyle = sagaId === 2 ? '#78350f' : '#334155';
  ctx.fillRect(x + 6, gY + girderH - 4, w - 12, 4);
  ctx.fillStyle = '#94a3b8';
  for (let rx = x + 18; rx < x + w - 14; rx += 22) {
    ctx.beginPath();
    ctx.arc(rx, gY + 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Concrete & asphalt highway deck top slab
  const deckGrad = ctx.createLinearGradient(0, y, 0, y + deckH);
  deckGrad.addColorStop(0, '#475569');
  deckGrad.addColorStop(0.38, '#334155');
  deckGrad.addColorStop(0.4, '#94a3b8');
  deckGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, deckH, 4);
  ctx.fill();
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Yellow dashed road lane markings along the asphalt top strip
  ctx.fillStyle = isCrumble ? '#fb923c' : '#facc15';
  for (let dx = x + 14; dx < x + w - 22; dx += 32) {
    ctx.fillRect(dx, y + 3.5, 16, 3);
  }

  // Concrete expansion joints on the side fascia
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 1.6;
  for (let jxPos = x + 48; jxPos < x + w - 20; jxPos += 56) {
    ctx.beginPath();
    ctx.moveTo(jxPos, y + 9);
    ctx.lineTo(jxPos, y + deckH - 1);
    ctx.stroke();
  }

  // Shattered Overpass (Lv 8 crumble) fracture cracks + warning glow when stepped on
  if (isCrumble) {
    ctx.strokeStyle = shaking ? '#fde047' : '#090d16';
    ctx.lineWidth = 2.2;
    const mid = x + w * 0.5;
    ctx.beginPath();
    ctx.moveTo(mid - 14, y + 1);
    ctx.lineTo(mid - 4, y + 11);
    ctx.lineTo(mid + 6, y + 7);
    ctx.lineTo(mid + 12, y + deckH);
    ctx.stroke();
    if (shaking && Math.floor(elapsed * 20) % 2 === 0) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x - 1, y - 1, w + 2, deckH + 2);
    }
  }

  ctx.restore();
}

/* =========================================================================
   PROCEDURAL HAND-INKED SAGA HAZARDS & MULTI-LAYER PARALLAX ATMOSPHERE
   ========================================================================= */
function drawSagaHazard(ctx, hz, sagaMap, elapsed, viewH) {
  ctx.save();
  if (hz.kind === 'lift_beam') {
    // Saga 1 UFO tractor-beam lift zone with saucer emitter on top
    const topY = hz.y - hz.h;
    const pulse = 0.22 + Math.sin(elapsed * 4 + hz.x * 0.01) * 0.06 + (hz.playerInside ? 0.12 : 0);
    const g = ctx.createLinearGradient(0, topY, 0, hz.y);
    g.addColorStop(0, `rgba(134, 239, 172, ${pulse + 0.25})`);
    g.addColorStop(1, `rgba(34, 197, 94, ${pulse * 0.5})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(hz.x - hz.w * 0.22, topY);
    ctx.lineTo(hz.x + hz.w * 0.22, topY);
    ctx.lineTo(hz.x + hz.w * 0.5, hz.y);
    ctx.lineTo(hz.x - hz.w * 0.5, hz.y);
    ctx.closePath();
    ctx.fill();
    // Rising sparkle rings
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const f = ((elapsed * 0.6 + i / 4) % 1);
      const yy = hz.y - f * hz.h;
      const ww = hz.w * (0.5 - f * 0.28);
      ctx.globalAlpha = 1 - f;
      ctx.beginPath();
      ctx.ellipse(hz.x, yy, ww, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Hovering saucer emitter (mapped Saga 1 UFO sprite or inked fallback)
    const pool = sagaMap.flyingEnemies || [];
    const ufo = pool.length ? getMappedSprite(pool[0]) : null;
    const bob = Math.sin(elapsed * 3 + hz.x) * 4;
    if (ufo) {
      ctx.drawImage(ufo, hz.x - 46, topY - 52 + bob, 92, 58);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(hz.x, topY - 12 + bob, 44, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.ellipse(hz.x, topY - 22 + bob, 18, 12, 0, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#dcfce7';
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲ LIFT', hz.x, hz.y - 10);
  } else if (hz.kind === 'lightning') {
    // Saga 2 superstorm strike: flashing ground telegraph, then jagged bolt from the sky
    if (hz.warning) {
      const blink = Math.floor(elapsed * 14) % 2 === 0;
      ctx.strokeStyle = blink ? '#fde047' : '#f97316';
      ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y - 3, hz.w * 0.6, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = blink ? '#fde047' : '#fb923c';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠', hz.x, hz.y - 18);
    }
    if (hz.active) {
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 24;
      ctx.lineJoin = 'round';
      const segs = 9;
      const drawBolt = (width, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(hz.x + Math.sin(elapsed * 90) * 10, 0);
        for (let i = 1; i <= segs; i++) {
          const yy = (hz.y / segs) * i;
          const jitter = i === segs ? 0 : Math.sin(elapsed * 70 + i * 2.3) * 22;
          ctx.lineTo(hz.x + jitter, yy);
        }
        ctx.stroke();
      };
      drawBolt(10, 'rgba(250, 204, 21, 0.7)');
      drawBolt(3.5, '#ffffff');
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(254, 249, 195, 0.75)';
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y - 4, hz.w * 0.75, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (hz.kind === 'tesla') {
    // AA Saga 3 Tesla Coil Turret: painterly sprite (saga3_enemies:4) + additive floor light & live plasma arcs
    const baseY = hz.y;
    const charge = hz.charging ? 0.65 + 0.35 * Math.abs(Math.sin(elapsed * 38)) : 0.28 + 0.12 * Math.sin(elapsed * 6);
    const teslaSprite = getMappedSprite(sagaMap?.tesla);
    const targetH = 138;
    const sphereY = baseY - targetH * 0.72;

    // 1. Additive cyan plasma reflection lighting up the cyber floor & surrounding air
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const floorR = 76 + charge * 42;
    const fGrad = ctx.createRadialGradient(hz.x, baseY + 2, 4, hz.x, baseY + 2, floorR);
    fGrad.addColorStop(0, `rgba(165, 243, 252, ${0.46 * charge})`);
    fGrad.addColorStop(0.5, `rgba(34, 211, 238, ${0.26 * charge})`);
    fGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(hz.x, baseY + 3, floorR, 20 + charge * 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const orbR = 44 + charge * 36;
    const oGrad = ctx.createRadialGradient(hz.x, sphereY, 4, hz.x, sphereY, orbR);
    oGrad.addColorStop(0, `rgba(236, 254, 255, ${0.72 * charge})`);
    oGrad.addColorStop(0.45, `rgba(34, 211, 238, ${0.38 * charge})`);
    oGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = oGrad;
    ctx.beginPath();
    ctx.arc(hz.x, sphereY, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Painterly AA Tesla Coil sprite (or fallback inked tower)
    const hitJx = hz.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0;
    if (teslaSprite) {
      const tw = teslaSprite.naturalWidth || teslaSprite.width || 110;
      const th = teslaSprite.naturalHeight || teslaSprite.height || 120;
      const drawW = targetH * (tw / Math.max(1, th));
      ctx.drawImage(teslaSprite, hz.x - drawW * 0.5 + hitJx, baseY - targetH + 8, drawW, targetH);
    } else {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#334155';
      ctx.fillRect(hz.x - 16 + hitJx, baseY - 90, 32, 90);
      ctx.strokeRect(hz.x - 16 + hitJx, baseY - 90, 32, 90);
    }

    // Brief white damage flash when shot
    if (hz.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.ellipse(hz.x, baseY - targetH * 0.45, 26, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Live crackling cyan-white plasma tendrils leaping off the top sphere
    const arcCount = hz.charging ? 4 : 2;
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = hz.charging ? 18 : 10;
    for (let a = 0; a < arcCount; a++) {
      const ang = elapsed * (hz.charging ? 11 : 5) + (a * Math.PI * 2) / arcCount;
      const reach = hz.charging ? 36 : 22;
      const midX = hz.x + Math.cos(ang + 0.25) * (reach * 0.55) + (Math.random() - 0.5) * 6;
      const midY = sphereY + Math.sin(ang + 0.25) * (reach * 0.45) + (Math.random() - 0.5) * 6;
      const endX = hz.x + Math.cos(ang) * reach;
      const endY = sphereY + Math.sin(ang) * (reach * 0.8);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = hz.charging ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.moveTo(hz.x, sphereY);
      ctx.lineTo(midX, midY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  } else if (hz.kind === 'portal') {
    // AA Saga 4 dimensional portal: additive violet halo + painterly rift vortex + orbiting energy motes
    const vortex = getMappedSprite(sagaMap.riftVortex);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pHalo = ctx.createRadialGradient(hz.x, hz.y, 6, hz.x, hz.y, hz.r * 2.2);
    pHalo.addColorStop(0, 'rgba(245, 208, 254, 0.55)');
    pHalo.addColorStop(0.5, 'rgba(168, 85, 247, 0.34)');
    pHalo.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = pHalo;
    ctx.beginPath();
    ctx.arc(hz.x, hz.y, hz.r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.translate(hz.x, hz.y);
    ctx.rotate(hz.spin || elapsed * 3);
    if (vortex) {
      ctx.globalAlpha = 0.96;
      ctx.drawImage(vortex, -hz.r * 1.65, -hz.r * 1.65, hz.r * 3.3, hz.r * 3.3);
      ctx.globalAlpha = 1;
    } else {
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#c084fc' : '#7c3aed';
        ctx.lineWidth = 5 - i;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r - i * 7, i * 0.8, i * 0.8 + Math.PI * 1.5);
        ctx.stroke();
      }
    }
    // Orbiting crackling violet sparks around the event horizon
    for (let k = 0; k < 4; k++) {
      const ka = elapsed * 4.5 + (k * Math.PI) / 2;
      ctx.fillStyle = k % 2 === 0 ? '#f5d0fe' : '#c084fc';
      ctx.beginPath();
      ctx.arc(Math.cos(ka) * (hz.r * 1.1), Math.sin(ka) * (hz.r * 1.1), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, hz.r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function pseudoRand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawParallaxAtmosphere(ctx, cfg, w, h, cameraX, elapsed, layer) {
  const saga = cfg.saga;
  const near = layer === 'near';
  const factor = near ? 1.25 : 0.55;
  const span = w + 240;
  const offset = (cameraX * factor) % span;
  const count = near ? 8 : 26;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const r1 = pseudoRand(i + (near ? 500 : 0) + saga * 37);
    const r2 = pseudoRand(i * 3.7 + saga * 11 + (near ? 91 : 0));
    let x = ((r1 * span - offset) % span + span) % span - 120;
    let y;
    if (near) {
      // Large soft foreground motes hugging top/bottom edges
      y = r2 < 0.5 ? h * (0.04 + r2 * 0.22) : h * (0.82 + (r2 - 0.5) * 0.3);
      const rad = 10 + r1 * 16;
      const col = saga === 1 ? '134, 239, 172' : saga === 2 ? '251, 146, 60' : saga === 3 ? '34, 211, 238' : '192, 132, 252';
      ctx.fillStyle = `rgba(${col}, ${0.07 + r2 * 0.07})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(elapsed * 0.6 + i) * 14, y + Math.cos(elapsed * 0.5 + i) * 8, rad, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (saga === 1) {
      // Twinkling stars in the upper sky
      y = h * r2 * 0.42;
      const tw = 0.35 + Math.sin(elapsed * 3 + i * 1.7) * 0.3;
      ctx.fillStyle = `rgba(248, 250, 252, ${Math.max(0.05, tw)})`;
      ctx.fillRect(x, y, 2, 2);
    } else if (saga === 2) {
      // Falling ash flakes & glowing embers drifting diagonally (rain streaks during the superstorm)
      const fall = (elapsed * (40 + r2 * 60) + r1 * h) % h;
      x += Math.sin(elapsed + i) * 12 - fall * 0.25;
      y = fall;
      if (cfg.lv === 5) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 18);
        ctx.stroke();
      } else {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(251, 146, 60, 0.7)' : 'rgba(203, 213, 225, 0.45)';
        ctx.fillRect(x, y, i % 3 === 0 ? 3 : 2.5, i % 3 === 0 ? 3 : 2.5);
      }
    } else if (saga === 3) {
      // Rising cyan data motes
      const rise = (elapsed * (18 + r2 * 26) + r1 * h) % (h * 0.8);
      y = h * 0.85 - rise;
      ctx.fillStyle = `rgba(34, 211, 238, ${0.25 + r2 * 0.35})`;
      ctx.fillRect(x, y, 2, 6);
    } else {
      // Violet void motes spiraling upward
      const rise = (elapsed * (22 + r2 * 30) + r1 * h) % h;
      y = h - rise;
      x += Math.sin(elapsed * 1.4 + i) * 16;
      ctx.fillStyle = `rgba(192, 132, 252, ${0.25 + r2 * 0.4})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + r2 * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Saga 3 sweeping red searchlight cones & Saga 4 distant violet lightning flicker
  if (!near && saga === 3) {
    for (let s = 0; s < 2; s++) {
      const baseX = ((s * 0.55 + 0.2) * w - (cameraX * 0.4) % w + w) % w;
      const ang = -Math.PI / 2 + Math.sin(elapsed * 0.7 + s * 2) * 0.55;
      const len = h * 0.9;
      ctx.fillStyle = 'rgba(248, 113, 113, 0.07)';
      ctx.beginPath();
      ctx.moveTo(baseX, h * 0.78);
      ctx.lineTo(baseX + Math.cos(ang - 0.09) * len, h * 0.78 + Math.sin(ang - 0.09) * len);
      ctx.lineTo(baseX + Math.cos(ang + 0.09) * len, h * 0.78 + Math.sin(ang + 0.09) * len);
      ctx.closePath();
      ctx.fill();
    }
  } else if (!near && saga === 4 && Math.sin(elapsed * 1.3) > 0.985) {
    ctx.fillStyle = 'rgba(192, 132, 252, 0.12)';
    ctx.fillRect(0, 0, w, h * 0.6);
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

let physicsAccumulator = 0;

function loop(ts) {
  // Fixed-timestep 60 FPS physics with render interpolation-free catch-up (max 5 steps/frame)
  const frameDt = Math.min(0.25, (ts - engineState.lastTime) / 1000 || FIXED_DT);
  engineState.lastTime = ts;
  if (engineState.gameState === 'playing') {
    physicsAccumulator += frameDt;
    let steps = 0;
    while (physicsAccumulator >= FIXED_DT && steps < 5) {
      update(FIXED_DT);
      physicsAccumulator -= FIXED_DT;
      steps++;
    }
    if (steps >= 5) physicsAccumulator = 0;
    renderGame();
  } else {
    physicsAccumulator = 0;
    if (engineState.gameState === 'comic') renderComicFrame();
  }
  requestAnimationFrame(loop);
}

export function initEngine(callbacks = {}) {
  uiCallbacks = { ...uiCallbacks, ...callbacks };
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', resizeCanvas);
  window.visualViewport?.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(loop);
}
