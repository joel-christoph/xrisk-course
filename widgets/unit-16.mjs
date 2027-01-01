/* Unit 16: one event, four views. The student hears the event in four parts and chooses who would speak first, then sees all four views next to each other. */
import { put, ref, src, think, thoughts, keep, kept, cards, term } from './kit.mjs';
const V = {
  whyte: ['Kyle Whyte', 'The catastrophe is not new', 'In this region lived Native people who had lost their land through colonial treaties. For them, the end of a world had already happened. Climate change continues this history.', 'In 2016, The New York Times called the inhabitants the first American “climate refugees”. Whose earlier losses does this phrase hide?', 'u16-r4', 'Whyte (2018)'],
  escobar: ['Arturo Escobar', 'Who designs the new place?', 'The community had its own plan for a common village. An authority then planned separate houses for individual households. Escobar would ask why a community cannot design its own future.', 'What would the new place look like if the inhabitants had the last word?', 'u16-r3', 'Escobar (2018)'],
  chakrabarty: ['Dipesh Chakrabarty', 'Humans as a force of nature', 'The sea rises because humanity as a whole has changed the planet. No single oil company or state has planned it. The event belongs to the history of a species and also to the history of capital and power.', 'Does the word “humanity” explain the event, or does it hide who caused it?', 'u16-r6', 'Chakrabarty (2009)'],
  mbembe: ['Achille Mbembe', 'Who is protected and who is left?', 'The authorities extended the dikes for other places. For the island, they found the protection too expensive. Such a decision determines who can stay and who has to go.', 'Which other places does such a calculation give up today?', 'u16-r7', 'Mbembe (2003)']
};
/* The event in four parts, each with the view that says most about it. This choice is ours. */
const P = [
  ['chakrabarty', 'Isle de Jean Charles is a narrow island on the coast of Louisiana in the USA. Since the 1950s, it has lost 98% of its land. Canals of the oil industry, storms and the rising sea caused the loss.'],
  ['whyte', 'Most inhabitants belong to the Jean Charles Choctaw Nation. Their ancestors came to the island around 1840.'],
  ['mbembe', 'In 2016, the government gave 48 million dollars to resettle the inhabitants.'],
  ['escobar', 'The tribe wanted to come together again in a new village. The state then changed the plan: it built homes for 37 households. People who had left the island before August 2012 can only get an empty plot and pay for a house themselves. In 2018, the chief asked the government to take the money back.']
];
export default el => {
  const ks = Object.keys(V), old = kept('u16'), mine = Array.isArray(old) ? old : [], n = P.length;
  const $ = put(el, `<div class="stack" data-talk><p>Imagine four thinkers at one table. You read them a true story in four parts. Who would speak first after each part?</p><div data-card></div><p><button type="button" class="quiet-b" data-all>Show the event and all four views</button></p></div>
<div class="stack" data-end hidden><section class="box stack"><h3 tabindex="-1">The event</h3><p>${P.map(p => p[1]).join(' ')}</p></section><ul class="w-four">${ks.map(k => { const [a, t, x, q] = V[k]; return `<li class="w-card"><p class="small">${a}</p><h3>${t}</h3><p>${x}</p><p class="note-line">${q}</p></li>`; }).join('')}</ul><p><button type="button" class="quiet-b" data-again>Start again</button></p>${think(16, 'two', 'Choose two views. Where do they contradict each other?')}</div>
${src(`<p>The views follow ${ks.map(k => ref(V[k][4], V[k][5])).join(', ').replace(/, ([^,]*)$/, ' and $1')}. The authors do not write about this island; the application to it is our example. Sources for the event: <a href="https://publicintegrity.org/environment/harms-way/leaving-isle-de-jean-charles-climate-relocation/">Center for Public Integrity (2022)</a> and <a href="https://www.nytimes.com/2016/05/03/us/resettling-the-first-american-climate-refugees.html">The New York Times (2016)</a>.</p>`)}`);
  const end = focus => { $('[data-talk]').hidden = true; $('[data-end]').hidden = false; if (focus) $('[data-end] h3').focus(); };
  cards($('[data-card]'), {
    n, at: mine.length, end, cls: 'seg w-who', count: i => `Part ${i + 1} of ${n}`, ask: i => `<p class="say">${P[i][1]}</p>`, group: 'Who would speak first?', choices: () => ks.map(k => [k, `<span><b>${V[k][0]}</b> <span>${V[k][1]}</span></span>`]),
    reply: (i, v) => { const k = P[i][0], [a, , x, q] = V[k]; mine[i] = v; keep('u16', mine); return [null, `<p><b class="${v === k ? 'good' : 'ui'}">${v === k ? 'We think so too.' : `Our suggestion: ${term(a)}.`}</b></p><p>${x}</p><p class="note-line">${q}</p>`]; },
    more: i => i === n - 1 ? 'All four views' : 'Next part'
  });
  $('[data-all]').addEventListener('click', () => end(true)); $('[data-again]').addEventListener('click', () => { keep('u16', []); $.el.remove(); import('./unit-16.mjs').then(m => { m.default(el); el.querySelector('[data-card] [tabindex]').focus(); }); }); thoughts($);
};
