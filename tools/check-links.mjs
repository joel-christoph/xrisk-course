/* Checks every link to another website once and writes the dead ones into data/link-check.json. The readiness list of the team area shows them.
   Many publishers refuse programs with the codes 401, 403, 405 or 429. Such a link counts as alive, because a reader can open it. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { assemble, reading } from '../lib/db.mjs';
import * as Pages from '../lib/pages.mjs';
import * as Info from '../lib/info.mjs';
import { people } from '../lib/people.mjs';
import { origins } from '../lib/field.mjs';
const files = {}; for (const d of ['data', 'data/units', 'data/semesters']) for (const f of readdirSync(d)) if (f.endsWith('.json')) files[`${d}/${f}`] = JSON.parse(readFileSync(`${d}/${f}`, 'utf8'));
const db = assemble(files), urls = new Set(), take = h => { for (const m of String(h).matchAll(/href="(https?:[^"]+)"/g)) urls.add(m[1].replace(/&amp;/g, '&')); };
for (const u of db.units) { u.introduction.forEach(take); u.questions.forEach(q => take(q.text)); for (const r of [...u.required, ...u.further.flatMap(g => g.readings)]) reading(r).links.forEach(l => urls.add(l.url)); }
[...db.course.syllabus.textbooks.readings, ...db.course.syllabus.outro.readings].forEach(r => reading(r).links.forEach(l => urls.add(l.url))); [db.course.officialPage, db.course.moduleDescription, ...db.simulations.map(s => s.url)].forEach(u => urls.add(u));
/* The library, the map of the field, the careers page, the team, the pages with information and the sources of the exercises */
[...db.library, ...db.organisations, ...db.careers].forEach(e => urls.add(e.url)); urls.add(Pages.LIBRARY); for (const page of [people, origins, Info.legal, Info.privacy, Info.accessibility, Pages.syllabus, Pages.apply]) take(page(db, { root: '', now: new Date() }).body);
for (const f of readdirSync('widgets')) take(readFileSync(`widgets/${f}`, 'utf8'));
const old = files['data/link-check.json'] || {}, dead = {}, seen = {}, wait = ms => new Promise(r => setTimeout(r, ms));
const ask = async (u, method) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); try { return (await fetch(u, { method, redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36', Accept: 'text/html,application/pdf,*/*' } })).status; } catch (e) { return e.cause?.code || e.name; } finally { clearTimeout(t); } };
const alive = s => typeof s === 'number' && (s < 400 || [401, 402, 403, 405, 406, 418, 429, 451, 999].includes(s) || s >= 500);
async function check(u) { let s = await ask(u, 'HEAD'); if (!alive(s)) s = await ask(u, 'GET'); for (let i = 0; i < 2 && !alive(s); i++) { await wait(4000); s = await ask(u, 'GET'); } if (!alive(s)) { /* A link counts as dead only after two checks in a row */ const n = (old.seen?.[u] || 0) + 1; seen[u] = n; if (n > 1 || [404, 410].includes(s)) dead[u] = { why: s === 404 || s === 410 ? 'the page does not exist any more' : 'the server does not reply', code: s, since: old.dead?.[u]?.since || new Date().toISOString().slice(0, 10) }; } }
const list = [...urls]; let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < list.length) await check(list[i++]); }));
writeFileSync('data/link-check.json', JSON.stringify({ at: new Date().toISOString().slice(0, 10), checked: list.length, dead, seen }, null, 2) + '\n'); console.log(`${list.length} links, ${Object.keys(dead).length} dead`); for (const [u, x] of Object.entries(dead)) console.log(x.code, u);
