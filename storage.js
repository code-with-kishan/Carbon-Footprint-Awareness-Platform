/**
 * EcoTrace – Storage Layer
 * Wraps localStorage with typed getters/setters and migration support.
 */

const Storage = (() => {
  const KEYS = {
    ENTRIES: 'ecotrace_entries_v1',
    PLEDGES: 'ecotrace_pledges_v1',
    STREAK:  'ecotrace_streak_v1',
    PREFS:   'ecotrace_prefs_v1',
  };

  /* ── Entries (activity logs) ─────────────────────────────────────── */

  function getEntries() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.ENTRIES) || '[]');
    } catch {
      return [];
    }
  }

  function saveEntry(entry) {
    const entries = getEntries();
    entries.push({
      id: `entry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      date: Calculator.todayString(),
      ...entry,
    });
    localStorage.setItem(KEYS.ENTRIES, JSON.stringify(entries));
    updateStreak();
    return entries;
  }

  function removeEntry(id) {
    const entries = getEntries().filter(e => e.id !== id);
    localStorage.setItem(KEYS.ENTRIES, JSON.stringify(entries));
    return entries;
  }

  function getTodayEntries() {
    const today = Calculator.todayString();
    return getEntries().filter(e => e.date === today);
  }

  function getTodayTotal() {
    return Calculator.round2(getTodayEntries().reduce((s, e) => s + e.kgCO2, 0));
  }

  /* ── Pledges ─────────────────────────────────────────────────────── */

  function getPledges() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.PLEDGES) || '[]');
    } catch {
      return [];
    }
  }

  function togglePledge(actionId) {
    const pledges = getPledges();
    const idx = pledges.indexOf(actionId);
    if (idx >= 0) {
      pledges.splice(idx, 1);
    } else {
      pledges.push(actionId);
    }
    localStorage.setItem(KEYS.PLEDGES, JSON.stringify(pledges));
    return pledges;
  }

  function isPledged(actionId) {
    return getPledges().includes(actionId);
  }

  /* ── Streak ──────────────────────────────────────────────────────── */

  function getStreak() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.STREAK) || '{"count":0,"lastDate":null}');
    } catch {
      return { count: 0, lastDate: null };
    }
  }

  function updateStreak() {
    const today = Calculator.todayString();
    const streak = getStreak();
    if (streak.lastDate === today) return streak;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = yesterday.toISOString().split('T')[0];

    if (streak.lastDate === yStr) {
      streak.count += 1;
    } else if (streak.lastDate !== today) {
      streak.count = 1;
    }
    streak.lastDate = today;
    localStorage.setItem(KEYS.STREAK, JSON.stringify(streak));
    return streak;
  }

  /* ── State snapshot for badges / AI context ──────────────────────── */

  function getState() {
    const entries = getEntries();
    const todayEntries = getTodayEntries();
    const todayKg = Calculator.round2(todayEntries.reduce((s, e) => s + e.kgCO2, 0));
    const streak = getStreak();
    const pledges = getPledges();

    return {
      totalLogs: entries.length,
      todayKg,
      streak: streak.count,
      pledgeCount: pledges.length,
      hasVeganLog: todayEntries.some(e => e.subType === 'vegan'),
      hasCar: todayEntries.some(e => e.subType === 'car_petrol' || e.subType === 'car_diesel'),
      weeklyKg: Calculator.weeklyTotal(entries),
      breakdown: Calculator.breakdownByCategory(entries),
      ecoScore: Calculator.ecoScore(todayKg),
    };
  }

  /* ── User prefs ──────────────────────────────────────────────────── */

  function getPrefs() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.PREFS) || '{}');
    } catch {
      return {};
    }
  }

  function setPrefs(partial) {
    const prefs = { ...getPrefs(), ...partial };
    localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
    return prefs;
  }

  return {
    getEntries, saveEntry, removeEntry, getTodayEntries, getTodayTotal,
    getPledges, togglePledge, isPledged,
    getStreak, updateStreak,
    getState, getPrefs, setPrefs,
  };
})();
