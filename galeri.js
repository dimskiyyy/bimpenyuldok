'use strict';
// Slideshow foto di Beranda (hero ala gen.new).
// Foto disimpan di folder galeri/ repo data (privat, hanya untuk yang sudah masuk); daftarnya di pengaturan.galeri.
const GAL = { i: 0, paused: null, hover: false, urls: new Map(), every: 6500 };
const galReduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const galList = () => (state.data?.pengaturan?.galeri || []).filter(g => g && g.file);

function galSrc(file) {
  if (GAL.urls.has(file)) return GAL.urls.get(file);
  const p = GH_MODE ? ghBlobUrl(`galeri/${file}`) : Promise.resolve(`/dl/galeri/${encodeURIComponent(file)}`);
  GAL.urls.set(file, p);
  p.catch(() => GAL.urls.delete(file));
  return p;
}

// inner = isi teks di atas foto (salam, ringkasan, tombol)
function galeriHero(inner) {
  const list = galList();
  if (!list.length) return '';
  if (GAL.i >= list.length) GAL.i = 0;
  if (GAL.paused === null) GAL.paused = galReduce();
  const n = list.length;
  return `<section class="hero" data-galeri aria-roledescription="carousel" aria-label="Foto kegiatan seksi">
    <div class="hero-slides" aria-live="${GAL.paused ? 'polite' : 'off'}">
      ${list.map((g, k) => `<figure class="hero-slide${k === GAL.i ? ' is-active' : ''}" role="group" aria-roledescription="slide" aria-label="Foto ${k + 1} dari ${n}"${k === GAL.i ? '' : ' aria-hidden="true"'}>
        <img alt="${esc(g.judul || `Foto kegiatan ${k + 1}`)}" data-file="${esc(g.file)}" decoding="async">
        ${g.judul ? `<figcaption>${esc(g.judul)}</figcaption>` : ''}
      </figure>`).join('')}
    </div>
    <div class="hero-shade" aria-hidden="true"></div>
    <div class="hero-text">${inner}</div>
    ${n > 1 ? `<div class="hero-ctrl">
      <button type="button" class="hero-btn" data-gal="prev" aria-label="Foto sebelumnya">${icon('left', 'sm')}</button>
      <div class="hero-dots">${list.map((_, k) => `<button type="button" data-gal="go" data-k="${k}" aria-label="Tampilkan foto ${k + 1}"${k === GAL.i ? ' aria-current="true"' : ''}></button>`).join('')}</div>
      <span class="hero-count" aria-hidden="true">${GAL.i + 1}/${n}</span>
      <button type="button" class="hero-btn" data-gal="pause" aria-pressed="${GAL.paused}" aria-label="${GAL.paused ? 'Putar tayangan foto' : 'Jeda tayangan foto'}">${GAL.paused ? galPlayIcon : galPauseIcon}</button>
      <button type="button" class="hero-btn" data-gal="next" aria-label="Foto berikutnya">${icon('right', 'sm')}</button>
    </div>` : ''}
  </section>`;
}
const galPauseIcon = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
const galPlayIcon = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>';

function galLoad(hero, k) {
  const img = hero.querySelectorAll('.hero-slide img')[k];
  if (!img || img.dataset.loaded) return;
  img.dataset.loaded = '1';
  galSrc(img.dataset.file).then(u => { img.src = u; }).catch(() => { img.dataset.loaded = ''; img.closest('.hero-slide')?.classList.add('is-broken'); });
}

function galShow(k) {
  const hero = document.querySelector('[data-galeri]');
  const n = galList().length;
  if (!hero || !n) return;
  GAL.i = ((k % n) + n) % n;
  hero.querySelectorAll('.hero-slide').forEach((s, j) => {
    s.classList.toggle('is-active', j === GAL.i);
    if (j === GAL.i) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
  });
  hero.querySelectorAll('.hero-dots button').forEach((b, j) => { if (j === GAL.i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  const c = hero.querySelector('.hero-count'); if (c) c.textContent = `${GAL.i + 1}/${n}`;
  galLoad(hero, GAL.i);
  galLoad(hero, (GAL.i + 1) % n); // siapkan foto berikutnya
}

// dipanggil setelah Beranda dirender
function galInit() {
  const hero = document.querySelector('[data-galeri]');
  if (!hero) return;
  galShow(GAL.i);
  hero.addEventListener('pointerenter', () => { GAL.hover = true; });
  hero.addEventListener('pointerleave', () => { GAL.hover = false; });
  hero.addEventListener('focusin', () => { GAL.hover = true; });
  hero.addEventListener('focusout', e => { if (!hero.contains(e.relatedTarget)) GAL.hover = false; });
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-gal]');
  if (!b) return;
  const act = b.dataset.gal;
  if (act === 'prev') galShow(GAL.i - 1);
  else if (act === 'next') galShow(GAL.i + 1);
  else if (act === 'go') galShow(Number(b.dataset.k));
  else if (act === 'pause') {
    GAL.paused = !GAL.paused;
    b.setAttribute('aria-pressed', String(GAL.paused));
    b.setAttribute('aria-label', GAL.paused ? 'Putar tayangan foto' : 'Jeda tayangan foto');
    b.innerHTML = GAL.paused ? galPlayIcon : galPauseIcon;
    document.querySelector('[data-galeri] .hero-slides')?.setAttribute('aria-live', GAL.paused ? 'polite' : 'off');
  }
});
document.addEventListener('keydown', e => {
  if (!e.target.closest?.('[data-galeri]')) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); galShow(GAL.i - 1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); galShow(GAL.i + 1); }
});
setInterval(() => {
  if (GAL.paused || GAL.hover || document.hidden || !document.querySelector('[data-galeri]')) return;
  galShow(GAL.i + 1);
}, GAL.every);
