/* Team area: corrections of the automatic translations and texts that have no translation yet.
   All of them are in one small file, data/translations.json: { "de": { "English sentence": "Satz" } }. The build puts it on top of the dictionaries in data/i18n/. */
import * as D from './drafts.mjs';
import { json, root } from './data.mjs';
import { esc, plural } from '../../lib/html.mjs';
import { LANGS, dir, tag } from '../../lib/lang.mjs';

const PATH = 'data/translations.json', all = LANGS.filter(l => l[0] !== 'en'), english = c => new Intl.DisplayNames(['en'], { type: 'language' }).of(c), UNITS = Array.from({ length: 16 }, (_, i) => `u${i + 1}`);
/* The signs inside a sentence: links, names, numbers */
const signs = s => (s.match(/<\/?[a-z]\/?>|\{[a-z]\}|#/g) || []).map(x => x.replace(/#\d*/, '#')).sort().join(' ');
const attr = c => `lang="${tag(c)}" dir="${dir(c)}"`;
export async function languages(code, kit) {
  const { main, $, $$ } = kit, own = await D.file(PATH, {}), gaps = await json('i18n/gaps.json').catch(() => ({})), mine = c => Object.keys(own[c] || {}).length, open = c => (gaps[c] || []).filter(k => own[c]?.[k] == null);
  if (!all.some(l => l[0] === code)) {
    main.innerHTML = `<h1>Languages</h1><p>A program has translated the pages into ${all.length} languages. People who speak a language can correct it here. The readings, the lecture videos and the simulations stay in English.</p><ul class="list">${all.map(([c, name]) => `<li style="align-items:center"><div><h4>${english(c)}, <span lang="${tag(c)}">${name}</span></h4><p class="small">${open(c).length ? `<b>${plural(open(c).length, 'text')} without a translation</b>` : 'Complete'}${mine(c) ? `. ${plural(mine(c), 'correction')} of the team` : ''}</p></div><p class="acts"><a class="btn line small-b" href="#languages/${c}">Correct<span class="vh"> ${english(c)}</span></a><a class="btn line small-b" href="${root}${c}/" target="_blank">See the pages<span class="vh"> in ${english(c)}</span></a></p></li>`).join('')}</ul>`;
    return;
  }
  main.innerHTML = '<p role="status">Loading</p>';
  const parts = await Promise.all([code, `${code}-more`, ...UNITS.map(u => `${code}-${u}`)].map(f => json(`i18n/${f}.json`).catch(() => ({})))), auto = Object.assign({}, ...parts), T = { ...auto, ...(own[code] || {}) }, need = open(code), name = english(code);
  for (const k of Object.keys(T)) if (/^(\*|·|, |%|\.|city, country|(cal|country):.*)$/.test(k)) delete T[k];
  let id = 0; const item = (k, v) => `<li class="plain" data-k="${esc(k)}"><div style="width:100%"><p id="l-${++id}">${esc(k.replace(/^city:/, 'City: '))}</p><textarea aria-labelledby="l-${id}" rows="${Math.min(6, 1 + Math.ceil((v || k).length / 70))}" ${attr(code)}>${esc(v || '')}</textarea><p class="err" role="alert"></p></div></li>`;
  main.innerHTML = `<p><a href="#languages">Languages</a></p><h1>${name}</h1><p>The signs in a sentence have a meaning. Keep them: <b>&lt;a&gt;</b> and <b>&lt;/a&gt;</b> stand around a link, <b>{a}</b> is a name or a date, <b>#</b> is a number.</p>
${need.length ? `<h2>${plural(need.length, 'text')} without a translation</h2><ul class="list" data-need>${need.map(k => item(k, '')).join('')}</ul>` : ''}
<h2>Correct a translation</h2>${kit.field('Words from the page', `<input type="search" data-find autocomplete="off">`, `In ${name} or in English`)}<p class="small" role="status" data-n></p><ul class="list" data-found></ul>
<p class="err" role="alert" data-bad></p><p class="acts"><button type="button" class="btn" data-save>Save</button></p>
${mine(code) ? `<h2>Corrections of the team</h2><ul class="list">${Object.entries(own[code]).map(([k, v]) => `<li><div><p>${esc(k)}</p><p ${attr(code)}><b>${esc(v)}</b></p></div><button type="button" class="btn line small-b" data-back="${esc(k)}">Go back to the program’s version</button></li>`).join('')}</ul>` : ''}`;
  const norm = s => s.normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u200c-\u200f\u2060-\u2069]/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[’‘]/g, "'").replace(/<[^>]*>|\{[a-z]\}/g, ' ').replace(/\d+/g, '#').toLowerCase(), index = Object.entries(T).map(([k, v]) => ({ k, v, t: `${norm(k)} ${norm(v)}` })), q = $('[data-find]'), out = $('[data-found]');
  /* A changed text stays on the page while the search shows other sentences */
  const changed = li => $('textarea', li).value.trim() !== (T[li.dataset.k] || '').trim();
  q.addEventListener('input', () => { const w = norm(q.value).split(/[\s.,;:!?]+/).filter(x => x.length > 1), stay = $$('li', out).filter(changed), have = new Set(stay.map(li => li.dataset.k)), hits = w.length ? index.filter(e => w.every(x => e.t.includes(x)) && !have.has(e.k)) : []; $$('li', out).forEach(li => { if (!stay.includes(li)) li.remove(); }); out.insertAdjacentHTML('beforeend', hits.sort((a, b) => a.k.length - b.k.length).slice(0, 12).map(e => item(e.k, e.v)).join('')); $('[data-n]').textContent = w.length ? hits.length > 12 ? `The first 12 of ${hits.length} texts. More words show fewer texts.` : plural(hits.length, 'text') : ''; });
  $('[data-save]').addEventListener('click', async () => {
    const next = { ...(own[code] || {}) }; let n = 0, bad = 0;
    for (const li of $$('[data-need] li,[data-found] li')) { const k = li.dataset.k, v = $('textarea', li).value.replace(/\s+/g, ' ').trim(), err = $('.err', li); err.textContent = ''; if (!v || !changed(li)) continue; if (signs(k) !== signs(v)) { err.textContent = `This sentence needs the same signs as the English one: ${signs(k) || 'none'}.`; if (!bad++) $('textarea', li).focus(); continue; } next[k] = v; n++; }
    if (bad) return; if (!n) { $('[data-bad]').textContent = 'You have not changed anything.'; return; }
    await D.change(PATH, { ...own, [code]: next }, `${name}: ${plural(n, 'translation')}`); kit.saved(n === 1 ? 'The translation' : `${n} translations`); kit.go();
  });
  $$('[data-back]').forEach(b => kit.sure(b, 'Press again to go back', async () => { const next = { ...own[code] }; delete next[b.dataset.back]; const o = { ...own, [code]: next }; if (!Object.keys(next).length) delete o[code]; await D.change(PATH, o, `${name}: correction removed`); kit.saved('The change'); kit.go(); }));
}
