import { effectiveness, TYPE_META } from '../data/typeChart.js';
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { recordMasteryUse, masteryBonus, masteryEmblem } from '../data/mastery.js';
import { renderMonsekai } from '../engine/renderer.js';
import { ParticleSystem, AttackFX } from '../engine/motion.js';
import { makePartyMon, grantXp, useBagItem, moveEmblem } from './party.js';
import { completeQuest, questReward } from './quests.js';

export function initBattle(state, dex, { onEnd, onQuestMessage }) {
  const byId = new Map(dex.species.map((s) => [s.id, s]));
  const overlay = document.querySelector('#battle-overlay');
  const canvas = document.querySelector('#battle-canvas');
  const ctx = canvas.getContext('2d');
  const logEl = document.querySelector('#battle-log');
  const menuEl = document.querySelector('#battle-menu');
  const enemyBar = document.querySelector('#battle-enemy-bar');
  const allyBar = document.querySelector('#battle-ally-bar');

  let active = false, ally = null, foe = null, foeSpecies = null, allySpecies = null;
  let busy = false, time = 0, last = performance.now(), raf = 0;
  let particles = new ParticleSystem(), attackFx = new AttackFX();
  let flash = 0, foeShake = 0, allyShake = 0, ballThrow = 0;
  let W = 420, H = 260;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth || 420; H = canvas.clientHeight || 260;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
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
    menuEl.innerHTML = ally.moves.map((m, i) => {
      const em = moveEmblem(m);
      return `<button class="battle-btn move ${em.flameClass}" data-move="${i}">
        <span class="move-flame">${em.flame || '·'}</span>
        <span><b style="color:${TYPE_META[m.type].color}">${m.name}</b>
          <small>${m.type} · ${m.kind === 'status' ? 'Status' : `Pwr ${m.power}`} · PP ${m.pp}/${m.maxPp} · ${em.label}</small></span>
      </button>`;
    }).join('') + '<button class="battle-btn" data-act="back">← Kembali</button>';
    for (const b of menuEl.querySelectorAll('button')) {
      b.onclick = () => {
        if (b.dataset.act === 'back') renderUi();
        else playerMove(Number(b.dataset.move));
      };
    }
  }

  function showBag() {
    const usable = Object.entries(state.bag).filter(([id, qty]) => qty > 0 && ITEM_BY_ID[id] && ITEM_BY_ID[id].battle);
    menuEl.innerHTML = usable.map(([id, qty]) => `<button class="battle-btn" data-item="${id}">
      <span>${ITEM_BY_ID[id].icon} <b>${ITEM_BY_ID[id].name}</b></span><small>×${qty}</small></button>`).join('')
      + '<button class="battle-btn" data-act="back">← Kembali</button>';
    for (const b of menuEl.querySelectorAll('button')) {
      b.onclick = () => {
        if (b.dataset.act === 'back') renderUi();
        else playerItem(b.dataset.item);
      };
    }
  }

  function showSwitch() {
    menuEl.innerHTML = state.party.map((m, i) => `<button class="battle-btn" data-switch="${i}" ${m.hp <= 0 || m === ally ? 'disabled' : ''}>
      <b>${m.name}</b><small>Lv.${m.level} · HP ${m.hp}/${m.stats.hp}</small></button>`).join('')
      + '<button class="battle-btn" data-act="back">← Kembali</button>';
    for (const b of menuEl.querySelectorAll('button')) {
      b.onclick = () => {
        if (b.dataset.act === 'back') renderUi();
        else {
          ally = state.party[Number(b.dataset.switch)];
          log(`${ally.name} maju ke arena!`);
          busy = true;
          setTimeout(() => { busy = false; enemyTurn(); }, 500);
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
      setTimeout(() => enemyTurn(() => executePlayerMove(move, info)), 380);
    } else executePlayerMove(move, info);
  }

  function executePlayerMove(move, info) {
    if (!active || ally.hp <= 0) return;
    busy = true;
    if (info.leveledUp) log(`Pemahaman ${move.name} naik ke ${info.name} (+${info.bonus}%)!`);
    else log(`${ally.name} memakai ${move.name}!`);
    attackFx.trigger(TYPE_META[move.type].color);
    setTimeout(() => {
      if (move.kind === 'status') {
        const b = masteryBonus(move, 'support');
        ally._buffDef = (ally._buffDef || 0) + b.defend;
        ally._buffSpe = (ally._buffSpe || 0) + b.speed;
        log(`${move.name}: Pertahanan +${b.defend}% & Kecepatan +${b.speed}% (Pemahaman ${info.name})`);
      } else {
        const dmg = damage(ally, foe, move, foeSpecies);
        foe.hp = Math.max(0, foe.hp - dmg);
        foeShake = 12; flash = 1;
        particles.burst(W * 0.7, H * 0.34, TYPE_META[move.type].color, 22);
        log(`${move.name} mengenai ${foe.name}: ${dmg} damage${effectivenessText(move, foeSpecies)}`);
      }
      renderUi();
      setTimeout(() => {
        if (foe.hp <= 0) { victory(); return; }
        enemyTurn();
      }, 650);
    }, 380);
  }

  function enemyTurn(after = null) {
    if (!active || foe.hp <= 0) return;
    busy = true;
    const finishTurn = () => { busy = false; renderUi(); if (after && active && ally.hp > 0) after(); };
    const move = foe.moves[Math.floor(Math.random() * foe.moves.length)];
    if (move.kind === 'status') {
      log(`${foe.name} memakai ${move.name}!`);
      setTimeout(finishTurn, 500);
      return;
    }
    log(`${foe.name} memakai ${move.name}!`);
    attackFx.trigger(TYPE_META[move.type].color);
    setTimeout(() => {
      const dmg = damage(foe, ally, move, allySpecies);
      ally.hp = Math.max(0, ally.hp - dmg);
      allyShake = 12; flash = 0.7;
      particles.burst(W * 0.3, H * 0.62, TYPE_META[move.type].color, 18);
      log(`${move.name}: ${dmg} damage pada ${ally.name}`);
      renderUi();
      setTimeout(() => {
        if (ally.hp <= 0) {
          const next = state.party.find((m) => m.hp > 0);
          if (!next) { log('Seluruh tim pingsan... Kau kembali ke desa.'); setTimeout(() => finish(false, true), 900); }
          else { ally = next; log(`${ally.name} maju menggantikan!`); finishTurn(); }
        } else finishTurn();
      }, 550);
    }, 420);
  }

  function playerItem(id) {
    const item = ITEM_BY_ID[id];
    if (!item) return;
    if (item.catchRate) { throwBall(id); return; }
    const res = useBagItem(state, id, ally);
    log(res.msg);
    renderUi();
    if (res.ok) { busy = true; setTimeout(() => { busy = false; enemyTurn(); }, 650); }
  }

  function throwBall(id) {
    const item = ITEM_BY_ID[id];
    if (!foeSpecies.catchable || foeSpecies.creator) {
      log(`${foe.name} adalah Pencipta — tidak dapat ditangkap!`);
      renderUi();
      busy = true;
      setTimeout(() => { busy = false; enemyTurn(); }, 700);
      return;
    }
    busy = true;
    ballThrow = 1;
    log(`Kau melempar ${item.name}!`);
    particles.burst(W * 0.7, H * 0.34, '#ffd166', 16);
    setTimeout(() => {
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
        setTimeout(() => finish(true), 900);
      } else {
        log(`Oh tidak! ${foe.name} keluar dari bola!`);
        setTimeout(() => { busy = false; enemyTurn(); }, 700);
      }
      renderUi();
    }, 700);
  }

  function victory() {
    busy = true;
    const xp = Math.round(14 + foe.level * 9 + (foeSpecies.category === 'Legendary' ? 120 : 0));
    const lv = grantXp(ally, xp);
    log(`${foe.name} kalah! ${ally.name} mendapat ${xp} XP${lv ? ` & naik ke Lv.${ally.level}!` : ''}`);
    renderUi();
    setTimeout(() => finish(true, false, foeSpecies), 1100);
  }

  function finish(fled, faint = false, defeated = null) {
    active = false;
    overlay.hidden = true;
    cancelAnimationFrame(raf);
    if (onEnd) onEnd({ fled, faint, defeated });
  }

  function frame(now) {
    time += Math.min((now - last) / 1000, 0.05); last = now;
    flash = Math.max(0, flash - time * 0.02);
    foeShake = Math.max(0, foeShake - 0.9);
    allyShake = Math.max(0, allyShake - 0.9);
    ballThrow = Math.max(0, ballThrow - 0.03);
    ctx.clearRect(0, 0, W, H);
    // Latar arena bergaya hutan/rumput
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#122a3b'); bg.addColorStop(0.55, '#1c4a44'); bg.addColorStop(1, '#15362e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(W * 0.7, H * 0.48, 92, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W * 0.28, H * 0.76, 100, 22, 0, 0, Math.PI * 2); ctx.fill();

    if (foe && foeSpecies) {
      ctx.save();
      if (foeShake > 0) ctx.translate((Math.random() - 0.5) * foeShake, (Math.random() - 0.5) * foeShake);
      renderMonsekai(ctx, foeSpecies, { time, width: W, height: H, offsetX: W * 0.22, offsetY: -H * 0.14, flipX: true }, { scale: 0.62 });
      ctx.restore();
    }
    if (ally) {
      const allySp = byId.get(ally.speciesId);
      ctx.save();
      if (allyShake > 0) ctx.translate((Math.random() - 0.5) * allyShake, (Math.random() - 0.5) * allyShake);
      renderMonsekai(ctx, { ...allySp, equipment: ally.equipment }, { time, width: W, height: H, offsetX: -W * 0.22, offsetY: H * 0.2 }, { scale: 0.78 });
      ctx.restore();
    }
    if (ballThrow > 0) {
      const bx = W * 0.3 + (W * 0.4) * (1 - ballThrow);
      const by = H * 0.6 - Math.sin((1 - ballThrow) * Math.PI) * 70 - (H * 0.14) * (1 - ballThrow);
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.lineTo(bx + 9, by); ctx.stroke();
    }
    const fx = attackFx.update(0.016, particles, { x: W * 0.5, y: H * 0.5 });
    particles.update(0.016);
    particles.draw(ctx);
    if (fx.impact > 0.2) { ctx.fillStyle = `rgba(255,255,255,${fx.impact * 0.16})`; ctx.fillRect(0, 0, W, H); }
    if (active) raf = requestAnimationFrame(frame);
  }

  function start(species, level) {
    ally = firstAlive();
    if (!ally) return false;
    allySpecies = byId.get(ally.speciesId);
    foeSpecies = species;
    foe = makePartyMon(species, level);
    foe.equipment = species.equipment;
    foe.stats.hp = Math.round(foe.stats.hp * 1.5);
    foe.hp = foe.stats.hp;
    active = true; busy = false;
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
    overlay.hidden = true;
    cancelAnimationFrame(raf);
  }
  return { start, abort, isActive: () => active };
}
