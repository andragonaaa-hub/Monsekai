// Equipment Monsekai (versi 0.2): 2 slot (kepala & badan), 3 tipe tubuh x 2 ukuran.
export const EQUIP_TYPES = ['normal', 'astral', 'elemen'];
export const EQUIP_SLOTS = ['kepala', 'badan'];
export const SIZES = ['tiny', 'expo'];
export const FORMS = EQUIP_TYPES; // kompatibel dengan filter lama
export const RARITIES = ['Biasa', 'Unggul', 'Langka', 'Epik', 'Legendaris', 'Mitos'];

export const TYPE_META_EQ = {
  normal: { label: 'Normal', icon: '🧍', desc: 'Untuk tubuh Monsekai biasa (berdaging / berzirah).', color: '#a8b7d8' },
  astral: { label: 'Astral', icon: '✦', desc: 'Untuk Monsekai hantu / tanpa tubuh fisik yang mengambang.', color: '#c08bff' },
  elemen: { label: 'Elemen', icon: '◈', desc: 'Untuk Monsekai bertubuh unsur murni (kristal, api, air, bumi).', color: '#62e0ff' },
};

export const SIZE_META = {
  tiny: {
    label: 'Tiny',
    desc: 'Monsekai kecil: perlengkapan ringan, +Kecepatan & +Ketangkasan.',
    scale: 0.72,
    statBias: { hp: -6, atk: -4, def: -5, spa: 4, spd: 2, spe: 12 },
  },
  expo: {
    label: 'Expo',
    desc: 'Monsekai besar: perlengkapan berat, +HP & +Serangan.',
    scale: 1.16,
    statBias: { hp: 14, atk: 10, def: 9, spa: 2, spd: -2, spe: -8 },
  },
};

// Damage skill +5% sampai +10% sesuai rarity.
export const RARITY_META = {
  Biasa:      { bonus: 5,  color: '#9aa4b8', stars: 1, weight: 34 },
  Unggul:     { bonus: 6,  color: '#5cd68a', stars: 2, weight: 27 },
  Langka:     { bonus: 7,  color: '#59b7ff', stars: 3, weight: 19 },
  Epik:       { bonus: 8,  color: '#c77dff', stars: 4, weight: 12 },
  Legendaris: { bonus: 9,  color: '#ffc857', stars: 5, weight: 6 },
  Mitos:      { bonus: 10, color: '#ff5d8f', stars: 6, weight: 2 },
};

export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const STAT_LABELS = { hp: 'HP', atk: 'ATK', def: 'DEF', spa: 'SP.ATK', spd: 'SP.DEF', spe: 'SPE' };

const BASE_NAMES = {
  normal: {
    tiny: { kepala: ['Topi Penjelajah Kecil', 'Penutup Cakar'], badan: ['Zirah Ringan', 'Jaket Lincah'] },
    expo: { kepala: ['Mahkota Penjaga', 'Helm Gergasi'], badan: ['Zirah Colossus', 'Pelat Perintang'] },
  },
  astral: {
    tiny: { kepala: ['Halo Cahaya Kecil', 'Lensa Eter'], badan: ['Mantel Arwah', 'Pita Jiwa'] },
    expo: { kepala: ['Halo Nebula', 'Mahkota Bintang'], badan: ['Sampul Kosmik', 'Jubah Void'] },
  },
  elemen: {
    tiny: { kepala: ['Kristal Puncak', 'Mahkota Percikan'], badan: ['Pelat Unsur', 'Konduit Kecil'] },
    expo: { kepala: ['Puncak Elemental', 'T Mahkota Bumi'], badan: ['Pelat Titan', 'Kulit Arus'] },
  },
};
BASE_NAMES.elemen.expo.kepala[1] = 'Mahkota Arus Bumi';

const BASE_EFFECT = {
  kepala: 'Meningkatkan damage skill serangan kepala / jurus utama',
  badan: 'Meningkatkan damage skill seluruh jurus saat bertahan',
};

