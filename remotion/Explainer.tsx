// News Happening Now "Explainer": seven designs, one per kind of story (operator, 25 Dec: "vary designs on the graphics from
// the explainer skill", "they should keep changing as long as it is appropriate for the topic"). kit/designs.mjs picks one.
//   casefile mystery/courts · storm weather/disaster · circuit tech/AI/space · ledger money/prices · pulse health
//   chronicle faith/royals/culture/history · popup odd and fun. (Countries and wars keep the paper globe, Atlas.tsx.)
// Looks adapted from doorlessai/explainer-video (MIT). Same scene data as Studio/Atlas; pure function of the frame; Shorts only.
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Globe, load, plan, clamp, outExpo, inOut, at, rnd, torn, fit, count, half, key, type Scene, type TL, type GlobePal, type Plan } from './Atlas';

type G = CanvasRenderingContext2D;
type Design = {
  dark: boolean; ink: string; dim: string; acc: string; acc2: string; base: string;      // text, quiet text, accents, ground
  font: string; weight: number; track: number; k: number; upper?: boolean;              // display type; k = width of a letter / size
  body: string; bodyW: number; tag: string;                                             // label type
  card: React.CSSProperties; cardInk: string; cardAcc: string; clip?: 'torn' | 'receipt'; tilt: number;
  flip?: boolean; bleed?: boolean; enter: 'drop' | 'wind' | 'type' | 'print' | 'soft' | 'ink' | 'pop';
  cap: React.CSSProperties; capHi: string; map: GlobePal; paint: (g: G, t: number, W: number, H: number) => void;
};
const TAU = Math.PI * 2;
const fill = (g: G, c: string | CanvasGradient, W: number, H: number) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const radial = (g: G, W: number, H: number, a: string, b: string) => { const r = g.createRadialGradient(W * 0.45, H * 0.35, 80, W / 2, H * 0.45, H * 0.75); r.addColorStop(0, a); r.addColorStop(1, b); return r; };

