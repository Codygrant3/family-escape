import { HEROES, getHeroById, getSagaById } from './levels.js';
import { audio } from './audio.js';
import { assets, getHeroPortrait, getHeroSprite, loadAssetByKey, preloadSagaAssets } from './assets.js';
import { COMIC_SCRIPTS, COMIC_PANEL_RECTS, RADIO_CALLOUTS, RADIO_CALLOUT_MS } from './config.js';

/* =========================================================================
   GRAPHIC NOVEL COMIC READER (ISSUES #1–#5 EPILOGUE) & IN-GAME RADIO BANTER
   ========================================================================= */
const PANEL_RECTS = COMIC_PANEL_RECTS;
const DOG_SPEAKERS = new Set(['scooby', 'brigitte', 'charlie']);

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


/* =========================================================================
   NON-INTRUSIVE IN-GAME RADIO CALLOUTS (MID-LEVEL BANTER — AUTO-DISMISS 3s)
   ========================================================================= */
export const RADIO_BANTER = RADIO_CALLOUTS;

/* =========================================================================
   COMIC READER STATE, TYPEWRITER ENGINE & ISSUE #5 EPILOGUE RENDERER
   ========================================================================= */
export const comicState = {
  active: false,
  issueId: 1,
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
    .replace(/>/g, '&gt;');
}

function renderIssueSwitcher() {
  const switcher = document.getElementById('comic-issue-tabs');
  if (!switcher) return;
  const ids = [1, 2, 3, 4, 5];
  switcher.innerHTML = ids
    .map(id => {
      const label = id === 5 ? 'Ep. #5' : `#${id}`;
      const active = id === comicState.issueId ? 'active' : '';
      return `<button class="comic-issue-pill ${active}" data-issue="${id}">${label}</button>`;
    })
    .join('');

  switcher.querySelectorAll('.comic-issue-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextId = Number(btn.dataset.issue);
      const saga = getSagaById(Math.min(4, nextId));
      openComicIssue({
        issueId: nextId,
        targetLevel: nextId === 5 ? 20 : saga.startLevel,
        galleryMode: comicState.galleryMode || nextId === 5,
        finalScore: comicState.finalScore,
        onStatus: statusCallback
      });
    });
  });
}

function updateComicControlsUI() {
  const issue = COMIC_ISSUES[comicState.issueId] || COMIC_ISSUES[1];
  const totalPanels = issue.panels.length;
  const nextBtn = document.getElementById('btn-comic-panel');
  const prevBtn = document.getElementById('btn-comic-prev');
  const playBtn = document.getElementById('btn-comic-play');
  const dotsEl = document.getElementById('comic-panel-dots');

  if (prevBtn) {
    prevBtn.disabled = comicState.panelIdx === 0;
  }
  if (nextBtn) {
    const isLast = comicState.panelIdx >= totalPanels - 1;
    nextBtn.textContent = isLast
      ? `Overview ↺ (${comicState.panelIdx + 1}/${totalPanels})`
      : `Next Panel ➔ (${comicState.panelIdx + 1}/${totalPanels})`;
  }
  if (playBtn) {
    if (issue.isEpilogue) {
      playBtn.disabled = false;
      playBtn.textContent = '🏠 Main Menu';
    } else if (!comicState.preloaded) {
      playBtn.disabled = true;
      playBtn.textContent = `⏳ Caching Saga ${issue.sagaId}...`;
    } else {
      playBtn.disabled = false;
      playBtn.textContent = `▶ Launch Lv ${comicState.targetLevel}`;
    }
  }
  if (dotsEl) {
    dotsEl.innerHTML = issue.panels
      .map((_, i) => `<span class="comic-dot ${i === comicState.panelIdx ? 'active' : ''}"></span>`)
      .join('');
  }
  renderIssueSwitcher();
}

