/* Pola agenda antar-tahun & proyeksi agenda tahun berikutnya.
   Semua dihitung di peramban dari data agenda (tidak ada data yang diubah sampai pengguna menekan "Masukkan"). */
'use strict';

const KATEGORI_AGENDA = [
  [/bertutur|patur/i, 'Pajak Bertutur'],
  [/tgtc|tax goes to campus/i, 'Tax Goes to Campus'],
  [/\bbds\b|business development/i, 'BDS'],
  [/renjani|relawan/i, 'Renjani'],
  [/inklusi/i, 'Inklusi Kesadaran Pajak'],
  [/monev|monitoring dan evaluasi|forum penyuluhan/i, 'Monev Edukasi'],
  [/podcast/i, 'Podcast'],
  [/magang/i, 'Magang'],
  [/riset/i, 'eRiset'],
  [/\biht\b|in house training/i, 'IHT Penyuluh'],
  [/pengemasan/i, 'Pengemasan Dokumen'],
  [/pembinaan mental/i, 'Pembinaan Mental'],
  [/dset/i, 'DSET'],
  [/paguyuban/i, 'Forum Paguyuban'],
  [/olympia|badminton|voli/i, 'Olahraga Olympia'],
  [/konsultasi publik|fkp|taxpayer/i, 'FKP & Taxpayer Charter'],
  [/transfer of knowledge/i, 'Transfer of Knowledge'],
  [/edukasi|sosialisasi|narasumber|coretax|spt|pojok pajak/i, 'Edukasi & Sosialisasi']
];
const agendaKategori = a => a.kategori || (KATEGORI_AGENDA.find(([re]) => re.test(a.nama || '')) || [null, 'Lainnya'])[1];
const PROJ_MARK = '[proyeksi]';
const isProjected = a => String(a.catatan || '').includes(PROJ_MARK);
const BLN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const BLN_S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ROMAWI = { i: 1, ii: 2, iii: 3, iv: 4 };
const pad2 = n => String(n).padStart(2, '0');
const isoOf = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
const dateOf = iso => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const isoFromDate = d => isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate());
const fmtLong = iso => { const d = dateOf(iso); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}`; };

// ---------- jumlah kegiatan bertanggal per bulan ----------
function monthCounts(list) {
  const c = Array(12).fill(0);
  for (const a of list) for (const o of occurrencesOf(a)) if (o.m) c[o.m - 1]++;
  return c;
}

// ---------- baca waktu pelaksanaan dari satu agenda ----------
// Hasil: [{ m, iso?, week?, akhir?, range?: [m1, m2], label, nama }]
function parseWhen(txt, year) {
  const t = String(txt || '').toLowerCase();
  let m;
  if ((m = t.match(/(?:^|[^\d-])(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(20\d\d)/))) {
    return { m: BLN.indexOf(m[2]) + 1, iso: isoOf(m[3], BLN.indexOf(m[2]) + 1, m[1]) };
  }
  if ((m = t.match(/minggu\s*ke[-\s]*(\d)\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)/))) return { m: BLN.indexOf(m[2]) + 1, week: Number(m[1]) };
  if ((m = t.match(/(akhir|awal|pertengahan)\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)/))) return { m: BLN.indexOf(m[2]) + 1, week: m[1] === 'akhir' ? 4 : m[1] === 'awal' ? 1 : 3, kata: m[1] };
  if ((m = t.match(/(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)/))) return { m: BLN.indexOf(m[1]) + 1 };
  const tw = [...t.matchAll(/(?:triwulan|tw)\s*(iv|iii|ii|i)\b|\b(iv|iii|ii|i)\b(?=[^a-z]*$)/g)].map(x => ROMAWI[x[1] || x[2]]).filter(Boolean);
  if (tw.length) { const a = Math.min(...tw), b = Math.max(...tw); return { range: [(a - 1) * 3 + 1, b * 3] }; }
  return null;
}
function occurrencesOf(a) {
  const y = yearOf(a);
  if (a.tanggal) return [{ m: Number(a.tanggal.slice(5, 7)), iso: a.tanggal, isoAkhir: a.tanggalAkhir || '', nama: a.nama, a }];
  const rLines = String(a.rencana || '').split('\n').map(s => s.trim()).filter(Boolean);
  const nLines = String(a.nama || '').split('\n').map(s => s.trim()).filter(Boolean);
  const sub = rLines.length > 1 && rLines.every(l => /^[a-z]\.\s/i.test(l));
  if (sub) {
    const head = nLines.find(l => !/^[a-z]\.\s/i.test(l)) || nLines[0] || a.nama;
    return rLines.map(l => {
      const key = l.slice(0, 2).toLowerCase();
      const subName = nLines.find(n => n.toLowerCase().startsWith(key));
      const w = parseWhen(l, y);
      return w ? { ...w, nama: subName ? `${head} — ${subName.slice(3).trim()}` : head, a } : null;
    }).filter(Boolean);
  }
  const w = parseWhen(a.rencana, y) || parseWhen(a.periode, y);
  return w ? [{ ...w, nama: a.nama, a }] : [];
}

// ---------- tanggal usulan ----------
const FIXED_HOLIDAYS = ['01-01', '05-01', '06-01', '08-17', '12-25'];
function workday(iso) {
  let d = dateOf(iso); const notes = [];
  for (let i = 0; i < 10; i++) {
    const wd = d.getDay(), md = isoFromDate(d).slice(5);
    if (wd === 6) { d.setDate(d.getDate() - 1); notes.push('Sabtu → Jumat'); continue; }
    if (wd === 0) { d.setDate(d.getDate() + 1); notes.push('Minggu → Senin'); continue; }
    if (FIXED_HOLIDAYS.includes(md)) { d.setDate(d.getDate() + 1); notes.push('hari libur nasional → hari kerja berikutnya'); continue; }
    break;
  }
  return { iso: isoFromDate(d), notes };
}
function nthWeekday(iso, Y) {
  const d = dateOf(iso), wd = d.getDay(), n = Math.ceil(d.getDate() / 7), m = d.getMonth();
  const first = new Date(Y, m, 1);
  let day = 1 + ((wd - first.getDay() + 7) % 7) + (n - 1) * 7;
  if (day > new Date(Y, m + 1, 0).getDate()) day -= 7;
  const last = d.getDate() + 7 > new Date(d.getFullYear(), m + 1, 0).getDate();
  if (last) { day = new Date(Y, m + 1, 0).getDate(); while (new Date(Y, m, day).getDay() !== wd) day--; }
  return { iso: isoOf(Y, m + 1, day), n, wd, last };
}
function weekRange(Y, m, week) {
  const startDay = (week - 1) * 7 + 1;
  const d = new Date(Y, m - 1, startDay);
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  if (d.getMonth() !== m - 1) d.setDate(d.getDate() - 7);
  const e = new Date(d); e.setDate(d.getDate() + 4);
  return { iso: isoFromDate(d), isoAkhir: isoFromDate(e) };
}

// ---------- analisis ----------
const PREP = /^(persiapan|rapat koordinasi)/i;
function analyzeAgenda(target) {
  const base = state.data.agenda.filter(a => !isProjected(a) && yearOf(a) < target);
  const years = [...new Set(base.map(yearOf))].sort();
  const byYear = Object.fromEntries(years.map(y => [y, base.filter(a => yearOf(a) === y)]));
  const occ = base.flatMap(a => occurrencesOf(a).map(o => ({ ...o, y: yearOf(a), kat: agendaKategori(a) })));

  // kategori "rutin" = banyak kegiatan kecil (mis. permintaan narasumber) → diproyeksikan sebagai volume per bulan
  const perKatYear = {};
  for (const o of occ) if (o.m) { const k = `${o.kat}|${o.y}`; perKatYear[k] = (perKatYear[k] || 0) + 1; }
  const routineKats = new Set(Object.entries(perKatYear).filter(([, n]) => n > 8).map(([k]) => k.split('|')[0]));

  // kegiatan sepanjang periode (mis. "Triwulan III dan IV")
  const ongoing = occ.filter(o => o.range && !routineKats.has(o.kat));

  // klaster kegiatan berulang: kategori sama, bulan berdekatan (±1)
  const clusters = [];
  const events = occ.filter(o => o.m && !routineKats.has(o.kat)).sort((a, b) => a.m - b.m || a.y - b.y);
  const preps = events.filter(o => PREP.test(o.nama));
  for (const o of events.filter(o => !PREP.test(o.nama))) {
    const c = clusters.find(c => c.kat === o.kat && Math.abs(c.m - o.m) <= 1 && (!c.items.some(i => i.y === o.y) || c.items.some(i => i.y === o.y && Math.abs(i.m - o.m) <= 1 && i.m >= c.m)));
    if (c) c.items.push(o); else clusters.push({ kat: o.kat, m: o.m, items: [o] });
  }
  for (const c of clusters) {
    c.years = [...new Set(c.items.map(i => i.y))].sort();
    c.latestY = c.years[c.years.length - 1];
    const latest = c.items.filter(i => i.y === c.latestY);
    c.sessions = latest.length;
    const ref = latest[0];
    c.ref = ref;
    c.nama = ref.nama.split('\n')[0].replace(/\b20\d\d\b/g, x => String(Number(x) + target - c.latestY)).replace(/\s*\((lanjutan|batch [ivx]+|[^)]*\d[^)]*)\)/gi, '').trim();
    if (c.sessions > 1 && c.kat !== 'Renjani') c.nama = `${c.kat} (${c.sessions} sesi)`;
    const monthsByYear = c.years.map(y => Math.round(c.items.filter(i => i.y === y).reduce((s, i) => s + i.m, 0) / c.items.filter(i => i.y === y).length));
    c.conf = c.years.length >= 2 ? (new Set(monthsByYear).size === 1 ? 'Tinggi' : 'Sedang') : 'Rendah';
    // tanggal usulan
    const exact = c.items.filter(i => i.iso);
    const sameDay = exact.length >= 2 && new Set(exact.map(i => i.iso.slice(5))).size === 1 && new Set(exact.map(i => i.y)).size >= 2;
    let usul;
    if (sameDay) { const w = workday(`${target}-${exact[0].iso.slice(5)}`); usul = { iso: w.iso, alasan: `Selalu tanggal ${Number(exact[0].iso.slice(8))} ${BULAN_ID[c.m - 1]} di ${c.years.join(' dan ')}`, notes: w.notes }; }
    else if (ref.iso) { const nw = nthWeekday(ref.iso, target); const w = workday(nw.iso); usul = { iso: w.iso, alasan: `${HARI[nw.wd]} ${nw.last ? 'terakhir' : `ke-${nw.n}`} ${BULAN_ID[Number(ref.iso.slice(5, 7)) - 1]}, sama dengan ${c.latestY}`, notes: w.notes }; if (ref.isoAkhir && ref.isoAkhir !== ref.iso) { const dur = Math.round((dateOf(ref.isoAkhir) - dateOf(ref.iso)) / 864e5); const e = dateOf(usul.iso); e.setDate(e.getDate() + dur); usul.isoAkhir = isoFromDate(e); } }
    else if (ref.week) { const r = weekRange(target, ref.m, ref.week); usul = { ...r, alasan: `${ref.kata ? `${ref.kata[0].toUpperCase()}${ref.kata.slice(1)}` : `Minggu ke-${ref.week}`} ${BULAN_ID[ref.m - 1]}, sama dengan ${c.latestY}`, teks: `${ref.kata ? `${ref.kata[0].toUpperCase()}${ref.kata.slice(1)}` : `Minggu ke-${ref.week}`} ${BULAN_ID[ref.m - 1]} ${target}`, notes: [] }; }
    else usul = { bulan: ref.m, alasan: `Bulan yang sama dengan ${c.latestY}`, teks: `${BULAN_ID[ref.m - 1]} ${target}`, notes: [] };
    c.usul = usul;
    c.sortKey = usul.iso || isoOf(target, ref.m, 15);
    // persiapan (lead time) dari data
    const p = preps.filter(pp => pp.kat === c.kat && pp.iso && c.items.some(i => i.iso && i.y === pp.y && dateOf(i.iso) - dateOf(pp.iso) > 0 && dateOf(i.iso) - dateOf(pp.iso) < 45 * 864e5));
    if (p.length && usul.iso) {
      const lead = Math.max(...p.map(pp => Math.round((dateOf(c.items.find(i => i.iso && i.y === pp.y).iso) - dateOf(pp.iso)) / 864e5)));
      const s = dateOf(usul.iso); s.setDate(s.getDate() - lead); c.prep = { iso: isoFromDate(s), lead };
    }
  }
  clusters.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  // volume kegiatan rutin per bulan (rata-rata tahun yang tercatat rinci)
  const routine = [...routineKats].map(k => {
    const ys = years.filter(y => (perKatYear[`${k}|${y}`] || 0) > 8);
    const per = Array(12).fill(0);
    for (const y of ys) occ.filter(o => o.kat === k && o.y === y && o.m).forEach(o => { per[o.m - 1] += 1 / ys.length; });
    const tot = per.reduce((s, v) => s + v, 0);
    const peak = per.map((v, i) => [v, i]).filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, i]) => BULAN_ID[i]);
    const other = years.filter(y => !ys.includes(y) && occ.some(o => o.kat === k && o.y === y));
    return { kat: k, per: per.map(v => Math.round(v * 10) / 10), tot: Math.round(tot), peak, ys, other };
  });
  const ongoingK = {};
  for (const o of ongoing) (ongoingK[o.kat] ||= { kat: o.kat, items: [] }).items.push(o);

  // grafik
  const series = years.map((y, i) => ({ label: String(y), tone: i + 1, data: monthCounts(byYear[y]) }));
  const proj = Array(12).fill(0);
  for (const c of clusters) proj[(c.usul.iso ? Number(c.usul.iso.slice(5, 7)) : c.usul.bulan) - 1] += c.sessions;
  for (const r of routine) r.per.forEach((v, i) => { proj[i] += v; });
  series.push({ label: `${target} (proyeksi)`, tone: 3, projected: true, data: proj.map(v => Math.round(v)) });

  return { target, years, byYear, clusters, routine, ongoing: Object.values(ongoingK), series, occ };
}

function insights(A) {
  const out = [];
  for (const s of A.series.filter(s => !s.projected)) {
    const tot = s.data.reduce((a, b) => a + b, 0);
    if (!tot) { out.push(`<strong>${s.label}</strong>: agenda tercatat tanpa tanggal/bulan rinci (hanya periode), jadi tidak masuk hitungan per bulan.`); continue; }
    const top = s.data.map((v, i) => [v, i]).filter(([v]) => v).sort((a, b) => b[0] - a[0]).slice(0, 3);
    const sem2 = s.data.slice(6).reduce((a, b) => a + b, 0);
    out.push(`<strong>${s.label}</strong>: ${tot} kegiatan bertanggal; tersibuk ${top.map(([v, i]) => `${BULAN_ID[i]} (${v})`).join(', ')}. ${Math.round(sem2 / tot * 100)}% berada di semester II.`);
  }
  const rec = A.clusters.filter(c => c.years.length >= 2);
  if (rec.length) out.push(`Kegiatan yang <strong>berulang di ${A.years.join(' & ')}</strong>: ${rec.map(c => `${esc(c.kat)} (${BULAN_ID[c.m - 1]})`).join(', ')}. Jadwalnya relatif tetap, sehingga proyeksi ${A.target} untuk kegiatan ini paling bisa diandalkan.`);
  const same = A.clusters.filter(c => /^Selalu tanggal/.test(c.usul.alasan));
  for (const c of same) out.push(`<strong>${esc(c.kat)}</strong> selalu dilaksanakan pada tanggal yang sama (${esc(c.usul.alasan.replace(/^Selalu tanggal /, ''))}) → usulan ${fmtLong(c.usul.iso)}.`);
  for (const r of A.routine) out.push(`<strong>${esc(r.kat)}</strong> bersifat rutin: rata-rata ±${r.tot} kegiatan per tahun (data rinci ${r.ys.join(', ')}), puncak di ${r.peak.join(', ')}. Siapkan pembagian petugas dan format ST lebih awal untuk bulan-bulan tersebut.`);
  const sem1 = A.series.filter(s => !s.projected).every(s => s.data.slice(0, 6).reduce((a, b) => a + b, 0) <= 4);
  if (sem1) out.push('Data <strong>semester I sangat sedikit</strong> di semua tahun (agenda 2026 hanya TW III–IV; agenda 2025 kebanyakan Juli–Desember). Kosongnya Januari–Juni kemungkinan karena belum dicatat, bukan karena tidak ada kegiatan. Lengkapi agenda semester I agar proyeksi berikutnya lebih akurat.');
  const one = A.clusters.filter(c => c.years.length === 1).length;
  if (one) out.push(`${one} kegiatan baru tercatat di satu tahun saja (keyakinan rendah). Konfirmasikan terlebih dahulu ke PIC/ND Kantor Pusat sebelum dijadwalkan.`);
  const busy = A.series[A.series.length - 1].data.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 2);
  out.push(`Perkiraan bulan terpadat ${A.target}: ${busy.map(([v, i]) => `${BULAN_ID[i]} (±${v} kegiatan)`).join(' dan ')}.`);
  return out;
}

// ---------- grafik batang berkelompok (SVG) ----------
function monthChart(series) {
  const W = 760, H = 260, L = 34, R = 8, T = 12, B = 30;
  const max = Math.max(1, ...series.flatMap(s => s.data));
  const step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : 10;
  const top = Math.ceil(max / step) * step;
  const gw = (W - L - R) / 12, n = series.length, gap = 2;
  const bw = Math.min(18, (gw - 10 - gap * (n - 1)) / n);
  const yv = v => T + (H - T - B) * (1 - v / top);
  let g = '';
  for (let v = 0; v <= top; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${yv(v)}" y2="${yv(v)}" class="vz-grid"/><text x="${L - 6}" y="${yv(v) + 4}" class="vz-tick" text-anchor="end">${v}</text>`;
  let bars = '', hits = '';
  for (let m = 0; m < 12; m++) {
    const x0 = L + gw * m + (gw - (bw * n + gap * (n - 1))) / 2;
    series.forEach((s, i) => {
      const v = s.data[m]; if (!v) return;
      const x = x0 + i * (bw + gap), y = yv(v), h = yv(0) - y, r = Math.min(4, bw / 2, h);
      bars += `<path class="vz-bar vz-s${s.tone}${s.projected ? ' vz-proj' : ''}" d="M${x},${yv(0)} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${yv(0)} Z"/>`;
    });
    g += `<text x="${L + gw * m + gw / 2}" y="${H - 10}" class="vz-tick" text-anchor="middle">${BLN_S[m]}</text>`;
    const tip = `${BULAN_ID[m]}: ${series.map(s => `${s.label} ${s.data[m]}`).join(' · ')}`;
    hits += `<rect class="vz-hit" x="${L + gw * m}" y="${T}" width="${gw}" height="${H - T - B}" tabindex="0" role="img" aria-label="${esc(tip)}" data-tip="${esc(tip)}"></rect>`;
  }
  const legend = series.length > 1 ? `<div class="legend vz-legend">${series.map(s => `<span><i class="vz-key vz-s${s.tone}${s.projected ? ' vz-proj' : ''}"></i>${esc(s.label)}</span>`).join('')}</div>` : '';
  const table = `<details class="vz-table"><summary class="small">Lihat sebagai tabel</summary><div class="table-wrap"><table class="data"><thead><tr><th>Bulan</th>${series.map(s => `<th class="num">${esc(s.label)}</th>`).join('')}</tr></thead><tbody>${BULAN_ID.map((b, m) => `<tr><td>${b}</td>${series.map(s => `<td class="num">${s.data[m]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  return `<div class="vz">${legend}<div class="vz-plot"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Jumlah kegiatan per bulan" preserveAspectRatio="xMidYMid meet"><defs><pattern id="vz-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="vz-hatch-bg"/><line x1="0" y1="0" x2="0" y2="6" class="vz-hatch-ln"/></pattern></defs>${g}${bars}${hits}</svg><div class="vz-tip" hidden></div></div>${table}</div>`;
}
document.addEventListener('pointerover', e => vzTip(e.target.closest?.('.vz-hit'), e));
document.addEventListener('focusin', e => vzTip(e.target.closest?.('.vz-hit'), e));
document.addEventListener('pointerout', e => { if (e.target.closest?.('.vz-hit')) e.target.closest('.vz-plot').querySelector('.vz-tip').hidden = true; });
document.addEventListener('focusout', e => { if (e.target.closest?.('.vz-hit')) e.target.closest('.vz-plot').querySelector('.vz-tip').hidden = true; });
function vzTip(hit) {
  if (!hit) return;
  const plot = hit.closest('.vz-plot'), tip = plot.querySelector('.vz-tip');
  const pr = plot.getBoundingClientRect(), hr = hit.getBoundingClientRect();
  const [bulan, rest] = hit.dataset.tip.split(': ');
  tip.innerHTML = `<strong>${esc(bulan)}</strong>${rest.split(' · ').map(x => `<div>${esc(x)} kegiatan</div>`).join('')}`;
  tip.hidden = false;
  let left = hr.right - pr.left + 6;
  if (left + tip.offsetWidth > pr.width) left = Math.max(0, hr.left - pr.left - tip.offsetWidth - 6);
  tip.style.left = `${left}px`; tip.style.top = '0px';
}

// ---------- halaman ----------
function projTargets() {
  const base = state.data.agenda.filter(a => !isProjected(a)).map(yearOf);
  const min = base.length ? Math.min(...base) : new Date().getFullYear();
  const max = base.length ? Math.max(...base) : new Date().getFullYear();
  return [...new Set([...yearList().filter(y => y > min), max + 1])].sort();
}
function projTarget() {
  const opts = projTargets();
  const base = state.data.agenda.filter(a => !isProjected(a)).map(yearOf);
  const def = (base.length ? Math.max(...base) : new Date().getFullYear()) + 1;
  if (opts.includes(state.ui.projTarget)) return state.ui.projTarget;
  // tahun yang sedang dipilih dan masih punya usulan → tetap tampilkan proyeksinya
  if (opts.includes(curYear()) && state.data.agenda.some(a => yearOf(a) === curYear() && isProjected(a))) return curYear();
  return opts.includes(curYear()) && curYear() >= def ? curYear() : def;
}
const monthOfAgenda = a => (a.tanggal ? Number(a.tanggal.slice(5, 7)) : occurrencesOf(a)[0]?.m || null);
function clusterAdded(c, A) {
  const m = c.usul.iso ? Number(c.usul.iso.slice(5, 7)) : c.usul.bulan;
  return state.data.agenda.some(a => yearOf(a) === A.target && agendaKategori(a) === c.kat && (a.nama === c.nama || (!isProjected(a) && Math.abs((monthOfAgenda(a) || 99) - m) <= 1)));
}
function confBadge(c) { return `<span class="badge ${c === 'Tinggi' ? 'success' : c === 'Sedang' ? 'accent' : 'warning'}">${c === 'Tinggi' ? icon('check', 'sm') : c === 'Rendah' ? icon('alert', 'sm') : ''}${c}</span>`; }
function clusterPayload(c, A) {
  const u = c.usul;
  return {
    tahun: A.target, nama: c.nama, kategori: c.kat, status: 'Belum', jobId: jobForKategori(c.kat, A.target),
    tanggal: u.iso && !u.teks ? u.iso : '', tanggalAkhir: u.isoAkhir && !u.teks ? u.isoAkhir : '',
    rencana: u.teks ? `${u.teks}${u.iso ? ` (usulan ${fmtDate(u.iso)}${u.isoAkhir ? ` – ${fmtDate(u.isoAkhir)}` : ''})` : ''}` : '',
    periode: `Triwulan ${['I', 'II', 'III', 'IV'][Math.floor(((u.iso ? Number(u.iso.slice(5, 7)) : u.bulan) - 1) / 3)]}`,
    pic: c.ref.a?.pic || '',
    catatan: `${PROJ_MARK} Proyeksi dari pola ${c.years.join(' dan ')} — keyakinan ${c.conf}. Dasar: ${u.alasan}.${c.prep ? ` Mulai persiapan ±${c.prep.lead} hari sebelumnya (${fmtDate(c.prep.iso)}).` : ''} Riwayat: ${c.items.map(i => i.iso ? fmtDate(i.iso) : `${BULAN_ID[i.m - 1]} ${i.y}`).join(', ')}. Periksa SKB hari libur dan cuti bersama ${A.target} sebelum menetapkan tanggal.`
  };
}
let lastAnalysis = null;
function pageProjection() {
  const target = projTarget();
  const A = analyzeAgenda(target);
  lastAnalysis = A;
  const head = `<div class="page-head"><div><h1>Pola agenda dan proyeksi ${target}</h1><p class="lead">Dihitung dari agenda ${A.years.join(' dan ')} (${A.years.map(y => `${A.byYear[y].length} agenda ${y}`).join(', ')}). Proyeksi hanya usulan: tidak ada yang masuk agenda ${target} sampai Anda menekan <em>Masukkan ke agenda</em>.</p></div></div>`;
  if (A.years.length === 0) return { title: 'Pola dan proyeksi', html: head + emptyState('Belum ada agenda untuk dianalisis.') };
  const added = c => clusterAdded(c, A);
  const opened = state.data.jobs.some(j => yearOf(j) === target) || (state.data.pengaturan?.tahunDibuka || []).includes(target);
  const targets = projTargets();
  const pending = A.clusters.filter(c => !added(c));
  const kpi = [
    ['Kegiatan dianalisis', A.occ.length, `${A.years.join(' & ')}`],
    ['Berulang tiap tahun', A.clusters.filter(c => c.years.length >= 2).length, 'muncul di ≥2 tahun, bulan berdekatan'],
    [`Usulan agenda ${target}`, A.clusters.length, `${A.clusters.filter(c => c.conf === 'Tinggi').length} keyakinan tinggi`],
    ['Kegiatan rutin', A.routine.length + A.ongoing.length, 'diproyeksikan sebagai volume / sepanjang periode']
  ];
  const row = c => {
    const u = c.usul;
    const when = u.teks ? `${esc(u.teks)}${u.iso ? `<div class="muted xs">${fmtDate(u.iso)} – ${fmtDate(u.isoAkhir)}</div>` : ''}` : `<div style="white-space:nowrap;font-weight:700">${esc(fmtLong(u.iso))}</div>${u.isoAkhir ? `<div class="muted xs">s.d. ${fmtLong(u.isoAkhir)}</div>` : ''}`;
    const hist = A.years.map(y => { const it = c.items.filter(i => i.y === y); return `<td class="small">${it.length ? it.map(i => esc(i.iso ? fmtDate(i.iso) : i.week ? `${i.kata ? i.kata[0].toUpperCase() + i.kata.slice(1) : `Minggu ke-${i.week}`} ${BLN_S[i.m - 1]}` : `${BULAN_ID[i.m - 1]}`)).join('<br>') : '<span class="muted">—</span>'}</td>`; }).join('');
    return `<tr><td><div style="font-weight:700">${esc(c.nama)}</div><div class="row" style="gap:6px;margin-top:4px"><span class="badge">${esc(c.kat)}</span></div></td>${hist}<td>${when}<div class="muted xs" style="margin-top:2px">${esc(u.alasan)}${u.notes?.length ? ` · ${esc(u.notes.join(', '))}` : ''}</div>${c.prep ? `<div class="muted xs">Mulai persiapan ${fmtDate(c.prep.iso)} (±${c.prep.lead} hari sebelumnya, pola ${c.years.join('/')})</div>` : ''}</td><td>${confBadge(c.conf)}</td>
      <td class="actions">${added(c) ? `<span class="badge success">${icon('check', 'sm')}Sudah di agenda</span>` : canEdit() ? `<button type="button" class="btn secondary sm" data-act="projAdd" data-i="${A.clusters.indexOf(c)}">${icon('plus', 'sm')}Masukkan</button>` : ''}</td></tr>`;
  };
  return {
    title: 'Pola dan proyeksi',
    html: `${head}
    ${targets.length > 1 ? `<div class="filters" role="group" aria-label="Proyeksi untuk tahun" style="margin-bottom:16px"><span class="muted small" style="align-self:center">Proyeksi untuk:</span>${targets.map(t => `<button type="button" class="filter-chip" data-act="projTarget" data-val="${t}" aria-pressed="${t === target}">${t}</button>`).join('')}</div>` : ''}
    ${!opened ? `<div class="alert info" style="margin-bottom:16px">${icon('info')}<div>Tahun ${target} belum dibuka. ${isAdmin() ? `Buka tahun ${target} agar menu, pekerjaan, dan agenda ${target} tersedia, lalu masukkan usulan di bawah.` : `Minta admin membuka tahun ${target}.`}${isAdmin() ? `<div style="margin-top:10px"><button type="button" class="btn sm" data-act="projOpenYear" data-val="${target}">${icon('plus', 'sm')}Buka tahun ${target}</button></div>` : ''}</div></div>` : ''}
    <div class="grid kpi">${kpi.map(([k, v, m]) => `<div class="card kpi-card"><div class="kpi-name">${k}</div><div class="kpi-value" style="margin-top:6px">${fmtNum(v)}</div><div class="kpi-meta">${esc(m)}</div></div>`).join('')}</div>
    <section class="card section" aria-labelledby="h-chart"><div class="card-head"><div><h2 id="h-chart">Kegiatan per bulan</h2><p class="muted small">Jumlah agenda bertanggal/berbulan per tahun, dan perkiraan ${target} (diarsir). Arahkan kursor atau fokus ke bulan untuk melihat angkanya.</p></div></div>${monthChart(A.series)}</section>
    <section class="card section" aria-labelledby="h-ins"><div class="card-head"><div><h2 id="h-ins">Temuan pola</h2><p class="muted small">Disusun otomatis dari data agenda.</p></div></div><ul class="list insight-list">${insights(A).map(t => `<li>${icon('info')}<div class="li-main">${t}</div></li>`).join('')}</ul></section>
    <section class="card section" aria-labelledby="h-proj"><div class="card-head"><div><h2 id="h-proj">Usulan kalender ${target}</h2><p class="muted small">Tanggal usulan mengikuti hari dan minggu yang sama dengan tahun terakhir (mis. Rabu ke-4), digeser ke hari kerja bila jatuh di akhir pekan/libur nasional tetap.</p></div>${canEdit() && pending.length ? `<button type="button" class="btn" data-act="projAddAll">${icon('plus')}Masukkan semua (${pending.length})</button>` : ''}</div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Kegiatan</th>${A.years.map(y => `<th>${y}</th>`).join('')}<th>Usulan ${target}</th><th>Keyakinan</th><th><span class="sr-only">Tindakan</span></th></tr></thead><tbody>${A.clusters.map(row).join('')}</tbody></table></div>
    </section>
    <div class="grid two section">
      <section class="card" aria-labelledby="h-rut"><div class="card-head"><div><h2 id="h-rut">Kegiatan rutin dan sepanjang periode</h2><p class="muted small">Tidak dijadwalkan per tanggal; siapkan kapasitasnya.</p></div></div>
        <ul class="list">${A.routine.map(r => `<li>${icon('trend')}<div class="li-main"><div class="li-title">${esc(r.kat)}</div><div class="muted small">±${r.tot} kegiatan/tahun · puncak ${r.peak.join(', ')}${r.other.length ? ` · di ${r.other.join(', ')} hanya tercatat sebagai periode` : ''}</div><div class="mini-bars" aria-label="Rata-rata per bulan: ${r.per.map((v, i) => `${BLN_S[i]} ${v}`).join(', ')}">${r.per.map((v, i) => `<span title="${BULAN_ID[i]}: ±${v}" style="--h:${Math.max(4, v / Math.max(...r.per) * 100)}%"${v ? '' : ' class="zero"'}><i></i><b>${BLN_S[i][0]}</b></span>`).join('')}</div></div></li>`).join('')}
        ${A.ongoing.map(o => `<li>${icon('flow')}<div class="li-main"><div class="li-title">${esc(o.kat)}</div><div class="muted small">Sepanjang ${o.items.map(i => `${BULAN_ID[i.range[0] - 1]}–${BULAN_ID[i.range[1] - 1]} ${i.y}`).join('; ')} → usulan: sepanjang periode yang sama di ${target}.</div></div></li>`).join('')}</ul>
      </section>
      <section class="card" aria-labelledby="h-met"><div class="card-head"><div><h2 id="h-met">Cara proyeksi dihitung</h2></div></div>
        <ol class="method">
          <li>Setiap agenda dibaca waktunya: tanggal pasti, atau teks rencana seperti "Minggu ke-3 Agustus", "Akhir Juli", "Triwulan III dan IV".</li>
          <li>Agenda dikelompokkan per jenis kegiatan. Kegiatan berjenis sama yang jatuh pada bulan berdekatan (±1 bulan) di tahun berbeda dianggap kegiatan berulang.</li>
          <li><strong>Tinggi</strong>: berulang di bulan yang sama. <strong>Sedang</strong>: berulang, bulan bergeser. <strong>Rendah</strong>: baru tercatat sekali.</li>
          <li>Tanggal usulan: bila tanggalnya selalu sama tiap tahun, dipakai tanggal itu; selain itu dipakai hari dan urutan minggu yang sama dengan tahun terakhir.</li>
          <li>Jenis kegiatan dengan &gt;8 kegiatan setahun (mis. permintaan narasumber) diproyeksikan sebagai rata-rata jumlah per bulan.</li>
          <li>Hanya libur nasional bertanggal tetap (1 Jan, 1 Mei, 1 Jun, 17 Agu, 25 Des) yang diperiksa otomatis. Cocokkan dengan SKB libur nasional dan cuti bersama ${target} sebelum menetapkan tanggal.</li>
        </ol>
      </section>
    </div>`
  };
}
async function projAdd(i) {
  const A = lastAnalysis; const c = A?.clusters[Number(i)]; if (!c) return;
  await act(() => api('POST', '/api/agenda', clusterPayload(c, A)), `Ditambahkan ke agenda ${A.target}.`);
}
async function projAddAll() {
  const A = lastAnalysis; if (!A) return;
  const todo = A.clusters.filter(c => !clusterAdded(c, A));
  if (!todo.length) return;
  const ok = await confirmDialog({ title: `Masukkan ${todo.length} usulan ke agenda ${A.target}?`, message: 'Semua usulan akan ditambahkan dengan status "Belum" dan catatan dasar proyeksinya. Anda tetap bisa mengubah atau menghapusnya di halaman Agenda.', confirmLabel: 'Masukkan semua' });
  if (!ok) return;
  await act(async () => { for (const c of todo) await api('POST', '/api/agenda', clusterPayload(c, A)); }, `${todo.length} usulan ditambahkan ke agenda ${A.target}.`);
}
