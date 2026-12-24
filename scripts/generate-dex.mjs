import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TYPES, TYPE_META } from '../src/data/typeChart.js';
import {
  EQUIP_TYPES, SIZES, TYPE_META_EQ, SIZE_META, STAT_KEYS,
  RARITY_META, AURA_META, EQUIPMENT_CATALOG, UNIQUE_EQUIPMENT,
  getSpeciesEquipment, calcEffectiveStats,
} from '../src/data/equipment.js';
import { ITEMS } from '../src/data/items.js';
import { initMastery } from '../src/data/mastery.js';

const SEED = 20261224;
const TOTAL = 1152;
const OUT = resolve(import.meta.dirname, '../assets/data/monsedex.json');

// Kalimantan dibagi 3 area; hanya 1 yang terbuka sekarang, 2 dibuka lewat quest.
export const REGIONS = [
  { id: 'sumatra', name: 'Sumatra', area: 'Hutan Hujan Bukit Barisan', open: true, biome: 'Hutan hujan tropis & gunung berapi', color: '#5cd68a', shape: 'sumatra' },
  { id: 'jawa', name: 'Jawa', area: 'Dataran Tinggi Priangan', open: true, biome: 'Hutan pegunungan & sawah terasering', color: '#ffcf5c', shape: 'jawa' },
  { id: 'kalimantan-barat', name: 'Kalimantan Barat', area: 'Rawa Kapuas', open: true, biome: 'Rawa gambut & kanopi hutan borneo', color: '#5fe0ff', shape: 'kalimantan-barat', parent: 'kalimantan' },
  { id: 'kalimantan-tengah', name: 'Kalimantan Tengah', area: 'Hutan Khatulistiwa', open: false, unlockQuest: 'q-relik-cahaya', biome: 'Hutan hutan lebat & sungai berliku', color: '#5fe0ff', shape: 'kalimantan-tengah', parent: 'kalimantan' },
  { id: 'kalimantan-timur', name: 'Kalimantan Timur', area: 'Pegunungan Meratus', open: false, unlockQuest: 'q-serpihan-obsidian', biome: 'Gua karst & puncak kabut', color: '#5fe0ff', shape: 'kalimantan-timur', parent: 'kalimantan' },
  { id: 'sulawesi', name: 'Sulawesi', area: 'Taman Batu Tondano', open: false, biome: 'Dataran tinggi & gua karst', color: '#9aa4b8', shape: 'sulawesi' },
  { id: 'nusatenggara', name: 'Nusa Tenggara', area: 'Savana Komodo', open: false, biome: 'Savana kering & pesisir karang', color: '#9aa4b8', shape: 'nusatenggara' },
  { id: 'maluku', name: 'Maluku', area: 'Lautan Bintang', open: false, biome: 'Kepulauan terumbu & arus laut', color: '#9aa4b8', shape: 'maluku' },
  { id: 'papua', name: 'Papua', area: 'Pegunungan Sudirman', open: false, biome: 'Hutan kabut alpine & lembah purba', color: '#9aa4b8', shape: 'papua' },
];
export const OPEN_REGIONS = REGIONS.filter((r) => r.open);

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
const STATUS_MOVES = [
  { name: 'Aura Bertahan', type: 'Normal', effect: 'Naikkan Pertahanan' },
  { name: 'Pusat Tenang', type: 'Psychic', effect: 'Naikkan Ketahanan' },
  { name: 'Teriak Semangat', type: 'Normal', effect: 'Naikkan Kecepatan' },
];

const SILHOUETTES = {
  normal: ['knight', 'feline', 'winged', 'mage', 'golem', 'ranger', 'beast'],
  astral: ['wisp', 'seraph', 'nebula', 'orb', 'specter', 'comet'],
  elemen: ['crystal', 'flame', 'tide', 'stone', 'storm', 'bloom'],
};
const PATTERNS = ['stripes', 'spots', 'glow', 'crystal', 'runes', 'plates', 'fur', 'scales'];
const TEMPERAMENTS = ['fierce', 'fierce', 'cute', 'cute', 'noble', 'playful'];
const DEX_HABITAT = ['hutan berkabut', 'puncak gunung berapi', 'lautan dalam', 'padang kristal', 'reruntuhan kuno', 'awan badai', 'guwa berpendar', 'taman bintang'];
const DEX_BEHAVIOR = ['menjaga wilayahnya dengan garang', 'mengumpulkan cahaya saat senja', 'berlari menyusuri arus energi', 'berdiam diri lalu meledak dalam serangan', 'memanggil rekan lewat pita cahaya', 'menyerap unsur dari tanah sekitar', 'melindungi makhluk kecil di sekitarnya', 'mengukir pola di permukaan batu'];
const DEX_LORE = ['energinya berdenyut mengikuti ritme jantung', 'sisiknya berubah warna saat emosi meningkat', 'jejak kakinya meninggalkan kilau sesaat', 'suara yang dikeluarkannya menggema lintas lembah', 'intinya menyimpan memori bentang alam purba', 'aura yang memancar cukup untuk menerangi malam'];

