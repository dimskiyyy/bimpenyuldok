/* Tahun baru, kegiatan berulang, dan tautan Google Drive. */
'use strict';

// pekerjaan di tahun tertentu yang paling cocok untuk satu jenis kegiatan
function jobForKategori(kat, tahun) {
  const js = state.data.jobs.filter(j => yearOf(j) === Number(tahun));
  const hit = js.filter(j => agendaKategori({ nama: `${j.nama} ${j.singkat || ''}` }) === kat);
  return (hit.find(j => j.jenis === 'IKU') || hit[0])?.id || '';
}
const shiftYearText = (s, dari, ke) => String(s || '').replace(/\b20\d\d\b/g, x => String(Number(x) + ke - dari));

// ---------- buka tahun baru ----------
function openYearDialog(tahunAwal) {
  const years = yearList();
  const next = tahunAwal || Math.max(...years) + 1;
  const withJobs = [...new Set(state.data.jobs.map(yearOf))].sort();
  formDialog({
    title: 'Buka tahun baru',
    intro: 'Pekerjaan dari tahun sumber disalin sebagai kerangka: alur kerja, panduan, catatan, tautan, dan struktur tabel ikut; status langkah, target, capaian, dan isi data dikosongkan untuk tahun baru. Data tahun lama tidak berubah.',
    fields: [
      { name: 'tahun', label: 'Tahun yang dibuka', type: 'number', required: true },
      { name: 'dari', label: 'Salin pekerjaan dari tahun', type: 'select', options: withJobs.map(y => ({ value: String(y), label: String(y) })), required: true }
    ],
    values: { tahun: next, dari: String(withJobs[withJobs.length - 1]) },
    submitLabel: 'Lanjut',
    onSubmit: v => new Promise(res => { setTimeout(() => pickJobsDialog(Number(v.tahun), Number(v.dari)), 0); res(); })
  });
}
function pickJobsDialog(tahun, dari) {
  const sudah = new Set(state.data.jobs.filter(j => yearOf(j) === tahun).map(j => j.asal).filter(Boolean));
  const src = jobsY(dari).filter(j => !sudah.has(j.id));
  formDialog({
    title: `Pekerjaan untuk ${tahun}`,
    intro: src.length ? `Centang pekerjaan ${dari} yang berlanjut di ${tahun}. Pekerjaan baru tetap bisa ditambah kapan saja.` : `Semua pekerjaan ${dari} sudah ada di ${tahun}. Tahun ${tahun} tetap akan dibuka.`,
    fields: src.map(j => ({ name: `j_${j.id}`, label: `${j.kode} · ${j.nama}`, type: 'checkbox' })),
    values: Object.fromEntries(src.map(j => [`j_${j.id}`, true])),
    submitLabel: `Buka ${tahun}`,
    onSubmit: async v => {
      const jobIds = src.filter(j => v[`j_${j.id}`]).map(j => j.id);
      await act(() => api('POST', '/api/years', { tahun, dari, jobIds }), `Tahun ${tahun} dibuka (${jobIds.length} pekerjaan disalin).`);
      setYear(tahun); render();
    }
  });
}

