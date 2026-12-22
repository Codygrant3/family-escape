import {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  DIFFICULTY_MODES,
  UPGRADES,
  HERO_SKINS,
  HERO_MASTERY_XP,
  HERO_PASSIVES,
  FAMILY_PROFILES,
  ACHIEVEMENTS,
  BESTIARY_ENTRIES,
  SANDBOX_PALETTE,
  getHeroById,
  getSagaById,
  getLevelConfig,
  loadProgress,
  saveProgress,
  getTotalStars,
  getCampaignStars,
  getSpentStars,
  getAvailableStars,
  refundAllUpgrades,
  getTotalCollectibles,
  getAvailableBones,
  buyBoneCharm,
  toggleBoneCharm,
  getCampRescueBonuses,
  syncBadgeUnlocks,
  toggleEquipBadge,
  getMenuNotificationCounts,
  getDailyDispatchChallenge,
  getPendingRivalries,
  dismissRivalry,
  getActiveMutators,
  toggleMutator,
  getMutatorScoreMult,
  getBestiaryQuestStatus,
  claimBestiaryQuest,
  getExBossClearCount,
  getHeroMastery,
  isSkinUnlocked,
  getHeroSkin,
  isLevelUnlocked,
  resetProgress,
  getActiveProfileId,
  setActiveProfile,
  getProfileMeta,
  renameProfile,
  getAllProfilesSummary,
  getLeaderboard,
  unlockAchievement,
  getSpeedrunGhost,
  loadCustomLevels,
  deleteCustomLevel
} from './levels.js';
import {
  MINI_BOSS_DEFS,
  RESCUE_NPCS,
  OST_TRACKS,
  STYLE_RANKS,
  MASTERY_MILESTONES,
  MUTATORS,
  BONE_CHARMS,
  COMIC_BADGES,
  CAMP_RESCUE_TIERS,
  BESTIARY_QUESTS,
  ENDLESS_PERKS,
  BOSS_RUSH_MEDALS
} from './config.js';
import { renderOverworldMap } from './worldmap.js';
import { initSandboxEditor } from './sandbox.js';
import { audio } from './audio.js';
import {
  initJukebox,
  openJukebox,
  closeJukebox,
  isJukeboxOpen,
  stepJukeboxFocus,
  activateJukeboxFocus,
  toggleJukeboxPlayPause,
  updateJukeboxHints,
  JUKEBOX_CATALOG
} from './jukebox.js';
import {
  ASSET_SLOTS,
  assets,
  heroSprites,
  heroAnimations,
  getHeroCardArt,
  getHeroPortrait,
  getMappedSprite,
  loadAssetByKey,
  hasLoadedHeroArt,
  onAssetsUpdated,
  autoBootAssets,
  preloadAllAssets,
  loadImageFromSrc,
  routeBulkFilename,
  exportStandaloneHtml
} from './assets.js';
import {
  COMIC_ISSUES,
  BONUS_COMICS,
  isBonusComicUnlocked,
  comicState,
  openComicIssue,
  showRadioBanter,
  isComicOnLaunchStep,
  replayComicPanels
} from './comic.js';
import { initPhotoMode, openPhotoMode } from './photomode.js';
import {
  gamepadState,
  initGamepad,
  rumbleGamepad,
  getLastInputDevice,
  setInputDevice
} from './gamepad.js';
import {
  engineState,
  player,
  player2,
  keys,
  getPlayerRect,
  getPickupRect,
  rectsOverlap,
  initEngine,
  setSelectedHero,
  setSelectedSaga,
  startMission,
  continueMission,
  launchSpecificLevel,
  openComicGallery,
  openComicTransition,
  openVictoryEpilogue,
  advanceComicPanel,
  prevComicPanel,
  launchFromComic,
  buildLevel,
  renderGame,
  pauseGame,
  resumeGame,
  restartCurrentLevel,
  returnToMenu,
  triggerJump,
  releaseJump,
  triggerAttack,
  startAttackHold,
  releaseAttackHold,
  triggerSpecial,
  triggerUltimate,
  triggerDodgeRoll,
  setMouseAim,
  triggerP2Jump,
  triggerP2JumpRelease,
  triggerP2Attack,
  triggerP2Special,
  swapHero,
  setEngineSettings,
  startBossRush,
  startEndlessSurvival,
  startCustomLevel,
  startDailyDispatch,
  applyEndlessPerk,
  triggerP2BubbleRescue,
  getStageStreak,
  getHudSnapshot,
  applySavedUpgradesAndSettings
} from './engine.js';

/* =========================================================================
   CONSTANTS, CACHED SAVE STATE & FORMATTERS
   ========================================================================= */
const DEFAULT_KEYBINDS = {
  jump: 'Space',
  attack: 'KeyJ',
  special: 'KeyE',
  swap: 'KeyQ',
  ultimate: 'KeyF'
};

const KEYBIND_ACTIONS = [
  { id: 'jump', label: 'Jump' },
  { id: 'attack', label: 'Attack' },
  { id: 'special', label: 'Special' },
  { id: 'swap', label: 'Swap' },
  { id: 'ultimate', label: 'Ultimate' }
];

const DIFFICULTY_ORDER = ['kid', 'family', 'heroic', 'nightmare'];
const MENU_DIRECT_LAUNCH_SELECTOR =
  '#btn-start-game, #btn-continue-game, #btn-boss-rush, #btn-endless, #btn-open-comics, .mission-tile, .wm-node, #btn-sandbox-test';

let activeAssetTab = 'Comics';
let cachedSave = loadProgress();
let activeInputDevice = 'keyboard';
let rebindingAction = null;
let currentScorecardSummary = null;
let deferredInstallPrompt = null;
let activeLeaderboardTab = 'campaign';
let activeJournalSaga = 1;
let activeUpgradeTab = 'stars';
let activeEndlessPerkChoices = [];
let endlessPerkFocusIdx = 0;
let currentRivalryEntry = null;
let sandboxController = null;
let lastCustomLevelDef = null;
let missionsViewMode = 'road';
let menuThemeStartedThisVisit = false;
let pauseTrackRefreshTimer = null;

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function refreshCachedSave(nextSave = null) {
  cachedSave = nextSave || loadProgress();
  return cachedSave;
}

function getKeybinds(save = cachedSave) {
  return { ...DEFAULT_KEYBINDS, ...(save?.settings?.keybinds || {}) };
}

function formatKeyCode(code) {
  if (!code) return '?';
  if (code === 'Space') return 'SPACE';
  if (code === 'Tab') return 'TAB';
  if (code === 'Enter') return 'ENTER';
  if (code === 'Escape') return 'ESC';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'Slash') return '/';
  if (code === 'Period') return '.';
  if (code === 'Comma') return ',';
  return String(code).replace(/^Key|^Digit|^Numpad/, '').toUpperCase();
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/* =========================================================================
   AUTO-DETECTING INPUT PROMPTS (#20)
   ========================================================================= */
function getSwapBadgeText() {
  if (activeInputDevice === 'xbox') return 'LB·RB ⇄';
  if (activeInputDevice === 'touch') return '⇄';
  return `${formatKeyCode(getKeybinds().swap)} ⇄`;
}

function getUltHintText() {
  if (activeInputDevice === 'xbox') return 'Y';
  if (activeInputDevice === 'touch') return 'TAP';
  return formatKeyCode(getKeybinds().ultimate);
}

function updateDynamicInputPrompts() {
  const kb = getKeybinds();
  const cycleBtn = document.getElementById('btn-hud-tag-next');
  if (cycleBtn) {
    cycleBtn.textContent = getSwapBadgeText();
  }
  const ultHint = document.getElementById('hud-ult-hint');
  if (ultHint) {
    ultHint.textContent = getUltHintText();
  }

  const legendEl = document.getElementById('menu-key-legend');
  const isSwitchPad = Boolean(gamepadState?.isNintendo);
  if (legendEl) {
    if (activeInputDevice === 'xbox' && isSwitchPad) {
      legendEl.innerHTML =
        `<span class="legend-row gamepad-legend">` +
        `<span class="legend-item">🎮 SWITCH: <kbd>LS</kbd>/<kbd>D-PAD</kbd> HERO</span>` +
        `<span class="legend-item"><kbd>L</kbd>/<kbd>R</kbd> SAGA</span>` +
        `<span class="legend-item"><kbd>A</kbd>/<kbd>+</kbd> START</span>` +
        `<span class="legend-item"><kbd>X</kbd> MISSIONS</span>` +
        `<span class="legend-item"><kbd>Y</kbd> COMICS</span>` +
        `</span>` +
        `<span class="legend-row gamepad-legend">` +
        `<span class="legend-item">IN-GAME: <kbd>B</kbd> JUMP</span>` +
        `<span class="legend-item"><kbd>Y</kbd> ATK (HOLD: CHARGE)</span>` +
        `<span class="legend-item"><kbd>A</kbd> SPECIAL</span>` +
        `<span class="legend-item"><kbd>ZL</kbd> ROLL</span>` +
        `<span class="legend-item"><kbd>X</kbd> ULT</span>` +
        `<span class="legend-item"><kbd>L</kbd>/<kbd>R</kbd> SWAP</span>` +
        `<span class="legend-item"><kbd>RS</kbd> AIM</span>` +
        `</span>`;
    } else if (activeInputDevice === 'xbox') {
      legendEl.innerHTML =
        `<span class="legend-row gamepad-legend">` +
        `<span class="legend-item">🎮 XBOX: <kbd>LS</kbd>/<kbd>D-PAD</kbd> HERO</span>` +
        `<span class="legend-item"><kbd>LB</kbd>/<kbd>RB</kbd> SAGA</span>` +
        `<span class="legend-item"><kbd>A</kbd> START</span>` +
        `<span class="legend-item"><kbd>Y</kbd> MISSIONS</span>` +
        `<span class="legend-item"><kbd>X</kbd> COMICS</span>` +
        `</span>` +
        `<span class="legend-row gamepad-legend">` +
        `<span class="legend-item">IN-GAME: <kbd>A</kbd> JUMP</span>` +
        `<span class="legend-item"><kbd>X</kbd> ATK (HOLD: CHARGE)</span>` +
        `<span class="legend-item"><kbd>B</kbd> SPECIAL</span>` +
        `<span class="legend-item"><kbd>LT</kbd> ROLL</span>` +
        `<span class="legend-item"><kbd>Y</kbd> ULT</span>` +
        `<span class="legend-item"><kbd>LB</kbd>/<kbd>RB</kbd> SWAP</span>` +
        `<span class="legend-item"><kbd>RS</kbd> AIM</span>` +
        `</span>`;
    } else if (activeInputDevice === 'touch') {
      legendEl.innerHTML =
        `<span class="legend-row">` +
        `<span class="legend-item">📱 TOUCH: TAP HERO CARDS TO SELECT</span>` +
        `<span class="legend-item">HOLD <kbd>⚔️</kbd> CHARGED SHOT</span>` +
        `<span class="legend-item"><kbd>💨</kbd> ROLL</span>` +
        `<span class="legend-item"><kbd>⇄</kbd> SWAP</span>` +
        `<span class="legend-item"><kbd>🔥</kbd> ULTIMATE</span>` +
        `</span>`;
    } else {
      legendEl.innerHTML =
        `<span class="legend-row">` +
        `<span class="legend-item"><kbd>←</kbd><kbd>→</kbd> HERO</span>` +
        `<span class="legend-item"><kbd>ENTER</kbd> START</span>` +
        `<span class="legend-item"><kbd>A</kbd><kbd>D</kbd> MOVE</span>` +
        `<span class="legend-item"><kbd>${formatKeyCode(kb.jump)}</kbd> JUMP</span>` +
        `<span class="legend-item"><kbd>${formatKeyCode(kb.attack)}</kbd>/<kbd>LMB</kbd> ATK (CHG)</span>` +
        `<span class="legend-item"><kbd>${formatKeyCode(kb.special)}</kbd>/<kbd>RMB</kbd> SPEC</span>` +
        `<span class="legend-item"><kbd>SHIFT</kbd>/<kbd>C</kbd> ROLL</span>` +
        `<span class="legend-item"><kbd>${formatKeyCode(kb.ultimate)}</kbd>/<kbd>M3</kbd> ULT</span>` +
        `<span class="legend-item"><kbd>${formatKeyCode(kb.swap)}</kbd>/<kbd>TAB</kbd> SWAP</span>` +
        `<span class="legend-item"><kbd>MOUSE</kbd>/<kbd>RS</kbd> AIM</span>` +
        `</span>` +
        `<span class="legend-row gamepad-legend">` +
        `<span class="legend-item">🎮 XBOX: <kbd>A</kbd> JUMP</span>` +
        `<span class="legend-item"><kbd>X</kbd> ATK (HOLD: CHARGE)</span>` +
        `<span class="legend-item"><kbd>B</kbd> SPECIAL</span>` +
        `<span class="legend-item"><kbd>LT</kbd> ROLL</span>` +
        `<span class="legend-item"><kbd>Y</kbd> ULT</span>` +
        `<span class="legend-item"><kbd>LB</kbd>/<kbd>RB</kbd> SWAP</span>` +
        `<span class="legend-item"><kbd>RS</kbd> AIM</span>` +
        `</span>`;
    }
  }

  const pauseHint = document.getElementById('pause-controls-hint');
  if (pauseHint) {
    if (activeInputDevice === 'xbox') {
      pauseHint.textContent = isSwitchPad
        ? '🎮 D-Pad Navigate • A Select • B / + Resume • X Restart'
        : '🎮 D-Pad Navigate • A Select • B / Menu Resume • Y Restart';
    } else if (activeInputDevice === 'touch') {
      pauseHint.textContent = 'Tap any option to continue';
    } else {
      pauseHint.textContent = '↑↓ Navigate • Enter Select • Esc Resume';
    }
  }

  const scHint = document.getElementById('sc-footer-hint');
  if (scHint) {
    if (activeInputDevice === 'xbox') {
      scHint.textContent = isSwitchPad
        ? '🎮 D-Pad / LS Select • A Confirm • B Main Menu'
        : '🎮 D-Pad / LS Select • A Confirm • B Main Menu';
    } else if (activeInputDevice === 'touch') {
      scHint.textContent = 'Tap a button to continue';
    } else {
      scHint.textContent = '← → Select • Enter Confirm • Esc Main Menu';
    }
  }

  const spotTip = document.querySelector('#spotlight-card .spot-tip');
  if (spotTip) {
    if (activeInputDevice === 'xbox') {
      spotTip.innerHTML = isSwitchPad
        ? '⇄ Swap: <b>L</b>/<b>R</b> • ⚡ Hold <b>Y</b> for Charged Shot! • <b>X</b> Ultimate!'
        : '⇄ Swap: <b>LB</b>/<b>RB</b> • ⚡ Hold <b>X</b> for Charged Shot! • <b>Y</b> Ultimate!';
    } else if (activeInputDevice === 'touch') {
      spotTip.innerHTML = '⇄ Tap <b>⇄</b> to swap • ⚡ Hold <b>⚔️</b> for Charged Shot! • <b>🔥</b> Ultimate!';
    } else {
      spotTip.innerHTML = `⇄ Swap: <b>${formatKeyCode(kb.swap)}</b>/<b>Tab</b>/<b>1–6</b> • ⚡ Hold <b>${formatKeyCode(kb.attack)}</b>/<b>LMB</b> for Charged Shot • <b>RMB</b> Special • <b>${formatKeyCode(kb.ultimate)}</b>/<b>M3</b> Ultimate!`;
    }
  }

  updateJukeboxHints(activeInputDevice);
}

function applyInputDeviceUI(device) {
  const next = device === 'xbox' || device === 'touch' ? device : 'keyboard';
  activeInputDevice = next;
  document.body.dataset.input = next;
  updateDynamicInputPrompts();
}

/* =========================================================================
   HUD RENDERING: REACTIVE PORTRAIT (#14), ULTIMATE (#3), COLLECTIBLES (#4),
   P2 CO-OP PILL (#2), TAG-TEAM SWAP STRIP
   ========================================================================= */
let lastTagStripHeroId = null;
let lastTagStripPortraitsReady = false;
let lastHudAvatarSig = '';
let lastHudMood = 'normal';
let lastStyleRankId = '';
let lastStyleRankIdx = -1;
let styleRankPopTimer = null;
let lastPrecisionAimActive = false;

function syncPrecisionAimCursor() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const active =
    engineState.gameState === 'playing' &&
    Boolean(cachedSave.settings?.precisionAim) &&
    !isAnyModalOpen();
  canvas.classList.toggle('precision-aim-active', active);
  if (!active && lastPrecisionAimActive) {
    setMouseAim(0, 0, false);
  }
  lastPrecisionAimActive = active;
}

const STYLE_TIER_CLASSES = STYLE_RANKS.map(r => `tier-${r.id}`);

function formatStyleMult(mult) {
  const n = Number(mult);
  if (!Number.isFinite(n) || n <= 1) return '1.0×';
  if (Math.abs(n - Math.round(n)) < 0.001) return `${Math.round(n)}.0×`;
  return `${n.toFixed(2).replace(/0$/, '')}×`;
}

function resolveStyleTier(rankId) {
  if (!rankId) return null;
  return STYLE_RANKS.find(r => r.id === rankId) || null;
}

function updateStyleRankHUD(styleSnap) {
  const badgeEl = document.getElementById('hud-style-rank');
  if (!badgeEl) return;

  const inActiveRun = engineState.gameState === 'playing' || engineState.gameState === 'paused';
  const rankId = inActiveRun && styleSnap && styleSnap.rank ? String(styleSnap.rank) : '';

  if (!rankId) {
    if (!badgeEl.classList.contains('hidden')) {
      badgeEl.classList.add('hidden');
      badgeEl.classList.remove('rank-pop', ...STYLE_TIER_CLASSES);
    }
    lastStyleRankId = '';
    lastStyleRankIdx = -1;
    return;
  }

  const rankIdx = STYLE_RANKS.findIndex(r => r.id === rankId);
  const tier =
    (rankIdx >= 0 ? STYLE_RANKS[rankIdx] : null) || {
      id: rankId,
      minPts: 10,
      label: styleSnap.label || 'DOING GREAT',
      mult: styleSnap.mult || 1.0,
      color: styleSnap.color || '#94a3b8'
    };

  const color = styleSnap.color || tier.color || '#facc15';
  const label = styleSnap.label || tier.label || 'DOING GREAT';
  const mult = styleSnap.mult != null ? styleSnap.mult : tier.mult;

  const letterEl = document.getElementById('hud-style-letter');
  const mottoEl = document.getElementById('hud-style-motto');
  const multEl = document.getElementById('hud-style-mult');
  const fillEl = document.getElementById('hud-style-fill');

  badgeEl.classList.remove('hidden');
  badgeEl.style.setProperty('--style-color', color);

  const climbed = rankIdx > lastStyleRankIdx || (rankId !== lastStyleRankId && Boolean(styleSnap.flash));
  if (rankId !== lastStyleRankId) {
    badgeEl.classList.remove(...STYLE_TIER_CLASSES);
    badgeEl.classList.add(`tier-${rankId}`);
    if (letterEl) letterEl.textContent = rankId;
    if (mottoEl) mottoEl.textContent = label;
    if (multEl) multEl.textContent = formatStyleMult(mult);
  } else {
    if (mottoEl && mottoEl.textContent !== label) mottoEl.textContent = label;
    const multText = formatStyleMult(mult);
    if (multEl && multEl.textContent !== multText) multEl.textContent = multText;
  }

  if (climbed) {
    badgeEl.classList.remove('rank-pop');
    void badgeEl.offsetWidth;
    badgeEl.classList.add('rank-pop');
    clearTimeout(styleRankPopTimer);
    styleRankPopTimer = setTimeout(() => {
      badgeEl.classList.remove('rank-pop');
    }, 420);
  }

  lastStyleRankId = rankId;
  lastStyleRankIdx = rankIdx;

  if (fillEl) {
    let pctVal = 100;
    const rawPct = Number(styleSnap.pct);
    const pts = Number(styleSnap.pts);
    if (Number.isFinite(rawPct)) {
      pctVal = Math.max(0, Math.min(100, rawPct));
    } else if (Number.isFinite(pts)) {
      const nextMin = rankIdx >= 0 && rankIdx + 1 < STYLE_RANKS.length ? STYLE_RANKS[rankIdx + 1].minPts : null;
      pctVal = nextMin != null ? Math.max(0, Math.min(100, ((pts - tier.minPts) / Math.max(1, nextMin - tier.minPts)) * 100)) : 100;
    }
    fillEl.style.width = `${Math.max(4, Math.min(100, pctVal))}%`;
  }
}

function renderHudTagStrip() {
  const strip = document.getElementById('hud-tag-strip');
  const swapTouch = document.getElementById('t-swap');
  const activeId = engineState.selectedHeroId;
  const portraitsReady = HEROES.some(h => hasLoadedHeroArt(h.id));

  // Update corner touch swap icon with next hero preview
  if (swapTouch) {
    const curIdx = Math.max(0, HEROES.findIndex(h => h.id === activeId));
    const nextHero = HEROES[(curIdx + 1) % HEROES.length];
    const nextPortrait = getHeroPortrait(nextHero.id);
    swapTouch.title = `Swap to ${nextHero.name} (${getSwapBadgeText()})`;
    swapTouch.innerHTML = `${nextPortrait ? `<img class="t-swap-next-img" src="${nextPortrait}" alt="${nextHero.name}" />` : ''}<span class="t-swap-glyph">⇄</span>`;
  }

  if (!strip) return;
  if (lastTagStripHeroId === activeId && lastTagStripPortraitsReady === portraitsReady && strip.childElementCount > 0) {
    return;
  }
  lastTagStripHeroId = activeId;
  lastTagStripPortraitsReady = portraitsReady;

  const buttonsHtml = HEROES.map((h, i) => {
    const portrait = getHeroPortrait(h.id);
    const isAct = h.id === activeId;
    return `
      <button
        type="button"
        class="tag-mini-btn ${isAct ? 'active' : ''}"
        data-swap-hero="${h.id}"
        style="--hero-color:${h.color};"
        title="Tag In ${h.name} (${i + 1}) — ${h.ability}"
        aria-label="Swap to ${h.name}"
      >${portrait ? `<img src="${portrait}" alt="${h.name}" />` : h.icon}</button>
    `;
  }).join('');

  strip.innerHTML = `${buttonsHtml}<button type="button" class="tag-cycle-btn" id="btn-hud-tag-next" title="Next Hero">${getSwapBadgeText()}</button>`;

  strip.querySelectorAll('.tag-mini-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.currentTarget.blur();
      swapHero(btn.dataset.swapHero);
    });
  });
  const cycleBtn = document.getElementById('btn-hud-tag-next');
  if (cycleBtn) {
    cycleBtn.addEventListener('click', e => {
      e.currentTarget.blur();
      swapHero(1);
    });
  }
}

