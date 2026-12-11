import { PHOTO_STICKERS } from './config.js';
import { audio } from './audio.js';

/* =========================================================================
   COMIC-BOOK SNAPSHOT STUDIO (#7 — Photo Mode Engine)
   Captures frozen 1280x720 game frames, composites 4 selectable graphic-novel
   borders, live editable issue titles & narrator captions, draggable halftone
   starburst stickers (mouse & touch), and instant PNG export.
   ========================================================================= */
const PHOTO_W = 1280;
const PHOTO_H = 720;

const FRAME_STYLES = [
  { id: 'classic', label: 'Classic Issue Cover' },
  { id: 'splash', label: 'Angled Action Splash' },
  { id: 'noir', label: 'Rift Noir Vignette' },
  { id: 'minimal', label: 'Clean Ink Border' }
];

const photoState = {
  open: false,
  initialized: false,
  frameStyle: 'classic',
  title: 'FAMILY ESCAPE #1',
  caption: 'MAPLE STREET RESCUE SQUAD IN ACTION!',
  issueBadge: '#1',
  stickers: [],
  draggingIdx: -1,
  dragOffsetX: 0,
  dragOffsetY: 0,
  activePointerId: null,
  lastClickTime: 0,
  lastClickIdx: -1
};

let snapshotCanvas = null;
let onCloseCallback = () => {};

function getEl(id) {
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

function ensureSnapshotCanvas() {
  if (!snapshotCanvas && typeof document !== 'undefined') {
    snapshotCanvas = document.createElement('canvas');
    snapshotCanvas.width = PHOTO_W;
    snapshotCanvas.height = PHOTO_H;
  }
  return snapshotCanvas;
}

function captureSourceFrame(sourceCanvas) {
  const snap = ensureSnapshotCanvas();
  if (!snap) return;
  const g = snap.getContext('2d');
  g.fillStyle = '#090d16';
  g.fillRect(0, 0, PHOTO_W, PHOTO_H);

  if (sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
    try {
      const sw = sourceCanvas.width;
      const sh = sourceCanvas.height;
      const scale = Math.max(PHOTO_W / sw, PHOTO_H / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      g.drawImage(sourceCanvas, (PHOTO_W - dw) * 0.5, (PHOTO_H - dh) * 0.5, dw, dh);
      return;
    } catch (_) {
      // Fall through to stylized fallback backdrop if canvas read fails
    }
  }

  const grad = g.createLinearGradient(0, 0, 0, PHOTO_H);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(0.65, '#312e81');
  grad.addColorStop(1, '#0f172a');
  g.fillStyle = grad;
  g.fillRect(0, 0, PHOTO_W, PHOTO_H);
}

/* =========================================================================
   COMIC GRAPHICS & BORDER COMPOSITOR
   ========================================================================= */
function drawHalftonePattern(ctx, x, y, w, h, color, spacing = 14, radius = 2.2) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = color;
  for (let py = y + spacing * 0.5; py < y + h; py += spacing) {
    const shift = Math.floor((py - y) / spacing) % 2 === 0 ? 0 : spacing * 0.5;
    for (let px = x + shift; px < x + w; px += spacing) {
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCaptionBox(ctx, text, opts = {}) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const {
    x = 240,
    y = PHOTO_H - 96,
    maxW = 800,
    bg = '#fef08a',
    fg = '#090d16',
    border = '#090d16',
    skew = 0,
    align = 'center'
  } = opts;

  ctx.save();
  ctx.font = 'italic 900 22px "Segoe UI", system-ui, sans-serif';
  const paddingX = 24;
  const measured = ctx.measureText(clean).width;
  const boxW = Math.min(maxW, Math.max(260, measured + paddingX * 2));
  const boxH = 54;
  const bx = align === 'center' ? x + (maxW - boxW) * 0.5 : align === 'right' ? x + maxW - boxW : x;

  ctx.translate(bx + boxW * 0.5, y + boxH * 0.5);
  if (skew) ctx.transform(1, 0, skew, 1, 0, 0);

  // Comic drop shadow
  ctx.fillStyle = '#090d16';
  ctx.fillRect(-boxW * 0.5 + 6, -boxH * 0.5 + 6, boxW, boxH);

  // Caption fill + ink outline
  ctx.fillStyle = bg;
  ctx.fillRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH);
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, 0, 1, boxW - paddingX * 1.4);
  ctx.restore();
}

function drawClassicBarcode(ctx, x, y) {
  const w = 148;
  const h = 88;
  ctx.save();
  // Drop shadow
  ctx.fillStyle = '#090d16';
  ctx.fillRect(x + 5, y + 5, w, h);

  // White box
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(x, y, w, h);

  // Top micro header
  ctx.fillStyle = '#090d16';
  ctx.font = '900 10px "Segoe UI", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DIRECT EDITION', x + 10, y + 7);
  ctx.fillText(photoState.issueBadge, x + w - 34, y + 7);

  // Authentic vertical barcode bars
  const bars = [3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 3, 1, 2, 4, 1, 2];
  let bx = x + 10;
  for (let i = 0; i < bars.length && bx < x + w - 12; i++) {
    const bw = bars[i] * 1.8;
    if (i % 2 === 0) {
      ctx.fillRect(bx, y + 23, bw, 46);
    }
    bx += bw + 1.4;
  }

  // Serial digits
  ctx.font = '700 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('7 59606 02026 4', x + w * 0.5, y + 73);
  ctx.restore();
}

