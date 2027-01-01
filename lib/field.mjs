/* The map of the field: which organizations work on global risks, where they are and which disciplines they use. A second page shows where the authors of the readings work.
   Nothing is written twice. The entries come from data/organisations.json and data/origins.json. The build and the browser use the same functions. */
import { esc, plain, plural } from './html.mjs';
import { reading } from './db.mjs';
import { SHORT, LAND } from './map.mjs';
import { VIEWS, W, H, project, regionOf, country, town, place, spread, names4 } from './geo.mjs';
import { L, keep, term as word, tr, width, english } from './lang.mjs';
import { dayYear, toDate } from './time.mjs';

export const KIND = { university: 'University centre', institute: 'Institute or think tank', un: 'Public body', network: 'Network or campaign' };
export const REGIONS = [...Object.entries(VIEWS).filter(([id, v]) => id !== 'world' && v.name).map(([id, v]) => [id, v.name]), ['worldwide', 'Online or in several places']];
export const regionName = id => REGIONS.find(r => r[0] === id)?.[1] || '';
/* Other languages have one text for every number, for example "Organisationen: 5", so they always get the plural of the English text */
const count = (n, one, many = `${one}s`) => plural(n, L.on ? many : one, many);
const by = (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name, 'en');

/* ---------- Data for the map ---------- */
/* What the map needs to know about its entries: organizations with their disciplines, or institutions with the readings of their authors */
export const sets = {
  field: db => ({ list: db.organisations, one: 'organization', many: 'organizations', to: id => `#r-${id}` }),
  origins: db => ({ list: db.origins.institutions || [], one: 'institution', many: 'institutions', to: () => '#countries' })
};
export const chosen = (list, { unit, region, city } = {}) => list.filter(e => (!unit || e.units.includes(+unit)) && (!region || regionOf(e) === region) && (!city || (e.city && placeKey(e) === city)));
const placeKey = e => `${e.city}, ${e.country}`;
export function places(list) {
  const m = new Map(); for (const e of list) if (e.city && e.lat != null) { const k = placeKey(e); if (!m.has(k)) m.set(k, { key: k, name: e.city, country: country(e.country), code: e.country, lat: e.lat, lon: e.lon, region: regionOf(e), items: [] }); m.get(k).items.push(e); }
  return [...m.values()].sort(by);
}

