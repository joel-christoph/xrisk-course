/* Shared functions (questions with votes, group results, evaluation, accounts) need a server.
   Without one, this returns null. In sample mode it returns the invented group. On the server version it talks to /api/. */
import { sample } from './state.mjs';
import { root } from './data.mjs';
let api;
export const service = () => api ||= (async () => {
  if (sample()) return (await import('./sample.mjs')).api;
  if (document.querySelector('meta[name="xr-server"]')) return (await import('./server-api.mjs')).connect(root);
  return null;
})();
