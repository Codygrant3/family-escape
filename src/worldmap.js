/* =========================================================================
   FAMILY ESCAPE — ILLUSTRATED GRAPHIC-NOVEL OVERWORLD ROAD-TRIP MAP (#2)
   Renders all 4 Sagas left-to-right in a rich hand-inked SVG panorama with
   20 interactive clickable Level Nodes, an animated bouncing Hero Pin using
   getHeroPortrait(), EX Boss crown badges, Elite Ambush icons, and a live
   bottom Route Preview Strip.
   ========================================================================= */
import { HEROES, SAGAS, LEVEL_CONFIGS, MINI_BOSS_DEFS, STYLE_RANKS } from './config.js';
import { isLevelUnlocked } from './levels.js';
import { getHeroPortrait } from './assets.js';

const MAP_W = 1960;
const MAP_H = 350;

// Hand-plotted winding road-trip coordinates across all 4 illustrated Saga Zones
export const WORLDMAP_NODE_COORDS = {
  // Zone 1 (0..420): Maple Street Twilight
  1:  { x: 74,   y: 250 },
  2:  { x: 170,  y: 176 },
  3:  { x: 270,  y: 242 },
  4:  { x: 374,  y: 150 },
  // Zone 2 (420..1000): Quake Highway -> High Ground Camp
  5:  { x: 474,  y: 234 },
  6:  { x: 566,  y: 156 },
  7:  { x: 660,  y: 244 },
  8:  { x: 754,  y: 160 },
  9:  { x: 850,  y: 240 },
  10: { x: 946,  y: 148 },
  // Zone 3 (1000..1480): Cyber City -> AEGIS Core
  11: { x: 1048, y: 236 },
  12: { x: 1142, y: 158 },
  13: { x: 1238, y: 244 },
  14: { x: 1334, y: 156 },
  15: { x: 1430, y: 218 },
  // Zone 4 (1480..1960): Abyssal Rift -> Sanctuary Dawn
  16: { x: 1532, y: 148 },
  17: { x: 1628, y: 240 },
  18: { x: 1724, y: 156 },
  19: { x: 1816, y: 238 },
  20: { x: 1902, y: 150 }
};

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSmoothRoadPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = +(p1.x + (p2.x - p0.x) / 6).toFixed(1);
    const cp1y = +(p1.y + (p2.y - p0.y) / 6).toFixed(1);
    const cp2x = +(p2.x - (p3.x - p1.x) / 6).toFixed(1);
    const cp2y = +(p2.y - (p3.y - p1.y) / 6).toFixed(1);
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function buildOverworldSvg(highestUnlockedLv, exBossMode) {
  const allPoints = LEVEL_CONFIGS.map(c => WORLDMAP_NODE_COORDS[c.lv]);
  const fullPath = buildSmoothRoadPath(allPoints);
  const unlockedCount = Math.max(1, Math.min(20, highestUnlockedLv));
  const unlockedPath = buildSmoothRoadPath(allPoints.slice(0, unlockedCount));

  return `
    <svg class="wm-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <!-- Zone Sky Gradients -->
        <linearGradient id="wm-sky-1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f0c2e" />
          <stop offset="55%" stop-color="#2e1f6b" />
          <stop offset="100%" stop-color="#4c1d95" />
        </linearGradient>
        <linearGradient id="wm-sky-2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3b1106" />
          <stop offset="55%" stop-color="#9a3412" />
          <stop offset="100%" stop-color="#ea580c" />
        </linearGradient>
        <linearGradient id="wm-sky-3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#020617" />
          <stop offset="58%" stop-color="#0f172a" />
          <stop offset="100%" stop-color="#0e7490" />
        </linearGradient>
        <linearGradient id="wm-sky-4" x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stop-color="#1e073b" />
          <stop offset="52%" stop-color="#581c87" />
          <stop offset="80%" stop-color="#7c2d6e" />
          <stop offset="100%" stop-color="#f59e0b" />
        </linearGradient>

        <!-- Glowing Tractor Beam -->
        <linearGradient id="wm-beam-green" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4ade80" stop-opacity="0.78" />
          <stop offset="100%" stop-color="#4ade80" stop-opacity="0.05" />
        </linearGradient>
        <!-- Cyber Searchlight -->
        <linearGradient id="wm-beam-cyan" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.52" />
          <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.02" />
        </linearGradient>
        <linearGradient id="wm-beam-red" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.46" />
          <stop offset="100%" stop-color="#f43f5e" stop-opacity="0.02" />
        </linearGradient>
        <!-- Megatsunami Surge -->
        <linearGradient id="wm-wave" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="55%" stop-color="#0284c7" />
          <stop offset="100%" stop-color="#0c4a6e" />
        </linearGradient>
        <!-- Sanctuary Sunrise Glow -->
        <radialGradient id="wm-sunrise" cx="0.96" cy="0.42" r="0.34">
          <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95" />
          <stop offset="38%" stop-color="#f59e0b" stop-opacity="0.58" />
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
        </radialGradient>
        <!-- Abyssal Vortex -->
        <radialGradient id="wm-vortex" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stop-color="#f0abfc" stop-opacity="0.95" />
          <stop offset="40%" stop-color="#a855f7" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#3b0764" stop-opacity="0" />
        </radialGradient>
        <!-- Comic Halftone Pattern -->
        <pattern id="wm-halftone" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.05" fill="#ffffff" fill-opacity="0.06" />
        </pattern>
        <!-- Unlocked Highway Glow -->
        <linearGradient id="wm-road-lit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#4ade80" />
          <stop offset="35%" stop-color="#fbbf24" />
          <stop offset="68%" stop-color="#22d3ee" />
          <stop offset="100%" stop-color="#facc15" />
        </linearGradient>
      </defs>

      <!-- ================================================================
           ZONE BACKDROPS (4 SEAMLESS GRAPHIC-NOVEL PANELS LEFT TO RIGHT)
           ================================================================ -->
      <rect x="0" y="0" width="428" height="350" fill="url(#wm-sky-1)" />
      <rect x="420" y="0" width="588" height="350" fill="url(#wm-sky-2)" />
      <rect x="1000" y="0" width="488" height="350" fill="url(#wm-sky-3)" />
      <rect x="1480" y="0" width="480" height="350" fill="url(#wm-sky-4)" />
      <rect x="1480" y="0" width="480" height="350" fill="url(#wm-sunrise)" />

      <!-- Subtle comic halftone texture across the whole mural -->
      <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(#wm-halftone)" />

      <!-- ================================================================
           ZONE 1 (0..420): MAPLE STREET TWILIGHT
           ================================================================ -->
      <!-- Twinkling stars & crescent moon -->
      <g fill="#fef9c3" opacity="0.85">
        <circle cx="42" cy="54" r="1.8" /><circle cx="96" cy="40" r="1.4" />
        <circle cx="152" cy="64" r="1.6" /><circle cx="235" cy="44" r="1.8" />
        <circle cx="315" cy="56" r="1.5" /><circle cx="395" cy="42" r="1.7" />
      </g>
      <path d="M 62 72 A 22 22 0 1 1 82 96 A 17 17 0 1 0 62 72 Z" fill="#fef08a" stroke="#090d16" stroke-width="2" />

      <!-- Rolling twilight hills -->
      <path d="M 0 278 Q 110 232 230 264 T 426 254 L 426 350 L 0 350 Z" fill="#1e1b4b" stroke="#090d16" stroke-width="2.5" />
      <path d="M 0 302 Q 160 272 300 296 T 426 290 L 426 350 L 0 350 Z" fill="#1e293b" stroke="#090d16" stroke-width="2.5" />

      <!-- Suburban houses with lit windows -->
      <g stroke="#090d16" stroke-width="2.5" stroke-linejoin="round">
        <!-- House 1 -->
        <rect x="28" y="220" width="58" height="46" fill="#334155" />
        <polygon points="20,222 57,192 94,222" fill="#475569" />
        <rect x="40" y="232" width="12" height="12" fill="#fde047" />
        <rect x="60" y="232" width="12" height="12" fill="#fde047" />
        <!-- House 2 -->
        <rect x="122" y="210" width="66" height="52" fill="#3b3366" />
        <polygon points="114,212 155,180 196,212" fill="#6d28d9" />
        <rect x="136" y="224" width="14" height="14" fill="#fef08a" />
        <rect x="160" y="224" width="14" height="14" fill="#fbbf24" />
        <!-- House 3 -->
        <rect x="234" y="224" width="62" height="44" fill="#334155" />
        <polygon points="226,226 265,196 304,226" fill="#1e293b" />
        <rect x="248" y="236" width="12" height="12" fill="#4ade80" />
        <rect x="268" y="236" width="12" height="12" fill="#fde047" />
      </g>
      <!-- Pine trees -->
      <g fill="#064e3b" stroke="#090d16" stroke-width="2">
        <polygon points="104,268 114,224 124,268" />
        <polygon points="204,268 214,220 224,268" />
        <polygon points="312,268 324,222 336,268" />
      </g>

      <!-- Glowing Alien Saucers & Tractor Beams -->
      <polygon points="182,102 146,246 218,246" fill="url(#wm-beam-green)" />
      <g stroke="#090d16" stroke-width="2.5">
        <ellipse cx="182" cy="96" rx="32" ry="11" fill="#64748b" />
        <path d="M 164 94 Q 182 72 200 94 Z" fill="#4ade80" />
        <circle cx="164" cy="96" r="2.5" fill="#fef08a" stroke="none" />
        <circle cx="182" cy="99" r="2.5" fill="#fef08a" stroke="none" />
        <circle cx="200" cy="96" r="2.5" fill="#fef08a" stroke="none" />
      </g>
      <!-- Boss Mothership Silhouette above Lv 4 -->
      <polygon points="374,92 332,216 416,216" fill="url(#wm-beam-green)" opacity="0.82" />
      <g stroke="#090d16" stroke-width="2.8">
        <ellipse cx="374" cy="86" rx="48" ry="15" fill="#475569" />
        <path d="M 346 82 Q 374 52 402 82 Z" fill="${exBossMode ? '#f97316' : '#22c55e'}" />
        <ellipse cx="374" cy="93" rx="22" ry="5" fill="#86efac" />
      </g>

      <!-- ================================================================
           ZONE 2 (420..1000): QUAKE HIGHWAY -> HIGH GROUND CAMP
           ================================================================ -->
      <!-- Storm clouds & jagged lightning -->
      <g fill="#451a03" opacity="0.72">
        <ellipse cx="490" cy="64" rx="56" ry="22" />
        <ellipse cx="555" cy="70" rx="50" ry="20" />
        <ellipse cx="690" cy="60" rx="68" ry="24" />
      </g>
      <polyline points="486,74 472,116 490,118 470,168" fill="none" stroke="#fde047" stroke-width="4" stroke-linejoin="round" />
      <polyline points="558,78 548,112 562,114 548,148" fill="none" stroke="#fef08a" stroke-width="3" stroke-linejoin="round" />

      <!-- Erupting Volcanic Ash Peak -->
      <g stroke="#090d16" stroke-width="2.8" stroke-linejoin="round">
        <polygon points="565,296 664,96 762,296" fill="#44403c" />
        <polygon points="635,154 664,96 692,154 676,144 664,162 650,144" fill="#ea580c" />
        <!-- Pyroclastic ash cloud -->
        <circle cx="664" cy="86" r="24" fill="#57534e" />
        <circle cx="690" cy="78" r="20" fill="#44403c" />
        <circle cx="638" cy="82" r="18" fill="#57534e" />
      </g>
      <!-- Magma river cracks -->
      <path d="M 426 278 Q 520 264 620 286 T 820 278 L 820 350 L 426 350 Z" fill="#292524" stroke="#090d16" stroke-width="2.5" />
      <polyline points="540,295 568,318 552,344" fill="none" stroke="#fb923c" stroke-width="5" stroke-linecap="round" />
      <polyline points="690,288 712,315 698,346" fill="none" stroke="#f97316" stroke-width="6" stroke-linecap="round" />

      <!-- Cracked Concrete Overpass Bridge (Lv 8 landmark) -->
      <g stroke="#090d16" stroke-width="2.5">
        <rect x="708" y="218" width="92" height="16" fill="#78716c" transform="rotate(-8 754 226)" />
        <rect x="720" y="232" width="12" height="58" fill="#57534e" />
        <rect x="774" y="226" width="12" height="62" fill="#57534e" />
      </g>

      <!-- Megatsunami Wave Surge (Lv 9 landmark) -->
      <path d="M 792 350 L 792 252 Q 828 164 878 192 Q 852 204 862 232 Q 888 214 912 248 L 912 350 Z" fill="url(#wm-wave)" stroke="#090d16" stroke-width="2.8" />
      <path d="M 812 214 Q 842 184 872 196" fill="none" stroke="#e0f2fe" stroke-width="4" stroke-linecap="round" />

      <!-- High Ground Evacuation Camp Cliff & Rescue Tents (Lv 10 landmark) -->
      <path d="M 896 350 L 906 236 L 998 228 L 998 350 Z" fill="#3f3f46" stroke="#090d16" stroke-width="2.8" />
      <g stroke="#090d16" stroke-width="2.2" stroke-linejoin="round">
        <!-- Rescue Tent 1 -->
        <polygon points="914,234 934,202 954,234" fill="#f59e0b" />
        <line x1="934" y1="214" x2="934" y2="226" stroke="#fef9c3" stroke-width="3" />
        <line x1="928" y1="220" x2="940" y2="220" stroke="#fef9c3" stroke-width="3" />
        <!-- Rescue Tent 2 -->
        <polygon points="952,232 970,206 988,232" fill="#fbbf24" />
        <!-- Camp floodlight glow -->
        <circle cx="946" cy="196" r="6" fill="#fef08a" stroke="none" opacity="0.85" />
      </g>

      <!-- ================================================================
           ZONE 3 (1000..1480): CYBER CITY -> AEGIS CORE
           ================================================================ -->
      <!-- Sweeping Searchlights -->
      <polygon points="1044,290 1006,42 1068,42" fill="url(#wm-beam-red)" />
      <polygon points="1170,290 1126,38 1204,38" fill="url(#wm-beam-cyan)" />
      <polygon points="1352,290 1316,42 1384,42" fill="url(#wm-beam-red)" />

      <!-- Neon Cyber Skyscrapers & Robotic Factory -->
      <g stroke="#090d16" stroke-width="2.5">
        <rect x="1020" y="150" width="46" height="160" fill="#0f172a" />
        <rect x="1074" y="108" width="54" height="202" fill="#1e293b" />
        <rect x="1136" y="132" width="48" height="178" fill="#0f172a" />
        <!-- Robot Factory with hazard stripes -->
        <rect x="1196" y="176" width="96" height="134" fill="#1e293b" />
        <rect x="1210" y="142" width="16" height="36" fill="#334155" />
        <rect x="1256" y="148" width="16" height="30" fill="#334155" />
        <rect x="1200" y="206" width="88" height="10" fill="#facc15" />
        <!-- High-voltage Tesla Tower -->
        <rect x="1308" y="128" width="42" height="182" fill="#0f172a" />
        <circle cx="1329" cy="122" r="10" fill="#22d3ee" />
      </g>
      <!-- Neon skyscraper windows -->
      <g fill="#22d3ee" opacity="0.85">
        <rect x="1030" y="164" width="8" height="10" /><rect x="1046" y="164" width="8" height="10" />
        <rect x="1030" y="184" width="8" height="10" /><rect x="1046" y="184" width="8" height="10" />
        <rect x="1086" y="124" width="10" height="12" /><rect x="1104" y="124" width="10" height="12" />
        <rect x="1086" y="146" width="10" height="12" /><rect x="1104" y="146" width="10" height="12" />
        <rect x="1148" y="150" width="22" height="6" fill="#ec4899" />
        <rect x="1148" y="166" width="22" height="6" fill="#22d3ee" />
        <rect x="1148" y="182" width="22" height="6" fill="#ec4899" />
      </g>

      <!-- AEGIS Mainframe Core Citadel (Lv 15 landmark) -->
      <g stroke="#090d16" stroke-width="2.8">
        <polygon points="1392,310 1404,132 1430,104 1456,132 1468,310" fill="#0f172a" />
        <polygon points="1430,126 1448,144 1448,172 1430,190 1412,172 1412,144" fill="${exBossMode ? '#f43f5e' : '#06b6d4'}" />
        <circle cx="1430" cy="158" r="10" fill="#ecfeff" stroke="none" />
      </g>
      <!-- Cyber Floor -->
      <rect x="1000" y="284" width="480" height="66" fill="#090d16" />
      <line x1="1000" y1="286" x2="1480" y2="286" stroke="#22d3ee" stroke-width="3" opacity="0.65" />

      <!-- ================================================================
           ZONE 4 (1480..1960): ABYSSAL RIFT -> SANCTUARY DAWN
           ================================================================ -->
      <!-- Swirling Violet Dimensional Rift Vortex -->
      <circle cx="1688" cy="146" r="88" fill="url(#wm-vortex)" />
      <g fill="none" stroke="#e879f9" stroke-width="2.5" opacity="0.7">
        <ellipse cx="1688" cy="146" rx="54" ry="26" transform="rotate(-18 1688 146)" />
        <ellipse cx="1688" cy="146" rx="34" ry="16" transform="rotate(24 1688 146)" />
      </g>
      <!-- Void Lightning Arcs -->
      <polyline points="1548,54 1532,96 1550,102 1530,140" fill="none" stroke="#c084fc" stroke-width="3.5" />
      <polyline points="1750,58 1764,98 1748,104 1766,138" fill="none" stroke="#e879f9" stroke-width="3" />

      <!-- Floating Obsidian Monoliths -->
      <g stroke="#090d16" stroke-width="2.6" stroke-linejoin="round">
        <polygon points="1510,278 1528,196 1558,208 1548,284" fill="#18181b" />
        <polygon points="1596,178 1618,118 1644,132 1626,188" fill="#27272a" />
        <polygon points="1692,286 1712,210 1742,218 1732,292" fill="#18181b" />
        <polygon points="1776,172 1796,120 1820,136 1802,182" fill="#27272a" />
      </g>
      <!-- Glowing amethyst runes on monoliths -->
      <g stroke="#c084fc" stroke-width="2.5" stroke-linecap="round">
        <line x1="1532" y1="224" x2="1536" y2="256" />
        <line x1="1620" y1="138" x2="1616" y2="166" />
        <line x1="1716" y1="234" x2="1720" y2="262" />
      </g>

      <!-- Golden Sunrise Sanctuary Valley (Lv 20 Finale landmark) -->
      <g opacity="0.5">
        <polygon points="1902,148 1830,36 1872,36" fill="#fef08a" />
        <polygon points="1902,148 1906,24 1948,36" fill="#fde047" />
        <polygon points="1902,148 1960,82 1960,136" fill="#fbbf24" />
      </g>
      <circle cx="1902" cy="148" r="34" fill="#fef08a" stroke="#f59e0b" stroke-width="3" opacity="0.88" />
      <path d="M 1480 296 Q 1600 264 1720 294 T 1858 272 Q 1910 242 1960 256 L 1960 350 L 1480 350 Z" fill="#18181b" stroke="#090d16" stroke-width="2.5" />
      <path d="M 1838 350 Q 1894 252 1960 264 L 1960 350 Z" fill="#15803d" stroke="#090d16" stroke-width="2.5" />

      <!-- Subtle Comic Panel Divider Gutters Between Zones -->
      <g stroke="#090d16" stroke-width="4" stroke-dasharray="10 6" opacity="0.6">
        <line x1="422" y1="0" x2="422" y2="350" />
        <line x1="1000" y1="0" x2="1000" y2="350" />
        <line x1="1480" y1="0" x2="1480" y2="350" />
      </g>

      <!-- ================================================================
           WINDING HAND-INKED ROAD-TRIP HIGHWAY CONNECTING ALL 20 STAGES
           ================================================================ -->
      <!-- Outer heavy ink casing -->
      <path d="${fullPath}" fill="none" stroke="#090d16" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" />
      <!-- Dark asphalt roadbed -->
      <path d="${fullPath}" fill="none" stroke="#334155" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" />
      <!-- Unlocked glowing road progress overlay -->
      <path d="${unlockedPath}" fill="none" stroke="url(#wm-road-lit)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" />
      <!-- Crisp comic center dashed lane markings -->
      <path d="${fullPath}" fill="none" stroke="#090d16" stroke-width="4" stroke-dasharray="9 11" stroke-linecap="round" opacity="0.72" />
      <path d="${unlockedPath}" fill="none" stroke="#fef9c3" stroke-width="2.8" stroke-dasharray="9 11" stroke-linecap="round" />
    </svg>
  `;
}

