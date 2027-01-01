/* The course password. It opens the course key, which stays in this browser. */
import { read, write, sample } from './state.mjs';
import { json, loadCore, overlay } from './data.mjs';
import { unwrap, unseal, b64 } from '../../lib/crypto.mjs';

export const key = () => read('xr-key');
export const forgetKey = () => write('xr-key', null);
/* Resolves to true if the password is right */
export async function enter(password) {
  const boxes = await json('data/locked/keys.json');
  try { const x = await unwrap(password, boxes.course); if (!write('xr-key', x.key)) memory = x.key; } catch { return false; }
  document.dispatchEvent(new CustomEvent('xr:open')); return true;
}
let memory = null;
export const courseKey = () => key() || memory;
export async function lecture(n) { const { db } = await loadCore(), l = db.files[`data/locked/lectures/${String(n).padStart(2, '0')}.json`] || await json(`data/locked/lectures/${String(n).padStart(2, '0')}.json`); return unseal(courseKey(), l); }
export async function zoomLinks(file) { const out = {}; for (const [k, x] of Object.entries(file.links || {})) try { out[k] = x.plain ?? await unseal(courseKey(), x); } catch {} return out; }
export async function driveLink(n) { const { db } = await loadCore(), f = overlay() ? db.files['data/locked/drive.json'] : await json('data/locked/drive.json'); const x = f.links[n]; return x.plain ?? unseal(courseKey(), x); }

/* A form with one field. Used in the video frame and in the dialog. */
export function form(f, done) {
  const input = f.querySelector('input'), err = f.querySelector('.err'), btn = f.querySelector('button.btn');
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (!input.value.trim()) { err.textContent = 'Please enter the five words.'; input.focus(); return; }
    const t = btn.textContent; btn.disabled = true; btn.textContent = 'One moment'; err.textContent = '';
    try { if (await enter(input.value)) return done(); err.textContent = 'This password is not right. It has five words with a space between them.'; } catch { err.textContent = 'There is no connection. Please try again.'; }
    btn.disabled = false; btn.textContent = t; input.focus(); input.select();
  });
}
export function dialog() {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', 'pw-h');
    d.innerHTML = `<form class="dlg"><header><h2 id="pw-h">Course password</h2><button type="button" class="x" aria-label="Close"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><p>It has five words. The team sent it to you by email.</p><div class="field"><label for="pw-d">Password</label><input id="pw-d" type="text" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"></div><p class="err" role="alert"></p><button class="btn">Open</button></form>`;
    document.body.append(d); d.showModal(); let ok = false; form(d.querySelector('form'), () => { ok = true; d.close(); });
    d.querySelector('.x').addEventListener('click', () => d.close()); d.addEventListener('close', () => { d.remove(); res(ok); });
  });
}
