/* Builds the site: node build.mjs. The result is in dist/. It needs Node 20 or newer and no other software.
   All data is in data/. The page templates are in lib/. A path in the site is always relative, so the site works at any address. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, cpSync, rmSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { assemble, core } from './lib/db.mjs';
import { openParts } from './lib/open.mjs';
import { page } from './lib/shell.mjs';
import * as Pages from './lib/pages.mjs';
import * as Info from './lib/info.mjs';
import * as Print from './lib/print.mjs';
import * as L from './lib/library.mjs';
import * as F from './lib/field.mjs';
import { careers } from './lib/careers.mjs';
import { forecasts } from './lib/forecasts.mjs';
import { people } from './lib/people.mjs';
import { study, plan } from './lib/study.mjs';
import { words } from './lib/recall.mjs';
import { head as seo, listed, sitemap } from './lib/seo.mjs';
import { ris } from './lib/reading.mjs';
import { ics } from './lib/ics.mjs';
import { syllabusDocx } from './lib/syllabus-docx.mjs';
import { cartridge, backup } from './lib/moodle.mjs';
import { tie } from './lib/html.mjs';
import { LANGS, setLang, mark, menu, tag } from './lib/lang.mjs';
import { parse, serialize, translate, mini } from './lib/i18n.mjs';
import { calendar } from './lib/calendar.mjs';

const P = { ...Pages, ...Info, ...Print };
const OUT = process.env.OUT_DIR || 'dist/', /* On our own server: the days until the accounts of students go away. Otherwise 0. */ SERVER = process.env.XR_SERVER ? Math.max(1, +process.env.DELETE_AFTER_DAYS || 90) : 0, /* The address comes from the settings of GitHub Pages or of our own server. Otherwise it is the one in data/course.json. */ GIVEN = (process.env.SITE_URL || JSON.parse(readFileSync('data/course.json', 'utf8')).address).replace(/\/?$/, '/'), /* GitHub gives the address with http:// as long as "Enforce HTTPS" is off in the settings of the repository. The pages and the calendar always name the address with encryption. */ SITE = SERVER ? GIVEN : GIVEN.replace(/^http:/, 'https:');
const now = process.env.BUILD_TIME ? new Date(process.env.BUILD_TIME) : new Date();
const files = {};
(function read(d) { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? !/^data\/(locked\/lectures|i18n)$/.test(`${d}/${e.name}`) && read(`${d}/${e.name}`) : e.name.endsWith('.json') && (files[`${d}/${e.name}`] = JSON.parse(readFileSync(`${d}/${e.name}`, 'utf8'))); })('data');
/* The syllabus and the files for Moodle name the address at which the site really is */
files['data/course.json'].address = SITE;
const db = assemble(files), small = { ...core(db), open: openParts(db) };
rmSync(OUT, { recursive: true, force: true });
const write = (p, s) => { mkdirSync(OUT + p.split('/').slice(0, -1).join('/'), { recursive: true }); writeFileSync(OUT + p, p.endsWith('.html') ? tie(s) : s); };

/* ---------- Files that go to the browser as they are ---------- */
for (const d of ['assets', 'widgets', 'lib', 'media']) if (existsSync(d)) { mkdirSync(OUT, { recursive: true }); /* On the server, the videos are links to the same files, so a new version needs no space */ if (SERVER && d === 'media') try { execSync(`cp -al media "${OUT}media"`, { stdio: 'ignore' }); continue; } catch {} cpSync(d, OUT + d, { recursive: true }); }
const hash = createHash('sha256'), add = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = `${d}/${e.name}`; e.isDirectory() ? add(f) : /\.(css|mjs|js)$/.test(e.name) && hash.update(readFileSync(f)); } }; ['assets', 'lib', 'widgets'].forEach(add); 
const build = hash.digest('hex').slice(0, 8);
/* A browser keeps each file for ten minutes. During an update, a reader would get old and new programs together and the page would stop. With the version in the address, all programs of a page belong together. */
const versioned = s => s.replace(/(\b(?:from|import)\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+\.mjs)\2/g, `$1$2$3?v=${build}$2`).replace(/(\bimport\s*\(\s*`\.{1,2}\/[^`]+\.mjs)`/g, `$1?v=${build}\``);
for (const d of ['assets/js', 'lib', 'widgets']) for (const f of readdirSync(d)) if (f.endsWith('.mjs')) writeFileSync(`${OUT}${d}/${f}`, versioned(readFileSync(`${d}/${f}`, 'utf8')));
let commit = process.env.GITHUB_SHA || ''; if (!commit) try { commit = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}

