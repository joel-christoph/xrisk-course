/* Self-study: a plan for readers without a place in the course. They choose a route, a pace and the first day.
   The build calls study() once. In the browser, assets/js/study.mjs draws plan() again after each choice. */
import { esc, plural } from './html.mjs';
import { plate } from './plates.mjs';
import { myMap } from './map.mjs';
import { onShelf } from './library.mjs';
import { GROUPS } from './careers.mjs';
import { LANGS, english } from './lang.mjs';
import { share } from './pages.mjs';
import * as S from './semester.mjs';
import * as T from './time.mjs';

const link = (ctx, p, t, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${ctx.root}${p}">${t}</a>`;
/* The first route has the units that all students in Hagen complete. A route on one subject starts with Unit 2, which explains the basic terms. Its other units belong together in the syllabus. */
export const ROUTES = [
  ['core', 'The core of the course', db => S.fixedUnits(db.semester, 'other')],
  ['all', 'The whole course', db => db.units.map(u => u.number)],
  ['technology', 'AI and biology', [2, 10, 11, 12]],
  ['earth', 'Climate, food and infrastructure', [2, 5, 6, 7, 9]],
  ['policy', 'Politics, law and economics', [2, 13, 14, 15]],
  ['numbers', 'Numbers and forecasts', [2, 3, 4, 12]],
  ['people', 'People and societies', [2, 4, 8, 16]]
];
/* Weeks for one unit */
export const PACE = [['1', 'One unit a week'], ['0.5', 'Two units a week'], ['2', 'One unit in two weeks'], ['4', 'One unit in four weeks']];
const routeUnits = (db, id) => { const r = ROUTES.find(x => x[0] === id)?.[2] || []; return typeof r === 'function' ? r(db) : r; };
/* What the reader has chosen. Without a choice, the plan starts today with the core of the course. */
export const choice = (db, st, now) => { const p = st?.self || {}, route = p.route || 'core'; return { route, units: route === 'own' ? p.units || [] : routeUnits(db, route), pace: +p.pace || 1, start: p.start || T.isoDay(now) }; };
/* One entry for each unit. Complete units have no week. If the reader needs more time than planned, the open units start in the week of today, so no unit is ever late. */
export function schedule({ units, pace, start }, done = [], today = start) {
  const gone = Math.max(0, Math.floor(T.daysBetween(start, today) / 7)); let i = Math.max(units.filter(n => done.includes(n)).length, Math.floor(gone / pace));
  return units.map(n => { if (done.includes(n)) return { n, done: true }; const w = Math.floor(i++ * pace), from = T.addDays(start, w * 7); return { n, week: w + 1, from, to: T.addDays(from, 7 * Math.max(1, pace) - 1) }; });
}

/* The choices, the map and the weeks. ctx.live: the page is in a browser. The file from the build has no dates, because nobody knows when it is read. */
export function plan(db, ctx) {
  const st = ctx.state || {}, p = choice(db, st, ctx.now), shares = Object.fromEntries(ctx.core.units.map(u => [u.number, share(u, st)])), l = schedule(p, p.units.filter(n => shares[n] >= 1), T.isoDay(ctx.now)), open = l.filter(x => !x.done), last = open.at(-1), first = open[0]?.n, begun = open.length < l.length || shares[first] > 0;
  const say = !l.length ? 'Choose at least one unit on the map.' : !open.length ? '<b>You have completed all units of your plan.</b>' : `<b>Your plan has ${plural(l.length, 'unit')}.</b>${ctx.live ? ` It ends on ${T.dayYear(T.toDate(last.to))}.` : ''}`;
  return `<section class="row" id="plan"><div><h2>Your plan</h2><form class="form st-f" data-study-form><fieldset class="pick"><legend>Route</legend>${[...ROUTES.map(([id, name]) => [id, name, routeUnits(db, id).length]), ...(p.route === 'own' ? [['own', 'My own choice', p.units.length]] : [])].map(([id, name, n]) => `<label><input type="radio" name="route" id="r-${id}" value="${id}"${id === p.route ? ' checked' : ''}><span>${name}</span> <span class="small">${plural(n, 'unit')}</span></label>`).join('')}</fieldset>
<div class="f2"><div class="field"><label for="st-p">Pace</label><select id="st-p" name="pace">${PACE.map(([v, t]) => `<option value="${v}"${+v === p.pace ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="field"><label for="st-d">First day</label><input type="date" id="st-d" name="start"${ctx.live ? ` value="${p.start}"` : ''} required></div></div></form>${known(ctx).length ? `<p class="small">The reading time comes from the ${known(ctx).length} units with page numbers for all texts, at two and a half minutes per page.</p>` : ''}</div>
<div class="mapbox"><p class="path-say">${say}</p>${myMap(db, { root: ctx.root, mine: p.units, share: shares, pick: true })}<p class="small">Select a unit to add it or to take it away. Filled circles are part of your plan.</p></div></section>
<section class="row" id="weeks"><div class="stack"><h2>Week by week</h2>${open.length ? `<p class="small">If you need more time, the open units get later dates.</p><p class="acts"><button type="button" class="btn line" data-study-ics>Put the plan in my calendar</button></p>` : ''}${st.self ? '<p class="noprint"><button type="button" class="quiet-b" data-study-off>Delete my plan</button></p>' : ''}<p class="small noprint">Your plan stays in this browser. ${link(ctx, 'notes/#backup', 'Take it to another device')}</p></div>
${l.length ? `<ol class="way">${l.map(x => { const u = db.unit(x.n), c = ctx.core.units.find(v => v.number === x.n), n = Object.keys(c.readings).length, d = Math.round(shares[x.n] * 100), here = x.n === first; return `<li${here ? ' class="now"' : ''}><a class="ul-p" href="${ctx.root}units/${x.n}/" tabindex="-1" aria-hidden="true">${plate(x.n, { cls: `disc${x.done ? ' full' : ''}` })}</a><p class="when">${x.done ? '<b>Done</b>' : `<b>Week ${x.week}</b>${ctx.live ? `<span>${T.weekRange(x.from, x.to)}</span>` : ''}`}</p><div><h3><a href="${ctx.root}units/${x.n}/" data-study-unit="${x.n}">Unit ${x.n}, ${esc(u.discipline)}</a></h3><p>${esc(u.question)}</p><p class="small">${c.free === n ? 'All required readings are free.' : `${c.free} of ${n} required readings are free.`}${d && !x.done ? ` ${d}% done.` : ''}</p></div>${here ? link(ctx, `units/${x.n}/`, begun ? 'Continue' : `Open Unit ${x.n}`, 'btn small-b') : ''}</li>`; }).join('')}</ol>` : '<p>No unit</p>'}</section>`;
}

/* ---------- The page ---------- */
const MEETING = [['Before the meeting', 'Everyone reads the introduction and at least two readings of the unit.'], ['15 minutes', 'Each person says what was new or surprising.'], ['45 minutes', 'You discuss the reflection questions.'], ['20 minutes', 'You do the exercise and compare the results.'], ['10 minutes', 'You choose the next unit and the person who leads the next meeting.']];
const course = (db, ctx, e) => `<li><h4${english()}><a href="${esc(e.own.url)}" rel="noopener">${esc(e.own.title)}</a></h4><p class="small"${english()}>${esc(e.own.by)}</p><p>${esc(e.own.text)}</p><p class="nums">${e.own.units.map(n => link(ctx, `units/${n}/`, `Unit ${n}`)).join('')}</p></li>`;
/* How long the required readings of a unit take, from the units that give page numbers for all texts */
const known = ctx => ctx.core.units.map(u => u.time).filter(Boolean);
export function study(db, ctx) {
  const core = ctx.core.units, hours = [Math.min, Math.max].map(f => Math.round(f(...known(ctx)) / 60)), free = core.reduce((s, u) => s + u.free, 0), all = core.reduce((s, u) => s + Object.keys(u.readings).length, 0), l = onShelf(db, 'courses').filter(e => e.own).sort((a, b) => (a.own.units[0] || 99) - (b.own.units[0] || 99)), whole = l.filter(e => e.own.units.includes(2)), o = ctx.core.open;
  return { title: 'Study at your own pace', description: `All ${db.units.length} units are free and open to everyone, without an account. Choose a route, set your pace and put the plan in your calendar.`, body: `
<header class="head"><h1>Study at your own pace</h1><p class="lead">All ${db.units.length} units are open to everyone, anywhere in the world. They are free, you need no account and you can start on any day.</p></header>
<section class="glance st-g" aria-labelledby="facts"><h2 class="vh" id="facts">At a glance</h2><dl>${[['Costs', 'None'], ['Start', 'Any day'], ...(known(ctx).length ? [['Reading per unit', `${hours[0]} to ${hours[1]} hours`]] : []), ['Required readings', `${free} of ${all} free`], ['Languages', `Pages in ${LANGS.length} languages, most readings in English`], ['Certificate', 'No']].map(([k, v]) => `<div${k === 'Languages' ? ' class="long"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
<div data-study>${plan(db, ctx)}</div><p class="vh" role="status" data-study-say></p>
<section class="row" id="group"><div class="stack"><h2>Study in a group</h2><p class="small">A plan for 90 minutes</p></div><div class="stack"><p>Meet once for each unit, online or in one place. Four to eight people are a good number. One of them leads the meeting.</p><ol class="dates">${MEETING.map(([a, b]) => `<li><span class="when">${a}</span><span>${b}</span></li>`).join('')}</ol><p>These ${link(ctx, 'careers/#community', 'networks')} help you to find other people. For a class, there are ${link(ctx, 'syllabus/#teach', 'files for Word and Moodle')}.</p></div></section>
<section class="row" id="limits"><h2>What is not included</h2><div class="stack prose"><p>The lectures, the live sessions, both simulations and the ECTS credits are for students with a place in the course. Do you study at FernUniversität in Hagen? ${link(ctx, 'apply/', 'How to apply')}</p><p>The library has ${link(ctx, 'library/videos/', 'talks')} and ${link(ctx, 'library/podcasts/', 'podcasts')} on the same subjects. They are free.</p><p>Some readings are not free. Ask a library near you for them. Many libraries order texts from other libraries.</p></div></section>
<section class="row" id="courses"><div class="stack"><h2>Other open courses</h2><p class="small">All of them are online and free. Some give a certificate.</p></div><div class="stack"><h3>Global risks as a whole</h3><ul class="dir">${whole.map(e => course(db, ctx, e)).join('')}</ul><h3>Single subjects</h3><ul class="dir">${l.filter(e => !whole.includes(e)).map(e => course(db, ctx, e)).join('')}</ul></div></section>
<section class="row" id="next"><h2>After the units</h2><ul class="dir">${[...GROUPS.filter(([k]) => k !== 'advice').map(([k, t, text]) => [`careers/#${k}`, t, text]), ['field/', 'Map of the field', `${o.organisations} organizations in ${o.cities} cities and ${o.countries} countries.`]].map(([p, t, text]) => `<li><h3>${link(ctx, p, t)}</h3><p>${text}</p></li>`).join('')}</ul></section>` };
}
