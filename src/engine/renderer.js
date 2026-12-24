// Renderer 2.5D realistis prosedural: volume shading, tekstur bulu/sisik/kristal,
// rim light, bayangan dinamis, ekspresi garang/lucu, serta aura equipment 3 tier tertinggi.
import { SIZE_META, RARITY_META, AURA_META } from '../data/equipment.js';
const TAU = Math.PI * 2;
function poly(ctx, pts, fill, stroke, lw = 3) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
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
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}
function volume(ctx, x, y, rx, ry, p) {
  // Paduan radial highlight kiri-atas + bayangan kanan-bawah untuk kesan 3D.
  const g = ctx.createRadialGradient(x - rx * 0.34, y - ry * 0.42, rx * 0.08, x + rx * 0.1, y + ry * 0.12, Math.max(rx, ry) * 1.15);
  g.addColorStop(0, p.highlight || '#ffffff');
  g.addColorStop(0.28, p.primary);
  g.addColorStop(0.72, p.mid || p.shade);
  g.addColorStop(1, p.shade);
  return g;
}
function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function renderMonsekai(ctx, species, state = {}, opts = {}) {
  const {
    time = 0, dir = 'down', walkPhase = 0, moving = false, attack = null,
    showGear = true, highlightSlot = null, flipX = false,
    offsetX = 0, offsetY = 0, width = 320, height = 320,
  } = state;
  const p = species.palette, r = species.recipe;
  const isExpo = species.size === 'expo';
  const unit = (isExpo ? 1.0 : 0.82) * (opts.scale || 1) * Math.min(width / 260, height / 260);
  const breathe = Math.sin(time * 2.6) * 1.8;
  const stride = moving ? Math.sin(walkPhase) : 0;
  const stepBounce = moving ? Math.abs(Math.sin(walkPhase)) * 5 : 0;
  const hover = species.form === 'astral' ? Math.sin(time * 2.2) * 7 - 14 : 0;
  const lunge = attack ? attack.lunge * 26 : 0;
  const bob = -stepBounce + breathe + hover;
  const squash = moving ? 1 + Math.abs(Math.cos(walkPhase)) * 0.035 : 1 + Math.sin(time * 2.6) * 0.012;
  ctx.save();
  ctx.translate(width / 2 + offsetX + lunge * (dir === 'left' ? -1 : dir === 'right' ? 1 : 0), height * 0.52 + offsetY);
  ctx.scale(unit * (flipX ? -1 : 1), unit);
  // Bayangan kontak lembut + pantulan cahaya unsur
  ellipse(ctx, 0, 92, isExpo ? 76 : 56, 13, 'rgba(3,6,16,0.52)');
  ellipse(ctx, 0, 92, isExpo ? 52 : 38, 7, alpha(p.primary, 0.2));
  ctx.translate(0, bob);
  ctx.scale(squash, 1 / squash);
  if (species.creator) {
    drawCreator(ctx, species, time, attack);
    ctx.restore();
    return;
  }
  drawAura(ctx, p, r, time, attack);
  drawTail(ctx, p, r, time, stride, isExpo);
  if (r.wings || r.silhouette === 'winged' || r.silhouette === 'seraph') drawWings(ctx, p, r, time, attack);
  if (species.form === 'normal') drawHumanoidBody(ctx, p, r, stride, moving, isExpo, time);
  else if (species.form === 'astral') drawAstralBody(ctx, p, r, stride, time);
  else drawElementBody(ctx, p, r, stride, time, isExpo);
  drawHead(ctx, p, r, dir, attack, isExpo, time, species.form);
  drawCrest(ctx, p, r, isExpo, time);
  // Equipment + aura 3 tier tertinggi
  if (showGear && species.equipment) {
    drawEquipment(ctx, species, time, highlightSlot);
  }
  if (attack && attack.impact > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, -20, 4, 0, -20, 105 * attack.impact);
    g.addColorStop(0, alpha('#ffffff', 0.9 * attack.impact));
    g.addColorStop(0.35, alpha(p.secondary, 0.6 * attack.impact));
    g.addColorStop(1, alpha(p.primary, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -20, 105 * attack.impact, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawCreator(ctx, species, time, attack) {
  const isSphere = species.creator === 'sphere';
  const pulse = 1 + Math.sin(time * 1.8) * 0.04;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, -10, 10, 0, -10, 150 * pulse);
  g.addColorStop(0, isSphere ? 'rgba(255,255,255,0.6)' : 'rgba(255,45,80,0.35)');
  g.addColorStop(0.5, isSphere ? 'rgba(180,215,255,0.18)' : 'rgba(90,20,40,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -10, 150 * pulse, 0, TAU); ctx.fill();
  // Cincin konsentris kosmik
  for (let i = 0; i < 3; i++) {
    const rad = 88 + i * 18 + Math.sin(time * 1.2 + i) * 4;
    ellipse(ctx, 0, -8, rad, rad * 0.34, null,
      isSphere ? alpha('#ffffff', 0.35 - i * 0.08) : alpha('#ff3b5c', 0.45 - i * 0.1), 2, Math.sin(time * 0.4 + i) * 0.25);
  }
  ctx.restore();
  if (isSphere) {
    // Bola Putih: bola 3D bercahaya, sorot specular & denyut nadi cahaya
    const r = 62 * pulse;
    const body = ctx.createRadialGradient(-r * 0.35, -10 - r * 0.4, 4, 0, -10, r * 1.05);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, '#f4f8ff');
    body.addColorStop(0.86, '#cddcf2');
    body.addColorStop(1, '#8fa8cc');
    ellipse(ctx, 0, -10, r, r, body, '#ffffff', 2.5);
    ellipse(ctx, -r * 0.32, -10 - r * 0.36, r * 0.22, r * 0.14, 'rgba(255,255,255,0.95)', null, 0, -0.5);
    for (let k = 0; k < 8; k++) {
      const a = time * 0.6 + k * TAU / 8;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ellipse(ctx, Math.cos(a) * 102, -10 + Math.sin(a) * 38, 2.5, 2.5, '#ffffff');
      ctx.restore();
    }
  } else {
    // Kotak Hitam: kubus obsidian isometrik dengan ukiran merah menyala
    const s = 60 * pulse;
    const top = [[0, -10 - s * 1.15], [s * 0.95, -10 - s * 0.62], [0, -10 - s * 0.1], [-s * 0.95, -10 - s * 0.62]];
    const left = [[-s * 0.95, -10 - s * 0.62], [0, -10 - s * 0.1], [0, -10 + s * 0.98], [-s * 0.95, -10 + s * 0.45]];
    const right = [[0, -10 - s * 0.1], [s * 0.95, -10 - s * 0.62], [s * 0.95, -10 + s * 0.45], [0, -10 + s * 0.98]];
    poly(ctx, top, grad(ctx, -s, -10 - s, s, -10, '#2a2a38', '#0d0d14'), '#ff3b5c', 2);
    poly(ctx, left, grad(ctx, -s, -10 - s, 0, -10 + s, '#1d1d28', '#050509'), '#ff3b5c', 2);
    poly(ctx, right, grad(ctx, 0, -10 - s, s, -10 + s, '#101018', '#030307'), '#ff3b5c', 2);
    ctx.save();
    ctx.shadowColor = '#ff3b5c'; ctx.shadowBlur = 12 + (attack ? 12 : 0);
    ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -10 - s * 0.36); ctx.lineTo(0, -10 - s * 0.12); ctx.lineTo(s * 0.45, -10 - s * 0.36);
    ctx.moveTo(-s * 0.5, -10 - s * 0.1); ctx.lineTo(-s * 0.5, -10 + s * 0.2);
    ctx.moveTo(s * 0.5, -10 - s * 0.1); ctx.lineTo(s * 0.5, -10 + s * 0.2);
    ctx.stroke();
    ctx.restore();
  }
}
function drawAura(ctx, p, r, time, attack) {
  if (r.aura === 'none' && !r.glow) return;
  const pulse = 1 + Math.sin(time * 3.2) * 0.07 + (attack ? attack.charge * 0.35 : 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, -14, 8, 0, -14, 110 * pulse);
  g.addColorStop(0, alpha(p.secondary, 0.28));
  g.addColorStop(0.55, alpha(p.primary, 0.12));
  g.addColorStop(1, alpha(p.primary, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -14, 110 * pulse, 0, TAU); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = time * (0.9 + i * 0.1) + (i * TAU) / 8;
    const rad = 66 + Math.sin(time * 2 + i) * 9;
    const x = Math.cos(a) * rad, y = -18 + Math.sin(a) * rad * 0.55;
    const s = 1.8 + (i % 3);
    ctx.fillStyle = alpha(i % 2 ? p.secondary : '#ffffff', 0.75);
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawTail(ctx, p, r, time, stride, isExpo) {
  if (!r.tail) return;
  const sway = Math.sin(time * 3 + stride * 0.8) * 10;
  const len = (isExpo ? 78 : 62) + r.tail * 8;
  const base = grad(ctx, -20, 20, -len - 20, -30, p.primary, p.shade);
  ctx.save();
  ctx.translate(-42, 22);
  if (r.tail === 1) {
    poly(ctx, [[0, 8], [-len * 0.55, -4], [-len, -36 + sway], [-len * 0.72, 14], [-len * 0.35, 26]], base, p.outline, 3);
    poly(ctx, [[-len * 0.35, 2], [-len * 0.78, -20 + sway * 0.7], [-len * 0.6, 10]], alpha(p.highlight, 0.45), null);
  } else if (r.tail === 2) {
    poly(ctx, [[0, 10], [-len * 0.6, -16], [-len, -48 + sway], [-len * 0.55, 4]], base, p.outline, 3);
    poly(ctx, [[0, 14], [-len * 0.5, 22], [-len * 0.85, 44 + sway * 0.6], [-len * 0.4, 30]], grad(ctx, 0, 10, -len, 40, p.shade, p.primary), p.outline, 3);
  } else {
    for (let i = 0; i < 3; i++) {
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
    poly(ctx, [[0, 0], [34, -42 - flap], [74, -28 - flap * 1.4], [58, 4], [24, 18]],
      grad(ctx, 0, -40, 70, 20, alpha(p.highlight, 0.92), alpha(p.shade, 0.8)), p.outline, 3);
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = alpha(p.outline, 0.45); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(8 + k * 6, 4); ctx.lineTo(36 + k * 8, -30 - flap + k * 7); ctx.stroke();
    }
    ctx.restore();
  }
  if (r.aura === 'astral' || r.silhouette === 'seraph') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ellipse(ctx, 0, -68, 44, 9, alpha(p.secondary, 0.22), alpha(p.secondary, 0.8), 3);
    ctx.restore();
  }
}
function drawHumanoidBody(ctx, p, r, stride, moving, isExpo, time) {
  const w = isExpo ? 54 : 44;
  const legSwing = moving ? Math.sin(stride) * 12 : Math.sin(time * 2.6) * 1.5;
  const limb = (x, y, ww, hh) => roundRect(ctx, x, y, ww, hh, 9,
    grad(ctx, x, y, x + ww, y + hh, p.mid, p.shade), p.outline, 2.5);
  limb(-w * 0.62, 34 + legSwing * 0.5, 22, 52);
  limb(w * 0.62 - 22, 34 - legSwing * 0.5, 22, 52);
  limb(-w - 6, -34 - legSwing * 0.6, 20, 56);
  limb(w - 14, -34 + legSwing * 0.6, 20, 56);
  // Torso volumetrik
  const torso = [[-w * 0.7, -48], [w * 0.7, -48], [w, 20], [w * 0.55, 62], [-w * 0.55, 62], [-w, 20]];
  poly(ctx, torso, volume(ctx, 0, 4, w, 56, p), p.outline, 3.5);
  poly(ctx, [[-w * 0.42, -36], [w * 0.42, -36], [w * 0.28, 18], [-w * 0.28, 18]], grad(ctx, 0, -36, 0, 18, alpha(p.secondary, 0.95), alpha(p.shade, 0.9)), p.outline, 2.5);
  poly(ctx, [[-w * 0.2, -24], [w * 0.2, -24], [0, 8]], alpha('#ffffff', 0.35), null);
  // Rim light tepi kanan
  ctx.strokeStyle = alpha(p.highlight, 0.55); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(w * 0.7, -45); ctx.lineTo(w * 0.96, 18); ctx.lineTo(w * 0.53, 59); ctx.stroke();
  roundRect(ctx, -w - 4, -30 + legSwing * 0.55, 21, 52, 9, grad(ctx, -w, -30, -w + 20, 20, p.highlight, p.primary), p.outline);
  roundRect(ctx, w - 17, -30 - legSwing * 0.55, 21, 52, 9, grad(ctx, w, -30, w - 20, 20, p.highlight, p.mid), p.outline);
  roundRect(ctx, -w * 0.56, 38 + legSwing * 0.6, 24, 46, 9, grad(ctx, -w, 38, 0, 84, p.primary, p.shade), p.outline);
  roundRect(ctx, w * 0.56 - 24, 38 - legSwing * 0.6, 24, 46, 9, grad(ctx, w, 38, 0, 84, p.mid, p.shade), p.outline);
  drawPattern(ctx, p, r, w, time);
}
function drawAstralBody(ctx, p, r, stride, time) {
  const sway = Math.sin(time * 2.4) * 5;
  for (let i = 0; i < 3; i++) {
    const a = time * 1.3 + (i * TAU) / 3;
    const x = Math.cos(a) * 58, y = 20 + Math.sin(a) * 16;
    poly(ctx, [[0, -20], [x * 0.6, y * 0.3], [x, y], [x * 0.55, y + 12]], alpha(p.secondary, 0.32), alpha(p.highlight, 0.6), 2);
  }
  poly(ctx, [
    [-34 + sway * 0.4, -40], [34 + sway * 0.4, -40], [54, 42],
    [20, 66 + Math.sin(time * 3) * 5], [0, 48], [-20, 66 - Math.sin(time * 3) * 5], [-54, 42],
  ], grad(ctx, -50, -45, 50, 70, alpha(p.highlight, 0.95), alpha(p.shade, 0.82)), p.outline, 3.5);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ellipse(ctx, sway * 0.3, -6, 22, 26, volume(ctx, 0, -6, 22, 26, p), alpha(p.secondary, 0.9), 2.5);
  ctx.restore();
  poly(ctx, [[-10, -6], [0, -24], [10, -6], [0, 12]], alpha('#ffffff', 0.92), p.outline, 2);
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 44 + sway, 2 + Math.sin(time * 3 + side) * 6, 10, 16,
      grad(ctx, side * 40, -12, side * 48, 18, alpha(p.highlight, 0.85), alpha(p.primary, 0.5)), p.outline, 2.5, side * 0.3);
  }
}
function drawElementBody(ctx, p, r, stride, time, isExpo) {
  const w = isExpo ? 58 : 48;
  const pulse = Math.sin(time * 2.8) * 3;
  for (let i = 0; i < 4; i++) {
    const a = time * 0.8 + (i * TAU) / 4;
    const x = Math.cos(a) * (w + 22), y = 4 + Math.sin(a) * 22;
    poly(ctx, [[x, y - 10], [x + 8, y], [x, y + 10], [x - 8, y]], alpha(p.highlight, 0.85), p.outline, 2);
  }
  poly(ctx, [[-w * 0.9, 82], [-w * 0.5, 42], [w * 0.5, 42], [w * 0.9, 82]], grad(ctx, 0, 40, 0, 85, p.shade, p.outline), p.outline, 3);
  poly(ctx, [[-w * 0.65, -42], [0, -62 - pulse], [w * 0.65, -42], [w, 16], [w * 0.45, 66], [-w * 0.45, 66], [-w, 16]],
    volume(ctx, 0, 4, w * 0.9, 64, p), p.outline, 3.5);
  poly(ctx, [[0, -58 - pulse], [w * 0.62, -40], [w * 0.4, 16], [0, 32]], alpha(p.secondary, 0.8), p.outline, 2);
  poly(ctx, [[-w * 0.62, -40], [0, -58 - pulse], [0, 32], [-w * 0.4, 16]], alpha('#ffffff', 0.24), null);
  poly(ctx, [[-10, -16], [10, -16], [0, 22]], alpha('#ffffff', 0.8), alpha(p.secondary, 0.9), 2);
  drawPattern(ctx, p, r, w, time);
}
// Tekstur permukaan: bulu halus / sisik bertumpuk / lempengan kitin / ukiran.
function drawPattern(ctx, p, r, w, time) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 6, w * 0.72, 50, 0, 0, TAU);
  ctx.clip();
  if (r.coats === 'fur' || r.pattern === 'fur' || r.pattern === 'stripes') {
    ctx.strokeStyle = alpha(p.highlight, 0.34); ctx.lineWidth = 1.4;
    for (let y = -32; y < 50; y += 7) {
      for (let x = -w * 0.7; x < w * 0.7; x += 11) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y + 7); ctx.stroke();
      }
    }
  } else if (r.coats === 'scale' || r.pattern === 'scales') {
    ctx.strokeStyle = alpha(p.outline, 0.32); ctx.lineWidth = 1.2;
    for (let y = -28; y < 48; y += 9) {
      for (let x = -w * 0.7; x < w * 0.7; x += 13) {
        const ox = x + ((y / 9) % 2) * 6;
        ctx.beginPath(); ctx.arc(ox, y, 6, 0.15, Math.PI - 0.15); ctx.stroke();
      }
    }
  } else if (r.coats === 'plate' || r.pattern === 'plates') {
    ctx.strokeStyle = alpha(p.outline, 0.4); ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-w * 0.6, -12 + i * 20); ctx.lineTo(w * 0.6, -16 + i * 20); ctx.stroke();
    }
  }
  ctx.restore();
  if (r.pattern === 'spots') {
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, (i % 2 ? -1 : 1) * (12 + (i % 3) * 9), -8 + i * 13, 4.5, 4, alpha(p.secondary, 0.8));
    }
  } else if (r.pattern === 'runes') {
    ctx.strokeStyle = alpha('#ffffff', 0.6); ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const y = -10 + i * 17;
      ctx.strokeRect(-12, y, 24, 9);
      ctx.beginPath(); ctx.moveTo(-6, y + 4); ctx.lineTo(6, y + 4); ctx.stroke();
    }
  } else if (r.pattern === 'glow' || r.pattern === 'crystal') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = time * 1.5 + i * 1.57;
      ellipse(ctx, Math.cos(a) * w * 0.5, 10 + Math.sin(a) * 20, 3, 3, alpha('#ffffff', 0.85));
    }
    ctx.restore();
  }
}
function drawHead(ctx, p, r, dir, attack, isExpo, time, form) {
  const cute = r.temperament === 'cute' || r.temperament === 'playful';
  const hw = (isExpo ? 46 : 40) * (form === 'elemen' ? 0.85 : 1) * (cute ? 1.06 : 1);
  const hy = -82;
  const blink = Math.sin(time * 0.9) > 0.985;
  const angry = !cute && (attack && attack.charge > 0.2 || r.temperament === 'fierce');
  poly(ctx, [
    [-hw, hy + 6], [-hw * 0.8, hy - 28], [0, hy - 42], [hw * 0.8, hy - 28], [hw, hy + 6],
    [hw * 0.62, hy + 38], [0, hy + 46], [-hw * 0.62, hy + 38],
  ], volume(ctx, 0, hy + 2, hw, 44, p), p.outline, 3.5);
  for (const side of [-1, 1]) {
    poly(ctx, [[side * hw * 0.62, hy - 24], [side * (hw + 16), hy - (cute ? 42 : 52)], [side * (hw + 4), hy - 8]],
      grad(ctx, 0, hy - 52, 0, hy, p.highlight, p.shade), p.outline, 3);
  }
  // Rim light di sisi kanan kepala
  ctx.strokeStyle = alpha(p.highlight, 0.6); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(hw * 0.78, hy - 26); ctx.lineTo(hw * 0.96, hy + 6); ctx.lineTo(hw * 0.6, hy + 36); ctx.stroke();
  const eyeX = r.eyes === 3 ? [-20, 0, 20] : (cute ? [-18, 18] : [-17, 17]);
  for (const x of eyeX) {
    const eh = blink ? 2 : cute ? 13 : angry ? 7 : 10;
    const ew = cute ? 11 : 9.5;
    ellipse(ctx, x, hy + 2, ew, eh, '#0a0d18', p.outline, 2);
    if (!blink) {
      ellipse(ctx, x + 2, hy - 1, cute ? 6 : 4.2, Math.min(eh * 0.68, cute ? 9 : 6), p.eye);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2.5, hy - (cute ? 7 : 4), cute ? 4 : 3, cute ? 4 : 3);
      if (cute) ctx.fillRect(x - 4, hy + 5, 3, 2);
    }
    if (angry && !blink) {
      ctx.strokeStyle = p.outline; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 11, hy - 12); ctx.lineTo(x + 11, hy - 4); ctx.stroke();
    }
  }
  if (cute) {
    for (const s of [-1, 1]) ellipse(ctx, s * 30, hy + 16, 7, 4, alpha('#ff9db6', 0.45));
  }
  ctx.strokeStyle = p.outline; ctx.lineWidth = 3;
  ctx.beginPath();
  if (angry) { ctx.moveTo(-11, hy + 26); ctx.quadraticCurveTo(0, hy + 18, 11, hy + 26); }
  else if (cute) { ctx.moveTo(-8, hy + 22); ctx.quadraticCurveTo(0, hy + 31, 8, hy + 22); }
  else { ctx.moveTo(-8, hy + 23); ctx.lineTo(8, hy + 23); }
  ctx.stroke();
  if (angry) {
    poly(ctx, [[-8, hy + 24], [-5, hy + 30], [-2, hy + 24]], '#ffffff');
    poly(ctx, [[2, hy + 24], [5, hy + 30], [8, hy + 24]], '#ffffff');
  }
  if (dir === 'up') {
    poly(ctx, [[-hw * 0.5, hy - 10], [0, hy - 30], [hw * 0.5, hy - 10], [0, hy + 20]], alpha(p.shade, 0.9), p.outline, 2.5);
  }
}
function drawCrest(ctx, p, r, isExpo, time) {
  const hy = -82;
  if (r.horns >= 1) {
    for (const side of [-1, 1]) {
      poly(ctx, [[side * 18, hy - 34], [side * (30 + r.horns * 5), hy - 76 - (isExpo ? 14 : 0)], [side * 36, hy - 28]],
        grad(ctx, 0, hy - 76, 0, hy - 28, '#ffffff', p.secondary), p.outline, 3);
    }
  }
  if (r.horns >= 3 || r.crest) {
    const pulse = Math.sin(time * 3) * 2;
    poly(ctx, [[0, hy - 92 - pulse], [14, hy - 48], [0, hy - 36], [-14, hy - 48]],
      grad(ctx, 0, hy - 92, 0, hy - 36, '#ffffff', p.secondary), p.outline, 3);
  }
}
// Aura khas 3 tier tertinggi equipment (Epik / Legendaris / Mitos).
function drawRarityAura(ctx, aura, col, time, radius = 80) {
  const meta = AURA_META[aura];
  if (!meta) return;
  const c = meta.color;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (aura === 'arcane') {
    ellipse(ctx, 0, -12, radius, radius * 0.38, null, alpha(c, 0.6), 2.5, Math.sin(time) * 0.2);
    for (let k = 0; k < 6; k++) {
      const a = time * 1.8 + k * TAU / 6;
      ellipse(ctx, Math.cos(a) * radius, -12 + Math.sin(a) * radius * 0.38, 3, 3, c);
    }
  } else if (aura === 'solar') {
    const g = ctx.createRadialGradient(0, -12, 4, 0, -12, radius * 1.35);
    g.addColorStop(0, alpha(c, 0.42)); g.addColorStop(1, alpha(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -12, radius * 1.35, 0, TAU); ctx.fill();
    ellipse(ctx, 0, -12, radius * 1.05, radius * 0.4, null, alpha(c, 0.8), 3, Math.sin(time * 0.8) * 0.15);
    for (let k = 0; k < 8; k++) {
      const a = time * 1.2 + k * TAU / 8;
      ctx.fillStyle = '#fff4c8'; ctx.fillRect(Math.cos(a) * radius - 2, -12 + Math.sin(a) * radius * 0.4 - 2, 4, 4);
    }
  } else if (aura === 'primordial') {
    for (let ring = 0; ring < 2; ring++) {
      ellipse(ctx, 0, -12, radius * (0.95 + ring * 0.25), radius * (0.35 + ring * 0.12),
        null, alpha(ring ? '#ff5d8f' : '#8be9ff', 0.75), 2.5, Math.sin(time * (1 + ring * 0.5)) * 0.35);
    }
    for (let k = 0; k < 6; k++) {
      const a = -time * 1.6 + k * TAU / 6;
      const x = Math.cos(a) * radius * 1.2, y = -12 + Math.sin(a) * radius * 0.48;
      poly(ctx, [[x, y - 5], [x + 4, y], [x, y + 5], [x - 4, y]], k % 2 ? '#ff9ed2' : '#a6f4ff', '#ffffff', 1);
    }
  }
  ctx.restore(); void col;
}
function drawEquipment(ctx, species, time, highlightSlot) {
  const p = species.palette, isExpo = species.size === 'expo', w = isExpo ? 54 : 44, hy = -82;
  let topAura = null;
  for (let i = 0; i < species.equipment.length; i++) {
    const eq = species.equipment[i];
    const col = RARITY_META[eq.rarity]?.color || eq.color || '#ffffff';
    const active = highlightSlot === i;
    if (eq.aura && (!topAura || (RARITY_META[eq.rarity]?.rank || 0) > topAura.rank)) {
      topAura = { aura: eq.aura, rank: RARITY_META[eq.rarity]?.rank || 0, col };
    }
    ctx.save();
    if (active || eq.unique || eq.aura) {
      ctx.shadowColor = eq.aura ? AURA_META[eq.aura].color : col;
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
          grad(ctx, -32, hy - 52, 32, hy - 26, p.highlight, col), p.outline, 3);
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
          grad(ctx, -w, -36, w, 38, alpha(p.highlight, 0.85), alpha(p.shade, 0.92)), col, active ? 4 : 2.5);
      }
    } else if (eq.slot === 'unik') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ellipse(ctx, 0, -12, 78, 26, null, alpha(col, 0.85), active ? 4 : 2.5, Math.sin(time * 1.5) * 0.12);
      for (let k = 0; k < 4; k++) {
        const a = time * 1.4 + k * Math.PI / 2;
        const x = Math.cos(a) * 78, y = -12 + Math.sin(a) * 26;
        poly(ctx, [[x - 6, y], [x, y - 7], [x + 6, y], [x, y + 7]], col, '#ffffff', 1.5);
      }
      ellipse(ctx, 0, -20, 12 + Math.sin(time * 4) * 2, 12, alpha(col, 0.75), '#ffffff', 2);
      ctx.restore();
    }
    ctx.restore();
  }
  if (topAura) drawRarityAura(ctx, topAura.aura, topAura.col, time);
}
export function renderThumbnail(canvas, species, opts = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, opts.dpr || 2);
  const w = opts.width || 96, h = opts.height || 96;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  renderMonsekai(ctx, species, {
    time: (species.id % 17) * 0.21, dir: 'down', width: w, height: h, showGear: true,
  }, { scale: 0.92 });
}
