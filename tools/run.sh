#!/usr/bin/env bash
# One video, start to finish: trending story -> script -> pictures -> voice -> render -> YouTube (public).
# usage: bash tools/run.sh short|long [--no-upload]
set -euo pipefail
UPFAIL=
cd "$(dirname "$0")/.."
KIND=${1:-short}; UP=${2:-}
D="stories/$(date -u +%Y-%m-%d)/$(date -u +%H%M)-$KIND"
# runs can start before the previous run's record is pushed (a chained run waits in the queue with an old checkout):
# read the newest covered-stories list, so two runs never make the same story (two "Punch the monkey" Shorts, 11 Dec)
git pull -q --rebase 2>/dev/null || git pull -q 2>/dev/null || echo "could not refresh the covered-stories list"
node kit/write.mjs "$KIND" "$D"
node kit/images.mjs "$D"
bash kit/make.sh "$D"
node tools/describe.mjs "$D"
if [ "$UP" != "--no-upload" ]; then
  if node tools/upload.mjs "$D" public 2>&1 | tee "$D/upload.log"; [ -f "$D/upload.json" ]; then echo "uploaded"; else echo "UPLOAD FAILED: $(tail -2 "$D/upload.log") (video kept as a workflow artifact)"; UPFAIL=1; fi
fi
# remember what was covered + rotate style/voice (committed back by the workflow)
node -e "
const fs=require('fs');const p='data/state.json';const s=fs.existsSync(p)?JSON.parse(fs.readFileSync(p)):{covered:[],styleIdx:-1,voice:'brian',log:[]};
const r=JSON.parse(fs.readFileSync('$D/rotation.json'));const u=fs.existsSync('$D/upload.json')?JSON.parse(fs.readFileSync('$D/upload.json')):null;
s.styleIdx=r.styleIdx;s.lastStyle=r.style;s.voice=r.voice;s.covered.push({title:r.story,at:new Date().toISOString()});s.covered=s.covered.slice(-200);
const ue=fs.existsSync('$D/upload.log')&&!u?fs.readFileSync('$D/upload.log','utf8').slice(-300):null;s.log.push({at:new Date().toISOString(),kind:'$KIND',dir:'$D',style:r.style,voice:r.voice,youtube:u&&u.url,upload_error:ue});s.log=s.log.slice(-300);fs.mkdirSync('data',{recursive:true});fs.writeFileSync(p,JSON.stringify(s,null,1));"
# keep the repo small: the video goes to YouTube + artifacts, not git
rm -rf "$D/render" "$D/public" "$D/vo"/*.mp3
echo "$D" > .last-story
[ -z "${UPFAIL:-}" ] || exit 1
