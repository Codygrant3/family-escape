import { OST_TRACKS, SAGAS } from './config.js';
import { audio } from './audio.js';

/* =========================================================================
   RETRO COMIC JUKEBOX & LIVE 24-BAR WEB AUDIO EQUALIZER (#4)
   Graphic-novel cassette deck with spinning reels, 10 Studio OST tracks,
   4 Retro 8-Bit Chiptune tracks, 5 Ambient Comic Soundscapes, live 60 FPS
   AnalyserNode spectrum visualizer, stage-music lock, and Xbox D-Pad nav.
   ========================================================================= */

const EQ_BAR_COUNT = 24;

const OST_META_EXTRA = {
  menu_theme: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#facc15',
    subtitle: 'Heroic Maple Street Main Menu Anthem'
  },
  saga1_suburbs: {
    composer: 'Google Lyria 3.5',
    shortTag: 'Lyria 3.5',
    accent: '#4ade80',
    subtitle: 'Saga 1 • Lv 1 • Maple Street Contact'
  },
  lv2_tractor_alley: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#34d399',
    subtitle: 'Saga 1 • Lv 2 • Tractor Beam Alley'
  },
  lv3_suburban_blockade: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#22c55e',
    subtitle: 'Saga 1 • Lv 3 • Suburban Blockade'
  },
  lv4_mothership_approach: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#10b981',
    subtitle: 'Saga 1 • Lv 4 • Mothership Showdown'
  },
  saga2_disaster: {
    composer: 'Google Lyria 3.5',
    shortTag: 'Lyria 3.5',
    accent: '#f97316',
    subtitle: 'Saga 2 • Lv 5 • Electromagnetic Superstorm'
  },
  lv6_crustal_quake: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#ea580c',
    subtitle: 'Saga 2 • Lv 6 • Crustal Shift Quake'
  },
  saga2_chase: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#fb923c',
    subtitle: 'Saga 2 • Lv 7 • Pyroclastic Ash Outrun'
  },
  lv8_shattered_overpass: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#f59e0b',
    subtitle: 'Saga 2 • Lv 8 • Shattered Overpass'
  },
  lv9_megatsunami_surge: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#38bdf8',
    subtitle: 'Saga 2 • Lv 9 • Megatsunami Bridge Surge'
  },
  lv10_high_ground: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#fbbf24',
    subtitle: 'Saga 2 • Lv 10 • High Ground Evacuation Camp'
  },
  lv11_perimeter_searchlights: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#06b6d4',
    subtitle: 'Saga 3 • Lv 11 • Perimeter Searchlights'
  },
  saga3_cyber: {
    composer: 'Google Lyria 3.5',
    shortTag: 'Lyria 3.5',
    accent: '#22d3ee',
    subtitle: 'Saga 3 • Lv 12 • Cyber-Occupied Avenue'
  },
  lv13_assembly_line: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#0ea5e9',
    subtitle: 'Saga 3 • Lv 13 • Automated Assembly Line'
  },
  lv14_tesla_gauntlet: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#38bdf8',
    subtitle: 'Saga 3 • Lv 14 • Tesla Grid Gauntlet'
  },
  lv15_ai_mainframe: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#6366f1',
    subtitle: 'Saga 3 • Lv 15 • AI Central Mainframe Core'
  },
  saga4_rift: {
    composer: 'Google Lyria 3.5',
    shortTag: 'Lyria 3.5',
    accent: '#c084fc',
    subtitle: 'Saga 4 • Lv 16 • The Dimensional Breach'
  },
  lv17_obsidian_monoliths: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#a855f7',
    subtitle: 'Saga 4 • Lv 17 • Floating Obsidian Monoliths'
  },
  lv18_abyssal_bridge: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#9333ea',
    subtitle: 'Saga 4 • Lv 18 • Abyssal Suspension Bridge'
  },
  lv19_void_meteors: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#e879f9',
    subtitle: 'Saga 4 • Lv 19 • Void Meteor Storm'
  },
  lv20_sanctuary_finale: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#facc15',
    subtitle: 'Saga 4 • Lv 20 • Sanctuary Dawn Finale'
  },
  boss_phase1: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#f43f5e',
    subtitle: 'Arena Boss Showdown — Phase 1'
  },
  boss_phase2: {
    composer: 'Google Lyria 4',
    shortTag: 'Lyria 4',
    accent: '#ef4444',
    subtitle: 'Enraged EX Overdrive — Phase 2'
  },
  bonus_warp: {
    composer: 'Google Lyria 3',
    shortTag: 'Lyria 3',
    accent: '#fde047',
    subtitle: 'Secret Warp Portal Zero-G Rush'
  },
  victory_dawn: {
    composer: 'Google Lyria 3',
    shortTag: 'Lyria 3',
    accent: '#38bdf8',
    subtitle: 'Issue #5 Epilogue • Dawn on Maple Street'
  }
};

