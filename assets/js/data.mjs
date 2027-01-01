/* Loads the published data. Changes that a team member has not published yet, or the sample data, take the place of the published files. */
import { read, write, sample } from './state.mjs';
import { assemble, core as small } from '../../lib/db.mjs';
import { L, mark, term } from '../../lib/lang.mjs';
export const root = new URL('../../', import.meta.url).href;
export const page = document.documentElement.dataset.page;
export const json = async p => { const r = await fetch(root + p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
/* The sample has its own changes, so a trial never touches the changes of the team */
export const draftKey = () => sample() ? 'xr-sample-drafts' : 'xr-drafts';
export const drafts = () => read(draftKey());
export const overlay = () => Boolean(drafts()) || sample();
let light, full;
/* Two courses can overlap: one still runs while the site already shows the next one. A student of the first one says so once, on the page Today or in the calendar. This choice counts for all pages until that course is over. Only the pages for applicants always show the next course. */
export const still = s => s.end >= new Date().toISOString().slice(0, 10);
export const semester = db => !sample() && db.semesters.find(s => s.id === read('xr-sem') && still(s)) || db.semesters.find(s => s.id === db.course.currentSemester) || db.semester;
/* A course that is over, or any course in the sample, can only be looked at in the calendar. Then the answer is false. The next course needs no entry, so the site later goes on to the one after it. */
export const choose = (db, id) => { const s = db.semesters.find(x => x.id === id); if (sample() || !s || !still(s)) return false; write('xr-sem', id === db.course.currentSemester ? null : id); forget(); return true; };
const own = db => { if (!['home', 'apply', 'about', 'team', 'edit'].includes(page)) db.semester = semester(db); return db; };
/* Names, dates and questions. Enough for most pages. */
export const loadCore = () => light ||= (async () => {
  if (overlay()) { const db = await loadAll(), { openParts } = await import('../../lib/open.mjs'); return { db, core: { ...small(db), open: openParts(db) } }; }
  const c = await json('data/core.json'), db = mark(assemble(c.files)); if (L.on) c.units.forEach(u => { u.discipline = term(u.discipline); });
  db.units = c.units.map(u => ({ introduction: [], required: [], further: [], questions: [], ...u })); db.links = c.links;
  return { db: own(db), core: c };
})();
/* The published files. In the sample: the invented data and what somebody has "published" in this browser. */
export async function published() {
  const files = await json('data/all.json');
  if (sample()) { const { sampleFiles } = await import('./sample-data.mjs'); Object.assign(files, sampleFiles(files), read('xr-sample-site')); for (const p in files) if (files[p] === null) delete files[p]; }
  return files;
}
export const loadAll = () => full ||= (async () => {
  const files = await published(), d = drafts();
  if (d) for (const [p, x] of Object.entries(d.files || {})) x.now === null ? delete files[p] : files[p] = x.now;
  return own(mark(assemble(files)));
})();
export const forget = () => { light = full = undefined; };
/* In sample mode the date can be chosen, so that the pages show a day in the middle of the course */
export const now = () => { const s = sample() && read('xr-sample')?.date; if (!s) return new Date(); const real = new Date(), d = new Date(s); d.setHours(real.getHours(), real.getMinutes()); return d; };
export const zone = () => { const z = read('xr-zone'); if (z) return z; try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin'; } catch { return 'Europe/Berlin'; } };
