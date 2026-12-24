import { SIZE_META, RARITY_META } from '../data/equipment.js';

const TAU = Math.PI * 2;

function poly(ctx, points, fill, stroke, lw = 3) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill, stroke, lw = 3, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function roundRect(ctx, x, y, w, h, r, fill, stroke, lw = 3) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

function grad(ctx, x0, y0, x1, y1, a, b) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function renderMonsekai(ctx, species, state = {}, opts = {}) {
  const {
    time = 0,
    dir = 'down',
    walkPhase = 0,
    moving = false,
    attack = null,
    showGear = true,
    highlightSlot = null,
    flipX = false,
    offsetX = 0,
    offsetY = 0,
    width = 320,
    height = 320,
  } = state;

  const p = species.palette;
  const r = species.recipe;
  const form = species.form;
  const size = species.size;
  const outline = p.outline;
  const isExpo = size === 'expo';
  const scaleBase = (isExpo ? 1.0 : 0.82) * (opts.scale || 1);
  const fit = Math.min(width / 260, height / 260);
  const unit = scaleBase * fit;

  const breathe = Math.sin(time * 2.6) * 1.8;
  const stride = moving ? Math.sin(walkPhase) : 0;
  const stepBounce = moving ? Math.abs(Math.sin(walkPhase)) * 5 : 0;
  const hover = form === 'astral' ? Math.sin(time * 2.2) * 7 - 14 : 0;
  const lunge = attack ? attack.lunge * 26 : 0;
  const bob = -stepBounce + breathe + hover;
  const squash = moving ? 1 + Math.abs(Math.cos(walkPhase)) * 0.035 : 1 + Math.sin(time * 2.6) * 0.012;
  const stretch = 1 / squash;

  ctx.save();
  ctx.translate(width / 2 + offsetX + lunge * (dir === 'left' ? -1 : dir === 'right' ? 1 : 0), height * 0.52 + offsetY);
  ctx.scale(unit * (flipX ? -1 : 1), unit);

  // Bayangan di lantai (tidak ikut melayang)
  ellipse(ctx, 0, 92, isExpo ? 72 : 54, 12, 'rgba(3,6,16,0.48)');
  ellipse(ctx, 0, 92, isExpo ? 50 : 36, 7, alpha(p.primary, 0.18));

  ctx.translate(0, bob);
  ctx.scale(squash, stretch);

  // Aura belakang + partikel eter
  drawAura(ctx, p, r, time, attack);

  // Ekor & sayap di belakang tubuh
  drawTail(ctx, p, r, time, stride, isExpo);
  if (r.wings || r.silhouette === 'winged' || r.silhouette === 'seraph') {
    drawWings(ctx, p, r, time, attack);
  }

  // Tubuh per kelas bentuk
  if (form === 'normal') drawHumanoidBody(ctx, p, r, stride, moving, isExpo, time);
  else if (form === 'astral') drawAstralBody(ctx, p, r, stride, time);
  else drawElementBody(ctx, p, r, stride, time, isExpo);

  // Kepala & wajah
  drawHead(ctx, p, r, dir, attack, isExpo, time, form);

  // Tanduk / mahkota / kristal
  drawCrest(ctx, p, r, isExpo, time);

  // Equipment (overlay)
  if (showGear && species.equipment) {
    drawEquipment(ctx, species, time, highlightSlot);
  }

  // Kilatan efek serangan
  if (attack && attack.impact > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, -20, 4, 0, -20, 95 * attack.impact);
    g.addColorStop(0, alpha('#ffffff', 0.85 * attack.impact));
    g.addColorStop(0.35, alpha(p.secondary, 0.55 * attack.impact));
    g.addColorStop(1, alpha(p.primary, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -20, 95 * attack.impact, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawAura(ctx, p, r, time, attack) {
  if (r.aura === 'none' && !r.glow) return;
  const pulse = 1 + Math.sin(time * 3.2) * 0.07 + (attack ? attack.charge * 0.35 : 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, -14, 8, 0, -14, 105 * pulse);
  g.addColorStop(0, alpha(p.secondary, 0.32));
  g.addColorStop(0.55, alpha(p.primary, 0.14));
  g.addColorStop(1, alpha(p.primary, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -14, 105 * pulse, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = time * (0.9 + i * 0.13) + (i * TAU) / 6;
    const rad = 62 + Math.sin(time * 2 + i) * 8;
    const x = Math.cos(a) * rad;
    const y = -18 + Math.sin(a) * rad * 0.55;
    const s = 2.5 + (i % 3);
    ctx.fillStyle = alpha(i % 2 ? p.secondary : '#ffffff', 0.75);
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }
  ctx.restore();
}

function drawTail(ctx, p, r, time, stride, isExpo) {
  if (!r.tail) return;
  const sway = Math.sin(time * 3 + stride * 0.8) * 10;
  const len = (isExpo ? 78 : 62) + r.tail * 8;
  const base = grad(ctx, -20, 20, -len - 20, -30, p.primary, p.secondary);
  ctx.save();
  ctx.translate(-42, 22);
  if (r.tail === 1) {
    poly(ctx, [[0, 8], [-len * 0.55, -4], [-len, -36 + sway], [-len * 0.72, 14], [-len * 0.35, 26]], base, p.outline, 3);
    poly(ctx, [[-len * 0.35, 2], [-len * 0.78, -20 + sway * 0.7], [-len * 0.6, 10]], alpha(p.secondary, 0.8), null);
  } else if (r.tail === 2) {
    poly(ctx, [[0, 10], [-len * 0.6, -16], [-len, -48 + sway], [-len * 0.55, 4]], base, p.outline, 3);
    poly(ctx, [[0, 14], [-len * 0.5, 22], [-len * 0.85, 44 + sway * 0.6], [-len * 0.4, 30]], grad(ctx, 0, 10, -len, 40, p.shade, p.primary), p.outline, 3);
  } else {
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.45;
      const tx = -len * (0.6 + i * 0.14);
      const ty = -20 + i * 22 + sway * (0.4 + i * 0.2);
      poly(ctx, [[0, 6 + i * 6], [tx * 0.5, ty * 0.4], [tx, ty], [tx * 0.55, ty + 16]], base, p.outline, 2.5);
    }
  }
  ctx.restore();
}

function drawWings(ctx, p, r, time, attack) {
  const flap = Math.sin(time * 4.2) * 9 + (attack ? attack.lunge * 20 : 0);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 28, -38);
    ctx.scale(side, 1);
    poly(ctx, [
      [0, 0], [34, -42 - flap], [74, -28 - flap * 1.4], [58, 4], [24, 18],
    ], grad(ctx, 0, -40, 70, 20, alpha(p.secondary, 0.9), alpha(p.primary, 0.65)), p.outline, 3);
    poly(ctx, [[10, -4], [38, -30 - flap], [56, -18 - flap], [34, 8]], alpha('#ffffff', 0.25), null);
    ctx.restore();
  }
  if (r.aura === 'astral' || r.silhouette === 'seraph') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ellipse(ctx, 0, -68, 44, 9, alpha(p.secondary, 0.25), alpha(p.secondary, 0.85), 3);
    ctx.restore();
  }
}

