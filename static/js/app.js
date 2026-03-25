/* ── state ── */
let habits = [], days = [], currentTheme = 'forest';
let selIcon = '✨', selColor = 'accent1';

/* ── init ── */
document.addEventListener('DOMContentLoaded', () => {
  setDateLabel();
  loadAll();
  setupNav();
  setupModal();
  setupIconPicker();
  setupColorPicker();
  setupThemes();
  setupLogout();
});

function setDateLabel() {
  const opts = { weekday:'long', year:'numeric', month:'long', day:'numeric' };
  document.getElementById('today-label').textContent =
    new Date().toLocaleDateString('en-US', opts);
}

async function loadAll() {
  await Promise.all([loadHabits(), loadStats()]);
}

async function loadHabits() {
  const r = await fetch('/api/habits');
  if (r.status === 401) { location = '/login'; return; }
  const d = await r.json();
  habits = d.habits; days = d.days; currentTheme = d.theme;
  document.documentElement.dataset.theme = currentTheme;
  highlightTheme();
  renderWeekRow();
  renderHabits();
}

async function loadStats() {
  const r = await fetch('/api/stats');
  if (r.status === 401) return;
  const d = await r.json();
  setText('kpi-habits',  d.total_habits);
  setText('kpi-done',    d.completed_today);
  setText('kpi-total',   d.total_completions);
  setText('kpi-streak',  d.best_streak);
  setText('sidebar-streak', d.best_streak);
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

/* ── week header ── */
function renderWeekRow() {
  const row = document.getElementById('week-row');
  const today = todayStr();
  row.innerHTML = '<div></div>';
  days.forEach(d => {
    const label = new Date(d + 'T00:00:00').toLocaleDateString('en-US',{weekday:'short'}).slice(0,1);
    const span  = document.createElement('div');
    span.className = 'wd-label';
    if (d === today) span.style.color = 'var(--a1)';
    span.textContent = label;
    row.appendChild(span);
  });
}

/* ── habits ── */
function renderHabits() {
  const list  = document.getElementById('habit-list');
  const empty = document.getElementById('empty-msg');
  list.innerHTML = '';

  if (!habits.length) { list.appendChild(empty); empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  const today = todayStr();
  habits.forEach((h, idx) => {
    const card = document.createElement('div');
    card.className = 'habit-card';
    card.dataset.color = h.color;
    card.style.animationDelay = `${idx * 0.04}s`;

    const meta = h.streak > 0 ? `🔥 ${h.streak}-day streak` : `${h.total} completions`;
    card.innerHTML = `
      <div class="habit-info">
        <div class="h-icon">${h.icon}</div>
        <div>
          <div class="h-name">${h.name}</div>
          <div class="h-meta">${meta}</div>
        </div>
      </div>`;

    days.forEach((d, i) => {
      const isToday = d === today;
      const isPast  = d < today;
      const done    = h.weekly[i];
      const btn     = document.createElement('button');
      btn.className = `day-btn${isToday?' today':''}${isPast&&!isToday?' past':''}${done?' done':''}`;
      btn.title = d;
      btn.addEventListener('click', () => toggle(h.id, d, btn));
      card.appendChild(btn);
    });

    const del = document.createElement('button');
    del.className = 'del-btn'; del.textContent = '✕'; del.title = 'Delete';
    del.addEventListener('click', e => { e.stopPropagation(); deleteHabit(h.id, card); });
    card.appendChild(del);

    list.appendChild(card);
  });
}

async function toggle(hid, date, btn) {
  const r = await fetch('/api/toggle', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({habit_id: hid, date})
  });
  const d = await r.json();
  if (d.completed) {
    btn.classList.add('done');
    btn.style.transform = 'scale(1.3)';
    setTimeout(() => btn.style.transform = '', 180);
  } else {
    btn.classList.remove('done');
  }
  await loadAll();
  refreshStatsView();
}

async function deleteHabit(hid, card) {
  card.style.cssText += 'transform:translateX(-100%);opacity:0;transition:all .3s;';
  await sleep(300);
  await fetch(`/api/habits/${hid}`, { method:'DELETE' });
  await loadAll();
  refreshStatsView();
}

/* ── modal ── */
function setupModal() {
  document.getElementById('open-add').addEventListener('click',  openModal);
  document.getElementById('close-add').addEventListener('click', closeModal);
  document.getElementById('overlay').addEventListener('click', e => { if (e.target.id==='overlay') closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter' && document.getElementById('overlay').classList.contains('open')) saveHabit();
  });
  document.getElementById('save-habit').addEventListener('click', saveHabit);
}
function openModal()  { document.getElementById('overlay').classList.add('open');    document.getElementById('habit-name').focus(); }
function closeModal() { document.getElementById('overlay').classList.remove('open'); document.getElementById('habit-name').value = ''; }

async function saveHabit() {
  const name = document.getElementById('habit-name').value.trim();
  if (!name) { document.getElementById('habit-name').focus(); return; }
  await fetch('/api/habits', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ name, icon: selIcon, color: selColor })
  });
  closeModal();
  await loadAll();
  refreshStatsView();
}

