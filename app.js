import * as L from './logic.js';
import * as G from './gym.js';
const $ = id => document.getElementById(id);
const KEY = 'denne.v1';
const ICONS = [
  '<path d="M3 19h18M6 15a6 6 0 0 1 12 0M12 3v3M4.2 7.2l1.6 1.6M19.8 7.2l-1.6 1.6"/>',
  '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19"/>',
  '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'];
const MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
const GRAPH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-9M15 6h6v6"/></svg>';
const CLOSED = 'denne.zbalene';
let closed = []; try { closed = JSON.parse(localStorage.getItem(CLOSED)) ?? []; } catch {}
const COLORS = ['#f3efe4', '#2f62d9', '#7b3fb5', '#75452a', '#0a0c10'];

function load() {
  let raw = null, s = null;
  try { raw = localStorage.getItem(KEY); if (raw) s = JSON.parse(raw); }
  catch { if (raw) localStorage.setItem(`${KEY}.poskodene`, raw); }
  s ??= L.freshState();
  return upgrade(s);
}
// Staršie verzie appky ešte nemali kalendár ani tréning
function upgrade(s) { s.events ??= []; s.gym ??= G.freshGym(); return s; }
let state = load(), today = L.dayKey(), editId = null, part = 0, toastTimer;
let sel = today, month = [+today.slice(0, 4), +today.slice(5, 7) - 1], evId = null;

const newId = () => crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { toast('Nepodarilo sa uložiť, v telefóne chýba miesto'); }
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function toast(text, action, fn) {
  $('toast').replaceChildren(el('span', '', text));
  if (action) { const b = el('button', '', action); b.onclick = () => { $('toast').classList.remove('show'); fn(); }; $('toast').append(b); }
  $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), action ? 6000 : 2800);
}

// Nový deň: dnešné odškrtnutia začnú odznova, história ostáva.
function rollover() {
  const now = L.dayKey();
  if (now === today) return false;
  if (sel === today) { sel = now; month = [+now.slice(0, 4), +now.slice(5, 7) - 1]; }
  today = now; render(); syncGym(); return true;
}

function change(fn) {
  if (rollover()) return;
  const before = L.rank(L.points(state)), wasFull = L.isFull(state.log[today]);
  fn(); L.syncDay(state, today); save(); render();
  const after = L.rank(L.points(state));
  if (after.belt > before.belt) toast(`Nový pás: ${L.BELTS[after.belt]}`);
  else if (after.belt === before.belt && after.stripes > before.stripes) toast('Nový prúžok na páse');
  else if (!wasFull && L.isFull(state.log[today])) toast('Dnešok máš splnený');
  if (!wasFull && L.isFull(state.log[today])) { $('streak').classList.remove('pop'); void $('streak').offsetWidth; $('streak').classList.add('pop'); }
}

