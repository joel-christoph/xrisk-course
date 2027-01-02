/* The calendar feed. Apps read it again and again, so a changed date reaches every calendar by itself. */
import * as T from './time.mjs';
import * as S from './semester.mjs';
import { bare } from './lang.mjs';
/* bare: on a page in another language, the texts have marks for the translation. They do not belong into a file. */
const e = s => bare(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/* Lines may have 75 bytes at most */
const fold = l => { const b = new TextEncoder(); let out = '', cur = '', n = 0; for (const c of l) { const k = b.encode(c).length; if (n + k > (out ? 74 : 75)) { out += `${cur}\r\n `; cur = ''; n = 0; } cur += c; n += k; } return out + cur; };
const utc = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const loc = s => s.replace(/[-:]/g, '').padEnd(15, '0').replace(/^(\d{8}T\d{4})$/, '$100');
const dayOnly = s => s.slice(0, 10).replace(/-/g, '');
const ZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const alarm = (t, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(text)}`, `TRIGGER:${t}`, 'END:VALARM'];
export function ics(db, sems, { site = '', now = new Date() } = {}) {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//xrisk-course//calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${e(db.course.short)}`, `X-WR-TIMEZONE:${T.ZONE}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT4H', 'X-PUBLISHED-TTL:PT4H', ...ZONE], stamp = utc(now);
  const ev = (id, title, from, to, text, alarms, free = !T.hasTime(from)) => l.push('BEGIN:VEVENT', `UID:${id}@xrisk-course`, `DTSTAMP:${stamp}`, `LAST-MODIFIED:${stamp}`, ...(T.hasTime(from) ? [`DTSTART;TZID=${T.ZONE}:${loc(from)}`, `DTEND;TZID=${T.ZONE}:${loc(to)}`] : [`DTSTART;VALUE=DATE:${dayOnly(from)}`, `DTEND;VALUE=DATE:${dayOnly(to)}`]), ...(free ? ['TRANSP:TRANSPARENT'] : []), `SUMMARY:${e(title)}`, `DESCRIPTION:${e(text)}`, ...(site ? [`URL:${site}calendar/`] : []), ...(alarms ? [...alarm('-P1D', title), ...alarm('-PT1H', title)] : []), 'END:VEVENT');
  for (const sem of sems) {
    /* A due date with an hour is an entry of 15 minutes before it, because 20:00 in Germany is already the next day in Tokyo. It blocks no time. */
    const before = d => T.hasTime(d.start) ? [T.toLocal(new Date(S.starts(d) - 9e5)), d.start] : [d.start, T.addDays(d.start, 1)], hour = d => T.hasTime(d.start) && d.start.slice(11, 16);
    for (const s of S.byDate(sem)) {
      if (!s.start) continue;
      if (s.type === 'reflection') { const at = hour(s); ev(`${sem.id}-${s.id}`, at ? `${S.sessionTitle(s)} at ${at} German time` : `Due: ${s.title}`, ...before(s), [s.note ? `${s.note}.` : '', `${site}simulations/${s.simulation ? `${s.simulation}/` : ''}`].filter(Boolean).join('\n'), Boolean(at), true); continue; }
      const timed = T.hasTime(s.start), end = timed ? (s.end || T.toLocal(S.ends(s))) : T.addDays(s.end || s.start, 1);
      const text = [s.who?.length ? `With ${s.who.map(w => db.person(w).name).join(', ')}.` : '', s.note ? `${s.note}.` : '', s.time === 'vote' ? 'The students vote on the time.' : '', timed && S.isLive(s) ? `Link to the session: ${site}today/` : ''].filter(Boolean).join('\n');
      ev(`${sem.id}-${s.id}`, S.sessionTitle(s), s.start, end, text, timed);
    }
    for (const d of S.deadlines(sem)) if (d.start) {
      const what = `${S.unitsText(d.units)}${d.session ? '' : ' and the other units of your path'}`, at = hour(d);
      /* Calendar apps show the first minute of an entry next to its title, so the title says at what time the units are due */
      ev(`${sem.id}-${d.id}`, at ? `${what} ${d.units.length > 1 || !d.session ? 'are' : 'is'} due at ${at} German time` : `Due: ${what}`, ...before(d), `Complete ${what} ${S.dueText(d)}${at ? ` at ${at} (German time)` : ''}.\n${site}path/`, false, true);
    }
  }
  l.push('END:VCALENDAR');
  return l.map(fold).join('\r\n') + '\r\n';
}
/* The plan of a reader who studies without a place in the course: one entry for each unit. It marks whole days and blocks no time. */
export const planIcs = (list, now = new Date()) => `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//xrisk-course//self-study//EN', 'CALSCALE:GREGORIAN', ...list.flatMap(x => ['BEGIN:VEVENT', `UID:self-study-${x.id}@xrisk-course`, `DTSTAMP:${utc(now)}`, `DTSTART;VALUE=DATE:${dayOnly(x.from)}`, `DTEND;VALUE=DATE:${dayOnly(T.addDays(x.to, 1))}`, 'TRANSP:TRANSPARENT', `SUMMARY:${e(x.title)}`, `DESCRIPTION:${e(`${x.text}\n${x.url}`)}`, `URL:${x.url}`, 'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
