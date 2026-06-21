/**
 * EcoTrace – Unit Tests
 * Run with: node tests/calculator.test.js
 * No external dependencies required.
 */

// ── Minimal stubs so Calculator can load without a browser ───────────
globalThis.EMISSION_FACTORS = {
  transport: {
    car_petrol:    { kgPerKm: 0.192, label: 'Car (Petrol)',    icon: '🚗' },
    car_diesel:    { kgPerKm: 0.171, label: 'Car (Diesel)',    icon: '🚗' },
    car_electric:  { kgPerKm: 0.053, label: 'Car (Electric)',  icon: '🔋' },
    motorcycle:    { kgPerKm: 0.113, label: 'Motorcycle',      icon: '🏍' },
    bus:           { kgPerKm: 0.089, label: 'Bus',             icon: '🚌' },
    metro:         { kgPerKm: 0.041, label: 'Metro/Train',     icon: '🚇' },
    flight_short:  { kgPerKm: 0.255, label: 'Short-haul Flight', icon: '✈️' },
    flight_long:   { kgPerKm: 0.195, label: 'Long-haul Flight',  icon: '✈️' },
    bicycle:       { kgPerKm: 0.000, label: 'Bicycle/Walking',  icon: '🚲' },
  },
  food: {
    beef:          { kgPerServing: 6.61,  label: 'Beef meal',       icon: '🥩' },
    lamb:          { kgPerServing: 5.84,  label: 'Lamb meal',       icon: '🍖' },
    pork:          { kgPerServing: 2.15,  label: 'Pork meal',       icon: '🥓' },
    chicken:       { kgPerServing: 1.52,  label: 'Chicken meal',    icon: '🍗' },
    fish:          { kgPerServing: 1.34,  label: 'Fish meal',       icon: '🐟' },
    eggs:          { kgPerServing: 0.89,  label: 'Eggs/Dairy meal', icon: '🥚' },
    vegetarian:    { kgPerServing: 0.51,  label: 'Vegetarian meal', icon: '🥗' },
    vegan:         { kgPerServing: 0.32,  label: 'Vegan meal',      icon: '🌱' },
  },
  energy: {
    electricity_coal:      { kgPerKwh: 0.82,  label: 'Electricity (coal)',      icon: '⚡' },
    electricity_mixed:     { kgPerKwh: 0.45,  label: 'Electricity (mixed)',     icon: '⚡' },
    electricity_renewable: { kgPerKwh: 0.05,  label: 'Electricity (renewable)', icon: '☀️' },
    natural_gas:           { kgPerKwh: 0.204, label: 'Natural Gas',             icon: '🔥' },
    heating_oil:           { kgPerKwh: 0.298, label: 'Heating Oil',             icon: '🛢️' },
    lpg:                   { kgPerKwh: 0.214, label: 'LPG',                     icon: '🔥' },
  },
  shopping: {
    electronics:     { kgPerUsd: 0.50, label: 'Electronics',   icon: '💻' },
    clothing_new:    { kgPerUsd: 0.17, label: 'New Clothing',  icon: '👕' },
    clothing_second: { kgPerUsd: 0.02, label: 'Secondhand',    icon: '♻️' },
    furniture:       { kgPerUsd: 0.14, label: 'Furniture',     icon: '🪑' },
    appliance:       { kgPerUsd: 0.29, label: 'Appliance',     icon: '🏠' },
    book:            { kgPerUsd: 0.09, label: 'Books/Paper',   icon: '📚' },
    plastic_goods:   { kgPerUsd: 0.21, label: 'Plastic goods', icon: '🪣' },
  },
  waste: {
    general:    { kgPerKg: 0.57, label: 'Landfill waste',   icon: '🗑️' },
    recycled:   { kgPerKg: 0.03, label: 'Recycled waste',   icon: '♻️' },
    composted:  { kgPerKg: 0.01, label: 'Composted waste',  icon: '🌱' },
    food_waste: { kgPerKg: 1.90, label: 'Food waste',       icon: '🍎' },
  },
};
globalThis.GLOBAL_AVG_KG_PER_DAY = 14.0;

// Load calculator
const fs = require('fs');
eval(fs.readFileSync(__dirname + '/../src/calculator.js', 'utf8'));

// ── Test harness ──────────────────────────────────────────────────────
let passed = 0, failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (e) {
    console.error(`  ❌ ${name}`);
    console.error(`     ${e.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label} Expected ${expected}, got ${actual}`);
  }
}

