// Dokumen terkunci: isinya terenkripsi AES-GCM di repositori data dan hanya terbuka dengan kata sandi tambahan.
// Kata sandi tidak disimpan di mana pun; kuncinya hanya ada di memori sampai halaman dimuat ulang atau keluar.
const dariB64 = s => Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0));
async function bukaSandi(kunci, b64) {
  const d = dariB64(b64);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.subarray(0, 12) }, kunci, d.subarray(12)));
}
async function bukaKunci(sandi) {
  const k = JSON.parse((await ghGetText('teks/_kunci.json')).text);
  const dasar = await crypto.subtle.importKey('raw', new TextEncoder().encode(sandi), 'PBKDF2', false, ['deriveKey']);
  const kunci = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: dariB64(k.salt), iterations: k.iter }, dasar, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  await bukaSandi(kunci, k.cek); // gagal bila kata sandi salah
  state.kunci = kunci;
}
const formKunci = () => `<form data-form="bukaKunci" class="stack" style="max-width:360px">
  <p>${icon('lock', 'sm')} Dokumen ini memuat data pribadi atau data wajib pajak. Masukkan kata sandi dokumen untuk melihatnya.</p>
  <label class="field"><span>Kata sandi dokumen</span><input class="input" type="password" name="sandi" autocomplete="off" required></label>
  <p class="muted small" data-galat role="alert"></p>
  <button type="submit" class="btn">Buka dokumen</button></form>`;
// Teks dokumen terkunci yang sudah dibuka; null selama proses membuka.
function teksTerbuka(path, sandiB64) {
  const c = (state.teksBuka ||= {});
  if (c[path] === undefined) {
    c[path] = null;
    bukaSandi(state.kunci, sandiB64).then(t => { c[path] = t; render({ keepScroll: true }); }).catch(() => { c[path] = 'Dokumen tidak bisa dibuka.'; render({ keepScroll: true }); });
  }
  return c[path];
}
