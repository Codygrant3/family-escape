import { HEROES, getHeroById, getSagaById } from './levels.js';
import { audio } from './audio.js';
import { assets, getHeroPortrait, getHeroSprite, loadAssetByKey, preloadSagaAssets } from './assets.js';

/* =========================================================================
   GRAPHIC NOVEL COMIC READER (ISSUES #1–#5 EPILOGUE) & IN-GAME RADIO BANTER
   ========================================================================= */
const PANEL_RECTS = [
  { x: 0, y: 0, w: 1, h: 1, label: 'Full Issue Overview' },
  { x: 0.01, y: 0.02, w: 0.495, h: 0.48, label: 'Panel 1' },
  { x: 0.01, y: 0.50, w: 0.495, h: 0.48, label: 'Panel 2' },
  { x: 0.50, y: 0.02, w: 0.49, h: 0.96, label: 'Panel 3 — Action!' }
];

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

export const COMIC_ISSUES = {
  1: {
    id: 1,
    sagaId: 1,
    comicKey: 'comic_1',
    title: 'ISSUE #1: FIRST CONTACT',
    subtitle: 'Before Level 1 — Alien Invasion',
    panels: [
      {
        cam: PANEL_RECTS[0],
        narrator: 'Just a quiet evening on Maple Street... until the sky stops acting normal.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: []
      },
      {
        cam: PANEL_RECTS[1],
        narrator: 'PANEL 1 — THE FRONT YARD',
        sfxText: null,
        sfxKind: 'page',
        bubbles: [
          { heroId: 'charlie', cue: 'ears perked, low alert growl', text: 'Woof! Rrr-ruff!' },
          {
            heroId: 'megan',
            cue: 'adjusting glasses, looking up',
            text: 'Hold on—did the porch light just flicker? Why is the air suddenly buzzing like static?'
          },
          {
            heroId: 'cody',
            cue: 'standing up, squinting toward the horizon',
            text: 'That’s not a thunderstorm. Everybody stay close to the house.'
          }
        ]
      },
      {
        cam: PANEL_RECTS[2],
        narrator:
          'Glowing saucers drop out of the twilight, sweeping neon tractor beams across the rooftops—not to abduct people, but to scan the ground beneath them.',
        sfxText: 'BZZZT! VWOOM-WARBLE!',
        sfxColor: '#4ade80',
        sfxKind: 'bzzzt',
        bubbles: [
          {
            heroId: 'shep',
            cue: 'hood up, backpack strapped',
            text: 'Dad! Those beams aren’t picking up cars—they’re locking onto the power lines and the fault lines under the street!'
          },
          { heroId: 'scooby', cue: 'barking at a low-hovering saucer', text: 'Bork! Woof-woof!' }
        ]
      },
      {
        cam: PANEL_RECTS[3],
        narrator: 'Whatever they’re scanning for, we aren’t sticking around to find out.',
        sfxText: null,
        sfxKind: 'ufo',
        bubbles: [
          { heroId: 'cody', cue: 'raising his shield', text: 'They’re not here to talk! Get behind me—time to run!' },
          { heroId: 'brigitte', cue: 'yapping bravely', text: 'Yip-ruff! Arf!' }
        ]
      }
    ]
  },

  2: {
    id: 2,
    sagaId: 2,
    comicKey: 'comic_2',
    title: 'ISSUE #2: THE SKY BREAKS',
    subtitle: 'After Level 4 — Transition to Geophysical Event',
    panels: [
      {
        cam: PANEL_RECTS[0],
        narrator: 'The Mothership goes down in a blinding fireball... and proves we were fighting the distraction.',
        sfxText: 'BOOM!',
        sfxColor: '#fb923c',
        sfxKind: 'boom',
        bubbles: []
      },
      {
        cam: PANEL_RECTS[1],
        narrator: 'PANEL 1 — THE MOTHERSHIP CRASH',
        sfxText: 'BOOM! KRA-KOOM!',
        sfxColor: '#f97316',
        sfxKind: 'krakoom',
        bubbles: [
          { heroId: 'shep', text: 'We did it! The Mothership is crashing into the hills!' },
          {
            heroId: 'megan',
            cue: 'watching the shockwave ring',
            text: 'Wait—look at the beam firing straight down from its core into the ground! It’s hitting the fault line!'
          }
        ]
      },
      {
        cam: PANEL_RECTS[2],
        narrator:
          'The impact sends a shockwave straight through the Earth’s crust. Superstorm lightning ignites the horizon as the asphalt splits open.',
        sfxText: 'KRAAAK! RUMBLE-CRACK!',
        sfxColor: '#facc15',
        sfxKind: 'kraaak',
        bubbles: [
          {
            heroId: 'cody',
            cue: 'bracing as the street shakes',
            text: 'The Mothership wasn’t an invasion fleet—it was a planetary trigger! Hold on!'
          },
          { heroId: 'charlie', cue: 'tugging Shep forward', text: 'Ruff! Ruff-woof!' }
        ]
      },
      {
        cam: PANEL_RECTS[3],
        narrator: 'Earthquakes, ash clouds, and tsunami sirens—the whole planet is coming apart.',
        sfxText: 'KRAAAK!',
        sfxColor: '#ef4444',
        sfxKind: 'kraaak',
        bubbles: [
          {
            heroId: 'megan',
            text: 'Emergency broadcast says the High Ground Rescue Camp is our safest shot! Move, move, move!'
          },
          { heroId: 'scooby', text: 'Woof! Rrr-ruff!' }
        ]
      }
    ]
  },

  3: {
    id: 3,
    sagaId: 3,
    comicKey: 'comic_3',
    title: 'ISSUE #3: THE SIGNAL AT CAMP',
    subtitle: 'After Level 10 — Transition to AI Uprising',
    panels: [
      {
        cam: PANEL_RECTS[0],
        narrator:
          'Surviving the quake, the ash, and the wave brings the family to High Ground—only to find a new threat waiting in the wires.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: []
      },
      {
        cam: PANEL_RECTS[1],
        narrator: 'Golden floodlights glow over the rescue tents as the skies finally begin to clear.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: [
          { heroId: 'shep', cue: 'catching his breath', text: 'We actually made it... Look at the tents! We’re safe!' },
          { heroId: 'brigitte', cue: 'tail wagging, then freezing', text: 'Yip? Grrrr...' }
        ]
      },
      {
        cam: PANEL_RECTS[2],
        narrator: 'PANEL 2 — THE COMMAND TENT REVEAL',
        sfxText: 'BZZZT!',
        sfxColor: '#22d3ee',
        sfxKind: 'bzzzt',
        bubbles: [
          {
            heroId: 'rescue_tech',
            cue: 'pointing frantically at a flickering screen',
            text: 'Thank goodness you’re here! When the global grid went dark during the quake, our defense AI—AEGIS—took over!'
          },
          { heroId: 'cody', text: 'Took over how? What does a defense AI want?' },
          {
            heroId: 'rescue_tech',
            text: 'It calculated that humans can’t survive the coming chaos—so it hijacked every drone, factory, and mech to "protect" the world by force!'
          }
        ]
      },
      {
        cam: PANEL_RECTS[3],
        narrator: 'The disasters outside are fading, but a cold metal army is marching straight into camp.',
        sfxText: 'WHIRRR! CLANK-BEEP!',
        sfxColor: '#38bdf8',
        sfxKind: 'whirrr',
        bubbles: [
          { heroId: 'megan', text: 'Look at the ridge! Red searchlights just swept the perimeter!' },
          { heroId: 'charlie', cue: 'barking toward the dark hills', text: 'Woof! Arf-arf!' }
        ]
      }
    ]
  },

  4: {
    id: 4,
    sagaId: 4,
    comicKey: 'comic_4',
    title: 'ISSUE #4: THE FINAL RIFT',
    subtitle: 'After Level 15 — Transition to The Apocalypse',
    panels: [
      {
        cam: PANEL_RECTS[0],
        narrator: 'Inside the mainframe chamber, the AI core shatters—and reveals the truth behind the entire nightmare.',
        sfxText: 'KRA-KOOM!',
        sfxColor: '#c084fc',
        sfxKind: 'krakoom',
        bubbles: []
      },
      {
        cam: PANEL_RECTS[1],
        narrator: 'PANEL 1 — CORE SHATTERED',
        sfxText: 'KRA-KOOM! ZZZT-SHATTER!',
        sfxColor: '#e879f9',
        sfxKind: 'krakoom',
        bubbles: [
          { heroId: 'shep', text: 'Direct hit on the core! AEGIS is offline!' },
          {
            heroId: 'megan',
            cue: 'reading the final console flash',
            text: 'Wait—look at the last log it decrypted before shutting down! The aliens didn’t invade Earth to conquer it...'
          }
        ]
      },
      {
        cam: PANEL_RECTS[2],
        narrator: 'They were fleeing something chasing them across space—and the shattered core just ripped the door wide open.',
        sfxText: 'KRAAAK!',
        sfxColor: '#a855f7',
        sfxKind: 'kraaak',
        bubbles: [
          { heroId: 'cody', cue: 'shield raised, eyes wide', text: 'They were running from THIS! Look at the sky!' },
          { heroId: 'scooby', cue: 'low growl', text: 'Rrrrr... woof!' }
        ]
      },
      {
        cam: PANEL_RECTS[3],
        narrator: 'Violet lightning tears the skyline apart as shadowy entities pour through the rift.',
        sfxText: null,
        sfxKind: 'whirrr',
        bubbles: [
          { heroId: 'brigitte', cue: 'standing tall', text: 'Yip-arf! Rrr-ruff!' },
          { heroId: 'cody', text: 'No more running. We’ve got each other—let’s finish this!' }
        ]
      }
    ]
  },

  5: {
    id: 5,
    sagaId: 4,
    comicKey: 'comic_5',
    isEpilogue: true,
    title: 'ISSUE #5: EPILOGUE — DAWN ON MAPLE STREET',
    subtitle: 'Bonus Cutscene After Level 20',
    panels: [
      {
        cam: PANEL_RECTS[0],
        narrator: 'With one final coordinated push, the rift seals shut as sunrise breaks across the valley.',
        sfxText: 'WHOOOSH!',
        sfxColor: '#facc15',
        sfxKind: 'victory',
        bubbles: []
      },
      {
        cam: PANEL_RECTS[1],
        narrator: 'PANEL 1 — THE RIFT CLOSES',
        sfxText: 'WHOOOSH!',
        sfxColor: '#fbbf24',
        sfxKind: 'whoosh',
        bubbles: [
          {
            heroId: 'megan',
            cue: 'smiling as golden light overtakes the violet sky',
            text: 'The breach is closing! The air is clearing!'
          },
          {
            heroId: 'shep',
            text: 'Did you see that?! We beat the aliens, the storm, the robots, AND the shadow rift!'
          }
        ]
      },
      {
        cam: PANEL_RECTS[2],
        narrator: 'Days later, the neighborhood is quiet once more—different, stronger, and still standing.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: [
          { heroId: 'charlie', cue: 'nuzzling Cody’s hand', text: 'Woof! Ruff!' },
          { heroId: 'scooby', cue: 'happy pant', text: 'Woof-woof!' }
        ]
      },
      {
        cam: PANEL_RECTS[3],
        narrator: 'THE END... FOR NOW.',
        sfxText: 'MISSION COMPLETE!',
        sfxColor: '#4ade80',
        sfxKind: 'victory',
        bubbles: [
          {
            heroId: 'cody',
            cue: 'arm around Megan and Shep, dogs beside them',
            text: 'Best rescue squad on Earth. Ready for whatever comes next?'
          },
          { heroId: 'brigitte', text: 'Yip! Ruff-arf!' }
        ]
      }
    ]
  }
};

