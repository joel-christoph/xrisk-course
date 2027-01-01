/* Dates. Every time in the data files is German time without an offset, for example "2027-05-31T20:00".
   These functions turn it into a point in time and show it in any time zone. */
import { L, keep, join } from './lang.mjs';
export const ZONE = 'Europe/Berlin';
const parts = (d, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(p => [p.type, p.value]));
/* Minutes between a zone and UTC at a point in time */
export const offset = (d, tz = ZONE) => { const p = parts(d, tz); return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(d / 1000) * 1000) / 60000); };
export const toDate = (s, tz = ZONE) => {
  if (!s) return null;
  const m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/); if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  let d = new Date(utc - offset(new Date(utc), tz) * 60000);
  d = new Date(utc - offset(d, tz) * 60000);
  return d;
};
/* A point in time as German time in the form of the data files */
export const toLocal = (d, tz = ZONE) => { const p = parts(d, tz); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
export const hasTime = s => /T\d\d:\d\d/.test(s || '');
/* Irish and Maltese: the words of the calendar come from the dictionary */
const words = (d, tz, o) => {
  const p = parts(d, tz), W = k => L.dict[`cal:${k}`].split('|'); if (o.hour) return `${p.hour}:${p.minute}`; const m = W(o.month === 'short' ? 'mon' : 'months')[p.month - 1]; if (!o.day) return m;
  return `${o.weekday ? `${W(o.weekday === 'short' ? 'dys' : 'days')[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()]}${L.dict['cal:,']}` : ''}${+p.day}${L.dict['cal:of']}${m}${o.year ? ` ${p.year}` : ''}`;
};
const f = (tz, o) => {
  if (L.cal) return { format: d => words(d, tz, o) }; const F = new Intl.DateTimeFormat(L.locale, { timeZone: tz, ...o });
  /* No line ends between the year and its sign: "2027 г." */
  const one = s => s.replace(/ (?=[гр]\.)/g, '\u00a0'); return /^(ru|uk|bg)$/.test(L.code) ? { format: d => one(F.format(d)), formatRange: (a, b) => one(F.formatRange(a, b)) } : F;
};
export const day = (d, tz = ZONE) => keep(f(tz, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d).replace(/^(\w+) (?=\d)/, L.code === 'en' ? '$1, ' : '$1 '));
/* In these languages, the short month is a number */
const MON = () => /^(zh|ja|ko|lt|bg)$/.test(L.code) ? 'long' : 'short';
export const dayShort = (d, tz = ZONE) => keep(f(tz, { weekday: 'short', day: 'numeric', month: L.code === 'lt' ? 'long' : 'short' }).format(d).replace(L.code === 'en' ? ',' : '', ''));
/* A month without a day. In Greek, the browser has only the form that stands after a day. */
const GREEK = 'Ιανουάριος Φεβρουάριος Μάρτιος Απρίλιος Μάιος Ιούνιος Ιούλιος Αύγουστος Σεπτέμβριος Οκτώβριος Νοέμβριος Δεκέμβριος'.split(' ');
export const month = (d, tz = ZONE) => L.code === 'el' ? GREEK[parts(d, tz).month - 1] : f(tz, { month: 'long' }).format(d);
export const dayMonth = (d, tz = ZONE) => keep(f(tz, { day: 'numeric', month: 'long' }).format(d));
export const dayYear = (d, tz = ZONE) => keep(f(tz, { day: 'numeric', month: 'long', year: 'numeric' }).format(d));
export const clock = (d, tz = ZONE) => keep(f(tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d));
export const isoDay = (d, tz = ZONE) => { const p = parts(d, tz); return `${p.year}-${p.month}-${p.day}`; };
export const addDays = (s, n) => { const d = new Date(`${s.slice(0, 10)}T12:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) + s.slice(10); };
export const daysBetween = (a, b) => Math.round((Date.parse(`${b.slice(0, 10)}T12:00Z`) - Date.parse(`${a.slice(0, 10)}T12:00Z`)) / 864e5);
/* Name of a zone for readers: "New York time" */
export const zoneName = tz => { if (tz === ZONE) return 'German time'; if (L.cal) return keep(L.dict['cal:zone'].replace('{a}', tz.split('/').at(-1).replace(/_/g, ' '))); if (L.on) try { return keep(new Intl.DateTimeFormat(L.locale, { timeZone: tz, timeZoneName: 'longGeneric' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value); } catch {} return `${tz.split('/').at(-1).replace(/_/g, ' ')} time`; };
/* Two days in another language. For some languages, the browser has only a short form with slashes or numbers, so the two dates are put together here. */
const JOIN = { zh: '至', ja: '～', sw: ' hadi ' }, /* "5.–13. června": the sign after the first day if both are in one month */ DAY = { cs: '.', sk: '.', ga: '', mt: '' };
const span = (a, b, o) => {
  /* In Italian, the browser writes 05–13 giugno */
  const x = toDate(a), y = toDate(b), j = JOIN[L.code];
  if (DAY[L.code] != null || L.code === 'lt') {
    const { year, ...no } = o, one = a.slice(0, 7) === b.slice(0, 7), same = a.slice(0, 4) === b.slice(0, 4), t = f(ZONE, o).format(y), n = +a.slice(8, 10);
    /* Lithuanian has the year at the beginning: "2027 m. birželio 5–13 d." */
    return keep(L.code === 'lt' ? one ? t.replace(/(\d+)(?= d\.)/, `${n}–$1`) : `${f(ZONE, o).format(x)} – ${f(ZONE, same ? no : o).format(y)}` : one ? `${n}${DAY[L.code]}–${t}` : `${f(ZONE, same ? no : o).format(x)} – ${t}`);
  }
  if (!j) return keep(f(ZONE, o).formatRange(x, y).replace(/\b0(?=\d\b)/g, ''));
  const { year, ...no } = o, last = L.code === 'sw', same = a.slice(0, 4) === b.slice(0, 4); return keep(`${f(ZONE, last && same ? no : o).format(x)}${j}${f(ZONE, !last && same ? no : o).format(y)}`);
};
/* "5 to 13 June 2027", or without the year "5 to 13 June" */
export const range = (a, b, year = true) => {
  if (L.on) return span(a, b, { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) });
  const x = toDate(a), y = toDate(b), sameY = a.slice(0, 4) === b.slice(0, 4), sameM = sameY && a.slice(5, 7) === b.slice(5, 7);
  return `${sameM ? f(ZONE, { day: 'numeric' }).format(x) : sameY || !year ? dayMonth(x) : dayYear(x)} to ${(year ? dayYear : dayMonth)(y)}`;
};
/* "8 and 13 June": the month stands only once if the language writes it after the day. Two days stay in one line. */
export const days = l => {
  const once = !/^(zh|ja|ko|hu|lt)$/.test(L.code) && l.every(s => s.slice(0, 7) === l.at(-1).slice(0, 7)), day = (s, i) => once && i < l.length - 1 ? `${+s.slice(8, 10)}${/^(de|cs|da|et|fi|hr|lv|sk|sl)$/.test(L.code) ? '.' : ''}` : f(ZONE, { day: 'numeric', month: 'long' }).format(toDate(s)), t = join(l.map(day));
  return keep(l.length < 3 ? t.replace(/ /g, '\u00a0') : t);
};
/* A week in a short form: "5 Apr to 11 Apr" */
export const weekRange = (a, b) => L.on ? span(a, b, { day: 'numeric', month: MON() }) : `${dayShort(toDate(a)).replace(/^\w+ /, '')} to ${dayShort(toDate(b)).replace(/^\w+ /, '')}`;
/* The days around New Year, 24 December to 2 January, in which nobody expects a session */
export const inBreak = d => { const x = d.slice(5, 10); return x >= '12-24' || x <= '01-02'; };
