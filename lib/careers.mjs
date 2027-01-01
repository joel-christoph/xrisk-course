/* Funding and careers: jobs, courses, money, advice and people for the time after this course. The entries come from data/careers.json. */
import { esc } from './html.mjs';
import { english } from './lang.mjs';
import { dayYear, toDate } from './time.mjs';

export const GROUPS = [
  ['jobs', 'Jobs', 'Where organizations publish positions and internships'],
  ['training', 'Fellowships and courses', 'Learn more or work on a research project with a mentor'],
  ['funding', 'Scholarships and grants', 'Money for studies, research and projects'],
  ['advice', 'Advice', 'Help with the choice of a subject, a thesis or a profession'],
  ['community', 'Networks', 'People who work on the same questions']
];
export const WHO = [['students', 'I am a student'], ['graduates', 'I have a degree'], ['researchers', 'I work in research']];
const date = d => dayYear(toDate(d));
export function careers(db, ctx) {
  const l = db.careers, day = l.map(e => e.checked).sort()[0], groups = GROUPS.filter(([k]) => l.some(e => e.kind === k)), here = p => `${ctx.root}${p}`;
  return { title: 'Funding and careers', description: `Jobs, fellowships, scholarships and advice for people who want to work on global catastrophic and existential risks. ${l.length} entries.`, body: `
<header class="head"><div><h1>Funding and careers</h1></div><p class="lead">Jobs, fellowships, scholarships and people who help. For the time after this course, or for the next step during your studies.</p></header>
<section class="band how" aria-labelledby="cs-h"><h2 id="cs-h">How to start</h2><ol><li>Read the <a href="#c-80k-guide">career guide</a> of the closing session.</li><li>Look at the <a href="${here('field/')}">map of the field</a> and write down five organizations whose work you would like to do.</li><li>Ask the lecturers in a <a href="${here('calendar/')}">consultation</a> who works on your subject.</li></ol></section>
<form class="filter f4" data-filter><div class="field"><label for="ca-w">About you</label><select id="ca-w" name="who"><option value="">All entries</option>${WHO.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div><div class="field"><label for="ca-k">You look for</label><select id="ca-k" name="kind"><option value="">Everything</option>${groups.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div><div class="field"><label for="ca-q">Place or word</label><input type="search" id="ca-q" name="q" autocomplete="off"></div><p class="small" role="status" data-count-say></p></form>
<p class="small wait-l">Websites checked on ${date(day)}. The team does not endorse individual programmes. Deadlines are on the website of each organization. The <a href="${here('field/')}">map of the field</a> shows organizations in your part of the world.</p>
<div data-list>${groups.map(([k, t, text]) => { const g = l.filter(e => e.kind === k); return `<section class="row" data-group id="${k}"><h2><span>${t}</span><span class="small">${text}</span></h2><ul class="dir">${g.map(entry).join('')}</ul></section>`; }).join('')}</div>
<section class="row" aria-labelledby="cm-h"><h2 id="cm-h">Is something missing?</h2><div class="stack prose"><p>Please write to <a class="mail" href="mailto:${esc(db.course.email)}?subject=Funding%20and%20careers">${esc(db.course.email)}</a>. The team adds entries that help students from all faculties and removes programmes that have ended.</p></div></section>` };
}
export const entry = e => `<li id="c-${esc(e.id)}" data-u="" data-k="${e.kind}" data-w="${(e.who || []).join(' ')}"><h3${english()}><a href="${esc(e.url)}" rel="noopener">${esc(e.title)}</a></h3><p class="small">${esc(e.place || '')}</p><p>${esc(e.text)}</p></li>`;
