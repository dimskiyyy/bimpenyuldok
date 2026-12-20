/* Mode GitHub — masuk dengan nama pengguna dan kata sandi (tanpa server).
   Cara kerja:
   - Satu "kunci akses" GitHub milik dashboard (token) dienkripsi dengan kunci induk K (AES-256-GCM).
   - K dibungkus (dienkripsi) untuk setiap akun memakai kunci turunan kata sandinya (PBKDF2-SHA256, 600.000 putaran).
   - Semua itu disimpan di akun.json pada repo situs. Isinya hanya sandi acak: nama pengguna disamarkan (hash),
     nama, peran, dan token hanya bisa dibaca setelah kata sandi yang benar dimasukkan.
   - Admin mengelola akun (tambah, ubah peran, atur ulang sandi, hapus) dari menu Pengguna. */
'use strict';

const AKUN_ITER = 600000;
const AKUN_FILE = 'akun.json';
const te = new TextEncoder(), td = new TextDecoder();
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function sha256hex(t) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(t)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
const akunId = u => sha256hex(`bimpenyuldok-akun|${String(u).trim().toLowerCase()}`);
async function pwKey(pw, salt, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const importK = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(key, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))) }; }
async function unseal(key, box) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct))); }
const sealJson = async (key, v) => seal(key, te.encode(JSON.stringify(v)));
const unsealJson = async (key, box) => JSON.parse(td.decode(await unseal(key, box)));

function cekSandi(pw, username) {
  if (String(pw).length < 10) throw new GhError('Kata sandi minimal 10 karakter.');
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) throw new GhError('Kata sandi harus memuat huruf dan angka.');
  if (username && pw.toLowerCase().includes(String(username).toLowerCase())) throw new GhError('Kata sandi tidak boleh memuat nama pengguna.');
}
function cekUsername(u) { if (!/^[a-z0-9._-]{3,32}$/.test(u)) throw new GhError('Nama pengguna: 3–32 karakter huruf kecil, angka, titik, garis bawah, atau strip.'); }

async function buatEntri(username, pw, Kkey, Kraw, prof) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await pwKey(pw, salt, AKUN_ITER);
  return { id: await akunId(username), salt: bytesToB64(salt), iter: AKUN_ITER, wrap: await seal(key, Kraw), prof: await sealJson(Kkey, prof) };
}

// ---------- sesi ----------
function ghSesiSave(ingat) {
  const v = JSON.stringify({ token: gh.token, me: gh.me, K: bytesToB64(gh.K) });
  try { ghSesiClear(); (ingat ? localStorage : sessionStorage).setItem('gh_sesi', v); } catch { /* abaikan */ }
}
function ghSesiLoad() { try { return JSON.parse(localStorage.getItem('gh_sesi') || sessionStorage.getItem('gh_sesi') || 'null'); } catch { return null; } }
function ghSesiClear() { try { localStorage.removeItem('gh_sesi'); sessionStorage.removeItem('gh_sesi'); } catch { /* abaikan */ } }
const ghSesiIngat = () => { try { return !!localStorage.getItem('gh_sesi'); } catch { return false; } };

