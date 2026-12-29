// Tréningový split a zápis sérií. Rovnaké id v dvoch dňoch = spoločná história cviku.
const X = (id, name, sets, reps) => ({ id, name, sets, reps });
export const freshGym = () => ({
  plan: [ // wd = deň v týždni (1 pondelok … 5 piatok)
    { name: 'Upper A', wd: 1, ex: [
      X('chest-press', 'Chest press na stroji', 3, '6–10'), X('pritahy-opora', 'Príťahy s oporou hrudníka', 3, '8–12'),
      X('kladka', 'Sťahovanie kladky', 3, '8–12'), X('upazovanie', 'Upažovanie na kladke', 3, '12–20'),
      X('triceps-kladka', 'Triceps nad hlavou na kladke', 3, '10–15'), X('bayesian', 'Bayesian curl (chrbtom ku kladke)', 3, '10–15')] },
    { name: 'Lower A', wd: 2, ex: [
      X('hack-drep', 'Hack drep', 3, '6–10'), X('rdl', 'Rumunský mŕtvy ťah', 3, '8–10'),
      X('predkopavanie', 'Predkopávanie v záklone', 2, '10–15'), X('zakopavanie', 'Zakopávanie v sede', 3, '10–15'),
      X('vypony', 'Výpony v stoji', 3, '10–15'), X('skracovacky', 'Skracovačky na kladke', 3, '10–15')] },
    { name: 'Upper B', wd: 4, ex: [
      X('sikmy-tlak', 'Šikmý tlak s jednoručkami', 3, '8–12'), X('kladka-neutral', 'Sťahovanie kladky, neutrálny úchop', 3, '8–12'),
      X('pritahy-sed', 'Príťahy na kladke v sede', 2, '10–12'), X('pec-fly', 'Pec fly na kladke v sede', 2, '12–15'),
      X('upazovanie', 'Upažovanie na kladke', 3, '12–20'), X('reverse-pec', 'Reverse pec deck', 2, '12–20'),
      X('triceps', 'Triceps nad hlavou', 2, '10–15'), X('preacher', 'Preacher curl', 3, '10–12')] },
    { name: 'Lower B', wd: 5, ex: [
      X('bulharsky', 'Bulharský drep', 3, '8–12'), X('zakopavanie', 'Zakopávanie v sede', 3, '10–15'),
      X('predkopavanie', 'Predkopávanie v záklone', 2, '10–15'), X('vypady', 'Výpady v chôdzi', 2, '10–12'),
      X('vypony', 'Výpony v stoji', 3, '10–15'), X('brucho', 'Brucho', 3, '10–15')] },
  ],
  log: {}, // deň -> { id cviku: [{ w: kg alebo null, r: opakovania alebo null }] }
});

// Dnešný tréning; v deň voľna najbližší ďalší.
export function planFor(gym, key) {
  const wd = new Date(`${key}T12:00`).getDay() || 7;
  const i = gym.plan.findIndex(d => d.wd >= wd);
  return i < 0 ? 0 : i;
}
export const isSet = s => !!s && s.r > 0;
// „62,5“ aj „62.5“ -> 62.5; prázdne alebo nezmysel -> null
export function num(text, whole = false) {
  const t = String(text).trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return null;
  return whole ? Math.floor(+t) : Math.round(+t * 100) / 100;
}
export function setSet(gym, key, id, i, patch) {
  const day = gym.log[key] ??= {}, sets = day[id] ??= [];
  while (sets.length <= i) sets.push({ w: null, r: null });
  Object.assign(sets[i], patch);
  while (sets.length && sets.at(-1).w == null && sets.at(-1).r == null) sets.pop();
  if (!sets.length) delete day[id];
  if (!Object.keys(day).length) delete gym.log[key];
}
export const history = (gym, id, before = '9999') => Object.keys(gym.log)
  .filter(k => k < before && gym.log[k][id]?.some(isSet)).sort().reverse()
  .map(k => ({ date: k, sets: gym.log[k][id] }));
export const fmt = n => String(n).replace('.', ',');
export const fmtSet = s => (s.w == null ? `${s.r}×` : `${fmt(s.w)} kg × ${s.r}`);
