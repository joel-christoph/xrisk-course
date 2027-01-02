/* One search for everything: units, readings, key terms, questions and the spoken text of the lectures.
   It runs in the browser. It ignores accents, finds word beginnings and forgives one typing error per word. */
import { loadAll, forget, root } from './data.mjs';
import { courseKey, lecture } from './locked.mjs';
import { plain, esc, sentences, norm } from '../../lib/html.mjs';
import { reading } from '../../lib/db.mjs';
import { service } from './service.mjs';
import { time } from '../../lib/pages.mjs';
import { sessionText } from '../../lib/diff.mjs';
import * as S from '../../lib/semester.mjs';
import { shelfOf } from '../../lib/library.mjs';
import { country, town } from '../../lib/geo.mjs';
import { L } from '../../lib/lang.mjs';

export { norm };
const STOP = new Set('a an and are as at be by for from how in is it of on or that the this to was what when where which who why will with do does can i you we they he she it its would could should have has had been there their than then about into so if but not no more most some any my your our many much'.split(' '));
/* English words lose their ending. In other languages, the beginning of a long word is enough, and the Arabic article is left out. */
const stem = w => L.on && !/^[a-z]+$/.test(w) ? (w = w.replace(/^ال(?=.{3})/, '')).length > 6 ? w.slice(0, Math.max(6, Math.ceil(w.length * .72))) : w : L.on && w.length > 6 ? w.slice(0, Math.max(5, Math.ceil(w.length * .7))) : w.length > 4 ? w.replace(/(?:ies)$/, 'y').replace(/(?:s|es|ing|ed)$/, '') : w;
/* Chinese and Japanese have no spaces between words. Two signs next to each other count as one word. */
const HAN = /[\u3040-\u30ff\u3400-\u9fff]/, words = s => { const t = norm(s); return (HAN.test(t) ? t.replace(/[\u3040-\u30ff\u3400-\u9fff]+/g, m => ` ${m.length < 3 ? m : Array.from({ length: m.length - 1 }, (x, i) => m.slice(i, i + 2)).join(' ')} `) : t).split(' ').filter(Boolean); };
const near = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
const EXAMPLES = 'For example: <a>nuclear winter</a> <b>Zoom link</b> <c>exam</c> <d>Bostrom</d>';
let docs, vocab, busy;
/* keys: words that lead to this entry although it does not contain them */
const doc = (kind, title, text, url, weight = 1, extra = '', keys = '') => { const w = words(`${title} ${text} ${keys}`).map(stem); return { kind, title, text, url, weight, extra, words: w, set: new Set(w), head: new Set(words(`${title} ${keys}`).map(stem)) }; };
/* Many students think of the German word first. These words lead to the unit or page, and the pages stay in English. */
const GERMAN = { 1: 'Philosophie Ethik Ideengeschichte Aussterben', 2: 'existenzielle Risiken Katastrophe Risikoforschung', 3: 'Mathematik Statistik Wahrscheinlichkeit', 4: 'Psychologie', 5: 'komplexe Systeme Komplexität Kipppunkte Polykrise', 6: 'Ernährung Lebensmittel Landwirtschaft Hunger Hungersnot', 7: 'Ingenieurwesen Technik Infrastruktur Stromausfall Stromnetz Sonnensturm', 8: 'Geschichte Zusammenbruch Untergang', 9: 'Klima Klimawandel Klimawissenschaft Erderwärmung Atomkrieg nuklearer Winter Vulkan Vulkane', 10: 'Biologie Pandemie Seuche Krankheitserreger Biowaffen Impfstoff', 11: 'Informatik KI künstliche Intelligenz', 12: 'Zukunft Zukunftsforschung Prognose Vorhersage', 13: 'Politik Politikwissenschaft Demokratie', 14: 'Recht Jura Rechtswissenschaft Völkerrecht Vertrag Verträge Atomwaffen Haftung', 15: 'Wirtschaft Volkswirtschaft Ökonomie Diskontierung Abzinsung', 16: 'Kritik kritische Perspektiven Kolonialismus' };
/* Questions from the shared list become searchable too */
export const asDocs = l => l.map(q => { const d = doc('Question', q.text, q.replies.map(r => r.text).join(' '), q.unit ? `units/${q.unit}/#${q.id}` : q.board ? `board/#${q.id}` : `questions/#${q.id}`, 3); d.set.forEach(w => { vocab[w] = (vocab[w] || 0) + 1; }); return d; });
/* Two calls at the same time load the data once. After an error, the next call tries again. */
export const index = async () => docs || (busy ||= make().catch(e => { forget(); throw e; }).finally(() => { busy = null; }));
async function make() {
  const db = await loadAll(), out = [], I = L.on ? await import('./i18n.mjs') : null; await I?.all(); const say = I ? I.say : s => s, html = I ? I.sayHtml : plain;
  /* The course has its texts in the language of the page and its readings in English */
  const raw = (...a) => out.push(doc(...a)), add = (kind, title, text, ...rest) => raw(kind, say(title), say(text), ...rest);
  /* The two examples “Zoom link” and “exam” on the search page lead to the right pages in every language */
  const word = k => L.on && L.dict[EXAMPLES]?.match(new RegExp(`<${k}>(.*?)</${k}>`))?.[1] || '';
  for (const u of db.units) {
    add('Unit', `Unit ${u.number}, ${u.discipline}`, u.question, `units/${u.number}/`, 3, '', GERMAN[u.number]);
    u.introduction.forEach(p => raw('Introduction', say(`Unit ${u.number}, ${u.discipline}`), html(p), `units/${u.number}/#introduction`));
    for (const r of [...u.required, ...u.further.flatMap(g => g.readings)]) { const x = reading(r); raw('Reading', x.title || x.short, plain(x.html), `units/${u.number}/#${r.id}`, 1.4, `Unit ${u.number}`); }
    u.questions.forEach(q => raw('Reflection question', say(`Unit ${u.number}, ${u.discipline}`), html(q.text), `units/${u.number}/#${q.id}`));
  }
  db.glossary.forEach(g => raw('Key term', say(g.term), html(g.text), `glossary/#${g.id}`, 2.2, '', I ? g.term : ''));
  db.library.forEach(e => raw(shelfOf(e.kind)?.[1] || 'Library', e.title, `${e.by ? `${e.by}. ` : ''}${say(e.text)}`, `library/${e.kind}/#${e.id}`, 1.5));
  db.organisations.forEach(e => raw('Organization', e.name, `${e.city ? `${town(e.city, e.country)}, ${country(e.country)}. ` : ''}${say(e.text)}`, `field/#o-${e.id}`, 1.2, '', L.on ? e.city : ''));
  db.careers.forEach(e => raw('Funding and careers', e.title, `${say(e.text)} ${say(e.place)}.`, `careers/#c-${e.id}`, 1.4));
  db.questions.forEach(q => raw('Question', q.text, (q.replies || []).map(r => plain(r.text)).join(' '), q.unit ? `units/${q.unit}/#${q.id}` : `questions/#${q.id}`, 1.6));
  db.faq.forEach(f => raw('Asked often', say(f.q), html(f.a), `questions/#${f.id}`, 1.6));
  db.simulations.forEach(s => raw('Simulation', s.title, [s.summary, ...s.happens, s.grading].map(html).join(' '), `simulations/${s.id}/`, 2, '', `grade grading exam ${word('c')}`));
  db.semester.sessions.forEach(s => raw('Date', say(S.sessionTitle(s)), `${s.start ? say(sessionText({ start: s.start, end: s.end }, db)) : say('Date to be announced')}. ${s.note ? say(`${s.note.replace(/\.$/, '')}.`) : ''}`, `calendar/#s-${s.id}`, 1.5));
  for (const [t, p, x, k] of [
    ['How to apply', 'apply/', 'Who can apply, the letter, the deadline and the credits.', 'ill illness sick krank Krankheit workload hours Arbeitsaufwand Stunden application admission register registration enrol enrolment places ects faculty degree certificate costs fee credits Anmeldung Bewerbung Einschreibung Zulassung Kosten Leistungspunkte Zertifikat Bescheinigung Anerkennung'],
    ['Help', 'help/', 'The course password, your notes, the keys of the video player and the calendar.', 'login problem contact email support Passwort Hilfe Kontakt'],
    ['Language and display', 'help/#display', 'The list of languages, dark colours and the size of the text.', 'translation translate translated dark mode light night font bigger smaller larger zoom readability accessibility Sprache Sprachen Übersetzung Dunkelmodus Schriftgröße Schrift Anzeige'],
    ['Syllabus', 'syllabus/', 'The texts and readings of all units as a PDF or Word file.', 'download print cite citation licence license textbook book literature reading list zotero moodle teaching teacher teach cartridge Literatur Lehrbuch Leseliste Lehre Unterricht'],
    ['My path', 'path/', 'Your fixed units, your own choice and a week for each unit.', 'faculty plan mandatory compulsory which units Fakultät Pflicht Studienplan'],
    ['Self-study', 'self-study/', 'A plan for the units at your own pace, without a place in the course.', 'mooc self-paced own pace open online course public free worldwide certificate study group Selbststudium eigenes Tempo Lerngruppe Zertifikat offen weltweit'],
    ['Calendar', 'calendar/', 'All dates in German time and in your own time zone. The Zoom links are next to the sessions.', `zoom link join meeting date schedule timetable time subscribe ical outlook consultation live session Kalender Termin Termine Sprechstunde Frist Fristen Abgabe ${word('b')}`],
    ['Today', 'today/', 'The next live session with its link, the next deadline and your progress.', `zoom link join meeting countdown news ${word('b')}`],
    ['Simulations', 'simulations/', 'ParEvo and Intelligence Rising. Each one counts for half of the grade.', `exam examination test assessment grade grading mark marks attempt mandatory game Prüfung Prüfungsleistung Klausur Planspiel Note Noten Benotung Gruppe Gruppenarbeit ${word('c')}`],
    ['My notes', 'notes/', 'Your notes about the questions and the videos.', 'backup device save export progress Notizen'],
    ['Course map', 'units/', 'All 16 units and how they are linked.', 'unit list overview topics'],
    ['Welcome session', 'units/#welcome', (db.course.syllabus.intro || []).map(html).join(' '), 'first intro introduction session'], ['Closing session', 'units/#outro', (db.course.syllabus.outro?.text || []).map(html).join(' '), 'last end career job research'],
    ['About the course', 'about/', 'Course topics, course goals and the team.', 'lecturer professor teacher contact Lernziele Kursziele Inhalt'], ['Team', 'people/', 'Who teaches which unit and which organizations the team is connected with.', 'lecturer professor teacher who julius florian joel felix'], ['Forecasts', 'forecasts/', 'How likely is a pandemic, a nuclear war or a very large volcanic eruption? Guess each number first. Then compare it with the research.', 'probability chance likelihood prediction percent pandemic volcano nuclear war extinction risk Prognose Wahrscheinlichkeit Vorhersage'], ['Funding and careers', 'careers/', 'Jobs, fellowships, scholarships and advice.', 'job work career internship scholarship grant money phd fellowship volunteer thesis'], ['Map of the field', 'field/', 'Organizations that work on global risks, by place and by discipline.', 'institute think tank organization university map who works where'], ['Where the readings come from', 'field/readings/', 'The institutions and countries of the authors of the course texts.', 'author authors country gender bias diversity'], ['Library', 'library/', 'All texts, books, films, podcasts, blogs, journals, data and courses.', 'book film podcast blog journal data tool course']]) add('Page', t, x, p, 1.8, '', k);
  if (courseKey()) await Promise.all(Object.keys(db.lectures).filter(n => !db.lectures[n].drive).map(async n => { try { const l = await lecture(n), c = db.lectures[n].chapters; for (const [i, a, b, t] of l.lines) raw('Lecture', `Unit ${n}, ${c[i].title}`, t, `units/${n}/#t=${Math.max(0, Math.floor(a))}`, .9, time(a)); } catch {} }));
  const df = {}; out.forEach(d => d.set.forEach(w => { df[w] = (df[w] || 0) + 1; })); vocab = df; return docs = out;
}
/* need: the share of words that a result must contain. A full question needs less than a short search. */
export function find(q, max = 40, need = .6, extra = []) {
  const raw = words(q), use = raw.filter(w => !STOP.has(w)), terms = (use.length ? use : raw).map(stem); if (!terms.length) return [];
  const N = docs.length, all = Object.keys(vocab);
  const sets = terms.map((t, i) => { const m = {}, whole = Boolean(vocab[t]); /* If the word itself exists, "exam" does not have to find "example", and "war" finds "wars" (and "wars" finds "war") without "warming". Other languages have more endings. */ const end = w => t.length > 5 || (L.on || t.length > 4 ? w.length - t.length < 3 : w === `${t}s`); for (const w of all) { let s = 0; if (w === t) s = 3; else if (!L.on && t.length < 5 && `${w}s` === t) s = 2.6; else if (t.length > 1 && w.startsWith(t) && (!whole || end(w))) s = 2 - Math.min(1, (w.length - t.length) * .12); if (s) m[w] = s * Math.log(1 + N / vocab[w]); } /* Similar spelling helps only if nothing else fits */ if (!Object.keys(m).length && t.length > 4) for (const w of all) if (near(w, t)) m[w] = .8 * Math.log(1 + N / vocab[w]); return m; });
  const phrase = norm(q), res = [];
  for (const d of [...docs, ...extra]) {
    let s = 0, hit = 0;
    for (const m of sets) { let b = 0; for (const w of d.set) if (m[w]) b = Math.max(b, m[w] * (d.head.has(w) ? 2.2 : 1)); if (b) { hit++; s += b; } }
    if (!hit || hit < Math.max(1, Math.ceil(terms.length * need))) continue;
    if (terms.length > 1 && norm(`${d.title} ${d.text}`).includes(phrase)) s *= 1.8;
    res.push({ ...d, score: s * d.weight * (hit / terms.length) ** 2 / (1 + Math.log(1 + d.words.length / 60) * .35) });
  }
  /* One line per chapter is enough: the best one */
  const seen = new Set();
  return res.sort((a, b) => b.score - a.score).filter(d => { if (d.kind !== 'Lecture') return true; const k = d.url.split('#')[0] + d.title; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, max);
}
const mark = (t, q) => { if (HAN.test(q)) { return q.trim().split(/\s+/).reduce((h, w) => h.replaceAll(esc(w), `<mark>${esc(w)}</mark>`), esc(t)); } const terms = norm(q).split(' ').filter(w => w && !STOP.has(w)).map(stem); return t.split(/(\s+)/).map(w => { const n = stem(norm(w)); return n && terms.some(x => n === x || (x.length > 1 && n.startsWith(x))) ? `<mark>${esc(w)}</mark>` : esc(w); }).join(''); };
export const snippet = (t, q) => { if (t.length < 230) return mark(t, q); const s = sentences(t), terms = norm(q).split(' ').filter(w => !STOP.has(w)).map(stem), sc = x => { const w = norm(x).split(' ').map(stem); return terms.filter(y => w.some(z => z.startsWith(y))).length; }; const i = s.reduce((b, x, k) => sc(x) > sc(s[b]) ? k : b, 0), x = s[i]; return `${i ? '… ' : ''}${mark(x.length > 320 ? `${x.slice(0, 300)} …` : x, q)}${i < s.length - 1 ? ' …' : ''}`; };

/* The title of a reading is the link. Its reference below does not repeat it. */
const once = d => { const i = d.kind === 'Reading' ? d.text.indexOf(d.title) : -1; return i < 0 ? d.text : `${d.text.slice(0, i)}${d.text.slice(i + d.title.length).replace(/^[.,]?\s*/, '')}`.trim(); };

/* The groups for the choice next to the results */
const GROUP = { Unit: 'Units', Introduction: 'Units', 'Reflection question': 'Units', Reading: 'Readings', 'Key term': 'Key terms', Lecture: 'Lectures', Organization: 'Organizations', Question: 'Questions', 'Asked often': 'Questions' }, groupOf = d => GROUP[d.kind] || (d.url.startsWith('library/') ? 'Readings' : 'Dates and pages');
export async function start() {
  const f = document.querySelector('[data-search]'), i = f.querySelector('input'), say = document.getElementById('q-say'), out = document.getElementById('q-res'), pick = document.getElementById('q-kind'), ideas = document.querySelector('[data-try]'), lists = document.querySelector('[data-browse]'), help = on => { ideas.hidden = !on; if (lists) lists.hidden = !on; }, at = new URLSearchParams(location.search), STEP = 10, more = document.querySelector('[data-more]'); let t, kind = at.get('type') || '', asked = '', shown = STEP;
  /* The examples search for the words that the reader sees, in every language */
  ideas.querySelectorAll('a').forEach(a => { a.href = `?q=${encodeURIComponent(a.textContent.trim())}`; });
  const run = async () => {
    const q = i.value.trim(), here = new URLSearchParams(); if (q) here.set('q', q); if (q && kind) here.set('type', kind); /* A new search starts with ten results. Whoever comes back from a result finds the same number as before. */ if (asked !== `${here}`) { shown = asked ? STEP : history.state?.shown || STEP; asked = `${here}`; } history.replaceState({ shown }, '', q ? `?${here}` : location.pathname);
    help(q.length < 2); if (q.length < 2) { out.innerHTML = pick.innerHTML = ''; more.hidden = true; kind = ''; say.textContent = courseKey() ? 'Units, readings, key terms, questions and the spoken text of the lectures.' : 'Units, readings, key terms and questions. After you enter the course password, the search also covers the spoken text of the lectures.'; return; }
    if (!docs) say.textContent = 'Loading'; try { await index(); } catch { say.textContent = 'There is no connection.'; return; }
    const api = await service(), own = api ? asDocs(await api.questions({}).catch(() => [])) : []; if (q !== i.value.trim()) return;
    /* If no entry has enough of the words, the entries with some of them are better than an empty page */
    let all = find(q, 400, .6, own); const part = !all.length; if (part) all = find(q, 60, 0, own); const n = {}; all.forEach(d => { const g = groupOf(d); n[g] = (n[g] || 0) + 1; }); if (kind && !n[kind]) kind = '';
    const hits = kind ? all.filter(d => groupOf(d) === kind) : all, r = hits.slice(0, shown);
    say.textContent = part && r.length ? 'No entry has all these words. Here are the closest ones.' : r.length ? hits.length > r.length ? `The best ${r.length} of ${hits.length} results` : `${r.length} ${r.length === 1 ? 'result' : 'results'}` : 'No result. Try a shorter word or check the spelling.'; help(!r.length); more.hidden = hits.length <= r.length; more.firstElementChild.textContent = `Show ${Math.min(STEP, hits.length - r.length)} more`;
    pick.innerHTML = Object.keys(n).length > 1 ? [['', 'Everything', all.length], ...Object.entries(n).sort((a, b) => b[1] - a[1]).map(([g, k]) => [g, g, k])].map(([v, l, k]) => `<button type="button" data-g="${v}" aria-pressed="${v === kind}"><span>${l}</span> <span class="num">${k}</span></button>`).join('') : '';
    const T = L.on ? ' translate="no"' : ''; out.innerHTML = r.map(d => `<li><p class="small"><span>${d.kind}</span>${d.extra ? `, <span>${d.kind === 'Lecture' ? 'at ' : ''}${esc(d.extra)}</span>` : ''}</p><a href="${root}${d.url}"${T}>${mark(d.title, q)}</a>${d.text ? `<p${T}>${snippet(once(d), q)}</p>` : ''}</li>`).join('');
  };
  more.addEventListener('click', () => { const n = shown; shown += STEP; run().then(() => out.children[n]?.querySelector('a').focus({ preventScroll: true })); });
  pick.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; kind = b.dataset.g; run().then(() => pick.querySelector(`[data-g="${kind}"]`)?.focus({ preventScroll: true })); });
  f.addEventListener('submit', e => { e.preventDefault(); run(); /* On a phone, the keyboard closes and the results are visible */ if ('ontouchstart' in window) i.blur(); }); i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 160); });
  /* Somebody may have typed before this program was there */ i.value ||= at.get('q') || ''; run(); /* The data is there before the first word is complete */ index().catch(() => {}); if (!('ontouchstart' in window)) i.focus();
}
