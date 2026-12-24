// State petualangan bersama (dipakai overworld, battle, Monsedex, Tas, dan Save).
import { starterBag, ITEM_BY_ID } from '../data/items.js';
import { makePartyMon, healParty } from './party.js';
import { initQuests, completeQuest, questReward } from './quests.js';
import { getMap } from './maps.js';

export const STARTER_IDS = [1, 4, 7];

// Singleton yang mengikat data Monsedex setelah JSON dimuat.
export const state = {};

export function bindDex(dex) {
  Object.assign(state, createGameState(dex));
  return state;
}

export function createGameState(dex) {
  return {
    dex,
    byId: new Map(dex.species.map((s) => [s.id, s])),
    player: { mapId: 'desa-lumut', x: 20, y: 18, dir: 'down', steps: 0 },
    region: 'Sumatra',
    party: [],
    bag: starterBag(),
    dexSeen: [],
    dexCaught: [],
    quests: initQuests(),
    unlockedRegions: ['sumatra', 'jawa', 'kalimantan-barat'],
    badges: [],
    playtimeSec: 0,
    repelSteps: 0,
    started: false,
    creatorVision: [],
  };
}

export function advanceQuest(state, id) {
  if (!completeQuest(state, id)) return [];
  const rewards = questReward(state, id, state.dex.meta.regions);
  state.quests.creatorVision = [...state.quests.completed];
  return rewards;
}

export function pickStarter(state, speciesId) {
  const sp = state.byId.get(speciesId);
  if (!sp || !STARTER_IDS.includes(speciesId) || state.started) return null;
  const mon = makePartyMon(sp, 5);
  mon._baseStats = sp.baseStats;
  state.party.push(mon);
  if (!state.dexSeen.includes(sp.id)) state.dexSeen.push(sp.id);
  if (!state.dexCaught.includes(sp.id)) state.dexCaught.push(sp.id);
  state.started = true;
  advanceQuest(state, 'q-starter');
  return mon;
}

export function currentMap(state) { return getMap(state.player.mapId); }

export function movePlayerTo(state, mapId, x, y) {
  state.player.mapId = mapId;
  state.player.x = x;
  state.player.y = y;
  const map = getMap(mapId);
  const reg = state.dex.meta.regions.find((r) => r.id === map.region);
  if (reg) state.region = reg.name;
}

export function snapshot(state) {
  return {
    player: { ...state.player },
    region: state.region,
    party: state.party.map((m) => ({
      ...m,
      moves: m.moves.map((mv) => ({ ...mv, mastery: { ...mv.mastery } })),
      equipment: m.equipment.map((e) => ({ ...e })),
    })),
    bag: { ...state.bag },
    dexSeen: [...state.dexSeen],
    dexCaught: [...state.dexCaught],
    quests: JSON.parse(JSON.stringify(state.quests)),
    unlockedRegions: [...state.unlockedRegions],
    badges: [...state.badges],
    playtimeSec: state.playtimeSec,
    repelSteps: state.repelSteps,
    started: state.started,
    creatorVision: [...state.creatorVision],
  };
}

export function applySnapshot(state, data) {
  if (!data || !data.player || !Array.isArray(data.party)) throw new Error('Data save tidak valid');
  state.player = { ...data.player };
  state.region = data.region || 'Sumatra';
  state.party = data.party.map((m) => ({ ...m }));
  state.bag = { ...(data.bag || {}) };
  state.dexSeen = [...(data.dexSeen || [])];
  state.dexCaught = [...(data.dexCaught || [])];
  state.quests = {
    active: data.quests?.active ?? null,
    completed: [...(data.quests?.completed || [])],
    counters: { ...(data.quests?.counters || { caughtWild: 0 }) },
    creatorVision: [...(data.quests?.creatorVision || [])],
  };
  state.unlockedRegions = [...(data.unlockedRegions || ['sumatra', 'jawa', 'kalimantan-barat'])];
  state.badges = [...(data.badges || [])];
  state.playtimeSec = data.playtimeSec || 0;
  state.repelSteps = data.repelSteps || 0;
  state.started = !!data.started;
  state.creatorVision = [...(data.creatorVision || [])];
  for (const r of state.dex.meta.regions) r.open = state.unlockedRegions.includes(r.id);
}