/* ---------- The map by place ---------- */
/* The name of a city and the number of its entries. The drawing runs from left to right, so in Arabic and Persian the number comes first and stands left of the name. */
const lettering = (name, n) => { const s = esc(name), num = dx => `<tspan class="n"${dx}>${n}</tspan>`; return n < 2 ? s : /[\u0590-\u08ff]/.test(s) ? `${num('')}<tspan dx="5">\u2067${s}\u2069</tspan>` : `${s}${num(' dx="5"')}`; };
const land = (root, view) => `<img class="land" src="${root}assets/geo/${view}.svg" alt="" width="1480" height="560">`;
export function byPlace(set, { root, region = '', unit = '', city = '' }) {
  const view = region && VIEWS[region] ? region : 'world', big = view !== 'world', inside = p => { const [x, y] = project(view, p.lon, p.lat); return !big || (x > 8 && x < W - 8 && y > 12 && y < H - 12); }, P = places(chosen(set.list, { unit, region: big ? view : '' })).filter(inside), full = P.length > 45, top = Math.max(...P.map(p => p.items.length), 1), size = n => big ? 4.5 + 9 * Math.sqrt(n / Math.max(top, 6)) : 2.2 + 4 * Math.sqrt(n / Math.max(top, 8));
  const r = P.map(p => size(p.items.length)), raw = P.map(p => project(view, p.lon, p.lat)), at = big ? spread(raw, r) : raw, T = big ? names4(P.map((p, i) => ({ x: at[i][0], y: at[i][1], r: r[i], name: `${town(p.name, p.code)}${p.items.length > 1 ? ` ${p.items.length}` : ''}`, big: p.items.length > 2 })), { lines: !full }) : [];
  const f = x => x.toFixed(1), dot = (p, i) => `<g class="c r-${p.region}${p.key === city ? ' on' : ''}" data-city="${esc(p.key)}" data-region="${p.region}">${big ? `<circle class="hit" cx="${f(at[i][0])}" cy="${f(at[i][1])}" r="${f(Math.max(13, r[i] + 5))}"/>` : ''}${T[i]?.line ? `<path d="M${f(T[i].line[0])} ${f(T[i].line[1])}L${f(T[i].line[2])} ${f(T[i].line[3])}"/>` : ''}<circle cx="${f(at[i][0])}" cy="${f(at[i][1])}" r="${f(r[i])}"/>${T[i] ? `<text x="${f(T[i].x)}" y="${f(T[i].y)}" text-anchor="${T[i].a}">${lettering(town(p.name, p.code), p.items.length)}</text>` : ''}</g>`;
  const label = ([id, name]) => { const v = VIEWS[id]; if (!v?.label) return ''; const n = chosen(set.list, { unit, region: id }).length, [x, y] = project('world', v.label[0], v.label[1]); return `<a class="reg ${v.label[2]}${n ? '' : ' none'}" href="${set.to(id)}" data-set="region=${id}" data-region="${id}" style="--x:${(x / W * 100).toFixed(2)}%;--y:${(y / H * 100).toFixed(2)}%"><b>${n}</b> <span>${name}</span></a>`; };
  return `<div class="layer" data-view="${view}">${land(root, view)}<svg class="pts${big ? ' big' : ''}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${P.map(dot).reverse().join('')}</svg>${big ? '' : REGIONS.map(label).join('')}</div>`;
}

/* ---------- The map by discipline: one point for each organization, next to each of its disciplines ---------- */
const STAR = LAND.map(([x, y]) => [x * W / 1200, 26 + y * .83]), RING = 17;
/* Points on rings around the number: the size of a group shows the number of its points */
const rings = n => { const out = []; for (let r = RING + 8; n > 0; r += 7.5) { const room = Math.floor(2 * Math.PI * r / 8.6), k = n <= room + 4 ? n : room; for (let i = 0; i < k; i++) { const a = (i + (out.length % 2) * .5) / k * 2 * Math.PI - Math.PI / 2; out.push([Math.cos(a) * r, Math.sin(a) * r]); } n -= k; } return out; };
const size = P => P.length ? Math.hypot(...P.at(-1)) : RING;
/* A long name gets several lines */
const lines = s => width(s) <= 97 ? [s] : s.split(' ').reduce((l, w) => { const t = `${l.at(-1)} ${w}`.trim(); if (width(t) <= 124) l[l.length - 1] = t; else l.push(w); return l; }, ['']).filter(Boolean);
export const pairs = list => { const m = new Map(); for (const e of list) for (const a of e.units) for (const b of e.units) if (a < b) m.set(`${a}-${b}`, (m.get(`${a}-${b}`) || 0) + 1); return m; };
export function byDiscipline(set, { unit = '', org = '' }) {
  const u = +unit, own = org && set.list.find(e => e.id === org), L = [...pairs(set.list)].map(([k, n]) => ({ a: +k.split('-')[0], b: +k.split('-')[1], n })), f = x => x.toFixed(1);
  const show = l => own ? own.units.includes(l.a) && own.units.includes(l.b) : u ? l.a === u || l.b === u : l.n >= 4;
  /* A light bow keeps lines apart that would run on top of each other */
  const line = l => { const [x1, y1] = STAR[l.a - 1], [x2, y2] = STAR[l.b - 1], cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, s = (cx - W / 2) * (y2 - y1) - (cy - H / 2) * (x2 - x1) > 0 ? .11 : -.11; return `<path class="${own || u ? 'on' : ''}" d="M${f(x1)} ${f(y1)}Q${f(cx + (y2 - y1) * s)} ${f(cy - (x2 - x1) * s)} ${f(x2)} ${f(y2)}" style="stroke-width:${(own ? 2.4 : .7 + l.n * .32).toFixed(1)}"/>`; };
  const near = new Set(L.filter(show).flatMap(l => [l.a, l.b]));
  return `<div class="layer" data-view="disciplines"><svg class="pts dis${u || own ? ' lit' : ''}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><g class="lines">${L.filter(show).sort((a, b) => a.n - b.n).map(line).join('')}</g>${STAR.map(([x, y], i) => {
    const n = i + 1, items = chosen(set.list, { unit: n }), at = rings(items.length), far = size(at) + 5, rows = lines(tr(SHORT[n])), up = y > H - 110;
    return `<g class="s${n === u ? ' on' : own ? own.units.includes(n) ? ' on' : '' : u && near.has(n) ? ' near' : ''}" data-unit="${n}"><circle class="hit" cx="${f(x)}" cy="${f(y)}" r="${f(far + 4)}"/>${items.map((e, k) => { const [dx, dy] = at[k]; return `<circle class="o${own && e.id === org ? ' me' : ''}" cx="${f(x + dx)}" cy="${f(y + dy)}" r="2.3"/>`; }).join('')}<circle class="k" cx="${f(x)}" cy="${f(y)}" r="${RING}"/><text class="num" x="${f(x)}" y="${f(y + 6)}" text-anchor="middle">${n}</text>${rows.map((t, k) => `<text x="${f(x)}" y="${f(up ? y - far - 6 - (rows.length - 1 - k) * 18 : y + far + 13 + k * 18)}" text-anchor="middle">${esc(t)}${k === rows.length - 1 ? `<tspan class="n" dx="5">${items.length}</tspan>` : ''}</text>`).join('')}</g>`;
  }).join('')}</svg></div>`;
}

