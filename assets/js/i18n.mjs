/* Pages in other languages: everything that the programs add to the page gets its translation before the browser shows it. The finished pages come translated from the build. This file loads only if the page is not in English. */
import { setLang } from '../../lib/lang.mjs';
import { translate, parse, serialize } from '../../lib/i18n.mjs';
import { plain, wide } from '../../lib/html.mjs';
import { root, page, drafts, overlay } from './data.mjs';

const html = document.documentElement, code = html.dataset.lang, load = async f => { const r = await fetch(`${root}i18n/${f}.json`); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };
const live = {
  kids: e => [...e.childNodes].filter(x => x.nodeType === 1 || x.nodeType === 3), text: x => x.nodeType === 3 ? x.data : undefined, set: (x, s) => { x.data = s; }, name: e => e.nodeType === 1 ? e.localName : '#root',
  attr: (e, k) => e.getAttribute?.(k) ?? null, setAttr: (e, k, v) => e.setAttribute(k, v), make: s => document.createTextNode(s), fill: (e, l) => e.replaceChildren(...l),
  swap: (e, old, l) => { const next = old.at(-1).nextSibling; old.forEach(n => n.remove()); for (const n of l) e.insertBefore(n, next); }
};
const MARK = /[\uE000-\uE003]/, clean = s => s.replace(/[\uE000-\uE003]/g, '');
/* Links to pages that exist in this language */
let paths; const own = e => { const h = e.getAttribute('href'); if (!h || e.hasAttribute('hreflang') || /^(#|\?|mailto:|webcal:)/.test(h)) return; const u = new URL(h, location.href), r = u.href.startsWith(root) ? u.href.slice(root.length) : null; if (r == null || r.startsWith(`${code}/`)) return; if (paths.has(r.split(/[?#]/)[0])) e.setAttribute('href', `${root}${code}/${r}`); };
let D, more, fix = {}; const miss = k => globalThis.xrMiss?.(k);
const work = n => {
  if (n.nodeType === 3) { if (!n.data.trim()) return; const p = n.parentElement; if (!p || p.closest('[translate=no],script,style')) { if (MARK.test(n.data)) n.data = clean(n.data); return; } n = p; }
  if (n.nodeType !== 1 || !n.isConnected || n.closest('script,style')) return;
  /* On a phone, the further readings only move into a closed part. They have their translation already, only the number of texts is new. */
  if (n.matches('.fur')) return n.querySelectorAll('summary>span:not(.num)').forEach(work);
  if (!n.closest('[translate=no]')) translate(n, D, live, miss);
  for (const e of [n, ...n.querySelectorAll('*')]) { if (e.localName === 'a') own(e); for (const a of e.attributes) if (MARK.test(a.value)) a.value = clean(a.value); }
  for (const h of n.localName === 'h1' ? [n] : n.querySelectorAll('h1')) h.style.setProperty('--w', wide(h.textContent) || 1);
  const w = document.createTreeWalker(n, 4); while (w.nextNode()) if (MARK.test(w.currentNode.data)) w.currentNode.data = clean(w.currentNode.data);
};
const eye = new MutationObserver(l => {
  /* New text is part of a sentence, so the whole paragraph gets its translation, not each piece */
  const todo = new Set(); for (const r of l) if (r.type !== 'childList' || [...r.addedNodes].some(n => n.nodeType === 3 && n.data.trim())) todo.add(r.target); else r.addedNodes.forEach(n => todo.add(n));
  /* A part inside another new part needs no work of its own */
  for (const n of todo) { let p = n.parentNode; while (p && !todo.has(p)) p = p.parentNode; if (!p) work(n); } eye.takeRecords();
});
export async function begin() {
  const unit = html.dataset.unit, [d, info, ...parts] = await Promise.all([load(code), load('index'), ...(unit ? [load(`${code}-u${unit}`)] : [])]), less = new Set(info.less[code]);
  /* A member of the team sees the own corrections before they are published */
  if (overlay()) fix = drafts()?.files?.['data/translations.json']?.now?.[code] || {};
  D = Object.assign(d, ...parts, fix); paths = new Set(info.pages.filter(p => !less.has(p))); if (['field', 'origins', 'notes'].includes(page)) await all(); setLang(code, D, true);
  eye.observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt', 'label'] });
}
/* A finished English page as a whole */
export const whole = title => { work(document.body); document.title = say(title); };
/* The sentences of the units, the library and the map of the field. The search needs them. */
export const all = () => more ||= load(`${code}-more`).then(d => { Object.assign(D, d, fix); }).catch(() => {});
/* A text in the language of the page, and the plain text of a paragraph with bold words or links */
export const say = s => clean(translate(String(s), D, live, miss)), sayHtml = h => plain(clean(serialize(translate(parse(`<p>${h}</p>`), D))));
