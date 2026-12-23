// Free story research (23 Dec 2026, replaces paid Google Search grounding): finds real articles about a headline in
// publisher RSS feeds and Bing News RSS, reads them, and returns their text. No key, $0.
// Sites whose robots.txt says no are skipped. Copies of one wire story count as ONE source, not several.
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; NewsHappeningNowBot/1.0)' };
const get = async (u, ms = 12000) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) }); return { ok: r.ok, url: r.url, text: r.ok ? (await r.text()).slice(0, 3e6) : '' }; };
const FEEDS = {
  BBC: 'https://feeds.bbci.co.uk/news/world/rss.xml', 'The Guardian': 'https://www.theguardian.com/world/rss', DW: 'https://rss.dw.com/rdf/rss-en-all',
  'France 24': 'https://www.france24.com/en/rss', 'CBS News': 'https://www.cbsnews.com/latest/rss/world', 'ABC News': 'https://abcnews.go.com/abcnews/internationalheadlines',
  'PBS News': 'https://www.pbs.org/newshour/feeds/rss/headlines', CNBC: 'https://www.cnbc.com/id/100727362/device/rss/rss.html', 'The Independent': 'https://www.independent.co.uk/news/world/rss',
  Euronews: 'https://www.euronews.com/rss', 'Fox News': 'https://moxie.foxnews.com/google-publisher/world.xml', 'The Hill': 'https://thehill.com/feed/',
  'UN News': 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', ScienceAlert: 'https://www.sciencealert.com/feed', NPR: 'https://feeds.npr.org/1001/rss.xml',
};
const SKIP = /wikipedia|youtube|reddit|(^|\.)x\.com|twitter|facebook|tiktok|instagram|happyscribe|podwise|glein|podscripts|listennotes|spotify|podcasts\.apple|podbean|scribd|medium\.com|substack|quora|blogspot|(^|\.)msn\.com|news\.google/;
const dec = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&(rsquo|lsquo);/g, "'").replace(/&(ldquo|rdquo);/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const host = (u) => { try { return new URL(u).hostname.replace(/^(www|m|amp|edition)\./, ''); } catch { return ''; } };
const STOP = new Set('about after again amid before being from have into just more near news over says said than that their them then they this were what when where which while will with would your says'.split(' '));
const words = (s) => new Set(String(s).toLowerCase().replace(/['’]s\b/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));
const overlap = (a, b) => { const A = words(a), B = words(b); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };

const robots = new Map();
export function robotsAllow(txt, pathname) {
  let on = false, grouping = false; const rules = [];
  for (const line of txt.split(/\r?\n/)) { const m = line.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue; const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!grouping) on = false; grouping = true; if (m[2] === '*' || /newshappeningnowbot/i.test(m[2])) on = true; }
    else { grouping = false; if (on && (k === 'allow' || k === 'disallow') && m[2]) rules.push([k, m[2]]); } }
  let best = ['allow', ''];
  for (const r of rules) { const end = r[1].endsWith('$'); const re = new RegExp('^' + r[1].replace(/\$$/, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + (end ? '$' : '')); if (re.test(pathname) && r[1].length >= best[1].length) best = r[1].length === best[1].length && best[0] === 'allow' ? best : r; }
  return best[0] === 'allow';
}
async function allowed(u) { const o = new URL(u); if (!robots.has(o.origin)) robots.set(o.origin, get(o.origin + '/robots.txt', 8000).then((r) => r.text).catch(() => '')); return robotsAllow(await robots.get(o.origin), o.pathname + o.search); }

function items(xml) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([it]) => { const g = (t) => dec((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')) || [])[1]).trim();
    let url = g('link'); const real = url.match(/[?&]url=([^&]+)/); if (/bing\.com/.test(url) && real) url = decodeURIComponent(real[1]);
    return { title: g('title'), url, outlet: g('News:Source'), date: g('pubDate') || g('dc:date') }; }).filter((x) => /^https?:/.test(x.url));
}
export function articleText(html) {
  const ld = [...html.matchAll(/"articleBody"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => { try { return JSON.parse('"' + m[1] + '"'); } catch { return ''; } }).sort((a, b) => b.length - a.length)[0] || '';
  const clean = html.replace(/<(script|style|nav|footer|aside|figure|header|form)\b[\s\S]*?<\/\1>/gi, ' ');
  const ps = [...clean.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
    .filter((x) => x.length > 50 && !/cookie|subscribe|newsletter|sign up|all rights reserved|©/i.test(x)).join('\n');
  return dec(ld.length > ps.length ? ld.replace(/<[^>]+>/g, ' ') : ps).trim();
}
// share of b's 8-word runs also in a: wire copies (AP/Reuters on two sites) score high
export function sameCopy(a, b) { const run = (t) => { const w = t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean); const s = new Set(); for (let i = 0; i + 8 <= w.length; i += 1) s.add(w.slice(i, i + 8).join(' ')); return s; };
  const A = run(a), B = run(b); const [s, l] = A.size < B.size ? [A, B] : [B, A]; let n = 0; for (const x of s) if (l.has(x)) n++; return n / Math.max(1, s.size) > 0.35; }

let feedItems = null;
async function allFeeds() { return feedItems ??= (await Promise.all(Object.entries(FEEDS).map(([outlet, u]) => get(u, 8000).then((r) => items(r.text).map((x) => ({ ...x, outlet }))).catch(() => [])))).flat(); }
// queries: extra searches (long-forms); days: how old an article may be; max: how many independent articles to keep
export async function findArticles(title, { queries = [], days = 2, max = 6, chars = 5000, brief = false } = {}) {
  const fresh = (d) => !Date.parse(d) || Date.now() - Date.parse(d) < days * 86400e3;
  const short = [...words(title)].slice(0, 5).join(' '); // a long headline finds little; its key words find more
  const bing = (await Promise.all([title, short, ...queries].map((q) => get(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=en-us&cc=us`).then((r) => items(r.text)).catch(() => [])))).flat();
  const need = brief ? 0.3 : 0.34; const byHost = new Map();
  for (const x of [...await allFeeds(), ...bing].map((x) => ({ ...x, m: overlap(title, x.title) })).sort((a, b) => b.m - a.m)) {
    const h = host(x.url); if (!h || SKIP.test(h) || !fresh(x.date) || x.m < need) continue; const n = byHost.get(h) || []; if (n.length < 1) byHost.set(h, [...n, { ...x, host: h }]); }
  const picks = [...byHost.values()].flat().slice(0, max * 3);
  const read = (await Promise.all(picks.map(async (x) => { try { if (!await allowed(x.url)) return null; const r = await get(x.url); const text = articleText(r.text); return text.length < 600 ? null : { ...x, outlet: x.outlet || x.host, text: text.slice(0, chars) }; } catch { return null; } }))).filter(Boolean);
  const out = []; for (const a of read) if (!out.some((b) => sameCopy(a.text, b.text))) out.push(a);
  return out.slice(0, max);
}
