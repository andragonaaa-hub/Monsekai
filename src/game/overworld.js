// Overworld GBA-style 32px tile: desa, rumah, rute & hutan dengan kamera, NPC,
// quest, rumput liar, pertarungan, dan menu yang bisa dipanggil kapan saja.
// Optimasi render: texture atlas (tile disusun sekali) + batch draw WebGL2 (GPU)
// dengan fallback Canvas2D atlas (tanpa redraw prosedural per-tile per-frame).
import { TS, TILE, tileInfo, drawTile } from './tiles.js';
import { getMap, dirDelta } from './maps.js';
import { state, STARTER_IDS, advanceQuest, healAll, movePlayerTo } from './state.js';
import { questSummary } from './quests.js';
import { renderThumbnail } from '../engine/renderer.js';
import { createGLBatch } from '../engine/webgl.js';
import { buildTileAtlas, getTileRect } from '../engine/atlas.js';

const $ = (s) => document.querySelector(s);
const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
const STEP_TIME = 0.135;

export function initOverworld({ battle, saveMenu, partyBag }) {
  const canvas = $('#ow-canvas');
  // WebGL2 batch renderer (GPU). Fallback ke Canvas2D + atlas bila tidak tersedia.
  const glr = createGLBatch(canvas);
  if (document.documentElement) document.documentElement.dataset.renderer = glr ? 'webgl2' : 'canvas2d';
  const ctx = glr ? null : canvas.getContext('2d');
  // Overlay 2D offscreen untuk entitas (pemain/NPC/marker) saat mode WebGL.
  const entCanvas = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
  const entCtx = entCanvas ? entCanvas.getContext('2d') : null;
  let entTex = null;
  const dlg = $('#ow-dialogue');
  const starter = $('#starter-modal');
  let W = 640, H = 400, dpr = 1;
  let time = 0, last = performance.now(), raf = 0;
  let moving = false, fromX = 0, fromY = 0, toX = 0, toY = 0, moveT = 0;
  let moveDir = 'down', holdTimer = 0, warpCooldown = 0;
  let dialogueQueue = [], dialogueCb = null, dialogueOpen = false;
  let input = { up: false, down: false, left: false, right: false };
  let active = false;
  // Referensi desain karakter (opsional). Jika file ada, dipakai sebagai sprite pemain.
  const playerImg = (typeof Image !== 'undefined') ? new Image() : null;
  let playerImgOk = false;
  if (playerImg) {
    playerImg.onload = () => { playerImgOk = playerImg.naturalWidth > 0; };
    playerImg.onerror = () => { playerImgOk = false; };
    playerImg.src = 'assets/sprites/character-ref-rawpixel.jpg';
  }

  // ---- Texture atlas (dibangun sekali, dipakai semua frame) ----
  // Kumpulkan semua char tile yang dipakai peta + ground fallback.
  const ALL_TILE_CHARS = Object.keys(TILE);
  const tileAtlas = buildTileAtlas(ALL_TILE_CHARS, 4);
  const atlasImg = tileAtlas.canvas; // OffscreenCanvas/Canvas (sumber texture)
  let atlasTex = null; // WebGL texture
  function ensureAtlasTexture() {
    if (!glr || atlasTex) return;
    atlasTex = glr.createTexture(atlasImg);
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth || window.innerWidth || 640;
    H = canvas.clientHeight || window.innerHeight || 400;
    const nw = Math.round(W * dpr), nh = Math.round(H * dpr);
    if (canvas.width !== nw || canvas.height !== nh) { canvas.width = nw; canvas.height = nh; }
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
    } else if (glr) {
      glr.resize(W, H, dpr);
    }
    if (entCanvas) {
      if (entCanvas.width !== nw || entCanvas.height !== nh) { entCanvas.width = nw; entCanvas.height = nh; }
      if (entCtx) { entCtx.setTransform(dpr, 0, 0, dpr, 0, 0); entCtx.imageSmoothingEnabled = true; }
    }
  }
  window.addEventListener('resize', resize);
  resize();

  function setActive(v) { active = v; if (v) { resize(); updateHud(); } }
  function npcAt(map, x, y) { return map.npcs.find((n) => n.x === x && n.y === y); }
  function walkable(map, x, y) {
    if (y < 0 || y >= map.grid.length || x < 0 || x >= map.grid[0].length) return false;
    const info = tileInfo(map.grid[y][x]);
    if (!info.walk) return false;
    if (npcAt(map, x, y)) return false;
    return true;
  }

  function showToast(msg) { partyBag.notify(msg); }
  function updateHud() {
    const map = getMap(state.player.mapId);
    $('#ow-map-name').textContent = `${map.name} · ${state.region}`;
    $('#ow-quest').textContent = questSummary(state);
    $('#ow-party-hp').innerHTML = state.party.length
      ? state.party.map((m) => `<span class="hud-mon ${m.hp <= 0 ? 'faint' : ''}">${m.name} <b>${m.hp}/${m.stats.hp}</b></span>`).join('')
      : '<span class="hud-mon">Pilih starter dari Penjaga Desa</span>';
    $('#ow-bag-count').textContent = `🎒 ${Object.values(state.bag).reduce((a, b) => a + b, 0)} item`;
  }

  // ---------------- Dialog ----------------
  function say(lines, cb = null) {
    dialogueQueue = (Array.isArray(lines) ? lines : [lines]).map((text) =>
      typeof text === 'string' ? { speaker: '', text } : text);
    dialogueCb = cb;
    dialogueOpen = true;
    dlg.hidden = false;
    nextDialogue();
  }
  function nextDialogue() {
    if (!dialogueQueue.length) {
      dialogueOpen = false; dlg.hidden = true;
      const cb = dialogueCb; dialogueCb = null;
      if (cb) cb();
      return;
    }
    const line = dialogueQueue.shift();
    $('#dlg-speaker').textContent = line.speaker || 'Monsekai';
    $('#dlg-text').textContent = line.text;
    $('#dlg-next').textContent = dialogueQueue.length ? 'Lanjut ▸' : 'Tutup ▸';
  }
  $('#dlg-box').onclick = nextDialogue;
  $('#dlg-next').onclick = nextDialogue;

  // ---------------- Starter ----------------
  function openStarter() {
    $('#starter-cards').innerHTML = STARTER_IDS.map((id) => {
      const sp = state.byId.get(id);
      return `<button class="starter-card" data-starter="${id}">
        <canvas data-id="${id}" width="120" height="120"></canvas>
        <b>${sp.name}</b><small>${sp.types.join(' · ')}</small>
        <span>${sp.dexEntry.slice(0, 92)}…</span>
      </button>`;
    }).join('');
    for (const c of $('#starter-cards').querySelectorAll('canvas')) {
      renderThumbnail(c, state.byId.get(Number(c.dataset.id)), { width: 120, height: 120 });
    }
    for (const b of $('#starter-cards').querySelectorAll('[data-starter]')) b.onclick = () => {
      const sp = state.byId.get(Number(b.dataset.starter));
      starter.hidden = true;
      if (state.started) return;
      state.party.push(makeStarter(sp));
      state.dexSeen.push(sp.id); state.dexCaught.push(sp.id);
      state.started = true;
      const rewards = advanceQuest(state, 'q-starter');
      updateHud();
      say([
        { speaker: 'Penjaga Rangkai', text: `${sp.name} memilihmu sebagai pendamping! Ini Bola Elemen tambahan untuk perjalananmu.` },
        ...rewards.map((r) => ({ speaker: 'Hadiah Quest', text: r })),
        { speaker: 'Penjaga Rangkai', text: 'Tangkap 3 Monsekai liar di rumput tinggi, lalu kembali kepadaku.' },
      ]);
    };
    starter.hidden = false;
  }
  $('#starter-close').onclick = () => { starter.hidden = true; };

  function makeStarter(sp) {
    return {
      uid: Date.now(), speciesId: sp.id, name: sp.name, level: 5, xp: 0, status: null,
      stats: { ...sp.effectiveStats }, hp: sp.effectiveStats.hp, _baseStats: sp.baseStats,
      equipment: sp.equipment.map((e) => ({ ...e })),
      moves: sp.moves.slice(0, 4).map((m) => ({
        ...m, pp: 18, maxPp: 18, mastery: { uses: 0, tier: 1, swaps: 0 },
      })),
    };
  }

  // ---------------- Warps & Interact ----------------
  function warp(mapId, x, y) {
    movePlayerTo(state, mapId, x, y);
    moving = false; warpCooldown = 0.45;
    input = { up: false, down: false, left: false, right: false };
    updateHud();
    const map = getMap(mapId);
    showToast(`📍 ${map.name}`);
  }

  function tryWarp(x, y) {
    if (warpCooldown > 0) return false;
    const map = getMap(state.player.mapId);
    const w = (map.warps || []).find((v) => v.x === x && v.y === y);
    if (!w) return false;
    if (w.requireQuest && !state.quests.completed.includes(w.requireQuest)) {
      say([{ speaker: 'Pintu Terkunci', text: 'Pintu ini disegel oleh kekuatan Pencipta. Selesaikan quest utama untuk membukanya.' }]);
      return true;
    }
    warp(w.to, w.toX, w.toY);
    return true;
  }

  function talkTo(npc) {
    const role = npc.role;
    if (!state.started && role === 'quest') { openStarter(); return; }
    if (role === 'heal') {
      healAll(state); updateHud();
      say([...npc.dialog, { speaker: 'Tim Monsekai', text: '✨ Seluruh HP, status, dan PP dipulihkan!' }]);
      return;
    }
    if (role === 'creator') {
      const fresh = !state.quests.completed.includes('q-hutan');
      const rewards = fresh ? advanceQuest(state, 'q-hutan') : [];
      if (fresh && !state.dexSeen.includes(1153)) { state.dexSeen.push(1153, 1154); }
      if (fresh && !state.dexCaught.includes(1153)) { state.dexCaught.push(1153, 1154); }
      updateHud();
      say([
        ...npc.dialog,
        { speaker: 'Alba Sphaera', text: 'Aku adalah Bola Putih, yang meniupkan napas ke dalam setiap makhluk.' },
        { speaker: 'Ater Cubus', text: 'Aku adalah Kotak Hitam, yang menetapkan batas antara dunia dan takdir. Keduanya tak dapat ditangkap.' },
        ...rewards.map((r) => ({ speaker: 'Penemuan', text: r })),
      ]);
      return;
    }
    if (role === 'quest') {
      const active = state.quests.active;
      if (active === 'q-tangkap-3' && (state.quests.counters.caughtWild || 0) >= 3) {
        const rewards = advanceQuest(state, 'q-tangkap-3');
        updateHud();
        say([{ speaker: npc.name, text: 'Luar biasa! Tiga Monsekai sudah bergabung denganmu. Ini bekal untuk menembus Hutan Lumut.' },
          ...rewards.map((r) => ({ speaker: 'Hadiah Quest', text: r }))]);
        return;
      }
      if (active === 'q-pencipta' && state.quests.completed.includes('q-hutan')) {
        const rewards = advanceQuest(state, 'q-pencipta');
        updateHud();
        say([{ speaker: npc.name, text: 'Kau melihat dua Pencipta... Maka kitab itu kini terbuka untukmu.' },
          ...rewards.map((r) => ({ speaker: 'Hadiah Quest', text: r }))]);
        return;
      }
      if (active === 'q-hutan') {
        say([{ speaker: npc.name, text: 'Pergi ke timur melewati Jalan Lumut menuju Hutan Lumut. Di tengah hutan berdiri altar bercahaya.' }]);
        return;
      }
      if (active === 'q-starter') { openStarter(); return; }
    }
    say(npc.dialog.map((text) => ({ speaker: npc.name, text })));
  }

  function interact() {
    if (dialogueOpen || moving || !active || battle.isActive() || saveMenu.isOpen() || partyBag.isOpen() || !$('#starter-modal').hidden) return;
    const [dx, dy] = dirDelta(state.player.dir);
    const tx = state.player.x + dx, ty = state.player.y + dy;
    const map = getMap(state.player.mapId);
    const npc = npcAt(map, tx, ty);
    if (npc) { talkTo(npc); return; }
    const ch = map.grid[ty]?.[tx];
    if (ch === 'd' || ch === 'G') { tryWarp(tx, ty); return; }
    if (ch === 's') {
      say([{ speaker: 'Papan Petunjuk Desa Lumut',
        text: '↑ Rumah Penjaga & Warga · ↓ Jalan Lumut → Hutan Lumut · → Pondok Terkunci. Rumput tinggi = Monsekai liar.' }]);
      return;
    }
    if (ch === 'C') { talkTo(map.npcs.find((n) => n.role === 'creator') || { name: 'Altar', role: 'creator', dialog: ['Cahaya para Pencipta memancar.'] }); return; }
    if (ch === 'L') { say([{ speaker: 'Lentera Desa', text: 'Api lentera ini tak pernah padam sejak Bola Putih pertama kali menyinari Desa Lumut.' }]); return; }
    if (ch === 'p') { say([{ speaker: 'Perabot', text: 'Meja kayu berdebu dengan ukiran lama para penjelajah.' }]); return; }
    const w = (map.warps || []).find((v) => v.x === state.player.x && v.y === state.player.y);
    if (w) tryWarp(state.player.x, state.player.y);
  }

  // ---------------- Movement & Encounter ----------------
  function startStep(dir) {
    if (moving || dialogueOpen || !active || battle.isActive()) return;
    if (saveMenu.isOpen() || partyBag.isOpen() || !$('#starter-modal').hidden) return;
    moveDir = dir;
    state.player.dir = dir;
    const [dx, dy] = dirDelta(dir);
    const tx = state.player.x + dx, ty = state.player.y + dy;
    const map = getMap(state.player.mapId);
    if (!walkable(map, tx, ty)) return;
    fromX = state.player.x; fromY = state.player.y;
    toX = tx; toY = ty; moveT = 0; moving = true;
  }

  function finishStep() {
    moving = false;
    state.player.x = toX; state.player.y = toY;
    state.player.steps++;
    if (state.repelSteps > 0) state.repelSteps--;
    const map = getMap(state.player.mapId);
    if (tryWarp(toX, toY)) return;
    const info = tileInfo(map.grid[toY][toX]);
    if (info.grass && map.encounters && state.repelSteps <= 0 && state.party.length) {
      if (Math.random() < map.encounters.rate) startEncounter(map);
    }
    updateHud();
  }

  function startEncounter(map) {
    const pool = state.dex.species.filter((s) => s.region === map.region && s.category === 'Normal' && s.catchable);
    if (!pool.length) return;
    const sp = pool[Math.floor(Math.random() * pool.length)];
    const [lo, hi] = map.encounters.level;
    const level = lo + Math.floor(Math.random() * (hi - lo + 1));
    battle.start(sp, level);
  }

  const onKeyDown = (e) => {
    if (!active || battle.isActive()) return;
    const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()];
    if (k) { e.preventDefault(); input[k] = true; }
    else if (e.key === 'Enter' || e.key === ' ') {
      if (dialogueOpen) { e.preventDefault(); nextDialogue(); }
      else if ($('#starter-modal').hidden && !saveMenu.isOpen() && !partyBag.isOpen()) { e.preventDefault(); interact(); }
    }
  };
  const onKeyUp = (e) => {
    const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()];
    if (k) input[k] = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  for (const btn of document.querySelectorAll('#ow-dpad button')) {
    const dir = btn.dataset.dir;
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); startStep(dir); input[dir] = true; });
    btn.addEventListener('pointerup', () => { input[dir] = false; });
    btn.addEventListener('pointerleave', () => { input[dir] = false; });
    btn.addEventListener('pointercancel', () => { input[dir] = false; });
  }
  $('#ow-action').onclick = interact;
  $('#btn-save-top').onclick = () => saveMenu.open();

  // Swipe gestur di layar sentuh
  let touchStart = null;
  canvas.addEventListener('pointerdown', (e) => { touchStart = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!touchStart) return;
    const dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) < 20) { interact(); return; }
    startStep(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });

  // ---------------- Render ----------------
  function drawTrainer(c, cx, cy, dir, walk) {
    const bob = walk ? Math.sin(time * 18) * 2 : Math.sin(time * 2.5) * 1;
    c.save();
    c.translate(cx, cy + bob);
    const sh = c.createRadialGradient(0, 12, 1, 0, 12, 14);
    sh.addColorStop(0, 'rgba(0,0,0,0.48)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sh;
    c.beginPath(); c.ellipse(0, 12, 13, 5, 0, 0, Math.PI * 2); c.fill();

    // Jika ada referensi gambar karakter (assets/sprites/character-ref-rawpixel.jpg), pakai itu.
    if (playerImgOk) {
      const h = 40, w = Math.max(20, Math.round(h * (playerImg.naturalWidth / Math.max(1, playerImg.naturalHeight))));
      c.imageSmoothingEnabled = true;
      c.save();
      if (dir === 'left') { c.scale(-1, 1); c.drawImage(playerImg, -w / 2, -28, w, h); }
      else c.drawImage(playerImg, -w / 2, -28, w, h);
      c.restore();
      c.imageSmoothingEnabled = true;
      c.restore();
      return;
    }

    // Fallback: karakter prosedural bervolume
    c.fillStyle = '#24334e'; c.fillRect(-8, 2, 6, 11); c.fillRect(2, 2, 6, 11);
    const coat = c.createLinearGradient(-11, -16, 11, 6);
    coat.addColorStop(0, '#4a90d4'); coat.addColorStop(0.55, '#2a68a8'); coat.addColorStop(1, '#173c68');
    c.fillStyle = coat;
    c.beginPath(); c.roundRect(-11, -16, 22, 22, 5); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-10, -15, 3, 19);
    c.fillStyle = '#ffcf5c'; c.fillRect(-11, -5, 22, 3);
    const face = c.createRadialGradient(-3, -25, 1, 0, -22, 10);
    face.addColorStop(0, '#ffe0bc'); face.addColorStop(1, '#d9a679');
    c.fillStyle = face;
    c.beginPath(); c.arc(0, -22, 9, 0, Math.PI * 2); c.fill();
    const hat = c.createLinearGradient(-10, -34, 10, -24);
    hat.addColorStop(0, '#d96d85'); hat.addColorStop(1, '#903348');
    c.fillStyle = hat;
    c.beginPath(); c.arc(0, -25, 10, Math.PI, Math.PI * 2); c.fill();
    c.fillStyle = '#e57890'; c.fillRect(-14, -26, 28, 3);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(-14, -24, 28, 1.5);
    if (dir !== 'up') {
      c.fillStyle = '#1d2638';
      const ex = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
      c.fillRect(-5 + ex, -22, 2.5, 3); c.fillRect(2.5 + ex, -22, 2.5, 3);
    }
    if (dir === 'up') { c.fillStyle = '#8c5b32'; c.beginPath(); c.roundRect(-8, -14, 16, 14, 4); c.fill(); }
    c.restore();
  }

  function drawNpc(c, n, cx, cy) {
    const bob = Math.sin(time * 2.2 + n.x) * 1.2;
    c.save();
    c.translate(cx, cy + bob);
    const sh = c.createRadialGradient(0, 12, 1, 0, 12, 13);
    sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sh;
    c.beginPath(); c.ellipse(0, 12, 12, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#30405c'; c.fillRect(-7, 3, 5, 10); c.fillRect(2, 3, 5, 10);
    const g = c.createLinearGradient(-10, -18, 10, 12);
    g.addColorStop(0, n.sprite); g.addColorStop(0.55, n.sprite); g.addColorStop(1, '#33425f');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-10, 12); c.lineTo(-8, -14); c.lineTo(8, -14); c.lineTo(10, 12); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-8, -13, 2.5, 24);
    const face = c.createRadialGradient(-3, -24, 1, 0, -21, 9);
    face.addColorStop(0, '#ffe0bc'); face.addColorStop(1, '#d5a57e');
    c.fillStyle = face;
    c.beginPath(); c.arc(0, -21, 8.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#251d26';
    c.beginPath(); c.arc(0, -24, 9, Math.PI, Math.PI * 2); c.fill();
    c.fillStyle = '#1a2133'; c.fillRect(-4, -21, 2.5, 2.5); c.fillRect(2, -21, 2.5, 2.5);
    const mark = n.role === 'quest' ? '❗' : n.role === 'heal' ? '✚' : n.role === 'creator' ? '✦' : '💬';
    c.font = 'bold 14px system-ui'; c.textAlign = 'center';
    c.fillStyle = '#ffcf5c'; c.fillText(mark, 0, -36 + Math.sin(time * 4 + n.x) * 2);
    c.restore();
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now; time += dt;
    if (active) {
      state.playtimeSec += dt;
      warpCooldown = Math.max(0, warpCooldown - dt);
      if (moving) {
        moveT += dt / STEP_TIME;
        if (moveT >= 1) finishStep();
      } else if (!dialogueOpen && !battle.isActive() && !saveMenu.isOpen() && !partyBag.isOpen() && $('#starter-modal').hidden) {
        const dir = ['up', 'down', 'left', 'right'].find((d) => input[d]);
        if (dir) {
          holdTimer -= dt;
          if (holdTimer <= 0) { startStep(dir); holdTimer = 0.12; }
        } else holdTimer = 0;
      }
      resize();
      const map = getMap(state.player.mapId);
      const cols = map.grid[0].length, rows = map.grid.length;
      const pw = cols * TS, ph = rows * TS;
      // Zoom menutup seluruh layar (cover) sehingga tidak ada tepi hitam
      const zoom = Math.min(2.4, Math.max(W / pw, H / ph));
      const sw = pw * zoom, sh = ph * zoom;
      const px = (moving ? fromX + (toX - fromX) * Math.min(1, moveT) : state.player.x) * TS + TS / 2;
      const py = (moving ? fromY + (toY - fromY) * Math.min(1, moveT) : state.player.y) * TS + TS / 2;
      let camX = Math.round(px * zoom - W / 2), camY = Math.round(py * zoom - H / 2);
      camX = Math.max(0, Math.min(Math.max(0, sw - W), camX));
      camY = Math.max(0, Math.min(Math.max(0, sh - H), camY));

      // Latar alam berlanjut mulus di luar batas peta
      const ground = map.indoor ? 'f' : '.';
      const viewTS = TS * zoom;
      const wx0 = Math.floor(camX / viewTS) - 1, wx1 = Math.ceil((camX + W) / viewTS) + 1;
      const wy0 = Math.floor(camY / viewTS) - 1, wy1 = Math.ceil((camY + H) / viewTS) + 1;
      const playerRow = Math.floor(py / TS);

      if (glr) {
        // === GPU WebGL2: atlas + batching (1 draw call untuk seluruh terrain) ===
        ensureAtlasTexture();
        glr.begin(W, H, dpr);
        glr.clear(map.indoor ? 0.545 : 0.216, map.indoor ? 0.392 : 0.455, map.indoor ? 0.259 : 0.278, 1);
        const V = viewTS;
        // 1) Ground & terrain non-overhead (batch tunggal)
        for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) {
          const inside = y >= 0 && y < rows && x >= 0 && x < cols;
          const ch = inside ? map.grid[y][x] : ground;
          if (ch === 'T' || ch === 'R') continue;
          const r = getTileRect(tileAtlas, ch, time);
          glr.draw(atlasTex, x * V - camX, y * V - camY, V, V, r.u0, r.v0, r.u1, r.v1);
        }
        // 2) Entitas (player/NPC/marker) di overlay 2D offscreen -> 1 tekstur GPU
        if (entCtx) {
          const target = entCtx;
          entCtx.clearRect(0, 0, W, H);
          entCtx.save();
          entCtx.translate(-camX, -camY);
          entCtx.scale(zoom, zoom);
          for (let y = wy0; y <= wy1; y++) {
            for (const n of map.npcs) if (n.y === y) drawNpc(target, n, n.x * TS + TS / 2, n.y * TS + TS / 2);
            if (playerRow === y) drawTrainer(target, px, py, moveDir, moving);
          }
          entCtx.restore();
          if (state.repelSteps > 0) {
            entCtx.fillStyle = 'rgba(10,22,38,0.75)'; entCtx.fillRect(W / 2 - 75, 10, 150, 22);
            entCtx.fillStyle = '#8ef0ff'; entCtx.font = 'bold 11px system-ui'; entCtx.textAlign = 'center';
            entCtx.fillText(`◎ Penghalau: ${state.repelSteps} langkah`, W / 2, 25);
          }
          if (!entTex) entTex = glr.createTexture(entCanvas);
          else glr.updateTexture(entTex, entCanvas);
          glr.draw(entTex, 0, 0, W, H);
        }
        // 3) Overhead (kanopi pohon/atap) di atas entitas -> tetap 1 batch
        for (let y = wy0; y <= wy1; y++) {
          if (y < 0 || y >= rows) continue;
          for (let x = Math.max(0, wx0); x <= Math.min(cols - 1, wx1); x++) {
            const ch = map.grid[y][x];
            if (ch !== 'T' && ch !== 'R') continue;
            const r = getTileRect(tileAtlas, ch, time);
            glr.draw(atlasTex, x * V - camX, y * V - camY, V, V, r.u0, r.v0, r.u1, r.v1);
          }
        }
        glr.end();
      } else {
        // === Fallback Canvas2D: gambar langsung dari atlas (tanpa redraw prosedural per tile) ===
        ctx.fillStyle = map.indoor ? '#8b6442' : '#377447';
        ctx.fillRect(0, 0, W, H);
        const target = ctx;
        ctx.save();
        ctx.translate(-camX, -camY);
        ctx.scale(zoom, zoom);
        const V = TS;
        for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) {
          const inside = y >= 0 && y < rows && x >= 0 && x < cols;
          const ch = inside ? map.grid[y][x] : ground;
          if (ch === 'T' || ch === 'R') continue;
          const r = getTileRect(tileAtlas, ch, time);
          ctx.drawImage(atlasImg, r.px, r.py, r.w, r.h, x * V, y * V, V, V);
        }
        for (let y = wy0; y <= wy1; y++) {
          if (y >= 0 && y < rows) {
            for (let x = Math.max(0, wx0); x <= Math.min(cols - 1, wx1); x++) {
              const ch = map.grid[y][x];
              if (ch === 'T' || ch === 'R') {
                const r = getTileRect(tileAtlas, ch, time);
                ctx.drawImage(atlasImg, r.px, r.py, r.w, r.h, x * V, y * V, V, V);
              }
            }
          }
          for (const n of map.npcs) if (n.y === y) drawNpc(target, n, n.x * TS + TS / 2, n.y * TS + TS / 2);
          if (playerRow === y) drawTrainer(target, px, py, moveDir, moving);
        }
        ctx.restore();
        if (state.repelSteps > 0) {
          ctx.fillStyle = 'rgba(10,22,38,0.75)'; ctx.fillRect(W / 2 - 75, 10, 150, 22);
          ctx.fillStyle = '#8ef0ff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(`◎ Penghalau: ${state.repelSteps} langkah`, W / 2, 25);
        }
      }

    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return { setActive, updateHud, openStarter, say, interact };
}
