/* What follows from the sessions of a semester: order, deadlines, the plan of a student. Everything is worked out from the session dates, so one change is enough. */
import { L, keep, term, join } from './lang.mjs';
import { toDate, hasTime, addDays, daysBetween, inBreak, isoDay } from './time.mjs';

export const TYPES = { welcome: 'Welcome session', consultation: 'Consultation', briefing: 'Briefing', simulation: 'Simulation', meeting: 'Meeting', reflection: 'Reflection to hand in', outro: 'Closing session', deadline: 'Deadline', other: 'Session' };
/* The last day to apply, and the day on which a reflection about a simulation is due: one moment, nobody meets */
export const isDue = s => s.type === 'deadline' || s.type === 'reflection';
export const isLive = s => !isDue(s) && !(s.simulation === 'parevo' && s.type === 'simulation');
export const starts = s => toDate(s.start);
/* A session without an end lasts one hour. A day without a time ends at midnight. */
export const ends = s => isDue(s) && hasTime(s.start) ? toDate(s.start) : s.end ? (hasTime(s.end) ? toDate(s.end) : toDate(addDays(s.end, 1))) : s.start ? (hasTime(s.start) ? new Date(+toDate(s.start) + 36e5) : toDate(addDays(s.start, 1))) : null;
/* A session without a date also has its place: the welcome session at the start of the course, a reflection after its simulation, the others at the end */
export const place = (sem, s) => !s ? `${sem.end}~` : s.start || (s.type === 'welcome' ? sem.start : s.type === 'reflection' && about(sem, s)?.start ? `${(about(sem, s).end || about(sem, s).start).slice(0, 10)}T99` : `${sem.end}${s.type === 'outro' ? '~~' : '~'}`);
/* The simulation to which a session belongs */
export const about = (sem, s) => s.simulation ? sem.sessions.find(x => x.type === 'simulation' && x.simulation === s.simulation) : null;
export const byDate = sem => [...sem.sessions].sort((a, b) => place(sem, a).localeCompare(place(sem, b)));
export const unitsText = u => u.length === 1 ? `Unit ${u[0]}` : `Units ${L.on ? keep(join(u.map(String))) : `${u.slice(0, -1).join(', ')} and ${u.at(-1)}`}`;
export const sessionTitle = s => s.units?.length ? `${s.title}: ${unitsText(s.units)}` : s.type === 'reflection' ? `${s.title} is due` : s.title;
export const next = (sem, now, test = isLive) => byDate(sem).find(s => s.start && test(s) && ends(s) > now) || null;

/* After the last day, the last session and the last reflection, the pages speak about the next course */
export const over = (sem, now) => now >= toDate(addDays(sem.end, 1)) && !next(sem, now, s => isLive(s) || s.type === 'reflection');
export const running = (sem, now) => now >= toDate(sem.start) && !over(sem, now);

/* Deadlines come from the rules of the semester and the dates of the sessions. With the path of a student, the units of the faculty and the chosen units are due at the end of the course. */
export function deadlines(sem, mine = []) {
  const out = [];
  for (const r of sem.rules.fixed) {
    if (r.before === 'end') { out.push({ id: 'due-end', units: r.units, day: sem.end, start: sem.end, session: null }); continue; }
    const s = sem.sessions.find(x => x.id === r.before);
    out.push({ id: `due-${r.before}`, units: r.units, session: s || null, start: s?.start || null });
  }
  const more = mine.filter(n => !out.some(d => d.units.includes(n)));
  if (more.length && sem.rules.others === 'end') { const i = out.findIndex(d => d.id === 'due-end'), d = out[i] || { id: 'due-end', units: [], day: sem.end, start: sem.end, session: null }; out.splice(i < 0 ? out.length : i, 1, { ...d, units: [...d.units, ...more].sort((a, b) => a - b) }); }
  return out;
}
export const dueOf = (sem, unit) => { const d = deadlines(sem).find(x => x.units.includes(unit)); return d || { id: 'due-end', units: [unit], start: sem.rules.others === 'end' ? sem.end : null, session: null }; };
export const dueText = d => term(d.session ? `before the ${d.session.title.replace(/^(Welcome|Closing|Outro)/, m => m.toLowerCase())}` : 'by the end of the course');

/* Units that a student of this faculty takes in any case */
export const fixedUnits = (sem, faculty) => [...new Set([...sem.rules.fixed.flatMap(r => r.units), ...(sem.rules.faculties[faculty] || [])])].sort((a, b) => a - b);
export const weeks = sem => { const n = Math.ceil((daysBetween(sem.start, sem.end) + 1) / 7); return Array.from({ length: n }, (_, i) => ({ n: i + 1, from: addDays(sem.start, i * 7), to: addDays(sem.start, i * 7 + 6) })); };
export const weekOf = (sem, now) => { const d = daysBetween(sem.start, isoDay(now)); return d < 0 ? 0 : Math.floor(d / 7) + 1; };

