import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TYPES, TYPE_META } from '../src/data/typeChart.js';
import {
  EQUIP_TYPES, SIZES, TYPE_META_EQ, SIZE_META, STAT_KEYS,
  RARITY_META, EQUIPMENT_CATALOG, UNIQUE_EQUIPMENT,
  getSpeciesEquipment, calcEffectiveStats,
} from '../src/data/equipment.js';

const SEED = 20261224;
const TOTAL = 1152;
const OUT = resolve(import.meta.dirname, '../assets/data/monsedex.json');

export const REGIONS = [
  { id: 'sumatra', name: 'Sumatra', area: 'Hutan Hujan Bukit Barisan', open: true, biome: 'Hutan hujan tropis & gunung berapi', color: '#5cd68a' },
  { id: 'jawa', name: 'Jawa', area: 'Dataran Tinggi Priangan', open: true, biome: 'Hutan pegunungan & sawah terasering', color: '#ffcf5c' },
  { id: 'kalimantan', name: 'Kalimantan', area: 'Hutan Khatulistiwa', open: true, biome: 'Rawa gambut & kanopi hutan borneo', color: '#5fe0ff' },
  { id: 'sulawesi', name: 'Sulawesi', area: 'Taman Batu Tondano', open: false, biome: 'Dataran tinggi & gua karst', color: '#9aa4b8' },
  { id: 'nusatenggara', name: 'Nusa Tenggara', area: 'Savana Komodo', open: false, biome: 'Savana kering & pesisir karang', color: '#9aa4b8' },
  { id: 'maluku', name: 'Maluku', area: 'Lautan Bintang', open: false, biome: 'Kepulauan terumbu & arus laut', color: '#9aa4b8' },
  { id: 'papua', name: 'Papua', area: 'Pegunungan Sudirman', open: false, biome: 'Hutan kabut alpine & lembah purba', color: '#9aa4b8' },
];

