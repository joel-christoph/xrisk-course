/* Changes a lecture video into the encrypted stream of the website. The GitHub workflow and the server use the same steps.
   node tools/lecture.mjs check | fetch | convert | captions | save      (unit from data/queue/ or from UNIT, folder WORK)
   COURSE_KEY is the course key in base64. Nothing that is secret goes into the log. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import * as C from '../lib/crypto.mjs';

const pad = n => String(n).padStart(2, '0'), W = process.env.WORK || '/tmp/lecture', json = f => JSON.parse(readFileSync(f, 'utf8')), put = (f, o, n = 1) => writeFileSync(f, JSON.stringify(o, null, n) + '\n');
const stop = t => { console.error(t); process.exit(1); };
const run = (c, a, o = {}) => { const r = spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 28, ...o }); if (r.error || r.status) stop(`${c} has failed: ${(r.stderr || String(r.error)).slice(-1500)}`); return r; };
const queue = existsSync('data/queue') ? readdirSync('data/queue').filter(f => /^\d+\.json$/.test(f)).sort() : [], unit = +(process.env.UNIT || queue[0]?.slice(0, 2) || 0);

/* Two passes: the first one measures the loudness, the second one sets it to -16 LUFS */
export function convert(src, dir, keyFile, brand = 'tools/brand') {
  mkdirSync(dir, { recursive: true }); const intro = join(brand, 'intro.mp4'), music = ['music.mp3', 'music.m4a', 'music.wav'].map(f => join(brand, f)).find(existsSync); let input = src;
  if (existsSync(intro)) {
    /* The intro comes first. Music plays under it and fades out in the first four seconds of the lecture. */
    const len = +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', intro]).stdout, sound = f => /audio/.test(run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', f]).stdout), norm = i => `[${i}:v]fps=25,scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v${i}]`, au = (i, f) => sound(f) ? `[${i}:a]aresample=48000,aformat=channel_layouts=mono[a${i}]` : `anullsrc=r=48000:cl=mono,atrim=0:${len}[a${i}]`;
    input = join(W, 'joined.mp4'); run('ffmpeg', ['-y', '-v', 'error', '-i', intro, '-i', src, ...(music ? ['-i', music] : []), '-filter_complex', [norm(0), norm(1), au(0, intro), au(1, src), `[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][${music ? 'c' : 'a'}]`, ...(music ? [`[2:a]aresample=48000,aformat=channel_layouts=mono,atrim=0:${len + 4},volume=0.3,afade=t=out:st=${len}:d=4[m]`, '[c][m]amix=inputs=2:duration=first:normalize=0[a]'] : [])].join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', input]);
  }
  const m = run('ffmpeg', ['-hide_banner', '-nostats', '-i', input, '-vn', '-af', 'aresample=48000,aformat=channel_layouts=mono,loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr, j = JSON.parse(m.slice(m.lastIndexOf('{'), m.lastIndexOf('}') + 1));
  const af = `aresample=48000,aformat=channel_layouts=mono,loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=48000`, info = join(W, 'key.info');
  writeFileSync(info, `lecture.key\n${keyFile}\n`);
  run('ffmpeg', ['-y', '-v', 'error', '-i', input, '-map', '0:v:0', '-map', '0:a:0', '-vf', 'fps=25,scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-profile:v', 'high', '-g', '150', '-keyint_min', '150', '-sc_threshold', '0', '-af', af, '-c:a', 'aac', '-b:a', '96k', '-ac', '1', '-f', 'hls', '-hls_time', '6', '-hls_playlist_type', 'vod', '-hls_key_info_file', info, '-hls_segment_filename', join(dir, 'part%03d.ts'), join(dir, 'lecture.m3u8')]);
  run('ffmpeg', ['-y', '-v', 'error', '-i', input, '-vn', '-af', af, '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-movflags', '+faststart', join(W, 'audio.m4a')]);
  run('ffmpeg', ['-y', '-v', 'error', '-i', join(W, 'audio.m4a'), '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', join(W, 'audio.wav')]);
}
/* whisper.cpp writes pieces with a time. Pieces become sentences for the transcript and short lines for the captions. */
export function sentences(w) {
  const lines = [], cues = []; let cur = null;
  for (const s of w.transcription) {
    const t = s.text.replace(/\s+/g, ' ').trim(), a = s.offsets.from / 1000, b = s.offsets.to / 1000; if (!t || /^[\[(].*[\])]$/.test(t)) continue;
    const words = t.split(' '), parts = []; let p = ''; for (const x of words) { if (p && `${p} ${x}`.length > 84) { parts.push(p); p = x; } else p = p ? `${p} ${x}` : x; } if (p) parts.push(p); let at = a; for (const x of parts) { const e = at + (b - a) * x.length / parts.join('').length; cues.push([Math.round(at * 100) / 100, Math.round(e * 100) / 100, x]); at = e; }
    /* A piece can contain the end of one sentence and the beginning of the next one */
    let from = a; for (const x of t.split(/(?<=[.!?]["”’)]?)\s+/)) { const to = from + (b - a) * x.length / t.length; cur ? (cur[3] += ` ${x}`, cur[2] = to) : cur = [0, from, to, x]; if (/[.!?]["”’)]?$/.test(x) || cur[3].length > 320) { lines.push([0, Math.round(cur[1] * 100) / 100, Math.round(cur[2] * 100) / 100, cur[3]]); cur = null; } from = to; }
  }
  if (cur) lines.push([0, Math.round(cur[1] * 100) / 100, Math.round(cur[2] * 100) / 100, cur[3]]); return { lines, cues };
}
export async function save(n, courseKey, { hls, version, chapters }) {
  const id = randomBytes(4).toString('hex'), dir = `media/unit-${pad(n)}/${id}/`, src = join(W, 'hls'), t = json(join(W, 'captions.json')); rmSync(`media/unit-${pad(n)}`, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(src)) copyFileSync(join(src, f), dir + f);
  const audio = C.b64(C.random(32)); writeFileSync(`${dir}audio.bin`, await C.sealFile(audio, readFileSync(join(W, 'audio.m4a'))));
  const seconds = [...readFileSync(`${dir}lecture.m3u8`, 'utf8').matchAll(/#EXTINF:([\d.]+)/g)].reduce((s, m) => s + +m[1], 0);
  put(`data/lectures/${pad(n)}.json`, { unit: n, version, at: new Date().toISOString().slice(0, 10), seconds: Math.round(seconds * 10) / 10, media: dir, captions: 'check', chapters: chapters?.length ? chapters : [{ t: 0, title: 'Lecture' }] });
  mkdirSync('data/locked/lectures', { recursive: true }); put(`data/locked/lectures/${pad(n)}.json`, await C.seal(courseKey, { unit: n, hls: C.b64(hls), audio, ...t }), 0); return dir;
}

if (process.argv[1]?.endsWith('lecture.mjs')) {
  const key = process.env.COURSE_KEY?.trim(), keyFile = join(W, 'lecture.key'), src = join(W, 'video.mp4'); mkdirSync(W, { recursive: true });
  const step = {
    async check() { if (!key) stop('The secret COURSE_KEY is missing. The page "Set-up" in the team area explains how to add it.'); if (!unit) stop('There is no request in data/queue.'); const x = json('data/locked/drive.json').links[unit]; if (!x) stop(`Unit ${unit} has no link to Google Drive.`); try { await C.unseal(key, x); } catch { stop('The secret COURSE_KEY does not fit. Copy the key again on the page "Set-up".'); } console.log(`Unit ${unit}: the link and the key fit together.`); },
    async fetch() { const url = await C.unseal(key, json('data/locked/drive.json').links[unit]); run('gdown', ['--quiet', '--fuzzy', url, '-O', src]); const d = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).stdout.trim(); console.log(`The video has ${Math.round(d / 60)} minutes.`); },
    async convert() { writeFileSync(keyFile, randomBytes(16)); convert(src, join(W, 'hls'), keyFile); console.log(`${readdirSync(join(W, 'hls')).length - 1} parts`); },
    async captions() { const w = process.env.WHISPER || 'whisper.cpp'; run(join(w, 'build/bin/whisper-cli'), ['-m', join(w, `models/ggml-${process.env.MODEL || 'small.en'}.bin`), '-f', join(W, 'audio.wav'), '-l', 'en', '-t', '4', '-oj', '-of', join(W, 'whisper')], { stdio: ['ignore', 'ignore', 'pipe'] }); const t = sentences(json(join(W, 'whisper.json'))); put(join(W, 'captions.json'), t); console.log(`${t.lines.length} sentences`); },
    async save() { const q = `data/queue/${pad(unit)}.json`, r = existsSync(q) ? json(q) : {}; await save(unit, key, { hls: readFileSync(keyFile), version: r.version || (existsSync(`data/lectures/${pad(unit)}.json`) ? json(`data/lectures/${pad(unit)}.json`).version || 1 : 1) }); const d = json('data/locked/drive.json'); delete d.links[unit]; put('data/locked/drive.json', d); rmSync(q, { force: true }); console.log(`Unit ${unit} is ready.`); if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `unit=${unit}\nmore=${queue.length > 1}\n`, { flag: 'a' }); }
  }[process.argv[2]];
  if (!step) stop('Use: check, fetch, convert, captions or save'); await step();
}