function drawHumanoidBody(ctx, p, r, stride, moving, isExpo, time) {
  const w = isExpo ? 54 : 44;
  const legSwing = moving ? Math.sin(stride) * 12 : Math.sin(time * 2.6) * 1.5;
  // Kaki belakang
  roundRect(ctx, -w * 0.62, 34 + legSwing * 0.5, 22, 52 - Math.max(0, legSwing) * 0.2, 9, p.shade, p.outline);
  roundRect(ctx, w * 0.62 - 22, 34 - legSwing * 0.5, 22, 52 - Math.max(0, -legSwing) * 0.2, 9, p.shade, p.outline);
  // Lengan belakang
  roundRect(ctx, -w - 6, -34 - legSwing * 0.6, 20, 56, 9, p.shade, p.outline);
  roundRect(ctx, w - 14, -34 + legSwing * 0.6, 20, 56, 9, p.shade, p.outline);
  // Badan
  const bodyGrad = grad(ctx, -w, -50, w, 60, p.primary, p.shade);
  poly(ctx, [[-w * 0.7, -48], [w * 0.7, -48], [w, 20], [w * 0.55, 62], [-w * 0.55, 62], [-w, 20]], bodyGrad, p.outline, 3.5);
  // Dada / panel cahaya
  poly(ctx, [[-w * 0.42, -36], [w * 0.42, -36], [w * 0.28, 18], [-w * 0.28, 18]], alpha(p.secondary, 0.85), p.outline, 2.5);
  poly(ctx, [[-w * 0.2, -24], [w * 0.2, -24], [0, 8]], alpha('#ffffff', 0.4), null);
  // Lengan depan
  roundRect(ctx, -w - 4, -30 + legSwing * 0.55, 21, 52, 9, grad(ctx, -w, -30, -w + 20, 20, p.secondary, p.primary), p.outline);
  roundRect(ctx, w - 17, -30 - legSwing * 0.55, 21, 52, 9, grad(ctx, w, -30, w - 20, 20, p.secondary, p.primary), p.outline);
  // Kaki depan + sepatu
  roundRect(ctx, -w * 0.56, 38 + legSwing * 0.6, 24, 46, 9, grad(ctx, -w, 38, 0, 84, p.primary, p.shade), p.outline);
  roundRect(ctx, w * 0.56 - 24, 38 - legSwing * 0.6, 24, 46, 9, grad(ctx, w, 38, 0, 84, p.primary, p.shade), p.outline);
  drawPattern(ctx, p, r, w, time);
}

