(() => {
'use strict';
const SUBJECTS = ['TYT Türkçe','TYT Matematik','Geometri','TYT Fizik','TYT Kimya','TYT Biyoloji','TYT Sosyal','TYT Tarih','TYT Coğrafya','TYT Felsefe','TYT Din Kültürü','AYT Matematik','AYT Geometri','AYT Fizik','AYT Kimya','AYT Biyoloji','Diğer'];
window.YKS_SUBJECTS = SUBJECTS;
const K_SESS = 'yks.sessions.v1', K_TIMER = 'yks.timer.v1', K_SUBJ = 'yks.lastSubject';
const $ = id => document.getElementById(id);

// ---------- storage ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let sessions = load(K_SESS, []);
// timer: {running:boolean, startedAt:ms|null, accMs:number}
let timer = load(K_TIMER, { running: false, startedAt: null, accMs: 0 });

// ---------- helpers ----------
const pad = n => String(n).padStart(2, '0');
const elapsedMs = () => timer.accMs + (timer.running ? Date.now() - timer.startedAt : 0);
function fmtClock(ms) { const s = Math.floor(ms / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; }
function fmtDur(sec) {
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return h ? `${h} sa ${m % 60} dk` : `${m} dk`;
}
function fmtHist(sec) { return fmtClock(sec * 1000); }
const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function startOfWeek(d) { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; } // Pazartesi
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sumBetween = (a, b, subj) => sessions.filter(s => s.ts >= a && s.ts < b && (!subj || s.subject === subj)).reduce((t, s) => t + s.seconds, 0);
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- timer ----------
const subjectEl = $('subject');
SUBJECTS.forEach(s => subjectEl.add(new Option(s, s)));
subjectEl.value = load(K_SUBJ, SUBJECTS[0]) || SUBJECTS[0];
subjectEl.onchange = () => save(K_SUBJ, subjectEl.value);

let raf = null;
function renderTimer() {
  $('clock').textContent = fmtClock(elapsedMs());
  const has = timer.running || timer.accMs > 0;
  $('startBtn').textContent = pomo.on && pomo.breakStart ? 'Molayı Bitir, Devam Et' : (!timer.running && timer.accMs > 0 ? 'Devam Et' : 'Başlat');
  $('startBtn').disabled = timer.running;
  $('pauseBtn').disabled = !timer.running;
  $('finishBtn').disabled = !has;
  $('discardBtn').hidden = !has;
  document.querySelector('.timer-card').classList.toggle('running', timer.running);
  document.title = timer.running ? `${fmtClock(elapsedMs())} · YKS Takip` : (($('pageName') && $('pageName').textContent ? $('pageName').textContent + ' · ' : '') + 'YKS Takip');
  renderPomoStatus(); renderGoal();
}
function tick() { pomoCheck(); renderTimer(); }
function ensureTicker() {
  clearInterval(raf);
  // Yalnızca ekranı yenilemek için; süre Date.now() farkından hesaplanır.
  if (timer.running || (pomo.on && pomo.breakStart)) raf = setInterval(tick, 250);
}
$('startBtn').onclick = () => {
  if (timer.running) return;
  if (pomo.on) { primeAudio(); if (pomo.breakStart) { pomo.breakStart = null; pomo.base = timer.accMs; } savePomo(); }
  timer.running = true; timer.startedAt = Date.now();
  save(K_TIMER, timer); ensureTicker(); renderTimer(); syncWakeLock();
};
$('pauseBtn').onclick = () => {
  if (!timer.running) return;
  timer.accMs += Date.now() - timer.startedAt;
  timer.running = false; timer.startedAt = null;
  save(K_TIMER, timer); ensureTicker(); renderTimer(); syncWakeLock();
};
function resetTimer() { timer = { running: false, startedAt: null, accMs: 0 }; save(K_TIMER, timer); pomo.base = 0; pomo.breakStart = null; pomo.cycles = 0; savePomo(); ensureTicker(); renderTimer(); }
$('finishBtn').onclick = () => {
  const seconds = Math.round(elapsedMs() / 1000);
  if (seconds < 1) { resetTimer(); return; }
  const questions = Math.max(0, Math.floor(+$('qCountIn').value || 0));
  sessions.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), subject: subjectEl.value, seconds, questions, note: $('note').value.trim() });
  save(K_SESS, sessions);
  $('note').value = ''; $('qCountIn').value = '';
  resetTimer(); renderAll();
};
$('discardBtn').onclick = () => { if (confirm('Süre kaydedilmeden sıfırlansın mı?')) resetTimer(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pomoCheck(); ensureTicker(); renderTimer(); } });

