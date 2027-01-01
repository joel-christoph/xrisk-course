/* The map of the field in the browser. A click on a region goes nearer, a click on a city or a discipline shows its entries. The choice is in the address, so that a link can contain it. */
import { stage, sets, byPlace, byDiscipline, panel, chosen, regionName } from '../../lib/field.mjs';
import { VIEWS, W, H, project } from '../../lib/geo.mjs';
import { keep } from '../../lib/lang.mjs';
import { root, json, loadCore, loadAll, overlay } from './data.mjs';

const KEYS = ['by', 'unit', 'region', 'city'], calm = matchMedia('(prefers-reduced-motion:reduce)');
const open = (d, b) => { d.classList.remove('cut'); b.remove(); };
export async function start(el) {
  const kind = el.dataset.field, rel = document.documentElement.dataset.root, full = kind === 'origins' || overlay(), [{ db }, own] = await Promise.all([full ? loadAll().then(db => ({ db })) : loadCore(), overlay() ? null : json(`data/${kind === 'field' ? 'organisations' : 'origins'}.json`)]);
  if (own) db[kind === 'field' ? 'organisations' : 'origins'] = own;
  const set = sets[kind](db), globe = el.querySelector('.globe'), box = el.querySelector('[data-fpanel]'), say = el.querySelector('[data-fsay]'), pick = el.querySelector('#fm-u'), side = el.querySelector('.fmap-p');
  const read = () => { const q = new URLSearchParams(location.search), s = { by: 'place', unit: '', region: '', city: '' }; for (const k of KEYS) if (q.get(k)) s[k] = q.get(k); if (!db.unit(s.unit)) s.unit = ''; if (!regionName(s.region)) s.region = s.city = ''; if (s.by !== 'discipline' || kind !== 'field') s.by = 'place'; return s; };
  let s = read(), old = globe.firstElementChild, shown = 'place||';
  /* The old picture grows towards the region or shrinks back to it while the new one appears */
  const change = html => {
    const t = document.createElement('div'); t.innerHTML = html; const next = t.firstElementChild, was = globe.querySelector('.layer:not(.out)'), a = was.dataset.view, b = next.dataset.view; globe.querySelectorAll('.out').forEach(x => x.remove());
    if (calm.matches || a === b || !(VIEWS[a] && VIEWS[b])) { was.replaceWith(next); return; }
    const near = VIEWS[b].k > VIEWS[a].k, v = near ? b : a, [x, y] = project('world', ...VIEWS[v].at), k = VIEWS[v].k / VIEWS.world.k; next.style.setProperty('--o', `${x / W * 100}% ${y / H * 100}%`); was.style.setProperty('--o', `${x / W * 100}% ${y / H * 100}%`); next.style.setProperty('--k', near ? 1 / k * 2.2 : k * .6); was.style.setProperty('--k', near ? k * .6 : 1 / k * 2.2);
    was.classList.add('out'); next.classList.add('in'); globe.append(next); was.addEventListener('animationend', () => was.remove(), { once: true }); setTimeout(() => was.remove(), 900);
  };
  const draw = (focus) => {
    const key = `${s.by}|${s.region}|${s.unit}|${s.city}`; if (key !== shown) change(s.by === 'discipline' ? byDiscipline(set, s) : byPlace(set, { root: rel, ...s })); shown = key;
    box.innerHTML = panel(db, set, s, rel); side.scrollTop = 0; pick.value = s.unit;
    el.querySelectorAll('[data-by]').forEach(b => b.setAttribute('aria-pressed', b.dataset.by === s.by)); el.dataset.by = s.by; { /* The place stays, so that the two buttons do not move under the finger */ const f = el.querySelector('.fselect'); f.style.visibility = s.by === 'discipline' ? 'hidden' : ''; }
    if (focus) { const h = box.querySelector('h2'); h?.focus({ preventScroll: true }); if (side.getBoundingClientRect().top > innerHeight * .75) h?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); /* One moment later the new part has its translation */ requestAnimationFrame(() => { say.textContent = keep(`${h?.textContent || ''}. ${box.querySelector('.small')?.textContent || ''}`); }); }
  };
  const go = (change, focus = true) => { const was = JSON.stringify(s); Object.assign(s, change); if ('region' in change && !('city' in change)) s.city = ''; if (JSON.stringify(s) === was) return; const p = new URLSearchParams(location.search); for (const k of KEYS) s[k] && !(k === 'by' && s[k] === 'place') ? p.set(k, s[k]) : p.delete(k); history.pushState(null, '', `${location.pathname}${p.size ? `?${p}` : ''}`); draw(focus); same(); };
  const set1 = t => { const i = t.indexOf('='); return { [t.slice(0, i)]: t.slice(i + 1) }; };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-set]'), y = e.target.closest('button[data-by]'), c = e.target.closest('.c'), u = e.target.closest('[data-unit]');
    if (b) { e.preventDefault(); go(set1(b.dataset.set)); } else if (y) go({ by: y.dataset.by, region: '', city: '', unit: s.by === y.dataset.by ? s.unit : '' }, false); else if (c) go(s.region ? { city: c.dataset.city } : { region: c.dataset.region }); else if (u && s.by === 'discipline') go({ unit: s.unit === u.dataset.unit ? '' : u.dataset.unit });
  });
  pick.addEventListener('change', () => go({ unit: pick.value, city: '' }, false));
  /* The mouse on a name of the list marks its point on the map, and the other way round */
  const hot = (e, on) => {
    const t = e.target.closest?.('[data-hot],[data-region],[data-org]'); if (!t) return;
    if (t.dataset.org && s.by === 'discipline') { if (on) globe.innerHTML = byDiscipline(set, { unit: s.unit, org: t.dataset.org }); else globe.innerHTML = byDiscipline(set, s); return; }
    if (t.dataset.hot) globe.querySelectorAll('.c').forEach(c => c.classList.toggle('hot', on && c.dataset.city === t.dataset.hot)); else if (t.dataset.region && !s.region) { const l = globe.querySelector('.layer:not(.out)'); if (on) l.dataset.near = t.dataset.region; else delete l.dataset.near; }
  };
  for (const [a, on] of [['mouseover', 1], ['mouseout', 0], ['focusin', 1], ['focusout', 0]]) el.addEventListener(a, e => hot(e, Boolean(on)));
  /* The list shows the first entries of each region and a button for the rest: six on a phone, twelve on a wide screen */
  const few = matchMedia('(max-width:760px)').matches ? 6 : 12; document.querySelectorAll('[data-group] .dir').forEach(d => { if (d.children.length < few + 4) return; [...d.children].forEach((x, i) => x.classList.toggle('rest', i >= few)); d.classList.add('cut'); const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn line', textContent: `Show all ${d.children.length}` }); b.addEventListener('click', () => { const n = d.children[few]; open(d, b); n.querySelector('a').focus({ preventScroll: true }); }); d.after(b); document.addEventListener('xr:filter', e => { if (e.detail.on) open(d, b); }); if (location.hash && d.querySelector(CSS.escape ? `#${CSS.escape(location.hash.slice(1))}` : location.hash)) open(d, b); });
  /* The choice of a discipline is the same for the map and for the list below it */
  const same = () => { const f = document.getElementById('fi-u'); if (f && f.value !== s.unit) { f.value = s.unit; f.form.dispatchEvent(new Event('input')); } };
  document.addEventListener('xr:filter', e => { if (e.detail.unit != null && e.detail.unit !== s.unit) go({ unit: e.detail.unit, city: '' }, false); });
  addEventListener('popstate', () => { s = read(); draw(); same(); });
  draw();
}
