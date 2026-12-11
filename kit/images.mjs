// Free, credited pictures from Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA only). No key, $0.
// usage: node kit/images.mjs <storyDir>   spec.image_queries -> img-N.jpg; fills vis.photo on scenes that ask for "photo": "auto"
import fs from 'node:fs'; import path from 'node:path';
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
for (const sc of spec.scenes) { const v = sc.vis || {}; if (v.photo === 'auto') { const g = got[k++ % Math.max(1, got.length)]; if (g) { v.photo = g.file; v.credit = g.credit; } else delete v.photo; } }
spec.photos = got; fs.writeFileSync(`${D}/spec.json`, JSON.stringify(spec, null, 1));
