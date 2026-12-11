import {
  SAGAS,
  SANDBOX_PALETTE,
  loadCustomLevels,
  saveCustomLevel,
  deleteCustomLevel,
  encodeCustomLevel,
  decodeCustomLevel
} from './levels.js';

/* =========================================================================
   MAPLE STREET SANDBOX — INTERACTIVE CUSTOM LEVEL BUILDER (#4)
   Grid-snapped 3200px stage canvas, palette, 2 starter templates,
   minimap pan bar, save/load/delete, shareable FE1 base64/JSON codes.
   ========================================================================= */

const STAGE_LENGTH = 3200;
const GRID_X = 40;
const GRID_Y = 20;
const MINIMAP_H = 34;
const GROUND_MARGIN_BOT = 58; // above minimap
const MAX_ITEMS = 90;

const CAT_COLORS = {
  terrain: { fill: '#334155', stroke: '#94a3b8', badge: '#64748b' },
  prop: { fill: '#0369a1', stroke: '#38bdf8', badge: '#0ea5e9' },
  hazard: { fill: '#991b1b', stroke: '#f97316', badge: '#ef4444' },
  enemy: { fill: '#6b21a8', stroke: '#e879f9', badge: '#a855f7' },
  pickup: { fill: '#15803d', stroke: '#4ade80', badge: '#22c55e' },
  boss: { fill: '#7f1d1d', stroke: '#facc15', badge: '#f59e0b' }
};

const PALETTE_BY_ID = Object.fromEntries(SANDBOX_PALETTE.map(p => [p.id, p]));

const GROUND_LOCKED_TYPES = new Set(['fissure', 'hydrant', 'car', 'barricade', 'checkpoint']);