const DESIGNS: Record<string, Design> = {
  casefile: { dark: true, ink: '#F3E9D6', dim: '#C9B898', acc: '#E23B2E', acc2: '#F2C14E', base: '#2A1B12', font: 'Tinos', weight: 700, track: -2, k: 0.52, body: 'JBMono', bodyW: 700, tag: 'JBMono',
    card: { background: '#EFE4CB', boxShadow: '0 18px 34px rgba(0,0,0,0.55)' }, cardInk: '#1D1712', cardAcc: '#B3261B', tilt: 1.8, flip: true, enter: 'drop',
    cap: { color: '#F3E9D6', textShadow: '0 3px 12px #000' }, capHi: '#F2C14E', map: { night: '#2A1B12', sea0: '#CDBB95', sea1: '#A8946B', land: '#F0E6CE', glow: '60,40,20', hi: '196,42,30' },
    paint: (g, t, W, H) => { fill(g, radial(g, W, H, '#7A5233', '#24160D'), W, H); // cork, lit by one lamp
      for (let i = 0; i < 1500; i++) { g.fillStyle = rnd(i) > 0.5 ? 'rgba(20,10,4,0.28)' : 'rgba(230,180,120,0.12)'; const s = 3 + rnd(i + 7) * 9; g.fillRect(rnd(i + 3000) * W, rnd(i + 6000) * H, s, s * 0.6); }
      g.strokeStyle = 'rgba(214,48,36,0.75)'; g.lineWidth = 5; g.beginPath(); const s = Math.sin(t * 0.6) * 5; [[-20, 330], [W * 0.62, 168], [W + 20, 520], [W * 0.3, 1010], [W + 20, 1290], [-20, 1480]].forEach(([x, y], i) => (i ? g.lineTo(x, y + s) : g.moveTo(x, y))); g.stroke(); } },
  storm: { dark: true, ink: '#F2F8FF', dim: '#9FC0DC', acc: '#FFC23C', acc2: '#58C7F3', base: '#0A1D33', font: 'Anton', weight: 400, track: 0, k: 0.47, upper: true, body: 'InterN', bodyW: 800, tag: 'JBMono',
    card: { background: 'rgba(9,29,52,0.93)', borderLeft: '12px solid #58C7F3', boxShadow: '0 18px 40px rgba(0,0,0,0.45)' }, cardInk: '#F2F8FF', cardAcc: '#FFC23C', tilt: 0, bleed: true, enter: 'wind',
    cap: { color: '#F2F8FF', textShadow: '0 3px 12px #000' }, capHi: '#FFC23C', map: { night: '#0A1D33', sea0: '#164468', sea1: '#0B2743', land: '#7FA7C4', glow: '88,199,243', hi: '255,194,60' },
    paint: (g, t, W, H) => { fill(g, radial(g, W, H, '#1B4A73', '#081627'), W, H); // pressure chart: isobars turning round a low
      for (let r = 0; r < 13; r++) { g.beginPath(); for (let a = 0; a <= 72; a++) { const q = (a / 72) * TAU; const R = 90 + r * 105 + Math.sin(q * 3 + t * 0.35 + r * 0.5) * (14 + r * 5) + Math.sin(q * 2 - t * 0.2) * 26; const x = W * 0.66 + Math.cos(q + t * 0.03) * R, y = H * 0.36 + Math.sin(q + t * 0.03) * R * 1.12; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = `rgba(140,205,245,${r % 4 === 0 ? 0.42 : 0.2})`; g.lineWidth = r % 4 === 0 ? 4 : 2; g.stroke(); }
      g.strokeStyle = 'rgba(190,225,250,0.20)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 90; i++) { const v = 900 + rnd(i) * 700; const y = ((rnd(i + 90) * (H + 200) + t * v) % (H + 200)) - 100, x = ((rnd(i + 180) * (W + 500) - t * v * 0.28) % (W + 500) + W + 500) % (W + 500) - 100; g.moveTo(x, y); g.lineTo(x - 16, y + 58); } g.stroke(); } },
  circuit: { dark: true, ink: '#EAF6F1', dim: '#8FB5A8', acc: '#3DF2A5', acc2: '#8C7BFF', base: '#07110F', font: 'JBMono', weight: 700, track: -4, k: 0.57, body: 'JBMono', bodyW: 700, tag: 'JBMono',
    card: { background: '#0D1F1B', border: '3px solid #2B6654', borderRadius: 18, boxShadow: '0 0 60px rgba(61,242,165,0.14)' }, cardInk: '#EAF6F1', cardAcc: '#3DF2A5', tilt: 0, enter: 'type',
    cap: { color: '#EAF6F1', textShadow: '0 3px 12px #000' }, capHi: '#3DF2A5', map: { night: '#07110F', sea0: '#0E2B25', sea1: '#071613', land: '#2B6654', glow: '61,242,165', hi: '140,123,255' },
    paint: (g, t, W, H) => { fill(g, radial(g, W, H, '#0F2A24', '#050B0A'), W, H); // board traces with signals running along them
      for (let i = 0; i < 26; i++) { const x = Math.round((rnd(i) * W) / 54) * 54, y0 = Math.round((rnd(i + 40) * H) / 54) * 54, a = 160 + rnd(i + 80) * 420, d = rnd(i + 120) > 0.5 ? 1 : -1, b = 108 + rnd(i + 160) * 300; const P = [[x, y0], [x, y0 + a], [x + d * 90, y0 + a + 90], [x + d * (90 + b), y0 + a + 90]];
        g.strokeStyle = 'rgba(61,242,165,0.17)'; g.lineWidth = 4; g.setLineDash([]); g.beginPath(); P.forEach(([p, q], k) => (k ? g.lineTo(p, q) : g.moveTo(p, q))); g.stroke();
        g.strokeStyle = i % 3 ? 'rgba(61,242,165,0.75)' : 'rgba(140,123,255,0.9)'; g.setLineDash([46, 1200]); g.lineDashOffset = -((t * 330 + rnd(i + 200) * 1246) % 1246); g.stroke(); g.setLineDash([]);
        [P[0], P[3]].forEach(([p, q]) => { g.beginPath(); g.arc(p, q, 10, 0, TAU); g.fillStyle = '#07110F'; g.fill(); g.strokeStyle = 'rgba(61,242,165,0.4)'; g.stroke(); }); } } },
  ledger: { dark: false, ink: '#17241C', dim: '#54695C', acc: '#0E8A4B', acc2: '#E4572E', base: '#DDE8DC', font: 'InterN', weight: 900, track: -5, k: 0.6, body: 'JBMono', bodyW: 700, tag: 'JBMono',
    card: { background: '#FFFEF8' }, cardInk: '#17241C', cardAcc: '#0E8A4B', clip: 'receipt', tilt: 0, enter: 'print',
    cap: { color: '#17241C', background: 'rgba(255,254,248,0.94)' }, capHi: '#0E8A4B', map: { night: '#CFE0D0', sea0: '#BFD8C8', sea1: '#9FC2AE', land: '#FFFEF8', glow: '14,138,75', hi: '228,87,46' },
    paint: (g, t, W, H) => { fill(g, '#DDE8DC', W, H); // ledger paper, scrolling slowly
      const o = (t * 14) % 64; for (let y = -64 + o, i = 0; y < H; y += 64, i++) { g.fillStyle = 'rgba(14,138,75,0.13)'; g.fillRect(0, y, W, 2); } [90, 98, W * 0.7, W * 0.86].forEach((x) => { g.fillStyle = 'rgba(228,87,46,0.25)'; g.fillRect(x, 0, 3, H); });
      const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(255,255,255,0.55)'); v.addColorStop(1, 'rgba(120,160,130,0.35)'); fill(g, v, W, H); } },
  pulse: { dark: false, ink: '#12333B', dim: '#4C7480', acc: '#E5484D', acc2: '#0F9BA8', base: '#E3F4F3', font: 'Unbounded', weight: 700, track: -3, k: 0.74, body: 'InterN', bodyW: 800, tag: 'InterN',
    card: { background: '#FFFFFF', borderRadius: 44, boxShadow: '0 22px 50px rgba(15,90,100,0.20)' }, cardInk: '#12333B', cardAcc: '#0F9BA8', tilt: 0, flip: true, enter: 'soft',
    cap: { color: '#12333B', background: 'rgba(255,255,255,0.92)', borderRadius: 26 }, capHi: '#E5484D', map: { night: '#D3ECEC', sea0: '#C2E6E6', sea1: '#9ACFD2', land: '#FFFFFF', glow: '15,155,168', hi: '229,72,77' },
    paint: (g, t, W, H) => { fill(g, radial(g, W, H, '#F6FCFB', '#BFE3E3'), W, H); // cells drifting under a lens, one trace running through
      for (let i = 0; i < 15; i++) { const x = rnd(i) * W + Math.sin(t * 0.3 + i) * 34, y = rnd(i + 30) * H + Math.cos(t * 0.25 + i * 2) * 40, r = 60 + rnd(i + 60) * 130; const c = i % 4 === 0 ? '229,72,77' : '15,155,168'; const q = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); q.addColorStop(0, `rgba(${c},0.05)`); q.addColorStop(0.85, `rgba(${c},0.13)`); q.addColorStop(1, `rgba(${c},0.24)`); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * 0.88, i, 0, TAU); g.fill(); g.fillStyle = `rgba(${c},0.2)`; g.beginPath(); g.arc(x + r * 0.15, y, r * 0.3, 0, TAU); g.fill(); } } },
  chronicle: { dark: false, ink: '#2B1D16', dim: '#735B47', acc: '#8E1F2F', acc2: '#B98A2E', base: '#EFE3C8', font: 'Tinos', weight: 700, track: -2, k: 0.52, body: 'Tinos', bodyW: 700, tag: 'Tinos',
    card: { background: '#FBF4E2', outline: '3px solid #B98A2E', outlineOffset: -16, boxShadow: '0 14px 34px rgba(70,40,10,0.30)' }, cardInk: '#2B1D16', cardAcc: '#8E1F2F', tilt: 0, enter: 'ink',
    cap: { color: '#2B1D16', background: 'rgba(251,244,226,0.94)' }, capHi: '#8E1F2F', map: { night: '#E2D2AE', sea0: '#D8C79F', sea1: '#BFA978', land: '#FBF4E2', glow: '185,138,46', hi: '142,31,47' },
    paint: (g, t, W, H) => { fill(g, radial(g, W, H, '#F8EFD9', '#DCC79C'), W, H); // engraved plate: fine rays, double border
      g.save(); g.translate(W / 2, H * 0.42); g.rotate(t * 0.012); g.strokeStyle = 'rgba(142,31,47,0.11)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 120; i++) { const a = (i / 120) * TAU; const r = i % 2 ? 330 : 420; g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * 1500, Math.sin(a) * 1500); } g.stroke(); g.restore();
      g.strokeStyle = '#B98A2E'; g.lineWidth = 6; g.strokeRect(26, 26, W - 52, H - 52); g.lineWidth = 2; g.strokeRect(40, 40, W - 80, H - 80); } },
  popup: { dark: false, ink: '#1B1440', dim: '#4A3F85', acc: '#FF4F79', acc2: '#2D6BFF', base: '#FFD23F', font: 'Unbounded', weight: 900, track: -4, k: 0.8, body: 'InterN', bodyW: 900, tag: 'InterN',
    card: { background: '#FFFFFF', border: '7px solid #1B1440', borderRadius: 30, boxShadow: '14px 14px 0 #1B1440' }, cardInk: '#1B1440', cardAcc: '#2D6BFF', tilt: 2, enter: 'pop',
    cap: { color: '#1B1440', background: '#FFFFFF', borderRadius: 22 }, capHi: '#FF4F79', map: { night: '#8FD8FF', sea0: '#5CC2FF', sea1: '#2D9BF0', land: '#FFF3C4', glow: '255,255,255', hi: '255,79,121' },
    paint: (g, t, W, H) => { fill(g, '#FFD23F', W, H); // flat cut shapes turning like a stage set
      g.save(); g.translate(W * 0.5, H * 0.4); g.rotate(t * 0.05); for (let i = 0; i < 16; i += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1700, (i / 16) * TAU, ((i + 1) / 16) * TAU); g.fillStyle = 'rgba(255,255,255,0.26)'; g.fill(); } g.restore();
      const S = ['#FF4F79', '#2D6BFF', '#19C39A', '#FFFFFF']; for (let i = 0; i < 12; i++) { const x = rnd(i + 1) * W, y = H * (0.32 + 0.66 * rnd(i + 21)) + Math.sin(t * 0.8 + i) * 22, r = 26 + rnd(i + 41) * 46; g.save(); g.translate(x, y); g.rotate(t * 0.4 * (i % 2 ? 1 : -1) + i); g.fillStyle = S[i % 4]; if (i % 3 === 0) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); } else if (i % 3 === 1) g.fillRect(-r, -r * 0.35, r * 2, r * 0.7); else { g.beginPath(); g.moveTo(0, -r); g.lineTo(r, r); g.lineTo(-r, r); g.fill(); } g.restore(); }
      g.fillStyle = 'rgba(255,210,63,0.5)'; g.fillRect(0, 0, W, H); } },
};

