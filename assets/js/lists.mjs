/* Team area: the lists of the site. One form serves the library, the map of the field and the careers page. The table LISTS says what an entry of each list has.
   A second form changes the profile of a person on the team page. */
import * as D from './drafts.mjs';
import { root } from './data.mjs';
import { esc, plain, plural } from '../../lib/html.mjs';
import { SHELVES, OPEN, shelfOf, entries } from '../../lib/library.mjs';
import { KIND } from '../../lib/field.mjs';
import { GROUPS, WHO } from '../../lib/careers.mjs';
import { VIEWS, country } from '../../lib/geo.mjs';
import * as T from '../../lib/time.mjs';

const CODES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
const REGIONS = [['worldwide', 'Online or in several places'], ...Object.entries(VIEWS).filter(([k, v]) => k !== 'world' && v.name).map(([k, v]) => [k, v.name])], TEXT = 'One or two sentences in simple English. The other languages show the English text until somebody translates it.';
const units = (db, on) => db.units.map(u => [u.number, u.number, `Unit ${u.number}, ${u.discipline}`]);
/* path of the file, words, what stands below the title, fields of the form, what the form gives back */
const LISTS = {
  library: {
    path: 'data/library.json', title: 'Library', page: 'library/', one: 'source', pre: 'l-', name: e => e.title, line: e => [shelfOf(e.kind)?.[1], e.by].filter(Boolean).join(', '),
    intro: db => `The ${entries(db).filter(e => !e.own).length} readings of the syllabus are in the library by themselves. Here you add other sources, for example blogs, films and games.`,
    form: (e, k, db) => `<div class="f2">${k.field('Shelf', `<select name="kind">${k.options(SHELVES.map(s => [s[0], s[1]]), e.kind || 'blogs')}</select>`)}${k.field('Access', `<select name="access">${k.options(Object.entries(OPEN).map(([v, x]) => [v, x[1]]), e.access || 'free')}</select>`)}</div>${k.field('Title', `<input type="text" name="title" value="${esc(e.title || '')}" required>`)}${k.field('Author or publisher', `<input type="text" name="by" value="${esc(e.by || '')}">`)}${k.url(e.url)}${k.text(e.text, TEXT)}<fieldset class="field"><legend>Helpful for these units</legend>${k.checks('units', units(db), e.units)}</fieldset>`,
    read: (f, k) => ({ kind: f.kind.value, title: k.v('title'), by: k.v('by'), url: k.v('url'), access: f.access.value, text: k.v('text'), units: k.on('units').map(Number) })
  },
  organisations: {
    path: 'data/organisations.json', title: 'Map of the field', page: 'field/', one: 'organization', pre: '', name: e => e.name, line: e => `${KIND[e.kind]}, ${e.city ? `${e.city}, ${country(e.country)}` : REGIONS.find(r => r[0] === (e.region || 'worldwide'))[1]}`,
    intro: () => 'Each organization is one point on the map and one entry in the list below it.',
    form: (e, k, db) => `${k.field('Name', `<input type="text" name="name" value="${esc(e.name || '')}" required>`)}${k.url(e.url)}${k.field('Type', `<select name="kind">${k.options(Object.entries(KIND), e.kind || 'institute')}</select>`)}${k.text(e.text, TEXT)}<fieldset class="field"><legend>Disciplines</legend>${k.checks('units', units(db), e.units)}</fieldset><div class="f2">${k.field('City', `<input type="text" name="city" value="${esc(e.city || '')}" list="o-cities">`, 'Leave it empty if the organization works online or in several places.')}${k.field('Country', `<select name="country"><option value=""></option>${k.options(CODES.map(c => [c, country(c)]).sort((a, b) => a[1].localeCompare(b[1], 'en')), e.country || '')}</select>`)}</div><datalist id="o-cities">${[...new Set(db.organisations.map(o => o.city).filter(Boolean))].sort().map(c => `<option value="${esc(c)}">`).join('')}</datalist>${k.field('Position on the map', `<input type="text" name="at" value="${e.lat != null ? `${e.lat}, ${e.lon}` : ''}" placeholder="51.38, 7.49">`, 'Latitude and longitude. A city that is on the map already fills in by itself. On most online maps, a right click on a place shows both numbers.')}${k.field('Region, if there is no city', `<select name="region">${k.options(REGIONS, e.region || 'worldwide')}</select>`)}`,
    ready: (f, db) => { const known = () => { const o = db.organisations.find(o => o.city && o.city.toLowerCase() === f.city.value.trim().toLowerCase()); if (o) { f.country.value = o.country; f.at.value = `${o.lat}, ${o.lon}`; } }; f.city.addEventListener('change', known); },
    read: (f, k) => {
      const o = { name: k.v('name'), url: k.v('url'), kind: f.kind.value, units: k.on('units').map(Number), text: k.v('text') }, city = k.v('city'), at = k.v('at').match(/^(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)$/);
      if (!o.units.length) throw 'Please choose at least one discipline.'; if (!city) return { ...o, ...(f.region.value === 'worldwide' ? {} : { region: f.region.value }) };
      if (!f.country.value) throw 'Please choose the country.'; if (!at || Math.abs(at[1]) > 90 || Math.abs(at[2]) > 180) throw 'Please enter the position as two numbers, for example 51.38, 7.49.'; return { ...o, city, country: f.country.value, lat: +at[1], lon: +at[2] };
    },
    keep: (e, db) => { const p = db.team.filter(p => p.profile?.places?.some(x => x.org === e.id)); return p.length ? `This organization stands in the profile of ${p.map(x => x.name).join(' and ')}. Remove it there first.` : ''; }
  },
  careers: {
    path: 'data/careers.json', title: 'Funding and careers', page: 'careers/', one: 'entry', many: 'entries', pre: '', name: e => e.title, line: e => `${GROUPS.find(g => g[0] === e.kind)?.[1]}, ${e.place}`,
    intro: () => 'Remove programmes that have ended. Deadlines change every year, so the page does not show them.',
    form: (e, k) => `${k.field('Group', `<select name="kind">${k.options(GROUPS.map(g => [g[0], g[1]]), e.kind || 'jobs')}</select>`)}${k.field('Name', `<input type="text" name="title" value="${esc(e.title || '')}" required>`)}${k.url(e.url)}${k.field('Place and form', `<input type="text" name="place" value="${esc(e.place || '')}" required>`, 'For example: Berkeley and London, paid')}${k.text(e.text, TEXT)}<fieldset class="field"><legend>For whom</legend>${k.checks('who', [['students', 'Students'], ['graduates', 'People with a degree'], ['researchers', 'Researchers']], e.who || WHO.map(w => w[0]))}</fieldset>`,
    read: (f, k) => ({ kind: f.kind.value, title: k.v('title'), url: k.v('url'), place: k.v('place'), who: k.on('who'), text: k.v('text') })
  }
};
const slug = s => plain(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40), today = () => T.isoDay(new Date()), stamp = by => ({ by: by(), at: today() });
const day = d => T.dayYear(T.toDate(d)), TAG = '<b class="tag">Not approved</b>';