function updateHUD() {
  const snap = typeof getHudSnapshot === 'function' ? getHudSnapshot() : null;
  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx] || LEVEL_CONFIGS[0];
  const heroId = snap?.heroId || engineState.selectedHeroId;
  const hero = getHeroById(heroId);
  const skin = getHeroSkin(hero.id, cachedSave);
  const portrait = getHeroPortrait(hero.id);

  // Reactive Hero Portrait (#14)
  const avatarEl = document.getElementById('hud-hero-avatar');
  if (avatarEl) {
    const avatarSig = `${hero.id}|${skin?.id || 'default'}|${Boolean(portrait)}`;
    if (avatarSig !== lastHudAvatarSig) {
      lastHudAvatarSig = avatarSig;
      avatarEl.style.setProperty('--hero-color', hero.color);
      const filterStyle = skin?.filter ? ` style="filter:${skin.filter};"` : '';
      avatarEl.innerHTML = portrait
        ? `<img src="${portrait}" alt="${hero.name}"${filterStyle} />`
        : hero.icon;
    }
    const mood = snap?.mood || 'normal';
    if (mood !== lastHudMood) {
      avatarEl.classList.remove('mood-normal', 'mood-combo', 'mood-hurt', 'mood-overdrive', 'mood-lowhp');
      avatarEl.classList.add(`mood-${mood}`);
      lastHudMood = mood;
    }
  }

  const heroEl = document.getElementById('hud-hero');
  const heroLvEl = document.getElementById('hud-hero-lv');
  const hpFill = document.getElementById('hp-fill');
  const hpText = document.getElementById('hp-text');
  const odFill = document.getElementById('od-fill');
  const stageEl = document.getElementById('hud-stage');
  const scoreEl = document.getElementById('hud-score');
  const collectEl = document.getElementById('hud-collectibles');
  const ultBtn = document.getElementById('btn-hud-ult');
  const touchUlt = document.getElementById('t-ult');
  const p2Pill = document.getElementById('hud-p2-pill');

  const hpVal = snap ? snap.hp : player.hp;
  const maxHpVal = Math.max(1, snap ? snap.maxHp : player.maxHp);
  const odVal = snap ? snap.od : player.odActive ? 100 : player.od;
  const ultReady = Boolean(snap ? snap.ultReady : player.od >= 100 && !player.odActive);
  const mode = snap?.mode || 'campaign';

  if (heroEl) heroEl.textContent = `${hero.name.toUpperCase()}`;
  if (heroLvEl) {
    const mastery = snap?.heroMastery || getHeroMastery(hero.id, cachedSave);
    if (mastery) {
      const maxLv = mastery.maxLevel || HERO_MASTERY_XP.length || 10;
      heroLvEl.textContent = mastery.isMax ? `★ LV ${maxLv}` : `LV ${mastery.level}`;
      heroLvEl.classList.toggle('is-max', Boolean(mastery.isMax));
      heroLvEl.classList.toggle('passive-on', Boolean(mastery.passiveUnlocked));
      const p = mastery.passive || HERO_PASSIVES[hero.id];
      heroLvEl.title = p
        ? `${hero.name} Mastery Lv ${mastery.level}/${maxLv} — ${p.icon} ${p.name} (${mastery.passiveUnlocked ? 'ACTIVE' : 'Unlocks Lv 5'})`
        : `${hero.name} Mastery Lv ${mastery.level}/${maxLv}`;
    }
  }
  const shieldPip = document.getElementById('hud-shield-pip');
  if (shieldPip) {
    const shieldHits = Math.max(0, Number(snap?.activeShieldHits) || 0);
    shieldPip.classList.toggle('hidden', shieldHits <= 0);
    if (shieldHits > 0) {
      shieldPip.textContent = shieldHits > 1 ? `🛡️×${shieldHits}` : '🛡️';
      shieldPip.title = `Active Barrier Shield (${shieldHits} hit${shieldHits > 1 ? 's' : ''})`;
    }
  }
  if (hpFill) hpFill.style.width = `${Math.max(0, Math.min(100, (hpVal / maxHpVal) * 100))}%`;
  if (hpText) hpText.textContent = `${Math.ceil(Math.max(0, hpVal))}`;
  if (odFill) odFill.style.width = `${Math.max(0, Math.min(100, odVal))}%`;

  if (ultBtn) {
    ultBtn.classList.toggle('ready', ultReady);
    ultBtn.disabled = !ultReady;
  }
  if (touchUlt) {
    touchUlt.classList.toggle('hidden', !ultReady);
  }

  if (stageEl) {
    const baseText = snap?.stageText || `SAGA ${cfg.saga} • LV ${cfg.lv}/20`;
    stageEl.textContent = snap?.dailyTitle ? `📅 ${baseText}` : baseText;
    if (snap?.dailyTitle) stageEl.title = `Daily Dispatch: ${snap.dailyTitle}`;
    else if (Array.isArray(snap?.activeMutators) && snap.activeMutators.length) {
      stageEl.title = `Mutators: ${snap.activeMutators.join(', ')}`;
    } else {
      stageEl.title = '';
    }
  }
  if (scoreEl) {
    const streakCount = Math.max(0, Number(snap?.streakCount ?? (typeof getStageStreak === 'function' ? getStageStreak() : 0)) || 0);
    scoreEl.textContent = streakCount >= 2 ? `SCORE ${snap ? snap.score : engineState.score} • 🔥${streakCount}` : `SCORE ${snap ? snap.score : engineState.score}`;
  }

  // Hidden Collectibles Counter (#4)
  if (collectEl) {
    const showCollect = mode === 'campaign';
    collectEl.classList.toggle('hidden', !showCollect);
    if (showCollect) {
      const found = snap?.collectiblesFound ?? 0;
      collectEl.textContent = `🦴 ${found}/3`;
      collectEl.classList.toggle('all-found', found >= 3);
    }
  }

  // 2P Co-Op HUD Pill (#2 + Wave 7 Bubble Rescue)
  if (p2Pill) {
    const p2 = snap?.p2;
    const p2Active = Boolean(p2 && p2.active);
    p2Pill.classList.toggle('hidden', !p2Active);
    if (p2Active) {
      const p2Hero = getHeroById(p2.heroId || cachedSave.settings?.p2HeroId || 'shep');
      const p2NameEl = document.getElementById('hud-p2-hero');
      const p2Fill = document.getElementById('p2-hp-fill');
      const p2Txt = document.getElementById('p2-hp-text');
      const p2RescueBtn = document.getElementById('btn-p2-rescue');
      const p2Max = Math.max(1, p2.maxHp || 100);
      const p2Hp = Math.max(0, p2.hp || 0);
      p2Pill.classList.toggle('downed', Boolean(p2.downed));
      if (p2NameEl) p2NameEl.textContent = `${p2Hero.icon} ${p2Hero.name.toUpperCase()}`;
      if (p2Fill) p2Fill.style.width = `${Math.min(100, (p2Hp / p2Max) * 100)}%`;
      if (p2Txt) p2Txt.textContent = p2.downed ? 'REVIVE!' : `${Math.ceil(p2Hp)}`;
      if (p2RescueBtn) p2RescueBtn.classList.toggle('hidden', !snap?.p2NeedsRescue);
    }
  }

  // Top-Center Mini-Objective Pill (Wave 7 Gameplay #10)
  const objEl = document.getElementById('hud-objective');
  if (objEl) {
    const mo = snap?.miniObjective;
    const showObj = Boolean(mo && !mo.completed && engineState.gameState === 'playing');
    objEl.classList.toggle('hidden', !showObj);
    if (showObj) {
      const titleEl = document.getElementById('hud-obj-title');
      const progEl = document.getElementById('hud-obj-prog');
      const timerEl = document.getElementById('hud-obj-timer');
      const barFill = document.getElementById('hud-obj-bar-fill');
      const rem = Math.max(0, Number(mo.remainingSec) || 0);
      const prog = Math.max(0, Number(mo.progress) || 0);
      const target = Math.max(1, Number(mo.target) || 1);
      if (titleEl) titleEl.textContent = String(mo.title || 'BONUS OBJECTIVE').toUpperCase();
      if (progEl) progEl.textContent = `${prog}/${target}`;
      if (timerEl) {
        timerEl.textContent = `${rem.toFixed(1)}s`;
        timerEl.classList.toggle('urgent', rem <= 3.0);
      }
      if (barFill) barFill.style.width = `${Math.max(0, Math.min(100, (prog / target) * 100))}%`;
    }
  }

  // Wave 8 Dynamic Set-Piece Warning Banner
  const spBannerEl = document.getElementById('hud-setpiece-banner');
  if (spBannerEl) {
    const sp = snap?.setPieceBanner;
    const showSp = Boolean(sp && sp.title && engineState.gameState === 'playing');
    spBannerEl.classList.toggle('hidden', !showSp);
    if (showSp) {
      const kind = String(sp.kind || '');
      if (spBannerEl.dataset.kind !== kind) spBannerEl.dataset.kind = kind;
      const nextTitle = String(sp.title);
      if (spBannerEl.textContent !== nextTitle) spBannerEl.textContent = nextTitle;
    } else if (spBannerEl.dataset.kind) {
      delete spBannerEl.dataset.kind;
    }
  }

  // Wave 8 Mobile Dodge Button readiness visual
  const touchDodgeEl = document.getElementById('t-dodge');
  if (touchDodgeEl) {
    const dodgeReady = snap?.dodgeReady !== false;
    touchDodgeEl.style.opacity = dodgeReady ? '' : '0.45';
    touchDodgeEl.classList.toggle('cooldown', !dodgeReady);
  }

  syncPrecisionAimCursor();
  renderHudTagStrip();
  const swapCooling = (snap?.swapCooldown || 0) > 0;
  document.getElementById('hud-tag-strip')?.classList.toggle('swap-cooling', swapCooling);
  document.getElementById('t-swap')?.classList.toggle('swap-cooling', swapCooling);
  updateStyleRankHUD(snap?.style || null);
}

/* =========================================================================
   SAVE STATUS, MODE BUTTONS (#12) & UPGRADE BENCH BUTTON (#9)
   ========================================================================= */
function updateSaveUI() {
  const save = refreshCachedSave();
  const totalStars = getTotalStars(save);
  const availStars = getAvailableStars(save);
  const totalCollect = getTotalCollectibles(save);
  const statusEl = document.getElementById('save-progress-status');
  const contBtn = document.getElementById('btn-continue-game');
  const resetBtn = document.getElementById('btn-reset-save');
  const missionsBtn = document.getElementById('btn-open-missions');
  const upgradesBtn = document.getElementById('btn-open-upgrades');
  const pauseUpgradesBtn = document.getElementById('btn-pause-upgrades');
  const bossRushBtn = document.getElementById('btn-boss-rush');
  const endlessBtn = document.getElementById('btn-endless');
  const profileBtn = document.getElementById('btn-open-profiles');
  const trophiesBtn = document.getElementById('btn-open-trophies');
  const comicsBtn = document.getElementById('btn-open-comics');

  const hasProgress = save.highestLevel > 1 || save.bestScore > 0 || save.completedGame || totalStars > 0;
  const modesUnlocked = Boolean(save.completedGame || save.settings?.unlockAll);
  const exMode = Boolean(save.settings?.exBossMode);
  const exCrowns = typeof getExBossClearCount === 'function' ? getExBossClearCount(save) : 0;
  const totalRescues = Math.max(0, Number(save.totalRescues) || 0);
  const earnedTrophies = Object.keys(save.achievements || {}).filter(id =>
    ACHIEVEMENTS.some(a => a.id === id)
  ).length;

  if (comicsBtn) {
    const bonusIds = Object.keys(BONUS_COMICS || {});
    const unlockedBonusCount = bonusIds.filter(id => isBonusComicUnlocked(id, save)).length;
    comicsBtn.classList.toggle('has-bonus-comics', unlockedBonusCount > 0);
    if (unlockedBonusCount > 0) {
      comicsBtn.innerHTML = `📖 Comics <span class="comics-bonus-badge">🦴 ${unlockedBonusCount}/${bonusIds.length}</span>`;
      comicsBtn.title = `Read Issues #1–#5 + ${unlockedBonusCount}/${bonusIds.length} unlocked Bonus Mini-Comics!`;
    } else {
      comicsBtn.textContent = '📖 Comics';
      comicsBtn.title = 'Read Issues #1–#5 (Collect Golden Bones to unlock 3 Bonus Mini-Comics!)';
    }
  }

  if (profileBtn) {
    const activeId = getActiveProfileId();
    const meta = getProfileMeta(activeId) || FAMILY_PROFILES[0];
    const pName = meta.name || meta.displayName || meta.defaultName || activeId;
    profileBtn.style.setProperty('--profile-color', meta.color || '#38bdf8');
    profileBtn.textContent = `${meta.icon || '🛡️'} ${pName} ▾`;
  }
  if (trophiesBtn) {
    trophiesBtn.textContent = `🏆 Trophies ${earnedTrophies}/${ACHIEVEMENTS.length}`;
  }

  if (missionsBtn) {
    const campaignStars = typeof getCampaignStars === 'function' ? getCampaignStars(save) : totalStars;
    missionsBtn.textContent = `🗺️ Missions (★ ${campaignStars}/60)`;
    missionsBtn.title = `20-Level Campaign Map (${campaignStars}/60 Campaign Stars • ${totalStars} Total Stars)`;
  }

  // Wave 7 Notification Badges, Daily Dispatch & Family Rivalry Banner
  const notifs = typeof getMenuNotificationCounts === 'function'
    ? getMenuNotificationCounts(save)
    : { affordableUpgrades: 0, affordableCharms: 0, claimableQuests: 0, dailyAvailable: false };

  const dailyBtn = document.getElementById('btn-daily-dispatch');
  const dailyDot = document.getElementById('daily-dot');
  const dailyChallenge = typeof getDailyDispatchChallenge === 'function' ? getDailyDispatchChallenge() : null;
  if (dailyBtn && dailyChallenge) {
    const done = Boolean(dailyChallenge.completed);
    dailyBtn.classList.toggle('is-done', done);
    dailyBtn.classList.toggle('is-available', !done);
    dailyBtn.title = done
      ? `Daily Dispatch Complete: ${dailyChallenge.title} — Come back tomorrow!`
      : `Daily Dispatch: ${dailyChallenge.title} — ${dailyChallenge.desc} (+${dailyChallenge.rewardStars || 2}★ +${dailyChallenge.rewardXp || 180} XP)`;
  }
  if (dailyDot) {
    dailyDot.classList.toggle('hidden', !notifs.dailyAvailable);
  }

  const upgNotifCount = (notifs.affordableUpgrades || 0) + (notifs.affordableCharms || 0);
  if (upgradesBtn) {
    const baseText = availStars > 0 ? `⚡ Upgrades (★ ${availStars})` : '⚡ Upgrades';
    upgradesBtn.innerHTML = upgNotifCount > 0
      ? `${baseText} <span class="nav-notif-badge" title="${upgNotifCount} affordable upgrade(s)/charm(s)">${upgNotifCount}</span>`
      : baseText;
  }
  if (pauseUpgradesBtn) {
    pauseUpgradesBtn.textContent = availStars > 0 ? `⚡ Family Upgrade Bench (★ ${availStars})` : '⚡ Family Upgrade Bench';
  }

  const journalBtn = document.getElementById('btn-open-journal');
  if (journalBtn) {
    const qCount = notifs.claimableQuests || 0;
    journalBtn.innerHTML = qCount > 0
      ? `📓 Journal <span class="nav-notif-badge is-quest" title="${qCount} claimable bounty reward(s)">${qCount}</span>`
      : '📓 Journal';
  }

  renderRivalryBanner();

  if (bossRushBtn) {
    bossRushBtn.classList.toggle('locked', !modesUnlocked);
    bossRushBtn.classList.toggle('ex-active', modesUnlocked && exMode);
    if (!modesUnlocked) {
      bossRushBtn.textContent = '🔒 Boss Rush';
    } else if (exMode) {
      bossRushBtn.innerHTML = '👑 <span class="ex-inline-tag">EX</span> Boss Rush';
    } else {
      bossRushBtn.textContent = '👑 Boss Rush';
    }
    bossRushBtn.title = !modesUnlocked
      ? 'Locked — clear Level 20 (or enable Family Mode in Settings) to unlock Boss Rush!'
      : exMode
      ? `EX Boss Rush Mode ON — Phase 2 Enraged Bosses (+20% HP)!${save.bossRushBestTime != null ? ` Best Time: ${formatTime(save.bossRushBestTime)}` : ''}`
      : save.bossRushBestTime != null
      ? `Boss Rush — Best Time: ${formatTime(save.bossRushBestTime)}`
      : 'Fight all 4 Saga Bosses back-to-back on one health pool!';
  }

  if (endlessBtn) {
    endlessBtn.classList.toggle('locked', !modesUnlocked);
    endlessBtn.textContent = modesUnlocked ? '♾️ Endless' : '🔒 Endless';
    endlessBtn.title = !modesUnlocked
      ? 'Locked — clear Level 20 (or enable Family Mode in Settings) to unlock Endless Survival!'
      : save.endlessBestWave > 0
      ? `Endless Survival — Best Wave ${save.endlessBestWave} • Best Score ${save.endlessBestScore || 0}`
      : 'Survive endless escalating waves on Maple Street!';
  }

  if (statusEl) {
    const diff = DIFFICULTY_MODES[save.settings?.difficulty || 'family'] || DIFFICULTY_MODES.family;
    const unlockedTag = save.settings?.unlockAll ? '🔓 Family Mode' : `Lv ${save.highestLevel}/20`;
    const rescueTag = totalRescues > 0 ? ` • 🧑‍🤝‍🧑 ${totalRescues}` : '';
    const exTag = exMode ? ` • 🔥 EX ON (${exCrowns}/4)` : exCrowns > 0 ? ` • 👑 EX ${exCrowns}/4` : '';
    statusEl.textContent = hasProgress
      ? `💾 ${unlockedTag} • ★ ${totalStars}/60 • 🦴 ${totalCollect}/60${rescueTag}${exTag} • ${diff.icon} ${diff.name}${save.settings?.coopEnabled ? ' • 👥 2P' : ''}${save.completedGame ? ' • 🏆 Complete!' : ''}`
      : `💾 ${diff.icon} ${diff.name}${exMode ? ' • 🔥 EX Bosses' : ''}${save.settings?.coopEnabled ? ' • 👥 2P Co-Op' : ''} • Progress & stars save automatically.`;
  }
  if (contBtn) {
    contBtn.classList.toggle('hidden', !hasProgress);
    if (hasProgress) {
      contBtn.textContent = `▶ CONTINUE LV ${save.lastLevel}`;
    }
  }
  if (resetBtn) {
    resetBtn.classList.toggle('hidden', !hasProgress);
  }
}

/* =========================================================================
   FAMILY RIVALRY NEWSPAPER BANNER (Wave 7 Loops #2)
   ========================================================================= */
function renderRivalryBanner() {
  const banner = document.getElementById('rivalry-banner');
  const headlineEl = document.getElementById('rivalry-headline');
  if (!banner || !headlineEl) return;

  const list = typeof getPendingRivalries === 'function' ? getPendingRivalries() : [];
  currentRivalryEntry = list[0] || null;
  if (!currentRivalryEntry) {
    banner.classList.add('hidden');
    return;
  }

  headlineEl.textContent = String(currentRivalryEntry.headline || '').toUpperCase();
  banner.classList.remove('hidden');
}

/* =========================================================================
   STAR-POWERED FAMILY UPGRADE BENCH MODAL (#9 + Wave 7 Economy Hub)
   ========================================================================= */
let upgradesFocusIdx = 0;

function formatBadgeUnlockHint(badge) {
  if (!badge) return 'Locked';
  switch (badge.unlockType) {
    case 'default': return 'Unlocked by default';
    case 'stars': return `Earn ${badge.unlockVal} Total Stars`;
    case 'parries': return `Land ${badge.unlockVal} Perfect Parries`;
    case 'level': return `Clear Level ${badge.unlockVal}`;
    case 'bones': return `Find ${badge.unlockVal} Golden Bones`;
    case 'rescues': return `Rescue ${badge.unlockVal} Neighbors`;
    case 'minibosses': return `Defeat ${badge.unlockVal} Mini-Bosses`;
    case 'exboss': return `Clear ${badge.unlockVal} EX Boss`;
    case 'srank': return `Reach S-Rank ${badge.unlockVal}x`;
    case 'bestiary': return `Discover ${badge.unlockVal} Bestiary entries`;
    default: return 'Keep playing to unlock';
  }
}

function setUpgradeTab(tab) {
  activeUpgradeTab = ['stars', 'charms', 'badges', 'camp'].includes(tab) ? tab : 'stars';
  upgradesFocusIdx = 0;
  renderUpgradesModal();
  if (activeInputDevice === 'xbox') applyUpgradesFocus();
}

