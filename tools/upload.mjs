// Upload one finished Short to the News Happening Now channel. Needs env: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN.
// usage: node tools/upload.mjs <storyDir> [public|unlisted|private] [publishAt ISO]   -> writes <storyDir>/upload.json
// Refuses: wrong channel, a title already uploaded, preview-only voice (edge), missing sources.
import fs from 'node:fs'; import path from 'node:path';
const CHANNEL = 'UCqXHSLUYg3D1P4K5jdkHqjg';
const D = path.resolve(process.argv[2]); const vis = process.argv[3] || 'public'; const publishAt = process.argv[4]; // optional ISO time: upload private, YouTube publishes it then
const pkg = JSON.parse(fs.readFileSync(`${D}/package.json`, 'utf8')); const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8'));
const engine = fs.readFileSync(`${D}/vo/engine.txt`, 'utf8').trim();
if (spec.pronunciation_hold?.length) throw new Error(`pronunciation still wrong for: ${spec.pronunciation_hold.join(', ')} (add a respelling to kit/qa/news-terms.tsv); not uploaded`);
if (!['azure', 'kokoro'].includes(engine)) throw new Error(`voice engine "${engine}" is preview-only, not uploadable`);
if (!(spec.sources || []).filter((s) => !/^(Photo|Video)/.test(s)).length) throw new Error('no sources in spec.json');
if (fs.existsSync(`${D}/upload.json`)) throw new Error(`already uploaded: ${fs.readFileSync(`${D}/upload.json`, 'utf8')}`);
const tok = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: process.env.YT_CLIENT_ID, client_secret: process.env.YT_CLIENT_SECRET, refresh_token: process.env.YT_REFRESH_TOKEN, grant_type: 'refresh_token' }) })).json();
if (!tok.access_token) throw new Error('YouTube auth failed: ' + (tok.error || 'no token'));
const H = { Authorization: `Bearer ${tok.access_token}` };
const api = async (u, o = {}) => { const r = await fetch(`https://www.googleapis.com/youtube/v3/${u}`, { ...o, headers: { ...H, ...(o.headers || {}) } }); const j = await r.json(); if (!r.ok) throw new Error(`${u}: ${r.status} ${j.error?.message}`); return j; };
const ch = await api('channels?part=id,contentDetails&mine=true'); if (ch.items?.[0]?.id !== CHANNEL) throw new Error('token is not for News Happening Now');
const up = ch.items[0].contentDetails.relatedPlaylists.uploads;
const recent = await api(`playlistItems?part=snippet,status&maxResults=50&playlistId=${up}`);
// a video taken off the channel (private) does not block its corrected re-upload
recent.items = recent.items.filter((x) => x.status?.privacyStatus !== 'private');
// REPLACES=<videoId>: a new version of that (unpublished) video may reuse its title
if (recent.items.some((x) => x.snippet.title === pkg.title && x.snippet.resourceId?.videoId !== process.env.REPLACES)) throw new Error('a video with this title is already on the channel');
const file = fs.existsSync(`${D}/final.mp4`) ? `${D}/final.mp4` : (() => { throw new Error('no final.mp4'); })();
const meta = { snippet: { title: pkg.title, description: pkg.description, tags: pkg.tags, categoryId: pkg.category || '25', defaultLanguage: 'en', defaultAudioLanguage: 'en' }, status: publishAt ? { privacyStatus: 'private', publishAt, selfDeclaredMadeForKids: false } : { privacyStatus: vis, selfDeclaredMadeForKids: false } };
const size = fs.statSync(file).size;
const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(size), 'X-Upload-Content-Type': 'video/mp4' }, body: JSON.stringify(meta) });
if (!init.ok) throw new Error(`upload init ${init.status} ${await init.text()}`);
const put = await fetch(init.headers.get('location'), { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(size) }, body: fs.readFileSync(file) });
const v = await put.json(); if (!put.ok) throw new Error(`upload ${put.status} ${JSON.stringify(v.error)}`);
const res = { id: v.id, url: `https://youtube.com/shorts/${v.id}`, title: v.snippet?.title, privacy: v.status?.privacyStatus, publishAt: v.status?.publishAt, at: new Date().toISOString() };
fs.writeFileSync(`${D}/upload.json`, JSON.stringify(res, null, 1) + '\n'); console.log(JSON.stringify(res));
