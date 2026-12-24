// Menu Partai / Tas / Quest di overworld: pakai item, lihat pemahaman jurus & flame/👁.
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { TYPE_META } from '../data/typeChart.js';
import { masteryEmblem } from '../data/mastery.js';
import { useFieldItem, healAll } from '../game/state.js';
import { questSummary, QUEST_DEFS } from '../game/quests.js';
import { renderThumbnail } from '../engine/renderer.js';

export function initPartyBag(state, { onChange }) {
  const overlay = document.querySelector('#ow-menu');
  const body = document.querySelector('#ow-menu-body');
  const closeBtn = document.querySelector('#ow-menu-close');
  let tab = 'party', selected = 0, open = false;

  function close() { open = false; overlay.hidden = true; if (onChange) onChange(); }
  closeBtn.onclick = close;
  document.querySelector('#btn-menu').onclick = () => openMenu('party');

  function openMenu(which = 'party') {
    tab = which || 'party';
    open = true;
    overlay.hidden = false;
    render();
  }

  function render() {
    for (const b of document.querySelectorAll('#ow-menu-tabs button')) b.classList.toggle('active', b.dataset.tab === tab);
    if (tab === 'party') renderParty();
    else if (tab === 'bag') renderBag();
    else renderQuest();
  }
  for (const b of document.querySelectorAll('#ow-menu-tabs button')) b.onclick = () => { tab = b.dataset.tab; render(); };

  function renderParty() {
    const mons = state.party;
    if (!mons.length) { body.innerHTML = '<p class="section-note">Belum ada Monsekai. Bicara dengan Penjaga Desa Rangkai untuk memilih starter.</p>'; return; }
    const m = mons[Math.min(selected, mons.length - 1)];
    const sp = state.byId.get(m.speciesId);
    const pct = Math.max(0, Math.round((m.hp / m.stats.hp) * 100));
    body.innerHTML = `
      <div class="party-strip">${mons.map((p, i) => `
        <button class="party-chip ${i === selected ? 'active' : ''}" data-party="${i}">
          <canvas data-thumb="${p.speciesId}" width="56" height="56"></canvas>
          <b>${p.name}</b><small>Lv.${p.level} · ${p.hp}/${p.stats.hp}</small>
          <div class="mini-track"><div style="width:${Math.round(p.hp / p.stats.hp * 100)}%"></div></div>
        </button>`).join('')}
      </div>
      <div class="panel">
        <div class="detail-title"><h3>${m.name} <small>Lv.${m.level}</small></h3>
          <div class="chips">${sp.types.map((t) => `<span class="chip" style="background:${TYPE_META[t].color}">${t}</span>`).join('')}</div></div>
        <div class="kv"><span>HP <b>${m.hp}/${m.stats.hp}</b></span><span>ATK <b>${m.stats.atk}</b></span><span>DEF <b>${m.stats.def}</b></span><span>SP.ATK <b>${m.stats.spa}</b></span><span>SP.DEF <b>${m.stats.spd}</b></span><span>SPE <b>${m.stats.spe}</b></span></div>
        <h3 style="margin-top:12px">Jurus & Pemahaman Skill (tersembunyi)</h3>
        <div class="moves">${m.moves.map((mv) => {
          const em = masteryEmblem(mv, mv.kind === 'damage');
          return `<div class="move ${em.flameClass}">
            <b style="color:${TYPE_META[mv.type].color}">${em.flame ? '<span class="move-flame">' + em.flame + '</span> ' : ''}${mv.name}${em.eye ? ' ' + em.eye : ''}</b>
            <small>${mv.type} · ${mv.kind === 'status' ? 'Status' : `Pwr ${mv.power}`} · PP ${mv.pp}/${mv.maxPp} · ${em.label} (${em.percent}%)</small>
          </div>`;
        }).join('')}</div>
      </div>`;
    for (const c of body.querySelectorAll('canvas[data-thumb]')) {
      renderThumbnail(c, state.byId.get(Number(c.dataset.thumb)), { width: 56, height: 56 });
    }
    for (const b of body.querySelectorAll('[data-party]')) b.onclick = () => { selected = Number(b.dataset.party); render(); };
  }

  function renderBag() {
    const entries = ITEMS.filter((i) => (state.bag[i.id] || 0) > 0);
    body.innerHTML = `
      <div class="bag-tools"><button class="mode-btn" id="heal-team">✚ Pulihkan Tim (di rumah / warga)</button>
      <span class="section-note" style="margin:0">Pakai item pada Monsekai terpilih (<b>${state.party[selected]?.name || '—'}</b>).</span></div>
      ${entries.length ? `<div class="bag-list">${entries.map((it) => `
        <div class="bag-row">
          <span class="bag-icon">${it.icon}</span>
          <div class="bag-info"><b>${it.name}</b> <em>×${state.bag[it.id]}</em><small>${it.desc}</small></div>
          <button class="mode-btn" data-use="${it.id}" ${!it.field ? 'disabled' : ''}>Pakai</button>
        </div>`).join('')}</div>` : '<p class="section-note">Tas kosong.</p>'}
      <p class="section-note" style="margin-top:10px">Total ${entries.length} jenis item dari ${ITEMS.length} katalog item Monsekai.</p>`;
    const healBtn = document.querySelector('#heal-team');
    if (healBtn) healBtn.onclick = () => { healAll(state); notify('Seluruh tim dipulihkan!'); render(); };
    for (const b of body.querySelectorAll('[data-use]')) b.onclick = () => {
      const res = useFieldItem(state, b.dataset.use, state.party[selected]);
      notify(res.msg);
      render();
      if (onChange) onChange();
    };
  }

  function renderQuest() {
    body.innerHTML = `
      <div class="panel"><h3>Quest Aktif</h3><p class="quest-note">${questSummary(state)}</p></div>
      <div class="panel"><h3>Riwayat Quest</h3>
        ${QUEST_DEFS.map((q) => `<div class="quest-row ${state.quests.completed.includes(q.id) ? 'done' : ''}">
          <span>${state.quests.completed.includes(q.id) ? '✔' : state.quests.active === q.id ? '▸' : '·'}</span>
          <div><b>${q.title}</b><small>${q.desc}</small></div>
        </div>`).join('')}
      </div>
      <div class="panel"><h3>Dunia Terbuka</h3>
        <p class="section-note" style="margin:0">${state.dex.meta.regions.filter((r) => r.open).map((r) => r.name).join(' · ')}</p>
      </div>`;
  }

  function notify(msg) {
    const el = document.querySelector('#ow-toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(notify._t);
    notify._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  return { openMenu, close, isOpen: () => open, notify };
}
