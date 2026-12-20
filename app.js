/* Dasbor Bimpenyuldok — aplikasi satu halaman tanpa framework. */
'use strict';

// =====================================================================
// Utilitas
// =====================================================================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1"/><path d="M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 16 0v1"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  flow: '<path d="m3 5 2 2 4-4M3 12l2 2 4-4M3 19l2 2 4-4M13 6h8M13 13h8M13 20h8"/>',
  note: '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4M8 9h8M8 13h5"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
  clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  package: '<path d="m21 8-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  external: '<path d="M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;

const isNum = v => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
const fmtPct = (v, d = 2) => (isNum(v) ? `${(Number(v) * 100).toLocaleString('id-ID', { maximumFractionDigits: d })}%` : '—');
const fmtNum = (v, d = 4) => (isNum(v) ? Number(v).toLocaleString('id-ID', { maximumFractionDigits: d }) : '—');
const parseDate = s => (s ? new Date(s.length === 10 ? `${s}T00:00:00` : s) : null);
const fmtDate = s => { const d = parseDate(s); return d && !isNaN(d) ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; };
const fmtDateTime = s => { const d = parseDate(s); return d && !isNaN(d) ? d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'; };
const fmtSize = b => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`);
const initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const sum = arr => arr.reduce((a, b) => a + (Number(b) || 0), 0);
const ago = s => {
  const d = parseDate(s); if (!d) return '';
  const m = Math.round((Date.now() - d) / 60000);
  if (m < 1) return 'baru saja'; if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60); if (h < 24) return `${h} jam lalu`;
  return fmtDate(s);
};
// Mode GitHub: alamat "ghfile:" dimuat lewat GitHub API (lihat gh.js)
const fileUrl = (p, unduh, tahun = 2026) => (GH_MODE ? `ghfile:dokumen/${Number(tahun) || 2026}/${esc(p)}${unduh ? '?unduh' : ''}` : `/dl/docs/${Number(tahun) || 2026}/${encodeURIComponent(p)}${unduh ? '?unduh' : ''}`);
const attUrl = (f, unduh) => (GH_MODE ? `ghfile:attachments/${esc(f)}${unduh ? '?unduh' : ''}` : `/dl/att/${encodeURIComponent(f)}${unduh ? '?unduh' : ''}`);

// =====================================================================
// State & API
// =====================================================================
const state = { year: Number((() => { try { return localStorage.getItem('tahun'); } catch { return null; } })()) || null, me: null, roles: {}, data: null, files: null, archive: null, sheet: {}, trash: null, audit: null, users: null, ui: { search: {}, filter: {}, expanded: new Set() }, teksIdx: {}, teksFile: {}, lastRoute: '' };
const canEdit = () => ['admin', 'editor'].includes(state.me?.role);
const isAdmin = () => state.me?.role === 'admin';

async function api(method, url, body, opts = {}) {
  if (GH_MODE) {
    try { return await ghApi(method, url, body, opts); }
    catch (e) {
      if (e.status === 401) { ghTokenClear(); gh.token = ''; state.me = null; state.data = null; render(); }
      throw new Error(e.message);
    }
  }
  const headers = { 'x-requested-with': 'dashboard' };
  let payload;
  if (body instanceof Blob) { payload = body; headers['x-filename'] = encodeURIComponent(opts.filename || 'lampiran'); headers['content-type'] = 'application/octet-stream'; }
  else if (body !== undefined) { payload = JSON.stringify(body); headers['content-type'] = 'application/json'; }
  let res;
  try { res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin' }); }
  catch { throw new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda.'); }
  let data = null;
  try { data = await res.json(); } catch { /* bukan JSON */ }
  if (res.status === 401 && url !== '/api/login') { state.me = null; state.data = null; render(); throw new Error('Sesi Anda berakhir. Silakan masuk lagi.'); }
  if (!res.ok) throw new Error(data?.error || `Permintaan gagal (${res.status}).`);
  return data;
}
async function loadData() { state.data = await api('GET', '/api/data'); return state.data; }

// Jalankan perubahan, muat ulang data, gambar ulang halaman.
async function act(fn, okMsg) {
  try {
    const r = await fn();
    await loadData();
    state.trash = null; state.audit = null;
    render({ keepScroll: true });
    if (okMsg) toast(okMsg);
    return r;
  } catch (e) { toast(e.message, 'error'); throw e; }
}

function toast(msg, type = 'ok') {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<span class="grow">${esc(msg)}</span><button type="button" aria-label="Tutup pemberitahuan">${icon('x', 'sm')}</button>`;
  el.querySelector('button').onclick = () => el.remove();
  box.appendChild(el);
  setTimeout(() => el.remove(), type === 'error' ? 8000 : 3500);
}

