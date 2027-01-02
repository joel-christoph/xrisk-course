/* Change the texts of a unit directly on the page. Every change is saved as a draft in this browser after a moment. */
import { root, loadAll } from './data.mjs';
import { write } from './state.mjs';
import * as D from './drafts.mjs';
import { field, levels } from './team.mjs';
import { toast } from './main.mjs';
import { esc, clean, plain } from '../../lib/html.mjs';
import { reading } from '../../lib/db.mjs';
import { autolink } from '../../lib/reading.mjs';
import { apa, findDoi, guess } from '../../lib/doi.mjs';

const box = document.getElementById('edit'), q = new URLSearchParams(location.search), n = +q.get('unit'), part = q.get('part'), path = part === 'course' ? 'data/course.json' : `data/units/${String(n).padStart(2, '0')}.json`;
let u, db, timer, changed = new Set(), past = [], spot = '';
const id = k => `u${n}-${k}${Date.now().toString(36)}`;
/* The line at the bottom of the screen: what is saved, one step back, and the way to publish */
let said = '';
const say = t => { said = t; const e = box.querySelector('[data-say]'); if (!e) return; if (e.textContent !== t) e.textContent = t; box.querySelector('[data-undo]').hidden = past.length < 2 && !changed.size; box.querySelector('[data-go]').hidden = !D.entries().length; };
/* Text with bold, italic and links, nothing else */
const html = el => clean(el.innerHTML.replace(/<div><br><\/div>/g, '').replace(/<\/?(?:div|p)>/g, ' ').replace(/&nbsp;/g, ' ')).replace(/<(strong|em)>(\s*)<\/\1>/g, '$2').replace(/\s+/g, ' ').trim();
const line = el => el.textContent.replace(/\s+/g, ' ').trim();
function touch(what) { changed.add(what); say('Not saved yet'); clearTimeout(timer); timer = setTimeout(save, 900); }
/* An entry that still has the words of the template never reaches the students */
const TEMPLATE = /^(New paragraph|New question|Author, A\. \(\d{4}\)\. Title\..*)?$/;
function tidy() { if (part) return [u, 0]; const y = structuredClone(u); let k = 0; const own = t => !TEMPLATE.test(plain(t).trim()) || (k++, false); y.introduction = y.introduction.filter(own); y.questions = y.questions.filter(x => own(x.text)); y.required = y.required.filter(x => own(x.text)); y.further = y.further.map(g => ({ ...g, theme: g.theme === 'New theme' ? '' : g.theme, readings: g.readings.filter(x => own(x.text)) })).filter(g => g.readings.length); return [y, k]; }
/* The parts of a unit that differ from the published version, in words */
const WHAT = { question: 'question of the unit', discipline: 'discipline', lecturer: 'lecturer', introduction: 'introduction', required: 'required readings', questions: 'reflection questions', further: 'further readings' };
async function save() {
  clearTimeout(timer); if (!changed.size) return; changed.clear(); const [y, empty] = tidy(), text = JSON.stringify(u); if (past.at(-1)?.text !== text) past.push({ text, spot });
  /* Everything above happens at once. A letter that somebody types during the next line belongs to the next save. */
  const was = await D.before(path), at = x => part ? x.syllabus : x, w = Object.keys(at(y)).filter(k => JSON.stringify(at(was)[k]) !== JSON.stringify(at(y)[k])).map(k => WHAT[k] || k).join(', ');
  try { await D.change(path, y, part ? `Course texts: ${w}` : `Unit ${n}: ${w}`); say(D.list().some(x => x.path === path) ? `Saved at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Students do not see it yet.${empty ? ' Please write your text into the new entry.' : ''}` : 'This is the published version again.'); } catch (e) { say(e.message); }
}
/* One step back: the last change of this visit */
async function undo() {
  await save(); if (past.length < 2) return; const { spot: at } = past.pop(); u = JSON.parse(past.at(-1).text); part ? course() : unit(); changed.add('undo'); await save();
  const e = at && box.querySelector(`[data-k="${CSS.escape(at)}"]`); if (e) { const r = e.getBoundingClientRect(); if (r.top < 180 || r.bottom > innerHeight - 160) e.scrollIntoView({ block: 'center' }); } box.querySelector('[data-undo]').focus({ preventScroll: true });
}

