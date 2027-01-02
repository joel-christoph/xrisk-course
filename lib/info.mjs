/* Pages with information about the course and about this website. The team can replace the texts of the legal notice, of the page about privacy and of the page about accessibility in the team area. */
import { esc, clean, list } from './html.mjs';
import { keep } from './lang.mjs';
import { dayYear, toDate } from './time.mjs';

const HAGEN = 'https://www.fernuni-hagen.de/service/', a = (u, t) => `<a href="${esc(u)}"${/^https?:/.test(u) ? ' rel="noopener"' : ''}>${t}</a>`;
const day = d => dayYear(toDate(d));
export const row = (title, body, id = '') => `<section class="row"${id ? ` id="${id}"` : ''}><h2>${title}</h2><div class="stack prose">${body}</div></section>`;
const mail = c => `<a class="mail" translate="no" href="mailto:${esc(c.email)}">${esc(c.email)}</a>`;
const page = (title, lead, rows, key) => (db, ctx) => {
  const own = db.course.texts?.[key];
  return { title, description: lead(db), body: `<header class="head"><h1>${title}</h1><div class="stack"><p class="lead">${lead(db)}</p></div></header>${own ? row(title, own.map(p => `<p>${clean(p)}</p>`).join('')) : rows(db, ctx).map(r => row(...r)).join('')}` };
};

export const legal = page('Legal notice', () => 'Who is responsible for this website and which licences apply.', (db, ctx) => { const c = db.course, y = c.syllabus, team = a(`${ctx.root}people/`, 'course team'); return [
  ['Provider', `<p>This website accompanies the course “${esc(c.title)}” (module ${esc(c.module)}) of the Department of East Asian Law at the ${esc(c.university)}. ${c.draft === false ? `The ${team} is responsible for the content.` : `${esc(db.person(c.draftBy).name)} is responsible for the content of this draft until the ${team} has approved it.`}</p><p>${a(`${HAGEN}impressum.shtml`, 'Legal notice of the university')}</p>`],
  ['Contact', `<p>${mail(c)}</p>`],
  ['Official information', `<p>The official information about the module is on the ${a(c.officialPage, 'course page of the university')}. If this website and the official page differ, the official page applies.</p>`],
  ['Licences', `<p>The texts of the syllabus were written by ${list(y.authors.map(n => keep(esc(n.split(', ').reverse().join(' ')))))}. They are published under the licence ${a(y.licence.url, esc(y.licence.name))}.</p><p>Readings, films and websites behind the links belong to their authors and publishers.</p><p>Fonts: Literata and Source Sans 3 (SIL Open Font License). Coastlines: Natural Earth (public domain). Places of organizations: Research Organization Registry (CC0). Institutions of authors: OpenAlex (CC0).</p>`]
]; }, 'legal');

/* A public university cannot use a legitimate interest for its tasks. That basis is only right while one person answers for the draft. */
const TASK = '<p>The legal basis is the task of the university to teach (Article 6(1)(e) GDPR).</p>', basis = c => c.draft === false ? TASK : '<p>The legal basis is the legitimate interest in a website that is safe and available (Article 6(1)(f) GDPR).</p>';
const rights = (db, ctx) => ['Your rights', `<p>The ${a(`${ctx.root}legal-notice/`, 'legal notice')} says who is responsible for this website.</p><p>You can ask which data about you are processed, have them corrected, deleted or restricted and object to their use (Articles 15 to 21 GDPR). Please write to ${mail(db.course)}.</p><p>You can also complain to a data protection authority, for example the one where you live.</p>`];