// =====================================================================
// Dialog
// =====================================================================
function openDialog({ title, body, foot = '', wide = false, onClose, label }) {
  const dlg = document.createElement('dialog');
  if (wide) dlg.classList.add('wide');
  dlg.setAttribute('aria-label', label || title);
  dlg.innerHTML = ghRewrite(`<div class="dlg"><div class="dlg-head"><h2>${esc(title)}</h2><button type="button" class="btn ghost icon sm" data-close aria-label="Tutup">${icon('x')}</button></div><div class="dlg-body">${body}</div>${foot ? `<div class="dlg-foot">${foot}</div>` : ''}</div>`);
  document.body.appendChild(dlg);
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  dlg.addEventListener('close', () => { dlg.remove(); onClose?.(); });
  dlg.showModal();
  return dlg;
}

function fieldHtml(f, v) {
  const id = `f-${f.name}-${Math.random().toString(36).slice(2, 7)}`;
  const req = f.required ? ' required aria-required="true"' : '';
  const help = f.help ? `<span class="help" id="${id}-h">${esc(f.help)}</span>` : '';
  const desc = f.help ? ` aria-describedby="${id}-h"` : '';
  const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : '';
  let input;
  if (f.type === 'textarea') input = `<textarea class="input" id="${id}" name="${f.name}" rows="${f.rows || 4}"${req}${desc}${ph}>${esc(v ?? '')}</textarea>`;
  else if (f.type === 'select') {
    const opts = [...(f.options || [])];
    if (v && !opts.includes(v)) opts.unshift(v);
    input = `<select class="input" id="${id}" name="${f.name}"${req}${desc}>${f.required ? '' : '<option value="">—</option>'}${opts.map(o => typeof o === 'object' ? `<option value="${esc(o.value)}"${String(o.value) === String(v ?? '') ? ' selected' : ''}>${esc(o.label)}</option>` : `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (f.type === 'checkbox') return `<label class="check"><input type="checkbox" name="${f.name}"${v ? ' checked' : ''}> <span>${esc(f.label)}</span></label>${help}`;
  else if (f.type === 'percent') input = `<input class="input" id="${id}" name="${f.name}" type="number" step="any" inputmode="decimal" value="${isNum(v) ? +(Number(v) * 100).toFixed(6) : ''}"${req}${desc}${ph}>`;
  else if (f.type === 'number') input = `<input class="input" id="${id}" name="${f.name}" type="number" step="any" inputmode="decimal" value="${isNum(v) ? v : ''}"${req}${desc}${ph}>`;
  else if (f.type === 'password') input = `<div class="pw-wrap"><input class="input" id="${id}" name="${f.name}" type="password" autocomplete="${f.autocomplete || 'new-password'}"${req}${desc} minlength="${f.minlength || 0}"><button type="button" class="btn ghost" data-act="togglePw" aria-label="Tampilkan kata sandi">${icon('eye')}</button></div>`;
  else input = `<input class="input" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(v ?? '')}"${req}${desc}${ph}${f.autocomplete ? ` autocomplete="${f.autocomplete}"` : ''}${f.maxlength ? ` maxlength="${f.maxlength}"` : ''}>`;
  return `<div class="field"><label for="${id}">${esc(f.label)}${f.type === 'percent' ? ' (%)' : ''}${f.required ? ' <span aria-hidden="true" style="color:var(--color-destructive)">*</span>' : ''}</label>${input}${help}<span class="err" hidden></span></div>`;
}
function readField(form, f) {
  const el = form.elements[f.name];
  if (!el) return undefined;
  if (f.type === 'checkbox') return el.checked;
  const v = el.value;
  if (f.type === 'percent') return v === '' ? null : Number(v) / 100;
  if (f.type === 'number') return v === '' ? null : Number(v);
  return typeof v === 'string' ? v.trim() : v;
}

// Dialog formulir umum
function formDialog({ title, intro = '', fields, values = {}, submitLabel = 'Simpan', onSubmit, onDelete, deleteLabel = 'Hapus', wide = false, extra = '' }) {
  const body = `<form class="form-grid" novalidate>${intro ? `<div class="alert info">${icon('info')}<div>${intro}</div></div>` : ''}<div class="alert error" data-form-err hidden role="alert"></div>${fields.map(f => fieldHtml(f, values[f.name])).join('')}${extra}<button type="submit" hidden></button></form>`;
  const foot = `${onDelete ? `<button type="button" class="btn danger left" data-del>${icon('trash')}${esc(deleteLabel)}</button>` : ''}<button type="button" class="btn secondary" data-close>Batal</button><button type="button" class="btn" data-submit>${icon('check')}${esc(submitLabel)}</button>`;
  const dlg = openDialog({ title, body, foot, wide });
  const form = $('form', dlg);
  const errBox = $('[data-form-err]', dlg);
  const btn = $('[data-submit]', dlg);
  const first = $('input:not([type=hidden]), select, textarea', form);
  first?.focus();
  const submit = async () => {
    errBox.hidden = true;
    let ok = true;
    const vals = {};
    for (const f of fields) {
      const v = readField(form, f);
      vals[f.name] = v;
      const wrap = form.elements[f.name]?.closest('.field');
      const err = wrap?.querySelector('.err');
      if (err) { err.hidden = true; form.elements[f.name].removeAttribute('aria-invalid'); }
      if (f.required && (v === '' || v === null || v === undefined)) {
        ok = false;
        if (err) { err.textContent = `${f.label} wajib diisi.`; err.hidden = false; form.elements[f.name].setAttribute('aria-invalid', 'true'); }
      }
    }
    if (!ok) { $('[aria-invalid="true"]', form)?.focus(); return; }
    btn.disabled = true; const label = btn.innerHTML; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Menyimpan…';
    try { await onSubmit(vals, dlg); dlg.close(); }
    catch (e) { errBox.innerHTML = `${icon('alert')}<div>${esc(e.message)}</div>`; errBox.hidden = false; btn.disabled = false; btn.innerHTML = label; }
  };
  btn.onclick = submit;
  form.onsubmit = e => { e.preventDefault(); submit(); };
  if (onDelete) $('[data-del]', dlg).onclick = async () => { if (await confirmDialog({ title: deleteLabel, message: 'Data akan dipindahkan ke tempat sampah dan masih bisa dipulihkan dari menu Riwayat.', confirmLabel: 'Ya, hapus', danger: true })) { try { await onDelete(); dlg.close(); } catch { /* toast sudah tampil */ } } };
  return dlg;
}

function confirmDialog({ title, message, confirmLabel = 'Ya', danger = false }) {
  return new Promise(resolve => {
    let answer = false;
    const dlg = openDialog({ title, body: `<p>${esc(message)}</p>`, foot: `<button type="button" class="btn secondary" data-close>Batal</button><button type="button" class="btn ${danger ? 'danger-solid' : ''}" data-yes>${esc(confirmLabel)}</button>`, onClose: () => resolve(answer) });
    const yes = $('[data-yes]', dlg); yes.focus();
    yes.onclick = () => { answer = true; dlg.close(); };
  });
}

// =====================================================================
// Perhitungan
// =====================================================================
function computeCell(col, row) {
  const [fn, ...k] = String(col.compute || '').split(':');
  const n = key => (isNum(row[key]) ? Number(row[key]) : null);
  if (fn === 'ratio') { const a = n(k[0]), b = n(k[1]); return a !== null && b ? a / b : null; }
  if (fn === 'half2') { const [a, b, c, d] = k.map(n); return a !== null && c !== null && b && d ? 0.5 * a / b + 0.5 * c / d : null; }
  return null;
}
function cellValue(col, row) { return col.type === 'computed' ? computeCell(col, row) : row[col.key]; }
function cellText(col, row) {
  const v = cellValue(col, row);
  if (col.type === 'computed') return col.format === 'number' ? fmtNum(v) : fmtPct(v);
  if (col.type === 'percent') return fmtPct(v);
  if (col.type === 'number') return fmtNum(v);
  if (col.type === 'date') return v ? fmtDate(v) : '';
  return v ?? '';
}
const tableById = (job, id) => job?.tables?.find(t => t.id === id);
const findJob = id => state.data?.jobs.find(j => j.id === id);

// ---------- tahun ----------
const yearOf = x => Number(x?.tahun) || 2026;
const yearList = () => state.data?.tahunList?.length ? state.data.tahunList : [2026];
function curYear() {
  const list = yearList();
  if (list.includes(state.year)) return state.year;
  const def = Number(state.data?.pengaturan?.tahun) || 2026;
  return list.includes(def) ? def : list[list.length - 1];
}
function setYear(y) { state.year = Number(y); try { localStorage.setItem('tahun', String(y)); } catch { /* abaikan */ } }
const jobsY = (y = curYear()) => state.data.jobs.filter(j => yearOf(j) === y);
const agendaY = (y = curYear()) => state.data.agenda.filter(a => yearOf(a) === y);

function lastCapaian(job) {
  const ts = (job.targets || []).filter(t => isNum(t.capaian));
  const last = ts[ts.length - 1];
  return last ? { periode: last.periode, capaian: Number(last.capaian), target: last.target, teks: last.capaianTeks } : null;
}
const annualTarget = job => (job.targets || []).find(t => /tahun/i.test(t.periode))?.target ?? null;

function pengemasanCalc(job) {
  const t = tableById(job, 'tbl-02a-kemasan');
  const p = job.params || {};
  const rows = t?.baris || [];
  const keb = sum(rows.filter(r => r.jenis === 'Keberatan').map(r => r.jumlah));
  const non = sum(rows.filter(r => r.jenis === 'Non-Keberatan').map(r => r.jumlah));
  const total = keb + non;
  const target = Number(p.targetAngkaMutlak) || 0;
  const kembali = Number(p.dokumenDikembalikan) || 0;
  const bobot = kembali === 0 ? 1.2 : kembali <= 50 ? 1 : 0.78;
  const A = target ? 0.5 * total / target : null;
  const B = 0.5 * bobot;
  const targetDok = (Number(p.persenTargetIKU) || 0) * target;
  return {
    keb, non, total, kemasan: rows.length, target, bobot, kembali, A, B,
    realisasi: A === null ? null : A + B, targetDok,
    sisaNon: isNum(p.alokasiNonKeberatan) ? Number(p.alokasiNonKeberatan) - non : null,
    sisaKeb: isNum(p.alokasiNonKeberatan) ? (targetDok - Number(p.alokasiNonKeberatan)) - keb : null
  };
}

// =====================================================================
// Router
// =====================================================================
const route = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
window.addEventListener('hashchange', () => { closeNav(); render(); });

async function boot() {
  try {
    if (GH_MODE && !(await ghRestoreSesi())) { gh.token = ghTokenLoad(); if (!gh.token) throw new Error('belum masuk'); await ghLogin(gh.token); }
    const me = await api('GET', '/api/me');
    state.me = me.user; state.roles = me.roles;
    await loadData();
  } catch (e) { state.me = null; if (GH_MODE && gh.token) state.loginError = e.message; }
  render();
  setInterval(refreshIfChanged, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshIfChanged(); });
}

