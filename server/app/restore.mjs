/* Brings back the backup of one day: node restore.mjs 2027-05-01. The website must not run at that time. install.sh stops it first and starts it again.
   What was there until now moves into the folder backup/before-…, so nothing is lost. The server deletes this folder after 15 days, like every backup. */
import { existsSync, readdirSync, mkdirSync, renameSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const DATA = process.env.DATA_DIR || '/data', B = join(DATA, 'backup'), day = process.argv[2], days = (existsSync(B) ? readdirSync(B) : []).map(f => f.match(/^course-(\d{4}-\d\d-\d\d)\.sqlite$/)?.[1]).filter(Boolean).sort();
if (!days.includes(day)) { console.log(days.length ? `There are backups of these days: ${days.join(', ')}` : 'There is no backup yet. The server makes one every night.'); process.exit(2); }
const old = join(B, `before-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`), site = join(DATA, 'site'), bundle = join(B, `site-${day}.bundle`), git = (...a) => execFileSync('git', ['-c', 'safe.directory=*', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const away = f => { if (!existsSync(join(DATA, f))) return; mkdirSync(old, { recursive: true, mode: 0o700 }); renameSync(join(DATA, f), join(old, f)); };
for (const f of ['course.sqlite', 'course.sqlite-wal', 'course.sqlite-shm']) away(f); copyFileSync(join(B, `course-${day}.sqlite`), join(DATA, 'course.sqlite')); console.log(`Accounts, questions and votes: back to ${day}.`);
/* If this server already has every text and video of that day, for example after a loss of the database alone, the newer texts stay */
const has = () => { try { git('-C', site, 'merge-base', '--is-ancestor', git('bundle', 'list-heads', bundle).split(' ')[0], 'HEAD'); return true; } catch { return false; } };
if (!existsSync(bundle) || has()) console.log('Texts and videos: this server has everything of that day. Newer changes stay.');
else { away('site'); git('clone', '-q', '-b', 'main', bundle, site); git('-C', site, 'remote', 'remove', 'origin'); console.log(`Texts and videos: back to ${day}.`); }
/* In the container, this runs as root, because copied backups can belong to root. The website runs as the user "node". */
if (process.getuid() === 0 && process.env.DATA_DIR === '/data') execFileSync('chown', ['-R', 'node:node', DATA]);