/* The first page: all lists with their numbers */
export function overview(kit) {
  const { main, db } = kit, row = (to, name, l, text) => { const n = l.filter(e => !e.approved).length; return `<li style="align-items:center"><div><h4>${name}</h4><p class="small">${text}${n ? `. ${n === l.length ? 'None' : l.length - n} of them approved` : '. All approved'}</p></div><a class="btn line small-b" href="#${to}">Open<span class="vh"> ${name}</span></a></li>`; };
  main.innerHTML = `<h1>Library, map, careers</h1><p>These lists are open to all readers. Each entry has an address, a short text and the day on which somebody last opened its website.</p><ul class="list">${Object.entries(LISTS).map(([id, x]) => { const l = db.files[x.path] || []; return row(id, x.title, l, plural(l.length, id === 'library' ? 'own source' : x.one, id === 'library' ? 'own sources' : x.many)); }).join('')}${row('profiles', 'Team page', db.team.map(p => p.profile || {}), plural(db.team.length, 'profile'))}</ul>`;
}
export async function list(id, entry, kit) {
  const { main, $, $$, db } = kit, x = LISTS[id], l = await D.file(x.path, []), many = x.many || `${x.one}s`; if (entry) return form(id, x, l, entry, kit);
  const open = l.filter(e => !e.approved).length;
  main.innerHTML = `<p><a href="#lists">Library, map, careers</a></p><h1>${x.title}</h1><p>${x.intro(db)} <a href="${root}${x.page}" target="_blank">See the page</a></p>
<p class="acts"><a class="btn" href="#${id}/new">New ${x.one}</a>${open ? `<button type="button" class="btn line" data-all>Approve all ${l.length}</button>` : ''}</p>
${l.length > 12 ? kit.field('Search', '<input type="search" data-find autocomplete="off">') : ''}<p class="small" role="status" data-n>${plural(l.length, x.one, x.many)}${open ? `, ${open} not approved` : ', all approved'}</p>
<ul class="list">${[...l].sort((a, b) => x.name(a).localeCompare(x.name(b), 'en')).map(e => `<li id="e-${esc(e.id)}" style="align-items:center"><div><h4>${esc(x.name(e))}</h4><p class="small">${esc(x.line(e))}. ${e.checked ? `Opened on ${day(e.checked)}` : 'Not opened yet'}</p>${e.approved ? '' : `<p style="margin-top:.2rem">${TAG}</p>`}</div><a class="btn line small-b" href="#${id}/${encodeURIComponent(e.id)}">Change<span class="vh"> ${esc(x.name(e))}</span></a></li>`).join('')}</ul>`;
  const q = $('[data-find]'), norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); q?.addEventListener('input', () => { const w = norm(q.value).split(/\s+/).filter(Boolean); let n = 0; $$('.list>li').forEach(li => { const on = w.every(y => norm(li.textContent).includes(y)); li.hidden = !on; n += on; }); $('[data-n]').textContent = w.length ? plural(n, x.one, x.many) : `${plural(l.length, x.one, x.many)}`; });
  if ($('[data-all]')) kit.sure($('[data-all]'), 'Press again to approve all', async () => { l.forEach(e => { e.approved ||= stamp(kit.by); }); await D.change(x.path, l, `${x.title}: all ${many} approved`); kit.saved('The approval'); kit.go(); });
}
async function form(id, x, l, entry, kit) {
  const { main, $, db } = kit, old = l.find(e => e.id === entry), e = old || {}, many = x.many || `${x.one}s`;
  const k = { field: kit.field, options: kit.options, checks: kit.checks, url: v => kit.field('Address of the website', `<input type="url" name="url" value="${esc(v || '')}" required placeholder="https://">`), text: (v, help) => kit.field('Text', `<textarea name="text" rows="3" required>${esc(v || '')}</textarea>`, help) };
  main.innerHTML = `<p><a href="#${id}">${x.title}</a></p><h1>${old ? esc(x.name(old)) : `New ${x.one}`}</h1><form class="form">${x.form(e, k, db)}<fieldset class="field"><legend>Check</legend><label class="done"><input type="checkbox" name="seen"${old ? '' : ' checked'}>I have opened the website today. Address and text are right.</label><label class="done"><input type="checkbox" name="ok"${old?.approved ? ' checked' : ''}>Approved</label></fieldset><p class="err" role="alert"></p><p class="acts"><button class="btn">Save</button><a class="btn line" href="#${id}">Cancel</a>${old ? '<button type="button" class="quiet-b" data-off>Delete</button>' : ''}</p></form>`;
  const f = $('form'), bad = t => { kit.err(f).textContent = t; }; x.ready?.(f, db);
  f.addEventListener('submit', async ev => {
    ev.preventDefault(); let n; const v = name => f.elements[name].value.replace(/\s+/g, ' ').trim(), on = name => [...f.querySelectorAll(`[name=${name}]:checked`)].map(c => c.value);
    try { n = x.read(f.elements, { v, on }); } catch (t) { if (typeof t !== 'string') throw t; return bad(t); }
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(n.url)) { bad('The address starts with https:// and has no spaces.'); return f.elements.url.focus(); }
    const twin = l.find(o => o !== old && o.url.replace(/\/$/, '') === n.url.replace(/\/$/, '')); if (twin) return bad(`${x.name(twin)} has the same address already.`);
    let key = old?.id; if (!key) { const base = x.pre + (slug(x.name(n)) || Date.now().toString(36)); key = base; for (let i = 2; l.some(o => o.id === key); i++) key = `${base}-${i}`; }
    const y = { id: key, ...n, checked: f.elements.seen.checked || !old ? today() : old.checked, approved: f.elements.ok.checked ? old?.approved || stamp(kit.by) : false };
    await D.change(x.path, old ? l.map(o => o === old ? y : o) : [...l, y], `${x.title}: ${x.name(y)}`); kit.fresh(`e-${key}`); kit.saved('The entry'); location.hash = id;
  });
  if (old) kit.sure($('[data-off]'), 'Press again to delete it', async () => { const why = x.keep?.(old, db); if (why) return bad(why); await D.change(x.path, l.filter(o => o !== old), `${x.title}: ${x.name(old)} deleted`); kit.saved('The change'); location.hash = id; });
}

