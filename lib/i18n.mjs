/* Turns a page into another language. The templates and the data stay English. This file looks up each sentence of the finished page in data/i18n/<language>.json.
   The build uses it for whole pages, the browser for everything that programs add later. A sentence without a translation stays English.
   A key is one English sentence. <a>…</a> is the first link or other element inside the sentence, {a} the first date or name, # a number. A translation may change the order: #2 is the second number.
   Some languages need other forms after some numbers. "# days (few)" is the form of "# days" for 3 in Czech. The names of the plural rules are zero, one, two, few, many and other.
   A paragraph is split into its sentences, so a sentence that appears on several pages is translated once.
   Four keys of a dictionary are signs: "·" stands between two sentences, ", " between two finished parts, for example a date and a time, "%" shows how to write 8% and "." is the full stop after a link or a bold word. "city, country" gives the order of a place. */
import { L, dir, rule } from './lang.mjs';

export const INLINE = new Set('a abbr b bdi br cite code em i kbd mark output q s small span strong sub sup time u wbr'.split(' '));
const SKIP = new Set('title script style noscript template textarea iframe video audio canvas'.split(' ')), VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' ')), ATTRS = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt', 'label'];
const LETTER = /\p{L}{2}/u, bare = s => s.replace(/[\uE000]([^\uE001]*)\uE001/g, ''), strip = s => s.replace(/[\uE000-\uE003]/g, '');
/* One space between two words. A finished part keeps its own spaces, for example the narrow ones in 20 000. */
const one = s => s.replace(/(\uE000[^\uE001]*\uE001)|\s+/g, (m, k) => k || ' ');

