/* Shows the pages Today, My path and Calendar on every day of a year and of the other semesters, for every faculty, with and without progress, in three time zones.
   It looks for dates that are over, for broken texts and for wrong numbers. It writes no pictures and needs no browser.
   node tests/days.mjs [first day] [last day]     PRINT=law prints how the page Today changes for a Law student. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { assemble, core } from '../lib/db.mjs';
import { today, path, calendar } from '../lib/pages.mjs';
import { plain } from '../lib/html.mjs';
import * as T from '../lib/time.mjs';
import * as S from '../lib/semester.mjs';
import { ics } from '../lib/ics.mjs';
const files = {}; for (const d of ['data', 'data/units', 'data/lectures', 'data/semesters', 'data/locked']) if (existsSync(d)) for (const f of readdirSync(d)) if (f.endsWith('.json')) files[`${d}/${f}`] = JSON.parse(readFileSync(`${d}/${f}`, 'utf8'));
const db = assemble(files), C = core(db), now_ = db.semester, [first_ = `${now_.start.slice(0, 4)}-01-01`, last_ = `${now_.start.slice(0, 4)}-12-31`] = process.argv.slice(2), runs = [[now_, first_, last_], ...(process.argv[2] ? [] : db.semesters.filter(x => x !== now_).map(x => [x, x.start, x.end]))], faults = new Map(), fault = (k, at) => { const x = faults.get(k) || []; x.push(at); faults.set(k, x); };
const all = n => Object.fromEntries(db.units.slice(0, n).flatMap(u => [[`u${u.number}`, 1], ...['intro', 'readings', 'try', 'questions', 'video'].map(p => [`u${u.number}-${p}`, 1]), ...u.required.map(r => [r.id, 1])]));
const states = [['', {}], ...db.course.facultyChoices.flatMap(f => [[f.id, { faculty: f.id, chosen: [], ticks: {} }], [`${f.id} with progress`, { faculty: f.id, chosen: [3, 4, 16], ticks: all(5) }]])];
/* The hours at which something changes: midnight and the first and last minute of each session */
const times = (sem, day) => { const l = ['00:01', '12:00', '23:59']; for (const s of sem.sessions) for (const x of [s.start, s.end]) if (x && T.hasTime(x) && x.slice(0, 10) === day) { const m = +x.slice(11, 13) * 60 + +x.slice(14, 16); for (const k of [m - 1, m, m + 1]) l.push(`${String(Math.floor(k / 60)).padStart(2, '0')}:${String(k % 60).padStart(2, '0')}`); } return l; };
const text = h => plain(h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<(\/?)(p|h\d|li|section|div|br|dt|dd|ul)\b/g, ' | <$1$2')).replace(/\s*(\|\s*)+/g, ' | ').trim(); let n = 0, last = '';
for (const [sem, from, to] of runs) for (let day = from; day <= to; day = T.addDays(day, 1)) for (const [name, state] of states) for (const tz of name ? ['Europe/Berlin'] : ['Europe/Berlin', 'America/New_York', 'Asia/Tokyo']) for (const at of times(sem, day)) {
  db.semester = sem; const now = T.toDate(`${day}T${at}`), ctx = { root: '../', now, core: C, state: structuredClone(state), tz }, where = `${day} ${at} ${name || 'visitor'}${tz === 'Europe/Berlin' ? '' : ` ${tz}`}`; n++;
  for (const [page, f] of [['today', today], ...(at === '12:00' ? [['path', path], ['calendar', calendar]] : [])]) {
    let h; try { h = f(db, ctx).body; } catch (e) { fault(`${page}: ${e.message}`, where); continue; } const t = text(h);
    for (const [k, r] of [['a broken value', /undefined|NaN|\bnull\b|Invalid|\[object/], ['a wrong plural', /\b1 (days|hours|minutes|weeks|units)\b/], ['a double sign', /,\s*,|\.\s*\.(?!\.)|\s[,.;](\s|$)/], ['an empty pair of brackets', /\(\s*\)/]]) { const m = t.match(r); if (m) fault(`${page}: ${k}: “${t.slice(Math.max(0, m.index - 30), m.index + 30)}”`, where); }
    if (page !== 'today') continue;
    const part = id => h.split(`id="${id}"`)[1]?.split('</section>')[0] || '', first = s => s.match(/datetime="([^"]+)"/)?.[1], late = d => d && (d.length > 10 ? new Date(d) : T.toDate(`${d}T23:59`));
    /* The first date of a part may only be over if the session is running now */
    const next = first(part('t-next')), due = first(part('t-due')); if (next && late(next) < now && !/running now|takes place today/.test(part('t-next'))) fault('today: the next session is over', where); if (due && late(due) < now) fault('today: the next deadline is over', where);
    /* As long as students can apply, the last day for it comes before a later session */
    const app = sem.sessions.find(x => x.type === 'deadline' && x.start && S.ends(x) > now); if (app && !S.over(sem, now) && (!next || app.start < next)) fault('today: the large card does not show the application deadline', where);
    /* The reflection about a simulation is a deadline from the first day of the simulation until the last minute */
    const want = S.byDate(sem).find(x => x.type === 'reflection' && x.start && S.ends(x) > now && S.starts(S.about(sem, x)) <= now), says = part('t-due').match(/Reflection on [^<]*/)?.[0]; if (says !== (want && S.sessionTitle(want))) fault(`today: ${want ? `“${S.sessionTitle(want)}” is missing` : 'a reflection that is not due'}`, where);
    const w = t.match(/week (\d+) of (\d+)/); if (w && +w[1] > +w[2]) fault('today: wrong week', where); if (/-\d+ (day|hour|minute)/.test(t)) fault('today: a negative time', where);
    if ((process.env.PRINT ?? '#') === name && at === '12:00' && tz === 'Europe/Berlin') { const k = t.split('Your progress stays')[0].replace(/^.*?\| Today \|[^|]*\|/, '').replace(/(\d+ ?(days?|hours?|minutes?)( \| )?)+/g, 'N days '); if (k !== last) { console.log(`${day}: ${k}\n`); last = k; } }
  }
}
db.semester = now_;
/* The files for calendar apps: a deadline with an hour ends at this hour, so it is on the right day in every time zone. A deadline without an hour is a whole day. */
for (const x of db.semesters) { const l = ics(db, [x]).replace(/\r\n /g, '').split('BEGIN:VEVENT'); for (const d of S.deadlines(x)) if (d.start) { const e = l.find(v => v.includes(`UID:${x.id}-${d.id}@`)) || '', at = d.start.replace(/[-:]/g, ''); if (!(T.hasTime(d.start) ? /DTSTART;TZID=Europe\/Berlin:/.test(e) && e.includes(`DTEND;TZID=Europe/Berlin:${at}00`) : e.includes(`DTSTART;VALUE=DATE:${at}`))) fault('calendar file: a deadline at the wrong time', `${x.id} ${d.id}`); if (T.hasTime(d.start) ? !e.includes(`SUMMARY:${S.unitsText(d.units).replace(/,/g, '\\,')} ${d.units.length > 1 ? 'are' : 'is'} due at ${d.start.slice(11, 16)} German time\r\n`) : !/SUMMARY:Due: /.test(e)) fault('calendar file: the title of a deadline does not say when the units are due', `${x.id} ${d.id}`); } for (const d of x.sessions.filter(y => y.type === 'reflection' && y.start)) { const e = l.find(v => v.includes(`UID:${x.id}-${d.id}@`)) || ''; if (!e.includes(`DTEND;TZID=Europe/Berlin:${d.start.replace(/[-:]/g, '')}00`) || !e.includes(`SUMMARY:${S.sessionTitle(d)} at ${d.start.slice(11, 16)} German time`)) fault('calendar file: a reflection at the wrong time', `${x.id} ${d.id}`); } }
console.log(`${n} moments in ${runs.map(([x, a, b]) => `${x.id} (${a} to ${b})`).join(' and ')}, ${faults.size} kinds of faults`); for (const [k, l] of faults) console.log(`${l.length} × ${k}\n      ${l.slice(0, 4).join('; ')}`); process.exitCode = faults.size ? 1 : 0;
