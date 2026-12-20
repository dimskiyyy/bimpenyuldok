/* Halaman: login, kerangka aplikasi, beranda, agenda, dokumen, arsip, riwayat, pengguna, akun. */
'use strict';

// =====================================================================
// Login
// =====================================================================
function renderLogin(app) {
  if (GH_MODE) return renderLoginGh(app);
  document.title = 'Masuk · Dashboard Bimpenyuldok';
  app.innerHTML = `
  <main class="login-wrap" id="main">
    <div class="login-card">
      <div class="login-brand">
        <div class="logo-mark">${icon('chart', 'lg')}</div>
        <div><div style="font-weight:700">Dashboard Bimpenyuldok</div><div class="muted xs">Seksi Bimbingan Penyuluhan dan Pengelolaan Dokumen</div></div>
      </div>
      <h1>Masuk</h1>
      <p class="muted small" style="margin-top:6px">Gunakan akun yang diberikan admin seksi.</p>
      <form class="form-grid" id="login-form" style="margin-top:20px" novalidate>
        <div class="alert error" id="login-err" role="alert" hidden></div>
        <div class="field"><label for="lg-user">Nama pengguna</label><input class="input" id="lg-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
        <div class="field"><label for="lg-pw">Kata sandi</label><div class="pw-wrap"><input class="input" id="lg-pw" name="password" type="password" autocomplete="current-password" required><button type="button" class="btn ghost" data-act="togglePw" aria-label="Tampilkan kata sandi">${icon('eye')}</button></div></div>
        <button class="btn" type="submit" style="width:100%">${icon('lock')}Masuk</button>
      </form>
      <div class="login-note">${icon('info', 'sm')}<span>Akses terbatas untuk pegawai. Lupa kata sandi? Hubungi admin untuk mengatur ulang.</span></div>
    </div>
  </main>`;
  const form = $('#login-form');
  $('#lg-user').focus();
  form.onsubmit = async e => {
    e.preventDefault();
    const err = $('#login-err'); err.hidden = true;
    const username = form.username.value.trim(), password = form.password.value;
    if (!username || !password) { err.innerHTML = `${icon('alert')}<div>Isi nama pengguna dan kata sandi.</div>`; err.hidden = false; return; }
    const btn = $('button[type=submit]', form); btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Memeriksa…';
    try {
      const r = await api('POST', '/api/login', { username, password });
      state.me = r.user;
      const me = await api('GET', '/api/me'); state.roles = me.roles;
      await loadData();
      $('#app').innerHTML = '';
      render();
    } catch (ex) {
      err.innerHTML = `${icon('alert')}<div>${esc(ex.message)}</div>`; err.hidden = false;
      btn.disabled = false; btn.innerHTML = `${icon('lock')}Masuk`;
      form.password.select();
    }
  };
}