// ---------- shared pieces ----------
type Cx = { d: Design; id: string; t: number; W: number; quiet: boolean };
const Ctx = React.createContext<Cx>(null as any); const use = () => React.useContext(Ctx);
const back = (x: number) => { const c = 1.9; return x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// each design brings things on in its own way; a tragedy only ever fades
const enter = ({ d, t, quiet }: Cx, t0: number): React.CSSProperties => {
  const x = clamp((t - t0) / 0.5), p = outExpo(x); if (x <= 0) return { opacity: 0 }; if (quiet) return { opacity: p };
  switch (d.enter) {
    case 'drop': return { opacity: clamp(x * 6), transform: `translateY(${(1 - p) * -120}px) rotate(${(1 - p) * 8}deg) scale(${1 + (1 - p) * 0.25})` };
    case 'wind': return { opacity: clamp(x * 5), transform: `translateX(${(1 - p) * 420}px) skewX(${(1 - p) * -16}deg)` };
    case 'type': return { opacity: 1, clipPath: `inset(-20px ${(1 - inOut(x)) * 100}% -20px -20px)` };
    case 'print': return { opacity: 1, clipPath: `inset(0 -40px ${(1 - inOut(x)) * 100}% -40px)`, transform: `translateY(${(1 - p) * -36}px)` };
    case 'soft': return { opacity: clamp(x * 3), transform: `scale(${0.86 + 0.14 * p})` };
    case 'ink': return { opacity: p, filter: x < 1 ? `blur(${(1 - p) * 12}px)` : undefined };
    default: return { opacity: clamp(x * 8), transform: `scale(${back(x)}) rotate(${(1 - x) * -7}deg)` };
  }
};
const In: React.FC<{ t0: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ t0, style, children }) => <div style={{ ...style, ...enter(use(), t0) }}>{children}</div>;
const receipt = (() => { const n = 36, p: string[] = ['0 0', '100% 0']; for (let k = n; k >= 0; k--) p.push(`${(k / n) * 100}% calc(100% - ${k % 2 ? 0 : 16}px)`); return `polygon(${p.join(',')})`; })();
const Pin: React.FC<{ x?: string }> = ({ x = '50%' }) => <div style={{ position: 'absolute', left: x, top: -14, width: 34, height: 34, marginLeft: -17, borderRadius: 17, background: 'radial-gradient(circle at 35% 30%, #FF9A8C, #C4221A 60%, #7C0F0A)', boxShadow: '5px 9px 8px rgba(0,0,0,0.5)' }} />;
const Card: React.FC<{ t0: number; seed?: number; box: React.CSSProperties; pad?: string; children: React.ReactNode }> = ({ t0, seed = 1, box, pad = '32px 42px 36px', children }) => {
  const { d, id } = use(); const rot = d.tilt * (rnd(seed) > 0.5 ? 1 : -1) * (0.5 + rnd(seed + 1) * 0.5);
  return <In t0={t0} style={{ position: 'absolute', ...box }}><div style={{ position: 'relative', transform: `rotate(${rot}deg)`, filter: d.clip ? 'drop-shadow(0 14px 22px rgba(20,50,30,0.28))' : undefined }}>
    <div style={{ ...d.card, color: d.cardInk, padding: d.clip === 'receipt' ? pad.replace(/(\d+)px$/, (_, n) => (pad.split(' ').length === 3 ? `${+n + 14}px` : `${n}px`)) : pad, clipPath: d.clip === 'receipt' ? receipt : d.clip === 'torn' ? torn(seed) : undefined, boxSizing: 'border-box' }}>{children}</div>
    {id === 'casefile' && <Pin x={`${35 + rnd(seed + 5) * 30}%`} />}</div></In>;
};
const Media: React.FC<{ file: string; t0: number; pos?: string }> = ({ file, t0, pos = '50% 30%' }) => { const { fps } = useVideoConfig(); const { t, id } = use();
  const st: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${1.02 + Math.max(0, t - t0) * 0.012})`, filter: id === 'chronicle' ? 'sepia(0.22) contrast(1.04)' : id === 'casefile' ? 'contrast(1.05) saturate(0.85)' : undefined };
  return /\.mp4$/.test(file) ? <Sequence from={Math.max(0, Math.round(t0 * fps))} layout="none"><OffthreadVideo src={staticFile(file)} muted style={st} /></Sequence> : <Img src={staticFile(file)} style={st} />; };
type Box = [number, number, number, number];
const Frame: React.FC<{ t0: number; box: Box; seed?: number; children: React.ReactNode }> = ({ t0, box: [x, y, w, h], seed = 3, children }) => {
  const { d, id, t } = use(); if (t < t0) return null; const rot = d.tilt * (rnd(seed) > 0.5 ? 0.8 : -0.8); const inner: React.CSSProperties = { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' };
  const skin: React.CSSProperties = id === 'casefile' ? { background: '#F6F0E2', padding: '20px 20px 64px', boxShadow: '0 24px 46px rgba(0,0,0,0.6)' } : id === 'storm' ? { border: '4px solid #58C7F3', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }
    : id === 'circuit' ? { background: '#0D1F1B', border: '3px solid #2B6654', borderRadius: 20, padding: '58px 10px 10px', overflow: 'hidden' } : id === 'ledger' ? { background: '#FFFEF8', padding: 14, boxShadow: '0 18px 40px rgba(20,50,30,0.3)' }
    : id === 'pulse' ? { borderRadius: 56, overflow: 'hidden', border: '14px solid #fff', boxShadow: '0 24px 56px rgba(15,90,100,0.28)' } : id === 'chronicle' ? { background: '#FBF4E2', border: '5px solid #B98A2E', padding: 16, boxShadow: '0 16px 40px rgba(70,40,10,0.35)' }
    : { border: '8px solid #1B1440', borderRadius: 36, overflow: 'hidden', boxShadow: '16px 16px 0 #1B1440', background: '#fff' };
  return <In t0={t0} style={{ position: 'absolute', left: x, top: y, width: w, height: h }}><div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', transform: `rotate(${rot}deg)`, ...skin }}>
    {id === 'circuit' && <div style={{ position: 'absolute', left: 24, top: 18, display: 'flex', gap: 14 }}>{['#FF6B6B', '#FFC23C', '#3DF2A5'].map((c) => <span key={c} style={{ width: 22, height: 22, borderRadius: 11, background: c }} />)}</div>}
    <div style={inner}>{children}</div>{id === 'casefile' && <Pin />}</div></In>;
};
const Pic: React.FC<{ file: string; t0: number; box: Box; seed?: number }> = ({ file, t0, box, seed }) => <Frame t0={t0} box={box} seed={seed}><Media file={file} t0={t0} pos={box[2] / box[3] > 1.4 ? '50% 10%' : undefined /* wide crop of a portrait: keep the head in */} /></Frame>;
const real = (f?: string) => f && f !== 'auto';
const Pics: React.FC<{ sc: Scene; box: Box; t0?: number }> = ({ sc, box, t0 = sc.start + 0.15 }) => <>{real(sc.vis.photo) && <Pic file={sc.vis.photo} t0={t0} box={box} />}{real(sc.vis.photo) && real(sc.vis.photo2) && <Pic file={sc.vis.photo2} t0={half(sc)} box={box} seed={8} />}</>;

// the mark a design makes under its key words: grease pencil, front line, cursor, double rule, heartbeat, flourish, swash
const Mark: React.FC<{ p: number }> = ({ p }) => { const { d, id, t } = use(); const line = (path: string, w: number, c = d.acc) => <svg viewBox="0 0 1000 60" preserveAspectRatio="none" style={{ display: 'block', width: '100%', height: 40, marginTop: 8, overflow: 'visible' }}><path d={path} pathLength={1} fill="none" stroke={c} strokeWidth={w} strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - p} /></svg>;
  if (p <= 0) return <div style={{ height: 48 }} />;
  if (id === 'circuit') return <div style={{ height: 48, paddingTop: 14, boxSizing: 'border-box' }}><div style={{ width: `${p * 100}%`, height: 10, background: d.acc, opacity: p < 1 || Math.floor(t * 2) % 2 ? 1 : 0.55 }} /></div>;
  if (id === 'ledger') return <div style={{ height: 48, paddingTop: 12, boxSizing: 'border-box' }}><div style={{ width: `${p * 100}%`, height: 20, borderTop: `7px solid ${d.acc}`, borderBottom: `4px solid ${d.acc}`, boxSizing: 'border-box' }} /></div>;
  if (id === 'storm') return <div style={{ height: 48, width: `${p * 100}%`, overflow: 'hidden' }}><svg width={1000} height={44} style={{ display: 'block', marginTop: 8 }}><rect width={1000} height={8} fill={d.acc2} />{Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${20 + i * 72} 8 l22 26 l22 -26z`} fill={d.acc2} />)}</svg></div>;
  if (id === 'pulse') return line('M0 34 H330 L365 34 L392 4 L426 58 L456 18 L478 34 H1000', 9);
  if (id === 'chronicle') return line('M0 30 H440 C465 2 485 2 500 30 C515 58 535 58 560 30 H1000', 6);
  if (id === 'popup') return line('M8 34 C200 8 330 54 500 30 S820 10 992 34', 22);
  return line('M6 26 C260 8 620 44 994 18 C700 34 380 40 120 50', 11); };

