/* Changes an uploaded video into the encrypted lecture: node server/app/worker.mjs <unit> <file> <folder> <version>. The server starts it for one video at a time. */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const [unit, file, work, version] = process.argv.slice(2); process.env.WORK = work; mkdirSync(work, { recursive: true });
const L = await import(pathToFileURL(join(process.cwd(), 'tools/lecture.mjs')).href), step = n => process.stdout.write(`STEP ${n}\n`), key = randomBytes(16), keyFile = join(work, 'lecture.key'); writeFileSync(keyFile, key, { mode: 0o600 });
step(1); L.convert(file, join(work, 'hls'), keyFile); step(2);
const w = process.env.WHISPER, model = process.env.WHISPER_MODEL, r = spawnSync(w, ['-m', model, '-f', join(work, 'audio.wav'), '-l', 'en', '-t', process.env.WHISPER_THREADS || '4', '-oj', '-of', join(work, 'whisper')], { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status) { console.error(String(r.stderr || r.error).slice(-800)); process.exit(1); }
writeFileSync(join(work, 'captions.json'), JSON.stringify(L.sentences(JSON.parse(readFileSync(join(work, 'whisper.json'), 'utf8'))))); step(3); await L.save(+unit, process.env.COURSE_KEY, { hls: key, version: +version }); step(4);
