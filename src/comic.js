import { HEROES, getHeroById, getSagaById, loadProgress, getTotalCollectibles } from './levels.js';
import { audio } from './audio.js';
import { assets, getHeroAnimFrame, getHeroPortrait, getHeroSprite, loadAssetByKey, preloadSagaAssets } from './assets.js';
import { drawAnimatedHero } from './heroes.js';
import { COMIC_SCRIPTS, COMIC_PANEL_RECTS, RADIO_CALLOUTS, RADIO_CALLOUT_MS, BONUS_COMICS, LEVEL_CONFIGS } from './config.js';

/* =========================================================================
   GRAPHIC NOVEL COMIC READER (ISSUES #1–#5 EPILOGUE + 3 BONUS MINI-COMICS)
   & IN-GAME RADIO BANTER (#10)
   ========================================================================= */
const PANEL_RECTS = COMIC_PANEL_RECTS;
const DOG_SPEAKERS = new Set(['scooby', 'brigitte', 'charlie']);
const BONUS_IDS = ['bonus_1', 'bonus_2', 'bonus_3'];

const ISSUE_SOUNDSCAPE_MAP = {
  comic_1: 'suburbs',
  comic_2: 'storm',
  comic_3: 'cyber',
  comic_4: 'rift',
  comic_5: 'dawn'
};

const SAGA_OST_TRACKS = {
  1: 'saga1_suburbs',
  2: 'saga2_disaster',
  3: 'saga3_cyber',
  4: 'saga4_rift'
};

function preloadOstTrack(trackKey) {
  if (!trackKey || typeof audio.preloadTrackKey !== 'function') return;
  try {
    Promise.resolve(audio.preloadTrackKey(trackKey)).catch(() => null);
  } catch (_) {}
}

const BONUS_PANEL_SFX = {
  bonus_1: ['page', 'ufo', 'collect'],
  bonus_2: ['whoosh', 'bzzzt', 'swap'],
  bonus_3: ['switch_click', 'charge_ready', 'charged_shot']
};

const EXTRA_SPEAKERS = {
  rescue_tech: {
    id: 'rescue_tech',
    name: 'Rescue Tech',
    role: 'Camp Command',
    color: '#14b8a6',
    icon: '📡'
  },
  all: {
    id: 'all',
    name: 'All Together',
    role: 'Family Rescue Squad',
    color: '#facc15',
    icon: '⭐'
  }
};

function getSpeakerProfile(speakerId) {
  if (EXTRA_SPEAKERS[speakerId]) return EXTRA_SPEAKERS[speakerId];
  return getHeroById(speakerId);
}

// Verbatim Issues #1–#5 script lives in ./config.js (COMIC_SCRIPTS)
export const COMIC_ISSUES = COMIC_SCRIPTS;
export { BONUS_COMICS };

export function isBonusComicUnlocked(bonusId, save = null) {
  const bonus = BONUS_COMICS[bonusId];
  if (!bonus) return false;
  const s = save || loadProgress();
  if (s?.settings?.unlockAll) return true;
  return getTotalCollectibles(s) >= (bonus.reqBones ?? 999);
}

function buildNormalizedBonusIssue(bonusKey) {
  const b = BONUS_COMICS[bonusKey];
  if (!b) return null;
  const sfxKinds = BONUS_PANEL_SFX[bonusKey] || ['page', 'page', 'page'];
  const panels = [
    {
      cam: PANEL_RECTS[0],
      narrator: b.openingNarrator || b.subtitle || '',
      sfxText: null,
      sfxKind: 'page',
      bubbles: []
    },
    ...(b.panels || []).slice(0, 3).map((p, idx) => ({
      cam: PANEL_RECTS[idx + 1] || PANEL_RECTS[3],
      narrator: p.title ? `${p.title.toUpperCase()} — ${p.narrator || ''}` : (p.narrator || ''),
      sfxText: p.sfx || null,
      sfxColor: p.sfxColor || '#facc15',
      sfxKind: sfxKinds[idx] || 'page',
      bubbles: (p.lines || []).map(line => ({
        heroId: line.speaker,
        text: line.text
      }))
    }))
  ];
  return {
    id: bonusKey,
    comicKey: bonusKey,
    sagaId: bonusKey === 'bonus_2' ? 2 : bonusKey === 'bonus_3' ? 3 : 1,
    isBonus: true,
    isEpilogue: false,
    issueNum: b.issueNum,
    reqBones: b.reqBones,
    theme: b.theme,
    soundscape: b.soundscape || 'suburbs',
    title: b.title,
    subtitle: b.subtitle,
    panels
  };
}

function getActiveIssueData() {
  if (typeof comicState.comicKey === 'string' && comicState.comicKey.startsWith('bonus_')) {
    return buildNormalizedBonusIssue(comicState.comicKey) || COMIC_ISSUES[1];
  }
  return COMIC_ISSUES[comicState.issueId] || COMIC_ISSUES[1];
}

function resolveSoundscapeTheme(issue) {
  if (!issue) return 'suburbs';
  if (issue.soundscape) return issue.soundscape;
  if (issue.comicKey && ISSUE_SOUNDSCAPE_MAP[issue.comicKey]) {
    return ISSUE_SOUNDSCAPE_MAP[issue.comicKey];
  }
  const byId = { 1: 'suburbs', 2: 'storm', 3: 'cyber', 4: 'rift', 5: 'dawn' };
  return byId[issue.id] || 'suburbs';
}

/* =========================================================================
   NON-INTRUSIVE IN-GAME RADIO CALLOUTS (MID-LEVEL BANTER — AUTO-DISMISS 3s)
   ========================================================================= */
export const RADIO_BANTER = RADIO_CALLOUTS;

/* =========================================================================
   COMIC READER STATE, TYPEWRITER ENGINE & ISSUE #5 / BONUS COMIC RENDERERS
   ========================================================================= */
export const comicState = {
  active: false,
  issueId: 1,
  comicKey: 'comic_1',
  sagaId: 1,
  targetLevel: 1,
  galleryMode: false,
  finalScore: 0,
  panelIdx: 0,
  cam: { x: 0, y: 0, w: 1, h: 1 },
  preloaded: false
};

let typewriterTimer = null;
let epilogueBuffer = null;
let epilogueBufferScore = -1;
let epilogueAssetsSig = '';
const bonusBuffers = {};
let statusCallback = () => {};

function stopTypewriter() {
  if (typewriterTimer) {
    clearInterval(typewriterTimer);
    typewriterTimer = null;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderIssueSwitcher() {
  const switcher = document.getElementById('comic-issue-tabs');
  if (!switcher) return;

  const save = loadProgress();
  const totalBones = getTotalCollectibles(save);
  const ids = [1, 2, 3, 4, 5];

  const mainTabsHtml = ids
    .map(id => {
      const label = id === 5 ? 'Ep. #5' : `#${id}`;
      const active = !String(comicState.comicKey || '').startsWith('bonus_') && id === comicState.issueId ? 'active' : '';
      return `<button class="comic-issue-pill ${active}" data-issue="${id}">${label}</button>`;
    })
    .join('');

  const bonusTabsHtml = BONUS_IDS.map(bonusId => {
    const bonus = BONUS_COMICS[bonusId];
    if (!bonus) return '';
    const unlocked = isBonusComicUnlocked(bonusId, save);
    const active = comicState.comicKey === bonusId ? 'active' : '';
    const lockedClass = unlocked ? '' : 'locked';
    const tooltip = unlocked
      ? `${bonus.title} (Unlocked)`
      : `Requires ${bonus.reqBones} Golden Bones (${totalBones}/${bonus.reqBones})`;
    return `<button class="comic-issue-pill comic-bonus-pill bonus ${active} ${lockedClass}" data-bonus="${bonusId}" data-comic-key="${bonusId}" data-locked="${unlocked ? '0' : '1'}" title="${escapeHtml(tooltip)}">🦴 ${escapeHtml(bonus.issueNum)}</button>`;
  }).join('');

  switcher.innerHTML = mainTabsHtml + bonusTabsHtml;

  switcher.querySelectorAll('.comic-issue-pill[data-issue]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextId = Number(btn.dataset.issue);
      const saga = getSagaById(Math.min(4, nextId));
      openComicIssue({
        issueId: nextId,
        comicKey: `comic_${nextId}`,
        targetLevel: nextId === 5 ? 20 : saga.startLevel,
        galleryMode: comicState.galleryMode || nextId === 5,
        finalScore: comicState.finalScore,
        onStatus: statusCallback
      });
    });
  });

  switcher.querySelectorAll('.comic-issue-pill[data-bonus]').forEach(btn => {
    btn.addEventListener('click', () => {
      const bonusId = btn.dataset.bonus;
      const bonus = BONUS_COMICS[bonusId];
      if (!bonus) return;
      const freshSave = loadProgress();
      if (!isBonusComicUnlocked(bonusId, freshSave)) {
        const have = getTotalCollectibles(freshSave);
        audio.sfx('hit');
        statusCallback(`🔒 ${bonus.title} — Requires ${bonus.reqBones} Golden Bones (${have}/${bonus.reqBones}) or Family Mode`);
        return;
      }
      openComicIssue({
        comicKey: bonusId,
        targetLevel: comicState.targetLevel || 1,
        galleryMode: comicState.galleryMode,
        finalScore: comicState.finalScore,
        onStatus: statusCallback
      });
    });
  });
}

