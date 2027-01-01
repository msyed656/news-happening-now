// Google's free allowances first (Flash-Lite 3.5: 500 a day, 3.1: 500 more, Gemma 4: 14,400 but only 16K tokens a minute;
// read on aistudio.google.com/rate-limit 24 Dec), then Claude (operator 23 Dec: "use free then use Claude"). Imported by every
// script that calls Gemini. When the free model answers "daily allowance used up" (or no credit), the same prompt goes to
// Claude Code on the operator's own plan (secret CLAUDE_CODE_OAUTH_TOKEN, made with `claude setup-token`) and the
// answer comes back in Gemini's shape. If Claude's limit is reached too, Gemini's original answer is returned.
// Claude gets NO tools: article text is untrusted, so it can only write text back.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const FREE = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MORE = [{ id: 'gemini-3.1-flash-lite' }, { id: 'gemma-4-31b-it', max: 42000 }, { id: 'gemma-4-26b-a4b-it', max: 42000 }]; // max = prompt characters that fit one minute's tokens
const real = globalThis.fetch; let off = false; let used = 0; const spent = new Set();
function claude(prompt) {
  return new Promise((ok, no) => {
    const env = { ...process.env }; for (const k of Object.keys(env)) if (/^(ANTHROPIC_|YT_|GEMINI_|AZURE_|DVIDS_|GH_|GITHUB_TOKEN)/.test(k)) delete env[k];
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-')); // empty folder: no project files or settings are read
    const args = ['-p', '--model', process.env.CLAUDE_MODEL || 'sonnet', '--tools', '""', '--strict-mcp-config', '--setting-sources', '""', '--no-session-persistence', '--output-format', 'json', '--system-prompt', '"You are a careful news desk assistant. Reply with exactly the output asked for and nothing else."'];
    const p = spawn(`claude ${args.join(' ')}`, { shell: true, cwd, env, timeout: 300000 }); let out = '', err = '';
    p.stdout.on('data', (d) => out += d); p.stderr.on('data', (d) => err += d); p.on('error', no); p.stdin.on('error', () => {});
    p.on('close', (code) => { fs.rmSync(cwd, { recursive: true, force: true }); try { const j = JSON.parse(out); if (j.is_error || !j.result) throw new Error(String(j.result || j.subtype).slice(0, 160)); ok(j.result); } catch (e) { no(new Error(out ? e.message : `claude exit ${code}: ${err.slice(0, 160)}`)); } });
    p.stdin.end(prompt);
  });
}
globalThis.fetch = async (u, o) => {
  const r = await real(u, o); const url = String(u?.url || u);
  if (r.ok || !url.includes('generativelanguage.googleapis.com') || !url.includes(`/${FREE}:`)) return r;
  if (String(o?.body || '').includes('"inline_data"')) return r; // pictures: the helpers below only read text (picture-check.mjs has its own list)
  const why = await r.clone().text(); if (!(r.status === 402 || (r.status === 429 && /per ?day/i.test(why)))) return r;
  const b = JSON.parse(o.body); const wantsJson = b.generationConfig?.responseMimeType === 'application/json';
  const prompt = b.contents.flatMap((c) => c.parts.map((p) => p.text || '')).join('\n');
  const json = (t) => { if (!wantsJson) return t; const a = t.indexOf('{'), z = t.lastIndexOf('}'); if (a < 0 || z < a) throw new Error('no JSON in the answer'); t = t.slice(a, z + 1); return t; };
  for (const m of MORE) { if (spent.has(m.id) || (m.max && prompt.length > m.max)) continue;
    for (let i = 0; i < 4; i++) try {
      const x = await real(url.replace(`/${FREE}:`, `/${m.id}:`), { ...o, signal: AbortSignal.timeout(240000) });
      if (x.ok) { const j = await x.json(); const t = json((j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')); if (!t) throw new Error('empty answer');
        console.log(`AI: ${m.id} answered (${FREE} allowance used up)`); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } }); }
      const e = await x.text(); if ([400, 402, 403, 404].includes(x.status) || /per ?day/i.test(e)) { console.log(`${m.id}: ${x.status}, skipped from here on`); spent.add(m.id); break; }
      await new Promise((s) => setTimeout(s, 20000 * (i + 1))); // per-minute limit or busy
    } catch (e) { console.log(`${m.id}: ${e.message}`); } }
  if (off || !(process.env.CLAUDE_CODE_OAUTH_TOKEN || process.env.CLAUDE_LOCAL)) return r;
  try { const t = json(await claude(prompt));
    console.log(`AI: free Gemini allowance used up, Claude answered (${++used} in this step)`);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) { off = true; console.log(`Claude fallback unavailable: ${e.message}`); return r; }
};
