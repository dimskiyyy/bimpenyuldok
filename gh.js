/* Mode GitHub: aplikasi berjalan di GitHub Pages tanpa server.
   Data (db.json, lampiran, arsip Excel) disimpan di repo GitHub PRIVAT dan dibaca/ditulis lewat GitHub API
   memakai token milik masing-masing pegawai. Setiap perubahan = satu commit (riwayat lengkap & bisa dipulihkan).
   Aturan validasi sama dengan server.js. */
'use strict';

const GH_MODE = !!(window.GH_CONFIG && window.GH_CONFIG.owner && window.GH_CONFIG.repo);
const GH_ROLES = { admin: 'Admin', editor: 'Editor', viewer: 'Hanya lihat' };
const gh = { token: '', me: null, db: null, sha: null, archive: null, auditLama: null, queue: Promise.resolve(), blob: new Map() };
class GhError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

const ghCfg = () => ({ branch: 'main', api: 'https://api.github.com', ...window.GH_CONFIG });
const ghRepoUrl = (p = '') => `https://github.com/${ghCfg().owner}/${ghCfg().repo}${p}`;
// site = repo situs (publik) tempat akun.json; tanpa site = repo data (privat)
const ghTarget = site => (site ? { branch: 'main', ...ghCfg().site } : ghCfg());
const R = (p, site) => { const t = ghTarget(site); return `/repos/${encodeURIComponent(t.owner)}/${encodeURIComponent(t.repo)}${p}`; };
const encPath = p => p.split('/').map(encodeURIComponent).join('/');

// ---------- token ----------
function ghTokenLoad() { try { return localStorage.getItem('gh_token') || sessionStorage.getItem('gh_token') || ''; } catch { return ''; } }
function ghTokenSave(t, ingat) { try { ghTokenClear(); (ingat ? localStorage : sessionStorage).setItem('gh_token', t); } catch { /* abaikan */ } }
function ghTokenClear() { try { localStorage.removeItem('gh_token'); sessionStorage.removeItem('gh_token'); } catch { /* abaikan */ } }