// =====================================================================
// Kerangka (sidebar + topbar)
// =====================================================================
function shellHtml() {
  return `
  <div class="shell">
    <aside class="sidebar" id="sidebar" aria-label="Navigasi utama">
      <div class="sidebar-head"><div class="logo-mark">${icon('chart')}</div><div><div class="brand-title">Bimpenyuldok</div><div class="brand-sub">Kanwil DJP Jakarta Pusat</div></div></div>
      <div class="year-switch" id="year-switch" role="group" aria-label="Pilih tahun data"></div>
      <nav class="nav" id="nav"></nav>
      <div class="sidebar-foot">
        <span class="avatar" aria-hidden="true" id="me-init"></span>
        <div class="who"><a href="#/akun" id="me-name"></a><span id="me-role"></span></div>
        <button type="button" class="btn ghost icon sm" data-act="logout" aria-label="Keluar" title="Keluar">${icon('logout')}</button>
      </div>
    </aside>
    <div class="scrim" id="scrim" data-act="closeNav"></div>
    <header class="topbar"><button type="button" class="btn ghost icon menu-btn" data-act="openNav" aria-label="Buka menu" aria-controls="sidebar" aria-expanded="false">${icon('menu')}</button><span class="title"></span></header>
    <main class="main" id="main" tabindex="-1"></main>
  </div>`;
}
function renderNav() {
  const r = route();
  const cur = r.join('/');
  const is = (p, exact) => (exact ? cur === p : cur === p || cur.startsWith(p + '/'));
  const link = (href, label, ic, active, extra = '') => `<a href="#/${href}"${active ? ' aria-current="page"' : ''}>${icon(ic)}<span class="nav-label">${esc(label)}</span>${extra}</a>`;
  const y = curYear();
  const jobs = jobsY(y);
  $('#year-switch').innerHTML = yearList().map(t => `<button type="button" data-act="year" data-val="${t}" aria-pressed="${t === y}">${t}</button>`).join('') + (isAdmin() ? `<button type="button" class="ys-add" data-act="openYear" aria-label="Buka tahun baru" title="Buka tahun baru">${icon('plus', 'sm')}</button>` : '');
  const iku = jobs.filter(j => j.jenis === 'IKU'), rutin = jobs.filter(j => j.jenis !== 'IKU');
  const jobLink = j => link(`pekerjaan/${encodeURIComponent(j.id)}`, j.singkat || j.nama, j.tipe === 'pengemasan' ? 'package' : j.jenis === 'IKU' ? 'target' : 'briefcase', is(`pekerjaan/${j.id}`), j.jenis === 'IKU' ? `<span class="nav-code">${esc(j.kode)}</span>` : '');
  $('#nav').innerHTML = `
    <div>${link('', 'Beranda', 'home', cur === '')}${link('agenda', `Agenda ${y}`, 'calendar', is('agenda'))}${link('proyeksi', 'Pola & proyeksi agenda', 'trend', is('proyeksi'))}${link('dokumen', 'Dokumen & format surat', 'folder', is('dokumen'))}</div>
    ${iku.length ? `<div class="nav-group"><div class="nav-title">Pekerjaan IKU ${y}</div>${iku.map(jobLink).join('')}</div>` : ''}
    <div class="nav-group"><div class="nav-title">${iku.length ? 'Pekerjaan rutin' : `Pekerjaan ${y}`}</div>${rutin.map(jobLink).join('') || `<p class="muted xs" style="padding:4px 12px">Belum ada pekerjaan di tahun ${y}.</p>`}</div>
    <div class="nav-group"><div class="nav-title">Data</div>${link('arsip', 'Arsip Excel asli', 'grid', is('arsip'))}${link('teks', 'Dokumen teks', 'file', is('teks'))}${link('riwayat', 'Riwayat & tempat sampah', 'history', is('riwayat'))}${isAdmin() ? link('pengguna', 'Pengguna', 'users', is('pengguna')) : ''}</div>`;
  $('#me-init').textContent = initials(state.me.nama);
  $('#me-name').textContent = state.me.nama;
  $('#me-role').textContent = state.roles[state.me.role] || state.me.role;
}
function openNav() { $('#sidebar')?.classList.add('open'); $('#scrim')?.classList.add('show'); $('.menu-btn')?.setAttribute('aria-expanded', 'true'); $('#nav a[aria-current]')?.focus(); }
function closeNav() { $('#sidebar')?.classList.remove('open'); $('#scrim')?.classList.remove('show'); $('.menu-btn')?.setAttribute('aria-expanded', 'false'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sidebar.open')) closeNav(); });

// =====================================================================
// Beranda
// =====================================================================
function picChips(pic) { return (pic || []).map(p => `<span class="chip"><span class="avatar" aria-hidden="true">${esc(initials(p))}</span>${esc(p)}</span>`).join(' '); }
function statusBadge(cap, target) {
  if (!isNum(cap)) return '<span class="badge">Belum ada capaian</span>';
  if (!isNum(target)) return '<span class="badge accent">Tercatat</span>';
  return Number(cap) >= Number(target) ? `<span class="badge success">${icon('check', 'sm')}Mencapai target</span>` : `<span class="badge warning">${icon('alert', 'sm')}Di bawah target</span>`;
}
function progressBar(value, { max = 1, mark = null, tone = '', label = '' } = {}) {
  const scale = Math.max(max, Number(value) || 0, Number(mark) || 0) || 1;
  const w = Math.max(0, Math.min(100, (Number(value) || 0) / scale * 100));
  return `<div class="bar ${tone}" role="img" aria-label="${esc(label)}"><span style="width:${w}%"></span>${isNum(mark) ? `<i class="mark" style="left:calc(${Math.min(100, mark / scale * 100)}% - 1px)"></i>` : ''}</div>`;
}

function ikuCard(j) {
  const last = lastCapaian(j);
  const yr = annualTarget(j);
  let main = last ? fmtPct(last.capaian) : '—';
  let meta = last ? `Capaian ${esc(last.periode)} · target ${fmtPct(last.target)}` : 'Belum ada capaian tercatat';
  let extra = '';
  if (j.tipe === 'pengemasan') {
    const c = pengemasanCalc(j);
    extra = `<div class="kpi-meta">Realisasi terkini dari daftar kemasan: <strong>${fmtPct(c.realisasi)}</strong></div>`;
  }
  return `<a class="card card-link kpi-card" href="#/pekerjaan/${encodeURIComponent(j.id)}">
    <div class="kpi-top"><span class="code">${esc(j.kode)}</span>${statusBadge(last?.capaian, last?.target)}</div>
    <div class="kpi-name">${esc(j.nama)}</div>
    <div class="kpi-value" style="margin-top:8px">${main} <small>${last ? esc(last.periode) : ''}</small></div>
    <div style="margin-top:10px">${progressBar(last?.capaian, { max: Math.max(1, yr || 1), mark: last?.target, tone: isNum(last?.capaian) && last.capaian >= last.target ? 'success' : 'warning', label: `Capaian ${main}, target ${fmtPct(last?.target)}` })}</div>
    <div class="kpi-meta">${meta}${isNum(yr) ? ` · target tahunan ${fmtPct(yr)}` : ''}</div>${extra}
    <div class="row" style="margin-top:12px">${picChips(j.pic)}</div>
  </a>`;
}

function pageHome() {
  const d = state.data;
  const y = curYear();
  const jobs = jobsY(y), agAll = agendaY(y);
  const iku = jobs.filter(j => j.jenis === 'IKU');
  const rutin = jobs.filter(j => j.jenis !== 'IKU');
  const open = sortAgenda(agAll.filter(a => !['Selesai', 'Batal'].includes(a.status)));
  const agenda = (open.length ? open : sortAgenda(agAll).reverse()).slice(0, 7);
  const todos = jobs.flatMap(j => j.todos.filter(t => !t.selesai).map(t => ({ ...t, job: j })));
  const jam = new Date().getHours();
  const salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
  const imp = d.meta?.impor?.[y];
  const ringkas = !iku.length && agAll.length ? (() => {
    const st = s => agAll.filter(a => (a.status || 'Belum') === s).length;
    const kats = new Set(agAll.map(agendaKategori));
    return `<section aria-labelledby="h-sum"><div class="section-head"><h2 id="h-sum">Ringkasan kegiatan ${y}</h2><a class="btn secondary sm" href="#/proyeksi">Lihat pola & proyeksi ${icon('right', 'sm')}</a></div>
      <div class="grid kpi">${[['Kegiatan tercatat', agAll.length, 'agenda, narasumber, & kegiatan dari dokumen'], ['Selesai dilaksanakan', st('Selesai'), `${fmtPct(st('Selesai') / agAll.length)} dari seluruh kegiatan`], ['Ditunda / batal', st('Ditunda') + st('Batal'), 'reschedule atau tidak jadi'], ['Jenis kegiatan', kats.size, 'kategori berbeda']].map(([k, v, m]) => `<div class="card kpi-card"><div class="kpi-name">${k}</div><div class="kpi-value" style="margin-top:6px">${fmtNum(v)}</div><div class="kpi-meta">${m}</div></div>`).join('')}</div>
      <div class="card section"><div class="card-head"><div><h3>Kegiatan per bulan</h3><p class="muted small">Jumlah agenda bertanggal di tahun ${y}.</p></div></div>${monthChart([{ label: String(y), tone: 1, data: monthCounts(agAll) }])}</div>
    </section>`;
  })() : '';
  return {
    title: 'Beranda',
    html: `
    ${(() => {
      const head = `<div><h1>${salam}, ${esc(state.me.nama.split(' ')[0])}</h1><p class="lead">${esc(d.pengaturan?.subjudul || '')} — tahun ${y}. Data terakhir diperbarui ${esc(ago(d.diubahPada))}.</p></div>
      ${canEdit() ? `<div class="row"><button type="button" class="btn secondary" data-act="newJob">${icon('plus')}Pekerjaan baru</button></div>` : ''}`;
      return galeriHero(head) || `<div class="page-head">${head}</div>`;
    })()}
    ${iku.length ? `<section aria-labelledby="h-iku"><div class="section-head"><h2 id="h-iku">Capaian IKU ${y}</h2><span class="legend"><span><i style="background:var(--color-success)"></i>Capaian</span><span><i style="background:var(--color-primary);width:3px"></i>Target periode</span></span></div>
      <div class="grid kpi">${iku.map(ikuCard).join('')}</div>
    </section>` : ringkas}
    <div class="grid two section">
      <section class="card" aria-labelledby="h-agenda">
        <div class="card-head"><div><h2 id="h-agenda">${open.length ? 'Agenda berjalan' : 'Kegiatan terakhir'}</h2><p class="muted small">${open.length ? 'Agenda yang belum selesai' : `Semua agenda ${y} sudah selesai`}</p></div><a class="btn secondary sm" href="#/agenda">Semua agenda ${icon('right', 'sm')}</a></div>
        ${agenda.length ? `<ul class="list">${agenda.map(a => `<li>${icon('calendar')}<div class="li-main"><div class="li-title">${esc(a.nama.split('\n')[0])}</div><div class="muted small">${esc(agendaWhen(a))}${a.pic ? ` · ${esc(a.pic.split('\n').join(', '))}` : ''}</div></div>${agendaStatusBadge(a.status)}</li>`).join('')}</ul>` : emptyState(`Belum ada agenda tahun ${y}.`)}
      </section>
      <section class="card" aria-labelledby="h-todo">
        <div class="card-head"><div><h2 id="h-todo">Tugas terbuka</h2><p class="muted small">${todos.length} tugas belum selesai</p></div></div>
        ${todos.length ? `<ul class="list">${todos.slice(0, 8).map(t => `<li>${icon('flow')}<div class="li-main"><a class="li-title" href="#/pekerjaan/${encodeURIComponent(t.job.id)}/tugas" style="color:inherit;text-decoration:none;font-weight:400">${esc(t.teks)}</a><div class="muted xs">${esc(t.job.singkat || t.job.nama)}${t.tenggat ? ` · tenggat ${fmtDate(t.tenggat)}` : ''}</div></div></li>`).join('')}</ul>${todos.length > 8 ? `<p class="muted small" style="margin-top:8px">+${todos.length - 8} tugas lainnya di halaman masing-masing pekerjaan.</p>` : ''}` : emptyState('Tidak ada tugas terbuka.')}
      </section>
    </div>
    <section class="section" aria-labelledby="h-rutin"><div class="section-head"><h2 id="h-rutin">${iku.length ? 'Pekerjaan rutin' : `Pekerjaan ${y}`}</h2></div>
      ${rutin.length ? `<div class="grid three">${rutin.map(j => {
        const done = j.workflow.filter(w => w.status === 'selesai').length;
        return `<a class="card card-link" href="#/pekerjaan/${encodeURIComponent(j.id)}"><div class="row between"><span class="code">${esc(j.kode)}</span><span class="muted xs">${j.workflow.length} langkah${done ? ` · ${done} selesai` : ''}</span></div><h3 style="margin-top:10px">${esc(j.nama)}</h3><p class="muted small" style="margin-top:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(j.ringkasan)}</p><div class="row" style="margin-top:12px">${picChips(j.pic)}</div></a>`;
      }).join('')}</div>` : emptyState(`Belum ada pekerjaan di tahun ${y}.`, canEdit() ? `<button type="button" class="btn secondary" data-act="newJob">${icon('plus')}Pekerjaan baru</button>` : '')}
    </section>
    <p class="muted xs section">${imp ? `Sumber ${y}: ${imp.file.length} file Excel di folder ${esc(imp.folder)} + tanggal kegiatan dari dokumen (diimpor ${fmtDateTime(imp.pada)}).` : y === 2026 ? `Sumber awal: ${(d.meta?.sumber || []).map(s => esc(s.split('/').pop())).join(' · ')} (diimpor ${fmtDateTime(d.meta?.diimporPada)}).` : ''} Isi asli Excel tersimpan utuh di menu <a href="#/arsip">Arsip Excel asli</a>.</p>`
  };
}

// =====================================================================
// Agenda
// =====================================================================
const AGENDA_STATUS = ['Belum', 'Proses', 'Selesai', 'Ditunda', 'Batal'];
function agendaStatusBadge(s) { return `<span class="badge ${s === 'Selesai' ? 'success' : s === 'Proses' ? 'accent' : s === 'Ditunda' ? 'warning' : s === 'Batal' ? 'danger' : ''}">${esc(s || 'Belum')}</span>`; }
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const sortAgenda = list => [...list].sort((a, b) => (a.tanggal || '9999').localeCompare(b.tanggal || '9999') || (Number(a.no) || 0) - (Number(b.no) || 0));
function agendaWhen(a) {
  if (a.tanggal) return `${fmtDate(a.tanggal)}${a.tanggalAkhir && a.tanggalAkhir !== a.tanggal ? ` – ${fmtDate(a.tanggalAkhir)}` : ''}${a.waktu ? ` · ${a.waktu.split('\n')[0]}` : ''}`;
  return (a.rencana || a.periode || '').replace(/\n/g, ' · ');
}
function pageAgenda() {
  const y = curYear();
  const all = agendaY(y);
  const f = state.ui.filter.agenda || 'Semua';
  const kats = [...new Set(all.map(agendaKategori))].sort((a, b) => a.localeCompare(b, 'id'));
  let k = state.ui.filter.agendaKat || '';
  if (k && !kats.includes(k)) k = '';
  const q = (state.ui.search.agenda || '').toLowerCase();
  const base = all.filter(a => !k || agendaKategori(a) === k);
  const rows = sortAgenda(base.filter(a => (f === 'Semua' || (a.status || 'Belum') === f) && (!q || [a.nama, a.periode, a.rencana, a.pic, a.catatan, a.tempat, a.kategori].join(' ').toLowerCase().includes(q))));
  const jobName = id => findJob(id)?.singkat || '';
  let lastMonth = null;
  const monthRow = a => {
    const m = a.tanggal ? a.tanggal.slice(0, 7) : 'x';
    if (m === lastMonth) return '';
    lastMonth = m;
    const n = rows.filter(r => (r.tanggal ? r.tanggal.slice(0, 7) : 'x') === m).length;
    return `<tr class="group-row"><th colspan="7" scope="colgroup">${m === 'x' ? 'Tanpa tanggal pasti' : `${BULAN_ID[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`} <span class="muted">· ${n} kegiatan</span></th></tr>`;
  };
  const anyDate = rows.some(r => r.tanggal);
  return {
    title: `Agenda ${y}`,
    html: `
    <div class="page-head"><div><h1>Agenda kegiatan ${y}</h1><p class="lead">${all.length} kegiatan tercatat${y === 2026 ? ' (rencana triwulan III dan IV)' : ''}. Urut berdasarkan tanggal; tautkan agenda ke pekerjaan agar mudah ditelusuri. Pola antar-tahun ada di <a href="#/proyeksi">Pola & proyeksi agenda</a>.</p></div>
      ${canEdit() ? `<div class="row"><button type="button" class="btn secondary" data-act="agendaPast">${icon('restore')}Kegiatan yang pernah ada</button><button type="button" class="btn" data-act="agendaNew">${icon('plus')}Tambah agenda</button></div>` : ''}</div>
    ${all.some(isProjected) ? `<div class="alert info" style="margin-bottom:16px">${icon('info')}<div>${all.filter(isProjected).length} agenda bertanda <strong>Usulan</strong> berasal dari proyeksi pola tahun sebelumnya. Saat kegiatannya pasti, tekan <strong>Konfirmasi</strong> lalu isi tanggal yang sebenarnya. Kegiatan berulang yang belum ada usulannya: pakai <strong>Kegiatan yang pernah ada</strong>.</div></div>` : ''}
    <div class="card">
      <div class="table-tools">
        <div class="filters" role="group" aria-label="Saring status">${['Semua', ...AGENDA_STATUS].map(s => { const n = s === 'Semua' ? base.length : base.filter(a => (a.status || 'Belum') === s).length; return n || s === 'Semua' || s === f ? `<button type="button" class="filter-chip" data-act="filter" data-key="agenda" data-val="${s}" aria-pressed="${s === f}">${s} <span class="muted">(${n})</span></button>` : ''; }).join('')}</div>
        <div class="row" style="flex-wrap:wrap">
          ${kats.length > 1 ? `<label class="sr-only" for="ag-kat">Saring jenis kegiatan</label><select class="input" id="ag-kat" style="width:auto;min-height:40px" data-change="agendaKat"><option value="">Semua jenis kegiatan</option>${kats.map(x => `<option${x === k ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}
          <label class="search"><span class="sr-only">Cari agenda</span>${icon('search')}<input class="input" type="search" placeholder="Cari kegiatan, tempat, PIC…" value="${esc(state.ui.search.agenda || '')}" data-search="agenda"></label>
        </div>
      </div>
      <p class="muted small" aria-live="polite" style="margin-bottom:8px">${rows.length} kegiatan ditampilkan</p>
      ${rows.length ? `<div class="table-wrap"><table class="data agenda-table"><thead><tr><th>No</th><th>Kegiatan</th><th>Waktu pelaksanaan</th><th>PIC / petugas</th><th>Pekerjaan</th><th>Status</th><th><span class="sr-only">Aksi</span></th></tr></thead><tbody>
        ${rows.map(a => `${anyDate ? monthRow(a) : ''}<tr><td class="num">${esc(a.no ?? '')}</td><td><div style="font-weight:700" class="pre">${esc(a.nama)}</div>${a.tempat ? `<div class="muted xs" style="margin-top:2px">${icon('pin', 'sm')} ${esc(a.tempat.split('\n').join(', '))}</div>` : ''}<div class="row" style="margin-top:4px;gap:6px"><span class="badge">${esc(agendaKategori(a))}</span>${isProjected(a) ? '<span class="badge warning">Usulan</span>' : ''}</div>${a.catatan ? `<details class="muted xs" style="margin-top:4px"><summary>Catatan</summary><div class="pre">${esc(a.catatan)}</div></details>` : ''}</td><td>${a.tanggal ? `<div style="white-space:nowrap">${esc(agendaWhen(a))}</div>` : ''}${a.rencana && !a.tanggal ? `<div class="pre">${esc(a.rencana)}</div>` : ''}${a.periode ? `<div class="muted xs">${esc(a.periode)}</div>` : ''}</td><td class="pre small">${esc(a.pic)}</td><td>${a.jobId && findJob(a.jobId) ? `<a href="#/pekerjaan/${encodeURIComponent(a.jobId)}">${esc(jobName(a.jobId))}</a>` : '<span class="muted">—</span>'}</td>
          <td>${canEdit() ? `<label class="sr-only" for="st-${a.id}">Status ${esc(a.nama)}</label><select class="input" id="st-${a.id}" style="min-height:36px;padding:4px 8px;width:auto" data-change="agendaStatus" data-id="${a.id}">${AGENDA_STATUS.map(s => `<option${s === (a.status || 'Belum') ? ' selected' : ''}>${s}</option>`).join('')}</select>` : agendaStatusBadge(a.status)}</td>
          <td class="actions">${canEdit() ? `${isProjected(a) ? `<button type="button" class="btn secondary sm" data-act="agendaConfirm" data-id="${a.id}">${icon('check', 'sm')}Konfirmasi</button>` : ''}<button type="button" class="btn ghost icon sm" data-act="agendaEdit" data-id="${a.id}" aria-label="Ubah agenda ${esc(a.nama)}">${icon('edit')}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : emptyState('Tidak ada agenda yang cocok dengan saringan.')}
    </div>`
  };
}
function agendaForm(a, prefill = null) {
  const y = a ? yearOf(a) : Number(prefill?.tahun) || curYear();
  const usulan = !a ? sortAgenda(state.data.agenda.filter(x => yearOf(x) === y && isProjected(x))) : [];
  const usulanCocok = prefill ? usulan.find(x => agendaKategori(x) === prefill.kategori) : null;
  const years = [...new Set([...yearList(), new Date().getFullYear(), new Date().getFullYear() + 1, y])].sort().map(t => ({ value: String(t), label: String(t) }));
  const jobs = state.data.jobs.filter(j => yearOf(j) === y || !jobsY(y).length).map(j => ({ value: j.id, label: `${yearOf(j)} · ${j.kode} · ${j.nama}` }));
  formDialog({
    title: a ? 'Ubah agenda' : 'Tambah agenda',
    fields: [
      { name: 'nama', label: 'Nama kegiatan', type: 'textarea', rows: 3, required: true },
      { name: 'tahun', label: 'Tahun', type: 'select', options: years, required: true },
      { name: 'tanggal', label: 'Tanggal mulai (bila sudah pasti)', type: 'date' },
      { name: 'tanggalAkhir', label: 'Tanggal selesai (bila lebih dari 1 hari)', type: 'date' },
      { name: 'waktu', label: 'Waktu', placeholder: 'mis. 09.00 – 12.00 WIB' },
      { name: 'rencana', label: 'Rencana pelaksanaan (bila tanggal belum pasti)', placeholder: `mis. Minggu ke-3 Agustus ${y}` },
      { name: 'periode', label: 'Periode', placeholder: 'mis. Triwulan III' },
      { name: 'tempat', label: 'Tempat' },
      { name: 'pic', label: 'PIC / petugas', type: 'textarea', rows: 2 },
      { name: 'kategori', label: 'Jenis kegiatan', type: 'select', options: KATEGORI_AGENDA.map(x => x[1]), help: 'Dipakai untuk analisis pola & proyeksi. Kosongkan agar ditebak dari nama kegiatan.' },
      { name: 'jobId', label: 'Terkait pekerjaan', type: 'select', options: jobs },
      { name: 'status', label: 'Status', type: 'select', options: AGENDA_STATUS, required: true },
      { name: 'catatan', label: 'Catatan', type: 'textarea', rows: 3 },
      ...(a && isProjected(a) ? [{ name: 'pasti', label: 'Kegiatan ini sudah pasti (hapus tanda usulan/proyeksi)', type: 'checkbox' }] : []),
      ...(usulan.length ? [{ name: 'ganti', label: 'Menggantikan usulan proyeksi (opsional)', type: 'select', options: usulan.map(x => ({ value: x.id, label: `${x.nama.split('\n')[0]} · ${agendaWhen(x)}` })), help: 'Bila kegiatan ini adalah usulan proyeksi yang kini terlaksana, pilih usulannya agar tidak tercatat dua kali.' }] : [])
    ],
    values: a ? { ...a, tahun: String(y), pasti: isProjected(a) && state.ui.confirmAgenda === a.id } : { status: 'Belum', ...(prefill || {}), tahun: String(y), ganti: usulanCocok?.id || '' },
    onSubmit: v => {
      const { pasti, ganti, ...body } = v;
      body.tahun = Number(body.tahun);
      if (pasti) body.catatan = String(body.catatan || '').replace(PROJ_MARK, '').replace(/^\s+/, '');
      const target = a ? a.id : ganti;
      if (target && !a) { const old = state.data.agenda.find(x => x.id === ganti); body.catatan = [body.catatan, old?.catatan ? `Sebelumnya usulan: ${old.catatan.replace(PROJ_MARK, '').trim()}` : ''].filter(Boolean).join('\n'); }
      state.ui.confirmAgenda = null;
      return act(() => (target ? api('PATCH', `/api/agenda/${target}`, body) : api('POST', '/api/agenda', body)), a || ganti ? 'Agenda disimpan.' : 'Agenda ditambahkan.');
    },
    onDelete: a ? () => act(() => api('DELETE', `/api/agenda/${a.id}`), 'Agenda dipindahkan ke tempat sampah.') : null,
    deleteLabel: 'Hapus agenda'
  });
}

// =====================================================================
// Dokumen
// =====================================================================
const EXT_INLINE = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'txt'];
function fileRow(f) {
  return `<div class="file-row"><div class="file-ico ${esc(f.ext)}" aria-hidden="true">${esc(f.ext || 'file')}</div><div class="file-main"><div class="name">${esc(f.nama)}</div><div class="muted xs">${esc(fmtSize(f.ukuran))} · diubah ${esc(fmtDate(f.diubah))}</div></div>
    <div class="row" style="flex-wrap:nowrap">${EXT_INLINE.includes(f.ext) ? `<a class="btn ghost icon sm" href="${fileUrl(f.path, false, f.tahun)}" target="_blank" rel="noopener" aria-label="Buka ${esc(f.nama)}" title="Buka">${icon('external')}</a>` : ''}<a class="btn secondary icon sm" href="${fileUrl(f.path, true, f.tahun)}" aria-label="Unduh ${esc(f.nama)}" title="Unduh">${icon('download')}</a></div></div>`;
}
function pageDocs() {
  if (!state.files) return { title: 'Dokumen', html: `<div class="page-head"><div><h1>Dokumen & format surat</h1></div></div>${driveCard(curYear())}${loading()}` };
  const y = curYear();
  const files = state.files.filter(x => yearOf(x) === y);
  const top = [...new Set(files.map(f => f.folder.split('/')[0] || '(folder utama)'))];
  let f = state.ui.filter.docs || 'Semua';
  if (!['Semua', ...top].includes(f)) f = 'Semua';
  const q = (state.ui.search.docs || '').toLowerCase();
  const list = files.filter(x => (f === 'Semua' || (x.folder.split('/')[0] || '(folder utama)') === f) && (!q || x.path.toLowerCase().includes(q)));
  const groups = {};
  for (const x of list) (groups[x.folder || '(folder utama)'] ||= []).push(x);
  return {
    title: 'Dokumen',
    html: `
    <div class="page-head"><div><h1>Dokumen & format surat</h1><p class="lead">${files.length ? `${files.length} file dari folder ${y}${GH_MODE ? '' : ' di laptop server'}, ditambah` : 'Dokumen tahun ini disimpan sebagai'} tautan Google Drive di bawah. Ganti tahun di menu samping untuk melihat dokumen tahun lain.</p></div></div>
    ${driveCard(y)}
    ${!files.length ? '' : `<div class="card">
      <div class="table-tools">
        <div class="filters" role="group" aria-label="Saring folder">${['Semua', ...top].map(s => `<button type="button" class="filter-chip" data-act="filter" data-key="docs" data-val="${esc(s)}" aria-pressed="${s === f}">${esc(s)}</button>`).join('')}</div>
        <label class="search"><span class="sr-only">Cari dokumen</span>${icon('search')}<input class="input" type="search" placeholder="Cari nama file…" value="${esc(state.ui.search.docs || '')}" data-search="docs"></label>
      </div>
      <p class="muted small" aria-live="polite">${list.length} file ditemukan</p>
      ${Object.entries(groups).map(([folder, files]) => `<div class="folder-title">${icon('folder')}<span>${esc(folder)}</span><span class="muted xs">(${files.length})</span></div>${files.map(fileRow).join('')}`).join('') || emptyState('Tidak ada file yang cocok.')}
    </div>`}`
  };
}

// =====================================================================
// Arsip Excel asli
// =====================================================================
function pageArchive(wiS, siS) {
  const head = `<div class="page-head"><div><h1>Arsip Excel asli</h1><p class="lead">Salinan utuh setiap sel, rumus, dan gambar dari file Excel saat diimpor. Halaman ini hanya-baca, sebagai jaminan tidak ada catatan yang hilang. Data yang dipakai sehari-hari ada di halaman tiap pekerjaan.</p></div></div>`;
  if (!state.archive) return { title: 'Arsip Excel', html: head + loading() };
  const y = curYear();
  const mine = state.archive.filter(w => yearOf(w) === y);
  if (!mine.length) return { title: 'Arsip Excel', html: head + emptyState(`Belum ada file Excel yang diimpor untuk tahun ${y}.`) };
  let wi = wiS === undefined ? mine[0].index : Number(wiS);
  if (yearOf(state.archive[wi]) !== y) wi = mine[0].index;
  const si = Number(siS || 0);
  const wb = state.archive[wi];
  if (!wb) return { title: 'Arsip Excel', html: head + emptyState('File tidak ditemukan.') };
  const sheetMeta = wb.sheets[si];
  const sh = state.sheet[`${wi}/${si}`];
  return {
    title: 'Arsip Excel',
    html: `${head}
    <div class="filters" role="group" aria-label="Pilih file" style="margin-bottom:12px">${mine.map(w => `<a class="filter-chip" style="text-decoration:none;display:inline-flex;align-items:center" href="#/arsip/${w.index}/0" aria-pressed="${w.index === wi}">${icon('table', 'sm')}&nbsp;${esc(w.file.split('/').pop().replace(/\.xlsx$/i, ''))}</a>`).join('')}</div>
    <div class="card">
      <div class="card-head"><div><h2>${esc(wb.file.split('/').pop())}</h2><p class="muted small">Diimpor ${fmtDateTime(wb.importedAt)} · ${wb.sheets.length} sheet</p></div><a class="btn secondary sm" href="${fileUrl(wb.file, true, wb.tahun)}">${icon('download')}Unduh file Excel asli</a></div>
      <div class="tabs" role="group" aria-label="Sheet" style="margin-bottom:16px">${wb.sheets.map((s, i) => `<a class="tab" href="#/arsip/${wi}/${i}"${i === si ? ' aria-current="page"' : ''}>${esc(s.name)} <span class="count">${s.jumlahSel}</span></a>`).join('')}</div>
      ${sh ? excelGrid(sh) : sheetMeta?.jumlahSel === 0 ? emptyState('Sheet ini kosong di Excel.') : loading()}
      ${sheetMeta?.gambar?.length ? `<h3 style="margin-top:20px">Gambar di sheet ini</h3><div class="gallery" style="margin-top:10px">${sheetMeta.gambar.map(g => `<button type="button" class="thumb" data-act="lightbox" data-src="${attUrl(g.file)}" data-cap="Gambar di sel ${esc(g.from)}–${esc(g.to)}"><img src="${attUrl(g.file)}" alt="Gambar di sel ${esc(g.from)} sampai ${esc(g.to)}" loading="lazy"><div class="cap">Sel ${esc(g.from)} – ${esc(g.to)}</div></button>`).join('')}</div>` : ''}
    </div>`
  };
}
// =====================================================================
// Dokumen teks (hasil konversi folder tahunan; hanya-baca)
// =====================================================================
const TEKS_TAHUN = [2026, 2025];
const teksYear = v => { const n = Number(v); return TEKS_TAHUN.includes(n) ? n : TEKS_TAHUN[0]; };
const teksJenis = x => {
  const e = (x.sumber.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
  const nama = { pdf: 'PDF', docx: 'Word', doc: 'Word', xlsx: 'Excel' }[e] || e.toUpperCase();
  return x.sheet ? `${nama} · ${x.sheet}` : nama;
};
function pageTeks(tahunS, fileS) {
  const y = teksYear(tahunS);
  const head = `<div class="page-head"><div><h1>Dokumen teks</h1><p class="lead">Isi dokumen Excel, Word, dan PDF dari folder tahunan, sudah diubah menjadi teks agar bisa dicari dan disalin. Hanya-baca. Berkas asli tetap di OneDrive.</p></div></div>`;
  const pilih = `<div class="filters" role="group" aria-label="Pilih tahun" style="margin-bottom:12px">${TEKS_TAHUN.map(t => `<a class="filter-chip" style="text-decoration:none;display:inline-flex;align-items:center" href="#/teks/${t}" aria-pressed="${t === y}">${icon('folder', 'sm')}&nbsp;${t}</a>`).join('')}</div>`;
  if (!GH_MODE) return { title: 'Dokumen teks', html: head + pilih + emptyState('Dokumen teks hanya tersedia di versi GitHub (repo data privat).') };
  const idx = state.teksIdx[y];
  if (idx === undefined || idx === null) return { title: 'Dokumen teks', html: head + pilih + loading() };
  if (idx.galat) return { title: 'Dokumen teks', html: head + pilih + emptyState(esc(idx.galat)) };
  if (fileS) return { title: 'Dokumen teks', html: head + pilih + teksViewer(y, idx, fileS) };
  const cari = state.ui.search.teks || '';
  const q = cari.trim().toLowerCase();
  const list = idx.filter(x => !q || x.sumber.toLowerCase().includes(q));
  const baris = list.slice(0, 500).map(x => {
    const folder = x.sumber.split('/').slice(0, -1).join(' / ') || '(tingkat atas)';
    return `<tr><td><div>${esc(x.sumber.split('/').pop())}</div><div class="muted xs">${esc(folder)}</div></td><td>${esc(teksJenis(x))}</td><td><a class="btn ghost sm" href="#/teks/${y}/${encodeURIComponent(x.keluaran)}">${icon('eye', 'sm')}Buka</a></td></tr>`;
  }).join('');
  return {
    title: 'Dokumen teks',
    html: head + pilih + `
    <div class="table-tools">
      <p class="muted small" aria-live="polite">${list.length} dari ${idx.length} dokumen</p>
      <label class="search"><span class="sr-only">Cari dokumen teks</span>${icon('search')}<input class="input" type="search" placeholder="Cari nama dokumen…" value="${esc(cari)}" data-search="teks"></label>
    </div>
    <div class="table-wrap"><table class="data"><thead><tr><th scope="col">Dokumen asli</th><th scope="col">Jenis</th><th scope="col"><span class="sr-only">Aksi</span></th></tr></thead>
    <tbody>${baris || `<tr><td colspan="3">${emptyState('Tidak ada dokumen yang cocok.')}</td></tr>`}</tbody></table></div>
    ${list.length > 500 ? '<p class="muted small" style="margin-top:8px">Menampilkan 500 pertama. Persempit pencarian.</p>' : ''}`
  };
}
function teksViewer(y, idx, file) {
  const meta = idx.find(x => x.keluaran === file);
  const judul = meta ? meta.sumber.split('/').pop() : file;
  const f = state.teksFile[`${y}/${file}`];
  let isi;
  if (f === undefined || f === null) isi = loading();
  else if (f.galat) isi = emptyState(esc(f.galat), '', 'alert');
  else if (file.endsWith('.csv')) isi = teksTabel(f.teks);
  else isi = `<pre class="pre" style="max-height:70vh;overflow:auto;font-size:13px">${esc(f.teks)}</pre>`;
  return `<div class="card"><div class="card-head"><div><h2>${esc(judul)}</h2><p class="muted small">${meta ? esc(meta.sumber) : ''}</p></div><a class="btn secondary sm" href="#/teks/${y}">${icon('left', 'sm')}Kembali ke daftar</a></div>${isi}</div>`;
}
// CSV sederhana (menangani tanda kutip); hanya baris pertama yang ditampilkan agar ringan
function parseCsv(t, limit) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length && rows.length < limit; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (rows.length < limit && (f || row.length)) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim()));
}
function teksTabel(t) {
  const semua = parseCsv(t, 301);
  if (!semua.length) return emptyState('Sheet ini kosong.');
  const rows = semua.slice(0, 300);
  return `<div class="table-wrap"><table class="data"><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="muted small" style="margin-top:8px">${semua.length > 300 ? '300 baris pertama ditampilkan.' : `${rows.length} baris.`}</p>`;
}

function colNum(c) { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
function colName(n) { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
function excelGrid(sh) {
  const cells = sh.cells;
  let maxR = 0, maxC = 0;
  for (const ref of Object.keys(cells)) { const m = ref.match(/^([A-Z]+)(\d+)$/); maxR = Math.max(maxR, +m[2]); maxC = Math.max(maxC, colNum(m[1])); }
  if (!maxR) return emptyState('Sheet ini kosong di Excel.');
  const span = {}, covered = new Set();
  for (const m of sh.merges || []) {
    const [a, b] = m.split(':'); const ma = a.match(/^([A-Z]+)(\d+)$/), mb = b.match(/^([A-Z]+)(\d+)$/);
    const c1 = colNum(ma[1]), r1 = +ma[2], c2 = Math.min(colNum(mb[1]), maxC), r2 = Math.min(+mb[2], maxR);
    span[`${c1},${r1}`] = { cs: c2 - c1 + 1, rs: r2 - r1 + 1 };
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) covered.add(`${c},${r}`);
  }
  let html = `<div class="xl-wrap"><table class="xl"><thead><tr><th class="rh"></th>${Array.from({ length: maxC }, (_, i) => `<th>${colName(i + 1)}</th>`).join('')}</tr></thead><tbody>`;
  for (let r = 1; r <= maxR; r++) {
    html += `<tr><th class="rh">${r}</th>`;
    for (let c = 1; c <= maxC; c++) {
      if (covered.has(`${c},${r}`)) continue;
      const cell = cells[`${colName(c)}${r}`];
      const sp = span[`${c},${r}`];
      const attrs = sp ? `${sp.cs > 1 ? ` colspan="${sp.cs}"` : ''}${sp.rs > 1 ? ` rowspan="${sp.rs}"` : ''}` : '';
      if (!cell) { html += `<td${attrs}></td>`; continue; }
      const v = cell.t === 'd' ? cell.date : cell.t === 'n' ? fmtNum(cell.v, 6) : String(cell.v);
      html += `<td${attrs} class="${cell.f ? 'f' : ''} ${cell.t === 'n' ? 'n' : ''}"${cell.f ? ` title="Rumus: =${esc(cell.f)}"` : ''}>${esc(v)}</td>`;
    }
    html += '</tr>';
  }
  return `${html}</tbody></table></div><p class="muted xs" style="margin-top:8px">Sel berlatar biru berisi rumus — arahkan kursor/ketuk lama untuk melihat rumusnya.</p>`;
}

// =====================================================================
// Riwayat & tempat sampah
// =====================================================================
function targetLabel(t) {
  return String(t || '').split('/').map(p => findJob(p)?.singkat || state.data.jobs.flatMap(j => j.tables).find(x => x.id === p)?.judul?.slice(0, 40) || state.data.agenda.find(x => x.id === p)?.nama?.slice(0, 60) || (state.data.pengaturan?.drive || []).find(x => x.id === p)?.judul || p).join(' › ');
}
function pageHistory(tab) {
  const tabs = [['aktivitas', 'Aktivitas', 'history'], ['sampah', 'Tempat sampah', 'trash'], ['cadangan', 'Cadangan data', 'download']];
  let body = '';
  if (tab === 'aktivitas') {
    body = !state.audit ? loading() : state.audit.length ? `<ul class="list">${state.audit.map(a => `<li>${icon(/hapus/.test(a.aksi) ? 'trash' : /tambah|unggah/.test(a.aksi) ? 'plus' : /masuk|keluar/.test(a.aksi) ? 'lock' : 'edit')}<div class="li-main"><div><strong>${esc(a.nama || a.oleh)}</strong> ${esc(a.aksi)} <span class="muted">${esc(targetLabel(a.target))}</span></div>${a.detail?.sebelum ? `<div class="xs muted" style="margin-top:2px">${Object.keys(a.detail.sesudah || {}).map(k => `${esc(k)}: <s>${esc(a.detail.sebelum[k] ?? '—')}</s> → ${esc(a.detail.sesudah[k] ?? '—')}`).join(' · ')}</div>` : ''}<div class="xs muted">${fmtDateTime(a.waktu)}${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">lihat perubahan</a>` : ''}</div></div></li>`).join('')}</ul>` : emptyState('Belum ada aktivitas.');
  } else if (tab === 'sampah') {
    body = !state.trash ? loading() : state.trash.length ? `<p class="muted small" style="margin-bottom:8px">Data yang dihapus disimpan di sini dan bisa dipulihkan kapan saja. Tidak ada penghapusan permanen dari aplikasi.</p><ul class="list">${state.trash.map(t => `<li>${icon('trash')}<div class="li-main"><div class="li-title">${esc(t.judul)}</div><div class="xs muted"><span class="badge">${esc(t.jenis)}</span> dihapus ${fmtDateTime(t.dihapus)} oleh ${esc(t.oleh)}${t.induk?.jobId ? ` · dari ${esc(findJob(t.induk.jobId)?.singkat || t.induk.jobId)}` : ''}</div></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="restore" data-id="${t.id}">${icon('restore', 'sm')}Pulihkan</button>` : ''}</li>`).join('')}</ul>` : emptyState('Tempat sampah kosong.');
  } else if (GH_MODE) {
    body = `<div class="stack"><p>Semua data disimpan di repo GitHub privat <a href="${ghRepoUrl()}" target="_blank" rel="noopener" class="mono">${esc(ghCfg().owner)}/${esc(ghCfg().repo)}</a>. Setiap perubahan tersimpan sebagai satu <em>commit</em>, jadi setiap versi lama tetap ada dan bisa dilihat atau dikembalikan kapan saja — termasuk setelah pergantian pegawai.</p><p>Untuk melihat versi lama: buka <a href="${ghRepoUrl(`/commits/${encodeURIComponent(ghCfg().branch || 'main')}/db.json`)}" target="_blank" rel="noopener">riwayat db.json di GitHub</a>. Data yang dihapus lewat aplikasi juga bisa dipulihkan dari tab <strong>Tempat sampah</strong>.</p><p>Anda juga bisa mengunduh seluruh data saat ini sebagai satu file JSON untuk disimpan di tempat lain.</p><div><button type="button" class="btn" data-act="exportJson">${icon('download')}Unduh semua data (JSON)</button></div></div>`;
  } else {
    body = `<div class="stack"><p>Setiap kali ada perubahan, server otomatis menyimpan salinan versi sebelumnya di folder <code>data/backups</code> pada laptop server (300 salinan terbaru + 1 salinan per hari disimpan selamanya). Riwayat setiap perubahan tercatat di <code>data/audit.log</code>.</p><p>Anda juga bisa mengunduh seluruh data saat ini sebagai satu file JSON untuk disimpan di tempat lain.</p><a class="btn" href="/api/export">${icon('download')}Unduh semua data (JSON)</a></div>`;
  }
  return {
    title: 'Riwayat',
    html: `<div class="page-head"><div><h1>Riwayat & tempat sampah</h1><p class="lead">Siapa mengubah apa dan kapan, serta data yang dihapus.</p></div></div>
    <nav class="tabs" aria-label="Bagian riwayat">${tabs.map(([k, l, ic]) => `<a class="tab" href="#/riwayat/${k}"${k === tab ? ' aria-current="page"' : ''}>${icon(ic, 'sm')}${l}${k === 'sampah' && state.data.jumlahSampah ? ` <span class="count">${state.data.jumlahSampah}</span>` : ''}</a>`).join('')}</nav>
    <div class="card">${body}</div>`
  };
}

// =====================================================================
// Pengguna (admin) & akun saya
// =====================================================================
const ROLE_OPTS = () => Object.entries(state.roles).map(([value, label]) => ({ value, label }));
function pageUsers() {
  if (GH_MODE && gh.mode !== 'sandi') return pageUsersGh();
  if (!isAdmin()) return { title: 'Pengguna', html: emptyState('Halaman ini khusus admin.', '', 'lock') };
  const users = state.users?.users;
  return {
    title: 'Pengguna',
    html: `<div class="page-head"><div><h1>Pengguna</h1><p class="lead">Kelola siapa saja yang bisa masuk. <strong>Editor</strong> bisa menambah dan mengubah data, <strong>Hanya lihat</strong> tidak bisa mengubah apa pun, <strong>Admin</strong> juga bisa mengelola pengguna.</p></div><button type="button" class="btn" data-act="userNew">${icon('plus')}Tambah pengguna</button></div>
    <div class="card">${!users ? loading() : `<div class="table-wrap"><table class="data"><thead><tr><th>Nama</th><th>Nama pengguna</th><th>Peran</th><th>Status</th>${GH_MODE ? '' : '<th>Terakhir masuk</th>'}<th><span class="sr-only">Aksi</span></th></tr></thead><tbody>${users.map(u => `<tr><td><strong>${esc(u.nama)}</strong></td><td class="mono">${esc(u.username)}</td><td>${esc(state.roles[u.role] || u.role)}</td><td>${u.aktif ? '<span class="badge success">Aktif</span>' : '<span class="badge">Nonaktif</span>'}</td>${GH_MODE ? '' : `<td>${u.terakhirMasuk ? fmtDateTime(u.terakhirMasuk) : '<span class="muted">Belum pernah</span>'}</td>`}<td class="actions"><button type="button" class="btn ghost icon sm" data-act="userEdit" data-id="${esc(u.username)}" aria-label="Ubah ${esc(u.nama)}">${icon('edit')}</button></td></tr>`).join('')}</tbody></table></div>`}</div>`
  };
}
function userForm(u) {
  if (GH_MODE && gh.mode !== 'sandi') return;
  formDialog({
    title: u ? `Ubah pengguna ${u.username}` : 'Tambah pengguna',
    fields: [
      ...(u ? [] : [{ name: 'username', label: 'Nama pengguna', required: true, help: 'Huruf kecil, angka, titik, garis bawah, atau strip (3–32 karakter).', autocomplete: 'off' }]),
      { name: 'nama', label: 'Nama lengkap', required: true },
      { name: 'role', label: 'Peran', type: 'select', options: ROLE_OPTS(), required: true },
      ...(u ? [{ name: 'aktif', label: 'Akun aktif (boleh masuk)', type: 'checkbox' }] : []),
      { name: 'password', label: u ? 'Kata sandi baru (kosongkan bila tidak diganti)' : 'Kata sandi awal', type: 'password', required: !u, help: `${GH_MODE ? 'Minimal 10 karakter, berisi huruf dan angka' : 'Minimal 8 karakter'}. Sampaikan ke pengguna secara langsung, lalu minta mereka menggantinya di menu Akun saya.` }
    ],
    values: u || { role: 'editor' },
    onSubmit: async v => {
      if (!v.password) delete v.password;
      if (u) await api('PATCH', `/api/users/${encodeURIComponent(u.username)}`, v); else await api('POST', '/api/users', v);
      state.users = null; render({ keepScroll: true }); toast(u ? 'Pengguna disimpan.' : 'Pengguna ditambahkan.');
    },
    onDelete: u && u.username !== state.me.username ? async () => { try { await api('DELETE', `/api/users/${encodeURIComponent(u.username)}`); state.users = null; render({ keepScroll: true }); toast('Pengguna dihapus.'); } catch (e) { toast(e.message, 'error'); throw e; } } : null,
    deleteLabel: 'Hapus pengguna'
  });
}
function pageAccount() {
  if (GH_MODE && gh.mode !== 'sandi') return pageAccountGh();
  return {
    title: 'Akun saya',
    html: `<div class="page-head"><div><h1>Akun saya</h1><p class="lead">${esc(state.me.nama)} · <span class="mono">${esc(state.me.username)}</span> · ${esc(state.roles[state.me.role] || state.me.role)}</p></div><button type="button" class="btn secondary" data-act="logout">${icon('logout')}Keluar</button></div>
    <div class="card" style="max-width:560px"><h2>Ganti kata sandi</h2><p class="muted small" style="margin-top:4px">${GH_MODE ? 'Kata sandi baru berlaku untuk masuk berikutnya di perangkat mana pun.' : 'Setelah diganti, perangkat lain yang masih masuk dengan akun ini akan otomatis keluar.'}</p>
      <form class="form-grid" id="pw-form" style="margin-top:16px" novalidate>
        <div class="alert error" id="pw-err" role="alert" hidden></div>
        ${fieldHtml({ name: 'lama', label: 'Kata sandi saat ini', type: 'password', autocomplete: 'current-password', required: true })}
        ${fieldHtml({ name: 'baru', label: 'Kata sandi baru', type: 'password', required: true, help: GH_MODE ? 'Minimal 10 karakter, berisi huruf dan angka.' : 'Minimal 8 karakter.' })}
        ${fieldHtml({ name: 'ulang', label: 'Ulangi kata sandi baru', type: 'password', required: true })}
        <div><button class="btn" type="submit">${icon('check')}Simpan kata sandi</button></div>
      </form></div>${GH_MODE && isAdmin() ? ghKunciCard() : ''}`
  };
}
