(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const trLower = s => s.toLocaleLowerCase('tr-TR');

// ================= Sekmeler =================
const TABS = ['timer', 'topics', 'plan', 'exams', 'agenda', 'notes', 'pool', 'goals'];
const META = {
  timer: ['', 'Kronometre', '#6366f1'], agenda: ['', 'Ajanda', '#f59e0b'], goals: ['', 'Hedefler', '#f97316'],
  topics: ['', 'Konu Takibi', '#10b981'], plan: ['', 'Haftalık Program', '#a855f7'], exams: ['', 'Deneme Analizi', '#06b6d4'],
  pool: ['', 'Hata Defteri', '#f43f5e'], notes: ['', 'Notlar', '#ec4899']
};
function showTab(name) {
  if (!TABS.includes(name)) name = 'timer';
  const m = META[name];
  document.body.dataset.tab = name;
  document.body.style.setProperty('--tab', m[2]);
  $('pageIcon').textContent = m[0]; $('pageName').textContent = m[1];
  document.title = m[1] + ' · YKS Takip';
  TABS.forEach(t => $('tab-' + t).hidden = t !== name);
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  localStorage.setItem('yks_tab', name);
  window.scrollTo(0, 0);
  window.dispatchEvent(new CustomEvent('yks:tab', { detail: name }));
}
$('tabbar').onclick = e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); };

// ================= Konu Takibi =================
const K_TOP = 'yks_topics';
let topics = load(K_TOP, { done: {}, custom: {} });
topics.done = topics.done || {}; topics.custom = topics.custom || {}; topics.at = topics.at || {}; topics.rev = topics.rev || {};
let exam = 'TYT', filter = 'all', query = '';
const openSet = new Set();
const saveTopics = () => save(K_TOP, topics);
const tid = (ex, d, t) => `${ex}|${d}|${t}`;

