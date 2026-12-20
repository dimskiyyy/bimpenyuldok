/* Halaman khusus mode GitHub: masuk (nama pengguna dan kata sandi, atau token untuk pemilik),
   aktivasi login nama pengguna, dan perbarui kunci akses. */
'use strict';

const GH_TOKEN_NEW_FINE = 'https://github.com/settings/personal-access-tokens/new';

function tokenSteps() {
  const site = ghCfg().site;
  return `<ol class="small" style="margin:8px 0 0 18px;display:grid;gap:6px">
    <li>Buka <a href="${GH_TOKEN_NEW_FINE}" target="_blank" rel="noopener">pembuatan token GitHub (fine-grained)</a> dengan akun <strong class="mono">${esc(ghCfg().owner)}</strong>.</li>
    <li><em>Expiration</em>: pilih selama mungkin (mis. 1 tahun). <em>Repository access</em>: <strong>Only select repositories</strong> → <span class="mono">${esc(ghCfg().repo)}</span>${site ? ` dan <span class="mono">${esc(site.repo)}</span>` : ''}.</li>
    <li><em>Permissions</em> → <em>Repositories</em> → <strong>Contents: Read and write</strong>.</li>
    <li>Klik <strong>Generate token</strong>, salin, lalu tempel di sini.</li>
  </ol>`;
}

function renderLoginGh(app) {
  document.title = 'Masuk · Dasbor Bimpenyuldok';
  const prev = state.loginError; state.loginError = '';
  const modeToken = state.ui.loginToken;
  app.innerHTML = `
  <main class="login-wrap" id="main">
    <div class="login-card">
      <div class="login-brand">
        <div class="logo-mark">${icon('chart', 'lg')}</div>
        <div><div style="font-weight:700">Dasbor Bimpenyuldok</div><div class="muted xs">Seksi Bimbingan Penyuluhan dan Pengelolaan Dokumen</div></div>
      </div>
      <h1>Masuk</h1>
      <p class="muted small" style="margin-top:6px">${modeToken ? 'Khusus pemilik repositori: masuk dengan token GitHub untuk mengaktifkan atau memulihkan fitur masuk.' : 'Gunakan akun yang diberikan admin seksi.'}</p>
      <form class="form-grid" id="login-form" style="margin-top:20px" novalidate>
        <div class="alert error" id="login-err" role="alert" ${prev ? '' : 'hidden'}>${prev ? `${icon('alert')}<div>${esc(prev)}</div>` : ''}</div>
        ${modeToken ? `
        <div class="field"><label for="lg-token">Token GitHub</label><div class="pw-wrap"><input class="input mono" id="lg-token" name="token" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="github_pat_…" required><button type="button" class="btn ghost" data-act="togglePw" aria-label="Tampilkan token">${icon('eye')}</button></div></div>` : `
        <div class="field"><label for="lg-user">Nama pengguna</label><input class="input" id="lg-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
        <div class="field"><label for="lg-pw">Kata sandi</label><div class="pw-wrap"><input class="input" id="lg-pw" name="password" type="password" autocomplete="current-password" required><button type="button" class="btn ghost" data-act="togglePw" aria-label="Tampilkan kata sandi">${icon('eye')}</button></div></div>`}
        <div class="field" id="lg-renew" hidden><label for="lg-newtoken">Token GitHub baru</label><input class="input mono" id="lg-newtoken" name="tokenBaru" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…">
          <details class="help" style="margin-top:6px"><summary style="cursor:pointer">Cara membuat token</summary>${tokenSteps()}</details></div>
        <label class="check"><input type="checkbox" name="ingat" checked> <span>Tetap masuk di perangkat ini (jangan centang di komputer umum)</span></label>
        <button class="btn" type="submit" style="width:100%">${icon('lock')}Masuk</button>
      </form>
      <div class="login-note">${icon('info', 'sm')}<span>${modeToken ? `<a href="#" data-act="loginMode">Kembali ke masuk dengan nama pengguna</a>` : `Akses terbatas untuk pegawai. Lupa kata sandi? Hubungi admin untuk mengatur ulang. <a href="#" data-act="loginMode" class="muted">Masuk dengan token GitHub</a>`}</span></div>
    </div>
  </main>`;
  const form = $('#login-form');
  (form.username || form.token).focus();
  let kunciMati = false;
  form.onsubmit = async e => {
    e.preventDefault();
    const err = $('#login-err'); err.hidden = true;
    const show = m => { err.innerHTML = `${icon('alert')}<div>${esc(m)}</div>`; err.hidden = false; };
    const btn = $('button[type=submit]', form);
    const busy = on => { btn.disabled = on; btn.innerHTML = on ? '<span class="spinner" aria-hidden="true"></span>Memeriksa…' : `${icon('lock')}Masuk`; };
    try {
      if (modeToken) {
        const token = form.token.value.trim();
        if (!/^(github_pat_|ghp_|gho_|ghu_)[A-Za-z0-9_]{20,}$/.test(token)) return show('Format token tidak dikenali. Token GitHub diawali github_pat_ atau ghp_.');
        busy(true);
        await ghLogin(token);
        ghTokenSave(token, form.ingat.checked);
      } else {
        const username = form.username.value.trim(), password = form.password.value;
        if (!username || !password) return show('Isi nama pengguna dan kata sandi.');
        busy(true);
        if (kunciMati) {
          await ghLoginPassword(username, password).catch(x => { if (!x.kunciMati) throw x; });
          await ghGantiKunci(form.tokenBaru.value);
        } else await ghLoginPassword(username, password);
        ghSesiSave(form.ingat.checked);
      }
      state.me = gh.me; state.roles = GH_ROLES;
      await loadData();
      $('#app').innerHTML = '';
      render();
    } catch (ex) {
      if (ex.kunciMati) { kunciMati = true; $('#lg-renew').hidden = false; $('#lg-newtoken').focus(); }
      else if (!modeToken) { gh.token = ''; gh.K = null; }
      show(ex.message); busy(false);
      if (!ex.kunciMati) (form.password || form.token).select();
    }
  };
}