// ---------- HTTP ----------
async function ghReq(method, path, { body, accept, raw } = {}) {
  const headers = { Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (gh.token) headers.Authorization = `Bearer ${gh.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try { res = await fetch(ghCfg().api + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-cache' }); }
  catch { throw new GhError('Tidak dapat terhubung ke GitHub. Periksa koneksi internet.', 0); }
  if (res.status === 204) return null;
  if (raw && res.ok) return res.blob();
  let data = null;
  try { data = await res.json(); } catch { /* bukan JSON */ }
  if (!res.ok) {
    const m = data?.message || '';
    if (res.status === 401) throw new GhError('Token GitHub tidak valid atau sudah kedaluwarsa. Silakan masuk lagi dengan token baru.', 401);
    if (/rate limit/i.test(m)) throw new GhError('Batas permintaan ke GitHub tercapai. Coba lagi beberapa menit lagi.', 429);
    if (res.status === 403 && /not accessible|permission|must have/i.test(m)) throw new GhError('Token Anda tidak punya izin untuk tindakan ini (periksa izin token atau peran Anda di repositori data).', 403);
    throw new GhError(m ? `GitHub: ${m}` : `Permintaan ke GitHub gagal (${res.status}).`, res.status);
  }
  return data;
}

// ---------- base64 ----------
function bytesToB64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
const utf8ToB64 = t => bytesToB64(new TextEncoder().encode(t));
function b64ToUtf8(b) { const bin = atob(String(b || '').replace(/\s/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }

// ---------- file di repo ----------
async function ghGetText(path, ref, site) {
  const d = await ghReq('GET', R(`/contents/${encPath(path)}?ref=${encodeURIComponent(ref || ghTarget(site).branch)}`, site));
  let b64 = d.content;
  if (!b64 && d.size > 0) b64 = (await ghReq('GET', R(`/git/blobs/${d.sha}`, site))).content; // file > 1 MB
  return { sha: d.sha, text: b64ToUtf8(b64) };
}
async function ghPut(path, b64, sha, message, site) {
  const d = await ghReq('PUT', R(`/contents/${encPath(path)}`, site), { body: { message, content: b64, branch: ghTarget(site).branch, ...(sha ? { sha } : {}) } });
  return d.content.sha;
}
const ghRaw = path => ghReq('GET', R(`/contents/${encPath(path)}?ref=${encodeURIComponent(ghCfg().branch)}`), { accept: 'application/vnd.github.raw', raw: true });

// ---------- masuk ----------
async function ghLogin(token) {
  gh.token = token;
  const u = await ghReq('GET', '/user');
  let r;
  try { r = await ghReq('GET', R('')); }
  catch (e) { if (e.status === 404 || e.status === 403) throw new GhError(`Akun GitHub "${u.login}" belum punya akses ke repositori data (${ghCfg().owner}/${ghCfg().repo}), atau token belum diberi izin untuk repositori itu. Minta admin mengundang akun ini, lalu terima undangannya di GitHub.`, 403); throw e; }
  gh.repo = r; gh.mode = 'token';
  const p = r.permissions || {};
  gh.me = { username: u.login, nama: u.name || u.login, role: p.admin ? 'admin' : p.push || p.maintain ? 'editor' : 'viewer', avatar: u.avatar_url };
  return gh.me;
}
async function ghLoadDb() {
  const { sha, text } = await ghGetText('db.json');
  gh.db = JSON.parse(text); gh.sha = sha;
  gh.db.trash ||= []; gh.db.agenda ||= []; gh.db.jobs ||= [];
  return gh.db;
}
// cek perubahan dari perangkat lain (ETag: tidak menghabiskan kuota bila tidak berubah)
async function ghCheckRemote() {
  const d = await ghReq('GET', R(`/contents/db.json?ref=${encodeURIComponent(ghCfg().branch)}`));
  if (d.sha === gh.sha) return false;
  await ghLoadDb(); return true;
}

// ---------- simpan: satu perubahan = satu commit; bila bentrok, muat ulang lalu ulangi ----------
function ghMutate(aksi, target, fn) {
  const run = async () => {
    for (let attempt = 0; ; attempt++) {
      if (!gh.db) await ghLoadDb();
      const draft = structuredClone(gh.db);
      const result = fn(draft);
      draft.diubahPada = new Date().toISOString();
      const msg = `${aksi}: ${String(target ?? '').replace(/\s+/g, ' ').slice(0, 90)}\n\nOleh: ${gh.me.username}${result?.audit ? `\nDetail: ${JSON.stringify(result.audit).slice(0, 4000)}` : ''}`;
      try {
        gh.sha = await ghPut('db.json', utf8ToB64(JSON.stringify(draft, null, 1)), gh.sha, msg);
        gh.db = draft;
        return result?.value ?? result;
      } catch (e) {
        if ((e.status === 409 || e.status === 422) && attempt < 3) { await ghLoadDb(); continue; } // diubah orang lain: ulangi di atas data terbaru
        throw e;
      }
    }
  };
  const p = gh.queue.then(run, run);
  gh.queue = p.catch(() => {});
  return p;
}

// ---------- aturan data (sama dengan server.js) ----------
const ghStr = (v, max = 20000) => (v === null || v === undefined ? '' : String(v).slice(0, max));
const ghUid = p => `${p}-${[...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('')}`;
const ghNum = v => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const GH_COLL = {
  workflow: { prefix: 'w', fields: { judul: 300, deskripsi: 5000, output: 1000, status: 20, catatan: 5000, pic: 200, tenggat: 20 }, req: 'judul' },
  todos: { prefix: 't', fields: { teks: 2000, selesai: 'bool', tenggat: 20, pic: 200 }, req: 'teks' },
  notes: { prefix: 'n', fields: { judul: 300, teks: 50000 }, req: 'teks' },
  links: { prefix: 'l', fields: { label: 300, url: 2000 }, req: 'url' }
};
function ghCleanItem(coll, input, existing = {}) {
  const spec = GH_COLL[coll]; const out = { ...existing };
  for (const [k, lim] of Object.entries(spec.fields)) { if (!(k in input)) continue; out[k] = lim === 'bool' ? !!input[k] : ghStr(input[k], lim).trim(); }
  if (coll === 'workflow' && out.status && !['belum', 'proses', 'selesai'].includes(out.status)) out.status = 'belum';
  if (coll === 'links' && out.url && !/^https?:\/\//i.test(out.url)) throw new GhError('Tautan harus diawali http:// atau https://');
  if (!out[spec.req]) throw new GhError('Isian wajib belum diisi.');
  return out;
}
const GH_COL_TYPES = ['text', 'textarea', 'number', 'percent', 'date', 'select', 'computed'];
function ghCleanColumns(kolom) {
  if (!Array.isArray(kolom) || !kolom.length) throw new GhError('Tabel minimal punya satu kolom.');
  const keys = new Set();
  return kolom.slice(0, 40).map((k, i) => {
    let key = ghStr(k.key, 40).replace(/[^a-zA-Z0-9_]/g, '') || `k${i + 1}`;
    while (keys.has(key)) key += '_';
    keys.add(key);
    const type = GH_COL_TYPES.includes(k.type) ? k.type : 'text';
    const c = { key, label: ghStr(k.label, 200).trim() || key, type };
    if (k.labelAsli) c.labelAsli = ghStr(k.labelAsli, 500);
    if (type === 'select') c.options = (Array.isArray(k.options) ? k.options : String(k.options || '').split(',')).map(o => ghStr(o, 100).trim()).filter(Boolean).slice(0, 50);
    if (type === 'computed') { c.compute = ghStr(k.compute, 200); c.format = k.format === 'number' ? 'number' : 'percent'; }
    return c;
  });
}
function ghCleanRow(table, input, existing = {}) {
  const out = { ...existing };
  for (const col of table.kolom) {
    if (col.type === 'computed' || !(col.key in input)) continue;
    const v = input[col.key];
    if (col.type === 'number' || col.type === 'percent') out[col.key] = ghNum(v);
    else if (col.type === 'date') out[col.key] = /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : '';
    else out[col.key] = ghStr(v, col.type === 'textarea' ? 20000 : 2000);
  }
  return out;
}
function ghCleanAgenda(b) {
  const o = {};
  for (const [k, lim] of [['nama', 1000], ['periode', 200], ['rencana', 500], ['pic', 1000], ['jobId', 80], ['status', 30], ['catatan', 5000], ['tanggal', 10], ['tanggalAkhir', 10], ['tempat', 500], ['waktu', 100], ['kategori', 80]]) if (k in b) o[k] = ghStr(b[k], lim).trim();
  if (o.tanggalAkhir && !/^\d{4}-\d{2}-\d{2}$/.test(o.tanggalAkhir)) o.tanggalAkhir = '';
  if (o.tanggal && !/^\d{4}-\d{2}-\d{2}$/.test(o.tanggal)) o.tanggal = '';
  if ('nama' in o && !o.nama) throw new GhError('Nama kegiatan wajib diisi.');
  if ('tahun' in b) { const t = Number(b.tahun); if (!Number.isInteger(t) || t < 2000 || t > 2100) throw new GhError('Tahun tidak valid.'); o.tahun = t; }
  return o;
}
// ----- pegawai & surat tugas -----
const ghIsoDate = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const ghHhmm = v => (/^\d{2}:\d{2}$/.test(String(v || '')) ? String(v) : '');
function ghCleanPegawai(b) {
  const o = { nama: ghStr(b.nama, 150).trim(), nip: ghStr(b.nip, 30).replace(/\D/g, ''), pangkat: ghStr(b.pangkat, 100).trim(), jabatan: ghStr(b.jabatan, 200).trim(), unit: ghStr(b.unit, 150).trim() || 'Kanwil DJP Jakarta Pusat' };
  if (!o.nama) throw new GhError('Nama pegawai wajib diisi.');
  if (o.nip && o.nip.length !== 18) throw new GhError('NIP harus 18 digit.');
  return o;
}
const GH_SURAT_TEKS = { kegiatan: 1000, peran: 100, tempat: 500, alamat: 1000, nomor: 100, yth: 300, dari: 300, sifat: 50, lampiran: 100, hal: 1000, dasarInstansi: 500, dasarNomor: 200, dasarHal: 1000, ttdJabatan: 300, ttdNama: 200, tembusan: 1000, catatan: 2000 };
function ghCleanSurat(b) {
  const o = {};
  for (const [k, lim] of Object.entries(GH_SURAT_TEKS)) o[k] = ghStr(b[k], lim).trim();
  for (const k of ['tanggal', 'tanggalAkhir', 'tanggalNd', 'dasarTanggal']) o[k] = ghIsoDate(b[k]);
  for (const k of ['jamMulai', 'jamSelesai']) o[k] = ghHhmm(b[k]);
  if (!o.kegiatan) throw new GhError('Nama kegiatan wajib diisi.');
  if (!o.tanggal) throw new GhError('Tanggal tugas wajib diisi.');
  if (!o.tempat) throw new GhError('Lokasi wajib diisi.');
  if (o.tanggalAkhir && o.tanggalAkhir < o.tanggal) throw new GhError('Tanggal selesai tidak boleh sebelum tanggal mulai.');
  const peg = Array.isArray(b.pegawai) ? b.pegawai.slice(0, 50) : [];
  if (!peg.length) throw new GhError('Pilih minimal satu pegawai.');
  o.pegawai = peg.map(p => ({ id: ghStr(p.id, 40), ...ghCleanPegawai(p) }));
  o.tahun = Number(o.tanggal.slice(0, 4));
  if (b.jobId) o.jobId = ghStr(b.jobId, 80);
  return o;
}
function ghCleanDrive(b, baru) {
  const o = {};
  if ('judul' in b || baru) o.judul = ghStr(b.judul, 200).trim();
  if ('url' in b || baru) o.url = ghStr(b.url, 1000).trim();
  if ('keterangan' in b) o.keterangan = ghStr(b.keterangan, 1000).trim();
  if ('tahun' in b || baru) { const t = Number(b.tahun); if (!Number.isInteger(t) || t < 2000 || t > 2100) throw new GhError('Tahun tidak valid.'); o.tahun = t; }
  if ('judul' in o && !o.judul) throw new GhError('Judul tautan wajib diisi.');
  if ('url' in o && !/^https:\/\/[^\s]+$/i.test(o.url)) throw new GhError('Alamat tautan harus diawali https://');
  return o;
}
function ghTemplateJob(j, tahun, dari) {
  const now = new Date().toISOString();
  const yr = v => (typeof v === 'string' ? v.replace(new RegExp(`\\b${dari}\\b`, 'g'), String(tahun)) : v);
  const shift = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? `${Number(iso.slice(0, 4)) + tahun - dari}${iso.slice(4)}` : iso);
  const c = structuredClone(j);
  Object.assign(c, {
    id: ghUid('job'), tahun, asal: j.id, nama: yr(j.nama), ringkasan: yr(j.ringkasan), indikator: yr(j.indikator),
    targets: (j.targets || []).map(t => ({ id: ghUid('p'), periode: t.periode, target: null, capaian: null, capaianTeks: '' })),
    params: Object.fromEntries(Object.keys(j.params || {}).filter(k => !k.startsWith('_')).map(k => [k, null])),
    workflow: (j.workflow || []).map(w => ({ ...w, id: ghUid('w'), status: 'belum', catatan: '', tenggat: shift(w.tenggat) })),
    todos: [],
    notes: (j.notes || []).map(n => ({ ...n, id: ghUid('n') })),
    links: (j.links || []).map(l => ({ ...l, id: ghUid('l') })),
    manual: (j.manual || []).map(m => ({ ...m, id: ghUid('m') })),
    tables: (j.tables || []).map(t => {
      const first = t.kolom[0]; const kolom = [...t.kolom]; let baris = [];
      if (/-bulanan$/.test(t.id)) {
        baris = t.baris.map(r => ({ ...r, id: ghUid('r') }));
        for (const k of [`realisasi_${dari}`, `target_${tahun}`, `realisasi_${tahun}`]) if (!kolom.some(x => x.key === k)) kolom.push({ key: k, label: `${k.startsWith('target') ? 'Target' : 'Realisasi'} ${k.slice(-4)}`, type: 'percent' });
      } else if (first && first.type === 'text' && t.baris.length && t.baris.every(r => r[first.key])) baris = t.baris.map(r => ({ id: ghUid('r'), [first.key]: r[first.key] }));
      return { ...t, kolom, baris, judul: yr(t.judul), deskripsi: `${t.deskripsi ? `${yr(t.deskripsi)}\n` : ''}Struktur disalin dari ${dari}; isi data ${tahun} di sini.`, dibuat: now, oleh: gh.me.username };
    }),
    sumber: `Disalin dari pekerjaan ${dari}: ${j.nama}`, dibuat: now, diubah: now, dibuatOleh: gh.me.username
  });
  return c;
}
const ghFindJob = (d, id) => { const j = d.jobs.find(x => x.id === id); if (!j) throw new GhError('Pekerjaan tidak ditemukan.', 404); return j; };
const ghFindTable = (j, tid) => { const t = j.tables.find(x => x.id === tid); if (!t) throw new GhError('Tabel tidak ditemukan.', 404); return t; };
const ghTrash = (d, jenis, judul, data, induk) => d.trash.unshift({ id: ghUid('trash'), jenis, judul: ghStr(judul, 300), data, induk, dihapus: new Date().toISOString(), oleh: gh.me.username });
const ghTouch = j => { j.diubah = new Date().toISOString(); };
const GH_MIME = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.txt': 'text/plain', '.csv': 'text/csv', '.zip': 'application/zip' };
const GH_MAX_UPLOAD_MB = 20;

// ---------- rute (sama dengan /api di server.js) ----------
function ghRoutes() {
  const can = r => (r === 'edit' ? ['admin', 'editor'] : ['admin']).includes(gh.me?.role);
  const needEdit = () => { if (!can('edit')) throw new GhError('Akun Anda hanya boleh melihat data.', 403); };
  const needAdmin = () => { if (!can('admin')) throw new GhError('Hanya admin yang boleh melakukan ini.', 403); };
  const mut = ghMutate;
  const user = () => gh.me.username;
  return {
    'GET /api/me': () => ({ user: gh.me, roles: GH_ROLES }),
    'POST /api/logout': () => { ghTokenClear(); ghSesiClear(); gh.token = ''; gh.me = null; gh.db = null; gh.K = null; gh.mode = ''; for (const u of gh.blob.values()) u.then(URL.revokeObjectURL, () => {}); gh.blob.clear(); return true; },
    ...ghAkunRoutes(),
    'GET /api/data': async () => {
      const db = gh.db || await ghLoadDb();
      const years = new Set([...db.jobs, ...db.agenda].map(x => Number(x.tahun) || 2026));
      for (const y of db.pengaturan?.tahunDibuka || []) years.add(Number(y));
      return { pengaturan: db.pengaturan, meta: { diimporPada: db.meta?.diimporPada, sumber: db.meta?.sumber, headerAsli: db.meta?.headerAsli, impor: db.meta?.impor }, diubahPada: db.diubahPada || db.meta?.diimporPada, jobs: db.jobs, agenda: db.agenda, suratTugas: db.suratTugas || [], tahunList: [...years].sort(), jumlahSampah: db.trash.length };
    },

    'POST /api/jobs': ({ b }) => {
      needEdit(); if (!ghStr(b.nama).trim()) throw new GhError('Nama pekerjaan wajib diisi.');
      return mut('tambah pekerjaan', b.nama, d => {
        const now = new Date().toISOString();
        const job = { id: ghUid('job'), tahun: Number(b.tahun) || Number(d.pengaturan?.tahun) || 2026, kode: ghStr(b.kode, 30).trim(), jenis: b.jenis === 'IKU' ? 'IKU' : 'Rutin', tipe: 'umum', nama: ghStr(b.nama, 200).trim(), singkat: ghStr(b.singkat || b.nama, 40).trim(), pic: (Array.isArray(b.pic) ? b.pic : String(b.pic || '').split(',')).map(x => ghStr(x, 60).trim()).filter(Boolean), ringkasan: ghStr(b.ringkasan, 5000), sasaranStrategis: '', indikator: '', targets: [], params: {}, workflow: [], todos: [], notes: [], links: [], manual: [], tables: [], attachments: [], dokumenTerkait: [], dibuat: now, diubah: now, dibuatOleh: user() };
        d.jobs.push(job); return { value: job };
      });
    },
    'PATCH /api/jobs/:id': ({ id, b }) => {
      needEdit();
      return mut('ubah pekerjaan', id, d => {
        const j = ghFindJob(d, id);
        for (const k of ['nama', 'kode', 'singkat', 'ringkasan', 'sasaranStrategis', 'indikator']) if (k in b) j[k] = ghStr(b[k], k === 'ringkasan' ? 5000 : 500).trim();
        if ('pic' in b) j.pic = (Array.isArray(b.pic) ? b.pic : String(b.pic).split(',')).map(x => ghStr(x, 60).trim()).filter(Boolean);
        if ('targets' in b && Array.isArray(b.targets)) j.targets = b.targets.slice(0, 30).map(t => ({ ...(j.targets.find(o => o.id === t.id) || {}), id: t.id || ghUid('p'), periode: ghStr(t.periode, 60), target: ghNum(t.target), capaian: ghNum(t.capaian), capaianTeks: ghStr(t.capaianTeks, 60) }));
        if ('params' in b && b.params && typeof b.params === 'object') for (const [k, v] of Object.entries(b.params)) if (!k.startsWith('_')) j.params[k] = typeof v === 'number' || /^-?[\d.,]+$/.test(String(v)) ? ghNum(v) : ghStr(v, 2000);
        if ('manual' in b && Array.isArray(b.manual)) j.manual = b.manual.slice(0, 100).map(m => ({ ...(j.manual.find(o => o.id === m.id) || {}), id: m.id || ghUid('m'), label: ghStr(m.label, 300), value: ghStr(m.value, 50000) }));
        ghTouch(j); return { value: j };
      });
    },
    'DELETE /api/jobs/:id': ({ id }) => {
      needEdit();
      return mut('hapus pekerjaan', id, d => { const i = d.jobs.findIndex(x => x.id === id); if (i < 0) throw new GhError('Pekerjaan tidak ditemukan.', 404); const [j] = d.jobs.splice(i, 1); ghTrash(d, 'pekerjaan', j.nama, j, { index: i }); return { value: true }; });
    },
    'POST /api/jobs/:id/workflow-order': ({ id, b }) => {
      needEdit();
      return mut('urutkan alur kerja', id, d => {
        const j = ghFindJob(d, id); const ids = Array.isArray(b.ids) ? b.ids : [];
        if (ids.length !== j.workflow.length || !ids.every(x => j.workflow.some(w => w.id === x))) throw new GhError('Urutan tidak valid.');
        j.workflow = ids.map(x => j.workflow.find(w => w.id === x)); ghTouch(j); return { value: true };
      });
    },
    'POST /api/jobs/:id/tables': ({ id, b }) => {
      needEdit();
      return mut('tambah tabel', id, d => { const j = ghFindJob(d, id); const t = { id: ghUid('tbl'), judul: ghStr(b.judul, 300).trim() || 'Tabel baru', deskripsi: ghStr(b.deskripsi, 3000), kolom: ghCleanColumns(b.kolom), baris: [], dibuat: new Date().toISOString(), oleh: user() }; j.tables.push(t); ghTouch(j); return { value: t }; });
    },
    'PATCH /api/jobs/:id/tables/:tid': ({ id, tid, b }) => {
      needEdit();
      return mut('ubah tabel', `${id}/${tid}`, d => {
        const j = ghFindJob(d, id); const t = ghFindTable(j, tid);
        if ('judul' in b) t.judul = ghStr(b.judul, 300).trim() || t.judul;
        if ('deskripsi' in b) t.deskripsi = ghStr(b.deskripsi, 3000);
        if ('kolom' in b) t.kolom = ghCleanColumns(b.kolom);
        ghTouch(j); return { value: t };
      });
    },
    'DELETE /api/jobs/:id/tables/:tid': ({ id, tid }) => {
      needEdit();
      return mut('hapus tabel', `${id}/${tid}`, d => { const j = ghFindJob(d, id); const i = j.tables.findIndex(x => x.id === tid); if (i < 0) throw new GhError('Tabel tidak ditemukan.', 404); const [t] = j.tables.splice(i, 1); ghTrash(d, 'tabel', t.judul, t, { jobId: id, index: i }); ghTouch(j); return { value: true }; });
    },
    'POST /api/jobs/:id/tables/:tid/rows': ({ id, tid, b }) => {
      needEdit();
      return mut('tambah baris', `${id}/${tid}`, d => { const j = ghFindJob(d, id); const t = ghFindTable(j, tid); const row = { id: ghUid('r'), ...ghCleanRow(t, b), _dibuat: new Date().toISOString(), _oleh: user() }; t.baris.push(row); ghTouch(j); return { value: row }; });
    },
    'POST /api/jobs/:id/tables/:tid/rows/bulk': ({ id, tid, b }) => {
      needEdit();
      const rows = Array.isArray(b.rows) ? b.rows : [];
      if (!rows.length || rows.length > 500) throw new GhError('Jumlah baris harus 1 sampai 500.', 400);
      return mut('tempel baris', `${id}/${tid}`, d => { const j = ghFindJob(d, id); const t = ghFindTable(j, tid); const now = new Date().toISOString(); for (const r of rows) t.baris.push({ id: ghUid('r'), ...ghCleanRow(t, r || {}), _dibuat: now, _oleh: user() }); ghTouch(j); return { value: { jumlah: rows.length } }; });
    },
    'PATCH /api/jobs/:id/tables/:tid/rows/:rid': ({ id, tid, rid, b }) => {
      needEdit();
      return mut('ubah baris', `${id}/${tid}/${rid}`, d => {
        const j = ghFindJob(d, id); const t = ghFindTable(j, tid); const i = t.baris.findIndex(x => x.id === rid); if (i < 0) throw new GhError('Baris tidak ditemukan.', 404);
        const before = t.baris[i];
        t.baris[i] = { ...ghCleanRow(t, b, before), _diubah: new Date().toISOString(), _diubahOleh: user() };
        ghTouch(j);
        const changed = Object.keys(t.baris[i]).filter(k => !k.startsWith('_') && JSON.stringify(before[k]) !== JSON.stringify(t.baris[i][k]));
        return { value: t.baris[i], audit: { sebelum: Object.fromEntries(changed.map(k => [k, before[k]])), sesudah: Object.fromEntries(changed.map(k => [k, t.baris[i][k]])) } };
      });
    },
    'DELETE /api/jobs/:id/tables/:tid/rows/:rid': ({ id, tid, rid }) => {
      needEdit();
      return mut('hapus baris', `${id}/${tid}/${rid}`, d => {
        const j = ghFindJob(d, id); const t = ghFindTable(j, tid); const i = t.baris.findIndex(x => x.id === rid); if (i < 0) throw new GhError('Baris tidak ditemukan.', 404);
        const [r] = t.baris.splice(i, 1);
        const label = t.kolom.filter(c => c.type !== 'computed').slice(0, 3).map(c => r[c.key]).filter(v => v !== null && v !== undefined && v !== '').join(' · ');
        ghTrash(d, 'baris', `${t.judul}: ${label}`, r, { jobId: id, tableId: tid, index: i }); ghTouch(j); return { value: true };
      });
    },
    'POST /api/jobs/:id/attachments': async ({ id, b, opts }) => {
      needEdit(); ghFindJob(gh.db || await ghLoadDb(), id);
      const nama = String(opts?.filename || b?.name || 'lampiran').split(/[\\/]/).pop().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 150) || 'lampiran';
      if (!(b instanceof Blob) || !b.size) throw new GhError('Berkas kosong.');
      if (b.size > GH_MAX_UPLOAD_MB * 1048576) throw new GhError(`Ukuran berkas maksimal ${GH_MAX_UPLOAD_MB} MB. Simpan berkas besar di Google Drive lalu tambahkan tautannya.`);
      const ext = (nama.match(/\.[^.]{1,10}$/)?.[0] || '').toLowerCase();
      const file = `${ghUid('up')}${ext}`;
      await ghPut(`attachments/${file}`, bytesToB64(new Uint8Array(await b.arrayBuffer())), null, `unggah file: ${nama}\n\nOleh: ${user()}`);
      return mut('unggah lampiran', `${id}/${nama}`, d => { const j = ghFindJob(d, id); const a = { id: ghUid('a'), nama, file, tipe: GH_MIME[ext] || b.type || 'application/octet-stream', ukuran: b.size, dibuat: new Date().toISOString(), oleh: user() }; j.attachments.push(a); ghTouch(j); return { value: a }; });
    },
    'PATCH /api/jobs/:id/attachments/:aid': ({ id, aid, b }) => {
      needEdit();
      return mut('ubah lampiran', `${id}/${aid}`, d => { const j = ghFindJob(d, id); const a = j.attachments.find(x => x.id === aid); if (!a) throw new GhError('Lampiran tidak ditemukan.', 404); if ('nama' in b) a.nama = ghStr(b.nama, 300).trim() || a.nama; ghTouch(j); return { value: a }; });
    },
    'DELETE /api/jobs/:id/attachments/:aid': ({ id, aid }) => {
      needEdit();
      return mut('hapus lampiran', `${id}/${aid}`, d => { const j = ghFindJob(d, id); const i = j.attachments.findIndex(x => x.id === aid); if (i < 0) throw new GhError('Lampiran tidak ditemukan.', 404); const [a] = j.attachments.splice(i, 1); ghTrash(d, 'lampiran', a.nama, a, { jobId: id, coll: 'attachments', index: i }); ghTouch(j); return { value: true }; });
    },
    'POST /api/jobs/:id/:coll': ({ id, coll, b }) => {
      if (!GH_COLL[coll]) throw new GhError('Tidak dikenal.', 404); needEdit();
      return mut(`tambah ${coll}`, id, d => { const j = ghFindJob(d, id); const item = { id: ghUid(GH_COLL[coll].prefix), ...ghCleanItem(coll, b), dibuat: new Date().toISOString(), oleh: user() }; if (coll === 'workflow') item.status ||= 'belum'; j[coll].push(item); ghTouch(j); return { value: item }; });
    },
    'PATCH /api/jobs/:id/:coll/:item': ({ id, coll, item, b }) => {
      if (!GH_COLL[coll]) throw new GhError('Tidak dikenal.', 404); needEdit();
      return mut(`ubah ${coll}`, `${id}/${item}`, d => { const j = ghFindJob(d, id); const i = j[coll].findIndex(x => x.id === item); if (i < 0) throw new GhError('Data tidak ditemukan.', 404); j[coll][i] = { ...ghCleanItem(coll, b, j[coll][i]), diubah: new Date().toISOString(), diubahOleh: user() }; ghTouch(j); return { value: j[coll][i] }; });
    },
    'DELETE /api/jobs/:id/:coll/:item': ({ id, coll, item }) => {
      if (!GH_COLL[coll]) throw new GhError('Tidak dikenal.', 404); needEdit();
      return mut(`hapus ${coll}`, `${id}/${item}`, d => { const j = ghFindJob(d, id); const i = j[coll].findIndex(x => x.id === item); if (i < 0) throw new GhError('Data tidak ditemukan.', 404); const [x] = j[coll].splice(i, 1); ghTrash(d, coll, x.judul || x.teks || x.label || x.id, x, { jobId: id, coll, index: i }); ghTouch(j); return { value: true }; });
    },

    'POST /api/years': ({ b }) => {
      needAdmin();
      const tahun = Number(b.tahun), dari = Number(b.dari);
      if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) throw new GhError('Tahun tidak valid.');
      const ids = new Set(Array.isArray(b.jobIds) ? b.jobIds.map(String) : []);
      return mut('buka tahun', String(tahun), d => {
        d.pengaturan ||= {};
        d.pengaturan.tahunDibuka = [...new Set([...(d.pengaturan.tahunDibuka || []), tahun])].sort();
        const sudah = new Set(d.jobs.filter(j => Number(j.tahun) === tahun).map(j => j.asal).filter(Boolean));
        const made = d.jobs.filter(j => (Number(j.tahun) || 2026) === dari && ids.has(j.id) && !sudah.has(j.id)).map(j => ghTemplateJob(j, tahun, dari));
        d.jobs.push(...made);
        return { value: { tahun, dibuat: made.length }, audit: { dari, pekerjaan: made.map(j => j.nama) } };
      });
    },
    'POST /api/drive': ({ b }) => {
      needEdit();
      return mut('tambah tautan drive', b.judul, d => { d.pengaturan ||= {}; d.pengaturan.drive ||= []; const x = { id: ghUid('drv'), ...ghCleanDrive(b, true), dibuat: new Date().toISOString(), oleh: user() }; d.pengaturan.drive.push(x); return { value: x }; });
    },
    'PATCH /api/drive/:did': ({ did, b }) => {
      needEdit();
      return mut('ubah tautan drive', did, d => { const x = (d.pengaturan?.drive || []).find(v => v.id === did); if (!x) throw new GhError('Tautan tidak ditemukan.', 404); Object.assign(x, ghCleanDrive(b, false), { diubah: new Date().toISOString() }); return { value: x }; });
    },
    'DELETE /api/drive/:did': ({ did }) => {
      needEdit();
      return mut('hapus tautan drive', did, d => { const list = d.pengaturan?.drive || []; const i = list.findIndex(v => v.id === did); if (i < 0) throw new GhError('Tautan tidak ditemukan.', 404); const [x] = list.splice(i, 1); ghTrash(d, 'tautan drive', x.judul, x, 'drive'); return { value: true }; });
    },

    // ----- daftar pegawai (untuk surat tugas) -----
    'POST /api/pegawai': ({ b }) => {
      needEdit();
      return mut('tambah pegawai', b.nama, d => { d.pengaturan ||= {}; d.pengaturan.pegawai ||= []; const x = { id: ghUid('peg'), ...ghCleanPegawai(b) }; d.pengaturan.pegawai.push(x); return { value: x }; });
    },
    'PATCH /api/pegawai/:pid': ({ pid, b }) => {
      needEdit();
      return mut('ubah pegawai', pid, d => { const x = (d.pengaturan?.pegawai || []).find(v => v.id === pid); if (!x) throw new GhError('Pegawai tidak ditemukan.', 404); Object.assign(x, ghCleanPegawai({ ...x, ...b })); return { value: x }; });
    },
    'DELETE /api/pegawai/:pid': ({ pid }) => {
      needEdit();
      return mut('hapus pegawai', pid, d => { const list = d.pengaturan?.pegawai || []; const i = list.findIndex(v => v.id === pid); if (i < 0) throw new GhError('Pegawai tidak ditemukan.', 404); const [x] = list.splice(i, 1); ((jenis, judul, data, induk) => ghTrash(d, jenis, judul, data, induk))('pegawai', x.nama, x, { index: i }); return { value: true }; });
    },
    // ----- surat tugas (riwayat permohonan) -----
    'POST /api/surat-tugas': ({ b }) => {
      needEdit();
      return mut('buat surat tugas', b.kegiatan, d => { d.suratTugas ||= []; const x = { id: ghUid('st'), ...ghCleanSurat(b), dibuat: new Date().toISOString(), oleh: user() }; d.suratTugas.push(x); return { value: x }; });
    },
    'PATCH /api/surat-tugas/:sid': ({ sid, b }) => {
      needEdit();
      return mut('ubah surat tugas', sid, d => { const i = (d.suratTugas || []).findIndex(v => v.id === sid); if (i < 0) throw new GhError('Surat tidak ditemukan.', 404); d.suratTugas[i] = { ...d.suratTugas[i], ...ghCleanSurat(b), diubah: new Date().toISOString(), diubahOleh: user() }; return { value: d.suratTugas[i] }; });
    },
    'DELETE /api/surat-tugas/:sid': ({ sid }) => {
      needEdit();
      return mut('hapus surat tugas', sid, d => { const list = d.suratTugas || []; const i = list.findIndex(v => v.id === sid); if (i < 0) throw new GhError('Surat tidak ditemukan.', 404); const [x] = list.splice(i, 1); ((jenis, judul, data, induk) => ghTrash(d, jenis, judul, data, induk))('surat tugas', x.kegiatan, x, { index: i }); return { value: true }; });
    },

    'POST /api/agenda': ({ b }) => {
      needEdit();
      return mut('tambah agenda', b.nama, d => {
        if (!ghStr(b.nama).trim()) throw new GhError('Nama kegiatan wajib diisi.');
        const tahun = Number(b.tahun) || Number(d.pengaturan?.tahun) || 2026;
        const a = { id: ghUid('ag'), tahun, no: d.agenda.filter(x => (Number(x.tahun) || 2026) === tahun).reduce((m, x) => Math.max(m, Number(x.no) || 0), 0) + 1, ...ghCleanAgenda(b), dibuat: new Date().toISOString(), oleh: user() };
        d.agenda.push(a); return { value: a };
      });
    },
    'PATCH /api/agenda/:aid': ({ aid, b }) => {
      needEdit();
      return mut('ubah agenda', aid, d => { const i = d.agenda.findIndex(x => x.id === aid); if (i < 0) throw new GhError('Agenda tidak ditemukan.', 404); d.agenda[i] = { ...d.agenda[i], ...ghCleanAgenda(b), diubah: new Date().toISOString(), diubahOleh: user() }; return { value: d.agenda[i] }; });
    },
    'DELETE /api/agenda/:aid': ({ aid }) => {
      needEdit();
      return mut('hapus agenda', aid, d => { const i = d.agenda.findIndex(x => x.id === aid); if (i < 0) throw new GhError('Agenda tidak ditemukan.', 404); const [a] = d.agenda.splice(i, 1); ghTrash(d, 'agenda', a.nama, a, { index: i }); return { value: true }; });
    },

    'GET /api/trash': async () => (gh.db || await ghLoadDb()).trash.map(t => ({ id: t.id, jenis: t.jenis, judul: t.judul, dihapus: t.dihapus, oleh: t.oleh, induk: t.induk })),
    'POST /api/trash/:tid/restore': ({ tid }) => {
      needEdit();
      return mut('pulihkan', tid, d => {
        const i = d.trash.findIndex(x => x.id === tid); if (i < 0) throw new GhError('Data tidak ada di tempat sampah.', 404);
        const t = d.trash[i]; const ind = t.induk || {};
        const put = (arr, item) => { const k = Math.min(ind.index ?? arr.length, arr.length); arr.splice(k, 0, item); };
        if (t.jenis === 'pekerjaan') put(d.jobs, t.data);
        else if (t.jenis === 'agenda') put(d.agenda, t.data);
        else if (t.jenis === 'tautan drive') { d.pengaturan ||= {}; (d.pengaturan.drive ||= []).push(t.data); }
        else if (t.jenis === 'pegawai') { d.pengaturan ||= {}; put(d.pengaturan.pegawai ||= [], t.data); }
        else if (t.jenis === 'surat tugas') put(d.suratTugas ||= [], t.data);
        else {
          const j = d.jobs.find(x => x.id === ind.jobId);
          if (!j) throw new GhError('Pekerjaan induknya sudah dihapus. Pulihkan pekerjaannya terlebih dahulu.');
          if (t.jenis === 'tabel') put(j.tables, t.data);
          else if (t.jenis === 'baris') { const tb = j.tables.find(x => x.id === ind.tableId); if (!tb) throw new GhError('Tabel induknya sudah dihapus. Pulihkan tabelnya terlebih dahulu.'); put(tb.baris, t.data); }
          else put(j[ind.coll || t.jenis], t.data);
          ghTouch(j);
        }
        d.trash.splice(i, 1); return { value: true };
      });
    },

    // riwayat = daftar commit db.json (+ catatan lama dari masa server, bila ada)
    'GET /api/audit': async () => {
      const commits = await ghReq('GET', R(`/commits?path=db.json&per_page=100&sha=${encodeURIComponent(ghCfg().branch)}`));
      const list = commits.map(c => {
        const [first, ...rest] = c.commit.message.split('\n');
        const m = first.match(/^([^:]{1,60}):\s*(.*)$/);
        const det = rest.find(l => l.startsWith('Detail: '));
        let detail = null; try { detail = det ? JSON.parse(det.slice(8)) : null; } catch { /* abaikan */ }
        const oleh = rest.find(l => l.startsWith('Oleh: '))?.slice(6) || c.author?.login || c.commit.author?.name;
        return { waktu: c.commit.author?.date, oleh, nama: oleh, aksi: m ? m[1] : first, target: m ? m[2] : '', detail, sha: c.sha, url: c.html_url };
      });
      if (gh.auditLama === null) {
        try { gh.auditLama = (await ghGetText('audit-server.log')).text.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); }
        catch { gh.auditLama = []; }
      }
      return [...list, ...gh.auditLama.slice().reverse()].sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
    },

    // dokumen asli yang disimpan di repositori data (folder dokumen/<tahun>/...)
    'GET /api/files': async () => {
      const t = await ghReq('GET', R(`/git/trees/${encodeURIComponent(ghCfg().branch)}?recursive=1`));
      return (t.tree || []).filter(x => x.type === 'blob' && /^dokumen\/20\d\d\//.test(x.path)).map(x => {
        const tahun = Number(x.path.slice(8, 12)); const rel = x.path.slice(13); const parts = rel.split('/');
        const nama = parts.pop();
        return { tahun, path: rel, nama, folder: parts.join('/'), ukuran: x.size, diubah: '', ext: (nama.match(/\.([^.]+)$/)?.[1] || '').toLowerCase() };
      });
    },
    'GET /api/archive': async () => {
      gh.archive ||= JSON.parse((await ghGetText('excel-archive.json')).text);
      return gh.archive.map((wb, wi) => ({ index: wi, tahun: Number(wb.tahun) || 2026, file: wb.file, slug: wb.slug, importedAt: wb.importedAt, sheets: wb.sheets.map((s, si) => ({ index: si, name: s.name, dimension: s.dimension, jumlahSel: Object.keys(s.cells).length, gambar: s.images })) }));
    },
    'GET /api/archive/:wi/:si': async ({ wi, si }) => {
      gh.archive ||= JSON.parse((await ghGetText('excel-archive.json')).text);
      const s = gh.archive[Number(wi)]?.sheets[Number(si)]; if (!s) throw new GhError('Lembar tidak ditemukan.', 404); return s;
    },

    // teks hasil konversi (folder teks/<tahun>/ di repositori data) — hanya-baca
    'GET /api/teks/:tahun': async ({ tahun }) => {
      const t = teksTahunValid(tahun);
      let text;
      try { ({ text } = await ghGetText(`teks/${t}/_indeks.json`)); }
      catch (e) { if (e.status === 404) throw new GhError(`Belum ada teks untuk tahun ${t}.`, 404); throw e; }
      return JSON.parse(text).filter(x => x.keluaran).map(x => ({
        sumber: x.sumber, keluaran: x.keluaran, sheet: x.sheet || null, halaman: x.halaman || null, kunci: !!x.kunci,
        jenis: (x.keluaran.replace(/\.kunci$/, '').match(/\.([^.]+)$/)?.[1] || '').toLowerCase(),
      }));
    },
    'GET /api/teks/:tahun/:file': async ({ tahun, file }) => {
      const t = teksTahunValid(tahun);
      if (!file || file.includes('/') || file.includes('\\') || file === '_indeks.json') throw new GhError('Berkas tidak valid.', 400);
      const { text } = await ghGetText(`teks/${t}/${file}`);
      return { nama: file, teks: text };
    }
  };
}
const teksTahunValid = v => { const t = Number(v); if (!Number.isInteger(t) || t < 2000 || t > 2100) throw new GhError('Tahun tidak valid.', 400); return t; };
let GH_TABLE = null;
async function ghApi(method, url, body, opts = {}) {
  GH_TABLE ||= Object.entries(ghRoutes()).map(([k, fn]) => {
    const [m, pat] = k.split(' ');
    const names = [];
    const re = new RegExp(`^${pat.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; })}$`);
    return { m, re, names, fn };
  });
  const p = url.split('?')[0];
  for (const r of GH_TABLE) {
    if (r.m !== method) continue;
    const mm = p.match(r.re); if (!mm) continue;
    const params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(mm[i + 1])]));
    return r.fn({ ...params, b: body ?? {}, opts });
  }
  throw new GhError('Tidak ditemukan.', 404);
}

// ---------- berkas biner (gambar, unduhan) ----------
function ghBlobUrl(path) {
  if (!gh.blob.has(path)) gh.blob.set(path, ghRaw(path).then(b => URL.createObjectURL(b)).catch(e => { gh.blob.delete(path); throw e; }));
  return gh.blob.get(path);
}
// HTML dari halaman memakai alamat "ghfile:<path>" → diganti agar dimuat lewat API (butuh token)
const GH_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function ghRewrite(html) {
  if (!GH_MODE || !html || !html.includes('ghfile:')) return html;
  return html
    .replace(/(\s)src="ghfile:([^"?]+)[^"]*"/g, (_, s, p) => `${s}src="${GH_PIXEL}" data-gh-src="${p}"`)
    .replace(/(\s)href="ghfile:([^"?]+)(\?unduh)?[^"]*"/g, (_, s, p, dl) => `${s}href="#" data-gh-dl="${p}"${dl ? ' data-gh-save' : ''}`);
}
function ghHydrate(root = document) {
  if (!GH_MODE) return;
  for (const img of root.querySelectorAll('img[data-gh-src]')) {
    const p = img.dataset.ghSrc; img.removeAttribute('data-gh-src');
    ghBlobUrl(p).then(u => { img.src = u; }).catch(() => { img.alt = `${img.alt} (gagal dimuat)`; });
  }
}
if (GH_MODE) {
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) ghHydrate(n); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-gh-dl]'); if (!a) return;
    e.preventDefault();
    const p = a.dataset.ghDl, save = a.hasAttribute('data-gh-save');
    const base = p.split('/').pop();
    const att = p.startsWith('attachments/') ? state.data?.jobs.flatMap(j => j.attachments || []).find(x => x.file === base) : null;
    const name = att?.nama && /\.[a-z0-9]{2,5}$/i.test(att.nama) ? att.nama : att?.nama ? `${att.nama}${base.match(/\.[^.]+$/)?.[0] || ''}` : base;
    const win = save ? null : window.open('', '_blank');
    try {
      const url = await ghBlobUrl(p);
      if (win) { win.location.href = url; return; }
      const l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove();
    } catch (err) { win?.close(); toast(err.message, 'error'); }
  });
}
async function ghDownloadText(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
