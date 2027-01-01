/* The server version of the course website. It serves the same pages as the public version and adds what needs a server:
   accounts, shared questions and votes, group results, emails, the anonymous evaluation and uploads. Settings: see server/README.md */
import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream';
import { existsSync, statSync, readFileSync, createReadStream, mkdirSync, rmSync, readdirSync, realpathSync, renameSync, chmodSync } from 'node:fs';
import { join, extname, dirname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { open } from './db.mjs';
import { Site } from './site.mjs';
import { Mail } from './mail.mjs';
import { Uploads } from './upload.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), E = process.env, need = k => { if (!E[k]) { console.error(`The setting ${k} is missing. See server/README.md`); process.exit(1); } return E[k]; };
const URL_ = need('SITE_URL').replace(/\/?$/, '/'), BASE = new URL(URL_).pathname, ORIGIN = new URL(URL_).origin, DATA = E.DATA_DIR || '/data', SOURCE = resolve(E.SOURCE_DIR || join(HERE, '../..')), KEY = need('COURSE_KEY'), FROM = need('MAIL_FROM'), PORT = +(E.PORT || 8080), DAYS = +(E.DELETE_AFTER_DAYS || 90), MAX = +(E.MAX_UPLOAD_GB || 6) * 1e9;
/* No email address goes into the log. Some mail servers repeat the address in their reply. */
const log = (...a) => console.log(new Date().toISOString(), ...a.map(x => String(x).replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '(address)'))), now = () => E.TEST_NOW ? +new Date(E.TEST_NOW) + performance.now() : Date.now();
const db = open(join(DATA, 'course.sqlite')), site = new Site({ dir: DATA, source: SOURCE, url: URL_, log, now }), mail = new Mail({ db, smtp: E.SMTP_URL, from: FROM, log });
await site.start();
const lib = f => import(pathToFileURL(join(site.repo, 'lib', f)).href), [R, SEM, T, POLL, H, EV] = await Promise.all(['results.mjs', 'semester.mjs', 'time.mjs', 'poll.mjs', 'html.mjs', 'evaluation.mjs'].map(lib)), W = await import('@simplewebauthn/server');
const course = () => site.json('data/course.json'), semester = () => site.json(`data/semesters/${course().currentSemester}.json`), team = () => site.json('data/team.json');
const hash = t => createHash('sha256').update(t).digest('hex'), fail = (code, message) => { throw Object.assign(new Error(message), { code }); }, text = (v, max, what = 'text') => { if (typeof v !== 'string' || !v.trim()) fail(400, `Please enter a ${what}.`); return v.trim().slice(0, max); };

/* Members of the team from the settings: TEAM="florian@example.org=jehn, julius@example.org=weitzdoerfer" */
const staff = new Set();
for (const x of String(E.TEAM || '').split(',').map(s => s.trim()).filter(Boolean)) { const [email, person] = x.split('=').map(s => s.trim()); staff.add(email.toLowerCase()); const p = team().find(t => t.id === person); if (!p) { log(`Unknown person in TEAM: ${person}`); continue; } db.run(`INSERT INTO users (id, email, name, role, person, at) VALUES (?, ?, ?, 'team', ?, ?) ON CONFLICT(email) DO UPDATE SET role = 'team', person = excluded.person`, randomUUID(), email, p.name, person, Date.now()); }
/* Whoever is no longer in TEAM loses the account, with every open session and every passkey. The replies to the students stay, without the name. */
if (staff.size) for (const u of db.all("SELECT id, email FROM users WHERE role = 'team'")) if (!staff.has(u.email.toLowerCase())) { db.tx(() => { for (const t of ['questions', 'replies']) db.run(`UPDATE ${t} SET user = NULL WHERE user = ?`, u.id); db.run('DELETE FROM mails WHERE recipient = ?', u.email); db.run('DELETE FROM users WHERE id = ?', u.id); }); log('One person is no longer in the setting TEAM. The account is gone.'); }

/* Two courses can be on the server at the same time, because the data of the last one stays for some weeks. Everybody sees only the questions, groups and results of the own course. */
const own = u => u.role === 'team' ? semester().id : u.semester, MEMBER = "(u.role = 'team' OR u.semester = ?)", EMPTY = 'DELETE FROM groups WHERE id NOT IN (SELECT grp FROM members)', OFF = `\n\nYou can switch off these emails: ${URL_}account/`;
db.run("UPDATE users SET semester = ? WHERE semester IS NULL AND role = 'student'", semester().id); db.run('UPDATE questions SET semester = ? WHERE semester IS NULL', semester().id);

/* ---------- Limits against abuse: per address and minute ---------- */
const hits = new Map(), limit = (key, max, ms = 6e4) => { const t = Date.now(), l = (hits.get(key) || []).filter(x => x > t - ms); if (l.length >= max) fail(429, 'Too many requests. Please wait a moment.'); l.push(t); hits.set(key, l); }; setInterval(() => hits.clear(), 36e5).unref();

