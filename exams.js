(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const K = 'yks_exams', K_FLD = 'yks_ayt_field', K_TGT = 'yks_exam_targets';

const TYT_SUBJ = [['Türkçe', 40], ['Matematik', 40], ['Tarih', 5], ['Coğrafya', 5], ['Felsefe', 5], ['Din Kültürü', 5], ['Fizik', 7], ['Kimya', 7], ['Biyoloji', 6]];
const AYT_FIELDS = {
  SAY: [['Matematik', 40], ['Fizik', 14], ['Kimya', 13], ['Biyoloji', 13]],
  EA: [['Matematik', 40], ['Edebiyat', 24], ['Tarih-1', 10], ['Coğrafya-1', 6]],
  SOZ: [['Edebiyat', 24], ['Tarih-1', 10], ['Coğrafya-1', 6], ['Tarih-2', 11], ['Coğrafya-2', 11], ['Felsefe Grubu', 12], ['Din Kültürü', 6]]
};
const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#a855f7', '#06b6d4', '#ec4899', '#84cc16', '#f97316'];

let exams; try { exams = JSON.parse(localStorage.getItem(K)) || []; } catch { exams = []; }
let field = localStorage.getItem(K_FLD) || 'SAY';
if (!AYT_FIELDS[field]) field = 'SAY';
let targets; try { targets = JSON.parse(localStorage.getItem(K_TGT)) || {}; } catch { targets = {}; }

const persist = () => localStorage.setItem(K, JSON.stringify(exams));
const subjOf = (t, f = field) => t === 'TYT' ? TYT_SUBJ : (AYT_FIELDS[f] || AYT_FIELDS.SAY);
const net = (d, y) => d - y / 4;
const fx = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fx(Math.abs(n));
const cls = n => n > 0 ? 'up' : n < 0 ? 'down' : '';
let type = 'TYT', view = 'TYT', pendingSplits = null;

// ================= Gerçek YKS Sınav Kronometresi =================
const SIM_DUR = { TYT: 165 * 60, AYT: 180 * 60 };
const SIM_PARTS = {
  TYT: ['Türkçe', 'Sosyal', 'Matematik', 'Fen'],
  SAY: ['Matematik', 'Fizik', 'Kimya', 'Biyoloji'],
  EA: ['Matematik', 'Edebiyat', 'Tarih-1', 'Coğrafya-1'],
  SOZ: ['Edebiyat', 'Tarih-1/2', 'Coğrafya-1/2', 'Felsefe/Din']
};
let sim = { type: 'TYT', running: false, startedAt: null, elapsedMs: 0, part: 0, partStart: null, splits: {}, w30: false, w15: false, iv: null };
const simParts = () => sim.type === 'TYT' ? SIM_PARTS.TYT : SIM_PARTS[field];
const simTotalMs = () => SIM_DUR[sim.type] * 1000;
const simElapsedMs = () => sim.elapsedMs + (sim.running ? Date.now() - sim.startedAt : 0);
const fmtHMS = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; };
const fmtMin = ms => `${Math.round(ms / 60000)} dk`;

function simBeep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach(t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 780; g.gain.value = 0.14; o.connect(g); g.connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.18); });
  } catch {}
  if (navigator.vibrate) navigator.vibrate([250, 100, 250]);
}

function flushSimPart() {
  if (!sim.running || sim.partStart === null) return;
  const name = simParts()[sim.part] || simParts()[0];
  sim.splits[name] = (sim.splits[name] || 0) + (Date.now() - sim.partStart);
  sim.partStart = Date.now();
}