/* ---------- A small document for the build ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', '#39': "'" }, un = s => s.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (m, k) => ENT[k]), en = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), enA = s => en(s).replace(/"/g, '&quot;');
export function parse(html) {
  const root = { n: '#root', c: [] }, stack = [root], re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</gi; let m;
  const top = () => stack.at(-1);
  while ((m = re.exec(html))) {
    const [all, close, tag, rest] = m;
    if (!tag) { top().c.push(all[0] === '<' && all !== '<' ? { raw: all } : { d: un(all) }); continue; }
    const n = tag.toLowerCase();
    if (close) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].n === n) { stack.length = i; break; } continue; }
    const el = { n, tag, a: rest, c: [], p: top() }; top().c.push(el);
    if (VOID.has(n) || rest.trimEnd().endsWith('/')) { el.void = true; continue; }
    if (n === 'script' || n === 'style') { const end = html.toLowerCase().indexOf(`</${n}`, re.lastIndex); el.c.push({ raw: html.slice(re.lastIndex, end) }); re.lastIndex = html.indexOf('>', end) + 1; continue; }
    stack.push(el);
  }
  return root;
}
export const serialize = x => x.raw ?? (x.d != null ? en(x.d) : x.n === '#root' ? x.c.map(serialize).join('') : `<${x.tag}${x.a}>${x.void ? '' : `${x.c.map(serialize).join('')}</${x.tag}>`}`);
const reA = {}, find = k => reA[k] ||= new RegExp(`(\\s${k}=)"([^"]*)"`);
export const mini = {
  kids: e => e.c, text: x => x.d != null || x.raw != null ? x.raw != null ? null : x.d : undefined, set: (x, s) => { x.d = s; }, name: e => e.n || '', attr: (e, k) => { const m = e.a && e.a.match(find(k)); return m ? un(m[2]) : null; },
  setAttr: (e, k, v) => { e.a = find(k).test(e.a) ? e.a.replace(find(k), (m, p) => `${p}"${enA(v)}"`) : `${e.a.replace(/\s*\/?$/, '')} ${k}="${enA(v)}"${e.a.trimEnd().endsWith('/') ? '/' : ''}`; },
  make: s => ({ d: s }), fill: (e, l) => { e.c = l; }, swap: (e, old, l) => { e.c.splice(e.c.indexOf(old[0]), old.length, ...l); }
};

/* ---------- Sentences ---------- */
/* Cuts a paragraph at the end of each sentence, but never inside an element. The elements get new letters in each sentence. */
const ABBR = /(?:\b(?:c|et al|e\.g|i\.e|Dr|Prof|vs|No|pp|Ed|Eds|St|Mr|Ms|[A-Z])\.)$/;
export function cut(key) {
  const out = []; let depth = 0, from = 0;
  for (let i = 0; i < key.length; i++) {
    if (key[i] === '<') { const e = key.indexOf('>', i), t = key.slice(i, e + 1); if (t[1] === '/') depth--; else if (!t.endsWith('/>')) depth++; i = e; if (depth) continue; } else if (depth) continue;
    const m = /^((?:[.!?]|[.!?]?<\/[a-z]>)[”"’)]*)(\s+)(?=[“"(]*(?:[A-Z0-9#]|\{[a-z]\}|<[a-z]))/.exec(key[i] === '>' ? '' : key.slice(i)); if (!m || !/[.!?]/.test(m[1])) { if (key[i] !== '>') continue; }
    /* A sentence can also end inside an element: <a>First sentence.</a> Second sentence. */
    if (key[i] === '>') { const w = /^\s+(?=[“"(]*(?:[A-Z0-9#]|\{[a-z]\}|<[a-z]))/.exec(key.slice(i + 1)); if (!w || !/[.!?][”"’)]*<\/[a-z]>$/.test(key.slice(from, i + 1))) continue; out.push(key.slice(from, i + 1)); from = i + 1 + w[0].length; i = from - 1; continue; }
    const end = i + m[1].length; if (ABBR.test(key.slice(from, i + 1))) continue; out.push(key.slice(from, end)); from = end + m[2].length; i = from - 1;
  }
  out.push(key.slice(from)); return out.filter(Boolean);
}
/* The slots of one sentence get the names a, b, c again */
const slot = s => { const el = [], va = [], name = (l, x) => { let i = l.indexOf(x); if (i < 0) i = l.push(x) - 1; return NAMES[i]; }; return { key: s.replace(/<(\/?)([a-z])(\/?)>|\{([a-z])\}/g, (m, c, x, e, v) => v ? `{${name(va, v)}}` : `<${c}${name(el, x)}${e}>`), el, va }; };

/* ---------- The translation ---------- */
const NAMES = 'abcdefghijklmnopqrstuvwxyz', NUMBER = /\d+(?:[.,:]\d+)*/g;
/* D: the dictionary of one language. o: the document (mini or the browser). miss: gets every key without a translation. seen: gets every key. */
export function translate(root, D, o = mini, miss = null, seen = null) {
  const { kids, text, name, attr } = o, isText = x => text(x) !== undefined, flat = x => isText(x) || name(x) === 'svg' || ((INLINE.has(name(x)) || (name(x) === 'button' && /\bterm\b/.test(attr(x, 'class') || ''))) && kids(x).every(flat));
  const letters = x => isText(x) ? LETTER.test(strip(bare(text(x) || ''))) : name(x) !== 'svg' && attr(x, 'translate') !== 'no' && kids(x).some(letters);
  /* Text of one sentence → key. Marked parts become {a}, {b}. */
  const encode = (s, vars) => s.replace(/\uE001\uE000/g, '').replace(/\uE000([^\uE001]*)\uE001|\uE002([^\uE003]*)\uE003/g, (m, keep, term) => { vars.push(keep != null ? keep : look(term)); return `{${NAMES[vars.length - 1]}}`; });
  const get = key => {
    seen?.(key); if (D[key] != null) return [D[key], []]; const nums = [], k = key.replace(NUMBER, n => { nums.push(n); return '#'; }); const t = nums.length ? D[`${k} (${rule(nums[0])})`] ?? D[k] : null; if (t != null) return [t, nums]; miss?.(key, nums.length ? k : null); return null;
  };
  const numbers = (t, nums) => { let i = 0; return t.replace(/#(\d*)/g, (m, n) => nums[n ? n - 1 : i++] ?? m); };
  const plainIn = (t, vars, nums) => fill(numbers(t, nums), c => vars[NAMES.indexOf(c)]);
  /* Puts the finished parts into a sentence. A date such as "31 мая 2027 г." at the end of a sentence brings only one full stop. */
  const fill = (t, value) => t.replace(/\{([a-z])\}/g, (m, c, i) => { let v = value(c); if (v == null) return m; if (v.endsWith('.') && t[i + m.length] === '.') v = v.slice(0, -1); return v; });
  const comma = s => D[', '] ? s.replace(/, /g, D[', ']) : s;
  /* Numbers without words: 8% is "8 %" in German and "%8" in Turkish. In a text from right to left, −3 °C gets marks around it, so that the minus stays in front. */
  const signs = s => { if (D['%']) s = s.replace(/(\d(?:[\d.,\u00a0\u202f]*\d)?)[ \u00a0\u202f]?%/g, (m, n) => D['%'].replace('#', n)); return dir(L.code) === 'rtl' ? s.replace(/(?<![\u2066\d.,−+])(?:[−+]\d[\d.,]*(?:\s?°C)?|\d[\d.,]*\s?°C)/g, m => `\u2066${m}\u2069`) : s; };
  /* A text without elements: attributes, names of disciplines */
  const look = s => { const vars = [], core = one(s.trim()); if (!LETTER.test(bare(core))) return signs(strip(s)); const key = encode(core, vars); if (!LETTER.test(key.replace(/\{[a-z]\}/g, ''))) return comma(key).replace(/\{([a-z])\}/g, (m, c) => vars[NAMES.indexOf(c)]); const out = cut(key).map(sentence); return plainIn(out.some(x => x == null) ? key : out.join(D['·'] ?? ' '), vars, []); };
  const attrs = e => { for (const a of ATTRS) { const v = attr(e, a); if (v) { const t = look(v); if (t !== v) o.setAttr(e, a, t); } } };
  const deep = x => { if (!isText(x)) { attrs(x); if (name(x) !== 'svg') kids(x).forEach(deep); else if (attr(x, 'translate') !== 'no') drawing(x); } };
  /* One sentence: text with elements inside */
  const unit = (el, run) => {
    while (run.length && isText(run[0]) && !(text(run[0]) || '').trim()) run.shift(); while (run.length && isText(run.at(-1)) && !(text(run.at(-1)) || '').trim()) run.pop(); if (!run.length) return;
    const own = run.some(x => isText(x) && LETTER.test(strip(bare(text(x) || '')))), idle = x => isText(x) ? !(text(x) || '').trim() : !letters(x);
    if (own) { while (idle(run[0])) run.shift(); while (idle(run.at(-1))) run.pop(); }
    if (!own) { for (const x of run) if (isText(x)) { const t = text(x) || '', c = signs(strip(D[', '] ? t.replace(/\uE001, (?=\uE000|$)/g, `\uE001${D[', ']}`) : t)); if (c !== t) o.set(x, c); } else if (name(x) !== 'svg' && attr(x, 'translate') !== 'no') unit(x, [...kids(x)]); return; }
    const vars = [], slots = [], code = l => l.map(x => { if (isText(x)) return encode(one(text(x) || '').replace(/</g, '&lt;'), vars); slots.push(x); const n = NAMES[slots.length - 1]; return letters(x) ? `<${n}>${code([...kids(x)])}</${n}>` : `<${n}/>`; }).join('');
    const raw = code(run), key = raw.trim(), before = raw.match(/^\s*/)[0], after = raw.match(/\s*$/)[0];
    if (!LETTER.test(key.replace(/\{[a-z]\}|<\/?[a-z]\/?>/g, ''))) { if (vars.length) put(el, run, comma(raw), vars, slots, []); return; }
    const parts = cut(key), done = parts.map(sentence);
    if (done.some(d => d == null)) { if (vars.length) put(el, run, raw, vars, slots, []); if (key.split(' ').length > 4) o.english?.(el, done.some(Boolean)); return; }
    put(el, run, before + done.join(D['·'] ?? ' ') + after, vars, slots, []);
  };
  const put = (el, run, t, vars, slots, nums) => {
    t = fill(numbers(t, nums), c => vars[NAMES.indexOf(c)]?.replace(/</g, '&lt;')); const plain = s => s.replace(/&lt;/g, '<');
    if (run.length === 1 && isText(run[0])) { if (text(run[0]) !== plain(t)) o.set(run[0], plain(t)); return; }
    let i = 0; const parts = t.split(/(<\/?[a-z]\/?>)/), build = end => { const out = []; while (i < parts.length) { const p = parts[i++], m = p.match(/^<(\/?)([a-z])(\/?)>$/); if (!m) { if (p) out.push(o.make(plain(p))); continue; } if (m[1]) { if (m[2] === end) return out; continue; } const node = slots[NAMES.indexOf(m[2])]; if (!node) continue; if (!m[3]) o.fill(node, build(m[2])); out.push(node); } return out; };
    o.swap(el, run, build(null));
  };
  /* The words in a drawing. Drawings keep their direction, so a text from right to left gets marks around it. */
  const turn = k => { const l = [...kids(k)]; if (dir(L.code) === 'rtl' && l.length && l.every(isText) && /[\u0600-\u06ff]/.test(l.map(text).join('')) && !/^\u2067/.test(text(l[0]))) { o.set(l[0], `\u2067${text(l[0])}`); o.set(l.at(-1), `${text(l.at(-1))}\u2069`); } };
  const drawing = e => { for (const k of kids(e)) if (!isText(k)) { if (/^(text|title|desc)$/i.test(name(k)) && attr(k, 'translate') !== 'no') { unit(k, [...kids(k)]); if (name(k) === 'text') turn(k); } else drawing(k); } };
  /* One sentence with the names that its slots have in the paragraph. An element around the whole sentence is not part of the key. */
  const sentence = p => { const w = /^<([a-z])>((?:(?!<\/\1>).)*)<\/\1>$/.exec(p); if (w) { const t = sentence(w[2]); return t == null ? t : `<${w[1]}>${t}</${w[1]}>`; }
    /* Only elements, for example links with a comma between them: each one is a text of its own */
    if (/<[a-z]>/.test(p) && !LETTER.test(p.replace(/<([a-z])>(?:(?!<\/\1>).)*<\/\1>|<[a-z]\/>|\{[a-z]\}/g, ''))) { let gone; const t = p.replace(/<([a-z])>(\s*)((?:(?!<\/\1>).)*?)(\s*)<\/\1>/g, (m, e, a, inner, z) => { const x = LETTER.test(inner.replace(/<[^>]+>|\{[a-z]\}/g, '')) ? sentence(inner) : inner; if (x == null) gone = true; return `<${e}>${a}${x}${z}</${e}>`; }); return gone ? null : D['.'] ? t.replace(/(<\/[a-z]>)\.$/, `$1${D['.']}`) : t; }
    const x = slot(p); if (!LETTER.test(x.key.replace(/<[^>]+>|\{[a-z]\}/g, ''))) return p; const hit = get(x.key); return hit && numbers(hit[0], hit[1]).replace(/<(\/?)([a-z])(\/?)>|\{([a-z])\}/g, (m, c, e, z, v) => v ? `{${x.va[NAMES.indexOf(v)] ?? v}}` : `<${c}${x.el[NAMES.indexOf(e)] ?? e}${z}>`); };
  const walk = el => {
    const n = name(el); if (n && n !== '#root') attrs(el); if ((SKIP.has(n) && !(n === 'noscript' && kids === mini.kids)) || attr(el, 'translate') === 'no') return; /* The text for readers without JavaScript exists only in the build */ let run = []; const flush = () => { if (run.length) { run.forEach(deep); unit(el, run); } run = []; };
    for (const k of [...kids(el)]) if (flat(k)) run.push(k); else if (!isText(k)) { flush(); walk(k); } flush();
  };
  /* A text without a page, for example for the search: translate('…', dictionary) */
  if (typeof root === 'string') return look(root); walk(root); return root;
}
