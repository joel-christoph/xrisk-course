/* The last part of the home page shows what is open to all readers: the library, the map of the field, the careers page. The search page shows the same lists before somebody types.
   Their numbers and the lights of the map come from the same data as those pages. The build writes them into data/core.json, so the home page does not load the lists. */
import { entries, shelfOf, SHELVES, onShelf } from './library.mjs';
import { places } from './field.mjs';
import { project } from './geo.mjs';

export function openParts(db) {
  const all = entries(db).filter(e => shelfOf(e.kind)), P = places(db.organisations);
  return { shelves: SHELVES.map(([id, name]) => [id, name, onShelf(db, id).length]).filter(s => s[2]), careers: db.careers.length, terms: db.glossary.length, entries: all.length, free: all.filter(e => e.free).length, organisations: db.organisations.length, cities: P.length, countries: new Set(P.map(p => p.country)).size, lights: P.map(p => [...project('world', p.lon, p.lat).map(Math.round), p.items.length]) };
}
