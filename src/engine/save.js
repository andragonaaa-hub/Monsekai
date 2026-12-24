// 10 slot save manual, dapat dipakai di overworld, battle, maupun menu mana pun.
const PREFIX = 'monsekai.save.';
export const SAVE_SLOTS = 10;
const VERSION = 3;

function key(n) {
  const i = Number(n);
  if (!Number.isInteger(i) || i < 1 || i > SAVE_SLOTS) throw new Error('Slot save tidak valid');
  return PREFIX + i;
}

export function listSlots() {
  const out = [];
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    try {
      const raw = localStorage.getItem(key(i));
      out.push(raw ? { slot: i, ...summarize(JSON.parse(raw)) } : { slot: i, empty: true });
    } catch {
      out.push({ slot: i, empty: true, corrupt: true });
    }
  }
  return out;
}

function summarize(d) {
  const party = Array.isArray(d.party) ? d.party : [];
  return {
    empty: false,
    version: d.version,
    savedAt: d.savedAt,
    playtimeSec: d.playtimeSec || 0,
    mapId: d.player?.mapId || 'desa',
    region: d.region || 'Sumatra',
    caught: (d.dexCaught || []).length,
    partyCount: party.length,
    partyNames: party.map((p) => p.name).join(', '),
    badges: (d.badges || []).length,
  };
}

export function writeSlot(n, data) {
  const payload = {
    version: VERSION,
    savedAt: new Date().toISOString(),
    playtimeSec: Math.floor(data.playtimeSec || 0),
    ...data,
  };
  localStorage.setItem(key(n), JSON.stringify(payload));
  return { slot: Number(n), ...summarize(payload) };
}

export function readSlot(n) {
  const raw = localStorage.getItem(key(n));
  if (!raw) return null;
  const d = JSON.parse(raw);
  if (d.version !== VERSION) throw new Error('Versi save tidak cocok');
  return d;
}

export function deleteSlot(n) {
  localStorage.removeItem(key(n));
}

export function formatPlaytime(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}j ${m}m` : `${m}m`;
}
