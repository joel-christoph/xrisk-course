/* The library: every reading, film, podcast and book of the syllabus on its own shelf, and further sources that the team has added.
   Nothing is written twice. The entries come from data/units/ and data/library.json. */
import { esc, plain, plural } from './html.mjs';
import { reading } from './db.mjs';
import { ACCESS, FREE } from './reading.mjs';
import { icon } from './shell.mjs';
import { keep, english } from './lang.mjs';

/* id, name, short text, words for one and for many entries. The last five shelves contain only sources from data/library.json. */
export const SHELVES = [
  ['papers', 'Papers and chapters', 'Journal articles, book chapters and preprints', 'text', 'texts'],
  ['books', 'Books', 'Whole books, with the chapters that the syllabus recommends', 'book', 'books'],
  ['documents', 'Reports and documents', 'Reports of institutions, statements and agreements', 'document', 'documents'],
  ['essays', 'Essays and blog posts', 'Shorter texts for a first look at a subject', 'text', 'texts'],
  ['podcasts', 'Podcasts', 'Long conversations with researchers', 'episode', 'episodes'],
  ['videos', 'Videos and talks', 'Lectures, talks and explanations', 'video', 'videos'],
  ['films', 'Films', 'Films and series about disasters, near misses and warnings', 'film', 'films'],
  ['fiction', 'Novels, stories and plays', 'Fiction that shows how people imagine the end and what follows', 'work', 'works'],
  ['music', 'Songs and poems', 'What musicians and poets made of the subject', 'work', 'works'],
  ['games', 'Games', 'Games about trust, the climate, epidemics and powerful AI', 'game', 'games'],
  ['blogs', 'Blogs and newsletters', 'Sources that publish regularly', 'source', 'sources'],
  ['journals', 'Journals', 'Where new research on global risk appears', 'journal', 'journals'],
  ['tools', 'Data and tools', 'Data sets, maps and forecasting platforms', 'source', 'sources'],
  ['courses', 'Courses', 'Other courses and learning material', 'course', 'courses']
];
export const shelfOf = id => SHELVES.find(s => s[0] === id);
/* Access to an entry of data/library.json: class and word. The first two kinds are free. */
export const OPEN = { free: ['', 'Free access'], public: ['', 'Public domain'], paid: [' commercial', 'By subscription'], buy: [' commercial', 'To buy or rent'] };
/* On these shelves, readers look for the person who made the work. The others are in the order of their titles. */
const MADE = /^(films|fiction|music|games)$/;