function renderSim() {
  const rem = Math.max(0, simTotalMs() - simElapsedMs());
  $('simClock').textContent = fmtHMS(rem);
  $('simClock').style.color = rem <= 15 * 60000 ? 'var(--bad)' : rem <= 30 * 60000 ? 'var(--warn)' : '';
  const has = sim.running || sim.elapsedMs > 0;
  $('simStart').textContent = !sim.running && sim.elapsedMs > 0 ? 'Devam Et' : 'Sınavı Başlat';
  $('simStart').disabled = sim.running;
  $('simPause').disabled = !sim.running;
  $('simFinish').disabled = !has;
  const parts = simParts();
  $('simSplits').innerHTML = parts.map((p, i) => {
    const live = (sim.splits[p] || 0) + (sim.running && sim.part === i && sim.partStart ? Date.now() - sim.partStart : 0);
    return `<button type="button" class="split-btn ${sim.part === i ? 'on' : ''}" data-sp="${i}"><span>${p}</span><small>${fmtMin(live)}</small></button>`;
  }).join('');
  if (sim.running) {
    if (!sim.w30 && rem <= 30 * 60000 && rem > 15 * 60000) { sim.w30 = true; $('simWarn').textContent = '⚠ Son 30 dakika!'; simBeep(); }
    if (!sim.w15 && rem <= 15 * 60000 && rem > 0) { sim.w15 = true; $('simWarn').textContent = '⚠ Son 15 dakika!'; simBeep(); }
    if (rem <= 0) { $('simWarn').textContent = '⏱ Süre doldu!'; simBeep(); $('simFinish').click(); }
  }
}

document.querySelectorAll('[data-simtype]').forEach(b => b.onclick = () => {
  if ((sim.running || sim.elapsedMs > 0) && !confirm('Aktif sınav sayacı sıfırlansın mı?')) return;
  clearInterval(sim.iv);
  sim = { type: b.dataset.simtype, running: false, startedAt: null, elapsedMs: 0, part: 0, partStart: null, splits: {}, w30: false, w15: false, iv: null };
  document.querySelectorAll('[data-simtype]').forEach(x => x.classList.toggle('active', x === b));
  $('simWarn').textContent = ''; $('simSummary').hidden = true;
  renderSim();
});
$('simSplits').onclick = e => {
  const b = e.target.closest('[data-sp]'); if (!b) return;
  flushSimPart(); sim.part = +b.dataset.sp; renderSim();
};
$('simStart').onclick = () => {
  if (sim.running) return;
  sim.running = true; sim.startedAt = Date.now(); sim.partStart = Date.now();
  $('simSummary').hidden = true;
  clearInterval(sim.iv); sim.iv = setInterval(renderSim, 500); renderSim();
};
$('simPause').onclick = () => {
  if (!sim.running) return;
  flushSimPart();
  sim.elapsedMs += Date.now() - sim.startedAt; sim.running = false; sim.startedAt = null; sim.partStart = null;
  clearInterval(sim.iv); renderSim();
};
$('simFinish').onclick = () => {
  flushSimPart();
  const totalUsed = simElapsedMs();
  clearInterval(sim.iv);
  const summary = Object.entries(sim.splits).filter(([, v]) => v >= 30000).map(([k, v]) => `${k}: ${fmtMin(v)}`).join(' · ');
  pendingSplits = summary || `Süre: ${fmtMin(totalUsed)}`;
  $('simSummary').hidden = false;
  $('simSummary').innerHTML = `<b>${sim.type} sınavı bitti (${fmtMin(totalUsed)})</b><p>${esc(pendingSplits)} — Aşağıdan netlerini girip kaydedebilirsin.</p>`;
  type = sim.type;
  document.querySelectorAll('[data-extype]').forEach(x => x.classList.toggle('active', x.dataset.extype === type));
  $('exDate').value = today();
  buildRows();
  sim = { type: sim.type, running: false, startedAt: null, elapsedMs: 0, part: 0, partStart: null, splits: {}, w30: false, w15: false, iv: null };
  $('simWarn').textContent = '';
  renderSim();
};

