/* Where a published change goes: to GitHub, or to our own server */
export const publisher = async () => document.querySelector('meta[name="xr-server"]') ? import('./server-publish.mjs') : import('./github.mjs');
