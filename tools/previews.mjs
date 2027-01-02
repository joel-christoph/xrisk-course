/* The pictures that LinkedIn, WhatsApp or an email program shows next to a link: node tools/previews.mjs (after node build.mjs).
   One page with all cards goes through Google Chrome once. This file then cuts the long picture into cards of 1200 x 630 pixels. */
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync, mkdtempSync, copyFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { inflateSync, deflateSync, crc32 } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assemble } from '../lib/db.mjs';
import { esc, plain } from '../lib/html.mjs';
import { plate } from '../lib/plates.mjs';
import { starMap, short } from '../lib/map.mjs';
import { onShelf, SHELVES, spine } from '../lib/library.mjs';
import { byPlace, sets } from '../lib/field.mjs';
import { ROUTES } from '../lib/study.mjs';
import { LANGS } from '../lib/lang.mjs';

const run = promisify(execFile), W = 1200, H = 630;
export async function previews(OUT = 'dist/') {
  const files = {}; (function read(d) { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? d !== 'data/locked' && read(`${d}/${e.name}`) : e.name.endsWith('.json') && (files[`${d}/${e.name}`] = JSON.parse(readFileSync(`${d}/${e.name}`, 'utf8'))); })('data');
  const db = assemble(files), c = db.course, foot = `<p class="f">${esc(c.university)}, module ${esc(c.module)}</p>`;
  const card = (id, cls, text, art) => [id, `<section class="night card ${cls}"><div class="t">${text}${foot}</div><div class="a">${art}</div></section>`];
  const cards = [
    card('home', 'map', `<h1>${esc(c.title)}</h1><p class="lead">A free online course through sixteen disciplines</p>`, starMap(db, { root: '' })),
    card('library', 'shelves', `<h1>Library</h1><p class="lead">${SHELVES.reduce((n, s) => n + onShelf(db, s[0]).length, 0)} texts, books, films and podcasts on global catastrophic and existential risk</p>`, `<div class="shelf">${['papers', 'books', 'fiction', 'podcasts'].flatMap(k => onShelf(db, k)).slice(0, 168).map(spine).join('')}</div>`),
    card('field', 'globe-c', `<h1>Map of the field</h1><p class="lead">${db.organisations.length} organizations that work on global catastrophic and existential risks</p>`, `<div class="globe">${byPlace(sets.field(db), { root: '' })}</div>`),
    card('self-study', 'route', `<h1>Study at your own pace</h1><p class="lead">All ${db.units.length} units are free for everyone<br>Pages in ${LANGS.length} languages, most readings in English</p>`, `<ol>${ROUTES[0][2](db).slice(0, 4).map((n, i) => `<li>${plate(n, { cls: 'disc' })}<span><b>Week ${i + 1}</b>${short(db.unit(n))}</span></li>`).join('')}</ol>`),
    ...db.units.map(u => { const q = plain(u.question); return card(`unit-${String(u.number).padStart(2, '0')}`, q.length > 90 ? 'long' : q.length > 62 ? 'mid' : '', `<p class="eyebrow">Unit ${u.number}, ${esc(u.discipline)}</p><h1>${esc(q)}</h1>`, plate(u.number)); })
  ];
  mkdirSync(join(OUT, 'previews'), { recursive: true }); const html = join(OUT, 'previews.html'), png = join(OUT, 'previews.png');
  writeFileSync(html, `<!doctype html><html lang="en"><meta charset="utf-8"><title>Previews</title><link rel="stylesheet" href="assets/css/site.css"><style>body{display:block;width:${W}px}.card{width:${W}px;height:${H}px;overflow:hidden;display:grid;grid-template-columns:minmax(0,1fr) 27rem;gap:3rem;padding:3.6rem 4rem;align-items:center}.card .t{display:flex;flex-direction:column;height:100%;justify-content:center;position:relative;padding-bottom:2.4rem}.card h1{font-size:4.1rem;line-height:1.08;margin-top:.8rem;max-width:none}.card .eyebrow{font-size:1.75rem}.card .lead{font-size:1.75rem;margin-top:1.4rem}.card .f{position:absolute;bottom:0;font:400 1.45rem/1.3 var(--ui)}.long h1{font-size:2.95rem}.mid h1{font-size:3.35rem}.route{grid-template-columns:minmax(0,1fr) 23rem}.route ol{list-style:none;margin:0;padding:0;display:grid;gap:1.5rem}.route li{position:relative;display:grid;grid-template-columns:7rem minmax(0,1fr);gap:1.6rem;align-items:center;font:400 1.75rem/1.25 var(--ui)}.route li b{display:block;font-weight:600;font-size:1.45rem;color:var(--red)}.route li:not(:last-child)::before{content:"";position:absolute;left:calc(3.5rem - 1.5px);top:50%;height:calc(100% + 1.5rem);border-left:3px solid var(--red)}.route .disc{position:relative;width:7rem;box-shadow:0 0 0 2px var(--line)}.map{grid-template-columns:27rem minmax(0,1fr);gap:1.5rem;padding-right:2rem}.map h1{font-size:3.6rem}.map .stars{--f:17px}.map .star span{display:none}.map .star{font-size:1.2rem}.globe-c{grid-template-columns:22rem minmax(0,1fr);gap:1rem;padding-right:0}.globe-c .reg{display:none}.globe-c .pts circle{stroke:#f3aaa3;stroke-width:1.5}.shelves{grid-template-columns:25rem minmax(0,1fr)}.shelves .shelf{zoom:1.25}.plate:where(:not(.disc)) .m{stroke-width:2.4}.plate:where(:not(.disc)) .hl{stroke-width:3.6}.plate:where(:not(.disc)) .w{stroke-width:6}.plate:where(:not(.disc)) .hl.w{stroke-width:8}</style><body>${cards.map(x => x[1]).join('')}</body></html>`);
  let ok = false; for (const chrome of [process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean)) try { await run(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'pic-'))}`, `--window-size=${W},${H * cards.length}`, '--virtual-time-budget=8000', `--screenshot=${resolve(png)}`, pathToFileURL(resolve(html)).href], { timeout: 120000 }); ok = existsSync(png); if (ok) break; } catch {}
  if (ok) cut(readFileSync(png)).forEach((b, i) => writeFileSync(join(OUT, 'previews', `${cards[i][0]}.png`), b)); else for (const [id] of cards) copyFileSync('assets/icon-512.png', join(OUT, 'previews', `${id}.png`));
  rmSync(html); rmSync(png, { force: true }); console.log(ok ? `${cards.length} preview pictures` : 'No preview pictures: Google Chrome is missing');
}
/* PNG without other software: read all lines, write each card with its own lines */
function cut(b) {
  let p = 8, w = 0, bpp = 0, type = 0; const parts = []; while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); type = d[9]; bpp = type === 6 ? 4 : 3; } if (t === 'IDAT') parts.push(d); p += n + 12; }
  const raw = inflateSync(Buffer.concat(parts)), L = w * bpp, rows = Math.floor(raw.length / (L + 1)), px = Buffer.alloc(rows * L);
  for (let y = 0; y < rows; y++) { const f = raw[y * (L + 1)], o = y * L; for (let x = 0; x < L; x++) { const v = raw[y * (L + 1) + 1 + x], a = x >= bpp ? px[o + x - bpp] : 0, u = y ? px[o + x - L] : 0, c = y && x >= bpp ? px[o + x - L - bpp] : 0; let q = 0; if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1; else if (f === 4) { const s = a + u - c, i = Math.abs(s - a), j = Math.abs(s - u), k = Math.abs(s - c); q = i <= j && i <= k ? a : j <= k ? u : c; } px[o + x] = v + q; } }
  const chunk = (t, d) => { const h = Buffer.alloc(8); h.writeUInt32BE(d.length); h.write(t, 4, 'latin1'); const e = Buffer.alloc(4); e.writeUInt32BE(crc32(Buffer.concat([h.subarray(4), d])) >>> 0); return Buffer.concat([h, d, e]); };
  return Array.from({ length: Math.floor(rows / H) }, (_, i) => { const out = Buffer.alloc(H * (W * 3 + 1)); for (let y = 0; y < H; y++) { const o = y * (W * 3 + 1); out[o] = 2; for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) { const v = px[((i * H + y) * w + x) * bpp + k], u = y ? px[((i * H + y - 1) * w + x) * bpp + k] : 0; out[o + 1 + x * 3 + k] = v - u; } } const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(out, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await previews(process.argv[2]);
