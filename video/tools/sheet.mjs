#!/usr/bin/env node
// Contact sheet / stills of SecondLookFilm at 16:9 (codepop's scripts/sheet.mjs tiles portrait frames and bundles codepop/public;
// this one bundles the film's own small public dir, video/public).
//   node video/tools/sheet.mjs                      # 24 stills over the whole film → out/sheets/sheet.jpg
//   node video/tools/sheet.mjs --times=12.5,14,20   # chosen seconds (full-size PNGs too) → out/sheets/t_<s>.png
//   node video/tools/sheet.mjs --from=40 --to=60 --n=12 --cols=4 --name=proof
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const CODEPOP = path.join(os.homedir(), 'Desktop/untitled folder/codepop');
const VIDEO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(path.join(CODEPOP, 'package.json'));
const {bundle} = require('@remotion/bundler');
const {selectComposition, renderStill} = require('@remotion/renderer');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const FF = '/opt/homebrew/bin/ffmpeg';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slsheet-'));
const serveUrl = await bundle({entryPoint: path.join(CODEPOP, 'src/index.ts'), publicDir: path.join(VIDEO, 'public'), outDir: path.join(tmp, 'bundle')});
const props = {quality: arg('quality', 'draft'), silent: true};
const comp = await selectComposition({serveUrl, id: 'SecondLookFilm', inputProps: props, chromiumOptions: {gl: 'angle'}});
const total = comp.durationInFrames / comp.fps;
let times;
if (arg('times')) times = arg('times').split(',').map(Number);
else { const a = +arg('from', 0), b = +arg('to', total - 0.05), n = +arg('n', 24); times = Array.from({length: n}, (_, i) => a + ((b - a) * (i + 0.5)) / n); }
const outDir = path.join(VIDEO, 'out', 'sheets'); fs.mkdirSync(outDir, {recursive: true});
const scale = +arg('scale', arg('times') ? 1 : 0.5);
const files = [];
for (const s of times) {
  const f = path.join(arg('times') ? outDir : tmp, `t_${s.toFixed(2)}.png`);
  await renderStill({composition: comp, serveUrl, output: f, frame: Math.min(comp.durationInFrames - 1, Math.round(s * comp.fps)), inputProps: props, scale, imageFormat: 'png', chromiumOptions: {gl: 'angle'}});
  files.push([s, f]);
}
if (!arg('times') || arg('tile')) {
  const cols = +arg('cols', 4), tw = +arg('tile-w', 480);
  const labeled = files.map(([s, f], i) => { const o = path.join(tmp, `l${i}.png`);
    execFileSync(FF, ['-v', 'error', '-y', '-i', f, '-vf', `scale=${tw}:-1`, o]); return o; });
  const rows = Math.ceil(labeled.length / cols);
  const out = path.join(outDir, `${arg('name', 'sheet')}.jpg`);
  execFileSync(FF, ['-v', 'error', '-y', ...labeled.flatMap((f) => ['-i', f]), '-filter_complex',
    `${labeled.map((_, i) => `[${i}]`).join('')}xstack=inputs=${labeled.length}:layout=${labeled.map((_, i) => `${(i % cols) ? Array.from({length: i % cols}, () => 'w0').join('+') : '0'}_${Math.floor(i / cols) ? Array.from({length: Math.floor(i / cols)}, () => 'h0').join('+') : '0'}`).join('|')}:fill=black`,
    '-q:v', '3', out]);
  console.log(`sheet → ${out}  (${labeled.length} frames, ${rows}×${cols}) at ${files.map(([s]) => s.toFixed(1)).join(" ")}`);
} else console.log(files.map(([, f]) => f).join('\n'));
fs.rmSync(tmp, {recursive: true, force: true});
