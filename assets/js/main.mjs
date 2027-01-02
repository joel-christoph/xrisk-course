/* Starts every page: menu, colours, ticks, notes, map, key terms. Larger parts (video, search, team area) load only when they are needed. */
import { get, set, read, write, sample, later } from './state.mjs';
import { root, page, json, loadCore, loadAll, overlay, drafts, forget, choose, now, zone } from './data.mjs';
import { tie } from '../../lib/html.mjs';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], html = document.documentElement;
/* The page for missing addresses exists once. It speaks the language of the address, for example /de/… */
const lost = page === 'missing' && location.pathname.slice(new URL(root).pathname.length).match(/^([a-z]{2})\//)?.[1], tongue = lost && lost !== 'en' && $(`.lang a[data-lang="${lost}"]`);
if (tongue) { html.dataset.lang = lost; html.lang = tongue.lang; if (/^(ar|fa|ur)$/.test(lost)) html.dir = 'rtl'; const css = $('link[href*="site.css"]'); css.after(Object.assign(css.cloneNode(), { href: css.href.replace('site.css', 'lang.css') })); }
/* A page in another language first loads its words. If that fails, new parts of the page are in English. */
const I = !html.dataset.lang ? null : await import('./i18n.mjs').then(async m => { await m.begin(); return m; }).catch(() => null);
const rel = html.dataset.root;
if (tongue) I?.whole('Page not found');
/* Short messages. A screen reader reads a new text only if its box was already on the page. */
const says = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'says' })); says.setAttribute('role', 'status');
export const toast = t => { const e = Object.assign(document.createElement('p'), { className: 'toast', textContent: t }); says.replaceChildren(e); setTimeout(() => e.remove(), 4500); };

