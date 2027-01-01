/* What search engines and messengers read: title, description, preview picture and structured data (schema.org). Only the build uses this file. */
import { esc, plain, plural } from './html.mjs';
import * as S from './semester.mjs';
import { L, LANGS, tag } from './lang.mjs';

/* Pages that belong to one person or to the team stay out of the search engines for ever */
const OWN = new Set(['today', 'path', 'notes', 'search', 'news', 'board', 'account', 'evaluation', 'emails', 'sample', 'team', 'edit', 'teamGuide', 'printSyllabus', 'missing']);
export const listed = (db, name) => db.course.searchEngines === true && !OWN.has(name);
const cut = (t, n = 158) => { t = plain(t).replace(/\s+/g, ' ').trim(); return t.length <= n ? t : `${t.slice(0, t.lastIndexOf(' ', n - 1) > n / 2 ? t.lastIndexOf(' ', n - 1) : n - 1).replace(/[,.;:]$/, '')} …`; };

/* The preview picture of a page. tools/previews.mjs draws it. */
export const picture = (name, args = {}) => name === 'unit' ? `unit-${String(args.unit).padStart(2, '0')}` : ['library', 'shelf'].includes(name) ? 'library' : ['field', 'origins'].includes(name) ? 'field' : name === 'study' ? 'self-study' : 'home';

export function describe(db, name, args, r) {
  const c = db.course;
  /* Short sentences for the pages in other languages */
  if (L.on && ['home', 'unit'].includes(name)) return name === 'home' ? { title: `${c.title} | ${c.university}`, description: 'Free online course: sixteen disciplines on the dangers for humanity.' } : { title: `Unit ${args.unit}, ${db.unit(args.unit).discipline} | ${c.short}`, description: db.unit(args.unit).question };
  if (name === 'home') return { title: `${c.title} | ${c.university}`, description: `Free online course in English at ${c.university}: sixteen disciplines on the dangers for humanity. Two simulations, ${c.credits} ECTS credits or a certificate.` };
  if (name === 'unit') { const u = db.unit(args.unit), lec = db.lectures[u.number]; return { title: `Unit ${u.number}, ${u.discipline} | ${c.short}`, description: cut(`${u.question.replace(/([^?!.])$/, '$1.')} ${lec ? `Lecture of ${Math.round(lec.seconds / 60)} minutes, introduction` : 'Introduction'}, ${plural(u.required.length, 'reading')}, an interactive exercise and ${plural(u.questions.length, 'question')}. Unit ${u.number} of a free online course.`) }; }
  /* People look for this page with other words than its title */
  if (name === 'study') return { title: `Free self-paced online course | ${c.short}`, description: r.description };
  return { title: `${r.title} | ${c.short}`, description: L.on ? r.description || r.title : cut(r.description || c.idea) };
}

