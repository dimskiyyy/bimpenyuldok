/* Generator Nota Dinas "Permohonan Penyediaan Surat Tugas" — tab "Buat surat" pada pekerjaan Surat Tugas.
   Isi: hari/tanggal, jam, lokasi, pegawai (dari daftar pegawai), kegiatan. Hasil: pratinjau A4, unduh Word,
   cetak/PDF, salin ke e-Office, dan riwayat permohonan yang tersimpan. */
'use strict';

const isSuratJob = j => /surat tugas/i.test(`${j?.nama || ''} ${j?.singkat || ''}`);
const ST_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ST_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const ST_DEF = {
  peran: 'Narasumber', yth: 'Kepala Bagian Umum', dari: 'Kepala Bidang Penyuluhan, Pelayanan, dan Hubungan Masyarakat',
  sifat: 'Segera', lampiran: '-', ttdJabatan: 'Kepala Bidang Penyuluhan, Pelayanan, dan Hubungan Masyarakat', ttdNama: '',
  tembusan: 'Kepala Kantor Wilayah Direktorat Jenderal Pajak Jakarta Pusat'
};
const ST_KOP = ['KEMENTERIAN KEUANGAN REPUBLIK INDONESIA', 'DIREKTORAT JENDERAL PAJAK', 'KANTOR WILAYAH DIREKTORAT JENDERAL PAJAK JAKARTA PUSAT'];
const ST_KOP_ALAMAT = ['MENARA DANAREKSA, JALAN MEDAN MERDEKA SELATAN NO. 14 JAKARTA PUSAT 10110', 'TELEPON (021) 3454070; FAKSIMILE (021) 3857202; LAMAN www.pajak.go.id;', 'LAYANAN INFORMASI DAN PENGADUAN KRING PAJAK (021) 1500200;', 'SUREL pengaduan@pajak.go.id; informasi@pajak.go.id'];

const stIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const stDate = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? new Date(`${iso}T00:00:00`) : null);
const stTgl = iso => { const d = stDate(iso); return d ? `${d.getDate()} ${ST_BULAN[d.getMonth()]} ${d.getFullYear()}` : ''; };
function stHariTanggal(a, b) {
  const x = stDate(a); if (!x) return '';
  const y = stDate(b);
  if (!y || b === a) return `${ST_HARI[x.getDay()]}, ${stTgl(a)}`;
  if (x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth()) return `${ST_HARI[x.getDay()]} s.d. ${ST_HARI[y.getDay()]}, ${x.getDate()} s.d. ${stTgl(b)}`;
  if (x.getFullYear() === y.getFullYear()) return `${ST_HARI[x.getDay()]}, ${x.getDate()} ${ST_BULAN[x.getMonth()]} s.d. ${ST_HARI[y.getDay()]}, ${stTgl(b)}`;
  return `${ST_HARI[x.getDay()]}, ${stTgl(a)} s.d. ${ST_HARI[y.getDay()]}, ${stTgl(b)}`;
}
const stJam = v => String(v || '').replace(':', '.');
const stWaktu = d => (d.jamMulai ? `pukul ${stJam(d.jamMulai)} s.d. ${d.jamSelesai ? stJam(d.jamSelesai) : 'selesai'}` : '');
const stHal = d => `Permohonan Penyediaan Surat Tugas ${d.peran ? `${d.peran} ` : ''}${d.kegiatan || '…'}`;
const stPegawai = () => state.data?.pengaturan?.pegawai || [];
const stSaved = () => state.data?.suratTugas || [];

