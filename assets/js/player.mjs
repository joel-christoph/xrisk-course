/* The lecture player. Without the course password it shows only the form. The video itself is encrypted, so its address alone is of no use. */
import { get, set, read, write } from './state.mjs';
import { root, json, loadCore } from './data.mjs';
import * as L from './locked.mjs';
import { unb64, unsealFile } from '../../lib/crypto.mjs';
import { esc } from '../../lib/html.mjs';
import { time } from '../../lib/pages.mjs';

const P = { play: '<path d="M7 4.5v15l12-7.5z" class="fill"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" class="fill"/>', back: '<path d="M11 6 5 12l6 6M19 6l-6 6 6 6"/>', on: '<path d="m13 6 6 6-6 6M5 6l6 6-6 6"/>', cc: '<path d="M3 5h18v14H3z"/><path d="M10.5 10.200c-1.800-1.200-3.700-.2-3.700 1.800s1.900 3 3.700 1.800M17.200 10.200c-1.800-1.200-3.700-.2-3.700 1.800s1.900 3 3.700 1.800"/>', sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" class="fill"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" class="fill"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' };
const svg = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

export async function start(box) {
  const n = +box.dataset.player;
  if (!L.courseKey()) { ask(box); L.form(box.querySelector('[data-password]'), () => open(box, n, true)); document.addEventListener('xr:open', () => box.classList.contains('locked') && open(box, n), { once: true }); return; }
  open(box, n);
}
/* The line with the lecture: the button shows the password field */
function ask(box, now) {
  delete document.documentElement.dataset.course; const b = box.querySelector('[data-lec]'), f = box.querySelector('[data-password]'), show = on => { f.hidden = !on; b.setAttribute('aria-expanded', on); if (on) f.querySelector('input').focus(); };
  if (!b.dataset.on) { b.dataset.on = '1'; b.addEventListener('click', () => show(f.hidden)); } if (now) show(true);
}
let opened = false;
async function open(box, n, focus) {
  if (opened) return; opened = true;
  const { db } = await loadCore(), lec = db.lectures[n], unit = db.unit(n); let data;
  try { if (lec.drive) return drive(box, n, lec); data = await L.lecture(n); }
  catch (e) { opened = false; if (e.name === 'OperationError') { L.forgetKey(); ask(box, true); box.querySelector('.err').textContent = 'The course password has changed. Please enter the new one.'; L.form(box.querySelector('[data-password]'), () => { opened = false; open(box, n, true); }); } else { ask(box, true); box.querySelector('.err').textContent = 'The lecture could not be loaded. Please check your connection and reload the page.'; } return; }

  const ch = lec.chapters, dur = lec.seconds, media = root + lec.media, id = `p${n}`;
  box.classList.remove('locked');
  box.innerHTML = `<div class="stage"><div class="frame"><video playsinline preload="none" aria-label="Lecture of Unit ${n}, ${esc(unit.discipline)}"></video><div class="shade cover"><div><p class="cover-t">${esc(unit.discipline)}</p><button type="button" class="btn big-play">${svg('play')}<span>Play the lecture</span></button><p class="small">${Math.round(dur / 60)} minutes</p></div></div><p class="wait" hidden role="status">Loading</p></div><p class="cap" translate="no" lang="en" hidden></p></div>
<label class="vh" for="${id}-seek">Position in the lecture</label><input type="range" class="seek" id="${id}-seek" min="0" max="${Math.floor(dur)}" step="1" value="0" aria-valuetext="0:00">
<div class="ctl" role="group" aria-label="Player"><button type="button" data-a="play" aria-label="Play">${svg('play')}</button><button type="button" data-a="back" aria-label="10 seconds back">${svg('back')}</button><button type="button" data-a="on" aria-label="10 seconds forward">${svg('on')}</button><span class="t"><span data-t>0:00</span> / ${time(dur)}</span>
<button type="button" data-a="cc" aria-pressed="false" aria-label="Captions">${svg('cc')}</button><button type="button" data-a="audio" aria-pressed="false">Audio only</button><label class="vh" for="${id}-rate">Speed</label><select id="${id}-rate" data-rate>${[0.75, 1, 1.25, 1.5, 1.75, 2].map(r => `<option value="${r}"${r === 1 ? ' selected' : ''}>${r} ×</option>`).join('')}</select><button type="button" data-a="mute" aria-label="Sound" aria-pressed="false">${svg('sound')}</button><button type="button" data-a="full" aria-label="Full screen">${svg('full')}</button></div>`;
  const under = document.createElement('div'); under.className = 'under';
  under.innerHTML = `<p class="acts"><button type="button" class="btn line small-b" data-a="note">Write a note at this moment</button><button type="button" class="btn line small-b" data-a="ask">Ask a question at this moment</button></p><div class="side-l">
<div class="tabset" role="tablist" aria-label="Below the video">${[['chap', 'Chapters'], ['script', 'Transcript'], ['mine', 'My notes']].map(([k, t], i) => `<button type="button" role="tab" id="${id}-t-${k}" aria-controls="${id}-${k}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${t}</button>`).join('')}</div>
<div role="tabpanel" id="${id}-chap" aria-labelledby="${id}-t-chap"><ol class="chap">${ch.map((c, i) => `<li><button type="button" data-go="${c.t}" data-c="${i}"><time>${time(c.t)}</time><span translate="no" lang="en">${esc(c.title)}</span></button></li>`).join('')}</ol></div>
<div role="tabpanel" id="${id}-script" aria-labelledby="${id}-t-script" hidden><div class="script" tabindex="0" aria-label="Transcript"><div translate="no" lang="en" dir="ltr">${ch.map((c, i) => `<h4>${esc(c.title)}</h4>${data.lines.map((l, k) => l[0] === i ? `<button type="button" class="tline" data-go="${l[1]}" data-l="${k}"><time>${time(l[1])}</time><span>${esc(l[3])}</span></button>` : '').join('')}`).join('')}</div></div><label class="done"><input type="checkbox" data-follow checked>Follow the speech</label></div>
<div role="tabpanel" id="${id}-mine" aria-labelledby="${id}-t-mine" hidden></div></div>`;
  box.after(under);
  const $ = s => box.querySelector(s) || under.querySelector(s), $$ = s => [...box.querySelectorAll(s), ...under.querySelectorAll(s)];
  const video = $('video'), audio = new Audio(); audio.preload = 'auto'; let m = video, hls = null, ready = false, wanted = null, lineNow = -1, chapNow = -1, touched = 0;
  const say = t => { const w = $('.wait'); w.hidden = !t; w.textContent = t || ''; };

  /* ---------- Loading ---------- */
  const load = async () => {
    if (ready) return; ready = true;
    const { default: Hls } = await import('../vendor/hls.light.min.mjs');
    if (!Hls.isSupported()) { say('This browser cannot play the video. You can listen to the audio alone and read the transcript.'); ready = false; throw new Error('no video'); }
    const secret = unb64(data.hls);
    /* The playlist points to a key file that does not exist. This loader hands over the key from the encrypted lecture file. */
    class Loader extends Hls.DefaultConfig.loader { load(c, conf, cb) { if (!c.url.endsWith('lecture.key')) return super.load(c, conf, cb); const now = performance.now(); Object.assign(this.stats, { loaded: 16, total: 16 }); Object.assign(this.stats.loading, { start: now, first: now, end: now }); setTimeout(() => cb.onSuccess({ url: c.url, data: secret.slice().buffer }, this.stats, c, null)); } }
    video.disableRemotePlayback = true;
    hls = new Hls({ loader: Loader, enableWorker: false, maxBufferLength: 40, backBufferLength: 60, startPosition: wanted ?? 0 });
    hls.on(Hls.Events.ERROR, (e, d) => { if (!d.fatal) return; if (d.type === 'networkError') { say('The connection was lost. Trying again.'); setTimeout(() => hls.startLoad(), 3000); } else if (d.type === 'mediaError') hls.recoverMediaError(); else say('The video cannot be played. Please reload the page.'); });
    hls.loadSource(`${media}lecture.m3u8`); hls.attachMedia(video);
    const tr = video.addTextTrack('captions', 'English', 'en'); data.cues.forEach(([a, b, t]) => tr.addCue(new VTTCue(a, b, t))); tr.mode = 'hidden';
  };

  /* ---------- Captions: our own line, large enough on a phone and there for the audio too. The full screen of an iPhone needs the captions of the browser. ---------- */
  let cc = Boolean(read('xr-cc')); const cap = $('.cap');
  const line = t => { const q = cc && !box.querySelector('.cover') ? data.cues.find(c => t >= c[0] && t < c[1])?.[2] || '' : ''; if (cap.textContent !== q) cap.textContent = q; };
  const captions = on => { cc = on; cap.hidden = !on; $('[data-a=cc]').setAttribute('aria-pressed', on); line(at()); };
  /* On a phone the line takes its place between picture and buttons. The page moves with it, so that the button stays under the finger. */
  const flip = b => { const y = b.getBoundingClientRect().top; captions(!cc); scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' }); write('xr-cc', cc || null); };
  video.addEventListener('webkitbeginfullscreen', () => { if (cc && video.textTracks[0]) video.textTracks[0].mode = 'showing'; });
  video.addEventListener('webkitendfullscreen', () => { if (video.textTracks[0]) video.textTracks[0].mode = 'hidden'; });

  /* ---------- Position ---------- */
  const at = () => wanted ?? m.currentTime ?? 0;
  const go = (t, play) => { t = Math.max(0, Math.min(dur - .5, t)); if (m === video && !ready || m.readyState === 0) { wanted = t; if (hls) hls.startLoad(t); } if (m.readyState > 0) { m.currentTime = t; wanted = null; } show(t); if (play) start(); };
  const uncover = () => { const c = $('.cover'), had = c?.contains(document.activeElement); c?.remove(); if (had) $('[data-a=play]').focus({ preventScroll: true }); };
  const start = async () => { uncover(); try { if (m === video) await load(); if (wanted != null && m.readyState > 0) { m.currentTime = wanted; wanted = null; } await m.play(); } catch (e) { if (e.name !== 'AbortError') console.warn(e.message); } };
  const toggle = () => m.paused ? start() : m.pause();
  const show = t => {
    $('[data-t]').textContent = time(t); line(t); const s = $('.seek'); if (document.activeElement !== s || !s.matches(':active')) s.value = Math.floor(t); s.style.setProperty('--p', `${t / dur * 100}%`); let c = 0; ch.forEach((x, i) => { if (t >= x.t - .3) c = i; }); s.setAttribute('aria-valuetext', `${time(t)}, ${ch[c].title}`);
    if (c !== chapNow) { chapNow = c; $$('.chap button').forEach(b => { const on = +b.dataset.c === c; b.classList.toggle('now', on); on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); if (on && !b.matches(':focus')) { const o = b.closest('ol'); if (o?.offsetParent) o.scrollTo({ top: b.offsetTop - b.offsetHeight * 2 }); } }); }
    let k = -1; for (let i = 0; i < data.lines.length && data.lines[i][1] <= t + .15; i++) k = i;
    if (k !== lineNow) { lineNow = k; $$('.tline.now').forEach(b => { b.classList.remove('now'); b.removeAttribute('aria-current'); }); const b = $(`.tline[data-l="${k}"]`); if (b) { b.classList.add('now'); b.setAttribute('aria-current', 'true'); const s2 = b.closest('.script'); if ($('[data-follow]').checked && Date.now() - touched > 4000 && s2.offsetParent) s2.scrollTo({ top: b.offsetTop - s2.offsetTop - s2.clientHeight / 3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
  };
  let saved = 0; const keep = () => { const t = at(); saved = Date.now(); try { const s = get(); (s.video ||= {})[n] = { t: Math.round(t), at: Date.now() }; write(read('xr-sample') !== null ? 'xr-sample-me' : 'xr-me', s); } catch {} };
  for (const x of [video, audio]) {
    x.addEventListener('timeupdate', () => { if (x !== m || wanted != null) return; show(x.currentTime); if (Date.now() - saved > 5000) keep(); });
    x.addEventListener('loadedmetadata', () => { if (x === m && wanted != null) { x.currentTime = wanted; wanted = null; } x.playbackRate = +$('[data-rate]').value; });
    x.addEventListener('play', () => { if (x !== m) return; const b = $('[data-a=play]'); b.innerHTML = svg('pause'); b.setAttribute('aria-label', 'Pause'); uncover(); session(); });
    x.addEventListener('pause', () => { if (x !== m) return; const b = $('[data-a=play]'); b.innerHTML = svg('play'); b.setAttribute('aria-label', 'Play'); keep(); });
    x.addEventListener('waiting', () => x === m && say('Loading')); x.addEventListener('playing', () => x === m && say('')); x.addEventListener('seeked', () => x === m && say(''));
    x.addEventListener('ended', () => { set(s => { (s.ticks ||= {})[`u${n}-video`] ||= Date.now(); }); });
  }
  addEventListener('pagehide', keep);

  /* ---------- Audio alone: a small file that also plays while the screen of a phone is off ---------- */
  const alone = async b => {
    const on = m === video, t = at(), run = !m.paused; m.pause(); b.disabled = true;
    try {
      if (on && !audio.src) { say('Loading the audio'); const r = await fetch(`${media}audio.bin`); if (!r.ok) throw new Error(r.status); audio.src = URL.createObjectURL(new Blob([await unsealFile(data.audio, await r.arrayBuffer())], { type: 'audio/mp4' })); }
      m = on ? audio : video; wanted = null; go(t); m.playbackRate = +$('[data-rate]').value; m.muted = (on ? video : audio).muted; b.setAttribute('aria-pressed', on); box.classList.toggle('alone', on);
      const c = $('.alone-t'); if (on) box.querySelector('.frame').insertAdjacentHTML('beforeend', `<div class="shade alone-t"><div><p class="cover-t">${esc(unit.discipline)}</p><p>Audio only</p></div></div>`); else c?.remove();
      say(''); if (run || on) start();
    } catch { say('The audio could not be loaded.'); }
    b.disabled = false;
  };
  const session = () => { if (!('mediaSession' in navigator)) return; navigator.mediaSession.metadata = new MediaMetadata({ title: `Unit ${n}, ${unit.discipline}`, artist: db.course.title }); for (const [a, f] of [['play', start], ['pause', () => m.pause()], ['seekbackward', () => go(at() - 10)], ['seekforward', () => go(at() + 10)]]) try { navigator.mediaSession.setActionHandler(a, f); } catch {} };

  /* ---------- Buttons ---------- */
  const act = {
    play: toggle, back: () => go(at() - 10), on: () => go(at() + 10), audio: alone,
    cc: flip,
    mute: b => { m.muted = !m.muted; b.innerHTML = svg(m.muted ? 'mute' : 'sound'); b.setAttribute('aria-pressed', m.muted); b.setAttribute('aria-label', m.muted ? 'Sound is off' : 'Sound'); },
    full: () => { const f = box; document.fullscreenElement ? document.exitFullscreen() : f.requestFullscreen ? f.requestFullscreen() : video.webkitEnterFullscreen?.(); },
    note: () => write_(at()), ask: () => { m.pause(); import('./ask.mjs').then(a => a.open($('[data-a=ask]'), { unit: n, video: Math.floor(at()) })); }
  };
  for (const e of [box, under]) e.addEventListener('click', ev => { const b = ev.target.closest('[data-a],[data-go],.big-play'); if (!b) { if (ev.target === video) toggle(); return; } if (b.matches('.big-play')) { if (box.getBoundingClientRect().bottom > innerHeight) box.scrollIntoView({ block: 'center' }); return start(); } if (b.dataset.go != null) { touched = 0; return go(+b.dataset.go, true); } act[b.dataset.a](b); });
  $('.seek').addEventListener('input', e => go(+e.target.value)); $('[data-rate]').addEventListener('change', e => { m.playbackRate = video.defaultPlaybackRate = +e.target.value; write('xr-rate', +e.target.value); });
  const r0 = read('xr-rate'); if (r0) { $('[data-rate]').value = r0; video.defaultPlaybackRate = audio.defaultPlaybackRate = r0; }
  box.addEventListener('keydown', e => { if (e.target.matches('select') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), slider = e.target.matches('.seek'); const f = { k: toggle, j: () => go(at() - 10), l: () => go(at() + 10), c: () => act.cc($('[data-a=cc]')), f: act.full, m: () => act.mute($('[data-a=mute]')), n: () => write_(at()), ...(slider ? {} : { arrowleft: () => go(at() - 5), arrowright: () => go(at() + 5) }), ...(e.target.matches('button') ? {} : { ' ': toggle }) }[k]; if (f) { e.preventDefault(); f(); } });
  const sc = under.querySelector('.script'); for (const ev of ['wheel', 'touchmove']) sc.addEventListener(ev, () => { touched = Date.now(); }, { passive: true });

  /* ---------- Tabs ---------- */
  const tabs = [...under.querySelectorAll('[role=tab]')], pick = (t, f) => { tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); if (f) t.focus(); write('xr-tab', tabs.indexOf(t)); lineNow = -2; show(at()); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => pick(t)); t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + 3) % 3], true); } }); });

  /* ---------- Notes at a moment ---------- */
  const mine = under.querySelector(`#${id}-mine`);
  const list = () => { const l = (get().vnotes?.[n] || []).slice().sort((a, b) => a.t - b.t); mine.innerHTML = `${l.length ? `<ul class="chap">${l.map(x => `<li><button type="button" data-go="${x.t}"><time>${time(x.t)}</time><span translate="no">${esc(x.text)}</span></button><button type="button" class="quiet-b" data-del="${x.at}" aria-label="Delete the note at ${time(x.t)}">Delete</button></li>`).join('')}</ul>` : '<p style="padding:1rem 0">You have no note for this video yet.</p>'}`; mine.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); set(s => { s.vnotes[n] = s.vnotes[n].filter(x => x.at !== +b.dataset.del); }); list(); })); };
  /* A note is saved with every letter, like the other notes */
  const write_ = t => {
    m.pause(); under.querySelector('.new-note')?.remove(); const at = Date.now(), f = document.createElement('form'); f.className = 'box new-note form'; f.style.margin = '1rem 0';
    f.innerHTML = `<div class="field"><label for="${id}-nn">Your note at ${time(t)}</label><textarea id="${id}-nn" rows="3"></textarea><p class="saved" role="status"></p></div><p class="acts"><button class="btn small-b">Done</button><button type="button" class="btn line small-b" data-no>Delete the note</button></p>`;
    under.querySelector('.tabset').before(f); const a = f.querySelector('textarea'), keepIt = text => { set(s => { const l = (s.vnotes ||= {})[n] ||= [], x = l.find(y => y.at === at); if (!text) s.vnotes[n] = l.filter(y => y !== x); else if (x) x.text = text; else l.push({ t: Math.floor(t), text, at }); }); list(); }; a.focus();
    a.addEventListener('input', () => { keepIt(a.value.trim()); f.querySelector('.saved').textContent = a.value.trim() ? 'Saved in this browser' : ''; });
    f.querySelector('[data-no]').addEventListener('click', () => { keepIt(''); f.remove(); $('[data-a=note]').focus(); });
    f.addEventListener('submit', e => { e.preventDefault(); f.remove(); a.value.trim() ? pick(tabs[2], true) : $('[data-a=note]').focus(); });
  };
  list(); captions(cc);

  /* ---------- Where to begin: a link from the search, or the last position ---------- */
  const h = location.hash.match(/t=(\d+)/), last = get().video?.[n]?.t, t0 = h ? +h[1] : last > 15 && last < dur - 20 ? last : 0;
  if (read('xr-tab') > 0 && tabs[read('xr-tab')]) pick(tabs[read('xr-tab')]);
  if (t0) { go(t0); $('.big-play span').textContent = h ? `Play from ${time(t0)}` : `Continue at ${time(t0)}`; } else show(0);
  if (h) box.scrollIntoView({ block: 'center' }); if (focus) $('.big-play')?.focus({ preventScroll: true });
}

/* A lecture that is still in Google Drive. Google sees the visitor from the first click, so the click comes first. */
async function drive(box, n, lec) {
  const url = await L.driveLink(n), id = url.match(/[-\w]{25,}/)?.[0]; box.classList.remove('locked');
  box.innerHTML = `<div class="frame"><div class="shade"><div><p>This video is in Google Drive. After your click, Google receives your IP address.</p><p class="acts" style="justify-content:center;margin-top:1rem"><button type="button" class="btn">Play with Google Drive</button></p></div></div></div>`;
  box.querySelector('button').addEventListener('click', () => { box.querySelector('.frame').innerHTML = `<iframe src="https://drive.google.com/file/d/${esc(id)}/preview" title="Lecture of Unit ${n}" allow="autoplay; fullscreen" allowfullscreen style="width:100%;height:100%;border:0"></iframe>`; });
}