function drawAstralBody(ctx, p, r, stride, time) {
  const sway = Math.sin(time * 2.4) * 5;
  // Pita eter
  for (let i = 0; i < 3; i++) {
    const a = time * 1.3 + (i * TAU) / 3;
    const x = Math.cos(a) * 58;
    const y = 20 + Math.sin(a) * 16;
    poly(ctx, [[0, -20], [x * 0.6, y * 0.3], [x, y], [x * 0.55, y + 12]], alpha(p.secondary, 0.35), alpha(p.secondary, 0.7), 2);
  }
  // Mantel mengambang
  poly(ctx, [
    [-34 + sway * 0.4, -40], [34 + sway * 0.4, -40], [54, 42], [20, 66 + Math.sin(time * 3) * 5],
    [0, 48], [-20, 66 - Math.sin(time * 3) * 5], [-54, 42],
  ], grad(ctx, 0, -45, 0, 70, alpha(p.primary, 0.95), alpha(p.shade, 0.85)), p.outline, 3.5);
  // Inti bercahaya
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ellipse(ctx, sway * 0.3, -6, 21, 25, grad(ctx, 0, -30, 0, 20, '#ffffff', alpha(p.secondary, 0.8)), alpha(p.secondary, 0.9), 2.5);
  ctx.restore();
  poly(ctx, [[-10, -6], [0, -24], [10, -6], [0, 12]], alpha('#ffffff', 0.9), p.outline, 2);
  // Lengan cahaya
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 44 + sway, 2 + Math.sin(time * 3 + side) * 6, 10, 16, alpha(p.secondary, 0.75), p.outline, 2.5, side * 0.3);
  }
}

function drawElementBody(ctx, p, r, stride, time, isExpo) {
  const w = isExpo ? 58 : 48;
  const pulse = Math.sin(time * 2.8) * 3;
  // Kristal mengambang
  for (let i = 0; i < 4; i++) {
    const a = time * 0.8 + (i * TAU) / 4;
    const x = Math.cos(a) * (w + 22);
    const y = 4 + Math.sin(a) * 22;
    poly(ctx, [[x, y - 10], [x + 8, y], [x, y + 10], [x - 8, y]], alpha(p.secondary, 0.85), p.outline, 2);
  }
  // Basis / kaki unsur
  poly(ctx, [[-w * 0.9, 82], [-w * 0.5, 42], [w * 0.5, 42], [w * 0.9, 82]], grad(ctx, 0, 40, 0, 85, p.shade, p.outline), p.outline, 3);
  // Massa kristal utama
  poly(ctx, [
    [-w * 0.65, -42], [0, -62 - pulse], [w * 0.65, -42], [w, 16], [w * 0.45, 66], [-w * 0.45, 66], [-w, 16],
  ], grad(ctx, -w, -60, w, 70, p.secondary, p.shade), p.outline, 3.5);
  // Facet
  poly(ctx, [[0, -58 - pulse], [w * 0.62, -40], [w * 0.4, 16], [0, 32]], alpha(p.primary, 0.9), p.outline, 2);
  poly(ctx, [[-w * 0.62, -40], [0, -58 - pulse], [0, 32], [-w * 0.4, 16]], alpha('#ffffff', 0.18), null);
  poly(ctx, [[-10, -16], [10, -16], [0, 22]], alpha('#ffffff', 0.75), alpha(p.secondary, 0.9), 2);
  drawPattern(ctx, p, r, w, time);
}