function syncPanelNarrativeUI() {
  stopTypewriter();
  const issue = COMIC_ISSUES[comicState.issueId] || COMIC_ISSUES[1];
  const panel = issue.panels[comicState.panelIdx] || issue.panels[0];

  const narratorEl = document.getElementById('comic-narrator-box');
  const sfxEl = document.getElementById('comic-sfx-burst');
  const bubblesEl = document.getElementById('comic-bubbles');

  // Play panel-synced comic sound effect
  if (panel.sfxKind) {
    audio.sfx(panel.sfxKind);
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
      const isDog = DOG_SPEAKERS.has(cur.speakerId);
      const initSyllables = isDog ? 2 : cur.speakerId === 'narrator' ? 1 : 2;
      audio.voiceBlip(cur.speakerId, initSyllables);
    }
    charIdx = Math.min(cur.text.length, charIdx + 3);
    cur.el.textContent = cur.text.slice(0, charIdx);
    tickCounter++;
    if (tickCounter % 7 === 0 && !DOG_SPEAKERS.has(cur.speakerId) && charIdx < cur.text.length) {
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
  targetLevel = 1,
  galleryMode = false,
  finalScore = 0,
  onStatus = () => {}
} = {}) {
  const issue = COMIC_ISSUES[issueId] || COMIC_ISSUES[1];
  statusCallback = onStatus;

  comicState.active = true;
  comicState.issueId = issue.id;
  comicState.sagaId = issue.sagaId;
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

  syncPanelNarrativeUI();

  if (issue.isEpilogue) {
    onStatus('🏆 Loading Issue #5: Dawn on Maple Street...');
    Promise.all([
      loadAssetByKey('comic_5'),
      loadAssetByKey('saga4_bg_4'),
      loadAssetByKey('saga2_bg_4'),
      loadAssetByKey('saga1_bg')
    ]).then(() => {
      if (comicState.issueId !== 5) return;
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
    if (comicState.issueId !== issue.id) return;
    if (done < total) {
      onStatus(`⚡ Preloading Saga ${issue.sagaId}... (${done}/${total})`);
    }
  }).then(result => {
    if (comicState.issueId !== issue.id) return;
    comicState.preloaded = true;
    onStatus(`✅ Ready (60 FPS Locked) • Saga ${issue.sagaId}: ${result.loaded}/${result.total} assets GPU-warmed`);
    updateComicControlsUI();
  });
}

export function advanceComicPanel() {
  if (!comicState.active) return;
  const issue = COMIC_ISSUES[comicState.issueId] || COMIC_ISSUES[1];
  comicState.panelIdx = (comicState.panelIdx + 1) % issue.panels.length;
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
  comicState.active = false;
  const comicEl = document.getElementById('comic-overlay');
  if (comicEl) comicEl.classList.add('hidden');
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

  const drawCover = (img, x, y, w, h, fallbackA, fallbackB) => {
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
  };

  // Panel 1 (Top-Left): The Rift Closes
  drawCover(assets.saga4_bg_4?.img, 20, 20, 610, 326, '#312e81', '#f59e0b');
  const sunGlow = g.createRadialGradient(340, 140, 10, 340, 140, 260);
  sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
  sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  g.fillStyle = sunGlow;
  g.fillRect(20, 20, 610, 326);

  // Panel 2 (Bottom-Left): Back Home
  drawCover(assets.saga2_bg_4?.img, 20, 366, 610, 334, '#0c4a6e', '#fbbf24');
  g.fillStyle = 'rgba(254, 243, 199, 0.16)';
  g.fillRect(20, 366, 610, 334);

  // Panel 3 (Right Tall): Family Heroes on Maple Street at Dawn
  drawCover(assets.saga1_bg?.img, 650, 20, 610, 680, '#1e293b', '#f59e0b');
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
  const issue = COMIC_ISSUES[comicState.issueId] || COMIC_ISSUES[1];
  const panel = issue.panels[comicState.panelIdx] || issue.panels[0];
  const target = panel.cam;

  comicState.cam.x += (target.x - comicState.cam.x) * 0.14;
  comicState.cam.y += (target.y - comicState.cam.y) * 0.14;
  comicState.cam.w += (target.w - comicState.cam.w) * 0.14;
  comicState.cam.h += (target.h - comicState.cam.h) * 0.14;

  cctx.clearRect(0, 0, cc.width, cc.height);

  const sourceImg =
    assets[issue.comicKey]?.img ||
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
  audio.voiceBlip(speakerId, radioSyllables);

  if (banterDismissTimer) clearTimeout(banterDismissTimer);
  banterDismissTimer = setTimeout(() => {
    el.classList.remove('active');
    setTimeout(() => {
      if (!el.classList.contains('active')) el.classList.add('hidden');
    }, 240);
    banterDismissTimer = null;
  }, durationMs);
}