/* ---------- Structured data ---------- */
export function data(db, name, args, r, site) {
  const c = db.course, y = c.syllabus, sem = db.semester, dl = sem.sessions.find(s => s.type === 'deadline'), url = p => site + p, id = `${site}#course`;
  const school = { '@type': 'CollegeOrUniversity', name: c.university, sameAs: 'https://www.fernuni-hagen.de/' }, people = db.team.map(p => ({ '@type': 'Person', name: p.name.replace(/^(Prof\.|Dr) /, ''), affiliation: school }));
  const course = { '@type': 'Course', '@id': id, name: c.title, description: plain(c.idea), url: site, courseCode: c.module, inLanguage: 'en', isAccessibleForFree: true, provider: school, license: y.licence.url, numberOfCredits: { '@type': 'StructuredValue', value: c.credits, unitText: 'ECTS' }, educationalLevel: 'Graduate and undergraduate', about: db.units.map(u => u.discipline),
    syllabusSections: db.units.map(u => ({ '@type': 'Syllabus', name: `Unit ${u.number}, ${u.discipline}`, description: plain(u.question), url: url(`units/${u.number}/`) })),
    offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'EUR', ...(dl ? { availabilityEnds: dl.start } : {}), url: url('apply/') },
    hasCourseInstance: [{ '@type': 'CourseInstance', name: sem.name, courseMode: 'Online', startDate: sem.start, endDate: sem.end, inLanguage: 'en', maximumAttendeeCapacity: c.places, instructor: people },
      { '@type': 'CourseInstance', name: 'Self-study', courseMode: 'Online', inLanguage: LANGS.map(([x]) => tag(x)), isAccessibleForFree: true, url: url('self-study/'), courseSchedule: { '@type': 'Schedule', repeatFrequency: 'Weekly', repeatCount: db.units.length } }] };
  const crumbs = (...l) => ({ '@type': 'BreadcrumbList', itemListElement: [['', c.short], ...l].map(([p, t], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: url(p) })) });
  const G = {
    home: () => [{ '@type': 'WebSite', '@id': `${site}#site`, name: c.title, url: site, inLanguage: 'en', publisher: school, potentialAction: { '@type': 'SearchAction', target: `${url('search/')}?q={q}`, 'query-input': 'required name=q' } }, course],
    unit: () => { const u = db.unit(args.unit); return [{ '@type': 'LearningResource', '@id': url(`units/${u.number}/`), name: plain(u.question), url: url(`units/${u.number}/`), position: u.number, learningResourceType: 'Unit of an online course', about: u.discipline, inLanguage: 'en', isAccessibleForFree: true, license: y.licence.url, author: y.authors.map(a => ({ '@type': 'Person', name: a.split(', ').reverse().join(' ') })), isPartOf: { '@id': id, '@type': 'Course', name: c.title, url: site, description: plain(c.idea), provider: school }, image: url(`previews/${picture('unit', args)}.png`), mentions: u.introduction.join(' ').match(/<strong>.*?<\/strong>/g)?.map(t => plain(t).replace(/[,.;:]$/, '')).slice(0, 12) }, crumbs(['units/', 'Units'], [`units/${u.number}/`, u.discipline])]; },
    units: () => [{ '@type': 'ItemList', name: 'Units of the course', itemListElement: db.units.map(u => ({ '@type': 'ListItem', position: u.number, url: url(`units/${u.number}/`), name: plain(u.question) })) }, crumbs(['units/', 'Units'])],
    glossary: () => [{ '@type': 'DefinedTermSet', name: 'Glossary of global catastrophic and existential risk', url: url('glossary/'), inLanguage: 'en', hasDefinedTerm: db.glossary.map(g => ({ '@type': 'DefinedTerm', name: g.term, description: plain(g.text), url: url(`glossary/#${g.id}`) })) }, crumbs(['glossary/', 'Glossary'])],
    apply: () => [course, crumbs(['apply/', 'How to apply'])],
    study: () => [course, crumbs(['self-study/', r.title])],
    shelf: () => [crumbs(['library/', 'Library'], [`library/${args.shelf}/`, r.title])]
  };
  const graph = G[name]?.() || (r.path && !OWN.has(name) ? [crumbs([r.path, r.title])] : []);
  return graph.length ? { '@context': 'https://schema.org', '@graph': graph } : null;
}
/* All tags for the head of one page */
/* say: translates a text. The build puts the addresses of the page in the other languages at the mark. */
export function head(db, { name, args = {}, r, path, site, say = x => x }) {
  const line = t => say(t).replace(/\u200b/g, ''), d = describe(db, name, args, r), title = d.title.split(' | ').map(line).join(' | '), description = cut(line(d.description)), on = listed(db, name), pic = `${site}previews/${picture(name, args)}.png`, ld = L.on ? null : data(db, name, args, { ...r, path }, site), m = (k, v, a = 'property') => `<meta ${a}="${k}" content="${esc(v)}">`;
  return { title, description, robots: on ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow', tags: name === 'missing' ? '' : `
<link rel="canonical" href="${esc(site + path)}">${on ? '<!--alternate-->' : ''}
${[['og:type', name === 'home' ? 'website' : 'article'], ['og:site_name', db.course.short], ['og:title', title.split(' | ')[0]], ['og:description', description], ['og:url', site + path], ['og:locale', L.locale.split('-u-')[0].replace('-', '_')], ['og:image', pic], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', name === 'unit' ? `Drawing for Unit ${args.unit} and its question` : 'Map of the sixteen units of the course']].filter(([k]) => !L.on || k !== 'og:image:alt').map(([k, v]) => m(k, v)).join('\n')}
${m('twitter:card', 'summary_large_image', 'name')}${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}` };
}
export const sitemap = (site, pages) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${esc(site + p)}</loc></url>`).join('\n')}\n</urlset>\n`;