function drawPattern(ctx, p, r, w, time) {
  if (r.pattern === 'stripes') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = alpha(p.secondary, 0.75);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, 2 + i * 14);
      ctx.lineTo(w * 0.45, -4 + i * 14);
      ctx.stroke();
    }
  } else if (r.pattern === 'spots') {
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, (i % 2 ? -1 : 1) * (12 + (i % 3) * 9), -8 + i * 13, 4.5, 4, alpha(p.secondary, 0.85));
    }
  } else if (r.pattern === 'runes') {
    ctx.strokeStyle = alpha('#ffffff', 0.65);
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const y = -10 + i * 17;
      ctx.strokeRect(-12, y, 24, 9);
      ctx.beginPath(); ctx.moveTo(-6, y + 4); ctx.lineTo(6, y + 4); ctx.stroke();
    }
  } else if (r.pattern === 'glow') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = time * 1.5 + i * 1.57;
      ellipse(ctx, Math.cos(a) * w * 0.5, 10 + Math.sin(a) * 20, 4, 4, alpha('#ffffff', 0.8));
    }
    ctx.restore();
  }
}

function drawHead(ctx, p, r, dir, attack, isExpo, time, form) {
  const hw = (isExpo ? 46 : 40) * (form === 'elemen' ? 0.85 : 1);
  const hy = -82;
  const blink = Math.sin(time * 0.9) > 0.985;
  const angry = attack && attack.charge > 0.2;

  poly(ctx, [
    [-hw, hy + 6], [-hw * 0.8, hy - 28], [0, hy - 42], [hw * 0.8, hy - 28], [hw, hy + 6],
    [hw * 0.62, hy + 38], [0, hy + 46], [-hw * 0.62, hy + 38],
  ], grad(ctx, -hw, hy - 42, hw, hy + 46, p.secondary, p.primary), p.outline, 3.5);

  // Pelipis / telinga
  for (const side of [-1, 1]) {
    poly(ctx, [
      [side * hw * 0.62, hy - 24], [side * (hw + 16), hy - 52], [side * (hw + 4), hy - 8],
    ], grad(ctx, 0, hy - 52, 0, hy, p.primary, p.shade), p.outline, 3);
  }

  // Highlight kepala
  poly(ctx, [[-hw * 0.5, hy - 22], [0, hy - 34], [hw * 0.35, hy - 24], [0, hy - 12]], alpha('#ffffff', 0.32), null);

  // Mata (bisa 2 atau 3)
  const eyeX = r.eyes === 3 ? [-20, 0, 20] : [-17, 17];
  for (const x of eyeX) {
    const eh = blink ? 2 : angry ? 8 : 11;
    ellipse(ctx, x, hy + 2, 9.5, eh, '#0a0d18', p.outline, 2);
    if (!blink) {
      ellipse(ctx, x + 2, hy - 1, 4.5, Math.min(6, eh * 0.65), p.eye);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3, hy - 4, 3, 3);
    }
    if (angry) {
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x - 10, hy - 12);
      ctx.lineTo(x + 10, hy - 5);
      ctx.stroke();
    }
  }

  // Mulut / ekspresi
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (angry) {
    ctx.moveTo(-10, hy + 26); ctx.quadraticCurveTo(0, hy + 18, 10, hy + 26);
  } else {
    ctx.moveTo(-8, hy + 22); ctx.quadraticCurveTo(0, hy + 30, 8, hy + 22);
  }
  ctx.stroke();

  if (dir === 'up') {
    // saat menghadap atas, tunjukkan pola belakang kepala
    poly(ctx, [[-hw * 0.5, hy - 10], [0, hy - 30], [hw * 0.5, hy - 10], [0, hy + 20]], alpha(p.shade, 0.9), p.outline, 2.5);
  }
}

function drawCrest(ctx, p, r, isExpo, time) {
  const hy = -82;
  if (r.horns >= 1) {
    for (const side of [-1, 1]) {
      poly(ctx, [
        [side * 18, hy - 34], [side * (30 + r.horns * 5), hy - 76 - (isExpo ? 14 : 0)],
        [side * 36, hy - 28],
      ], grad(ctx, 0, hy - 76, 0, hy - 28, '#ffffff', p.secondary), p.outline, 3);
    }
  }
  if (r.horns >= 3 || r.crest) {
    const pulse = Math.sin(time * 3) * 2;
    poly(ctx, [[0, hy - 92 - pulse], [14, hy - 48], [0, hy - 36], [-14, hy - 48]],
      grad(ctx, 0, hy - 92, 0, hy - 36, '#ffffff', p.secondary), p.outline, 3);
  }
}

