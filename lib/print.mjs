/* The syllabus on one page. On the screen it is a long page with the contents at the top. On paper it is a document with a cover, running heads and page numbers. tools/pdf.mjs makes the PDF file from it and fills in the numbers of the pages. */
import { esc, plain } from './html.mjs';
import { book } from './syllabus.mjs';
import { coverMap } from './map.mjs';
import { plate } from './plates.mjs';

const BLOCK = {
  p: ([, h]) => `<p>${h}</p>`, h: ([, h]) => `<h4>${h}</h4>`,
  ol: ([, l]) => `<ol class="bk-ol">${l.map(x => `<li>${x}</li>`).join('')}</ol>`, ul: ([, l]) => `<ul class="bk-ul">${l.map(x => `<li>${x}</li>`).join('')}</ul>`,
  refs: ([, l, n]) => `<${n ? 'ol' : 'ul'} class="bk-refs">${l.map(x => `<li>${x}</li>`).join('')}</${n ? 'ol' : 'ul'}>`,
  table: ([, head, rows]) => `<table><thead><tr>${head.map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(t => `<td>${t}</td>`).join('')}</tr>`).join('')}</tbody></table>`
};
const running = s => plain(s.label || s.title).replace(/["\\]/g, '');
export function printSyllabus(db, ctx) {
  const b = book(db), y = db.course.syllabus, units = b.sections.filter(s => s.unit), item = s => `<li${s.unit ? ' class="is-u"' : ''}><a href="#${s.id}">${s.unit ? `<span class="bk-no">${s.unit}</span><span><b>${s.label.replace(/^Unit \d+, /, '')}</b><span class="bk-q">${s.title}</span></span>` : `<span class="bk-no"></span><b>${s.title}</b>`}<span class="bk-pg" data-page="${s.id}"></span></a></li>`;
  const i = b.sections.indexOf(units[0]), before = b.sections.slice(0, i), after = b.sections.slice(i + units.length);
  /* On paper, each section has its own name at the top of the page */
  const heads = `<style>@page{@bottom-left{content:"${b.foot}"}}${b.sections.map(s => `@page ${s.id}{@top-right{content:"${running(s)}"}}#${s.id}{page:${s.id}}`).join('')}</style>`;
  return { title: 'Syllabus on one page', wide: true, head: `\n<link rel="stylesheet" href="${ctx.root}assets/css/book.css">`, body: `${heads}<article class="bk">
<header class="bk-cover night"><div class="bk-art">${coverMap(db)}</div><div class="bk-ti"><p class="bk-place">${b.place}</p><h1>${esc(b.title)}</h1><p class="bk-sub">${b.sub}</p><dl><div><dt>${b.version}</dt><dd>${b.day}</dd></div><div><dt>Authors</dt><dd>${b.authors.map(esc).join('<br>')}</dd></div><div><dt>Licence</dt><dd><a href="${esc(y.licence.url)}">${esc(y.licence.name)}</a></dd></div></dl><p class="acts noprint"><a class="btn" href="${ctx.root}syllabus/syllabus.pdf">PDF</a><a class="btn line" href="${ctx.root}syllabus/syllabus.docx">Word</a></p></div></header>
<nav class="bk-toc" aria-labelledby="contents"><h2 id="contents">Contents</h2><ol>${[...before, ...units, ...after].map(item).join('')}</ol></nav>
${b.sections.map(s => `<section class="bk-s${s.unit ? ' bk-unit' : ''}" id="${s.id}" aria-labelledby="h-${s.id}"><header>${s.unit ? plate(s.unit, { cls: 'disc' }) : ''}<div>${s.label ? `<p class="eyebrow">${s.label}</p>` : ''}<h2 id="h-${s.id}">${s.label ? `<span class="vh">${s.label}: </span>` : ''}${s.title}</h2>${s.by ? `<p class="bk-by">${s.by}</p>` : ''}</div></header>
${s.parts.map(p => `<div class="bk-part${p.whole ? ' whole' : ''}"><div class="bk-side"><h3>${p.title}</h3>${p.note ? `<p>${p.note}</p>` : ''}</div><div class="bk-b">${p.blocks.map(x => BLOCK[x[0]](x)).join('')}</div></div>`).join('\n')}</section>`).join('\n')}</article>` };
}