// ---------- pomodoro ----------
const K_POMO = 'yks_pomo';
let pomo = Object.assign({ on: false, work: 25, brk: 5, base: 0, breakStart: null, cycles: 0 }, load(K_POMO, {}));
const savePomo = () => save(K_POMO, pomo);
let audioCtx = null;
function primeAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch {} }
function beep() {
  try {
    primeAudio();
    [0, 0.25, 0.5].forEach(t => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audioCtx.destination);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.18);
    });
  } catch {}
}
function alertUser(title, body) {
  beep();
  if (navigator.vibrate) navigator.vibrate([300, 120, 300]);
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, icon: 'icon.svg' }); } catch {}
}
const fmtMS = ms => `${pad(Math.floor(ms / 60000))}:${pad(Math.floor(ms % 60000 / 1000))}`;
// Süre Date.now() farkından hesaplanır; sekme arka planda kalsa da hedef zamanı doğru yakalanır.
function pomoCheck() {
  if (!pomo.on) return;
  const now = Date.now();
  if (timer.running) {
    const target = pomo.base + pomo.work * 60000;
    if (elapsedMs() >= target) {
      pomo.breakStart = timer.startedAt + (target - timer.accMs);
      timer.accMs = target; timer.running = false; timer.startedAt = null;
      pomo.cycles++;
      save(K_TIMER, timer); savePomo(); ensureTicker();
      alertUser('Mola zamanı ☕', `${pomo.work} dk odak tamamlandı. ${pomo.brk} dk mola ver.`);
    }
  } else if (pomo.breakStart && now - pomo.breakStart >= pomo.brk * 60000) {
    pomo.breakStart = null; pomo.base = timer.accMs; savePomo();
    alertUser('Mola bitti 🍅', 'Devam etmeye hazırsan başlat.');
  }
}
function renderPomoStatus() {
  const el = $('pomoStatus');
  if (!pomo.on) { el.hidden = true; return; }
  el.hidden = false;
  if (pomo.breakStart) {
    el.className = 'pomo-status brk';
    el.textContent = `☕ Mola ${fmtMS(Math.max(0, pomo.brk * 60000 - (Date.now() - pomo.breakStart)))} · tur ${pomo.cycles} tamamlandı`;
  } else {
    el.className = 'pomo-status';
    el.textContent = `🍅 Odak ${fmtMS(Math.min(pomo.work * 60000, Math.max(0, elapsedMs() - pomo.base)))} / ${pomo.work}:00 · tur ${pomo.cycles + 1}`;
  }
}
$('pomoOn').checked = pomo.on; $('pomoWork').value = pomo.work; $('pomoBrk').value = pomo.brk;
$('pomoOn').onchange = e => {
  pomo.on = e.target.checked; pomo.breakStart = null;
  if (pomo.on) { primeAudio(); pomo.base = elapsedMs(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); }
  savePomo(); ensureTicker(); renderTimer();
};
$('pomoWork').onchange = e => { pomo.work = Math.max(1, Math.min(120, +e.target.value || 25)); e.target.value = pomo.work; savePomo(); renderTimer(); };
$('pomoBrk').onchange = e => { pomo.brk = Math.max(1, Math.min(60, +e.target.value || 5)); e.target.value = pomo.brk; savePomo(); renderTimer(); };

