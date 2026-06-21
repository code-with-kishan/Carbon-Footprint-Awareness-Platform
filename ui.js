/**
 * EcoTrace – UI Rendering
 * All DOM manipulation in one place — separated from logic.
 */

const UI = (() => {

  /* ── Gauge (semicircle meter) ────────────────────────────────────── */
  function drawGauge(kgToday) {
    const canvas = document.getElementById('gauge-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2, cy = H - 20;
    const r = 90;
    const startAngle = Math.PI;
    const endAngle = 0;

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(107,158,107,0.2)';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Colour zones: green → amber → red
    const pct = Math.min(1, kgToday / GLOBAL_AVG_KG_PER_DAY);
    const fillEnd = startAngle + pct * Math.PI;
    const color = pct < 0.4 ? '#c8f5a0' : pct < 0.75 ? '#e8b84b' : '#e85c4b';

    if (pct > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAngle, fillEnd);
      ctx.lineWidth = 16;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Tick marks
    for (let i = 0; i <= 4; i++) {
      const angle = Math.PI + (i / 4) * Math.PI;
      const ix = cx + (r - 24) * Math.cos(angle);
      const iy = cy + (r - 24) * Math.sin(angle);
      const ox = cx + (r + 4) * Math.cos(angle);
      const oy = cy + (r + 4) * Math.sin(angle);
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(ox, oy);
      ctx.strokeStyle = 'rgba(107,158,107,0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Update reading
    const gaugeNumber = document.getElementById('gauge-number');
    if (gaugeNumber) gaugeNumber.textContent = kgToday.toFixed(1);

    const gaugeCompare = document.getElementById('gauge-compare');
    if (gaugeCompare) {
      if (kgToday === 0) {
        gaugeCompare.textContent = 'Log activities to see your impact';
      } else if (pct < 0.5) {
        gaugeCompare.textContent = `Great! ${((1 - pct) * 100).toFixed(0)}% below global average`;
      } else if (pct < 1) {
        gaugeCompare.textContent = `${(pct * 100).toFixed(0)}% of global average`;
      } else {
        gaugeCompare.textContent = `${((pct - 1) * 100).toFixed(0)}% above global average`;
      }
    }
  }

  /* ── Stats row ───────────────────────────────────────────────────── */
  function updateStats(state) {
    setText('stat-week', state.weeklyKg.toFixed(1));
    const saved = Calculator.round2((GLOBAL_AVG_KG_PER_DAY - state.todayKg) * 1000);
    setText('stat-saved', saved > 0 ? '+' + saved.toFixed(0) : saved.toFixed(0));
    setText('stat-streak', state.streak);

    const navScore = document.getElementById('nav-eco-score');
    if (navScore) {
      navScore.textContent = state.ecoScore !== null ? state.ecoScore : '–';
    }
  }

  /* ── Breakdown list ──────────────────────────────────────────────── */
  function renderBreakdown(entries) {
    const container = document.getElementById('breakdown-list');
    if (!container) return;
    const breakdown = Calculator.breakdownByCategory(entries);

    if (breakdown.length === 0) {
      container.innerHTML = `<p class="empty-state">No activities logged yet. <button class="link-btn" data-tab="track">Add one →</button></p>`;
      return;
    }

    const max = Math.max(...breakdown.map(b => b.totalKg), 0.01);
    container.innerHTML = breakdown.map(b => `
      <div class="breakdown-item">
        <span class="bd-icon" aria-hidden="true">${b.icon}</span>
        <span class="bd-label">${b.label}</span>
        <div class="bd-bar-wrap" aria-hidden="true">
          <div class="bd-bar" style="width:${Math.round((b.totalKg / max) * 100)}%"></div>
        </div>
        <span class="bd-val">${b.totalKg.toFixed(2)} kg</span>
      </div>
    `).join('');
  }

  /* ── 7-day trend chart ───────────────────────────────────────────── */
  function renderTrend(entries) {
    const canvas = document.getElementById('trend-chart');
    const note = document.getElementById('trend-note');
    if (!canvas) return;

    const series = Calculator.sevenDaySeries(entries);
    const hasData = series.some(d => d.kg > 0);

    if (!hasData) {
      if (note) note.textContent = 'Start logging to see your trend.';
      return;
    }
    if (note) note.textContent = '';

    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const PAD = { top: 16, right: 12, bottom: 36, left: 36 };
    const chartW = W - PAD.left - PAD.right;
    const chartH = H - PAD.top - PAD.bottom;
    const maxKg = Math.max(...series.map(d => d.kg), GLOBAL_AVG_KG_PER_DAY);

    const xStep = chartW / (series.length - 1);
    const yScale = chartH / maxKg;

    const toX = (i) => PAD.left + i * xStep;
    const toY = (kg) => PAD.top + chartH - kg * yScale;

    // Grid lines
    ctx.strokeStyle = 'rgba(107,158,107,0.15)';
    ctx.lineWidth = 1;
    [0, 0.25, 0.5, 0.75, 1].forEach(frac => {
      const y = PAD.top + chartH * (1 - frac);
      ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left + chartW, y); ctx.stroke();
    });

    // Global average line
    const avgY = toY(GLOBAL_AVG_KG_PER_DAY);
    if (avgY > PAD.top) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(232,184,75,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(PAD.left, avgY); ctx.lineTo(PAD.left + chartW, avgY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232,184,75,0.7)';
      ctx.font = '10px Space Grotesk, sans-serif';
      ctx.fillText('global avg', PAD.left + 4, avgY - 4);
    }

    // Area fill
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + chartH);
    grad.addColorStop(0, 'rgba(200,245,160,0.25)');
    grad.addColorStop(1, 'rgba(200,245,160,0.02)');

    ctx.beginPath();
    series.forEach((d, i) => {
      const x = toX(i), y = toY(d.kg);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.lineTo(toX(series.length - 1), PAD.top + chartH);
    ctx.lineTo(PAD.left, PAD.top + chartH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    series.forEach((d, i) => {
      const x = toX(i), y = toY(d.kg);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#c8f5a0';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Dots
    series.forEach((d, i) => {
      const x = toX(i), y = toY(d.kg);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = d.kg > 0 ? '#c8f5a0' : 'rgba(200,245,160,0.3)';
      ctx.fill();
    });

    // X-axis labels
    ctx.fillStyle = 'rgba(184,196,184,0.8)';
    ctx.font = '10px Space Grotesk, sans-serif';
    ctx.textAlign = 'center';
    series.forEach((d, i) => {
      ctx.fillText(d.label, toX(i), PAD.top + chartH + 16);
    });

    // Y-axis labels
    ctx.textAlign = 'right';
    [0, Math.round(maxKg / 2), Math.round(maxKg)].forEach(val => {
      ctx.fillText(val, PAD.left - 4, toY(val) + 4);
    });
  }

  /* ── Quick wins ──────────────────────────────────────────────────── */
  function renderQuickWins() {
    const container = document.getElementById('quick-wins-list');
    if (!container) return;
    container.innerHTML = QUICK_WINS.map(w => `
      <div class="win-item" role="listitem">
        <span class="win-icon" aria-hidden="true">${w.icon}</span>
        <div>
          <span class="win-text">${w.text}</span>
          <span class="win-saving">${w.saving}</span>
        </div>
      </div>
    `).join('');
  }

  /* ── Today's log in track tab ────────────────────────────────────── */
  function renderTodayLog(entries) {
    const container = document.getElementById('today-log-list');
    const totalEl = document.getElementById('log-total');
    const totalVal = document.getElementById('log-total-val');
    if (!container) return;

    const today = Calculator.todayString();
    const todayEntries = entries.filter(e => e.date === today);

    if (todayEntries.length === 0) {
      container.innerHTML = '<p class="empty-state">Nothing logged yet today.</p>';
      if (totalEl) totalEl.hidden = true;
      return;
    }

    container.innerHTML = todayEntries.map(e => `
      <div class="log-item">
        <span class="log-icon" aria-hidden="true">${e.icon}</span>
        <span class="log-label">${e.label}</span>
        <span class="log-val">${e.kgCO2.toFixed(2)} kg CO₂</span>
        <button class="log-remove" data-id="${e.id}" aria-label="Remove ${e.label}">✕</button>
      </div>
    `).join('');

    const total = Calculator.round2(todayEntries.reduce((s, e) => s + e.kgCO2, 0));
    if (totalEl) totalEl.hidden = false;
    if (totalVal) totalVal.textContent = total.toFixed(2);
  }

  /* ── Insight snapshot sidebar ────────────────────────────────────── */
  function renderInsightSnapshot(state) {
    const container = document.getElementById('insight-snapshot-data');
    if (!container) return;

    if (state.totalLogs === 0) {
      container.innerHTML = '<p class="empty-state">Log activities to generate your personal snapshot.</p>';
      return;
    }

    const vsAvg = Calculator.round2(state.todayKg - GLOBAL_AVG_KG_PER_DAY);
    const vsAvgText = vsAvg >= 0
      ? `<span style="color:var(--ember)">+${vsAvg.toFixed(1)} kg above avg</span>`
      : `<span style="color:var(--lime)">${vsAvg.toFixed(1)} kg below avg</span>`;

    container.innerHTML = `
      <div class="snap-row"><span class="snap-label">Today</span><span class="snap-val">${state.todayKg.toFixed(2)} kg</span></div>
      <div class="snap-row"><span class="snap-label">vs Global Avg</span><span class="snap-val">${vsAvgText}</span></div>
      <div class="snap-row"><span class="snap-label">This week</span><span class="snap-val">${state.weeklyKg.toFixed(1)} kg</span></div>
      <div class="snap-row"><span class="snap-label">Eco score</span><span class="snap-val">${state.ecoScore ?? '–'}/100</span></div>
      <div class="snap-row"><span class="snap-label">Streak</span><span class="snap-val">${state.streak} days 🔥</span></div>
      <div class="snap-row"><span class="snap-label">Pledges</span><span class="snap-val">${state.pledgeCount}</span></div>
    `;
  }

  /* ── Badges ──────────────────────────────────────────────────────── */
  function renderBadges(state) {
    const container = document.getElementById('badges-list');
    if (!container) return;

    const earned = BADGES.filter(b => b.condition(state));
    if (earned.length === 0) {
      container.innerHTML = '<p class="empty-state" style="padding:8px 0">Earn badges by tracking and reducing your footprint.</p>';
      return;
    }

    container.innerHTML = earned.map(b => `
      <div class="badge-item" role="listitem">
        <span class="badge-icon" aria-hidden="true">${b.icon}</span>
        <div>
          <div class="badge-name">${b.name}</div>
          <div class="badge-desc">${b.desc}</div>
        </div>
      </div>
    `).join('');
  }

  /* ── Actions grid ────────────────────────────────────────────────── */
  function renderActions(filter = 'all') {
    const container = document.getElementById('actions-grid');
    if (!container) return;

    const filtered = filter === 'all' ? ACTIONS : ACTIONS.filter(a => a.category === filter);
    const pledges = Storage.getPledges();

    container.innerHTML = filtered.map(a => {
      const pledged = pledges.includes(a.id);
      return `
        <div class="action-card ${pledged ? 'pledged' : ''}" role="listitem" data-action-id="${a.id}" tabindex="0" aria-pressed="${pledged}">
          <div class="action-header">
            <span class="action-icon" aria-hidden="true">${a.icon}</span>
            <span class="action-title">${a.title}</span>
            <span class="action-check" aria-hidden="true">${pledged ? '✓' : ''}</span>
          </div>
          <p class="action-desc">${a.desc}</p>
          <span class="action-impact">${a.impact}</span>
        </div>
      `;
    }).join('');
  }

  /* ── Pledge list ─────────────────────────────────────────────────── */
  function renderPledges() {
    const container = document.getElementById('pledge-list');
    const impactEl = document.getElementById('pledge-impact');
    const savingEl = document.getElementById('pledge-saving');
    if (!container) return;

    const pledgedIds = Storage.getPledges();
    const pledgedActions = ACTIONS.filter(a => pledgedIds.includes(a.id));

    if (pledgedActions.length === 0) {
      container.innerHTML = '<p class="empty-state">Check off actions above to add them here.</p>';
      if (impactEl) impactEl.hidden = true;
      return;
    }

    container.innerHTML = pledgedActions.map(a => `
      <div class="pledge-list-item" role="listitem">
        <span class="pledge-list-icon" aria-hidden="true">${a.icon}</span>
        <span>${a.title}</span>
        <span style="margin-left:auto;font-size:.78rem;color:var(--lime)">−${(a.annualSavingKg / 1000).toFixed(1)} t/yr</span>
      </div>
    `).join('');

    const totalSaving = pledgedActions.reduce((s, a) => s + a.annualSavingKg, 0);
    if (impactEl) impactEl.hidden = false;
    if (savingEl) savingEl.textContent = totalSaving.toLocaleString();
  }

  /* ── Impact preview (real-time) ──────────────────────────────────── */
  function setPreview(category, kg) {
    const el = document.getElementById(`val-${category}`);
    if (el) el.textContent = kg > 0 ? `${kg.toFixed(2)} kg CO₂e` : '–';
  }

  /* ── Toast notification ──────────────────────────────────────────── */
  function toast(msg, duration = 3000) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), duration);
  }

  /* ── Tab switching ───────────────────────────────────────────────── */
  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach(p => {
      p.classList.remove('active');
      p.hidden = true;
    });
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabName);
      b.setAttribute('aria-selected', b.dataset.tab === tabName);
    });
    const target = document.getElementById(`tab-${tabName}`);
    if (target) {
      target.classList.add('active');
      target.hidden = false;
    }
  }

  /* ── Helpers ─────────────────────────────────────────────────────── */
  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function addChatMessage(role, html) {
    const messages = document.getElementById('chat-messages');
    if (!messages) return;
    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    const isUser = role === 'user';
    div.innerHTML = `
      <div class="msg-avatar" aria-hidden="true">${isUser ? '👤' : '🌿'}</div>
      <div class="msg-bubble">${html}</div>
    `;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
    return div;
  }

  function showTypingIndicator() {
    const messages = document.getElementById('chat-messages');
    if (!messages) return null;
    const div = document.createElement('div');
    div.className = 'chat-msg assistant';
    div.id = 'typing-indicator';
    div.innerHTML = `
      <div class="msg-avatar" aria-hidden="true">🌿</div>
      <div class="msg-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>
    `;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
    return div;
  }

  function removeTypingIndicator() {
    const el = document.getElementById('typing-indicator');
    if (el) el.remove();
  }

  return {
    drawGauge, updateStats, renderBreakdown, renderTrend, renderQuickWins,
    renderTodayLog, renderInsightSnapshot, renderBadges,
    renderActions, renderPledges, setPreview, toast, switchTab,
    setText, addChatMessage, showTypingIndicator, removeTypingIndicator,
  };
})();