const CHIPTUNE_SAGA_KEYS = {
  1: 'saga1_suburbs',
  2: 'saga2_disaster',
  3: 'saga3_cyber',
  4: 'saga4_rift'
};

const CHIPTUNE_SUBTITLES = {
  1: '4-Bar Chord-Locked Suburban Synth',
  2: 'High-Tempo Cataclysm Sequencer',
  3: 'Neon Cyberpunk Arpeggio Drive',
  4: 'Apocalyptic Final Rift Chiptune'
};

const SOUNDSCAPE_ITEMS = [
  {
    id: 'soundscape:suburbs',
    lockSpec: 'soundscape:suburbs',
    category: 'soundscape',
    theme: 'suburbs',
    title: 'Maple Street Twilight',
    subtitle: 'Twilight crickets & eerie distant UFO hum',
    composer: 'Soundscape',
    shortTag: 'Soundscape',
    bpm: null,
    accent: '#4ade80'
  },
  {
    id: 'soundscape:storm',
    lockSpec: 'soundscape:storm',
    category: 'soundscape',
    theme: 'storm',
    title: 'Superstorm & Quake Winds',
    subtitle: 'Filtered storm gusts & distant low thunder',
    composer: 'Soundscape',
    shortTag: 'Soundscape',
    bpm: null,
    accent: '#f97316'
  },
  {
    id: 'soundscape:cyber',
    lockSpec: 'soundscape:cyber',
    category: 'soundscape',
    theme: 'cyber',
    title: 'AEGIS Mainframe Hum',
    subtitle: 'Server-room drone & soft telemetry bleeps',
    composer: 'Soundscape',
    shortTag: 'Soundscape',
    bpm: null,
    accent: '#22d3ee'
  },
  {
    id: 'soundscape:rift',
    lockSpec: 'soundscape:rift',
    category: 'soundscape',
    theme: 'rift',
    title: 'Abyssal Rift Void Wind',
    subtitle: 'Cosmic wind sweep & minor harmonic shimmer',
    composer: 'Soundscape',
    shortTag: 'Soundscape',
    bpm: null,
    accent: '#c084fc'
  },
  {
    id: 'soundscape:dawn',
    lockSpec: 'soundscape:dawn',
    category: 'soundscape',
    theme: 'dawn',
    title: 'Dawn on Maple Street',
    subtitle: 'Warm Cmaj9 sunrise pad & morning birds',
    composer: 'Soundscape',
    shortTag: 'Soundscape',
    bpm: null,
    accent: '#fde047'
  }
];

function buildCatalog() {
  const ost = Object.values(OST_TRACKS || {}).map((t, idx) => {
    const extra = OST_META_EXTRA[t.id] || {};
    return {
      id: t.id,
      lockSpec: t.id,
      category: 'ost',
      trackKey: t.id,
      indexNum: idx + 1,
      title: t.title || t.id,
      subtitle: extra.subtitle || 'Studio Orchestrated Soundtrack',
      composer: extra.composer || 'Google Lyria 4',
      shortTag: extra.shortTag || 'Lyria 4',
      bpm: t.bpm || 120,
      accent: extra.accent || '#38bdf8'
    };
  });

  const chiptune = (SAGAS || []).slice(0, 4).map((s, idx) => {
    const sagaId = s.id || idx + 1;
    return {
      id: `chiptune:${sagaId}`,
      lockSpec: `chiptune:${sagaId}`,
      category: 'chiptune',
      sagaId,
      ostKey: CHIPTUNE_SAGA_KEYS[sagaId] || 'saga1_suburbs',
      indexNum: idx + 1,
      title: `Saga ${sagaId}: ${s.title} (8-Bit MIDI)`,
      subtitle: CHIPTUNE_SUBTITLES[sagaId] || `${s.levels} • Web Audio Sequencer`,
      composer: 'Web Audio MIDI',
      shortTag: 'MIDI',
      bpm: s.musicTempo || 124,
      accent: s.palette?.accent || '#38bdf8'
    };
  });

  const soundscape = SOUNDSCAPE_ITEMS.map((item, idx) => ({
    ...item,
    indexNum: idx + 1
  }));

  return { ost, chiptune, soundscape };
}

export const JUKEBOX_CATALOG = buildCatalog();

const jbState = {
  initialized: false,
  open: false,
  activeCategory: 'ost', // 'ost' | 'chiptune' | 'soundscape'
  selectedId: JUKEBOX_CATALOG.ost[0]?.id || 'menu_theme',
  playingId: null,
  isPlaying: false,
  restorePausedOnClose: false,
  prevTrackBeforeSoundscape: null,
  focusIdx: 0,
  rafId: null,
  lastFrameTime: 0,
  animTime: 0
};

