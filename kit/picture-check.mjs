// LOOKS AT EVERY PICTURE BEFORE IT IS SHOWN (operator 1 Jan 2027: a picture that does not match the story is dropped and the
// scene shows a graphic instead). Until then pictures were matched by file name only: tulips at "Myddelton House" stood in for
// the White House, a US Civil War soldier for the African Union, carnival dancers for a deadly crush.
// check(story, items) -> Map of item index -> kind (portrait, view, event, party) for the pictures that may be shown.
// No answer = not shown, never a guess.
import './ai-fallback.mjs';
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemma-4-31b-it']; const spent = new Set();
const UA = { 'User-Agent': 'NewsHappeningNowBot/1.0 (https://github.com/msyed656/news-happening-now)' };
const wait = (ms) => new Promise((s) => setTimeout(s, ms));
async function thumb(u) {
  for (let i = 0; u && i < 3; i++) try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (r.ok && /^image\/(jpeg|png|webp)/.test(r.headers.get('content-type') || '')) { const b = Buffer.from(await r.arrayBuffer()); return b.length < 3e6 ? { mime_type: r.headers.get('content-type').split(';')[0], data: b.toString('base64') } : null; }
    if (r.status !== 429 && r.status < 500) return null; await wait(1500 * (i + 1)); } catch { await wait(1000); }
  return null;
}
const RULES = (story) => `NEWS STORY: ${story.title}
${String(story.text || '').slice(0, 900)}
TONE: ${story.tone || 'neutral'}. TODAY: ${new Date().toISOString().slice(0, 10)}

You check pictures for a careful TV news desk. Below are numbered pictures (for video, one frame). Each was found by a loose word search, so MANY ARE WRONG. For each you get its file name, a description, its date, the SUBJECT it was searched for, and often the sentence spoken while it is on screen. Look at the picture AND read the words, then answer these facts for each one:
"sees": what is really in the picture, max 10 words.
"subject": "yes" only if it really shows the SUBJECT: that very person (as the main or an equal person in it), place, building, organisation or thing. "no" for a namesake, another country's, state's or agency's, a shop, school, statue, room detail or object that only carries the name, someone who merely spoke at or visited an organisation, or a person who no longer holds the office the SUBJECT stands for. "unsure" if you cannot tell. Judge only this, not the mood.
"typical": true if the SUBJECT is the main, obvious thing in the picture, so that a viewer who knows nothing sees what the spoken sentence is about. False if the SUBJECT is only where it was taken or is a small part of it (cars, flowers, volunteers, a hobby, a museum or a club in a town do not show the town; a talking stranger does not show a region; an inside corner does not show a whole institution).
"other_person": the name of any OTHER well-known or named person who shares the picture as an equal (another country's leader, another politician, a celebrity), else "". Never a spouse, family, staff, guards, reporters or a crowd.
"kind": one of
 "portrait" = a person, posing, speaking, walking or meeting, whatever the occasion
 "view" = a building, street, city, landscape, object, vehicle, or a satellite image or map
 "event" = something particular is happening: a disaster, attack, rescue, protest, military drill, match, ceremony
 "party" = celebration, carnival, dancing, fireworks, performance, tourist fun
 "other" = drawing, painting, statue, postcard, document, card, logo, title slide, advert, book page, song, animation, or mostly text
"old": true if it was made before 2000 or looks it.
"event": if kind is "event" or "party": "same" when it is the event in the story, or the same kind of event in the same place; "different" when it is any other event, war, protest or year's disaster. Else "".
"other_event": the name of a particular event, war, protest, holiday park, school, ship or club that the file name or description ties the picture to and that is not in the story, else "". (A portrait's occasion does not count.)
"elsewhere": true if the words or the picture place it in a different country or city from the one the SUBJECT or the story is about (an army's band on tour abroad, a church of the same name overseas). Else false.
"clash": true only if a viewer would be misled or offended: it shows a DIFFERENT event from the one in the story as if it were this one, or it mocks people who suffer. A neutral view or portrait never clashes, even in a sad story, and in any season or year, because it is labelled FILE PHOTO on screen. Old or new dates alone never clash.
Return ONLY a JSON array with one entry per picture: [{"i":0,"sees":"...","subject":"yes","typical":true,"other_person":"","kind":"view","event":"","other_event":"","elsewhere":false,"old":false,"clash":false}]`;
// the facts come from the model, the decision is made here. story.glad = the story itself is a celebration, story.past = it is about history
// another famous face is fine only when the story is about that person too
const names = (story, who) => { const last = String(who).toLowerCase().split(/[\s,]+/).filter((w) => w.length > 2).pop(); return !last || `${story.title} ${story.text || ''}`.toLowerCase().includes(last); };
const verdict = (a, story) => a.subject !== 'yes' ? `subject ${a.subject}` : a.kind === 'other' || !/^(portrait|view|event|party)$/.test(a.kind) ? `kind ${a.kind}` : a.old !== false && !story.past ? 'old' : a.typical !== true ? 'not typical' : a.other_person && !names(story, a.other_person) ? `also shows ${a.other_person}` : a.event === 'different' ? 'different event' : a.kind !== 'portrait' && a.other_event && !names(story, a.other_event) ? `other event: ${a.other_event}` : a.elsewhere === true && a.kind !== 'portrait' ? 'elsewhere' : a.clash !== false ? 'clash' : a.kind === 'party' && !story.glad ? 'party' : '';
async function ask(story, part) {
  const parts = [{ text: RULES(story) }];
  part.forEach((x, k) => { parts.push({ text: `\nPICTURE ${k}${x.video ? ' (video)' : ''}\nfile name: ${x.title}\ndescription: ${String(x.desc || '-').slice(0, 260)}\ndate: ${x.date || 'unknown'}\nSUBJECT: ${x.q}${x.say ? `\nspoken: ${String(x.say).slice(0, 220)}` : ''}` }, { inline_data: x.pic }); });
  const body = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
  for (const m of MODELS) { if (spent.has(m)) continue;
    for (let i = 0; i < 3; i++) try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body, signal: AbortSignal.timeout(90000) });
      if (!r.ok) { const e = await r.text(); console.log(`picture check ${m}: HTTP ${r.status}`); if ([400, 402, 403, 404].includes(r.status) || /per ?day/i.test(e)) { spent.add(m); break; } await wait(8000 * (i + 1)); continue; }
      const t = ((await r.json()).candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
      const a = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)); if (!Array.isArray(a) || !a.length) throw new Error('empty answer'); return a;
    } catch (e) { console.log(`picture check ${m}: ${e.message}`); } }
  return [];
}
export async function check(story, items, size = 16) {
  const ok = new Map(); if (!process.env.GEMINI_API_KEY || !items.length) return ok;
  const words = `${story.title} ${story.text || ''}`; story = { ...story, past: /\b(1[0-8]\d\d|19[0-8]\d)s?\b|\b(centur(y|ies)|ancient|world war|archaeolog\w+)\b/i.test(words), glad: /\b(fireworks?|celebrat\w+|festival|parade|carnival|wedding|concert|new year'?s? eve|ring(s|ing)? in)\b/i.test(story.title) };
  const all = items.map((x, n) => ({ ...x, n })); let i = 0;
  await Promise.all([...Array(4)].map(async () => { while (i < all.length) { const x = all[i++]; x.pic = await thumb(x.thumb); } }));
  const seen = all.filter((x) => x.pic); if (seen.length < all.length) console.log(`picture check: ${all.length - seen.length} could not be opened, not used`);
  for (let p = 0; p < seen.length; p += size) { const part = seen.slice(p, p + size);
    for (const a of await ask(story, part)) { const x = part[a.i]; if (!x) continue; const no = verdict(a, story); if (!no) ok.set(x.n, a.kind); console.log(`picture ${no ? 'NO' : 'ok'}: ${x.q} <- ${x.title.slice(0, 80)} = ${a.sees}${no ? ` (${no})` : ''}`); } }
  return ok;
}
