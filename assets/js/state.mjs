/* What this browser remembers about the student: faculty, chosen units, ticks, notes, position in each video. It never leaves the browser.
   In sample mode, a second store is used, so that a trial does not change the student's own data. */
export const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const sample = () => read('xr-sample') !== null;
const key = () => sample() ? 'xr-sample-me' : 'xr-me';
export const get = () => read(key()) || {};
export function set(change) {
  const s = get(); change(s); const ok = write(key(), s);
  document.dispatchEvent(new CustomEvent('xr:state')); return ok;
}
export const put = s => { write(key(), s); document.dispatchEvent(new CustomEvent('xr:state')); };
/* Saves shortly after the last letter. If the student leaves the page or changes to another app before that, it saves at once, so the last words are never lost. */
export function later(save, ms = 500) {
  let t; const now = () => { if (t) { clearTimeout(t); t = 0; save(); } };
  addEventListener('pagehide', now); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') now(); });
  return () => { clearTimeout(t); t = setTimeout(now, ms); };
}
addEventListener('storage', e => { if (e.key === key()) document.dispatchEvent(new CustomEvent('xr:state')); });
