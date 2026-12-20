// Kalkulator IKU: simulasi capaian memakai rumus pada manual IKU di berkas Excel.
// Hasil hanya dihitung di layar; tidak ada data yang diubah atau disimpan.

// ---------- rumus (fungsi murni, angka persen ditulis sebagai pecahan) ----------
const kNum = v => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const kBagi = (a, b) => (kNum(a) !== null && kNum(b) > 0 ? Number(a) / Number(b) : null);
const kAda = (...x) => x.every(v => v !== null);

// 01a-C: komponen = 75% × realisasi/target + 25% × indeks survei/3,3; total = 35% PT + 35% SMA + 30% SMP (SD bagi piloting).
function hitungInklusi(v) {
  const komponen = (real, idx) => (kNum(real) === null ? null : 0.75 * Number(real) / 100 + 0.25 * (kNum(idx) || 0) / 3.3);
  const pt = komponen(v.ptReal, v.ptIdx), sma = komponen(v.smaReal, v.smaIdx), smp = komponen(v.smpReal, v.smpIdx);
  const tambahan = v.tambahan ? 0.2 : 0;
  return { pt, sma, smp, tambahan, total: kAda(pt, sma, smp) ? Math.min(1.2, 0.35 * pt + 0.35 * sma + 0.3 * smp + tambahan) : null };
}

// 01b-C: 30% rekrutmen (target 80%) + 40% pendayagunaan (target 60%) + 30% survei + tambahan; batas 120%.
function hitungRenjani(v) {
  const rek = kBagi(v.pendayagunaan, v.lulus);
  const piagam = ['perunggu', 'perak', 'emas', 'platinum'].reduce((s, k) => s + (kNum(v[k]) || 0), 0);
  const guna = kBagi(piagam, v.pendayagunaan);
  const responden = kNum(v.responden), indeks = kNum(v.indeks), target = kNum(v.targetIndeks);
  const porsi = responden === null ? null : Math.min(1, responden / 100);
  const prop = kAda(indeks, porsi) ? indeks * porsi : null;
  const capRek = rek === null ? null : Math.min(1, rek / 0.8);
  const capGuna = guna === null ? null : Math.min(1, guna / 0.6);
  const capSurvei = prop === null || !(target > 0) ? null : Math.min(1, prop / target);
  const bonusPiagam = (kNum(v.platinum) || 0) >= 1 ? 0.15 : (kNum(v.emas) || 0) >= 2 ? 0.1 : (kNum(v.perak) || 0) >= 3 ? 0.05 : 0;
  const bonusSurvei = responden >= 100 && indeks !== null && target > 0 && indeks >= target ? 0.05 : 0;
  const total = kAda(capRek, capGuna, capSurvei) ? Math.min(1.2, 0.3 * capRek + 0.4 * capGuna + 0.3 * capSurvei + bonusPiagam + bonusSurvei) : null;
  return { rek, guna, piagam, prop, capRek, capGuna, capSurvei, bonusPiagam, bonusSurvei, total };
}

// 01c-C: 80% realisasi monev (× poin ketepatan laporan) + 20% tindak lanjut rekomendasi tepat waktu.
function hitungMonev(v) {
  const laksana = kBagi(v.dilaksanakan, v.rencana);
  const poin = v.laporanTelat ? 0 : 1;
  const real = laksana === null ? null : Math.min(1, laksana) * poin;
  const tl = kBagi(v.tindakLanjut, v.rekomendasi);
  const capTl = tl === null ? null : Math.min(1, tl);
  return { real, poin, tl: capTl, total: kAda(real, capTl) ? 0.8 * real + 0.2 * capTl : null };
}

// 02a-C: 50% × (dokumen dikemas / target angka mutlak) + 50% × bobot mutu (0 kembali 120%, 1–50 100%, >50 78%).
function hitungKemas(v) {
  const rasio = kBagi(v.dikemas, v.target);
  const kembali = kNum(v.kembali);
  const bobot = kembali === null ? null : kembali === 0 ? 1.2 : kembali <= 50 ? 1 : 0.78;
  return { rasio, bobot, total: kAda(rasio, bobot) ? 0.5 * rasio + 0.5 * bobot : null };
}

// ---------- isian awal dari data pekerjaan ----------
const kPersen = v => (isNum(v) ? String(Math.round(Number(v) * 10000) / 100) : '');
const kIsi = v => (isNum(v) ? String(v) : '');

