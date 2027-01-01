/* Irish and Maltese: many browsers have no calendar, no lists and no names of countries for these two languages. The build has them (Unicode CLDR).
   It writes the words into the dictionary that goes to the browser. lib/time.mjs, lib/html.mjs and lib/geo.mjs take them from there, so a page looks the same in every browser. */
const OWN = {
  /* of: between the day and the month. ",": after the day of the week. day, hour, minute: the form of the word for the plural rules one, two, few, many and other */
  ga: { ',': ' ', of: ' ', and: ' agus ', or: ' nó ', zone: 'Am {a}', day: 'lá|lá|lá|lá|lá', hour: 'uair|uair|huaire|n-uaire|uair', minute: 'nóiméad|nóiméad|nóiméad|nóiméad|nóiméad' },
  mt: { ',': ', ', of: ' ta’ ', and: ' u ', or: ' jew ', zone: 'Ħin ta’ {a}', day: 'jum|ijiem|ijiem|jum|jum', hour: 'siegħa|sigħat|sigħat|siegħa|siegħa', minute: 'minuta|minuti|minuti|minuta|minuta' }
};
/* countries: the codes of all countries on the map of the field */
export function calendar(code, countries) {
  if (!OWN[code]) return {};
  const f = o => d => new Intl.DateTimeFormat(code, { timeZone: 'UTC', ...o }).format(d), months = [...Array(12).keys()].map(m => new Date(Date.UTC(2027, m, 15))), days = [...Array(7).keys()].map(d => new Date(Date.UTC(2027, 0, 3 + d))), name = c => new Intl.DisplayNames(code, { type: 'region', style: c === 'HK' ? 'short' : 'long' }).of(c);
  const w = { ...OWN[code], months: months.map(f({ month: 'long' })).join('|'), mon: months.map(f({ month: 'short' })).join('|'), days: days.map(f({ weekday: 'long' })).join('|'), dys: days.map(f({ weekday: 'short' })).join('|') };
  return { ...Object.fromEntries(Object.entries(w).map(([k, v]) => [`cal:${k}`, v])), ...Object.fromEntries(countries.map(c => [`country:${c}`, name(c)])) };
}