let onCloseCallback = () => {};
const eqBarLevels = new Float32Array(EQ_BAR_COUNT);
const eqPeakLevels = new Float32Array(EQ_BAR_COUNT);
const eqPeakHold = new Float32Array(EQ_BAR_COUNT);
const eqFreqBuffer = new Uint8Array(64);

function getEl(id) {
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getAllItems() {
  return [
    ...JUKEBOX_CATALOG.ost,
    ...JUKEBOX_CATALOG.chiptune,
    ...JUKEBOX_CATALOG.soundscape
  ];
}

function findItemById(id) {
  if (!id) return null;
  return getAllItems().find(item => item.id === id || item.lockSpec === id) || null;
}

function getCategoryList(cat = jbState.activeCategory) {
  return JUKEBOX_CATALOG[cat] || JUKEBOX_CATALOG.ost;
}

function getCurrentItem() {
  return (
    findItemById(jbState.selectedId) ||
    getCategoryList(jbState.activeCategory)[0] ||
    JUKEBOX_CATALOG.ost[0]
  );
}

function getActiveLockSpec() {
  if (typeof audio.getJukeboxLock === 'function') {
    return audio.getJukeboxLock() || null;
  }
  return audio.jukeboxLock || null;
}

function detectCurrentlyPlayingItem() {
  // 1. Check active Jukebox / standalone comic soundscape
  if (audio.soundscape && audio.soundscape.theme && !audio.activeOstSource && !audio.timer) {
    const scItem = findItemById(`soundscape:${audio.soundscape.theme}`);
    if (scItem) return { item: scItem, playing: true };
  }

  // 2. Check active music via getNowPlayingInfo()
  const info = typeof audio.getNowPlayingInfo === 'function' ? audio.getNowPlayingInfo() : null;
  const mode = info?.mode || audio.musicMode || 'ost';
  const isPlaying = Boolean(audio.playing || info?.isStudioPlaying || audio.timer);

  // If procedural MIDI sequencer is actively running (either chiptune mode or Jukebox chiptune preview)
  if ((audio.timer && !audio.activeOstSource) || (mode === 'chiptune' && !info?.isStudioPlaying)) {
    const sagaId = Math.max(1, Math.min(4, Number(audio.sagaId) || 1));
    const chipItem = findItemById(`chiptune:${sagaId}`) || JUKEBOX_CATALOG.chiptune[0];
    return { item: chipItem, playing: isPlaying };
  }

  const key = info?.trackKey || audio.currentTrackKey || null;
  if (key) {
    const ostItem = findItemById(key);
    if (ostItem) return { item: ostItem, playing: isPlaying };
  }

  // 3. Check if a track is locked even when silent
  const locked = getActiveLockSpec();
  if (locked) {
    const lockedItem = findItemById(locked);
    if (lockedItem) return { item: lockedItem, playing: isPlaying };
  }

  return { item: JUKEBOX_CATALOG.ost[0], playing: isPlaying };
}

/* =========================================================================
   AUDIO PLAYBACK & STAGE LOCK CONTROLS
   ========================================================================= */
function playJukeboxItem(item) {
  if (!item) return;
  jbState.selectedId = item.id;
  jbState.activeCategory = item.category;
  jbState.playingId = item.id;
  jbState.isPlaying = true;

  audio.init?.();
  // Unpause low-pass filter cleanly while previewing inside the Jukebox
  audio.setPaused?.(false);

  if (item.category === 'ost') {
    jbState.prevTrackBeforeSoundscape = null;
    audio.stopComicSoundscape?.();
    audio.playTrackKey?.(item.trackKey, { crossfadeSec: 0.35, force: true, _forceStudio: true });
  } else if (item.category === 'chiptune') {
    jbState.prevTrackBeforeSoundscape = null;
    audio.stopComicSoundscape?.();
    audio.playTrackKey?.(item.id, { crossfadeSec: 0.25, force: true });
  } else if (item.category === 'soundscape') {
    // Remember what music was playing before previewing an ambient soundscape
    if (!jbState.prevTrackBeforeSoundscape && (audio.playing || audio.activeOstSource || audio.timer)) {
      const wasChiptune = Boolean((audio.timer && !audio.activeOstSource) || audio.musicMode === 'chiptune');
      jbState.prevTrackBeforeSoundscape = {
        wasChiptune,
        trackKey: audio.activeOstTrackKey || audio.currentTrackKey || 'menu_theme',
        sagaId: audio.sagaId || 1
      };
    }
    audio.playTrackKey?.(item.id, { crossfadeSec: 0.25, force: true });
  }

  syncDeckUI();
  renderTrackList();
}

export function toggleJukeboxPlayPause() {
  const item = getCurrentItem();
  if (!item) return;

  if (jbState.isPlaying) {
    audio.stopMusic?.();
    audio.stopComicSoundscape?.();
    jbState.isPlaying = false;
    audio.sfx?.('page');
    syncDeckUI();
    renderTrackList();
  } else {
    playJukeboxItem(item);
  }
}

function stepJukeboxTrack(dir) {
  const list = getCategoryList(jbState.activeCategory);
  if (!list.length) return;
  const curIdx = list.findIndex(t => t.id === jbState.selectedId);
  const nextIdx =
    curIdx < 0
      ? 0
      : ((curIdx + dir) % list.length + list.length) % list.length;
  playJukeboxItem(list[nextIdx]);
}

function toggleJukeboxLock() {
  const item = getCurrentItem();
  if (!item) return;
  const currentLock = getActiveLockSpec();

  if (currentLock === item.lockSpec) {
    audio.setJukeboxLock?.(null);
    audio.sfx?.('page');
  } else {
    // Play the track immediately if it isn't already spinning, then lock it across stages!
    if (!jbState.isPlaying || jbState.playingId !== item.id) {
      playJukeboxItem(item);
    }
    audio.setJukeboxLock?.(item.lockSpec);
    audio.sfx?.('buy');
  }

  syncDeckUI();
  renderTrackList();
}

/* =========================================================================
   DECK, TABS & TRACKLIST RENDERING
   ========================================================================= */
function syncDeckUI() {
  const item = getCurrentItem();
  if (!item) return;

  const deckEl = getEl('jukebox-deck');
  const cassetteEl = getEl('jukebox-cassette');
  const sideEl = getEl('jukebox-tape-side');
  const composerEl = getEl('jukebox-composer-tag');
  const bpmEl = getEl('jukebox-bpm-tag');
  const titleEl = getEl('jukebox-track-title');
  const subEl = getEl('jukebox-track-sub');
  const playBtn = getEl('btn-jukebox-play');
  const lockBtn = getEl('btn-jukebox-lock');
  const lockPill = getEl('jukebox-lock-status');
  const eqLed = getEl('jukebox-eq-led');
  const eqStateEl = getEl('jukebox-eq-state');

  const activeLock = getActiveLockSpec();
  const isCurrentLocked = Boolean(activeLock && activeLock === item.lockSpec);
  const lockedItem = activeLock ? findItemById(activeLock) : null;
  const playingNow = Boolean(jbState.isPlaying && !audio.muted);

  if (deckEl) {
    deckEl.classList.toggle('is-playing', playingNow);
    deckEl.style.setProperty('--jb-accent', item.accent || '#38bdf8');
  }
  if (cassetteEl) {
    cassetteEl.classList.toggle('is-playing', playingNow);
    cassetteEl.style.setProperty('--jb-accent', item.accent || '#38bdf8');
  }

  const sidePrefix =
    item.category === 'ost' ? 'SIDE A' : item.category === 'chiptune' ? 'SIDE B' : 'AMBIENT';
  const numStr = String(item.indexNum || 1).padStart(2, '0');
  if (sideEl) sideEl.textContent = `${sidePrefix} • #${numStr}`;
  if (composerEl) {
    composerEl.textContent = item.composer;
    composerEl.dataset.cat = item.category;
  }
  if (bpmEl) bpmEl.textContent = item.bpm ? `${item.bpm} BPM` : 'AMBIENT';
  if (titleEl) titleEl.textContent = item.title;
  if (subEl) subEl.textContent = item.subtitle;

  if (playBtn) {
    playBtn.textContent = jbState.isPlaying ? '⏸ Pause' : '▶ Play';
    playBtn.setAttribute('aria-pressed', jbState.isPlaying ? 'true' : 'false');
  }

  if (lockBtn) {
    lockBtn.classList.toggle('is-locked', isCurrentLocked);
    lockBtn.setAttribute('aria-pressed', isCurrentLocked ? 'true' : 'false');
    lockBtn.textContent = isCurrentLocked ? '📌 Stage Music Locked ✓' : '📌 Lock as Stage Music';
    lockBtn.title = isCurrentLocked
      ? `Locked to "${item.title}" across stages — click to unlock`
      : `Lock "${item.title}" so it keeps playing across every stage!`;
  }

  if (lockPill) {
    if (lockedItem) {
      lockPill.textContent = `📌 LOCKED: ${lockedItem.title}`;
      lockPill.classList.remove('hidden');
    } else {
      lockPill.textContent = '';
      lockPill.classList.add('hidden');
    }
  }

  if (eqLed) {
    eqLed.classList.toggle('is-live', playingNow);
    eqLed.classList.toggle('is-muted', Boolean(audio.muted));
  }
  if (eqStateEl) {
    if (audio.muted) eqStateEl.textContent = '🔇 MUTED';
    else if (!jbState.isPlaying) eqStateEl.textContent = 'PAUSED';
    else if (item.category === 'soundscape') eqStateEl.textContent = 'AMBIENT LIVE';
    else if (item.category === 'chiptune') eqStateEl.textContent = '8-BIT LIVE';
    else eqStateEl.textContent = 'STEREO HI-FI';
  }

  // Sync Category Tab active state
  const tabsEl = getEl('jukebox-tabs');
  if (tabsEl) {
    tabsEl.querySelectorAll('[data-jb-cat]').forEach(btn => {
      const active = btn.dataset.jbCat === jbState.activeCategory;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }
}

function renderTrackList() {
  const listEl = getEl('jukebox-track-list');
  if (!listEl) return;

  const list = getCategoryList(jbState.activeCategory);
  const activeLock = getActiveLockSpec();

  listEl.innerHTML = list
    .map(item => {
      const isSelected = item.id === jbState.selectedId;
      const isActivePlaying = isSelected && jbState.isPlaying && !audio.muted;
      const isLocked = Boolean(activeLock && activeLock === item.lockSpec);
      const numStr = String(item.indexNum || 1).padStart(2, '0');
      const bpmLabel = item.bpm ? `${item.bpm} BPM` : 'AMBIENT';

      return `
        <button
          type="button"
          class="jukebox-track-item ${isSelected ? 'active' : ''} ${isActivePlaying ? 'is-playing' : ''} ${isLocked ? 'is-locked' : ''}"
          data-jb-id="${escHtml(item.id)}"
          role="option"
          aria-selected="${isSelected ? 'true' : 'false'}"
          style="--jb-accent:${item.accent || '#38bdf8'};"
        >
          <span class="jb-track-num">
            ${
              isActivePlaying
                ? '<span class="jb-mini-eq" aria-hidden="true"><i></i><i></i><i></i></span>'
                : numStr
            }
          </span>
          <span class="jb-track-main">
            <span class="jb-track-name">${escHtml(item.title)}</span>
            <span class="jb-track-meta">${escHtml(item.subtitle)}</span>
          </span>
          <span class="jb-track-badges">
            ${isLocked ? '<span class="jb-pin-badge" title="Locked as Stage Music">📌</span>' : ''}
            <span class="jb-tag-pill">${escHtml(item.shortTag)}</span>
            <span class="jb-bpm-pill">${bpmLabel}</span>
          </span>
        </button>
      `;
    })
    .join('');

  listEl.querySelectorAll('.jukebox-track-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = findItemById(btn.dataset.jbId);
      if (item) {
        playJukeboxItem(item);
      }
    });
  });
}