/* Encrypted files. Without a password they are of no use. */
cpSync('data/locked', `${OUT}data/locked`, { recursive: true });

/* ---------- Pages ---------- */
const ctx = root => ({ root, now, core: small, state: {}, tz: 'Europe/Berlin', server: SERVER });
const up = path => '../'.repeat(path.split('/').filter(Boolean).length), at = path => ctx(up(path));
const make = (path, name, r, o = {}) => page({ root: up(path), name, build, db, server: SERVER, path, ...r, ...o, body: r.body, seo: seo(db, { name, args: r.args, r, path, site: SITE }) });
const put = (path, name, r, o) => write(`${path}index.html`, make(path, name, r, o).replace('<!--languages-->', ''));
/* The pages for all readers. They exist in every language that has a file in data/i18n/. */
const PUBLIC = db => [['', 'home', c => P.home(db, c)], ...[['today/', 'today'], ['path/', 'path'], ['units/', 'units'], ['calendar/', 'calendar'], ['questions/', 'questions'], ['search/', 'search'], ['glossary/', 'glossary'], ['notes/', 'notes'], ['simulations/', 'simulations'], ['syllabus/', 'syllabus'], ['apply/', 'apply'], ['about/', 'about'], ['help/', 'help'], ['news/', 'news'], ['privacy/', 'privacy'], ['accessibility/', 'accessibility'], ['legal-notice/', 'legal']].map(([path, name]) => [path, name, c => P[name](db, c)]),
  ...db.units.map(u => [`units/${u.number}/`, 'unit', c => P.unit(db, c, u.number)]), ...db.simulations.map(s => [`simulations/${s.id}/`, 'simulation', c => P.simulation(db, c, s.id)]),
  ['library/', 'library', c => L.library(db, c)], ...L.SHELVES.filter(([id]) => L.onShelf(db, id).length).map(([id]) => [`library/${id}/`, 'shelf', c => L.shelf(db, c, id)]),
  ['field/', 'field', c => F.field(db, c)], ['field/readings/', 'origins', c => F.origins(db, c)], ['careers/', 'careers', c => careers(db, c)], ['forecasts/', 'forecasts', c => forecasts(db, c)], ['self-study/', 'study', c => study(db, c)], ['people/', 'people', c => people(db, c)]];
const all = {}, pages = PUBLIC(db); for (const [path, name, f] of pages) all[path] = { name, en: make(path, name, f(at(path))) };
for (const name of ['sample', 'board', 'account', 'evaluation', 'emails']) put(`${name}/`, name, P[name](db, at(`${name}/`)));
/* The state of the website moved into the team area */
write('draft/index.html', '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Team area</title><link rel="icon" href="../assets/icon.svg" type="image/svg+xml"><meta http-equiv="refresh" content="0; url=../team/#state"><p><a href="../team/#state">Team area</a></p></html>');
put('docs/team-guide/', 'teamGuide', P.teamGuide(db, at('docs/team-guide/')));
put('syllabus/print/', 'printSyllabus', P.printSyllabus(db, at('syllabus/print/')));
for (const u of db.units) {
  const p = `units/${u.number}/`; write(`${p}unit-${u.number}-readings.ris`, [...u.required.map(r => ris(r, `Unit ${u.number}, required`)), ...u.further.flatMap(g => g.readings.map(r => ris(r, `Unit ${u.number}, further`)))].join(''));
}
write('syllabus/all-readings.ris', db.units.flatMap(u => [...u.required.map(r => ris(r, `Unit ${u.number}, required`)), ...u.further.flatMap(g => g.readings.map(r => ris(r, `Unit ${u.number}, further`)))]).join(''));
const TEAM = { csp: `connect-src 'self' ${SERVER ? '' : 'https://api.github.com '}https://api.crossref.org; frame-src https://drive.google.com` };
put('team/', 'team', P.teamArea(db, at('team/')), TEAM); put('team/edit/', 'edit', P.editPage(db, at('team/edit/')), TEAM);

