/* Every link inside the site has to lead to a file, every #address to a part of the page: node tests/links.mjs (after node build.mjs and node tools/pdf.mjs) */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
const OUT = 'dist', pages = [], bad = []; let n = 0;
(function all(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) { if (e.name !== 'media') all(f); } else if (e.name.endsWith('.html')) pages.push(f); } })(OUT);
/* A page that only leads to its new address needs no title of its own */
for (let i = pages.length; i--;) if (/http-equiv="refresh"/.test(readFileSync(pages[i], 'utf8'))) { const p = pages.splice(i, 1)[0], to = readFileSync(p, 'utf8').match(/url=([^"#]*)/)[1]; if (!existsSync(join(dirname(p), to, 'index.html'))) bad.push(`${p}: ${to}`); }
const html = Object.fromEntries(pages.map(p => [p, readFileSync(p, 'utf8')])), ids = Object.fromEntries(pages.map(p => [p, new Set([...html[p].matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))]));
/* Only the page for wrong addresses has links that begin with the folder of the site */
const base = new URL(html[join(OUT, 'index.html')].match(/rel="canonical" href="([^"]+)"/)[1]).pathname;
for (const p of pages) for (const [, , u] of html[p].matchAll(/\s(href|src)="([^"]*)"/g)) {
  if (/^(https?:|mailto:|data:|webcal:)/.test(u)) continue; n++; const [path, hash] = u.replace(/&amp;/g, '&').split('#'), clean = path.split('?')[0]; let f = clean && p === join(OUT, '404.html') ? join(OUT, clean.startsWith(base) ? clean.slice(base.length) : `outside of ${base}`) : clean ? normalize(join(dirname(p), clean)) : p;
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { bad.push(`${p}: ${u}`); continue; }
  if (hash && f.endsWith('.html') && !/^(t=|setup|changes|sessions|questions|news|semester|people|evaluation|emails|videos|syllabus|start)/.test(hash) && !ids[f].has(hash)) bad.push(`${p}: ${u} (no such part)`);
}
/* Every page has a title, a description and a preview picture that exists */
const titles = {}; for (const p of pages) { const t = (html[p].match(/<title>(.*?)<\/title>/) || [])[1], d = (html[p].match(/name="description" content="([^"]*)"/) || [])[1], i = (html[p].match(/og:image" content="[^"]*?\/(previews\/[^"]+)"/) || [])[1]; if (!t || !d) bad.push(`${p}: no title or no description`); if (titles[t]) bad.push(`${p}: same title as ${titles[t]}`); titles[t] = p; if (i ? !existsSync(join(OUT, i)) : !p.endsWith('404.html')) bad.push(`${p}: no preview picture`); if (d && d.length > 165) bad.push(`${p}: description with ${d.length} characters`); }
/* Double ids confuse screen readers */
for (const p of pages) { const c = {}; for (const m of html[p].matchAll(/\sid="([^"]+)"/g)) c[m[1]] = (c[m[1]] || 0) + 1; for (const [k, x] of Object.entries(c)) if (x > 1) bad.push(`${p}: id "${k}" ${x} times`); }
/* Every reading that an exercise or a drawing cites has to be on the page of its unit. Somebody may have deleted it in the team area. */
for (const f of [...readdirSync('widgets').map(w => join('widgets', w)), join('lib', 'plates.mjs')]) for (const [, id, u] of readFileSync(f, 'utf8').matchAll(/'(u(\d+)-r\d+)'/g)) if (!ids[join(OUT, 'units', u, 'index.html')]?.has(id)) bad.push(`${f}: cites the reading ${id}, which is not on the page of Unit ${u}`);
/* All programs of a page have the same version in the address. If one is missing, a reader gets old and new programs together during an update. */
{ const v = JSON.parse(readFileSync(join(OUT, 'data/version.json'), 'utf8')).build, want = `?v=${v}`; for (const p of pages) for (const [, u] of html[p].matchAll(/<script[^>]* src="([^"]+)"/g)) if (!u.endsWith(want)) bad.push(`${p}: ${u} has no version`);
  for (const d of ['assets/js', 'lib', 'widgets']) for (const f of readdirSync(join(OUT, d)).filter(f => f.endsWith('.mjs'))) for (const [, u] of readFileSync(join(OUT, d, f), 'utf8').matchAll(/\b(?:from|import)\s*\(?\s*['"`](\.{1,2}\/[^;\n]*?\.mjs[^'"`]*)['"`]/g)) if (!u.endsWith(want)) bad.push(`${d}/${f}: ${u} has no version`); else if (!u.includes('${') && !existsSync(join(OUT, d, u.split('?')[0]))) bad.push(`${d}/${f}: ${u} does not exist`); }
console.log(`${pages.length} pages, ${n} links inside the site, ${bad.length} faults`); bad.slice(0, 40).forEach(b => console.log(' ', b)); process.exit(bad.length ? 1 : 0);
