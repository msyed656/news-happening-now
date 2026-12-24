// Free voice with no monthly limit: Kokoro-82M am_michael (male), local ONNX on CPU, Apache-2.0, $0. Used for long videos and
// whenever Azure refuses. The old female voice af_heart was removed 23 Dec 2026 (operator: "take the old female voice out").
// usage: node kit/tts_kokoro.mjs <storyDir>  -> vo/scene-N.wav, vo/timing.json, vo/engine.txt (same shape as tts_ms.py)
import fs from 'node:fs'; import path from 'node:path';
const D = path.resolve(process.argv[2]); const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8'));
const { env } = await import('@huggingface/transformers');
env.cacheDir = process.env.KOKORO_CACHE || path.resolve(import.meta.dirname, '..', '.cache', 'models');
const { KokoroTTS } = await import('kokoro-js');
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const voice = spec.voice && !spec.voice.startsWith('ms:') && spec.voice !== 'af_heart' ? spec.voice : 'am_michael', speed = spec.speed ?? 1, PAUSE = 0.22;
const trim = (s, sr) => { let a = 0, b = s.length - 1; while (a < b && Math.abs(s[a]) < 0.012) a++; while (b > a && Math.abs(s[b]) < 0.012) b--; const k = Math.round(0.05 * sr); return s.subarray(Math.max(0, a - k), Math.min(s.length, b + k + 1)); };
const wav = (file, f32, sr) => { const b = Buffer.alloc(44 + f32.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + f32.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(f32.length * 2, 40); f32.forEach((v, i) => b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), 44 + i * 2)); fs.writeFileSync(file, b); };
fs.mkdirSync(`${D}/vo`, { recursive: true }); const out = [];
for (const [i, s] of spec.scenes.entries()) {
  const text = s.say ?? s.text; const sents = text.split(/(?<=[.?!])\s+(?=[A-Z0-9$])/); const parts = []; const timings = []; let t = 0, sr = 24000;
  for (const [k, sent] of sents.entries()) { const a = await tts.generate(sent, { voice, speed }); sr = a.sampling_rate; const x = trim(a.audio, sr); timings.push({ index: k, text: sent, start: +t.toFixed(3), end: +(t + x.length / sr).toFixed(3) }); parts.push(x); t += x.length / sr; if (k < sents.length - 1) { parts.push(new Float32Array(Math.round(PAUSE * sr))); t += PAUSE; } }
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  const file = `${D}/vo/scene-${i}.wav`; wav(file, all, sr); out.push({ i, file, dur: +(all.length / sr).toFixed(3), sentences: timings }); console.log(i, (all.length / sr).toFixed(3), text.slice(0, 50));
}
fs.writeFileSync(`${D}/vo/timing.json`, JSON.stringify(out, null, 1)); fs.writeFileSync(`${D}/vo/engine.txt`, 'kokoro\n'); console.log('engine kokoro');
