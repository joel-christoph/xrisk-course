/* The syllabus as a Word file, from the same list of sections as the page for printing. "load" reads a file of the site: from the disk in the build, over the network in the browser. */
import { Doc } from './docx.mjs';
import { book } from './syllabus.mjs';
import { esc, plain } from './html.mjs';

const FONTS = { Literata: { Regular: 'literata', Bold: 'literata-bold', Italic: 'literata-italic', BoldItalic: 'literata-bold-italic' }, 'Literata 72pt': { Regular: 'literata-72pt' }, 'Source Sans 3': { Regular: 'source-sans-3', Bold: 'source-sans-3-bold', Italic: 'source-sans-3-italic' } };
/* The numbers of the pages in the contents are only right for one text. Its fingerprint is in the file with the numbers. The part "About this syllabus" always has one page, so its text does not count. */
export const print = b => { let h = 5381; for (const c of JSON.stringify(b.sections.filter(s => s.id !== 'about'))) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
export async function syllabusDocx(db, load, pages = null) {
  const b = book(db), y = db.course.syllabus, fonts = {}, right = pages?.print === print(b) ? pages.at : {}, art = n => load(`assets/img/word/${n}.png`), nr = n => String(n).padStart(2, '0');
  for (const [f, sorts] of Object.entries(FONTS)) { fonts[f] = {}; for (const [s, n] of Object.entries(sorts)) fonts[f][s] = await load(`assets/fonts/word/${n}.ttf`); }
  const d = new Doc({ title: b.title, author: b.authors.join('; '), subject: plain(`Course syllabus, ${b.version.toLowerCase()} of ${b.day}. ${b.place}.`), keywords: 'global catastrophic risk; existential risk; syllabus; reading list', fonts }); d.footer = b.foot; d.name = `${b.title}: Course Syllabus`;
  d.raw(`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${d.picture(await art('cover'), 210, 163.2, `Map of the ${db.units.length} units of the course and the links between them`)}</w:p>`)
    .p(b.place, 'CoverLine').p(esc(b.title), 'Title').p(b.sub, 'Subtitle').raw('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="1500" w:lineRule="exact"/></w:pPr></w:p>')
    .columns([[`<strong>${b.version}</strong>`, b.day], ['<strong>Authors</strong>', ...b.authors.map(esc)], ['<strong>Licence</strong>', `<a href="${esc(y.licence.url)}">${esc(y.licence.name)}</a>`]], [2600, 4400, 2600], 1134).end();
  d.p('Contents', 'TOCHeading').contents(b.sections.map(s => ({ id: s.id, label: s.label, title: s.title, page: right[s.id] }))).end('Contents');
  for (const [i, s] of b.sections.entries()) {
    d.h(1, s.title, { label: s.label, id: s.id, art: s.unit ? d.picture(await art(`unit-${nr(s.unit)}`), 26, 26, `Drawing for ${plain(s.label)}`, true) : '' }); if (s.by) d.p(s.by, 'ByLine');
    for (const p of s.parts) {
      d.h(2, p.title); if (p.note) d.p(p.note, 'Note');
      for (const [k, v, w] of p.blocks) k === 'p' ? d.p(v) : k === 'h' ? d.h(3, v) : k === 'refs' ? w ? d.list(v, true, 'ReferenceNumber') : v.forEach(x => d.p(x, 'Reference')) : k === 'table' ? d.table(v, w, [4900, 3600]) : d.list(v, k === 'ol');
    }
    d.end(plain(s.label || s.title), i === b.sections.length - 1);
  }
  return d.file();
}
