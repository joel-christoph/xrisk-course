# Course website: Global Catastrophic and Existential Risk to Humanity

Learning website for module 55319 of FernUniversität in Hagen.

The site is a draft. The line at the top of every page says so. The single parts have no labels. The team approves them in the team area, where the readiness list (`lib/ready.mjs`) shows the open points. Until the launch, the files of the syllabus call the new version a draft. Under “Launch”, the team takes the word “draft” out of the line and out of these files. A rule or a promise without a source stays off the public pages. The weights of the simulations and the text about the recording come from the slides of the introductory session on 17 October 2026.

- `data/`: all texts, dates and links. Each fact exists once. The pages, the calendar feed and the syllabus files read it from here.
- `lib/`: page templates and date logic. They run in the build and in the browser.
- `assets/`: style sheet, fonts, browser code. `widgets/`: one interactive element per unit. The note at the end of each element says where a number comes from, or that it is an example.
- `build.mjs`: builds the site into `dist/`. Run `node build.mjs` with Node 20 or newer. The addresses of the style sheets and programs get a version, because browsers keep files for ten minutes. A reader never gets old and new programs together during an update.
- `.github/workflows/site.yml`: builds and publishes the site after every change. In the settings of the repository under “Pages”, the source is “GitHub Actions”, the custom domain is `risktohumanity.org` and “Enforce HTTPS” is on. The pages, the calendar, the syllabus and the files for Moodle take their address from there. Without these settings, they take it from `address` in `data/course.json`.
- `lib/syllabus.mjs`: the syllabus as one list of sections. `lib/print.mjs` and `assets/css/book.css` turn it into the page `syllabus/print/`, `tools/pdf.mjs` into the PDF file, `lib/syllabus-docx.mjs` and `lib/docx.mjs` into the Word file. The version and the date are in `data/course.json`. `data/syllabus-pages.json` has the page numbers for the contents of the Word file. After a change of the text, the contents show no numbers until this file is new.
- `assets/img/word/`: the drawings of the units as pictures for the Word file. After a change in `lib/plates.mjs`, take new pictures of the drawings on the page `syllabus/print/` (three times the size, transparent background). `cover.png` is the dark part of the printed cover of the same page. It needs a new picture after a change in `lib/map.mjs`.
- `lib/semester.mjs` and `assets/js/data.mjs`: two courses can overlap. The semester that a reader chooses on the page Today or in the calendar counts for all pages until that course is over (`choose`). The home page and the page How to apply always show the next course. A session with the type `reflection` is the due date of the reflection about a simulation. It is one moment (`isDue`), its note says how long the text has to be, and Today shows it from the first day of the simulation.
- `lib/ics.mjs`: the calendar files. A deadline with an hour is an entry of 15 minutes before this hour, a deadline without an hour is a whole day.
- `lib/study.mjs`: the page `self-study/` for readers without a place in the course. `ROUTES` has the units of each route. `assets/js/study.mjs` draws the plan again after each choice and makes the calendar file. The open courses on the page are the shelf “Courses” of the library. A course with Unit 2 is in the group on global risks as a whole.
- `lib/recall.mjs` and `assets/js/recall.mjs`: cards for practising the key terms, in each unit and in the glossary. The terms and definitions come from the finished page.
- `lib/moodle.mjs`: the course as a native Moodle backup (`docs/xrisk-course.mbz`, tested with Moodle 4.5) and as an IMS Common Cartridge 1.1 for other platforms (`docs/xrisk-course.imscc`).
- `data/forecasts.json`: the numbers of the page Forecasts with their sources. `guess` has the forecasts to guess, `past` shows what became of earlier ones, `own` has the events of the year on which readers write down their own number. Each January, `own` needs new events and the heading in `lib/forecasts.mjs` the new year.
- `data/i18n/`: one file for each language with the English sentences and their translations. `lib/i18n.mjs` makes the pages from the English ones. A sentence without a translation stays English. If an English sentence changes, its translations need the new key. `GAPS=gaps.json node build.mjs` writes a list of the missing ones. `data/translations.json` has the corrections of the team. They come first. `data/i18n/README.md` has the rules for translations and the form of address in each language. A new language needs its file, a line in `LANGS` in `lib/lang.mjs` (in the order of the names) and, if its words are long, the widths of the header in `lang.css`. `lib/calendar.mjs` has the calendar words for Irish and Maltese, which many browsers do not know.
- `tests/links.mjs`: checks all links inside the site and the readings that the interactive elements cite. `tests/browsers.mjs`: opens every English page and four pages of each other language in Chromium, Firefox and WebKit at three widths and checks accessibility (`ALL=yes`: all pages). `.github/workflows/check.yml` runs it on GitHub. `tests/days.mjs`: the pages Today, My path and Calendar on every day of a year, for every faculty, and the deadlines in the calendar files. Run it after a change of the semester dates. `tests/languages.mjs de`: opens all pages in one language, uses their buttons and fields and lists every text that is still English.
- `server/`: the version for one Linux server with accounts, shared questions, emails and an evaluation. The page `sample/` shows these functions with invented people, without a server.