function renderUpgradesModal() {
  const save = refreshCachedSave();
  const totalStars = getTotalStars(save);
  const availStars = getAvailableStars(save);
  const spentStars = getSpentStars(save);
  const campaignStars = typeof getCampaignStars === 'function' ? getCampaignStars(save) : 0;
  const trophyStars = Object.keys(save.achievements || {}).length;
  const exStars = (typeof getExBossClearCount === 'function' ? getExBossClearCount(save) : 0) * 3;
  const questStars = Object.keys(save.claimedQuests || {}).length;
  const diffBossStars = Object.keys(save.diffBossStars || {}).length;
  const bossRushStars = Math.max(0, Number(save.bossRushBonusStars) || 0);
  const dailyStars = Math.max(0, Number(save.dailyBonusStars) || 0);
  const endlessStars = Math.max(0, Number(save.endlessBonusStars) || 0);
  const availBones = typeof getAvailableBones === 'function' ? getAvailableBones(save) : 0;
  const totalBones = getTotalCollectibles(save);
  const upgradesState = save.upgrades || {};

  const availPill = document.getElementById('upgrades-star-avail');
  const bonesPill = document.getElementById('upgrades-bones-avail');
  const tabsEl = document.getElementById('upgrades-tabs');
  const subbar = document.getElementById('upgrades-subbar');
  const grid = document.getElementById('upgrades-grid');

  if (availPill) {
    availPill.textContent = `★ ${availStars} available (${totalStars} earned)`;
  }
  if (bonesPill) {
    bonesPill.textContent = `🦴 ${availBones} / ${totalBones} bones`;
    bonesPill.classList.toggle('hidden', activeUpgradeTab !== 'charms');
  }
  if (tabsEl) {
    tabsEl.querySelectorAll('[data-upg-tab]').forEach(btn => {
      const active = btn.dataset.upgTab === activeUpgradeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }
  if (!grid) return;

  grid.classList.remove('is-camp-view', 'is-badges-view');

  if (activeUpgradeTab === 'stars') {
    const breakdownParts = [
      `Campaign ${campaignStars}`,
      `Trophies ${trophyStars}`,
      `EX ${exStars}`,
      `Bounties ${questStars}`
    ];
    if (diffBossStars > 0) breakdownParts.push(`Boss Diff ${diffBossStars}`);
    if (bossRushStars > 0) breakdownParts.push(`Boss Rush ${bossRushStars}`);
    if (dailyStars > 0) breakdownParts.push(`Daily ${dailyStars}`);
    if (endlessStars > 0) breakdownParts.push(`Endless ${endlessStars}`);

    if (subbar) {
      subbar.innerHTML = `
        <div class="upg-breakdown-strip">
          <span class="upg-breakdown-label">⭐ EARNED BREAKDOWN:</span>
          <span class="upg-breakdown-items">${breakdownParts.join(' • ')}</span>
        </div>
        <button type="button" class="btn upg-refund-btn" id="btn-refund-stars" ${spentStars <= 0 ? 'disabled' : ''} title="Free respec: refund all spent Stars to rebuild your squad">
          ↺ Refund All Stars${spentStars > 0 ? ` (+${spentStars}★)` : ''}
        </button>
      `;
      subbar.querySelector('#btn-refund-stars')?.addEventListener('click', () => {
        if (spentStars <= 0) return;
        const nextSave = refundAllUpgrades();
        refreshCachedSave(nextSave);
        applySavedUpgradesAndSettings(nextSave);
        audio.sfx('perk_pick');
        renderUpgradesModal();
        updateSaveUI();
        if (engineState.gameState === 'menu') renderSpotlight(true);
        else updateHUD();
        applyUpgradesFocus();
      });
    }

    grid.innerHTML = UPGRADES.map(upg => {
      const tier = Math.max(0, Math.min(3, Number(upgradesState[upg.id]) || 0));
      const isMaxed = tier >= 3;
      const cost = isMaxed ? 0 : upg.costs[tier];
      const canBuy = !isMaxed && availStars >= cost;
      const pipsHtml = [0, 1, 2]
        .map(i => `<span class="upgrade-pip ${i < tier ? 'lit' : ''}"></span>`)
        .join('');
      const btnClass = isMaxed ? 'is-maxed' : canBuy ? 'can-buy' : 'cant-buy';
      const btnText = isMaxed ? '✅ MAXED' : `Buy (★ ${cost})`;

      return `
        <div class="upgrade-card ${isMaxed ? 'maxed' : ''}" data-upgrade-id="${upg.id}">
          <div>
            <div class="upgrade-card-top">
              <div class="upgrade-icon">${upg.icon}</div>
              <div>
                <div class="upgrade-title">${upg.name}</div>
                <div class="upgrade-perk">${upg.perTierLabel}</div>
              </div>
            </div>
            <p class="upgrade-desc" style="margin-top:8px;">${upg.desc}</p>
          </div>
          <div class="upgrade-footer">
            <div class="upgrade-pips" aria-label="Tier ${tier} of 3">
              ${pipsHtml}
              <span class="upgrade-tier-text">T${tier}/3</span>
            </div>
            <button
              type="button"
              class="upgrade-buy-btn ${btnClass}"
              data-buy-upgrade="${upg.id}"
              ${isMaxed ? 'disabled' : ''}
            >${btnText}</button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-buy-upgrade]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyUpgrade;
        const curSave = refreshCachedSave();
        const upg = UPGRADES.find(u => u.id === id);
        if (!upg) return;
        const tier = Math.max(0, Math.min(3, Number(curSave.upgrades?.[id]) || 0));
        if (tier >= 3) return;
        const cost = upg.costs[tier];
        if (getAvailableStars(curSave) < cost) {
          audio.sfx('hit');
          return;
        }
        const nextSave = saveProgress({
          upgrades: { ...(curSave.upgrades || {}), [id]: tier + 1 }
        });
        refreshCachedSave(nextSave);
        audio.sfx('buy');
        applySavedUpgradesAndSettings(nextSave);
        triggerUiAchievement('upgrader');
        renderUpgradesModal();
        updateSaveUI();
        if (engineState.gameState === 'menu') renderSpotlight(true);
        else updateHUD();
        applyUpgradesFocus();
      });
    });
    return;
  }

  if (activeUpgradeTab === 'charms') {
    const bought = new Set(save.boughtCharms || []);
    const equipped = new Set(save.equippedCharms || []);
    if (subbar) {
      subbar.innerHTML = `
        <div class="upg-breakdown-strip">
          <span class="upg-breakdown-label">🦴 DOGGY TREAT SHOP:</span>
          <span class="upg-breakdown-items">Spend found Golden Bones • Equip up to <strong>${equipped.size} / 3</strong> active charms!</span>
        </div>
        <span class="upg-slot-pill">🦴 ${availBones} Bones Ready</span>
      `;
    }
    grid.innerHTML = BONE_CHARMS.map(ch => {
      const isOwned = bought.has(ch.id);
      const isEq = equipped.has(ch.id);
      const canBuy = !isOwned && availBones >= ch.cost;
      return `
        <div class="upgrade-card charm-card ${isEq ? 'is-equipped' : isOwned ? 'is-owned' : ''}" data-charm-id="${ch.id}">
          <div>
            <div class="upgrade-card-top">
              <div class="upgrade-icon">${ch.icon}</div>
              <div>
                <div class="upgrade-title">${escHtml(ch.name)}</div>
                <div class="upgrade-perk">${isEq ? '✅ EQUIPPED' : isOwned ? 'OWNED' : `🦴 ${ch.cost} Bones`}</div>
              </div>
            </div>
            <p class="upgrade-desc" style="margin-top:8px;">${escHtml(ch.desc)}</p>
          </div>
          <div class="upgrade-footer">
            <span class="upgrade-tier-text">${isOwned ? (isEq ? 'ACTIVE SLOT' : 'IN PACK') : 'TREAT SHOP'}</span>
            ${isOwned
              ? `<button type="button" class="upgrade-buy-btn ${isEq ? 'is-unequip' : 'can-buy'}" data-toggle-charm="${ch.id}">${isEq ? 'Unequip' : 'Equip'}</button>`
              : `<button type="button" class="upgrade-buy-btn ${canBuy ? 'can-buy' : 'cant-buy'}" data-buy-charm="${ch.id}">Buy (🦴 ${ch.cost})</button>`}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-buy-charm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = buyBoneCharm(btn.dataset.buyCharm);
        if (!res.ok) {
          audio.sfx('hit');
          return;
        }
        refreshCachedSave(res.save);
        audio.sfx('buy');
        applySavedUpgradesAndSettings(res.save);
        renderUpgradesModal();
        updateSaveUI();
        applyUpgradesFocus();
      });
    });
    grid.querySelectorAll('[data-toggle-charm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = toggleBoneCharm(btn.dataset.toggleCharm);
        if (!res.ok) {
          audio.sfx('hit');
          return;
        }
        refreshCachedSave(res.save);
        audio.sfx('perk_pick');
        applySavedUpgradesAndSettings(res.save);
        renderUpgradesModal();
        updateSaveUI();
        applyUpgradesFocus();
      });
    });
    return;
  }

  if (activeUpgradeTab === 'badges') {
    const synced = syncBadgeUnlocks(save);
    const unlocked = new Set(synced.unlockedBadges || []);
    const equipped = new Set(save.equippedBadges || []);
    grid.classList.add('is-badges-view');

    if (subbar) {
      subbar.innerHTML = `
        <div class="upg-breakdown-strip">
          <span class="upg-breakdown-label">🎖️ HERO GEAR SLOTS:</span>
          <span class="upg-breakdown-items">Equip up to <strong>${equipped.size} / 2</strong> Comic Badges active across all 6 heroes!</span>
        </div>
        <span class="upg-slot-pill">${unlocked.size} / ${COMIC_BADGES.length} Unlocked</span>
      `;
    }
    grid.innerHTML = COMIC_BADGES.map(b => {
      const isUnlocked = unlocked.has(b.id);
      const isEq = equipped.has(b.id);
      const hint = formatBadgeUnlockHint(b);
      return `
        <div class="upgrade-card badge-card ${isEq ? 'is-equipped' : isUnlocked ? 'is-owned' : 'is-locked'}" data-badge-id="${b.id}">
          <div>
            <div class="upgrade-card-top">
              <div class="upgrade-icon">${isUnlocked ? b.icon : '🔒'}</div>
              <div>
                <div class="upgrade-title">${escHtml(b.name)}</div>
                <div class="upgrade-perk">${isEq ? '✅ EQUIPPED' : isUnlocked ? 'UNLOCKED' : escHtml(hint)}</div>
              </div>
            </div>
            <p class="upgrade-desc" style="margin-top:8px;">${escHtml(b.desc)}</p>
          </div>
          <div class="upgrade-footer">
            <span class="upgrade-tier-text">${isEq ? 'ACTIVE' : isUnlocked ? 'READY' : 'LOCKED'}</span>
            <button
              type="button"
              class="upgrade-buy-btn ${isEq ? 'is-unequip' : isUnlocked ? 'can-buy' : 'cant-buy'}"
              data-toggle-badge="${b.id}"
              ${isUnlocked ? '' : 'disabled'}
            >${isEq ? 'Unequip' : isUnlocked ? 'Equip' : '🔒 Locked'}</button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-toggle-badge]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = toggleEquipBadge(btn.dataset.toggleBadge);
        if (!res.ok) {
          audio.sfx('hit');
          return;
        }
        refreshCachedSave(res.save);
        audio.sfx('perk_pick');
        applySavedUpgradesAndSettings(res.save);
        renderUpgradesModal();
        updateSaveUI();
        applyUpgradesFocus();
      });
    });
    return;
  }

  // activeUpgradeTab === 'camp'
  const camp = getCampRescueBonuses(save);
  const rescued = Math.max(0, Number(camp.rescued) || 0);
  const maxTier = 40;
  const pct = Math.max(0, Math.min(100, Math.round((rescued / maxTier) * 100)));
  grid.classList.add('is-camp-view');

  if (subbar) {
    subbar.innerHTML = `
      <div class="camp-progress-wrap">
        <div class="camp-progress-head">
          <span>🏕️ MAPLE STREET RESCUE CAMP</span>
          <strong>${rescued} / ${maxTier} Neighbors Rescued (${pct}%)</strong>
        </div>
        <div class="camp-progress-track">
          <div class="camp-progress-fill" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }
  grid.innerHTML = CAMP_RESCUE_TIERS.map(t => {
    const unlocked = rescued >= t.count;
    return `
      <div class="upgrade-card camp-tier-card ${unlocked ? 'is-equipped' : 'is-locked'}" data-camp-tier="${t.id}">
        <div class="upgrade-card-top">
          <div class="upgrade-icon">${unlocked ? t.icon : '🔒'}</div>
          <div>
            <div class="upgrade-title">${escHtml(t.label)}</div>
            <div class="upgrade-perk">${unlocked ? '✅ ACTIVE BASE BONUS' : `Rescue ${t.count} Neighbors (${rescued}/${t.count})`}</div>
          </div>
        </div>
        <p class="upgrade-desc" style="margin-top:8px;">${escHtml(t.desc)}</p>
      </div>
    `;
  }).join('');
}

function getUpgradesNavTargets() {
  return Array.from(
    document.querySelectorAll(
      '#upgrades-tabs .tab-btn, #upgrades-subbar button:not(:disabled), #upgrades-grid .upgrade-buy-btn:not(:disabled)'
    )
  );
}

function applyUpgradesFocus() {
  const btns = getUpgradesNavTargets();
  clearGamepadFocus('#upgrades-overlay');
  if (!btns.length) return;
  upgradesFocusIdx = ((upgradesFocusIdx % btns.length) + btns.length) % btns.length;
  const el = btns[upgradesFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openUpgradesModal(initialTab = null) {
  if (initialTab && ['stars', 'charms', 'badges', 'camp'].includes(initialTab)) {
    activeUpgradeTab = initialTab;
  }
  renderUpgradesModal();
  const modal = document.getElementById('upgrades-overlay');
  if (modal) modal.classList.remove('hidden');
  upgradesFocusIdx = 0;
  if (activeInputDevice === 'xbox') applyUpgradesFocus();
  audio.sfx('page');
}

function closeUpgradesModal() {
  const modal = document.getElementById('upgrades-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#upgrades-overlay');
}

/* =========================================================================
   COMIC-COVER VICTORY & DEFEAT SCORECARD MODAL (#16)
   ========================================================================= */
let scorecardFocusIdx = 0;

function getScorecardButtons() {
  return Array.from(document.querySelectorAll('#sc-actions .sc-btn')).filter(
    b => !b.classList.contains('hidden')
  );
}

function applyScorecardFocus() {
  const btns = getScorecardButtons();
  clearGamepadFocus('#scorecard-overlay');
  if (!btns.length) return;
  scorecardFocusIdx = ((scorecardFocusIdx % btns.length) + btns.length) % btns.length;
  btns[scorecardFocusIdx].classList.add('gp-focus');
}

function closeScorecard() {
  const el = document.getElementById('scorecard-overlay');
  if (el) el.classList.add('hidden');
  clearGamepadFocus('#scorecard-overlay');
}

function openScorecard(summary = {}, isDefeat = false) {
  currentScorecardSummary = { ...summary, isDefeat };
  const save = refreshCachedSave();
  updateSaveUI();

  const overlay = document.getElementById('scorecard-overlay');
  const cover = document.getElementById('scorecard-cover');
  const issueTag = document.getElementById('sc-issue-tag');
  const diffBadge = document.getElementById('sc-diff-badge');
  const portraitEl = document.getElementById('sc-hero-portrait');
  const kickerEl = document.getElementById('sc-kicker');
  const headlineEl = document.getElementById('sc-headline');
  const subEl = document.getElementById('sc-stage-sub');
  const starsRow = document.getElementById('sc-stars-row');
  const styleGradeEl = document.getElementById('sc-style-grade');
  const exBadgeEl = document.getElementById('sc-ex-badge');
  const rescueBannerEl = document.getElementById('sc-rescue-banner');
  const recordEl = document.getElementById('sc-record-banner');
  const pbSplitEl = document.getElementById('sc-pb-split');
  const statsGrid = document.getElementById('sc-stats-grid');
  const nextBtn = document.getElementById('btn-sc-next');
  const replayBtn = document.getElementById('btn-sc-replay');

  const mode = summary.mode || 'campaign';
  const sagaObj = getSagaById(summary.saga || 1);
  const diffKey = summary.difficulty || save.settings?.difficulty || 'family';
  const diffObj = DIFFICULTY_MODES[diffKey] || DIFFICULTY_MODES.family;
  const hero = getHeroById(engineState.selectedHeroId);
  const skin = getHeroSkin(hero.id, save);
  const portrait = getHeroPortrait(hero.id);

  const isExVictory = Boolean(summary.isExBoss) && !isDefeat;

  if (cover) {
    cover.classList.toggle('is-defeat', Boolean(isDefeat));
    cover.classList.toggle('is-ex-victory', isExVictory);
    cover.style.setProperty('--saga-accent', isDefeat ? '#f43f5e' : isExVictory ? '#f59e0b' : sagaObj?.palette?.accent || '#4ade80');
  }

  if (issueTag) {
    if (mode === 'boss_rush') issueTag.textContent = 'SPECIAL EDITION • BOSS RUSH';
    else if (mode === 'endless') issueTag.textContent = 'SURVIVAL ISSUE • ENDLESS';
    else if (mode === 'custom') issueTag.textContent = 'SANDBOX EDITION • CUSTOM STAGE';
    else issueTag.textContent = `SAGA ${sagaObj.id} • LV ${summary.lv || 1}/20`;
  }

  if (diffBadge) {
    diffBadge.textContent = `${diffObj.icon} ${diffObj.name.toUpperCase()}`;
  }

  if (portraitEl) {
    const filterStyle = skin?.filter ? ` style="filter:${skin.filter};"` : '';
    portraitEl.innerHTML = portrait
      ? `<img src="${portrait}" alt="${hero.name}"${filterStyle} />`
      : hero.icon;
  }

  if (kickerEl) {
    if (mode === 'boss_rush') kickerEl.textContent = isDefeat ? 'BOSS RUSH HALTED' : 'ALL 4 BOSSES DEFEATED!';
    else if (mode === 'endless') kickerEl.textContent = 'MAPLE STREET LAST STAND';
    else if (summary.isGameWin) kickerEl.textContent = 'CAMPAIGN FINALE COMPLETE!';
    else kickerEl.textContent = isDefeat ? 'SQUAD OVERWHELMED' : 'MISSION ACCOMPLISHED!';
  }

  if (headlineEl) {
    if (mode === 'boss_rush') headlineEl.textContent = isDefeat ? 'BOSS RUSH OVER' : 'BOSS RUSH VICTORY!';
    else if (mode === 'endless') headlineEl.textContent = `WAVE ${summary.endlessWave || 1} REACHED!`;
    else if (summary.isGameWin) headlineEl.textContent = 'FAMILY SAVED!';
    else headlineEl.textContent = isDefeat ? 'MISSION FAILED' : 'STAGE CLEAR!';
  }

  if (subEl) {
    if (mode === 'boss_rush') subEl.textContent = `Hero: ${hero.name} • Clear Time ${formatTime(summary.bossRushTime ?? summary.timeSec)}`;
    else if (mode === 'endless') subEl.textContent = `Hero: ${hero.name} • Endless Maple Street Survival`;
    else if (mode === 'custom') subEl.textContent = `${summary.name || 'Custom Sandbox Stage'} • Hero: ${hero.name}`;
    else subEl.textContent = `Lv ${summary.lv || 1}: ${summary.name || getLevelConfig(summary.lv || 1).name}`;
  }

  // Animated 1–3 Star Stamps (campaign victories)
  if (starsRow) {
    const showStars = mode === 'campaign' && !isDefeat;
    starsRow.classList.toggle('hidden', !showStars);
    if (showStars) {
      const earned = Math.max(0, Math.min(3, Number(summary.stars) || 0));
      starsRow.innerHTML = [1, 2, 3]
        .map(n => `<span class="sc-star ${n <= earned ? 'lit' : ''}" data-star="${n}">★</span>`)
        .join('');
    }
  }

  // Hide live HUD Style Rank badge while scorecard is open
  updateStyleRankHUD(null);

  // Best Style Rank Stamp (#5)
  if (styleGradeEl) {
    styleGradeEl.classList.remove(...STYLE_TIER_CLASSES);
    const styleTier = resolveStyleTier(summary.maxStyleRank || summary.styleRankId);
    if (styleTier) {
      styleGradeEl.style.setProperty('--style-color', styleTier.color);
      styleGradeEl.classList.add(`tier-${styleTier.id}`);
      styleGradeEl.innerHTML = `<span class="sc-style-kicker">⚡ STYLE:</span> <span class="sc-style-rank">${escHtml(styleTier.id)}</span> <span class="sc-style-dot">•</span> <span class="sc-style-motto">${escHtml(styleTier.label)}</span>`;
      styleGradeEl.classList.remove('hidden');
    } else {
      styleGradeEl.textContent = '';
      styleGradeEl.classList.add('hidden');
    }
  }

  // EX Boss Crown Badge (#8)
  if (exBadgeEl) {
    exBadgeEl.textContent = '👑 EX BOSS CROWN EARNED!';
    exBadgeEl.classList.toggle('hidden', !isExVictory);
  }

  // Maple Street Neighbor Rescues Banner (#7)
  if (rescueBannerEl) {
    const rescuesFound = Math.max(0, Number(summary.rescuesFound) || 0);
    const rescuesTotal = Math.max(0, Number(summary.rescuesTotal) || 0);
    rescueBannerEl.classList.remove('savior', 'neutral');
    if (rescuesFound > 0) {
      rescueBannerEl.classList.add('savior');
      rescueBannerEl.textContent = `🧑‍🤝‍🧑 ${rescuesFound} Rescued • Neighborhood Savior!`;
      rescueBannerEl.classList.remove('hidden');
    } else if (mode === 'campaign' && rescuesTotal > 0) {
      rescueBannerEl.classList.add('neutral');
      rescueBannerEl.textContent = `🧑‍🤝‍🧑 0 Rescued`;
      rescueBannerEl.classList.remove('hidden');
    } else {
      rescueBannerEl.textContent = '';
      rescueBannerEl.classList.add('hidden');
    }
  }

  // Record Banner
  if (recordEl) {
    let recText = '';
    if (summary.isGameWin) {
      recText = '🏆 CAMPAIGN COMPLETE — BOSS RUSH & ENDLESS UNLOCKED!';
    } else if (mode === 'boss_rush' && !isDefeat) {
      recText = `👑 BOSS RUSH CHAMPION • TIME ${formatTime(summary.bossRushTime ?? summary.timeSec)}`;
    } else if (mode === 'endless' && (summary.endlessWave || 0) >= (save.endlessBestWave || 0) && (summary.endlessWave || 0) > 0) {
      recText = `♾️ NEW ENDLESS RECORD: WAVE ${summary.endlessWave}!`;
    } else if (mode === 'campaign' && !isDefeat && (summary.collectiblesFound || 0) >= 3) {
      recText = '🦴 ALL 3 HIDDEN FAMILY SECRETS DISCOVERED!';
    }
    recordEl.textContent = recText;
    recordEl.classList.toggle('hidden', !recText);
  }

  // Speedrun PB Split Badge (#9)
  if (pbSplitEl) {
    pbSplitEl.classList.remove('pb-good', 'pb-slow');
    if (mode === 'campaign' && !isDefeat && summary.pbDeltaSec != null && Number.isFinite(Number(summary.pbDeltaSec))) {
      const delta = Number(summary.pbDeltaSec);
      if (delta <= 0) {
        pbSplitEl.classList.add('pb-good');
        pbSplitEl.textContent =
          delta < -0.04 ? `⚡ NEW PB! ${delta.toFixed(1)}s` : `⚡ NEW PB! (${formatTime(summary.timeSec)})`;
      } else {
        pbSplitEl.classList.add('pb-slow');
        pbSplitEl.textContent = `⏱️ +${delta.toFixed(1)}s vs PB`;
      }
      pbSplitEl.classList.remove('hidden');
    } else if (mode === 'campaign' && !isDefeat && summary.isNewPb) {
      pbSplitEl.classList.add('pb-good');
      pbSplitEl.textContent = `⚡ NEW PB! (${formatTime(summary.timeSec)})`;
      pbSplitEl.classList.remove('hidden');
    } else {
      pbSplitEl.textContent = '';
      pbSplitEl.classList.add('hidden');
    }
  }

  // Stats Grid
  if (statsGrid) {
    const scoreVal = summary.levelScore ?? summary.score ?? engineState.score ?? 0;
    const clearTime = formatTime(mode === 'boss_rush' ? (summary.bossRushTime ?? summary.timeSec) : summary.timeSec);
    const maxCombo = summary.maxCombo ?? 0;
    const dmgTaken = Math.round(summary.damageTaken ?? 0);
    const fifthLabel = mode === 'endless' ? 'WAVE REACHED' : mode === 'boss_rush' ? 'BOSSES' : 'SECRETS';
    const fifthVal =
      mode === 'endless'
        ? `♾️ ${summary.endlessWave || 1}`
        : mode === 'boss_rush'
        ? (isDefeat ? 'DEFEAT' : '👑 4 / 4')
        : `🦴 ${summary.collectiblesFound ?? 0} / 3`;

    const boxes = [
      { label: 'SCORE', val: `${scoreVal}`, accent: true },
      { label: 'CLEAR TIME', val: clearTime, accent: false },
      { label: 'MAX COMBO', val: `x${maxCombo}`, accent: maxCombo >= 5 },
      { label: 'DAMAGE TAKEN', val: `${dmgTaken}`, accent: dmgTaken === 0 },
      { label: fifthLabel, val: fifthVal, accent: (summary.collectiblesFound ?? 0) >= 3 },
      { label: 'DIFFICULTY', val: `${diffObj.icon} ${diffObj.name}`, accent: false }
    ];
    statsGrid.innerHTML = boxes
      .map(
        b => `
      <div class="sc-stat-box">
        <div class="sc-stat-label">${b.label}</div>
        <div class="sc-stat-val ${b.accent ? 'accent' : ''}">${b.val}</div>
      </div>`
      )
      .join('');
  }

  // "Next Unlocks", Streak & Medal Badges Row (Wave 7 Loops #4, #6, #10)
  const nextUnlocksEl = document.getElementById('sc-next-unlocks');
  if (nextUnlocksEl) {
    const chips = [];
    const mastery = getHeroMastery(hero.id, save);
    const bonusXp = Math.max(0, Number(summary.bonusXp) || 0);
    if (bonusXp > 0) {
      chips.push(`<span class="sc-unlock-chip is-xp">⬆️ +${bonusXp} XP (${hero.name} Lv ${mastery.level}/${mastery.maxLevel || 10})</span>`);
    }
    const streakCount = Math.max(0, Number(summary.streakCount) || 0);
    if (streakCount >= 2 && !isDefeat) {
      const pctBonus = summary.streakMult != null ? Math.round((Number(summary.streakMult) - 1) * 100) : Math.min(50, streakCount * 10);
      chips.push(`<span class="sc-unlock-chip is-streak">🔥 ${streakCount}-STAGE STREAK${pctBonus > 0 ? ` +${pctBonus}%` : ''}</span>`);
    }
    if (summary.bossRushMedal) {
      const mDef = typeof summary.bossRushMedal === 'object'
        ? summary.bossRushMedal
        : BOSS_RUSH_MEDALS.find(m => m.id === summary.bossRushMedal);
      const mLabel = mDef?.label || String(summary.bossRushMedal).toUpperCase();
      const mIcon = mDef?.icon || '🏆';
      chips.push(`<span class="sc-unlock-chip is-medal">${mIcon} ${escHtml(mLabel)} MEDAL</span>`);
    }
    if (summary.dailyCompleted) {
      chips.push(`<span class="sc-unlock-chip is-daily">📅 DAILY CLEAR +${summary.dailyRewardStars || 2}★</span>`);
    }
    if (summary.diffBonusStar) {
      chips.push(`<span class="sc-unlock-chip is-diff">⭐ +1 DIFFICULTY BOSS STAR</span>`);
    }
    if (summary.rivalryHeadline) {
      chips.push(`<span class="sc-unlock-chip is-rivalry">📰 ${escHtml(summary.rivalryHeadline)}</span>`);
    }
    const notifs = typeof getMenuNotificationCounts === 'function' ? getMenuNotificationCounts(save) : null;
    if (notifs?.affordableUpgrades > 0) {
      chips.push(`<span class="sc-unlock-chip is-upg">⚡ New Upgrade Available! (${notifs.affordableUpgrades})</span>`);
    }

    const masteryBarHtml = mastery && !mastery.isMax
      ? `<div class="sc-mastery-mini">
           <span>${hero.icon} LV ${mastery.level} → ${mastery.level + 1}</span>
           <div class="sc-mastery-mini-track"><div class="sc-mastery-mini-fill" style="width:${Math.max(4, Math.min(100, Math.round(mastery.pct || 0)))}%"></div></div>
           <span>${mastery.xp}/${mastery.nextLvXp} XP</span>
         </div>`
      : '';

    if (chips.length > 0 || masteryBarHtml) {
      nextUnlocksEl.innerHTML = `${chips.length ? `<div class="sc-unlock-chips">${chips.join('')}</div>` : ''}${masteryBarHtml}`;
      nextUnlocksEl.classList.remove('hidden');
    } else {
      nextUnlocksEl.innerHTML = '';
      nextUnlocksEl.classList.add('hidden');
    }
  }

  // Action Buttons
  if (nextBtn) {
    const canAdvance = mode === 'campaign' && !isDefeat;
    nextBtn.classList.toggle('hidden', !canAdvance);
    if (canAdvance) {
      if (summary.isGameWin || summary.lv === 20) {
        nextBtn.textContent = '📖 Watch Epilogue';
      } else if (summary.isSagaEnd) {
        nextBtn.textContent = `📖 Saga ${summary.nextSaga || (summary.saga + 1)} Comic`;
      } else {
        nextBtn.textContent = `▶ Next Mission (Lv ${summary.nextLv || (summary.lv + 1)})`;
      }
    }
  }
  if (replayBtn) {
    replayBtn.textContent =
      mode === 'boss_rush'
        ? '🔄 Retry Boss Rush'
        : mode === 'endless'
        ? '🔄 Retry Endless'
        : '🔄 Replay';
  }

  if (overlay) overlay.classList.remove('hidden');
  scorecardFocusIdx = 0;
  applyScorecardFocus();
  updateDynamicInputPrompts();
}

function handleScorecardNext() {
  const s = currentScorecardSummary;
  closeScorecard();
  audio.setPaused(false);
  if (!s) {
    returnToMenu();
    return;
  }
  if (s.isGameWin || s.lv === 20) {
    openVictoryEpilogue();
  } else if (s.isSagaEnd && s.nextSaga && s.nextLv) {
    openComicTransition(s.nextSaga, s.nextLv);
  } else if (s.nextLv) {
    launchSpecificLevel(s.nextLv);
  } else {
    returnToMenu();
  }
}

function handleScorecardReplay() {
  const s = currentScorecardSummary;
  closeScorecard();
  audio.setPaused(false);
  if (!s) {
    restartCurrentLevel();
    return;
  }
  if (s.mode === 'boss_rush') {
    startBossRush();
  } else if (s.mode === 'endless') {
    startEndlessSurvival();
  } else if (s.mode === 'custom' && lastCustomLevelDef) {
    startCustomLevel(lastCustomLevelDef);
  } else if (s.lv) {
    launchSpecificLevel(s.lv);
  } else {
    restartCurrentLevel();
  }
}

/* =========================================================================
   20-LEVEL MISSION SELECT MAP MODAL
   ========================================================================= */
function getMissionBackdropUrl(bgKey) {
  const loaded = assets[bgKey];
  if (loaded?.img?.src) return loaded.img.src;
  const slot = ASSET_SLOTS.find(s => s.key === bgKey);
  return slot ? slot.path : '';
}

function setMissionsViewMode(mode) {
  missionsViewMode = mode === 'grid' ? 'grid' : 'road';
  const roadBtn = document.getElementById('btn-map-view-road');
  const gridBtn = document.getElementById('btn-map-view-grid');
  const worldmapEl = document.getElementById('missions-worldmap');
  const gridEl = document.getElementById('missions-grid');

  if (roadBtn) {
    roadBtn.classList.toggle('active', missionsViewMode === 'road');
    roadBtn.setAttribute('aria-selected', missionsViewMode === 'road' ? 'true' : 'false');
  }
  if (gridBtn) {
    gridBtn.classList.toggle('active', missionsViewMode === 'grid');
    gridBtn.setAttribute('aria-selected', missionsViewMode === 'grid' ? 'true' : 'false');
  }
  if (worldmapEl) worldmapEl.classList.toggle('hidden', missionsViewMode !== 'road');
  if (gridEl) gridEl.classList.toggle('hidden', missionsViewMode !== 'grid');

  if (missionsViewMode === 'road' && worldmapEl) {
    const save = refreshCachedSave();
    const activeLv =
      engineState.gameState === 'playing' || engineState.gameState === 'paused'
        ? (LEVEL_CONFIGS[engineState.currentLevelIdx]?.lv || 0)
        : 0;
    renderOverworldMap(worldmapEl, {
      save,
      selectedHeroId: engineState.selectedHeroId,
      currentLv: activeLv,
      onSelectLevel: (lv, info) => {
        if (info?.locked) {
          audio.sfx('hit');
          return;
        }
        closeMissionsModal();
        audio.sfx('page');
        launchSpecificLevel(lv);
      }
    });
  }
}

function getMissionsNavTargets() {
  if (missionsViewMode === 'road') {
    return Array.from(document.querySelectorAll('#missions-worldmap .wm-node:not(.locked)'));
  }
  return Array.from(document.querySelectorAll('#missions-grid .mission-tile:not(.locked)'));
}

function applyMissionsFocus() {
  const targets = getMissionsNavTargets();
  clearGamepadFocus('#missions-overlay');
  if (!targets.length) return;
  missionFocusIdx = ((missionFocusIdx % targets.length) + targets.length) % targets.length;
  const el = targets[missionFocusIdx];
  el.classList.add('gp-focus');
  if (missionsViewMode === 'road') {
    const worldmapEl = document.getElementById('missions-worldmap');
    worldmapEl?._previewMapNode?.(Number(el.dataset.lv));
  } else {
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function renderMissionsModal() {
  const save = refreshCachedSave();
  const levelStars = save.levelStars || {};
  const levelScores = save.levelScores || {};
  const levelCollectibles = save.levelCollectibles || {};
  const levelRescues = save.levelRescues || {};
  const levelBestStyle = save.levelBestStyle || {};
  const exBossClears = save.exBossClears || {};
  const exBossMode = Boolean(save.settings?.exBossMode);
  const totalStars = getTotalStars(save);
  const campaignStars = typeof getCampaignStars === 'function' ? getCampaignStars(save) : totalStars;
  const totalCollect = getTotalCollectibles(save);
  const totalRescues = Math.max(0, Number(save.totalRescues) || 0);
  const exCrowns = typeof getExBossClearCount === 'function' ? getExBossClearCount(save) : 0;

  const totalEl = document.getElementById('missions-star-total');
  const rescueEl = document.getElementById('missions-rescue-total');
  const exToggleBtn = document.getElementById('btn-missions-ex-toggle');
  const mutatorsBar = document.getElementById('missions-mutators-bar');
  const worldmapEl = document.getElementById('missions-worldmap');
  const gridEl = document.getElementById('missions-grid');
  const roadBtn = document.getElementById('btn-map-view-road');
  const gridBtn = document.getElementById('btn-map-view-grid');

  if (totalEl) totalEl.textContent = `★ ${campaignStars}/60 • 🦴 ${totalCollect}/60`;
  if (rescueEl) {
    rescueEl.textContent = `🏕️ ${totalRescues}/40 Rescued`;
    const camp = getCampRescueBonuses(save);
    rescueEl.title = camp.nextTier
      ? `Next Rescue Camp bonus at ${camp.nextTier.count}: ${camp.nextTier.label}`
      : 'All 5 Rescue Camp milestones unlocked!';
  }

  // Render Comic Mutators Toggle Strip (Wave 7 Loops #7)
  if (mutatorsBar) {
    const activeIds = typeof getActiveMutators === 'function' ? getActiveMutators(save) : [];
    const mult = typeof getMutatorScoreMult === 'function' ? getMutatorScoreMult(activeIds) : 1.0;
    mutatorsBar.innerHTML = `
      <span class="mutators-label">🎭 MUTATORS:</span>
      <div class="mutators-chips">
        ${MUTATORS.map(m => {
          const on = activeIds.includes(m.id);
          return `<button type="button" class="mutator-chip ${on ? 'active' : ''}" data-mutator-id="${m.id}" aria-pressed="${on ? 'true' : 'false'}" title="${escHtml(m.desc)} (${m.scoreMult}× Score)">${m.icon} ${escHtml(m.name)}</button>`;
        }).join('')}
      </div>
      <span class="mutators-mult-pill ${mult > 1 ? 'is-boosted' : ''}" title="Combined Score Multiplier from active mutators">${mult.toFixed(2)}× SCORE</span>
    `;
    mutatorsBar.querySelectorAll('[data-mutator-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextIds = toggleMutator(btn.dataset.mutatorId);
        refreshCachedSave();
        audio.sfx('page');
        if (typeof applySavedUpgradesAndSettings === 'function') applySavedUpgradesAndSettings(cachedSave);
        renderMissionsModal();
      });
    });
  }
  if (exToggleBtn) {
    exToggleBtn.classList.toggle('active', exBossMode);
    exToggleBtn.setAttribute('aria-pressed', exBossMode ? 'true' : 'false');
    exToggleBtn.textContent = exBossMode
      ? `🔥 EX Bosses: ON${exCrowns > 0 ? ` (${exCrowns}/4)` : ''}`
      : `🔥 EX Bosses${exCrowns > 0 ? ` (${exCrowns}/4)` : ''}`;
    exToggleBtn.title = exBossMode
      ? `EX Boss Rematch Mode ON — Bosses start Phase 2 Enraged with +20% HP (${exCrowns}/4 EX Crowns earned)`
      : `Enable EX Boss Rematch Mode for Phase 2 Enraged bosses & EX Crowns (${exCrowns}/4 earned)`;
  }
  if (roadBtn) {
    roadBtn.classList.toggle('active', missionsViewMode === 'road');
    roadBtn.setAttribute('aria-selected', missionsViewMode === 'road' ? 'true' : 'false');
  }
  if (gridBtn) {
    gridBtn.classList.toggle('active', missionsViewMode === 'grid');
    gridBtn.setAttribute('aria-selected', missionsViewMode === 'grid' ? 'true' : 'false');
  }
  if (worldmapEl) worldmapEl.classList.toggle('hidden', missionsViewMode !== 'road');
  if (gridEl) gridEl.classList.toggle('hidden', missionsViewMode !== 'grid');

  const activeLv = engineState.gameState === 'playing' || engineState.gameState === 'paused'
    ? (LEVEL_CONFIGS[engineState.currentLevelIdx]?.lv || 0)
    : 0;

  if (worldmapEl) {
    renderOverworldMap(worldmapEl, {
      save,
      selectedHeroId: engineState.selectedHeroId,
      currentLv: activeLv,
      onSelectLevel: (lv, info) => {
        if (info?.locked) {
          audio.sfx('hit');
          return;
        }
        closeMissionsModal();
        audio.sfx('page');
        launchSpecificLevel(lv);
      }
    });
  }

  if (!gridEl) return;

  gridEl.innerHTML = SAGAS.map(saga => {
    const sagaLevels = LEVEL_CONFIGS.filter(c => c.saga === saga.id);
    const sagaStars = sagaLevels.reduce((acc, c) => acc + (levelStars[c.lv] || 0), 0);
    const sagaMax = sagaLevels.length * 3;
    const accent = saga.palette?.accent || '#38bdf8';

    const bgCounts = {};
    const bgSeen = {};
    sagaLevels.forEach(c => {
      bgCounts[c.bgKey] = (bgCounts[c.bgKey] || 0) + 1;
    });

    const tilesHtml = sagaLevels.map(cfg => {
      const unlocked = isLevelUnlocked(cfg.lv, save);
      const earned = levelStars[cfg.lv] || 0;
      const best = levelScores[cfg.lv] || 0;
      const foundBones = levelCollectibles[cfg.lv] || 0;
      const foundRescues = levelRescues[cfg.lv] || 0;
      const eliteDef = MINI_BOSS_DEFS[cfg.lv] || null;
      const isExCleared = Boolean(exBossClears[String(cfg.lv)] || exBossClears[cfg.lv]);
      const starsHtml = [1, 2, 3]
        .map(n => `<span class="${n <= earned ? 'star-lit' : 'star-dim'}">★</span>`)
        .join('');
      const bestStyleId = levelBestStyle[cfg.lv] || levelBestStyle[String(cfg.lv)] || '';
      const styleTier = bestStyleId ? STYLE_RANKS.find(r => r.id === bestStyleId) : null;
      const styleStampHtml = unlocked && styleTier
        ? `<span class="mission-style-stamp tier-${escHtml(styleTier.id)}" style="--style-color:${styleTier.color};" title="Best Style Rank: ${escHtml(styleTier.id)} — ${escHtml(styleTier.label)}">${escHtml(styleTier.id)}</span>`
        : '';
      const chaserStr = (cfg.chaser || '').toUpperCase();
      const tagHtml = !unlocked
        ? `<span class="mission-lock">🔒 LOCKED</span>`
        : cfg.boss
        ? `<span class="mission-tag ${isExCleared || exBossMode ? 'boss-ex' : 'boss'}">${isExCleared ? '👑 🔥 EX' : exBossMode ? '🔥 EX BOSS' : '👑 BOSS'}</span>`
        : eliteDef
        ? `<span class="mission-tag elite">⚔️ ELITE</span>`
        : chaserStr.includes('TSUNAMI')
        ? `<span class="mission-tag chase">🌊 CHASE</span>`
        : chaserStr
        ? `<span class="mission-tag chase">🌋 CHASE</span>`
        : '';
      const classes = [
        'mission-tile',
        earned > 0 ? 'completed' : '',
        cfg.lv === activeLv ? 'current-lv' : '',
        cfg.boss && (exBossMode || isExCleared) && unlocked ? 'ex-boss-tile' : '',
        unlocked ? '' : 'locked'
      ].filter(Boolean).join(' ');

      const bgUrl = getMissionBackdropUrl(cfg.bgKey);
      const count = bgCounts[cfg.bgKey] || 1;
      const idx = bgSeen[cfg.bgKey] || 0;
      bgSeen[cfg.bgKey] = idx + 1;
      const posX = count <= 1 ? 50 : Math.round(14 + (idx / (count - 1)) * 72);
      const bgHtml = bgUrl
        ? `<div class="mission-tile-bg" style="background-image:url('${bgUrl}');background-position:${posX}% center;"></div>`
        : '';
      const title = unlocked
        ? `Launch Level ${cfg.lv}: ${cfg.name}`
        : `Locked — clear Level ${cfg.lv - 1} to unlock (or enable Family Mode in Settings)`;

      const metaParts = [];
      if (best > 0) metaParts.push(`BEST ${best}`);
      if (foundBones > 0) metaParts.push(`🦴 ${foundBones}/3`);
      if (foundRescues > 0) metaParts.push(`🧑‍🤝‍🧑 ${foundRescues}`);

      return `
        <button class="${classes}" data-lv="${cfg.lv}" title="${title}" ${unlocked ? '' : 'aria-disabled="true"'}>
          ${bgHtml}
          <div class="mission-tile-scrim"></div>
          <div class="mission-tile-content">
            <div class="mission-tile-top">
              <span class="mission-lv-badge">LV ${cfg.lv}</span>
              ${tagHtml}
            </div>
            <div class="mission-tile-bottom">
              <div class="mission-name">${cfg.name}</div>
              <div class="mission-stars-row">
                <div class="mission-stars" aria-label="${earned} of 3 stars">${starsHtml}</div>
                ${styleStampHtml}
              </div>
              ${metaParts.length ? `<div class="mission-best">${metaParts.join(' • ')}</div>` : ''}
            </div>
          </div>
        </button>
      `;
    }).join('');

    return `
      <div class="missions-saga-group" style="--saga-accent:${accent};">
        <div class="missions-saga-header">
          <div class="missions-saga-title">SAGA ${saga.id}: ${saga.title} <span style="opacity:0.7;font-size:11px;font-weight:700;">(${saga.levels})</span></div>
          <div class="missions-saga-stars">★ ${sagaStars} / ${sagaMax}</div>
        </div>
        <div class="missions-level-grid">${tilesHtml}</div>
      </div>
    `;
  }).join('');

  gridEl.querySelectorAll('.mission-tile').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('locked')) {
        audio.sfx('hit');
        return;
      }
      const lv = Number(btn.dataset.lv);
      closeMissionsModal();
      audio.sfx('page');
      launchSpecificLevel(lv);
    });
  });
}