// ================= Deneme Formu =================
function syncFieldBtns() {
  $('aytFieldWrap').hidden = type !== 'AYT';
  document.querySelectorAll('[data-field]').forEach(x => x.classList.toggle('active', x.dataset.field === field));
}
function buildRows() {
  syncFieldBtns();
  $('exRows').innerHTML = `<div class="ex-row head"><span>Ders</span><span>Doğru</span><span>Yanlış</span><span>Net</span></div>` +
    subjOf(type).map(([n, max], i) => `<div class="ex-row"><span>${n} <small class="muted">/${max}</small></span>
      <input type="number" min="0" max="${max}" inputmode="numeric" data-i="${i}" data-k="d" placeholder="0">
      <input type="number" min="0" max="${max}" inputmode="numeric" data-i="${i}" data-k="y" placeholder="0">
      <b id="exn${i}">0</b></div>`).join('');
  calc();
}
function readRows() {
  return subjOf(type).map(([n, max], i) => {
    const g = k => Math.max(0, Math.floor(+document.querySelector(`#exRows [data-i="${i}"][data-k="${k}"]`).value || 0));
    return { name: n, max, d: g('d'), y: g('y') };
  });
}
function calc() {
  let t = 0;
  readRows().forEach((r, i) => { const n = net(r.d, r.y); t += n; const el = $('exn' + i); el.textContent = fx(n); el.style.color = r.d + r.y > r.max ? 'var(--bad)' : ''; });
  $('exTotal').textContent = fx(t);
}
$('exRows').addEventListener('input', calc);
document.querySelectorAll('[data-extype]').forEach(b => b.onclick = () => {
  type = b.dataset.extype;
  document.querySelectorAll('[data-extype]').forEach(x => x.classList.toggle('active', x === b));
  buildRows();
});
document.querySelectorAll('[data-field]').forEach(b => b.onclick = () => {
  field = b.dataset.field;
  localStorage.setItem(K_FLD, field);
  buildRows(); renderSim(); render();
});
function today() { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; }

$('exForm').onsubmit = e => {
  e.preventDefault();
  const rows = readRows();
  const bad = rows.find(r => r.d + r.y > r.max);
  if (bad) { alert(`${bad.name}: doğru + yanlış, soru sayısını (${bad.max}) aşamaz.`); return; }
  if (!rows.some(r => r.d + r.y > 0)) { alert('En az bir derse doğru/yanlış girin.'); return; }
  const scores = {}; rows.forEach(r => scores[r.name] = { d: r.d, y: r.y });
  exams.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, field: type === 'AYT' ? field : null, date: $('exDate').value, name: $('exName').value.trim(), splits: pendingSplits || '', scores });
  pendingSplits = null; $('simSummary').hidden = true;
  persist(); $('exName').value = ''; buildRows(); view = type;
  document.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x.dataset.view === view));
  render();
};

