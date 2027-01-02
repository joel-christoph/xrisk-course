/* One drawing for each unit, in the language of the course map: a round chart with fine lines and one part in red.
   Code draws every plate from the numbers of the unit. The caption says what it shows and where the numbers come from. */
import { esc } from './html.mjs';

const C = 200, rad = a => (a - 90) * Math.PI / 180, f = x => +x.toFixed(1);
/* Point at the distance r from the centre. The angle 0 is at the top and grows clockwise. */
const at = (r, a, x = C, y = C) => [f(x + r * Math.cos(rad(a))), f(y + r * Math.sin(rad(a)))];
const path = (d, c = 'm') => `<path class="${c}" d="${d}"/>`, dot = ([x, y], r = 4, c = 'd') => `<circle class="${c}" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
const line = (p, q, c) => path(`M${p}L${q}`, c), poly = (l, c) => path(`M${l.map(p => p.map(f).join(' ')).join('L')}`, c);
const arc = (r, a, b, c, x, y) => path(`M${at(r, a, x, y)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${at(r, b, x, y)}`, c);
const ring = (r0, r1, a, b, c) => path(`M${at(r0, a)}L${at(r1, a)}A${r1} ${r1} 0 ${b - a > 180 ? 1 : 0} 1 ${at(r1, b)}L${at(r0, b)}A${r0} ${r0} 0 ${b - a > 180 ? 1 : 0} 0 ${at(r0, a)}Z`, c);
const span = (a, b, s = 1) => Array.from({ length: Math.floor((b - a) / s + 1e-9) + 1 }, (_, i) => a + i * s);
const tip = ([x, y], a, c = 'd') => { const p = (r, w) => [f(x + r * Math.cos(rad(a + w))), f(y + r * Math.sin(rad(a + w)))]; return path(`M${p(9, 0)}L${p(8, 135)}L${p(8, -135)}Z`, c); };

const DRAW = {
  /* Closed circles of time, then a line with the years of the timeline. It ends in 1955. */
  1: () => { const x = 136, y = 252, X = v => 158 + (v - 1800) * 1.28, T = y - 104, turn = s => `<g transform="rotate(-19 200 200)">${s}</g>`; return turn(`${[26, 52, 78, 104].map(r => `<circle class="${r === 104 ? 'm' : 'g2'}" cx="${x}" cy="${y}" r="${r}"/>`).join('')}${line([x, T], [f(X(1955)), T], 'm')}${line([f(X(1955)), T], [384, T], 'g dash')}${[1800, 1805, 1816, 1826, 1850, 1863, 1893, 1914, 1945, 1953].map(v => line([f(X(v)), T - 8], [f(X(v)), T + 8], 'm')).join('')}${dot([X(1955), T], 9, 'h')}`); },
  2: () => { const P = [0, 120, 240].map(a => at(56, a)), id = 'pl2'; return `<defs>${P.map((p, i) => `<clipPath id="${id}${i}"><circle cx="${p[0]}" cy="${p[1]}" r="92"/></clipPath>`).join('')}</defs>${P.map(p => dot(p, 92, 's')).join('')}<g clip-path="url(#${id}0)"><g clip-path="url(#${id}1)"><circle class="h" clip-path="url(#${id}2)" cx="200" cy="200" r="120"/></g></g>${P.map(p => dot(p, 92, 'm')).join('')}`; },
  /* Chance that an event is larger than x, both axes logarithmic: normal distribution and power law with the values of the exercise */
  3: () => { const X = v => 62 + Math.log10(v) * 78, Y = p => 92 - Math.log10(p) * 56, q = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? p : 1 - p; }; return `${span(0, 3).map(i => line([X(10 ** i), 72], [X(10 ** i), 330], 'g')).join('')}${span(0, 4).map(i => line([52, 92 + i * 56], [348, 92 + i * 56], 'g')).join('')}${poly(span(1, 22, .5).filter(v => q((v - 10) / 3) > 6e-5).map(v => [X(v), Y(q((v - 10) / 3))]), 'm')}${poly([[X(1), Y(1)], [X(2.31), Y(1)], [X(2750), Y(1e-4)]], 'hl')}${dot([X(2750), Y(1e-4)], 7, 'h')}`; },
  /* The wheel of fortune with 100 fields. Lines: where it stopped. Red: the median estimates. */
  4: () => { const A = v => v * 3.6; return `${span(0, 99).map(v => line(at(v % 5 ? 156 : 146, A(v)), at(166, A(v)), v % 5 ? 'g' : 'm')).join('')}${[[10, 25], [65, 45]].map(([a, b]) => `${line([C, C], at(140, A(a)), 'm')}${dot(at(140, A(a)), 6)}${arc(112, A(a), A(b) + (b > a ? -6 : 6), 'hl')}${tip(at(112, A(b) + (b > a ? -5 : 5)), A(b) + (b > a ? 90 : -90), 'h')}${line([C, C], at(96, A(b)), 'hl')}`).join('')}${dot([C, C], 7)}`; },
  /* Common cause at the top, domino effect in the middle, feedback in red */
  5: () => { const N = [[200, 82], [106, 176], [200, 176], [294, 176], [142, 286], [258, 286]], to = (a, b, c = 'm') => { const [x, y] = N[a], [u, v] = N[b], L = Math.hypot(u - x, v - y), k = 21 / L, e = [u - (u - x) * k, v - (v - y) * k]; return `${line([f(x + (u - x) * k), f(y + (v - y) * k)], e.map(f), c)}${tip(e, Math.atan2(v - y, u - x) * 180 / Math.PI + 90)}`; }; return `${to(0, 1)}${to(0, 2)}${to(0, 3)}${to(1, 4)}${path('M154 268C172 234 228 234 246 268', 'hl')}${tip([247, 270], 152, 'h')}${path('M246 304C228 338 172 338 154 304', 'hl')}${tip([153, 302], -28, 'h')}${N.map((p, i) => dot(p, i ? 13 : 16, i > 3 ? 'h' : 'd')).join('')}`; },
  /* 36 months with half of the production and stocks for six months */
  6: () => { let s = 6; return `<circle class="g" cx="200" cy="200" r="64"/>${span(0, 35).map(i => { const a = i * 10 + 1.4, b = a + 7.2, k = Math.min(.5, s); s -= k; return `${ring(68, 116, a, b, 'd')}${k ? ring(119, 166, a, b, 's2') : ring(119, 166, a, b, 'hl')}`; }).join('')}`; },
  /* Eleven services, one ring for each. The line ends when the service fails. A full circle is two weeks. */
  7: () => { const S = [0, 0, 8, 24, 24, 168, 168, 72, 96, 72, 336], stops = [0, 1, 4, 8, 24, 48, 72, 96, 168, 336]; return `${span(0, 8).map(i => line(at(52, i * 40), at(178, i * 40), 'g')).join('')}${[...S].sort((a, b) => b - a).map((h, i) => { const r = 172 - i * 11.4, a = stops.indexOf(h) * 40; return `<circle class="g" cx="200" cy="200" r="${f(r)}"/>${a >= 360 ? `<circle class="m w" cx="200" cy="200" r="${f(r)}"/>` : a ? arc(f(r), 0, a, 'm w') : ''}${a < 360 ? dot(at(r, a), 5, 'h') : ''}`; }).join('')}`; },
  /* The cases of the exercise on a spiral of time. One turn is a thousand years, the present is outside. Red: collapse. */
  8: () => { const R = y => 30 + (y + 2300) / 4327 * 140, A = y => (y + 2300) * .36, p = y => at(R(y), A(y)), run = (a, b, c) => poly(span(0, 60).map(i => p(a + (b - a) * i / 60)), c), E = [[-2181, -2055], [-1250, -1100, 1], [-133, -27], [235, 476, 1], [600, 1100], [1050, 1200, 1], [1455, 1487], [1500, 1700], [1789, 1799], [1991, 2027]]; return `${poly(span(-2300, 2027, 20).map(p), 'g2')}${E.map(([a, b, k]) => run(a, b, k ? 'hl w' : 'm w')).join('')}${dot(p(2027), 6)}`; },
  /* Change of temperature over a century: a nuclear winter falls fast, warming rises slowly */
  9: () => { const X = t => 46 + t * 3.1, Y = d => 142 - d * 11, cold = span(0, 60).map(t => [X(t), Y(t < 1.6 ? -14.8 * Math.sin(t / 1.6 * Math.PI / 2) : -14.8 * Math.exp(-(((t - 1.6) / 9) ** 1.25)))]), up = k => t => k * (t / 75) ** 1.35; return `${[5, 0, -5, -10, -15].map(d => line([d ? 62 : 32, Y(d)], [d ? 338 : 368, Y(d)], d ? 'g' : 'm')).join('')}${path(`M${span(0, 100, 4).map(t => `${f(X(t))} ${f(Y(up(3.9)(t)))}`).join('L')}L${span(0, 100, 4).reverse().map(t => `${f(X(t))} ${f(Y(up(2.1)(t)))}`).join('L')}Z`, 's2')}${poly(span(0, 100, 4).map(t => [X(t), Y(up(3)(t))]), 'm')}${poly(cold, 'hl')}${dot([X(1.6), Y(-14.8)], 7, 'h')}`; },
  /* One case infects two others. On the right, the outbreak is found after three steps. */
  10: () => { let s = '', d = ''; const go = (g, a, w) => { const r = g * 26, u = r + 26; for (const k of [-1, 1]) { const b = a + k * w / 4, right = (b + 720) % 360 < 180; if (g > 5 || (right && g > 2)) continue; s += path(`M${at(r, a)}C${at(r + 13, a)} ${at(r + 13, b)} ${at(u, b)}`, g < 3 ? 'm' : 'g2'); d += dot(at(u, b), g < 3 ? 5 : g < 5 ? 3.2 : 2.4); go(g + 1, b, w / 2); } }; s += path(`M${at(26, 270)}L${at(26, 90)}`, 'm'); d += dot(at(26, 270), 5) + dot(at(26, 90), 5); go(1, 270, 180); go(1, 90, 180); return `${[2, 3, 4, 5, 6].map(i => `<circle class="g" cx="200" cy="200" r="${i * 26}"/>`).join('')}${s}${arc(92, 3, 177, 'hl')}${d}${dot([C, C], 8)}`; },
  /* The boat race: the track with its finish line, the targets and the path of the boat that never arrives */
  11: () => `${path('M96 312C48 236 62 118 158 96S330 96 340 176 300 300 236 312', 'm')}${path('M128 288C96 232 104 146 172 128S298 128 306 180 276 268 228 280', 'g')}${[0, 1, 2, 3, 4].map(i => path(`M${230 + (i % 2) * 7} ${280 + i * 7}h7v7h-7z`, 'd')).join('')}${line([90, 318], [134, 284], 'm')}${span(0, 5).map(i => `<ellipse class="hl t" cx="${288 + i * 1.6}" cy="${142 - i * 1.2}" rx="${44 + i * 1.8}" ry="${36 - i * 1.4}" transform="rotate(${i * 9} 290 140)"/>`).join('')}${[[258, 116], [326, 128], [292, 176]].map(p => dot(p, 6)).join('')}${path('M112 300C70 232 78 134 164 112C208 100 240 100 256 112', 'hl')}`,
  /* The cone of futures: possible, plausible, probable */
  12: () => { const O = [44, 218], end = (a, r = 292) => [f(O[0] + r * Math.cos(a)), f(O[1] - r * Math.sin(a))]; return `${[[.5, 'g'], [.33, 'm'], [.16, 's2']].map(([w, c]) => { const m = .1, A = end(m + w), B = end(m - w); return path(`M${O}L${A}A292 292 0 0 1 ${B}Z`, c); }).join('')}${[90, 158, 225].map(r => { const A = end(.6, r), B = end(-.4, r); return path(`M${A}A${r} ${r} 0 0 1 ${B}`, 'g'); }).join('')}${path(`M${O}C130 214 176 204 214 172S290 118 ${end(.4)}`, 'hl')}${dot(end(.4), 7, 'h')}${dot(O, 7)}`; },
  /* A parliament. The lower half: people who are not born yet and have no seats. Red: the five institutions that Caney proposes. */
  13: () => span(0, 5).map(i => { const r = 66 + i * 21, n = 9 + i * 3; return span(0, n - 1).map(k => { const a = -84 + 168 * k / (n - 1); return dot(at(r, a), 5.2) + dot(at(r, 180 - a), 5.2, i === 0 && k > 1 && k < 7 ? 'h' : 'm'); }).join(''); }).join(''),
  /* Eight risks. Inner ring: is there a binding rule? Outer ring: does somebody check it? Red: neither a treaty nor a common framework on the dangers. */
  14: () => { const R = ['pp', 'yy', 'yn', 'yp', 'nn', 'py', 'x', 'x']; return `${R.map((v, i) => { const a = i * 45 + 2.5, b = a + 40, cell = (r0, r1, k) => k === 'y' ? ring(r0, r1, a, b, 'd') : k === 'p' ? ring(r0, r1, a, b, 'm') + ring(r0, r1, a, a + 20, 's3') : ring(r0, r1, a, b, 'm'); return v === 'x' ? ring(62, 112, a, b, 'hl') + ring(118, 168, a, b, 'hl') : cell(62, 112, v[0]) + cell(118, 168, v[1]); }).join('')}`; },
  /* What 100 euros of damage count today, for rates from 0 to 7 percent */
  15: () => { const X = t => 58 + t * 1.42, Y = v => 312 - v * 214; return `${[0, 50, 100, 150, 200].map(t => line([X(t), 84], [X(t), 316], 'g')).join('')}${line([46, 312], [354, 312], 'm')}${[0, .005, .01, .02, .05, .07].map(r => poly(span(0, 200, 5).map(t => [X(t), Y((1 + r) ** -t)]), 'm')).join('')}${poly(span(0, 200, 4).map(t => [X(t), Y(1.03 ** -t)]), 'hl')}${dot([X(200), Y(1.03 ** -200)], 7, 'h')}`; },
  /* One event, seen through four glasses */
  16: () => { const id = 'pl16', P = [45, 135, 225, 315].map(a => at(72, a)); return `<defs>${P.map((p, i) => `<clipPath id="${id}${i}"><circle cx="${p[0]}" cy="${p[1]}" r="92"/></clipPath>`).join('')}</defs>${P.map((p, i) => `<g clip-path="url(#${id}${i})"><g transform="rotate(${i * 45 + 10} ${p[0]} ${p[1]})">${span(-88, 88, 16).map(d => line([p[0] - 100, f(p[1] + d)], [p[0] + 100, f(p[1] + d)], 'g2')).join('')}</g></g>${dot(p, 92, 'm')}`).join('')}${dot([C, C], 12, 'h')}`; }
};
/* What the plate shows, with the reading that the numbers come from: [text, id of the reading, unit of the reading]. Without an id, the numbers are an example, or the text says which readings they come from. */
export const CAPTION = {
  1: ['Some traditions describe time as a circle. The line shows when writers and scientists in Europe and North America began to expect the end of humanity, up to the manifesto of 1955.', 'u2-r1', 2],
  2: ['A risk needs a hazard, exposure and vulnerability at the same time.', 'u2-r2'],
  3: ['How likely is a larger event? The thin tail ends soon. The fat tail goes on. The numbers are those of the exercise.', ''],
  4: ['A wheel of fortune stops at a random number. Can this number change an estimate?', 'u4-r2'],
  5: ['Three ways in which crises are linked: a common cause, a domino effect and a feedback loop.', 'u5-r1'],
  6: ['If half of the harvest is lost and the stocks last for six months, food is missing after a year.', 'u6-r5'],
  7: ['Eleven services in a long blackout. Each line ends when the service fails. A full circle is two weeks; the first day takes almost half of it.', 'u7-r1'],
  8: ['Four thousand years as a spiral, one turn for each thousand. Red marks a collapse, the other thick lines a crisis that ended in change or recovery. Cases: Tainter\u00a0(2006), Turchin and Korotayev\u00a0(2020), Kemp\u00a0(2025)', ''],
  9: ['A nuclear winter comes within two years. Warming takes many decades. Both change the temperature of the Earth. Cooling: Xia et\u00a0al.\u00a0(2022). Warming: Kemp et\u00a0al.\u00a0(2022)', ''],
  10: ['An example: each case infects two others. On the right, the outbreak is found early.', ''],
  11: ['An AI plays a boat race. It collects points on the way and never reaches the finish.', 'u11-r5'],
  12: ['Futures that are possible, plausible and probable. One of them will happen.', ''],
  13: ['A parliament. People who are not born yet have no seats (lower half). Five institutions could speak for them (red).', 'u13-r2'],
  14: ['Eight risks. Inner ring: do rules bind states? Outer ring: does somebody check? Red: no treaty and no worldwide framework covers autonomous weapons or the safety of advanced AI.', 'u13-r1', 13],
  15: ['How much a loss in the next 200 years counts today, for seven discount rates from 0 to 7 percent. The red line is 3 percent.', ''],
  16: ['One event, seen from four points of view: Whyte, Escobar, Chakrabarty and Mbembe.', '']
};
/* ticks: the mark on the frame shows the number of the unit on a dial with 16 hours */
export function plate(n, { cls = '', label = '' } = {}) {
  const dial = span(1, 16).map(i => line(at(i === n ? 178 : 184, i * 22.5), at(i === n ? 198 : 192, i * 22.5), i === n ? 'hl' : 'g')).join('');
  return `<svg class="plate${cls ? ` ${cls}` : ''}" viewBox="0 0 400 400" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'} focusable="false"><circle class="fr" cx="200" cy="200" r="188"/><g class="dial">${dial}</g>${DRAW[n]()}</svg>`;
}