function drawBorderOverlay(ctx) {
  const style = photoState.frameStyle;
  const titleText = String(photoState.title || '').trim();
  const captionText = String(photoState.caption || '').trim();

  if (style === 'classic') {
    // Cream comic outer frame + bold ink margins
    ctx.save();
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, PHOTO_W - 24, PHOTO_H - 24);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, PHOTO_W - 48, PHOTO_H - 48);
    ctx.strokeRect(3, 3, PHOTO_W - 6, PHOTO_H - 6);

    // Classic Yellow Issue Header Bar across top
    const hdrX = 24;
    const hdrY = 24;
    const hdrW = PHOTO_W - 48;
    const hdrH = 82;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(hdrX, hdrY, hdrW, hdrH);
    drawHalftonePattern(ctx, hdrX, hdrY, hdrW, hdrH, 'rgba(234, 88, 12, 0.14)', 12, 1.8);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 5;
    ctx.strokeRect(hdrX, hdrY, hdrW, hdrH);

    // Left Corner Issue Seal Box
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(hdrX, hdrY, 124, hdrH);
    ctx.strokeRect(hdrX, hdrY, 124, hdrH);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MAPLE ST.', hdrX + 62, hdrY + 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 30px "Segoe UI", sans-serif';
    ctx.fillText(photoState.issueBadge, hdrX + 62, hdrY + 54);

    // Bold Issue Title
    if (titleText) {
      ctx.font = 'italic 900 44px "Segoe UI", Impact, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#090d16';
      ctx.fillText(titleText.toUpperCase(), hdrX + 150, hdrY + 46, hdrW - 295);
      ctx.fillStyle = '#dc2626';
      ctx.fillText(titleText.toUpperCase(), hdrX + 146, hdrY + 42, hdrW - 295);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.strokeText(titleText.toUpperCase(), hdrX + 146, hdrY + 42, hdrW - 295);
    }

    // Right Comics Code Stamp
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(hdrX + hdrW - 118, hdrY + 12, 102, 58);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.strokeRect(hdrX + hdrW - 118, hdrY + 12, 102, 58);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('APPROVED BY', hdrX + hdrW - 67, hdrY + 27);
    ctx.font = '900 13px "Segoe UI", sans-serif';
    ctx.fillStyle = '#2563eb';
    ctx.fillText('FAMILY SQUAD', hdrX + hdrW - 67, hdrY + 49);

    // Bottom-Left Collector Barcode Box
    drawClassicBarcode(ctx, 44, PHOTO_H - 128);

    // Bottom-Right Narrator Caption Box
    drawCaptionBox(ctx, captionText, {
      x: 220,
      y: PHOTO_H - 96,
      maxW: PHOTO_W - 266,
      bg: '#fef08a',
      fg: '#090d16',
      align: 'right'
    });
    ctx.restore();
    return;
  }

  if (style === 'splash') {
    // Angled Action Splash with kinetic speed lines & dynamic diagonal ribbons
    ctx.save();
    // Perimeter speed lines
    const cx = PHOTO_W * 0.5;
    const cy = PHOTO_H * 0.5;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      const rIn = 470 + (i % 3) * 45;
      const rOut = 820;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }

    // Dynamic diagonal corner accents
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(PHOTO_W * 0.62, 0);
    ctx.lineTo(PHOTO_W * 0.56, 92);
    ctx.lineTo(0, 114);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(PHOTO_W * 0.58, 0);
    ctx.lineTo(PHOTO_W * 0.53, 74);
    ctx.lineTo(0, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bottom-right electric wedge
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(PHOTO_W, PHOTO_H);
    ctx.lineTo(PHOTO_W - 230, PHOTO_H);
    ctx.lineTo(PHOTO_W, PHOTO_H - 140);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bold angled border
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, PHOTO_W - 14, PHOTO_H - 14);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, PHOTO_W - 28, PHOTO_H - 28);

    // Tilted Action Title
    if (titleText) {
      ctx.save();
      ctx.translate(38, 48);
      ctx.rotate(-0.028);
      ctx.font = 'italic 900 40px "Segoe UI", Impact, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#090d16';
      ctx.fillText(titleText.toUpperCase(), 4, 4, 620);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(titleText.toUpperCase(), 0, 0, 620);
      ctx.restore();
    }

    drawCaptionBox(ctx, captionText, {
      x: 42,
      y: PHOTO_H - 92,
      maxW: PHOTO_W - 240,
      bg: '#ffffff',
      fg: '#090d16',
      skew: -0.14,
      align: 'left'
    });
    ctx.restore();
    return;
  }

  if (style === 'noir') {
    // Rift Noir Vignette with halftone shadows & neon violet trim
    ctx.save();
    const vig = ctx.createRadialGradient(
      PHOTO_W * 0.5,
      PHOTO_H * 0.5,
      PHOTO_H * 0.28,
      PHOTO_W * 0.5,
      PHOTO_H * 0.5,
      PHOTO_W * 0.62
    );
    vig.addColorStop(0, 'rgba(9, 13, 22, 0)');
    vig.addColorStop(0.68, 'rgba(15, 23, 42, 0.36)');
    vig.addColorStop(1, 'rgba(9, 13, 22, 0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);

    // Subtle noir halftone in top & bottom bars
    drawHalftonePattern(ctx, 0, 0, PHOTO_W, 86, 'rgba(168, 85, 247, 0.16)', 12, 1.8);
    drawHalftonePattern(ctx, 0, PHOTO_H - 96, PHOTO_W, 96, 'rgba(34, 211, 238, 0.14)', 12, 1.8);

    // Cinematic dark letterbox bars + glowing violet/cyan double trim
    ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
    ctx.fillRect(0, 0, PHOTO_W, 56);
    ctx.fillRect(0, PHOTO_H - 56, PHOTO_W, 56);

    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, PHOTO_W - 36, PHOTO_H - 36);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(25, 25, PHOTO_W - 50, PHOTO_H - 50);

    if (titleText) {
      ctx.font = '900 28px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(titleText.toUpperCase(), 42, 34, PHOTO_W - 220);
      ctx.fillStyle = '#c084fc';
      ctx.font = '800 16px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`RIFT ARCHIVE ${photoState.issueBadge}`, PHOTO_W - 42, 34);
    }

    drawCaptionBox(ctx, captionText, {
      x: 160,
      y: PHOTO_H - 82,
      maxW: PHOTO_W - 320,
      bg: '#090d16',
      fg: '#f8fafc',
      border: '#c084fc',
      align: 'center'
    });
    ctx.restore();
    return;
  }

  // 'minimal': Clean Ink Border
  ctx.save();
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, PHOTO_W - 16, PHOTO_H - 16);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, PHOTO_W - 36, PHOTO_H - 36);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, PHOTO_W - 44, PHOTO_H - 44);

  if (titleText) {
    ctx.font = 'italic 900 24px "Segoe UI", sans-serif';
    const tw = Math.min(540, ctx.measureText(titleText.toUpperCase()).width + 38);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(42, 42, tw, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(36, 36, tw, 44);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(36, 36, tw, 44);
    ctx.fillStyle = '#090d16';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText.toUpperCase(), 54, 59, tw - 28);
  }

  drawCaptionBox(ctx, captionText, {
    x: 190,
    y: PHOTO_H - 88,
    maxW: PHOTO_W - 380,
    bg: '#fef08a',
    fg: '#090d16',
    align: 'center'
  });
  ctx.restore();
}