function assertClose(actual, expected, tolerance = 0.01, label = '') {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label} Expected ~${expected} (±${tolerance}), got ${actual}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

// ── Transport tests ───────────────────────────────────────────────────
console.log('\n🚗 Transport Calculations');

test('petrol car 10 km', () => {
  assertClose(Calculator.transport('car_petrol', 10), 1.92, 0.01);
});

test('electric car emits less than petrol over same distance', () => {
  const ev = Calculator.transport('car_electric', 100);
  const petrol = Calculator.transport('car_petrol', 100);
  assert(ev < petrol, `EV (${ev}) should be less than petrol (${petrol})`);
});

test('bicycle produces zero emissions', () => {
  assertEqual(Calculator.transport('bicycle', 50), 0);
});

test('carpooling divides emissions by passenger count', () => {
  const solo = Calculator.transport('car_petrol', 20, 1);
  const shared = Calculator.transport('car_petrol', 20, 4);
  assertClose(shared, solo / 4, 0.01, 'Carpooling split:');
});

test('metro emits less per km than bus', () => {
  const metro = Calculator.transport('metro', 10);
  const bus = Calculator.transport('bus', 10);
  assert(metro < bus, `Metro (${metro}) should be less than bus (${bus})`);
});

test('unknown transport type returns 0', () => {
  assertEqual(Calculator.transport('hovercraft', 100), 0);
});

test('zero distance returns zero emissions', () => {
  assertEqual(Calculator.transport('car_petrol', 0), 0);
});

// ── Food tests ────────────────────────────────────────────────────────
console.log('\n🥩 Food Calculations');

test('beef has higher emissions than vegan', () => {
  const beef = Calculator.food('beef', 1);
  const vegan = Calculator.food('vegan', 1);
  assert(beef > vegan, `Beef (${beef}) should be > vegan (${vegan})`);
});

test('local sourcing reduces food emissions by ~10%', () => {
  const standard = Calculator.food('chicken', 1, false);
  const local = Calculator.food('chicken', 1, true);
  assertClose(local, standard * 0.9, 0.01, 'Local sourcing:');
});

test('multiple servings scale linearly', () => {
  const one = Calculator.food('vegetarian', 1);
  const two = Calculator.food('vegetarian', 2);
  assertClose(two, one * 2, 0.01, 'Double servings:');
});

test('food hierarchy: beef > lamb > pork > chicken > fish > eggs > vegetarian > vegan', () => {
  const vals = ['beef','lamb','pork','chicken','fish','eggs','vegetarian','vegan'].map(t => Calculator.food(t, 1));
  for (let i = 0; i < vals.length - 1; i++) {
    assert(vals[i] > vals[i+1], `${['beef','lamb','pork','chicken','fish','eggs','vegetarian','vegan'][i]} (${vals[i]}) should be > ${['beef','lamb','pork','chicken','fish','eggs','vegetarian','vegan'][i+1]} (${vals[i+1]})`);
  }
});

// ── Energy tests ──────────────────────────────────────────────────────
console.log('\n⚡ Energy Calculations');

test('coal electricity has highest emission factor', () => {
  const coal = Calculator.energy('electricity_coal', 10, 1);
  const renewable = Calculator.energy('electricity_renewable', 10, 1);
  assert(coal > renewable, `Coal (${coal}) should be > renewable (${renewable})`);
});

test('household size divides emissions per person', () => {
  const single = Calculator.energy('natural_gas', 100, 1);
  const family4 = Calculator.energy('natural_gas', 100, 4);
  assertClose(family4, single / 4, 0.01, 'Per-person share:');
});

test('renewable electricity is near-zero emissions', () => {
  const kg = Calculator.energy('electricity_renewable', 100, 1);
  assert(kg < 10, `Renewable should be low emission, got ${kg}`);
});

// ── Shopping tests ────────────────────────────────────────────────────
console.log('\n🛍 Shopping Calculations');

test('secondhand clothing has lower footprint than new', () => {
  const newClothes = Calculator.shopping('clothing_new', 100);
  const second = Calculator.shopping('clothing_second', 100);
  assert(newClothes > second, `New (${newClothes}) should be > secondhand (${second})`);
});

test('shopping scales with spend', () => {
  const fifty = Calculator.shopping('electronics', 50);
  const hundred = Calculator.shopping('electronics', 100);
  assertClose(hundred, fifty * 2, 0.01, 'Double spend:');
});

// ── Waste tests ───────────────────────────────────────────────────────
console.log('\n♻️  Waste Calculations');

