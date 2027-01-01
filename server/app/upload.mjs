/* Uploads that continue after an interruption: the protocol tus 1.0.0 (https://tus.io), parts "core", "creation" and "termination" */
import { createWriteStream, existsSync, mkdirSync, statSync, writeFileSync, rmSync, statfsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
const H = { 'Tus-Resumable': '1.0.0', 'Cache-Control': 'no-store' }, busy = new Set();
export class Uploads {
  constructor({ dir, db, max, done }) { Object.assign(this, { dir: join(dir, 'uploads'), db, max, done }); mkdirSync(this.dir, { recursive: true, mode: 0o700 }); }
  file(id) { return join(this.dir, id); }
  async handle(q, r, id, user) {
    const end = (code, h = {}, t = '') => r.writeHead(code, { ...H, ...h }).end(t);
    if (q.method === 'OPTIONS') return end(204, { 'Tus-Version': '1.0.0', 'Tus-Extension': 'creation,termination', 'Tus-Max-Size': this.max }); if (q.headers['tus-resumable'] !== '1.0.0') return end(412, { 'Tus-Version': '1.0.0' });
    if (q.method === 'POST' && !id) {
      const size = +q.headers['upload-length'], meta = Object.fromEntries(String(q.headers['upload-metadata'] || '').split(',').map(p => p.trim().split(' ')).filter(p => p[0]).map(([k, v]) => [k, Buffer.from(v || '', 'base64').toString()])), unit = +meta.unit; if (!Number.isInteger(size) || size < 1 || !(unit >= 1 && unit <= 16)) return end(400); if (size > this.max) return end(413);
      const fs = statfsSync(this.dir); if (fs.bavail * fs.bsize < size * 2.5) return end(507, {}, 'The server has too little free space.'); const u = randomUUID(); writeFileSync(this.file(u), '', { mode: 0o600 }); this.db.run('INSERT INTO uploads (id, user, unit, name, size, at) VALUES (?, ?, ?, ?, ?, ?)', u, user.id, unit, String(meta.filename || 'video').slice(0, 200), size, Date.now()); return end(201, { Location: `${q.base}api/upload/${u}`, 'Upload-Offset': 0 });
    }
    const u = this.db.get('SELECT * FROM uploads WHERE id = ? AND user = ?', String(id), user.id); if (!u || !existsSync(this.file(u.id))) return end(404); const at = () => statSync(this.file(u.id)).size;
    if (q.method === 'HEAD') return end(200, { 'Upload-Offset': at(), 'Upload-Length': u.size }); if (q.method === 'DELETE') { this.remove(u.id); return end(204); }
    if (q.method !== 'PATCH') return end(405); if (q.headers['content-type'] !== 'application/offset+octet-stream') return end(415); if (+q.headers['upload-offset'] !== at()) return end(409, { 'Upload-Offset': at() }); if (busy.has(u.id)) return end(423); if (+q.headers['content-length'] > u.size - at()) return end(413); busy.add(u.id);
    try { await pipeline(q, createWriteStream(this.file(u.id), { flags: 'a' })); } catch {} finally { busy.delete(u.id); }
    if (at() >= u.size && !u.done) { this.db.run('UPDATE uploads SET done = 1 WHERE id = ?', u.id); this.done(u, this.file(u.id)); } if (!r.destroyed) end(204, { 'Upload-Offset': at() });
  }
  remove(id) { rmSync(this.file(id), { force: true }); this.db.run('DELETE FROM uploads WHERE id = ?', id); }
  /* Uploads that nobody has finished within a week */
  clean() { for (const u of this.db.all('SELECT id FROM uploads WHERE at < ?', Date.now() - 7 * 864e5)) this.remove(u.id); }
}
