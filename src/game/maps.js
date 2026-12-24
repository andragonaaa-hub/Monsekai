// Peta overworldvertical slice Sumatra: desa + 2 rumah + rute + hutan + pondok terkunci.
// Tile 32px, zona besar (~40×30 s.d. 48×40), kamera mengikuti pemain.
const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], up: [0, -1], down: [0, 1], right: [1, 0], left: [-1, 0] };

function grid(w, h, ch = '.') {
  return Array.from({ length: h }, () => Array(w).fill(ch));
}
function fill(g, x, y, w, h, ch) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (g[j] && g[j][i] !== undefined) g[j][i] = ch;
  }
}
function border(g, ch = 'T') {
  const h = g.length, w = g[0].length;
  for (let x = 0; x < w; x++) { g[0][x] = ch; g[h - 1][x] = ch; }
  for (let y = 0; y < h; y++) { g[y][0] = ch; g[y][w - 1] = ch; }
}
function rnd(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function trees(g, rng, count, avoid = []) {
  const h = g.length, w = g[0].length;
  for (let i = 0; i < count; i++) {
    const x = 1 + Math.floor(rng() * (w - 2)), y = 1 + Math.floor(rng() * (h - 2));
    if (g[y][x] !== '.' || avoid.some(([ax, ay, ar]) => Math.hypot(x - ax, y - ay) < ar)) continue;
    g[y][x] = rng() > 0.78 ? 'b' : 'T';
  }
}
function grass(g, rng, x, y, w, h) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (g[j]?.[i] === '.' && rng() > 0.16) g[j][i] = '"';
  }
}
function house(g, x, y, w = 7, h = 5, doorCh = 'd') {
  fill(g, x, y, w, h, '#');
  fill(g, x - 1, y - 2, w + 2, 2, 'R');
  g[y + h - 1][x + Math.floor(w / 2)] = doorCh;
  g[y + h - 1][x + 1] = '#';
  g[y + h - 1][x + w - 2] = '#';
}
function pond(g, cx, cy, rx, ry) {
  const h = g.length, w = g[0].length;
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d <= 1 && g[y]?.[x] !== undefined) g[y][x] = '~';
  }
}

// ---------------- DESA LUMUT (Sumatra) ----------------
function buildVillage() {
  const g = grid(42, 30);
  const rng = rnd(101);
  border(g, 'T');
  fill(g, 2, 2, 38, 26, '.');
  trees(g, rng, 190, [[21, 15, 11], [18, 10, 6], [30, 20, 6]]);
  // Jalan utama & alun-alun
  fill(g, 6, 13, 30, 3, ',');
  fill(g, 19, 3, 3, 24, ',');
  fill(g, 15, 11, 11, 7, ',');
  for (let i = 6; i <= 36; i++) if (rng() > 0.7) g[12][i] = 'w';
  // Rumah Penjaga (kiri atas) & Rumah Warga (kanan atas)
  house(g, 9, 7, 7, 5);
  house(g, 27, 7, 7, 5);
  // Pondok Terkunci (kanan bawah) — dibuka setelah quest
  house(g, 30, 19, 6, 5, 'G');
  // Papan petunjuk & lentera
  g[14][16] = 's'; g[12][24] = 'L'; g[16][20] = 'L';
  // Taman rumput tinggi di sudut desa
  grass(g, rng, 3, 21, 11, 7);
  grass(g, rng, 25, 23, 5, 5);
  // Gerbang ke Rute Lumut
  fill(g, 19, 28, 3, 1, ',');
  g[29][20] = 'G';
  return {
    id: 'desa-lumut', name: 'Desa Lumut', region: 'sumatra', grid: g, spawn: [20, 17],
    indoor: false, music: 'village',
    warps: [
      { x: 12, y: 11, to: 'rumah-penjaga', toX: 6, toY: 7 },
      { x: 30, y: 11, to: 'rumah-warga', toX: 6, toY: 7 },
      { x: 33, y: 23, to: 'pondok-terkunci', toX: 6, toY: 7, requireQuest: 'q-relik-cahaya' },
      { x: 20, y: 29, to: 'jalan-lumut', toX: 18, toY: 3 },
    ],
    npcs: [
      { x: 20, y: 14, name: 'Penjaga Desa Rangkai', role: 'quest', sprite: '#ffd166',
        dialog: ['Selamat datang di Desa Lumut, di kaki Bukit Barisan.', 'Aku Rangkai, penjaga desa ini. Dunia Monsekai pernah dilahirkan oleh Bola Putih dan Kotak Hitam.', 'Ambil Peta Bukit Barisan ini, lalu temui aku lagi setelah engkau menangkap 3 Monsekai liar.'] },
      { x: 15, y: 14, name: 'Warga Sari', role: 'heal', sprite: '#8ef0c0',
        dialog: ['Rumput tinggi di selatan desa menyimpan Monsekai liar.', 'Kalau timmu lelah, mampir ke rumahku ya — aku rawat mereka gratis.'] },
      { x: 24, y: 15, name: 'Anak Penjelajah Dika', role: 'tip', sprite: '#7fd3ff',
        dialog: ['Jurus yang terus dipakai perlahan makin paham! Ada api kecil di nama jurusnya.', 'Kalau setia tidak mengganti jurus sampai tingkat Berbara, akan muncul tanda 👁 pembuka mata.'] },
    ],
    encounters: { rate: 0.14, level: [3, 6] },
  };
}

