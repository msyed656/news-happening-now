// Free, credited pictures from Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA only). No key, $0.
// usage: node kit/images.mjs <storyDir>   spec.image_queries -> img-N.jpg; fills vis.photo on scenes that ask for "photo": "auto"
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import './ai-fallback.mjs'; import { check } from './picture-check.mjs';
const D = path.resolve(process.argv[2]); const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8'));
const UA = { 'User-Agent': 'NewsHappeningNowBot/1.0 (https://github.com/msyed656/news-happening-now)' };
const OK = /^(public domain|pd|cc0|cc by(-sa)? ?[1-4]\.0|cc by(-sa)?)/i;
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&(quot|#0?39|nbsp);/g, ' ').replace(/\s+/g, ' ').trim();
// 1 Jan 2027: about half of all searches were refused at random for hours, so many short waits beat a few long ones.
// Wikimedia answers "busy" with status 200 and no results: wait and ask again instead of reading it as "nothing found"
async function commons(u) {
  for (let i = 0; ; i++) { const r = await fetch(u + '&maxlag=10', { headers: UA }); let j = {}; try { j = await r.json(); } catch { /* html error page */ }
    if (r.ok && !j.error) return j; if (i >= 9) throw new Error(`Commons busy (${j.error?.code || r.status})`); await new Promise((s) => setTimeout(s, r.status === 429 ? 10000 : Math.min(1200 * (i + 1), 5000))); }
}
async function search(q) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1600`;
  const j = await commons(u);
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => { const ii = p.imageinfo?.[0] || {}; const m = ii.extmetadata || {};
    return { title: p.title, thumb: String(ii.thumburl || ii.url).replace(/(\/(?:loss(?:y|less)-)?(?:page\d+-)?)\d+px-(?=[^/]*$)/, '$1330px-'), desc: strip(m.ImageDescription?.value).slice(0, 400), date: strip(m.DateTimeOriginal?.value).slice(0, 20), url: ii.thumburl || ii.url, w: ii.width, h: ii.height, mime: ii.mime, lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0, 60), page: ii.descriptionurl }; })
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
async function searchVideoPage(gsr) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=50&${gsr}&prop=videoinfo&viprop=url|extmetadata|size|mime|derivatives&viurlwidth=330`;
  const j = await commons(u);
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => { const v = p.videoinfo?.[0] || {}; const m = v.extmetadata || {};
    // smallest derivative that is still >= 720 high (or the original), so a runner downloads megabytes, not gigabytes
    const der = (v.derivatives || []).filter((d) => /webm/.test(d.type) && d.height >= 480).sort((a, b) => a.height - b.height);
    return { title: p.title, thumb: v.thumburl, url: (der.find((d) => d.height >= 720) || der[der.length - 1] || {}).src || v.url, w: v.width, h: v.height, dur: +v.duration || 0,
      lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0, 60), page: v.descriptionurl, date: strip(m.DateTimeOriginal?.value).slice(0, 10), desc: strip(m.ImageDescription?.value).slice(0, 400) }; })
    .filter((x) => x.url && x.h >= 480 && x.dur >= CLIP + 2 && x.dur <= 900 && OK.test(x.lic) && !TALK.test(x.title) && !GORE.test(x.title));
}
// best match first, then the NEWEST clips naming the same words (24 Dec: only the top 40 matches were ever seen, so the same
// 2025 Trump clip came back every time while this week's clips were never found). Stops at the first page with a fit.
async function searchVideo(q, fit = () => true) {
  const all = []; const seen = new Set(); const names = isTrump(q) ? ['trump'] : keysOf(q); const title = names.map((k) => `intitle:"${k.replace(/"/g, '')}"`).join(' ');
  const newest = (n) => `gsrsort=create_timestamp_desc&gsroffset=${n}&gsrsearch=${encodeURIComponent(`${title} filetype:video`)}`; const best = `gsrsearch=${encodeURIComponent(q + ' filetype:video')}`;
  for (const g of isTrump(q) ? [newest(0), newest(50), newest(100), best] : [best, newest(0), newest(50)]) { const page = await searchVideoPage(g); for (const x of page) if (!seen.has(x.title)) { seen.add(x.title); all.push(x); } if (page.some(fit)) break; }
  return all;
}
// White House clips are titled "President Trump ...", never "Donald Trump": a clip OF him starts with his name
// of several fitting clips, take the one closest to the story: shared words first, the same action (a signing for a
// signing), then plain shots of him; promos and round tables, which mostly show other people, last (24 Dec test)
const stem = (t) => new Set(String(t).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !/^(president|trump|donald|webm|with|from|after|that|this|says|shorts)$/.test(w)).map((w) => w.replace(/(ing|ed|s)$/, '')));
const closeness = (title) => { const t = stem(title.replace(/^File:/, '')); const st = stem(`${spec.title} ${spec.story || ''}`); let n = 0; for (const w of t) if (st.has(w)) n += 3;
  if (/\b(signs?|greets?|departs?|departure|arriv\w+|gaggles?|welcomes?|meets?|walks?|boards?)\b/i.test(title)) n += 2; if (/accounts|round ?table|message|launch|announce\w* video|promo|\bad\b|testimon|highlights|tribute/i.test(title)) n -= 4; return n; };
