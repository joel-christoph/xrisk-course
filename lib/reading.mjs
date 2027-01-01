/* Takes a reference as it stands in the syllabus and finds its parts: links, access label, pages, and the fields that Zotero needs.
   The syllabus text itself is never changed. */
import { esc, unesc, plain } from './html.mjs';

export const ACCESS = {
  open: ['Open access', 'Everyone can read it online for free.'],
  free: ['Free access', 'Everyone can open it online for free.'],
  library: ['University library', 'You need your account at the university library.'],
  commercial: ['To buy or rent', 'You have to buy or rent it.'],
  public: ['Public domain', 'The copyright has ended. Everyone can use it.']
};
/* Texts that everybody can read without an account and without money */
export const FREE = new Set(['open', 'free', 'public']);
const label = t => /open access/i.test(t) ? 'open' : /free access/i.test(t) ? 'free' : /university library/i.test(t) ? 'library' : /commercial access/i.test(t) ? 'commercial' : /public domain/i.test(t) ? 'public' : '';
/* An address may contain brackets, for example in the library catalogue. A closing bracket belongs to it only if there is an opening one. */
const urlAt = (s, i) => {
  let j = i, open = 0;
  while (j < s.length && !/[\s<>"”]/.test(s[j])) { if (s[j] === '(') open++; if (s[j] === ')') { if (!open) break; open--; } j++; }
  while (/[.,;:]/.test(s[j - 1])) j--;
  return s.slice(i, j);
};
export const autolink = h => {
  let out = '', i = 0;
  while (i < h.length) {
    if (h.startsWith('<a ', i)) { const j = h.indexOf('</a>', i) + 4; out += h.slice(i, j); i = j; continue; }
    if (h[i] === '<') { const j = h.indexOf('>', i) + 1; out += h.slice(i, j); i = j; continue; }
    if (/^https?:\/\//.test(h.slice(i, i + 8))) { const u = urlAt(h, i); out += `<a href="${u.replace(/"/g, '%22')}">${u}</a>`; i += u.length; continue; }
    out += h[i++];
  }
  return out;
};
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const NAMES = { 'doi.org': 'Publisher', 'fub-hagen.digibib.net': 'University library', 'arxiv.org': 'arXiv', 'youtube.com': 'YouTube', 'open.spotify.com': 'Spotify', 'archive.org': 'Internet Archive', 'ssrn.com': 'SSRN', 'papers.ssrn.com': 'SSRN', 'jstor.org': 'JSTOR' };

export function parseReading(text) {
  const links = [], access = [];
  let h = autolink(text).replace(/\(\s*Open access preprint:?\s*<a href="([^"]*)">.*?<\/a>\s*\)/gi, (all, u) => { const url = unesc(u); access.push('preprint'); if (!links.some(l => l.url === url)) links.push({ url, host: host(url), name: 'Free preprint' }); return ' '; });
  h = h.replace(/([A-Z][\w ,-]{0,60}:\s*)?<a href="([^"]*)">(.*?)<\/a>/g, (all, before = '', href, inner, at) => {
    const url = unesc(href), t = plain(inner);
    if (!/^https?:\/\//.test(url)) return all;
    const word = before.replace(/:\s*$/, '').trim();
    if (!links.some(l => l.url === url)) links.push({ url, host: host(url), name: /preprint/i.test(word) ? 'Free preprint' : word && word.length < 40 && !/access/i.test(word) ? word : NAMES[host(url)] || host(url) });
    /* A link on normal words stays in the text. A bare address becomes a button. */
    const rest = t.replace(/\S*(?:https?:\/\/|www\.)\S+/g, '').trim();
    if (rest && /access|domain/i.test(rest)) return rest;
    return /^(https?:\/\/|www\.)|^\S+\.\S+$/.test(t) || rest === '' ? '' : all.slice(before.length);
  });
  /* Access labels, with or without brackets */
  h = h.replace(/\(\s*(?:Open access(?: preprint:?)?|Free access|Access via university library|Commercial access|Public Domain)\s*\)|Open Access(?: \(SSRN\))?\.?(?=\s*$)/gi, m => { access.push(/preprint/i.test(m) ? 'preprint' : label(m)); return ' '; });
  const first = access.filter(a => a !== 'preprint');
  /* If a paper needs the library but has a free preprint, the free way counts */
  const kind = access.includes('preprint') && !first.length ? 'open' : first.at(-1) || '';
  links.sort((a, b) => (a.name === 'Free preprint') - (b.name === 'Free preprint'));
  h = h.replace(/[;:]\s*$/, '').replace(/;\s*(?=$|<)/, '').replace(/\s+([.,;])/g, '$1').replace(/<(em|strong)>\s*<\/\1>/g, '').replace(/\s+<\/(em|strong)>/g, '</$1>').replace(/\s{2,}/g, ' ').replace(/\.\s*\.(?!\.)/g, '.').trim();
  const p = plain(text).replace(/https?:\/\/\S+/g, ' '), n = pages(p);
  return { html: h, links, access: kind, pages: n, minutes: n ? Math.max(5, Math.round(n * 2.5 / 5) * 5) : 0, length: length(p), ...fields(text) };
}
const span = (a, b) => { a = +a; b = +b; return b >= a && b - a < 400 ? b - a + 1 : 0; };
function pages(t) {
  let sum = 0;
  for (const m of t.matchAll(/\b[Pp]p\.\s*((?:\d+\s*[–-]\s*\d+(?:,\s*)?)+)/g)) for (const r of m[1].matchAll(/(\d+)\s*[–-]\s*(\d+)/g)) sum += span(r[1], r[2]);
  if (sum) return sum;
  const whole = t.match(/\((?:[^)]*?,\s*)?(\d{1,3}) pp\.\)/); if (whole) return +whole[1];
  const j = t.match(/(?:\)\s*[:,]\s*|\s\d{1,4}\s*:\s*|,\s*\d{1,4}\s*,\s*|,\s*\d{1,3}\.\s*)(\d{1,5})\s*[–-]\s*(\d{1,5})(?=[.,\s]|$)/);
  return j ? span(j[1], j[2]) : 0;
}
/* Length of a video or a podcast, if the syllabus gives it */
const length = t => { const h = t.match(/(\d+) hours?/), m = t.match(/(\d+) minutes/); return /video|podcast/i.test(t) && (h || m) ? (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0) : 0; };