/* =========================================================================
   TILTED HALFTONE COMIC STARBURST STICKERS
   ========================================================================= */
function drawStickerStarburst(ctx, st, isSelected = false) {
  const spikes = 13;
  const rxOuter = 94 * (st.scale || 1);
  const ryOuter = 68 * (st.scale || 1);
  const rxInner = 62 * (st.scale || 1);
  const ryInner = 43 * (st.scale || 1);

  const traceBurst = (dx = 0, dy = 0) => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const outer = i % 2 === 0;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const rx = outer ? rxOuter : rxInner;
      const ry = outer ? ryOuter : ryInner;
      const px = dx + Math.cos(a) * rx;
      const py = dy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.rot || 0);

  // Comic ink drop shadow
  traceBurst(7, 8);
  ctx.fillStyle = '#090d16';
  ctx.fill();

  // Main starburst fill
  traceBurst(0, 0);
  ctx.fillStyle = st.bg || '#facc15';
  ctx.fill();

  // Clipped Ben-Day halftone dots inside starburst
  ctx.save();
  traceBurst(0, 0);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  for (let py = -ryOuter; py <= ryOuter; py += 11) {
    const off = Math.round(py / 11) % 2 === 0 ? 0 : 5.5;
    for (let px = -rxOuter + off; px <= rxOuter; px += 11) {
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Crisp ink border
  traceBurst(0, 0);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Selection ring while actively dragging (omitted during PNG export)
  if (isSelected) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rxOuter + 10, ryOuter + 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Bold comic lettering
  ctx.font = 'italic 900 34px "Segoe UI", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = st.fg === '#090d16' ? '#ffffff' : '#090d16';
  ctx.strokeText(st.text, 0, 2);
  ctx.fillStyle = st.fg || '#090d16';
  ctx.fillText(st.text, 0, 2);

  ctx.restore();
}

export function renderPhotoCanvas({ forExport = false } = {}) {
  const canvas = getEl('photo-canvas');
  if (!canvas) return;
  if (canvas.width !== PHOTO_W || canvas.height !== PHOTO_H) {
    canvas.width = PHOTO_W;
    canvas.height = PHOTO_H;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, PHOTO_W, PHOTO_H);

  // 1. Frozen gameplay snapshot
  const snap = ensureSnapshotCanvas();
  if (snap) {
    ctx.drawImage(snap, 0, 0, PHOTO_W, PHOTO_H);
  }

  // 2. Graphic-novel border, issue header, barcode & narrator caption
  drawBorderOverlay(ctx);

  // 3. Draggable comic starburst stickers
  photoState.stickers.forEach((st, idx) => {
    drawStickerStarburst(ctx, st, !forExport && idx === photoState.draggingIdx);
  });
}

/* =========================================================================
   STICKER MANAGEMENT & POINTER DRAGGING (MOUSE + TOUCH)
   ========================================================================= */
function addSticker(stickerId) {
  const def = PHOTO_STICKERS.find(s => s.id === stickerId) || PHOTO_STICKERS[0];
  if (!def) return;
  const idx = photoState.stickers.length;
  const ring = idx % 6;
  const offsets = [
    [0, -10],
    [155, -75],
    [-160, -65],
    [145, 75],
    [-150, 70],
    [20, -125]
  ];
  const [ox, oy] = offsets[ring];
  const rot = ((idx % 2 === 0 ? -1 : 1) * (0.09 + (idx % 3) * 0.045));
  photoState.stickers.push({
    id: def.id,
    text: def.text,
    bg: def.bg,
    fg: def.fg,
    x: Math.max(120, Math.min(PHOTO_W - 120, PHOTO_W * 0.5 + ox)),
    y: Math.max(135, Math.min(PHOTO_H - 135, PHOTO_H * 0.5 + oy)),
    rot,
    scale: 1
  });
  audio.sfx('page');
  renderPhotoCanvas();
}

function getCanvasPoint(canvas, evt) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = PHOTO_W / Math.max(1, rect.width);
  const scaleY = PHOTO_H / Math.max(1, rect.height);
  return {
    x: (evt.clientX - rect.left) * scaleX,
    y: (evt.clientY - rect.top) * scaleY
  };
}