// ---------------- INTERIOR RUMAH ----------------
function buildInterior(id, name, role) {
  const g = grid(13, 10, '#');
  fill(g, 1, 1, 11, 8, 'f');
  fill(g, 5, 2, 3, 5, 'c');
  g[8][6] = 'd';
  g[2][2] = 'p'; g[2][10] = 'p'; g[7][2] = 'p';
  const npcs = role === 'heal'
    ? [{ x: 8, y: 4, name: 'Ibu Sari', role: 'heal', sprite: '#8ef0c0',
        dialog: ['Aku pulihkan seluruh timmu dan hapus status mereka.', 'Hati-hati di Hutan Lumut — rumputnya lebih ganas.'] }]
    : [{ x: 6, y: 3, name: 'Penjaga Rangkai', role: 'quest', sprite: '#ffd166',
        dialog: ['Kitab kuno menyebut dua Pencipta: Alba Sphaera, Bola Putih, dan Ater Cubus, Kotak Hitam.', 'Bawa Relik Cahaya dari altar Hutan Lumut untuk membuka area Kalimantan Tengah.'] }];
  return {
    id, name, region: 'sumatra', grid: g, spawn: [6, 7], indoor: true, npcs,
    warps: [{ x: 6, y: 8, to: 'desa-lumut', toX: 12, toY: 12 }],
    encounters: null,
  };
}

// ---------------- RUTE LUMUT ----------------
function buildRoute() {
  const g = grid(38, 40);
  const rng = rnd(202);
  border(g, 'T');
  trees(g, rng, 420, [[18, 6, 8], [18, 34, 8], [30, 20, 6]]);
  // Jalan berliku utara → selatan → timur
  let x = 18;
  for (let y = 2; y <= 36; y++) {
    x = Math.max(8, Math.min(29, x + Math.round(Math.sin(y * 0.28) * 1.4)));
    fill(g, x - 1, y, 3, 1, ',');
  }
  fill(g, 18, 35, 14, 3, ',');
  pond(g, 8, 22, 5, 4);
  pond(g, 30, 10, 4, 3);
  grass(g, rng, 4, 4, 11, 13);
  grass(g, rng, 22, 14, 12, 15);
  grass(g, rng, 5, 28, 10, 9);
  grass(g, rng, 24, 29, 9, 8);
  g[36][30] = 'G';
  g[2][18] = 'G';
  g[17][15] = 's'; g[33][25] = 'L';
  return {
    id: 'jalan-lumut', name: 'Jalan Lumut · Rute 1', region: 'sumatra', grid: g, spawn: [18, 3],
    indoor: false,
    warps: [
      { x: 18, y: 2, to: 'desa-lumut', toX: 20, toY: 28 },
      { x: 30, y: 36, to: 'hutan-lumut', toX: 4, toY: 18 },
    ],
    npcs: [
      { x: 17, y: 18, name: 'Pengembara Toba', role: 'tip', sprite: '#ffb37a',
        dialog: ['Di timur ada Hutan Lumut. Di dalamnya berdiri altar peninggalan para Pencipta.', 'Bola Elemen bisa kau beli atau kumpulkan dari warga desa.'] },
    ],
    encounters: { rate: 0.22, level: [5, 9] },
  };
}