function render() {
  const entry = state.log[today], done = new Set(entry?.done), total = state.tasks.length;
  const left = total - done.size, s = L.streak(state, today), full = L.isFull(entry);
  $('date').textContent = new Date().toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' });
  $('streak').textContent = s;
  $('streakWord').textContent = `${L.plural(s, 'deň', 'dni', 'dní')} v kuse`;
  $('nudge').textContent = !total ? 'Pridaj si prvú úlohu.' : full ? 'Dnes hotovo. O polnoci sa začína odznova.'
    : `Ešte ${left} ${L.plural(left, 'úloha', 'úlohy', 'úloh')} a máš ${s + 1} ${L.plural(s + 1, 'deň', 'dni', 'dní')}.`;

  const r = L.rank(L.points(state));
  $('belt').style.setProperty('--belt', COLORS[r.belt]);
  $('belt').style.setProperty('--tip', r.belt === 4 ? '#c22a2a' : '#0a0c10');
  $('belt').classList.toggle('black', r.belt === 4);
  $('bar').replaceChildren(...Array.from({ length: r.stripes }, () => el('i')));
  $('beltName').textContent = L.BELTS[r.belt] + (r.stripes ? `, ${r.stripes} ${L.plural(r.stripes, 'prúžok', 'prúžky', 'prúžkov')}` : '');
  $('beltNext').textContent = r.max ? 'Najvyšší rank' : `${r.left} ${L.plural(r.left, 'bod', 'body', 'bodov')} do ${r.belt < 4 && r.stripes === 4 ? 'ďalšieho pásu' : 'prúžku'}`;
  $('meter').firstElementChild.style.width = `${100 * r.into / r.step}%`;

  // Zoznam splnených úloh vpravo hore, od najdlhšej po najkratšiu
  const names = state.tasks.filter(t => done.has(t.id)).map(t => t.name).sort((a, b) => b.length - a.length);
  $('hud').replaceChildren(...names.slice(0, 6).map(n => el('li', '', n)));

  $('list').replaceChildren(...L.PARTS.flatMap((name, p) => {
    const tasks = state.tasks.filter(t => t.part === p);
    if (!tasks.length) return [];
    const open = !closed.includes(p), w = el('div', 'win group'), h = el('button', 'head');
    h.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[p]}</svg><h2></h2><span></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>`;
    h.querySelector('h2').textContent = name;
    h.querySelector('span').textContent = `${tasks.filter(t => done.has(t.id)).length}/${tasks.length}`;
    h.setAttribute('aria-expanded', open);
    h.onclick = () => { closed = open ? [...closed, p] : closed.filter(x => x !== p); try { localStorage.setItem(CLOSED, JSON.stringify(closed)); } catch {} render(); };
    w.append(h, ...(open ? tasks.map(t => row(t, done.has(t.id))) : []));
    return [w];
  }));

  const evs = L.eventsOn(state, today);
  $('todayEv').hidden = !evs.length;
  $('todayEvList').replaceChildren(...evs.map(eventRow));
  renderCal();
}

const nice = (key, opt) => { const t = new Date(`${key}T12:00`).toLocaleDateString('sk-SK', opt); return t[0].toUpperCase() + t.slice(1); };
function renderCal() {
  const [y, m] = month, best = L.bestStreak(state);
  $('month').textContent = nice(L.dayKey(new Date(y, m, 1, 12)), { month: 'long', year: 'numeric' });
  $('best').textContent = `Rekord ${best} ${L.plural(best, 'deň', 'dni', 'dní')}`;
  $('cal').replaceChildren(...['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'].map(d => el('b', '', d)), ...L.monthGrid(y, m).map(k => {
    const e = state.log[k], n = L.eventsOn(state, k).length;
    const c = el('button', [L.isFull(e) && 'full', k === today && 'today', k === sel && 'sel', +k.slice(5, 7) !== m + 1 && 'out'].filter(Boolean).join(' '), +k.slice(8));
    if (n) { const d = el('i'); for (let i = 0; i < Math.min(n, 3); i++) d.append(el('u')); c.append(d); }
    c.setAttribute('aria-label', nice(k, { day: 'numeric', month: 'long' }) + (n ? `, udalosti: ${n}` : '') + (L.isFull(e) ? ', úlohy splnené' : ''));
    c.setAttribute('aria-pressed', k === sel);
    c.onclick = () => { sel = k; month = [+k.slice(0, 4), +k.slice(5, 7) - 1]; renderCal(); };
    return c;
  }));
  const e = state.log[sel], list = L.eventsOn(state, sel);
  $('selTitle').textContent = nice(sel, { weekday: 'long', day: 'numeric', month: 'long' });
  $('selTasks').textContent = e ? `Úlohy ${e.done.length}/${e.total}` : '';
  $('selList').replaceChildren(...(list.length ? list.map(eventRow) : [el('p', 'empty', 'Nič naplánované.')]));
}
function eventRow(ev) {
  const b = el('button', 'event'); b.append(el('span', 'time', ev.time || 'Celý deň'), el('span', 'label', ev.name));
  b.onclick = () => openEvent(ev); return b;
}
function openEvent(ev) {
  evId = ev?.id ?? null;
  $('evTitle').textContent = ev ? 'Upraviť udalosť' : 'Nová udalosť';
  $('evName').value = ev?.name ?? ''; $('evDate').value = ev?.date ?? sel; $('evTime').value = ev?.time ?? '';
  $('evDel').hidden = !ev;
  $('evDlg').showModal(); $(ev ? 'evTitle' : 'evName').focus();
}
function step(n) { const d = new Date(month[0], month[1] + n, 1, 12); month = [d.getFullYear(), d.getMonth()]; renderCal(); }
const TABS = { tabToday: 'vToday', tabGym: 'vGym', tabCal: 'vCal' };
function tab(id) {
  for (const [t, v] of Object.entries(TABS)) { $(v).hidden = t !== id; $(t).setAttribute('aria-current', t === id); }
  if (id === 'tabGym') syncGym();
  scrollTo(0, 0);
}

// --- Tréning ---
let gymDate = null, gymDay = 0, gymEdit = 0, exId = null;
// Rozbehnutý tréning ostáva pod svojím dňom aj po polnoci, najviac 3 hodiny od posledného zápisu.
function syncGym() {
  if (gymDate === today || (gymDate && Date.now() - gymEdit < 3 * 36e5)) return;
  gymDate = today;
  const log = state.gym.log[today];
  const started = log ? state.gym.plan.findIndex(d => Object.keys(log).every(id => d.ex.some(x => x.id === id))) : -1;
  gymDay = started >= 0 ? started : G.planFor(state.gym, today);
  renderGym();
}
const setsOf = x => state.gym.log[gymDate]?.[x.id] ?? [];
function gymCount() {
  const ex = state.gym.plan[gymDay].ex;
  const done = ex.reduce((n, x) => n + setsOf(x).filter(G.isSet).length, 0), all = ex.reduce((n, x) => n + Math.max(x.sets, setsOf(x).length), 0);
  $('gymDone').textContent = `${done} z ${all} ${L.plural(all, 'série', 'sérií', 'sérií')}`;
}
function renderGym() {
  const { plan } = state.gym, day = plan[gymDay];
  $('gymDate').textContent = nice(gymDate, { weekday: 'long', day: 'numeric', month: 'long' });
  $('days').replaceChildren(...plan.map((d, i) => {
    const b = el('button', '', d.name); b.append(el('small', '', ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'][d.wd - 1]));
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === gymDay);
    b.onclick = () => { gymDay = i; renderGym(); }; return b;
  }));
  $('exList').replaceChildren(...day.ex.map(exercise));
  gymCount();
}
function exercise(x) {
  const w = el('div', 'win'), h = el('div', 'exHead'), t = el('button', 'exName');
  t.append(el('h2', '', x.name), el('span', '', `${x.sets} × ${x.reps}`)); t.insertAdjacentHTML('beforeend', GRAPH);
  t.setAttribute('aria-label', `Vývoj cviku ${x.name}`); t.onclick = () => openView(x);
  const m = el('button', 'more'); m.innerHTML = MORE; m.setAttribute('aria-label', `Upraviť: ${x.name}`); m.onclick = () => openEx(x);
  h.append(t, m); w.append(h);
  const last = G.history(state.gym, x.id, gymDate)[0]?.sets ?? [], date = gymDate;
  for (let i = 0; i < Math.max(x.sets, setsOf(x).length); i++) {
    const s = setsOf(x)[i], p = G.isSet(last[i]) ? last[i] : null, r = el('div', `set${G.isSet(s) ? ' on' : ''}`);
    const field = (key, unit, label) => {
      const l = el('label', 'num'), f = el('input');
      f.inputMode = key === 'w' ? 'decimal' : 'numeric'; f.maxLength = 6; f.autocomplete = 'off';
      f.value = s?.[key] == null ? '' : G.fmt(s[key]); f.placeholder = p?.[key] == null ? '' : G.fmt(p[key]);
      f.setAttribute('aria-label', `${x.name}, ${i + 1}. séria, ${label}`);
      f.onfocus = () => f.select();
      f.oninput = () => write({ [key]: G.num(f.value, key === 'r') });
      l.append(f, el('span', '', unit)); return [l, f];
    };
    const [wl, wf] = field('w', 'kg', 'váha v kilách'), [rl, rf] = field('r', 'op.', 'opakovania');
    const write = patch => {
      G.setSet(state.gym, date, x.id, i, patch); gymEdit = Date.now(); save();
      r.classList.toggle('on', G.isSet(state.gym.log[date]?.[x.id]?.[i])); gymCount();
    };
    // Zapísané len opakovania: doplniť váhu z minula, ktorá je v políčku predvyplnená
    rf.oninput = () => {
      const patch = { r: G.num(rf.value, true) };
      if (patch.r > 0 && !wf.value && p?.w != null) { wf.value = G.fmt(p.w); patch.w = p.w; }
      write(patch);
    };
    r.append(el('b', '', i + 1), wl, rl);
    if (p) {
      const c = el('button', 'last', G.fmtSet(p)); c.setAttribute('aria-label', `Zapísať rovnako ako minule: ${G.fmtSet(p)}`);
      c.onclick = () => { wf.value = p.w == null ? '' : G.fmt(p.w); rf.value = p.r; write({ w: p.w, r: p.r }); };
      r.append(c);
    } else r.append(el('span', 'last'));
    w.append(r);
  }
  return w;
}
const shortDay = k => new Date(`${k}T12:00`).toLocaleDateString('sk-SK', { day: 'numeric', month: 'numeric', ...(k.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) });
let view = null; // { x, metric, sel }
function openView(x) {
  view = { x, metric: G.metricsFor(state.gym, x.id)[0], sel: null };
  $('viewTitle').textContent = x.name;
  const hist = G.history(state.gym, x.id);
  $('exHist').hidden = !hist.length;
  $('exHist').replaceChildren(...hist.slice(0, 30).map(e => {
    const l = el('div'); l.append(el('b', '', shortDay(e.date)), el('span', '', e.sets.filter(G.isSet).map(G.fmtSet).join(', '))); return l;
  }));
  $('viewDlg').showModal(); $('viewTitle').focus(); drawView(); $('view').scrollTop = 0;
}
function drawView() {
  const { x, metric } = view, M = G.METRICS[metric], pts = G.series(state.gym, x.id, metric).slice(-30), ms = G.metricsFor(state.gym, x.id);
  $('metrics').hidden = ms.length < 2;
  $('metrics').replaceChildren(...ms.map(m => {
    const b = el('button', '', G.METRICS[m].name); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', m === metric);
    b.onclick = () => { view.metric = m; view.sel = null; drawView(); }; return b;
  }));
  $('stat').hidden = !pts.length; $('chart').hidden = pts.length < 2;
  $('viewNote').textContent = !pts.length ? 'Zatiaľ tu nič nie je. Zapíš prvú sériu.' : pts.length < 2 ? 'Graf sa ukáže po druhom tréningu tohto cviku.' : M.note;
  if (!pts.length) return;
  const sel = view.sel ?? pts.length - 1, p = pts[sel], prev = pts[sel - 1];
  const diff = (a, b) => { const d = Math.round((a - b) * 10) / 10; return { d, abs: `${G.fmt(Math.abs(d))} ${M.unit}`, t: `${d > 0 ? '+' : '−'}${G.fmt(Math.abs(d))} ${M.unit}` }; };
  $('statDate').textContent = p.date === today ? 'Dnes' : shortDay(p.date);
  $('statValue').textContent = `${G.fmt(p.v)} ${M.unit}`;
  const parts = [];
  if (prev) { const q = diff(p.v, prev.v); parts.push(q.d > 0 ? `▲ Hore o ${q.abs}` : q.d < 0 ? `▼ Dole o ${q.abs}` : 'Rovnako ako predtým'); $('statDiff').className = q.d > 0 ? 'up' : q.d < 0 ? 'down' : ''; }
  else $('statDiff').className = '';
  if (sel > 1) { const q = diff(p.v, pts[0].v); parts.push(`od ${shortDay(pts[0].date)} ${q.d ? q.t : 'bez zmeny'}`); }
  $('statDiff').textContent = parts.join(', ');
  if (pts.length > 1) chart(pts, sel);
}
function chart(pts, sel) {
  const W = $('chart').clientWidth, H = 180, T = 12, B = 26, tk = G.ticks(Math.min(...pts.map(p => p.v)), Math.max(...pts.map(p => p.v)));
  const lab = tk.map(G.fmt), Lft = 12 + Math.max(...lab.map(t => t.length)) * 8, R = 10;
  const day = k => Date.parse(`${k}T12:00Z`), t0 = day(pts[0].date), t1 = day(pts.at(-1).date), lo = tk[0], hi = tk.at(-1);
  const X = p => Lft + 6 + (day(p.date) - t0) / (t1 - t0) * (W - Lft - R - 6), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const s = pts[sel], line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  $('chart').innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">
    ${tk.map((t, i) => `<line class="grid" x1="${Lft}" x2="${W}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${Lft - 8}" y="${Y(t) + 4}" text-anchor="end">${lab[i]}</text>`).join('')}
    <text x="${Lft}" y="${H - 5}">${shortDay(pts[0].date)}</text><text x="${W}" y="${H - 5}" text-anchor="end">${shortDay(pts.at(-1).date)}</text>
    <line class="cross" x1="${X(s)}" x2="${X(s)}" y1="${T}" y2="${H - B}"/><path class="trend" d="${line}"/>
    ${pts.map((p, i) => (i === sel || pts.length <= 15 ? `<circle class="${i === sel ? 'sel' : ''}" cx="${X(p)}" cy="${Y(p.v)}" r="${i === sel ? 7 : 4}"/>` : '')).join('')}</svg>`;
  $('chart').firstChild.setAttribute('aria-label', `Graf: ${pts.map(p => `${shortDay(p.date)} ${G.fmt(p.v)}`).join(', ')}`);
  $('chart').onpointerdown = $('chart').onpointermove = e => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const x = e.clientX - $('chart').getBoundingClientRect().left;
    const i = pts.reduce((b, p, j) => (Math.abs(X(p) - x) < Math.abs(X(pts[b]) - x) ? j : b), 0);
    if (i !== (view.sel ?? pts.length - 1)) { view.sel = i; drawView(); }
  };
}

function openEx(x) {
  exId = x?.id ?? null;
  $('exTitle').textContent = x ? 'Upraviť cvik' : 'Nový cvik';
  $('exName').value = x?.name ?? ''; $('exSets').value = x?.sets ?? 3; $('exReps').value = x?.reps ?? '8–12';
  $('exDel').hidden = !x;
  $('exDlg').showModal(); $(x ? 'exTitle' : 'exName').focus();
}

function row(t, on) {
  const r = el('div', `row${on ? ' on' : ''}`), b = el('button', 'main'), n = L.taskStreak(state, t.id, today);
  b.append(el('span', 'label', t.name));
  if (n) { const c = el('span', 'chip', n); c.setAttribute('aria-label', `${n} ${L.plural(n, 'deň', 'dni', 'dní')} po sebe`); b.append(c); }
  b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', on);
  b.onclick = () => change(() => L.toggle(state, today, t.id));
  const m = el('button', 'more'); m.innerHTML = MORE;
  m.setAttribute('aria-label', `Upraviť: ${t.name}`); m.onclick = () => openDialog(t);
  r.append(b, m); return r;
}
// Posun v rámci jednej časti dňa
function move(dir) {
  const t = state.tasks.find(x => x.id === editId), sib = state.tasks.filter(x => x.part === t?.part);
  const other = sib[sib.indexOf(t) + dir];
  if (other) swap(t, other);
  tools(t);
}
function tools(t) {
  $('tools').hidden = !t; if (!t) return;
  const sib = state.tasks.filter(x => x.part === t.part);
  $('up').disabled = sib[0] === t; $('down').disabled = sib.at(-1) === t;
}
function swap(a, b) {
  change(() => { const x = state.tasks.indexOf(a), y = state.tasks.indexOf(b); [state.tasks[x], state.tasks[y]] = [b, a]; });
}
function remove(t) {
  const at = state.tasks.indexOf(t), was = state.log[today]?.done.includes(t.id), day = today;
  change(() => { state.tasks = state.tasks.filter(x => x !== t); });
  if (state.tasks.includes(t)) return; // práve prešla polnoc, nič sa nezmazalo
  toast('Úloha zmazaná', 'Vrátiť', () => change(() => {
    state.tasks.splice(at, 0, t);
    if (was && day === today) L.toggle(state, today, t.id);
  }));
}

function pickPart(p) { part = p; [...$('parts').children].forEach((b, i) => b.setAttribute('aria-checked', i === p)); }
function openDialog(t) {
  editId = t?.id ?? null;
  $('dlgTitle').textContent = t ? 'Upraviť úlohu' : 'Nová úloha';
  $('name').value = t?.name ?? ''; pickPart(t?.part ?? part);
  tools(t);
  $('dlg').showModal(); if (!t) $('name').focus(); else $('dlgTitle').focus();
}
$('parts').append(...L.PARTS.map((n, i) => { const b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'radio'); b.onclick = () => pickPart(i); return b; }));
$('add').onclick = () => openDialog();
$('cancel').onclick = () => $('dlg').close();
$('up').onclick = () => move(-1);
$('down').onclick = () => move(1);
$('del').onclick = () => { const t = state.tasks.find(x => x.id === editId); $('dlg').close(); if (t) remove(t); };
$('form').onsubmit = e => {
  e.preventDefault();
  const name = $('name').value.trim();
  if (!name) return $('name').focus();
  $('dlg').close();
  rollover();
  change(() => {
    const t = state.tasks.find(x => x.id === editId);
    if (t) Object.assign(t, { name, part });
    else state.tasks.push({ id: newId(), name, part });
  });
};