The texts of the syllabus are by Weitzdörfer, Jehn, Christoph, Jawinski and Beard (CC BY 4.0, https://doi.org/10.5281/zenodo.23165498). The fonts Literata and Source Sans 3 have the SIL Open Font License (see `assets/fonts/`). The files `ui.woff2`, `ui-cyr.woff2`, `ui-el.woff2` and `ui-vi.woff2` are smaller versions of Source Sans 3 with a new name, as the licence asks.

## Design

The site is an atlas of sixteen disciplines. Keep these rules when you change a page:

- One strong element: the first screen (`.stage`) with the course map, the drawing of a unit, a map or a picture. It has the colours that the reader has chosen: pale blue with dark lines, or dark with light lines. Dark in both: the lecture, the part “Open to everyone” on the home page and the footer (`.night`). Everything else is calm text on white.
- `lib/plates.mjs` draws one round plate for each unit from the numbers of that unit. A caption says what it shows and which reading the numbers come from. The small version in lists has the class `disc`.
- On the course map, the names keep clear of the lines. `NAMES` and `PNAMES` in `lib/map.mjs` say on which side of its circle each name stands, on wide screens and on phones. Where this is not possible, the line stops at the name (class `cut`).
- One left edge for header, content and footer (`--edge`). A page starts with `.head`, its sections use `.row`: title on the left, text on the right. Text has at most 40 rem per line.
- Colours come from the lecture slides: dark red for titles and actions, navy for text, light blue and pale red for areas. No grey text, no gradients, no shadows on boxes, no icons as decoration, no emoji.
- Literata for text and titles, Source Sans for labels, buttons and dates. All sizes are in rem because readers can choose larger text.
- An interactive element asks first and explains then. `cards` in `widgets/kit.mjs` shows one card after the other and remembers where the student stopped.
- Motion only shows what a click has changed. The lines of the map appear once in each visit. `prefers-reduced-motion` switches all motion off.
- On paper, all pages are dark on white. The rules are at the end of `site.css`: the colours of the drawings (`--c0` to `--c6`) change there too. The syllabus has its own rules in `book.css`.
- The line at the top has the buttons for dark colours and text size, the header has the languages. The header takes a shorter form when it has too little space. The widths for these steps are in `site.css` (English) and `lang.css` (each other language). Measure them again after a change of the navigation.
- The most useful thing comes first. The large card on the page Today shows the next date: the last day to apply, then the start of the course, then a session. On a phone, the first screen of the home page shows its three buttons, and the further readings of a unit open theme by theme (`fold` in `assets/js/main.mjs`). The search starts with ten results.
- Every page must work at a width of 320 pixels, with text at 160 percent, in dark colours, with the keyboard alone and in print.

## Team area

The page `team/` is for the course team. It opens with the team password. Each change is a draft in the browser first. "Publish" turns all drafts into one commit through the GitHub API, and the site builds itself again. The commit records which team member made the change. The access key for GitHub is in the repository only in encrypted form (`data/locked/keys.json`). It works for this repository alone.

- `assets/js/team.mjs`, `edit.mjs`: forms and the page editor. `drafts.mjs`: changes that are not published yet. Its function `entries` turns the changed files into what a lecturer has changed: one entry for each session, unit or video, and each entry has its own undo. `keep.mjs`: typed text that is not saved yet. `github.mjs`: publishing, versions, merging of two changes.
- `assets/js/lists.mjs`: forms for the library, the map of the field, the careers page and the profiles. `languages.mjs`: corrections of the translations and the texts without a translation.
- `.github/workflows/lecture.yml` and `tools/lecture.mjs`: change a video from Google Drive into the encrypted player. If `tools/brand/intro.mp4` and `tools/brand/music.mp3` exist, they go in front of the lecture.
- `.github/workflows/links.yml` and `tools/check-links.mjs`: check all links every Monday.
- `tools/pdf.mjs`: PDF files with Google Chrome. The Word file comes from `lib/syllabus-docx.mjs`.

## Encryption

Videos are HLS streams with AES-128. Their keys, the transcripts and the links to live sessions are encrypted with the course key (AES-GCM, Web Crypto). The course password and the team password only wrap this key (PBKDF2 with one million rounds). See `lib/crypto.mjs`.