function drawEquipment(ctx, species, time, highlightSlot) {
  const p = species.palette;
  const isExpo = species.size === 'expo';
  const w = isExpo ? 54 : 44;
  const hy = -82;
  for (let i = 0; i < species.equipment.length; i++) {
    const eq = species.equipment[i];
    const col = RARITY_META[eq.rarity]?.color || eq.color || '#ffffff';
    const active = highlightSlot === i;
    ctx.save();
    if (active || eq.unique) {
      ctx.shadowColor = col;
      ctx.shadowBlur = (eq.unique ? 22 : 14) + Math.sin(time * 7) * 6;
    }
    if (eq.slot === 'kepala') {
      if (eq.type === 'astral') {
        ctx.globalCompositeOperation = 'lighter';
        ellipse(ctx, 0, hy - 56, isExpo ? 48 : 40, 10, null, col, active ? 4 : 3);
        for (let k = 0; k < 3; k++) {
          const a = time * 1.5 + k * 2.1;
          ellipse(ctx, Math.cos(a) * 44, hy - 56 + Math.sin(a) * 9, 3, 3, '#ffffff');
        }
      } else if (eq.type === 'elemen') {
        poly(ctx, [[0, hy - 78], [16, hy - 44], [0, hy - 34], [-16, hy - 44]],
          grad(ctx, 0, hy - 78, 0, hy - 34, '#ffffff', col), p.outline, 3);
      } else {
        poly(ctx, [[-32, hy - 28], [-22, hy - 52], [0, hy - 42], [22, hy - 52], [32, hy - 28]],
          grad(ctx, 0, hy - 52, 0, hy - 26, col, p.shade), p.outline, 3);
        ellipse(ctx, 0, hy - 36, 6, 6, '#ffffff', col, 2);
      }
    } else if (eq.slot === 'badan') {
      if (eq.type === 'astral') {
        poly(ctx, [[-w * 0.7, -42], [w * 0.7, -42], [w * 0.85, 46], [0, 62], [-w * 0.85, 46]],
          alpha(col, 0.28), col, active ? 4 : 2.5);
      } else if (eq.type === 'elemen') {
        poly(ctx, [[-w * 0.65, -34], [0, -48], [w * 0.65, -34], [w * 0.52, 26], [0, 42], [-w * 0.52, 26]],
          grad(ctx, -w, -48, w, 42, alpha(col, 0.72), alpha(p.shade, 0.85)), col, active ? 4 : 2.5);
      } else {
        poly(ctx, [[-w * 0.62, -36], [w * 0.62, -36], [w * 0.48, 26], [0, 38], [-w * 0.48, 26]],
          grad(ctx, -w, -36, w, 38, alpha(col, 0.8), p.shade), col, active ? 4 : 2.5);
      }
    } else if (eq.slot === 'unik') {
      // Relik ikonik Legendary/Mythic: orbit bercahaya + inti di punggung
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ellipse(ctx, 0, -12, 78, 26, null, alpha(col, 0.85), active ? 4 : 2.5, Math.sin(time * 1.5) * 0.12);
      for (let k = 0; k < 4; k++) {
        const a = time * 1.4 + k * Math.PI / 2;
        const x = Math.cos(a) * 78;
        const y = -12 + Math.sin(a) * 26;
        poly(ctx, [[x - 6, y], [x, y - 7], [x + 6, y], [x, y + 7]], col, '#ffffff', 1.5);
      }
      ellipse(ctx, 0, -20, 12 + Math.sin(time * 4) * 2, 12, alpha(col, 0.75), '#ffffff', 2);
      ctx.restore();
    }
    ctx.restore();
  }
}

export function renderThumbnail(canvas, species, opts = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, opts.dpr || 2);
  const w = opts.width || 96;
  const h = opts.height || 96;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  renderMonsekai(ctx, species, {
    time: (species.id % 17) * 0.21,
    dir: 'down',
    width: w,
    height: h,
    showGear: true,
  }, { scale: 0.92 });
}
