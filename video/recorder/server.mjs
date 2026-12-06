#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
// THE RECORDER — a local teleprompter that records the narrator (webcam + mic) one script beat at a time.
//
//   node video/recorder/server.mjs          → open http://localhost:4500
//
// Each take is saved as video/raw/takes/<beat>.webm, then trimmed to the speech (silence cut from both ends, the SAME cut on
// audio and video so they stay in sync) into:
//   video/raw/vo/<beat>.wav      48 kHz mono, what tools/vo.py uses as the voice for that beat
//   video/raw/cam/<beat>.mp4     the matching webcam clip, for the picture-in-picture in the film
// Re-record any beat as often as you like; the newest take wins. Nothing leaves this machine.
// ════════════════════════════════════════════════════════════════════════════
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';

const VIDEO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW = path.join(VIDEO, 'raw');
const FF = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const PORT = Number(process.env.PORT || 4500);
for (const d of ['takes', 'vo', 'cam']) fs.mkdirSync(path.join(RAW, d), {recursive: true});

const run = (args) => new Promise((res, rej) => execFile(FF, args, {maxBuffer: 64 << 20}, (e, so, se) => (e ? rej(new Error(se || e.message)) : res(se))));
const beats = () => JSON.parse(fs.readFileSync(path.join(VIDEO, 'script', 'beats.json'), 'utf8')).beats.map((b) => ({id: b.id, text: b.text ?? b.vo}));
// the three takes the owner reads (2026-12-05: "i can probably do the whole thing in like 3 takes")
const SECTIONS = [
  {n: 1, title: 'The problem and the product', from: 'open', to: 'appeal'},
  {n: 2, title: 'Why trust it', from: 'homestead', to: 'chase'},
  {n: 3, title: 'ChatGPT and the close', from: 'openai', to: 'close'},
];
const sections = () => { const bs = beats(); return SECTIONS.map((s) => { const a = bs.findIndex((b) => b.id === s.from), z = bs.findIndex((b) => b.id === s.to); return {...s, beats: bs.slice(a, z + 1)}; }); };
const PY = [path.join(process.env.HOME, 'Desktop/untitled folder/.venv/bin/python'), 'python3'].find((p) => p === 'python3' || fs.existsSync(p));
const split = (file, ids) => new Promise((res) => execFile(PY, [path.join(VIDEO, 'recorder', 'split.py'), file, ...ids], {maxBuffer: 64 << 20}, (e, so, se) => {
  const last = String(so).trim().split('\n').pop(); try { res(JSON.parse(last)); } catch { res({ok: false, error: (se || e?.message || 'split failed').slice(-300)}); } }));
const status = () => Object.fromEntries(beats().map((b) => [b.id, fs.existsSync(path.join(RAW, 'vo', `${b.id}.wav`))]));

/** find the speech inside a take: first and last non-silent moments (silencedetect at −38 dB, 0.25 s) */
async function speechSpan(file) {
  const log = await run(['-hide_banner', '-i', file, '-af', 'silencedetect=n=-38dB:d=0.25', '-f', 'null', '-']);
  const dur = Number((log.match(/Duration: (\d+):(\d+):([\d.]+)/) || []).slice(1).reduce((a, v, i) => a + Number(v) * [3600, 60, 1][i], 0));
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  let a = 0, b = dur || 0;
  if (starts.length && starts[0] < 0.05 && ends.length) a = ends[0];                 // leading silence
  if (starts.length && starts[starts.length - 1] > a + 0.3 && (ends.length < starts.length || ends[ends.length - 1] >= dur - 0.05)) b = starts[starts.length - 1];  // trailing silence
  return {a: Math.max(0, a - 0.08), b: Math.min(dur || b, b + 0.18), dur};
}

async function process_(beat, file) {
  const {a, b, dur} = await speechSpan(file);
  const wav = path.join(RAW, 'vo', `${beat}.wav`), cam = path.join(RAW, 'cam', `${beat}.mp4`);
  // same -ss/-to on both outputs → audio and video stay frame-aligned
  await run(['-y', '-v', 'error', '-ss', a.toFixed(3), '-to', b.toFixed(3), '-i', file, '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', wav]);
  await run(['-y', '-v', 'error', '-ss', a.toFixed(3), '-to', b.toFixed(3), '-i', file, '-an', '-vf', 'fps=30,scale=-2:720', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', cam]);
  return {trim: [Number(a.toFixed(2)), Number(b.toFixed(2))], dur: Number((dur || 0).toFixed(2)), speech: Number((b - a).toFixed(2))};
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const json = (code, obj) => { res.writeHead(code, {'content-type': 'application/json'}); res.end(JSON.stringify(obj)); };
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(VIDEO, 'recorder', 'index.html')));
    }
    if (req.method === 'GET' && url.pathname === '/beats') return json(200, {beats: beats(), sections: sections(), done: status()});
    if (req.method === 'GET' && url.pathname.startsWith('/take/')) {
      const id = url.pathname.slice(6).replace(/[^a-z0-9_-]/gi, ''), f = path.join(RAW, 'cam', `${id}.mp4`), w = path.join(RAW, 'vo', `${id}.wav`);
      const which = url.searchParams.get('kind') === 'audio' ? w : f;
      if (!fs.existsSync(which)) return json(404, {error: 'no take'});
      res.writeHead(200, {'content-type': which.endsWith('.wav') ? 'audio/wav' : 'video/mp4'}); return fs.createReadStream(which).pipe(res);
    }
    if (req.method === 'POST' && url.pathname === '/section') {
      const n = Number(url.searchParams.get('n')), sec = sections().find((x) => x.n === n);
      if (!sec) return json(400, {error: 'unknown section'});
      const chunks = []; for await (const c of req) chunks.push(c);
      const ext = (req.headers['content-type'] || '').includes('mp4') ? 'mp4' : 'webm';
      const file = path.join(RAW, 'takes', `section${n}.${ext}`);
      fs.writeFileSync(file, Buffer.concat(chunks));
      console.log(`  … section ${n}: transcribing and splitting into ${sec.beats.length} lines`);
      const r = await split(file, sec.beats.map((b) => b.id));
      if (r.ok) for (const [id, [a, e, m]] of Object.entries(r.beats)) console.log(`  ✓ ${id.padEnd(10)} ${a.toFixed(2)} → ${e.toFixed(2)} s  (match ${m})`);
      else console.log('  ✗', r.error);
      return json(200, {...r, saved: true});
    }
    if (req.method === 'POST' && url.pathname === '/take') {
      const id = (url.searchParams.get('beat') || '').replace(/[^a-z0-9_-]/gi, '');
      if (!beats().some((b) => b.id === id)) return json(400, {error: 'unknown beat'});
      const chunks = []; for await (const c of req) chunks.push(c);
      const ext = (req.headers['content-type'] || '').includes('mp4') ? 'mp4' : 'webm';
      const file = path.join(RAW, 'takes', `${id}.${ext}`);
      fs.writeFileSync(file, Buffer.concat(chunks));
      const info = await process_(id, file);
      console.log(`  ✓ ${id}: speech ${info.speech}s (take ${info.dur}s, trimmed ${info.trim.join('–')})`);
      return json(200, {ok: true, ...info});
    }
    json(404, {error: 'not found'});
  } catch (e) { console.error('  ✗', e.message.slice(0, 300)); json(500, {error: e.message.slice(0, 300)}); }
}).listen(PORT, () => console.log(`\n  Second Look recorder → http://localhost:${PORT}\n  takes → ${path.relative(process.cwd(), RAW)}/{vo,cam}/<beat>\n`));
