/* Makes the PDF files and the preview pictures from the finished pages with Google Chrome: node tools/pdf.mjs (after node build.mjs).
   If Chrome is missing, the site goes online without PDF files and the buttons for them disappear. */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdtempSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
const run = promisify(execFile), OUT = process.argv[2] || 'dist/', course = JSON.parse(readFileSync('data/course.json', 'utf8')), y = course.syllabus, authors = y.authors.map(a => a.split(', ').reverse().join(' ')).join(', ');
const JOBS = [
  ['syllabus/print/', 'syllabus/syllabus.pdf', { Title: `${course.title}: Course Syllabus, version ${y.version}${course.draft === false ? '' : ', draft'}`, Author: authors, Subject: `Module ${course.module} of the ${course.university}. Licence: ${y.licence.name}`, Keywords: 'global catastrophic risk, existential risk, syllabus, reading list' }],
  ['docs/team-guide/', 'docs/team-guide.pdf', { Title: `Guide for the team: ${course.title}`, Author: authors, Subject: `Module ${course.module} of the ${course.university}`, Keywords: '' }]
];
const TYPE = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
const server = createServer((q, r) => { let p = join(OUT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html'); if (!existsSync(p)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream' }).end(readFileSync(p)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const names = [process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean), failed = [];
const print = async (page, pdf) => { for (const c of names) try { await run(c, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'pdf-'))}`, '--no-pdf-header-footer', '--generate-pdf-document-outline', '--virtual-time-budget=15000', `--print-to-pdf=${join(OUT, pdf)}`, `http://127.0.0.1:${server.address().port}/${page}?print`], { timeout: 120000 }); if (existsSync(join(OUT, pdf)) && statSync(join(OUT, pdf)).size > 5000) return true; } catch {} return false; };

/* The page on which each section starts: Chrome writes a list of all places that a link in the document leads to */
function starts(pdf) {
  const b = readFileSync(join(OUT, pdf)).toString('latin1'), obj = n => { const i = b.search(new RegExp(`(?:^|\\n)${n} 0 obj`)); return b.slice(i, b.indexOf('endobj', i)); }, pages = [];
  (function walk(n) { const o = obj(n), kids = o.match(/\/Kids \[([^\]]*)\]/); kids ? [...kids[1].matchAll(/(\d+) 0 R/g)].forEach(k => walk(k[1])) : pages.push(n); })(b.match(/\/Type \/Catalog\s*\/Pages (\d+) 0 R/)[1]);
  const d = b.match(/\/Dests (\d+) 0 R/); return { count: pages.length, at: d ? Object.fromEntries([...obj(d[1]).matchAll(/\/([\w-]+) \[(\d+) 0 R/g)].map(([, id, p]) => [id, pages.indexOf(p) + 1])) : {} };
}
/* Title, authors and subject of the file. A PDF file can grow at its end: the new entry takes the place of the first one. */
function describe(pdf, info) {
  const f = join(OUT, pdf), b = readFileSync(f), s = b.toString('latin1'), text = t => `<FEFF${[...String(t)].flatMap(c => [...Array(c.length).keys()].map(i => c.charCodeAt(i).toString(16).padStart(4, '0'))).join('').toUpperCase()}>`;
  const t = s.slice(s.lastIndexOf('trailer')), size = t.match(/\/Size (\d+)/)[1], root = t.match(/\/Root (\d+ 0 R)/)[1], id = t.match(/\/Info (\d+) 0 R/)[1], prev = t.match(/startxref\s+(\d+)/)[1], old = s.slice(s.search(new RegExp(`(?:^|\\n)${id} 0 obj`))), date = k => (old.match(new RegExp(`/${k} (\\(D:[^)]*\\))`)) || [])[1];
  const entry = `${id} 0 obj\n<<${Object.entries(info).filter(([, v]) => v).map(([k, v]) => `/${k} ${text(v)}`).join('\n')}\n${['CreationDate', 'ModDate'].map(k => date(k) ? `/${k} ${date(k)}` : '').join('\n')}\n>>\nendobj\n`, at = b.length + 1, xref = at + entry.length;
  writeFileSync(f, Buffer.concat([b, Buffer.from(`\n${entry}xref\n${id} 1\n${String(at).padStart(10, '0')} 00000 n \ntrailer\n<</Size ${size}\n/Root ${root}\n/Info ${id} 0 R\n/Prev ${prev}>>\nstartxref\n${xref}\n%%EOF\n`, 'latin1')]));
}
for (const [page, pdf, info] of JOBS) {
  const html = join(OUT, page, 'index.html'); if (!existsSync(html)) continue;
  if (!await print(page, pdf)) { failed.push(pdf); continue; }
  /* The first file shows on which page each section starts. The numbers then go into the contents, and Chrome prints the page again. */
  const s = readFileSync(html, 'utf8'); if (s.includes('data-page="about"')) { const p = starts(pdf); writeFileSync(html, s.replace(/(data-page="([\w-]+)">)\d*(?=<\/span>)/g, (m, a, id) => a + (p.at[id] || ''))); await print(page, pdf); }
  const n = starts(pdf).count; describe(pdf, info); console.log(`${pdf}: ${n} pages, ${(statSync(join(OUT, pdf)).size / 1024).toFixed(0)} kB`);
}
server.close();
await (await import('./previews.mjs')).previews(OUT).catch(e => console.warn(`No preview pictures: ${e.message}`));
if (failed.length) { console.warn(`No PDF: ${failed.join(', ')}`); (function all(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) { if (!/^(media|assets|data|lib)$/.test(e.name)) all(f); } else if (e.name === 'index.html') { const a = readFileSync(f, 'utf8'), b = failed.reduce((s, p) => s.replace(new RegExp(`<a[^>]*href="[^"]*${p.replace(/[.]/g, '\\.')}"[^>]*>.*?</a>`, 'g'), ''), a); if (a !== b) writeFileSync(f, b); } } })(OUT); }