// ================= Analiz & Hedef Net =================
const totalOf = ex => Object.values(ex.scores).reduce((t, s) => t + net(s.d, s.y), 0);
const subjNet = (ex, n) => ex.scores[n] ? net(ex.scores[n].d, ex.scores[n].y) : null;
const sdOf = a => { if (a.length < 2) return 0; const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
const lbl = ex => { const [, m, d] = ex.date.split('-'); return `${d}.${m}`; };
let c1, c2;

$('exTarget').onchange = e => {
  const v = parseFloat(e.target.value);
  if (v > 0) targets[view] = v; else delete targets[view];
  localStorage.setItem(K_TGT, JSON.stringify(targets));
  render();
};

function render() {
  const list = exams.filter(e => e.type === view).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const tot = list.map(totalOf);
  const tgt = targets[view] || 0;
  $('exTargetLbl').textContent = view;
  $('exTarget').value = tgt || '';
  $('exTargetInfo').textContent = tgt && tot.length
    ? (tot[tot.length - 1] >= tgt ? `🎯 Hedefe ulaşıldı (+${fx(tot[tot.length - 1] - tgt)} net)` : `Hedefe kalan: ${fx(tgt - tot[tot.length - 1])} net`)
    : 'Grafikte kesikli hedef çizgisi görünür.';

  const box = (t, v, c = '', s = '') => `<div class="card stat"><div class="muted">${t}</div><div class="big ${c}">${v}</div>${s ? `<div class="muted">${s}</div>` : ''}</div>`;
  if (!list.length) $('exStats').innerHTML = box('Deneme', '0');
  else {
    const last = tot[tot.length - 1], prev = tot.length > 1 ? tot[tot.length - 2] : null;
    const avg = tot.reduce((a, b) => a + b, 0) / tot.length;
    $('exStats').innerHTML = box('Son deneme', fx(last) + ' net') + box('Öncekine göre', prev === null ? '—' : sgn(last - prev), prev === null ? '' : cls(last - prev))
      + box('Ortalama', fx(avg), '', `${list.length} deneme`) + box('En yüksek', fx(Math.max(...tot)), 'up', `En düşük ${fx(Math.min(...tot))}`)
      + box('Dalgalanma (±)', fx(sdOf(tot)), '', 'standart sapma')
      + box('Son 3 ort. – genel', list.length >= 3 ? sgn(tot.slice(-3).reduce((a, b) => a + b, 0) / 3 - avg) : '—', list.length >= 3 ? cls(tot.slice(-3).reduce((a, b) => a + b, 0) / 3 - avg) : '');
  }

  const labels = list.map(lbl);
  const opts = { plugins: { legend: { display: false }, tooltip: { callbacks: { title: i => list[i[0].dataIndex] && (list[i[0].dataIndex].name || list[i[0].dataIndex].date) } } }, scales: { y: { beginAtZero: true }, x: {} }, maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: false } };
  if (c1) c1.destroy(); if (c2) c2.destroy();
  const ds1 = [{ label: 'Toplam net', data: tot.map(v => +v.toFixed(2)), borderColor: '#06b6d4', backgroundColor: 'rgba(6,182,212,0.16)', fill: true, tension: 0.25, pointRadius: 4 }];
  if (tgt > 0 && labels.length) {
    ds1.push({ label: `Hedef (${fx(tgt)})`, data: labels.map(() => tgt), borderColor: '#10b981', borderDash: [6, 6], borderWidth: 2, pointRadius: 0, fill: false });
  }
  c1 = new Chart($('chExTotal'), { type: 'line', data: { labels, datasets: ds1 }, options: { ...opts, plugins: { ...opts.plugins, legend: { display: tgt > 0 } } } });

  const activeSubjs = subjOf(view);
  const names = activeSubjs.map(s => s[0]);
  c2 = new Chart($('chExSubj'), { type: 'line', data: { labels, datasets: names.map((n, i) => ({ label: n, data: list.map(e => { const v = subjNet(e, n); return v === null ? null : +v.toFixed(2); }), borderColor: COLORS[i % COLORS.length], backgroundColor: COLORS[i % COLORS.length], tension: 0.25, pointRadius: 3, spanGaps: true })) },
    options: { ...opts, plugins: { ...opts.plugins, legend: { display: true, labels: { boxWidth: 12 } } } } });

  let h = '<thead><tr><th>Ders</th><th>Son</th><th>Önceki fark</th><th>Ort.</th><th>En iyi</th><th>±</th></tr></thead><tbody>';
  for (const [n, max] of activeSubjs) {
    const v = list.map(e => subjNet(e, n)).filter(x => x !== null);
    if (!v.length) { h += `<tr><td>${n}</td><td colspan="5" class="muted">veri yok</td></tr>`; continue; }
    const d = v.length > 1 ? v[v.length - 1] - v[v.length - 2] : null;
    h += `<tr><td>${n} <small class="muted">/${max}</small></td><td>${fx(v[v.length - 1])}</td><td class="${d === null ? '' : cls(d)}">${d === null ? '—' : sgn(d)}</td><td>${fx(v.reduce((a, b) => a + b, 0) / v.length)}</td><td>${fx(Math.max(...v))}</td><td>${fx(sdOf(v))}</td></tr>`;
  }
  $('exTable').innerHTML = h + '</tbody>';

  const all = [...exams].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  $('exEmpty').hidden = all.length > 0;
  $('exHist').innerHTML = all.map(e => {
    const parts = Object.entries(e.scores).map(([n, s]) => `${esc(n)} ${fx(net(s.d, s.y))}`).join(' · ');
    return `<li><div><span class="subj">${e.type}${e.field ? ' ' + e.field : ''} · ${esc(e.name || 'Deneme')}</span><div class="muted">${e.date.split('-').reverse().join('.')}${e.splits ? ' · ⏱ ' + esc(e.splits) : ''}</div></div>
      <div><span class="dur">${fx(totalOf(e))} net</span><button class="del" data-id="${e.id}">Sil</button></div><div class="note">${parts}</div></li>`;
  }).join('');
}

document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
  view = b.dataset.view;
  document.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === b));
  render();
});
$('exHist').onclick = e => {
  const id = e.target.dataset && e.target.dataset.id;
  if (id && confirm('Bu deneme silinsin mi?')) { exams = exams.filter(x => x.id !== id); persist(); render(); }
};
window.addEventListener('yks:tab', e => { if (e.detail === 'exams') render(); });

$('exDate').value = today();
buildRows(); renderSim(); render();
})();