const closest = (list) => list.map((x, i) => ({ x, i, n: closeness(x.title) })).sort((a, b) => b.n - a.n || a.i - b.i)[0]?.x;
const isTrump = (q) => /^(president )?(donald (j\.? )?)?trump$/i.test(String(q).trim());
const TRUMP = /^(File:)?(President )?(Donald (J\.? )?)?Trump\b(?!'s)/i;
const names = (q, x) => isTrump(q) ? TRUMP.test(x.title) : keysOf(q).every((k) => x.title.toLowerCase().includes(k));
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
// NO REPEATS ACROSS VIDEOS (operator 24 Dec: "you keep using the same video of trump, use a different one next time":
// one 2025 signing clip was in 9 of 60 videos). A clip shown in any video of the last 7 days is not used again; when
// nothing else fits, the scene gets a photo. Photos prefer one not shown lately, but may repeat (few portraits exist).
const recentV = new Set(), recentP = new Set(); const plain = (t) => { let x = String(t || ''); try { x = decodeURIComponent(x); } catch { /* keep */ } return x.replace(/^File:/, '').replace(/_/g, ' ').trim().toLowerCase(); };
{ const root = process.env.STORIES_DIR || path.resolve(import.meta.dirname, '..', 'stories'); const since = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);
  for (const day of fs.existsSync(root) ? fs.readdirSync(root) : []) { if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < since) continue;
    for (const v of fs.readdirSync(path.join(root, day))) { const dir = path.join(root, day, v); if (path.resolve(dir) === D) continue;
      try { const j = JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8')); const shown = JSON.stringify(j.scenes || []); for (const c of j.clips || []) if (shown.includes(`"${c.file}"`)) recentV.add(plain(c.title)); for (const c of j.photos || []) if (shown.includes(`"${c.file}"`)) recentP.add(plain(c.title)); } catch { /* no spec */ } } }
  console.log(`shown in the last 7 days: ${recentV.size} clips (not used again), ${recentP.size} photos`); }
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
    out.push({ yt: true, title: m.title, thumb: m.thumbnail, desc: String(m.description || '').slice(0, 300), url: page, h: m.height || 720, dur: +m.duration || 0, lic: pub[1] === 'cc' ? 'CC BY' : 'Public domain (US government)', artist: ch.slice(0, 60), page, date });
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
// EVERY PICTURE IS LOOKED AT (operator 1 Jan 2027, picture-check.mjs): all searches run first, the best few finds of each are
// judged together, and only approved ones are ever downloaded. seenAs: "title|search" -> kind when approved, '' when not.
const seenAs = new Map(); const kid = (x, q) => `${plain(x.title)}|${q}`; const passed = (x, q) => seenAs.get(kid(x, q));
const sayOf = (q) => spec.scenes.find((s) => s.vis?.see && String(s.vis.see).trim() === q)?.text;
async function look(list) { const todo = list.filter(({ x, q }) => !seenAs.has(kid(x, q))); if (!todo.length) return;
  const ok = await check({ title: spec.title, text: spec.story, tone: spec.tone }, todo.map(({ x, q, video }) => ({ title: x.title.replace(/^File:/, ''), desc: x.desc, date: x.date, thumb: x.thumb, q, say: sayOf(q), video })), 12);
  todo.forEach(({ x, q }, i) => seenAs.set(kid(x, q), x.loose && ok.get(i) === 'portrait' ? '' : ok.get(i) || '')); }
// a failed search is forgotten, so it may be tried again later
const memo = (f) => { const m = new Map(); return (q) => { if (!m.has(q)) m.set(q, f(q).catch((e) => { m.delete(q); console.log(`search failed for "${q}": ${e.message}`); return []; })); return m.get(q); }; };
// the finds worth judging: title fits the search, not shown lately first
// Every picture is looked at now, so a place or thing may also come from a file that names only part of the search ("Igreja em
// Mocambique" for "Mozambique chapel"). Such a loose find is never used for a person: a face cannot be checked without the name.
const photoPool = memo(async (q) => { const hits = (await search(q)).filter((x) => fits(x.title)); const a = hits.filter((x) => (isTrump(q) ? /\b(donald (j\.? )?|president )trump\b(?!,? jr)/i.test(x.title) : names(q, x))); const key = keysOf(q)[0];
  const loose = isTrump(q) ? [] : hits.filter((x) => !a.includes(x) && `${x.title} ${x.desc}`.toLowerCase().includes(key)).map((x) => ({ ...x, loose: true }));
  return [...a.filter((x) => !recentP.has(plain(x.title))), ...a.filter((x) => recentP.has(plain(x.title))), ...loose].slice(0, LONG ? 4 : 6); });
const clipPool = memo(async (q) => { const keys = keysOf(q); const fresh = (x) => !recentV.has(plain(x.title)) && fits(x.title); const match = (x) => fresh(x) && names(q, x);
  // MORE ON-TOPIC FOOTAGE (operator 17 Dec): a 3+ word search may drop ONE word, but never its first (the place or subject)
  const near = (x) => keys.length >= 3 && fresh(x) && x.title.toLowerCase().includes(keys[0]) && keys.filter((k) => x.title.toLowerCase().includes(k)).length >= keys.length - 1;
  const found = await searchVideo(q, match); let m = found.filter(match); if (isTrump(q)) m = m.map((x, i) => ({ x, i, n: closeness(x.title) })).sort((a, b) => b.n - a.n || a.i - b.i).map((o) => o.x);
  return [...m, ...found.filter((x) => !m.includes(x) && near(x))].slice(0, isTrump(q) ? 8 : 3); });
async function lookAll(queries) { const list = [];
  for (const q of new Set(queries.filter((x) => x && keysOf(x).length))) { const [ph, cl] = await Promise.all([photoPool(q), clipPool(q)]); list.push(...ph.map((x) => ({ x, q })), ...cl.map((x) => ({ x, q, video: true }))); }
  await look(list); console.log(`pictures: ${list.length} looked at, ${list.filter(({ x, q }) => passed(x, q)).length} approved`); }
const dvLabel = (x) => `${x.title}: ${String(x.short_description || '').slice(0, 300)}`;
const verdict = new Map(); let extraJudge = 3;
// military clips that pass on their words are looked at too ("Air Force Trials" came back for the Ukrainian army)
const dvThumb = (h) => [h.thumbnail, h.thumbnail?.url, h.image, h.thumb_url].find((u) => /^https?:/.test(typeof u === 'string' ? u : ''));
async function lookDV(hits) { const list = hits.filter((h) => dvThumb(h)); if (list.length < hits.length) console.log(`dvids: ${hits.length - list.length} clips have no still, judged on words only`); if (!list.length) return;
  const ok = await check({ title: spec.title, text: spec.story, tone: spec.tone }, list.map((h) => ({ title: h.title, desc: h.short_description, date: h.date, thumb: dvThumb(h), q: h.q, say: sayOf(h.q), video: true })), 12); list.forEach((h, i) => verdict.set(h.id, ok.get(i) || false)); }
async function judgeAll(queries) {
  if (!DVK) return; const all = new Map();
  for (const q of new Set(queries.filter(Boolean))) for (const h of await dvHits(q).catch(() => [])) if (!all.has(h.id)) all.set(h.id, { ...h, q });
  const list = [...all.values()]; for (let i = 0; i < list.length; i += 60) { const part = list.slice(i, i + 60); const keep = await relevant(part.map(dvLabel)); part.forEach((h, k) => verdict.set(h.id, keep.has(k))); }
  await lookDV(list.filter((h) => verdict.get(h.id)));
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
    if (fresh.length && extraJudge-- > 0) { const keep = await relevant(fresh.map(dvLabel)); fresh.forEach((h, i) => verdict.set(h.id, keep.has(i))); await lookDV(fresh.filter((h) => verdict.get(h.id)).map((h) => ({ ...h, q }))); }
    for (const h of hits.filter((x) => verdict.get(x.id))) {
      const a = (await (await fetch(`https://api.dvidshub.net/asset?api_key=${encodeURIComponent(DVK)}&id=${encodeURIComponent(h.id)}`, { headers: UA })).json()).results; if (!a || DVNO.test(a.description || '')) continue;
      const f = (a.files || []).filter((x) => /mp4/.test(x.type) && x.height >= 480).sort((x, y) => Math.abs(x.height - 720) - Math.abs(y.height - 720))[0]; if (!f) continue;
      out.push({ dv: true, kind: typeof verdict.get(h.id) === 'string' ? verdict.get(h.id) : 'view', title: a.title, url: f.src, h: f.height, dur: +a.duration || 0, lic: 'Public domain (US government, DVIDS)', artist: (a.unit_name || 'DVIDS').slice(0, 60), page: a.url, date: String(a.date || '').slice(0, 10) });
    }
    return out;
  } catch (e) { console.log(`dvids search failed for "${q}": ${e.message}`); return []; }
}
// the file title must contain every key word searched for, so a search for one person never returns another
async function getClip(q, subj = false) {
  if (clips.length >= MAXCLIPS) return null; const keys = keysOf(q); if (!keys.length) return null;
  try { const found = await clipPool(q); const free = (x) => !usedV.has(x.title);
    if (found.length) await look(found.map((x) => ({ x, q, video: true }))); // nothing to do when lookAll already saw them
    let r = found.find((x) => free(x) && passed(x, q));
    if (!r) { const yt = (await searchYouTube(q)).filter((x) => free(x) && !recentV.has(plain(x.title)) && names(q, x) && fits(x.title)); await look(yt.map((x) => ({ x, q, video: true }))); r = yt.find((x) => passed(x, q)); }
    if (!r) r = (await searchDVIDS(q)).find((x) => free(x) && !recentV.has(plain(x.title)) && fits(x.title));
    if (!r) { console.log(`no fitting free footage for "${q}"`); return null; }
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
      const g = { file, credit: `${old(r.date) ? 'FILE FOOTAGE' : 'Footage'}: ${r.artist || 'Wikimedia Commons'}${r.date ? `, ${r.date.slice(0, 4)}` : ''}, ${r.lic}`, old: old(r.date), rel: true, kind: r.kind || passed(r, q), page: r.page, title: r.title.replace(/^File:/, ''), q, seg: s };
      clips.push(g); first ||= g; console.log(file, r.lic, r.title, `@${ss}s`);
    }
    fs.rmSync(raw, { force: true }); return first;
  } catch (e) { console.log(`footage failed for "${q}": ${e.message}`); return null; }
}
async function getPhoto(q) {
  const keys = keysOf(q); if (!keys.length) return null;
  try { const pool = await photoPool(q); await look(pool.map((x) => ({ x, q }))); const r = pool.find((x) => !used.has(x.title) && passed(x, q)); if (!r) { console.log(`no fitting free image for "${q}"`); return null; }
    used.add(r.title); const file = `img-${got.length}.jpg`; fs.writeFileSync(`${D}/${file}`, Buffer.from(await (await fetch(r.url, { headers: UA })).arrayBuffer()));
    const g = { file, credit: `File photo: ${r.artist || 'Wikimedia Commons'}, ${r.lic}`, page: r.page, title: r.title.replace(/^File:/, ''), q, kind: passed(r, q), whole: passed(r, q) === 'portrait' && r.h > r.w * 0.9 }; got.push(g); console.log(file, r.lic, r.title); return g;
  } catch (e) { console.log(`image search failed for "${q}": ${e.message}`); return null; }
}
const taken = new Set(); const set = (v, g) => { v.photo = g.file; v.credit = g.credit; if (g.whole) v.whole = true; else delete v.whole; taken.add(g.file); if (/\.mp4$/.test(g.file)) use(g.file); };
// a clip plays at most twice in one video (17 Dec test: one strike clip filled four scenes)
const uses = new Map(); const reuse = (list, j) => { const ok = list.filter((x) => (uses.get(x.file) || 0) < 2); return ok.length ? ok[j % ok.length] : null; };
const use = (f) => uses.set(f, (uses.get(f) || 0) + 1);
// 1) operator 11 Dec: "show images or video of the person or thing you are talking about". A scene that names its
// subject ("see") gets that subject: footage of it first, else a photo of it. One subject keeps one picture across
// scenes only after its other finds are used up, so a person named in five scenes is shown five ways where possible.
const wanted = [...spec.scenes.map((x) => x.vis?.photo === 'auto' && x.vis.see && String(x.vis.see).trim()), ...(spec.footage_queries || []), ...(spec.image_queries || [])].slice(0, LONG ? 80 : 20);
await judgeAll(wanted); await lookAll(wanted);
// a picture of a person only fills a scene that is about that person (or a story that is), never somebody else's sentence
const mayFill = (x, sc) => x.kind !== 'portrait' || `${spec.title} ${sc.text}`.toLowerCase().includes(keysOf(x.q).pop() || '-');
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
// scenes still without a picture take the other approved photos of this story before anything repeats
const short_of = () => spec.scenes.filter((sc) => sc.vis?.photo === 'auto').length - [...got, ...clips].filter((x) => !taken.has(x.file)).length;
for (const q of new Set(wanted.filter(Boolean))) { const pool = await photoPool(q); for (const x of pool) { if (short_of() <= 0) break; if (!used.has(x.title) && passed(x, q) && passed(x, q) !== 'portrait') await getPhoto(q); } }
let k = 0;
for (const sc of spec.scenes) { const v = sc.vis || {}; if (v.photo !== 'auto') continue;
  const first = sc === spec.scenes[0];
  // old footage from a GENERAL search is never filler: a "Wisconsin police car" search gave a 2025 police chase for a
  // 2026 mosque shooting (12 Dec). Old clips appear only as their named subject (step 1); the pool uses current footage.
  const again = got.filter((x) => mayFill(x, sc) && spec.scenes.filter((o) => o.vis?.photo === x.file).length < 2); // a photo shows at most twice
  const g = freshest(clips, (x) => !taken.has(x.file) && usable(x, first) && mayFill(x, sc)) || got.find((x) => !taken.has(x.file) && mayFill(x, sc)) || again[k++ % Math.max(1, again.length)];
  if (g) set(v, g); else delete v.photo; }
