# Server version

The public website runs on GitHub Pages without a server. This folder contains the version for one Linux server. It uses the same pages and data files and adds:

- accounts: invitation and sign-in link by email, passkeys for the team
- questions with votes and replies, open board, ParEvo groups, votes on the time of a meeting
- results of the whole group in the interactive elements
- emails: invitation, reminder one day before each session, news, replies
- anonymous evaluation: one table stores who has taken part, another one stores the replies, without a link between them. The backups do not contain the first table, because the copies of two days could otherwise show whose replies are new.
- upload of videos that continues after an interruption, then conversion, captions and encryption
- deletion of all student data 90 days after the course, backup every night
- two courses side by side: when the next semester begins, each course sees only its own questions and groups, and only the data of the last one goes away

## Install it with one command

The server needs Linux (for example Red Hat Enterprise Linux 9 or 10) with 4 processor cores, 8 GB memory and 60 GB disk. It needs no graphics card.

Before you start:

1. The address of the website leads to the server (entry in the DNS).
2. The ports 80 and 443 are open from the internet.
3. You have the name of the mail server, if necessary with a user name and a password.
4. You have the course key. The team area of the public website shows it under "Set-up", step 2.

```
git clone https://github.com/joel-christoph/xrisk-course && cd xrisk-course && sudo ./server/install.sh
```

If the command `git` is missing, install it first: `sudo dnf install git`. The script installs Podman if it is missing (it also works with Docker), asks for the settings one by one, builds the image and starts the website. At the end, it tests the course key, the mail server and the address, and says what is still missing.

The certificate comes from Let's Encrypt. To use a certificate of the university, save it as `server/certs/site.crt` and `server/certs/site.key` and start the script again.

## First steps

1. Open `https://your-address/account/`, enter your email address and open the link in the email.
2. Add a passkey on the page "My account".
3. Go to the team area, choose "Participants" and invite the students.

## Later

| What you want | Command |
|---|---|
| Update the website. This also brings security updates for Node.js, Chromium, FFmpeg and Caddy. | `git pull && sudo ./server/install.sh` |
| Change the settings, for example when somebody joins or leaves the team | `sudo ./server/install.sh settings` |
| Test the settings | `sudo ./server/install.sh check` |
| Sign in although no email arrives | `sudo ./server/install.sh link florian@example.org` |
| Bring back the backup of a day | `sudo ./server/install.sh restore 2027-05-01` |

An update keeps what the team has written on the server. New lists, translations and lectures of the public website are added. Start the update once a month, because of the security updates.

Whoever leaves the team loses the access as soon as the setting changes, with every open session and every passkey. The replies of this person to the students stay, without the name.

## Settings (`server/.env`)

The script writes this file. You can add the last three lines yourself. Then start the script again.

| Setting | Meaning |
|---|---|
| `SITE_HOST`, `SITE_URL` | Address without and with `https://` |
| `SMTP_URL` | Mail server, for example `smtp://user:password@mail.example.org:587`. Special characters in the password need the form `%40`. The script does this by itself. |
| `MAIL_FROM` | Sender of the emails |
| `TEAM` | Members of the team: `email=id`, separated by commas. The ids are in `data/team.json`. |
| `COURSE_KEY` | Opens the lectures |
| `DELETE_AFTER_DAYS` | Days after the course until all student data goes away. Default: 90 |
| `MAX_UPLOAD_GB` | Largest video. Default: 6 |
| `WHISPER_THREADS` | Processor cores for captions. Default: 4 |

For an installation without questions, give the first five settings as variables: `sudo SITE_HOST=… SMTP_URL=… MAIL_FROM=… TEAM=… COURSE_KEY=… ./server/install.sh`

## Where the data is

Everything is in one volume (`xrisk-data`): `course.sqlite` (accounts, questions, votes), `site/` (Git repository with all texts and videos), `public/` (finished pages), `backup/` (one copy of the database and of the repository for each of the last 15 days).

Copy the folder `backup/` to another machine every night, for example with the backup system of the university.

After `restore`, the accounts, questions and votes are those of the chosen day. Newer texts and videos stay, unless they are lost. What was there before moves into the folder `backup/before-…`.

To move to a new server, install the website there, copy the files of `backup/` into the same folder on the new server (`sudo podman volume inspect xrisk-data` shows where it is) and start `restore`.

## Look at the log, stop, remove

```
sudo podman logs -f xrisk-app
sudo systemctl stop xrisk-app xrisk-caddy
sudo podman volume rm xrisk-data xrisk-caddy     # deletes all data
```

With Docker, write `docker` in the place of `podman`, and `docker compose -f server/compose.yml stop` in the place of `systemctl stop`. The volumes have the names `xrisk_data` and `xrisk_caddy` there.

The log contains no names, email addresses or IP addresses of students.

## Test

`cd server && npm ci && npm test` starts the server in an empty folder and plays two courses with invented people (76 checks, four minutes, needs FFmpeg).

`.github/workflows/server-test.yml` installs the server on new virtual machines with AlmaLinux 9 and AlmaLinux 10, two free systems that are compatible with Red Hat Enterprise Linux 9 and 10. SELinux and the firewall are on. The test then restarts the machine, reloads the firewall, installs an update, brings back a backup and plays the course again. Start it on GitHub under Actions, "Test the server version", "Run workflow". The page of the run shows the report.

## Parts

Node.js with its built-in SQLite (`app/`), FFmpeg, [whisper.cpp](https://github.com/ggml-org/whisper.cpp) for captions, Chromium for the PDF files, [Caddy](https://caddyserver.com) for HTTPS. Uploads follow the protocol [tus 1.0.0](https://tus.io/protocols/resumable-upload). Two packages from npm: `nodemailer` and `@simplewebauthn/server`.
