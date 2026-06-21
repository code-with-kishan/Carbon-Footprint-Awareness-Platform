/**
 * EcoTrace – App Controller
 * Bootstraps the app and wires together all modules.
 */

(function () {
  /* ── INIT ─────────────────────────────────────────────────────────── */
  function init() {
    document.getElementById('footer-year').textContent = new Date().getFullYear();
    renderAll();
    bindNavigation();
    bindTrackingForms();
    bindChatUI();
    bindActionsUI();
  }

  /* ── RENDER ALL ───────────────────────────────────────────────────── */
  function renderAll() {
    const entries = Storage.getEntries();
    const state = Storage.getState();

    UI.drawGauge(state.todayKg);
    UI.updateStats(state);
    UI.renderBreakdown(entries);
    UI.renderTrend(entries);
    UI.renderQuickWins();
    UI.renderTodayLog(entries);
    UI.renderInsightSnapshot(state);
    UI.renderBadges(state);
    UI.renderActions();
    UI.renderPledges();
  }

  /* ── NAVIGATION ───────────────────────────────────────────────────── */
  function bindNavigation() {
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        UI.switchTab(tab);
        if (tab === 'insights') {
          UI.renderInsightSnapshot(Storage.getState());
          UI.renderBadges(Storage.getState());
        }
        if (tab === 'dashboard') renderAll();
      });
    });
  }

  /* ── TRACKING FORMS ───────────────────────────────────────────────── */
  function bindTrackingForms() {
    // Category switcher
    document.querySelectorAll('.cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cat-btn').forEach(b => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');

        const cat = btn.dataset.cat;
        document.querySelectorAll('.activity-form').forEach(f => {
          f.classList.remove('active');
          f.hidden = true;
        });
        const form = document.getElementById(`form-${cat}`);
        if (form) { form.classList.add('active'); form.hidden = false; }
      });
    });

    // Live preview calculations
    bindLivePreview('transport', () => {
      const type = getValue('transport-type');
      const km = parseFloat(getValue('transport-dist')) || 0;
      const pax = parseInt(getValue('transport-passengers')) || 1;
      return Calculator.transport(type, km, pax);
    });

    bindLivePreview('food', () => {
      const type = getValue('food-type');
      const servings = parseFloat(getValue('food-servings')) || 1;
      const local = getValue('food-local') === '1';
      return Calculator.food(type, servings, local);
    });

    bindLivePreview('energy', () => {
      const type = getValue('energy-type');
      const amount = parseFloat(getValue('energy-amount')) || 0;
      const people = parseInt(getValue('energy-people')) || 1;
      return Calculator.energy(type, amount, people);
    });

    bindLivePreview('shopping', () => {
      const type = getValue('shop-type');
      const spend = parseFloat(getValue('shop-spend')) || 0;
      return Calculator.shopping(type, spend);
    });

    bindLivePreview('waste', () => {
      const type = getValue('waste-type');
      const kg = parseFloat(getValue('waste-kg')) || 0;
      return Calculator.waste(type, kg);
    });

    // Log buttons
    document.querySelectorAll('.log-btn').forEach(btn => {
      btn.addEventListener('click', () => logActivity(btn.dataset.category));
    });

    // Remove entry from today's log
    document.getElementById('today-log-list')?.addEventListener('click', e => {
      const removeBtn = e.target.closest('.log-remove');
      if (!removeBtn) return;
      Storage.removeEntry(removeBtn.dataset.id);
      renderAll();
      UI.toast('Activity removed');
    });

    // Remove from breakdown list (via link-btn)
    document.getElementById('breakdown-list')?.addEventListener('click', e => {
      if (e.target.classList.contains('link-btn')) {
        UI.switchTab(e.target.dataset.tab);
      }
    });
  }

  function bindLivePreview(category, calcFn) {
    const form = document.getElementById(`form-${category}`);
    if (!form) return;
    form.addEventListener('input', () => {
      UI.setPreview(category, calcFn());
    });
  }

  function logActivity(category) {
    let kgCO2 = 0, label = '', icon = '', subType = '';

    switch (category) {
      case 'transport': {
        const type = getValue('transport-type');
        const km = parseFloat(getValue('transport-dist')) || 0;
        const pax = parseInt(getValue('transport-passengers')) || 1;
        if (!km) { UI.toast('Please enter a distance'); return; }
        kgCO2 = Calculator.transport(type, km, pax);
        const factor = EMISSION_FACTORS.transport[type];
        label = `${factor.label} · ${km} km${pax > 1 ? ` (${pax} passengers)` : ''}`;
        icon = factor.icon;
        subType = type;
        break;
      }
      case 'food': {
        const type = getValue('food-type');
        const servings = parseFloat(getValue('food-servings')) || 1;
        const local = getValue('food-local') === '1';
        kgCO2 = Calculator.food(type, servings, local);
        const factor = EMISSION_FACTORS.food[type];
        label = `${factor.label} × ${servings}${local ? ' (local)' : ''}`;
        icon = factor.icon;
        subType = type;
        break;
      }
      case 'energy': {
        const type = getValue('energy-type');
        const amount = parseFloat(getValue('energy-amount')) || 0;
        const people = parseInt(getValue('energy-people')) || 1;
        if (!amount) { UI.toast('Please enter an amount'); return; }
        kgCO2 = Calculator.energy(type, amount, people);
        const factor = EMISSION_FACTORS.energy[type];
        label = `${factor.label} · ${amount} kWh (÷${people} people)`;
        icon = factor.icon;
        subType = type;
        break;
      }
      case 'shopping': {
        const type = getValue('shop-type');
        const spend = parseFloat(getValue('shop-spend')) || 0;
        if (!spend) { UI.toast('Please enter a spend amount'); return; }
        kgCO2 = Calculator.shopping(type, spend);
        const factor = EMISSION_FACTORS.shopping[type];
        label = `${factor.label} · $${spend}`;
        icon = factor.icon;
        subType = type;
        break;
      }
      case 'waste': {
        const type = getValue('waste-type');
        const kg = parseFloat(getValue('waste-kg')) || 0;
        if (!kg) { UI.toast('Please enter an amount'); return; }
        kgCO2 = Calculator.waste(type, kg);
        const factor = EMISSION_FACTORS.waste[type];
        label = `${factor.label} · ${kg} kg`;
        icon = factor.icon;
        subType = type;
        break;
      }
    }

    Storage.saveEntry({ category, label, icon, kgCO2, subType });

    const prevState = Storage.getState();
    const newBadges = BADGES.filter(b => !b.condition(prevState) && b.condition(Storage.getState()));
    
    renderAll();

    const msg = kgCO2 === 0
      ? `✅ Logged! Zero-emission activity — great choice!`
      : `✅ Logged: ${kgCO2.toFixed(2)} kg CO₂e added`;
    UI.toast(msg);

    newBadges.forEach(b => {
      setTimeout(() => UI.toast(`🏅 Badge unlocked: ${b.name}!`), 2500);
    });
  }

  /* ── CHAT UI ──────────────────────────────────────────────────────── */
  function bindChatUI() {
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send');

    // Auto-resize textarea
    input?.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });

    // Send on Enter (Shift+Enter for newline)
    input?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChat();
      }
    });

    sendBtn?.addEventListener('click', sendChat);

    // Suggested prompt chips
    document.getElementById('suggested-prompts')?.addEventListener('click', e => {
      const chip = e.target.closest('.prompt-chip');
      if (!chip) return;
      if (input) input.value = chip.textContent;
      sendChat();
    });
  }

  function sendChat() {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    input.style.height = 'auto';

    // Hide suggested prompts after first message
    const prompts = document.getElementById('suggested-prompts');
    if (prompts) prompts.style.display = 'none';

    Chat.sendMessage(msg);
  }

  /* ── ACTIONS UI ───────────────────────────────────────────────────── */
  function bindActionsUI() {
    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        UI.renderActions(btn.dataset.filter);
        bindActionCards();
      });
    });

    bindActionCards();
  }

  function bindActionCards() {
    document.querySelectorAll('.action-card').forEach(card => {
      card.addEventListener('click', () => togglePledge(card.dataset.actionId));
      card.addEventListener('keydown', e => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); togglePledge(card.dataset.actionId); }
      });
    });
  }

  function togglePledge(actionId) {
    Storage.togglePledge(actionId);
    const pledges = Storage.getPledges();
    const action = ACTIONS.find(a => a.id === actionId);
    const isPledged = pledges.includes(actionId);

    UI.renderPledges();
    UI.renderBadges(Storage.getState());
    UI.setText('nav-eco-score', Storage.getState().ecoScore ?? '–');

    // Refresh the card state
    const card = document.querySelector(`[data-action-id="${actionId}"]`);
    if (card) {
      card.classList.toggle('pledged', isPledged);
      card.setAttribute('aria-pressed', isPledged);
      const check = card.querySelector('.action-check');
      if (check) check.textContent = isPledged ? '✓' : '';
    }

    if (action) {
      const msg = isPledged
        ? `📋 Pledged: ${action.title}`
        : `Removed: ${action.title}`;
      UI.toast(msg);
    }
  }

  /* ── HELPERS ──────────────────────────────────────────────────────── */
  function getValue(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  /* ── BOOTSTRAP ────────────────────────────────────────────────────── */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
