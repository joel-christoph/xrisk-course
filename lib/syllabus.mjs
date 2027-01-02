/* The syllabus as one document. The page syllabus/print/, the PDF file and the Word file all come from this one list of sections, so they always have the same content.
   A section has parts. A part has a title for the margin and blocks: ['p', html], ['refs', [html], numbered], ['ol', [html]], ['ul', [html]], ['h', html], ['table', head, rows], ['meta', [[term, html]]]. */
import { esc, clean, list, plain, plural } from './html.mjs';
import { reading } from './db.mjs';
import * as S from './semester.mjs';
import * as T from './time.mjs';

/* "Weitzdörfer, Julius" → "Julius Weitzdörfer" and "Weitzdörfer, J." */
export const names = y => y.authors.map(a => a.split(', ').reverse().join(' '));
const initials = a => { const [l, f] = a.split(', '); return `${l}, ${f.split(' ').map(x => x === 'SJ' ? 'S. J.' : `${x[0]}.`).join(' ')}`; };
const day = d => T.dayYear(T.toDate(d)), web = (u, t = u) => `<a href="${esc(u)}">${esc(t)}</a>`;
export const doi = y => `https://doi.org/${y.published.doi}`;
/* "version 1.6 of 31 December 2026" */
export const version = y => `version ${esc(y.version)} of ${day(y.date)}`;
const five = y => list(y.authors.map(initials), '&amp;').replace(/ &amp; /, ', &amp; ');
export const cite = c => { const y = c.syllabus; return `${five(y)} (${y.date.slice(0, 4)}). <em>${esc(y.published.title)}</em> (Version ${esc(y.version)}). ${esc(c.university)}. ${web(`${c.address}syllabus/`)}`; };
/* The published version, which everyone can cite while the authors have not approved the new one */
export const citePublished = ({ syllabus: y }) => `${five(y)} (${y.published.year}). <em>${esc(y.published.title)}</em> (Version ${esc(y.published.version)}). ${esc(y.published.publisher)}. ${web(doi(y))}`;
/* "1.6, draft": while the site is a draft, the files say so, too */
export const label = c => `${esc(c.syllabus.version)}${c.draft === false ? '' : ', draft'}`;
export const history = y => `${version(y).replace(/^v/, 'V')} corrects ${esc(y.changes)} of version ${esc(y.before.version)} (${day(y.before.date)}). The topics, the units and their order have not changed.`;

