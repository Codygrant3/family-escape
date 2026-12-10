/* =========================================================================
   HAND-DRAWN COMIC-BOOK ANIMATED HERO RENDERER (ALL 6 FAMILY HEROES)
   Matches the bold-inked, cel-shaded aesthetic of Issues #1-#5 & Sagas 1-4
   ========================================================================= */

const INK = '#090d16';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawLimb(ctx, x1, y1, x2, y2, width, fill, stroke = INK) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width + 5;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function drawOverdriveAura(ctx, t, isDog) {
  ctx.save();
  const pulse = 1 + Math.sin(t * 14) * 0.08;
  const cx = 0;
  const cy = isDog ? -26 : -40;
  const rx = (isDog ? 36 : 28) * pulse;
  const ry = (isDog ? 28 : 46) * pulse;
  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(rx, ry));
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
  grad.addColorStop(0.65, 'rgba(168, 85, 247, 0.28)');
  grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShadow(ctx, grounded, isDog) {
  if (!grounded) return;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 17, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 1, isDog ? 26 : 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* -------------------------------------------------------------------------
   1. CODY — Shield Guardian (Navy suit, red-striped tie, beard, glasses, round steel shield)
   ------------------------------------------------------------------------- */
function drawCody(ctx, anim) {
  const { swing, bob, airborne, atk, t } = anim;
  const legA = airborne ? 0.55 : swing;
  const legB = airborne ? -0.45 : -swing;
  const bodyY = -34 + bob;

  // Back leg & shoe
  const blX = Math.sin(legB) * 14;
  const blY = Math.max(-4, -Math.cos(legB) * 4);
  drawLimb(ctx, -3, bodyY + 14, -3 + blX, -4 + blY, 8, '#172554');
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-1 + blX + 3, -3 + blY, 7, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back arm
  const baSwing = airborne ? -0.7 : -swing * 0.85;
  drawLimb(ctx, -4, bodyY - 8, -6 + Math.sin(baSwing) * 14, bodyY + 9 + Math.cos(baSwing) * 4, 7, '#1e3a5f');

  // Front leg & shoe
  const flX = Math.sin(legA) * 15;
  const flY = Math.max(-4, -Math.cos(legA) * 4);
  drawLimb(ctx, 3, bodyY + 14, 3 + flX, -4 + flY, 8.5, '#1e3a5f');
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(5 + flX + 3, -3 + flY, 7.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Suit Torso
  ctx.fillStyle = '#1e3a5f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundedRect(ctx, -12, bodyY - 15, 24, 31, 7);
  ctx.fill();
  ctx.stroke();

  // Suit highlight
  ctx.fillStyle = '#2b4f81';
  ctx.fillRect(-8, bodyY - 12, 8, 24);

  // White shirt V + Red-striped tie
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(2, bodyY - 14);
  ctx.lineTo(10, bodyY - 14);
  ctx.lineTo(7, bodyY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(5.5, bodyY - 13);
  ctx.lineTo(8.5, bodyY - 13);
  ctx.lineTo(7.5, bodyY + 5);
  ctx.lineTo(5.5, bodyY + 2);
  ctx.closePath();
  ctx.fill();

  // Head
  const headY = bodyY - 26;
  ctx.fillStyle = '#f1c29b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(1, headY, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Salt-and-pepper hair
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(0, headY - 3, 12.2, Math.PI * 0.95, Math.PI * 2.02);
  ctx.quadraticCurveTo(8, headY - 11, -3, headY - 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Silver temple highlight
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-7, headY - 7, 5, 3);

  // Salt-and-pepper full beard
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(3, headY + 3, 9.5, 0.05, Math.PI * 0.85);
  ctx.lineTo(-4, headY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(2, headY + 5, 6, 3);

  // Glasses
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
  roundedRect(ctx, 2, headY - 5, 10, 6, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(8, headY - 2, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Front arm + Iconic Brushed-Silver Round Shield
  const shieldThrust = atk > 0 ? 15 : Math.sin(swing) * 4;
  const shieldX = 14 + shieldThrust;
  const shieldY = bodyY - 2 + (atk > 0 ? -4 : Math.cos(t * 6) * 1.2);
  drawLimb(ctx, 2, bodyY - 7, shieldX - 3, shieldY, 7, '#254877');

  ctx.save();
  ctx.translate(shieldX, shieldY);
  ctx.rotate(atk > 0 ? 0.25 : 0.08);
  // Outer steel rim
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Inner brushed steel ring
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(1, 0, 5.5, 10.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Metallic shine highlight
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(-1, -6, 2.5, 4.5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Attack Shield-Bash comic arc
  if (atk > 0) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(24, bodyY - 2, 28, -0.9, 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, bodyY - 2, 33, -0.7, 0.7);
    ctx.stroke();
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------
   2. MEGAN — Aero Striker (Blonde wavy hair, glasses, striped midi dress, aero glide)
   ------------------------------------------------------------------------- */
function drawMegan(ctx, anim) {
  const { swing, bob, airborne, gliding, atk, t } = anim;
  const legA = airborne ? 0.45 : swing;
  const legB = airborne ? -0.35 : -swing;
  const bodyY = -32 + bob;

  // Aero Glide wind ribbons when gliding!
  if (gliding) {
    ctx.save();
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, bodyY - 10);
    ctx.quadraticCurveTo(-34, bodyY - 22 + Math.sin(t * 20) * 6, -54, bodyY - 8);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, bodyY + 2);
    ctx.quadraticCurveTo(-30, bodyY - 6 + Math.cos(t * 18) * 5, -48, bodyY + 8);
    ctx.stroke();
    ctx.restore();
  }

  // Flowing blonde back hair
  const hairSway = Math.sin(t * 10) * 2.5 + (airborne ? -5 : 0);
  ctx.fillStyle = '#eab308';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-9, bodyY - 32);
  ctx.quadraticCurveTo(-18 + hairSway, bodyY - 18, -11 + hairSway, bodyY - 6);
  ctx.lineTo(0, bodyY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back leg & flat
  const blX = Math.sin(legB) * 13;
  drawLimb(ctx, -2, bodyY + 14, -2 + blX, -4, 6.5, '#f1c29b');
  ctx.fillStyle = '#e7e5e4';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(blX + 1, -3, 6.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front leg & flat
  const flX = Math.sin(legA) * 14;
  drawLimb(ctx, 2, bodyY + 14, 2 + flX, -4, 7, '#f5cca7');
  ctx.fillStyle = '#f5f5f4';
  ctx.beginPath();
  ctx.ellipse(flX + 5, -3, 7, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back arm
  drawLimb(ctx, -3, bodyY - 9, -8 - Math.sin(swing) * 11, bodyY + 4, 5.5, '#f1c29b');

  // Striped Midi Shirtdress (flared skirt + bodice)
  const skirtSway = Math.sin(swing) * 4 + (airborne ? -4 : 0);
  ctx.fillStyle = '#8b634b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-9, bodyY - 14);
  ctx.lineTo(9, bodyY - 14);
  ctx.lineTo(15 + skirtSway * 0.4, bodyY + 19);
  ctx.lineTo(-15 + skirtSway, bodyY + 19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vertical cream dress stripes (clipped to dress)
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#f5efe6';
  ctx.lineWidth = 2;
  for (let sx = -16; sx <= 18; sx += 5) {
    ctx.beginPath();
    ctx.moveTo(sx, bodyY - 16);
    ctx.lineTo(sx + skirtSway * 0.4, bodyY + 22);
    ctx.stroke();
  }
  // Waist belt
  ctx.fillStyle = '#6d4c39';
  ctx.fillRect(-14, bodyY - 2, 28, 4);
  ctx.restore();
  // Re-stroke dress outline crisp
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-9, bodyY - 14);
  ctx.lineTo(9, bodyY - 14);
  ctx.lineTo(15 + skirtSway * 0.4, bodyY + 19);
  ctx.lineTo(-15 + skirtSway, bodyY + 19);
  ctx.closePath();
  ctx.stroke();

  // Head
  const headY = bodyY - 25;
  ctx.fillStyle = '#f5cca7';
  ctx.beginPath();
  ctx.arc(1, headY, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blonde swept hair top
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, headY - 2, 11.6, Math.PI * 0.88, Math.PI * 2.04);
  ctx.quadraticCurveTo(4, headY - 7, -7, headY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glasses & eye
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.9;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  roundedRect(ctx, 2, headY - 4, 9.5, 5.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(7.5, headY - 1.3, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Front arm (reaches forward on attack/glide)
  const armEndX = atk > 0 ? 22 : gliding ? 18 : 6 + Math.sin(swing) * 12;
  const armEndY = atk > 0 ? bodyY - 8 : gliding ? bodyY - 12 : bodyY + 5;
  drawLimb(ctx, 2, bodyY - 9, armEndX, armEndY, 5.8, '#f5cca7');

  // Aero Striker attack arc
  if (atk > 0) {
    ctx.save();
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(20, bodyY - 6, 30, -1.0, 0.8);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(24, bodyY - 6, 35, -0.8, 0.6);
    ctx.stroke();
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------
   3. SHEP — Hyper Dasher (Messy brown hair, grey hoodie & sweatpants, dark backpack)
   ------------------------------------------------------------------------- */
function drawShep(ctx, anim) {
  const { swing, bob, airborne, speedRatio, atk } = anim;
  const legA = airborne ? 0.7 : swing * 1.15;
  const legB = airborne ? -0.6 : -swing * 1.15;
  const bodyY = -30 + bob;

  // Hyper Dash speed streaks when running fast
  if (speedRatio > 0.6) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, bodyY - 14);
    ctx.lineTo(-42, bodyY - 14);
    ctx.moveTo(-20, bodyY);
    ctx.lineTo(-48, bodyY);
    ctx.moveTo(-16, bodyY + 12);
    ctx.lineTo(-36, bodyY + 12);
    ctx.stroke();
    ctx.restore();
  }

  // Dark Backpack behind hoodie
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundedRect(ctx, -19, bodyY - 13, 12, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  roundedRect(ctx, -18, bodyY - 3, 9, 10, 3);
  ctx.fill();

  // Back leg & sneaker
  const blX = Math.sin(legB) * 15;
  drawLimb(ctx, -2, bodyY + 12, -2 + blX, -4, 7.5, '#9ca3af');
  ctx.fillStyle = '#e5e7eb';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(blX + 2, -3, 7.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front leg & sneaker
  const flX = Math.sin(legA) * 16;
  drawLimb(ctx, 3, bodyY + 12, 3 + flX, -4, 8, '#cbd5e1');
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(flX + 6, -3, 8, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Grey Pullover Hoodie torso
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundedRect(ctx, -11, bodyY - 14, 22, 28, 7);
  ctx.fill();
  ctx.stroke();
  // Backpack strap + kangaroo pocket
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-2, bodyY - 13, 4, 18);
  ctx.fillStyle = '#94a3b8';
  roundedRect(ctx, 1, bodyY + 2, 9, 9, 3);
  ctx.fill();
  ctx.stroke();

  // Hoodie collar/hood bunch
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.ellipse(-6, bodyY - 14, 7, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  const headY = bodyY - 24;
  ctx.fillStyle = '#f5cca7';
  ctx.beginPath();
  ctx.arc(2, headY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Messy tousled light-brown hair (iconic bangs!)
  ctx.fillStyle = '#9a5b32';
  ctx.beginPath();
  ctx.arc(0, headY - 3, 11.8, Math.PI * 0.9, Math.PI * 2.08);
  ctx.lineTo(13, headY - 3);
  ctx.lineTo(7, headY - 1);
  ctx.lineTo(9, headY - 6);
  ctx.lineTo(-4, headY - 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Determined eye
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(8, headY - 1, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Front pumping hoodie arm
  const faX = atk > 0 ? 22 : 4 + Math.sin(swing * 1.2) * 14;
  const faY = atk > 0 ? bodyY - 6 : bodyY + 4;
  drawLimb(ctx, 2, bodyY - 8, faX, faY, 6.8, '#cbd5e1');

  if (atk > 0) {
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(22, bodyY - 5, 29, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------
   4. SCOOBY — Heavy Hound (Golden-tan lab mix, white chest patch, floppy ears, 4 galloping legs)
   ------------------------------------------------------------------------- */
function drawScooby(ctx, anim) {
  const { swing, bob, airborne, atk, t } = anim;
  const gallopA = airborne ? 0.65 : swing * 1.2;
  const gallopB = airborne ? -0.65 : -swing * 1.2;
  const bodyY = -24 + bob * 0.85;

  // Wagging tail
  const tailWag = Math.sin(t * 14) * 0.35;
  drawLimb(ctx, -22, bodyY - 4, -36, bodyY - 14 + tailWag * 16, 6, '#c8732a');

  // Far legs (darker golden)
  drawLimb(ctx, -14, bodyY + 6, -16 + Math.sin(gallopB) * 13, -3, 6.5, '#b86520');
  drawLimb(ctx, 13, bodyY + 6, 15 + Math.sin(gallopA) * 13, -3, 6.5, '#b86520');

  // Athletic golden-tan body
  ctx.fillStyle = '#dd8638';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundedRect(ctx, -23, bodyY - 12, 46, 22, 11);
  ctx.fill();
  ctx.stroke();

  // Cream-white chest blaze
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(18, bodyY - 1, 7.5, 9, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Near legs (brighter golden)
  drawLimb(ctx, -16, bodyY + 7, -18 + Math.sin(gallopA) * 14, -3, 7, '#e69445');
  drawLimb(ctx, 15, bodyY + 7, 17 + Math.sin(gallopB) * 14, -3, 7, '#e69445');

  // Neck & Head
  const headX = 23 + (atk > 0 ? 5 : 0);
  const headY = bodyY - 15;
  ctx.fillStyle = '#e69445';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(headX, headY, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout & black nose
  roundedRect(ctx, headX + 6, headY - 3, 12, 9, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(headX + 16.5, headY - 0.5, 3.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy eye
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(headX + 5, headY - 4, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Floppy bouncing ear
  const earBounce = Math.sin(t * 12) * 2.5 + (airborne ? -4 : 0);
  ctx.fillStyle = '#b86520';
  ctx.beginPath();
  ctx.ellipse(headX - 5, headY + 1 + earBounce * 0.4, 5.5, 9, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ground-Pound shockwave attack arc
  if (atk > 0) {
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(headX + 16, bodyY - 4, 28, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------
   5. BRIGITTE — Sonic Pomeranian (Fluffy orange ruff, curled plume tail, bouncy trot)
   ------------------------------------------------------------------------- */
function drawBrigitte(ctx, anim) {
  const { swing, bob, airborne, atk, t } = anim;
  const trotA = airborne ? 0.5 : swing * 1.4;
  const trotB = airborne ? -0.5 : -swing * 1.4;
  const bodyY = -19 + bob * 0.9;

  // Big curled fluffy orange plume tail wagging happily!
  const tailWag = Math.sin(t * 16) * 0.22;
  ctx.save();
  ctx.translate(-15, bodyY - 6);
  ctx.rotate(tailWag);
  ctx.fillStyle = '#fb923c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-5, -7, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(-4, -9, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Far little paws
  drawLimb(ctx, -9, bodyY + 6, -10 + Math.sin(trotB) * 8, -2, 4.5, '#c2410c');
  drawLimb(ctx, 8, bodyY + 6, 9 + Math.sin(trotA) * 8, -2, 4.5, '#c2410c');

  // Fluffy Pomeranian body
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, 17, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluffy cream-orange chest ruff
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.ellipse(11, bodyY + 1, 9, 9.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Near little paws
  drawLimb(ctx, -10, bodyY + 7, -11 + Math.sin(trotA) * 9, -2, 5, '#f97316');
  drawLimb(ctx, 10, bodyY + 7, 11 + Math.sin(trotB) * 9, -2, 5, '#f97316');

  // Fluffy Head & big pointed ears
  const headX = 14 + (atk > 0 ? 4 : 0);
  const headY = bodyY - 10;

  // Pointed ears
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(headX - 7, headY - 6);
  ctx.lineTo(headX - 10, headY - 19);
  ctx.lineTo(headX - 1, headY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(headX + 1, headY - 8);
  ctx.lineTo(headX + 4, headY - 20);
  ctx.lineTo(headX + 9, headY - 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head fluff circle
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(headX, headY, 10.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute snout, nose, dark eye & happy pink tongue
  ctx.fillStyle = '#fdba74';
  ctx.beginPath();
  ctx.ellipse(headX + 8.5, headY + 1.5, 5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.ellipse(headX + 11, headY + 5, 2.2, 2.8, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(headX + 12.5, headY + 0.5, 2.1, 0, Math.PI * 2);
  ctx.arc(headX + 4.5, headY - 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Sonic Bark expanding rings on attack!
  if (atk > 0) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(headX + 18, headY + 1, 14, -0.75, 0.75);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(headX + 24, headY + 1, 24, -0.75, 0.75);
    ctx.stroke();
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------
   6. CHARLIE — Scout Tracker (Black-and-tan Kelpie/Shepherd, tall pointed ears, fast sprint)
   ------------------------------------------------------------------------- */
function drawCharlie(ctx, anim) {
  const { swing, bob, airborne, atk, t } = anim;
  const gallopA = airborne ? 0.7 : swing * 1.25;
  const gallopB = airborne ? -0.7 : -swing * 1.25;
  const bodyY = -23 + bob * 0.85;

  // Sleek wagging black tail
  const tailWag = Math.sin(t * 15) * 0.32;
  drawLimb(ctx, -21, bodyY - 3, -36, bodyY - 11 + tailWag * 14, 5.5, '#1e293b');

  // Far legs (tan lower legs)
  drawLimb(ctx, -14, bodyY + 6, -16 + Math.sin(gallopB) * 14, -3, 5.8, '#b47a44');
  drawLimb(ctx, 13, bodyY + 6, 15 + Math.sin(gallopA) * 14, -3, 5.8, '#b47a44');

  // Sleek black torso
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundedRect(ctx, -22, bodyY - 11, 44, 19, 9.5);
  ctx.fill();
  ctx.stroke();

  // Bright cream-white chest blaze & tan flank accent
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(17, bodyY, 6.5, 7.5, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Near legs (warm tan with white paws)
  drawLimb(ctx, -15, bodyY + 6, -17 + Math.sin(gallopA) * 15, -3, 6.2, '#d99a5b');
  drawLimb(ctx, 15, bodyY + 6, 17 + Math.sin(gallopB) * 15, -3, 6.2, '#d99a5b');

  // Head & Tall Upright Pointed Ears
  const headX = 22 + (atk > 0 ? 5 : 0);
  const headY = bodyY - 15;

  // Back upright ear
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(headX - 6, headY - 6);
  ctx.lineTo(headX - 9, headY - 22);
  ctx.lineTo(headX, headY - 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front upright ear (with warm tan inner ear)
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(headX - 1, headY - 7);
  ctx.lineTo(headX + 3, headY - 23);
  ctx.lineTo(headX + 7, headY - 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d99a5b';
  ctx.beginPath();
  ctx.moveTo(headX + 1, headY - 9);
  ctx.lineTo(headX + 3, headY - 18);
  ctx.lineTo(headX + 5, headY - 9);
  ctx.closePath();
  ctx.fill();

  // Black head
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(headX, headY, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tan muzzle + black nose + happy tongue + tan eyebrow dot!
  ctx.fillStyle = '#d99a5b';
  roundedRect(ctx, headX + 5, headY - 2, 12, 7.5, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.ellipse(headX + 12, headY + 6, 2.2, 2.8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(headX + 16, headY, 2.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eye + iconic tan eyebrow pip
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(headX + 4.5, headY - 3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(headX + 5.2, headY - 3, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d99a5b';
  ctx.beginPath();
  ctx.arc(headX + 4, headY - 6.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Emerald Scout Tracker attack slash
  if (atk > 0) {
    ctx.save();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(headX + 16, bodyY - 4, 28, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

/* =========================================================================
   PUBLIC ENTRY POINT — DRAWS ANY HERO WITH FULL ANIMATION AT (0, 0) FEET
   ========================================================================= */
export function drawAnimatedHero(ctx, heroId, state) {
  const isDog = heroId === 'scooby' || heroId === 'brigitte' || heroId === 'charlie';
  const speedRatio = Math.min(1, Math.abs(state.vx || 0) / 260);
  const walkPhase = state.walkPhase || 0;
  const t = state.elapsed || 0;
  const airborne = !state.grounded;

  // Expressive squash & stretch on jump/landing + athletic forward lean when running
  let scaleX = 1;
  let scaleY = 1;
  if (airborne) {
    scaleX = 0.93;
    scaleY = 1.07;
  } else if (state.landSquash > 0) {
    const s = state.landSquash;
    scaleX = 1 + s * 0.16;
    scaleY = 1 - s * 0.14;
  }

  const lean = airborne ? (state.vy < 0 ? -0.06 : 0.08) : speedRatio * 0.09;
  const swing = speedRatio > 0.08 ? Math.sin(walkPhase) * 0.95 * speedRatio : 0;
  const bob =
    speedRatio > 0.08 && !airborne
      ? -Math.abs(Math.sin(walkPhase)) * 4.5 * speedRatio
      : Math.sin(t * 3.5) * 1.4;

  drawShadow(ctx, state.grounded, isDog);
  if (state.odActive) drawOverdriveAura(ctx, t, isDog);

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.rotate(lean);

  const anim = {
    swing,
    bob,
    airborne,
    speedRatio,
    gliding: Boolean(state.gliding),
    atk: state.atkTimer || 0,
    t
  };

  if (heroId === 'cody') drawCody(ctx, anim);
  else if (heroId === 'megan') drawMegan(ctx, anim);
  else if (heroId === 'shep') drawShep(ctx, anim);
  else if (heroId === 'scooby') drawScooby(ctx, anim);
  else if (heroId === 'brigitte') drawBrigitte(ctx, anim);
  else if (heroId === 'charlie') drawCharlie(ctx, anim);
  else drawCody(ctx, anim);

  ctx.restore();
}