/* The profiles on the team page. The names and roles have their own form under "Syllabus". */
export async function profiles(id, kit) {
  const { main, $, $$, db } = kit, t = await D.file('data/team.json'), p = t.find(x => x.id === id);
  if (!p) { main.innerHTML = `<p><a href="#lists">Library, map, careers</a></p><h1>Team page</h1><p>Everybody changes and approves the own profile. <a href="#members">Names and roles</a> have a form of their own. <a href="${root}people/" target="_blank">See the page</a></p><ul class="list">${t.map(x => `<li id="e-${esc(x.id)}" style="align-items:center"><div><h4>${esc(x.name)}</h4><p class="small">${esc(x.profile?.title || 'No profile yet')}</p>${x.profile?.approved ? '' : `<p style="margin-top:.2rem">${TAG}</p>`}</div><a class="btn line small-b" href="#profiles/${esc(x.id)}">Change<span class="vh"> the profile of ${esc(x.name)}</span></a></li>`).join('')}</ul>`; return; }
  const q = p.profile || {}, orgs = [...db.organisations].sort((a, b) => a.name.localeCompare(b.name, 'en')), own = (q.places || []).filter(x => !x.org), row = x => `<div class="f2" data-place>${kit.field('Organization', `<select name="org"><option value=""></option>${kit.options(orgs.map(o => [o.id, o.name]), x.org || '')}</select>`)}${kit.field('What connects you', `<input type="text" name="note" value="${esc(x.note || '')}">`, 'For example: Co-founder')}</div>`;
  main.innerHTML = `<p><a href="#profiles">Team page</a></p><h1>${esc(p.name)}</h1><form class="form">${kit.field('Position at the university', `<input type="text" name="title" value="${esc(q.title || '')}">`)}${kit.field('About', `<textarea name="text" rows="4">${esc(plain(q.text || ''))}</textarea>`, 'Two or three sentences in the third person.')}${kit.field('ORCID', `<input type="text" name="orcid" value="${esc(p.orcid || '')}" placeholder="0000-0000-0000-0000">`)}${kit.field('Links', `<textarea name="links" rows="3">${esc((q.links || []).map(l => l.join(' | ')).join('\n'))}</textarea>`, 'One line for each link: name | address.')}
<fieldset class="field"><legend>Connected with</legend><p class="help">The team page draws a line to each organization. Add a missing organization to the <a href="#organisations">map of the field</a> first.</p>${(q.places || []).filter(x => x.org).map(row).join('')}${row({})}${own.map((x, i) => `<p><b>${esc(x.name)}</b>, ${esc(x.note)} <label class="done"><input type="checkbox" name="own" value="${i}" checked>Show it</label></p>`).join('')}</fieldset>
<label class="done"><input type="checkbox" name="ok"${q.approved ? ' checked' : ''}>I am ${esc(p.short)} and approve this profile.</label><p class="err" role="alert"></p><p class="acts"><button class="btn">Save</button><a class="btn line" href="#profiles">Cancel</a></p></form>`;
  $('form').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target.elements, bad = s => { kit.err(e.target).textContent = s; }, links = f.links.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => x.split('|').map(y => y.trim())), orcid = f.orcid.value.trim();
    if (links.some(l => l.length !== 2 || !l[0] || !/^https?:\/\/\S+$/.test(l[1]))) { bad('Each link needs a name, a vertical line and an address that starts with https://.'); return f.links.focus(); }
    if (orcid && !/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcid)) { bad('An ORCID has four groups of four signs, for example 0000-0002-1825-0097.'); return f.orcid.focus(); }
    const places = [...$$('[data-place]').map(r => ({ org: $('[name=org]', r).value, note: $('[name=note]', r).value.trim() })).filter(x => x.org), ...own.filter((_, i) => $(`[name=own][value="${i}"]`).checked)];
    if (places.some(x => !x.note)) return bad('Please say in a few words what connects you with each organization.');
    if (orcid) p.orcid = orcid; else delete p.orcid; p.profile = { title: f.title.value.trim(), text: f.text.value.trim(), links, places, checked: today(), approved: f.ok.checked ? q.approved || stamp(kit.by) : false };
    await D.change('data/team.json', t, `Profile of ${p.name}`); kit.fresh(`e-${p.id}`); kit.saved('The profile'); location.hash = 'profiles';
  });
}
