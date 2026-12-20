/* Penanganan klik, perubahan, dan formulir (event delegation) + mulai aplikasi. */
'use strict';

const jobOf = el => findJob(el.dataset.job);
const itemOf = (arr, el) => arr.find(x => x.id === el.dataset.id);

const ACTIONS = {
  openNav, closeNav,
  async logout() { try { await api('POST', '/api/logout'); } catch { /* tetap keluar */ } state.me = null; state.data = null; state.files = null; state.archive = null; state.sheet = {}; state.kunci = null; state.teksBuka = {}; state.users = null; $('#app').innerHTML = ''; location.hash = '#/'; render(); },
  togglePw(el) { const inp = el.parentElement.querySelector('input'); const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; el.innerHTML = icon(show ? 'eyeOff' : 'eye'); el.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); },
  openYear() { openYearDialog(); },
  agendaPast() { pastAgendaDialog(); },
  agendaConfirm(el) { state.ui.confirmAgenda = el.dataset.id; agendaForm(itemOf(state.data.agenda, el)); },
  driveNew() { driveForm(null); },
  driveEdit(el) { driveForm((state.data.pengaturan?.drive || []).find(d => d.id === el.dataset.id)); },
  projOpenYear(el) { openYearDialog(Number(el.dataset.val)); },
  projTarget(el) { state.ui.projTarget = Number(el.dataset.val); render({ keepScroll: true }); },
  projAdd(el) { projAdd(el.dataset.i).catch(() => {}); },
  projAddAll() { projAddAll().catch(() => {}); },
  year(el) { setYear(el.dataset.val); state.ui.filter.docs = 'Semua'; const r = route(); if (r[0] === 'pekerjaan' || r[0] === 'arsip') location.hash = r[0] === 'arsip' ? '#/arsip' : '#/'; render({ keepScroll: true }); },
  filter(el) { state.ui.filter[el.dataset.key] = el.dataset.val; render({ keepScroll: true }); },
  expand(el) { const s = state.ui.expanded; s.has(el.dataset.id) ? s.delete(el.dataset.id) : s.add(el.dataset.id); render({ keepScroll: true }); },
  lightbox(el) { openDialog({ title: el.dataset.cap || 'Gambar', wide: true, body: `<div class="lightbox"><img src="${esc(el.dataset.src)}" alt="${esc(el.dataset.cap || '')}"></div>`, foot: `<a class="btn" href="${esc(el.dataset.src)}?unduh">${icon('download')}Unduh</a>` }); },

  newJob() { jobForm(null); },
  jobEdit(el) { jobForm(jobOf(el)); },
  targetsEdit(el) { targetsForm(jobOf(el)); },
  paramsEdit(el) { paramsForm(jobOf(el)); },

  flowNew(el) { flowForm(jobOf(el), null); },
  flowEdit(el) { const j = jobOf(el); flowForm(j, itemOf(j.workflow, el)); },
  flowMove(el) {
    const j = jobOf(el); const ids = j.workflow.map(w => w.id); const i = ids.indexOf(el.dataset.id); const k = i + Number(el.dataset.dir);
    if (k < 0 || k >= ids.length) return;
    [ids[i], ids[k]] = [ids[k], ids[i]];
    act(() => api('POST', `/api/jobs/${j.id}/workflow-order`, { ids })).then(() => $(`[data-act=flowMove][data-id="${el.dataset.id}"][data-dir="${el.dataset.dir}"]`)?.focus()).catch(() => {});
  },
  async flowReset(el) {
    const j = jobOf(el);
    if (!await confirmDialog({ title: 'Mulai siklus baru', message: 'Semua langkah akan ditandai "Belum". Isi, catatan, dan urutan langkah tidak berubah.', confirmLabel: 'Ya, mulai siklus baru' })) return;
    act(async () => { for (const w of j.workflow) if (w.status !== 'belum') await api('PATCH', `/api/jobs/${j.id}/workflow/${w.id}`, { status: 'belum' }); }, 'Siklus baru dimulai.').catch(() => {});
  },

  tableNew(el) { tableForm(jobOf(el), null); },
  tableEdit(el) { const j = jobOf(el); tableForm(j, tableById(j, el.dataset.id)); },
  rowNew(el) { const j = jobOf(el); rowForm(j, tableById(j, el.dataset.id), null); },
  tablePick(el) { (state.ui.tabel ||= {})[el.dataset.job] = el.dataset.id; render({ keepScroll: true }); },
  petaAll(el) { $$('details[data-peta]').forEach(d => { d.open = !!el.dataset.open || d.dataset.peta === 'proses'; }); },
  petaTable(el) { (state.ui.tabel ||= {})[el.dataset.job] = el.dataset.id; location.hash = el.getAttribute('href'); },
  rowPaste(el) { const j = jobOf(el); pasteForm(j, tableById(j, el.dataset.id)); },
  rowOpen(el) { const j = jobOf(el); const t = tableById(j, el.dataset.id); rowForm(j, t, t.baris.find(r => r.id === el.dataset.row)); },
  csvFormat(el) { const j = jobOf(el); const t = tableById(j, el.dataset.id); exportCsv(j, { ...t, kolom: t.kolom.filter(c => c.type !== 'computed'), baris: [] }, 'format-'); },
  csv(el) { const j = jobOf(el); exportCsv(j, tableById(j, el.dataset.id)); },

  todoEdit(el) { const j = jobOf(el); todoForm(j, itemOf(j.todos, el)); },
  noteNew(el) { noteForm(jobOf(el), null); },
  noteEdit(el) { const j = jobOf(el); noteForm(j, itemOf(j.notes, el)); },
  linkNew(el) { linkForm(jobOf(el), null); },
  linkEdit(el) { const j = jobOf(el); linkForm(j, itemOf(j.links, el)); },
  manualNew(el) { manualForm(jobOf(el), null); },
  manualEdit(el) { const j = jobOf(el); manualForm(j, itemOf(j.manual, el)); },

  pickFile(el) { document.getElementById(el.dataset.for)?.click(); },
  attOpen(el) { const j = jobOf(el); attDialog(j, itemOf(j.attachments, el)); },
  attEdit(el) { const j = jobOf(el); attEditForm(j, itemOf(j.attachments, el)); },

  agendaNew() { agendaForm(null); },
  agendaEdit(el) { agendaForm(itemOf(state.data.agenda, el)); },

  restore(el) { act(() => api('POST', `/api/trash/${el.dataset.id}/restore`), 'Data dipulihkan ke tempat asalnya.').catch(() => {}); },
  userNew() { userForm(null); },
  async exportJson() { try { const d = gh.db || await ghLoadDb(); ghDownloadText(JSON.stringify(d, null, 1), `data-bimpenyuldok-${new Date().toISOString().slice(0, 10)}.json`); } catch (e) { toast(e.message, 'error'); } },
  userEdit(el) { userForm(state.users.users.find(u => u.username === el.dataset.id)); }
};