function stNewDraft(j) {
  const last = [...stSaved()].sort((a, b) => String(b.dibuat).localeCompare(String(a.dibuat)))[0] || {};
  const keep = Object.fromEntries(Object.keys(ST_DEF).map(k => [k, last[k] || ST_DEF[k]]));
  return { ...keep, kegiatan: '', tanggal: '', tanggalAkhir: '', jamMulai: '', jamSelesai: '', tempat: '', alamat: '', nomor: '', tanggalNd: stIso(new Date()), hal: '', dasarInstansi: '', dasarNomor: '', dasarTanggal: '', dasarHal: '', pegawaiIds: [], pegawaiSnap: [], jobId: j.id, _id: null };
}
function stDraft(j) { state.st ||= {}; return (state.st[j.id] ||= stNewDraft(j)); }
// pegawai terpilih: pakai data terbaru dari daftar; bila sudah dihapus dari daftar, pakai salinan yang tersimpan
function stPicked(d) {
  const list = stPegawai();
  return d.pegawaiIds.map(id => list.find(p => p.id === id) || d.pegawaiSnap.find(p => p.id === id)).filter(Boolean);
}
function stPayload(d) {
  const o = {};
  for (const k of ['kegiatan', 'peran', 'tanggal', 'tanggalAkhir', 'jamMulai', 'jamSelesai', 'tempat', 'alamat', 'nomor', 'tanggalNd', 'yth', 'dari', 'sifat', 'lampiran', 'hal', 'dasarInstansi', 'dasarNomor', 'dasarTanggal', 'dasarHal', 'ttdJabatan', 'ttdNama', 'tembusan', 'jobId']) o[k] = d[k] || '';
  o.pegawai = stPicked(d).map(p => ({ id: p.id, nama: p.nama, nip: p.nip, pangkat: p.pangkat, jabatan: p.jabatan, unit: p.unit }));
  return o;
}
function stMissing(d) {
  const m = [];
  if (!d.kegiatan.trim()) m.push('nama kegiatan');
  if (!d.tanggal) m.push('tanggal tugas');
  if (!d.tempat.trim()) m.push('lokasi');
  if (!d.pegawaiIds.length) m.push('pegawai');
  return m;
}

// ---------- isi surat (dipakai untuk pratinjau, Word, cetak, dan salin) ----------
function stLetterHtml(d) {
  const e = v => esc(v || '');
  const tahunNd = (d.tanggalNd || d.tanggal || '').slice(0, 4) || String(curYear());
  const nomor = d.nomor || `ND-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;/WPJ.065/${tahunNd}`;
  const peg = stPicked(d);
  const para = d.dasarInstansi || d.dasarNomor || d.dasarHal
    ? `Sehubungan dengan Surat ${e(d.dasarInstansi) || '…'}${d.dasarNomor ? ` nomor ${e(d.dasarNomor)}` : ''}${d.dasarTanggal ? ` tanggal ${stTgl(d.dasarTanggal)}` : ''}${d.dasarHal ? ` hal ${e(d.dasarHal)}` : ''}, bersama ini kami mengajukan permohonan penyediaan Surat Tugas untuk pegawai:`
    : `Dalam rangka pelaksanaan kegiatan ${e(d.kegiatan) || '…'}, bersama ini kami mengajukan permohonan penyediaan Surat Tugas untuk pegawai:`;
  const F = 'font-family:Arial,Helvetica,sans-serif;';
  const td = 'padding:2px 6px;vertical-align:top;';
  const cell = 'border:1px solid #000;padding:4px 6px;vertical-align:top;';
  const head = 'border:1px solid #000;padding:6px;background:#2E74B5;color:#FFFF00;font-weight:bold;text-align:center;';
  const meta = (k, v) => `<tr><td style="${td}width:95px">${k}</td><td style="${td}width:12px">:</td><td style="${td}">${v}</td></tr>`;
  return `<div class="st-doc" style="${F}font-size:11pt;line-height:1.5;color:#000">
  <div style="text-align:center;line-height:1.25;border-bottom:2px solid #000;padding-bottom:6px">
    <div style="font-size:13pt;font-weight:bold">${ST_KOP[0]}</div>
    <div style="font-size:11pt;font-weight:bold">${ST_KOP[1]}</div>
    <div style="font-size:11pt;font-weight:bold">${ST_KOP[2]}</div>
    ${ST_KOP_ALAMAT.map(x => `<div style="font-size:7pt">${x}</div>`).join('')}
  </div>
  <p style="text-align:center;margin:18px 0 14px;line-height:1.3">NOTA DINAS<br>NOMOR ${nomor}</p>
  <table style="border-collapse:collapse;width:100%;${F}font-size:11pt;line-height:1.3">
    ${meta('Yth.', e(d.yth))}${meta('Dari', e(d.dari))}${meta('Sifat', e(d.sifat))}${meta('Lampiran', e(d.lampiran))}
    ${meta('Hal', e(d.hal || stHal(d)))}${meta('Tanggal', stTgl(d.tanggalNd))}
  </table>
  <div style="border-top:1px solid #000;margin:4px 0 12px"></div>
  <p style="text-indent:40px;text-align:justify;margin:0 0 12px">${para}</p>
  <table style="border-collapse:collapse;width:100%;${F}font-size:11pt;line-height:1.4;margin:6px 0 14px">
    <tr><th style="${head}width:34px">No</th><th style="${head}">Nama/NIP</th><th style="${head}">Pangkat/Golongan</th><th style="${head}">Jabatan</th><th style="${head}">Unit Kerja</th></tr>
    <tr>${['(1)', '(2)', '(3)', '(4)', '(5)'].map(x => `<td style="${head}padding:2px">${x}</td>`).join('')}</tr>
    ${peg.length ? peg.map((p, i) => `<tr><td style="${cell}text-align:center;font-weight:bold">${i + 1}</td><td style="${cell}">${e(p.nama)}${p.nip ? `<br>/${e(p.nip)}` : ''}</td><td style="${cell}">${e(p.pangkat)}</td><td style="${cell}">${e(p.jabatan)}</td><td style="${cell}">${e(p.unit)}</td></tr>`).join('') : `<tr><td style="${cell}" colspan="5"><i>Pilih pegawai yang ditugaskan</i></td></tr>`}
  </table>
  <p style="margin:0 0 6px">untuk melaksanakan kegiatan tersebut pada:</p>
  <table style="border-collapse:collapse;width:100%;${F}font-size:11pt;line-height:1.5;margin-bottom:14px">
    <tr><td style="${td}width:120px">hari, tanggal</td><td style="${td}width:12px">:</td><td style="${td}">${stHariTanggal(d.tanggal, d.tanggalAkhir) || '…'},</td></tr>
    <tr><td style="${td}">waktu</td><td style="${td}">:</td><td style="${td}">${stWaktu(d) || '…'},</td></tr>
    <tr><td style="${td}">tempat</td><td style="${td}">:</td><td style="${td}">${e(d.tempat) || '…'}${d.alamat ? `<br>${e(d.alamat).replace(/\n/g, '<br>')}` : ''}</td></tr>
    <tr><td style="${td}">agenda</td><td style="${td}">:</td><td style="${td}">${e(d.kegiatan) || '…'}</td></tr>
  </table>
  <p style="margin:0 0 24px">Demikian kami sampaikan. Atas perkenan Bapak, kami ucapkan terima kasih.</p>
  <table style="border-collapse:collapse;width:100%;${F}font-size:11pt;line-height:1.3"><tr><td style="width:55%"></td><td style="vertical-align:top">${e(d.ttdJabatan).replace(/,\s*/, ',<br>')}<br><br><span style="color:#999;font-size:9pt">Ditandatangani secara elektronik</span><br>${e(d.ttdNama) || '<span style="color:#999">(nama penandatangan)</span>'}</td></tr></table>
  ${d.tembusan ? `<p style="margin:28px 0 0;line-height:1.3">Tembusan:<br>${e(d.tembusan).replace(/\n/g, '<br>')}</p>` : ''}
</div>`;
}