/* A reference as a line: the label of a film or podcast, the text, every address as a link */
const link = h => h.split(/(<a [^>]*>.*?<\/a>)/).map(t => t.startsWith('<a ') ? t : t.replace(/https?:\/\/[^\s<]+[^\s<.,;)]/g, u => `<a href="${u}">${u}</a>`)).join('');
/* The address of an entry in the library catalogue is long and says nothing to a reader, so the text of the link is short */
const short = h => h.replace(/(<a [^>]*href="https:\/\/fub-hagen\.digibib\.net[^"]*"[^>]*>)[^<]*<\/a>/g, '$1Library catalogue</a>');
const ref = r => `${r.media ? `<strong>${r.media === 'video' ? 'Video' : 'Audio'}.</strong> ` : ''}${short(link(clean(reading(r).full || r.text)))}`;

export function book(db) {
  const c = db.course, y = c.syllabus, draft = c.draft !== false, sem = db.semester, who = names(y), open = S.byDate(sem).filter(s => !s.start && s.type !== 'reflection'), out = [], lec = Object.keys(db.lectures).length, WORD = [, 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const at = x => `${T.day(T.toDate(x))}${T.hasTime(x) ? `, ${T.clock(T.toDate(x))}` : ''}`;
  const when = s => T.hasTime(s.start) ? `${T.day(S.starts(s))}, ${T.clock(S.starts(s))} to ${T.clock(S.ends(s))}` : s.end && s.end !== s.start ? T.range(s.start, s.end) : `${T.day(T.toDate(s.start))}${s.time === 'vote' ? ', time by vote' : ''}`;
  out.push({ id: 'about', title: 'About this syllabus', parts: [
    { title: 'This version', blocks: [['p', `${history(y)}${draft ? ' It is a draft until the authors have approved it.' : ''}`]] },
    { title: 'How to cite', blocks: draft ? [['p', `Please cite version ${esc(y.published.version)} until the authors have approved version ${esc(y.version)}.`], ['p', citePublished(c)]] : [['p', cite(c)], ['p', `Version ${esc(y.published.version)} is archived at ${esc(y.published.publisher)}: ${web(doi(y))}`]] },
    { title: 'Licence', blocks: [['p', `${web(y.licence.url, y.licence.name)}. You can share and change this text if you give credit to ${list(who.map(esc))}, link to the licence and say what you changed.`]] },
    { title: 'Course website', blocks: [['p', `${web(c.address)} has a page for each unit with links to all readings and an exercise.${lec ? ` ${WORD[lec] || lec} units also have a lecture video.` : ''} The website also shows the current dates.`]] },
    { title: 'Exercises and assessment', blocks: [['p', `The ${web(c.officialPage, 'official course page')} of ${esc(c.university)} describes both.`]] },
    { title: 'Contact', blocks: [['p', web(`mailto:${c.email}`, c.email)]] }
  ] });
  out.push({ id: 'course', title: 'The course', parts: [
    { title: 'Course topics', blocks: y.topics.map(p => ['p', clean(p)]) },
    { title: 'Course goals', blocks: [['ol', y.goals.slice(0, 3).map(clean)], ...y.goals.slice(3).map(p => ['p', clean(p)])] },
    { title: 'Textbooks', blocks: [['p', clean(y.textbooks.note)], ['refs', y.textbooks.readings.map(ref)]] },
    { title: 'Welcome session', blocks: y.intro.map(p => ['p', clean(p)]) }
  ] });
  for (const u of db.units) out.push({ id: `unit-${u.number}`, unit: u.number, label: `Unit ${u.number}, ${esc(u.discipline)}`, title: esc(u.question), by: `Lecturer: ${esc(db.person(u.lecturer).name)}`, parts: [
    { title: 'Introduction', blocks: u.introduction.map(p => ['p', clean(p)]) },
    { title: 'Required reading', note: 'In the suggested sequence', blocks: [['refs', u.required.map(ref), true]] },
    { title: 'Further reading', note: 'And other recommended media', blocks: u.further.flatMap(g => [...(g.theme ? [['h', esc(g.theme)]] : []), ['refs', g.readings.map(ref)]]) },
    { title: 'Reflection questions', whole: true, blocks: [['ol', u.questions.map(q => clean(q.text))]] }
  ] });
  out.push({ id: 'outro', title: 'Closing session', parts: [
    { title: 'Content', blocks: y.outro.text.map(p => ['p', clean(p)]) },
    { title: 'Reading', blocks: [['refs', y.outro.readings.map(ref)]] },
    { title: 'Questions', blocks: [['ol', y.outro.questions.map(clean)]] }
  ] });
  const fac = c.facultyChoices.filter(f => sem.rules.faculties[f.id]?.length);
  out.push({ id: 'dates', title: `Dates of the ${esc(sem.name.replace(/^\w/, m => m.toLowerCase()))}`, parts: [
    { title: 'Sessions', blocks: [['p', `The course runs from ${T.range(sem.start, sem.end)}. All times are German time.`], ['table', ['Date', 'Session'], S.byDate(sem).filter(s => s.start && s.type !== 'reflection').map(s => [when(s), esc(S.sessionTitle(s))])], ...(open.length ? [['p', `The team will announce the dates of ${list(open.map(s => `the ${esc(s.title.replace(/^[A-Z](?=[a-z])/, m => m.toLowerCase()))}`))} on the ${web(`${c.address}calendar/`, 'course calendar')}.`]] : [])] },
    { title: 'Your units', blocks: [['p', `You complete at least ${sem.rules.minimum} of the ${db.units.length} units. One of them depends on your faculty: ${list(fac.map(f => `${S.unitsText(sem.rules.faculties[f.id])} (${esc(f.name)})`), 'or')}.`]] },
    { title: 'Deadlines', blocks: [['ul', [...S.deadlines(sem).map(d => `${S.unitsText(d.units)}: ${S.dueText(d)}${d.start ? `, ${at(d.start)}` : ''}`), ...S.byDate(sem).filter(s => s.type === 'reflection' && s.start).map(s => `${esc(s.title)}: ${at(s.start)}`)]]] }
  ] });
  return { title: c.title, sub: 'Course syllabus', version: `Version ${label(c)}`, day: day(y.date), authors: who, place: `${esc(c.university)}, module ${esc(c.module)}`, foot: `Syllabus, version ${label(c)}`, sections: out };
}