/* =========================================================================
   LIVE 24-BAR WEB AUDIO FREQUENCY EQUALIZER CANVAS (560×110 @ 60 FPS)
   ========================================================================= */
function computeAmbientBarTarget(barIdx, t, theme) {
  const norm = barIdx / (EQ_BAR_COUNT - 1);
  if (theme === 'storm') {
    const gust = 0.45 + 0.35 * Math.sin(t * 1.4 - norm * 3.1) + 0.2 * Math.sin(t * 3.7 + barIdx * 0.9);
    return Math.max(0.06, gust * (1.05 - norm * 0.65));
  }
  if (theme === 'cyber') {
    const hum = norm < 0.3 ? 0.55 + 0.16 * Math.sin(t * 6.0 + barIdx) : 0.14;
    const bleep =
      norm > 0.55 && Math.sin(t * 4.2 + barIdx * 1.7) > 0.72
        ? 0.42 + 0.28 * Math.sin(t * 14 + barIdx)
        : 0;
    return Math.min(0.92, hum + bleep);
  }
  if (theme === 'rift') {
    const sweepPos = 0.5 + 0.42 * Math.sin(t * 0.85);
    const dist = Math.abs(norm - sweepPos);
    const band = Math.exp(-dist * dist * 16) * 0.72;
    const shimmer = 0.14 + 0.14 * Math.sin(t * 2.6 + barIdx * 0.8);
    return Math.min(0.92, band + shimmer);
  }
  if (theme === 'dawn') {
    const pad = Math.exp(-Math.pow((norm - 0.38) * 2.4, 2)) * (0.46 + 0.14 * Math.sin(t * 1.6 + barIdx * 0.4));
    const bird = norm > 0.68 && Math.sin(t * 5.2 + barIdx * 1.3) > 0.78 ? 0.36 : 0;
    return Math.min(0.88, 0.08 + pad + bird);
  }
  // suburbs: low UFO throb + periodic high-end cricket chirps
  const ufo = norm < 0.28 ? 0.42 + 0.22 * Math.sin(t * 2.1 + barIdx * 0.5) : 0.08;
  const cricket =
    norm > 0.72 && Math.sin(t * 7.5) > 0.45
      ? 0.35 + 0.22 * Math.abs(Math.sin(t * 26 + barIdx))
      : 0;
  return Math.min(0.88, ufo + cricket);
}

