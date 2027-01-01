/* Account: sign in with a link by email, choose which emails arrive, take or delete all data */
import { service } from './service.mjs';
import { sample, get, read, write } from './state.mjs';
import { root } from './data.mjs';
import { toast } from './main.mjs';
import { esc } from '../../lib/html.mjs';
import * as T from '../../lib/time.mjs';
const box = document.getElementById('account');
/* The head of a page: the title on the left, one sentence on the right */
const head = (title, lead = '', mark = '') => `<header class="head"><h1>${title}</h1><div>${lead && `<p class="lead">${lead}</p>`}${mark && sample() ? `<p class="sample-mark">${mark}</p>` : ''}</div></header>`;
/* A new step starts at the top of the page. After "Sign out" on a phone, only the foot of the page was visible. */
const show = html => { box.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); };
/* The link from the email can open in the tab that is already on this page */
addEventListener('hashchange', () => { if (box && location.hash.startsWith('#login=')) start(); });
export async function start() {
  const api = await service(); if (!api) return; const link = location.hash.match(/^#login=([\w-]+)/)?.[1]; if (link && api.link) return welcome(api, link); const me = read('xr-sample-out') && sample() ? null : await api.me().catch(() => null); if (!me) return login(api);
  show(`${head('My account', '', 'Sample account of an invented person')}<form class="row"><h2>Name and emails</h2><div class="form"><div class="field"><label for="a-n">Name that the others see</label><input type="text" id="a-n" value="${esc(me.name)}" maxlength="60" autocomplete="name"></div><p>Your email address: <b>${esc(me.email)}</b>. Only the team can see it.</p><fieldset class="field"><legend>Emails</legend>${[['reminders', 'A reminder one day before each session'], ['news', 'News from the team'], ['replies', 'Replies to my questions']].map(([k, t]) => `<label class="done"><input type="checkbox" name="${k}"${me.prefs?.[k] !== false ? ' checked' : ''}>${t}</label>`).join('')}</fieldset><p class="err" role="alert"></p><p class="acts"><button class="btn">Save</button></p>${sample() ? `<p><a href="${root}emails/">See the emails that I would receive</a></p>` : ''}</div></form>
${me.role === 'team' ? '<section class="row"><h2>Passkey</h2><div class="stack prose"><p>With a passkey, you sign in with your fingerprint, your face or the code of your device. You need no password.</p><p class="acts"><button type="button" class="btn line" data-passkey>Add a passkey</button></p></div></section>' : ''}
<section class="row"><h2>My data</h2><div class="stack prose"><p>The server stores your name, your email address, your questions, votes and replies, your group and your results in the exercises. It deletes them ${me.days || 90} days after the course. Your path, your ticks and your private notes stay in your browser.</p><p class="acts"><button type="button" class="btn line" data-take>Download my data</button><button type="button" class="btn line" data-out>Sign out</button><button type="button" class="quiet-b" data-del>Delete my account</button></p></div></section>`);
  const $ = s => box.querySelector(s);
  $('form').addEventListener('submit', async e => { e.preventDefault(); const err = $('.err'); err.textContent = ''; try { await api.setMe({ name: $('#a-n').value.trim(), prefs: Object.fromEntries(['reminders', 'news', 'replies'].map(k => [k, e.target[k].checked])) }); toast('Your account is saved.'); } catch (x) { err.textContent = x.message; } });
  $('[data-take]').addEventListener('click', async () => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(api.export ? await api.export() : { account: me, questions: (await api.questions({})).filter(q => q.mine), browser: get() }, null, 1)], { type: 'application/json' })), download: 'my-data.json' }); a.click(); });
  $('[data-out]').addEventListener('click', async () => { if (sample()) write('xr-sample-out', true); else await api.signOut(); start(); });
  $('[data-passkey]')?.addEventListener('click', async () => { if (sample()) return toast('Sample: here, your device would ask for your fingerprint.'); try { await api.addPasskey(); toast('The passkey is ready. You can use it at the next sign-in.'); } catch (e) { toast(e.message || 'This did not work.'); } });
  let sure = false; $('[data-del]').addEventListener('click', async e => { if (!sure) { sure = true; e.target.textContent = 'Press again to delete your account and all your data'; return; } await api.forgetMe(); toast('Your data is deleted.'); if (sample()) write('xr-sample-out', true); start(); });
}
/* The link from the email. One click is necessary, because some mail programs open every link by themselves. */
function welcome(api, token) {
  show(`${head('Welcome', 'Press the button to sign in on this device.')}<div class="row"><div class="stack"><p class="err" role="alert"></p><p class="acts"><button type="button" class="btn">Sign in</button></p></div></div>`);
  box.querySelector('.btn').addEventListener('click', async e => { e.target.disabled = true; try { const m = await api.link(token); history.replaceState(null, '', location.pathname); if (m.role === 'team') location.href = `${root}team/`; else if (!m.name) { await start(); box.querySelector('#a-n').focus(); toast('Please enter the name that the others see.'); } else location.href = `${root}today/`; } catch (x) { box.querySelector('.err').textContent = x.message; history.replaceState(null, '', location.pathname); setTimeout(() => login(api), 3500); } });
}
function login(api) {
  show(`${head('Sign in', 'Enter your email address. You receive a link that signs you in. You need no password.')}<div class="row"><div><form class="form"><div class="field"><label for="a-e">Email address</label><input type="email" id="a-e" required autocomplete="email"${sample() ? ' value="alex.muster@example.org"' : ''}></div><p class="err" role="alert"></p><p class="acts"><button class="btn">Send me the link</button>${api.passkey || sample() ? '<button type="button" class="btn line" data-pk>Use a passkey (team)</button>' : ''}</p></form><p class="small" style="margin-top:1.4rem">Only invited people can sign in. The team invites you after you have received a place.</p></div></div>`);
  box.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const m = box.querySelector('#a-e').value.trim(); if (sample()) { show(`${head('Look into your emails', `If ${esc(m)} has a place in the course, a link is on its way. It works for 15 minutes.`)}<div class="row"><div class="box stack prose"><p class="sample-mark">Sample email</p><p><b>Your link for the course</b></p><p>Hello, with this link you sign in. If you did not ask for it, you can ignore this email.</p><p><button type="button" class="btn small-b">Sign in</button></p></div></div>`); box.querySelector('.btn').addEventListener('click', () => { write('xr-sample-out', null); start(); }); return; } try { await api.signIn(m); show(head('Look into your emails', `If ${esc(m)} has a place in the course, a link is on its way. It works for 15 minutes.`)); } catch (x) { box.querySelector('.err').textContent = x.message; } });
  box.querySelector('[data-pk]')?.addEventListener('click', async () => { if (sample()) { write('xr-sample-out', null); toast('Sample: signed in with a passkey.'); return start(); } try { await api.passkey(); location.href = `${root}team/`; } catch (x) { box.querySelector('.err').textContent = x.message || 'This did not work.'; } });
}
export async function emails() {
  /* This page shows the emails of the sample. On our own server, the team sees the real ones in the team area. */
  if (!sample()) return location.replace(`${root}account/`); const e = document.getElementById('emails'), api = await service(), M = await api.mails();
  e.innerHTML = `${head('Emails', 'The server would send these emails to a student.', 'Sample')}<ul class="nws">${M.map(m => `<li><time class="when">${T.dayYear(new Date(m.at))}, ${T.clock(new Date(m.at))}</time><div><h2>${esc(m.subject)}</h2><p>${esc(m.text)}</p></div></li>`).join('')}</ul>`;
}
