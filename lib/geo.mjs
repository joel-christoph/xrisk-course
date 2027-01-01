/* Map projections for the map of the field. The world: Equal Earth with 11° East in the middle, so that the edge runs through the Bering Strait. A region: azimuthal equal-area around its centre. tools/land.mjs draws the coast lines with the same numbers. */
import { L, width, tr } from './lang.mjs';
const R = Math.PI / 180, A = [1.340264, -.081106, .000893, .003796];
const world = (lon, lat) => { const t = Math.asin(Math.sqrt(3) / 2 * Math.sin(lat * R)), t2 = t * t, t6 = t2 ** 3; const l = lon - 11 < -180 ? lon + 349 : lon - 11; return [2 * Math.sqrt(3) * l * R * Math.cos(t) / (3 * (A[0] + 3 * A[1] * t2 + t6 * (7 * A[2] + 9 * A[3] * t2))), t * (A[0] + A[1] * t2 + t6 * (A[2] + A[3] * t2))]; };
const around = (lon0, lat0) => (lon, lat) => { const l = (lon - lon0) * R, p = lat * R, q = lat0 * R, c = Math.sin(q) * Math.sin(p) + Math.cos(q) * Math.cos(p) * Math.cos(l), k = Math.sqrt(2 / Math.max(1e-6, 1 + c)); return [k * Math.cos(p) * Math.sin(l), k * (Math.cos(q) * Math.sin(p) - Math.sin(q) * Math.cos(p) * Math.cos(l))]; };
/* Size of the picture. Every view has the same size. */
export const W = 1000, H = 560;
/* f: projection, k: scale, c: the point in the middle of the picture, label: longitude, latitude and side of the words on the map of the world */
export const VIEWS = {
  world: { name: 'World', f: world, k: 200, c: [0, .17] },
  europe: { name: 'Europe', f: around(9, 52), at: [9, 52], k: 1330, c: [.03, -.012], label: [-16, 45, 'end'] },
  'north-america': { name: 'North America', f: around(-96, 41), at: [-96, 41], k: 640, c: [0, .02], label: [-128, 36, 'end'] },
  'asia-pacific': { name: 'Asia and Pacific', f: around(122, 5), at: [122, 5], k: 345, c: [0, -.03], label: [79, -21, 'middle'] },
  africa: { name: 'Africa', f: around(18, 1), at: [18, 1], k: 430, c: [0, 0], label: [3, -14, 'end'] },
  'latin-america': { name: 'Latin America', f: around(-68, -12), at: [-68, -12], k: 400, c: [-.05, .06], label: [-82, -22, 'end'] },
  /* Only for the page about the team */
  atlantic: { f: around(-40, 47), at: [-40, 47], k: 640, c: [-.0, .06] }
};
export const project = (view, lon, lat) => { const v = VIEWS[view], [x, y] = v.f(lon, lat); return [W / 2 + (x - v.c[0]) * v.k, H / 2 - (y - v.c[1]) * v.k]; };
const LISTS = {
  europe: 'AD AL AM AT AZ BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GE GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA XK',
  'north-america': 'CA US GL BM',
  'latin-america': 'AG AR AW BB BO BR BS BZ CL CO CR CU CW DM DO EC GD GT GY HN HT JM KN LC MX NI PA PE PR PY SR SV TT UY VC VE',
  africa: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW'
};
const REGION = new Map(Object.entries(LISTS).flatMap(([r, l]) => l.split(' ').map(c => [c, r])));
/* The region of an entry: of its country, or the one that the entry gives itself. An entry without both is "worldwide". */
export const regionOf = e => e.country ? REGION.get(e.country) || 'asia-pacific' : e.region || 'worldwide';
const names = {};
/* The name of a city in the language of the page */
/* Athens and London are also cities in the USA and in Canada. In languages with Latin letters, these two keep their English name. In other scripts they can have a name of their own, for example "city:Athens, US". */
const CAPITAL = { Athens: 'GR', London: 'GB' };
export const town = (c, code) => { const own = tr(`city:${c}, ${code}`), t = tr(`city:${c}`); return !own.startsWith('city:') ? own : t.startsWith('city:') || (code && CAPITAL[c] && CAPITAL[c] !== code && /^[A-Za-zÀ-ɏḀ-ỿ]/.test(t)) ? c : t; };
/* City and country in the order of the language, for example 英国剑桥 */
export const place = (city, code) => tr('city, country').replace(/country|city/g, w => w === 'city' ? town(city, code) : country(code));
export const country = c => { if (!c) return ''; if (L.cal) return L.dict[`country:${c}`] || c; /* The usual names and not the ones of the technical lists */ if (c === 'CD' && L.locale.startsWith('en')) return 'Democratic Republic of the Congo'; try { if (c === 'HK') return new Intl.DisplayNames(L.locale.split('-u-')[0], { type: 'region', style: 'short' }).of(c); return (names[L.locale] ||= new Intl.DisplayNames(L.locale.split('-u-')[0], { type: 'region' })).of(c); } catch { return c; } };

/* Points that would cover each other move apart. Each one gives half of the way, so the picture stays close to the map. */
export function spread(P, r, gap = 2.5) {
  const at = P.map(p => [...p]);
  for (let n = 0; n < 160; n++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      let dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1], d = Math.hypot(dx, dy); const min = r[i] + r[j] + gap; if (d >= min) continue;
      if (d < .01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; } const s = (min - d) / d * .3; at[i][0] -= dx * s; at[i][1] -= dy * s; at[j][0] += dx * s; at[j][1] += dy * s; moved = true;
    }
    if (!moved) break;
  }
  return at;
}
/* Finds a place for the name of each point, the large points first. A name never covers a point or another name. If there is no space next to the point, a thin line leads to the name. Points without space for a name stay without one. With many points, only the large ones (big) get a line. */
export function names4(points, { size = 17, wide = .53, lines = true } = {}) {
  const taken = points.map(p => [p.x - p.r - 1, p.y - p.r - 1, p.x + p.r + 1, p.y + p.r + 1]), hit = (b, own) => b[0] < 6 || b[2] > W - 6 || b[1] < 6 || b[3] > H - 6 || taken.some((t, i) => i !== own && b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const h = size * .98, D = [[1, 0], [-1, 0], [0, -1], [0, 1], [.75, -.75], [.75, .75], [-.75, -.75], [-.75, .75]];
  return points.map((p, i) => {
    /* A point can bring a second, shorter name for the case that the first one finds no place */
    for (const name of p.names || [p.name]) { const w = width(name) / 6.9 * size * wide + 4;
    for (const far of lines || p.big ? [0, 16, 30, 46, 64, 84] : [0]) for (const [dx, dy] of p.west ? [D[1], D[0], ...D.slice(2)] : D) {
      const g = p.r + 5 + far, x = p.x + dx * g, y = p.y + dy * (g + (dx ? 0 : h * .35)), left = dx > 0 ? x : dx < 0 ? x - w : x - w / 2, box = [left, y - h / 2, left + w, y + h / 2];
      if (hit(box, i)) continue; taken.push(box); return { x, y: y + size * .34, a: dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle', line: far ? [p.x + dx * p.r, p.y + dy * p.r, x - dx * 3, y - dy * (dx ? 3 : h * .5)] : null, name };
    } }
    return null;
  });
}
