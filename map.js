// Peta proses: mindmap interaktif per pekerjaan, dibaca langsung dari langkah kerja,
// tabel, dokumen, dan target. Yang diubah di tab lain otomatis ikut berubah di sini.
const PETA_STATUS = { selesai: 'success', proses: 'warning' };

const petaOpen = (jid, key, def) => state.ui.peta?.[jid]?.[key] ?? def;
function petaNode(jid, key, def, kepala, isi, cls = '') {
  return `<details class="pm-node ${cls}" data-peta="${esc(key)}" data-job="${jid}"${petaOpen(jid, key, def) ? ' open' : ''}><summary>${kepala}</summary><div class="pm-body">${isi}</div></details>`;
}
const petaBranch = (j, key, def, ic, judul, ringkas, isi) => (isi
  ? `<li>${petaNode(j.id, key, def, `${icon(ic, 'sm')}<span class="pm-title">${esc(judul)}</span><span class="pm-meta">${esc(ringkas)}</span>`, isi, 'pm-branch')}</li>` : '');
const petaLeaf = (judul, meta, href) => `<li class="pm-leaf">${href ? `<a href="${href}">` : '<span>'}<span class="pm-title">${esc(judul)}</span>${meta ? `<span class="pm-meta">${esc(meta)}</span>` : ''}${href ? '</a>' : '</span>'}</li>`;
const petaList = items => (items.length ? `<ul class="pm-leaves">${items.join('')}</ul>` : '');

function petaProses(j) {
  if (!j.workflow.length) return '';
  return `<ol class="pm-flow">${j.workflow.map((w, i) => {
    const status = w.status || 'belum';
    const baris = [['Yang dikerjakan', w.deskripsi], ['Hasil', w.output], ['Pelaksana', w.pic], ['Tenggat', w.tenggat ? fmtDate(w.tenggat) : ''], ['Catatan', w.catatan]].filter(x => x[1]);
    const kepala = `<span class="pm-num" aria-hidden="true">${status === 'selesai' ? icon('check', 'sm') : i + 1}</span><span class="pm-title"><span class="sr-only">Langkah ${i + 1}: </span>${esc(w.judul)}${w.output ? `<span class="pm-out">Hasil: ${esc(w.output)}</span>` : ''}</span><span class="badge ${PETA_STATUS[status] || ''}">${esc(WF_STATUS[status] || 'Belum')}</span>`;
    const isi = `<dl class="pm-dl">${baris.map(([k, v]) => `<div><dt>${k}</dt><dd class="pre">${esc(v)}</dd></div>`).join('')}</dl>${canEdit() ? `<label class="pm-status">Status <select class="input" data-change="flowStatus" data-job="${j.id}" data-id="${w.id}">${Object.entries(WF_STATUS).map(([k, l]) => `<option value="${k}"${k === status ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}`;
    return `<li data-status="${esc(status)}">${petaNode(j.id, `w-${w.id}`, false, kepala, isi, 'pm-step')}</li>`;
  }).join('')}</ol>`;
}

function jobMap(j) {
  const base = `#/pekerjaan/${encodeURIComponent(j.id)}`;
  const selesai = j.workflow.filter(w => w.status === 'selesai').length;
  const berikut = j.workflow.find(w => w.status !== 'selesai');
  const tabel = j.tables.filter(t => !/-C-bulanan$|hitung/.test(t.id));
  const agenda = tableById(j, 'tbl-feed-agenda');
  const terisi = j.targets.filter(t => isNum(t.capaian) || isNum(t.target));
  const pic = [].concat(j.pic || []).filter(Boolean);
  const masukan = [
    ...j.links.map(l => `<li class="pm-leaf"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span class="pm-title">${esc(l.label || l.url)}</span><span class="pm-meta">Tautan</span></a></li>`),
    ...(j.sumberTeks?.length || j.attachments.length ? [petaLeaf('Dokumen dan lampiran', 'Buka arsip pekerjaan', `${base}/dokumen`)] : [])
  ];
  return `<section class="card">
    <div class="card-head"><div><h2>Peta proses</h2><p class="muted small">Klik kotak untuk membuka rinciannya.</p></div>
      <div class="row"><button type="button" class="btn ghost sm" data-act="petaAll" data-job="${j.id}" data-open="1">Buka semua</button><button type="button" class="btn ghost sm" data-act="petaAll" data-job="${j.id}" data-open="">Tutup semua</button></div></div>
    <div class="pm">
      <div class="pm-root"><span class="code">${esc(j.kode || '—')}</span><strong>${esc(j.singkat || j.nama)}</strong>${j.workflow.length ? `<span class="pm-meta">${selesai}/${j.workflow.length} langkah selesai</span>${progressBar(selesai, { max: j.workflow.length, tone: 'success', label: `${selesai} dari ${j.workflow.length} langkah selesai` })}` : ''}${berikut ? `<span class="pm-meta">Berikutnya: ${esc(berikut.judul)}</span>` : ''}</div>
      <ul class="pm-tree">
        ${petaBranch(j, 'proses', true, 'flow', 'Proses bisnis', `${j.workflow.length} langkah`, petaProses(j))}
        ${petaBranch(j, 'masukan', false, 'link', 'Sumber dan masukan', `${masukan.length}`, petaList(masukan))}
        ${petaBranch(j, 'data', false, 'table', 'Data yang dicatat', `${tabel.length} tabel`, petaList(tabel.map(t => `<li class="pm-leaf"><a href="${base}/data" data-act="petaTable" data-job="${j.id}" data-id="${t.id}"><span class="pm-title">${esc(t.judul)}</span><span class="pm-meta">${t.baris.length} baris</span></a></li>`)))}
        ${petaBranch(j, 'jadwal', false, 'calendar', 'Jadwal', `${agenda?.baris.length || 0} kegiatan`, petaList((agenda?.baris || []).map(r => petaLeaf(r.k0, r.k2))))}
        ${petaBranch(j, 'target', false, 'chart', 'Target dan capaian', `${terisi.length} periode`, petaList(terisi.map(t => petaLeaf(t.periode, `capaian ${fmtPct(t.capaian)} · target ${fmtPct(t.target)}`, `${base}/ringkasan`))))}
        ${petaBranch(j, 'pelaksana', false, 'user', 'Pelaksana', pic.join(', ') || 'belum ditentukan', petaList(pic.map(p => petaLeaf(p, 'PIC pekerjaan'))))}
      </ul>
    </div>
  </section>`;
}

// Ingat kotak yang terbuka, supaya tidak menutup sendiri setelah halaman digambar ulang.
document.addEventListener('toggle', e => {
  const el = e.target;
  if (el.dataset?.peta) ((state.ui.peta ||= {})[el.dataset.job] ||= {})[el.dataset.peta] = el.open;
}, true);
