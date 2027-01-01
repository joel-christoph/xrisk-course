/* Unit 3: one extreme event changes the average of a fat-tailed series */
import { put, num, sig, range, ref, src, fit, svg } from './kit.mjs';
const normal = () => { let x; do x = 10 + 3 * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); while (x <= 0); return x; };
export default el => {
  let A = [], B = [], alpha = 1.3;
  const pareto = () => 10 * (alpha - 1) / alpha * (1 - Math.random()) ** (-1 / alpha);
  const $ = put(el, `<p>Each draw is the damage of one event. In both series, the average over a very long time is 10. Draw some events and watch how each average develops.</p>
<p class="acts">${[1, 10, 100, 1000].map(n => `<button type="button" class="btn line small-b" data-n="${n}">Draw ${num(n)}</button>`).join('')}<button type="button" class="quiet-b" data-reset>Start again</button></p>
<div class="w-row"><figure><h3>Thin tail</h3><div data-a></div><p class="small" data-ta></p></figure><figure><h3>Fat tail</h3><div data-b></div><p class="small" data-tb></p></figure></div>
${range('How fat is the tail?', 'alpha', { min: 0, max: 100, value: 75 })}
<p class="say" role="status"></p>
${src(`<p>Example: The numbers come from a random generator. Thin tail: normal distribution. Fat tail: Pareto distribution, a power law. ${ref('u3-r3', 'Cirillo and Taleb (2020)')} looked at the deaths in 72 epidemics and pandemics since 429 BCE. They found a tail so fat that the largest events decide the average. It is even fatter than the fattest tail in this exercise, so an average of past epidemics says little about the future.</p>`)}`);
  const run = x => { let s = 0; return x.map((v, i) => (s += v) / (i + 1)); };
  /* Above: every event as a bar, compared with the largest one of its series. If there are more events than bars, each bar shows the largest event of its part. Below: the average so far, in the same scale for both series. */
  const draw = (x, cls, top, label) => W => {
    const T = 92, H = T + 162, m = run(x), n = Math.max(10, x.length), wide = (W - 40) / n, X = i => 34 + wide * (i + 1), Y = v => H - 24 - 118 * Math.min(1, v / top), step = Math.max(1, Math.floor(m.length / 500)), pts = m.map((v, i) => i % step && i !== m.length - 1 ? '' : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean);
    const best = x.length ? x.reduce((k, v, i) => v > x[k] ? i : k, 0) : -1, per = Math.max(1, Math.ceil(3 / wide)), bars = []; for (let i = 0; i < x.length; i += per) bars.push(x.slice(i, i + per).reduce((k, v, j) => v > x[k] ? i + j : k, i));
    const bar = i => `M${(X(i) - wide / 2).toFixed(1)} 78V${(78 - Math.max(1, 52 * x[i] / x[best])).toFixed(1)}`;
    return svg(W, H, `${label}. ${x.length ? `Draws: ${num(x.length)}. Average: ${sig(m.at(-1), 3)}` : 'No draws yet'}`, `<text x="34" y="13">Damage of each event</text>${x.length ? `<text x="28" y="38" text-anchor="end" style="font-size:.86em">${x[best] >= 1e4 ? new Intl.NumberFormat('en', { notation: 'compact' }).format(x[best]) : sig(x[best], 2)}</text><path class="ax" d="M30 26.500h4"/><path d="${bars.map(bar).join('')}" style="fill:none;stroke:var(--line);stroke-width:${Math.max(1.6, Math.min(9, wide * .6)).toFixed(1)}"/><path d="${bar(best)}" style="stroke:var(--${cls === 'a' ? 'navy' : 'red'});stroke-width:${Math.max(3, Math.min(9, wide * .6)).toFixed(1)}"/>` : ''}<path class="ax" d="M34 78.5H${W - 6}"/><text x="34" y="${T + 13}">Average so far</text><path class="gr" d="M34 ${Y(10)}H${W - 6}" stroke-dasharray="4 4"/><text x="0" y="${Y(10) + 5}">10</text><text x="0" y="${Y(top) + 12}">${num(top)}</text><path class="ax" d="M34 ${H - 24}H${W - 6}"/><text x="${W - 6}" y="${H - 6}" text-anchor="end">${num(n)} draws</text>${pts.length > 1 ? `<polyline class="${cls}" points="${pts.join(' ')}"/>` : ''}${x.length ? `<circle class="f${cls}" cx="${X(x.length - 1)}" cy="${Y(m.at(-1))}" r="4.5"/>` : ''}`);
  };
  let ra, rb; const facts = x => { if (!x.length) return 'No draws yet'; const s = x.reduce((a, b) => a + b, 0), m = Math.max(...x); return `<span>Average: <b>${sig(s / x.length, 3)}</b></span><br><span>Largest event: <b>${sig(m, 3)}</b>, that is ${num(m / s * 100, 1)}% of all damage</span>`; };
  const show = () => {
    const top = Math.max(20, ...run(A), ...run(B)) * 1.08; fA = draw(A, 'a', top, 'Thin tail'); fB = draw(B, 'b', top, 'Fat tail'); ra(); rb(); $('[data-ta]').innerHTML = facts(A); $('[data-tb]').innerHTML = facts(B);
    $('[data-out=alpha]').textContent = alpha < 1.2 ? 'very fat' : alpha < 1.6 ? 'fat' : alpha < 2.3 ? 'less fat' : 'almost thin';
    const say = $('.say'); if (B.length < 2) { say.textContent = ''; return; } const m = run(B), i = B.indexOf(Math.max(...B)), before = i ? m[i - 1] : 0, now = m.at(-1);
    say.textContent = i && m[i] - before > 1 ? `In draw ${num(i + 1)} with the fat tail, the damage was ${sig(B[i], 3)}. This one event raised the average from ${sig(before, 2)} to ${sig(m[i], 2)}.` : B.length >= 100 && now < 9 ? `After ${num(B.length)} events, the average with the fat tail is ${sig(now, 2)}. It looks harmless because the event that brings it to 10 has not happened yet.` : `The average with the fat tail is ${sig(now, 2)} at the moment. Draw more events and wait for a very large one.`;
  };
  let fA = () => '', fB = () => ''; ra = fit($('[data-a]'), w => fA(w)); rb = fit($('[data-b]'), w => fB(w)); show();
  $.el.addEventListener('click', e => { const n = +e.target.dataset?.n; if (n) { for (let i = 0; i < n && A.length < 20000; i++) { A.push(normal()); B.push(pareto()); } show(); } $.all('[data-n]').forEach(b => { b.disabled = A.length >= 20000; }); if (A.length >= 20000 && n) $('.say').textContent += ' This exercise stops at 20,000 draws.'; if (e.target.dataset?.reset != null) { A = []; B = []; $.all('[data-n]').forEach(b => { b.disabled = false; }); show(); } });
  $('input').addEventListener('input', e => { alpha = 3 - e.target.value / 100 * 1.9 - (e.target.value > 60 ? (e.target.value - 60) / 40 * -.0 : 0); alpha = Math.max(1.1, Math.round((1.1 + 1.9 * (1 - e.target.value / 100) ** 1.6) * 100) / 100); const n = B.length; B = Array.from({ length: n }, pareto); show(); });
};
