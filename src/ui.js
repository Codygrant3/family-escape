import {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  getHeroById,
  loadProgress,
  saveProgress,
  resetProgress,
  getTotalStars,
  isLevelUnlocked
} from './levels.js';
import { audio } from './audio.js';
import {
  ASSET_SLOTS,
  assets,
  heroSprites,
  heroAnimations,
  getHeroCardArt,
  getHeroPortrait,
  hasLoadedHeroArt,
  onAssetsUpdated,
  autoBootAssets,
  preloadAllAssets,
  loadImageFromSrc,
  routeBulkFilename,
  exportStandaloneHtml
} from './assets.js';
import { COMIC_ISSUES, comicState, openComicIssue, showRadioBanter } from './comic.js';
import { gamepadState, initGamepad, rumbleGamepad } from './gamepad.js';
import {
  engineState,
  player,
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
  advanceComicPanel,
  prevComicPanel,
  launchFromComic,
  buildLevel,
  pauseGame,
  resumeGame,
  restartCurrentLevel,
  returnToMenu,
  triggerJump,
  triggerAttack,
  triggerSpecial,
  swapHero,
  setEngineSettings
} from './engine.js';

/* =========================================================================
   SYNCHRONOUS UI BINDINGS, ASSET MODAL & INPUT CONTROLS
   ========================================================================= */
let activeAssetTab = 'Comics';

let lastTagStripHeroId = null;
let lastTagStripPortraitsReady = false;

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
    swapTouch.title = `Swap to ${nextHero.name} (Q / Tab)`;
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

  strip.innerHTML = `${buttonsHtml}<button type="button" class="tag-cycle-btn" id="btn-hud-tag-next" title="Next Hero (Q / Tab)">Q ⇄</button>`;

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
  const cfg = LEVEL_CONFIGS[engineState.currentLevelIdx] || LEVEL_CONFIGS[0];
  const hero = getHeroById(engineState.selectedHeroId);
  const heroEl = document.getElementById('hud-hero');
  const hpFill = document.getElementById('hp-fill');
  const hpText = document.getElementById('hp-text');
  const odFill = document.getElementById('od-fill');
  const stageEl = document.getElementById('hud-stage');
  const scoreEl = document.getElementById('hud-score');

  if (heroEl) heroEl.textContent = `${hero.icon} ${hero.name.toUpperCase()}`;
  if (hpFill) hpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  if (hpText) hpText.textContent = `${Math.ceil(player.hp)}`;
  if (odFill) odFill.style.width = `${player.odActive ? 100 : player.od}%`;
  if (stageEl) stageEl.textContent = `SAGA ${cfg.saga} • LV ${cfg.lv}/20`;
  if (scoreEl) scoreEl.textContent = `SCORE ${engineState.score}`;
  renderHudTagStrip();
}