function openMissionsModal() {
  missionsViewMode = 'road';
  renderMissionsModal();
  const modal = document.getElementById('missions-overlay');
  if (modal) modal.classList.remove('hidden');
  const targets = getMissionsNavTargets();
  const curEl = targets.findIndex(el => el.classList.contains('is-current') || el.classList.contains('current-lv'));
  missionFocusIdx = curEl >= 0 ? curEl : Math.max(0, targets.length - 1);
  if (activeInputDevice === 'xbox') applyMissionsFocus();
  audio.sfx('page');
}

function closeMissionsModal() {
  const modal = document.getElementById('missions-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#missions-overlay');
}

/* =========================================================================
   PAUSE "NOW PLAYING" STATUS & MAIN MENU THEME UNLOCK
   ========================================================================= */
function updatePauseTrackInfo() {
  const infoEl = document.getElementById('pause-track-info');
  if (!infoEl) return;

  const info = typeof audio.getNowPlayingInfo === 'function' ? audio.getNowPlayingInfo() : null;
  const fallbackMode = cachedSave?.settings?.musicMode === 'chiptune' ? 'chiptune' : 'ost';
  const mode = info?.mode || fallbackMode;
  const lockSpec = typeof audio.getJukeboxLock === 'function' ? audio.getJukeboxLock() : audio.jukeboxLock || null;
  const lockSuffix = lockSpec ? ' • 📌 Locked' : '';

  if (audio.soundscape?.theme && !audio.activeOstSource && !audio.timer) {
    infoEl.textContent = `♪ ${info?.title || `Soundscape — ${audio.soundscape.theme}`}${lockSuffix}`;
    return;
  }

  if ((mode === 'chiptune' && !info?.isStudioPlaying) || (audio.timer && !audio.activeOstSource && String(lockSpec || '').startsWith('chiptune:'))) {
    infoEl.textContent = `♪ Retro MIDI Sequencer (Low-Pass Filter)${lockSuffix}`;
    return;
  }

  const trackKey = info?.trackKey || audio.currentTrackKey || null;
  const trackTitle = info?.title || (trackKey && OST_TRACKS[trackKey]?.title) || '';
  const isFallbackMidiOnly = Boolean(
    info &&
    !info.isStudioPlaying &&
    audio.timer &&
    !(audio.loadingPromises && audio.loadingPromises.size > 0)
  );

  if (info?.isStudioPlaying) {
    infoEl.textContent = `♪ ${trackTitle || 'Studio Soundtrack'} • Studio OST (Low-Pass Filter)${lockSuffix}`;
  } else if (isFallbackMidiOnly) {
    infoEl.textContent = trackTitle
      ? `♪ ${trackTitle} • Retro MIDI Fallback (Low-Pass Filter)${lockSuffix}`
      : `♪ Retro MIDI Sequencer (Low-Pass Filter)${lockSuffix}`;
  } else if (trackTitle) {
    infoEl.textContent = `♪ ${trackTitle} • Studio OST (Low-Pass Filter)${lockSuffix}`;
  } else {
    infoEl.textContent = `♪ Retro MIDI Sequencer (Low-Pass Filter)${lockSuffix}`;
  }
}

function schedulePauseTrackRefresh() {
  updatePauseTrackInfo();
  clearTimeout(pauseTrackRefreshTimer);
  pauseTrackRefreshTimer = setTimeout(() => {
    if (engineState.gameState === 'paused') {
      updatePauseTrackInfo();
    }
  }, 360);
}

function isDirectMenuLaunchTarget(target) {
  const el = target && typeof target.closest === 'function' ? target.closest(MENU_DIRECT_LAUNCH_SELECTOR) : null;
  if (!el) return false;
  if (el.disabled || el.classList.contains('locked')) return false;
  return true;
}

function tryUnlockMenuTheme(e = null) {
  if (engineState.gameState !== 'menu') return;
  if (menuThemeStartedThisVisit) return;
  if (audio.muted) return;

  // Never interrupt if the user clicked a mission/mode/comic launch button immediately
  if (e && e.target && isDirectMenuLaunchTarget(e.target)) {
    return;
  }
  // Never interrupt if the user pressed Enter to immediately launch the mission
  if (e && e.type === 'keydown' && e.code === 'Enter' && !isAnyModalOpen()) {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag !== 'select' && tag !== 'input' && tag !== 'button') {
      return;
    }
  }

  if (audio.playing && audio.currentTrackKey === 'menu_theme') {
    menuThemeStartedThisVisit = true;
    return;
  }

  menuThemeStartedThisVisit = true;
  audio.init?.();
  audio.setPaused?.(false);
  audio.playTrackKey?.('menu_theme', { crossfadeSec: 0.8 });
}

/* =========================================================================
   SETTINGS (Difficulty #11, Audio, Checkpoints #8, 2P Co-Op #2, Keybinds #20)
   ========================================================================= */
function applySettings(settings, fullSave = null) {
  audio.setMusicVolume(settings.musicVolume);
  audio.setSfxVolume(settings.sfxVolume);
  audio.setMusicMode?.(settings?.musicMode === 'chiptune' ? 'chiptune' : 'ost');
  audio.setVoiceMode?.(settings?.voiceMode === 'blips' ? 'blips' : 'studio');
  setEngineSettings(settings);
  if (engineState.settings) {
    engineState.settings.precisionAim = Boolean(settings?.precisionAim);
  }
  const precisionAimEl = document.getElementById('set-precision-aim');
  if (precisionAimEl) {
    precisionAimEl.checked = Boolean(settings?.precisionAim);
  }
  if (typeof applySavedUpgradesAndSettings === 'function') {
    applySavedUpgradesAndSettings(fullSave || cachedSave);
  }
  syncPrecisionAimCursor();
}

function renderDifficultyPills(activeDiff) {
  const wrap = document.getElementById('difficulty-pills');
  const descEl = document.getElementById('difficulty-desc');
  const labelEl = document.getElementById('set-difficulty-label');
  const current = DIFFICULTY_MODES[activeDiff] || DIFFICULTY_MODES.family;

  if (labelEl) labelEl.textContent = `${current.icon} ${current.name}`;
  if (descEl) descEl.textContent = current.desc;
  if (!wrap) return;

  wrap.innerHTML = DIFFICULTY_ORDER.map(key => {
    const m = DIFFICULTY_MODES[key];
    return `
      <button
        type="button"
        class="diff-pill ${key === current.id ? 'selected' : ''}"
        data-difficulty="${key}"
        title="${m.desc}"
      >${m.icon} ${m.name}</button>
    `;
  }).join('');

  wrap.querySelectorAll('.diff-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      updateSetting({ difficulty: btn.dataset.difficulty });
      audio.sfx('page');
    });
  });
}

function renderP2HeroDropdown(selectedP2Id) {
  const sel = document.getElementById('set-p2-hero');
  if (!sel) return;
  const p1Id = engineState.selectedHeroId;
  let effectiveP2 = selectedP2Id || 'shep';
  if (effectiveP2 === p1Id) {
    const alt = HEROES.find(h => h.id !== p1Id);
    if (alt) effectiveP2 = alt.id;
  }
  sel.innerHTML = HEROES.map(h => {
    const isP1 = h.id === p1Id;
    return `<option value="${h.id}" ${h.id === effectiveP2 ? 'selected' : ''} ${isP1 ? 'disabled' : ''}>${h.icon} ${h.name} (${h.role})${isP1 ? ' — P1 Active' : ''}</option>`;
  }).join('');
}