// VIDEO OVER PHOTOS (operator 15 Dec): a scene still on a photo takes an unused clip of the SAME subject, or current
// footage of the story; old place footage only replaces a photo that is itself a place picture (not a person).
for (const sc of spec.scenes) { const v = sc.vis || {}; if (!v.photo || /\.mp4$/.test(v.photo)) continue;
  const first = sc === spec.scenes[0]; const same = (x) => v.see && x.q === String(v.see).trim();
  const ph = got.find((x) => x.file === v.photo); const placePic = ph && PLACE.test(ph.title);
  const g = clips.find((x) => !taken.has(x.file) && (!x.old || (!first && x.rel)) && same(x)) || clips.find((x) => !taken.has(x.file) && !x.old && mayFill(x, sc)) || clips.find((x) => !taken.has(x.file) && !first && x.rel && mayFill(x, sc)) || (placePic && clips.find((x) => !taken.has(x.file) && usable(x, first) && mayFill(x, sc)));
  if (g) set(v, g); }
// LONG: list / versus scenes have no picture of their own, so the story's footage plays behind them
if (LONG) { const cur = clips.filter((x) => usable(x, false)); let j = 0;
  for (const sc of spec.scenes) { const v = sc.vis || {}; if (!['list', 'versus'].includes(v.type) || v.photo || sc === spec.scenes[0]) continue;
    const own = cur.filter((x) => mayFill(x, sc)); const g = freshest(own, (x) => !taken.has(x.file)) || reuse(own, j++); if (g) { v.bg = g.file; taken.add(g.file); use(g.file); v.credit = g.credit; } } }
