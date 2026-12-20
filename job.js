/* Halaman dashboard per pekerjaan. */
'use strict';

const WF_STATUS = { belum: 'Belum', proses: 'Sedang berjalan', selesai: 'Selesai' };

function pageJob(id, tab) {
  const j = findJob(id);
  if (!j) return { title: 'Tidak ditemukan', html: emptyState('Pekerjaan tidak ditemukan. Mungkin sudah dihapus — cek Tempat sampah.', '<a class="btn" href="#/">Kembali ke Beranda</a>') };
  const openTodos = j.todos.filter(t => !t.selesai).length;
  // Alamat lama tetap berfungsi setelah menu disatukan.
  tab = { tugas: 'alur', manual: 'dokumen', lampiran: 'dokumen' }[tab] || tab;
  const tabs = [
    ['ringkasan', 'Ringkasan', 'chart'],
    ['peta', 'Peta proses', 'flow'],
    ...(isSuratJob(j) ? [['surat', 'Buat surat', 'file']] : []),
    ['data', 'Data', 'table'],
    ['alur', 'Alur dan tugas', 'flow', openTodos || null],
    ['dokumen', 'Dokumen', 'clip']
  ];
  if (!tabs.some(t => t[0] === tab) && !(tab === 'tambah' && canEdit())) tab = 'ringkasan';
  const base = `#/pekerjaan/${encodeURIComponent(j.id)}`;
  const body = { ringkasan: jobSummary, alur: x => `<div class="stack">${jobFlow(x)}${jobTasks(x)}</div>`, peta: jobMap, data: jobData, surat: jobSurat, dokumen: jobDocs, tambah: jobInput }[tab](j);
  return {
    title: j.singkat || j.nama,
    html: `
    <div class="job-head">
      <nav class="crumbs" aria-label="Lokasi"><a href="#/">Beranda</a>${icon('right', 'sm')}<span>${j.jenis === 'IKU' ? 'Pekerjaan IKU' : 'Pekerjaan rutin'}</span></nav>
      <div class="row between" style="align-items:flex-start;gap:16px">
        <div class="grow">
          <div class="meta"><span class="code">${esc(j.kode || '—')}</span><span class="badge ${j.jenis === 'IKU' ? 'accent' : ''}">${j.jenis === 'IKU' ? 'Indikator Kinerja Utama' : 'Pekerjaan rutin'}</span></div>
          <h1 style="margin-top:10px">${esc(j.nama)}</h1>
          <p class="muted" style="margin-top:8px;max-width:80ch;white-space:pre-line">${esc(j.ringkasan)}</p>
          <div class="row" style="margin-top:12px"><span class="muted small">PIC:</span>${picChips(j.pic) || '<span class="muted small">belum ditentukan</span>'}</div>
        </div>
        ${canEdit() ? `<div class="row"><a class="btn btn-add" href="${base}/tambah"${tab === 'tambah' ? ' aria-current="page"' : ''}>${icon('plus')}Tambah data</a><button type="button" class="btn ghost icon" data-act="jobEdit" data-job="${j.id}" aria-label="Ubah info pekerjaan" title="Ubah info">${icon('edit')}</button></div>` : ''}
      </div>
    </div>
    <nav class="tabs" aria-label="Bagian pekerjaan">${tabs.map(([k, l, ic, n]) => `<a class="tab" href="${base}/${k}"${k === tab ? ' aria-current="page"' : ''}>${icon(ic, 'sm')}${l}${n ? ` <span class="count">${n}</span>` : ''}</a>`).join('')}</nav>
    ${body}`
  };
}

