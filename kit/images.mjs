// Free, credited pictures from Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA only). No key, $0.
// usage: node kit/images.mjs <storyDir>   spec.image_queries -> img-N.jpg; fills vis.photo on scenes that ask for "photo": "auto"
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const D = path.resolve(process.argv[2]); const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8'));
const UA = { 'User-Agent': 'NewsHappeningNowBot/1.0 (https://github.com/msyed656/news-happening-now)' };
const OK = /^(public domain|pd|cc0|cc by(-sa)? ?[1-4]\.0|cc by(-sa)?)/i;
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
async function search(q) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1600`;
  const j = await (await fetch(u, { headers: UA })).json();
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => { const ii = p.imageinfo?.[0] || {}; const m = ii.extmetadata || {};
    return { title: p.title, url: ii.thumburl || ii.url, w: ii.width, h: ii.height, mime: ii.mime, lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0, 60), page: ii.descriptionurl }; })
    .filter((x) => x.url && /jpeg|png/.test(x.mime) && x.w >= 900 && OK.test(x.lic) && !/logo|flag of|coat of arms|emblem|seal of|map|diagram|signature/i.test(x.title));
}
// REAL FOOTAGE (operator 11 Dec: "don't be afraid of using actual footage, especially with things like Gaza").
// Licensed Commons video only (same licence rule as photos): Palestinian outlets' CC BY uploads, IDF CC BY-SA releases,
// UN and US government public-domain footage. Talks, speeches and interviews are skipped (a talking head would put
// words on screen the script never attributed), and so are clips whose titles describe bodies or killing on camera
// (YouTube age-restricts or removes that, which ends a Short's reach). A clip is muted, cut to CLIP s from past the
// opening title cards, the bottom third cropped off (agencies burn subtitles and name tags there), and made 1080 wide H.264, so it plays in the scene's picture frame with the credit under it.
const CLIP = spec.format === 'long' ? 16 : 10;
const TALK = /\b(speaks?|speech|interview|lecture|talks?|conference|summit|podcast|debate|panel|press briefing|q&a|discusses|explains|on the war|genocide is)\b|\bcornel|finkelstein|pappe|maté\b/i;
const GORE = /\b(bodies|body of|corpse|killing|killed|martyrs?|dead|massacre|beheading|execution|graphic)\b/i;
async function searchVideo(q) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${encodeURIComponent(q + ' filetype:video')}&prop=videoinfo&viprop=url|extmetadata|size|mime|derivatives`;
  const j = await (await fetch(u, { headers: UA })).json();
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => { const v = p.videoinfo?.[0] || {}; const m = v.extmetadata || {};
    // smallest derivative that is still >= 720 high (or the original), so a runner downloads megabytes, not gigabytes
    const der = (v.derivatives || []).filter((d) => /webm/.test(d.type) && d.height >= 480).sort((a, b) => a.height - b.height);
    return { title: p.title, url: (der.find((d) => d.height >= 720) || der[der.length - 1] || {}).src || v.url, w: v.width, h: v.height, dur: +v.duration || 0,
      lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0, 60), page: v.descriptionurl, date: strip(m.DateTimeOriginal?.value).slice(0, 10) }; })
    .filter((x) => x.url && x.h >= 480 && x.dur >= CLIP + 2 && x.dur <= 900 && OK.test(x.lic) && !TALK.test(x.title) && !GORE.test(x.title));
}
// footage older than 60 days is labelled FILE FOOTAGE with its year, so a 2018 clip never reads as today's event;
// file footage only goes on background scenes, the hook gets current footage or a still (Netanyahu-Duterte 2018 clip, 11 Dec)
const old = (d) => !d || Date.now() - Date.parse(d) > 60 * 86400e3;
const clips = []; const usedV = new Set();
for (const q of [...(spec.footage_queries || []), ...(spec.image_queries || [])].slice(0, spec.format === 'long' ? 12 : 5)) {
  if (clips.length >= (spec.format === 'long' ? 8 : 3)) break;
  const keys = q.toLowerCase().split(/\s+/).filter((w) => w.length > 3 && !/^\d+$/.test(w));
  try { const r = (await searchVideo(q)).find((x) => !usedV.has(x.title) && keys.every((k) => x.title.toLowerCase().includes(k))); if (!r) { console.log(`no free footage for "${q}"`); continue; }
    usedV.add(r.title); const file = `clip-${clips.length}.mp4`, raw = `${D}/.raw-${clips.length}.webm`;
    fs.writeFileSync(raw, Buffer.from(await (await fetch(r.url, { headers: UA })).arrayBuffer()));
    const ss = Math.min(Math.max(2, r.dur * 0.2), r.dur - CLIP - 1).toFixed(1);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ss, '-i', raw, '-t', String(CLIP), '-an', '-vf', 'crop=iw:trunc(ih*0.63/2)*2:0:0,scale=1080:-2,fps=30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', `${D}/${file}`]);
    fs.rmSync(raw, { force: true });
    clips.push({ file, credit: `${old(r.date) ? 'FILE FOOTAGE' : 'Footage'}: ${r.artist || 'Wikimedia Commons'}${r.date ? `, ${r.date.slice(0, 4)}` : ''}, ${r.lic}`, old: old(r.date), page: r.page, title: r.title.replace(/^File:/, '') }); console.log(file, r.lic, r.title);
  } catch (e) { console.log(`footage failed for "${q}": ${e.message}`); }
}
const got = []; const used = new Set();
for (const q of (spec.image_queries || []).slice(0, spec.format === 'long' ? 10 : 4)) {
  // the file title must contain the key words searched for, so a search for one person never returns another
  const keys = q.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  try { const r = (await search(q)).find((x) => !used.has(x.title) && keys.every((k) => x.title.toLowerCase().includes(k))); if (!r) { console.log(`no free image for "${q}"`); continue; }
    used.add(r.title); const file = `img-${got.length}.jpg`; const buf = Buffer.from(await (await fetch(r.url, { headers: UA })).arrayBuffer());
    fs.writeFileSync(`${D}/${file}`, buf); got.push({ file, credit: `File photo: ${r.artist || 'Wikimedia Commons'}, ${r.lic}`, page: r.page, title: r.title.replace(/^File:/, '') }); console.log(file, r.lic, r.title);
  } catch (e) { console.log(`image search failed for "${q}": ${e.message}`); }
}
let k = 0;
// footage first: each clip goes to one 'auto' picture slot (a clip is never shown twice); stills fill the rest
let c = 0;
for (const sc of spec.scenes) { const v = sc.vis || {}; if (v.photo !== 'auto') continue;
  const first = sc === spec.scenes[0]; let g;
  if (c < clips.length && !(first && clips[c].old)) g = clips[c++];
  else if (c < clips.length && first) { const i = clips.findIndex((x, j) => j >= c && !x.old); if (i >= 0) { [clips[c], clips[i]] = [clips[i], clips[c]]; g = clips[c++]; } }
  g ||= got[k++ % Math.max(1, got.length)]; if (g) { v.photo = g.file; v.credit = g.credit; } else delete v.photo; }
spec.photos = got; spec.clips = clips; fs.writeFileSync(`${D}/spec.json`, JSON.stringify(spec, null, 1));
