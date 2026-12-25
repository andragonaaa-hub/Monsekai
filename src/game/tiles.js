// Tile 32px bergaya 2.5D realistis: gradasi cahaya matahari, bayangan lembut,
// tekstur alam (rumput, tanah, air, kanopi pohon, batu, kayu, genteng).
export const TS = 32;

export const TILE = {
  '.': { name: 'Rumput', walk: true },
  ',': { name: 'Jalan Tanah', walk: true },
  '"': { name: 'Rumput Tinggi', walk: true, grass: true },
  '~': { name: 'Air', walk: false, water: true },
  T: { name: 'Pohon', walk: false, overhead: true },
  '#': { name: 'Dinding', walk: false },
  R: { name: 'Atap', walk: false, overhead: true },
  f: { name: 'Lantai Kayu', walk: true, indoor: true },
  d: { name: 'Pintu', walk: true, door: true },
  s: { name: 'Papan Petunjuk', walk: false, interact: true },
  o: { name: 'Batu', walk: false },
  w: { name: 'Bunga', walk: true },
  b: { name: 'Semak', walk: false },
  C: { name: 'Altar Pencipta', walk: false, interact: true },
  G: { name: 'Gerbang Area', walk: true, portal: true },
  L: { name: 'Lentera', walk: false, interact: true },
  c: { name: 'Karpet', walk: true, indoor: true },
  p: { name: 'Perabot', walk: false, indoor: true },
};

export function tileInfo(ch) { return TILE[ch] || TILE['.']; }