// ---------- akun.json ----------
async function akunPublik() {
  const url = ghCfg().akunUrl || `./${AKUN_FILE}`;
  let res;
  try { res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' }); } catch { throw new GhError('Tidak dapat terhubung. Periksa koneksi internet.', 0); }
  if (res.status === 404) return null;
  if (!res.ok) throw new GhError(`Gagal memuat daftar akun (${res.status}).`, res.status);
  return res.json();
}
async function akunTerbaru() {
  try { const { sha, text } = await ghGetText(AKUN_FILE, null, true); return { sha, doc: JSON.parse(text) }; }
  catch (e) { if (e.status === 404) return { sha: null, doc: null }; throw e; }
}
async function akunMutate(pesan, fn) {
  for (let attempt = 0; ; attempt++) {
    const { sha, doc } = await akunTerbaru();
    if (!doc) throw new GhError('Fitur masuk dengan nama pengguna belum diaktifkan.');
    const hasil = await fn(doc);
    try { await ghPut(AKUN_FILE, utf8ToB64(JSON.stringify(doc, null, 1)), sha, `${pesan}\n\nOleh: ${gh.me.username}`, true); return hasil; }
    catch (e) { if ((e.status === 409 || e.status === 422) && attempt < 3) continue; throw e; }
  }
}

// ---------- masuk ----------
async function ghLoginPassword(username, pw) {
  username = String(username).trim().toLowerCase();
  const doc = await akunPublik();
  if (!doc) throw new GhError('Fitur masuk dengan nama pengguna belum diaktifkan oleh admin.');
  const id = await akunId(username);
  const salah = () => new GhError('Nama pengguna atau kata sandi salah.', 401);
  const entri = doc.users.find(x => x.id === id) || null;
  const salt = entri ? unb64(entri.salt) : crypto.getRandomValues(new Uint8Array(16));
  const key = await pwKey(pw, salt, entri?.iter || AKUN_ITER);
  if (!entri) throw salah();
  let Kraw; try { Kraw = await unseal(key, entri.wrap); } catch { throw salah(); }
  const Kkey = await importK(Kraw);
  const prof = await unsealJson(Kkey, entri.prof);
  if (!prof.aktif) throw new GhError('Akun Anda dinonaktifkan. Hubungi admin.', 403);
  gh.K = Kraw; gh.mode = 'sandi';
  gh.me = { username: prof.username, nama: prof.nama, role: prof.role };
  gh.token = td.decode(await unseal(Kkey, doc.vault));
  try { await ghReq('GET', R('')); }
  catch (err) {
    if (err.status === 401 || err.status === 404 || err.status === 403) {
      const x = new GhError(prof.role === 'admin' ? 'Kunci akses GitHub untuk dasbor sudah kedaluwarsa atau dicabut. Tempel token baru di bawah untuk memperbaruinya.' : 'Kunci akses GitHub untuk dasbor sudah kedaluwarsa. Hubungi admin untuk memperbaruinya.', 401);
      x.kunciMati = prof.role === 'admin';
      throw x;
    }
    throw err;
  }
  return gh.me;
}

// Pulihkan sesi saat halaman dibuka ulang; keluarkan otomatis bila akun dihapus/dinonaktifkan.
async function ghRestoreSesi() {
  const s = ghSesiLoad(); if (!s) return false;
  gh.token = s.token; gh.me = s.me; gh.K = unb64(s.K); gh.mode = 'sandi';
  try {
    const doc = await akunPublik();
    const Kkey = await importK(gh.K);
    const id = await akunId(gh.me.username);
    const entri = doc?.users.find(x => x.id === id);
    if (!doc || !entri) throw new GhError('Akun Anda sudah tidak terdaftar.', 401);
    const prof = await unsealJson(Kkey, entri.prof);
    if (!prof.aktif) throw new GhError('Akun Anda dinonaktifkan. Hubungi admin.', 401);
    gh.me = { username: prof.username, nama: prof.nama, role: prof.role };
    const tok = td.decode(await unseal(Kkey, doc.vault));
    if (tok !== gh.token) gh.token = tok;
    ghSesiSave(ghSesiIngat());
  } catch (e) {
    if (e.status === 401 || e.name === 'OperationError') { ghSesiClear(); gh.token = ''; gh.me = null; gh.K = null; throw e; }
    /* gangguan jaringan: tetap pakai sesi tersimpan */
  }
  return true;
}

// Admin: perbarui kunci akses GitHub (token) yang dipakai semua akun.
async function ghGantiKunci(tokenBaru) {
  tokenBaru = String(tokenBaru || '').trim();
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(tokenBaru)) throw new GhError('Format token tidak dikenali.');
  const lama = gh.token; gh.token = tokenBaru;
  try {
    const r = await ghReq('GET', R(''));
    if (!r.permissions?.push) throw new GhError('Token baru belum punya izin tulis (Contents: Read and write) ke repositori data.');
    await ghReq('GET', R('', true));
    const Kkey = await importK(gh.K);
    await akunMutate('perbarui kunci akses', async doc => { doc.vault = await seal(Kkey, te.encode(tokenBaru)); doc.diubah = new Date().toISOString(); });
  } catch (e) { gh.token = lama; throw e; }
  ghSesiSave(ghSesiIngat());
}

