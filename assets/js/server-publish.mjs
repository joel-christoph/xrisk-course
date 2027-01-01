/* Publishing on our own server: the same functions as github.mjs */
import { call } from './server-api.mjs';
import { read } from './state.mjs';
import * as D from './drafts.mjs';
export const server = true;
export const can = () => Boolean(read('xr-team')?.server);
export async function publish() { const l = D.list(); if (!l.length) return null; const { sha } = await call('publish', { changes: l.map(x => ({ path: x.path, was: x.was, now: x.now })), what: [...new Set(l.flatMap(x => x.what))] }); D.drop(); D.reset(); return sha; }
export const versions = path => call(`versions?path=${encodeURIComponent(path || '')}`), filesOf = sha => call(`version-files?sha=${sha}`), jsonAt = (path, sha) => call(`version?path=${encodeURIComponent(path)}&sha=${sha}`);
export const watch = async () => {}, why = e => e.message || 'This did not work. Please try again.';