function statsFor(stage, types, form, size, category) {
  const key = category === 'Legendary' || category === 'Mythic' || category === 'Pencipta' ? category : stage;
  const range = { 1: [300, 365], 2: [405, 475], 3: [510, 590], Legendary: [665, 725], Mythic: [600, 655], Pencipta: [900, 900] }[key];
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
    const rounded = step - (step % 4);
    ev[k] += rounded;
    remaining -= rounded;
  }
  return { iv, ev };
}

function makeMoves(rngLocal, types, tier) {
  const pool = [];
  for (const t of types) pool.push(...MOVE_BY_TYPE[t].map((name) => ({ name, type: t, kind: 'damage' })));
  pool.push(...MOVE_BY_TYPE.Normal.map((name) => ({ name, type: 'Normal', kind: 'damage' })));
  for (const m of STATUS_MOVES) pool.push({ ...m, kind: 'status' });
  const chosen = [];
  const used = new Set();
  while (chosen.length < 6) {
    const m = pool[Math.floor(rngLocal() * pool.length)];
    if (used.has(m.name)) continue;
    used.add(m.name);
    const isStatus = m.kind === 'status';
    chosen.push({
      name: m.name,
      type: m.type,
      kind: m.kind,
      category: isStatus ? 'Status' : (rngLocal() > 0.45 ? 'Fisik' : 'Khusus'),
      power: isStatus ? 0 : 35 + tier * 18 + Math.floor(rngLocal() * 45),
      accuracy: 90 + Math.floor(rngLocal() * 11),
      effect: isStatus ? m.effect : (rngLocal() > 0.72 ? pick(['Luka Bakar', 'Racun', 'Beku', 'Ketakutan', 'Turunkan Pertahanan']) : null),
      mastery: initMastery(),
    });
  }
  return chosen;
}

function makeRecipe(rngLocal, form, size, primaryType, silhouetteOverride, category) {
  const glow = ['Fire', 'Electric', 'Psychic', 'Ghost', 'Fairy', 'Dragon'].includes(primaryType);
  const temper = category === 'Legendary' || category === 'Pencipta' ? 'fierce' : pick(TEMPERAMENTS);
  return {
    silhouette: silhouetteOverride || pick(SILHOUETTES[form]),
    horns: between(0, form === 'elemen' ? 3 : 2),
    tail: form === 'astral' ? (rngLocal() > 0.5 ? 2 : 0) : between(0, 3),
    eyes: rngLocal() > 0.85 ? 3 : 2,
    pattern: pick(PATTERNS),
    aura: glow || form === 'astral' ? primaryType.toLowerCase() : 'none',
    crest: rngLocal() > 0.55,
    glow: glow || form === 'astral',
    wings: form === 'astral' && rngLocal() > 0.35,
    temperament: temper,
    coats: pick(['fur', 'scale', 'plate', 'chitin', 'feather']),
  };
}

