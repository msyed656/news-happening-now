// Take a video off the channel by making it PRIVATE (recoverable; never deletes). Needs YT_* env.
// usage: node tools/takedown.mjs <videoId>
const id = process.argv[2]; if (!/^[\w-]{11}$/.test(id || '')) throw new Error('usage: takedown.mjs <videoId>');
const CHANNEL = 'UCqXHSLUYg3D1P4K5jdkHqjg';
const tok = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: process.env.YT_CLIENT_ID, client_secret: process.env.YT_CLIENT_SECRET, refresh_token: process.env.YT_REFRESH_TOKEN, grant_type: 'refresh_token' }) })).json();
if (!tok.access_token) throw new Error('YouTube auth failed');
const H = { Authorization: `Bearer ${tok.access_token}`, 'Content-Type': 'application/json' };
const v = await (await fetch(`https://www.googleapis.com/youtube/v3/videos?part=status,snippet&id=${id}`, { headers: H })).json();
const it = v.items?.[0]; if (!it) throw new Error(`video ${id} not found on this login`);
if (it.snippet.channelId !== CHANNEL) throw new Error('not a News Happening Now video');
const r = await fetch('https://www.googleapis.com/youtube/v3/videos?part=status', { method: 'PUT', headers: H, body: JSON.stringify({ id, status: { ...it.status, privacyStatus: 'private' } }) });
const j = await r.json(); if (!r.ok) throw new Error(`takedown ${r.status} ${j.error?.message}`);
console.log(`made private: ${id} "${it.snippet.title}"`);
