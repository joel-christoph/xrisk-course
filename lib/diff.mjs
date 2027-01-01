/* Shows what has changed between two versions of a data file, in words that a lecturer understands */
import { esc, plain, clean } from './html.mjs';
import * as T from './time.mjs';
import * as S from './semester.mjs';
import { reading } from './db.mjs';

const at = s => !s ? 'no date yet' : T.hasTime(s) ? `${T.day(T.toDate(s))}, ${T.clock(T.toDate(s))}` : T.day(T.toDate(s));
export const sessionText = (s, db) => [s.start && s.end && s.end !== s.start ? `${at(s.start)} to ${T.hasTime(s.end) && s.end.slice(0, 10) === s.start.slice(0, 10) ? T.clock(T.toDate(s.end)) : at(s.end)}` : at(s.start), s.units?.length ? S.unitsText(s.units) : '', s.who?.length ? s.who.map(w => db.person(w).name).join(', ') : '', s.mandatory ? 'mandatory' : '', s.note || ''].filter(Boolean).join(' · ');
/* The parts of a session that can change */
const PARTS = [['title', 'Title', s => s.title], ['type', 'Type', s => S.TYPES[s.type]], ['date', 'Date', s => sessionText({ start: s.start, end: s.end })], ['vote', 'Time', s => s.time === 'vote' ? 'Students vote on it' : 'Fixed'], ['units', 'Units', s => s.units?.join(', ') || 'none'], ['who', 'Lecturers', (s, db) => s.who?.map(w => db.person(w).name).join(', ') || 'none'], ['must', 'Students have to take part', s => s.mandatory ? 'yes' : 'no'], ['note', 'Note', s => s.note || 'none']];
/* A file as a list of labelled texts. "whole" shows the old and the new text below each other, because single words out of a date say little. */
export function flatten(path, j, db) {
  const m = new Map(), put = (k, label, text, more) => m.set(k, { label, text: plain(text), html: clean(text), ...more }); if (!j) return m;
  if (/data\/units\//.test(path)) {
    put('q', 'Question of the unit', j.question); put('d', 'Discipline', j.discipline); put('l', 'Lecturer', db.person(j.lecturer).name);
    j.introduction.forEach((p, i) => put(`p${i}`, `Introduction, paragraph ${i + 1}`, p));
    put('order', 'Order of the required readings', j.required.map(r => reading(r).short).join(', '), { ids: j.required.map(r => r.id) }); j.required.forEach(r => put(r.id, 'Required reading', r.text));
    j.questions.forEach((q, i) => put(q.id, `Reflection question ${i + 1}`, q.text)); j.further.forEach(g => g.readings.forEach(r => put(r.id, `Further reading${g.theme ? `, ${g.theme}` : ''}`, r.text)));
    put('order-q', 'Order of the reflection questions', j.questions.map((q, i) => `${i + 1}. ${plain(q.text).split(' ').slice(0, 6).join(' ')} …`).join(' '), { ids: j.questions.map(q => q.id) }); const more = j.further.flatMap(g => g.readings); put('order-f', 'Order of the further readings', more.map(r => reading(r).short).join(', '), { ids: more.map(r => r.id) });
    if (j.approved) put('ok', 'Exercise', `approved by ${db.person(j.approved.by).name}`);
  } else if (/data\/semesters\//.test(path)) {
    put('name', 'Semester', `${j.name}, ${T.range(j.start, j.end)}`); j.sessions.forEach(s => { const t = S.sessionTitle(s); put(s.id, t, sessionText({ ...s, units: [] }, db), { id: s.id }); PARTS.forEach(([k, label, f]) => put(`${s.id}/${k}`, `${t}: ${label[0].toLowerCase()}${label.slice(1)}`, f(s, db), { whole: true, of: s.id, short: label })); });
    put('rules', 'Which units a student takes', `At least ${j.rules.minimum} units. ${j.rules.fixed.map(r => `${S.unitsText(r.units)} before ${r.before === 'end' ? 'the end' : j.sessions.find(s => s.id === r.before)?.title || r.before}`).join('; ')}. ${Object.entries(j.rules.faculties).filter(([, u]) => u.length).map(([f, u]) => `${db.course.facultyChoices.find(x => x.id === f)?.name}: ${S.unitsText(u)}`).join('; ')}`);
  } else if (/news\.json/.test(path)) j.forEach(x => put(x.id, x.title, x.text));
  else if (/faq\.json/.test(path)) j.forEach(x => put(x.id, x.q, x.a));
  else if (/questions\.json/.test(path)) j.forEach(x => put(x.id, 'Question', `${x.text} ${(x.replies || []).map(r => `Reply: ${plain(r.text)}`).join(' ')}`));
  else if (/glossary\.json/.test(path)) j.forEach(x => put(x.id, x.term, x.text || `Sentence of Unit ${x.in}`));
  else if (/data\/lectures\//.test(path)) { put('v', 'Video', j.drive ? 'in Google Drive' : `version ${j.version}, ${Math.round(j.seconds / 60)} minutes`); (j.chapters || []).forEach((c, i) => put(`c${i}`, `Chapter ${i + 1}`, c.title)); }
  else if (/team\.json/.test(path)) j.forEach(x => { put(x.id, x.name, `${x.name}, ${x.role || ''}`); const p = x.profile; if (p) put(`${x.id}/p`, `${x.name}, profile`, [p.title, p.text, x.orcid, ...(p.links || []).map(l => l.join(' ')), ...(p.places || []).map(o => `${o.name || db.organisations.find(y => y.id === o.org)?.name || o.org}: ${o.note}`), p.approved ? 'approved' : 'not approved'].filter(Boolean).join(' · ')); });
  else if (/(library|organisations|careers)\.json/.test(path)) { put('ok', 'Approved entries', String(j.filter(x => x.approved).length), { whole: true }); j.forEach(x => put(x.id, x.title || x.name, [x.title || x.name, x.by, x.text, x.url, x.place, [x.city, x.country, x.region].filter(Boolean).join(', '), x.lat != null ? `${x.lat}, ${x.lon}` : '', x.kind, x.access, (x.who || []).join(', '), x.units?.length ? S.unitsText(x.units) : '', `opened on ${x.checked}`].filter(Boolean).join(' · '))); }
  else if (/translations\.json/.test(path)) for (const [c, l] of Object.entries(j)) for (const [k, v] of Object.entries(l)) put(`${c}/${k}`, `${new Intl.DisplayNames(['en'], { type: 'language' }).of(c)}: ${k}`, v);
  else if (/simulations\.json/.test(path)) for (const x of j) { for (const [k, t] of [['summary', 'summary'], ['grading', 'grading'], ['data', 'data of the students'], ['provider', 'provider'], ['url', 'address of the provider']]) put(`${x.id}/${k}`, `${x.title}, ${t}`, x[k]); put(`${x.id}/c`, `${x.title}, contact`, db.person(x.contact)?.name); for (const [k, t] of [['happens', 'what happens'], ['prepare', 'how to prepare']]) x[k].forEach((y, i) => put(`${x.id}/${k}${i}`, `${x.title}, ${t}, line ${i + 1}`, y)); }
  else if (/course\.json/.test(path)) (function walk(o, k, label) { if (typeof o === 'boolean') return put(k, label, o ? 'yes' : 'no'); if (typeof o === 'string' || typeof o === 'number') return put(k, label, String(o)); if (o && typeof o === 'object') for (const [a, b] of Object.entries(o)) walk(b, `${k}/${a}`, isNaN(a) ? a.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^\w/, x => x.toUpperCase()) : `${label} ${+a + 1}`); })(j, '', 'Course');
  else if (/locked\//.test(path)) put('x', 'Encrypted file', 'changed');
  return m;
}
const token = s => s.split(/(\s+)/).filter(Boolean);
/* Marks added and removed words */
export function words(a, b) {
  const A = token(a), B = token(b); let s = 0, e = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; while (e < A.length - s && e < B.length - s && A.at(-1 - e) === B.at(-1 - e)) e++;
  const x = A.slice(s, A.length - e), y = B.slice(s, B.length - e), head = esc(A.slice(0, s).join('')), tail = esc(e ? A.slice(-e).join('') : '');
  if (x.length * y.length > 4e6) return `${head}<del>${esc(x.join(''))}</del><ins>${esc(y.join(''))}</ins>${tail}`;
  const L = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1)); for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, out = '', del = '', ins = ''; const flush = () => { if (del) out += `<del>${esc(del)}</del>`; if (ins) out += `<ins>${esc(ins)}</ins>`; del = ins = ''; };
  while (i < x.length || j < y.length) { if (i < x.length && j < y.length && x[i] === y[j]) { if (/^\s+$/.test(x[i]) && (del || ins) && i + 1 < x.length && j + 1 < y.length && x[i + 1] !== y[j + 1]) { del += x[i]; ins += y[j]; } else { flush(); out += esc(x[i]); } i++; j++; } else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) ins += y[j++]; else del += x[i++]; }
  flush(); return head + out + tail;
}
/* Pairs of the paragraphs of two versions. Equal ones find each other first, so that a new or deleted paragraph does not make all others look different. */
function pairs(a, b) {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), out = [], alike = (x, y) => { const p = new Set(x.split(' ')), q = y.split(' '); return q.filter(w => p.has(w)).length > .4 * Math.max(p.size, q.length); };
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, gone = [], come = []; const flush = () => { for (const x of gone) { const k = come.findIndex(y => alike(plain(a[x]), plain(b[y]))); k < 0 ? out.push([x, -1]) : (come.splice(0, k).forEach(y => out.push([-1, y])), out.push([x, come.shift()])); } come.forEach(y => out.push([-1, y])); gone = []; come = []; };
  while (i < n || j < m) if (i < n && j < m && a[i] === b[j]) { flush(); out.push([i++, j++]); } else if (j >= m || i < n && L[i + 1][j] >= L[i][j + 1]) gone.push(i++); else come.push(j++);
  flush(); return out;
}
/* The differences as a list. "of" is the id of a session, if only this session is of interest. */
export function compare(path, was, now, db, of) {
  const a = flatten(path, was, db), b = flatten(path, now, db), out = [], add = (label, h) => out.push(`<li class="plain"><div><h4>${label}</h4>${h}</div></li>`), mine = x => !of || x.of === of || x.id === of;
  const fresh = y => add(of ? 'New' : esc(y.label), `<p>${of ? '' : '<b>New:</b> '}<ins>${esc(y.text)}</ins></p>`), gone = x => add(of ? 'Deleted' : esc(x.label), `<p>${of ? '' : '<b>Removed:</b> '}<del>${esc(x.text)}</del></p>`), both = (x, y) => add(esc(of && y.short || y.label), `<p><del><span class="vh">Before: </span>${esc(x.text)}</del></p><p><ins><span class="vh">Now: </span>${esc(y.text)}</ins></p>`);
  const edited = (x, y) => { if (x.text !== y.text || x.label !== y.label && !/^(Introduction|Reflection)/.test(x.label)) add(x.label === y.label ? esc(y.label) : words(x.label, y.label), `<p>${x.text === y.text ? esc(y.text) : words(x.text, y.text)}</p>`); else if (x.html !== y.html) add(esc(y.label), `<p><b>Only bold, italic or a link changed:</b> ${y.html}</p>`); };
  if (was?.introduction && now?.introduction) for (const [i, j] of pairs(was.introduction, now.introduction)) { const x = a.get(`p${i}`), y = b.get(`p${j}`), from = y ? was.introduction.indexOf(now.introduction[j]) : -1; if (x && y) edited(x, y); else if (from >= 0) add(esc(y.label), `<p><b>This was paragraph ${from + 1}:</b> ${esc(y.text)}</p>`); else if (y) fresh(y); else if (!now.introduction.includes(was.introduction[i])) gone(x); }
  for (const [k, y] of b) {
    if (!mine(y) || /^p\d+$/.test(k) && was?.introduction) continue; const x = a.get(k);
    /* A session is either new, or some of its parts are different */
    if (y.of ? !x : x && y.id) continue;
    if (!x) { if (!y.ids) fresh(y); } else if (y.ids) { if (x.ids.filter(i => y.ids.includes(i)).join() !== y.ids.filter(i => x.ids.includes(i)).join()) both(x, y); } else if (y.whole) { if (x.text !== y.text) both(x, y); } else edited(x, y);
  }
  for (const [k, x] of a) if (mine(x) && !b.has(k) && !x.of && !x.ids && !(/^p\d+$/.test(k) && now?.introduction)) gone(x);
  return out.length ? `<ul class="qa">${out.join('')}</ul>` : '<p>No difference in the texts.</p>';
}
export const fileName = (path, db) => { const u = path.match(/(?:units|lectures|queue)\/(\d+)\.json/), s = path.match(/semesters\/(.+)\.json/); return /queue/.test(path) ? `Own player for the video of Unit ${+u[1]}` : /locked\/lectures/.test(path) ? `Transcript of Unit ${+u[1]}` : /data\/lectures/.test(path) ? `Video of Unit ${+u[1]}` : u ? `Unit ${+u[1]}, ${db.unit(+u[1])?.discipline}` : s ? db.semesters.find(x => x.id === s[1])?.name || s[1] : { 'data/news.json': 'News', 'data/faq.json': 'Questions asked often', 'data/questions.json': 'Published questions', 'data/glossary.json': 'Glossary', 'data/course.json': 'Texts and rules of the course', 'data/links.json': 'Course map', 'data/team.json': 'Team', 'data/simulations.json': 'Simulations', 'data/library.json': 'Library', 'data/organisations.json': 'Map of the field', 'data/careers.json': 'Funding and careers', 'data/translations.json': 'Translations', 'data/locked/zoom.json': 'Links to the live sessions', 'data/locked/drive.json': 'Links to videos in Google Drive', 'data/locked/keys.json': 'Passwords' }[path] || path; };