// ---------------- Ringkasan ----------------
function jobSummary(j) {
  const parts = [];
  if (j.jenis === 'IKU' || j.targets.length) parts.push(targetCard(j));
  const w = { pengemasan: widgetPengemasan, monev: widgetMonev, inklusi: widgetInklusi, relawan: widgetRelawan }[j.tipe];
  if (w) parts.push(w(j));
  const visual = jobVisuals(j);
  if (visual) parts.push(visual);
  const done = j.workflow.filter(x => x.status === 'selesai').length;
  const next = j.workflow.find(x => x.status !== 'selesai');
  const open = j.todos.filter(t => !t.selesai);
  const side = `
    <section class="card" aria-labelledby="h-wf"><div class="card-head"><div><h2 id="h-wf">Alur kerja</h2><p class="muted small">${done} dari ${j.workflow.length} langkah selesai pada siklus berjalan</p></div><a class="btn secondary sm" href="#/pekerjaan/${encodeURIComponent(j.id)}/alur">Lihat alur ${icon('right', 'sm')}</a></div>
      ${progressBar(done, { max: j.workflow.length || 1, tone: 'success', label: `${done} dari ${j.workflow.length} langkah selesai` })}
      ${next ? `<div style="margin-top:14px"><div class="muted xs" style="font-weight:700;text-transform:uppercase;letter-spacing:.06em">Langkah berikutnya</div><div style="margin-top:4px;font-weight:700">${esc(next.judul)}</div><p class="muted small" style="margin-top:4px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(next.deskripsi)}</p></div>` : j.workflow.length ? '<p class="muted small" style="margin-top:12px">Semua langkah selesai.</p>' : ''}
    </section>
    <section class="card" aria-labelledby="h-td"><div class="card-head"><div><h2 id="h-td">Tugas terbuka</h2><p class="muted small">${open.length} belum selesai</p></div><a class="btn secondary sm" href="#/pekerjaan/${encodeURIComponent(j.id)}/tugas">Kelola ${icon('right', 'sm')}</a></div>
      ${open.length ? `<ul class="list">${open.slice(0, 5).map(t => `<li>${icon('flow', 'sm')}<div class="li-main small">${esc(t.teks)}</div></li>`).join('')}</ul>` : '<p class="muted small">Tidak ada tugas terbuka.</p>'}
    </section>
    ${j.links.length ? `<section class="card"><h2>Tautan</h2><ul class="list" style="margin-top:8px">${j.links.map(l => `<li>${icon('link', 'sm')}<a class="li-main small" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">${esc(l.label || l.url)}</a></li>`).join('')}</ul></section>` : ''}
    ${j.sasaranStrategis || j.indikator ? `<section class="card"><h2>Indikator</h2><dl class="small" style="margin:10px 0 0">${j.sasaranStrategis ? `<dt class="muted" style="font-weight:700">Sasaran strategis</dt><dd style="margin:2px 0 10px">${esc(j.sasaranStrategis)}</dd>` : ''}${j.indikator ? `<dt class="muted" style="font-weight:700">Indikator kinerja</dt><dd style="margin:2px 0 0">${esc(j.indikator)}</dd>` : ''}</dl></section>` : ''}`;
  return `<div class="grid main-side"><div class="stack">${parts.join('') || `<div class="card">${emptyState('Belum ada data ringkasan untuk pekerjaan ini. Tambahkan tabel di tab Data atau langkah di tab Alur kerja.')}</div>`}</div><div class="stack">${side}</div></div>`;
}

function targetCard(j) {
  const ts = j.targets;
  return `<section class="card" aria-labelledby="h-tc">
    <div class="card-head"><div><h2 id="h-tc">Target dan capaian ${yearOf(j)}</h2><p class="muted small">Dari lembar "Pelaksana Bimpenyuldok". Perbarui capaian tiap triwulan.</p></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="targetsEdit" data-job="${j.id}">${icon('edit', 'sm')}Perbarui</button>` : ''}</div>
    ${ts.length ? `<div class="legend" style="margin-bottom:12px"><span><i style="background:#6B6575"></i>Target</span><span><i style="background:var(--color-success)"></i>Capaian ≥ target</span><span><i style="background:#D97706"></i>Capaian &lt; target</span></div>
    <div class="tc-list">${ts.map(t => {
      const max = Math.max(1, ...ts.map(x => Number(x.target) || 0), ...ts.map(x => Number(x.capaian) || 0));
      const hasC = isNum(t.capaian);
      return `<div class="tc-row"><div class="per">${esc(t.periode)}</div><div class="tc-bars">
        <div class="tc-line target">${progressBar(t.target, { max, label: `Target ${t.periode} ${fmtPct(t.target)}` })}<span>${fmtPct(t.target)}</span></div>
        <div class="tc-line">${hasC ? progressBar(t.capaian, { max, tone: Number(t.capaian) >= Number(t.target) ? 'success' : 'warning', label: `Capaian ${t.periode} ${fmtPct(t.capaian)}` }) : '<div class="bar" aria-hidden="true"></div>'}<span>${hasC ? `<strong>${t.capaianTeks ? esc(t.capaianTeks) : fmtPct(t.capaian)}</strong>` : '<span class="muted">—</span>'}</span></div>
      </div></div>`;
    }).join('')}</div>` : emptyState('Belum ada target.')}
  </section>`;
}

function statBox(label, value, sub = '', hl = false) { return `<div class="stat${hl ? ' highlight' : ''}"><div class="label">${label}</div><div class="value">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`; }

function widgetPengemasan(j) {
  const c = pengemasanCalc(j);
  const p = j.params;
  return `<section class="card" aria-labelledby="h-pk">
    <div class="card-head"><div><h2 id="h-pk">Realisasi pengemasan (dihitung otomatis)</h2><p class="muted small">Dari ${c.kemasan} kemasan di tab Data. Rumus: 50% × (dokumen dikemas ÷ target angka mutlak) + 50% × bobot indeks mutu.</p></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="paramsEdit" data-job="${j.id}">${icon('settings', 'sm')}Parameter</button>` : ''}</div>
    <div class="grid kpi">
      ${statBox('Realisasi IKU', fmtPct(c.realisasi), `Komponen A ${fmtPct(c.A)} + Komponen B ${fmtPct(c.B)}`, true)}
      ${statBox('Dokumen dikemas', fmtNum(c.total), `Keberatan ${fmtNum(c.keb)} · Nonkeberatan ${fmtNum(c.non)}`)}
      ${statBox('Target dokumen', fmtNum(c.targetDok, 1), `${fmtPct(p.persenTargetIKU)} × target angka mutlak ${fmtNum(c.target)}`)}
      ${statBox('Bobot indeks mutu', fmtPct(c.bobot, 0), `${fmtNum(c.kembali)} dokumen dikembalikan UPDDP`)}
    </div>
    <div style="margin-top:16px"><div class="row between small"><span><strong>Progres terhadap target dokumen</strong></span><span>${fmtNum(c.total)} / ${fmtNum(c.targetDok, 1)} (${fmtPct(c.targetDok ? c.total / c.targetDok : null, 1)})</span></div><div style="margin-top:6px">${progressBar(c.total, { max: c.targetDok || 1, tone: c.total >= c.targetDok ? 'success' : '', label: 'Progres dokumen dikemas terhadap target' })}</div></div>
    ${isNum(c.sisaNon) ? `<div class="grid halves" style="margin-top:16px">${statBox('Sisa harus dikemas · Nonkeberatan', fmtNum(Math.max(0, c.sisaNon), 1), `Alokasi ${fmtNum(p.alokasiNonKeberatan)} − sudah ${fmtNum(c.non)}`)}${statBox('Sisa harus dikemas · Keberatan', fmtNum(Math.max(0, c.sisaKeb), 1), `(${fmtNum(c.targetDok, 1)} − ${fmtNum(p.alokasiNonKeberatan)}) − sudah ${fmtNum(c.keb)}`)}</div>` : ''}
  </section>`;
}

function widgetMonev(j) {
  const akp = tableById(j, 'tbl-01c-akp');
  const rel = tableById(j, 'tbl-01c-realisasi');
  const sv = tableById(j, 'tbl-01c-survei');
  const ag = tableById(j, 'tbl-01c-agenda');
  const akpVals = akp ? akp.baris.map(r => ({ unit: r.unit, v: computeCell(akp.kolom.find(c => c.key === 'capaian'), r) })).filter(x => x.v !== null) : [];
  const avg = akpVals.length ? sum(akpVals.map(x => x.v)) / akpVals.length : null;
  const relVals = rel ? rel.baris.map(r => computeCell(rel.kolom.find(c => c.key === 'capaian'), r)) : [];
  const noAct = rel ? rel.baris.filter((r, i) => relVals[i] === null).length : 0;
  const resp = sv ? sum(sv.baris.map(r => r.responden)) : 0;
  const idx = sv ? sv.baris.filter(r => isNum(r.indeks)) : [];
  const low = [...akpVals].sort((a, b) => a.v - b.v).slice(0, 5);
  return `<section class="card" aria-labelledby="h-mv">
    <div class="card-head"><div><h2 id="h-mv">Pantauan edukasi KPP</h2><p class="muted small">Dihitung dari tabel rekap di tab Data.</p></div><a class="btn secondary sm" href="#/pekerjaan/${encodeURIComponent(j.id)}/data">Lihat tabel ${icon('right', 'sm')}</a></div>
    <div class="grid kpi">
      ${statBox('Rata-rata capaian AKP', fmtPct(avg, 1), `${akpVals.length} unit kerja`, true)}
      ${statBox('Unit belum ada kegiatan', fmtNum(noAct), 'Tabel realisasi kedua (penyebut 0)')}
      ${statBox('Responden survei', fmtNum(resp), `${sv?.baris.length || 0} unit`)}
      ${statBox('Indeks penyuluhan', idx.length ? fmtNum(sum(idx.map(r => r.indeks)) / idx.length, 2) : '—', 'rata-rata unit, skala 5')}
    </div>
    ${low.length ? `<h3 style="margin-top:20px">Capaian AKP terendah</h3><ul class="list" style="margin-top:4px">${low.map(x => `<li><div class="li-main"><div class="small" style="font-weight:700">${esc(x.unit)}</div><div style="margin-top:6px">${progressBar(x.v, { max: 1, tone: x.v >= 0.8 ? 'success' : 'warning', label: `${x.unit} ${fmtPct(x.v)}` })}</div></div><span class="small nowrap" style="font-weight:700">${fmtPct(x.v, 1)}</span></li>`).join('')}</ul>` : ''}
    ${ag ? `<h3 style="margin-top:20px">Agenda monev</h3><ul class="list" style="margin-top:4px">${ag.baris.map(r => `<li><div class="li-main"><div class="small" style="font-weight:700">${esc(r.periode)}</div><div class="muted xs pre">${esc((r.unit || '').replace(/^\d+\.\s*$/gm, '').trim() || 'Unit belum ditentukan')}</div></div>${agendaStatusBadge(r.status)}</li>`).join('')}</ul>` : ''}
  </section>`;
}

function widgetInklusi(j) {
  const m = tableById(j, 'tbl-01a-mitra');
  const h = tableById(j, 'tbl-01a-hitung-tw2');
  const tone = s => (s === 'Sudah' ? 'var(--color-success)' : s === 'Proses' ? '#D97706' : 'var(--color-muted)');
  return `<section class="card" aria-labelledby="h-ik">
    <div class="card-head"><div><h2 id="h-ik">Progres mitra inklusi</h2><p class="muted small">Tahap 1 koordinasi · 2 bimtek · 3 modul/RPS · 4 implementasi · 5 evaluasi</p></div><a class="btn secondary sm" href="#/pekerjaan/${encodeURIComponent(j.id)}/data">Kelola mitra ${icon('right', 'sm')}</a></div>
    ${m && m.baris.length ? `<ul class="list">${m.baris.map(r => { const n = [1, 2, 3, 4, 5].filter(k => r[`t${k}`] === 'Sudah').length; return `<li><div class="li-main"><div class="row between"><span style="font-weight:700">${esc(r.mitra)}</span><span class="small muted">${esc(r.jenjang || '')} · ${n}/5 tahap</span></div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:8px" role="img" aria-label="${esc(r.mitra)}: ${[1, 2, 3, 4, 5].map(k => `tahap ${k} ${r[`t${k}`] || 'Belum'}`).join(', ')}">${[1, 2, 3, 4, 5].map(k => `<span style="height:8px;border-radius:4px;background:${tone(r[`t${k}`])}"></span>`).join('')}</div></div></li>`; }).join('')}</ul>` : emptyState('Belum ada mitra.')}
    ${h ? `<h3 style="margin-top:20px">${esc(h.judul)}</h3><div class="grid kpi" style="margin-top:10px">${h.baris.map((r, i) => statBox(esc((r.komponen || '').split('\n')[0].replace(/^Capaian Inklusi Kesadaran Pajak pada /i, '').slice(0, 70)), i === h.baris.length - 1 ? fmtPct(r.nilai) : `${fmtNum(r.nilai, 2)}%`, '', i === h.baris.length - 1)).join('')}</div>` : ''}
  </section>`;
}

function widgetRelawan(j) {
  const t = tableById(j, 'tbl-01b-renjani-tw1');
  const r = t?.baris[0];
  if (!r) return '';
  const rek = r.lulus ? r.pendayagunaan / r.lulus : null;
  const dg = r.pendayagunaan ? r.totalPiagam / r.pendayagunaan : null;
  return `<section class="card" aria-labelledby="h-rj">
    <div class="card-head"><div><h2 id="h-rj">${esc(t.judul)}</h2><p class="muted small">${esc(t.deskripsi)}</p></div></div>
    <div class="grid kpi">
      ${statBox('Capaian IKU', fmtPct(r.capaian), 'Sesuai ND-732/PJ.09/2026', true)}
      ${statBox('Capaian rekrutmen', fmtPct(rek, 1), `${fmtNum(r.pendayagunaan)} didayagunakan ÷ ${fmtNum(r.lulus)} lulus · target 80%`)}
      ${statBox('Capaian pendayagunaan', fmtPct(dg, 1), `${fmtNum(r.totalPiagam)} piagam ÷ ${fmtNum(r.pendayagunaan)} relawan · target 60%`)}
      ${statBox('Indeks survei', fmtNum(r.indeksProporsional, 2), `Asli ${fmtNum(r.indeks, 2)} · ${fmtNum(r.responden)}/100 responden · target 4,2`)}
    </div>
    <p class="muted xs" style="margin-top:12px">Capaian rekrutmen dan pendayagunaan dihitung dari angka di tabel sesuai definisi pada Manual IKU.</p>
  </section>`;
}

// ---------------- Alur kerja ----------------
function jobFlow(j) {
  const n = j.workflow.length;
  return `<section class="card">
    <div class="card-head"><div><h2>Alur kerja ${esc(j.singkat || '')}</h2><p class="muted small" style="max-width:70ch">Urutan langkah untuk menyelesaikan pekerjaan ini, beserta hasil yang harus ada di tiap langkah. Status menandai posisi pada siklus yang sedang berjalan.</p></div>${canEdit() ? `<button type="button" class="btn" data-act="flowNew" data-job="${j.id}">${icon('plus')}Tambah langkah</button>` : ''}</div>
    ${j.workflowDraf ? `<div class="alert warn" style="margin-bottom:16px">${icon('alert')}<div>Alur ini disusun dari keterangan singkat di Excel. Mohon dilengkapi atau dikoreksi oleh PIC.</div></div>` : ''}
    ${n ? `<ol class="flow">${j.workflow.map((w, i) => `
      <li class="flow-step" data-status="${esc(w.status || 'belum')}">
        <div class="flow-num" aria-hidden="true">${w.status === 'selesai' ? icon('check', 'sm') : i + 1}</div>
        <div class="flow-body">
          <div class="row between" style="align-items:flex-start"><h3><span class="sr-only">Langkah ${i + 1}: </span>${esc(w.judul)}</h3>${!canEdit() ? `<span class="badge ${w.status === 'selesai' ? 'success' : w.status === 'proses' ? 'warning' : ''}">${WF_STATUS[w.status] || 'Belum'}</span>` : ''}</div>
          ${w.deskripsi ? `<p class="desc">${esc(w.deskripsi)}</p>` : ''}
          ${w.output ? `<div class="flow-out">${icon('file', 'sm')}<span><strong>Hasil:</strong> ${esc(w.output)}</span></div>` : ''}
          ${w.pic || w.tenggat ? `<div class="flow-out">${icon('user', 'sm')}<span>${w.pic ? esc(w.pic) : ''}${w.pic && w.tenggat ? ' · ' : ''}${w.tenggat ? `tenggat ${fmtDate(w.tenggat)}` : ''}</span></div>` : ''}
          ${w.catatan ? `<div class="flow-out">${icon('note', 'sm')}<span class="pre">${esc(w.catatan)}</span></div>` : ''}
          ${canEdit() ? `<div class="flow-actions">
            <label class="sr-only" for="wf-${w.id}">Status langkah ${i + 1}</label>
            <select class="input" id="wf-${w.id}" style="width:auto" data-change="flowStatus" data-job="${j.id}" data-id="${w.id}">${Object.entries(WF_STATUS).map(([k, l]) => `<option value="${k}"${k === (w.status || 'belum') ? ' selected' : ''}>${l}</option>`).join('')}</select>
            <button type="button" class="btn ghost sm" data-act="flowEdit" data-job="${j.id}" data-id="${w.id}">${icon('edit', 'sm')}Ubah</button>
            <button type="button" class="btn ghost icon sm" data-act="flowMove" data-dir="-1" data-job="${j.id}" data-id="${w.id}" aria-label="Pindah ke atas"${i === 0 ? ' disabled' : ''}>${icon('up', 'sm')}</button>
            <button type="button" class="btn ghost icon sm" data-act="flowMove" data-dir="1" data-job="${j.id}" data-id="${w.id}" aria-label="Pindah ke bawah"${i === n - 1 ? ' disabled' : ''}>${icon('down', 'sm')}</button>
          </div>` : ''}
        </div>
      </li>`).join('')}</ol>` : emptyState('Belum ada langkah kerja.')}
    ${canEdit() && j.workflow.some(w => w.status && w.status !== 'belum') ? `<div style="margin-top:16px"><button type="button" class="btn secondary sm" data-act="flowReset" data-job="${j.id}">${icon('refresh', 'sm')}Mulai siklus baru (set semua ke "Belum")</button></div>` : ''}
  </section>`;
}
function flowForm(j, w) {
  formDialog({
    title: w ? 'Ubah langkah' : 'Tambah langkah',
    fields: [
      { name: 'judul', label: 'Judul langkah', required: true },
      { name: 'deskripsi', label: 'Penjelasan', type: 'textarea', rows: 5, help: 'Apa yang dikerjakan, aplikasi/menu yang dipakai, aturan waktu.' },
      { name: 'output', label: 'Hasil / dokumen yang harus ada' },
      { name: 'pic', label: 'PIC langkah (opsional)' },
      { name: 'tenggat', label: 'Tenggat (opsional)', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: Object.entries(WF_STATUS).map(([value, label]) => ({ value, label })), required: true },
      { name: 'catatan', label: 'Catatan', type: 'textarea', rows: 3 }
    ],
    values: w || { status: 'belum' },
    onSubmit: v => act(() => (w ? api('PATCH', `/api/jobs/${j.id}/workflow/${w.id}`, v) : api('POST', `/api/jobs/${j.id}/workflow`, v)), 'Alur kerja disimpan.'),
    onDelete: w ? () => act(() => api('DELETE', `/api/jobs/${j.id}/workflow/${w.id}`), 'Langkah dipindahkan ke tempat sampah.') : null,
    deleteLabel: 'Hapus langkah'
  });
}

// ---------------- Data (tabel) ----------------
function jobData(j) {
  const aktif = j.tables.find(t => t.id === state.ui.tabel?.[j.id]) || j.tables[0];
  return `<div class="stack">${j.tables.length > 1 ? `<div class="filters" role="group" aria-label="Pilih tabel">${j.tables.map(t => `<button type="button" class="filter-chip" data-act="tablePick" data-job="${j.id}" data-id="${t.id}" aria-pressed="${t === aktif}">${esc(t.judul.length > 44 ? `${t.judul.slice(0, 42)}…` : t.judul)}</button>`).join('')}</div>` : ''}${aktif ? dataTable(j, aktif) : `<div class="card">${emptyState('Belum ada tabel data.')}</div>`}
    ${canEdit() ? `<div><button type="button" class="btn secondary" data-act="tableNew" data-job="${j.id}">${icon('plus')}Tambah tabel</button></div>` : ''}</div>`;
}
function dataTable(j, t) {
  const q = (state.ui.search[t.id] || '').toLowerCase();
  const rows = q ? t.baris.filter(r => t.kolom.map(c => cellText(c, r)).join(' ').toLowerCase().includes(q)) : t.baris;
  const numCols = t.kolom.filter(c => c.type === 'number' && !/^no$/i.test(c.key) && !/^no$/i.test(c.label));
  const showFoot = t.baris.length >= 5 && numCols.length;
  const align = c => (['number', 'percent', 'computed'].includes(c.type) ? ' class="num"' : '');
  return `<section class="card" aria-labelledby="h-${t.id}">
    <div class="card-head"><div class="grow"><h2 id="h-${t.id}">${esc(t.judul)}</h2>${t.deskripsi ? `<p class="muted small" style="max-width:90ch">${esc(t.deskripsi)}</p>` : ''}</div>
      ${canEdit() ? `<div class="row"><button type="button" class="btn ghost icon sm" data-act="tableEdit" data-job="${j.id}" data-id="${t.id}" aria-label="Atur kolom tabel ${esc(t.judul)}" title="Atur tabel">${icon('settings', 'sm')}</button></div>` : ''}</div>
    <div class="table-tools">
      ${t.baris.length > 6 ? `<label class="search"><span class="sr-only">Cari di tabel ${esc(t.judul)}</span>${icon('search')}<input class="input" type="search" placeholder="Cari di tabel…" value="${esc(state.ui.search[t.id] || '')}" data-search="${t.id}"></label>` : '<span class="grow"></span>'}
      ${canEdit() ? `<button type="button" class="btn sm" data-act="rowNew" data-job="${j.id}" data-id="${t.id}">${icon('plus', 'sm')}Tambah baris</button>` : ''}
      <details class="more"><summary class="btn secondary sm">Lainnya</summary><div class="more-menu">
        ${canEdit() ? `<button type="button" class="btn ghost sm" data-act="rowPaste" data-job="${j.id}" data-id="${t.id}">${icon('upload', 'sm')}Tempel dari Excel</button>${/-C-bulanan$|hitung/.test(t.id) ? '' : `<button type="button" class="btn ghost sm" data-act="csvFormat" data-job="${j.id}" data-id="${t.id}">${icon('file', 'sm')}Unduh format kosong</button>`}` : ''}
        <button type="button" class="btn ghost sm" data-act="csv" data-job="${j.id}" data-id="${t.id}">${icon('download', 'sm')}Unduh CSV</button>
      </div></details>
    </div>
    ${t.baris.length ? `<div class="table-wrap"><table class="data"><thead><tr>${t.kolom.map(c => `<th scope="col"${align(c)}${c.labelAsli ? ` title="${esc(c.labelAsli)}"` : ''}>${esc(c.label)}</th>`).join('')}<th><span class="sr-only">Tindakan</span></th></tr></thead>
      <tbody>${rows.map(r => `<tr class="clickable" data-act="rowOpen" data-job="${j.id}" data-id="${t.id}" data-row="${r.id}">${t.kolom.map(c => { const tx = cellText(c, r); return `<td${align(c)}>${c.type === 'textarea' || String(tx).length > 80 ? `<div class="clip">${esc(tx)}</div>` : esc(tx)}</td>`; }).join('')}<td class="actions"><button type="button" class="btn ghost icon sm" data-act="rowOpen" data-job="${j.id}" data-id="${t.id}" data-row="${r.id}" aria-label="${canEdit() ? 'Ubah' : 'Lihat'} baris">${icon(canEdit() ? 'edit' : 'eye', 'sm')}</button></td></tr>`).join('')}</tbody>
      ${showFoot && !q ? `<tfoot><tr>${t.kolom.map((c, i) => `<td${align(c)}>${numCols.includes(c) ? fmtNum(sum(t.baris.map(r => r[c.key]))) : i === 0 ? 'Jumlah' : ''}</td>`).join('')}<td></td></tr></tfoot>` : ''}
    </table></div>
    <p class="muted xs" style="margin-top:8px">${q ? `${rows.length} dari ` : ''}${t.baris.length} baris${t.sumber ? ` · Sumber: ${esc(t.sumber)}` : ''}</p>` : emptyState('Tabel masih kosong.')}
  </section>`;
}
function rowForm(j, t, r) {
  const fields = t.kolom.filter(c => c.type !== 'computed').map(c => ({ name: c.key, label: c.label, type: c.type === 'select' ? 'select' : c.type === 'textarea' ? 'textarea' : c.type === 'percent' ? 'percent' : c.type === 'number' ? 'number' : c.type === 'date' ? 'date' : 'text', options: c.options, help: c.labelAsli && c.labelAsli !== c.label ? c.labelAsli : '' }));
  const comp = t.kolom.filter(c => c.type === 'computed');
  const meta = r ? [r._sumber && `Sumber: ${r._sumber}`, r._dibuat && `Ditambahkan ${fmtDateTime(r._dibuat)} oleh ${r._oleh}`, r._diubah && `Terakhir diubah ${fmtDateTime(r._diubah)} oleh ${r._diubahOleh}`].filter(Boolean) : [];
  const extra = `${comp.length && r ? `<div class="alert info">${icon('chart')}<div>${comp.map(c => `${esc(c.label)}: <strong>${cellText(c, r)}</strong>`).join(' · ')} <span class="muted">(dihitung otomatis)</span></div></div>` : ''}${meta.length ? `<p class="muted xs">${meta.map(esc).join('<br>')}</p>` : ''}`;
  if (!canEdit()) {
    openDialog({ title: t.judul, body: `<dl class="manual">${t.kolom.map(c => `<div><dt>${esc(c.label)}</dt><dd>${esc(cellText(c, r)) || '—'}</dd></div>`).join('')}</dl>${extra}` });
    return;
  }
  formDialog({
    title: r ? 'Ubah baris' : `Tambah baris · ${t.judul}`,
    fields, values: r || {}, extra,
    onSubmit: v => act(() => (r ? api('PATCH', `/api/jobs/${j.id}/tables/${t.id}/rows/${r.id}`, v) : api('POST', `/api/jobs/${j.id}/tables/${t.id}/rows`, v)), r ? 'Baris disimpan.' : 'Baris ditambahkan.'),
    onDelete: r ? () => act(() => api('DELETE', `/api/jobs/${j.id}/tables/${t.id}/rows/${r.id}`), 'Baris dipindahkan ke tempat sampah.') : null,
    deleteLabel: 'Hapus baris'
  });
}
// ---------------- Dokumen: arsip teks, lampiran, manual IKU ----------------
function jobDocs(j) {
  return `<div class="stack">${GH_MODE && j.sumberTeks?.length ? jobTeks(j) : ''}${jobFiles(j)}${j.manual.length || j.jenis === 'IKU' ? `<details class="card vz-manual"><summary><strong>Manual IKU</strong></summary><div style="margin-top:12px">${jobManual(j)}</div></details>` : ''}</div>`;
}

// ---------------- Tambah data (form per pekerjaan) ----------------
function inputOptions(j) {
  return [
    ...j.tables.filter(t => !/-C-bulanan$|hitung/.test(t.id)).map(t => ({ value: t.id, label: t.judul })),
    ...(j.targets.length ? [{ value: '_capaian', label: 'Capaian triwulan' }] : []),
    { value: '_catatan', label: 'Catatan' }
  ];
}
function inputFields(j, pilih) {
  if (pilih === '_capaian') return [
    { name: 'periode', label: 'Periode', type: 'select', required: true, options: [{ value: '', label: 'Pilih periode…' }, ...j.targets.map(t => ({ value: t.id, label: `${t.periode} · target ${fmtPct(t.target)} · capaian ${fmtPct(t.capaian)}` }))] },
    { name: 'capaian', label: 'Capaian', type: 'percent', required: true, help: 'Dalam persen, contoh 92,5 untuk 92,5%. Menggantikan angka periode itu.' }
  ];
  if (pilih === '_catatan') return [{ name: 'judul', label: 'Judul' }, { name: 'teks', label: 'Isi catatan', type: 'textarea', rows: 6, required: true }];
  return tableById(j, pilih).kolom.filter(c => c.type !== 'computed').map(c => ({ name: c.key, label: c.label, type: ['select', 'textarea', 'percent', 'number', 'date'].includes(c.type) ? c.type : 'text', options: c.options }));
}
const inputPilih = j => { const o = inputOptions(j), p = state.ui.input?.[j.id]; return o.some(x => x.value === p) ? p : o[0].value; };
function jobInput(j) {
  if (!canEdit()) return emptyState('Akun Anda hanya boleh melihat data.');
  const pilih = inputPilih(j), t = tableById(j, pilih);
  return `<section class="card" aria-labelledby="h-input" style="max-width:760px">
    <div class="card-head"><div><h2 id="h-input">Tambah data</h2><p class="muted small">Pilih jenis data, isi formulirnya, lalu simpan. Setelah itu, formulir dikosongkan untuk isian berikutnya.</p></div></div>
    <div class="field"><label for="input-pilih">Yang akan diisi</label><select class="input" id="input-pilih" data-change="inputPilih" data-job="${j.id}">${inputOptions(j).map(o => `<option value="${esc(o.value)}"${o.value === pilih ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>
    <form class="form-grid" data-form="inputData" data-job="${j.id}" novalidate style="margin-top:16px">${inputFields(j, pilih).map(f => fieldHtml(f, '')).join('')}
      <div class="row between">${t ? `<span class="muted small">${t.baris.length} baris tersimpan · <a href="#/pekerjaan/${encodeURIComponent(j.id)}/data">lihat tabel</a></span><span class="row"><button type="button" class="btn secondary" data-act="rowPaste" data-job="${j.id}" data-id="${t.id}">${icon('upload')}Banyak baris sekaligus</button>` : '<span></span><span class="row">'}<button type="submit" class="btn">${icon('check')}Simpan</button></span></div>
    </form>
  </section>`;
}
async function inputSubmit(form) {
  const j = findJob(form.dataset.job), pilih = inputPilih(j), fields = inputFields(j, pilih), v = {};
  for (const f of fields) v[f.name] = readField(form, f);
  const kosong = v => v === '' || v === null || v === undefined;
  const wajib = fields.find(f => f.required && kosong(v[f.name]));
  if (wajib) { toast(`${wajib.label} wajib diisi.`, 'error'); form.elements[wajib.name].focus(); return; }
  if (Object.values(v).every(kosong)) { toast('Formulir masih kosong.', 'error'); return; }
  const btn = $('[type=submit]', form); btn.disabled = true;
  try {
    if (pilih === '_capaian') await act(() => api('PATCH', `/api/jobs/${j.id}`, { targets: j.targets.map(t => (t.id === v.periode ? { ...t, capaian: v.capaian, capaianTeks: '' } : t)) }), 'Capaian disimpan.');
    else if (pilih === '_catatan') await act(() => api('POST', `/api/jobs/${j.id}/notes`, v), 'Catatan disimpan.');
    else await act(() => api('POST', `/api/jobs/${j.id}/tables/${pilih}/rows`, v), 'Data ditambahkan.');
  } catch { btn.disabled = false; /* toast sudah tampil, isian tetap ada */ }
}

// ---------------- Tempel dari Excel ----------------
// Salinan dari Excel berupa teks dipisah tab; sel berisi baris baru diapit tanda kutip.
function parseTsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const s = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  row.push(cell); rows.push(row);
  return rows.filter(r => r.some(c => c.trim()));
}
// "1.234,5" / "1,234.5" / "4,98" / "Rp 57.000" -> angka; null bila bukan angka.
function pasteNumber(v) {
  let s = v.replace(/rp|%|\s/gi, '');
  const dot = s.lastIndexOf('.'), comma = s.lastIndexOf(',');
  if (dot >= 0 && comma >= 0) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (/^-?[1-9]\d{0,2}([.,]\d{3}){2,}$/.test(s) || /^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
const PASTE_BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
function pasteDate(v) {
  let y, m, d, x;
  if ((x = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, y, m, d] = x;
  else if ((x = v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/))) [, d, m, y] = x;
  else if ((x = v.match(/(\d{1,2})[ -]([a-z]+)[ -](\d{4})$/i))) { [, d, m, y] = x; m = PASTE_BULAN.indexOf(m.slice(0, 3).toLowerCase()) + 1; }
  else return null;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return !isNaN(t) && t.toISOString().startsWith(iso) ? iso : null;
}
const pasteKey = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Cocokkan kolom tempelan ke kolom tabel, lalu ubah nilai sesuai jenis kolom.
function pasteRows(t, grid, pakaiJudul) {
  const cols = t.kolom.filter(c => c.type !== 'computed');
  let map = cols.slice(0, grid[0]?.length || 0);
  if (pakaiJudul && grid.length) {
    const used = new Set();
    map = grid[0].map(h => {
      const c = cols.find(c => !used.has(c.key) && pasteKey(h) && [c.label, c.labelAsli, c.key].some(n => pasteKey(n) === pasteKey(h)));
      if (c) used.add(c.key);
      return c || null;
    });
  }
  const data = grid.slice(pakaiJudul ? 1 : 0);
  let gagal = 0;
  const rows = data.map(r => {
    const out = {};
    map.forEach((c, i) => {
      if (!c) return;
      const v = (r[i] ?? '').trim();
      if (v === '' || v === '—') return;
      let val = v;
      if (c.type === 'number') val = pasteNumber(v);
      else if (c.type === 'percent') { const n = pasteNumber(v); val = n === null ? null : n / 100; }
      else if (c.type === 'date') val = pasteDate(v);
      else if (c.type === 'select') val = (c.options || []).find(o => pasteKey(o) === pasteKey(v)) || v;
      if (val === null) gagal++; else out[c.key] = val;
    });
    return out;
  }).filter(o => Object.keys(o).length);
  const lebar = Math.max(0, ...data.map(r => r.length));
  const buang = pakaiJudul ? map.filter(c => !c).length : Math.max(0, lebar - cols.length);
  return { rows, gagal, buang, map: map.filter(Boolean) };
}
function pasteHasHeader(t, grid) {
  if (grid.length < 2) return false;
  const names = new Set(t.kolom.flatMap(c => [c.label, c.labelAsli, c.key]).map(pasteKey).filter(Boolean));
  const isi = grid[0].map(pasteKey).filter(Boolean);
  return isi.length > 0 && isi.filter(h => names.has(h)).length * 2 >= isi.length;
}

function pasteForm(j, t) {
  const MAKS = 500;
  const urutan = t.kolom.filter(c => c.type !== 'computed').map(c => c.label).join(' · ');
  const dlg = openDialog({
    title: `Tempel dari Excel · ${t.judul}`, wide: true,
    body: `<div class="alert info">${icon('info')}<div>Salin sel di Excel, lalu tempel di kotak ini. Jika judul kolom ikut disalin, kolom dicocokkan berdasarkan nama; jika tidak, urutannya harus: <strong>${esc(urutan)}</strong>.</div></div>
      <div class="field" style="margin-top:12px"><label for="paste-box">Data dari Excel</label><textarea class="input" id="paste-box" rows="6" spellcheck="false" style="white-space:pre;font-family:ui-monospace,monospace;font-size:13px"></textarea></div>
      <label class="check"><input type="checkbox" id="paste-head"> <span>Baris pertama adalah judul kolom</span></label>
      <div data-preview aria-live="polite" style="margin-top:12px"></div>`,
    foot: `<button type="button" class="btn secondary" data-close>Batal</button><button type="button" class="btn" data-save disabled>${icon('check')}Tambahkan</button>`
  });
  const box = $('#paste-box', dlg), head = $('#paste-head', dlg), prev = $('[data-preview]', dlg), save = $('[data-save]', dlg);
  let rows = [];
  const update = auto => {
    const grid = parseTsv(box.value);
    if (auto) head.checked = pasteHasHeader(t, grid);
    const r = pasteRows(t, grid, head.checked);
    rows = r.rows;
    const lebih = rows.length > MAKS;
    save.disabled = !rows.length || lebih;
    save.innerHTML = `${icon('check')}Tambahkan${rows.length ? ` ${rows.length} baris` : ''}`;
    const notes = [
      lebih && `Maksimal ${MAKS} baris sekali tempel. Bagi menjadi beberapa kali.`,
      r.buang && `${r.buang} kolom tidak cocok dengan tabel dan diabaikan.`,
      r.gagal && `${r.gagal} sel tidak terbaca sebagai angka atau tanggal dan akan dikosongkan.`
    ].filter(Boolean);
    prev.innerHTML = !grid.length ? '' : !rows.length ? '<p class="muted small">Belum ada baris yang cocok. Periksa judul kolom atau hilangkan centang di atas.</p>'
      : `${notes.length ? `<div class="alert error" style="margin-bottom:8px">${icon('alert')}<div>${notes.map(esc).join('<br>')}</div></div>` : ''}
        <p class="muted small">Pratinjau ${Math.min(rows.length, 8)} dari ${rows.length} baris:</p>
        <div class="table-wrap"><table class="data"><thead><tr>${r.map.map(c => `<th scope="col">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 8).map(o => `<tr>${r.map.map(c => `<td><div class="clip">${esc(cellText(c, o))}</div></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  box.addEventListener('input', () => update(true));
  head.addEventListener('change', () => update(false));
  save.onclick = async () => {
    save.disabled = true; save.innerHTML = '<span class="spinner" aria-hidden="true"></span>Menyimpan…';
    try { await act(() => api('POST', `/api/jobs/${j.id}/tables/${t.id}/rows/bulk`, { rows }), `${rows.length} baris ditambahkan.`); dlg.close(); }
    catch { update(false); /* toast sudah tampil */ }
  };
  box.focus();
}

const COL_TYPE_LABEL = { text: 'Teks pendek', textarea: 'Teks panjang', number: 'Angka', percent: 'Persen', date: 'Tanggal', select: 'Pilihan' };
function tableForm(j, t) {
  const cols = t ? t.kolom.map(c => ({ ...c })) : [{ key: '', label: 'Uraian', type: 'text' }, { key: '', label: 'Keterangan', type: 'textarea' }];
  const colRow = (c, i) => c.type === 'computed'
    ? `<div class="row" data-col="${i}" style="padding:8px 0;border-bottom:1px solid var(--color-border)"><div class="grow"><strong>${esc(c.label)}</strong> <span class="muted xs">· dihitung otomatis</span></div></div>`
    : `<div class="row" data-col="${i}" style="padding:8px 0;border-bottom:1px solid var(--color-border);align-items:flex-end">
        <div class="field grow" style="min-width:160px"><label>Nama kolom</label><input class="input" data-k="label" value="${esc(c.label)}"></div>
        <div class="field" style="width:150px"><label>Jenis</label><select class="input" data-k="type">${Object.entries(COL_TYPE_LABEL).map(([k, l]) => `<option value="${k}"${k === c.type ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field grow" style="min-width:160px" ${c.type === 'select' ? '' : 'hidden'} data-opts><label>Pilihan (pisahkan koma)</label><input class="input" data-k="options" value="${esc((c.options || []).join(', '))}"></div>
        <button type="button" class="btn ghost icon sm" data-rm aria-label="Hapus kolom ${esc(c.label)}">${icon('trash', 'sm')}</button></div>`;
  const dlg = openDialog({
    title: t ? 'Atur tabel' : 'Tambah tabel', wide: true,
    body: `<form class="form-grid" novalidate><div class="alert error" data-form-err hidden role="alert"></div>
      ${fieldHtml({ name: 'judul', label: 'Judul tabel', required: true }, t?.judul)}
      ${fieldHtml({ name: 'deskripsi', label: 'Keterangan', type: 'textarea', rows: 2 }, t?.deskripsi)}
      <div><div class="field-label">Kolom</div><div data-cols>${cols.map(colRow).join('')}</div><button type="button" class="btn secondary sm" data-add style="margin-top:10px">${icon('plus', 'sm')}Tambah kolom</button>
      ${t ? '<p class="muted xs" style="margin-top:8px">Menghapus kolom hanya menyembunyikannya — isi sel lama tetap tersimpan di data.</p>' : ''}</div></form>`,
    foot: `${t ? `<button type="button" class="btn danger left" data-deltable>${icon('trash')}Hapus tabel</button>` : ''}<button type="button" class="btn secondary" data-close>Batal</button><button type="button" class="btn" data-save>${icon('check')}Simpan</button>`
  });
  const box = $('[data-cols]', dlg);
  const sync = () => $$('[data-col]', box).forEach(el => { const c = cols[+el.dataset.col]; if (c.type === 'computed') return; c.label = $('[data-k=label]', el).value; c.type = $('[data-k=type]', el).value; c.options = $('[data-k=options]', el).value.split(',').map(s => s.trim()).filter(Boolean); });
  const redraw = () => { box.innerHTML = cols.map(colRow).join(''); };
  box.addEventListener('change', e => { if (e.target.dataset.k === 'type') { const el = e.target.closest('[data-col]'); el.querySelector('[data-opts]').hidden = e.target.value !== 'select'; } });
  box.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; sync(); cols.splice(+b.closest('[data-col]').dataset.col, 1); redraw(); });
  $('[data-add]', dlg).onclick = () => { sync(); cols.push({ key: '', label: '', type: 'text' }); redraw(); $$('[data-k=label]', box).pop()?.focus(); };
  $('[data-save]', dlg).onclick = async () => {
    sync();
    const form = $('form', dlg); const err = $('[data-form-err]', dlg);
    const judul = form.judul.value.trim();
    const kolom = cols.filter(c => c.label.trim()).map(c => ({ ...c, key: c.key || c.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'kolom' }));
    if (!judul || !kolom.length) { err.innerHTML = `${icon('alert')}<div>Isi judul tabel dan minimal satu kolom.</div>`; err.hidden = false; return; }
    try { await act(() => (t ? api('PATCH', `/api/jobs/${j.id}/tables/${t.id}`, { judul, deskripsi: form.deskripsi.value, kolom }) : api('POST', `/api/jobs/${j.id}/tables`, { judul, deskripsi: form.deskripsi.value, kolom })), 'Tabel disimpan.'); dlg.close(); }
    catch (e) { err.innerHTML = `${icon('alert')}<div>${esc(e.message)}</div>`; err.hidden = false; }
  };
  if (t) $('[data-deltable]', dlg).onclick = async () => { if (await confirmDialog({ title: 'Hapus tabel', message: `Tabel "${t.judul}" beserta ${t.baris.length} barisnya dipindahkan ke tempat sampah dan masih bisa dipulihkan.`, confirmLabel: 'Ya, hapus', danger: true })) { await act(() => api('DELETE', `/api/jobs/${j.id}/tables/${t.id}`), 'Tabel dipindahkan ke tempat sampah.'); dlg.close(); } };
}
function exportCsv(j, t, awalan = '') {
  const sep = ';';
  const cell = v => { const s = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [t.kolom.map(c => cell(c.label)).join(sep), ...t.baris.map(r => t.kolom.map(c => cell(cellValue(c, r))).join(sep))];
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${awalan}${(j.kode || j.id)}-${t.judul}`.replace(/[^\w\- ]+/g, '').slice(0, 80) + '.csv' });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------- Tugas, catatan, tautan ----------------
function jobTasks(j) {
  const todos = [...j.todos].sort((a, b) => a.selesai - b.selesai);
  return `<div class="grid two">
    <div class="stack">
      <section class="card" aria-labelledby="h-todos">
        <div class="card-head"><div><h2 id="h-todos">Tugas</h2><p class="muted small">${j.todos.filter(t => !t.selesai).length} terbuka · ${j.todos.filter(t => t.selesai).length} selesai</p></div></div>
        ${canEdit() ? `<form class="row" data-form="todoAdd" data-job="${j.id}" style="margin-bottom:8px;flex-wrap:nowrap"><label class="sr-only" for="todo-new">Tugas baru</label><input class="input grow" id="todo-new" name="teks" placeholder="Tulis tugas baru lalu tekan Enter…" autocomplete="off"><button class="btn" type="submit">${icon('plus')}<span class="sr-only">Tambah tugas</span></button></form>` : ''}
        ${todos.length ? `<ul class="list">${todos.map(t => `<li class="todo-item${t.selesai ? ' done' : ''}">
          ${canEdit() ? `<label class="check" style="min-height:24px"><input type="checkbox" data-change="todoToggle" data-job="${j.id}" data-id="${t.id}"${t.selesai ? ' checked' : ''}><span class="sr-only">Tandai selesai</span></label>` : icon(t.selesai ? 'check' : 'flow', 'sm')}
          <div class="li-main"><div class="li-title" style="font-weight:400">${esc(t.teks)}</div>${t.tenggat || t.pic ? `<div class="muted xs">${t.pic ? esc(t.pic) : ''}${t.pic && t.tenggat ? ' · ' : ''}${t.tenggat ? `tenggat ${fmtDate(t.tenggat)}` : ''}</div>` : ''}</div>
          ${canEdit() ? `<button type="button" class="btn ghost icon sm" data-act="todoEdit" data-job="${j.id}" data-id="${t.id}" aria-label="Ubah tugas">${icon('edit', 'sm')}</button>` : ''}</li>`).join('')}</ul>` : emptyState('Belum ada tugas.')}
      </section>
      <section class="card" aria-labelledby="h-notes">
        <div class="card-head"><div><h2 id="h-notes">Catatan</h2><p class="muted small">Catatan kerja, hasil rapat, informasi penting.</p></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="noteNew" data-job="${j.id}">${icon('plus', 'sm')}Catatan</button>` : ''}</div>
        ${j.notes.length ? [...j.notes].reverse().map(n => { const long = (n.teks || '').length > 700; const open = state.ui.expanded.has(n.id); return `<article class="note"><div class="row between" style="align-items:flex-start"><h3>${esc(n.judul || 'Catatan')}</h3>${canEdit() ? `<button type="button" class="btn ghost icon sm" data-act="noteEdit" data-job="${j.id}" data-id="${n.id}" aria-label="Ubah catatan">${icon('edit', 'sm')}</button>` : ''}</div><div class="body${long && !open ? ' clamp' : ''}">${esc(n.teks)}</div>${long ? `<button type="button" class="btn ghost sm" data-act="expand" data-id="${n.id}" aria-expanded="${open}" style="margin-top:6px">${open ? 'Ringkas' : 'Tampilkan selengkapnya'}</button>` : ''}<div class="foot"><span>${esc(n.oleh || '')}</span><span>${fmtDateTime(n.diubah || n.dibuat)}</span>${n.sumber ? `<span>Sumber: ${esc(n.sumber)}</span>` : ''}</div></article>`; }).join('') : emptyState('Belum ada catatan.')}
      </section>
    </div>
    <div class="stack">
      <section class="card" aria-labelledby="h-links">
        <div class="card-head"><div><h2 id="h-links">Tautan</h2><p class="muted small">Aplikasi dan halaman yang sering dipakai.</p></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="linkNew" data-job="${j.id}">${icon('plus', 'sm')}Tautan</button>` : ''}</div>
        ${j.links.length ? `<ul class="list">${j.links.map(l => `<li>${icon('link', 'sm')}<div class="li-main"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">${esc(l.label || l.url)}</a><div class="muted xs" style="overflow-wrap:anywhere">${esc(l.url)}</div></div>${canEdit() ? `<button type="button" class="btn ghost icon sm" data-act="linkEdit" data-job="${j.id}" data-id="${l.id}" aria-label="Ubah tautan">${icon('edit', 'sm')}</button>` : ''}</li>`).join('')}</ul>` : emptyState('Belum ada tautan.')}
      </section>
    </div>
  </div>`;
}
function todoForm(j, t) {
  formDialog({
    title: 'Ubah tugas',
    fields: [{ name: 'teks', label: 'Tugas', type: 'textarea', rows: 3, required: true }, { name: 'pic', label: 'PIC (opsional)' }, { name: 'tenggat', label: 'Tenggat (opsional)', type: 'date' }, { name: 'selesai', label: 'Sudah selesai', type: 'checkbox' }],
    values: t,
    onSubmit: v => act(() => api('PATCH', `/api/jobs/${j.id}/todos/${t.id}`, v), 'Tugas disimpan.'),
    onDelete: () => act(() => api('DELETE', `/api/jobs/${j.id}/todos/${t.id}`), 'Tugas dipindahkan ke tempat sampah.'),
    deleteLabel: 'Hapus tugas'
  });
}
function noteForm(j, n) {
  formDialog({
    title: n ? 'Ubah catatan' : 'Catatan baru', wide: true,
    fields: [{ name: 'judul', label: 'Judul' }, { name: 'teks', label: 'Isi catatan', type: 'textarea', rows: 12, required: true }],
    values: n || {},
    onSubmit: v => act(() => (n ? api('PATCH', `/api/jobs/${j.id}/notes/${n.id}`, v) : api('POST', `/api/jobs/${j.id}/notes`, v)), 'Catatan disimpan.'),
    onDelete: n ? () => act(() => api('DELETE', `/api/jobs/${j.id}/notes/${n.id}`), 'Catatan dipindahkan ke tempat sampah.') : null,
    deleteLabel: 'Hapus catatan'
  });
}
function linkForm(j, l) {
  formDialog({
    title: l ? 'Ubah tautan' : 'Tautan baru',
    fields: [{ name: 'label', label: 'Nama tautan', required: true }, { name: 'url', label: 'Alamat (URL)', type: 'url', required: true, placeholder: 'https://' }],
    values: l || {},
    onSubmit: v => act(() => (l ? api('PATCH', `/api/jobs/${j.id}/links/${l.id}`, v) : api('POST', `/api/jobs/${j.id}/links`, v)), 'Tautan disimpan.'),
    onDelete: l ? () => act(() => api('DELETE', `/api/jobs/${j.id}/links/${l.id}`), 'Tautan dipindahkan ke tempat sampah.') : null,
    deleteLabel: 'Hapus tautan'
  });
}

// ---------------- Manual IKU ----------------
function jobManual(j) {
  return `<section class="card">
    <div class="card-head"><div><h2>Manual Indikator Kinerja</h2><p class="muted small">Definisi, formula, dan ketentuan IKU sesuai lembar Excel.</p></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="manualNew" data-job="${j.id}">${icon('plus', 'sm')}Tambah butir</button>` : ''}</div>
    ${j.manual.length ? `<dl class="manual">${j.manual.map(m => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd>${canEdit() ? `<button type="button" class="btn ghost icon sm" data-act="manualEdit" data-job="${j.id}" data-id="${m.id}" aria-label="Ubah ${esc(m.label)}">${icon('edit', 'sm')}</button>` : '<span></span>'}</div>`).join('')}</dl>` : emptyState('Belum ada isi manual.')}
  </section>`;
}
function manualForm(j, m) {
  formDialog({
    title: m ? `Ubah: ${m.label}` : 'Tambah butir manual', wide: true,
    fields: [{ name: 'label', label: 'Butir', required: true }, { name: 'value', label: 'Isi', type: 'textarea', rows: 12 }],
    values: m || {},
    onSubmit: v => {
      const list = m ? j.manual.map(x => (x.id === m.id ? { ...x, ...v } : x)) : [...j.manual, v];
      return act(() => api('PATCH', `/api/jobs/${j.id}`, { manual: list }), 'Manual disimpan.');
    },
    onDelete: m ? () => act(() => api('PATCH', `/api/jobs/${j.id}`, { manual: j.manual.filter(x => x.id !== m.id) }), 'Butir manual dihapus (versi sebelumnya ada di cadangan otomatis).') : null,
    deleteLabel: 'Hapus butir'
  });
}

// ---------------- Lampiran ----------------
// Dokumen teks yang mengumpan pekerjaan ini (dicocokkan dari pola nama dokumen asli).
function jobTeks(j) {
  const y = yearOf(j), idx = state.teksIdx[y];
  if (idx === undefined || idx === null) return loading();
  if (idx.galat) return emptyState(esc(idx.galat));
  const pola = j.sumberTeks.flatMap(p => { try { return [new RegExp(p, 'i')]; } catch { return []; } });
  const docs = new Map();
  for (const x of idx) if (pola.some(r => r.test(x.sumber))) (docs.get(x.sumber) || docs.set(x.sumber, []).get(x.sumber)).push(x);
  const cari = state.ui.search.jobdoc || '', q = cari.trim().toLowerCase();
  const list = [...docs].filter(([s]) => !q || s.toLowerCase().includes(q));
  const link = (x, l) => `<a class="btn ghost sm" href="#/teks/${y}/${encodeURIComponent(x.keluaran)}">${x.kunci ? icon('lock', 'sm') : ''}${esc(l)}</a>`;
  const baris = list.slice(0, 200).map(([s, v]) => `<li style="align-items:flex-start">${icon('file', 'sm')}<div class="li-main"><div class="small" style="overflow-wrap:anywhere">${esc(s.split('/').pop())}</div><div class="muted xs" style="overflow-wrap:anywhere">${esc(s.split('/').slice(0, -1).join(' / '))}</div><div class="row" style="margin-top:4px">${v.map(x => link(x, x.sheet || 'Buka')).join('')}</div></div></li>`).join('');
  return `<section class="card" aria-labelledby="h-teks"><div class="card-head"><div><h2 id="h-teks">Dokumen dari folder ${y}</h2><p class="muted small">${list.length} dari ${docs.size} dokumen${list.length > 200 ? ' · tampil 200 pertama, persempit dengan pencarian' : ''}</p></div></div>
    <label class="search"><span class="sr-only">Cari dokumen pekerjaan</span>${icon('search')}<input class="input" type="search" placeholder="Cari nama dokumen…" value="${esc(cari)}" data-search="jobdoc"></label>
    ${list.length ? `<ul class="list" style="margin-top:8px">${baris}</ul>` : emptyState('Tidak ada dokumen yang cocok.')}</section>`;
}

function jobFiles(j) {
  const imgs = j.attachments.filter(a => /^image\//.test(a.tipe));
  const others = j.attachments.filter(a => !/^image\//.test(a.tipe));
  const terms = (j.dokumenTerkait || []).map(s => s.toLowerCase());
  const related = state.files && terms.length ? state.files.filter(f => yearOf(f) === yearOf(j) && terms.some(t => f.path.toLowerCase().includes(t) || `${f.tahun}/${f.path}`.toLowerCase().includes(t))) : [];
  return `<div class="stack">
    <section class="card" aria-labelledby="h-att">
      <div class="card-head"><div><h2 id="h-att">Lampiran pekerjaan</h2><p class="muted small">Gambar dari Excel dan berkas yang diunggah. Ukuran maksimal per berkas mengikuti pengaturan server.</p></div>
        ${canEdit() ? `<div><input type="file" id="up-${j.id}" multiple hidden data-change="upload" data-job="${j.id}"><button type="button" class="btn" data-act="pickFile" data-for="up-${j.id}">${icon('upload')}Unggah berkas</button></div>` : ''}</div>
      ${imgs.length ? `<div class="gallery">${imgs.map(a => `<button type="button" class="thumb" data-act="attOpen" data-job="${j.id}" data-id="${a.id}"><img src="${attUrl(a.file)}" alt="${esc(a.nama)}" loading="lazy"><div class="cap">${esc(a.nama)}${a.sumber ? `<div class="muted xs">${esc(a.sumber)}</div>` : ''}</div></button>`).join('')}</div>` : ''}
      ${others.length ? `<div style="margin-top:${imgs.length ? 16 : 0}px">${others.map(a => `<div class="file-row"><div class="file-ico ${esc((a.nama.split('.').pop() || '').toLowerCase())}" aria-hidden="true">${esc((a.nama.split('.').pop() || 'file').slice(0, 4))}</div><div class="file-main"><div class="name">${esc(a.nama)}</div><div class="muted xs">${fmtSize(a.ukuran || 0)} · ${esc(a.oleh || '')} · ${fmtDate(a.dibuat)}</div></div><div class="row" style="flex-wrap:nowrap"><a class="btn secondary icon sm" href="${attUrl(a.file, true)}" aria-label="Unduh ${esc(a.nama)}">${icon('download', 'sm')}</a>${canEdit() ? `<button type="button" class="btn ghost icon sm" data-act="attEdit" data-job="${j.id}" data-id="${a.id}" aria-label="Ubah lampiran ${esc(a.nama)}">${icon('edit', 'sm')}</button>` : ''}</div></div>`).join('')}</div>` : ''}
      ${!j.attachments.length ? emptyState('Belum ada lampiran.') : ''}
    </section>
    ${terms.length && !(GH_MODE && state.files && !state.files.some(f => yearOf(f) === yearOf(j))) ? `<section class="card" aria-labelledby="h-rel"><div class="card-head"><div><h2 id="h-rel">Dokumen terkait dari folder ${yearOf(j)}</h2><p class="muted small">Format surat dan dokumen yang berhubungan dengan pekerjaan ini.</p></div><a class="btn secondary sm" href="#/dokumen">Semua dokumen ${icon('right', 'sm')}</a></div>${!state.files ? loading() : related.length ? related.map(fileRow).join('') : emptyState('Tidak ada dokumen terkait.')}</section>` : ''}
  </div>`;
}
function attDialog(j, a) {
  const dlg = openDialog({
    title: a.nama, wide: true,
    body: `<div class="lightbox"><img src="${attUrl(a.file)}" alt="${esc(a.nama)}"></div>${a.sumber ? `<p class="muted xs" style="margin-top:8px">Sumber: ${esc(a.sumber)}</p>` : ''}`,
    foot: `${canEdit() ? `<button type="button" class="btn ghost left" data-rename>${icon('edit')}Ubah nama</button>` : ''}<a class="btn secondary" href="${attUrl(a.file)}" target="_blank" rel="noopener">${icon('external')}Buka ukuran penuh</a><a class="btn" href="${attUrl(a.file, true)}">${icon('download')}Unduh</a>`
  });
  $('[data-rename]', dlg)?.addEventListener('click', () => { dlg.close(); attEditForm(j, a); });
}
function attEditForm(j, a) {
  formDialog({
    title: 'Ubah lampiran', fields: [{ name: 'nama', label: 'Nama / keterangan', required: true }], values: a,
    onSubmit: v => act(() => api('PATCH', `/api/jobs/${j.id}/attachments/${a.id}`, v), 'Lampiran disimpan.'),
    onDelete: () => act(() => api('DELETE', `/api/jobs/${j.id}/attachments/${a.id}`), 'Lampiran dipindahkan ke tempat sampah.'),
    deleteLabel: 'Hapus lampiran'
  });
}

// ---------------- Info pekerjaan, target, parameter ----------------
function jobForm(j) {
  formDialog({
    title: j ? 'Ubah info pekerjaan' : 'Pekerjaan baru', wide: true,
    fields: [
      { name: 'nama', label: 'Nama pekerjaan', required: true },
      { name: 'kode', label: 'Kode', placeholder: 'mis. 01a-C atau R-09' },
      ...(j ? [{ name: 'singkat', label: 'Nama singkat (untuk menu)' }] : [{ name: 'jenis', label: 'Jenis', type: 'select', options: [{ value: 'Rutin', label: 'Pekerjaan rutin' }, { value: 'IKU', label: 'Indikator Kinerja Utama' }], required: true }]),
      { name: 'pic', label: 'PIC', help: 'Pisahkan dengan koma bila lebih dari satu.' },
      { name: 'ringkasan', label: 'Ringkasan', type: 'textarea', rows: 3 },
      ...(j?.jenis === 'IKU' ? [{ name: 'sasaranStrategis', label: 'Sasaran strategis', type: 'textarea', rows: 2 }, { name: 'indikator', label: 'Indikator kinerja', type: 'textarea', rows: 2 }] : [])
    ],
    values: j ? { ...j, pic: j.pic.join(', ') } : { jenis: 'Rutin' },
    onSubmit: async v => {
      v.pic = String(v.pic || '').split(',').map(s => s.trim()).filter(Boolean);
      const r = await act(() => (j ? api('PATCH', `/api/jobs/${j.id}`, v) : api('POST', '/api/jobs', { ...v, tahun: curYear() })), j ? 'Info pekerjaan disimpan.' : 'Pekerjaan dibuat.');
      if (!j && r?.id) location.hash = `#/pekerjaan/${encodeURIComponent(r.id)}/alur`;
    },
    onDelete: j ? async () => { await act(() => api('DELETE', `/api/jobs/${j.id}`), 'Pekerjaan dipindahkan ke tempat sampah.'); location.hash = '#/'; } : null,
    deleteLabel: 'Hapus pekerjaan'
  });
}
function targetsForm(j) {
  const rows = j.targets.map(t => ({ ...t }));
  const row = (t, i) => `<tr data-i="${i}"><td><label class="sr-only" for="tp-${i}">Periode</label><input class="input" id="tp-${i}" data-k="periode" value="${esc(t.periode)}"></td><td><label class="sr-only" for="tt-${i}">Target (%)</label><input class="input" id="tt-${i}" data-k="target" type="number" step="any" inputmode="decimal" value="${isNum(t.target) ? +(t.target * 100).toFixed(4) : ''}"></td><td><label class="sr-only" for="tc-${i}">Capaian (%)</label><input class="input" id="tc-${i}" data-k="capaian" type="number" step="any" inputmode="decimal" value="${isNum(t.capaian) ? +(t.capaian * 100).toFixed(4) : ''}"></td><td><button type="button" class="btn ghost icon sm" data-rm aria-label="Hapus periode">${icon('trash', 'sm')}</button></td></tr>`;
  const dlg = openDialog({
    title: 'Perbarui target & capaian', wide: true,
    body: `<p class="muted small" style="margin-bottom:12px">Isi dalam persen, contoh 75 untuk 75%. Kosongkan capaian bila belum ada.</p><div class="table-wrap" style="max-height:none"><table class="data"><thead><tr><th>Periode</th><th>Target (%)</th><th>Capaian (%)</th><th><span class="sr-only">Tindakan</span></th></tr></thead><tbody data-rows>${rows.map(row).join('')}</tbody></table></div><button type="button" class="btn secondary sm" data-add style="margin-top:10px">${icon('plus', 'sm')}Tambah periode</button>`,
    foot: `<button type="button" class="btn secondary" data-close>Batal</button><button type="button" class="btn" data-save>${icon('check')}Simpan</button>`
  });
  const tb = $('[data-rows]', dlg);
  const sync = () => $$('tr', tb).forEach(tr => { const t = rows[+tr.dataset.i]; const g = k => $(`[data-k=${k}]`, tr).value; t.periode = g('periode'); const tv = g('target'), cv = g('capaian'); t.target = tv === '' ? null : Number(tv) / 100; const nc = cv === '' ? null : Number(cv) / 100; if (nc !== t.capaian) t.capaianTeks = ''; t.capaian = nc; });
  tb.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; sync(); rows.splice(+b.closest('tr').dataset.i, 1); tb.innerHTML = rows.map(row).join(''); });
  $('[data-add]', dlg).onclick = () => { sync(); rows.push({ periode: '', target: null, capaian: null }); tb.innerHTML = rows.map(row).join(''); $$('[data-k=periode]', tb).pop()?.focus(); };
  $('[data-save]', dlg).onclick = async () => { sync(); try { await act(() => api('PATCH', `/api/jobs/${j.id}`, { targets: rows.filter(r => r.periode.trim()) }), 'Target dan capaian disimpan.'); dlg.close(); } catch { /* toast */ } };
}
function paramsForm(j) {
  formDialog({
    title: 'Parameter perhitungan pengemasan',
    intro: esc(j.params._keterangan || ''),
    fields: [
      { name: 'targetAngkaMutlak', label: 'Target angka mutlak dokumen', type: 'number', required: true },
      { name: 'persenTargetIKU', label: 'Target capaian IKU', type: 'percent', required: true, help: 'Contoh 60 untuk 60%.' },
      { name: 'alokasiNonKeberatan', label: 'Alokasi dokumen Nonkeberatan', type: 'number' },
      { name: 'dokumenDikembalikan', label: 'Jumlah dokumen dikembalikan UPDDP', type: 'number', help: '0 dokumen = bobot 120% · 1–50 = 100% · lebih dari 50 = 78%' }
    ],
    values: j.params,
    onSubmit: v => act(() => api('PATCH', `/api/jobs/${j.id}`, { params: v }), 'Parameter disimpan.')
  });
}