// ---------- günlük hedef, seri, geri sayım ----------
const K_GOAL = 'yks_goal';
let goal = Object.assign({ min: 240 }, load(K_GOAL, {}));
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
function dayTotals() { const m = {}; sessions.forEach(s => { const k = dayKey(new Date(s.ts)); m[k] = (m[k] || 0) + s.seconds; }); return m; }
window.YKS_getSessions = () => sessions;
window.YKS_dayTotals = dayTotals;
window.YKS_goal = () => goal.min;
function streaks() {
  const m = dayTotals(), g = goal.min * 60, keys = Object.keys(m).sort();
  let best = 0, cur = 0;
  if (keys.length) { let run = 0; const end = startOfDay(new Date()); for (let d = parseKey(keys[0]); d <= end; d = addDays(d, 1)) { if ((m[dayKey(d)] || 0) >= g) { run++; best = Math.max(best, run); } else run = 0; } }
  let d = startOfDay(new Date()); if ((m[dayKey(d)] || 0) < g) d = addDays(d, -1);
  while ((m[dayKey(d)] || 0) >= g) { cur++; d = addDays(d, -1); }
  return { cur, best };
}
function renderGoal() {
  const g = goal.min * 60, t0 = startOfDay(new Date());
  const live = sumBetween(+t0, +addDays(t0, 1)) + ((timer.running || timer.accMs > 0) ? elapsedMs() / 1000 : 0);
  const p = g ? live / g : 0;
  $('goalArc').style.strokeDashoffset = 263.9 * (1 - Math.min(1, p));
  $('goalPct').textContent = Math.round(p * 100) + '%';
  $('goalText').textContent = `${fmtDur(live)} / ${fmtDur(g)}`;
  $('goalRing').classList.toggle('met', p >= 1);
}
function renderStreak() {
  const s = streaks();
  $('goalStreak').textContent = `🔥 ${s.cur} gün seri · en iyi ${s.best} gün`;
  const ex = localStorage.getItem('yks_exam_date');
  const left = ex ? Math.ceil((parseKey(ex) - startOfDay(new Date())) / 864e5) : null;
  $('goalCount').textContent = left === null ? '📅 Sınav tarihini Hedefler sekmesinden gir.' : left >= 0 ? `📅 YKS'ye ${left} gün kaldı` : '📅 Sınav tarihi geçti';
  renderGoal();
}
$('goalHours').value = goal.min / 60;
$('goalHours').onchange = e => { const h = Math.max(0.5, Math.min(16, +e.target.value || 4)); goal.min = Math.round(h * 60); e.target.value = h; save(K_GOAL, goal); renderStreak(); };

// ---------- odak (zen) modu, wake lock, klavye kısayolları ve odak sesleri ----------
let wakeLock = null;
async function syncWakeLock() {
  if (!('wakeLock' in navigator)) return;
  const need = timer.running || document.body.classList.contains('zen');
  try {
    if (need && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!need && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
function toggleZen(force) {
  const on = force !== undefined ? force : !document.body.classList.contains('zen');
  document.body.classList.toggle('zen', on);
  $('zenBtn').textContent = on ? '✕ Odak Modundan Çık' : '⛶ Odak Modu';
  syncWakeLock();
}
$('zenBtn').onclick = () => toggleZen();
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('zen')) { toggleZen(false); return; }
  if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) && document.body.dataset.tab === 'timer') {
    e.preventDefault();
    (timer.running ? $('pauseBtn') : $('startBtn')).click();
  }
});

// İnternetsiz Web Audio odak sesleri (Yağmur, Kahverengi, Pembe gürültü)
let ambNode = null, ambGain = null, ambMode = 'off';
function stopAmbient() { try { if (ambNode) ambNode.stop(); } catch {} ambNode = null; }
function startAmbient(mode) {
  stopAmbient(); ambMode = mode;
  document.querySelectorAll('#ambBtns button').forEach(b => b.classList.toggle('on', b.dataset.amb === mode));
  if (mode === 'off') return;
  try {
    primeAudio();
    const sr = audioCtx.sampleRate, len = sr * 3, buf = audioCtx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    if (mode === 'brown') {
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    } else if (mode === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.06; b6 = w * 0.115926;
      }
    } else { // rain: yumuşak filtrelenmiş beyaz + damla dokusu
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.002 ? 0.9 : 0.25);
    }
    const src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
    const flt = audioCtx.createBiquadFilter();
    flt.type = mode === 'rain' ? 'bandpass' : 'lowpass';
    flt.frequency.value = mode === 'rain' ? 1100 : mode === 'brown' ? 420 : 1600;
    ambGain = audioCtx.createGain(); ambGain.gain.value = (+$('ambVol').value || 0.35) * 0.45;
    src.connect(flt); flt.connect(ambGain); ambGain.connect(audioCtx.destination);
    src.start(); ambNode = src;
  } catch {}
}
$('ambBtns').onclick = e => { const b = e.target.closest('[data-amb]'); if (b) startAmbient(b.dataset.amb); };
$('ambVol').oninput = e => { if (ambGain) ambGain.gain.value = (+e.target.value || 0) * 0.45; };