function updateComicControlsUI() {
  const issue = getActiveIssueData();
  const totalPanels = issue.panels.length;
  const isLaunchStep = comicState.panelIdx >= totalPanels;
  const nextBtn = document.getElementById('btn-comic-panel');
  const prevBtn = document.getElementById('btn-comic-prev');
  const playBtn = document.getElementById('btn-comic-play');
  const dotsEl = document.getElementById('comic-panel-dots');
  const launchOverlay = document.getElementById('comic-launch-overlay');
  const launchKicker = document.getElementById('comic-launch-kicker');
  const launchTitle = document.getElementById('comic-launch-title');
  const launchHeroBtn = document.getElementById('btn-comic-launch-hero');
  const launchHint = document.getElementById('comic-launch-hint');

  if (prevBtn) {
    prevBtn.disabled = comicState.panelIdx === 0;
  }
  if (nextBtn) {
    if (isLaunchStep) {
      nextBtn.textContent = `↺ Replay Panels`;
    } else {
      nextBtn.textContent = `Next Panel ➔ (${comicState.panelIdx + 1}/${totalPanels})`;
    }
  }

  let launchLabel = `▶ Launch Lv ${comicState.targetLevel}`;
  let launchDisabled = false;
  if (issue.isEpilogue) {
    launchLabel = '🏠 Main Menu';
    launchDisabled = false;
  } else if (!comicState.preloaded) {
    launchLabel = `⏳ Caching Saga ${issue.sagaId}...`;
    launchDisabled = true;
  }

  if (playBtn) {
    playBtn.disabled = launchDisabled;
    playBtn.textContent = launchLabel;
    playBtn.classList.toggle('btn-start-mission', isLaunchStep && !launchDisabled);
  }

  if (launchOverlay) {
    launchOverlay.classList.toggle('hidden', !isLaunchStep);
    if (isLaunchStep) {
      if (launchKicker) {
        launchKicker.textContent = issue.isBonus
          ? '🦴 BONUS ISSUE COMPLETE'
          : issue.isEpilogue
            ? '🏆 EPILOGUE COMPLETE'
            : `📖 ISSUE #${issue.issueNum ?? issue.id} COMPLETE`;
      }
      if (launchTitle) {
        launchTitle.textContent = issue.isEpilogue
          ? 'DAWN ON MAPLE STREET'
          : `SAGA ${issue.sagaId} • LEVEL ${comicState.targetLevel}`;
      }
      if (launchHeroBtn) {
        launchHeroBtn.disabled = launchDisabled;
        launchHeroBtn.textContent = issue.isEpilogue
          ? '🏠 RETURN TO MAIN MENU'
          : launchDisabled
            ? `⏳ CACHING SAGA ${issue.sagaId}...`
            : `▶ LAUNCH LEVEL ${comicState.targetLevel}`;
      }
      if (launchHint) {
        launchHint.innerHTML = issue.isEpilogue
          ? 'Press <b>Enter</b> / <b>Space</b> / <b>A</b> for Main Menu &nbsp;•&nbsp; <b>◀ Prev</b> to revisit Panel 4'
          : 'Press <b>Enter</b> / <b>Space</b> / <b>A</b> to launch &nbsp;•&nbsp; <b>◀ Prev</b> to revisit Panel 4';
      }
    }
  }

  if (dotsEl) {
    dotsEl.innerHTML = issue.panels
      .map((_, i) => `<span class="comic-dot ${isLaunchStep || i === comicState.panelIdx ? 'active' : ''}"></span>`)
      .join('');
  }
  renderIssueSwitcher();
}

