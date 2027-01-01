/* The functions of the server version, played by the browser with invented data. Changes stay in this browser. */
import { read, write } from './state.mjs';
import { now, root, loadAll } from './data.mjs';
import { QUESTIONS, GROUPS, POLLS, REPLIES, EVALUATION, NAMES, SAMPLE_TEAM } from './sample-data.mjs';
import { summary } from '../../lib/results.mjs';
import { accept } from '../../lib/evaluation.mjs';
import * as S from '../../lib/semester.mjs';
import * as T from '../../lib/time.mjs';
const get = () => read('xr-sample-db') || {}, set = f => { const d = get(); f(d); write('xr-sample-db', d); }, team = () => read('xr-sample')?.role === 'team', ME = 'You', uid = () => `m${Date.now().toString(36)}`;
const people = () => NAMES.map((n, i) => ({ id: `p${i}`, name: i > 22 ? '' : n, email: `${n.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/[^a-z]+/g, '.')}@example.org`, status: i > 22 ? 'invited' : 'active', role: 'student' }));
export const api = {
  sample: true,
  async me() { return { name: team() ? SAMPLE_TEAM.name : get().name || 'Alex Muster', email: 'alex.muster@example.org', role: team() ? 'team' : 'student', prefs: get().prefs || { reminders: true, news: true, replies: true } }; },
  async questions(q) {
    const d = get(), at = +now();
    return [...(d.asked || []), ...QUESTIONS].filter(x => !(d.gone || []).includes(x.id) && x.at <= at + 6e4 && (q.unit ? x.unit === q.unit : q.session ? x.session === q.session : q.board ? x.board : true)).map(x => { const c = (d.change || {})[x.id] || {}, voted = (d.votes || []).includes(x.id); return { ...x, replies: [...x.replies, ...(c.replies || [])], consult: c.consult ?? x.consult ?? false, votes: x.votes + (voted ? 1 : 0), voted }; }).sort((a, b) => b.votes - a.votes || b.at - a.at);
  },
  async ask(q) { set(d => { (d.asked ||= []).unshift({ id: uid(), unit: q.unit, session: q.session, board: q.board || Boolean(q.other), text: q.text, by: q.anonymous ? '' : team() ? SAMPLE_TEAM.name : ME, mine: true, at: +now(), votes: 0, video: q.video, replies: [] }); }); },
  async vote(id) { set(d => { const v = d.votes ||= []; d.votes = v.includes(id) ? v.filter(x => x !== id) : [...v, id]; }); },
  async reply(id, { text, anonymous }) { set(d => { const c = (d.change ||= {})[id] ||= {}; (c.replies ||= []).push({ team: team(), by: anonymous ? '' : team() ? SAMPLE_TEAM.name : ME, text, at: +now() }); }); },
  async mark(id, x) { set(d => { Object.assign((d.change ||= {})[id] ||= {}, x); }); },
  async remove(id) { set(d => { (d.gone ||= []).push(id); }); },
  async submit(key, v) { set(d => { (d.mine ||= {})[key] = v; }); },
  async results(key) { const m = get().mine?.[key]; return summary(key, [...REPLIES(key), ...(m ? [m] : [])]); },
  async poll(id) { const p = POLLS[id]; if (!p) return null; const mine = get().polls?.[id] || []; return { options: p.options.map(o => ({ o, n: p.votes[o] + (mine.includes(o) ? 1 : 0), mine: mine.includes(o) })), n: 22 + (mine.length ? 1 : 0) }; },
  async pollVote(id, l) { set(d => { (d.polls ||= {})[id] = l; }); },
  async groups() { const d = get(), g = [...(d.newGroups || []), ...GROUPS]; return g.map(x => ({ ...x, people: [...x.people, ...(d.group === x.id && !x.people.includes(ME) ? [ME] : [])], mine: d.group === x.id })); },
  async join(id) { set(d => { d.group = id; }); }, async leave() { set(d => { delete d.group; }); },
  async newGroup(g) { const id = uid(); set(d => { (d.newGroups ||= []).unshift({ id, ...g, people: [] }); d.group = id; }); },
  async mails() {
    const db = await loadAll(), t = +now(), d = get(), out = [{ subject: 'Your invitation to the course', at: +new Date('2027-04-01T08:00Z'), text: `Hello,\n\nyou have a place in the course “${db.course.title}”. Open this link to sign in for the first time:\n${root}account/\n\nThe link works for seven days.\n\nThe course team` }];
    for (const s of db.semester.sessions) if (T.hasTime(s.start) && S.isLive(s) && +S.starts(s) - 864e5 < t) out.push({ subject: `Tomorrow: ${S.sessionTitle(s)}`, at: +S.starts(s) - 864e5, text: `${S.sessionTitle(s)}\n${T.day(S.starts(s))}, ${T.clock(S.starts(s))} to ${T.clock(S.ends(s))} German time\n\nThe link to the meeting is on this page:\n${root}today/` });
    for (const n of db.news) if (+new Date(n.at) <= t) out.push({ subject: n.title, at: +new Date(n.at), text: n.text.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '') });
    for (const q of await this.questions({})) if (q.mine) for (const r of q.replies) if (r.team) out.push({ subject: 'The team has replied to your question', at: r.at, text: `Your question: ${q.text}\n\n${r.by}: ${r.text}` });
    return out.map(m => ({ to: team() ? 'all students' : 'alex.muster@example.org', ...m })).sort((a, b) => b.at - a.at);
  },
  async mailNews() {}, async setMe(x) { set(d => { Object.assign(d, x); }); },
  async evaluationDone() { return Boolean(get().evaluated); }, async evaluate(r) { set(d => { d.evaluated = accept(r); }); },
  /* The own replies count too, so the team sees them in the results */
  async evaluationResults() { const e = structuredClone(EVALUATION), mine = get().evaluated; if (mine) { e.n++; for (const [k, x] of Object.entries(mine)) typeof x === 'string' ? e.results[k].push(x) : e.results[k][x]++; } return e; },
  async people() { const d = get(); return [{ id: 'team', name: SAMPLE_TEAM.name, email: 'nora.beispiel@example.org', role: 'team' }, ...(d.invited || []).map((e, i) => ({ id: `i${i}-${e}`, name: '', email: e, status: 'invited', role: 'student' })), ...people()].filter(p => !(d.off || []).includes(p.id)); },
  async invite(l) { set(d => { d.invited = [...new Set([...l, ...(d.invited || [])])]; }); }, async removePerson(id) { set(d => { (d.off ||= []).push(id); }); },
  /* Shows the steps of the server. The file does not leave the computer. */
  async upload(file, n, el) {
    const steps = ['Upload the file', 'Measure the loudness', 'Convert the video', 'Make the captions', 'Encrypt the lecture', 'Publish the page']; el.innerHTML = `<p class="sample-mark" style="margin-top:.8rem">Sample: “${file.name.replace(/[<&]/g, '')}” stays on your computer.</p><ol class="steps run">${steps.map(s => `<li><p>${s}</p></li>`).join('')}</ol>`; const li = [...el.querySelectorAll('li')];
    for (const x of li) { x.className = 'busy'; await new Promise(r => setTimeout(r, 900)); x.className = 'ok'; x.querySelector('p').insertAdjacentHTML('beforeend', '<span class="vh">, done</span>'); } el.insertAdjacentHTML('beforeend', `<p class="good">In the server version, the video of Unit ${n} would be online now.</p>`);
  },
  async forgetMe() { write('xr-sample-db', null); write('xr-sample-me', null); }
};
