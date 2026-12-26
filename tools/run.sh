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
# FLAVOR by slot (operator 16 Dec): Shorts every 30 min at :07/:37 cycle news -> mystery -> care (00:07 UTC = news);
# long-forms every 80 min from 02:42 cycle news -> mystery -> care, so the care video comes before each news one and the
# mystery video after it. The slot is the run's start time (START_AFTER), else now rounded down to the slot.
[ -n "${BRIEF:-}" ] && FLAVOR=${FLAVOR:-news}  # a one-off topic report is news
if [ -z "${FLAVOR:-}" ]; then
  T=$(date -u -d "${START_AFTER:-now}" +%s 2>/dev/null || date -u +%s)
  if [ "$KIND" = long ]; then k=$(( ((T - 9720 + 2400) / 4800) % 3 )); else k=$(( ((T - 420 + 900) / 1800) % 3 )); fi
  FLAVOR=$(echo "news mystery care" | cut -d' ' -f$((k + 1)))
fi
export FLAVOR; echo "flavor: $FLAVOR"
# exit 75 = today's free AI allowance is used up: no video this slot, but not a failure
rc=0; node kit/write.mjs "$KIND" "$D" || rc=$?
if [ $rc -eq 75 ]; then echo "no video this slot: free AI allowance used up"; echo "none (free AI allowance used up)" > .last-story; exit 0; elif [ $rc -ne 0 ]; then exit $rc; fi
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
s.styleIdx=r.styleIdx;s.lastStyle=r.style;s.voice=r.voiceState||r.voice;s.covered.push({title:r.story,topic:r.topic||'',kind:'$KIND',flavor:r.flavor||'news',at:new Date().toISOString()});s.covered=s.covered.slice(-200);
const ue=fs.existsSync('$D/upload.log')&&!u?fs.readFileSync('$D/upload.log','utf8').slice(-300):null;s.log.push({at:new Date().toISOString(),kind:'$KIND',flavor:r.flavor||'news',dir:'$D',style:r.style,comp:r.comp||'studio',design:r.design,voice:r.voice,youtube:u&&u.url,upload_error:ue});s.log=s.log.slice(-300);fs.mkdirSync('data',{recursive:true});fs.writeFileSync(p,JSON.stringify(s,null,1));"
# keep the repo small: the video goes to YouTube + artifacts, not git
rm -rf "$D/render" "$D/public" "$D/vo"/*.mp3
echo "$D" > .last-story
[ -z "${UPFAIL:-}" ] || exit 1
