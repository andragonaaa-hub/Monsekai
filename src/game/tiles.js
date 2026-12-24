// Tile 32px resolusi tinggi: shading 2.5D, bevel, tekstur rumput/air/kayu/batu.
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

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }

export function drawTile(ctx, ch, x, y, time = 0) {
  const px = x * TS, py = y * TS;
  const n = hash(x, y);
  switch (ch) {
    case '.': {
      rect(ctx, px, py, TS, TS, n > 0.5 ? '#3c7b4d' : '#377447');
      rect(ctx, px, py, TS, 2, 'rgba(180,240,170,0.12)');
      for (let i = 0; i < 5; i++) {
        const gx = px + 3 + ((n * 97 + i * 11) % 24);
        const gy = py + 5 + ((n * 53 + i * 17) % 23);
        rect(ctx, gx, gy, 2, 4, i % 2 ? '#55a45f' : '#2e6640');
      }
      break;
    }
    case 'w': {
      drawTile(ctx, '.', x, y, time);
      const cx = px + 16, cy = py + 16;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256 + n;
        ctx.fillStyle = i % 2 ? '#ffd166' : '#ff8fab';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case ',': {
      rect(ctx, px, py, TS, TS, n > 0.5 ? '#b99264' : '#b3885c');
      rect(ctx, px, py, TS, 3, 'rgba(255,236,196,0.18)');
      rect(ctx, px, py + TS - 3, TS, 3, 'rgba(70,45,25,0.22)');
      for (let i = 0; i < 4; i++) {
        rect(ctx, px + 3 + ((n * 71 + i * 13) % 24), py + 4 + ((n * 41 + i * 19) % 22), 3, 2, '#9d744b');
      }
      break;
    }
    case '"': {
      drawTile(ctx, '.', x, y, time);
      const sway = Math.sin(time * 2.2 + x * 0.7 + y * 0.4) * 2;
      for (let i = 0; i < 7; i++) {
        const bx = px + 3 + i * 4.2;
        const h = 16 + ((n * 31 + i * 7) % 11);
        ctx.fillStyle = i % 2 ? '#2b7a45' : '#419b55';
        ctx.beginPath();
        ctx.moveTo(bx - 3, py + TS); ctx.lineTo(bx + sway * 0.4, py + TS - h);
        ctx.lineTo(bx + 3, py + TS); ctx.closePath(); ctx.fill();
      }
      rect(ctx, px, py + TS - 2, TS, 2, 'rgba(10,40,20,0.35)');
      break;
    }
    case '~': {
      const wave = Math.sin(time * 2.4 + x * 0.4 + y * 0.3) * 2;
      rect(ctx, px, py, TS, TS, n > 0.5 ? '#2878b8' : '#236ba8');
      rect(ctx, px, py + 8 + wave, TS, 2, 'rgba(170,230,255,0.38)');
      rect(ctx, px + 4, py + 20 - wave, 14, 2, 'rgba(170,230,255,0.24)');
      rect(ctx, px, py + TS - 3, TS, 3, 'rgba(10,40,80,0.3)');
      break;
    }
    case 'T': {
      drawTile(ctx, '.', x, y, time);
      ctx.fillStyle = 'rgba(8,24,14,0.35)';
      ctx.beginPath(); ctx.ellipse(px + 16, py + 28, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
      rect(ctx, px + 13, py + 14, 6, 14, '#6b472c');
      for (let k = 0; k < 3; k++) {
        const g = ctx.createRadialGradient(px + 11, py + 8 + k * 5, 2, px + 16, py + 12 + k * 5, 17 - k * 2);
        g.addColorStop(0, '#56ad5e'); g.addColorStop(1, '#1c5c36');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px + 16, py + 10 + k * 5, 16 - k * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(190,255,180,0.22)';
      ctx.beginPath(); ctx.arc(px + 11, py + 7, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'b': {
      drawTile(ctx, '.', x, y, time);
      ctx.fillStyle = '#1f6439';
      ctx.beginPath(); ctx.arc(px + 11, py + 18, 10, 0, Math.PI * 2); ctx.arc(px + 21, py + 17, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3c9855';
      ctx.beginPath(); ctx.arc(px + 13, py + 14, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'o': {
      drawTile(ctx, '.', x, y, time);
      const g = ctx.createRadialGradient(px + 12, py + 12, 2, px + 16, py + 18, 15);
      g.addColorStop(0, '#b8c2cc'); g.addColorStop(1, '#59636f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(px + 16, py + 18, 14, 11, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3d4652'; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case '#': {
      rect(ctx, px, py, TS, TS, '#8c6a52');
      for (let r = 0; r < 3; r++) {
        const oy = py + r * 11;
        rect(ctx, px, oy, TS, 10, r % 2 ? '#a37c60' : '#967055');
        rect(ctx, px, oy + 9, TS, 2, '#6b4d3a');
        const off = r % 2 ? 8 : 0;
        for (let c = 0; c < 3; c++) rect(ctx, px + off + c * 16, oy, 2, 10, '#6b4d3a');
      }
      break;
    }
    case 'R': {
      const g = ctx.createLinearGradient(px, py, px, py + TS);
      g.addColorStop(0, '#c44d4d'); g.addColorStop(1, '#8a2e39');
      rect(ctx, px, py, TS, TS, g);
      for (let r = 0; r < 3; r++) rect(ctx, px, py + r * 11, TS, 2, 'rgba(40,10,18,0.45)');
      rect(ctx, px, py, TS, 3, 'rgba(255,210,190,0.28)');
      break;
    }
    case 'f': {
      rect(ctx, px, py, TS, TS, n > 0.5 ? '#c69a68' : '#bc8f5e');
      rect(ctx, px, py, TS, 2, '#e0bb8b');
      for (let i = 0; i < 3; i++) rect(ctx, px + i * 11, py, 2, TS, '#8e6842');
      rect(ctx, px, py + 15, TS, 1.5, 'rgba(90,60,30,0.25)');
      break;
    }
    case 'c': {
      rect(ctx, px, py, TS, TS, '#8e3248');
      rect(ctx, px + 3, py + 3, TS - 6, TS - 6, '#b4475e');
      rect(ctx, px + 7, py + 7, TS - 14, TS - 14, 'rgba(255,210,140,0.18)');
      break;
    }
    case 'd': {
      drawTile(ctx, 'f', x, y, time);
      rect(ctx, px + 5, py + 2, 22, 30, '#4a2e1c');
      rect(ctx, px + 8, py + 4, 16, 26, '#75492c');
      rect(ctx, px + 8, py + 4, 16, 3, '#a06a42');
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(px + 21, py + 18, 2.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 's': {
      drawTile(ctx, '.', x, y, time);
      rect(ctx, px + 11, py + 16, 4, 12, '#6c472c');
      rect(ctx, px + 4, py + 5, 24, 14, '#b98956');
      rect(ctx, px + 4, py + 5, 24, 2, '#e4bd89');
      rect(ctx, px + 7, py + 10, 15, 2, '#6c472c');
      rect(ctx, px + 7, py + 14, 11, 2, '#6c472c');
      break;
    }
    case 'L': {
      drawTile(ctx, ',', x, y, time);
      rect(ctx, px + 13, py + 10, 6, 20, '#3d4655');
      const glow = ctx.createRadialGradient(px + 16, py + 9, 2, px + 16, py + 9, 16);
      glow.addColorStop(0, 'rgba(255,230,140,0.85)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = glow; ctx.fillRect(px, py, TS, TS);
      rect(ctx, px + 12, py + 6, 8, 8, '#ffd77a');
      break;
    }
    case 'p': {
      drawTile(ctx, 'f', x, y, time);
      rect(ctx, px + 5, py + 7, 22, 20, '#7a4c2e');
      rect(ctx, px + 5, py + 7, 22, 3, '#a57045');
      rect(ctx, px + 13, py + 24, 3, 5, '#52311d');
      rect(ctx, px + 17, py + 24, 3, 5, '#52311d');
      break;
    }
    case 'G': {
      const pulse = 0.5 + Math.sin(time * 3) * 0.25;
      drawTile(ctx, ',', x, y, time);
      ctx.fillStyle = `rgba(95,224,255,${pulse * 0.45})`;
      ctx.fillRect(px + 3, py + 2, 26, 28);
      ctx.strokeStyle = '#8ef0ff'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 4, 22, 24);
      break;
    }
    case 'C': {
      drawTile(ctx, ',', x, y, time);
      rect(ctx, px + 4, py + 20, 24, 8, '#6e7b8e');
      rect(ctx, px + 8, py + 12, 16, 9, '#8996aa');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const orb = ctx.createRadialGradient(px + 16, py + 8, 1, px + 16, py + 8, 10 + Math.sin(time * 4) * 2);
      orb.addColorStop(0, '#ffffff'); orb.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(px + 16, py + 8, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    default: drawTile(ctx, '.', x, y, time);
  }
}
