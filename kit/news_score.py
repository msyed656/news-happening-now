# News Happening Now v4 (copy of v3 + siren SFX for the neon alarm hook): ORIGINAL news-theme score + sound effects, synthesised in numpy ($0, no licences,
# no Content ID risk), mixed under the narration with ducking. Every SFX lands on a timeline.json cue.
# usage: python -I news_score.py <storyDir>     -> <dir>/render/mix.wav (48 kHz stereo, loudness-normalised)
# Score: mood-driven (see MOODS); default 120 BPM, D minor, i-VI-III-VII (Dm Bb F C). Ticking-clock 16ths, plucked pulse synth, sub bass,
# kick/clap, brass stabs + timpani + crash on every scene change, glock motif, risers. Tension drop in the
# radar scene, lift in the outro.
import json, os, subprocess, sys, wave
import numpy as np

D = os.path.abspath(sys.argv[1]); KIT = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(D, 'timeline.json'), encoding='utf-8'))
SR = 48000; T = TL['total']; N = int(T * SR) + SR
rng = np.random.default_rng(42)
FF = os.environ.get('FFMPEG_PATH', 'ffmpeg')

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(d * SR)) / SR
def add(buf, t0, x, gain=1.0, pan=0.0):
    i = int(round(t0 * SR));
    if i < 0: x = x[-i:]; i = 0
    j = min(len(buf), i + len(x));
    if j <= i: return
    l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    if x.ndim == 1: buf[i:j, 0] += x[:j - i] * gain * l * 1.414; buf[i:j, 1] += x[:j - i] * gain * r * 1.414
    else: buf[i:j] += x[:j - i] * gain
def env(n, a=0.005, r=0.03):
    e = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def lp(x, w):  # cheap low-pass: moving average of width w samples
    if w <= 1: return x
    k = np.ones(int(w)) / int(w); return np.convolve(x, k, mode='same')
def hp(x, w): return x - lp(x, w)
def noise(d): return rng.standard_normal(int(d * SR))

# ---------------- instruments ----------------
def pluck(f, d, bright=1.0):
    t = tt(d); x = np.zeros_like(t)
    for k in range(1, 14):
        if f * k > 16000: break
        x += np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (4 + k * 2.6 / bright))
    return x * env(len(t), 0.003, 0.02) * np.exp(-t * 5)
def bass(f, d):
    t = tt(d); x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t)
    return np.tanh(1.6 * x) * env(len(t), 0.006, 0.04) * np.exp(-t * 1.5)
def saw(f, t, n=12, roll=0.8):
    x = np.zeros_like(t)
    for k in range(1, n + 1):
        if f * k > 15000: break
        x += np.sin(2 * np.pi * f * k * t + k) * roll ** k / k
    return x
def pad(fs, d):
    t = tt(d); x = sum(saw(f * dt, t, 10, 0.72) for f in fs for dt in (0.997, 1.0, 1.004))
    return x / (3 * len(fs)) * env(len(t), 0.35, 0.6)
def stab(fs, d=0.9):
    t = tt(d); x = sum(saw(f, t, 18, 0.9) + 0.5 * np.sign(np.sin(2 * np.pi * f * t)) * 0.15 for f in fs)
    return np.tanh(1.3 * x / len(fs)) * env(len(t), 0.008, 0.1) * np.exp(-t * 4.2)
def kick(a=1.0):
    t = tt(0.45); f = 45 + 110 * np.exp(-t * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    return a * (np.sin(ph) * np.exp(-t * 8) + 0.25 * noise(0.45) * np.exp(-t * 250))
def clap():
    t = tt(0.25); n = hp(noise(0.25), 12)
    e = np.exp(-t * 22) + 0.6 * np.exp(-np.maximum(0, t - 0.012) * 30) * (t > 0.012)
    return n * e * 0.55 + 0.3 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
def tick(a=1.0):
    t = tt(0.05); return a * (0.6 * np.sin(2 * np.pi * 3100 * t) * np.exp(-t * 140) + 0.5 * hp(noise(0.05), 3) * np.exp(-t * 90))
def timp(f=73.4, a=1.0):
    t = tt(1.6); fr = f * (1 + 0.06 * np.exp(-t * 12)); ph = 2 * np.pi * np.cumsum(fr) / SR
    return a * (np.sin(ph) * np.exp(-t * 2.6) + 0.35 * lp(noise(1.6), 30) * np.exp(-t * 14))
def crash(a=1.0, d=2.2):
    t = tt(d); return a * hp(noise(d), 5) * np.exp(-t * 2.3) * env(len(t), 0.002, 0.3) * 0.5
def riser(d=1.0):
    t = tt(d); p = t / d; n = noise(d)
    return (hp(n, 40) * (1 - p) + hp(n, 3) * p) * p ** 2.2 * 0.6
def glock(f, d=1.2):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6)) * np.exp(-t * 3.5) * env(len(t), 0.002, 0.05)