// ---------- kegiatan yang sama dengan tahun sebelumnya ----------
function pastAgendaDialog() {
  const y = curYear();
  const list = sortAgenda(state.data.agenda.filter(a => yearOf(a) !== y && !isProjected(a))).reverse();
  const row = a => `<li><div class="li-main"><div class="li-title">${esc(a.nama.split('\n')[0])}</div><div class="muted xs">${yearOf(a)} · ${esc(agendaWhen(a))}${a.tempat ? ` · ${esc(a.tempat.split('\n')[0])}` : ''}</div></div><button type="button" class="btn secondary sm" data-pick="${a.id}">Pakai</button></li>`;
  const dlg = openDialog({
    title: `Tambah kegiatan ${y} yang pernah dilakukan`,
    body: `<p class="muted small">Pilih kegiatan dari tahun lain. Isian (nama, jenis, tempat, PIC, pekerjaan) disalin; Anda hanya perlu mengisi tanggal ${y}.</p>
      <label class="search" style="margin:12px 0"><span class="sr-only">Cari kegiatan lama</span>${icon('search')}<input class="input" type="search" placeholder="Cari kegiatan, tempat…" data-past-q></label>
      <ul class="list past-list" style="max-height:52vh;overflow:auto">${list.map(row).join('')}</ul>`,
    foot: '<button type="button" class="btn secondary" data-close>Tutup</button>',
    wide: true
  });
  const q = $('[data-past-q]', dlg);
  q.focus();
  q.oninput = () => { const t = q.value.toLowerCase(); $('.past-list', dlg).innerHTML = list.filter(a => [a.nama, a.tempat, a.kategori, a.pic].join(' ').toLowerCase().includes(t)).map(row).join('') || '<li class="muted">Tidak ada yang cocok.</li>'; };
  dlg.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const a = state.data.agenda.find(x => x.id === b.dataset.pick);
    dlg.close();
    const kat = agendaKategori(a), dari = yearOf(a);
    setTimeout(() => agendaForm(null, {
      nama: shiftYearText(a.nama, dari, y), kategori: kat, tempat: a.tempat || '', waktu: a.waktu || '', pic: a.pic || '', periode: a.periode || '',
      rencana: a.tanggal ? `Seperti ${fmtDate(a.tanggal)}` : shiftYearText(a.rencana, dari, y), jobId: jobForKategori(kat, y), status: 'Belum', tahun: String(y),
      catatan: `Mengacu kegiatan ${dari}: ${a.nama.split('\n')[0]}${a.tanggal ? ` (${fmtDate(a.tanggal)})` : ''}.`
    }), 0);
  });
}

// ---------- tautan Google Drive ----------
function driveForm(x) {
  formDialog({
    title: x ? 'Ubah tautan Drive' : 'Tambah tautan Google Drive',
    intro: 'Simpan format surat dan dokumen di Google Drive kantor, lalu tempel tautan foldernya di sini. Pastikan folder dibagikan ke pegawai seksi.',
    fields: [
      { name: 'judul', label: 'Judul', required: true, placeholder: 'mis. Format surat 2027' },
      { name: 'url', label: 'Tautan (https://drive.google.com/…)', type: 'url', required: true },
      { name: 'tahun', label: 'Tahun', type: 'select', options: [...new Set([...yearList(), curYear()])].sort().map(t => ({ value: String(t), label: String(t) })), required: true },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', rows: 2 }
    ],
    values: x ? { ...x, tahun: String(x.tahun) } : { tahun: String(curYear()) },
    onSubmit: v => act(() => (x ? api('PATCH', `/api/drive/${x.id}`, v) : api('POST', '/api/drive', v)), 'Tautan disimpan.'),
    onDelete: x ? () => act(() => api('DELETE', `/api/drive/${x.id}`), 'Tautan dipindahkan ke tempat sampah.') : null,
    deleteLabel: 'Hapus tautan'
  });
}
function driveCard(y) {
  const links = (state.data.pengaturan?.drive || []).filter(d => Number(d.tahun) === y);
  return `<section class="card" aria-labelledby="h-drive" style="margin-bottom:16px"><div class="card-head"><div><h2 id="h-drive">Folder Google Drive ${y}</h2><p class="muted small">Format surat dan dokumen yang disimpan di Drive kantor.</p></div>${canEdit() ? `<button type="button" class="btn secondary sm" data-act="driveNew">${icon('plus', 'sm')}Tambah tautan</button>` : ''}</div>
    ${links.length ? `<ul class="list">${links.map(d => `<li>${icon('folder')}<div class="li-main"><a class="li-title" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.judul)} ${icon('external', 'sm')}</a>${d.keterangan ? `<div class="muted xs">${esc(d.keterangan)}</div>` : ''}</div>${canEdit() ? `<button type="button" class="btn ghost icon sm" data-act="driveEdit" data-id="${d.id}" aria-label="Ubah tautan ${esc(d.judul)}">${icon('edit')}</button>` : ''}</li>`).join('')}</ul>` : `<p class="muted small">Belum ada tautan Drive untuk ${y}.</p>`}
  </section>`;
}