// ---------- history ----------
function renderHistory() {
  const ul = $('history'); ul.innerHTML = '';
  const list = [...sessions].sort((a, b) => b.ts - a.ts);
  $('empty').hidden = list.length > 0;
  for (const s of list) {
    const li = document.createElement('li');
    const d = new Date(s.ts);
    li.innerHTML = `<div><span class="subj">${esc(s.subject)}</span><div class="muted">${s.manual ? '✍ ' : ''}${d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })} ${pad(d.getHours())}:${pad(d.getMinutes())}${s.questions ? ` · ${s.questions} soru` : ''}</div></div>
      <div><span class="dur">${fmtHist(s.seconds)}</span><button class="del" data-id="${s.id}" aria-label="Sil">Sil</button></div>
      ${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}`;
    ul.appendChild(li);
  }
}
$('history').onclick = e => {
  const id = e.target.dataset && e.target.dataset.id;
  if (!id || !confirm('Bu kayıt silinsin mi?')) return;
  sessions = sessions.filter(s => s.id !== id); save(K_SESS, sessions); renderAll();
};

// ---------- stats ----------
function renderStats() {
  const now = new Date(), t0 = startOfDay(now), w0 = startOfWeek(now), lw0 = addDays(w0, -7), w1 = addDays(w0, 7);
  const today = sumBetween(+t0, +addDays(t0, 1));
  const week = sumBetween(+w0, +w1), last = sumBetween(+lw0, +w0);
  $('stToday').textContent = fmtDur(today);
  $('stWeek').textContent = fmtDur(week);
  $('stLast').textContent = fmtDur(last);
  const diff = week - last, el = $('stDiff');
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  const pct = last > 0 ? ` (${sign}%${Math.abs(Math.round(diff / last * 100))})` : (week > 0 ? ' (yeni)' : '');
  el.textContent = `${sign}${fmtDur(Math.abs(diff))}${pct}`;
  el.className = 'big ' + (diff > 0 ? 'up' : diff < 0 ? 'down' : '');
  // Adil kıyas: geçen haftanın aynı güne kadarki süresi
  const dayIdx = Math.floor((t0 - w0) / 864e5);
  const lastSame = sumBetween(+lw0, +addDays(lw0, dayIdx + 1));
  const thisSoFar = sumBetween(+w0, +addDays(t0, 1));
  const d2 = thisSoFar - lastSame, s2 = d2 > 0 ? '+' : d2 < 0 ? '−' : '';
  const p2 = lastSame > 0 ? ` (${s2}%${Math.abs(Math.round(d2 / lastSame * 100))})` : '';
  $('stDiff2').textContent = `Aynı güne kadar: ${s2}${fmtDur(Math.abs(d2))}${p2}`;
  const m0 = new Date(now.getFullYear(), now.getMonth(), 1), m1 = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  $('stMonth').textContent = fmtDur(sumBetween(+m0, +m1));
  const total = sessions.reduce((t, s) => t + s.seconds, 0);
  $('stTotal').textContent = fmtDur(total);
  $('stTotal2').textContent = `${(total / 3600).toFixed(1)} saat · ${sessions.length} oturum`;
  const qSum = (a, b) => sessions.filter(s => s.ts >= a && s.ts < b).reduce((t, s) => t + (s.questions || 0), 0);
  const qToday = qSum(+t0, +addDays(t0, 1)), qWeek = qSum(+w0, +w1), qAll = sessions.reduce((t, s) => t + (s.questions || 0), 0);
  $('stQToday').textContent = `${qToday} soru`;
  $('stQTotal').textContent = `Bu hafta ${qWeek} · toplam ${qAll}`;
}

