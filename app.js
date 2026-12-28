import * as L from './logic.js';
const $ = id => document.getElementById(id);
const KEY = 'denne.v1';
const ICONS = [
  '<path d="M3 19h18M6 15a6 6 0 0 1 12 0M12 3v3M4.2 7.2l1.6 1.6M19.8 7.2l-1.6 1.6"/>',
  '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19"/>',
  '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'];
const CLOSED = 'denne.zbalene';
let closed = []; try { closed = JSON.parse(localStorage.getItem(CLOSED)) ?? []; } catch {}
const COLORS = ['#f3efe4', '#2f62d9', '#7b3fb5', '#75452a', '#0a0c10'];

function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw); s.events ??= []; return s; } }
  catch { if (raw) localStorage.setItem(`${KEY}.poskodene`, raw); }
  return L.freshState();
}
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
  today = now; render(); return true;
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
function tab(cal) {
  $('vCal').hidden = !cal; $('vToday').hidden = cal; scrollTo(0, 0);
  $('tabCal').setAttribute('aria-current', cal); $('tabToday').setAttribute('aria-current', !cal);
}

function row(t, on) {
  const r = el('div', `row${on ? ' on' : ''}`), b = el('button', 'main'), n = L.taskStreak(state, t.id, today);
  b.append(el('span', 'label', t.name));
  if (n) { const c = el('span', 'chip', n); c.setAttribute('aria-label', `${n} ${L.plural(n, 'deň', 'dni', 'dní')} po sebe`); b.append(c); }
  b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', on);
  b.onclick = () => change(() => L.toggle(state, today, t.id));
  const m = el('button', 'more'); m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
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

$('tabToday').onclick = () => tab(false);
$('tabCal').onclick = () => tab(true);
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

// Polnoc sa stráži aj keď appka ostane otvorená, aj keď sa vráti z pozadia.
setInterval(rollover, 1000);
for (const ev of ['visibilitychange', 'pageshow', 'focus']) addEventListener(ev, rollover);

$('install').hidden = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || !/iPhone|iPad/.test(navigator.userAgent);
navigator.storage?.persist?.().catch(() => {});
navigator.serviceWorker?.register('sw.js').catch(() => {});
render();
tab(false);