function hitTestSticker(px, py) {
  for (let i = photoState.stickers.length - 1; i >= 0; i--) {
    const st = photoState.stickers[i];
    const rx = 96 * (st.scale || 1);
    const ry = 70 * (st.scale || 1);
    const dx = (px - st.x) / rx;
    const dy = (py - st.y) / ry;
    if (dx * dx + dy * dy <= 1.05) {
      return i;
    }
  }
  return -1;
}

function bindCanvasDragging(canvas) {
  canvas.style.touchAction = 'none';

  canvas.addEventListener('pointerdown', evt => {
    if (!photoState.open) return;
    const pt = getCanvasPoint(canvas, evt);
    const hitIdx = hitTestSticker(pt.x, pt.y);
    if (hitIdx < 0) return;

    const now = Date.now();
    if (hitIdx === photoState.lastClickIdx && now - photoState.lastClickTime < 320) {
      // Double-tap / double-click removes that individual sticker
      photoState.stickers.splice(hitIdx, 1);
      photoState.draggingIdx = -1;
      photoState.lastClickIdx = -1;
      audio.sfx('switch_click');
      renderPhotoCanvas();
      return;
    }
    photoState.lastClickTime = now;

    // Bring grabbed sticker to top of stack
    const [picked] = photoState.stickers.splice(hitIdx, 1);
    photoState.stickers.push(picked);
    const topIdx = photoState.stickers.length - 1;

    photoState.lastClickIdx = topIdx;
    photoState.draggingIdx = topIdx;
    photoState.dragOffsetX = picked.x - pt.x;
    photoState.dragOffsetY = picked.y - pt.y;
    photoState.activePointerId = evt.pointerId;
    canvas.style.cursor = 'grabbing';
    try {
      canvas.setPointerCapture(evt.pointerId);
    } catch (_) {}
    evt.preventDefault();
    renderPhotoCanvas();
  });

  canvas.addEventListener('pointermove', evt => {
    if (!photoState.open) return;
    const pt = getCanvasPoint(canvas, evt);

    if (photoState.draggingIdx >= 0 && evt.pointerId === photoState.activePointerId) {
      const st = photoState.stickers[photoState.draggingIdx];
      if (st) {
        st.x = Math.max(70, Math.min(PHOTO_W - 70, pt.x + photoState.dragOffsetX));
        st.y = Math.max(70, Math.min(PHOTO_H - 70, pt.y + photoState.dragOffsetY));
        renderPhotoCanvas();
      }
      evt.preventDefault();
      return;
    }

    const hoverIdx = hitTestSticker(pt.x, pt.y);
    canvas.style.cursor = hoverIdx >= 0 ? 'grab' : 'default';
  });

  const endDrag = evt => {
    if (photoState.draggingIdx < 0) return;
    if (photoState.activePointerId != null && evt.pointerId !== photoState.activePointerId) return;
    try {
      canvas.releasePointerCapture(evt.pointerId);
    } catch (_) {}
    photoState.draggingIdx = -1;
    photoState.activePointerId = null;
    canvas.style.cursor = 'default';
    renderPhotoCanvas();
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
}

/* =========================================================================
   PUBLIC API: initPhotoMode / openPhotoMode / closePhotoMode
   ========================================================================= */
function renderStickerButtons() {
  const dock = getEl('photo-stickers');
  if (!dock) return;
  dock.innerHTML = PHOTO_STICKERS.map(
    st =>
      `<button type="button" class="photo-sticker-btn" data-sticker="${st.id}" style="--stk-bg:${st.bg};--stk-fg:${st.fg};">${st.text}</button>`
  ).join('');

  dock.querySelectorAll('.photo-sticker-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      addSticker(btn.dataset.sticker);
    });
  });
}