// ---------- rute akun (dipanggil lewat api() seperti versi server) ----------
function ghAkunRoutes() {
  const needAdmin = () => { if (gh.me?.role !== 'admin') throw new GhError('Hanya admin yang boleh melakukan ini.', 403); };
  const needK = () => { if (!gh.K) throw new GhError('Masuk dengan nama pengguna dan kata sandi admin untuk mengelola akun.', 403); };
  const roleOk = r => (['admin', 'editor', 'viewer'].includes(r) ? r : 'editor');
  const daftar = async doc => { const Kkey = await importK(gh.K); const out = []; for (const e of doc.users) { try { out.push({ ...(await unsealJson(Kkey, e.prof)), _id: e.id }); } catch { /* entri rusak dilewati */ } } return out; };
  return {
    'GET /api/users': async () => {
      needAdmin(); needK();
      const { doc } = await akunTerbaru();
      return { users: doc ? (await daftar(doc)).sort((a, b) => a.nama.localeCompare(b.nama)) : [], roles: GH_ROLES };
    },
    'POST /api/users': async ({ b }) => {
      needAdmin(); needK();
      const username = ghStr(b.username, 32).trim().toLowerCase(); cekUsername(username);
      const nama = ghStr(b.nama, 100).trim(); if (!nama) throw new GhError('Nama lengkap wajib diisi.');
      cekSandi(b.password, username);
      const Kkey = await importK(gh.K);
      const id = await akunId(username);
      const entri = await buatEntri(username, b.password, Kkey, gh.K, { username, nama, role: roleOk(b.role), aktif: true, dibuat: new Date().toISOString(), oleh: gh.me.username });
      return akunMutate(`tambah akun`, doc => { if (doc.users.some(x => x.id === id)) throw new GhError('Nama pengguna sudah dipakai.'); doc.users.push(entri); return { username }; });
    },
    'PATCH /api/users/:u': async ({ u, b }) => {
      needAdmin(); needK();
      const id = await akunId(u);
      const Kkey = await importK(gh.K);
      if (b.password) cekSandi(b.password, u);
      const pw = b.password ? await buatEntri(u, b.password, Kkey, gh.K, {}) : null;
      return akunMutate('ubah akun', async doc => {
        const e = doc.users.find(x => x.id === id); if (!e) throw new GhError('Akun tidak ditemukan.', 404);
        const prof = await unsealJson(Kkey, e.prof);
        if (u === gh.me.username && ((b.role && b.role !== 'admin') || b.aktif === false)) throw new GhError('Tidak bisa menurunkan peran atau menonaktifkan akun sendiri.');
        if ('nama' in b) prof.nama = ghStr(b.nama, 100).trim() || prof.nama;
        if ('role' in b) prof.role = roleOk(b.role);
        if ('aktif' in b) prof.aktif = !!b.aktif;
        prof.diubah = new Date().toISOString();
        e.prof = await sealJson(Kkey, prof);
        if (pw) Object.assign(e, { salt: pw.salt, iter: pw.iter, wrap: pw.wrap });
        return true;
      });
    },
    'DELETE /api/users/:u': async ({ u }) => {
      needAdmin(); needK();
      if (u === gh.me.username) throw new GhError('Tidak bisa menghapus akun sendiri.');
      const id = await akunId(u);
      return akunMutate('hapus akun', doc => { const i = doc.users.findIndex(x => x.id === id); if (i < 0) throw new GhError('Akun tidak ditemukan.', 404); doc.users.splice(i, 1); return true; });
    },
    'POST /api/me/password': async ({ b }) => {
      needK();
      cekSandi(b.baru, gh.me.username);
      const id = await akunId(gh.me.username);
      const { doc } = await akunTerbaru();
      const e = doc?.users.find(x => x.id === id); if (!e) throw new GhError('Akun tidak ditemukan.', 404);
      try { await unseal(await pwKey(b.lama, unb64(e.salt), e.iter), e.wrap); } catch { throw new GhError('Kata sandi saat ini salah.'); }
      const Kkey = await importK(gh.K);
      const baru = await buatEntri(gh.me.username, b.baru, Kkey, gh.K, {});
      return akunMutate('ganti kata sandi', d => { const x = d.users.find(v => v.id === id); Object.assign(x, { salt: baru.salt, iter: baru.iter, wrap: baru.wrap }); return true; });
    },
    // pertama kali: admin yang masuk dengan token GitHub mengaktifkan login nama pengguna
    'POST /api/akun/setup': async ({ b }) => {
      if (gh.mode !== 'token' || gh.me?.role !== 'admin') throw new GhError('Hanya pemilik repositori yang masuk dengan token yang bisa mengaktifkan ini.', 403);
      const { doc } = await akunTerbaru();
      if (doc) throw new GhError('Fitur masuk dengan nama pengguna sudah aktif.');
      const username = ghStr(b.username, 32).trim().toLowerCase(); cekUsername(username);
      const nama = ghStr(b.nama, 100).trim() || username;
      cekSandi(b.password, username);
      const Kraw = crypto.getRandomValues(new Uint8Array(32)); const Kkey = await importK(Kraw);
      const entri = await buatEntri(username, b.password, Kkey, Kraw, { username, nama, role: 'admin', aktif: true, dibuat: new Date().toISOString(), oleh: gh.me.username });
      const akun = { v: 1, catatan: 'Daftar akun dashboard (terenkripsi). Jangan diubah manual.', vault: await seal(Kkey, te.encode(gh.token)), users: [entri], dibuat: new Date().toISOString() };
      await ghPut(AKUN_FILE, utf8ToB64(JSON.stringify(akun, null, 1)), null, `aktifkan login nama pengguna\n\nOleh: ${gh.me.username}`, true);
      ghTokenClear();
      gh.K = Kraw; gh.mode = 'sandi'; gh.me = { username, nama, role: 'admin' };
      ghSesiSave(true);
      return { username };
    }
  };
}
