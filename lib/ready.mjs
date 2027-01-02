/* What is still missing before the semester starts. Each entry says what to do and where. */
import * as S from './semester.mjs';
import * as T from './time.mjs';
import { reading } from './db.mjs';
export function ready(db, now) {
  const sem = db.semester, out = [], add = (group, text, to, n) => out.push({ group, text, to, n }), zoom = db.files['data/locked/zoom.json']?.links || {};
  for (const s of sem.sessions) {
    if (!s.start) add('Sessions', `${s.title}: no date`, `sessions/${s.id}`); else if (!T.hasTime(s.start) && s.type === 'meeting') add('Sessions', `${s.title}: no time`, `sessions/${s.id}`);
    else if (s.type === 'reflection' && !s.note) add('Sessions', `${s.title}: the note does not say yet how long it has to be`, `sessions/${s.id}`);
    else if (T.hasTime(s.start) && S.isLive(s) && S.ends(s) > now && !zoom[`${sem.id}/${s.id}`]) add('Sessions', `${S.sessionTitle(s)}: no link`, `sessions/${s.id}`);
  }
  const con = new Set(sem.sessions.filter(s => s.type === 'consultation' && s.start).flatMap(s => s.units || [])), none = db.units.filter(u => !con.has(u.number)).map(u => u.number);
  if (none.length) add('Sessions', none.length === 16 ? 'No unit has a consultation with a date' : `Without a consultation: ${S.unitsText(none)}`, 'semester/fill');
  const no = db.units.filter(u => !db.lectures[u.number]), dr = db.units.filter(u => db.lectures[u.number]?.drive);
  for (const u of no) add('Videos', `Unit ${u.number}, ${u.discipline}: no video`, `videos/${u.number}`);
  for (const u of dr) add('Videos', `Unit ${u.number}, ${u.discipline}: still in Google Drive`, `videos/${u.number}`);
  for (const u of db.units) if (db.lectures[u.number]?.captions === 'check') add('Videos', `Unit ${u.number}, ${u.discipline}: please check the captions`, `captions/${u.number}`);
  /* A dead link leads to the form of its unit, of its entry in a list or of the profile */
  const form = url => { const u = db.units.find(v => [...v.required, ...v.further.flatMap(g => g.readings)].some(r => reading(r).links.some(l => l.url === url))); if (u) return `unit/${u.number}`; for (const k of ['library', 'organisations', 'careers']) { const e = db[k].find(y => y.url === url); if (e) return `${k}/${e.id}`; } const p = db.team.find(m => [...(m.profile?.links || []).map(l => l[1]), ...(m.profile?.places || []).map(y => y.url)].includes(url)); return p ? `profiles/${p.id}` : 'syllabus'; };
  for (const [url, x] of Object.entries(db.checks.dead || {})) add('Links', `${url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70)}: ${x.why}`, form(url));
  const wait = db.units.filter(u => !u.approved); if (wait.length) add('Approval', wait.length === db.units.length ? `All ${wait.length} exercises wait for approval` : `${wait.length === 1 ? 'The exercise' : 'The exercises'} of ${S.unitsText(wait.map(u => u.number))} ${wait.length === 1 ? 'waits' : 'wait'} for approval`, 'approve', wait.length);
  const gl = db.glossary.filter(g => g.from === 'draft' && !g.approved); if (gl.length) add('Approval', `${gl.length} definitions in the glossary wait for approval`, 'glossary', gl.length);
  for (const [to, l, one, many] of [['library', db.library, 'source in the library waits', 'sources in the library wait'], ['organisations', db.organisations, 'organization on the map of the field waits', 'organizations on the map of the field wait'], ['careers', db.careers, 'entry on the careers page waits', 'entries on the careers page wait'], ['profiles', db.team.map(p => p.profile || {}), 'profile on the team page waits', 'profiles on the team page wait']]) { const n = l.filter(x => !x.approved).length; if (n) add('Approval', `${n} ${n === 1 ? one : many} for approval`, to, n); }
  for (const x of db.simulations) if (/\bfollows?\./.test([x.grading, ...x.prepare].join(' '))) add('Simulations', `${x.title}: the page still says that something follows`, `sims/${x.id}`);
  for (const [k, t] of [['legal', 'Legal notice'], ['privacy', 'Privacy'], ['accessibility', 'Accessibility']]) if (!db.course.texts?.[k]) add('Texts of the university', `${t}: the university has not confirmed the text`, 'texts');
  return out;
}
