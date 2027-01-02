/* The frame of every page: head, header, footer, tabs on the phone */
import { esc, list } from './html.mjs';
import { L, keep, tag, dir } from './lang.mjs';

export const NAV = [['today', 'Today'], ['path', 'My path'], ['units', 'Units'], ['calendar', 'Calendar'], ['questions', 'Questions']];
/* The menu "More" in groups */
export const MORE = [['Study', [['self-study', 'Self-study'], ['library', 'Library'], ['field', 'Map of the field'], ['forecasts', 'Forecasts'], ['simulations', 'Simulations'], ['syllabus', 'Syllabus'], ['glossary', 'Glossary'], ['notes', 'My notes']]], ['Information', [['news', 'News'], ['apply', 'How to apply'], ['about', 'About the course'], ['people', 'Team'], ['careers', 'Funding and careers'], ['help', 'Help']]]];
/* The footer has the same groups, with the pages for the team and the texts that the law asks for */
const FOOT = [['Course', NAV], ...MORE, ['This site', [['legal-notice', 'Legal notice'], ['privacy', 'Privacy'], ['accessibility', 'Accessibility'], ['team', 'Team area']]]];
const I = {
  today: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/><path d="M8 14h4v3H8z" class="fill"/>',
  path: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5.8"/>',
  units: '<circle cx="5" cy="7" r="2.2"/><circle cx="19" cy="5" r="2.2"/><circle cx="12" cy="18" r="2.2"/><path d="M6.3 8.8 10.8 16M17.9 7l-4.7 9M7.2 6.7l9.6-1.4"/>',
  calendar: '<path d="M3 12h18"/><circle cx="6" cy="12" r="2" class="fill"/><circle cx="13" cy="12" r="2" class="fill"/><path d="M6 6v3M13 15v3M19 6v3"/><circle cx="19" cy="12" r="2"/>',
  questions: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  moon: '<path d="M19.6 14.4A8.2 8.2 0 1 1 9.6 4.4a6.6 6.6 0 0 0 10 10z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>'
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${I[n]}</svg>`;
/* Text size and colours: in the line at the top of every page and in the menu */
const SIZE = '<button type="button" data-size="-1" aria-label="Smaller text" title="Smaller text">A</button><button type="button" data-size="1" aria-label="Larger text" title="Larger text">A</button>';
const VIEW = `<div class="view" role="group" aria-label="Display"><button type="button" data-dark aria-pressed="false" title="Dark colours">${icon('moon')}<span>Dark colours</span></button><p>Text size</p>${SIZE}<span class="vh" role="status" data-size-say></span></div>`;
const LOOK = `<div class="look"><fieldset><legend>Colours</legend><div class="seg"><label><input type="radio" name="look" value="auto" checked>Like my device</label><label><input type="radio" name="look" value="light">Light</label><label><input type="radio" name="look" value="dark">Dark</label></div></fieldset><div role="group" aria-labelledby="size-h"><p id="size-h">Text size</p><p class="sizes">${SIZE}<span role="status" data-size-now>100%</span></p></div></div>`;
/* The line at the top of every page. The team switches its first sentence off under "Launch". */
const LINE = c => `<aside class="util${c.draft === false ? ' calm' : ''}" aria-label="Status and display"><div>${c.draft === false ? '' : `<p class="draft">Draft for the course team.</p>${/zh|ja/.test(L.code) ? '' : ' '}`}<p>Official course page: <a href="${esc(c.officialPage)}" translate="no">fernuni-hagen.de</a></p></div>${VIEW}</aside>\n`;
const mark = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M7 9 25 7M7 9l10 16M25 7l-8 18"/><circle cx="7" cy="9" r="3.6"/><circle cx="25" cy="7" r="3.6"/><circle cx="17" cy="25" r="3.6" class="on"/></svg>';

export function page({ root, name, title, description, body, db, build, args = {}, head = '', wide = false, csp = '', server = 0, seo, path = '' }) {
  const c = db.course, a = p => `${root}${p}`, here = p => name === p || (p === 'units' && name === 'unit') || (p === 'self-study' && name === 'study') || (p === 'library' && name === 'shelf') || (p === 'field' && name === 'origins') ? ' aria-current="page"' : '';
  const v = build ? `?v=${build}` : '', /* The page with the news is in the menu as soon as there is news */ more = MORE.map(([g, l]) => [g, l.filter(([p]) => p !== 'news' || db.news.some(x => !x.hidden))]);
  return `<!doctype html>
<html lang="${tag(L.code)}"${L.on ? `${dir(L.code) === 'rtl' ? ' dir="rtl"' : ''} data-lang="${L.code}"` : ''} data-root="${root}" data-page="${name}"${Object.entries(args).map(([k, x]) => ` data-${k}="${esc(x)}"`).join('')}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; manifest-src 'self'; form-action 'self' mailto:; base-uri 'none'; ${csp || "connect-src 'self'; frame-src https://drive.google.com"}">
<title>${esc(seo.title)}</title>
<meta name="description" content="${esc(seo.description)}">
<meta name="robots" content="${seo.robots}">${seo.tags}
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">${server ? `\n<meta name="xr-server" content="${server}">` : ''}
<link rel="icon" href="${a('assets/icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${a('assets/icon-180.png')}">
<link rel="manifest" href="${a('site.webmanifest')}">
${['display', 'ui', 'text'].map(f => `<link rel="preload" href="${a(`assets/fonts/${f}.woff2`)}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="stylesheet" href="${a('assets/css/site.css')}${v}">${L.on ? `\n<link rel="stylesheet" href="${a('assets/css/lang.css')}${v}">` : ''}
<script src="${a('assets/js/theme.js')}${v}"></script>
<script type="module" src="${a('assets/js/main.mjs')}${v}"></script>${head}
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
${LINE(c)}<header class="top">
<a class="brand" href="${a('')}">${mark}<span>Global Catastrophic <br>and Existential Risk</span></a>
<nav class="nav" aria-label="Main">${NAV.map(([p, t]) => `<a href="${a(`${p}/`)}"${here(p)}>${t}</a>`).join('')}</nav>
<a class="tool" href="${a('search/')}"${here('search')}>${icon('search')}<span>Search</span></a>
<!--languages-->
<details class="more"><summary>${icon('menu')}${icon('close')}<span>More</span></summary><div class="sheet"><nav class="sheet-n" aria-label="More pages"><div class="sheet-m"><p id="more-m">Course</p><ul aria-labelledby="more-m">${NAV.map(([p, t]) => `<li><a href="${a(`${p}/`)}"${here(p)}>${t}</a></li>`).join('')}</ul></div>${more.map(([g, l], i) => `<div><p id="more-${i}">${g}</p><ul aria-labelledby="more-${i}">${l.map(([p, t]) => `<li><a href="${a(`${p}/`)}"${here(p)}>${t}</a></li>`).join('')}${g === 'Information' ? `<li><a href="mailto:${esc(c.email)}" translate="no">${esc(c.email).replace(/@(.*)/, '@<wbr><span class="nb">$1</span>')}</a></li>` : ''}</ul></div>`).join('')}</nav>${LOOK}</div></details>
</header>
${L.on ? `<aside class="note-t" aria-label="Language"><p>Automatic translation. <a href="${root}${path}" hreflang="en">The English text applies.</a></p></aside>\n` : ''}<div id="bar" hidden></div>
<main id="main" tabindex="-1"${wide ? ' class="wide"' : ''}>
${body}
</main>
<footer class="foot night"><div class="foot-g">
<div><p><strong>${esc(c.title)}</strong></p><p>Module ${esc(c.module)}, ${esc(c.university)}</p><p><a href="mailto:${esc(c.email)}" translate="no">${esc(c.email)}</a></p><p><a href="${esc(c.officialPage)}">Official course page</a></p>${L.on ? `<p><a href="mailto:${esc(c.email)}?subject=${encodeURIComponent(`Translation (${L.code}), page ${path || 'home'}`)}">Report a mistake in the translation</a></p>` : ''}</div>
${[FOOT[0], ...more, FOOT.at(-1)].map(([g, l]) => `<nav aria-label="${g}"><h2>${g}</h2><ul>${l.map(([p, t]) => `<li><a href="${a(p ? `${p}/` : '')}">${t}</a></li>`).join('')}</ul></nav>`).join('\n')}</div>
<p class="licence">Texts of the syllabus: ${list(c.syllabus.authors.map(a => keep(esc(a.split(', ')[0]))))}, <a href="${esc(c.syllabus.licence.url)}">${esc(c.syllabus.licence.name)}</a>.</p>
</footer>
<nav class="tabs" aria-label="Quick access">${NAV.map(([p, t]) => `<a href="${a(`${p}/`)}"${here(p)}>${icon(p)}<span>${t}</span></a>`).join('')}</nav>
</body>
</html>
`;
}