export async function start() {
  if (!D.me()) { location.href = `${root}team/`; return; }
  if (part !== 'course' && !(n >= 1 && n <= 16)) { location.href = `${root}team/#syllabus`; return; }
  if (n) write('xr-unit', String(n)); [db, u] = [await loadAll(), await D.file(path)]; past.push({ text: JSON.stringify(u) }); part === 'course' ? course() : unit();
  box.addEventListener('click', e => { if (e.target.closest('[data-undo]')) undo(); });
  /* A link such as #e-new-required leads to one part. In a form, the first field is ready for the text. */
  const show = () => { const e = document.getElementById(location.hash.slice(1)); if (!e || !box.contains(e)) return; e.scrollIntoView(); e.querySelector('input')?.focus({ preventScroll: true }); }; show(); addEventListener('hashchange', show);
  /* Firefox sometimes takes the cursor out of the field while the page is still loading. It comes back until the person does something, or until eight seconds after the whole page has loaded. */
  const back = setInterval(() => { const on = document.activeElement; if (!on || on === document.body || on === document.documentElement) document.getElementById(location.hash.slice(1))?.querySelector('input')?.focus({ preventScroll: true }); }, 300), stop = () => clearInterval(back), last = () => setTimeout(stop, 8000);
  document.readyState === 'complete' ? last() : addEventListener('load', last, { once: true }); for (const k of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(k, stop, { once: true, passive: true });
  addEventListener('beforeunload', e => { if (changed.size) { save(); e.preventDefault(); } }); document.addEventListener('selectionchange', bar);
}
const ed = (key, h, tag = 'p', cls = '') => { const head = /^h/.test(tag), t = head ? 'span' : tag, e = `<${t} contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(key[1])}" data-k="${esc(key[0])}" spellcheck="true" lang="en">${h}</${t}>`; return head ? `<${tag}${cls ? ` class="${cls}"` : ''}>${e}</${tag}>` : e; };
const tools = (what, i, len, extra = '') => `<div class="edit-tools" role="group" aria-label="${esc(what)}"><button type="button" class="drag" data-drag tabindex="-1" aria-hidden="true" title="Drag">⠿</button><button type="button" data-up${i ? '' : ' disabled'} aria-label="Move up: ${esc(what)}">↑</button><button type="button" data-down${i < len - 1 ? '' : ' disabled'} aria-label="Move down: ${esc(what)}">↓</button>${extra}<button type="button" data-del aria-label="Delete: ${esc(what)}">Delete</button></div>`;
const PARTS = [['e-introduction', 'Introduction'], ['e-required', 'Required readings'], ['e-new-required', 'Add a required reading'], ['e-questions', 'Reflection questions'], ['e-further', 'Further readings'], ['e-new-further', 'Add a further reading']];
const head = (title, back, parts = []) => `<div class="edit-h"><p class="acts"><a class="btn line small-b" href="${root}${back}">See the page</a>${part ? '' : `<a class="btn line small-b" href="${root}team/#videos/${n}">${db.lectures[n] ? 'Replace the video' : 'Add a video'}</a>`}<span class="small">Click into a text and write. The site saves each change by itself.</span></p>${parts.length ? `<nav class="nums" aria-label="Parts of this page">${parts.map(([k, t]) => `<a href="#${k}">${t}</a>`).join('')}</nav>` : ''}</div>${title}<div class="edit-say"><p data-say role="status">${esc(said)}</p><p class="acts"><button type="button" data-undo${past.length < 2 && !changed.size ? ' hidden' : ''}>Undo</button><a href="${root}team/#changes" data-go${D.entries().length ? '' : ' hidden'}>Review and publish</a></p></div>`;

function unit() {
  const y = scrollY;
  box.innerHTML = `${head(`<header class="unit-h" style="display:block"><p class="eyebrow">Unit ${n}, ${ed(['discipline', 'Discipline'], esc(u.discipline), 'span')}</p>${ed(['question', 'Question of the unit'], esc(u.question), 'h1')}<div style="max-width:20rem">${field('Lecturer', `<select data-lecturer>${db.team.map(p => `<option value="${p.id}"${p.id === u.lecturer ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`)}</div></header>`, `units/${n}/`, PARTS)}
<div style="max-width:46rem">
<section class="part" id="e-introduction"><h2>Introduction</h2><p class="small">Bold words are key terms. Mark a word and press “Bold”.</p><ul data-list="introduction">${u.introduction.map((p, i) => `<li data-i="${i}" style="margin-top:1.2rem">${ed([`p${i}`, `Paragraph ${i + 1}`], clean(p))}${tools(`paragraph ${i + 1}`, i, u.introduction.length)}</li>`).join('')}</ul><p style="margin-top:1rem"><button type="button" class="btn line small-b" data-add="introduction">New paragraph</button></p></section>
<section class="part" id="e-required"><h2>Required readings</h2><ol data-list="required">${u.required.map((r, i) => item(r, i, u.required.length)).join('')}</ol>${addReading('required')}</section>
<section class="part" id="e-questions"><h2>Reflection questions</h2><ol data-list="questions">${u.questions.map((x, i) => `<li data-i="${i}" style="margin-top:1.2rem">${ed([x.id, `Question ${i + 1}`], clean(x.text))}${tools(`question ${i + 1}`, i, u.questions.length)}</li>`).join('')}</ol><p style="margin-top:1rem"><button type="button" class="btn line small-b" data-add="questions">New question</button></p></section>
<section class="part" id="e-further"><h2>Further readings</h2>${u.further.map((g, gi) => `<div data-theme="${gi}" style="margin-top:1.6rem">${ed([`theme-${gi}`, 'Theme'], esc(g.theme || ''), 'h3', 'theme')}<ul data-list="further-${gi}">${g.readings.map((r, i) => item(r, i, g.readings.length)).join('')}</ul></div>`).join('')}<div style="max-width:24rem;margin-top:1.4rem">${field('Add new readings to the theme', `<select data-group>${u.further.map((g, i) => `<option value="${i}">${esc(g.theme || 'Without a theme')}</option>`).join('')}<option value="new">New theme</option></select>`)}</div>${addReading('further')}</section></div>`;
  scrollTo(0, y); wire(); levels(box);
}
const item = (r, i, len) => { const x = reading(r); return `<li data-i="${i}" data-id="${esc(r.id)}" style="padding:1rem 0;border-top:1px solid var(--rule)">${ed([r.id, `Reading: ${x.short}`], clean(r.text))}${tools(x.short, i, len)}</li>`; };
const ACCESS = ['Open access', 'Free access', 'Access via university library', 'Commercial access', 'Public domain'];
const addReading = k => `<form class="box form" id="e-new-${k}" data-new="${k}" style="margin-top:1.2rem"><h3>Add a reading</h3>${field('DOI or title', '<input type="text" name="doi" autocomplete="off" placeholder="10.1038/… or the title">', 'Paste the DOI, the link to the article or its title. The site gets the reference from Crossref, a public list of publications.')}<p class="err" role="alert"></p><p class="acts"><button class="btn small-b">Find the reference</button><button type="button" class="btn line small-b" data-byhand>Enter the reference yourself</button></p><div data-found></div></form>`;

function wire() {
  box.querySelectorAll('[contenteditable]').forEach(e => {
    e.addEventListener('paste', ev => { ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain').replace(/\s+/g, ' ')); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); if (/^p\d+$/.test(e.dataset.k) && !part) split(e); } if (ev.key === 'Backspace' && !part && /^p[1-9]/.test(e.dataset.k) && atStart(e)) { ev.preventDefault(); join(e); } if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); save(); } });
    e.addEventListener('input', () => { const k = spot = e.dataset.k; if (part) return courseInput(k, e); if (k === 'discipline') u.discipline = line(e); else if (k === 'question') u.question = line(e); else if (k.startsWith('theme-')) u.further[+k.slice(6)].theme = line(e); else if (/^p\d+$/.test(k)) u.introduction[+k.slice(1)] = html(e); else { const r = find(k); if (r) r.text = html(e); } touch(k === 'question' ? 'question of the unit' : k === 'discipline' ? 'discipline' : /^p\d/.test(k) ? 'introduction' : /-q/.test(k) ? 'reflection questions' : 'readings'); });
  });
  box.querySelector('[data-lecturer]')?.addEventListener('change', e => { u.lecturer = e.target.value; spot = ''; touch('lecturer'); });
  box.querySelectorAll('[data-list]').forEach(l => {
    const arr = list(l.dataset.list), name = l.dataset.list.split('-')[0];
    l.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const li = b.closest('[data-i]'), i = +li.dataset.i; spot = name === 'introduction' ? `p${i}` : arr[i].id; const m = b.hasAttribute('data-up') ? -1 : b.hasAttribute('data-down') ? 1 : 0; if (m) { arr.splice(i + m, 0, arr.splice(i, 1)[0]); redo(name, l.dataset.list, i + m, m < 0 ? 'data-up' : 'data-down'); } else if (b.hasAttribute('data-del')) { if (b.dataset.sure) { arr.splice(i, 1); if (name === 'further' && !arr.length) u.further.splice(+l.dataset.list.split('-')[1], 1); redo(name); box.querySelector('[data-undo]').focus({ preventScroll: true }); } else { b.dataset.sure = 1; b.textContent = 'Press again'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Delete'; } }, 4000); } } });
    drag(l, arr, name);
  });
  box.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.add; k === 'introduction' ? u.introduction.push('New paragraph') : u.questions.push({ id: id('q'), text: 'New question' }); redo(k); const l = box.querySelector(`[data-list="${k}"]`).lastElementChild.querySelector('[contenteditable]'); l.focus(); getSelection().selectAllChildren(l); }));
  box.querySelectorAll('[data-new]').forEach(newReading);
}
const list = k => k === 'introduction' ? u.introduction : k === 'required' ? u.required : k === 'questions' ? u.questions : u.further[+k.split('-')[1]].readings;
const find = k => [...u.required, ...u.questions, ...u.further.flatMap(g => g.readings)].find(x => x.id === k);
function redo(what, l, i, focus) { touch({ introduction: 'introduction', required: 'required readings', questions: 'reflection questions', further: 'further readings' }[what]); unit(); if (l) { const li = box.querySelector(`[data-list="${l}"]`)?.children[i]; const b = li?.querySelector(`[${focus}]:not(:disabled)`) || li?.querySelector('[data-up]:not(:disabled),[data-down]:not(:disabled)'); b?.focus(); } }
/* Enter divides a paragraph into two */
function split(e) { const s = getSelection(), r = s.getRangeAt(0); r.deleteContents(); const t = document.createRange(); t.selectNodeContents(e); t.setStart(r.endContainer, r.endOffset); const d = document.createElement('div'); d.append(t.extractContents()); const i = +e.dataset.k.slice(1), rest = html(d); u.introduction.splice(i, 1, html(e), rest || 'New paragraph'); spot = `p${i}`; redo('introduction'); const x = box.querySelector(`[data-k="p${i + 1}"]`); x.focus(); if (!rest) s.selectAllChildren(x); }
/* Backspace at the beginning of a paragraph joins it with the one before */
const atStart = e => { const s = getSelection(); if (!s.isCollapsed || !s.rangeCount) return false; const r = document.createRange(); r.selectNodeContents(e); r.setEnd(s.anchorNode, s.anchorOffset); return !r.toString(); };
function join(e) { const i = +e.dataset.k.slice(1), a = u.introduction[i - 1], n = plain(a).length + 1; u.introduction.splice(i - 1, 2, `${a} ${html(e)}`.trim()); spot = `p${i - 1}`; redo('introduction'); const x = box.querySelector(`[data-k="p${i - 1}"]`); x.focus(); let left = n; const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) { if (t.length >= left) { getSelection().collapse(t, left); return; } left -= t.length; } }
/* Move an entry with the mouse or the finger */
function drag(l, arr, name) {
  l.addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-drag]'); if (!h) return; e.preventDefault(); const li = h.closest('[data-i]'), from = +li.dataset.i, all = [...l.children]; let to = from; li.classList.add('dragging'); h.setPointerCapture(e.pointerId);
    const move = ev => { to = all.length; for (const [i, x] of all.entries()) { const r = x.getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { to = i; break; } } all.forEach((x, i) => x.classList.toggle('over', i === to)); if (ev.clientY < 90) scrollBy(0, -14); if (ev.clientY > innerHeight - 90) scrollBy(0, 14); };
    const up = () => { h.removeEventListener('pointermove', move); all.forEach(x => x.classList.remove('over', 'dragging')); if (to > from) to--; if (to !== from) { arr.splice(to, 0, arr.splice(from, 1)[0]); spot = name === 'introduction' ? `p${to}` : arr[to].id; redo(name); } };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up, { once: true }); h.addEventListener('pointercancel', up, { once: true });
  });
}
/* A new reading in three steps: find it, check it, add it */
function newReading(f) {
  const err = f.querySelector('.err'), found = f.querySelector('[data-found]'), b = f.querySelector('.btn');
  const put = text => {
    const r = { id: id('r'), text }; spot = r.id; if (f.dataset.new === 'required') u.required.push(r); else { const g = box.querySelector('[data-group]').value; if (g === 'new') u.further.push({ theme: 'New theme', readings: [r] }); else (u.further[+g] || (u.further[0] = { theme: '', readings: [] })).readings.push(r); }
    redo(f.dataset.new); const e = box.querySelector(`[data-k="${r.id}"]`); e.scrollIntoView({ block: 'center' }); e.closest('li').classList.add('fresh'); e.focus();
  };
  /* Every reading of the syllabus says how students get it */
  const access = v => field('How do students get it?', `<select name="access"><option value="">Please choose</option>${ACCESS.map(a => `<option${a === v ? ' selected' : ''}>${a}</option>`).join('')}</select>`), add = '<p class="err" role="alert"></p><p class="acts"><button type="button" class="btn small-b" data-take>Add to the list</button></p>';
  const take = get => found.querySelector('[data-take]').addEventListener('click', () => { const a = f.access.value, t = get(a); if (!t) return; if (!a) { found.querySelector('.err').textContent = 'Please choose how students get this reading.'; return f.access.focus(); } put(t); });
  const same = doi => { const has = r => r.text.toLowerCase().includes(doi.toLowerCase()); return u.required.some(has) ? 'Required readings' : u.further.some(g => g.readings.some(has)) ? 'Further readings' : ''; };
  const show = w => {
    const a = guess(w), old = same(w.DOI); err.textContent = old ? `This unit already has this reading, under “${old}”.` : '';
    found.innerHTML = `<div class="stack"><h4>Is this the right one?</h4><p id="ref-${f.dataset.new}">${clean(apa(w))}</p>${access(a)}${add}</div>`; take(x => apa(w, x)); const e = a ? found.querySelector('[data-take]') : f.access; e.setAttribute('aria-describedby', `ref-${f.dataset.new}`); e.focus();
  };
  const ask = async (what, f404) => { const r = await fetch(`https://api.crossref.org/works${what}`); if (r.status === 404) throw new Error(f404); if (!r.ok) throw new Error('Crossref does not reply at the moment. Please try again later or enter the reference yourself.'); return (await r.json()).message; };
  const work = async go => { b.disabled = true; b.textContent = 'One moment'; err.textContent = ''; try { await go(); } catch (x) { found.innerHTML = ''; err.textContent = x instanceof TypeError ? 'There is no connection to Crossref. Please try again.' : x.message; } b.disabled = false; b.textContent = 'Find the reference'; };
  const byDoi = doi => work(async () => show(await ask(`/${encodeURIComponent(doi)}`, 'Crossref does not know this DOI. Please check it, search for the title or enter the reference yourself.')));
  const byTitle = t => work(async () => {
    const l = (await ask(`?rows=12&select=DOI,type,title,author,issued,container-title&query.bibliographic=${encodeURIComponent(t)}`)).items.filter(w => w.title?.[0] && !/dataset|component|peer-review|grant|^journal$|journal-issue|journal-volume/.test(w.type)).slice(0, 5); if (!l.length) throw new Error('Crossref knows no publication with these words. Please check them or enter the reference yourself.');
    const who = a => a?.length ? `${esc(a[0].family || a[0].name || '')}${a.length > 2 ? ' et al.' : a[1] ? ` & ${esc(a[1].family || a[1].name || '')}` : ''}` : 'No author';
    found.innerHTML = `<h4 tabindex="-1">Which one do you mean?</h4><ul class="list">${l.map(w => `<li><p>${who(w.author)} (${w.issued?.['date-parts']?.[0]?.[0] || 'n.d.'}). ${esc(plain(w.title[0]))}. <em>${esc(plain(w['container-title']?.[0]))}</em></p><button type="button" class="btn line small-b" data-doi="${esc(w.DOI)}">Take it<span class="vh">: ${esc(plain(w.title[0]))}</span></button></li>`).join('')}</ul><p class="small">Not in the list? Add the name of the author to the title, or enter the reference yourself.</p>`; found.querySelector('h4').focus();
  });
  found.addEventListener('click', e => { const d = e.target.closest('[data-doi]'); if (d) byDoi(d.dataset.doi); });
  f.addEventListener('submit', e => {
    e.preventDefault(); const t = f.doi.value.trim(), doi = findDoi(t); if (doi) return byDoi(doi);
    if (/^https?:\/\/\S+$/.test(t)) { err.textContent = 'This link does not contain a DOI. Please paste the title instead.'; return f.doi.focus(); } if (t.replace(/\W/g, '').length < 6) { err.textContent = 'Please paste the DOI or the title. A DOI begins with 10. You find it on the first page of an article.'; return f.doi.focus(); } byTitle(t);
  });
  f.querySelector('[data-byhand]').addEventListener('click', () => {
    err.textContent = ''; found.innerHTML = `<div class="stack">${field('Reference', `<textarea name="ref" rows="4" placeholder="Author, A. (${new Date().getFullYear()}). Title. Journal, 1(2), 3–4. https://doi.org/…"></textarea>`, 'In the style of the syllabus (APA), with a link if there is one.')}${access('')}${add}</div>`;
    take(a => { const t = f.ref.value.replace(/\s+/g, ' ').trim(); if (!t) { f.ref.focus(); return ''; } if (a) toast('The reference is in the list. Mark the title of the journal or the book and press “Italic”.'); return `${autolink(esc(t))}${/access\)|domain\)$/i.test(t) ? '' : ` (${a})`}`; }); f.ref.focus();
  });
}

/* ---------- Bold, italic, link: a small bar next to the marked text ---------- */
let fb;
function bar() {
  const s = getSelection(), e = s.rangeCount && s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement)?.closest('[contenteditable=true]');
  if (!e || s.isCollapsed || /^H|SPAN/.test(e.tagName)) { fb?.remove(); fb = null; return; }
  if (!fb) { fb = document.createElement('div'); fb.className = 'edit-tools fmt'; fb.setAttribute('role', 'toolbar'); fb.setAttribute('aria-label', 'Format the marked text'); fb.innerHTML = '<button type="button" data-c="bold"><b>Bold</b></button><button type="button" data-c="italic"><i>Italic</i></button><button type="button" data-c="link">Link</button>'; fb.addEventListener('mousedown', ev => { const b = ev.target.closest('button'); if (!b) return; ev.preventDefault(); fmt(b.dataset.c); }); fb.addEventListener('click', ev => { if (ev.detail === 0) fmt(ev.target.closest('button').dataset.c); }); document.body.append(fb); }
  const r = s.getRangeAt(0).getBoundingClientRect(); fb.style.left = `${Math.max(8, Math.min(innerWidth - fb.offsetWidth - 8, r.left)) + scrollX}px`; fb.style.top = `${scrollY + (r.top < 190 || matchMedia('(hover:none)').matches ? r.bottom + 24 : r.top - fb.offsetHeight - 8)}px`;
}
function fmt(c) { if (c === 'link') { const s = getSelection(), a = s.anchorNode.parentElement.closest('a'); const url = prompt('Address of the link. Leave it empty to remove the link.', a?.getAttribute('href') || 'https://'); if (url === null) return; url.trim() && url.trim() !== 'https://' ? document.execCommand('createLink', false, url.trim()) : document.execCommand('unlink'); } else document.execCommand(c); getSelection().anchorNode?.parentElement?.closest('[contenteditable]')?.dispatchEvent(new Event('input', { bubbles: true })); }

/* ---------- Texts of the whole course ---------- */
function course() {
  const s = u.syllabus, P = (k, a, label) => a.map((p, i) => ed([`${k}.${i}`, `${label}, paragraph ${i + 1}`], clean(p))).join('<br>');
  box.innerHTML = `${head('<h1>Course texts</h1>', 'about/')}<div style="max-width:46rem;margin-top:1.6rem"><section class="part"><h2>Course topics</h2>${P('topics', s.topics, 'Course topics')}</section><section class="part"><h2>Course goals</h2>${P('goals', s.goals, 'Course goals')}</section><section class="part"><h2>Textbooks</h2>${ed(['textbooks.note', 'Textbooks'], clean(s.textbooks.note))}</section><section class="part"><h2>Welcome session</h2>${P('intro', s.intro, 'Welcome session')}</section><section class="part"><h2>Closing session</h2>${P('outro.text', s.outro.text, 'Closing session')}</section>
<section class="part"><h2>Version</h2><form class="form f2">${field('Version of the syllabus', `<input type="text" data-v="version" value="${esc(s.version)}">`)}${field('Date', `<input type="date" data-v="date" value="${esc(s.date)}">`)}</form></section></div>`;
  wire(); levels(box); box.querySelectorAll('[data-v]').forEach(i => i.addEventListener('input', () => { s[i.dataset.v] = i.value; touch('version'); }));
}
function courseInput(k, e) { const p = k.split('.'); let o = u.syllabus; while (p.length > 1) o = o[p.shift()]; o[p[0]] = html(e); touch(k.split('.')[0]); }
