/* Group results of the interactive elements. The server and the sample mode use the same functions.
   Input: the replies of all participants. Output: only numbers for the whole group. */
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; }, mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
/* What a reply may contain. Everything else is refused. */
const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
export const KEYS = {
  u4: { ok: v => [10, 65].includes(v?.anchor) && num(v.est, 0, 100) && num(v.x, 0, 15000) && num(v.y, 0, 290000), sum: l => ({ low: median(l.filter(v => v.anchor === 10).map(v => v.est)), high: median(l.filter(v => v.anchor === 65).map(v => v.est)), x: median(l.map(v => v.x)), y: median(l.map(v => v.y)) }) },
  u11: { ok: v => v && Object.entries(v).length <= 7 && Object.entries(v).every(([k, x]) => /^[0-6]$/.test(k) && 'abc'.includes(x)), sum: l => { const same = i => { const c = {}; l.forEach(v => { if (v[i]) c[v[i]] = (c[v[i]] || 0) + 1; }); const n = Object.values(c); return n.length ? Math.max(...n) / n.reduce((a, b) => a + b) : 1; }; return { hard: [0, 1, 2, 3, 4, 5, 6].reduce((a, b) => same(b) < same(a) ? b : a) }; } },
  u12: { ok: v => ['cat', 'cat-ai', 'cat-nuc', 'cat-bio', 'ext', 'ext-ai'].every(k => num(v?.[k], 0, 100)), sum: l => ({ median: Object.fromEntries(['cat', 'cat-ai', 'cat-nuc', 'cat-bio', 'ext', 'ext-ai'].map(k => [k, median(l.map(v => v[k]))])) }) },
  u13: { ok: v => { const x = ['manifesto', 'committee', 'day', 'council', 'indicators'].map(k => v?.[k]); return x.every(n => Number.isInteger(n) && n >= 0 && n <= 10) && x.reduce((a, b) => a + b) === 10; }, sum: l => ({ mean: Object.fromEntries(['manifesto', 'committee', 'day', 'council', 'indicators'].map(k => [k, mean(l.map(v => v[k]))])) }) }
};
/* A result of fewer than five people could show who replied what */
export const MIN = 5;
export const summary = (key, list) => { const k = KEYS[key], l = list.filter(k.ok); return l.length < MIN ? null : { n: l.length, ...k.sum(l) }; };