/* Other sessions at the same time */
export const clash = (x, others) => !x.start || !hasTime(x.start) || isDue(x) ? [] : others.filter(y => y.id !== x.id && y.start && hasTime(y.start) && !isDue(y) && starts(x) < ends(y) && starts(y) < ends(x)).map(y => `At this time, “${sessionTitle(y)}” takes place too.`);
/* A simulation, its briefing and its meetings belong together. Says what does not fit after a change of one date. */
export function together(x, sessions) {
  if (!x.simulation || !x.start) return []; const day = s => s.slice(0, 10), all = sessions.filter(y => y.id !== x.id && y.simulation === x.simulation && y.start), sim = x.type === 'simulation' ? x : all.find(y => y.type === 'simulation'); if (!sim) return [];
  const last = day(sim.end || sim.start), out = [];
  for (const y of sim === x ? all : [x]) {
    if (y.type === 'briefing' && day(y.start) >= day(sim.start)) out.push(`“${y.title}” is not before the first day of “${sim.title}”.`);
    if (y.type === 'reflection' && day(y.start) <= last) out.push(`“${y.title}” is not after the last day of “${sim.title}”.`);
    if (y.type === 'meeting' && (day(y.start) < day(sim.start) || day(y.start) > last)) out.push(`“${y.title}” is not between the first and the last day of “${sim.title}”.`);
  }
  return out;
}
/* now: the week of today. Then open units move into the weeks that are left, and completed ones (done) stay where they were.
   Suggests a week for each unit: before its deadline and before its consultation, if possible close to the consultation, in the order of the syllabus, one unit per week, free weeks for the simulations and around New Year. */
export function plan(sem, units, { now = 0, done = [] } = {}) {
  const all = weeks(sem), N = all.length, min = now <= N ? Math.max(1, now) : 1, old = min > 1 ? plan(sem, units).flatMap(w => w.units.filter(u => done.includes(u)).map(u => ({ u, w: Math.min(w.n, min) }))) : [], busy = new Set(), rest = new Set(all.filter(w => inBreak(w.from) || inBreak(w.to)).map(w => w.n)), week = day => Math.max(1, Math.min(N, Math.floor(daysBetween(sem.start, day) / 7) + 1));
  for (const s of sem.sessions) if (s.type === 'simulation' && s.start) for (const w of all) if (w.from <= (s.end || s.start).slice(0, 10) && w.to >= s.start.slice(0, 10)) busy.add(w.n);
  /* Without a date for the welcome session, its units belong into the first week */
  const last = u => { const d = dueOf(sem, u); if (d.session && !d.start) return min; if (!d.start) return N; const w = week(d.session ? addDays(d.start.slice(0, 10), -1) : d.start); return w < min ? N : w; };
  /* A unit whose deadline is over moves into one of the next weeks, so that not all of them stand in this week */
  const late = u => { const d = dueOf(sem, u); return Boolean(d.start) && week(d.session ? addDays(d.start.slice(0, 10), -1) : d.start) < min; };
  const talk = u => { const s = sem.sessions.find(x => x.type === 'consultation' && x.units?.includes(u) && x.start); const w = s && week(s.start.slice(0, 10)); return w >= min ? Math.min(w, last(u)) : null; };
  const list = units.filter(u => !old.some(x => x.u === u)).sort((a, b) => a - b).map(u => { const t = talk(u), l = last(u); return { u, max: t || l, talk: t, late: late(u), w: t || Math.max(min, Math.min(l, Math.round((u - 1) / 15 * (N - 1)) + 1)) }; });
  /* How bad a plan is: several units in one week, a unit in the week of a simulation, a changed order, long gaps */
  const cost = () => {
    const load = {}; let c = 0; for (const x of list) { load[x.w] = (load[x.w] || 0) + 1; if (busy.has(x.w)) c += 6; if (rest.has(x.w)) c += 2; }
    for (const x of list) if (x.talk) c += .3 * (x.talk - x.w); for (const x of list) if (x.late) c += .4 * (x.w - min);
    for (const n of Object.values(load)) c += 1.5 * n * (n - 1);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i].w > list[j].w) c += 1 + .1 * (list[i].w - list[j].w);
    const free = all.map(w => w.n).filter(n => n >= min && !busy.has(n)), used = free.map((n, i) => load[n] ? i : -1).filter(i => i >= 0); used.forEach((i, k) => { const gap = i - (k ? used[k - 1] : -1) - 1; c += .22 * gap * gap; }); return c;
  };
  const open = list; let best = cost(), better = open.length > 0;
  for (let k = 0; better && k < 30; k++) {
    better = false; const test = undo => { const c = cost(); if (c < best - 1e-9) { best = c; better = true; return true; } undo(); return false; };
    for (const x of open) for (let w = min; w <= x.max; w++) if (w !== x.w) { const was = x.w; x.w = w; test(() => { x.w = was; }); }
    for (const x of open) for (const y of open) if (x.u < y.u && x.w > y.w && x.w <= y.max) { const [p, q] = [x.w, y.w]; x.w = q; y.w = p; test(() => { x.w = p; y.w = q; }); }
    for (const x of open) for (const y of open) if (x.u < y.u) for (const d of [-1, 1]) { const part = open.filter(z => z.u >= x.u && z.u <= y.u), was = part.map(z => z.w); if (part.every(z => z.w + d >= min && z.w + d <= z.max)) { part.forEach(z => { z.w += d; }); test(() => part.forEach((z, i) => { z.w = was[i]; })); } }
  }
  const load = {}; for (const x of [...list, ...old]) (load[x.w] ||= []).push(x.u);
  return all.map(w => ({ ...w, units: (load[w.n] || []).sort((a, b) => a - b), simulation: sem.sessions.find(s => s.type === 'simulation' && s.start && w.from <= (s.end || s.start).slice(0, 10) && w.to >= s.start.slice(0, 10)) || null }));
}
