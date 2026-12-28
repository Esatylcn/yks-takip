(() => {
'use strict';
const $ = id => document.getElementById(id);
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('yks-db', 1);
  r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('questions')) r.result.createObjectStore('questions', { keyPath: 'id' }); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const run = async (mode, fn) => { const db = await dbp; return new Promise((res, rej) => { const t = db.transaction('questions', mode); const out = fn(t.objectStore('questions')); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
const toDataURL = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
function fromDataURL(u) {
  const [h, b] = u.split(','), mime = (h.match(/:(.*?);/) || [])[1] || 'image/jpeg', bin = atob(b), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}
const lsKeys = () => Object.keys(localStorage).filter(k => k.startsWith('yks'));

function status() {
  const t = +localStorage.getItem('yks_lastbackup_at') || 0, el = $('bkStatus');
  if (!t) { el.textContent = '⚠ Henüz tam yedek alınmadı.'; el.className = 'muted warn'; return; }
  const days = Math.floor((Date.now() - t) / 864e5);
  el.textContent = `Son tam yedek: ${new Date(t).toLocaleDateString('tr-TR')} (${days === 0 ? 'bugün' : days + ' gün önce'})`;
  el.className = 'muted' + (days >= 7 ? ' warn' : '');
  if (days >= 7) el.textContent = '⚠ ' + el.textContent + ' – yeni yedek al.';
}

$('bkExport').onclick = async () => {
  const btn = $('bkExport'); btn.disabled = true; btn.textContent = 'Hazırlanıyor…';
  try {
    const ls = {}; lsKeys().forEach(k => { if (k !== 'yks_lastbackup_at') ls[k] = localStorage.getItem(k); });
    const qs = await run('readonly', s => s.getAll());
    const questions = await Promise.all(qs.map(async q => ({ ...q, img: q.img instanceof Blob ? await toDataURL(q.img) : q.img })));
    const data = { app: 'yks-takip', version: 1, exportedAt: new Date().toISOString(), ls, questions };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `yks-tam-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    localStorage.setItem('yks_lastbackup_at', Date.now()); status();
  } catch (e) { alert('Yedek alınamadı: ' + e.message); }
  btn.disabled = false; btn.textContent = '⬇ Tam yedek indir (her şey)';
};

$('bkImport').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch { alert('Dosya okunamadı.'); return; }
  if (data.app !== 'yks-takip' || !data.ls) { alert('Bu dosya bir YKS Takip tam yedeği değil.'); return; }
  const n = (data.questions || []).length;
  if (!confirm(`Yedek (${new Date(data.exportedAt).toLocaleString('tr-TR')}) yüklenecek. Mevcut TÜM verilerin silinip yedektekilerle değiştirilecek (${Object.keys(data.ls).length} veri grubu, ${n} soru fotoğrafı). Devam edilsin mi?`)) return;
  try {
    lsKeys().forEach(k => localStorage.removeItem(k));
    Object.entries(data.ls).forEach(([k, v]) => localStorage.setItem(k, v));
    await run('readwrite', s => s.clear());
    for (const q of data.questions || []) await run('readwrite', s => s.put({ ...q, img: typeof q.img === 'string' ? fromDataURL(q.img) : q.img }));
    alert('Yedek yüklendi. Sayfa yenileniyor.'); location.reload();
  } catch (err) { alert('Yükleme sırasında hata: ' + err.message); }
};
status();
})();