const T: React.FC<{ s: string; size: number; color?: string; wrap?: boolean; children?: React.ReactNode }> = ({ s, size, color, wrap, children }) => { const { d } = use(); return <span style={{ display: 'inline-block', maxWidth: '100%', fontFamily: d.font, fontWeight: d.weight, fontSize: size, letterSpacing: d.track * (size / 130), lineHeight: d.font === 'Anton' ? 1.12 : 1.04, color: color || d.ink, whiteSpace: wrap ? 'normal' : 'nowrap', textShadow: !color && d.dark ? '0 5px 22px rgba(0,0,0,0.6)' : undefined }}>{d.upper ? s.toUpperCase() : s}{children}</span>; };
// small label colour that stays readable on the design's own ground
const label = (d: Design, id: string) => (id === 'popup' ? '#1B3FC4' : id === 'pulse' ? '#B9282D' : d.dark ? d.acc2 : d.acc);
const Tag: React.FC<{ s: string; color?: string }> = ({ s, color }) => { const { d, id } = use(); return <div style={{ fontFamily: d.tag, fontWeight: d.tag === 'InterN' ? 800 : 700, fontStyle: id === 'chronicle' ? 'italic' : 'normal', fontSize: id === 'chronicle' ? 50 : 36, letterSpacing: id === 'chronicle' ? 0 : 3, color: color || label(d, id), textShadow: d.dark ? '0 2px 10px rgba(0,0,0,0.8)' : undefined }}>{id === 'chronicle' ? s : id === 'circuit' ? `> ${s.toUpperCase()}` : s.toUpperCase()}</div>; };
const sizeOf = (d: Design, s: string, max: number, w: number) => fit(s, max, w, d.k);
const X = 76;