export const SANDBOX_TEMPLATES = [
  {
    name: 'Maple Street Gauntlet',
    saga: 1,
    length: STAGE_LENGTH,
    items: [
      { type: 'barricade', x: 440, dy: 0 },
      { type: 'enemy_ground', x: 560, dy: 0 },
      { type: 'overpass', x: 680, dy: 120 },
      { type: 'collectible', x: 680, dy: 160 },
      { type: 'car', x: 880, dy: 0 },
      { type: 'enemy_ground', x: 960, dy: 0 },
      { type: 'hydrant', x: 1120, dy: 0 },
      { type: 'overpass', x: 1240, dy: 180 },
      { type: 'cell', x: 1240, dy: 220 },
      { type: 'enemy_fly', x: 1320, dy: 200 },
      { type: 'fissure', x: 1440, dy: 0 },
      { type: 'checkpoint', x: 1640, dy: 0 },
      { type: 'medkit', x: 1720, dy: 0 },
      { type: 'overpass', x: 1920, dy: 140 },
      { type: 'portal', x: 1920, dy: 140 },
      { type: 'enemy_ground', x: 2080, dy: 0 },
      { type: 'car', x: 2200, dy: 0 },
      { type: 'enemy_fly', x: 2320, dy: 180 },
      { type: 'overpass', x: 2480, dy: 140 },
      { type: 'collectible', x: 2480, dy: 180 },
      { type: 'fissure', x: 2640, dy: 0 },
      { type: 'hydrant', x: 2560, dy: 0 },
      { type: 'enemy_ground', x: 2800, dy: 0 },
      { type: 'collectible', x: 2920, dy: 60 },
      { type: 'cell', x: 2960, dy: 0 }
    ]
  },
  {
    name: 'Mothership Chaos',
    saga: 2,
    length: STAGE_LENGTH,
    items: [
      { type: 'hydrant', x: 400, dy: 0 },
      { type: 'overpass', x: 520, dy: 160 },
      { type: 'cell', x: 520, dy: 200 },
      { type: 'fissure', x: 640, dy: 0 },
      { type: 'car', x: 840, dy: 0 },
      { type: 'enemy_ground', x: 920, dy: 0 },
      { type: 'enemy_fly', x: 1040, dy: 200 },
      { type: 'overpass', x: 1200, dy: 140 },
      { type: 'collectible', x: 1200, dy: 180 },
      { type: 'fissure', x: 1360, dy: 0 },
      { type: 'hydrant', x: 1280, dy: 0 },
      { type: 'checkpoint', x: 1560, dy: 0 },
      { type: 'medkit', x: 1640, dy: 0 },
      { type: 'car', x: 1800, dy: 0 },
      { type: 'enemy_ground', x: 1880, dy: 0 },
      { type: 'overpass', x: 2040, dy: 160 },
      { type: 'portal', x: 2040, dy: 160 },
      { type: 'enemy_fly', x: 2200, dy: 200 },
      { type: 'overpass', x: 2360, dy: 140 },
      { type: 'collectible', x: 2360, dy: 180 },
      { type: 'barricade', x: 2560, dy: 0 },
      { type: 'medkit', x: 2680, dy: 0 },
      { type: 'overpass', x: 2720, dy: 140 },
      { type: 'cell', x: 2720, dy: 180 },
      { type: 'boss', x: 2960, dy: 0 }
    ]
  }
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initSandboxEditor({ onTestPlay, onClose, onSaved } = {}) {
  const overlay = document.getElementById('sandbox-overlay');
  const canvas = document.getElementById('sandbox-canvas');
  const paletteEl = document.getElementById('sandbox-palette');
  const sagaEl = document.getElementById('sandbox-saga');
  const nameEl = document.getElementById('sandbox-name');
  const savedListEl = document.getElementById('sandbox-saved-list');
  const scrollSliderEl = document.getElementById('sandbox-scroll');
  const btnTest = document.getElementById('btn-sandbox-test');
  const btnSave = document.getElementById('btn-sandbox-save');
  const btnClear = document.getElementById('btn-sandbox-clear');
  const btnTemplate = document.getElementById('btn-sandbox-template');
  const btnExport = document.getElementById('btn-sandbox-export');
  const btnImport = document.getElementById('btn-sandbox-import');
  const btnClose = document.getElementById('btn-close-sandbox');

  if (!canvas) {
    return {
      refresh: () => {},
      open: () => {},
      getLevelDef: () => ({ id: null, name: 'Maple Street Custom', saga: 1, length: STAGE_LENGTH, items: [] }),
      loadLevelDef: () => {},
      loadTemplate: () => {},
      render: () => {}
    };
  }

  // Prevent double-binding if initSandboxEditor is invoked again
  if (canvas._sandboxApi) {
    return canvas._sandboxApi;
  }

  const ctx = canvas.getContext('2d');
  if (!canvas.width || canvas.width < 320) canvas.width = 960;
  if (!canvas.height || canvas.height < 180) canvas.height = 360;

  const state = {
    currentId: null,
    name: SANDBOX_TEMPLATES[0].name,
    saga: SANDBOX_TEMPLATES[0].saga,
    length: STAGE_LENGTH,
    items: SANDBOX_TEMPLATES[0].items.map(it => ({ ...it })),
    selectedTool: SANDBOX_PALETTE[0]?.id || 'overpass', // or 'erase'
    templateIdx: 0,
    scrollX: 0,
    hover: null, // { canvasX, canvasY, worldX, dy, onMinimap }
    isDrawing: false,
    isErasing: false,
    isScrubbingMinimap: false,
    lastPaintKey: '',
    toastText: '',
    toastUntil: 0,
    toastTimer: null
  };

  function getMetrics() {
    const cw = canvas.width;
    const ch = canvas.height;
    const minimapY = ch - MINIMAP_H;
    const groundY = minimapY - GROUND_MARGIN_BOT;
    const viewW = cw;
    const maxScroll = Math.max(0, state.length - viewW);
    return { cw, ch, minimapY, groundY, viewW, maxScroll };
  }

  function showToast(msg, durationMs = 2400) {
    state.toastText = msg;
    state.toastUntil = Date.now() + durationMs;
    render();
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      if (Date.now() >= state.toastUntil) {
        state.toastText = '';
        render();
      }
    }, durationMs + 40);
  }

  function setScrollX(nextX) {
    const { maxScroll } = getMetrics();
    state.scrollX = clamp(Math.round(nextX), 0, maxScroll);
    if (scrollSliderEl) {
      scrollSliderEl.max = String(maxScroll);
      scrollSliderEl.value = String(state.scrollX);
    }
    render();
  }

  function syncInputsFromState() {
    if (nameEl) nameEl.value = state.name;
    if (sagaEl) sagaEl.value = String(state.saga);
    const { maxScroll } = getMetrics();
    if (scrollSliderEl) {
      scrollSliderEl.min = '0';
      scrollSliderEl.max = String(maxScroll);
      scrollSliderEl.value = String(clamp(state.scrollX, 0, maxScroll));
    }
  }

  function getLevelDef() {
    const cleanName = (nameEl ? nameEl.value : state.name).trim().slice(0, 36) || 'Maple Street Custom';
    const cleanSaga = clamp(Math.round(Number(sagaEl ? sagaEl.value : state.saga) || 1), 1, 4);
    state.name = cleanName;
    state.saga = cleanSaga;
    return {
      id: state.currentId,
      name: cleanName,
      saga: cleanSaga,
      length: state.length,
      items: state.items.map(it => ({ type: it.type, x: it.x, dy: it.dy }))
    };
  }

  function loadLevelDef(def, toastMsg = null) {
    if (!def || typeof def !== 'object') return;
    state.currentId = def.id || null;
    state.name = String(def.name || 'Maple Street Custom').trim().slice(0, 36) || 'Maple Street Custom';
    state.saga = clamp(Math.round(Number(def.saga) || 1), 1, 4);
    state.length = clamp(Math.round(Number(def.length) || STAGE_LENGTH), 2400, 4800);
    state.items = Array.isArray(def.items)
      ? def.items
          .filter(it => it && PALETTE_BY_ID[it.type || it.kind])
          .map(it => ({
            type: it.type || it.kind,
            x: clamp(Math.round(Number(it.x) || 0), 200, state.length - 120),
            dy: clamp(Math.round(Number(it.dy) || 0), 0, 280)
          }))
      : [];
    state.scrollX = 0;
    syncInputsFromState();
    render();
    if (toastMsg) showToast(toastMsg);
  }

  function loadTemplate(idx = null) {
    const nextIdx = idx != null ? Math.abs(Math.round(idx)) % SANDBOX_TEMPLATES.length : state.templateIdx % SANDBOX_TEMPLATES.length;
    const tpl = SANDBOX_TEMPLATES[nextIdx];
    state.templateIdx = (nextIdx + 1) % SANDBOX_TEMPLATES.length;
    loadLevelDef({ ...tpl, id: null }, `✨ Loaded Template: ${tpl.name}`);
    renderSavedList();
  }

  /* -----------------------------------------------------------------------
     PALETTE & SAVED LIST UI
     ----------------------------------------------------------------------- */
  function renderPalette() {
    if (!paletteEl) return;
    paletteEl.innerHTML = '';

    const frag = document.createDocumentFragment();
    for (const item of SANDBOX_PALETTE) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sandbox-pal-btn${state.selectedTool === item.id ? ' active' : ''}`;
      btn.dataset.tool = item.id;
      btn.dataset.cat = item.cat;
      btn.title = `Place ${item.label} (${item.cat})`;
      btn.innerHTML = `<span class="sp-icon">${item.icon}</span><span class="sp-label">${escapeHtml(item.label)}</span>`;
      btn.addEventListener('click', () => {
        state.selectedTool = item.id;
        renderPalette();
        render();
      });
      frag.appendChild(btn);
    }

    // Dedicated Erase tool for easy mouse & touch deletion
    const eraseBtn = document.createElement('button');
    eraseBtn.type = 'button';
    eraseBtn.className = `sandbox-pal-btn sandbox-erase-btn${state.selectedTool === 'erase' ? ' active' : ''}`;
    eraseBtn.dataset.tool = 'erase';
    eraseBtn.title = 'Erase placed items (or right-click anytime)';
    eraseBtn.innerHTML = '<span class="sp-icon">🧹</span><span class="sp-label">Erase</span>';
    eraseBtn.addEventListener('click', () => {
      state.selectedTool = 'erase';
      renderPalette();
      render();
    });
    frag.appendChild(eraseBtn);

    paletteEl.appendChild(frag);
  }

  function renderSavedList() {
    if (!savedListEl) return;
    const list = loadCustomLevels();
    if (!list.length) {
      savedListEl.innerHTML = '<div class="sandbox-saved-empty">No saved stages yet — build above &amp; hit Save!</div>';
      return;
    }

    savedListEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const def of list) {
      const saga = SAGAS[def.saga - 1] || SAGAS[0];
      const row = document.createElement('div');
      row.className = `sandbox-saved-item${state.currentId === def.id ? ' active' : ''}`;
      row.innerHTML = `
        <div class="sandbox-saved-info">
          <span class="sandbox-saved-saga" style="background:${saga.palette.accent};color:#090d16;">S${def.saga}</span>
          <span class="sandbox-saved-name">${escapeHtml(def.name)}</span>
          <span class="sandbox-saved-meta">${(def.items || []).length} items</span>
        </div>
        <div class="sandbox-saved-actions">
          <button type="button" class="btn sandbox-mini-btn" data-action="edit" title="Load into editor">✎ Edit</button>
          <button type="button" class="btn btn-primary sandbox-mini-btn" data-action="play" title="Play custom stage">▶</button>
          <button type="button" class="btn sandbox-mini-btn sandbox-del-btn" data-action="delete" title="Delete custom stage">🗑️</button>
        </div>
      `;
      row.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
        loadLevelDef(def, `✎ Loaded "${def.name}"`);
        renderSavedList();
      });
      row.querySelector('[data-action="play"]')?.addEventListener('click', () => {
        onTestPlay?.(def);
      });
      row.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        deleteCustomLevel(def.id);
        if (state.currentId === def.id) state.currentId = null;
        renderSavedList();
        showToast(`🗑️ Deleted "${def.name}"`);
      });
      frag.appendChild(row);
    }
    savedListEl.appendChild(frag);
  }

  /* -----------------------------------------------------------------------
     COORDINATE MAPPING, HIT TESTING, PLACEMENT & ERASING
     ----------------------------------------------------------------------- */
  function pointerToCanvas(ev) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      cx: (ev.clientX - rect.left) * scaleX,
      cy: (ev.clientY - rect.top) * scaleY
    };
  }

  function snapPlacement(toolId, worldX, rawDy) {
    const x = clamp(Math.round(worldX / GRID_X) * GRID_X, 240, state.length - 160);
    let dy = clamp(Math.round(rawDy / GRID_Y) * GRID_Y, 0, 260);
    if (toolId === 'fissure') {
      dy = 0;
    } else if (GROUND_LOCKED_TYPES.has(toolId)) {
      if (dy < 60) dy = 0;
    } else if (toolId === 'overpass') {
      dy = clamp(Math.max(80, dy), 80, 240);
    } else if (toolId === 'enemy_fly') {
      dy = clamp(Math.max(120, dy), 120, 260);
    } else if (toolId === 'boss') {
      dy = 0;
    }
    return { x, dy };
  }

  function getItemDrawRect(item, groundY) {
    const spec = PALETTE_BY_ID[item.type] || { w: 60, h: 60 };
    const sx = item.x - state.scrollX;
    if (item.type === 'fissure') {
      return { x: sx - 68, y: groundY - 4, w: 136, h: 42 };
    }
    if (item.type === 'overpass') {
      return { x: sx - 110, y: groundY - Math.max(76, item.dy || 136), w: 220, h: 32 };
    }
    const drawW = Math.min(180, Math.max(40, Math.round(spec.w * 0.78)));
    const drawH = Math.min(120, Math.max(36, Math.round(spec.h * 0.78)));
    const baseY = groundY - (item.dy || 0);
    return { x: sx - drawW / 2, y: baseY - drawH, w: drawW, h: drawH };
  }

  function findItemIndexAt(cx, cy) {
    const { groundY } = getMetrics();
    // Search top-most (last placed) first
    for (let i = state.items.length - 1; i >= 0; i--) {
      const r = getItemDrawRect(state.items[i], groundY);
      const pad = 8;
      if (cx >= r.x - pad && cx <= r.x + r.w + pad && cy >= r.y - pad && cy <= r.y + r.h + pad) {
        return i;
      }
    }
    return -1;
  }

  function eraseAt(cx, cy) {
    const idx = findItemIndexAt(cx, cy);
    if (idx >= 0) {
      state.items.splice(idx, 1);
      render();
      return true;
    }
    return false;
  }

  function placeAt(cx, cy) {
    const { groundY, minimapY } = getMetrics();
    if (cy >= minimapY) return;
    if (state.selectedTool === 'erase') {
      eraseAt(cx, cy);
      return;
    }
    const spec = PALETTE_BY_ID[state.selectedTool];
    if (!spec) return;

    const worldX = cx + state.scrollX;
    const rawDy = groundY - cy;
    const snapped = snapPlacement(spec.id, worldX, rawDy);
    const paintKey = `${spec.id}:${snapped.x}:${snapped.dy}`;
    if (paintKey === state.lastPaintKey) return;
    state.lastPaintKey = paintKey;

    // Prevent exact duplicate at the same snapped position
    const dupIdx = state.items.findIndex(
      it => it.type === spec.id && Math.abs(it.x - snapped.x) < GRID_X * 0.5 && Math.abs(it.dy - snapped.dy) < GRID_Y * 0.5
    );
    if (dupIdx >= 0) return;

    if (spec.id === 'boss') {
      // Only 1 arena boss per custom stage
      state.items = state.items.filter(it => it.type !== 'boss');
    }

    if (state.items.length >= MAX_ITEMS) {
      showToast(`⚠️ Stage limit reached (${MAX_ITEMS} items max)`);
      return;
    }

    state.items.push({ type: spec.id, x: snapped.x, dy: snapped.dy });
    render();
  }

  function scrubMinimapAt(cx) {
    const { cw, viewW, maxScroll } = getMetrics();
    const arrowW = 30;
    const trackX = arrowW + 6;
    const trackW = Math.max(60, cw - (arrowW + 6) * 2);
    if (cx <= arrowW) {
      setScrollX(state.scrollX - 240);
      return;
    }
    if (cx >= cw - arrowW) {
      setScrollX(state.scrollX + 240);
      return;
    }
    const frac = clamp((cx - trackX) / trackW, 0, 1);
    const target = frac * state.length - viewW * 0.5;
    setScrollX(clamp(target, 0, maxScroll));
  }

  /* -----------------------------------------------------------------------
     CANVAS RENDERING
     ----------------------------------------------------------------------- */
  function render() {
    const { cw, ch, minimapY, groundY, viewW } = getMetrics();
    const saga = SAGAS[state.saga - 1] || SAGAS[0];
    const pal = saga.palette;

    ctx.clearRect(0, 0, cw, ch);

    // 1. Saga sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(1, pal.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, cw, minimapY);

    // 2. Blueprint grid & distance ruler
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
    ctx.lineWidth = 1;
    const startGridX = Math.floor(state.scrollX / GRID_X) * GRID_X;
    for (let wx = startGridX; wx <= state.scrollX + cw; wx += GRID_X) {
      const sx = wx - state.scrollX;
      const isMajor = wx % 200 === 0;
      ctx.strokeStyle = isMajor ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, groundY);
      ctx.stroke();
      if (wx % 400 === 0 && wx > 0 && wx < state.length) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.fillText(`${Math.round(wx / 100)}m`, sx + 4, 14);
      }
    }
    for (let dy = GRID_Y * 2; dy <= 260; dy += GRID_Y * 2) {
      const gy = groundY - dy;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cw, gy);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Ground slab (visually carving out fissure gaps!)
    const fissures = state.items
      .filter(it => it.type === 'fissure')
      .map(it => ({ start: it.x - 68, end: it.x + 68 }))
      .sort((a, b) => a.start - b.start);

    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, groundY, cw, minimapY - groundY);
    // Top comic highlight line on road
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, groundY, cw, 4);
    // Asphalt dashed center stripe
    ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
    const dashStart = Math.floor(state.scrollX / 64) * 64;
    for (let dx = dashStart; dx < state.scrollX + cw + 64; dx += 64) {
      ctx.fillRect(dx - state.scrollX, groundY + 24, 30, 4);
    }

    // Carve fissure pits into the ground preview
    for (const f of fissures) {
      const sx = f.start - state.scrollX;
      const fw = f.end - f.start;
      if (sx + fw < 0 || sx > cw) continue;
      const pitGrad = ctx.createLinearGradient(0, groundY, 0, minimapY);
      pitGrad.addColorStop(0, '#090d16');
      pitGrad.addColorStop(0.6, '#7f1d1d');
      pitGrad.addColorStop(1, '#f97316');
      ctx.fillStyle = pitGrad;
      ctx.fillRect(sx, groundY, fw, minimapY - groundY);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, groundY + 1, fw - 2, minimapY - groundY - 2);
    }

    // 4. Start & Finish markers
    const startSx = 140 - state.scrollX;
    if (startSx > -90 && startSx < cw + 90) {
      ctx.save();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(startSx - 34, groundY - 88, 68, 88);
      ctx.strokeRect(startSx - 34, groundY - 88, 68, 88);
      ctx.setLineDash([]);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('START', startSx, groundY - 94);
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText('🛡️', startSx, groundY - 34);
      ctx.restore();
    }

    const finishSx = state.length - 120 - state.scrollX;
    if (finishSx > -90 && finishSx < cw + 90) {
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.fillRect(finishSx - 32, groundY - 112, 64, 112);
      ctx.strokeRect(finishSx - 32, groundY - 112, 64, 112);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', finishSx, groundY - 118);
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillText('🏁', finishSx, groundY - 46);
      ctx.restore();
    }

    // 5. Placed items
    for (const item of state.items) {
      drawEditorItem(item, groundY, false);
    }

    // 6. Hover ghost preview (or erase ring)
    if (state.hover && !state.hover.onMinimap && !state.isScrubbingMinimap) {
      if (state.selectedTool === 'erase') {
        const hitIdx = findItemIndexAt(state.hover.cx, state.hover.cy);
        if (hitIdx >= 0) {
          const r = getItemDrawRect(state.items[hitIdx], groundY);
          ctx.save();
          ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.fillRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
          ctx.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
          ctx.fillStyle = '#fecaca';
          ctx.font = '900 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✕ ERASE', r.x + r.w * 0.5, r.y - 8);
          ctx.restore();
        }
      } else if (PALETTE_BY_ID[state.selectedTool]) {
        const snapped = snapPlacement(state.selectedTool, state.hover.cx + state.scrollX, groundY - state.hover.cy);
        drawEditorItem({ type: state.selectedTool, x: snapped.x, dy: snapped.dy }, groundY, true);
      }
    }

    // 7. Top-right HUD status badge inside canvas
    ctx.save();
    const badgeText = `Items: ${state.items.length}/${MAX_ITEMS}  •  Click: Place  •  Right-Click: Erase  •  Scroll: Pan`;
    ctx.font = '700 11px system-ui, sans-serif';
    const tw = ctx.measureText(badgeText).width + 20;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, cw - tw - 10, 8, tw, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(badgeText, cw - 20, 24);
    ctx.restore();

    // 8. Ephemeral toast banner
    if (state.toastText && Date.now() < state.toastUntil) {
      ctx.save();
      ctx.font = '800 13px system-ui, sans-serif';
      const msgW = ctx.measureText(state.toastText).width + 28;
      const tx = (cw - msgW) * 0.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      roundRect(ctx, tx, 40, msgW, 30, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(state.toastText, cw * 0.5, 59);
      ctx.restore();
    }

    // 9. Interactive bottom minimap & pan scrollbar
    drawMinimap(cw, minimapY, viewW);
  }

  function drawEditorItem(item, groundY, isGhost) {
    const spec = PALETTE_BY_ID[item.type];
    if (!spec) return;
    const r = getItemDrawRect(item, groundY);
    if (r.x + r.w < -40 || r.x > canvas.width + 40) return;

    const colors = CAT_COLORS[spec.cat] || CAT_COLORS.prop;
    ctx.save();
    if (isGhost) {
      ctx.globalAlpha = 0.58;
    }

    if (item.type === 'overpass') {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.5;
      roundRect(ctx, r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      ctx.stroke();
      // Comic hazard stripe top edge
      ctx.fillStyle = '#facc15';
      ctx.fillRect(r.x + 6, r.y + 4, r.w - 12, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${spec.icon} OVERPASS`, r.x + r.w * 0.5, r.y + 22);
    } else if (item.type === 'fissure') {
      if (isGhost) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.5;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      }
      ctx.fillStyle = '#fed7aa';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌋 FISSURE', r.x + r.w * 0.5, r.y + 24);
    } else if (item.type === 'portal') {
      const cx = r.x + r.w * 0.5;
      const cy = r.y + r.h * 0.5;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r.w * 0.65);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#10b981');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r.w * 0.48, r.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fefce8';
      ctx.font = '22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌀', cx, cy + 8);
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.fillText('WARP', cx, r.y - 4);
    } else {
      ctx.fillStyle = colors.fill;
      ctx.strokeStyle = isGhost ? '#facc15' : colors.stroke;
      ctx.lineWidth = item.type === 'boss' ? 3 : 2;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = item.type === 'boss' ? '34px system-ui, sans-serif' : '20px system-ui, sans-serif';
      ctx.fillText(spec.icon, r.x + r.w * 0.5, r.y + r.h * 0.56);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.fillText(spec.label.toUpperCase(), r.x + r.w * 0.5, r.y + r.h - 5);
    }

    ctx.restore();
  }

  function drawMinimap(cw, minimapY, viewW) {
    const arrowW = 30;
    const trackX = arrowW + 6;
    const trackW = Math.max(60, cw - (arrowW + 6) * 2);

    ctx.save();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, minimapY, cw, MINIMAP_H);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, minimapY + 0.5);
    ctx.lineTo(cw, minimapY + 0.5);
    ctx.stroke();

    // Left / Right pan arrow buttons
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, 4, minimapY + 5, arrowW - 4, MINIMAP_H - 10, 6);
    ctx.fill();
    roundRect(ctx, cw - arrowW, minimapY + 5, arrowW - 4, MINIMAP_H - 10, 6);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀', 4 + (arrowW - 4) * 0.5, minimapY + 21);
    ctx.fillText('▶', cw - arrowW + (arrowW - 4) * 0.5, minimapY + 21);

    // Track background
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    roundRect(ctx, trackX, minimapY + 5, trackW, MINIMAP_H - 10, 6);
    ctx.fill();
    ctx.stroke();

    // Mini item dots
    for (const it of state.items) {
      const spec = PALETTE_BY_ID[it.type];
      const colors = CAT_COLORS[spec?.cat] || CAT_COLORS.prop;
      const mx = trackX + (it.x / state.length) * trackW;
      const my = minimapY + MINIMAP_H - 9 - (it.dy / 300) * (MINIMAP_H - 16);
      ctx.fillStyle = colors.badge;
      ctx.fillRect(mx - 2, my - 2, it.type === 'overpass' ? 7 : 4, 4);
    }

    // Viewport thumb
    const thumbX = trackX + (state.scrollX / state.length) * trackW;
    const thumbW = Math.max(24, (viewW / state.length) * trackW);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    roundRect(ctx, thumbX, minimapY + 5, thumbW, MINIMAP_H - 10, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(c, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  /* -----------------------------------------------------------------------
     POINTER, WHEEL & BUTTON EVENT BINDINGS
     ----------------------------------------------------------------------- */
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('pointerdown', e => {
    const { cx, cy } = pointerToCanvas(e);
    const { minimapY } = getMetrics();
    canvas.setPointerCapture?.(e.pointerId);

    if (cy >= minimapY) {
      state.isScrubbingMinimap = true;
      scrubMinimapAt(cx);
      return;
    }

    state.lastPaintKey = '';
    if (e.button === 2) {
      state.isErasing = true;
      eraseAt(cx, cy);
    } else {
      state.isDrawing = true;
      placeAt(cx, cy);
    }
  });

  canvas.addEventListener('pointermove', e => {
    const { cx, cy } = pointerToCanvas(e);
    const { minimapY } = getMetrics();
    state.hover = { cx, cy, onMinimap: cy >= minimapY };

    if (state.isScrubbingMinimap) {
      scrubMinimapAt(cx);
      return;
    }
    if (state.isErasing) {
      eraseAt(cx, cy);
      return;
    }
    if (state.isDrawing) {
      placeAt(cx, cy);
      return;
    }
    render();
  });

  const endPointer = () => {
    state.isDrawing = false;
    state.isErasing = false;
    state.isScrubbingMinimap = false;
    state.lastPaintKey = '';
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => {
    state.hover = null;
    endPointer();
    render();
  });

  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      setScrollX(state.scrollX + delta * 1.4);
    },
    { passive: false }
  );

  if (scrollSliderEl) {
    scrollSliderEl.addEventListener('input', () => {
      setScrollX(Number(scrollSliderEl.value) || 0);
    });
  }

  if (sagaEl) {
    sagaEl.addEventListener('change', () => {
      state.saga = clamp(Math.round(Number(sagaEl.value) || 1), 1, 4);
      render();
    });
  }

  if (nameEl) {
    nameEl.addEventListener('input', () => {
      state.name = nameEl.value.slice(0, 36);
    });
  }

  if (btnTest) {
    btnTest.addEventListener('click', () => {
      const def = getLevelDef();
      onTestPlay?.(def);
    });
  }

  if (btnSave) {
    btnSave.addEventListener('click', () => {
      const def = getLevelDef();
      const saved = saveCustomLevel(def);
      if (saved) {
        state.currentId = saved.id;
        renderSavedList();
        showToast(`💾 Saved "${saved.name}"!`);
        onSaved?.(saved);
      }
    });
  }

  if (btnClear) {
    btnClear.addEventListener('click', () => {
      state.items = [];
      state.currentId = null;
      render();
      renderSavedList();
      showToast('🧹 Canvas cleared!');
    });
  }

  if (btnTemplate) {
    btnTemplate.addEventListener('click', () => {
      loadTemplate();
    });
  }

  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const code = encodeCustomLevel(getLevelDef());
      if (!code) return;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(code)
          .then(() => showToast('📋 Share code copied to clipboard!'))
          .catch(() => window.prompt('Copy your Maple Street Sandbox share code:', code));
      } else {
        window.prompt('Copy your Maple Street Sandbox share code:', code);
      }
    });
  }

  if (btnImport) {
    btnImport.addEventListener('click', () => {
      const raw = window.prompt('Paste a Maple Street Sandbox share code (FE1:... or JSON):');
      if (!raw) return;
      const decoded = decodeCustomLevel(raw);
      if (!decoded) {
        showToast('⚠️ Invalid share code — please check and try again!');
        return;
      }
      loadLevelDef({ ...decoded, id: null }, `📥 Imported "${decoded.name}" (${decoded.items.length} items)!`);
      renderSavedList();
    });
  }

  if (btnClose) {
    btnClose.addEventListener('click', () => {
      onClose?.();
    });
  }

  // Keyboard arrow pan while sandbox overlay is visible (when not typing in inputs)
  window.addEventListener('keydown', e => {
    if (!overlay || overlay.classList.contains('hidden')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowLeft') {
      setScrollX(state.scrollX - 180);
    } else if (e.key === 'ArrowRight') {
      setScrollX(state.scrollX + 180);
    }
  });

  function refresh() {
    syncInputsFromState();
    renderPalette();
    renderSavedList();
    render();
  }

  const api = {
    refresh,
    open: () => {
      refresh();
    },
    getLevelDef,
    loadLevelDef,
    loadTemplate,
    render
  };

  canvas._sandboxApi = api;
  refresh();
  return api;
}