// Mode token (pemilik repo): aktifkan login nama pengguna dan kata sandi
function pageUsersGh() {
  if (!isAdmin()) return { title: 'Pengguna', html: emptyState('Halaman ini khusus admin.', '', 'lock') };
  return {
    title: 'Pengguna',
    html: `<div class="page-head"><div><h1>Pengguna</h1><p class="lead">Aktifkan fitur masuk dengan <strong>nama pengguna dan kata sandi</strong> agar pegawai tidak perlu akun atau token GitHub.</p></div></div>
    <div class="card" style="max-width:640px">
      <h2>Aktifkan masuk dengan nama pengguna</h2>
      <div class="stack small" style="margin-top:8px">
        <p>Token GitHub yang Anda pakai sekarang akan menjadi <strong>kunci akses dasbor</strong>. Kunci itu disimpan terenkripsi di situs dan hanya bisa dibuka dengan kata sandi akun yang terdaftar.</p>
        <p>Pastikan token ini punya izin <strong>Contents: Read and write</strong> untuk repositori <span class="mono">${esc(ghCfg().repo)}</span>${ghCfg().site ? ` <strong>dan</strong> <span class="mono">${esc(ghCfg().site.repo)}</span>` : ''}, serta masa berlaku panjang.</p>
      </div>
      <form class="form-grid" data-form="akunSetup" style="margin-top:16px" novalidate>
        <div class="alert error" role="alert" hidden></div>
        ${fieldHtml({ name: 'username', label: 'Nama pengguna admin', required: true, help: 'Huruf kecil, angka, titik, garis bawah, atau strip.', autocomplete: 'off' })}
        ${fieldHtml({ name: 'nama', label: 'Nama lengkap', required: true })}
        ${fieldHtml({ name: 'password', label: 'Kata sandi', type: 'password', required: true, help: 'Minimal 10 karakter, berisi huruf dan angka.', autocomplete: 'new-password' })}
        ${fieldHtml({ name: 'ulang', label: 'Ulangi kata sandi', type: 'password', required: true, autocomplete: 'new-password' })}
        <div><button class="btn" type="submit">${icon('lock')}Aktifkan</button></div>
      </form>
    </div>`
  };
}
function pageAccountGh() {
  return {
    title: 'Akun saya',
    html: `<div class="page-head"><div><h1>Akun saya</h1><p class="lead">Masuk dengan token GitHub · <span class="mono">${esc(state.me.username)}</span> · ${esc(GH_ROLES[state.me.role] || state.me.role)}</p></div><button type="button" class="btn secondary" data-act="logout">${icon('logout')}Keluar</button></div>
    <div class="card" style="max-width:640px"><p class="small">Anda masuk memakai token GitHub milik pemilik repositori. Untuk pemakaian sehari-hari, gunakan akun nama pengguna dan kata sandi (menu <a href="#/pengguna">Pengguna</a>).</p></div>`
  };
}
// Admin (mode sandi): perbarui kunci akses GitHub dashboard
function ghKunciCard() {
  return `<div class="card" style="max-width:640px;margin-top:16px"><h2>Kunci akses GitHub untuk dasbor</h2>
    <p class="muted small" style="margin-top:4px">Semua akun memakai satu token GitHub yang tersimpan terenkripsi. Bila token mendekati kedaluwarsa atau perlu diganti (mis. setelah pegawai keluar), buat token baru lalu tempel di sini. Setelah itu hapus token lama di GitHub.</p>
    <details style="margin-top:8px"><summary style="cursor:pointer" class="small">Cara membuat token</summary>${tokenSteps()}</details>
    <form class="form-grid" data-form="gantiKunci" style="margin-top:12px" novalidate>
      <div class="alert error" role="alert" hidden></div>
      <div class="field"><label for="kunci-baru">Token GitHub baru</label><input class="input mono" id="kunci-baru" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></div>
      <div><button class="btn secondary" type="submit">${icon('lock')}Perbarui kunci akses</button></div>
    </form></div>`;
}

