// Peta region Indonesia (3 area terbuka, 4 terkunci untuk pembaruan berikutnya).
const VW = 1000;
const VH = 540;

const SHAPES = {
  sumatra: [[[95, 72], [145, 58], [195, 78], [238, 118], [285, 172], [322, 228], [338, 262], [312, 284], [282, 268], [245, 224], [198, 170], [152, 122], [112, 96]]],
  jawa: [[[330, 306], [378, 316], [430, 326], [486, 338], [542, 344], [598, 348], [634, 358], [612, 374], [552, 368], [488, 358], [424, 346], [366, 332], [328, 320]]],
  kalimantan: [[[446, 92], [512, 76], [576, 86], [624, 118], [638, 178], [622, 236], [584, 276], [528, 286], [482, 258], [452, 206], [436, 150]]],
  sulawesi: [[[650, 166], [696, 140], [724, 160], [768, 138], [812, 162], [824, 200], [790, 218], [758, 212], [744, 254], [716, 298], [686, 308], [674, 272], [698, 230], [668, 212], [646, 196]]],
  nusatenggara: [
    [[642, 366], [660, 362], [666, 374], [648, 380]],
    [[680, 376], [696, 372], [700, 384], [684, 390]],
    [[712, 384], [752, 388], [758, 402], [716, 398]],
    [[770, 398], [822, 408], [826, 422], [772, 412]],
    [[832, 420], [878, 430], [884, 444], [836, 434]],
  ],
  maluku: [
    [[806, 224], [838, 214], [848, 236], [818, 248]],
    [[858, 268], [896, 260], [906, 278], [866, 286]],
    [[838, 298], [852, 294], [856, 306], [842, 310]],
  ],
  papua: [[[870, 168], [918, 140], [966, 136], [986, 162], [974, 198], [946, 214], [930, 252], [898, 288], [862, 276], [846, 236], [856, 200]]],
};

const BEACONS = {
  sumatra: [232, 176], jawa: [470, 344], kalimantan: [536, 182],
  sulawesi: [736, 214], nusatenggara: [760, 400], maluku: [856, 262], papua: [918, 204],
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

export function initMap(dex, { onOpenSpecies, onShowRegionInDex }) {
  const canvas = document.querySelector('#indonesia-map');
  const ctx = canvas.getContext('2d');
  const regions = dex.meta.regions;
  const byRegion = Object.fromEntries(regions.map((r) => [r.id, []]));
  for (const sp of dex.species) if (byRegion[sp.region]) byRegion[sp.region].push(sp);
  let selected = 'sumatra';
  let time = 0;
  let last = performance.now();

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
        <small>${r.open ? `${byRegion[r.id].length} Monsekai` : 'Segera hadir'}</small>
      </button>`).join('');
    for (const b of document.querySelectorAll('.region-chip')) b.onclick = () => select(b.dataset.region);
  }

  function select(id) {
    selected = id;
    renderLegend();
    renderPanel();
  }

  function renderPanel() {
    const r = regions.find((x) => x.id === selected);
    const list = byRegion[r.id];
    const panel = document.querySelector('#region-panel');
    const samples = list.slice(0, 8).map((sp) => `
      <button class="card mini-card" data-sp="${sp.id}">
        <span class="card-id">#${String(sp.id).padStart(4, '0')}</span>
        <div class="card-name">${sp.name}</div>
        <div class="chips">${sp.types.map((t) => `<span class="chip" style="background:${sp.types.length && t ? ({ Normal:'#a8a77a',Fire:'#ee8130',Water:'#6390f0',Electric:'#f7d02c',Grass:'#7ac74c',Ice:'#96d9d6',Fighting:'#c22e28',Poison:'#a33ea1',Ground:'#e2bf65',Flying:'#a98ff3',Psychic:'#f95587',Bug:'#a6b91a',Rock:'#b6a136',Ghost:'#735797',Dragon:'#6f35fc',Dark:'#705746',Steel:'#b7b7ce',Fairy:'#d685ad' })[t] : '#888'}">${t}</span>`).join('')}</div>
      </button>`).join('');
    panel.innerHTML = `
      <div class="detail-title">
        <h2>${r.name} <span style="color:${r.color};font-size:13px">${r.open ? '● TERBUKA' : '🔒 TERKUNCI'}</span></h2>
        <span style="font-size:12px;color:var(--muted)">${list.length} Monsekai terdaftar</span>
      </div>
      <div class="kv"><span>Area: <b>${r.area}</b></span><span>Bioma: <b>${r.biome}</b></span></div>
      ${r.open ? `
        <p class="section-note" style="margin:10px 0">Area ini sudah aktif. Peta daratan berjalan dan tilemap eksplorasi akan ditambahkan pada pembaruan berikutnya. Sementara ini, pratinjau Monsekai asli region tersedia di bawah.</p>
        <div class="mini-grid">${samples}</div>
        <button class="mode-btn active" id="show-region-dex" style="margin-top:10px">Lihat semua ${list.length} Monsekai ${r.name} di Monsedex →</button>
      ` : `<p class="section-note" style="margin:10px 0">Region ini belum dibuka dan akan diperbarui nanti. Total ${list.length} Monsekai sudah terdaftar dalam Monsedex sebagai pratinjau data.</p>`}`;
    for (const b of panel.querySelectorAll('[data-sp]')) {
      b.onclick = () => onOpenSpecies(Number(b.dataset.sp));
    }
    const jump = panel.querySelector('#show-region-dex');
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
    time += Math.min((now - last) / 1000, 0.05);
    last = now;
    if (document.querySelector('#view-map').classList.contains('active')) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
      // Laut
      const sea = ctx.createLinearGradient(0, 0, VW, VH);
      sea.addColorStop(0, '#0b1c31');
      sea.addColorStop(0.5, '#0d2b45');
      sea.addColorStop(1, '#0a1a2d');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(95,224,255,0.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x < VW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
      for (let y = 0; y < VH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

      for (const r of regions) {
        const isSel = selected === r.id;
        const fill = r.open
          ? ctx.createLinearGradient(0, 0, 0, VH)
          : null;
        if (fill) { fill.addColorStop(0, '#2b6e63'); fill.addColorStop(1, '#173c48'); }
        const stroke = isSel ? '#ffffff' : r.open ? r.color : '#3b4a61';
        for (const poly of SHAPES[r.id]) {
          drawPoly(ctx, poly, r.open ? fill : '#1e293b', stroke, isSel ? 4 : 2);
          if (!r.open) {
            ctx.save();
            ctx.clip();
            ctx.strokeStyle = 'rgba(160,175,200,0.12)';
            ctx.lineWidth = 2;
            for (let k = -VH; k < VW; k += 14) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + VH, VH); ctx.stroke(); }
            ctx.restore();
          }
        }
        const [bx, by] = BEACONS[r.id];
        if (r.open) {
          const pulse = 1 + Math.sin(time * 3 + bx * 0.01) * 0.18;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(bx, by, 2, bx, by, 34 * pulse);
          g.addColorStop(0, r.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(bx, by, 34 * pulse, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 18px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('●', bx, by + 6);
          ctx.font = 'bold 16px system-ui';
          ctx.fillStyle = '#e9effc';
          ctx.fillText(r.name, bx, by - 24);
        } else {
          ctx.font = '16px system-ui';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7f8ca6';
          ctx.fillText('🔒', bx, by + 6);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      void dpr;
    }
    requestAnimationFrame(frame);
  }
  renderLegend();
  renderPanel();
  requestAnimationFrame(frame);
}
