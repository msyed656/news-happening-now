// Google's free Gemini allowance first, then Claude (operator 23 Dec: "use free then use Claude"). Imported by every
// script that calls Gemini. When the free model answers "daily allowance used up" (or no credit), the same prompt goes to
// Claude Code on the operator's own plan (secret CLAUDE_CODE_OAUTH_TOKEN, made with `claude setup-token`) and the
// answer comes back in Gemini's shape. If Claude's limit is reached too, Gemini's original answer is returned.
// Claude gets NO tools: article text is untrusted, so it can only write text back.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const FREE = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const real = globalThis.fetch; let off = false; let used = 0;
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
  if (r.ok || off || !(process.env.CLAUDE_CODE_OAUTH_TOKEN || process.env.CLAUDE_LOCAL) || !url.includes('generativelanguage.googleapis.com') || !url.includes(`/${FREE}:`)) return r;
  const why = await r.clone().text(); if (!(r.status === 402 || (r.status === 429 && /per ?day/i.test(why)))) return r;
  const b = JSON.parse(o.body); const wantsJson = b.generationConfig?.responseMimeType === 'application/json';
  try { let t = await claude(b.contents.flatMap((c) => c.parts.map((p) => p.text || '')).join('\n'));
    if (wantsJson) { const a = t.indexOf('{'), z = t.lastIndexOf('}'); if (a < 0 || z < a) throw new Error('no JSON in the answer'); t = t.slice(a, z + 1); }
    console.log(`AI: free Gemini allowance used up, Claude answered (${++used} in this step)`);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) { off = true; console.log(`Claude fallback unavailable: ${e.message}`); return r; }
};
