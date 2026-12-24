// Item bertema petualangan, terinspirasi kategori item game monster-taming klasik
// (nama & deskripsi orisinal, bukan menyalin aset/teks berhak cipta).
export const ITEM_CATEGORIES = {
  bola: { label: 'Bola Penangkapan', icon: '◉' },
  penyembuh: { label: 'Pemulihan', icon: '✚' },
  status: { label: 'Penawar Status', icon: '❖' },
  boost: { label: 'Peningkat & Kegunaan', icon: '✦' },
  batu: { label: 'Batu Unsur', icon: '◈' },
  kunci: { label: 'Barang Kunci (Quest)', icon: '⚷' },
};

export const ITEMS = [
  // Bola penangkapan (analog Poké/Great/Ultra/Master Ball)
  { id: 'bola-elemen', name: 'Bola Elemen', category: 'bola', icon: '◉', price: 200, catchRate: 1.0, field: true, battle: true, desc: 'Bola standar berisi energi unsur untuk menangkap Monsekai liar.' },
  { id: 'bola-kilat', name: 'Bola Kilat', category: 'bola', icon: '◈', price: 600, catchRate: 1.6, field: true, battle: true, desc: 'Bola berlapis tembaga yang memberi peluang tangkap lebih besar.' },
  { id: 'bola-kosmik', name: 'Bola Kosmik', category: 'bola', icon: '✧', price: 1200, catchRate: 2.4, field: true, battle: true, desc: 'Bola berintisari nebula; sangat efektif untuk Monsekai tangguh.' },
  { id: 'bola-maestro', name: 'Bola Maestro', category: 'bola', icon: '★', price: 0, catchRate: 99, field: false, battle: true, quest: true, desc: 'Bola legendaris dari Kitab Pencipta. Menangkap tanpa gagal (kecuali Pencipta).' },
  // Pemulihan HP (analog Potion/Super/Hyper/Max/Full Restore/Revive)
  { id: 'ramuan-segar', name: 'Ramuan Segar', category: 'penyembuh', icon: '✚', price: 150, heal: 25, field: true, battle: true, desc: 'Memulihkan 25 HP Monsekai.' },
  { id: 'ramuan-kuat', name: 'Ramuan Kuat', category: 'penyembuh', icon: '✚', price: 450, heal: 60, field: true, battle: true, desc: 'Memulihkan 60 HP Monsekai.' },
  { id: 'ramuan-sakti', name: 'Ramuan Sakti', category: 'penyembuh', icon: '✚', price: 1100, heal: 160, field: true, battle: true, desc: 'Memulihkan 160 HP Monsekai.' },
  { id: 'ramuan-penuh', name: 'Ramuan Penuh', category: 'penyembuh', icon: '✚', price: 2200, heal: 9999, field: true, battle: true, desc: 'Memulihkan seluruh HP Monsekai.' },
  { id: 'pulih-total', name: 'Pulih Total', category: 'penyembuh', icon: '✦', price: 3000, heal: 9999, cureAll: true, field: true, battle: true, desc: 'Memulihkan HP penuh sekaligus menghapus semua kelainan status.' },
  { id: 'kebangkitan', name: 'Kebangkitan', category: 'penyembuh', icon: '✧', price: 900, revive: 0.5, field: true, battle: false, desc: 'Membangunkan Monsekai pingsan dengan separuh HP.' },
  { id: 'kebangkitan-penuh', name: 'Kebangkitan Penuh', category: 'penyembuh', icon: '✧', price: 2400, revive: 1, field: true, battle: false, desc: 'Membangunkan Monsekai pingsan dengan HP penuh.' },
  // Penawar status (analog Antidote / Burn Heal / Ice Heal / Awakening / Paralyze Heal / Full Heal)
  { id: 'penawar-racun', name: 'Penawar Racun', category: 'status', icon: '❖', price: 120, cure: 'Racun', field: true, battle: true, desc: 'Menghapus status Racun.' },
  { id: 'salep-hangat', name: 'Salep Hangat', category: 'status', icon: '❖', price: 120, cure: 'Luka Bakar', field: true, battle: true, desc: 'Menghapus status Luka Bakar.' },
  { id: 'salep-beku', name: 'Salep Beku', category: 'status', icon: '❖', price: 120, cure: 'Beku', field: true, battle: true, desc: 'Mencairkan Monsekai yang Beku.' },
  { id: 'obat-bangun', name: 'Obat Bangun', category: 'status', icon: '❖', price: 120, cure: 'Tidur', field: true, battle: true, desc: 'Membangunkan Monsekai yang tertidur.' },
  { id: 'penawar-lumpuh', name: 'Penawar Lumpuh', category: 'status', icon: '❖', price: 120, cure: 'Lumpuh', field: true, battle: true, desc: 'Menghapus status Lumpuh.' },
  { id: 'penawar-lengkap', name: 'Penawar Lengkap', category: 'status', icon: '❖', price: 500, cureAll: true, field: true, battle: true, desc: 'Menghapus seluruh kelainan status.' },
  // Peningkat & kegunaan (analog Ether / Elixir / PP Up / Rare Candy / Repel / TM)
  { id: 'eter-jiwa', name: 'Eter Jiwa', category: 'boost', icon: '✧', price: 250, pp: 10, field: true, battle: true, desc: 'Memulihkan 10 PP satu jurus.' },
  { id: 'elixir-jiwa', name: 'Elixir Jiwa', category: 'boost', icon: '✧', price: 900, pp: 999, field: true, battle: true, desc: 'Memulihkan seluruh PP semua jurus.' },
  { id: 'biji-potensi', name: 'Biji Potensi', category: 'boost', icon: '✦', price: 1800, ppMax: true, field: true, battle: false, desc: 'Meningkatkan batas maksimum PP sebuah jurus secara permanen.' },
  { id: 'permen-langka', name: 'Permen Langka', category: 'boost', icon: '★', price: 2400, levelUp: 1, field: true, battle: false, desc: 'Menaikkan level Monsekai satu tingkat.' },
  { id: 'penghalau', name: 'Penghalau', category: 'boost', icon: '◎', price: 150, repel: 30, field: true, battle: false, desc: 'Mencegah pertemuan Monsekai liar selama 30 langkah.' },
  { id: 'penghalau-kuat', name: 'Penghalau Kuat', category: 'boost', icon: '◎', price: 350, repel: 120, field: true, battle: false, desc: 'Mencegah pertemuan liar selama 120 langkah.' },
  { id: 'keping-jurus', name: 'Keping Jurus', category: 'boost', icon: '▣', price: 1500, teach: true, field: true, battle: false, desc: 'Keping batu berukir yang mengajarkan satu jurus baru.' },
  // Batu unsur (analog Evolution Stones)
  ...[
    ['batu-api', 'Batu Api', 'Fire'], ['batu-air', 'Batu Air', 'Water'],
    ['batu-petir', 'Batu Petir', 'Electric'], ['batu-bulan', 'Batu Bulan', 'Psychic'],
    ['batu-matahari', 'Batu Matahari', 'Grass'], ['batu-bayang', 'Batu Bayang', 'Ghost'],
    ['batu-bumi', 'Batu Bumi', 'Ground'], ['batu-es', 'Batu Es', 'Ice'],
  ].map(([id, name, element]) => ({ id, name, category: 'batu', icon: '◈', price: 800, element, field: true, battle: false, desc: `Batu purba berenergi ${element}; memicu bentuk evolusi tertentu.` })),
  // Barang kunci quest
  { id: 'peta-barisan', name: 'Peta Bukit Barisan', category: 'kunci', icon: '⚷', price: 0, quest: true, field: true, battle: false, desc: 'Peta yang diberikan Penjaga Desa untuk menembus Hutan Lumut.' },
  { id: 'kunci-pondok', name: 'Kunci Pondok Penjaga', category: 'kunci', icon: '⚷', price: 0, quest: true, field: true, battle: false, desc: 'Membuka pintu pondok penjaga di ujung Jalan Lumut.' },
  { id: 'relik-cahaya', name: 'Relik Cahaya', category: 'kunci', icon: '⚷', price: 0, quest: true, field: true, battle: false, desc: 'Serpihan bola cahaya sang Pencipta; kunci membuka area Kalimantan berikutnya.' },
  { id: 'serpihan-obsidian', name: 'Serpihan Obsidian', category: 'kunci', icon: '⚷', price: 0, quest: true, field: true, battle: false, desc: 'Serpihan kotak hitam sang Pencipta; membuka rahasia wilayah timur.' },
  { id: 'kitab-pencipta', name: 'Kitab Pencipta', category: 'kunci', icon: '⚷', price: 0, quest: true, field: true, battle: false, desc: 'Catatan kuno tentang Bola Putih dan Kotak Hitam yang menciptakan dunia Monsekai.' },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export function starterBag() {
  return {
    'bola-elemen': 8,
    'ramuan-segar': 3,
    'penawar-lengkap': 1,
    'penghalau': 2,
  };
}