function renderKeybindsUI(save = cachedSave) {
  const grid = document.getElementById('keybind-grid');
  if (!grid) return;
  const kb = getKeybinds(save);
  grid.innerHTML = KEYBIND_ACTIONS.map(act => {
    const isListening = rebindingAction === act.id;
    return `
      <div class="keybind-item">
        <span class="keybind-name">${act.label}</span>
        <button
          type="button"
          class="keybind-btn ${isListening ? 'listening' : ''}"
          data-rebind="${act.id}"
          title="Click then press any key to rebind ${act.label}"
        >${isListening ? 'PRESS KEY...' : formatKeyCode(kb[act.id])}</button>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.keybind-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.rebind;
      rebindingAction = rebindingAction === action ? null : action;
      audio.sfx('page');
      renderKeybindsUI();
    });
  });
}

function syncSettingsUI() {
  const save = refreshCachedSave();
  const s = save.settings;
  const music = document.getElementById('set-music');
  const sfx = document.getElementById('set-sfx');
  const shake = document.getElementById('set-shake');
  const haptics = document.getElementById('set-haptics');
  const precisionAim = document.getElementById('set-precision-aim');
  const checkpoint = document.getElementById('set-checkpoint');
  const ghost = document.getElementById('set-ghost');
  const coop = document.getElementById('set-coop');
  const p2Row = document.getElementById('set-p2-hero-row');
  const exBoss = document.getElementById('set-ex-boss');
  const exBossRow = document.getElementById('setting-ex-boss-row');
  const unlock = document.getElementById('set-unlock');

  if (music) music.value = Math.round(s.musicVolume * 100);
  if (sfx) sfx.value = Math.round(s.sfxVolume * 100);
  if (shake) shake.checked = Boolean(s.screenShake);
  if (haptics) haptics.checked = Boolean(s.haptics);
  if (precisionAim) precisionAim.checked = Boolean(s.precisionAim);
  if (checkpoint) checkpoint.checked = s.checkpointRespawn !== false;
  if (ghost) ghost.checked = s.showGhost !== false;
  if (coop) coop.checked = Boolean(s.coopEnabled);
  if (p2Row) p2Row.style.opacity = s.coopEnabled ? '1' : '0.62';
  if (exBoss) exBoss.checked = Boolean(s.exBossMode);
  if (exBossRow) exBossRow.classList.toggle('is-active', Boolean(s.exBossMode));
  if (unlock) unlock.checked = Boolean(s.unlockAll);

  const mv = document.getElementById('set-music-val');
  const sv = document.getElementById('set-sfx-val');
  if (mv) mv.textContent = `${Math.round(s.musicVolume * 100)}%`;
  if (sv) sv.textContent = `${Math.round(s.sfxVolume * 100)}%`;

  const musicMode = s.musicMode === 'chiptune' ? 'chiptune' : 'ost';
  const ostBtn = document.getElementById('btn-music-ost');
  const chipBtn = document.getElementById('btn-music-chiptune');
  const modeLabel = document.getElementById('set-music-mode-label');
  if (ostBtn) {
    ostBtn.classList.toggle('active', musicMode === 'ost');
    ostBtn.setAttribute('aria-pressed', musicMode === 'ost' ? 'true' : 'false');
  }
  if (chipBtn) {
    chipBtn.classList.toggle('active', musicMode === 'chiptune');
    chipBtn.setAttribute('aria-pressed', musicMode === 'chiptune' ? 'true' : 'false');
  }
  if (modeLabel) {
    modeLabel.textContent = musicMode === 'chiptune' ? '🕹️ Retro Chiptune' : '🎧 Studio OST';
  }

  const voiceMode = s.voiceMode === 'blips' ? 'blips' : 'studio';
  const studioVoiceBtn = document.getElementById('btn-voice-studio');
  const blipsVoiceBtn = document.getElementById('btn-voice-blips');
  const voiceLabel = document.getElementById('set-voice-mode-label');
  if (studioVoiceBtn) {
    studioVoiceBtn.classList.toggle('active', voiceMode === 'studio');
    studioVoiceBtn.setAttribute('aria-pressed', voiceMode === 'studio' ? 'true' : 'false');
  }
  if (blipsVoiceBtn) {
    blipsVoiceBtn.classList.toggle('active', voiceMode === 'blips');
    blipsVoiceBtn.setAttribute('aria-pressed', voiceMode === 'blips' ? 'true' : 'false');
  }
  if (voiceLabel) {
    voiceLabel.textContent = voiceMode === 'blips' ? '👾 Retro Blips' : '🎙️ Studio Voices';
  }

  renderDifficultyPills(s.difficulty || 'family');
  renderP2HeroDropdown(s.p2HeroId || 'shep');
  renderKeybindsUI(save);
}

function updateSetting(patch) {
  const next = saveProgress({ settings: patch });
  refreshCachedSave(next);
  applySettings(next.settings, next);
  syncSettingsUI();
  updateDynamicInputPrompts();
  updateSaveUI();
  if (engineState.gameState === 'paused' || Object.prototype.hasOwnProperty.call(patch || {}, 'musicMode')) {
    schedulePauseTrackRefresh();
  }
  const missionsEl = document.getElementById('missions-overlay');
  if (missionsEl && !missionsEl.classList.contains('hidden')) {
    renderMissionsModal();
  }
  return next.settings;
}

function applySettingsFocus() {
  const rows = Array.from(
    document.querySelectorAll('#settings-overlay .setting-row:not(.keybind-block), #settings-overlay #btn-reset-save:not(.hidden)')
  );
  clearGamepadFocus('#settings-overlay');
  if (!rows.length) return;
  settingsFocusIdx = ((settingsFocusIdx % rows.length) + rows.length) % rows.length;
  const el = rows[settingsFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openSettings() {
  rebindingAction = null;
  syncSettingsUI();
  const el = document.getElementById('settings-overlay');
  if (el) el.classList.remove('hidden');
  syncPrecisionAimCursor();
  settingsFocusIdx = 0;
  if (activeInputDevice === 'xbox') applySettingsFocus();
  audio.sfx('page');
}

function closeSettings() {
  rebindingAction = null;
  const el = document.getElementById('settings-overlay');
  if (el) el.classList.add('hidden');
  clearGamepadFocus('#settings-overlay');
  syncPrecisionAimCursor();
  if (engineState.gameState === 'menu') buildMenuUI();
  else if (engineState.gameState === 'paused') {
    schedulePauseTrackRefresh();
    applyPauseFocus();
  }
}

function bindSettingsUI() {
  const music = document.getElementById('set-music');
  const sfx = document.getElementById('set-sfx');
  if (music) music.addEventListener('input', () => updateSetting({ musicVolume: Number(music.value) / 100 }));
  if (sfx) {
    sfx.addEventListener('input', () => updateSetting({ sfxVolume: Number(sfx.value) / 100 }));
    sfx.addEventListener('change', () => audio.sfx('heal'));
  }

  const bindMusicModeBtn = id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode === 'chiptune' ? 'chiptune' : 'ost';
      audio.init?.();
      updateSetting({ musicMode: mode });
      if (audio.musicMode !== mode) {
        audio.setMusicMode?.(mode);
        schedulePauseTrackRefresh();
      }
      audio.sfx('page');
    });
  };
  bindMusicModeBtn('btn-music-ost');
  bindMusicModeBtn('btn-music-chiptune');

  const bindVoiceModeBtn = id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const mode = btn.dataset.voice === 'blips' ? 'blips' : 'studio';
      audio.init?.();
      updateSetting({ voiceMode: mode });
      audio.setVoiceMode?.(mode);
      audio.sfx('page');
    });
  };
  bindVoiceModeBtn('btn-voice-studio');
  bindVoiceModeBtn('btn-voice-blips');

  const bindToggle = (id, key) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        updateSetting({ [key]: el.checked });
        audio.sfx('page');
      });
    }
  };
  bindToggle('set-shake', 'screenShake');
  bindToggle('set-haptics', 'haptics');
  const precToggleEl = document.getElementById('set-precision-aim');
  if (precToggleEl) {
    precToggleEl.addEventListener('change', () => {
      updateSetting({ precisionAim: Boolean(precToggleEl.checked), precisionAimV2: true });
      if (!precToggleEl.checked) setMouseAim(0, 0, false);
      syncPrecisionAimCursor();
      audio.sfx('page');
    });
  }
  bindToggle('set-checkpoint', 'checkpointRespawn');
  bindToggle('set-ghost', 'showGhost');
  bindToggle('set-coop', 'coopEnabled');
  bindToggle('set-ex-boss', 'exBossMode');
  bindToggle('set-unlock', 'unlockAll');

  const p2Sel = document.getElementById('set-p2-hero');
  if (p2Sel) {
    p2Sel.addEventListener('change', () => {
      updateSetting({ p2HeroId: p2Sel.value });
      audio.sfx('heal');
    });
  }

  const resetKbBtn = document.getElementById('btn-reset-keybinds');
  if (resetKbBtn) {
    resetKbBtn.addEventListener('click', () => {
      rebindingAction = null;
      updateSetting({ keybinds: { ...DEFAULT_KEYBINDS } });
      audio.sfx('page');
    });
  }

  document.getElementById('btn-open-settings')?.addEventListener('click', openSettings);
  document.getElementById('btn-pause-settings')?.addEventListener('click', openSettings);
  document.getElementById('btn-close-settings')?.addEventListener('click', closeSettings);
  const overlay = document.getElementById('settings-overlay');
  if (overlay) {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeSettings();
    });
  }
}

/* =========================================================================
   WAVE 2: LIVE ACHIEVEMENT TOAST (#2), PROFILES & LEADERBOARD (#1),
   TROPHY ROOM (#2), SURVIVAL JOURNAL (#3) & MAPLE STREET SANDBOX (#4)
   ========================================================================= */
const achievementToastQueue = [];
let achievementToastTimer = null;
let achievementToastHideTimer = null;
let achievementToastActive = false;

function pumpAchievementToastQueue() {
  if (achievementToastActive || !achievementToastQueue.length) return;
  const ach = achievementToastQueue.shift();
  const toastEl = document.getElementById('achievement-toast');
  if (!toastEl || !ach) {
    pumpAchievementToastQueue();
    return;
  }

  achievementToastActive = true;
  const iconEl = document.getElementById('ach-toast-icon');
  const kickerEl = document.getElementById('ach-toast-kicker');
  const nameEl = document.getElementById('ach-toast-name');
  const descEl = document.getElementById('ach-toast-desc');

  toastEl.classList.remove('tier-gold', 'tier-silver', 'tier-bronze', 'toast-levelup', 'active', 'hidden');
  toastEl.classList.add(`tier-${ach.tier || 'gold'}`);
  if (ach.isLevelUp) toastEl.classList.add('toast-levelup');
  if (iconEl) iconEl.textContent = ach.icon || '🏆';
  if (kickerEl) kickerEl.textContent = ach.kicker || '🏆 TROPHY UNLOCKED!';
  if (nameEl) nameEl.textContent = ach.name || 'Trophy Unlocked!';
  if (descEl) descEl.textContent = ach.desc || '';

  requestAnimationFrame(() => {
    toastEl.classList.add('active');
  });

  clearTimeout(achievementToastTimer);
  clearTimeout(achievementToastHideTimer);
  achievementToastTimer = setTimeout(() => {
    toastEl.classList.remove('active');
    achievementToastHideTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
      achievementToastActive = false;
      pumpAchievementToastQueue();
    }, 300);
  }, 3600);
}

function showAchievementToast(ach, playSound = false) {
  if (!ach) return;
  if (playSound) audio.sfx('trophy');
  achievementToastQueue.push(ach);
  pumpAchievementToastQueue();
  refreshCachedSave();
  updateSaveUI();
  const trophiesEl = document.getElementById('trophies-overlay');
  if (trophiesEl && !trophiesEl.classList.contains('hidden')) {
    renderTrophiesModal();
  }
}

function triggerUiAchievement(id) {
  try {
    const unlocked = unlockAchievement(id);
    if (unlocked) {
      showAchievementToast(unlocked, true);
    }
    return unlocked;
  } catch (_) {
    return null;
  }
}

function handleHeroLevelUp(res) {
  if (!res || !res.heroId) return;
  const save = refreshCachedSave();
  const hero = getHeroById(res.heroId);
  const mastery = res.mastery || getHeroMastery(res.heroId, save);
  const passive = mastery?.passive || HERO_PASSIVES[res.heroId] || null;
  const newLv = Math.max(1, Number(res.newLevel || mastery?.level) || 1);

  const maxLv = mastery?.maxLevel || HERO_MASTERY_XP.length || 10;
  spotlightRenderedFor = '';
  if (engineState.gameState === 'menu') {
    buildMenuUI();
  } else {
    updateHUD();
    const rosterBadge = document.querySelector(`#hero-grid .roster-card[data-hero="${res.heroId}"] .roster-lv-badge`);
    if (rosterBadge) {
      const isMax = Boolean(mastery?.isMax);
      rosterBadge.textContent = isMax ? `★ LV ${maxLv}` : `LV ${newLv}`;
      rosterBadge.classList.toggle('is-max', isMax);
    }
    if (res.heroId === engineState.selectedHeroId) {
      renderSpotlight(true);
    }
  }

  let desc = 'Hero Mastery increased!';
  const mDef = MASTERY_MILESTONES?.[newLv];
  if (mDef) {
    desc = `Milestone Unlocked: ${mDef.label} — ${mDef.desc}`;
  } else if (passive && newLv === 5) {
    desc = `Passive Unlocked: ${passive.icon} ${passive.name} — ${passive.desc}`;
  } else if (newLv >= maxLv) {
    desc = `Max Mastery! Golden Aura & +20% Boss Finisher/Ultimate power!`;
  } else if (mastery && !mastery.isMax) {
    desc = `${mastery.xp} / ${mastery.nextLvXp} XP toward Lv ${newLv + 1}`;
  }

  if (!achievementToastActive && achievementToastQueue.length === 0) {
    showAchievementToast(
      {
        icon: hero?.icon || '⭐',
        kicker: newLv >= maxLv ? '★ MAX HERO MASTERY!' : '⬆️ HERO MASTERY LEVEL UP!',
        name: `${(hero?.name || res.heroId).toUpperCase()} REACHED LV ${newLv}!`,
        desc,
        tier: 'gold',
        isLevelUp: true
      },
      false
    );
  }
}

/* --- #1 Named Family Save Profiles & Shared Family Leaderboard --- */
let profilesFocusIdx = 0;

function switchToFamilyProfile(profileId) {
  const prevId = getActiveProfileId();
  if (profileId === prevId) return;
  setActiveProfile(profileId);
  const nextSave = refreshCachedSave();
  const meta = getProfileMeta(profileId) || FAMILY_PROFILES.find(p => p.id === profileId) || FAMILY_PROFILES[0];
  if (meta?.defaultHero) {
    setSelectedHero(meta.defaultHero);
  }
  applySettings(nextSave.settings, nextSave);
  syncSettingsUI();
  menuSelectedLevel = null;
  spotlightRenderedFor = '';
  lastTagStripHeroId = null;
  lastHudAvatarSig = '';
  buildMenuUI();
  updateDynamicInputPrompts();
  renderProfilesModal();
  if (sandboxController && typeof sandboxController.refresh === 'function') {
    sandboxController.refresh();
  }
  audio.sfx('buy');
  audio.voiceBlip?.(meta?.defaultHero || profileId, 2);
}

function renderLeaderboard() {
  const listEl = document.getElementById('leaderboard-list');
  const tabsEl = document.getElementById('leaderboard-tabs');
  if (tabsEl) {
    tabsEl.querySelectorAll('[data-lb-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lbTab === activeLeaderboardTab);
    });
  }
  if (!listEl) return;

  const entries = (typeof getLeaderboard === 'function' ? getLeaderboard(activeLeaderboardTab) : []) || [];
  if (!entries.length) {
    const hint =
      activeLeaderboardTab === 'boss_rush'
        ? 'Clear Boss Rush to post the first family speed record!'
        : activeLeaderboardTab === 'endless'
        ? 'Play Endless Survival to claim the Maple Street wave crown!'
        : 'Clear any Campaign stage to post the first family high score!';
    listEl.innerHTML = `<div class="lb-empty">🏁 No runs recorded yet — ${hint}</div>`;
    return;
  }

  const rankIcons = ['🥇', '🥈', '🥉'];
  listEl.innerHTML = entries
    .map((entry, idx) => {
      const meta = getProfileMeta(entry.profileId) || FAMILY_PROFILES.find(p => p.id === entry.profileId);
      const hero = getHeroById(entry.heroId || meta?.defaultHero || 'cody');
      const displayName = entry.profileName || meta?.name || meta?.defaultName || entry.profileId || 'Player';
      const rankLabel = rankIcons[idx] || `#${idx + 1}`;

      let primaryMetric = `${entry.score ?? 0} pts`;
      let subMetric = '';
      if (activeLeaderboardTab === 'boss_rush') {
        primaryMetric = `⏱️ ${formatTime(entry.timeSec ?? 0)}`;
        subMetric = entry.score ? `${entry.score} pts` : '4/4 Bosses';
      } else if (activeLeaderboardTab === 'endless') {
        primaryMetric = `♾️ Wave ${entry.wave ?? 1}`;
        subMetric = `${entry.score ?? 0} pts`;
      } else {
        primaryMetric = `⭐ ${entry.score ?? 0}`;
        subMetric = entry.timeSec != null ? `⏱️ ${formatTime(entry.timeSec)}` : '';
      }

      return `
        <div class="lb-row rank-${idx + 1}">
          <span class="lb-rank">${rankLabel}</span>
          <div class="lb-player">
            <span>${meta?.icon || '🛡️'}</span>
            <span class="lb-player-name">${escHtml(displayName)}</span>
            <span class="lb-hero-pill">${hero.icon} ${hero.name}</span>
          </div>
          <span class="lb-metric">${primaryMetric}</span>
          <span class="lb-sub">${subMetric}</span>
        </div>
      `;
    })
    .join('');
}

function renderProfilesModal() {
  const grid = document.getElementById('profiles-grid');
  if (!grid) return;
  const activeId = getActiveProfileId();
  const summaries =
    (typeof getAllProfilesSummary === 'function' ? getAllProfilesSummary() : null) ||
    FAMILY_PROFILES.map(p => ({ ...p, name: p.defaultName, totalStars: 0, trophyCount: 0, highestLevel: 1 }));

  grid.innerHTML = summaries
    .map(p => {
      const base = FAMILY_PROFILES.find(fp => fp.id === p.id) || FAMILY_PROFILES[0];
      const meta = getProfileMeta(p.id) || base;
      const isAct = p.id === activeId || Boolean(p.active);
      const name = p.name || p.displayName || meta?.name || base.defaultName;
      const color = p.color || meta?.color || base.color || '#38bdf8';
      const icon = p.icon || meta?.icon || base.icon || '🛡️';
      const stars = p.totalStars ?? p.stars ?? 0;
      const trophies = p.trophyCount ?? p.trophies ?? p.achievementCount ?? p.achievementsCount ?? 0;
      const highestLv = p.highestLevel ?? 1;

      return `
        <div class="profile-card ${isAct ? 'active' : ''}" data-profile-id="${p.id}" style="--profile-color:${color};">
          <div class="profile-card-head">
            <div class="profile-avatar">${icon}</div>
            <div class="profile-name-wrap">
              <div class="profile-name-row">
                <span class="profile-name">${escHtml(name)}</span>
              </div>
              ${isAct ? '<span class="profile-active-tag">ACTIVE PROFILE</span>' : '<span style="font-size:10px;color:#94a3b8;font-weight:700;">Tap below to play</span>'}
            </div>
          </div>

          <div class="profile-rename-row">
            <input
              type="text"
              class="profile-rename-input"
              data-rename-input="${p.id}"
              value="${escHtml(name)}"
              maxlength="16"
              aria-label="Rename ${escHtml(name)} profile"
              placeholder="Player name..."
            />
            <button type="button" class="btn profile-rename-btn" data-rename-save="${p.id}" title="Save new display name">✎ Save</button>
          </div>

          <div class="profile-stats">
            <div class="profile-stat-pill"><span>Stars</span>★ ${stars}/60</div>
            <div class="profile-stat-pill"><span>Trophies</span>🏆 ${trophies}/${ACHIEVEMENTS.length}</div>
            <div class="profile-stat-pill"><span>Stage</span>Lv ${highestLv}/20</div>
          </div>

          <button
            type="button"
            class="btn ${isAct ? 'is-active' : 'btn-primary'} profile-switch-btn"
            data-switch-profile="${p.id}"
            ${isAct ? 'disabled' : ''}
          >${isAct ? '✓ Active Profile' : `▶ Switch to ${escHtml(name)}`}</button>
        </div>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-switch-profile]').forEach(btn => {
    btn.addEventListener('click', () => {
      switchToFamilyProfile(btn.dataset.switchProfile);
    });
  });

  const commitRename = id => {
    const inp = grid.querySelector(`[data-rename-input="${id}"]`);
    if (!inp) return;
    const cleaned = inp.value.trim();
    if (!cleaned) return;
    renameProfile(id, cleaned);
    audio.sfx('page');
    renderProfilesModal();
    updateSaveUI();
  };

  grid.querySelectorAll('[data-rename-save]').forEach(btn => {
    btn.addEventListener('click', () => commitRename(btn.dataset.renameSave));
  });

  grid.querySelectorAll('[data-rename-input]').forEach(inp => {
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitRename(inp.dataset.renameInput);
        inp.blur();
      }
    });
  });

  renderLeaderboard();
}

function getProfilesNavTargets() {
  return Array.from(
    document.querySelectorAll('#profiles-overlay .profile-switch-btn:not(:disabled), #profiles-overlay #leaderboard-tabs .tab-btn')
  );
}

function applyProfilesFocus() {
  const targets = getProfilesNavTargets();
  clearGamepadFocus('#profiles-overlay');
  if (!targets.length) return;
  profilesFocusIdx = ((profilesFocusIdx % targets.length) + targets.length) % targets.length;
  const el = targets[profilesFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openProfilesModal() {
  renderProfilesModal();
  const modal = document.getElementById('profiles-overlay');
  if (modal) modal.classList.remove('hidden');
  profilesFocusIdx = 0;
  if (activeInputDevice === 'xbox') applyProfilesFocus();
  audio.sfx('page');
}

function closeProfilesModal() {
  const modal = document.getElementById('profiles-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#profiles-overlay');
}

/* --- #2 Family Trophy Room Modal --- */
let trophiesFocusIdx = 0;

function renderTrophiesModal() {
  const save = refreshCachedSave();
  const earnedMap = save.achievements || {};
  const grid = document.getElementById('trophies-grid');
  const pill = document.getElementById('trophies-count-pill');
  const earnedCount = ACHIEVEMENTS.filter(a => Boolean(earnedMap[a.id])).length;

  if (pill) pill.textContent = `🏆 ${earnedCount} / ${ACHIEVEMENTS.length}`;
  if (!grid) return;

  grid.innerHTML = ACHIEVEMENTS.map(ach => {
    const earned = Boolean(earnedMap[ach.id]);
    return `
      <div class="trophy-medal tier-${ach.tier || 'bronze'} ${earned ? 'earned' : 'locked'}" data-trophy-id="${ach.id}" tabindex="0">
        <span class="trophy-status-badge ${earned ? 'ok' : 'lock'}">${earned ? '✓ EARNED' : '🔒 LOCKED'}</span>
        <div class="trophy-head">
          <div class="trophy-icon-ring">${ach.icon}</div>
          <div style="min-width:0;">
            <div class="trophy-title">${escHtml(ach.name)}</div>
            <span class="trophy-tier-pill">${ach.tier || 'bronze'}</span>
          </div>
        </div>
        <div class="trophy-desc">${escHtml(ach.desc)}</div>
      </div>
    `;
  }).join('');
}

function applyTrophiesFocus() {
  const cards = Array.from(document.querySelectorAll('#trophies-grid .trophy-medal'));
  clearGamepadFocus('#trophies-overlay');
  if (!cards.length) return;
  trophiesFocusIdx = ((trophiesFocusIdx % cards.length) + cards.length) % cards.length;
  const el = cards[trophiesFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openTrophiesModal() {
  renderTrophiesModal();
  const modal = document.getElementById('trophies-overlay');
  if (modal) modal.classList.remove('hidden');
  trophiesFocusIdx = 0;
  if (activeInputDevice === 'xbox') applyTrophiesFocus();
  audio.sfx('page');
}

function closeTrophiesModal() {
  const modal = document.getElementById('trophies-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#trophies-overlay');
}

/* --- #3 Shep's Illustrated Survival Journal --- */
let journalFocusIdx = 0;

function drawJournalSpriteOnCanvas(canvas, entry) {
  if (!canvas || !entry) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const sprite = getMappedSprite({ sheet: entry.sheet, idx: entry.idx });
  if (sprite) {
    const sw = sprite.width || 64;
    const sh = sprite.height || 64;
    const pad = 8;
    const scale = Math.min((W - pad * 2) / sw, (H - pad * 2) / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(sprite, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    return;
  }

  // Trigger async load of the enemy sheet if not loaded yet
  if (entry.sheet && !assets[entry.sheet]) {
    loadAssetByKey(entry.sheet);
  }

  // Clean comic fallback emblem while sheet loads
  ctx.fillStyle = entry.isBoss ? 'rgba(244, 63, 94, 0.25)' : 'rgba(56, 189, 248, 0.2)';
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.5, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(entry.isBoss ? '👑' : '👾', W * 0.5, H * 0.52);
}

function renderJournalModal() {
  const save = refreshCachedSave();
  const bestiary = save.bestiary || {};
  const tabsEl = document.getElementById('journal-tabs');
  const grid = document.getElementById('journal-grid');
  const pill = document.getElementById('journal-discovered-pill');
  const quests = typeof getBestiaryQuestStatus === 'function' ? getBestiaryQuestStatus(save) : [];
  const claimableCount = quests.filter(q => q.completed && !q.claimed).length;

  const discoveredTotal = BESTIARY_ENTRIES.filter(e => {
    const rec = bestiary[e.id];
    return Boolean(rec && ((rec.seen || 0) > 0 || (rec.defeated || 0) > 0));
  }).length;

  if (pill) {
    pill.textContent = activeJournalSaga === 'bounties'
      ? `🎯 ${quests.filter(q => q.claimed).length} / ${quests.length} Claimed`
      : `📓 ${discoveredTotal} / ${BESTIARY_ENTRIES.length} Discovered`;
  }

  if (tabsEl) {
    const sagaTabsHtml = SAGAS.map(s => {
      const sagaEntries = BESTIARY_ENTRIES.filter(e => e.saga === s.id);
      const found = sagaEntries.filter(e => {
        const rec = bestiary[e.id];
        return Boolean(rec && ((rec.seen || 0) > 0 || (rec.defeated || 0) > 0));
      }).length;
      return `
        <button type="button" class="tab-btn ${s.id === activeJournalSaga ? 'active' : ''}" data-journal-saga="${s.id}">
          Saga ${s.id}: ${s.title} (${found}/${sagaEntries.length})
        </button>
      `;
    }).join('');
    const bountyTabHtml = `
      <button type="button" class="tab-btn journal-bounty-tab ${activeJournalSaga === 'bounties' ? 'active' : ''}" data-journal-saga="bounties">
        🎯 Bounties (${quests.filter(q => q.claimed).length}/${quests.length})${claimableCount > 0 ? ` <span class="nav-notif-badge is-quest">${claimableCount}</span>` : ''}
      </button>
    `;
    tabsEl.innerHTML = `${sagaTabsHtml}${bountyTabHtml}`;

    tabsEl.querySelectorAll('[data-journal-saga]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeJournalSaga = btn.dataset.journalSaga === 'bounties'
          ? 'bounties'
          : (Number(btn.dataset.journalSaga) || 1);
        audio.sfx('page');
        renderJournalModal();
        if (activeInputDevice === 'xbox') applyJournalFocus();
      });
    });
  }

  if (!grid) return;

  if (activeJournalSaga === 'bounties') {
    grid.classList.add('is-bounties-view');
    grid.innerHTML = quests.map(q => {
      const pct = Math.max(0, Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100)));
      const stateCls = q.claimed ? 'is-claimed' : q.completed ? 'is-ready' : '';
      return `
        <div class="bounty-card ${stateCls}" data-quest-id="${q.id}">
          <div class="bounty-head">
            <div>
              <div class="bounty-title">🎯 ${escHtml(q.title)}</div>
              <div class="bounty-desc">${escHtml(q.desc)}</div>
            </div>
            <span class="bounty-reward-pill">+${q.rewardStars || 1}★ • +${q.rewardXp || 120} XP</span>
          </div>
          <div class="bounty-progress-row">
            <div class="bounty-track"><div class="bounty-fill" style="width:${pct}%"></div></div>
            <span class="bounty-count">${Math.min(q.progress, q.target)} / ${q.target}</span>
          </div>
          <div class="bounty-foot">
            ${q.claimed
              ? '<span class="bounty-claimed-tag">✅ Reward Claimed</span>'
              : q.completed
                ? `<button type="button" class="btn bounty-claim-btn" data-claim-quest="${q.id}">★ Claim (+${q.rewardStars || 1}★ +${q.rewardXp || 120} XP)</button>`
                : '<span class="bounty-inprog-tag">In Progress</span>'}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-claim-quest]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = claimBestiaryQuest(btn.dataset.claimQuest);
        if (!res.ok) {
          audio.sfx('hit');
          return;
        }
        refreshCachedSave(res.save);
        audio.sfx('daily_fanfare');
        if (res.xpResult?.leveledUp) handleHeroLevelUp(res.xpResult);
        renderJournalModal();
        updateSaveUI();
        if (activeInputDevice === 'xbox') applyJournalFocus();
      });
    });
    return;
  }

  grid.classList.remove('is-bounties-view');
  const entries = BESTIARY_ENTRIES.filter(e => e.saga === activeJournalSaga);
  grid.innerHTML = entries
    .map(entry => {
      const rec = bestiary[entry.id];
      const discovered = Boolean(rec && ((rec.seen || 0) > 0 || (rec.defeated || 0) > 0));
      if (!discovered) {
        return `
          <div class="journal-entry undiscovered ${entry.isBoss ? 'is-boss' : ''}">
            <div class="journal-sprite-box">
              <span class="journal-unknown-glyph">?</span>
            </div>
            <div class="journal-locked-title">???</div>
            <div class="journal-locked-hint">Encounter in Saga ${entry.saga} to unlock</div>
          </div>
        `;
      }

      const defeated = rec?.defeated || 0;
      return `
        <div class="journal-entry ${entry.isBoss ? 'is-boss' : ''}" data-entry-id="${entry.id}">
          <div class="journal-top">
            <div class="journal-sprite-box">
              <canvas class="journal-sprite-canvas" width="96" height="96" data-journal-canvas="${entry.id}"></canvas>
            </div>
            <div class="journal-meta">
              <div class="journal-name-row">
                <span class="journal-name">${escHtml(entry.name)}</span>
                ${entry.isBoss ? '<span class="journal-boss-badge">👑 BOSS</span>' : ''}
              </div>
              <div class="journal-pills">
                <span class="journal-defeat-pill">Defeated: ${defeated}</span>
                <span class="journal-weakness-pill">🎯 ${escHtml(entry.weakness)}</span>
              </div>
            </div>
          </div>
          <div class="journal-notes">
            <div class="sticky-note note-cody"><strong>🛡️ Cody</strong>${escHtml(entry.cody)}</div>
            <div class="sticky-note note-megan"><strong>✨ Megan</strong>${escHtml(entry.megan)}</div>
            <div class="sticky-note note-shep"><strong>⚡ Shep</strong>${escHtml(entry.shep)}</div>
          </div>
        </div>
      `;
    })
    .join('');

  entries.forEach(entry => {
    const canvas = grid.querySelector(`[data-journal-canvas="${entry.id}"]`);
    if (canvas) drawJournalSpriteOnCanvas(canvas, entry);
  });
}

