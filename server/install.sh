#!/usr/bin/env bash
# Installs, updates and looks after the server version. It works with Podman (Red Hat Enterprise Linux) and with Docker.
#   sudo ./server/install.sh                      the first time: installs the website. Later, after "git pull": updates it. All data stays.
#   sudo ./server/install.sh settings             asks for the settings again and starts the website with them
#   sudo ./server/install.sh check                tests the course key, the team, the mail server and the certificate
#   sudo ./server/install.sh link a@example.org   makes a link for the sign-in of a member of the team, if no email arrives
#   sudo ./server/install.sh restore 2027-05-01   brings back the backup of a day
set -euo pipefail
cd "$(dirname "$0")"; DIR=$PWD; JOB=${1:-install}; IMAGE=localhost/xrisk-course:latest
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }
case $JOB in install|settings|check|link|restore) ;; *) sed -n '2,7s/^# \{0,1\}//p' "$(basename "$0")"; exit 1 ;; esac
[ "$(id -u)" = 0 ] || stop "Please start this script with sudo."

# ---------- Podman or Docker ----------
# With systemd, Podman needs its part "Quadlet". It exists from version 4.4 on.
systemd() { [ -d /run/systemd/system ]; }
podman_fits() { command -v podman > /dev/null && { ! systemd || [ -e /usr/lib/systemd/system-generators/podman-system-generator ]; }; }
if ! podman_fits && ! command -v docker > /dev/null && ! command -v podman > /dev/null && command -v dnf > /dev/null; then say "Installing Podman"; dnf install -y -q podman; fi
if podman_fits; then TOOL=podman; elif command -v docker > /dev/null; then TOOL=docker; else stop "Please install Podman (version 4.4 or newer) or Docker. Then start this script again."; fi

