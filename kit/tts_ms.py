# News Now narration with Microsoft neural voice (operator 10 Dec picked voice 6 = en-US-GuyNeural).
# PRODUCTION = Azure Speech (free F0 tier, 0.5M chars/month) when AZURE_SPEECH_KEY + AZURE_SPEECH_REGION are set.
# Without them it falls back to edge-tts (Edge read-aloud) and marks the audio PREVIEW ONLY: never upload that.
# usage: python newsnow/kit/tts_ms.py <storyDir>   writes vo/scene-N.wav, vo/timing.json, vo/engine.txt (same shape as tts.ts)
import asyncio, json, os, re, subprocess, sys, time, urllib.error, urllib.request
from xml.sax.saxutils import escape
d = sys.argv[1]; spec = json.load(open(f'{d}/spec.json', encoding='utf-8')); os.makedirs(f'{d}/vo', exist_ok=True)
voice = spec.get('ms_voice', 'en-US-GuyNeural'); rate = spec.get('ms_rate', '+6%'); pitch = spec.get('ms_pitch', '+0Hz'); vol = spec.get('ms_volume', '+0%'); style = spec.get('ms_style')
key, region = os.environ.get('AZURE_SPEECH_KEY'), os.environ.get('AZURE_SPEECH_REGION')
engine = 'azure' if key and region else 'edge-preview'
# EXACT SOUNDS: spec['ipa'] maps a word in the narration to its IPA (set by the pronunciation checks); Serena and Brian obey it
IPA = {k: v for k, v in (spec.get('ipa') or {}).items() if k and v}
def possessive(p): return p + ('ɪz' if re.search(r'[szʃʒ]$', p) else 's' if re.search(r'[ptkfθ]$', p) else 'z')
def sounds(text):
    if not IPA: return escape(text)
    rx = re.compile(r"(?<!\w)(" + '|'.join(re.escape(k) for k in sorted(IPA, key=len, reverse=True)) + r")(['\u2019]s)?(?!\w)")
    out, at = '', 0
    for m in rx.finditer(text):
        p = IPA[m[1]]; p = possessive(p) if m[2] else p
        out += escape(text[at:m.start()]) + f'<phoneme alphabet="ipa" ph="{escape(p)}">{escape(m[0])}</phoneme>'; at = m.end()
    return out + escape(text[at:])
def azure(text, mp3, exact=True):
    # natural delivery (23 Dec): no prosody wrapper unless a spec really changes something; HD voices set their own pace and tone
    plain = all(float(x.rstrip('%Hz')) == 0 for x in (rate, pitch, vol))
    said = sounds(text) if exact else escape(text)
    body = said if plain else f"<prosody rate='{rate}' pitch='{pitch}' volume='{vol}'>{said}</prosody>"
    if style: body = f"<mstts:express-as style='{style}'>{body}</mstts:express-as>"
    ssml = f"<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='en-US'><voice name='{voice}'>{body}</voice></speak>"
    req = urllib.request.Request(f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1', data=ssml.encode(), method='POST',
        headers={'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-160kbitrate-mono-mp3', 'User-Agent': 'newsnow-tts'})
    # Azure F0 allows ~20 requests a minute; a 48-scene long-form bursts past that (HTTP 429, 11 Dec): wait and retry
    for n in range(8):
        try: return open(mp3, 'wb').write(urllib.request.urlopen(req).read())
        except urllib.error.HTTPError as e:
            if e.code == 400 and exact and said != escape(text): print('exact sounds refused, using the respelling'); return azure(text, mp3, False)
            if e.code not in (429, 503) or n == 7: raise
            w = int(e.headers.get('Retry-After') or 0) or 10 * (n + 1); print(f'azure {e.code}: waiting {w}s'); time.sleep(w)
async def edge(text, mp3):
    import edge_tts
    for n in range(5):  # the preview service drops connections now and then
        try: return await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, volume=vol).save(mp3)
        except Exception as e:
            if n == 4: raise
            print('retry', n + 1, type(e).__name__); await asyncio.sleep(4 * (n + 1))
out = []
if engine != 'azure' and ':' in voice: voice = spec.get('ms_fallback', 'en-US-BrianNeural')  # edge preview has no HD voices
def say_all():
    for i, s in enumerate(spec['scenes']): azure(s.get('say') or s['text'], f'{d}/vo/scene-{i}.mp3')
if engine == 'azure':  # whole video in one voice: if the HD voice is refused, redo every scene with the standard one
    try: say_all()
    except urllib.error.HTTPError as e:
        if not spec.get('ms_fallback') or voice == spec['ms_fallback']: raise
        print(f'HD voice refused ({e.code}): using', spec['ms_fallback']); voice = spec['ms_fallback']; say_all()
print('ms voice', voice)
for i, s in enumerate(spec['scenes']):
    t = s.get('say') or s['text']; mp3 = f'{d}/vo/scene-{i}.mp3'; wav = f'{d}/vo/scene-{i}.wav'
    if engine != 'azure': asyncio.run(edge(t, mp3))
    # trim leading/trailing silence like the Kokoro path
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-ar', '24000', '-ac', '1', wav] if not spec.get('ms_punch') else ['ffmpeg', '-y', '-loglevel', 'error', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,highpass=f=80,equalizer=f=3000:t=q:w=1.4:g=2,acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=3,alimiter=limit=0.97', '-ar', '24000', '-ac', '1', wav] if spec.get('ms_punch') == 'soft' else ['ffmpeg', '-y', '-loglevel', 'error', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,highpass=f=90,equalizer=f=2800:t=q:w=1.2:g=4,equalizer=f=5500:t=q:w=1.5:g=2,acompressor=threshold=-24dB:ratio=6:attack=3:release=80:makeup=6,alimiter=limit=0.97', '-ar', '24000', '-ac', '1', wav], check=True)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], capture_output=True, text=True).stdout)
    os.remove(mp3); out.append({'i': i, 'file': wav, 'dur': round(dur, 3), 'sentences': [{'index': 0, 'text': t, 'start': 0, 'end': round(dur, 3)}]})
    print(i, round(dur, 3), t[:50])
json.dump(out, open(f'{d}/vo/timing.json', 'w'), indent=1); open(f'{d}/vo/engine.txt', 'w').write(engine + '\n'); print('engine', engine)