// ---------- charts ----------
Chart.defaults.color = '#a1a1aa';
Chart.defaults.borderColor = 'rgba(255,255,255,0.07)';
Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
Chart.defaults.maintainAspectRatio = false;
let cDaily, cSubj;
const minTick = { callback: v => v + ' dk' };
const tipMin = { callbacks: { label: c => `${c.dataset.label ? c.dataset.label + ': ' : ''}${fmtDur(c.parsed.y * 60)}` } };
function renderCharts() {
  const t0 = startOfDay(new Date());
  const days = [...Array(7)].map((_, i) => addDays(t0, i - 6));
  const labels = days.map(d => d.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric' }));
  const dData = days.map(d => +(sumBetween(+d, +addDays(d, 1)) / 60).toFixed(1));
  if (cDaily) cDaily.destroy();
  cDaily = new Chart($('chartDaily'), { type: 'bar', data: { labels, datasets: [{ label: 'Süre', data: dData, backgroundColor: '#6366f1', hoverBackgroundColor: '#818cf8', borderRadius: 8, borderSkipped: false }] },
    options: { plugins: { legend: { display: false }, tooltip: tipMin }, scales: { y: { beginAtZero: true, ticks: minTick } } } });

  const w0 = startOfWeek(new Date()), lw0 = addDays(w0, -7), w1 = addDays(w0, 7);
  const thisW = SUBJECTS.map(s => +(sumBetween(+w0, +w1, s) / 60).toFixed(1));
  const lastW = SUBJECTS.map(s => +(sumBetween(+lw0, +w0, s) / 60).toFixed(1));
  if (cSubj) cSubj.destroy();
  cSubj = new Chart($('chartSubj'), { type: 'bar', data: { labels: SUBJECTS, datasets: [
    { label: 'Geçen hafta', data: lastW, backgroundColor: '#3f3f46', borderRadius: 6 },
    { label: 'Bu hafta', data: thisW, backgroundColor: '#10b981', borderRadius: 6 }] },
    options: { plugins: { tooltip: tipMin }, scales: { y: { beginAtZero: true, ticks: minTick }, x: { ticks: { maxRotation: 60, minRotation: 40 } } } } });
}

// ---------- manuel kayıt ----------
SUBJECTS.forEach(s => $('manSubject').add(new Option(s, s)));
function manDefaults() {
  const n = new Date();
  $('manDate').value = `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
  $('manTime').value = `${pad(n.getHours())}:${pad(n.getMinutes())}`;
  $('manSubject').value = subjectEl.value;
}
manDefaults();
$('manForm').onsubmit = e => {
  e.preventDefault();
  const seconds = ((+$('manH').value || 0) * 60 + (+$('manM').value || 0)) * 60;
  if (seconds <= 0) { alert('Süre girin (saat ve/veya dakika).'); return; }
  const [y, mo, d] = $('manDate').value.split('-').map(Number), [h, mi] = $('manTime').value.split(':').map(Number);
  const ts = new Date(y, mo - 1, d, h, mi).getTime();
  if (isNaN(ts)) { alert('Tarih/saat geçersiz.'); return; }
  if (ts > Date.now() + 60000) { alert('Gelecek bir zaman girilemez.'); return; }
  const questions = Math.max(0, Math.floor(+$('manQ').value || 0));
  sessions.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts, subject: $('manSubject').value, seconds, questions, note: $('manNote').value.trim(), manual: true });
  save(K_SESS, sessions);
  $('manH').value = ''; $('manM').value = ''; $('manQ').value = ''; $('manNote').value = ''; manDefaults();
  renderAll();
};

// ---------- export ----------
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const stamp = () => new Date().toISOString().slice(0, 10);
$('expJson').onclick = () => download(`yks-kayitlar-${stamp()}.json`, JSON.stringify(sessions, null, 2), 'application/json');
$('expCsv').onclick = () => {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['tarih', 'saat', 'ders', 'sure_saniye', 'sure', 'soru_sayisi', 'not']];
  [...sessions].sort((a, b) => a.ts - b.ts).forEach(s => {
    const d = new Date(s.ts);
    rows.push([`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`, s.subject, s.seconds, fmtHist(s.seconds), s.questions || 0, s.note || '']);
  });
  download(`yks-kayitlar-${stamp()}.csv`, '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
};

// ---------- init ----------
function renderAll() { renderStats(); renderCharts(); renderHistory(); renderTimer(); renderStreak(); }
$('todayLabel').textContent = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
pomoCheck(); ensureTicker(); renderAll();
// Sekme tekrar görünür olunca grafikleri yeniden boyutlandır/çiz
window.addEventListener('yks:tab', e => { if (e.detail === 'timer') { renderAll(); } });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