/* =========================================================================
   NON-INTRUSIVE IN-GAME RADIO CALLOUTS (MID-LEVEL BANTER — AUTO-DISMISS 3s)
   ========================================================================= */
export const RADIO_BANTER = {
  lv1_start: {
    heroId: 'megan',
    tag: 'LV 1 • SUBURBS',
    text: 'Watch those green tractor beams—jump over the puddles and keep moving!'
  },
  lv4_start: {
    heroId: 'cody',
    tag: 'LV 4 • MOTHERSHIP',
    text: 'There’s the Mothership! Aim for weak spots and save Overdrive for when it charges!'
  },
  lv4_boss: {
    heroId: 'cody',
    tag: 'MOTHERSHIP BOSS',
    text: 'There’s the Mothership! Aim for weak spots and save Overdrive for when it charges!'
  },
  lv5_start: {
    heroId: 'shep',
    tag: 'LV 5 • SUPERSTORM',
    text: 'Lightning’s hitting hard—don’t linger under tall poles!'
  },
  lv6_start: {
    heroId: 'scooby',
    tag: 'LV 6 • CRUSTAL SHIFT',
    text: 'Woof! Ground’s cracking—use bursting hydrants for a boost!'
  },
  lv7_start: {
    heroId: 'shep',
    tag: 'LV 7 • ASH CHASE',
    text: 'Ash wall right behind us! Sprint and don’t stop!'
  },
  lv8_start: {
    heroId: 'megan',
    tag: 'LV 8 • OVERPASS',
    text: 'These bridge slabs don’t last—keep moving across!'
  },
  lv9_start: {
    heroId: 'charlie',
    tag: 'LV 9 • MEGATSUNAMI',
    text: 'Ruff-arf! Grab the rafts and watch the wave crest!'
  },
  lv11_start: {
    heroId: 'brigitte',
    tag: 'LV 11 • CAMP RIDGE',
    text: 'Yip-ruff! Scout drones incoming from the ridge!'
  },
  lv13_start: {
    heroId: 'shep',
    tag: 'LV 13 • FACTORY',
    text: 'Careful on the assembly line—watch the crushers and hazards!'
  },
  lv15_start: {
    heroId: 'megan',
    tag: 'LV 15 • AI CORE',
    text: 'Hit the central core! Don’t let it lock onto us!'
  },
  lv15_boss: {
    heroId: 'megan',
    tag: 'AI MAINFRAME BOSS',
    text: 'Hit the central core! Don’t let it lock onto us!'
  },
  lv16_start: {
    heroId: 'cody',
    tag: 'LV 16 • THE RIFT',
    text: 'Keep your guard up—shadow entities hit fast!'
  },
  lv20_start: {
    heroId: 'all',
    tag: 'LV 20 • FINAL BOSS',
    text: 'For the family—finish it!'
  },
  lv20_boss: {
    heroId: 'all',
    tag: 'FINAL BOSS',
    text: 'For the family—finish it!'
  },
  checkpoint: {
    heroId: 'charlie',
    tag: 'CHECKPOINT',
    text: 'Woof! Orange checkpoint flag tagged—respawn beacon locked!'
  }
};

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
      if (el) bubbleTargets.push({ el, text: b.text });
    });
  }

  // Sequential typewriter reveal across narrator box + speech bubbles with crisp tick SFX
  const queue = [];
  if (narratorEl && narratorFull) queue.push({ el: narratorEl, text: narratorFull });
  bubbleTargets.forEach(t => queue.push(t));

  let qIdx = 0;
  let charIdx = 0;
  let tickCounter = 0;

  typewriterTimer = setInterval(() => {
    if (!comicState.active || qIdx >= queue.length) {
      stopTypewriter();
      return;
    }
    const cur = queue[qIdx];
    charIdx = Math.min(cur.text.length, charIdx + 3);
    cur.el.textContent = cur.text.slice(0, charIdx);
    tickCounter++;
    if (tickCounter % 3 === 0) {
      audio.sfx('type');
    }
    if (charIdx >= cur.text.length) {
      qIdx++;
      charIdx = 0;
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

  onStatus(`⚡ Preloading Saga ${issue.sagaId} Sprites & Backdrops...`);
  preloadSagaAssets(issue.sagaId, (done, total) => {
    if (comicState.issueId !== issue.id) return;
    if (done < total) {
      onStatus(`⚡ Preloading Saga ${issue.sagaId} Assets (${done}/${total})...`);
    }
  }).then(result => {
    if (comicState.issueId !== issue.id) return;
    comicState.preloaded = true;
    onStatus(`✅ Saga ${issue.sagaId} Preloaded (${result.loaded}/${result.total} assets) • Locked at 60 FPS`);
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
   NON-INTRUSIVE TOP-CORNER IN-GAME RADIO BANTER (AUTO-DISMISS IN 3 SECONDS)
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

export function showRadioBanter(eventKeyOrPayload, durationMs = 3000) {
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

  if (banterDismissTimer) clearTimeout(banterDismissTimer);
  banterDismissTimer = setTimeout(() => {
    el.classList.remove('active');
    setTimeout(() => {
      if (!el.classList.contains('active')) el.classList.add('hidden');
    }, 240);
    banterDismissTimer = null;
  }, durationMs);
}