/* ---------- Frame ---------- */
/* The menu of a unit stays directly below the header, whose height depends on the language and the text size */
{ const head = $('.top'); if (head) new ResizeObserver(() => html.style.setProperty('--head', `${head.offsetHeight}px`)).observe(head); }
const menus = $$('.more,.lang');
document.addEventListener('click', e => menus.forEach(m => { if (m.open && !m.contains(e.target)) m.open = false; }));
/* With the keyboard, an open menu would cover the next links */
menus.forEach(m => m.addEventListener('focusout', e => { if (m.open && e.relatedTarget && !m.contains(e.relatedTarget)) m.open = false; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') menus.filter(m => m.open).forEach(m => { m.open = false; $('summary', m).focus(); }); });
/* Colours and text size. The buttons in the header and the choice in the menu show the same state. */
const keepIn = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }, night = matchMedia('(prefers-color-scheme:dark)'), PCT = { '-1': 90, 0: 100, 1: 112, 2: 125, 3: 140, 4: matchMedia('(max-width:480px)').matches ? 150 : 160 };
function display() {
  const look = html.dataset.look || 'auto', dark = look === 'auto' ? night.matches : look === 'dark', n = +(html.dataset.size || 0);
  $$('input[name=look]').forEach(i => { i.checked = i.value === look; }); $$('[data-dark]').forEach(b => b.setAttribute('aria-pressed', dark));
  $$('button[data-size]').forEach(b => b.setAttribute('aria-disabled', !(n + +b.dataset.size in PCT))); $$('[data-size-now]').forEach(e => { e.textContent = `${PCT[n]}%`; });
}
const setLook = v => { v === 'auto' ? delete html.dataset.look : html.dataset.look = v; keepIn('xr-look', v === 'auto' ? null : v); display(); };
$$('input[name=look]').forEach(i => i.addEventListener('change', () => setLook(i.value)));
$$('[data-dark]').forEach(b => b.addEventListener('click', () => setLook(b.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark')));
$$('button[data-size]').forEach(b => b.addEventListener('click', () => { const n = +(html.dataset.size || 0) + +b.dataset.size; if (!(n in PCT)) return; /* The menu grows with the text. The button stays under the finger. */ const sheet = b.closest('.sheet'), at = b.getBoundingClientRect().top; if (sheet) requestAnimationFrame(() => { sheet.scrollTop += b.getBoundingClientRect().top - at; }); n ? html.dataset.size = n : delete html.dataset.size; keepIn('xr-size', n || null); display(); $$('[data-size-say]').forEach(e => { e.textContent = `Text size ${PCT[n]}%`; }); }));
night.addEventListener('change', display); display();
/* Languages. The menu keeps the place on the page. A reader whose browser prefers another language gets one line with a link, until he or she chooses. No page changes its language by itself. */
$$('.lang a').forEach(a => a.addEventListener('click', () => { keepIn('xr-lang', a.dataset.lang); a.href = a.href.split(/[?#]/)[0] + location.search + location.hash; }));
(async () => {
  let want; try { want = localStorage.getItem('xr-lang'); } catch {} if (!$('.lang') || want === (html.dataset.lang || 'en')) return; const at = c => $(`.lang a[data-lang="${c}"]`); want ||= html.dataset.lang ? '' : navigator.languages?.map(l => l.slice(0, 2).toLowerCase()).find(c => c === 'en' || at(c)); if (!want || want === 'en') return;
  const o = (await json('i18n/index.json')).offer?.[want]; if (!o) return; const p = Object.assign(document.createElement('aside'), { className: 'note-t', innerHTML: `<p><a></a><button type="button"></button></p>` }), [a, b] = p.firstChild.children; p.setAttribute('aria-label', at(want).textContent); p.lang = at(want).lang; if (/^(ar|fa|ur)$/.test(want)) p.dir = 'rtl'; p.setAttribute('translate', 'no');
  a.textContent = o[0]; b.textContent = o[1]; a.href = at(want).href; a.addEventListener('click', () => keepIn('xr-lang', want)); b.addEventListener('click', () => { keepIn('xr-lang', html.dataset.lang || 'en'); p.remove(); }); $('#bar').before(p);
})().catch(() => {});

/* ---------- Render pages that depend on the time, on the student or on unpublished changes ---------- */
/* Pages that have their own file in lib/ */
const FILE = { library: 'library', shelf: 'library', field: 'field', origins: 'field', careers: 'careers', people: 'people', study: 'study', legal: 'info', privacy: 'info', accessibility: 'info', printSyllabus: 'print' };
const LIVE = new Set(['home', 'today', 'path', 'calendar', 'questions', 'news']);
/* Pages with dates that change only for students of the course that still runs */
const OWN = new Set(['units', 'simulations', 'simulation']);
export async function context(extra = {}) {
  const { db, core } = overlay() ? await loadCore() : await loadCore(), z = await zoom(db);
  return { db, ctx: { root: rel, core, now: now(), tz: zone(), own: Intl.DateTimeFormat().resolvedOptions().timeZone, state: get(), zoom: z, sample: sample(), server: +($('meta[name="xr-server"]')?.content || 0), ...extra } };
}
async function zoom(db) { if (!(read('xr-key') || sample()) || !db.files['data/locked/zoom.json']) return null; try { return await (await import('./locked.mjs')).zoomLinks(db.files['data/locked/zoom.json']); } catch { return null; } }
/* The semester of this page. It can change on another page or in another tab. Then this page follows. */
let shown = read('xr-sem'); const follow = () => { if (read('xr-sem') === shown) return; forget(); view.sem = undefined; if (page === 'unit') consultation(); else if (OWN.has(page) || LIVE.has(page) && page !== 'home') render({ keep: true }); };
addEventListener('pageshow', e => { if (e.persisted) follow(); }); addEventListener('storage', e => { if (e.key === 'xr-sem') follow(); });
export async function render(extra = {}) {
  const P = await import(`../../lib/${FILE[page] || 'pages'}.mjs`); let { db, ctx } = await context(extra); if (extra.sem) view.sem = extra.sem;
  /* A semester that somebody chooses in the calendar is the semester of all pages. Then the address does not have to remember it. */
  if (view.sem && choose(db, view.sem)) { view.sem = undefined; history.replaceState(null, '', location.pathname + location.hash); ({ db, ctx } = await context(extra)); } shown = read('xr-sem');
  const full = overlay() || OWN.has(page) ? await loadAll() : db; /* The line “Draft …” follows a change that is not published yet */ const line = overlay() && $('.draft'); if (line) { line.hidden = full.course.draft === false; $('.util').classList.toggle('calm', line.hidden); } ctx.sem = view.sem ? full.semesters.find(s => s.id === view.sem) : undefined;
  let r; const d = html.dataset;
  if (page === 'unit') r = P.unit(full, ctx, +d.unit); else if (page === 'shelf') r = P.shelf(full, ctx, d.shelf); else if (page === 'simulation') r = P.simulation(full, ctx, d.simulation); else if (page === 'legal') r = P.legal(full, ctx); else if (['missing', 'team', 'edit'].includes(page)) return; else r = P[page]?.(full, ctx);
  if (!r) return;
  const main = $('#main'), y = scrollY, f = document.activeElement?.id; main.innerHTML = tie(r.body); init(main); if (extra.keep) { scrollTo(0, y); if (f) document.getElementById(f)?.focus({ preventScroll: true }); }
}
/* Did the last action come from a finger or a mouse? Then the page may go to its result. With the keyboard it stays. */
let touch = false; addEventListener('pointerdown', () => { touch = true; }, true); addEventListener('keydown', () => { touch = false; }, true);
/* The address can choose a semester: calendar/?semester=2026-winter. For a course that is over, the choice stays there. */
const view = page === 'calendar' ? { sem: new URLSearchParams(location.search).get('semester') || undefined } : {};
/* The part of a unit page that depends on today's date */
async function consultation() { const P = await import('../../lib/pages.mjs'), { db, ctx } = await context(), s = $('#consultation'); shown = read('xr-sem'); if (s) { s.innerHTML = tie(P.consultation(db, ctx, db.unit(+html.dataset.unit))); }
  /* The next unit of the own path, if it is not the next number */
  const n = +html.dataset.unit, mine = ctx.state.faculty ? P.pathUnits(db.semester, ctx.state) : ctx.state.self ? (await import('../../lib/study.mjs')).choice(db, ctx.state, ctx.now).units : [], next = mine.includes(n) ? mine.find(x => x > n) : 0, box = $('[data-next-mine]'); if (box && next) box.innerHTML = tie(`<p class="next-mine"><a class="btn" href="${rel}units/${next}/">Next in your path: Unit ${next}</a></p>`); }

/* ---------- Functions with other people: on our own server or in the sample ---------- */
const shared = sample() || Boolean($('meta[name="xr-server"]'));
if (shared) $('.sheet ul:last-of-type').insertAdjacentHTML('beforeend', [['board', 'Open board'], ['account', 'My account'], ['evaluation', 'Evaluation'], ...(sample() ? [['emails', 'Emails']] : [])].map(([p, t]) => `<li><a href="${rel}${p}/"${page === p ? ' aria-current="page"' : ''}>${t}</a></li>`).join(''));
function samplePage(el) {
  const f = $('[data-sample]', el), on = sample(), role = read('xr-sample')?.role; f.hidden = on; $('[data-sample-on]', el).hidden = !on; if (on) { const l = $$('[data-role-list]', el); l.forEach(x => { x.hidden = x.dataset.roleList !== (role || 'student'); }); }
  if (location.hash === '#team') f.elements.role.value = 'team';
  f.addEventListener('submit', e => { e.preventDefault(); write('xr-sample', { role: new FormData(f).get('role'), date: '2027-05-27' }); if (!get().faculty) set(s => { s.faculty = 'law'; s.chosen = [8]; s.ticks = Object.fromEntries(['u1-intro', 'u1-r1', 'u1-r2', 'u1-r3', 'u1-r4', 'u1-r5', 'u1-r6', 'u1-r7', 'u1-reflect', 'u2-intro', 'u2-r1', 'u2-r2', 'u2-r3', 'u2-r4', 'u2-reflect', 'u6-intro', 'u6-r1'].map((k, i) => [k, i + 1])); }); location.reload(); });
  $('[data-sample-reset]', el).addEventListener('click', () => { ['xr-sample-db', 'xr-sample-me', 'xr-sample-drafts', 'xr-sample-site', 'xr-sample-out', 'xr-sample-typed', 'xr-sample-wiz'].forEach(k => write(k, null)); toast('Your changes in the sample are deleted.'); });
}

/* ---------- Everything inside <main> ---------- */
function init(el) {
  ticks(); notes(el);
  $$('[data-map]', el).forEach(map);
  /* Home page: the question of the unit that the reader points at */
  const six = $('[data-six]', el); if (six) { const list = $('.discs', six.closest('.row')), show = e => { const a = e.target.closest('a'); if (!a) return; $('.eyebrow', six).innerHTML = $('.d-n', a).innerHTML; $('.ask-b', six).innerHTML = $('.d-q', a).innerHTML; const go = $('[data-six-try]', el); go.innerHTML = $('.d-t', a).innerHTML; go.href = `${a.href}#try`; $$('a', list).forEach(x => x.classList.toggle('on', x === a)); }; let wait; /* On the way to the button, the mouse crosses other drawings. They count only if it stays there. */ list.addEventListener('pointerover', e => { clearTimeout(wait); wait = setTimeout(show, 90, e); }); list.addEventListener('pointerleave', () => clearTimeout(wait)); list.addEventListener('focusin', show); }
  if ($('[data-player]', el)) import('./player.mjs').then(m => m.start($('[data-player]', el)));
  /* The interactive element loads as soon as the page is quiet */
  $$('[data-widget]', el).forEach(w => { let on = false; const go = () => { if (on) return; on = true; import(`../../widgets/unit-${String(w.dataset.widget).padStart(2, '0')}.mjs`).then(m => m.default(w)).catch(e => { console.error(e); w.insertAdjacentHTML('beforeend', '<p>This element could not be loaded. Please reload the page.</p>'); }); }; 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 400); });
  /* Practice of the key terms */
  $$('[data-recall]', el).forEach(b => { const go = () => import('./recall.mjs').then(m => { m.start(b); b.hidden = false; }).catch(console.error); 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 600); });
  $$('[data-field]', el).forEach(f => import('./field.mjs').then(m => m.start(f)));
  if (page === 'search') import('./search.mjs').then(m => m.start());
  if (page === 'notes') import('./notes.mjs').then(m => m.start());
  if (page === 'team') import('./team.mjs').then(m => m.start());
  if (page === 'edit') import('./edit.mjs').then(m => m.start());
  if (page === 'sample') samplePage(el);
  if (shared) {
    $$('[data-questions]', el).forEach(q => import('./questions.mjs').then(m => m.mount(q))); $$('[data-groups]', el).forEach(q => import('./questions.mjs').then(m => m.groups(q))); $$('[data-poll]', el).forEach(q => import('./questions.mjs').then(m => m.poll(q)));
    $$('[data-only-shared]', el).forEach(x => { x.hidden = false; }); $$('[data-only-static]', el).forEach(x => { x.hidden = true; });
    if (page === 'account') import('./account.mjs').then(m => m.start()); if (page === 'emails') import('./account.mjs').then(m => m.emails()); if (page === 'evaluation') import('./evaluation.mjs').then(m => m.start());
  }
  $$('[data-filter]', el).forEach(f => import('./library.mjs').then(m => m.filter(f, $('[data-list]', el))));
  const shelves = $('.case', el); if (shelves) import('./library.mjs').then(m => m.spines(shelves));
  if ($('.toc', el)) { toc(el); margin(el); }
  /* On a phone, the further readings fill up to eight screens. There, each theme opens after a touch. */
  if (matchMedia('(max-width:760px)').matches) fold($$('#further [data-group]', el));
  const c = $('[data-count]', el); if (c) import('../../lib/pages.mjs').then(P => { const f = () => { if (!c.isConnected) return clearInterval(t); c.innerHTML = P.count(new Date(c.dataset.count) - now()); }, t = setInterval(f, 20000); });
  const s = $('[data-semester]', el); if (s) s.addEventListener('change', () => { history.replaceState(null, '', `?semester=${s.value}`); render({ sem: s.value, keep: true }); });
  const z = $('[data-tz]', el); if (z) z.addEventListener('change', async () => { if (z.value === 'more') { z.innerHTML = Intl.supportedValuesOf('timeZone').map(t => `<option>${t}</option>`).join(''); z.value = zone(); z.focus(); return; } write('xr-zone', z.value); render({ keep: true }).then(() => { const now = $('[data-tz]'); if (now) import('../../lib/lang.mjs').then(({ keep }) => toast(`The calendar shows the time of this zone: ${keep(now.selectedOptions[0].textContent)}`)); }); });
  const tl = $('.tl', el); if (tl) { const m = +$('.tl-in', tl).dataset.from; if (m) tl.scrollLeft = m * tl.scrollWidth - tl.clientWidth * .3; edges(tl); }
  $$('[data-copy]', el).forEach(b => b.addEventListener('click', () => { const t = document.getElementById(b.dataset.copy).textContent.trim(); navigator.clipboard.writeText(t).then(() => toast('The text is copied.'), () => toast('The browser does not allow copying. Please select the text.')); }));
  const feed = $('[data-webcal]', el); if (feed) { const u = new URL(feed.getAttribute('href').replace(/^.*(?=calendar\/)/, ''), root).href; feed.href = u.replace(/^https?:/, 'webcal:'); $('[data-feed]', el).textContent = u; $('[data-copy-feed]', el).addEventListener('click', () => navigator.clipboard.writeText(u).then(() => toast('The address is copied.'), () => toast(u))); }
  /* With unpublished changes or sample data, the file for the calendar is made here */
  const file = overlay() && $('a[download][href$=".ics"]', el); if (file) file.addEventListener('click', async e => { e.preventDefault(); const [{ ics }, full] = await Promise.all([import('../../lib/ics.mjs'), loadAll()]), sem = full.semesters.find(s => file.href.endsWith(`/${s.id}.ics`)); Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics(full, [sem], { site: root, now: now() })], { type: 'text/calendar' })), download: `${sem.id}.ics` }).click(); });
  $$('[data-faculty] input', el).forEach(i => i.addEventListener('change', () => { set(s => { s.faculty = i.value; }); render({ keep: true }).then(() => { const m = $('#mine'); if (touch && m && m.getBoundingClientRect().top > innerHeight * .7) m.scrollIntoView({ block: 'start' }); }); }));
  $$('[data-own-sem]', el).forEach(b => b.addEventListener('click', () => { write('xr-sem', b.dataset.ownSem || null); forget(); render().then(() => { scrollTo(0, 0); const h = $('h1'); h.tabIndex = -1; h.focus({ preventScroll: true }); }); }));
  $$('[data-nofac]', el).forEach(b => b.addEventListener('click', () => { set(s => { delete s.faculty; delete s.chosen; }); render({ keep: true }).then(() => $('[data-faculty] input')?.focus()); }));
  $$('[data-choose]', el).forEach(i => i.addEventListener('change', () => { const n = +i.dataset.choose; set(s => { s.chosen = (s.chosen || []).filter(x => x !== n); if (i.checked) s.chosen.push(n); }); render({ keep: true }); }));
  /* The map on the page My path does the same as the list below it */
  const fc = $('[data-forecasts]', el); if (fc) import('./forecasts.mjs').then(m => { m.start(fc); m.own($('[data-own]', el)); });
  const self = $('[data-study]', el); if (self) import('./study.mjs').then(m => m.start(self, context));
  else $$('[data-pick]', el).forEach(b => b.addEventListener('click', () => { const n = +b.dataset.pick; set(s => { const on = (s.chosen ||= []).includes(n); s.chosen = on ? s.chosen.filter(x => x !== n) : [...s.chosen, n]; }); render({ keep: true }); }));
  $$('[data-print]', el).forEach(b => b.addEventListener('click', () => print()));
}

function fold(lists) {
  if (lists.reduce((n, l) => n + l.children.length, 0) < 7) return;
  for (const l of lists) {
    const h = l.previousElementSibling?.matches('.theme') ? l.previousElementSibling : null, n = l.children.length, d = document.createElement('details'), s = document.createElement('summary'); if (!h && n < 2) continue;
    d.className = 'fur'; (h || l).before(d); if (h) s.append(h, ' ', Object.assign(document.createElement('span'), { className: 'num', textContent: n })); else s.innerHTML = `<span>${n} texts</span>`; d.append(s, l);
  }
}

/* ---------- Links to a part of the page ---------- */
/* Some parts load late and move the page. Until the reader scrolls or types, the page stays at the part that was asked for. */
let release;
function stay(id, jump) {
  release?.(); if (!id || !document.getElementById(id)) return; let first = !jump;
  const o = new ResizeObserver(() => { if (first) { first = false; return; } requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })); }), keys = ['wheel', 'touchmove', 'keydown', 'pointerdown'], end = () => { o.disconnect(); keys.forEach(k => removeEventListener(k, end, true)); clearTimeout(timer); release = null; }, timer = setTimeout(end, 6000);
  o.observe($('#main')); if ($('#bar')) o.observe($('#bar')); keys.forEach(k => addEventListener(k, end, { passive: true, capture: true })); release = end;
}
const part = h => { const id = decodeURIComponent(h.slice(1)); return /^(t=|login=)/.test(id) ? '' : id; };
if (location.hash.length > 1 && !['team', 'edit', 'account'].includes(page)) { stay(part(location.hash), true); reveal(); }
addEventListener('hashchange', () => { if (!['team', 'edit', 'account'].includes(page)) { stay(part(location.hash)); reveal(); } });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) stay(part(a.hash)); });
/* A link to an entry with a closed list opens the list */
function reveal() { const t = part(location.hash) && document.getElementById(part(location.hash)); if (t && t.tagName === 'LI') t.querySelector('details')?.setAttribute('open', ''); }

