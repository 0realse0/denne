import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';
const full = s => ({ done: s.tasks.map(t => t.id), total: s.tasks.length });

test('po polnoci je nový deň prázdny a včerajšok ostane', () => {
  const s = L.freshState();
  const a = L.dayKey(new Date(2026, 11, 31, 23, 59, 59)), b = L.dayKey(new Date(2027, 0, 1, 0, 0, 0));
  assert.deepEqual([a, b], ['2026-12-31', '2027-01-01']);
  s.tasks.forEach(t => L.toggle(s, a, t.id));
  assert.equal(L.ratio(s.log[b]), 0); assert.ok(L.isFull(s.log[a]));
  assert.equal(L.streak(s, b), 1);
});
test('séria: dnešok ju nezruší, vynechaný deň áno', () => {
  const s = L.freshState();
  for (let i = 1; i <= 5; i++) s.log[L.shiftKey('2026-04-01', -i)] = full(s); // cez zmenu času 29. 3.
  assert.equal(L.streak(s, '2026-04-01'), 5);
  s.log['2026-04-01'] = full(s); assert.equal(L.streak(s, '2026-04-01'), 6);
  assert.equal(L.streak(s, '2026-04-03'), 0); assert.equal(L.bestStreak(s), 6);
});
test('odškrtnutie späť, zmazanie a pridanie úlohy', () => {
  const s = L.freshState(), k = '2026-12-28', y = '2026-12-27';
  s.log[y] = full(s);
  L.toggle(s, k, 's0'); assert.equal(L.points(s), 125);
  L.toggle(s, k, 's0'); assert.equal(L.points(s), 100); assert.equal(s.log[k], undefined);
  L.toggle(s, k, 's0'); s.tasks = s.tasks.filter(t => t.id === 's0'); L.syncDay(s, k);
  assert.ok(L.isFull(s.log[k])); assert.ok(L.isFull(s.log[y])); assert.equal(L.streak(s, k), 2);
  s.tasks.push({ id: 'n', name: 'x', part: 1 }); L.syncDay(s, k); assert.equal(L.ratio(s.log[k]), .5);
  s.tasks = []; L.syncDay(s, k); assert.equal(s.log[k], undefined);
});
test('pásy', () => {
  const r = p => { const x = L.rank(p); return [x.belt, x.stripes, x.left]; };
  assert.deepEqual(r(0), [0, 0, 300]); assert.deepEqual(r(299), [0, 0, 1]); assert.deepEqual(r(300), [0, 1, 300]);
  assert.deepEqual(r(1500), [1, 0, 600]); assert.deepEqual(r(4500), [2, 0, 900]);
  assert.deepEqual(r(9000), [3, 0, 1200]); assert.deepEqual(r(15000), [4, 0, 3000]);
  assert.deepEqual(r(99999), [4, 4, 0]);
});
test('séria jednej úlohy', () => {
  const s = L.freshState();
  s.log['2026-12-26'] = { done: ['s0'], total: 4 }; s.log['2026-12-27'] = { done: ['s0', 's1'], total: 4 };
  assert.equal(L.taskStreak(s, 's0', '2026-12-28'), 2); assert.equal(L.taskStreak(s, 's1', '2026-12-28'), 1);
  L.toggle(s, '2026-12-28', 's0'); assert.equal(L.taskStreak(s, 's0', '2026-12-28'), 3);
  assert.equal(L.taskStreak(s, 's2', '2026-12-28'), 0);
});
test('kalendár: mesiace a poradie udalostí', () => {
  const g = L.monthGrid(2027, 0);
  assert.equal(g[0], '2026-12-28'); assert.equal(g.at(-1), '2027-01-31'); assert.equal(g.length, 35);
  for (let m = 0; m < 24; m++) { const x = L.monthGrid(2026, m); assert.equal(new Set(x).size, x.length); assert.equal(x.length % 7, 0); assert.equal(new Date(x[0] + 'T12:00').getDay(), 1); }
  const s = L.freshState();
  s.events.push({ id: 'a', date: g[0], time: '18:00', name: 'A' }, { id: 'b', date: g[0], time: '', name: 'B' }, { id: 'c', date: g[0], time: '08:30', name: 'C' }, { id: 'd', date: g[1], time: '', name: 'D' });
  assert.deepEqual(L.eventsOn(s, g[0]).map(e => e.id), ['b', 'c', 'a']);
});
test('záloha: tam a späť, zlé súbory odmietne', async () => {
  const { freshGym } = await import('./gym.js');
  const s = { ...L.freshState(), gym: freshGym() };
  L.toggle(s, '2026-12-28', 's0'); s.events.push({ id: 'e', date: '2026-12-30', time: '', name: 'X' }); s.gym.log['2026-12-28'] = { rdl: [{ w: 80, r: 8 }, { w: null, r: null }] };
  assert.deepEqual(L.readBackup(JSON.stringify(s)), s);
  for (const bad of ['', 'x', 'null', '[]', '{}', '{"v":1}', JSON.stringify({ ...s, tasks: [{}] }), JSON.stringify({ ...s, gym: { plan: [], log: {} } })]) assert.equal(L.readBackup(bad), null);
});