// ---------- scenes ----------
type SP = { sc: Scene; P: Plan; tl: TL; i: number; plans: Plan[] };
const bodyStyle = (d: Design, size: number): React.CSSProperties => ({ fontFamily: d.body, fontWeight: d.bodyW, fontSize: d.body === 'Tinos' ? size * 1.14 : d.body === 'JBMono' ? size * 0.88 : size, lineHeight: 1.14 });
const Head: React.FC<SP> = ({ sc }) => { const { d, t, W } = use(); const v = sc.vis; const lines = String(v.big || '').split('|').map((s) => s.trim()).filter(Boolean); const w = W - X * 2; const pic = real(v.photo); const n = lines.length; const cap = d.flip && pic ? 122 : n > 2 && pic && !d.bleed ? 126 : 150;
  const one = Math.min(...lines.map((l) => sizeOf(d, l, cap, w))); const wrap = one < 74; const size = wrap ? 80 : one; const y = d.flip && pic ? 836 : 196; const over = d.bleed && pic;
  return <>{pic && (over ? <Bleed sc={sc} /> : <Pics sc={sc} box={d.flip ? [58, 196, W - 116, 590] : [58, 760, W - 116, 600]} />)}
    <div style={{ position: 'absolute', left: X, top: over ? undefined : y, bottom: over ? 1920 - 1380 : undefined, width: w }}>{v.kicker && <In t0={sc.start} style={{ marginBottom: 14 }}><Tag s={String(v.kicker)} /></In>}
      {lines.map((l, i) => <In key={i} t0={sc.start + 0.05 + i * 0.14}><T s={l} size={size} wrap={wrap}>{i === n - 1 && <Mark p={inOut(clamp((t - sc.start - 0.55) / 0.5))} />}</T></In>)}
      {v.sub && !wrap && n < (pic && !d.flip && !d.bleed ? 3 : 4) && <In t0={at(sc, v.subAt, 0.6)} style={{ marginTop: 10, ...bodyStyle(d, 46), color: d.dim, textShadow: d.dark ? '0 2px 10px #000' : undefined }}>{v.sub}</In>}</div></>; };
const Bleed: React.FC<{ sc: Scene }> = ({ sc }) => { const { t, d } = use(); const v = sc.vis; const two = real(v.photo2) && t >= half(sc); return <><AbsoluteFill style={enter({ d: { ...d, enter: 'ink' }, t } as Cx, two ? half(sc) : sc.start - 0.3)}><Media file={two ? v.photo2 : v.photo} t0={two ? half(sc) : sc.start} /></AbsoluteFill><AbsoluteFill style={{ background: 'linear-gradient(rgba(6,18,34,0.78), rgba(6,18,34,0.05) 16%, rgba(6,18,34,0.05) 42%, rgba(6,18,34,0.88) 70%, rgba(6,18,34,0.97))' }} /></>; };
const Photo: React.FC<SP> = ({ sc }) => { const { d, W } = use(); const v = sc.vis; return <>{d.bleed && real(v.photo) ? <Bleed sc={sc} /> : <Pics sc={sc} box={[44, 200, W - 88, 1010]} t0={sc.start} />}
  {v.caption && <Card t0={at(sc, v.at, 0.4)} seed={51} box={{ left: 60, top: 1140, maxWidth: W - 120 }} pad="26px 40px 30px"><T s={v.caption} size={sizeOf(d, v.caption, 78, W - 220)} color={d.cardInk} /></Card>}</>; };
