/* Emails wait in the database until the mail server has accepted them. If it does not reply, the server tries again later. */
import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
export class Mail {
  constructor({ db, smtp, from, log }) { Object.assign(this, { db, from, log }); this.t = smtp ? nodemailer.createTransport(smtp) : null; }
  /* The same id goes out only once, for example one reminder for one person and one session */
  add(recipient, kind, subject, text, id = randomUUID()) { this.db.run('INSERT OR IGNORE INTO mails (id, recipient, kind, subject, text, at) VALUES (?, ?, ?, ?, ?, ?)', id, recipient, kind, subject, text, Date.now()); }
  async send() {
    if (!this.t || this.busy) return; this.busy = true;
    try { for (const m of this.db.all('SELECT * FROM mails WHERE sent IS NULL AND tries < 8 AND at <= ? ORDER BY at LIMIT 40', Date.now())) { try { await this.t.sendMail({ from: this.from, to: m.recipient, subject: m.subject, text: m.text, headers: { 'Auto-Submitted': 'auto-generated' } }); this.db.run('UPDATE mails SET sent = ?, text = CASE WHEN kind = \'login\' THEN \'\' ELSE text END WHERE id = ?', Date.now(), m.id); } catch (e) { this.log('mail', e.message); this.db.run('UPDATE mails SET tries = tries + 1, at = ? WHERE id = ?', Date.now() + 6e4 * 2 ** m.tries, m.id); } } } finally { this.busy = false; }
  }
}