function paletteFor(types, rngLocal) {
  const primary = mix(TYPE_META[types[0]].color, '#ffffff', rngLocal() * 0.12);
  const secondary = types[1] ? mix(TYPE_META[types[1]].color, primary, 0.32) : mix(primary, '#ffffff', 0.45);
  return {
    primary, secondary,
    highlight: mix(primary, '#ffffff', 0.55),
    mid: mix(primary, '#0b0d17', 0.22),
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

// ---------------- Nama unik beragam sumber, tanpa duplikasi token / angka Romawi ----------------
const USED_NAMES = new Set();
const USED_TOKENS = new Set();
const ROMAN = /^(I|II|III|IV|V|VI|VII|VIII|IX|X)$/;
function tokenize(name) {
  return name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1 && !ROMAN.test(w));
}
function reserveName(name) {
  USED_NAMES.add(name.toLowerCase());
  for (const t of tokenize(name)) USED_TOKENS.add(t);
}
function uniqueName(base, rngLocal) {
  const lower = base.toLowerCase();
  if (!USED_NAMES.has(lower) && tokenize(base).every((t) => !USED_TOKENS.has(t))) {
    reserveName(base);
    return base;
  }
  return null;
}

// Kurasi 24 spesies utama + 2 Pencipta (nama dari mitologi Nordik, Kitab Sukses Solomon,
// wayang/Jawa kuno, sejarah & fantasi; tidak memakai akhiran "mon" atau angka Romawi).
const curated = [
  { name: 'Emberkit', types: ['Fire'], form: 'normal', size: 'tiny', category: 'Starter', stage: 1, evolution: 2, silhouette: 'feline', ability: 'Bara Hidup' },
  { name: 'Cinderclaw', types: ['Fire', 'Fighting'], form: 'normal', size: 'tiny', category: 'Starter', stage: 2, evolution: 3, silhouette: 'knight', ability: 'Panas Kilat' },
  { name: 'Infernovex', types: ['Fire', 'Steel'], form: 'normal', size: 'expo', category: 'Starter', stage: 3, evolution: null, silhouette: 'golem', ability: 'Tahan Api' },
  { name: 'Tidewisp', types: ['Water'], form: 'elemen', size: 'tiny', category: 'Starter', stage: 1, evolution: 5, silhouette: 'tide', ability: 'Arus Tenang' },
  { name: 'Coralveil', types: ['Water', 'Fairy'], form: 'elemen', size: 'tiny', category: 'Starter', stage: 2, evolution: 6, silhouette: 'crystal', ability: 'Pasang Surut' },
  { name: 'Abyssalord', types: ['Water', 'Dragon'], form: 'elemen', size: 'expo', category: 'Starter', stage: 3, evolution: null, silhouette: 'storm', ability: 'Kulit Basah' },
  { name: 'Sproutale', types: ['Grass'], form: 'normal', size: 'tiny', category: 'Starter', stage: 1, evolution: 8, silhouette: 'ranger', ability: 'Fotosintesis' },
  { name: 'Bloomward', types: ['Grass', 'Fairy'], form: 'normal', size: 'tiny', category: 'Starter', stage: 2, evolution: 9, silhouette: 'mage', ability: 'Akar Dalam' },
  { name: 'Verdantitan', types: ['Grass', 'Ground'], form: 'elemen', size: 'expo', category: 'Starter', stage: 3, evolution: null, silhouette: 'stone', ability: 'Spora Lincah' },
  // 3 Legendary per area terbuka = 9 Legendary yang tersedia
  { name: 'Solaryx', types: ['Fire', 'Flying'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'seraph', ability: 'Bara Kosmik', region: 'sumatra' },
  { name: 'Boreas Vault', types: ['Ice', 'Flying'], form: 'elemen', size: 'expo', category: 'Legendary', silhouette: 'crystal', ability: 'Angin Utara', region: 'sumatra' },
  { name: 'Voltarchon', types: ['Electric', 'Dragon'], form: 'normal', size: 'expo', category: 'Legendary', silhouette: 'golem', ability: 'Voltase Ilahi', region: 'sumatra' },
  { name: 'Gaiaeon', types: ['Grass', 'Ground'], form: 'elemen', size: 'expo', category: 'Legendary', silhouette: 'bloom', ability: 'Jantung Bumi', region: 'jawa' },
  { name: 'Noctivane', types: ['Dark', 'Ghost'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'specter', ability: 'Malam Abadi', region: 'jawa' },
  { name: 'Aetherion', types: ['Psychic', 'Fairy'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'nebula', ability: 'Indra Kosmik', region: 'jawa' },
  { name: 'Ferrumprime', types: ['Steel', 'Rock'], form: 'normal', size: 'expo', category: 'Legendary', silhouette: 'knight', ability: 'Lapisan Baja', region: 'kalimantan-barat' },
  { name: 'Borealisk', types: ['Ice', 'Dragon'], form: 'elemen', size: 'expo', category: 'Legendary', silhouette: 'crystal', ability: 'Beku Purba', region: 'kalimantan-barat' },
  { name: 'Zephyrion', types: ['Flying', 'Dragon'], form: 'astral', size: 'expo', category: 'Legendary', silhouette: 'comet', ability: 'Angin Berkah', region: 'kalimantan-barat' },
  // Mythic
  { name: 'Lumifae', types: ['Fairy', 'Psychic'], form: 'astral', size: 'tiny', category: 'Mythic', silhouette: 'wisp', ability: 'Berkah Bintang', region: 'sumatra' },
  { name: 'Chronowisp', types: ['Psychic', 'Ghost'], form: 'astral', size: 'tiny', category: 'Mythic', silhouette: 'orb', ability: 'Gema Waktu', region: 'jawa' },
  { name: 'Nyxmarrow', types: ['Dark', 'Poison'], form: 'normal', size: 'tiny', category: 'Mythic', silhouette: 'mage', ability: 'Sentuhan Nekro', region: 'kalimantan-barat' },
  { name: 'Vespira', types: ['Bug', 'Flying'], form: 'elemen', size: 'tiny', category: 'Mythic', silhouette: 'flame', ability: 'Kawanan Kilat', region: 'sumatra' },
  { name: 'Terracore', types: ['Ground', 'Rock'], form: 'elemen', size: 'tiny', category: 'Mythic', silhouette: 'stone', ability: 'Pondasi Bumi', region: 'jawa' },
  { name: 'Astrapulse', types: ['Electric', 'Fairy'], form: 'astral', size: 'tiny', category: 'Mythic', silhouette: 'comet', ability: 'Pesona Voltase', region: 'kalimantan-barat' },
];
curated.forEach((c) => reserveName(c.name));
reserveName('Alba Sphaera');
reserveName('Ater Cubus');

// Sumber kosakata tidak dipakai ulang lintas spesies.
const LORE_WORDS = [
  // Nordik
  'Fenrir', 'Yggdras', 'Bifrost', 'Svartalf', 'Skadi', 'Mjoln', 'Valkyr', 'Ragnar', 'Fimbul',
  'Niflheim', 'Muspel', 'Vanir', 'Aesir', 'Hugin', 'Munin', 'Jormung', 'Sleipnir', 'Garm',
  'Draugr', 'Vana', 'Eitr', 'Galdr', 'Runar', 'Urd', 'Verdandi', 'Skuld', 'Vidarr', 'Alfheim',
  'Bael', 'Surtr', 'Loki', 'Odin', 'Freya', 'Baldr', 'Heimdall', 'Norns', 'Hela', 'Svart',
  // Kitab Sukses Solomon / grimoire
  'Raziel', 'Malach', 'Zaphkiel', 'Sariel', 'Cassiel', 'Bethor', 'Enoch', 'Sepher', 'Sigil',
  'Pentalpha', 'Arbatel', 'Lemegeton', 'Shem', 'Nuriel', 'Anael', 'Zadkiel', 'Barattiel',
  'Achaiah', 'Ilda', 'Asmodel', 'Tzaph', 'Geburah', 'Chesed', 'Kether', 'Binah', 'Chokmah',
  'Yesod', 'Malkuth', 'Hod', 'Netzach', 'Tiphereth', 'Daath', 'Elohim', 'Sabaoth', 'Adonai',
  // Jawa / Nusantara kuno
  'Arjuna', 'Bima', 'Gatot', 'Kala', 'Rangga', 'Surya', 'Cakra', 'Wukir', 'Baskara',
  'Nirmala', 'Laksmana', 'Dewi', 'Bayu', 'Agni', 'Sampurna', 'Wijaya', 'Kusuma', 'Ratna',
  'Prabu', 'Pandawa', 'Kurawa', 'Dwaraka', 'Banyu', 'Sasmita', 'Wibawa', 'Sekar', 'Laras',
  'Tirta', 'Giri', 'Wana', 'Bumi', 'Akasa', 'Cahya', 'Lintang', 'Sengkala', 'Aji', 'Sakti',
  // Sejarah / mitologi klasik
  'Atlas', 'Hyperion', 'Boreas', 'Zephyr', 'Thalassa', 'Chronos', 'Erebus', 'Selene',
  'Helios', 'Triton', 'Nereus', 'Orpheus', 'Lyra', 'Draco', 'Phoenix', 'Griffin', 'Basilisk',
  'Chimera', 'Leviathan', 'Behemoth', 'Manticore', 'Dryad', 'Naiad', 'Satyr', 'Titan',
  'Olympus', 'Styx', 'Lethe', 'Elysium', 'Circe', 'Medea', 'Perseus', 'Cassiopeia', 'Andromeda',
  'Vesper', 'Solace', 'Halcyon', 'Kestrel', 'Morrow', 'Sanctum', 'Reliquary', 'Zenith', 'Nadir',
  'Aegis', 'Tempest', 'Mirage', 'Requiem', 'Obsidian', 'Aurora', 'Cobalt', 'Onyx', 'Opal',
  'Amber', 'Jade', 'Quill', 'Thorne', 'Vale', 'Wren', 'Cinder', 'Ember', 'Lumen', 'Dusk',
];
const PREFIXES = [
  'Ael', 'Ar', 'Bel', 'Brim', 'Cal', 'Cael', 'Cor', 'Cy', 'Dae', 'Dor', 'Drak', 'El', 'Ery',
  'Fae', 'Fen', 'Fyr', 'Gal', 'Gel', 'Gly', 'Grim', 'Hal', 'Hel', 'Hyr', 'Ith', 'Jor', 'Kael',
  'Kar', 'Kel', 'Kor', 'Kry', 'Lae', 'Lor', 'Lum', 'Mal', 'Mar', 'Mor', 'Nae', 'Ner', 'Nil',
  'Nyx', 'Or', 'Ost', 'Pyr', 'Qua', 'Ral', 'Ryn', 'Sae', 'Sol', 'Syl', 'Tal', 'Thal', 'Tor',
  'Umb', 'Val', 'Van', 'Vel', 'Vor', 'Vyr', 'Wyn', 'Xan', 'Yar', 'Zan', 'Zep', 'Zyr',
  'Ab', 'Ad', 'Al', 'Am', 'An', 'Ap', 'As', 'At', 'Av', 'Ba', 'Be', 'Bi', 'Bo', 'Ca', 'Ce',
  'Ch', 'Da', 'De', 'Di', 'Dr', 'Du', 'Eb', 'Ed', 'Ek', 'En', 'Er', 'Es', 'Fa', 'Fe', 'Fi',
  'Fo', 'Ga', 'Ge', 'Ha', 'He', 'Hi', 'Ho', 'Im', 'In', 'Is', 'Ka', 'Ke', 'Ki', 'La', 'Le',
  'Li', 'Ma', 'Me', 'Mi', 'Mo', 'Na', 'Ne', 'Ni', 'No', 'Pa', 'Pe', 'Pi', 'Ra', 'Re', 'Ri',
  'Ro', 'Sa', 'Se', 'Si', 'So', 'Ta', 'Te', 'Ti', 'To', 'Ul', 'Ur', 'Ve', 'Vi', 'Vo', 'Ya', 'Za',
];
const SUFFIXES = [
  'ara', 'ion', 'ith', 'ora', 'iel', 'eth', 'wyn', 'mere', 'vale', 'dris', 'kith', 'lune',
  'rath', 'sia', 'thos', 'vane', 'wisp', 'zar', 'lyn', 'phen', 'gorn', 'mira', 'tide',
  'flare', 'born', 'crest', 'fang', 'glow', 'halo', 'heart', 'horn', 'leaf', 'light',
  'mark', 'night', 'peak', 'reef', 'root', 'scale', 'song', 'spark', 'stone', 'storm',
  'strike', 'thorn', 'tide', 'veil', 'ward', 'wing', 'wrought', 'bloom', 'claw', 'dusk',
  'fall', 'fire', 'frost', 'gate', 'glade', 'hollow', 'hunt', 'keep', 'lord', 'mist',
  'oath', 'path', 'pride', 'rise', 'rune', 'shadow', 'shell', 'sigil', 'spire', 'star',
  'trace', 'wake', 'weave', 'whisper', 'wild', 'wind', 'winter', 'wraith', 'a', 'en', 'ir', 'us',
];

function* namePool(rngLocal) {
  const singles = LORE_WORDS.slice().sort(() => rngLocal() - 0.5);
  for (const w of singles) {
    const n = uniqueName(w, rngLocal);
    if (n) yield n;
  }
  const pre = PREFIXES.slice().sort(() => rngLocal() - 0.5);
  const suf = SUFFIXES.slice().sort(() => rngLocal() - 0.5);
  // Pasangan unik: tiap token dipakai paling banyak sekali di seluruh Dex.
  for (let i = 0; i < pre.length; i++) {
    for (let j = 0; j < suf.length; j++) {
      const a = pre[(i + j * 7) % pre.length];
      const b = suf[(j + i * 5) % suf.length];
      if (a.toLowerCase() === b.toLowerCase()) continue;
      const base = rngLocal() > 0.78 ? `${a} ${b}` : `${a}${b}`;
      const n = uniqueName(base, rngLocal);
      if (n) yield n;
    }
  }
}

function addSpecies(cfg, id) {
  const localRng = rngFactory(SEED + id * 7919);
  const pickR = (arr) => arr[Math.floor(localRng() * arr.length)];
  const name = cfg.name;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const baseStats = statsFor(cfg.stage || 3, cfg.types, cfg.form, cfg.size, cfg.category);
  const { iv, ev } = ivEvFor(localRng, cfg.category);
  const effectiveStats = calcEffectiveStats(baseStats, iv, ev, 50);
  const recipe = makeRecipe(localRng, cfg.form, cfg.size, cfg.types[0], cfg.silhouette, cfg.category);
  if (cfg.category === 'Legendary' || cfg.category === 'Mythic' || cfg.category === 'Pencipta') {
    recipe.horns = 3; recipe.crest = true; recipe.glow = true;
  }
  const regionPool = localRng() < 0.68 ? OPEN_REGIONS : REGIONS.filter((r) => !r.open);
  const regionId = cfg.region || regionPool[id % regionPool.length].id;
  const region = REGIONS.find((r) => r.id === regionId);
  const bst = Object.values(baseStats).reduce((a, b) => a + b, 0);
  const sp = {
    id, name, slug, category: cfg.category,
    catchable: cfg.category !== 'Pencipta',
    creator: cfg.creator || null,
    form: cfg.form, size: cfg.size,
    types: cfg.types,
    region: region.id,
    regionName: region.name,
    regionOpen: region.open,
    stage: cfg.stage || (cfg.category === 'Normal' ? (localRng() > 0.55 ? 3 : localRng() > 0.5 ? 2 : 1) : 3),
    baseStats, iv, ev, level: 50, effectiveStats, bst,
    abilities: cfg.category === 'Pencipta' ? ['Kodrat Pencipta', 'Keabadian'] : [cfg.ability || pickR(ABILITIES[cfg.types[0]]), pickR(ABILITIES[cfg.types[1] || cfg.types[0]])],
    hiddenAbility: pickR(ABILITIES[cfg.types[0]]),
    height: Number(((cfg.size === 'expo' ? 2.2 : 0.35) + localRng() * (cfg.size === 'expo' ? 4.8 : 0.65)).toFixed(2)),
    weight: Number(((cfg.size === 'expo' ? 180 : 3) + localRng() * (cfg.size === 'expo' ? 760 : 22)).toFixed(1)),
    palette: paletteFor(cfg.types, localRng),
    recipe,
    moves: makeMoves(localRng, cfg.types, cfg.category === 'Legendary' || cfg.category === 'Mythic' ? 3 : (cfg.stage || 2)),
    evolution: cfg.evolution ? { to: cfg.evolution, name: curated[cfg.evolution - 1].name } : null,
    equipment: [],
    dexEntry: cfg.category === 'Pencipta' ? cfg.dexEntry : dexEntry(name, cfg.types, cfg.form, cfg.size, localRng),
  };
  if (cfg.creator === 'sphere') { sp.height = 12.0; sp.weight = 0; sp.palette = { primary: '#ffffff', secondary: '#e8f2ff', highlight: '#ffffff', mid: '#e6eeff', shade: '#b9c8e0', outline: '#dbe7ff', eye: '#ffffff' }; }
  if (cfg.creator === 'cube') { sp.height = 12.0; sp.weight = 0; sp.palette = { primary: '#14141c', secondary: '#3a1220', highlight: '#3c3c52', mid: '#111119', shade: '#05050a', outline: '#ff3b5c', eye: '#ff3b5c' }; }
  return sp;
}

const species = [];
curated.forEach((cfg, i) => species.push(addSpecies(cfg, i + 1)));

const TYPE_PAIRS = [];
for (const a of TYPES) {
  TYPE_PAIRS.push([a]);
  for (const b of TYPES) if (a !== b) TYPE_PAIRS.push([a, b]);
}
const gen = namePool(rand);
let id = curated.length + 1;
while (species.length < TOTAL) {
  const pair = TYPE_PAIRS[(id * 37 + Math.floor(id / 19)) % TYPE_PAIRS.length];
  const form = EQUIP_TYPES[id % 3];
  const size = SIZES[(id + Math.floor(id / 7)) % 2];
  const stage = [1, 2, 3][id % 3];
  const name = gen.next().value;
  if (!name) throw new Error(`Kosakata nama habis di #${id}`);
  species.push(addSpecies({ name, types: pair, form, size, category: 'Normal', stage }, id));
  id++;
}

// 2 Legendary Pencipta: Bola Putih & Kotak Hitam — tidak dapat ditangkap, hanya cerita quest.
const creators = [
  {
    name: 'Alba Sphaera', creator: 'sphere', types: ['Normal'], form: 'astral', size: 'expo',
    category: 'Pencipta', region: 'sumatra', silhouette: 'orb',
    dexEntry: 'Alba Sphaera, Bola Putih yang melayang di atas segala hutan. Ia meniupkan cahaya pertama ke dalam tanah sehingga mahluk Monsekai mulai bernapas. Tak ada bola yang mampu menangkapnya; ia hanya berbicara kepada mereka yang menyelesaikan ujian qurun.',
  },
  {
    name: 'Ater Cubus', creator: 'cube', types: ['Dark'], form: 'astral', size: 'expo',
    category: 'Pencipta', region: 'kalimantan-barat', silhouette: 'orb',
    dexEntry: 'Ater Cubus, Kotak Hitam yang diam di tepi jurang waktu. Dari sisinya yang berukir lahir bayang, batas, dan takdir setiap makhluk. Ia bukan musuh maupun hadiah, melainkan saksi yang menilai apakah sang penjelajah layak membuka wilayah berikutnya.',
  },
];
for (const c of creators) species.push(addSpecies(c, species.length + 1));

// Pasang equipment sesuai spesies (2 slot dasar +_unique untuk sebagian Legendary/Mythic).
for (const sp of species) sp.equipment = getSpeciesEquipment(sp);

const uniqueCatalog = [];
for (const [sid, list] of Object.entries(UNIQUE_EQUIPMENT)) {
  const owner = species[Number(sid) - 1];
  for (const u of list) uniqueCatalog.push({
    ...u, slot: 'unik', type: owner.form, size: owner.size,
    rank: RARITY_META[u.rarity].rank, aura: RARITY_META[u.rarity].aura,
    ownerId: owner.id, owner: owner.name, unique: true,
  });
}

const payload = {
  meta: {
    name: 'Monsedex',
    version: '0.3.0',
    seed: SEED,
    count: species.length,
    catchableCount: species.filter((s) => s.catchable).length,
    types: TYPES,
    equipTypes: EQUIP_TYPES,
    sizes: SIZES,
    regions: REGIONS,
    auras: AURA_META,
    legendaryCount: species.filter((s) => s.category === 'Legendary').length,
    mythicCount: species.filter((s) => s.category === 'Mythic').length,
    creatorCount: species.filter((s) => s.category === 'Pencipta').length,
    baseEquipmentCount: EQUIPMENT_CATALOG.length,
    uniqueEquipmentCount: uniqueCatalog.length,
    generatedAt: new Date().toISOString(),
  },
  auras: AURA_META,
  items: ITEMS,
  equipmentCatalog: [...EQUIPMENT_CATALOG, ...uniqueCatalog],
  species,
};

mkdirSync(resolve(OUT, '..'), { recursive: true });
writeFileSync(OUT, JSON.stringify(payload));
console.log(`[dex] ${species.length} Monsekai (${payload.meta.catchableCount} dapat ditangkap) -> ${OUT}`);
console.log(`[dex] Legendary: ${payload.meta.legendaryCount}, Mythic: ${payload.meta.mythicCount}, Pencipta: ${payload.meta.creatorCount}`);
console.log(`[dex] Equipment dasar: ${EQUIPMENT_CATALOG.length}, unik: ${uniqueCatalog.length}, item: ${ITEMS.length}`);
console.log(`[dex] Area terbuka: ${OPEN_REGIONS.map((r) => r.name).join(', ')}`);