/* On our own server, other things are true than on the public website: there are accounts, and GitHub is not involved. Each sentence says what the program in server/ does. */
const own = (db, ctx, drive, visit) => { const account = a(`${ctx.root}account/`, 'My account'), n = ctx.server; return [
  ['In short', '<p>You can read the public pages without a name, an account or an email address. The students of the course have an account. The website shows no advertising and does not count or follow its visitors.</p>'],
  ['In your browser', `<p>Your semester, your faculty, your chosen units, your plan for self-study, your progress and your notes are stored in your own browser. Your answers in the exercises and your forecasts are stored there too. The team cannot see them. On the page ${a(`${ctx.root}notes/#backup`, 'My notes')}, you can save these data as a file or delete them.</p><p>Your browser also stores the display settings. They are not part of the file.</p><p>If you sign in, the website sets one cookie. It keeps you signed in for 180 days or until you sign out. For the team, it is 30 days.</p>`],
  ['Your account', `<p>The server stores your name, your email address, your questions, votes and replies, your ParEvo group, the times that you choose for a meeting and your results in the exercises of Units 4, 11, 12 and 13. Other students see the name that you have chosen, your questions, your replies and your group. Only the team sees your email address. From the exercises, others see only the result of the whole group, if it has at least five people.</p><p>If you ask or reply without your name, the server does not store who it was, only the day.</p>`],
  ['Evaluation', '<p>The server notes in one place that you have taken part. It stores your replies in another place, without your name and without the time. The team sees results only when at least five people have taken part.</p>'],
  ['See and delete your data', `<p>On the page ${account}, you can download your data and delete your account at any time. The server deletes the accounts of all students and their data ${n} days after the course. The replies of the evaluation stay, because the server stores them without a name. Backups are deleted after 15 days.</p>`],
  ['The server', `<p>The pages, the lecture videos and the accounts are on the server of this website. Its program writes no names, email addresses or IP addresses into its log. To prevent abuse, it keeps the IP address of a sign-in in its memory for one hour at most.</p>${TASK}${drive}`],
  visit,
  ['Emails and applications', `<p>The server sends the links for the sign-in, reminders, news and replies by email. On the page ${account}, you can switch off everything except the links for the sign-in.</p><p>If you write to ${mail(db.course)}, the university processes your message. ${a(`${HAGEN}datenschutz.shtml`, 'Privacy statement of the university')}</p><p>For the two simulations, the providers need your name and your email address. The pages of the ${a(`${ctx.root}simulations/`, 'simulations')} say which data they store.</p>`],
  rights(db, ctx)
]; };
export const privacy = page('Privacy', () => 'Which data this website uses, where they are stored and how you delete them.', (db, ctx) => { const drive = Object.values(db.lectures).some(l => l.drive) ? '<p>Some lectures are in Google Drive. Your browser contacts Google only after you open such a lecture.</p>' : '', visit = ['Links to other websites', '<p>Zoom, YouTube, publishers and other providers have their own rules. Your browser contacts them only after you follow a link.</p>']; if (ctx.server) return own(db, ctx, drive, visit); return [
  ['In short', '<p>You can use this website without a name, an account or an email address. It sets no cookies, shows no advertising and does not count or follow its visitors.</p>'],
  ['In your browser', `<p>Your semester, your faculty, your chosen units, your plan for self-study, your progress and your notes are stored in your own browser. Your answers in the exercises and your forecasts are stored there too. The team cannot see them. On the page ${a(`${ctx.root}notes/#backup`, 'My notes')}, you can save these data as a file or delete them.</p><p>Your browser also stores the course password and the display settings. They are not part of the file.</p><p>The website needs this storage for functions that you use. Under Section 25(2) of the German act TDDDG, this does not require your consent.</p>`],
  ['The host of the website', `<p>GitHub, Inc. in the United States hosts the pages and the lecture videos. For security reasons, GitHub stores the IP address of every visitor. It decides for how long it keeps the addresses. GitHub complies with the EU-US Data Privacy Framework. ${a('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'Privacy statement of GitHub')}</p>${basis(db.course)}${drive}`],
  visit,
  ['Emails and applications', `<p>If you write to ${mail(db.course)}, the university processes your message. ${a(`${HAGEN}datenschutz.shtml`, 'Privacy statement of the university')}</p><p>For the two simulations, the providers need your name and your email address. The pages of the ${a(`${ctx.root}simulations/`, 'simulations')} say which data they store.</p>`],
  rights(db, ctx)
]; }, 'privacy');

export const accessibility = page('Accessibility', () => 'Everyone should be able to study with this website.', (db, ctx) => [
  ['What you can adjust', '<p>The buttons at the top of the page change the text size and switch between light and dark colours. If your device asks for reduced motion, the drawings and maps do not move.</p>'],
  ['Keyboard and screen reader', '<p>All functions work with the keyboard. Every map has a list with the same content. The exercises tell a screen reader what has changed.</p>'],
  ['Lectures', '<p>All lectures have captions, chapters and a transcript that you can search.</p>'],
  ['Standard and tests', `<p>The standard for this website is WCAG 2.2, level AA (Web Content Accessibility Guidelines). A program tests every page in the engines of Chrome, Firefox and Safari, also with the keyboard and with large text. The last test was on ${day('2027-01-02')}. A program cannot find every barrier, so please tell us about the ones that you meet.</p>`],
  ['Known limits', '<p>The lectures have no audio description of the slides. Many readings are on the websites of publishers; some of these websites are hard to use with a screen reader. Please tell us if you need a text in another format.</p>'],
  ['Report a problem', `<p>Please write to ${mail(db.course)}. ${a(`${HAGEN}erklaerung-barrierefreiheit.shtml`, 'Accessibility statement of the university')}</p>`]
], 'accessibility');
