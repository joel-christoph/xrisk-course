/* Tests the settings of the server and says in plain words what is wrong: node check.mjs
   With an email address of the team, it makes a link for the sign-in: node check.mjs florian@example.org
   install.sh uses both. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import nodemailer from 'nodemailer';
import { open } from './db.mjs';
const E = process.env, DATA = E.DATA_DIR || '/data', SITE = join(DATA, 'site'), json = p => JSON.parse(readFileSync(join(SITE, p), 'utf8')), who = process.argv[2]?.trim();
if (who) {
  const db = open(join(DATA, 'course.sqlite')), u = db.get("SELECT id, name FROM users WHERE email = ? AND role = 'team'", who); if (!u) { console.log(`${who} is not in the setting TEAM.`); process.exit(1); }
  const t = randomBytes(32).toString('base64url'); db.run('INSERT INTO login_links VALUES (?, ?, ?)', createHash('sha256').update(t).digest('hex'), u.id, Date.now() + 9e5);
  console.log(`This link signs in ${u.name}. It works once, within 15 minutes.\n${E.SITE_URL.replace(/\/?$/, '/')}account/#login=${t}`); process.exit(0);
}
let bad = 0; const say = (ok, good, wrong, help) => { if (!ok) bad++; console.log(ok ? `ok       ${good}` : `PROBLEM  ${wrong}\n         ${help}`); };
/* The course key has to open the lectures */
const { unseal } = await import(pathToFileURL(join(SITE, 'lib/crypto.mjs')).href), dir = 'data/locked/lectures', L = existsSync(join(SITE, dir)) ? readdirSync(join(SITE, dir)).filter(f => f.endsWith('.json')) : []; let opens = 0;
for (const f of L) try { await unseal(E.COURSE_KEY, json(`${dir}/${f}`)); opens++; } catch {}
say(opens === L.length, 'Course key: it opens the lectures.', `Course key: it opens ${opens} of ${L.length} lectures.`, 'Copy it again. The public website shows it in the team area: Set-up, step 2.');
/* The team */
const ids = new Set(json('data/team.json').map(p => p.id)), T = String(E.TEAM || '').split(',').map(x => x.split('=').map(s => s.trim())).filter(([m]) => m), odd = T.filter(([m, id]) => !m.includes('@') || !ids.has(id)).map(x => x.join('='));
say(T.length && !odd.length, `Team: ${T.length} ${T.length === 1 ? 'person has' : 'people have'} an account.`, odd.length ? `Team: this entry is not right: ${odd.join(', ')}` : 'Team: nobody has an account.', 'An entry has the form florian@example.org=jehn. The names after = are in data/team.json.');
/* Without emails, nobody can sign in */
const mail = E.SMTP_URL ? await Promise.race([nodemailer.createTransport(E.SMTP_URL).verify().then(() => '', e => e.message), new Promise(ok => setTimeout(ok, 15000, 'It does not reply.'))]) : 'The setting SMTP_URL is empty.';
say(!mail, 'Mail server: it accepts the connection.', `Mail server: ${mail}`, 'Without emails, nobody receives a link for the sign-in.');
process.exit(bad ? 1 : 0);
