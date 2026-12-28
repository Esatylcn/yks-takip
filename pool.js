(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Fotoğraflar localStorage'a sığmaz (~5 MB), bu yüzden IndexedDB kullanılır.
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('yks-db', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('questions', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => { const db = await dbp; return new Promise((res, rej) => { const t = db.transaction('questions', mode); const out = fn(t.objectStore('questions')); t.oncomplete = () => res(out.result); t.onerror = () => rej(t.error); }); };
const dbAll = () => tx('readonly', s => s.getAll());
const dbPut = q => tx('readwrite', s => s.put(q));
const dbDel = id => tx('readwrite', s => s.delete(id));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

// Küçült + JPEG'e sıkıştır
async function compress(file, max = 1600, quality = 0.8) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const w = bmp.width, h = bmp.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', quality));
}

const SUBJ = window.YKS_SUBJECTS;
SUBJ.forEach(s => $('qSubject').add(new Option(s, s)));
$('qfSubject').add(new Option('Tüm dersler', ''));
SUBJ.forEach(s => $('qfSubject').add(new Option(s, s)));

let pending = null, prevUrl = null, all = [], urls = [], current = null;
async function onFile(e) {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { pending = await compress(f); } catch { alert('Fotoğraf okunamadı.'); return; }
  if (prevUrl) URL.revokeObjectURL(prevUrl);
  prevUrl = URL.createObjectURL(pending);
  $('qPreview').src = prevUrl; $('qPreview').hidden = false; $('qPrevEdit').hidden = false;
}
$('qCam').onchange = onFile; $('qGal').onchange = onFile;

$('qForm').onsubmit = async e => {
  e.preventDefault();
  if (!pending) { alert('Önce bir fotoğraf çek veya seç.'); return; }
  await dbPut({ id: uid(), ts: Date.now(), subject: $('qSubject').value, topic: $('qTopic').value.trim(), reason: $('qReason').value, note: $('qNote').value.trim(), answer: $('qAnswer').value.trim(), solved: false, img: pending });
  pending = null; $('qPreview').hidden = true; $('qPrevEdit').hidden = true; $('qPreview').removeAttribute('src'); $('qTopic').value = ''; $('qNote').value = ''; $('qAnswer').value = '';
  await refresh();
};

async function refresh() { all = await dbAll(); render(); renderAnalysis(); if (window.__zAvail) window.__zAvail(); }
function render() {
  urls.forEach(URL.revokeObjectURL); urls = [];
  const q = $('qfSearch').value.trim().toLocaleLowerCase('tr-TR'), su = $('qfSubject').value, st = $('qfStatus').value;
  const list = all.filter(x => (!su || x.subject === su) && (st === 'all' || (st === 'done') === x.solved) && (!q || (x.topic + ' ' + x.note).toLocaleLowerCase('tr-TR').includes(q))).sort((a, b) => b.ts - a.ts);
  $('qCount').textContent = `${list.length} soru · ${all.filter(x => !x.solved).length} çözülmemiş`;
  $('qGrid').innerHTML = list.map(x => { const u = URL.createObjectURL(x.img); urls.push(u);
    return `<button class="q-card ${x.solved ? 'solved' : ''}" data-q="${x.id}"><img src="${u}" alt="" loading="lazy"><div class="q-meta"><b>${esc(x.subject)}</b><span class="muted">${esc(x.topic || x.reason)}</span>${x.solved ? '<em>✓ Çözüldü</em>' : ''}</div></button>`; }).join('')
    || '<p class="muted card">Soru bulunamadı.</p>';
}
['qfSubject', 'qfStatus'].forEach(i => $(i).onchange = render); $('qfSearch').oninput = render;

let bigUrl = null;
$('qGrid').onclick = e => {
  const b = e.target.closest('[data-q]'); if (!b) return;
  current = all.find(x => x.id === b.dataset.q);
  if (bigUrl) URL.revokeObjectURL(bigUrl);
  bigUrl = URL.createObjectURL(current.img); $('qBig').src = bigUrl;
  paint(); $('qDialog').showModal();
};
function paint() {
  $('qInfo').textContent = `${current.subject}${current.topic ? ' · ' + current.topic : ''} · ${current.reason} · ${new Date(current.ts).toLocaleDateString('tr-TR')}`;
  $('qEditNote').value = current.note;
  $('qEditAnswer').value = current.answer || '';
  $('qSolved').textContent = current.solved ? 'Tekrar çözülmedi olarak işaretle' : '✓ Çözdüm';
}
$('qSolved').onclick = async () => { current.solved = !current.solved; await dbPut(current); paint(); await refresh(); };
$('qEditNote').onchange = async () => { current.note = $('qEditNote').value.trim(); await dbPut(current); render(); };
$('qEditAnswer').onchange = async () => { current.answer = $('qEditAnswer').value.trim(); await dbPut(current); };
$('qDelete').onclick = async () => { if (confirm('Bu soru silinsin mi?')) { await dbDel(current.id); $('qDialog').close(); await refresh(); } };
$('qClose').onclick = () => $('qDialog').close();

// ================= Test modu =================
$('zSubject').add(new Option('Tüm dersler', ''));
SUBJ.forEach(s => $('zSubject').add(new Option(s, s)));
const KT = 'yks_tests';
const pool = () => all.filter(x => (!$('zSubject').value || x.subject === $('zSubject').value) && ($('zStatus').value === 'all' || !x.solved));
function renderAvail() {
  const subj = {}; all.forEach(x => subj[x.subject] = (subj[x.subject] || 0) + 1);
  [...$('zSubject').options].forEach(o => o.textContent = (o.value || 'Tüm dersler') + ` (${o.value ? subj[o.value] || 0 : all.length})`);
  $('zAvail').textContent = `Uygun soru: ${pool().length}`;
  let h = []; try { h = JSON.parse(localStorage.getItem(KT)) || []; } catch {}
  $('zHist').innerHTML = h.slice(-5).reverse().map(t => `<li><span>${new Date(t.ts).toLocaleDateString('tr-TR')} · ${esc(t.subject || 'Tüm dersler')}</span><b>${t.correct}/${t.total} doğru · ${Math.round(t.seconds / 60)} dk</b></li>`).join('');
}
window.__zAvail = renderAvail;
['zSubject', 'zStatus'].forEach(i => $(i).onchange = renderAvail);
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let qz = null, qzTimer = null, qzUrl = null;
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
$('zStart').onclick = () => {
  const p = pool(); if (!p.length) { alert('Bu seçimde soru yok.'); return; }
  const n = Math.max(1, Math.min(+$('zCount').value || 10, p.length));
  qz = { items: shuffle(p).slice(0, n), i: 0, res: {}, shown: false, start: Date.now(), subject: $('zSubject').value, done: false };
  $('zDialog').showModal(); clearInterval(qzTimer); qzTimer = setInterval(updClock, 500); drawQ();
};
function updClock() { const e = $('zClock'); if (e && qz) e.textContent = fmt(Math.floor((Date.now() - qz.start) / 1000)); }
function drawQ() {
  if (qz.done) return drawResult();
  const q = qz.items[qz.i]; if (qzUrl) URL.revokeObjectURL(qzUrl); qzUrl = URL.createObjectURL(q.img);
  const r = qz.res[q.id];
  $('zBody').innerHTML = `<div class="z-top"><b>Soru ${qz.i + 1}/${qz.items.length}</b><span class="muted">${esc(q.subject)}</span><span id="zClock" class="z-clock"></span></div>
    <img class="q-big" src="${qzUrl}" alt="Soru">
    ${qz.shown ? `<div class="z-ans"><b>Cevap: ${esc(q.answer || '—')}</b>${q.note ? `<p>${esc(q.note)}</p>` : ''}</div>
      <div class="btns"><button class="btn success" data-z="ok">✓ Doğru yaptım</button><button class="btn" data-z="bad" style="color:var(--bad)">✗ Yanlış yaptım</button></div>` : `<button class="btn primary" data-z="show">Cevabı göster</button>`}
    ${r ? `<div class="muted">İşaret: ${r === 'ok' ? 'doğru' : 'yanlış'}</div>` : ''}
    <div class="btns"><button class="btn" data-z="prev" ${qz.i ? '' : 'disabled'}>‹ Önceki</button><button class="btn" data-z="next">${qz.i === qz.items.length - 1 ? 'Bitir' : 'Sonraki ›'}</button></div>
    <button class="link" data-z="quit">Testten çık</button>`;
  updClock();
}
function go(d) { qz.i += d; qz.shown = false; if (qz.i >= qz.items.length) { qz.done = true; finish(); } drawQ(); }
function finish() {
  clearInterval(qzTimer);
  qz.seconds = Math.floor((Date.now() - qz.start) / 1000);
  const v = Object.values(qz.res), correct = v.filter(x => x === 'ok').length;
  let h = []; try { h = JSON.parse(localStorage.getItem(KT)) || []; } catch {}
  h.push({ ts: Date.now(), subject: qz.subject, total: qz.items.length, correct, wrong: v.length - correct, seconds: qz.seconds });
  localStorage.setItem(KT, JSON.stringify(h)); renderAvail();
}
function drawResult() {
  const v = qz.items.map(q => qz.res[q.id]), ok = v.filter(x => x === 'ok').length, bad = v.filter(x => x === 'bad').length, skip = v.length - ok - bad;
  $('zBody').innerHTML = `<h2>Test bitti</h2><div class="stats" style="grid-template-columns:repeat(2,1fr)"><div class="card stat"><div class="muted">Doğru</div><div class="big up">${ok}</div></div><div class="card stat"><div class="muted">Yanlış</div><div class="big down">${bad}</div></div><div class="card stat"><div class="muted">İşaretsiz</div><div class="big">${skip}</div></div><div class="card stat"><div class="muted">Süre</div><div class="big">${fmt(qz.seconds)}</div></div></div>
    <div class="btns"><button class="btn success" data-z="mark" ${ok ? '' : 'disabled'}>Doğruları çözülmüş işaretle</button><button class="btn" data-z="close">Kapat</button></div>`;
}
$('zBody').onclick = async e => {
  const b = e.target.closest('[data-z]'); if (!b || !qz) return;
  const q = qz.items[qz.i], z = b.dataset.z;
  if (z === 'show') { qz.shown = true; drawQ(); }
  else if (z === 'ok' || z === 'bad') { qz.res[q.id] = z; go(1); }
  else if (z === 'next') go(1);
  else if (z === 'prev') go(-1);
  else if (z === 'quit') { if (confirm('Test yarıda kalsın mı?')) { clearInterval(qzTimer); $('zDialog').close(); } }
  else if (z === 'mark') { for (const it of qz.items) if (qz.res[it.id] === 'ok' && !it.solved) { it.solved = true; await dbPut(it); } b.disabled = true; b.textContent = 'Kaydedildi ✓'; await refresh(); }
  else if (z === 'close') $('zDialog').close();
};
$('zDialog').addEventListener('close', () => { clearInterval(qzTimer); if (qzUrl) { URL.revokeObjectURL(qzUrl); qzUrl = null; } });
$('zDialog').addEventListener('cancel', e => { if (qz && !qz.done && !confirm('Test yarıda kalsın mı?')) e.preventDefault(); });

// ================= Hata analizi =================
function hbars(map, total) {
  return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="hb"><span>${esc(k)}</span><div class="bar sm"><i style="width:${Math.round(v / total * 100)}%"></i></div><b>${v} · %${Math.round(v / total * 100)}</b></div>`).join('');
}
function renderAnalysis() {
  const list = $('qaScope').value === 'todo' ? all.filter(x => !x.solved) : all, n = list.length;
  if (!n) { $('qaBody').innerHTML = '<p class="muted">Analiz için soru ekle.</p>'; return; }
  const reason = {}, subj = {}, topic = {};
  list.forEach(x => { reason[x.reason] = (reason[x.reason] || 0) + 1; subj[x.subject] = (subj[x.subject] || 0) + 1; if (x.topic) { const k = x.subject + ' · ' + x.topic; topic[k] = (topic[k] || 0) + 1; } });
  const top = Object.entries(reason).sort((a, b) => b[1] - a[1])[0];
  $('qaBody').innerHTML = `<p class="qa-insight">Hataların <b>%${Math.round(top[1] / n * 100)}</b>'i <b>${esc(top[0])}</b> kaynaklı.</p>
    <h3>Nedene göre</h3>${hbars(reason, n)}<h3>Derse göre</h3>${hbars(subj, n)}
    ${Object.keys(topic).length ? `<h3>En çok hata yapılan konular</h3>${hbars(Object.fromEntries(Object.entries(topic).sort((a, b) => b[1] - a[1]).slice(0, 5)), n)}` : ''}`;
}
$('qaScope').onchange = renderAnalysis;

// ================= Fotoğraf editörü (çiz / kırp) =================
async function decode(blob) {
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(blob); }); }
}
function openEditor(blob) {
  return new Promise(async resolve => {
    const dlg = $('eDialog'), cv = $('eCanvas'), ctx = cv.getContext('2d');
    const bmp = await decode(blob);
    let base = document.createElement('canvas'); base.width = bmp.width; base.height = bmp.height; base.getContext('2d').drawImage(bmp, 0, 0);
    let strokes = [], hist = [], tool = 'pen', color = '#ef6b6b', pw = 4, cur = null, rect = null, saved = false;
    const scale = () => base.width / 800;
    function strokePath(c, s) {
      c.strokeStyle = s.color; c.fillStyle = s.color; c.lineWidth = s.w * scale(); c.lineCap = 'round'; c.lineJoin = 'round';
      if (s.pts.length === 1) { c.beginPath(); c.arc(s.pts[0][0], s.pts[0][1], c.lineWidth / 2, 0, 7); c.fill(); return; }
      c.beginPath(); c.moveTo(s.pts[0][0], s.pts[0][1]); s.pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.stroke();
    }
    const norm = r => ({ x: Math.min(r.x0, r.x1), y: Math.min(r.y0, r.y1), w: Math.abs(r.x1 - r.x0), h: Math.abs(r.y1 - r.y0) });
    function fit() { cv.width = base.width; cv.height = base.height; }
    function draw() {
      ctx.drawImage(base, 0, 0); strokes.forEach(s => strokePath(ctx, s));
      if (tool === 'crop' && rect) {
        const r = norm(rect); ctx.fillStyle = '#000a';
        ctx.fillRect(0, 0, cv.width, r.y); ctx.fillRect(0, r.y + r.h, cv.width, cv.height - r.y - r.h); ctx.fillRect(0, r.y, r.x, r.h); ctx.fillRect(r.x + r.w, r.y, cv.width - r.x - r.w, r.h);
        ctx.setLineDash([10, 6]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * scale(); ctx.strokeRect(r.x, r.y, r.w, r.h); ctx.setLineDash([]);
      }
    }
    function composite() { const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d'); x.drawImage(base, 0, 0); strokes.forEach(s => strokePath(x, s)); return c; }
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    function setTool(t) { tool = t; rect = null; $('eApply').hidden = true; document.querySelectorAll('#eDialog [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); draw(); }
    cv.onpointerdown = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} const [x, y] = pos(e); if (tool === 'pen') { cur = { color, w: pw, pts: [[x, y]] }; strokes.push(cur); } else { rect = { x0: x, y0: y, x1: x, y1: y }; cur = rect; } draw(); };
    cv.onpointermove = e => { if (!cur) return; const [x, y] = pos(e); if (tool === 'pen') cur.pts.push([x, y]); else { rect.x1 = x; rect.y1 = y; } draw(); };
    cv.onpointerup = cv.onpointercancel = () => { if (!cur) return; cur = null; if (tool === 'crop') { const r = norm(rect); if (r.w < 20 || r.h < 20) rect = null; $('eApply').hidden = !rect; draw(); } };
    document.querySelectorAll('#eDialog [data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
    document.querySelectorAll('#eDialog .dot').forEach(b => b.onclick = () => { color = b.dataset.color; document.querySelectorAll('#eDialog .dot').forEach(x => x.classList.toggle('on', x === b)); setTool('pen'); });
    $('ePw').onchange = e => { pw = +e.target.value; };
    $('eUndo').onclick = () => { if (strokes.length) strokes.pop(); else if (hist.length) { const h = hist.pop(); base = h.base; strokes = h.strokes; fit(); } rect = null; $('eApply').hidden = true; draw(); };
    $('eApply').onclick = () => {
      const r = norm(rect), src = composite(), out = document.createElement('canvas');
      out.width = Math.round(r.w); out.height = Math.round(r.h);
      out.getContext('2d').drawImage(src, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height);
      hist.push({ base, strokes }); base = out; strokes = []; rect = null; $('eApply').hidden = true; fit(); setTool('pen');
    };
    $('eSave').onclick = () => { saved = true; dlg.close(); };
    $('eCancel').onclick = () => dlg.close();
    dlg.addEventListener('close', () => {
      if (!saved) return resolve(null);
      composite().toBlob(b => resolve(b), 'image/jpeg', 0.85);
    }, { once: true });
    fit(); setTool('pen'); dlg.showModal();
  });
}
$('qPrevEdit').onclick = async () => { if (!pending) return; const b = await openEditor(pending); if (b) { pending = b; if (prevUrl) URL.revokeObjectURL(prevUrl); prevUrl = URL.createObjectURL(b); $('qPreview').src = prevUrl; } };
$('qEdit').onclick = async () => {
  const b = await openEditor(current.img); if (!b) return;
  current.img = b; await dbPut(current);
  if (bigUrl) URL.revokeObjectURL(bigUrl); bigUrl = URL.createObjectURL(b); $('qBig').src = bigUrl; render();
};

refresh();
})();
