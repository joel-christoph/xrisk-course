/* Publishing. Every change becomes one commit in the repository. GitHub then builds the site again, which takes about two minutes.
   The access key is a GitHub token for this one repository. The repository contains it only in encrypted form (data/locked/keys.json). */
import { read, write } from './state.mjs';
import { root } from './data.mjs';
import * as D from './drafts.mjs';
import { unb64 } from '../../lib/crypto.mjs';
import { merge, format } from '../../lib/merge.mjs';
export const REPO = 'joel-christoph/xrisk-course', PAGE = `https://github.com/${REPO}`;
let API = `https://api.github.com/repos/${REPO}/`;
export const useApi = u => { API = u; };
const wait = ms => new Promise(r => setTimeout(r, ms));
export const token = () => D.me()?.token || '';
export async function call(path, body, method = body ? 'POST' : 'GET', key = token()) {
  /* GitHub refuses an address that ends with a slash */
  const r = await fetch((API + path).replace(/\/$/, ''), { method, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.message || String(r.status)), { status: r.status }); return j;
}
const head = async () => (await call('git/ref/heads/main')).object.sha;
export const text = async (file, at = 'main') => { try { const c = await call(`contents/${file}?ref=${at}`); return new TextDecoder().decode(unb64(c.content || (await call(`git/blobs/${c.sha}`)).content)); } catch (e) { if (e.status === 404) return null; throw e; } };
export const jsonAt = async (file, at) => { const t = await text(file, at); return t === null ? null : JSON.parse(t); };
/* Publishes the changes of this browser. "only" is a list of files, if the other changes have to stay here. */
export async function publish(people, only) {
  const list = D.list().filter(x => !only || only.includes(x.path)); if (!list.length) return null; const who = people.find(p => p.id === D.me().who), what = [...new Set(list.flatMap(x => x.what))];
  for (let n = 1; ; n++) {
    const at = await head(), base = (await call(`git/commits/${at}`)).tree.sha, tree = [];
    for (const x of list) { if (x.now === null) { tree.push({ path: x.path, mode: '100644', type: 'blob', sha: null }); continue; } const theirs = await jsonAt(x.path, at); tree.push({ path: x.path, mode: '100644', type: 'blob', content: format(merge(x.was, x.now, theirs)) }); }
    const t = await call('git/trees', { base_tree: base, tree }); if (t.sha === base) { list.forEach(x => D.drop(x.path)); return at; }
    const title = `${who?.short || 'Team'}: ${what[0]}${what.length > 1 ? ` and ${what.length - 1} more` : ''}`;
    const c = await call('git/commits', { message: `${title}\n\n${what.map(w => `- ${w}`).join('\n')}\n`, tree: t.sha, parents: [at], author: { name: `${who?.name || 'Course team'} (team area)`, email: 'x-risk@fernuni-hagen.de', date: new Date().toISOString() } });
    try { await call('git/refs/heads/main', { sha: c.sha }, 'PATCH'); write('xr-wait', { sha: c.sha, at: Date.now(), files: { ...read('xr-wait')?.files, ...Object.fromEntries(list.map(x => [x.path, x.at])) } }); return c.sha; }
    catch (e) { if (n > 4 || ![409, 422].includes(e.status)) throw e; await wait(600 * n); }
  }
}
/* Is the change online? The build writes the number of its commit into data/version.json. */
export async function online(w) { try { const v = await (await fetch(`${root}data/version.json?${Date.now()}`, { cache: 'no-store' })).json(); return v.commit === w.sha || v.time > w.at + 90000; } catch { return false; } }
export async function run(sha, name) { try { return (await call(`actions/runs?head_sha=${sha}&per_page=10`)).workflow_runs.find(x => x.name === name) || null; } catch { return null; } }
export async function watch(show) {
  for (let w = read('xr-wait'); w; w = read('xr-wait')) {
    /* A change that was made after publishing stays */
    if (await online(w)) { const gone = D.onWay(); write('xr-wait', null); for (const x of gone) D.drop(x.path); D.reset(); show('done'); return; }
    const age = Date.now() - w.at; if (age > 100000 && (await run(w.sha, 'Publish the site'))?.conclusion === 'failure') { write('xr-wait', null); show('failed'); return; }
    show(age > 420000 ? 'late' : 'wait', age); if (age > 1800000) { write('xr-wait', null); return; } await wait(7000);
  }
}
/* Can this browser publish? */
export const can = () => Boolean(token());
/* Earlier versions of one file or of everything. GitHub shows them without a key too, because the repository is public. */
export const versions = async path => (await call(`commits?per_page=40${path ? `&path=${encodeURIComponent(path)}` : '&path=data'}`)).map(c => ({ sha: c.sha, title: c.commit.message.split('\n')[0], who: c.commit.author.name.replace(' (team area)', ''), at: c.commit.author.date }));
export const filesOf = async sha => (await call(`commits/${sha}`)).files.map(f => f.filename).filter(f => f.startsWith('data/'));
/* The steps of the workflow that changes a video from Google Drive into our own player */
export async function videoSteps(n) {
  const r = (await call('actions/workflows/lecture.yml/runs?per_page=10')).workflow_runs.find(x => !n || x.display_title.includes(`Unit ${n} `) || x.display_title.endsWith(`Unit ${n}`) || x.event === 'push'); if (!r) return null;
  const j = (await call(`actions/runs/${r.id}/jobs`)).jobs[0]; return { status: r.status, conclusion: r.conclusion, at: r.created_at, url: r.html_url, steps: (j?.steps || []).filter(s => !/^(Set up job|Post |Complete job|Run actions)/.test(s.name)).map(s => ({ name: s.name, status: s.status, conclusion: s.conclusion })) };
}
export const why = e => e.status === 401 ? 'The access key of the website no longer works. Joel can make a new one under “Set-up”. If he has done so, sign in again.' : [403, 404].includes(e.status) ? 'GitHub did not accept the change. Please tell Joel.' : e.status ? `This did not work (${e.status}). Wait a moment, then try again.` : 'There is no connection. Your changes are safe in this browser. Please try again later.';