/* The reference shows the type of most readings. For the others, the reading has the field "kind". */
export function kindOf(r, theme = '') {
  if (r.kind) return r.kind;
  const x = reading(r), t = plain(r.text), story = /fiction/i.test(theme);
  if (/, film\)/.test(t)) return 'films';
  if (r.media === 'audio' || (!r.media && x.type === 'SOUND')) return 'podcasts';
  if (r.media === 'video' || x.type === 'VIDEO') return story ? 'music' : 'videos';
  if (story) return 'fiction';
  if (/^10\.59350\//.test(x.doi) || x.links.some(l => /substack\.com$|^aeon\.co$/.test(l.host))) return 'essays';
  return x.type === 'BOOK' ? 'books' : 'papers';
}
/* One entry per work. A text that appears in two units is one entry with two units. */
export function entries(db) {
  if (db.shelf) return db.shelf;
  const all = new Map(), add = (r, theme, use) => { const x = reading(r), k = `${(x.authors[0] || '').split(',')[0]} ${x.title}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ').slice(0, 60), e = all.get(k); if (e) { if (!e.use.some(u => u.unit === use.unit)) e.use.push(use); return; } all.set(k, { id: r.id, r, x, kind: kindOf(r, theme), free: FREE.has(x.access), use: [use], sort: (x.short || x.title).replace(/^[“"]/, '') }); };
  for (const u of db.units) { u.required.forEach(r => add(r, '', { unit: u.number, required: true })); u.further.forEach(g => g.readings.forEach(r => add(r, g.theme, { unit: u.number }))); }
  const y = db.course.syllabus; if (y) { y.textbooks.readings.forEach(r => add(r, '', { word: 'Textbook of the course' })); y.outro.readings.forEach(r => add(r, '', { word: 'Closing session' })); }
  const own = db.library.map(s => ({ id: s.id, own: s, kind: s.kind, free: !/^(paid|buy)$/.test(s.access), use: (s.units || []).map(unit => ({ unit })), sort: MADE.test(s.kind) && s.by ? s.by : s.title }));
  return db.shelf = [...all.values(), ...own].sort((a, b) => a.sort.localeCompare(b.sort, 'en', { sensitivity: 'base' }));
}
export const onShelf = (db, id) => entries(db).filter(e => e.kind === id);

/* ---------- Pages ---------- */
/* The picture of a shelf: one spine for each entry. A thick spine is a long text. Free entries are dark. */
export const spine = e => { const p = e.x ? Math.min(400, e.x.pages || e.x.length || 0) : 0, w = p ? 5 + Math.sqrt(p) * .85 : e.kind === 'books' || e.kind === 'fiction' ? 14 : 8, h = 58 + [...e.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) % 42; return `<i${e.free ? '' : ' class="c"'} style="--w:${w.toFixed(1)}px;--h:${(h / 100).toFixed(2)}"></i>`; };
export function library(db, ctx) {
  const all = entries(db).filter(e => shelfOf(e.kind)), free = all.filter(e => e.free).length;
  return { title: 'Library', description: 'All texts, books, films and podcasts of the course, sorted by type.', body: `
<header class="head"><h1>Library</h1><div class="stack"><p class="lead">Everything the course recommends, sorted by type: ${all.length} entries, ${free} of them free to read, watch or hear.</p><form class="sbox" role="search" action="${ctx.root}search/">${icon('search')}<label class="vh" for="lib-q">Search the library and the course</label><input type="search" id="lib-q" name="q" placeholder="Search for a title or an author"></form></div></header>
<p class="key ui"><span><i class="spine"></i>Free</span><span><i class="spine c"></i>Library account or purchase</span><span>Each spine is one entry. Its width shows the length of the text. Choose a spine to see its title.</span></p>
<ol class="case">${SHELVES.map(([id, name, text, one, many]) => { const l = onShelf(db, id); return l.length ? `<li><div><h2><a href="${ctx.root}library/${id}/">${name}</a></h2><p class="small"><b>${plural(l.length, one, many)}</b>. ${text}.</p></div><p class="shelf" aria-hidden="true">${l.map(spine).join('')}</p></li>` : ''; }).join('')}</ol>` };
}
export function shelf(db, ctx, id) {
  const [, name, text, one, many] = shelfOf(id), l = onShelf(db, id), read = l.filter(e => !e.own).length, units = [...new Set(l.flatMap(e => e.use.map(u => u.unit)))].filter(Boolean).sort((a, b) => a - b), free = l.filter(e => e.free).length;
  return { title: name, args: { shelf: id }, description: `${text}. ${plural(l.length, one, many)}.`, body: `
<header class="head"><div><p class="eyebrow"><a href="${ctx.root}library/">Library</a></p><h1>${name}</h1></div><div class="stack"><p class="lead">${text}. ${plural(l.length, one, many)}${free && free < l.length ? `, ${free} of them free` : free ? ', all of them free' : ''}.${read && read < l.length ? ` ${read} of them are in the syllabus.` : ''}</p></div></header>
<div class="desk"><div class="desk-l">${l.length > 8 ? `<form class="filter" data-filter><div class="field"><label for="fi-q">Title, author or word</label><input type="search" id="fi-q" name="q" autocomplete="off"></div>${units.length > 1 ? `<div class="field"><label for="fi-u">Discipline</label><select id="fi-u" name="unit"><option value="">All disciplines</option>${units.map(n => `<option value="${n}">${n} ${esc(db.unit(n).discipline)}</option>`).join('')}</select></div>` : ''}${free && free < l.length ? '<label class="done"><input type="checkbox" name="free" value="1">Only free</label>' : ''}${l.some(e => e.use.some(u => u.required)) ? '<label class="done"><input type="checkbox" name="required" value="1">Only required readings</label>' : ''}<p class="small" role="status" data-count-say></p></form>` : ''}
<nav class="shelves" aria-label="Shelves"><ul>${SHELVES.map(s => [s, onShelf(db, s[0]).length]).filter(([, n]) => n).map(([s, n]) => `<li><a href="${ctx.root}library/${s[0]}/"${s[0] === id ? ' aria-current="page"' : ''}><span>${s[1]}</span> <span class="num">${n}</span></a></li>`).join('')}</ul></nav></div>
<ul class="lib" data-list>${l.map(e => entry(db, ctx, e)).join('')}</ul></div>` };
}
const GO = x => x.links[0]?.url || '';
const used = (db, ctx, e) => e.use.map(u => u.unit ? `<a href="${ctx.root}units/${u.unit}/${e.r ? `#${u.unit === +e.id.match(/^u(\d+)/)?.[1] ? e.id : 'readings'}` : ''}">Unit ${u.unit}, ${esc(db.unit(u.unit).discipline)}</a>` : `<span>${u.word}</span>`).join('');
/* Title first: people look for a title on a shelf. The full reference is on the page of the unit. */
export function entry(db, ctx, e) {
  const data = ` data-u="${e.use.map(u => u.unit || '').join(' ')}"${e.free ? ' data-free' : ''}${e.use.some(u => u.required) ? ' data-req' : ''}`, title = (t, u) => u ? `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>` : esc(t);
  if (e.own) { const s = e.own; return `<li id="${esc(s.id)}"${data}>${s.by ? `<p class="eyebrow"${english()}>${esc(s.by)}</p>` : ''}<h2${english()}>${title(s.title, s.url)}</h2><p>${esc(s.text)}</p><p class="meta"><span class="acc${(OPEN[s.access] || OPEN.free)[0]}">${(OPEN[s.access] || OPEN.free)[1]}</span>${used(db, ctx, e)}</p></li>`; }
  const x = e.x, a = ACCESS[x.access], where = [x.container, x.publisher].filter(Boolean).join(', '), len = x.length ? (x.length >= 60 ? `${Math.floor(x.length / 60)} h ${x.length % 60} min` : `${x.length} min`) : x.pages ? `${plural(x.pages, 'page')}${x.pages <= 150 ? `, about ${x.minutes} minutes` : ''}` : '';
  return `<li id="${esc(e.id)}"${data}><p class="eyebrow"${english()}>${esc(x.short)}</p><h2${english()}>${title(x.title || x.short, GO(x))}</h2>${where ? `<p class="small"${english()}>${esc(where)}</p>` : ''}<p class="meta">${e.use.some(u => u.required) ? '<span class="tag red">Required</span>' : ''}${a ? `<span class="acc ${x.access}">${a[0]}</span>` : ''}${len ? `<span>${len}</span>` : ''}${x.links.slice(1).map(l => `<a href="${esc(l.url)}" rel="noopener"${l.name === 'Free preprint' ? '>Free preprint' : ` translate="no">${esc(l.host)}`}</a>`).join('')}${used(db, ctx, e)}</p></li>`;
}