/* ---------- Ticks ---------- */
function ticks() {
  const t = get().ticks || {};
  $$('[data-tick]').forEach(i => { i.checked = Boolean(t[i.dataset.tick]); });
  $$('[data-unit-done]').forEach(i => { const all = $$('[data-tick]').map(x => x.checked); i.checked = all.length > 0 && all.every(Boolean); i.indeterminate = !i.checked && all.some(Boolean); });
  $$('[data-toc]').forEach(a => { const box = document.getElementById(a.dataset.toc), l = box ? $$('[data-tick]', box) : []; a.classList.toggle('ok', l.length > 0 && l.every(x => x.checked)); });
  if ($('[data-progress], .star')) loadCore().then(({ core }) => core.units.forEach(u => { const d = u.parts.filter(p => t[p]).length; $(`.star[data-unit="${u.number}"]`)?.classList.toggle('is-done', d === u.parts.length); const p = $(`[data-progress="${u.number}"]`); if (p) { $('.prog', p)?.remove(); if (d) p.insertAdjacentHTML('beforeend', `<span class="prog">. ${Math.round(d / u.parts.length * 100)}% done</span>`); } }));
}
document.addEventListener('change', e => {
  const i = e.target;
  if (i.dataset?.tick) set(s => { s.ticks ||= {}; i.checked ? s.ticks[i.dataset.tick] = Date.now() : delete s.ticks[i.dataset.tick]; });
  /* "Unit complete" remembers which parts were ticked before, so that a wrong touch deletes nothing */
  if (i.dataset?.unitDone) set(s => { const n = i.dataset.unitDone, all = $$('[data-tick]').map(x => x.dataset.tick), t = s.ticks ||= {}, w = s.whole ||= {}; if (i.checked) { w[n] = all.filter(k => t[k]); all.forEach(k => { t[k] ||= Date.now(); }); } else { const had = w[n] || []; all.forEach(k => { if (!had.includes(k)) delete t[k]; }); delete w[n]; } });
});
document.addEventListener('xr:state', ticks);

