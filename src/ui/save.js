import { SAVE_SLOTS, listSlots, writeSlot, readSlot, deleteSlot, formatPlaytime } from '../engine/save.js';

const $ = (s) => document.querySelector(s);
const NOTE = 'Simpan progres secara manual ke salah satu dari 10 slot. Bisa dipakai kapan saja (Petualangan, Battle, Monsedex).';

// Menu simpan/muat 10 slot: panel Save, modal kapan saja, dan Ctrl+S.
export function initSaveMenu({ getSnapshot, applySnapshot, onResume }) {
  const overlay = $('#save-modal');
  const grids = [$('#save-grid'), $('#save-grid-modal')];
  const notes = [$('#save-note'), $('#save-modal-note')];
  let active = false;

  function setNote(text) { for (const n of notes) if (n) n.textContent = text; }

  function close() {
    active = false;
    overlay.hidden = true;
    if (onResume) onResume();
  }

  function render() {
    const slots = listSlots();
    const html = slots.map((s) => `
      <div class="save-slot ${s.empty ? 'empty' : ''}">
        <div class="save-slot-head"><b>SLOT ${String(s.slot).padStart(2, '0')}</b>
          <span>${s.empty ? 'Kosong' : new Date(s.savedAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
        <div class="save-slot-body">${s.empty
          ? '<span class="muted">Belum ada progres</span>'
          : `<b>${s.region}</b> · ${s.mapId}<br>Party: ${s.partyNames || '—'}<br>
             <span class="muted">Tangkap ${s.caught} · Waktu ${formatPlaytime(s.playtimeSec)} · ${s.badges} lencana</span>`}</div>
        <div class="save-slot-actions">
          <button class="mode-btn" data-act="save" data-slot="${s.slot}">Simpan</button>
          <button class="mode-btn" data-act="load" data-slot="${s.slot}" ${s.empty ? 'disabled' : ''}>Muat</button>
          <button class="mode-btn attack" data-act="delete" data-slot="${s.slot}" ${s.empty ? 'disabled' : ''}>Hapus</button>
        </div>
      </div>`).join('');
    for (const g of grids) {
      if (!g) continue;
      g.innerHTML = html;
      for (const b of g.querySelectorAll('button[data-act]')) {
        b.onclick = () => {
          const n = Number(b.dataset.slot);
          try {
            if (b.dataset.act === 'save') {
              const snap = getSnapshot();
              if (!snap) { setNote('Pilih starter / mulai petualangan dulu sebelum menyimpan.'); return; }
              writeSlot(n, snap);
              setNote(`✔ Progres berhasil disimpan manual ke SLOT ${String(n).padStart(2, '0')}.`);
            } else if (b.dataset.act === 'load') {
              const data = readSlot(n);
              if (data) { applySnapshot(data); setNote(`✔ SLOT ${String(n).padStart(2, '0')} dimuat.`); close(); }
            } else if (b.dataset.act === 'delete') {
              if (confirm(`Hapus progres SLOT ${String(n).padStart(2, '0')}?`)) {
                deleteSlot(n);
                setNote(`SLOT ${String(n).padStart(2, '0')} dihapus.`);
              }
            }
            render();
          } catch (err) { setNote(`Error: ${err.message}`); }
        };
      }
    }
  }

  $('#save-close').onclick = close;
  $('#btn-save').onclick = () => open();
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) close();
    if ((e.key === 's' || e.key === 'S') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); open(); }
  });

  function open() {
    active = true;
    setNote(NOTE);
    render();
    overlay.hidden = false;
  }
  return { open, close, isOpen: () => active, slots: SAVE_SLOTS, refresh: render };
}
