/* All data of the site is a set of files: { "data/units/03.json": {...}, ... }.
   assemble() turns the files into one object that every page reads. The build does this with the files on disk.
   In the browser of a team member, changed files take the place of the published ones, so that every page shows the change at once. */
import { sentences, plain } from './html.mjs';
import { parseReading, FREE } from './reading.mjs';

export const PATHS = {
  course: 'data/course.json', team: 'data/team.json', links: 'data/links.json', glossary: 'data/glossary.json', news: 'data/news.json', faq: 'data/faq.json', questions: 'data/questions.json', simulations: 'data/simulations.json', checks: 'data/link-check.json', library: 'data/library.json', organisations: 'data/organisations.json', careers: 'data/careers.json', forecasts: 'data/forecasts.json', origins: 'data/origins.json',
  unit: n => `data/units/${String(n).padStart(2, '0')}.json`, semester: id => `data/semesters/${id}.json`, lecture: n => `data/lectures/${String(n).padStart(2, '0')}.json`
};
export function assemble(files) {
  const f = p => files[p], db = { files };
  db.course = f(PATHS.course); db.team = f(PATHS.team) || []; db.glossary = f(PATHS.glossary) || []; db.news = f(PATHS.news) || []; db.faq = f(PATHS.faq) || []; db.questions = f(PATHS.questions) || []; db.simulations = f(PATHS.simulations) || []; db.checks = f(PATHS.checks) || {}; db.library = f(PATHS.library) || []; db.organisations = f(PATHS.organisations) || []; db.careers = f(PATHS.careers) || []; db.forecasts = f(PATHS.forecasts) || { guess: [], past: [], own: [], checked: '2027-01-02' }; db.origins = f(PATHS.origins) || { institutions: [] };
  db.units = Object.keys(files).filter(p => /^data\/units\/\d+\.json$/.test(p) && files[p]).map(f).sort((a, b) => a.number - b.number);
  db.semesters = Object.keys(files).filter(p => /^data\/semesters\/.+\.json$/.test(p) && files[p]).map(f).sort((a, b) => a.start.localeCompare(b.start));
  db.lectures = Object.fromEntries(Object.keys(files).filter(p => /^data\/lectures\/\d+\.json$/.test(p) && files[p]).map(p => [f(p).unit, f(p)]));
  db.semester = db.semesters.find(s => s.id === db.course.currentSemester) || db.semesters.at(-1);
  db.unit = n => db.units.find(u => u.number === +n);
  db.person = id => db.team.find(p => p.id === id) || { name: id, short: id, role: '' };
  db.links = (f(PATHS.links) || []).map(l => ({ ...l, text: reason(db, l) }));
  /* A definition is either a sentence of the syllabus, looked up in its unit, or a text of its own */
  db.glossary = db.glossary.map(g => g.words ? { ...g, from: 'syllabus', text: find(db.unit(g.in), g.words) } : { ...g, from: 'draft' }).filter(g => g.text);
  db.linksOf = n => db.links.filter(l => l.units.includes(+n)).map(l => ({ ...l, other: l.units[0] === +n ? l.units[1] : l.units[0] })).sort((a, b) => a.other - b.other);
  return db;
}
const find = (u, words) => { if (!u) return ''; for (const p of [...u.introduction, ...u.questions.map(q => q.text)]) { const s = sentences(plain(p)).find(x => x.includes(words)); if (s) return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); } return ''; };
/* The sentence of the syllabus that explains a link. It is looked up in the introduction, so it exists only once. */
export function reason(db, l) {
  const u = db.unit(l.in); if (!u) return '';
  for (const p of u.introduction) { const s = sentences(plain(p)).find(x => x.includes(l.words)); if (s) return s; }
  return '';
}
export const parts = (db, u) => [...(db.lectures[u.number] ? [`u${u.number}-video`] : []), `u${u.number}-intro`, ...u.required.map(r => r.id), `u${u.number}-reflect`];
export const reading = (cache => r => { let x = cache.get(r.text); if (!x) cache.set(r.text, x = parseReading(r.text)); return x; })(new Map());
/* Minutes for all required readings of a unit. 0 if the length of one of them is not known. */
const time = l => l.every(Boolean) ? l.reduce((a, b) => a + b, 0) : 0;
/* The small version for pages that need only names and dates */
export const core = db => ({
  course: { currentSemester: db.course.currentSemester, email: db.course.email, title: db.course.title, facultyChoices: db.course.facultyChoices },
  units: db.units.map(u => ({ number: u.number, discipline: u.discipline, question: u.question, lecturer: u.lecturer, parts: parts(db, u), readings: Object.fromEntries(u.required.map(r => { const x = reading(r); return [r.id, [x.short, x.minutes, x.title]]; })), free: u.required.filter(r => FREE.has(reading(r).access)).length, time: time(u.required.map(r => reading(r).length || reading(r).minutes)), video: db.lectures[u.number]?.seconds || 0 }))
});