// ---------- halaman ----------
function stField(name, label, d, o = {}) {
  const id = `st-${name}`;
  const v = d[name] ?? '';
  const req = o.required ? ' <span aria-hidden="true" style="color:var(--color-destructive)">*</span>' : '';
  const input = o.type === 'textarea'
    ? `<textarea class="input" id="${id}" name="${name}" rows="${o.rows || 2}"${o.placeholder ? ` placeholder="${esc(o.placeholder)}"` : ''}>${esc(v)}</textarea>`
    : o.type === 'select'
      ? `<select class="input" id="${id}" name="${name}">${o.options.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`
      : `<input class="input" id="${id}" name="${name}" type="${o.type || 'text'}" value="${esc(v)}"${o.placeholder ? ` placeholder="${esc(o.placeholder)}"` : ''}>`;
  return `<div class="field${o.cls ? ` ${o.cls}` : ''}"><label for="${id}">${esc(label)}${req}</label>${input}${o.help ? `<span class="help">${esc(o.help)}</span>` : ''}</div>`;
}
function stPegawaiPicker(d) {
  const q = (state.ui.search.stPeg || '').toLowerCase();
  const list = stPegawai();
  const shown = list.filter(p => !q || `${p.nama} ${p.nip} ${p.jabatan}`.toLowerCase().includes(q));
  const lost = d.pegawaiSnap.filter(p => d.pegawaiIds.includes(p.id) && !list.some(x => x.id === p.id));
  return `<div class="field"><div class="row between" style="gap:8px"><span class="label-like">Pegawai yang ditugaskan <span aria-hidden="true" style="color:var(--color-destructive)">*</span></span>${canEdit() ? `<button type="button" class="btn ghost sm" data-st-act="pegawaiKelola">${icon('users', 'sm')}Daftar pegawai</button>` : ''}</div>
    ${list.length ? `<label class="search" style="margin:6px 0"><span class="sr-only">Cari pegawai</span>${icon('search')}<input class="input" type="search" placeholder="Cari nama, NIP, atau jabatan…" value="${esc(state.ui.search.stPeg || '')}" data-st-search></label>
    <div class="st-peg" role="group" aria-label="Pilih pegawai">${shown.map(p => `<label class="st-peg-item"><input type="checkbox" data-st-peg="${esc(p.id)}"${d.pegawaiIds.includes(p.id) ? ' checked' : ''}><span><strong>${esc(p.nama)}</strong><span class="muted xs">${esc(p.jabatan || '')}${p.pangkat ? ` · ${esc(p.pangkat)}` : ''}</span></span></label>`).join('') || '<p class="muted small" style="padding:8px">Tidak ada yang cocok.</p>'}
    ${lost.map(p => `<label class="st-peg-item"><input type="checkbox" data-st-peg="${esc(p.id)}" checked><span><strong>${esc(p.nama)}</strong><span class="muted xs">sudah tidak ada di daftar pegawai</span></span></label>`).join('')}</div>
    <p class="muted xs" style="margin-top:4px" data-st-count>${d.pegawaiIds.length} dipilih</p>`
    : `<div class="alert info">${icon('info')}<div>Daftar pegawai masih kosong.${canEdit() ? ' Klik <strong>Daftar pegawai</strong> untuk menambahkan.' : ''}</div></div>`}</div>`;
}
function jobSurat(j) {
  const d = stDraft(j);
  const y = curYear();
  const riwayat = stSaved().filter(s => s.tahun === y).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  return `<div class="grid st-grid">
    <section class="card" aria-labelledby="h-st-form">
      <div class="card-head"><div><h2 id="h-st-form">${d._id ? 'Ubah permohonan' : 'Permohonan surat tugas baru'}</h2><p class="muted small">Isi kolom bertanda *; pratinjau di samping langsung diperbarui.</p></div>${d._id ? `<button type="button" class="btn ghost sm" data-st-act="baru">${icon('plus', 'sm')}Baru</button>` : ''}</div>
      <form class="form-grid" data-st-form novalidate>
        ${stField('kegiatan', 'Nama kegiatan / agenda', d, { type: 'textarea', required: true, placeholder: 'mis. Bimbingan Teknis Percepatan Pelaporan Progress Revitalisasi Sekolah Dasar Tahun 2026 Tahap 2' })}
        <div class="st-two">${stField('tanggal', 'Tanggal tugas', d, { type: 'date', required: true })}${stField('tanggalAkhir', 'Sampai tanggal', d, { type: 'date', help: 'Kosongkan bila satu hari' })}</div>
        <div class="st-two">${stField('jamMulai', 'Jam mulai', d, { type: 'time' })}${stField('jamSelesai', 'Jam selesai', d, { type: 'time', help: 'Kosongkan bila "s.d. selesai"' })}</div>
        ${stField('tempat', 'Lokasi bertugas', d, { required: true, placeholder: 'mis. Luminor Hotel Jakarta' })}
        ${stField('alamat', 'Alamat lokasi', d, { type: 'textarea', placeholder: 'Jalan, kelurahan, kecamatan, kota, kode pos' })}
        ${stPegawaiPicker(d)}
        <details class="st-more"${d.dasarInstansi || d.nomor || d.ttdNama ? ' open' : ''}><summary>Detail lain: dasar surat, nomor, penandatangan</summary>
          <div class="form-grid" style="margin-top:12px">
            ${stField('peran', 'Peran pegawai', d, { type: 'select', options: ['Narasumber', 'Pendamping', 'Peserta', 'Panitia', 'Petugas'] })}
            <p class="muted xs" style="margin:-4px 0 0">Dasar surat (undangan) — kosongkan bila tidak ada:</p>
            ${stField('dasarInstansi', 'Pengirim undangan', d, { placeholder: 'mis. Kementerian Pendidikan Dasar dan Menengah (Kemendikdasmen)' })}
            <div class="st-two">${stField('dasarNomor', 'Nomor surat undangan', d)}${stField('dasarTanggal', 'Tanggal surat undangan', d, { type: 'date' })}</div>
            ${stField('dasarHal', 'Hal surat undangan', d, { type: 'textarea' })}
            <div class="st-two">${stField('nomor', 'Nomor Nota Dinas', d, { placeholder: 'Kosongkan bila diisi e-Office' })}${stField('tanggalNd', 'Tanggal Nota Dinas', d, { type: 'date' })}</div>
            ${stField('hal', 'Hal Nota Dinas', d, { type: 'textarea', placeholder: stHal(d), help: 'Kosongkan agar dibuat otomatis' })}
            <div class="st-two">${stField('yth', 'Yth.', d)}${stField('sifat', 'Sifat', d)}</div>
            ${stField('dari', 'Dari', d)}
            ${stField('ttdJabatan', 'Jabatan penandatangan', d, { help: 'Tambahkan "Plt." bila perlu' })}
            ${stField('ttdNama', 'Nama penandatangan', d)}
            ${stField('tembusan', 'Tembusan', d, { type: 'textarea' })}
          </div>
        </details>
      </form>
      <div class="st-actions">
        ${canEdit() ? `<button type="button" class="btn" data-st-act="simpan">${icon('check')}${d._id ? 'Simpan perubahan' : 'Simpan ke riwayat'}</button>` : ''}
        <button type="button" class="btn secondary" data-st-act="word">${icon('download')}Unduh Word</button>
        <button type="button" class="btn secondary" data-st-act="cetak">${icon('file')}Cetak / PDF</button>
        <button type="button" class="btn ghost" data-st-act="salin">${icon('clip')}Salin isi surat</button>
      </div>
      <p class="muted xs" style="margin-top:8px">Hasil berupa konsep. Setelah diunduh atau disalin, lanjutkan penomoran dan tanda tangan elektronik di e-Office seperti biasa.</p>
    </section>
    <section class="card st-preview-card" aria-labelledby="h-st-prev">
      <div class="card-head"><div><h2 id="h-st-prev">Pratinjau</h2></div></div>
      <div class="st-paper" data-st-preview>${stLetterHtml(d)}</div>
    </section>
  </div>
  <section class="card" aria-labelledby="h-st-hist" style="margin-top:16px">
    <div class="card-head"><div><h2 id="h-st-hist">Riwayat permohonan ${y}</h2><p class="muted small">${riwayat.length} surat tersimpan. Buka untuk mengubah, atau gandakan untuk kegiatan serupa.</p></div></div>
    ${riwayat.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Tanggal tugas</th><th>Kegiatan</th><th>Pegawai</th><th>Lokasi</th><th><span class="sr-only">Tindakan</span></th></tr></thead><tbody>${riwayat.map(s => `<tr><td style="white-space:nowrap">${esc(stHariTanggal(s.tanggal, s.tanggalAkhir))}</td><td>${esc(s.kegiatan)}</td><td>${s.pegawai.map(p => esc(p.nama)).join(', ')}</td><td>${esc(s.tempat)}</td><td class="actions" style="white-space:nowrap"><button type="button" class="btn ghost icon sm" data-st-act="buka" data-id="${s.id}" aria-label="Buka ${esc(s.kegiatan)}" title="Buka">${icon('edit')}</button><button type="button" class="btn ghost icon sm" data-st-act="duplikat" data-id="${s.id}" aria-label="Gandakan ${esc(s.kegiatan)}" title="Gandakan">${icon('plus')}</button>${canEdit() ? `<button type="button" class="btn ghost icon sm" data-st-act="hapus" data-id="${s.id}" aria-label="Hapus ${esc(s.kegiatan)}" title="Hapus">${icon('trash')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState('Belum ada permohonan tersimpan untuk tahun ini.')}
  </section>`;
}

// ---------- aksi ----------
const stJob = () => findJob(decodeURIComponent((location.hash.split('/')[2] || '')));
function stRefreshPreview(d) {
  const p = $('[data-st-preview]'); if (p) p.innerHTML = stLetterHtml(d);
  const c = $('[data-st-count]'); if (c) c.textContent = `${d.pegawaiIds.length} dipilih`;
  const hal = $('#st-hal'); if (hal) hal.placeholder = stHal(d);
}
function stCheck(d) {
  const m = stMissing(d);
  if (m.length) { toast(`Lengkapi dulu: ${m.join(', ')}.`, 'error'); return false; }
  return true;
}
const stFileName = d => `Permohonan ST ${(d.kegiatan || 'kegiatan').replace(/[\\/:*?"<>|\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim()} ${d.tanggal || ''}`.trim();
function stDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function stLoad(j, s, dup) {
  const d = stNewDraft(j);
  for (const k of Object.keys(d)) if (k in s && !['pegawai', 'jobId'].includes(k)) d[k] = s[k] ?? '';
  d.pegawaiIds = s.pegawai.map(p => p.id); d.pegawaiSnap = s.pegawai;
  d._id = dup ? null : s.id;
  if (dup) { d.nomor = ''; d.tanggalNd = stIso(new Date()); d.tanggal = ''; d.tanggalAkhir = ''; }
  state.st[j.id] = d;
  render({ keepScroll: false });
  if (dup) toast('Disalin ke formulir. Isi tanggal tugas yang baru.');
}
const ST_ACTIONS = {
  baru(j) { state.st[j.id] = stNewDraft(j); render({ keepScroll: true }); },
  async simpan(j) {
    const d = stDraft(j); if (!stCheck(d)) return;
    try {
      const r = d._id ? await api('PATCH', `/api/surat-tugas/${d._id}`, stPayload(d)) : await api('POST', '/api/surat-tugas', stPayload(d));
      d._id = r.id; d.pegawaiSnap = r.pegawai;
      await loadData(); render({ keepScroll: true }); toast('Permohonan disimpan ke riwayat.');
    } catch (e) { toast(e.message, 'error'); }
  },
  word(j) {
    const d = stDraft(j); if (!stCheck(d)) return;
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(stFileName(d))}</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>@page Section1{size:21cm 29.7cm;margin:2cm 2.2cm 2cm 2.5cm}div.Section1{page:Section1}body{font-family:Arial,sans-serif;font-size:11pt}table{border-collapse:collapse}</style></head><body><div class="Section1">${stLetterHtml(d)}</div></body></html>`;
    stDownload(new Blob(['\ufeff', html], { type: 'application/msword' }), `${stFileName(d)}.doc`);
    toast('Berkas Word diunduh.');
  },
  cetak(j) {
    const d = stDraft(j); if (!stCheck(d)) return;
    let root = $('#st-print-root'); if (!root) { root = document.createElement('div'); root.id = 'st-print-root'; document.body.appendChild(root); }
    root.innerHTML = stLetterHtml(d);
    const title = document.title; document.title = stFileName(d);
    document.documentElement.classList.add('st-printing');
    const done = () => { document.documentElement.classList.remove('st-printing'); root.innerHTML = ''; document.title = title; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 1000); }, 50);
  },
  async salin(j) {
    const d = stDraft(j); if (!stCheck(d)) return;
    const html = stLetterHtml(d);
    const box = document.createElement('div'); box.innerHTML = html;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([box.innerText], { type: 'text/plain' }) })]);
      toast('Isi surat disalin. Tempel (Ctrl/Cmd+V) di e-Office atau Word.');
    } catch {
      box.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(box);
      const r = document.createRange(); r.selectNodeContents(box); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      const ok = document.execCommand('copy'); sel.removeAllRanges(); box.remove();
      toast(ok ? 'Isi surat disalin.' : 'Peramban menolak menyalin. Gunakan Unduh Word.', ok ? 'ok' : 'error');
    }
  },
  buka(j, el) { const s = stSaved().find(x => x.id === el.dataset.id); if (s) { stLoad(j, s, false); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
  duplikat(j, el) { const s = stSaved().find(x => x.id === el.dataset.id); if (s) { stLoad(j, s, true); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
  hapus(j, el) {
    const s = stSaved().find(x => x.id === el.dataset.id); if (!s) return;
    confirmDialog({ title: 'Hapus permohonan?', message: `${s.kegiatan} (${stHariTanggal(s.tanggal, s.tanggalAkhir)}) akan dipindahkan ke tempat sampah dan bisa dipulihkan.`, confirmLabel: 'Hapus', danger: true })
      .then(ok => ok && act(() => api('DELETE', `/api/surat-tugas/${s.id}`), 'Permohonan dipindahkan ke tempat sampah.').then(() => { const d = stDraft(j); if (d._id === s.id) d._id = null; }));
  },
  pegawaiKelola() { stPegawaiDialog(); }
};
function stPegawaiDialog() {
  const list = stPegawai();
  const dlg = openDialog({
    title: 'Daftar pegawai', wide: true,
    body: `<p class="muted small">Daftar ini dipakai untuk mengisi tabel pegawai di surat. Perubahan tidak mengubah surat yang sudah tersimpan.</p>
      <div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>Nama</th><th>NIP</th><th>Pangkat/Gol.</th><th>Jabatan</th><th><span class="sr-only">Tindakan</span></th></tr></thead><tbody>${list.map(p => `<tr><td><strong>${esc(p.nama)}</strong></td><td class="mono">${esc(p.nip)}</td><td>${esc(p.pangkat)}</td><td>${esc(p.jabatan)}</td><td class="actions"><button type="button" class="btn ghost icon sm" data-peg-edit="${esc(p.id)}" aria-label="Ubah ${esc(p.nama)}">${icon('edit')}</button></td></tr>`).join('') || `<tr><td colspan="5" class="muted">Belum ada pegawai.</td></tr>`}</tbody></table></div>`,
    foot: `<button type="button" class="btn secondary" data-close>Tutup</button><button type="button" class="btn" data-peg-new>${icon('plus')}Tambah pegawai</button>`
  });
  dlg.addEventListener('click', e => {
    const ed = e.target.closest('[data-peg-edit]'); const nw = e.target.closest('[data-peg-new]');
    if (!ed && !nw) return;
    dlg.close();
    stPegawaiForm(ed ? list.find(p => p.id === ed.dataset.pegEdit) : null);
  });
}
function stPegawaiForm(p) {
  formDialog({
    title: p ? `Ubah ${p.nama}` : 'Tambah pegawai',
    fields: [
      { name: 'nama', label: 'Nama lengkap', required: true },
      { name: 'nip', label: 'NIP', help: '18 digit, tanpa spasi.', maxlength: 21 },
      { name: 'pangkat', label: 'Pangkat/Golongan', placeholder: 'mis. Penata Muda Tk.I/IIIb' },
      { name: 'jabatan', label: 'Jabatan', placeholder: 'mis. Penyuluh Pajak Ahli Pertama' },
      { name: 'unit', label: 'Unit kerja' }
    ],
    values: p || { unit: 'Kanwil DJP Jakarta Pusat' },
    onSubmit: async v => {
      if (p) await api('PATCH', `/api/pegawai/${p.id}`, v); else await api('POST', '/api/pegawai', v);
      await loadData(); render({ keepScroll: true }); toast(p ? 'Data pegawai disimpan.' : 'Pegawai ditambahkan.');
      stPegawaiDialog();
    },
    onDelete: p ? async () => { await api('DELETE', `/api/pegawai/${p.id}`); await loadData(); render({ keepScroll: true }); toast('Pegawai dihapus dari daftar (bisa dipulihkan dari Tempat sampah).'); stPegawaiDialog(); } : null,
    deleteLabel: 'Hapus dari daftar'
  });
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-st-act]'); if (!el) return;
  e.preventDefault();
  const j = stJob(); const fn = ST_ACTIONS[el.dataset.stAct];
  if (fn && (j || el.dataset.stAct === 'pegawaiKelola')) Promise.resolve(fn(j, el)).catch(err => toast(err.message, 'error'));
});
document.addEventListener('input', e => {
  const form = e.target.closest('[data-st-form]');
  if (e.target.matches('[data-st-search]')) {
    state.ui.search.stPeg = e.target.value;
    const q = e.target.value.toLowerCase();
    for (const lab of document.querySelectorAll('.st-peg-item')) lab.hidden = !!q && !lab.textContent.toLowerCase().includes(q);
    return;
  }
  if (!form) return;
  const j = stJob(); if (!j) return;
  const d = stDraft(j);
  if (e.target.matches('[data-st-peg]')) {
    const id = e.target.dataset.stPeg;
    d.pegawaiIds = e.target.checked ? [...new Set([...d.pegawaiIds, id])] : d.pegawaiIds.filter(x => x !== id);
    const p = stPegawai().find(x => x.id === id); if (p && !d.pegawaiSnap.some(x => x.id === id)) d.pegawaiSnap.push(p);
  } else if (e.target.name && e.target.name in d) d[e.target.name] = e.target.value;
  stRefreshPreview(d);
});
document.addEventListener('change', e => { if (e.target.matches('[data-st-form] select, [data-st-form] input[type=date], [data-st-form] input[type=time]')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
