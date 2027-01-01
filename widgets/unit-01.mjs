/* Unit 1: how people came to see human extinction as possible. The student puts events on a timeline. */
import { put, ref, src, keep, kept, cards } from './kit.mjs';
const E = [
  ['Ancient myths', 'm', 'A flood destroys the world in the Epic of Gilgamesh and in many other stories. Some people always survive. After the end, the world begins again.'],
  ['Around 1800', 's', 'Georges Cuvier shows with fossils that whole species have died out. If this happens to animals, it can happen to humans.'],
  ['1805', 'l', '“The Last Man” by Jean-Baptiste Cousin de Grainville appears, a novel about the end of humanity.'],
  ['1816', 'l', 'After the eruption of the volcano Tambora, the summer is cold and dark. Lord Byron writes the poem “Darkness”: the sun goes out and all people die.'],
  ['1826', 'l', 'Mary Shelley’s novel “The Last Man” describes a worldwide plague. At the end, only one person is left.'],
  ['1850s', 's', 'Physicists formulate the second law of thermodynamics. The Earth cannot stay habitable for ever.'],
  ['1863', 'l', 'Samuel Butler asks in “Darwin among the Machines” whether machines will take the place of humans.'],
  ['1893', 'l', 'H. G. Wells publishes the essay “On Extinction”. “The Extinction of Man” follows soon after.'],
  ['1914', 'p', 'H. G. Wells imagines atomic bombs in “The World Set Free”, 31 years before the first one explodes.'],
  ['1945', 'p', 'Atomic bombs destroy Hiroshima and Nagasaki. Scientists who worked on the bomb start the Bulletin of the Atomic Scientists.'],
  ['1947', 'p', 'The Bulletin shows the Doomsday Clock for the first time. It shows seven minutes to midnight.'],
  ['1953', 'p', 'After the first tests of hydrogen bombs, the Doomsday Clock shows two minutes to midnight.'],
  ['1955', 'p', 'Bertrand Russell presents a manifesto that Albert Einstein signed shortly before his death. It warns that a war with such bombs could end the human race.']
];
const K = { m: 'Myth', s: 'Science', l: 'Literature', p: 'Weapons and politics' };
/* The event that is there from the beginning, then the others. The first ones are easy, the last one has the smallest gap. The list above is in the order of time. */
const FIRST = 9, NEXT = [4, 8, 1, 6, 11, 2], year = i => E[i][0].match(/\d{4}/)[0];
export default el => {
  const old = kept('u1'), won = Array.isArray(old) ? old : [], n = NEXT.length, on = k => [FIRST, ...NEXT.slice(0, k)].sort((a, b) => a - b);
  const row = (i, now) => { const [y, k, t] = E[i]; return `<li data-kind="${k}"${i === now ? ' class="now"' : ''}><span class="y">${y}</span><div><p>${t}</p><p class="small">${K[k]}</p></div></li>`; };
  const $ = put(el, `<div class="stack" data-game><p>How old is the idea that humanity can end? One event is already on the timeline. Put six others in their place.</p><div data-card></div><ol class="w-tl w-line" data-line></ol><p><button type="button" class="quiet-b" data-all>Show the timeline</button></p></div>
<div class="stack" data-end hidden><h3 class="big" data-score tabindex="-1"></h3><p class="say" data-sum tabindex="-1">In the myths, humanity always comes back. Science first shows that species can disappear for ever. After 1945, people see that they can cause this end themselves.</p><div class="seg" role="group" aria-label="Show only"><button type="button" data-k="" aria-pressed="true">All</button>${Object.entries(K).map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="false">${t}</button>`).join('')}</div><ol class="w-tl w-line">${E.map((e, i) => row(i)).join('')}</ol><p><button type="button" class="quiet-b" data-again>Start again</button></p></div>
${src(`<p>Sources: ${ref('u1-r3', 'Beard and Bronson (2023)')}, ${ref('u1-r2', 'Russell and Einstein (1955)')} and ${ref('u2-r1', 'Beard and Torres (2024)').replace('#u2-r1', '../2/#u2-r1')} in Unit 2. The selection is short. It shows mostly European and American voices, a limit that Unit 16 discusses.</p>`)}`);
  const line = (k, now) => { $('[data-line]').innerHTML = on(k).map(i => row(i, now)).join(''); };
  const end = focus => { const h = $('[data-score]'); $('[data-game]').hidden = true; $('[data-end]').hidden = false; h.hidden = won.length < n; h.textContent = `${won.filter(Boolean).length} of ${n} in the right place`; if (focus) (h.hidden ? $('[data-sum]') : h).focus(); };
  cards($('[data-card]'), {
    n, at: won.length, end, count: i => `Event ${i + 1} of ${n}`, ask: i => `<p>${E[NEXT[i]][2]}</p>`, group: 'Place on the timeline',
    choices: i => { const y = on(i).map(year); return [...y, ''].map((t, j) => [j, j === 0 ? `before ${t}` : t ? `${y[j - 1]} to ${t}` : `after ${y[j - 1]}`]); },
    reply: (i, v) => { const right = on(i).filter(x => x < NEXT[i]).length; won[i] = +v === right; keep('u1', won); line(i + 1, NEXT[i]); if (i === n - 1) $('[data-all]').hidden = true; return [won[i], `<div class="w-year"><p class="big">${E[NEXT[i]][0]}</p><p><b class="${won[i] ? 'good' : 'err'}">${won[i] ? 'Correct.' : right < v ? 'Earlier than you thought.' : 'Later than you thought.'}</b></p></div>`]; },
    more: i => i === n - 1 ? 'Show the timeline' : 'Next event'
  });
  line(won.length);
  $.el.addEventListener('click', e => {
    if (e.target.closest('[data-all]')) end(true);
    if (e.target.closest('[data-again]')) { keep('u1', []); $.el.remove(); import('./unit-01.mjs').then(m => { m.default(el); el.querySelector('[tabindex]').focus(); }); }
    const b = e.target.closest('[data-k]'); if (b) { $.all('[data-k]').forEach(x => x.setAttribute('aria-pressed', x === b)); $.all('[data-end] [data-kind]').forEach(l => { l.hidden = Boolean(b.dataset.k) && l.dataset.kind !== b.dataset.k; }); }
  });
};
