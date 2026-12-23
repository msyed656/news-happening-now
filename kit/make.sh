#!/usr/bin/env bash
# News Happening Now: ONE command, spec.json -> final.mp4. $0: local Kokoro or Azure F0 voice, Remotion render, ffmpeg.
# usage: bash kit/make.sh <storyDir>   (run from the repo root; storyDir holds spec.json [+ images/clips])
# Before this runs, the spec's narration must be written with the humanizer rules and every fact sourced (2+ outlets).
set -euo pipefail
D="$1"; K="$(cd "$(dirname "$0")" && pwd)"
PY=python3; $PY -c 1 2>/dev/null || PY=python
# Azure key: env (GitHub secret) or ONLY the two AZURE_SPEECH lines of a local .env. Never source the whole .env.
if [ -z "${AZURE_SPEECH_KEY:-}" ] && [ -f .env ]; then
  export AZURE_SPEECH_KEY="$(grep -m1 '^AZURE_SPEECH_KEY=' .env | cut -d= -f2- | tr -d '\r ')"
  export AZURE_SPEECH_REGION="$(grep -m1 '^AZURE_SPEECH_REGION=' .env | cut -d= -f2- | tr -d '\r ')"
fi
mkdir -p "$D/public"
cp "$K"/fonts/mono/*.ttf "$K"/fonts/unbounded/*.ttf "$K"/fonts/tinos/*.ttf "$K"/assets/*.png "$D/public/"
find "$D" -maxdepth 1 \( -name '*.jpg' -o -name '*.png' -o -name '*.mp4' -o -name '*.webp' \) ! -name 'final*.mp4' ! -name 'preview*.mp4' -exec cp {} "$D/public/" \;
node "$K/qa/pronounce-qa.mjs" "$D"                                  # QA gate: pronunciation
node "$K/qa/pronounce-ai.mjs" "$D" || echo "pronounce-ai check failed to run"   # every name/long word, read as the voice will
# VOICE: alternate female (Kokoro af_heart) / Brian (Azure). VOICE=female|brian, else spec, else by UTC hour parity.
V=${VOICE:-$($PY -c "import json,sys;v=json.load(open(sys.argv[1]+'/spec.json',encoding='utf-8')).get('voice','');print('female' if v=='af_heart' else 'brian' if v.startswith('ms:') else '')" "$D")}
[ -n "$V" ] || V=$( [ $(( 10#$(date -u +%H) % 2 )) -eq 0 ] && echo female || echo brian )
$PY -c "import json,sys;p=sys.argv[1]+'/spec.json';j=json.load(open(p,encoding='utf-8'))
j.update(voice='af_heart',speed=1.03) if sys.argv[2]=='female' else j.update(voice='ms:en-US-BrianNeural',ms_voice='en-US-Brian:DragonHDLatestNeural',ms_fallback='en-US-BrianNeural',ms_rate='+0%',ms_pitch='+0Hz',ms_volume='+0%',ms_punch='soft')
json.dump(j,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1)" "$D" "$V"
echo "voice: $V"
if [ "$V" = female ]; then node "$K/tts_kokoro.mjs" "$D"
# Azure refused (free monthly limit, key, outage): switch this video to the free Kokoro voice instead of failing it
elif ! $PY "$K/tts_ms.py" "$D"; then echo "Azure voice failed: using the free female voice instead"
  $PY -c "import json,sys;p=sys.argv[1]+'/spec.json';j=json.load(open(p,encoding='utf-8'));j.update(voice='af_heart',speed=1.03);json.dump(j,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1)" "$D"
  node "$K/tts_kokoro.mjs" "$D"; fi
node "$K/timeline.cjs" "$D"
node "$K/prep.mjs" "$D"
BED=${BED:-0.22} $PY -I "$K/news_score.py" "$D"
rm -rf "$D/render/parts"
NN_COMP=${NN_COMP:-$($PY -c "import json,sys;print(json.load(open(sys.argv[1]+'/spec.json',encoding='utf-8')).get('comp','poster'))" "$D")} node "$K/render.ts" "$D" chunks 300
J=$(ffmpeg -i "$D/render/mix.wav" -af loudnorm=I=-12:TP=-1:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
M=$(echo "$J" | $PY -c "import json,sys;d=json.load(sys.stdin);print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -y -loglevel error -i "$D/render/mix.wav" -af "loudnorm=I=-12:TP=-1:LRA=11:$M:linear=true,aresample=48000" "$D/render/mix-loud.wav"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$D/render/parts/list.txt" -i "$D/render/mix-loud.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest "$D/final.mp4"
ffmpeg -y -loglevel error -i "$D/final.mp4" -vf "fps=0.5,scale=216:-1,tile=10x2" -frames:v 1 "$D/sheet.jpg"
echo "made $D/final.mp4 (voice $(cat "$D/vo/engine.txt"))"
