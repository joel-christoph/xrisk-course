/* Practice of the key terms, in a unit (all terms of this unit) and in the glossary (ten terms, first those that the reader did not know). */
import { get, set } from './state.mjs';
import { cards, reveal } from '../../widgets/kit.mjs';
import { tie } from '../../lib/html.mjs';
import { COUNT, SHOW, AGAIN, TEN, ask, reply, result } from '../../lib/recall.mjs';

export function start(box) {
  const ten = box.dataset.recall === 'ten', q = (e, s) => e.querySelector(s).innerHTML.trim();
  const all = ten ? [...document.querySelectorAll('.gl>li')].map(e => ({ id: e.id, term: q(e, 'h2').replace(/^<span id=[^>]*><\/span>/, ''), text: q(e, 'p') })) : [...document.querySelectorAll('.terms [data-id]')].map(e => ({ id: e.dataset.id, term: q(e, 'dt'), text: q(e, 'dd') }));
  /* 0: the reader did not know it. Then the terms without an answer, then the known ones. Each group comes in a new order. */
  const some = () => { const t = get().terms || {}, rank = x => t[x.id] === 0 ? 0 : t[x.id] ? 2 : 1; return all.map(x => [rank(x) + Math.random(), x]).sort((a, b) => Math.floor(a[0]) - Math.floor(b[0]) || a[0] - b[0]).slice(0, 10).map(x => x[1]); };
  const acts = open => `<p class="acts">${open ? `<button type="button" class="btn" data-go="open">${AGAIN}</button>` : ''}<button type="button" class="btn line" data-go="all">${ten ? TEN : 'Start again'}</button></p>`;
  let open = [];
  const round = (list, focus) => {
    box.classList.add('w'); box.innerHTML = '<div data-card></div>'; const card = box.firstElementChild, missed = []; let i = 0;
    /* This listener comes before the one of the cards, which draws the next card */
    card.addEventListener('click', e => { const b = e.target.closest('[data-knew]'); if (!b) return; const x = list[i++], knew = Boolean(b.dataset.knew); if (!knew) missed.push(x); set(s => { (s.terms ||= {})[x.id] = +knew; }); }, true);
    cards(card, { n: list.length, count: i => COUNT(i + 1, list.length), ask: i => ask(list[i], ten ? 'h2' : 'h3'), group: 'Key terms', choices: () => [['show', SHOW]], reply: i => [null, reply(list[i]), true], end: () => { open = missed; box.innerHTML = tie(`<div class="stack" data-end>${result(list.length - missed.length, list.length)}${acts(missed.length)}</div>`); box.querySelector('[tabindex]').focus({ preventScroll: true }); } });
    /* The button goes away, so the definition gets the focus. Then it needs no announcement of its own. */
    card.addEventListener('click', e => { const d = e.target.closest('[data-v]') && card.querySelector('[data-def]'); if (!d) return; d.closest('[role=status]').removeAttribute('role'); d.focus({ preventScroll: true }); });
    if (focus) { card.querySelector('[tabindex]').focus({ preventScroll: true }); reveal(card); }
  };
  box.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) round(b.dataset.go === 'open' ? open : ten ? some() : all, true); });
  if (!ten) return round(all);
  const t = get().terms, known = t ? all.filter(x => t[x.id]).length : 0; box.innerHTML = tie(`<div class="stack">${known ? result(known, all.length).replace('class="big" ', '') : ''}${acts(false)}</div>`);
}