function rngFactory(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = rngFactory(SEED);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => min + Math.floor(rand() * (max - min + 1));

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mix(a, b, t) {
  const [ar, ag, ab] = hexRgb(a);
  const [br, bg, bb] = hexRgb(b);
  return rgbHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

const TYPE_BIAS = {
  Normal: { hp: 8, atk: 6, def: 4 }, Fire: { spa: 9, spe: 6 }, Water: { hp: 7, spd: 6 },
  Electric: { spe: 9, spa: 6 }, Grass: { hp: 7, def: 6, spa: 5 }, Ice: { spa: 7, def: 5 },
  Fighting: { atk: 10, hp: 4 }, Poison: { def: 5, spd: 5 }, Ground: { atk: 7, hp: 6 },
  Flying: { spe: 8, atk: 4 }, Psychic: { spa: 10, spd: 6 }, Bug: { spe: 5, def: 4 },
  Rock: { def: 10, atk: 5 }, Ghost: { spa: 8, spe: 5 }, Dragon: { atk: 8, spa: 8, hp: 5 },
  Dark: { atk: 7, spe: 6 }, Steel: { def: 11, spd: 8 }, Fairy: { spa: 7, spd: 7 },
};

const ABILITIES = {
  Fire: ['Bara Hidup', 'Panas Kilat', 'Tahan Api'], Water: ['Arus Tenang', 'Pasang Surut', 'Kulit Basah'],
  Electric: ['Isi Diri', 'Voltase Tinggi', 'Kilat Cepat'], Grass: ['Fotosintesis', 'Akar Dalam', 'Spora Lincah'],
  Ice: ['Beku Abadi', 'Hembing Dingin', 'Kristal Murni'], Fighting: ['Semangat Juang', 'Tangan Baja', 'Tekad'],
  Poison: ['Racun Alami', 'Aura Beracun', 'Kulit Tangguh'], Ground: ['Pondasi Bumi', 'Debu Badai', 'Gema Tanah'],
  Flying: ['Sayap Ringan', 'Angin Berkah', 'Lintas Awan'], Psychic: ['Indra Kosmik', 'Tekanan Jiwa', 'Fokus Murni'],
  Bug: ['Insting Kawan', 'Cangkang Keras', 'Pergerakan Cepat'], Rock: ['Perisai Batu', 'Tahan Gempa', 'Keras'],
  Ghost: ['Bayangan Fase', 'Sentuhan Hantu', 'Aura Senyap'], Dragon: ['Darah Naga', 'Napas Purba', 'Pengerahan'],
  Dark: ['Malam Gelap', 'Taktik Licik', 'Tekanan'], Steel: ['Lapisan Baja', 'Magnetik', 'Tahan Karat'],
  Fairy: ['Pesona Cahaya', 'Berkah Bintang', 'Aura Lembut'], Normal: ['Daya Tahan', 'Adaptasi', 'Pantul'],
};

const MOVE_BY_TYPE = {
  Normal: ['Hentakan', 'Serangan Cepat', 'Sinar Netral', 'Pukulan Ganda'],
  Fire: ['Bara Ledak', 'Semburan Api', 'Meteor Merah', 'Putaran Inferno'],
  Water: ['Semburan Air', 'Gelombang Laut', 'Tornado Biru', 'Tetes Abyss'],
  Electric: ['Percikan', 'Sambaran Petir', 'Voltase Maks', 'Badai Ion'],
  Grass: ['Daun Tajam', 'Ikatan Akar', 'Hujan Spora', 'Tumbuh Liar'],
  Ice: ['Serpihan Es', 'Napas Beku', 'Badai Salju', 'Prisma Dingin'],
  Fighting: ['Pukulan Tangan', 'Tendangan Kilat', 'Gelombang Tinju', 'Aura Juara'],
  Poison: ['Suntikan Racun', 'Debu Beracun', 'Awan Asam', 'Sentuhan Nekro'],
  Ground: ['Lempar Batu', 'Gempa Bumi', 'Pilar Pasir', 'Retakan Tanah'],
  Flying: ['Sapuan Sayap', 'Angin Potong', 'Tornado Udara', 'Terbang Tinggi'],
  Psychic: ['Gelombang Pikiran', 'Cahaya Astral', 'Tekanan Batin', 'Bintang Jatuh'],
  Bug: ['Gigit Cangkang', 'Sengatan', 'Kawanan Serangga', 'Tebasan Sayap'],
  Rock: ['Lontaran Batu', 'Longsor', 'Perisai Granit', 'Hujan Meteor'],
  Ghost: ['Sentuhan Bayang', 'Teriak Hantu', 'Lubang Void', 'Fase Malam'],
  Dragon: ['Sinar Naga', 'Cakar Purba', 'Napas Kosmik', 'Gempa Naga'],
  Dark: ['Tusukan Gelap', 'Bayangan Hitam', 'Kilau Malam', 'Serangan Licik'],
  Steel: ['Bilah Baja', 'Lempar Magnet', 'Pelat Penghancur', 'Kilau Logam'],
  Fairy: ['Debu Bintang', 'Pesona Cahaya', 'Sinar Pelangi', 'Berkah Fae'],
};
const UNIVERSAL_MOVES = ['Serangan Dasar', 'Daya Tahan', 'Pukulan Gema', 'Ledakan Netral'];

const SYLLABLE_A = ['Em', 'Tor', 'Va', 'Lu', 'Kry', 'Zep', 'Sol', 'Nyx', 'Astra', 'Gala', 'Ter', 'Ves', 'Py', 'Thal', 'Bri', 'Kor', 'Sil', 'Or', 'Fae', 'Drak'];
const SYLLABLE_B = ['ber', 'lon', 'kai', 'sia', 'vox', 'rin', 'thos', 'mira', 'gorn', 'lyn', 'dra', 'phex', 'wen', 'zar', 'nox', 'lum', 'tide', 'flare'];
const SYLLABLE_C = ['kit', 'rex', 'ion', 'ara', 'guard', 'wisp', 'titan', 'ling', 'vane', 'core', 'pup', 'arch', 'fae', 'drake', 'shell', 'spark', 'bloom'];

const SILHOUETTES = {
  normal: ['knight', 'feline', 'winged', 'mage', 'golem', 'ranger'],
  astral: ['wisp', 'seraph', 'nebula', 'orb', 'specter', 'comet'],
  elemen: ['crystal', 'flame', 'tide', 'stone', 'storm', 'bloom'],
};
const PATTERNS = ['stripes', 'spots', 'glow', 'crystal', 'runes', 'plates'];
const DEX_HABITAT = ['hutan berkabut', 'puncak gunung berapi', 'lautan dalam', 'padang kristal', 'reruntuhan kuno', 'awan badai', 'guwa berpendar', 'taman bintang'];
const DEX_BEHAVIOR = ['menjaga wilayahnya dengan garang', 'mengumpulkan cahaya saat senja', 'berlari menyusuri arus energi', 'berdiam diri lalu meledak dalam serangan', 'memanggil rekan lewat pita cahaya', 'menyerap unsur dari tanah sekitar', 'melindungi makhluk kecil di sekitarnya', 'mengukir pola di permukaan batu'];
const DEX_LORE = ['energinya berdenyut mengikuti ritme jantung', 'sisiknya berubah warna saat emosi meningkat', 'jejak kakinya meninggalkan kilau sesaat', 'suara yang dikeluarkannya menggema lintas lembah', 'intinya menyimpan memori bentang alam purba', 'aura yang memancar cukup untuk menerangi malam'];

function statsFor(stage, types, form, size, category) {
  const key = category === 'Legendary' || category === 'Mythic' ? category : stage;
  const range = { 1: [300, 365], 2: [405, 475], 3: [510, 590], 'Legendary': [665, 725], 'Mythic': [600, 655] }[key];
  const budget = between(range[0], range[1]);
  const weights = Object.fromEntries(STAT_KEYS.map((k) => [k, 1]));
  for (const t of types) for (const [k, v] of Object.entries(TYPE_BIAS[t] || {})) weights[k] += v / 12;
  if (form === 'astral') { weights.spa += 0.3; weights.spd += 0.25; }
  if (form === 'normal') { weights.atk += 0.28; weights.def += 0.15; }
  if (form === 'elemen') { weights.hp += 0.3; weights.def += 0.25; }
  const totalW = Object.values(weights).reduce((a, b) => a + b, 0);
  const stats = {};
  for (const k of STAT_KEYS) stats[k] = Math.round((budget * weights[k]) / totalW);
  for (const [k, v] of Object.entries(SIZE_META[size].statBias)) stats[k] = Math.max(20, stats[k] + v);
  return stats;
}

function ivEvFor(rngLocal, category) {
  const ivCeiling = category === 'Legendary' || category === 'Mythic' ? 31 : 28;
  const ivFloor = category === 'Legendary' ? 20 : category === 'Mythic' ? 18 : 6;
  const iv = {};
  for (const k of STAT_KEYS) iv[k] = ivFloor + Math.floor(rngLocal() * (ivCeiling - ivFloor + 1));
  const ev = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  let remaining = category === 'Legendary' ? 510 : category === 'Mythic' ? 480 : 380;
  const primary = STAT_KEYS.slice().sort((a, b) => iv[b] - iv[a]).slice(0, 2);
  while (remaining >= 4) {
    const k = rngLocal() > 0.55 ? primary[Math.floor(rngLocal() * primary.length)] : STAT_KEYS[Math.floor(rngLocal() * 6)];
    if (ev[k] >= 252) continue;
    const step = Math.min(remaining, 252 - ev[k], 4 + Math.floor(rngLocal() * 24));
    ev[k] += step - (step % 4);
    remaining -= step - (step % 4);
  }
  return { iv, ev };
}

function makeMoves(rngLocal, types, tier) {
  const pool = [];
  for (const t of types) pool.push(...MOVE_BY_TYPE[t].map((name) => ({ name, type: t })));
  pool.push(...MOVE_BY_TYPE.Normal.map((name) => ({ name, type: 'Normal' })));
  for (const name of UNIVERSAL_MOVES) pool.push({ name, type: types[0] });
  const chosen = [];
  const used = new Set();
  while (chosen.length < 6) {
    const m = pool[Math.floor(rngLocal() * pool.length)];
    if (used.has(m.name)) continue;
    used.add(m.name);
    const power = 35 + tier * 18 + Math.floor(rngLocal() * 45);
    chosen.push({
      name: m.name,
      type: m.type,
      category: rngLocal() > 0.45 ? 'Fisik' : 'Khusus',
      power,
      accuracy: 90 + Math.floor(rngLocal() * 11),
      effect: rngLocal() > 0.72 ? pick(['Luka Bakar', 'Racun', 'Beku', 'Ketakutan', 'Turunkan Pertahanan']) : null,
    });
  }
  return chosen;
}

function makeRecipe(rngLocal, form, size, primaryType, silhouetteOverride) {
  const glow = ['Fire', 'Electric', 'Psychic', 'Ghost', 'Fairy', 'Dragon'].includes(primaryType);
  return {
    silhouette: silhouetteOverride || SILHOUETTES[form][Math.floor(rngLocal() * SILHOUETTES[form].length)],
    horns: between(0, form === 'elemen' ? 3 : 2),
    tail: form === 'astral' ? (rngLocal() > 0.5 ? 2 : 0) : between(0, 3),
    eyes: rngLocal() > 0.85 ? 3 : 2,
    pattern: PATTERNS[Math.floor(rngLocal() * PATTERNS.length)],
    aura: glow || form === 'astral' ? primaryType.toLowerCase() : 'none',
    crest: rngLocal() > 0.55,
    glow: glow || form === 'astral',
    wings: form === 'astral' && rngLocal() > 0.35,
  };
}

function paletteFor(types, rngLocal) {
  const primary = mix(TYPE_META[types[0]].color, '#ffffff', rngLocal() * 0.12);
  const secondary = types[1] ? mix(TYPE_META[types[1]].color, primary, 0.32) : mix(primary, '#ffffff', 0.45);
  return {
    primary, secondary,
    shade: mix(primary, '#0b0d17', 0.55),
    outline: mix(primary, '#05060c', 0.82),
    eye: mix(secondary, '#ffffff', 0.6),
  };
}

function dexEntry(name, types, form, size, rngLocal) {
  const f = TYPE_META_EQ[form].label.toLowerCase();
  const s = SIZE_META[size].label.toLowerCase();
  return `${name} adalah Monsekai tipe ${types.join('/')} bertubuh ${f} berukuran ${s}. Konon ia menghuni ${pick(DEX_HABITAT)} dan ${pick(DEX_BEHAVIOR)}. ${pick(DEX_LORE)}.`.replace(/^./, (c) => c.toUpperCase());
}

const usedNames = new Set();
function uniqueName(base, id) {
  if (!usedNames.has(base)) { usedNames.add(base); return base; }
  const tags = ['II', 'III', 'IV', 'V', 'Prime', 'Nova', 'Zero', 'Arc', 'Vex', 'Astra'];
  for (let i = 0; i < 64; i++) {
    const alt = `${base} ${tags[(id + i) % tags.length]}${i >= tags.length ? ' ' + (i + 1) : ''}`;
    if (!usedNames.has(alt)) { usedNames.add(alt); return alt; }
  }
  throw new Error('Tidak bisa membuat nama unik untuk ' + base);
}

const curated = [
  { name: 'Emberkit', types: ['Fire'], form: 'normal', size: 'tiny', category: 'Starter', stage: 1, evolution: 2, silhouette: 'feline', ability: 'Bara Hidup' },
  { name: 'Cinderclaw', types: ['Fire', 'Fighting'], form: 'normal', size: 'tiny', category: 'Starter', stage: 2, evolution: 3, silhouette: 'knight', ability: 'Panas Kilat' },
  { name: 'Infernovex', types: ['Fire', 'Steel'], form: 'normal', size: 'expo', category: 'Starter', stage: 3, evolution: null, silhouette: 'golem', ability: 'Tahan Api' },
  { name: 'Tidepup', types: ['Water'], form: 'elemen', size: 'tiny', category: 'Starter', stage: 1, evolution: 5, silhouette: 'tide', ability: 'Arus Tenang' },
  { name: 'Coraltide', types: ['Water', 'Fairy'], form: 'elemen', size: 'tiny', category: 'Starter', stage: 2, evolution: 6, silhouette: 'crystal', ability: 'Pasang Surut' },
  { name: 'Abyssalord', types: ['Water', 'Dragon'], form: 'elemen', size: 'expo', category: 'Starter', stage: 3, evolution: null, silhouette: 'storm', ability: 'Kulit Basah' },
  { name: 'Sproutling', types: ['Grass'], form: 'normal', size: 'tiny', category: 'Starter', stage: 1, evolution: 8, silhouette: 'ranger', ability: 'Fotosintesis' },
  { name: 'Bloomguard', types: ['Grass', 'Fairy'], form: 'normal', size: 'tiny', category: 'Starter', stage: 2, evolution: 9, silhouette: 'mage', ability: 'Akar Dalam' },
  { name: 'Verdantitan', types: ['Grass', 'Ground'], form: 'elemen', size: 'expo', category: 'Starter', stage: 3, evolution: null, silhouette: 'stone', ability: 'Spora Lincah' },
  { name: 'Solaryx', types: ['Fire', 'Flying'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'seraph', ability: 'Bara Kosmik' },
  { name: 'Thalassor', types: ['Water', 'Ice'], form: 'elemen', size: 'expo', category: 'Legendary', silhouette: 'tide', ability: 'Pasang Abadi' },
  { name: 'Voltarchon', types: ['Electric', 'Dragon'], form: 'normal', size: 'expo', category: 'Legendary', silhouette: 'golem', ability: 'Voltase Ilahi' },
  { name: 'Gaiaeon', types: ['Grass', 'Ground'], form: 'elemen', size: 'expo', category: 'Legendary', silhouette: 'bloom', ability: 'Jantung Bumi' },
  { name: 'Noctivane', types: ['Dark', 'Ghost'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'specter', ability: 'Malam Abadi' },
  { name: 'Aetherion', types: ['Psychic', 'Fairy'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'nebula', ability: 'Indra Kosmik' },
  { name: 'Ferrumprime', types: ['Steel', 'Rock'], form: 'normal', size: 'expo', category: 'Legendary', silhouette: 'knight', ability: 'Lapisan Baja' },
  { name: 'Borealisk', types: ['Ice', 'Dragon'], form: 'elemen', size: 'expo', category: 'Legendary', silhouette: 'crystal', ability: 'Beku Purba' },
  { name: 'Zephyrion', types: ['Flying', 'Dragon'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'comet', ability: 'Angin Berkah' },
  { name: 'Lumifae', types: ['Fairy', 'Psychic'], form: 'astral', size: 'tiny', category: 'Mythic', silhouette: 'wisp', ability: 'Berkah Bintang' },
  { name: 'Chronowisp', types: ['Psychic', 'Ghost'], form: 'astral', size: 'tiny', category: 'Mythic', silhouette: 'orb', ability: 'Gema Waktu' },
  { name: 'Nyxmarrow', types: ['Dark', 'Poison'], form: 'normal', size: 'tiny', category: 'Mythic', silhouette: 'mage', ability: 'Sentuhan Nekro' },
  { name: 'Vespira', types: ['Bug', 'Flying'], form: 'elemen', size: 'tiny', category: 'Mythic', silhouette: 'flame', ability: 'Kawanan Kilat' },
  { name: 'Terracore', types: ['Ground', 'Rock'], form: 'elemen', size: 'tiny', category: 'Mythic', silhouette: 'stone', ability: 'Pondasi Bumi' },
  { name: 'Astrapulse', types: ['Electric', 'Fairy'], form: 'astral', size: 'tiny', category: 'Mythic', silhouette: 'comet', ability: 'Pesona Voltase' },
];

const species = [];

function addSpecies(cfg, id) {
  const localRng = rngFactory(SEED + id * 7919);
  const pickR = (arr) => arr[Math.floor(localRng() * arr.length)];
  const name = uniqueName(cfg.name, id);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const baseStats = statsFor(cfg.stage || 3, cfg.types, cfg.form, cfg.size, cfg.category);
  const { iv, ev } = ivEvFor(localRng, cfg.category);
  const effectiveStats = calcEffectiveStats(baseStats, iv, ev, 50);
  const recipe = makeRecipe(localRng, cfg.form, cfg.size, cfg.types[0], cfg.silhouette);
  if (cfg.category === 'Legendary' || cfg.category === 'Mythic') { recipe.horns = 3; recipe.crest = true; recipe.glow = true; }
  const regionId = cfg.region || REGIONS[(id * 5 + Math.floor(id / 13)) % REGIONS.length].id;
  const region = REGIONS.find((r) => r.id === regionId);
  const equipment = getSpeciesEquipment(id, cfg.form, cfg.size);
  const bst = Object.values(baseStats).reduce((a, b) => a + b, 0);
  return {
    id, name, slug, category: cfg.category,
    form: cfg.form, size: cfg.size,
    types: cfg.types,
    region: region.id,
    regionName: region.name,
    regionOpen: region.open,
    stage: cfg.stage || (cfg.category === 'Normal' ? (localRng() > 0.55 ? 3 : localRng() > 0.5 ? 2 : 1) : 3),
    baseStats, iv, ev, level: 50, effectiveStats, bst,
    abilities: [cfg.ability || pickR(ABILITIES[cfg.types[0]]), pickR(ABILITIES[cfg.types[1] || cfg.types[0]])],
    hiddenAbility: pickR(ABILITIES[cfg.types[0]]),
    height: Number(((cfg.size === 'expo' ? 2.2 : 0.35) + localRng() * (cfg.size === 'expo' ? 4.8 : 0.65)).toFixed(2)),
    weight: Number(((cfg.size === 'expo' ? 180 : 3) + localRng() * (cfg.size === 'expo' ? 760 : 22)).toFixed(1)),
    palette: paletteFor(cfg.types, localRng),
    recipe,
    moves: makeMoves(localRng, cfg.types, cfg.category === 'Legendary' || cfg.category === 'Mythic' ? 3 : (cfg.stage || 2)),
    evolution: cfg.evolution ? { to: cfg.evolution, name: curated[cfg.evolution - 1].name } : null,
    equipment,
    dexEntry: dexEntry(name, cfg.types, cfg.form, cfg.size, localRng),
  };
}

// Kurasi region untuk 24 spesies utama: semua di 3 area yang terbuka.
const OPEN_ROTATION = ['sumatra', 'jawa', 'kalimantan'];
curated.forEach((cfg, i) => { cfg.region = OPEN_ROTATION[i % 3]; });
curated.forEach((cfg, i) => species.push(addSpecies(cfg, i + 1)));

const TYPE_PAIRS = [];
for (const a of TYPES) {
  TYPE_PAIRS.push([a]);
  for (const b of TYPES) if (a !== b) TYPE_PAIRS.push([a, b]);
}

let id = curated.length + 1;
while (species.length < TOTAL) {
  const pair = TYPE_PAIRS[(id * 37 + Math.floor(id / 19)) % TYPE_PAIRS.length];
  const form = EQUIP_TYPES[id % 3];
  const size = SIZES[(id + Math.floor(id / 7)) % 2];
  const stage = [1, 2, 3][id % 3];
  const name = uniqueName(pick(SYLLABLE_A) + pick(SYLLABLE_B) + (id % 4 === 0 ? pick(SYLLABLE_C) : ''), id);
  species.push(addSpecies({ name, types: pair, form, size, category: 'Normal', stage }, id));
  id++;
}

const uniqueCatalog = Object.entries(UNIQUE_EQUIPMENT).map(([sid, u]) => {
  const owner = species[Number(sid) - 1];
  return {
    ...u, slot: 'unik', type: owner.form, size: owner.size,
    ownerId: Number(sid), owner: owner.name,
  };
});

const payload = {
  meta: {
    name: 'Monsedex',
    version: '0.2.0',
    seed: SEED,
    count: species.length,
    types: TYPES,
    equipTypes: EQUIP_TYPES,
    sizes: SIZES,
    regions: REGIONS,
    legendaryCount: species.filter((s) => s.category === 'Legendary').length,
    mythicCount: species.filter((s) => s.category === 'Mythic').length,
    baseEquipmentCount: EQUIPMENT_CATALOG.length,
    uniqueEquipmentCount: uniqueCatalog.length,
    generatedAt: new Date().toISOString(),
  },
  equipmentCatalog: [...EQUIPMENT_CATALOG, ...uniqueCatalog],
  species,
};

mkdirSync(resolve(OUT, '..'), { recursive: true });
writeFileSync(OUT, JSON.stringify(payload));
console.log(`[dex] ${species.length} Monsekai -> ${OUT}`);
console.log(`[dex] Equipment dasar: ${EQUIPMENT_CATALOG.length} (6 kepala + 6 badan), unik: ${uniqueCatalog.length}`);
console.log(`[dex] Region terbuka: ${REGIONS.filter((r) => r.open).map((r) => r.name).join(', ')}`);
