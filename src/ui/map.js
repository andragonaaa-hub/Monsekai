// Peta kepulauan Indonesia bergaya liar/alami: Kalimantan terbagi 3 area,
// hanya 3 area terbuka; sisanya terkunci & dibuka lewat quest.
import { TYPE_META } from '../data/typeChart.js';

const VW = 1000, VH = 540;
const SHAPES = {
  sumatra: [[[88, 66], [118, 58], [146, 65], [168, 56], [196, 74], [214, 70], [236, 96], [258, 106], [274, 134], [296, 150], [312, 184], [334, 208], [342, 244], [330, 272], [308, 284], [292, 268], [274, 246], [252, 222], [230, 204], [212, 178], [186, 158], [166, 134], [142, 118], [116, 98], [96, 84]]],
  jawa: [[[326, 306], [352, 302], [378, 312], [402, 308], [428, 320], [454, 322], [482, 332], [508, 330], [536, 340], [562, 338], [592, 348], [620, 352], [644, 362], [630, 376], [602, 372], [578, 380], [548, 368], [516, 368], [486, 358], [456, 354], [426, 344], [396, 336], [368, 330], [340, 320]]],
  'kalimantan-barat': [[[442, 96], [468, 82], [492, 88], [506, 106], [498, 132], [512, 158], [504, 188], [516, 218], [504, 248], [490, 272], [468, 262], [452, 234], [440, 202], [432, 168], [436, 132]]],
  'kalimantan-tengah': [[[492, 88], [522, 76], [548, 82], [558, 110], [550, 138], [562, 168], [554, 202], [566, 236], [550, 272], [520, 286], [504, 270], [516, 246], [504, 218], [512, 188], [498, 158], [506, 132], [498, 106]]],
  'kalimantan-timur': [[[548, 82], [580, 78], [610, 92], [632, 118], [644, 152], [636, 188], [620, 224], [598, 258], [574, 276], [550, 272], [566, 236], [554, 202], [562, 168], [550, 138], [558, 110]]],
  sulawesi: [[[648, 166], [674, 144], [700, 152], [720, 132], [744, 146], [768, 132], [796, 150], [822, 162], [830, 190], [808, 214], [782, 208], [760, 222], [752, 258], [726, 296], [700, 312], [680, 300], [688, 268], [710, 232], [684, 218], [660, 204], [644, 188]]],
  nusatenggara: [
    [[640, 362], [658, 358], [668, 372], [652, 382]],
    [[678, 374], [696, 368], [704, 384], [684, 392]],
    [[712, 382], [748, 386], [758, 400], [722, 400], [708, 394]],
    [[768, 396], [816, 404], [828, 420], [780, 416], [764, 406]],
    [[836, 418], [878, 426], [886, 442], [840, 438]],
  ],
  maluku: [
    [[802, 222], [832, 212], [848, 232], [820, 248]],
    [[858, 266], [892, 258], [908, 276], [870, 288]],
    [[834, 296], [852, 292], [858, 306], [840, 312]],
  ],
  papua: [[[866, 168], [892, 148], [920, 136], [952, 134], [978, 146], [990, 168], [978, 196], [954, 212], [944, 240], [922, 260], [900, 288], [874, 280], [856, 252], [844, 224], [852, 194]]],
};
const BEACONS = {
  sumatra: [222, 172], jawa: [478, 344], 'kalimantan-barat': [474, 180],
  'kalimantan-tengah': [532, 180], 'kalimantan-timur': [596, 172],
  sulawesi: [738, 214], nusatenggara: [760, 400], maluku: [856, 264], papua: [918, 204],
};

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function drawPoly(ctx, poly, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function polyCenter(poly) {
  return poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]);
}

