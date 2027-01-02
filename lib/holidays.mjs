/* Public holidays in North Rhine-Westphalia, and other days on which a session is a bad idea */
import { addDays, daysBetween, hasTime, inBreak, toDate, offset, dayYear } from './time.mjs';
import { sessionTitle, about } from './semester.mjs';
const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return `${y}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String(n % 31 + 1).padStart(2, '0')}`; };
export const holiday = d => { const y = +d.slice(0, 4), E = easter(y), m = { [`${y}-01-01`]: 'New Year’s Day', [addDays(E, -2)]: 'Good Friday', [E]: 'Easter Sunday', [addDays(E, 1)]: 'Easter Monday', [`${y}-05-01`]: 'Labour Day', [addDays(E, 39)]: 'Ascension Day', [addDays(E, 49)]: 'Whit Sunday', [addDays(E, 50)]: 'Whit Monday', [addDays(E, 60)]: 'Corpus Christi', [`${y}-10-03`]: 'German Unity Day', [`${y}-11-01`]: 'All Saints’ Day', [`${y}-12-24`]: 'Christmas Eve', [`${y}-12-25`]: 'Christmas Day', [`${y}-12-26`]: 'Boxing Day', [`${y}-12-31`]: 'New Year’s Eve' }; return m[d.slice(0, 10)] || ''; };
/* Dates for a new semester: the same weekday and the same distance from the first day of the course. A date in the Christmas break moves by whole weeks, a public holiday by a day, and the order of the sessions stays the same. */
export function suggestions(from, to, sessions) {
  const d = Math.round(daysBetween(from.start, to.start) / 7) * 7, sim = {}; let last = '', name = '';
  const list = sessions.map(s => {
    if (!s.start) return { start: null, end: null, why: '' };
    const at = n => addDays(s.start, n), range = n => { const a = at(n).slice(0, 10), b = s.end ? addDays(s.end, n).slice(0, 10) : a, l = []; for (let x = a; x <= b && l.length < 40; x = addDays(x, 1)) l.push(x); return l; }, out = (n, why = '') => ({ start: at(n), end: s.end ? addDays(s.end, n) : null, why });
    if (s.type === 'deadline') return out(d); if (s.type === 'meeting' && s.simulation in sim) return out(d + sim[s.simulation]);
    /* A reflection keeps its distance from the simulation, also if the simulation already has its new date */
    if (s.type === 'reflection') { const old = about(from, s), now = about({ sessions: to.sessions || [] }, s); return out(old?.start && now?.start ? daysBetween(old.start.slice(0, 10), now.start.slice(0, 10)) : d + (sim[s.simulation] || 0)); }
    let k = d, why = ''; while (range(k).some(inBreak) && k < d + 28) k += 7; if (k > d) why = `The same day is in the Christmas break, so this date is ${k - d === 7 ? 'one week' : `${(k - d) / 7} weeks`} later.`;
    if (name && at(k) <= last) { while (at(k) <= last && k < d + 56) k += 7; why = `This date is later than usual, so that it stays after “${name}”.`; }
    const h = !s.end || s.end.slice(0, 10) === s.start.slice(0, 10) ? holiday(at(k)) : ''; if (h) { const m = [-1, 1, -2, 2].find(x => !holiday(at(k + x)) && !inBreak(at(k + x))); if (m) { k += m; why = `${h} is on the same weekday, so this date is ${Math.abs(m) === 1 ? 'one day' : 'two days'} ${m < 0 ? 'earlier' : 'later'}.`; } }
    if (s.type === 'simulation') sim[s.simulation] = k - d; if (k > d + 2) { last = at(k); name = sessionTitle(s); } else if (name && at(k) > last) { last = at(k); name = sessionTitle(s); }
    return out(k, why);
  });
  /* A shorter semester: a session that would come after the last day moves to the last free weekday before it, the final session first */
  const day = x => x.slice(0, 10), used = new Set([...(to.sessions || []).filter(s => s.start).map(s => day(s.start)), ...list.filter(x => x.start && day(x.start) <= to.end).map(x => day(x.start))]);
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i], s = sessions[i]; if (!x.start || s.type === 'deadline' || s.type === 'reflection' || s.type === 'simulation' || day(x.start) <= to.end) continue;
    let n = 0; while (day(addDays(x.start, n)) > to.end) n -= 7;
    const bad = t => { const w = new Date(`${t}T12:00Z`).getUTCDay(); return used.has(t) || w === 0 || w === 6 || holiday(t) || inBreak(t); }; for (let k = 0; k < 14 && bad(day(addDays(x.start, n))); k++) n--;
    used.add(day(addDays(x.start, n))); list[i] = { start: addDays(x.start, n), end: x.end ? addDays(x.end, n) : null, why: 'This semester is shorter, so this date is earlier.' };
  }
  return list;
}
export function warnings(start, sem) {
  const d = start.slice(0, 10), h = holiday(d), out = [];
  if (h) out.push(`${h} is on this day.`); else if (inBreak(d)) out.push('This day is in the Christmas break.');
  if (sem && d > sem.end) out.push(`The course ends before that day, on ${dayYear(toDate(sem.end))}.`); if (sem && d < sem.start) out.push(`The course begins after that day, on ${dayYear(toDate(sem.start))}.`);
  if (hasTime(start)) { const a = offset(toDate(`${addDays(d, -1)}T12:00`)), b = offset(toDate(`${d}T12:00`)); if (a !== b) out.push('The clocks change on this day.'); }
  return out;
}