/* ---------- Sign in ---------- */
const cookie = (t, age) => `xr=${t}; Path=${BASE}; HttpOnly; SameSite=Lax; Max-Age=${age}${ORIGIN.startsWith('https') ? '; Secure' : ''}`;
const user = q => { const t = /(?:^|;\s*)xr=([\w-]+)/.exec(q.headers.cookie || '')?.[1]; return t ? db.get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ? AND s.until > ?', hash(t), Date.now()) : null; };
const session = (r, u) => { const t = randomBytes(32).toString('base64url'), days = u.role === 'team' ? 30 : 180; db.run('INSERT INTO sessions VALUES (?, ?, ?)', hash(t), u.id, Date.now() + days * 864e5); db.run('UPDATE users SET active = 1 WHERE id = ?', u.id); r.setHeader('Set-Cookie', cookie(t, days * 86400)); };
const loginMail = (u, first) => { const t = randomBytes(32).toString('base64url'), days = first ? 7 : 0; db.run('INSERT INTO login_links VALUES (?, ?, ?)', hash(t), u.id, Date.now() + (first ? 7 * 864e5 : 9e5)); mail.add(u.email, 'login', first ? 'Your invitation to the course' : 'Your link for the course', `Hello,\n\n${first ? `you have a place in the course “${course().title}”. Open this link to sign in for the first time:` : 'with this link you sign in:'}\n${URL_}account/#login=${t}\n\nThe link works for ${days ? 'seven days' : '15 minutes'}. If you did not ask for it, you can ignore this email.\n\nThe course team\n${course().email}`); };
const shown = u => ({ name: u.name, email: u.email, role: u.role, person: u.person, prefs: { reminders: true, news: true, replies: true, ...JSON.parse(u.prefs) }, days: DAYS, key: KEY }), challenges = new Map(), RP = { rpName: 'Course website', rpID: new URL(URL_).hostname };
setInterval(() => { for (const [k, v] of challenges) if (v.at < Date.now() - 6e5) challenges.delete(k); }, 6e4).unref();
const proof = async f => { try { const v = await f(); if (v.verified) return v; } catch (e) { if (e.code === 400) throw e; } fail(400, 'The passkey was not accepted.'); };

/* ---------- Questions ---------- */
/* A question of the own course. Nobody votes or replies in another course. */
const asked = (u, id) => db.get('SELECT * FROM questions WHERE id = ? AND semester = ?', String(id), own(u)) || fail(404, 'This question does not exist any more.');
const exercise = k => Object.hasOwn(R.KEYS, String(k)) ? R.KEYS[k] : null, place = b => { if (Number.isInteger(b.unit) && b.unit >= 1 && b.unit <= 16) return ['unit', String(b.unit)]; if (typeof b.session === 'string' && semester().sessions.some(s => s.id === b.session)) return ['session', b.session]; return ['board', '']; };
const questions = (u, where = '', args = []) => db.all(`SELECT q.*, u.name, (SELECT count(*) FROM votes v WHERE v.question = q.id) votes, EXISTS (SELECT 1 FROM votes v WHERE v.question = q.id AND v.user = ?) voted FROM questions q LEFT JOIN users u ON u.id = q.user ${where} ORDER BY votes DESC, q.at DESC`, u.id, ...args).map(q => ({ id: q.id, ...(q.kind === 'unit' ? { unit: +q.place } : q.kind === 'session' ? { session: q.place } : { board: true }), text: q.text, by: q.user ? q.name : '', mine: q.user === u.id, at: q.at, video: q.video ?? undefined, consult: Boolean(q.consult), votes: q.votes, voted: Boolean(q.voted), replies: db.all('SELECT r.*, u.name FROM replies r LEFT JOIN users u ON u.id = r.user WHERE r.question = ? ORDER BY r.at, r.rowid', q.id).map(r => ({ text: r.text, by: r.user ? r.name : '', team: Boolean(r.team), at: r.at })) }));

/* ---------- Routes. "any" is open to everyone, "in" needs a login, "team" needs a member of the team. ---------- */
const API = {
  'GET me': ['any', u => u ? shown(u) : null],
  'POST login': ['any', (u, b, { ip }) => { limit(`l${ip}`, 30); const m = text(b.email, 200, 'email address'); limit(`m${m.toLowerCase()}`, 3, 9e5); /* The reply comes first. So it does not show whether this address has an account, not even by its time. */ setImmediate(guard('login', async () => { const x = db.get('SELECT * FROM users WHERE email = ?', m); if (x) { loginMail(x, false); await mail.send(); } })); return {}; }],
  'POST login/link': ['any', (u, b, { r, ip }) => { limit(`t${ip}`, 60); const h = hash(String(b.token)), l = db.get('SELECT * FROM login_links WHERE hash = ? AND until > ?', h, Date.now()); if (!l) fail(410, 'This link has expired or somebody has already used it. Please ask for a new one.'); db.run('DELETE FROM login_links WHERE hash = ?', h); const x = db.get('SELECT * FROM users WHERE id = ?', l.user); session(r, x); return shown(x); }],
  'POST logout': ['in', (u, b, { q, r }) => { const t = /xr=([\w-]+)/.exec(q.headers.cookie)[1]; db.run('DELETE FROM sessions WHERE hash = ?', hash(t)); r.setHeader('Set-Cookie', cookie('', 0)); return {}; }],
  'POST passkey/new': ['team', async u => { const o = await W.generateRegistrationOptions({ ...RP, userName: u.email, userDisplayName: u.name, userID: new TextEncoder().encode(u.id), attestationType: 'none', excludeCredentials: db.all('SELECT id FROM passkeys WHERE user = ?', u.id).map(p => ({ id: p.id })), authenticatorSelection: { residentKey: 'required', userVerification: 'required' } }); challenges.set(`n${u.id}`, { c: o.challenge, at: Date.now() }); return o; }],
  'POST passkey/save': ['team', async (u, b) => { const c = challenges.get(`n${u.id}`); if (!c) fail(400, 'Please try again.'); challenges.delete(`n${u.id}`); const v = await proof(() => W.verifyRegistrationResponse({ response: b, expectedChallenge: c.c, expectedOrigin: ORIGIN, expectedRPID: RP.rpID })); const k = v.registrationInfo.credential; db.run('INSERT INTO passkeys VALUES (?, ?, ?, ?, ?, ?)', k.id, u.id, k.publicKey, k.counter, JSON.stringify(k.transports || []), Date.now()); return {}; }],
  'POST passkey/ask': ['any', async (u, b, { ip }) => { limit(`p${ip}`, 20); const o = await W.generateAuthenticationOptions({ rpID: RP.rpID, userVerification: 'required' }); challenges.set(`a${o.challenge}`, { c: o.challenge, at: Date.now() }); return o; }],
  'POST passkey/login': ['any', async (u, b, { r, ip }) => { limit(`p${ip}`, 20); const p = db.get('SELECT * FROM passkeys WHERE id = ?', String(b.id)); if (!p) fail(400, 'The server does not know this passkey.'); const v = await proof(() => { const ch = JSON.parse(Buffer.from(b.response.clientDataJSON, 'base64url')).challenge; if (!challenges.delete(`a${ch}`)) fail(400, 'Please try again.'); return W.verifyAuthenticationResponse({ response: b, expectedChallenge: ch, expectedOrigin: ORIGIN, expectedRPID: RP.rpID, credential: { id: p.id, publicKey: new Uint8Array(p.key), counter: p.counter, transports: JSON.parse(p.transports) } }); }); db.run('UPDATE passkeys SET counter = ? WHERE id = ?', v.authenticationInfo.newCounter, p.id); const x = db.get('SELECT * FROM users WHERE id = ?', p.user); session(r, x); return shown(x); }],
  /* A student can leave the name empty. The others then see "Without a name". */
  'POST me': ['in', (u, b) => { if (b.name != null) db.run('UPDATE users SET name = ? WHERE id = ?', u.role === 'team' ? text(b.name, 60, 'name') : String(b.name).trim().slice(0, 60), u.id); if (b.prefs) db.run('UPDATE users SET prefs = ? WHERE id = ?', JSON.stringify(Object.fromEntries(['reminders', 'news', 'replies'].map(k => [k, b.prefs[k] !== false]))), u.id); return {}; }],
  'GET my-data': ['in', u => ({ account: { ...shown(u), key: undefined }, questions: questions(u, 'WHERE q.user = ?', [u.id]), replies: db.all('SELECT text, at FROM replies WHERE user = ?', u.id), votes: db.all('SELECT question FROM votes WHERE user = ?', u.id), results: db.all('SELECT key, value FROM results WHERE user = ?', u.id), times: db.all('SELECT session, option FROM poll_votes WHERE user = ?', u.id), group: db.get('SELECT g.title, g.text FROM members m JOIN groups g ON g.id = m.grp WHERE m.user = ?', u.id) || null, evaluation: db.all('SELECT semester FROM evaluation_done WHERE user = ?', u.id).map(x => x.semester), emails: db.all("SELECT subject, CASE WHEN kind = 'login' THEN '' ELSE text END text, at FROM mails WHERE recipient = ? ORDER BY at", u.email) })],
  'POST delete-me': ['in', (u, b, { r }) => { if (u.role === 'team') fail(400, 'Accounts of the team are part of the settings of the server.'); db.run('DELETE FROM mails WHERE recipient = ?', u.email); db.run('DELETE FROM users WHERE id = ?', u.id); r.setHeader('Set-Cookie', cookie('', 0)); return {}; }],
  'GET questions': ['in', (u, b, { p }) => { const at = p.get('unit') ? ['unit', p.get('unit')] : p.get('session') ? ['session', p.get('session')] : p.get('board') ? ['board', ''] : []; return questions(u, `WHERE q.semester = ?${at.length ? ' AND q.kind = ? AND q.place = ?' : ''}`, [own(u), ...at]); }],
  'POST questions': ['in', (u, b) => { limit(`q${u.id}`, 6); const [k, v] = place(b); db.run('INSERT INTO questions (id, kind, place, text, user, video, at, semester) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', randomUUID(), k, v, text(b.text, 2000, 'question'), b.anonymous ? null : u.id, Number.isInteger(b.video) && k === 'unit' ? b.video : null, b.anonymous ? Math.floor(now() / 864e5) * 864e5 : now(), own(u)); return {}; }],
  'POST vote': ['in', (u, b) => { const x = asked(u, b.id); if (!db.run('DELETE FROM votes WHERE question = ? AND user = ?', x.id, u.id).changes) db.run('INSERT INTO votes VALUES (?, ?)', x.id, u.id); return {}; }],
  'POST replies': ['in', (u, b) => { limit(`r${u.id}`, 10); const x = asked(u, b.id), t = text(b.text, 4000, 'reply'), hidden = b.anonymous && u.role !== 'team'; /* Without a name, only the day is stored */ db.run('INSERT INTO replies VALUES (?, ?, ?, ?, ?, ?)', randomUUID(), x.id, t, hidden ? null : u.id, u.role === 'team' ? 1 : 0, hidden ? Math.max(Math.floor(now() / 864e5) * 864e5, x.at, db.get('SELECT max(at) at FROM replies WHERE question = ?', x.id).at || 0) : now()); const a = x.user && x.user !== u.id && db.get('SELECT * FROM users WHERE id = ?', x.user); if (a && u.role === 'team' && shown(a).prefs.replies) { mail.add(a.email, 'reply', 'The team has replied to your question', `Your question: ${x.text}\n\n${u.name}: ${t}\n\n${URL_}${x.kind === 'unit' ? `units/${x.place}/#ask` : x.kind === 'board' ? 'board/' : 'questions/'}${OFF}`); mail.send(); } return {}; }],
  'POST remove': ['in', (u, b) => { const x = db.get('SELECT * FROM questions WHERE id = ?', String(b.id)); if (!x || u.role !== 'team' && x.user !== u.id) fail(403, 'You can delete only your own questions.'); db.run('DELETE FROM questions WHERE id = ?', x.id); return {}; }],
  'POST mark': ['team', (u, b) => { db.run('UPDATE questions SET consult = ? WHERE id = ?', b.consult ? 1 : 0, String(b.id)); return {}; }],
  'POST results': ['in', (u, b) => { if (!exercise(b.key)?.ok(b.value)) fail(400, 'This result has a wrong form.'); db.run('INSERT INTO results VALUES (?, ?, ?) ON CONFLICT(key, user) DO UPDATE SET value = excluded.value', b.key, u.id, JSON.stringify(b.value)); return {}; }],
  'GET results': ['in', (u, b, { p }) => exercise(p.get('key')) ? R.summary(p.get('key'), db.all(`SELECT value FROM results r JOIN users u ON u.id = r.user WHERE key = ? AND ${MEMBER}`, p.get('key'), own(u)).map(x => JSON.parse(x.value))) : null],
  'GET poll': ['in', (u, b, { p }) => { const s = semester().sessions.find(x => x.id === p.get('id') && x.time === 'vote'); if (!s) return null; const v = db.all(`SELECT option, count(*) n, sum(user = ?) mine FROM poll_votes JOIN users u ON u.id = user WHERE session = ? AND ${MEMBER} GROUP BY option`, u.id, s.id, semester().id); return { options: POLL.pollTimes(s).map(o => { const x = v.find(y => y.option === o); return { o, n: x?.n || 0, mine: Boolean(x?.mine) }; }), n: db.get(`SELECT count(DISTINCT user) n FROM poll_votes JOIN users u ON u.id = user WHERE session = ? AND ${MEMBER}`, s.id, semester().id).n }; }],
  'POST poll': ['in', (u, b) => { const s = semester().sessions.find(x => x.id === b.id && x.time === 'vote'); if (!s) fail(404, 'The vote has ended.'); const o = POLL.pollTimes(s); db.tx(() => { db.run('DELETE FROM poll_votes WHERE session = ? AND user = ?', s.id, u.id); for (const x of new Set(b.options)) if (o.includes(x)) db.run('INSERT INTO poll_votes VALUES (?, ?, ?)', s.id, x, u.id); }); return {}; }],
  'GET groups': ['in', u => db.all('SELECT * FROM groups ORDER BY at DESC').map(g => { const m = db.all(`SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user WHERE m.grp = ? AND ${MEMBER}`, g.id, own(u)); return { id: g.id, title: g.title, text: g.text, people: m.map(x => x.name || 'Without a name'), mine: m.some(x => x.id === u.id) }; }).filter(g => g.people.length)],
  'POST groups': ['in', (u, b) => { const id = randomUUID(); db.tx(() => { db.run('INSERT INTO groups VALUES (?, ?, ?, ?)', id, text(b.title, 60, 'name'), String(b.text || '').slice(0, 140), now()); db.run('INSERT INTO members VALUES (?, ?) ON CONFLICT(user) DO UPDATE SET grp = excluded.grp', u.id, id); db.run(EMPTY); }); return {}; }],
  'POST join': ['in', (u, b) => db.tx(() => { const id = String(b.id || ''); if (!id) db.run('DELETE FROM members WHERE user = ?', u.id); else { if (!db.get('SELECT 1 FROM groups WHERE id = ?', id)) fail(404, 'This group does not exist any more.'); if (db.get('SELECT count(*) n FROM members WHERE grp = ? AND user <> ?', id, u.id).n >= 3) fail(409, 'This group is complete.'); db.run('INSERT INTO members VALUES (?, ?) ON CONFLICT(user) DO UPDATE SET grp = excluded.grp', u.id, id); } db.run(EMPTY); return {}; })],
  'GET evaluation': ['in', u => ({ done: Boolean(db.get('SELECT 1 FROM evaluation_done WHERE user = ? AND semester = ?', u.id, own(u))) })],
  /* Two separate tables. No log entry, no time, no link between both. */
  'POST evaluation': ['in', (u, b) => { const v = EV.accept(b.replies), s = own(u); if (!Object.keys(v).length) fail(400, 'Please reply to at least one question.'); db.tx(() => { if (db.get('SELECT 1 FROM evaluation_done WHERE user = ? AND semester = ?', u.id, s)) fail(409, 'You have already taken part.'); db.run('INSERT INTO evaluation_done VALUES (?, ?)', u.id, s); db.run('INSERT INTO evaluation_replies VALUES (?, ?, ?)', randomUUID(), s, JSON.stringify(v)); }); return {}; }],
  'GET evaluation/results': ['team', () => { const s = semester().id, l = db.all('SELECT value FROM evaluation_replies WHERE semester = ?', s).map(x => EV.accept(JSON.parse(x.value))); return { n: l.length, invited: db.get("SELECT count(*) n FROM users WHERE role = 'student' AND semester = ?", s).n, results: l.length < 5 ? {} : EV.results(l) }; }],
  'GET people': ['team', () => db.all(`SELECT id, name, email, role, active FROM users u WHERE ${MEMBER} ORDER BY role DESC, name = '', name`, semester().id).map(x => ({ ...x, active: undefined, status: x.active ? 'active' : 'invited' }))],
  'POST people': ['team', (u, b) => { let n = 0; for (const e of new Set((b.emails || []).slice(0, 200).map(x => String(x).trim().toLowerCase()))) { if (!/^[^\s@<>"'(),:;]+@[^\s@<>"'(),:;]+\.[^\s@<>"'(),:;]+$/.test(e)) continue; const old = db.get('SELECT * FROM users WHERE email = ?', e), s = semester().id; if (old?.active && (old.role === 'team' || old.semester === s)) continue; const id = old?.id || randomUUID(); if (old) db.run('UPDATE users SET semester = ? WHERE id = ? AND role = \'student\'', s, id); else db.run('INSERT INTO users (id, email, semester, at) VALUES (?, ?, ?, ?)', id, e, s, Date.now()); loginMail({ id, email: e }, true); n++; } mail.send(); return { n }; }],
  'POST people/remove': ['team', (u, b) => { const x = db.get("SELECT * FROM users WHERE id = ? AND role = 'student'", String(b.id)); if (x) { db.run('DELETE FROM mails WHERE recipient = ?', x.email); db.run('DELETE FROM users WHERE id = ?', x.id); } return {}; }],
  'GET mails': ['team', () => db.all("SELECT kind, subject, CASE WHEN kind = 'login' THEN '(contains a personal link)' ELSE text END text, max(at) at, count(*) n, sum(sent IS NOT NULL) sent FROM mails GROUP BY kind, subject ORDER BY at DESC LIMIT 60").map(m => ({ ...m, to: `${m.n} ${m.n === 1 ? 'person' : 'people'}${m.sent < m.n ? `, ${m.n - m.sent} waiting` : ''}` }))],
  'POST news-mail': ['team', (u, b) => { db.run('INSERT OR IGNORE INTO marks VALUES (?, ?)', `news-wait:${String(b.id).slice(0, 60)}`, Date.now()); return {}; }],
  'POST publish': ['team', async (u, b) => { if (!Array.isArray(b.changes) || !b.changes.length || b.changes.length > 60) fail(400, 'There is no change to publish.'); const sha = await site.publish(b.changes, (b.what || []).slice(0, 60).map(x => String(x).slice(0, 200)), u.name || 'Team'); news(); return { sha }; }],
  'GET versions': ['team', (u, b, { p }) => site.versions(p.get('path'))], 'GET version-files': ['team', (u, b, { p }) => site.files(p.get('sha'))], 'GET version': ['team', (u, b, { p }) => site.at(p.get('path'), p.get('sha'))],
  'GET jobs': ['team', (u, b, { p }) => db.get('SELECT unit, step, state, error, at FROM jobs WHERE unit = ? ORDER BY at DESC', +p.get('unit')) || null]
};

/* ---------- Work in the background ---------- */
const students = pref => db.all(`SELECT * FROM users u WHERE active = 1 AND ${MEMBER}`, semester().id).filter(u => shown(u).prefs[pref]);
function news() { for (const m of db.all("SELECT key FROM marks WHERE key LIKE 'news-wait:%'")) { const n = (site.json('data/news.json') || []).find(x => x.id === m.key.slice(10)); if (!n) continue; for (const u of students('news')) mail.add(u.email, 'news', n.title, `${H.plain(n.text.replace(/<br>/g, '\u0000')).replace(/\u0000/g, '\n')}\n\n${URL_}news/${OFF}`, `news:${n.id}:${u.id}`); db.run('DELETE FROM marks WHERE key = ?', m.key); } mail.send(); }
function reminders() { const s = semester(), t = now(); for (const x of s.sessions) { if (!T.hasTime(x.start) || !SEM.isLive(x)) continue; const a = +SEM.starts(x); if (a - 864e5 > t || a < t) continue; for (const u of students('reminders')) mail.add(u.email, 'reminder', `${T.isoDay(new Date(a)) === T.isoDay(new Date(t)) ? 'Today' : 'Tomorrow'}: ${SEM.sessionTitle(x)}`, `${SEM.sessionTitle(x)}\n${T.day(new Date(a))}, ${T.clock(new Date(a))} to ${T.clock(SEM.ends(x))} German time${x.note ? `\n${x.note}` : ''}\n\nThe link to the meeting is on this page:\n${URL_}today/${OFF}`, `reminder:${s.id}:${x.id}:${x.start}:${u.id}`); } mail.send(); }
/* All student data of a course goes away some time after its last day, also if the next course has begun */
function forget() {
  for (const f of readdirSync(join(site.repo, 'data/semesters'))) {
    const s = site.json(`data/semesters/${f}`), key = `forgotten:${s.id}`; if (now() < +T.toDate(T.addDays(s.end, DAYS)) || db.get('SELECT 1 FROM marks WHERE key = ?', key)) continue;
    const n = db.tx(() => {
      const k = db.run("DELETE FROM users WHERE role = 'student' AND semester = ?", s.id).changes; for (const t of ['questions', 'evaluation_done']) db.run(`DELETE FROM ${t} WHERE semester = ?`, s.id);
      for (const t of ['results', 'poll_votes', 'members']) db.run(`DELETE FROM ${t} WHERE user IN (SELECT id FROM users WHERE role = 'team')`);
      db.run(EMPTY); db.run('DELETE FROM mails WHERE recipient NOT IN (SELECT email FROM users)'); db.run('INSERT INTO marks VALUES (?, ?)', key, Date.now()); return k;
    });
    db.raw.exec('VACUUM'); log(`Deleted the data of ${n} students after the ${s.name}`);
  }
}
/* One copy of the database and of the repository for each day. A copy receives its name when it is complete, so a broken one never looks like a good one. */
async function backup() {
  const d = join(DATA, 'backup'), day = new Date().toISOString().slice(0, 10), name = { course: join(d, `course-${day}.sqlite`), site: join(d, `site-${day}.bundle`) }, part = join(d, 'part'); mkdirSync(d, { recursive: true, mode: 0o700 }); if (existsSync(name.course) && existsSync(name.site)) return;
  const save = async (to, f) => { if (existsSync(to)) return; rmSync(part, { force: true }); await f(part); chmodSync(part, 0o600); renameSync(part, to); };
  await save(name.course, f => db.backup(f)); await save(name.site, f => site.bundle(f, readdirSync(d).filter(x => x.endsWith('.bundle')).sort().map(x => join(d, x)).at(-1)));
  for (const x of readdirSync(d)) { const m = x.match(/\d{4}-\d\d-\d\d/); if (m && Date.parse(m[0]) < Date.now() - 15 * 864e5) rmSync(join(d, x), { recursive: true, force: true }); } log('Backup finished');
}
const guard = (name, f) => async () => { try { await f(); } catch (e) { log(name, e.message); } };
setInterval(guard('mail', () => mail.send()), 3e4).unref(); setInterval(guard('reminder', reminders), 6e4).unref(); setInterval(guard('deletion', forget), 36e5).unref(); setInterval(guard('clean', () => { db.run('DELETE FROM login_links WHERE until < ?', Date.now()); db.run('DELETE FROM sessions WHERE until < ?', Date.now()); db.run('DELETE FROM mails WHERE at < ?', Date.now() - 30 * 864e5); uploads.clean(); }), 36e5).unref();
/* Every night after 2:00 UTC. If the server was off at that time, the copy follows later on the same day. */
setInterval(guard('backup', async () => { if (new Date().getUTCHours() >= 2) await backup(); }), 6e5).unref();
/* Some pages show the state of a day, for example "How to apply" after the deadline. After midnight, the site builds itself again. */
let night = false; setInterval(guard('new day', async () => { if (night || T.isoDay(site.built) === T.isoDay(new Date(now()))) return; night = true; try { await site.serial(() => site.build()); log('The pages of the new day are online'); } finally { night = false; } }), 2e4).unref();
setTimeout(guard('start', () => { reminders(); forget(); }), 2000).unref(); if (E.BACKUP_NOW) guard('backup', backup)();

/* ---------- Videos ---------- */
const uploads = new Uploads({ dir: DATA, db, max: MAX, done: (u, file) => { db.run('INSERT INTO jobs (id, unit, file, person, at) VALUES (?, ?, ?, ?, ?)', randomUUID(), u.unit, file, u.user, Date.now()); next(); } });
let working = false; db.run("UPDATE jobs SET state = 'waiting' WHERE state = 'working'");
function next() {
  const j = !working && db.get("SELECT * FROM jobs WHERE state = 'waiting' ORDER BY at"); if (!j) return; working = true; db.run("UPDATE jobs SET state = 'working', step = 1 WHERE id = ?", j.id);
  const work = join(DATA, 'work', j.id), old = site.json(`data/lectures/${String(j.unit).padStart(2, '0')}.json`), c = spawn(process.execPath, [join(HERE, 'worker.mjs'), j.unit, j.file, work, (old?.version || 0) + 1], { cwd: site.repo, env: { ...process.env, COURSE_KEY: KEY }, stdio: ['ignore', 'pipe', 'pipe'] }); let err = '';
  c.stdout.on('data', d => { for (const m of String(d).matchAll(/STEP (\d)/g)) db.run('UPDATE jobs SET step = ? WHERE id = ?', +m[1], j.id); }); c.stderr.on('data', d => { err = (err + d).slice(-600); });
  c.on('close', async code => { try { if (code) throw new Error(err || `Code ${code}`); await site.serial(async () => { const who = db.get('SELECT name FROM users WHERE id = ?', j.person)?.name || 'Team'; site.git('add', '-A'); site.commit(`Video of Unit ${j.unit}, version ${(old?.version || 0) + 1}`, who); await site.build(); }); db.run("UPDATE jobs SET state = 'done', step = 5 WHERE id = ?", j.id); log(`Video of Unit ${j.unit} is online`); } catch (e) { log('video', e.message); db.run("UPDATE jobs SET state = 'failed', error = ? WHERE id = ?", e.message.slice(0, 300), j.id); try { site.git('checkout', '-q', '--', '.'); site.git('clean', '-fdq', 'media', 'data'); } catch {} } rmSync(work, { recursive: true, force: true }); rmSync(j.file, { force: true }); working = false; next(); });
}
next();

/* ---------- HTTP ---------- */
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ics': 'text/calendar; charset=utf-8', '.ts': 'video/mp2t', '.m3u8': 'application/vnd.apple.mpegurl', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json', '.ris': 'application/x-research-info-systems', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, small = new Map();
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...(ORIGIN.startsWith('https') ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}) };
const HIDE = { 'X-Robots-Tag': 'noindex' };
/* Sends a file. If the visitor leaves before the end, or if the file disappears because of a new version, it is closed and the server goes on. */
const send = (r, f, part) => pipeline(createReadStream(f, part), r, () => {});
function file(q, r, path) {
  const top = realpathSync(join(site.out, 'current')); let f = resolve(top, `.${path}`), code = 200; if (f !== top && !f.startsWith(top + sep)) return r.writeHead(404).end();
  if (existsSync(f) && statSync(f).isDirectory()) { /* The address of the folder itself, not the words of the request. They could lead to another website. */ if (!path.endsWith('/')) { const to = f.slice(top.length + 1).split(sep).map(encodeURIComponent).join('/'); return r.writeHead(301, { Location: BASE + (to && `${to}/`) }).end(); } f = join(f, 'index.html'); } if (!existsSync(f)) { f = join(top, '404.html'); code = 404; }
  const s = statSync(f), ext = extname(f), tag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, h = { ...SAFE, /* Search engines stay out until the team opens the site for them */ ...(site.open ? {} : HIDE), 'Content-Type': TYPE[ext] || 'application/octet-stream', ETag: tag, 'Cache-Control': /\.(ts|woff2)$/.test(ext) ? 'public, max-age=2592000' : 'no-cache', 'Accept-Ranges': 'bytes' };
  if (q.headers['if-none-match'] === tag && code === 200) return r.writeHead(304, h).end(); const m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || '');
  if (m && code === 200) { const a = m[1] ? +m[1] : Math.max(0, s.size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1; if (a > b) return r.writeHead(416, { 'Content-Range': `bytes */${s.size}` }).end(); r.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${s.size}`, 'Content-Length': b - a + 1 }); return q.method === 'HEAD' ? r.end() : send(r, f, { start: a, end: b }); }
  const enc = /text|json|javascript|svg|manifest|calendar/.test(h['Content-Type']) && s.size < 3e6 ? (/\bbr\b/.test(q.headers['accept-encoding']) ? 'br' : /gzip/.test(q.headers['accept-encoding']) ? 'gzip' : '') : '';
  if (enc) { const k = `${f}|${tag}|${enc}`; let b = small.get(k); if (!b) { if (small.size > 600) small.clear(); const raw = readFileSync(f); small.set(k, b = enc === 'br' ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : gzipSync(raw)); } r.writeHead(code, { ...h, 'Content-Encoding': enc, Vary: 'Accept-Encoding', 'Content-Length': b.length }); return r.end(q.method === 'HEAD' ? undefined : b); }
  r.writeHead(code, { ...h, 'Content-Length': s.size }); q.method === 'HEAD' ? r.end() : send(r, f);
}
/* Only the team sends large texts, for example when it publishes a unit */
const body = (q, max) => new Promise((ok, no) => { let n = 0; const c = []; q.on('data', d => { n += d.length; if (n > max) { c.length = 0; no(Object.assign(new Error('The request is too large.'), { code: 413 })); } else c.push(d); }); q.on('end', () => { try { const x = c.length ? JSON.parse(Buffer.concat(c)) : {}; if (!x || typeof x !== 'object') throw 0; ok(x); } catch { no(Object.assign(new Error('This request has a wrong form.'), { code: 400 })); } }); q.on('error', no); });
/* Everybody can send any address. A wrong one receives the reply 400. */
const address = t => { try { return new URL(t, 'http://x'); } catch { return fail(400, 'This address has a wrong form.'); } };
const server = createServer(async (q, r) => {
  const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',').at(-1).trim(); let u; q.base = BASE;
  try {
    u = address(q.url);
    if (u.pathname === '/healthz') { db.get('SELECT 1'); return r.writeHead(200).end('ok'); }
    if (!u.pathname.startsWith(BASE)) return u.pathname === BASE.slice(0, -1) || u.pathname === '/' ? r.writeHead(302, { Location: BASE }).end() : r.writeHead(404).end();
    const path = decodeURIComponent(u.pathname.slice(BASE.length - 1));
    if (path.startsWith('/api/')) {
      /* Requests that change something have to come from our own pages */
      if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method) && q.headers.origin !== ORIGIN) fail(403, 'This request does not come from the website.');
      const me = user(q), up = path.match(/^\/api\/upload(?:\/([\w-]+))?$/); if (up) { if (me?.role !== 'team') fail(403, 'Only the team can upload videos.'); return await uploads.handle(q, r, up[1], me); }
      const route = API[`${q.method} ${path.slice(5)}`]; if (!route) fail(404, 'This function does not exist.'); if (route[0] !== 'any' && !me) fail(401, 'Please sign in.'); if (route[0] === 'team' && me.role !== 'team') fail(403, 'Only the team can do this.'); if (me && q.method === 'POST') limit(`u${me.id}`, 120);
      const out = await route[1](me, q.method === 'POST' ? await body(q, me?.role === 'team' ? 12e6 : 1e5) : {}, { q, r, ip, p: u.searchParams }); return r.writeHead(200, { ...SAFE, ...HIDE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(out ?? null));
    }
    if (!['GET', 'HEAD'].includes(q.method)) return r.writeHead(405).end(); file(q, r, path);
  } catch (e) { const code = e instanceof URIError ? 400 : Number.isInteger(e.code) && e.code >= 400 && e.code < 600 ? e.code : 500; if (code === 500) log(q.method, u?.pathname, e.stack); if (r.headersSent) return r.destroy(); r.writeHead(code, { ...SAFE, ...HIDE, 'Content-Type': 'application/json' }).end(JSON.stringify({ message: code === 500 ? 'Something went wrong on the server. Please try again.' : e.message })); if (code === 413) setTimeout(() => q.destroy(), 2e4).unref(); }
});
/* A task in the background that fails goes into the log. It does not stop the website. */
process.on('unhandledRejection', e => log('A task has failed:', e?.stack || e));
server.requestTimeout = 0; server.headersTimeout = 6e4; server.listen(PORT, E.HOST || '0.0.0.0', () => log(`The website runs at ${URL_} (port ${PORT})`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { log('Stop'); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 4000).unref(); server.closeIdleConnections(); });