const Burst: React.FC<{ r: number }> = ({ r }) => { const { t, d } = use(); const n = 18; const p = Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * TAU, R = k % 2 ? r * 0.86 : r; return `${r + Math.cos(a) * R},${r + Math.sin(a) * R}`; }).join(' '); return <svg width={r * 2} height={r * 2} style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -r, marginTop: -r, transform: `rotate(${t * 9}deg)` }}><polygon points={p} fill="#fff" stroke={d.ink} strokeWidth={8} /></svg>; };
const Dial: React.FC<{ r: number; p: number }> = ({ r, p }) => { const { d, id, t } = use(); const n = id === 'storm' ? 60 : 36; return <svg width={r * 2} height={r * 2} style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -r, marginTop: -r }}>{Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU - Math.PI / 2; const on = k / n <= p; const L = id === 'storm' ? (k % 5 ? 24 : 46) : 40; return <line key={k} x1={r + Math.cos(a) * (r - L)} y1={r + Math.sin(a) * (r - L)} x2={r + Math.cos(a) * (r - 6)} y2={r + Math.sin(a) * (r - 6)} stroke={on ? (id === 'storm' ? d.acc2 : d.acc) : 'rgba(255,255,255,0.14)'} strokeWidth={id === 'storm' ? 6 : 22} />; })}{id === 'storm' && <circle cx={r + Math.cos(t * 0.8) * (r - 70)} cy={r + Math.sin(t * 0.8) * (r - 70)} r={12} fill={d.acc} />}</svg>; };
const Num: React.FC<SP> = ({ sc }) => { const { d, id, t, W, quiet } = use(); const v = sc.vis; const items = (v.items || [v]).slice(0, 3); const n = items.length; const dark = real(v.bg) && n > 1;
  const title = v.title && <In t0={sc.start} style={{ position: 'absolute', left: X, top: 196, width: W - X * 2 }}><Tag s={String(v.title)} color={dark ? '#fff' : undefined} /></In>;
  if (n === 1) { const it = items[0]; const said = at(sc, it.at, 0.3); const t0 = Math.min(said, sc.start + 0.3); const p = clamp((t - t0) / 0.6); const pic = real(v.bg); const h = pic ? 500 : 1080; const round = !quiet && ['storm', 'circuit', 'popup'].includes(id); const r = pic ? 245 : 430; const size = sizeOf(d, String(it.value), pic ? 250 : 340, round ? r * 1.5 : W - X * 2 - 80);
    return <>{title}<div style={{ position: 'absolute', left: 0, width: W, top: 270, height: pic ? 500 : 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><In t0={t0} style={{ position: 'relative', width: round ? r * 2 : undefined, height: round ? r * 2 : undefined, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{round && (id === 'popup' ? <Burst r={r} /> : <Dial r={r} p={inOut(p)} />)}<div style={{ position: 'relative' }}><T s={count(it.value, p)} size={size} color={d.dark ? undefined : d.acc}>{!round && <Mark p={inOut(clamp((t - said) / 0.5))} />}</T></div></In></div>
      <Card t0={t0 + 0.35} seed={21} box={{ left: X, top: pic ? 770 : h + 70, width: W - X * 2 }} pad="26px 40px 30px"><div style={{ ...bodyStyle(d, 50), textAlign: 'center' }}>{it.label}</div></Card>{pic && <Pic file={v.bg} t0={sc.start + 0.1} box={[58, 945, W - 116, 430]} />}</>; }
  const step = n > 2 ? 360 : 500; return <>{title}{items.map((it: any, i: number) => { const said = at(sc, it.at, 0.3 + i * 1.2); const t0 = Math.min(said, sc.start + 0.3 + i * 0.5); const size = sizeOf(d, String(it.value), n > 2 ? 150 : 210, W - 280);
    return <Card key={i} t0={t0} seed={i * 9 + 2} box={{ left: 60 + (id === 'casefile' || id === 'popup' ? (i % 2) * 40 : 0), top: 290 + i * step, width: W - 160 }}><T s={count(it.value, clamp((t - t0) / 0.55))} size={size} color={d.cardAcc} /><div style={{ ...bodyStyle(d, 46), marginTop: 8 }}>{it.label}</div></Card>; })}</>; };
const roman = ['I', 'II', 'III', 'IV', 'V'];
const List: React.FC<SP> = ({ sc }) => { const { d, id, t, W } = use(); const v = sc.vis; const items = (v.items || []).slice(0, 5); const dark = real(v.bg); const n = items.length; const step = Math.min(196, 940 / Math.max(1, n)); const T0 = items.map((it: any, i: number) => at(sc, it.at, 0.4 + i * 0.9)); const y = (i: number) => 440 + i * step;
  const title = v.title && <In t0={sc.start} style={{ position: 'absolute', left: X, top: 196, width: W - X * 2 }}><T s={v.title} size={Math.max(70, sizeOf(d, v.title, 116, W - X * 2))} wrap color={dark ? '#fff' : undefined} /></In>;
  // money stories print one long receipt instead of separate cards
  if (id === 'ledger') return <>{title}<Card t0={sc.start + 0.1} seed={2} box={{ left: 100, top: 430, width: W - 200 }} pad="40px 48px 50px">{items.map((it: any, i: number) => <div key={i} style={{ ...bodyStyle(d, 52), display: 'flex', gap: 24, padding: '26px 0', borderBottom: i < n - 1 ? '4px dashed rgba(23,36,28,0.3)' : 'none', opacity: clamp((t - T0[i]) * 6) }}><span style={{ color: d.cardAcc }}>{String(i + 1).padStart(2, '0')}</span>{it.label}</div>)}</Card></>;
  const side = (i: number) => (id === 'casefile' ? (i % 2 ? 190 : 60) : id === 'popup' ? 60 + (i % 2) * 50 : 176); const rail = ['storm', 'circuit', 'pulse', 'chronicle'].includes(id);
  return <>{title}{id === 'casefile' && n > 1 && <svg width={W} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>{items.slice(1).map((_: any, i: number) => { const p = inOut(clamp((t - T0[i + 1] - 0.3) / 0.4)); const c = (k: number) => { const s = k * 23 + 9; return [side(k) + (W - 250) * (0.35 + rnd(s + 5) * 0.3), y(k) + 3]; }; const [a, b] = c(i), [e, f] = c(i + 1); return p > 0 && <line key={i} x1={a} y1={b} x2={a + (e - a) * p} y2={b + (f - b) * p} stroke="#D63024" strokeWidth={6} />; })}</svg>}{rail && <div style={{ position: 'absolute', left: 108, top: y(0) + 50, width: 8, height: Math.max(0, (n - 1) * step) * clamp((t - T0[0]) / Math.max(0.6, T0[n - 1] - T0[0])), background: d.dark ? d.acc2 : d.acc, opacity: 0.75 }} />}
    {items.map((it: any, i: number) => <React.Fragment key={i}>{rail && <In t0={T0[i]} style={{ position: 'absolute', left: 66, top: y(i) + 6, width: 92, height: 92 }}><div style={{ width: 92, height: 92, borderRadius: id === 'circuit' ? 14 : 46, background: d.dark ? d.base : '#fff', border: `7px solid ${d.dark ? d.acc2 : d.acc}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: d.ink, fontFamily: d.font, fontWeight: d.weight, fontSize: 40 }}>{id === 'chronicle' ? roman[i] : i + 1}</div></In>}
      <Card t0={T0[i] + (rail ? 0.12 : 0)} seed={i * 23 + 9} box={{ left: side(i), top: y(i), width: rail ? W - 176 - 60 : W - 250 }} pad="24px 38px 28px"><div style={{ ...bodyStyle(d, id === 'casefile' ? 52 : 46), color: id === 'popup' ? [d.acc2, '#C81E4E', '#0B7F63'][i % 3] : undefined }}>{it.label}</div></Card></React.Fragment>)}</>; };
const Versus: React.FC<SP> = ({ sc }) => { const { d, id, t, W } = use(); const S = [sc.vis.left, sc.vis.right]; const T0 = S.map((s: any, i) => at(sc, s?.at, 0.3 + i * 1.2)); const cols = [d.cardAcc, id === 'popup' ? '#C81E4E' : id === 'ledger' ? '#B53A17' : id === 'storm' ? d.acc2 : id === 'circuit' ? '#A99DFF' : id === 'pulse' ? '#B9282D' : id === 'chronicle' ? '#7A5510' : '#23466B'];
  return <>{S.map((s: any, i) => s && <Card key={i} t0={T0[i]} seed={i * 41 + 6} pad="44px 50px 50px" box={{ left: i ? 150 : 60, top: i ? 850 : 260, width: W - 210 }}><T s={String(s.label)} size={Math.max(58, sizeOf(d, String(s.label), 104, W - 330))} wrap color={cols[i]} />{s.value && <div style={{ ...bodyStyle(d, 54), marginTop: 18 }}>{s.value}</div>}</Card>)}
    <div style={{ position: 'absolute', left: 60, width: W - 120, top: 762 }}><Mark p={inOut(clamp((t - Math.max(...T0) + 0.2) / 0.5))} /></div></>; };
const Quote: React.FC<SP> = ({ sc }) => { const { d, id, W } = use(); const v = sc.vis; const n = String(v.quote).length; const pic = real(v.bg); const words = String(v.quote); const size = (n > 110 ? 50 : n > 60 ? 62 : 80) * (d.font === 'Unbounded' ? 0.8 : d.font === 'Tinos' ? 1.12 : 1);
  return <>{pic && <Pic file={v.bg} t0={sc.start + 0.05} box={d.flip ? [58, 860, W - 116, 510] : [58, 200, W - 116, 510]} />}
    <Card t0={sc.start + 0.15} seed={77} box={{ left: 60, top: pic ? (d.flip ? 220 : 760) : 420, width: W - 120 }} pad="34px 54px 46px"><div style={{ fontFamily: 'Tinos', fontWeight: 700, fontSize: 150, lineHeight: 0.8, height: 80, color: d.cardAcc }}>“</div>
      <div style={{ fontFamily: id === 'circuit' || id === 'ledger' ? 'JBMono' : id === 'storm' || id === 'popup' || id === 'pulse' ? 'InterN' : 'Tinos', fontWeight: id === 'storm' || id === 'popup' || id === 'pulse' ? 800 : 700, fontSize: size * (id === 'circuit' || id === 'ledger' ? 0.86 : 0.94), lineHeight: 1.14 }}>{words}</div><div style={{ ...bodyStyle(d, 38), marginTop: 24, color: d.cardAcc }}>{v.who}</div></Card></>; };
const MapV: React.FC<SP & { tex: HTMLImageElement; HM: number }> = ({ sc, P, tl, i, plans, tex, HM }) => { const { d, t, W } = use(); const MW = W - 120; const n = P.hi.length;
  return <>{sc.vis.title && <In t0={sc.start} style={{ position: 'absolute', left: X, top: 190, width: W - X * 2 }}><T s={sc.vis.title} size={sizeOf(d, sc.vis.title, 112, W - X * 2)} /></In>}
    <Frame t0={sc.start + 0.05} box={[60, 340, MW, HM]}><div style={{ position: 'absolute', left: 0, top: 0 }}><Globe tl={tl} P={plans} i={i} t={t} W={MW} H={HM} tex={tex} dim={0} pal={d.map} /></div></Frame>
    {P.hi.map((h, k) => { const same = key(h.label) === key(h.p.name); const right = n > 1 && k % 2; return <Card key={k} t0={h.t0 + 0.15} seed={k * 17 + 3} pad="20px 30px 24px" box={{ left: right ? undefined : 60, right: right ? 60 : undefined, top: (n > 2 ? 1060 : 1190) + Math.floor(k / 2) * 150, maxWidth: n > 1 ? W * 0.45 : W - 120 }}><div style={{ ...bodyStyle(d, n > 1 ? 40 : 54), color: d.cardAcc }}>{h.p.name === 'United States of America' ? 'United States' : h.p.name}</div>{!same && <div style={{ ...bodyStyle(d, n > 1 ? 32 : 42), marginTop: 4 }}>{h.label}</div>}</Card>; })}</>; };
const Outro: React.FC<SP> = ({ sc }) => { const { d, W } = use(); const v = sc.vis; const q = String(v.q); const cta = sc.words.find((w) => w.k === 'follow'); const pic = real(v.bg); const wide = d.k > 0.7 ? 0.76 : 1;
  return <>{pic && <Pic file={v.bg} t0={sc.start + 0.1} box={[58, 800, W - 116, 420]} />}<Card t0={sc.start + 0.05} seed={88} box={{ left: 60, top: pic ? 220 : 480, width: W - 120 }} pad={pic ? '50px 54px 56px' : '84px 58px 92px'}><T s={q} size={(q.length > 60 ? 72 : q.length > 34 ? 88 : 108) * wide * (pic ? 1 : 1.12)} wrap color={d.cardInk} /></Card>
    <In t0={cta ? cta.start : sc.voStart + 2} style={{ position: 'absolute', left: 60, width: W - 120, top: 1268, textAlign: 'center' }}><span style={{ display: 'inline-block', background: d.dark ? d.acc2 : d.acc, color: d.dark ? '#120D08' : '#fff', fontFamily: 'InterN', fontWeight: 900, fontSize: 48, padding: '22px 44px', borderRadius: Number((d.card as any).borderRadius || 0) }}>{v.cta || 'Follow for news every hour'}</span></In></>; };
const VIEWS: Record<string, React.FC<any>> = { headline: Head, number: Num, map: MapV, quote: Quote, list: List, versus: Versus, photo: Photo, outro: Outro };

const Ground: React.FC<{ W: number; H: number }> = ({ W, H }) => { const { d, t } = use(); const ref = React.useRef<HTMLCanvasElement>(null); React.useLayoutEffect(() => { d.paint(ref.current!.getContext('2d')!, t, W, H); }); return <canvas ref={ref} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} />; };
const Caps: React.FC<{ sc: Scene }> = ({ sc }) => { const { d, t, W } = use(); if (t < sc.voStart || !sc.words.length) return null; let i = sc.words.findIndex((w) => t < w.end); if (i < 0) i = sc.words.length - 1; const a = Math.floor(i / 5) * 5;
  return <div style={{ position: 'absolute', top: 1524, left: 50, width: W - 100, textAlign: 'center' }}><div style={{ display: 'inline-block', padding: '10px 26px 14px', fontFamily: 'InterN', fontWeight: 900, fontSize: 60, lineHeight: 1.16, ...d.cap }}>{sc.words.slice(a, a + 5).map((w, k) => <span key={k} style={{ display: 'inline-block', margin: '0 8px', color: a + k === i ? d.capHi : undefined }}>{w.w}</span>)}</div></div>; };

let fonts: Promise<any> | null = null;
const more = () => (fonts ??= Promise.all([['Anton', 'Anton.ttf', '400'], ['Unbounded', 'unbounded-700.ttf', '700'], ['Unbounded', 'unbounded-900.ttf', '900']].map(([f, file, weight]) => new FontFace(f, `url(${staticFile(file)})`, { weight }).load().then((x) => (document as any).fonts.add(x)))));

export const ExplainerNews: React.FC<{ timeline: TL }> = ({ timeline: tl }) => {
  const [tex, setTex] = React.useState<HTMLImageElement | null>(null); const [h] = React.useState(() => delayRender('explainer assets'));
  React.useEffect(() => { Promise.all([load(), more()]).then(([x]) => { setTex(x); continueRender(h); }); }, [h]);
  const f = useCurrentFrame(); const { width: W, height: H, fps } = useVideoConfig(); const t = f / fps; const plans = React.useMemo(() => (tex ? plan(tl, W - 120) : []), [tex, tl, W]);
  if (!tex) return null;
  const id = DESIGNS[tl.design!] ? tl.design! : 'chronicle'; const d = DESIGNS[id];
  let i = tl.scenes.findIndex((s) => t < s.start + s.dur); if (i < 0) i = tl.scenes.length - 1; const sc = tl.scenes[i]; const v = sc.vis; const V = v.type === 'map' && !plans[i].hi.length ? Head : VIEWS[v.type] || Head;
  const behind = real(v.bg) && (['list', 'versus'].includes(v.type) || (v.type === 'number' && (v.items || []).length > 1)); // these fill the screen: footage plays behind them, darkened
  const out = i < tl.scenes.length - 1 ? clamp((t - (sc.start + sc.dur) + 0.14) / 0.14) : 0;
  const lit = d.dark || behind; const chrome = lit ? '#fff' : d.ink; const sh = lit ? '0 2px 8px #000' : undefined;
  return <Ctx.Provider value={{ d, id, t, W, quiet: tl.tone === 'tragedy' }}><AbsoluteFill style={{ background: d.base, overflow: 'hidden' }}>
    <Ground W={W} H={H} />
    <AbsoluteFill key={sc.id} style={{ opacity: 1 - out }}>
      {behind && <><AbsoluteFill><Media file={v.bg} t0={sc.start} /></AbsoluteFill><AbsoluteFill style={{ background: 'rgba(8,10,16,0.6)' }} /></>}
      <V sc={v.type === 'map' && V === Head ? { ...sc, vis: { ...v, big: v.title } } : sc} P={plans[i]} plans={plans} tl={tl} i={i} tex={tex} HM={960} /></AbsoluteFill>
    <div style={{ position: 'absolute', left: X, top: 104, display: 'flex', alignItems: 'center', gap: 16, fontFamily: 'JBMono', fontWeight: 700, fontSize: 28, letterSpacing: 2, color: chrome, textShadow: sh }}><span style={{ width: 18, height: 18, borderRadius: 9, background: '#FF4A32', opacity: 0.55 + 0.45 * Math.abs(Math.sin(t * 3)) }} />NEWS HAPPENING NOW<span style={{ opacity: 0.7 }}>{tl.date}</span></div>
    <div style={{ position: 'absolute', left: X, top: 1410, width: W - X * 2, fontFamily: 'JBMono', fontWeight: 700, color: chrome, textShadow: sh }}>{sc.src && v.type !== 'outro' && <div style={{ fontSize: 28 }}><span style={{ color: lit ? (d.dark ? d.acc2 : '#FFD23F') : label(d, id) }}>SOURCE </span>{sc.src}</div>}{v.credit && <div style={{ fontSize: 21, opacity: 0.8, marginTop: 6 }}>{String(v.photo2 && v.credit2 && t >= half(sc) ? v.credit2 : v.credit).replace(/&amp;/g, '&')}</div>}</div>
    <Caps sc={sc} />
  </AbsoluteFill></Ctx.Provider>;
};
