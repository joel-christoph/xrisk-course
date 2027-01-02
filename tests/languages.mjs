/* Finds texts that the programs add to a page and that have no translation. The build reports missing sentences of the finished pages. This test opens the pages, uses their buttons, lists and search fields and collects the rest.
   node tests/languages.mjs [language] [part of an address]     It needs the package playwright: MODULES=/folder/with/node_modules node tests/languages.mjs de     WIDTH=360 shows the texts that only a phone has. */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const PW = createRequire(join(process.env.MODULES || process.cwd(), 'x.js'))('playwright'), code = process.argv[2] || 'de', part = process.argv[3], BASE = new URL(readFileSync('dist/index.html', 'utf8').match(/rel="canonical" href="([^"]+)"/)[1]).pathname, T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((q, r) => { let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(BASE, '')); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const root = `http://127.0.0.1:${server.address().port}${BASE}`;
const info = JSON.parse(readFileSync('dist/i18n/index.json', 'utf8')), less = new Set(info.less[code] || []), pages = info.pages.filter(p => !less.has(p) && (!part || p.includes(part))), found = {};
/* Days before, during and after the course, and three students */
const LAW = { faculty: 'law', chosen: [8], ticks: Object.fromEntries(['u1-intro', 'u1-r1', 'u1-r2', 'u2-intro', 'u6-intro'].map((k, i) => [k, i + 1])), notes: { 'u5-q1': { text: 'A note', at: 20 } }, vnotes: { 3: [{ t: 5, text: 'Video here', at: 7 }] } };
const STATES = [['2027-01-10T12:00:00', null], ['2027-04-20T12:00:00', LAW], ['2027-05-31T19:30:00', LAW], ['2027-06-08T12:00:00', { faculty: 'mathematics-computer-science' }], ['2027-07-20T12:00:00', LAW]], LIVE = /^(|today\/|path\/|calendar\/|questions\/|notes\/|news\/|units\/1\/|units\/12\/)$/;
const b = await PW.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), jobs = pages.flatMap(p => (LIVE.test(p) ? STATES : STATES.slice(0, 1)).map(s => [p, s])); let i = 0;
const use = async pg => {
  /* Fields, lists, then every button that stays on the page. Two rounds, because some buttons appear later. */
  await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } });
  await pg.waitForTimeout(700);
  await pg.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), seen = new Set(), fire = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    window.print = () => {}; window.open = () => null; HTMLAnchorElement.prototype.click = () => {};
    for (let round = 0; round < 3; round++) {
      for (const s of document.querySelectorAll('main select')) if (!seen.has(s)) { seen.add(s); for (const o of [...s.options].slice(0, 6)) { fire(s, o.value); await wait(25); } fire(s, s.options[0].value); }
      for (const f of document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]),main textarea')) if (!seen.has(f)) { seen.add(f); for (const v of f.type === 'range' ? [f.min || 0, f.max || 100] : f.type === 'number' ? ['1', '7'] : f.type === 'search' || f.type === 'text' ? ['zzzz', 'risk'] : ['']) { fire(f, v); await wait(40); } if (f.type === 'search') fire(f, ''); }
      for (const c of [...document.querySelectorAll('main button,main summary,main input[type=radio],main input[type=checkbox],main [role=button]')]) { if (seen.has(c) || !c.isConnected || c.disabled || c.closest('.player')) continue; seen.add(c); c.click(); await wait(30); document.querySelectorAll('dialog[open]').forEach(d => d.close()); }
    }
  });
  await pg.waitForTimeout(400);
};
const work = async () => { while (i < jobs.length) {
  const [p, [day, me]] = jobs[i++], ctx = await b.newContext({ viewport: { width: +(process.env.WIDTH || 1280), height: 900 }, timezoneId: 'America/New_York' }); await ctx.addInitScript(([s]) => { globalThis.xrMiss = k => (globalThis.xrLost ||= new Set()).add(k); try { if (s && !localStorage.getItem('xr-me')) localStorage.setItem('xr-me', JSON.stringify(s)); } catch {} }, [me]);
  const pg = await ctx.newPage(); await pg.clock.setFixedTime(new Date(day)); pg.on('dialog', d => d.accept());
  try { await pg.goto(`${root}${code}/${p}`); await pg.waitForTimeout(600); await use(pg); const l = await pg.evaluate(() => [...(globalThis.xrLost || [])]); for (const k of l) (found[k] ||= new Set()).add(p || 'home'); } catch (e) { console.error(p, e.message.split('\n')[0]); }
  await ctx.close();
} };
await Promise.all(Array.from({ length: +(process.env.JOBS || 6) }, work)); await b.close(); server.close();
const cities = new Set(['organisations', 'origins'].flatMap(n => { const x = JSON.parse(readFileSync(`data/${n}.json`, 'utf8')); return (x.institutions || x).map(e => e.city); }));
/* A finished text that a program moves to another place is no fault: it is a value of the dictionary, or one stands in it */
const D = JSON.parse(readFileSync(`data/i18n/${code}.json`, 'utf8')), flat = s => s.replace(/<[^>]*>|\{[a-z]\}|[\u200e\u200f\u2060-\u2069]/g, '').replace(/\d+(?:[.,:]\d+)*/g, '#').replace(/[\s\u00a0\u202f]+/g, ' ').trim(), done = [...new Set(Object.values(D).map(flat))].filter(Boolean), whole = `\n${done.join('\n')}\n`, long = done.filter(v => v.length > 11);
const l = Object.entries(found).filter(([k]) => { const f = flat(k); return !whole.includes(f) && !long.some(v => f.includes(v)) && !cities.has(k) && !/zzzz|<a>risk|^https?:/.test(k); }); for (const [k, s] of l) console.log(`${JSON.stringify(k)}\t${[...s].slice(0, 4).join(' ')}`);
console.log(`${code}: ${pages.length} pages, ${jobs.length} visits, ${l.length} texts without a translation`); process.exitCode = l.length ? 1 : 0;