function drawEqualizerFrame(ts) {
  if (!jbState.open) {
    jbState.rafId = null;
    return;
  }

  const canvas = getEl('jukebox-eq-canvas');
  if (!canvas) {
    jbState.rafId = null;
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    jbState.rafId = null;
    return;
  }

  const dt = jbState.lastFrameTime ? Math.min(0.05, Math.max(0.001, (ts - jbState.lastFrameTime) / 1000)) : 1 / 60;
  jbState.lastFrameTime = ts;
  jbState.animTime += dt;

  const W = canvas.width || 560;
  const H = canvas.height || 110;
  const item = getCurrentItem();
  const playingNow = Boolean(jbState.isPlaying && !audio.muted);

  // Pull live FFT frequency bins from audio.getAnalyserData
  let rawBins = null;
  let totalEnergy = 0;
  if (typeof audio.getAnalyserData === 'function') {
    try {
      rawBins = audio.getAnalyserData(eqFreqBuffer) || eqFreqBuffer;
      if (rawBins && rawBins.length) {
        for (let i = 0; i < rawBins.length; i++) {
          totalEnergy += rawBins[i];
        }
      }
    } catch (_) {
      rawBins = null;
    }
  }

  const useLiveBins = Boolean(rawBins && rawBins.length > 0 && totalEnergy > 4);
  const useSoundscapeSynth = !useLiveBins && playingNow && item?.category === 'soundscape';
  const binCount = rawBins ? rawBins.length : 0;

  for (let i = 0; i < EQ_BAR_COUNT; i++) {
    let target = 0;
    if (useLiveBins) {
      // Perceptual log-spaced mapping across available FFT bins
      const ratioA = Math.pow(i / EQ_BAR_COUNT, 1.32);
      const ratioB = Math.pow((i + 1) / EQ_BAR_COUNT, 1.32);
      const startBin = Math.min(binCount - 1, Math.floor(ratioA * (binCount * 0.85)));
      const endBin = Math.min(binCount - 1, Math.max(startBin, Math.floor(ratioB * (binCount * 0.85))));
      let sum = 0;
      let count = 0;
      for (let b = startBin; b <= endBin; b++) {
        sum += rawBins[b] || 0;
        count++;
      }
      const avg = count > 0 ? sum / count / 255 : 0;
      // Gentle high-band gain tilt so cymbals & synth arps sparkle
      const tilt = 1.0 + (i / (EQ_BAR_COUNT - 1)) * 0.42;
      target = Math.min(1, Math.pow(avg * tilt, 0.92));
    } else if (useSoundscapeSynth) {
      target = computeAmbientBarTarget(i, jbState.animTime, item.theme);
    } else {
      target = 0;
    }

    // Smooth attack / release
    const cur = eqBarLevels[i];
    if (target > cur) {
      eqBarLevels[i] = cur + (target - cur) * Math.min(1, dt * 22);
    } else {
      eqBarLevels[i] = cur + (target - cur) * Math.min(1, dt * 7.5);
    }

    // Peak hold caps with gravity falloff
    if (eqBarLevels[i] >= eqPeakLevels[i]) {
      eqPeakLevels[i] = eqBarLevels[i];
      eqPeakHold[i] = 0.28;
    } else if (eqPeakHold[i] > 0) {
      eqPeakHold[i] -= dt;
    } else {
      eqPeakLevels[i] = Math.max(eqBarLevels[i], eqPeakLevels[i] - dt * 0.45);
    }
  }

  // Paint dark retro oscilloscope CRT screen
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#040814');
  bgGrad.addColorStop(0.7, '#091124');
  bgGrad.addColorStop(1, '#0d1630');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal dB grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1;
  for (let g = 1; g <= 4; g++) {
    const gy = Math.round((H - 12) * (g / 5)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(8, gy);
    ctx.lineTo(W - 8, gy);
    ctx.stroke();
  }

  // Draw 24 neon segmented bars + glowing peak caps
  const padX = 12;
  const padTop = 8;
  const padBottom = 10;
  const usableW = W - padX * 2;
  const usableH = H - padTop - padBottom;
  const gap = 5;
  const barW = Math.floor((usableW - gap * (EQ_BAR_COUNT - 1)) / EQ_BAR_COUNT);
  const startX = Math.floor((W - (barW * EQ_BAR_COUNT + gap * (EQ_BAR_COUNT - 1))) * 0.5);
  const floorY = H - padBottom;

  const segH = 4;
  const segGap = 2;
  const segStep = segH + segGap;
  const maxSegs = Math.max(1, Math.floor(usableH / segStep));

  const barGrad = ctx.createLinearGradient(0, floorY, 0, padTop);
  barGrad.addColorStop(0.0, '#22d3ee');
  barGrad.addColorStop(0.35, '#4ade80');
  barGrad.addColorStop(0.7, '#facc15');
  barGrad.addColorStop(0.92, '#f97316');
  barGrad.addColorStop(1.0, '#ec4899');

  for (let i = 0; i < EQ_BAR_COUNT; i++) {
    const bx = startX + i * (barW + gap);
    const val = eqBarLevels[i];
    const peak = eqPeakLevels[i];

    // Resting dim LED slots for authentic hardware look
    ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
    for (let s = 0; s < maxSegs; s++) {
      const sy = floorY - (s + 1) * segStep + segGap;
      ctx.fillRect(bx, sy, barW, segH);
    }

    // Lit neon segments
    const litSegs = Math.min(maxSegs, Math.round(val * maxSegs));
    if (litSegs > 0) {
      ctx.save();
      ctx.fillStyle = barGrad;
      ctx.shadowColor = val > 0.72 ? '#facc15' : '#22d3ee';
      ctx.shadowBlur = val > 0.55 ? 8 : 4;
      for (let s = 0; s < litSegs; s++) {
        const sy = floorY - (s + 1) * segStep + segGap;
        ctx.fillRect(bx, sy, barW, segH);
      }
      ctx.restore();

      // Subtle floor reflection
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.fillRect(bx, floorY + 2, barW, Math.min(6, Math.max(2, val * 6)));
    }

    // Floating bright peak hold cap
    if (peak > 0.035) {
      const peakY = Math.max(padTop, floorY - peak * usableH - 3);
      ctx.save();
      ctx.fillStyle = peak > 0.78 ? '#fef08a' : '#e0f2fe';
      ctx.shadowColor = peak > 0.78 ? '#facc15' : '#38bdf8';
      ctx.shadowBlur = 7;
      ctx.fillRect(bx, peakY, barW, 3);
      ctx.restore();
    }
  }

  // Faint CRT scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1);
  }

  jbState.rafId = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(drawEqualizerFrame)
    : null;
}