function hash(x, y, s = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
function grad(ctx, x, y, w, h, top, bottom) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  rect(ctx, x, y, w, h, g);
}
function shadow(ctx, cx, cy, rx, ry, alpha = 0.32) {
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
  g.addColorStop(0, `rgba(6,18,10,${alpha})`);
  g.addColorStop(1, 'rgba(6,18,10,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawTile(ctx, ch, x, y, time = 0) {
  const px = x * TS, py = y * TS;
  const n = hash(x, y);
  const tone = smooth(x * 0.25, y * 0.25, 7);
  switch (ch) {
    case '.': {
      // Padang rumput dengan cahaya matahari dari kiri-atas & variasi mulus
      const g = ctx.createLinearGradient(px, py, px + TS, py + TS);
      g.addColorStop(0, tone > 0.5 ? '#4d8f56' : '#43844f');
      g.addColorStop(0.55, '#377346');
      g.addColorStop(1, '#2c5e3c');
      rect(ctx, px, py, TS, TS, g);
      rect(ctx, px, py, TS, 1.5, 'rgba(210,250,180,0.13)');
      rect(ctx, px, py, 1.5, TS, 'rgba(210,250,180,0.09)');
      for (let i = 0; i < 9; i++) {
        const gx = px + 2 + hash(x, y, 11 + i) * 27;
        const gy = py + 3 + hash(x, y, 31 + i) * 26;
        const h = 2 + hash(x, y, 51 + i) * 4;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(158,215,126,0.45)' : 'rgba(26,76,42,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(gx, gy + h); ctx.lineTo(gx + (i % 2 ? 1.5 : -1), gy); ctx.stroke();
      }
      if (n > 0.86) {
        ctx.fillStyle = 'rgba(190,196,180,0.42)';
        ctx.beginPath(); ctx.ellipse(px + 8 + n * 12, py + 20, 2.5, 1.5, 0.3, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'w': {
      drawTile(ctx, '.', x, y, time);
      const cx = px + 16, cy = py + 16;
      shadow(ctx, cx, cy + 4, 11, 5, 0.2);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + n * 3;
        const fx = cx + Math.cos(a) * 5, fy = cy + Math.sin(a) * 5;
        const pg = ctx.createRadialGradient(fx - 1, fy - 1, 0.5, fx, fy, 3.4);
        pg.addColorStop(0, i % 2 ? '#fff1a8' : '#ffd0e0');
        pg.addColorStop(1, i % 2 ? '#f0a63a' : '#e65c8f');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff8cf'; ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case ',': {
      // Jalan tanah padat: gradasi, kerikil, bayangan tepi
      const g = ctx.createLinearGradient(px, py, px + TS, py + TS);
      g.addColorStop(0, '#cba77a'); g.addColorStop(0.55, '#b48c60'); g.addColorStop(1, '#9a724b');
      rect(ctx, px, py, TS, TS, g);
      rect(ctx, px, py, TS, 2, 'rgba(255,240,205,0.24)');
      rect(ctx, px, py + TS - 3, TS, 3, 'rgba(62,40,22,0.22)');
      for (let i = 0; i < 8; i++) {
        const rx = px + 2 + hash(x, y, 71 + i) * 27;
        const ry = py + 3 + hash(x, y, 91 + i) * 25;
        const s = 1 + hash(x, y, 111 + i) * 2.5;
        ctx.fillStyle = i % 2 ? 'rgba(90,62,38,0.38)' : 'rgba(236,210,170,0.36)';
        ctx.beginPath(); ctx.ellipse(rx, ry, s, s * 0.65, 0.3, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case '"': {
      // Rumput tinggi: kontras kuning-hijau agar mudah dibedakan dari rumput biasa
      const g = ctx.createLinearGradient(px, py, px, py + TS);
      g.addColorStop(0, '#6f9440'); g.addColorStop(1, '#446d2d');
      rect(ctx, px, py, TS, TS, g);
      rect(ctx, px, py, TS, 2, 'rgba(240,255,180,0.18)');
      const sway = Math.sin(time * 2.1 + x * 0.7 + y * 0.4) * 2;
      for (let i = 0; i < 9; i++) {
        const bx = px + 2 + i * 3.3;
        const h = 13 + hash(x, y, 20 + i) * 13;
        const tip = bx + sway * (0.35 + (i % 3) * 0.15);
        const bg = ctx.createLinearGradient(bx, py + TS, tip, py + TS - h);
        bg.addColorStop(0, '#355c22');
        bg.addColorStop(0.55, i % 2 ? '#86c243' : '#6faf38');
        bg.addColorStop(1, '#dff07a');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(bx - 2.5, py + TS); ctx.quadraticCurveTo(tip - 1, py + TS - h * 0.55, tip, py + TS - h);
        ctx.quadraticCurveTo(tip + 1.5, py + TS - h * 0.5, bx + 2.5, py + TS); ctx.fill();
      }
      rect(ctx, px, py + TS - 3, TS, 3, 'rgba(30,44,12,0.28)');
      break;
    }
    case '~': {
      const wave = Math.sin(time * 2.2 + x * 0.45 + y * 0.35) * 1.8;
      const g = ctx.createLinearGradient(px, py, px + TS, py + TS);
      g.addColorStop(0, '#3a9bd4'); g.addColorStop(0.5, '#277cb8'); g.addColorStop(1, '#1b5f98');
      rect(ctx, px, py, TS, TS, g);
      ctx.strokeStyle = 'rgba(190,238,255,0.42)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px, py + 9 + wave);
      ctx.quadraticCurveTo(px + 10, py + 6 + wave, px + 20, py + 9 + wave);
      ctx.quadraticCurveTo(px + 27, py + 11 + wave, px + TS, py + 8 + wave); ctx.stroke();
      ctx.strokeStyle = 'rgba(160,225,255,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px + 4, py + 21 - wave); ctx.quadraticCurveTo(px + 14, py + 18 - wave, px + 24, py + 21 - wave); ctx.stroke();
      rect(ctx, px, py + TS - 3, TS, 3, 'rgba(10,42,80,0.28)');
      break;
    }
    case 'T': {
      drawTile(ctx, '.', x, y, time);
      shadow(ctx, px + 17, py + 27, 15, 6, 0.42);
      // Batang kayu dengan serat & sisi gelap
      const trunk = ctx.createLinearGradient(px + 12, 0, px + 20, 0);
      trunk.addColorStop(0, '#8b623e'); trunk.addColorStop(0.55, '#694627'); trunk.addColorStop(1, '#3d2717');
      rect(ctx, px + 13, py + 14, 6, 15, trunk);
      rect(ctx, px + 14, py + 16, 1, 11, 'rgba(220,180,130,0.25)');
      // Kanopi berlapis: 4 kelompok daun dengan volume & cahaya
      const lobes = [[12, 12, 11], [21, 11, 10], [16, 7, 11], [16, 16, 10]];
      for (let k = 0; k < lobes.length; k++) {
        const [lx, ly, r] = lobes[k];
        const cg = ctx.createRadialGradient(px + lx - r * 0.35, py + ly - r * 0.4, 1, px + lx, py + ly, r);
        cg.addColorStop(0, k === 2 ? '#7ec96e' : '#55ab5b');
        cg.addColorStop(0.55, '#2f7d45');
        cg.addColorStop(1, '#174b2b');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(px + lx, py + ly, r, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 7; i++) {
        const lx = px + 7 + hash(x, y, 130 + i) * 18;
        const ly = py + 3 + hash(x, y, 150 + i) * 16;
        ctx.fillStyle = i % 2 ? 'rgba(186,240,145,0.28)' : 'rgba(12,52,28,0.28)';
        ctx.beginPath(); ctx.ellipse(lx, ly, 3, 2, 0.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'b': {
      drawTile(ctx, '.', x, y, time);
      shadow(ctx, px + 16, py + 25, 13, 4, 0.3);
      for (const [bx, by, r, c] of [[10, 18, 9, '#1f6439'], [22, 17, 9, '#256f3f'], [15, 13, 8, '#3e9955']]) {
        const bg = ctx.createRadialGradient(px + bx - 3, py + by - 3, 1, px + bx, py + by, r);
        bg.addColorStop(0, '#72c46b'); bg.addColorStop(0.55, c); bg.addColorStop(1, '#144428');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(px + bx, py + by, r, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'o': {
      drawTile(ctx, '.', x, y, time);
      shadow(ctx, px + 17, py + 24, 14, 5, 0.32);
      const g = ctx.createRadialGradient(px + 12, py + 12, 2, px + 17, py + 19, 15);
      g.addColorStop(0, '#d9e0e4'); g.addColorStop(0.55, '#98a4ad'); g.addColorStop(1, '#535f6b');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(px + 16, py + 18, 13, 10, 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(42,52,62,0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(230,240,245,0.3)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px + 9, py + 15); ctx.lineTo(px + 17, py + 12); ctx.stroke();
      break;
    }
    case '#': {
      grad(ctx, px, py, TS, TS, '#b28a6a', '#785840');
      for (let r = 0; r < 3; r++) {
        const oy = py + r * 11;
        const bg = ctx.createLinearGradient(px, oy, px, oy + 10);
        bg.addColorStop(0, r % 2 ? '#c19a78' : '#b68d6c');
        bg.addColorStop(1, '#8d684d');
        rect(ctx, px, oy, TS, 10, bg);
        rect(ctx, px, oy + 9, TS, 2, 'rgba(62,40,26,0.55)');
        rect(ctx, px, oy, TS, 1, 'rgba(255,230,200,0.22)');
        const off = r % 2 ? 8 : 0;
        for (let c = 0; c < 3; c++) {
          rect(ctx, px + off + c * 16, oy, 1.8, 10, 'rgba(62,40,26,0.5)');
          rect(ctx, px + off + c * 16 + 2, oy, 1, 10, 'rgba(255,225,190,0.14)');
        }
      }
      break;
    }
    case 'R': {
      const g = ctx.createLinearGradient(px, py, px, py + TS);
      g.addColorStop(0, '#d35c55'); g.addColorStop(0.5, '#b24144'); g.addColorStop(1, '#7d2833');
      rect(ctx, px, py, TS, TS, g);
      for (let r = 0; r < 3; r++) {
        const oy = py + r * 11;
        for (let c = 0; c < 3; c++) {
          const ox = px + c * 11 + (r % 2 ? 5 : 0);
          const sg = ctx.createLinearGradient(ox, oy, ox, oy + 10);
          sg.addColorStop(0, 'rgba(255,196,170,0.28)');
          sg.addColorStop(1, 'rgba(52,12,20,0.28)');
          rect(ctx, ox, oy, 10, 10, sg);
          ctx.strokeStyle = 'rgba(56,16,24,0.45)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(ox + 5, oy + 10, 5, Math.PI, 0); ctx.stroke();
        }
        rect(ctx, px, oy + 10, TS, 1.5, 'rgba(44,10,18,0.5)');
      }
      rect(ctx, px, py, TS, 2.5, 'rgba(255,220,190,0.35)');
      break;
    }
    case 'f': {
      grad(ctx, px, py, px + TS, py + TS, '#d2a774', '#b08355');
      for (let i = 0; i < 3; i++) {
        const ox = px + i * 11;
        rect(ctx, ox, py, 1.6, TS, 'rgba(92,60,34,0.5)');
        rect(ctx, ox + 2, py, 1, TS, 'rgba(255,226,180,0.16)');
      }
      rect(ctx, px, py + 15, TS, 1.4, 'rgba(80,52,28,0.28)');
      for (let i = 0; i < 3; i++) {
        const gy = py + 4 + hash(x, y, 190 + i) * 24;
        ctx.strokeStyle = 'rgba(94,62,36,0.24)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(px + 2, gy); ctx.lineTo(px + 30, gy + 1); ctx.stroke();
      }
      break;
    }
    case 'c': {
      rect(ctx, px, py, TS, TS, '#6f2439');
      const g = ctx.createLinearGradient(px + 3, py + 3, px + TS - 3, py + TS - 3);
      g.addColorStop(0, '#c2516b'); g.addColorStop(0.5, '#a63b55'); g.addColorStop(1, '#852b43');
      rect(ctx, px + 3, py + 3, TS - 6, TS - 6, g);
      rect(ctx, px + 7, py + 7, TS - 14, TS - 14, 'rgba(255,214,150,0.14)');
      ctx.strokeStyle = 'rgba(255,214,150,0.45)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 6, py + 6, TS - 12, TS - 12);
      break;
    }
    case 'd': {
      drawTile(ctx, 'f', x, y, time);
      shadow(ctx, px + 16, py + 28, 13, 4, 0.35);
      const g = ctx.createLinearGradient(px + 5, 0, px + 27, 0);
      g.addColorStop(0, '#8a5936'); g.addColorStop(0.6, '#603b23'); g.addColorStop(1, '#3d2415');
      rect(ctx, px + 5, py + 2, 22, 30, '#3d2415');
      rect(ctx, px + 7, py + 3, 18, 28, g);
      rect(ctx, px + 10, py + 6, 12, 9, 'rgba(30,18,10,0.22)');
      rect(ctx, px + 10, py + 18, 12, 9, 'rgba(30,18,10,0.22)');
      rect(ctx, px + 7, py + 3, 18, 2, 'rgba(255,220,170,0.25)');
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(px + 21, py + 18, 2.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 's': {
      drawTile(ctx, '.', x, y, time);
      shadow(ctx, px + 16, py + 27, 13, 4, 0.28);
      rect(ctx, px + 11, py + 16, 4, 12, '#5c3a22');
      const g = ctx.createLinearGradient(px + 4, py + 5, px + 28, py + 19);
      g.addColorStop(0, '#d8ab75'); g.addColorStop(1, '#a47848');
      rect(ctx, px + 4, py + 5, 24, 14, g);
      rect(ctx, px + 4, py + 5, 24, 2, 'rgba(255,235,200,0.4)');
      rect(ctx, px + 7, py + 9, 15, 1.8, '#5c3a22');
      rect(ctx, px + 7, py + 13, 11, 1.8, '#5c3a22');
      break;
    }
    case 'L': {
      drawTile(ctx, ',', x, y, time);
      shadow(ctx, px + 16, py + 28, 8, 3, 0.3);
      const pole = ctx.createLinearGradient(px + 12, 0, px + 20, 0);
      pole.addColorStop(0, '#596575'); pole.addColorStop(1, '#252d38');
      rect(ctx, px + 13, py + 11, 6, 18, pole);
      const glow = ctx.createRadialGradient(px + 16, py + 9, 1, px + 16, py + 9, 17);
      glow.addColorStop(0, 'rgba(255,238,160,0.9)'); glow.addColorStop(0.45, 'rgba(255,190,80,0.35)');
      glow.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = glow; ctx.fillRect(px, py, TS, TS);
      rect(ctx, px + 12, py + 6, 8, 8, '#ffe28e');
      rect(ctx, px + 12, py + 5, 8, 2, '#3d4655');
      break;
    }
    case 'p': {
      drawTile(ctx, 'f', x, y, time);
      shadow(ctx, px + 16, py + 27, 12, 4, 0.32);
      const g = ctx.createLinearGradient(px + 5, py + 7, px + 27, py + 27);
      g.addColorStop(0, '#a06b42'); g.addColorStop(1, '#5c3720');
      rect(ctx, px + 5, py + 7, 22, 18, g);
      rect(ctx, px + 5, py + 7, 22, 3, '#c08b5a');
      rect(ctx, px + 12, py + 24, 3, 5, '#402615');
      rect(ctx, px + 18, py + 24, 3, 5, '#402615');
      break;
    }
    case 'G': {
      const pulse = 0.5 + Math.sin(time * 3) * 0.25;
      drawTile(ctx, ',', x, y, time);
      const g = ctx.createRadialGradient(px + 16, py + 16, 2, px + 16, py + 16, 18);
      g.addColorStop(0, `rgba(160,245,255,${pulse * 0.65})`);
      g.addColorStop(1, 'rgba(95,224,255,0)');
      ctx.fillStyle = g; ctx.fillRect(px, py, TS, TS);
      ctx.strokeStyle = '#8ef0ff'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 4, 22, 24);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 8, py + 7, 16, 18);
      break;
    }
    case 'C': {
      drawTile(ctx, ',', x, y, time);
      shadow(ctx, px + 16, py + 27, 14, 5, 0.38);
      rect(ctx, px + 3, py + 20, 26, 8, '#5d6a7d');
      rect(ctx, px + 3, py + 20, 26, 2, '#a8b6c8');
      const st = ctx.createLinearGradient(px + 8, py + 12, px + 24, py + 21);
      st.addColorStop(0, '#c0ccd9'); st.addColorStop(1, '#6d7b8e');
      rect(ctx, px + 8, py + 12, 16, 9, st);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const orb = ctx.createRadialGradient(px + 16, py + 8, 1, px + 16, py + 8, 11 + Math.sin(time * 4) * 2);
      orb.addColorStop(0, '#ffffff'); orb.addColorStop(0.4, 'rgba(140,230,255,0.85)');
      orb.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(px + 16, py + 8, 13, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    default: drawTile(ctx, '.', x, y, time);
  }
}