function syncPanelNarrativeUI() {
  stopTypewriter();
  audio.stopVoiceClip?.();
  const issue = getActiveIssueData();
  const totalPanels = issue.panels.length;
  const narratorEl = document.getElementById('comic-narrator-box');
  const sfxEl = document.getElementById('comic-sfx-burst');
  const bubblesEl = document.getElementById('comic-bubbles');

  if (comicState.panelIdx >= totalPanels) {
    if (narratorEl) narratorEl.classList.add('hidden');
    if (sfxEl) sfxEl.classList.add('hidden');
    if (bubblesEl) bubblesEl.innerHTML = '';
    audio.sfx('heal');
    updateComicControlsUI();
    return;
  }

  const panel = issue.panels[comicState.panelIdx] || issue.panels[0];

  // Play panel-synced comic sound effect
  if (panel.sfxKind) {
    audio.sfx(panel.sfxKind);
  }

  // Trigger Studio Voice Acting clip for main Issues #1-#5 (bonus comics stay on retro blips)
  const mainIssueNum = !issue.isBonus ? Number(issue.issueNum ?? issue.id) : NaN;
  const isMainIssue = Number.isInteger(mainIssueNum) && mainIssueNum >= 1 && mainIssueNum <= 5;
  const primarySpeaker = panel.bubbles?.[0]?.heroId || 'narrator';
  let suppressTypewriterBlips = false;
  let skipFirstTypewriterBlip = false;

  if (isMainIssue && typeof audio.playVoiceClip === 'function') {
    const clipKey = `comic_${mainIssueNum}_p${comicState.panelIdx}`;
    const isStudio = audio.voiceMode === 'studio';
    suppressTypewriterBlips = isStudio;
    skipFirstTypewriterBlip = !isStudio;
    const voicePromise = audio.playVoiceClip(clipKey, primarySpeaker, 2);
    if (voicePromise && typeof voicePromise.then === 'function') {
      voicePromise
        .then(playedStudio => {
          if (!playedStudio) {
            suppressTypewriterBlips = false;
          }
        })
        .catch(() => {
          suppressTypewriterBlips = false;
        });
    }
  }

  // SFX starburst callout
  if (sfxEl) {
    if (panel.sfxText) {
      sfxEl.textContent = panel.sfxText;
      sfxEl.style.setProperty('--sfx-color', panel.sfxColor || '#facc15');
      sfxEl.classList.remove('hidden', 'pop');
      void sfxEl.offsetWidth;
      sfxEl.classList.add('pop');
    } else {
      sfxEl.classList.add('hidden');
      sfxEl.classList.remove('pop');
    }
  }

  // Narrator yellow caption box
  const narratorFull = panel.narrator || '';
  if (narratorEl) {
    narratorEl.textContent = '';
    narratorEl.classList.toggle('hidden', !narratorFull);
  }

  // Speech bubbles with real character portraits & optional acting cues
  const bubbleTargets = [];
  if (bubblesEl) {
    const bubbles = panel.bubbles || [];
    bubblesEl.classList.toggle('compact', bubbles.length >= 3);
    bubblesEl.innerHTML = bubbles
      .map((b, idx) => {
        const speaker = getSpeakerProfile(b.heroId);
        const portrait = getHeroPortrait(b.heroId);
        const avatarHtml = portrait
          ? `<img src="${portrait}" alt="${escapeHtml(speaker.name)}" />`
          : `<span>${speaker.icon}</span>`;
        const sideClass = idx % 2 === 1 ? 'bubble-right' : 'bubble-left';
        const cueHtml = b.cue
          ? `<span class="comic-bubble-cue">(${escapeHtml(b.cue)})</span>`
          : `<span class="comic-bubble-role">• ${escapeHtml(speaker.role)}</span>`;
        return `
          <div class="comic-bubble ${sideClass}" style="--hero-color:${speaker.color}">
            <div class="comic-bubble-avatar">${avatarHtml}</div>
            <div class="comic-bubble-body">
              <div class="comic-bubble-speaker">${escapeHtml(speaker.name.toUpperCase())} ${cueHtml}</div>
              <div class="comic-bubble-text" id="comic-bubble-text-${idx}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    bubbles.forEach((b, idx) => {
      const el = document.getElementById(`comic-bubble-text-${idx}`);
      if (el) bubbleTargets.push({ el, text: b.text, speakerId: b.heroId || 'narrator' });
    });
  }

  // Sequential typewriter reveal across narrator box + speech bubbles with character voice blips
  const queue = [];
  if (narratorEl && narratorFull) queue.push({ el: narratorEl, text: narratorFull, speakerId: 'narrator' });
  bubbleTargets.forEach(t => queue.push(t));

  let qIdx = 0;
  let charIdx = 0;
  let tickCounter = 0;
  let spokenIdx = -1;

  typewriterTimer = setInterval(() => {
    if (!comicState.active || qIdx >= queue.length) {
      stopTypewriter();
      return;
    }
    const cur = queue[qIdx];
    if (spokenIdx !== qIdx) {
      spokenIdx = qIdx;
      if (!suppressTypewriterBlips) {
        if (skipFirstTypewriterBlip) {
          skipFirstTypewriterBlip = false;
        } else {
          const isDog = DOG_SPEAKERS.has(cur.speakerId);
          const initSyllables = isDog ? 2 : cur.speakerId === 'narrator' ? 1 : 2;
          audio.voiceBlip(cur.speakerId, initSyllables);
        }
      }
    }
    charIdx = Math.min(cur.text.length, charIdx + 3);
    cur.el.textContent = cur.text.slice(0, charIdx);
    tickCounter++;
    if (
      !suppressTypewriterBlips &&
      tickCounter % 7 === 0 &&
      !DOG_SPEAKERS.has(cur.speakerId) &&
      charIdx < cur.text.length
    ) {
      audio.voiceBlip(cur.speakerId, 1);
    }
    if (charIdx >= cur.text.length) {
      qIdx++;
      charIdx = 0;
      tickCounter = 0;
    }
  }, 20);

  updateComicControlsUI();
}

export function openComicIssue({
  issueId = 1,
  comicKey = null,
  targetLevel = 1,
  galleryMode = false,
  finalScore = 0,
  onStatus = () => {}
} = {}) {
  // Resolve whether opening a Bonus Mini-Comic (bonus_1..bonus_3) or main Issue #1–#5
  const requestedKey =
    typeof comicKey === 'string' && BONUS_COMICS[comicKey]
      ? comicKey
      : typeof issueId === 'string' && BONUS_COMICS[issueId]
        ? issueId
        : null;

  let issue;
  if (requestedKey) {
    issue = buildNormalizedBonusIssue(requestedKey);
  } else {
    const parsedFromKey =
      typeof comicKey === 'string' && /^comic_([1-5])$/.test(comicKey)
        ? Number(comicKey.slice(6))
        : Number(issueId);
    issue = COMIC_ISSUES[parsedFromKey] || COMIC_ISSUES[1];
  }

  statusCallback = onStatus;

  comicState.active = true;
  comicState.issueId = issue.id;
  comicState.comicKey = issue.comicKey || `comic_${issue.id}`;
  comicState.sagaId = issue.sagaId || 1;
  comicState.targetLevel = targetLevel;
  comicState.galleryMode = galleryMode;
  comicState.finalScore = finalScore;
  comicState.panelIdx = 0;
  comicState.cam = { x: 0, y: 0, w: 1, h: 1 };
  comicState.preloaded = false;

  const menuEl = document.getElementById('menu-overlay');
  const comicEl = document.getElementById('comic-overlay');
  const hudEl = document.getElementById('hud');
  const touchEl = document.getElementById('touch-controls');
  if (menuEl) menuEl.classList.add('hidden');
  if (hudEl) hudEl.style.display = 'none';
  if (touchEl) touchEl.style.display = 'none';
  if (comicEl) comicEl.classList.remove('hidden');

  // Start atmospheric comic reader soundscape for this issue / bonus comic
  audio.startComicSoundscape(resolveSoundscapeTheme(issue));

  // Preload upcoming Saga Studio OST tracks (or softly play Epilogue sunrise theme on Issue #5)
  const isEpilogueIssue = Boolean(issue.isEpilogue || comicState.comicKey === 'comic_5');
  if (isEpilogueIssue) {
    audio.setPaused?.(false);
    audio.playTrackKey?.('victory_dawn', { crossfadeSec: 1.0 });
  } else {
    const targetCfg = LEVEL_CONFIGS[(targetLevel || 1) - 1];
    const targetTrackKey = targetCfg?.musicKey || SAGA_OST_TRACKS[issue.sagaId] || 'saga1_suburbs';
    preloadOstTrack(targetTrackKey);
    const nextCfg = LEVEL_CONFIGS[targetLevel || 1];
    if (nextCfg?.musicKey) preloadOstTrack(nextCfg.musicKey);
    preloadOstTrack('boss_phase1');
    preloadOstTrack('boss_phase2');
  }

  syncPanelNarrativeUI();

  if (issue.isBonus) {
    comicState.preloaded = true;
    delete bonusBuffers[issue.comicKey];
    onStatus(`🦴 ${issue.title} • Soundscape: ${resolveSoundscapeTheme(issue).toUpperCase()}`);
    updateComicControlsUI();
    // Opportunistically warm backdrop assets used in bonus panels without blocking playback
    const warmKeys =
      issue.comicKey === 'bonus_1'
        ? ['saga1_bg', 'heroes']
        : issue.comicKey === 'bonus_2'
          ? ['saga2_bg_1', 'saga2_bg_2', 'heroes']
          : ['saga3_bg_4', 'saga4_bg_1', 'heroes'];
    Promise.all(warmKeys.map(k => loadAssetByKey(k).catch(() => null))).then(() => {
      if (comicState.comicKey === issue.comicKey) {
        delete bonusBuffers[issue.comicKey];
      }
    });
    return;
  }

  if (issue.isEpilogue) {
    onStatus('🏆 Loading Issue #5: Dawn on Maple Street...');
    Promise.all([
      loadAssetByKey('comic_5'),
      loadAssetByKey('saga4_bg_4'),
      loadAssetByKey('saga2_bg_4'),
      loadAssetByKey('saga1_bg')
    ]).then(() => {
      if (comicState.comicKey !== 'comic_5') return;
      comicState.preloaded = true;
      epilogueBuffer = null;
      const scoreTag = finalScore > 0 ? ` • Final Score: ${finalScore}` : '';
      onStatus(`🏆 Issue #5 Epilogue Ready${scoreTag}`);
      updateComicControlsUI();
    });
    return;
  }

  onStatus(`⚡ Preloading Saga ${issue.sagaId}...`);
  preloadSagaAssets(issue.sagaId, (done, total) => {
    if (comicState.comicKey !== issue.comicKey) return;
    if (done < total) {
      onStatus(`⚡ Preloading Saga ${issue.sagaId}... (${done}/${total})`);
    }
  }).then(result => {
    if (comicState.comicKey !== issue.comicKey) return;
    comicState.preloaded = true;
    onStatus(`✅ Ready (60 FPS Locked) • Saga ${issue.sagaId}: ${result.loaded}/${result.total} assets GPU-warmed`);
    updateComicControlsUI();
  });
}

export function advanceComicPanel() {
  if (!comicState.active) return null;
  const issue = getActiveIssueData();
  const totalPanels = issue.panels.length;
  if (comicState.panelIdx >= totalPanels) {
    return issue.isEpilogue || comicState.preloaded ? 'launch' : 'waiting';
  }
  comicState.panelIdx++;
  syncPanelNarrativeUI();
  return comicState.panelIdx >= totalPanels ? 'launch_prompt' : 'panel';
}

export function isComicOnLaunchStep() {
  if (!comicState.active) return false;
  const issue = getActiveIssueData();
  return comicState.panelIdx >= issue.panels.length;
}