function topicsOf(ex, d) {
  const base = window.YKS_CURRICULUM[ex][d].map(n => ({ name: n, custom: false }));
  const extra = (topics.custom[`${ex}|${d}`] || []).map(n => ({ name: n, custom: true }));
  return base.concat(extra);
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

function renderTopics() {
  const cur = window.YKS_CURRICULUM[exam];
  let totalAll = 0, doneAll = 0;
  const q = trLower(query.trim());
  const list = $('tpList'); list.innerHTML = '';
  for (const d of Object.keys(cur)) {
    const all = topicsOf(exam, d);
    const doneN = all.filter(t => topics.done[tid(exam, d, t.name)]).length;
    totalAll += all.length; doneAll += doneN;
    const dMatch = q && trLower(d).includes(q);
    const shown = all.filter(t => {
      const done = !!topics.done[tid(exam, d, t.name)];
      if (filter === 'done' && !done) return false;
      if (filter === 'todo' && done) return false;
      return !q || dMatch || trLower(t.name).includes(q);
    });
    if ((q || filter !== 'all') && !shown.length) continue;
    const det = document.createElement('details');
    det.className = 'card acc';
    det.dataset.key = exam + '|' + d;
    det.open = openSet.has(det.dataset.key) || !!q;
    const p = pct(doneN, all.length);
    det.innerHTML = `<summary><div class="acc-title"><b>${esc(d)}</b><span class="muted">${doneN}/${all.length} · %${p}</span></div><div class="bar sm"><i style="width:${p}%"></i></div></summary>
      <ul class="topics">${shown.map(t => {
        const id = tid(exam, d, t.name), done = !!topics.done[id];
        return `<li class="${done ? 'done' : ''}"><label><input type="checkbox" data-id="${esc(id)}" ${done ? 'checked' : ''}><span>${esc(t.name)}</span>${done && topics.at[id] ? `<small class="rev">🔁 ${topics.rev[id] || 0}/4</small>` : ''}</label>${t.custom ? `<button class="x" data-del="${esc(d)}" data-name="${esc(t.name)}" aria-label="Konuyu sil">×</button>` : ''}</li>`;
      }).join('')}</ul>
      <button class="link add-topic" data-d="${esc(d)}">+ Konu Ekle</button>`;
    list.appendChild(det);
  }
  if (!list.children.length) list.innerHTML = '<p class="muted card">Eşleşen konu yok.</p>';
  const P = pct(doneAll, totalAll);
  $('tpText').textContent = `${exam}: ${doneAll} / ${totalAll} konu tamamlandı`;
  $('tpPct').textContent = '%' + P;
  $('tpBar').style.width = P + '%';
}
// Güncelleme sırasında yalnızca sayıları tazele (arama kutusu odağı korunur)
$('tpList').addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.key && !query) { d.open ? openSet.add(d.dataset.key) : openSet.delete(d.dataset.key); } }, true);
$('tpList').addEventListener('change', e => {
  const id = e.target.dataset.id; if (!id) return;
  if (e.target.checked) { topics.done[id] = true; topics.at[id] = isoOf(new Date()); topics.rev[id] = 0; }
  else { delete topics.done[id]; delete topics.at[id]; delete topics.rev[id]; }
  saveTopics(); renderTopics();
});
$('tpList').addEventListener('click', e => {
  const add = e.target.closest('.add-topic');
  if (add) {
    const name = (prompt('Yeni konu adı:') || '').trim();
    if (!name) return;
    const key = `${exam}|${add.dataset.d}`;
    if (topicsOf(exam, add.dataset.d).some(t => t.name === name)) { alert('Bu konu zaten var.'); return; }
    (topics.custom[key] = topics.custom[key] || []).push(name);
    openSet.add(key); saveTopics(); renderTopics(); return;
  }
  const del = e.target.closest('.x');
  if (del && confirm('Bu konu silinsin mi?')) {
    const key = `${exam}|${del.dataset.del}`;
    topics.custom[key] = (topics.custom[key] || []).filter(n => n !== del.dataset.name);
    delete topics.done[tid(exam, del.dataset.del, del.dataset.name)];
    saveTopics(); renderTopics();
  }
});
document.querySelectorAll('[data-exam]').forEach(b => b.onclick = () => {
  exam = b.dataset.exam;
  document.querySelectorAll('[data-exam]').forEach(x => x.classList.toggle('active', x === b));
  renderTopics();
});
document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
  filter = b.dataset.f;
  document.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('active', x === b));
  renderTopics();
});
$('tpSearch').oninput = e => { query = e.target.value; renderTopics(); };

