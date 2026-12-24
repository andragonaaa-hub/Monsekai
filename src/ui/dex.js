import { TYPES, TYPE_META, TYPE_MATRIX, effectiveness, labelMultiplier } from '../data/typeChart.js';
import {
  TYPE_META_EQ, SIZE_META, RARITY_META, AURA_META, STAT_KEYS, STAT_LABELS, rollWithElementBall,
} from '../data/equipment.js';
import { ITEMS, ITEM_CATEGORIES } from '../data/items.js';
import { masteryEmblem } from '../data/mastery.js';
import { renderMonsekai, renderThumbnail } from '../engine/renderer.js';
import { SmoothMover, ParticleSystem, AttackFX } from '../engine/motion.js';
import { state, bindDex, snapshot, applySnapshot, ballCount, consumeItem, addItem, healAll, movePlayerTo } from '../game/state.js';
import { initMap } from './map.js';
import { initBattle } from '../game/battle.js';
import { initSaveMenu } from './save.js';
import { initPartyBag } from './partybag.js';
import { initOverworld } from '../game/overworld.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const typeChip = (t) => `<span class="chip" style="background:${TYPE_META[t].color}" title="${t}">${TYPE_META[t].icon} ${t}</span>`;
const fmtMult = (m) => (m === 0 ? '0×' : (Number.isInteger(m) ? `${m}×` : `${m.toFixed(m * 10 % 1 ? 2 : 1)}×`));