/* ---------- The list next to the map ---------- */
const bar = (set, name, n, max, go, href) => `<li><${href ? `a href="${href}"` : 'button type="button"'} data-set="${esc(go)}"${go.startsWith('region=') ? ` data-region="${go.slice(7)}"` : ''}${n || href ? '' : ' disabled'}><span>${esc(name)}</span><b>${n}</b><i style="--w:${(n / max * 100).toFixed(1)}%"></i></${href ? 'a' : 'button'}></li>`;
const back = (go, name) => `<button type="button" class="quiet-b" data-set="${esc(go)}">Back to ${word(esc(name))}</button>`;
export function panel(db, set, s, root) {
  const all = chosen(set.list, { unit: s.unit }), U = s.unit && db.unit(s.unit), title = (t, small = '') => `<h2 tabindex="-1">${t}</h2>${small ? `<p class="small">${small}</p>` : ''}`, words = n => count(n, set.one, set.many);
  if (s.by === 'discipline') {
    if (s.unit) return `${back('unit=', 'all disciplines')}${title(`${U.number} ${esc(U.discipline)}`, `${words(all.length)}. <span class="mouse">Hover over an entry to see its other disciplines.</span>`)}${rows(db, all.sort((a, b) => a.name.localeCompare(b.name, 'en')), s, root)}`;
    const n = db.units.map(u => [u, chosen(set.list, { unit: u.number }).length]), max = Math.max(...n.map(x => x[1]));
    return `${title('Sixteen disciplines', `<span class="with-map">Each point is one ${set.one}. Lines connect disciplines that at least four ${set.many} combine.</span>`)}<ol class="bars">${n.sort((a, b) => b[1] - a[1]).map(([u, k]) => bar(set, `${u.number} ${u.discipline}`, k, max, `unit=${u.number}`)).join('')}</ol>`;
  }
  const about = U ? ` in ${esc(U.discipline)}` : '';
  if (s.city) { const l = chosen(all, { city: s.city }), p = l[0]; return `${back('city=', regionName(s.region))}${p ? `${title(keep(esc(town(p.city, p.country))), `${keep(country(p.country))}, ${words(l.length)}${about}`)}${rows(db, l, s, root)}` : title('No entry', `No ${set.one} fits this choice.`)}`; }
  if (s.region) {
    const l = chosen(all, { region: s.region }), P = places(l), rest = l.filter(e => !e.city);
    return `${back('region=', 'the world')}${title(regionName(s.region), P.length ? `${words(l.length)}${about} in ${count(P.length, 'city', 'cities')}` : `${words(l.length)}${about}`)}${P.length ? `<ul class="chips small-c">${P.map(p => `<li><button type="button" data-set="${esc(`city=${p.key}`)}" data-hot="${esc(p.key)}" translate="no">${esc(town(p.name, p.code))}${p.items.length > 1 ? ` <b>${p.items.length}</b>` : ''}</button></li>`).join('')}</ul>` : ''}${rest.length ? `${P.length ? '<h3>Without a point on the map</h3>' : ''}${rows(db, rest, s, root)}` : ''}`;
  }
  const n = REGIONS.map(([id, name]) => [id, name, chosen(all, { region: id }).length]).filter(x => x[2] || x[0] !== 'worldwide'), max = Math.max(...n.map(x => x[2]), 1), P = places(all);
  return `${title(U ? esc(U.discipline) : 'All regions', `${words(all.length)} in ${count(P.length, 'city', 'cities')} and ${count(new Set(P.map(p => p.country)).size, 'country', 'countries')}. Each light is a city.`)}<ol class="bars">${n.sort((a, b) => b[2] - a[2]).map(([id, name, k]) => bar(set, name, k, max, `region=${id}`, s.links && set.to(id))).join('')}</ol>`;
}
const rows = (db, l, s, root) => `<ul class="orgs">${l.map(e => `<li data-org="${esc(e.id)}"><a href="${esc(e.url)}" rel="noopener" translate="no">${esc(e.name)}</a>${s.by === 'discipline' && e.city ? `<span class="small" translate="no">${esc(town(e.city, e.country))}</span>` : ''}${e.text ? `<p>${esc(e.text)}</p>${team(db, e.id)}` : ''}${e.readings ? used(db, e, root) : ''}</li>`).join('')}</ul>`;
/* Who of the course team has worked with an organization */
const team = (db, id) => { const l = db.team.flatMap(p => (p.profile?.places || []).filter(x => x.org === id).map(() => p.name)); return l.length ? `<p class="t-l"><b>Course team:</b> ${keep(esc(l.join(', ')))}</p>` : ''; };
/* Which readings the authors of an institution wrote */
const used = (db, e, root) => `<p class="small" translate="no">${e.readings.map(id => { const n = +id.match(/^u(\d+)/)[1], u = db.unit(n), r = [...u.required, ...u.further.flatMap(g => g.readings)].find(x => x.id === id); return `<a href="${root}units/${n}/#${id}">${esc(r ? reading(r).short : id)}</a>`; }).join(', ')}</p>`;

