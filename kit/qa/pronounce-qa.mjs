// News Now pronunciation QA (operator 10 Dec): every narration word found in the say-it pronounce dictionary
// (github.com/anzy-renlab-ai/pronounce, MIT, data copied to pronounce-data/) plus news-terms.tsv must come out of
// the TTS phonemizer the way the dictionary says. Also fails spaced capitals ("A I") and flags unknown acronyms.
// usage: node newsnow/kit/qa/pronounce-qa.mjs <storyDir>   exit 1 on FAIL
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { phonemize } from 'phonemizer';
const here = path.dirname(fileURLToPath(import.meta.url));
const dict = new Map();
for (const f of ['pronounce-data/pronunciations.tsv', 'news-terms.tsv'])
  for (const l of fs.readFileSync(path.join(here, f), 'utf8').split('\n')) {
    if (!l || l.startsWith('#')) continue; const c = l.split('\t'); if (c.length < 3) continue;
    dict.set(c[0].toLowerCase(), { word: c[0], ipa: c[1], alt: (c[3] || '').split('|').filter(Boolean), say: c[2], conf: c[8] || 'news' });
  }
const norm = (s) => s.replace(/[\/ˈˌːˑ.\s\-ʔ]/g, '').replace(/r/g, 'ɹ').replace(/ɚ/g, 'ɜɹ').replace(/ɪɹ/g, 'iiɹ').replace(/[əɐʌᵻɪ]/g, 'ə').replace(/oʊ/g, 'o').replace(/r/g, 'ɹ').replace(/ɾ/g, 't').replace(/ɑ/g, 'a').replace(/ɔ/g, 'a');
const dir = process.argv[2]; const spec = JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8'));
// read the word inside a carrier sentence, as the voice reads it (an isolated "AP" is read "ap")
const say = async (w) => { const t = (await phonemize(`the ${w} said it`, 'en-us')).join(' ').trim().split(/\s+/); return t.slice(1, -2).join(' '); };
// operator 11 Dec: a wrong reading is fixed, not a stopped video. The respelling goes into the scene's `say`
// (what the voice reads; the screen keeps `text`) and the spec is saved, so the hourly run carries on.
let fail = 0, fixed = 0; const rows = [];
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const sc of spec.scenes) {
  const text = sc.say ?? sc.text;
  const sp = text.match(/\b[A-Z](?: [A-Z])+\b/g); if (sp) { for (const x of sp) sc.say = (sc.say ?? sc.text).replace(x, x.replace(/ /g, '')); fixed++; rows.push(`FIXED ${sc.id}: spaced capitals "${sp[0]}" joined`); }
  for (const w of new Set(text.match(/[A-Za-z][A-Za-z0-9'.\-]*[A-Za-z0-9]|[A-Za-z]/g) || [])) {
    const clean = w.replace(/'s$/, ''); const d = dict.get(clean.toLowerCase());
    // case-sensitive for short all-caps entries, so "us" the pronoun is not checked as "US"
    if (d && clean !== d.word && clean !== d.word[0].toUpperCase() + d.word.slice(1)) continue; // case must match ("map" is not "MAP")
    if (d) {
      const got = await say(clean);
      const ok = (d.conf === 'creator-clarified' ? [d.ipa] : [d.ipa, ...d.alt]).some((i) => norm(i) === norm(got));
      // community-consensus entries are close variants (e.g. million /mˈɪliən/ vs /ˈmɪljən/): warn; news/creator entries still fail
      const soft = !ok && d.conf === 'community-consensus';
      rows.push(`${ok ? 'ok  ' : soft ? 'WARN' : 'FAIL'} ${sc.id}: ${clean} -> /${got}/  dictionary /${d.ipa.replace(/\//g, '')}/ (${d.conf})${ok ? '' : `  fix: say "${d.say}"`}`);
      if (!ok && !soft) {
        if (d.say) { if (!/\s/.test(d.say)) (spec.ipa ||= {})[d.say] = d.ipa.replace(/[\/\s]/g, ''); // exact sounds for the voice, see tts_ms.py / tts_kokoro.mjs
          sc.say = (sc.say ?? sc.text).replace(new RegExp(`\\b${esc(clean)}\\b`, 'g'), d.say); fixed++; rows[rows.length - 1] = rows[rows.length - 1].replace(/^FAIL/, 'FIXED'); }
        else fail++;
      }
    } else if (/^[A-Z]{2,}$/.test(clean)) {
      rows.push(`WARN ${sc.id}: ${clean} not in dictionary -> /${await say(clean)}/  check by ear, add to news-terms.tsv`);
    }
  }
}
if (fixed) fs.writeFileSync(path.join(dir, 'spec.json'), JSON.stringify(spec, null, 2));
console.log(rows.join('\n') || 'no dictionary words'); console.log(fail ? `PRONOUNCE QA: FAIL (${fail})` : `PRONOUNCE QA: PASS${fixed ? ` (${fixed} respelled in say)` : ''}`);
process.exit(fail ? 1 : 0);
