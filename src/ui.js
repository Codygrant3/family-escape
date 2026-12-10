import { HEROES, SAGAS, LEVEL_CONFIGS, getHeroById, loadProgress, resetProgress, getTotalStars } from './levels.js';
import { audio } from './audio.js';
import {
  ASSET_SLOTS,
  assets,
  heroSprites,
  heroAnimations,
  getHeroCardArt,
  getHeroPortrait,
  onAssetsUpdated,
  autoBootAssets,
  preloadAllAssets,
  loadImageFromSrc,
  routeBulkFilename,
  exportStandaloneHtml
} from './assets.js';
import { COMIC_ISSUES, comicState, openComicIssue, showRadioBanter } from './comic.js';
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
  swapHero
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
  const portraitsReady = HEROES.some(h => Boolean(getHeroPortrait(h.id)));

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
    statusEl.textContent = hasProgress
      ? `💾 Saved Progress: Lv ${save.highestLevel}/20 • ★ ${totalStars}/60 • Best Score ${save.bestScore}${save.completedGame ? ' • 🏆 Completed!' : ''}`
      : '💾 Progress & 3-star ratings save automatically across sessions.';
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
      const earned = levelStars[cfg.lv] || 0;
      const starsHtml = [1, 2, 3]
        .map(n => `<span class="${n <= earned ? 'star-lit' : 'star-dim'}">★</span>`)
        .join('');
      const chaserStr = (cfg.chaser || '').toUpperCase();
      const tagHtml = cfg.boss
        ? `<span class="mission-tag boss">👑 BOSS</span>`
        : chaserStr.includes('TSUNAMI')
        ? `<span class="mission-tag chase">🌊 CHASE</span>`
        : chaserStr
        ? `<span class="mission-tag chase">🌋 CHASE</span>`
        : '';
      const classes = [
        'mission-tile',
        earned > 0 ? 'completed' : '',
        cfg.lv === activeLv ? 'current-lv' : ''
      ].filter(Boolean).join(' ');

      const bgUrl = getMissionBackdropUrl(cfg.bgKey);
      const count = bgCounts[cfg.bgKey] || 1;
      const idx = bgSeen[cfg.bgKey] || 0;
      bgSeen[cfg.bgKey] = idx + 1;
      const posX = count <= 1 ? 50 : Math.round(14 + (idx / (count - 1)) * 72);
      const bgHtml = bgUrl
        ? `<div class="mission-tile-bg" style="background-image:url('${bgUrl}');background-position:${posX}% center;"></div>`
        : '';

      return `
        <button class="${classes}" data-lv="${cfg.lv}" title="Launch Level ${cfg.lv}: ${cfg.name}">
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

function buildMenuUI() {
  updateSaveUI();
  const sg = document.getElementById('saga-grid');
  if (sg) {
    sg.innerHTML = SAGAS.map(
      s => `
      <button class="saga-pill ${s.id === engineState.selectedSagaId ? 'selected' : ''}" data-saga="${s.id}" title="${s.levels}">
        SAGA ${s.id}: ${s.title.toUpperCase()} <span class="saga-pill-lv">Lv ${s.startLevel}–${s.endLevel}</span>
      </button>
    `
    ).join('');
    sg.querySelectorAll('.saga-pill').forEach(el => {
      el.addEventListener('click', () => {
        setSelectedSaga(Number(el.dataset.saga));
        audio.sfx('page');
        buildMenuUI();
      });
    });
  }

  const hg = document.getElementById('hero-grid');
  if (hg) {
    hg.innerHTML = HEROES.map(h => {
      const cardArt = getHeroCardArt(h.id);
      const portrait = getHeroPortrait(h.id);
      const artHtml = cardArt
        ? `<img src="${cardArt}" alt="${h.name}" />`
        : portrait
        ? `<img src="${portrait}" alt="${h.name}" />`
        : `<div class="hero-art-fallback">${h.icon}</div>`;
      return `
      <div class="hero-card ${h.id === engineState.selectedHeroId ? 'selected' : ''}" data-hero="${h.id}">
        <div class="hero-card-art">${artHtml}</div>
        <div class="hero-ribbon">${h.name.toUpperCase()}</div>
        <div class="hero-ability-label">ABILITY:</div>
        <div class="hero-ability-name">${h.ability || h.role}</div>
        <div class="hero-desc">${h.desc}</div>
        <div class="p1-select-badge">P1 SELECT</div>
      </div>
    `;
    }).join('');
    hg.querySelectorAll('.hero-card').forEach(el => {
      el.addEventListener('click', () => {
        setSelectedHero(el.dataset.hero);
        audio.sfx('heal');
        buildMenuUI();
      });
    });
  }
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

  document.getElementById('btn-start-game').addEventListener('click', startMission);
  const contBtn = document.getElementById('btn-continue-game');
  if (contBtn) contBtn.addEventListener('click', continueMission);
  const resetBtn = document.getElementById('btn-reset-save');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      resetProgress();
      updateSaveUI();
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

  document.getElementById('btn-pause').addEventListener('click', pauseGame);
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
    if (assetOpen || missionsOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (missionsOpen) closeMissionsModal();
        if (assetOpen) document.getElementById('asset-overlay')?.classList.add('hidden');
      }
      return;
    }

    if (engineState.gameState === 'menu') {
      const curIdx = HEROES.findIndex(h => h.id === engineState.selectedHeroId);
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
      } else if (e.code === 'Enter') {
        e.preventDefault();
        startMission();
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

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      keys.up = true;
      triggerJump();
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
      if (engineState.gameState === 'playing') pauseGame();
      else if (engineState.gameState === 'paused') resumeGame();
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
  getTotalStars
};

// Boot synchronously
bindUI();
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
