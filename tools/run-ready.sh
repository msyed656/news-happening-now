#!/usr/bin/env bash
# Render + publish a story that is already written (stories/queue/<id>), optionally at a scheduled time.
# usage: bash tools/run-ready.sh <storyDir> [publishAt ISO]
set -euo pipefail
cd "$(dirname "$0")/.."
D="$1"; AT="${2:-}"
bash kit/make.sh "$D"
node tools/describe.mjs "$D"
node tools/upload.mjs "$D" public $AT 2>&1 | tee "$D/upload.log"
[ -f "$D/upload.json" ] || { echo "UPLOAD FAILED: $(tail -2 "$D/upload.log")"; exit 1; }
node -e "
const fs=require('fs');const p='data/state.json';const s=fs.existsSync(p)?JSON.parse(fs.readFileSync(p)):{covered:[],styleIdx:-1,voice:'brian',log:[]};
const r=JSON.parse(fs.readFileSync('$D/rotation.json'));const u=JSON.parse(fs.readFileSync('$D/upload.json'));
s.covered.push({title:r.story,at:new Date().toISOString()});s.log.push({at:new Date().toISOString(),kind:JSON.parse(fs.readFileSync('$D/spec.json')).format==='long'?'long':'short',dir:'$D',style:r.style,voice:r.voice,youtube:u.url,publishAt:u.publishAt||null});fs.writeFileSync(p,JSON.stringify(s,null,1));"
rm -rf "$D/render" "$D/public"
echo "$D" > .last-story