/* The whole tool: map, choices and list. "by" is the start view. */
export const stage = (db, set, { root, head, note, kind }) => { const s = { by: 'place', links: true }; return `<section class="night fmap" data-field="${kind}"><div class="fmap-h">${head}</div><div class="fmap-c">${kind === 'field' ? '<div class="seg" role="group" aria-label="Order of the map"><button type="button" data-by="place" aria-pressed="true">By place</button><button type="button" data-by="discipline" aria-pressed="false">By discipline</button></div>' : ''}<div class="fselect"><label for="fm-u">Discipline</label><select id="fm-u">${['<option value="">All sixteen disciplines</option>', ...db.units.map(u => `<option value="${u.number}">${u.number} ${esc(u.discipline)}</option>`)].join('')}</select></div></div>
<div class="fmap-m"><div class="globe">${byPlace(set, { root })}</div></div><div class="fmap-p"><div data-fpanel>${panel(db, set, s, root)}</div></div><p class="small fmap-n">${note}</p><p class="vh" role="status" data-fsay></p></section>`; };

/* ---------- Pages ---------- */
const share = (l, f) => Math.round(l.filter(f).length / l.length * 100);
export function field(db, ctx) {
  const set = sets.field(db), l = set.list, P = places(l), west = share(l.filter(e => e.city), e => ['europe', 'north-america'].includes(regionOf(e))), n = db.units.map(u => [u.discipline, chosen(l, { unit: u.number }).length]).sort((a, b) => b[1] - a[1]), day = l.map(e => e.checked).sort()[0];
  return { wide: true, title: 'Map of the field', description: `${l.length} organizations that work on global catastrophic and existential risks in ${new Set(P.map(p => p.country)).size} countries: where they are and which disciplines they use.`, body: `
${stage(db, set, { root: ctx.root, kind: 'field', head: `<h1>Map of the field</h1><p class="lead">Who works on global risks, where they are and which of the sixteen disciplines they use.</p>`, note: 'Places: Research Organization Registry (ROR, CC0) and the websites of the organizations. Coastlines: Natural Earth, public domain.' })}
<section class="row" aria-labelledby="fs-h"><h2 id="fs-h">What the map shows</h2><div class="stack prose"><p>${west} percent of the organizations with a fixed place are in Europe and North America. The longest lists belong to ${esc(n[0][0])} (${n[0][1]}), ${esc(n[1][0])} (${n[1][1]}) and ${esc(n[2][0])} (${n[2][1]}). The shortest lists belong to ${esc(n.at(-1)[0])} (${n.at(-1)[1]}) and ${esc(n.at(-2)[0])} (${n.at(-2)[1]}).</p><p>The list is a selection for students of this course. It contains organizations with a public website that work on a subject of the sixteen units. The team does not endorse individual organizations. Websites and places were last checked on ${date(day)}.</p><p>The page <a href="${ctx.root}field/readings/">Where the readings come from</a> shows the same map for the authors of the course texts. <a href="${ctx.root}units/16/">Unit 16</a> asks what this distribution does to the field.</p><p>Is an organization missing or an entry wrong? Please write to <a class="mail" href="mailto:${esc(db.course.email)}?subject=Map%20of%20the%20field">${esc(db.course.email)}</a>.</p></div></section>
<section class="row" aria-labelledby="fl-h" id="list"><h2 id="fl-h">All organizations</h2><form class="filter f4" data-filter><div class="field"><label for="fi-q">Name, city or word</label><input type="search" id="fi-q" name="q" autocomplete="off"></div><div class="field"><label for="fi-u">Discipline</label><select id="fi-u" name="unit"><option value="">All disciplines</option>${db.units.map(u => `<option value="${u.number}">${u.number} ${esc(u.discipline)}</option>`).join('')}</select></div><div class="field"><label for="fi-k">Type</label><select id="fi-k" name="kind"><option value="">All types</option>${Object.entries(KIND).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div><p class="small" role="status" data-count-say></p></form></section>
<div data-list>${REGIONS.map(([id, name]) => { const o = chosen(l, { region: id }).sort((a, b) => (a.city ? 0 : 1) - (b.city ? 0 : 1) || country(a.country).localeCompare(country(b.country), 'en') || (a.city || '').localeCompare(b.city || '', 'en') || a.name.localeCompare(b.name, 'en')); return o.length ? `<section class="row" data-group id="r-${id}"><h3><span>${name}</span><span class="small">${count(o.length, 'organization')}</span></h3><ul class="dir">${o.map(e => entry(db, ctx, e)).join('')}</ul></section>` : ''; }).join('')}</div>` };
}
const date = d => dayYear(toDate(d));
export const entry = (db, ctx, e) => `<li id="o-${esc(e.id)}" data-u="${e.units.join(' ')}" data-k="${e.kind}"><h4${english()}><a href="${esc(e.url)}" rel="noopener">${esc(e.name)}</a></h4><p class="small">${[KIND[e.kind] && word(KIND[e.kind]), e.city && keep(esc(place(e.city, e.country)))].filter(Boolean).join(', ')}</p><p>${esc(e.text)}</p>${team(db, e.id)}<p class="nums"><span class="vh">Disciplines: </span>${e.units.map(n => `<a href="${ctx.root}units/${n}/" title="Unit ${n}, ${esc(db.unit(n).discipline)}">${esc(SHORT[n])}</a>`).join('')}</p></li>`;

