/* "Ask a question". On this site the button writes an email with the unit and the video time filled in.
   With the server version, and in sample mode, the question goes to the shared list. */
import { page, loadCore, root } from './data.mjs';
import { service } from './service.mjs';
import { hold, typed } from './keep.mjs';
import { esc } from '../../lib/html.mjs';
import { time } from '../../lib/pages.mjs';
import * as S from '../../lib/semester.mjs';
import { L, bare } from '../../lib/lang.mjs';

export async function open(from, o = {}) {
  const { db } = await loadCore(), srv = await service(), api = srv && await srv.me() ? srv : null, unit = o.unit || +document.documentElement.dataset.unit || 0, sem = db.semester;
  const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', 'ask-h');
  d.innerHTML = `<form class="dlg"><header><h2 id="ask-h">Ask a question</h2><button type="button" class="x" aria-label="Close"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
<div class="field"><label for="ask-w">About</label><select id="ask-w">${db.units.map(u => `<option value="unit:${u.number}"${u.number === unit ? ' selected' : ''}>Unit ${u.number}, ${esc(u.discipline)}</option>`).join('')}${S.byDate(sem).filter(S.isLive).map(s => `<option value="session:${esc(s.id)}"${o.session === s.id ? ' selected' : ''}>${esc(S.sessionTitle(s))}</option>`).join('')}<option value="other"${o.board || !unit && !o.session ? ' selected' : ''}>${api ? 'Open board' : 'Something else'}</option></select></div>
${o.video != null ? `<p class="small">Your question refers to the video at ${time(o.video)}.</p>` : ''}
<div class="field"><label for="ask-t">Your question</label><textarea id="ask-t" rows="4" required maxlength="2000"></textarea></div>
<div id="ask-like" role="status"></div>
${api ? `<label class="done"><input type="checkbox" id="ask-a">Ask without my name</label><p class="small" id="ask-n" hidden>Without your name, the team cannot see who asked either.</p>` : `<p class="small">Your email program opens with the question. The team replies by email. It can publish the question and the reply here without your name.</p>`}
<p class="err" role="alert"></p><p class="acts"><button class="btn">${api ? 'Send' : 'Write the email'}</button></p></form>`;
  document.body.append(d); d.showModal(); const $ = s => d.querySelector(s), t = $('#ask-t'); t.focus();
  /* A question that is not sent stays here. After an email, nobody knows whether it was sent, so the text comes back only on request. */
  const last = typed('ask'); if (last?.sent) { $('#ask-like').innerHTML = '<p><button type="button" class="quiet-b">Bring back my last question</button></p>'; $('#ask-like button').addEventListener('click', () => { t.value = last.text; $('#ask-like').innerHTML = ''; t.focus(); }); } else if (last) { t.value = last.text; $('#ask-like').innerHTML = '<p class="small">Your text from the last time is here again.</p>'; }
  t.addEventListener('input', () => hold('ask', t.value.trim() ? { text: t.value } : null));
  $('.x').addEventListener('click', () => d.close()); d.addEventListener('close', () => { d.remove(); from?.focus?.(); });
  $('#ask-a')?.addEventListener('change', e => { $('#ask-n').hidden = !e.target.checked; });
  /* Similar questions appear while the student types */
  let wait; t.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(async () => { if (t.value.trim().length < 12) { $('#ask-like').innerHTML = ''; return; } const X = await import('./search.mjs'); await X.index(); const more = api ? X.asDocs(await api.questions({})) : [], of = (need, ...kinds) => X.find(t.value, 80, need, more).filter(x => kinds.includes(x.kind)).slice(0, 3), good = of(.34, 'Question', 'Asked often', 'Key term', 'Lecture', 'Introduction'), r = good.length ? good : of(.01, 'Question', 'Asked often').slice(0, 2); $('#ask-like').innerHTML = r.length ? `<p class="small"><b>Does one of these help?</b></p><ul class="res">${r.map(x => `<li style="padding:.5rem 0"><a href="${root}${x.url}" target="_blank"${L.on ? ' translate="no"' : ''} style="font:500 1.05rem/1.4 var(--ui)">${esc(x.title)}</a><p class="small"${L.on ? ' translate="no"' : ''}>${X.snippet(x.text || x.kind, t.value)}</p></li>`).join('')}</ul>` : ''; }, 350); });
  $('form').addEventListener('submit', async e => {
    e.preventDefault(); const text = t.value.trim(); if (!text) { $('.err').textContent = 'Please write your question.'; t.focus(); return; }
    /* The email to the team has the English name of the unit, whatever the language of the page */
    const [k, v] = $('#ask-w').value.split(':'), about = k === 'unit' ? `Unit ${v}, ${db.unit(+v).discipline}` : k === 'session' ? S.sessionTitle(sem.sessions.find(s => s.id === v)) : 'Something else', name = L.on ? bare(about) : $('#ask-w').selectedOptions[0].textContent;
    if (api) { const b = $('.btn'); b.disabled = true; try { await api.ask({ [k]: k === 'unit' ? +v : v || true, text, anonymous: $('#ask-a').checked, ...(o.video != null && k === 'unit' && +v === unit ? { video: o.video } : {}) }); hold('ask', null); d.close(); document.dispatchEvent(new CustomEvent('xr:questions', { detail: { text, focus: o.video == null } })); (await import('./main.mjs')).toast('Your question is in the list.'); } catch (x) { b.disabled = false; $('.err').textContent = x.message || 'The question could not be sent. Please try again.'; } return; }
    hold('ask', { text, sent: true });
    const subject = `Question: ${name}${o.video != null ? `, video at ${time(o.video)}` : ''}`;
    location.href = `mailto:${db.course.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${text}\n\n${name}${o.video != null ? `\nVideo at ${time(o.video)}: ${root}units/${v}/#t=${o.video}` : `\n${location.href.split('#')[0]}`}`)}`;
    /* Some browsers have no email program. The window stays open, so that nothing gets lost. */
    $('#ask-like').innerHTML = ''; $('.acts').innerHTML = '<button type="button" class="btn" data-done>Close</button><button type="button" class="btn line" data-copy>Copy my question</button>'; $('.err').outerHTML = `<p class="box warn" role="status" tabindex="-1">Your email program opens now. If it does not open, copy your question and send it to <b translate="no">${esc(db.course.email)}</b>.</p>`;
    $('[data-done]').addEventListener('click', () => d.close()); $('[data-copy]').addEventListener('click', async ev => { try { await navigator.clipboard.writeText(`${subject}\n\n${text}`); ev.target.textContent = 'Copied'; } catch { t.focus(); t.select(); } }); $('.box.warn').focus();
  });
}