// ================= Aralıklı tekrar (1-3-7-21 gün) =================
const INTERVALS = [1, 3, 7, 21];
function isoOf(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addISO(s, n) { const [y, m, d] = s.split('-').map(Number); return isoOf(new Date(y, m - 1, d + n)); }
function dayDiff(a, b) { const f = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }; return Math.round((f(a) - f(b)) / 864e5); }
function dueReviews() {
  const today = isoOf(new Date()), out = [];
  for (const id of Object.keys(topics.done)) {
    const at = topics.at[id]; if (!at) continue;
    const r = topics.rev[id] || 0; if (r >= INTERVALS.length) continue;
    const due = addISO(at, INTERVALS[r]);
    if (due <= today) out.push({ id, r, due, late: dayDiff(today, due) });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}
window.YKS_SRS = { due: dueReviews, done(id) { topics.rev[id] = (topics.rev[id] || 0) + 1; saveTopics(); renderTopics(); } };

// ================= Haftalık Program =================
const K_PLAN = 'yks_schedule';
const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
let plan = load(K_PLAN, { items: [] });
if (!Array.isArray(plan.items)) plan = { items: [] };
const savePlan = () => save(K_PLAN, plan);
const fmtMin = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} sa${m % 60 ? ' ' + m % 60 + ' dk' : ''}` : `${m} dk`; };

function renderPlan() {
  const today = (new Date().getDay() + 6) % 7;
  const wrap = $('week'); wrap.innerHTML = '';
  DAYS.forEach((name, i) => {
    const items = plan.items.filter(x => x.day === i);
    const done = items.filter(x => x.done).length;
    const mins = items.reduce((t, x) => t + (x.target || 0), 0);
    const card = document.createElement('section');
    card.className = 'card day' + (i === today ? ' today' : '');
    card.innerHTML = `<div class="day-head"><h3>${name}${i === today ? ' <small>bugün</small>' : ''}</h3>
        <span class="muted">${items.length ? `${done}/${items.length}${mins ? ' · ' + fmtMin(mins) : ''}` : ''}</span></div>
      <ul class="plan-items">${items.map(x => `<li class="${x.done ? 'done' : ''}">
        <label><input type="checkbox" data-pid="${x.id}" ${x.done ? 'checked' : ''}><span><b>${esc(x.subject)}</b>${x.note ? `<em>${esc(x.note)}</em>` : ''}${x.target ? `<small>Hedef: ${fmtMin(x.target)}</small>` : ''}</span></label>
        <span class="acts"><button data-edit="${x.id}" aria-label="Düzenle">✎</button><button data-rm="${x.id}" aria-label="Sil">🗑</button></span></li>`).join('')}</ul>
      <div class="day-foot"><button class="btn" data-add="${i}">+ Ders/Görev Ekle</button>${items.length ? `<button class="link" data-clear="${i}">Günü temizle</button>` : ''}</div>`;
    wrap.appendChild(card);
  });
  const all = plan.items.length, dn = plan.items.filter(x => x.done).length;
  $('plSummary').textContent = all ? `${dn}/${all} görev tamamlandı (%${pct(dn, all)})` : 'Henüz görev eklenmedi.';
}

const dlg = $('plDialog');
let editId = null;
const sel = (el, arr) => { el.innerHTML = ''; arr.forEach(([v, t]) => el.add(new Option(t, v))); };
sel($('plDay'), DAYS.map((d, i) => [i, d]));
sel($('plSubject'), window.YKS_SUBJECTS.map(s => [s, s]));
function openDlg(day, item) {
  editId = item ? item.id : null;
  $('plTitle').textContent = item ? 'Görevi Düzenle' : 'Ders/Görev Ekle';
  $('plDay').value = item ? item.day : day;
  $('plSubject').value = item ? item.subject : window.YKS_SUBJECTS[0];
  $('plNote').value = item ? item.note : '';
  const t = item && item.target;
  if (t && t % 60 === 0) { $('plTarget').value = t / 60; $('plUnit').value = 'sa'; }
  else { $('plTarget').value = t || ''; $('plUnit').value = 'dk'; }
  dlg.showModal();
}
$('plCancel').onclick = () => dlg.close();
$('plForm').addEventListener('submit', e => {
  e.preventDefault();
  let v = parseFloat($('plTarget').value);
  const target = v > 0 ? Math.round($('plUnit').value === 'sa' ? v * 60 : v) : 0;
  const data = { day: +$('plDay').value, subject: $('plSubject').value, note: $('plNote').value.trim(), target };
  if (editId) Object.assign(plan.items.find(x => x.id === editId), data);
  else plan.items.push({ id: uid(), done: false, ...data });
  savePlan(); dlg.close(); renderPlan();
});
$('week').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.add !== undefined) openDlg(+d.add);
  else if (d.edit) openDlg(0, plan.items.find(x => x.id === d.edit));
  else if (d.rm) { if (confirm('Bu görev silinsin mi?')) { plan.items = plan.items.filter(x => x.id !== d.rm); savePlan(); renderPlan(); } }
  else if (d.clear !== undefined) { if (confirm(DAYS[d.clear] + ' günündeki tüm görevler silinsin mi?')) { plan.items = plan.items.filter(x => x.day !== +d.clear); savePlan(); renderPlan(); } }
});
$('week').addEventListener('change', e => {
  const id = e.target.dataset.pid; if (!id) return;
  plan.items.find(x => x.id === id).done = e.target.checked; savePlan(); renderPlan();
});
$('plReset').onclick = () => {
  if (!plan.items.some(x => x.done)) return;
  if (confirm('Tüm tikler kaldırılsın mı? (Görevler silinmez)')) { plan.items.forEach(x => x.done = false); savePlan(); renderPlan(); }
};

// ================= Başlat =================
renderTopics(); renderPlan();
showTab(localStorage.getItem('yks_tab') || 'timer');
})();

