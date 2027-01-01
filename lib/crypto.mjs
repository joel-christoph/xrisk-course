/* Encryption with Web Crypto. It works the same in the browser, in the build and in the GitHub workflow.
   One course key encrypts all lectures, transcripts and session links. The course password only wraps this key, so a new password needs no new files. */
const te = new TextEncoder(), td = new TextDecoder(), S = globalThis.crypto.subtle;
export const ROUNDS = 1000000;
export const b64 = b => { let s = ''; const a = new Uint8Array(b); for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0));
export const random = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
/* Spaces, hyphens and capital letters make no difference */
export const words = p => String(p).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
const derive = async (p, salt, rounds) => S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, await S.importKey('raw', te.encode(words(p)), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
/* An object behind a password */
export async function wrap(password, obj, rounds = ROUNDS) { const salt = random(16), iv = random(12); return { rounds, salt: b64(salt), iv: b64(iv), data: b64(await S.encrypt({ name: 'AES-GCM', iv }, await derive(password, salt, rounds), te.encode(JSON.stringify(obj)))) }; }
export async function unwrap(password, box) { return JSON.parse(td.decode(await S.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await derive(password, unb64(box.salt), box.rounds), unb64(box.data)))); }
const aes = (key, use) => S.importKey('raw', typeof key === 'string' ? unb64(key) : key, 'AES-GCM', false, use);
/* An object behind the course key */
export async function seal(key, obj) { const iv = random(12); return { iv: b64(iv), data: b64(await S.encrypt({ name: 'AES-GCM', iv }, await aes(key, ['encrypt']), te.encode(JSON.stringify(obj)))) }; }
export async function unseal(key, x) { return JSON.parse(td.decode(await S.decrypt({ name: 'AES-GCM', iv: unb64(x.iv) }, await aes(key, ['decrypt']), unb64(x.data)))); }
/* A file: 12 bytes of start value, then the encrypted content */
export async function sealFile(key, bytes) { const iv = random(12), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await aes(key, ['encrypt']), bytes)), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; }
export async function unsealFile(key, bytes) { const a = new Uint8Array(bytes); return S.decrypt({ name: 'AES-GCM', iv: a.subarray(0, 12) }, await aes(key, ['decrypt']), a.subarray(12)); }
