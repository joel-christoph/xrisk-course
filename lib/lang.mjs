/* The language of the page that is being made. English is the language of the templates and of the data. lib/i18n.mjs turns finished pages into other languages. */
export const LANGS = [
  ['en', 'English'], ['de', 'Deutsch'],
  /* All others in the order of their names: first the ones with Latin letters, then the other scripts */
  ['id', 'Bahasa Indonesia'], ['cs', 'Čeština'], ['da', 'Dansk'], ['et', 'Eesti'], ['es', 'Español'], ['fr', 'Français'], ['ga', 'Gaeilge'], ['hr', 'Hrvatski'], ['it', 'Italiano'], ['sw', 'Kiswahili'], ['lv', 'Latviešu'], ['lt', 'Lietuvių'], ['hu', 'Magyar'], ['mt', 'Malti'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['pt', 'Português'], ['ro', 'Română'], ['sk', 'Slovenčina'], ['sl', 'Slovenščina'], ['fi', 'Suomi'], ['sv', 'Svenska'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'],
  ['el', 'Ελληνικά'], ['bg', 'Български'], ['ru', 'Русский'], ['uk', 'Українська'], ['ur', 'اردو', 'rtl'], ['ar', 'العربية', 'rtl'], ['fa', 'فارسی', 'rtl'], ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['ko', '한국어'], ['ja', '日本語'], ['zh', '简体中文']
];
/* Western digits and the Gregorian calendar everywhere, as on the rest of the page */
/* The name of the language for browsers and screen readers, if it differs from the folder */
const TAG = { zh: 'zh-Hans' };
/* Irish and Maltese write numbers as in English */
const LOCALE = { en: 'en-GB', pt: 'pt-BR', zh: 'zh-Hans', ga: 'en-IE', mt: 'en-MT', ur: 'ur-u-ca-gregory-nu-latn', ar: 'ar-u-ca-gregory-nu-latn', fa: 'fa-u-ca-gregory-nu-latn', hi: 'hi-u-nu-latn', bn: 'bn-u-nu-latn' };
export const L = { code: 'en', locale: 'en-GB', on: false };
/* L.cal: many browsers have no calendar, no lists and no names of countries in Irish and Maltese. For these languages, the words are in the dictionary. lib/calendar.mjs puts them there. */
export const setLang = (code, dict = null, on = code !== 'en') => { L.code = code; L.locale = LOCALE[code] || code; L.on = on; L.dict = dict; L.cal = Boolean(dict?.['cal:months']); };
/* "1, 2 and 3" in the language of the page */
export const join = l => L.cal && l.length > 1 ? `${l.slice(0, -1).join(', ')}${L.dict['cal:and']}${l.at(-1)}` : new Intl.ListFormat(L.locale, { type: 'conjunction' }).format(l);
/* For the few places that need a translated word before the page is finished, for example in a drawing */
export const tr = s => L.dict?.[s] ?? s;
/* The plural rule for a number, for example "few" for 3 in Czech. The number has the English form: 15,000 or 5.3. */
const RULES = {}; export const rule = n => (RULES[L.code] ||= new Intl.PluralRules(L.code)).select(+String(n).replace(/,/g, ''));
/* The same for a text with numbers, and the width of a text in a drawing with 17 pixels per line */
export const tn = s => { if (!L.on) return s; const n = [], k = s.replace(/\d+/g, d => { n.push(d); return '#'; }); let i = 0; return (L.dict?.[s] ?? (n.length ? L.dict?.[`${k} (${rule(n[0])})`] : null) ?? L.dict?.[k] ?? s).replace(/#(\d*)/g, (m, j) => n[j ? j - 1 : i++] ?? m); };
export const width = s => [...s].reduce((w, c) => w + (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 13.4 : 6.9), 0);
/* Names stay as they are, disciplines get their translation wherever they appear */
export const mark = db => { if (L.on) { for (const u of db.units) u.discipline = term(u.discipline); for (const p of db.team || []) p.name = keep(L.code === 'fr' ? p.name : L.code === 'pl' ? p.name.replace(/^(Dr|Prof\.) /, t => t.toLowerCase()) : p.name.replace(/^Dr /, 'Dr. ')); } return db; };
export const tag = code => TAG[code] || code;
export const dir = code => LANGS.find(l => l[0] === code)?.[2] || 'ltr';
/* Marks for the translation. keep: this part is finished, for example a date or a name. term: this part has its own translation, for example the name of a discipline in a sentence. */
export const keep = s => L.on && s ? `\uE000${s}\uE001` : s;
export const term = s => L.on && s ? `\uE002${s}\uE003` : s;
/* A text without the marks, for example for an email or a file */
export const bare = s => String(s).replace(/[\uE000-\uE003]/g, '');
/* For references and titles, which stay in English on every page */
export const english = () => ` translate="no"${L.on ? ' lang="en" dir="ltr"' : ''}`;
/* A short form for narrow screens, in the script of the language */
const SHORT = { el: 'ΕΛ', bg: 'БГ', uk: 'УКР', ru: 'РУС', ur: 'اردو', ar: 'ع', fa: 'فا', hi: 'हि', bn: 'বাং', zh: '中', ja: '日', ko: '한' };
/* The menu with the languages. code: the language of the page. to: the address of the same page in each language. */
export const menu = (code, to, word = 'Language') => `<details class="lang"><summary><svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.7 2.3 4 5.1 4 8.5s-1.3 6.2-4 8.5c-2.7-2.3-4-5.1-4-8.5s1.3-6.2 4-8.5z"/></svg><span class="vh">${word}: </span><span class="lang-n" translate="no">${LANGS.find(l => l[0] === code)[1]}</span> <b class="lang-c" translate="no">${SHORT[code] || code.toUpperCase()}</b></summary><nav class="sheet" aria-label="${word}"><ul translate="no">${LANGS.filter(([c]) => to(c)).map(([c, n]) => `<li><a href="${to(c)}" lang="${tag(c)}" hreflang="${tag(c)}" data-lang="${c}"${c === code ? ' aria-current="true"' : ''}>${n}</a></li>`).join('')}</ul></nav></details>`;
