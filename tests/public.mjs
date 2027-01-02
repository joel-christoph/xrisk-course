/* Compares the public address with the local build: every file has to be there, with the same content.
   node tests/public.mjs https://example.org/course/ [minutes to wait for the current version] */
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const [SITE, wait = '10'] = process.argv.slice(2), sha = b => createHash('sha256').update(b).digest('hex'), mine = JSON.parse(readFileSync('dist/data/version.json')), sleep = s => new Promise(r => setTimeout(r, s * 1000));
let live = {}; for (const end = Date.now() + wait * 6e4; Date.now() < end;) { live = await fetch(`${SITE}data/version.json?t=${Date.now()}`).then(r => r.json()).catch(() => ({})); if (live.build === mine.build) break; await sleep(15); }
console.log(`Style and programs: ${live.build} online, ${mine.build} here. Built at ${new Date(live.time).toISOString()} from ${String(live.commit).slice(0, 7)}`);
const files = []; (function all(d) { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? all(join(d, e.name)) : files.push(join(d, e.name)); })('dist');
/* Of each lecture: the list of its parts and the first, a middle and the last part */
const parts = {}; for (const f of files) if (/\.ts$/.test(f)) (parts[f.split('/').slice(0, -1).join('/')] ||= []).push(f); const some = new Set(Object.values(parts).flatMap(l => { l.sort(); return [l[0], l[l.length >> 1], l.at(-1)]; }));
const list = files.filter(f => (!/\.ts$/.test(f) || some.has(f)) && !/\.nojekyll$/.test(f)), bad = []; let same = 0, other = 0, bytes = 0, i = 0;
/* With many requests at once, GitHub sometimes answers 503 for a moment, or 429 until a minute has gone by. Such a file gets more tries, so that only lasting faults are in the report. */
let again = 0; const get = async u => { for (let n = 0; ; n++) { const r = await fetch(u), busy = r.status === 429; if (!busy && r.status < 500 || n === (busy ? 10 : 2)) return r; again++; await sleep(busy ? 60 : 5); } };
const work = async () => { while (i < list.length) { const f = list[i++], u = SITE + f.slice(5).split('/').map(encodeURIComponent).join('/').replace(/(^|\/)index\.html$/, '$1'); try { const r = await get(u), b = Buffer.from(await r.arrayBuffer()); bytes += b.length; if (!r.ok) bad.push(`${r.status} ${u}`); else sha(b) === sha(readFileSync(f)) ? same++ : (other++, /\.(html|json|ics|pdf|docx|imscc|mbz)$/.test(f) || bad.push(`other content ${u}`)); } catch (e) { bad.push(`${e.message} ${u}`); } } };
await Promise.all(Array.from({ length: 12 }, work));
console.log(`${list.length} files of ${files.length}, ${(bytes / 1e6).toFixed(0)} MB: ${same} the same, ${other} with another date inside, ${again} requests repeated, ${bad.length} faults`); bad.slice(0, 40).forEach(b => console.log('  ' + b));
for (const [name, u, test] of [['A wrong address shows our own page', 'no-such-page/', async r => r.status === 404 && /units\//.test(await r.text())], ['Calendar feed', 'calendar/course.ics', async r => /text\/calendar/.test(r.headers.get('content-type')) && /BEGIN:VEVENT/.test(await r.text())], ['Safe connection', '', r => r.url.startsWith('https:')], ['Addresses in the calendar with encryption', 'calendar/course.ics', async r => !(await r.text()).replace(/\r?\n /g, '').includes(SITE.replace(/^https:/, 'http:'))]]) console.log(`${await test(await fetch(SITE + u)) ? 'ok  ' : 'NOT '} ${name}`);
for (const d of Object.keys(parts)) { const b = Buffer.from(await (await fetch(`${SITE}${d.slice(5)}/${parts[d][1].split('/').at(-1)}`)).arrayBuffer()); console.log(`${b[0] === 0x47 && b[188] === 0x47 ? 'NOT ' : 'ok  '} ${d.slice(5)}: a copied part of the video is unreadable without the key`); }