// Shorts: number / quote / list / versus scenes hide their side picture in portrait, so they get the story's
// footage playing BEHIND the graphic instead (vis.bg), unused clips first. Maps and the outro stay clean.
if (!LONG) { const cur = clips.filter((x) => usable(x, false)); let j = 0;
  for (const sc of spec.scenes) { const v = sc.vis || {}; if (['map', 'outro'].includes(v.type)) continue;
    if (['headline', 'photo'].includes(v.type) && v.photo) continue;
    if (v.photo && /\.mp4$/.test(v.photo)) { v.bg = v.photo; continue; }
    const pool = (sc === spec.scenes[0] ? cur.filter((x) => !x.old) : cur).filter((x) => mayFill(x, sc));
    const g = freshest(pool, (x) => !taken.has(x.file)) || reuse(pool, j++);
    if (g) { v.bg = g.file; taken.add(g.file); use(g.file); v.credit = g.credit; } } }
// ATLAS look (operator 25 Dec: "keep using more videos and images when necessary"): finds that passed the checks above but
// were not shown yet give long scenes a second picture, and the closing question some footage. Nothing off-topic is added.
if (!LONG && spec.comp !== 'studio') { let n = 0;
  const spare = (first, sc) => freshest(clips, (x) => !taken.has(x.file) && usable(x, first) && mayFill(x, sc)) || got.find((x) => !taken.has(x.file) && mayFill(x, sc));
  for (const sc of spec.scenes) { const v = sc.vis || {}; const first = sc === spec.scenes[0];
    if (!['headline', 'photo'].includes(v.type) || !v.photo || sc.text.split(/\s+/).length < 13) continue;
    const g = spare(first, sc); if (!g) continue; v.photo2 = g.file; v.credit2 = g.credit; taken.add(g.file); if (/\.mp4$/.test(g.file)) use(g.file); n++; }
  const o = spec.scenes.at(-1); const cur = clips.filter((x) => usable(x, false)); const g = o.vis?.type === 'outro' && (spare(false, o) || reuse(cur, 0));
  if (g) { o.vis.bg = g.file; o.vis.credit = g.credit; taken.add(g.file); n++; }
  console.log(`atlas: ${n} extra pictures`); }
