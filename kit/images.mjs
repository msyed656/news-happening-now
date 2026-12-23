// Free, credited pictures from Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA only). No key, $0.
// usage: node kit/images.mjs <storyDir>   spec.image_queries -> img-N.jpg; fills vis.photo on scenes that ask for "photo": "auto"
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import './ai-fallback.mjs';
const D = path.resolve(process.argv[2]); const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8'));
const UA = { 'User-Agent': 'NewsHappeningNowBot/1.0 (https://github.com/msyed656/news-happening-now)' };
const OK = /^(public domain|pd|cc0|cc by(-sa)? ?[1-4]\.0|cc by(-sa)?)/i;
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
async function search(q) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1600`;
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
const TALK = /\b(speaks?|speech|remarks|address(es)?|statement|live|livestream|session|interview|lecture|talks?|conference|summit|podcast|debate|panel|press briefing|press conference|q&a|discusses|explains|on the war|genocide is)\b|\bcornel|finkelstein|pappe|maté\b/i;
const GORE = /\b(bodies|body of|corpse|killing|killed|martyrs?|dead|massacre|beheading|execution|graphic)\b/i;
async function searchVideo(q) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=${encodeURIComponent(q + ' filetype:video')}&prop=videoinfo&viprop=url|extmetadata|size|mime|derivatives`;
  const j = await (await fetch(u, { headers: UA })).json();
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => { const v = p.videoinfo?.[0] || {}; const m = v.extmetadata || {};
    // smallest derivative that is still >= 720 high (or the original), so a runner downloads megabytes, not gigabytes
    const der = (v.derivatives || []).filter((d) => /webm/.test(d.type) && d.height >= 480).sort((a, b) => a.height - b.height);
    return { title: p.title, url: (der.find((d) => d.height >= 720) || der[der.length - 1] || {}).src || v.url, w: v.width, h: v.height, dur: +v.duration || 0,
      lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0, 60), page: v.descriptionurl, date: strip(m.DateTimeOriginal?.value).slice(0, 10), desc: strip(m.ImageDescription?.value).slice(0, 400) }; })
    .filter((x) => x.url && x.h >= 480 && x.dur >= CLIP + 2 && x.dur <= 900 && OK.test(x.lic) && !TALK.test(x.title) && !GORE.test(x.title));
}
// footage older than 60 days is labelled FILE FOOTAGE with its year, so a 2018 clip never reads as today's event;
// file footage only goes on background scenes, the hook gets current footage or a still (Netanyahu-Duterte 2018 clip, 11 Dec)
const old = (d) => !d || Date.now() - Date.parse(d) > 60 * 86400e3;
// old footage of a PLACE (skyline, aerial, street, harbour) shows no event, so it may stand in after the hook, labelled
// FILE FOOTAGE with its year (15 Dec: a 2017 Minneapolis drone video sat unused while the Short showed stills)
const PLACE = /\b(skyline|aerial|drone|downtown|city ?scape|cityscape|panorama|timelapse|time-lapse|street|streets|avenue|river|harbou?r|port|bridge|square|view of|walking tour|walk|driving|skyscrapers?|coast|beach|mountains?|landscape|building|exterior|memorial|monument|capitol|cemetery|campus|headquarters|palace|cathedral|tower|park|parliament|embassy|airport|station)\b/i;
// operator 17 Dec: "if video is there use video, if not use an image". Old footage already checked as showing this
// story (DVIDS, AI-verified: x.rel) may fill any scene after the hook, labelled FILE FOOTAGE, before a photo is used
// or a clip repeats. Old clips from a general search still never fill (12 Dec police-chase rule).
const usable = (x, first) => !x.old || (!first && x.rel);
// unused current footage first, then unused older footage this scene may show
const freshest = (list, ok) => list.find((x) => ok(x) && !x.old) || list.find(ok);
const clips = []; const usedV = new Set(); const got = []; const used = new Set();
const LONG = spec.format === 'long'; const MAXCLIPS = LONG ? 48 : 14;
// a Short shows several different moments of one find (operator 15 Dec: "more videos related to the topic than images")
const SEGS = 3;
// WRONG COUNTRY / WRONG EVENT (16 Dec): "House of Representatives" found Australia's parliament and "United States Capitol"
// found the 6 Jan 2021 storming for a defence-bill Short. A picture whose title names a country, parliament or leader
// the story never mentions, or an event (riot, attack, comedy clip) the story is not about, is never used.
const STORY = [spec.title, spec.story, spec.region, ...spec.scenes.map((s) => s.text)].join(' ').toLowerCase();
const NATIONS = [...new Set([...fs.readFileSync(path.join(import.meta.dirname, 'geo', 'ne_50m_admin_0_countries.geojson'), 'utf8').matchAll(/"NAME":"([^"]+)"/g)].map((m) => m[1].toLowerCase()))]
  .filter((n) => !/^(united states|united states of america)$/.test(n))
  .concat(['australian', 'british', 'britain', 'england', 'scotland', 'scottish', 'wales', 'welsh', 'canadian', 'filipino', 'philippine', 'indian', 'pakistani', 'chinese', 'japanese', 'korean', 'german', 'french', 'italian', 'spanish', 'russian', 'ukrainian', 'israeli', 'palestinian', 'iranian', 'turkish', 'brazilian', 'mexican', 'nigerian', 'kenyan', 'irish', 'european', 'duterte', 'westminster', 'house of commons', 'house of lords', 'lok sabha', 'knesset', 'bundestag', 'new zealand', 'queensland', 'victoria', 'ontario']);
const EVENT = /\b(storming|stormed|riots?|insurrection|january 6|jan\.? 6|attacks?|shooting|protests?|explosions?|bomb\w*|fires?|floods?|earthquakes?|crash\w*|mean tweets|parody|comedy|funny|sketch|prank|trailer|music video)\b/gi;
const fits = (title) => { const t = String(title).toLowerCase().replace(/[_.-]/g, ' ');
  if (NATIONS.some((n) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t) && !STORY.includes(n))) return false;
  if (/parliament/.test(t) && !/parliament/.test(STORY)) return false;
  return ![...t.matchAll(EVENT)].some((m) => !STORY.includes(m[1].toLowerCase().slice(0, 5))); };
const keysOf = (q) => q.toLowerCase().split(/\s+/).filter((w) => w.length > 3 && !/^\d+$/.test(w));
// YouTube, OFFICIAL publishers only (15 Dec: a "CC BY" upload by a small news channel turned out to be the G20 pool
// feed re-posted with its own headline and burned captions; anyone can tick CC on footage they do not own). Allowed:
// EU institutions that publish under CC BY (licence re-checked on the video) and US federal channels (federal works are
// public domain). Recent uploads only, never speeches (TALK), and the title must name what was searched.
const PUBLISHERS = [
  [/^(european commission|european parliament|council of the eu|eu council|european council|europe by satellite)$/i, 'cc'],
  [/^(the white house|u\.?s\.? department of state|u\.?s\.? department of defense|department of defense|u\.?s\.? army|u\.?s\.? navy|u\.?s\.? air force|u\.?s\.? marine corps|u\.?s\.? coast guard|fema|noaa|nasa|nasa video|u\.?s\.? customs and border protection|national guard)$/i, 'pd'],
];
const ytOK = (() => { try { execFileSync('yt-dlp', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
async function searchYouTube(q) {
  if (!ytOK) return [];
  let list = [];
  try { list = JSON.parse(execFileSync('yt-dlp', ['--flat-playlist', '--playlist-end', '15', '-J', `ytsearch15:${q}`], { maxBuffer: 64e6, timeout: 90000 })).entries || []; }
  catch (e) { console.log(`youtube search failed for "${q}"`); return []; }
  const out = [];
  for (const e of list) {
    const ch = e.channel || e.uploader || ''; const pub = PUBLISHERS.find(([re]) => re.test(ch.trim()));
    if (out.length >= 3 || !e.id || !pub) continue; const page = `https://www.youtube.com/watch?v=${e.id}`;
    let m; try { m = JSON.parse(execFileSync('yt-dlp', ['-J', '--no-warnings', page], { maxBuffer: 64e6, timeout: 90000 })); } catch { continue; }
    if (pub[1] === 'cc' && !/creative commons/i.test(m.license || '')) continue;
    const date = m.upload_date ? `${m.upload_date.slice(0, 4)}-${m.upload_date.slice(4, 6)}-${m.upload_date.slice(6, 8)}` : '';
    if (!date || Date.now() - Date.parse(date) > 21 * 86400e3) continue; // news footage must be from the last 3 weeks
    out.push({ yt: true, title: m.title, url: page, h: m.height || 720, dur: +m.duration || 0, lic: pub[1] === 'cc' ? 'CC BY' : 'Public domain (US government)', artist: ch.slice(0, 60), page, date });
  }
  return out.filter((x) => x.dur >= CLIP + 2 && x.dur <= 3600 && !TALK.test(x.title) && !GORE.test(x.title));
}
// DVIDS (17 Dec): US military / government newsroom footage, public domain as US government work. Free key
// (DVIDS_API_KEY). Skipped when the description notes copyright, courtesy or permission material. Matched on its title
// and keywords like every other source.
const DVK = (process.env.DVIDS_API_KEY || '').trim();
const DVNO = /copyright|copyrighted|courtesy of|used with permission|all rights reserved|restricted|not for release|licensed/i;
async function relevant(items, subj) {
  const K = process.env.GEMINI_API_KEY; if (!items.length) return new Set(); if (!K) return new Set();
  // gemini-3.5-flash judges this right where flash-lite passed a state-legislature clip for the US House (17 Dec)
  for (const model of ['gemini-3.5-flash', process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite']) try { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': K }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `NEWS STORY: ${spec.title}\n${String(spec.story || '').slice(0, 600)}\n\nFOOTAGE CLIPS:\n${items.map((t, i) => `${i}. ${t}`).join('\n')}\n\nAct as a strict TV news editor. Which clips would you actually cut into a report on THIS story? YES for clips of its own people, its own event, or the very thing it is about; also YES for older file footage of the same place or the same kind of event (tankers or naval forces in the same strait, earlier strike damage in the same city, the same leader at another event), because it is labelled FILE FOOTAGE. NO for the same city, building, base or agency at an unrelated event (a ceremony, flyover, sports, morale visit, retirement, construction), for a different place or institution with a similar name, and when unsure. ${subj ? `Each clip is meant to show \"${subj}\" exactly as it appears in THIS story: YES only if it clearly shows that same person, place or institution (an earlier event of the same person is fine); NO for a different person, a state legislature, another country or any institution that only shares a similar name. ` : ''}Return ONLY JSON: {"keep":[indices]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    const j = await r.json(); if (!r.ok) { console.log(`relevance ${model}: HTTP ${r.status}`); continue; } return new Set(JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/^```(json)?|```$/gm, '')).keep || []);
  } catch (e) { console.log(`relevance ${model}: ${e.message}`); }
  return new Set(); // no answer -> the clip is not used (never guess relevance)
}
// ONE relevance call for all clips of a video (23 Dec, free AI allowance): every planned search runs first, and all its
// hits are judged together (60 at a time). A search not planned here is judged on its own, at most 3 times.
const dvHits = async (q) => { const j = await (await fetch(`https://api.dvidshub.net/search?api_key=${encodeURIComponent(DVK)}&q=${encodeURIComponent(q)}&type[]=video&max_results=15&sort=date`, { headers: UA })).json();
  return (j.results || []).filter((x) => x.category === 'B-Roll' && x.duration >= CLIP + 2 && x.duration <= 1800 && !TALK.test(x.title) && !GORE.test(x.title)).slice(0, 8); };
const dvLabel = (x) => `${x.title}: ${String(x.short_description || '').slice(0, 300)}`;
const verdict = new Map(); let extraJudge = 3; let oldChecks = LONG ? 8 : 3; // unchecked old clips are never shown
async function judgeAll(queries) {
  if (!DVK) return; const all = new Map();
  for (const q of new Set(queries.filter(Boolean))) for (const h of await dvHits(q).catch(() => [])) all.set(h.id, h);
  const list = [...all.values()]; for (let i = 0; i < list.length; i += 60) { const part = list.slice(i, i + 60); const keep = await relevant(part.map(dvLabel)); part.forEach((h, k) => verdict.set(h.id, keep.has(k))); }
  console.log(`dvids: ${list.length} clips judged together, ${[...verdict.values()].filter(Boolean).length} on topic`);
}
async function searchDVIDS(q) {
  if (!DVK) return [];
  try {
    const out = [];
    // raw B-roll only (features and packages carry their own story and narration), then Gemini keeps only clips that
    // show the story's own people, place, objects or event (17 Dec test: a Marine band retirement and a base boxing
    // feature matched "Minot Air Force Base" for a UFO-email Short)
    const hits = await dvHits(q); const fresh = hits.filter((h) => !verdict.has(h.id));
    if (fresh.length && extraJudge-- > 0) { const keep = await relevant(fresh.map(dvLabel)); fresh.forEach((h, i) => verdict.set(h.id, keep.has(i))); }
    for (const h of hits.filter((x) => verdict.get(x.id))) {
      const a = (await (await fetch(`https://api.dvidshub.net/asset?api_key=${encodeURIComponent(DVK)}&id=${encodeURIComponent(h.id)}`, { headers: UA })).json()).results; if (!a || DVNO.test(a.description || '')) continue;
      const f = (a.files || []).filter((x) => /mp4/.test(x.type) && x.height >= 480).sort((x, y) => Math.abs(x.height - 720) - Math.abs(y.height - 720))[0]; if (!f) continue;
      out.push({ dv: true, title: a.title, url: f.src, h: f.height, dur: +a.duration || 0, lic: 'Public domain (US government, DVIDS)', artist: (a.unit_name || 'DVIDS').slice(0, 60), page: a.url, date: String(a.date || '').slice(0, 10) });
    }
    return out;
  } catch (e) { console.log(`dvids search failed for "${q}": ${e.message}`); return []; }
}
// the file title must contain every key word searched for, so a search for one person never returns another
async function getClip(q, subj = false) {
  if (clips.length >= MAXCLIPS) return null; const keys = keysOf(q); if (!keys.length) return null;
  const match = (x) => !usedV.has(x.title) && keys.every((k) => x.title.toLowerCase().includes(k)) && fits(x.title);
  // MORE ON-TOPIC FOOTAGE (operator 17 Dec: "more relevant videos ... if they are related to the topic"): when no title
  // names every key word, a 3+ word query may drop ONE word, but never its first (the place or subject, write.mjs puts
  // it first), and the clip must still pass fits(). "Gaza aid trucks" can return "Gaza aid convoy", never "aid trucks Sudan".
  const near = (x) => keys.length >= 3 && !usedV.has(x.title) && fits(x.title) && x.title.toLowerCase().includes(keys[0])
    && keys.filter((k) => x.title.toLowerCase().includes(k)).length >= keys.length - 1;
  try { const found = await searchVideo(q); let r = found.find(match); if (!r) r = (await searchYouTube(q)).find(match);
    const dv = r ? [] : await searchDVIDS(q); if (!r) r = dv.find((x) => !usedV.has(x.title) && fits(x.title)) || found.find(near); // DVIDS clips are already AI-checked for relevance
    if (!r) { console.log(`no free footage for "${q}"`); return null; }
    // older Commons/YouTube footage may fill scenes only once the same strict editor check says it shows this story
    if (!r.dv && old(r.date)) r.relOK = oldChecks-- > 0 && (await relevant([`${r.title.replace(/^File:/, '').replace(/\.\w+$/, '')}${r.desc ? `: ${r.desc}` : ''}`], subj ? q : null)).has(0);
    if (r.relOK !== undefined) console.log(`relevance ${r.relOK ? "YES" : "NO "} (old) ${r.title}`);
    usedV.add(r.title); const n0 = clips.length, raw = `${D}/.raw-${n0}${r.yt || r.dv ? '.mp4' : '.webm'}`;
    if (r.yt) execFileSync('yt-dlp', ['-q', '--no-warnings', '--js-runtimes', 'node', '-f', 'bv*[height<=720][ext=mp4]/bv*[height<=720]/b[height<=720]/b', '--download-sections', `*0-${Math.min(r.dur, 240)}`, '--force-keyframes-at-cuts', '-o', raw, r.page], { stdio: 'ignore', timeout: 300000 });
    else fs.writeFileSync(raw, Buffer.from(await (await fetch(r.url, { headers: UA })).arrayBuffer()));
    const len = r.yt ? Math.min(r.dur, 240) : r.dur;
    // SEGS different moments spread through the clip (past its opening title cards), each its own scene clip
    const segs = r.dv ? 1 : Math.max(1, Math.min(SEGS, Math.floor((len - 3) / (CLIP + 2))));
    let first = null;
    for (let s = 0; s < segs && clips.length < MAXCLIPS; s++) {
      const ss = Math.min(Math.max(2, len * (0.15 + 0.7 * s / Math.max(1, segs))), len - CLIP - 1).toFixed(1);
      const file = `clip-${clips.length}.mp4`;
      try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ss, '-i', raw, '-t', String(CLIP), '-an', '-vf', 'crop=iw:trunc(ih*0.63/2)*2:0:0,scale=1080:-2,fps=30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', `${D}/${file}`]); }
      catch { continue; }
      const g = { file, credit: `${old(r.date) ? 'FILE FOOTAGE' : 'Footage'}: ${r.artist || 'Wikimedia Commons'}${r.date ? `, ${r.date.slice(0, 4)}` : ''}, ${r.lic}`, old: old(r.date), rel: !!(r.dv || r.relOK), page: r.page, title: r.title.replace(/^File:/, ''), q, seg: s };
      clips.push(g); first ||= g; console.log(file, r.lic, r.title, `@${ss}s`);
    }
    fs.rmSync(raw, { force: true }); return first;
  } catch (e) { console.log(`footage failed for "${q}": ${e.message}`); return null; }
}
async function getPhoto(q) {
  const keys = keysOf(q); if (!keys.length) return null;
  try { const r = (await search(q)).find((x) => !used.has(x.title) && keys.every((k) => x.title.toLowerCase().includes(k)) && fits(x.title)); if (!r) { console.log(`no free image for "${q}"`); return null; }
    used.add(r.title); const file = `img-${got.length}.jpg`; fs.writeFileSync(`${D}/${file}`, Buffer.from(await (await fetch(r.url, { headers: UA })).arrayBuffer()));
    const g = { file, credit: `File photo: ${r.artist || 'Wikimedia Commons'}, ${r.lic}`, page: r.page, title: r.title.replace(/^File:/, ''), q }; got.push(g); console.log(file, r.lic, r.title); return g;
  } catch (e) { console.log(`image search failed for "${q}": ${e.message}`); return null; }
}
const taken = new Set(); const set = (v, g) => { v.photo = g.file; v.credit = g.credit; taken.add(g.file); if (/\.mp4$/.test(g.file)) use(g.file); };
// a clip plays at most twice in one video (17 Dec test: one strike clip filled four scenes)
const uses = new Map(); const reuse = (list, j) => { const ok = list.filter((x) => (uses.get(x.file) || 0) < 2); return ok.length ? ok[j % ok.length] : null; };
const use = (f) => uses.set(f, (uses.get(f) || 0) + 1);
// 1) operator 11 Dec: "show images or video of the person or thing you are talking about". A scene that names its
// subject ("see") gets that subject: footage of it first, else a photo of it. One subject keeps one picture across
// scenes only after its other finds are used up, so a person named in five scenes is shown five ways where possible.
await judgeAll([...spec.scenes.map((x) => x.vis?.photo === 'auto' && x.vis.see && String(x.vis.see).trim()), ...(spec.footage_queries || []), ...(spec.image_queries || [])].slice(0, LONG ? 80 : 20));
const bySee = new Map();
for (const sc of spec.scenes) { const v = sc.vis || {}; if (v.photo !== 'auto' || !v.see) continue;
  const q = String(v.see).trim(); const first = sc === spec.scenes[0]; const have = bySee.get(q) || []; bySee.set(q, have);
  // order: unused CURRENT footage or photo of the subject -> a new find (current footage, else a photo) -> the subject's
  // photo again -> old footage, labelled FILE FOOTAGE and never on the hook. A person's 2018 state visit is a worse
  // picture of them than their portrait (Netanyahu-Duterte clip, 11 Dec).
  let g = have.find((x) => !taken.has(x.file) && usable(x, first));
  if (!g && have.length < 4) { const c = await getClip(q, true); if (c) have.push(c); if (c && usable(c, first)) g = c; else { g = await getPhoto(q); if (g) have.push(g); } }
  const fine = (x) => !/\.mp4$/.test(x.file) || !x.old || x.rel; // an unchecked old clip is never shown
  g ||= have.find((x) => !x.old) || (!first && have.find((x) => !taken.has(x.file) && fine(x))) || (!first && have.find(fine));
  if (g) set(v, g); }
// 2) the story-wide pool fills the rest: footage first (a clip is shown once), then photos
for (const q of [...(spec.footage_queries || []), ...(spec.image_queries || [])].slice(0, LONG ? 28 : 13)) { if (clips.length >= MAXCLIPS) break; await getClip(q); }
for (const q of (spec.image_queries || []).slice(0, LONG ? 10 : 4)) await getPhoto(q);
let k = 0;
for (const sc of spec.scenes) { const v = sc.vis || {}; if (v.photo !== 'auto') continue;
  const first = sc === spec.scenes[0];
  // old footage from a GENERAL search is never filler: a "Wisconsin police car" search gave a 2025 police chase for a
  // 2026 mosque shooting (12 Dec). Old clips appear only as their named subject (step 1); the pool uses current footage.
  const g = freshest(clips, (x) => !taken.has(x.file) && usable(x, first)) || got.find((x) => !taken.has(x.file)) || got[k++ % Math.max(1, got.length)];
  if (g) set(v, g); else delete v.photo; }
// VIDEO OVER PHOTOS (operator 15 Dec): a scene still on a photo takes an unused clip of the SAME subject, or current
// footage of the story; old place footage only replaces a photo that is itself a place picture (not a person).
for (const sc of spec.scenes) { const v = sc.vis || {}; if (!v.photo || /\.mp4$/.test(v.photo)) continue;
  const first = sc === spec.scenes[0]; const same = (x) => v.see && x.q === String(v.see).trim();
  const ph = got.find((x) => x.file === v.photo); const placePic = ph && PLACE.test(ph.title);
  const g = clips.find((x) => !taken.has(x.file) && (!x.old || (!first && x.rel)) && same(x)) || clips.find((x) => !taken.has(x.file) && !x.old) || clips.find((x) => !taken.has(x.file) && !first && x.rel) || (placePic && clips.find((x) => !taken.has(x.file) && usable(x, first)));
  if (g) set(v, g); }
// LONG: list / versus scenes have no picture of their own, so the story's footage plays behind them
if (LONG) { const cur = clips.filter((x) => usable(x, false)); let j = 0;
  for (const sc of spec.scenes) { const v = sc.vis || {}; if (!['list', 'versus'].includes(v.type) || v.photo || sc === spec.scenes[0]) continue;
    const g = freshest(cur, (x) => !taken.has(x.file)) || reuse(cur, j++); if (g) { v.bg = g.file; taken.add(g.file); use(g.file); v.credit = g.credit; } } }
// Shorts: number / quote / list / versus scenes hide their side picture in portrait, so they get the story's
// footage playing BEHIND the graphic instead (vis.bg), unused clips first. Maps and the outro stay clean.
if (!LONG) { const cur = clips.filter((x) => usable(x, false)); let j = 0;
  for (const sc of spec.scenes) { const v = sc.vis || {}; if (['map', 'outro'].includes(v.type)) continue;
    if (['headline', 'photo'].includes(v.type) && v.photo) continue;
    if (v.photo && /\.mp4$/.test(v.photo)) { v.bg = v.photo; continue; }
    const pool = sc === spec.scenes[0] ? cur.filter((x) => !x.old) : cur;
    const g = freshest(pool, (x) => !taken.has(x.file)) || reuse(pool, j++);
    if (g) { v.bg = g.file; taken.add(g.file); use(g.file); v.credit = g.credit; } } }
spec.photos = got; spec.clips = clips; fs.writeFileSync(`${D}/spec.json`, JSON.stringify(spec, null, 1));
