/* Shared parts of the interactive elements. An element is a module: its default function gets the box on the unit page. */
import { get, set, sample, later } from '../assets/js/state.mjs';
import { service } from '../assets/js/service.mjs';
import { esc, tie } from '../lib/html.mjs';
import { L, keep as fixed, term, tn, rule } from '../lib/lang.mjs';
export { get, set, esc, later, term, L };
/* Puts the content into the box and returns a function that finds parts of it */
export const put = (el, html) => { const d = document.createElement('div'); d.className = 'w-in'; d.innerHTML = tie(html); el.append(d); const $ = s => d.querySelector(s); $.all = s => [...d.querySelectorAll(s)]; $.el = d; $.all('.field output[data-out]').forEach(speak); return $; };
/* A slider says the same words as the screen, for example "fat" and not "75" */
const speak = o => { const i = o.closest('.field').querySelector('input[type=range]'); if (i) new MutationObserver(() => { const t = o.textContent.trim(); if (t && i.getAttribute('aria-valuetext') !== t) i.setAttribute('aria-valuetext', t); }).observe(o, { childList: true, characterData: true, subtree: true }); };
export const num = (n, d = 0) => fixed(new Intl.NumberFormat(L.locale, { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n));
/* Significant digits for small numbers */
export const sig = (n, k = 2) => n === 0 ? '0' : Math.abs(n) >= 100 ? num(n) : fixed(new Intl.NumberFormat(L.locale, { maximumSignificantDigits: k }).format(n));
/* Some languages count in other steps than thousands and millions: 5.3 million is 530万 in Chinese, 53 लाख in Hindi and 53 لاکھ in Urdu. For them, the browser writes the number. For the others, the result is empty. */
export const steps = (n, codes) => codes.split(' ').includes(L.code) ? fixed(new Intl.NumberFormat(L.locale, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(n)) : '';
/* A number with a unit. Some languages have more than one form of the unit (French: 1,4 milliard, 2 milliards. Ukrainian: 2 центи, 5 центів). Their dictionaries have the other forms with the name of the plural rule. */
export const count = (v, text, unit) => { const form = `${unit} (${rule(v)})`; return term(`${text} ${L.dict?.[`{a} ${form}`] ? form : unit}`); };
let c = 0;
export const range = (label, name, { min, max, step = 1, value }) => { const id = `w${++c}`; return `<div class="field"><label for="${id}"><span>${label}</span> <output for="${id}" data-out="${name}" class="w-val"></output></label><input type="range" id="${id}" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></div>`; };
export const pick = (legend, name, options, value) => `<fieldset class="field"><legend>${legend}</legend><div class="seg">${options.map(([v, t]) => `<label><input type="radio" name="${name}" value="${esc(v)}"${String(v) === String(value) ? ' checked' : ''}>${t}</label>`).join('')}</div></fieldset>`;
/* The name of a reading stays in English on every page */
export const ref = (id, t) => `<a href="#${id}">${fixed(t)}</a>`;
export const src = h => `<div class="src">${h}</div>`;
/* Draws a chart for the width of the box, so that the letters keep their size on a phone */
export const fit = (el, draw) => { let last = 0; const go = () => { const w = Math.round(el.clientWidth); if (w && Math.abs(w - last) > 4) { last = w; el.innerHTML = draw(w); } }; new ResizeObserver(() => requestAnimationFrame(go)).observe(el); go(); return () => { last = 0; go(); }; };
/* The width of the longest of some texts in a drawing, in the language of the page */
let pen; export const widest = (texts, font = '400 15px') => { pen ||= document.createElement('canvas').getContext('2d'); pen.font = `${font} ${getComputedStyle(document.body).getPropertyValue('--ui')}`; return Math.max(...texts.map(t => pen.measureText(tn(t)).width)); };
export const svg = (w, h, label, inner) => `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${inner}</svg>`;
/* Brings a new part of an exercise between the menu at the top and the bar at the bottom of a phone, with the shortest way. A part that is higher than this space begins at the top. */
export const reveal = e => { const box = q => { const x = document.querySelector(q), r = x?.getBoundingClientRect(); return r?.height ? r : null; }, r = e.getBoundingClientRect(), top = Math.max(0, ...['.top', '#bar', ...(innerWidth <= 940 ? ['.toc'] : [])].map(q => box(q)).filter(x => x && x.top < innerHeight / 3).map(x => x.bottom)) + 10, end = (box('.tabs')?.top ?? innerHeight) - 14, by = r.height > end - top || r.top < top ? r.top - top : Math.max(0, r.bottom - end); if (Math.abs(by) > 2) scrollBy({ top: by }); };
/* One card after the other: a short text, some choices, then the reply. n: number of cards. at: the first open one. count(i): the line above the text. choices(i): [[value, words]]. reply(i, value): [right, text, again]; right is null if there is no right or wrong; with again, the card stays open for another try. more(i): the words on the button. end(focus): what follows after the last card. */
export function cards(box, { n, at = 0, count, ask, group, choices, reply, more, end, cls = 'seg' }) {
  let i = at, open = true; const show = focus => { if (i >= n) { box.innerHTML = ''; end(focus); if (focus) reveal(document.activeElement.closest('[data-end]') || document.activeElement); return; } open = true; box.innerHTML = tie(`<div class="w-card stack"><p class="small" tabindex="-1">${count(i)}</p>${ask(i)}<div class="${cls}" role="group" aria-label="${group}">${choices(i).map(([v, t]) => `<button type="button" data-v="${esc(v)}">${t}</button>`).join('')}</div><div class="stack" role="status"></div></div>`); if (focus) { box.querySelector('[tabindex]').focus({ preventScroll: true }); reveal(box.firstElementChild); } };
  box.addEventListener('click', e => {
    if (e.target.closest('[data-more]')) { i++; return show(true); } const b = e.target.closest('[data-v]'); if (!b || !open) return; const [ok, t, again] = reply(i, b.dataset.v), card = box.firstElementChild; open = Boolean(again);
    box.querySelectorAll('[data-v]').forEach(x => { x.setAttribute('aria-pressed', x === b); if (x !== b && !again) x.disabled = true; }); if (ok != null) { card.classList.toggle('ok', ok); card.classList.toggle('no', !ok); }
    box.querySelector('[role=status]').innerHTML = tie(again ? t : `${t}<p><button type="button" class="btn small-b" data-more>${more(i)}</button></p>`); reveal(box.querySelector('[role=status]'));
  }); show();
}
/* A field for the student's own thoughts. It stays in the browser and appears under "My notes". */
export const think = (unit, id, prompt) => `<div class="field w-think"><label for="wt-${unit}-${id}">${prompt}</label><textarea id="wt-${unit}-${id}" rows="3" data-think="u${unit}-w-${id}"></textarea><p class="saved" role="status"></p></div>`;
export const thoughts = $ => $.all('[data-think]').forEach(t => { const k = t.dataset.think, about = t.previousElementSibling.textContent, say = t.nextElementSibling; t.value = get().notes?.[k]?.text || ''; const save = later(() => { const ok = set(s => { s.notes ||= {}; t.value.trim() ? s.notes[k] = { text: t.value, about, at: Date.now() } : delete s.notes[k]; }); say.textContent = ok ? 'Saved in this browser' : 'This browser does not allow saving.'; }); t.addEventListener('input', () => { say.textContent = ''; save(); }); });
/* Results of the whole group. They need a server, so on this site they appear in the sample mode only. Nothing is sent before the student presses the button. */
export async function group(box, key, mine, show) {
  const api = await service(); if (!box || !api?.results || !await api.me()) return;
  const mark = sample() ? '<p class="sample-mark">Sample data of invented people</p>' : '', value = JSON.stringify(mine);
  const compare = async focus => { const r = await api.results(key).catch(() => null); if (r) return show({ ...r, mark }, focus); box.innerHTML = '<p class="small" role="status">Fewer than five people have sent a result. You see the comparison later.</p>'; };
  if (kept('sent')?.[key] === value) return compare();
  box.innerHTML = `<div class="box" style="margin-top:1rem">${mark}<p>Do you want to compare with your group? Your result then goes to the course server. The others see only numbers for the whole group.</p><p class="acts" style="margin-top:.7rem"><button type="button" class="btn small-b">Send and compare</button></p><p class="err" role="alert"></p></div>`;
  box.querySelector('button').addEventListener('click', async () => { try { await api.submit(key, mine); } catch { box.querySelector('.err').textContent = 'The result could not be sent. Please try again.'; return; } keep('sent', { ...kept('sent'), [key]: value }); box.innerHTML = ''; compare(true); });
}
export const keep = (k, v) => set(s => { (s.w ||= {})[k] = v; });
export const kept = k => get().w?.[k];