if (GH_MODE) {
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act="loginMode"]'); if (!a) return;
    e.preventDefault(); state.ui.loginToken = !state.ui.loginToken; $('#app').innerHTML = ''; render();
  });
  document.addEventListener('submit', async e => {
    const form = e.target; const kind = form.dataset?.form;
    if (kind !== 'akunSetup' && kind !== 'gantiKunci') return;
    e.preventDefault(); e.stopImmediatePropagation();
    const err = $('.alert.error', form); err.hidden = true;
    const show = m => { err.innerHTML = `${icon('alert')}<div>${esc(m)}</div>`; err.hidden = false; };
    const btn = $('button[type=submit]', form); const label = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Menyimpan…';
    try {
      if (kind === 'akunSetup') {
        if (form.password.value !== form.ulang.value) throw new Error('Ulangan kata sandi tidak sama.');
        await api('POST', '/api/akun/setup', { username: form.username.value, nama: form.nama.value, password: form.password.value });
        state.me = gh.me; state.users = null;
        $('#app').innerHTML = ''; render();
        toast('Fitur masuk dengan nama pengguna sudah aktif. Mulai sekarang masuk dengan nama pengguna dan kata sandi; tambahkan akun pegawai di sini.');
      } else {
        await ghGantiKunci(form.token.value);
        form.reset(); toast('Kunci akses diperbarui. Hapus token lama di pengaturan GitHub.');
      }
    } catch (ex) { show(ex.message); }
    btn.disabled = false; btn.innerHTML = label;
  }, true);
}