function startEqualizerLoop() {
  if (jbState.rafId != null) return;
  jbState.lastFrameTime = 0;
  if (typeof requestAnimationFrame === 'function') {
    jbState.rafId = requestAnimationFrame(drawEqualizerFrame);
  }
}

function stopEqualizerLoop() {
  if (jbState.rafId != null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(jbState.rafId);
  }
  jbState.rafId = null;
}

/* =========================================================================
   XBOX D-PAD & KEYBOARD FOCUS NAVIGATION (.gp-focus)
   ========================================================================= */
function getJukeboxNavTargets() {
  if (typeof document === 'undefined') return [];
  return Array.from(
    document.querySelectorAll(
      '#jukebox-overlay #jukebox-tabs .jukebox-tab-btn, ' +
        '#jukebox-overlay #btn-jukebox-prev, ' +
        '#jukebox-overlay #btn-jukebox-play, ' +
        '#jukebox-overlay #btn-jukebox-next, ' +
        '#jukebox-overlay #btn-jukebox-lock, ' +
        '#jukebox-overlay #jukebox-track-list .jukebox-track-item, ' +
        '#jukebox-overlay #btn-close-jukebox'
    )
  ).filter(el => !el.classList.contains('hidden') && !el.disabled);
}

function clearJukeboxFocus() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('#jukebox-overlay .gp-focus').forEach(el => el.classList.remove('gp-focus'));
}