# ---------------- SFX ----------------
def wav(path):
    raw = subprocess.run([FF, '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
def sfx_stamp():
    t = tt(0.35); f = 60 + 70 * np.exp(-t * 30); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 18) * 0.9 + lp(noise(0.35), 8) * np.exp(-t * 35) * 0.9 + hp(noise(0.35), 3) * np.exp(-t * 160) * 0.5
def sfx_pop():
    t = tt(0.09); f = 500 + 900 * t / 0.09; ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 35) * 0.7
def sfx_jet(d=2.4):
    t = tt(d); n = noise(d); dark, bright = lp(n, 60), lp(n, 5); m = np.exp(-((t - d * 0.55) / (d * 0.22)) ** 2)
    x = (dark * (1 - m) + bright * m) * (0.25 + 0.75 * m) * env(len(t), 0.3, 0.6)
    pan = np.linspace(-0.8, 0.8, len(t)); return np.stack([x * np.sqrt(0.5 * (1 - pan)), x * np.sqrt(0.5 * (1 + pan))], 1) * 1.4
def sfx_ping():
    t = tt(1.2); return (np.sin(2 * np.pi * 1480 * t) + 0.2 * np.sin(2 * np.pi * 2960 * t)) * np.exp(-t * 4) * 0.45
def sfx_blip():
    a = np.sin(2 * np.pi * 880 * tt(0.06)) * env(int(0.06 * SR), 0.002, 0.02); b = np.sin(2 * np.pi * 1320 * tt(0.08)) * env(int(0.08 * SR), 0.002, 0.03)
    return np.concatenate([a, np.zeros(int(0.03 * SR)), b]) * 0.4
def sfx_draw(d=0.75):
    t = tt(d); return hp(noise(d), 2) * (0.55 + 0.45 * np.sin(2 * np.pi * 26 * t)) * env(len(t), 0.03, 0.1) * 0.12
def sfx_switch():
    c = lambda: hp(noise(0.012), 2) * np.exp(-tt(0.012) * 400)
    return np.concatenate([c(), np.zeros(int(0.045 * SR)), c() * 1.2, np.zeros(int(0.02 * SR)), np.sin(2 * np.pi * 2000 * tt(0.05)) * np.exp(-tt(0.05) * 60) * 0.3]) * 0.9
def sfx_siren(d=1.6):
    t = tt(d); f = 900 + 500 * np.sin(2 * np.pi * 2.4 * t)  # wailing police siren
    ph = 2 * np.pi * np.cumsum(f) / SR; x = np.sign(np.sin(ph)) * 0.35 + np.sin(ph) * 0.4
    return lp(x, 3) * env(len(t), 0.01, 0.4) * 0.9
def ticks(n, gap=0.15, f0=700, f1=1500):
    out = np.zeros(int((n * gap + 0.2) * SR))
    for k in range(n):
        f = f0 + (f1 - f0) * k / max(1, n - 1); t = tt(0.07); x = np.sin(2 * np.pi * f * t) * np.exp(-t * 50) * 0.5
        i = int(k * gap * SR); out[i:i + len(x)] += x
    return out

