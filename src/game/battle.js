import { effectiveness, TYPE_META } from '../data/typeChart.js';
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { recordMasteryUse, masteryBonus, masteryEmblem } from '../data/mastery.js';
import { renderMonsekai } from '../engine/renderer.js';
import { getMonStrip, monFrameRect } from '../engine/monAtlas.js';
import { createGLBatch } from '../engine/webgl.js';
import { ParticleSystem, AttackFX } from '../engine/motion.js';
import { makePartyMon, grantXp, useBagItem, moveEmblem } from './party.js';
import { completeQuest, questReward } from './quests.js';

export function initBattle(state, dex, { onEnd, onQuestMessage }) {
  const byId = new Map(dex.species.map((s) => [s.id, s]));
  const overlay = document.querySelector('#battle-overlay');
  const canvas = document.querySelector('#battle-canvas');
  const glr = createGLBatch(canvas);
  const ctx = glr ? null : canvas.getContext('2d');
  // Offscreen helper canvases (GPU mode) and cached battle background
  const bgCanvas = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
  const overlayCanvas = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
  const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
  const ovCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
  let bgTex = null, overlayTex = null;
  const stripTex = new WeakMap();
  const logEl = document.querySelector('#battle-log');
  const menuEl = document.querySelector('#battle-menu');
  const enemyBar = document.querySelector('#battle-enemy-bar');
  const allyBar = document.querySelector('#battle-ally-bar');

  let active = false, ally = null, foe = null, foeSpecies = null, allySpecies = null;
  let busy = false, time = 0, last = performance.now(), raf = 0;
  let particles = new ParticleSystem(120), attackFx = new AttackFX();
  let flash = 0, foeShake = 0, allyShake = 0, ballThrow = 0;
  let W = 420, H = 260;

  function resetFx() {
    particles = new ParticleSystem(120);
    attackFx = new AttackFX();
    flash = 0; foeShake = 0; allyShake = 0; ballThrow = 0; time = 0;
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth || 420; H = canvas.clientHeight || 260;
    const nw = Math.round(W * dpr), nh = Math.round(H * dpr);
    if (canvas.width !== nw || canvas.height !== nh) { canvas.width = nw; canvas.height = nh; }
    if (ctx) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false; }
    else if (glr) glr.resize(W, H, dpr);
    if (bgCanvas) {
      bgCanvas.width = nw; bgCanvas.height = nh;
      if (bgCtx) {
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const bg = bgCtx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#122a3b'); bg.addColorStop(0.55, '#1c4a44'); bg.addColorStop(1, '#15362e');
        bgCtx.fillStyle = bg; bgCtx.fillRect(0, 0, W, H);
        bgCtx.fillStyle = 'rgba(0,0,0,0.16)';
        bgCtx.beginPath(); bgCtx.ellipse(W * 0.7, H * 0.48, 92, 20, 0, 0, Math.PI * 2); bgCtx.fill();
        bgCtx.beginPath(); bgCtx.ellipse(W * 0.28, H * 0.76, 100, 22, 0, 0, Math.PI * 2); bgCtx.fill();
      }
      bgTex = null;
    }
    if (overlayCanvas) {
      overlayCanvas.width = nw; overlayCanvas.height = nh;
      if (ovCtx) { ovCtx.setTransform(dpr, 0, 0, dpr, 0, 0); ovCtx.imageSmoothingEnabled = false; }
      overlayTex = null;
    }
  }
  window.addEventListener('resize', resize);

  function firstAlive() { return state.party.find((m) => m.hp > 0); }

  function barHtml(mon, side) {
    if (!mon) return '';
    const pct = Math.max(0, Math.round((mon.hp / mon.stats.hp) * 100));
    return `<div class="hp-card ${side}">
      <div class="hp-top"><b>${mon.name}</b> <span>Lv.${mon.level}</span></div>
      <div class="hp-track"><div class="hp-fill ${pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''}" style="width:${pct}%"></div></div>
      <div class="hp-num">HP ${mon.hp}/${mon.stats.hp}${mon.status ? ' · ' + mon.status : ''}</div>
    </div>`;
  }

  function log(msg) { logEl.textContent = msg; }

  function renderUi() {
    enemyBar.innerHTML = barHtml(foe, 'foe');
    allyBar.innerHTML = barHtml(ally, 'ally');
    if (!active) return;
    menuEl.innerHTML = `
      <button class="battle-btn" data-act="fight">⚔ Serang</button>
      <button class="battle-btn" data-act="bag">🎒 Tas</button>
      <button class="battle-btn" data-act="switch">🔄 Ganti</button>
      <button class="battle-btn" data-act="run">🏃 Lari</button>`;
    for (const b of menuEl.querySelectorAll('button')) b.onclick = () => handleAction(b.dataset.act);
  }

  function showMoves() {
    menuEl.innerHTML = '<button class="battle-btn battle-back" data-act="back">← Kembali</button>' + ally.moves.map((m, i) => {
      const em = moveEmblem(m);
      return `<button class="battle-btn move ${em.flameClass}" data-move="${i}">
        <span class="move-flame">${em.flame || '·'}</span>
        <span><b style="color:${TYPE_META[m.type].color}">${m.name}</b>
          <small>${m.type} · ${m.kind === 'status' ? 'Status' : `Pwr ${m.power}`} · PP ${m.pp}/${m.maxPp} · ${em.label}</small></span>
      </button>`;
    }).join('');
    for (const b of menuEl.querySelectorAll('button')) {
      b.onclick = () => {
        if (b.dataset.act === 'back') renderUi();
        else playerMove(Number(b.dataset.move));
      };
    }
  }

  function showBag() {
    const usable = Object.entries(state.bag).filter(([id, qty]) => qty > 0 && ITEM_BY_ID[id] && ITEM_BY_ID[id].battle);
    menuEl.innerHTML = '<button class="battle-btn battle-back" data-act="back">← Kembali</button>' + usable.map(([id, qty]) => `<button class="battle-btn" data-item="${id}">
      <span>${ITEM_BY_ID[id].icon} <b>${ITEM_BY_ID[id].name}</b></span><small>×${qty}</small></button>`).join('');
    for (const b of menuEl.querySelectorAll('button')) {
      b.onclick = () => {
        if (b.dataset.act === 'back') renderUi();
        else playerItem(b.dataset.item);
      };
    }
  }

  function showSwitch() {
    menuEl.innerHTML = '<button class="battle-btn battle-back" data-act="back">← Kembali</button>' + state.party.map((m, i) => `<button class="battle-btn" data-switch="${i}" ${m.hp <= 0 || m === ally ? 'disabled' : ''}>
      <b>${m.name}</b><small>Lv.${m.level} · HP ${m.hp}/${m.stats.hp}</small></button>`).join('');
    for (const b of menuEl.querySelectorAll('button')) {
      b.onclick = () => {
        if (b.dataset.act === 'back') renderUi();
        else {
          ally = state.party[Number(b.dataset.switch)];
          log(`${ally.name} maju ke arena!`);
          busy = true;
          setTimeout(() => { busy = false; enemyTurn(); }, 260);
        }
      };
    }
  }

  function handleAction(act) {
    if (busy) return;
    if (act === 'fight') showMoves();
    else if (act === 'bag') showBag();
    else if (act === 'switch') showSwitch();
    else if (act === 'back') renderUi();
    else if (act === 'run') {
      if (foeSpecies.category === 'Legendary' || foeSpecies.category === 'Mythic' || foeSpecies.category === 'Pencipta') {
        log('Monsekai ini terlalu kuat untuk dilarikan!'); return;
      }
      log('Kau berhasil melarikan diri!');
      finish(false);
    }
  }

  function equipmentBonus(mon) {
    return mon.equipment.reduce((a, e) => a + (e.bonus || 0), 0) / 100;
  }

  function damage(attacker, defender, move, defenderSpecies) {
    if (move.kind === 'status') return 0;
    const atkSp = move.category === 'Fisik' ? attacker.stats.atk : attacker.stats.spa;
    const buff = defender === ally ? (defender._buffDef || 0) / 100 : 0;
    const defSp = (move.category === 'Fisik' ? defender.stats.def : defender.stats.spd) * (1 + buff);
    const eff = effectiveness(move.type, defenderSpecies.types);
    const mast = masteryBonus(move, 'damage') / 100;
    const eq = equipmentBonus(attacker);
    const stab = attackerSpeciesFor(attacker).types.includes(move.type) ? 1.2 : 1;
    const power = move.power * (0.42 + attacker.level / 30);
    const base = ((2 * attacker.level / 5 + 2) * power * atkSp / Math.max(1, defSp)) / 50 + 2;
    return Math.max(1, Math.round(base * eff * stab * (1 + eq + mast) * (0.88 + Math.random() * 0.24)));
  }
  function attackerSpeciesFor(mon) { return mon === ally ? allySpecies : foeSpecies; }
  function effectivenessText(move, defenderSpecies) {
    const eff = effectiveness(move.type, defenderSpecies.types);
    return eff > 1 ? ' · Sangat efektif!' : eff < 1 ? ' · Kurang efektif' : '';
  }

  function playerMove(idx) {
    const move = ally.moves[idx];
    if (!move || move.pp <= 0) { log('PP habis!'); return; }
    busy = true;
    move.pp--;
    const info = recordMasteryUse(move);
    const allySpe = ally.stats.spe * (1 + (ally._buffSpe || 0) / 100);
    if (foe.stats.spe > allySpe * 1.12) {
      log(`${foe.name} lebih cepat dan menyerang duluan!`);
      setTimeout(() => { if (active) enemyTurn(() => executePlayerMove(move, info)); }, 220);
    } else executePlayerMove(move, info);
  }

  function executePlayerMove(move, info) {
    if (!active || ally.hp <= 0) return;
    busy = true;
    if (info.leveledUp) log(`Pemahaman ${move.name} naik ke ${info.name} (+${info.bonus}%)!`);
    else log(`${ally.name} memakai ${move.name}!`);
    attackFx.trigger(TYPE_META[move.type].color);
    setTimeout(() => {
      if (!active) return;
      if (move.kind === 'status') {
        const b = masteryBonus(move, 'support');
        ally._buffDef = (ally._buffDef || 0) + b.defend;
        ally._buffSpe = (ally._buffSpe || 0) + b.speed;
        log(`${move.name}: Pertahanan +${b.defend}% & Kecepatan +${b.speed}% (Pemahaman ${info.name})`);
      } else {
        const dmg = damage(ally, foe, move, foeSpecies);
        foe.hp = Math.max(0, foe.hp - dmg);
        foeShake = 7; flash = 0.45;
        particles.burst(W * 0.7, H * 0.34, TYPE_META[move.type].color, 10, 0.8);
        log(`${move.name} mengenai ${foe.name}: ${dmg} damage${effectivenessText(move, foeSpecies)}`);
      }
      renderUi();
      setTimeout(() => {
        if (!active) return;
        if (foe.hp <= 0) { victory(); return; }
        enemyTurn();
      }, 320);
    }, 180);
  }

  function enemyTurn(after = null) {
    if (!active || foe.hp <= 0) return;
    busy = true;
    const finishTurn = () => { busy = false; renderUi(); if (after && active && ally.hp > 0) after(); };
    const move = foe.moves[Math.floor(Math.random() * foe.moves.length)];
    if (move.kind === 'status') {
      log(`${foe.name} memakai ${move.name}!`);
      setTimeout(() => { if (active) finishTurn(); }, 260);
      return;
    }
    log(`${foe.name} memakai ${move.name}!`);
    attackFx.trigger(TYPE_META[move.type].color);
    setTimeout(() => {
      if (!active) return;
      const dmg = damage(foe, ally, move, allySpecies);
      ally.hp = Math.max(0, ally.hp - dmg);
      allyShake = 7; flash = 0.35;
      particles.burst(W * 0.3, H * 0.62, TYPE_META[move.type].color, 8, 0.75);
      log(`${move.name}: ${dmg} damage pada ${ally.name}`);
      renderUi();
      setTimeout(() => {
        if (!active) return;
        if (ally.hp <= 0) {
          const next = state.party.find((m) => m.hp > 0);
          if (!next) { log('Seluruh tim pingsan... Kau kembali ke desa.'); setTimeout(() => { if (active) finish(false, true); }, 700); }
          else { ally = next; log(`${ally.name} maju menggantikan!`); finishTurn(); }
        } else finishTurn();
      }, 300);
    }, 200);
  }

  function playerItem(id) {
    const item = ITEM_BY_ID[id];
    if (!item) return;
    if (item.catchRate) { throwBall(id); return; }
    const res = useBagItem(state, id, ally);
    log(res.msg);
    renderUi();
    if (res.ok) { busy = true; setTimeout(() => { if (active) { busy = false; enemyTurn(); } }, 320); }
  }

  function throwBall(id) {
    const item = ITEM_BY_ID[id];
    if (!foeSpecies.catchable || foeSpecies.creator) {
      log(`${foe.name} adalah Pencipta — tidak dapat ditangkap!`);
      renderUi();
      busy = true;
      setTimeout(() => { if (active) { busy = false; enemyTurn(); } }, 320);
      return;
    }
    busy = true;
    ballThrow = 1;
    log(`Kau melempar ${item.name}!`);
    particles.burst(W * 0.7, H * 0.34, '#ffd166', 10, 0.8);
    setTimeout(() => {
      if (!active) return;
      const rarity = foeSpecies.category;
      const factor = rarity === 'Legendary' ? 0.22 : rarity === 'Mythic' ? 0.32 : rarity === 'Starter' ? 0.5 : 1;
      const hpFactor = 1 - (foe.hp / foe.stats.hp) * 0.72;
      const chance = Math.min(0.98, item.catchRate * factor * hpFactor * 0.42 + (foe.status ? 0.15 : 0));
      state.bag[id]--;
      if (state.bag[id] <= 0) delete state.bag[id];
      if (Math.random() < chance) {
        const caught = makePartyMon(foeSpecies, foe.level);
        caught.hp = Math.max(1, foe.hp);
        caught.equipment = foe.equipment;
        state.party.push(caught);
        if (!state.dexSeen.includes(foeSpecies.id)) state.dexSeen.push(foeSpecies.id);
        if (!state.dexCaught.includes(foeSpecies.id)) state.dexCaught.push(foeSpecies.id);
        state.quests.counters.caughtWild = (state.quests.counters.caughtWild || 0) + 1;
        log(`✨ ${foe.name} berhasil ditangkap!`);
        setTimeout(() => { if (active) finish(true); }, 520);
      } else {
        log(`Oh tidak! ${foe.name} keluar dari bola!`);
        setTimeout(() => { if (active) { busy = false; enemyTurn(); } }, 320);
      }
      renderUi();
    }, 340);
  }

  function victory() {
    busy = true;
    const xp = Math.round(14 + foe.level * 9 + (foeSpecies.category === 'Legendary' ? 120 : 0));
    const lv = grantXp(ally, xp);
    log(`${foe.name} kalah! ${ally.name} mendapat ${xp} XP${lv ? ` & naik ke Lv.${ally.level}!` : ''}`);
    renderUi();
    setTimeout(() => { if (active) finish(true, false, foeSpecies); }, 650);
  }

  function finish(fled, faint = false, defeated = null) {
    active = false;
    overlay.hidden = true;
    cancelAnimationFrame(raf);
    if (onEnd) onEnd({ fled, faint, defeated });
  }

  function drawMon(strip, cx, cy, scale, flipX, shake) {
    const s = scale * Math.min(W / 260, H / 260);
    const drawW = 260 * s, drawH = 260 * s;
    const x = cx - 130 * s + (shake > 0 ? (Math.random() - 0.5) * shake : 0);
    const y = cy - 135.2 * s + (shake > 0 ? (Math.random() - 0.5) * shake : 0);
    const r = monFrameRect(strip, time);
    if (glr) {
      let tex = stripTex.get(strip);
      if (!tex) { tex = glr.createTexture(strip.canvas); stripTex.set(strip, tex); }
      glr.draw(tex, x, y, drawW, drawH,
        flipX ? r.u1 : r.u0, r.v0, flipX ? r.u0 : r.u1, r.v1);
    } else if (ctx) {
      ctx.save();
      const fw = strip.frame;
      ctx.imageSmoothingEnabled = true;
      if (flipX) { ctx.translate(x + drawW, y); ctx.scale(-1, 1); }
      else ctx.translate(x, y);
      ctx.drawImage(strip.canvas, Math.floor(Math.abs(time) * 2.4) % strip.frames * fw, 0, fw, fw, 0, 0, drawW, drawH);
      ctx.restore();
    }
  }

  function drawOverlay(c) {
    if (ballThrow > 0) {
      const bx = W * 0.3 + (W * 0.4) * (1 - ballThrow);
      const by = H * 0.6 - Math.sin((1 - ballThrow) * Math.PI) * 70 - (H * 0.14) * (1 - ballThrow);
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(bx, by, 9, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - 9, by); c.lineTo(bx + 9, by); c.stroke();
    }
    const fx = attackFx.update(0.016, particles, { x: W * 0.5, y: H * 0.5 });
    particles.update(0.016);
    particles.draw(c);
    if (fx.impact > 0.2) { c.fillStyle = `rgba(255,255,255,${fx.impact * 0.1})`; c.fillRect(0, 0, W, H); }
  }

  function frame(now) {
    time += Math.min((now - last) / 1000, 0.05); last = now;
    flash = Math.max(0, flash - time * 0.02);
    foeShake = Math.max(0, foeShake - 0.9);
    allyShake = Math.max(0, allyShake - 0.9);
    ballThrow = Math.max(0, ballThrow - 0.03);

    if (glr) {
      // === GPU WebGL2: latar + sprite dari atlas + partikel (batch) ===
      glr.begin(W, H, Math.min(2, window.devicePixelRatio || 1));
      glr.clear(0.07, 0.16, 0.18, 1);
      if (bgCanvas) {
        if (!bgTex) bgTex = glr.createTexture(bgCanvas);
        glr.draw(bgTex, 0, 0, W, H);
      }
      if (foe && foeSpecies) drawMon(getMonStrip(foeSpecies), W / 2 + W * 0.22, H * 0.52 - H * 0.14, 0.62, true, foeShake);
      if (ally) {
        const allySp = byId.get(ally.speciesId);
        drawMon(getMonStrip({ ...allySp, equipment: ally.equipment }), W / 2 - W * 0.22, H * 0.52 + H * 0.2, 0.78, false, allyShake);
      }
      if (ovCtx) {
        ovCtx.clearRect(0, 0, W, H);
        drawOverlay(ovCtx);
        if (!overlayTex) overlayTex = glr.createTexture(overlayCanvas);
        else glr.updateTexture(overlayTex, overlayCanvas);
        glr.draw(overlayTex, 0, 0, W, H);
      }
      glr.end();
    } else if (ctx) {
      ctx.clearRect(0, 0, W, H);
      if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0, W, H);
      if (foe && foeSpecies) drawMon(getMonStrip(foeSpecies), W / 2 + W * 0.22, H * 0.52 - H * 0.14, 0.62, true, foeShake);
      if (ally) {
        const allySp = byId.get(ally.speciesId);
        drawMon(getMonStrip({ ...allySp, equipment: ally.equipment }), W / 2 - W * 0.22, H * 0.52 + H * 0.2, 0.78, false, allyShake);
      }
      drawOverlay(ctx);
    }
    if (active) raf = requestAnimationFrame(frame);
  }

  function start(species, level) {
    // Bersihkan efek battle sebelumnya agar tidak bocor ke encounter baru
    cancelAnimationFrame(raf);
    resetFx();
    ally = firstAlive();
    if (!ally) return false;
    allySpecies = byId.get(ally.speciesId);
    foeSpecies = species;
    foe = makePartyMon(species, level);
    foe.equipment = species.equipment;
    foe.stats.hp = Math.round(foe.stats.hp * 1.5);
    foe.hp = foe.stats.hp;
    active = true; busy = false; last = performance.now();
    if (!state.dexSeen.includes(species.id)) state.dexSeen.push(species.id);
    log(`${species.name} liar muncul!`);
    resize();
    renderUi();
    raf = requestAnimationFrame(frame);
    overlay.hidden = false;
    return true;
  }

  function abort() {
    active = false; busy = false;
    resetFx();
    overlay.hidden = true;
    cancelAnimationFrame(raf);
  }
  return { start, abort, isActive: () => active };
}