function getJournalNavTargets() {
  return Array.from(
    document.querySelectorAll('#journal-tabs .tab-btn, #journal-grid .bounty-claim-btn:not(:disabled)')
  );
}

function applyJournalFocus() {
  const targets = getJournalNavTargets();
  clearGamepadFocus('#journal-overlay');
  if (!targets.length) return;
  journalFocusIdx = ((journalFocusIdx % targets.length) + targets.length) % targets.length;
  const el = targets[journalFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openJournalModal(initialTab = null) {
  if (initialTab === 'bounties' || (initialTab >= 1 && initialTab <= SAGAS.length)) {
    activeJournalSaga = initialTab;
  }
  renderJournalModal();
  const modal = document.getElementById('journal-overlay');
  if (modal) modal.classList.remove('hidden');
  journalFocusIdx = activeJournalSaga === 'bounties' ? SAGAS.length : Math.max(0, Number(activeJournalSaga) - 1);
  if (activeInputDevice === 'xbox') applyJournalFocus();
  audio.sfx('page');
}

function closeJournalModal() {
  const modal = document.getElementById('journal-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#journal-overlay');
}

/* --- #4 Maple Street Sandbox Modal --- */
let sandboxFocusIdx = 0;

function ensureSandboxInitialized() {
  if (sandboxController) return sandboxController;
  if (typeof initSandboxEditor !== 'function') return null;
  sandboxController = initSandboxEditor({
    onTestPlay: customDef => {
      lastCustomLevelDef = customDef;
      closeSandboxModal();
      document.getElementById('menu-overlay')?.classList.add('hidden');
      audio.sfx('page');
      startCustomLevel(customDef);
    },
    onClose: () => {
      closeSandboxModal();
    },
    onSaved: () => {
      audio.sfx('buy');
      refreshCachedSave();
      updateSaveUI();
    }
  });
  return sandboxController;
}

function getSandboxNavTargets() {
  return Array.from(
    document.querySelectorAll('#sandbox-overlay #btn-sandbox-test, #sandbox-overlay #btn-sandbox-save, #sandbox-overlay #btn-sandbox-template, #sandbox-overlay #btn-sandbox-clear, #sandbox-overlay #sandbox-palette button')
  );
}

function applySandboxFocus() {
  const targets = getSandboxNavTargets();
  clearGamepadFocus('#sandbox-overlay');
  if (!targets.length) return;
  sandboxFocusIdx = ((sandboxFocusIdx % targets.length) + targets.length) % targets.length;
  const el = targets[sandboxFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openSandboxModal() {
  const modal = document.getElementById('sandbox-overlay');
  if (modal) modal.classList.remove('hidden');
  const ctrl = ensureSandboxInitialized();
  ctrl?.open?.();
  ctrl?.refresh?.();
  ctrl?.render?.();
  sandboxFocusIdx = 0;
  if (activeInputDevice === 'xbox') applySandboxFocus();
  audio.sfx('page');
}

function closeSandboxModal() {
  const modal = document.getElementById('sandbox-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#sandbox-overlay');
}

/* --- #7 Comic-Book Snapshot Studio / Photo Mode Modal --- */
let photoFocusIdx = 0;

function getPhotoNavTargets() {
  return Array.from(
    document.querySelectorAll(
      '#photo-overlay #photo-frame-select, #photo-overlay #photo-stickers button, #photo-overlay #btn-photo-clear, #photo-overlay #btn-photo-download, #photo-overlay #btn-close-photo'
    )
  );
}

function applyPhotoFocus() {
  const targets = getPhotoNavTargets();
  clearGamepadFocus('#photo-overlay');
  if (!targets.length) return;
  photoFocusIdx = ((photoFocusIdx % targets.length) + targets.length) % targets.length;
  const el = targets[photoFocusIdx];
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openPhotoStudioModal() {
  const canvas = document.getElementById('game-canvas');
  // Guarantee the paused gameplay canvas is freshly rendered before capturing the snapshot
  if (typeof renderGame === 'function') renderGame();
  const snap = typeof getHudSnapshot === 'function' ? getHudSnapshot() : null;
  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx] || LEVEL_CONFIGS[0];
  const hero = getHeroById(snap?.heroId || engineState.selectedHeroId);
  const stageText = snap?.stageText || `SAGA ${cfg.saga} • LV ${cfg.lv}/20`;
  const lv = cfg?.lv || 1;
  openPhotoMode(canvas, {
    stageText,
    heroName: hero?.name || 'Cody',
    lv
  });
  document.getElementById('photo-overlay')?.classList.remove('hidden');
  photoFocusIdx = 0;
  if (activeInputDevice === 'xbox') applyPhotoFocus();
}

function closePhotoStudioModal() {
  const modal = document.getElementById('photo-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#photo-overlay');
  if (engineState.gameState === 'paused') applyPauseFocus();
}

/* --- #4 Retro Comic Jukebox & Live Equalizer Modal --- */
function openJukeboxModal() {
  updateJukeboxHints(activeInputDevice);
  openJukebox({ focusGamepad: activeInputDevice === 'xbox' });
}

function closeJukeboxModal() {
  closeJukebox();
}

/* =========================================================================
   AA "CHOOSE YOUR FAMILY HERO" SELECTION SCREEN + SKIN PICKER (#10)
   ========================================================================= */
let menuSelectedLevel = null;
let spotlightRenderedFor = '';

const STAT_RANGES = { hp: [80, 155], speed: [280, 390], jump: [600, 690] };
function statPct(key, v) {
  const [a, b] = STAT_RANGES[key];
  return Math.round(26 + Math.max(0, Math.min(1, (v - a) / (b - a))) * 74);
}

function ensureMenuSelectionValid(save) {
  const selSaga = SAGAS[engineState.selectedSagaId - 1] || SAGAS[0];
  if (!isLevelUnlocked(selSaga.startLevel, save)) {
    const open = SAGAS.filter(s => isLevelUnlocked(s.startLevel, save));
    setSelectedSaga((open[open.length - 1] || SAGAS[0]).id);
  }
  const saga = SAGAS[engineState.selectedSagaId - 1] || SAGAS[0];
  const cur = LEVEL_CONFIGS[(menuSelectedLevel || 0) - 1];
  if (!cur || cur.saga !== saga.id || !isLevelUnlocked(cur.lv, save)) {
    menuSelectedLevel = saga.startLevel;
  }
}

function renderSpotlight(force = false) {
  const save = refreshCachedSave();
  const hero = getHeroById(engineState.selectedHeroId);
  const saga = SAGAS[engineState.selectedSagaId - 1] || SAGAS[0];
  const cardArt = getHeroCardArt(hero.id);
  const portrait = getHeroPortrait(hero.id);
  const skins = HERO_SKINS[hero.id] || [];
  const activeSkin = getHeroSkin(hero.id, save);
  const ironHeartTier = Number(save.upgrades?.iron_heart) || 0;
  const mastery = getHeroMastery(hero.id, save);
  const passive = mastery?.passive || HERO_PASSIVES[hero.id] || null;

  const cardArtSig = cardArt ? (cardArt.startsWith('data:') ? `data:${cardArt.length}` : cardArt) : '';
  const sig = `${hero.id}|${saga.id}|${hasLoadedHeroArt(hero.id)}|${cardArtSig}|${activeSkin?.id}|${getTotalStars(save)}|${save.highestLevel}|${Boolean(save.settings?.unlockAll)}|${ironHeartTier}|${mastery?.xp || 0}|${mastery?.level || 1}|${Boolean(mastery?.passiveUnlocked)}`;
  if (!force && sig === spotlightRenderedFor) return;
  spotlightRenderedFor = sig;

  const artEl = document.getElementById('spotlight-art');
  const cardEl = document.getElementById('spotlight-card');
  const startCfg = LEVEL_CONFIGS[saga.startLevel - 1];
  const bgRel = getMissionBackdropUrl(startCfg.bgKey);
  const bgUrl = bgRel ? new URL(bgRel, document.baseURI).href : '';
  const filterCss = activeSkin?.filter ? `filter:${activeSkin.filter};` : '';

  if (artEl) {
    artEl.style.setProperty('--hero-color', hero.color);
    artEl.style.setProperty('--spot-bg', bgUrl ? `url('${bgUrl}')` : 'none');
    artEl.innerHTML = `
      <div class="spot-watermark">${hero.name.toUpperCase()}</div>
      ${activeSkin ? `<div class="spot-skin-badge">${activeSkin.badge || '✨'} ${activeSkin.name.toUpperCase()}</div>` : ''}
      ${cardArt ? `<img class="spot-hero is-card" src="${cardArt}" alt="${hero.name} comic portrait" style="${filterCss}" />` : ''}
      <div class="spot-saga-tag">SAGA ${saga.id} • ${saga.title.toUpperCase()}</div>
    `;
  }

  if (cardEl) {
    cardEl.style.setProperty('--hero-color', hero.color);
    const boostedHp = hero.hp + ironHeartTier * 15;
    const stats = [
      { key: 'hp', label: 'HP', value: boostedHp },
      { key: 'speed', label: 'SPEED', value: hero.speed },
      { key: 'jump', label: 'JUMP', value: hero.jump }
    ];

    const skinPillsHtml = skins
      .map(sk => {
        const unlocked = isSkinUnlocked(hero.id, sk.id, save);
        const isSel = activeSkin && sk.id === activeSkin.id;
        const reqLabel = sk.featDesc && !String(sk.unlockDesc || '').includes(sk.featDesc)
          ? `${sk.unlockDesc} • ${sk.featDesc}`
          : (sk.unlockDesc || sk.featDesc || 'Locked');
        return `
          <button
            type="button"
            class="skin-pill ${isSel ? 'selected' : ''} ${unlocked ? '' : 'locked'}"
            data-skin-id="${sk.id}"
            title="${unlocked ? `Equip ${sk.name}` : `Locked — ${escHtml(reqLabel)}`}"
            ${unlocked ? '' : 'aria-disabled="true"'}
          >
            <span>${unlocked ? (sk.badge || '✨') : '🔒'}</span>
            <span>${sk.name}</span>
            ${unlocked ? '' : `<span class="skin-req">${escHtml(sk.featDesc || sk.unlockDesc)}</span>`}
          </button>
        `;
      })
      .join('');

    const maxLv = mastery?.maxLevel || HERO_MASTERY_XP.length || 10;
    const curLv = mastery?.level || 1;
    const milestonePipsHtml = [3, 5, 7, 10]
      .map(mlv => {
        const mDef = MASTERY_MILESTONES?.[mlv];
        const unlockedM = curLv >= mlv;
        const mTitle = mDef ? `Lv ${mlv}: ${mDef.label} — ${mDef.desc}` : `Lv ${mlv}`;
        return `<span class="mastery-m-pip ${unlockedM ? 'is-lit' : ''}" title="${escHtml(mTitle)}">${unlockedM ? '★' : '·'} Lv ${mlv}</span>`;
      })
      .join('');

    cardEl.innerHTML = `
      <div class="spot-head">
        <div class="spot-avatar">${portrait ? `<img src="${portrait}" alt="${hero.name}" style="${filterCss}" />` : ''}</div>
        <div>
          <div class="spot-name">${hero.icon} ${hero.name.toUpperCase()}</div>
          <span class="spot-role">${hero.role}</span>
        </div>
      </div>
      <div class="stat-list">
        ${stats.map(s => `
          <div class="stat-row">
            <span class="stat-label">${s.label}</span>
            <div class="stat-track"><div class="stat-fill" data-pct="${statPct(s.key, s.value)}"></div></div>
            <span class="stat-value">${s.value}</span>
          </div>
        `).join('')}
      </div>
      <div class="special-badge">
        <div class="special-badge-head">
          <span class="special-tag">SPECIAL</span>
          <span class="special-name">${hero.ability}</span>
        </div>
        <div class="special-desc">${hero.tactical || hero.desc}</div>
      </div>
      <div class="mastery-strip ${mastery?.isMax ? 'is-max' : ''}" id="spotlight-mastery">
        <div class="mastery-top-row">
          <span class="mastery-lv-pill ${mastery?.isMax ? 'is-max' : ''}">${mastery?.isMax ? `★ LV ${maxLv} / ${maxLv}` : `LV ${curLv} / ${maxLv}`}</span>
          <div class="mastery-xp-track" role="progressbar" aria-valuenow="${Math.round(mastery?.pct || 0)}" aria-valuemin="0" aria-valuemax="100" aria-label="Hero Mastery XP progress">
            <div class="mastery-xp-fill ${mastery?.isMax ? 'is-max' : ''}" data-pct="${Math.max(0, Math.min(100, Math.round(mastery?.pct || 0)))}"></div>
          </div>
          <span class="mastery-xp-text ${mastery?.isMax ? 'is-max' : ''}">${mastery?.isMax ? 'MAX MASTERY!' : `${mastery?.xp || 0} / ${mastery?.nextLvXp || HERO_MASTERY_XP[1]} XP`}</span>
        </div>
        <div class="mastery-milestones-row" aria-label="Mastery milestone tiers">${milestonePipsHtml}</div>
        ${passive ? `
          <div class="mastery-passive-row" title="${escHtml(passive.desc)}">
            <span class="mastery-passive-pill ${mastery?.passiveUnlocked ? 'is-unlocked' : 'is-locked'}">
              <span class="mastery-passive-name">${passive.icon} ${escHtml(passive.name)}</span>
              <span class="mastery-passive-status ${mastery?.passiveUnlocked ? 'is-active' : 'is-locked'}">${mastery?.passiveUnlocked ? 'ACTIVE' : '🔒 Lv 5'}</span>
            </span>
            <span class="mastery-passive-desc">${escHtml(mastery?.level >= 5 && passive.lv5Bonus ? `${passive.desc} ★ ${passive.lv5Bonus}` : passive.desc)}</span>
          </div>
        ` : ''}
      </div>
      <div class="skin-picker">
        <span class="skin-picker-label">SKIN</span>
        <div class="skin-pills">${skinPillsHtml}</div>
      </div>
      <div class="spot-tip"></div>
    `;

    cardEl.querySelectorAll('.skin-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const skinId = btn.dataset.skinId;
        const curSave = refreshCachedSave();
        if (!isSkinUnlocked(hero.id, skinId, curSave)) {
          audio.sfx('hit');
          return;
        }
        const nextSave = saveProgress({
          selectedSkins: { ...(curSave.selectedSkins || {}), [hero.id]: skinId }
        });
        refreshCachedSave(nextSave);
        applySavedUpgradesAndSettings(nextSave);
        audio.sfx('buy');
        renderSpotlight(true);
      });
    });

    updateDynamicInputPrompts();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cardEl.querySelectorAll('.stat-fill, .mastery-xp-fill').forEach(f => {
          f.style.width = `${f.dataset.pct}%`;
        });
      });
    });
  }
}

function renderLevelSelect(save) {
  const sel = document.getElementById('level-select');
  if (!sel) return;
  const saga = SAGAS[engineState.selectedSagaId - 1] || SAGAS[0];
  const scores = save.levelScores || {};
  const stars = save.levelStars || {};
  sel.innerHTML = LEVEL_CONFIGS.filter(c => c.saga === saga.id).map(c => {
    const unlocked = isLevelUnlocked(c.lv, save);
    const extras = [
      c.boss ? '👑' : '',
      stars[c.lv] ? '★'.repeat(stars[c.lv]) : '',
      scores[c.lv] ? `Best ${scores[c.lv]}` : '',
      unlocked ? '' : '🔒'
    ].filter(Boolean).join(' ');
    return `<option value="${c.lv}" ${c.lv === menuSelectedLevel ? 'selected' : ''} ${unlocked ? '' : 'disabled'}>Lv ${c.lv}: ${c.name}${extras ? ` — ${extras}` : ''}</option>`;
  }).join('');
}

function buildMenuUI() {
  const save = refreshCachedSave();
  updateSaveUI();
  ensureMenuSelectionValid(save);

  const sg = document.getElementById('saga-grid');
  if (sg) {
    sg.innerHTML = SAGAS.map(s => {
      const unlocked = isLevelUnlocked(s.startLevel, save);
      return `
      <button class="saga-pill ${s.id === engineState.selectedSagaId ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-saga="${s.id}" title="${unlocked ? s.levels : 'Locked — reach Level ' + s.startLevel}" ${unlocked ? '' : 'disabled'}>
        ${unlocked ? '' : '🔒 '}SAGA ${s.id}
      </button>`;
    }).join('');
    sg.querySelectorAll('.saga-pill').forEach(el => {
      el.addEventListener('click', () => {
        if (el.disabled) return;
        setSelectedSaga(Number(el.dataset.saga));
        menuSelectedLevel = null;
        audio.sfx('page');
        buildMenuUI();
      });
    });
  }

  renderLevelSelect(save);
  renderSpotlight();

  const hg = document.getElementById('hero-grid');
  if (hg) {
    hg.innerHTML = HEROES.map((h, i) => {
      const portrait = getHeroPortrait(h.id);
      const isSel = h.id === engineState.selectedHeroId;
      const mastery = getHeroMastery(h.id, save);
      const isMax = Boolean(mastery?.isMax);
      const lvLabel = isMax ? `★ LV ${mastery?.maxLevel || 10}` : `LV ${mastery?.level || 1}`;
      return `
      <button type="button" class="roster-card ${isSel ? 'selected' : ''}" data-hero="${h.id}" role="option" aria-selected="${isSel}" style="--hero-color:${h.color};" title="${h.name} (${lvLabel}) — ${h.ability}">
        <span class="roster-lv-badge ${isMax ? 'is-max' : ''}">${lvLabel}</span>
        <span class="roster-selected-pill">SELECTED</span>
        <span class="roster-thumb">${portrait ? `<img src="${portrait}" alt="${h.name}" />` : h.icon}</span>
        <span class="roster-meta">
          <span class="roster-name">${h.name.toUpperCase()}</span>
          <span class="roster-role">${h.role}</span>
        </span>
        <span class="roster-hotkey">${i + 1}</span>
      </button>
    `;
    }).join('');
    hg.querySelectorAll('.roster-card').forEach(el => {
      el.addEventListener('click', () => {
        setSelectedHero(el.dataset.hero);
        audio.voiceBlip?.(el.dataset.hero, 2);
        audio.sfx('heal');
        buildMenuUI();
      });
    });
  }
}

function startSelectedMission() {
  startMission(menuSelectedLevel);
}

/* =========================================================================
   ASSET LOADER MODAL
   ========================================================================= */
function updateAssetUI() {
  const tabs = ['Comics', 'Heroes', 'Saga 1', 'Saga 2', 'Saga 3', 'Saga 4'];
  const tabBar = document.getElementById('asset-tabs');
  if (tabBar) {
    tabBar.innerHTML = tabs
      .map(
        t => `
      <button class="tab-btn ${t === activeAssetTab ? 'active' : ''}" data-tab="${t}">${t}</button>
    `
      )
      .join('');
    tabBar.querySelectorAll('.tab-btn').forEach(b => {
      b.addEventListener('click', () => {
        activeAssetTab = b.dataset.tab;
        updateAssetUI();
      });
    });
  }

  const container = document.getElementById('asset-slots-container');
  if (!container) return;

  const filtered = ASSET_SLOTS.filter(s => s.tab === activeAssetTab);
  container.innerHTML = filtered
    .map(s => {
      const loaded = s.key === 'heroes'
        ? Boolean(assets.heroes || Object.keys(heroSprites).length > 0)
        : Boolean(assets[s.key]);
      const subtitle = s.optionalNote ? `${s.path} (${s.optionalNote})` : s.path;
      return `
        <div class="asset-slot">
          <div class="asset-slot-head">
            <span>${s.label}</span>
            <span class="status-dot ${loaded ? 'ok' : ''}"></span>
          </div>
          <div style="font-size:10px;color:#64748b;word-break:break-all;">${subtitle}</div>
          <div class="slice-strip" id="strip-${s.key}"></div>
          <input type="file" accept="image/*" data-slot="${s.key}" />
        </div>
      `;
    })
    .join('');

  filtered.forEach(s => {
    const strip = document.getElementById(`strip-${s.key}`);
    if (!strip) return;

    if (s.key === 'heroes' && !assets.heroes && Object.keys(heroSprites).length > 0) {
      HEROES.forEach(h => {
        const entry = heroSprites[h.id];
        if (entry && entry.sprite) {
          const im = document.createElement('img');
          im.src = entry.sprite.toDataURL();
          im.title = h.name;
          strip.appendChild(im);
        }
      });
      return;
    }

    const a = assets[s.key];
    if (a) {
      if (a.slices && a.slices.length > 0) {
        a.slices.forEach(sc => {
          const im = document.createElement('img');
          im.src = sc.toDataURL();
          strip.appendChild(im);
        });
      } else if (a.img) {
        const im = document.createElement('img');
        im.src = a.img.src || a.img.toDataURL?.() || '';
        strip.appendChild(im);
      }
    }
  });

  container.querySelectorAll('input[type="file"]').forEach(inp => {
    inp.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => loadImageFromSrc(inp.dataset.slot, ev.target.result, true);
      reader.readAsDataURL(file);
    });
  });
}

/* =========================================================================
   PWA SERVICE WORKER & INSTALL PROMPT (#19)
   ========================================================================= */
function initPWA() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.protocol === 'http:')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  const installBtn = document.getElementById('btn-install-pwa');
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn?.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installBtn?.classList.add('hidden');
  });

  installBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        installBtn.classList.add('hidden');
      }
    } catch (_) {}
    deferredInstallPrompt = null;
  });
}

/* =========================================================================
   SYNCHRONOUS UI BINDINGS & KEYBOARD / TOUCH INPUT
   ========================================================================= */
