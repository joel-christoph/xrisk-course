/* Small helpers for text. They run in the build and in the browser. */
import { L, keep, bare } from './lang.mjs';
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const unesc = s => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&');
/* Text without tags */
export const plain = h => unesc(String(h ?? '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
/* Texts in the data files use only these tags. Everything else is removed. */
const OK = new Set(['strong', 'em', 'a', 'br', 'sub', 'sup']);
export const clean = h => String(h ?? '').replace(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g, (all, close, tag, rest) => {
  tag = tag.toLowerCase(); if (tag === 'b') tag = 'strong'; if (tag === 'i') tag = 'em';
  if (!OK.has(tag)) return '';
  if (close) return `</${tag}>`;
  if (tag !== 'a') return `<${tag}>`;
  const m = rest.match(/href\s*=\s*"([^"]*)"/i), href = m ? unesc(m[1]) : '';
  return /^(https?:|mailto:|#|\.{0,2}\/|[\w-]+\/)/i.test(href) ? `<a href="${esc(href)}">` : '<a>';
});
/* A straight apostrophe between two letters gets its curve. No line ends inside a date, between a number and its unit, or after a short form such as "Dr" or "p." The text itself stays the same. */
const UNIT = '%|ECTS|km|million|billion|trillion|(?:hour|minute|day|week|month|year)s?', MONTH = 'January|February|March|April|May|June|July|August|September|October|November|December';
const HOLD = [[/(?<=\p{L})'(?=\p{L})/gu, '’'], [new RegExp(`(\\d) (?=(?:${UNIT})(?![\\p{L}\\d]))`, 'gu'), '$1\u00a0'], [new RegExp(`(?<!\\d)(\\d{1,2}) (?=(?:${MONTH})\\b)`, 'g'), '$1\u00a0'], [/(?<!\d)(\d{1,2}\.?) (?:(de) )?(?=\p{L}{3,}\.?(?: de)? \d{4}(?!\d))/gu, (m, d, de) => `${d}\u00a0${de ? 'de\u00a0' : ''}`], [/(?<![\p{L}\d])(Dr\.?|Prof\.|pp?\.|No\.) (?=[\p{L}\d])/gu, '$1\u00a0'], [/(?<![\p{L}\d])(Unit|Week|Einheit|Unité|Unidad|Unidade|Unità) (?=\d)/gu, '$1\u00a0']];
/* The width of the longest word of a title in em. On a phone the title gets smaller before such a word breaks. Chinese and Japanese lines can end after each sign. */
export const wide = t => /[\u3040-\u30ff\u4e00-\u9fff]/.test(t) ? 0 : Math.round(10 * Math.max(0, ...String(t).split(/[ \n]+|(?<=[-–/])/).map(w => [...w].reduce((n, c) => n + (/\p{M}/u.test(c) ? .08 : /[\u0400-\u04ff]/.test(c) ? .6 : /[iljtfrI.,:;!?’'()\u00a0]/.test(c) ? .36 : /[mwMW]/.test(c) ? .92 : /\p{Lu}|[\u0900-\u09ff]/u.test(c) ? .7 : .57), 0)))) / 10;
export const tie = html => String(html).replace(/<(script|style|textarea|pre|code|title)\b[^]*?<\/\1>|<[^>]*>|[^<]+/gi, t => t[0] === '<' ? t : HOLD.reduce((s, [re, to]) => s.replace(re, to), t))
  .replace(/<h([13])((?:\s(?!style)[\w-]+(?:="[^"]*")?)*)>((?:(?!<\/h\1>)[^])*)<\/h\1>/g, (all, n, a, x) => { const w = wide(unesc(x.replace(/<[^>]+>/g, ''))); return w > (n === '1' ? 5.2 : 7.8) ? `<h${n}${a} style="--w:${w}">${x}</h${n}>` : all; });
/* A link such as "board/" works on every page, whatever its depth */
export const local = (h, root) => clean(h).replace(/href="(?!https?:|mailto:|[#/.])/gi, `href="${root}`);
/* Words for a search: no accents, no signs, small letters. The letters of all languages stay. */
export const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640\u200c]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/ı/g, 'i').replace(/[’']/g, '').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
export const slug = s => plain(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/* Sentences of a paragraph. Abbreviations such as "et al." do not end a sentence. */
export const sentences = t => {
  const out = []; let s = '';
  for (const part of String(t).split(/(?<=[.!?][”"’)]*)\s+(?=[“"(]*[A-Z0-9])/)) {
    s = s ? `${s} ${part}` : part;
    if (/(?:\b(?:et al|e\.g|i\.e|Dr|Prof|vs|No|pp|Ed|Eds|St|Mr|Ms|[A-Z])\.)$/.test(s)) continue;
    out.push(s); s = '';
  }
  if (s) out.push(s);
  return out;
};
/* "a, b and c". In other languages, the browser knows the comma and the word before the last entry. */
export const list = (a, word = 'and') => a.length < 2 ? a.join('') : L.cal && /^(and|or)$/.test(word) ? `${a.slice(0, -1).join(keep(', '))}${keep(L.dict[`cal:${word}`])}${a.at(-1)}` : L.on && /^(and|or)$/.test(word) ? new Intl.ListFormat(L.locale, { type: word === 'or' ? 'disjunction' : 'conjunction' }).formatToParts(a.map(String)).map(p => p.type === 'literal' ? keep(L.code === 'zh' && p.value === '和' && /[A-Za-z]$/.test(bare(a.at(-2))) ? ' 和 ' : p.value.replace(/،/g, '،\u200f')) : p.value).join('') : `${a.slice(0, -1).join(', ')} ${word} ${a.at(-1)}`;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