export function origins(db, ctx) {
  const set = sets.origins(db), o = db.origins, I = set.list, c = new Map(); for (const e of I) for (const r of e.readings) { if (!c.has(e.country)) c.set(e.country, new Set()); c.get(e.country).add(r); }
  const C = [...c].map(([k, s]) => [country(k), s.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], L.locale)), top = [...I].sort((a, b) => b.readings.length - a.readings.length || a.name.localeCompare(b.name, 'en')).slice(0, 12), pct = n => Math.round(n / o.works * 100), us = c.get('US') || new Set(), gb = c.get('GB') || new Set(), both = new Set([...us, ...gb]).size;
  const table = (rows, a, b) => `<table class="plain-t"><thead><tr><th scope="col">${a}</th><th scope="col">${b}</th></tr></thead><tbody>${rows.map(([t, n]) => `<tr><th scope="row" translate="no">${t}</th><td><span class="hb"><i style="--w:${(n / rows[0][1] * 100).toFixed(1)}%"></i></span>${n}</td></tr>`).join('')}</tbody></table>`;
  return { wide: true, title: 'Where the readings come from', description: `The universities and institutes of the authors of ${o.works} course texts: ${I.length} institutions in ${C.length} countries.`, body: `
${stage(db, set, { root: ctx.root, kind: 'origins', head: `<p class="eyebrow"><a href="${ctx.root}field/">Map of the field</a></p><h1>Where the readings come from</h1><p class="lead">The places where the authors of the course texts worked when they wrote them.</p>`, note: `Institutions as printed on the texts, collected by <a href="https://openalex.org/">OpenAlex</a> (CC0). Coastlines: Natural Earth, public domain.` })}
<section class="row" aria-labelledby="os-h"><h2 id="os-h">What the map shows</h2><div class="stack prose"><p>${pct(both)} percent of these texts have an author in the United States or the United Kingdom. ${C.length} countries appear on the map, but ${C.filter(x => x[1] === 1).length} of them with one text only.</p><p>The map counts ${o.works} of the ${o.readings} texts on the reading lists. Books, films, podcasts and older articles often have no institution in the register. Programs assigned the institutions, so a few of them can be wrong. A text with authors in three countries counts for each of these countries. The data are from ${date(o.checked)}.</p><p><a href="${ctx.root}units/16/">Unit 16</a> asks whose questions and whose knowledge the study of global risks leaves out.</p></div></section>
<section class="row" id="countries" aria-labelledby="oc-h"><h2 id="oc-h">Countries and institutions</h2><div class="cols"><div>${table(C.slice(0, 15), 'Country', 'Texts')}${C.length > 15 ? `<details class="earlier"><summary>The other ${C.length - 15} countries</summary>${table(C.slice(15), 'Country', 'Texts')}</details>` : ''}</div><div>${table(top.map(e => [`<a href="${esc(e.url)}" rel="noopener" translate="no">${esc(e.name)}</a>`, e.readings.length]), 'Institution', 'Texts')}</div></div></section>` };
}