// a picture scene left without a picture becomes a plain headline graphic, so the screen is never empty
for (const sc of spec.scenes) { const v = sc.vis || {}; if (v.type !== 'photo' || v.photo) continue; const w = String(v.caption || v.see || spec.region || '').split(/\s+/).filter(Boolean); if (!w.length) continue;
  const cut = w.length > 2 ? Math.ceil(w.length / 2) : w.length; sc.vis = { type: 'headline', big: [w.slice(0, cut).join(' '), w.slice(cut).join(' ')].filter(Boolean).join('|'), ...(v.bg ? { bg: v.bg, credit: v.credit } : {}) }; }
// Shorts never show the side photo of a number / quote / list / versus scene, so its credit must not appear either
if (!LONG) for (const sc of spec.scenes) { const v = sc.vis || {}; if (['number', 'quote', 'list', 'versus'].includes(v.type) && v.photo && !v.bg) { delete v.photo; delete v.credit; } }
console.log(`scenes: ${spec.scenes.filter((s) => s.vis?.photo || s.vis?.bg).length} with a picture, ${spec.scenes.filter((s) => !s.vis?.photo && !s.vis?.bg).length} graphic only`);
spec.photos = got; spec.clips = clips; fs.writeFileSync(`${D}/spec.json`, JSON.stringify(spec, null, 1));