function bindUI() {
  buildMenuUI();
  updateAssetUI();

  onAssetsUpdated(() => {
    updateAssetUI();
    if (engineState.gameState === 'menu') {
      buildMenuUI();
    } else if (engineState.gameState === 'playing' || engineState.gameState === 'paused') {
      lastTagStripHeroId = null;
      lastHudAvatarSig = '';
      renderHudTagStrip();
      updateHUD();
    }
    const missionsEl = document.getElementById('missions-overlay');
    if (missionsEl && !missionsEl.classList.contains('hidden')) {
      renderMissionsModal();
    }
    const journalEl = document.getElementById('journal-overlay');
    if (journalEl && !journalEl.classList.contains('hidden')) {
      renderJournalModal();
    }
    const sandboxEl = document.getElementById('sandbox-overlay');
    if (sandboxEl && !sandboxEl.classList.contains('hidden')) {
      sandboxController?.render?.();
    }
  });

  document.getElementById('btn-start-game').addEventListener('click', startSelectedMission);
  const levelSel = document.getElementById('level-select');
  if (levelSel) {
    levelSel.addEventListener('change', () => {
      menuSelectedLevel = Number(levelSel.value) || null;
      audio.sfx('page');
    });
  }

  bindSettingsUI();

  // Upgrades Bench Modal bindings (#9 + Wave 7 4-Tab Economy Hub)
  document.getElementById('btn-open-upgrades')?.addEventListener('click', () => openUpgradesModal());
  document.getElementById('btn-pause-upgrades')?.addEventListener('click', () => openUpgradesModal());
  document.getElementById('btn-close-upgrades')?.addEventListener('click', closeUpgradesModal);
  document.querySelectorAll('#upgrades-tabs [data-upg-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.sfx('page');
      setUpgradeTab(btn.dataset.upgTab);
    });
  });
  const upgradesOverlay = document.getElementById('upgrades-overlay');
  if (upgradesOverlay) {
    upgradesOverlay.addEventListener('click', e => {
      if (e.target === upgradesOverlay) closeUpgradesModal();
    });
  }

  // Wave 7: Daily Dispatch, Family Rivalry Banner & 2P Bubble Rescue
  document.getElementById('btn-daily-dispatch')?.addEventListener('click', () => {
    audio.sfx('daily_fanfare');
    if (typeof startDailyDispatch === 'function') startDailyDispatch();
  });
  document.getElementById('btn-rivalry-reclaim')?.addEventListener('click', () => {
    if (!currentRivalryEntry) return;
    const targetLv = Number(currentRivalryEntry.lv) || 1;
    audio.sfx('page');
    launchSpecificLevel(targetLv);
  });
  document.getElementById('btn-rivalry-dismiss')?.addEventListener('click', () => {
    if (!currentRivalryEntry) return;
    dismissRivalry(currentRivalryEntry.id);
    audio.sfx('page');
    renderRivalryBanner();
  });
  document.getElementById('btn-p2-rescue')?.addEventListener('click', e => {
    e.currentTarget.blur();
    if (typeof triggerP2BubbleRescue === 'function') triggerP2BubbleRescue();
  });

  // Wave 2 Modal Bindings: Profiles (#1), Trophies (#2), Journal (#3), Sandbox (#4)
  document.getElementById('btn-open-profiles')?.addEventListener('click', openProfilesModal);
  document.getElementById('btn-close-profiles')?.addEventListener('click', closeProfilesModal);
  const profilesOverlay = document.getElementById('profiles-overlay');
  if (profilesOverlay) {
    profilesOverlay.addEventListener('click', e => {
      if (e.target === profilesOverlay) closeProfilesModal();
    });
  }
  document.querySelectorAll('#leaderboard-tabs [data-lb-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeLeaderboardTab = btn.dataset.lbTab || 'campaign';
      audio.sfx('page');
      renderLeaderboard();
    });
  });

  document.getElementById('btn-open-trophies')?.addEventListener('click', openTrophiesModal);
  document.getElementById('btn-close-trophies')?.addEventListener('click', closeTrophiesModal);
  const trophiesOverlay = document.getElementById('trophies-overlay');
  if (trophiesOverlay) {
    trophiesOverlay.addEventListener('click', e => {
      if (e.target === trophiesOverlay) closeTrophiesModal();
    });
  }

  document.getElementById('btn-open-journal')?.addEventListener('click', openJournalModal);
  document.getElementById('btn-close-journal')?.addEventListener('click', closeJournalModal);
  const journalOverlay = document.getElementById('journal-overlay');
  if (journalOverlay) {
    journalOverlay.addEventListener('click', e => {
      if (e.target === journalOverlay) closeJournalModal();
    });
  }

  document.getElementById('btn-open-sandbox')?.addEventListener('click', openSandboxModal);
  document.getElementById('btn-close-sandbox')?.addEventListener('click', closeSandboxModal);
  const sandboxOverlay = document.getElementById('sandbox-overlay');
  if (sandboxOverlay) {
    sandboxOverlay.addEventListener('click', e => {
      if (e.target === sandboxOverlay) closeSandboxModal();
    });
  }

  // Wave 3: Comic-Book Snapshot Studio / Photo Mode (#7)
  initPhotoMode({ onClose: closePhotoStudioModal });
  document.getElementById('btn-pause-photo')?.addEventListener('click', openPhotoStudioModal);
  const photoOverlay = document.getElementById('photo-overlay');
  if (photoOverlay) {
    photoOverlay.addEventListener('click', e => {
      if (e.target === photoOverlay) closePhotoStudioModal();
    });
  }

  // Wave 6: Retro Comic Jukebox & Live Equalizer (#4)
  initJukebox({
    onClose: () => {
      if (engineState.gameState === 'paused') {
        schedulePauseTrackRefresh();
        applyPauseFocus();
      }
    }
  });
  document.getElementById('btn-open-jukebox')?.addEventListener('click', openJukeboxModal);
  document.getElementById('btn-pause-jukebox')?.addEventListener('click', openJukeboxModal);

  // Boss Rush & Endless Survival bindings (#12)
  document.getElementById('btn-boss-rush')?.addEventListener('click', () => {
    const save = refreshCachedSave();
    if (!(save.completedGame || save.settings?.unlockAll)) {
      audio.sfx('hit');
      return;
    }
    audio.sfx('page');
    startBossRush();
  });
  document.getElementById('btn-endless')?.addEventListener('click', () => {
    const save = refreshCachedSave();
    if (!(save.completedGame || save.settings?.unlockAll)) {
      audio.sfx('hit');
      return;
    }
    audio.sfx('page');
    startEndlessSurvival();
  });

  // Scorecard Modal bindings (#16)
  document.getElementById('btn-sc-next')?.addEventListener('click', handleScorecardNext);
  document.getElementById('btn-sc-replay')?.addEventListener('click', handleScorecardReplay);
  document.getElementById('btn-sc-missions')?.addEventListener('click', () => {
    closeScorecard();
    openMissionsModal();
  });
  document.getElementById('btn-sc-menu')?.addEventListener('click', () => {
    closeScorecard();
    returnToMenu();
  });

  // HUD Ultimate button (#3)
  document.getElementById('btn-hud-ult')?.addEventListener('click', e => {
    e.currentTarget.blur();
    triggerUltimate();
  });

  const contBtn = document.getElementById('btn-continue-game');
  if (contBtn) contBtn.addEventListener('click', continueMission);
  const resetBtn = document.getElementById('btn-reset-save');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!window.confirm('Reset all campaign progress, stars, upgrades and best scores? (Settings are kept.)')) return;
      const next = resetProgress();
      refreshCachedSave(next);
      applySavedUpgradesAndSettings(next);
      menuSelectedLevel = null;
      buildMenuUI();
    });
  }

  document.getElementById('btn-open-comics').addEventListener('click', openComicGallery);
  document.getElementById('btn-open-missions')?.addEventListener('click', openMissionsModal);
  document.getElementById('btn-pause-missions')?.addEventListener('click', openMissionsModal);
  document.getElementById('btn-close-missions')?.addEventListener('click', closeMissionsModal);
  document.getElementById('btn-map-view-road')?.addEventListener('click', () => {
    if (missionsViewMode === 'road') return;
    setMissionsViewMode('road');
    missionFocusIdx = 0;
    if (activeInputDevice === 'xbox') applyMissionsFocus();
    audio.sfx('page');
  });
  document.getElementById('btn-map-view-grid')?.addEventListener('click', () => {
    if (missionsViewMode === 'grid') return;
    setMissionsViewMode('grid');
    missionFocusIdx = 0;
    if (activeInputDevice === 'xbox') applyMissionsFocus();
    audio.sfx('page');
  });
  document.getElementById('btn-missions-ex-toggle')?.addEventListener('click', () => {
    const cur = Boolean(refreshCachedSave().settings?.exBossMode);
    updateSetting({ exBossMode: !cur });
    audio.sfx(!cur ? 'buy' : 'page');
  });
  const missionsOverlay = document.getElementById('missions-overlay');
  if (missionsOverlay) {
    missionsOverlay.addEventListener('click', e => {
      if (e.target === missionsOverlay) closeMissionsModal();
    });
  }

  document.getElementById('btn-comic-prev')?.addEventListener('click', prevComicPanel);
  document.getElementById('btn-comic-panel').addEventListener('click', () => {
    if (isComicOnLaunchStep()) {
      replayComicPanels();
    } else {
      advanceComicPanel();
    }
  });
  document.getElementById('btn-comic-play').addEventListener('click', launchFromComic);
  document.getElementById('btn-comic-launch-hero')?.addEventListener('click', launchFromComic);

  document.getElementById('btn-open-assets').addEventListener('click', () => {
    updateAssetUI();
    document.getElementById('asset-overlay').classList.remove('hidden');
  });
  document.getElementById('btn-pause-assets').addEventListener('click', () => {
    updateAssetUI();
    document.getElementById('asset-overlay').classList.remove('hidden');
  });
  document.getElementById('btn-close-assets').addEventListener('click', () => {
    document.getElementById('asset-overlay').classList.add('hidden');
  });

  const preloadAllBtn = document.getElementById('btn-preload-all');
  if (preloadAllBtn) {
    preloadAllBtn.addEventListener('click', async () => {
      preloadAllBtn.disabled = true;
      preloadAllBtn.textContent = '⏳ Loading All...';
      const res = await preloadAllAssets((done, total) => {
        preloadAllBtn.textContent = `⏳ Loading ${done}/${total}...`;
      });
      preloadAllBtn.textContent = `✅ Loaded ${res.loaded}/${res.total}`;
      preloadAllBtn.disabled = false;
      updateAssetUI();
    });
  }

  document.getElementById('bulk-asset-input').addEventListener('change', e => {
    Array.from(e.target.files).forEach(file => {
      const slotKey = routeBulkFilename(file.name, file.webkitRelativePath || '');
      if (slotKey) {
        const reader = new FileReader();
        reader.onload = ev => loadImageFromSrc(slotKey, ev.target.result, true);
        reader.readAsDataURL(file);
      }
    });
  });

  document.getElementById('btn-export-standalone').addEventListener('click', exportStandaloneHtml);

  document.getElementById('btn-pause').addEventListener('click', () => {
    keys.down = false;
    pauseGame();
    syncPrecisionAimCursor();
    resetPauseFocus();
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    resumeGame();
    syncPrecisionAimCursor();
  });
  document.getElementById('btn-restart-lv').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-quit-menu').addEventListener('click', () => {
    keys.down = false;
    returnToMenu();
    syncPrecisionAimCursor();
  });

  document.getElementById('btn-mute').addEventListener('click', e => {
    const m = audio.toggleMute();
    e.target.textContent = m ? '🔇 Muted' : '🔊 Music';
    if (engineState.gameState === 'paused') updatePauseTrackInfo();
  });

  // Keep Pause "Now Playing" status live and restore cursor whenever #pause-overlay opens/closes
  const pauseOverlayEl = document.getElementById('pause-overlay');
  if (pauseOverlayEl && typeof MutationObserver !== 'undefined') {
    const pauseObserver = new MutationObserver(() => {
      if (!pauseOverlayEl.classList.contains('hidden')) {
        keys.down = false;
        schedulePauseTrackRefresh();
      }
      syncPrecisionAimCursor();
    });
    pauseObserver.observe(pauseOverlayEl, { attributes: true, attributeFilter: ['class'] });
  }

  // Keyboard Controls (supports Custom Keybinds #20, Ultimate #3 & 2P Co-Op #2)
  window.addEventListener('keydown', e => {
    // Capture key when rebinding a control in Settings (#20)
    if (rebindingAction) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        rebindingAction = null;
        renderKeybindsUI();
        return;
      }
      const nextKb = { ...getKeybinds(), [rebindingAction]: e.code };
      rebindingAction = null;
      updateSetting({ keybinds: nextKb });
      audio.sfx('buy');
      return;
    }

    const scorecardOpen = !document.getElementById('scorecard-overlay')?.classList.contains('hidden');
    const upgradesOpen = !document.getElementById('upgrades-overlay')?.classList.contains('hidden');
    const assetOpen = !document.getElementById('asset-overlay')?.classList.contains('hidden');
    const missionsOpen = !document.getElementById('missions-overlay')?.classList.contains('hidden');
    const settingsOpen = !document.getElementById('settings-overlay')?.classList.contains('hidden');
    const profilesOpen = !document.getElementById('profiles-overlay')?.classList.contains('hidden');
    const trophiesOpen = !document.getElementById('trophies-overlay')?.classList.contains('hidden');
    const journalOpen = !document.getElementById('journal-overlay')?.classList.contains('hidden');
    const sandboxOpen = !document.getElementById('sandbox-overlay')?.classList.contains('hidden');
    const photoOpen = !document.getElementById('photo-overlay')?.classList.contains('hidden');
    const jukeboxOpen = isJukeboxOpen() || !document.getElementById('jukebox-overlay')?.classList.contains('hidden');
    const endlessPerkOpen = !document.getElementById('endless-perk-overlay')?.classList.contains('hidden');

    if (endlessPerkOpen) {
      if (e.code === 'Digit1' || e.code === 'Numpad1') {
        e.preventDefault();
        pickEndlessPerkByIdx(0);
      } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
        e.preventDefault();
        pickEndlessPerkByIdx(1);
      } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
        e.preventDefault();
        pickEndlessPerkByIdx(2);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        stepModalNav(1, 0);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        stepModalNav(-1, 0);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        activateModalFocus();
      }
      return;
    }

    if (scorecardOpen) {
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        stepModalNav(1, 0);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        stepModalNav(-1, 0);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        activateModalFocus();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        closeScorecard();
        returnToMenu();
      }
      return;
    }

    if (assetOpen || missionsOpen || settingsOpen || upgradesOpen || profilesOpen || trophiesOpen || journalOpen || sandboxOpen || photoOpen || jukeboxOpen) {
      const targetTag = (e.target?.tagName || '').toLowerCase();
      const typingInField = targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';
      if (e.code === 'Escape') {
        e.preventDefault();
        if (typingInField) {
          e.target.blur();
          return;
        }
        if (jukeboxOpen) closeJukeboxModal();
        else if (photoOpen) closePhotoStudioModal();
        else if (settingsOpen) closeSettings();
        else if (upgradesOpen) closeUpgradesModal();
        else if (profilesOpen) closeProfilesModal();
        else if (trophiesOpen) closeTrophiesModal();
        else if (journalOpen) closeJournalModal();
        else if (sandboxOpen) closeSandboxModal();
        else if (missionsOpen) closeMissionsModal();
        else if (assetOpen) document.getElementById('asset-overlay')?.classList.add('hidden');
      } else if (jukeboxOpen && !typingInField) {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          stepJukeboxFocus(1, 0);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          stepJukeboxFocus(-1, 0);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          stepJukeboxFocus(0, 1);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          stepJukeboxFocus(0, -1);
        } else if (e.code === 'Enter') {
          e.preventDefault();
          activateJukeboxFocus();
        } else if (e.code === 'Space') {
          e.preventDefault();
          toggleJukeboxPlayPause();
        }
      } else if (missionsOpen && !typingInField) {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          stepModalNav(1, 0);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          stepModalNav(-1, 0);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          stepModalNav(0, 1);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          stepModalNav(0, -1);
        } else if (e.code === 'Enter') {
          e.preventDefault();
          activateModalFocus();
        }
      }
      return;
    }

    if (engineState.gameState === 'menu') {
      const tag = (e.target?.tagName || '').toLowerCase();
      const inControl = tag === 'select' || tag === 'input' || tag === 'button';
      const curIdx = HEROES.findIndex(h => h.id === engineState.selectedHeroId);
      if (tag === 'select' || tag === 'input') return;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        const nextHero = HEROES[(curIdx + 1) % HEROES.length];
        setSelectedHero(nextHero.id);
        audio.sfx('heal');
        buildMenuUI();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        const prevHero = HEROES[(curIdx - 1 + HEROES.length) % HEROES.length];
        setSelectedHero(prevHero.id);
        audio.sfx('heal');
        buildMenuUI();
      } else if (e.code.startsWith('Digit')) {
        const idx = Number(e.code.slice(5)) - 1;
        if (idx >= 0 && idx < HEROES.length) {
          setSelectedHero(HEROES[idx].id);
          audio.sfx('heal');
          buildMenuUI();
        }
      } else if (e.code === 'Enter' && !inControl) {
        e.preventDefault();
        startSelectedMission();
      }
      return;
    }

    if (engineState.gameState === 'comic') {
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space') {
        e.preventDefault();
        advanceComicPanel();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        prevComicPanel();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        launchFromComic();
      }
      return;
    }

    if (engineState.gameState === 'paused') {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        stepPauseFocus(1);
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        stepPauseFocus(-1);
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        activatePauseFocus();
        return;
      }
      if (e.code === 'Escape') {
        resumeGame();
        return;
      }
      return;
    }

    // Active Gameplay Inputs (P1 Custom Keybinds + P2 Co-Op Keyboard)
    const kb = getKeybinds();
    const coop = Boolean(cachedSave.settings?.coopEnabled);

    // Player 2 Co-Op Keyboard (Arrows + Slash/Numpad0 + Period/Numpad1)
    if (coop) {
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        keys.p2Left = true;
        return;
      }
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        keys.p2Right = true;
        return;
      }
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        keys.p2Up = true;
        if (!e.repeat) triggerP2Jump();
        return;
      }
      if (e.code === 'Slash' || e.code === 'Numpad0') {
        e.preventDefault();
        keys.p2Atk = true;
        triggerP2Attack();
        return;
      }
      if (e.code === 'Period' || e.code === 'Numpad1') {
        e.preventDefault();
        if (!e.repeat) triggerP2Special();
        return;
      }
    }

    // Player 1 Movement & Custom Keybinds
    if (e.code === 'KeyA' || (!coop && e.code === 'ArrowLeft')) keys.left = true;
    if (e.code === 'KeyD' || (!coop && e.code === 'ArrowRight')) keys.right = true;
    if (e.code === 'KeyS' || (!coop && e.code === 'ArrowDown')) {
      if (!coop && e.code === 'ArrowDown') e.preventDefault();
      keys.down = true;
    }
    if (e.code === kb.jump || e.code === 'KeyW' || (!coop && e.code === 'ArrowUp')) {
      e.preventDefault();
      keys.up = true;
      if (!e.repeat) triggerJump();
    }
    if (e.code === kb.attack || (kb.attack === 'KeyJ' && e.code === 'KeyZ')) {
      setMouseAim(0, 0, false);
      keys.atk = true;
      if (!e.repeat) startAttackHold();
    }
    if (e.code === kb.special || (kb.special === 'KeyE' && (e.code === 'KeyK' || e.code === 'KeyX'))) {
      if (!e.repeat) triggerSpecial();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
      e.preventDefault();
      if (!e.repeat) triggerDodgeRoll();
    }
    if (e.code === kb.ultimate) {
      e.preventDefault();
      if (!e.repeat) triggerUltimate();
    }
    if (e.code === kb.swap) {
      e.preventDefault();
      if (!e.repeat) swapHero(1);
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) swapHero(e.shiftKey ? -1 : 1);
    }
    if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.slice(5)) - 1;
      if (!e.repeat && idx >= 0 && idx < HEROES.length) {
        swapHero(HEROES[idx].id);
      }
    }
    if (e.code === 'KeyR' && !e.repeat && coop) {
      e.preventDefault();
      if (typeof triggerP2BubbleRescue === 'function') triggerP2BubbleRescue();
    }
    if (e.code === 'Escape') {
      if (engineState.gameState === 'playing') {
        keys.down = false;
        pauseGame();
        syncPrecisionAimCursor();
        resetPauseFocus();
      } else if (engineState.gameState === 'paused') {
        resumeGame();
        syncPrecisionAimCursor();
      }
    }
  });

  window.addEventListener('keyup', e => {
    const kb = getKeybinds();
    const coop = Boolean(cachedSave.settings?.coopEnabled);

    if (coop) {
      if (e.code === 'ArrowLeft') keys.p2Left = false;
      if (e.code === 'ArrowRight') keys.p2Right = false;
      if (e.code === 'ArrowUp') {
        keys.p2Up = false;
        triggerP2JumpRelease();
      }
      if (e.code === 'Slash' || e.code === 'Numpad0') keys.p2Atk = false;
    }

    if (e.code === 'KeyA' || (!coop && e.code === 'ArrowLeft')) keys.left = false;
    if (e.code === 'KeyD' || (!coop && e.code === 'ArrowRight')) keys.right = false;
    if (e.code === 'KeyS' || (!coop && e.code === 'ArrowDown')) keys.down = false;
    if (e.code === kb.jump || e.code === 'KeyW' || (!coop && e.code === 'ArrowUp')) {
      keys.up = false;
      releaseJump();
    }
    if (e.code === kb.attack || (kb.attack === 'KeyJ' && e.code === 'KeyZ')) {
      keys.atk = false;
      releaseAttackHold();
    }
  });

  // Mouse Gameplay Controls: Left Click = Attack (Hold: Charged Shot), Right Click = Secondary Attack / Special, Middle Click (Mouse 3) = Ultimate (F)
  const gameCanvas = document.getElementById('game-canvas');
  const gameWrap = document.getElementById('game-wrap') || gameCanvas;
  const isMouseGameplayActive = () =>
    engineState.gameState === 'playing' &&
    !document.querySelector('.overlay:not(.hidden)');
  let mouseAtkHeld = false;
  const releaseMouseAttack = () => {
    if (!mouseAtkHeld) return;
    mouseAtkHeld = false;
    keys.atk = false;
    releaseAttackHold();
  };

  if (gameCanvas) {
    gameCanvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      if (!cachedSave.settings?.precisionAim) return;
      const rect = gameCanvas.getBoundingClientRect();
      setMouseAim(e.clientX - rect.left, e.clientY - rect.top, isMouseGameplayActive());
      syncPrecisionAimCursor();
    });
    gameCanvas.addEventListener('pointerleave', () => {
      setMouseAim(0, 0, false);
    });
    gameCanvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      if (!isMouseGameplayActive()) return;
      if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
      e.preventDefault();
      setInputDevice('keyboard');
      if (cachedSave.settings?.precisionAim) {
        const rect = gameCanvas.getBoundingClientRect();
        setMouseAim(e.clientX - rect.left, e.clientY - rect.top, true);
      } else {
        setMouseAim(0, 0, false);
      }
      syncPrecisionAimCursor();
      if (
        document.activeElement &&
        document.activeElement !== document.body &&
        typeof document.activeElement.blur === 'function'
      ) {
        document.activeElement.blur();
      }
      if (e.button === 0) {
        mouseAtkHeld = true;
        keys.atk = true;
        startAttackHold();
      } else if (e.button === 1) {
        triggerUltimate();
      } else if (e.button === 2) {
        triggerSpecial();
      }
    });
  }

  if (gameWrap) {
    gameWrap.addEventListener('mousedown', e => {
      if (e.button === 1 && isMouseGameplayActive()) {
        e.preventDefault();
      }
    });
    gameWrap.addEventListener('auxclick', e => {
      if (e.button === 1 && isMouseGameplayActive()) {
        e.preventDefault();
      }
    });
    gameWrap.addEventListener('contextmenu', e => {
      if (isMouseGameplayActive()) {
        e.preventDefault();
      }
    });
  }

  window.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' && e.button === 0) {
      releaseMouseAttack();
    }
  });
  window.addEventListener('pointercancel', e => {
    if (e.pointerType !== 'touch' && e.button === 0) {
      releaseMouseAttack();
    }
  });
  window.addEventListener('blur', () => {
    keys.down = false;
    setMouseAim(0, 0, false);
    releaseMouseAttack();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      keys.down = false;
      setMouseAim(0, 0, false);
      releaseMouseAttack();
    }
  });

  // Mobile Touch Controls
  const bindTouch = (id, downFn, upFn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(
      'touchstart',
      e => {
        e.preventDefault();
        setInputDevice('touch');
        el.classList.add('active');
        downFn();
      },
      { passive: false }
    );
    el.addEventListener(
      'touchend',
      e => {
        e.preventDefault();
        el.classList.remove('active');
        if (upFn) upFn();
      },
      { passive: false }
    );
    el.addEventListener(
      'touchcancel',
      e => {
        e.preventDefault();
        el.classList.remove('active');
        if (upFn) upFn();
      },
      { passive: false }
    );
  };
  bindTouch('t-left', () => (keys.left = true), () => (keys.left = false));
  bindTouch('t-right', () => (keys.right = true), () => (keys.right = false));
  bindTouch(
    't-jump',
    () => {
      keys.up = true;
      triggerJump();
    },
    () => {
      keys.up = false;
      releaseJump();
    }
  );
  // Hold-to-Charge Attack button (#1): supports both Pointer Events & Touch Events without double-firing
  const atkTouchEl = document.getElementById('t-atk');
  if (atkTouchEl) {
    let atkTouchActive = false;
    const onAtkDown = e => {
      e.preventDefault();
      if (e.pointerType === 'touch' || e.type === 'touchstart') setInputDevice('touch');
      if (atkTouchActive) return;
      atkTouchActive = true;
      atkTouchEl.classList.add('active');
      if (e.pointerId != null) {
        try {
          atkTouchEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      keys.atk = true;
      startAttackHold();
    };
    const onAtkUp = e => {
      if (e) e.preventDefault();
      if (!atkTouchActive) return;
      atkTouchActive = false;
      atkTouchEl.classList.remove('active');
      keys.atk = false;
      releaseAttackHold();
    };
    atkTouchEl.addEventListener('pointerdown', onAtkDown);
    atkTouchEl.addEventListener('pointerup', onAtkUp);
    atkTouchEl.addEventListener('pointercancel', onAtkUp);
    atkTouchEl.addEventListener('lostpointercapture', onAtkUp);
    atkTouchEl.addEventListener('touchstart', onAtkDown, { passive: false });
    atkTouchEl.addEventListener('touchend', onAtkUp, { passive: false });
    atkTouchEl.addEventListener('touchcancel', onAtkUp, { passive: false });
  }
  bindTouch('t-spec', () => triggerSpecial());
  bindTouch('t-swap', () => swapHero(1));
  bindTouch('t-ult', () => triggerUltimate());

  const dodgeTouchEl = document.getElementById('t-dodge');
  if (dodgeTouchEl) {
    dodgeTouchEl.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (e.pointerType === 'touch') setInputDevice('touch');
      dodgeTouchEl.classList.add('active');
      triggerDodgeRoll();
      setTimeout(() => dodgeTouchEl.classList.remove('active'), 160);
    });
  }

  document.getElementById('t-swap')?.addEventListener('click', () => swapHero(1));
  document.getElementById('t-ult')?.addEventListener('click', () => triggerUltimate());

  // Smooth Main Menu Theme autoplay unlock on first user interaction
  window.addEventListener('pointerdown', tryUnlockMenuTheme, { passive: true });
  window.addEventListener('click', tryUnlockMenuTheme, { passive: true });
  window.addEventListener('keydown', tryUnlockMenuTheme);
}

