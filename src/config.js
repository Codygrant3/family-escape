/* =========================================================================
   FAMILY ESCAPE — CANONICAL GAME CONFIG
   HEROES (6-hero roster & specs), SAGAS, LEVEL_CONFIGS (Levels 1–20),
   COMIC_SCRIPTS (Issues #1–#5) & RADIO_CALLOUTS (mid-level comms).
   Pure data module: no imports, safe for every other module to consume.
   ========================================================================= */

export const RADIO_CALLOUT_MS = 3200;

export const HEROES = [
  {
    id: 'cody',
    name: 'Cody',
    role: 'Shield Guardian',
    ability: 'SHIELD BASH',
    color: '#2563eb',
    icon: '🛡️',
    hp: 130,
    speed: 300,
    jump: 640,
    desc: 'Deflects projectiles & smashes heavy obstacles!',
    tactical: 'Charges forward behind a glowing energy riot shield, reflecting enemy fire back at attackers and shattering barricades in his path.'
  },
  {
    id: 'megan',
    name: 'Megan',
    role: 'Aero Striker',
    ability: 'AERO GLIDE',
    color: '#ec4899',
    icon: '✨',
    hp: 100,
    speed: 330,
    jump: 650,
    desc: 'Double-jump + hover glide over wide gaps!',
    tactical: 'Double-jump, then hold Jump to hover-glide across wide magma fissures and abyss gaps while firing spinning Aero Starbursts.'
  },
  {
    id: 'shep',
    name: 'Shep',
    role: 'Hyper Dasher',
    ability: 'HYPER DASH',
    color: '#f59e0b',
    icon: '⚡',
    hp: 105,
    speed: 375,
    jump: 660,
    desc: 'Lightning phase dash with invulnerability!',
    tactical: 'Bursts forward in a crackling lightning phase dash with brief invulnerability frames—perfect for outrunning ash walls and tsunami crests.'
  },
  {
    id: 'scooby',
    name: 'Scooby',
    role: 'Heavy Hound',
    ability: 'SEISMIC GROUND-POUND',
    color: '#d97706',
    icon: '🐕',
    hp: 120,
    speed: 315,
    jump: 615,
    desc: 'Air-slam shockwave stuns & shatters barricades!',
    tactical: 'Leaps and slams down with a seismic shockwave that stuns every nearby enemy and shatters barricades and alien tech.'
  },
  {
    id: 'brigitte',
    name: 'Brigitte',
    role: 'Sonic Pomeranian',
    ability: 'SONIC BARK',
    color: '#f97316',
    icon: '🦊',
    hp: 95,
    speed: 350,
    jump: 675,
    desc: '360° soundwave clears shots & repels drones!',
    tactical: 'Unleashes a 360-degree radial soundwave that turns hostile projectiles against enemies and knocks back aerial drones and UFOs.'
  },
  {
    id: 'charlie',
    name: 'Charlie',
    role: 'Scout Tracker',
    ability: 'TRACKER SURGE',
    color: '#10b981',
    icon: '🐾',
    hp: 110,
    speed: 360,
    jump: 650,
    desc: 'Triple-dash + pickup magnet radius!',
    tactical: 'Chains a rapid triple-dash and supercharges his tracker nose, magnetizing nearby medkits and energy cells. Low sprints slip under laser gates.'
  }
];

export const SAGAS = [
  {
    id: 1,
    key: 'saga1',
    tag: 'Saga 1 • Levels 1–4',
    title: 'Alien Invasion',
    levels: 'Suburban Twilight → Mothership Showdown',
    startLevel: 1,
    endLevel: 4,
    comicKey: 'comic_1',
    palette: { skyTop: '#1e1b4b', skyBot: '#312e81', ground: '#334155', accent: '#4ade80' },
    musicTempo: 122,
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] // Am - F - C - G
  },
  {
    id: 2,
    key: 'saga2',
    tag: 'Saga 2 • Levels 5–10',
    title: 'Geophysical Event',
    levels: 'Superstorm → Magma Fissures → Megatsunami → Camp',
    startLevel: 5,
    endLevel: 10,
    comicKey: 'comic_2',
    palette: { skyTop: '#7c2d12', skyBot: '#ea580c', ground: '#44403c', accent: '#fb923c' },
    musicTempo: 132,
    chords: [[50, 53, 57], [58, 62, 65], [53, 57, 60], [48, 52, 55]] // Dm - Bb - F - C
  },
  {
    id: 3,
    key: 'saga3',
    tag: 'Saga 3 • Levels 11–15',
    title: 'AI Uprising',
    levels: 'Camp Perimeter → Cyber City → Factory → AI Core',
    startLevel: 11,
    endLevel: 15,
    comicKey: 'comic_3',
    palette: { skyTop: '#0f172a', skyBot: '#0e7490', ground: '#1e293b', accent: '#22d3ee' },
    musicTempo: 138,
    chords: [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]] // Em - C - G - D
  },
  {
    id: 4,
    key: 'saga4',
    tag: 'Saga 4 • Levels 16–20',
    title: 'The Apocalypse',
    levels: 'Dimensional Rift → Obsidian Ruins → Abyssal Bridge',
    startLevel: 16,
    endLevel: 20,
    comicKey: 'comic_4',
    palette: { skyTop: '#2e1065', skyBot: '#701a75', ground: '#18181b', accent: '#c084fc' },
    musicTempo: 144,
    chords: [[48, 51, 55], [56, 60, 63], [51, 55, 58], [58, 62, 65]] // Cm - Ab - Eb - Bb
  }
];

export const LEVEL_CONFIGS = [
  // Saga 1 (1-4)
  { lv: 1, saga: 1, name: 'Maple Street Contact', bgKey: 'saga1_bg', musicKey: 'saga1_suburbs', boss: false, length: 3400 },
  { lv: 2, saga: 1, name: 'Tractor Beam Alley', bgKey: 'saga1_bg', musicKey: 'lv2_tractor_alley', boss: false, length: 3800 },
  { lv: 3, saga: 1, name: 'Suburban Blockade', bgKey: 'saga1_bg', musicKey: 'lv3_suburban_blockade', boss: false, length: 4200 },
  { lv: 4, saga: 1, name: 'Mothership Showdown', bgKey: 'saga1_bg', musicKey: 'lv4_mothership_approach', boss: true, bossName: 'ALIEN MOTHERSHIP', length: 3600 },
  // Saga 2 (5-10)
  { lv: 5, saga: 2, name: 'Electromagnetic Superstorm', bgKey: 'saga2_bg_1', musicKey: 'saga2_disaster', boss: false, length: 3800 },
  { lv: 6, saga: 2, name: 'Crustal Shift Quake', bgKey: 'saga2_bg_1', musicKey: 'lv6_crustal_quake', boss: false, length: 4100 },
  { lv: 7, saga: 2, name: 'Pyroclastic Ash Outrun', bgKey: 'saga2_bg_2', musicKey: 'saga2_chase', boss: false, length: 4400, chaser: 'PYROCLASTIC ASH WALL' },
  { lv: 8, saga: 2, name: 'Shattered Overpass', bgKey: 'saga2_bg_2', musicKey: 'lv8_shattered_overpass', boss: false, length: 4400 },
  { lv: 9, saga: 2, name: 'Megatsunami Bridge Surge', bgKey: 'saga2_bg_3', musicKey: 'lv9_megatsunami_surge', boss: false, length: 4600, chaser: 'MEGATSUNAMI CREST' },
  { lv: 10, saga: 2, name: 'High Ground Evacuation Camp', bgKey: 'saga2_bg_4', musicKey: 'lv10_high_ground', boss: true, bossName: 'CATACLYSM MEGA-TREMOR', length: 4200 },
  // Saga 3 (11-15)
  { lv: 11, saga: 3, name: 'Perimeter Searchlights', bgKey: 'saga3_bg_1', musicKey: 'lv11_perimeter_searchlights', boss: false, length: 4000 },
  { lv: 12, saga: 3, name: 'Cyber-Occupied Avenue', bgKey: 'saga3_bg_2', musicKey: 'saga3_cyber', boss: false, length: 4300 },
  { lv: 13, saga: 3, name: 'Automated Assembly Line', bgKey: 'saga3_bg_3', musicKey: 'lv13_assembly_line', boss: false, length: 4500 },
  { lv: 14, saga: 3, name: 'Tesla Grid Gauntlet', bgKey: 'saga3_bg_3', musicKey: 'lv14_tesla_gauntlet', boss: false, length: 4700 },
  { lv: 15, saga: 3, name: 'AI Central Mainframe Core', bgKey: 'saga3_bg_4', musicKey: 'lv15_ai_mainframe', boss: true, bossName: 'OMEGA AI CORE', length: 4200 },
  // Saga 4 (16-20)
  { lv: 16, saga: 4, name: 'The Dimensional Breach', bgKey: 'saga4_bg_1', musicKey: 'saga4_rift', boss: false, length: 4400 },
  { lv: 17, saga: 4, name: 'Floating Obsidian Monoliths', bgKey: 'saga4_bg_2', musicKey: 'lv17_obsidian_monoliths', boss: false, length: 4600 },
  { lv: 18, saga: 4, name: 'Abyssal Suspension Bridge', bgKey: 'saga4_bg_3', musicKey: 'lv18_abyssal_bridge', boss: false, length: 4800 },
  { lv: 19, saga: 4, name: 'Void Meteor Storm', bgKey: 'saga4_bg_2', musicKey: 'lv19_void_meteors', boss: false, length: 5000 },
  { lv: 20, saga: 4, name: 'Sanctuary Dawn Finale', bgKey: 'saga4_bg_4', musicKey: 'lv20_sanctuary_finale', boss: true, bossName: 'ABYSSAL OVERLORD', length: 4600 }
];

