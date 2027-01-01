/* Unit 5: three ways in which crises are linked. First recognize them, one case after the other, then draw your own crisis. */
import { put, ref, src, esc, get, set, later, keep, kept, cards } from './kit.mjs';
import { tr } from '../lib/lang.mjs';
const L = { c: ['Common cause', 'One stress or one event hits several systems at the same time.'], d: ['Domino effect', 'A crisis in one system starts a crisis in another one.'], f: ['Feedback', 'Two crises make each other worse again and again.'] };
const Q = [
  ['Russia invades Ukraine. The war and the sanctions start two crises at once: one in the supply of energy and one in the supply of food.', 'c', 'One event starts crises in two systems at the same time. The article calls this a common trigger.'],
  ['A pandemic overloads the hospitals. Because the hospitals are overloaded, more people fall ill.', 'f', 'Each crisis makes the other one worse.'],
  ['During the pandemic, governments spend a lot of money. Later, prices rise.', 'd', 'The reaction to one crisis starts a crisis in the economy.'],
  ['The population becomes older. Hospitals have more patients while the economy has fewer workers.', 'c', 'One slow stress weakens two systems at once.'],
  ['Conflicts prevent states from acting on the climate. A warmer climate causes new conflicts.', 'f', 'The effect returns to where it began.']
];
export default el => {
  const st = get().w?.u5 || {}, ids = ['crisis', 'cause', 'next', 'back'], n = Q.length, old = kept('u5q'), first = Array.isArray(old) ? old : []; /* first: was the first try right? */
  const $ = put(el, `<p>Lawrence et al. describe three ways in which crises are linked. Which one do you see in each case?</p><dl class="w-row" data-kinds hidden>${Object.values(L).map(([t, x]) => `<div><dt><b class="ui">${t}</b></dt><dd class="small">${x}</dd></div>`).join('')}</dl>
<div data-card></div><div class="w-year" data-end hidden><p class="big" tabindex="-1"></p><p><button type="button" class="quiet-b" data-again>Start again</button></p></div>
<details class="w-all"><summary>Show all cases</summary><ul>${Q.map(([t, k, why]) => `<li><p>${t}</p><p class="small"><span class="tag">${L[k][0]}</span> <span>${why}</span></p></li>`).join('')}</ul></details>
<h3>Now map a crisis of your choice</h3><div data-map></div><form class="f2">${[['crisis', 'The crisis', 'For example: a drought'], ['cause', 'A common cause that also weakens another system', ''], ['next', 'A crisis that it starts (domino)', ''], ['back', 'How this second crisis makes the first one worse (feedback)', '']].map(([k, t, p]) => `<div class="field"><label for="u5-${k}">${t}</label><input type="text" id="u5-${k}" maxlength="80" value="${esc(st[k] || '')}" placeholder="${p}"></div>`).join('')}</form><p class="saved small" role="status"></p>
${src(`<p>Source: ${ref('u5-r1', 'Lawrence et al. (2024)')}. The cases follow examples from this article (figures 6 and 7) in simpler words. Your own map stays in this browser and appears under “My notes”.</p>`)}`);
  /* A wrong answer leads to a question, not to the solution. The card stays open until the student finds the kind of link. */
  let tries = 0; const end = focus => { const p = $('[data-end] p'); $('[data-end]').hidden = $('[data-kinds]').hidden = false; p.textContent = `${first.filter(Boolean).length} of ${n} right at the first try`; if (focus) p.focus(); };
  cards($('[data-card]'), {
    n, at: first.length, end, count: i => `Case ${i + 1} of ${n}`, ask: i => `<p>${Q[i][0]}</p>`, group: 'Kind of link', cls: 'seg w-who three', choices: () => Object.entries(L).map(([k, [t, x]]) => [k, `<span><b>${t}</b> <span>${x}</span></span>`]),
    reply: (i, v) => { if (v !== Q[i][1]) { tries++; return [false, `<p><b class="err">Look again.</b> ${L[v][1]} Does this happen here?</p>`, true]; } first[i] = !tries; tries = 0; keep('u5q', first); return [true, `<p><b class="good">Correct.</b> ${Q[i][2]}</p>`]; },
    more: i => i === n - 1 ? 'Result' : 'Next case'
  });
  $('[data-again]').addEventListener('click', () => { keep('u5q', []); $.el.remove(); import('./unit-05.mjs').then(m => { m.default(el); el.querySelector('[data-card] [tabindex]').focus(); }); });
  /* The map is there from the beginning, so that the four fields make sense. A box without a text shows its role. The words of the student stay as they are in every language. */
  const v = k => $(`#u5-${k}`).value.trim();
  const draw = () => { const m = Object.fromEntries(ids.map(k => [k, v(k)])), node = (k, role, c = '') => m[k] ? `<div class="w-node ${c}" translate="no">${esc(m[k])}</div>` : `<div class="w-node ${c} open">${role}</div>`; $('[data-map]').innerHTML = `<div class="w-net">${node('cause', L.c[0], 'c')}<p class="small w-arr"><span aria-hidden="true">↓ </span>adds to</p><div class="w-loop"><div class="w-two">${node('crisis', 'The crisis', 'main')}<p class="small w-arr"><span class="vh" translate="no">${esc(m.crisis)} </span>starts <span aria-hidden="true">→</span></p>${node('next', L.d[0])}</div><p class="small w-back"><span aria-hidden="true">↩ </span>${m.back ? `<span translate="no">${esc(m.back)}</span>` : L.f[0]}</p></div></div>`; return m; };
  $('form').addEventListener('submit', e => e.preventDefault());
  let m; const save = later(() => { set(s => { (s.w ||= {}).u5 = m; s.notes ||= {}; m.crisis ? s.notes['u5-w-map'] = { about: tr('My map of a crisis'), at: Date.now(), text: [`${tr('Crisis')}: ${m.crisis}`, m.cause && `${tr('Common cause')}: ${m.cause}`, m.next && `${tr('Domino effect')}: ${m.next}`, m.back && `${tr('Feedback')}: ${m.back}`].filter(Boolean).join('\n') } : delete s.notes['u5-w-map']; }); $.el.querySelector('.saved').textContent = 'Saved in this browser'; }, 600); $('form').addEventListener('input', () => { m = draw(); save(); }); draw();
};