const IKU_KALK = [
  {
    kode: '01a', label: 'Inklusi', hitung: hitungInklusi,
    rumus: '35% perguruan tinggi + 35% SMA + 30% SMP (atau SD bagi lokasi piloting). Tiap komponen = 75% × realisasi/target + 25% × indeks survei/3,3.',
    awal(job) {
      const baris = tableById(job, 'tbl-01a-hitung-tw2')?.baris || [];
      const baca = i => {
        const f = String(baris[i]?.rumusExcel || '');
        const real = f.match(/75%\*\(?(\d+(?:\.\d+)?)/);
        const idx = f.match(/\((\d+(?:\.\d+)?)\/3\.3\)/);
        return real ? [real[1], idx ? idx[1] : '0'] : ['', ''];
      };
      const [ptReal, ptIdx] = baca(0), [smaReal, smaIdx] = baca(1), [smpReal, smpIdx] = baca(2);
      return { ptReal, ptIdx, smaReal, smaIdx, smpReal, smpIdx, tambahan: false };
    },
    isian: [
      ['ptReal', 'Perguruan tinggi: realisasi terhadap target tahapan (%)'], ['ptIdx', 'Perguruan tinggi: indeks survei (skala 5)'],
      ['smaReal', 'SMA: realisasi terhadap target mitra (%)'], ['smaIdx', 'SMA: indeks survei (skala 5)'],
      ['smpReal', 'SMP/SD: realisasi terhadap target mitra (%)'], ['smpIdx', 'SMP/SD: indeks survei (skala 5)'],
      ['tambahan', 'Tambahan 20% (tahap 5 tambahan atau magang MBMR)', 'check']
    ],
    rincian: h => [['Komponen perguruan tinggi', h.pt, 'bobot 35%'], ['Komponen SMA', h.sma, 'bobot 35%'], ['Komponen SMP/SD', h.smp, 'bobot 30%'], ['Tambahan', h.tambahan, 'syarat tertentu']]
  },
  {
    kode: '01b', label: 'Renjani', hitung: hitungRenjani,
    rumus: '30% rekrutmen + 40% pendayagunaan + 30% survei + tambahan piagam (platinum 15%, atau 2 emas 10%, atau 3 perak 5%) + 5% bila responden ≥ 100 dan indeks mencapai target. Maksimal 120%.',
    awal(job) {
      const r = tableById(job, 'tbl-01b-renjani-tw1')?.baris[0] || {};
      const o = { targetIndeks: '4.1' };
      ['lulus', 'pendayagunaan', 'perunggu', 'perak', 'emas', 'platinum', 'responden', 'indeks'].forEach(k => { o[k] = kIsi(r[k]); });
      return o;
    },
    isian: [
      ['lulus', 'Relawan lulus pelatihan'], ['pendayagunaan', 'Relawan melakukan pendayagunaan'],
      ['perunggu', 'Piagam perunggu'], ['perak', 'Piagam perak'], ['emas', 'Piagam emas'], ['platinum', 'Piagam platinum'],
      ['responden', 'Jumlah responden survei'], ['indeks', 'Indeks survei (skala 5)'], ['targetIndeks', 'Target indeks survei']
    ],
    catatan: 'Target indeks 4,1 diturunkan dari hasil ND-732/PJ.09/2026. Manual IKU di Excel menulis 4,2; ubah bila perlu.',
    rincian: h => [['Capaian rekrutmen', h.capRek, `${fmtPct(h.rek, 1)} dari target 80%`], ['Capaian pendayagunaan', h.capGuna, `${fmtNum(h.piagam)} piagam; ${fmtPct(h.guna, 1)} dari target 60%`], ['Capaian survei', h.capSurvei, `indeks proporsional ${fmtNum(h.prop, 2)}`], ['Tambahan piagam', h.bonusPiagam, ''], ['Tambahan survei', h.bonusSurvei, '']]
  },
  {
    kode: '01c', label: 'Monev', hitung: hitungMonev,
    rumus: '80% realisasi kegiatan monev + 20% tindak lanjut rekomendasi. Laporan lewat tanggal 7 setelah triwulan bernilai 0; tindak lanjut dihitung bila selesai dalam 21 hari.',
    awal: () => ({ dilaksanakan: '', rencana: '2', laporanTelat: false, tindakLanjut: '', rekomendasi: '' }),
    isian: [
      ['dilaksanakan', 'Unit kerja yang sudah dimonev'], ['rencana', 'Target unit kerja triwulan ini'],
      ['rekomendasi', 'Jumlah rekomendasi'], ['tindakLanjut', 'Rekomendasi ditindaklanjuti tepat waktu'],
      ['laporanTelat', 'Laporan monev terlambat disampaikan', 'check']
    ],
    rincian: h => [['Realisasi kegiatan', h.real, `bobot 80% · poin laporan ${h.poin}`], ['Tindak lanjut', h.tl, 'bobot 20%']]
  },
  {
    kode: '02a', label: 'Pengemasan', hitung: hitungKemas,
    rumus: '50% × (dokumen dikemas / target angka mutlak) + 50% × bobot indeks mutu (0 dokumen dikembalikan 120%, 1–50 dokumen 100%, lebih dari 50 dokumen 78%).',
    awal(job) {
      if (!job) return { dikemas: '', target: '', kembali: '0' };
      const c = pengemasanCalc(job);
      return { dikemas: c.total ? String(c.total) : '', target: c.target ? String(c.target) : '', kembali: String(c.kembali) };
    },
    isian: [['dikemas', 'Dokumen yang sudah dikemas'], ['target', 'Target angka mutlak'], ['kembali', 'Dokumen dikembalikan UPDDP']],
    rincian: h => [['Rasio dikemas', h.rasio, 'bobot 50%'], ['Bobot indeks mutu', h.bobot, 'bobot 50%']]
  }
];

const kalkJob = d => jobsY().find(j => String(j.kode).startsWith(d.kode));
function kalkNilai(d) {
  const kunci = `${curYear()}-${d.kode}`;
  state.kalk ||= {};
  return (state.kalk[kunci] ||= d.awal(kalkJob(d)));
}

function kalkHasil(d) {
  const h = d.hitung(kalkNilai(d));
  const job = kalkJob(d);
  const target = (job?.targets || []).filter(t => /^TW /.test(t.periode) && isNum(t.target));
  if (h.total === null) return `<div class="stat highlight"><div class="label">Hasil</div><div class="value">—</div><div class="sub">Lengkapi isian untuk melihat hasil.</div></div>`;
  return `${statBox('Hasil perhitungan', fmtPct(h.total), `IKU ${esc(d.kode)}-C · ${curYear()}`, true)}
    <ul class="list" style="margin-top:12px">${d.rincian(h).map(([l, n, s]) => `<li><div class="li-main"><div class="small" style="font-weight:700">${esc(l)}</div>${s ? `<div class="muted xs">${esc(s)}</div>` : ''}</div><span class="small nowrap" style="font-weight:700">${fmtPct(n)}</span></li>`).join('')}</ul>
    ${target.length ? `<h3 style="margin-top:20px">Dibandingkan target</h3><ul class="list" style="margin-top:4px">${target.map(t => { const ok = h.total + 1e-9 >= Number(t.target); return `<li><div class="li-main"><div class="small">${esc(t.periode)} · target ${fmtPct(t.target)}</div></div><span class="badge ${ok ? 'success' : 'warning'}">${ok ? 'Tercapai' : `Kurang ${fmtPct(Number(t.target) - h.total)}`}</span></li>`; }).join('')}</ul>` : ''}`;
}

function pageKalkulator(kode) {
  const d = IKU_KALK.find(x => x.kode === kode) || IKU_KALK[0];
  const v = kalkNilai(d);
  const isian = d.isian.map(([k, label, jenis]) => (jenis === 'check'
    ? `<label class="check"><input type="checkbox" data-kalk="${k}" data-iku="${d.kode}"${v[k] ? ' checked' : ''}><span>${esc(label)}</span></label>`
    : `<div class="field"><label for="k-${k}">${esc(label)}</label><input class="input" id="k-${k}" type="number" inputmode="decimal" min="0" step="any" data-kalk="${k}" data-iku="${d.kode}" value="${esc(v[k])}"></div>`)).join('');
  return {
    title: 'Kalkulator IKU',
    html: `<div class="page-head"><div><h1>Kalkulator IKU ${curYear()}</h1><p class="lead">Simulasi capaian dengan rumus manual IKU. Angka awal diambil dari data pekerjaan; perubahan di sini tidak disimpan.</p></div></div>
    <nav class="tabs" aria-label="Pilih IKU">${IKU_KALK.map(x => `<a class="tab" href="#/kalkulator/${x.kode}"${x === d ? ' aria-current="page"' : ''}>${x.kode}-C ${x.label}</a>`).join('')}</nav>
    <div class="grid kalk">
      <section class="card stack" aria-label="Isian"><p class="muted small">${esc(d.rumus)}</p>${isian}${d.catatan ? `<p class="muted xs">${esc(d.catatan)}</p>` : ''}
        <button type="button" class="btn secondary sm" data-kalk-reset="${d.kode}">Kembalikan angka awal</button></section>
      <section class="card" id="kalk-hasil" aria-live="polite">${kalkHasil(d)}</section>
    </div>`
  };
}

if (typeof document !== 'undefined') {
  const catat = e => {
    const el = e.target.closest?.('[data-kalk]');
    if (!el) return;
    const d = IKU_KALK.find(x => x.kode === el.dataset.iku);
    kalkNilai(d)[el.dataset.kalk] = el.type === 'checkbox' ? el.checked : el.value;
    document.getElementById('kalk-hasil').innerHTML = kalkHasil(d);
  };
  document.addEventListener('input', catat);
  document.addEventListener('change', catat);
  document.addEventListener('click', e => {
    const el = e.target.closest?.('[data-kalk-reset]');
    if (!el) return;
    delete state.kalk?.[`${curYear()}-${el.dataset.kalkReset}`];
    render({ keepScroll: true });
  });
}
