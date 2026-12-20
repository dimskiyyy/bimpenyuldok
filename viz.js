// Visual otomatis untuk tab Ringkasan: membaca isi tabel pekerjaan lalu menyajikannya
// sebagai angka kunci dan batang. Tidak menyimpan apa pun.
const VZ_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const vzNum = v => (typeof v === 'number' ? v : v === null || v === undefined || v === '' ? null : pasteNumber(String(v)));
const vzSum = a => a.reduce((s, x) => s + (x || 0), 0);
const vzUnit = s => String(s || '').replace(/^\s*\d+\s*-\s*/, '').replace(/KPP\s+(Pratama\s+)?(Jakarta\s+)?/i, '').replace(/Kantor Wilayah.*/i, 'Kanwil').trim()
  .toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

// Batang mendatar: satu warna, nilai ditulis langsung di ujung baris.
function vzBars(items, { max, fmt = fmtNum, top = 8 } = {}) {
  if (!items.length) return '';
  const m = max || Math.max(...items.map(i => i.v), 1);
  const row = i => `<li><span class="vz-l" title="${esc(i.l)}">${esc(i.l)}</span><span class="vz-t" aria-hidden="true"><span class="vz-f${i.ok ? ' ok' : ''}" style="width:${Math.max(0, Math.min(100, i.v / m * 100))}%"></span></span><span class="vz-v">${esc(i.text ?? fmt(i.v))}</span></li>`;
  const rest = items.slice(top);
  return `<ul class="vz">${items.slice(0, top).map(row).join('')}</ul>${rest.length ? `<details class="vz-more"><summary>${rest.length} lainnya</summary><ul class="vz">${rest.map(row).join('')}</ul></details>` : ''}`;
}
const vzCard = (judul, isi, sub = '') => (isi ? `<section class="card"><h2>${esc(judul)}</h2>${sub ? `<p class="muted small">${esc(sub)}</p>` : ''}<div style="margin-top:12px">${isi}</div></section>` : '');
const vzStats = list => `<div class="grid kpi">${list.map(([l, v, s]) => statBox(l, v, s || '')).join('')}</div>`;
function vzCount(values) {
  const n = new Map();
  for (const v of values) if (v) n.set(v, (n.get(v) || 0) + 1);
  return [...n].map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v);
}
function vzMonths(values) {
  const n = Array(12).fill(0);
  for (const s of values) { const i = VZ_BULAN.findIndex(b => new RegExp(b, 'i').test(s || '')); if (i >= 0) n[i]++; }
  const first = n.findIndex(Boolean);
  if (first < 0) return '';
  let last = 11; while (!n[last]) last--;
  return vzBars(VZ_BULAN.slice(first, last + 1).map((l, i) => ({ l, v: n[first + i] })), { top: 12 });
}
const vzList = items => `<ul class="list">${items.map(([judul, meta, tanda]) => `<li><div class="li-main"><div class="small" style="font-weight:700">${esc(judul)}</div><div class="muted xs">${esc(meta)}</div></div>${tanda ? `<span class="badge accent">${esc(tanda)}</span>` : ''}</li>`).join('')}</ul>`;

const vzSurvei = (t, judul, sub) => {
  const rows = t.baris.filter(r => !/^kantor wilayah/i.test(r.k0 || ''));
  const items = rows.map(r => ({ l: vzUnit(r.k0), v: vzNum(r.k2) })).filter(x => x.v !== null).sort((a, b) => b.v - a.v);
  return vzCard(judul, vzBars(items, { max: 5, top: 9, fmt: v => fmtNum(v, 2) }), `${sub} · skala 5 · ${fmtNum(vzSum(rows.map(r => vzNum(r.k1))))} responden`);
};
const vzDset = (t, judul, total, selesai) => {
  const rows = t.baris.map(r => ({ u: r.k0, n: vzNum(r[total]), s: vzNum(r[selesai]) })).filter(x => x.n && x.s !== null && !/total|jumlah/i.test(x.u || ''));
  if (!rows.length) return '';
  const N = vzSum(rows.map(x => x.n)), S = vzSum(rows.map(x => x.s));
  return vzCard(judul, vzBars(rows.map(x => ({ l: vzUnit(x.u), v: x.s / x.n, ok: x.s >= x.n, text: `${fmtNum(x.s)}/${fmtNum(x.n)}` })).sort((a, b) => a.v - b.v), { max: 1, top: 9 }),
    `Sudah ditindaklanjuti ${fmtNum(S)} dari ${fmtNum(N)} (${fmtPct(S / N, 1)}) · hijau = tuntas`);
};

