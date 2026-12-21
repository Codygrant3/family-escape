import {
  HEROES,
  LEVEL_CONFIGS,
  getHeroById,
  getSagaById,
  getLevelConfig,
  generateLevelEntities,
  loadProgress,
  saveProgress,
  getTotalStars,
  getUpgradeBonus,
  getDifficultyConfig,
  getHeroSkin,
  getBossRushLevelConfig,
  getEndlessWaveConfig,
  getActiveProfileId,
  getProfileMeta,
  recordLeaderboardEntry,
  unlockAchievement,
  recordBestiaryEncounter,
  getBestiaryIdForEnemy,
  getBestiaryIdForBoss,
  saveSpeedrunGhost,
  getSpeedrunGhost,
  buildCustomLevelConfig,
  MINI_BOSS_DEFS,
  RESCUE_NPCS,
  getExBossClearCount,
  HERO_MASTERY_XP,
  HERO_PASSIVES,
  HERO_ROLE_PERKS,
  MASTERY_MILESTONES,
  MUTATORS,
  BONE_CHARMS,
  COMIC_BADGES,
  CAMP_RESCUE_TIERS,
  BESTIARY_QUESTS,
  ENDLESS_PERKS,
  BOSS_RUSH_MEDALS,
  DAILY_DISPATCH_TEMPLATES,
  getHeroMastery,
  addHeroXp,
  getActiveCharmEffects,
  getActiveBadgeBonuses,
  getCampRescueBonuses,
  getActiveMutators,
  getMutatorScoreMult,
  computeStageMasteryXp,
  recordDifficultyBossClear,
  getDailyDispatchChallenge,
  completeDailyDispatch,
  recordProfileRivalry,
  recordBossRushMedal,
  recordEndlessWaveMilestone,
  recordBestiaryQuestProgress,
  syncBadgeUnlocks,
  unlockSkinFeat,
  STYLE_RANKS
} from './levels.js';
import { audio } from './audio.js';
import { gamepadState, rumbleGamepad } from './gamepad.js';
import { assets, SPRITE_MAP, getMappedSprite, getHeroAnimFrame, hasHighResHeroAnim, getGroundEnemyAnimFrame, getFlyingEnemyAnimFrame, getBossAnimFrame, getHeroPortrait, preloadSagaAssets } from './assets.js';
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
  onGameComplete: null,
  onLevelComplete: null,
  onGameOver: null,
  onAchievementUnlocked: null,
  onHeroLevelUp: null,
  onEndlessPerkDraft: null
};

function awardAchievement(id) {
  try {
    const ach = unlockAchievement(id);
    if (ach) {
      audio.sfx('trophy');
      if (typeof uiCallbacks.onAchievementUnlocked === 'function') {
        uiCallbacks.onAchievementUnlocked(ach);
      }
    }
    return ach;
  } catch (_) {
    return null;
  }
}

/* =========================================================================
   WAVE 5 (#1, #9): INDIVIDUAL HERO MASTERY XP & DYNAMIC MANGA CUT-INS
   ========================================================================= */
const heroPortraitImgCache = new Map();

function getCachedHeroPortraitImg(heroId) {
  try {
    const src = getHeroPortrait(heroId);
    if (!src || typeof Image === 'undefined') return null;
    const cached = heroPortraitImgCache.get(heroId);
    if (cached && cached.src === src) return cached.img;
    const img = new Image();
    img.src = src;
    heroPortraitImgCache.set(heroId, { src, img });
    return img;
  } catch (_) {
    return null;
  }
}

function getSafeHeroMastery(heroId) {
  const id = heroId || engineState.selectedHeroId || 'cody';
  try {
    return getHeroMastery(id, engineState.saveCache || loadProgress());
  } catch (_) {
    const passive = HERO_PASSIVES?.[id] || null;
    return {
      heroId: id,
      xp: 0,
      level: 1,
      isMax: false,
      curLvXp: HERO_MASTERY_XP?.[0] ?? 0,
      nextLvXp: HERO_MASTERY_XP?.[1] ?? 120,
      pct: 0,
      passive,
      passiveUnlocked: false,
      isLv5: false
    };
  }
}

export function triggerComicCutIn({
  speakerId,
  title = 'ACTION!!',
  subtitle = '',
  color = '#38bdf8',
  accent = '#facc15',
  isBoss = false,
  duration = 0.68,
  priority = 'normal'
} = {}) {
  if (
    priority !== 'finisher' &&
    engineState.cutIn &&
    engineState.cutIn.priority === 'finisher' &&
    engineState.cutIn.timer > 0
  ) {
    return engineState.cutIn;
  }
  const sid = speakerId || engineState.selectedHeroId || 'cody';
  if (!isBoss) getCachedHeroPortraitImg(sid);
  const dur = Math.max(0.35, Number(duration) || 0.68);
  engineState.cutIn = {
    speakerId: sid,
    title: String(title || 'ACTION!!'),
    subtitle: String(subtitle || ''),
    color: color || '#38bdf8',
    accent: accent || '#facc15',
    isBoss: Boolean(isBoss),
    priority,
    duration: dur,
    timer: dur,
    elapsed: 0
  };
  return engineState.cutIn;
}

export function awardHeroXp(heroId, xpAmt) {
  const id = heroId || engineState.selectedHeroId || 'cody';
  const amt = Math.round(Number(xpAmt) || 0);
  if (amt <= 0) return null;
  try {
    const res = addHeroXp(id, amt);
    engineState.saveCache = loadProgress();
    if (res?.leveledUp) {
      const hero = getHeroById(id);
      const targetP = player2.active && player2.heroId === id ? player2 : player;
      audio.sfx('victory_fanfare');
      spawnRing(targetP.x, targetP.y - 44, 132, '#facc15', 0.56);
      spawnParticles(targetP.x, targetP.y - 44, '#fde047', 22);
      spawnParticles(targetP.x, targetP.y - 44, hero.color || '#facc15', 14);
      spawnPopup(targetP.x, targetP.y - 108, '⬆️ LV ' + res.newLevel + '!', '#fde047', 1.32);
      triggerComicCutIn({
        speakerId: id,
        title: `${hero.name.toUpperCase()} LV ${res.newLevel}!`,
        subtitle:
          res.newLevel === 3
            ? 'MILESTONE: -15% SPECIAL & SWAP COOLDOWN!'
            : res.newLevel === 5
            ? `PASSIVE UNLOCKED: ${(res.mastery?.passive?.name || 'SIGNATURE PASSIVE').toUpperCase()}`
            : res.newLevel === 7
            ? 'MILESTONE: +25% CHARGED SHOT POWER!'
            : res.newLevel === 10
            ? 'LEGEND AURA: +20% FINISHER & ULTIMATE!'
            : 'HERO MASTERY UP!',
        color: hero.color || '#facc15',
        accent: '#facc15',
        duration: 0.78
      });
      uiCallbacks.onHeroLevelUp?.(res);
    }
    uiCallbacks.onHudUpdate();
    return res;
  } catch (_) {
    return null;
  }
}

/* =========================================================================
   WAVE 6 (#5): COMBO STYLE RANK METER (D → C → B → A → S → SS → SSS!)
   ========================================================================= */
const FALLBACK_STYLE_RANKS = [
  { id: 'D', minPts: 10, label: 'DOING GREAT', mult: 1.0, color: '#94a3b8' },
  { id: 'C', minPts: 24, label: 'COMIC CLASH', mult: 1.1, color: '#38bdf8' },
  { id: 'B', minPts: 42, label: 'BOLD RESCUE', mult: 1.25, color: '#22c55e' },
  { id: 'A', minPts: 62, label: 'AWESOME!', mult: 1.45, color: '#facc15' },
  { id: 'S', minPts: 82, label: 'SUPER SQUAD!', mult: 1.65, color: '#f97316' },
  { id: 'SS', minPts: 104, label: 'SENSATIONAL!!', mult: 1.85, color: '#ec4899' },
  { id: 'SSS', minPts: 128, label: 'FAMILY LEGEND!!', mult: 2.0, color: '#fde047' }
];
const STYLE_MAX_PTS = 160;
const STYLE_HIGH_RANKS = new Set(['A', 'S', 'SS', 'SSS']);

function getStyleRanksList() {
  return Array.isArray(STYLE_RANKS) && STYLE_RANKS.length > 0 ? STYLE_RANKS : FALLBACK_STYLE_RANKS;
}

function getStyleTierForPoints(pts) {
  const val = Math.max(0, Number(pts) || 0);
  const ranks = getStyleRanksList();
  for (let i = ranks.length - 1; i >= 0; i--) {
    if (val >= ranks[i].minPts) return ranks[i];
  }
  return null;
}

function getStyleRankIndex(rankId) {
  if (!rankId) return -1;
  return getStyleRanksList().findIndex(r => r.id === rankId);
}

export function getStyleSnapshot() {
  const ranks = getStyleRanksList();
  const pts = Math.max(0, Number(engineState.stylePoints) || 0);
  const tier = getStyleTierForPoints(pts);
  const idx = tier ? getStyleRankIndex(tier.id) : -1;
  let pct = 0;
  if (!tier) {
    pct = Math.max(0, Math.min(100, Math.round((pts / Math.max(1, ranks[0].minPts)) * 100)));
  } else if (idx < ranks.length - 1) {
    const nextMin = ranks[idx + 1].minPts;
    pct = Math.max(0, Math.min(100, Math.round(((pts - tier.minPts) / Math.max(1, nextMin - tier.minPts)) * 100)));
  } else {
    pct = Math.max(20, Math.min(100, Math.round(20 + 80 * ((pts - tier.minPts) / Math.max(1, STYLE_MAX_PTS - tier.minPts)))));
  }
  return {
    rank: tier ? tier.id : null,
    label: tier ? tier.label : '',
    mult: tier ? tier.mult : 1.0,
    color: tier ? tier.color : '#94a3b8',
    pts: Math.round(pts),
    pct,
    flash: (engineState.styleFlashTimer || 0) > 0,
    maxRank: engineState.maxStyleRank || null
  };
}

function resetStyleMeter() {
  engineState.stylePoints = 0;
  engineState.styleRank = null;
  engineState.maxStyleRank = null;
  engineState.styleDecayTimer = 0;
  engineState.lastStyleTag = null;
  engineState.styleFlashTimer = 0;
}

function applyStyleDamagePenalty() {
  engineState.stylePoints = Math.max(0, (engineState.stylePoints || 0) - 32);
  const tier = getStyleTierForPoints(engineState.stylePoints);
  engineState.styleRank = tier ? tier.id : null;
  if (engineState.stylePoints <= 0) {
    engineState.lastStyleTag = null;
  }
}

export function addStylePoints(pts, actionTag = 'shot') {
  const base = Number(pts) || 0;
  if (base <= 0) return getStyleSnapshot();
  const tag = String(actionTag || 'shot');
  const hasVariety = Boolean(engineState.lastStyleTag && engineState.lastStyleTag !== tag);
  const gained = hasVariety ? Math.round(base * 1.35 * 10) / 10 : base;
  const styleMultBadge = engineState.badgeBonuses?.styleGainMult || 1.0;
  const totalGain = gained * styleMultBadge;
  const prevIdx = getStyleRankIndex(engineState.styleRank);

  engineState.stylePoints = Math.min(STYLE_MAX_PTS, Math.max(0, (engineState.stylePoints || 0) + totalGain));
  engineState.styleDecayTimer = 3.5; // Wave 7 Balance #9: widened from 2.8s to 3.5s
  engineState.lastStyleTag = tag;

  const tier = getStyleTierForPoints(engineState.stylePoints);
  const nextRank = tier ? tier.id : null;
  const nextIdx = getStyleRankIndex(nextRank);
  engineState.styleRank = nextRank;

  if (nextIdx > getStyleRankIndex(engineState.maxStyleRank)) {
    engineState.maxStyleRank = nextRank;
  }

  if (nextIdx > prevIdx && nextRank) {
    engineState.styleFlashTimer = 0.65;
    if (STYLE_HIGH_RANKS.has(nextRank)) {
      audio.sfx('rank_up');
    }
  }
  return getStyleSnapshot();
}

function recordProfileLeaderboard(key, data = {}) {
  try {
    const profileId = getActiveProfileId();
    const meta = getProfileMeta(profileId);
    recordLeaderboardEntry({
      key,
      profileId,
      profileName: meta?.name || profileId,
      heroId: engineState.selectedHeroId,
      score: Math.round(data.score ?? engineState.score),
      timeSec: data.timeSec != null ? Number(Number(data.timeSec).toFixed(2)) : Number(engineState.levelElapsed.toFixed(2)),
      wave: data.wave ?? 0
    });
  } catch (_) {}
}

export const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  atk: false,
  p2Left: false,
  p2Right: false,
  p2Up: false,
  p2Atk: false
};
export const input = keys;
export const keys2 = { left: false, right: false, up: false, atk: false };

const HERO_ELEMENTS = {
  shep: { type: 'SHOCKED', color: '#FACC15', icon: '⚡' },
  scooby: { type: 'MAGMA', color: '#F97316', icon: '🔥' },
  megan: { type: 'STARLIT', color: '#F472B6', icon: '✨' },
  charlie: { type: 'PLASMA', color: '#10B981', icon: '🟢' },
  cody: { type: 'AEGIS', color: '#3B82F6', icon: '🛡️' },
  brigitte: { type: 'SONIC', color: '#FB923C', icon: '🔊' }
};

let blackoutCanvas = null;
let blackoutCtx = null;

function createPlayerState(overrides = {}) {
  return {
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
    jumpStretch: 0,
    skidTimer: 0,
    animTilt: 0,
    lastStrideFrame: -1,
    runStreakCd: 0,
    gliding: false,
    atkTimer: 0,
    specTimer: 0,
    invuln: 0,
    swapCooldown: 0,
    swapFlashTimer: 0,
    swapAirJumpUsed: false,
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
    hurtTimer: 0,
    downed: false,
    checkpointX: 140,
    checkpointY: 300,
    lastCombatHitTime: -999,
    assistCooldown: 0,
    vehicle: null,
    chargeTime: 0,
    charging: false,
    chargeReadyPlayed: false,
    splashCd: 0,
    skidCd: 0,
    autoReflectCd: 0,
    autoReflectFlash: 0,
    jumpsLeft: 1,
    dashCharges: 2,
    dashRechargeTimer: 0,
    dashSparkCd: 0,
    bounceCd: 0,
    tossTimer: 0,
    tossHitSet: null,
    tossTrail: [],
    bonusAirJumps: 0,
    barrierHits: 0,
    parryWindow: 0,
    speedBoostTimer: 0,
    speedBoostMult: 1.0,
    turboRamTimer: 0,
    // Wave 8 player movement/combat fields
    dodgeTimer: 0,
    dodgeCd: 0,
    dodgeDir: 1,
    dodgeAfterimageTimer: 0,
    closeCallCharged: false,
    closeCallTriggeredThisRoll: false,
    wallSlideDir: 0,
    wallJumpCd: 0,
    mantleTimer: 0,
    ziplineRef: null,
    ziplineT: 0,
    ziplineCd: 0,
    downSlamActive: false,
    downSlamHero: null,
    riftWarpCd: 0,
    afterimages: [],
    ...overrides
  };
}

export const player = createPlayerState();
export const player2 = createPlayerState({
  active: false,
  heroId: 'shep',
  x: 90,
  y: 300
});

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
const DEFAULT_UPGRADES = {
  odGainMult: 1,
  specialMult: 1,
  fireRateMult: 1,
  dmgMult: 1,
  bonusHp: 0,
  bonusHeal: 0,
  magnetPx: 0,
  comboBonusSec: 0
};
const DEFAULT_DIFFICULTY = {
  id: 'family',
  name: 'Family',
  enemyDmgMult: 1.0,
  enemyFireMult: 1.0,
  bossHpMult: 1.0,
  scoreMult: 1.0
};

function safeGetUpgrades(save) {
  try {
    return { ...DEFAULT_UPGRADES, ...(getUpgradeBonus(save) || {}) };
  } catch (_) {
    return { ...DEFAULT_UPGRADES };
  }
}

function safeGetDifficulty(save) {
  try {
    return { ...DEFAULT_DIFFICULTY, ...(getDifficultyConfig(save) || {}) };
  } catch (_) {
    return { ...DEFAULT_DIFFICULTY };
  }
}

function safeGetHeroSkin(heroId) {
  try {
    return getHeroSkin(heroId, engineState.saveCache || loadProgress()) || null;
  } catch (_) {
    return null;
  }
}

export const engineState = {
  selectedHeroId: initialSave.selectedHeroId || 'cody',
  selectedSagaId: getLevelConfig(initialSave.lastLevel).saga,
  gameState: 'menu', // 'menu' | 'comic' | 'playing' | 'paused'
  currentLevelIdx: Math.max(0, initialSave.lastLevel - 1),
  mode: 'campaign', // 'campaign' | 'boss_rush' | 'endless' | 'custom'
  activeCfg: null,
  customDef: null,
  bossRushIndex: 0,
  bossRushTimer: 0,
  bossRushAdvanceTimer: 0,
  endlessWave: 1,
  endlessBreatherTimer: 0,
  endlessWaveBannerTimer: 0,
  awaitingEndlessPerk: false,
  endlessPerks: {
    dmgMult: 1,
    fireRateMult: 1,
    odGainMult: 1,
    critBonus: 0,
    speedMult: 1,
    magnetBonus: 0,
    scoreMult: 1,
    chainLightning: false
  },
  streakCount: Math.max(0, Math.min(5, Number(initialSave.winStreak) || 0)),
  activeMutators: [],
  charmEffects: {},
  badgeBonuses: {},
  campBonuses: {},
  miniObjective: null,
  rouletteTimer: 15,
  coopZoom: 1.0,
  parryCount: 0,
  reviveCollarUsed: false,
  kidAutoReviveUsed: false,
  bossIntroShieldGranted: false,
  vampiricLastStep: 0,
  dailyChallenge: null,
  noMedkits: false,
  score: 0,
  cameraX: 0,
  camLeadX: 0,
  shakeTimer: 0,
  lastTime: 0,
  levelElapsed: 0,
  meteorTimer: 2.2,
  chaserX: -600,
  combo: 0,
  maxCombo: 0,
  comboTimer: 0,
  stylePoints: 0,
  styleRank: null,
  maxStyleRank: null,
  styleDecayTimer: 0,
  lastStyleTag: null,
  styleFlashTimer: 0,
  finisherSlowMo: 0,
  finisherShatter: null,
  hitStop: 0,
  levelDeaths: 0,
  damageTaken: 0,
  levelStartScore: 0,
  collectiblesFound: 0,
  rescuesFound: 0,
  rescuesTotal: 0,
  miniBossesDefeated: 0,
  lastCheckpoint: null,
  bossIntro: null,
  bossBarrierShattered: false,
  barrierFlashTimer: 0,
  barrierWarnCd: 0,
  ultimate: null,
  lightningFlash: 0,
  heroesUsedThisLevel: new Set([initialSave.selectedHeroId || 'cody']),
  assistStrike: null,
  bonusRoom: null,
  ghostData: null,
  ghostSamples: [],
  ghostSampleTimer: 0,
  ghostSplits: [],
  splitToast: null,
  victorySeq: null,
  cutIn: null,
  aftershocks: [],
  surfaceFx: [],
  chainArcs: [],
  // Wave 8 state
  mouseAim: { x: 0, y: 0, active: false },
  setPieces: [],
  kickProps: [],
  activeSetPieceBanner: null,
  closeCallTimer: 0,
  bossDebris: [],
  elementalBursts: [],
  ufoReinforceDrops: 0,
  saveCache: initialSave,
  upgrades: safeGetUpgrades(initialSave),
  difficulty: safeGetDifficulty(initialSave),
  platforms: [],
  hazards: [],
  enemies: [],
  pickups: [],
  projectiles: [],
  particles: [],
  explosions: [],
  popups: [],
  comicBursts: [],
  rings: [],
  meteors: [],
  boss: null,
  groundY: 540,
  settings: {
    screenShake: initialSave.settings?.screenShake ?? true,
    haptics: initialSave.settings?.haptics ?? true,
    difficulty: initialSave.settings?.difficulty || 'family',
    coopEnabled: Boolean(initialSave.settings?.coopEnabled),
    p2HeroId: initialSave.settings?.p2HeroId || 'shep',
    checkpointRespawn: initialSave.settings?.checkpointRespawn !== false,
    showGhost: initialSave.settings?.showGhost !== false,
    exBossMode: Boolean(initialSave.settings?.exBossMode),
    musicMode: initialSave.settings?.musicMode === 'chiptune' ? 'chiptune' : 'ost',
    voiceMode: initialSave.settings?.voiceMode === 'blips' ? 'blips' : 'studio',
    precisionAim: initialSave.settings?.precisionAim !== false,
    keybinds: {
      jump: 'Space',
      attack: 'KeyJ',
      special: 'KeyE',
      swap: 'KeyQ',
      ultimate: 'KeyF',
      ...(initialSave.settings?.keybinds || {})
    }
  }
};

const SAGA_MUSIC_KEYS = {
  1: 'saga1_suburbs',
  2: 'saga2_disaster',
  3: 'saga3_cyber',
  4: 'saga4_rift'
};

export function getStageMusicKey(cfg) {
  if (!cfg) return 'saga1_suburbs';
  if (cfg.isBossRush) {
    return engineState.settings.exBossMode ? 'boss_phase2' : 'boss_phase1';
  }
  if (cfg.musicKey) {
    return cfg.musicKey;
  }
  if (cfg.chaser) {
    return 'saga2_chase';
  }
  return SAGA_MUSIC_KEYS[cfg.saga] || 'saga1_suburbs';
}

function playStageTrack(trackKey, opts = {}, fallbackSaga = 1) {
  if (typeof audio.playTrackKey === 'function') {
    audio.playTrackKey(trackKey, opts);
  } else {
    audio.setBossMusicMode?.(
      trackKey === 'boss_phase1' || trackKey === 'boss_phase2',
      trackKey === 'boss_phase2' ? 2 : 1
    );
    audio.startMusic(fallbackSaga);
  }
}

function syncAudioDynamicState(opts = {}) {
  if (typeof audio.setDynamicState === 'function') {
    audio.setDynamicState(opts);
  } else {
    if (opts.overdrive !== undefined) audio.overdrive = Boolean(opts.overdrive);
    if (opts.tension !== undefined) audio.tension = Boolean(opts.tension);
    if (opts.danger !== undefined) audio.danger = Boolean(opts.danger);
  }
}

function getActiveCfg() {
  return engineState.activeCfg || LEVEL_CONFIGS[engineState.currentLevelIdx] || LEVEL_CONFIGS[0];
}

function resolveP2HeroId(preferred, p1Id) {
  const pref = HEROES.some(h => h.id === preferred) ? preferred : 'shep';
  if (pref !== p1Id) return pref;
  const idx = HEROES.findIndex(h => h.id === p1Id);
  return HEROES[(Math.max(0, idx) + 1) % HEROES.length].id;
}

function syncCoopPlayer2(resetPos = false) {
  const enabled = Boolean(engineState.settings.coopEnabled);
  if (!enabled) {
    player2.active = false;
    player2.downed = false;
    keys2.left = keys2.right = keys2.up = keys2.atk = false;
    return;
  }
  const wasActive = player2.active;
  const nextHeroId = resolveP2HeroId(engineState.settings.p2HeroId, engineState.selectedHeroId);
  const h2 = getHeroById(nextHeroId);
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const newMaxHp = h2.hp + upg.bonusHp;
  const prevRatio = wasActive && player2.maxHp > 0 ? Math.max(0.05, Math.min(1, player2.hp / player2.maxHp)) : 1;

  player2.active = true;
  player2.heroId = nextHeroId;
  player2.maxHp = newMaxHp;
  if (!wasActive || resetPos) {
    player2.hp = newMaxHp;
    player2.x = Math.max(40, player.x - 54);
    player2.y = player.y;
    player2.vx = 0;
    player2.vy = 0;
    player2.facing = player.facing || 1;
    player2.grounded = player.grounded;
    player2.jumps = 0;
    player2.invuln = 0.8;
    player2.atkTimer = 0;
    player2.specTimer = 0;
    player2.coyoteTimer = 0;
    player2.jumpBuffer = 0;
    player2.jumpCutReady = false;
    player2.dashTimer = 0;
    player2.dashVx = 0;
    player2.dashKind = null;
    player2.knockTimer = 0;
    player2.poundPending = false;
    player2.aeroTimer = 0;
    player2.surgeDashes = 0;
    player2.magnetTimer = 0;
    player2.hurtTimer = 0;
    player2.downed = false;
    player2.checkpointX = player.checkpointX;
    player2.checkpointY = player.checkpointY;
    player2.autoReflectCd = 0;
    player2.autoReflectFlash = 0;
    player2.jumpsLeft = nextHeroId === 'megan' && getSafeHeroMastery('megan').passiveUnlocked ? 3 : nextHeroId === 'megan' ? 2 : 1;
    player2.dashCharges = 2;
    player2.dashRechargeTimer = 0;
    player2.dashSparkCd = 0;
    player2.bounceCd = 0;
    player2.tossTimer = 0;
    player2.tossHitSet = null;
    player2.tossTrail = [];
    player2.bonusAirJumps = 0;
  } else {
    player2.hp = player2.downed ? 0 : Math.max(1, Math.min(newMaxHp, Math.round(prevRatio * newMaxHp)));
  }
}

export function setEngineSettings(s = {}) {
  const prevCoop = engineState.settings.coopEnabled;
  const prevP2 = engineState.settings.p2HeroId;
  engineState.settings = {
    ...engineState.settings,
    screenShake: s.screenShake !== undefined ? Boolean(s.screenShake) : engineState.settings.screenShake,
    haptics: s.haptics !== undefined ? Boolean(s.haptics) : engineState.settings.haptics,
    difficulty: s.difficulty !== undefined ? s.difficulty : engineState.settings.difficulty,
    coopEnabled: s.coopEnabled !== undefined ? Boolean(s.coopEnabled) : engineState.settings.coopEnabled,
    p2HeroId: s.p2HeroId !== undefined ? s.p2HeroId : engineState.settings.p2HeroId,
    checkpointRespawn: s.checkpointRespawn !== undefined ? Boolean(s.checkpointRespawn) : engineState.settings.checkpointRespawn,
    showGhost: s.showGhost !== undefined ? Boolean(s.showGhost) : engineState.settings.showGhost,
    exBossMode: s.exBossMode !== undefined ? Boolean(s.exBossMode) : engineState.settings.exBossMode,
    musicMode:
      s.musicMode !== undefined
        ? (s.musicMode === 'chiptune' ? 'chiptune' : 'ost')
        : engineState.settings.musicMode,
    voiceMode:
      s.voiceMode !== undefined
        ? (s.voiceMode === 'blips' ? 'blips' : 'studio')
        : engineState.settings.voiceMode,
    precisionAim: s.precisionAim !== undefined ? Boolean(s.precisionAim) : engineState.settings.precisionAim,
    keybinds: s.keybinds ? { ...engineState.settings.keybinds, ...s.keybinds } : engineState.settings.keybinds
  };
  if (s.musicMode !== undefined || audio.musicMode !== engineState.settings.musicMode) {
    audio.setMusicMode?.(engineState.settings.musicMode);
  }
  if (s.voiceMode !== undefined || audio.voiceMode !== engineState.settings.voiceMode) {
    audio.setVoiceMode?.(engineState.settings.voiceMode);
  }
  if (prevCoop !== engineState.settings.coopEnabled || prevP2 !== engineState.settings.p2HeroId) {
    syncCoopPlayer2(!prevCoop && engineState.settings.coopEnabled);
  }
  uiCallbacks.onHudUpdate();
}

export function applySavedUpgradesAndSettings(save = null) {
  const s = save || loadProgress();
  engineState.saveCache = s;
  const prevBonusHp = engineState.upgrades?.bonusHp || 0;
  engineState.upgrades = safeGetUpgrades(s);
  engineState.difficulty = safeGetDifficulty(s);
  if (s.settings) {
    setEngineSettings(s.settings);
  } else {
    audio.setMusicMode?.(engineState.settings.musicMode);
    audio.setVoiceMode?.(engineState.settings.voiceMode);
  }
  const hero = getHeroById(engineState.selectedHeroId);
  const newMaxHp = hero.hp + engineState.upgrades.bonusHp;
  const hpDelta = engineState.upgrades.bonusHp - prevBonusHp;
  player.maxHp = newMaxHp;
  if (hpDelta > 0 && !player.downed) {
    player.hp = Math.min(newMaxHp, player.hp + hpDelta);
  } else {
    player.hp = Math.min(newMaxHp, player.hp);
  }
  if (player2.active) {
    const h2 = getHeroById(player2.heroId);
    const newMaxHp2 = h2.hp + engineState.upgrades.bonusHp;
    player2.maxHp = newMaxHp2;
    if (hpDelta > 0 && !player2.downed) {
      player2.hp = Math.min(newMaxHp2, player2.hp + hpDelta);
    } else {
      player2.hp = Math.min(newMaxHp2, player2.hp);
    }
  }
  uiCallbacks.onHudUpdate();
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
export function getPlayerRect(p = player) {
  return {
    x: p.x - p.w * 0.42,
    y: p.y - p.h,
    w: p.w * 0.84,
    h: p.h
  };
}

export function getPickupRect(p) {
  const isCollectible = p.type === 'collectible' || p.kind === 'collectible';
  const pad = p.kind === 'medkit' ? 24 : isCollectible ? 18 : 12;
  const w = p.w || 40;
  const h = p.h || 40;
  return {
    x: p.x - w * 0.5 - pad,
    y: p.y - h - pad,
    w: w + pad * 2,
    h: h + pad * 2
  };
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const MIN_VIEW_HEIGHT = 580;
let _lastCanvasCssW = 0;
let _lastCanvasCssH = 0;

function getViewSize() {
  const rect = canvas && canvas.clientWidth > 0 && canvas.clientHeight > 0
    ? { width: canvas.clientWidth, height: canvas.clientHeight }
    : null;
  const cssW = Math.round(rect?.width || window.visualViewport?.width || window.innerWidth || 1280);
  const cssH = Math.round(rect?.height || window.visualViewport?.height || window.innerHeight || 720);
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
  _lastCanvasCssW = cssW;
  _lastCanvasCssH = cssH;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const nextW = Math.max(1, Math.floor(cssW * dpr));
  const nextH = Math.max(1, Math.floor(cssH * dpr));
  const dimsChanged = canvas.width !== nextW || canvas.height !== nextH;
  if (dimsChanged) {
    canvas.width = nextW;
    canvas.height = nextH;
  }
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);

  // Re-anchor groundY and all active level entities smoothly when the viewport height changes
  const newGroundY = Math.max(420, Math.round(h - 96));
  if (engineState.platforms.length > 0 && engineState.groundY && Math.abs(newGroundY - engineState.groundY) > 1) {
    const dy = newGroundY - engineState.groundY;
    engineState.groundY = newGroundY;
    player.y += dy;
    player.checkpointY += dy;
    if (player2.active) {
      player2.y += dy;
      player2.checkpointY += dy;
    }
    if (engineState.lastCheckpoint) {
      engineState.lastCheckpoint.y += dy;
    }
    for (const p of engineState.platforms) {
      p.y += dy;
      if (p.baseY !== undefined) p.baseY += dy;
      if (p.prevY !== undefined) p.prevY += dy;
    }
    for (const h of engineState.hazards) {
      h.y += dy;
      if (h.baseY !== undefined) h.baseY += dy;
      if (h.slamY !== undefined) h.slamY += dy;
      if (h.y1 !== undefined) h.y1 += dy;
      if (h.y2 !== undefined) h.y2 += dy;
      if (h.pairY !== undefined) h.pairY += dy;
    }
    for (const kp of engineState.kickProps) {
      kp.y += dy;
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
    for (const fx of engineState.surfaceFx) {
      fx.y += dy;
    }
  } else {
    engineState.groundY = newGroundY;
  }
  if (dimsChanged && engineState.gameState === 'paused') {
    renderGame();
  }
}

export function setSelectedHero(id) {
  engineState.selectedHeroId = id;
  saveProgress({ selectedHeroId: id });
  if (player2.active && player2.heroId === id) {
    syncCoopPlayer2(false);
  }
}

export function setSelectedSaga(id) {
  engineState.selectedSagaId = id;
}

export function setGameState(state) {
  engineState.gameState = state;
  audio.setPaused(state === 'paused');
}

export function selectLevel(lvNum) {
  const cfg = getLevelConfig(lvNum);
  engineState.selectedSagaId = cfg.saga;
  engineState.currentLevelIdx = cfg.lv - 1;
}

export function setTouchMove(dir) {
  keys.left = dir < 0;
  keys.right = dir > 0;
}

export function openComicTransition(sagaId, targetLevel, galleryMode = false) {
  clearRadioBanter();
  if (audio.bossMode) audio.setBossMusicMode?.(false);
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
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
  if (audio.bossMode) audio.setBossMusicMode?.(false);
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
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
  const step = comicAdvancePanel();
  if (step === 'launch') {
    launchFromComic();
  }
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
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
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
  const targetCfg = getLevelConfig(target);
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
  engineState.currentLevelIdx = target - 1;
  engineState.score = 0;
  saveProgress({ lastLevel: target, selectedHeroId: engineState.selectedHeroId });
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(targetCfg), { crossfadeSec: 0.9 }, targetCfg.saga);
  openComicTransition(saga.id, target, false);
}

export function continueMission() {
  const save = loadProgress();
  const targetLv = Math.max(1, Math.min(LEVEL_CONFIGS.length, save.lastLevel || save.highestLevel || 1));
  const cfg = getLevelConfig(targetLv);
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
  engineState.selectedSagaId = cfg.saga;
  engineState.currentLevelIdx = targetLv - 1;
  engineState.score = 0;
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(cfg), { crossfadeSec: 0.9 }, cfg.saga);
  openComicTransition(cfg.saga, targetLv, false);
}

function hideAllMenuOverlays() {
  [
    'menu-overlay',
    'pause-overlay',
    'missions-overlay',
    'scorecard-overlay',
    'upgrades-overlay',
    'settings-overlay',
    'profiles-overlay',
    'trophies-overlay',
    'journal-overlay',
    'sandbox-overlay'
  ].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });
}

export async function launchSpecificLevel(lvNum) {
  const cfg = getLevelConfig(lvNum);
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
  engineState.selectedSagaId = cfg.saga;
  engineState.currentLevelIdx = cfg.lv - 1;
  engineState.score = 0;
  closeComicReader();
  hideAllMenuOverlays();
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(cfg), { crossfadeSec: 0.9 }, cfg.saga);

  await preloadSagaAssets(cfg.saga);

  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevel(cfg.lv);
}

export const startLevel = launchSpecificLevel;

export async function startBossRush() {
  closeComicReader();
  hideAllMenuOverlays();
  engineState.mode = 'boss_rush';
  engineState.bossRushIndex = 0;
  engineState.bossRushTimer = 0;
  engineState.bossRushAdvanceTimer = 0;
  engineState.score = 0;
  const cfg = getBossRushLevelConfig(0);
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(cfg), { crossfadeSec: 0.9 }, cfg.saga);
  await preloadSagaAssets(cfg.saga);
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevelFromConfig(cfg, { preserveHp: false, saveCampaign: false });
}

function getHeroRolePerk(heroId) {
  return HERO_ROLE_PERKS?.[heroId] || {
    frontDmgMult: 1.0,
    shieldBashReachMult: 1.0,
    knockResist: 0,
    poundRadiusMult: 1.0
  };
}

function hasMutator(id) {
  return Array.isArray(engineState.activeMutators) && engineState.activeMutators.includes(id);
}

function resetEndlessPerks() {
  engineState.awaitingEndlessPerk = false;
  engineState.endlessPerks = {
    dmgMult: 1,
    fireRateMult: 1,
    odGainMult: 1,
    critBonus: 0,
    speedMult: 1,
    magnetBonus: 0,
    scoreMult: 1,
    chainLightning: false
  };
}

function awardSkinFeatSafe(featId) {
  try {
    return unlockSkinFeat?.(featId);
  } catch (_) {
    return null;
  }
}

export function getStageStreak() {
  return engineState.streakCount || 0;
}

export function triggerP2BubbleRescue() {
  if (!player2.active || engineState.gameState !== 'playing') return false;
  const rx = Math.max(48, player.x - (player.facing || 1) * 54);
  const ry = Math.max(80, player.y - 24);
  player2.x = rx;
  player2.y = ry;
  player2.vx = 0;
  player2.vy = -120;
  player2.invuln = Math.max(player2.invuln || 0, 1.4);
  player2.knockTimer = 0;
  player2.dashTimer = 0;
  player2.poundPending = false;
  player2.downed = false;
  if (player2.hp <= 0) {
    player2.hp = Math.max(1, Math.round(player2.maxHp * 0.5));
  }
  audio.sfx('bubble_warp');
  spawnRing(rx, ry - 32, 82, '#38bdf8', 0.45);
  spawnParticles(rx, ry - 32, '#bae6fd', 16);
  spawnPopup(rx, ry - 92, '🫧 BUBBLE RESCUE!', '#7dd3fc', 1.2);
  uiCallbacks.onHudUpdate();
  return true;
}

export async function startDailyDispatch() {
  const challenge = getDailyDispatchChallenge();
  if (!challenge) return launchSpecificLevel(1);
  const baseCfg = getLevelConfig(challenge.lv || 1);
  const cfg = {
    ...baseCfg,
    isDailyDispatch: true,
    dailyTitle: challenge.title || 'DAILY DISPATCH',
    dailyChallenge: challenge,
    mutators: Array.isArray(challenge.mutators) ? [...challenge.mutators] : [],
    noMedkits: Boolean(challenge.noMedkits)
  };
  // Enforce heroFilter (supports array of hero IDs or 'dogs')
  const filter = challenge.heroFilter;
  const dogSet = new Set(['scooby', 'brigitte', 'charlie']);
  if (filter === 'dogs' && !dogSet.has(engineState.selectedHeroId)) {
    engineState.selectedHeroId = 'scooby';
  } else if (Array.isArray(filter) && filter.length > 0 && !filter.includes(engineState.selectedHeroId)) {
    engineState.selectedHeroId = filter[0];
  }
  closeComicReader();
  hideAllMenuOverlays();
  engineState.mode = 'campaign';
  engineState.dailyChallenge = challenge;
  engineState.activeCfg = cfg;
  engineState.selectedSagaId = cfg.saga;
  engineState.currentLevelIdx = Math.max(0, (cfg.lv || 1) - 1);
  engineState.score = 0;
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(cfg), { crossfadeSec: 0.9 }, cfg.saga);
  await preloadSagaAssets(cfg.saga);
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevelFromConfig(cfg, { preserveHp: false, saveCampaign: false });
  audio.sfx('daily_fanfare');
  spawnPopup(player.x, player.y - 108, `📅 ${cfg.dailyTitle.toUpperCase()}!`, '#facc15', 1.28);
  return challenge;
}

export function applyEndlessPerk(perkId) {
  const perk = (Array.isArray(ENDLESS_PERKS) ? ENDLESS_PERKS : []).find(p => p.id === perkId) || null;
  if (!engineState.endlessPerks) resetEndlessPerks();
  const ep = engineState.endlessPerks;
  if (perk?.effect) {
    const ef = perk.effect;
    if (ef.heal) {
      if (ef.maxHp) player.maxHp += ef.maxHp;
      player.hp = Math.min(player.maxHp, player.hp + ef.heal);
      if (player2.active && !player2.downed) {
        if (ef.maxHp) player2.maxHp += ef.maxHp;
        player2.hp = Math.min(player2.maxHp, player2.hp + ef.heal);
      }
    }
    if (ef.fullHeal) {
      player.hp = player.maxHp;
      if (player2.active) {
        player2.downed = false;
        player2.hp = player2.maxHp;
      }
    }
    if (ef.dmgMult) ep.dmgMult = Number(((ep.dmgMult || 1) * ef.dmgMult).toFixed(3));
    if (ef.fireRateMult) ep.fireRateMult = Number(((ep.fireRateMult || 1) * ef.fireRateMult).toFixed(3));
    if (ef.odGainMult) ep.odGainMult = Number(((ep.odGainMult || 1) * ef.odGainMult).toFixed(3));
    if (ef.instantOd) player.od = Math.min(100, player.od + ef.instantOd);
    if (ef.barrier) {
      player.barrierHits = (player.barrierHits || 0) + ef.barrier;
      if (player2.active) player2.barrierHits = (player2.barrierHits || 0) + ef.barrier;
    }
    if (ef.critChance) ep.critBonus = (ep.critBonus || 0) + ef.critChance;
    if (ef.speedMult) ep.speedMult = Number(((ep.speedMult || 1) * ef.speedMult).toFixed(3));
    if (ef.magnetBonus) ep.magnetBonus = (ep.magnetBonus || 0) + ef.magnetBonus;
    if (ef.scoreMult) ep.scoreMult = Number(((ep.scoreMult || 1) * ef.scoreMult).toFixed(3));
    if (ef.chainLightning) ep.chainLightning = true;
  }
  engineState.awaitingEndlessPerk = false;
  engineState.endlessBreatherTimer = 0;
  engineState.gameState = 'playing';
  audio.setPaused(false);
  audio.sfx('perk_pick');
  spawnRing(player.x, player.y - 42, 118, '#facc15', 0.45);
  spawnParticles(player.x, player.y - 42, '#fde047', 20);
  if (perk) {
    spawnPopup(player.x, player.y - 108, `${perk.icon || '⚡'} ${perk.name.toUpperCase()}!`, '#fde047', 1.25);
  }
  // Immediately launch the next Endless wave
  engineState.endlessWave++;
  const nextWaveCfg = getEndlessWaveConfig(engineState.endlessWave);
  engineState.activeCfg = nextWaveCfg;
  preloadSagaAssets(nextWaveCfg.saga);
  playStageTrack(getStageMusicKey(nextWaveCfg), { crossfadeSec: 0.9 }, nextWaveCfg.saga);
  engineState.endlessWaveBannerTimer = 2.0;
  spawnEndlessWaveEnemies(engineState.endlessWave, engineState.groundY, nextWaveCfg);
  spawnPopup(player.x, player.y - 134, `⚔️ WAVE ${engineState.endlessWave}!`, '#facc15', 1.3);
  uiCallbacks.onHudUpdate();
  return perk;
}

export async function startEndlessSurvival() {
  closeComicReader();
  hideAllMenuOverlays();
  engineState.mode = 'endless';
  engineState.endlessWave = 1;
  engineState.endlessBreatherTimer = 0;
  engineState.endlessWaveBannerTimer = 2.0;
  resetEndlessPerks();
  engineState.score = 0;
  const cfg = getEndlessWaveConfig(1);
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(cfg), { crossfadeSec: 0.9 }, cfg.saga);
  await preloadSagaAssets(cfg.saga);
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevelFromConfig(cfg, { preserveHp: false, saveCampaign: false });
  spawnEndlessWaveEnemies(1, engineState.groundY, cfg);
}

export async function startCustomLevel(customDef) {
  const cfg = buildCustomLevelConfig(customDef);
  closeComicReader();
  hideAllMenuOverlays();
  engineState.mode = 'custom';
  engineState.customDef = customDef;
  engineState.selectedSagaId = cfg.saga || 1;
  engineState.score = 0;
  audio.setPaused(false);
  playStageTrack(getStageMusicKey(cfg), { crossfadeSec: 0.9 }, cfg.saga || 1);
  await preloadSagaAssets(cfg.saga || 1);
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (hudEl) hudEl.style.display = 'flex';
  if (touchEl) touchEl.style.display = 'flex';
  engineState.gameState = 'playing';
  audio.setPaused(false);
  buildLevelFromConfig(cfg, { preserveHp: false, saveCampaign: false });
  awardAchievement('sandbox_maker');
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

export function togglePause() {
  if (engineState.gameState === 'playing') pauseGame();
  else if (engineState.gameState === 'paused') resumeGame();
}

export function restartCurrentLevel() {
  const pauseEl = document.getElementById('pause-overlay');
  if (pauseEl) pauseEl.classList.add('hidden');
  document.getElementById('scorecard-overlay')?.classList.add('hidden');
  engineState.gameState = 'playing';
  audio.setPaused(false);
  if (engineState.mode === 'boss_rush') {
    startBossRush();
    return;
  }
  if (engineState.mode === 'endless') {
    startEndlessSurvival();
    return;
  }
  if (engineState.mode === 'custom' && engineState.customDef) {
    startCustomLevel(engineState.customDef);
    return;
  }
  buildLevel(LEVEL_CONFIGS[engineState.currentLevelIdx].lv);
}

export function returnToMenu() {
  engineState.gameState = 'menu';
  engineState.mode = 'campaign';
  engineState.activeCfg = null;
  engineState.customDef = null;
  engineState.bossIntro = null;
  engineState.ultimate = null;
  engineState.assistStrike = null;
  engineState.bonusRoom = null;
  engineState.ghostData = null;
  engineState.splitToast = null;
  engineState.victorySeq = null;
  engineState.cutIn = null;
  engineState.finisherSlowMo = 0;
  engineState.finisherShatter = null;
  engineState.awaitingEndlessPerk = false;
  engineState.miniObjective = null;
  engineState.dailyChallenge = null;
  engineState.noMedkits = false;
  engineState.coopZoom = 1.0;
  resetStyleMeter();
  engineState.aftershocks = [];
  engineState.surfaceFx = [];
  engineState.chainArcs = [];
  engineState.setPieces = [];
  engineState.kickProps = [];
  engineState.activeSetPieceBanner = null;
  engineState.closeCallTimer = 0;
  engineState.bossDebris = [];
  engineState.elementalBursts = [];
  engineState.ufoReinforceDrops = 0;
  player.vehicle = null;
  player.charging = false;
  player.chargeTime = 0;
  player.chargeReadyPlayed = false;
  player.bounceCd = 0;
  player.tossTimer = 0;
  player.tossHitSet = null;
  player.tossTrail = [];
  player.bonusAirJumps = 0;
  player.dodgeTimer = 0;
  player.dodgeCd = 0;
  player.closeCallCharged = false;
  player.closeCallTriggeredThisRoll = false;
  player.wallSlideDir = 0;
  player.wallJumpCd = 0;
  player.mantleTimer = 0;
  player.ziplineRef = null;
  player.ziplineT = 0;
  player.ziplineCd = 0;
  player.downSlamActive = false;
  player.downSlamHero = null;
  player.riftWarpCd = 0;
  player.afterimages = [];
  player2.vehicle = null;
  player2.bounceCd = 0;
  player2.tossTimer = 0;
  player2.tossHitSet = null;
  player2.tossTrail = [];
  player2.bonusAirJumps = 0;
  player2.dodgeTimer = 0;
  player2.dodgeCd = 0;
  player2.closeCallCharged = false;
  player2.closeCallTriggeredThisRoll = false;
  player2.wallSlideDir = 0;
  player2.wallJumpCd = 0;
  player2.mantleTimer = 0;
  player2.ziplineRef = null;
  player2.ziplineT = 0;
  player2.ziplineCd = 0;
  player2.downSlamActive = false;
  player2.downSlamHero = null;
  player2.riftWarpCd = 0;
  player2.afterimages = [];
  closeComicReader();
  clearRadioBanter();
  syncAudioDynamicState({ overdrive: false, tension: false, danger: false });
  audio.setPaused(false);
  if (audio.ctx && !audio.muted) {
    if (typeof audio.playTrackKey === 'function') {
      audio.playTrackKey('menu_theme', { crossfadeSec: 0.8 });
    } else if (audio.bossMode) {
      audio.setBossMusicMode?.(false);
    }
  } else if (audio.bossMode) {
    audio.setBossMusicMode?.(false);
  }
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  const pauseEl = document.getElementById('pause-overlay');
  const scoreEl = document.getElementById('scorecard-overlay');
  const menuEl = document.getElementById('menu-overlay');
  if (hudEl) hudEl.style.display = 'none';
  if (touchEl) touchEl.style.display = 'none';
  if (pauseEl) pauseEl.classList.add('hidden');
  if (scoreEl) scoreEl.classList.add('hidden');
  if (menuEl) menuEl.classList.remove('hidden');
  uiCallbacks.onReturnToMenu();
}

function spawnEndlessWaveEnemies(wave, groundY, cfg) {
  engineState.enemies = [];
  const count = Math.min(36, 10 + wave * 4);
  const sagaId = cfg.saga || (((wave - 1) % 4) + 1);
  const arenaSpan = Math.max(900, (cfg.length || 1700) - 220);
  for (let i = 0; i < count; i++) {
    const isFlyer = i % 3 === 1;
    const isBoulder = sagaId === 2 && !isFlyer && i % 4 === 2;
    const isCrashAlien = sagaId === 2 && !isBoulder;
    const eSize = sagaId === 1 || isCrashAlien ? 92 : isBoulder ? 72 : 86;
    const fromRight = i % 2 === 0;
    const ex = fromRight
      ? Math.min(cfg.length - 80, player.x + 420 + (i * 95) % Math.max(300, arenaSpan * 0.55))
      : Math.max(80, Math.min(cfg.length - 120, 240 + (i * 130) % arenaSpan));
    const flyBaseY = groundY - 175 - (i % 3) * 26;
    const baseHp = Math.round((34 + sagaId * 12 + wave * 9));
    engineState.enemies.push({
      x: ex,
      y: isFlyer ? flyBaseY : groundY,
      w: eSize,
      h: eSize,
      vx: (fromRight ? -1 : 1) * (95 + wave * 7 + sagaId * 10),
      flying: isFlyer,
      isBoulder,
      isCrashAlien,
      baseY: flyBaseY,
      hp: baseHp,
      maxHp: baseHp,
      spriteIdx: isBoulder ? 2 : i % 6,
      shootCd: 1.2 + (i % 4) * 0.45
    });
  }
  // Drop a fresh supply pickup in the arena on every wave
  engineState.pickups.push({
    x: Math.max(220, Math.min((cfg.length || 1700) - 220, player.x + (Math.random() > 0.5 ? 240 : -240))),
    y: groundY,
    baseY: groundY,
    bobAmp: 0,
    bobSpeed: 0,
    bobPhase: 0,
    w: 44,
    h: 38,
    kind: wave % 2 === 0 ? 'medkit' : 'cell',
    collected: false
  });
}

function buildLevelFromConfig(cfg, opts = {}) {
  const { preserveHp = false, saveCampaign = true } = opts;
  const save = loadProgress();
  engineState.saveCache = save;
  engineState.upgrades = safeGetUpgrades(save);
  engineState.difficulty = safeGetDifficulty(save);
  if (save.settings) {
    engineState.settings = {
      ...engineState.settings,
      ...save.settings,
      exBossMode: save.settings.exBossMode !== undefined ? Boolean(save.settings.exBossMode) : engineState.settings.exBossMode,
      musicMode:
        save.settings.musicMode !== undefined
          ? (save.settings.musicMode === 'chiptune' ? 'chiptune' : 'ost')
          : engineState.settings.musicMode,
      voiceMode:
        save.settings.voiceMode !== undefined
          ? (save.settings.voiceMode === 'blips' ? 'blips' : 'studio')
          : engineState.settings.voiceMode,
      keybinds: { ...engineState.settings.keybinds, ...(save.settings.keybinds || {}) }
    };
    if (audio.musicMode !== engineState.settings.musicMode) {
      audio.setMusicMode?.(engineState.settings.musicMode);
    }
    if (audio.voiceMode !== engineState.settings.voiceMode) {
      audio.setVoiceMode?.(engineState.settings.voiceMode);
    }
  }
  const upg = engineState.upgrades;
  const diff = engineState.difficulty;
  // Wave 7: Cache Bone Charms, Comic Badges, Camp Rescue Bonuses, and Active Mutators
  try {
    engineState.charmEffects = getActiveCharmEffects(save) || {};
  } catch (_) {
    engineState.charmEffects = {};
  }
  try {
    engineState.badgeBonuses = getActiveBadgeBonuses(save) || {};
  } catch (_) {
    engineState.badgeBonuses = {};
  }
  try {
    engineState.campBonuses = getCampRescueBonuses(save) || {};
  } catch (_) {
    engineState.campBonuses = {};
  }
  if (cfg.isDailyDispatch && Array.isArray(cfg.mutators)) {
    engineState.activeMutators = [...cfg.mutators];
  } else {
    try {
      engineState.activeMutators = getActiveMutators(save) || [];
    } catch (_) {
      engineState.activeMutators = [];
    }
  }
  engineState.noMedkits = Boolean(cfg.noMedkits);
  engineState.dailyChallenge = cfg.isDailyDispatch ? (cfg.dailyChallenge || null) : null;
  engineState.streakCount = Math.max(0, Math.min(5, Number(save.winStreak) || 0));
  engineState.rouletteTimer = 15;
  engineState.reviveCollarUsed = false;
  engineState.kidAutoReviveUsed = false;
  engineState.bossIntroShieldGranted = false;
  engineState.vampiricLastStep = 0;
  engineState.coopZoom = 1.0;
  if (!cfg.isEndless) {
    resetEndlessPerks();
  }
  const hero = getHeroById(engineState.selectedHeroId);
  resizeCanvas();
  const { h: viewH } = getViewSize();
  const groundY = Math.max(420, Math.round(viewH - 96));
  engineState.groundY = groundY;
  engineState.activeCfg = cfg;
  if (!cfg.isBossRush && !cfg.isEndless && cfg.lv >= 1 && cfg.lv <= LEVEL_CONFIGS.length) {
    engineState.currentLevelIdx = cfg.lv - 1;
  }

  const targetMaxHp = hero.hp + upg.bonusHp;
  const keptHp = preserveHp ? Math.max(1, Math.min(targetMaxHp, player.hp)) : targetMaxHp;
  const keptP2Hp = preserveHp && player2.active ? Math.max(1, Math.min(player2.maxHp, player2.hp)) : null;

  player.x = 140;
  player.y = groundY;
  player.vx = 0;
  player.vy = 0;
  player.maxHp = targetMaxHp;
  player.hp = keptHp;
  if (!preserveHp) {
    player.od = 0;
    player.odActive = false;
    player.odTimer = 0;
    syncAudioDynamicState({ overdrive: false });
  }
  player.grounded = true;
  player.jumps = 0;
  player.invuln = 0;
  player.atkTimer = 0;
  player.specTimer = 0;
  player.swapCooldown = 0;
  player.swapFlashTimer = 0;
  player.swapAirJumpUsed = false;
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
  player.hurtTimer = 0;
  player.downed = false;
  player.checkpointX = 140;
  player.checkpointY = groundY;
  player.lastCombatHitTime = -999;
  player.assistCooldown = 0;
  player.vehicle = null;
  player.chargeTime = 0;
  player.charging = false;
  player.chargeReadyPlayed = false;
  player.splashCd = 0;
  player.skidCd = 0;
  player.autoReflectCd = 0;
  player.autoReflectFlash = 0;
  player.jumpsLeft = hero.id === 'megan' && getSafeHeroMastery('megan').passiveUnlocked ? 3 : hero.id === 'megan' ? 1 : 0;
  player.dashCharges = 2;
  player.dashRechargeTimer = 0;
  player.dashSparkCd = 0;
  player.bounceCd = 0;
  player.tossTimer = 0;
  player.tossHitSet = null;
  player.tossTrail = [];
  player.bonusAirJumps = 0;
  player.barrierHits = (engineState.charmEffects?.startBarrier || 0) + (engineState.charmEffects?.startShield ? 1 : 0);
  player.parryWindow = 0;
  player.speedBoostTimer = 0;
  player.speedBoostMult = 1.0;
  player.turboRamTimer = 0;
  player.dodgeTimer = 0;
  player.dodgeCd = 0;
  player.dodgeDir = 1;
  player.dodgeAfterimageTimer = 0;
  player.closeCallCharged = false;
  player.closeCallTriggeredThisRoll = false;
  player.wallSlideDir = 0;
  player.wallJumpCd = 0;
  player.mantleTimer = 0;
  player.ziplineRef = null;
  player.ziplineT = 0;
  player.ziplineCd = 0;
  player.downSlamActive = false;
  player.downSlamHero = null;
  player.riftWarpCd = 0;
  player.afterimages = [];
  if (!preserveHp && engineState.campBonuses?.startOd) {
    player.od = Math.max(player.od, engineState.campBonuses.startOd);
  }

  syncCoopPlayer2(true);
  player2.lastCombatHitTime = -999;
  player2.assistCooldown = 0;
  player2.vehicle = null;
  player2.chargeTime = 0;
  player2.charging = false;
  player2.chargeReadyPlayed = false;
  player2.splashCd = 0;
  player2.skidCd = 0;
  player2.autoReflectCd = 0;
  player2.autoReflectFlash = 0;
  player2.dashCharges = 2;
  player2.dashRechargeTimer = 0;
  player2.dashSparkCd = 0;
  player2.bounceCd = 0;
  player2.tossTimer = 0;
  player2.tossHitSet = null;
  player2.tossTrail = [];
  player2.bonusAirJumps = 0;
  player2.dodgeTimer = 0;
  player2.dodgeCd = 0;
  player2.dodgeDir = 1;
  player2.dodgeAfterimageTimer = 0;
  player2.closeCallCharged = false;
  player2.closeCallTriggeredThisRoll = false;
  player2.wallSlideDir = 0;
  player2.wallJumpCd = 0;
  player2.mantleTimer = 0;
  player2.ziplineRef = null;
  player2.ziplineT = 0;
  player2.ziplineCd = 0;
  player2.downSlamActive = false;
  player2.downSlamHero = null;
  player2.riftWarpCd = 0;
  player2.afterimages = [];
  if (keptP2Hp !== null && player2.active) {
    player2.hp = Math.min(player2.maxHp, keptP2Hp);
  }

  engineState.cameraX = 0;
  engineState.camLeadX = 0;
  engineState.levelElapsed = 0;
  engineState.meteorTimer = cfg.lv === 19 ? 1.15 : 2.1;
  engineState.chaserX = cfg.chaser ? -260 : -9999;
  engineState.combo = 0;
  if (!preserveHp) {
    engineState.maxCombo = 0;
    engineState.damageTaken = 0;
    engineState.levelDeaths = 0;
  }
  engineState.comboTimer = 0;
  resetStyleMeter();
  engineState.finisherSlowMo = 0;
  engineState.finisherShatter = null;
  engineState.hitStop = 0;
  engineState.levelStartScore = engineState.score;
  engineState.collectiblesFound = 0;
  engineState.rescuesFound = 0;
  engineState.rescuesTotal = 0;
  engineState.miniBossesDefeated = 0;
  engineState.lastCheckpoint = null;
  engineState.bossIntro = null;
  engineState.bossBarrierShattered = false;
  engineState.barrierFlashTimer = 0;
  engineState.barrierWarnCd = 0;
  engineState.ultimate = null;
  engineState.lightningFlash = 0;
  engineState.bossRushAdvanceTimer = 0;
  engineState.heroesUsedThisLevel = new Set([engineState.selectedHeroId]);
  engineState.assistStrike = null;
  engineState.bonusRoom = null;
  engineState.splitToast = null;
  engineState.victorySeq = null;
  engineState.cutIn = null;
  engineState.aftershocks = [];
  engineState.surfaceFx = [];
  engineState.chainArcs = [];
  engineState.activeSetPieceBanner = null;
  engineState.closeCallTimer = 0;
  engineState.bossDebris = [];
  engineState.elementalBursts = [];
  engineState.ufoReinforceDrops = 0;
  engineState.ghostSamples = [];
  engineState.ghostSampleTimer = 0;
  engineState.ghostSplits = [];
  engineState.ghostData = null;
  engineState.projectiles = [];
  engineState.particles = [];
  engineState.explosions = [];
  engineState.popups = [];
  engineState.comicBursts = [];
  engineState.rings = [];
  engineState.meteors = [];

  const entities = generateLevelEntities(cfg, groundY);
  engineState.platforms = entities.platforms;
  engineState.hazards = entities.hazards;
  engineState.setPieces = entities.setPieces || [];
  engineState.kickProps = entities.kickProps || [];
  engineState.rescuesFound = 0;
  engineState.rescuesTotal = engineState.hazards.filter(h => h.kind === 'rescue_pod').length;
  engineState.enemies = cfg.isBossRush || cfg.isEndless ? [] : entities.enemies;
  let loadedPickups = cfg.isEndless
    ? entities.pickups.filter(p => p.kind !== 'flag' && p.type !== 'collectible' && p.kind !== 'collectible')
    : entities.pickups;
  if (engineState.noMedkits) {
    loadedPickups = loadedPickups.filter(p => p.kind !== 'medkit');
  }
  // Camp Rescue Bonus: extra medkit at each checkpoint flag
  if (engineState.campBonuses?.extraCheckpointMedkit && !engineState.noMedkits) {
    const extraMeds = [];
    loadedPickups.forEach(p => {
      if (p.kind === 'flag') {
        extraMeds.push({
          x: p.x + 56,
          y: p.y,
          baseY: p.y,
          bobAmp: 0,
          bobSpeed: 0,
          bobPhase: 0,
          w: 42,
          h: 36,
          kind: 'medkit',
          collected: false
        });
      }
    });
    loadedPickups = loadedPickups.concat(extraMeds);
  }
  // Balance #7: 2P Co-Op extra mid-level medkit & +35% Mini-Boss/Boss HP
  if (player2.active && !cfg.isBossRush && !cfg.isEndless && !engineState.noMedkits) {
    loadedPickups.push({
      x: Math.round((cfg.length || 2000) * 0.5),
      y: groundY,
      baseY: groundY,
      bobAmp: 0,
      bobSpeed: 0,
      bobPhase: 0,
      w: 42,
      h: 36,
      kind: 'medkit',
      collected: false
    });
  }
  if (player2.active) {
    engineState.enemies.forEach(e => {
      if (e.isMiniBoss) {
        e.maxHp = Math.round(e.maxHp * 1.35);
        e.hp = e.maxHp;
      }
    });
  }
  engineState.pickups = loadedPickups;
  engineState.miniObjective = entities.miniObjective
    ? {
        ...entities.miniObjective,
        active: false,
        completed: false,
        failed: false,
        remainingSec: entities.miniObjective.duration || 10,
        progress: 0,
        target: entities.miniObjective.targetCount || 2
      }
    : null;
  engineState.boss = entities.boss;

  // #6 Rideable Vehicle & Chase Sequences on marquee stages (Lv 7 SUV, Lv 9 Rescue Raft, Lv 12 Hover Skiff)
  if (!cfg.isBossRush && !cfg.isEndless && !cfg.isCustom) {
    if (cfg.lv === 7) {
      engineState.pickups.push({
        x: 520,
        y: groundY,
        baseY: groundY,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 120,
        h: 66,
        kind: 'vehicle',
        vehicleType: 'suv',
        collected: false
      });
    } else if (cfg.lv === 9) {
      engineState.pickups.push({
        x: 520,
        y: groundY,
        baseY: groundY,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 118,
        h: 52,
        kind: 'vehicle',
        vehicleType: 'raft',
        collected: false
      });
    } else if (cfg.lv === 12) {
      engineState.pickups.push({
        x: 560,
        y: groundY,
        baseY: groundY,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 116,
        h: 52,
        kind: 'vehicle',
        vehicleType: 'skiff',
        collected: false
      });
    }

    // #9 Load PB Speedrun Ghost & seed starting sample
    try {
      engineState.ghostData = getSpeedrunGhost(cfg.lv) || null;
    } catch (_) {
      engineState.ghostData = null;
    }
    engineState.ghostSamples = [{ t: 0, x: Math.round(player.x), y: Math.round(player.y), h: engineState.selectedHeroId }];
  }

  if (engineState.boss) {
    const coopBossMult = player2.active ? 1.35 : 1.0; // Wave 7 Balance #7
    const scaledHp = Math.max(80, Math.round(engineState.boss.maxHp * (diff.bossHpMult || 1) * coopBossMult));
    engineState.boss.maxHp = scaledHp;
    engineState.boss.hp = scaledHp;
    engineState.boss.introShown = false;
    engineState.boss.finisherWindowActive = false;
    engineState.boss.finisherDone = false;
    engineState.boss.armorBroken = false;
    if (Array.isArray(engineState.boss.subParts)) {
      engineState.boss.subParts = engineState.boss.subParts.map(sp => ({ ...sp, destroyed: false, hitFlash: 0 }));
    }
    if (engineState.settings.exBossMode) {
      engineState.boss.isEx = true;
      engineState.boss.phase = 2;
      engineState.boss.maxHp = Math.round(engineState.boss.maxHp * 1.2);
      engineState.boss.hp = engineState.boss.maxHp;
      const baseBossName = engineState.boss.name || cfg.bossName || 'BOSS';
      engineState.boss.name = baseBossName.startsWith('EX ') ? baseBossName : 'EX ' + baseBossName;
      engineState.boss.moveTimer = (engineState.boss.moveTimer ?? 0.9) * 0.85;
    } else {
      engineState.boss.isEx = false;
    }
  }

  // Persist level progress to localStorage in campaign mode
  if (saveCampaign && !cfg.isBossRush && !cfg.isEndless) {
    saveProgress({
      highestLevel: cfg.lv,
      lastLevel: cfg.lv,
      bestScore: engineState.score,
      selectedHeroId: engineState.selectedHeroId
    });
  }

  preloadSagaAssets(cfg.saga);

  triggeredBanter = new Set();
  clearRadioBanter();
  if (!cfg.isBossRush && !cfg.isEndless) {
    triggerBanterOnce(`lv${cfg.lv}_start`);
  }

  const stageTrackKey = getStageMusicKey(cfg);
  playStageTrack(stageTrackKey, { crossfadeSec: 0.9 }, cfg.saga);
  // Silently preload the next campaign level's unique OST track for instant seamless transitions
  if (!cfg.isBossRush && !cfg.isEndless && cfg.lv >= 1 && cfg.lv < LEVEL_CONFIGS.length) {
    const nextCfg = LEVEL_CONFIGS[cfg.lv];
    if (nextCfg?.musicKey) audio.preloadTrackKey?.(nextCfg.musicKey);
  }
  if (cfg.boss || engineState.boss) {
    audio.preloadTrackKey?.('boss_phase1');
    audio.preloadTrackKey?.('boss_phase2');
  }
  if (engineState.hazards.some(h => h.kind === 'bonus_portal')) {
    audio.preloadTrackKey?.('bonus_warp');
  }
  uiCallbacks.onHudUpdate();
}

export function buildLevel(lvNum) {
  engineState.mode = 'campaign';
  const cfg = getLevelConfig(lvNum);
  buildLevelFromConfig(cfg, { preserveHp: false, saveCampaign: true });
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

function spawnComicBurst(x, y, text = 'POW!', fillCol = '#facc15') {
  engineState.comicBursts.push({
    x,
    y,
    text,
    fillCol,
    life: 0.65,
    maxLife: 0.65,
    rot: (Math.random() - 0.5) * 0.34,
    spikes: 12
  });
}

function spawnExplosion(x, y, size = 92, specOverride = null) {
  const cfg = getActiveCfg();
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
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
  const campScoreMult = engineState.campBonuses?.scoreMult || 1.0;
  const mutScoreMult = getMutatorScoreMult(engineState.activeMutators) || 1.0;
  const endScoreMult = engineState.mode === 'endless' ? (engineState.endlessPerks?.scoreMult || 1.0) : 1.0;
  const totalScoreMult = (diff.scoreMult || 1) * campScoreMult * mutScoreMult * endScoreMult;
  engineState.combo = Math.min(20, engineState.combo + 1);
  if (engineState.combo > engineState.maxCombo) engineState.maxCombo = engineState.combo;
  if (engineState.combo >= 10) awardAchievement('combo_10');
  // Wave 7 Comic Badge: Vampiric Combo (heal +4 HP every 10-hit combo)
  if (engineState.badgeBonuses?.vampiricEvery10 && engineState.combo >= 10 && engineState.combo % 10 === 0 && engineState.vampiricLastStep !== engineState.combo) {
    engineState.vampiricLastStep = engineState.combo;
    player.hp = Math.min(player.maxHp, player.hp + (engineState.badgeBonuses.vampiricEvery10 || 4));
    spawnPopup(player.x, player.y - 84, '❤️‍🔥 +4 HP!', '#fb7185', 1.0);
  }
  if (engineState.combo < 10) engineState.vampiricLastStep = 0;
  engineState.comboTimer = 3.2 + (upg.comboBonusSec || 0);
  const scoreCombo = Math.min(10, engineState.combo);
  const styleMult = getStyleTierForPoints(engineState.stylePoints)?.mult || 1.0;
  const pts = e.isMiniBoss
    ? Math.round((e.miniBossScore || 1000) * totalScoreMult * styleMult)
    : Math.round(150 * scoreCombo * totalScoreMult * styleMult);
  engineState.score += pts;
  const odGainCharm = engineState.charmEffects?.odGainMult || 1.0;
  const odGainEndless = engineState.mode === 'endless' ? (engineState.endlessPerks?.odGainMult || 1.0) : 1.0;
  player.od = Math.min(100, player.od + (e.isMiniBoss ? 28 : 16) * (upg.odGainMult || 1) * odGainCharm * odGainEndless);
  engineState.hitStop = Math.max(engineState.hitStop, e.isMiniBoss ? 0.06 : 0.04);
  if (!e.defeatLogged) {
    e.defeatLogged = true;
    try {
      const cfg = getActiveCfg();
      const bid = getBestiaryIdForEnemy(cfg.saga, Boolean(e.flying), Boolean(e.isBoulder), e.spriteIdx || 0);
      if (bid) recordBestiaryEncounter(bid, true);
    } catch (_) {}
  }

  // Wave 7 Gameplay #7: Repair Drone (healer) defeat emits 220px cyan EMP Chain-Stun ring!
  if (e.specialist === 'healer') {
    const ex = e.x;
    const ey = e.y - e.h * 0.5;
    audio.sfx('chain_emp');
    spawnRing(ex, ey, 220, '#22d3ee', 0.52);
    spawnRing(ex, ey, 145, '#ecfeff', 0.36);
    spawnParticles(ex, ey, '#22d3ee', 22);
    spawnComicBurst(ex, ey - 38, 'EMP!', '#22d3ee');
    spawnPopup(ex, ey - 70, '⚡ EMP CHAIN!', '#67e8f9', 1.25);
    let stunnedCount = 0;
    engineState.enemies.forEach(ally => {
      if (ally === e || ally.hp <= 0) return;
      const ad = Math.hypot(ally.x - ex, (ally.y - ally.h * 0.5) - ey);
      if (ad <= 220) {
        ally.stunTimer = Math.max(ally.stunTimer || 0, 1.6);
        if (ally.specialist === 'riot' && ally.shieldHp > 0) shatterRiotShield(ally);
        spawnParticles(ally.x, ally.y - ally.h * 0.5, '#67e8f9', 8);
        engineState.chainArcs.push({
          x1: ex,
          y1: ey,
          x2: ally.x,
          y2: ally.y - ally.h * 0.5,
          color: '#22d3ee',
          life: 0.28,
          maxLife: 0.28
        });
        stunnedCount++;
      }
    });
    if (stunnedCount > 0) {
      try {
        recordBestiaryQuestProgress('emp_chain', 1);
      } catch (_) {}
    }
  }

  // Wave 7 Gameplay #10: Active mid-stage Mini-Objective progress
  const mo = engineState.miniObjective;
  if (mo && mo.active && !mo.completed && !mo.failed) {
    mo.progress = Math.min(mo.target, (mo.progress || 0) + 1);
    if (mo.progress >= mo.target) {
      completeMiniObjective();
    }
  }

  if (e.isMiniBoss) {
    awardHeroXp(engineState.selectedHeroId, 90);
    engineState.miniBossesDefeated = (engineState.miniBossesDefeated || 0) + 1;
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.36);
    vibrate(95);
    audio.sfx('krakoom');
    const eliteCol = e.miniBossColor || '#facc15';
    spawnExplosion(e.x, e.y - e.h * 0.5, 165);
    spawnExplosion(e.x - 32, e.y - e.h * 0.65, 96);
    spawnExplosion(e.x + 32, e.y - e.h * 0.35, 96);
    spawnRing(e.x, e.y - e.h * 0.5, 175, eliteCol, 0.48);
    spawnParticles(e.x, e.y - e.h * 0.5, eliteCol, 24);
    spawnComicBurst(e.x, e.y - e.h - 24, '⚔️ ELITE DOWN!', eliteCol);
    spawnPopup(e.x, e.y - e.h - 62, `⚔️ ${e.miniBossName || 'ELITE'} +${pts}`, eliteCol, 1.25);

    // Drop instant Medkit + Energy Cell right where the mini-boss fell!
    const dropY = e.flying ? engineState.groundY : Math.min(e.y, engineState.groundY);
    engineState.pickups.push(
      {
        x: Math.max(60, e.x - 28),
        y: dropY,
        baseY: dropY,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 38,
        kind: 'medkit',
        collected: false
      },
      {
        x: e.x + 28,
        y: dropY,
        baseY: dropY,
        bobAmp: 0,
        bobSpeed: 0,
        bobPhase: 0,
        w: 44,
        h: 38,
        kind: 'cell',
        collected: false
      }
    );
    return;
  }

  spawnExplosion(e.x, e.y - e.h * 0.5, 96);
  awardHeroXp(engineState.selectedHeroId, e.specialist ? 28 : 18);
  const word = verb || COMIC_HIT_VERBS[engineState.combo % COMIC_HIT_VERBS.length];
  spawnPopup(e.x, e.y - e.h - 10, `${word} +${pts}`, '#facc15', 1.08);
  if (engineState.combo >= 2) {
    spawnPopup(e.x, e.y - e.h - 36, `${engineState.combo}x COMBO!`, '#38bdf8', 1.15);
  }
}

function spawnRing(x, y, maxR, color, life = 0.42) {
  engineState.rings.push({ x, y, r: 12, maxR, color, life, maxLife: life });
}

/* =========================================================================
   WAVE 3 HELPERS: DYNAMIC SURFACE FX (#9), RIOT SHIELD SHATTER (#2),
   INTERACTIVE STAGE SWITCHES (#3) & VICTORY POSES / SQUAD CELEBRATION (#8)
   ========================================================================= */
function pushSurfaceFx(fx) {
  if (engineState.surfaceFx.length >= 80) {
    engineState.surfaceFx.shift();
  }
  engineState.surfaceFx.push(fx);
}

function emitDustPuffs(x, y, count = 4, dirSpread = 0) {
  for (let i = 0; i < count; i++) {
    const spread = dirSpread !== 0
      ? dirSpread * (45 + Math.random() * 80)
      : (i - (count - 1) * 0.5) * 48 + (Math.random() - 0.5) * 24;
    pushSurfaceFx({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 18,
      y: y - 4 - Math.random() * 6,
      vx: spread,
      vy: -24 - Math.random() * 44,
      r: 7 + Math.random() * 6,
      life: 0.42 + Math.random() * 0.14,
      maxLife: 0.56
    });
  }
}

function emitWaterSplash(x, y, count = 5) {
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI * (0.18 + Math.random() * 0.64);
    const spd = 110 + Math.random() * 140;
    pushSurfaceFx({
      kind: 'splash',
      x: x + (Math.random() - 0.5) * 20,
      y: y - 3,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r: 3.5 + Math.random() * 3,
      life: 0.38 + Math.random() * 0.16,
      maxLife: 0.54
    });
  }
}

function emitTireSkid(x, y, dir = 1) {
  pushSurfaceFx({
    kind: 'skid',
    x: x - dir * 32,
    y: y + 1,
    w: 22 + Math.random() * 10,
    life: 4.5,
    maxLife: 4.5
  });
  pushSurfaceFx({
    kind: 'skid',
    x: x + dir * 24,
    y: y + 3,
    w: 18 + Math.random() * 8,
    life: 4.5,
    maxLife: 4.5
  });
}

function emitScorchMark(x, y, rx = 54) {
  pushSurfaceFx({
    kind: 'scorch',
    x,
    y: y + 2,
    rx,
    ry: Math.max(9, rx * 0.22),
    life: 9.0,
    maxLife: 9.0
  });
}

function shatterRiotShield(e) {
  if (!e || e.shieldHp <= 0) return false;
  e.shieldHp = 0;
  e.shieldHitFlash = 0;
  e.stunTimer = Math.max(e.stunTimer || 0, 0.75);
  engineState.hitStop = Math.max(engineState.hitStop, 0.045);
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.18);
  audio.sfx('shield_clang');
  spawnParticles(e.x + (e.facing || 1) * 28, e.y - e.h * 0.5, '#22d3ee', 20);
  spawnParticles(e.x + (e.facing || 1) * 28, e.y - e.h * 0.5, '#f8fafc', 10);
  spawnRing(e.x + (e.facing || 1) * 24, e.y - e.h * 0.5, 88, '#22d3ee', 0.36);
  spawnComicBurst(e.x, e.y - e.h - 14, 'SHIELD BREAK!', '#22d3ee');
  triggerComicCutIn({
    speakerId: engineState.selectedHeroId,
    title: 'SHIELD BREAK!!',
    subtitle: 'DEFENSE SHATTERED!',
    color: '#06b6d4',
    accent: '#facc15',
    duration: 0.62
  });
  awardHeroXp(engineState.selectedHeroId, 28);
  addStylePoints(24, 'shield_break');
  return true;
}

function triggerStageSwitch(sw) {
  if (!sw || sw.triggered) return false;
  sw.triggered = true;
  audio.sfx('switch_click');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.14);
  const orbY = sw.y - (sw.h || 54) * 0.72;
  spawnParticles(sw.x, orbY, '#34d399', 16);
  spawnParticles(sw.x, orbY, '#fde047', 8);
  spawnRing(sw.x, orbY, 76, '#10b981', 0.38);
  spawnPopup(sw.x, sw.y - (sw.h || 54) - 22, '⚡ RELAY ON!', '#34d399', 1.15);

  // 'bridge': extend matching drawbridge platforms
  if (sw.targetKind === 'bridge' || sw.switchId != null) {
    for (const pl of engineState.platforms) {
      if (pl.kind === 'drawbridge' && pl.switchId === sw.switchId && !pl.extended) {
        pl.extended = true;
        spawnParticles(pl.x + pl.w * 0.5, pl.y, '#22d3ee', 18);
        spawnRing(pl.x + pl.w * 0.5, pl.y, 85, '#22d3ee', 0.38);
        spawnPopup(pl.x + pl.w * 0.5, pl.y - 24, '🌉 BRIDGE ONLINE!', '#22d3ee', 1.05);
      }
    }
  }

  // 'laser_disable' (and any laser_gate with linkedSwitchId === sw.switchId)
  for (const h of engineState.hazards) {
    if (
      h.kind === 'laser_gate' &&
      !h.disabled &&
      (h.linkedSwitchId === sw.switchId ||
        (sw.targetKind === 'laser_disable' && (h.switchId === sw.switchId || (!h.linkedSwitchId && Math.abs(h.x - sw.x) < 420))))
    ) {
      h.disabled = true;
      h.active = false;
      h.warning = false;
      spawnParticles(h.x, h.y - (h.h || 138) * 0.5, '#34d399', 14);
      spawnPopup(h.x, h.y - (h.h || 138) - 12, '🔓 LASER OFF!', '#34d399', 1.05);
    }
  }

  // 'crate_drop': release matching trap_crate hazards
  if (sw.targetKind === 'crate_drop' || sw.switchId != null) {
    for (const h of engineState.hazards) {
      if (h.kind === 'trap_crate' && h.switchId === sw.switchId && !h.dropped) {
        h.dropped = true;
        h.vy = h.vy || 0;
        spawnParticles(h.x, h.y - (h.h || 64), '#facc15', 12);
      }
    }
  }
  return true;
}

const CONFETTI_COLORS = ['#facc15', '#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#c084fc', '#f8fafc'];

function startVictorySequence(opts = {}) {
  if (engineState.victorySeq) return;
  const { isBossKill = false, summary = null, onFinish = null } = opts;
  const { w: viewW } = getViewSize();
  const groundY = engineState.groundY || 540;

  player.charging = false;
  player.chargeTime = 0;
  player.chargeReadyPlayed = false;
  player.vx = 0;
  player.dashTimer = 0;
  player.knockTimer = 0;

  syncAudioDynamicState({ overdrive: false, tension: false, danger: false });
  if (typeof audio.playTrackKey === 'function') {
    audio.playTrackKey('victory_dawn', { crossfadeSec: 0.8 });
  } else {
    audio.setBossMusicMode?.(false);
  }
  audio.sfx('victory_fanfare');

  // 48 colorful comic confetti particles
  const confetti = [];
  for (let i = 0; i < 48; i++) {
    confetti.push({
      x: Math.random() * viewW,
      y: -20 - Math.random() * 180,
      vx: (Math.random() - 0.5) * 140,
      vy: 120 + Math.random() * 190,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 11,
      w: 7 + Math.random() * 6,
      h: 5 + Math.random() * 5,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]
    });
  }

  // Immediate celebratory fireworks bursts around hero
  const fwOffsets = [-130, 0, 130];
  fwOffsets.forEach((dx, idx) => {
    const fx = player.x + dx;
    const fy = Math.max(90, player.y - 140 - (idx % 2) * 45);
    const col = CONFETTI_COLORS[(idx * 2) % CONFETTI_COLORS.length];
    spawnParticles(fx, fy, col, 16);
    spawnRing(fx, fy, 92, col, 0.48);
  });

  // On Boss Kills: spawn all 5 sibling family heroes leaping into formation beside P1!
  const squad = [];
  if (isBossKill) {
    const siblings = HEROES.filter(h => h.id !== engineState.selectedHeroId);
    const slotOffsets = [-140, -76, 76, 138, 198];
    siblings.forEach((hObj, i) => {
      const off = slotOffsets[i] ?? (i % 2 === 0 ? -90 - i * 35 : 90 + i * 35);
      const targetX = Math.max(70, player.x + off);
      const startX = targetX + (off < 0 ? -150 : 150);
      squad.push({
        heroId: hObj.id,
        color: hObj.color || '#facc15',
        startX,
        targetX,
        x: startX,
        y: groundY,
        groundY,
        facing: off < 0 ? 1 : -1,
        delay: i * 0.06,
        sparkleCd: 0.1 + i * 0.04
      });
    });
  }

  const isExBossKill = Boolean(isBossKill && engineState.boss?.isEx);
  engineState.victorySeq = {
    timer: 1.45,
    duration: 1.45,
    elapsed: 0,
    isBossKill: Boolean(isBossKill),
    bannerText: isExBossKill ? '👑 EX BOSS DEFEATED!' : isBossKill ? '👑 BOSS DEFEATED!' : '★ MISSION CLEAR! ★',
    confetti,
    squad,
    fireworkTimer: 0.42,
    heroBaseY: Math.min(groundY, player.y),
    summary,
    onFinish: typeof onFinish === 'function' ? onFinish : () => {
      if (typeof uiCallbacks.onLevelComplete === 'function' && summary) {
        engineState.gameState = 'paused';
        audio.setPaused(false);
        uiCallbacks.onLevelComplete(summary);
      } else {
        returnToMenu();
      }
    }
  };
}

function finishCampaignOrCustomLevel(cfg, isBossKill = false) {
  if (engineState.victorySeq) return;
  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;

  if (engineState.mode === 'custom') {
    engineState.score += Math.round(500 * (diff.scoreMult || 1));
    awardHeroXp(engineState.selectedHeroId, 80);
    const levelEarned = engineState.score - engineState.levelStartScore;
    let earnedStars = 1;
    if (levelEarned >= 500) earnedStars = 2;
    if (engineState.levelDeaths === 0 && levelEarned >= 850) earnedStars = 3;
    const summary = buildRunSummary(cfg, { stars: earnedStars, isGameWin: false });
    startVictorySequence({
      isBossKill,
      summary,
      onFinish: () => {
        if (typeof uiCallbacks.onLevelComplete === 'function') {
          engineState.gameState = 'paused';
          audio.setPaused(false);
          uiCallbacks.onLevelComplete(summary);
        } else {
          returnToMenu();
        }
      }
    });
    return;
  }

  if (engineState.mode === 'campaign') {
    const campScoreMult = engineState.campBonuses?.scoreMult || 1.0;
    const mutScoreMult = getMutatorScoreMult(engineState.activeMutators) || 1.0;
    engineState.score += Math.round(500 * (diff.scoreMult || 1) * campScoreMult * mutScoreMult);
    // Wave 7 Economy: Win Streak (max 5) + Score-to-XP mastery conversion
    const nextStreak = Math.min(5, (engineState.streakCount || 0) + 1);
    engineState.streakCount = nextStreak;
    const levelEarned = engineState.score - engineState.levelStartScore;
    let bonusXp = 80;
    let streakMult = 1 + nextStreak * 0.06;
    try {
      const xpInfo = computeStageMasteryXp({
        baseScore: levelEarned,
        styleRankId: engineState.maxStyleRank || null,
        difficultyId: diff.id || 'family',
        streakCount: nextStreak,
        campXpMult: engineState.campBonuses?.xpMult || 1.0
      });
      if (xpInfo && Number.isFinite(xpInfo.xp)) {
        bonusXp = Math.max(80, Math.round(xpInfo.xp));
        if (xpInfo.streakMult) streakMult = xpInfo.streakMult;
      }
    } catch (_) {}
    awardHeroXp(engineState.selectedHeroId, bonusXp);
    let earnedStars = 1;
    if (levelEarned >= 650) earnedStars = 2;
    if (engineState.levelDeaths === 0 && (player.hp >= player.maxHp * 0.45 || levelEarned >= 1000)) {
      earnedStars = 3;
    }
    const starStr = '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);

    // #9 Speedrun Ghost finish comparison & save on new PB
    const finishTime = Number(engineState.levelElapsed.toFixed(2));
    engineState.ghostSamples.push({
      t: finishTime,
      x: Math.round(player.x),
      y: Math.round(player.y),
      h: engineState.selectedHeroId
    });
    const prevGhost = engineState.ghostData;
    const pbDeltaSec =
      prevGhost && Number.isFinite(prevGhost.timeSec)
        ? Number((finishTime - prevGhost.timeSec).toFixed(2))
        : null;
    const isNewPb = pbDeltaSec === null || pbDeltaSec < 0;
    if (pbDeltaSec !== null) {
      showSplitToast(pbDeltaSec, true);
    }
    try {
      saveSpeedrunGhost(cfg.lv, finishTime, engineState.ghostSplits, engineState.ghostSamples);
    } catch (_) {}

    // Wave 7 Loops: Daily Dispatch, Profile Rivalry, Difficulty Boss Stars, Skin Feats, Badges
    let dailyCompleted = false;
    let dailyRewardStars = 0;
    if (cfg.isDailyDispatch) {
      try {
        const dRes = completeDailyDispatch(levelEarned, finishTime);
        dailyCompleted = true;
        dailyRewardStars = dRes?.rewardStars || 0;
        if (dRes?.rewardXp) awardHeroXp(engineState.selectedHeroId, dRes.rewardXp);
        audio.sfx('daily_fanfare');
      } catch (_) {}
    }

    let diffBonusStar = false;
    if (cfg.boss || isBossKill) {
      try {
        const dbRes = recordDifficultyBossClear(cfg.lv, diff.id || 'family');
        diffBonusStar = Boolean(dbRes?.newlyAwarded || dbRes?.bonusAwarded || dbRes?.added);
      } catch (_) {}
    }

    let rivalryHeadline = null;
    try {
      const riv = recordProfileRivalry(cfg.lv, levelEarned, finishTime);
      if (riv?.headline || riv?.title || riv?.broken) {
        rivalryHeadline = riv.headline || riv.title || `New Family Record on Lv ${cfg.lv}!`;
        audio.sfx('rivalry_alert');
      }
    } catch (_) {}

    // Unlock Wave 7 Skin Feats
    const usedSet = engineState.heroesUsedThisLevel || new Set([engineState.selectedHeroId]);
    if (cfg.lv === 4 && (engineState.selectedHeroId === 'scooby' || usedSet.has('scooby'))) awardSkinFeatSafe('clear_lv4_scooby');
    if (cfg.lv === 15 && (engineState.selectedHeroId === 'shep' || usedSet.has('shep'))) awardSkinFeatSafe('clear_lv15_shep');
    if (cfg.lv === 8 && (engineState.selectedHeroId === 'megan' || usedSet.has('megan'))) awardSkinFeatSafe('clear_lv8_megan');
    if (engineState.boss?.isEx) awardSkinFeatSafe('beat_ex_boss');

    const isFinalLevel = engineState.currentLevelIdx + 1 >= LEVEL_CONFIGS.length;
    const nextCfg = isFinalLevel ? null : LEVEL_CONFIGS[engineState.currentLevelIdx + 1];
    const exPatch = engineState.boss?.isEx ? { exBossClears: { [String(cfg.lv)]: true } } : {};
    const saveAfter = saveProgress({
      highestLevel: cfg.isDailyDispatch ? undefined : (isFinalLevel ? 20 : nextCfg.lv),
      lastLevel: cfg.isDailyDispatch ? undefined : (isFinalLevel ? 20 : nextCfg.lv),
      bestScore: engineState.score,
      selectedHeroId: engineState.selectedHeroId,
      winStreak: nextStreak,
      completedGame: !cfg.isDailyDispatch && isFinalLevel ? true : undefined,
      levelStars: { [cfg.lv]: earnedStars },
      levelScores: { [cfg.lv]: levelEarned },
      levelCollectibles: { [cfg.lv]: engineState.collectiblesFound },
      levelRescues: engineState.rescuesFound > 0 ? { [cfg.lv]: engineState.rescuesFound } : undefined,
      levelBestStyle: engineState.maxStyleRank ? { [cfg.lv]: engineState.maxStyleRank } : undefined,
      ...exPatch
    });
    try {
      const totalRescues = Object.values(saveAfter?.levelRescues || {}).reduce((a, b) => a + (Number(b) || 0), 0);
      if (totalRescues >= 16) awardSkinFeatSafe('rescue_16');
      syncBadgeUnlocks(saveAfter, { parries: engineState.parryCount || 0 });
    } catch (_) {}

    recordProfileLeaderboard('campaign', {
      score: engineState.score,
      timeSec: finishTime
    });

    awardAchievement('first_clear');
    if (engineState.damageTaken === 0) awardAchievement('untouchable');
    const usedHeroes = Array.from(usedSet);
    const dogIds = new Set(['scooby', 'brigitte', 'charlie']);
    if (usedHeroes.length > 0 && usedHeroes.every(id => dogIds.has(id))) {
      awardAchievement('dog_pack');
    }
    if (engineState.collectiblesFound >= 3) awardAchievement('bone_hunter');
    if (cfg.lv === 4) awardAchievement('saga1_clear');
    if (cfg.lv === 10) awardAchievement('saga2_clear');
    if (cfg.lv === 15) awardAchievement('saga3_clear');
    if (cfg.lv === 20) awardAchievement('saga4_clear');
    try {
      if (getTotalStars() >= 30) awardAchievement('star_collector');
    } catch (_) {}

    const summary = buildRunSummary(cfg, {
      stars: earnedStars,
      isGameWin: isFinalLevel && !cfg.isDailyDispatch,
      pbDeltaSec,
      isNewPb,
      streakCount: nextStreak,
      streakMult,
      bonusXp,
      dailyCompleted,
      dailyRewardStars,
      diffBonusStar,
      rivalryHeadline,
      styleRankId: engineState.maxStyleRank || null
    });
    startVictorySequence({
      isBossKill,
      summary,
      onFinish: () => {
        if (typeof uiCallbacks.onLevelComplete === 'function') {
          engineState.gameState = 'paused';
          audio.setPaused(false);
          uiCallbacks.onLevelComplete(summary);
        } else if (!isFinalLevel) {
          engineState.currentLevelIdx++;
          if (nextCfg.saga !== cfg.saga) {
            openComicTransition(nextCfg.saga, nextCfg.lv);
          } else {
            buildLevel(nextCfg.lv);
            showRadioBanter({
              heroId: engineState.selectedHeroId,
              tag: `LV ${cfg.lv} CLEAR • ${starStr}`,
              text: `Sector cleared with ${earnedStars}/3 Stars! Advancing to Lv ${nextCfg.lv}: ${nextCfg.name}!`
            });
          }
        } else if (typeof uiCallbacks.onGameComplete === 'function') {
          uiCallbacks.onGameComplete(engineState.score);
        } else {
          openVictoryEpilogue();
        }
      }
    });
  }
}

function completeMiniObjective() {
  const mo = engineState.miniObjective;
  if (!mo || mo.completed) return;
  mo.completed = true;
  mo.active = false;
  const pts = mo.rewardScore || 500;
  engineState.score += pts;
  player.od = Math.min(100, player.od + (mo.rewardOd || 35));
  audio.sfx('daily_fanfare');
  spawnRing(player.x, player.y - 42, 130, '#4ade80', 0.48);
  spawnParticles(player.x, player.y - 42, '#fde047', 22);
  spawnComicBurst(player.x, player.y - 96, 'CLEAR!', '#4ade80');
  spawnPopup(player.x, player.y - 122, `🎯 OBJECTIVE COMPLETE! +${pts}`, '#4ade80', 1.25);
  try {
    recordBestiaryQuestProgress('mini_objectives', 1);
  } catch (_) {}
  uiCallbacks.onHudUpdate();
}

function isPlatformSolid(p) {
  return Boolean(p && !p.fallen && (p.kind !== 'drawbridge' || p.extended));
}

export function hasSolidGroundAt(probeX, footY) {
  for (const p of engineState.platforms) {
    if (!isPlatformSolid(p)) continue;
    if (probeX >= p.x - 4 && probeX <= p.x + p.w + 4 && Math.abs(p.y - footY) <= 28) {
      return true;
    }
  }
  return false;
}

function ensureGroundEnemyPhysics(e) {
  if (!e || e.flying || e.isBoulder) return;
  if (e.vy === undefined) e.vy = 0;
  if (e.onGround === undefined) e.onGround = true;
  if (e.jumpCd === undefined) e.jumpCd = 0;
  if (e.landSquash === undefined) e.landSquash = 0;
  if (e.walkPhase === undefined) e.walkPhase = e.animPhase !== undefined ? e.animPhase : (e.spriteIdx || 0) * 1.7;
  if (e.prevStrideSin === undefined) e.prevStrideSin = Math.sin(e.walkPhase);
  if (e.kbTimer === undefined) e.kbTimer = 0;
  if (e.stumbleTilt === undefined) e.stumbleTilt = 0;
  if (e.aimPlantTimer === undefined) e.aimPlantTimer = 0;
  if (e.skidDustCd === undefined) e.skidDustCd = 0;
  if (e.hydrantCd === undefined) e.hydrantCd = 0;
  if (e.edgeHoldTimer === undefined) e.edgeHoldTimer = 0;
  if (e.edgeHoldDir === undefined) e.edgeHoldDir = 0;
  if (e.standingPlat === undefined) e.standingPlat = null;
  if (e.baseSpeed === undefined) e.baseSpeed = Math.max(82, Math.abs(e.vx || 115));
  if (e.patrolDir === undefined) e.patrolDir = (e.vx || -1) < 0 ? -1 : 1;
  if (e.bullRushCd === undefined) e.bullRushCd = 0.8 + ((e.spriteIdx || 0) % 3) * 0.4;
  if (e.chargeWindup === undefined) e.chargeWindup = 0;
  if (e.bullRushTimer === undefined) e.bullRushTimer = 0;
  if (e.bullRushDir === undefined) e.bullRushDir = e.patrolDir;
  if (e.rushFxCd === undefined) e.rushFxCd = 0;
  if (e.hobbleClock === undefined) e.hobbleClock = (e.spriteIdx || 0) * 0.45;
}

function emitMicroFootstepDust(x, y, dir = 1) {
  pushSurfaceFx({
    kind: 'dust',
    x: x - dir * 6 + (Math.random() - 0.5) * 8,
    y: y - 3,
    vx: -dir * (24 + Math.random() * 28),
    vy: -14 - Math.random() * 20,
    r: 4.5 + Math.random() * 2.5,
    life: 0.28 + Math.random() * 0.08,
    maxLife: 0.36
  });
}

function isEnemyInHydrantPuddle(e) {
  for (const hz of engineState.hazards) {
    if (hz.kind === 'hydrant' && !hz.destroyed && Math.abs(e.x - (hz.x + 28)) < 56 && Math.abs(e.y - hz.y) < 26) {
      return true;
    }
  }
  return false;
}

function handleEnemyPitFall(e, cfg, groundY) {
  if (!e || e.hp <= 0) return;
  e.hp = 0;
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
  addStylePoints(20, 'pitfall');
  const styleMult = getStyleTierForPoints(engineState.stylePoints)?.mult || 1.0;
  const pts = Math.round(150 * (diff.scoreMult || 1) * styleMult);
  engineState.score += pts;
  player.od = Math.min(100, player.od + 12 * (upg.odGainMult || 1));
  if (e.isMiniBoss) {
    engineState.miniBossesDefeated = (engineState.miniBossesDefeated || 0) + 1;
  }
  if (!e.defeatLogged) {
    e.defeatLogged = true;
    try {
      const bid = getBestiaryIdForEnemy(cfg.saga, Boolean(e.flying), Boolean(e.isBoulder), e.spriteIdx || 0);
      if (bid) recordBestiaryEncounter(bid, true);
    } catch (_) {}
  }
  awardHeroXp(engineState.selectedHeroId, e.isMiniBoss ? 90 : e.specialist ? 28 : 18);
  const pitCol =
    cfg.saga === 2 ? '#f97316' : cfg.saga === 1 ? '#4ade80' : cfg.saga === 3 ? '#38bdf8' : '#a855f7';
  const pitRimY = groundY + 8;
  spawnParticles(e.x, pitRimY, pitCol, 16);
  spawnParticles(e.x, pitRimY, '#fde047', 8);
  emitWaterSplash(e.x, pitRimY, 6);
  spawnRing(e.x, pitRimY, 76, pitCol, 0.38);
  spawnPopup(e.x, groundY - 34, `PIT FALL! +${pts}`, '#fb923c', 1.12);
}

// #3 Physical Knockback, Stumble & Hit-Launch Arcs for ground adversaries
export function applyEnemyKnockback(e, dirX, powerX, powerY = 0, opts = {}) {
  if (!e) return;
  const dir = dirX === 0 ? 1 : Math.sign(dirX);
  const absX = Math.max(0, Math.abs(Number(powerX) || 0));
  const vyLaunch = Number(powerY) || 0;

  if (e.flying || e.isBoulder) {
    e.knockVx = dir * absX;
    return;
  }

  ensureGroundEnemyPhysics(e);

  const isHeavyHit = Boolean(opts.heavy) || absX >= 260 || vyLaunch < -120;
  const cfg = getActiveCfg();
  const isArmoredBot = cfg?.saga === 3 && !e.isCrashAlien;
  let resist = 1.0;
  if (e.isMiniBoss) {
    resist = isHeavyHit ? 0.45 : 0.15;
  } else if (isArmoredBot && !isHeavyHit) {
    resist = 0.38; // #7 Armored bots shrug off light hits with minimal stagger
  } else if (cfg?.saga === 4 && !isHeavyHit) {
    resist = 0.55;
  }

  const effX = absX * resist;
  const effY = vyLaunch * (e.isMiniBoss ? 0.35 : 1.0);

  if (effX > 0) {
    e.vx = dir * effX;
  }
  e.knockVx = 0;

  if (effY < 0) {
    e.vy = Math.min(e.vy || 0, effY);
    e.onGround = false;
    e.standingPlat = null;
  }

  const defaultKbTime =
    effY <= -300 || absX >= 360
      ? 0.55
      : effY <= -200 || absX >= 280
        ? 0.45
        : absX >= 150
          ? 0.26
          : 0.16 * resist;
  const kbDur = opts.kbTimer !== undefined ? opts.kbTimer * (isHeavyHit ? 1 : resist) : defaultKbTime;
  e.kbTimer = Math.max(e.kbTimer || 0, kbDur);

  if (isHeavyHit || absX >= 220) {
    const tiltMag = effY <= -300 ? 0.42 : 0.28;
    e.stumbleTilt = dir * tiltMag;
    e.chargeWindup = 0;
    e.bullRushTimer = 0;
  } else if (effX >= 45) {
    e.stumbleTilt = dir * 0.14;
  }

  if (effY < -140) {
    emitDustPuffs(e.x, e.y, 4, -dir);
  }
}

// Unified enemy damage: crits, directional knockback, stun, damage numbers & KO handling
function hitEnemy(e, dmg, srcX, opts = {}) {
  if (!e || e.hp <= 0) return false;
  if (!opts.fromAssist) {
    player.lastCombatHitTime = engineState.levelElapsed;
  }
  const glassMult = hasMutator('glass_cannon') ? 2.0 : 1.0;
  const endDmgMult = engineState.mode === 'endless' ? (engineState.endlessPerks?.dmgMult || 1.0) : 1.0;
  const bossSlayerMult = e.isMiniBoss ? (engineState.badgeBonuses?.bossDmgMult || 1.0) : 1.0;
  let amount = Math.round(dmg * glassMult * endDmgMult * bossSlayerMult);
  const roleCrit = getHeroRolePerk(engineState.selectedHeroId)?.critBonus || 0;
  const charmCrit = engineState.charmEffects?.critBonus || 0;
  const endCrit = engineState.mode === 'endless' ? (engineState.endlessPerks?.critBonus || 0) : 0;
  const critChance = CRIT_CHANCE + roleCrit + charmCrit + endCrit;
  const crit = opts.forceCrit || (opts.canCrit && Math.random() < critChance);
  if (crit) amount = Math.round(amount * 2);
  e.hp -= amount;
  e.hitFlash = 0.14;
  const dir = e.x >= srcX ? 1 : -1;
  applyEnemyKnockback(e, dir, opts.knock ?? 95, opts.knockY ?? 0, {
    heavy: opts.heavy,
    kbTimer: opts.kbTimer
  });
  if (opts.stun) e.stunTimer = Math.max(e.stunTimer || 0, opts.stun);
  if (opts.styleTag !== 'none') {
    addStylePoints(opts.stylePts ?? 5, opts.styleTag || 'shot');
  }
  spawnParticles(e.x, e.y - e.h * 0.5, opts.color || '#facc15', crit ? 16 : 10);
  if (crit) {
    spawnComicBurst(e.x, e.y - e.h - 12, 'POW!', '#f472b6');
  }
  // Wave 8 #4: Cross-Hero Elemental Synergy Prime / Detonate
  const elemHeroId = opts.heroId || (opts.fromAssist ? null : engineState.selectedHeroId);
  if (!opts.fromElemental && elemHeroId && HERO_ELEMENTS[elemHeroId]) {
    triggerElementalSynergy(e, elemHeroId, false);
  }
  if (e.hp <= 0) {
    if (crit) engineState.hitStop = Math.max(engineState.hitStop, 0.05);
    registerEnemyKill(e, crit ? 'CRIT!' : opts.verb || null);
  } else {
    if (opts.heavy) engineState.hitStop = Math.max(engineState.hitStop, 0.04);
    spawnPopup(e.x + (Math.random() - 0.5) * 18, e.y - e.h - 6, crit ? `CRIT! -${amount}` : `-${amount}`, crit ? '#f472b6' : '#f8fafc', crit ? 1.0 : 0.72);
  }
  return true;
}

/* =========================================================================
   WAVE 8 GAMEPLAY HELPERS (Free-Aim, Dodge Roll, Sub-Parts, Elemental Synergy,
   Down-Slam, Kickable Props & Micro-Set-Piece Gravity)
   ========================================================================= */
export function setMouseAim(screenX, screenY, active) {
  engineState.mouseAim = {
    x: Number(screenX) || 0,
    y: Number(screenY) || 0,
    active: Boolean(active)
  };
}

function getPlayerAimVector(p, defaultAimUp = false) {
  const precisionOn = engineState.settings?.precisionAim !== false;
  if (precisionOn && p === player) {
    if (gamepadState?.aimActive) {
      const ang = Number(gamepadState.aimAngle) || 0;
      return { ax: Math.cos(ang), ay: Math.sin(ang), angle: ang, source: 'pad', active: true };
    }
    if (engineState.mouseAim?.active && canvas) {
      const { w, h } = getViewSize();
      const cssW = canvas.clientWidth || w;
      const cssH = canvas.clientHeight || h;
      const lx = (engineState.mouseAim.x / Math.max(1, cssW)) * w;
      const ly = (engineState.mouseAim.y / Math.max(1, cssH)) * h;
      const wx = lx + engineState.cameraX;
      const wy = ly;
      const ox = p.x;
      const oy = p.y - p.h * 0.52;
      const dx = wx - ox;
      const dy = wy - oy;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        return { ax: dx / len, ay: dy / len, angle: Math.atan2(dy, dx), source: 'mouse', active: true, lx, ly, wx, wy };
      }
    }
  }
  const baseAng = defaultAimUp ? -0.59 : 0;
  const dir = p.facing || 1;
  return { ax: Math.cos(baseAng) * dir, ay: Math.sin(baseAng), angle: Math.atan2(Math.sin(baseAng), Math.cos(baseAng) * dir), source: 'default', active: false };
}

function spawnAfterimageGhost(p, heroId) {
  const hero = getHeroById(heroId);
  if (!Array.isArray(p.afterimages)) p.afterimages = [];
  p.afterimages.push({
    x: p.x,
    y: p.y,
    facing: p.facing || 1,
    color: hero?.color || '#38bdf8',
    life: 0.24,
    maxLife: 0.24,
    h: p.h || 84
  });
  if (p.afterimages.length > 6) p.afterimages.shift();
}

export function triggerDodgeRoll() {
  if (engineState.gameState !== 'playing' || player.downed || engineState.victorySeq) return false;
  if ((player.dodgeCd || 0) > 0 || (player.dodgeTimer || 0) > 0) return false;
  const dir = keys.left ? -1 : keys.right ? 1 : (player.facing || 1);
  player.facing = dir;
  player.dodgeDir = dir;
  player.dodgeTimer = 0.26;
  player.dodgeCd = 0.85;
  player.dodgeAfterimageTimer = 0.06;
  player.invuln = Math.max(player.invuln || 0, 0.28);
  player.closeCallTriggeredThisRoll = false;
  player.dashTimer = 0;
  player.knockTimer = 0;
  player.ziplineRef = null;
  player.downSlamActive = false;
  player.vx = dir * 520;
  if (player.grounded) emitDustPuffs(player.x, player.y, 6, -dir);
  spawnAfterimageGhost(player, engineState.selectedHeroId);
  audio.sfx('dodge_roll');
  uiCallbacks.onHudUpdate();
  return true;
}

function tryTriggerCloseCall(p, threatX, threatY) {
  if (!p || (p.dodgeTimer || 0) <= 0 || p.closeCallTriggeredThisRoll) return false;
  const cx = p.x;
  const cy = p.y - p.h * 0.5;
  if (Math.hypot(threatX - cx, threatY - cy) > 46) return false;
  p.closeCallTriggeredThisRoll = true;
  p.closeCallCharged = true;
  p.od = Math.min(100, (p.od || 0) + 15);
  engineState.closeCallTimer = 0.18;
  audio.sfx('close_call');
  addStylePoints(20, 'close_call');
  vibrate(45);
  spawnRing(cx, cy, 98, '#fde047', 0.36);
  spawnParticles(cx, cy, '#fde047', 16);
  spawnComicBurst(cx, p.y - p.h - 24, 'CLOSE CALL!', '#facc15');
  spawnPopup(cx, p.y - p.h - 52, '⚡ CLOSE CALL! +15 OD', '#fde047', 1.24);
  uiCallbacks.onHudUpdate();
  return true;
}

function getBossSubPartWorldPos(boss, part) {
  const flip = (boss.facing || -1) < 0 ? 1 : -1;
  const hoverY = boss.y + (boss.yOffset || 0) + Math.sin((engineState.levelElapsed || 0) * 3.2) * 10;
  return {
    x: boss.x + (part.offsetX || 0) * flip,
    y: hoverY + (part.offsetY || 0)
  };
}

function tryDamageBossSubPart(boss, hitX, hitY, hitR, dmg, color, opts = {}) {
  if (!boss || !Array.isArray(boss.subParts) || boss.subParts.length === 0 || opts.skipSubPartCheck) return false;
  for (const part of boss.subParts) {
    if (part.destroyed) continue;
    const pos = getBossSubPartWorldPos(boss, part);
    if (Math.hypot(hitX - pos.x, hitY - pos.y) <= (part.r || 30) + hitR) {
      part.hp = Math.max(0, part.hp - dmg);
      part.hitFlash = 0.14;
      spawnParticles(pos.x, pos.y, '#fde047', 8);
      spawnPopup(pos.x, pos.y - 26, `-${Math.round(dmg)}`, color || '#facc15', 0.82);
      // 35% chip damage to boss HP
      damageBoss(Math.max(1, Math.round(dmg * 0.35)), pos.x, pos.y, color, {
        ...opts,
        skipSubPartCheck: true,
        skipArmorMult: true
      });
      if (part.hp <= 0) {
        part.destroyed = true;
        audio.sfx('armor_break');
        engineState.hitStop = Math.max(engineState.hitStop, 0.06);
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.3);
        engineState.score += 350;
        addStylePoints(20, 'armor_break');
        spawnExplosion(pos.x, pos.y, 110);
        spawnComicBurst(pos.x, pos.y - 24, 'BREAK!', '#facc15');
        spawnPopup(pos.x, pos.y - 44, `💥 ${part.label} BROKEN! +350`, '#fde047', 1.2);
        // Spawn flying comic armor debris
        if (!Array.isArray(engineState.bossDebris)) engineState.bossDebris = [];
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
          const spd = 220 + Math.random() * 240;
          engineState.bossDebris.push({
            x: pos.x + (Math.random() - 0.5) * 16,
            y: pos.y + (Math.random() - 0.5) * 16,
            vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1),
            vy: -180 - Math.random() * 240,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 14,
            size: 10 + Math.random() * 10,
            color: i % 2 === 0 ? '#64748b' : '#f59e0b',
            life: 1.15,
            maxLife: 1.15
          });
        }
        // Check if ALL sub-parts are now destroyed -> ARMOR SHATTERED!
        if (!boss.armorBroken && boss.subParts.every(sp => sp.destroyed)) {
          boss.armorBroken = true;
          spawnRing(boss.x, boss.y, Math.max(boss.w || 180, boss.h || 120) * 1.1, '#fde047', 0.55);
          spawnPopup(boss.x, boss.y - (boss.h || 120) * 0.85, '⚡ ARMOR SHATTERED! 2× CRIT!', '#fde047', 1.38);
          addStylePoints(28, 'armor_break');
          vibrate(95);
        }
      }
      return true;
    }
  }
  return false;
}

function triggerElementalSynergy(target, incomingHeroId, isBoss = false) {
  if (!target || !incomingHeroId) return false;
  const el = HERO_ELEMENTS[incomingHeroId];
  if (!el) return false;
  const ty = isBoss ? target.y : target.y - (target.h || 60) * 0.5;
  if (target.elemPrime && target.elemPrime.timer > 0 && target.elemPrime.heroId !== incomingHeroId) {
    const pType = target.elemPrime.type;
    target.elemPrime = null;
    audio.sfx('elemental_combo');
    addStylePoints(22, 'elemental');
    engineState.score += 180;
    if (!Array.isArray(engineState.elementalBursts)) engineState.elementalBursts = [];
    if (pType === 'SHOCKED') {
      engineState.elementalBursts.push({ x: target.x, y: ty, maxR: 135, color: '#facc15', label: '⚡ OVERLOAD!', life: 0.45, maxLife: 0.45 });
      spawnPopup(target.x, ty - 48, '⚡ OVERLOAD! +45', '#fde047', 1.24);
      spawnComicBurst(target.x, ty - 28, 'OVERLOAD!', '#facc15');
      for (const e2 of engineState.enemies) {
        if (e2.hp > 0 && Math.hypot(e2.x - target.x, (e2.y - e2.h * 0.5) - ty) <= 135) {
          hitEnemy(e2, 45, target.x, { stun: 0.7, knock: 190, color: '#facc15', verb: 'ZAP!', fromElemental: true, styleTag: 'none' });
          engineState.chainArcs.push({ x1: target.x, y1: ty, x2: e2.x, y2: e2.y - e2.h * 0.5, color: '#fde047', life: 0.25, maxLife: 0.25 });
        }
      }
      if (isBoss && engineState.boss?.hp > 0) {
        damageBoss(45, target.x, ty, '#facc15', { fromElemental: true, skipSubPartCheck: true, styleTag: 'none' });
      }
    } else if (pType === 'MAGMA' || pType === 'STARLIT') {
      engineState.elementalBursts.push({ x: target.x, y: ty, maxR: 150, color: '#f97316', label: '🔥 SOLAR BURST!', life: 0.5, maxLife: 0.5 });
      spawnPopup(target.x, ty - 48, '🔥 SOLAR BURST! +55', '#fb923c', 1.26);
      spawnComicBurst(target.x, ty - 28, 'SOLAR!', '#f97316');
      engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.22);
      for (const e2 of engineState.enemies) {
        if (e2.hp > 0 && Math.hypot(e2.x - target.x, (e2.y - e2.h * 0.5) - ty) <= 150) {
          hitEnemy(e2, 55, target.x, { knock: 340, knockY: -220, kbTimer: 0.4, heavy: true, color: '#f97316', verb: 'BURN!', fromElemental: true, styleTag: 'none' });
        }
      }
      if (isBoss && engineState.boss?.hp > 0) {
        damageBoss(55, target.x, ty, '#f97316', { fromElemental: true, skipSubPartCheck: true, styleTag: 'none' });
      }
    } else {
      engineState.elementalBursts.push({ x: target.x, y: ty, maxR: 180, color: '#38bdf8', label: '🌀 SONIC SHATTER!', life: 0.48, maxLife: 0.48 });
      spawnPopup(target.x, ty - 48, '🌀 SONIC SHATTER! +45', '#67e8f9', 1.24);
      spawnComicBurst(target.x, ty - 28, 'SHATTER!', '#38bdf8');
      for (const pr of engineState.projectiles) {
        if (!pr.friendly && pr.life > 0 && Math.hypot(pr.x - target.x, pr.y - ty) <= 180) {
          pr.life = 0;
          spawnParticles(pr.x, pr.y, '#38bdf8', 5);
        }
      }
      for (const e2 of engineState.enemies) {
        if (e2.hp > 0 && Math.hypot(e2.x - target.x, (e2.y - e2.h * 0.5) - ty) <= 150) {
          if (e2.specialist === 'riot' && e2.shieldHp > 0) shatterRiotShield(e2);
          hitEnemy(e2, 45, target.x, { knock: 260, stun: 0.55, color: '#38bdf8', verb: 'SHATTER!', fromElemental: true, styleTag: 'none' });
        }
      }
      if (isBoss && engineState.boss?.hp > 0) {
        damageBoss(45, target.x, ty, '#38bdf8', { fromElemental: true, skipSubPartCheck: true, styleTag: 'none' });
      }
    }
    return true;
  }
  target.elemPrime = { type: el.type, heroId: incomingHeroId, color: el.color, icon: el.icon, timer: 5.0 };
  return false;
}

function kickWorldProp(kp, dir, srcX = null) {
  if (!kp || !kp.alive || kp.kicked) return false;
  kp.kicked = true;
  kp.kickDir = dir >= 0 ? 1 : -1;
  kp.vx = kp.kickDir * 680;
  kp.vy = -240;
  kp.bounces = 0;
  kp.hitSet = [];
  audio.sfx('prop_kick');
  spawnParticles(kp.x, kp.y - 20, '#facc15', 10);
  spawnPopup(kp.x, kp.y - 54, 'KICK!', '#fde047', 1.05);
  return true;
}

function detonateKickProp(kp) {
  if (!kp || !kp.alive) return;
  kp.alive = false;
  const rad = kp.explodeRadius || 125;
  const dmg = kp.dmg || 70;
  const col = kp.kind === 'kick_boulder' ? '#f97316' : kp.kind === 'kick_battery' ? '#22d3ee' : kp.kind === 'kick_drone' ? '#c084fc' : '#4ade80';
  audio.sfx('krakoom');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.28);
  vibrate(70);
  spawnExplosion(kp.x, kp.y - 20, Math.round(rad * 1.1));
  spawnRing(kp.x, kp.y - 20, rad, col, 0.42);
  spawnParticles(kp.x, kp.y - 20, col, 20);
  spawnComicBurst(kp.x, kp.y - 68, 'BOOM!', col);
  for (const e of engineState.enemies) {
    if (e.hp > 0 && Math.hypot(e.x - kp.x, (e.y - e.h * 0.5) - (kp.y - 20)) <= rad) {
      if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
      hitEnemy(e, dmg, kp.x, { knock: 340, knockY: -240, kbTimer: 0.45, heavy: true, stun: 0.7, color: col, verb: 'BOOM!', styleTag: 'special', stylePts: 14 });
    }
  }
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    const hitSub = tryDamageBossSubPart(boss, kp.x, kp.y - 20, rad * 0.65, dmg, col, { isFinisherMove: true });
    if (!hitSub && Math.hypot(boss.x - kp.x, boss.y - (kp.y - 20)) <= rad + Math.max(boss.w, boss.h) * 0.35) {
      damageBoss(dmg, kp.x, kp.y - 20, col, { isFinisherMove: true, styleTag: 'special', stylePts: 14 });
    }
  }
  for (const h of engineState.hazards) {
    if (!h.destroyed && (h.kind === 'obstacle' || h.destructible || h.kind === 'tesla') && Math.hypot(h.x - kp.x, (h.y - 24) - (kp.y - 20)) <= rad) {
      smashHazard(h, 'BOOM!');
    }
  }
}

function executeDownSlamImpact(p, heroId) {
  p.downSlamActive = false;
  const hId = p.downSlamHero || heroId || engineState.selectedHeroId;
  p.downSlamHero = null;
  const hero = getHeroById(hId);
  const col = hero?.color || '#facc15';
  const labels = {
    cody: '🛡️ SHIELD SURF!',
    megan: '✨ STARLIGHT SPIRAL!',
    shep: '⚡ LIGHTNING DIVE!',
    scooby: '💥 SEISMIC SLAM!',
    brigitte: '🔊 SONIC POUNCE!',
    charlie: '🐾 DIVE TACKLE!'
  };
  const rad = 145;
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.28);
  audio.sfx('krakoom');
  vibrate(70);
  spawnRing(p.x, p.y - 8, rad, col, 0.42);
  spawnParticles(p.x, p.y - 8, col, 22);
  emitDustPuffs(p.x, p.y, 7);
  spawnComicBurst(p.x, p.y - 72, 'SLAM!', col);
  spawnPopup(p.x, p.y - 104, labels[hId] || '💥 DOWN-SLAM!', col, 1.24);
  for (const e of engineState.enemies) {
    if (e.hp > 0 && Math.abs(e.x - p.x) <= rad && Math.abs(e.y - p.y) <= 130) {
      if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
      hitEnemy(e, 55, p.x, { knock: 340, knockY: -360, kbTimer: 0.48, heavy: true, stun: 0.65, color: col, heroId: hId, verb: 'SLAM!', styleTag: 'slam', stylePts: 16 });
    }
  }
  for (const kp of engineState.kickProps) {
    if (kp.alive && !kp.kicked && Math.hypot(kp.x - p.x, kp.y - p.y) <= rad) {
      kickWorldProp(kp, kp.x >= p.x ? 1 : -1, p.x);
    }
  }
  for (const h of engineState.hazards) {
    if (!h.destroyed && (h.kind === 'obstacle' || h.destructible || h.kind === 'tesla') && Math.hypot(h.x - p.x, h.y - p.y) <= rad) {
      smashHazard(h, 'SLAM!');
    }
  }
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    const hitSub = tryDamageBossSubPart(boss, p.x, p.y - 24, rad * 0.55, 55, col, { heroId: hId, styleTag: 'slam', stylePts: 16 });
    if (!hitSub && Math.abs(boss.x - p.x) <= rad + 55 && Math.abs(boss.y - p.y) <= 160) {
      damageBoss(55, p.x, p.y - 24, col, { heroId: hId, isFinisherMove: true, styleTag: 'slam', stylePts: 16 });
    }
  }
}

function getSetPieceGravityMult(x) {
  if (!Array.isArray(engineState.setPieces)) return 1.0;
  for (const sp of engineState.setPieces) {
    if (sp.kind === 'low_grav_pocket' && x >= sp.xStart && x <= sp.xEnd) {
      return sp.gravMult || 0.44;
    }
  }
  return 1.0;
}

// Smashable obstacles (barricades, crates, exploding cars) & destructible Tesla turrets
function smashHazard(h, verb = 'SMASH!') {
  if (!h || h.destroyed) return false;
  h.destroyed = true;
  h.hp = 0;
  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
  const hy = (h.y || 0) - (h.h || 40) * 0.5;

  if (h.propKind === 'car') {
    const pts = Math.round(200 * (diff.scoreMult || 1));
    engineState.score += pts;
    engineState.hitStop = Math.max(engineState.hitStop, 0.055);
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.42);
    vibrate(95);
    audio.sfx('car_boom');
    spawnExplosion(h.x, hy, 170);
    emitScorchMark(h.x, h.y, 68);
    spawnRing(h.x, hy, 210, '#f97316', 0.48);
    spawnParticles(h.x, hy, '#fb923c', 26);
    spawnParticles(h.x, hy, '#fde047', 14);
    spawnComicBurst(h.x, hy - 34, 'BOOM!', '#f97316');
    spawnPopup(h.x, hy - 68, `CAR BOOM! +${pts}`, '#fb923c', 1.2);
    addStylePoints(20, 'car_boom');
    // 75 blast damage to all nearby enemies & boss!
    let carHitAny = false;
    engineState.enemies.forEach(e => {
      if (e.hp > 0 && Math.abs(e.x - h.x) < 220 && Math.abs(e.y - h.y) < 180) {
        if (hitEnemy(e, 75, h.x, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 0.7, heavy: true, color: '#f97316', verb: 'BOOM!', styleTag: 'none' })) {
          carHitAny = true;
        }
      }
    });
    const boss = engineState.boss;
    if (boss && boss.hp > 0 && Math.hypot(boss.x - h.x, boss.y - hy) < 250) {
      if (damageBoss(75, boss.x, boss.y, '#f97316', { styleTag: 'none' })) {
        carHitAny = true;
      }
    }
    if (carHitAny) awardAchievement('car_boom');
    // Chain-detonate adjacent destructible props within 175px!
    engineState.hazards.forEach(other => {
      if (other !== h && !other.destroyed && other.destructible && Math.abs(other.x - h.x) < 175) {
        smashHazard(other, 'CHAIN BOOM!');
      }
    });
    return true;
  }

  const pts = Math.round(100 * (diff.scoreMult || 1));
  engineState.score += pts;
  engineState.hitStop = Math.max(engineState.hitStop, 0.04);
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.18);
  spawnExplosion(h.x, hy, 104);
  spawnComicBurst(h.x, hy - 22, h.propKind === 'crate' ? 'CRACK!' : 'BASH!', '#facc15');
  spawnPopup(h.x, (h.y || 0) - (h.h || 40) - 16, `${verb} +${pts}`, '#facc15', 1.05);
  audio.sfx('hit');

  // Crates drop a bonus energy cell or medkit orb!
  if (h.propKind === 'crate') {
    const needHeal = player.hp < player.maxHp * 0.75 || (player2.active && !player2.downed && player2.hp < player2.maxHp * 0.75);
    engineState.pickups.push({
      x: h.x,
      y: h.y,
      baseY: h.y,
      bobAmp: 0,
      bobSpeed: 0,
      bobPhase: 0,
      w: 42,
      h: 36,
      kind: needHeal ? 'medkit' : 'cell',
      collected: false
    });
  }
  return true;
}

function damageHazard(h, dmg, hitX, hitY) {
  if (!h || h.destroyed) return false;
  if (h.hp === undefined) h.hp = h.kind === 'tesla' ? 90 : h.propKind === 'car' ? 55 : 40;
  if (h.maxHp === undefined) h.maxHp = h.hp;
  h.hp -= dmg;
  h.hitFlash = 0.12;
  spawnParticles(hitX, hitY, h.kind === 'tesla' ? '#22d3ee' : '#fbbf24', 6);
  if (h.hp <= 0) {
    smashHazard(h, h.kind === 'tesla' ? 'SHORT-CIRCUIT!' : h.propKind === 'crate' ? 'CRACK!' : 'SMASH!');
  }
  return true;
}

function startDashFor(p, duration, speed, kind) {
  p.dashTimer = duration;
  p.dashVx = p.facing * speed;
  p.dashKind = kind;
}

function spawnFinisherShatter(boss) {
  if (!boss) return null;
  const cx = boss.x;
  const cy = boss.y + (boss.yOffset || 0);
  const bw = boss.w || 180;
  const bh = boss.h || 120;
  const cracks = [];
  for (let i = 0; i < 8; i++) {
    const baseAng = (i * Math.PI * 2) / 8 + (i % 2 === 0 ? 0.12 : -0.14);
    const len = Math.max(bw, bh) * (0.72 + (i % 3) * 0.22);
    cracks.push({
      ang: baseAng,
      len,
      midBend: (i % 2 === 0 ? 1 : -1) * (16 + (i % 3) * 8)
    });
  }
  const shards = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6 + 0.35;
    shards.push({
      ang,
      spd: 140 + (i % 3) * 65,
      rot: ang,
      vrot: (i % 2 === 0 ? 1 : -1) * (4.5 + i * 0.6),
      w: 26 + (i % 3) * 10,
      h: 18 + (i % 2) * 10,
      color: i % 2 === 0 ? '#fde047' : '#f97316'
    });
  }
  engineState.finisherShatter = {
    x: cx,
    y: cy,
    w: bw,
    h: bh,
    timer: 1.05,
    duration: 1.05,
    elapsed: 0,
    beat: 1,
    cracks,
    shards
  };
  // Beat 1 immediate comic shatter burst
  spawnExplosion(cx, cy, 175);
  spawnRing(cx, cy, 185, '#fde047', 0.45);
  spawnParticles(cx, cy, '#fde047', 26);
  spawnComicBurst(cx, cy - 42, 'FINAL STRIKE!!', '#fde047');
  return engineState.finisherShatter;
}

function updateFinisherShatter(rawDt) {
  const sh = engineState.finisherShatter;
  if (!sh) return;
  sh.timer -= rawDt;
  sh.elapsed += rawDt;
  if (sh.beat === 1 && sh.elapsed >= 0.22) {
    sh.beat = 2;
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.36);
    audio.sfx('hit');
    spawnExplosion(sh.x - sh.w * 0.32, sh.y - sh.h * 0.22, 138);
    spawnExplosion(sh.x + sh.w * 0.34, sh.y + sh.h * 0.18, 132);
    spawnRing(sh.x, sh.y, 210, '#facc15', 0.42);
    spawnParticles(sh.x, sh.y, '#f97316', 24);
  } else if (sh.beat === 2 && sh.elapsed >= 0.48) {
    sh.beat = 3;
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.5);
    audio.sfx('krakoom');
    spawnExplosion(sh.x, sh.y, 225);
    spawnExplosion(sh.x - sh.w * 0.38, sh.y + sh.h * 0.24, 150);
    spawnExplosion(sh.x + sh.w * 0.38, sh.y - sh.h * 0.28, 150);
    spawnRing(sh.x, sh.y, 265, '#fde047', 0.55);
    spawnParticles(sh.x, sh.y, '#fde047', 34);
    spawnComicBurst(sh.x, sh.y - 16, 'SHATTER!!', '#f97316');
  }
  if (sh.timer <= 0) {
    engineState.finisherShatter = null;
  }
}

export function damageBoss(dmg, hitX, hitY, color = '#38bdf8', opts = {}) {
  const boss = engineState.boss;
  if (!boss || boss.hp <= 0) return false;
  if (boss.shielded && !opts.bypassShield) {
    spawnParticles(hitX, hitY, '#22d3ee', 10);
    spawnPopup(hitX, hitY - 24, 'SHIELDED!', '#22d3ee', 0.95);
    audio.sfx('page');
    return false;
  }
  if (!opts.fromAssist) {
    player.lastCombatHitTime = engineState.levelElapsed;
  }

  const glassMult = hasMutator('glass_cannon') ? 2.0 : 1.0;
  const bossSlayerMult = engineState.badgeBonuses?.bossDmgMult || 1.0;
  const lv10FinisherMult =
    (opts.isFinisherMove || opts.fromUltimate) && getSafeHeroMastery(engineState.selectedHeroId)?.level >= 10
      ? 1.2
      : 1.0;
  const armorBreakMult = boss.armorBroken && !opts.skipArmorMult ? 2.0 : 1.0;
  const scaledDmg = Math.max(1, Math.round(dmg * glassMult * bossSlayerMult * lv10FinisherMult * armorBreakMult));
  if (boss.armorBroken && !opts.skipArmorMult) {
    spawnPopup(hitX + (Math.random() - 0.5) * 20, hitY - 30, `CRIT! -${scaledDmg}`, '#fde047', 1.04);
    spawnParticles(hitX, hitY, '#fde047', 6);
  }
  const elemHeroId = opts.heroId || (opts.fromAssist ? null : engineState.selectedHeroId);
  if (!opts.fromElemental && elemHeroId && HERO_ELEMENTS[elemHeroId]) {
    triggerElementalSynergy(boss, elemHeroId, true);
  }
  const finisherThreshold = Math.max(18, boss.maxHp * 0.05);
  const nextHp = Math.max(0, boss.hp - scaledDmg);
  let triggeredFinalStrike = false;

  if (!boss.finisherWindowActive && !boss.finisherDone && nextHp <= finisherThreshold) {
    // Wave 6 (#3): Enter Interactive Boss Finisher ("Final Strike" Slow-Mo Window!)
    boss.hp = Math.max(1, nextHp);
    boss.finisherWindowActive = true;
    boss.shielded = false;
    boss.hitFlash = 0.16;
    engineState.finisherSlowMo = 0.95;
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.25);
    audio.sfx('finisher_slowmo');
    vibrate(65);
    if (opts.styleTag !== 'none') {
      addStylePoints(opts.stylePts ?? 5, opts.styleTag || 'shot');
    }
    spawnRing(boss.x, boss.y, Math.max(boss.w || 180, boss.h || 120) * 0.95, '#facc15', 0.55);
    spawnParticles(hitX, hitY, '#fde047', 18);
    spawnPopup(boss.x, boss.y - (boss.h || 120) * 0.65, '⚡ FINISH IT!', '#fde047', 1.35);
    return true;
  }

  if (
    boss.finisherWindowActive &&
    !boss.finisherDone &&
    ((engineState.finisherSlowMo > 0 && opts.isFinisherMove) || nextHp <= 0)
  ) {
    // Wave 6 (#3): Execute FINAL STRIKE!! Slow-Mo Shatter!
    boss.finisherDone = true;
    boss.finisherWindowActive = false;
    engineState.finisherSlowMo = 0;
    boss.hp = 0;
    boss.hitFlash = 0.18;
    triggeredFinalStrike = true;
  } else {
    boss.hp = nextHp;
    boss.hitFlash = 0.14;
    // Physical hit recoil impulse on animated bosses (Saga 1 Mothership, Saga 2 Mega-Tremor, Saga 3 AI Core, Saga 4 Rift Overlord)
    if (boss.saga === 1 || boss.saga === 2 || boss.saga === 3 || boss.saga === 4) {
      const pushDir = hitX <= boss.x ? 1 : -1;
      const heavyHit = scaledDmg >= 35 || Boolean(opts.isFinisherMove);
      boss.vx = (boss.vx || 0) + pushDir * (heavyHit ? 165 : 68);
      boss.vy = (boss.vy || 0) - (heavyHit ? 58 : 22);
      boss.recoilTimer = Math.max(boss.recoilTimer || 0, heavyHit ? 0.2 : 0.1);
    }
    if (opts.styleTag !== 'none') {
      addStylePoints(opts.stylePts ?? 5, opts.styleTag || 'shot');
    }
  }

  spawnParticles(hitX, hitY, color, 12);
  if (boss.hp <= 0) {
    if (triggeredFinalStrike) {
      const activeHero = getHeroById(engineState.selectedHeroId);
      addStylePoints(40, 'finisher');
      engineState.score += 1000;
      triggerComicCutIn({
        speakerId: engineState.selectedHeroId,
        title: '💥 FINAL STRIKE!!',
        subtitle: `${String(boss.name || 'BOSS').toUpperCase()} SHATTERED! +1000`,
        color: activeHero?.color || '#facc15',
        accent: '#fde047',
        duration: 0.92,
        priority: 'finisher'
      });
      spawnFinisherShatter(boss);
      spawnPopup(boss.x, boss.y - 98, '💥 FINAL STRIKE! +1000 STYLE!', '#fde047', 1.32);
    }
    const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
    const pts = Math.round(1200 * (diff.scoreMult || 1));
    engineState.score += pts;
    engineState.hitStop = 0.075;
    engineState.shakeTimer = 0.55;
    vibrate(140);
    audio.sfx('krakoom');
    const cfg = getActiveCfg();
    if (!cfg.isBossRush && engineState.mode !== 'campaign' && engineState.mode !== 'custom') {
      audio.setBossMusicMode?.(false);
    }
    if (!boss.defeatLogged) {
      boss.defeatLogged = true;
      try {
        const bId = getBestiaryIdForBoss(cfg.saga);
        if (bId) recordBestiaryEncounter(bId, true);
      } catch (_) {}
    }
    const burstSpec = cfg.lv === 20 ? SPRITE_MAP[4].dawnBurst : null;
    spawnExplosion(boss.x, boss.y, 210, burstSpec);
    spawnExplosion(boss.x - 45, boss.y - 25, 130);
    spawnExplosion(boss.x + 45, boss.y + 15, 130);
    spawnComicBurst(boss.x, boss.y - 30, boss.isEx ? '👑 EX KRA-KOOM!' : 'KRA-KOOM!', boss.isEx ? '#facc15' : '#4ade80');
    spawnPopup(boss.x, boss.y - 58, `${boss.isEx ? '👑 EX BOSS DEFEATED!' : 'BOSS DEFEATED!'} +${pts}`, boss.isEx ? '#facc15' : '#4ade80', 1.35);
    awardHeroXp(engineState.selectedHeroId, 180);

    if (boss.isEx && cfg.lv) {
      saveProgress({ exBossClears: { [String(cfg.lv)]: true } });
    }

    // #1 Shatter Boss Arena Exit Barrier with particles & green unlock flash!
    engineState.bossBarrierShattered = true;
    engineState.barrierFlashTimer = 0.85;
    const barrierX = cfg.length - 12;
    const gY = engineState.groundY || 540;
    spawnExplosion(barrierX, gY - 120, 145);
    spawnParticles(barrierX, gY - 110, '#f43f5e', 24);
    spawnParticles(barrierX, gY - 110, '#4ade80', 22);
    spawnRing(barrierX, gY - 110, 160, '#4ade80', 0.5);
    if (!cfg.isBossRush) {
      spawnPopup(barrierX - 40, gY - 170, '🔓 EXIT UNLOCKED!', '#4ade80', 1.25);
      // #8 Start Boss-Kill Squad Celebration immediately on Campaign / Custom boss defeat!
      if (engineState.mode === 'campaign' || engineState.mode === 'custom') {
        finishCampaignOrCustomLevel(cfg, true);
      }
    } else {
      const nextIdx = engineState.bossRushIndex + 1;
      spawnPopup(
        boss.x,
        boss.y - 95,
        nextIdx < 4 ? `BOSS ${nextIdx}/4 CLEARED!` : '👑 BOSS RUSH CHAMPION!',
        '#facc15',
        1.35
      );
      if (nextIdx < 4) {
        engineState.bossRushAdvanceTimer = 1.7;
      } else {
        // Boss Rush 4/4 Complete -> trigger Boss-Kill Squad Celebration!
        const save = loadProgress();
        const prevBest = save.bossRushBestTime;
        const bestTime = prevBest === null || prevBest === undefined ? engineState.bossRushTimer : Math.min(prevBest, engineState.bossRushTimer);
        saveProgress({
          bestScore: Math.max(save.bestScore || 0, engineState.score),
          bossRushBestTime: Number(bestTime.toFixed(2)),
          ...(boss.isEx || engineState.settings.exBossMode ? { exBossClears: { [String(cfg.lv)]: true, boss_rush: true } } : {})
        });
        awardAchievement('boss_rush_win');
        if (engineState.bossRushTimer < 180) {
          awardAchievement('boss_rush_fast');
        }
        let bossRushMedal = null;
        try {
          bossRushMedal = recordBossRushMedal(engineState.bossRushTimer);
        } catch (_) {}
        recordProfileLeaderboard('boss_rush', {
          score: engineState.score,
          timeSec: engineState.bossRushTimer
        });
        const summary = buildRunSummary(cfg, { stars: 3, isGameWin: true, bossRushMedal });
        startVictorySequence({
          isBossKill: true,
          summary,
          onFinish: () => {
            if (typeof uiCallbacks.onLevelComplete === 'function') {
              engineState.gameState = 'paused';
              audio.setPaused(false);
              uiCallbacks.onLevelComplete(summary);
            } else {
              returnToMenu();
            }
          }
        });
      }
    }
  }
  return true;
}

function buildRunSummary(cfg, extra = {}) {
  const nextCfg =
    engineState.mode === 'campaign' && engineState.currentLevelIdx + 1 < LEVEL_CONFIGS.length
      ? LEVEL_CONFIGS[engineState.currentLevelIdx + 1]
      : null;
  return {
    lv: cfg.lv,
    name: cfg.name,
    saga: cfg.saga,
    nextLv: nextCfg ? nextCfg.lv : null,
    nextSaga: nextCfg ? nextCfg.saga : null,
    isSagaEnd: Boolean(nextCfg && nextCfg.saga !== cfg.saga),
    score: engineState.score,
    levelScore: engineState.score - engineState.levelStartScore,
    stars: extra.stars ?? 0,
    timeSec: engineState.mode === 'boss_rush' ? engineState.bossRushTimer : engineState.levelElapsed,
    maxCombo: engineState.maxCombo,
    maxStyleRank: engineState.maxStyleRank || null,
    damageTaken: Math.round(engineState.damageTaken),
    collectiblesFound: engineState.collectiblesFound,
    rescuesFound: engineState.rescuesFound || 0,
    rescuesTotal: engineState.rescuesTotal || 0,
    miniBossesDefeated: engineState.miniBossesDefeated || 0,
    isExBoss: Boolean(engineState.boss?.isEx),
    mode: engineState.mode,
    difficulty: engineState.difficulty?.id || 'family',
    bossRushTime: engineState.bossRushTimer,
    endlessWave: engineState.endlessWave,
    pbDeltaSec: extra.pbDeltaSec !== undefined ? extra.pbDeltaSec : null,
    isNewPb: Boolean(extra.isNewPb),
    isGameWin: Boolean(extra.isGameWin),
    // Wave 7 summary fields
    streakCount: extra.streakCount ?? (engineState.streakCount || 0),
    streakMult: extra.streakMult ?? (1 + (engineState.streakCount || 0) * 0.06),
    bonusXp: extra.bonusXp ?? 0,
    dailyCompleted: Boolean(extra.dailyCompleted),
    dailyRewardStars: extra.dailyRewardStars ?? 0,
    diffBonusStar: Boolean(extra.diffBonusStar),
    bossRushMedal: extra.bossRushMedal || null,
    rivalryHeadline: extra.rivalryHeadline || null,
    styleRankId: extra.styleRankId ?? (engineState.maxStyleRank || null)
  };
}

function triggerDefeatSummary() {
  const cfg = getActiveCfg();
  audio.setBossMusicMode?.(false);
  syncAudioDynamicState({ overdrive: false, tension: false, danger: false });
  if (engineState.mode === 'endless') {
    const save = loadProgress();
    saveProgress({
      bestScore: Math.max(save.bestScore || 0, engineState.score),
      endlessBestScore: Math.max(save.endlessBestScore || 0, engineState.score),
      endlessBestWave: Math.max(save.endlessBestWave || 0, engineState.endlessWave)
    });
    recordProfileLeaderboard('endless', {
      score: engineState.score,
      timeSec: engineState.levelElapsed,
      wave: engineState.endlessWave
    });
  } else if (engineState.mode === 'boss_rush') {
    saveProgress({ bestScore: engineState.score });
  }
  const summary = buildRunSummary(cfg, { stars: 0, isGameWin: false });
  if (typeof uiCallbacks.onGameOver === 'function') {
    engineState.gameState = 'paused';
    audio.setPaused(true);
    uiCallbacks.onGameOver(summary);
  } else {
    restartCurrentLevel();
  }
}

function respawnAtActiveCheckpoint() {
  engineState.levelDeaths++;
  const cp = engineState.lastCheckpoint;
  const rx = cp ? cp.x : player.checkpointX;
  const ry = cp ? cp.y : player.checkpointY;
  const label = cp ? 'FLAG RESPAWN!' : 'CHECKPOINT RESPAWN!';

  player.downed = false;
  player.hp = Math.max(1, Math.round(player.maxHp * 0.6));
  player.x = rx;
  player.y = ry - 10;
  player.vx = 0;
  player.vy = 0;
  player.knockTimer = 0;
  player.dashTimer = 0;
  player.poundPending = false;
  player.invuln = 2.2;
  player.charging = false;
  player.chargeTime = 0;
  player.chargeReadyPlayed = false;

  if (player2.active) {
    player2.downed = false;
    player2.hp = Math.max(1, Math.round(player2.maxHp * 0.6));
    player2.x = Math.max(40, rx - 52);
    player2.y = ry - 10;
    player2.vx = 0;
    player2.vy = 0;
    player2.knockTimer = 0;
    player2.dashTimer = 0;
    player2.poundPending = false;
    player2.invuln = 2.2;
  }

  audio.sfx('revive');
  // Never respawn inside or behind a Pyroclastic Flow / Megatsunami chaser!
  if (getActiveCfg().chaser) {
    engineState.chaserX = Math.min(engineState.chaserX, rx - 360);
  }
  // Wave 8 #10: Reset collapsing bridge set-pieces so player can never soft-lock!
  if (Array.isArray(engineState.setPieces)) {
    for (const sp of engineState.setPieces) {
      if (sp.kind === 'collapsing_bridge') {
        sp.triggered = false;
        sp.crumbleX = sp.xStart;
      }
    }
  }
  for (const pl of engineState.platforms) {
    if (pl.isCollapseStrip) {
      pl.fallen = false;
      pl.crumbleTimer = 0;
      pl.collapseAge = 0;
      if (pl.baseY !== undefined) pl.y = pl.baseY;
    }
  }
  spawnRing(rx, ry - 34, 90, '#f59e0b', 0.45);
  spawnParticles(rx, ry - 34, '#fde047', 16);
  spawnPopup(rx, ry - 84, label, '#f59e0b', 1.15);
}

export function damagePlayer(amt, srcX = null, target = player, opts = {}) {
  const isP2 = target === player2;
  if (isP2 && !player2.active) return;
  if (target.downed || target.invuln > 0 || (!isP2 && player.odActive) || engineState.ultimate || engineState.victorySeq) return;

  // Wave 7 Barrier Shield (Shield Treat charm, Camp Boss Intro Shield, Endless Aegis Bubble)
  if ((target.barrierHits || 0) > 0) {
    target.barrierHits--;
    target.invuln = 0.85;
    audio.sfx('shield_clang');
    spawnRing(target.x, target.y - 40, 74, '#38bdf8', 0.36);
    spawnParticles(target.x, target.y - 40, '#bae6fd', 14);
    spawnPopup(target.x, target.y - 88, '🛡️ BARRIER BLOCKED!', '#38bdf8', 1.1);
    uiCallbacks.onHudUpdate();
    return;
  }

  // #6 Rideable Vehicle Armor: absorbs 2 hits before ejecting the hero safely!
  if (target.vehicle && target.vehicle.hp > 0) {
    target.vehicle.hp--;
    target.invuln = 0.95;
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.24);
    vibrate(45);
    audio.sfx('hit');
    if (target.vehicle.hp > 0) {
      spawnParticles(target.x, target.y - 34, '#facc15', 16);
      spawnRing(target.x, target.y - 34, 64, '#facc15', 0.32);
      spawnPopup(target.x, target.y - 96, `🛡️ ARMOR HIT! (${target.vehicle.hp} LEFT)`, '#facc15', 1.05);
    } else {
      spawnExplosion(target.x, target.y - 28, 130);
      spawnParticles(target.x, target.y - 34, '#fb923c', 24);
      spawnPopup(target.x, target.y - 100, '💨 VEHICLE EJECT!', '#fb923c', 1.15);
      target.vehicle = null;
      target.vy = -440;
      target.grounded = false;
      target.invuln = 1.45;
    }
    uiCallbacks.onHudUpdate();
    return;
  }

  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
  const heroId = isP2 ? target.heroId : engineState.selectedHeroId;
  const rolePerk = getHeroRolePerk(heroId);
  const glassMult = hasMutator('glass_cannon') ? 2.0 : 1.0;
  const hazMult = opts.isHazard ? (engineState.badgeBonuses?.hazardDmgMult || 1.0) : 1.0;
  let frontMult = 1.0;
  if (opts.isProjectile && rolePerk.frontDmgMult < 1.0 && srcX !== null) {
    const facingFromSrc = (srcX - target.x) * (target.facing || 1) >= 0;
    if (facingFromSrc) frontMult = rolePerk.frontDmgMult;
  }
  const scaledAmt = Math.max(1, Math.round(amt * (diff.enemyDmgMult || 1) * glassMult * hazMult * frontMult));

  target.hp = Math.max(0, target.hp - scaledAmt);
  target.invuln = 1.05;
  target.hurtTimer = 0.55;
  engineState.damageTaken += scaledAmt;
  applyStyleDamagePenalty();
  if (!isP2) {
    engineState.combo = 0;
    engineState.comboTimer = 0;
  }
  engineState.shakeTimer = 0.25;

  const dir = srcX !== null && Number.isFinite(srcX) ? (target.x >= srcX ? 1 : -1) : -target.facing;
  const kbScale = Math.max(0.25, 1 - (rolePerk.knockResist || 0)); // Scooby 55% knockback resistance!
  target.knockTimer = 0.16 * kbScale;
  target.knockVx = dir * 260 * kbScale;
  target.dashTimer = 0;
  if (target.grounded) {
    target.vy = -230 * kbScale;
    target.grounded = false;
  }
  vibrate(35);
  audio.sfx('hit');
  spawnParticles(target.x, target.y - 34, '#ef4444', 12);
  spawnPopup(target.x, target.y - 68, `-${scaledAmt}`, '#f87171', 0.95);

  if (target.hp <= 0) {
    // Wave 7 Bone Charm: Revive Collar (1 lethal hit save at 15 HP)
    if (!isP2 && engineState.charmEffects?.reviveCollar && !engineState.reviveCollarUsed) {
      engineState.reviveCollarUsed = true;
      target.hp = Math.max(15, engineState.charmEffects.reviveHp || 15);
      target.invuln = 2.0;
      audio.sfx('revive');
      spawnRing(target.x, target.y - 38, 108, '#facc15', 0.52);
      spawnParticles(target.x, target.y - 38, '#fde047', 22);
      spawnPopup(target.x, target.y - 98, '🦴 REVIVE COLLAR!', '#fde047', 1.25);
      uiCallbacks.onHudUpdate();
      return;
    }
    // Wave 7 Balance #10: Story/Kid Mode 1 free auto-revive per stage at 50% HP
    if (!isP2 && diff.id === 'kid' && !engineState.kidAutoReviveUsed) {
      engineState.kidAutoReviveUsed = true;
      target.hp = Math.max(1, Math.round(target.maxHp * 0.5));
      target.invuln = 2.2;
      audio.sfx('revive');
      spawnRing(target.x, target.y - 38, 108, '#4ade80', 0.52);
      spawnParticles(target.x, target.y - 38, '#86efac', 22);
      spawnPopup(target.x, target.y - 98, '🛡️ STORY REVIVE!', '#4ade80', 1.25);
      uiCallbacks.onHudUpdate();
      return;
    }
    // 2P Co-Op Downed / Revive check!
    if (engineState.settings.coopEnabled && player2.active) {
      const other = isP2 ? player : player2;
      if (!other.downed && other.hp > 0) {
        target.downed = true;
        target.hp = 0;
        target.vx = 0;
        target.knockTimer = 0;
        spawnRing(target.x, target.y - 26, 72, '#f43f5e', 0.45);
        spawnPopup(target.x, target.y - 82, isP2 ? 'P2 DOWN! REVIVE!' : 'P1 DOWN! REVIVE!', '#f43f5e', 1.15);
        uiCallbacks.onHudUpdate();
        return;
      }
    }

    // Both downed or Solo defeat:
    if (engineState.mode === 'boss_rush' || engineState.mode === 'endless') {
      triggerDefeatSummary();
      uiCallbacks.onHudUpdate();
      return;
    }

    // Campaign mode: True Checkpoint Flag Respawn (#8)
    if (engineState.settings.checkpointRespawn !== false) {
      respawnAtActiveCheckpoint();
    } else {
      triggerDefeatSummary();
    }
  }
  uiCallbacks.onHudUpdate();
}

function tryConsumeJumpFor(p, heroId) {
  if (p.downed || p.jumpBuffer <= 0) return false;
  const hero = getHeroById(heroId);
  const mastery = hero.id === 'megan' ? getSafeHeroMastery('megan') : null;
  const hasTripleAir = Boolean(mastery?.passiveUnlocked);
  const maxJumps = hero.id === 'megan' ? (hasTripleAir ? 4 : 2) : 1;
  const canGroundJump = (p.grounded || p.coyoteTimer > 0) && p.jumps === 0;
  const hasBonusAir = (p.bonusAirJumps || 0) > 0;
  const canAirJump =
    !p.grounded &&
    !canGroundJump &&
    (hasBonusAir || ((p.jumpsLeft ?? 0) > 0 && p.jumps < maxJumps));
  if (!canGroundJump && !canAirJump) return false;

  const vehJumpMult =
    p.vehicle?.type === 'raft' ? 1.22 :
    p.vehicle?.type === 'skiff' ? 1.12 :
    p.vehicle?.type === 'suv' ? 1.04 : 1.0;
  p.vy = -hero.jump * vehJumpMult;
  p.grounded = false;
  p.coyoteTimer = 0;
  if (canGroundJump) {
    p.jumps = 1;
    p.bonusAirJumps = 0;
    if (hero.id === 'megan') p.jumpsLeft = hasTripleAir ? 3 : 1;
  } else {
    if (hasBonusAir && !((p.jumpsLeft ?? 0) > 0 && p.jumps < maxJumps)) {
      p.bonusAirJumps = Math.max(0, (p.bonusAirJumps || 1) - 1);
    } else {
      p.jumps = p.jumps + 1;
      if (hero.id === 'megan') {
        p.jumpsLeft = Math.max(0, (p.jumpsLeft ?? 1) - 1);
        p.swapAirJumpUsed = true;
      }
      if (hasBonusAir) p.bonusAirJumps = Math.max(0, (p.bonusAirJumps || 1) - 1);
    }
  }
  p.jumpBuffer = 0;
  p.jumpCutReady = true;
  p.jumpStretch = 1.0;
  p.landSquash = 0;
  p.skidTimer = 0;
  audio.sfx('jump');
  if (canGroundJump) {
    emitDustPuffs(p.x - 10, p.y, 3, -1);
    emitDustPuffs(p.x + 10, p.y, 3, 1);
  } else if (hasTripleAir && hero.id === 'megan') {
    spawnRing(p.x, p.y - 10, 56, '#f472b6', 0.28);
  }
  spawnParticles(p.x, p.y, canAirJump ? hero.color || '#38bdf8' : '#38bdf8', canAirJump ? 10 : 6);
  return true;
}

export function triggerJump() {
  if (engineState.gameState !== 'playing' || player.downed) return;
  // Wave 8 #7: Jump off zipline cleanly!
  if (player.ziplineRef) {
    player.ziplineRef = null;
    player.ziplineCd = 0.45;
    player.vx = 320;
    player.vy = -440;
    player.grounded = false;
    player.jumps = 1;
    player.jumpStretch = 0.9;
    audio.sfx('jump');
    spawnParticles(player.x, player.y - 36, '#facc15', 10);
    return;
  }
  // Wave 8 #1: Wall-Jump kick diagonally away!
  if (!player.grounded && player.wallSlideDir && (player.wallJumpCd || 0) <= 0) {
    const kickDir = -player.wallSlideDir;
    player.vx = kickDir * 390;
    player.vy = -610;
    player.facing = kickDir;
    player.wallSlideDir = 0;
    player.wallJumpCd = 0.22;
    player.jumps = 1;
    player.jumpCutReady = true;
    player.jumpStretch = 1.0;
    player.landSquash = 0;
    audio.sfx('jump');
    emitDustPuffs(player.x, player.y - 24, 6, kickDir);
    spawnPopup(player.x, player.y - 84, 'WALL KICK!', '#38bdf8', 1.1);
    return;
  }
  player.jumpBuffer = JUMP_BUFFER;
  tryConsumeJumpFor(player, engineState.selectedHeroId);
}

export function releaseJump() {
  keys.up = false;
  if (player.jumpCutReady && player.vy < -200) {
    player.vy *= 0.5;
    player.jumpCutReady = false;
  }
}

export function triggerP2Jump() {
  if (engineState.gameState !== 'playing' || !player2.active || player2.downed) return;
  keys.p2Up = true;
  player2.jumpBuffer = JUMP_BUFFER;
  tryConsumeJumpFor(player2, player2.heroId);
}

export function triggerP2JumpRelease() {
  keys.p2Up = false;
  keys2.up = false;
  if (player2.jumpCutReady && player2.vy < -200) {
    player2.vy *= 0.5;
    player2.jumpCutReady = false;
  }
}

export function swapHero(targetIdOrDir = 1, bypassCooldown = false) {
  if (engineState.gameState !== 'playing' || player.downed) return false;
  if (!bypassCooldown && player.swapCooldown > 0) return false;

  const curIdx = Math.max(0, HEROES.findIndex(h => h.id === engineState.selectedHeroId));
  let nextHero = null;
  if (typeof targetIdOrDir === 'string') {
    nextHero = HEROES.find(h => h.id === targetIdOrDir) || null;
  } else {
    const dir = targetIdOrDir < 0 ? -1 : 1;
    nextHero = HEROES[(curIdx + dir + HEROES.length) % HEROES.length];
  }
  if (!nextHero || nextHero.id === engineState.selectedHeroId) return false;

  // Preserve exact HP percentage across different hero HP pools + upgrade bonus HP (no free HP floor healing)
  const prevHeroId = engineState.selectedHeroId;
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const hpRatio = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
  engineState.selectedHeroId = nextHero.id;
  engineState.heroesUsedThisLevel?.add(nextHero.id);
  const newMaxHp = nextHero.hp + upg.bonusHp;
  player.maxHp = newMaxHp;
  player.hp = Math.max(1, Math.min(newMaxHp, Math.round(hpRatio * newMaxHp)));

  // Keep P2 on a distinct hero if co-op is active
  if (player2.active && player2.heroId === nextHero.id) {
    syncCoopPlayer2(false);
  }

  if (nextHero.id === 'megan') {
    const meganTriple = getSafeHeroMastery('megan').passiveUnlocked;
    if (player.grounded) {
      player.jumpsLeft = meganTriple ? 3 : 1;
    } else if (!player.swapAirJumpUsed) {
      // Allow at most one tactical mid-air save swap to Megan per airtime (resets only on landing)
      player.swapAirJumpUsed = true;
      player.jumps = Math.min(player.jumps, 1);
      player.jumpsLeft = meganTriple ? 2 : 1;
    } else {
      player.jumpsLeft = 0;
    }
  } else {
    player.jumpsLeft = 0;
  }
  player.gliding = false;
  player.charging = false;
  player.chargeTime = 0;
  player.chargeReadyPlayed = false;
  const nextMastery = getSafeHeroMastery(nextHero.id);
  player.swapCooldown = bypassCooldown ? 0 : (nextMastery.level >= 3 ? 0.85 : 1.0); // Mastery Lv 3: -15% swap CD
  player.swapFlashTimer = 0.24;
  player.landSquash = 0.5;

  saveProgress({ selectedHeroId: nextHero.id });

  // #5 Tag-Team Assist Strike: swapping within 3.5s of dealing combat damage triggers outgoing hero's parting burst!
  const didAssist =
    !engineState.bonusRoom &&
    engineState.levelElapsed - (player.lastCombatHitTime ?? -999) <= 3.5 &&
    (player.assistCooldown || 0) <= 0;
  if (didAssist) {
    triggerTagAssistStrike(prevHeroId);
  } else {
    audio.sfx('swap');
  }

  spawnParticles(player.x, player.y - 34, nextHero.color || '#facc15', 14);
  spawnParticles(player.x, player.y - 34, '#ffffff', 8);
  spawnPopup(player.x, player.y - 84, `⇄ ${nextHero.name.toUpperCase()}!`, nextHero.color || '#facc15', 1.12);
  uiCallbacks.onHudUpdate();
  return true;
}

function triggerTagAssistStrike(outgoingHeroId) {
  const outHero = getHeroById(outgoingHeroId);
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const specMult = upg.specialMult || 1;
  const assistBadgeMult = engineState.badgeBonuses?.assistDmgMult || 1.0;
  const dmgMult = (upg.dmgMult || 1) * assistBadgeMult;
  const ax = player.x - player.facing * 24;
  const ay = player.y;
  const dir = player.facing || 1;
  const boss = engineState.boss;

  player.assistCooldown = 2.5;
  engineState.assistStrike = {
    heroId: outgoingHeroId,
    x: ax,
    y: ay,
    facing: dir,
    timer: 0.65,
    duration: 0.65,
    color: outHero.color || '#facc15'
  };

  audio.sfx('assist');
  awardAchievement('tag_assist');
  addStylePoints(22, 'assist');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.16);
  vibrate(40);
  spawnRing(ax, ay - 36, 95, '#facc15', 0.35);
  spawnComicBurst(ax + dir * 24, ay - 104, 'TAG ASSIST!', '#facc15');
  spawnPopup(ax, ay - 134, `🤝 ${outHero.name.toUpperCase()} ASSIST!`, '#fde047', 1.15);

  if (outgoingHeroId === 'cody') {
    // Mini Shield Bash: reflects shots ahead, knocks back enemies & smashes obstacles
    engineState.projectiles.forEach(pr => {
      const ahead = (pr.x - ax) * dir;
      if (!pr.friendly && ahead > -30 && ahead < 185 * specMult && Math.abs(pr.y - (ay - 36)) < 90) {
        pr.friendly = true;
        pr.vx = dir * 700;
        pr.vy *= -0.25;
        pr.color = '#38bdf8';
        pr.accent = '#fef08a';
        pr.dmg = Math.round(52 * dmgMult);
      }
    });
    engineState.enemies.forEach(e => {
      const ahead = (e.x - ax) * dir;
      if (e.hp > 0 && ahead > -25 && ahead < 165 * specMult && Math.abs(e.y - ay) < 120) {
        if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
        hitEnemy(e, Math.round(48 * specMult * dmgMult), ax, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 0.55, heavy: true, color: '#38bdf8', verb: 'ASSIST!', fromAssist: true, styleTag: 'none' });
      }
    });
    engineState.hazards.forEach(h => {
      const ahead = (h.x - ax) * dir;
      if (h.kind === 'rescue_pod' && !h.rescued && ahead > -24 && ahead < 170 * specMult) {
        completeRescuePod(h, player);
        return;
      }
      if (!h.destroyed && h.destructible && ahead > -20 && ahead < 160 * specMult) {
        smashHazard(h, 'ASSIST BASH!');
      }
    });
    if (boss && boss.hp > 0 && Math.abs(boss.x - ax) < 220 * specMult) {
      damageBoss(Math.round(42 * specMult * dmgMult), boss.x, boss.y, '#38bdf8', { fromAssist: true, isFinisherMove: true, styleTag: 'none' });
    }
    spawnRing(ax + dir * 40, ay - 36, 115, '#38bdf8', 0.34);
  } else if (outgoingHeroId === 'megan') {
    // 3-Starburst Fan
    [-0.22, 0, 0.22].forEach(ang => {
      engineState.projectiles.push({
        x: ax + dir * 28,
        y: ay - 52,
        vx: Math.cos(ang) * dir * 740,
        vy: Math.sin(ang) * 740,
        friendly: true,
        fromAssist: true,
        life: 1.3,
        dmg: Math.round(38 * specMult * dmgMult),
        style: 'star',
        color: '#f472b6',
        accent: '#fef08a',
        size: 1.22
      });
    });
    spawnParticles(ax + dir * 28, ay - 52, '#f472b6', 14);
  } else if (outgoingHeroId === 'shep') {
    // High-voltage Lightning Bolt + instant arc zap on nearest foe
    [-6, 8].forEach(dy => {
      engineState.projectiles.push({
        x: ax + dir * 32,
        y: ay - 48 + dy,
        vx: dir * 860,
        vy: 0,
        friendly: true,
        fromAssist: true,
        life: 1.2,
        dmg: Math.round(44 * specMult * dmgMult),
        style: 'lightning',
        color: '#f59e0b',
        accent: '#fef08a',
        size: 1.25
      });
    });
    const nearEnemy = engineState.enemies.find(e => e.hp > 0 && Math.abs(e.x - ax) < 320);
    if (nearEnemy) {
      hitEnemy(nearEnemy, Math.round(40 * specMult * dmgMult), ax, { knock: 260, stun: 0.5, color: '#fde047', verb: 'ZAP!', fromAssist: true, styleTag: 'none' });
      spawnParticles(nearEnemy.x, nearEnemy.y - nearEnemy.h * 0.5, '#fde047', 14);
    } else if (boss && boss.hp > 0 && Math.abs(boss.x - ax) < 420) {
      damageBoss(Math.round(40 * specMult * dmgMult), boss.x, boss.y, '#fde047', { fromAssist: true, isFinisherMove: true, styleTag: 'none' });
    }
  } else if (outgoingHeroId === 'scooby') {
    // Seismic Stun Ring
    const rad = Math.round(215 * specMult);
    spawnRing(ax, ay - 8, rad, '#f59e0b', 0.42);
    spawnParticles(ax, ay - 8, '#fb923c', 18);
    engineState.enemies.forEach(e => {
      if (e.hp > 0 && Math.abs(e.x - ax) < rad && Math.abs(e.y - ay) < 210) {
        hitEnemy(e, Math.round(44 * specMult * dmgMult), ax, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 1.25, heavy: true, color: '#f59e0b', verb: 'QUAKE!', fromAssist: true, styleTag: 'none' });
      }
    });
    if (boss && boss.hp > 0 && Math.abs(boss.x - ax) < 250 * specMult) {
      damageBoss(Math.round(38 * specMult * dmgMult), boss.x, boss.y, '#f59e0b', { fromAssist: true, isFinisherMove: true, styleTag: 'none' });
    }
  } else if (outgoingHeroId === 'brigitte') {
    // Mini Sonic Bark clearing enemy projectiles & stunning foes
    const rad = Math.round(255 * specMult);
    spawnRing(ax, ay - 28, rad, '#fb923c', 0.42);
    spawnRing(ax, ay - 28, Math.round(170 * specMult), '#38bdf8', 0.34);
    engineState.projectiles.forEach(pr => {
      if (!pr.friendly && Math.hypot(pr.x - ax, pr.y - (ay - 28)) < rad) {
        spawnParticles(pr.x, pr.y, '#38bdf8', 6);
        pr.life = 0;
      }
    });
    engineState.enemies.forEach(e => {
      if (e.hp > 0 && Math.hypot(e.x - ax, e.y - e.h * 0.5 - (ay - 28)) < rad) {
        hitEnemy(e, Math.round(32 * specMult * dmgMult), ax, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 0.85, heavy: true, color: '#fb923c', verb: 'ARF!', fromAssist: true, styleTag: 'none' });
      }
    });
  } else if (outgoingHeroId === 'charlie') {
    // Triple Shot + Magnet Pull
    [-0.14, 0, 0.14].forEach(ang => {
      engineState.projectiles.push({
        x: ax + dir * 28,
        y: ay - 34,
        vx: Math.cos(ang) * dir * 760,
        vy: Math.sin(ang) * 760,
        friendly: true,
        fromAssist: true,
        life: 1.25,
        dmg: Math.round(34 * specMult * dmgMult),
        style: 'plasma',
        color: '#10b981',
        accent: '#bbf7d0',
        size: 1.15
      });
    });
    player.magnetTimer = Math.max(player.magnetTimer, 3.0);
    engineState.pickups.forEach(item => {
      if (!item.collected && item.kind !== 'flag' && item.kind !== 'vehicle') {
        const d = Math.hypot(player.x - item.x, player.y - 30 - item.y);
        if (d < 340) {
          item.x += (player.x - item.x) * 0.55;
          item.y += (player.y - 24 - item.y) * 0.55;
          item.baseY = item.y;
          item.bobAmp = 0;
        }
      }
    });
    spawnRing(ax, ay - 30, 150, '#34d399', 0.36);
  }
}

export const swapToHero = id => swapHero(id);
export const cycleHero = (dir = 1) => swapHero(dir);

export function triggerUltimate() {
  if (engineState.gameState !== 'playing') return false;
  if (player.od < 100 || engineState.ultimate) return false;

  player.od = 0;
  player.odActive = true;
  player.odTimer = 5.5;
  player.invuln = Math.max(player.invuln, 2.2);
  if (player2.active) {
    player2.invuln = Math.max(player2.invuln, 2.2);
    if (player2.downed) {
      player2.downed = false;
      player2.hp = Math.max(1, Math.round(player2.maxHp * 0.5));
      spawnPopup(player2.x, player2.y - 76, 'FAMILY REVIVE!', '#4ade80', 1.15);
    }
  }
  engineState.ultimate = {
    timer: 1.8,
    duration: 1.8,
    waveDamaged: false
  };
  syncAudioDynamicState({ overdrive: true });
  audio.sfx('ultimate');
  awardAchievement('overdrive_boom');
  engineState.shakeTimer = 0.65;
  vibrate(140);

  // Immediately vaporize every hostile projectile into golden sparkles!
  engineState.projectiles.forEach(pr => {
    if (!pr.friendly) {
      spawnParticles(pr.x, pr.y, '#fde047', 6);
      pr.life = 0;
    }
  });
  spawnRing(player.x, player.y - 40, 220, '#facc15', 0.5);
  spawnParticles(player.x, player.y - 40, '#fde047', 26);
  spawnComicBurst(player.x, player.y - 108, 'OVERDRIVE!', '#facc15');
  const activeHero = getHeroById(engineState.selectedHeroId);
  triggerComicCutIn({
    speakerId: engineState.selectedHeroId,
    title: 'FAMILY OVERDRIVE!!',
    subtitle: 'ALL 6 HEROES UNITE!',
    color: activeHero.color || '#facc15',
    accent: '#facc15',
    duration: 0.76
  });
  uiCallbacks.onHudUpdate();
  return true;
}

export function getHudSnapshot() {
  const cfg = getActiveCfg();
  let mood = 'normal';
  if (player.odActive || engineState.ultimate) mood = 'overdrive';
  else if (player.hurtTimer > 0) mood = 'hurt';
  else if (player.hp <= player.maxHp * 0.3) mood = 'lowhp';
  else if (engineState.combo >= 3) mood = 'combo';

  let stageText = `SAGA ${cfg.saga} • LV ${cfg.lv}/20`;
  if (engineState.bonusRoom) {
    stageText = `🌀 BONUS RUSH • ${Math.max(0, engineState.bonusRoom.timer).toFixed(1)}s`;
  } else if (engineState.mode === 'boss_rush') {
    const t = engineState.bossRushTimer.toFixed(1);
    stageText = `👑 BOSS RUSH ${engineState.bossRushIndex + 1}/4 • ${t}s`;
  } else if (engineState.mode === 'endless') {
    stageText = `♾️ ENDLESS • WAVE ${engineState.endlessWave}`;
  } else if (engineState.mode === 'custom') {
    stageText = `🧱 ${cfg.name || 'CUSTOM STAGE'}`;
  }

  return {
    heroId: engineState.selectedHeroId,
    hp: Math.ceil(player.hp),
    maxHp: player.maxHp,
    od: player.odActive ? 100 : Math.floor(player.od),
    score: engineState.score,
    stageText,
    mood,
    collectiblesFound: engineState.collectiblesFound,
    rescuesFound: engineState.rescuesFound || 0,
    rescuesTotal: engineState.rescuesTotal || 0,
    miniBossesDefeated: engineState.miniBossesDefeated || 0,
    exBossMode: Boolean(engineState.settings.exBossMode),
    isExBoss: Boolean(engineState.boss?.isEx),
    p2: player2.active
      ? {
          active: true,
          heroId: player2.heroId,
          hp: Math.ceil(player2.hp),
          maxHp: player2.maxHp,
          downed: player2.downed
        }
      : null,
    mode: engineState.mode,
    bossRushTime: engineState.bossRushTimer,
    endlessWave: engineState.endlessWave,
    ultReady: player.od >= 100 && !engineState.ultimate,
    swapCooldown: Math.max(0, player.swapCooldown || 0),
    heroMastery: getSafeHeroMastery(engineState.selectedHeroId),
    style: getStyleSnapshot(),
    // Wave 7 HUD snapshot extensions
    miniObjective: engineState.miniObjective
      ? {
          title: engineState.miniObjective.title,
          kind: engineState.miniObjective.kind,
          remainingSec: Math.max(0, Number((engineState.miniObjective.remainingSec ?? 0).toFixed(1))),
          progress: engineState.miniObjective.progress || 0,
          target: engineState.miniObjective.target || 2,
          completed: Boolean(engineState.miniObjective.completed)
        }
      : null,
    streakCount: engineState.streakCount || 0,
    dailyTitle: engineState.activeCfg?.dailyTitle || null,
    activeMutators: Array.isArray(engineState.activeMutators) ? [...engineState.activeMutators] : [],
    p2NeedsRescue: Boolean(player2.active && Math.abs(player2.x - player.x) > 560),
    activeShieldHits: player.barrierHits || 0,
    // Wave 8 HUD snapshot extensions
    setPieceBanner: engineState.activeSetPieceBanner || null,
    dodgeReady: (player.dodgeCd || 0) <= 0,
    precisionAim: engineState.settings?.precisionAim !== false
  };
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

function triggerAttackFor(p, id) {
  if (engineState.gameState !== 'playing' || p.downed || p.atkTimer > 0) return;
  // Wave 8 #5: Airborne Down-Slam trigger!
  if (p === player && !p.grounded && keys.down && !p.downSlamActive && !p.ziplineRef) {
    p.downSlamActive = true;
    p.downSlamHero = id;
    p.vy = 860;
    p.vx *= 0.35;
    p.atkTimer = 0.24;
    audio.sfx('attack');
    spawnParticles(p.x, p.y - 40, getHeroById(id)?.color || '#facc15', 10);
    return;
  }
  // Wave 8 #8: Close Call empowers next basic shot into a full Charged Shot!
  if (p === player && p.closeCallCharged) {
    p.closeCallCharged = false;
    spawnParticles(p.x, p.y - 44, '#fde047', 12);
    fireChargedShotFor(p, id);
    return;
  }
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const od = p === player && player.odActive;
  const isSkiff = p.vehicle?.type === 'skiff';
  const hasVehicle = Boolean(p.vehicle);
  const endFireMult = engineState.mode === 'endless' ? (engineState.endlessPerks?.fireRateMult || 1.0) : 1.0;
  const baseCd = hasVehicle ? 0.14 : od ? 0.12 : 0.18;
  p.atkTimer = baseCd / Math.max(0.5, (upg.fireRateMult || 1) * endFireMult);
  audio.sfx('attack');

  const dmgMult = upg.dmgMult || 1;
  // Close-range melee cleave
  const reach = {
    x: p.facing > 0 ? p.x : p.x - 108,
    y: p.y - 88,
    w: 108,
    h: 84
  };
  engineState.enemies.forEach(e => {
    if (e.hp > 0 && rectsOverlap(reach, { x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h })) {
      if (e.specialist === 'riot' && e.shieldHp > 0) {
        const flanked = (p.x - e.x) * (e.facing || 1) < 0;
        if (flanked || od) {
          shatterRiotShield(e);
        } else {
          e.shieldHp = Math.max(0, e.shieldHp - 12);
          e.shieldHitFlash = 0.14;
          audio.sfx('shield_clang');
          spawnParticles(e.x + (e.facing || 1) * 28, e.y - e.h * 0.5, '#22d3ee', 10);
          spawnPopup(e.x, e.y - e.h - 10, 'BLOCKED!', '#67e8f9', 0.88);
          if (e.shieldHp <= 0) shatterRiotShield(e);
          return;
        }
      }
      hitEnemy(e, Math.round((od ? 75 : 42) * dmgMult), p.x, { verb: 'SMASH!', knock: 260, knockY: -180, kbTimer: 0.35, heavy: true, canCrit: true });
    }
  });
  engineState.hazards.forEach(h => {
    if (h.kind === 'switch' && !h.triggered && rectsOverlap(reach, { x: h.x - (h.w || 48) * 0.6, y: h.y - (h.h || 56), w: (h.w || 48) * 1.2, h: h.h || 56 })) {
      triggerStageSwitch(h);
      return;
    }
    if (!h.destroyed && (h.destructible || h.kind === 'tesla') && rectsOverlap(reach, { x: h.x - (h.w || 60) * 0.5, y: h.y - (h.h || 54), w: h.w || 60, h: h.h || 54 })) {
      damageHazard(h, Math.round((od ? 60 : 34) * dmgMult), h.x, h.y - 28);
    }
  });
  // Wave 8 #9: Kick nearby world props with close-range attack!
  for (const kp of engineState.kickProps) {
    if (kp.alive && !kp.kicked && Math.hypot(kp.x - p.x, (kp.y - 21) - (p.y - 36)) < 78) {
      kickWorldProp(kp, p.facing || 1, p.x);
    }
  }
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    const meleeDmg = Math.round((od ? 65 : 35) * dmgMult);
    const meleeCx = reach.x + reach.w * 0.5;
    const meleeCy = reach.y + reach.h * 0.5;
    const hitSub = tryDamageBossSubPart(boss, meleeCx, meleeCy, 48, meleeDmg, '#38bdf8', { heroId: id });
    if (!hitSub && rectsOverlap(reach, { x: boss.x - boss.w * 0.5, y: boss.y - boss.h * 0.5, w: boss.w, h: boss.h })) {
      damageBoss(meleeDmg, boss.x, boss.y, '#38bdf8', { heroId: id });
    }
  }

  // Emit fast hero comic projectile on every attack (twin volley in Overdrive or any Vehicle roof-blaster!)
  const spec = isSkiff
    ? { style: 'laser', color: '#22d3ee', accent: '#ecfeff', speed: 840, dmg: 34, size: 1.15 }
    : hasVehicle
    ? { style: 'laser', color: '#facc15', accent: '#fef9c3', speed: 820, dmg: 32, size: 1.12 }
    : getHeroProjectileSpec(id);
  const aimUp = (p === player ? keys.up : (keys.p2Up || keys2.up)) && !p.grounded;
  const aimVec = getPlayerAimVector(p, aimUp);
  if (aimVec.active) {
    p.facing = aimVec.ax >= 0 ? 1 : -1;
  }
  const muzzleX = p.x + p.facing * (hasVehicle ? 48 : 38);
  const muzzleY = p.y - (hasVehicle ? 38 : id === 'charlie' || id === 'brigitte' || id === 'scooby' ? 35 : 54);
  const baseAimAng = aimVec.active ? aimVec.angle : (aimUp ? -0.59 : 0);
  const offsets = od || hasVehicle ? [-0.08, 0.08] : [0];
  const meganStarBonus =
    id === 'megan' && !hasVehicle && getSafeHeroMastery('megan').passiveUnlocked && getSafeHeroMastery('megan').isLv5
      ? 1.1
      : 1;
  const meganAirBonus = id === 'megan' && !p.grounded ? (getHeroRolePerk('megan')?.airFireMult || 1.1) : 1;
  const pierceBonus = engineState.badgeBonuses?.extraPierce || 0;
  offsets.forEach((angOff, i) => {
    const ang = baseAimAng + angOff;
    const dyOff = hasVehicle && !od ? (i === 0 ? -7 : 7) : 0;
    const pvx = aimVec.active ? Math.cos(ang) * spec.speed : Math.cos(ang) * p.facing * spec.speed;
    const pvy = Math.sin(ang) * spec.speed;
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY + dyOff,
      vx: pvx,
      vy: pvy,
      friendly: true,
      heroId: id,
      pierceLeft: pierceBonus > 0 ? pierceBonus : 0,
      hitSet: pierceBonus > 0 ? new Set() : null,
      life: 1.25,
      dmg: Math.round((od ? spec.dmg * 1.4 : spec.dmg) * dmgMult * meganStarBonus * meganAirBonus),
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
      if (!pr.friendly && Math.abs(pr.x - (p.x + p.facing * 42)) < 64 && Math.abs(pr.y - (p.y - 34)) < 56) {
        pr.friendly = true;
        pr.vx = p.facing * 640;
        pr.vy *= -0.35;
        pr.color = '#38bdf8';
        pr.accent = '#fef08a';
        pr.dmg = Math.round(55 * dmgMult);
        spawnParticles(pr.x, pr.y, '#38bdf8', 10);
      }
    });
  }
}

export function triggerAttack() {
  triggerAttackFor(player, engineState.selectedHeroId);
}

/* =========================================================================
   WAVE 3 (#1): HOLD-TO-CHARGE HERO SIGNATURE ATTACKS
   ========================================================================= */
function fireChargedShotFor(p, id) {
  if (engineState.gameState !== 'playing' || p.downed || engineState.victorySeq) return false;
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const lv7ChargeMult = getSafeHeroMastery(id)?.level >= 7 ? 1.25 : 1.0; // Mastery Lv 7: +25% charged shot dmg
  const dmgMult = (upg.dmgMult || 1) * lv7ChargeMult;
  const aimUp = p === player ? keys.up : (keys.p2Up || keys2.up);
  const aimVec = getPlayerAimVector(p, aimUp);
  if (aimVec.active) p.facing = aimVec.ax >= 0 ? 1 : -1;
  const dir = p.facing || 1;
  const aimAng = aimUp ? -0.59 : 0;
  const aimCos = aimVec.active ? Math.abs(aimVec.ax) : Math.cos(aimAng);
  const aimDirCos = aimVec.active ? aimVec.ax : dir * Math.cos(aimAng);
  const aimSin = aimVec.active ? aimVec.ay : Math.sin(aimAng);
  const isDog = id === 'scooby' || id === 'brigitte' || id === 'charlie';
  const muzzleX = p.x + dir * 42;
  const muzzleY = p.y - (isDog ? 36 : 54);
  const chargeSizeBoost = lv7ChargeMult > 1 ? 1.18 : 1.0;

  p.atkTimer = 0.22;
  audio.sfx('charged_shot');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.16);
  vibrate(45);

  if (id === 'cody') {
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: aimDirCos * 740,
      vy: aimSin * 740,
      friendly: true,
      heroId: id,
      charged: true,
      forceCrit: true,
      pierceLeft: 2,
      chargedKind: 'shield_disc',
      bouncesLeft: 3,
      hitSet: new Set(),
      life: 2.0,
      dmg: Math.round(58 * dmgMult),
      style: 'shield_disc',
      color: '#38bdf8',
      accent: '#fef08a',
      size: 1.48 * chargeSizeBoost
    });
    spawnRing(muzzleX, muzzleY, 64, '#38bdf8', 0.28);
    spawnParticles(muzzleX, muzzleY, '#38bdf8', 12);
    spawnPopup(p.x, p.y - 96, '🛡️ SHIELD DISC!', '#38bdf8', 1.08);
  } else if (id === 'megan') {
    const meganM = getSafeHeroMastery('megan');
    const starBonus = meganM.passiveUnlocked && meganM.isLv5 ? 1.1 : 1;
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: aimDirCos * 820,
      vy: aimSin * 820,
      friendly: true,
      heroId: id,
      charged: true,
      forceCrit: true,
      chargedKind: 'star_beam',
      piercing: true,
      hitSet: new Set(),
      hitBoss: false,
      life: 1.5,
      dmg: Math.round(52 * dmgMult * starBonus),
      style: 'star_beam',
      color: '#f472b6',
      accent: '#fef08a',
      size: 1.55 * chargeSizeBoost
    });
    spawnRing(muzzleX, muzzleY, 68, '#f472b6', 0.28);
    spawnParticles(muzzleX, muzzleY, '#f472b6', 14);
    spawnPopup(p.x, p.y - 96, '✨ STARBURST BEAM!', '#f472b6', 1.08);
  } else if (id === 'shep') {
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: aimDirCos * 920,
      vy: aimSin * 920,
      friendly: true,
      heroId: id,
      charged: true,
      forceCrit: true,
      pierceLeft: 2,
      hitSet: new Set(),
      chargedKind: 'chain_bolt',
      life: 1.45,
      dmg: Math.round(54 * dmgMult),
      style: 'chain_bolt',
      color: '#facc15',
      accent: '#fef08a',
      size: 1.48 * chargeSizeBoost
    });
    spawnRing(muzzleX, muzzleY, 64, '#facc15', 0.28);
    spawnParticles(muzzleX, muzzleY, '#fde047', 14);
    spawnPopup(p.x, p.y - 96, '⚡ CHAIN BOLT!', '#facc15', 1.08);
  } else if (id === 'scooby') {
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: aimDirCos * 640,
      vy: aimSin * 640,
      friendly: true,
      heroId: id,
      charged: true,
      forceCrit: true,
      chargedKind: 'shock_bark',
      piercing: true,
      hitSet: new Set(),
      hitBoss: false,
      hitRadius: 56,
      stun: 1.6,
      knock: 460,
      life: 0.95,
      dmg: Math.round(62 * dmgMult),
      style: 'shock_bark',
      color: '#f59e0b',
      accent: '#fef08a',
      size: 1.68 * chargeSizeBoost
    });
    spawnRing(muzzleX, muzzleY, 76, '#f59e0b', 0.32);
    spawnParticles(muzzleX, muzzleY, '#fb923c', 16);
    spawnPopup(p.x, p.y - 96, '🐾 SHOCK-BARK!', '#f59e0b', 1.12);
  } else if (id === 'brigitte') {
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: aimDirCos * 580,
      vy: aimSin * 580,
      friendly: true,
      heroId: id,
      charged: true,
      forceCrit: true,
      chargedKind: 'echo_ring',
      piercing: true,
      clearsEnemyProj: true,
      curRadius: 34,
      hitSet: new Set(),
      hitBoss: false,
      life: 1.35,
      dmg: Math.round(48 * dmgMult),
      style: 'echo_ring',
      color: '#fb923c',
      accent: '#fef08a',
      size: 1.5 * chargeSizeBoost
    });
    spawnRing(muzzleX, muzzleY, 74, '#fb923c', 0.34);
    spawnParticles(muzzleX, muzzleY, '#fb923c', 14);
    spawnPopup(p.x, p.y - 96, '🔊 ECHO WAVE!', '#fb923c', 1.08);
  } else {
    // Charlie Homing Tracker Dart
    engineState.projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: aimDirCos * 700,
      vy: aimSin * 700,
      friendly: true,
      heroId: id,
      charged: true,
      forceCrit: true,
      pierceLeft: 2,
      hitSet: new Set(),
      chargedKind: 'homing_dart',
      homing: true,
      speed: 700,
      life: 2.0,
      dmg: Math.round(55 * dmgMult),
      style: 'homing_dart',
      color: '#10b981',
      accent: '#bbf7d0',
      size: 1.4 * chargeSizeBoost
    });
    spawnRing(muzzleX, muzzleY, 64, '#10b981', 0.28);
    spawnParticles(muzzleX, muzzleY, '#34d399', 14);
    spawnPopup(p.x, p.y - 96, '🎯 HOMING DART!', '#34d399', 1.08);
  }
  return true;
}

export function startAttackHold() {
  keys.atk = true;
  if (engineState.gameState !== 'playing' || player.downed || engineState.victorySeq) return;
  if (!player.charging) {
    player.charging = true;
    player.chargeTime = 0;
    player.chargeReadyPlayed = false;
  }
  if (player.atkTimer <= 0) {
    triggerAttackFor(player, engineState.selectedHeroId);
  }
}

export function releaseAttackHold() {
  keys.atk = false;
  const chargeThresh = 0.6 * (engineState.badgeBonuses?.chargeSpeedMult || 1.0);
  const wasCharged = player.charging && player.chargeTime >= chargeThresh;
  player.charging = false;
  player.chargeTime = 0;
  player.chargeReadyPlayed = false;
  if (wasCharged && engineState.gameState === 'playing' && !player.downed && !engineState.victorySeq) {
    fireChargedShotFor(player, engineState.selectedHeroId);
  }
}

export function triggerP2Attack() {
  if (!player2.active) return;
  triggerAttackFor(player2, player2.heroId);
}

/* =========================================================================
   WAVE 7 HELPERS: PERFECT PARRY, HERO OBSTACLES & BOSS ARENA SET-PIECES
   ========================================================================= */
function executePerfectParry(p, pr) {
  if (!pr || pr.friendly) return false;
  const outDir = Math.sign(pr.x - p.x) || p.facing || 1;
  const spd = Math.max(760, Math.hypot(pr.vx || 0, pr.vy || 0) * 1.4);
  const ang = Math.atan2(pr.y - (p.y - 38), pr.x - p.x);
  pr.friendly = true;
  pr.isSpecial = true;
  pr.piercing = true;
  pr.parried = true;
  pr.hitSet = new Set();
  pr.vx = (Math.abs(pr.vx || 0) > 20 ? -Math.sign(pr.vx) : outDir) * spd * Math.max(0.65, Math.abs(Math.cos(ang)));
  pr.vy = Math.sin(ang) * spd * 0.45;
  pr.dmg = Math.round((pr.dmg || 24) * 2.5);
  pr.color = '#fde047';
  pr.accent = '#ffffff';
  pr.life = Math.max(pr.life || 0, 1.5);
  engineState.hitStop = Math.max(engineState.hitStop, 0.06);
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.18);
  const odBonus = 25 + (engineState.badgeBonuses?.parryOdBonus || 0);
  player.od = Math.min(100, player.od + odBonus);
  addStylePoints(24, 'parry');
  audio.sfx('parry');
  spawnRing(pr.x, pr.y, 92, '#fde047', 0.36);
  spawnParticles(pr.x, pr.y, '#fef08a', 16);
  spawnComicBurst(p.x, p.y - 98, 'PARRY!!', '#facc15');
  spawnPopup(p.x, p.y - 122, '⚡ PERFECT PARRY!!', '#fde047', 1.24);
  engineState.parryCount = (engineState.parryCount || 0) + 1;
  try {
    recordBestiaryQuestProgress('parry_pro', 1);
    if (engineState.parryCount >= 5) awardSkinFeatSafe('parry_5');
  } catch (_) {}
  return true;
}

function breachHeroObstacle(h, label = '🚪 BREACHED!') {
  if (!h || h.destroyed) return false;
  h.destroyed = true;
  h.hp = 0;
  audio.sfx('puzzle_break');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.24);
  engineState.hitStop = Math.max(engineState.hitStop, 0.045);
  const hy = h.y - (h.h || 112) * 0.5;
  spawnExplosion(h.x, hy, 128);
  spawnRing(h.x, hy, 118, h.kind === 'sonic_glass' ? '#fbbf24' : '#38bdf8', 0.44);
  spawnParticles(h.x, hy, h.kind === 'sonic_glass' ? '#fef08a' : '#94a3b8', 22);
  spawnComicBurst(h.x, hy - 34, h.kind === 'sonic_glass' ? 'SHATTER!' : 'BREACH!', h.kind === 'sonic_glass' ? '#fbbf24' : '#38bdf8');
  spawnPopup(h.x, hy - 68, label, h.kind === 'sonic_glass' ? '#fde047' : '#7dd3fc', 1.22);
  addStylePoints(20, 'puzzle');
  engineState.score += 300;
  return true;
}

function triggerBossSetPiece(h, actor = player) {
  if (!h || h.destroyed || h.cooldown > 0) return false;
  h.destroyed = true;
  h.respawnTimer = 14.0;
  const boss = engineState.boss;
  const hy = h.y - (h.h || 64) * 0.5;
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.34);
  engineState.hitStop = Math.max(engineState.hitStop, 0.055);
  if (h.kind === 'boss_relay') {
    audio.sfx('chain_emp');
    spawnRing(h.x, hy, 220, '#22d3ee', 0.5);
    spawnParticles(h.x, hy, '#67e8f9', 24);
    spawnPopup(h.x, hy - 74, '⚡ SHIELD SHORTED!', '#67e8f9', 1.28);
    if (boss && boss.hp > 0) {
      boss.shielded = false;
      boss.recoilTimer = 0.5;
      damageBoss(65, boss.x, boss.y, '#22d3ee', { bypassShield: true, styleTag: 'special', stylePts: 22 });
      engineState.chainArcs.push({ x1: h.x, y1: hy, x2: boss.x, y2: boss.y, color: '#22d3ee', life: 0.35, maxLife: 0.35 });
    }
  } else if (h.kind === 'boss_car') {
    audio.sfx('car_boom');
    spawnExplosion(h.x, hy, 185);
    spawnRing(h.x, hy, 210, '#f97316', 0.48);
    spawnParticles(h.x, hy, '#fde047', 26);
    spawnPopup(h.x, hy - 78, '💥 CAR LAUNCHED! -70', '#fb923c', 1.24);
    if (boss && boss.hp > 0) {
      damageBoss(70, boss.x, boss.y, '#f97316', { bypassShield: true, styleTag: 'special', stylePts: 22 });
    }
  } else if (h.kind === 'boss_magma_vent') {
    audio.sfx('krakoom');
    spawnExplosion(h.x, hy - 40, 165);
    spawnRing(h.x, hy - 30, 195, '#fb923c', 0.46);
    spawnParticles(h.x, hy - 20, '#f97316', 26);
    spawnPopup(h.x, hy - 84, '🌋 MAGMA ERUPTION! -70', '#fb923c', 1.24);
    if (boss && boss.hp > 0) {
      damageBoss(70, boss.x, boss.y, '#f97316', { bypassShield: true, styleTag: 'special', stylePts: 22 });
    }
  } else if (h.kind === 'boss_crystal') {
    audio.sfx('puzzle_break');
    spawnRing(h.x, hy, 185, '#c084fc', 0.48);
    spawnParticles(h.x, hy, '#f5d0fe', 24);
    spawnPopup(h.x, hy - 78, '💎 RIFT SHARDS! -75', '#d8b4fe', 1.26);
    if (boss && boss.hp > 0) {
      for (let i = -1; i <= 1; i++) {
        engineState.projectiles.push({
          x: h.x + i * 16,
          y: hy - 24,
          vx: i * 90,
          vy: -360,
          friendly: true,
          homing: true,
          speed: 780,
          dmg: 25,
          life: 1.8,
          style: 'star',
          color: '#c084fc',
          accent: '#f5d0fe',
          size: 1.35
        });
      }
      damageBoss(25, boss.x, boss.y, '#c084fc', { bypassShield: true, styleTag: 'special', stylePts: 20 });
    }
  }
  addStylePoints(22, 'setpiece');
  return true;
}

function triggerSpecialFor(p, id) {
  if (engineState.gameState !== 'playing' || p.downed) return;
  // Wave 8 #5: Airborne Down-Slam trigger on Special too!
  if (p === player && !p.grounded && keys.down && !p.downSlamActive && !p.ziplineRef) {
    p.downSlamActive = true;
    p.downSlamHero = id;
    p.vy = 860;
    p.vx *= 0.35;
    p.specTimer = 0.3;
    audio.sfx('attack');
    spawnParticles(p.x, p.y - 40, getHeroById(id)?.color || '#facc15', 12);
    return;
  }
  // Wave 7 Gameplay #9: Vehicle Turbo Ram!
  if (p.vehicle && p.specTimer <= 0) {
    p.specTimer = 0.55;
    p.turboRamTimer = 0.38;
    p.dashTimer = 0.38;
    p.dashVx = (p.facing || 1) * 640;
    p.dashKind = 'turbo_ram';
    p.invuln = Math.max(p.invuln, 0.48);
    p.hitDuringDash = new Set();
    audio.sfx('krakoom');
    engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.22);
    spawnRing(p.x + (p.facing || 1) * 32, p.y - 32, 92, '#facc15', 0.34);
    spawnParticles(p.x - (p.facing || 1) * 34, p.y - 24, '#f97316', 18);
    spawnComicBurst(p.x, p.y - 84, 'RAM!', '#f97316');
    spawnPopup(p.x, p.y - 108, '🚗 TURBO RAM!', '#fde047', 1.2);
    return;
  }
  const heroMastery = getSafeHeroMastery(id);
  const lv3CdMult = heroMastery.level >= 3 ? 0.85 : 1.0; // Mastery Lv 3: -15% special CD
  const shepDoubleDash = id === 'shep' && heroMastery.passiveUnlocked;
  if (shepDoubleDash) {
    if (p.dashCharges === undefined) p.dashCharges = 2;
    if (p.specTimer > 0 && !(p.dashCharges > 0 && p.dashTimer <= 0.06)) return;
    if (p.dashCharges <= 0 && p.specTimer > 0) return;
  } else if (p.specTimer > 0) {
    return;
  }
  p.specTimer = 0.38 * lv3CdMult;
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const specMult = upg.specialMult || 1;
  const dmgMult = upg.dmgMult || 1;
  const hero = getHeroById(id);
  const boss = engineState.boss;
  const parryDur = 0.22 + (engineState.badgeBonuses?.parryWindowBonus || 0);
  // Wave 7 Comic Badge: Dash Spark leaves electric shock sparks on specials
  if (engineState.badgeBonuses?.dashSpark) {
    spawnParticles(p.x, p.y - 32, '#fde047', 10);
    engineState.enemies.forEach(e => {
      if (e.hp > 0 && Math.hypot(e.x - p.x, (e.y - e.h * 0.5) - (p.y - 34)) < 130) {
        hitEnemy(e, 18, p.x, { color: '#fde047', verb: 'SPARK!', styleTag: 'special', stylePts: 6 });
      }
    });
  }

  if (id === 'cody') {
    // SHIELD BASH: energy-shield charge that reflects fire, grants Perfect Parry & smashes heavy doors!
    const codyLv5Mult = heroMastery.passiveUnlocked && heroMastery.isLv5 ? 1.08 : 1;
    const codyReachPerk = getHeroRolePerk('cody')?.shieldBashReachMult || 1.2;
    const reachDist = Math.round(170 * specMult * codyReachPerk);
    p.parryWindow = Math.max(p.parryWindow || 0, parryDur);
    startDashFor(p, 0.2, 640, 'cody');
    p.invuln = Math.max(p.invuln, 0.25);
    engineState.projectiles.forEach(pr => {
      const ahead = (pr.x - p.x) * p.facing;
      if (!pr.friendly && ahead > -30 && ahead < 190 * specMult * codyReachPerk && Math.abs(pr.y - (p.y - 36)) < 90 * specMult) {
        executePerfectParry(p, pr);
      }
    });
    engineState.hazards.forEach(h => {
      const ahead = (h.x - p.x) * p.facing;
      if (h.kind === 'rescue_pod' && !h.rescued && ahead > -24 && ahead < reachDist) {
        completeRescuePod(h, p);
        return;
      }
      if (h.kind === 'switch' && !h.triggered && ahead > -20 && ahead < reachDist) {
        triggerStageSwitch(h);
        return;
      }
      if (h.kind === 'heavy_door' && !h.destroyed && ahead > -20 && ahead < reachDist) {
        breachHeroObstacle(h, '🚪 BREACHED!');
        return;
      }
      if (h.bossProp && !h.destroyed && ahead > -24 && ahead < reachDist) {
        triggerBossSetPiece(h, p);
        return;
      }
      if ((h.kind === 'obstacle' || h.destructible || h.kind === 'tesla' || h.kind === 'downed_pole') && !h.destroyed && ahead > -20 && ahead < reachDist) {
        smashHazard(h, 'SHIELD BASH!');
      }
    });
    for (const kp of engineState.kickProps) {
      if (kp.alive && !kp.kicked && Math.hypot(kp.x - p.x, (kp.y - 21) - (p.y - 36)) < 96) {
        kickWorldProp(kp, p.facing || 1, p.x);
      }
    }
    engineState.enemies.forEach(e => {
      const ahead = (e.x - p.x) * p.facing;
      if (e.hp > 0 && ahead > -20 && ahead < 140 * specMult && Math.abs(e.y - p.y) < 110) {
        if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
        hitEnemy(e, Math.round(60 * specMult * codyLv5Mult), p.x, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 0.6, heavy: true, canCrit: true, color: '#38bdf8', heroId: id, verb: 'BASH!', styleTag: 'special', stylePts: 16 });
      }
    });
    if (boss && boss.hp > 0) {
      const aheadB = (boss.x - p.x) * p.facing;
      const bDmg = Math.round(52 * specMult * codyLv5Mult);
      const hitSub = tryDamageBossSubPart(boss, p.x + p.facing * 95, p.y - 42, 60, bDmg, '#38bdf8', { heroId: id, isFinisherMove: true, styleTag: 'special', stylePts: 16 });
      if (!hitSub && aheadB > -30 && aheadB < 185 * specMult && Math.abs(boss.y - (p.y - 36)) < 145) {
        damageBoss(bDmg, boss.x, boss.y, '#38bdf8', { heroId: id, isFinisherMove: true, styleTag: 'special', stylePts: 16 });
      }
    }
    spawnRing(p.x + p.facing * 40, p.y - 36, Math.round(90 * specMult), '#38bdf8', 0.3);
    spawnComicBurst(p.x + p.facing * 52, p.y - 68, 'BASH!', '#38bdf8');
  } else if (id === 'megan') {
    // AERO GLIDE: updraft boost + 1.6s auto hover-glide window (extended at Lv 5!)
    p.vy = Math.min(p.vy, p.grounded ? -hero.jump * 0.92 : -520);
    p.grounded = false;
    p.jumps = Math.max(p.jumps, 1);
    const aeroDurMult = heroMastery.passiveUnlocked && heroMastery.isLv5 ? 1.28 : 1;
    p.aeroTimer = 1.6 * specMult * aeroDurMult;
    spawnRing(p.x, p.y - 20, Math.round(80 * specMult), '#f472b6', 0.35);
  } else if (id === 'shep') {
    // HYPER DASH: lightning phase dash with i-frames (+ Double Hyper Dash Mastery Passive!)
    let isSecondChain = false;
    if (shepDoubleDash) {
      const rechargeDur = heroMastery.isLv5 ? 0.98 : 1.4; // 30% faster recharge at Lv 5
      isSecondChain = p.dashCharges === 1;
      if (p.dashCharges > 0) {
        p.dashCharges = Math.max(0, p.dashCharges - 1);
      }
      if ((p.dashRechargeTimer || 0) <= 0) {
        p.dashRechargeTimer = rechargeDur;
      }
      p.specTimer = p.dashCharges > 0 ? 0.14 : 0.48;
    }
    startDashFor(p, 0.26, 940, 'shep');
    p.invuln = Math.max(p.invuln, 0.6);
    p.hitDuringDash = new Set();
    spawnComicBurst(p.x, p.y - 72, isSecondChain ? '⚡ DOUBLE ZAP!' : 'ZAP!', '#fde047');
  } else if (id === 'scooby') {
    // SEISMIC GROUND-POUND: hop (if grounded) then slam down for a stunning shockwave
    if (p.grounded) {
      p.vy = -520;
      p.grounded = false;
    } else {
      p.vy = Math.max(p.vy, 1250);
    }
    p.poundPending = true;
    p.jumps = Math.max(p.jumps, 1);
  } else if (id === 'brigitte') {
    // SONIC BARK: 360° soundwave turns hostile shots outward, grants Perfect Parry & shatters sonic_glass!
    const cx = p.x;
    const cy = p.y - 26;
    const resonant = heroMastery.passiveUnlocked;
    const radMult = resonant ? 1.45 : 1.0;
    const barkDmgMult = resonant && heroMastery.isLv5 ? 1.25 : 1.0;
    const airStun = resonant ? (heroMastery.isLv5 ? 1.75 : 1.5) : 1.1;
    const rad = Math.round(270 * specMult * radMult);
    p.parryWindow = Math.max(p.parryWindow || 0, parryDur);
    let barkReflected = false;
    engineState.projectiles.forEach(pr => {
      const dx = pr.x - cx;
      const dy = pr.y - cy;
      if (!pr.friendly && dx * dx + dy * dy < rad * rad) {
        executePerfectParry(p, pr);
        barkReflected = true;
      }
    });
    engineState.hazards.forEach(h => {
      if (h.kind === 'sonic_glass' && !h.destroyed && Math.hypot(h.x - cx, (h.y - (h.h || 112) * 0.5) - cy) < rad) {
        breachHeroObstacle(h, '🔊 SHATTERED!');
      }
      if (h.bossProp && !h.destroyed && Math.hypot(h.x - cx, (h.y - 40) - cy) < rad) {
        triggerBossSetPiece(h, p);
      }
    });
    let barkHit = false;
    engineState.enemies.forEach(e => {
      if (e.hp <= 0) return;
      const dx = e.x - cx;
      const dy = e.y - e.h * 0.5 - cy;
      const d2 = dx * dx + dy * dy;
      const flyR = 290 * specMult * radMult;
      const gndR = 210 * specMult * radMult;
      if (e.flying && d2 < flyR * flyR) {
        e.baseY = Math.max(60, (e.baseY || e.y) - 46);
        hitEnemy(e, Math.round(34 * specMult * barkDmgMult), cx, { knock: 460, stun: airStun, color: '#fb923c', verb: 'ARF!!', styleTag: 'special', stylePts: 16 });
        barkHit = true;
      } else if (!e.flying && d2 < gndR * gndR) {
        hitEnemy(e, Math.round(26 * specMult * barkDmgMult), cx, { knock: 380, knockY: -340, kbTimer: 0.55, stun: resonant ? 1.15 : 0.9, heavy: true, color: '#fb923c', verb: 'ARF!!', styleTag: 'special', stylePts: 16 });
        barkHit = true;
      }
    });
    for (const kp of engineState.kickProps) {
      if (kp.alive && !kp.kicked && Math.hypot(kp.x - cx, (kp.y - 21) - cy) < rad * 0.65) {
        kickWorldProp(kp, kp.x >= cx ? 1 : -1, cx);
      }
    }
    if (boss && boss.hp > 0 && Math.abs(boss.x - cx) < 300 * specMult * radMult) {
      const bDmg = Math.round(30 * specMult * barkDmgMult);
      const hitSub = tryDamageBossSubPart(boss, boss.x, boss.y, 120, bDmg, '#fb923c', { heroId: id, isFinisherMove: true, styleTag: 'special', stylePts: 16 });
      if (!hitSub) {
        damageBoss(bDmg, boss.x, boss.y, '#fb923c', { heroId: id, isFinisherMove: true, styleTag: 'special', stylePts: 16 });
      }
      barkHit = true;
    }
    if (barkReflected && !barkHit) {
      addStylePoints(16, 'special');
    }
    engineState.hazards.forEach(h => {
      if (h.kind === 'rescue_pod' && !h.rescued && Math.hypot(h.x - cx, (h.y - 40) - cy) < rad) {
        completeRescuePod(h, p);
        return;
      }
      if (h.kind === 'switch' && !h.triggered && Math.hypot(h.x - cx, (h.y - 24) - cy) < rad) {
        triggerStageSwitch(h);
      }
    });
    spawnRing(cx, cy, rad, '#fb923c', 0.45);
    spawnRing(cx, cy, Math.round(190 * specMult * radMult), '#38bdf8', 0.35);
    if (resonant) {
      spawnRing(cx, cy, Math.round(rad * 1.08), '#fde047', 0.52);
    }
    spawnComicBurst(cx, p.y - 82, resonant ? 'RESONANT ARF!!' : 'ARF!!', '#fb923c');
    spawnPopup(cx, p.y - 102, resonant ? '📢 RESONANT SONIC BARK!' : 'SONIC BARK!', '#fb923c', 1.1);
  } else if (id === 'charlie') {
    // TRACKER SURGE: rapid triple-dash + 5s supercharged pickup magnet
    p.surgeDashes = 3;
    p.magnetTimer = 5 * specMult;
    p.dashTimer = 0;
    spawnPopup(p.x, p.y - 96, 'TRACKER SURGE!', '#34d399', 1.05);
  }

  audio.sfx(id === 'scooby' || id === 'brigitte' ? 'hit' : 'ufo');

  // High-volume 3-shot signature barrage on Special (projectile heroes)
  if (id !== 'scooby' && id !== 'brigitte') {
    const spec = getHeroProjectileSpec(id);
    const meganStarBonus = id === 'megan' && heroMastery.passiveUnlocked && heroMastery.isLv5 ? 1.1 : 1;
    const muzzleX = p.x + p.facing * 38;
    const muzzleY = p.y - (id === 'charlie' ? 32 : 50);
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
        vx: Math.cos(s.ang) * p.facing * (spec.speed + 60),
        vy: Math.sin(s.ang) * (spec.speed + 60),
        friendly: true,
        heroId: id,
        isSpecial: true,
        life: 1.35,
        dmg: Math.round(spec.dmg * 1.35 * specMult * dmgMult * meganStarBonus),
        style: spec.style,
        color: spec.color,
        accent: spec.accent,
        size: spec.size * 1.22
      });
    });
    spawnParticles(muzzleX, muzzleY, spec.accent, 10);
  }
}

/* =========================================================================
   WAVE 6 (#6): 2P CO-OP TEAM-UP MOVE — "RESCUE TOSS"
   ========================================================================= */
export function triggerRescueToss() {
  if (engineState.gameState !== 'playing') return false;
  if (!player2.active || player.downed || player2.downed) return false;
  if ((player2.tossTimer || 0) > 0) return false;
  if (Math.abs(player.x - player2.x) >= 64 || Math.abs(player.y - player2.y) >= 52) return false;

  const dir = player.facing || 1;
  player2.facing = dir;
  player2.vx = dir * 560;
  player2.vy = -390;
  player2.grounded = false;
  player2.jumpCutReady = false;
  player2.tossTimer = 0.72;
  player2.invuln = Math.max(player2.invuln || 0, 1.0);
  player2.tossHitSet = new Set();
  player2.tossTrail = [{ x: player2.x, y: player2.y - 38 }];
  player.specTimer = Math.max(player.specTimer || 0, 0.32);

  audio.sfx('bounce_coop');
  addStylePoints(16, 'coop');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.18);
  vibrate(55);
  spawnRing(player.x + dir * 24, player.y - 44, 92, '#facc15', 0.38);
  spawnParticles(player2.x, player2.y - 42, '#fde047', 18);
  spawnComicBurst(player.x + dir * 26, player.y - 96, '🚀 RESCUE TOSS!', '#facc15');
  spawnPopup(player2.x, player2.y - 96, '🚀 RESCUE TOSS!', '#fde047', 1.2);
  return true;
}

export function triggerSpecial() {
  if (triggerRescueToss()) return;
  triggerSpecialFor(player, engineState.selectedHeroId);
}

export function triggerP2Special() {
  if (!player2.active) return;
  triggerSpecialFor(player2, player2.heroId);
}

// Scooby's seismic shockwave on landing after a Ground-Pound (1.28x radius from HERO_ROLE_PERKS!)
function resolveGroundPoundFor(p) {
  p.poundPending = false;
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const specMult = upg.specialMult || 1;
  const poundPerk = getHeroRolePerk('scooby')?.poundRadiusMult || 1.28;
  const cx = p.x;
  const rad = Math.round(240 * specMult * poundPerk);
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.38);
  engineState.hitStop = Math.max(engineState.hitStop, 0.05);
  vibrate(60);
  audio.sfx('krakoom');
  spawnRing(cx, p.y - 6, rad, '#f59e0b', 0.45);
  spawnParticles(cx, p.y - 6, '#f59e0b', 22);
  spawnComicBurst(cx, p.y - 64, 'WHAM!', '#f59e0b');
  spawnPopup(cx, p.y - 98, 'KRA-KOOM!', '#f59e0b', 1.2);
  engineState.enemies.forEach(e => {
    if (e.hp > 0 && Math.abs(e.x - cx) < rad && Math.abs(e.y - p.y) < 230) {
      if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
      hitEnemy(e, Math.round(55 * specMult), cx, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 1.6, heavy: true, canCrit: true, color: '#f59e0b', verb: 'QUAKE!', styleTag: 'special', stylePts: 16 });
    }
  });
  engineState.hazards.forEach(h => {
    if (h.kind === 'rescue_pod' && !h.rescued && Math.abs(h.x - cx) < 230 * specMult) {
      completeRescuePod(h, p);
      return;
    }
    if (h.kind === 'switch' && !h.triggered && Math.abs(h.x - cx) < 230 * specMult) {
      triggerStageSwitch(h);
      return;
    }
    if (h.kind === 'heavy_door' && !h.destroyed && Math.abs(h.x - cx) < rad) {
      breachHeroObstacle(h, '🚪 BREACHED!');
      return;
    }
    if (h.bossProp && !h.destroyed && Math.abs(h.x - cx) < rad) {
      triggerBossSetPiece(h, p);
      return;
    }
    if ((h.kind === 'obstacle' || h.destructible || h.kind === 'tesla' || h.kind === 'downed_pole') && !h.destroyed && Math.abs(h.x - cx) < 230 * specMult) {
      smashHazard(h, 'SHATTER!');
    }
  });
  const boss = engineState.boss;
  if (boss && boss.hp > 0 && Math.abs(boss.x - cx) < 280 * specMult) {
    damageBoss(Math.round(42 * specMult), boss.x, boss.y, '#f59e0b', { isFinisherMove: true, styleTag: 'special', stylePts: 16 });
  }

  // Scooby Mastery Passive: Quake Aftershock (0.26s delayed wider molten shockwave ring!)
  const pHeroId = p === player2 ? player2.heroId : engineState.selectedHeroId;
  if (pHeroId === 'scooby') {
    const scMastery = getSafeHeroMastery('scooby');
    if (scMastery.passiveUnlocked) {
      engineState.aftershocks.push({
        timer: 0.26,
        x: cx,
        y: p.y,
        radius: Math.round(rad * (scMastery.isLv5 ? 1.35 : 1.15)),
        dmg: Math.round((scMastery.isLv5 ? 46 : 36) * specMult),
        stun: scMastery.isLv5 ? 2.1 : 1.5,
        actor: p
      });
    }
  }
}

const BOSS_SUBTITLES = {
  4: 'SAGA 1 • MOTHERSHIP COMMANDER',
  10: 'SAGA 2 • SEISMIC COLOSSUS',
  15: 'SAGA 3 • AEGIS MAINFRAME CORE',
  20: 'SAGA 4 • RIFT SOVEREIGN'
};

function getLivePlayers() {
  const list = [];
  if (!player.downed) list.push({ p: player, heroId: engineState.selectedHeroId, isP2: false });
  if (player2.active && !player2.downed) list.push({ p: player2, heroId: player2.heroId, isP2: true });
  return list;
}

function getPrimaryTargetX() {
  if (!player.downed) return player.x;
  if (player2.active && !player2.downed) return player2.x;
  return player.x;
}

function showSplitToast(deltaSec, isFinish = false) {
  if (!Number.isFinite(deltaSec)) return;
  const ahead = deltaSec <= 0;
  const sign = ahead ? '-' : '+';
  const absStr = Math.abs(deltaSec).toFixed(2);
  const label = ahead
    ? isFinish
      ? `⚡ NEW PB! ${sign}${absStr}s`
      : `⏱️ ${sign}${absStr}s PB!`
    : `⏱️ ${sign}${absStr}s`;
  engineState.splitToast = {
    text: label,
    ahead,
    color: ahead ? '#10b981' : '#f43f5e',
    timer: 2.8,
    maxTimer: 2.8
  };
  if (ahead) {
    audio.sfx('split_good');
  }
}

function enterBonusRoom(portalHazard) {
  if (engineState.bonusRoom) return;
  const groundY = engineState.groundY || 540;
  const stageTrackKey = getStageMusicKey(getActiveCfg());
  portalHazard.entered = true;
  audio.sfx('warp');
  playStageTrack('bonus_warp', { crossfadeSec: 0.55 }, 1);
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.25);
  vibrate(60);

  const saved = {
    platforms: engineState.platforms,
    hazards: engineState.hazards,
    enemies: engineState.enemies,
    pickups: engineState.pickups,
    projectiles: engineState.projectiles,
    meteors: engineState.meteors,
    boss: engineState.boss,
    surfaceFx: engineState.surfaceFx,
    cameraX: engineState.cameraX,
    camLeadX: engineState.camLeadX,
    chaserX: engineState.chaserX,
    playerX: portalHazard.x,
    playerY: Math.min(groundY, portalHazard.y),
    p2X: player2.x,
    p2Y: player2.y
  };

  const roomLen = 1520;
  const bonusPlatforms = [];
  for (let gx = 0, i = 0; gx < roomLen + 200; gx += 380, i++) {
    bonusPlatforms.push({
      x: gx,
      y: groundY,
      w: 380,
      h: 96,
      kind: 'bonus_floor',
      conveyorSpeed: 0,
      tileIdx: i % 4
    });
  }
  const padSpecs = [
    { x: 280, y: groundY - 135, w: 200 },
    { x: 660, y: groundY - 210, w: 220 },
    { x: 1050, y: groundY - 145, w: 210 }
  ];
  padSpecs.forEach((ps, idx) => {
    bonusPlatforms.push({
      x: ps.x,
      y: ps.y,
      baseY: ps.y,
      w: ps.w,
      h: 28,
      kind: 'bonus_pad',
      tileIdx: idx,
      conveyorSpeed: 0,
      bobAmp: 12,
      bobSpeed: 1.8 + idx * 0.25,
      bobPhase: idx * 1.1,
      prevY: ps.y,
      crumbleTimer: 0,
      fallen: false
    });
  });

  // 15 gleaming bonus bones + energy cells arranged in 3 fun low-gravity jump arcs!
  const bonusPickups = [];
  const arcs = [
    { startX: 210, span: 320, baseY: groundY - 110, height: 140, count: 5 },
    { startX: 590, span: 360, baseY: groundY - 170, height: 145, count: 5 },
    { startX: 1000, span: 360, baseY: groundY - 115, height: 155, count: 5 }
  ];
  let itemIdx = 0;
  arcs.forEach(arc => {
    for (let i = 0; i < arc.count; i++) {
      const u = arc.count > 1 ? i / (arc.count - 1) : 0.5;
      const bx = Math.round(arc.startX + u * arc.span);
      const by = Math.round(arc.baseY - Math.sin(u * Math.PI) * arc.height);
      const isCell = itemIdx % 5 === 2;
      bonusPickups.push({
        x: bx,
        y: by,
        baseY: by,
        bobAmp: 7,
        bobSpeed: 3.4,
        bobPhase: itemIdx * 0.55,
        w: 42,
        h: 42,
        kind: isCell ? 'bonus_cell' : 'bonus_bone',
        collected: false
      });
      itemIdx++;
    }
  });

  engineState.bonusRoom = {
    timer: 12.0,
    duration: 12.0,
    elapsed: 0,
    roomLen,
    totalBones: bonusPickups.length,
    collectedBones: 0,
    stageTrackKey,
    saved
  };

  engineState.platforms = bonusPlatforms;
  engineState.hazards = [];
  engineState.enemies = [];
  engineState.pickups = bonusPickups;
  engineState.projectiles = [];
  engineState.meteors = [];
  engineState.boss = null;
  engineState.surfaceFx = [];
  engineState.cameraX = 0;
  engineState.camLeadX = 0;

  player.x = 120;
  player.y = groundY;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.jumps = 0;
  player.invuln = Math.max(player.invuln, 0.8);
  if (player2.active && !player2.downed) {
    player2.x = 76;
    player2.y = groundY;
    player2.vx = 0;
    player2.vy = 0;
    player2.grounded = true;
    player2.jumps = 0;
  }

  spawnRing(player.x, player.y - 36, 130, '#10b981', 0.45);
  spawnPopup(player.x + 80, player.y - 110, '🌀 ZERO-G BONUS RUSH!', '#fde047', 1.3);
  uiCallbacks.onHudUpdate();
}

function exitBonusRoom() {
  const br = engineState.bonusRoom;
  if (!br) return;
  const saved = br.saved;
  const stageTrackKey = br.stageTrackKey || getStageMusicKey(getActiveCfg());
  const perfect = br.collectedBones >= br.totalBones;
  if (perfect) {
    engineState.score += 500;
  }

  engineState.platforms = saved.platforms;
  engineState.hazards = saved.hazards;
  engineState.enemies = saved.enemies;
  engineState.pickups = saved.pickups;
  engineState.projectiles = saved.projectiles;
  engineState.meteors = saved.meteors;
  engineState.boss = saved.boss;
  engineState.surfaceFx = saved.surfaceFx || [];
  engineState.cameraX = saved.cameraX;
  engineState.camLeadX = saved.camLeadX;
  engineState.chaserX = saved.chaserX;
  engineState.bonusRoom = null;

  player.x = saved.playerX;
  player.y = saved.playerY - 12;
  player.vx = 0;
  player.vy = -120;
  player.grounded = false;
  player.invuln = Math.max(player.invuln, 1.8);
  if (player2.active && !player2.downed) {
    player2.x = Math.max(40, saved.playerX - 48);
    player2.y = saved.playerY - 12;
    player2.vx = 0;
    player2.vy = 0;
    player2.invuln = Math.max(player2.invuln, 1.8);
  }

  audio.sfx('warp');
  playStageTrack(stageTrackKey, { crossfadeSec: 0.7 }, getActiveCfg()?.saga || 1);
  spawnRing(player.x, player.y - 34, 145, '#facc15', 0.48);
  spawnParticles(player.x, player.y - 34, '#34d399', 22);
  spawnPopup(
    player.x,
    player.y - 102,
    perfect ? '★ PERFECT BONUS! +500' : `🌀 BONUS DONE! (${br.collectedBones}/${br.totalBones})`,
    '#fde047',
    1.25
  );
  awardAchievement('secret_portal');
  uiCallbacks.onHudUpdate();
}

function stepPlayerPhysics(p, heroId, inp, cfg, groundY, viewH, dt, bossLocked) {
  const hero = getHeroById(heroId);
  const upg = engineState.upgrades || DEFAULT_UPGRADES;

  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.atkTimer > 0) p.atkTimer = Math.max(0, p.atkTimer - dt);
  if (p.specTimer > 0) p.specTimer = Math.max(0, p.specTimer - dt);
  if (p.knockTimer > 0) p.knockTimer = Math.max(0, p.knockTimer - dt);
  if (p.aeroTimer > 0) p.aeroTimer = Math.max(0, p.aeroTimer - dt);
  if (p.magnetTimer > 0) p.magnetTimer = Math.max(0, p.magnetTimer - dt);
  if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (p.splashCd > 0) p.splashCd = Math.max(0, p.splashCd - dt);
  if (p.skidCd > 0) p.skidCd = Math.max(0, p.skidCd - dt);
  if (p.autoReflectCd > 0) p.autoReflectCd = Math.max(0, p.autoReflectCd - dt);
  if (p.autoReflectFlash > 0) p.autoReflectFlash = Math.max(0, p.autoReflectFlash - dt);
  if (p.dashSparkCd > 0) p.dashSparkCd = Math.max(0, p.dashSparkCd - dt);
  if (p.bounceCd > 0) p.bounceCd = Math.max(0, p.bounceCd - dt);
  if (p.parryWindow > 0) p.parryWindow = Math.max(0, p.parryWindow - dt);
  if (p.speedBoostTimer > 0) {
    p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    if (p.speedBoostTimer <= 0) p.speedBoostMult = 1.0;
  }
  if (p.turboRamTimer > 0) p.turboRamTimer = Math.max(0, p.turboRamTimer - dt);
  // Wave 8 timers & afterimages
  if (p.dodgeCd > 0) p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  if (p.wallJumpCd > 0) p.wallJumpCd = Math.max(0, p.wallJumpCd - dt);
  if (p.mantleTimer > 0) p.mantleTimer = Math.max(0, p.mantleTimer - dt);
  if (p.ziplineCd > 0) p.ziplineCd = Math.max(0, p.ziplineCd - dt);
  if (p.riftWarpCd > 0) p.riftWarpCd = Math.max(0, p.riftWarpCd - dt);
  if (Array.isArray(p.afterimages) && p.afterimages.length > 0) {
    for (const ai of p.afterimages) ai.life -= dt;
    p.afterimages = p.afterimages.filter(ai => ai.life > 0);
  }

  const pMastery = getSafeHeroMastery(heroId);
  if (heroId === 'shep' && pMastery.passiveUnlocked) {
    if (p.dashCharges === undefined) p.dashCharges = 2;
    if (p.dashCharges < 2) {
      const rechargeDur = pMastery.isLv5 ? 0.98 : 1.4;
      if ((p.dashRechargeTimer || 0) <= 0) {
        p.dashRechargeTimer = rechargeDur;
      } else {
        p.dashRechargeTimer = Math.max(0, p.dashRechargeTimer - dt);
        if (p.dashRechargeTimer <= 0) {
          p.dashCharges = Math.min(2, p.dashCharges + 1);
          p.dashRechargeTimer = p.dashCharges < 2 ? rechargeDur : 0;
          spawnParticles(p.x, p.y - 42, '#fde047', 6);
        }
      }
    }
  }

  if (p.downed) {
    // Downed co-op hero still obeys gravity so they rest on ground/platform
    p.vx *= 0.8;
    p.vy += 1520 * dt;
    const prevY = p.y;
    p.y += p.vy * dt;
    p.grounded = false;
    for (const pl of engineState.platforms) {
      if (pl.fallen || (pl.kind === 'drawbridge' && !pl.extended)) continue;
      if (p.vy >= 0 && prevY <= (pl.prevY ?? pl.y) + 14 && p.y >= pl.y && p.x + 18 > pl.x && p.x - 18 < pl.x + pl.w) {
        p.y = pl.y;
        p.vy = 0;
        p.grounded = true;
      }
    }
    return prevY;
  }

  // #1 Hold-to-Charge Attack for P1 (quick tap fires immediately; holding >= 0.18s charges up to 0.65s, ready at 0.6s)
  if (p === player) {
    if (inp.atk) {
      if (!p.charging) {
        p.charging = true;
        p.chargeTime = 0;
        p.chargeReadyPlayed = false;
        if (p.atkTimer <= 0) triggerAttackFor(p, heroId);
      } else {
        const chargeDt = engineState.finisherSlowMo > 0 ? Math.min(0.05, dt / 0.24) : dt;
        const chargeThresh = 0.6 * (engineState.badgeBonuses?.chargeSpeedMult || 1.0);
        p.chargeTime = Math.min(Math.max(0.65, chargeThresh + 0.05), (p.chargeTime || 0) + chargeDt);
        if (p.chargeTime >= chargeThresh && !p.chargeReadyPlayed) {
          p.chargeReadyPlayed = true;
          audio.sfx('charge_ready');
          spawnRing(p.x, p.y - 40, 62, hero.color || '#facc15', 0.28);
          spawnParticles(p.x, p.y - 40, '#fef08a', 10);
        }
      }
    } else if (p.charging) {
      const chargeThresh = 0.6 * (engineState.badgeBonuses?.chargeSpeedMult || 1.0);
      const wasCharged = p.chargeTime >= chargeThresh;
      p.charging = false;
      p.chargeTime = 0;
      p.chargeReadyPlayed = false;
      if (wasCharged) {
        fireChargedShotFor(p, heroId);
      }
    }
  } else if (inp.atk && p.atkTimer <= 0) {
    triggerAttackFor(p, heroId);
  }

  const vehSpeedMult =
    p.vehicle?.type === 'suv' ? 1.34 :
    p.vehicle?.type === 'skiff' ? 1.30 :
    p.vehicle?.type === 'raft' ? 1.28 : 1.0;
  const chaserCharmSpeed = cfg.chaser ? (engineState.charmEffects?.chaserSpeedMult || 1.0) : 1.0;
  const endSpeedMult = engineState.mode === 'endless' ? (engineState.endlessPerks?.speedMult || 1.0) : 1.0;
  const padSpeedMult = p.speedBoostTimer > 0 ? (p.speedBoostMult || 1.38) : 1.0;
  const spd = hero.speed * (p === player && player.odActive ? 1.25 : 1.0) * vehSpeedMult * chaserCharmSpeed * endSpeedMult * padSpeedMult;
  if (p.vehicle) {
    p.vehicle.bouncePhase = (p.vehicle.bouncePhase || 0) + dt * (Math.abs(p.vx) > 40 ? 18 : 6);
    if (Math.abs(p.vx) > 60 && Math.random() < 0.45) {
      if (p.vehicle.type === 'raft') {
        spawnParticles(p.x - p.facing * 44, p.y - 6, '#38bdf8', 2);
      } else if (p.vehicle.type === 'skiff') {
        spawnParticles(p.x - p.facing * 32, p.y - 8, '#22d3ee', 2);
      } else if (p.vehicle.type === 'suv' && p.grounded) {
        spawnParticles(p.x - p.facing * 48, p.y - 8, '#cbd5e1', 1);
      }
    }
  }
  if (p.dashTimer <= 0 && p.surgeDashes > 0) {
    p.surgeDashes--;
    startDashFor(p, 0.12, 860, 'charlie');
    p.invuln = Math.max(p.invuln, 0.16);
    p.hitDuringDash = new Set();
    audio.sfx('jump');
  }
  const prevVx = p.vx;
  // Wave 8 #7: Power-Line Zipline Grinding (hero can still fire while grinding!)
  if (p.ziplineRef) {
    const z = p.ziplineRef;
    const zLen = Math.max(1, Math.hypot((z.x2 - z.x1), (z.y2 - z.y1)));
    p.ziplineT = (p.ziplineT || 0) + (460 / zLen) * dt;
    const t = Math.min(1, p.ziplineT);
    const sag = Math.sin(t * Math.PI) * 18;
    p.x = z.x1 + (z.x2 - z.x1) * t;
    p.y = z.y1 + (z.y2 - z.y1) * t + sag + p.h * 0.72;
    p.vx = 460;
    p.vy = 0;
    p.facing = 1;
    p.grounded = false;
    p.wallSlideDir = 0;
    if (Math.random() < 0.75) {
      spawnParticles(p.x, p.y - p.h * 0.78, '#fde047', 2);
    }
    if (p.ziplineT >= 1) {
      p.ziplineRef = null;
      p.ziplineCd = 0.45;
      p.vx = 320;
      p.vy = -440;
      p.jumps = 1;
      audio.sfx('jump');
      spawnParticles(p.x, p.y - 36, '#facc15', 10);
    }
    return p.y;
  }

  if (p.dodgeTimer > 0) {
    // Wave 8 #8: Comic Dodge Roll directional burst + 4 afterimage ghosts
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    p.vx = (p.dodgeDir || p.facing || 1) * 520;
    p.dodgeAfterimageTimer = (p.dodgeAfterimageTimer || 0) - dt;
    if (p.dodgeAfterimageTimer <= 0) {
      p.dodgeAfterimageTimer = 0.062;
      spawnAfterimageGhost(p, heroId);
    }
  } else if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.vx = p.dashVx;
    const dashCol = p.dashKind === 'turbo_ram' ? '#f97316' : p.dashKind === 'shep' ? '#fde047' : p.dashKind === 'charlie' ? '#34d399' : '#38bdf8';
    spawnParticles(p.x - p.facing * 20, p.y - 30, dashCol, 2);
    if (p.dashKind === 'turbo_ram') {
      const rRect = getPlayerRect(p);
      engineState.enemies.forEach(e => {
        if (e.hp > 0 && !p.hitDuringDash?.has(e) && rectsOverlap(rRect, { x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h })) {
          p.hitDuringDash?.add(e);
          if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
          hitEnemy(e, 65, p.x - p.facing * 40, { knock: 420, knockY: -320, kbTimer: 0.55, heavy: true, canCrit: true, color: '#f97316', verb: 'RAM!', styleTag: 'special', stylePts: 16 });
        }
      });
      engineState.hazards.forEach(h => {
        if (!h.destroyed && (h.destructible || h.kind === 'obstacle') && rectsOverlap(rRect, { x: h.x - (h.w || 64) * 0.5, y: h.y - (h.h || 56), w: h.w || 64, h: h.h || 56 })) {
          smashHazard(h, 'TURBO RAM!');
        }
      });
    }
    if (p.dashKind === 'shep' || p.dashKind === 'charlie') {
      const dRect = getPlayerRect(p);
      const specMult = upg.specialMult || 1;
      if (p.dashKind === 'shep' && pMastery.passiveUnlocked && pMastery.isLv5 && (p.dashSparkCd || 0) <= 0) {
        p.dashSparkCd = 0.045;
        spawnParticles(p.x - p.facing * 24, p.y - 34, '#fef08a', 4);
        const sparkTarget = engineState.enemies.find(
          e => e.hp > 0 && Math.hypot(e.x - p.x, (e.y - e.h * 0.5) - (p.y - 38)) < 135
        );
        if (sparkTarget) {
          hitEnemy(sparkTarget, Math.round(16 * specMult), p.x, { knock: 140, color: '#facc15', verb: 'SPARK!', styleTag: 'special', stylePts: 16 });
          engineState.chainArcs.push({
            x1: p.x - p.facing * 12,
            y1: p.y - 36,
            x2: sparkTarget.x,
            y2: sparkTarget.y - sparkTarget.h * 0.5,
            color: '#fef08a',
            life: 0.16,
            maxLife: 0.16
          });
        }
      }
      engineState.enemies.forEach(e => {
        if (e.hp > 0 && !p.hitDuringDash?.has(e) && rectsOverlap(dRect, { x: e.x - e.w * 0.45, y: e.y - e.h, w: e.w * 0.9, h: e.h })) {
          p.hitDuringDash?.add(e);
          hitEnemy(e, Math.round((p.dashKind === 'shep' ? 48 : 30) * specMult), p.x - p.facing * 40, {
            knock: 300,
            knockY: -220,
            kbTimer: 0.4,
            heavy: true,
            canCrit: true,
            color: dashCol,
            verb: 'ZAP!',
            styleTag: 'special',
            stylePts: 16
          });
        }
      });
      engineState.hazards.forEach(h => {
        if (h.kind === 'rescue_pod' && !h.rescued) {
          const podRect = { x: h.x - (h.w || 64) * 0.55, y: h.y - (h.h || 86), w: (h.w || 64) * 1.1, h: h.h || 86 };
          if (rectsOverlap(dRect, podRect)) {
            completeRescuePod(h, p);
          }
        }
      });
    }
    if (p.dashTimer <= 0) p.dashKind = null;
  } else if ((p.tossTimer || 0) > 0) {
    // Wave 6 (#6): 2P Co-Op Rescue Toss golden comet trajectory
    p.tossTimer = Math.max(0, p.tossTimer - dt);
    const cometDir = Math.sign(p.vx || p.facing || 1) || 1;
    p.facing = cometDir;
    p.vx = cometDir * Math.max(460, Math.abs(p.vx) * Math.pow(0.88, dt));
    if (!Array.isArray(p.tossTrail)) p.tossTrail = [];
    p.tossTrail.push({ x: p.x, y: p.y - 38 });
    if (p.tossTrail.length > 14) p.tossTrail.shift();
    spawnParticles(p.x - cometDir * 16, p.y - 36, Math.random() < 0.5 ? '#fde047' : '#f97316', 2);
    if (p.tossTimer <= 0) {
      p.tossHitSet = null;
    }
  } else if (p.knockTimer > 0) {
    p.vx = p.knockVx;
    p.knockVx *= 0.86;
  } else if (inp.left) {
    const reversing = p.grounded && prevVx > 155;
    if (reversing) {
      if ((p.skidTimer || 0) <= 0.04) {
        emitDustPuffs(p.x + 8, p.y, 4, 1);
      }
      p.skidTimer = 0.14;
    }
    const accel = (p.grounded ? (reversing ? 4800 : 3000) : 2150) * dt;
    p.vx = Math.max(-spd, p.vx - accel);
    p.facing = -1;
  } else if (inp.right) {
    const reversing = p.grounded && prevVx < -155;
    if (reversing) {
      if ((p.skidTimer || 0) <= 0.04) {
        emitDustPuffs(p.x - 8, p.y, 4, -1);
      }
      p.skidTimer = 0.14;
    }
    const accel = (p.grounded ? (reversing ? 4800 : 3000) : 2150) * dt;
    p.vx = Math.min(spd, p.vx + accel);
    p.facing = 1;
  } else {
    const decel = (p.grounded ? 2700 : 680) * dt;
    if (Math.abs(p.vx) <= decel) {
      p.vx = 0;
    } else {
      p.vx -= Math.sign(p.vx) * decel;
    }
  }

  // #9 Escape SUV Tire Skid Streaks on braking or reversing
  const isSuv = p.vehicle === 'suv' || p.vehicle?.type === 'suv';
  if (isSuv && p.grounded && p.skidCd <= 0) {
    const braking = !inp.left && !inp.right && Math.abs(prevVx) > 100;
    const reversing = (inp.left && prevVx > 45) || (inp.right && prevVx < -45) || (inp.left && p.vx < -80);
    if (braking || reversing) {
      emitTireSkid(p.x, p.y, p.facing || 1);
      emitDustPuffs(p.x - (p.facing || 1) * 34, p.y, 1, -(p.facing || 1));
      p.skidCd = 0.08;
    }
  }

  let nextX = Math.max(40, p.x + p.vx * dt);
  if (engineState.bonusRoom) {
    nextX = Math.max(40, Math.min((engineState.bonusRoom.roomLen || 1520) - 44, nextX));
  } else {
    // #1 Boss Arena Lock: cannot walk past exit barrier while boss is alive!
    if (bossLocked && nextX > cfg.length - 44) {
      nextX = cfg.length - 44;
      if (p === player && engineState.barrierWarnCd <= 0) {
        engineState.barrierWarnCd = 1.4;
        spawnParticles(cfg.length - 18, p.y - 44, '#f43f5e', 10);
        spawnPopup(cfg.length - 60, p.y - 94, '🔒 DEFEAT BOSS FIRST!', '#fb7185', 1.05);
      }
    }
    // Endless Survival Arena wall clamp
    if (engineState.mode === 'endless' && nextX > cfg.length - 44) {
      nextX = cfg.length - 44;
    }
  }
  p.x = nextX;

  const wasGrounded = p.grounded;
  let grav = 1520;
  p.gliding = hero.id === 'megan' && !p.grounded && p.vy > 0 && (inp.up || p.aeroTimer > 0);
  if (p.gliding) {
    if (pMastery.passiveUnlocked) {
      const glideFactor = pMastery.isLv5 ? 0.22 : 0.30;
      grav = Math.round((p.aeroTimer > 0 ? 900 : 1220) * glideFactor);
      p.vy = Math.min(p.vy, pMastery.isLv5 ? 115 : 155);
    } else {
      grav = p.aeroTimer > 0 ? 300 : 420;
    }
  }
  if (p.poundPending && p.vy > 0) grav = 3400;
  if (p.downSlamActive) {
    grav = 2800;
    p.vy = Math.max(p.vy, 860);
    p.vx *= 0.92;
    spawnParticles(p.x, p.y - 24, hero.color || '#facc15', 2);
  } else if (!p.grounded && inp.down && p.vy >= -80) {
    // Wave 8 #5: Mid-air Fast-Fall
    p.vy = Math.max(p.vy, 540);
  }
  if ((p.tossTimer || 0) > 0) grav = 1120;
  if (engineState.bonusRoom) grav *= 0.55;
  if (hasMutator('low_grav')) grav *= 0.68; // Wave 7 Mutator: Moon Street low gravity!
  grav *= getSetPieceGravityMult(p.x); // Wave 8 #10: Zero-G Rift Anomaly pocket!
  if (p.jumpCutReady && !inp.up && p.vy < -200) {
    p.vy *= 0.5;
    p.jumpCutReady = false;
  }
  if (p.vy >= 0) p.jumpCutReady = false;
  p.vy += grav * dt;
  // Wave 8 #1: Clamp fall speed while wall-sliding
  if (!p.grounded && p.wallSlideDir && p.vy > 190) {
    p.vy = 190;
    if (Math.random() < 0.45) {
      spawnParticles(p.x + p.wallSlideDir * 22, p.y - 34, '#e2e8f0', 1);
    }
  }
  const prevY = p.y;
  p.y += p.vy * dt;
  p.grounded = false;
  p.wallSlideDir = 0;

  for (const pl of engineState.platforms) {
    if (pl.fallen || (pl.kind === 'drawbridge' && !pl.extended)) continue;
    // Wave 8 #1: Ledge-Mantle when chest/head catches platform lip!
    if (
      !p.ziplineRef &&
      !p.downSlamActive &&
      p.vy > -120 &&
      p.y > pl.y + 4 &&
      p.y <= pl.y + 38
    ) {
      const nearLeft = inp.right && p.x + 24 >= pl.x && p.x - 10 <= pl.x + 14;
      const nearRight = inp.left && p.x - 24 <= pl.x + pl.w && p.x + 10 >= pl.x + pl.w - 14;
      if (nearLeft || nearRight) {
        p.y = pl.y;
        p.x = nearLeft ? pl.x + 22 : pl.x + pl.w - 22;
        p.vy = -190;
        p.mantleTimer = 0.16;
        p.grounded = false;
        emitDustPuffs(p.x, pl.y, 4);
        spawnPopup(p.x, pl.y - 54, 'VAULT!', '#38bdf8', 0.92);
        break;
      }
    }
    // Wave 8 #1: Wall-Slide against tall monolith/elevated slab side face
    if (!p.grounded && pl.kind !== 'ground' && pl.h >= 34 && p.y > pl.y + 24 && p.y - p.h < pl.y + pl.h) {
      if (inp.right && Math.abs((p.x + 22) - pl.x) < 16) {
        p.wallSlideDir = 1;
      } else if (inp.left && Math.abs((p.x - 22) - (pl.x + pl.w)) < 16) {
        p.wallSlideDir = -1;
      }
    }
    const landingTolerance = pl.kind === 'monolith' || pl.kind === 'bonus_pad' || pl.kind === 'drawbridge' ? 18 : 10;
    if (
      p.vy >= 0 &&
      prevY <= (pl.prevY ?? pl.y) + landingTolerance &&
      p.y >= pl.y &&
      p.x + 18 > pl.x &&
      p.x - 18 < pl.x + pl.w
    ) {
      if (!wasGrounded && p.vy > 180) {
        p.landSquash = Math.min(1.25, Math.max(0.42, p.vy / 500));
        p.jumpStretch = 0;
        emitDustPuffs(p.x - 10, pl.y, 3, -1);
        emitDustPuffs(p.x + 10, pl.y, 3, 1);
      }
      p.y = pl.y;
      p.vy = 0;
      p.grounded = true;
      p.jumps = 0;
      p.bonusAirJumps = 0;
      p.jumpsLeft = hero.id === 'megan' ? (pMastery.passiveUnlocked ? 3 : 1) : 0;
      if (pl.kind === 'crumble' && pl.crumbleTimer === 0) pl.crumbleTimer = 0.01;
      if (pl.kind === 'conveyor' && pl.conveyorSpeed) {
        p.x = Math.max(40, p.x + pl.conveyorSpeed * dt);
      }
    }
  }

  // Wave 8 #1: Wall-Slide against vertical solid obstacle hazards (cars/crates/barricades)
  if (!p.grounded && !p.wallSlideDir) {
    for (const h of engineState.hazards) {
      if (h.destroyed || (h.kind !== 'obstacle' && h.propKind !== 'car' && h.propKind !== 'crate' && h.propKind !== 'barricade')) continue;
      const hw = (h.w || 64) * 0.5;
      const hh = h.h || 56;
      if (p.y > h.y - hh + 8 && p.y - p.h < h.y) {
        if (inp.right && Math.abs((p.x + 22) - (h.x - hw)) < 16) {
          p.wallSlideDir = 1;
          break;
        } else if (inp.left && Math.abs((p.x - 22) - (h.x + hw)) < 16) {
          p.wallSlideDir = -1;
          break;
        }
      }
    }
  }

  // #9 Water Splashes when walking/jumping through bursting fire hydrant puddles
  if (p.splashCd <= 0 && ((p.grounded && Math.abs(p.vx) > 25) || (p.grounded !== wasGrounded))) {
    for (const hz of engineState.hazards) {
      if (hz.kind === 'hydrant' && !hz.destroyed && Math.abs(p.x - (hz.x + 28)) < 56 && Math.abs(p.y - hz.y) < 26) {
        emitWaterSplash(p.x, hz.y, 5);
        p.splashCd = 0.1;
        break;
      }
    }
  }

  // Hover Skiff floats smoothly across floor gaps (never drops into ground fissures!)
  if (p.vehicle?.type === 'skiff' && !p.grounded && p.vy >= 0 && p.y >= groundY) {
    p.y = groundY;
    p.vy = 0;
    p.grounded = true;
    p.jumps = 0;
    p.bonusAirJumps = 0;
    p.jumpsLeft = hero.id === 'megan' ? (pMastery.passiveUnlocked ? 3 : 1) : 0;
  }

  if (p.grounded) {
    const kidCoyote = engineState.difficulty?.id === 'kid' ? (engineState.difficulty?.coyoteBonus || 0.05) : 0;
    p.coyoteTimer = COYOTE_TIME + kidCoyote;
    p.swapAirJumpUsed = false;
    p.bonusAirJumps = engineState.charmEffects?.extraAirBounce || 0; // Bone Charm: Bounce Shoes
    if (p.downSlamActive) executeDownSlamImpact(p, heroId);
    if (p.poundPending) resolveGroundPoundFor(p);
    if (p.jumpBuffer > 0) tryConsumeJumpFor(p, heroId);
  } else if (p.coyoteTimer > 0) {
    p.coyoteTimer -= dt;
    if (p.coyoteTimer <= 0 && p.jumps === 0) p.jumps = 1;
  } else if (p.jumps === 0) {
    p.jumps = 1;
  }
  if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  const hiResAnim = hasHighResHeroAnim(heroId);
  const absVx = Math.abs(p.vx);
  if (p.grounded && absVx > 20) {
    // Stride-locked 6-frame cadence: ~12.4 fps at full sprint, slowing naturally during accel/decel
    const strideRate = hiResAnim ? 0.0365 : 0.058;
    p.walkPhase += absVx * dt * strideRate;
    if (hiResAnim && !p.vehicle && absVx > 90) {
      const strideFrame = Math.floor(p.walkPhase) % 6;
      if (strideFrame !== p.lastStrideFrame) {
        p.lastStrideFrame = strideFrame;
        if (strideFrame === 0 || strideFrame === 3) {
          const isDogHero = heroId === 'scooby' || heroId === 'brigitte' || heroId === 'charlie';
          const heelX = p.x - (p.facing || 1) * (isDogHero ? 14 : 9);
          const sagaNum = cfg.saga || 1;
          if (sagaNum === 3) {
            emitDustPuffs(heelX, p.y, 1, -(p.facing || 1));
            if (absVx > spd * 0.72) spawnParticles(heelX, p.y - 2, '#38bdf8', 2);
          } else if (sagaNum === 4) {
            emitDustPuffs(heelX, p.y, 1, -(p.facing || 1));
            if (absVx > spd * 0.72) spawnParticles(heelX, p.y - 3, '#c084fc', 2);
          } else {
            emitDustPuffs(heelX, p.y, isDogHero && absVx > 220 ? 2 : 1, -(p.facing || 1));
          }
        }
      }
    }
  } else if (p.grounded) {
    p.lastStrideFrame = -1;
  }
  if (p.landSquash > 0) {
    p.landSquash = Math.max(0, p.landSquash - dt * 5.8);
  }
  if ((p.jumpStretch || 0) > 0) {
    p.jumpStretch = Math.max(0, p.jumpStretch - dt * 6.5);
  }
  if ((p.skidTimer || 0) > 0) {
    p.skidTimer = Math.max(0, p.skidTimer - dt);
  }
  if ((p.runStreakCd || 0) > 0) {
    p.runStreakCd = Math.max(0, p.runStreakCd - dt);
  }
  // Expressive velocity-driven body tilt (forward sprint lean, skid brake lean, jump/fall pitch, zipline slope)
  let targetTilt = 0;
  if (p.ziplineRef) {
    const z = p.ziplineRef;
    targetTilt = Math.max(-0.28, Math.min(0.28, Math.atan2(z.y2 - z.y1, Math.max(1, z.x2 - z.x1)) * 0.72));
  } else if (p.downSlamActive) {
    targetTilt = 0.2;
  } else if (!p.grounded && p.wallSlideDir) {
    targetTilt = -0.15;
  } else if ((p.mantleTimer || 0) > 0) {
    targetTilt = 0.16;
  } else if ((p.skidTimer || 0) > 0 && p.grounded) {
    targetTilt = -0.14;
  } else if (p.grounded && absVx > 24 && !p.vehicle) {
    targetTilt = Math.min(1, absVx / Math.max(1, spd)) * 0.088;
  } else if (!p.grounded && !p.vehicle) {
    if (p.gliding) {
      targetTilt = 0.06;
    } else if (p.vy < -80) {
      targetTilt = -Math.min(0.08, Math.abs(p.vy) / 5600);
    } else if (p.vy > 120) {
      targetTilt = Math.min(0.1, p.vy / 4800);
    }
  }
  p.animTilt = (p.animTilt || 0) + (targetTilt - (p.animTilt || 0)) * Math.min(1, dt * 16);

  // Pit fall check (with #8 True Checkpoint Flag Respawn & #2 Co-Op tether rescue)
  if (p.y > viewH + 80) {
    if (p === player2 && !player.downed) {
      damagePlayer(25, null, player2);
      if (!player2.downed) {
        player2.x = Math.max(40, player.x - 48);
        player2.y = player.y - 24;
        player2.vy = 0;
        player2.knockTimer = 0;
        player2.dashTimer = 0;
        player2.poundPending = false;
      }
    } else {
      const cp = engineState.lastCheckpoint;
      const pitDmg = engineState.difficulty?.id === 'kid' ? (engineState.difficulty?.pitDmg || 12) : 35;
      damagePlayer(pitDmg, null, p, { isHazard: true });
      if (engineState.gameState !== 'playing') return prevY;
      if (!p.downed) {
        p.x = cp ? cp.x : p.checkpointX;
        p.y = (cp ? cp.y : p.checkpointY) - 20;
        p.vy = 0;
        p.knockTimer = 0;
        p.dashTimer = 0;
        p.poundPending = false;
        if (cp && engineState.settings.checkpointRespawn !== false) {
          p.invuln = Math.max(p.invuln, 1.8);
          spawnPopup(p.x, p.y - 78, 'FLAG RESPAWN!', '#f59e0b', 1.1);
        }
        // Pull disaster chaser safely behind the respawn position so you never respawn trapped inside it
        if (cfg.chaser) {
          engineState.chaserX = Math.min(engineState.chaserX, p.x - 360);
        }
      }
    }
  }

  return prevY;
}

export function update(rawDt) {
  if (engineState.gameState !== 'playing') return;

  // #9 Dynamic Manga/Comic Cut-In Slash timer (always animates smoothly even during hit-stop or victory!)
  if (engineState.cutIn) {
    engineState.cutIn.timer -= rawDt;
    engineState.cutIn.elapsed += rawDt;
    if (engineState.cutIn.timer <= 0) {
      engineState.cutIn = null;
    }
  }

  // Wave 6 (#3): 3-beat comic multi-panel shatter crack & cascading explosion chain
  if (engineState.finisherShatter) {
    updateFinisherShatter(rawDt);
  }

  // #8 Hero Victory Poses & Boss-Kill Squad Celebration (1.45s celebratory sequence before scorecard!)
  if (engineState.victorySeq) {
    const vs = engineState.victorySeq;
    vs.timer -= rawDt;
    vs.elapsed += rawDt;
    const { w: vW, h: vH } = getViewSize();

    // Triumphant hero victory hop pose
    const hopCycle = (vs.elapsed * 2.6) % 1;
    const hopH = Math.sin(hopCycle * Math.PI) * 34;
    player.y = vs.heroBaseY - hopH;
    player.grounded = hopH < 2;
    player.vx = 0;
    player.vy = hopCycle < 0.5 ? -180 : 120;

    // Periodic fireworks bursts during victory sequence
    vs.fireworkTimer -= rawDt;
    if (vs.fireworkTimer <= 0) {
      vs.fireworkTimer = 0.38;
      const fx = player.x + (Math.random() - 0.5) * 320;
      const fy = Math.max(70, vs.heroBaseY - 130 - Math.random() * 110);
      const col = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      spawnParticles(fx, fy, col, 16);
      spawnRing(fx, fy, 88, col, 0.44);
    }

    // Update 48 colorful comic confetti pieces
    for (const c of vs.confetti) {
      c.x += (c.vx + Math.sin(vs.elapsed * 5 + c.rot) * 36) * rawDt;
      c.y += c.vy * rawDt;
      c.rot += c.vrot * rawDt;
      if (c.y > vH + 24) {
        c.y = -18;
        c.x = Math.random() * vW;
      }
    }

    // Animate Boss-Kill Squad siblings leaping into formation beside P1!
    for (const s of vs.squad) {
      const t = Math.max(0, vs.elapsed - s.delay);
      const leapFrac = Math.min(1, t / 0.42);
      s.x = s.startX + (s.targetX - s.startX) * leapFrac;
      if (leapFrac < 1) {
        s.y = s.groundY - Math.sin(leapFrac * Math.PI) * 92;
      } else {
        const joyHop = Math.abs(Math.sin((t - 0.42) * 7.5 + s.delay * 5)) * 22;
        s.y = s.groundY - joyHop;
      }
      s.sparkleCd -= rawDt;
      if (s.sparkleCd <= 0) {
        s.sparkleCd = 0.24;
        spawnParticles(s.x, s.y - 44, s.color, 3);
      }
    }

    // Keep explosions, particles, bursts, popups, rings & surface FX smooth during celebration
    if (engineState.shakeTimer > 0) engineState.shakeTimer = Math.max(0, engineState.shakeTimer - rawDt);
    if (engineState.barrierFlashTimer > 0) engineState.barrierFlashTimer = Math.max(0, engineState.barrierFlashTimer - rawDt);
    engineState.particles.forEach(pt => {
      pt.x += pt.vx * rawDt;
      pt.y += pt.vy * rawDt;
      pt.vy += 320 * rawDt;
      pt.life -= rawDt;
    });
    engineState.particles = engineState.particles.filter(pt => pt.life > 0);
    engineState.explosions.forEach(ex => { ex.life -= rawDt; });
    engineState.explosions = engineState.explosions.filter(ex => ex.life > 0);
    engineState.popups.forEach(pop => {
      pop.y += pop.vy * rawDt;
      pop.vy *= 0.94;
      pop.life -= rawDt;
    });
    engineState.popups = engineState.popups.filter(pop => pop.life > 0);
    engineState.comicBursts.forEach(b => { b.life -= rawDt; });
    engineState.comicBursts = engineState.comicBursts.filter(b => b.life > 0);
    engineState.rings.forEach(rg => {
      rg.life -= rawDt;
      rg.r += (rg.maxR - rg.r) * Math.min(1, rawDt * 12);
    });
    engineState.rings = engineState.rings.filter(rg => rg.life > 0);
    engineState.chainArcs.forEach(a => { a.life -= rawDt; });
    engineState.chainArcs = engineState.chainArcs.filter(a => a.life > 0);

    if (vs.timer <= 0) {
      const doneFn = vs.onFinish;
      engineState.victorySeq = null;
      player.y = vs.heroBaseY;
      player.grounded = true;
      player.vy = 0;
      if (typeof doneFn === 'function') doneFn();
    }
    return;
  }

  // #1 Cinematic Boss Intro Splash (1.5s at subtle 0.35x slow-mo!)
  let dt = rawDt * (hasMutator('turbo') ? 1.25 : 1.0); // Wave 7 Mutator: Turbo 1.25x!
  if (engineState.bossIntro) {
    engineState.bossIntro.timer -= rawDt;
    dt = rawDt * 0.35;
    if (engineState.bossIntro.timer <= 0) {
      engineState.bossIntro = null;
    }
  }

  // Wave 6 (#3): Interactive Boss Finisher Slow-Mo (0.24x dramatic slow-motion for up to 0.95s real-time!)
  if (engineState.finisherSlowMo > 0) {
    engineState.finisherSlowMo = Math.max(0, engineState.finisherSlowMo - rawDt);
    if (!engineState.boss || engineState.boss.hp <= 0) {
      engineState.finisherSlowMo = 0;
    } else {
      dt = Math.min(dt, rawDt * 0.24);
    }
  }

  // Wave 8 #8: Close Call Perfect Evade cinematic 0.28x slow-motion!
  if (engineState.closeCallTimer > 0) {
    engineState.closeCallTimer = Math.max(0, engineState.closeCallTimer - rawDt);
    dt = Math.min(dt, rawDt * 0.28);
  }

  // Micro hit-stop for weighty arcade impacts while keeping explosions/popups smooth
  if (engineState.hitStop > 0) {
    engineState.hitStop = Math.max(0, engineState.hitStop - rawDt);
    return;
  }

  const cfg = getActiveCfg();
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
  const { w: viewW, h: viewH } = getViewSize();
  const groundY = engineState.groundY || Math.max(420, Math.round(viewH - 96));

  if (player.assistCooldown > 0) player.assistCooldown = Math.max(0, player.assistCooldown - dt);
  if (engineState.assistStrike) {
    engineState.assistStrike.timer -= rawDt;
    if (engineState.assistStrike.timer <= 0) engineState.assistStrike = null;
  }
  if (engineState.splitToast) {
    engineState.splitToast.timer -= rawDt;
    if (engineState.splitToast.timer <= 0) engineState.splitToast = null;
  }

  // Scooby Mastery Passive: Quake Aftershock delayed molten shockwave rings
  if (engineState.aftershocks && engineState.aftershocks.length > 0) {
    const remaining = [];
    for (const as of engineState.aftershocks) {
      as.timer -= dt;
      if (as.timer > 0) {
        remaining.push(as);
      } else {
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.28);
        audio.sfx('krakoom');
        vibrate(55);
        spawnRing(as.x, as.y - 6, as.radius, '#f97316', 0.48);
        spawnRing(as.x, as.y - 6, Math.round(as.radius * 0.72), '#fde047', 0.38);
        spawnParticles(as.x, as.y - 8, '#f97316', 24);
        spawnParticles(as.x, as.y - 8, '#fde047', 12);
        spawnComicBurst(as.x, as.y - 68, 'AFTERSHOCK!', '#f97316');
        spawnPopup(as.x, as.y - 104, '🌋 AFTERSHOCK!', '#f97316', 1.2);
        engineState.enemies.forEach(e => {
          if (e.hp > 0 && Math.abs(e.x - as.x) < as.radius && Math.abs(e.y - as.y) < 230) {
            if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
            hitEnemy(e, as.dmg, as.x, {
              knock: 380,
              knockY: -340,
              kbTimer: 0.55,
              stun: as.stun,
              heavy: true,
              canCrit: true,
              color: '#f97316',
              verb: 'AFTERSHOCK!',
              styleTag: 'special',
              stylePts: 16
            });
          }
        });
        engineState.hazards.forEach(h => {
          if (h.kind === 'rescue_pod' && !h.rescued && Math.abs(h.x - as.x) < as.radius) {
            completeRescuePod(h, as.actor || player);
            return;
          }
          if (h.kind === 'switch' && !h.triggered && Math.abs(h.x - as.x) < as.radius) {
            triggerStageSwitch(h);
            return;
          }
          if ((h.kind === 'obstacle' || h.destructible || h.kind === 'tesla' || h.kind === 'downed_pole') && !h.destroyed && Math.abs(h.x - as.x) < as.radius) {
            smashHazard(h, 'AFTERSHOCK!');
          }
        });
        const boss = engineState.boss;
        if (boss && boss.hp > 0 && Math.abs(boss.x - as.x) < as.radius + 40) {
          damageBoss(Math.round(as.dmg * 0.85), boss.x, boss.y, '#f97316', { isFinisherMove: true, styleTag: 'special', stylePts: 16 });
        }
      }
    }
    engineState.aftershocks = remaining;
  }

  // #7 Zero-Gravity Bonus Bone Rush sub-room update
  if (engineState.bonusRoom) {
    const br = engineState.bonusRoom;
    br.timer -= rawDt;
    br.elapsed += rawDt;
    if (engineState.shakeTimer > 0) engineState.shakeTimer = Math.max(0, engineState.shakeTimer - dt);
    if (player.swapCooldown > 0) {
      player.swapCooldown = Math.max(0, player.swapCooldown - dt);
      if (player.swapCooldown <= 0) uiCallbacks.onHudUpdate();
    }
    if (player.swapFlashTimer > 0) player.swapFlashTimer = Math.max(0, player.swapFlashTimer - dt);

    for (const pl of engineState.platforms) {
      if (pl.kind === 'bonus_pad' && pl.bobAmp > 0) {
        pl.prevY = pl.y;
        pl.y = pl.baseY + Math.sin(br.elapsed * pl.bobSpeed + pl.bobPhase) * pl.bobAmp;
      }
    }
    for (const item of engineState.pickups) {
      if (!item.collected && item.bobAmp > 0) {
        item.y = item.baseY + Math.sin(br.elapsed * item.bobSpeed + item.bobPhase) * item.bobAmp;
      }
    }

    stepPlayerPhysics(player, engineState.selectedHeroId, keys, cfg, groundY, viewH, dt, false);
    if (player2.active) {
      const p2Axis = Number(gamepadState?.p2AxisX) || 0;
      stepPlayerPhysics(
        player2,
        player2.heroId,
        {
          left: keys.p2Left || keys2.left || p2Axis < -0.24,
          right: keys.p2Right || keys2.right || p2Axis > 0.24,
          up: keys.p2Up || keys2.up,
          atk: keys.p2Atk || keys2.atk
        },
        cfg,
        groundY,
        viewH,
        dt,
        false
      );
    }

    const brPlayers = getLivePlayers();
    for (const item of engineState.pickups) {
      if (item.collected) continue;
      // Generous magnet pull in Zero-G Bonus Rush
      for (const lp of brPlayers) {
        const mdx = lp.p.x - item.x;
        const mdy = lp.p.y - 32 - (item.y - 20);
        const md = Math.hypot(mdx, mdy);
        const rad = 115 + (upg.magnetPx || 0);
        if (md < rad && md > 2) {
          item.x += (mdx / md) * Math.min(md, 520 * dt);
          item.y += (mdy / md) * Math.min(md, 520 * dt);
          item.baseY = item.y;
          item.bobAmp = 0;
          break;
        }
      }
      const itemRect = getPickupRect(item);
      for (const lp of brPlayers) {
        if (rectsOverlap(getPlayerRect(lp.p), itemRect)) {
          item.collected = true;
          br.collectedBones++;
          engineState.score += 100;
          if (item.kind === 'bonus_cell') {
            player.od = Math.min(100, player.od + 20 * (upg.odGainMult || 1));
            audio.sfx('heal');
            spawnParticles(item.x, item.y - 18, '#38bdf8', 12);
            spawnPopup(item.x, item.y - 38, '+100 ⚡OD', '#38bdf8', 1.05);
          } else {
            audio.sfx('collect');
            spawnParticles(item.x, item.y - 18, '#fde047', 12);
            spawnPopup(item.x, item.y - 38, '+100 🦴', '#fde047', 1.05);
          }
          break;
        }
      }
    }

    engineState.particles.forEach(pt => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 200 * dt;
      pt.life -= dt;
    });
    engineState.particles = engineState.particles.filter(pt => pt.life > 0);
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

    const maxBrCam = Math.max(0, br.roomLen - viewW);
    const desiredBrCam = Math.max(0, Math.min(maxBrCam, player.x - viewW * 0.4));
    engineState.cameraX += (desiredBrCam - engineState.cameraX) * 0.14;

    if (br.timer <= 0 || br.collectedBones >= br.totalBones) {
      exitBonusRoom();
    } else {
      uiCallbacks.onHudUpdate();
    }
    return;
  }

  engineState.levelElapsed += dt;
  const elapsed = engineState.levelElapsed;

  // Wave 7 Mutator: Hero Roulette (auto-swap to a random distinct hero every 15s!)
  if (hasMutator('hero_roulette') && !engineState.victorySeq && !engineState.bonusRoom) {
    engineState.rouletteTimer = (engineState.rouletteTimer ?? 15) - dt;
    if (engineState.rouletteTimer <= 0) {
      engineState.rouletteTimer = 15;
      const pool = HEROES.filter(h => h.id !== engineState.selectedHeroId);
      if (pool.length > 0) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        swapHero(pick.id, true);
        spawnPopup(player.x, player.y - 118, '🎲 ROULETTE SWAP!', '#facc15', 1.15);
      }
    }
  }

  // Wave 7 Gameplay #10: Mid-Stage 10s Mini-Objective activation & countdown
  const mo = engineState.miniObjective;
  if (mo && !mo.completed && !mo.failed && !engineState.bonusRoom) {
    if (!mo.active && player.x >= mo.triggerX) {
      mo.active = true;
      mo.remainingSec = mo.duration || 10;
      audio.sfx('daily_fanfare');
      spawnPopup(player.x, player.y - 112, `🎯 ${mo.title}`, '#facc15', 1.24);
    } else if (mo.active) {
      mo.remainingSec -= dt;
      if (mo.remainingSec <= 0) {
        mo.remainingSec = 0;
        mo.active = false;
        mo.failed = true;
        spawnPopup(player.x, player.y - 102, 'OBJECTIVE MISSED!', '#94a3b8', 1.05);
      }
    }
  }
  // #9 Sample Speedrun Ghost position every 0.15s during normal campaign levels
  if (engineState.mode === 'campaign') {
    engineState.ghostSampleTimer += dt;
    if (engineState.ghostSampleTimer >= 0.15) {
      engineState.ghostSampleTimer -= 0.15;
      engineState.ghostSamples.push({
        t: Math.round(elapsed * 100) / 100,
        x: Math.round(player.x),
        y: Math.round(player.y),
        h: engineState.selectedHeroId
      });
    }
  }
  if (engineState.mode === 'boss_rush') {
    engineState.bossRushTimer += rawDt;
  }
  if (engineState.barrierFlashTimer > 0) engineState.barrierFlashTimer = Math.max(0, engineState.barrierFlashTimer - rawDt);
  if (engineState.barrierWarnCd > 0) engineState.barrierWarnCd = Math.max(0, engineState.barrierWarnCd - rawDt);
  if (engineState.endlessWaveBannerTimer > 0) engineState.endlessWaveBannerTimer = Math.max(0, engineState.endlessWaveBannerTimer - rawDt);
  if (engineState.lightningFlash > 0) engineState.lightningFlash = Math.max(0, engineState.lightningFlash - rawDt * 2.8);

  // Random atmospheric lightning flash in Saga 2 Superstorm (Lv 5-6)
  if (cfg.saga === 2 && (cfg.lv === 5 || cfg.lv === 6) && Math.random() < rawDt * 0.14) {
    engineState.lightningFlash = 0.85;
  }

  // #3 Family Overdrive Team Ultimate wave resolution
  if (engineState.ultimate) {
    engineState.ultimate.timer -= rawDt;
    // Keep enemy projectiles cleared during cut-in
    engineState.projectiles.forEach(pr => {
      if (!pr.friendly) {
        spawnParticles(pr.x, pr.y, '#fde047', 4);
        pr.life = 0;
      }
    });
    if (!engineState.ultimate.waveDamaged && engineState.ultimate.timer <= engineState.ultimate.duration - 0.45) {
      engineState.ultimate.waveDamaged = true;
      const ultDmg = Math.round(140 * (upg.specialMult || 1));
      const camCenter = engineState.cameraX + viewW * 0.5;
      const words = ['POW!', 'WHAM!', 'ZAP!', 'BASH!'];
      let idx = 0;
      engineState.enemies.forEach(e => {
        if (e.hp > 0 && Math.abs(e.x - camCenter) < 1100) {
          if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
          hitEnemy(e, ultDmg, camCenter, { knock: 380, knockY: -340, kbTimer: 0.55, stun: 1.5, heavy: true, color: '#facc15', verb: 'FAMILY!', styleTag: 'special', stylePts: 16 });
          spawnComicBurst(e.x, e.y - e.h - 14, words[idx++ % words.length], '#facc15');
        }
      });
      if (engineState.boss && engineState.boss.hp > 0 && Math.abs(engineState.boss.x - camCenter) < 1200) {
        // Wave 7 Balance #8: Cap single-Ultimate damage vs Saga Boss at 25% maxHp!
        const lv10Mult = getSafeHeroMastery(engineState.selectedHeroId)?.level >= 10 ? 1.2 : 1.0;
        const cappedBossUltDmg = Math.min(Math.round(ultDmg * lv10Mult), Math.round(engineState.boss.maxHp * 0.25));
        damageBoss(cappedBossUltDmg, engineState.boss.x, engineState.boss.y, '#facc15', { bypassShield: true, isFinisherMove: true, fromUltimate: true, styleTag: 'special', stylePts: 16 });
        spawnComicBurst(engineState.boss.x, engineState.boss.y - 44, 'WHAM!', '#facc15');
      }
      engineState.hazards.forEach(h => {
        if (h.kind === 'rescue_pod' && !h.rescued && Math.abs(h.x - camCenter) < 1000) {
          completeRescuePod(h, player);
        }
      });
      engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.5);
    }
    if (engineState.ultimate.timer <= 0) {
      engineState.ultimate = null;
    }
  }

  // #12 Boss Rush sequential boss chaining
  if (engineState.mode === 'boss_rush' && engineState.bossRushAdvanceTimer > 0) {
    engineState.bossRushAdvanceTimer -= rawDt;
    if (engineState.bossRushAdvanceTimer <= 0) {
      const nextIdx = engineState.bossRushIndex + 1;
      if (nextIdx < 4) {
        engineState.bossRushIndex = nextIdx;
        // Small 25% breather heal between bosses on the persistent health pool
        player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.25));
        if (player2.active && !player2.downed) {
          player2.hp = Math.min(player2.maxHp, player2.hp + Math.round(player2.maxHp * 0.25));
        }
        const nextBossCfg = getBossRushLevelConfig(nextIdx);
        preloadSagaAssets(nextBossCfg.saga);
        buildLevelFromConfig(nextBossCfg, { preserveHp: true, saveCampaign: false });
        return;
      } else {
        // Boss Rush Complete!
        const save = loadProgress();
        const prevBest = save.bossRushBestTime;
        const bestTime = prevBest === null || prevBest === undefined ? engineState.bossRushTimer : Math.min(prevBest, engineState.bossRushTimer);
        saveProgress({
          bestScore: Math.max(save.bestScore || 0, engineState.score),
          bossRushBestTime: Number(bestTime.toFixed(2)),
          ...(engineState.boss?.isEx || engineState.settings.exBossMode ? { exBossClears: { boss_rush: true } } : {})
        });
        awardAchievement('boss_rush_win');
        if (engineState.bossRushTimer < 180) {
          awardAchievement('boss_rush_fast');
        }
        recordProfileLeaderboard('boss_rush', {
          score: engineState.score,
          timeSec: engineState.bossRushTimer
        });
        audio.sfx('victory');
        playStageTrack('victory_dawn', { crossfadeSec: 0.8 }, 1);
        const summary = buildRunSummary(cfg, { stars: 3, isGameWin: true });
        if (typeof uiCallbacks.onLevelComplete === 'function') {
          engineState.gameState = 'paused';
          audio.setPaused(false);
          uiCallbacks.onLevelComplete(summary);
        } else {
          returnToMenu();
        }
        return;
      }
    }
  }

  // #12 Endless Survival wave loop
  if (engineState.mode === 'endless') {
    const aliveEnemies = engineState.enemies.some(e => e.hp > 0);
    if (!aliveEnemies) {
      if (engineState.endlessBreatherTimer <= 0) {
        engineState.endlessBreatherTimer = 2.2;
        const wavePts = Math.round(250 * engineState.endlessWave * (diff.scoreMult || 1));
        engineState.score += wavePts;
        player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.25));
        if (player2.active) {
          if (player2.downed) {
            player2.downed = false;
            player2.hp = Math.round(player2.maxHp * 0.5);
          } else {
            player2.hp = Math.min(player2.maxHp, player2.hp + Math.round(player2.maxHp * 0.25));
          }
        }
        audio.sfx('heal');
        spawnPopup(player.x, player.y - 96, `WAVE ${engineState.endlessWave} CLEAR! +25% HP`, '#4ade80', 1.2);
        const save = loadProgress();
        saveProgress({
          bestScore: Math.max(save.bestScore || 0, engineState.score),
          endlessBestScore: Math.max(save.endlessBestScore || 0, engineState.score),
          endlessBestWave: Math.max(save.endlessBestWave || 0, engineState.endlessWave)
        });
        if (engineState.endlessWave >= 5) {
          awardAchievement('endless_5');
        }
        recordProfileLeaderboard('endless', {
          score: engineState.score,
          timeSec: engineState.levelElapsed,
          wave: engineState.endlessWave
        });
      } else {
        engineState.endlessBreatherTimer -= rawDt;
        if (engineState.endlessBreatherTimer <= 0) {
          // Wave 7 Economy #10: Draft 1 of 3 Endless Perks every 3rd cleared wave!
          if (engineState.endlessWave % 3 === 0 && !engineState.awaitingEndlessPerk && typeof uiCallbacks.onEndlessPerkDraft === 'function') {
            try {
              recordEndlessWaveMilestone(engineState.endlessWave);
            } catch (_) {}
            const pool = Array.isArray(ENDLESS_PERKS) ? [...ENDLESS_PERKS] : [];
            for (let i = pool.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [pool[i], pool[j]] = [pool[j], pool[i]];
            }
            const choices = pool.slice(0, 3);
            engineState.awaitingEndlessPerk = true;
            engineState.gameState = 'paused';
            audio.setPaused(true);
            uiCallbacks.onEndlessPerkDraft({ wave: engineState.endlessWave, choices });
            return;
          }
          engineState.endlessWave++;
          const nextWaveCfg = getEndlessWaveConfig(engineState.endlessWave);
          engineState.activeCfg = nextWaveCfg;
          preloadSagaAssets(nextWaveCfg.saga);
          playStageTrack(getStageMusicKey(nextWaveCfg), { crossfadeSec: 0.9 }, nextWaveCfg.saga);
          engineState.endlessWaveBannerTimer = 2.0;
          spawnEndlessWaveEnemies(engineState.endlessWave, groundY, nextWaveCfg);
          spawnPopup(player.x, player.y - 104, `⚔️ WAVE ${engineState.endlessWave}!`, '#facc15', 1.3);
        }
      }
    }
  }

  if (engineState.comboTimer > 0) {
    engineState.comboTimer -= dt;
    if (engineState.comboTimer <= 0) engineState.combo = 0;
  }

  // Wave 6 (#5): Combo Style Rank gentle decay (-10/s after 2.8s without combat)
  if (engineState.styleFlashTimer > 0) {
    engineState.styleFlashTimer = Math.max(0, engineState.styleFlashTimer - rawDt);
  }
  if (engineState.styleDecayTimer > 0) {
    engineState.styleDecayTimer = Math.max(0, engineState.styleDecayTimer - dt);
  } else if (engineState.stylePoints > 0) {
    const decayMult = engineState.badgeBonuses?.styleDecayMult || 1.0;
    engineState.stylePoints = Math.max(0, engineState.stylePoints - 10 * decayMult * dt);
    const decayedTier = getStyleTierForPoints(engineState.stylePoints);
    engineState.styleRank = decayedTier ? decayedTier.id : null;
    if (engineState.stylePoints <= 0) {
      engineState.lastStyleTag = null;
    }
  }

  if (player.swapCooldown > 0) {
    player.swapCooldown = Math.max(0, player.swapCooldown - dt);
    if (player.swapCooldown <= 0) uiCallbacks.onHudUpdate();
  }
  if (player.swapFlashTimer > 0) player.swapFlashTimer = Math.max(0, player.swapFlashTimer - dt);
  if (engineState.shakeTimer > 0) engineState.shakeTimer -= dt;

  if (player.odActive) {
    player.odTimer -= dt;
    if (player.odTimer <= 0) {
      player.odActive = false;
      syncAudioDynamicState({ overdrive: false });
    }
  }

  // Wave 8 #10: Playable Cinematic Micro-Set-Pieces (Collapsing Overpass, Blackout, Zero-G Pocket)
  let curBanner = null;
  if (!engineState.bonusRoom && Array.isArray(engineState.setPieces)) {
    for (const sp of engineState.setPieces) {
      if (player.x >= sp.xStart - 60 && player.x <= sp.xEnd + 60) {
        curBanner = { kind: sp.kind, title: sp.title };
      }
      if (sp.kind === 'collapsing_bridge') {
        if (!sp.triggered && player.x >= sp.xStart) {
          sp.triggered = true;
          sp.crumbleX = sp.xStart;
          engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.3);
          audio.sfx('krakoom');
          spawnPopup(player.x, player.y - 108, '⚠️ BRIDGE COLLAPSING! RUN!', '#f97316', 1.24);
        }
        if (sp.triggered) {
          sp.crumbleX = Math.min(sp.xEnd + 80, (sp.crumbleX ?? sp.xStart) + 215 * dt);
          for (const pl of engineState.platforms) {
            if (!pl.isCollapseStrip || pl.fallen) continue;
            if (pl.x <= sp.crumbleX) {
              pl.crumbleTimer = Math.max(pl.crumbleTimer || 0, 0.35);
              pl.collapseAge = (pl.collapseAge || 0) + dt;
              if (Math.random() < 0.35) spawnParticles(pl.x + Math.random() * pl.w, pl.y + pl.h * 0.5, '#f59e0b', 1);
              if (pl.collapseAge >= 0.45) {
                pl.fallen = true;
                spawnParticles(pl.x + pl.w * 0.5, pl.y + 12, '#78716c', 12);
                emitDustPuffs(pl.x + pl.w * 0.5, pl.y + 12, 4);
              }
            }
          }
        }
      }
    }
  }
  engineState.activeSetPieceBanner = curBanner;

  // Update dynamic platforms (crumble timers + Saga 4 Floating Obsidian Monoliths) & synced pickups
  for (const pl of engineState.platforms) {
    if (pl.fallen) continue;
    if (pl.kind === 'crumble' && !pl.isCollapseStrip && pl.crumbleTimer > 0) {
      pl.crumbleTimer += dt;
      if (pl.crumbleTimer > 1.3) pl.fallen = true;
    }
    if (pl.kind === 'monolith' && pl.bobAmp > 0) {
      pl.prevY = pl.y;
      pl.y = pl.baseY + Math.sin(elapsed * pl.bobSpeed + pl.bobPhase) * pl.bobAmp;
    }
  }
  for (const item of engineState.pickups) {
    if (!item.collected && item.bobAmp > 0) {
      item.y = item.baseY + Math.sin(elapsed * item.bobSpeed + item.bobPhase) * item.bobAmp;
    }
  }

  const boss = engineState.boss;
  const bossLocked = Boolean(boss && boss.hp > 0);

  // Step P1 physics
  const p1PrevY = stepPlayerPhysics(player, engineState.selectedHeroId, keys, cfg, groundY, viewH, dt, bossLocked);
  if (engineState.gameState !== 'playing') return;

  // Step P2 physics (2-Player Local Co-Op)
  let p2PrevY = player2.y;
  if (player2.active) {
    const p2Axis = Number(gamepadState?.p2AxisX) || 0;
    const p2Input = {
      left: keys.p2Left || keys2.left || p2Axis < -0.24,
      right: keys.p2Right || keys2.right || p2Axis > 0.24,
      up: keys.p2Up || keys2.up,
      atk: keys.p2Atk || keys2.atk
    };
    p2PrevY = stepPlayerPhysics(player2, player2.heroId, p2Input, cfg, groundY, viewH, dt, bossLocked);
    if (engineState.gameState !== 'playing') return;

    // Co-Op Bubble Rescue: automatically rescue P2 if >720px behind P1!
    if (!player.downed && player.x - player2.x > 720) {
      triggerP2BubbleRescue();
    } else if (player.downed && !player2.downed && player2.x - player.x > 620) {
      player.x = Math.max(40, player2.x - 68);
      player.y = player2.y - 16;
    }

    // Co-Op Revive check: walking over a downed teammate revives them with 50% HP!
    const pairDist = Math.hypot(player.x - player2.x, player.y - player2.y);
    if (pairDist < 72) {
      if (player.downed && !player2.downed) {
        player.downed = false;
        player.hp = Math.max(1, Math.round(player.maxHp * 0.5));
        player.invuln = 2.0;
        audio.sfx('revive');
        spawnRing(player.x, player.y - 34, 88, '#4ade80', 0.45);
        spawnParticles(player.x, player.y - 34, '#4ade80', 18);
        spawnPopup(player.x, player.y - 88, '💚 P1 REVIVED!', '#4ade80', 1.2);
      } else if (player2.downed && !player.downed) {
        player2.downed = false;
        player2.hp = Math.max(1, Math.round(player2.maxHp * 0.5));
        player2.invuln = 2.0;
        audio.sfx('revive');
        spawnRing(player2.x, player2.y - 34, 88, '#4ade80', 0.45);
        spawnParticles(player2.x, player2.y - 34, '#4ade80', 18);
        spawnPopup(player2.x, player2.y - 88, '💚 P2 REVIVED!', '#4ade80', 1.2);
      }
    }

    // Wave 6 (#6): 2P Co-Op Shoulder Bounce (check both P1-on-P2 and P2-on-P1!)
    if (!player.downed && !player2.downed) {
      const tryShoulderBounce = (top, base) => {
        if (
          top.vy > 60 &&
          Math.abs(top.x - base.x) < 42 &&
          top.y >= base.y - 98 &&
          top.y <= base.y - 38 &&
          (top.bounceCd || 0) <= 0
        ) {
          top.vy = -760;
          top.grounded = false;
          top.jumpCutReady = false;
          top.jumps = Math.max(0, (top.jumps || 1) - 1);
          top.jumpsLeft = (top.jumpsLeft || 0) + 1;
          top.bonusAirJumps = Math.min(1, (top.bonusAirJumps || 0) + 1);
          top.bounceCd = 0.45;
          base.landSquash = Math.max(base.landSquash || 0, 0.85);
          audio.sfx('bounce_coop');
          addStylePoints(16, 'coop');
          spawnRing(base.x, base.y - 54, 72, '#facc15', 0.34);
          spawnParticles(base.x, base.y - 54, '#fde047', 14);
          spawnComicBurst(top.x, top.y - 86, '🤝 BOUNCE!', '#facc15');
          spawnPopup(top.x, top.y - 118, '🤝 BOUNCE!', '#fde047', 1.15);
          vibrate(40);
          return true;
        }
        return false;
      };
      if (!tryShoulderBounce(player, player2)) {
        tryShoulderBounce(player2, player);
      }
    }

    // Wave 6 (#6): 2P Co-Op Rescue Toss Golden Comet Collisions (95 dmg + heavy knockback + "WHAM!" starburst!)
    if (!player2.downed && (player2.tossTimer || 0) > 0) {
      if (!player2.tossHitSet) player2.tossHitSet = new Set();
      const cometRect = { x: player2.x - 42, y: player2.y - 86, w: 84, h: 88 };
      for (const e of engineState.enemies) {
        if (
          e.hp > 0 &&
          !player2.tossHitSet.has(e) &&
          rectsOverlap(cometRect, { x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h })
        ) {
          player2.tossHitSet.add(e);
          if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
          hitEnemy(e, 95, player2.x - (player2.facing || 1) * 40, {
            knock: 420,
            knockY: -360,
            kbTimer: 0.58,
            stun: 0.9,
            heavy: true,
            canCrit: true,
            color: '#facc15',
            verb: 'WHAM!',
            styleTag: 'coop',
            stylePts: 16
          });
          spawnComicBurst(e.x, e.y - e.h - 14, 'WHAM!', '#facc15');
          spawnRing(e.x, e.y - e.h * 0.5, 96, '#fde047', 0.36);
          audio.sfx('hit');
        }
      }
      for (const h of engineState.hazards) {
        if (
          h.kind === 'rescue_pod' &&
          !h.rescued &&
          rectsOverlap(cometRect, { x: h.x - (h.w || 64) * 0.55, y: h.y - (h.h || 86), w: (h.w || 64) * 1.1, h: h.h || 86 })
        ) {
          completeRescuePod(h, player2);
          spawnComicBurst(h.x, h.y - (h.h || 86) - 18, 'WHAM!', '#facc15');
        }
      }
      if (
        boss &&
        boss.hp > 0 &&
        !player2.tossHitSet.has(boss) &&
        rectsOverlap(cometRect, { x: boss.x - boss.w * 0.5, y: boss.y - boss.h * 0.5, w: boss.w, h: boss.h })
      ) {
        player2.tossHitSet.add(boss);
        damageBoss(95, player2.x, player2.y - 36, '#facc15', { isFinisherMove: true, styleTag: 'coop', stylePts: 16 });
        spawnComicBurst(boss.x, boss.y - 36, 'WHAM!', '#facc15');
      }
    } else if (Array.isArray(player2.tossTrail) && player2.tossTrail.length > 0) {
      player2.tossTrail.shift();
    }
  }

  const livePlayers = getLivePlayers();
  const pRect = getPlayerRect(player);

  // Disaster Chaser (Levels 7 Pyroclastic Flow & Level 9 Megatsunami)
  // Elastic rubber-banding + Blast-Out Escape Impulse so you can NEVER get trapped inside or behind it!
  if (cfg.chaser) {
    const leadX = livePlayers.reduce((mx, lp) => Math.max(mx, lp.p.x), player.x);
    const gap = leadX - engineState.chaserX;
    // Wave 7 Balance #6: scale chaser rubber-band speed slightly to active hero speed
    const leadHeroSpd = getHeroById(engineState.selectedHeroId)?.speed || 345;
    const chaserScale = Math.max(0.84, Math.min(1.0, leadHeroSpd / 345));
    const chaserSpeed = (gap > 520 ? 235 : gap < 180 ? 152 : 178) * chaserScale;
    engineState.chaserX = Math.min(cfg.length - 260, engineState.chaserX + chaserSpeed * dt);

    let triggeredBlastOut = false;
    for (const lp of livePlayers) {
      if (lp.p.x - 32 < engineState.chaserX) {
        if (lp.isP2 && !player.downed) {
          triggerP2BubbleRescue();
          continue;
        }
        const isTsunami = cfg.lv === 9;
        // Fair damage only when not already invulnerable (no instant multi-tick death)
        if (lp.p.invuln <= 0) {
          damagePlayer(22, engineState.chaserX, lp.p);
        }
        // Always catapult hero cleanly OUT IN FRONT of the flow with full movement control!
        if (!lp.p.downed && engineState.gameState === 'playing') {
          lp.p.x = Math.min(cfg.length - 120, Math.max(lp.p.x, engineState.chaserX + 90));
          lp.p.vx = 480;
          lp.p.vy = -370;
          lp.p.onGround = false;
          lp.p.knockTimer = 0; // Keep immediate air & sprint control so player can escape!
          lp.p.invuln = Math.max(lp.p.invuln, 1.35);
          spawnParticles(lp.p.x - 18, lp.p.y - 34, isTsunami ? '#38bdf8' : '#f97316', 18);
          spawnRing(lp.p.x - 12, lp.p.y - 34, 85, isTsunami ? '#67e8f9' : '#facc15', 0.35);
          spawnPopup(
            lp.p.x,
            lp.p.y - 84,
            isTsunami ? '🌊 WAVE BOOST! RUN!' : '🔥 BLASTED FREE! RUN!',
            isTsunami ? '#38bdf8' : '#facc15',
            1.15
          );
          triggeredBlastOut = true;
        }
      }
    }
    if (triggeredBlastOut) {
      // Briefly recoil the disaster wall back so the player has clear room to sprint away
      engineState.chaserX = Math.max(-260, engineState.chaserX - 115);
      engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.25);
    }
  }

  // Pickups (Unified center-based hitbox + Medkit +24px pad & +35+bonusHeal HP + #4 Hidden Collectibles)
  for (const item of engineState.pickups) {
    if (item.collected) continue;
    const isCollectible = item.type === 'collectible' || item.kind === 'collectible';
    const iw = item.w || 40;
    const ih = item.h || 40;

    // Magnet pull (Charlie innate + Charlie Lv 5 +70px radar magnet + Scout Magnet Pulse upgrade for all heroes!)
    if (item.kind !== 'flag' && item.kind !== 'vehicle') {
      for (const lp of livePlayers) {
        const cMastery = lp.heroId === 'charlie' ? getSafeHeroMastery('charlie') : null;
        const charlieLv5Magnet = cMastery?.passiveUnlocked && cMastery?.isLv5 ? 70 : 0;
        const charlieBase = lp.heroId === 'charlie' ? (lp.p.magnetTimer > 0 ? 300 : 95) + charlieLv5Magnet : 0;
        const magnetR = charlieBase + (upg.magnetPx || 0) + (engineState.badgeBonuses?.extraMagnet || 0) + (engineState.mode === 'endless' ? (engineState.endlessPerks?.magnetBonus || 0) : 0);
        if (magnetR > 0) {
          const mdx = lp.p.x - item.x;
          const mdy = lp.p.y - 30 - (item.y - ih * 0.5);
          const md = Math.hypot(mdx, mdy);
          if (md < magnetR && md > 2) {
            const pull = Math.min(md, 600 * dt);
            item.x += (mdx / md) * pull;
            item.y += (mdy / md) * pull;
            item.baseY = item.y;
            item.bobAmp = 0;
            break;
          }
        }
      }
    }

    const itemRect = getPickupRect(item);
    for (const lp of livePlayers) {
      if (rectsOverlap(getPlayerRect(lp.p), itemRect)) {
        item.collected = true;
        const cPickMastery = lp.heroId === 'charlie' ? getSafeHeroMastery('charlie') : null;
        const pickupScoreMult = cPickMastery?.passiveUnlocked && cPickMastery?.isLv5 ? 1.15 : 1;
        if (isCollectible) {
          engineState.collectiblesFound = Math.min(3, engineState.collectiblesFound + 1);
          const pts = Math.round(300 * (diff.scoreMult || 1) * pickupScoreMult);
          engineState.score += pts;
          audio.sfx('collect');
          spawnParticles(item.x, item.y - 20, '#facc15', 18);
          spawnRing(item.x, item.y - 20, 72, '#fde047', 0.42);
          spawnComicBurst(item.x, item.y - 44, 'SECRET!', '#facc15');
          spawnPopup(item.x, item.y - 72, `★ SECRET FOUND! (${engineState.collectiblesFound}/3) +${pts}`, '#fde047', 1.18);
          awardHeroXp(lp.heroId, 30);
          if (engineState.collectiblesFound >= 3) {
            awardAchievement('bone_hunter');
          }
        } else if (item.kind === 'vehicle') {
          const vType = item.vehicleType || 'suv';
          lp.p.vehicle = { type: vType, hp: 2, maxHp: 2, shotCd: 0, bouncePhase: 0 };
          lp.p.invuln = Math.max(lp.p.invuln, 0.8);
          audio.sfx('buy');
          const vLabel =
            vType === 'raft' ? '🚤 TURBO RAFT!' :
            vType === 'skiff' ? '🛸 HOVER SKIFF!' :
            '🚙 ESCAPE SUV!';
          const vCol = vType === 'raft' ? '#06b6d4' : vType === 'skiff' ? '#22d3ee' : '#f97316';
          spawnRing(item.x, item.y - 30, 115, vCol, 0.44);
          spawnParticles(item.x, item.y - 30, vCol, 22);
          spawnComicBurst(item.x, item.y - 68, 'RIDE ON!', vCol);
          spawnPopup(item.x, item.y - 102, vLabel, vCol, 1.28);
          awardAchievement('vehicle_ace');
        } else if (item.kind === 'medkit') {
          const healAmt = 35 + (upg.bonusHeal || 0);
          lp.p.hp = Math.min(lp.p.maxHp, lp.p.hp + healAmt);
          engineState.score += Math.round(100 * (diff.scoreMult || 1) * pickupScoreMult);
          audio.sfx('heal');
          spawnParticles(item.x, item.y - 16, '#22c55e', 14);
          spawnPopup(item.x, item.y - 36, `+${healAmt} HP!`, '#4ade80', 1.1);
        } else if (item.kind === 'cell') {
          const odGain = 35 * (upg.odGainMult || 1);
          player.od = Math.min(100, player.od + odGain);
          engineState.score += Math.round(120 * (diff.scoreMult || 1) * pickupScoreMult);
          audio.sfx('heal');
          spawnParticles(item.x, item.y - 16, '#38bdf8', 12);
          spawnPopup(item.x, item.y - 36, '+OD CHARGE!', '#38bdf8', 1.0);
        } else if (item.kind === 'flag') {
          player.checkpointX = item.x;
          player.checkpointY = item.y;
          engineState.lastCheckpoint = { x: item.x, y: item.y };
          engineState.score += Math.round(250 * (diff.scoreMult || 1) * pickupScoreMult);
          audio.sfx('heal');
          spawnParticles(item.x, item.y - 30, '#f59e0b', 16);
          spawnPopup(item.x, item.y - 68, 'CHECKPOINT! +250', '#fb923c', 1.15);
          triggerBanterOnce('checkpoint');
          // #9 Live Checkpoint Split Comparison vs PB Ghost
          if (engineState.mode === 'campaign') {
            const splitIdx = engineState.ghostSplits.length;
            const curT = Number(elapsed.toFixed(2));
            engineState.ghostSplits.push(curT);
            const pbSplit = engineState.ghostData?.splits?.[splitIdx];
            if (Number.isFinite(pbSplit)) {
              showSplitToast(curT - pbSplit, false);
            }
          }
        }
        break;
      }
    }
  }

  // Hazards (Saga 1 Lift Beams, Saga 2 Lightning, Saga 3 Laser Gates/Crushers/Tesla, Saga 4 Portals)
  const fireMult = diff.enemyFireMult || 1;
  for (const h of engineState.hazards) {
    if (h.bossProp && h.destroyed && h.respawnTimer > 0) {
      h.respawnTimer -= dt;
      if (h.respawnTimer <= 0) {
        h.destroyed = false;
        h.hp = h.maxHp || 50;
        h.respawnTimer = 0;
        spawnRing(h.x, h.y - 38, 64, '#38bdf8', 0.35);
      }
      continue;
    }
    if (h.destroyed) continue;
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);

    // Wave 8 #7: Interactive Traversal Toys (zipline, launch_pad, rift_mirror)
    if (h.kind === 'zipline') {
      const zLen = Math.max(1, Math.hypot(h.x2 - h.x1, h.y2 - h.y1));
      for (const lp of livePlayers) {
        if (lp.p.ziplineRef || (lp.p.ziplineCd || 0) > 0 || lp.p.grounded || lp.p.downed) continue;
        // Project hero hand position onto zipline segment
        const hx = lp.p.x;
        const hy = lp.p.y - lp.p.h * 0.72;
        const t = Math.max(0, Math.min(1, ((hx - h.x1) * (h.x2 - h.x1) + (hy - h.y1) * (h.y2 - h.y1)) / (zLen * zLen)));
        if (t > 0.9) continue;
        const sag = Math.sin(t * Math.PI) * 18;
        const zx = h.x1 + (h.x2 - h.x1) * t;
        const zy = h.y1 + (h.y2 - h.y1) * t + sag;
        if (Math.hypot(hx - zx, hy - zy) < 42) {
          lp.p.ziplineRef = h;
          lp.p.ziplineT = t;
          lp.p.downSlamActive = false;
          lp.p.grounded = false;
          audio.sfx('zipline_spark');
          spawnParticles(zx, zy, '#fde047', 10);
          spawnPopup(lp.p.x, lp.p.y - 84, '⚡ ZIPLINE!', '#fde047', 1.05);
        }
      }
      continue;
    }

    if (h.kind === 'launch_pad') {
      if (h.bounceAnim > 0) h.bounceAnim = Math.max(0, h.bounceAnim - dt);
      if (h.cd > 0) h.cd = Math.max(0, h.cd - dt);
      const padRect = { x: h.x - (h.w || 68) * 0.5, y: h.y - 32, w: h.w || 68, h: 36 };
      for (const lp of livePlayers) {
        if ((h.cd || 0) <= 0 && rectsOverlap(getPlayerRect(lp.p), padRect)) {
          lp.p.vy = h.launchVy || -880;
          lp.p.grounded = false;
          lp.p.jumps = 1;
          lp.p.jumpCutReady = false;
          h.bounceAnim = 0.35;
          h.cd = 0.35;
          audio.sfx('launch_pad');
          spawnRing(h.x, h.y - 16, 76, '#22d3ee', 0.34);
          emitDustPuffs(h.x, h.y, 6);
          spawnPopup(lp.p.x, lp.p.y - 88, '🚀 LAUNCH!', '#67e8f9', 1.18);
        }
      }
      continue;
    }

    if (h.kind === 'rift_mirror') {
      const mRect = { x: h.x - (h.w || 44) * 0.5, y: h.y - (h.h || 96), w: h.w || 44, h: h.h || 96 };
      for (const lp of livePlayers) {
        if ((lp.p.riftWarpCd || 0) <= 0 && rectsOverlap(getPlayerRect(lp.p), mRect)) {
          lp.p.x = h.pairX;
          lp.p.y = h.pairY - 12;
          lp.p.vy = Math.min(lp.p.vy, -240);
          lp.p.grounded = false;
          lp.p.riftWarpCd = 0.65;
          audio.sfx('rift_warp');
          spawnRing(h.x, h.y - 48, 68, '#c084fc', 0.34);
          spawnRing(h.pairX, h.pairY - 48, 82, '#38bdf8', 0.38);
          spawnParticles(h.pairX, h.pairY - 48, '#c084fc', 16);
          spawnPopup(lp.p.x, lp.p.y - 92, '🌀 RIFT WARP!', '#c084fc', 1.15);
        }
      }
      continue;
    }

    // Wave 7 Balance #6: Chaser stage speed_pad road boosts!
    if (h.kind === 'speed_pad') {
      const spRect = { x: h.x - (h.w || 96) * 0.5, y: h.y - 28, w: h.w || 96, h: 32 };
      for (const lp of livePlayers) {
        if ((lp.p.speedBoostTimer || 0) <= 0.2 && rectsOverlap(getPlayerRect(lp.p), spRect)) {
          lp.p.speedBoostTimer = h.boostDur || 1.4;
          lp.p.speedBoostMult = h.boostMult || 1.38;
          lp.p.vx = Math.max(lp.p.vx, (getHeroById(lp.heroId)?.speed || 345) * lp.p.speedBoostMult);
          audio.sfx('perk_pick');
          spawnRing(h.x, h.y - 16, 68, '#22d3ee', 0.3);
          spawnPopup(lp.p.x, lp.p.y - 88, '⚡ SPEED PAD!', '#67e8f9', 1.15);
        }
      }
      continue;
    }

    // Wave 7 Gameplay #2: Hero-specific world obstacles (heavy_door, sonic_glass, laser_duct)
    if (h.kind === 'heavy_door' || h.kind === 'sonic_glass') {
      const oRect = { x: h.x - (h.w || 60) * 0.5, y: h.y - (h.h || 112), w: h.w || 60, h: h.h || 112 };
      for (const lp of livePlayers) {
        if (rectsOverlap(getPlayerRect(lp.p), oRect)) {
          // Gentle pushback wall until breached!
          if (lp.p.x < h.x) lp.p.x = oRect.x - 18;
          else lp.p.x = oRect.x + oRect.w + 18;
          lp.p.vx = 0;
        }
      }
      continue;
    }

    if (h.kind === 'laser_duct') {
      const ldRect = { x: h.x - (h.w || 88) * 0.44, y: h.y - (h.h || 64) + 12, w: (h.w || 88) * 0.88, h: (h.h || 64) - 12 };
      for (const lp of livePlayers) {
        const charlieSlip = lp.heroId === 'charlie' && lp.p.grounded && (lp.p.specTimer > 0 || Math.abs(lp.p.vx) > 210);
        if (!charlieSlip && rectsOverlap(getPlayerRect(lp.p), ldRect)) {
          damagePlayer(18, h.x, lp.p, { isHazard: true });
        }
      }
      continue;
    }

    // Wave 7 Gameplay #5: Boss arena interactive set-pieces
    if (h.bossProp) {
      if (h.kind === 'boss_magma_vent') {
        h.ventTimer = (h.ventTimer || 0) + dt;
        h.active = (h.ventTimer % (h.cyclePeriod || 3.4)) < (h.activeWindow || 1.3);
        h.warning = !h.active && (h.ventTimer % (h.cyclePeriod || 3.4)) > (h.cyclePeriod || 3.4) - 0.6;
      }
      continue;
    }

    if (h.kind === 'bonus_portal') {
      if (!h.entered && !engineState.bonusRoom) {
        const bpRect = { x: h.x - (h.w || 72) * 0.5, y: h.y - (h.h || 96), w: h.w || 72, h: h.h || 96 };
        for (const lp of livePlayers) {
          if (rectsOverlap(getPlayerRect(lp.p), bpRect)) {
            enterBonusRoom(h);
            return;
          }
        }
      }
      continue;
    }

    // #7 Rescuable Maple Street Neighbor / Stasis Pod (never harms heroes; Vehicle ram shatters immediately!)
    if (h.kind === 'rescue_pod') {
      if (!h.rescued) {
        const podRect = { x: h.x - (h.w || 64) * 0.55, y: h.y - (h.h || 86), w: (h.w || 64) * 1.1, h: h.h || 86 };
        for (const lp of livePlayers) {
          if (lp.p.vehicle && rectsOverlap(getPlayerRect(lp.p), podRect)) {
            completeRescuePod(h, lp.p);
            engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.16);
            break;
          }
        }
      }
      continue;
    }

    if (h.kind === 'lift_beam') {
      let anyInside = false;
      for (const lp of livePlayers) {
        const inBeam = Math.abs(lp.p.x - h.x) < h.w * 0.5 && lp.p.y > h.y - h.h - 12 && lp.p.y <= h.y + 4;
        if (inBeam) {
          anyInside = true;
          const topY = h.y - h.h;
          if (lp.p.y > topY + 30) {
            lp.p.vy = Math.max(lp.p.vy - 2900 * dt, -340);
          } else {
            lp.p.vy = Math.min(lp.p.vy, 30);
          }
          lp.p.grounded = false;
          if (Math.random() < 0.3) spawnParticles(lp.p.x, lp.p.y - 10, '#86efac', 1);
        }
      }
      h.playerInside = anyInside;
      continue;
    }

    if (h.kind === 'lightning') {
      const tCycle = (elapsed + h.phase) % h.cyclePeriod;
      const strikeAt = h.cyclePeriod - 0.24;
      const wasActive = h.active;
      h.warning = tCycle > strikeAt - 0.95 && tCycle < strikeAt;
      h.active = tCycle >= strikeAt;
      if (h.active && !wasActive && Math.abs(h.x - getPrimaryTargetX()) < 760) {
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.12);
        engineState.lightningFlash = Math.max(engineState.lightningFlash, 0.45);
        spawnParticles(h.x, h.y - 6, '#fde047', 14);
        audio.sfx('hit');
      }
      if (h.active) {
        for (const lp of livePlayers) {
          if (Math.abs(lp.p.x - h.x) < h.w * 0.5 + 10) damagePlayer(22, h.x, lp.p);
        }
      }
      continue;
    }

    if (h.kind === 'downed_pole') {
      const tCycle = (elapsed + (h.phase || 0)) % (h.cyclePeriod || 2.6);
      const actWin = h.activeWindow || 1.15;
      h.active = tCycle < actWin;
      h.warning = !h.active && tCycle > (h.cyclePeriod || 2.6) - 0.45;
      if (h.active) {
        const dRect = { x: h.x - h.w * 0.46, y: h.y - 36, w: h.w * 0.92, h: 36 };
        for (const lp of livePlayers) {
          if (lp.p.vehicle?.type === 'skiff') continue;
          if (rectsOverlap(getPlayerRect(lp.p), dRect)) damagePlayer(18, h.x, lp.p);
        }
      }
      continue;
    }

    if (h.kind === 'tesla') {
      h.fireCd = (h.fireCd ?? 1.8) - dt;
      h.charging = h.fireCd < 0.55;
      if (h.fireCd <= 0) {
        h.fireCd = 2.6 * fireMult;
        const tgt = livePlayers.reduce((best, cur) => (!best || Math.abs(cur.p.x - h.x) < Math.abs(best.p.x - h.x) ? cur : best), null)?.p || player;
        if (Math.abs(tgt.x - h.x) < 560) {
          const ex = h.x;
          const ey = h.y - h.h + 8;
          const aim = Math.atan2(tgt.y - 36 - ey, tgt.x - ex);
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
      for (const lp of livePlayers) {
        if (rectsOverlap(getPlayerRect(lp.p), tRect)) damagePlayer(16, h.x, lp.p);
      }
      continue;
    }

    if (h.kind === 'portal') {
      h.spin = (h.spin || 0) + dt * 3;
      let nearest = player;
      let nearestD = Infinity;
      for (const lp of livePlayers) {
        const dx = h.x - lp.p.x;
        const dy = h.y - (lp.p.y - 34);
        const d = Math.hypot(dx, dy);
        if (d < nearestD) {
          nearestD = d;
          nearest = lp.p;
        }
        if (d < 180 && d > 1 && lp.p.dashTimer <= 0) {
          lp.p.x += (dx / d) * (1 - d / 180) * 130 * dt;
        }
        if (d < h.r + 14) damagePlayer(18, h.x, lp.p);
      }
      h.fireCd = (h.fireCd ?? 1.6) - dt;
      if (h.fireCd <= 0) {
        h.fireCd = 3.6 * fireMult;
        if (Math.abs(h.x - nearest.x) < 620) {
          const aim = Math.atan2(nearest.y - 36 - h.y, nearest.x - h.x);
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

    if (h.kind === 'switch') {
      if (!h.triggered) {
        const swRect = { x: h.x - (h.w || 46) * 0.55, y: h.y - (h.h || 56), w: (h.w || 46) * 1.1, h: h.h || 56 };
        for (const lp of livePlayers) {
          if (rectsOverlap(getPlayerRect(lp.p), swRect)) {
            triggerStageSwitch(h);
            break;
          }
        }
      }
      continue;
    }

    if (h.kind === 'trap_crate') {
      if (h.dropped && !h.crushed) {
        h.vy = (h.vy || 0) + 1850 * dt;
        h.y += h.vy * dt;
        const cw = h.w || 74;
        const ch = h.h || 64;
        if (!h.crushedSet) h.crushedSet = new Set();
        // Crush any enemy directly underneath while plummeting
        for (const e of engineState.enemies) {
          if (e.hp > 0 && !h.crushedSet.has(e) && Math.abs(e.x - h.x) < cw * 0.65 && e.y > h.y - ch && e.y - e.h < h.y + 8) {
            h.crushedSet.add(e);
            if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
            hitEnemy(e, 180, h.x, { knock: 220, stun: 1.4, heavy: true, color: '#f59e0b', verb: 'CRUSH!' });
          }
        }
        if (h.y >= groundY) {
          h.y = groundY;
          h.vy = 0;
          h.crushed = true;
          engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.36);
          engineState.hitStop = Math.max(engineState.hitStop, 0.05);
          vibrate(85);
          audio.sfx('krakoom');
          spawnExplosion(h.x, groundY - 24, 130);
          emitScorchMark(h.x, groundY, 48);
          emitDustPuffs(h.x, groundY, 6);
          spawnRing(h.x, groundY - 8, 150, '#f59e0b', 0.42);
          spawnParticles(h.x, groundY - 12, '#fbbf24', 22);
          spawnComicBurst(h.x, groundY - 72, 'CRUSH!', '#f59e0b');
          for (const e of engineState.enemies) {
            if (e.hp > 0 && !h.crushedSet.has(e) && Math.abs(e.x - h.x) < Math.max(88, cw * 1.1) && Math.abs(e.y - groundY) < 160) {
              h.crushedSet.add(e);
              if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
              hitEnemy(e, 180, h.x, { knock: 260, stun: 1.4, heavy: true, color: '#f59e0b', verb: 'CRUSH!' });
            }
          }
        }
      }
      continue;
    }

    if (h.kind === 'laser_gate') {
      if (h.disabled) {
        h.active = false;
        h.warning = false;
        continue;
      }
      const tCycle = (elapsed + h.phase) % h.cyclePeriod;
      h.active = tCycle < h.activeWindow;
      h.warning = !h.active && tCycle > h.cyclePeriod - 0.5;
      if (h.active) {
        const gRect = { x: h.x - h.w * 0.35, y: h.y - h.h, w: h.w * 0.7, h: h.h };
        for (const lp of livePlayers) {
          if ((lp.p.dodgeTimer || 0) > 0 && !lp.p.closeCallTriggeredThisRoll && lp.p.y > h.y - h.h && lp.p.y - lp.p.h < h.y) {
            tryTriggerCloseCall(lp.p, h.x, lp.p.y - lp.p.h * 0.5);
          }
          const charlieLowSlip =
            lp.heroId === 'charlie' && lp.p.grounded && (Math.abs(lp.p.vx) > 220 || lp.p.specTimer > 0);
          if (!charlieLowSlip && rectsOverlap(getPlayerRect(lp.p), gRect)) damagePlayer(22, h.x, lp.p);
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
      for (const lp of livePlayers) {
        if (rectsOverlap(getPlayerRect(lp.p), cRect)) damagePlayer(24, h.x, lp.p);
      }
      continue;
    }

    if (h.kind === 'fissure') {
      const fRect = { x: h.x + 8, y: h.y - 4, w: Math.max(12, h.w - 16), h: h.h };
      for (const lp of livePlayers) {
        if (lp.p.vehicle?.type === 'skiff') continue;
        if (rectsOverlap(getPlayerRect(lp.p), fRect)) damagePlayer(20, h.x, lp.p);
      }
      continue;
    }

    if (h.boostTimer > 0) h.boostTimer = Math.max(0, h.boostTimer - dt);

    const hRect = { x: h.x - h.w * 0.4, y: h.y - h.h * 0.85, w: h.w * 0.8, h: h.h * 0.85 };
    for (const lp of livePlayers) {
      if (rectsOverlap(getPlayerRect(lp.p), hRect)) {
        if (h.kind === 'hydrant') {
          lp.p.vy = -780;
          lp.p.grounded = false;
          lp.p.coyoteTimer = 0;
          lp.p.jumps = Math.max(lp.p.jumps, 1);
          h.boostTimer = 0.55;
          spawnParticles(h.x, h.y - h.h, '#38bdf8', 14);
          spawnParticles(h.x, h.y - h.h, '#e0f2fe', 8);
          audio.sfx('jump');
        } else if (lp.p.vehicle && (lp.p.vehicle.type === 'suv' || lp.p.vehicle.type === 'raft') && (h.destructible || h.kind === 'obstacle')) {
          smashHazard(h, 'RAM!');
          engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.16);
          break;
        } else {
          damagePlayer(20, h.x, lp.p);
        }
      }
    }
  }

  // Saga 4 Void Meteors (Levels 17–20 + extra intensity in Level 19 & Lv 20 Boss Phase 2 only)
  const meteorActive =
    cfg.saga === 4 &&
    !cfg.isEndless &&
    (cfg.lv >= 17 || (boss && boss.phase === 2));
  if (meteorActive) {
    engineState.meteorTimer -= dt;
    if (engineState.meteorTimer <= 0) {
      const interval =
        cfg.lv === 19
          ? 1.15
          : boss?.phase === 2
          ? 1.35
          : 2.35;
      engineState.meteorTimer = (interval + Math.random() * 0.55) * fireMult;
      const targetX = getPrimaryTargetX() + 180 + Math.random() * 420;
      const mStartX = targetX + 180;
      const mVx = -145;
      const mVy = 330;
      engineState.meteors.push({
        kind: 'void_meteor',
        x: mStartX,
        y: -50,
        targetX,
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
    let hitAny = false;
    for (const lp of livePlayers) {
      if (rectsOverlap(getPlayerRect(lp.p), mRect)) {
        m.alive = false;
        hitAny = true;
        damagePlayer(20, m.x, lp.p);
        spawnParticles(m.x, m.y, hitCol, 14);
        break;
      }
    }
    if (!hitAny && m.y >= m.groundY - 12) {
      m.alive = false;
      emitScorchMark(m.x, m.groundY, 44);
      spawnParticles(m.x, m.groundY - 10, ringCol, 14);
      spawnRing(m.x, m.groundY - 8, 72, hitCol, 0.32);
      if (Math.abs(m.x - engineState.cameraX - viewW * 0.5) < viewW) {
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.12);
      }
      for (const lp of livePlayers) {
        if (Math.abs(lp.p.x - m.x) < 52 && lp.p.y > m.groundY - 60) damagePlayer(14, m.x, lp.p);
      }
    }
  }
  engineState.meteors = engineState.meteors.filter(m => m.alive);

  // Enemies (real ground gravity, platform grounding, gap jumps, combat pacing AI, knockback arcs, stride lock & archetype gaits!)
  let nearbyCount = 0;
  for (const e of engineState.enemies) {
    if (e.hp <= 0) continue;
    // #3 Bestiary automatic sight logging once enemy enters camera view
    if (!e.seenLogged && e.x > engineState.cameraX - 40 && e.x < engineState.cameraX + viewW + 40) {
      e.seenLogged = true;
      try {
        const bid = getBestiaryIdForEnemy(cfg.saga, Boolean(e.flying), Boolean(e.isBoulder), e.spriteIdx || 0);
        if (bid) recordBestiaryEncounter(bid, false);
      } catch (_) {}
    }
    const targetHero =
      livePlayers.reduce((best, cur) => (!best || Math.abs(cur.p.x - e.x) < Math.abs(best.p.x - e.x) ? cur : best), null)?.p || player;
    const distToPlayer = Math.abs(e.x - targetHero.x);
    if (distToPlayer < 620) nearbyCount++;

    const isGroundAdv = !e.flying && !e.isBoulder;
    if (isGroundAdv) {
      ensureGroundEnemyPhysics(e);
    } else {
      e.animPhase = (e.animPhase || (e.spriteIdx || 0) * 1.7) + dt * (e.flying ? 6.5 : 10.5);
    }

    if (e.recoilTimer > 0) e.recoilTimer = Math.max(0, e.recoilTimer - dt);
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.shieldHitFlash > 0) e.shieldHitFlash = Math.max(0, e.shieldHitFlash - dt);
    if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
    if (e.elemPrime) {
      e.elemPrime.timer -= dt;
      if (e.elemPrime.timer <= 0) e.elemPrime = null;
    }
    if (e.specialist === 'riot' && e.shieldHp === undefined) {
      e.shieldHp = 60;
      e.maxShieldHp = 60;
    }
    if (!isGroundAdv && e.knockVx) {
      e.x += e.knockVx * dt;
      e.knockVx *= 0.86;
      if (Math.abs(e.knockVx) < 8) e.knockVx = 0;
    }
    const stunned = e.stunTimer > 0;
    if (stunned && e.specialist === 'sniper') {
      e.sniperAimTimer = 0;
    }

    const dirToHero = targetHero.x < e.x ? -1 : 1;
    if (!isGroundAdv || ((e.chargeWindup || 0) <= 0 && (e.bullRushTimer || 0) <= 0)) {
      e.facing = distToPlayer < 780 ? dirToHero : Math.abs(e.vx || 0) > 5 ? (e.vx < 0 ? -1 : 1) : (e.facing || e.patrolDir || -1);
    }

    // #6 Mid-Level Elite Mini-Boss Ambush Trigger & Bespoke Behavior
    if (e.isMiniBoss) {
      if (!e.ambushTriggered && Math.abs(player.x - e.x) <= 620) {
        e.ambushTriggered = true;
        audio.sfx('boss_intro');
        engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.28);
        vibrate(75);
        const eliteCol = e.miniBossColor || '#facc15';
        spawnRing(e.x, e.y - e.h * 0.5, 160, eliteCol, 0.48);
        spawnParticles(e.x, e.y - e.h * 0.5, eliteCol, 18);
        spawnComicBurst(e.x, e.y - e.h - 28, '⚔️ ELITE AMBUSH!', eliteCol);
        showRadioBanter({
          heroId: engineState.selectedHeroId,
          tag: '⚔️ ELITE AMBUSH',
          text: `${e.miniBossName} blocking the route—take it down!`
        });
      }
      updateMiniBossBehavior(e, targetHero, distToPlayer, dirToHero, stunned, cfg, groundY, fireMult, dt, elapsed);
    } else if (isGroundAdv) {
      // Decay ground adversary physics & combat pacing timers
      if (e.jumpCd > 0) e.jumpCd = Math.max(0, e.jumpCd - dt);
      if (e.landSquash > 0) e.landSquash = Math.max(0, e.landSquash - dt * 1.4);
      if (e.aimPlantTimer > 0) e.aimPlantTimer = Math.max(0, e.aimPlantTimer - dt);
      if (e.skidDustCd > 0) e.skidDustCd = Math.max(0, e.skidDustCd - dt);
      if (e.hydrantCd > 0) e.hydrantCd = Math.max(0, e.hydrantCd - dt);
      if (e.edgeHoldTimer > 0) e.edgeHoldTimer = Math.max(0, e.edgeHoldTimer - dt);
      if (e.bullRushCd > 0) e.bullRushCd = Math.max(0, e.bullRushCd - dt);
      if (e.rushFxCd > 0) e.rushFxCd = Math.max(0, e.rushFxCd - dt);
      if (e.stumbleTilt) {
        e.stumbleTilt *= Math.pow(e.kbTimer > 0 ? 0.18 : 0.015, dt);
        if (Math.abs(e.stumbleTilt) < 0.01) e.stumbleTilt = 0;
      }

      // #7 Archetype Gait Personalities
      const isSaga1Alien = cfg.saga === 1 && !e.isCrashAlien;
      const isCrashAlien = Boolean(e.isCrashAlien) || cfg.saga === 2;
      const isSaga3Bot = cfg.saga === 3 && !e.isCrashAlien;
      const isSpiderMech = isSaga3Bot && (e.spriteIdx || 0) % 2 === 1 && e.specialist !== 'riot';
      const isArmoredBot = isSaga3Bot && !isSpiderMech;
      const isObsidianBrute = cfg.saga === 4 && !e.isCrashAlien;
      const isRiot = e.specialist === 'riot';
      const isSniper = e.specialist === 'sniper';
      const isAgile = isSaga1Alien || (isSaga3Bot && !isRiot);
      const isHeavySlowOrInjured = isCrashAlien || isArmoredBot || isRiot;
      const heavyStomp = isSaga3Bot || isObsidianBrute;
      const baseAccel = isSaga1Alien ? 920 : isSaga3Bot ? 420 : isObsidianBrute ? 520 : 540;

      const sniperAiming = isSniper && (e.sniperAimTimer || 0) > 0;
      const inKnockback = (e.kbTimer || 0) > 0;

      // #2 & #3 Horizontal velocity steering, knockback slide friction & combat pacing
      if (inKnockback) {
        e.kbTimer = Math.max(0, e.kbTimer - dt);
        e.chargeWindup = 0;
        e.bullRushTimer = 0;
        // Wave 7 Gameplay #7: Bowling-Pin Knockback collision!
        if (Math.abs(e.vx) > 220 && !e.bowlingHitSet) e.bowlingHitSet = new Set();
        if (Math.abs(e.vx) > 220) {
          for (const e2 of engineState.enemies) {
            if (e2 === e || e2.hp <= 0 || e.bowlingHitSet?.has(e2)) continue;
            if (Math.hypot(e2.x - e.x, (e2.y - e2.h * 0.5) - (e.y - e.h * 0.5)) < 58) {
              e.bowlingHitSet.add(e2);
              hitEnemy(e2, 35, e.x, { knock: 340, knockY: -220, kbTimer: 0.42, heavy: true, color: '#facc15', verb: 'STRIKE!', styleTag: 'special', stylePts: 14 });
              spawnPopup(e2.x, e2.y - e2.h - 24, '🎳 STRIKE!', '#fde047', 1.15);
              try {
                recordBestiaryQuestProgress('bowling_strikes', 1);
              } catch (_) {}
            }
          }
        }
        if (e.onGround) {
          e.vx *= Math.pow(0.06, dt);
          if (Math.abs(e.vx) > 75 && e.skidDustCd <= 0) {
            emitDustPuffs(e.x, e.y, 2, -Math.sign(e.vx));
            e.skidDustCd = 0.08;
          }
          if (Math.abs(e.vx) < 5) e.vx = 0;
        } else {
          e.vx *= Math.pow(0.88, dt);
        }
      } else if (stunned || sniperAiming) {
        if (e.bowlingHitSet) e.bowlingHitSet = null;
        e.chargeWindup = 0;
        e.bullRushTimer = 0;
        if (e.onGround) {
          e.vx *= Math.pow(0.012, dt);
          if (Math.abs(e.vx) < 4) e.vx = 0;
        }
      } else {
        let targetVx = 0;
        let steerAccel = baseAccel;

        if (isObsidianBrute) {
          // #7 Saga 4 Obsidian Brute: Dramatic Bull-Rush Charge!
          if (e.chargeWindup > 0) {
            e.chargeWindup = Math.max(0, e.chargeWindup - dt);
            e.facing = e.bullRushDir || dirToHero;
            targetVx = 0;
            steerAccel = 1200;
            if (e.rushFxCd <= 0) {
              emitDustPuffs(e.x, e.y, 2, -e.facing);
              spawnParticles(e.x, e.y - 10, '#f97316', 4);
              e.rushFxCd = 0.14;
            }
            if (e.chargeWindup <= 0) {
              e.chargeWindup = 0;
              e.bullRushTimer = 0.75;
              e.bullRushCd = 3.2;
              e.facing = e.bullRushDir || dirToHero;
              e.vx = e.facing * 360;
              targetVx = e.vx;
              audio.sfx('kraaak');
              emitDustPuffs(e.x, e.y, 6, -e.facing);
              spawnParticles(e.x, e.y - 18, '#fb923c', 12);
            }
          } else if (e.bullRushTimer > 0) {
            e.bullRushTimer = Math.max(0, e.bullRushTimer - dt);
            e.facing = e.bullRushDir || dirToHero;
            targetVx = e.facing * 360;
            steerAccel = 1650;
            if (e.rushFxCd <= 0) {
              emitDustPuffs(e.x, e.y, 3, -e.facing);
              spawnParticles(e.x, e.y - 12, '#f97316', 5);
              spawnParticles(e.x, e.y - 8, '#fde047', 2);
              e.rushFxCd = 0.08;
            }
          } else if (
            e.onGround &&
            e.bullRushCd <= 0 &&
            distToPlayer >= 180 &&
            distToPlayer <= 420 &&
            Math.abs(targetHero.y - e.y) < 75
          ) {
            e.chargeWindup = 0.48;
            e.bullRushDir = dirToHero;
            e.facing = dirToHero;
            e.rushFxCd = 0.12;
            targetVx = 0;
            spawnPopup(e.x, e.y - e.h - 14, '💢 CHARGE!', '#f97316', 1.05);
            spawnParticles(e.x, e.y - 14, '#f97316', 10);
            emitDustPuffs(e.x, e.y, 4, -dirToHero);
          } else if (distToPlayer < 780) {
            targetVx = distToPlayer > 52 ? dirToHero * Math.max(138, e.baseSpeed) : 0;
          } else {
            targetVx = e.patrolDir * Math.min(130, e.baseSpeed);
          }
        } else {
          // #2 Ranged Troopers Combat Pacing AI (Saga 1 aliens, Saga 2 crash-aliens, Saga 3 bots)
          if (e.onGround && !isSniper && e.shootCd <= 0.22 && e.shootCd > 0 && distToPlayer < 640 && e.aimPlantTimer <= 0) {
            e.aimPlantTimer = 0.34;
          }
          if (e.aimPlantTimer > 0 || (e.recoilTimer || 0) > 0.06) {
            targetVx = 0;
          } else if (distToPlayer < 780) {
            const sprintSpd = isSaga1Alien
              ? Math.max(175, e.baseSpeed * 1.18)
              : isSaga3Bot
                ? Math.max(124, e.baseSpeed)
                : Math.max(112, e.baseSpeed);
            const backpedalSpd = isSaga1Alien ? 115 : isSaga3Bot ? 74 : 85;
            if (isRiot) {
              // Wave 8 #6: Riot Shield Wall — step in front of nearby ranged allies behind them!
              let shieldTarget = null;
              for (const ally of engineState.enemies) {
                if (ally === e || ally.hp <= 0 || ally.flying || ally.specialist === 'riot') continue;
                const dAlly = Math.abs(ally.x - e.x);
                const allyBehind = (ally.x - e.x) * dirToHero < 0;
                if (dAlly < 260 && allyBehind) {
                  shieldTarget = ally;
                  break;
                }
              }
              if (shieldTarget) {
                const desiredGuardX = shieldTarget.x + dirToHero * 96;
                const dxGuard = desiredGuardX - e.x;
                targetVx = Math.abs(dxGuard) > 16 ? Math.sign(dxGuard) * Math.max(115, e.baseSpeed * 0.95) : 0;
                if (!e.shieldWallGlintCd || e.shieldWallGlintCd <= 0) {
                  e.shieldWallGlintCd = 3.2;
                  spawnPopup(e.x, e.y - e.h - 22, '🛡️ SHIELD WALL', '#67e8f9', 0.86);
                }
              } else {
                targetVx = distToPlayer > 175 ? dirToHero * Math.max(108, e.baseSpeed * 0.9) : distToPlayer < 105 ? -dirToHero * 55 : 0;
              }
              if (e.shieldWallGlintCd > 0) e.shieldWallGlintCd -= dt;
            } else if (distToPlayer > 400) {
              targetVx = dirToHero * sprintSpd;
            } else if (distToPlayer < 130) {
              targetVx = -dirToHero * backpedalSpd;
            } else if (distToPlayer >= 220 && distToPlayer <= 380) {
              if (isSaga3Bot) {
                // #7 Relentless steady march
                targetVx = dirToHero * Math.max(76, e.baseSpeed * 0.66);
              } else {
                const weave = Math.sin(elapsed * 2.1 + (e.spriteIdx || 0) * 1.7);
                targetVx = e.shootCd < 0.5 || Math.abs(weave) < 0.4 ? 0 : Math.sign(weave) * 58;
              }
            } else if (distToPlayer > 380) {
              targetVx = dirToHero * sprintSpd * 0.85;
            } else {
              targetVx = isSaga3Bot ? dirToHero * 58 : 0;
            }
          } else {
            targetVx = e.patrolDir * Math.min(130, e.baseSpeed);
          }

          // #7 Saga 2 Crash-Injured Aliens: Authentic asymmetric hobble burst cadence
          if (isCrashAlien && Math.abs(targetVx) > 10) {
            e.hobbleClock = (e.hobbleClock || 0) + dt;
            const hCycle = e.hobbleClock % 0.76;
            const hobbleMult = hCycle < 0.30 ? 1.52 : 0.38;
            targetVx *= hobbleMult;
          }
        }

        // Prevent immediately walking back into an unjumpable edge we just braked from
        if (e.edgeHoldTimer > 0 && Math.sign(targetVx) === e.edgeHoldDir) {
          targetVx = 0;
        }

        // #2 Skid dust puffs when reversing direction sharply on ground
        if (
          e.onGround &&
          Math.sign(e.vx) !== 0 &&
          Math.sign(targetVx) !== 0 &&
          Math.sign(e.vx) !== Math.sign(targetVx) &&
          Math.abs(e.vx) > 95 &&
          e.skidDustCd <= 0
        ) {
          emitDustPuffs(e.x, e.y, heavyStomp ? 3 : 2, Math.sign(e.vx));
          e.skidDustCd = 0.22;
        }

        // #2 Smooth target-velocity steering & crisp ground stopping friction
        if (e.onGround) {
          if (Math.abs(targetVx) < 5) {
            const brakeDelta = Math.max(steerAccel * 1.45, 960) * dt;
            if (Math.abs(e.vx) <= brakeDelta) {
              e.vx = 0;
            } else {
              e.vx -= Math.sign(e.vx) * brakeDelta;
            }
          } else {
            const maxDelta = steerAccel * dt;
            e.vx += Math.max(-maxDelta, Math.min(maxDelta, targetVx - e.vx));
          }
        } else {
          const airAccel = steerAccel * 0.14;
          const maxDelta = airAccel * dt;
          e.vx += Math.max(-maxDelta, Math.min(maxDelta, targetVx - e.vx));
        }

        // #1 Ledge Look-Ahead & Gap Jumping (only when grounded & NOT in knockback)
        if (e.onGround && Math.abs(e.vx) > 25) {
          const moveDir = Math.sign(e.vx);
          const probeX = e.x + moveDir * (e.w * 0.42 + 24);
          if (!hasSolidGroundAt(probeX, e.y)) {
            const far165 = hasSolidGroundAt(e.x + moveDir * 165, e.y);
            const far210 = hasSolidGroundAt(e.x + moveDir * 210, e.y);
            const heroAcrossGap = (targetHero.x - e.x) * moveDir > 95;
            if ((far165 || far210) && e.jumpCd <= 0 && (!isHeavySlowOrInjured || heroAcrossGap)) {
              const neededVx = far165 ? 255 : 290;
              e.vy = -520;
              e.vx = moveDir * Math.max(Math.abs(e.vx), neededVx);
              e.onGround = false;
              e.standingPlat = null;
              e.jumpCd = 1.4;
              emitDustPuffs(e.x, e.y, heavyStomp ? 5 : 3, -moveDir);
            } else {
              if (e.skidDustCd <= 0) {
                emitDustPuffs(e.x, e.y, heavyStomp ? 3 : 2, moveDir);
                e.skidDustCd = 0.24;
              }
              e.patrolDir = -moveDir;
              e.bullRushTimer = 0;
              e.chargeWindup = 0;
              e.edgeHoldDir = moveDir;
              e.edgeHoldTimer = 0.55;
              e.vx = -moveDir * Math.max(52, Math.min(95, Math.abs(e.vx) * 0.5));
            }
          }
        } else if (e.onGround && Math.abs(e.vx) > 1) {
          const slowDir = Math.sign(e.vx);
          if (!hasSolidGroundAt(e.x + slowDir * (e.w * 0.35 + 10), e.y)) {
            e.vx = 0;
          }
        }

        // #4 Obstacle Vaulting (agile troopers leap cleanly over barricades, cars & crates!)
        if (e.onGround && isAgile && e.jumpCd <= 0 && Math.abs(e.vx) > 35) {
          const moveDir = Math.sign(e.vx);
          for (const h of engineState.hazards) {
            if (
              h.destroyed ||
              !(h.propKind === 'barricade' || h.propKind === 'car' || h.propKind === 'crate' || h.kind === 'obstacle')
            ) {
              continue;
            }
            const ahead = (h.x - e.x) * moveDir;
            const maxAhead = h.propKind === 'car' ? 92 : 75;
            if (ahead >= 40 && ahead <= maxAhead && Math.abs(h.y - e.y) < 36) {
              e.vy = -440;
              e.vx = moveDir * Math.max(Math.abs(e.vx), 200);
              e.onGround = false;
              e.standingPlat = null;
              e.jumpCd = 1.2;
              emitDustPuffs(e.x, e.y, 3, -moveDir);
              break;
            }
          }
        }

        // #4 Elevated Overpass Flanking (agile troopers hop up onto elevated overpasses to flank!)
        if (e.onGround && isAgile && e.jumpCd <= 0 && targetHero.y < e.y - 75 && distToPlayer < 320) {
          let bestOverpass = null;
          let bestOverpassDist = Infinity;
          for (const p of engineState.platforms) {
            if (!isPlatformSolid(p)) continue;
            if (p.y < e.y - 50 && p.y > e.y - 175 && e.x >= p.x - 95 && e.x <= p.x + p.w + 95) {
              const cx = p.x + p.w * 0.5;
              const d = Math.abs(cx - e.x);
              if (d < bestOverpassDist) {
                bestOverpassDist = d;
                bestOverpass = p;
              }
            }
          }
          if (bestOverpass) {
            const dh = e.y - bestOverpass.y;
            const hopVy = -Math.max(560, Math.min(760, Math.sqrt(2 * 1420 * (dh + 24))));
            const targetPlatX = Math.max(bestOverpass.x + 32, Math.min(bestOverpass.x + bestOverpass.w - 32, targetHero.x));
            const hopDir = targetPlatX >= e.x ? 1 : -1;
            e.vy = hopVy;
            e.vx = hopDir * Math.min(240, Math.max(95, Math.abs(targetPlatX - e.x) * 1.8));
            e.facing = dirToHero;
            e.onGround = false;
            e.standingPlat = null;
            e.jumpCd = 1.6;
            emitDustPuffs(e.x, e.y, 4, -hopDir);
          }
        }
      }

      // Horizontal step
      e.x += e.vx * dt;
      if (engineState.mode === 'endless') {
        if (e.x < 60) {
          e.x = 60;
          e.vx = Math.abs(e.vx);
          e.patrolDir = 1;
        } else if (e.x > cfg.length - 60) {
          e.x = cfg.length - 60;
          e.vx = -Math.abs(e.vx);
          e.patrolDir = -1;
        }
      }

      // #1 Real Vertical Physics (gravity 1420 * dt) & Solid Platform Grounding
      const prevY = e.y;
      const wasOnGround = Boolean(e.onGround);
      e.vy = (e.vy || 0) + 1420 * getSetPieceGravityMult(e.x) * dt;
      e.y += e.vy * dt;
      e.onGround = false;
      e.standingPlat = null;

      const footHalf = Math.max(16, (e.w || 84) * 0.28);
      for (const p of engineState.platforms) {
        if (!isPlatformSolid(p)) continue;
        const platTopPrev = p.prevY ?? p.y;
        if (
          e.vy >= 0 &&
          prevY <= platTopPrev + 18 &&
          e.y >= p.y &&
          e.x + footHalf > p.x &&
          e.x - footHalf < p.x + p.w
        ) {
          const impactVy = e.vy;
          e.y = p.y;
          e.vy = 0;
          e.onGround = true;
          e.standingPlat = p;
          if (!wasOnGround && impactVy > 160) {
            e.landSquash = Math.max(e.landSquash || 0, (e.kbTimer > 0 || impactVy > 320) ? 0.22 : 0.16);
            emitDustPuffs(e.x, p.y, heavyStomp ? 5 : 3);
          }
          break;
        }
      }

      // #1 Environmental Interaction: Saga 3 Conveyor Belt Push
      if (e.onGround && e.standingPlat && e.standingPlat.conveyorSpeed) {
        e.x += e.standingPlat.conveyorSpeed * dt;
      }

      // #1 Environmental Interaction: Saga 2 Bursting Fire Hydrant Launch
      if (e.hydrantCd <= 0 && e.vy >= -80) {
        for (const h of engineState.hazards) {
          if (h.kind === 'hydrant' && !h.destroyed && Math.abs(e.x - h.x) < (h.w || 64) * 0.48 && Math.abs(e.y - h.y) < 34) {
            e.vy = -520;
            e.onGround = false;
            e.standingPlat = null;
            e.hydrantCd = 0.65;
            h.boostTimer = Math.max(h.boostTimer || 0, 0.45);
            emitWaterSplash(h.x, h.y - 6, 8);
            spawnParticles(h.x, h.y - (h.h || 52), '#38bdf8', 10);
            spawnParticles(h.x, h.y - (h.h || 52), '#e0f2fe', 6);
            break;
          }
        }
      }

      // #1 Pit Fall Defeat
      if (e.y > groundY + 145) {
        handleEnemyPitFall(e, cfg, groundY);
        continue;
      }

      if (engineState.mode !== 'endless' && e.x < engineState.cameraX - 160) {
        e.hp = 0;
        continue;
      }

      // #5 Stride-Locked Ground Motion (zero foot sliding!) + Foot-Plant Micro-Dust / Hydrant Puddle Splash
      if (e.onGround && Math.abs(e.vx) >= 18 && (e.kbTimer || 0) <= 0) {
        const prevSin = e.prevStrideSin ?? Math.sin(e.walkPhase || 0);
        e.walkPhase = (e.walkPhase || 0) + Math.abs(e.vx) * dt * 0.068;
        e.animPhase = e.walkPhase;
        const curSin = Math.sin(e.walkPhase);
        const crossedZero = (prevSin < 0 && curSin >= 0) || (prevSin > 0 && curSin <= 0);
        if (crossedZero && Math.abs(e.vx) > 55) {
          const moveSign = Math.sign(e.vx) || 1;
          if (isEnemyInHydrantPuddle(e)) {
            emitWaterSplash(e.x, e.y, heavyStomp ? 5 : 3);
          } else if (heavyStomp) {
            emitDustPuffs(e.x - moveSign * 8, e.y, 3, -moveSign);
          } else {
            emitMicroFootstepDust(e.x, e.y, moveSign);
          }
        }
        e.prevStrideSin = curSin;
      } else {
        e.animPhase = e.walkPhase || 0;
      }

      // #2 Laser-Sight Sniper Specialist AI (ground)
      if (isSniper) {
        if (!stunned && !inKnockback) {
          if ((e.sniperAimTimer || 0) > 0) {
            e.facing = dirToHero;
            e.aimTargetX = targetHero.x;
            e.aimTargetY = targetHero.y - 40;
            e.sniperAimTimer -= dt;
            if (e.sniperAimTimer <= 0) {
              e.sniperAimTimer = 0;
              e.shootCd = Math.max(1.3, (2.25 - cfg.saga * 0.12) * fireMult);
              e.recoilTimer = 0.22;
              e.aimPlantTimer = Math.max(e.aimPlantTimer || 0, 0.22);
              e.muzzleColor = '#f43f5e';
              const emitX = e.x + e.facing * 26;
              const emitY = e.y - 42;
              const aim = Math.atan2((e.aimTargetY ?? targetHero.y - 40) - emitY, (e.aimTargetX ?? targetHero.x) - emitX);
              engineState.projectiles.push({
                x: emitX,
                y: emitY,
                vx: Math.cos(aim) * 580,
                vy: Math.sin(aim) * 580,
                friendly: false,
                life: 2.2,
                dmg: 20,
                style: 'laser',
                color: '#f43f5e',
                accent: '#ffe4e6',
                size: 1.32
              });
              audio.sfx('attack');
              spawnParticles(emitX, emitY, '#f43f5e', 8);
            }
          } else {
            e.shootCd -= dt;
            if (e.shootCd <= 0 && distToPlayer < 760) {
              e.sniperAimTimer = 0.85;
              e.facing = dirToHero;
              e.aimTargetX = targetHero.x;
              e.aimTargetY = targetHero.y - 40;
            }
          }
        }
      } else {
        const chargingRush = (e.chargeWindup || 0) > 0 || (e.bullRushTimer || 0) > 0;
        if (!stunned && !chargingRush) e.shootCd -= dt;
        if (!stunned && !chargingRush && !inKnockback && e.shootCd <= 0 && distToPlayer < 740) {
          e.shootCd = Math.max(0.85, (1.75 - cfg.saga * 0.14) * fireMult);
          e.facing = dirToHero;
          e.recoilTimer = 0.2;
          e.aimPlantTimer = Math.max(e.aimPlantTimer || 0, 0.24);
          if (cfg.saga === 1) audio.sfx('ufo');
          const eSpec = getEnemyProjectileSpec(cfg.saga, false, false);
          e.muzzleColor = eSpec.color;
          const emitX = e.x + e.facing * 26;
          const emitY = e.y - 30;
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
          spawnParticles(emitX, emitY, eSpec.color, 5);
        }
      }
    } else {
      // Flying enemies & rolling boulders preserve existing motion + specialist AI
      const sniperAiming = e.specialist === 'sniper' && (e.sniperAimTimer || 0) > 0;
      if (!stunned && !sniperAiming) {
        if (engineState.mode === 'endless') {
          e.x += e.vx * dt;
          if (e.x < 60) {
            e.x = 60;
            e.vx = Math.abs(e.vx);
          } else if (e.x > cfg.length - 60) {
            e.x = cfg.length - 60;
            e.vx = -Math.abs(e.vx);
          }
        } else {
          e.x += e.vx * dt;
        }
      }
      if (e.flying) {
        // Wave 8 #6: Saga 1 UFO Reinforcement Drop (max 1/UFO, max 2/level, interceptable!)
        if (cfg.saga === 1 && !e.isMiniBoss && !e.droppedReinforce && !e.isReinforce && engineState.mode === 'campaign') {
          if (e.reinforceTelegraph > 0) {
            if (e.hitFlash > 0) {
              // Player hit the UFO during telegraph -> INTERCEPTED!
              e.reinforceTelegraph = 0;
              e.droppedReinforce = true;
              engineState.score += 120;
              addStylePoints(14, 'intercept');
              spawnPopup(e.x, e.y - e.h - 24, 'INTERCEPTED! +120', '#4ade80', 1.15);
            } else {
              e.reinforceTelegraph -= dt;
              e.vx *= 0.85;
              if (e.reinforceTelegraph <= 0) {
                e.droppedReinforce = true;
                engineState.ufoReinforceDrops = (engineState.ufoReinforceDrops || 0) + 1;
                engineState.enemies.push({
                  x: e.x,
                  y: groundY - 24,
                  w: 88,
                  h: 88,
                  vx: -90,
                  flying: false,
                  isReinforce: true,
                  hp: 46,
                  maxHp: 46,
                  spriteIdx: Math.floor(Math.random() * 4),
                  shootCd: 1.1
                });
                spawnRing(e.x, groundY - 12, 68, '#4ade80', 0.4);
                spawnParticles(e.x, e.y + 12, '#86efac', 14);
                spawnPopup(e.x, e.y + 38, '👽 DROP!', '#86efac', 1.0);
              }
            }
          } else {
            e.reinforceCd = (e.reinforceCd ?? 7.5) - dt;
            if (e.reinforceCd <= 0 && (engineState.ufoReinforceDrops || 0) < 2 && distToPlayer < 640 && hasSolidGroundAt(e.x, groundY)) {
              e.reinforceTelegraph = 1.1;
              spawnPopup(e.x, e.y - e.h - 24, '⚠️ DROP INCOMING', '#fde047', 1.0);
            }
          }
        }
        // Wave 8 #6: Saga 4 Shadow Imp V-Formation synchronized dive!
        if (cfg.saga === 4 && !e.isMiniBoss && !stunned) {
          if (e.vDiveTimer > 0) {
            e.vDiveTimer -= dt;
            const diveT = 1 - e.vDiveTimer / 0.9;
            e.y = e.baseY + Math.sin(diveT * Math.PI) * 145;
            e.x += (e.vDiveDir || dirToHero) * 120 * dt;
          } else {
            e.y = e.baseY + Math.sin(elapsed * 3.8 + (e.spriteIdx || 0) * 1.3 + e.x * 0.008) * 26;
            e.vDiveCd = (e.vDiveCd ?? 3.8) - dt;
            if (e.vDiveCd <= 0 && distToPlayer < 520) {
              const partners = engineState.enemies.filter(ally => ally !== e && ally.flying && ally.hp > 0 && Math.abs(ally.x - e.x) < 320);
              if (partners.length > 0) {
                const diveDir = dirToHero;
                e.vDiveTimer = 0.9;
                e.vDiveCd = 4.6;
                e.vDiveDir = diveDir;
                spawnPopup(e.x, e.y - e.h - 14, '▼ V-DIVE!', '#c084fc', 0.94);
                partners.slice(0, 2).forEach(pt => {
                  if ((pt.vDiveTimer || 0) <= 0) {
                    pt.vDiveTimer = 0.9;
                    pt.vDiveCd = 4.6;
                    pt.vDiveDir = diveDir;
                  }
                });
              } else {
                e.vDiveCd = 2.0;
              }
            }
          }
        } else {
          e.y = e.baseY + Math.sin(elapsed * 3.8 + (e.spriteIdx || 0) * 1.3 + e.x * 0.008) * 26;
        }
      }
      if (engineState.mode !== 'endless' && e.x < engineState.cameraX - 160) e.hp = 0;

      // #2 Repair Drone Specialist AI: projects shimmering green healing beam to nearest injured ally within 280px (+7 HP/sec)
      if (e.specialist === 'healer') {
        let bestAlly = null;
        let bestD = 280;
        if (!stunned) {
          for (const ally of engineState.enemies) {
            if (ally === e || ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
            const d = Math.hypot(ally.x - e.x, (ally.y - ally.h * 0.5) - (e.y - e.h * 0.5));
            if (d <= bestD) {
              bestD = d;
              bestAlly = ally;
            }
          }
        }
        e.healTarget = bestAlly;
        if (bestAlly) {
          bestAlly.hp = Math.min(bestAlly.maxHp, bestAlly.hp + 7 * dt);
          e.healFxTimer = (e.healFxTimer || 0) - dt;
          if (e.healFxTimer <= 0) {
            e.healFxTimer = 0.28;
            spawnParticles(bestAlly.x + (Math.random() - 0.5) * 26, bestAlly.y - bestAlly.h * 0.6, '#4ade80', 3);
          }
        }
      }

      // #2 Laser-Sight Sniper Specialist AI (flying)
      if (e.specialist === 'sniper') {
        if (!stunned) {
          if ((e.sniperAimTimer || 0) > 0) {
            e.facing = dirToHero;
            e.aimTargetX = targetHero.x;
            e.aimTargetY = targetHero.y - 40;
            e.sniperAimTimer -= dt;
            if (e.sniperAimTimer <= 0) {
              e.sniperAimTimer = 0;
              e.shootCd = Math.max(1.3, (2.25 - cfg.saga * 0.12) * fireMult);
              e.recoilTimer = 0.22;
              e.muzzleColor = '#f43f5e';
              const emitX = e.x + e.facing * 26;
              const emitY = e.y - 20;
              const aim = Math.atan2((e.aimTargetY ?? targetHero.y - 40) - emitY, (e.aimTargetX ?? targetHero.x) - emitX);
              engineState.projectiles.push({
                x: emitX,
                y: emitY,
                vx: Math.cos(aim) * 580,
                vy: Math.sin(aim) * 580,
                friendly: false,
                life: 2.2,
                dmg: 20,
                style: 'laser',
                color: '#f43f5e',
                accent: '#ffe4e6',
                size: 1.32
              });
              audio.sfx('attack');
              spawnParticles(emitX, emitY, '#f43f5e', 8);
            }
          } else {
            e.shootCd -= dt;
            if (e.shootCd <= 0 && distToPlayer < 760) {
              e.sniperAimTimer = 0.85;
              e.facing = dirToHero;
              e.aimTargetX = targetHero.x;
              e.aimTargetY = targetHero.y - 40;
            }
          }
        }
      } else {
        if (!stunned) e.shootCd -= dt;
        if (!stunned && e.shootCd <= 0 && distToPlayer < 740 && !(e.specialist === 'healer' && e.healTarget)) {
          e.shootCd = Math.max(0.85, (1.75 - cfg.saga * 0.14) * fireMult);
          e.facing = dirToHero;
          e.recoilTimer = 0.2;
          if (cfg.saga === 1) audio.sfx('ufo');
          const eSpec = getEnemyProjectileSpec(cfg.saga, e.flying, false);
          e.muzzleColor = eSpec.color;
          const emitX = e.x + e.facing * 26;
          const emitY = e.y - (e.flying ? 18 : 30);

          if (e.flying) {
            const aim = Math.atan2(targetHero.y - 36 - emitY, targetHero.x - emitX);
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
      }
    }

    const eRect = { x: e.x - e.w * 0.42, y: e.y - e.h * 0.9, w: e.w * 0.84, h: e.h * 0.9 };
    for (const lp of livePlayers) {
      if ((lp.p.tossTimer || 0) > 0) continue;
      const lpPrevY = lp.isP2 ? p2PrevY : p1PrevY;
      if (rectsOverlap(getPlayerRect(lp.p), eRect)) {
        if (lp.p.vy > 80 && lpPrevY <= e.y - e.h * 0.45) {
          lp.p.vy = -520;
          lp.p.jumpCutReady = false;
          audio.sfx('attack');
          hitEnemy(e, 50, lp.p.x, { verb: 'STOMP!', knock: 120, stun: 0.5, heavy: true, color: '#4ade80' });
        } else if (lp.p.vehicle?.type === 'suv' && !e.flying && Math.abs(lp.p.vx) > 90) {
          audio.sfx('hit');
          hitEnemy(e, 55, lp.p.x, { verb: 'RAM!', knock: 380, knockY: -340, kbTimer: 0.55, stun: 0.65, heavy: true, color: '#f97316' });
        } else if (!stunned) {
          damagePlayer(18, e.x, lp.p);
        }
      }
    }
  }

  // Wave 8 #9: Kickable & Throwable World Props Physics & Detonation
  if (Array.isArray(engineState.kickProps)) {
    for (const kp of engineState.kickProps) {
      if (!kp.alive) continue;
      if (!kp.kicked) {
        // Kick when a hero dashes/rolls right into it
        for (const lp of livePlayers) {
          if ((lp.p.dashTimer > 0 || lp.p.dodgeTimer > 0) && Math.hypot(kp.x - lp.p.x, (kp.y - 21) - (lp.p.y - 36)) < 68) {
            kickWorldProp(kp, lp.p.facing || 1, lp.p.x);
            break;
          }
        }
        continue;
      }
      kp.vy += 1280 * getSetPieceGravityMult(kp.x) * dt;
      kp.x += kp.vx * dt;
      kp.y += kp.vy * dt;
      kp.rot = (kp.rot || 0) + kp.vx * dt * 0.025;
      if (!Array.isArray(kp.hitSet)) kp.hitSet = [];
      let shouldBoom = false;
      // Ground bounce limit
      if (kp.y >= groundY) {
        kp.y = groundY;
        kp.vy = -Math.abs(kp.vy) * 0.45;
        kp.bounces = (kp.bounces || 0) + 1;
        if (kp.bounces >= 2) shouldBoom = true;
      }
      // Bowl through enemies
      for (const e of engineState.enemies) {
        if (e.hp <= 0 || kp.hitSet.includes(e)) continue;
        if (Math.hypot(e.x - kp.x, (e.y - e.h * 0.5) - (kp.y - 21)) < 52) {
          kp.hitSet.push(e);
          if (e.specialist === 'riot' && e.shieldHp > 0) shatterRiotShield(e);
          hitEnemy(e, kp.dmg || 70, kp.x, { knock: 380, knockY: -240, kbTimer: 0.45, heavy: true, color: '#facc15', verb: 'BOWLED!', styleTag: 'special', stylePts: 14 });
          if (kp.hitSet.length >= 2) {
            shouldBoom = true;
            break;
          }
        }
      }
      // Hit obstacle hazard
      if (!shouldBoom) {
        for (const h of engineState.hazards) {
          if (!h.destroyed && (h.kind === 'obstacle' || h.destructible || h.kind === 'tesla') && Math.hypot(h.x - kp.x, (h.y - 24) - (kp.y - 21)) < 48) {
            shouldBoom = true;
            break;
          }
        }
      }
      // Hit boss or sub-part
      if (!shouldBoom && boss && boss.hp > 0) {
        if (tryDamageBossSubPart(boss, kp.x, kp.y - 21, 28, kp.dmg || 70, '#facc15', { isFinisherMove: true }) ||
            Math.hypot(boss.x - kp.x, boss.y - (kp.y - 21)) < Math.max(boss.w, boss.h) * 0.5) {
          shouldBoom = true;
        }
      }
      if (shouldBoom || kp.x < engineState.cameraX - 240 || kp.x > engineState.cameraX + viewW + 240) {
        detonateKickProp(kp);
      }
    }
    engineState.kickProps = engineState.kickProps.filter(kp => kp.alive);
  }

  // Boss Logic (Revamped Multi-Phase 3-Move Saga Bosses + #1 Cinematic Boss Intro!)
  if (boss && boss.hp > 0) {
    nearbyCount += 3;
    updateBossFight(boss, cfg, groundY, livePlayers, dt, elapsed);
  }

  // Projectiles (#1 Charged Shots, #2 Riot Shield Block/Break, #3 Stage Switches, #6 Destructible Cover!)
  for (const pr of engineState.projectiles) {
    // Charlie Charged Shot: smooth Homing Tracker Dart steering toward nearest live enemy or boss
    if (pr.friendly && pr.homing && pr.life > 0) {
      let bestTx = null;
      let bestTy = null;
      let bestD = 820;
      for (const e of engineState.enemies) {
        if (e.hp <= 0) continue;
        const ty = e.y - e.h * 0.5;
        const d = Math.hypot(e.x - pr.x, ty - pr.y);
        if (d < bestD) {
          bestD = d;
          bestTx = e.x;
          bestTy = ty;
        }
      }
      if (boss && boss.hp > 0) {
        const d = Math.hypot(boss.x - pr.x, boss.y - pr.y);
        if (d < bestD) {
          bestTx = boss.x;
          bestTy = boss.y;
        }
      }
      if (bestTx !== null) {
        const spd = pr.speed || Math.hypot(pr.vx, pr.vy) || 700;
        const curAng = Math.atan2(pr.vy, pr.vx);
        const wantAng = Math.atan2(bestTy - pr.y, bestTx - pr.x);
        let diffAng = wantAng - curAng;
        while (diffAng > Math.PI) diffAng -= Math.PI * 2;
        while (diffAng < -Math.PI) diffAng += Math.PI * 2;
        const maxTurn = 7.2 * dt;
        const nextAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diffAng));
        pr.vx = Math.cos(nextAng) * spd;
        pr.vy = Math.sin(nextAng) * spd;
      }
    }

    // Brigitte Charged Shot: expanding Echo Wave clears hostile projectiles in its path
    if (pr.friendly && pr.clearsEnemyProj && pr.life > 0) {
      pr.curRadius = Math.min(72, (pr.curRadius || 34) + 34 * dt);
      const clrR = pr.curRadius + 20;
      for (const other of engineState.projectiles) {
        if (!other.friendly && other.life > 0 && Math.hypot(other.x - pr.x, other.y - pr.y) < clrR) {
          other.life = 0;
          spawnParticles(other.x, other.y, '#fb923c', 6);
        }
      }
    }

    if (pr.gravity) {
      pr.vy += pr.gravity * dt;
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.gravity && pr.y >= groundY - 6) {
      pr.life = 0;
      spawnParticles(pr.x, groundY - 8, pr.color || '#f97316', 8);
      spawnRing(pr.x, groundY - 6, 42, pr.color || '#f97316', 0.24);
    }
    if (pr.friendly) {
      // Wave 8 #7: Friendly hero projectiles warp through Twin Rift Mirrors (+25% dmg)!
      if (!pr.warped && pr.life > 0) {
        for (const h of engineState.hazards) {
          if (
            h.kind === 'rift_mirror' &&
            Math.abs(pr.x - h.x) < (h.w || 44) * 0.6 &&
            pr.y > h.y - (h.h || 96) &&
            pr.y < h.y
          ) {
            pr.warped = true;
            pr.x = h.pairX + Math.sign(pr.vx || 1) * 32;
            pr.y = h.pairY - 48;
            pr.dmg = Math.round((pr.dmg || 32) * 1.25);
            pr.color = '#c084fc';
            pr.accent = '#38bdf8';
            audio.sfx('rift_warp');
            spawnRing(h.x, h.y - 48, 38, '#c084fc', 0.25);
            spawnRing(h.pairX, h.pairY - 48, 46, '#38bdf8', 0.28);
            spawnPopup(pr.x, pr.y - 26, '🌀 RIFT SHOT!', '#c084fc', 0.96);
            break;
          }
        }
      }
      const hitPadX = pr.chargedKind === 'shock_bark' ? 56 : pr.chargedKind === 'echo_ring' ? (pr.curRadius || 42) : pr.chargedKind === 'star_beam' ? 48 : 40;
      const hitPadY = pr.chargedKind === 'shock_bark' ? 56 : pr.chargedKind === 'echo_ring' ? (pr.curRadius || 42) : pr.chargedKind === 'star_beam' ? 48 : 40;

      for (const e of engineState.enemies) {
        if (
          pr.life > 0 &&
          e.hp > 0 &&
          !(pr.hitSet && pr.hitSet.has(e)) &&
          Math.abs(pr.x - e.x) < Math.max(hitPadX, e.w * 0.55) &&
          Math.abs(pr.y - (e.y - e.h * 0.5)) < Math.max(hitPadY, e.h * 0.6)
        ) {
          // #2 Riot Bot Frontal Shield check
          if (e.specialist === 'riot' && e.shieldHp > 0) {
            const frontHit = (pr.vx || 0) * (e.facing || 1) < 0;
            if (pr.charged || !frontHit) {
              shatterRiotShield(e);
            } else {
              e.shieldHp = Math.max(0, e.shieldHp - 12);
              e.shieldHitFlash = 0.14;
              audio.sfx('shield_clang');
              spawnParticles(pr.x, pr.y, '#22d3ee', 10);
              spawnParticles(pr.x, pr.y, '#fef08a', 5);
              spawnPopup(e.x, e.y - e.h - 10, 'BLOCKED!', '#67e8f9', 0.88);
              if (e.shieldHp <= 0) shatterRiotShield(e);
              pr.life = 0;
              break;
            }
          }

          if (pr.hitSet) pr.hitSet.add(e);
          const hitOpts = pr.charged
            ? {
                canCrit: true,
                forceCrit: Boolean(pr.forceCrit),
                color: pr.color || '#38bdf8',
                heroId: pr.heroId || null,
                heavy: true,
                knock: pr.knock ?? 320,
                knockY: -260,
                kbTimer: 0.45,
                styleTag: 'charged',
                stylePts: 18
              }
            : {
                canCrit: true,
                color: pr.color || '#38bdf8',
                heroId: pr.heroId || null,
                heavy: false,
                knock: 95,
                knockY: 0,
                styleTag: pr.fromAssist ? 'none' : pr.isSpecial ? 'special' : 'shot',
                stylePts: pr.isSpecial ? 16 : 5
              };
          if (pr.chargedKind === 'shock_bark') {
            hitOpts.stun = pr.stun ?? 1.6;
            hitOpts.knock = pr.knock ?? 460;
            hitOpts.knockY = -280;
            hitOpts.kbTimer = 0.5;
            hitOpts.verb = 'WOOF!';
          }
          hitEnemy(e, pr.dmg || 40, pr.x - (pr.vx || 0) * 0.05, hitOpts);

          // Shep Charged Shot: Chain-Lightning Bolt arcs to up to 2 nearby enemies within 240px
          if (pr.chargedKind === 'chain_bolt') {
            const nearby = engineState.enemies
              .filter(ally => ally !== e && ally.hp > 0)
              .map(ally => ({ ally, d: Math.hypot(ally.x - e.x, (ally.y - ally.h * 0.5) - (e.y - e.h * 0.5)) }))
              .filter(item => item.d <= 240)
              .sort((a, b) => a.d - b.d)
              .slice(0, 2);
            for (const item of nearby) {
              if (item.ally.specialist === 'riot' && item.ally.shieldHp > 0) shatterRiotShield(item.ally);
              hitEnemy(item.ally, Math.round((pr.dmg || 54) * 0.78), e.x, { knock: 240, knockY: -180, kbTimer: 0.35, heavy: true, stun: 0.45, color: '#facc15', verb: 'CHAIN!', styleTag: 'charged', stylePts: 6 });
              engineState.chainArcs.push({
                x1: e.x,
                y1: e.y - e.h * 0.5,
                x2: item.ally.x,
                y2: item.ally.y - item.ally.h * 0.5,
                color: '#facc15',
                life: 0.24,
                maxLife: 0.24
              });
            }
          }

          // Cody Charged Shot: Shield Disc ricochets to next nearest enemy up to 3 bounces!
          if (pr.chargedKind === 'shield_disc' && (pr.bouncesLeft || 0) > 0) {
            let nextTarget = null;
            let bestDist = 440;
            for (const cand of engineState.enemies) {
              if (cand.hp <= 0 || (pr.hitSet && pr.hitSet.has(cand))) continue;
              const d = Math.hypot(cand.x - e.x, (cand.y - cand.h * 0.5) - (e.y - e.h * 0.5));
              if (d < bestDist) {
                bestDist = d;
                nextTarget = { x: cand.x, y: cand.y - cand.h * 0.5 };
              }
            }
            if (!nextTarget && boss && boss.hp > 0) {
              const bd = Math.hypot(boss.x - e.x, boss.y - (e.y - e.h * 0.5));
              if (bd < 520) nextTarget = { x: boss.x, y: boss.y };
            }
            if (nextTarget) {
              pr.bouncesLeft--;
              const ang = Math.atan2(nextTarget.y - pr.y, nextTarget.x - pr.x);
              const spd = 740;
              pr.vx = Math.cos(ang) * spd;
              pr.vy = Math.sin(ang) * spd;
              pr.life = Math.max(pr.life, 0.9);
              spawnParticles(pr.x, pr.y, '#38bdf8', 8);
              spawnPopup(e.x, e.y - e.h - 24, 'RICOCHET!', '#38bdf8', 0.9);
              break;
            } else {
              pr.life = 0;
              break;
            }
          } else if (!pr.piercing) {
            if ((pr.pierceLeft || 0) > 0) {
              pr.pierceLeft--;
            } else {
              pr.life = 0;
              break;
            }
          }
        }
      }
      // Interactive Stage Switches (#3), Rescuable Neighbor Pods (#7), Destructible Tesla turrets & #6 Destructible Props
      if (pr.life > 0) {
        for (const h of engineState.hazards) {
          if (
            h.kind === 'rescue_pod' &&
            !h.rescued &&
            Math.abs(pr.x - h.x) < Math.max(44, (h.w || 64) * 0.65) &&
            pr.y > h.y - (h.h || 86) - 16 &&
            pr.y < h.y + 8
          ) {
            damageRescuePod(h, pr.charged ? 60 : pr.dmg || 30, pr.x, pr.y, player);
            if (!pr.piercing) {
              pr.life = 0;
              break;
            }
            continue;
          }
          if (
            h.kind === 'switch' &&
            !h.triggered &&
            Math.abs(pr.x - h.x) < Math.max(36, (h.w || 46) * 0.7) &&
            pr.y > h.y - (h.h || 56) - 14 &&
            pr.y < h.y + 8
          ) {
            triggerStageSwitch(h);
            if (!pr.piercing) {
              pr.life = 0;
              break;
            }
            continue;
          }
          if (
            !h.destroyed &&
            (h.kind === 'heavy_door' || h.kind === 'sonic_glass') &&
            pr.charged &&
            Math.abs(pr.x - h.x) < (h.w || 64) * 0.65 &&
            pr.y > h.y - (h.h || 112) - 8 &&
            pr.y < h.y + 8
          ) {
            breachHeroObstacle(h, h.kind === 'sonic_glass' ? '🔊 SHATTERED!' : '🚪 BREACHED!');
            if (!pr.piercing) {
              pr.life = 0;
              break;
            }
            continue;
          }
          if (
            h.bossProp &&
            !h.destroyed &&
            Math.abs(pr.x - h.x) < Math.max(46, (h.w || 64) * 0.65) &&
            pr.y > h.y - (h.h || 86) - 10 &&
            pr.y < h.y + 8
          ) {
            triggerBossSetPiece(h, player);
            if (!pr.piercing) {
              pr.life = 0;
              break;
            }
            continue;
          }
          if (
            !h.destroyed &&
            (h.kind === 'tesla' || (h.destructible && (h.hp === undefined || h.hp > 0))) &&
            Math.abs(pr.x - h.x) < (h.w || 64) * 0.55 &&
            pr.y > h.y - (h.h || 54) - 10 &&
            pr.y < h.y + 4
          ) {
            if (!pr.piercing) pr.life = 0;
            damageHazard(h, pr.dmg || 36, pr.x, pr.y);
            if (!pr.piercing) break;
          }
        }
      }
      // Wave 8 #3: Check destructible Boss Sub-Parts FIRST!
      if (pr.life > 0 && !pr.hitBoss && boss && boss.hp > 0) {
        const hitSub = tryDamageBossSubPart(boss, pr.x, pr.y, pr.charged ? 26 : 16, pr.dmg || 36, pr.color || '#38bdf8', {
          heroId: pr.heroId || null,
          isFinisherMove: Boolean(pr.charged || pr.isSpecial || pr.fromAssist),
          fromAssist: Boolean(pr.fromAssist),
          styleTag: pr.charged ? 'charged' : pr.fromAssist ? 'none' : pr.isSpecial ? 'special' : 'shot',
          stylePts: pr.charged ? 18 : pr.isSpecial ? 16 : 5
        });
        if (hitSub) {
          if (pr.piercing) pr.hitBoss = true;
          else pr.life = 0;
          engineState.score += Math.round(35 * (diff.scoreMult || 1));
        }
      }
      if (
        pr.life > 0 &&
        !pr.hitBoss &&
        boss &&
        boss.hp > 0 &&
        Math.abs(pr.x - boss.x) < Math.max(84, boss.w * 0.46) &&
        Math.abs(pr.y - boss.y) < Math.max(58, boss.h * 0.62)
      ) {
        const hit = damageBoss(pr.dmg || 36, pr.x, pr.y, pr.color || '#38bdf8', {
          heroId: pr.heroId || null,
          isFinisherMove: Boolean(pr.charged || pr.isSpecial || pr.fromAssist),
          fromAssist: Boolean(pr.fromAssist),
          styleTag: pr.charged ? 'charged' : pr.fromAssist ? 'none' : pr.isSpecial ? 'special' : 'shot',
          stylePts: pr.charged ? 18 : pr.isSpecial ? 16 : 5
        });
        if (!hit && boss.shielded) {
          pr.vx = -pr.vx * 0.7;
          pr.vy = -180;
          pr.life = Math.min(pr.life, 0.25);
        } else {
          if (pr.piercing) pr.hitBoss = true;
          else pr.life = 0;
          engineState.score += Math.round(50 * (diff.scoreMult || 1));
          if (pr.chargedKind === 'chain_bolt') {
            const nearby = engineState.enemies
              .filter(ally => ally.hp > 0)
              .map(ally => ({ ally, d: Math.hypot(ally.x - boss.x, (ally.y - ally.h * 0.5) - boss.y) }))
              .filter(item => item.d <= 240)
              .sort((a, b) => a.d - b.d)
              .slice(0, 2);
            for (const item of nearby) {
              if (item.ally.specialist === 'riot' && item.ally.shieldHp > 0) shatterRiotShield(item.ally);
              hitEnemy(item.ally, Math.round((pr.dmg || 54) * 0.78), boss.x, { stun: 0.45, color: '#facc15', verb: 'CHAIN!', styleTag: 'charged', stylePts: 6 });
              engineState.chainArcs.push({
                x1: boss.x,
                y1: boss.y,
                x2: item.ally.x,
                y2: item.ally.y - item.ally.h * 0.5,
                color: '#facc15',
                life: 0.24,
                maxLife: 0.24
              });
            }
          }
        }
      }
    } else {
      // #6 Enemy projectiles blocked by standing barricade / car cover!
      let blocked = false;
      for (const h of engineState.hazards) {
        if (
          !h.destroyed &&
          h.destructible &&
          (h.propKind === 'barricade' || h.propKind === 'car') &&
          Math.abs(pr.x - h.x) < (h.w || 64) * 0.5 &&
          pr.y > h.y - (h.h || 54) - 4 &&
          pr.y < h.y + 4
        ) {
          pr.life = 0;
          blocked = true;
          spawnParticles(pr.x, pr.y, '#fde047', 8);
          damageHazard(h, 6, pr.x, pr.y);
          break;
        }
      }
      if (!blocked) {
        // Wave 8 #8: Close Call Perfect Evade near-miss check!
        for (const lp of livePlayers) {
          if ((lp.p.dodgeTimer || 0) > 0 && !lp.p.closeCallTriggeredThisRoll) {
            tryTriggerCloseCall(lp.p, pr.x, pr.y);
          }
        }
        const prRect = { x: pr.x - 11, y: pr.y - 11, w: 22, h: 22 };
        for (const lp of livePlayers) {
          if (rectsOverlap(getPlayerRect(lp.p), prRect)) {
            // Wave 7 Gameplay #3: Perfect Parry window (Cody Shield Bash / Brigitte Sonic Bark)
            if ((lp.p.parryWindow || 0) > 0 && !lp.p.downed) {
              executePerfectParry(lp.p, pr);
              break;
            }
            // Cody Mastery Passive: Auto-Reflect Aegis (auto-reflects 1 enemy projectile every 6s / 4s at Lv 5!)
            if (lp.heroId === 'cody' && !lp.p.downed && (lp.p.autoReflectCd || 0) <= 0) {
              const codyM = getSafeHeroMastery('cody');
              if (codyM.passiveUnlocked) {
                pr.friendly = true;
                pr.fromPlayer = true;
                pr.vx = Math.abs(pr.vx || 0) > 40 ? -pr.vx * 1.15 : (lp.p.facing || 1) * 680;
                pr.vy = (pr.vy || 0) * -0.25;
                pr.dmg = 40;
                pr.color = '#38bdf8';
                pr.accent = '#fef08a';
                pr.life = Math.max(pr.life || 0, 1.35);
                lp.p.autoReflectFlash = 0.45;
                lp.p.autoReflectCd = codyM.isLv5 ? 4.0 : 6.0;
                audio.sfx('shield_clang');
                spawnRing(lp.p.x, lp.p.y - 42, 86, '#38bdf8', 0.36);
                spawnParticles(pr.x, pr.y, '#38bdf8', 14);
                spawnPopup(lp.p.x, lp.p.y - 96, '🛡️ AUTO-REFLECT!', '#38bdf8', 1.15);
                break;
              }
            }
            pr.life = 0;
            damagePlayer(pr.dmg || 15, pr.x - (pr.vx || 0) * 0.05, lp.p, { isProjectile: true });
            break;
          }
        }
      }
    }
  }
  engineState.projectiles = engineState.projectiles.filter(p => p.life > 0);

  // Particles, Explosions, Floating Comic Pop-Ups & #13 Comic Starbursts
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

  engineState.comicBursts.forEach(b => {
    b.life -= rawDt;
  });
  engineState.comicBursts = engineState.comicBursts.filter(b => b.life > 0);

  engineState.rings.forEach(rg => {
    rg.life -= dt;
    rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 12);
  });
  engineState.rings = engineState.rings.filter(rg => rg.life > 0);

  // #9 Dynamic Surface FX (dust, splash, skid, scorch) & Chain-Lightning Arcs
  for (const fx of engineState.surfaceFx) {
    fx.life -= dt;
    if (fx.kind === 'dust') {
      fx.x += (fx.vx || 0) * dt;
      fx.y += (fx.vy || 0) * dt;
      fx.vx = (fx.vx || 0) * 0.92;
      fx.r = (fx.r || 8) + 14 * dt;
    } else if (fx.kind === 'splash') {
      fx.x += (fx.vx || 0) * dt;
      fx.y += (fx.vy || 0) * dt;
      fx.vy = (fx.vy || 0) + 520 * dt;
    }
  }
  engineState.surfaceFx = engineState.surfaceFx.filter(fx => fx.life > 0);

  engineState.chainArcs.forEach(a => { a.life -= rawDt; });
  engineState.chainArcs = engineState.chainArcs.filter(a => a.life > 0);

  // Wave 8: Boss debris & Elemental Synergy ring burst updates
  if (Array.isArray(engineState.bossDebris) && engineState.bossDebris.length > 0) {
    for (const d of engineState.bossDebris) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 680 * dt;
      d.rot += d.vrot * dt;
      d.life -= dt;
    }
    engineState.bossDebris = engineState.bossDebris.filter(d => d.life > 0);
  }
  if (Array.isArray(engineState.elementalBursts) && engineState.elementalBursts.length > 0) {
    for (const eb of engineState.elementalBursts) {
      eb.life -= rawDt;
    }
    engineState.elementalBursts = engineState.elementalBursts.filter(eb => eb.life > 0);
  }

  // Adaptive MIDI Stems & Studio OST Dynamic State
  const nextTension = nearbyCount >= 2;
  const nextDanger = player.hp < player.maxHp * 0.35;
  if (audio.tension !== nextTension || audio.danger !== nextDanger) {
    syncAudioDynamicState({ tension: nextTension, danger: nextDanger });
  }

  // #15 Directional Camera Look-Ahead (±110px) + Co-Op Centering + Smart Zoom-Out Framing!
  let focusX = player.x;
  let desiredZoom = 1.0;
  if (player2.active) {
    if (!player.downed && !player2.downed) {
      focusX = (player.x + player2.x) * 0.5;
      const spread = Math.abs(player.x - player2.x);
      desiredZoom = spread > 420 ? Math.max(0.8, 1.0 - ((spread - 420) / 560) * 0.2) : 1.0;
    } else if (player.downed && !player2.downed) {
      focusX = player2.x;
    }
  }
  engineState.coopZoom = (engineState.coopZoom || 1.0) + (desiredZoom - (engineState.coopZoom || 1.0)) * Math.min(1, rawDt * 4.5);
  const moveDir = Math.abs(player.vx) > 25 ? Math.sign(player.vx) : player.facing;
  const desiredLead = moveDir * 110;
  engineState.camLeadX += (desiredLead - engineState.camLeadX) * Math.min(1, rawDt * 4.2);

  let desiredCam = focusX + engineState.camLeadX - viewW * 0.38;
  if (boss && boss.hp > 0 && Math.abs(boss.x - focusX) < 980) {
    const midX = (focusX + boss.x) * 0.5;
    desiredCam = midX - viewW * 0.5;
  }
  const maxCam = Math.max(0, cfg.length - viewW + (engineState.mode === 'endless' ? 40 : 200));
  const targetCam = Math.max(0, Math.min(maxCam, desiredCam));
  engineState.cameraX += (targetCam - engineState.cameraX) * 0.12;

  // Level Completion Check & 1–3 Star Mastery Rating! (Campaign & Custom modes -> #8 Victory Sequence!)
  const bossCleared = !boss || boss.hp <= 0;
  const leadHeroX = player2.active && !player2.downed ? Math.max(player.x, player2.x) : player.x;
  if ((engineState.mode === 'custom' || engineState.mode === 'campaign') && leadHeroX >= cfg.length && bossCleared) {
    finishCampaignOrCustomLevel(cfg, Boolean(cfg.boss));
  }

  uiCallbacks.onHudUpdate();
}

export { renderComicFrame };

export function renderGame() {
  if (!ctx) return;
  // Auto-sync canvas backing size & groundY if iOS Safari rotates or resizes its floating URL bar asynchronously
  if (
    canvas &&
    canvas.clientWidth > 0 &&
    canvas.clientHeight > 0 &&
    (Math.round(canvas.clientWidth) !== _lastCanvasCssW || Math.round(canvas.clientHeight) !== _lastCanvasCssH)
  ) {
    resizeCanvas();
  }
  const { w, h } = getViewSize();
  const cfg = getActiveCfg();
  const saga = getSagaById(cfg.saga);
  const cameraX = engineState.cameraX;

  ctx.save();
  if (engineState.shakeTimer > 0 && engineState.settings.screenShake) {
    const mag = Math.min(10, 4 + engineState.shakeTimer * 18);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // 1. Multi-layer 21:9 parallax: far panoramic backdrop (0.3x) OR Cosmic Bonus Rush backdrop
  const br = engineState.bonusRoom;
  const elapsed = br ? br.elapsed : engineState.levelElapsed;
  if (br) {
    drawBonusRoomBackdrop(ctx, w, h, cameraX, elapsed);
  } else {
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
  }

  ctx.save();
  const z = engineState.coopZoom && engineState.coopZoom < 0.999 ? engineState.coopZoom : 1.0;
  if (z < 1.0) {
    ctx.translate(w * 0.5, h * 0.55);
    ctx.scale(z, z);
    ctx.translate(-w * 0.5, -h * 0.55);
  }
  ctx.translate(-cameraX, 0);

  const sagaMap = SPRITE_MAP[cfg.saga] || SPRITE_MAP[1];
  const groundY = engineState.groundY || Math.max(420, h - 96);

  // 2. Terrain Platforms (Architectural Highway Overpass for Sagas 1–2 elevated decks + Semantic Sprites + Bonus Star Pads)
  for (const p of engineState.platforms) {
    if (p.fallen || p.x + p.w < cameraX - 80 || p.x > cameraX + w + 80) continue;

    if (p.kind === 'drawbridge') {
      drawHoloDrawbridge(ctx, p, elapsed);
      continue;
    }

    if (p.kind === 'bonus_floor' || p.kind === 'bonus_pad') {
      ctx.save();
      const gGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      gGrad.addColorStop(0, p.kind === 'bonus_pad' ? '#10b981' : '#0f766e');
      gGrad.addColorStop(1, '#064e3b');
      ctx.fillStyle = gGrad;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, p.kind === 'bonus_pad' ? 10 : 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
      for (let sx = p.x + 18; sx < p.x + p.w - 18; sx += 36) {
        ctx.fillRect(sx, p.y + 4, 16, 3);
      }
      ctx.restore();
      continue;
    }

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

  // 2b. #9 Ground-Level Surface FX Decals (Charred Scorch Marks & Escape SUV Tire Skids)
  drawSurfaceFxDecals(ctx, cameraX, w);

  // 3. Hazards & Obstacles (Exact mapped sprites: Hydrants, Fissures, Laser Gates, Crushers + new Saga hazards)
  for (const hz of engineState.hazards) {
    if (hz.destroyed) continue;
    if (hz.x + (hz.w || 64) < cameraX - 120 || hz.x > cameraX + w + 120) continue;

    if (hz.kind === 'switch') {
      drawPowerRelaySwitch(ctx, hz, elapsed);
      continue;
    }

    if (hz.kind === 'trap_crate') {
      drawTrapCrate(ctx, hz, groundY, elapsed);
      continue;
    }

    if (hz.kind === 'bonus_portal') {
      drawBonusPortal(ctx, hz, elapsed);
      continue;
    }

    if (hz.kind === 'rescue_pod') {
      if (!hz.rescued) {
        drawRescuePod(ctx, hz, elapsed);
      }
      continue;
    }

    // Wave 8 #7: Render Interactive Traversal Toys (zipline, launch_pad, rift_mirror)
    if (hz.kind === 'zipline') {
      ctx.save();
      // Utility poles
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.fillRect(hz.x1 - 7, hz.y1 - 8, 14, Math.max(40, groundY - hz.y1 + 12));
      ctx.strokeRect(hz.x1 - 7, hz.y1 - 8, 14, Math.max(40, groundY - hz.y1 + 12));
      ctx.fillRect(hz.x2 - 7, hz.y2 - 8, 14, Math.max(40, groundY - hz.y2 + 12));
      ctx.strokeRect(hz.x2 - 7, hz.y2 - 8, 14, Math.max(40, groundY - hz.y2 + 12));
      // Sagging energized cable
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(hz.x1, hz.y1);
      ctx.quadraticCurveTo((hz.x1 + hz.x2) * 0.5, (hz.y1 + hz.y2) * 0.5 + 36, hz.x2, hz.y2);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(hz.x1, hz.y1);
      ctx.quadraticCurveTo((hz.x1 + hz.x2) * 0.5, (hz.y1 + hz.y2) * 0.5 + 36, hz.x2, hz.y2);
      ctx.stroke();
      // Pulsing golden entry ring
      const zp = 1 + Math.sin(elapsed * 8) * 0.14;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(hz.x1, hz.y1, 14 * zp, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (hz.kind === 'launch_pad') {
      ctx.save();
      const pw = hz.w || 68;
      const bounce = (hz.bounceAnim || 0) / 0.35;
      const lift = bounce * 16;
      // Piston base
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(hz.x - pw * 0.5, hz.y - 12, pw, 14, 5);
      ctx.fill();
      ctx.stroke();
      // Hydraulic shaft
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(hz.x - 10, hz.y - 22 - lift, 20, 12 + lift);
      // Yellow/cyan launcher cap
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(hz.x - pw * 0.44, hz.y - 26 - lift, pw * 0.88, 12, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▲▲', hz.x, hz.y - 30 - lift);
      ctx.restore();
      continue;
    }

    if (hz.kind === 'rift_mirror') {
      ctx.save();
      const mw = hz.w || 44;
      const mh = hz.h || 96;
      const mcol = hz.color || '#c084fc';
      const pulse = 0.8 + Math.sin(elapsed * 7) * 0.2;
      ctx.translate(hz.x, hz.y - mh * 0.5);
      ctx.shadowColor = mcol;
      ctx.shadowBlur = 16 * pulse;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = mcol;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, mw * 0.5, mh * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, mh * 0.45);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, mcol);
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.1)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, mw * 0.36, mh * 0.38, Math.sin(elapsed * 4) * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    // Wave 7 Balance #6: Glowing cyan road speed pad
    if (hz.kind === 'speed_pad') {
      ctx.save();
      const pw = hz.w || 96;
      const pulse = 0.72 + Math.sin(elapsed * 10) * 0.25;
      ctx.fillStyle = `rgba(34, 211, 238, ${0.32 * pulse})`;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(hz.x - pw * 0.5, hz.y - 12, pw, 14, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('»» BOOST »»', hz.x, hz.y - 1);
      ctx.restore();
      continue;
    }

    // Wave 7 Gameplay #2: Hero-Specific World Obstacles (heavy_door, sonic_glass, laser_duct, high_vault)
    if (hz.kind === 'heavy_door') {
      const dw = hz.w || 64;
      const dh = hz.h || 112;
      ctx.save();
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.fillRect(hz.x - dw * 0.5, hz.y - dh, dw, dh);
      ctx.strokeRect(hz.x - dw * 0.5, hz.y - dh, dw, dh);
      ctx.fillStyle = '#f59e0b';
      for (let sy = hz.y - dh + 16; sy < hz.y - 12; sy += 24) {
        ctx.fillRect(hz.x - dw * 0.42, sy, dw * 0.84, 6);
      }
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛡️/🐾', hz.x, hz.y - dh - 20);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('BASH / SLAM', hz.x, hz.y - dh - 7);
      ctx.restore();
      continue;
    }
    if (hz.kind === 'sonic_glass') {
      const gw = hz.w || 58;
      const gh = hz.h || 112;
      ctx.save();
      const grad = ctx.createLinearGradient(hz.x - gw * 0.5, hz.y - gh, hz.x + gw * 0.5, hz.y);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.54)');
      grad.addColorStop(1, 'rgba(254, 243, 199, 0.78)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(hz.x - gw * 0.5, hz.y - gh, gw, gh, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔊 BARK', hz.x, hz.y - gh - 10);
      ctx.restore();
      continue;
    }
    if (hz.kind === 'laser_duct') {
      const lw = hz.w || 88;
      const lh = hz.h || 64;
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 12;
      for (let by = hz.y - lh + 16; by <= hz.y - 12; by += 18) {
        ctx.beginPath();
        ctx.moveTo(hz.x - lw * 0.45, by);
        ctx.lineTo(hz.x + lw * 0.45, by);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(hz.x - lw * 0.5, hz.y - lh, 10, lh);
      ctx.fillRect(hz.x + lw * 0.5 - 10, hz.y - lh, 10, lh);
      ctx.fillStyle = '#34d399';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHARLIE SLIP', hz.x, hz.y - lh - 8);
      ctx.restore();
      continue;
    }
    if (hz.kind === 'high_vault') {
      ctx.save();
      ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect(hz.x - (hz.w || 150) * 0.5, hz.y - (hz.h || 32), hz.w || 150, hz.h || 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fbcfe8';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ MEGAN VAULT', hz.x, hz.y - (hz.h || 32) - 6);
      ctx.restore();
      continue;
    }

    // Wave 7 Gameplay #5: Boss Arena Interactive Set-Pieces
    if (hz.bossProp) {
      ctx.save();
      const bw = hz.w || 64;
      const bh = hz.h || 72;
      const pulse = 0.78 + Math.sin(elapsed * 8 + (hz.phase || 0)) * 0.22;
      const col =
        hz.kind === 'boss_relay' ? '#22d3ee' :
        hz.kind === 'boss_car' ? '#f97316' :
        hz.kind === 'boss_magma_vent' ? '#fb923c' : '#c084fc';
      const icon =
        hz.kind === 'boss_relay' ? '⚡' :
        hz.kind === 'boss_car' ? '🚗' :
        hz.kind === 'boss_magma_vent' ? '🌋' : '💎';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.shadowColor = col;
      ctx.shadowBlur = 14 * pulse;
      ctx.beginPath();
      ctx.roundRect(hz.x - bw * 0.45, hz.y - bh, bw * 0.9, bh, 10);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = col;
      ctx.font = '900 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(icon, hz.x, hz.y - bh * 0.38);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 10px sans-serif';
      ctx.fillText('HIT!', hz.x, hz.y - bh - 8);
      ctx.restore();
      continue;
    }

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
      if (hz.disabled) {
        // Powered-down disabled emitter posts with calm emerald offline indicator
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.fillRect(hz.x - 18, hz.y - 12, 36, 12);
        ctx.strokeRect(hz.x - 18, hz.y - 12, 36, 12);
        ctx.fillRect(hz.x - 18, hz.y - hz.h, 36, 12);
        ctx.strokeRect(hz.x - 18, hz.y - hz.h, 36, 12);
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(hz.x, hz.y - 6, 3.5, 0, Math.PI * 2);
        ctx.arc(hz.x, hz.y - hz.h + 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (hz.active) {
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
      const hitJx = hz.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0;
      ctx.save();
      if (obsSprite) {
        ctx.drawImage(obsSprite, hz.x - hz.w * 0.6 + hitJx, hz.y - hz.h * 1.2, hz.w * 1.2, hz.h * 1.2);
      } else {
        ctx.fillStyle = hz.propKind === 'car' ? '#dc2626' : hz.propKind === 'crate' ? '#b45309' : '#475569';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.fillRect(hz.x - hz.w * 0.5 + hitJx, hz.y - hz.h, hz.w, hz.h);
        ctx.strokeRect(hz.x - hz.w * 0.5 + hitJx, hz.y - hz.h, hz.w, hz.h);
      }
      if (hz.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.fillRect(hz.x - hz.w * 0.5, hz.y - hz.h, hz.w, hz.h);
      }
      // #6 Destructible Cover HP bar & exploding car danger spark when damaged
      if (hz.destructible && hz.maxHp > 0 && hz.hp < hz.maxHp) {
        const bw = Math.max(38, hz.w * 0.72);
        const frac = Math.max(0, hz.hp / hz.maxHp);
        ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
        ctx.fillRect(hz.x - bw * 0.5, hz.y - hz.h - 14, bw, 6);
        ctx.fillStyle = hz.propKind === 'car' ? '#f97316' : '#facc15';
        ctx.fillRect(hz.x - bw * 0.5 + 1, hz.y - hz.h - 13, (bw - 2) * frac, 4);
        if (hz.propKind === 'car' && Math.floor(elapsed * 14) % 2 === 0) {
          ctx.fillStyle = '#fb923c';
          ctx.font = '900 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🔥', hz.x, hz.y - hz.h - 20);
        }
      }
      ctx.restore();
    }
  }

  // 4. Pickups (Animated bobbing & glowing Medkits, Energy Cells, Orange Checkpoint Flags & #4 Hidden Collectibles)
  for (const item of engineState.pickups) {
    if (item.collected && item.kind !== 'flag') continue;
    const isCollectible = item.type === 'collectible' || item.kind === 'collectible';
    const bob = item.kind === 'flag' || item.kind === 'vehicle' ? 0 : Math.sin(elapsed * 4.6 + item.x * 0.025) * 4.5;
    if (item.kind === 'vehicle') {
      drawVehiclePickup(ctx, item, elapsed);
    } else if (item.kind === 'bonus_bone') {
      drawCollectibleItem(ctx, { ...item, variant: 'bone' }, bob, elapsed);
    } else if (item.kind === 'bonus_cell') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.arc(item.x, item.y - 20 + bob, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(item.x - 10, item.y - 34 + bob, 20, 28, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚡', item.x, item.y - 15 + bob);
      ctx.restore();
    } else if (isCollectible) {
      drawCollectibleItem(ctx, item, bob, elapsed);
    } else if (item.kind === 'medkit') {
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

  // 5. Enemies (Hero-facing orientation + lively animated gait, hover, recoil, hit flash & #6 Elite Mini-Bosses!)
  for (const e of engineState.enemies) {
    if (e.hp <= 0) continue;
    const pool = e.flying ? sagaMap.flyingEnemies : sagaMap.groundEnemies;
    const sl = e.customSprite
      ? getMappedSprite(e.customSprite)
      : pool && pool.length > 0
      ? getMappedSprite(pool[(e.spriteIdx || 0) % pool.length])
      : null;
    const facing = e.facing || (player.x < e.x ? -1 : 1);
    const phase = e.animPhase || 0;
    const recoil = e.recoilTimer > 0 ? (e.recoilTimer / 0.2) : 0;

    ctx.save();
    ctx.translate(e.x, e.y);

    // #6 Glowing Elite Mini-Boss Aura behind sprite
    if (e.isMiniBoss) {
      drawMiniBossAura(ctx, e, elapsed);
    }

    // Grounded contact shadow (scales cleanly when airborne; steady when stationary!) or thruster/tractor glow under flyers
    if (!e.flying) {
      if (e.isBoulder) {
        const stepPulse = Math.abs(Math.sin(phase));
        ctx.fillStyle = 'rgba(5, 8, 17, 0.36)';
        ctx.beginPath();
        ctx.ellipse(0, 0, e.w * (0.44 - stepPulse * 0.08), 5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const gAirborne = e.onGround === false;
        const distOff = gAirborne ? Math.max(0, groundY - e.y) : 0;
        const gSpeed = Math.abs(e.vx || 0);
        const stepPulse = !gAirborne && gSpeed >= 18 ? Math.abs(Math.sin(e.walkPhase ?? phase)) : 0;
        const shAlpha = gAirborne ? Math.max(0.08, 0.36 - distOff * 0.0014) : 0.38;
        const shScale = gAirborne ? Math.max(0.42, 1.0 - distOff * 0.0022) : 1.0;
        ctx.fillStyle = `rgba(5, 8, 17, ${shAlpha})`;
        ctx.beginPath();
        ctx.ellipse(0, gAirborne ? Math.min(34, distOff) : 0, e.w * (0.44 - stepPulse * 0.06) * shScale, 5.5 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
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

    // #7 Saga 4 Obsidian Brute fiery wind-up & bull-rush charge aura behind sprite
    if (!e.flying && !e.isBoulder && ((e.chargeWindup || 0) > 0 || (e.bullRushTimer || 0) > 0)) {
      const windup = (e.chargeWindup || 0) > 0;
      const pulse = 1 + Math.sin(elapsed * (windup ? 26 : 18)) * 0.14;
      const auraR = Math.max(e.w, e.h) * (windup ? 0.72 : 0.82) * pulse;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ag = ctx.createRadialGradient(0, -e.h * 0.5, 8, 0, -e.h * 0.5, auraR);
      ag.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
      ag.addColorStop(0.45, 'rgba(249, 115, 22, 0.62)');
      ag.addColorStop(0.78, 'rgba(220, 38, 38, 0.34)');
      ag.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, -e.h * 0.5, auraR, 0, Math.PI * 2);
      ctx.fill();
      if ((e.bullRushTimer || 0) > 0) {
        // Fiery trailing charge speed streaks behind the rushing brute
        const streakGrad = ctx.createLinearGradient(0, -e.h * 0.5, -e.w * 1.5, -e.h * 0.5);
        streakGrad.addColorStop(0, 'rgba(251, 146, 60, 0.75)');
        streakGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = streakGrad;
        ctx.beginPath();
        ctx.moveTo(0, -e.h * 0.92);
        ctx.lineTo(-e.w * 1.45, -e.h * 0.62);
        ctx.lineTo(-e.w * 1.25, -e.h * 0.18);
        ctx.lineTo(0, -e.h * 0.08);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Apply lively movement animation (4-frame animated ground sprites + 2-band articulated fallback, limping crash-alien, rolling boulder, or sputtering UFO)
    const hitJitter = e.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0;
    if (e.isMiniBoss && e.miniBossId === 'magma_brute') {
      // Lv 8 MAGMA BRUTE: Towering hand-inked molten rock titan framing its sprite!
      drawMagmaBruteTitan(ctx, e, sl, e.walkPhase ?? phase, recoil, hitJitter, elapsed);
    } else if (e.isBoulder) {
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
      const flyAnimFrame =
        !e.isMiniBoss && typeof getFlyingEnemyAnimFrame === 'function'
          ? getFlyingEnemyAnimFrame(cfg.saga, e.spriteIdx || 0, {
              flyPhase: phase,
              recoil,
              aiming: (e.sniperAimTimer || 0) > 0,
              speed: Math.abs(e.vx || 0)
            })
          : null;

      if (flyAnimFrame) {
        const bank = Math.sin(phase * 0.5) * 0.08 + sputter - recoil * 0.14;
        ctx.translate(hitJitter - recoil * 6, e.isCrashAlien ? Math.sin(elapsed * 14 + phase) * 3 : 0);
        ctx.rotate(bank);

        // Wave 6 (#2): Crisp thruster / wing energy glow behind animated flying adversary
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glowPulse = 0.86 + Math.sin(elapsed * 14 + phase) * 0.14;
        const glowCol =
          cfg.saga === 1 || cfg.saga === 2
            ? (e.spriteIdx || 0) % 2 === 1
              ? 'rgba(192, 132, 252, 0.58)'
              : 'rgba(74, 222, 128, 0.58)'
            : cfg.saga === 3
              ? 'rgba(34, 211, 238, 0.62)'
              : 'rgba(168, 85, 247, 0.65)';
        const glowX = cfg.saga === 4 ? -e.w * 0.12 : -e.w * 0.24;
        const glowY = cfg.saga === 1 || cfg.saga === 2 ? -e.h * 0.34 : -e.h * 0.48;
        const glowR = Math.max(e.w, e.h) * 0.54 * glowPulse;
        const gGrad = ctx.createRadialGradient(glowX, glowY, 4, glowX, glowY, glowR);
        gGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        gGrad.addColorStop(0.45, glowCol);
        gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(glowX, glowY, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const fw = flyAnimFrame.naturalWidth || flyAnimFrame.width || e.w;
        const fh = flyAnimFrame.naturalHeight || flyAnimFrame.height || e.h;
        const aspect = fw / Math.max(1, fh);
        let dw = e.w * 1.28;
        let dh = dw / Math.max(0.25, aspect);
        if (dh > e.h * 1.38) {
          dh = e.h * 1.38;
          dw = dh * aspect;
        }
        ctx.drawImage(flyAnimFrame, -dw * 0.5, -e.h * 0.56 - dh * 0.5, dw, dh);
      } else {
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
      }
    } else {
      // #5 & #6 Stride-locked ground enemy rendering: 4-frame animated sprite + articulated 2-band fallback!
      const speed = Math.abs(e.vx || 0);
      const isAirborne = e.onGround === false;
      const isMoving = !isAirborne && speed >= 18 && (e.kbTimer || 0) <= 0;
      const isCharging = (e.chargeWindup || 0) > 0 || (e.bullRushTimer || 0) > 0;
      const walkPhase = e.walkPhase ?? phase;
      const forwardSpeed = (e.vx || 0) * facing;
      const landSq = Math.max(0, e.landSquash || 0);
      const crouchAmt = (e.aimPlantTimer || 0) > 0 || (e.chargeWindup || 0) > 0 ? 0.065 : 0;
      const idleBreath =
        !isMoving && !isAirborne && (e.kbTimer || 0) <= 0
          ? Math.sin(elapsed * 3.5 + (e.spriteIdx || 0) * 1.3) * 0.025
          : 0;
      const stumbleLocal = (e.stumbleTilt || 0) * facing;
      const windJitter = (e.chargeWindup || 0) > 0 ? Math.sin(elapsed * 42) * 2.5 : 0;
      const jumpStretch = isAirborne && (e.vy || 0) < -160 ? 0.045 : 0;

      const lean =
        (e.bullRushTimer || 0) > 0
          ? 0.16
          : isAirborne
            ? Math.max(-0.18, Math.min(0.18, (e.vy || 0) * 0.00028))
            : forwardSpeed > 40
              ? 0.08
              : forwardSpeed < -35
                ? -0.05
                : e.isCrashAlien
                  ? 0.08 + (isMoving ? Math.sin(walkPhase) * 0.08 : 0)
                  : 0;

      const sqX = 1 + landSq * 0.55 + crouchAmt * 0.85 - idleBreath * 0.5 - jumpStretch * 0.5;
      const sqY = 1 - landSq * 0.45 - crouchAmt + idleBreath + jumpStretch;

      const animSpriteIdx = e.miniBossId === 'aegis_siege' ? 0 : (e.spriteIdx || 0);
      const animFrame =
        typeof getGroundEnemyAnimFrame === 'function'
          ? getGroundEnemyAnimFrame(cfg.saga, animSpriteIdx, {
              speed,
              walkPhase,
              recoil,
              airborne: isAirborne,
              charging: isCharging,
              isBoulder: Boolean(e.isBoulder)
            })
          : null;

      ctx.translate(hitJitter + windJitter - recoil * 6, 0);
      ctx.scale(sqX, sqY);

      if (animFrame) {
        const fw = animFrame.naturalWidth || animFrame.width || e.w;
        const fh = animFrame.naturalHeight || animFrame.height || e.h;
        const dh = e.h * 1.15;
        const dw = dh * (fw / Math.max(1, fh));
        const strideSin = Math.sin(walkPhase);
        const stepDip = isMoving
          ? e.isCrashAlien
            ? strideSin > 0
              ? -strideSin * 4.5
              : -strideSin * 1.5
            : -Math.abs(strideSin) * 2.4
          : 0;
        const totalTilt = lean + stumbleLocal - recoil * 0.14;
        ctx.save();
        ctx.translate(0, stepDip);
        ctx.rotate(totalTilt);
        ctx.drawImage(animFrame, -dw * 0.5, -dh, dw, dh);
        ctx.restore();
      } else if (sl) {
        // Articulated 2-band torso/leg shear fallback (bottom 38% swinging legs + top 62% counter-bobbing torso!)
        const sw = sl.naturalWidth || sl.width || e.w;
        const sh = sl.naturalHeight || sl.height || e.h;
        const dw = e.w * 1.3;
        const dh = e.h * 1.15;
        const shTop = Math.max(1, Math.round(sh * 0.62));
        const shBot = Math.max(1, sh - shTop);
        const dhTop = dh * 0.62;
        const dhBot = dh * 0.38;
        const overlapSrc = Math.max(2, Math.round(sh * 0.025));
        const overlapDst = dh * 0.025;

        const strideSin = Math.sin(walkPhase);
        const legSkew = isMoving
          ? strideSin * (e.isCrashAlien ? 0.22 : 0.17)
          : isAirborne
            ? Math.max(-0.2, Math.min(0.2, -(e.vy || 0) * 0.0003))
            : 0;
        const torsoBob = isMoving
          ? e.isCrashAlien
            ? strideSin > 0
              ? -strideSin * 5.2
              : -strideSin * 1.6
            : -Math.abs(strideSin) * 3.2
          : 0;
        const torsoTilt = lean + stumbleLocal - recoil * 0.16 + (isMoving ? Math.cos(walkPhase) * 0.045 : 0);

        // Bottom 38% legs band anchored at waist, shearing smoothly with walkPhase
        ctx.save();
        ctx.rotate(stumbleLocal * 0.65);
        ctx.translate(0, -dhBot);
        ctx.transform(1, 0, legSkew, 1, 0, 0);
        ctx.drawImage(
          sl,
          0,
          Math.max(0, shTop - overlapSrc),
          sw,
          Math.min(sh - Math.max(0, shTop - overlapSrc), shBot + overlapSrc),
          -dw * 0.5,
          -overlapDst,
          dw,
          dhBot + overlapDst
        );
        ctx.restore();

        // Top 62% torso band anchored at waist, counter-bobbing & leaning into sprint
        ctx.save();
        ctx.translate(0, -dhBot + torsoBob);
        ctx.rotate(torsoTilt);
        ctx.drawImage(
          sl,
          0,
          0,
          sw,
          Math.min(sh, shTop + overlapSrc),
          -dw * 0.5,
          -dhTop,
          dw,
          dhTop + overlapDst
        );
        ctx.restore();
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

    // #2 Specialist Enemy Local Overlays: Riot Shield bar, Sniper scope glint, Repair Drone medical halo
    if (e.specialist === 'riot' && (e.shieldHp || 0) > 0) {
      const maxSh = Math.max(1, e.maxShieldHp || 60);
      const shFrac = Math.max(0, Math.min(1, e.shieldHp / maxSh));
      const sx = e.w * 0.44;
      const shTop = -e.h * 0.94;
      const shH = Math.max(44, e.h * 0.86);
      ctx.save();
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = e.shieldHitFlash > 0 ? 22 : 12;
      // Steel frame backing
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(sx - 4, shTop, 14, shH, 5);
      ctx.fill();
      ctx.stroke();
      // Glowing cyan energy shield plate
      const sGrad = ctx.createLinearGradient(sx, shTop, sx + 12, shTop + shH);
      sGrad.addColorStop(0, e.shieldHitFlash > 0 ? '#ffffff' : '#a5f3fc');
      sGrad.addColorStop(0.5, '#22d3ee');
      sGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.roundRect(sx + 1, shTop + 4, 10, shH - 8, 4);
      ctx.fill();
      // Crisp bright visor slit & shield integrity bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fillRect(sx + 3, shTop + shH * 0.2, 5, 10);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.fillRect(-20, -e.h - 14, 40, 6);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-19, -e.h - 13, 38 * shFrac, 4);
      ctx.restore();
    } else if (e.specialist === 'healer') {
      const hy = -e.h * 1.12 + Math.sin(elapsed * 6) * 3;
      ctx.save();
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#34d399';
      ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, hy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crisp emerald/white medical cross
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.2, hy - 8.5, 6.4, 17);
      ctx.fillRect(-8.5, hy - 3.2, 17, 6.4);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(-1.8, hy - 6.5, 3.6, 13);
      ctx.fillRect(-6.5, hy - 1.8, 13, 3.6);
      ctx.restore();
    } else if (e.specialist === 'sniper') {
      ctx.save();
      ctx.fillStyle = (e.sniperAimTimer || 0) > 0 ? '#f43f5e' : '#fb7185';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = (e.sniperAimTimer || 0) > 0 ? 14 : 6;
      ctx.beginPath();
      ctx.arc(e.w * 0.22, -e.h * 0.62, (e.sniperAimTimer || 0) > 0 ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Wave 8 #4: Pulsing elemental prime aura/icon above primed enemies!
    if (e.elemPrime && e.elemPrime.timer > 0) {
      const ey = -e.h - 24 + Math.sin(elapsed * 10) * 3;
      ctx.save();
      ctx.scale(facing, 1);
      ctx.shadowColor = e.elemPrime.color || '#facc15';
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
      ctx.strokeStyle = e.elemPrime.color || '#facc15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, ey, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(e.elemPrime.icon || '⚡', 0, ey + 1);
      ctx.restore();
    }
    // Wave 8 #6: UFO Reinforcement tractor-beam telegraph
    if ((e.reinforceTelegraph || 0) > 0) {
      ctx.save();
      ctx.scale(facing, 1);
      const tGrad = ctx.createLinearGradient(0, 0, 0, Math.max(40, groundY - e.y));
      tGrad.addColorStop(0, 'rgba(74, 222, 128, 0.55)');
      tGrad.addColorStop(1, 'rgba(74, 222, 128, 0.08)');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(48, Math.max(40, groundY - e.y));
      ctx.lineTo(-48, Math.max(40, groundY - e.y));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Wave 8 #6: Shadow Imp V-Dive chevron telegraph
    if ((e.vDiveTimer || 0) > 0) {
      ctx.save();
      ctx.scale(facing, 1);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -e.h * 0.1);
      ctx.lineTo(0, 12);
      ctx.lineTo(14, -e.h * 0.1);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // #6 Crisp Floating Elite Mini-Boss HP Bar ("⚔️ <NAME>") upright in world space
    if (e.isMiniBoss) {
      drawMiniBossHpBar(ctx, e, elapsed);
    }
  }

  // 5b. #2 World-Space Specialist Beams: Repair Drone Healing Beams & Sniper Crimson Laser Sights
  drawSpecialistEnemyBeams(ctx, elapsed);

  // 6. Revamped Visually Striking Multi-Phase Bosses & Telegraphed 3-Move Attack FX!
  const boss = engineState.boss;
  if (boss && boss.hp > 0) {
    drawBossSpectacle(ctx, boss, cfg, sagaMap, groundY, h, elapsed);
    // Wave 8 #3: Destructible Boss Sub-Parts, Armor-Broken Core Aura & Debris
    drawBossSubPartsAndDebris(ctx, boss, elapsed);
  }
  // Wave 8 #9: Kickable & Throwable World Props
  drawKickProps(ctx, elapsed);
  // Wave 8 #4: Elemental Synergy Expanding Shockwave Bursts
  drawElementalBursts(ctx);
  // Wave 8 #10: Zero-G Rift Anomaly Ambient FX in World Space
  drawLowGravZoneFX(ctx, cameraX, w, h, elapsed);

  // Wave 6 (#3): 3-Beat Comic Multi-Panel Shatter Crack & Fractured Shards in World Space
  if (engineState.finisherShatter && engineState.finisherShatter.timer > 0) {
    drawFinisherShatterWorld(ctx, engineState.finisherShatter, elapsed);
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

  // 6c. #9 Speedrun PB Holographic Ghost (rendered behind active heroes)
  if (
    engineState.mode === 'campaign' &&
    !br &&
    engineState.settings.showGhost !== false &&
    engineState.ghostData?.samples?.length > 0
  ) {
    drawSpeedrunGhost(ctx, engineState.ghostData, elapsed);
  }

  // 6d. #5 Tag-Team Assist Strike Outgoing Hero Phantom
  if (engineState.assistStrike && engineState.assistStrike.timer > 0) {
    drawAssistStrike(ctx, engineState.assistStrike, elapsed);
  }

  // 7. Player Heroes (P1 + optional #2 Co-Op P2, with #10 Alternate Skins & #6 Rideable Vehicles!)
  if (engineState.victorySeq && engineState.victorySeq.squad.length > 0) {
    drawVictorySeqWorld(ctx, engineState.victorySeq, groundY, elapsed);
  }
  if (player2.active) {
    drawHeroEntity(ctx, player2, player2.heroId, groundY, elapsed, 'P2');
  }
  drawHeroEntity(ctx, player, engineState.selectedHeroId, groundY, elapsed, player2.active ? 'P1' : null);

  // 7b. #9 Airborne Surface FX (Comic Dust Puffs & Sparkling Hydrant Water Splashes)
  drawSurfaceFxAirborne(ctx);

  // 8. Hand-Drawn Comic Projectiles, Chain-Lightning Arcs, Sprite Explosions, Particles, Pop-Ups & #13 Comic Starbursts
  for (const pr of engineState.projectiles) {
    drawComicProjectile(ctx, pr, elapsed);
  }
  for (const arc of engineState.chainArcs) {
    drawChainLightningArc(ctx, arc);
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
  for (const b of engineState.comicBursts) {
    drawComicBurst(ctx, b);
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

  // Animated Hand-Inked Disaster Chaser Wall (Lv 7 Churning Pyroclastic Flow / Lv 9 Curling Megatsunami)
  if (cfg.chaser) {
    drawDisasterChaser(ctx, cfg, engineState.chaserX, groundY, h, elapsed);
  }

  // Finish Goal Arch OR #1 Boss Arena Crimson Energy Barrier!
  if (engineState.mode !== 'endless' && !br) {
    const barrierLocked = Boolean(boss && boss.hp > 0);
    if (barrierLocked) {
      const bx = cfg.length - 12;
      const pulse = 0.65 + Math.sin(elapsed * 9) * 0.25;
      ctx.save();
      const bGrad = ctx.createLinearGradient(bx - 22, 0, bx + 22, 0);
      bGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      bGrad.addColorStop(0.5, `rgba(244, 63, 94, ${0.72 * pulse})`);
      bGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx - 24, 96, 48, h - 96);

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, 104);
      ctx.lineTo(bx, h);
      ctx.stroke();

      // Animated crimson energy scanlines
      ctx.strokeStyle = 'rgba(255, 228, 230, 0.85)';
      ctx.lineWidth = 2;
      for (let sy = 120 + ((elapsed * 90) % 36); sy < h; sy += 36) {
        ctx.beginPath();
        ctx.moveTo(bx - 12, sy);
        ctx.lineTo(bx + 12, sy - 8);
        ctx.stroke();
      }

      // Sign badge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - 132, 84, 240, 28, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.font = '900 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 DEFEAT BOSS TO UNLOCK', bx - 12, 102);
      ctx.restore();
    } else if (!cfg.isBossRush) {
      ctx.save();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cfg.length, 120, 14, h);
      if (engineState.barrierFlashTimer > 0) {
        ctx.globalAlpha = Math.min(1, engineState.barrierFlashTimer * 1.4);
        ctx.fillStyle = 'rgba(74, 222, 128, 0.45)';
        ctx.fillRect(cfg.length - 36, 90, 86, h);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#facc15';
      ctx.font = '900 16px sans-serif';
      ctx.fillText('NEXT SECTOR ➔', cfg.length - 50, 110);
      ctx.restore();
    }
  }

  ctx.restore();

  // Near foreground parallax layer (1.25x): soft drifting motes for depth
  if (!br) {
    drawParallaxAtmosphere(ctx, cfg, w, h, cameraX, elapsed, 'near');

    // #7 Dynamic Weather & Lighting Passes
    drawSagaWeather(ctx, cfg, w, h, elapsed);

    // #8 Foreground Silhouette Parallax Layer (1.35x depth, <= 48px at very bottom edge)
    drawForegroundSilhouettes(ctx, cfg, w, h, cameraX, elapsed);
  }

  // Brief green unlock flash across screen edges when Boss Barrier shatters
  if (engineState.barrierFlashTimer > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(74, 222, 128, ${Math.min(0.28, engineState.barrierFlashTimer * 0.35)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Wave 6 (#3): Interactive Boss Finisher Slow-Mo Golden Focus Lines & "⚡ FINISH IT!" Spotlight Reticle
  if (engineState.finisherSlowMo > 0 && boss && boss.hp > 0) {
    drawFinisherSlowMoOverlay(ctx, boss, w, h, cameraX, elapsed);
  }

  // #9 Dynamic Manga/Comic Cut-In Slash (layered cleanly right before Boss HUD)
  if (engineState.cutIn && engineState.cutIn.timer > 0) {
    drawComicCutIn(ctx, w, h, elapsed);
  }

  // 9. Screen-Space Arcade Overlays: AA Named Boss HUD Bar (+ Live Move Telegraph Pill) & Combo Badge
  if (boss && boss.hp > 0 && Math.abs(boss.x - getPrimaryTargetX()) < 1150) {
    const barW = Math.min(500, w - 80);
    const bx = (w - barW) * 0.5;
    const by = 82;
    const hasMoveBanner = Boolean(boss.moveName && (boss.movePhase === 'telegraph' || boss.movePhase === 'execute'));
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.strokeStyle = boss.shielded ? '#22d3ee' : boss.isEx ? '#facc15' : boss.phase === 2 ? '#f43f5e' : '#facc15';
    ctx.lineWidth = boss.isEx ? 3.2 : 2.6;
    if (boss.isEx) {
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.roundRect(bx - 14, by - 22, barW + 28, hasMoveBanner ? 62 : 44, 13);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = '900 12px "Segoe UI", sans-serif';
    ctx.fillStyle = boss.isEx ? '#fde047' : '#f8fafc';
    ctx.textAlign = 'left';
    const phaseTag = boss.shielded
      ? ' • 🛡️ SHIELDED'
      : boss.isEx
      ? ' • 🔥 EX ENRAGED'
      : boss.phase === 2
      ? ' • 🔥 PHASE 2 ENRAGED'
      : ' • PHASE 1';
    const cleanBossLabel = boss.isEx ? `👑 EX • ${String(boss.name || '').replace(/^EX\s+/i, '')}` : `👑 ${boss.name}`;
    ctx.fillText(`${cleanBossLabel}${phaseTag}`, bx, by - 6);

    ctx.textAlign = 'right';
    ctx.fillStyle = boss.isEx ? '#fca5a5' : '#cbd5e1';
    ctx.fillText(`${Math.ceil(boss.hp)} / ${boss.maxHp} HP`, bx + barW, by - 6);

    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.beginPath();
    ctx.roundRect(bx, by + 1, barW, 13, 6);
    ctx.fill();

    const hpGrad = ctx.createLinearGradient(bx, 0, bx + barW, 0);
    if (boss.shielded) {
      hpGrad.addColorStop(0, '#06b6d4');
      hpGrad.addColorStop(1, '#67e8f9');
    } else if (boss.isEx) {
      hpGrad.addColorStop(0, '#facc15');
      hpGrad.addColorStop(0.5, '#f97316');
      hpGrad.addColorStop(1, '#dc2626');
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

  // Endless Survival Wave Banner
  if (engineState.mode === 'endless' && engineState.endlessWaveBannerTimer > 0) {
    const a = Math.min(1, engineState.endlessWaveBannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - 150, 94, 300, 48, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = 'italic 900 24px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚔️ ENDLESS WAVE ${engineState.endlessWave}`, w * 0.5, 126);
    ctx.restore();
  }

  // #1 Cinematic Boss Intro Splash Overlay (1.5s comic-panel slash banner)
  if (engineState.bossIntro && engineState.bossIntro.timer > 0) {
    drawBossIntroSplash(ctx, engineState.bossIntro, w, h);
  }

  // #3 Family Overdrive Team Ultimate Cut-In Overlay
  if (engineState.ultimate && engineState.ultimate.timer > 0) {
    drawFamilyUltimateOverlay(ctx, engineState.ultimate, w, h, elapsed);
  }

  // #7 Zero-Gravity Bonus Rush Live Banner
  if (br) {
    drawBonusRoomBanner(ctx, br, w, elapsed);
  }

  // #9 Speedrun Checkpoint / Finish Split Delta Toast
  if (engineState.splitToast && engineState.splitToast.timer > 0) {
    drawSplitToast(ctx, engineState.splitToast, w);
  }

  // Wave 8 #10: Saga 3 Grid Blackout Atmospheric Darkness Lighting Pass
  if (engineState.activeSetPieceBanner?.kind === 'blackout_zone') {
    drawBlackoutOverlay(ctx, w, h, cameraX, elapsed);
  }

  // Wave 8 #2: Hand-Inked Rotating Comic Crosshair Reticle
  if (engineState.settings?.precisionAim !== false && engineState.gameState === 'playing' && !engineState.victorySeq) {
    drawWave8Crosshair(ctx, w, h, cameraX, elapsed);
  }

  // #8 Victory Confetti & Bold Comic Victory Banner Overlay
  if (engineState.victorySeq) {
    drawVictorySeqOverlay(ctx, engineState.victorySeq, w, h);
  }

  ctx.restore();
}

/* =========================================================================
   NEW AA RENDERERS: HERO SKINS, CO-OP P2, COLLECTIBLES, STARBURSTS,
   DYNAMIC WEATHER, BOSS INTRO SPLASH & FAMILY OVERDRIVE ULTIMATE
   ========================================================================= */
function drawHeroEntity(ctx, p, heroId, groundY, elapsed, badgeText) {
  // Brief comic star-burst ring on Tag-Team Swap (behind hero, fades in 0.28s)
  if (p.swapFlashTimer > 0) {
    const fFrac = p.swapFlashTimer / 0.28;
    const heroCol = getHeroById(heroId).color || '#facc15';
    const ringR = 26 + (1 - fFrac) * 46;
    ctx.save();
    ctx.translate(p.x, p.y - 36);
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

  // Downed Co-Op pulsing "REVIVE!" ring
  if (p.downed) {
    const pulse = 0.7 + Math.sin(elapsed * 9) * 0.3;
    ctx.save();
    ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 4, 42 + pulse * 8, 12 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'italic 900 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#090d16';
    ctx.strokeText('💚 REVIVE!', p.x, p.y - 78 - pulse * 5);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('💚 REVIVE!', p.x, p.y - 78 - pulse * 5);
    ctx.restore();
  }

  // Wave 6 (#6): Blazing Golden Comet Trail behind P2 during Co-Op Rescue Toss!
  if ((p.tossTimer || 0) > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const trail = Array.isArray(p.tossTrail) ? p.tossTrail : [];
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const frac = (i + 1) / Math.max(1, trail.length);
      const r = 10 + frac * 28;
      const g = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.75 * frac})`);
      g.addColorStop(0.42, `rgba(253, 224, 71, ${0.65 * frac})`);
      g.addColorStop(0.78, `rgba(249, 115, 22, ${0.38 * frac})`);
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const headPulse = 1 + Math.sin(elapsed * 28) * 0.12;
    const headR = 54 * headPulse;
    const hg = ctx.createRadialGradient(p.x, p.y - 38, 6, p.x, p.y - 38, headR);
    hg.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    hg.addColorStop(0.45, 'rgba(250, 204, 21, 0.62)');
    hg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 38, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wave 8 #8: Comic Dodge Roll Afterimage Silhouettes
  if (Array.isArray(p.afterimages) && p.afterimages.length > 0) {
    for (const ai of p.afterimages) {
      const a = Math.max(0, ai.life / Math.max(0.01, ai.maxLife)) * 0.45;
      ctx.save();
      ctx.translate(ai.x, ai.y - (ai.h || 84) * 0.5);
      ctx.scale(ai.facing || 1, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = ai.color || '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, (ai.h || 84) * 0.42, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (p.invuln > 0 && p.swapFlashTimer <= 0 && !(p.tossTimer > 0) && !(p.dodgeTimer > 0) && !p.downed && Math.floor(p.invuln * 16) % 2 === 0) {
    return;
  }

  const animState = {
    vx: p.vx,
    vy: p.vy,
    grounded: p.grounded,
    walkPhase: p.walkPhase,
    landSquash: p.landSquash,
    jumpStretch: p.jumpStretch || 0,
    skidTimer: p.skidTimer || 0,
    downSlamActive: Boolean(p.downSlamActive),
    atkTimer: p.atkTimer,
    specTimer: p.specTimer,
    odActive: p === player && player.odActive,
    gliding: p.gliding,
    elapsed
  };

  const sheetFrame = getHeroAnimFrame(heroId, animState);
  const skin = safeGetHeroSkin(heroId);
  const isDog = heroId === 'scooby' || heroId === 'brigitte' || heroId === 'charlie';
  const isLowPose = p.specTimer > 0 && heroId === 'charlie';
  const targetH =
    heroId === 'brigitte'
      ? p.h * 0.82
      : isDog
      ? isLowPose
        ? p.h * 0.72
        : p.h * 0.96
      : heroId === 'shep'
      ? p.h * 1.24
      : p.h * 1.36;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.downed) ctx.globalAlpha = 0.58;
  if (p.facing < 0) ctx.scale(-1, 1);
  // Wave 8 #8: Subtle dynamic spin & squash during Dodge Roll!
  if ((p.dodgeTimer || 0) > 0) {
    const rollFrac = 1 - p.dodgeTimer / 0.26;
    ctx.translate(0, -p.h * 0.42);
    ctx.rotate(rollFrac * Math.PI * 2);
    ctx.scale(1.12, 0.86);
    ctx.translate(0, p.h * 0.42);
  }

  const veh = p.vehicle;
  const vehLiftY = veh
    ? veh.type === 'suv'
      ? -18 + Math.sin(veh.bouncePhase || 0) * 2.4
      : veh.type === 'raft'
      ? -14 + Math.sin(elapsed * 9) * 2.5
      : -22 + Math.sin(elapsed * 7) * 3.5
    : 0;

  if (veh) {
    drawVehicleHull(ctx, veh.type, 'back', elapsed, veh.bouncePhase || 0, p.vx, veh.hp);
    ctx.save();
    ctx.translate(veh.type === 'suv' ? -4 : 0, vehLiftY);
  }

  if (sheetFrame) {
    // Grounded contact shadow directly beneath the hero's paws/feet (scales cleanly when airborne)
    const distOffGround = Math.max(0, groundY - p.y);
    const shadowAlpha = p.grounded ? 0.44 : Math.max(0.08, 0.36 - distOffGround * 0.0014);
    const shadowScale = p.grounded ? 1.0 : Math.max(0.45, 1.0 - distOffGround * 0.0022);
    ctx.save();
    ctx.fillStyle = `rgba(5, 8, 17, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, p.grounded ? 1 : Math.min(26, distOffGround), (isDog ? 35 : 26) * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle Overdrive energy aura behind hand-drawn sprite
    if (p === player && player.odActive) {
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
    const drawW = targetH * aspect;
    const hiResAnim = hasHighResHeroAnim(heroId);
    const absVx = Math.abs(p.vx);
    // High-res 6-frame run strips already contain anatomical vertical stride bounce, so keep procedural bob subtle!
    const runBob = p.grounded && absVx > 20
      ? -Math.abs(Math.sin(hiResAnim ? (p.walkPhase * Math.PI) / 3 : p.walkPhase)) * (hiResAnim ? 2.2 : 4.5)
      : 0;
    const landSq = Math.max(0, p.landSquash || 0);
    const jumpStr = Math.max(0, p.jumpStretch || 0);
    const idleBreath = p.grounded && absVx <= 20 && landSq <= 0.04 && !p.downed ? Math.sin(elapsed * 3.4) : 0;
    const squashX = 1 + landSq * 0.14 - jumpStr * 0.12 - idleBreath * 0.012;
    const squashY = 1 - landSq * 0.12 + jumpStr * 0.15 + idleBreath * 0.018;

    // Subtle hand-inked comic sprint motion streaks at full speed
    if (p.grounded && absVx > 250 && !veh && !p.downed && !(p.dodgeTimer > 0)) {
      const heroDef = getHeroById(heroId);
      ctx.save();
      ctx.strokeStyle = heroDef?.color || '#38bdf8';
      ctx.globalAlpha = Math.min(0.45, ((absVx - 230) / 170) * 0.42);
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      const streakShift = (elapsed * 340) % 28;
      for (let si = 0; si < 3; si++) {
        const sy = -targetH * (0.24 + si * 0.22);
        const sx0 = -drawW * 0.28 - si * 6 - streakShift * 0.4;
        const len = 16 + (si % 2) * 10;
        ctx.beginPath();
        ctx.moveTo(sx0, sy);
        ctx.lineTo(sx0 - len, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    if ((p.animTilt || 0) !== 0 && !(p.dodgeTimer > 0)) {
      ctx.rotate(p.animTilt);
    }
    ctx.scale(squashX, squashY);

    // Back-layer skin accessories (cape, wings, aura) rendered behind hero
    if (skin?.accessory === 'cape_red' || skin?.accessory === 'cape_gold' || skin?.accessory === 'wings_pink' || skin?.accessory === 'aura_gold') {
      drawSkinAccessory(ctx, skin.accessory, heroId, targetH, isDog, elapsed, p.gliding, runBob);
    }

    if (skin && skin.filter) {
      ctx.filter = skin.filter;
    }
    ctx.drawImage(sheetFrame, -drawW * 0.5, -targetH + runBob, drawW, targetH);
    ctx.filter = 'none';

    // Front-layer skin accessories (visors, space helmet, crown, halo, scarf)
    if (skin?.accessory && skin.accessory !== 'cape_red' && skin.accessory !== 'cape_gold' && skin.accessory !== 'wings_pink' && skin.accessory !== 'aura_gold') {
      drawSkinAccessory(ctx, skin.accessory, heroId, targetH, isDog, elapsed, p.gliding, runBob);
    }
  } else {
    ctx.scale(1.12, 1.12);
    if (skin && skin.filter) ctx.filter = skin.filter;
    drawAnimatedHero(ctx, heroId, animState);
    ctx.filter = 'none';
    if (skin?.accessory) {
      drawSkinAccessory(ctx, skin.accessory, heroId, targetH * 0.85, isDog, elapsed, p.gliding, 0);
    }
  }

  if (veh) {
    ctx.restore();
    drawVehicleHull(ctx, veh.type, 'front', elapsed, veh.bouncePhase || 0, p.vx, veh.hp);
  }
  ctx.restore();

  // Wave 7 Mastery Lv 10: Golden Maple Legend Aura + Active Barrier Shield Ring!
  const heroM = getSafeHeroMastery(heroId);
  if (heroM?.level >= 10 && !p.downed) {
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.48 + Math.sin(elapsed * 6) * 0.2})`;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 42, 34 + Math.sin(elapsed * 5) * 3, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if ((p.barrierHits || 0) > 0 && !p.downed) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 44, 42 + Math.sin(elapsed * 9) * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (hasMutator('big_head') && !p.downed) {
    ctx.save();
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎈', p.x, p.y - p.h - 24);
    ctx.restore();
  }

  // #1 Hold-to-Charge Swirling Energy Aura & Pulsing Progress Ring (visible while chargeTime >= 0.18s)
  if (!p.downed && (p.chargeTime || 0) >= 0.18) {
    const chargeThresh = 0.6 * (engineState.badgeBonuses?.chargeSpeedMult || 1.0);
    const frac = Math.max(0, Math.min(1, (p.chargeTime - 0.18) / Math.max(0.08, chargeThresh - 0.18)));
    const ready = p.chargeTime >= chargeThresh;
    const hCol = getHeroById(heroId).color || '#facc15';
    const cx = p.x;
    const cy = p.y - 42;
    const pulse = ready ? 1 + Math.sin(elapsed * 22) * 0.12 : 1 + Math.sin(elapsed * 12) * 0.05;
    const ringR = (38 + frac * 10) * pulse;

    ctx.save();
    ctx.translate(cx, cy);

    // Swirling additive charge aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, ringR * 1.45);
    aGrad.addColorStop(0, ready ? 'rgba(254, 240, 138, 0.55)' : 'rgba(255, 255, 255, 0.28)');
    aGrad.addColorStop(0.55, ready ? 'rgba(250, 204, 21, 0.36)' : 'rgba(56, 189, 248, 0.24)');
    aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3 orbiting swirling energy wisps converging toward hero
    for (let i = 0; i < 3; i++) {
      const ang = elapsed * (ready ? 11 : 7) + (i * Math.PI * 2) / 3;
      const orbR = ringR * (0.95 - frac * 0.18);
      const ox = Math.cos(ang) * orbR;
      const oy = Math.sin(ang) * orbR;
      ctx.fillStyle = ready ? '#fef08a' : hCol;
      ctx.shadowColor = ready ? '#facc15' : hCol;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(ox, oy, ready ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Track ring & bright pulsing progress arc
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ready ? '#fef08a' : hCol;
    ctx.shadowColor = ready ? '#facc15' : hCol;
    ctx.shadowBlur = ready ? 16 : 8;
    ctx.lineWidth = ready ? 5.2 : 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + frac * Math.PI * 2);
    ctx.stroke();

    if (ready) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Celebratory golden halo behind hero during #8 Victory Pose
  if (p === player && engineState.victorySeq) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const vr = 56 + Math.sin(elapsed * 12) * 8;
    const vg = ctx.createRadialGradient(p.x, p.y - 44, 8, p.x, p.y - 44, vr);
    vg.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
    vg.addColorStop(0.55, 'rgba(250, 204, 21, 0.28)');
    vg.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 44, vr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wave 5 (#1) Hero Mastery Passive Live Visuals (Cody Aegis Dome, Shep Dash Pips, Charlie Treasure Sense Radar)
  if (!p.downed) {
    const masteryVis = getSafeHeroMastery(heroId);
    if (heroId === 'cody' && (p.autoReflectFlash > 0 || (masteryVis.passiveUnlocked && (p.autoReflectCd || 0) <= 0))) {
      ctx.save();
      const domeY = p.y - 44;
      if (p.autoReflectFlash > 0) {
        const f = Math.min(1, p.autoReflectFlash / 0.45);
        const r = 50 + (1 - f) * 14;
        const grad = ctx.createRadialGradient(p.x, domeY, 10, p.x, domeY, r);
        grad.addColorStop(0, `rgba(186, 230, 253, ${0.22 * f})`);
        grad.addColorStop(0.68, `rgba(56, 189, 248, ${0.48 * f})`);
        grad.addColorStop(1, `rgba(56, 189, 248, ${0.05 * f})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, domeY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.95 * f})`;
        ctx.lineWidth = 3.6;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(p.x, domeY, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Subtle armed Aegis shimmer arc showing Auto-Reflect is ready
        const pulse = 0.45 + Math.sin(elapsed * 5) * 0.2;
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse * 0.55})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(p.x, domeY, 46, -Math.PI * 0.75, Math.PI * 0.25);
        ctx.stroke();
      }
      ctx.restore();
    } else if (heroId === 'shep' && masteryVis.passiveUnlocked) {
      const charges = p.dashCharges ?? 2;
      const pipY = p.y - targetH - (badgeText ? 26 : 10);
      ctx.save();
      for (let ci = 0; ci < 2; ci++) {
        const px = p.x + (ci === 0 ? -9 : 9);
        const ready = ci < charges;
        ctx.fillStyle = ready ? '#facc15' : 'rgba(15, 23, 42, 0.72)';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, pipY, ready ? 4.8 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (heroId === 'charlie' && masteryVis.passiveUnlocked && !engineState.bonusRoom) {
      // Treasure Sense Radar: pulsing golden compass chevron arrows pointing to closest Bone / Pod / Portal within 1400px
      let bestTarget = null;
      let bestDist = 1400;
      const ox = p.x;
      const oy = p.y - 42;
      for (const item of engineState.pickups) {
        if (!item.collected && (item.type === 'collectible' || item.kind === 'collectible')) {
          const d = Math.hypot(item.x - ox, (item.y - 20) - oy);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = { x: item.x, y: item.y - 20, kind: 'bone' };
          }
        }
      }
      for (const hz of engineState.hazards) {
        if (hz.kind === 'rescue_pod' && !hz.rescued) {
          const d = Math.hypot(hz.x - ox, (hz.y - 44) - oy);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = { x: hz.x, y: hz.y - 44, kind: 'pod' };
          }
        } else if (hz.kind === 'bonus_portal' && !hz.entered) {
          const d = Math.hypot(hz.x - ox, (hz.y - 48) - oy);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = { x: hz.x, y: hz.y - 48, kind: 'portal' };
          }
        }
      }
      if (bestTarget && bestDist > 48) {
        const ang = Math.atan2(bestTarget.y - oy, bestTarget.x - ox);
        const pulse = 0.72 + Math.sin(elapsed * 8.5) * 0.28;
        const orbitR = 54 + Math.sin(elapsed * 7) * 5;
        ctx.save();
        ctx.translate(ox, oy);
        // Subtle radar arc
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.32 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, orbitR - 8, ang - 0.52, ang + 0.52);
        ctx.stroke();
        // Twin pulsing golden compass chevrons pointing directly at the treasure
        ctx.rotate(ang);
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10;
        for (let ci = 0; ci < 2; ci++) {
          const cxOff = orbitR + ci * 10;
          const cAlpha = ci === 0 ? pulse : pulse * 0.65;
          ctx.fillStyle = `rgba(254, 240, 138, ${cAlpha})`;
          ctx.strokeStyle = `rgba(9, 13, 22, ${0.88 * cAlpha})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cxOff + 10, 0);
          ctx.lineTo(cxOff - 4, -8);
          ctx.lineTo(cxOff, 0);
          ctx.lineTo(cxOff - 4, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // Crisp "P2" (and optional "P1" in co-op) overhead badge
  if (badgeText && !p.downed) {
    const badgeY = p.y - targetH - 14;
    ctx.save();
    ctx.fillStyle = badgeText === 'P2' ? '#38bdf8' : '#facc15';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(p.x - 17, badgeY - 12, 34, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090d16';
    ctx.font = '900 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, p.x, badgeY + 1);
    ctx.restore();
  }
}

function drawSkinAccessory(ctx, acc, heroId, targetH, isDog, elapsed, gliding, runBob = 0) {
  ctx.save();
  const headY = (isDog ? -targetH * 0.72 : -targetH * 0.83) + runBob;
  const shoulderY = (isDog ? -targetH * 0.5 : -targetH * 0.62) + runBob;
  const headX = isDog ? 12 : 4;

  if (acc === 'visor_blue' || acc === 'visor_cyan' || acc === 'visor_green') {
    const col = acc === 'visor_blue' ? '#38bdf8' : acc === 'visor_cyan' ? '#22d3ee' : '#34d399';
    ctx.fillStyle = col;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.shadowColor = col;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(headX - 4, headY - 6, 20, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(headX, headY - 4.5, 9, 2.2);
  } else if (acc === 'cape_red' || acc === 'cape_gold') {
    const fill = acc === 'cape_gold' ? '#facc15' : '#ef4444';
    const shade = acc === 'cape_gold' ? '#ca8a04' : '#991b1b';
    const flutter = Math.sin(elapsed * 11) * 7;
    const capeLen = isDog ? 34 : 46;
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, shoulderY);
    ctx.quadraticCurveTo(-22, shoulderY + 14 + flutter * 0.4, -capeLen, shoulderY + 26 + flutter);
    ctx.lineTo(-capeLen + 8, shoulderY + 42 + flutter * 0.6);
    ctx.quadraticCurveTo(-18, shoulderY + 30, -4, shoulderY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, shoulderY + 8);
    ctx.lineTo(-capeLen + 10, shoulderY + 32 + flutter * 0.7);
    ctx.stroke();
  } else if (acc === 'wings_pink') {
    const flap = Math.sin(elapsed * (gliding ? 18 : 7)) * (gliding ? 12 : 6);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.88)';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = '#f472b6';
    ctx.shadowBlur = gliding ? 16 : 8;
    ctx.beginPath();
    ctx.moveTo(-6, shoulderY + 4);
    ctx.quadraticCurveTo(-34, shoulderY - 24 - flap, -44, shoulderY - 6 - flap);
    ctx.quadraticCurveTo(-30, shoulderY + 10, -34, shoulderY + 18 - flap * 0.5);
    ctx.quadraticCurveTo(-18, shoulderY + 18, -6, shoulderY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (acc === 'space_helmet') {
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(headX + 2, headY + 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(headX + 2, headY + 2, 16, -2.3, -1.1);
    ctx.stroke();
  } else if (acc === 'crown_gold') {
    const cy = headY - 12;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX - 10, cy + 8);
    ctx.lineTo(headX - 11, cy - 4);
    ctx.lineTo(headX - 4, cy + 2);
    ctx.lineTo(headX + 1, cy - 7);
    ctx.lineTo(headX + 6, cy + 2);
    ctx.lineTo(headX + 12, cy - 4);
    ctx.lineTo(headX + 11, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(headX + 1, cy + 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (acc === 'halo_gold') {
    const hy = headY - 20 + Math.sin(elapsed * 5) * 2.5;
    ctx.strokeStyle = '#fde047';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(headX - 2, hy, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (acc === 'scarf_cyan') {
    const wave = Math.sin(elapsed * 12) * 5;
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(headX - 12, shoulderY - 2, 22, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - 10, shoulderY + 2);
    ctx.quadraticCurveTo(headX - 28, shoulderY + 4 + wave, headX - 40, shoulderY + 12 - wave * 0.6);
    ctx.lineTo(headX - 36, shoulderY + 19 - wave * 0.6);
    ctx.quadraticCurveTo(headX - 22, shoulderY + 11 + wave, headX - 8, shoulderY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (acc === 'aura_gold') {
    ctx.globalCompositeOperation = 'lighter';
    const r = 42 + Math.sin(elapsed * 10) * 5;
    const g = ctx.createRadialGradient(0, -targetH * 0.45, 6, 0, -targetH * 0.45, r);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    g.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -targetH * 0.45, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ang = elapsed * 6 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(ang) * 26;
      const sy = -targetH * 0.45 + Math.sin(ang) * 32;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy - 4);
      ctx.lineTo(sx + 2, sy);
      ctx.lineTo(sx - 2, sy + 5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCollectibleItem(ctx, item, bob, elapsed) {
  const cx = item.x;
  const cy = item.y - 24 + bob;
  ctx.save();
  // Rotating golden star sparkle halo
  ctx.translate(cx, cy);
  ctx.save();
  ctx.rotate(elapsed * 1.9);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 28 : 14;
    const a = (i * Math.PI) / 8;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (item.variant === 'photo') {
    // Gleaming Framed Family Photo
    ctx.rotate(Math.sin(elapsed * 3.5) * 0.1);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-16, -18, 32, 34, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-11, -13, 22, 19);
    // Tiny smiling family silhouettes
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-5, -5, 3.5, 0, Math.PI * 2);
    ctx.arc(5, -5, 3.5, 0, Math.PI * 2);
    ctx.arc(0, 1, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-11, 8, 22, 4);
  } else {
    // Gleaming Golden Dog Bone
    ctx.rotate(-0.25 + Math.sin(elapsed * 4) * 0.12);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-13, -5, 6, 0, Math.PI * 2);
    ctx.arc(-13, 5, 6, 0, Math.PI * 2);
    ctx.arc(13, -5, 6, 0, Math.PI * 2);
    ctx.arc(13, 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-12, -5.5, 24, 11);
    ctx.strokeRect(-12, -5.5, 24, 11);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-9, -2.5, 18, 3.5);
  }
  ctx.restore();
}

function drawComicBurst(ctx, b) {
  const tNorm = b.life / b.maxLife;
  const popIn = tNorm > 0.8 ? 0.6 + ((1 - tNorm) / 0.2) * 0.55 : 1.05 - (1 - tNorm) * 0.15;
  const alpha = Math.min(1, tNorm * 2.4);
  const spikes = b.spikes || 12;
  const rx = 50;
  const ry = 30;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rot || 0);
  ctx.scale(popIn, popIn);

  // Offset ink drop shadow
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const rMul = i % 2 === 0 ? 1.08 : 0.62;
    const a = (i * Math.PI) / spikes;
    const px = Math.cos(a) * rx * rMul + 4;
    const py = Math.sin(a) * ry * rMul + 4;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Main jagged comic starburst polygon
  ctx.fillStyle = b.fillCol || '#facc15';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const rMul = i % 2 === 0 ? 1.08 : 0.62;
    const a = (i * Math.PI) / spikes;
    const px = Math.cos(a) * rx * rMul;
    const py = Math.sin(a) * ry * rMul;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Comic halftone dots along rim
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  for (let d = 0; d < 8; d++) {
    const a = (d * Math.PI) / 4 + 0.2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 24, Math.sin(a) * 14, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold comic onomatopoeia lettering
  ctx.font = 'italic 900 18px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#090d16';
  ctx.strokeText(b.text, 0, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.text, 0, 1);
  ctx.restore();
}

function drawDisasterChaser(ctx, cfg, chaserX, groundY, h, elapsed) {
  ctx.save();
  const isTsunami = cfg.lv === 9;

  if (isTsunami) {
    // =========================================================================
    // LV 9: ANIMATED CURLING MEGATSUNAMI CREST (Hand-Inked Comic Ocean Wall)
    // =========================================================================
    const leftEdge = chaserX - 920;
    // Translucent cyan mist glow ahead of the wave
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const mistGrad = ctx.createLinearGradient(chaserX - 30, 0, chaserX + 145, 0);
    mistGrad.addColorStop(0, 'rgba(34, 211, 238, 0.36)');
    mistGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(chaserX - 30, 0, 175, h);
    ctx.restore();

    // Main deep-ocean wave body with dramatic curling overhanging crest at the top
    const crestBob = Math.sin(elapsed * 5.2) * 14;
    const waveGrad = ctx.createLinearGradient(chaserX - 360, 0, chaserX + 45, 0);
    waveGrad.addColorStop(0, '#082f49');
    waveGrad.addColorStop(0.55, '#0e7490');
    waveGrad.addColorStop(0.88, '#06b6d4');
    waveGrad.addColorStop(1, '#67e8f9');
    ctx.fillStyle = waveGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(leftEdge, h + 40);
    ctx.lineTo(leftEdge, 18);
    ctx.quadraticCurveTo(chaserX - 110, 8 + crestBob * 0.4, chaserX + 36, 48 + crestBob);
    // Overhanging curl lip
    ctx.quadraticCurveTo(chaserX + 76, 86 + crestBob, chaserX + 18, 134 + crestBob * 0.6);
    // Concave barrel face plunging down to the surging base toe
    ctx.bezierCurveTo(
      chaserX - 36, h * 0.42,
      chaserX - 24, groundY - 68,
      chaserX + 44, groundY + 12
    );
    ctx.lineTo(chaserX + 54, h + 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated sweeping internal water current lines
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.38)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const yBase = 110 + i * ((h - 150) / 6);
      const shift = Math.sin(elapsed * 6 + i * 1.3) * 16;
      ctx.beginPath();
      ctx.moveTo(chaserX - 220 + shift, yBase + 16);
      ctx.quadraticCurveTo(chaserX - 90, yBase - 14, chaserX - 8 + shift * 0.6, yBase + 8);
      ctx.stroke();
    }

    // Churning white seafoam lobes along the curling lip and surging road base
    ctx.fillStyle = '#f0f9ff';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const fx = chaserX + 42 - t * 46 + Math.sin(elapsed * 9 + i * 1.7) * 8;
      const fy = 56 + crestBob + t * 92 + Math.cos(elapsed * 8 + i) * 7;
      const fr = 15 + (i % 3) * 7 + Math.sin(elapsed * 11 + i) * 3;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Base whitewater crash foam racing along the road
    for (let i = 0; i < 6; i++) {
      const fx = chaserX - 38 + i * 18 + Math.sin(elapsed * 12 + i * 1.9) * 8;
      const fy = groundY - 6 + Math.cos(elapsed * 10 + i) * 8;
      const fr = 14 + (i % 2) * 8;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Flying sea spray droplets ahead of the wave
    ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
    for (let i = 0; i < 14; i++) {
      const p = ((elapsed * 2.2 + i * 0.17) % 1);
      const sx = chaserX + 20 + p * 145;
      const sy = 55 + ((i * 73) % Math.max(120, groundY - 60)) - Math.sin(p * Math.PI) * 34;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 + (1 - p) * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // =========================================================================
    // LV 7: ANIMATED PYROCLASTIC FLOW (Unified Organic Hand-Inked Volcanic Cloud Wall)
    // Matches the painterly cauliflower-cloud aesthetic of bg_2_pyroclastic_ash.jpg!
    // =========================================================================
    const leftEdge = chaserX - 920;

    // 1. Radiant Fiery Heat Glow projecting ahead onto the road and sky
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const heatGrad = ctx.createLinearGradient(chaserX - 40, 0, chaserX + 210, 0);
    heatGrad.addColorStop(0, 'rgba(234, 88, 12, 0.45)');
    heatGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.2)');
    heatGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = heatGrad;
    ctx.fillRect(chaserX - 40, 0, 250, h);
    ctx.restore();

    // Precompute organic multi-scale cauliflower cloud puffs along the towering front
    const puffs = [];
    const puffCount = 18;
    for (let i = 0; i < puffCount; i++) {
      const frac = i / (puffCount - 1);
      const roll = elapsed * (2.6 + (i % 3) * 0.65) + i * 1.47;
      // Lower billows surge forward into a fast ground-hugging pyroclastic nose
      const isToe = frac > 0.7;
      const noseAdvance = isToe ? 34 + (frac - 0.7) * 140 : Math.sin(frac * Math.PI) * 26;
      const baseR = (isToe ? 56 : 48) + ((i * 19) % 34) + Math.sin(roll) * 7;
      const cx = chaserX - 28 + noseAdvance + Math.cos(roll * 0.85) * 15 - (i % 2 === 0 ? 14 : 0);
      const cy = -18 + frac * (h + 36) + Math.sin(roll * 0.7) * 11;
      puffs.push({ cx, cy, r: baseR, frac, isToe, roll, idx: i });
    }
    // Secondary bumpy rim sub-lobes so the cloud edge looks genuinely irregular & cauliflower-like
    const subPuffs = [];
    for (let i = 0; i < 14; i++) {
      const frac = (i + 0.35) / 14;
      const roll = elapsed * (3.8 + (i % 4) * 0.55) + i * 2.1;
      const isToe = frac > 0.72;
      const noseAdvance = isToe ? 52 + (frac - 0.72) * 155 : Math.sin(frac * Math.PI) * 32;
      const r = 24 + ((i * 13) % 24) + Math.sin(roll) * 5;
      const cx = chaserX - 4 + noseAdvance + Math.cos(roll) * 14;
      const cy = 6 + frac * (groundY + 26) + Math.sin(roll * 0.9) * 10;
      subPuffs.push({ cx, cy, r, frac, isToe, roll, idx: i });
    }

    // 2. PASS 1 — Unified Bold Dark-Ink Comic Silhouette (merges all puffs into ONE seamless cloud wall!)
    ctx.fillStyle = '#140e0b';
    ctx.fillRect(leftEdge, -30, chaserX - leftEdge + 12, h + 70);
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r + 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of subPuffs) {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r + 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. PASS 2 — Rich Deep Soot & Charcoal Volcanic Body Fill (seamless interior, zero bubble borders!)
    const bodyGrad = ctx.createLinearGradient(chaserX - 320, 0, chaserX + 95, 0);
    bodyGrad.addColorStop(0, '#14110f');
    bodyGrad.addColorStop(0.45, '#29221e');
    bodyGrad.addColorStop(0.78, '#4a3a30');
    bodyGrad.addColorStop(1, '#7c4a2d');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(leftEdge, -30, chaserX - leftEdge + 6, h + 70);
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of subPuffs) {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. PASS 3 — Painterly Warm Ash/Ochre Lit Cloud Folds (matching bg_2_pyroclastic_ash.jpg palette!)
    for (const p of puffs) {
      // Soft lit top-right ash puff highlight
      const hlGrad = ctx.createRadialGradient(
        p.cx + p.r * 0.34,
        p.cy - p.r * 0.24,
        p.r * 0.08,
        p.cx,
        p.cy,
        p.r * 0.96
      );
      if (p.isToe) {
        hlGrad.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
        hlGrad.addColorStop(0.42, 'rgba(154, 52, 18, 0.55)');
        hlGrad.addColorStop(1, 'rgba(28, 25, 23, 0)');
      } else {
        hlGrad.addColorStop(0, 'rgba(214, 162, 116, 0.65)');
        hlGrad.addColorStop(0.48, 'rgba(120, 92, 72, 0.42)');
        hlGrad.addColorStop(1, 'rgba(28, 25, 23, 0)');
      }
      ctx.fillStyle = hlGrad;
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r * 0.96, 0, Math.PI * 2);
      ctx.fill();

      // Hand-inked curved comic cloud crease lines (partial arcs only — never full circles!)
      ctx.strokeStyle = 'rgba(20, 14, 11, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      const arcStart = -0.75 + Math.sin(p.roll * 0.6) * 0.22;
      ctx.beginPath();
      ctx.arc(p.cx - 4, p.cy + 2, p.r * 0.74, arcStart, arcStart + 1.55);
      ctx.stroke();
    }

    // Warm sunlit dust highlights on the outer rim sub-puffs
    for (const p of subPuffs) {
      const sGrad = ctx.createRadialGradient(p.cx + p.r * 0.3, p.cy - p.r * 0.25, 2, p.cx, p.cy, p.r);
      sGrad.addColorStop(0, p.isToe ? 'rgba(253, 186, 116, 0.78)' : 'rgba(226, 180, 134, 0.68)');
      sGrad.addColorStop(0.55, p.isToe ? 'rgba(194, 65, 12, 0.45)' : 'rgba(104, 78, 62, 0.35)');
      sGrad.addColorStop(1, 'rgba(28, 25, 23, 0)');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner comic fold curve
      ctx.strokeStyle = 'rgba(20, 14, 11, 0.6)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.cx - 2, p.cy, p.r * 0.68, -0.6, 0.85);
      ctx.stroke();
    }

    // 5. Glowing Incandescent Molten Ash Seams pulsing along the ground surge & lower clouds
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const pulse = 0.55 + 0.45 * Math.sin(elapsed * 6 + i * 1.7);
      const gx = chaserX - 10 + i * 18 + Math.sin(elapsed * 4.5 + i) * 10;
      const gy = groundY - 22 - (i % 3) * 44;
      const gr = 38 + (i % 2) * 18;
      const glow = ctx.createRadialGradient(gx, gy, 3, gx, gy, gr);
      glow.addColorStop(0, `rgba(254, 240, 138, ${0.58 * pulse})`);
      glow.addColorStop(0.4, `rgba(249, 115, 22, ${0.38 * pulse})`);
      glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Occasional Jagged Volcanic Lightning Bolts arcing inside the dark ash wall
    const boltPhase = (elapsed * 1.15) % 1;
    if (boltPhase < 0.16) {
      const boltSeed = Math.floor(elapsed * 1.15);
      const bx = chaserX - 58 + ((boltSeed * 37) % 64);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      let ly = 36 + ((boltSeed * 53) % 90);
      let lx = bx;
      ctx.moveTo(lx, ly);
      for (let s = 0; s < 5; s++) {
        lx += (s % 2 === 0 ? 1 : -1) * (14 + ((boltSeed + s * 11) % 18));
        ly += 42 + ((boltSeed + s * 7) % 24);
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 7. Wispy Ash Tendrils, Blazing Embers & Swirling Soot Flakes streaming ahead of the nose
    for (let i = 0; i < 6; i++) {
      const p = ((elapsed * 0.9 + i * 0.19) % 1);
      const wx = chaserX + 18 + p * 120;
      const wy = groundY - 25 - (i % 4) * 95 + Math.sin(elapsed * 3.5 + i * 2) * 14;
      const wr = 18 + p * 26;
      ctx.fillStyle = `rgba(120, 96, 80, ${0.34 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 24; i++) {
      const p = ((elapsed * (1.35 + (i % 4) * 0.28) + i * 0.13) % 1);
      const ex = chaserX + 16 + p * 210;
      const ey = 28 + ((i * 67) % Math.max(120, groundY)) + Math.sin(elapsed * 7 + i * 1.9) * 16;
      const isEmber = i % 3 !== 0;
      ctx.fillStyle = isEmber
        ? i % 2 === 0 ? `rgba(253, 224, 71, ${0.95 * (1 - p)})` : `rgba(249, 115, 22, ${0.9 * (1 - p)})`
        : `rgba(54, 46, 42, ${0.72 * (1 - p)})`;
      ctx.beginPath();
      if (isEmber) {
        ctx.ellipse(ex, ey, 5.5 * (1 - p * 0.4), 2.1, -0.18, 0, Math.PI * 2);
      } else {
        ctx.arc(ex, ey, 3.2 * (1 - p * 0.3), 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawSagaWeather(ctx, cfg, w, h, elapsed) {
  ctx.save();
  if (cfg.saga === 2 && (cfg.lv === 5 || cfg.lv === 6)) {
    // Saga 2 Superstorm: dense slanted rain streaks + occasional bright sky lightning flash
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 65; i++) {
      const r1 = pseudoRand(i * 13.7 + 7);
      const r2 = pseudoRand(i * 5.3 + 29);
      const x = ((r1 * (w + 180) - elapsed * 240) % (w + 180) + (w + 180)) % (w + 180) - 60;
      const y = ((r2 * h + elapsed * (560 + r1 * 180)) % h);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 10, y + 26);
    }
    ctx.stroke();
    if (engineState.lightningFlash > 0.02) {
      ctx.fillStyle = `rgba(224, 242, 254, ${Math.min(0.42, engineState.lightningFlash * 0.45)})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (cfg.saga === 2 && cfg.lv === 7) {
    // Lv 7 Pyroclastic Ash Outrun: drifting ash flakes + warm amber atmospheric glow
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(234, 88, 12, 0.16)');
    g.addColorStop(0.5, 'rgba(249, 115, 22, 0.07)');
    g.addColorStop(1, 'rgba(124, 45, 18, 0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const r1 = pseudoRand(i * 9.1 + 3);
      const r2 = pseudoRand(i * 4.7 + 19);
      const x = ((r1 * w + elapsed * (55 + r2 * 45)) % (w + 60)) - 30;
      const y = ((r2 * h + elapsed * (32 + r1 * 28)) % h);
      ctx.fillStyle = i % 4 === 0 ? 'rgba(251, 146, 60, 0.72)' : 'rgba(226, 232, 240, 0.42)';
      ctx.fillRect(x, y, i % 4 === 0 ? 3.5 : 3, i % 4 === 0 ? 3.5 : 2);
    }
  } else if (cfg.saga === 3 && (cfg.lv === 11 || cfg.lv === 12)) {
    // Saga 3 Camp / Cyber City: sweeping volumetric red & cyan searchlight cones
    ctx.globalCompositeOperation = 'lighter';
    const lights = [
      { ox: w * 0.18, col: '248, 113, 113', spd: 0.75, ph: 0 },
      { ox: w * 0.82, col: '34, 211, 238', spd: -0.62, ph: 1.8 }
    ];
    lights.forEach(l => {
      const ang = Math.PI * 0.5 + Math.sin(elapsed * l.spd + l.ph) * 0.55;
      const len = h * 1.25;
      const g = ctx.createLinearGradient(l.ox, 0, l.ox + Math.cos(ang) * len, Math.sin(ang) * len);
      g.addColorStop(0, `rgba(${l.col}, 0.24)`);
      g.addColorStop(0.7, `rgba(${l.col}, 0.08)`);
      g.addColorStop(1, `rgba(${l.col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(l.ox, -10);
      ctx.lineTo(l.ox + Math.cos(ang - 0.13) * len, Math.sin(ang - 0.13) * len);
      ctx.lineTo(l.ox + Math.cos(ang + 0.13) * len, Math.sin(ang + 0.13) * len);
      ctx.closePath();
      ctx.fill();
    });
  } else if (cfg.saga === 4) {
    // Saga 4 Apocalypse: floating glowing violet rift spores
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 24; i++) {
      const r1 = pseudoRand(i * 11.3 + 41);
      const r2 = pseudoRand(i * 7.1 + 17);
      const x = ((r1 * w + Math.sin(elapsed * 0.7 + i) * 34) % w + w) % w;
      const y = ((r2 * h - elapsed * (18 + r1 * 18)) % h + h) % h;
      const pulse = 0.4 + Math.sin(elapsed * 3.5 + i) * 0.3;
      const rad = 5 + r2 * 8;
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, rad);
      g.addColorStop(0, `rgba(245, 208, 254, ${pulse * 0.8})`);
      g.addColorStop(0.5, `rgba(192, 132, 252, ${pulse * 0.35})`);
      g.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBossIntroSplash(ctx, intro, w, h) {
  const frac = 1 - Math.max(0, intro.timer) / intro.duration;
  const enter = Math.min(1, frac / 0.18);
  const exit = frac > 0.82 ? Math.max(0, (1 - frac) / 0.18) : 1;
  const vis = enter * exit;
  const accent = intro.isEx
    ? '#facc15'
    : intro.saga === 1
    ? '#4ade80'
    : intro.saga === 2
    ? '#fb923c'
    : intro.saga === 3
    ? '#22d3ee'
    : '#c084fc';

  ctx.save();
  // Cinematic top & bottom comic letterbox bars
  const barH = 44 * vis;
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, w, barH);
  ctx.fillRect(0, h - barH, w, barH);

  // Diagonal comic slash banner across screen
  ctx.translate(w * 0.5, h * 0.44);
  ctx.rotate(-0.06);
  ctx.globalAlpha = vis;
  const slideX = (1 - enter) * -w * 0.45;
  ctx.translate(slideX, 0);

  ctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
  ctx.fillRect(-w * 0.7, -56, w * 1.4, 112);
  ctx.fillStyle = accent;
  ctx.fillRect(-w * 0.7, -62, w * 1.4, 7);
  ctx.fillRect(-w * 0.7, 55, w * 1.4, 7);

  ctx.textAlign = 'center';
  ctx.font = 'italic 900 15px "Segoe UI", sans-serif';
  ctx.fillStyle = intro.isEx ? '#fb7185' : accent;
  ctx.fillText(intro.isEx ? '👑 EX BOSS REMATCH • PHASE 2 ENRAGED 👑' : '⚔️ BOSS ENCOUNTER ⚔️', 0, -28);

  ctx.font = 'italic 900 40px "Segoe UI", sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#090d16';
  ctx.strokeText(intro.name, 0, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(intro.name, 0, 14);

  ctx.font = '800 14px "Segoe UI", sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(intro.subtitle, 0, 40);
  ctx.restore();
}

function drawFamilyUltimateOverlay(ctx, ult, w, h, elapsed) {
  const frac = 1 - Math.max(0, ult.timer) / ult.duration;
  const alpha = frac < 0.12 ? frac / 0.12 : frac > 0.82 ? Math.max(0, (1 - frac) / 0.18) : 1;

  ctx.save();
  // Golden comic energy flash vignette + horizontal speed lines
  ctx.fillStyle = `rgba(250, 204, 21, ${0.14 * alpha})`;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = `rgba(254, 240, 138, ${0.42 * alpha})`;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 14; i++) {
    const ly = ((i + 0.5) / 14) * h;
    const sx = ((elapsed * 1600 + i * 197) % (w + 300)) - 300;
    ctx.beginPath();
    ctx.moveTo(sx, ly);
    ctx.lineTo(sx + 210, ly);
    ctx.stroke();
  }

  // All 6 family heroes streaking across screen in golden energy trails!
  HEROES.forEach((hObj, idx) => {
    const laneY = h * (0.24 + idx * 0.1);
    const delay = idx * 0.07;
    const progress = Math.max(0, Math.min(1.2, (frac - delay) / 0.65));
    if (progress <= 0 || progress >= 1.15) return;
    const sx = -120 + progress * (w + 260);

    // Golden/hero energy ribbon trail
    const tGrad = ctx.createLinearGradient(sx - 240, laneY, sx + 20, laneY);
    tGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    tGrad.addColorStop(0.6, hObj.color || '#facc15');
    tGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = tGrad;
    ctx.globalAlpha = 0.85 * alpha;
    ctx.fillRect(sx - 240, laneY - 14, 260, 28);

    // Hero animated sprite or bold silhouette streaking across
    const frame = getHeroAnimFrame(hObj.id, { vx: 400, vy: 0, grounded: true, walkPhase: elapsed * 14, atkTimer: 0.1, odActive: true, elapsed });
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, laneY + 28);
    if (frame) {
      const ar = (frame.naturalWidth || frame.width || 60) / Math.max(1, frame.naturalHeight || frame.height || 60);
      const dh = 76;
      ctx.drawImage(frame, -dh * ar * 0.5, -dh, dh * ar, dh);
    } else {
      ctx.fillStyle = hObj.color || '#facc15';
      ctx.beginPath();
      ctx.arc(0, -28, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // Top/middle comic-strip cut-in banner: "FAMILY OVERDRIVE!"
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 240, 86, 480, 62, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'italic 900 32px "Segoe UI", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#090d16';
  ctx.strokeText('⚡ FAMILY OVERDRIVE! ⚡', w * 0.5, 128);
  ctx.fillStyle = '#fde047';
  ctx.fillText('⚡ FAMILY OVERDRIVE! ⚡', w * 0.5, 128);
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

function updateBossFight(boss, cfg, groundY, livePlayers, dt, elapsed) {
  const diff = engineState.difficulty || DEFAULT_DIFFICULTY;
  const fireMult = diff.enemyFireMult || 1;
  const leadPlayer =
    livePlayers.reduce((best, cur) => (!best || Math.abs(cur.p.x - boss.x) < Math.abs(best.p.x - boss.x) ? cur : best), null)?.p || player;
  const bossNear = Math.abs(boss.x - leadPlayer.x) < 960;

  if (bossNear) {
    if (!boss.seenLogged) {
      boss.seenLogged = true;
      try {
        const bId = getBestiaryIdForBoss(cfg.saga);
        if (bId) recordBestiaryEncounter(bId, false);
      } catch (_) {}
    }
    triggerBanterOnce(`lv${cfg.lv}_boss`);
    // #1 Cinematic Boss Intro Splash on first approach within 960px!
    if (!boss.introShown) {
      boss.introShown = true;
      engineState.bossIntro = {
        timer: 1.5,
        duration: 1.5,
        name: boss.name || cfg.bossName || 'SAGA BOSS',
        subtitle: boss.isEx
          ? `👑 EX REMATCH • ${BOSS_SUBTITLES[cfg.lv] || `SAGA ${cfg.saga} • GUARDIAN`}`
          : BOSS_SUBTITLES[cfg.lv] || `SAGA ${cfg.saga} • GUARDIAN`,
        saga: cfg.saga,
        isEx: Boolean(boss.isEx)
      };
      audio.sfx('boss_intro');
      audio.setBossMusicMode?.(true, boss.isEx ? 2 : 1);
      engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.35);
      vibrate(85);
    }
  }

  // Phase 2 Overload at <= 50% HP
  if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
    boss.phase = 2;
    engineState.shakeTimer = 0.55;
    engineState.hitStop = 0.06;
    vibrate(110);
    audio.sfx('krakoom');
    audio.setBossMusicMode?.(true, 2);
    spawnExplosion(boss.x, boss.y, 175);
    spawnRing(boss.x, boss.y, 260, '#f43f5e', 0.55);
    spawnComicBurst(boss.x, boss.y - 44, 'ENRAGED!', '#f43f5e');
    spawnPopup(boss.x, boss.y - 78, 'PHASE 2 ENRAGED!', '#f43f5e', 1.35);
    triggerComicCutIn({
      speakerId: 'boss',
      title: 'PHASE 2 ENRAGED!!',
      subtitle: boss.name || 'BOSS OVERLOAD',
      color: '#dc2626',
      accent: '#facc15',
      isBoss: true,
      duration: 0.78
    });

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

  const desiredFacing = leadPlayer.x < boss.x ? -1 : 1;
  if (boss.facing && desiredFacing !== boss.facing) {
    boss.turnSquash = 1.0;
  }
  boss.facing = desiredFacing;
  if (boss.turnSquash > 0) boss.turnSquash = Math.max(0, boss.turnSquash - dt * 4.5);
  if (boss.recoilTimer > 0) boss.recoilTimer = Math.max(0, boss.recoilTimer - dt);
  if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);
  if (boss.elemPrime) {
    boss.elemPrime.timer -= dt;
    if (boss.elemPrime.timer <= 0) boss.elemPrime = null;
  }
  if (Array.isArray(boss.subParts)) {
    for (const sp of boss.subParts) {
      if (sp.hitFlash > 0) sp.hitFlash = Math.max(0, sp.hitFlash - dt);
    }
  }
  boss.riftAngle = (boss.riftAngle || 0) + dt * (boss.phase === 2 ? 3.6 : 1.7);
  boss.yOffset = boss.yOffset || 0;
  boss.zones = boss.zones || [];

  // Wave 7 Camp Rescue Bonus: Boss Intro Shield!
  if (!engineState.bossIntroShieldGranted && engineState.campBonuses?.bossIntroShield && bossNear) {
    engineState.bossIntroShieldGranted = true;
    player.barrierHits = (player.barrierHits || 0) + 1;
    spawnRing(player.x, player.y - 42, 86, '#38bdf8', 0.44);
    spawnPopup(player.x, player.y - 98, '🛡️ CAMP SHIELD!', '#7dd3fc', 1.18);
  }

  const isP2 = boss.phase === 2;
  const arenaMin = cfg.length - 620;
  const arenaMax = cfg.length - 110;
  const isAdvancedBoss = cfg.lv === 4 || cfg.lv === 10 || cfg.lv === 15 || cfg.lv === 20;

  if (isAdvancedBoss) {
    // Real inertial flight physics, player-tracking spacing, tactical dives & weighted banking
    boss.vx = boss.vx || 0;
    boss.vy = boss.vy || 0;
    boss.baseY = boss.baseY ?? (cfg.lv === 4 ? groundY - 224 : cfg.lv === 15 ? groundY - 206 : groundY - 216);
    boss.trail = boss.trail || [];

    // Choose dynamic target anchor relative to player & current attack phase
    const preferredStandOff = cfg.lv === 4 ? (isP2 ? 270 : 310) : cfg.lv === 15 ? (isP2 ? 305 : 340) : isP2 ? 285 : 325;
    const flankSide = boss.x >= leadPlayer.x ? 1 : -1;
    let targetX = leadPlayer.x + flankSide * preferredStandOff + Math.sin(elapsed * (isP2 ? 1.5 : 1.05)) * 72;
    let targetY = boss.baseY + Math.sin(elapsed * (cfg.lv === 4 ? 2.1 : cfg.lv === 15 ? 2.4 : 1.9)) * 22;

    if (boss.movePhase === 'telegraph') {
      // Dramatic upward wind-up pull-back before unleashing an attack
      targetY = boss.baseY - (cfg.lv === 20 && boss.moveIdx === 2 ? 48 : 34);
      targetX = boss.x + flankSide * 24;
    } else if (boss.movePhase === 'execute') {
      if (cfg.lv === 4 && boss.moveIdx === 0) {
        // Sweeping hunting pass right across the player during Tractor Beam Sweep
        targetX = leadPlayer.x + Math.sin(elapsed * (isP2 ? 2.8 : 2.1)) * 210;
        targetY = boss.baseY - 10;
      } else if (cfg.lv === 4 && boss.moveIdx === 1) {
        // Elevated orbital lock-on hover during Orbital Plasma Strikes
        targetX = (arenaMin + arenaMax) * 0.5 + Math.cos(elapsed * 1.7) * 180;
        targetY = boss.baseY - 36;
      } else if (cfg.lv === 4 && boss.moveIdx === 2) {
        // Predatory low swoop aimed directly at hero during Plasma Nova Fan
        targetX = leadPlayer.x + flankSide * 255;
        targetY = boss.baseY + 28;
      } else if (cfg.lv === 15 && boss.moveIdx === 0) {
        // Hover steady and lower slightly while sweeping hyper-laser
        targetY = boss.baseY + 14;
        targetX = leadPlayer.x + flankSide * 260;
      } else if (cfg.lv === 15 && boss.moveIdx === 1) {
        // Strafe briskly behind curved holo-dome while firing lightning barrage
        targetX = (arenaMin + arenaMax) * 0.5 + Math.sin(elapsed * 2.2) * 210;
        targetY = boss.baseY - 12 + Math.cos(elapsed * 3.1) * 18;
      } else if (cfg.lv === 20 && boss.moveIdx === 1) {
        // Predatory low swoop closer to player during Abyssal Rift Curtain
        targetX = leadPlayer.x + flankSide * 245;
        targetY = boss.baseY + 34;
      } else if (cfg.lv === 20 && boss.moveIdx === 2) {
        // Surge aggressively inward for Singularity Nova
        targetX = leadPlayer.x + flankSide * 190;
        targetY = boss.baseY + 24;
      }
    }

    targetX = Math.max(arenaMin, Math.min(arenaMax, targetX));
    targetY = Math.max(groundY - 290, Math.min(groundY - 140, targetY));

    const springX = cfg.lv === 15 ? (isP2 ? 7.2 : 5.4) : isP2 ? 8.2 : 6.0;
    const springY = cfg.lv === 15 ? 7.5 : 6.5;
    const dampX = cfg.lv === 15 ? 4.4 : 3.9;
    const dampY = 4.6;
    const maxVx = isP2 ? 320 : 235;
    const maxVy = isP2 ? 220 : 175;

    boss.vx += ((targetX - boss.x) * springX - boss.vx * dampX) * dt;
    boss.vy += ((targetY - boss.y) * springY - boss.vy * dampY) * dt;
    boss.vx = Math.max(-maxVx, Math.min(maxVx, boss.vx));
    boss.vy = Math.max(-maxVy, Math.min(maxVy, boss.vy));

    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    if (boss.x < arenaMin) {
      boss.x = arenaMin;
      boss.vx = Math.abs(boss.vx) * 0.4;
    } else if (boss.x > arenaMax) {
      boss.x = arenaMax;
      boss.vx = -Math.abs(boss.vx) * 0.4;
    }
    boss.y = Math.max(groundY - 300, Math.min(groundY - 132, boss.y));
    boss.dir = boss.vx >= 0 ? 1 : -1;

    // Velocity-driven banking pitch & cable/cloak sway inertia
    const forwardTilt = boss.movePhase === 'execute' ? -0.11 : boss.movePhase === 'telegraph' ? 0.09 : 0;
    const desiredTilt = Math.max(-0.24, Math.min(0.24, (boss.vx / 260) * 0.14 * (-boss.facing) + forwardTilt));
    boss.tilt = (boss.tilt || 0) + (desiredTilt - (boss.tilt || 0)) * Math.min(1, dt * 8);
    boss.cableSway = (boss.cableSway || 0) + ((-boss.vx * 0.09) - (boss.cableSway || 0)) * Math.min(1, dt * 6);

    // Record smooth motion trail samples for Rift Overlord shadow-smoke & AI Core high-speed afterglow
    boss.trailTimer = (boss.trailTimer || 0) - dt;
    if (boss.trailTimer <= 0) {
      boss.trailTimer = 0.045;
      boss.trail.push({ x: boss.x, y: boss.y, vx: boss.vx, vy: boss.vy, life: 0.42, maxLife: 0.42 });
      if (boss.trail.length > 10) boss.trail.shift();
    }
    for (let ti = boss.trail.length - 1; ti >= 0; ti--) {
      boss.trail[ti].life -= dt;
      boss.trail[ti].y -= (cfg.lv === 20 ? 18 : 8) * dt;
      if (boss.trail[ti].life <= 0) boss.trail.splice(ti, 1);
    }
  } else {
    // Classic saucer patrol for Lv 4 & Lv 10
    let moveSpd = isP2 ? 195 : 135;
    if (cfg.lv === 4 && boss.moveIdx === 0 && boss.movePhase === 'execute') moveSpd = isP2 ? 290 : 225;
    if (boss.movePhase === 'telegraph' && cfg.lv === 10 && boss.moveIdx === 0) {
      moveSpd = 35;
    }
    boss.x += boss.dir * moveSpd * dt;
    if (boss.x < arenaMin) boss.dir = 1;
    if (boss.x > arenaMax) boss.dir = -1;
  }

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
      // Wave 7 Balance #3: Fair Boss Telegraph durations (>= 0.85s Kid/Family/Heroic, >= 0.65s Nightmare/EX)
      const hardMode = engineState.difficulty?.id === 'nightmare' || Boolean(boss.isEx);
      const minTele = hardMode ? 0.65 : 0.85;
      boss.moveTimer = Math.max(minTele, isP2 ? 0.8 : 1.0);
      boss.moveExecuted = false;
      boss.subBurstTimer = 0;
      boss.laserAngle = Math.atan2(
        groundY - 24 - (boss.y + 18),
        leadPlayer.x - (boss.facing < 0 ? 150 : -150) - (boss.x + boss.facing * boss.w * 0.34)
      );
      spawnPopup(boss.x, boss.y - boss.h * 0.65, `⚠️ ${boss.moveName}!`, '#fde047', 1.05);

      // Setup ground strike zones during telegraph so player has full telegraph time (never overlaps beams/laser/nova!)
      if (
        !boss.beamWarn && !boss.beamActive && !boss.laserWarn && !boss.laserActive && !boss.novaWarn &&
        ((cfg.lv === 4 && boss.moveIdx === 1) || (cfg.lv === 10 && boss.moveIdx === 2) || (cfg.lv === 15 && boss.moveIdx === 2))
      ) {
        const count = isP2 ? 5 : 4;
        const baseX = Math.max(arenaMin - 80, leadPlayer.x - 240);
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
      for (const lp of livePlayers) {
        const dx = boss.x - lp.p.x;
        if (Math.abs(dx) < 360 && lp.p.dashTimer <= 0) {
          lp.p.x += Math.sign(dx) * 145 * dt;
        }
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
        for (const lp of livePlayers) {
          if ((lp.p.dodgeTimer || 0) > 0 && !lp.p.closeCallTriggeredThisRoll) {
            tryTriggerCloseCall(lp.p, boss.x, lp.p.y - lp.p.h * 0.5);
          }
          if (rectsOverlap(getPlayerRect(lp.p), beamRect)) {
            damagePlayer(18, boss.x, lp.p);
            lp.p.vy = -360;
          }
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
          for (const lp of livePlayers) {
            if (rectsOverlap(getPlayerRect(lp.p), zRect)) damagePlayer(20, z.x, lp.p);
          }
        });
      } else {
        // Move 3: Staggered 5-bolt Plasma Nova Fan fired from front-facing twin cannons
        boss.subBurstTimer -= dt;
        if (boss.subBurstTimer <= 0) {
          boss.subBurstTimer = (isP2 ? 0.5 : 0.65) * fireMult;
          boss.recoilTimer = 0.22;
          boss.vx = (boss.vx || 0) - boss.facing * 56;
          audio.sfx('ufo');
          const muzzleX = boss.x + boss.facing * boss.w * 0.34;
          const muzzleY = boss.y + 30;
          const ang = Math.atan2(leadPlayer.y - 44 - muzzleY, leadPlayer.x - muzzleX);
          // Wave 8 #3: Each broken Saga 1 cannon reduces Nova Fan projectile count (5 -> 3 -> 2)!
          const intactCannons = Array.isArray(boss.subParts)
            ? boss.subParts.filter(sp => !sp.destroyed).length
            : 2;
          const fan =
            intactCannons >= 2
              ? (isP2 ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.32, -0.16, 0, 0.16, 0.32])
              : intactCannons === 1
              ? [-0.22, 0, 0.22]
              : [-0.14, 0.14];
          fan.forEach((off, idx) => {
            engineState.projectiles.push({
              x: muzzleX,
              y: muzzleY,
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
          spawnParticles(muzzleX, muzzleY, '#4ade80', 10);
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
            const tx = leadPlayer.x + (b - (count - 1) * 0.5) * 155 + 40;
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
          for (const lp of livePlayers) {
            if (rectsOverlap(getPlayerRect(lp.p), zRect)) damagePlayer(20, z.x, lp.p);
          }
        });
      }
    }

    // ---------------- LV 15: OMEGA AI CORE ----------------
    else if (cfg.lv === 15) {
      const muzzleX = boss.x + boss.facing * boss.w * 0.34;
      const muzzleY = boss.y + 18;
      if (boss.moveIdx === 0) {
        // Move 1: Sweeping Crimson Hyper-Laser emitted from front-facing cannon/optic
        boss.laserActive = true;
        boss.laserAngle += (boss.facing > 0 ? -0.42 : 0.42) * dt;
        const bx0 = muzzleX;
        const by0 = muzzleY;
        const bx1 = bx0 + Math.cos(boss.laserAngle) * 760;
        const by1 = by0 + Math.sin(boss.laserAngle) * 760;
        const ldx = bx1 - bx0;
        const ldy = by1 - by0;
        const denom = Math.max(1, ldx * ldx + ldy * ldy);
        for (const lp of livePlayers) {
          const px = lp.p.x;
          const py = lp.p.y - lp.p.h * 0.5;
          const tProj = Math.max(0, Math.min(1, ((px - bx0) * ldx + (py - by0) * ldy) / denom));
          const dist = Math.hypot(px - (bx0 + tProj * ldx), py - (by0 + tProj * ldy));
          if (dist < 28) damagePlayer(20, boss.x, lp.p);
        }
      } else if (boss.moveIdx === 1) {
        // Move 2: Curved Hexagonal Holo-Shield Dome + Rapid Lightning Barrage from front cannons
        boss.shielded = true;
        boss.subBurstTimer -= dt;
        if (boss.subBurstTimer <= 0) {
          boss.subBurstTimer = (isP2 ? 0.52 : 0.72) * fireMult;
          boss.recoilTimer = 0.2;
          boss.vx = (boss.vx || 0) - boss.facing * 52;
          audio.sfx('attack');
          const ang = Math.atan2(leadPlayer.y - 44 - muzzleY, leadPlayer.x - muzzleX);
          [-0.22, 0, 0.22].forEach(off => {
            engineState.projectiles.push({
              x: muzzleX,
              y: muzzleY + 12,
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
          spawnParticles(muzzleX, muzzleY + 12, '#22d3ee', 8);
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
          for (const lp of livePlayers) {
            if (rectsOverlap(getPlayerRect(lp.p), zRect)) damagePlayer(20, z.x, lp.p);
          }
        });
      }
    }

    // ---------------- LV 20: ABYSSAL OVERLORD ----------------
    else if (cfg.lv === 20) {
      const clawX = boss.x + boss.facing * boss.w * 0.36;
      const clawY = boss.y + 8;
      if (boss.moveIdx === 0) {
        // Move 1: Void Meteor Storm
        if (!boss.moveExecuted) {
          boss.moveExecuted = true;
          audio.sfx('krakoom');
          const count = isP2 ? 6 : 5;
          for (let m = 0; m < count; m++) {
            const tx = leadPlayer.x + (m - (count - 1) * 0.5) * 145 + 60;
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
        // Move 2: Staggered Abyssal Rift Curtain fired from front-facing void claws
        boss.subBurstTimer -= dt;
        if (boss.subBurstTimer <= 0) {
          boss.subBurstTimer = (isP2 ? 0.55 : 0.7) * fireMult;
          boss.recoilTimer = 0.22;
          boss.vx = (boss.vx || 0) - boss.facing * 60;
          audio.sfx('ufo');
          engineState.projectiles.push({
            x: clawX,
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
          const ang = Math.atan2(leadPlayer.y - 54 - clawY, leadPlayer.x - clawX);
          const fan = isP2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];
          fan.forEach(off => {
            engineState.projectiles.push({
              x: clawX,
              y: clawY,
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
          spawnParticles(clawX, clawY, '#c084fc', 10);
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
          for (const lp of livePlayers) {
            const dist = Math.hypot(lp.p.x - boss.x, lp.p.y - 42 - boss.y);
            if (dist < 280) damagePlayer(26, boss.x, lp.p);
          }
        }
      }
    }

    if (boss.moveTimer <= 0) {
      boss.movePhase = 'idle';
      boss.moveIdx = (boss.moveIdx + 1) % 3;
      boss.moveTimer = (isP2 ? 0.85 : 1.15) * fireMult * (boss.isEx ? 0.85 : 1.0);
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

  // #8 EX Boss Rematch Mode: crackling golden-crimson EX Aura around boss!
  if (boss.isEx) {
    const exR = boss.w * 1.02 + Math.sin(elapsed * 11) * 16;
    const exGrad = ctx.createRadialGradient(boss.x, bossHoverY, boss.w * 0.16, boss.x, bossHoverY, exR);
    exGrad.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
    exGrad.addColorStop(0.55, 'rgba(244, 63, 94, 0.34)');
    exGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = exGrad;
    ctx.beginPath();
    ctx.arc(boss.x, bossHoverY, exR, 0, Math.PI * 2);
    ctx.fill();

    // Crackling golden-crimson EX energy arcs orbiting the boss hull
    ctx.lineWidth = 2.6;
    for (let ai = 0; ai < 6; ai++) {
      const baseA = elapsed * 2.8 + (ai * Math.PI * 2) / 6;
      const r0 = boss.w * 0.48;
      const r1 = boss.w * (0.72 + (ai % 2) * 0.14);
      const midA = baseA + Math.sin(elapsed * 22 + ai * 3) * 0.24;
      ctx.strokeStyle = ai % 2 === 0 ? 'rgba(254, 240, 138, 0.92)' : 'rgba(251, 113, 133, 0.88)';
      ctx.beginPath();
      ctx.moveTo(boss.x + Math.cos(baseA) * r0, bossHoverY + Math.sin(baseA) * (r0 * 0.72));
      ctx.lineTo(boss.x + Math.cos(midA) * ((r0 + r1) * 0.52), bossHoverY + Math.sin(midA) * ((r0 + r1) * 0.38));
      ctx.lineTo(boss.x + Math.cos(baseA + 0.18) * r1, bossHoverY + Math.sin(baseA + 0.18) * (r1 * 0.72));
      ctx.stroke();
    }
  }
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

  const isAdvancedBoss = cfg.lv === 4 || cfg.lv === 10 || cfg.lv === 15 || cfg.lv === 20;
  const speedRatio = isAdvancedBoss ? Math.min(1, Math.hypot(boss.vx || 0, boss.vy || 0) / 210) : 0;
  const turnScaleX = 1 - Math.sin((boss.turnSquash || 0) * Math.PI) * 0.42;

  // Grounded Ambient Occlusion Shadow & Reflected Surface Lighting on Asphalt (eliminates "pasted-on" look!)
  if (isAdvancedBoss) {
    const altitude = Math.max(40, groundY - bossHoverY);
    const altFrac = Math.max(0.35, Math.min(1.0, 1.18 - altitude / 420));
    const shadowRx = (cfg.lv === 4 ? 132 : cfg.lv === 10 ? 138 : cfg.lv === 15 ? 112 : 126) * altFrac;
    const shadowRy = 19 * altFrac;
    ctx.save();
    const shGrad = ctx.createRadialGradient(boss.x, groundY + 4, 8, boss.x, groundY + 4, shadowRx);
    shGrad.addColorStop(0, `rgba(2, 6, 23, ${0.72 * altFrac})`);
    shGrad.addColorStop(0.6, `rgba(2, 6, 23, ${0.38 * altFrac})`);
    shGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(boss.x, groundY + 4, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Reflected colored ground light pool pulsing across the road below the boss
    ctx.globalCompositeOperation = 'lighter';
    const glowRx = (cfg.lv === 4 ? 178 : cfg.lv === 10 ? 190 : cfg.lv === 15 ? 165 : 185) * altFrac + Math.sin(elapsed * 7) * 14;
    const gGrad = ctx.createRadialGradient(boss.x, groundY + 2, 6, boss.x, groundY + 2, glowRx);
    if (cfg.lv === 4) {
      gGrad.addColorStop(0, isP2 ? `rgba(217, 70, 239, ${0.46 * altFrac})` : `rgba(74, 222, 128, ${0.46 * altFrac})`);
      gGrad.addColorStop(0.55, isP2 ? `rgba(168, 85, 247, ${0.2 * altFrac})` : `rgba(34, 197, 94, ${0.2 * altFrac})`);
      gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (cfg.lv === 10) {
      gGrad.addColorStop(0, `rgba(249, 115, 22, ${0.55 * altFrac})`);
      gGrad.addColorStop(0.55, `rgba(234, 88, 12, ${0.24 * altFrac})`);
      gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (cfg.lv === 15) {
      gGrad.addColorStop(0, isP2 ? `rgba(244, 63, 94, ${0.46 * altFrac})` : `rgba(56, 189, 248, ${0.44 * altFrac})`);
      gGrad.addColorStop(0.55, isP2 ? `rgba(244, 63, 94, ${0.18 * altFrac})` : `rgba(34, 211, 238, ${0.18 * altFrac})`);
      gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      gGrad.addColorStop(0, `rgba(192, 132, 252, ${0.5 * altFrac})`);
      gGrad.addColorStop(0.55, `rgba(147, 51, 234, ${0.22 * altFrac})`);
      gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.ellipse(boss.x, groundY + 2, glowRx, 28 * altFrac, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lv 4 BACK LAYER: Emerald-Violet Grav-Ring & Trailing Plasma Thruster Wake
  if (cfg.lv === 4) {
    const drawUfoRingHalf = isFront => {
      ctx.save();
      ctx.translate(boss.x, bossHoverY + 12);
      ctx.rotate(-0.08 * bossFacing + (boss.tilt || 0) * 0.55);
      const startA = isFront ? 0 : Math.PI;
      const endA = isFront ? Math.PI : Math.PI * 2;
      ctx.strokeStyle = isP2 ? 'rgba(217, 70, 239, 0.78)' : 'rgba(74, 222, 128, 0.76)';
      ctx.lineWidth = isFront ? 4.0 : 2.4;
      ctx.globalAlpha = isFront ? 0.88 : 0.44;
      ctx.setLineDash([20, 14]);
      ctx.lineDashOffset = -elapsed * 62;
      ctx.beginPath();
      ctx.ellipse(0, 0, 148, 34, 0, startA, endA);
      ctx.stroke();
      ctx.restore();
    };
    boss._drawUfoRingFront = () => drawUfoRingHalf(true);
    drawUfoRingHalf(false);

    if (boss.trail && boss.trail.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const tr of boss.trail) {
        const tf = Math.max(0, tr.life / Math.max(0.01, tr.maxLife));
        const rad = 16 + (1 - tf) * 28;
        const tGrad = ctx.createRadialGradient(tr.x - bossFacing * 64, tr.y - 6, 3, tr.x - bossFacing * 64, tr.y - 6, rad);
        tGrad.addColorStop(0, isP2 ? `rgba(232, 121, 249, ${tf * 0.34})` : `rgba(74, 222, 128, ${tf * 0.3})`);
        tGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.arc(tr.x - bossFacing * 64, tr.y - 6, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Lv 15 BACK LAYER: Swaying Cybernetic Cables, Downward Thruster Plumes & Back Half of 3D Gyro Rings
  if (cfg.lv === 15) {
    const ringColA = isP2 ? 'rgba(244, 63, 94, 0.78)' : 'rgba(34, 211, 238, 0.78)';
    const ringColB = isP2 ? 'rgba(250, 204, 21, 0.65)' : 'rgba(56, 189, 248, 0.52)';
    const drawAiGyroHalf = isFront => {
      ctx.save();
      ctx.translate(boss.x, bossHoverY + 4);
      ctx.rotate(-0.18 * bossFacing + (boss.tilt || 0) * 0.45);
      const startA = isFront ? 0 : Math.PI;
      const endA = isFront ? Math.PI : Math.PI * 2;
      ctx.strokeStyle = ringColA;
      ctx.lineWidth = isFront ? 4.2 : 2.6;
      ctx.globalAlpha = isFront ? 0.9 : 0.45;
      ctx.setLineDash([24, 14]);
      ctx.lineDashOffset = -elapsed * 55;
      ctx.beginPath();
      ctx.ellipse(0, 0, 126, 36, 0, startA, endA);
      ctx.stroke();

      ctx.rotate(0.32 * bossFacing);
      ctx.strokeStyle = ringColB;
      ctx.lineWidth = isFront ? 2.8 : 1.8;
      ctx.setLineDash([12, 18]);
      ctx.lineDashOffset = elapsed * 72;
      ctx.beginPath();
      ctx.ellipse(0, 0, 142, 42, 0, startA, endA);
      ctx.stroke();
      ctx.restore();
    };
    boss._drawAiGyroFront = () => drawAiGyroHalf(true);
    drawAiGyroHalf(false);

    // Dangling physics-driven cybernetic data cables behind the reactor core
    ctx.save();
    const sway = boss.cableSway || 0;
    for (let ci = 0; ci < 3; ci++) {
      const anchorX = boss.x - bossFacing * (24 + ci * 18);
      const anchorY = bossHoverY + 34 + ci * 4;
      const tipX = anchorX + sway * (1.2 + ci * 0.35) + Math.sin(elapsed * 4.5 + ci * 1.9) * 14;
      const tipY = anchorY + 46 + ci * 10;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.quadraticCurveTo((anchorX + tipX) * 0.5 + sway * 0.5, anchorY + 26, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = ci === 1 ? '#38bdf8' : '#475569';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Live sparking cable tip
      if (Math.sin(elapsed * 18 + ci * 4) > 0.4) {
        ctx.fillStyle = isP2 ? '#fb7185' : '#67e8f9';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Animated downward plasma hover-thruster plumes (intensify when lifting or surging)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const thrustBoost = 1 + Math.max(0, -(boss.vy || 0) / 140) * 0.55 + speedRatio * 0.35;
    [-26, 26].forEach((txOff, ti) => {
      const tx = boss.x + txOff * bossFacing;
      const ty = bossHoverY + 78;
      const flameH = (36 + Math.sin(elapsed * 32 + ti * 2.1) * 9) * thrustBoost;
      const fGrad = ctx.createLinearGradient(tx, ty, tx, ty + flameH);
      fGrad.addColorStop(0, '#ecfeff');
      fGrad.addColorStop(0.35, isP2 ? 'rgba(251, 113, 133, 0.85)' : 'rgba(56, 189, 248, 0.85)');
      fGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(tx - 13, ty);
      ctx.lineTo(tx + 13, ty);
      ctx.lineTo(tx - (boss.vx || 0) * 0.04, ty + flameH);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  // Lv 10 BACK LAYER: Fiery shoulder exhaust plumes & orbiting 3D volcanic rock shards!
  if (cfg.lv === 10) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [-46, 46].forEach((exOff, ei) => {
      const ex = boss.x + exOff * bossFacing;
      const ey = bossHoverY - 26;
      const flameH = 42 + Math.sin(elapsed * 26 + ei * 2.3) * 12;
      const fg = ctx.createLinearGradient(ex, ey, ex, ey - flameH);
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
      fg.addColorStop(0.5, 'rgba(249, 115, 22, 0.72)');
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(ex - 16, ey);
      ctx.lineTo(ex + 16, ey);
      ctx.lineTo(ex + Math.sin(elapsed * 14 + ei) * 8, ey - flameH);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();

    const drawMagmaShards = isFront => {
      for (let si = 0; si < 6; si++) {
        const ang = elapsed * 1.6 + (si * Math.PI * 2) / 6;
        const depth = Math.sin(ang);
        if (isFront ? depth < 0 : depth >= 0) continue;
        const sx = boss.x + Math.cos(ang) * (isP2 ? 146 : 128);
        const sy = bossHoverY + depth * 36 + Math.sin(elapsed * 3.8 + si) * 6;
        const sc = 0.75 + (depth + 1) * 0.22;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(elapsed * 1.5 + si);
        ctx.scale(sc, sc);
        ctx.fillStyle = isFront ? '#fb923c' : '#7c2d12';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(10, -4);
        ctx.lineTo(6, 13);
        ctx.lineTo(-9, 9);
        ctx.lineTo(-10, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };
    boss._drawMagmaShardsFront = () => drawMagmaShards(true);
    drawMagmaShards(false);
  }

  // Lv 20 BACK LAYER: Atmospheric Sky-Torn Rift Portal, Trailing Shadow-Smoke Ribbons & Back Orbiting 3D Shards
  if (cfg.lv === 20) {
    // 1. Softly integrated dimensional rift halo + subtle vortex depth behind the titan
    const vortex = getMappedSprite(sagaMap.riftVortex);
    ctx.save();
    ctx.translate(boss.x - bossFacing * 18, bossHoverY - 12);
    const riftScale = isP2 ? 1.52 : 1.24;
    const riftR = 148 * riftScale;
    const rGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, riftR);
    rGrad.addColorStop(0, 'rgba(15, 6, 32, 0.86)');
    rGrad.addColorStop(0.42, 'rgba(107, 33, 168, 0.42)');
    rGrad.addColorStop(0.75, 'rgba(192, 132, 252, 0.16)');
    rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, riftR, riftR * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    if (vortex) {
      ctx.rotate(boss.riftAngle || 0);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = isP2 ? 0.56 : 0.38;
      const vd = riftR * 1.38;
      ctx.drawImage(vortex, -vd * 0.5, -vd * 0.5, vd, vd);
    }
    ctx.restore();

    // 2. Inertial trailing shadow-smoke wisps following the Overlord's flight velocity
    if (boss.trail && boss.trail.length > 0) {
      ctx.save();
      for (const tr of boss.trail) {
        const tf = Math.max(0, tr.life / Math.max(0.01, tr.maxLife));
        const rad = 22 + (1 - tf) * 44;
        const tGrad = ctx.createRadialGradient(tr.x, tr.y + 38, 4, tr.x, tr.y + 38, rad);
        tGrad.addColorStop(0, `rgba(126, 34, 206, ${tf * 0.32})`);
        tGrad.addColorStop(0.6, `rgba(30, 11, 56, ${tf * 0.24})`);
        tGrad.addColorStop(1, 'rgba(15, 6, 32, 0)');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y + 38, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Orbiting 3D Amethyst Rift Crystal Shards (back half drawn behind titan, front half drawn in front!)
    const drawRiftShards = isFront => {
      const count = 6;
      for (let si = 0; si < count; si++) {
        const ang = (boss.riftAngle || 0) * 0.85 + (si * Math.PI * 2) / count;
        const depth = Math.sin(ang); // < 0 behind titan, >= 0 in front of titan
        if (isFront ? depth < 0 : depth >= 0) continue;
        const sx = boss.x + Math.cos(ang) * (isP2 ? 148 : 132);
        const sy = bossHoverY + 6 + depth * 42 + Math.sin(elapsed * 3.5 + si) * 7;
        const scale = 0.72 + (depth + 1) * 0.24;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.sin(elapsed * 2 + si) * 0.25 + (boss.tilt || 0) * 0.5);
        ctx.scale(scale, scale);
        ctx.globalAlpha = isFront ? 0.96 : 0.58;
        ctx.fillStyle = isFront ? '#c084fc' : '#6b21a8';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(8, -2);
        ctx.lineTo(0, 17);
        ctx.lineTo(-8, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Bright specular crystal facet
        ctx.fillStyle = isFront ? '#f5d0fe' : '#a855f7';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(4, -2);
        ctx.lineTo(0, 5);
        ctx.lineTo(-3, -2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    };
    boss._drawRiftShardsFront = () => drawRiftShards(true);
    drawRiftShards(false);

    // Singularity Nova gravity-pull warning ring + inward suction lines
    if (boss.novaWarn && boss.novaRadius > 10) {
      ctx.save();
      ctx.strokeStyle = Math.floor(elapsed * 18) % 2 === 0 ? '#f43f5e' : '#e879f9';
      ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(boss.x, bossHoverY, boss.novaRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      // Inward gravity pull streaks converging on the Overlord
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 2.2;
      for (let gi = 0; gi < 8; gi++) {
        const ga = elapsed * 2.2 + (gi * Math.PI * 2) / 8;
        const pull = 1 - ((elapsed * 2.4 + gi * 0.17) % 1);
        const rOut = boss.novaRadius * (0.4 + pull * 0.65);
        const rIn = Math.max(24, rOut - 36);
        ctx.strokeStyle = 'rgba(245, 208, 254, 0.72)';
        ctx.beginPath();
        ctx.moveTo(boss.x + Math.cos(ga) * rOut, bossHoverY + Math.sin(ga) * rOut);
        ctx.lineTo(boss.x + Math.cos(ga) * rIn, bossHoverY + Math.sin(ga) * rIn);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 3. Main Boss Sprite (4-frame animated facing sprites for Lv 4, Lv 10, Lv 15 & Lv 20!)
  const animBossFrame = isAdvancedBoss
    ? getBossAnimFrame(cfg.saga, {
        movePhase: boss.movePhase,
        recoilTimer: boss.recoilTimer,
        laserActive: boss.laserActive,
        beamActive: boss.beamActive,
        novaWarn: boss.novaWarn,
        speedRatio,
        elapsed
      })
    : null;
  const bossSlice = animBossFrame || getMappedSprite(sagaMap.boss);

  ctx.save();
  const shakeX = boss.hitFlash > 0 ? (Math.random() - 0.5) * 9 : 0;
  const slamDrop = cfg.lv === 10 && boss.moveIdx === 0 && boss.movePhase !== 'idle' ? (boss.yOffset || 0) : 0;
  const drawY = isAdvancedBoss
    ? boss.y + slamDrop + Math.sin(elapsed * (cfg.lv === 4 ? 2.8 : cfg.lv === 10 ? 3.1 : cfg.lv === 15 ? 3.2 : 2.5)) * 7 - bossRecoil * 5
    : bossHoverY - bossRecoil * 6;
  ctx.translate(boss.x + shakeX, drawY);

  if (animBossFrame) {
    // Bespoke 3/4 LEFT-facing animated boss sprites: flip horizontally ONLY when facing RIGHT (+1)
    const flipX = bossFacing < 0 ? 1 : -1;
    ctx.scale(flipX * turnScaleX, 1 + Math.sin(elapsed * 4.2) * 0.018);
    ctx.rotate((boss.tilt || 0) + bossRecoil * 0.11);
    const drawBox = cfg.lv === 4 ? 286 : cfg.lv === 10 ? 278 : cfg.lv === 15 ? 256 : 292;
    ctx.drawImage(animBossFrame, -drawBox * 0.5, -drawBox * 0.5, drawBox, drawBox);

    // Live player-tracking optic / dome glow & weapon muzzle charge flare (in sprite local left-facing space)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (cfg.lv === 4) {
      // Glowing emerald command dome pulse + supercharged underslung cannon muzzle flare
      const domePulse = 0.6 + Math.sin(elapsed * 8) * 0.35;
      const dGrad = ctx.createRadialGradient(-16, -42, 4, -16, -42, isP2 ? 44 : 34);
      dGrad.addColorStop(0, `rgba(220, 252, 231, ${0.52 * domePulse})`);
      dGrad.addColorStop(0.5, isP2 ? `rgba(217, 70, 239, ${0.42 * domePulse})` : `rgba(74, 222, 128, ${0.42 * domePulse})`);
      dGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.arc(-16, -42, isP2 ? 44 : 34, 0, Math.PI * 2);
      ctx.fill();

      if (boss.movePhase === 'telegraph' || boss.movePhase === 'execute') {
        const mR = 30 + Math.sin(elapsed * 24) * 7;
        const mGrad = ctx.createRadialGradient(-94, 48, 3, -94, 48, mR);
        mGrad.addColorStop(0, 'rgba(240, 253, 244, 0.9)');
        mGrad.addColorStop(0.5, isP2 ? 'rgba(217, 70, 239, 0.7)' : 'rgba(74, 222, 128, 0.72)');
        mGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.arc(-94, 48, mR, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.lv === 15) {
      // Glowing crimson visor eye flare + dual cannon muzzle energy charge
      const eyePulse = 0.65 + Math.sin(elapsed * 12) * 0.35;
      const eyeR = boss.laserWarn || boss.laserActive || isP2 ? 32 : 20;
      const eGrad = ctx.createRadialGradient(-30, -24, 2, -30, -24, eyeR);
      eGrad.addColorStop(0, `rgba(254, 226, 226, ${0.85 * eyePulse})`);
      eGrad.addColorStop(0.45, `rgba(244, 63, 94, ${0.65 * eyePulse})`);
      eGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(-30, -24, eyeR, 0, Math.PI * 2);
      ctx.fill();

      if (boss.movePhase === 'telegraph' || boss.movePhase === 'execute') {
        const mR = 28 + Math.sin(elapsed * 24) * 7;
        const mGrad = ctx.createRadialGradient(-86, 26, 3, -86, 26, mR);
        mGrad.addColorStop(0, 'rgba(236, 254, 255, 0.92)');
        mGrad.addColorStop(0.45, boss.laserWarn || boss.laserActive ? 'rgba(244, 63, 94, 0.72)' : 'rgba(34, 211, 238, 0.72)');
        mGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.arc(-86, 26, mR, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.lv === 20) {
      // Blazing Abyssal Overlord eyes & outstretched void-claw flare
      const eyePulse = 0.72 + Math.sin(elapsed * 10) * 0.28;
      const eGrad = ctx.createRadialGradient(-22, -62, 2, -22, -62, isP2 ? 30 : 22);
      eGrad.addColorStop(0, `rgba(250, 232, 255, ${0.82 * eyePulse})`);
      eGrad.addColorStop(0.5, `rgba(192, 132, 252, ${0.58 * eyePulse})`);
      eGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(-22, -62, isP2 ? 30 : 22, 0, Math.PI * 2);
      ctx.fill();

      if (boss.movePhase === 'telegraph' || boss.movePhase === 'execute') {
        const cR = 44 + Math.sin(elapsed * 22) * 10;
        const cGrad = ctx.createRadialGradient(-74, -8, 4, -74, -8, cR);
        cGrad.addColorStop(0, 'rgba(253, 244, 255, 0.88)');
        cGrad.addColorStop(0.45, 'rgba(192, 132, 252, 0.65)');
        cGrad.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(-74, -8, cR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Directional crisp hit-flash rim glow (no flat white oval sticker!)
    if (boss.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hR = drawBox * 0.44;
      const hGrad = ctx.createRadialGradient(-18, -10, 6, 0, 0, hR);
      hGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      hGrad.addColorStop(0.55, cfg.lv === 4 ? 'rgba(74, 222, 128, 0.36)' : cfg.lv === 15 ? 'rgba(103, 232, 249, 0.35)' : 'rgba(245, 208, 254, 0.38)');
      hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.arc(0, 0, hR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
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
  }
  ctx.restore();

  // FRONT LAYERS (wrapping in front of the boss body for real 3D spatial depth!)
  if (cfg.lv === 4) {
    if (typeof boss._drawUfoRingFront === 'function') boss._drawUfoRingFront();
    if (boss.beamActive) {
      // Swirling descending emerald energy rings along the active tractor beam
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.85)';
      ctx.lineWidth = 3;
      const beamSpan = Math.max(120, groundY - (drawY + 26));
      for (let ri = 0; ri < 4; ri++) {
        const rf = (elapsed * 1.8 + ri * 0.25) % 1;
        const ry = drawY + 28 + rf * beamSpan;
        const rx = 32 + rf * 44;
        ctx.globalAlpha = (1 - rf) * 0.85;
        ctx.beginPath();
        ctx.ellipse(boss.x, ry, rx, 9 + rf * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (cfg.lv === 10 && typeof boss._drawMagmaShardsFront === 'function') {
    boss._drawMagmaShardsFront();
  }
  if (cfg.lv === 15) {
    if (typeof boss._drawAiGyroFront === 'function') boss._drawAiGyroFront();

    // Sweeping Crimson Hyper-Laser emitted cleanly from the front cannon/optic muzzle
    if (boss.laserWarn || boss.laserActive) {
      const muzzleX = boss.x + bossFacing * boss.w * 0.34;
      const muzzleY = drawY + 18;
      const ang = boss.laserAngle ?? Math.PI * 0.75;
      const ex = muzzleX + Math.cos(ang) * 760;
      const ey = muzzleY + Math.sin(ang) * 760;
      ctx.save();
      if (boss.laserActive) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 24;
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.88)';
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(muzzleX, muzzleY);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
        ctx.stroke();
        // Muzzle blast bloom
        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(muzzleX, muzzleY, 16 + Math.sin(elapsed * 30) * 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = Math.floor(elapsed * 20) % 2 === 0 ? '#fde047' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(muzzleX, muzzleY);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (cfg.lv === 20 && typeof boss._drawRiftShardsFront === 'function') {
    boss._drawRiftShardsFront();
  }

  // 4. Lv 15 Omega AI Core True Translucent Curved Hexagonal Holo-Shield Dome (no flat wall sprite!)
  if (boss.shielded) {
    ctx.save();
    ctx.translate(boss.x, drawY);
    const rx = boss.w * 0.72;
    const ry = boss.h * 0.68;
    const pulse = 0.75 + Math.sin(elapsed * 12) * 0.14;
    const sGrad = ctx.createRadialGradient(0, -14, rx * 0.2, 0, 0, rx);
    sGrad.addColorStop(0, 'rgba(34, 211, 238, 0.04)');
    sGrad.addColorStop(0.7, `rgba(34, 211, 238, ${0.18 * pulse})`);
    sGrad.addColorStop(1, `rgba(103, 232, 249, ${0.52 * pulse})`);
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle clipped honeycomb energy lattice lines inside the curved dome
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = `rgba(165, 243, 252, ${0.32 * pulse})`;
    ctx.lineWidth = 1.6;
    const hexR = 24;
    const shiftX = (elapsed * 18) % (hexR * 1.5);
    for (let gx = -rx - hexR; gx <= rx + hexR; gx += hexR * 1.5) {
      for (let gy = -ry - hexR; gy <= ry + hexR; gy += hexR * 1.732) {
        const ox = gx + shiftX;
        const oy = gy + (Math.round(gx / (hexR * 1.5)) % 2 === 0 ? 0 : hexR * 0.866);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = ox + Math.cos(a) * (hexR * 0.56);
          const py = oy + Math.sin(a) * (hexR * 0.56);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 5. #8 EX Boss Rematch Mode: Floating Glowing Crown Halo above boss!
  if (boss.isEx) {
    const crownY = bossHoverY - boss.h * 0.68 + Math.sin(elapsed * 5.2) * 5;
    ctx.save();
    ctx.translate(boss.x, crownY);
    // Radiant golden-crimson halo ring
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 36, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 6, 44, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Hand-inked Royal EX Crown silhouette
    const cGrad = ctx.createLinearGradient(0, -18, 0, 8);
    cGrad.addColorStop(0, '#fef08a');
    cGrad.addColorStop(0.55, '#facc15');
    cGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = cGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.lineTo(-26, -12);
    ctx.lineTo(-10, -2);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, -2);
    ctx.lineTo(26, -12);
    ctx.lineTo(22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crimson crown jewel
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();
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

  if (style === 'shield_disc') {
    // Cody Charged Shot: Spinning blue-gold energy Shield Disc
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.rotate(elapsed * 22);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'star_beam') {
    // Megan Charged Shot: Wide pink-gold piercing Twin Starburst Beam
    ctx.shadowColor = col;
    ctx.shadowBlur = 20;
    const bGrad = ctx.createLinearGradient(-34, 0, 22, 0);
    bGrad.addColorStop(0, 'rgba(244, 114, 182, 0)');
    bGrad.addColorStop(0.4, col);
    bGrad.addColorStop(1, acc);
    ctx.fillStyle = bGrad;
    ctx.fillRect(-34, -14, 56, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-26, -5, 44, 10);
    // Twin spinning starburst heads
    [-9, 9].forEach(sy => {
      ctx.save();
      ctx.translate(14, sy);
      ctx.rotate(elapsed * 16);
      ctx.fillStyle = acc;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 8.5 : 3.5;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  } else if (style === 'chain_bolt') {
    // Shep Charged Shot: High-speed golden Chain-Lightning Spear Bolt
    const jit = Math.sin(elapsed * 65 + pr.x * 0.2) * 3.5;
    ctx.shadowColor = col;
    ctx.shadowBlur = 20;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = col;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-28, jit);
    ctx.lineTo(-10, -7 - jit * 0.5);
    ctx.lineTo(5, 7 + jit * 0.5);
    ctx.lineTo(24, 0);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.arc(22, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'shock_bark') {
    // Scooby Charged Shot: Heavy wide amber Shock-Bark Wave
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(-6, 0, 26, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(-6, 0, 26, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-14, 0, 18, -0.95, 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-4, 0, 26, -0.85, 0.85);
    ctx.stroke();
  } else if (style === 'echo_ring') {
    // Brigitte Charged Shot: Expanding orange Echo Wave Ring
    const rr = (pr.curRadius || 38) / Math.max(0.5, s);
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.9, -0.9, 0.9);
    ctx.stroke();
  } else if (style === 'homing_dart') {
    // Charlie Charged Shot: Emerald Homing Tracker Dart
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -8.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    // Pulsing emerald exhaust trail
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-22 - Math.sin(elapsed * 30) * 4, 0);
    ctx.stroke();
  } else if (style === 'laser') {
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

/* =========================================================================
   WAVE 2 RENDERERS: TAG-TEAM ASSIST PHANTOM (#5), RIDEABLE VEHICLES (#6),
   HIDDEN BONUS WARP PORTALS (#7), 1.35× FOREGROUND SILHOUETTES (#8),
   AND SPEEDRUN PB GHOST + LIVE CHECKPOINT SPLIT TOAST (#9)
   ========================================================================= */
function drawAssistStrike(ctx, assist, elapsed) {
  const frac = Math.max(0, assist.timer / Math.max(0.01, assist.duration));
  const lunge = (1 - frac) * 28 * (assist.facing || 1);
  const ax = assist.x + lunge;
  const ay = assist.y;
  const isDog = assist.heroId === 'scooby' || assist.heroId === 'brigitte' || assist.heroId === 'charlie';
  const targetH = assist.heroId === 'brigitte' ? 68 : isDog ? 80 : 108;

  ctx.save();
  ctx.translate(ax, ay);

  // Golden radial energy flare behind outgoing assist phantom
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = 46 + (1 - frac) * 34;
  const g = ctx.createRadialGradient(0, -targetH * 0.5, 6, 0, -targetH * 0.5, r);
  g.addColorStop(0, `rgba(254, 240, 138, ${0.65 * frac})`);
  g.addColorStop(0.55, `rgba(250, 204, 21, ${0.38 * frac})`);
  g.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -targetH * 0.5, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Golden comic rim ring
  ctx.strokeStyle = `rgba(250, 204, 21, ${0.9 * frac})`;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -targetH * 0.5, 34 + (1 - frac) * 18, 0, Math.PI * 2);
  ctx.stroke();

  // Outgoing hero sprite with bright golden rim glow
  ctx.globalAlpha = Math.min(0.92, frac * 1.45);
  if ((assist.facing || 1) < 0) ctx.scale(-1, 1);
  const frame = getHeroAnimFrame(assist.heroId, {
    vx: 360,
    vy: 0,
    grounded: true,
    walkPhase: elapsed * 14,
    atkTimer: 0.15,
    specTimer: 0.2,
    odActive: true,
    elapsed
  });
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 18;
  if (frame) {
    const ar = (frame.naturalWidth || frame.width || 60) / Math.max(1, frame.naturalHeight || frame.height || 60);
    const drawW = targetH * ar;
    ctx.drawImage(frame, -drawW * 0.5, -targetH, drawW, targetH);
  } else {
    ctx.fillStyle = assist.color || '#facc15';
    ctx.beginPath();
    ctx.arc(0, -targetH * 0.5, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVehiclePickup(ctx, item, elapsed) {
  const vType = item.vehicleType || 'suv';
  const pulse = 0.72 + Math.sin(elapsed * 5.2) * 0.25;
  const bob = vType === 'skiff' ? Math.sin(elapsed * 4.5) * 6 : Math.sin(elapsed * 3.8) * 1.5;

  ctx.save();
  ctx.translate(item.x, item.y + bob);

  // Beacon aura beneath vehicle pickup
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const col = vType === 'raft' ? '6, 182, 212' : vType === 'skiff' ? '34, 211, 238' : '249, 115, 22';
  const g = ctx.createRadialGradient(0, -24, 10, 0, -24, 72);
  g.addColorStop(0, `rgba(${col}, ${0.42 * pulse})`);
  g.addColorStop(1, `rgba(${col}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -24, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawVehicleHull(ctx, vType, 'back', elapsed, 0, 0, 2);
  drawVehicleHull(ctx, vType, 'front', elapsed, 0, 0, 2);

  // Floating "HOP IN!" callout badge
  const label = vType === 'raft' ? '🚤 TURBO RAFT' : vType === 'skiff' ? '🛸 HOVER SKIFF' : '🚙 ESCAPE SUV';
  const tagY = -78 - Math.sin(elapsed * 6) * 4;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
  ctx.strokeStyle = vType === 'raft' ? '#06b6d4' : vType === 'skiff' ? '#22d3ee' : '#facc15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-64, tagY - 14, 128, 22, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, tagY + 1);
  ctx.restore();
}

function drawVehicleHull(ctx, type, layer, elapsed, bouncePhase, vx, armorHp) {
  ctx.save();
  const speedSpin = elapsed * (Math.abs(vx) > 20 ? 18 : 0);

  if (type === 'suv') {
    const bodyBob = Math.sin(bouncePhase || 0) * 2.4;
    if (layer === 'back') {
      // Headlight beam projecting forward
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hGrad = ctx.createLinearGradient(56, -26 + bodyBob, 210, -14 + bodyBob);
      hGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      hGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(56, -30 + bodyBob);
      ctx.lineTo(210, -54 + bodyBob);
      ctx.lineTo(210, 4);
      ctx.lineTo(56, -16 + bodyBob);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Open cabin interior back wall + rear roof pillar
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-54, -62 + bodyBob, 82, 32, 8);
      ctx.fill();
      ctx.stroke();
    } else {
      // Hand-inked Comic Family Escape SUV body
      const hullGrad = ctx.createLinearGradient(0, -48 + bodyBob, 0, -10 + bodyBob);
      hullGrad.addColorStop(0, '#3b82f6');
      hullGrad.addColorStop(0.55, '#1d4ed8');
      hullGrad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-60, -14 + bodyBob);
      ctx.lineTo(-60, -42 + bodyBob);
      ctx.lineTo(-42, -46 + bodyBob);
      ctx.lineTo(-28, -46 + bodyBob);
      ctx.lineTo(14, -46 + bodyBob);
      ctx.lineTo(28, -40 + bodyBob);
      ctx.lineTo(58, -34 + bodyBob);
      ctx.lineTo(62, -14 + bodyBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Forward windshield frame + roof rack rail
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.beginPath();
      ctx.moveTo(14, -44 + bodyBob);
      ctx.lineTo(22, -62 + bodyBob);
      ctx.lineTo(34, -40 + bodyBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Racing stripe & chrome bumper + glowing headlight
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-56, -29 + bodyBob, 112, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.fillRect(54, -22 + bodyBob, 12, 9);
      ctx.strokeRect(54, -22 + bodyBob, 12, 9);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(57, -28 + bodyBob, 5, 0, Math.PI * 2);
      ctx.fill();

      // Heavy off-road tires with rotating alloy spokes
      [-34, 34].forEach(wx => {
        ctx.save();
        ctx.translate(wx, -12);
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(speedSpin);
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.moveTo(0, -6);
        ctx.lineTo(0, 6);
        ctx.stroke();
        ctx.restore();
      });
    }
  } else if (type === 'raft') {
    const bob = Math.sin(elapsed * 9) * 2.5;
    if (layer === 'back') {
      // Water spray wake cresting behind the stern
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      for (let i = 0; i < 4; i++) {
        const wf = (elapsed * 3.5 + i * 0.25) % 1;
        ctx.beginPath();
        ctx.arc(-58 - wf * 34, -4 - Math.sin(wf * Math.PI) * 14, 5 + (1 - wf) * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rear inflatable pontoon rim
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-52, -32 + bob, 102, 16, 8);
      ctx.fill();
      ctx.stroke();
    } else {
      // Stern outboard motor
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.fillRect(-62, -34 + bob, 16, 22);
      ctx.strokeRect(-62, -34 + bob, 16, 22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-59, -30 + bob, 10, 5);

      // Front bright-orange comic inflatable Rescue Raft pontoon
      const rGrad = ctx.createLinearGradient(0, -28 + bob, 0, -2 + bob);
      rGrad.addColorStop(0, '#fb923c');
      rGrad.addColorStop(0.55, '#f97316');
      rGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = rGrad;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-54, -8 + bob);
      ctx.quadraticCurveTo(-58, -26 + bob, -40, -28 + bob);
      ctx.lineTo(44, -28 + bob);
      ctx.quadraticCurveTo(66, -28 + bob, 64, -12 + bob);
      ctx.quadraticCurveTo(56, -2 + bob, 38, -2 + bob);
      ctx.lineTo(-42, -2 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Safety stripes & black pontoon bands
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-38, -19 + bob, 82, 5);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.4;
      [-26, 0, 26].forEach(bx => {
        ctx.beginPath();
        ctx.moveTo(bx, -28 + bob);
        ctx.lineTo(bx, -2 + bob);
        ctx.stroke();
      });
    }
  } else {
    // Hijacked Cyber Hover Skiff
    const hover = Math.sin(elapsed * 7) * 3.5;
    if (layer === 'back') {
      // Glowing cyan hover thruster cushion underneath
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      [-28, 28].forEach(tx => {
        const tGrad = ctx.createRadialGradient(tx, -4, 3, tx, -2, 26);
        tGrad.addColorStop(0, 'rgba(236, 254, 255, 0.92)');
        tGrad.addColorStop(0.45, 'rgba(34, 211, 238, 0.6)');
        tGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.ellipse(tx, -3, 24, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Rear cyber fin
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-48, -24 + hover);
      ctx.lineTo(-64, -46 + hover);
      ctx.lineTo(-34, -34 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Sleek sci-fi Hover Skiff sled hull
      const sGrad = ctx.createLinearGradient(0, -34 + hover, 0, -10 + hover);
      sGrad.addColorStop(0, '#475569');
      sGrad.addColorStop(0.5, '#1e293b');
      sGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = sGrad;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-54, -18 + hover);
      ctx.lineTo(-42, -32 + hover);
      ctx.lineTo(38, -32 + hover);
      ctx.lineTo(62, -20 + hover);
      ctx.lineTo(44, -10 + hover);
      ctx.lineTo(-44, -10 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Neon cyan trim line & forward twin plasma cannon barrel
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-42, -20 + hover);
      ctx.lineTo(54, -20 + hover);
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.fillRect(46, -28 + hover, 18, 7);
      ctx.strokeRect(46, -28 + hover, 18, 7);
    }
  }

  // Armor pip indicator (2 extra shield hits) rendered on front layer
  if (layer === 'front' && armorHp > 0) {
    for (let i = 0; i < armorHp; i++) {
      const px = -12 + i * 24;
      const py = 10;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBonusPortal(ctx, hz, elapsed) {
  const cx = hz.x;
  const cy = hz.y - (hz.h || 96) * 0.5;
  const rx = (hz.w || 72) * 0.44;
  const ry = (hz.h || 96) * 0.46;
  const cleared = Boolean(hz.entered);

  ctx.save();
  ctx.translate(cx, cy);

  // Additive golden-emerald warp aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.8 + Math.sin(elapsed * 5.5) * 0.2;
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, ry * 1.45);
  if (cleared) {
    g.addColorStop(0, 'rgba(148, 163, 184, 0.3)');
    g.addColorStop(1, 'rgba(148, 163, 184, 0)');
  } else {
    g.addColorStop(0, `rgba(254, 240, 138, ${0.72 * pulse})`);
    g.addColorStop(0.5, `rgba(16, 185, 129, ${0.52 * pulse})`);
    g.addColorStop(1, 'rgba(16, 185, 129, 0)');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.6, ry * 1.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner swirling vortex core
  ctx.fillStyle = cleared ? 'rgba(30, 41, 59, 0.65)' : '#064e3b';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!cleared) {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(elapsed * (2.6 + i * 0.9) * (i % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = i % 2 === 0 ? '#facc15' : '#34d399';
      ctx.lineWidth = 4 - i * 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * (0.85 - i * 0.2), ry * (0.85 - i * 0.2), 0, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();
    }
    // Orbiting star sparkles
    for (let s = 0; s < 5; s++) {
      const a = elapsed * 3.4 + (s * Math.PI * 2) / 5;
      ctx.fillStyle = s % 2 === 0 ? '#fef08a' : '#6ee7b7';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (rx + 8), Math.sin(a) * (ry + 6), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp comic badge above portal
  const tagY = -ry - 18 - Math.sin(elapsed * 5) * 3;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
  ctx.strokeStyle = cleared ? '#64748b' : '#facc15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-62, tagY - 12, 124, 21, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = cleared ? '#94a3b8' : '#fde047';
  ctx.font = '900 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cleared ? '✓ WARP CLEARED' : '★ SECRET WARP', 0, tagY + 2);
  ctx.restore();
}

function drawBonusRoomBackdrop(ctx, w, h, cameraX, elapsed) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#090d24');
  grad.addColorStop(0.5, '#064e3b');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Swirling cosmic warp rings in the background
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cx = w * 0.5 - (cameraX * 0.12) % 240;
  const cy = h * 0.42;
  for (let i = 0; i < 4; i++) {
    const r = 90 + i * 88 + Math.sin(elapsed * 2 + i) * 14;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.18)' : 'rgba(52, 211, 153, 0.22)';
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, elapsed * (0.4 + i * 0.15), elapsed * (0.4 + i * 0.15) + Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Twinkling cosmic starfield
  for (let i = 0; i < 48; i++) {
    const r1 = pseudoRand(i * 19.3 + 7);
    const r2 = pseudoRand(i * 11.7 + 43);
    const sx = ((r1 * (w + 160) - cameraX * 0.22) % (w + 160) + (w + 160)) % (w + 160) - 80;
    const sy = r2 * h * 0.85;
    const tw = 0.4 + Math.sin(elapsed * 4.2 + i) * 0.4;
    ctx.fillStyle = i % 3 === 0 ? `rgba(254, 240, 138, ${tw})` : `rgba(167, 243, 208, ${tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBonusRoomBanner(ctx, br, w, elapsed) {
  ctx.save();
  const timeLeft = Math.max(0, br.timer);
  const bw = 370;
  const bx = w * 0.5 - bw * 0.5;
  const by = 78;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
  ctx.strokeStyle = timeLeft < 3.5 && Math.floor(elapsed * 10) % 2 === 0 ? '#f43f5e' : '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 46, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'italic 900 18px "Segoe UI", sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`🌀 BONUS RUSH • ${timeLeft.toFixed(1)}s  |  🦴 ${br.collectedBones}/${br.totalBones}`, w * 0.5, by + 24);

  // Smooth countdown bar
  const frac = Math.max(0, Math.min(1, timeLeft / Math.max(1, br.duration)));
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(bx + 18, by + 33, bw - 36, 6);
  ctx.fillStyle = timeLeft < 3.5 ? '#f43f5e' : '#10b981';
  ctx.fillRect(bx + 18, by + 33, (bw - 36) * frac, 6);
  ctx.restore();
}

function drawForegroundSilhouettes(ctx, cfg, w, h, cameraX, elapsed) {
  // #8 1.35× depth foreground silhouettes: sparse, <= 48px tall at the very bottom edge (never blocks heroes or hazards)
  const saga = cfg.saga || 1;
  const scroll = cameraX * 1.35;
  const span = 340;
  const startIdx = Math.floor(scroll / span) - 1;
  const endIdx = Math.ceil((scroll + w) / span) + 1;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
  ctx.strokeStyle =
    saga === 1 ? 'rgba(134, 239, 172, 0.16)' :
    saga === 2 ? 'rgba(251, 146, 60, 0.18)' :
    saga === 3 ? 'rgba(34, 211, 238, 0.2)' :
    'rgba(192, 132, 252, 0.24)';
  ctx.lineWidth = 1.6;

  for (let i = startIdx; i <= endIdx; i++) {
    const r = pseudoRand(i * 17.3 + saga * 53);
    const sx = i * span + r * 140 - scroll;
    if (sx < -90 || sx > w + 90) continue;

    if (saga === 1) {
      // Suburban fence posts & tilted mailbox silhouette (<= 44px tall)
      if (i % 2 === 0) {
        // Low picket fence cluster
        for (let p = 0; p < 3; p++) {
          const px = sx + p * 16;
          ctx.beginPath();
          ctx.moveTo(px, h);
          ctx.lineTo(px, h - 28);
          ctx.lineTo(px + 5, h - 35);
          ctx.lineTo(px + 10, h - 28);
          ctx.lineTo(px + 10, h);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillRect(sx - 4, h - 18, 48, 5);
      } else {
        // Classic suburban mailbox silhouette
        ctx.fillRect(sx + 8, h - 32, 6, 32);
        ctx.beginPath();
        ctx.roundRect(sx, h - 44, 26, 15, [8, 8, 2, 2]);
        ctx.fill();
        ctx.stroke();
      }
    } else if (saga === 2) {
      // Bent steel rebar & jagged cracked asphalt rubble (<= 44px tall)
      ctx.beginPath();
      ctx.moveTo(sx - 24, h);
      ctx.lineTo(sx - 10, h - 24);
      ctx.lineTo(sx + 8, h - 16);
      ctx.lineTo(sx + 22, h - 30);
      ctx.lineTo(sx + 34, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Protruding bent rebar rods
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 4, h - 18);
      ctx.lineTo(sx + 8, h - 43);
      ctx.lineTo(sx + 18, h - 39);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.18)';
      ctx.lineWidth = 1.6;
    } else if (saga === 3) {
      // Low cyber conduit pylons & blinking diode (<= 42px tall)
      ctx.beginPath();
      ctx.moveTo(sx - 14, h);
      ctx.lineTo(sx - 10, h - 38);
      ctx.lineTo(sx + 10, h - 38);
      ctx.lineTo(sx + 14, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (Math.floor(elapsed * 4 + i) % 2 === 0) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.7)' : 'rgba(244, 63, 94, 0.7)';
        ctx.beginPath();
        ctx.arc(sx, h - 30, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
      }
    } else {
      // Jagged obsidian crystal tips along bottom edge (<= 46px tall)
      ctx.beginPath();
      ctx.moveTo(sx - 20, h);
      ctx.lineTo(sx - 8, h - 34);
      ctx.lineTo(sx + 2, h - 20);
      ctx.lineTo(sx + 12, h - 45);
      ctx.lineTo(sx + 24, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpeedrunGhost(ctx, ghost, elapsed) {
  const samples = ghost?.samples;
  if (!samples || samples.length === 0) return;

  let gx = samples[0].x;
  let gy = samples[0].y;
  let gh = samples[0].h || 'cody';
  let facing = 1;

  if (elapsed >= samples[samples.length - 1].t) {
    const last = samples[samples.length - 1];
    gx = last.x;
    gy = last.y;
    gh = last.h || gh;
  } else {
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].t <= elapsed) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = Math.max(0.001, b.t - a.t);
    const u = Math.max(0, Math.min(1, (elapsed - a.t) / span));
    gx = a.x + (b.x - a.x) * u;
    gy = a.y + (b.y - a.y) * u;
    gh = a.h || gh;
    if (Math.abs(b.x - a.x) > 1.5) facing = b.x >= a.x ? 1 : -1;
  }

  const isDog = gh === 'scooby' || gh === 'brigitte' || gh === 'charlie';
  const targetH = gh === 'brigitte' ? 68 : isDog ? 80 : 108;

  ctx.save();
  ctx.translate(gx, gy);

  // Subtle holographic cyan ring + translucent sprite
  ctx.save();
  ctx.globalAlpha = 0.42 + Math.sin(elapsed * 8) * 0.06;
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 14;
  if (facing < 0) ctx.scale(-1, 1);
  const frame = getHeroAnimFrame(gh, {
    vx: 260,
    vy: 0,
    grounded: true,
    walkPhase: elapsed * 12,
    elapsed
  });
  if (frame) {
    const ar = (frame.naturalWidth || frame.width || 60) / Math.max(1, frame.naturalHeight || frame.height || 60);
    const drawW = targetH * ar;
    ctx.filter = 'hue-rotate(155deg) saturate(1.9) brightness(1.25)';
    ctx.drawImage(frame, -drawW * 0.5, -targetH, drawW, targetH);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.beginPath();
    ctx.arc(0, -targetH * 0.5, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle "👻 PB" floating badge above the ghost
  const badgeY = -targetH - 12;
  ctx.fillStyle = 'rgba(8, 47, 73, 0.85)';
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-24, badgeY - 11, 48, 17, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#a5f3fc';
  ctx.font = '900 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👻 PB', 0, badgeY + 1);
  ctx.restore();
}

function drawSplitToast(ctx, toast, w) {
  const frac = Math.max(0, toast.timer / Math.max(0.01, toast.maxTimer));
  const alpha = frac > 0.88 ? (1 - frac) / 0.12 : frac < 0.2 ? frac / 0.2 : 1;
  const slideY = frac > 0.88 ? (1 - (1 - frac) / 0.12) * -14 : 0;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const tw = 216;
  const tx = w * 0.5 - tw * 0.5;
  const ty = 138 + slideY;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
  ctx.strokeStyle = toast.color || '#10b981';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, 36, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'italic 900 17px "Segoe UI", sans-serif';
  ctx.fillStyle = toast.ahead ? '#34d399' : '#fb7185';
  ctx.fillText(toast.text, w * 0.5, ty + 24);
  ctx.restore();
}

/* =========================================================================
   WAVE 3 RENDERERS: STAGE SWITCHES & DRAWBRIDGES (#3), SPECIALIST BEAMS (#2),
   CHAIN-LIGHTNING ARCS (#1), SURFACE FX (#9) & VICTORY SQUAD CELEBRATION (#8)
   ========================================================================= */
function drawHoloDrawbridge(ctx, p, elapsed) {
  ctx.save();
  if (!p.extended) {
    // Intangible ghosted dashed outline while unextended
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.42 + Math.sin(elapsed * 4.5) * 0.16})`;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.06)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h || 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    // Side metallic anchor brackets
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.fillRect(p.x - 4, p.y - 2, 12, (p.h || 24) + 4);
    ctx.strokeRect(p.x - 4, p.y - 2, 12, (p.h || 24) + 4);
    ctx.fillRect(p.x + p.w - 8, p.y - 2, 12, (p.h || 24) + 4);
    ctx.strokeRect(p.x + p.w - 8, p.y - 2, 12, (p.h || 24) + 4);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.72)';
    ctx.font = '900 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡ RELAY BRIDGE', p.x + p.w * 0.5, p.y + 15);
  } else {
    // Solid glowing cyan holo-bridge once extended!
    const h = p.h || 24;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 16;
    const bGrad = ctx.createLinearGradient(0, p.y, 0, p.y + h);
    bGrad.addColorStop(0, '#a5f3fc');
    bGrad.addColorStop(0.35, '#22d3ee');
    bGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Animated holo-energy chevrons across deck
    ctx.fillStyle = 'rgba(236, 254, 255, 0.75)';
    const off = (elapsed * 55) % 28;
    for (let sx = p.x + 12 + off * 0.5; sx < p.x + p.w - 14; sx += 28) {
      ctx.fillRect(sx, p.y + 4, 12, 3.5);
    }
    // End emitter anchors
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.fillRect(p.x - 4, p.y - 2, 12, h + 4);
    ctx.strokeRect(p.x - 4, p.y - 2, 12, h + 4);
    ctx.fillRect(p.x + p.w - 8, p.y - 2, 12, h + 4);
    ctx.strokeRect(p.x + p.w - 8, p.y - 2, 12, h + 4);
  }
  ctx.restore();
}

function drawPowerRelaySwitch(ctx, hz, elapsed) {
  const x = hz.x;
  const y = hz.y;
  const on = Boolean(hz.triggered);
  const pulse = 0.78 + Math.sin(elapsed * (on ? 5 : 9)) * 0.22;

  ctx.save();
  // Metallic relay terminal pedestal
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(x - 16, y - 14, 32, 14, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 9, y - 42, 18, 30);
  ctx.strokeRect(x - 9, y - 42, 18, 30);

  // Diagonal caution stripe on console face
  ctx.fillStyle = on ? '#10b981' : '#f59e0b';
  ctx.fillRect(x - 6, y - 34, 12, 5);

  // Glowing relay orb (red untriggered -> bright emerald triggered)
  const orbY = y - 48;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, orbY, 3, x, orbY, 26 * pulse);
  if (on) {
    g.addColorStop(0, 'rgba(167, 243, 208, 0.92)');
    g.addColorStop(0.5, 'rgba(16, 185, 129, 0.55)');
    g.addColorStop(1, 'rgba(16, 185, 129, 0)');
  } else {
    g.addColorStop(0, 'rgba(254, 202, 202, 0.9)');
    g.addColorStop(0.5, 'rgba(239, 68, 68, 0.55)');
    g.addColorStop(1, 'rgba(239, 68, 68, 0)');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, orbY, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = on ? '#34d399' : '#ef4444';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, orbY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x - 3.5, orbY - 3.5, 3, 0, Math.PI * 2);
  ctx.fill();

  if (on) {
    // Crackling emerald relay sparks
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      const a = elapsed * 8 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 11, orbY + Math.sin(a) * 11);
      ctx.lineTo(x + Math.cos(a + 0.25) * 18, orbY + Math.sin(a + 0.25) * 18);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#fde047';
    ctx.font = '900 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.strokeText('⚡ RELAY', x, orbY - 17);
    ctx.fillText('⚡ RELAY', x, orbY - 17);
  }
  ctx.restore();
}

function drawTrapCrate(ctx, hz, groundY, elapsed) {
  const x = hz.x;
  const y = hz.y;
  const cw = hz.w || 74;
  const ch = hz.h || 64;
  ctx.save();

  if (!hz.dropped) {
    // Steel suspension cable up to ceiling
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, y - ch);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Faint drop target outline on road below
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + Math.sin(elapsed * 6) * 0.15})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(x, groundY + 1, cw * 0.45, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (!hz.crushed) {
    // Vertical falling speed lines
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 2.5;
    [-cw * 0.35, 0, cw * 0.35].forEach(dx => {
      ctx.beginPath();
      ctx.moveTo(x + dx, y - ch - 6);
      ctx.lineTo(x + dx, y - ch - 34);
      ctx.stroke();
    });
  }

  // Heavy industrial hazard crate
  ctx.globalAlpha = hz.crushed ? 0.65 : 1;
  const topY = y - ch;
  const cGrad = ctx.createLinearGradient(0, topY, 0, y);
  cGrad.addColorStop(0, '#64748b');
  cGrad.addColorStop(1, '#334155');
  ctx.fillStyle = cGrad;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - cw * 0.5, topY, cw, ch, 5);
  ctx.fill();
  ctx.stroke();

  // Yellow/black industrial caution band across crate
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x - cw * 0.5 + 3, topY + ch * 0.38, cw - 6, 12);
  ctx.fillStyle = '#090d16';
  for (let sx = x - cw * 0.5 + 6; sx < x + cw * 0.5 - 10; sx += 16) {
    ctx.beginPath();
    ctx.moveTo(sx, topY + ch * 0.38);
    ctx.lineTo(sx + 7, topY + ch * 0.38);
    ctx.lineTo(sx + 3, topY + ch * 0.38 + 12);
    ctx.lineTo(sx - 4, topY + ch * 0.38 + 12);
    ctx.closePath();
    ctx.fill();
  }
  // Cross brace bolts
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - cw * 0.5 + 5, topY + 5, cw - 10, ch - 10);
  ctx.restore();
}

function drawSpecialistEnemyBeams(ctx, elapsed) {
  for (const e of engineState.enemies) {
    if (e.hp <= 0) continue;

    // Repair Drone shimmering green repair beam to nearest injured ally + tiny '+' sparkles
    if (e.specialist === 'healer' && e.healTarget && e.healTarget.hp > 0 && !(e.stunTimer > 0)) {
      const ally = e.healTarget;
      const x1 = e.x;
      const y1 = e.y - e.h * 0.5;
      const x2 = ally.x;
      const y2 = ally.y - ally.h * 0.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.42)';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -elapsed * 90;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Tiny animated '+' green healing sparkles floating along beam & ally
      ctx.save();
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const f = (elapsed * 1.4 + i * 0.33) % 1;
        const px = x1 + (x2 - x1) * f;
        const py = y1 + (y2 - y1) * f - Math.sin(f * Math.PI) * 14;
        ctx.strokeText('+', px, py);
        ctx.fillText('+', px, py);
      }
      ctx.restore();
    }

    // Laser-Sight Sniper dashed crimson targeting laser sight + pulsing crosshair reticle
    if (e.specialist === 'sniper' && (e.sniperAimTimer || 0) > 0 && !(e.stunTimer > 0)) {
      const facing = e.facing || 1;
      const mx = e.x + facing * 26;
      const my = e.y - (e.flying ? 20 : 42);
      const tx = e.aimTargetX ?? player.x;
      const ty = e.aimTargetY ?? player.y - 40;
      const urgent = e.sniperAimTimer < 0.28;
      const lockFrac = 1 - Math.max(0, Math.min(1, e.sniperAimTimer / 0.85));

      ctx.save();
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = urgent ? 18 : 10;
      ctx.strokeStyle = urgent && Math.floor(elapsed * 26) % 2 === 0 ? '#ffffff' : 'rgba(244, 63, 94, 0.88)';
      ctx.lineWidth = urgent ? 3.2 : 2.2;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -elapsed * 110;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pulsing tightening crosshair reticle at target
      const rad = 26 - lockFrac * 11 + Math.sin(elapsed * 22) * 2.5;
      ctx.strokeStyle = urgent ? '#fde047' : '#f43f5e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(tx, ty, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx - rad - 6, ty);
      ctx.lineTo(tx - rad + 5, ty);
      ctx.moveTo(tx + rad - 5, ty);
      ctx.lineTo(tx + rad + 6, ty);
      ctx.moveTo(tx, ty - rad - 6);
      ctx.lineTo(tx, ty - rad + 5);
      ctx.moveTo(tx, ty + rad - 5);
      ctx.lineTo(tx, ty + rad + 6);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawChainLightningArc(ctx, arc) {
  const a = Math.max(0, arc.life / Math.max(0.01, arc.maxLife));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.shadowColor = arc.color || '#facc15';
  ctx.shadowBlur = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const segs = 6;
  const pts = [{ x: arc.x1, y: arc.y1 }];
  for (let i = 1; i < segs; i++) {
    const f = i / segs;
    pts.push({
      x: arc.x1 + (arc.x2 - arc.x1) * f + (Math.random() - 0.5) * 18,
      y: arc.y1 + (arc.y2 - arc.y1) * f + (Math.random() - 0.5) * 18
    });
  }
  pts.push({ x: arc.x2, y: arc.y2 });
  ctx.strokeStyle = arc.color || '#facc15';
  ctx.lineWidth = 6 * a + 1.5;
  ctx.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2 * a + 0.8;
  ctx.stroke();
  ctx.restore();
}

function drawSurfaceFxDecals(ctx, cameraX, viewW) {
  for (const fx of engineState.surfaceFx) {
    if (fx.kind !== 'scorch' && fx.kind !== 'skid') continue;
    if (fx.x < cameraX - 100 || fx.x > cameraX + viewW + 100) continue;
    const a = Math.max(0, Math.min(1, fx.life / Math.max(0.1, fx.maxLife)));
    ctx.save();
    if (fx.kind === 'scorch') {
      ctx.globalAlpha = Math.min(0.82, a * 1.4);
      const g = ctx.createRadialGradient(fx.x, fx.y, 4, fx.x, fx.y, fx.rx || 48);
      g.addColorStop(0, 'rgba(9, 13, 22, 0.92)');
      g.addColorStop(0.55, 'rgba(28, 25, 23, 0.72)');
      g.addColorStop(0.85, 'rgba(120, 53, 15, 0.28)');
      g.addColorStop(1, 'rgba(9, 13, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, fx.rx || 48, fx.ry || 11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'skid') {
      ctx.globalAlpha = Math.min(0.68, a * 1.2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(fx.x - (fx.w || 20) * 0.5, fx.y - 2, fx.w || 20, 4.5);
    }
    ctx.restore();
  }
}

function drawSurfaceFxAirborne(ctx) {
  for (const fx of engineState.surfaceFx) {
    if (fx.kind !== 'dust' && fx.kind !== 'splash') continue;
    const a = Math.max(0, Math.min(1, fx.life / Math.max(0.05, fx.maxLife)));
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    if (fx.kind === 'dust') {
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r || 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (fx.kind === 'splash') {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r || 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawVictorySeqWorld(ctx, vs, groundY, elapsed) {
  for (const s of vs.squad) {
    const isDog = s.heroId === 'scooby' || s.heroId === 'brigitte' || s.heroId === 'charlie';
    const targetH = s.heroId === 'brigitte' ? 68 : isDog ? 80 : 112;
    const frame = getHeroAnimFrame(s.heroId, {
      vx: 0,
      vy: -140,
      grounded: s.y >= s.groundY - 2,
      walkPhase: elapsed * 10,
      odActive: true,
      elapsed
    });

    ctx.save();
    ctx.translate(s.x, s.y);
    // Contact shadow on ground
    const lift = Math.max(0, s.groundY - s.y);
    ctx.fillStyle = `rgba(5, 8, 17, ${Math.max(0.12, 0.4 - lift * 0.003)})`;
    ctx.beginPath();
    ctx.ellipse(0, lift, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Celebratory sparkle aura behind sibling
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createRadialGradient(0, -targetH * 0.5, 4, 0, -targetH * 0.5, 42);
    sg.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
    sg.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, -targetH * 0.5, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (s.facing < 0) ctx.scale(-1, 1);
    if (frame) {
      const ar = (frame.naturalWidth || frame.width || 60) / Math.max(1, frame.naturalHeight || frame.height || 60);
      const drawW = targetH * ar;
      ctx.drawImage(frame, -drawW * 0.5, -targetH, drawW, targetH);
    } else {
      drawAnimatedHero(ctx, s.heroId, { vx: 0, vy: -120, grounded: false, elapsed });
    }
    ctx.restore();
  }
}

function drawVictorySeqOverlay(ctx, vs, w, h) {
  const frac = 1 - Math.max(0, vs.timer) / Math.max(0.01, vs.duration);
  const popScale = frac < 0.16 ? 0.55 + (frac / 0.16) * 0.55 : 1 + Math.sin(vs.elapsed * 9) * 0.03;

  ctx.save();
  // 48 colorful comic confetti pieces swirling across viewport
  for (const c of vs.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
    ctx.strokeRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
    ctx.restore();
  }

  // Bold Comic Victory Banner ("👑 BOSS DEFEATED!" / "★ MISSION CLEAR! ★")
  ctx.translate(w * 0.5, h * 0.24);
  ctx.scale(popScale, popScale);
  const bw = vs.isBossKill ? 460 : 430;
  const bh = 74;

  // Offset ink drop shadow
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5 + 6, -bh * 0.5 + 6, bw, bh, 16);
  ctx.fill();

  const bGrad = ctx.createLinearGradient(0, -bh * 0.5, 0, bh * 0.5);
  if (vs.isBossKill) {
    bGrad.addColorStop(0, '#fde047');
    bGrad.addColorStop(0.55, '#f59e0b');
    bGrad.addColorStop(1, '#ea580c');
  } else {
    bGrad.addColorStop(0, '#38bdf8');
    bGrad.addColorStop(0.55, '#2563eb');
    bGrad.addColorStop(1, '#1e3a8a');
  }
  ctx.fillStyle = bGrad;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 34px "Segoe UI", sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#090d16';
  ctx.strokeText(vs.bannerText, 0, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(vs.bannerText, 0, 2);
  ctx.restore();
}

/* =========================================================================
   WAVE 4 HELPERS: ELITE MINI-BOSS AMBUSHES (#6) & RESCUABLE NEIGHBOR PODS (#7)
   ========================================================================= */
function completeRescuePod(h, actor = player) {
  if (!h || h.rescued) return false;
  h.rescued = true;
  h.hp = 0;
  const cfg = getActiveCfg();
  const upg = engineState.upgrades || DEFAULT_UPGRADES;
  const npc = h.npc || RESCUE_NPCS[0] || {
    id: 'neighbor',
    name: 'Maple Neighbor',
    icon: '🧑‍🤝‍🧑',
    color: '#38bdf8',
    quote: 'Thank you for saving me!'
  };

  audio.sfx('revive');
  engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.14);
  vibrate(45);

  const cy = h.y - (h.h || 86) * 0.5;
  spawnParticles(h.x, cy, '#22d3ee', 20);
  spawnParticles(h.x, cy, '#facc15', 18);
  spawnParticles(h.x, cy, npc.color || '#4ade80', 10);
  spawnRing(h.x, cy, 108, '#22d3ee', 0.44);
  spawnRing(h.x, cy, 76, '#facc15', 0.36);
  spawnComicBurst(h.x, h.y - (h.h || 86) - 24, '❤️ RESCUED!', '#facc15');
  spawnPopup(h.x, h.y - (h.h || 86) - 56, `${npc.icon} +25 HP  +20 OD  +250`, '#4ade80', 1.12);

  showRadioBanter({
    heroId: engineState.selectedHeroId,
    tag: `RESCUED • ${String(npc.name || 'NEIGHBOR').toUpperCase()}`,
    text: `${npc.icon} "${npc.quote}"`
  });

  const targetP = actor && !actor.downed ? actor : player;
  targetP.hp = Math.min(targetP.maxHp, targetP.hp + 25);
  player.od = Math.min(100, player.od + 20 * (upg.odGainMult || 1));
  engineState.score += 250;
  engineState.rescuesFound = (engineState.rescuesFound || 0) + 1;

  saveProgress({
    addRescues: 1,
    levelRescues: { [cfg.lv]: engineState.rescuesFound }
  });
  awardHeroXp(actor === player2 ? player2.heroId : engineState.selectedHeroId, 30);
  addStylePoints(15, 'rescue');
  uiCallbacks.onHudUpdate();
  return true;
}

function damageRescuePod(h, dmg, hitX, hitY, actor = player) {
  if (!h || h.rescued) return false;
  if (h.hp === undefined) h.hp = 30;
  if (h.maxHp === undefined) h.maxHp = 30;
  h.hp -= dmg;
  h.hitFlash = 0.14;
  spawnParticles(hitX, hitY, h.podStyle === 'rubble' ? '#fbbf24' : '#22d3ee', 10);
  if (h.hp <= 0) {
    completeRescuePod(h, actor);
  } else {
    audio.sfx('hit');
    spawnPopup(h.x, h.y - (h.h || 86) - 18, 'CRACK!', '#67e8f9', 0.92);
  }
  return true;
}

function updateMiniBossBehavior(e, targetHero, distToPlayer, dirToHero, stunned, cfg, groundY, fireMult, dt, elapsed) {
  const minX = e.patrolMin ?? Math.max(120, e.x - 240);
  const maxX = e.patrolMax ?? Math.min((cfg.length || 3200) - 160, e.x + 240);
  e.patrolMin = minX;
  e.patrolMax = maxX;
  if (!e.dir) e.dir = -1;
  if (e.shootTimer === undefined) e.shootTimer = 1.4;
  if (e.leapTimer === undefined) e.leapTimer = 2.2;
  if (e.vy === undefined) e.vy = 0;

  const id = e.miniBossId;
  const active = e.ambushTriggered || distToPlayer < 720;

  // Lv 3: UFO HARVESTER — Smooth sweeping hover + 3-bolt emerald plasma fan bursts
  if (id === 'ufo_harvester') {
    const hoverBase = e.baseY || groundY - 195;
    e.baseY = hoverBase;
    e.y = hoverBase + Math.sin(elapsed * 3.1 + e.x * 0.008) * 30;
    if (!stunned && active) {
      e.x += e.dir * 170 * dt;
      if (e.x <= minX) {
        e.x = minX;
        e.dir = 1;
      } else if (e.x >= maxX) {
        e.x = maxX;
        e.dir = -1;
      }
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && distToPlayer < 760) {
        e.shootTimer = Math.max(1.05, 1.85 * fireMult);
        e.facing = dirToHero;
        e.recoilTimer = 0.22;
        e.muzzleColor = '#4ade80';
        audio.sfx('ufo');
        const emitX = e.x + e.facing * 24;
        const emitY = e.y - e.h * 0.28;
        const aim = Math.atan2(targetHero.y - 40 - emitY, targetHero.x - emitX);
        [-0.24, 0, 0.24].forEach(off => {
          engineState.projectiles.push({
            x: emitX,
            y: emitY,
            vx: Math.cos(aim + off) * 420,
            vy: Math.sin(aim + off) * 420,
            friendly: false,
            life: 2.4,
            dmg: 16,
            style: 'plasma',
            color: '#4ade80',
            accent: '#fef08a',
            size: 1.22
          });
        });
        spawnParticles(emitX, emitY, '#4ade80', 9);
      }
    }
    return;
  }

  // Lv 8: MAGMA BRUTE — Towering molten rock titan charging aggressively toward hero with seismic hops & magma bolts!
  if (id === 'magma_brute') {
    ensureGroundEnemyPhysics(e);
    if (e.landSquash > 0) e.landSquash = Math.max(0, e.landSquash - dt * 1.4);
    if (e.kbTimer > 0) e.kbTimer = Math.max(0, e.kbTimer - dt);
    if (e.stumbleTilt) {
      e.stumbleTilt *= Math.pow(0.08, dt);
      if (Math.abs(e.stumbleTilt) < 0.01) e.stumbleTilt = 0;
    }
    const inAir = e.y < groundY - 1 || e.vy < 0;
    if (inAir) {
      e.onGround = false;
      e.vy += 1420 * dt;
      e.y += e.vy * dt;
      if (!stunned) {
        const airVx = e.kbTimer > 0 ? e.vx : (e.hopVx || e.dir * 165);
        e.x = Math.max(minX, Math.min(maxX, e.x + airVx * dt));
      }
      if (e.y >= groundY) {
        e.y = groundY;
        e.vy = 0;
        e.onGround = true;
        e.landSquash = 0.22;
        if (e.wasHopping) {
          e.wasHopping = false;
          engineState.shakeTimer = Math.max(engineState.shakeTimer, 0.26);
          audio.sfx('kraaak');
          spawnRing(e.x, groundY - 8, 130, '#f97316', 0.38);
          spawnParticles(e.x, groundY - 12, '#fb923c', 18);
          emitDustPuffs(e.x, groundY, 5);
          // Hurl 3 glowing magma arc bolts outward on seismic slam!
          const arcs = [
            { vx: dirToHero * 230, vy: -410 },
            { vx: dirToHero * 370, vy: -460 },
            { vx: -dirToHero * 210, vy: -370 }
          ];
          arcs.forEach(a => {
            engineState.projectiles.push({
              x: e.x,
              y: groundY - e.h * 0.55,
              vx: a.vx,
              vy: a.vy,
              gravity: 680,
              friendly: false,
              life: 2.2,
              dmg: 18,
              style: 'magma',
              color: '#f97316',
              accent: '#fef08a',
              size: 1.32
            });
          });
        }
      }
    } else if (!stunned && active) {
      e.y = groundY;
      e.onGround = true;
      // #2 Aggressive heavy charge toward the hero within safe arena bounds
      const targetVx = e.kbTimer > 0 ? 0 : distToPlayer > 56 ? dirToHero * 136 : 0;
      if (e.kbTimer > 0) {
        e.vx *= Math.pow(0.06, dt);
      } else {
        const dv = Math.max(-460 * dt, Math.min(460 * dt, targetVx - (e.vx || 0)));
        e.vx = (e.vx || 0) + dv;
      }
      e.x += e.vx * dt;
      if (e.x <= minX) {
        e.x = minX;
        e.vx = Math.max(0, e.vx);
        e.dir = 1;
      } else if (e.x >= maxX) {
        e.x = maxX;
        e.vx = Math.min(0, e.vx);
        e.dir = -1;
      }
      if (Math.abs(e.vx) >= 18) {
        const prevSin = e.prevStrideSin ?? Math.sin(e.walkPhase || 0);
        e.walkPhase = (e.walkPhase || 0) + Math.abs(e.vx) * dt * 0.068;
        e.animPhase = e.walkPhase;
        const curSin = Math.sin(e.walkPhase);
        if (((prevSin < 0 && curSin >= 0) || (prevSin > 0 && curSin <= 0)) && Math.abs(e.vx) > 55) {
          emitDustPuffs(e.x - Math.sign(e.vx) * 10, groundY, 3, -Math.sign(e.vx));
        }
        e.prevStrideSin = curSin;
      }
      e.leapTimer -= dt;
      if (e.leapTimer <= 0 && distToPlayer < 720) {
        e.leapTimer = Math.max(1.9, 2.85 * fireMult);
        e.facing = dirToHero;
        e.dir = dirToHero;
        e.hopVx = dirToHero * 185;
        e.vx = e.hopVx;
        e.vy = -575;
        e.onGround = false;
        e.wasHopping = true;
        audio.sfx('jump');
        emitDustPuffs(e.x, groundY, 5);
        spawnParticles(e.x, groundY - 10, '#f97316', 12);
      } else {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && distToPlayer < 740) {
          e.shootTimer = Math.max(1.35, 2.15 * fireMult);
          e.facing = dirToHero;
          e.recoilTimer = 0.22;
          e.muzzleColor = '#f97316';
          audio.sfx('hit');
          const emitX = e.x + e.facing * 28;
          const emitY = e.y - e.h * 0.7;
          [0, 1].forEach(i => {
            engineState.projectiles.push({
              x: emitX,
              y: emitY,
              vx: e.facing * (250 + i * 115),
              vy: -355 - i * 75,
              gravity: 680,
              friendly: false,
              life: 2.2,
              dmg: 17,
              style: 'magma',
              color: '#f97316',
              accent: '#fef08a',
              size: 1.28
            });
          });
          spawnParticles(emitX, emitY, '#fb923c', 8);
        }
      }
    }
    return;
  }

  // Lv 14: AEGIS SIEGE WALKER — Heavy Riot-Shielded dreadnought firing rapid 3-round cyan laser bursts!
  if (id === 'aegis_siege') {
    ensureGroundEnemyPhysics(e);
    if (e.landSquash > 0) e.landSquash = Math.max(0, e.landSquash - dt * 1.4);
    if (e.kbTimer > 0) e.kbTimer = Math.max(0, e.kbTimer - dt);
    if (e.stumbleTilt) {
      e.stumbleTilt *= Math.pow(0.08, dt);
      if (Math.abs(e.stumbleTilt) < 0.01) e.stumbleTilt = 0;
    }
    if (e.shieldHp === undefined) {
      e.shieldHp = 70;
      e.maxShieldHp = 70;
      e.specialist = 'riot';
    }
    e.onGround = true;
    if (!stunned && active) {
      const targetVx = e.kbTimer > 0 ? 0 : (e.burstRemaining || 0) > 0 ? 0 : e.dir * 86;
      if (e.kbTimer > 0) {
        e.vx *= Math.pow(0.06, dt);
      } else {
        const dv = Math.max(-420 * dt, Math.min(420 * dt, targetVx - (e.vx || 0)));
        e.vx = (e.vx || 0) + dv;
      }
      e.x += e.vx * dt;
      if (e.x <= minX) {
        e.x = minX;
        e.dir = 1;
        e.vx = Math.abs(e.vx);
      } else if (e.x >= maxX) {
        e.x = maxX;
        e.dir = -1;
        e.vx = -Math.abs(e.vx);
      }
      if (Math.abs(e.vx) >= 18 && e.kbTimer <= 0) {
        const prevSin = e.prevStrideSin ?? Math.sin(e.walkPhase || 0);
        e.walkPhase = (e.walkPhase || 0) + Math.abs(e.vx) * dt * 0.068;
        e.animPhase = e.walkPhase;
        const curSin = Math.sin(e.walkPhase);
        if (((prevSin < 0 && curSin >= 0) || (prevSin > 0 && curSin <= 0)) && Math.abs(e.vx) > 55) {
          emitDustPuffs(e.x - Math.sign(e.vx) * 10, e.y, 3, -Math.sign(e.vx));
        }
        e.prevStrideSin = curSin;
      }
      e.facing = dirToHero;
      if ((e.burstRemaining || 0) > 0) {
        e.burstGap = (e.burstGap || 0) - dt;
        if (e.burstGap <= 0) {
          e.burstRemaining--;
          e.burstGap = 0.14;
          e.recoilTimer = 0.16;
          e.muzzleColor = '#22d3ee';
          audio.sfx('attack');
          const emitX = e.x + e.facing * 36;
          const emitY = e.y - e.h * 0.52 + (1 - e.burstRemaining) * 6;
          const dy = Math.max(-95, Math.min(75, targetHero.y - 42 - emitY));
          const dx = Math.max(120, Math.abs(targetHero.x - emitX)) * e.facing;
          const ang = Math.atan2(dy, dx);
          engineState.projectiles.push({
            x: emitX,
            y: emitY,
            vx: Math.cos(ang) * 520,
            vy: Math.sin(ang) * 520,
            friendly: false,
            life: 2.2,
            dmg: 16,
            style: 'laser',
            color: '#22d3ee',
            accent: '#ecfeff',
            size: 1.24
          });
          spawnParticles(emitX, emitY, '#22d3ee', 6);
        }
      } else {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && distToPlayer < 760) {
          e.burstRemaining = 3;
          e.burstGap = 0;
          e.shootTimer = Math.max(1.3, 2.05 * fireMult);
        }
      }
    }
    return;
  }

  // Lv 18: TWIN RIFT STALKERS — Swift hovering abyssal twins firing cross-spread void orbs!
  const isBeta = String(e.miniBossName || '').includes('β');
  const stalkerBase = e.baseY || groundY - 195;
  e.baseY = stalkerBase;
  e.y = stalkerBase + Math.sin(elapsed * 4.6 + (isBeta ? Math.PI : 0)) * 40;
  if (!stunned && active) {
    e.x += e.dir * 215 * dt;
    if (e.x <= minX) {
      e.x = minX;
      e.dir = 1;
    } else if (e.x >= maxX) {
      e.x = maxX;
      e.dir = -1;
    }
    e.shootTimer -= dt;
    if (e.shootTimer <= 0 && distToPlayer < 780) {
      e.shootTimer = Math.max(1.05, 1.75 * fireMult);
      e.facing = dirToHero;
      e.recoilTimer = 0.2;
      e.muzzleColor = '#c084fc';
      audio.sfx('ufo');
      const emitX = e.x + e.facing * 24;
      const emitY = e.y - e.h * 0.45;
      const aim = Math.atan2(targetHero.y - 42 - emitY, targetHero.x - emitX);
      [-0.36, -0.12, 0.12, 0.36].forEach((off, idx) => {
        const spd = idx % 2 === 0 ? 390 : 455;
        engineState.projectiles.push({
          x: emitX,
          y: emitY,
          vx: Math.cos(aim + off) * spd,
          vy: Math.sin(aim + off) * spd,
          friendly: false,
          life: 2.4,
          dmg: 17,
          style: 'void',
          color: '#c084fc',
          accent: '#f5d0fe',
          size: 1.22
        });
      });
      spawnParticles(emitX, emitY, '#c084fc', 8);
    }
  }
}

function drawMiniBossAura(ctx, e, elapsed) {
  const col = e.miniBossColor || '#facc15';
  const cy = -e.h * 0.55;
  const r = Math.max(e.w, e.h) * 0.72 + Math.sin(elapsed * 7) * 8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, cy, 10, 0, cy, r);
  g.addColorStop(0, col);
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.12)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Bespoke sweeping emerald saucer beam for Lv 3 UFO Harvester
  if (e.miniBossId === 'ufo_harvester') {
    const sway = Math.sin(elapsed * 4.5) * 18;
    const bg = ctx.createLinearGradient(0, -10, 0, e.h * 1.45);
    bg.addColorStop(0, 'rgba(74, 222, 128, 0.55)');
    bg.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.lineTo(26, -6);
    ctx.lineTo(68 + sway, e.h * 1.45);
    ctx.lineTo(-68 + sway, e.h * 1.45);
    ctx.closePath();
    ctx.fill();
  } else if (e.miniBossId === 'rift_stalker') {
    // Swirling abyssal void ring for Lv 18 Twin Rift Stalkers
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([12, 10]);
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(elapsed * 4.2);
    ctx.beginPath();
    ctx.arc(0, 0, e.w * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawMagmaBruteTitan(ctx, e, sl, phase, recoil, hitJitter, elapsed) {
  const moving = (e.onGround !== false) && Math.abs(e.vx || 0) >= 18;
  const stride = Math.sin(phase * 0.85);
  const hopDip = e.vy < 0 ? -8 : moving ? -Math.abs(stride) * 6.5 : 0;
  const tilt = (moving ? stride * 0.08 : 0) - recoil * 0.14 + (e.stumbleTilt || 0) * (e.facing || 1);
  const landSq = Math.max(0, e.landSquash || 0);
  const breath = !moving && e.onGround !== false ? Math.sin(elapsed * 3.5) * 0.025 : 0;
  ctx.translate(hitJitter - recoil * 6, hopDip);
  ctx.rotate(tilt);
  ctx.scale(1 + landSq * 0.5 - breath * 0.5, 1 - landSq * 0.4 + breath);

  // Hand-inked molten rock titan torso & jagged basalt shoulders behind/around the sprite
  const w = e.w;
  const h = e.h;
  ctx.save();
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 16;
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, 0);
  bodyGrad.addColorStop(0, '#57534e');
  bodyGrad.addColorStop(0.55, '#292524');
  bodyGrad.addColorStop(1, '#1c1917');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -8);
  ctx.lineTo(-w * 0.54, -h * 0.56);
  ctx.lineTo(-w * 0.38, -h * 0.94);
  ctx.lineTo(-w * 0.14, -h * 1.04);
  ctx.lineTo(w * 0.18, -h * 1.02);
  ctx.lineTo(w * 0.46, -h * 0.84);
  ctx.lineTo(w * 0.52, -h * 0.48);
  ctx.lineTo(w * 0.4, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Embedded molten core sprite in chest/head
  if (sl) {
    ctx.drawImage(sl, -w * 0.46, -h * 0.92, w * 0.92, h * 0.78);
  }

  // Glowing incandescent lava fracture veins & blazing eyes
  ctx.strokeStyle = '#facc15';
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.74);
  ctx.lineTo(-w * 0.08, -h * 0.52);
  ctx.lineTo(w * 0.28, -h * 0.68);
  ctx.moveTo(-w * 0.08, -h * 0.52);
  ctx.lineTo(w * 0.06, -h * 0.18);
  ctx.stroke();

  // Blazing twin magma eyes facing forward (+x)
  const eyePulse = 0.8 + Math.sin(elapsed * 10) * 0.2;
  ctx.fillStyle = `rgba(254, 240, 138, ${eyePulse})`;
  ctx.beginPath();
  ctx.ellipse(w * 0.18, -h * 0.8, 7, 4.5, -0.15, 0, Math.PI * 2);
  ctx.ellipse(w * 0.34, -h * 0.78, 5.5, 4, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiniBossHpBar(ctx, e, elapsed) {
  const maxHp = Math.max(1, e.maxHp || 200);
  const frac = Math.max(0, Math.min(1, e.hp / maxHp));
  const col = e.miniBossColor || '#facc15';
  const label = `⚔️ ${e.miniBossName || 'ELITE'}`;
  const barW = Math.max(132, Math.min(196, label.length * 8.4 + 22));
  const bx = e.x - barW * 0.5;
  const by = e.y - e.h - 46 + Math.sin(elapsed * 4) * 1.5;

  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(bx - 6, by - 16, barW + 12, 30, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(label, e.x, by - 4);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.beginPath();
  ctx.roundRect(bx, by + 1, barW, 8, 4);
  ctx.fill();

  const fillW = Math.max(0, (barW - 2) * frac);
  if (fillW > 1) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(bx + 1, by + 2, fillW, 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

function drawRescuePod(ctx, hz, elapsed) {
  const x = hz.x;
  const y = hz.y;
  const w = hz.w || 64;
  const h = hz.h || 86;
  const npc = hz.npc || { icon: '🧑‍🤝‍🧑', name: 'Neighbor', color: '#38bdf8' };
  const hitJx = hz.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0;
  const damaged = hz.maxHp > 0 && hz.hp < hz.maxHp;

  ctx.save();
  ctx.translate(x + hitJx, y);

  if (hz.podStyle === 'rubble') {
    // Hand-inked cracked concrete quake rubble heap with pulsing HELP! tag & npc.icon peeking out!
    const glowR = 46 + Math.sin(elapsed * 5) * 5;
    const g = ctx.createRadialGradient(0, -34, 6, 0, -34, glowR);
    g.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -34, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Back rubble concrete slab
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-28, -44);
    ctx.lineTo(-6, -58);
    ctx.lineTo(18, -50);
    ctx.lineTo(34, -26);
    ctx.lineTo(36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trapped neighbor/pet peeking out from upper rubble gap!
    const peekBob = Math.sin(elapsed * 5.2 + x) * 3;
    ctx.font = '28px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(npc.icon || '🧑‍🤝‍🧑', 0, -48 + peekBob);

    // Front angled cracked concrete blocks & protruding rebar
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(-22, -30);
    ctx.lineTo(4, -24);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(8, -32);
    ctx.lineTo(30, -22);
    ctx.lineTo(36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Concrete fracture cracks
    ctx.strokeStyle = damaged ? '#facc15' : '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-20, -24);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-14, -4);
    ctx.moveTo(14, -24);
    ctx.lineTo(20, -12);
    ctx.stroke();
  } else {
    // 'stasis': Hand-inked glowing cyan-emerald translucent Alien Stasis Pod capsule!
    const podW = Math.min(58, w * 0.9);
    const podH = h;
    const capH = 14;
    const baseH = 15;

    // Outer cyan-emerald energy glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraG = ctx.createRadialGradient(0, -podH * 0.5, 8, 0, -podH * 0.5, 56 + Math.sin(elapsed * 5) * 5);
    auraG.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
    auraG.addColorStop(0.6, 'rgba(16, 185, 129, 0.22)');
    auraG.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, -podH * 0.5, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Translucent cyan-emerald stasis glass cylinder
    const glassTop = -podH + capH;
    const glassH = podH - capH - baseH;
    const glassG = ctx.createLinearGradient(-podW * 0.45, glassTop, podW * 0.45, glassTop + glassH);
    glassG.addColorStop(0, 'rgba(34, 211, 238, 0.46)');
    glassG.addColorStop(0.5, 'rgba(16, 185, 129, 0.34)');
    glassG.addColorStop(1, 'rgba(6, 182, 212, 0.52)');
    ctx.fillStyle = glassG;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-podW * 0.44, glassTop, podW * 0.88, glassH, 10);
    ctx.fill();
    ctx.stroke();

    // Rising energy bubbles inside the stasis chamber
    ctx.fillStyle = 'rgba(207, 250, 254, 0.78)';
    for (let bi = 0; bi < 5; bi++) {
      const bf = (elapsed * 0.75 + bi * 0.21) % 1;
      const bx = Math.sin(elapsed * 3 + bi * 2.1) * (podW * 0.24);
      const by = -baseH - 4 - bf * (glassH - 8);
      ctx.beginPath();
      ctx.arc(bx, by, 2.2 + (bi % 2) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Trapped neighbor/pet bobbing gently inside!
    const bob = Math.sin(elapsed * 4.2 + x * 0.05) * 4;
    ctx.font = '30px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(npc.icon || '🧑‍🤝‍🧑', 0, glassTop + glassH * 0.52 + bob);

    // Crisp comic glass reflection streak & cracks if damaged
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.roundRect(-podW * 0.34, glassTop + 6, 5, glassH - 12, 3);
    ctx.fill();
    if (damaged) {
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, glassTop + 14);
      ctx.lineTo(4, glassTop + 26);
      ctx.lineTo(-4, glassTop + 40);
      ctx.moveTo(4, glassTop + 26);
      ctx.lineTo(14, glassTop + 22);
      ctx.stroke();
    }

    // Dark-ink metallic base pedestal & top cap
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-podW * 0.52, -baseH, podW * 1.04, baseH, [4, 4, 2, 2]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-podW * 0.5, -podH, podW, capH, [8, 8, 3, 3]);
    ctx.fill();
    ctx.stroke();

    // Glowing emerald status pips on base & cap
    ctx.fillStyle = Math.floor(elapsed * 6) % 2 === 0 ? '#34d399' : '#22d3ee';
    ctx.beginPath();
    ctx.arc(-12, -baseH * 0.5, 3, 0, Math.PI * 2);
    ctx.arc(0, -baseH * 0.5, 3, 0, Math.PI * 2);
    ctx.arc(12, -baseH * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pulsing "HELP!" comic mini pill hovering above both stasis pods & rubble!
  const helpPulse = 1 + Math.sin(elapsed * 7.5) * 0.08;
  const pillY = -(hz.podStyle === 'rubble' ? 84 : h + 18) + Math.sin(elapsed * 5.2) * 3;
  ctx.save();
  ctx.translate(0, pillY);
  ctx.scale(helpPulse, helpPulse);
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-27, -11, 54, 20, 9);
  ctx.fill();
  ctx.stroke();
  // Little speech-bubble pointer
  ctx.beginPath();
  ctx.moveTo(-4, 9);
  ctx.lineTo(0, 14);
  ctx.lineTo(5, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = 'italic 900 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#dc2626';
  ctx.fillText('HELP!', 0, -1);
  ctx.restore();

  ctx.restore();
}

/* =========================================================================
   WAVE 5 (#9): DYNAMIC MANGA / COMIC CUT-IN SLASH OVERLAY
   ========================================================================= */
function drawComicCutIn(ctx, w, h, elapsed) {
  const ci = engineState.cutIn;
  if (!ci || ci.timer <= 0) return;

  const dur = Math.max(0.35, ci.duration || 0.68);
  const progress = Math.max(0, Math.min(1, (dur - ci.timer) / dur));

  // Snappy slide-in (0..0.18), firm hold (0.18..0.80), snappy slide-out (0.80..1.0)
  let slideX = 0;
  let alpha = 1;
  if (progress < 0.18) {
    const t = progress / 0.18;
    const ease = 1 - Math.pow(1 - t, 3);
    slideX = -(1 - ease) * (w * 0.62);
    alpha = Math.min(1, t * 2.2);
  } else if (progress > 0.80) {
    const t = (progress - 0.80) / 0.20;
    const ease = t * t * t;
    slideX = ease * (w * 0.72);
    alpha = Math.max(0, 1 - t * 1.15);
  }

  const compact = h < 440;
  const ribbonH = compact ? Math.max(74, Math.min(92, h * 0.26)) : 108;
  const cy = compact ? Math.round(h * 0.34) : Math.max(154, Math.min(Math.round(h * 0.34), 220));
  const halfH = ribbonH * 0.5;
  const tilt = -0.036; // subtle manga slash angle (~-2.1 deg)

  ctx.save();
  ctx.globalAlpha = alpha;

  // Brief high-impact entry flash
  if (progress < 0.14) {
    const flashA = (1 - progress / 0.14) * 0.22;
    ctx.fillStyle = ci.isBoss ? `rgba(244, 63, 94, ${flashA})` : `rgba(250, 204, 21, ${flashA})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.translate(w * 0.5 + slideX, cy);
  ctx.rotate(tilt);

  const spanW = w + 180;
  const leftX = -spanW * 0.5;

  // Drop shadow under ribbon
  ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
  ctx.fillRect(leftX, -halfH + 8, spanW, ribbonH);

  // Main angled comic slash ribbon with vibrant gradient
  const grad = ctx.createLinearGradient(leftX, -halfH, leftX + spanW, halfH);
  grad.addColorStop(0, '#090d16');
  grad.addColorStop(0.18, ci.color || '#38bdf8');
  grad.addColorStop(0.62, ci.isBoss ? '#991b1b' : '#1d4ed8');
  grad.addColorStop(0.86, ci.accent || '#facc15');
  grad.addColorStop(1, '#090d16');

  ctx.save();
  ctx.beginPath();
  ctx.rect(leftX, -halfH, spanW, ribbonH);
  ctx.clip();

  ctx.fillStyle = grad;
  ctx.fillRect(leftX, -halfH, spanW, ribbonH);

  // Subtle halftone comic dots near edges
  ctx.fillStyle = 'rgba(9, 13, 22, 0.24)';
  const dotStep = 14;
  for (let dx = leftX + 20; dx < leftX + spanW - 20; dx += dotStep) {
    const edgeFactor = Math.abs(dx) / (spanW * 0.5);
    if (edgeFactor < 0.45 && dx > -w * 0.15) continue;
    for (let dy = -halfH + 8; dy < halfH - 4; dy += dotStep) {
      ctx.beginPath();
      ctx.arc(dx + ((dy / dotStep) % 2) * 5, dy, 2.2 + edgeFactor * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Kinetic horizontal white & gold manga speed lines
  const speedShift = ((elapsed || ci.elapsed) * 1650) % 260;
  for (let i = 0; i < 15; i++) {
    const ly = -halfH + 7 + (i / 14) * (ribbonH - 14);
    const lineLen = 90 + ((i * 67) % 190);
    const lx = leftX + (((i * 193) + speedShift) % (spanW + 180)) - 90;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(255, 255, 255, 0.58)';
    ctx.fillRect(lx, ly, lineLen, i % 4 === 0 ? 3.2 : 1.8);
  }
  ctx.restore();

  // Bold #090d16 dark ink borders + bright accent pinstripes
  ctx.fillStyle = '#090d16';
  ctx.fillRect(leftX, -halfH - 5, spanW, 7);
  ctx.fillRect(leftX, halfH - 2, spanW, 7);
  ctx.fillStyle = ci.accent || '#facc15';
  ctx.fillRect(leftX, -halfH + 2, spanW, 3);
  ctx.fillRect(leftX, halfH - 5, spanW, 3);

  // Angled ink portrait box on the left
  const boxSize = Math.round(ribbonH * 1.06);
  const portraitCenterX = Math.max(-w * 0.34, -330);
  ctx.save();
  ctx.translate(portraitCenterX, 0);
  ctx.transform(1, 0, -0.18, 1, 0, 0); // crisp manga skewX(-10deg)

  // Outer ink plate
  ctx.fillStyle = '#090d16';
  ctx.fillRect(-boxSize * 0.5 - 6, -boxSize * 0.5 - 6, boxSize + 12, boxSize + 12);
  ctx.fillStyle = ci.accent || '#facc15';
  ctx.fillRect(-boxSize * 0.5 - 3, -boxSize * 0.5 - 3, boxSize + 6, boxSize + 6);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-boxSize * 0.5, -boxSize * 0.5, boxSize, boxSize);
  ctx.clip();

  // Portrait backdrop glow
  const pBg = ctx.createRadialGradient(0, 0, 8, 0, 0, boxSize * 0.72);
  pBg.addColorStop(0, ci.isBoss ? '#ef4444' : ci.accent || '#fde047');
  pBg.addColorStop(1, ci.isBoss ? '#450a0a' : '#0f172a');
  ctx.fillStyle = pBg;
  ctx.fillRect(-boxSize * 0.5, -boxSize * 0.5, boxSize, boxSize);

  if (ci.isBoss) {
    // Fierce glowing crimson-gold boss skull/crown emblem
    ctx.transform(1, 0, 0.18, 1, 0, 0); // un-skew emblem so it reads crisp
    const s = boxSize * 0.34;
    // Golden jagged boss crown
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, -s * 0.38);
    ctx.lineTo(-s * 0.82, -s * 1.12);
    ctx.lineTo(-s * 0.32, -s * 0.65);
    ctx.lineTo(0, -s * 1.24);
    ctx.lineTo(s * 0.32, -s * 0.65);
    ctx.lineTo(s * 0.82, -s * 1.12);
    ctx.lineTo(s * 0.95, -s * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Menacing boss skull dome & jaw
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, s * 0.08, s * 0.78, Math.PI, 0, false);
    ctx.lineTo(s * 0.62, s * 0.72);
    ctx.lineTo(s * 0.36, s * 0.96);
    ctx.lineTo(-s * 0.36, s * 0.96);
    ctx.lineTo(-s * 0.62, s * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing crimson eyes
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, s * 0.02);
    ctx.lineTo(-s * 0.12, s * 0.18);
    ctx.lineTo(-s * 0.44, s * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.52, s * 0.02);
    ctx.lineTo(s * 0.12, s * 0.18);
    ctx.lineTo(s * 0.44, s * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Gritted ink teeth
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.4;
    for (let ti = -1; ti <= 1; ti++) {
      ctx.beginPath();
      ctx.moveTo(ti * s * 0.22, s * 0.62);
      ctx.lineTo(ti * s * 0.22, s * 0.92);
      ctx.stroke();
    }
  } else {
    // Crisp zoomed hero comic portrait via getHeroPortrait(speakerId)
    const pImg = getCachedHeroPortraitImg(ci.speakerId);
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      const iw = pImg.naturalWidth;
      const ih = pImg.naturalHeight;
      const zoom = 1.12;
      const scale = Math.max(boxSize / iw, boxSize / ih) * zoom;
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(pImg, -dw * 0.5, -dh * 0.48, dw, dh);
    } else {
      const fallbackFrame = getHeroAnimFrame(ci.speakerId, { grounded: true, elapsed: 0 });
      if (fallbackFrame) {
        const fw = fallbackFrame.naturalWidth || fallbackFrame.width || 64;
        const fh = fallbackFrame.naturalHeight || fallbackFrame.height || 64;
        const sc = Math.min((boxSize * 0.95) / fw, (boxSize * 0.95) / fh);
        ctx.drawImage(fallbackFrame, -(fw * sc) * 0.5, -(fh * sc) * 0.48, fw * sc, fh * sc);
      } else {
        ctx.translate(0, boxSize * 0.35);
        ctx.scale(0.8, 0.8);
        drawAnimatedHero(ctx, ci.speakerId, { grounded: true, elapsed: 0 });
      }
    }
  }
  ctx.restore();
  ctx.restore();

  // Huge italic skewed comic lettering (title + subtitle tag)
  const textX = portraitCenterX + boxSize * 0.66;
  const maxTextW = Math.max(220, w * 0.48 - portraitCenterX - boxSize * 0.72);
  const titlePx = compact ? 30 : 44;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 900 ${titlePx}px "Impact", "Segoe UI", sans-serif`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = compact ? 6 : 8;
  ctx.strokeStyle = '#090d16';
  const titleY = ci.subtitle ? -13 : 2;
  ctx.strokeText(ci.title, textX, titleY, maxTextW);

  const tGrad = ctx.createLinearGradient(0, titleY - 22, 0, titleY + 22);
  tGrad.addColorStop(0, '#ffffff');
  tGrad.addColorStop(0.55, '#fef08a');
  tGrad.addColorStop(1, ci.accent || '#facc15');
  ctx.fillStyle = tGrad;
  ctx.fillText(ci.title, textX, titleY, maxTextW);

  if (ci.subtitle) {
    const subPx = compact ? 13 : 16;
    ctx.font = `italic 900 ${subPx}px "Segoe UI", sans-serif`;
    const subW = Math.min(maxTextW, ctx.measureText(ci.subtitle).width + 26);
    const subY = compact ? 18 : 25;
    ctx.save();
    ctx.translate(textX, subY);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = ci.accent || '#facc15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-4, -12, subW, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(ci.subtitle, textX + 8, subY + 1, maxTextW - 14);
  }
  ctx.restore();

  ctx.restore();
}

/* =========================================================================
   WAVE 6 (#3): INTERACTIVE BOSS FINISHER SLOW-MO FOCUS & SHATTER RENDERERS
   ========================================================================= */
function drawFinisherSlowMoOverlay(ctx, boss, w, h, cameraX, elapsed) {
  const slowFrac = Math.max(0, Math.min(1, (engineState.finisherSlowMo || 0) / 0.95));
  const bsx = Math.max(72, Math.min(w - 72, boss.x - cameraX));
  const bsy = Math.max(78, Math.min(h - 78, boss.y + (boss.yOffset || 0)));
  const maxR = Math.hypot(w, h) * 0.92;
  const spotR = Math.max(92, Math.max(boss.w || 180, boss.h || 120) * 0.68);
  const pulse = 1 + Math.sin(elapsed * 26) * 0.08;

  ctx.save();

  // 1. Dramatic golden-noir radial spotlight vignette focusing onto the boss
  const vig = ctx.createRadialGradient(bsx, bsy, spotR * 0.65, bsx, bsy, maxR * 0.78);
  vig.addColorStop(0, 'rgba(250, 204, 21, 0.08)');
  vig.addColorStop(0.32, 'rgba(15, 23, 42, 0.24)');
  vig.addColorStop(0.7, 'rgba(9, 13, 22, 0.56)');
  vig.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 2. Converging radial golden manga speed focus lines
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rayCount = 28;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i * Math.PI * 2) / rayCount + Math.sin(elapsed * 4 + i) * 0.018;
    const innerR = spotR * (0.98 + ((i * 37) % 10) * 0.03) * pulse;
    const outerR = maxR;
    const spread = (i % 3 === 0 ? 0.022 : 0.011);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.44)' : 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.moveTo(bsx + Math.cos(ang) * innerR, bsy + Math.sin(ang) * innerR);
    ctx.lineTo(bsx + Math.cos(ang - spread) * outerR, bsy + Math.sin(ang - spread) * outerR);
    ctx.lineTo(bsx + Math.cos(ang + spread) * outerR, bsy + Math.sin(ang + spread) * outerR);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Pulsing golden-crimson spotlight targeting reticle around the boss
  const retR = spotR * 0.88 * pulse;
  ctx.save();
  ctx.translate(bsx, bsy);

  // Glowing golden halo ring
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 10]);
  ctx.save();
  ctx.rotate(elapsed * 3.8);
  ctx.beginPath();
  ctx.arc(0, 0, retR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);

  // Remaining slow-mo countdown arc
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, retR - 10, -Math.PI * 0.5, -Math.PI * 0.5 + slowFrac * Math.PI * 2);
  ctx.stroke();

  // 4 bold comic crosshair brackets
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2 + Math.PI / 4;
    const r0 = retR - 18;
    const r1 = retR + 14;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // Bold pulsing "⚡ FINISH IT!" comic callout pill right above the reticle
  const badgeY = -retR - 26;
  const badgeScale = 1 + Math.sin(elapsed * 22) * 0.08;
  ctx.save();
  ctx.translate(0, badgeY);
  ctx.scale(badgeScale, badgeScale);
  ctx.transform(1, 0, -0.14, 1, 0, 0);
  ctx.fillStyle = '#090d16';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-94, -22, 188, 40, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = 'italic 900 22px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#090d16';
  ctx.strokeText('⚡ FINISH IT!', 0, -1);
  ctx.fillStyle = '#fde047';
  ctx.fillText('⚡ FINISH IT!', 0, -1);
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

function drawFinisherShatterWorld(ctx, sh, elapsed) {
  if (!sh || sh.timer <= 0) return;
  const frac = Math.max(0, Math.min(1, sh.timer / Math.max(0.01, sh.duration || 1.05)));
  const expand = 1 - frac;
  const beatBoost = sh.beat >= 3 ? 1.35 : sh.beat === 2 ? 1.12 : 0.85;

  ctx.save();
  ctx.translate(sh.x, sh.y);

  // Brief incandescent white-gold comic shatter flash on each beat
  if (expand < 0.65) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flashR = Math.max(sh.w, sh.h) * (0.85 + expand * 0.9);
    const fg = ctx.createRadialGradient(0, 0, 6, 0, 0, flashR);
    fg.addColorStop(0, `rgba(255, 255, 255, ${0.72 * frac})`);
    fg.addColorStop(0.42, `rgba(253, 224, 71, ${0.52 * frac})`);
    fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, flashR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dramatic jagged multi-panel comic shatter cracks radiating from the boss core
  ctx.globalAlpha = Math.min(1, frac * 1.45);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const c of sh.cracks || []) {
    const reach = c.len * Math.min(1.25, (0.55 + expand * 1.15) * beatBoost);
    const cos = Math.cos(c.ang);
    const sin = Math.sin(c.ang);
    const px = -sin;
    const py = cos;
    const x1 = cos * reach * 0.42 + px * c.midBend;
    const y1 = sin * reach * 0.42 + py * c.midBend;
    const x2 = cos * reach * 0.74 - px * (c.midBend * 0.65);
    const y2 = sin * reach * 0.74 - py * (c.midBend * 0.65);
    const x3 = cos * reach;
    const y3 = sin * reach;

    // Bold comic ink outer crack
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 9 * Math.max(0.4, frac);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    // Glowing golden-white energy fracture core
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4.2 * Math.max(0.4, frac);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  // Fractured multi-panel comic shards blasting outward on Beat 2 & Beat 3
  if (sh.beat >= 2) {
    const flyT = Math.max(0, sh.elapsed - 0.18);
    for (const s of sh.shards || []) {
      const dist = s.spd * flyT;
      const sx = Math.cos(s.ang) * dist;
      const sy = Math.sin(s.ang) * dist + 140 * flyT * flyT;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.rot + s.vrot * flyT);
      ctx.fillStyle = s.color;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-s.w * 0.5, -s.h * 0.45);
      ctx.lineTo(s.w * 0.52, -s.h * 0.25);
      ctx.lineTo(s.w * 0.32, s.h * 0.52);
      ctx.lineTo(-s.w * 0.48, s.h * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

/* =========================================================================
   WAVE 5 (#8): LIVE 60 FPS ATTRACT-MODE MENU BACKDROP (MAPLE STREET PARADE)
   ========================================================================= */
const ATTRACT_SAGA_BG = {
  1: 'saga1_bg',
  2: 'saga2_bg_1',
  3: 'saga3_bg_2',
  4: 'saga4_bg_1'
};

const attractState = {
  t: 0,
  scrollX: 0,
  bolts: [],
  nextBoltTimer: 0.45,
  preloadedBg: false,
  heroes: HEROES.map((h, i) => ({
    id: h.id,
    color: h.color || '#38bdf8',
    offsetIdx: i,
    x: 110 + i * 135,
    hopPhase: i * 0.95,
    atkFlash: 0
  }))
};

/* =========================================================================
   WAVE 8 RENDERERS: Boss Sub-Parts, Kickable Props, Elemental Bursts,
   Zero-G Rift FX, Blackout Darkness Cutouts & Rotating Comic Crosshair
   ========================================================================= */
function drawBossSubPartsAndDebris(ctx, boss, elapsed) {
  if (!boss) return;
  // Armor-broken glowing gold core aura
  if (boss.armorBroken) {
    ctx.save();
    const pulse = 1 + Math.sin(elapsed * 12) * 0.14;
    const rad = Math.max(boss.w || 160, boss.h || 120) * 0.44 * pulse;
    const grad = ctx.createRadialGradient(boss.x, boss.y, 10, boss.x, boss.y, rad);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    grad.addColorStop(0.6, 'rgba(250, 204, 21, 0.25)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Elemental prime indicator on boss
  if (boss.elemPrime && boss.elemPrime.timer > 0) {
    const by = boss.y - (boss.h || 120) * 0.72 + Math.sin(elapsed * 10) * 4;
    ctx.save();
    ctx.shadowColor = boss.elemPrime.color || '#facc15';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.strokeStyle = boss.elemPrime.color || '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(boss.x, by, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(boss.elemPrime.icon || '⚡', boss.x, by + 1);
    ctx.restore();
  }
  if (Array.isArray(boss.subParts)) {
    for (const part of boss.subParts) {
      const pos = getBossSubPartWorldPos(boss, part);
      const r = part.r || 30;
      ctx.save();
      if (part.destroyed) {
        // Sparking smoke stub
        ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (Math.sin(elapsed * 24 + pos.x) > 0.25) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(pos.x + Math.sin(elapsed * 17) * 8, pos.y + Math.cos(elapsed * 19) * 8, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Crisp comic-inked targeting bracket + mini HP bar
        const flash = (part.hitFlash || 0) > 0;
        const bCol = flash ? '#ffffff' : '#facc15';
        const d = r * 0.78;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, d, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = bCol;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, d, elapsed * 1.4, elapsed * 1.4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Mini HP bar above sub-part
        const bw = 42;
        const frac = Math.max(0, Math.min(1, part.hp / Math.max(1, part.maxHp)));
        ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
        ctx.fillRect(pos.x - bw * 0.5, pos.y - r - 10, bw, 7);
        ctx.fillStyle = flash ? '#ffffff' : '#f59e0b';
        ctx.fillRect(pos.x - bw * 0.5 + 1, pos.y - r - 9, (bw - 2) * frac, 5);
      }
      ctx.restore();
    }
  }
  // Flying comic armor debris
  if (Array.isArray(engineState.bossDebris)) {
    for (const d of engineState.bossDebris) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.life / Math.max(0.01, d.maxLife));
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color || '#64748b';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-d.size * 0.5, -d.size * 0.5, d.size, d.size * 0.8);
      ctx.strokeRect(-d.size * 0.5, -d.size * 0.5, d.size, d.size * 0.8);
      ctx.restore();
    }
  }
}

function drawKickProps(ctx, elapsed) {
  if (!Array.isArray(engineState.kickProps) || engineState.kickProps.length === 0) return;
  for (const kp of engineState.kickProps) {
    if (!kp.alive) continue;
    const col =
      kp.kind === 'kick_boulder' ? '#f97316' :
      kp.kind === 'kick_battery' ? '#22d3ee' :
      kp.kind === 'kick_drone' ? '#c084fc' : '#4ade80';
    const icon =
      kp.kind === 'kick_boulder' ? '🪨' :
      kp.kind === 'kick_battery' ? '🔋' :
      kp.kind === 'kick_drone' ? '🔮' : '🛢️';
    const bob = !kp.kicked ? Math.abs(Math.sin(elapsed * 4.5 + kp.x * 0.02)) * 4 : 0;
    ctx.save();
    ctx.translate(kp.x, kp.y - 21 - bob);
    ctx.rotate(kp.rot || 0);
    ctx.shadowColor = col;
    ctx.shadowBlur = kp.kicked ? 16 : 9;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-21, -21, 42, 42, 10);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 0, 1);
    ctx.restore();
    if (!kp.kicked && Math.abs(player.x - kp.x) < 190) {
      ctx.save();
      ctx.font = '900 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.strokeText('KICK!', kp.x, kp.y - 50 - bob);
      ctx.fillStyle = '#fde047';
      ctx.fillText('KICK!', kp.x, kp.y - 50 - bob);
      ctx.restore();
    }
  }
}

function drawElementalBursts(ctx) {
  if (!Array.isArray(engineState.elementalBursts) || engineState.elementalBursts.length === 0) return;
  for (const eb of engineState.elementalBursts) {
    const prog = 1 - Math.max(0, eb.life / Math.max(0.01, eb.maxLife));
    const r = 18 + prog * (eb.maxR || 140);
    const alpha = Math.max(0, 1 - prog);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = eb.color || '#facc15';
    ctx.lineWidth = 6 * alpha + 2;
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.25;
    ctx.fillStyle = eb.color || '#facc15';
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawLowGravZoneFX(ctx, cameraX, viewW, viewH, elapsed) {
  if (!Array.isArray(engineState.setPieces)) return;
  for (const sp of engineState.setPieces) {
    if (sp.kind !== 'low_grav_pocket') continue;
    if (sp.xEnd < cameraX - 40 || sp.xStart > cameraX + viewW + 40) continue;
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, 'rgba(139, 92, 246, 0.2)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(sp.xStart, 0, sp.xEnd - sp.xStart, viewH);
    // Drifting violet zero-G rift streaks
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const mx = sp.xStart + ((i * 97) % Math.max(100, sp.xEnd - sp.xStart));
      const my = viewH - ((elapsed * (55 + (i % 4) * 18) + i * 73) % viewH);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx, my + 24);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBlackoutOverlay(ctx, w, h, cameraX, elapsed) {
  if (typeof document === 'undefined') return;
  const cw = Math.max(1, Math.ceil(w));
  const ch = Math.max(1, Math.ceil(h));
  if (!blackoutCanvas) {
    blackoutCanvas = document.createElement('canvas');
    blackoutCtx = blackoutCanvas.getContext('2d');
  }
  if (blackoutCanvas.width !== cw || blackoutCanvas.height !== ch) {
    blackoutCanvas.width = cw;
    blackoutCanvas.height = ch;
  }
  const bctx = blackoutCtx;
  bctx.save();
  bctx.globalCompositeOperation = 'source-over';
  bctx.clearRect(0, 0, cw, ch);
  bctx.fillStyle = 'rgba(4, 7, 18, 0.78)';
  bctx.fillRect(0, 0, cw, ch);
  bctx.globalCompositeOperation = 'destination-out';

  const punchLight = (sx, sy, rad, strength = 1.0) => {
    const g = bctx.createRadialGradient(sx, sy, rad * 0.12, sx, sy, rad);
    g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    g.addColorStop(0.65, `rgba(0, 0, 0, ${strength * 0.7})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bctx.fillStyle = g;
    bctx.beginPath();
    bctx.arc(sx, sy, rad, 0, Math.PI * 2);
    bctx.fill();
  };

  // Hero lights
  punchLight(player.x - cameraX, player.y - player.h * 0.5, 220, 1.0);
  if (player2.active) {
    punchLight(player2.x - cameraX, player2.y - player2.h * 0.5, 190, 0.96);
  }
  // 2 sweeping overhead searchlight cones
  for (let i = 0; i < 2; i++) {
    const lx = w * (0.3 + i * 0.4) + Math.sin(elapsed * (0.9 + i * 0.35) + i * 2) * (w * 0.18);
    punchLight(lx, h * 0.68, 175, 0.85);
  }
  // Active projectiles & explosions
  for (const pr of engineState.projectiles) {
    const sx = pr.x - cameraX;
    if (sx > -80 && sx < w + 80) punchLight(sx, pr.y, pr.charged ? 115 : 68, 0.9);
  }
  for (const ex of engineState.explosions) {
    const sx = ex.x - cameraX;
    if (sx > -140 && sx < w + 140) punchLight(sx, ex.y, (ex.size || 90) * 1.4, 1.0);
  }
  // Glowing pickups, switches, traversal toys, kick props
  for (const it of engineState.pickups) {
    if (!it.collected) {
      const sx = it.x - cameraX;
      if (sx > -60 && sx < w + 60) punchLight(sx, it.y - 24, 92, 0.82);
    }
  }
  for (const hz of engineState.hazards) {
    if (hz.kind === 'switch' || hz.kind === 'launch_pad' || hz.kind === 'rift_mirror') {
      const sx = hz.x - cameraX;
      if (sx > -80 && sx < w + 80) punchLight(sx, hz.y - 40, 115, 0.88);
    }
  }
  for (const kp of engineState.kickProps) {
    if (kp.alive) {
      const sx = kp.x - cameraX;
      if (sx > -60 && sx < w + 60) punchLight(sx, kp.y - 24, 88, 0.82);
    }
  }
  bctx.restore();
  ctx.drawImage(blackoutCanvas, 0, 0, cw, ch);
}

function drawWave8Crosshair(ctx, w, h, cameraX, elapsed) {
  let sx = null;
  let sy = null;
  if (gamepadState?.aimActive) {
    const ang = Number(gamepadState.aimAngle) || 0;
    sx = (player.x - cameraX) + Math.cos(ang) * 110;
    sy = (player.y - player.h * 0.52) + Math.sin(ang) * 110;
  } else if (engineState.mouseAim?.active && canvas) {
    const cssW = canvas.clientWidth || w;
    const cssH = canvas.clientHeight || h;
    sx = (engineState.mouseAim.x / Math.max(1, cssW)) * w;
    sy = (engineState.mouseAim.y / Math.max(1, cssH)) * h;
  } else {
    return;
  }
  const heroCol = getHeroById(engineState.selectedHeroId)?.color || '#38bdf8';
  const chargedReady = player.closeCallCharged || player.chargeReadyPlayed;
  const col = chargedReady ? '#fde047' : heroCol;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(elapsed * 2.2);
  if (chargedReady) {
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 14;
  }
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(19, 0);
    ctx.stroke();
  }
  ctx.fillStyle = chargedReady ? '#fde047' : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderAttractMode(dt) {
  if (!ctx) return;
  if (
    canvas &&
    canvas.clientWidth > 0 &&
    canvas.clientHeight > 0 &&
    (Math.round(canvas.clientWidth) !== _lastCanvasCssW || Math.round(canvas.clientHeight) !== _lastCanvasCssH)
  ) {
    resizeCanvas();
  }

  const { w, h } = getViewSize();
  const safeDt = Math.min(0.05, Math.max(0.001, dt || FIXED_DT));
  attractState.t += safeDt;
  attractState.scrollX += 86 * safeDt;
  const t = attractState.t;

  // Gently ensure Saga 1 backdrop is warmed so Maple Street Twilight renders crisply on boot
  if (!attractState.preloadedBg && !assets['saga1_bg']?.img) {
    attractState.preloadedBg = true;
    try {
      preloadSagaAssets(engineState.selectedSagaId || 1);
    } catch (_) {}
  }

  ctx.save();

  // 1. Scrolling Selected Saga Backdrop (defaulting to saga1_bg Maple Street Twilight, with rich twilight fallback!)
  const preferredBgKey = ATTRACT_SAGA_BG[engineState.selectedSagaId] || 'saga1_bg';
  const bgAsset = assets[preferredBgKey]?.img ? assets[preferredBgKey] : assets['saga1_bg'];

  if (bgAsset && bgAsset.img) {
    const iw = bgAsset.img.naturalWidth || bgAsset.img.width || 1920;
    const ih = bgAsset.img.naturalHeight || bgAsset.img.height || 810;
    const drawW = Math.max(w, h * (iw / Math.max(1, ih)));
    const scroll = (attractState.scrollX * 0.42) % drawW;
    for (let x = -scroll; x < w + drawW; x += drawW) {
      ctx.drawImage(bgAsset.img, x, 0, drawW, h);
    }
  } else {
    // Rich hand-inked Maple Street Twilight sky fallback while assets stream in
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1026');
    sky.addColorStop(0.46, '#26184c');
    sky.addColorStop(0.78, '#5b2c6f');
    sky.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Twinkling twilight stars
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 197 + 41) % Math.max(1, w));
      const sy = ((i * 89 + 19) % Math.max(1, Math.round(h * 0.48)));
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i));
      ctx.fillStyle = `rgba(254, 249, 195, ${tw * 0.8})`;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2.6 : 1.8, i % 3 === 0 ? 2.6 : 1.8);
    }

    // Distant twilight suburban rooftops silhouette scrolling gently
    const roofSpan = 220;
    const roofScroll = (attractState.scrollX * 0.38) % roofSpan;
    const horizonY = Math.round(h * 0.78);
    ctx.fillStyle = '#121830';
    for (let rx = -roofScroll - roofSpan; rx < w + roofSpan; rx += roofSpan) {
      ctx.fillRect(rx + 18, horizonY - 72, 118, 76);
      ctx.beginPath();
      ctx.moveTo(rx + 8, horizonY - 70);
      ctx.lineTo(rx + 77, horizonY - 114);
      ctx.lineTo(rx + 146, horizonY - 70);
      ctx.closePath();
      ctx.fill();
      // Warm glowing house windows
      ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.fillRect(rx + 42, horizonY - 52, 20, 22);
      ctx.fillRect(rx + 88, horizonY - 52, 20, 22);
      ctx.fillStyle = '#121830';
    }
  }

  // 2. Three Glowing Comic UFOs Hovering & Sweeping Green/Purple Tractor Beams Across the Sky
  const ufoDefs = [
    { baseFrac: 0.20, yFrac: 0.22, ampX: 68, ampY: 14, spd: 0.75, scale: 0.88, beam: 'green' },
    { baseFrac: 0.54, yFrac: 0.16, ampX: 92, ampY: 18, spd: 0.58, scale: 1.06, beam: 'purple' },
    { baseFrac: 0.83, yFrac: 0.25, ampX: 62, ampY: 13, spd: 0.86, scale: 0.82, beam: 'green' }
  ];
  const roadTopY = Math.round(Math.max(h - 92, h * 0.77));

  for (let ui = 0; ui < ufoDefs.length; ui++) {
    const u = ufoDefs[ui];
    const ux = w * u.baseFrac + Math.sin(t * u.spd + ui * 2.1) * u.ampX;
    const uy = h * u.yFrac + Math.cos(t * u.spd * 1.45 + ui) * u.ampY;
    const sweep = Math.sin(t * (1.2 + ui * 0.35) + ui * 1.7) * 44;

    // Sweeping translucent tractor beam cone
    ctx.save();
    const beamH = Math.max(120, roadTopY - uy + 18);
    const bGrad = ctx.createLinearGradient(ux, uy + 14, ux + sweep, uy + beamH);
    if (u.beam === 'green') {
      bGrad.addColorStop(0, 'rgba(74, 222, 128, 0.38)');
      bGrad.addColorStop(0.55, 'rgba(34, 197, 94, 0.16)');
      bGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
    } else {
      bGrad.addColorStop(0, 'rgba(192, 132, 252, 0.38)');
      bGrad.addColorStop(0.55, 'rgba(168, 85, 247, 0.16)');
      bGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    }
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(ux - 16 * u.scale, uy + 12 * u.scale);
    ctx.lineTo(ux + 16 * u.scale, uy + 12 * u.scale);
    ctx.lineTo(ux + sweep + 64 * u.scale, uy + beamH);
    ctx.lineTo(ux + sweep - 64 * u.scale, uy + beamH);
    ctx.closePath();
    ctx.fill();

    // Hand-inked comic saucer hull
    ctx.translate(ux, uy);
    ctx.scale(u.scale, u.scale);
    ctx.rotate(Math.sin(t * 1.8 + ui) * 0.06);

    // Glass dome
    const domeG = ctx.createLinearGradient(0, -24, 0, 2);
    domeG.addColorStop(0, u.beam === 'green' ? '#bbf7d0' : '#f3e8ff');
    domeG.addColorStop(1, u.beam === 'green' ? '#22c55e' : '#a855f7');
    ctx.fillStyle = domeG;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -6, 22, 16, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic saucer body
    const hullG = ctx.createLinearGradient(0, -8, 0, 14);
    hullG.addColorStop(0, '#94a3b8');
    hullG.addColorStop(0.5, '#475569');
    hullG.addColorStop(1, '#1e293b');
    ctx.fillStyle = hullG;
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blinking neon saucer rim lights
    for (let li = -2; li <= 2; li++) {
      const lit = Math.floor(t * 7 + li + ui) % 3 === 0;
      ctx.fillStyle = lit ? '#fef08a' : u.beam === 'green' ? '#4ade80' : '#c084fc';
      ctx.beginPath();
      ctx.arc(li * 15, 5, lit ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Clean Scrolling Asphalt Road Strip Along the Bottom
  const roadH = Math.max(66, h - roadTopY);
  const heroGroundY = roadTopY + Math.round(roadH * 0.56);

  ctx.save();
  // Curb lip
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, roadTopY - 7, w, 9);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, roadTopY - 9, w, 3);
  ctx.fillRect(0, roadTopY + 1, w, 3);

  // Asphalt body
  const roadGrad = ctx.createLinearGradient(0, roadTopY, 0, h);
  roadGrad.addColorStop(0, '#1e293b');
  roadGrad.addColorStop(0.45, '#111827');
  roadGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, roadTopY + 2, w, roadH);

  // Scrolling golden dashed road stripes
  const dashPeriod = 84;
  const dashShift = (attractState.scrollX * 1.85) % dashPeriod;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.58)';
  const stripeY = roadTopY + Math.round(roadH * 0.44);
  for (let sx = -dashShift; sx < w + dashPeriod; sx += dashPeriod) {
    ctx.beginPath();
    ctx.roundRect(sx, stripeY, 44, 5, 2.5);
    ctx.fill();
  }
  ctx.restore();

  // 4. Lively Parade of All 6 Hand-Drawn Family Heroes Sprinting Left-to-Right, Hopping & Firing Plasma Bolts!
  const paradeSpan = Math.max(w + 260, 960);
  const runSpeed = 165;
  attractState.nextBoltTimer -= safeDt;
  if (attractState.nextBoltTimer <= 0) {
    attractState.nextBoltTimer = 0.62 + Math.random() * 0.55;
    const shooter = attractState.heroes[Math.floor(Math.random() * attractState.heroes.length)];
    if (shooter && shooter.x > 40 && shooter.x < w - 120) {
      shooter.atkFlash = 0.24;
      const isDog = shooter.id === 'scooby' || shooter.id === 'brigitte' || shooter.id === 'charlie';
      attractState.bolts.push({
        x: shooter.x + 30,
        y: heroGroundY - (isDog ? 26 : 44),
        vx: 620,
        color: shooter.color,
        life: 1.4
      });
      if (attractState.bolts.length > 18) attractState.bolts.shift();
    }
  }

  for (const hItem of attractState.heroes) {
    hItem.x += runSpeed * safeDt;
    if (hItem.x > paradeSpan - 90) {
      hItem.x -= paradeSpan;
    }
    if (hItem.atkFlash > 0) hItem.atkFlash = Math.max(0, hItem.atkFlash - safeDt);

    // Rhythmic periodic hops
    const hopCycle = (t * 1.15 + hItem.hopPhase) % 3.2;
    const hopping = hopCycle < 0.58;
    const hopHeight = hopping ? Math.sin((hopCycle / 0.58) * Math.PI) * 52 : 0;
    const hy = heroGroundY - hopHeight;

    const animState = {
      vx: runSpeed,
      vy: hopping ? (hopCycle < 0.29 ? -220 : 180) : 0,
      grounded: !hopping,
      walkPhase: t * 11 + hItem.offsetIdx * 1.1,
      landSquash: 0,
      atkTimer: hItem.atkFlash,
      specTimer: 0,
      odActive: false,
      gliding: false,
      elapsed: t
    };

    const isDog = hItem.id === 'scooby' || hItem.id === 'brigitte' || hItem.id === 'charlie';
    const baseH = h < 440 ? 52 : 68;
    const targetH = hItem.id === 'brigitte' ? baseH * 0.78 : isDog ? baseH * 0.90 : hItem.id === 'shep' ? baseH * 1.12 : baseH * 1.2;

    // Ground contact shadow
    ctx.save();
    const shScale = Math.max(0.45, 1 - hopHeight / 130);
    ctx.fillStyle = `rgba(2, 6, 23, ${0.46 * shScale})`;
    ctx.beginPath();
    ctx.ellipse(hItem.x, heroGroundY + 3, (isDog ? 26 : 20) * shScale, 5.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle comic motion dashes behind sprinting heroes
    if (!hopping) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hItem.x - 28, hy - 14);
      ctx.lineTo(hItem.x - 46, hy - 14);
      ctx.moveTo(hItem.x - 24, hy - 26);
      ctx.lineTo(hItem.x - 38, hy - 26);
      ctx.stroke();
    }

    ctx.translate(hItem.x, hy);
    const frame = getHeroAnimFrame(hItem.id, animState);
    if (frame) {
      const sw = frame.naturalWidth || frame.width || 64;
      const sh = frame.naturalHeight || frame.height || 64;
      const drawW = targetH * (sw / Math.max(1, sh));
      const bob = !hopping ? -Math.abs(Math.sin(animState.walkPhase)) * 3.5 : 0;
      ctx.drawImage(frame, -drawW * 0.5, -targetH + bob, drawW, targetH);
    } else {
      ctx.scale(0.86, 0.86);
      drawAnimatedHero(ctx, hItem.id, animState);
    }
    ctx.restore();
  }

  // Update & draw bright comic plasma bolts
  for (const b of attractState.bolts) {
    b.x += b.vx * safeDt;
    b.life -= safeDt;
    if (b.life <= 0 || b.x > w + 60) continue;
    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = b.color;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(b.x - 14, b.y - 4.5, 28, 9, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(b.x - 8, b.y - 2, 16, 4, 2);
    ctx.fill();
    ctx.restore();
  }
  attractState.bolts = attractState.bolts.filter(b => b.life > 0 && b.x <= w + 60);

  // 5. Gentle Soft Atmospheric Vignette so #menu-overlay stays crisp and readable
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.24, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(11, 17, 32, 0.04)');
  vig.addColorStop(0.7, 'rgba(9, 13, 22, 0.22)');
  vig.addColorStop(1, 'rgba(5, 8, 17, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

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
    else if (engineState.gameState === 'menu') renderAttractMode(frameDt);
  }
  requestAnimationFrame(loop);
}

export function initEngine(callbacks = {}) {
  uiCallbacks = { ...uiCallbacks, ...callbacks };
  audio.setMusicMode?.(engineState.settings.musicMode);
  audio.setVoiceMode?.(engineState.settings.voiceMode);
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  const handleViewportChange = () => {
    resizeCanvas();
    // iOS Safari updates visualViewport / clientHeight asynchronously after orientationchange
    setTimeout(resizeCanvas, 120);
    setTimeout(resizeCanvas, 320);
  };
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('orientationchange', handleViewportChange);
  window.visualViewport?.addEventListener('resize', handleViewportChange);
  window.visualViewport?.addEventListener('scroll', resizeCanvas);
  window.addEventListener('keydown', e => {
    if (engineState.gameState !== 'playing' || e.repeat) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const ultKey = engineState.settings.keybinds?.ultimate || 'KeyF';
    if (e.code === ultKey) {
      triggerUltimate();
    } else if (e.code === 'KeyT') {
      triggerRescueToss();
    }
  });
  resizeCanvas();
  requestAnimationFrame(loop);
}
