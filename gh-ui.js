/* Halaman khusus mode GitHub: masuk dengan token, pengguna (kolaborator repo data), akun saya. */
'use strict';

const GH_TOKEN_NEW_FINE = 'https://github.com/settings/personal-access-tokens/new';
const GH_TOKEN_NEW_CLASSIC = 'https://github.com/settings/tokens/new?scopes=repo&description=Dashboard%20Bimpenyuldok';

function renderLoginGh(app) {
  document.title = 'Masuk · Dashboard Bimpenyuldok';
  const prev = state.loginError; state.loginError = '';
  app.innerHTML = `
  <main class="login-wrap" id="main">
    <div class="login-card">
      <div class="login-brand">
        <div class="logo-mark">${icon('chart', 'lg')}</div>
        <div><div style="font-weight:700">Dashboard Bimpenyuldok</div><div class="muted xs">Seksi Bimbingan Penyuluhan dan Pengelolaan Dokumen</div></div>
      </div>
      <h1>Masuk</h1>
      <p class="muted small" style="margin-top:6px">Masuk dengan <strong>token GitHub</strong> milik Anda. Hanya akun yang diundang ke repo data seksi yang bisa membuka data.</p>
      <form class="form-grid" id="login-form" style="margin-top:20px" novalidate>
        <div class="alert error" id="login-err" role="alert" ${prev ? '' : 'hidden'}>${prev ? `${icon('alert')}<div>${esc(prev)}</div>` : ''}</div>
        <div class="field"><label for="lg-token">Token GitHub</label><div class="pw-wrap"><input class="input mono" id="lg-token" name="token" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="github_pat_… atau ghp_…" required><button type="button" class="btn ghost" data-act="togglePw" aria-label="Tampilkan token">${icon('eye')}</button></div>
          <p class="help">Token disimpan hanya di peramban ini, tidak dikirim ke mana pun selain GitHub.</p></div>
        <label class="check"><input type="checkbox" name="ingat" checked> <span>Ingat di perangkat ini (jangan centang di komputer umum)</span></label>
        <button class="btn" type="submit" style="width:100%">${icon('lock')}Masuk</button>
      </form>
      <details class="login-note" style="display:block">
        <summary style="cursor:pointer;font-weight:700">Belum punya token? Cara membuatnya</summary>
        <ol class="small" style="margin:8px 0 0 18px;display:grid;gap:6px">
          <li>Masuk ke akun GitHub Anda, lalu buka <a href="${GH_TOKEN_NEW_FINE}" target="_blank" rel="noopener">pembuatan token (fine-grained)</a>.</li>
          <li><em>Resource owner</em>: pilih <strong class="mono">${esc(ghCfg().owner)}</strong>. <em>Repository access</em>: <strong>Only select repositories</strong> → <span class="mono">${esc(ghCfg().repo)}</span>.</li>
          <li><em>Permissions</em> → <em>Repository permissions</em>: <strong>Contents: Read and write</strong> (admin tambahkan <strong>Administration: Read and write</strong> untuk mengelola pengguna).</li>
          <li>Pilih masa berlaku (mis. 1 tahun), klik <strong>Generate token</strong>, salin, lalu tempel di atas.</li>
        </ol>
        <p class="muted xs" style="margin-top:8px">Bila nama <span class="mono">${esc(ghCfg().owner)}</span> tidak muncul di pilihan <em>Resource owner</em> (repo milik akun pribadi orang lain), buat <a href="${GH_TOKEN_NEW_CLASSIC}" target="_blank" rel="noopener">token classic</a> dengan centang <strong>repo</strong>.</p>
      </details>
    </div>
  </main>`;
  const form = $('#login-form');
  $('#lg-token').focus();
  form.onsubmit = async e => {
    e.preventDefault();
    const err = $('#login-err'); err.hidden = true;
    const token = form.token.value.trim();
    if (!token) { err.innerHTML = `${icon('alert')}<div>Tempel token GitHub Anda.</div>`; err.hidden = false; return; }
    if (!/^(github_pat_|ghp_|gho_|ghu_)[A-Za-z0-9_]{20,}$/.test(token)) { err.innerHTML = `${icon('alert')}<div>Format token tidak dikenali. Token GitHub diawali <span class="mono">github_pat_</span> atau <span class="mono">ghp_</span>.</div>`; err.hidden = false; return; }
    const btn = $('button[type=submit]', form); btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Memeriksa…';
    try {
      await ghLogin(token);
      ghTokenSave(token, form.ingat.checked);
      state.me = gh.me; state.roles = GH_ROLES;
      await loadData();
      $('#app').innerHTML = '';
      render();
    } catch (ex) {
      gh.token = '';
      err.innerHTML = `${icon('alert')}<div>${esc(ex.message)}</div>`; err.hidden = false;
      btn.disabled = false; btn.innerHTML = `${icon('lock')}Masuk`;
      form.token.select();
    }
  };
}

