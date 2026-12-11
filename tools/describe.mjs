// Builds the final YouTube description from the story folder (facts summary, question, sources, credits, disclosure).
import fs from 'node:fs'; const D = process.argv[2];
const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8')); const pkg = JSON.parse(fs.readFileSync(`${D}/package.json`, 'utf8'));
const q = spec.scenes.at(-1).vis?.q || 'What do you think?';
const credits = (spec.photos || []).map((p) => `${p.credit} (${p.page})`);
pkg.description = [pkg.description_first, '', `${q} Tell us in the comments.`, '', 'Sources:', ...spec.sources, '', ...(credits.length ? ['Pictures:', ...credits, ''] : []),
  'Narration uses a synthetic (text-to-speech) voice. Graphics are made in code. Maps: Natural Earth.', '', '#News #WorldNews #BreakingNews'].join('\n').slice(0, 4900);
pkg.tags = [...new Set([...(pkg.tags || []), 'world news', 'news today'])].slice(0, 15);
fs.writeFileSync(`${D}/package.json`, JSON.stringify(pkg, null, 1)); console.log(pkg.title);