export function addItem(state, id, qty = 1) {
  state.bag[id] = (state.bag[id] || 0) + qty;
}

export function consumeItem(state, id) {
  if (!state.bag[id]) return false;
  state.bag[id]--;
  if (state.bag[id] <= 0) delete state.bag[id];
  return true;
}

export function ballCount(state) { return state.bag['bola-elemen'] || 0; }

export function useFieldItem(state, id, mon) {
  const item = ITEM_BY_ID[id];
  if (!item || !item.field || !state.bag[id]) return { ok: false, msg: 'Item tidak bisa dipakai di sini.' };
  if (item.repel) {
    state.repelSteps += item.repel;
    consumeItem(state, id);
    return { ok: true, msg: `${item.name} aktif selama ${item.repel} langkah.` };
  }
  if (item.catchRate) return { ok: false, msg: 'Bola penangkapan dipakai saat bertarung.' };
  if (item.ppMax) {
    const mv = mon?.moves.find((m) => m.maxPp < 40);
    if (!mv) return { ok: false, msg: 'Tidak ada jurus yang bisa ditingkatkan.' };
    mv.maxPp += 5; mv.pp += 5;
    consumeItem(state, id);
    return { ok: true, msg: `Batas PP ${mv.name} naik menjadi ${mv.maxPp}.` };
  }
  if (item.teach) return { ok: false, msg: 'Buka menu Jurus untuk memakai Keping Jurus.' };
  if (item.element) return { ok: false, msg: 'Batu Unsur digunakan pada evolusi yang cocok.' };
  if (item.quest) return { ok: false, msg: `${item.name} adalah barang kunci quest.` };
  if (!mon) return { ok: false, msg: 'Pilih Monsekai dulu.' };
  if (item.heal && item.cureAll) {
    mon.status = null;
    mon.hp = Math.min(mon.stats.hp, mon.hp + item.heal);
  } else if (item.heal) {
    if (mon.hp >= mon.stats.hp) return { ok: false, msg: 'HP sudah penuh.' };
    mon.hp = Math.min(mon.stats.hp, mon.hp + item.heal);
  } else if (item.revive) {
    if (mon.hp > 0) return { ok: false, msg: 'Monsekai itu belum pingsan.' };
    mon.hp = Math.max(1, Math.round(mon.stats.hp * item.revive));
    mon.status = null;
  } else if (item.pp) {
    if (item.pp >= 999) {
      if (!mon.moves.some((m) => m.pp < m.maxPp)) return { ok: false, msg: 'PP sudah penuh.' };
      for (const m of mon.moves) m.pp = m.maxPp;
    } else {
      const mv = mon.moves.find((m) => m.pp < m.maxPp);
      if (!mv) return { ok: false, msg: 'PP sudah penuh.' };
      mv.pp = Math.min(mv.maxPp, mv.pp + item.pp);
    }
  } else if (item.cure) {
    if (mon.status !== item.cure) return { ok: false, msg: 'Status tidak cocok.' };
    mon.status = null;
  } else if (item.cureAll) {
    mon.status = null;
  } else if (item.levelUp) {
    mon.level += item.levelUp;
    if (mon._baseStats) {
      const oldMax = mon.stats.hp;
      mon.stats = calcStats(mon._baseStats, mon.level);
      mon.hp = Math.min(mon.stats.hp, mon.hp + mon.stats.hp - oldMax);
    }
  } else return { ok: false, msg: 'Item tidak bisa dipakai di luar pertarungan.' };
  consumeItem(state, id);
  return { ok: true, msg: `${mon.name}: ${item.name} dipakai.` };
}

function calcStats(base, level) {
  const out = {};
  for (const k of Object.keys(base)) {
    out[k] = k === 'hp' ? Math.floor((2 * base[k] + 15) * level / 100) + level + 10
      : Math.floor((2 * base[k] + 15) * level / 100) + 5;
  }
  return out;
}

export function healAll(state) {
  healParty(state.party);
}