/* ---------- Private notes ---------- */
function notes(el) {
  const n = get().notes || {};
  $$('[data-note]', el).forEach(t => {
    t.value = n[t.dataset.note]?.text || ''; const grow = () => { t.style.height = 'auto'; t.style.height = `${Math.max(t.scrollHeight + 2, 96)}px`; }; if (t.value) grow(); const say = $(`[data-saved="${t.dataset.note}"]`), save = later(() => { const ok = set(s => { s.notes ||= {}; t.value.trim() ? s.notes[t.dataset.note] = { text: t.value, at: Date.now() } : delete s.notes[t.dataset.note]; }); say.textContent = ok ? 'Saved in this browser' : 'This browser does not allow saving. Copy your text before you close the page.'; });
    t.addEventListener('input', () => { grow(); say.textContent = ''; save(); });
  });
}

/* ---------- Course map ---------- */
function map(el) {
  const here = $('[data-panel-here]', el), stars = $('.stars', el), say = $('[data-map-say]', el);
  /* The lines appear once, one after the other. Then the reader sees that the map is about the links. */
  /* Some browsers block the storage. Then the lines do not appear one by one. */ let seen = 1; try { seen = sessionStorage.getItem('xr-map'); sessionStorage.setItem('xr-map', 1); } catch {} if (!seen) { stars.classList.add('first'); setTimeout(() => stars.classList.remove('first'), 2200); }
  const ends = p => p.dataset.l.split('-').map(Number), mark = n => $$('.star', el).forEach(b => { const k = +b.dataset.unit; b.classList.toggle('on', k === n); b.setAttribute('aria-pressed', k === n); });
  const clear = back => { [stars, el].forEach(x => x.classList.remove('lit')); mark(0); $$('.near', el).forEach(b => b.classList.remove('near')); $$('.lines path', el).forEach(p => { p.classList.remove('on', 'draw'); p.style.strokeDasharray = ''; }); here.innerHTML = ''; bar(0); if (back) $(`.star[data-unit="${back}"]`, el).focus({ preventScroll: true }); };
  const choose = async (n, focus) => {
    const [M, { db }] = await Promise.all([import('../../lib/map.mjs'), loadCore()]), L = db.linksOf(n).map(l => l.other), near = new Set(L);
    stars.classList.remove('first'); [stars, el].forEach(x => x.classList.add('lit')); mark(n);
    $$('.star', el).forEach(b => b.classList.toggle('near', near.has(+b.dataset.unit)));
    $$('.lines path', el).forEach(p => { const [a, b] = ends(p), on = a === n || b === n; p.classList.remove('on', 'draw'); if (on) { p.style.setProperty('--len', a === n ? 1 : -1); p.style.strokeDasharray = 1; void p.getBoundingClientRect(); p.classList.add('on', 'draw'); } else p.style.strokeDasharray = ''; });
    here.innerHTML = M.mapPanel(db, n, { root: rel }); say.textContent = `Unit ${n}, ${db.unit(n).discipline}. ${M.linked(db, n)}`;
    /* On a phone the reasons are below the map. A small bar shows what was chosen, and the map stays on the screen. */
    if (focus) bar($('.panel-h .btn', here).getBoundingClientRect().bottom > innerHeight - ($('.tabs')?.offsetHeight || 0) - 12 ? n : 0, db, M);
  };
  let box, eye;
  const bar = (n, db, M) => {
    box?.remove(); eye?.disconnect(); box = eye = null; if (!n) return; const u = db.unit(n);
    box = Object.assign(document.createElement('div'), { className: 'mapbar', innerHTML: `<p><b>Unit ${n}, ${u.discipline}</b><br><span class="small">${M.linked(db, n)}</span></p><button type="button" class="quiet-b" data-shut aria-label="Close">✕</button><p class="acts"><a class="btn small-b" href="${rel}units/${n}/">Open Unit ${n}</a><button type="button" class="btn line small-b" data-why>Read why</button></p>` });
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', `Unit ${n}`); el.after(box);
    $('[data-shut]', box).addEventListener('click', () => { bar(0); $(`.star[data-unit="${n}"]`, el).focus({ preventScroll: true }); }); $('[data-why]', box).addEventListener('click', () => { bar(0); $('.panel-h', here).scrollIntoView({ block: 'start' }); });
    eye = new IntersectionObserver(x => { for (const i of x) if (i.target === stars ? !i.isIntersecting : i.isIntersecting && i.intersectionRatio > .9) return bar(0); }, { threshold: [0, .92], rootMargin: `0px 0px -${($('.tabs')?.offsetHeight || 0) + box.offsetHeight}px 0px` }); eye.observe($('.panel-h', here)); eye.observe(stars);
    const r = $(`.star[data-unit="${n}"]`, el).getBoundingClientRect(), end = box.getBoundingClientRect().top; if (r.bottom > end - 80) scrollBy({ top: r.top - (70 + end) / 2 });
  };
  el.addEventListener('click', e => { const b = e.target.closest('.star'); if (b) b.classList.contains('on') && !box ? clear() : choose(+b.dataset.unit, true).then(() => { /* The keyboard goes to the answer. "Close" and Escape lead back to the unit. */ if (!e.detail) { const h = $('.panel-h h2', here); h.tabIndex = -1; h.focus(); } }); if (e.target.closest('[data-clear]')) clear(+$('.star.on', el).dataset.unit); });
  /* With a mouse, a star shows its links before the click */
  const hint = n => { $$('.hint-on', el).forEach(x => x.classList.remove('hint-on')); if (n) { const near = new Set([n]); $$('.lines path', el).forEach(p => { const e = ends(p); if (e.includes(n)) { p.classList.add('hint-on'); e.forEach(k => near.add(k)); } }); $$('.star', el).forEach(b => b.classList.toggle('hint-on', near.has(+b.dataset.unit))); } };
  if (matchMedia('(hover:hover)').matches) { stars.addEventListener('pointerover', e => { const b = e.target.closest('.star'); if (b) hint(+b.dataset.unit); }); stars.addEventListener('pointerout', e => { if (e.target.closest('.star')) hint(0); }); }
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && here.contains(e.target)) return clear(+$('.star.on', el).dataset.unit); const b = e.target.closest('.star'), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (b && d) { e.preventDefault(); const n = (+b.dataset.unit - 1 + d + 16) % 16 + 1; $(`.star[data-unit="${n}"]`, el).focus(); choose(n); } });
}