# ---------- Settings ----------
# The value of a setting in the present file .env
old() { if [ -f .env ]; then sed -n "s/^$1=//p" .env | tail -1; fi; }
# Asks for one setting: name, question, suggestion, form of a right answer, help after a wrong one. A value from the environment counts as the answer.
ask() {
  local a=${!1-} given=${!1+yes}
  while :; do
    if [ -z "$given" ]; then read -r -p "$2${3:+ [$3]}: " a || stop "The questions need a terminal. Without one, give the settings as variables, see server/README.md."; a=${a:-${3-}}; fi
    a=$(sed 's/^[[:space:]]*//;s/[[:space:]]*$//' <<< "$a"); if [[ $a =~ ${4:-.} ]]; then break; fi
    [ -z "$given" ] || stop "$1: ${5:-This setting is necessary.}"; echo "  ${5:-This setting is necessary.}"
  done; printf -v "$1" '%s' "$a"
}
# A password can contain characters that have a meaning in an address, for example @ or #. They need another form there.
encode() { local LC_ALL=C s=$1 o='' c n i; for ((i = 0; i < ${#s}; i++)); do c=${s:i:1}; case $c in [a-zA-Z0-9._~-]) o+=$c ;; *) printf -v n '%d' "'$c"; printf -v c '%%%02X' $((n & 255)); o+=$c ;; esac; done; printf '%s' "$o"; }
decode() { printf '%b' "${1//%/\\x}"; }
# Name and id of each member of the team, from the website if it runs, otherwise from this folder
people() { { $TOOL exec xrisk-app cat /data/site/data/team.json 2> /dev/null || cat ../data/team.json; } | sed -n 's/^    "\(id\|name\)": "\(.*\)",\{0,1\}$/\2/p' | paste - -; }
mail_server() {
  local url rest host='' user='' new_user pass='' port MAIL_SERVER
  url=$(old SMTP_URL); rest=${url#*://}; if [ -n "$url" ]; then host=${rest##*@}; host=${host%%[/?]*}; if [[ $rest == *@* ]]; then user=$(decode "${rest%%:*}"); fi; fi
  ask MAIL_SERVER "Mail server with its port, for example mail.fernuni-hagen.de:587" "$host" '^[A-Za-z0-9.-]+(:[0-9]+)?$' "Please enter only the name and the port, for example mail.fernuni-hagen.de:587"
  if [ -n "$user" ]; then read -r -p "User name for the mail server [$user] (a minus sign if it needs none): " new_user; else read -r -p "User name for the mail server (leave empty if it needs none): " new_user; fi; new_user=${new_user:-$user}; if [ "$new_user" = - ]; then new_user=''; fi
  if [ -n "$new_user" ]; then read -r -s -p "Password for the mail server${user:+ (leave empty to keep the present one)}: " pass; echo; fi
  if [ -n "$url" ] && [ "$MAIL_SERVER" = "$host" ] && [ "$new_user" = "$user" ] && [ -z "$pass" ]; then SMTP_URL=$url; return; fi
  if [ -n "$new_user" ] && [ -z "$pass" ]; then pass=${rest%@*}; pass=$(decode "${pass#*:}"); fi
  [[ $MAIL_SERVER == *:* ]] || MAIL_SERVER+=:587; port=${MAIL_SERVER##*:}
  # Port 465 is encrypted from the beginning. On other ports, the password goes out only after the connection is encrypted.
  if [ "$port" = 465 ]; then SMTP_URL=smtps://; else SMTP_URL=smtp://; fi
  if [ -n "$new_user" ]; then SMTP_URL+="$(encode "$new_user"):$(encode "$pass")@$MAIL_SERVER"; [ "$port" = 465 ] || SMTP_URL+='?requireTLS=true'; else SMTP_URL+=$MAIL_SERVER; fi
}
team() {
  local id name now email; echo; echo "Email addresses of the team. Leave the line empty if somebody needs no account. A minus sign takes an address away."
  TEAM=''; while IFS=$'\t' read -r -u 3 id name; do
    now=$(old TEAM | tr ',' '\n' | sed -n "s/^ *\(.*\)=$id *$/\1/p" | head -1); unset email; ask email "  $name" "$now" '^(|-|[^@,=[:space:]]+@[^@,=[:space:]]+\.[^@,=[:space:]]+)$' "This is not an email address."
    if [ -n "$email" ] && [ "$email" != - ]; then TEAM+="${TEAM:+,}$email=$id"; fi
  done 3< <(people)
  [ -n "$TEAM" ] || stop "At least one member of the team needs an account."
}
settings() {
  local url sender; say "Settings"; echo "Press Enter to take the suggestion in brackets."
  ask SITE_HOST "Address of the website, for example xrisk.fernuni-hagen.de" "$(old SITE_HOST)" '^(https?://)?[A-Za-z0-9.-]+/?$' "Please enter only the address, for example xrisk.fernuni-hagen.de"; SITE_HOST=${SITE_HOST#*://}; SITE_HOST=${SITE_HOST%/}; SITE_HOST=${SITE_HOST,,}
  [ -n "${SMTP_URL-}" ] || mail_server
  sender=$(old MAIL_FROM); ask MAIL_FROM "Sender of the emails" "${sender:-X-Risk course <x-risk@fernuni-hagen.de>}" '@' "The sender needs an email address, for example X-Risk course <x-risk@fernuni-hagen.de>"
  [ -n "${TEAM-}" ] || team
  echo; ask COURSE_KEY "Course key (public website, team area, Set-up, step 2)" "$(old COURSE_KEY)" '^[A-Za-z0-9+/]{43}=$' "This is not the course key. It has 44 characters and ends with an equals sign."
  url="https://$SITE_HOST"; if [ "$(old SITE_HOST)" = "$SITE_HOST" ]; then url=$(old SITE_URL); fi
  # Only root can read this file. Further settings that somebody has added stay in it.
  (umask 077; { printf '%s\n' "SITE_HOST=$SITE_HOST" "SITE_URL=$url" "SMTP_URL=$SMTP_URL" "MAIL_FROM=$MAIL_FROM" "TEAM=$TEAM" "COURSE_KEY=$COURSE_KEY"; if [ -f .env ]; then grep -vE '^(SITE_HOST|SITE_URL|SMTP_URL|MAIL_FROM|TEAM|COURSE_KEY)=' .env || true; fi; } > .env.new); mv .env.new .env
}

# ---------- Start and stop ----------
start() {
  # The web server that visitors reach gets only these two settings, not the password of the mail server and not the course key.
  # If there is a certificate in the folder certs/, it takes this one. Otherwise, it gets one from Let's Encrypt by itself.
  local tls; tls=$(old TLS_LINE); if [ -f certs/site.crt ] && [ -f certs/site.key ]; then tls='tls /certs/site.crt /certs/site.key'; elif [[ $tls == */certs/* ]]; then tls=''; fi
  (umask 077; printf 'SITE_HOST=%s\nTLS_LINE=%s\n' "$(old SITE_HOST)" "$tls" > caddy.env)
  # The firewall comes first: loading its rules again deletes the rules of containers that already run
  if command -v firewall-cmd > /dev/null && firewall-cmd --state > /dev/null 2>&1; then
    firewall-cmd -q --permanent --add-service=http --add-service=https; firewall-cmd -q --reload
    # Podman then writes its own rules again whenever an administrator reloads the firewall
    systemctl enable -q --now netavark-firewalld-reload.service 2> /dev/null || true
  fi
  if [ $TOOL = docker ]; then docker compose -f compose.yml up -d; docker compose -f compose.yml restart caddy
  elif systemd; then
    mkdir -p /etc/containers/systemd; for f in quadlet/*; do sed "s#@DIR@#$DIR#g" "$f" > "/etc/containers/systemd/$(basename "$f")"; done
    systemctl daemon-reload; systemctl restart xrisk-app.service xrisk-caddy.service
  else podman-compose -f compose.yml up -d; fi
  say "Waiting for the website"
  for _ in $(seq 100); do if $TOOL exec xrisk-app node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2> /dev/null; then return; fi; sleep 3; done
  $TOOL logs --tail 20 xrisk-app 2>&1 || true; stop "The website does not reply. The lines above say why."
}
end() { if [ $TOOL = docker ]; then docker compose -f compose.yml stop; elif systemd; then systemctl stop xrisk-caddy.service xrisk-app.service; else podman-compose -f compose.yml stop; fi; }

# ---------- Tests ----------
# The address from this machine, with the certificate that a visitor sees. Let's Encrypt needs some seconds.
address() {
  local host known k=''; host=$(old SITE_HOST); command -v curl > /dev/null || return 0; if [ "$host" = localhost ]; then k=-k; fi
  for _ in $(seq 12); do if curl -sf $k -o /dev/null --max-time 8 --noproxy '*' --resolve "$host:443:127.0.0.1" "https://$host/healthz"; then echo "ok       Address: https://$host works."; return 0; fi; sleep 5; done
  known=$(getent ahostsv4 "$host" | awk '{ print $1; exit }' || true)
  echo "PROBLEM  Address: https://$host has no valid certificate yet."
  if [ -z "$known" ]; then echo "         Nobody knows this address yet. Please ask for an entry in the DNS that leads to this server."
  else echo "         The address leads to $known. This server has $(hostname -I 2> /dev/null | xargs). The ports 80 and 443 have to be open from the internet."; fi
  echo "         Or use a certificate of the university: server/certs/site.crt and server/certs/site.key. Then start this script again."; return 1
}
check() { local r=0; say "Testing the settings"; $TOOL exec xrisk-app node --disable-warning=ExperimentalWarning /srv/server/app/check.mjs || r=1; address || r=1; return $r; }
finish() {
  local host; host=$(old SITE_HOST)
  if check; then say "Ready: https://$host"; echo "First steps: open https://$host/account/ and enter your email address. You receive a link that signs you in."
  else say "The website runs, but something is still missing. See the lines with PROBLEM."; echo "Change the settings with: sudo ./server/install.sh settings"; echo "If no email arrives, this command makes a link for the sign-in: sudo ./server/install.sh link your@email.address"; fi
}

# ---------- What to do ----------
case $JOB in check|link|restore) [ -f .env ] || stop "The website is not installed yet. Start this script without an additional word." ;; esac
case $JOB in
  check) check; exit ;;
  link) [ -n "${2-}" ] || stop "Please add the email address: sudo ./server/install.sh link florian@example.org"; $TOOL exec xrisk-app node --disable-warning=ExperimentalWarning /srv/server/app/check.mjs "$2"; exit ;;
  settings) settings; start; finish; exit ;;
  restore)
    volume=xrisk-data; [ $TOOL = podman ] && systemd || volume=xrisk_data
    back() { $TOOL run --rm --user 0:0 -v "$volume:/data" $IMAGE node /srv/server/app/restore.mjs "${1-}"; }
    # Without a day, this only lists the backups
    if [ -z "${2-}" ]; then back || true; echo "Choose one: sudo ./server/install.sh restore 2027-05-01"; exit; fi
    end; back "$2" || { start; exit 1; }; start; finish; exit ;;
esac

[ -f .env ] || settings
# Faults that are easy to see come before the long build
if [ -z "$($TOOL ps -q --filter name=xrisk-caddy 2> /dev/null)" ] && command -v ss > /dev/null; then
  other=$(ss -ltnpH '( sport = :80 or sport = :443 )' | grep -o '"[^"]*"' | sort -u | tr -d '"' | xargs || true)
  [ -z "$other" ] || stop "Another program uses port 80 or 443: $other. Please stop it first, for example with: sudo systemctl disable --now $other"
fi
free=$(df --output=avail -BG /var/lib | tail -1 | tr -dc 0-9); [ "$free" -ge 20 ] || say "Only $free GB are free in /var/lib. The website needs about 10 GB, and much more after some videos."

# An update also brings security updates for Node.js, Chromium, FFmpeg and Caddy
say "Fetching the current versions of Node.js and Caddy"
for i in node:24-trixie-slim caddy:2; do $TOOL pull -q "docker.io/library/$i" > /dev/null || echo "docker.io/library/$i could not be fetched. The version on this machine stays."; done
say "Building the image. The first time, this takes 5 to 15 minutes."
before=$($TOOL image inspect -f '{{.Id}}' $IMAGE 2> /dev/null || true); [[ $before =~ ^(sha256:)?[0-9a-f]{12,}$ ]] || before=''
$TOOL build -t $IMAGE -f Containerfile ..
start
# The old image goes away, so updates do not fill the disk
after=$($TOOL image inspect -f '{{.Id}}' $IMAGE); if [ -n "$before" ] && [ "$before" != "$after" ]; then $TOOL rmi "$before" > /dev/null 2>&1 || true; fi
finish
