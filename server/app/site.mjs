/* The website files on the server: a Git working copy with the same data and page code as the public version.
   Each published change is one commit. After a commit, the site builds itself into a new folder and then takes the place of the old one. */
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, renameSync, readdirSync, symlinkSync, linkSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
const run = promisify(execFile), OK = /^data\/(course|team|links|glossary|news|faq|questions|simulations|library|organisations|careers|translations)\.json$|^data\/(units|lectures)\/\d\d\.json$|^data\/semesters\/[\w-]+\.json$|^data\/locked\/(zoom|drive)\.json$|^data\/locked\/lectures\/\d\d\.json$/;
export const allowed = p => OK.test(p);
/* Not "cp -a": it also copies the SELinux label of the container. After a restart, the next container has another label and could not read the files. */
const COPY = ['-R', '--preserve=mode,timestamps'];
/* The program: a new version of the image replaces these parts. The translations belong to it. The corrections of the team are in data/translations.json. */
const PROGRAM = ['lib', 'assets', 'widgets', 'tools', 'build.mjs', 'data/i18n'];
export class Site {
  constructor({ dir, source, url, log, now = Date.now }) { Object.assign(this, { dir, repo: join(dir, 'site'), out: join(dir, 'public'), source, url, log, now, queue: Promise.resolve() }); }
  git(...a) { return execFileSync('git', ['-c', 'safe.directory=*', '-C', this.repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }); }
  /* The first start copies the files of the image. A later version of the image updates the program and keeps what the team has written. */
  async start() {
    mkdirSync(this.out, { recursive: true });
    let empty = !existsSync(join(this.repo, '.git')); if (!empty) try { this.git('rev-parse', '-q', '--verify', 'HEAD'); } catch { empty = true; /* The first start was interrupted */ }
    if (empty) { mkdirSync(this.repo, { recursive: true }); for (const d of ['lib', 'assets', 'widgets', 'tools', 'data', 'media', 'build.mjs', '.gitignore']) this.take(d); execFileSync('git', ['init', '-q', '-b', 'main', this.repo]); this.git('add', '-A'); this.commit('First version', 'Course website'); }
    else if (this.code(this.source) !== this.code(this.repo)) { PROGRAM.forEach(d => this.take(d)); this.news(); this.git('add', '-A'); if (this.git('status', '--porcelain').trim()) this.commit('New version of the website', 'Course website'); }
    await this.build();
  }
  code(d) { return execFileSync('sh', ['-c', `cd "$0" && find ${PROGRAM.join(' ')} -type f -exec sha1sum {} + 2>/dev/null | sort | sha1sum`, d], { encoding: 'utf8' }); }
  take(p) { const from = join(this.source, p), to = join(this.repo, p); if (!existsSync(from)) return; rmSync(to, { recursive: true, force: true }); mkdirSync(dirname(to), { recursive: true }); execFileSync('cp', [...COPY, from, to]); }
  /* Data of the new version: files that the team cannot change, and files that never existed here, for example a new list, a semester or a lecture. A file that somebody has deleted here does not come back. */
  news() {
    for (const f of readdirSync(join(this.source, 'data'), { recursive: true })) {
      const p = `data/${f}`, n = p.match(/^data\/lectures\/(\d\d)\.json$/)?.[1]; if (!p.endsWith('.json') || /^data\/(i18n|queue|locked\/lectures)\//.test(p)) continue;
      if (allowed(p) && (existsSync(join(this.repo, p)) || this.git('log', '-1', '--format=%h', '--', p).trim())) continue;
      if (n) { /* A lecture has three parts. A link to Google Drive is not one of them. */ if (!JSON.parse(readFileSync(join(this.source, p), 'utf8')).media) continue; this.take(`data/locked/lectures/${n}.json`); this.take(`media/unit-${n}`); }
      this.take(p);
    }
  }
  read(p) { try { return readFileSync(join(this.repo, p), 'utf8'); } catch { return null; } }
  /* The whole repository in one file. If nothing has changed since the last copy, both names lead to the same file, so the copy needs no space. */
  async bundle(file, last) { try { if (last && this.git('bundle', 'list-heads', last).startsWith(this.git('rev-parse', 'HEAD').trim())) return linkSync(last, file); } catch {} await run('git', ['-c', 'safe.directory=*', '-C', this.repo, 'bundle', 'create', '-q', file, 'main'], { maxBuffer: 1 << 26 }); }
  json(p) { const t = this.read(p); return t === null ? null : JSON.parse(t); }
  commit(message, who) { this.git('-c', `user.name=${who}`, '-c', 'user.email=x-risk@fernuni-hagen.de', 'commit', '-q', '--allow-empty', '-m', message); }
  /* One change after the other */
  serial(f) { const p = this.queue.then(f, f); this.queue = p.catch(() => {}); return p; }
  publish(changes, what, who) {
    return this.serial(async () => {
      const { merge, format } = await import(pathToFileURL(join(this.repo, 'lib/merge.mjs')).href); const before = this.git('rev-parse', 'HEAD').trim();
      for (const c of changes) { if (!allowed(c.path)) throw Object.assign(new Error('This file cannot be changed here.'), { code: 400 }); const f = join(this.repo, c.path); if (c.now === null) rmSync(f, { force: true }); else { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, format(merge(c.was ?? null, c.now, this.json(c.path)))); } }
      this.git('add', '-A'); if (!this.git('status', '--porcelain').trim()) return before; this.commit(`${who.split(' ').at(-1) ? who : 'Team'}: ${what[0]}${what.length > 1 ? ` and ${what.length - 1} more` : ''}\n\n${what.map(w => `- ${w}`).join('\n')}`, who);
      try { await this.build(); } catch (e) { this.git('reset', '-q', '--hard', before); throw e; } return this.git('rev-parse', 'HEAD').trim();
    });
  }
  async build() {
    this.built = new Date(this.now()); const name = `v${Date.now()}`, tmp = join(this.out, name); await run('node', ['build.mjs'], { cwd: this.repo, env: { ...process.env, XR_SERVER: '1', SITE_URL: this.url, OUT_DIR: `${tmp}/`, BUILD_TIME: this.built.toISOString(), GITHUB_SHA: this.git('rev-parse', 'HEAD').trim() }, maxBuffer: 1 << 26 });
    if (process.env.CHROME) await run('node', ['tools/pdf.mjs', `${tmp}/`], { cwd: this.repo, maxBuffer: 1 << 26 }).catch(e => this.log('pdf', e.message)); else await run('node', ['tools/pdf.mjs', `${tmp}/`], { cwd: this.repo }).catch(() => {});
    const link = join(this.out, 'current.new'); rmSync(link, { force: true }); symlinkSync(name, link); renameSync(link, join(this.out, 'current')); this.open = this.json('data/course.json').searchEngines === true;
    for (const d of readdirSync(this.out)) if (/^v\d+$/.test(d) && d !== name && statSync(join(this.out, d)).mtimeMs < Date.now() - 60000) rmSync(join(this.out, d), { recursive: true, force: true });
  }
  versions(path) { const safe = path && allowed(path) ? path : 'data'; return this.git('log', '-40', '--format=%H%x1f%s%x1f%an%x1f%aI', '--', safe).trim().split('\n').filter(Boolean).map(l => { const [sha, title, who, at] = l.split('\x1f'); return { sha, title, who, at }; }); }
  files(sha) { try { return /^[0-9a-f]{40}$/.test(sha) ? this.git('show', '--name-only', '--format=', sha).trim().split('\n').filter(f => f.startsWith('data/')) : []; } catch { return []; } }
  at(path, sha) { if (!allowed(path) || !/^[0-9a-f]{40}$/.test(sha)) return null; try { return JSON.parse(this.git('show', `${sha}:${path}`)); } catch { return null; } }
}