/* ---------- The same pages in other languages ---------- */
const lands = [...new Set([...JSON.stringify(files).matchAll(/"country":"([A-Z]{2})"/g)].map(m => m[1]))].sort();
const DICT = Object.fromEntries([...LANGS, ...(process.env.XX ? [['xx', 'xx']] : [])].filter(([c]) => existsSync(`data/i18n/${c}.json`)).map(([c]) => [c, { ...calendar(c, lands), ...JSON.parse(readFileSync(`data/i18n/${c}.json`, 'utf8')), ...(files['data/translations.json']?.[c] || {}) /* corrections of the team */ }])), clean = s => s.replace(/[\uE000-\uE003]/g, '');
/* A sentence without a translation stays English and is marked for screen readers. If more than a few words are missing, the English page is better. */
const doc = { ...mini, english: (e, some) => { if (!some) mini.setAttr(e, 'lang', 'en'), mini.setAttr(e, 'dir', 'ltr'); } }, where = {}, gaps = {}, /* The browser draws the plan for self-study and the cards with the key terms */ drawn = new Set(), size1 = k => k.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
for (const [code, D] of Object.entries(DICT)) {
  setLang(code, D); const x = mark(assemble(structuredClone(files))), cx = { ...core(x), open: small.open }; gaps[code] = new Map();
  if (!drawn.size) translate(parse(plan(x, { root: '', now, core: cx, state: {} }) + words()), D, mini, null, k => drawn.add(k).add(k.replace(/\d+(?:[.,:]\d+)*/g, '#')));
  for (const [path, name, f] of PUBLIC(x)) {
    const root = up(`${code}/${path}`), r = f({ root, now, core: cx, state: {}, tz: 'Europe/Berlin', server: SERVER }); let words = 0, gone = 0; const lost = new Map();
    const miss = (k, alt) => { gone += size1(k); lost.set(alt || k, k); }, seen = k => { words += size1(k); for (const x of [k, k.replace(/\d+(?:[.,:]\d+)*/g, '#')]) (where[x] ||= new Set()).add(path); }, say = t => clean(translate(String(t), D, mini, miss, seen)), tree = translate(parse(page({ root, name, build, db: x, server: SERVER, path, ...r, body: r.body, seo: seo(x, { name, args: r.args, r, path: `${code}/${path}`, site: SITE, say }) })), D, doc, miss, seen);
    if (gone <= words * .06 || process.env.FORCE) all[path][code] = clean(serialize(tree)); lost.forEach((k, alt) => { const e = gaps[code].get(alt) || { key: k, pages: [] }; e.pages.push(path); gaps[code].set(alt, e); });
  }
}
setLang('en', null, false);
/* For new translations: GAPS=file.json writes a list of all sentences without a translation and their pages */
if (process.env.GAPS) writeFileSync(process.env.GAPS, JSON.stringify(Object.fromEntries(Object.entries(gaps).map(([c, m]) => [c, [...m.values()]])), null, 1));
const CODES = LANGS.map(l => l[0]).filter(c => c === 'en' || all[''][c]), folder = c => c === 'en' ? '' : `${c}/`;
const found = []; /* pages that search engines may show */
for (const [path, e] of Object.entries(all)) for (const code of CODES) {
  if (!e[code]) continue; const root = up(folder(code) + path), to = c => CODES.length < 2 || !CODES.includes(c) ? '' : `${root}${folder(c)}${e[c] ? path : ''}` || './', word = code === 'en' ? 'Language' : clean(translate('Language', DICT[code]));
  let h = e[code].replace('<!--languages-->', CODES.length > 1 ? menu(code, to, word) : '').replace('<!--alternate-->', () => [...CODES.filter(c => e[c]).map(c => [tag(c), c]), ['x-default', 'en']].map(([t, c]) => `\n<link rel="alternate" hreflang="${t}" href="${SITE}${folder(c)}${path}">`).join(''));
  /* Links lead to the same language if the page exists there */
  if (code !== 'en') h = h.replace(/<a\b[^>]*>/g, t => / hreflang=/.test(t) ? t : t.replace(/( href=")([^"?#]*)/, (m, a, u) => { if (!u.startsWith(root)) return m; const p = u.slice(root.length); return all[p]?.[code] ? `${a}${root}${code}/${p}` : m; }));
  write(`${folder(code)}${path}index.html`, h); if (listed(db, e.name)) found.push(folder(code) + path);
}
/* The team area shows which texts have no translation yet */
write('i18n/gaps.json', JSON.stringify(Object.fromEntries(Object.entries(gaps).map(([c, m]) => [c, [...m.keys()]]).filter(([, l]) => l.length))));
/* The page for wrong addresses can be shown at any depth, so it needs the full path */
const base = new URL(SITE).pathname; write('404.html', page({ root: base, name: 'missing', build, db, server: SERVER, ...P.missing(db, ctx(base)), seo: seo(db, { name: 'missing', r: P.missing(db, ctx(base)), path: '', site: SITE }) }).replace('<!--languages-->', CODES.length > 1 ? menu('en', c => CODES.includes(c) ? base + folder(c) : '') : ''));
/* The words for the browser: first what the programs add to the pages, then all other sentences for the search */
if (CODES.length > 1) {
  const own = existsSync('data/i18n/browser.json') ? JSON.parse(readFileSync('data/i18n/browser.json', 'utf8')) : {}, unitOf = {}; for (const [part, l] of Object.entries(own)) if (/^(u\d+|more)$/.test(part)) l.forEach(k => { unitOf[k] = unitOf[k.replace(/\d+(?:[.,:]\d+)*/g, '#')] = part; });
  const far = p => /^(units\/\d|library\/.|field\/|careers\/|forecasts\/|people\/|self-study\/)/.test(p), FORM = / \((zero|one|two|few|many|other)\)$/, place = k => { k = k.replace(FORM, ''); if (/^(city|country):/.test(k)) return 'more'; if (drawn.has(k)) return ''; const s = where[k]; if (unitOf[k] && !s) return unitOf[k]; return !s || [...s].some(p => !far(p)) || [...s].filter(p => p.startsWith('units/')).length > 1 ? '' : 'more'; };
  for (const [code, D] of Object.entries(DICT)) { const parts = { '': {}, more: {}, ...Object.fromEntries(db.units.map(u => [`u${u.number}`, {}])) }; for (const k in D) (parts[place(k)] ||= {})[k] = D[k]; for (const [part, l] of Object.entries(own)) for (const e of l) for (const x of [e, e.replace(/\d+(?:[.,:]\d+)*/g, '#')]) for (const k of [x, ...['zero', 'one', 'two', 'few', 'many', 'other'].map(f => `${x} (${f})`)]) if (D[k] != null && place(k)) parts[part][k] = D[k]; for (const p in parts) write(`i18n/${code}${p && `-${p}`}.json`, JSON.stringify(parts[p])); }
  /* One line for a reader whose browser prefers this language: [link, button] */
  const offer = Object.fromEntries(CODES.slice(1).map(c => [c, ['Read this page in English', 'Close'].map((t, i) => i ? clean(translate(t, DICT[c])) : DICT[c]['*'] || LANGS.find(l => l[0] === c)[1])]));
  write('i18n/index.json', JSON.stringify({ codes: CODES, offer, pages: Object.keys(all), less: Object.fromEntries(CODES.filter(c => c !== 'en').map(c => [c, Object.keys(all).filter(p => !all[p][c])]).filter(([, l]) => l.length)) }));
  for (const [c, m] of Object.entries(gaps)) if (m.size) console.log(`${c}: ${m.size} sentences without a translation, ${Object.values(all).filter(e => e[c]).length} of ${pages.length} pages`);
}

write('syllabus/syllabus.docx', await syllabusDocx(db, f => readFileSync(f), existsSync('data/syllabus-pages.json') ? JSON.parse(readFileSync('data/syllabus-pages.json', 'utf8')) : null)); write('docs/xrisk-course.imscc', await cartridge(db, SITE)); write('docs/xrisk-course.mbz', await backup(db, SITE, n => readFileSync(`assets/img/word/${n}.png`)));

/* ---------- Data for the browser, calendar feed ---------- */
write('data/core.json', JSON.stringify({ ...small, links: db.links, files: Object.fromEntries(Object.entries(files).filter(([p]) => /course|team|links|semesters|news|faq|questions|simulations|lectures|zoom/.test(p))) }));
write('data/glossary.json', JSON.stringify(db.glossary));
for (const n of ['organisations', 'origins']) write(`data/${n}.json`, JSON.stringify(db[n]));
write('data/all.json', JSON.stringify(files));
write('data/version.json', JSON.stringify({ commit, build, time: +now }));
write('calendar/course.ics', ics(db, [db.semester], { site: SITE, now })); for (const s of db.semesters) write(`calendar/${s.id}.ics`, ics(db, [s], { site: SITE, now }));
write('site.webmanifest', JSON.stringify({ name: db.course.title, short_name: 'X-Risk course', start_url: './today/', scope: './', display: 'standalone', background_color: '#ffffff', theme_color: '#993333', icons: [{ src: 'assets/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'assets/icon-512.png', sizes: '512x512', type: 'image/png' }] }));
write('.nojekyll', ''); if (found.length) write('sitemap.xml', sitemap(SITE, found));
let n = 0, size = 0; (function sum(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const f = `${d}/${e.name}`; e.isDirectory() ? sum(f) : (n++, size += statSync(f).size); } })(OUT);
console.log(`${n} files, ${(size / 1e6).toFixed(1)} MB, ${db.units.length} units, ${db.glossary.length} terms, ${db.links.filter(l => l.text).length} of ${db.links.length} links with a sentence`);