export function applyJukeboxFocus() {
  const targets = getJukeboxNavTargets();
  clearJukeboxFocus();
  if (!targets.length) return;
  jbState.focusIdx = ((jbState.focusIdx % targets.length) + targets.length) % targets.length;
  const el = targets[jbState.focusIdx];
  el.classList.add('gp-focus');
  if (typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

export function stepJukeboxFocus(dx = 0, dy = 0) {
  const targets = getJukeboxNavTargets();
  if (!targets.length) return;
  const currentEl = targets[Math.max(0, Math.min(targets.length - 1, jbState.focusIdx))];
  const inTrackList = Boolean(currentEl && currentEl.classList.contains('jukebox-track-item'));
  const step = dx !== 0 ? dx : inTrackList ? dy * 2 : dy;
  jbState.focusIdx = ((jbState.focusIdx + step) % targets.length + targets.length) % targets.length;
  applyJukeboxFocus();
  audio.sfx?.('page');
}

export function activateJukeboxFocus() {
  const targets = getJukeboxNavTargets();
  if (!targets.length) return;
  const el = targets[Math.max(0, Math.min(targets.length - 1, jbState.focusIdx))];
  if (el) {
    el.click();
    // Re-apply focus after click in case tracklist re-rendered
    requestAnimationFrame(() => {
      if (jbState.open) applyJukeboxFocus();
    });
  }
}

export function updateJukeboxHints(device = 'keyboard') {
  const hint = getEl('jukebox-controls-hint');
  if (!hint) return;
  if (device === 'xbox') {
    hint.textContent = '🎮 D-Pad Navigate • A Play / Toggle • B Close';
  } else if (device === 'touch') {
    hint.textContent = 'Tap any track to play • Tap 📌 Lock to jam across stages';
  } else {
    hint.textContent = '↑↓←→ Navigate • Enter Select • Space Play/Pause • Esc Close';
  }
}

/* =========================================================================
   PUBLIC LIFECYCLE API: initJukebox, openJukebox, closeJukebox, isJukeboxOpen
   ========================================================================= */
export function isJukeboxOpen() {
  return jbState.open;
}

export function initJukebox({ onClose } = {}) {
  if (typeof onClose === 'function') {
    onCloseCallback = onClose;
  }
  if (jbState.initialized) return;
  jbState.initialized = true;

  getEl('btn-close-jukebox')?.addEventListener('click', () => {
    closeJukebox();
  });

  const overlay = getEl('jukebox-overlay');
  if (overlay) {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeJukebox();
    });
  }

  getEl('btn-jukebox-prev')?.addEventListener('click', () => stepJukeboxTrack(-1));
  getEl('btn-jukebox-play')?.addEventListener('click', () => toggleJukeboxPlayPause());
  getEl('btn-jukebox-next')?.addEventListener('click', () => stepJukeboxTrack(1));
  getEl('btn-jukebox-lock')?.addEventListener('click', () => toggleJukeboxLock());

  const tabsEl = getEl('jukebox-tabs');
  if (tabsEl) {
    tabsEl.querySelectorAll('[data-jb-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextCat = btn.dataset.jbCat;
        if (!JUKEBOX_CATALOG[nextCat]) return;
        jbState.activeCategory = nextCat;
        const catItems = getCategoryList(nextCat);
        if (catItems.length && !catItems.some(t => t.id === jbState.selectedId)) {
          jbState.selectedId = catItems[0].id;
        }
        audio.sfx?.('page');
        syncDeckUI();
        renderTrackList();
      });
    });
  }
}