export function renderOverworldMap(containerEl, { save = {}, selectedHeroId = 'cody', currentLv = 0, onSelectLevel } = {}) {
  if (!containerEl) return;

  const levelStars = save.levelStars || {};
  const levelScores = save.levelScores || {};
  const levelCollectibles = save.levelCollectibles || {};
  const levelRescues = save.levelRescues || {};
  const levelBestStyle = save.levelBestStyle || {};
  const exBossClears = save.exBossClears || {};
  const exBossMode = Boolean(save.settings?.exBossMode);

  const hero = HEROES.find(h => h.id === selectedHeroId) || HEROES[0];
  const heroPortrait = getHeroPortrait(hero.id);

  // Determine highest unlocked level & default anchor for Hero Pin
  let highestUnlockedLv = 1;
  for (const cfg of LEVEL_CONFIGS) {
    if (isLevelUnlocked(cfg.lv, save)) {
      highestUnlockedLv = cfg.lv;
    }
  }
  const parsedCurrent = Number(currentLv) || 0;
  const anchorLv =
    parsedCurrent >= 1 && parsedCurrent <= 20 && isLevelUnlocked(parsedCurrent, save)
      ? parsedCurrent
      : save.lastLevel >= 1 && save.lastLevel <= 20 && isLevelUnlocked(save.lastLevel, save)
        ? Number(save.lastLevel)
        : highestUnlockedLv;

  const anchorCoord = WORLDMAP_NODE_COORDS[anchorLv] || WORLDMAP_NODE_COORDS[1];
  const anchorLeftPct = ((anchorCoord.x / MAP_W) * 100).toFixed(3);
  const anchorTopPct = ((anchorCoord.y / MAP_H) * 100).toFixed(3);

  const zoneBanners = [
    { saga: 1, leftPct: 0.7,  title: 'ZONE 1 • MAPLE STREET TWILIGHT', accent: '#4ade80' },
    { saga: 2, leftPct: 22.3, title: 'ZONE 2 • QUAKE HIGHWAY → HIGH GROUND', accent: '#fb923c' },
    { saga: 3, leftPct: 51.8, title: 'ZONE 3 • CYBER CITY → AEGIS CORE', accent: '#22d3ee' },
    { saga: 4, leftPct: 76.2, title: 'ZONE 4 • ABYSSAL RIFT → SANCTUARY DAWN', accent: '#c084fc' }
  ];

  const zoneBannersHtml = zoneBanners
    .map(
      z => `
      <div class="wm-zone-banner" style="left:${z.leftPct}%;--zone-accent:${z.accent};">
        ${escHtml(z.title)}
      </div>`
    )
    .join('');

  const nodesHtml = LEVEL_CONFIGS.map(cfg => {
    const pt = WORLDMAP_NODE_COORDS[cfg.lv] || { x: 80, y: 180 };
    const leftPct = ((pt.x / MAP_W) * 100).toFixed(3);
    const topPct = ((pt.y / MAP_H) * 100).toFixed(3);
    const saga = SAGAS[cfg.saga - 1] || SAGAS[0];
    const accent = saga.palette?.accent || '#38bdf8';
    const unlocked = isLevelUnlocked(cfg.lv, save);
    const earned = Number(levelStars[cfg.lv]) || 0;
    const eliteDef = MINI_BOSS_DEFS[cfg.lv] || null;
    const isBoss = Boolean(cfg.boss);
    const isExCleared = Boolean(exBossClears[String(cfg.lv)] || exBossClears[cfg.lv]);
    const showExActive = isBoss && unlocked && exBossMode;
    const isCurrent = cfg.lv === anchorLv;

    const classes = [
      'wm-node',
      `saga-${cfg.saga}`,
      unlocked ? 'unlocked' : 'locked',
      earned > 0 ? 'completed' : '',
      isBoss ? 'is-boss' : '',
      eliteDef ? 'is-elite' : '',
      showExActive ? 'is-ex-active' : '',
      isExCleared ? 'is-ex-cleared' : '',
      isCurrent ? 'is-current' : ''
    ]
      .filter(Boolean)
      .join(' ');

    const starsText = !unlocked
      ? ''
      : [1, 2, 3]
          .map(n => `<span class="${n <= earned ? 'wm-star-lit' : 'wm-star-dim'}">★</span>`)
          .join('');

    const topBadge = !unlocked
      ? ''
      : isBoss
        ? `<span class="wm-node-badge wm-badge-boss" title="Boss Stage: ${escHtml(cfg.bossName || cfg.name)}">👑</span>`
        : eliteDef
          ? `<span class="wm-node-badge wm-badge-elite" title="Elite Ambush: ${escHtml(eliteDef.name)}">⚔️</span>`
          : '';

    const exBadge =
      isExCleared
        ? `<span class="wm-ex-crown" title="Cleared on EX Boss Mode!">🔥 EX</span>`
        : showExActive
          ? `<span class="wm-ex-crown is-challenge" title="EX Boss Mode Active!">🔥 EX</span>`
          : '';

    const bestStyleId = levelBestStyle[cfg.lv] || levelBestStyle[String(cfg.lv)] || '';
    const styleTier = bestStyleId ? STYLE_RANKS.find(r => r.id === bestStyleId) : null;
    const styleBadge =
      unlocked && styleTier
        ? `<span class="wm-node-style tier-${escHtml(styleTier.id)}" style="--style-color:${styleTier.color};" title="Best Style Rank: ${escHtml(styleTier.id)} — ${escHtml(styleTier.label)}">${escHtml(styleTier.id)}</span>`
        : '';

    const ariaLabel = unlocked
      ? `Level ${cfg.lv}: ${cfg.name}, ${earned} of 3 stars${styleTier ? `, Best Style ${styleTier.id}` : ''}${isBoss ? ', Boss stage' : ''}${eliteDef ? ', Elite ambush' : ''}${isExCleared ? ', EX cleared' : ''}`
      : `Level ${cfg.lv}: ${cfg.name}, Locked`;

    return `
      <button
        type="button"
        class="${classes}"
        data-lv="${cfg.lv}"
        style="left:${leftPct}%;top:${topPct}%;--node-accent:${accent};"
        aria-label="${escHtml(ariaLabel)}"
        ${unlocked ? '' : 'aria-disabled="true"'}
      >
        ${topBadge}
        ${exBadge}
        ${styleBadge}
        <span class="wm-node-core">
          ${unlocked ? `<span class="wm-node-num">${cfg.lv}</span>` : `<span class="wm-node-lock">🔒</span><span class="wm-node-num-lock">${cfg.lv}</span>`}
        </span>
        ${unlocked ? `<span class="wm-node-stars" aria-hidden="true">${starsText}</span>` : ''}
      </button>
    `;
  }).join('');

  containerEl.innerHTML = `
    <div class="worldmap-shell ${exBossMode ? 'ex-mode-on' : ''}">
      <div class="worldmap-viewport" id="worldmap-viewport">
        <div class="worldmap-stage" id="worldmap-stage">
          ${buildOverworldSvg(highestUnlockedLv, exBossMode)}
          <div class="wm-zone-banners">${zoneBannersHtml}</div>
          <div class="wm-nodes-layer">${nodesHtml}</div>
          <div
            class="wm-hero-pin"
            id="wm-hero-pin"
            style="left:${anchorLeftPct}%;top:${anchorTopPct}%;--hero-color:${hero.color};"
            aria-hidden="true"
          >
            <div class="wm-hero-pin-bob">
              <div class="wm-hero-pin-ring">
                ${heroPortrait ? `<img src="${heroPortrait}" alt="${escHtml(hero.name)}" />` : `<span>${hero.icon}</span>`}
              </div>
              <div class="wm-hero-pin-tail"></div>
            </div>
          </div>
        </div>
      </div>
      <div class="worldmap-preview-strip" id="worldmap-preview-strip" aria-live="polite"></div>
    </div>
  `;

  const viewport = containerEl.querySelector('#worldmap-viewport');
  const stage = containerEl.querySelector('#worldmap-stage');
  const heroPin = containerEl.querySelector('#wm-hero-pin');
  const previewEl = containerEl.querySelector('#worldmap-preview-strip');

  const moveHeroPinTo = lv => {
    if (!heroPin) return;
    const pt = WORLDMAP_NODE_COORDS[lv] || anchorCoord;
    heroPin.style.left = `${((pt.x / MAP_W) * 100).toFixed(3)}%`;
    heroPin.style.top = `${((pt.y / MAP_H) * 100).toFixed(3)}%`;
  };

  const scrollNodeIntoView = (lv, smooth = true) => {
    if (!viewport || !stage) return;
    const pt = WORLDMAP_NODE_COORDS[lv];
    if (!pt) return;
    const stageW = stage.offsetWidth || MAP_W;
    const targetX = (pt.x / MAP_W) * stageW - viewport.clientWidth * 0.5;
    const clamped = Math.max(0, Math.min(Math.max(0, stageW - viewport.clientWidth), targetX));
    viewport.scrollTo({ left: clamped, behavior: smooth ? 'smooth' : 'auto' });
  };

  const renderPreview = lv => {
    if (!previewEl) return;
    const cfg = LEVEL_CONFIGS[lv - 1] || LEVEL_CONFIGS[0];
    const saga = SAGAS[cfg.saga - 1] || SAGAS[0];
    const accent = saga.palette?.accent || '#38bdf8';
    const unlocked = isLevelUnlocked(cfg.lv, save);
    const earned = Number(levelStars[cfg.lv]) || 0;
    const best = Number(levelScores[cfg.lv]) || 0;
    const bones = Number(levelCollectibles[cfg.lv]) || 0;
    const rescues = Number(levelRescues[cfg.lv]) || 0;
    const eliteDef = MINI_BOSS_DEFS[cfg.lv] || null;
    const isExCleared = Boolean(exBossClears[String(cfg.lv)] || exBossClears[cfg.lv]);
    const bestStyleId = levelBestStyle[cfg.lv] || levelBestStyle[String(cfg.lv)] || '';
    const styleTier = bestStyleId ? STYLE_RANKS.find(r => r.id === bestStyleId) : null;

    const starsHtml = [1, 2, 3]
      .map(n => `<span class="${n <= earned ? 'wm-prev-star-lit' : 'wm-prev-star-dim'}">★</span>`)
      .join('');
    const stylePreviewHtml = styleTier
      ? `<span class="wm-prev-style tier-${escHtml(styleTier.id)}" style="--style-color:${styleTier.color};" title="Best Style Rank: ${escHtml(styleTier.label)}">⚡ ${escHtml(styleTier.id)}</span>`
      : '';

    const tags = [];
    if (cfg.boss) {
      tags.push(
        `<span class="wm-prev-tag boss">👑 ${escHtml(exBossMode ? `EX ${cfg.bossName || 'BOSS'}` : cfg.bossName || 'BOSS')}</span>`
      );
    }
    if (isExCleared) {
      tags.push(`<span class="wm-prev-tag ex-clear">🔥 EX CROWN</span>`);
    }
    if (eliteDef) {
      tags.push(`<span class="wm-prev-tag elite">⚔️ ${escHtml(eliteDef.name)}</span>`);
    }
    if (cfg.chaser) {
      tags.push(`<span class="wm-prev-tag chase">🌋 CHASE</span>`);
    }

    const hintHtml = unlocked
      ? `<span class="wm-prev-cta">▶ Click node to launch</span>`
      : `<span class="wm-prev-cta locked">🔒 Clear Lv ${cfg.lv - 1} to unlock</span>`;

    previewEl.style.setProperty('--prev-accent', accent);
    previewEl.innerHTML = `
      <div class="wm-prev-left">
        <span class="wm-prev-saga">SAGA ${saga.id} • ${escHtml(saga.title)}</span>
        <span class="wm-prev-stage">LV ${cfg.lv}: ${escHtml(cfg.name)}</span>
        <span class="wm-prev-tags">${tags.join('')}</span>
      </div>
      <div class="wm-prev-right">
        <span class="wm-prev-stat wm-prev-stars" title="Stars earned">${starsHtml}</span>
        ${stylePreviewHtml}
        <span class="wm-prev-stat">🏆 ${best > 0 ? best.toLocaleString() : '—'}</span>
        <span class="wm-prev-stat">🧑‍🤝‍🧑 ${rescues}</span>
        <span class="wm-prev-stat">🦴 ${bones}/3</span>
        ${hintHtml}
      </div>
    `;
  };

  // Initial preview + center viewport on hero's current/highest unlocked stage
  renderPreview(anchorLv);
  requestAnimationFrame(() => scrollNodeIntoView(anchorLv, false));

  // Mouse-wheel vertical scroll translates smoothly into horizontal road-trip pan
  if (viewport) {
    viewport.addEventListener(
      'wheel',
      e => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          viewport.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      },
      { passive: false }
    );
  }

  // Bind hover, focus & click events on all 20 nodes
  containerEl.querySelectorAll('.wm-node').forEach(btn => {
    const lv = Number(btn.dataset.lv);
    const unlocked = !btn.classList.contains('locked');

    const handlePreview = () => {
      renderPreview(lv);
      if (unlocked) {
        moveHeroPinTo(lv);
      }
    };

    btn.addEventListener('mouseenter', handlePreview);
    btn.addEventListener('focus', () => {
      handlePreview();
      scrollNodeIntoView(lv, true);
    });
    btn.addEventListener('click', () => {
      renderPreview(lv);
      if (!unlocked) {
        if (typeof onSelectLevel === 'function') onSelectLevel(lv, { locked: true });
        return;
      }
      moveHeroPinTo(lv);
      if (typeof onSelectLevel === 'function') onSelectLevel(lv, { locked: false });
    });
  });

  if (stage) {
    stage.addEventListener('mouseleave', () => {
      moveHeroPinTo(anchorLv);
    });
  }

  // Expose helper so Xbox D-Pad / Keyboard navigation in ui.js glides the Hero Pin & updates preview
  containerEl._previewMapNode = lv => {
    if (!(lv >= 1 && lv <= 20)) return;
    renderPreview(lv);
    if (isLevelUnlocked(lv, save)) {
      moveHeroPinTo(lv);
    }
    scrollNodeIntoView(lv, true);
  };
}
