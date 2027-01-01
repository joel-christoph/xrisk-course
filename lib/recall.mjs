/* Practice of the key terms. The reader says in own words what a term means and then compares this with the definition.
   This file has the words and the first card for the build. assets/js/recall.mjs runs the cards. */
import { L } from './lang.mjs';

/* Terms and definitions come from the finished page, so they already have their translation */
const done = () => L.on ? ' translate="no"' : '';
export const COUNT = (i, n) => `Term ${i} of ${n}`, SHOW = 'Show the definition', AGAIN = 'Repeat what you did not know', TEN = 'Practise ten terms';
/* The glossary has no heading of the second level above the cards */
export const ask = (x, h = 'h3') => `<${h} class="big"${done()}>${x.term}</${h}><p>Say in your own words what it means.</p>`;
export const reply = x => `<p data-def tabindex="-1"${done()}>${x.text}</p><div class="seg"><button type="button" data-more data-knew="1">I knew it</button><button type="button" data-more data-knew="">Not yet</button></div>`;
export const result = (k, n) => `<p class="big" tabindex="-1">You knew ${k} of ${n} terms.</p>`;
/* The first card stands in the file, so the page does not change its height when the program starts */
export const first = (term, n) => `<div class="w-card stack"><p class="small">${COUNT(1, n)}</p><h3 class="big">${term}</h3><p>Say in your own words what it means.</p><div class="seg"><button type="button">${SHOW}</button></div></div>`;
/* Every sentence that the program can show. The build gives them to the browser in each language. */
export const words = () => `<p>${COUNT(1, 7)}</p>${ask({ term: '' })}<p>${SHOW}</p>${reply({ text: '' })}${result(5, 7)}<p>${AGAIN}</p><p>${TEN}</p><p>Start again</p>`;
