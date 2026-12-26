// News Happening Now v4 (neon template): ONE timeline for visuals + score, cues generated from each scene's `vis`.
// usage: node newsnow/kit/v4/timeline.cjs <storyDir>  (needs spec.json + vo/timing.json from kit/tts.ts)
const fs = require('fs');
const D = require('path').resolve(process.argv[2]);
const S = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8')), T = JSON.parse(fs.readFileSync(`${D}/vo/timing.json`, 'utf8'));
const FPS = 30, LEAD = 0.55, GAP = 0.22, TAIL = 1.1;
const r3 = (x) => Math.round(x * 1000) / 1000;
const splitS = (t) => t.split(/(?<=[.?!])\s+(?=[A-Z0-9])/);
const norm = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
let t = 0; const scenes = [];
S.scenes.forEach((sc, i) => {
  const vo = T[i], lead = i === 0 ? LEAD : 0.1, voStart = r3(t + lead);
  const disp = splitS(sc.text), n = vo.sentences.length;
  const sentences = vo.sentences.map((s, k) => ({ text: disp.length === n ? disp[k] : (k === 0 ? sc.text : ''), start: r3(voStart + s.start), end: r3(voStart + s.end) })).filter((s) => s.text);
  // word times by character share inside each sentence (Kokoro gives no word timings)
  const words = [];
  for (const s of sentences) { const ws = s.text.split(/\s+/), tot = s.text.length; let c = 0;
    for (const w of ws) { const a = s.start + (s.end - s.start) * c / tot; c += w.length + 1; words.push({ w, k: norm(w), start: r3(a), end: r3(s.start + (s.end - s.start) * Math.min(1, c / tot)) }); } }
  const dur = r3(lead + vo.dur + (i === S.scenes.length - 1 ? TAIL : GAP));
  scenes.push({ id: sc.id, start: r3(t), voStart, dur, text: sc.text, src: sc.src || '', file: vo.file, sentences, words, vis: sc.vis || { type: 'card' } });
  t += dur;
});
const total = r3(t);
const W = (sc, word, nth = 0) => { let seen = 0; const k = norm(String(word)); for (const w of sc.words) if (w.k === k && seen++ === nth) return w.start; throw new Error(`word not found: ${sc.id}/${word}`); };
const cues = { boom: [0, 'boom'] };
for (const sc of scenes) {
  const v = sc.vis, id = sc.id, c = (k, tt, sfx) => (cues[`${id}.${k}`] = [tt, sfx]);
  if (sc !== scenes[0]) c('in', sc.start, 'whoosh');
  if (v.type === 'alarm') { c('siren', 0, 'siren'); c('big', 0.08, 'thud'); c('sub', 0.5, 'stamp'); if (v.tagAt) c('tag', W(sc, v.tagAt), 'hit'); }
  if (v.type === 'bignum' && v.items) v.items.forEach((it, i) => { c(`n${i}`, W(sc, it.at), 'ticks12'); c(`n${i}end`, W(sc, it.at) + 0.6, 'stamp'); });
  if (v.type === 'usmap') { c('title', sc.start + 0.15, 'stamp'); v.states.forEach(([, w], i) => c(`s${i}`, W(sc, w), 'pop')); c('note', sc.sentences[sc.sentences.length - 1].end - 0.4, 'blip'); }
  if (v.type === 'worldmap') { c('title', sc.start + 0.15, 'stamp'); (v.places || []).forEach((p, i) => c(`p${i}`, W(sc, p.at), 'pop')); }
  if (v.type === 'flow') { c('from', sc.start + 0.2, 'stamp'); v.to.forEach((it, i) => c(`t${i}`, W(sc, it.at), 'draw')); }
  if (v.type === 'probe' && v.stampAt) { c('title', sc.start + 0.2, 'stamp'); c('stamp', W(sc, v.stampAt), 'thud'); c('q', W(sc, v.qAt), 'hit'); c('a', W(sc, v.aAt), 'stamp'); }
  if (v.type === 'timeline') v.items.forEach((it, i) => { if (it.at) c(`i${i}`, W(sc, it.at), 'pop'); });
  // Studio scene types: sound hits on the words that trigger visuals (missing words are skipped, never invented)
  const Ws = (w) => { try { return w ? W(sc, w) : null; } catch { return null; } };
  const hit = (k, w, sfx) => { const x = Ws(w); if (x != null) c(k, x, sfx); };
  if (v.type === 'headline') { if (sc !== scenes[0]) c('big', sc.start + 0.05, 'thud'); }
  if (v.type === 'number') (v.items || [v]).forEach((it, i) => { hit(`n${i}`, it.at, 'ticks12'); const x = Ws(it.at); if (x != null) c(`n${i}end`, x + 1.0, 'stamp'); });
  if (v.type === 'map' && v.map) v.map.hi.forEach((h, i) => hit(`p${i}`, h.at, 'pop'));
  if (v.type === 'list') (v.items || []).forEach((it, i) => hit(`i${i}`, it.at, 'pop'));
  if (v.type === 'quote') hit('q', v.at, 'stamp');
  if (v.type === 'versus') { hit('l', v.left && v.left.at, 'stamp'); hit('r', v.right && v.right.at, 'stamp'); }
  // generic word-timed hits (bang-motion poster scenes): [key, word, sfx]
  if (v.hits) v.hits.forEach(([k, w, sfx]) => hit(k, w, sfx));
  if (v.type === 'outro') { c('q', sc.start + 0.1, 'stamp'); if (sc.sentences.length) c('cta', sc.sentences[sc.sentences.length - 1].start, 'pop'); }
}
const out = { fps: FPS, total, width: S.format === 'long' ? 1920 : 1080, height: S.format === 'long' ? 1080 : 1920, style: S.style, design: S.design, tone: S.tone, backdrop: (S.photos && S.photos[0] && S.photos[0].file) || undefined, scenes, cues: Object.fromEntries(Object.entries(cues).map(([k, [tt, sfx]]) => [k, { t: r3(tt), sfx }])), sources: S.sources, date: S.date, region: S.region, tension: S.tension || scenes[Math.floor(scenes.length / 2)].id };
fs.writeFileSync(`${D}/timeline.json`, JSON.stringify(out, null, 1));
console.log('total', total, scenes.map((s) => `${s.id}@${s.start}+${s.dur}`).join(' '));
