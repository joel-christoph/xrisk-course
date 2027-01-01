/* The lines below the menu: one for the sample mode, one for the team (changes, publish, view as student) */
import { read, write, sample } from './state.mjs';
import { page, root, loadCore } from './data.mjs';
import * as D from './drafts.mjs';
import { publisher } from './publish.mjs';
import { esc } from '../../lib/html.mjs';
const bar = document.getElementById('bar'), go = u => `${root}${u}`;
/* Each page leads to the place in the team area where its content comes from */
const html = document.documentElement, EDIT = { today: ['#sessions', 'Change the dates'], calendar: ['#sessions', 'Change the dates'], news: ['#news', 'Write news'], questions: ['#questions'], glossary: ['#glossary'], syllabus: ['#syllabus'], simulations: ['#sims'], simulation: [`#sims/${html.dataset.simulation}`], apply: ['#rulesapply'], about: ['edit/?part=course'], people: ['#members'], legal: ['#texts'], privacy: ['#texts'], accessibility: ['#texts'], unit: [`edit/?unit=${html.dataset.unit}`] }[page];
let state = '', age = 0, on = false;
const TEXT = { '': 'Publishing', wait: 'Publishing. This takes about two minutes', late: 'GitHub needs longer than usual', failed: 'The site could not be built. Your changes are safe. Please write to Joel.' };
export async function start() {
  await draw(); watch(); if (on) return; on = true;
  document.addEventListener('xr:drafts', draw); document.addEventListener('xr:published', () => { state = ''; draw(); watch(); });
}
const watch = () => { if (read('xr-wait') && D.me()?.token) publisher().then(P => P.watch((s, a) => { state = s; age = a || 0; draw(); })); };
/* The bars stay at the top. Links to a part of the page, the menu of a unit and the buttons of the editor stop below them. */
const measure = () => document.documentElement.style.setProperty('--bars', `${!bar.hidden && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0}px`);
if (bar) { new ResizeObserver(measure).observe(bar); bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Team and sample'); }
export async function draw() {
  const me = D.me(), n = D.entries().length, student = read('xr-view') === 'student', rows = [];
  if (sample()) {
    const s = read('xr-sample'), { db } = await loadCore();
    rows.push(`<div class="b-sample"><span><b>Sample<span class="wide-t"> data.</span></b> <span class="wide-t">Students and questions are invented.</span></span><label><span class="wide-t">You are</span> <select data-role><option value="student"${s.role !== 'team' ? ' selected' : ''}>a student</option><option value="team"${s.role === 'team' ? ' selected' : ''}>the team</option></select></label><label><span class="wide-t">Day</span> <input type="date" value="${s.date}" min="${db.semester.start}" max="${db.semester.end}"></label><a href="${go('sample/')}">What can I try?</a><button type="button" data-end>End the sample</button></div>`);
  }
  if (me && student) rows.push('<div class="b-team"><span>You see the site as a student.</span><button type="button" data-back>Back to the team view</button></div>');
  else if (me) {
    const { db } = await loadCore(), p = db.person(me.who), w = read('xr-wait');
    rows.push(`<div class="b-team"><span><b>${esc(p.short)}</b><span class="wide-t">, team view</span></span><span role="status">${w ? `${TEXT[state] || TEXT['']}${state === 'wait' ? ` (${Math.round(age / 1000)} seconds)` : ''}` : state === 'failed' ? TEXT.failed : state === 'done' ? 'Your changes are online' : n ? `${n} ${n === 1 ? 'change' : 'changes'} not published` : ''}</span>${n && !w ? `<a class="btn" href="${go('team/#changes')}">Review and publish</a>` : ''}${EDIT ? `<a class="btn" href="${go(`team/${EDIT[0]}`)}">${EDIT[1] || 'Edit this page'}</a>` : ''}<button type="button" data-view>View as student</button>${page === 'team' ? '' : `<a href="${go('team/')}">Team area</a>`}</div>`);
  }
  bar.hidden = !rows.length; bar.innerHTML = rows.join(''); const $ = s => bar.querySelector(s); measure();
  $('[data-view]')?.addEventListener('click', () => { write('xr-view', 'student'); ['team', 'edit'].includes(page) ? location.href = go(page === 'edit' ? `units/${new URLSearchParams(location.search).get('unit') || ''}` : 'today/') : draw(); });
  $('[data-back]')?.addEventListener('click', () => { write('xr-view', null); draw(); });
  $('[data-role]')?.addEventListener('change', e => { write('xr-sample', { ...read('xr-sample'), role: e.target.value }); page === 'sample' ? location.reload() : location.href = go(e.target.value === 'team' ? 'team/' : 'today/'); });
  $('[type=date]')?.addEventListener('change', e => { if (e.target.value) { write('xr-sample', { ...read('xr-sample'), date: e.target.value }); location.reload(); } });
  $('[data-end]')?.addEventListener('click', () => { write('xr-sample', null); location.href = go('sample/'); });
}
