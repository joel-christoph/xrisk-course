/* Forecasts: published numbers for the dangers of the course. The reader guesses each number first, sees how researchers get such numbers and what became of earlier forecasts.
   All words of this page are in the HTML. assets/js/forecasts.mjs only shows and hides them, so that every language works and the page is complete without JavaScript. The numbers come from data/forecasts.json. */
import { esc } from './html.mjs';
import { english } from './lang.mjs';
import { dayYear, toDate } from './time.mjs';

const HOW = [
  ['count', 'They count', 'They look at how often an event has happened. This works only as long as the world stays similar.', 3],
  ['calculate', 'They calculate', 'Computer models connect measurements with assumptions. If people act in another way, the result changes.', 9],
  ['ask', 'They ask experts', 'Some events have never happened. Experts can only estimate them. They often disagree.', 12]
];
const pc = n => `${n}%`, unit = (db, ctx, n) => `<a href="${ctx.root}units/${n}/">Unit ${n}, ${esc(db.unit(n).discipline)}</a>`, source = x => `<a href="${esc(x.url)}" rel="noopener"${english()}>${esc(x.by)}</a>`;
/* A line from 0 to 100 with the published number. After the guess, a ring shows the number of the reader. */
const line = n => `<span class="fc-t" style="--v:${n}" aria-hidden="true"><i></i></span>`;
/* One hundred possible futures, ten in each row */
const DOTS = `<svg class="fc-d" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${Array.from({ length: 100 }, (_, i) => `<circle cx="${i % 10 * 20 + 10}" cy="${Math.floor(i / 10) * 20 + 10}" r="6.5"/>`).join('')}</svg>`;

export function forecasts(db, ctx) {
  const d = db.forecasts, l = d.guess, slider = (id, label) => `<label for="fg-${id}"><span>${label}</span> <output for="fg-${id}" class="w-val" data-n></output></label><input type="range" id="fg-${id}" min="0" max="100" value="50" data-g>`;
  return { title: 'Forecasts', description: 'How likely is a pandemic, a nuclear war or a very large volcanic eruption? Guess each number first. Then compare it with the research.', body: `
<section class="stage fc" data-forecasts><header class="fc-h"><h1>Forecasts</h1><p class="lead">How likely is a pandemic, a nuclear war or a very large volcanic eruption? Guess each number first. Then compare it with the research.</p></header>
<div class="fc-b"><div class="fc-l"><h2 class="vh">Your guess</h2><ol class="fc-q">${l.map((x, i) => `<li data-id="${esc(x.id)}" data-v="${x.number}"><p class="eyebrow" tabindex="-1" data-at>Forecast ${i + 1} of ${l.length}</p><h3>${esc(x.event)}</h3>
<div class="field fc-f" hidden>${slider(x.id, 'Your guess')}<p class="acts"><button type="button" class="btn" data-show>Show the forecast</button></p></div>
<div class="fc-r"><p class="fc-v" tabindex="-1"><span><b>${pc(x.number)}</b> <span>Forecast</span></span><span data-mine hidden><b></b> <span>Your guess</span></span></p>${line(x.number)}<p>${esc(x.text)}</p><p class="meta">${source(x)}${unit(db, ctx, x.unit)}</p><p class="acts" data-go hidden><button type="button" class="btn line" data-next>Next forecast</button></p></div></li>`).join('')}</ol><p class="acts" data-end hidden><button type="button" class="btn line" data-again>Start again</button></p></div>
<figure class="fc-p" hidden>${DOTS}<figcaption class="small"><span>Each dot is one of 100 possible futures.</span> <span class="fc-k"><span><i class="g"></i>Your guess</span><span><i class="f"></i>Forecast</span></span></figcaption></figure></div></section>
<section class="row" id="how"><h2>How researchers get such numbers</h2><div class="stack"><div class="cols fc-c">${HOW.map(([k, t, text, n]) => `<div class="stack"><h3>${t}</h3><p>${text}</p><ul>${l.filter(x => x.how === k).map(x => `<li><span>${esc(x.short)}</span> <b>${pc(x.number)}</b>${line(x.number)}</li>`).join('')}</ul><p class="ui">${unit(db, ctx, n)}</p></div>`).join('')}</div><p>The periods differ, from one year to a century. So these numbers cannot be compared directly.</p></div></section>
<section class="row" id="earlier"><h2>Did earlier forecasts come true?</h2><div class="stack"><p>Slow changes can be calculated decades ahead. New technology surprises even experts. Some warnings do not come true because people act on them.</p>
<ol class="fc-o">${d.past.map(x => `<li><p class="y">${esc(x.when)}</p><div><h3>${esc(x.forecast)}</h3><p class="fc-s"><span class="tag">${esc(x.result)}</span></p><p>${esc(x.text)}</p><p class="meta">${source(x)}${unit(db, ctx, x.unit)}</p></div></li>`).join('')}</ol></div></section>
<section class="row" id="own" data-own><h2>Your forecasts for 2027</h2><div class="stack"><p>Choose a number for each event. Your browser saves it. The calendar file reminds you on the day when the result is known.</p>
<ul class="fc-w">${d.own.map(x => `<li data-id="${esc(x.id)}" data-day="${x.known}"><h3>${esc(x.event)}</h3><p>${esc(x.text)}</p><div class="field fc-f">${slider(x.id, 'Your forecast')}</div><p class="meta">${source(x)}${unit(db, ctx, x.unit)}<span>Result known on ${dayYear(toDate(x.known))}</span></p></li>`).join('')}</ul>
<p class="acts"><button type="button" class="btn line" data-ics disabled>Save in my calendar</button></p><p class="saved" role="status"><span data-ok hidden>Saved in this browser</span><span data-no hidden>This browser does not allow saving.</span></p><p>One result says little. After ten or twenty forecasts, you see whether your numbers are usually too high or too low.</p></div></section>
<section class="row" id="more"><h2>More forecasts</h2><div class="stack"><ul class="dir">${[[12, `${ctx.root}units/12/#try`, 'Try it: Your own forecast', 'Catastrophe and extinction by 2100, compared with a tournament of experts.'], [3, `${ctx.root}units/3/#try`, 'Try it: Thin and fat tails', 'Why very rare events are so difficult to count.'], [0, 'https://www.metaculus.com/', 'Metaculus', 'Platform for forecasts, with many questions on global risks.'], [0, 'https://10billion.org/forecasts', '10Billion', 'Forecasts on population, the climate and the ozone layer. The founder teaches in this course.']].map(([n, u, t, text]) => `<li><h3${n ? '' : english()}><a href="${u}"${n ? '' : ' rel="noopener"'}>${t}</a></h3>${n ? `<p class="small">Unit ${n}, ${esc(db.unit(n).discipline)}</p>` : ''}<p>${text}</p></li>`).join('')}</ul><p class="small">All numbers on this page come from published studies and public institutions. We checked them on ${dayYear(toDate(d.checked))}.</p></div></section>` };
}
