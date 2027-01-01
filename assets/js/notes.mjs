/* The page with all private notes, and the way to another device */
import { get, put, read, write, sample } from './state.mjs';
import { loadAll, root, semester, still, choose, forget } from './data.mjs';
import { esc, plain } from '../../lib/html.mjs';
import { time } from '../../lib/pages.mjs';
import { plate } from '../../lib/plates.mjs';
import { L, keep, bare } from '../../lib/lang.mjs';
/* Data from a file and data of this browser come together. For each note, the newer text stays, so an old file deletes nothing. mine: the faculty, the units of the own choice and the plan for self-study stay as they are in this browser. */
const longer = (a, b) => (a?.text || '').length > (b?.text || '').length ? a : b;
export function merge(now, d, mine = false) {
  const notes = { ...now.notes }, vnotes = { ...now.vnotes }, last = mine ? now : d, both = k => ({ ...now[k], ...d[k] }), other = now.faculty && d.faculty && now.faculty !== d.faculty;
  for (const [k, n] of Object.entries(d.notes || {})) if (!notes[k]?.text || (n.at || 0) >= (notes[k].at || 0)) notes[k] = n;
  for (const [u, l] of Object.entries(d.vnotes || {})) { const all = new Map((vnotes[u] || []).map(x => [x.at, x])); l.forEach(x => all.set(x.at, longer(all.get(x.at), x))); vnotes[u] = [...all.values()]; }
  return { ...now, ...d, ...last, chosen: other ? last.chosen || [] : [...new Set([...(now.chosen || []), ...(d.chosen || [])])], ticks: both('ticks'), terms: both('terms'), whole: both('whole'), notes, vnotes };
}
export async function start() {
  /* On a page in another language, the questions have their translation. The notes stay as they were written. */
  const I = L.on ? await import('./i18n.mjs') : null, say = I ? I.say : s => s, text = I ? I.sayHtml : plain;
  const db = await loadAll(), box = document.getElementById('notes'), $ = q => document.querySelector(q); let parts;
  const draw = () => { const s = get(); parts = [];
  for (const u of db.units) {
    const a = u.questions.filter(q => s.notes?.[q.id]?.text).map(q => ({ q: text(q.text), t: s.notes[q.id].text, url: `units/${u.number}/#${q.id}` })), b = (s.vnotes?.[u.number] || []).slice().sort((x, y) => x.t - y.t).map(x => ({ q: say(`Video at ${time(x.t)}`), t: x.text, url: `units/${u.number}/#t=${x.t}` })), w = Object.entries(s.notes || {}).filter(([k, v]) => k.startsWith(`u${u.number}-w`) && v.text).map(([, v]) => ({ q: v.about || say('Try it'), t: v.text, url: `units/${u.number}/#try` }));
    if (a.length + b.length + w.length) parts.push({ u, list: [...a, ...w, ...b] });
  }
  box.innerHTML = parts.length ? parts.map(({ u, list }) => `<section class="row nt-u">${plate(u.number, { cls: 'disc' })}<h2>Unit ${u.number}, ${esc(u.discipline)}</h2><ul class="nts">${list.map(x => `<li><p class="small"><a href="${root}${x.url}">${keep(esc(x.q))}</a></p><p dir="auto">${keep(esc(x.t))}</p></li>`).join('')}</ul></section>`).join('') : `<div class="row"><div class="stack prose"><p>You have not written a note yet. You find the fields below the reflection questions and below each video.</p><p class="acts"><a class="btn" href="${root}units/">Choose a unit</a></p></div></div>`;
  $('[data-notes-acts]').hidden = !parts.length; }; draw();
  const save = (name, text, type) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('[data-notes-save]').addEventListener('click', () => save('my-notes.txt', parts.map(({ u, list }) => `${bare(say(`Unit ${u.number}, ${u.discipline}`)).toLocaleUpperCase(L.locale)}\n\n${list.map(x => `${x.q}\n${x.t}\n`).join('\n')}`).join('\n\n'), 'text/plain'));
  const back = $('[data-backup-say]'), input = $('[data-restore]');
  /* After each change, the reader can go back to the state before it until the page is closed */
  const undo = (text, from, f) => { back.innerHTML = `${text} <button type="button" class="quiet-b">Undo</button>`; const u = back.querySelector('button'); u.onclick = () => { f(); draw(); back.textContent = 'Your data is as it was before.'; from.focus(); }; return u; };
  const windowOf = (id, html, from) => { const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', id); d.innerHTML = `<div class="dlg">${html}</div>`; document.body.append(d); d.addEventListener('close', () => { d.remove(); if (document.activeElement === document.body) from.focus(); }); d.querySelector('[data-no]').onclick = () => d.close(); d.showModal(); return d; };
  /* The file does not contain the access to the lectures. People enter the course password again on the other device. */
  $('[data-backup]').addEventListener('click', () => { save('xrisk-course-my-data.json', JSON.stringify({ kind: 'xrisk-course', version: 1, saved: new Date().toISOString(), data: get(), semester: semester(db).id }, null, 1), 'application/json'); back.textContent = 'The file is in your downloads.'; });
  /* true: take the faculty and the semester of the file. false: keep those of this browser. null: change nothing. */
  const ask = rows => new Promise(done => {
    let answer = null; const what = rows.map(r => r[0]).join(' and '), d = windowOf('two-h', `<header><h2 id="two-h">Replace ${what} of this browser?</h2></header><dl class="facts">${['This browser', 'The file'].map((t, i) => `<div><dt>${t}</dt>${rows.map(r => `<dd>${esc(r[i + 1])}</dd>`).join('')}</div>`).join('')}</dl><p>In both cases, the notes and the progress of the file are added.</p><p class="acts"><button type="button" class="btn line" data-keep autofocus>Keep</button><button type="button" class="btn" data-replace>Replace</button></p><p><button type="button" class="quiet-b" data-no>Cancel</button></p>`, input);
    d.querySelector('[data-keep]').onclick = () => { answer = false; d.close(); }; d.querySelector('[data-replace]').onclick = () => { answer = true; d.close(); }; d.addEventListener('close', () => done(answer));
  });
  input.addEventListener('change', async () => {
    const f = input.files[0]; if (!f) return; back.textContent = ''; let j;
    try { j = JSON.parse(await f.text()); if (j.kind !== 'xrisk-course') throw 0; } catch { back.textContent = 'This file does not contain data from this website.'; return; } finally { /* The same file can be chosen again */ input.value = ''; }
    const s = get(), d = j.data || {}, was = [structuredClone(s), read('xr-sem')], here = semester(db), there = !sample() && db.semesters.find(x => x.id === j.semester && x.id !== here.id && still(x)), name = id => db.course.facultyChoices.find(x => x.id === id)?.name || id, rows = [];
    if (s.faculty && d.faculty && s.faculty !== d.faculty) rows.push(['the faculty', name(s.faculty), name(d.faculty)]);
    /* A browser without any data takes the semester of the file without a question */
    if (there && (was[1] || Object.keys(s).length)) rows.push(['the semester', here.name, there.name]);
    const take = rows.length ? await ask(rows) : true; if (take === null) return;
    put(merge(s, d, !take)); if (there && take) choose(db, there.id); draw();
    undo('Your data is in this browser now.', input, () => { put(was[0]); if (!sample()) { write('xr-sem', was[1]); forget(); } });
  });
  /* Deleting needs a decision in a window of its own */
  $('[data-erase]').addEventListener('click', e => {
    const b = e.target, typed = sample() ? 'xr-sample-typed' : 'xr-typed', d = windowOf('del-h', '<header><h2 id="del-h">Delete your data?</h2></header><p>This browser then forgets your path, your ticks, your notes and the course password.</p><p class="acts"><button type="button" class="btn line" data-no autofocus>Cancel</button><button type="button" class="btn" data-yes>Delete</button></p><p><button type="button" class="quiet-b" data-file>Save my data as a file</button></p>', b);
    d.querySelector('[data-file]').onclick = () => $('[data-backup]').click();
    d.querySelector('[data-yes]').onclick = () => {
      /* A trial in the sample leaves the own access and the own semester alone */
      const keys = [typed, ...(sample() ? [] : ['xr-key', 'xr-sem'])], old = [structuredClone(get()), ...keys.map(read)]; put({}); keys.forEach(k => write(k, null)); forget(); draw(); d.close();
      undo('Your data is deleted from this browser.', b, () => { put(old[0]); keys.forEach((k, i) => write(k, old[i + 1])); forget(); }).focus();
    };
  });
}
