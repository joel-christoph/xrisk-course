/* Turns an entry of Crossref into a reference in the style of the syllabus (APA) */
import { esc } from './html.mjs';
export const findDoi = s => (String(s).match(/10\.\d{4,9}\/[^\s"<>]+/) || [''])[0].replace(/[).,;]+$/, '');
const initials = g => String(g || '').split(/[\s.]+/).filter(Boolean).map(x => x.split('-').map(y => `${y[0].toUpperCase()}.`).join('-')).join(' ');
const names = a => { const n = a.map(p => p.family ? `${p.family}${p.given ? `, ${initials(p.given)}` : ''}` : p.name).filter(Boolean).map(esc); return n.length > 20 ? `${n.slice(0, 19).join(', ')}, … ${n.at(-1)}` : n.length > 1 ? `${n.slice(0, -1).join(', ')}, &amp; ${n.at(-1)}` : n[0] || ''; };
const editors = a => { const n = a.map(p => `${initials(p.given)} ${p.family}`.trim()).map(esc); return `${n.length > 1 ? `${n.slice(0, -1).join(', ')}${n.length > 2 ? ',' : ''} &amp; ${n.at(-1)}` : n[0]} (Ed${n.length > 1 ? 's' : ''}.)`; };
const title = t => esc(String(t || '').replace(/<\/?(?:i|em)>/gi, '\u0001').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()).replace(/\u0001([^\u0001]*)\u0001/g, '<em>$1</em>');
const range = p => esc(p || '').replace(/-/g, '–');
export function apa(w, access = '') {
  const y = (w['published-print'] || w['published-online'] || w.issued || w.created)?.['date-parts']?.[0]?.[0] || 'n.d.', t = title([w.title?.[0], w.subtitle?.[0]].filter(Boolean).join(': ')), c = title(w['container-title']?.[0]), who = w.author?.length ? names(w.author) : w.editor?.length ? `${names(w.editor)} (Ed${w.editor.length > 1 ? 's' : ''}.)` : esc(w.publisher || ''), end = /[?!.]$/.test(t) ? '' : '.', doi = `<a href="https://doi.org/${esc(w.DOI)}">https://doi.org/${esc(w.DOI)}</a>`, dot = /\.$/.test(who) ? '' : '.';
  let mid;
  if (/book-chapter|proceedings-article|reference-entry/.test(w.type) && c) mid = `${t}${end} In ${w.editor?.length ? `${editors(w.editor)}, ` : ''}<em>${c}</em>${w.page ? ` (pp. ${range(w.page)})` : ''}. ${esc(w.publisher || '')}.`;
  else if (/book|monograph|report|dissertation/.test(w.type)) mid = `<em>${t}</em>${end} ${esc(w.publisher || '')}.`;
  else mid = `${t}${end}${c ? ` <em>${c}</em>${w.volume ? `, ${esc(w.volume)}` : ''}${w.issue ? `(${esc(w.issue)})` : ''}${w.page ? `, ${range(w.page)}` : w['article-number'] ? `, ${esc(w['article-number'])}` : ''}.` : ` ${esc(w.publisher || '')}.`}`;
  return `${who}${dot} (${esc(y)}). ${mid.replace(/\.\.$/, '.')} ${doi}${access ? ` (${access})` : ''}`;
}
/* Creative Commons means open access. Everything else, the team decides. */
export const guess = w => (w.license || []).some(l => /creativecommons\.org/.test(l.URL)) ? 'Open access' : '';
