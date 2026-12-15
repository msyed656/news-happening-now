// Watchdog: every hour, checks that each video was made AND uploaded on time, finds out why when it was not, retries what
// is safe to retry, and keeps one open GitHub issue ("watchdog") describing the problem until it is healthy again.
// Writes data/health.json (the record). Runs in GitHub Actions with GH_TOKEN; YouTube secrets for the login check.
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64e6 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); } };
const now = Date.now(); const H = 3600e3;
const state = fs.existsSync('data/state.json') ? JSON.parse(fs.readFileSync('data/state.json', 'utf8')) : { log: [] };
const health = fs.existsSync('data/health.json') ? JSON.parse(fs.readFileSync('data/health.json', 'utf8')) : { checks: [] };
const problems = []; const actions = [];

// 1. on time? last uploaded Short within 80 min, last uploaded long-form within 4.5 h
const last = (kind) => [...state.log].reverse().find((l) => l.kind === kind && l.youtube);
for (const [kind, max] of [['short', 1.35 * H], ['long', 4.6 * H]]) {
  const l = last(kind); const age = l ? now - Date.parse(l.at) : Infinity;
  if (age > max) problems.push({ what: `${kind === 'short' ? 'Hourly Short' : '4-hourly long-form'} is late`, detail: l ? `last one uploaded ${(age / H).toFixed(1)} h ago: ${l.youtube}` : 'none uploaded yet' });
}
// 2. why? read the latest failed runs' logs and classify
const runs = JSON.parse(sh('gh run list --workflow news.yml --limit 12 --json databaseId,conclusion,status,createdAt,event') || '[]');
const DIAG = [
  [/quotaExceeded|exceeded your quota|uploadLimitExceeded/i, 'YouTube upload quota used up for today (resets at midnight Pacific). Videos are kept as run artifacts.', 'wait'],
  [/invalid_grant|YouTube auth failed|unauthorized_client|token is not for News/i, 'YouTube login no longer works: the refresh token or client secret changed. Re-authorize and update the YT_* secrets.', 'human'],
  [/GEMINI_API_KEY not set|API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i, 'Gemini key missing or invalid: update the GEMINI_API_KEY secret.', 'human'],
  [/no longer available|models\/.* is not found/i, 'Gemini model retired: set GEMINI_MODEL secret/variable to the current model named in the log.', 'human'],
  [/2\+ independent sources|no new trending/i, 'No story passed the fact check this hour (fewer than 2 independent outlets). Nothing was published, on purpose.', 'retry'],
  [/Gemini (429|5\d\d)|Gemini kept failing|fetch failed|ECONNRESET|ETIMEDOUT/i, 'Network or Gemini rate-limit hiccup.', 'retry'],
  [/PRONOUNCE QA: FAIL/i, 'Pronunciation check failed on a word: add it to kit/qa/news-terms.tsv.', 'retry'],
  [/bad scene count|bad length|Unexpected token|JSON/i, 'The script did not pass the format gate.', 'retry'],
  [/No frame found|Target closed|ENOENT|ENOMEM|Killed|delayRender/i, 'Render crashed (browser/memory).', 'retry'],
  [/AZURE|cognitiveservices|401|403/i, 'Azure voice failed: check AZURE_SPEECH_KEY / region, or the free monthly limit.', 'human'],
];
const failed = runs.filter((r) => r.conclusion === 'failure' && now - Date.parse(r.createdAt) < 3 * H);
for (const r of failed.slice(0, 3)) {
  const log = sh(`gh run view ${r.databaseId} --log-failed`).slice(-20000);
  const d = DIAG.find(([re]) => re.test(log));
  problems.push({ what: `Run ${r.databaseId} failed`, detail: d ? d[1] : 'Unknown error, see the run log', fix: d ? d[2] : 'human', log: log.split('\n').filter((x) => /error|fail|exceed|invalid/i.test(x)).slice(-6).join('\n') });
}
// 3. YouTube login still works?
if (process.env.YT_REFRESH_TOKEN) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: process.env.YT_CLIENT_ID, client_secret: process.env.YT_CLIENT_SECRET, refresh_token: process.env.YT_REFRESH_TOKEN, grant_type: 'refresh_token' }) }).then((x) => x.json()).catch(() => ({}));
  if (!r.access_token) problems.push({ what: 'YouTube login check failed', detail: `${r.error || 'no response'}: re-authorize the channel and update YT_REFRESH_TOKEN`, fix: 'human' });
}
// 4. act: retry safe failures (max 2 re-runs per 3 h), never retry a quota or login problem
const running = runs.some((r) => r.status !== 'completed');
const recentRetries = (health.checks || []).filter((c) => now - Date.parse(c.at) < 3 * H).flatMap((c) => c.actions || []).filter((a) => a.startsWith('re-ran')).length;
const wantsRetry = problems.some((p) => p.fix === 'retry') || problems.some((p) => /late/.test(p.what) && !problems.some((q) => ['wait', 'human'].includes(q.fix)));
if (wantsRetry && !running && recentRetries < 2) { sh('gh workflow run news.yml -f kind=short'); actions.push('re-ran the hourly Short'); }
// The hourly chain itself can break (15 Dec: the step that queues the next run hit a network timeout). `running` above
// is always true while the long-form chain waits, so check the Short directly: no Short uploaded for 1.5 h -> restart
// the Short chain (a duplicate chain cancels itself through the concurrency group).
const lastShort = last('short');
if (!lastShort || now - Date.parse(lastShort.at) > 1.5 * H) {
  const restarts = (health.checks || []).filter((c) => now - Date.parse(c.at) < 3 * H).flatMap((c) => c.actions || []).filter((a) => a.startsWith('restarted')).length;
  if (restarts < 2) { sh('gh workflow run news.yml -f kind=short -f chain=yes'); actions.push('restarted the hourly Short chain'); }
}
// 5. record + one issue
const ok = problems.length === 0;
health.checks = [...(health.checks || []), { at: new Date().toISOString(), ok, problems, actions }].slice(-500);
health.status = ok ? 'healthy' : problems.map((p) => p.what).join('; ');
fs.mkdirSync('data', { recursive: true }); fs.writeFileSync('data/health.json', JSON.stringify(health, null, 1));
const issue = JSON.parse(sh('gh issue list --label watchdog --state open --json number --limit 1') || '[]')[0];
if (!ok) {
  const body = `**Checked:** ${new Date().toISOString()}\n\n${problems.map((p) => `### ${p.what}\n${p.detail}\n${p.fix === 'human' ? '**Needs a person.**' : p.fix === 'wait' ? 'Will clear on its own.' : 'Retried automatically.'}${p.log ? `\n\`\`\`\n${p.log}\n\`\`\`` : ''}`).join('\n\n')}\n\n**Actions taken:** ${actions.join(', ') || 'none'}`;
  fs.writeFileSync('/tmp/wd.md', body);
  if (issue) sh(`gh issue comment ${issue.number} --body-file /tmp/wd.md`);
  else { sh('gh label create watchdog --color D93F0B --force'); sh(`gh issue create --title "Watchdog: videos are not going out on time" --label watchdog --body-file /tmp/wd.md`); }
} else if (issue) sh(`gh issue close ${issue.number} --comment "Healthy again: Shorts and long-forms are uploading on time."`);
console.log(ok ? 'healthy' : JSON.stringify(problems, null, 1), actions);
