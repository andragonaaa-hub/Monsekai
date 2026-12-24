// Equipment Monsekai (v0.3): 2 slot utama (kepala & badan), 3 tipe tubuh × 2 ukuran.
// Effek: +5–10% damage skill sesuai rarity; 3 tier tertinggi punya aura khas.
export const EQUIP_TYPES = ['normal', 'astral', 'elemen'];
export const EQUIP_SLOTS = ['kepala', 'badan'];
export const SIZES = ['tiny', 'expo'];
export const FORMS = EQUIP_TYPES;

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

// Aura khusus 3 tier tertinggi (Epik = ke-3, Legendaris = ke-2, Mitos = tertinggi).
export const AURA_META = {
  arcane:    { name: 'Aura Arcana',  color: '#c77dff', icon: '✧', desc: 'Percikan sihir ungu yang berputar mengelilingi equipment.' },
  solar:     { name: 'Aura Surya',   color: '#ffc857', icon: '☀', desc: 'Cincin cahaya emas + debu bintang yang berdenyut.' },
  primordial:{ name: 'Aura Primordial', color: '#ff5d8f', icon: '✺', desc: 'Nebula pelangi + serpihan kosmik dari era penciptaan.' },
};

export const RARITIES = ['Biasa', 'Unggul', 'Langka', 'Epik', 'Legendaris', 'Mitos'];
export const RARITY_META = {
  Biasa:      { rank: 1, bonus: 5,  color: '#9aa4b8', stars: 1, weight: 34, aura: null },
  Unggul:     { rank: 2, bonus: 6,  color: '#5cd68a', stars: 2, weight: 27, aura: null },
  Langka:     { rank: 3, bonus: 7,  color: '#59b7ff', stars: 3, weight: 19, aura: null },
  Epik:       { rank: 4, bonus: 8,  color: '#c77dff', stars: 4, weight: 12, aura: 'arcane' },
  Legendaris: { rank: 5, bonus: 9,  color: '#ffc857', stars: 5, weight: 6,  aura: 'solar' },
  Mitos:      { rank: 6, bonus: 10, color: '#ff5d8f', stars: 6, weight: 2,  aura: 'primordial' },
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
    expo: { kepala: ['Puncak Elemental', 'Mahkota Arus Bumi'], badan: ['Pelat Titan', 'Kulit Arus'] },
  },
};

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
        slot, type, size, rarity,
        rank: RARITY_META[rarity].rank,
        bonus: RARITY_META[rarity].bonus,
        aura: RARITY_META[rarity].aura,
        effect: BASE_EFFECT[slot],
        color: TYPE_META_EQ[type].color,
        unique: false,
      });
    }
  }
}

// Equipment unik hanya untuk SEBAGIAN Legendary (1 tier tertinggi: Mitos)
// dan SEBAGIAN Mythic (2 tier tertinggi: Legendaris + Mitos).
// Kunci = ID spesies; tiap entri punya rarity + aura + efek.
export const UNIQUE_EQUIPMENT = {
  // Legendary → tepat 1 equipment unik bertier Mitos
  10: [{ id: 'uniq-solaryx', name: 'Inti Matahari Solaryx', rarity: 'Mitos', bonus: 10, color: '#ffb340', effect: 'Ledakan sinar saat jurus Api mengenai target' }],
  12: [{ id: 'uniq-voltarchon', name: 'Scepter Guntur Ilahi', rarity: 'Mitos', bonus: 10, color: '#ffe457', effect: 'Sambaran rantai pada jurus Electric' }],
  13: [{ id: 'uniq-gaiaeon', name: 'Jantung Gaia Purba', rarity: 'Mitos', bonus: 10, color: '#7de08a', effect: 'Memulihkan sebagian HP tiap serangan Grass' }],
  15: [{ id: 'uniq-aetherion', name: 'Aura Bintang Aether', rarity: 'Mitos', bonus: 10, color: '#f5a3ff', effect: 'Menggandakan kilau jurus Psychic/Fairy' }],
  17: [{ id: 'uniq-borealisk', name: 'Prisma Es Abadi', rarity: 'Mitos', bonus: 10, color: '#9ff5ff', effect: 'Membekukan tapak lawan pada jurus Ice' }],
  // Mythic → tepat 2 equipment unik: tier kedua tertinggi (Legendaris) + tertinggi (Mitos)
  19: [
    { id: 'uniq-lumifae-ld', name: 'Jubah Debu Lumifae', rarity: 'Legendaris', bonus: 9, color: '#ffd0e8', effect: 'Mantel cahaya saat memulai pertarungan' },
    { id: 'uniq-lumifae-mt', name: 'Sayap Bintang Lumifae', rarity: 'Mitos', bonus: 10, color: '#ff9ed2', effect: 'Hujan partikel cahaya pada setiap jurus' },
  ],
  21: [
    { id: 'uniq-nyxmarrow-ld', name: 'Tulang Bayang Nyx', rarity: 'Legendaris', bonus: 9, color: '#b882ff', effect: 'Serangan Dark menembus pertahanan' },
    { id: 'uniq-nyxmarrow-mt', name: 'Sangkaran Nekro Nyx', rarity: 'Mitos', bonus: 10, color: '#e0a8ff', effect: 'Menyerap energi dari lawan yang pingsan' },
  ],
  24: [
    { id: 'uniq-astrapulse-ld', name: 'Lingkar Voltase Astra', rarity: 'Legendaris', bonus: 9, color: '#ffe87a', effect: 'Percikan listrik di awal tiap giliran' },
    { id: 'uniq-astrapulse-mt', name: 'Denyut Astra Pertama', rarity: 'Mitos', bonus: 10, color: '#fff3a8', effect: 'Kombo kilat + cahaya pada jurus terakhir' },
  ],
};

function enrichUnique(entry, owner) {
  return {
    ...entry,
    slot: 'unik',
    type: owner.form,
    size: owner.size,
    ownerId: owner.id,
    owner: owner.name,
    rank: RARITY_META[entry.rarity].rank,
    aura: RARITY_META[entry.rarity].aura,
    unique: true,
  };
}

export function getBaseEquipment(type, size, slot) {
  return EQUIPMENT_CATALOG.find((e) => e.type === type && e.size === size && e.slot === slot);
}

export function getSpeciesEquipment(species, type = species.form, size = species.size) {
  const list = [
    { ...getBaseEquipment(type, size, 'kepala') },
    { ...getBaseEquipment(type, size, 'badan') },
  ];
  for (const u of UNIQUE_EQUIPMENT[species.id] || []) list.push(enrichUnique(u, species));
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
  return {
    ...base, rarity, rank: RARITY_META[rarity].rank,
    bonus: RARITY_META[rarity].bonus, aura: RARITY_META[rarity].aura,
  };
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