export function initApp(dex) {
  bindDex(dex);
  const species = dex.species;
  const byId = new Map(species.map((s) => [s.id, s]));
  const filters = { query: '', type: '', form: '', size: '', category: '', region: '', sort: 'id', limit: 48 };

  $('#dex-count').textContent = `${species.length} Monsekai`;
  $('#subtitle').textContent = `Monsekai Original · ${dex.meta.legendaryCount} Legendary · ${dex.meta.mythicCount} Mythic · 2 Pencipta`;

  for (const t of TYPES) $('#filter-type').add(new Option(t, t));
  for (const r of dex.meta.regions) $('#filter-region').add(new Option(`${r.name}${r.open ? '' : ' (Terkunci)'}`, r.id));
  for (const [id, cat] of Object.entries(ITEM_CATEGORIES)) $('#item-cat').add(new Option(cat.label, id));

  const thumbObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const canvas = entry.target;
      const sp = byId.get(Number(canvas.dataset.id));
      if (sp && !canvas.dataset.done) { renderThumbnail(canvas, sp); canvas.dataset.done = '1'; }
      thumbObserver.unobserve(canvas);
    }
  }, { rootMargin: '200px' });

  function topAura(sp) {
    let best = null;
    for (const eq of sp.equipment) {
      if (!eq.aura) continue;
      const rank = RARITY_META[eq.rarity]?.rank || 0;
      if (!best || rank > best.rank) best = { rarity: eq.rarity, rank, aura: eq.aura };
    }
    return best;
  }
  function filtered() {
    const q = filters.query.trim().toLowerCase();
    const list = species.filter((s) => {
      if (q && !(s.name.toLowerCase().includes(q) || String(s.id) === q || s.types.some((t) => t.toLowerCase().includes(q)))) return false;
      if (filters.type && !s.types.includes(filters.type)) return false;
      if (filters.form && s.form !== filters.form) return false;
      if (filters.size && s.size !== filters.size) return false;
      if (filters.category && s.category !== filters.category) return false;
      if (filters.region && s.region !== filters.region) return false;
      return true;
    });
    if (filters.sort === 'bst') list.sort((a, b) => b.bst - a.bst || a.id - b.id);
    else if (filters.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }

  function renderGrid() {
    const list = filtered(), shown = list.slice(0, filters.limit);
    $('#result-count').textContent = `Menampilkan ${shown.length} dari ${list.length} Monsekai · Tertangkap ${state.dexCaught.length}`;
    const active = [filters.type, TYPE_META_EQ[filters.form]?.label, SIZE_META[filters.size]?.label, filters.category, filters.region].filter(Boolean);
    $('#active-filters').textContent = active.join(' · ');
    const frag = document.createDocumentFragment();
    for (const s of shown) {
      const card = document.createElement('button');
      card.className = 'card';
      const aura = topAura(s);
      if (aura) card.classList.add(`aura-${aura.rarity}`);
      const badge = s.category === 'Pencipta' || s.category === 'Legendary' || s.category === 'Mythic' || s.category === 'Starter'
        ? `<span class="card-badge badge-${s.category}">${s.category === 'Pencipta' ? 'PENCIPTA' : s.category.toUpperCase()}</span>` : '';
      const mark = state.dexCaught.includes(s.id) ? '✔' : state.dexSeen.includes(s.id) ? '◉' : '';
      card.innerHTML = `
        ${badge}<span class="card-id">#${String(s.id).padStart(4, '0')} ${mark}</span>
        <canvas data-id="${s.id}" width="120" height="120"></canvas>
        <div class="card-name">${esc(s.name)}</div>
        <div class="card-meta">${TYPE_META_EQ[s.form]?.icon || '•'} ${TYPE_META_EQ[s.form]?.label || s.form} · ${SIZE_META[s.size]?.label || s.size} · ${s.regionName}</div>
        <div class="chips">${s.types.map(typeChip).join('')}</div>`;
      card.addEventListener('click', () => openDetail(s));
      frag.append(card);
    }
    $('#dex-grid').replaceChildren(frag);
    for (const c of $('#dex-grid').querySelectorAll('canvas')) thumbObserver.observe(c);
    $('#load-more').hidden = shown.length >= list.length;
    $('#load-more').textContent = `Muat ${Math.min(48, list.length - shown.length)} lagi`;
  }

  let searchTimer;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { filters.query = e.target.value; filters.limit = 48; renderGrid(); }, 120);
  });
  for (const [sel, key] of [['#filter-type', 'type'], ['#filter-form', 'form'], ['#filter-size', 'size'], ['#filter-category', 'category'], ['#filter-region', 'region'], ['#sort', 'sort']]) {
    $(sel).addEventListener('change', (e) => { filters[key] = e.target.value; filters.limit = 48; renderGrid(); });
  }
  $('#load-more').addEventListener('click', () => { filters.limit += 48; renderGrid(); });

  // ---------------- Sistem petualangan & menu ----------------
  let overworld, battle, saveMenu, partyBag, welcomeShown = false;

  battle = initBattle(state, dex, {
    onEnd: ({ faint }) => {
      if (faint) {
        healAll(state);
        movePlayerTo(state, 'desa-lumut', 20, 17);
        partyBag.notify('Tim dibawa pulang ke Desa Lumut dan dipulihkan.');
      }
      overworld.updateHud();
      renderGrid();
      renderItems();
    },
  });
  saveMenu = initSaveMenu({
    getSnapshot: () => state.started ? snapshot(state) : null,
    applySnapshot: (data) => {
      battle.abort();
      applySnapshot(state, data);
      overworld.updateHud();
      renderGrid(); renderItems(); saveMenu.refresh();
    },
  });
  $('#battle-save').onclick = () => saveMenu.open();
  partyBag = initPartyBag(state, { onChange: () => { overworld.updateHud(); renderItems(); renderGrid(); } });
  overworld = initOverworld({ battle, saveMenu, partyBag });

  function switchTab(name) {
    const playing = name === 'adventure';
    for (const t of document.querySelectorAll('.tab')) t.classList.toggle('active', t.dataset.tab === name);
    for (const v of document.querySelectorAll('.view')) v.classList.toggle('active', v.id === `view-${name}`);
    document.body.classList.toggle('playing', playing);
    document.body.classList.remove('menu-open');
    overworld.setActive(playing);
    if (name === 'save') saveMenu.refresh();
    if (name === 'items') renderItems();
    if (playing && !state.started && !welcomeShown) {
      welcomeShown = true;
      overworld.openStarter();
    }
  }
  for (const tab of document.querySelectorAll('.tab')) tab.addEventListener('click', () => switchTab(tab.dataset.tab));

  // Menu utama hanya tampil saat tombol melayang ☰ (atau M / Esc) ditekan
  $('#btn-shell').onclick = () => {
    document.body.classList.add('playing');
    document.body.classList.toggle('menu-open');
  };
  $('#btn-shell-close').onclick = () => document.body.classList.remove('menu-open');
  window.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('playing')) return;
    if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
      if (!saveMenu.isOpen() && !partyBag.isOpen() && $('#starter-modal').hidden && $('#battle-overlay').hidden) {
        e.preventDefault();
        document.body.classList.toggle('menu-open');
      }
    }
  });

  function renderItems() {
    const cat = $('#item-cat').value;
    const list = ITEMS.filter((i) => !cat || i.category === cat);
    const owned = Object.entries(state.bag).filter(([, q]) => q > 0);
    $('#bag-summary').textContent = `Isi tas: ${owned.length ? owned.map(([id, q]) => `${ITEMS.find((i) => i.id === id)?.name || id} ×${q}`).join(' · ') : 'kosong'} · Bola Elemen: ${ballCount(state)}`;
    $('#item-grid').innerHTML = list.map((i) => `
      <div class="item-card ${(state.bag[i.id] || 0) > 0 ? 'has-item' : ''}">
        <h4><span class="item-icon">${i.icon}</span>${esc(i.name)} ${(state.bag[i.id] || 0) > 0 ? `<b style="color:#5cd68a">×${state.bag[i.id]}</b>` : ''}</h4>
        <div class="item-meta">${ITEM_CATEGORIES[i.category].label}${i.catchRate ? ` · Tangkap ×${i.catchRate}` : ''}${i.heal ? ` · +${i.heal} HP` : ''}${i.price ? ` · ${i.price} koin` : ''}</div>
        <p>${esc(i.desc)}</p>
      </div>`).join('');
  }
  $('#item-cat').addEventListener('change', renderItems);

  buildTypeMatrix();
  buildGearView(dex);
  initMap(dex, {
    onOpenSpecies: (id) => openDetail(byId.get(id)),
    onShowRegionInDex: (regionId) => {
      filters.region = regionId; filters.limit = 48;
      $('#filter-region').value = regionId;
      renderGrid();
      switchTab('dex');
    },
  });
  renderGrid(); renderItems();
  switchTab('adventure');

  // ---------------- Detail + Stage ----------------
  let stageCtrl = null;

  function openDetail(sp) {
    $('#detail').hidden = false;
    $('#detail-head-id').textContent = `#${String(sp.id).padStart(4, '0')} · ${sp.category.toUpperCase()}${sp.creator ? ' · TIDAK DAPAT DITANGKAP' : ''}`;
    $('#detail-body').innerHTML = detailHtml(sp);
    $('#detail-body').scrollTop = 0;
    stageCtrl = setupStage(sp);
    $('#back').onclick = () => {
      if (stageCtrl) stageCtrl.destroy();
      stageCtrl = null;
      $('#detail').hidden = true;
      renderGrid();
    };
  }

  function equipHtml(eq, i) {
    const col = RARITY_META[eq.rarity]?.color || eq.color || '#fff';
    const tag = eq.unique ? 'UNIK' : eq.slot === 'kepala' ? 'KEPALA' : 'BADAN';
    const aura = eq.aura ? `<span class="aura-tag" style="background:${AURA_META[eq.aura].color};color:#101320" title="${AURA_META[eq.aura].desc}">${AURA_META[eq.aura].icon} ${AURA_META[eq.aura].name}</span>` : '';
    return `<button class="equip-item ${eq.aura ? `aura-${eq.rarity}` : ''}" data-slot="${i}">
      <span><b style="color:${col}">${esc(eq.name)}</b>
        <small>${tag} · ${TYPE_META_EQ[eq.type]?.label || eq.type} ${SIZE_META[eq.size].label} · ${RARITY_META[eq.rarity].stars || '?'}★ ${eq.rarity} · ${eq.effect}</small>${aura}</span>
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
    const moves = sp.moves.map((m) => {
      const em = masteryEmblem(m, m.kind === 'damage');
      return `<div class="move ${em.flameClass}">
        <b style="color:${TYPE_META[m.type].color}">${em.flame ? `<span class="move-flame">${em.flame}</span> ` : ''}${esc(m.name)}${em.eye ? ' 👁' : ''}</b>
        <small>${m.type} · ${m.category} · Pwr ${m.power} · Acc ${m.accuracy}%${m.effect ? ' · ' + m.effect : ''} · Pemahaman: ${em.label}</small></div>`;
    }).join('');
    const totalBonus = sp.equipment.reduce((a, e) => a + e.bonus, 0);
    const aura = topAura(sp);
    const owned = state.dexCaught.includes(sp.id) ? '✔ Tertangkap' : state.dexSeen.includes(sp.id) ? '◉ Terlihat' : 'Belum ditemui';
    return `
      <div class="detail-title">
        <h2>${esc(sp.name)} <span style="color:var(--muted);font-size:14px">#${String(sp.id).padStart(4, '0')}</span></h2>
        <div class="chips">${sp.types.map(typeChip).join('')}${aura ? `<span class="aura-tag" style="background:${AURA_META[aura.aura].color};color:#101320">${AURA_META[aura.aura].icon} ${AURA_META[aura.aura].name}</span>` : ''}</div>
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
          <span style="font-size:11px;color:var(--muted)">WASD / Panah · Ketuk layar = serang · ${owned}</span>
        </div>
      </div>
      <div class="dpad" id="dpad">
        <button class="up" data-dir="up">▲</button><button class="left" data-dir="left">◀</button>
        <button class="right" data-dir="right">▶</button><button class="down" data-dir="down">▼</button>
      </div>
      <p class="desc">${esc(sp.dexEntry)}</p>
      ${sp.creator ? '<div class="panel" style="border-color:#ffffff"><h3>⭑ Pencipta Dunia Monsekai</h3><p class="section-note" style="margin:0;color:#fff">Wujud dari Bola Putih / Kotak Hitam yang menciptakan dunia. Hanya muncul dalam cerita quest, <b>tidak dapat ditangkap</b> maupun dilawan.</p></div>' : ''}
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
      <div class="panel"><h3>IV / EV / Stat Dasar</h3><div class="iv-grid">${ivEv}</div></div>
      <div class="panel">
        <h3>Equipment · Total +${totalBonus}% Damage Skill</h3>
        <p class="section-note" style="margin-bottom:8px">3 tier tertinggi memiliki aura khas: <b>Epik = Arcana ✧</b>, <b>Legendaris = Surya ☀</b>, <b>Mitos = Primordial ✺</b>. Equipment unik Legendary hanya tier Mitos; Mythic memiliki Legendaris + Mitos.</p>
        <div class="equip-list" id="equip-list">${sp.equipment.map(equipHtml).join('')}</div>
        <div class="roll-bar">
          <span class="ball-count">◉ Bola Elemen di Tas: <b id="ball-count">${ballCount(state)}</b></span>
          <button class="mode-btn attack" id="roll-kepala">Roll Kepala (1)</button>
          <button class="mode-btn attack" id="roll-badan">Roll Badan (1)</button>
        </div>
      </div>
      <div class="panel"><h3>Keefektifan Tipe (Penyerang → ${esc(sp.name)})</h3><div class="eff-grid">${eff}</div></div>
      <div class="panel"><h3>Jurus & Pemahaman Skill (Tersembunyi)</h3><div class="moves">${moves}</div></div>`;
  }

  function setupStage(sp) {
    const canvas = $('#stage'), ctx = canvas.getContext('2d');
    const mover = new SmoothMover({ bounds: { x: -100, y: -42, w: 200, h: 84 } });
    const particles = new ParticleSystem(), attackFx = new AttackFX();
    const equipment = sp.equipment.map((e) => ({ ...e }));
    const input = { up: false, down: false, left: false, right: false };
    let mode = 'idle', showGear = true, highlightSlot = null, time = 0, last = performance.now(), raf = 0, W = 320, H = 200;

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth || 320; H = canvas.clientHeight || 200;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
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
    $('#toggle-gear').onclick = (e) => { showGear = !showGear; e.currentTarget.textContent = `Gear: ${showGear ? 'ON' : 'OFF'}`; };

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
      if (ballCount(state) <= 0) { $('#ball-count').textContent = '0'; partyBag.notify('Bola Elemen habis!'); return; }
      const rolled = rollWithElementBall(sp.form, sp.size, slot);
      const idx = equipment.findIndex((e) => e.slot === slot);
      equipment[idx] = { ...rolled };
      consumeItem(state, 'bola-elemen');
      $('#ball-count').textContent = String(ballCount(state));
      syncEquipUi(); renderItems();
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
    const onKeyUp = (e) => { const k = keyMap[e.key] || keyMap[e.key.toLowerCase?.()]; if (k) input[k] = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    for (const btn of document.querySelectorAll('#dpad button')) {
      const dir = btn.dataset.dir;
      const on = (e) => { e.preventDefault(); input[dir] = true; };
      const off = (e) => { e.preventDefault(); input[dir] = false; };
      btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off); btn.addEventListener('pointerleave', off);
    }
    canvas.addEventListener('pointerdown', () => setMode('attack'));

    function frame(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now; time += dt;
      const activeInput = mode === 'walk' ? input : { up: false, down: false, left: false, right: false };
      const mv = mover.update(dt, activeInput);
      if (mv.stepped && mv.speed > 20) particles.dust(W / 2 + mover.x, H * 0.52 + 86 + mover.y, sp.palette.secondary);
      if (mover.moving && Math.sin(time * 22) > 0.7) particles.trail(W / 2 + mover.x, H * 0.52 + mover.y, sp.palette.primary);
      const atk = attackFx.update(dt, particles, { x: W / 2 + mover.x, y: H * 0.52 + mover.y });
      ctx.clearRect(0, 0, W, H);
      ctx.save(); ctx.strokeStyle = 'rgba(95,224,255,0.09)'; ctx.lineWidth = 1;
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
      const f = $('#gear-form').value, s = $('#gear-size').value;
      const items = dexData.equipmentCatalog.filter((g) => (!f || g.type === f) && (!s || g.size === s));
      grid.innerHTML = items.map((g) => `
        <div class="gear-card ${g.aura ? `aura-${g.rarity}` : ''}" style="border-color:${RARITY_META[g.rarity].color}">
          <h4 style="color:${RARITY_META[g.rarity].color}">${esc(g.name)}</h4>
          <div class="gear-sub">${g.unique ? '★ EQUIPMENT UNIK' : g.slot.toUpperCase()} · ${TYPE_META_EQ[g.type]?.label || 'Unik'} ${SIZE_META[g.size]?.label || '—'} · ${RARITY_META[g.rarity]?.stars || '?'}★ ${g.rarity}${g.owner ? ' · ' + esc(g.owner) : ''}${g.aura ? ` · ${AURA_META[g.aura].icon} ${AURA_META[g.aura].name}` : ''}</div>
          <div class="gear-sub">${esc(g.effect)}</div>
          <div class="gear-stats"><span>+${g.bonus}% Damage Skill</span></div>
        </div>`).join('');
    }
    $('#gear-form').addEventListener('change', draw);
    $('#gear-size').addEventListener('change', draw);
    draw();
  }
}
