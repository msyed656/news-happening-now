#!/usr/bin/env bash
# Render + publish a story that is already written (stories/queue/<id>), optionally at a scheduled time.
# usage: bash tools/run-ready.sh <storyDir> [publishAt ISO]
set -euo pipefail
cd "$(dirname "$0")/.."
D="$1"; AT="${2:-}"
# REDO (a published story whose clips were not kept): fetch the pictures again, then voice + render from the script
if [ -n "${REPLACES:-}" ] && { [ -f "$D/upload.json" ] || [ -f "$D/upload-replaced.json" ]; }; then
  [ -f "$D/upload.json" ] && mv "$D/upload.json" "$D/upload-replaced.json"; rm -f "$D/upload.log"
  node -e "const fs=require('fs');const p='$D/spec.json';const s=JSON.parse(fs.readFileSync(p));
for(const c of s.scenes){delete c.say;const v=c.vis||{};if(v.photo&&v.type!=='outro')v.photo='auto';delete v.bg;delete v.credit;}
delete s.photos;delete s.clips;s.sources=(s.sources||[]).filter(x=>!/^(Photo|Video)/.test(x));fs.writeFileSync(p,JSON.stringify(s,null,1));"
  node kit/images.mjs "$D"
fi
bash kit/make.sh "$D"
node tools/describe.mjs "$D"
node tools/upload.mjs "$D" public $AT 2>&1 | tee "$D/upload.log"
[ -f "$D/upload.json" ] || { echo "UPLOAD FAILED: $(tail -2 "$D/upload.log")"; exit 1; }
# the corrected version is up: take the old one off the channel (private, not deleted)
[ -z "${REPLACES:-}" ] || node tools/takedown.mjs "$REPLACES" || echo "could not make $REPLACES private: do it in YouTube Studio"
node -e "
const fs=require('fs');const p='data/state.json';const s=fs.existsSync(p)?JSON.parse(fs.readFileSync(p)):{covered:[],styleIdx:-1,voice:'brian',log:[]};
const r=JSON.parse(fs.readFileSync('$D/rotation.json'));const u=JSON.parse(fs.readFileSync('$D/upload.json'));
s.covered.push({title:r.story,at:new Date().toISOString()});s.log.push({at:new Date().toISOString(),kind:JSON.parse(fs.readFileSync('$D/spec.json')).format==='long'?'long':'short',dir:'$D',style:r.style,voice:r.voice,youtube:u.url,publishAt:u.publishAt||null});fs.writeFileSync(p,JSON.stringify(s,null,1));"
rm -rf "$D/render" "$D/public"
echo "$D" > .last-story
