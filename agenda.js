(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = s => parse(s).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// ================= Ajanda =================
const KA = 'yks_agenda';
let tasks = load(KA);
const saveT = () => localStorage.setItem(KA, JSON.stringify(tasks));
let sel = today();

const taskLi = t => `<li class="${t.done ? 'done' : ''}"><label><input type="checkbox" data-tid="${t.id}" ${t.done ? 'checked' : ''}><span>${esc(t.text)}</span></label><button class="x" data-trm="${t.id}" aria-label="Sil">×</button></li>`;
function renderAgenda() {
  const day = tasks.filter(t => t.date === sel);
  $('agTitle').textContent = (sel === today() ? 'Bugün · ' : '') + longDate(sel);
  $('agDate').value = sel;
  $('agList').innerHTML = day.map(taskLi).join('') || '<li class="muted">Bu gün için görev yok.</li>';
  const dn = day.filter(t => t.done).length;
  $('agSum').textContent = day.length ? `${dn}/${day.length} tamamlandı` : '';
  $('agMove').hidden = !(sel < today() && day.some(t => !t.done));
  renderMini();
}
function renderMini() {
  const day = tasks.filter(t => t.date === today());
  $('miniTasks').innerHTML = day.map(taskLi).join('');
  const rv = window.YKS_SRS ? window.YKS_SRS.due() : [];
  const rLi = x => { const [ex, d, ...rest] = x.id.split('|'); return `<li class="rev-li"><label><input type="checkbox" data-rid="${esc(x.id)}"><span>🔁 <b>${esc(ex + ' ' + d)}</b> · ${esc(rest.join('|'))} <small class="muted">${x.r + 1}. tekrar${x.late > 0 ? ' · ' + x.late + ' gün gecikti' : ''}</small></span></label></li>`; };
  $('miniReviews').innerHTML = rv.map(rLi).join('');
  $('agReviews').innerHTML = rv.map(rLi).join('');
  $('agRevCard').hidden = !rv.length;
  $('miniEmpty').hidden = day.length > 0 || rv.length > 0;
  const n = day.filter(t => !t.done).length + rv.length;
  document.querySelector('#tabbar [data-tab="agenda"]').dataset.badge = n || '';
}
function onTaskClick(e) {
  const rm = e.target.closest('[data-trm]');
  if (rm) { tasks = tasks.filter(t => t.id !== rm.dataset.trm); saveT(); renderAgenda(); }
}
function onTaskChange(e) {
  const id = e.target.dataset.tid; if (!id) return;
  tasks.find(t => t.id === id).done = e.target.checked; saveT(); renderAgenda();
}
['agList', 'miniTasks'].forEach(id => { $(id).addEventListener('click', onTaskClick); $(id).addEventListener('change', onTaskChange); });
['agReviews', 'miniReviews'].forEach(id => $(id).addEventListener('change', e => { const r = e.target.dataset.rid; if (r) { window.YKS_SRS.done(r); renderAgenda(); } }));
window.addEventListener('yks:tab', e => { if (e.detail === 'agenda' || e.detail === 'timer') renderAgenda(); });
$('agForm').onsubmit = e => {
  e.preventDefault();
  const text = $('agText').value.trim(); if (!text) return;
  tasks.push({ id: uid(), date: sel, text, done: false });
  $('agText').value = ''; saveT(); renderAgenda();
};
const shift = n => { const d = parse(sel); d.setDate(d.getDate() + n); sel = iso(d); renderAgenda(); };
$('agPrev').onclick = () => shift(-1);
$('agNext').onclick = () => shift(1);
$('agToday').onclick = () => { sel = today(); renderAgenda(); };
$('agDate').onchange = e => { if (e.target.value) { sel = e.target.value; renderAgenda(); } };
$('agMove').onclick = () => {
  tasks.filter(t => t.date === sel && !t.done).forEach(t => t.date = today());
  saveT(); sel = today(); renderAgenda();
};
document.addEventListener('click', e => {
  const g = e.target.closest('[data-goto]');
  if (g) document.querySelector(`#tabbar [data-tab="${g.dataset.goto}"]`).click();
});

// ================= Notlar (günlük) =================
const KN = 'yks_notes';
let notes = load(KN), editing = null;
const saveN = () => localStorage.setItem(KN, JSON.stringify(notes));
function resetNoteForm() {
  editing = null; $('ntHead').textContent = 'Yeni not'; $('ntSave').textContent = 'Kaydet'; $('ntCancel').hidden = true;
  $('ntTitle').value = ''; $('ntText').value = ''; $('ntDate').value = today();
}
function renderNotes() {
  const q = $('ntSearch').value.trim().toLocaleLowerCase('tr-TR');
  const list = notes.filter(n => !q || (n.title + ' ' + n.text).toLocaleLowerCase('tr-TR').includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
  const groups = {};
  list.forEach(n => (groups[n.date] = groups[n.date] || []).push(n));
  $('ntList').innerHTML = Object.keys(groups).map(d => `<section class="card"><div class="muted nt-date">${longDate(d)}</div>
    ${groups[d].map(n => `<article class="nt"><div class="nt-top"><b>${esc(n.title || '')}</b><span class="acts"><button data-ned="${n.id}" aria-label="Düzenle">✎</button><button data-nrm="${n.id}" aria-label="Sil">🗑</button></span></div><p>${esc(n.text)}</p></article>`).join('')}</section>`).join('')
    || '<p class="muted card">Not bulunamadı.</p>';
}
$('ntForm').onsubmit = e => {
  e.preventDefault();
  const data = { date: $('ntDate').value, title: $('ntTitle').value.trim(), text: $('ntText').value.trim() };
  if (!data.text) return;
  if (editing) Object.assign(notes.find(n => n.id === editing), data); else notes.push({ id: uid(), ts: Date.now(), ...data });
  saveN(); resetNoteForm(); renderNotes();
};
$('ntCancel').onclick = resetNoteForm;
$('ntSearch').oninput = renderNotes;
$('ntList').onclick = e => {
  const ed = e.target.closest('[data-ned]'), rm = e.target.closest('[data-nrm]');
  if (ed) {
    const n = notes.find(x => x.id === ed.dataset.ned); editing = n.id;
    $('ntHead').textContent = 'Notu düzenle'; $('ntSave').textContent = 'Güncelle'; $('ntCancel').hidden = false;
    $('ntDate').value = n.date; $('ntTitle').value = n.title; $('ntText').value = n.text;
    $('ntForm').scrollIntoView({ behavior: 'smooth' });
  } else if (rm && confirm('Bu not silinsin mi?')) { notes = notes.filter(n => n.id !== rm.dataset.nrm); saveN(); renderNotes(); }
};

resetNoteForm(); renderNotes(); renderAgenda();
})();
