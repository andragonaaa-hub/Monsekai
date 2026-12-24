import { TYPES, TYPE_META, TYPE_MATRIX, effectiveness, labelMultiplier } from '../data/typeChart.js';
import {
  TYPE_META_EQ, SIZE_META, RARITY_META, STAT_KEYS, STAT_LABELS, rollWithElementBall,
} from '../data/equipment.js';
import { renderMonsekai, renderThumbnail } from '../engine/renderer.js';
import { SmoothMover, ParticleSystem, AttackFX } from '../engine/motion.js';
import { initMap } from './map.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const typeChip = (t) => `<span class="chip" style="background:${TYPE_META[t].color}" title="${t}">${TYPE_META[t].icon} ${t}</span>`;
const fmtMult = (m) => (m === 0 ? '0×' : (Number.isInteger(m) ? `${m}×` : `${m.toFixed(m * 10 % 1 ? 2 : 1)}×`));

export function initApp(dex) {
  const species = dex.species;
  const byId = new Map(species.map((s) => [s.id, s]));
  const state = { query: '', type: '', form: '', size: '', category: '', region: '', sort: 'id', limit: 48 };
  let balls = Number(localStorage.getItem('monsekai.balls') ?? 12);

  $('#dex-count').textContent = `${species.length} Monsekai`;
  $('#subtitle').textContent = `Monsekai Original · ${dex.meta.legendaryCount} Legendary · ${dex.meta.mythicCount} Mythic`;

  for (const t of TYPES) $('#filter-type').add(new Option(t, t));
  for (const r of dex.meta.regions) $('#filter-region').add(new Option(`${r.name}${r.open ? '' : ' (Terkunci)'}`, r.id));

  const thumbObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const canvas = entry.target;
      const sp = byId.get(Number(canvas.dataset.id));
      if (sp && !canvas.dataset.done) {
        renderThumbnail(canvas, sp);
        canvas.dataset.done = '1';
      }
      thumbObserver.unobserve(canvas);
    }
  }, { rootMargin: '200px' });

  function filtered() {
    const q = state.query.trim().toLowerCase();
    const list = species.filter((s) => {
      if (q && !(s.name.toLowerCase().includes(q) || String(s.id) === q || s.types.some((t) => t.toLowerCase().includes(q)))) return false;
      if (state.type && !s.types.includes(state.type)) return false;
      if (state.form && s.form !== state.form) return false;
      if (state.size && s.size !== state.size) return false;
      if (state.category && s.category !== state.category) return false;
      if (state.region && s.region !== state.region) return false;
      return true;
    });
    if (state.sort === 'bst') list.sort((a, b) => b.bst - a.bst || a.id - b.id);
    else if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }

  function renderGrid() {
    const list = filtered();
    const shown = list.slice(0, state.limit);
    $('#result-count').textContent = `Menampilkan ${shown.length} dari ${list.length} Monsekai`;
    const active = [state.type, TYPE_META_EQ[state.form]?.label, SIZE_META[state.size]?.label, state.category, state.region].filter(Boolean);
    $('#active-filters').textContent = active.join(' · ');
    const grid = $('#dex-grid');
    const frag = document.createDocumentFragment();
    for (const s of shown) {
      const card = document.createElement('button');
      card.className = 'card';
      const badge = s.category === 'Legendary' || s.category === 'Mythic' || s.category === 'Starter'
        ? `<span class="card-badge badge-${s.category}">${s.category.toUpperCase()}</span>` : '';
      card.innerHTML = `
        ${badge}<span class="card-id">#${String(s.id).padStart(4, '0')}</span>
        <canvas data-id="${s.id}" width="120" height="120"></canvas>
        <div class="card-name">${esc(s.name)}</div>
        <div class="card-meta">${TYPE_META_EQ[s.form]?.icon || '•'} ${TYPE_META_EQ[s.form]?.label || s.form} · ${SIZE_META[s.size]?.label || s.size} · ${s.regionName}</div>
        <div class="chips">${s.types.map(typeChip).join('')}</div>`;
      card.addEventListener('click', () => openDetail(s));
      frag.append(card);
    }
    grid.replaceChildren(frag);
    for (const c of grid.querySelectorAll('canvas')) thumbObserver.observe(c);
    $('#load-more').hidden = shown.length >= list.length;
    $('#load-more').textContent = `Muat ${Math.min(48, list.length - shown.length)} lagi`;
  }

  let searchTimer;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.query = e.target.value; state.limit = 48; renderGrid(); }, 120);
  });
  for (const [sel, key] of [['#filter-type', 'type'], ['#filter-form', 'form'], ['#filter-size', 'size'], ['#filter-category', 'category'], ['#filter-region', 'region'], ['#sort', 'sort']]) {
    $(sel).addEventListener('change', (e) => { state[key] = e.target.value; state.limit = 48; renderGrid(); });
  }
  $('#load-more').addEventListener('click', () => { state.limit += 48; renderGrid(); });

  function switchTab(name) {
    for (const t of document.querySelectorAll('.tab')) t.classList.toggle('active', t.dataset.tab === name);
    for (const v of document.querySelectorAll('.view')) v.classList.toggle('active', v.id === `view-${name}`);
  }
  for (const tab of document.querySelectorAll('.tab')) tab.addEventListener('click', () => switchTab(tab.dataset.tab));

  buildTypeMatrix();
  buildGearView(dex);
  initMap(dex, {
    onOpenSpecies: (id) => openDetail(byId.get(id)),
    onShowRegionInDex: (regionId) => {
      state.region = regionId;
      state.limit = 48;
      $('#filter-region').value = regionId;
      renderGrid();
      switchTab('dex');
    },
  });
  renderGrid();

  // ---------------- Detail + Stage ----------------
  let stageCtrl = null;

  function openDetail(sp) {
    const detail = $('#detail');
    detail.hidden = false;
    $('#detail-head-id').textContent = `#${String(sp.id).padStart(4, '0')} · ${sp.category.toUpperCase()}`;
    $('#detail-body').innerHTML = detailHtml(sp);
    $('#detail-body').scrollTop = 0;
    stageCtrl = setupStage(sp);
    $('#back').onclick = () => {
      if (stageCtrl) stageCtrl.destroy();
      stageCtrl = null;
      detail.hidden = true;
    };
  }

  function equipHtml(eq, i) {
    const col = RARITY_META[eq.rarity]?.color || eq.color || '#fff';
    const tag = eq.unique ? 'UNIK' : eq.slot === 'kepala' ? 'KEPALA' : 'BADAN';
    return `<button class="equip-item" data-slot="${i}">
      <span><b style="color:${col}">${esc(eq.name)}</b>
        <small>${tag} · ${TYPE_META_EQ[eq.type]?.label || eq.type} ${SIZE_META[eq.size].label} · ${eq.rarity} · ${eq.effect}</small></span>
      <span class="bonus-badge" style="border-color:${col};color:${col}">+${eq.bonus}% DMG</span>
    </button>`;
  }

  function detailHtml(sp) {
    const stats = STAT_KEYS.map((k) => `
      <div class="stat-row"><span>${STAT_LABELS[k]}</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, (sp.effectiveStats[k] / 260) * 100)}%"></div></div>
        <span class="stat-val">${sp.effectiveStats[k]}</span></div>`).join('');
    const ivEv = STAT_KEYS.map((k) => `<div class="iv-box"><b>${STAT_LABELS[k]}</b><span>Base ${sp.baseStats[k]}</span><span>IV ${sp.iv[k]}/31</span><span>EV ${sp.ev[k]}/252</span><span class="iv-total">${sp.effectiveStats[k]}</span></div>`).join('');
    const eff = TYPES.map((atk) => {
      const m = effectiveness(atk, sp.types);
      const cls = m === 0 ? 'm-none' : m > 1 ? 'm-super' : m < 1 ? 'm-weak' : '';
      return `<div class="eff ${cls}" title="${labelMultiplier(m)}"><span>${TYPE_META[atk].icon} ${atk.slice(0, 3)}</span><em>${fmtMult(m)}</em></div>`;
    }).join('');
    const moves = sp.moves.map((m) => `
      <div class="move"><b style="color:${TYPE_META[m.type].color}">${esc(m.name)}</b>
        <small>${m.type} · ${m.category} · Pwr ${m.power} · Acc ${m.accuracy}%${m.effect ? ' · ' + m.effect : ''}</small></div>`).join('');
    const totalBonus = sp.equipment.reduce((a, e) => a + e.bonus, 0);

    return `
      <div class="detail-title">
        <h2>${esc(sp.name)} <span style="color:var(--muted);font-size:14px">#${String(sp.id).padStart(4, '0')}</span></h2>
        <div class="chips">${sp.types.map(typeChip).join('')}</div>
      </div>
      <div class="stage-wrap">
        <canvas id="stage"></canvas>
        <div class="stage-hud">
          <div class="stage-modes">
            <button class="mode-btn active" data-mode="idle">Diam</button>
            <button class="mode-btn" data-mode="walk">Gerak</button>
            <button class="mode-btn attack" data-mode="attack">Serang ✦</button>
            <button class="mode-btn" id="toggle-gear">Gear: ON</button>
          </div>
          <span style="font-size:11px;color:var(--muted)">WASD / Panah · Ketuk layar = serang</span>
        </div>
      </div>
      <div class="dpad" id="dpad">
        <button class="up" data-dir="up">▲</button><button class="left" data-dir="left">◀</button>
        <button class="right" data-dir="right">▶</button><button class="down" data-dir="down">▼</button>
      </div>
      <p class="desc">${esc(sp.dexEntry)}</p>
      <div class="panel">
        <h3>Identitas</h3>
        <div class="kv">
          <span>Bentuk: <b>${TYPE_META_EQ[sp.form]?.icon || '•'} ${TYPE_META_EQ[sp.form]?.label || sp.form}</b></span>
          <span>Ukuran: <b>${SIZE_META[sp.size]?.label || sp.size}</b></span>
          <span>Region: <b>${sp.regionName} ${sp.regionOpen ? '●' : '🔒'}</b></span>
          <span>Level: <b>${sp.level}</b></span>
          <span>Tinggi: <b>${sp.height} m</b></span>
          <span>Berat: <b>${sp.weight} kg</b></span>
          <span>Kelas: <b>${sp.category}</b></span>
        </div>
        <div class="kv" style="margin-top:8px">
          <span>Kemampuan: <b>${sp.abilities.map(esc).join(' · ')}</b></span>
          <span>Tersembunyi: <b>${esc(sp.hiddenAbility)}</b></span>
          ${sp.evolution ? `<span>Evolusi ke: <b>#${sp.evolution.to} ${esc(sp.evolution.name)}</b></span>` : ''}
        </div>
      </div>
      <div class="panel"><h3>Stat Efektif (Lv.${sp.level})</h3>${stats}</div>
      <div class="panel">
        <h3>IV / EV / Stat Dasar</h3>
        <div class="iv-grid">${ivEv}</div>
      </div>
      <div class="panel">
        <h3>Equipment · Total +${totalBonus}% Damage Skill</h3>
        <p class="section-note" style="margin-bottom:8px">Slot <b>Kepala</b> & <b>Badan</b> mengikuti tipe tubuh (${TYPE_META_EQ[sp.form]?.label || sp.form}) dan ukuran (${SIZE_META[sp.size]?.label || sp.size}). Efek: +5–10% damage skill sesuai rarity.</p>
        <div class="equip-list" id="equip-list">${sp.equipment.map(equipHtml).join('')}</div>
        <div class="roll-bar">
          <span class="ball-count">◉ Bola Elemen: <b id="ball-count">${balls}</b></span>
          <button class="mode-btn attack" id="roll-kepala">Roll Kepala (1)</button>
          <button class="mode-btn attack" id="roll-badan">Roll Badan (1)</button>
        </div>
      </div>
      <div class="panel"><h3>Keefektifan Tipe (Penyerang → ${esc(sp.name)})</h3><div class="eff-grid">${eff}</div></div>
      <div class="panel"><h3>Jurus</h3><div class="moves">${moves}</div></div>`;
  }

  function setupStage(sp) {
    const canvas = $('#stage');
    const ctx = canvas.getContext('2d');
    const mover = new SmoothMover({ bounds: { x: -100, y: -42, w: 200, h: 84 } });
    const particles = new ParticleSystem();
    const attackFx = new AttackFX();
    const equipment = sp.equipment.map((e) => ({ ...e }));
    const input = { up: false, down: false, left: false, right: false };
    let mode = 'idle';
    let showGear = true;
    let highlightSlot = null;
    let time = 0;
    let last = performance.now();
    let raf = 0;
    let W = 320; let H = 200;

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth || 320;
      H = canvas.clientHeight || 200;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }
    resize();
    window.addEventListener('resize', resize);

    function setMode(m) {
      mode = m;
      for (const b of document.querySelectorAll('.mode-btn[data-mode]')) b.classList.toggle('active', b.dataset.mode === m);
      $('#dpad').classList.toggle('show', m === 'walk');
      if (m === 'attack') attackFx.trigger(sp.palette.secondary);
    }
    for (const b of document.querySelectorAll('.mode-btn[data-mode]')) b.onclick = () => setMode(b.dataset.mode);
    $('#toggle-gear').onclick = (e) => {
      showGear = !showGear;
      e.currentTarget.textContent = `Gear: ${showGear ? 'ON' : 'OFF'}`;
    };

    function syncEquipUi() {
      $('#equip-list').innerHTML = equipment.map(equipHtml).join('');
      const total = equipment.reduce((a, e) => a + e.bonus, 0);
      const title = [...document.querySelectorAll('#detail-body .panel h3')].find((h) => h.textContent.startsWith('Equipment'));
      if (title) title.textContent = `Equipment · Total +${total}% Damage Skill`;
      for (const el of document.querySelectorAll('.equip-item')) {
        el.onclick = () => {
          const idx = Number(el.dataset.slot);
          highlightSlot = highlightSlot === idx ? null : idx;
          for (const x of document.querySelectorAll('.equip-item')) x.classList.toggle('active', Number(x.dataset.slot) === highlightSlot);
        };
      }
    }
    syncEquipUi();

    function roll(slot) {
      if (balls <= 0) { $('#ball-count').textContent = '0'; return; }
      const rolled = rollWithElementBall(sp.form, sp.size, slot);
      const idx = equipment.findIndex((e) => e.slot === slot);
      equipment[idx] = { ...rolled };
      balls--;
      localStorage.setItem('monsekai.balls', String(balls));
      $('#ball-count').textContent = String(balls);
      syncEquipUi();
      attackFx.trigger(RARITY_META[rolled.rarity].color);
    }
    $('#roll-kepala').onclick = () => roll('kepala');
    $('#roll-badan').onclick = () => roll('badan');

    const keyMap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const onKeyDown = (e) => {
      const k = keyMap[e.key] || keyMap[e.key.toLowerCase?.()];
      if (k) { e.preventDefault(); input[k] = true; if (mode !== 'walk') setMode('walk'); }
      if (e.key === ' ' || e.key === 'Enter') setMode('attack');
    };
    const onKeyUp = (e) => {
      const k = keyMap[e.key] || keyMap[e.key.toLowerCase?.()];
      if (k) input[k] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    for (const btn of document.querySelectorAll('#dpad button')) {
      const dir = btn.dataset.dir;
      const on = (e) => { e.preventDefault(); input[dir] = true; };
      const off = (e) => { e.preventDefault(); input[dir] = false; };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
    }
    canvas.addEventListener('pointerdown', () => setMode('attack'));

    function frame(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      const activeInput = mode === 'walk' ? input : { up: false, down: false, left: false, right: false };
      const mv = mover.update(dt, activeInput);
      if (mv.stepped && mv.speed > 20) particles.dust(W / 2 + mover.x, H * 0.52 + 86 + mover.y, sp.palette.secondary);
      if (mover.moving && Math.sin(time * 22) > 0.7) particles.trail(W / 2 + mover.x, H * 0.52 + mover.y, sp.palette.primary);
      const atk = attackFx.update(dt, particles, { x: W / 2 + mover.x, y: H * 0.52 + mover.y });

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.strokeStyle = 'rgba(95,224,255,0.09)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();

      ctx.save();
      if (atk.shake > 0.2) ctx.translate((Math.random() - 0.5) * atk.shake, (Math.random() - 0.5) * atk.shake);
      renderMonsekai(ctx, { ...sp, equipment }, {
        time, dir: mover.dir, walkPhase: mover.walkPhase, moving: mover.moving,
        attack: atk, showGear, highlightSlot, flipX: mover.dir === 'left',
        offsetX: mover.x, offsetY: mover.y, width: W, height: H,
      });
      particles.draw(ctx);
      ctx.restore();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return {
      destroy() {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      },
    };
  }

  function buildTypeMatrix() {
    const head = `<tr><th>↓ / →</th>${TYPES.map((t) => `<th style="color:${TYPE_META[t].color}">${t.slice(0, 3)}</th>`).join('')}</tr>`;
    const body = TYPES.map((atk) => `<tr><th style="color:${TYPE_META[atk].color}">${atk}</th>${TYPES.map((def) => {
      const m = TYPE_MATRIX[atk][def];
      const cls = m === 0 ? 'm-none' : m > 1 ? 'm-super' : m < 1 ? 'm-weak' : '';
      return `<td class="${cls}" title="${atk} → ${def}: ${fmtMult(m)}">${fmtMult(m)}</td>`;
    }).join('')}</tr>`).join('');
    $('#type-matrix').innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
  }

  function buildGearView(dexData) {
    const grid = $('#gear-grid');
    function draw() {
      const f = $('#gear-form').value;
      const s = $('#gear-size').value;
      const items = dexData.equipmentCatalog.filter((g) => (!f || g.type === f) && (!s || g.size === s));
      grid.innerHTML = items.map((g) => `
        <div class="gear-card" style="border-color:${RARITY_META[g.rarity].color}">
          <h4 style="color:${RARITY_META[g.rarity].color}">${esc(g.name)}</h4>
          <div class="gear-sub">${g.unique ? '★ EQUIPMENT UNIK' : g.slot.toUpperCase()} · ${TYPE_META_EQ[g.type]?.label || 'Unik'} ${SIZE_META[g.size]?.label || '—'} · ${RARITY_META[g.rarity]?.stars || '?'}★ ${g.rarity}${g.owner ? ' · ' + esc(g.owner) : ''}</div>
          <div class="gear-sub">${esc(g.effect)}</div>
          <div class="gear-stats"><span>+${g.bonus}% Damage Skill</span></div>
        </div>`).join('');
    }
    $('#gear-form').addEventListener('change', draw);
    $('#gear-size').addEventListener('change', draw);
    draw();
  }
}