/* ---------- Parts of a unit: mark the one that is on the screen ---------- */
/* A strip that goes on beyond the edge fades there */
export const edges = e => { if (!e) return; const rtl = getComputedStyle(e).direction === 'rtl', f = () => { const s = Math.abs(e.scrollLeft), past = s > 4, more = s + e.clientWidth < e.scrollWidth - 4; e.classList.toggle('more-l', rtl ? more : past); e.classList.toggle('more-r', rtl ? past : more); }; e.addEventListener('scroll', f, { passive: true }); new ResizeObserver(f).observe(e); f(); };
function toc(el) {
  edges($('.toc ol', el));
  /* The name of the part that is on the screen moves into the row. Safari sometimes stops on the way, so a second look follows. */
  let late; const bring = (a, how) => { const ol = a.parentElement.parentElement, r = a.parentElement.getBoundingClientRect(), q = ol.getBoundingClientRect(); ol.scrollTo({ left: ol.scrollLeft + (getComputedStyle(ol).direction === 'rtl' ? r.right - q.right + 46 : r.left - q.left - 46), behavior: how }); }, hidden = a => { const r = a.getBoundingClientRect(), q = a.parentElement.parentElement.getBoundingClientRect(); return r.left < q.left - 1 || r.right > q.right + 1; };
  const links = $$('[data-toc]', el), mark = id => links.forEach(a => { const on = a.dataset.toc === id; if (on !== a.hasAttribute('aria-current')) { on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); if (on && innerWidth <= 940) { bring(a, matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'); clearTimeout(late); late = setTimeout(() => { if (hidden(a)) bring(a, 'instant'); }, 900); } } });
  const parts = links.map(a => document.getElementById(a.dataset.toc)); let wait;
  const f = () => { wait = 0; const y = innerHeight * .35; let cur = parts[0]; for (const p of parts) if (p && p.getBoundingClientRect().top < y) cur = p; if (cur) mark(cur.id); };
  const soon = () => { wait ||= requestAnimationFrame(f); }; addEventListener('scroll', soon, { passive: true }); new ResizeObserver(soon).observe(el); /* The page becomes longer when the exercise has loaded */ f();
}

/* ---------- Key terms ---------- */
/* On wide screens each definition stands in the margin next to its word. Notes that would cover each other move down. */
function margin(el) {
  const sec = $('#introduction', el), list = $('.terms', sec || el); if (!sec || !list) return;
  const defs = $$('dt', list).map(d => [d.innerHTML, d.nextElementSibling.innerHTML]), words = $$('.term', sec), notes = []; let i = 0;
  for (const b of words) { if (notes.some(n => n.id === `mn-${b.dataset.term}`) || !defs[i]) continue; const n = Object.assign(document.createElement('p'), { className: 'mn', id: `mn-${b.dataset.term}`, innerHTML: `<b></b>${defs[i][1]}` }); n.firstChild.innerHTML = defs[i++][0]; n.setAttribute('aria-hidden', 'true'); n.word = b; sec.append(n); notes.push(n); }
  sec.classList.add('has-mn'); const place = () => { const on = matchMedia('(min-width:1240px)').matches, top = sec.getBoundingClientRect().top; let y = 0; notes.forEach(n => { n.hidden = !on; if (!on) return; y = Math.max(y, n.word.getBoundingClientRect().top - top - 4); n.style.top = `${y}px`; y += n.offsetHeight + 14; }); words.forEach(b => on ? b.setAttribute('aria-describedby', `mn-${b.dataset.term}`) : b.removeAttribute('aria-describedby')); };
  const hot = (id, on) => { const n = notes.find(x => x.id === `mn-${id}`); n?.classList.toggle('hot', on); }; words.forEach(b => { for (const [e, on] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) b.addEventListener(e, () => hot(b.dataset.term, Boolean(on))); });
  new ResizeObserver(place).observe(sec); document.fonts?.ready.then(place); place();
}
let terms;
document.addEventListener('click', async e => {
  const b = e.ctrlKey || e.metaKey || e.shiftKey ? null : e.target.closest('.term'), old = $('.pop'); if (b) e.preventDefault(); if (old && (!old.contains(e.target))) close();
  /* On a wide screen, the text stands in the margin. The keyboard opens it next to the word, too. */
  const keys = !e.detail; if (b && !keys && document.getElementById(`mn-${b.dataset.term}`)?.offsetParent) return;
  if (!b || b.dataset.was) { if (b) delete b.dataset.was; return; }
  terms ||= overlay() ? (await loadAll()).glossary : await json('data/glossary.json'); const g = terms.find(x => x.id === b.dataset.term); if (!g) return;
  const p = Object.assign(document.createElement('div'), { className: 'pop', innerHTML: `${I ? `<p class="small" lang="en" dir="ltr" translate="no">${g.term}</p>` : ''}<p>${g.text}</p><p class="small">${g.from === 'syllabus' ? 'From the syllabus. ' : ''}<a href="${rel}glossary/#${g.id}">Glossary</a></p>` }); p.setAttribute('role', 'note'); p.id = 'pop';
  b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-describedby', 'pop'); document.body.append(p);
  if (keys) { p.tabIndex = -1; p.focus({ preventScroll: true }); p.addEventListener('keydown', k => { if (k.key === 'Tab' && (k.shiftKey || k.target !== p)) { k.preventDefault(); close(); b.focus(); } }); }
  const r = b.getClientRects()[0], w = p.offsetWidth; p.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left)) + scrollX}px`; const last = [...b.getClientRects()].at(-1); p.style.top = `${last.bottom + 8 + scrollY}px`; if (last.bottom + p.offsetHeight + 90 > innerHeight && r.top > p.offsetHeight + 90) p.style.top = `${r.top - p.offsetHeight - 8 + scrollY}px`;
});
const close = () => { $('.pop')?.remove(); const o = $('.term[aria-expanded=true]'); if (o) { o.setAttribute('aria-expanded', 'false'); o.removeAttribute('aria-describedby'); if (o.matches(':hover,:focus')) o.dataset.was = 1; setTimeout(() => delete o.dataset.was, 50); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.pop')) { const o = $('.term[aria-expanded=true]'); close(); o?.focus(); } });

/* On paper, the list of the key terms is open */
/* The next page starts to load when the pointer rests on its link or a finger touches it. Then it is there at once after the click. Whoever saves data gets only what he opens. */
const early = new Set(), ahead = a => { const u = new URL(a.href); u.hash = u.search = ''; if (u.origin !== location.origin || !u.pathname.endsWith('/') || u.pathname === location.pathname || early.has(u.pathname) || navigator.connection?.saveData) return; early.add(u.pathname); fetch(u, { priority: 'low' }).catch(() => {}); }; let rest;
document.addEventListener('pointerover', e => { clearTimeout(rest); const a = e.pointerType === 'mouse' && e.target.closest?.('a[href]'); if (a) rest = setTimeout(ahead, 80, a); }); document.addEventListener('touchstart', e => { const a = e.target.closest?.('a[href]'); if (a) ahead(a); }, { passive: true });
let shut = []; addEventListener('beforeprint', () => { shut = $$('.terms:not([open]),.fur:not([open])'); shut.forEach(d => { d.open = true; }); }); addEventListener('afterprint', () => shut.forEach(d => { d.open = false; }));

/* ---------- Dialogs ---------- */
document.addEventListener('click', e => { if (e.target.closest('[data-sample-join]')) toast('Here, Zoom would open. The sample has no meeting.'); });
document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; if (b.dataset.open === 'ask') import('./ask.mjs').then(m => m.open(b, { session: b.dataset.session, board: Boolean(b.closest('[data-questions=board]')) })); if (b.dataset.open === 'password') import('./locked.mjs').then(m => m.dialog()).then(ok => ok && render({ keep: true })); });
document.addEventListener('xr:open', () => { if (LIVE.has(page)) render({ keep: true }); else if (page === 'unit') consultation(); });

/* ---------- Start ---------- */
/* Our own server knows who is signed in. The course key and the team view follow the account. */
if ($('meta[name="xr-server"]') && !sample()) { const was = JSON.stringify([read('xr-key'), read('xr-team')]); import('./service.mjs').then(m => m.service()).then(() => { if (JSON.stringify([read('xr-key'), read('xr-team')]) !== was && page !== 'account') location.reload(); }); }
if (sample() || read('xr-team')) import('./bar.mjs').then(m => m.start());
/* The team area loads its parts when they are needed. If somebody leaves the page in this moment, the interrupted load is no error. */
if (page === 'team' || page === 'edit') { let leaving = 0; addEventListener('beforeunload', () => { leaving = Date.now(); }); addEventListener('unhandledrejection', e => { if (Date.now() - leaving < 5000) e.preventDefault(); }); }
/* A link to an earlier date or to a further reading opens the closed part in which it stands */
const reach = () => { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch {} const t = id && document.getElementById(id), d = t && t.closest('details:not([open])'); if (d) { d.open = true; t.scrollIntoView(); } };
addEventListener('hashchange', reach);
if (overlay() && !['team', 'edit', 'missing', 'search'].includes(page) || read('xr-sem') && OWN.has(page)) render().then(reach); else if (LIVE.has(page)) { if (page === 'home') init($('#main')); render().then(reach); } else { init($('#main')); if (page === 'unit') { reach(); consultation(); } }
