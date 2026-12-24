import { calcEffectiveStats, STAT_KEYS } from '../data/equipment.js';
import { masteryEmblem } from '../data/mastery.js';
import { ITEM_BY_ID } from '../data/items.js';

let uid = 1;

export function makePartyMon(species, level = 5) {
  const iv = species.iv || Object.fromEntries(STAT_KEYS.map((k) => [k, 15]));
  const ev = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  const stats = calcEffectiveStats(species.baseStats, iv, ev, level);
  return {
    uid: uid++,
    speciesId: species.id,
    name: species.name,
    _baseStats: species.baseStats,
    level,
    xp: 0,
    status: null,
    stats,
    hp: stats.hp,
    equipment: species.equipment.map((e) => ({ ...e })),
    moves: species.moves.slice(0, 4).map((m) => ({
      ...m, pp: 15 + Math.floor((m.power ? m.power / 20 : 6)),
      maxPp: 15 + Math.floor((m.power ? m.power / 20 : 6)),
      mastery: { uses: 0, tier: 1, swaps: 0 },
    })),
  };
}

export function xpNeeded(level) { return Math.floor(18 + level ** 2.4); }

export function grantXp(mon, amount) {
  mon.xp += amount;
  let leveled = 0;
  while (mon.xp >= xpNeeded(mon.level) && mon.level < 100) {
    mon.xp -= xpNeeded(mon.level);
    mon.level++;
    const iv = Object.fromEntries(STAT_KEYS.map((k) => [k, 15]));
    const ev = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
    const oldMax = mon.stats.hp;
    mon.stats = calcEffectiveStats(mon._baseStats, iv, ev, mon.level);
    mon.hp = Math.min(mon.stats.hp, mon.hp + (mon.stats.hp - oldMax));
    leveled++;
  }
  return leveled;
}

export function healParty(party) {
  for (const m of party) {
    m.hp = m.stats.hp;
    m.status = null;
    for (const mv of m.moves) mv.pp = mv.maxPp;
  }
}

export function useBagItem(state, itemId, mon) {
  const item = ITEM_BY_ID[itemId];
  if (!item || (state.bag[itemId] || 0) <= 0) return { ok: false, msg: 'Item tidak tersedia.' };
  if (item.heal) {
    if (!mon || mon.hp <= 0) return { ok: false, msg: 'Pilih Monsekai yang masih aktif.' };
    if (mon.hp >= mon.stats.hp) return { ok: false, msg: 'HP sudah penuh.' };
    mon.hp = Math.min(mon.stats.hp, mon.hp + item.heal);
  } else if (item.revive) {
    if (!mon || mon.hp > 0) return { ok: false, msg: 'Monsekai itu belum pingsan.' };
    mon.hp = Math.max(1, Math.round(mon.stats.hp * item.revive));
    mon.status = null;
  } else if (item.cureAll) {
    if (!mon) return { ok: false, msg: 'Pilih Monsekai.' };
    mon.status = null;
    if (item.heal) mon.hp = Math.min(mon.stats.hp, mon.hp + item.heal);
  } else if (item.cure) {
    if (!mon || mon.status !== item.cure) return { ok: false, msg: 'Status tidak cocok.' };
    mon.status = null;
  } else if (item.pp) {
    const mv = mon?.moves.find((m) => m.pp < m.maxPp);
    if (!mv) return { ok: false, msg: 'PP sudah penuh.' };
    mv.pp = Math.min(mv.maxPp, mv.pp + item.pp);
  } else if (item.levelUp) {
    if (!mon) return { ok: false, msg: 'Pilih Monsekai.' };
    mon.level += item.levelUp;
    if (mon._baseStats) {
      const iv = Object.fromEntries(STAT_KEYS.map((k) => [k, 15]));
      mon.stats = calcEffectiveStats(mon._baseStats, iv, {}, mon.level);
      mon.hp = Math.min(mon.stats.hp, mon.hp + 12);
    }
  } else return { ok: false, msg: 'Item ini hanya dipakai saat petualangan.' };
  state.bag[itemId]--;
  if (state.bag[itemId] <= 0) delete state.bag[itemId];
  return { ok: true, msg: `${mon ? mon.name + ': ' : ''}${item.name} dipakai.` };
}

export function moveEmblem(move) { return masteryEmblem(move, move.kind === 'damage'); }
