/* Typed text stays in this browser until it is saved or sent. So it survives the Escape key, a reload and a visit to another section. */
import { read, write, sample } from './state.mjs';
import * as T from '../../lib/time.mjs';

const K = () => sample() ? 'xr-sample-typed' : 'xr-typed', all = () => read(K()) || {};
export const typed = k => all()[k] || null;
export const hold = (k, v) => { const a = all(); if (v) a[k] = { ...v, at: Date.now() }; else if (a[k]) delete a[k]; else return; write(K(), Object.keys(a).length ? a : null); };

/* One text field */
export function keepText(t, k, more = () => ({})) {
  const old = typed(k); if (old?.text && !t.value) t.value = old.text;
  t.addEventListener('input', () => hold(k, t.value.trim() ? { ...more(), text: t.value } : null));
  return old;
}

/* All fields of a form in the team area. A field is filled again only if its published value is still the same. Passwords, files and meeting links are left out. */
const fields = e => [...e.querySelectorAll('form :is(input,textarea,select), [data-g] :is(input,textarea)')].filter(i => !['password', 'file', 'submit', 'button'].includes(i.type) && i.name !== 'link' && !i.closest('[data-own]'));
const get = i => ['checkbox', 'radio'].includes(i.type) ? i.checked : i.value, put = (i, v) => { if (['checkbox', 'radio'].includes(i.type)) i.checked = v; else i.value = v; };
export function keepForm(e, k, again) {
  const l = fields(e), base = l.map(get), old = typed(k); let n = 0;
  const now = () => { const v = {}; l.forEach((i, j) => { if (get(i) !== base[j]) v[j] = [base[j], get(i)]; }); return Object.keys(v).length ? { v } : null; };
  if (old) {
    for (const [j, [was, v]] of Object.entries(old.v || {})) if (l[j] && get(l[j]) === was) { put(l[j], v); n++; }
    if (n) {
      const p = document.createElement('p'); p.className = 'box warn'; p.setAttribute('role', 'status'); const at = new Date(old.at);
      p.innerHTML = `Your changes from ${T.isoDay(at) === T.isoDay(new Date()) ? T.clock(at) : T.day(at)} are here again. They are not saved yet. <button type="button" class="quiet-b">Delete them</button>`;
      p.querySelector('button').addEventListener('click', () => { hold(k, null); again(); }); (e.querySelector('form, .list') || e.firstElementChild).before(p);
      l[0]?.form?.dispatchEvent(new Event('input', { bubbles: true }));
    } else hold(k, null);
  }
  const on = () => hold(k, now()); e.addEventListener('input', on); e.addEventListener('change', on);
  /* After saving, the new values are the ones to compare with */
  return () => { hold(k, null); l.forEach((i, j) => { base[j] = get(i); }); e.querySelector('.box.warn > .quiet-b')?.parentElement.remove(); };
}
