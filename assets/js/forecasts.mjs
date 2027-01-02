/* The page "Forecasts": one forecast after the other. The reader chooses a number, then the page shows the published one. All words are in the page already. */
import { get, set, later } from './state.mjs';
import { planIcs } from '../../lib/ics.mjs';
import { num, reveal } from '../../widgets/kit.mjs';

const pc = n => `${num(n)}%`, kept = k => get().w?.[k] || {}, keep = (k, v) => set(s => { (s.w ||= {})[k] = v; });
export function start(box) {
  const $ = s => box.querySelector(s), items = [...box.querySelectorAll('.fc-q>li')], dots = [...box.querySelectorAll('.fc-d circle')], part = (li, s) => li.querySelector(s);
  let mine = { ...kept('fc') }, i = 0, timer; const now = () => items[i], has = li => mine[li.dataset.id] != null;
  /* The dots count from the lower left corner, like a glass that fills up */
  const order = dots.map((d, k) => ({ d, at: (9 - Math.floor(k / 10)) * 10 + k % 10 })).sort((a, b) => a.at - b.at).map(x => x.d);
  const paint = (guess, number) => order.forEach((d, k) => { d.classList.toggle('g', k < guess); d.classList.toggle('f', number != null && k < number); d.style.transitionDelay = number != null && k < number ? `${Math.min(k * 9, 600)}ms` : ''; });
  const say = li => { const g = part(li, '[data-g]'); part(li, '[data-n]').textContent = pc(+g.value); g.setAttribute('aria-valuetext', pc(+g.value)); };
  /* ask: with the slider. told: with the published number. all: the whole list at the end */
  const state = (li, what) => { const told = what !== 'ask'; part(li, '.fc-f').hidden = told; part(li, '.fc-r').hidden = !told; part(li, '[data-go]').hidden = what !== 'told'; const m = part(li, '[data-mine]'); m.hidden = !has(li); if (has(li)) { m.querySelector('b').textContent = pc(mine[li.dataset.id]); part(li, '.fc-t').style.setProperty('--g', mine[li.dataset.id]); part(li, '.fc-t').classList.add('both'); } };
  const show = focus => {
    const end = i >= items.length; box.classList.toggle('all', end); $('.fc-p').hidden = end; $('[data-end]').hidden = !end; items.forEach((li, k) => { li.hidden = !end && k !== i; if (end) state(li, 'all'); });
    if (!end) { const li = now(), g = part(li, '[data-g]'); state(li, 'ask'); g.value = mine[li.dataset.id] ?? 50; say(li); paint(+g.value); }
    if (focus) { const p = part(items[end ? 0 : i], '[data-at]'); p.focus({ preventScroll: true }); reveal(end ? box : p.closest('li')); }
  };
  box.addEventListener('input', e => { if (!e.target.matches('[data-g]')) return; say(now()); paint(+e.target.value); });
  box.addEventListener('click', e => {
    if (e.target.closest('[data-show]')) { const li = now(); mine[li.dataset.id] = +part(li, '[data-g]').value; keep('fc', mine); state(li, 'told'); paint(mine[li.dataset.id], +li.dataset.v); const v = part(li, '.fc-v'); v.focus({ preventScroll: true }); reveal(li); }
    if (e.target.closest('[data-next]')) { i++; show(true); }
    if (e.target.closest('[data-again]')) { mine = {}; keep('fc', null); i = 0; items.forEach(li => part(li, '.fc-t').classList.remove('both')); show(true); }
  });
  i = items.findIndex(li => !has(li)); if (i < 0) i = items.length; show(); box.classList.add('on');
}
/* The reader's own forecasts for this year. They stay in the browser, like the notes. */
export function own(box) {
  const rows = [...box.querySelectorAll('[data-day]')], mine = { ...kept('f27') }, b = box.querySelector('[data-ics]'), [yes, no] = ['[data-ok]', '[data-no]'].map(s => box.querySelector(s));
  const text = li => { const g = li.querySelector('[data-g]'), v = mine[li.dataset.id], t = v == null ? '–' : pc(v); li.querySelector('[data-n]').textContent = t; g.classList.toggle('none', v == null); g.setAttribute('aria-valuetext', t); };
  const save = later(() => { const ok = keep('f27', mine); yes.hidden = !ok; no.hidden = ok; });
  rows.forEach(li => { const g = li.querySelector('[data-g]'); if (mine[li.dataset.id] != null) g.value = mine[li.dataset.id]; text(li); g.addEventListener('input', () => { mine[li.dataset.id] = +g.value; text(li); b.disabled = false; yes.hidden = no.hidden = true; save(); }); }); b.disabled = !Object.keys(mine).length;
  b.addEventListener('click', () => { const word = box.querySelector('label span').textContent, list = rows.filter(li => mine[li.dataset.id] != null).map(li => ({ id: li.dataset.id, from: li.dataset.day, to: li.dataset.day, title: li.querySelector('h3').textContent, text: `${word} ${pc(mine[li.dataset.id])}`, url: li.querySelector('.meta a').href })); Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([planIcs(list)], { type: 'text/calendar' })), download: 'forecasts-2027.ics' }).click(); });
}
