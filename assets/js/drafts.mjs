/* Changes of the team that are not published yet. They stay in this browser. Every page shows them at once, so the team sees the result before the students do. */
import { read, write, sample } from './state.mjs';
import { json, forget, draftKey, loadAll, published } from './data.mjs';
import { sessionTitle } from '../../lib/semester.mjs';
/* Who is signed in. In the sample, the role comes from the line at the top of the page. */
export const me = () => sample() ? read('xr-sample').role === 'team' ? { who: 'beispiel', sample: true } : null : read('xr-team');
export const all = () => read(draftKey())?.files || {};
/* Published a moment ago. GitHub still builds the site, so students do not see the change yet. A later change of the same file is not sent. */
const sent = (x, path) => { const w = !sample() && read('xr-wait'); return Boolean(x.done || w && x.at <= (w.files ? w.files[path] || 0 : w.at)); };
const pick = test => Object.entries(all()).filter(([path, x]) => test(x, path)).map(([path, x]) => ({ path, ...x }));
export const list = () => pick((x, p) => !sent(x, p)), onWay = () => pick((x, p) => sent(x, p) && !x.done);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), keep = d => { const ok = write(draftKey(), Object.keys(d.files).length ? d : null); forget(); document.dispatchEvent(new CustomEvent('xr:drafts')); return ok; };
let base; const online = () => base ||= published();
const locked = /^data\/locked\/lectures\//;
/* The file as it is now, with the changes of this browser */
export async function file(path, empty = null) { const d = all()[path]; if (d) return structuredClone(d.now); const f = (await online())[path]; if (f !== undefined) return structuredClone(f); if (locked.test(path)) try { return await json(path); } catch {} return structuredClone(empty); }
export async function before(path) { const f = (await online())[path]; if (f !== undefined) return f; if (locked.test(path)) return json(path).catch(() => null); return null; }
/* "what" says in plain words what the change does. It becomes part of the history. A second change of the same session or unit takes the place of the first one, so that the history never names a date that did not stay. */
const about = w => w.match(/^((?:New s|S)ession “.*”|Unit \d+|Course texts): /)?.[1] || w;
export async function change(path, now, what) {
  const d = read(draftKey()) || { files: {} }, old = d.files[path], open = old && !sent(old, path), was = !old ? await before(path) : open ? old.was : old.now;
  if (!same(was, now)) d.files[path] = { was, now, by: me()?.who || '', at: Date.now(), what: [...(open ? old.what : []).filter(w => about(w) !== about(what)), what] }; else if (open) delete d.files[path];
  if (!keep(d)) throw new Error('This browser has no space left for the change.'); return loadAll();
}
export function drop(path) { const d = read(draftKey()); if (!d) return; if (path) delete d.files[path]; keep(path ? d : { files: {} }); }
/* In the sample, "publish" keeps the changes in this browser as if they were online */
export function settle() { const site = read('xr-sample-site') || {}; for (const [p, x] of Object.entries(all())) site[p] = x.now; write('xr-sample-site', site); base = undefined; drop(); }
/* Changes from a file count as new ones, whenever they were made */
export const take = files => { const d = read(draftKey()) || { files: {} }; for (const [p, x] of Object.entries(files)) d.files[p] = { ...x, done: undefined, at: Date.now() }; keep(d); };
export const reset = () => { base = undefined; forget(); };

/* The changes as a lecturer sees them: one entry for each session, unit or video. A video has up to three files, and all sessions of a semester share one file. A part of an entry names its file and, if it is not the whole file, its place in it. */
const session = (f, id) => f?.sessions?.find(s => s.id === id), rest = f => ({ ...f, sessions: 0 });
export function entries(L = list()) {
  const out = new Map(), add = (key, x, at = {}) => { const e = out.get(key) || { key, at: 0, parts: [] }; e.parts.push({ path: x.path, was: x.was, now: x.now, what: x.what, ...at }); e.at = Math.max(e.at, x.at); out.set(key, e); };
  /* A new course password encrypts all links and lectures again, so these files belong together */
  const password = L.some(x => x.path === 'data/locked/keys.json' && x.what.includes('New course password'));
  for (const x of L) {
    const video = x.path.match(/^data\/(?:locked\/)?(?:lectures|queue)\/(\d+)\.json$/)?.[1], links = x.path.match(/^data\/locked\/(zoom|drive)\.json$/)?.[1], sem = x.path.match(/^data\/semesters\/(.+)\.json$/)?.[1];
    if (password && x.path.startsWith('data/locked/')) add('password', x);
    else if (video) add(`video/${+video}`, x);
    else if (links) { for (const k of new Set([...Object.keys(x.was?.links || {}), ...Object.keys(x.now.links)])) if (!same(x.was?.links?.[k], x.now.links[k])) add(`${links === 'zoom' ? 'session' : 'video'}/${k}`, x, { link: k }); }
    else if (sem && x.was) { for (const id of new Set([...x.now.sessions, ...x.was.sessions].map(s => s.id))) if (!same(session(x.was, id), session(x.now, id))) add(`session/${sem}/${id}`, x, { session: id }); if (!same(rest(x.was), rest(x.now))) add(x.path, x, { rest: true }); }
    else add(x.path, x);
  }
  return [...out.values()];
}
/* Takes back one entry. All other changes stay, also those in the same file. */
export function undo(key) {
  const e = entries().find(x => x.key === key), d = read(draftKey()); if (!e) return;
  for (const p of e.parts) {
    const x = d.files[p.path]; if (!p.link && !p.session && !p.rest) { delete d.files[p.path]; continue; }
    if (p.link) { const old = x.was?.links?.[p.link]; if (old) x.now.links[p.link] = old; else delete x.now.links[p.link]; }
    else if (p.rest) x.now = { ...x.was, sessions: x.now.sessions };
    else {
      const old = session(x.was, p.session), i = x.now.sessions.findIndex(s => s.id === p.session), names = [old, x.now.sessions[i]].filter(Boolean).map(s => `“${sessionTitle(s)}”`);
      if (i < 0) x.now.sessions.splice(x.was.sessions.indexOf(old), 0, old); else old ? x.now.sessions[i] = old : x.now.sessions.splice(i, 1);
      const left = x.what.filter(w => !names.some(n => w.includes(n))); if (left.length) x.what = left;
    }
    if (same(x.was, x.now)) delete d.files[p.path];
  }
  keep(d);
}
