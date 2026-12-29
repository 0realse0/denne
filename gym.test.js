import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './gym.js';
test('split podľa dní', () => {
  const g = G.freshGym(), n = k => g.plan[G.planFor(g, k)].name;
  assert.deepEqual(['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'].map(n),
    ['Upper A','Lower A','Upper B','Upper B','Lower B','Upper A','Upper A']);
  assert.deepEqual(g.plan.map(d => d.ex.length), [6, 6, 8, 6]);
  assert.deepEqual(g.plan.map(d => d.ex.reduce((a, x) => a + x.sets, 0)), [18, 17, 20, 16]);
  for (const d of g.plan) assert.equal(new Set(d.ex.map(x => x.id)).size, d.ex.length);
});
test('čísla', () => {
  assert.equal(G.num('62,5'), 62.5); assert.equal(G.num('62.5'), 62.5); assert.equal(G.num(''), null);
  assert.equal(G.num('abc'), null); assert.equal(G.num(','), null); assert.equal(G.num('0'), 0); assert.equal(G.num('8,9', true), 8);
});
test('zápis, mazanie a minulý tréning', () => {
  const g = G.freshGym();
  G.setSet(g, '2026-12-28', 'rdl', 1, { w: 80 }); assert.equal(g.log['2026-12-28'].rdl.length, 2);
  assert.equal(G.history(g, 'rdl').length, 0);
  G.setSet(g, '2026-12-28', 'rdl', 1, { r: 8 }); assert.equal(G.fmtSet(G.history(g, 'rdl', '2026-12-29')[0].sets[1]), '80 kg × 8');
  assert.equal(G.history(g, 'rdl', '2026-12-28').length, 0);
  G.setSet(g, '2026-12-28', 'rdl', 1, { w: null, r: null }); assert.deepEqual(g.log, {});
});
test('graf: najlepšia séria, sila a os', () => {
  const g = G.freshGym();
  g.log = { '2026-12-22': { rdl: [{ w: 80, r: 10 }, { w: 90, r: 5 }], brucho: [{ w: null, r: 12 }] }, '2026-12-15': { rdl: [{ w: 80, r: 9 }] }, '2026-12-29': { rdl: [{ w: 100, r: null }] } };
  assert.deepEqual(G.series(g, 'rdl', 'vaha'), [{ date: '2026-12-15', v: 80 }, { date: '2026-12-22', v: 90 }]);
  assert.deepEqual(G.series(g, 'rdl', 'sila').map(p => p.v), [104, 106.7]);
  assert.deepEqual(G.metricsFor(g, 'rdl'), ['sila', 'vaha']); assert.deepEqual(G.metricsFor(g, 'brucho'), ['op']);
  assert.equal(G.METRICS.sila.of({ w: 100, r: 1 }), 100);
  for (const [a, b] of [[80, 80], [80, 82.5], [0, 3], [104, 106.7], [20, 300], [12, 15]]) { const t = G.ticks(a, b); assert.ok(t[0] <= a && t.at(-1) >= b && t.length <= 5, `${a} ${b} ${t}`); }
});