export function initMap(dex, { onOpenSpecies, onShowRegionInDex }) {
  const canvas = document.querySelector('#indonesia-map');
  const ctx = canvas.getContext('2d');
  const regions = dex.meta.regions;
  const byRegion = Object.fromEntries(regions.map((r) => [r.id, []]));
  for (const sp of dex.species) if (byRegion[sp.region]) byRegion[sp.region].push(sp);
  let selected = 'sumatra';
  let time = 0, last = performance.now();

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 700;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round((w * VH) / VW * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function renderLegend() {
    document.querySelector('#map-legend').innerHTML = regions.map((r) => `
      <button class="region-chip ${r.open ? 'open' : 'locked'} ${selected === r.id ? 'active' : ''}" data-region="${r.id}">
        <span>${r.open ? '●' : '🔒'} ${r.name}</span>
        <small>${r.open ? `${byRegion[r.id].length} Monsekai` : r.unlockQuest ? 'Buka lewat quest' : 'Segera hadir'}</small>
      </button>`).join('');
    for (const b of document.querySelectorAll('.region-chip')) b.onclick = () => select(b.dataset.region);
  }
  function select(id) { selected = id; renderLegend(); renderPanel(); }

  function renderPanel() {
    const r = regions.find((x) => x.id === selected);
    const list = byRegion[r.id];
    const samples = list.filter((s) => s.catchable).slice(0, 8).map((sp) => `
      <button class="card mini-card" data-sp="${sp.id}">
        <span class="card-id">#${String(sp.id).padStart(4, '0')}</span>
        <div class="card-name">${sp.name}</div>
        <div class="chips">${sp.types.map((t) => `<span class="chip" style="background:${TYPE_META[t].color}">${t}</span>`).join('')}</div>
      </button>`).join('');
    const legends = list.filter((s) => s.category === 'Legendary').map((s) => s.name).join(', ');
    document.querySelector('#region-panel').innerHTML = `
      <div class="detail-title">
        <h2>${r.name} <span style="color:${r.color};font-size:13px">${r.open ? '● TERBUKA' : '🔒 TERKUNCI'}</span></h2>
        <span style="font-size:12px;color:var(--muted)">${list.length} Monsekai terdaftar</span>
      </div>
      <div class="kv"><span>Area: <b>${r.area}</b></span><span>Bioma: <b>${r.biome}</b></span><span>Legendary: <b>${legends || '—'}</b></span></div>
      ${r.open ? `
        <p class="section-note" style="margin:10px 0">Area aktif untuk dijelajahi. Peta daratan & hutan tersedia di mode <b>Petualangan</b>.</p>
        <div class="mini-grid">${samples}</div>
        <button class="mode-btn active" id="show-region-dex" style="margin-top:10px">Lihat semua ${list.length} Monsekai ${r.name} di Monsedex →</button>
      ` : `<p class="section-note" style="margin:10px 0">${r.unlockQuest ? 'Area ini dibuka setelah menyelesaikan <b>quest Pencipta</b>.' : 'Region ini akan dibuka pada pembaruan berikutnya.'} ${list.length} Monsekai sudah terdaftar sebagai pratinjau.</p>`}`;
    for (const b of document.querySelectorAll('#region-panel [data-sp]')) b.onclick = () => onOpenSpecies(Number(b.dataset.sp));
    const jump = document.querySelector('#show-region-dex');
    if (jump) jump.onclick = () => onShowRegionInDex(r.id);
  }

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VW;
    const y = ((e.clientY - rect.top) / rect.height) * VH;
    for (const r of regions) {
      if (SHAPES[r.id].some((poly) => pointInPoly(x, y, poly))) { select(r.id); return; }
    }
  });

  function frame(now) {
    time += Math.min((now - last) / 1000, 0.05); last = now;
    if (document.querySelector('#view-map').classList.contains('active')) {
      ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
      const sea = ctx.createLinearGradient(0, 0, VW, VH);
      sea.addColorStop(0, '#0a1b30'); sea.addColorStop(0.5, '#0d2c47'); sea.addColorStop(1, '#09192a');
      ctx.fillStyle = sea; ctx.fillRect(0, 0, VW, VH);
      // Garis ombak samar
      ctx.strokeStyle = 'rgba(95,224,255,0.07)'; ctx.lineWidth = 1;
      for (let x = 0; x < VW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
      for (let y = 0; y < VH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
      for (let k = 0; k < 14; k++) {
        const wx = (k * 83 + time * 12) % VW, wy = 40 + (k * 37) % (VH - 80);
        ctx.strokeStyle = 'rgba(140,215,255,0.12)';
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 10, wy - 4, wx + 20, wy); ctx.stroke();
      }

      for (const r of regions) {
        const isSel = selected === r.id;
        const fill = r.open ? ctx.createLinearGradient(0, 0, 0, VH) : null;
        if (fill) { fill.addColorStop(0, '#2f7a68'); fill.addColorStop(0.55, '#246256'); fill.addColorStop(1, '#15404a'); }
        const stroke = isSel ? '#ffffff' : r.open ? r.color : '#3d4b63';
        for (const poly of SHAPES[r.id]) {
          drawPoly(ctx, poly, r.open ? fill : '#202b3d', stroke, isSel ? 4 : 2);
          ctx.save();
          ctx.beginPath(); ctx.moveTo(poly[0][0], poly[0][1]);
          for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
          ctx.closePath(); ctx.clip();
          const [cx, cy] = polyCenter(poly);
          if (r.open) {
            // Kanopi hutan & punggung gunung liar
            for (let i = 0; i < 18; i++) {
              const a = i * 2.4, rad = 8 + (i % 5) * 11;
              const tx = cx + Math.cos(a) * rad, ty = cy + Math.sin(a) * rad * 0.8;
              ctx.fillStyle = i % 3 ? 'rgba(18,74,56,0.55)' : 'rgba(126,220,152,0.22)';
              ctx.beginPath(); ctx.arc(tx, ty, 4 + (i % 3), 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = 'rgba(220,240,235,0.18)';
            ctx.beginPath(); ctx.moveTo(cx - 14, cy - 18); ctx.lineTo(cx - 3, cy - 34); ctx.lineTo(cx + 9, cy - 18); ctx.closePath(); ctx.fill();
          } else {
            ctx.strokeStyle = 'rgba(160,175,200,0.12)'; ctx.lineWidth = 2;
            for (let k = -VH; k < VW; k += 14) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + VH, VH); ctx.stroke(); }
          }
          ctx.restore();
        }
        const [bx, by] = BEACONS[r.id];
        if (r.open) {
          const pulse = 1 + Math.sin(time * 3 + bx * 0.01) * 0.18;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(bx, by, 2, bx, by, 34 * pulse);
          g.addColorStop(0, r.color); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 34 * pulse, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('●', bx, by + 6);
          ctx.font = 'bold 14px system-ui'; ctx.fillStyle = '#eef6ff';
          ctx.fillText(r.name, bx, by - 22);
        } else {
          ctx.font = '15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#7f8ca6';
          ctx.fillText('🔒', bx, by + 6);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    requestAnimationFrame(frame);
  }
  renderLegend(); renderPanel(); requestAnimationFrame(frame);
}