export function replayComicPanels() {
  if (!comicState.active) return;
  comicState.panelIdx = 0;
  syncPanelNarrativeUI();
}

export function prevComicPanel() {
  if (!comicState.active) return;
  if (comicState.panelIdx <= 0) return;
  comicState.panelIdx--;
  syncPanelNarrativeUI();
}

export function closeComicReader() {
  stopTypewriter();
  audio.stopVoiceClip?.();
  audio.stopComicSoundscape();
  comicState.active = false;
  document.getElementById('comic-launch-overlay')?.classList.add('hidden');
  const comicEl = document.getElementById('comic-overlay');
  if (comicEl) comicEl.classList.add('hidden');
}

/* =========================================================================
   SHARED COMIC ILLUSTRATION HELPERS
   ========================================================================= */
function drawCoverImage(g, img, x, y, w, h, fallbackA, fallbackB) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (img) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    g.drawImage(img, x + (w - dw) * 0.5, y + (h - dh) * 0.5, dw, dh);
  } else {
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, fallbackA);
    grad.addColorStop(1, fallbackB);
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
  }
  g.restore();
}

function drawComicHalftone(g, x, y, w, h, color = 'rgba(9,13,22,0.12)', spacing = 14, radius = 2.1) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = color;
  for (let py = y + spacing * 0.5; py < y + h; py += spacing) {
    const offset = Math.floor((py - y) / spacing) % 2 === 0 ? 0 : spacing * 0.5;
    for (let px = x + offset; px < x + w; px += spacing) {
      g.beginPath();
      g.arc(px, py, radius, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawComicHero(g, heroId, cx, footY, targetHeight, opts = {}) {
  const { flipX = false, angle = 0, glowColor = null, pose = {} } = opts;
  const animFrame = getHeroAnimFrame(heroId, {
    vx: pose.vx ?? 0,
    vy: pose.vy ?? 0,
    onGround: pose.grounded ?? true,
    atkTimer: pose.atkTimer ?? 0,
    specialTimer: pose.atkTimer ?? 0,
    elapsed: pose.walkPhase ?? 0.35
  });
  const sp = animFrame || getHeroSprite(heroId, -1);

  g.save();
  g.translate(cx, footY);
  if (angle) g.rotate(angle);
  if (flipX) g.scale(-1, 1);

  if (glowColor) {
    const rad = g.createRadialGradient(0, -targetHeight * 0.45, 6, 0, -targetHeight * 0.45, targetHeight * 0.72);
    rad.addColorStop(0, glowColor);
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.beginPath();
    g.ellipse(0, -targetHeight * 0.45, targetHeight * 0.58, targetHeight * 0.65, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Ground contact shadow
  g.fillStyle = 'rgba(9, 13, 22, 0.35)';
  g.beginPath();
  g.ellipse(0, 2, targetHeight * 0.34, Math.max(5, targetHeight * 0.065), 0, 0, Math.PI * 2);
  g.fill();

  if (sp) {
    const sw = sp.naturalWidth || sp.width;
    const sh = sp.naturalHeight || sp.height;
    const dw = targetHeight * (sw / Math.max(1, sh));
    g.drawImage(sp, -dw * 0.5, -targetHeight, dw, targetHeight);
  } else {
    const isDog = DOG_SPEAKERS.has(heroId);
    const baseH = isDog ? 62 : 98;
    const sc = targetHeight / baseH;
    g.scale(sc, sc);
    drawAnimatedHero(g, heroId, {
      vx: pose.vx ?? 0,
      vy: pose.vy ?? 0,
      grounded: pose.grounded ?? true,
      walkPhase: pose.walkPhase ?? 0.6,
      elapsed: 0.4,
      atkTimer: pose.atkTimer ?? 0,
      odActive: Boolean(pose.odActive)
    });
  }
  g.restore();
}

function drawInkStarburst(g, cx, cy, outerR, innerR, spikes, fill, stroke = '#090d16') {
  g.save();
  g.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 3.5;
  g.strokeStyle = stroke;
  g.stroke();
  g.restore();
}

function drawGoldenBoneIcon(g, cx, cy, scale = 1, angle = 0) {
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.scale(scale, scale);
  g.fillStyle = '#facc15';
  g.strokeStyle = '#090d16';
  g.lineWidth = 2.6;
  const drawKnob = (kx, ky) => {
    g.beginPath();
    g.arc(kx, ky, 5.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  };
  g.fillRect(-13, -4, 26, 8);
  g.strokeRect(-13, -4, 26, 8);
  drawKnob(-14, -4.5);
  drawKnob(-14, 4.5);
  drawKnob(14, -4.5);
  drawKnob(14, 4.5);
  g.fillStyle = '#fef08a';
  g.fillRect(-10, -2, 20, 3);
  g.restore();
}

function drawMiniUfo(g, cx, cy, scale = 1, beam = false) {
  g.save();
  g.translate(cx, cy);
  g.scale(scale, scale);
  if (beam) {
    const bg = g.createLinearGradient(0, 10, 0, 140);
    bg.addColorStop(0, 'rgba(74, 222, 128, 0.55)');
    bg.addColorStop(1, 'rgba(74, 222, 128, 0)');
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(-18, 10);
    g.lineTo(18, 10);
    g.lineTo(66, 145);
    g.lineTo(-66, 145);
    g.closePath();
    g.fill();
  }
  // Glass dome
  g.fillStyle = '#67e8f9';
  g.strokeStyle = '#090d16';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, -8, 22, 14, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.stroke();
  // Saucer body
  g.fillStyle = '#94a3b8';
  g.beginPath();
  g.ellipse(0, 2, 46, 14, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Neon lights
  [-28, -10, 10, 28].forEach(lx => {
    g.fillStyle = '#4ade80';
    g.beginPath();
    g.arc(lx, 3, 4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });
  g.restore();
}

/* =========================================================================
   BESPOKE 16:9 3-PANEL GRAPHIC-NOVEL RENDERER FOR BONUS MINI-COMICS (#10)
   Layout strictly matches COMIC_PANEL_RECTS:
   Panel 1 (20,20,610,326), Panel 2 (20,366,610,334), Panel 3 (650,20,610,680)
   ========================================================================= */
function buildBonusComicCanvas(bonusKey) {
  const bonus = BONUS_COMICS[bonusKey];
  if (!bonus) return null;

  const sig = `${bonusKey}-${Boolean(assets.saga1_bg)}-${Boolean(assets.saga2_bg_1)}-${Boolean(assets.saga2_bg_2)}-${Boolean(assets.saga3_bg_4)}-${Boolean(assets.saga4_bg_1)}-${HEROES.map((h, i) => Boolean(getHeroSprite(h.id, i))).join('')}`;
  if (bonusBuffers[bonusKey] && bonusBuffers[bonusKey].sig === sig) {
    return bonusBuffers[bonusKey].canvas;
  }

  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 720;
  const g = c.getContext('2d');

  // Cream graphic-novel paper backing
  g.fillStyle = '#fef9c3';
  g.fillRect(0, 0, 1280, 720);

  const P1 = { x: 20, y: 20, w: 610, h: 326 };
  const P2 = { x: 20, y: 366, w: 610, h: 334 };
  const P3 = { x: 650, y: 20, w: 610, h: 680 };

  const clipPanel = (p, fn) => {
    g.save();
    g.beginPath();
    g.rect(p.x, p.y, p.w, p.h);
    g.clip();
    fn(p);
    g.restore();
  };

  if (bonusKey === 'bonus_1') {
    /* -------------------------------------------------------------------
       BONUS #1: THE DOGS' MIDNIGHT SNACK HEIST (Maple Street Kitchen)
       ------------------------------------------------------------------- */
    // Panel 1: Pantry Recon
    clipPanel(P1, p => {
      const wallGrad = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      wallGrad.addColorStop(0, '#312e81');
      wallGrad.addColorStop(0.65, '#4338ca');
      wallGrad.addColorStop(1, '#1e1b4b');
      g.fillStyle = wallGrad;
      g.fillRect(p.x, p.y, p.w, p.h);
      drawComicHalftone(g, p.x, p.y, p.w, p.h, 'rgba(255,255,255,0.06)', 16, 2);

      // Checkered kitchen floor
      const floorY = p.y + 242;
      g.fillStyle = '#f8fafc';
      g.fillRect(p.x, floorY, p.w, p.h - 242);
      g.fillStyle = '#1e293b';
      for (let rx = p.x; rx < p.x + p.w; rx += 46) {
        g.fillRect(rx, floorY, 23, 42);
        g.fillRect(rx + 23, floorY + 42, 23, 44);
      }

      // Teal Retro Refrigerator (left)
      g.fillStyle = '#0d9488';
      g.strokeStyle = '#090d16';
      g.lineWidth = 4;
      g.fillRect(p.x + 26, p.y + 84, 136, 174);
      g.strokeRect(p.x + 26, p.y + 84, 136, 174);
      g.beginPath();
      g.moveTo(p.x + 26, p.y + 144);
      g.lineTo(p.x + 162, p.y + 144);
      g.stroke();
      g.fillStyle = '#e2e8f0';
      g.fillRect(p.x + 142, p.y + 104, 8, 28);
      g.fillRect(p.x + 142, p.y + 158, 8, 42);

      // Kitchen Counter & Top Pantry Shelf (right)
      g.fillStyle = '#92400e';
      g.fillRect(p.x + 370, p.y + 168, 224, 88);
      g.strokeRect(p.x + 370, p.y + 168, 224, 88);
      g.fillStyle = '#fde68a';
      g.fillRect(p.x + 362, p.y + 158, 238, 16);
      g.strokeRect(p.x + 362, p.y + 158, 238, 16);

      // Top Shelf + Glowing Peanut Butter Biscuits Jar
      g.fillStyle = '#78350f';
      g.fillRect(p.x + 388, p.y + 100, 196, 14);
      g.strokeRect(p.x + 388, p.y + 100, 196, 14);
      const jarGlow = g.createRadialGradient(p.x + 486, p.y + 72, 6, p.x + 486, p.y + 72, 68);
      jarGlow.addColorStop(0, 'rgba(250, 204, 21, 0.7)');
      jarGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      g.fillStyle = jarGlow;
      g.beginPath();
      g.arc(p.x + 486, p.y + 72, 68, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f59e0b';
      g.fillRect(p.x + 462, p.y + 52, 48, 48);
      g.strokeRect(p.x + 462, p.y + 52, 48, 48);
      g.fillStyle = '#dc2626';
      g.fillRect(p.x + 458, p.y + 42, 56, 12);
      g.strokeRect(p.x + 458, p.y + 42, 56, 12);
      drawGoldenBoneIcon(g, p.x + 486, p.y + 76, 0.72, -0.2);

      // Recon dotted sightline from Charlie to biscuit jar
      g.save();
      g.strokeStyle = '#22c55e';
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.moveTo(p.x + 258, p.y + 218);
      g.lineTo(p.x + 462, p.y + 82);
      g.stroke();
      g.restore();

      // Dogs in recon formation
      drawComicHero(g, 'charlie', p.x + 240, p.y + 300, 108, { pose: { vx: 120 } });
      drawComicHero(g, 'scooby', p.x + 345, p.y + 306, 120, { pose: { vx: 40 } });
      drawComicHero(g, 'brigitte', p.x + 445, p.y + 306, 82, { flipX: true });
    });

    // Panel 2: Sonic Distraction!
    clipPanel(P2, p => {
      const grad = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#1e3a5f');
      grad.addColorStop(1, '#312e81');
      g.fillStyle = grad;
      g.fillRect(p.x, p.y, p.w, p.h);

      // Backyard window with UFO sweeping green beam!
      g.fillStyle = '#0b1120';
      g.strokeStyle = '#090d16';
      g.lineWidth = 5;
      g.fillRect(p.x + 34, p.y + 32, 230, 168);
      g.strokeRect(p.x + 34, p.y + 32, 230, 168);
      drawMiniUfo(g, p.x + 150, p.y + 82, 0.95, true);
      // Window muntins
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 4;
      g.strokeRect(p.x + 34, p.y + 32, 230, 168);
      g.beginPath();
      g.moveTo(p.x + 149, p.y + 32);
      g.lineTo(p.x + 149, p.y + 200);
      g.moveTo(p.x + 34, p.y + 116);
      g.lineTo(p.x + 264, p.y + 116);
      g.stroke();

      // Pantry door popping open on the right
      g.fillStyle = '#b45309';
      g.strokeStyle = '#090d16';
      g.lineWidth = 4;
      g.fillRect(p.x + 454, p.y + 42, 138, 250);
      g.strokeRect(p.x + 454, p.y + 42, 138, 250);
      // Sparkling golden treats spilling out
      drawGoldenBoneIcon(g, p.x + 432, p.y + 116, 0.95, -0.45);
      drawGoldenBoneIcon(g, p.x + 392, p.y + 154, 0.85, 0.35);
      drawGoldenBoneIcon(g, p.x + 450, p.y + 186, 0.9, -0.2);

      // Brigitte's Orange Sonic Bark Rings
      [48, 86, 128].forEach((r, idx) => {
        g.save();
        g.strokeStyle = idx === 0 ? '#facc15' : '#f97316';
        g.lineWidth = 5 - idx;
        g.beginPath();
        g.arc(p.x + 332, p.y + 178, r, -0.9, 0.9);
        g.stroke();
        g.restore();
      });

      // Floor + heroes
      g.fillStyle = '#334155';
      g.fillRect(p.x, p.y + 264, p.w, 70);
      drawComicHero(g, 'brigitte', p.x + 306, p.y + 220, 92, {
        angle: -0.1,
        glowColor: 'rgba(249,115,22,0.55)',
        pose: { grounded: false, atkTimer: 0.2 }
      });
      drawComicHero(g, 'scooby', p.x + 188, p.y + 312, 126, { pose: { vx: 140 } });
    });

    // Panel 3 (Tall Splash): Squad Ready on the Maple Street Porch
    clipPanel(P3, p => {
      drawCoverImage(g, assets.saga1_bg?.img, p.x, p.y, p.w, p.h, '#1e1b4b', '#312e81');
      const tint = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      tint.addColorStop(0, 'rgba(30, 27, 75, 0.35)');
      tint.addColorStop(0.6, 'rgba(74, 222, 128, 0.12)');
      tint.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
      g.fillStyle = tint;
      g.fillRect(p.x, p.y, p.w, p.h);

      // Hovering UFOs in twilight sky
      drawMiniUfo(g, p.x + 470, p.y + 135, 1.15, true);
      drawMiniUfo(g, p.x + 180, p.y + 185, 0.72, false);

      // Action speed burst behind the squad
      drawInkStarburst(g, p.x + 310, p.y + 475, 250, 170, 14, 'rgba(250, 204, 21, 0.22)', 'rgba(250, 204, 21, 0.65)');

      // Porch steps / street line
      g.fillStyle = '#1e293b';
      g.fillRect(p.x, p.y + 605, p.w, 75);
      g.strokeStyle = '#090d16';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(p.x, p.y + 605);
      g.lineTo(p.x + p.w, p.y + 605);
      g.stroke();

      // Golden biscuits flying joyfully
      drawGoldenBoneIcon(g, p.x + 165, p.y + 425, 1.0, -0.35);
      drawGoldenBoneIcon(g, p.x + 485, p.y + 445, 0.9, 0.4);

      // Cody raising shield + 3 super-fueled dogs sprinting into action
      drawComicHero(g, 'cody', p.x + 475, p.y + 625, 255, { flipX: true, pose: { atkTimer: 0.2 } });
      drawComicHero(g, 'scooby', p.x + 150, p.y + 632, 152, { glowColor: 'rgba(250,204,21,0.4)', pose: { vx: 220 } });
      drawComicHero(g, 'charlie', p.x + 285, p.y + 640, 138, { glowColor: 'rgba(34,197,94,0.35)', pose: { vx: 250 } });
      drawComicHero(g, 'brigitte', p.x + 368, p.y + 644, 102, { glowColor: 'rgba(249,115,22,0.4)', pose: { vx: 210 } });
    });
  } else if (bonusKey === 'bonus_2') {
    /* -------------------------------------------------------------------
       BONUS #2: SHEP'S TURBO-DASH SHORTCUT (Storm Rooftops -> Escape SUV)
       ------------------------------------------------------------------- */
    // Panel 1: Hydrant Launch over Rooftops
    clipPanel(P1, p => {
      drawCoverImage(g, assets.saga2_bg_1?.img, p.x, p.y, p.w, p.h, '#451a03', '#c2410c');
      g.fillStyle = 'rgba(15, 23, 42, 0.35)';
      g.fillRect(p.x, p.y, p.w, p.h);

      // Suburban rooftop silhouette
      g.fillStyle = '#334155';
      g.strokeStyle = '#090d16';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(p.x + 360, p.y + 235);
      g.lineTo(p.x + 495, p.y + 156);
      g.lineTo(p.x + 620, p.y + 235);
      g.lineTo(p.x + 620, p.y + 335);
      g.lineTo(p.x + 360, p.y + 335);
      g.closePath();
      g.fill();
      g.stroke();

      // Bursting Red Fire Hydrant + towering blue water geyser
      const geyser = g.createLinearGradient(p.x + 200, p.y + 290, p.x + 275, p.y + 60);
      geyser.addColorStop(0, '#38bdf8');
      geyser.addColorStop(0.6, '#bae6fd');
      geyser.addColorStop(1, 'rgba(255,255,255,0.2)');
      g.fillStyle = geyser;
      g.beginPath();
      g.moveTo(p.x + 190, p.y + 272);
      g.quadraticCurveTo(p.x + 215, p.y + 145, p.x + 310, p.y + 84);
      g.lineTo(p.x + 340, p.y + 114);
      g.quadraticCurveTo(p.x + 245, p.y + 175, p.x + 225, p.y + 272);
      g.closePath();
      g.fill();

      g.fillStyle = '#ef4444';
      g.fillRect(p.x + 190, p.y + 266, 34, 50);
      g.strokeRect(p.x + 190, p.y + 266, 34, 50);
      g.fillRect(p.x + 183, p.y + 274, 48, 12);
      g.strokeRect(p.x + 183, p.y + 274, 48, 12);

      // Shep launching skyward + Megan calling after him
      drawComicHero(g, 'megan', p.x + 98, p.y + 314, 178, { pose: { vx: 40 } });
      drawComicHero(g, 'shep', p.x + 355, p.y + 210, 155, {
        angle: 0.16,
        glowColor: 'rgba(250,204,21,0.55)',
        pose: { grounded: false, vx: 320, vy: -240, odActive: true }
      });
    });

    // Panel 2: Racing the Lightning
    clipPanel(P2, p => {
      const grad = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#1e3a8a');
      grad.addColorStop(1, '#7c2d12');
      g.fillStyle = grad;
      g.fillRect(p.x, p.y, p.w, p.h);

      // Comic diagonal golden speed lines
      g.save();
      g.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      g.lineWidth = 4;
      for (let i = 0; i < 16; i++) {
        const sy = p.y + 18 + i * 21;
        g.beginPath();
        g.moveTo(p.x, sy);
        g.lineTo(p.x + p.w, sy - 42);
        g.stroke();
      }
      g.restore();

      // Lightning bolt crackling across sky
      g.save();
      g.strokeStyle = '#facc15';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(p.x + 65, p.y + 195);
      g.lineTo(p.x + 195, p.y + 145);
      g.lineTo(p.x + 178, p.y + 182);
      g.lineTo(p.x + 345, p.y + 135);
      g.lineTo(p.x + 480, p.y + 150);
      g.stroke();
      g.restore();

      // Spinning UFO & tumbling quake boulder
      drawMiniUfo(g, p.x + 160, p.y + 94, 0.85, false);
      g.fillStyle = '#57534e';
      g.strokeStyle = '#090d16';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(p.x + 148, p.y + 265, 42, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Shep hyper-dashing + Charlie sprinting below
      drawComicHero(g, 'shep', p.x + 430, p.y + 255, 168, {
        angle: 0.2,
        glowColor: 'rgba(250,204,21,0.7)',
        pose: { grounded: false, vx: 380, odActive: true }
      });
      drawComicHero(g, 'charlie', p.x + 286, p.y + 315, 108, { pose: { vx: 290 } });
    });

    // Panel 3 (Tall Splash): Finding the Blue Escape SUV
    clipPanel(P3, p => {
      drawCoverImage(g, assets.saga2_bg_2?.img, p.x, p.y, p.w, p.h, '#7c2d12', '#1c1917');
      const dusk = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      dusk.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
      dusk.addColorStop(0.65, 'rgba(15, 23, 42, 0.35)');
      dusk.addColorStop(1, 'rgba(9, 13, 22, 0.72)');
      g.fillStyle = dusk;
      g.fillRect(p.x, p.y, p.w, p.h);

      // Asphalt avenue + dramatic golden spotlight on the SUV
      g.fillStyle = '#1e293b';
      g.fillRect(p.x, p.y + 558, p.w, 122);
      g.fillStyle = '#facc15';
      for (let sx = p.x + 24; sx < p.x + p.w; sx += 96) {
        g.fillRect(sx, p.y + 622, 54, 8);
      }

      const spot = g.createRadialGradient(p.x + 320, p.y + 445, 20, p.x + 320, p.y + 445, 250);
      spot.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      spot.addColorStop(1, 'rgba(56, 189, 248, 0)');
      g.fillStyle = spot;
      g.fillRect(p.x, p.y + 200, p.w, 420);

      // Hand-inked Blue Family Escape SUV
      const sx = p.x + 150;
      const sy = p.y + 435;
      g.save();
      // Headlight beam
      const hl = g.createLinearGradient(sx + 340, sy + 72, sx + 470, sy + 95);
      hl.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
      hl.addColorStop(1, 'rgba(254, 240, 138, 0)');
      g.fillStyle = hl;
      g.beginPath();
      g.moveTo(sx + 335, sy + 64);
      g.lineTo(sx + 465, sy + 35);
      g.lineTo(sx + 465, sy + 135);
      g.lineTo(sx + 335, sy + 96);
      g.closePath();
      g.fill();

      // SUV body
      g.fillStyle = '#2563eb';
      g.strokeStyle = '#090d16';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(sx + 16, sy + 56);
      g.lineTo(sx + 58, sy + 12);
      g.lineTo(sx + 225, sy + 12);
      g.lineTo(sx + 275, sy + 52);
      g.lineTo(sx + 338, sy + 62);
      g.lineTo(sx + 344, sy + 114);
      g.lineTo(sx + 10, sy + 114);
      g.closePath();
      g.fill();
      g.stroke();
      // Windows
      g.fillStyle = '#bae6fd';
      g.fillRect(sx + 68, sy + 24, 68, 32);
      g.strokeRect(sx + 68, sy + 24, 68, 32);
      g.fillRect(sx + 148, sy + 24, 72, 32);
      g.strokeRect(sx + 148, sy + 24, 72, 32);
      // Wheels
      [sx + 78, sx + 278].forEach(wx => {
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.arc(wx, sy + 116, 32, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#cbd5e1';
        g.beginPath();
        g.arc(wx, sy + 116, 15, 0, Math.PI * 2);
        g.fill();
      });
      g.restore();

      // Shep skidding proudly + Cody arriving
      drawComicHero(g, 'shep', p.x + 128, p.y + 625, 220, { glowColor: 'rgba(250,204,21,0.45)', pose: { vx: 180 } });
      drawComicHero(g, 'cody', p.x + 510, p.y + 625, 235, { flipX: true });
    });
  } else {
    /* -------------------------------------------------------------------
       BONUS #3: MAPLE STREET GARAGE TECH (Charged Shots Workshop!)
       ------------------------------------------------------------------- */
    // Panel 1: Workbench Tinkering
    clipPanel(P1, p => {
      const grad = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#164e63');
      g.fillStyle = grad;
      g.fillRect(p.x, p.y, p.w, p.h);
      drawComicHalftone(g, p.x, p.y, p.w, p.h, 'rgba(34,211,238,0.1)', 14, 1.8);

      // Blueprint schematic pinned on back wall
      g.fillStyle = '#1d4ed8';
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 3;
      g.fillRect(p.x + 175, p.y + 72, 260, 128);
      g.strokeRect(p.x + 175, p.y + 72, 260, 128);
      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p.x + 245, p.y + 136, 34, 0, Math.PI * 2);
      g.moveTo(p.x + 295, p.y + 112);
      g.lineTo(p.x + 412, p.y + 112);
      g.moveTo(p.x + 295, p.y + 138);
      g.lineTo(p.x + 392, p.y + 138);
      g.moveTo(p.x + 295, p.y + 164);
      g.lineTo(p.x + 408, p.y + 164);
      g.stroke();

      // Heavy garage workbench
      g.fillStyle = '#78350f';
      g.strokeStyle = '#090d16';
      g.lineWidth = 4;
      g.fillRect(p.x + 120, p.y + 228, 370, 26);
      g.strokeRect(p.x + 120, p.y + 228, 370, 26);
      g.fillStyle = '#451a03';
      g.fillRect(p.x + 144, p.y + 254, 24, 72);
      g.fillRect(p.x + 442, p.y + 254, 24, 72);

      // Glowing AEGIS Energy Canister + Electric Arcs
      const coreGlow = g.createRadialGradient(p.x + 305, p.y + 206, 6, p.x + 305, p.y + 206, 78);
      coreGlow.addColorStop(0, 'rgba(34, 211, 238, 0.85)');
      coreGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      g.fillStyle = coreGlow;
      g.beginPath();
      g.arc(p.x + 305, p.y + 206, 78, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#22d3ee';
      g.fillRect(p.x + 286, p.y + 180, 38, 48);
      g.strokeRect(p.x + 286, p.y + 180, 38, 48);

      drawComicHero(g, 'megan', p.x + 110, p.y + 322, 200, { glowColor: 'rgba(236,72,153,0.4)' });
      drawComicHero(g, 'cody', p.x + 505, p.y + 322, 210, { flipX: true, glowColor: 'rgba(34,211,238,0.4)' });
    });

    // Panel 2: Test Fire!
    clipPanel(P2, p => {
      const grad = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.55, '#3b0764');
      grad.addColorStop(1, '#0f172a');
      g.fillStyle = grad;
      g.fillRect(p.x, p.y, p.w, p.h);

      // Floor + Target Dummies on the right
      g.fillStyle = '#334155';
      g.fillRect(p.x, p.y + 266, p.w, 68);
      [445, 505, 560].forEach((dx, idx) => {
        g.fillStyle = '#64748b';
        g.strokeStyle = '#090d16';
        g.lineWidth = 3.5;
        g.fillRect(p.x + dx - 16, p.y + 180 - idx * 8, 32, 86 + idx * 8);
        g.strokeRect(p.x + dx - 16, p.y + 180 - idx * 8, 32, 86 + idx * 8);
        g.fillStyle = '#ef4444';
        g.beginPath();
        g.arc(p.x + dx, p.y + 206 - idx * 8, 10, 0, Math.PI * 2);
        g.fill();
      });

      // Brigitte's Pink-Orange Echo Wave + Shep's Chain Lightning Arc
      [44, 78, 114].forEach((r, idx) => {
        g.strokeStyle = idx % 2 === 0 ? '#f472b6' : '#fb923c';
        g.lineWidth = 5 - idx;
        g.beginPath();
        g.arc(p.x + 150, p.y + 235, r, -0.95, 0.55);
        g.stroke();
      });
      g.strokeStyle = '#facc15';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(p.x + 285, p.y + 165);
      g.lineTo(p.x + 368, p.y + 142);
      g.lineTo(p.x + 445, p.y + 195);
      g.lineTo(p.x + 505, p.y + 178);
      g.lineTo(p.x + 560, p.y + 188);
      g.stroke();

      drawComicHero(g, 'brigitte', p.x + 112, p.y + 305, 96, { glowColor: 'rgba(244,114,182,0.55)', pose: { atkTimer: 0.25 } });
      drawComicHero(g, 'shep', p.x + 245, p.y + 312, 178, { glowColor: 'rgba(250,204,21,0.55)', pose: { atkTimer: 0.25, odActive: true } });
    });

    // Panel 3 (Tall Splash): All 6 Heroes Overcharged for the Rift
    clipPanel(P3, p => {
      drawCoverImage(g, assets.saga4_bg_1?.img || assets.saga3_bg_4?.img, p.x, p.y, p.w, p.h, '#2e1065', '#0e7490');
      const overTint = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      overTint.addColorStop(0, 'rgba(168, 85, 247, 0.34)');
      overTint.addColorStop(0.55, 'rgba(34, 211, 238, 0.22)');
      overTint.addColorStop(1, 'rgba(9, 13, 22, 0.72)');
      g.fillStyle = overTint;
      g.fillRect(p.x, p.y, p.w, p.h);

      drawInkStarburst(g, p.x + 305, p.y + 420, 265, 180, 16, 'rgba(192, 132, 252, 0.22)', 'rgba(34, 211, 238, 0.65)');

      g.fillStyle = '#0f172a';
      g.fillRect(p.x, p.y + 602, p.w, 78);
      g.strokeStyle = '#22d3ee';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(p.x, p.y + 602);
      g.lineTo(p.x + p.w, p.y + 602);
      g.stroke();

      const squad = [
        { id: 'cody', x: 750, h: 240, glow: 'rgba(59,130,246,0.55)' },
        { id: 'megan', x: 862, h: 228, glow: 'rgba(236,72,153,0.55)' },
        { id: 'shep', x: 975, h: 215, glow: 'rgba(250,204,21,0.55)' },
        { id: 'scooby', x: 1085, h: 132, glow: 'rgba(245,158,11,0.55)' },
        { id: 'charlie', x: 1172, h: 124, glow: 'rgba(16,185,129,0.55)' },
        { id: 'brigitte', x: 1020, h: 92, glow: 'rgba(249,115,22,0.55)' }
      ];
      squad.forEach(s => {
        drawComicHero(g, s.id, s.x, 636, s.h, { glowColor: s.glow, pose: { odActive: true, atkTimer: 0.15 } });
      });
    });
  }

  // Hand-inked comic panel borders (exact 3-panel layout matching COMIC_PANEL_RECTS)
  g.strokeStyle = '#090d16';
  g.lineWidth = 6;
  g.strokeRect(P1.x, P1.y, P1.w, P1.h);
  g.strokeRect(P2.x, P2.y, P2.w, P2.h);
  g.strokeRect(P3.x, P3.y, P3.w, P3.h);

  // Classic Yellow Graphic-Novel Masthead Banner in Panel 1
  const bannerW = 568;
  g.fillStyle = '#facc15';
  g.fillRect(28, 28, bannerW, 46);
  g.strokeStyle = '#090d16';
  g.lineWidth = 4;
  g.strokeRect(28, 28, bannerW, 46);
  g.fillStyle = '#090d16';
  g.font = 'italic 900 22px "Segoe UI", sans-serif';
  g.fillText(`🦴 ${bonus.title.toUpperCase()}`, 40, 59, bannerW - 22);

  // Subtle Bonus Issue stamp in top-right of Panel 3
  g.fillStyle = '#090d16';
  g.fillRect(1134, 30, 114, 36);
  g.fillStyle = '#facc15';
  g.fillRect(1130, 26, 114, 36);
  g.strokeStyle = '#090d16';
  g.lineWidth = 3;
  g.strokeRect(1130, 26, 114, 36);
  g.fillStyle = '#090d16';
  g.font = '900 16px "Segoe UI", sans-serif';
  g.fillText(`ISSUE ${bonus.issueNum}`, 1148, 50);

  bonusBuffers[bonusKey] = { canvas: c, sig };
  return c;
}

function buildEpilogueComicCanvas() {
  const sig = `${Boolean(assets.saga4_bg_4)}-${Boolean(assets.saga2_bg_4)}-${Boolean(assets.saga1_bg)}-${HEROES.map((h, i) => Boolean(getHeroSprite(h.id, i))).join('')}`;
  if (epilogueBuffer && epilogueBufferScore === comicState.finalScore && epilogueAssetsSig === sig) {
    return epilogueBuffer;
  }

  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 720;
  const g = c.getContext('2d');

  // Cream comic page paper backing
  g.fillStyle = '#fef9c3';
  g.fillRect(0, 0, 1280, 720);

  // Panel 1 (Top-Left): The Rift Closes
  drawCoverImage(g, assets.saga4_bg_4?.img, 20, 20, 610, 326, '#312e81', '#f59e0b');
  const sunGlow = g.createRadialGradient(340, 140, 10, 340, 140, 260);
  sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
  sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  g.fillStyle = sunGlow;
  g.fillRect(20, 20, 610, 326);

  // Panel 2 (Bottom-Left): Back Home
  drawCoverImage(g, assets.saga2_bg_4?.img, 20, 366, 610, 334, '#0c4a6e', '#fbbf24');
  g.fillStyle = 'rgba(254, 243, 199, 0.16)';
  g.fillRect(20, 366, 610, 334);

  // Panel 3 (Right Tall): Family Heroes on Maple Street at Dawn
  drawCoverImage(g, assets.saga1_bg?.img, 650, 20, 610, 680, '#1e293b', '#f59e0b');
  const dawnTint = g.createLinearGradient(650, 20, 650, 700);
  dawnTint.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
  dawnTint.addColorStop(0.6, 'rgba(244, 114, 182, 0.18)');
  dawnTint.addColorStop(1, 'rgba(15, 23, 42, 0.55)');
  g.fillStyle = dawnTint;
  g.fillRect(650, 20, 610, 680);

  const lineup = [
    { id: 'cody', x: 760, h: 250 },
    { id: 'megan', x: 870, h: 235 },
    { id: 'shep', x: 980, h: 220 },
    { id: 'scooby', x: 1090, h: 125 },
    { id: 'charlie', x: 1170, h: 118 },
    { id: 'brigitte', x: 1030, h: 86 }
  ];
  const groundLine = 640;
  lineup.forEach((slot, idx) => {
    const heroIdx = HEROES.findIndex(h => h.id === slot.id);
    const sp = getHeroSprite(slot.id, heroIdx >= 0 ? heroIdx : idx);
    if (sp) {
      const sw = sp.naturalWidth || sp.width;
      const sh = sp.naturalHeight || sp.height;
      const dw = slot.h * (sw / Math.max(1, sh));
      g.drawImage(sp, slot.x - dw * 0.5, groundLine - slot.h, dw, slot.h);
    }
  });

  // Hand-inked comic panel borders
  g.strokeStyle = '#090d16';
  g.lineWidth = 6;
  g.strokeRect(20, 20, 610, 326);
  g.strokeRect(20, 366, 610, 334);
  g.strokeRect(650, 20, 610, 680);

  // Issue #5 Yellow Masthead Banner
  g.fillStyle = '#facc15';
  g.fillRect(28, 28, 535, 48);
  g.strokeStyle = '#090d16';
  g.lineWidth = 4;
  g.strokeRect(28, 28, 535, 48);
  g.fillStyle = '#090d16';
  g.font = 'italic 900 25px "Segoe UI", sans-serif';
  g.fillText('ISSUE #5: DAWN ON MAPLE STREET', 42, 62);

  // Victory badge in Panel 3 centered cleanly below top DOM overlays
  if (comicState.finalScore > 0) {
    g.fillStyle = '#22c55e';
    g.fillRect(775, 118, 360, 48);
    g.strokeRect(775, 118, 360, 48);
    g.fillStyle = '#052e16';
    g.font = '900 22px "Segoe UI", sans-serif';
    g.fillText(`FINAL SCORE: ${comicState.finalScore}`, 805, 150);
  }

  epilogueBuffer = c;
  epilogueBufferScore = comicState.finalScore;
  epilogueAssetsSig = sig;
  return c;
}

export function renderComicFrame() {
  if (!comicState.active) return;
  const cc = document.getElementById('comic-canvas');
  if (!cc) return;
  const cctx = cc.getContext('2d');
  const issue = getActiveIssueData();
  const panel = issue.panels[comicState.panelIdx] || issue.panels[0];
  const target = panel.cam;

  comicState.cam.x += (target.x - comicState.cam.x) * 0.14;
  comicState.cam.y += (target.y - comicState.cam.y) * 0.14;
  comicState.cam.w += (target.w - comicState.cam.w) * 0.14;
  comicState.cam.h += (target.h - comicState.cam.h) * 0.14;

  cctx.clearRect(0, 0, cc.width, cc.height);

  const sourceImg =
    typeof comicState.comicKey === 'string' && comicState.comicKey.startsWith('bonus_')
      ? buildBonusComicCanvas(comicState.comicKey)
      : assets[issue.comicKey]?.img ||
        (issue.isEpilogue ? buildEpilogueComicCanvas() : null);

  if (sourceImg) {
    const iw = sourceImg.naturalWidth || sourceImg.width;
    const ih = sourceImg.naturalHeight || sourceImg.height;
    cctx.drawImage(
      sourceImg,
      comicState.cam.x * iw,
      comicState.cam.y * ih,
      comicState.cam.w * iw,
      comicState.cam.h * ih,
      0,
      0,
      cc.width,
      cc.height
    );
  } else {
    const saga = getSagaById(issue.sagaId);
    cctx.fillStyle = '#0f172a';
    cctx.fillRect(0, 0, cc.width, cc.height);
    cctx.strokeStyle = '#f8fafc';
    cctx.lineWidth = 8;
    cctx.strokeRect(24, 24, cc.width - 48, cc.height - 48);
    cctx.fillStyle = '#facc15';
    cctx.fillRect(46, 42, 560, 54);
    cctx.fillStyle = '#090d16';
    cctx.font = '900 26px sans-serif';
    cctx.fillText(issue.title, 64, 78);
    cctx.fillStyle = '#e2e8f0';
    cctx.font = '700 22px sans-serif';
    cctx.fillText(saga.levels, 64, 150);
  }
}

/* =========================================================================
   NON-INTRUSIVE TOP-CORNER IN-GAME RADIO BANTER (AUTO-DISMISS AFTER 3.2 SECONDS)
   ========================================================================= */
let banterDismissTimer = null;

export function clearRadioBanter() {
  if (banterDismissTimer) {
    clearTimeout(banterDismissTimer);
    banterDismissTimer = null;
  }
  const el = document.getElementById('radio-banter');
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('active');
  }
}

export function showRadioBanter(eventKeyOrPayload, durationMs = RADIO_CALLOUT_MS) {
  const payload =
    typeof eventKeyOrPayload === 'string'
      ? RADIO_BANTER[eventKeyOrPayload]
      : eventKeyOrPayload;
  if (!payload) return;

  const el = document.getElementById('radio-banter');
  if (!el) return;

  const speaker = getSpeakerProfile(payload.heroId);
  const portrait = getHeroPortrait(payload.heroId);
  const avatarEl = document.getElementById('radio-banter-avatar');
  const nameEl = document.getElementById('radio-banter-name');
  const tagEl = document.getElementById('radio-banter-tag');
  const textEl = document.getElementById('radio-banter-text');
  const timerFill = document.getElementById('radio-banter-timer');

  el.style.setProperty('--hero-color', speaker.color);
  if (avatarEl) {
    avatarEl.innerHTML = portrait
      ? `<img src="${portrait}" alt="${escapeHtml(speaker.name)}" />`
      : `<span>${speaker.icon}</span>`;
  }
  if (nameEl) nameEl.textContent = speaker.name.toUpperCase();
  if (tagEl) tagEl.textContent = payload.tag || 'RADIO';
  if (textEl) textEl.textContent = payload.text;

  // Reset CSS animation & timer bar cleanly
  el.classList.remove('hidden', 'active');
  if (timerFill) {
    timerFill.style.transition = 'none';
    timerFill.style.width = '100%';
  }
  void el.offsetWidth;
  el.classList.add('active');
  if (timerFill) {
    timerFill.style.transition = `width ${durationMs}ms linear`;
    timerFill.style.width = '0%';
  }

  audio.sfx('radio');
  const speakerId = payload.heroId || 'narrator';
  const radioSyllables = DOG_SPEAKERS.has(speakerId)
    ? 2
    : payload.text && payload.text.length > 36
      ? 3
      : 2;
  if (typeof eventKeyOrPayload === 'string' && typeof audio.playVoiceClip === 'function') {
    audio.playVoiceClip(`radio_${eventKeyOrPayload}`, speakerId, 2);
  } else {
    audio.voiceBlip(speakerId, radioSyllables);
  }

  if (banterDismissTimer) clearTimeout(banterDismissTimer);
  banterDismissTimer = setTimeout(() => {
    el.classList.remove('active');
    setTimeout(() => {
      if (!el.classList.contains('active')) el.classList.add('hidden');
    }, 240);
    banterDismissTimer = null;
  }, durationMs);
}
