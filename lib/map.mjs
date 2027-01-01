/* The course map: 16 units as connected points. The positions were worked out so that no two of the 25 lines cross. */
import { esc, plural } from './html.mjs';
import { unitsText } from './semester.mjs';
import { L, keep, term, tr } from './lang.mjs';

export const LAND = [[101,258],[903,470],[214,53],[485,22],[508,564],[532,395],[719,364],[763,40],[318,514],[366,302],[512,262],[422,159],[1084,335],[850,284],[732,564],[660,168]];
const PORT = [[54,63],[249,376],[26,139],[22,244],[314,198],[236,215],[190,276],[56,354],[291,143],[313,74],[206,66],[129,122],[196,430],[145,378],[269,310],[144,236]];
/* On wide screens the map stands next to the title. It has the same positions in a taller frame, so the lines still do not cross. */
const TALL = 900 / 620, WIDE = LAND.map(([x, y]) => [x, Math.round(y * TALL)]);
/* Where the name of each unit stands, so that lines do not run behind it: b below its circle, t on top, l left, r right. ">" starts and "<" ends the name at a distance from the centre of the circle, in em. */
const NAMES = ['b', 'r', 't', 't', 'b', 'l', 'b', 't', 'b', 'l', 'b', 'b<.4', 't', 'l', 'b', 't>-1.1'], PNAMES = ['t', 'b>-1.3', 'b>.4', 't>.4', 'b', 't<1.3', 'b', 'b>-1.3', 't<-.4', 't<1.3', 't', 't', 'b<-.4', 'b<1.3', 'b>.4', 'b<-.4'];
const MORE = { 6: '--j:-.3em;', 11: '--w:6em;', 16: '--w:6em;' };
/* Units 5 and 7 have too many lines around them. Their names have the class "cut": the line stops at the name. */
const spot = s => s.match(/^(\w)([<>]?)(.*)$/);
const place = n => { const [a, b] = [['', NAMES], ['p', PNAMES]].map(([p, l]) => { const [, side, way, x] = spot(l[n - 1]); return [`${p || 's'}-${side}`, way ? `--${p}m:${way === '>' ? 1 : -1};--${p}k:${x}em;--${p}a:${way === '>' ? 'left' : 'right'};` : '']; }); return `class="${a[0]} ${b[0]}${n === 5 || n === 7 ? ' cut' : ''}" style="${a[1]}${b[1]}${MORE[n] || ''}`; };
export const SHORT = { 1: 'Philosophy', 2: 'Existential Risk Studies', 3: 'Mathematics', 4: 'Psychology', 5: 'Complex Systems', 6: 'Food Systems', 7: 'Engineering', 8: 'History', 9: 'Climate Science', 10: 'Biology', 11: 'Computer Science', 12: 'Futures Studies', 13: 'Political Science', 14: 'Law', 15: 'Economics', 16: 'Critical Perspectives' };
/* "Linked with Units 2 and 14" */
export const linked = (db, n) => `Linked with ${unitsText(db.linksOf(n).map(l => l.other))}`;
/* Long words may break between their parts, so that they do not touch the next name */
const PARTS = {
  de: /^(Rechts|Politik|Zukunfts|Ernährungs|Ingenieur)(?=[a-zäöü]{4})/, da: /(Ingeniør|Fødevare|Fremtids|Klima|Stats)(?=[a-zæøå]{4})/, nl: /(Klimaat|Toekomst|Voedsel)(?=[a-z]{4})/, sv: /(Ingenjörs|Livsmedels|National|Stats|Klimat|Data|Framtids)(?=[a-zåäö]{4})/,
  et: /(Kompleks|Toidu|Majandus|Arvuti|Kliima|Õigus)(?=[a-zäöõü]{4})/, fi: /(Tietojen|käsittely|Tulevaisuuden|Ruoka|Insinööri|järjes)(?=[a-zäö]{4})/g, hu: /(Élelmiszer|Történet|Éghajlat|Politika|Jog)(?=[a-záéíóöőúüű]{4})/, ga: /(Bith|Ríomh)(?=eolaíocht)/
};
export const short = u => !SHORT[u.number] ? esc(u.discipline) : L.on && PARTS[L.code] ? keep(esc(tr(SHORT[u.number]).replace(PARTS[L.code], '$1\u00ad'))) : term(esc(SHORT[u.number]));
/* Circles and rays behind the map, like the grid of a star chart */
export const sky = () => `<svg class="sky" viewBox="-1000 -1000 2000 2000" aria-hidden="true" focusable="false">${[130, 270, 420, 580, 760, 960].map(r => `<circle r="${r}"/>`).join('')}${Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, p = r => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; return `<path d="M${p(130)}L${p(960)}"/>`; }).join('')}</svg>`;
export function starMap(db, { root, active = 0 } = {}) {
  const svg = (P, w, h, cls) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"><g class="lines">${db.links.map((l, i) => { const [a, b] = l.units; return `<path${l.units.includes(active) ? ' class="on"' : ''} data-l="${a}-${b}" style="--i:${i}" pathLength="1" d="M${P[a - 1]}L${P[b - 1]}"/>`; }).join('')}</g></svg>`;
  return `<div class="stars${active ? ' lit' : ''}">${sky()}${svg(WIDE, 1200, 900, 'land')}${svg(PORT, 360, 484, 'port')}<ol>${db.units.map(u => {
    const n = u.number, d = db.linksOf(n).length, on = n === active ? ' on' : active && db.linksOf(active).some(l => l.other === n) ? ' near' : '';
    return `<li ${place(n)}--x:${(LAND[n - 1][0] / 12).toFixed(2)}%;--y:${(LAND[n - 1][1] / 6.2).toFixed(2)}%;--px:${(PORT[n - 1][0] / 3.6).toFixed(2)}%;--py:${(PORT[n - 1][1] / 4.84).toFixed(2)}%;--d:${d}"><button type="button" class="star${on}" data-unit="${n}" aria-pressed="${n === active}"><b>${n}</b><span>${short(u)}</span></button></li>`;
  }).join('')}</ol></div>`;
}
/* What the map says about a unit: its question and the sentence for each link */
/* One sentence of the syllabus can explain several links. Then it stands there once. */
export const whyList = (db, n, root) => { const m = new Map(); for (const l of db.linksOf(n)) m.has(l.text) ? m.get(l.text).push(l) : m.set(l.text, [l]); return `<ul class="why">${[...m].map(([text, l]) => `<li>${l.map(x => `<a href="${root}units/${x.other}/">${x.other} ${esc(db.unit(x.other).discipline)}</a>`).join(' ')}<q>${esc(text)}</q> <span class="small">Syllabus, Unit ${l[0].in}</span></li>`).join('')}</ul>`; };
export function mapPanel(db, n, { root }) {
  const u = db.unit(n), L = db.linksOf(n);
  return `<div class="panel" data-panel="${n}"><div class="panel-h"><p class="eyebrow">Unit ${n}, ${esc(u.discipline)}</p><h2>${esc(u.question)}</h2><p class="acts"><a class="btn" href="${root}units/${n}/">Open Unit ${n}</a><button type="button" class="btn line" data-clear>Close</button></p></div><div class="why-b"><h3>Linked with ${plural(L.length, 'unit')}</h3>${whyList(db, n, root)}</div></div>`;
}
/* The first screen of the home page and of the page of the units: text on the left, map on the right. A unit that the reader chooses takes the place of the text. */
export const stage = (db, ctx, { head, text, foot = '' }) => `<section class="night hero" data-map><div class="hero-t">${head}</div><div class="hero-l">${text}</div><div class="hero-m">${starMap(db, ctx)}<p class="hint">Choose a unit to see why it is linked with others. <a href="${ctx.root}units/#list">All links as a list</a></p></div>${foot}<div class="hero-p" data-panel-here></div><p class="vh" role="status" data-map-say></p></section>`;
/* The same map on white paper for one student: units of the path, units outside the path, progress. With "pick", a click adds or removes a unit. Without it, a click opens the unit. */
export function myMap(db, { root, fixed = [], mine = [], share = {}, pick = false }) {
  const inPath = n => mine.includes(n), svg = (P, w, h, cls) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><g class="lines">${db.links.map(l => { const [a, b] = l.units; return `<path${inPath(a) && inPath(b) ? ' class="in"' : ''} d="M${P[a - 1]}L${P[b - 1]}"/>`; }).join('')}</g></svg>`;
  return `<div class="stars my">${svg(LAND, 1200, 620, 'land')}${svg(PORT, 360, 484, 'port')}<ol>${db.units.map(u => {
    const n = u.number, f = fixed.includes(n), p = Math.round((share[n] || 0) * 100), cls = `star${inPath(n) ? ' in' : ''}${p >= 100 ? ' full' : p ? ' begun' : ''}`, words = [f ? 'fixed' : inPath(n) ? pick ? 'your choice' : 'part of your path' : '', p ? `${p}% done` : ''].filter(Boolean).map(t => `, <span>${t}</span>`).join(''), inner = `<b${p ? ` style="--p:${p}"` : ''}>${n}</b><span>${p >= 100 ? '✓ ' : ''}${short(u)}${words ? `<span class="vh">${words}</span>` : ''}</span>`;
    return `<li ${place(n)}--x:${(LAND[n - 1][0] / 12).toFixed(2)}%;--y:${(LAND[n - 1][1] / 6.2).toFixed(2)}%;--px:${(PORT[n - 1][0] / 3.6).toFixed(2)}%;--py:${(PORT[n - 1][1] / 4.84).toFixed(2)}%;--d:2">${pick ? `<button type="button" id="m-${n}" class="${cls}" data-pick="${n}" aria-pressed="${inPath(n)}"${f ? ' disabled' : ''}>${inner}</button>` : `<a class="${cls}" href="${root}units/${n}/">${inner}</a>`}</li>`;
  }).join('')}</ol></div>`;
}
/* A small map for the end of a unit. It shows where the unit is and what it is linked with. */
export function miniMap(db, n) {
  const near = new Set(db.linksOf(n).map(l => l.other));
  return `<div class="mini" aria-hidden="true"><svg viewBox="40 -20 1105 650" focusable="false"><g class="lines">${db.links.map(l => { const [a, b] = l.units; return `<path class="${l.units.includes(n) ? 'on' : ''}" d="M${LAND[a - 1]}L${LAND[b - 1]}"/>`; }).join('')}</g>${db.units.map(u => { const [x, y] = LAND[u.number - 1], me = u.number === n, nb = near.has(u.number); return me || nb ? `<circle class="d ${me ? 'me' : 'near'}" cx="${x}" cy="${y}" r="${me ? 50 : 36}"/><text class="${nb ? 't-near' : ''}" x="${x}" y="${y + 12}"${me ? ' style="font-size:44px" dy="4"' : ''}>${u.number}</text>` : `<circle class="d" cx="${x}" cy="${y}" r="19"/>`; }).join('')}</svg></div>`;
}
/* The page for wrong addresses: the map without names, and one point that no line reaches */
export const lostMap = db => `<svg class="lost-m" viewBox="60 -20 1080 640" aria-hidden="true" focusable="false"><g class="lines">${db.links.map(({ units: [a, b] }) => `<path d="M${LAND[a - 1]}L${LAND[b - 1]}"/>`).join('')}</g>${db.units.map(u => `<circle cx="${LAND[u.number - 1][0]}" cy="${LAND[u.number - 1][1]}" r="${11 + db.linksOf(u.number).length * 1.2}"/>`).join('')}<circle class="lost" cx="985" cy="112" r="21"/></svg>`;
/* The same map as one drawing without buttons: for the cover of the syllabus */
export function coverMap(db) {
  const two = { 2: ['Existential', 'Risk Studies'], 6: ['Food', 'Systems'], 11: ['Computer', 'Science'], 16: ['Critical', 'Perspectives'] }, f = x => +x.toFixed(1), ray = (a, r) => `${f(600 + Math.cos(a) * r)} ${f(450 + Math.sin(a) * r)}`;
  /* The names stand where they stand on the website */
  const name = (n, x, y, r) => { const t = two[n] || [SHORT[n] || db.unit(n).discipline], [, side, way, k] = spot(NAMES[n - 1]), at = side === 'l' || way === '<' ? 'end' : side === 'r' || way === '>' ? 'start' : '', X = side === 'l' ? x - r - 9 : side === 'r' ? x + r + 9 : x + (way ? k * 20.5 : 0), Y = side === 'b' ? y + r + 22 : side === 't' ? y - r - 9 - (t.length - 1) * 23 : y + 7 - (t.length - 1) * 11.5 - (n === 6 ? 6 : 0); return t.map((w, i) => `<text class="nm" x="${f(X)}" y="${f(Y + i * 23)}"${at ? ` style="text-anchor:${at}"` : ''}>${esc(w)}</text>`).join(''); };
  return `<svg class="cover-map" viewBox="0 0 1200 900" role="img" aria-label="Map of the ${db.units.length} units and their links"><g class="sky-l">${[150, 300, 460, 640, 830].map(r => `<circle cx="600" cy="450" r="${r}"/>`).join('')}${Array.from({ length: 24 }, (_, i) => `<path d="M${ray(i * Math.PI / 12, 150)}L${ray(i * Math.PI / 12, 830)}"/>`).join('')}</g><g class="ln">${db.links.map(l => `<path d="M${WIDE[l.units[0] - 1]}L${WIDE[l.units[1] - 1]}"/>`).join('')}</g>${db.units.map(u => {
    const n = u.number, [x, y] = WIDE[n - 1], r = 19 + db.linksOf(n).length * 1.5;
    return `<circle class="dot" cx="${x}" cy="${y}" r="${r}"/><text class="no" x="${x}" y="${y + 6.8}">${n}</text>${name(n, x, y, r)}`;
  }).join('')}</svg>`;
}
