import { initApp } from './ui/dex.js';

async function boot() {
  try {
    const res = await fetch('assets/data/monsedex.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const dex = await res.json();
    initApp(dex);
    $('#loading').hidden = true;
  } catch (err) {
    $('#loading').textContent = `Gagal memuat Monsedex: ${err.message}`;
    console.error(err);
  }
}

function $(s) { return document.querySelector(s); }
boot();