export const COMIC_PANELS = [
  { x: 0, y: 0, w: 1, h: 1, label: 'Full Issue Overview' },
  { x: 0, y: 0, w: 0.52, h: 0.54, label: 'Panel 1' },
  { x: 0, y: 0.46, w: 0.52, h: 0.54, label: 'Panel 2' },
  { x: 0.48, y: 0, w: 0.52, h: 1, label: 'Panel 3 — Action!' }
];

/* -------------------------------------------------------------------------
   COMIC SCRIPT DATA (Issues #1–#5) — panel camera rects + verbatim script
   ------------------------------------------------------------------------- */
export const COMIC_PANEL_RECTS = [
  { x: 0, y: 0, w: 1, h: 1, label: 'Full Issue Overview' },
  { x: 0.01, y: 0.02, w: 0.495, h: 0.48, label: 'Panel 1' },
  { x: 0.01, y: 0.50, w: 0.495, h: 0.48, label: 'Panel 2' },
  { x: 0.50, y: 0.02, w: 0.49, h: 0.96, label: 'Panel 3 — Action!' }
];

export const COMIC_SCRIPTS = {
  1: {
    id: 1,
    sagaId: 1,
    comicKey: 'comic_1',
    title: 'ISSUE #1: FIRST CONTACT',
    subtitle: 'Before Level 1 — Alien Invasion',
    panels: [
      {
        cam: COMIC_PANEL_RECTS[0],
        narrator: 'Just a quiet evening on Maple Street... until the sky stops acting normal.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: []
      },
      {
        cam: COMIC_PANEL_RECTS[1],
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
        cam: COMIC_PANEL_RECTS[2],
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
        cam: COMIC_PANEL_RECTS[3],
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
        cam: COMIC_PANEL_RECTS[0],
        narrator: 'The Mothership goes down in a blinding fireball... and proves we were fighting the distraction.',
        sfxText: 'BOOM!',
        sfxColor: '#fb923c',
        sfxKind: 'boom',
        bubbles: []
      },
      {
        cam: COMIC_PANEL_RECTS[1],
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
        cam: COMIC_PANEL_RECTS[2],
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
        cam: COMIC_PANEL_RECTS[3],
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
        cam: COMIC_PANEL_RECTS[0],
        narrator:
          'Surviving the quake, the ash, and the wave brings the family to High Ground—only to find a new threat waiting in the wires.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: []
      },
      {
        cam: COMIC_PANEL_RECTS[1],
        narrator: 'Golden floodlights glow over the rescue tents as the skies finally begin to clear.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: [
          { heroId: 'shep', cue: 'catching his breath', text: 'We actually made it... Look at the tents! We’re safe!' },
          { heroId: 'brigitte', cue: 'tail wagging, then freezing', text: 'Yip? Grrrr...' }
        ]
      },
      {
        cam: COMIC_PANEL_RECTS[2],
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
        cam: COMIC_PANEL_RECTS[3],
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
        cam: COMIC_PANEL_RECTS[0],
        narrator: 'Inside the mainframe chamber, the AI core shatters—and reveals the truth behind the entire nightmare.',
        sfxText: 'KRA-KOOM!',
        sfxColor: '#c084fc',
        sfxKind: 'krakoom',
        bubbles: []
      },
      {
        cam: COMIC_PANEL_RECTS[1],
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
        cam: COMIC_PANEL_RECTS[2],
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
        cam: COMIC_PANEL_RECTS[3],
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
        cam: COMIC_PANEL_RECTS[0],
        narrator: 'With one final coordinated push, the rift seals shut as sunrise breaks across the valley.',
        sfxText: 'WHOOOSH!',
        sfxColor: '#facc15',
        sfxKind: 'victory',
        bubbles: []
      },
      {
        cam: COMIC_PANEL_RECTS[1],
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
        cam: COMIC_PANEL_RECTS[2],
        narrator: 'Days later, the neighborhood is quiet once more—different, stronger, and still standing.',
        sfxText: null,
        sfxKind: 'page',
        bubbles: [
          { heroId: 'charlie', cue: 'nuzzling Cody’s hand', text: 'Woof! Ruff!' },
          { heroId: 'scooby', cue: 'happy pant', text: 'Woof-woof!' }
        ]
      },
      {
        cam: COMIC_PANEL_RECTS[3],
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

/* -------------------------------------------------------------------------
   NON-INTRUSIVE MID-LEVEL RADIO CALLOUTS (auto-dismiss after RADIO_CALLOUT_MS)
   ------------------------------------------------------------------------- */
export const RADIO_CALLOUTS = {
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
   DIFFICULTY MODES (#11)
   ========================================================================= */
export const DIFFICULTY_MODES = {
  kid: {
    id: 'kid',
    name: 'Kid Mode',
    icon: '🌟',
    desc: 'Forgiving enemy fire, -35% damage taken, generous boss pacing.',
    enemyDmgMult: 0.65,
    enemyFireMult: 1.35, // higher = slower cadence
    bossHpMult: 0.8,
    scoreMult: 0.85,
    xpMult: 1.0,
    bossBonusStar: false,
    coyoteBonus: 0.05,
    autoReviveOnce: true,
    pitDmg: 12
  },
  family: {
    id: 'family',
    name: 'Family',
    icon: '🛡️',
    desc: 'Balanced AA comic adventure—ideal for family runs.',
    enemyDmgMult: 1.0,
    enemyFireMult: 1.0,
    bossHpMult: 1.0,
    scoreMult: 1.0,
    xpMult: 1.0,
    bossBonusStar: false,
    coyoteBonus: 0,
    autoReviveOnce: false,
    pitDmg: 25
  },
  heroic: {
    id: 'heroic',
    name: 'Heroic',
    icon: '⚡',
    desc: '+25% enemy damage, faster fire & tougher bosses. +25% score.',
    enemyDmgMult: 1.25,
    enemyFireMult: 0.82,
    bossHpMult: 1.18,
    scoreMult: 1.25,
    xpMult: 1.25,
    bossBonusStar: true,
    coyoteBonus: 0,
    autoReviveOnce: false,
    pitDmg: 25
  },
  nightmare: {
    id: 'nightmare',
    name: 'Nightmare',
    icon: '💀',
    desc: 'Relentless fire, +50% damage, +35% boss HP. +50% score!',
    enemyDmgMult: 1.5,
    enemyFireMult: 0.68,
    bossHpMult: 1.35,
    scoreMult: 1.5,
    xpMult: 1.5,
    bossBonusStar: true,
    coyoteBonus: 0,
    autoReviveOnce: false,
    pitDmg: 30
  }
};

/* =========================================================================
   STAR-POWERED FAMILY UPGRADE BENCH (#9)
   ========================================================================= */
export const UPGRADES = [
  {
    id: 'od_turbo',
    name: 'Overdrive Dynamo',
    icon: '⚡',
    desc: 'Recharges Overdrive & Family Ultimate faster on every hit and cell.',
    costs: [3, 6, 10],
    perTierLabel: '+20% OD Gain / tier'
  },
  {
    id: 'shield_amp',
    name: 'Resonance Amplifier',
    icon: '🌀',
    desc: 'Expands special ability shockwaves, shield bash & sonic bark radius.',
    costs: [3, 6, 10],
    perTierLabel: '+18% Special Power / tier'
  },
  {
    id: 'rapid_fire',
    name: 'Turbo Blaster Core',
    icon: '🔫',
    desc: 'Boosts projectile fire rate and hero shot damage across the squad.',
    costs: [4, 7, 12],
    perTierLabel: '+12% Fire Rate & Dmg / tier'
  },
  {
    id: 'iron_heart',
    name: 'Maple Street Grit',
    icon: '❤️',
    desc: 'Increases maximum HP for all 6 family heroes and heals more from medkits.',
    costs: [3, 6, 10],
    perTierLabel: '+15 Max HP & +5 Heal / tier'
  },
  {
    id: 'magnet_pulse',
    name: 'Scout Magnet Pulse',
    icon: '🧲',
    desc: 'Widens pickup magnet pull for all heroes and extends combo timer.',
    costs: [2, 5, 9],
    perTierLabel: '+45px Magnet & +0.8s Combo / tier'
  }
];

/* =========================================================================
   UNLOCKABLE ALTERNATE HERO SKINS (#10)
   Unlocked via Saga clears, stars, or Family Mode. Rendered live via visual
   costume accessories (tactical visor, cape, space helmet, neon aura) + filter.
   ========================================================================= */
export const HERO_SKINS = {
  cody: [
    { id: 'default', name: 'Classic Suit', unlockDesc: 'Unlocked', reqStars: 0, filter: '', accessory: null, badge: '👔' },
    { id: 'tactical', name: 'Tactical Riot', unlockDesc: '6 ★ or Saga 1', reqStars: 6, reqLevel: 5, filter: 'saturate(1.25) hue-rotate(-14deg)', accessory: 'visor_blue', badge: '🕶️' },
    { id: 'rift_gold', name: 'Rift Champion', unlockDesc: '30 ★ or Defeat any EX Boss', reqStars: 30, reqFeat: 'beat_ex_boss', featDesc: 'Defeat any EX Boss', filter: 'contrast(1.08) saturate(1.35)', accessory: 'cape_gold', badge: '👑' }
  ],
  megan: [
    { id: 'default', name: 'Maple Dress', unlockDesc: 'Unlocked', reqStars: 0, filter: '', accessory: null, badge: '✨' },
    { id: 'aero_pink', name: 'Aero Wing', unlockDesc: '8 ★, Saga 2, or Beat Lv 8 as Megan', reqStars: 8, reqLevel: 11, reqFeat: 'clear_lv8_megan', featDesc: 'Beat Lv 8 as Megan', filter: 'saturate(1.3) hue-rotate(12deg)', accessory: 'wings_pink', badge: '🪽' },
    { id: 'starlight', name: 'Starlight Commander', unlockDesc: '32 ★', reqStars: 32, filter: 'brightness(1.08) saturate(1.35)', accessory: 'halo_gold', badge: '🌟' }
  ],
  shep: [
    { id: 'default', name: 'Gray Hoodie', unlockDesc: 'Unlocked', reqStars: 0, filter: '', accessory: null, badge: '⚡' },
    { id: 'cyber_neon', name: 'Cyber Runner', unlockDesc: '10 ★, Saga 3, or Beat Lv 15 as Shep', reqStars: 10, reqLevel: 16, reqFeat: 'clear_lv15_shep', featDesc: 'Beat Lv 15 as Shep', filter: 'hue-rotate(155deg) saturate(1.4)', accessory: 'visor_cyan', badge: '🤖' },
    { id: 'volt_king', name: 'Lightning Ace', unlockDesc: '36 ★', reqStars: 36, filter: 'saturate(1.45) brightness(1.06)', accessory: 'aura_gold', badge: '⚡' }
  ],
  scooby: [
    { id: 'default', name: 'Blue Bandana', unlockDesc: 'Unlocked', reqStars: 0, filter: '', accessory: null, badge: '🐕' },
    { id: 'astro_hound', name: 'Astro Hound', unlockDesc: '6 ★ or Beat Lv 4 as Scooby', reqStars: 6, reqFeat: 'clear_lv4_scooby', featDesc: 'Beat Lv 4 as Scooby', filter: 'saturate(1.15)', accessory: 'space_helmet', badge: '🧑‍🚀' },
    { id: 'quake_king', name: 'Seismic Titan', unlockDesc: '24 ★', reqStars: 24, filter: 'contrast(1.12) saturate(1.3)', accessory: 'cape_red', badge: '🌋' }
  ],
  brigitte: [
    { id: 'default', name: 'Leopard Hoodie', unlockDesc: 'Unlocked', reqStars: 0, filter: '', accessory: null, badge: '🦊' },
    { id: 'super_pom', name: 'Super-Cape Pom', unlockDesc: '6 ★ or 5 Perfect Parries', reqStars: 6, reqFeat: 'parry_5', featDesc: 'Land 5 Perfect Parries', filter: 'saturate(1.2)', accessory: 'cape_red', badge: '🦸' },
    { id: 'royal_pom', name: 'Princess Sonic', unlockDesc: '28 ★', reqStars: 28, filter: 'brightness(1.07) saturate(1.28)', accessory: 'crown_gold', badge: '👑' }
  ],
  charlie: [
    { id: 'default', name: 'Scout Coat', unlockDesc: 'Unlocked', reqStars: 0, filter: '', accessory: null, badge: '🐾' },
    { id: 'stealth_ops', name: 'Night-Ops Scout', unlockDesc: '8 ★ or Rescue 16 Neighbors', reqStars: 8, reqFeat: 'rescue_16', featDesc: 'Rescue 16 Neighbors', filter: 'contrast(1.12) saturate(1.2)', accessory: 'visor_green', badge: '🥽' },
    { id: 'emerald_dash', name: 'Rift Strider', unlockDesc: '28 ★', reqStars: 28, filter: 'hue-rotate(24deg) saturate(1.4)', accessory: 'scarf_cyan', badge: '💫' }
  ]
};

/* =========================================================================
   CHARACTER VOICE BLIPS & DOG BARKS (#18)
   ========================================================================= */
export const VOICE_PROFILES = {
  cody: { type: 'sawtooth', baseHz: 175, rangeHz: 45, dur: 0.055, isDog: false },
  megan: { type: 'triangle', baseHz: 340, rangeHz: 80, dur: 0.05, isDog: false },
  shep: { type: 'sawtooth', baseHz: 215, rangeHz: 50, dur: 0.05, isDog: false },
  scooby: { type: 'sawtooth', baseHz: 155, rangeHz: 55, dur: 0.095, isDog: true, pitchDrop: 0.62 },
  brigitte: { type: 'triangle', baseHz: 520, rangeHz: 140, dur: 0.065, isDog: true, pitchDrop: 0.78 },
  charlie: { type: 'sawtooth', baseHz: 285, rangeHz: 95, dur: 0.075, isDog: true, pitchDrop: 0.7 },
  tech: { type: 'square', baseHz: 245, rangeHz: 60, dur: 0.045, isDog: false },
  all: { type: 'triangle', baseHz: 310, rangeHz: 90, dur: 0.06, isDog: false },
  narrator: { type: 'sine', baseHz: 150, rangeHz: 24, dur: 0.04, isDog: false }
};

/* =========================================================================
   FAMILY SAVE PROFILES (#1 — 3 Named Slots + Shared Leaderboard)
   ========================================================================= */
export const FAMILY_PROFILES = [
  { id: 'cody', defaultName: 'Cody', icon: '🛡️', color: '#3b82f6', defaultHero: 'cody' },
  { id: 'megan', defaultName: 'Megan', icon: '✨', color: '#ec4899', defaultHero: 'megan' },
  { id: 'shep', defaultName: 'Shep', icon: '⚡', color: '#f59e0b', defaultHero: 'shep' }
];

/* =========================================================================
   FAMILY TROPHY ROOM & ACHIEVEMENT MEDALS (#2 — 20 Unlockable Badges)
   ========================================================================= */
export const ACHIEVEMENTS = [
  { id: 'first_clear', name: 'Maple Street Rookie', icon: '🏅', tier: 'bronze', desc: 'Clear your first Family Escape mission.' },
  { id: 'untouchable', name: 'Untouchable!', icon: '💎', tier: 'gold', desc: 'Complete any campaign level without taking damage.' },
  { id: 'dog_pack', name: 'Good Boy Squad', icon: '🐾', tier: 'silver', desc: 'Clear a level playing exclusively as Scooby, Brigitte, or Charlie.' },
  { id: 'tag_assist', name: 'Family Assist!', icon: '🤝', tier: 'bronze', desc: 'Trigger a Tag-Team Assist Strike by swapping mid-combat.' },
  { id: 'car_boom', name: 'Chain Reaction', icon: '💥', tier: 'bronze', desc: 'Detonate an abandoned car to blast nearby enemies.' },
  { id: 'bone_hunter', name: 'Bone Collector', icon: '🦴', tier: 'silver', desc: 'Find all 3 hidden Golden Bones/Photos in a single level.' },
  { id: 'secret_portal', name: 'Rift Explorer', icon: '🌀', tier: 'silver', desc: 'Enter a hidden Bonus Warp Portal and survive the bonus rush.' },
  { id: 'vehicle_ace', name: 'Escape Driver', icon: '🚙', tier: 'silver', desc: 'Ride a Family Escape Vehicle, Rescue Raft, or Hover Skiff.' },
  { id: 'overdrive_boom', name: 'Squad Ultimate!', icon: '🔥', tier: 'silver', desc: 'Unleash the 6-hero Family Overdrive team finisher.' },
  { id: 'combo_10', name: 'Comic Book Combo', icon: '⚡', tier: 'silver', desc: 'Reach a 10× combat combo streak.' },
  { id: 'saga1_clear', name: 'Mothership Down', icon: '🛸', tier: 'silver', desc: 'Defeat the Alien Mothership (Level 4).' },
  { id: 'saga2_clear', name: 'High Ground Hero', icon: '🌋', tier: 'silver', desc: 'Defeat the Cataclysm Mega-Tremor (Level 10).' },
  { id: 'saga3_clear', name: 'AEGIS Offline', icon: '🤖', tier: 'gold', desc: 'Shut down the Omega AI Core (Level 15).' },
  { id: 'saga4_clear', name: 'Dawn on Maple Street', icon: '🌅', tier: 'gold', desc: 'Seal the Final Rift and defeat the Abyssal Overlord (Level 20).' },
  { id: 'boss_rush_win', name: 'Boss Rush Champion', icon: '👑', tier: 'gold', desc: 'Clear all 4 bosses in Boss Rush mode.' },
  { id: 'boss_rush_fast', name: 'Speed Demon', icon: '⏱️', tier: 'gold', desc: 'Clear Boss Rush in under 3 minutes.' },
  { id: 'endless_5', name: 'Maple Street Defender', icon: '♾️', tier: 'silver', desc: 'Survive through Wave 5 in Endless Survival.' },
  { id: 'upgrader', name: 'Tinker Bench Pro', icon: '🔧', tier: 'bronze', desc: 'Buy your first star upgrade on the Family Upgrade Bench.' },
  { id: 'sandbox_maker', name: 'Level Architect', icon: '🧱', tier: 'bronze', desc: 'Build and test-play your own custom Maple Street Sandbox stage.' },
  { id: 'star_collector', name: '30-Star Legend', icon: '⭐', tier: 'gold', desc: 'Earn 30 or more total campaign stars.' }
];

/* =========================================================================
   SHEP'S ILLUSTRATED SURVIVAL JOURNAL — ENEMY & BOSS BESTIARY (#3)
   ========================================================================= */
export const BESTIARY_ENTRIES = [
  // Saga 1
  { id: 'alien_trooper', name: 'Emerald Raygun Trooper', saga: 1, sheet: 'saga1_enemies', idx: 0, weakness: 'Shield Bash & Jump-Shots', cody: 'Keep moving when his blaster glows green.', megan: 'Wait for his reload beat, then counter.', shep: 'Classic sci-fi laser guy—super fun to dash past!' },
  { id: 'alien_heavy', name: 'Violet Plasma Scout', saga: 1, sheet: 'saga1_enemies', idx: 1, weakness: 'Aerial Flanking & Sonic Bark', cody: 'Fires faster violet bolts—reflect them back!', megan: 'Watch the angle from overpasses.', shep: 'He really hates Brigitte’s bark!' },
  { id: 'ufo_scout', name: 'Hover Scout Saucer', saga: 1, sheet: 'saga1_enemies', idx: 2, weakness: 'Jump Shots & Brigitte Sonic Bark', cody: 'Sweeps overhead before firing downward.', megan: 'Aero Glide lets you stay right at its altitude.', shep: 'Cool glowing dome, terrible attitude.' },
  { id: 'boss_mothership', name: 'Alien Mothership', saga: 1, isBoss: true, sheet: 'saga1_enemies', idx: 4, weakness: 'Dodge Tractor Sweep & Strike Gaps', cody: 'Wait for the green tractor cone to pass, then unload.', megan: 'Stand between the orbital strike reticles!', shep: 'Watch out when it goes Phase 2 Enraged!' },
  // Saga 2
  { id: 'crash_alien', name: 'Stranded Crash Trooper', saga: 2, sheet: 'saga1_enemies', idx: 0, weakness: 'Any Special or Exploding Cars', cody: 'Shaken up from the Mothership crash—still armed!', megan: 'Lure them near abandoned cars and blast the car.', shep: 'Even injured aliens won’t quit!' },
  { id: 'quake_boulder', name: 'Tumbling Quake Boulder', saga: 2, sheet: 'saga2_hazards', idx: 2, weakness: 'Jump Over or Seismic Slam', cody: 'Heavy rolling rock—jump clean over its path.', megan: 'Use bursting fire hydrants for instant height.', shep: 'Definitely do NOT try to catch this one.' },
  { id: 'damaged_ufo', name: 'Sputtering Escape Saucer', saga: 2, sheet: 'saga1_enemies', idx: 3, weakness: 'Mid-Air Shots', cody: 'Trailing smoke and firing erratically.', megan: 'Stay underneath its flight arc between bursts.', shep: 'Its engine is coughing sparks everywhere!' },
  { id: 'boss_tremor', name: 'Cataclysm Mega-Tremor', saga: 2, isBoss: true, sheet: 'saga1_enemies', idx: 4, weakness: 'Jump Seismic Waves & Watch Reticles', cody: 'Jump high when it slams the road!', megan: 'Track the orange boulder reticles before they land.', shep: 'The crashed Mothership core is going meltdown!' },
  // Saga 3
  { id: 'cyber_trooper', name: 'AEGIS Armored Bot', saga: 3, sheet: 'saga3_enemies', idx: 1, weakness: 'Rapid Fire & Shield Deflect', cody: 'Heavy armor plating—keep sustained fire on it.', megan: 'Conveyor belts can help you kite it.', shep: 'Built in the factory, easily turned into scrap!' },
  { id: 'spider_mech', name: 'Spider-Bot Walker', saga: 3, sheet: 'saga3_enemies', idx: 2, weakness: 'Seismic Ground-Pound', cody: 'Low profile—Scooby’s slam wrecks it.', megan: 'Careful near overhead factory crushers.', shep: 'Eight creepy metal legs—nope!' },
  { id: 'scout_drone', name: 'Perimeter Search Drone', saga: 3, sheet: 'saga3_enemies', idx: 0, weakness: 'Brigitte Sonic Bark', cody: 'Fast red-laser flyers guarding the camp.', megan: 'Clear their shots with Brigitte’s 360° bark.', shep: 'They lock on fast—keep dodging!' },
  { id: 'boss_aegis', name: 'Omega AI Core', saga: 3, isBoss: true, sheet: 'saga3_enemies', idx: 4, weakness: 'Hold Fire During Cyan Holo-Shield', cody: 'Don’t waste shots while its cyan shield dome is up!', megan: 'Duck or dash through the crimson sweep laser.', shep: 'Time to pull the plug on AEGIS!' },
  // Saga 4
  { id: 'rift_brute', name: 'Obsidian Rift Brute', saga: 4, sheet: 'saga4_enemies', idx: 1, weakness: 'Hyper Dash & Overdrive Finisher', cody: 'Hits hard—never let it corner you near a pit.', megan: 'Use floating monoliths for high ground.', shep: 'Molten lava veins and huge horns!' },
  { id: 'shadow_imp', name: 'Winged Shadow Imp', saga: 4, sheet: 'saga4_enemies', idx: 0, weakness: 'Sonic Bark & Air Shots', cody: 'Swoops out of the violet storm clouds.', megan: 'Easy to knock back with Brigitte.', shep: 'Fast little flyers straight from the rift.' },
  { id: 'void_wraith', name: 'Hooded Void Wraith', saga: 4, sheet: 'saga4_enemies', idx: 2, weakness: 'Dodge Void Orbs & Counter', cody: 'Fires swirling void bolts across gaps.', megan: 'Reflect or phase-dash straight through them.', shep: 'Spooky hooded floaters—super high score though!' },
  { id: 'boss_overlord', name: 'Abyssal Overlord', saga: 4, isBoss: true, sheet: 'saga4_enemies', idx: 1, weakness: 'Dash Out of Singularity Ring', cody: 'When the gravity ring pulls you in—dash OUT fast!', megan: 'Save Family Overdrive for Phase 2 Enraged!', shep: 'Final boss of the entire rift—let’s finish this!' }
];

/* =========================================================================
   CUSTOM LEVEL BUILDER PALETTE (#4 — "Maple Street Sandbox")
   ========================================================================= */
export const SANDBOX_PALETTE = [
  { id: 'overpass', label: 'Overpass', icon: '🛣️', cat: 'terrain', w: 220, h: 36 },
  { id: 'hydrant', label: 'Hydrant', icon: '🚒', cat: 'prop', w: 48, h: 68 },
  { id: 'car', label: 'Boom Car', icon: '🚗', cat: 'prop', w: 120, h: 66 },
  { id: 'barricade', label: 'Cover', icon: '🚧', cat: 'prop', w: 72, h: 52 },
  { id: 'fissure', label: 'Fissure', icon: '🌋', cat: 'hazard', w: 140, h: 40 },
  { id: 'enemy_ground', label: 'Trooper', icon: '👾', cat: 'enemy', w: 72, h: 86 },
  { id: 'enemy_fly', label: 'UFO/Drone', icon: '🛸', cat: 'enemy', w: 96, h: 64 },
  { id: 'medkit', label: 'Medkit', icon: '➕', cat: 'pickup', w: 44, h: 38 },
  { id: 'cell', label: 'OD Cell', icon: '🔋', cat: 'pickup', w: 40, h: 42 },
  { id: 'collectible', label: 'Gold Bone', icon: '🦴', cat: 'pickup', w: 42, h: 42 },
  { id: 'checkpoint', label: 'Flag', icon: '🚩', cat: 'pickup', w: 44, h: 80 },
  { id: 'portal', label: 'Warp Portal', icon: '🌀', cat: 'prop', w: 78, h: 96 },
  { id: 'boss', label: 'Arena Boss', icon: '👑', cat: 'boss', w: 210, h: 140 }
];

/* =========================================================================
   UNLOCKABLE BONUS MINI-COMICS (#10 — Unlocked by Golden Bones or Family Mode)
   ========================================================================= */
export const BONUS_COMICS = {
  bonus_1: {
    id: 'bonus_1',
    issueNum: 'B1',
    reqBones: 3,
    theme: 'kitchen_heist',
    soundscape: 'suburbs',
    title: 'Bonus #1: The Dogs’ Midnight Snack Heist',
    subtitle: 'While the humans check the sky, the dog pack handles top-priority rations.',
    openingNarrator: 'Five minutes before the UFOs landed, an equally urgent operation unfolded in the Maple Street kitchen.',
    panels: [
      {
        title: 'Panel 1 — The Pantry Recon',
        narrator: 'Charlie spots the top-shelf peanut butter biscuits.',
        sfx: 'SNIFF-SNIFF!',
        sfxColor: '#22c55e',
        lines: [
          { speaker: 'charlie', name: 'Charlie', text: 'Ruff! (Translation: Target acquired—three paces past the fridge!)' },
          { speaker: 'scooby', name: 'Scooby', text: 'Woof-woof! (I’ll boost Brigitte onto the counter!)' }
        ]
      },
      {
        title: 'Panel 2 — Sonic Distraction',
        narrator: 'When a saucer beam hits the backyard window, Brigitte barks the pantry latch clean open.',
        sfx: 'YIP-BARK!!',
        sfxColor: '#f97316',
        lines: [
          { speaker: 'brigitte', name: 'Brigitte', text: 'Yip-arf! (Take THAT, shiny sky frisbee—and pass the treats!)' },
          { speaker: 'scooby', name: 'Scooby', text: 'Rrr-ruff! (Best rescue snacks in the galaxy!)' }
        ]
      },
      {
        title: 'Panel 3 — Squad Ready',
        narrator: 'Fully fueled on biscuits, the three dogs sprint to the porch just as Cody raises his shield.',
        sfx: 'CHOMP! WOOF!',
        sfxColor: '#facc15',
        lines: [
          { speaker: 'charlie', name: 'Charlie', text: 'Woof! (No alien is touching our snack pantry!)' },
          { speaker: 'cody', name: 'Cody', text: 'Wait—why do all three of you have biscuit crumbs on your noses?!' }
        ]
      }
    ]
  },
  bonus_2: {
    id: 'bonus_2',
    issueNum: 'B2',
    reqBones: 9,
    theme: 'turbo_shortcut',
    soundscape: 'storm',
    title: 'Bonus #2: Shep’s Turbo-Dash Shortcut',
    subtitle: 'Between Levels 6 and 7, Shep tests how fast his hoodie lightning really goes.',
    openingNarrator: 'With the highway cracked open, Shep decides there is only one logical route across town: straight over the rooftops.',
    panels: [
      {
        title: 'Panel 1 — Rooftop Launch',
        narrator: 'A bursting Maple Street fire hydrant makes the world’s highest springboard.',
        sfx: 'WHOOOSH!!',
        sfxColor: '#38bdf8',
        lines: [
          { speaker: 'shep', name: 'Shep', text: 'Watch this, Mom! Hydrant jump into double Hyper Dash!' },
          { speaker: 'megan', name: 'Megan', text: 'Shep! Wait for your father—and keep your backpack zipped!' }
        ]
      },
      {
        title: 'Panel 2 — Racing the Lightning',
        narrator: 'Golden static crackles off his sneakers as he outruns a rolling quake boulder in mid-air.',
        sfx: 'ZZZAP-ZOOM!',
        sfxColor: '#facc15',
        lines: [
          { speaker: 'shep', name: 'Shep', text: 'HAHA! Did you see that UFO spin out trying to track me?!' },
          { speaker: 'charlie', name: 'Charlie', text: 'Arf-arf! (Save some speed for me!)' }
        ]
      },
      {
        title: 'Panel 3 — Finding the Escape SUV',
        narrator: 'Skidding down onto Maple Avenue, Shep spots an untouched blue SUV with the keys still inside.',
        sfx: 'SKRRRRT!',
        sfxColor: '#fb923c',
        lines: [
          { speaker: 'shep', name: 'Shep', text: 'Dad! I found our ride out of the ash storm!' },
          { speaker: 'cody', name: 'Cody', text: 'Okay... I have to admit, that shortcut paid off.' }
        ]
      }
    ]
  },
  bonus_3: {
    id: 'bonus_3',
    issueNum: 'B3',
    reqBones: 18,
    theme: 'garage_tech',
    soundscape: 'cyber',
    title: 'Bonus #3: Maple Street Garage Tech',
    subtitle: 'How the family turned salvaged alien & AEGIS scrap into Charged Shots.',
    openingNarrator: 'Inside the High Ground Camp workshop, Megan and Cody reverse-engineer a glowing AEGIS battery canister.',
    panels: [
      {
        title: 'Panel 1 — Workbench Tinkering',
        narrator: 'Sparks dance across the blueprint table as Megan wires an energy prism onto Cody’s shield.',
        sfx: 'BZZT-CLINK!',
        sfxColor: '#22d3ee',
        lines: [
          { speaker: 'megan', name: 'Megan', text: 'Hold the button for half a second and the capacitor overcharges—your shield disc will bounce between bots!' },
          { speaker: 'cody', name: 'Cody', text: 'Wait—you also upgraded the dogs’ collars?!' }
        ]
      },
      {
        title: 'Panel 2 — Test Fire',
        narrator: 'Brigitte tests her new Echo Wave collar, rattling every tin mug on the workbench.',
        sfx: 'BOING-RING!!',
        sfxColor: '#f472b6',
        lines: [
          { speaker: 'brigitte', name: 'Brigitte', text: 'Yip-BOOM! (Ten out of ten! Needs more sparkles!)' },
          { speaker: 'shep', name: 'Shep', text: 'Whoa—my charged shot just chained lightning across three test dummies!' }
        ]
      },
      {
        title: 'Panel 3 — Ready for the Rift',
        narrator: 'With all six family heroes overcharged, even the Abyssal Rift won’t know what hit it.',
        sfx: 'KRA-ZAP!',
        sfxColor: '#c084fc',
        lines: [
          { speaker: 'megan', name: 'Megan', text: 'Hold Attack to charge, release to shatter Riot Bot shields.' },
          { speaker: 'all', name: 'The Family', text: 'Best garage workshop on Earth!' }
        ]
      }
    ]
  }
};

/* =========================================================================
   COMIC SNAPSHOT STUDIO STICKERS (#7 — Photo Mode)
   ========================================================================= */
export const PHOTO_STICKERS = [
  { id: 'pow', text: 'POW!', bg: '#facc15', fg: '#090d16' },
  { id: 'boom', text: 'BOOM!', bg: '#f97316', fg: '#ffffff' },
  { id: 'zap', text: 'ZAP!', bg: '#22d3ee', fg: '#090d16' },
  { id: 'whoa', text: 'WHOA!', bg: '#ec4899', fg: '#ffffff' },
  { id: 'woof', text: 'WOOF!', bg: '#22c55e', fg: '#090d16' },
  { id: 'hero', text: 'HEROIC!', bg: '#a855f7', fg: '#ffffff' }
];

/* =========================================================================
   MID-LEVEL ELITE MINI-BOSS AMBUSHES (#6 — 1 Signature Elite Per Saga)
   ========================================================================= */
export const MINI_BOSS_DEFS = {
  3: {
    id: 'ufo_harvester',
    lv: 3,
    saga: 1,
    name: 'UFO HARVESTER',
    subtitle: 'Elite Saucer Sweeper',
    hp: 195,
    w: 146,
    h: 96,
    flying: true,
    sprite: { sheet: 'saga1_enemies', idx: 4 },
    color: '#4ade80',
    score: 900
  },
  8: {
    id: 'magma_brute',
    lv: 8,
    saga: 2,
    name: 'MAGMA BRUTE',
    subtitle: 'Volcanic Quake Enforcer',
    hp: 245,
    w: 118,
    h: 132,
    flying: false,
    sprite: { sheet: 'saga2_hazards', idx: 2 },
    color: '#f97316',
    score: 1100
  },
  14: {
    id: 'aegis_siege',
    lv: 14,
    saga: 3,
    name: 'AEGIS SIEGE WALKER',
    subtitle: 'Heavy Shielded Dreadnought',
    hp: 295,
    w: 132,
    h: 120,
    flying: false,
    shieldHp: 70,
    sprite: { sheet: 'saga3_enemies', idx: 2 },
    color: '#22d3ee',
    score: 1300
  },
  18: {
    id: 'rift_stalker',
    lv: 18,
    saga: 4,
    name: 'TWIN RIFT STALKER',
    subtitle: 'Abyssal Void Twins',
    hp: 190,
    w: 108,
    h: 116,
    flying: true,
    twin: true,
    sprite: { sheet: 'saga4_enemies', idx: 2 },
    color: '#c084fc',
    score: 1500
  }
};

/* =========================================================================
   RESCUABLE MAPLE STREET NEIGHBORS & LOST PETS (#7 — Stasis Pods / Rubble)
   ========================================================================= */
export const RESCUE_NPCS = [
  { id: 'dave', name: 'Neighbor Dave', icon: '🧑‍🔧', color: '#38bdf8', quote: 'Thanks! My lawnmower is STILL floating in a UFO beam!' },
  { id: 'whiskers', name: 'Whiskers the Cat', icon: '🐱', color: '#f59e0b', quote: 'Meow! (Even I owe Scooby & Charlie a treat for that!)' },
  { id: 'jenkins', name: 'Mrs. Jenkins', icon: '👵', color: '#ec4899', quote: 'Bless you! Take these fresh cookies—heal right up!' },
  { id: 'coach', name: 'Coach Miller', icon: '🧢', color: '#22c55e', quote: 'Great hustle, Shep! Show those robots how Maple Street plays!' },
  { id: 'biscuit', name: 'Puppy Biscuit', icon: '🐶', color: '#fb923c', quote: 'Yip-yap! (Brigitte is my hero!)' },
  { id: 'maya', name: 'Barista Maya', icon: '☕', color: '#a855f7', quote: 'Double espresso Overdrive boost—on the house!' }
];

/* =========================================================================
   INDIVIDUAL HERO MASTERY LEVELS (Lv 1 → Lv 10) & SIGNATURE PASSIVES
   ========================================================================= */
export const HERO_MASTERY_XP = [0, 120, 300, 560, 920, 1400, 2000, 2750, 3650, 4750]; // Lv 1..10 cumulative XP thresholds

export const MASTERY_MILESTONES = {
  3: { lv: 3, id: 'quick_cd', label: 'Rapid Reflex', desc: '-15% Special & Swap cooldown' },
  5: { lv: 5, id: 'signature', label: 'Signature Passive', desc: 'Unlocks unique hero passive ability' },
  7: { lv: 7, id: 'super_charge', label: 'Supercharged Shot', desc: '+25% Charged Shot damage & bigger blast' },
  10: { lv: 10, id: 'gold_aura', label: 'Maple Legend Aura', desc: 'Golden hero aura & +20% Boss Finisher/Ultimate power' }
};

/* =========================================================================
   HERO ROLE BALANCE PERKS (Wave 7 Balance #1)
   ========================================================================= */
export const HERO_ROLE_PERKS = {
  cody: {
    frontDmgMult: 0.75,
    shieldBashReachMult: 1.2,
    knockResist: 0.15,
    poundRadiusMult: 1.0,
    desc: '-25% frontal projectile damage & extended Shield Bash'
  },
  megan: {
    frontDmgMult: 1.0,
    shieldBashReachMult: 1.0,
    knockResist: 0,
    poundRadiusMult: 1.0,
    glideSpeedMult: 1.12,
    airFireMult: 1.1,
    desc: 'Smoother aerial control & +10% mid-air shot damage'
  },
  shep: {
    frontDmgMult: 1.0,
    shieldBashReachMult: 1.0,
    knockResist: 0,
    poundRadiusMult: 1.0,
    dashCooldownMult: 0.85,
    critBonus: 0.05,
    desc: '15% faster Dash cooldown & +5% crit chance'
  },
  scooby: {
    frontDmgMult: 1.0,
    shieldBashReachMult: 1.0,
    knockResist: 0.55,
    poundRadiusMult: 1.28,
    desc: 'Heavy stagger resistance & +28% Ground-Pound shockwave'
  },
  brigitte: {
    frontDmgMult: 1.0,
    shieldBashReachMult: 1.0,
    knockResist: 0,
    poundRadiusMult: 1.0,
    barkRadiusMult: 1.2,
    odGainMult: 1.08,
    desc: '+20% Sonic Bark clear radius & +8% Overdrive gain'
  },
  charlie: {
    frontDmgMult: 1.0,
    shieldBashReachMult: 1.0,
    knockResist: 0,
    poundRadiusMult: 1.0,
    magnetBonus: 40,
    sprintMult: 1.08,
    desc: '+40px pickup magnet & +8% scout sprint speed'
  }
};

export const HERO_PASSIVES = {
  cody: {
    name: 'Auto-Reflect Aegis',
    icon: '🛡️',
    unlockLv: 3,
    desc: 'Auto-reflects 1 incoming enemy shot every 6s (4s at Lv 5).',
    lv5Bonus: '4s cooldown + +8% Shield Bash power'
  },
  megan: {
    name: 'Triple-Air Jump',
    icon: '🪽',
    unlockLv: 3,
    desc: 'Unlocks a 3rd mid-air jump and smoother Aero Glide (even longer hover at Lv 5).',
    lv5Bonus: 'Extended hover glide + +10% Aero Starburst dmg'
  },
  shep: {
    name: 'Double Hyper Dash',
    icon: '⚡',
    unlockLv: 3,
    desc: 'Stores 2 back-to-back Hyper Dash charges (faster recharge at Lv 5).',
    lv5Bonus: '30% faster dash recharge + lightning trail dmg'
  },
  scooby: {
    name: 'Quake Aftershock',
    icon: '🌋',
    unlockLv: 3,
    desc: 'Seismic Ground-Pound triggers a second wide aftershock wave (+35% radius at Lv 5).',
    lv5Bonus: '+35% aftershock radius & longer stun'
  },
  brigitte: {
    name: 'Resonant Sonic Bark',
    icon: '📢',
    unlockLv: 3,
    desc: 'Sonic Bark travels 45% wider and stuns aerial drones (+25% dmg at Lv 5).',
    lv5Bonus: '+25% Sonic Bark damage & shockwave'
  },
  charlie: {
    name: 'Treasure Sense Radar',
    icon: '🧭',
    unlockLv: 3,
    desc: 'Highlights nearby Golden Bones, Stasis Pods & Warp Portals with golden arrows (+magnet at Lv 5).',
    lv5Bonus: '+70px secret magnet radius & +15% pickup score'
  }
};

/* =========================================================================
   25-TRACK DELUXE STUDIO OST MANIFEST (Unique Track for Every Level 1–20!)
   ========================================================================= */
export const OST_TRACKS = {
  menu_theme: {
    id: 'menu_theme',
    title: 'Maple Street Heroes (Main Theme)',
    src: './assets/audio/menu_theme.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 120
  },
  // Saga 1: Alien Invasion (Lv 1–4)
  saga1_suburbs: {
    id: 'saga1_suburbs',
    title: 'Lv 1: Twilight Over Maple Street',
    src: './assets/audio/saga1_suburbs.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 122
  },
  lv2_tractor_alley: {
    id: 'lv2_tractor_alley',
    title: 'Lv 2: Neon Beam Alley',
    src: './assets/audio/lv2_tractor_alley.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 126
  },
  lv3_suburban_blockade: {
    id: 'lv3_suburban_blockade',
    title: 'Lv 3: Suburban Barricade Run',
    src: './assets/audio/lv3_suburban_blockade.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 130
  },
  lv4_mothership_approach: {
    id: 'lv4_mothership_approach',
    title: 'Lv 4: Beneath the Saucer',
    src: './assets/audio/lv4_mothership_approach.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 134
  },
  // Saga 2: Geophysical Event (Lv 5–10)
  saga2_disaster: {
    id: 'saga2_disaster',
    title: 'Lv 5: The Sky Breaks (Superstorm)',
    src: './assets/audio/saga2_disaster.mp3',
    sagaFallback: 2,
    loop: true,
    bpm: 132
  },
  lv6_crustal_quake: {
    id: 'lv6_crustal_quake',
    title: 'Lv 6: Fault Line Rumble',
    src: './assets/audio/lv6_crustal_quake.mp3',
    sagaFallback: 2,
    loop: true,
    bpm: 136
  },
  saga2_chase: {
    id: 'saga2_chase',
    title: 'Lv 7: Outrun the Ash Wall',
    src: './assets/audio/saga2_chase.mp3',
    sagaFallback: 2,
    loop: true,
    bpm: 146
  },
  lv8_shattered_overpass: {
    id: 'lv8_shattered_overpass',
    title: 'Lv 8: Highway in the Sky',
    src: './assets/audio/lv8_shattered_overpass.mp3',
    sagaFallback: 2,
    loop: true,
    bpm: 138
  },
  lv9_megatsunami_surge: {
    id: 'lv9_megatsunami_surge',
    title: 'Lv 9: Crest of the Megatsunami',
    src: './assets/audio/lv9_megatsunami_surge.mp3',
    sagaFallback: 2,
    loop: true,
    bpm: 148
  },
  lv10_high_ground: {
    id: 'lv10_high_ground',
    title: 'Lv 10: Beacon on the Ridge',
    src: './assets/audio/lv10_high_ground.mp3',
    sagaFallback: 2,
    loop: true,
    bpm: 134
  },
  // Saga 3: AI Uprising (Lv 11–15)
  lv11_perimeter_searchlights: {
    id: 'lv11_perimeter_searchlights',
    title: 'Lv 11: Red Beams on the Ridge',
    src: './assets/audio/lv11_perimeter_searchlights.mp3',
    sagaFallback: 3,
    loop: true,
    bpm: 128
  },
  saga3_cyber: {
    id: 'saga3_cyber',
    title: 'Lv 12: AEGIS Neon Avenue',
    src: './assets/audio/saga3_cyber.mp3',
    sagaFallback: 3,
    loop: true,
    bpm: 138
  },
  lv13_assembly_line: {
    id: 'lv13_assembly_line',
    title: 'Lv 13: Chrome & Pistons',
    src: './assets/audio/lv13_assembly_line.mp3',
    sagaFallback: 3,
    loop: true,
    bpm: 134
  },
  lv14_tesla_gauntlet: {
    id: 'lv14_tesla_gauntlet',
    title: 'Lv 14: High Voltage Gauntlet',
    src: './assets/audio/lv14_tesla_gauntlet.mp3',
    sagaFallback: 3,
    loop: true,
    bpm: 144
  },
  lv15_ai_mainframe: {
    id: 'lv15_ai_mainframe',
    title: 'Lv 15: Heart of AEGIS',
    src: './assets/audio/lv15_ai_mainframe.mp3',
    sagaFallback: 3,
    loop: true,
    bpm: 142
  },
  // Saga 4: The Apocalypse (Lv 16–20)
  saga4_rift: {
    id: 'saga4_rift',
    title: 'Lv 16: Into the Abyssal Rift',
    src: './assets/audio/saga4_rift.mp3',
    sagaFallback: 4,
    loop: true,
    bpm: 144
  },
  lv17_obsidian_monoliths: {
    id: 'lv17_obsidian_monoliths',
    title: 'Lv 17: Shattered Monoliths',
    src: './assets/audio/lv17_obsidian_monoliths.mp3',
    sagaFallback: 4,
    loop: true,
    bpm: 142
  },
  lv18_abyssal_bridge: {
    id: 'lv18_abyssal_bridge',
    title: 'Lv 18: Crossing the Abyss',
    src: './assets/audio/lv18_abyssal_bridge.mp3',
    sagaFallback: 4,
    loop: true,
    bpm: 140
  },
  lv19_void_meteors: {
    id: 'lv19_void_meteors',
    title: 'Lv 19: Skyfall of the Void',
    src: './assets/audio/lv19_void_meteors.mp3',
    sagaFallback: 4,
    loop: true,
    bpm: 150
  },
  lv20_sanctuary_finale: {
    id: 'lv20_sanctuary_finale',
    title: 'Lv 20: Last Stand at Dawn',
    src: './assets/audio/lv20_sanctuary_finale.mp3',
    sagaFallback: 4,
    loop: true,
    bpm: 146
  },
  // Special Event & Boss Themes
  boss_phase1: {
    id: 'boss_phase1',
    title: 'Showdown! (Boss Phase 1)',
    src: './assets/audio/boss_phase1.mp3',
    sagaFallback: 3,
    loop: true,
    bpm: 140
  },
  boss_phase2: {
    id: 'boss_phase2',
    title: 'Enraged Overdrive! (Boss Phase 2)',
    src: './assets/audio/boss_phase2.mp3',
    sagaFallback: 4,
    loop: true,
    bpm: 140
  },
  bonus_warp: {
    id: 'bonus_warp',
    title: 'Zero-G Golden Bone Rush',
    src: './assets/audio/bonus_warp.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 132
  },
  victory_dawn: {
    id: 'victory_dawn',
    title: 'Dawn on Maple Street (Victory)',
    src: './assets/audio/victory_dawn.mp3',
    sagaFallback: 1,
    loop: true,
    bpm: 108
  }
};

/* =========================================================================
   COMBO STYLE RANK TIERS (#5 — Arcade Style Meter D → SSS!)
   ========================================================================= */
export const STYLE_RANKS = [
  { id: 'D', minPts: 10, label: 'DOING GREAT', mult: 1.0, color: '#94a3b8' },
  { id: 'C', minPts: 24, label: 'COMIC CLASH', mult: 1.1, color: '#38bdf8' },
  { id: 'B', minPts: 42, label: 'BOLD RESCUE', mult: 1.25, color: '#22c55e' },
  { id: 'A', minPts: 62, label: 'AWESOME!', mult: 1.45, color: '#facc15' },
  { id: 'S', minPts: 82, label: 'SUPER SQUAD!', mult: 1.65, color: '#f97316' },
  { id: 'SS', minPts: 104, label: 'SENSATIONAL!!', mult: 1.85, color: '#ec4899' },
  { id: 'SSS', minPts: 128, label: 'FAMILY LEGEND!!', mult: 2.0, color: '#fde047' }
];

/* =========================================================================
   COMIC MUTATORS (Wave 7 Loops #7)
   ========================================================================= */
export const MUTATORS = [
  {
    id: 'big_head',
    name: 'Big Head Comic',
    icon: '🎈',
    desc: 'Oversized bobblehead comic heroes!',
    scoreMult: 1.05
  },
  {
    id: 'turbo',
    name: 'Turbo 1.25×',
    icon: '⏩',
    desc: 'Everything runs 25% faster!',
    scoreMult: 1.25
  },
  {
    id: 'glass_cannon',
    name: 'Glass Cannon',
    icon: '💥',
    desc: '2× hero damage dealt, 2× damage taken!',
    scoreMult: 1.4
  },
  {
    id: 'low_grav',
    name: 'Moon Street',
    icon: '🌙',
    desc: 'Low-gravity mega-jumps across Maple Street!',
    scoreMult: 1.1
  },
  {
    id: 'hero_roulette',
    name: 'Hero Roulette',
    icon: '🎲',
    desc: 'Auto-swaps to a random hero every 15s!',
    scoreMult: 1.3
  }
];

/* =========================================================================
   DOGGY TREAT BONE CHARM SHOP (Wave 7 Economy #3)
   ========================================================================= */
export const BONE_CHARMS = [
  {
    id: 'lucky_bone',
    name: 'Lucky Bone',
    icon: '🍀',
    cost: 6,
    desc: '+15% Crit Chance on all hero attacks.',
    effect: { critChance: 0.15 }
  },
  {
    id: 'bounce_shoes',
    name: 'Bounce Shoes',
    icon: '👟',
    cost: 8,
    desc: '+1 Extra Air Bounce / mid-air jump.',
    effect: { extraAirJump: 1 }
  },
  {
    id: 'revive_collar',
    name: 'Revive Collar',
    icon: '🦴',
    cost: 12,
    desc: 'Survive 1 lethal hit/stage at 15 HP.',
    effect: { reviveHp: 15 }
  },
  {
    id: 'turbo_boots',
    name: 'Turbo Boots',
    icon: '🚀',
    cost: 8,
    desc: '+14% Sprint Speed on Chaser Stages.',
    effect: { chaserSpeedMult: 1.14 }
  },
  {
    id: 'overdrive_snack',
    name: 'Overdrive Snack',
    icon: '⚡',
    cost: 10,
    desc: '+18% Overdrive Charge from hits & cells.',
    effect: { odGainMult: 1.18 }
  },
  {
    id: 'shield_treat',
    name: 'Shield Treat',
    icon: '🛡️',
    cost: 12,
    desc: 'Start every stage with a 1-hit Barrier.',
    effect: { startBarrier: 1 }
  }
];

/* =========================================================================
   PER-HERO EQUIPABLE COMIC BADGES (Wave 7 Economy #6 — 2 active slots)
   ========================================================================= */
export const COMIC_BADGES = [
  {
    id: 'quick_charge',
    name: 'Quick Charge',
    icon: '🔋',
    desc: 'Charge shots 30% faster.',
    unlockType: 'default',
    unlockVal: 0,
    effect: { chargeTimeMult: 0.7 }
  },
  {
    id: 'vampiric_combo',
    name: 'Vampiric Combo',
    icon: '❤️‍🔥',
    desc: 'Heal +4 HP every 10-hit combo.',
    unlockType: 'stars',
    unlockVal: 6,
    effect: { comboHealAmt: 4, comboHealStep: 10 }
  },
  {
    id: 'super_assist',
    name: 'Super Assist',
    icon: '🤝',
    desc: '+35% Tag-Team Assist damage.',
    unlockType: 'default',
    unlockVal: 0,
    effect: { assistDmgMult: 1.35 }
  },
  {
    id: 'parry_master',
    name: 'Parry Master',
    icon: '⚔️',
    desc: '+60ms wider Parry window & +10% OD on parry.',
    unlockType: 'parries',
    unlockVal: 3,
    effect: { parryWindowBonusMs: 60, parryOdBonus: 10 }
  },
  {
    id: 'pierce_core',
    name: 'Pierce Core',
    icon: '🎯',
    desc: 'Normal shots pierce +1 enemy.',
    unlockType: 'stars',
    unlockVal: 10,
    effect: { extraPierce: 1 }
  },
  {
    id: 'boss_slayer',
    name: 'Boss Slayer',
    icon: '👑',
    desc: '+15% damage vs Bosses & Mini-Bosses.',
    unlockType: 'level',
    unlockVal: 4,
    effect: { bossDmgMult: 1.15 }
  },
  {
    id: 'magnet_king',
    name: 'Magnet King',
    icon: '🧲',
    desc: '+90px pickup magnet radius.',
    unlockType: 'bones',
    unlockVal: 5,
    effect: { magnetBonus: 90 }
  },
  {
    id: 'dash_spark',
    name: 'Dash Spark',
    icon: '✨',
    desc: 'Specials leave electric shock sparks.',
    unlockType: 'level',
    unlockVal: 10,
    effect: { specialSparks: true }
  },
  {
    id: 'guardian_plate',
    name: 'Guardian Plate',
    icon: '🛡️',
    desc: '-15% incoming hazard damage.',
    unlockType: 'rescues',
    unlockVal: 8,
    effect: { hazardDmgMult: 0.85 }
  },
  {
    id: 'style_star',
    name: 'Style Star',
    icon: '🌟',
    desc: '+25% Style Rank points & slower decay.',
    unlockType: 'stars',
    unlockVal: 15,
    effect: { styleGainMult: 1.25, styleDecayMult: 0.78 }
  }
];

/* =========================================================================
   RESCUE CAMP BASE MILESTONES (Wave 7 Loops #5 & Economy #4)
   ========================================================================= */
export const CAMP_RESCUE_TIERS = [
  { count: 8, id: 'xp_boost', icon: '📘', label: '+10% Hero Mastery XP', desc: 'All 6 heroes earn +10% Mastery XP per run.', effect: { xpMult: 1.1 } },
  { count: 16, id: 'score_boost', icon: '🏆', label: '+12% Stage Score', desc: 'Grateful neighbors cheer on your squad for +12% score.', effect: { scoreMult: 1.12 } },
  { count: 24, id: 'start_od', icon: '⚡', label: 'Start every stage with 25% OD', desc: 'Begin every mission with 25% Overdrive pre-charged.', effect: { startOd: 25 } },
  { count: 32, id: 'cp_medkit', icon: '➕', label: 'Bonus Medkit spawns at Checkpoints', desc: 'Every checkpoint beacon drops an extra Medkit.', effect: { checkpointMedkit: true } },
  { count: 40, id: 'boss_shield', icon: '🛡️', label: 'Maple Street Hero Shield on Boss Intro', desc: 'Gain a 1-hit Barrier whenever a Boss battle begins.', effect: { bossIntroBarrier: true } }
];

/* =========================================================================
   BESTIARY FIELD RESEARCH BOUNTIES (Wave 7 Loops #9)
   ========================================================================= */
export const BESTIARY_QUESTS = [
  { id: 'shatter_shields', title: 'Shield Breaker', desc: 'Shatter 5 Riot Bot shields.', metric: 'shieldsShattered', target: 5, rewardStars: 1, rewardXp: 120 },
  { id: 'parry_pro', title: 'Parry Prodigy', desc: 'Land 5 Perfect Parries.', metric: 'parriesLanded', target: 5, rewardStars: 1, rewardXp: 120 },
  { id: 'miniboss_hunter', title: 'Elite Tracker', desc: 'Defeat 4 Elite Mini-Bosses.', metric: 'miniBossesDefeated', target: 4, rewardStars: 1, rewardXp: 120 },
  { id: 'bowling_strikes', title: 'Strike Zone!', desc: 'Score 5 Bowling-Pin Knockback Strikes.', metric: 'bowlingStrikes', target: 5, rewardStars: 1, rewardXp: 120 },
  { id: 'emp_chain', title: 'Circuit Overload', desc: 'Trigger 3 Repair Drone EMP Chain-Stuns.', metric: 'empChains', target: 3, rewardStars: 1, rewardXp: 120 },
  { id: 'boss_finishers', title: 'Curtain Call', desc: 'Land 3 Boss Final Strikes.', metric: 'bossFinishers', target: 3, rewardStars: 1, rewardXp: 120 },
  { id: 'mini_objectives', title: 'Bonus Specialist', desc: 'Complete 5 Mid-Stage Mini-Objectives.', metric: 'miniObjectivesCompleted', target: 5, rewardStars: 1, rewardXp: 120 },
  { id: 'style_s_rank', title: 'Super Squad Style', desc: 'Reach S-Rank Style 3 times.', metric: 'styleSRanks', target: 3, rewardStars: 1, rewardXp: 120 }
];

/* =========================================================================
   ENDLESS MODE WAVE SHOP PERKS (Wave 7 Economy #10)
   ========================================================================= */
export const ENDLESS_PERKS = [
  { id: 'end_heal', name: 'Full Field Medkit', icon: '➕', desc: 'Restore +50 HP and gain +10 Max HP for this run.', effect: { heal: 50, maxHp: 10 } },
  { id: 'end_dmg', name: 'Blaster Overclock', icon: '🔥', desc: '+18% hero shot & charged damage.', effect: { dmgMult: 1.18 } },
  { id: 'end_fire', name: 'Rapid Repeater', icon: '🔫', desc: '+20% fire rate for all heroes.', effect: { fireRateMult: 1.2 } },
  { id: 'end_od', name: 'Dynamo Cell', icon: '⚡', desc: '+30% Overdrive charge gain & +35 instant OD.', effect: { odGainMult: 1.3, instantOd: 35 } },
  { id: 'end_shield', name: 'Aegis Bubble', icon: '🛡️', desc: 'Gain a 1-hit Barrier shield immediately.', effect: { barrier: 1 } },
  { id: 'end_crit', name: 'Comic Crit Lens', icon: '💥', desc: '+15% Critical Hit chance.', effect: { critChance: 0.15 } },
  { id: 'end_speed', name: 'Turbo Sneakers', icon: '👟', desc: '+12% move speed & faster jump arc.', effect: { speedMult: 1.12 } },
  { id: 'end_magnet', name: 'Super Magnet', icon: '🧲', desc: '+110px pickup magnet & +15% wave score.', effect: { magnetBonus: 110, scoreMult: 1.15 } }
];

/* =========================================================================
   BOSS RUSH MEDAL THRESHOLDS (Wave 7 Loops #6)
   ========================================================================= */
export const BOSS_RUSH_MEDALS = [
  { id: 's_rank', label: 'S-RANK', icon: '💎', maxSec: 95, rewardStars: 3, color: '#fde047' },
  { id: 'gold', label: 'GOLD', icon: '🥇', maxSec: 135, rewardStars: 2, color: '#f59e0b' },
  { id: 'silver', label: 'SILVER', icon: '🥈', maxSec: 185, rewardStars: 1, color: '#cbd5e1' },
  { id: 'bronze', label: 'BRONZE', icon: '🥉', maxSec: 999, rewardStars: 1, color: '#d97706' }
];

/* =========================================================================
   DAILY DISPATCH TEMPLATES (Wave 7 Loops #1)
   ========================================================================= */
export const DAILY_DISPATCH_TEMPLATES = [
  {
    id: 'daily_maple_turbo',
    title: 'Turbo Maple Sprint',
    desc: 'Clear Level 1 with Turbo 1.25× and zero medkits!',
    lv: 1,
    heroFilter: null,
    mutators: ['turbo'],
    noMedkits: true,
    rewardStars: 2,
    rewardXp: 180
  },
  {
    id: 'daily_dog_pack',
    title: 'Good Boy Patrol',
    desc: 'Clear Level 3 using only Scooby, Brigitte, or Charlie!',
    lv: 3,
    heroFilter: ['scooby', 'brigitte', 'charlie'],
    mutators: ['big_head'],
    noMedkits: false,
    rewardStars: 2,
    rewardXp: 180
  },
  {
    id: 'daily_moon_overpass',
    title: 'Moonlight Overpass',
    desc: 'Float across Level 8 under Moon Street low gravity!',
    lv: 8,
    heroFilter: ['megan', 'shep', 'brigitte'],
    mutators: ['low_grav'],
    noMedkits: false,
    rewardStars: 2,
    rewardXp: 180
  },
  {
    id: 'daily_glass_mothership',
    title: 'Glass Cannon Saucer',
    desc: 'Take down the Mothership on Lv 4 with Glass Cannon active!',
    lv: 4,
    heroFilter: null,
    mutators: ['glass_cannon'],
    noMedkits: true,
    rewardStars: 2,
    rewardXp: 180
  },
  {
    id: 'daily_roulette_ash',
    title: 'Ash Wall Roulette',
    desc: 'Outrun the Pyroclastic Ash Wall (Lv 7) with Hero Roulette!',
    lv: 7,
    heroFilter: null,
    mutators: ['hero_roulette', 'turbo'],
    noMedkits: false,
    rewardStars: 2,
    rewardXp: 180
  },
  {
    id: 'daily_cyber_gauntlet',
    title: 'AEGIS High Voltage',
    desc: 'Clear Level 14 with Glass Cannon & Big Head Comic!',
    lv: 14,
    heroFilter: ['cody', 'shep', 'charlie'],
    mutators: ['glass_cannon', 'big_head'],
    noMedkits: false,
    rewardStars: 2,
    rewardXp: 180
  },
  {
    id: 'daily_rift_finale',
    title: 'Rift Roulette Rush',
    desc: 'Survive Level 17 with Hero Roulette & Moon Street!',
    lv: 17,
    heroFilter: null,
    mutators: ['hero_roulette', 'low_grav'],
    noMedkits: true,
    rewardStars: 2,
    rewardXp: 180
  }
];