// ---------------- HUTAN LUMUT ----------------
function buildForest() {
  const g = grid(46, 36);
  const rng = rnd(303);
  border(g, 'T');
  trees(g, rng, 560, [[24, 18, 8], [4, 18, 7], [24, 18, 6]]);
  grass(g, rng, 2, 2, 42, 32);
  // Jalan berliku menuju altar di tengah
  for (let x = 4; x <= 24; x++) {
    const y = 18 + Math.round(Math.sin(x * 0.35) * 2);
    fill(g, x, y - 1, 1, 3, ',');
  }
  for (let y = 10; y <= 18; y++) fill(g, 23, y, 3, 1, ',');
  fill(g, 20, 8, 9, 3, ',');
  g[8][24] = 'C';
  g[18][3] = 'G';
  // Altar & batu kuno
  g[7][20] = 'o'; g[7][28] = 'o'; g[11][21] = 'L'; g[11][27] = 'L';
  return {
    id: 'hutan-lumut', name: 'Hutan Lumut · Altar Pencipta', region: 'sumatra', grid: g, spawn: [5, 18],
    indoor: false,
    warps: [{ x: 3, y: 18, to: 'jalan-lumut', toX: 29, toY: 36 }],
    npcs: [
      { x: 24, y: 10, name: 'Suara dari Altar', role: 'creator', sprite: '#ffffff',
        dialog: ['Dua wujud mengawasi hutan ini sejak awal: Bola Putih yang memberi napas, dan Kotak Hitam yang menetapkan batas.', 'Kau membawa Relik Cahaya. Takdir Kalimantan kini terbuka.'] },
    ],
    encounters: { rate: 0.28, level: [8, 13] },
  };
}

export const MAPS = {
  'desa-lumut': buildVillage(),
  'rumah-penjaga': buildInterior('rumah-penjaga', 'Rumah Penjaga', 'quest'),
  'rumah-warga': buildInterior('rumah-warga', 'Rumah Warga', 'heal'),
  'pondok-terkunci': {
    id: 'pondok-terkunci', name: 'Pondok Penjaga Kalimantan', region: 'kalimantan-barat',
    grid: (() => { const g = grid(13, 10, '#'); fill(g, 1, 1, 11, 8, 'f'); fill(g, 5, 2, 3, 5, 'c'); g[8][6] = 'd'; g[2][2] = 'p'; g[2][10] = 'p'; return g; })(),
    spawn: [6, 7], indoor: true,
    warps: [{ x: 6, y: 8, to: 'desa-lumut', toX: 33, toY: 24 }],
    npcs: [{ x: 6, y: 3, name: 'Penjaga Perbatasan', role: 'kalimantan', sprite: '#5fe0ff',
      dialog: ['Selamat! Kau telah membuka satu area di Kalimantan Barat.', ' Wilayah Kalimantan Tengah & Timur masih menantikan ujian berikutnya.'] }],
    encounters: null,
  },
  'jalan-lumut': buildRoute(),
  'hutan-lumut': buildForest(),
};

export function getMap(id) { return MAPS[id] || MAPS['desa-lumut']; }
export function dirDelta(dir) { return DIRS[dir] || DIRS.S; }