/* ---------- Fields for Zotero ---------- */
function fields(text) {
  const raw = String(text).replace(/^\((?:Free|Open) access\)\s*/i, ''), flat = plain(raw), f = { type: 'GEN', authors: [], year: '', title: '', container: '', volume: '', issue: '', from: '', to: '', publisher: '', editors: [], doi: '', url: '' };
  f.doi = (raw.match(/doi\.org\/(10\.\d{4,9}\/[^\s"<>]+?)(?=[.,;]?(?:["<\s]|$))/i) || raw.match(/doi:\s*(10\.\d{4,9}\/[^\s"<>]+?)\.?(?=\s|$)/i) || [])[1] || '';
  f.url = (raw.match(/https?:\/\/[^\s"<>]+/) || [''])[0];
  const film = flat.match(/^[“"](.+?)[”"]\s*\(([^,]+),\s*(\d{4}),\s*film\)/);
  if (film) return { ...f, type: 'VIDEO', title: film[1], authors: [film[2]], year: film[3], short: `${film[2]} (${film[3]})` };
  const m = raw.match(/^(.*?)\s*\((n\.d\.|\d{4}[a-z]?(?:,[^)]*)?)\)\s*[.,]?\s*([\s\S]*)$/);
  if (!m) return { ...f, title: flat, short: flat.slice(0, 60) };
  const who = plain(m[1]).replace(/\((?:Guest Expert|Hosts?|Eds?\.)\)/g, '').replace(/\s*…\s*/g, ' & ').trim();
  f.year = (m[2].match(/\d{4}/) || [''])[0];
  f.authors = people(who);
  let rest = m[3].replace(/<a [^>]*>.*?<\/a>/g, '').replace(/https?:\/\/\S+/g, '');
  const em = rest.match(/<em>(.*?)<\/em>/), before = em ? plain(rest.slice(0, em.index)) : '', inner = em ? plain(em[1]).replace(/[.,]$/, '') : '';
  const vol = plain(rest).match(/(?:,|\s)\s*(\d{1,4})\s*(?:\((\d+(?:[–-]\d+)?|S\d+)\))?\s*[,:]\s*(e?\d+)(?:\s*[–-]\s*(\d+))?/);
  const pp = plain(rest).match(/pp?\.\s*(\d+)\s*[–-]\s*(\d+)/i);
  const after = em ? plain(rest.slice(em.index + em[0].length)).replace(/^[\s,.]*(?:(?:\([^)]*\)|\[[^\]]*\])[.\s]*)*/, '') : '';
  /* The full stop after an initial, for example in "W. W. Norton", does not end the name of the publisher */
  const house = (h => /^(\d|Retrieved|Primary text|Key |Chapters? |Summary)|^$/.test(h) || h.length > 70 ? '' : h)(after.split(/(?<!\b[A-Z])\.|\(/)[0].replace(/,\s*\d+ pp$/, '').trim());
  /* "In" at the beginning of a sentence starts the name of the book. "Democratising Risk: In Search of …" is a title. */
  const inAt = [...before.matchAll(/(?:^|[.?!”"]\s+)In(?=\s+[A-Z]|\s*$)/g)].at(-1);
  if (inAt) {
    const i = inAt.index + inAt[0].length - 2; f.type = 'CHAP'; f.title = before.slice(0, i).replace(/[.\s]+$/, '');
    f.editors = turned(before.slice(i + 3).replace(/\(Eds?\.\).*$/, '')); f.container = inner;
    f.publisher = house;
  } else if (em && before.replace(/\W/g, '').length > 3) {
    f.title = before.replace(/[.\s]+$/, ''); f.container = inner; f.type = 'JOUR';
  } else if (em) {
    /* A work that stands alone is a book if a publisher printed it. Preprints, reports and texts on a website are reports. */
    const print = /arXiv|SSRN|\bOSF\b|\bRAND\b|\bGCSP\b|\bReport\b/.test(`${inner} ${after}`) || (!house && /https?:\/\/(?!fub-hagen)/.test(raw) && !/archive\.org/.test(raw));
    f.title = inner; f.type = print ? 'RPRT' : 'BOOK'; f.publisher = house.replace(/^arXiv:\d+$/, 'arXiv');
  }
  else {
    const t = plain(rest), j = t.match(/^(.+?[.?!])\s+([A-Z][^.]*?),?\s+(\d+)\s*(?:\(|:|,)/);
    if (j) { f.title = j[1].replace(/\.$/, ''); f.container = j[2]; f.type = 'JOUR'; } else f.title = (t.match(/^(.+?[.?!])(?:\s|$)/) || [, t])[1].replace(/\.$/, '');
  }
  if (/\[Video|\(video|youtube\.com|\bVideo\]/i.test(raw)) f.type = 'VIDEO'; else if (/podcast|\[Broadcast\]/i.test(raw)) f.type = 'SOUND';
  if (vol && f.type === 'JOUR') { f.volume = vol[1]; f.issue = vol[2] || ''; f.from = vol[3]; f.to = vol[4] || ''; }
  if (pp) { f.from = pp[1]; f.to = pp[2]; }
  f.title = f.title.replace(/\s*\[(?:Video|Broadcast|Statement|podcast)[^\]]*\]/gi, '').replace(/\.\s+(?:SSRN\b|Short story,).*$/, '').replace(/\s*\([^)]*$/, '').trim();
  const s = f.authors.map(a => a.split(', ')[0].trim());
  f.short = `${s.length > 2 || /et al\./.test(m[1]) ? `${s[0]} et al.` : s.join(' & ')} (${m[2].split(',')[0]})`;
  f.authors = f.authors.map(a => a.replace(/\s+\.?$/, ''));
  return f;
}
/* Editors have their initials first: "S. J. Beard, M. Rees, & C. Rios Rojas" becomes three people. */
const turned = t => { const l = t.replace(/\s*,?\s*&\s*/g, ', ').split(/,\s*/).map(x => x.trim()).filter(Boolean), one = /^((?:\p{Lu}[\p{Ll}]?\.[-\s]?)+)\s*(\p{L}.+)$/u; return l.length && l.every(x => one.test(x)) ? l.map(x => x.replace(one, (m, i, n) => `${n}, ${i.trim()}`)) : people(t); };
/* "Beard, S. J., & Torres, É." becomes two people. Names of groups stay whole. */
function people(t) {
  t = t.replace(/\s*,?\s*&\s*/g, ', ').replace(/,\s*et al\.?/g, '').replace(/[,\s]+$/, '').trim();
  if (!/,\s*[A-ZÀ-Þ][a-zé]?\.|&|,\s*[A-Z]\b/.test(t)) return t ? [t.replace(/\.$/, '')] : [];
  const parts = t.split(/,\s*/).map(x => x.trim()).filter(x => /\w/.test(x)), out = [];
  for (let i = 0; i < parts.length; i++) {
    if (parts[i + 1] && /^(?:[A-ZÀ-ÞŁŚŻ]\.?[-\s]?)+(?:de [A-Z]\.?)?$|^(?:[A-ZÉÓ][a-z]?\.[\s-]?)+/.test(parts[i + 1])) { out.push(`${parts[i]}, ${parts[++i]}`); }
    else out.push(parts[i]);
  }
  return out;
}
/* One RIS record. Zotero, Citavi and EndNote read this format. */
export function ris(r, note = '') {
  const f = parseReading(r.text), l = [['TY', f.type]];
  f.authors.forEach(a => l.push(['AU', a])); f.editors.forEach(a => l.push(['ED', a]));
  if (f.year) l.push(['PY', f.year]);
  l.push(['TI', f.title]);
  if (f.container) l.push([f.type === 'CHAP' ? 'BT' : 'T2', f.container]);
  for (const [k, v] of [['VL', f.volume], ['IS', f.issue], ['SP', f.from], ['EP', f.to], ['PB', f.publisher], ['DO', f.doi], ['UR', f.links[0]?.url]]) if (v) l.push([k, v]);
  if (note) l.push(['KW', note]);
  l.push(['N1', plain(r.text)]);
  return l.map(([k, v]) => `${k}  - ${v}`).join('\r\n') + '\r\nER  - \r\n';
}