export function openJukebox({ focusGamepad = false } = {}) {
  if (!jbState.initialized) initJukebox();

  // Remember whether the game was paused so we can restore the Pause low-pass filter on close
  jbState.restorePausedOnClose = Boolean(audio.paused);
  jbState.prevTrackBeforeSoundscape = null;

  // Unpause low-pass filter while inside Jukebox so tracks sound studio-crisp
  audio.setPaused?.(false);

  const detected = detectCurrentlyPlayingItem();
  if (detected.item) {
    jbState.activeCategory = detected.item.category;
    jbState.selectedId = detected.item.id;
    jbState.playingId = detected.playing ? detected.item.id : null;
    jbState.isPlaying = Boolean(detected.playing);
  }

  jbState.open = true;
  const overlay = getEl('jukebox-overlay');
  if (overlay) overlay.classList.remove('hidden');

  syncDeckUI();
  renderTrackList();
  startEqualizerLoop();

  // Focus active track or Play button for Xbox D-Pad users
  const targets = getJukeboxNavTargets();
  const activeTrackIdx = targets.findIndex(el => el.classList.contains('jukebox-track-item') && el.classList.contains('active'));
  jbState.focusIdx = activeTrackIdx >= 0 ? activeTrackIdx : 0;
  if (focusGamepad) {
    applyJukeboxFocus();
  }
  audio.sfx?.('page');
}

export function closeJukebox() {
  if (!jbState.open) return;
  jbState.open = false;
  stopEqualizerLoop();

  // If user previewed an ambient soundscape without locking it, stop soundscape & restore previous music
  const activeLock = getActiveLockSpec();
  const currentScTheme = audio.soundscape?.theme || null;
  if (currentScTheme && activeLock !== `soundscape:${currentScTheme}`) {
    audio.stopComicSoundscape?.();
    if (jbState.prevTrackBeforeSoundscape) {
      const prev = jbState.prevTrackBeforeSoundscape;
      jbState.prevTrackBeforeSoundscape = null;
      if (prev.wasChiptune) {
        audio.playTrackKey?.(`chiptune:${prev.sagaId}`, { crossfadeSec: 0.35, force: true });
      } else {
        audio.playTrackKey?.(prev.trackKey, { crossfadeSec: 0.45, force: true, _forceStudio: true });
      }
    }
  }
  jbState.prevTrackBeforeSoundscape = null;

  // Restore pause low-pass filter if Jukebox was opened from Pause Menu
  if (jbState.restorePausedOnClose) {
    audio.setPaused?.(true);
  }
  jbState.restorePausedOnClose = false;

  const overlay = getEl('jukebox-overlay');
  if (overlay) overlay.classList.add('hidden');
  clearJukeboxFocus();

  onCloseCallback();
}