for (const t of Object.keys(TABS)) $(t).onclick = () => tab(t);
$('viewClose').onclick = () => $('viewDlg').close();
$('viewEdit').onclick = () => { $('viewDlg').close(); openEx(view.x); };
$('addEx').onclick = () => openEx();
$('exCancel').onclick = () => $('exDlg').close();
$('exForm').onsubmit = e => {
  e.preventDefault();
  const name = $('exName').value.trim(), sets = Math.min(12, Math.max(1, G.num($('exSets').value, true) ?? 3)), reps = $('exReps').value.trim() || '8–12';
  if (!name) return $('exName').focus();
  const ex = state.gym.plan[gymDay].ex, x = ex.find(q => q.id === exId);
  if (x) Object.assign(x, { name, sets, reps }); else ex.push({ id: newId(), name, sets, reps });
  $('exDlg').close(); save(); renderGym();
};
$('exDel').onclick = () => {
  const day = state.gym.plan[gymDay], at = day.ex.findIndex(q => q.id === exId), [x] = day.ex.splice(at, 1);
  $('exDlg').close(); save(); renderGym();
  toast('Cvik odstránený', 'Vrátiť', () => { day.ex.splice(at, 0, x); save(); renderGym(); });
};
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('now').onclick = () => { sel = today; month = [+today.slice(0, 4), +today.slice(5, 7) - 1]; renderCal(); };
$('addEv').onclick = () => openEvent();
$('evCancel').onclick = () => $('evDlg').close();
$('evForm').onsubmit = e => {
  e.preventDefault();
  const name = $('evName').value.trim(), date = $('evDate').value, time = $('evTime').value;
  if (!name) return $('evName').focus();
  if (!date) return $('evDate').focus();
  const ev = state.events.find(x => x.id === evId);
  if (ev) Object.assign(ev, { name, date, time }); else state.events.push({ id: newId(), name, date, time });
  sel = date; month = [+date.slice(0, 4), +date.slice(5, 7) - 1];
  $('evDlg').close(); save(); render();
};
$('evDel').onclick = () => {
  const ev = state.events.find(x => x.id === evId);
  $('evDlg').close(); if (!ev) return;
  state.events = state.events.filter(x => x !== ev); save(); render();
  toast('Udalosť zmazaná', 'Vrátiť', () => { state.events.push(ev); save(); render(); });
};

