// Pre-voice pronunciation check of EVERY name and long word (operator 16 Dec: "Pentagon" went out as pen-TAG-un;
// "before publishing check pronunciation"). The fixed list (pronounce-qa.mjs) only knows listed words, so here each
// capitalised or long word is phonemized the way the voice will read it, and Gemini (free) says which readings are
// wrong for American English and gives the correct IPA + a respelling. A respelling is kept only if the voice then
// reads it closer to the correct IPA. Screen captions keep `text`; the voice reads `say`.
// usage: node kit/qa/pronounce-ai.mjs <storyDir>   env GEMINI_API_KEY (skips quietly without it)
import fs from 'node:fs'; import path from 'node:path'; import { phonemize } from 'phonemizer'; import '../ai-fallback.mjs';
const D = process.argv[2]; const P = path.join(D, 'spec.json'); const spec = JSON.parse(fs.readFileSync(P, 'utf8'));
const KEY = process.env.GEMINI_API_KEY; if (!KEY) { console.log('pronounce-ai: no GEMINI_API_KEY, skipped'); process.exit(0); }
const read = async (w) => { const t = (await phonemize(`the ${w} said it`, 'en-us')).join(' ').trim().split(/\s+/); return t.slice(1, -2).join(' '); };
const norm = (s) => s.replace(/[\/ˈˌːˑ.\s\-ʔ]/g, '').replace(/r/g, 'ɹ').replace(/ɚ/g, 'ɜɹ').replace(/ɪɹ/g, 'iiɹ').replace(/[əɐʌᵻɪ]/g, 'ə').replace(/oʊ/g, 'o').replace(/r/g, 'ɹ').replace(/ɾ/g, 't').replace(/[ɑɔo]/g, 'a').replace(/ŋ(?=[kɡ])/g, 'n').replace(/ɜ(?!ɹ)/g, 'ɜɹ');
const V = /[aeiouæɑɒɔəɐɛɜɪʊʌɚᵻ]+/g; // vowel groups = syllables
const stressed = (s, marks) => { const t = s.replace(/[\/\s]/g, '').replace(/ː/g, ''); const out = new Set(); let k = 0; for (const m of t.matchAll(V)) { const pre = t.slice(0, m.index); const last = pre.search(/[ˈˌ][^ˈˌ]*$/); if (last >= 0 && marks.includes(pre[last]) && !V.test(pre.slice(last + 1).replace(/[^aeiouæɑɒɔəɐɛɜɪʊʌɚᵻ]/g, '') || 'x')) out.add(k); V.lastIndex = 0; k++; } return out; };
const dist = (a, b) => { const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
// right if the correct main-stress syllable is stressed (main or secondary) in the voice's reading; double stress is fine
const score = (got, want) => { const w = [...stressed(want, 'ˈ')]; const g = stressed(got, 'ˈˌ'); return dist(norm(got), norm(want)) + (!w.length || !g.size || w.some((x) => g.has(x)) ? 0 : 2); };
// words in the fixed list (news-terms.tsv) are already checked by pronounce-qa.mjs
const known = new Set(fs.readFileSync(new URL('./news-terms.tsv', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0].toLowerCase()));
const MONTHS = /^(january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|reports?|says?|said|officials?)$/i;
const words = new Map();
for (const sc of spec.scenes) for (const sent of (sc.say ?? sc.text).split(/(?<=[.?!])\s+/)) for (const [n, w] of (sent.match(/[A-Za-z][A-Za-z'\-]*[A-Za-z]/g) || []).entries()) { if (n === 0 && !/^[A-Z][a-z]+[A-Z]/.test(w)) continue; // a sentence's first word is capitalised anyway
  const c = w.replace(/'s$/, ''); if (c.length < 4 || /^[A-Z]{2,}$/.test(c)) continue; // acronyms: pronounce-qa.mjs
  if ((/^[A-Z]/.test(c) || c.length >= 9) && !known.has(c.toLowerCase()) && !(spec.ipa || {})[c]) words.set(c, null); // already given exact sounds: leave it
}
delete spec.pronunciation_hold;
if (!words.size) { fs.writeFileSync(P, JSON.stringify(spec, null, 1)); process.exit(0); }
for (const w of words.keys()) words.set(w, await read(w));
const list = [...words].map(([w, ipa]) => `${w}\t/${ipa}/`).join('\n');
let fixes = null; let lastErr;
for (let attempt = 0; attempt < 3 && !fixes; attempt++) try {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `A text-to-speech voice will read these words in an American English news report. Each line is the word and the IPA the voice will actually say. List ONLY the words where that reading is clearly wrong for how an American news anchor says it (wrong stressed syllable, wrong vowel, wrong consonant, wrong silent letter). Ignore tiny vowel-reduction differences and ordinary dictionary words the voice already reads normally. For each wrong word give "proper" = true if it is a name of a person, place or organisation (false for an ordinary dictionary word such as Attorney, Reports, February), "ipa" = the correct American IPA with stress marks, and "respell" = an array of 3 DIFFERENT plain respellings in ordinary English syllables that a TTS would read correctly, each ONE word when the original is one word (e.g. Pentagon -> ["Pentagahn","Pentuhgon","Pen-tagahn"]).\n${list}\nReturn ONLY JSON: {"wrong":[{"word":"...","proper":true,"ipa":"...","respell":["...","...","..."]}]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } }) });
  const j = await r.json(); if (!r.ok) throw new Error(`Gemini ${r.status}`);
  fixes = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/^```(json)?|```$/gm, '')).wrong || [];
} catch (e) { lastErr = e; }
if (!fixes) { console.log(`pronounce-ai: check skipped (${lastErr?.message})`); process.exit(0); }
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); let n = 0; const bad = [];
for (const f of fixes) {
  const w = String(f.word || ''); const opts = [].concat(f.respell || []).map(String).filter(Boolean).slice(0, 3);
  if (!words.has(w) || !f.ipa || !opts.length) continue;
  const before = words.get(w); if (score(before, f.ipa) <= 1) continue; // the voice's reading is already right: no false alarm
  // try each respelling and keep the closest (17 Dec: one respelling often missed, holding half the Shorts)
  let best = null, bs = Infinity; for (const o of opts) { const after = await read(o); const sc = score(after, f.ipa); if (sc < bs) { bs = sc; best = { o, after }; } }
  if (bs > 1) { // round 2: show Gemini how its respellings were read and ask for three new ones
    try { const tried = opts.map((o) => `"${o}"`).join(', ');
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `A TTS voice must say "${w}" as ${f.ipa}. Respellings ${tried} were read as /${best.after}/, still wrong. Give 3 NEW plain respellings (ordinary English syllables, hyphens allowed, ONE word) that this espeak-based voice will read as ${f.ipa}. Return ONLY JSON: {"respell":["...","...","..."]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.4 } }) });
      const j = await r.json(); const more = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/^```(json)?|```$/gm, '')).respell || [];
      for (const o of [].concat(more).map(String).filter(Boolean).slice(0, 3)) { const after = await read(o); const sc = score(after, f.ipa); if (sc < bs) { bs = sc; best = { o, after }; } }
    } catch { /* keep round 1 */ } }
  const ok = bs <= 1 && bs < score(before, f.ipa);
  // EXACT SOUNDS (23 Dec, from eins78/agent-skills text-to-speech): the voices obey IPA directly, so a name no respelling
  // could fix is now sent as IPA instead of holding the upload. Only clean IPA counts.
  const ipa = String(f.ipa).replace(/[\/\[\]\s.]/g, '').replace(/r/g, 'ɹ').replace(/g/g, 'ɡ'); const clean = /^[a-zæðŋɐɑɒɔəɚɛɜɝɡɪɫɹɾʃʊʌʒʔθᵻˈˌː]{2,40}$/.test(ipa) && /[ˈˌ]/.test(ipa);
  // a lowercase word is ordinary vocabulary the voice reads from its dictionary ("currently", "structural",
  // "unconfirmed" were held on 16 Dec only because two IPA spellings differed): improve it when a respelling reads
  // closer, never hold the upload for it. Names (capitalised) still hold, per the operator's rule.
  // stress alone differs but every sound is right (Maureen: MAW-reen vs maw-REEN, both American): improve, never hold
  const common = /^[a-z]/.test(w) || MONTHS.test(w) || f.proper === false || dist(norm(before), norm(f.ipa)) <= 1;
  console.log(`${ok ? 'FIXED' : common ? 'OK   ' : 'KEPT '} ${w}: voice /${before}/  correct ${f.ipa}  best "${best.o}" -> /${best.after}/`);
  if (!ok) { if (!common) { if (clean) { (spec.ipa ||= {})[w] = ipa; n++; console.log(`      ${w}: sent as exact sounds /${ipa}/`); } else bad.push(w); } continue; } n++; if (clean) (spec.ipa ||= {})[best.o] = ipa;
  for (const sc of spec.scenes) { const s = sc.say ?? sc.text; if (new RegExp(`\\b${esc(w)}\\b`).test(s)) sc.say = s.replace(new RegExp(`\\b${esc(w)}\\b`, 'g'), best.o); }
}
// operator 16 Dec: "has to have correct pronunciation before posting": a word that is still wrong holds the upload
if (bad.length) spec.pronunciation_hold = bad; else delete spec.pronunciation_hold; // a re-check clears an earlier hold
fs.writeFileSync(P, JSON.stringify(spec, null, 1)); console.log(`pronounce-ai: ${words.size} words checked, ${n} fixed${bad.length ? `, STILL WRONG (upload held): ${bad.join(', ')}` : ''}`);
