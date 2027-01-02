/* The guide for the course team. The team area and the document docs/team-guide use the same text. */
import { LANGS } from './lang.mjs';
const GUIDE = [
  ['Sign in', 'Open “Team area” at the bottom of the website. Choose your name and enter the team password (six words). A dark line at the top of every page now shows that you are signed in. Its button leads to the form for the page.'],
  ['Change a date', 'On the page “Overview”, choose the session and press “Change this date”. Enter the new date and press “Save”. The page “Today”, the timeline, the calendar feed, the deadlines and the syllabus all use this one date. The due dates of the two reflections are in the same list. Their form also asks how long the text has to be.'],
  ['Change a text', 'On the page “Overview”, choose the unit and press “Change a text”. Click into a text and write. The site saves by itself, and “Undo” takes back the last step. To change the order, drag an entry or use its arrows. The simulations, the application rules and the list of the team are under “Syllabus”.'],
  ['Add a reading', 'Choose the unit and press “Add a reading”. Paste the DOI or the title and press “Find the reference”. Say how students get the text, then press “Add to the list”.'],
  ['Put a video online', 'Put the MP4 file into Google Drive. Click “Share”, choose “Anyone with the link” and copy the link. In the team area, choose the unit, press “Add a video” and paste the link. The video is online a few minutes after you publish. About 30 minutes later, our own player takes its place.'],
  ['Reply to a question', 'Students send their questions by email. If a reply helps everyone, choose “Questions” and publish it without the name of the student.'],
  ['Add a source, an organization or a job', 'Choose “Library, map, careers” and open a list. Each list has a form for new entries. Open the website of an entry, compare it with our text and tick “Approved”. Your own profile on the team page is there too. The courses of the library also stand on the page “Self-study”.'],
  ['Correct a translation', `A program has translated the pages into ${LANGS.length - 1} languages. Choose “Languages” and type some words from the page. A new English text stays English on these pages until somebody translates it there.`],
  ['Publish', 'A change stays in your browser until you publish it. Press “Review and publish” and compare the old and the new version. You can undo each change on its own. The red button publishes the others. The site needs two minutes.'],
  ['Go back to an earlier version', 'Choose “Changes” and scroll to “Earlier versions”. Press “Compare”, then “Restore this version”, then publish.'],
  ['Start a new semester', 'Choose “New semester” and enter the first and the last day. Confirm the suggested dates one by one. Make a new course password under “Set-up”. The list on the page “Overview” shows what is still missing. If two courses overlap, students of the older one choose it on the page “Today”.'],
  ['See the student view', 'Press “View as student” in the dark line. The same line brings you back.'],
  ['If something goes wrong', 'You cannot damage anything for good, because every earlier version stays available. If the site does not change after ten minutes, write to Joel.']
];
/* On our own server, some steps are different. An entry without a place in the list above follows after "Reply to a question". */
const SERVER = {
  'Sign in': 'Open “Team area” at the bottom of the website and press “Sign in”. Enter your email address and open the link in the email. With a passkey (page “My account”), you need no email the next time. The button in the dark line at the top of each page leads to its form.',
  'Put a video online': 'Choose the unit, press “Add a video” and choose the file on your computer. The website makes the captions, encrypts the lecture and puts it online.',
  'Reply to a question': 'Choose “Questions”. Everyone in the course sees your reply. The person who asked with a name also receives it by email.',
  'Invite the students': 'Choose “Participants” and paste the email addresses. Each person receives a link for the first sign-in.',
  'Publish': 'A change stays in your browser until you publish it. Press “Review and publish” and compare the old and the new version. You can undo each change on its own. The red button publishes the others at once.',
  'Start a new semester': 'Choose “New semester” and enter the first and the last day. Confirm the suggested dates one by one. Then invite the new students. The list on the page “Overview” shows what is still missing. If two courses overlap, students of the older one choose it on the page “Today”.',
  'If something goes wrong': 'You cannot damage anything for good, because every earlier version stays available. If the website does not work, write to its administrator.'
};
export const guide = server => !server ? GUIDE : GUIDE.flatMap(([t, p]) => [[t, SERVER[t] || p], ...(t === 'Reply to a question' ? [['Invite the students', SERVER['Invite the students']]] : [])]);