test('landfill waste has highest emission factor', () => {
  const landfill = Calculator.waste('general', 1);
  const recycled = Calculator.waste('recycled', 1);
  assert(landfill > recycled, `Landfill (${landfill}) > recycled (${recycled})`);
});

test('food waste emits more than general waste per kg', () => {
  const food = Calculator.waste('food_waste', 1);
  const general = Calculator.waste('general', 1);
  assert(food > general, `Food waste (${food}) should be > general (${general})`);
});

test('composting is near-zero', () => {
  const compost = Calculator.waste('composted', 10);
  assert(compost < 0.2, `Compost should be near-zero, got ${compost}`);
});

// ── Eco score tests ───────────────────────────────────────────────────
console.log('\n🌿 Eco Score');

test('zero emissions returns null (no data)', () => {
  assertEqual(Calculator.ecoScore(0), null);
});

test('global average emissions return score of 0', () => {
  assertEqual(Calculator.ecoScore(14.0), 0);
});

test('very low emissions return high score', () => {
  const score = Calculator.ecoScore(1);
  assert(score > 80, `Low emissions should score > 80, got ${score}`);
});

test('score is clamped 0–100', () => {
  const overAvg = Calculator.ecoScore(50);
  assertEqual(overAvg, 0, 'Over-average should clamp to 0:');
});

// ── Seven-day series tests ────────────────────────────────────────────
console.log('\n📊 Seven-Day Series');

test('series always returns exactly 7 items', () => {
  const series = Calculator.sevenDaySeries([]);
  assertEqual(series.length, 7);
});

test('today entry appears in series', () => {
  const today = Calculator.todayString();
  const entries = [{ date: today, kgCO2: 3.5 }];
  const series = Calculator.sevenDaySeries(entries);
  const todaySeries = series.find(d => d.label === 'Today');
  assertClose(todaySeries.kg, 3.5, 0.01, 'Today in series:');
});

test('multiple entries on same day sum correctly', () => {
  const today = Calculator.todayString();
  const entries = [
    { date: today, kgCO2: 1.5 },
    { date: today, kgCO2: 2.3 },
  ];
  const series = Calculator.sevenDaySeries(entries);
  const todaySeries = series.find(d => d.label === 'Today');
  assertClose(todaySeries.kg, 3.8, 0.01, 'Daily sum:');
});

// ── Weekly total tests ────────────────────────────────────────────────
console.log('\n📅 Weekly Total');

test('empty entries return 0', () => {
  assertEqual(Calculator.weeklyTotal([]), 0);
});

test('old entries outside 7 days are excluded', () => {
  const old = Date.now() - 8 * 24 * 60 * 60 * 1000;
  const entries = [{ timestamp: old, kgCO2: 10.0 }];
  assertEqual(Calculator.weeklyTotal(entries), 0);
});

test('entries within 7 days are included', () => {
  const recent = Date.now() - 2 * 24 * 60 * 60 * 1000;
  const entries = [{ timestamp: recent, kgCO2: 5.5 }];
  assertClose(Calculator.weeklyTotal(entries), 5.5, 0.01);
});

// ── Breakdown tests ───────────────────────────────────────────────────
console.log('\n📊 Category Breakdown');

test('breakdown groups by category', () => {
  const today = Calculator.todayString();
  const entries = [
    { date: today, category: 'transport', kgCO2: 2.0, icon: '🚗', label: 'Car' },
    { date: today, category: 'transport', kgCO2: 1.0, icon: '🚗', label: 'Car' },
    { date: today, category: 'food', kgCO2: 3.0, icon: '🥩', label: 'Beef' },
  ];
  const bd = Calculator.breakdownByCategory(entries);
  assertEqual(bd.length, 2, 'Should have 2 categories:');
  const transport = bd.find(b => b.category === 'transport');
  assertClose(transport.totalKg, 3.0, 0.01, 'Transport total:');
});

test('breakdown returns items sorted by emissions desc', () => {
  const today = Calculator.todayString();
  const entries = [
    { date: today, category: 'food', kgCO2: 1.0, icon: '🥗', label: 'Veg' },
    { date: today, category: 'transport', kgCO2: 5.0, icon: '🚗', label: 'Car' },
  ];
  const bd = Calculator.breakdownByCategory(entries);
  assert(bd[0].totalKg > bd[1].totalKg, 'Should be sorted desc by kg');
});

// ── Summary ───────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
if (failed === 0) {
  console.log('🎉 All tests passed!\n');
} else {
  console.log(`⚠️  ${failed} test(s) failed.\n`);
  process.exit(1);
}