// Tampilan khusus per tabel. Tabel tanpa entri memakai vzGeneric.
const VZ = {
  'tbl-feed-agenda': t => vzCard('Agenda Triwulan III dan IV', vzList(t.baris.map(r => [r.k0, `${r.k3 || ''}`, r.k2]))),
  'tbl-feed-bulanan': t => {
    const st = r => (/batal/i.test(r.k5) ? 'Batal' : /sudah dilaksanakan|^sudah$/i.test(r.k5) ? 'Terlaksana' : 'Belum ada keterangan');
    const n = vzCount(t.baris.map(st)), of = l => n.find(x => x.l === l)?.v || 0;
    return vzCard('Agenda penyuluh per bulan', vzStats([['Kegiatan', fmtNum(t.baris.length)], ['Terlaksana', fmtNum(of('Terlaksana'))], ['Batal', fmtNum(of('Batal'))], ['Belum ada keterangan', fmtNum(of('Belum ada keterangan'))]]) + `<div style="margin-top:16px">${vzMonths(t.baris.map(r => r.k1))}</div>`);
  },
  'tbl-feed-narasumber': t => vzCard('Penugasan narasumber per penyuluh', vzBars(vzCount(t.baris.flatMap(r => String(r.k6 || '').split(/\n|(?=\d+\.\s)/).map(s => s.replace(/^\s*\d+\.\s*/, '').trim()).filter(s => s.length > 2)))), `${t.baris.length} permohonan`),
  'tbl-feed-st': t => vzCard('Surat Tugas per bulan', vzMonths(t.baris.map(r => r.k1)), `${t.baris.length} surat tugas yang sudah ada laporannya`),
  'tbl-feed-dset1': t => vzDset(t, 'DSET Semester I per unit', 'k1', 'k2'),
  'tbl-feed-dset2': t => vzDset(t, 'DSET Semester II per unit', 'k2', 'k5'),
  'tbl-feed-survei': (t, j) => (j.tables.some(x => x.id === 'tbl-feed-survei-tw3' || x.id === 'tbl-01c-survei') ? '' : vzSurvei(t, 'Indeks efektivitas penyuluhan', 'Per unit')),
  'tbl-feed-survei-tw3': t => vzSurvei(t, 'Indeks efektivitas penyuluhan TW III', 'Per 7 September 2026'),
  'tbl-feed-konsumsi': t => {
    const n = new Map();
    for (const r of t.baris) if (vzNum(r.k4) && !/total/i.test(r.k1 || '')) n.set(vzUnit(r.k0), (n.get(vzUnit(r.k0)) || 0) + vzNum(r.k4));
    return vzCard('Anggaran konsumsi per unit', vzBars([...n].map(([l, v]) => ({ l, v, text: `Rp${fmtNum(v)}` })).sort((a, b) => b.v - a.v)), `Total Rp${fmtNum(vzSum([...n.values()]))}`);
  },
  'tbl-feed-dokumen': t => {
    const ada = t.baris.filter(r => /^v/i.test(r.k2 || '')).length;
    return vzCard('Kelengkapan dokumen', progressBar(ada, { max: t.baris.length || 1, tone: 'success', label: `${ada} dari ${t.baris.length} dokumen` }) + vzList(t.baris.map(r => [r.k1, '', /^v/i.test(r.k2 || '') ? 'Ada' : ''])), `${ada} dari ${t.baris.length} ditandai sudah ada`);
  },
  'tbl-feed-smp': t => vzCard('SMP inklusi per penyuluh pendamping', vzBars(vzCount(t.baris.map(r => r.k4))), `${t.baris.length} sekolah`),
  'tbl-feed-pt': (t, j) => {
    const n = id => j.tables.find(x => x.id === id)?.baris.length || 0;
    const tahap = [1, 2, 3, 4, 5].map(k => ({ l: `Tahap ${k}`, v: t.baris.filter(r => /^v/i.test(r[`k${k}`] || '')).length }));
    return vzCard('Mitra inklusi', vzStats([['Perguruan tinggi', fmtNum(t.baris.length)], ['SMA/SMK', fmtNum(n('tbl-feed-sma'))], ['SMP', fmtNum(n('tbl-feed-smp'))]]) + `<h3 style="margin:16px 0 8px">Perguruan tinggi per tahap</h3>${vzBars(tahap, { max: t.baris.length || 1, fmt: v => `${v}/${t.baris.length}` })}`);
  },
  'tbl-feed-pic-riset': t => vzCard('PIC izin riset', vzList(t.baris.map(r => [r.k0, `${r.k1 || ''} · ${r.k2 || ''}`, ''])), `${t.baris.length} unit`)
};
// Sudah diringkas oleh widget khusus di job.js, atau bukan data untuk grafik.
const VZ_LEWATI = /-C-bulanan$|hitung|^tbl-01a-mitra$|^tbl-01b-renjani|^tbl-01c-|^tbl-02a-kemasan$|^tbl-feed-sma$/;

// Tabel buatan pengguna: kolom teks pertama sebagai label, kolom angka pertama sebagai nilai.
function vzGeneric(t) {
  const label = t.kolom.find(c => !/^no\.?$/i.test(c.label) && c.type !== 'computed');
  if (!label || !t.baris.length) return '';
  const num = t.kolom.find(c => c !== label && !/^(no|nomor|nip|npwp|kontak|barcode|tahun|tanggal)/i.test(c.label) && c.type !== 'date'
    && t.baris.filter(r => vzNum(r[c.key]) !== null).length >= t.baris.length * 0.8);
  if (num) {
    const pct = num.type === 'percent';
    return vzCard(t.judul, vzBars(t.baris.map(r => ({ l: String(r[label.key] ?? ''), v: vzNum(r[num.key]) })).filter(x => x.v !== null).sort((a, b) => b.v - a.v), { fmt: pct ? v => fmtPct(v, 1) : fmtNum }), num.label);
  }
  const pilihan = t.kolom.find(c => c.type === 'select' || /status/i.test(c.label));
  return pilihan ? vzCard(t.judul, vzBars(vzCount(t.baris.map(r => r[pilihan.key]))), `Menurut ${pilihan.label.toLowerCase()}`) : '';
}
function jobVisuals(j) {
  return j.tables.filter(t => t.baris.length && !VZ_LEWATI.test(t.id)).map(t => {
    try { return (VZ[t.id] || vzGeneric)(t, j); } catch (e) { console.error('viz', t.id, e); return ''; }
  }).join('');
}
