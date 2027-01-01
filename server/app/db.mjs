/* The database: one SQLite file. Node contains SQLite, so no other software is necessary. */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function open(file) {
  mkdirSync(dirname(file), { recursive: true }); const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT 'student', person TEXT, active INTEGER NOT NULL DEFAULT 0, prefs TEXT NOT NULL DEFAULT '{}', semester TEXT, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_links (hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key BLOB NOT NULL, counter INTEGER NOT NULL, transports TEXT, at INTEGER NOT NULL);
-- A question without a name has no user. The server does not know who asked it either, only in which course.
CREATE TABLE IF NOT EXISTS questions (id TEXT PRIMARY KEY, kind TEXT NOT NULL, place TEXT NOT NULL, text TEXT NOT NULL, user TEXT REFERENCES users(id) ON DELETE CASCADE, video INTEGER, consult INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, semester TEXT);
CREATE TABLE IF NOT EXISTS replies (id TEXT PRIMARY KEY, question TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE, text TEXT NOT NULL, user TEXT REFERENCES users(id) ON DELETE CASCADE, team INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS votes (question TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (question, user));
CREATE TABLE IF NOT EXISTS results (key TEXT NOT NULL, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, value TEXT NOT NULL, PRIMARY KEY (key, user));
CREATE TABLE IF NOT EXISTS poll_votes (session TEXT NOT NULL, option TEXT NOT NULL, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (session, option, user));
CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, title TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS members (user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, grp TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE);
-- Evaluation: two tables without a link. Random keys and tables without row numbers hide the order in which people took part.
CREATE TABLE IF NOT EXISTS evaluation_done (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, semester TEXT NOT NULL, PRIMARY KEY (user, semester)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS evaluation_replies (id TEXT PRIMARY KEY, semester TEXT NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS mails (id TEXT PRIMARY KEY, recipient TEXT NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, sent INTEGER, tries INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS uploads (id TEXT PRIMARY KEY, user TEXT NOT NULL, unit INTEGER NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, unit INTEGER NOT NULL, file TEXT NOT NULL, person TEXT, step INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'waiting', error TEXT, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS marks (key TEXT PRIMARY KEY, at INTEGER NOT NULL);`);
  /* Databases of the first version have no semester for a question */
  if (!db.prepare('PRAGMA table_info(questions)').all().some(c => c.name === 'semester')) db.exec('ALTER TABLE questions ADD COLUMN semester TEXT');
  const cache = new Map(), q = sql => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
  return { raw: db, all: (sql, ...a) => q(sql).all(...a), get: (sql, ...a) => q(sql).get(...a), run: (sql, ...a) => q(sql).run(...a), tx(f) { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }, /* A copy of the database without the list of who has taken part in the evaluation. Otherwise, the copies of two days could show whose replies are new. */
    backup(file) { db.prepare('VACUUM INTO ?').run(file); const c = new DatabaseSync(file); c.exec('DELETE FROM evaluation_done; VACUUM'); c.close(); } };
}
