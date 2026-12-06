#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
// RENDER SecondLookFilm (1920×1080, 30 fps, H.264 + AAC). Polite: run under `nice -n 10`, concurrency ≤ 6, one render at a time
// (a lock file). codepop's render/smooth scripts are portrait-only, so the film has its own.
//
//   nice -n 10 node video/tools/render.mjs --draft     → out/secondlook_v3_draft.mp4   (plain 30 fps, with sound)
//   nice -n 10 node video/tools/render.mjs --final     → out/secondlook_v3.mp4   (motion blur: 4 sub-frames over a 180° shutter
//                                                         per output frame, averaged; the sound rendered on its own and muxed)
//   --concurrency=N (≤ 6) · --take=4 · --shutter=0.5 · --out=<name>.mp4
// Master: a −6 dB peak limiter (so loudnorm can stay LINEAR: without it the owner's takes measured −14.7), then two-pass loudnorm to −14 LUFS integrated, true peak −1.5 on the WAV so it is ≤ −1 dBTP after the AAC encode (measured −1.3) (the house delivery target), 48 kHz AAC.
// Chromium runs with gl=angle (the hook's globe is three.js / WebGL).
// A failed Remotion render can exit 0: this script checks the output's duration and size and exits 1 if they are wrong.
// ════════════════════════════════════════════════════════════════════════════
import {createRequire} from 'node:module';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const CODEPOP = path.join(os.homedir(), 'Desktop/untitled folder/codepop');
const VIDEO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(path.join(CODEPOP, 'package.json'));
const {bundle} = require('@remotion/bundler');
const {selectComposition, renderMedia} = require('@remotion/renderer');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const FF = '/opt/homebrew/bin/ffmpeg', FP = '/opt/homebrew/bin/ffprobe';
const FINAL = process.argv.includes('--final');
const concurrency = Math.min(6, +arg('concurrency', 6));
const take = +arg('take', 4), frac = +arg('shutter', 0.5);
const OUT = path.join(VIDEO, 'out', arg('out', FINAL ? 'secondlook_v3.mp4' : 'secondlook_v3_draft.mp4'));
fs.mkdirSync(path.dirname(OUT), {recursive: true});

// one render at a time
const LOCK = path.join(VIDEO, 'out', '.render.lock');
if (fs.existsSync(LOCK)) { const pid = +fs.readFileSync(LOCK, 'utf8'); try { process.kill(pid, 0); console.error(`✗ another render is running (pid ${pid})`); process.exit(1); } catch {} }
fs.writeFileSync(LOCK, String(process.pid));
const unlock = () => { try { fs.rmSync(LOCK); } catch {} };
process.on('exit', unlock); process.on('SIGINT', () => process.exit(130));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slrender-'));
const t0 = Date.now();
const serveUrl = await bundle({entryPoint: path.join(CODEPOP, 'src/index.ts'), publicDir: path.join(VIDEO, 'public'), outDir: path.join(tmp, 'bundle')});
let last = -1;
const progress = (label) => ({progress}) => { const p = Math.floor(progress * 20); if (p !== last) { last = p; process.stdout.write(`\r  ${label} ${'█'.repeat(p)}${'·'.repeat(20 - p)} ${(progress * 100).toFixed(0)}%`); } };
const render = async (label, inputProps, opts) => {
  last = -1;
  const composition = await selectComposition({serveUrl, id: 'SecondLookFilm', inputProps});
  await renderMedia({composition, serveUrl, inputProps, concurrency, chromiumOptions: {gl: 'angle'}, onProgress: progress(label), ...opts});
  process.stdout.write('\n');
  return composition;
};
const probe = (f) => JSON.parse(execFileSync(FP, ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,width,height,r_frame_rate', '-of', 'json', f]).toString());

let comp;
if (!FINAL) {
  comp = await render('draft', {fps: 30, quality: 'draft'}, {codec: 'h264', crf: 20, outputLocation: OUT, audioCodec: 'aac', audioBitrate: '256k'});
} else {
  // 1 · picture at 30×take fps, each output frame's sub-frames spread over the shutter (Film.tsx timeOf)
  const sub = path.join(tmp, 'sub.mp4');
  comp = await render(`picture ×${take}`, {fps: 30 * take, shutter: {take, frac}, quality: 'final', silent: true}, {codec: 'h264', crf: 10, x264Preset: 'fast', outputLocation: sub, muted: true});
  // 2 · the sound on its own (30 fps timeline, VO + bed + effects)
  const wav = path.join(tmp, 'mix.wav');
  await render('sound', {fps: 30, quality: 'final'}, {codec: 'wav', outputLocation: wav});
  // 3 · average each group of `take` sub-frames → 30 fps, light dither against banding on the dark gradients, mux
  // 3a · measure the mix's loudness (loudnorm pass 1), so pass 2 applies one exact, linear gain
  const r1 = spawnSync(FF, ['-hide_banner', '-nostats', '-i', wav, '-af', 'alimiter=limit=0.5:level=false,loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], {encoding: 'utf8'});
  const L = JSON.parse(r1.stderr.slice(r1.stderr.lastIndexOf('{'), r1.stderr.lastIndexOf('}') + 1));
  const AF = `alimiter=limit=0.5:level=false,loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${L.input_i}:measured_TP=${L.input_tp}:measured_LRA=${L.input_lra}:measured_thresh=${L.input_thresh}:offset=${L.target_offset}:linear=true,aresample=48000`;
  console.log(`  loudness: measured ${L.input_i} LUFS / ${L.input_tp} dBTP → −14 LUFS, TP ≤ −1`);
  console.log('  blur + encode…');
  execFileSync(FF, ['-v', 'error', '-y', '-i', sub, '-i', wav,
    '-filter_complex', `[0:v]tmix=frames=${take}:weights='${Array(take).fill(1).join(' ')}',select='eq(mod(n\\,${take})\\,${take - 1})',setpts=N/30/TB,noise=alls=2:allf=t,format=yuv420p[v]`,
    '-map', '[v]', '-map', '1:a', '-af', AF, '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', OUT]);
}
fs.rmSync(tmp, {recursive: true, force: true});

// the check a silent failure would skip
if (!fs.existsSync(OUT)) { console.error(`✗ no output at ${OUT}`); process.exit(1); }
const P = probe(OUT), want = (FINAL ? comp.durationInFrames / take : comp.durationInFrames) / 30, got = +P.format.duration;
const v = P.streams.find((s) => s.codec_type === 'video'), a = P.streams.find((s) => s.codec_type === 'audio');
const ok = Math.abs(got - want) < 0.25 && v?.width === 1920 && v?.height === 1080 && !!a && +P.format.size > 1e6;
console.log(`${ok ? '✓' : '✗'} ${OUT}\n  ${got.toFixed(2)} s (want ${want.toFixed(2)}) · ${v?.width}×${v?.height} @ ${v?.r_frame_rate} · audio ${a ? 'yes' : 'NO'} · ${(P.format.size / 1e6).toFixed(1)} MB · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
process.exit(ok ? 0 : 1);
