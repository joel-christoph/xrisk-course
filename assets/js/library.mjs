/* Filter on the shelves of the library, on the list of organizations and on the page about careers. The choice is in the address, so that a link can contain it. */
import { norm } from '../../lib/html.mjs';
export function filter(form, list) {
  const groups = [...list.querySelectorAll('[data-group]')], items = [...list.querySelectorAll('[data-u]')].map(e => ({ e, t: norm(e.textContent), u: (e.dataset.u || '').split(' '), k: (e.dataset.k || '').split(' '), w: (e.dataset.w || '').split(' ') })), say = form.querySelector('[data-count-say]'), q = new URLSearchParams(location.search);
  for (const f of form.elements) if (f.name && q.has(f.name)) f.type === 'checkbox' ? f.checked = true : f.value = q.get(f.name);
  const run = first => {
    const d = new FormData(form), words = norm(d.get('q') || '').split(' ').filter(Boolean), unit = d.get('unit'), kind = d.get('kind'), who = d.get('who'); let n = 0;
    for (const { e, t, u, k, w } of items) { const ok = words.every(w => t.includes(w)) && (!unit || u.includes(unit)) && (!kind || k.includes(kind)) && (!who || w.includes(who)) && (!d.get('free') || 'free' in e.dataset) && (!d.get('required') || 'req' in e.dataset); e.hidden = !ok; n += ok; }
    groups.forEach(g => { g.hidden = !g.querySelector('[data-u]:not([hidden])'); });
    const p = new URLSearchParams(location.search), on = [...d].some(([, v]) => v); for (const f of form.elements) if (f.name) p.delete(f.name); for (const [k, v] of d) if (v) p.set(k, v); if (!first) history.replaceState(null, '', `${location.pathname}${p.size ? `?${p}` : ''}`);
    say.textContent = on ? n ? `${n} of ${items.length} entries` : 'No entry fits. Choose fewer filters or another word.' : ''; form.dispatchEvent(new CustomEvent('xr:filter', { bubbles: true, detail: { unit, kind, on } }));
  };
  form.addEventListener('input', () => run()); form.addEventListener('submit', e => { e.preventDefault(); run(); }); run(true);
}
/* The shelves of the library: a spine shows its title and opens its entry. The list of each shelf has the same entries, so this is a short way for the mouse and the finger only. */
export function spines(box) {
  let all; const load = () => all ||= Promise.all([import('./data.mjs').then(m => m.loadAll()), import('../../lib/library.mjs')]).then(([db, m]) => id => m.onShelf(db, id));
  const tip = document.createElement('a'); tip.className = 'tip ui'; tip.hidden = true; tip.tabIndex = -1; tip.lang = 'en'; tip.dir = 'ltr'; tip.setAttribute('translate', 'no'); tip.setAttribute('aria-hidden', 'true'); box.after(tip);
  const off = () => { tip.hidden = true; box.querySelector('.shelf .on')?.classList.remove('on'); };
  /* The entry of a spine and its address */
  const find = async i => { const shelf = i.closest('li').querySelector('h2 a').href, e = (await load())(shelf.split('/').at(-2))[[...i.parentElement.children].indexOf(i)]; return e && { e, href: `${shelf}#${e.id}` }; };
  const show = async i => {
    if (!i || i.classList.contains('on')) return; off(); i.classList.add('on');
    const { e, href } = await find(i) || {}; if (!e || !i.classList.contains('on')) return;
    const x = e.own || e.x, by = e.own ? x.by : x.short !== x.title && x.short; tip.innerHTML = '<b></b><span></span>'; tip.children[0].textContent = x.title || x.short; tip.children[1].textContent = by || ''; tip.href = href; tip.hidden = false;
    const r = i.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`; tip.style.top = `${r.top - h - 14 > 70 ? r.top - h - 14 : r.bottom + 10}px`;
  };
  box.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') { const i = e.target.closest('.shelf i'); i ? show(i) : off(); } }); box.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') off(); });
  /* With the mouse, a click opens the entry. With the finger, the first touch shows the title and a touch on the title opens the entry. */
  let kind = 'mouse'; box.addEventListener('pointerdown', e => { kind = e.pointerType; });
  box.addEventListener('click', e => { const i = e.target.closest('.shelf i'); if (!i) return off(); if (kind === 'touch') show(i); else find(i).then(x => { if (x) location.href = x.href; }); });
  addEventListener('scroll', off, { passive: true });
}
