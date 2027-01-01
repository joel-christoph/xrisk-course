/* Drawings for the two simulations, in the same language as the drawings of the units: thin lines, one part in red. They are our own and show an idea, not the platform of a provider. */
const f = x => +x.toFixed(1);
/* Story lines over nine days. Each number is a height. A line that ends has no next number. */
const TREE = [[0, -1.6], [0, 1.3], [-1.6, -2.5], [-1.6, -.8], [1.3, .5], [1.3, 2.4], '|', [-2.5, -3], [-.8, -1.5], [-.8, -.2], [.5, .9], '|', [-1.5, -2.3], [-1.5, -1.1], [.9, .3], [.9, 1.8], '|', [-2.3, -2.8], [.3, -.4], [.3, .7], [1.8, 2.3], '|', [-2.8, -3.2], [-2.8, -2.1], [.7, .6], [2.3, 1.7], [2.3, 3], '|', [-2.1, -1.3], [-2.1, -2.6], [.6, 0], [.6, 1.1], [3, 2.7], '|', [-2.6, -3], [-2.6, -1.8], [1.1, .8], [2.7, 2.2], [2.7, 3.2]];
function story() {
  /* The first six pairs belong to the first two days */
  const days = [[TREE[0], TREE[1]], TREE.slice(2, 6)]; let d = []; for (const e of TREE.slice(7)) e === '|' ? (days.push(d), d = []) : d.push(e); days.push(d);
  const X = i => 40 + i * 65, Y = v => 200 + v * 50, red = [[0, 1.3], [1.3, .5], [.5, .9], [.9, .3], [.3, .7], [.7, .6], [.6, 1.1], [1.1, .8]], has = (l, [a, b]) => l.some(([p, q]) => p === a && q === b); let lines = '', hot = '', dots = `<circle class="d" cx="${X(0)}" cy="${Y(0)}" r="7"/>`;
  days.forEach((l, i) => l.forEach(([a, b]) => { const x = X(i), y = Y(a), u = X(i + 1), v = Y(b), p = `M${x} ${f(y)}C${x + 34} ${f(y)} ${u - 34} ${f(v)} ${u} ${f(v)}`, r = has([red[i]], [a, b]), last = i === days.length - 1, goes = last || days[i + 1].some(([q]) => q === b); r ? hot += `<path class="hl" d="${p}"/>` : lines += `<path class="m" d="${p}"/>`; dots += `<circle class="${r ? 'h' : goes ? 'd' : 'o'}" cx="${u}" cy="${f(v)}" r="${r ? 7 : goes ? 5 : 5.5}"/>`; }));
  return `<g class="g-l">${days.map((_, i) => `<path class="g" d="M${X(i + 1)} 30V370"/>`).join('')}</g>${lines}${hot}${dots}`;
}
/* Teams around one table. Every pair can talk. One pair has a deal. */
function table() {
  const n = 7, P = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [300 + 158 * Math.cos(a), 200 + 158 * Math.sin(a)]; }), at = ([x, y]) => `${f(x)} ${f(y)}`, bow = (a, b, k) => `M${at(a)}Q${at([300 + ((a[0] + b[0]) / 2 - 300) * k, 200 + ((a[1] + b[1]) / 2 - 200) * k])} ${at(b)}`;
  let l = ''; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!(i === 1 && j === 4)) l += `<path class="${(i + j) % 3 ? 'g2' : 'm'}" d="${bow(P[i], P[j], .55)}"/>`;
  return `<circle class="g" cx="300" cy="200" r="158"/><circle class="g" cx="300" cy="200" r="181"/>${l}<path class="hl w" d="${bow(P[1], P[4], .55)}"/>${P.map((p, i) => `<circle class="${i === 1 || i === 4 ? 'h' : 'd'}" cx="${f(p[0])}" cy="${f(p[1])}" r="${i === 1 || i === 4 ? 13 : 11}"/>`).join('')}`;
}
const SCENE = { parevo: [story, 'Story lines over nine days. Some end, others continue.'], 'intelligence-rising': [table, 'Teams around one table. Two of them have a deal.'] };
export const scene = id => SCENE[id] ? `<svg class="plate scene" viewBox="0 0 600 400" aria-hidden="true" focusable="false">${SCENE[id][0]()}</svg>` : '';
export const sceneText = id => SCENE[id]?.[1] || '';