# ---------------- score: mood follows the story (timeline "tone", from the writer) ----------------
# tragedy: slow, soft, minor, no drums, no hits, quieter.  conflict: tense minor pulse + clock, light kick.
# serious: steady neutral pulse.  science/light: bright major, full kit.  history: warm, slower, sparse.
DM = [(38, [62, 65, 69]), (34, [58, 62, 65]), (41, [60, 65, 69]), (36, [60, 64, 67])]   # Dm Bb F C
SAD = [(38, [62, 65, 69]), (34, [58, 62, 65]), (31, [55, 58, 62]), (33, [57, 61, 64])]  # Dm Bb Gm A
MAJ = [(36, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]  # C G Am F
WARM = [(41, [57, 60, 65]), (36, [55, 60, 64]), (38, [57, 62, 65]), (34, [58, 62, 65])] # F C Dm Bb
MOODS = {
  'tragedy':  dict(bpm=66,  ch=SAD,  every=4, clock=False, kicks=[],            clap=False, glock=False, hits='none', pad=0.20, bed=0.75, sfx=0.45, motif=None),
  'conflict': dict(bpm=92,  ch=SAD,  every=2, clock=True,  kicks=[0, 2],        clap=False, glock=False, hits='soft', pad=0.13, bed=0.95, sfx=0.8,  motif=None),
  'serious':  dict(bpm=108, ch=DM,   every=2, clock=True,  kicks=[0, 2, 2.75],  clap=True,  glock=False, hits='soft', pad=0.11, bed=1.0,  sfx=0.9,  motif=None),
  'science':  dict(bpm=120, ch=MAJ,  every=1, clock=False, kicks=[0, 2, 2.75],  clap=True,  glock=True,  hits='big',  pad=0.10, bed=1.0,  sfx=1.0,  motif=[72, 79, 76, 74]),
  'light':    dict(bpm=124, ch=MAJ,  every=1, clock=False, kicks=[0, 1, 2, 3],  clap=True,  glock=True,  hits='big',  pad=0.10, bed=1.0,  sfx=1.0,  motif=[72, 76, 79, 84]),
  'history':  dict(bpm=84,  ch=WARM, every=4, clock=False, kicks=[0],           clap=False, glock=True,  hits='soft', pad=0.16, bed=0.9,  sfx=0.7,  motif=[69, 72, 77, 76]),
  'default':  dict(bpm=120, ch=DM,   every=1, clock=True,  kicks=[0, 2, 2.75],  clap=True,  glock=True,  hits='big',  pad=0.10, bed=1.0,  sfx=1.0,  motif=[74, 81, 77, 76]),
}
MOOD = TL.get('tone') if TL.get('tone') in MOODS else 'default'; M = MOODS[MOOD]
print('music mood:', MOOD, M['bpm'], 'BPM')
mus = np.zeros((N, 2)); drums = np.zeros((N, 2)); sfx = np.zeros((N, 2))
BPM = M['bpm']; B = 60 / BPM; BAR = 4 * B
CH = M['ch']
ARP = [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 0]
sc = {s['id']: s for s in TL['scenes']}
_ten = sc.get(TL.get('tension', 'radar')) or TL['scenes'][len(TL['scenes']) // 2]
radar0, radar1 = _ten['start'], _ten['start'] + _ten['dur']
outro0 = (sc.get('outro') or next((x for x in TL['scenes'] if x.get('vis', {}).get('type') == 'outro'), TL['scenes'][-1]))['start']
end_hit = T - 1.6
nbars = int(np.ceil(T / BAR))
for bi in range(nbars):
    t0 = bi * BAR; root, tri = CH[bi % 4]
    tension = radar0 <= t0 < radar1; lift = t0 >= outro0 - 0.5 and MOOD != 'tragedy'
    if t0 > end_hit: break
    add(mus, t0, pad([mtof(m - 12) for m in tri], BAR + 0.5), M['pad'] * (1.5 if lift else 1.0))
    for k in range(0, 16, M['every']):  # plucks (16ths / 8ths / quarters by mood)
        tk = t0 + k * B / 4
        if tk >= end_hit: break
        m = tri[ARP[k]] + (12 if (k % 8 == 6 and not tension and M['every'] == 1) else 0)
        soft = 0.6 if MOOD in ('tragedy', 'history') else 1.0
        add(mus, tk, pluck(mtof(m), 0.22 * (2 if M['every'] == 4 else 1), 1.4 if lift else 1.0), (0.16 if k % 4 == 0 else 0.11) * soft, pan=(-0.35 if (k // M['every']) % 2 else 0.35))
        if M['clock']: add(drums, tk, tick(1.0 if k % 4 == 0 else 0.55), 0.10, pan=0.25)
    for k in range(0, 8, 2 if M['every'] >= 2 else 1):  # bass
        tk = t0 + k * B / 2
        if tk < end_hit: add(mus, tk, bass(mtof(root), B / 2 * (1.8 if M['every'] >= 2 else 0.9)), (0.34 if k % 2 == 0 else 0.24) * (0.6 if MOOD == 'tragedy' else 1.0))
    if not tension:
        for k in ([0, 1, 2, 3] if lift and M['kicks'] else M['kicks']): add(drums, t0 + k * B, kick(), 0.55)
        if M['clap']:
            for k in (1, 3): add(drums, t0 + k * B, clap(), 0.33)
    if M['glock'] and M['motif'] and bi % 4 == 0 and not tension:
        for k, m in enumerate(M['motif']): add(mus, t0 + k * B, glock(mtof(m)), 0.09, pan=0.2)
# scene changes: big (brass stab + timpani + crash), soft (swell only), none (tragedy: silence, respect)
for s in TL['scenes'][1:]:
    h = s['start']
    if M['hits'] == 'none': continue
    add(mus, h - 1.0, riser(1.0), 0.18 if M['hits'] == 'big' else 0.09)
    if M['hits'] == 'big':
        add(mus, h, stab([mtof(m) for m in CH[0][1]] + [mtof(CH[0][0] + 12)], 0.9), 0.30)
        add(drums, h, timp(73.4, 0.5), 1.0); add(drums, h, crash(0.35), 1.0)
    else: add(drums, h, timp(73.4, 0.5), 0.45)
r0, t0s = CH[0]
if MOOD == 'tragedy':
    add(mus, 0.0, pad([mtof(m - 12) for m in t0s], 3.0), 0.25)
    add(mus, end_hit, pad([mtof(m - 12) for m in t0s], 3.0), 0.22)
else:
    add(mus, 0.0, stab([mtof(m) for m in [r0 + 12] + t0s], 1.2), 0.42 if M['hits'] == 'big' else 0.25); add(drums, 0.0, crash(0.6, 3.0), 1.0 if M['hits'] == 'big' else 0.4); add(drums, 0.0, timp(73.4, 0.9), 1.0)
    if M['hits'] == 'big':
        for k in range(8): add(drums, end_hit - 0.5 + k * 0.06, timp(73.4, 0.25 + k * 0.05), 1.0)  # timpani roll
    add(mus, end_hit, stab([mtof(m) for m in [r0 + 12] + t0s + [t0s[0] + 12]], 1.6), 0.5 if M['hits'] == 'big' else 0.3); add(drums, end_hit, crash(0.7, 3.0), 1.0 if M['hits'] == 'big' else 0.35)

# ---------------- reverb on the music bus ----------------
def reverb(x, d=1.5, wet=0.2):
    ir_t = tt(d); out = x.copy()
    for ch in range(2):
        ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 4.2); ir[:int(0.012 * SR)] = 0
        L = len(x) + len(ir); n = 1 << (L - 1).bit_length()
        y = np.fft.irfft(np.fft.rfft(x[:, ch], n) * np.fft.rfft(ir, n), n)[:len(x)]
        out[:, ch] += wet * y / (np.sqrt(np.sum(ir ** 2)) * 6)
    return out
mus = reverb(mus, 1.6, 0.9)

# ---------------- SFX on cues ----------------
G = {'stamp': 0.85, 'pop': 0.6, 'jet': 0.55, 'ping': 0.5, 'blip': 0.5, 'draw': 0.9, 'thud': 1.0, 'switch': 0.8, 'hit': 0.6, 'whoosh': 0.55, 'ticks12': 0.8, 'ticks6': 0.8}
whoosh = wav(os.path.join(KIT, 'whoosh.wav')); boom = wav(os.path.join(KIT, 'hook-boom.wav'))
muted = 0
for name, c in TL['cues'].items():
    t0, k = c['t'], c['sfx']
    # operator 16 Dec (San Francisco shooting Short: counter ticks + stamp under a number at 15-17 s): a tragedy gets NO
    # graphic sound effects at all, only the soft scene whoosh. Counted and logged so QA can see it held.
    if MOOD == 'tragedy' and k != 'whoosh': muted += 1; continue
    if k == 'boom': add(sfx, 0.0, boom, 1.4)
    elif k == 'siren': add(sfx, t0, sfx_siren(), 0.75)
    elif k == 'stamp': add(sfx, t0, sfx_stamp(), G[k])
    elif k == 'thud': add(sfx, t0, sfx_stamp(), 1.2); add(sfx, t0, timp(55, 0.9), 0.9)
    elif k == 'pop': add(sfx, t0, sfx_pop(), G[k], pan=0.2)
    elif k == 'jet': add(sfx, t0 - 0.6, sfx_jet(), G[k])
    elif k == 'ping': add(sfx, t0, reverb(np.stack([sfx_ping()] * 2, 1), 1.2, 1.2), G[k])
    elif k == 'blip': add(sfx, t0, sfx_blip(), G[k])
    elif k == 'draw': add(sfx, t0, sfx_draw(), G[k])
    elif k == 'switch': add(sfx, t0, sfx_switch(), G[k])
    elif k == 'whoosh': add(sfx, t0 - 0.18, whoosh, G[k])
    elif k == 'hit': add(sfx, t0, stab([mtof(m) for m in [50, 62, 65, 69]], 0.8), 0.35); add(sfx, t0, timp(73.4, 0.7), 0.8)
    elif k == 'ticks12': add(sfx, t0, ticks(12), G[k])
    elif k == 'ticks6': add(sfx, t0, ticks(3, f0=700, f1=900), G[k]); add(sfx, t0 + 0.45, ticks(3, f0=700, f1=900), G[k])

if MOOD == 'tragedy': print(f'QA tragedy sound: {muted} graphic sound effect(s) left out (only soft whooshes)')
# ---------------- narration ----------------
voice = np.zeros((N, 2))
for s in TL['scenes']:
    v = wav(os.path.abspath(s['file']))
    add(voice, s['voStart'], v, 1.0)
voice /= (np.max(np.abs(voice)) + 1e-9) / 0.7
# light presence EQ on the voice: a touch of air, keep the body
voice = voice + 0.18 * np.stack([hp(voice[:, 0], 6), hp(voice[:, 1], 6)], 1)

# ---------------- ducking (sidechain from the voice) ----------------
a = np.abs(voice[:, 0]); env_ = np.zeros_like(a); att, rel = np.exp(-1 / (0.02 * SR)), np.exp(-1 / (0.35 * SR))
# vectorised-enough envelope follower: block peak (10 ms) then attack/release
blk = int(0.01 * SR); nb = len(a) // blk; pk = a[:nb * blk].reshape(nb, blk).max(1); e = np.zeros(nb); cur = 0.0
ab, rb = np.exp(-1 / 2.0), np.exp(-1 / 30.0)
for i in range(nb):
    cur = pk[i] + ab * (cur - pk[i]) if pk[i] > cur else pk[i] + rb * (cur - pk[i]); e[i] = cur
env_[:nb * blk] = np.repeat(e, blk)
duck = 1.0 - 0.6 * np.clip(env_ / 0.06, 0, 1)  # extra dip under speech
bed = (mus * 0.9 + drums * 0.8) * duck[:, None]
BED, FX = float(os.environ.get('BED', 0.26)) * M['bed'], float(os.environ.get('FX', 0.42)) * M['sfx']
mix = voice * 1.0 + bed * BED + sfx * FX
mix = mix[:int(T * SR)]
mix = np.tanh(mix * 1.1) / 1.1  # soft clip safety
os.makedirs(os.path.join(D, 'render'), exist_ok=True)
raw = os.path.join(D, 'render', 'mix-raw.wav'); out = os.path.join(D, 'render', 'mix.wav')
with wave.open(raw, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
subprocess.run([FF, '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'pcm_s16le', out], check=True)
# also stems for review
for nm, x in (('music-only', bed * BED + sfx * FX), ('voice-only', voice)):
    with wave.open(os.path.join(D, 'render', nm + '.wav'), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x[:int(T * SR)], -1, 1) * 32767).astype('<i2').tobytes())
print('mix ok', out, round(T, 2), 's')
