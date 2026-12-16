// Pre-voice pronunciation check of EVERY name and long word (operator 16 Dec: "Pentagon" went out as pen-TAG-un;
// "before publishing check pronunciation"). The fixed list (pronounce-qa.mjs) only knows listed words, so here each
// capitalised or long word is phonemized the way the voice will read it, and Gemini (free) says which readings are
// wrong for American English and gives the correct IPA + a respelling. A respelling is kept only if the voice then
// reads it closer to the correct IPA. Screen captions keep `text`; the voice reads `say`.
// usage: node kit/qa/pronounce-ai.mjs <storyDir>   env GEMINI_API_KEY (skips quietly without it)
import fs from 'node:fs'; import path from 'node:path'; import { phonemize } from 'phonemizer';
const D = process.argv[2]; const P = path.join(D, 'spec.json'); const spec = JSON.parse(fs.readFileSync(P, 'utf8'));
const KEY = process.env.GEMINI_API_KEY; if (!KEY) { console.log('pronounce-ai: no GEMINI_API_KEY, skipped'); process.exit(0); }
const read = async (w) => { const t = (await phonemize(`the ${w} said it`, 'en-us')).join(' ').trim().split(/\s+/); return t.slice(1, -2).join(' '); };
const norm = (s) => s.replace(/[\/ˈˌːˑ.\s\-ʔ]/g, '').replace(/ɚ/g, 'ɜɹ').replace(/[əɐʌᵻɪ]/g, 'ə').replace(/oʊ/g, 'o').replace(/r/g, 'ɹ').replace(/ɾ/g, 't').replace(/[ɑɔo]/g, 'a').replace(/ŋ(?=[kɡ])/g, 'n').replace(/ɜ(?!ɹ)/g, 'ɜɹ');
const V = /[aeiouæɑɒɔəɐɛɜɪʊʌɚᵻ]+/g; // vowel groups = syllables
const stressed = (s, marks) => { const t = s.replace(/[\/\s]/g, '').replace(/ː/g, ''); const out = new Set(); let k = 0; for (const m of t.matchAll(V)) { const pre = t.slice(0, m.index); const last = pre.search(/[ˈˌ][^ˈˌ]*$/); if (last >= 0 && marks.includes(pre[last]) && !V.test(pre.slice(last + 1).replace(/[^aeiouæɑɒɔəɐɛɜɪʊʌɚᵻ]/g, '') || 'x')) out.add(k); V.lastIndex = 0; k++; } return out; };
const dist = (a, b) => { const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
// right if the correct main-stress syllable is stressed (main or secondary) in the voice's reading; double stress is fine
const score = (got, want) => { const w = [...stressed(want, 'ˈ')]; const g = stressed(got, 'ˈˌ'); return dist(norm(got), norm(want)) + (!w.length || !g.size || w.some((x) => g.has(x)) ? 0 : 2); };
const words = new Map();
for (const sc of spec.scenes) for (const sent of (sc.say ?? sc.text).split(/(?<=[.?!])\s+/)) for (const [n, w] of (sent.match(/[A-Za-z][A-Za-z'\-]*[A-Za-z]/g) || []).entries()) { if (n === 0 && !/^[A-Z][a-z]+[A-Z]/.test(w)) continue; // a sentence's first word is capitalised anyway
  const c = w.replace(/'s$/, ''); if (c.length < 4 || /^[A-Z]{2,}$/.test(c)) continue; // acronyms: pronounce-qa.mjs
  if (/^[A-Z]/.test(c) || c.length >= 9) words.set(c, null);
}
delete spec.pronunciation_hold;
if (!words.size) { fs.writeFileSync(P, JSON.stringify(spec, null, 1)); process.exit(0); }
for (const w of words.keys()) words.set(w, await read(w));
const list = [...words].map(([w, ipa]) => `${w}\t/${ipa}/`).join('\n');
let fixes = [];
try {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `A text-to-speech voice will read these words in an American English news report. Each line is the word and the IPA the voice will actually say. List ONLY the words where that reading is clearly wrong for how an American news anchor says it (wrong stressed syllable, wrong vowel, wrong consonant, wrong silent letter). Ignore tiny vowel-reduction differences. For each wrong word give "ipa" = the correct American IPA with stress marks, and "respell" = a plain respelling in ordinary English words or syllables, separated by spaces, that a TTS would read correctly as ONE word when the original is one word (e.g. Pentagon -> "Pentagahn").\n${list}\nReturn ONLY JSON: {"wrong":[{"word":"...","ipa":"...","respell":"..."}]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } }) });
  const j = await r.json(); if (!r.ok) throw new Error(`Gemini ${r.status}`);
  fixes = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/^```(json)?|```$/gm, '')).wrong || [];
} catch (e) { console.log(`pronounce-ai: check skipped (${e.message})`); process.exit(0); }
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); let n = 0; const bad = [];
for (const f of fixes) {
  const w = String(f.word || ''); if (!words.has(w) || !f.ipa || !f.respell) continue;
  const before = words.get(w); if (score(before, f.ipa) <= 1) continue; // the voice's reading is already right: no false alarm
  const after = await read(f.respell);
  const ok = score(after, f.ipa) <= 1 && score(after, f.ipa) < score(before, f.ipa);
  console.log(`${ok ? 'FIXED' : 'KEPT '} ${w}: voice /${before}/  correct ${f.ipa}  respelling "${f.respell}" -> /${after}/`);
  if (!ok) { bad.push(w); continue; } n++;
  for (const sc of spec.scenes) { const s = sc.say ?? sc.text; if (new RegExp(`\\b${esc(w)}\\b`).test(s)) sc.say = s.replace(new RegExp(`\\b${esc(w)}\\b`, 'g'), f.respell); }
}
// operator 16 Dec: "has to have correct pronunciation before posting": a word that is still wrong holds the upload
if (bad.length) spec.pronunciation_hold = bad; else delete spec.pronunciation_hold; // a re-check clears an earlier hold
fs.writeFileSync(P, JSON.stringify(spec, null, 1)); console.log(`pronounce-ai: ${words.size} words checked, ${n} fixed${bad.length ? `, STILL WRONG (upload held): ${bad.join(', ')}` : ''}`);
