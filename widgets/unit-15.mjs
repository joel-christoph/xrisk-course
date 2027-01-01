/* Unit 15: how much a catastrophe in the far future counts today */
import { put, num, sig, range, ref, src, fit, svg, think, thoughts, term, steps, count, L } from './kit.mjs';
/* Rounds to three digits first, so that number and unit fit together. French and Italian count above a thousand billion in billions, Spanish counts below its billón in millions. */
const euro = x => {
  const v = x < 1e6 ? x : +x.toPrecision(3), far = 'zh ja ko', b = L.code === 'es' ? 1e12 : 1e9, t = L.code === 'fr' || L.code === 'it' ? 1e18 : 1e12;
  return v >= 1e6 && steps(v, far) ? term(`${steps(v, far)} euros`) : v >= t ? count(v / 1e12, sig(v / 1e12, 3), 'trillion euros') : v >= b ? count(v / 1e9, sig(v / 1e9, 3), 'billion euros') : v >= 1e6 ? count(v / 1e6, sig(v / 1e6, 3), 'million euros') : v >= 1 ? count(+v.toFixed(v < 100 ? 2 : 0), num(v, v < 100 ? 2 : 0), 'euros') : count(+(v * 100).toPrecision(2), sig(v * 100, 2), 'cents');
};
export default el => {
  const D = 100e12, $ = put(el, `<p>A catastrophe causes damage of <b>100 trillion euros</b>. How much does it count in a decision today? That depends on one number, the discount rate.</p>
<div class="w-row">${range('Discount rate:', 'r', { min: 0, max: 80, value: 30 })}${range('The catastrophe happens in', 't', { min: 10, max: 500, step: 10, value: 200 })}</div>
<div role="status"><p class="small">Its value today</p><p class="big" data-v></p><p data-x style="margin-top:.4rem"></p></div>
<figure><h3>What 100 euros of damage count today</h3><div data-c></div></figure><p class="say" data-l></p>
${think(15, 'rate', 'Which rate would you choose for a decision that protects people in 200 years? Give your reason.')}
${src(`<p>Formula: value today = damage ÷ (1 + rate)<sup>years</sup>. The damage of 100 trillion euros is an example. ${ref('u15-r3', 'Weitzman (2009)')} argues that a small chance of extreme damage can matter more than the discount rate. ${ref('u15-r4', 'Nordhaus (2011)')} finds no general rule for when this method fails.</p>`)}`);
  let r = .03, t = 200; const pv = (r, t) => (1 + r) ** -t;
  const chart = W => { const H = 230, L = 40, B = H - 28, T = Math.max(200, t), X = x => L + (W - L - 10) * x / T, Y = v => B - (B - 14) * v, line = q => Array.from({ length: 101 }, (_, i) => `${X(T * i / 100).toFixed(1)},${Y(pv(q, T * i / 100)).toFixed(1)}`).join(' '); return svg(W, H, `Curve of the value today. At ${num(r * 100, 1)} percent, 100 euros in ${t} years count ${euro(100 * pv(r, t))} today.`, `${[0, .5, 1].map(v => `<path class="gr" d="M${L} ${Y(v)}H${W - 10}"/><text x="${L - 6}" y="${Y(v) + 5}" text-anchor="end">${v * 100}</text>`).join('')}${[0, T / 2, T].map((x, i) => `<text x="${X(x)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${i ? `${num(x)} years` : 'today'}</text>`).join('')}${[.01, .03, .05].map(q => `<polyline points="${line(q)}" style="fill:none;stroke:var(--line);stroke-width:1.5;stroke-dasharray:5 4"/>`).join('')}<polyline class="b" points="${line(r)}" style="stroke-width:3.5"/><circle class="fb" cx="${X(t)}" cy="${Y(pv(r, t))}" r="6"/>${[[.01, '1%', .42, 5, -5, 'start'], [.03, '3%', .155, 5, -5, 'start'], [.05, '5%', .11, -6, 6, 'end']].map(([q, n, at, dx, dy, side]) => `<text x="${X(T * at) + dx}" y="${Y(pv(q, T * at)) + dy}" text-anchor="${side}" style="paint-order:stroke;stroke:var(--paper);stroke-width:4px">${n}</text>`).join('')}`); };
  const re = fit($('[data-c]'), chart), show = () => {
    r = +$('[name=r]').value / 1000; t = +$('[name=t]').value; $('[data-out=r]').textContent = `${num(r * 100, 1)}%`; $('[data-out=t]').textContent = `${t} years`; $('[name=r]').setAttribute('aria-valuetext', `${num(r * 100, 1)} percent`); $('[name=t]').setAttribute('aria-valuetext', `${t} years`);
    const v = pv(r, t); $('[data-v]').textContent = euro(D * v); $('[data-x]').innerHTML = r === 0 ? 'Without discounting, the future counts as much as today.' : `100 euros of damage in ${t} years count as <b>${euro(100 * v)}</b> today.`;
    $('[data-l]').textContent = r === 0 ? 'A rate of zero means that the year of the damage makes no difference.' : `If the same rate applied to people, one person today would count as much as ${sig(1 / v, 3)} people in ${t} years. Would you accept that?`; re();
  };
  $.el.addEventListener('input', e => { if (e.target.type === 'range') show(); }); show(); thoughts($);
};
