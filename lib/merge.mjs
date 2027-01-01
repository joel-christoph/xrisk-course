/* If somebody else has published in the meantime, both changes are kept. Only where both changed the same field, the newer one counts. */
export const format = o => JSON.stringify(o, null, 2) + '\n';
export function merge(was, now, theirs) {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b); if (eq(was, theirs) || theirs == null) return now; if (eq(was, now)) return theirs;
  const obj = x => x && typeof x === 'object' && !Array.isArray(x), ids = a => Array.isArray(a) && a.every(x => x && typeof x === 'object' && 'id' in x);
  if (obj(was) && obj(now) && obj(theirs)) { const out = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(now)])) { const inWas = k in was, inNow = k in now, inThem = k in theirs; if (!inNow && inWas) continue; if (!inThem && inWas && eq(was[k], now[k])) continue; out[k] = !inNow ? theirs[k] : !inThem ? now[k] : merge(was[k], now[k], theirs[k]); } return out; }
  if (ids(was) && ids(now) && ids(theirs)) { const g = a => new Map(a.map(x => [x.id, x])), W = g(was), N = g(now), H = g(theirs), out = now.filter(x => H.has(x.id) || !W.has(x.id)).map(x => H.has(x.id) && W.has(x.id) ? merge(W.get(x.id), x, H.get(x.id)) : x); theirs.forEach((x, i) => { if (!W.has(x.id) && !N.has(x.id)) out.splice(i, 0, x); }); return out; }
  return now;
}