/* ── icon / color pickers ── */
function setupIconPicker() {
  document.getElementById('icon-picker').addEventListener('click', e => {
    const btn = e.target.closest('.icon-opt'); if (!btn) return;
    document.querySelectorAll('.icon-opt').forEach(b => b.classList.remove('sel'));
    btn.classList.add('sel');
    selIcon = btn.dataset.icon;
  });
}
function setupColorPicker() {
  document.getElementById('color-picker').addEventListener('click', e => {
    const btn = e.target.closest('.color-opt'); if (!btn) return;
    document.querySelectorAll('.color-opt').forEach(b => b.classList.remove('sel'));
    btn.classList.add('sel');
    selColor = btn.dataset.color;
  });
}

/* ── themes ── */
function setupThemes() {
  document.querySelectorAll('.theme-pill').forEach(btn => {
    btn.addEventListener('click', async () => {
      const t = btn.dataset.theme;
      document.documentElement.dataset.theme = t;
      currentTheme = t;
      highlightTheme();
      await fetch('/api/theme', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({theme:t}) });
      refreshStatsView();
    });
  });
}
function highlightTheme() {
  document.querySelectorAll('.theme-pill').forEach(b => b.classList.toggle('active', b.dataset.theme === currentTheme));
}

/* ── nav ── */
function setupNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById(`view-${btn.dataset.view}`).classList.add('active');
      if (btn.dataset.view === 'stats') refreshStatsView();
    });
  });
}

/* ── stats view ── */
function refreshStatsView() {
  const body = document.getElementById('stats-body');
  if (!body) return;
  body.innerHTML = '';

  fetch('/api/stats').then(r=>r.json()).then(d => {
    const grid = document.createElement('div');
    grid.className = 'insight-grid';

    [
      { label:'Total Habits',     val: d.total_habits,      sub:'active rituals' },
      { label:'Done Today',       val: d.completed_today,   sub:`of ${d.total_habits} habits` },
      { label:'Best Streak',      val: d.best_streak,       sub:'consecutive days' },
      { label:'All-Time Checks',  val: d.total_completions, sub:'total completions' },
    ].forEach((c,i) => {
      const card = document.createElement('div');
      card.className = 'i-card';
      card.style.animationDelay = `${i*.07}s`;
      card.innerHTML = `<div class="i-label">${c.label}</div><div class="i-val">${c.val}</div><div class="i-sub">${c.sub}</div>`;
      grid.appendChild(card);
    });

    body.appendChild(grid);

    if (habits.length) {
      const block = document.createElement('div');
      block.className = 'progress-block';
      block.innerHTML = '<div class="progress-title">HABIT PROGRESS — ALL TIME</div>';
      const maxT = Math.max(...habits.map(h=>h.total), 1);
      habits.forEach(h => {
        const pct = Math.round(h.total / maxT * 100);
        block.innerHTML += `
          <div class="prog-row">
            <span class="prog-icon">${h.icon}</span>
            <span class="prog-name">${h.name}</span>
            <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
            <span class="prog-ct">${h.total}d</span>
          </div>`;
      });
      body.appendChild(block);
    }
  });
}

/* ── logout ── */
function setupLogout() {
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/logout', { method:'POST' });
    location = '/login';
  });
}

/* ── helpers ── */
const todayStr = () => new Date().toISOString().split('T')[0];
const sleep    = ms => new Promise(r => setTimeout(r, ms));
