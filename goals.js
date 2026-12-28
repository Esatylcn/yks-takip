(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const sod = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const weekStart = d => { const x = sod(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const fmt = sec => { const m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? `${h} sa ${m % 60} dk` : `${m} dk`; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// ---------- YKS geri sayım ----------
function renderCountdown() {
  const ex = localStorage.getItem('yks_exam_date');
  $('cdDate').value = ex || '';
  const sess = window.YKS_getSessions(), now = sod(new Date());
  const from = +addDays(now, -13), to = +addDays(now, 1);
  const last14 = sess.filter(s => s.ts >= from && s.ts < to).reduce((t, s) => t + s.seconds, 0);
  const avg = last14 / 14, goal = window.YKS_goal() * 60;
  if (!ex) { $('cdBody').innerHTML = '<p class="muted">Sınav tarihini seçersen kalan gün ve tahmini çalışma süresi burada görünür.</p>'; return; }
  const left = Math.ceil((parse(ex) - now) / 864e5);
  if (left < 0) { $('cdBody').innerHTML = '<p class="muted">Sınav tarihi geçti. Yeni bir tarih seçebilirsin.</p>'; return; }
  const box = (t, v, s = '') => `<div class="card stat"><div class="muted">${t}</div><div class="big">${v}</div>${s ? `<div class="muted">${s}</div>` : ''}</div>`;
  $('cdBody').innerHTML = `<div class="stats cd-grid">${box('Kalan gün', left, `≈ ${(left / 7).toFixed(1)} hafta`)}
    ${box('Son 14 gün ort.', fmt(avg), 'günlük')}
    ${box('Bu tempoyla', `${Math.round(avg * left / 3600)} sa`, 'sınava kadar toplam')}
    ${box('Hedefle', `${Math.round(goal * left / 3600)} sa`, `günde ${fmt(goal)} çalışırsan`)}</div>`;
}
$('cdDate').onchange = e => { if (e.target.value) localStorage.setItem('yks_exam_date', e.target.value); else localStorage.removeItem('yks_exam_date'); renderCountdown(); };
$('cdClear').onclick = () => { localStorage.removeItem('yks_exam_date'); renderCountdown(); };

// ---------- ders bazlı haftalık hedef ----------
const K_SG = 'yks_subj_goals';
function renderSubjGoals() {
  const goals = load(K_SG, {}), sess = window.YKS_getSessions();
  const w0 = +weekStart(new Date()), w1 = +addDays(w0, 7);
  const got = {}; sess.filter(s => s.ts >= w0 && s.ts < w1).forEach(s => got[s.subject] = (got[s.subject] || 0) + s.seconds);
  let totG = 0, totD = 0;
  $('sgList').innerHTML = window.YKS_SUBJECTS.map(s => {
    const g = (goals[s] || 0) * 3600, d = got[s] || 0; if (g) { totG += g; totD += Math.min(d, g); }
    const p = g ? Math.min(100, Math.round(d / g * 100)) : 0;
    return `<div class="subj-row"><span>${esc(s)}</span><div><div class="bar sm"><i style="width:${p}%"></i></div><small class="muted">${fmt(d)}${g ? ` / ${fmt(g)} · %${p}` : ''}</small></div>
      <input type="number" min="0" max="60" step="0.5" inputmode="decimal" placeholder="sa/hf" data-sg="${esc(s)}" value="${goals[s] || ''}"></div>`;
  }).join('');
  $('sgSum').textContent = totG ? `Haftalık hedef toplamı: ${fmt(totG)} · tamamlanan %${Math.round(totD / totG * 100)}` : 'Her ders için haftalık hedef saat gir (boş bırakırsan hedef yok).';
}
$('sgList').addEventListener('change', e => {
  const s = e.target.dataset.sg; if (!s) return;
  const goals = load(K_SG, {}), v = parseFloat(e.target.value);
  if (v > 0) goals[s] = v; else delete goals[s];
  localStorage.setItem(K_SG, JSON.stringify(goals)); renderSubjGoals();
});

// ---------- ısı haritası ----------
const WEEKS = 26;
function renderHeat() {
  const tot = window.YKS_dayTotals(), g = Math.max(60, window.YKS_goal() * 60);
  const now = sod(new Date()), w0 = addDays(weekStart(now), -(WEEKS - 1) * 7);
  let cells = '', months = '', lastM = -1, active = 0, sum = 0, best = 0, met = 0, bestDay = '';
  for (let w = 0; w < WEEKS; w++) {
    const ws = addDays(w0, w * 7), m = ws.getMonth();
    months += `<span>${m !== lastM ? ws.toLocaleDateString('tr-TR', { month: 'short' }) : ''}</span>`; lastM = m;
    for (let d = 0; d < 7; d++) {
      const day = addDays(ws, d);
      if (day > now) { cells += '<i class="hc fut"></i>'; continue; }
      const t = tot[key(day)] || 0, r = t / g;
      if (t) { active++; sum += t; if (t > best) { best = t; bestDay = day.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); } if (t >= g) met++; }
      const l = !t ? 0 : r < .25 ? 1 : r < .5 ? 2 : r < .75 ? 3 : r < 1 ? 4 : 5;
      cells += `<i class="hc l${l}" title="${day.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}: ${t ? fmt(t) : '—'}"></i>`;
    }
  }
  $('heat').innerHTML = `<div class="heat-in"><div class="heat-days"><span>Pzt</span><span></span><span>Çar</span><span></span><span>Cum</span><span></span><span>Paz</span></div>
    <div><div class="heat-months">${months}</div><div class="heat">${cells}</div></div></div>`;
  $('heatStats').textContent = active ? `Son ${WEEKS} hafta: ${active} aktif gün · ${met} gün hedef tutturuldu · toplam ${Math.round(sum / 3600)} sa · en iyi gün ${bestDay} (${fmt(best)})` : 'Henüz kayıt yok.';
  const wrap = $('heat').parentElement; wrap.scrollLeft = wrap.scrollWidth;
}

function renderAll() { renderCountdown(); renderSubjGoals(); renderHeat(); }
window.addEventListener('yks:tab', e => { if (e.detail === 'goals') renderAll(); });
renderAll();
})();