const CHANGES = {
  inputPilih(el) { (state.ui.input ||= {})[el.dataset.job] = el.value; render({ keepScroll: true }); $('#input-pilih')?.focus(); },
  agendaKat(el) { state.ui.filter.agendaKat = el.value; render({ keepScroll: true }); },
  agendaStatus(el) { act(() => api('PATCH', `/api/agenda/${el.dataset.id}`, { status: el.value }), 'Status agenda diperbarui.').catch(() => {}); },
  flowStatus(el) { const j = jobOf(el); act(() => api('PATCH', `/api/jobs/${j.id}/workflow/${el.dataset.id}`, { status: el.value }), 'Status langkah diperbarui.').catch(() => {}); },
  todoToggle(el) { const j = jobOf(el); act(() => api('PATCH', `/api/jobs/${j.id}/todos/${el.dataset.id}`, { selesai: el.checked })).catch(() => {}); },
  async upload(el) {
    const j = jobOf(el); const files = [...el.files]; el.value = '';
    if (!files.length) return;
    const t = toast.bind(null);
    t(`Mengunggah ${files.length} berkas…`);
    let ok = 0;
    for (const f of files) { try { await api('POST', `/api/jobs/${j.id}/attachments`, f, { filename: f.name }); ok++; } catch (e) { toast(`${f.name}: ${e.message}`, 'error'); } }
    if (ok) await act(() => Promise.resolve(), `${ok} berkas berhasil diunggah.`).catch(() => {});
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  // Baris tabel: abaikan klik pada tombol/tautan di dalamnya kecuali tombol itu sendiri punya data-act
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  try { fn(el, e); } catch (err) { console.error(err); toast(err.message, 'error'); }
});
// Baris tabel bisa dibuka dengan keyboard
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr.clickable')) { e.preventDefault(); ACTIONS.rowOpen(e.target); }
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el);
});

// Pencarian: saring tanpa kehilangan fokus/kursor
let searchTimer;
document.addEventListener('input', e => {
  const el = e.target.closest('[data-search]');
  if (!el) return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.ui.search[el.dataset.search] = el.value;
    const pos = el.selectionStart;
    render({ keepScroll: true });
    const again = $(`[data-search="${el.dataset.search}"]`);
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch { /* type=search */ } }
  }, 180);
});

document.addEventListener('submit', async e => {
  const form = e.target;
  if (form.dataset.form === 'bukaKunci') {
    e.preventDefault();
    const tombol = form.querySelector('button'); tombol.disabled = true;
    try { await bukaKunci(form.sandi.value); render({ keepScroll: true }); }
    catch (err) { tombol.disabled = false; form.sandi.select(); form.querySelector('[data-galat]').textContent = err.name === 'OperationError' ? 'Kata sandi salah.' : err.message; }
  } else if (form.dataset.form === 'inputData') {
    e.preventDefault();
    inputSubmit(form);
  } else if (form.dataset.form === 'todoAdd') {
    e.preventDefault();
    const teks = form.teks.value.trim();
    if (!teks) { form.teks.focus(); return; }
    const j = findJob(form.dataset.job);
    try { await act(() => api('POST', `/api/jobs/${j.id}/todos`, { teks, selesai: false }), 'Tugas ditambahkan.'); $('#todo-new')?.focus(); } catch { /* toast */ }
  } else if (form.id === 'pw-form') {
    e.preventDefault();
    const err = $('#pw-err'); err.hidden = true;
    const lama = form.lama.value, baru = form.baru.value, ulang = form.ulang.value;
    const show = m => { err.innerHTML = `${icon('alert')}<div>${esc(m)}</div>`; err.hidden = false; };
    if (!lama || !baru) return show('Isi semua kolom.');
    if (baru.length < 8) return show('Kata sandi baru minimal 8 karakter.');
    if (baru !== ulang) return show('Ulangan kata sandi baru tidak sama.');
    try { await api('POST', '/api/me/password', { lama, baru }); form.reset(); toast('Kata sandi berhasil diganti.'); }
    catch (ex) { show(ex.message); }
  }
});

// Baris tabel fokusabel untuk keyboard
new MutationObserver(() => $$('tr.clickable:not([tabindex])').forEach(tr => tr.setAttribute('tabindex', '0'))).observe(document.getElementById('app'), { childList: true, subtree: true });

boot();