function downloadSnapshotPng() {
  const canvas = getEl('photo-canvas');
  if (!canvas) return;
  renderPhotoCanvas({ forExport: true });
  audio.sfx('camera_snap');

  try {
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const slug = String(photoState.title || 'snapshot')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'snapshot';
    a.href = dataUrl;
    a.download = `family-escape-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (err) {
    console.warn('Photo Mode PNG download failed:', err);
  }
}

export function closePhotoMode() {
  photoState.open = false;
  photoState.draggingIdx = -1;
  photoState.activePointerId = null;
  const overlay = getEl('photo-overlay');
  if (overlay) overlay.classList.add('hidden');
  onCloseCallback();
}

export function initPhotoMode({ onClose = () => {} } = {}) {
  onCloseCallback = typeof onClose === 'function' ? onClose : () => {};

  const frameSelect = getEl('photo-frame-select');
  if (frameSelect && frameSelect.options.length === 0) {
    frameSelect.innerHTML = FRAME_STYLES.map(
      f => `<option value="${f.id}">${f.label}</option>`
    ).join('');
  }
  renderStickerButtons();

  if (photoState.initialized) return;
  photoState.initialized = true;

  const canvas = getEl('photo-canvas');
  if (canvas) {
    bindCanvasDragging(canvas);
  }

  if (frameSelect) {
    frameSelect.addEventListener('change', () => {
      photoState.frameStyle = frameSelect.value || 'classic';
      audio.sfx('switch_click');
      renderPhotoCanvas();
    });
  }

  const titleInput = getEl('photo-title');
  if (titleInput) {
    titleInput.addEventListener('input', () => {
      photoState.title = titleInput.value;
      renderPhotoCanvas();
    });
  }

  const captionInput = getEl('photo-caption');
  if (captionInput) {
    captionInput.addEventListener('input', () => {
      photoState.caption = captionInput.value;
      renderPhotoCanvas();
    });
  }

  const clearBtn = getEl('btn-photo-clear');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      photoState.stickers = [];
      photoState.draggingIdx = -1;
      audio.sfx('switch_click');
      renderPhotoCanvas();
    });
  }

  const dlBtn = getEl('btn-photo-download');
  if (dlBtn) {
    dlBtn.addEventListener('click', downloadSnapshotPng);
  }

  const closeBtn = getEl('btn-close-photo');
  if (closeBtn) {
    closeBtn.addEventListener('click', closePhotoMode);
  }
}

export function openPhotoMode(sourceCanvas, meta = {}) {
  captureSourceFrame(sourceCanvas);

  const lvNum = Number(meta.lv);
  const heroLabel = String(meta.heroName || 'Family Squad').trim();
  const stageLabel = String(meta.stageText || 'Maple Street Escape').trim();

  photoState.open = true;
  photoState.stickers = [];
  photoState.draggingIdx = -1;
  photoState.activePointerId = null;
  photoState.issueBadge = Number.isFinite(lvNum) && lvNum > 0 ? `#${lvNum}` : '#1';
  photoState.title = Number.isFinite(lvNum) && lvNum > 0
    ? `FAMILY ESCAPE #${lvNum}`
    : 'FAMILY ESCAPE SPECIAL';
  photoState.caption = `${heroLabel.toUpperCase()} — ${stageLabel.toUpperCase()}`;

  const frameSelect = getEl('photo-frame-select');
  if (frameSelect) {
    photoState.frameStyle = frameSelect.value || 'classic';
  }
  const titleInput = getEl('photo-title');
  if (titleInput) titleInput.value = photoState.title;
  const captionInput = getEl('photo-caption');
  if (captionInput) captionInput.value = photoState.caption;

  // Ensure sticker dock is ready even if openPhotoMode is called before initPhotoMode
  const dock = getEl('photo-stickers');
  if (dock && dock.children.length === 0) {
    renderStickerButtons();
  }

  const overlay = getEl('photo-overlay');
  if (overlay) overlay.classList.remove('hidden');

  audio.sfx('camera_snap');
  renderPhotoCanvas();
}