// Záloha do súboru a späť
$('bkSave').onclick = async () => {
  const file = new File([JSON.stringify(state)], `denne-zaloha-${today}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('bkLoad').onclick = () => $('bkFile').click();
$('bkFile').onchange = async () => {
  const f = $('bkFile').files[0]; if (!f) return;
  const text = await f.text(); $('bkFile').value = '';
  const next = L.readBackup(text);
  if (!next) return toast('Toto nie je záloha z appky Denne');
  if (!confirm('Obnoviť zálohu? Nahradí všetko, čo máš teraz v appke.')) return;
  const old = state;
  const use = s => { state = s; gymDate = null; save(); render(); syncGym(); };
  use(next); toast('Záloha obnovená', 'Vrátiť', () => use(old));
};

// Polnoc sa stráži aj keď appka ostane otvorená, aj keď sa vráti z pozadia.
setInterval(() => { rollover(); if (gymDate && gymDate !== today) syncGym(); }, 1000);
for (const ev of ['visibilitychange', 'pageshow', 'focus']) addEventListener(ev, rollover);

$('install').hidden = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || !/iPhone|iPad/.test(navigator.userAgent);
navigator.storage?.persist?.().catch(() => {});
// Nová verzia sa načíta sama, ale nie uprostred písania.
if (navigator.serviceWorker) {
  const had = !!navigator.serviceWorker.controller;
  let fresh = false;
  const reload = () => { if (fresh && !document.querySelector('dialog[open]') && document.activeElement?.tagName !== 'INPUT') { fresh = false; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = had; reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => addEventListener('visibilitychange', () => {
    reload(); if (!document.hidden) reg.update().catch(() => {});
  })).catch(() => {});
}
render();
tab('tabToday');