/* =========================================================================
   READ-ONLY DIAGNOSTIC / TEST HOOK
   ========================================================================= */
window.__FAMILY_ESCAPE__ = {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  DIFFICULTY_MODES,
  UPGRADES,
  HERO_SKINS,
  COMIC_ISSUES,
  engineState,
  player,
  player2,
  comicState,
  assets,
  heroSprites,
  audio,
  getPlayerRect,
  getPickupRect,
  rectsOverlap,
  openComicIssue,
  openComicTransition,
  openVictoryEpilogue,
  showRadioBanter,
  buildLevel,
  launchSpecificLevel,
  swapHero,
  triggerUltimate,
  startBossRush,
  startEndlessSurvival,
  getHudSnapshot,
  returnToMenu,
  loadProgress,
  saveProgress,
  resetProgress,
  getTotalStars,
  getSpentStars,
  getAvailableStars,
  getTotalCollectibles,
  isSkinUnlocked,
  getHeroSkin,
  isLevelUnlocked,
  gamepadState,
  rumbleGamepad,
  getLastInputDevice,
  setInputDevice,
  openUpgradesModal,
  openScorecard,
  FAMILY_PROFILES,
  ACHIEVEMENTS,
  BESTIARY_ENTRIES,
  SANDBOX_PALETTE,
  getActiveProfileId,
  setActiveProfile,
  getProfileMeta,
  renameProfile,
  getAllProfilesSummary,
  getLeaderboard,
  unlockAchievement,
  getSpeedrunGhost,
  loadCustomLevels,
  deleteCustomLevel,
  startCustomLevel,
  showAchievementToast,
  openProfilesModal,
  openTrophiesModal,
  openJournalModal,
  openSandboxModal,
  BONUS_COMICS,
  isBonusComicUnlocked,
  startAttackHold,
  releaseAttackHold,
  openPhotoMode,
  openPhotoStudioModal,
  closePhotoStudioModal,
  renderOverworldMap,
  openMissionsModal,
  closeMissionsModal,
  getExBossClearCount,
  MINI_BOSS_DEFS,
  RESCUE_NPCS,
  HERO_MASTERY_XP,
  HERO_PASSIVES,
  getHeroMastery,
  handleHeroLevelUp,
  OST_TRACKS,
  STYLE_RANKS,
  JUKEBOX_CATALOG,
  openJukebox,
  closeJukebox,
  openJukeboxModal,
  closeJukeboxModal,
  updateStyleRankHUD,
  updatePauseTrackInfo
};

/* =========================================================================
   GAMEPAD & KEYBOARD FOCUS NAVIGATION (Pause, Missions, Settings, Upgrades, Scorecard)
   ========================================================================= */
let pauseFocusIdx = 0;
let missionFocusIdx = 0;
let settingsFocusIdx = 0;

function clearGamepadFocus(selector) {
  document.querySelectorAll(`${selector} .gp-focus`).forEach(el => el.classList.remove('gp-focus'));
}

function getPauseButtons() {
  return Array.from(document.querySelectorAll('#pause-overlay .btn')).filter(b => !b.classList.contains('hidden'));
}

function applyPauseFocus() {
  const btns = getPauseButtons();
  clearGamepadFocus('#pause-overlay');
  if (!btns.length) return;
  pauseFocusIdx = ((pauseFocusIdx % btns.length) + btns.length) % btns.length;
  btns[pauseFocusIdx].classList.add('gp-focus');
}

function resetPauseFocus() {
  pauseFocusIdx = 0;
  applyPauseFocus();
  schedulePauseTrackRefresh();
}

function stepPauseFocus(dir) {
  const btns = getPauseButtons();
  if (!btns.length) return;
  pauseFocusIdx = (pauseFocusIdx + dir + btns.length) % btns.length;
  applyPauseFocus();
  audio.sfx('page');
}

function activatePauseFocus() {
  const btns = getPauseButtons();
  if (!btns.length) return;
  const target = btns[Math.max(0, Math.min(btns.length - 1, pauseFocusIdx))];
  if (target) target.click();
}

function openEndlessPerkModal(wave = 3, choices = null) {
  const modal = document.getElementById('endless-perk-overlay');
  const kicker = document.getElementById('endless-perk-kicker');
  const grid = document.getElementById('endless-perk-grid');
  if (!modal || !grid) return;

  const list = Array.isArray(choices) && choices.length > 0
    ? choices.map(c => (typeof c === 'string' ? ENDLESS_PERKS.find(p => p.id === c) : c)).filter(Boolean)
    : ENDLESS_PERKS.slice(0, 3);
  activeEndlessPerkChoices = list.slice(0, 3);
  endlessPerkFocusIdx = 0;

  if (kicker) kicker.textContent = `♾️ WAVE ${wave} CLEAR — SUPPLY DROP!`;
  grid.innerHTML = activeEndlessPerkChoices.map((perk, idx) => `
    <button type="button" class="endless-perk-choice" data-perk-id="${escHtml(perk.id)}" data-perk-idx="${idx}">
      <span class="endless-perk-hotkey">${idx + 1}</span>
      <span class="endless-perk-icon">${perk.icon || '⚡'}</span>
      <span class="endless-perk-name">${escHtml(perk.name)}</span>
      <span class="endless-perk-desc">${escHtml(perk.desc)}</span>
      <span class="endless-perk-cta">SELECT PERK</span>
    </button>
  `).join('');

  grid.querySelectorAll('.endless-perk-choice').forEach(btn => {
    btn.addEventListener('click', () => {
      pickEndlessPerkByIdx(Number(btn.dataset.perkIdx));
    });
  });

  modal.classList.remove('hidden');
  applyEndlessPerkFocus();
}

function closeEndlessPerkModal() {
  const modal = document.getElementById('endless-perk-overlay');
  if (modal) modal.classList.add('hidden');
  clearGamepadFocus('#endless-perk-overlay');
  activeEndlessPerkChoices = [];
}

function applyEndlessPerkFocus() {
  const btns = Array.from(document.querySelectorAll('#endless-perk-grid .endless-perk-choice'));
  clearGamepadFocus('#endless-perk-overlay');
  if (!btns.length) return;
  endlessPerkFocusIdx = ((endlessPerkFocusIdx % btns.length) + btns.length) % btns.length;
  btns[endlessPerkFocusIdx].classList.add('gp-focus');
}

function pickEndlessPerkByIdx(idx) {
  const perk = activeEndlessPerkChoices[idx];
  if (!perk) return;
  closeEndlessPerkModal();
  if (typeof applyEndlessPerk === 'function') {
    applyEndlessPerk(perk.id);
  }
}

function isAnyModalOpen() {
  return (
    isJukeboxOpen() ||
    !document.getElementById('endless-perk-overlay')?.classList.contains('hidden') ||
    !document.getElementById('jukebox-overlay')?.classList.contains('hidden') ||
    !document.getElementById('photo-overlay')?.classList.contains('hidden') ||
    !document.getElementById('scorecard-overlay')?.classList.contains('hidden') ||
    !document.getElementById('upgrades-overlay')?.classList.contains('hidden') ||
    !document.getElementById('profiles-overlay')?.classList.contains('hidden') ||
    !document.getElementById('trophies-overlay')?.classList.contains('hidden') ||
    !document.getElementById('journal-overlay')?.classList.contains('hidden') ||
    !document.getElementById('sandbox-overlay')?.classList.contains('hidden') ||
    !document.getElementById('missions-overlay')?.classList.contains('hidden') ||
    !document.getElementById('settings-overlay')?.classList.contains('hidden') ||
    !document.getElementById('asset-overlay')?.classList.contains('hidden')
  );
}

function stepModalNav(dx, dy) {
  const endlessPerkOpen = !document.getElementById('endless-perk-overlay')?.classList.contains('hidden');
  const jukeboxOpen = isJukeboxOpen() || !document.getElementById('jukebox-overlay')?.classList.contains('hidden');
  const photoOpen = !document.getElementById('photo-overlay')?.classList.contains('hidden');
  const scorecardOpen = !document.getElementById('scorecard-overlay')?.classList.contains('hidden');
  const upgradesOpen = !document.getElementById('upgrades-overlay')?.classList.contains('hidden');
  const profilesOpen = !document.getElementById('profiles-overlay')?.classList.contains('hidden');
  const trophiesOpen = !document.getElementById('trophies-overlay')?.classList.contains('hidden');
  const journalOpen = !document.getElementById('journal-overlay')?.classList.contains('hidden');
  const sandboxOpen = !document.getElementById('sandbox-overlay')?.classList.contains('hidden');
  const missionsOpen = !document.getElementById('missions-overlay')?.classList.contains('hidden');
  const settingsOpen = !document.getElementById('settings-overlay')?.classList.contains('hidden');

  if (endlessPerkOpen) {
    const btns = Array.from(document.querySelectorAll('#endless-perk-grid .endless-perk-choice'));
    if (!btns.length) return;
    const step = dx !== 0 ? dx : dy;
    endlessPerkFocusIdx = ((endlessPerkFocusIdx + step) % btns.length + btns.length) % btns.length;
    applyEndlessPerkFocus();
    audio.sfx('page');
    return;
  }

  if (jukeboxOpen) {
    stepJukeboxFocus(dx, dy);
    return;
  }

  if (photoOpen) {
    const targets = getPhotoNavTargets();
    if (!targets.length) return;
    const step = dx !== 0 ? dx : dy;
    photoFocusIdx = ((photoFocusIdx + step) % targets.length + targets.length) % targets.length;
    applyPhotoFocus();
    audio.sfx('page');
    return;
  }

  if (scorecardOpen) {
    const btns = getScorecardButtons();
    if (!btns.length) return;
    const step = dx !== 0 ? dx : dy;
    scorecardFocusIdx = ((scorecardFocusIdx + step) % btns.length + btns.length) % btns.length;
    applyScorecardFocus();
    audio.sfx('page');
    return;
  }

  if (profilesOpen) {
    const targets = getProfilesNavTargets();
    if (!targets.length) return;
    const step = dx !== 0 ? dx : dy;
    profilesFocusIdx = ((profilesFocusIdx + step) % targets.length + targets.length) % targets.length;
    applyProfilesFocus();
    audio.sfx('page');
    return;
  }

  if (trophiesOpen) {
    const cards = Array.from(document.querySelectorAll('#trophies-grid .trophy-medal'));
    if (!cards.length) return;
    const step = dx !== 0 ? dx : dy * 4;
    trophiesFocusIdx = ((trophiesFocusIdx + step) % cards.length + cards.length) % cards.length;
    applyTrophiesFocus();
    audio.sfx('page');
    return;
  }

  if (journalOpen) {
    const targets = getJournalNavTargets();
    if (!targets.length) return;
    if (dx !== 0 || dy !== 0) {
      const step = dx !== 0 ? dx : dy;
      journalFocusIdx = ((journalFocusIdx + step) % targets.length + targets.length) % targets.length;
      applyJournalFocus();
      audio.sfx('page');
    }
    return;
  }

  if (sandboxOpen) {
    const targets = getSandboxNavTargets();
    if (!targets.length) return;
    const step = dx !== 0 ? dx : dy * 2;
    sandboxFocusIdx = ((sandboxFocusIdx + step) % targets.length + targets.length) % targets.length;
    applySandboxFocus();
    audio.sfx('page');
    return;
  }

  if (upgradesOpen) {
    const btns = getUpgradesNavTargets();
    if (!btns.length) return;
    const step = dx !== 0 ? dx : dy * 2;
    upgradesFocusIdx = ((upgradesFocusIdx + step) % btns.length + btns.length) % btns.length;
    applyUpgradesFocus();
    audio.sfx('page');
    return;
  }

  if (missionsOpen) {
    const targets = getMissionsNavTargets();
    if (!targets.length) return;
    const step = dx !== 0 ? dx : dy * 4;
    missionFocusIdx = ((missionFocusIdx + step) % targets.length + targets.length) % targets.length;
    applyMissionsFocus();
    audio.sfx('page');
    return;
  }

  if (settingsOpen) {
    const rows = Array.from(
      document.querySelectorAll('#settings-overlay .setting-row:not(.keybind-block), #settings-overlay #btn-reset-save:not(.hidden)')
    );
    if (!rows.length) return;
    if (dy !== 0) {
      settingsFocusIdx = ((settingsFocusIdx + dy) % rows.length + rows.length) % rows.length;
      applySettingsFocus();
      audio.sfx('page');
    } else if (dx !== 0) {
      const row = rows[Math.max(0, Math.min(rows.length - 1, settingsFocusIdx))];
      if (row?.dataset?.navType === 'difficulty') {
        const curDiff = cachedSave.settings?.difficulty || 'family';
        const idx = Math.max(0, DIFFICULTY_ORDER.indexOf(curDiff));
        const nextDiff = DIFFICULTY_ORDER[(idx + dx + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length];
        updateSetting({ difficulty: nextDiff });
        audio.sfx('page');
        return;
      }
      if (row?.dataset?.navType === 'music-mode') {
        const curMode = cachedSave.settings?.musicMode === 'chiptune' ? 'chiptune' : 'ost';
        const nextMode = curMode === 'ost' ? 'chiptune' : 'ost';
        audio.init?.();
        updateSetting({ musicMode: nextMode });
        if (audio.musicMode !== nextMode) {
          audio.setMusicMode?.(nextMode);
          schedulePauseTrackRefresh();
        }
        audio.sfx('page');
        return;
      }
      if (row?.dataset?.navType === 'voice-mode') {
        const curVoice = cachedSave.settings?.voiceMode === 'blips' ? 'blips' : 'studio';
        const nextVoice = curVoice === 'studio' ? 'blips' : 'studio';
        audio.init?.();
        updateSetting({ voiceMode: nextVoice });
        audio.setVoiceMode?.(nextVoice);
        audio.sfx('page');
        return;
      }
      const range = row?.querySelector?.('input[type="range"]');
      if (range) {
        const nextVal = Math.max(0, Math.min(100, Number(range.value) + dx * 5));
        range.value = String(nextVal);
        range.dispatchEvent(new Event('input', { bubbles: true }));
        audio.sfx('page');
        return;
      }
      const sel = row?.querySelector?.('select');
      if (sel) {
        const opts = Array.from(sel.options).filter(o => !o.disabled);
        if (opts.length) {
          const curIdx = Math.max(0, opts.findIndex(o => o.value === sel.value));
          const nextOpt = opts[(curIdx + dx + opts.length) % opts.length];
          sel.value = nextOpt.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    }
  }
}

function activateModalFocus() {
  const endlessPerkOpen = !document.getElementById('endless-perk-overlay')?.classList.contains('hidden');
  const jukeboxOpen = isJukeboxOpen() || !document.getElementById('jukebox-overlay')?.classList.contains('hidden');
  const photoOpen = !document.getElementById('photo-overlay')?.classList.contains('hidden');
  const scorecardOpen = !document.getElementById('scorecard-overlay')?.classList.contains('hidden');
  const upgradesOpen = !document.getElementById('upgrades-overlay')?.classList.contains('hidden');
  const profilesOpen = !document.getElementById('profiles-overlay')?.classList.contains('hidden');
  const trophiesOpen = !document.getElementById('trophies-overlay')?.classList.contains('hidden');
  const journalOpen = !document.getElementById('journal-overlay')?.classList.contains('hidden');
  const sandboxOpen = !document.getElementById('sandbox-overlay')?.classList.contains('hidden');
  const missionsOpen = !document.getElementById('missions-overlay')?.classList.contains('hidden');
  const settingsOpen = !document.getElementById('settings-overlay')?.classList.contains('hidden');

  if (endlessPerkOpen) {
    pickEndlessPerkByIdx(Math.max(0, Math.min(activeEndlessPerkChoices.length - 1, endlessPerkFocusIdx)));
    return;
  }

  if (jukeboxOpen) {
    activateJukeboxFocus();
    return;
  }

  if (photoOpen) {
    const targets = getPhotoNavTargets();
    const el = targets[Math.max(0, Math.min(targets.length - 1, photoFocusIdx))];
    if (!el) return;
    if (el.tagName === 'SELECT') {
      const opts = Array.from(el.options);
      if (opts.length) {
        const curIdx = Math.max(0, opts.findIndex(o => o.value === el.value));
        el.value = opts[(curIdx + 1) % opts.length].value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        audio.sfx('page');
      }
    } else {
      el.click();
    }
    return;
  }

  if (scorecardOpen) {
    const btns = getScorecardButtons();
    const el = btns[Math.max(0, Math.min(btns.length - 1, scorecardFocusIdx))];
    if (el) el.click();
    return;
  }

  if (profilesOpen) {
    const targets = getProfilesNavTargets();
    const el = targets[Math.max(0, Math.min(targets.length - 1, profilesFocusIdx))];
    if (el) el.click();
    return;
  }

  if (trophiesOpen) {
    audio.sfx('page');
    return;
  }

  if (journalOpen) {
    const targets = getJournalNavTargets();
    const el = targets[Math.max(0, Math.min(targets.length - 1, journalFocusIdx))];
    if (el) el.click();
    return;
  }

  if (sandboxOpen) {
    const targets = getSandboxNavTargets();
    const el = targets[Math.max(0, Math.min(targets.length - 1, sandboxFocusIdx))];
    if (el) el.click();
    return;
  }

  if (upgradesOpen) {
    const btns = getUpgradesNavTargets();
    const el = btns[Math.max(0, Math.min(btns.length - 1, upgradesFocusIdx))];
    if (el) el.click();
    return;
  }

  if (missionsOpen) {
    const targets = getMissionsNavTargets();
    const el = targets[Math.max(0, Math.min(targets.length - 1, missionFocusIdx))];
    if (el) el.click();
    return;
  }

  if (settingsOpen) {
    const rows = Array.from(
      document.querySelectorAll('#settings-overlay .setting-row:not(.keybind-block), #settings-overlay #btn-reset-save:not(.hidden)')
    );
    const row = rows[Math.max(0, Math.min(rows.length - 1, settingsFocusIdx))];
    if (!row) return;
    if (
      row.dataset?.navType === 'difficulty' ||
      row.dataset?.navType === 'music-mode' ||
      row.dataset?.navType === 'voice-mode'
    ) {
      stepModalNav(1, 0);
      return;
    }
    const cb = row.querySelector?.('input[type="checkbox"]');
    if (cb) {
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (row.tagName === 'BUTTON') {
      row.click();
    }
  }
}

/* =========================================================================
   SYNCHRONOUS BOOT
   ========================================================================= */
const bootSave = refreshCachedSave();
applySettings(bootSave.settings, bootSave);
if (bootSave.settings?.musicMode !== 'chiptune') {
  audio.preloadTrackKey?.('menu_theme');
}
applyInputDeviceUI(typeof getLastInputDevice === 'function' ? getLastInputDevice() : 'keyboard');
bindUI();
initPWA();

initGamepad({
  keys,
  getGameState: () => engineState.gameState,
  isModalOpen: isAnyModalOpen,
  onInputDeviceChange: applyInputDeviceUI,
  onModalNav: stepModalNav,
  onModalSelect: activateModalFocus,
  onCloseModal: () => {
    const endlessPerkOpen = !document.getElementById('endless-perk-overlay')?.classList.contains('hidden');
    if (endlessPerkOpen) {
      return;
    }
    const jukeboxOpen = isJukeboxOpen() || !document.getElementById('jukebox-overlay')?.classList.contains('hidden');
    if (jukeboxOpen) {
      closeJukeboxModal();
      return;
    }
    const photoOpen = !document.getElementById('photo-overlay')?.classList.contains('hidden');
    if (photoOpen) {
      closePhotoStudioModal();
      return;
    }
    const scorecardOpen = !document.getElementById('scorecard-overlay')?.classList.contains('hidden');
    if (scorecardOpen) {
      closeScorecard();
      returnToMenu();
      return;
    }
    closeSettings();
    closeUpgradesModal();
    closeProfilesModal();
    closeTrophiesModal();
    closeJournalModal();
    closeSandboxModal();
    closeMissionsModal();
    document.getElementById('asset-overlay')?.classList.add('hidden');
    if (engineState.gameState === 'paused') applyPauseFocus();
  },
  onAnyGamepadPress: () => {
    try {
      audio.init?.();
    } catch (_) {}
  },
  onConnectionChange: (connected, label) => {
    const pills = [
      document.getElementById('gamepad-status-pill'),
      document.getElementById('gamepad-topbar-pill')
    ];
    pills.forEach(pill => {
      if (!pill) return;
      pill.textContent = connected ? `🎮 ${label} Ready` : '';
      pill.classList.toggle('hidden', !connected);
    });
    if (connected) {
      applyInputDeviceUI('xbox');
      try { audio.init?.(); audio.sfx('heal'); } catch (_) {}
      rumbleGamepad(75, 0.3, 0.4);
    }
  },
  onMenuHeroStep: dir => {
    const curIdx = Math.max(0, HEROES.findIndex(h => h.id === engineState.selectedHeroId));
    const nextHero = HEROES[(curIdx + dir + HEROES.length) % HEROES.length];
    setSelectedHero(nextHero.id);
    audio.sfx('heal');
    buildMenuUI();
  },
  onMenuSagaStep: dir => {
    const save = refreshCachedSave();
    const unlocked = SAGAS.filter(s => isLevelUnlocked(s.startLevel, save));
    if (unlocked.length <= 1) return;
    const idx = Math.max(0, unlocked.findIndex(s => s.id === engineState.selectedSagaId));
    const nextSaga = unlocked[(idx + dir + unlocked.length) % unlocked.length];
    setSelectedSaga(nextSaga.id);
    menuSelectedLevel = null;
    audio.sfx('page');
    buildMenuUI();
  },
  onMenuStart: startSelectedMission,
  onOpenMissions: () => {
    openMissionsModal();
    applyMissionsFocus();
  },
  onOpenComics: openComicGallery,
  onComicNext: advanceComicPanel,
  onComicPrev: prevComicPanel,
  onComicLaunch: launchFromComic,
  onJump: triggerJump,
  onJumpRelease: releaseJump,
  onAttack: startAttackHold,
  onAttackRelease: releaseAttackHold,
  onSpecial: triggerSpecial,
  onUltimate: triggerUltimate,
  onDodgeRoll: () => triggerDodgeRoll(),
  onSwap: dir => swapHero(dir),
  onP2Jump: triggerP2Jump,
  onP2JumpRelease: triggerP2JumpRelease,
  onP2Attack: triggerP2Attack,
  onP2Special: triggerP2Special,
  onP2Ultimate: triggerUltimate,
  onPause: () => {
    keys.down = false;
    pauseGame();
    syncPrecisionAimCursor();
    resetPauseFocus();
  },
  onPauseStep: stepPauseFocus,
  onPauseSelect: activatePauseFocus,
  onResume: () => {
    resumeGame();
    syncPrecisionAimCursor();
  },
  onRestart: restartCurrentLevel,
  onQuitMenu: () => {
    keys.down = false;
    returnToMenu();
    syncPrecisionAimCursor();
  }
});

initEngine({
  onHudUpdate: updateHUD,
  onComicStatus: msg => {
    const pill = document.getElementById('comic-preload-status');
    if (pill) pill.textContent = msg;
  },
  onReturnToMenu: () => {
    menuThemeStartedThisVisit = false;
    keys.down = false;
    setMouseAim(0, 0, false);
    syncPrecisionAimCursor();
    updateStyleRankHUD(null);
    buildMenuUI();
  },
  onLevelComplete: summary => openScorecard(summary, false),
  onGameOver: summary => openScorecard(summary, true),
  onAchievementUnlocked: ach => showAchievementToast(ach, false),
  onHeroLevelUp: res => handleHeroLevelUp(res),
  onEndlessPerkDraft: ({ wave, choices }) => openEndlessPerkModal(wave, choices)
});

autoBootAssets(statusText => {
  const statusEl = document.getElementById('asset-boot-status');
  if (statusEl) statusEl.textContent = statusText;
});
