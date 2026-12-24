// Rantai quest vertical slice: starter → tangkap 3 liar → altar Pencipta → buka area.
export const QUEST_DEFS = [
  { id: 'q-starter', title: 'Monsekai Pertamaku', desc: 'Bicara dengan Penjaga Rangkai di Desa Lumut untuk memilih starter.' },
  { id: 'q-tangkap-3', title: 'Pemburu Pemula', desc: 'Tangkap 3 Monsekai liar di rumput tinggi, lalu laporkan ke Penjaga Rangkai.', target: 3, counter: 'caughtWild' },
  { id: 'q-hutan', title: 'Altar Dua Pencipta', desc: 'Masuk Hutan Lumut dan sentuh altar bercahaya untuk melihat Bola Putih & Kotak Hitam.' },
  { id: 'q-pencipta', title: 'Kitab Pencipta', desc: 'Laporkan penglihatan itu kepada Penjaga Rangkai untuk membuka wilayah baru.' },
];

export function initQuests() {
  return { active: 'q-starter', completed: [], counters: { caughtWild: 0 }, creatorVision: [] };
}

export function questSummary(state) {
  const q = QUEST_DEFS.find((d) => d.id === state.quests.active);
  if (!q) return 'Semua quest utama selesai — jelajahi area terbuka!';
  const cur = q.counter ? state.quests.counters[q.counter] || 0 : 0;
  return `${q.title}${q.target ? ` (${cur}/${q.target})` : ''}`;
}

export function addBag(state, id, qty = 1) {
  state.bag[id] = (state.bag[id] || 0) + qty;
}

export function completeQuest(state, id) {
  if (state.quests.completed.includes(id)) return false;
  state.quests.completed.push(id);
  const idx = QUEST_DEFS.findIndex((d) => d.id === id);
  if (idx >= 0 && QUEST_DEFS[idx + 1]) state.quests.active = QUEST_DEFS[idx + 1].id;
  else state.quests.active = null;
  return true;
}

export function questReward(state, id, dexRegions) {
  const out = [];
  const unlock = (regionId, label) => {
    if (!state.unlockedRegions.includes(regionId)) {
      state.unlockedRegions.push(regionId);
      const r = dexRegions.find((x) => x.id === regionId);
      if (r) r.open = true;
      out.push(`🗺 Area terbuka: ${label}`);
    }
  };
  if (id === 'q-starter') {
    addBag(state, 'bola-elemen', 5);
    out.push('+5 Bola Elemen');
  } else if (id === 'q-tangkap-3') {
    addBag(state, 'bola-kilat', 3); addBag(state, 'ramuan-kuat', 2);
    out.push('+3 Bola Kilat, +2 Ramuan Kuat');
  } else if (id === 'q-hutan') {
    addBag(state, 'relik-cahaya', 1); addBag(state, 'bola-kosmik', 2);
    out.push('+Relik Cahaya, +2 Bola Kosmik');
    unlock('kalimantan-tengah', 'Kalimantan Tengah');
    state.quests.creatorVision = ['Alba Sphaera', 'Ater Cubus'];
  } else if (id === 'q-pencipta') {
    addBag(state, 'kitab-pencipta', 1); addBag(state, 'bola-maestro', 1);
    out.push('+Kitab Pencipta, +1 Bola Maestro');
    unlock('kalimantan-timur', 'Kalimantan Timur');
  }
  return out;
}