// Muat ulang otomatis bila ada perubahan dari perangkat lain (tidak saat dialog terbuka).
async function refreshIfChanged() {
  if (!state.me || document.visibilityState !== 'visible' || $('dialog[open]')) return;
  try {
    if (GH_MODE && !(await ghCheckRemote())) return;
    const before = state.data?.diubahPada;
    const fresh = await api('GET', '/api/data');
    if (fresh.diubahPada !== before) { state.data = fresh; render({ keepScroll: true }); }
  } catch { /* abaikan */ }
}

function render(opts = {}) {
  const app = $('#app');
  if (!state.me) { renderLogin(app); return; }
  if (!state.data) { app.innerHTML = '<div class="main"><div class="skel" style="height:240px"></div></div>'; loadData().then(() => render()).catch(e => toast(e.message, 'error')); return; }
  if (!$('.shell', app)) app.innerHTML = shellHtml();
  const r = route();
  // halaman pekerjaan dari tahun lain → ikut pindah tahun
  if (r[0] === 'pekerjaan' && findJob(r[1]) && yearOf(findJob(r[1])) !== curYear()) setYear(yearOf(findJob(r[1])));
  renderNav();
  const key = r.join('/');
  const changed = key !== state.lastRoute;
  state.lastRoute = key;
  const main = $('#main');
  const y = window.scrollY;
  let html, title;
  try { ({ html, title } = pageFor(r)); }
  catch (e) { console.error(e); html = `<div class="alert error">${icon('alert')}<div>Terjadi kesalahan saat menampilkan halaman: ${esc(e.message)}</div></div>`; title = 'Galat'; }
  main.innerHTML = ghRewrite(html);
  $('.topbar .title').textContent = title;
  document.title = `${title} · Dasbor Bimpenyuldok`;
  if (changed && !opts.keepScroll) { window.scrollTo(0, 0); $('h1', main)?.setAttribute('tabindex', '-1'); $('h1', main)?.focus({ preventScroll: true }); }
  else window.scrollTo(0, y);
  $$('.tabs [aria-current]', main).forEach(t => t.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  afterRender(r);
}

function pageFor(r) {
  const [p, a, b] = r;
  if (!p) return pageHome();
  if (p === 'pekerjaan') return pageJob(a, b || 'ringkasan');
  if (p === 'agenda') return pageAgenda();
  if (p === 'proyeksi') return pageProjection();
  if (p === 'kalkulator') return pageKalkulator(a);
  if (p === 'dokumen') return pageDocs();
  if (p === 'teks') return pageTeks(a, b);
  if (p === 'arsip') return pageArchive(a, b);
  if (p === 'riwayat') return pageHistory(a || 'aktivitas');
  if (p === 'pengguna') return pageUsers();
  if (p === 'akun') return pageAccount();
  return { title: 'Tidak ditemukan', html: '<div class="page-head"><div><h1>Halaman tidak ditemukan</h1></div></div>' + emptyState('Alamat ini tidak ada.', '<a class="btn" href="#/">Kembali ke Beranda</a>') };
}

// Muat data tambahan untuk halaman tertentu (sekali, lalu gambar ulang)
function afterRender(r) {
  if (!r[0]) galInit();
  const need = (key, url, fn) => { if (state[key] === null) { state[key] = undefined; api('GET', url).then(d => { state[key] = fn ? fn(d) : d; render({ keepScroll: true }); }).catch(e => { state[key] = null; toast(e.message, 'error'); }); } };
  if (r[0] === 'dokumen' || (r[0] === 'pekerjaan' && ['dokumen', 'lampiran'].includes(r[2]))) need('files', '/api/files');
  if (r[0] === 'pekerjaan' && ['dokumen', 'manual', 'lampiran'].includes(r[2]) && GH_MODE) {
    const j = findJob(decodeURIComponent(r[1])), y = j && yearOf(j);
    if (y && state.teksIdx[y] === undefined) { state.teksIdx[y] = null; api('GET', `/api/teks/${y}`).then(d => { state.teksIdx[y] = d; render({ keepScroll: true }); }).catch(e => { state.teksIdx[y] = { galat: e.message }; render({ keepScroll: true }); }); }
  }
  if (r[0] === 'teks') {
    const y = teksYear(r[1]);
    if (state.teksIdx[y] === undefined) { state.teksIdx[y] = null; api('GET', `/api/teks/${y}`).then(d => { state.teksIdx[y] = d; render({ keepScroll: true }); }).catch(e => { state.teksIdx[y] = { galat: e.message }; render({ keepScroll: true }); }); }
    if (r[2]) {
      const k = `${y}/${r[2]}`;
      if (state.teksFile[k] === undefined) { state.teksFile[k] = null; api('GET', `/api/teks/${y}/${encodeURIComponent(r[2])}`).then(d => { state.teksFile[k] = d; render({ keepScroll: true }); }).catch(e => { state.teksFile[k] = { galat: e.message }; render({ keepScroll: true }); }); }
    }
  }
  if (r[0] === 'arsip') {
    need('archive', '/api/archive');
    if (state.archive) {
      const wi = Number(r[1] || 0), si = Number(r[2] || 0), k = `${wi}/${si}`;
      if (state.sheet[k] === undefined) { state.sheet[k] = null; api('GET', `/api/archive/${wi}/${si}`).then(s => { state.sheet[k] = s; render({ keepScroll: true }); }).catch(e => toast(e.message, 'error')); }
    }
  }
  if (r[0] === 'riwayat') { need('audit', '/api/audit?limit=500'); need('trash', '/api/trash'); }
  if (r[0] === 'pengguna' && isAdmin() && !(GH_MODE && gh.mode !== 'sandi')) need('users', '/api/users');
}
const emptyState = (msg, actionHtml = '', ic = 'info') => `<div class="empty">${icon(ic)}<p>${msg}</p>${actionHtml ? `<div style="margin-top:12px">${actionHtml}</div>` : ''}</div>`;
const loading = () => '<div class="skel" style="height:200px"></div>';
