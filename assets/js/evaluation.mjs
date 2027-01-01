/* The page for the evaluation */
import { service } from './service.mjs';
import { root } from './data.mjs';
import { sample } from './state.mjs';
import { esc } from '../../lib/html.mjs';
import { FORM } from '../../lib/evaluation.mjs';
export async function start() {
  const box = document.getElementById('evaluation'), api = await service(); if (!api) return;
  if (!sample() && !await api.me()) { box.innerHTML = `<header class="head"><h1>Evaluation</h1><p class="lead">At the end of the course, students evaluate it without their names.</p></header><div class="row"><div class="stack"><p>Sign in to take part.</p><p class="acts"><a class="btn" href="${root}account/">Sign in</a></p></div></div>`; return; }
  if (await api.evaluationDone()) { box.innerHTML = '<header class="head"><h1>Evaluation</h1><p class="lead">You have taken part. Thank you.</p></header>'; return; }
  /* Each question is a row: the question on the left, the possible replies on the right */
  box.innerHTML = `<header class="head"><h1>Evaluation</h1><div><p class="lead">Nine questions, about four minutes. Your replies are anonymous.</p>${sample() ? '<p class="sample-mark">Sample</p>' : ''}</div></header><p class="wait-l">The website notes in one place that you have taken part. It saves your replies in another place, without your name and without the time. The team sees results only when at least five people have taken part.</p><form class="ev">${FORM.map((q, i) => `<div class="row"><p class="ev-q" id="ev-q-${q.id}"><span>${i + 1}</span> ${q.text}</p>${q.type === 'text' ? `<textarea name="${q.id}" rows="4" maxlength="2000" aria-labelledby="ev-q-${q.id}"></textarea>` : `<div class="pick" role="radiogroup" aria-labelledby="ev-q-${q.id}">${q.options.map((o, k) => `<label><input type="radio" name="${q.id}" value="${k}">${esc(o)}</label>`).join('')}</div>`}</div>`).join('')}<div class="row"><div class="stack"><p class="err" role="alert"></p><p class="acts"><button class="btn">Send without my name</button></p><p class="small">You can leave out a question.</p></div></div></form>`;
  box.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const f = new FormData(e.target), r = {}; for (const q of FORM) { const v = f.get(q.id); if (v != null && v !== '') r[q.id] = q.type === 'text' ? String(v).trim() : +v; } if (!Object.keys(r).length) { box.querySelector('.err').textContent = 'Please reply to at least one question.'; return; } try { await api.evaluate(r); scrollTo(0, 0); start(); } catch (x) { box.querySelector('.err').textContent = x.message; } });
}