// Total tepat 6 kepala + 6 badan = 12 equipment dasar.
export const EQUIPMENT_CATALOG = [];
for (const type of EQUIP_TYPES) {
  for (const size of SIZES) {
    for (const slot of EQUIP_SLOTS) {
      const rarity = size === 'expo' ? 'Langka' : 'Unggul';
      EQUIPMENT_CATALOG.push({
        id: `eq-${type}-${size}-${slot}`,
        name: BASE_NAMES[type][size][slot][0],
        alias: BASE_NAMES[type][size][slot][1],
        slot,
        type,
        size,
        rarity,
        bonus: RARITY_META[rarity].bonus,
        effect: BASE_EFFECT[slot],
        color: TYPE_META_EQ[type].color,
        unique: false,
      });
    }
  }
}

// Equipment ikonik khusus untuk SEBAGIAN Legendary / Mythic (bukan semua).
export const UNIQUE_EQUIPMENT = {
  // Legendary
  10: { id: 'uniq-solaryx', name: 'Inti Matahari Solaryx', rarity: 'Mitos', bonus: 10, color: '#ffb340', effect: 'Ledakan sinar saat jurus Fire mengenai target' },
  12: { id: 'uniq-voltarchon', name: 'Scepter Guntur Ilahi', rarity: 'Mitos', bonus: 10, color: '#ffe457', effect: 'Sambaran rantai pada jurus Electric' },
  13: { id: 'uniq-gaiaeon', name: 'Jantung Gaia Purba', rarity: 'Legendaris', bonus: 9, color: '#7de08a', effect: 'Memulihkan sebagian HP tiap serangan Grass' },
  15: { id: 'uniq-aetherion', name: 'Aura Bintang Aether', rarity: 'Mitos', bonus: 10, color: '#f5a3ff', effect: 'Menggandakan kilau jurus Psychic/Fairy' },
  17: { id: 'uniq-borealisk', name: 'Prisma Es Abadi', rarity: 'Legendaris', bonus: 9, color: '#9ff5ff', effect: 'Bekukan tapak lawan pada jurus Ice' },
  // Mythic
  19: { id: 'uniq-lumifae', name: 'Sayap Debu Lumifae', rarity: 'Mitos', bonus: 10, color: '#ff9ed2', effect: 'Hujan partikel cahaya pada setiap jurus' },
  21: { id: 'uniq-nyxmarrow', name: 'Tulang Bayang Nyx', rarity: 'Legendaris', bonus: 9, color: '#b882ff', effect: 'Serangan Dark menembus pertahanan' },
  24: { id: 'uniq-astrapulse', name: 'Denyut Astra Pertama', rarity: 'Mitos', bonus: 10, color: '#ffe87a', effect: 'Kombo kilat + cahaya pada jurus terakhir' },
};

export function getBaseEquipment(type, size, slot) {
  return EQUIPMENT_CATALOG.find((e) => e.type === type && e.size === size && e.slot === slot);
}

export function getSpeciesEquipment(speciesId, type, size) {
  const list = [
    { ...getBaseEquipment(type, size, 'kepala') },
    { ...getBaseEquipment(type, size, 'badan') },
  ];
  const u = UNIQUE_EQUIPMENT[speciesId];
  if (u) list.push({ ...u, slot: 'unik', type, size, unique: true });
  return list;
}

// Roll rarity + bonus 5-10% memakai Bola Elemen.
export function rollWithElementBall(type, size, slot, rng = Math.random) {
  const total = Object.values(RARITY_META).reduce((a, r) => a + r.weight, 0);
  let n = rng() * total;
  let rarity = 'Biasa';
  for (const [name, meta] of Object.entries(RARITY_META)) {
    n -= meta.weight;
    if (n <= 0) { rarity = name; break; }
  }
  const base = getBaseEquipment(type, size, slot);
  return { ...base, rarity, bonus: RARITY_META[rarity].bonus };
}

// Rumus stat efektif standar (level 50).
export function calcEffectiveStats(baseStats, iv, ev, level = 50) {
  const out = {};
  for (const k of STAT_KEYS) {
    const b = baseStats[k] || 0;
    const i = iv[k] || 0;
    const e = Math.floor((ev[k] || 0) / 4);
    out[k] = k === 'hp'
      ? Math.floor(((2 * b + i + e) * level) / 100) + level + 10
      : Math.floor(((2 * b + i + e) * level) / 100) + 5;
  }
  return out;
}
