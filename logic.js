// Čistá logika bez obrazovky – testuje sa cez `node --test`.
export const STEPS = [300, 600, 900, 1200, 3000]; // body na jeden prúžok pre každý pás
export const BELTS = ['Biely pás', 'Modrý pás', 'Fialový pás', 'Hnedý pás', 'Čierny pás'];
export const PARTS = ['Ráno', 'Cez deň', 'Večer'];

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftKey = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
};

export const freshState = () => ({
  v: 1,
  tasks: ['Umyť si zuby', 'Skincare', 'Kreatín', 'Proteín'].map((name, i) => ({ id: `s${i}`, name, part: 0 })),
  events: [], // { id, date: 'RRRR-MM-DD', time: 'HH:MM' alebo '', name }
  log: {}, // deň -> { done: [id úloh], total: počet úloh v ten deň }
});

// Zosúladí dnešný záznam so zoznamom úloh. Minulé dni sa nikdy nemenia.
export function syncDay(state, key) {
  const ids = new Set(state.tasks.map(t => t.id));
  const done = (state.log[key]?.done ?? []).filter(id => ids.has(id));
  if (done.length) state.log[key] = { done, total: ids.size };
  else delete state.log[key];
}
export function toggle(state, key, id) {
  const done = state.log[key]?.done ?? [];
  state.log[key] = { done: done.includes(id) ? done.filter(x => x !== id) : [...done, id], total: state.tasks.length };
  syncDay(state, key);
}

export const ratio = e => (e && e.total ? e.done.length / e.total : 0);
export const isFull = e => ratio(e) >= 1;

export function streak(state, today) {
  let k = isFull(state.log[today]) ? today : shiftKey(today, -1), n = 0;
  while (isFull(state.log[k])) { n++; k = shiftKey(k, -1); }
  return n;
}
// Koľko dní po sebe je splnená jedna konkrétna úloha.
export function taskStreak(state, id, today) {
  const on = k => !!state.log[k]?.done.includes(id);
  let k = on(today) ? today : shiftKey(today, -1), n = 0;
  while (on(k)) { n++; k = shiftKey(k, -1); }
  return n;
}
export function bestStreak(state) {
  let best = 0;
  for (const k of Object.keys(state.log)) {
    if (!isFull(state.log[k]) || isFull(state.log[shiftKey(k, -1)])) continue;
    let n = 0, c = k;
    while (isFull(state.log[c])) { n++; c = shiftKey(c, 1); }
    best = Math.max(best, n);
  }
  return best;
}

// Celý splnený deň = 100 bodov, čiastočný pomerne menej.
export const points = state => Object.values(state.log).reduce((s, e) => s + Math.round(100 * ratio(e)), 0);
export function rank(pts) {
  let belt = 0, rest = pts;
  while (belt < 4 && rest >= STEPS[belt] * 5) rest -= STEPS[belt++] * 5;
  const step = STEPS[belt], raw = Math.floor(rest / step), stripes = Math.min(4, raw);
  const max = belt === 4 && raw >= 4;
  return { belt, stripes, max, into: max ? step : rest % step, step, left: max ? 0 : step - (rest % step) };
}

// Slovenské tvary: 1 deň, 2–4 dni, 5+ dní
export const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);

// Udalosti v daný deň: najprv celodenné, potom podľa času.
export const eventsOn = (state, key) => state.events.filter(e => e.date === key).sort((a, b) => a.time.localeCompare(b.time));
// Mriežka mesiaca od pondelka, vždy celé týždne.
export function monthGrid(y, m) {
  const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7, days = new Date(y, m + 1, 0, 12).getDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => dayKey(new Date(y, m, 1 - lead + i, 12)));
}

// Prečíta zálohu. Vráti stav, alebo null, ak súbor nie je platná záloha.
export function readBackup(text) {
  const str = x => typeof x === 'string', obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const day = k => /^\d{4}-\d{2}-\d{2}$/.test(k), val = x => x === null || (Number.isFinite(x) && x >= 0);
  try {
    const s = JSON.parse(text);
    const ok = s.v === 1
      && s.tasks.every(t => str(t.id) && str(t.name) && [0, 1, 2].includes(t.part))
      && obj(s.log) && Object.entries(s.log).every(([k, e]) => day(k) && Array.isArray(e.done) && Number.isFinite(e.total))
      && s.events.every(e => str(e.id) && str(e.name) && day(e.date) && str(e.time))
      && s.gym.plan.length > 0 && s.gym.plan.every(d => str(d.name) && d.wd >= 1 && d.wd <= 7 && d.ex.every(x => str(x.id) && str(x.name) && x.sets >= 1 && x.sets <= 12 && str(x.reps)))
      && obj(s.gym.log) && Object.entries(s.gym.log).every(([k, d]) => day(k) && Object.values(d).every(a => a.every(q => val(q.w) && val(q.r))));
    return ok ? s : null;
  } catch { return null; }
}
