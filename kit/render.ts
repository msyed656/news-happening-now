// Render a News Happening Now v3 Short with Remotion. usage:
//   node newsnow/kit/v3/render.ts <storyDir> stills 1.5,9,20     -> <dir>/stills/f-<sec>.png
//   node newsnow/kit/v3/render.ts <storyDir> video                 -> <dir>/render/video.mp4 (silent)
//   node newsnow/kit/v3/render.ts <storyDir> chunks 240            -> <dir>/render/parts/pNN.mp4 + list.txt (low memory)
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
const [dirArg, mode = 'stills', list = ''] = process.argv.slice(2);
const D = path.resolve(dirArg);
const timeline = JSON.parse(fs.readFileSync(path.join(D, 'timeline.json'), 'utf8'));
const entry = path.resolve(import.meta.dirname, '../remotion/index.ts');
await ensureBrowser();
const serveUrl = await bundle({ entryPoint: entry, publicDir: path.join(D, 'public') });
const inputProps = { timeline };
// WebGL map (remotion-maps skill): ANGLE + one tab
const chromiumOptions = { gl: 'angle' as const };
// the atlas globe is heavier to draw: use the cloud runner's spare cores (never on the operator's 8 GB PC)
const CONC = process.env.GITHUB_ACTIONS && ['atlas', 'explainer'].includes(process.env.NN_COMP || '') ? 3 : 1;
const composition = await selectComposition({ serveUrl, id: process.env.NN_COMP || 'poster', inputProps, chromiumOptions });
if (mode === 'stills') {
  fs.mkdirSync(path.join(D, 'stills'), { recursive: true });
  for (const s of list.split(',').filter(Boolean)) {
    const out = path.join(D, 'stills', `f-${s}.png`);
    await renderStill({ serveUrl, composition, inputProps, frame: Math.round(Number(s) * 30), output: out, chromiumOptions, timeoutInMilliseconds: 180000 });
    console.log(out);
  }
} else if (mode === 'chunks') {
  // low-memory path: render in parts (fresh browser per part), resume-safe; join with ffmpeg concat afterwards
  const size = Number(list || 240); const dir = path.join(D, 'render', 'parts'); fs.mkdirSync(dir, { recursive: true });
  const n = composition.durationInFrames; const names: string[] = [];
  for (let a = 0, i = 0; a < n; a += size, i++) {
    const b = Math.min(n - 1, a + size - 1); const out = path.join(dir, `p${String(i).padStart(2, '0')}.mp4`); names.push(out);
    if (fs.existsSync(out) && fs.statSync(out).size > 10000) { console.log(`skip ${out}`); continue; }
    const tmp = out + '.tmp.mp4';
    await renderMedia({ serveUrl, composition, codec: 'h264', outputLocation: tmp, inputProps, frameRange: [a, b], crf: 16, pixelFormat: 'yuv420p', colorSpace: 'bt709', muted: true, concurrency: CONC, chromiumOptions, timeoutInMilliseconds: 180000, offthreadVideoCacheSizeInBytes: 256 * 1024 * 1024 });
    fs.renameSync(tmp, out); console.log(`part ${i} frames ${a}-${b} done (${n} total)`);
  }
  fs.writeFileSync(path.join(dir, 'list.txt'), names.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
  console.log('parts ready');
} else {
  fs.mkdirSync(path.join(D, 'render'), { recursive: true });
  const out = path.join(D, 'render', 'video.mp4'); let last = -1;
  await renderMedia({ serveUrl, composition, codec: 'h264', outputLocation: out, inputProps, crf: 16, pixelFormat: 'yuv420p', colorSpace: 'bt709', muted: true, concurrency: 1, chromiumOptions, timeoutInMilliseconds: 180000,
    onProgress: ({ progress }) => { const p = Math.floor(progress * 20); if (p !== last) { last = p; console.log(`render ${p * 5}%`); } } });
  console.log(out);
}
