/**
 * EcoTrace – Carbon Calculator
 * Pure calculation functions — no DOM access, easily testable.
 */

const Calculator = (() => {

  /**
   * Calculate CO2 for a transport activity
   * @param {string} type  - key from EMISSION_FACTORS.transport
   * @param {number} km    - distance in kilometres
   * @param {number} passengers - number of people sharing vehicle
   * @returns {number} kg CO2e
   */
  function transport(type, km, passengers = 1) {
    const factor = EMISSION_FACTORS.transport[type];
    if (!factor) return 0;
    const raw = factor.kgPerKm * km;
    const perPerson = raw / Math.max(1, passengers);
    return round2(perPerson);
  }

  /**
   * Calculate CO2 for a food activity
   * @param {string} type     - key from EMISSION_FACTORS.food
   * @param {number} servings
   * @param {boolean} local   - whether food is locally sourced
   * @returns {number} kg CO2e
   */
  function food(type, servings = 1, local = false) {
    const factor = EMISSION_FACTORS.food[type];
    if (!factor) return 0;
    let kg = factor.kgPerServing * servings;
    if (local) kg *= 0.9; // ~10% reduction for local sourcing
    return round2(kg);
  }

  /**
   * Calculate CO2 for energy use
   * @param {string} type    - key from EMISSION_FACTORS.energy
   * @param {number} amount  - kWh or litres
   * @param {number} people  - household size (to split shared emissions)
   * @returns {number} kg CO2e (per-person share)
   */
  function energy(type, amount, people = 1) {
    const factor = EMISSION_FACTORS.energy[type];
    if (!factor) return 0;
    const total = factor.kgPerKwh * amount;
    return round2(total / Math.max(1, people));
  }

  /**
   * Calculate CO2 for shopping
   * @param {string} type  - key from EMISSION_FACTORS.shopping
   * @param {number} spend - amount spent in USD
   * @returns {number} kg CO2e
   */
  function shopping(type, spend) {
    const factor = EMISSION_FACTORS.shopping[type];
    if (!factor) return 0;
    return round2(factor.kgPerUsd * spend);
  }

  /**
   * Calculate CO2 for waste
   * @param {string} type  - key from EMISSION_FACTORS.waste
   * @param {number} kg    - kilograms of waste
   * @returns {number} kg CO2e
   */
  function waste(type, kgWaste) {
    const factor = EMISSION_FACTORS.waste[type];
    if (!factor) return 0;
    return round2(factor.kgPerKg * kgWaste);
  }

  /**
   * Calculate eco score 0–100 based on today's emissions
   * @param {number} todayKg
   * @returns {number}
   */
  function ecoScore(todayKg) {
    if (todayKg <= 0) return null; // no data
    // Score 100 at 0 kg/day, score 0 at 14 kg/day (global avg)
    const score = Math.max(0, Math.min(100, Math.round(100 - (todayKg / GLOBAL_AVG_KG_PER_DAY) * 100)));
    return score;
  }

  /**
   * Summarise weekly total from an array of log entries
   * @param {Array} entries - [{date, kgCO2}]
   * @returns {number}
   */
  function weeklyTotal(entries) {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return round2(
      entries.filter(e => e.timestamp >= cutoff).reduce((sum, e) => sum + e.kgCO2, 0)
    );
  }

  /**
   * Group today's entries by category
   * @param {Array} entries
   * @returns {Array} [{category, totalKg, icon}]
   */
  function breakdownByCategory(entries) {
    const today = todayString();
    const todayEntries = entries.filter(e => e.date === today);
    const groups = {};
    for (const e of todayEntries) {
      if (!groups[e.category]) {
        groups[e.category] = { category: e.category, totalKg: 0, icon: e.icon, label: e.label };
      }
      groups[e.category].totalKg += e.kgCO2;
    }
    return Object.values(groups).sort((a, b) => b.totalKg - a.totalKg).map(g => ({
      ...g,
      totalKg: round2(g.totalKg),
    }));
  }

  /**
   * Build 7-day series for chart
   * @param {Array} entries
   * @returns {Array} [{label, kg}]
   */
  function sevenDaySeries(entries) {
    const series = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const label = i === 0 ? 'Today' : d.toLocaleDateString('en', { weekday: 'short' });
      const kg = round2(entries.filter(e => e.date === dateStr).reduce((s, e) => s + e.kgCO2, 0));
      series.push({ label, kg, date: dateStr });
    }
    return series;
  }

  function todayString() {
    return new Date().toISOString().split('T')[0];
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  // Expose
  return { transport, food, energy, shopping, waste, ecoScore, weeklyTotal, breakdownByCategory, sevenDaySeries, todayString, round2 };
})();