function updateSaveUI() {
  const save = loadProgress();
  const totalStars = getTotalStars(save);
  const statusEl = document.getElementById('save-progress-status');
  const contBtn = document.getElementById('btn-continue-game');
  const resetBtn = document.getElementById('btn-reset-save');
  const missionsBtn = document.getElementById('btn-open-missions');
  const hasProgress = save.highestLevel > 1 || save.bestScore > 0 || save.completedGame || totalStars > 0;

  if (missionsBtn) {
    missionsBtn.textContent = `🗺️ Missions (★ ${totalStars}/60)`;
  }

  if (statusEl) {
    const unlockedTag = save.settings?.unlockAll ? '🔓 Family Mode' : `Unlocked Lv ${save.highestLevel}/20`;
    statusEl.textContent = hasProgress
      ? `💾 ${unlockedTag} • ★ ${totalStars}/60 • Best Score ${save.bestScore}${save.completedGame ? ' • 🏆 Completed!' : ''}`
      : '💾 Progress, stars & settings save automatically on this device.';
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

function getMissionBackdropUrl(bgKey) {
  const loaded = assets[bgKey];
  if (loaded?.img?.src) return loaded.img.src;
  const slot = ASSET_SLOTS.find(s => s.key === bgKey);
  return slot ? slot.path : '';
}

function renderMissionsModal() {
  const save = loadProgress();
  const levelStars = save.levelStars || {};
  const levelScores = save.levelScores || {};
  const totalStars = getTotalStars(save);
  const totalEl = document.getElementById('missions-star-total');
  const gridEl = document.getElementById('missions-grid');

  if (totalEl) totalEl.textContent = `★ ${totalStars} / 60`;
  if (!gridEl) return;

  const activeLv = engineState.gameState === 'playing' || engineState.gameState === 'paused'
    ? (LEVEL_CONFIGS[engineState.currentLevelIdx]?.lv || 0)
    : 0;

  gridEl.innerHTML = SAGAS.map(saga => {
    const sagaLevels = LEVEL_CONFIGS.filter(c => c.saga === saga.id);
    const sagaStars = sagaLevels.reduce((acc, c) => acc + (levelStars[c.lv] || 0), 0);
    const sagaMax = sagaLevels.length * 3;
    const accent = saga.palette?.accent || '#38bdf8';

    // Track how many levels share a backdrop so each shows a unique panoramic slice
    const bgCounts = {};
    const bgSeen = {};
    sagaLevels.forEach(c => {
      bgCounts[c.bgKey] = (bgCounts[c.bgKey] || 0) + 1;
    });

    const tilesHtml = sagaLevels.map(cfg => {
      const unlocked = isLevelUnlocked(cfg.lv, save);
      const earned = levelStars[cfg.lv] || 0;
      const best = levelScores[cfg.lv] || 0;
      const starsHtml = [1, 2, 3]
        .map(n => `<span class="${n <= earned ? 'star-lit' : 'star-dim'}">★</span>`)
        .join('');
      const chaserStr = (cfg.chaser || '').toUpperCase();
      const tagHtml = !unlocked
        ? `<span class="mission-lock">🔒 LOCKED</span>`
        : cfg.boss
        ? `<span class="mission-tag boss">👑 BOSS</span>`
        : chaserStr.includes('TSUNAMI')
        ? `<span class="mission-tag chase">🌊 CHASE</span>`
        : chaserStr
        ? `<span class="mission-tag chase">🌋 CHASE</span>`
        : '';
      const classes = [
        'mission-tile',
        earned > 0 ? 'completed' : '',
        cfg.lv === activeLv ? 'current-lv' : '',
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
              <div class="mission-stars" aria-label="${earned} of 3 stars">${starsHtml}</div>
              ${best > 0 ? `<div class="mission-best">BEST ${best}</div>` : ''}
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
      audio.sfx('page');
      launchSpecificLevel(lv);
    });
  });
}

function openMissionsModal() {
  renderMissionsModal();
  const modal = document.getElementById('missions-overlay');
  if (modal) modal.classList.remove('hidden');
  audio.sfx('page');
}

function closeMissionsModal() {
  const modal = document.getElementById('missions-overlay');
  if (modal) modal.classList.add('hidden');
}

/* =========================================================================
   SETTINGS (Music/SFX volume, Screen Shake, Haptics, Family Mode unlock)
   ========================================================================= */
function applySettings(settings) {
  audio.setMusicVolume(settings.musicVolume);
  audio.setSfxVolume(settings.sfxVolume);
  setEngineSettings(settings);
}

function syncSettingsUI() {
  const s = loadProgress().settings;
  const music = document.getElementById('set-music');
  const sfx = document.getElementById('set-sfx');
  const shake = document.getElementById('set-shake');
  const haptics = document.getElementById('set-haptics');
  const unlock = document.getElementById('set-unlock');
  if (music) music.value = Math.round(s.musicVolume * 100);
  if (sfx) sfx.value = Math.round(s.sfxVolume * 100);
  if (shake) shake.checked = s.screenShake;
  if (haptics) haptics.checked = s.haptics;
  if (unlock) unlock.checked = s.unlockAll;
  const mv = document.getElementById('set-music-val');
  const sv = document.getElementById('set-sfx-val');
  if (mv) mv.textContent = `${Math.round(s.musicVolume * 100)}%`;
  if (sv) sv.textContent = `${Math.round(s.sfxVolume * 100)}%`;
}

function updateSetting(patch) {
  const next = saveProgress({ settings: patch });
  applySettings(next.settings);
  syncSettingsUI();
  return next.settings;
}

function openSettings() {
  syncSettingsUI();
  const el = document.getElementById('settings-overlay');
  if (el) el.classList.remove('hidden');
  audio.sfx('page');
}

function closeSettings() {
  const el = document.getElementById('settings-overlay');
  if (el) el.classList.add('hidden');
  if (engineState.gameState === 'menu') buildMenuUI();
}

function bindSettingsUI() {
  const music = document.getElementById('set-music');
  const sfx = document.getElementById('set-sfx');
  if (music) music.addEventListener('input', () => updateSetting({ musicVolume: Number(music.value) / 100 }));
  if (sfx) {
    sfx.addEventListener('input', () => updateSetting({ sfxVolume: Number(sfx.value) / 100 }));
    sfx.addEventListener('change', () => audio.sfx('heal'));
  }
  const bindToggle = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => {
      updateSetting({ [key]: el.checked });
      audio.sfx('page');
    });
  };
  bindToggle('set-shake', 'screenShake');
  bindToggle('set-haptics', 'haptics');
  bindToggle('set-unlock', 'unlockAll');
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
   AA "CHOOSE YOUR FAMILY HERO" SELECTION SCREEN
   ========================================================================= */
let menuSelectedLevel = null;
let spotlightRenderedFor = '';

const STAT_RANGES = { hp: [80, 140], speed: [280, 390], jump: [600, 690] };
function statPct(key, v) {
  const [a, b] = STAT_RANGES[key];
  return Math.round(26 + Math.max(0, Math.min(1, (v - a) / (b - a))) * 74);
}

function ensureMenuSelectionValid(save) {
  // Fall back to the furthest unlocked Saga if the selected one is locked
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
  const hero = getHeroById(engineState.selectedHeroId);
  const saga = SAGAS[engineState.selectedSagaId - 1] || SAGAS[0];
  const cardArt = getHeroCardArt(hero.id);
  const portrait = getHeroPortrait(hero.id);
  const sig = `${hero.id}|${saga.id}|${hasLoadedHeroArt(hero.id)}|${Boolean(cardArt)}`;
  if (!force && sig === spotlightRenderedFor) return;
  spotlightRenderedFor = sig;

  const artEl = document.getElementById('spotlight-art');
  const cardEl = document.getElementById('spotlight-card');
  const startCfg = LEVEL_CONFIGS[saga.startLevel - 1];
  // Resolve to an absolute URL: url() inside a CSS custom property resolves against the stylesheet (src/), not the page
  const bgRel = getMissionBackdropUrl(startCfg.bgKey);
  const bgUrl = bgRel ? new URL(bgRel, document.baseURI).href : '';

  if (artEl) {
    artEl.style.setProperty('--hero-color', hero.color);
    artEl.style.setProperty('--spot-bg', bgUrl ? `url('${bgUrl}')` : 'none');
    artEl.innerHTML = `
      <div class="spot-watermark">${hero.name.toUpperCase()}</div>
      ${cardArt ? `<img class="spot-hero is-card" src="${cardArt}" alt="${hero.name} comic portrait" />` : ''}
      <div class="spot-saga-tag">SAGA ${saga.id} • ${saga.title.toUpperCase()}</div>
    `;
  }

  if (cardEl) {
    cardEl.style.setProperty('--hero-color', hero.color);
    const stats = [
      { key: 'hp', label: 'HP', value: hero.hp },
      { key: 'speed', label: 'SPEED', value: hero.speed },
      { key: 'jump', label: 'JUMP', value: hero.jump }
    ];
    cardEl.innerHTML = `
      <div class="spot-head">
        <div class="spot-avatar">${portrait ? `<img src="${portrait}" alt="${hero.name}" />` : ''}</div>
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
      <div class="spot-tip">⇄ Tag-Team: swap heroes mid-level with <b>Q</b> / <b>Tab</b> / <b>1–6</b></div>
    `;
    // Animate stat bars from 0 → value
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cardEl.querySelectorAll('.stat-fill').forEach(f => {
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
  const save = loadProgress();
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
      return `
      <button type="button" class="roster-card ${isSel ? 'selected' : ''}" data-hero="${h.id}" role="option" aria-selected="${isSel}" style="--hero-color:${h.color};" title="${h.name} — ${h.ability}">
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
        audio.sfx('heal');
        buildMenuUI();
      });
    });
  }
}

function startSelectedMission() {
  startMission(menuSelectedLevel);
}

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

function bindUI() {
  buildMenuUI();
  updateAssetUI();

  onAssetsUpdated(() => {
    updateAssetUI();
    if (engineState.gameState === 'menu') {
      buildMenuUI();
    } else if (engineState.gameState === 'playing' || engineState.gameState === 'paused') {
      lastTagStripHeroId = null;
      renderHudTagStrip();
    }
    const missionsEl = document.getElementById('missions-overlay');
    if (missionsEl && !missionsEl.classList.contains('hidden')) {
      renderMissionsModal();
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
  const contBtn = document.getElementById('btn-continue-game');
  if (contBtn) contBtn.addEventListener('click', continueMission);
  const resetBtn = document.getElementById('btn-reset-save');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!window.confirm('Reset all campaign progress, stars and best scores? (Settings are kept.)')) return;
      resetProgress();
      menuSelectedLevel = null;
      buildMenuUI();
    });
  }
  document.getElementById('btn-open-comics').addEventListener('click', openComicGallery);
  const openMissionsBtn = document.getElementById('btn-open-missions');
  if (openMissionsBtn) openMissionsBtn.addEventListener('click', openMissionsModal);
  const pauseMissionsBtn = document.getElementById('btn-pause-missions');
  if (pauseMissionsBtn) pauseMissionsBtn.addEventListener('click', openMissionsModal);
  const closeMissionsBtn = document.getElementById('btn-close-missions');
  if (closeMissionsBtn) closeMissionsBtn.addEventListener('click', closeMissionsModal);
  const missionsOverlay = document.getElementById('missions-overlay');
  if (missionsOverlay) {
    missionsOverlay.addEventListener('click', e => {
      if (e.target === missionsOverlay) closeMissionsModal();
    });
  }
  const prevPanelBtn = document.getElementById('btn-comic-prev');
  if (prevPanelBtn) prevPanelBtn.addEventListener('click', prevComicPanel);
  document.getElementById('btn-comic-panel').addEventListener('click', advanceComicPanel);
  document.getElementById('btn-comic-play').addEventListener('click', launchFromComic);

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
    pauseGame();
    resetPauseFocus();
  });
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-restart-lv').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-quit-menu').addEventListener('click', returnToMenu);

  document.getElementById('btn-mute').addEventListener('click', e => {
    const m = audio.toggleMute();
    e.target.textContent = m ? '🔇 Muted' : '🔊 Music';
  });

  // Keyboard Controls
  window.addEventListener('keydown', e => {
    const assetOpen = !document.getElementById('asset-overlay')?.classList.contains('hidden');
    const missionsOpen = !document.getElementById('missions-overlay')?.classList.contains('hidden');
    const settingsOpen = !document.getElementById('settings-overlay')?.classList.contains('hidden');
    if (assetOpen || missionsOpen || settingsOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (settingsOpen) closeSettings();
        else if (missionsOpen) closeMissionsModal();
        else if (assetOpen) document.getElementById('asset-overlay')?.classList.add('hidden');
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
    }

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      e.preventDefault();
      keys.up = true;
      // Ignore OS key auto-repeat so holding Jump glides/variable-jumps instead of re-jumping
      if (!e.repeat) triggerJump();
    }
    if (e.code === 'KeyJ' || e.code === 'KeyZ') {
      keys.atk = true;
      triggerAttack();
    }
    if (e.code === 'KeyE' || e.code === 'KeyK' || e.code === 'KeyX' || e.code === 'ShiftLeft') triggerSpecial();
    if (e.code === 'KeyQ') {
      e.preventDefault();
      swapHero(1);
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      swapHero(e.shiftKey ? -1 : 1);
    }
    if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.slice(5)) - 1;
      if (idx >= 0 && idx < HEROES.length) {
        swapHero(HEROES[idx].id);
      }
    }
    if (e.code === 'Escape') {
      if (engineState.gameState === 'playing') {
        pauseGame();
        resetPauseFocus();
      } else if (engineState.gameState === 'paused') {
        resumeGame();
      }
    }
  });

  window.addEventListener('keyup', e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') keys.up = false;
    if (e.code === 'KeyJ' || e.code === 'KeyZ') keys.atk = false;
  });

  // Mobile Touch Controls
  const bindTouch = (id, downFn, upFn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(
      'touchstart',
      e => {
        e.preventDefault();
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
  };
  bindTouch('t-left', () => (keys.left = true), () => (keys.left = false));
  bindTouch('t-right', () => (keys.right = true), () => (keys.right = false));
  bindTouch(
    't-jump',
    () => {
      keys.up = true;
      triggerJump();
    },
    () => (keys.up = false)
  );
  bindTouch(
    't-atk',
    () => {
      keys.atk = true;
      triggerAttack();
    },
    () => (keys.atk = false)
  );
  bindTouch('t-spec', () => triggerSpecial());
  bindTouch('t-swap', () => swapHero(1));
  const swapTouchEl = document.getElementById('t-swap');
  if (swapTouchEl) {
    swapTouchEl.addEventListener('click', () => swapHero(1));
  }
}

// Expose read-only diagnostic/test hook for verification without polluting globals
window.__FAMILY_ESCAPE__ = {
  HEROES,
  SAGAS,
  LEVEL_CONFIGS,
  COMIC_ISSUES,
  engineState,
  player,
  comicState,
  assets,
  heroSprites,
  audio,
  getPlayerRect,
  getPickupRect,
  rectsOverlap,
  openComicIssue,
  openComicTransition,
  showRadioBanter,
  buildLevel,
  launchSpecificLevel,
  swapHero,
  returnToMenu,
  loadProgress,
  resetProgress,
  getTotalStars,
  isLevelUnlocked,
  gamepadState,
  rumbleGamepad
};

// Gamepad & Keyboard focus helpers for Pause Menu, Mission Map, and Settings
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

function stepModalNav(dx, dy) {
  const missionsOpen = !document.getElementById('missions-overlay')?.classList.contains('hidden');
  const settingsOpen = !document.getElementById('settings-overlay')?.classList.contains('hidden');

  if (missionsOpen) {
    const tiles = Array.from(document.querySelectorAll('#missions-grid .mission-tile:not(.locked)'));
    if (!tiles.length) return;
    const step = dx !== 0 ? dx : dy * 4;
    missionFocusIdx = ((missionFocusIdx + step) % tiles.length + tiles.length) % tiles.length;
    clearGamepadFocus('#missions-overlay');
    const el = tiles[missionFocusIdx];
    el.classList.add('gp-focus');
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    audio.sfx('page');
    return;
  }

  if (settingsOpen) {
    const rows = Array.from(document.querySelectorAll('#settings-overlay .setting-row, #settings-overlay #btn-reset-save:not(.hidden)'));
    if (!rows.length) return;
    if (dy !== 0) {
      settingsFocusIdx = ((settingsFocusIdx + dy) % rows.length + rows.length) % rows.length;
      clearGamepadFocus('#settings-overlay');
      rows[settingsFocusIdx].classList.add('gp-focus');
      audio.sfx('page');
    } else if (dx !== 0) {
      const row = rows[Math.max(0, Math.min(rows.length - 1, settingsFocusIdx))];
      const range = row?.querySelector?.('input[type="range"]');
      if (range) {
        const nextVal = Math.max(0, Math.min(100, Number(range.value) + dx * 5));
        range.value = String(nextVal);
        range.dispatchEvent(new Event('input', { bubbles: true }));
        audio.sfx('page');
      }
    }
  }
}

function activateModalFocus() {
  const missionsOpen = !document.getElementById('missions-overlay')?.classList.contains('hidden');
  const settingsOpen = !document.getElementById('settings-overlay')?.classList.contains('hidden');

  if (missionsOpen) {
    const tiles = Array.from(document.querySelectorAll('#missions-grid .mission-tile:not(.locked)'));
    const el = tiles[Math.max(0, Math.min(tiles.length - 1, missionFocusIdx))];
    if (el) el.click();
    return;
  }

  if (settingsOpen) {
    const rows = Array.from(document.querySelectorAll('#settings-overlay .setting-row, #settings-overlay #btn-reset-save:not(.hidden)'));
    const row = rows[Math.max(0, Math.min(rows.length - 1, settingsFocusIdx))];
    if (!row) return;
    const cb = row.querySelector?.('input[type="checkbox"]');
    if (cb) {
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (row.tagName === 'BUTTON') {
      row.click();
    }
  }
}

// Boot synchronously (apply saved audio/accessibility settings first)
applySettings(loadProgress().settings);
bindUI();
initGamepad({
  keys,
  getGameState: () => engineState.gameState,
  isModalOpen: () =>
    !document.getElementById('missions-overlay')?.classList.contains('hidden') ||
    !document.getElementById('settings-overlay')?.classList.contains('hidden') ||
    !document.getElementById('asset-overlay')?.classList.contains('hidden'),
  onModalNav: stepModalNav,
  onModalSelect: activateModalFocus,
  onCloseModal: () => {
    closeSettings();
    closeMissionsModal();
    document.getElementById('asset-overlay')?.classList.add('hidden');
    if (engineState.gameState === 'paused') applyPauseFocus();
  },
  onConnectionChange: (connected, label) => {
    const pill = document.getElementById('gamepad-status-pill');
    if (pill) {
      pill.textContent = connected ? `🎮 ${label} Ready` : '';
      pill.classList.toggle('hidden', !connected);
    }
    if (connected) {
      audio.sfx('heal');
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
    const save = loadProgress();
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
    missionFocusIdx = 0;
  },
  onOpenComics: openComicGallery,
  onComicNext: advanceComicPanel,
  onComicPrev: prevComicPanel,
  onComicLaunch: launchFromComic,
  onJump: triggerJump,
  onAttack: triggerAttack,
  onSpecial: triggerSpecial,
  onSwap: dir => swapHero(dir),
  onPause: () => {
    pauseGame();
    resetPauseFocus();
  },
  onPauseStep: stepPauseFocus,
  onPauseSelect: activatePauseFocus,
  onResume: resumeGame,
  onRestart: restartCurrentLevel,
  onQuitMenu: returnToMenu
});
initEngine({
  onHudUpdate: updateHUD,
  onComicStatus: msg => {
    const pill = document.getElementById('comic-preload-status');
    if (pill) pill.textContent = msg;
  },
  onReturnToMenu: buildMenuUI
});

autoBootAssets(statusText => {
  const statusEl = document.getElementById('asset-boot-status');
  if (statusEl) statusEl.textContent = statusText;
});