function pageUsersGh() {
  if (!isAdmin()) return { title: 'Pengguna', html: emptyState('Halaman ini khusus admin.', '', 'lock') };
  const users = state.users?.users;
  const personal = state.users && !state.users.org;
  return {
    title: 'Pengguna',
    html: `<div class="page-head"><div><h1>Pengguna</h1><p class="lead">Yang bisa masuk adalah akun GitHub yang diundang ke repo data <a class="mono" href="${ghRepoUrl()}" target="_blank" rel="noopener">${esc(ghCfg().owner)}/${esc(ghCfg().repo)}</a>. Saat ada rotasi pegawai, undang pegawai baru dan hapus akses pegawai lama — data dan riwayatnya tetap utuh.</p></div><button type="button" class="btn" data-act="userNew">${icon('plus')}Undang pegawai</button></div>
    ${personal ? `<div class="alert info" style="margin-bottom:16px">${icon('info')}<div>Repo data dimiliki akun pribadi, sehingga setiap pegawai yang diundang otomatis berperan <strong>Editor</strong> (boleh mengubah data). Pilihan peran <em>Hanya lihat</em>/<em>Admin</em> berlaku bila repo dipindah ke <strong>GitHub Organization</strong> seksi.</div></div>` : ''}
    <div class="card">${!users ? loading() : users.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Akun GitHub</th><th>Peran</th><th>Status</th><th><span class="sr-only">Aksi</span></th></tr></thead><tbody>${users.map(u => `<tr><td><div class="row" style="flex-wrap:nowrap;gap:10px">${u.avatar ? `<img src="${esc(u.avatar)}&s=64" alt="" width="28" height="28" style="border-radius:50%">` : ''}<a class="mono" href="https://github.com/${esc(u.username)}" target="_blank" rel="noopener">${esc(u.username)}</a>${u.username === state.me.username ? ' <span class="badge">Anda</span>' : ''}</div></td><td>${esc(GH_ROLES[u.role] || u.role)}</td><td>${u.aktif ? '<span class="badge success">Aktif</span>' : '<span class="badge warning">Menunggu undangan diterima</span>'}</td><td class="actions">${u.username !== state.me.username ? `<button type="button" class="btn ghost icon sm" data-act="userEdit" data-id="${esc(u.username)}" aria-label="Ubah ${esc(u.username)}">${icon('edit')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState('Belum ada pengguna lain.')}</div>`
  };
}
function userFormGh(u) {
  const personal = !state.users?.org;
  formDialog({
    title: u ? `Akses ${u.username}` : 'Undang pegawai',
    fields: [
      ...(u ? [] : [{ name: 'username', label: 'Nama pengguna GitHub pegawai', required: true, help: 'Minta pegawai membuat akun di github.com (gratis) lalu sampaikan nama penggunanya. Undangan akan masuk ke email mereka dan harus diterima dulu.', autocomplete: 'off' }]),
      ...(personal ? [] : [{ name: 'role', label: 'Peran', type: 'select', options: ROLE_OPTS(), required: true }])
    ],
    values: u || { role: 'editor' },
    onSubmit: async v => {
      if (u) await api('PATCH', `/api/users/${encodeURIComponent(u.username)}`, { ...v, undangan: u.undangan });
      else await api('POST', '/api/users', v);
      state.users = null; render({ keepScroll: true }); toast(u ? 'Peran disimpan.' : 'Undangan dikirim. Pegawai perlu menerima undangan di GitHub, lalu membuat token untuk masuk.');
    },
    onDelete: u ? async () => { try { await api('DELETE', `/api/users/${encodeURIComponent(u.username)}`, { undangan: u.undangan }); state.users = null; render({ keepScroll: true }); toast('Akses dicabut.'); } catch (e) { toast(e.message, 'error'); throw e; } } : null,
    deleteLabel: u?.undangan ? 'Batalkan undangan' : 'Cabut akses'
  });
}
function pageAccountGh() {
  return {
    title: 'Akun saya',
    html: `<div class="page-head"><div><h1>Akun saya</h1><p class="lead">${esc(state.me.nama)} · <a class="mono" href="https://github.com/${esc(state.me.username)}" target="_blank" rel="noopener">${esc(state.me.username)}</a> · ${esc(GH_ROLES[state.me.role] || state.me.role)}</p></div><button type="button" class="btn secondary" data-act="logout">${icon('logout')}Keluar</button></div>
    <div class="card" style="max-width:640px"><h2>Token & keamanan</h2>
      <div class="stack small" style="margin-top:10px">
        <p>Anda masuk memakai token GitHub yang tersimpan di peramban ini. Klik <strong>Keluar</strong> untuk menghapusnya dari perangkat ini.</p>
        <p>Kata sandi dan verifikasi dua langkah diatur di akun GitHub Anda sendiri. Bila token bocor atau perangkat hilang, segera hapus token di <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">pengaturan token GitHub</a> lalu buat token baru.</p>
        <p class="muted">Token punya masa berlaku. Bila sudah kedaluwarsa, aplikasi akan meminta Anda masuk lagi dengan token baru.</p>
      </div></div>`
  };
}
