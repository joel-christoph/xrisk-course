/* The plan on the page Self-study. Each choice is saved in this browser and the plan is drawn again. */
import { get, set } from './state.mjs';
import { root } from './data.mjs';
import { plan, choice, schedule } from '../../lib/study.mjs';
import { planIcs } from '../../lib/ics.mjs';
import { share } from '../../lib/pages.mjs';
import { isoDay } from '../../lib/time.mjs';
import { tie } from '../../lib/html.mjs';

export async function start(box, context) {
  const say = box.parentElement.querySelector('[data-study-say]'); let last;
  const draw = async (told = true) => {
    const { db, ctx } = await context(), id = box.contains(document.activeElement) && document.activeElement.id; last = { db, ctx };
    box.innerHTML = tie(plan(db, { ...ctx, live: true })); if (id) document.getElementById(id)?.focus({ preventScroll: true }); if (told) say.innerHTML = box.querySelector('.path-say').innerHTML;
  };
  /* The plan that the reader sees becomes the own plan with the first change */
  const change = f => { const p = choice(last.db, get(), last.ctx.now); f(p); if (p.route !== 'own') delete p.units; set(s => { s.self = p; }); return draw(); };
  box.addEventListener('submit', e => e.preventDefault());
  box.addEventListener('change', e => { const { name, value } = e.target; if (name === 'route') change(p => { p.route = value; }); if (name === 'pace') change(p => { p.pace = +value; }); if (name === 'start' && /^\d{4}-\d\d-\d\d$/.test(value)) change(p => { p.start = value; }); });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'), n = b && +b.dataset.pick;
    if (b) return change(p => { p.units = (p.units.includes(n) ? p.units.filter(x => x !== n) : [...p.units, n]).sort((x, y) => x - y); p.route = 'own'; });
    if (e.target.closest('.way a')) return set(s => { if (!s.self) { const c = choice(last.db, s, last.ctx.now); s.self = { route: c.route, pace: c.pace, start: c.start }; } });
    if (e.target.closest('[data-study-off]')) { set(s => { delete s.self; }); return draw().then(() => box.querySelector('[name=route]:checked').focus()); }
    if (e.target.closest('[data-study-ics]')) {
      const { db, ctx } = last, c = choice(db, get(), ctx.now), done = ctx.core.units.filter(u => share(u, get()) >= 1).map(u => u.number), text = x => x.textContent.replace(/\s+/g, ' ').trim();
      const list = schedule(c, done, isoDay(ctx.now)).filter(x => !x.done).map(x => { const a = box.querySelector(`[data-study-unit="${x.n}"]`); return { id: x.n, from: x.from, to: x.to, title: text(a), text: text(a.parentElement.nextElementSibling), url: `${root}units/${x.n}/` }; });
      Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([planIcs(list)], { type: 'text/calendar' })), download: 'self-study.ics' }).click(); change(() => {});
    }
  });
  /* The reader comes back from a unit with the button of the browser */
  addEventListener('pageshow', e => { if (e.persisted) draw(false); }); await draw(false);
}
