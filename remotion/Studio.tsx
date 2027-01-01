// News Happening Now "Studio": ONE story-agnostic engine, FIVE bang-motion styles (the skill's news styles):
//   journalism (serious news) · poster (big numbers) · editorial (calm explainer) · sketch (history) · collage (science/fun)
// Every scene is data (spec.json vis), so the hourly bot can fill it. Works 9:16 (Shorts) and 16:9 (long-form).
// Deterministic: everything is a pure function of the frame (no Date.now / Math.random).
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

type Word = { w: string; k: string; start: number; end: number };
type Scene = { id: string; start: number; voStart: number; dur: number; text: string; src: string; words: Word[]; vis: any };
type TL = { fps: number; total: number; width: number; height: number; scenes: Scene[]; style?: string; backdrop?: string; date?: string; region?: string; credits?: string[] };
type Pal = { bg: string; fg: string; acc: string; dark: boolean };
type Theme = { pals: Pal[]; display: string; dw: number; upper: boolean; body: string; mono: string; serifQuote: boolean; photo: string; texture: 'grain' | 'paper' | 'none'; motif: 'ring' | 'sweep' | 'grid' | 'vignette' | 'dots' };

const THEMES: Record<string, Theme> = {
  journalism: { pals: [{ bg: '#0C0C0C', fg: '#FFFFFF', acc: '#FFE14D', dark: true }, { bg: '#151515', fg: '#FFFFFF', acc: '#FF453A', dark: true }], display: 'Anton', dw: 400, upper: true, body: 'InterN', mono: 'JBMono', serifQuote: false, photo: 'grayscale(0.25) contrast(1.1) brightness(0.62)', texture: 'grain', motif: 'sweep' },
  poster: { pals: [{ bg: '#1428A0', fg: '#F3EEE4', acc: '#FF4D2E', dark: true }, { bg: '#F3EEE4', fg: '#0B0F2A', acc: '#1428A0', dark: false }, { bg: '#FF4D2E', fg: '#0B0F2A', acc: '#F3EEE4', dark: false }, { bg: '#0B0F2A', fg: '#F3EEE4', acc: '#8BE8FF', dark: true }], display: 'Unbounded', dw: 900, upper: false, body: 'InterN', mono: 'JBMono', serifQuote: false, photo: 'contrast(1.05) saturate(1.1)', texture: 'grain', motif: 'ring' },
  editorial: { pals: [{ bg: '#F5F2EA', fg: '#121212', acc: '#D7261E', dark: false }, { bg: '#FFFFFF', fg: '#121212', acc: '#1D4ED8', dark: false }], display: 'Tinos', dw: 700, upper: false, body: 'InterN', mono: 'JBMono', serifQuote: true, photo: 'saturate(0.9)', texture: 'none', motif: 'grid' },
  sketch: { pals: [{ bg: '#E9DCC0', fg: '#2B1D0E', acc: '#8A3B12', dark: false }, { bg: '#E0CFA9', fg: '#2B1D0E', acc: '#6E5419', dark: false }], display: 'Tinos', dw: 700, upper: false, body: 'Tinos', mono: 'JBMono', serifQuote: true, photo: 'sepia(0.85) contrast(1.15) brightness(0.95)', texture: 'paper', motif: 'vignette' },
  collage: { pals: [{ bg: '#FFF4DC', fg: '#1A1A1A', acc: '#FF5A36', dark: false }, { bg: '#DDF3FF', fg: '#1A1A1A', acc: '#7B3FF2', dark: false }, { bg: '#FFE3EC', fg: '#1A1A1A', acc: '#0F9D58', dark: false }], display: 'Unbounded', dw: 900, upper: false, body: 'InterN', mono: 'JBMono', serifQuote: false, photo: 'saturate(1.15) contrast(1.05)', texture: 'grain', motif: 'dots' },
};

const FONTS: [string, string, string, string?][] = [
  ['InterN', 'inter-400-normal.ttf', '400'], ['InterN', 'inter-800-normal.ttf', '800'], ['InterN', 'inter-900-normal.ttf', '900'],
  ['JBMono', 'jbmono-700-normal.ttf', '700'], ['Unbounded', 'unbounded-900.ttf', '900'], ['Unbounded', 'unbounded-700.ttf', '700'],
  ['Tinos', 'tinos-700-normal.ttf', '700'], ['Tinos', 'tinos-400-italic.ttf', '400', 'italic'], ['Tinos', 'tinos-400-normal.ttf', '400'], ['Anton', 'Anton.ttf', '400'],
];
let fontsReady: Promise<unknown> | null = null;
const useFonts = () => {
  const [h] = React.useState(() => delayRender('fonts'));
  React.useEffect(() => {
    fontsReady ??= Promise.all(FONTS.map(([f, file, w, s]) => new FontFace(f, `url(${staticFile(file)})`, { weight: w, style: s || 'normal' }).load().then((ff) => (document as any).fonts.add(ff)).catch(() => null)));
    fontsReady.then(() => continueRender(h));
  }, [h]);
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outBack = (x: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const at = (sc: Scene, word?: string, fb = 0.35) => { if (word) { const k = norm(word); const w = sc.words.find((x) => x.k === k); if (w) return w.start; } return sc.voStart + fb; };

// text that slams in with directional motion blur (bang-motion law: blur on every text entrance)
const Slam: React.FC<{ t: number; t0: number; dir?: 'up' | 'left' | 'right' | 'down'; dist?: number; dur?: number; style?: React.CSSProperties; children: React.ReactNode; back?: boolean }> = ({ t, t0, dir = 'up', dist = 90, dur = 0.42, style, children, back }) => {
  const p = clamp((t - t0) / dur); const e = back ? outBack(p) : outExpo(p); const r = (1 - e) * dist;
  const tr = dir === 'up' ? `translateY(${r}px)` : dir === 'down' ? `translateY(${-r}px)` : dir === 'left' ? `translateX(${r}px)` : `translateX(${-r}px)`;
  return <div style={{ ...style, opacity: clamp(p * 3), transform: `${tr} ${style?.transform || ''}`, filter: `blur(${(1 - outExpo(p)) * 16}px)` }}>{children}</div>;
};

const Texture: React.FC<{ th: Theme; f: number; W: number; H: number; pal: Pal }> = ({ th, f, W, H, pal }) => (
  <>
    {th.texture === 'paper' && <Img src={staticFile('paper.png')} style={{ position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover', mixBlendMode: 'multiply', opacity: 0.55 }} />}
    {th.texture !== 'none' && (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: pal.dark ? 'screen' : 'multiply', opacity: pal.dark ? 0.09 : 0.14 }}>
        <filter id={`g${f % 6}`}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={f % 6} /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width={W} height={H} filter={`url(#g${f % 6})`} />
      </svg>
    )}
  </>
);

// background motion per style (bang-motion §7c: the background is never static)
const Motif: React.FC<{ th: Theme; t: number; W: number; H: number; pal: Pal }> = ({ th, t, W, H, pal }) => {
  const m = th.motif;
  if (m === 'ring') return (<svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.22 }}><g transform={`translate(${W * 0.82} ${H * 0.2}) rotate(${t * 9})`}><circle r={Math.min(W, H) * 0.42} fill="none" stroke={pal.acc} strokeWidth={6} strokeDasharray="4 26" /><circle r={Math.min(W, H) * 0.3} fill="none" stroke={pal.fg} strokeWidth={2} strokeDasharray="60 30" /></g></svg>);
  if (m === 'sweep') { const x = ((t * 0.18) % 1.6 - 0.3) * W; return <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(100deg, transparent ${x - 260}px, rgba(255,255,255,0.06) ${x}px, transparent ${x + 260}px)` }} />; }
  if (m === 'grid') { const o = (t * 14) % 90; return <div style={{ position: 'absolute', inset: 0, opacity: 0.5, backgroundImage: `linear-gradient(${pal.fg}10 1px, transparent 1px), linear-gradient(90deg, ${pal.fg}10 1px, transparent 1px)`, backgroundSize: '90px 90px', backgroundPosition: `${o}px ${o}px` }} />; }
  if (m === 'vignette') return <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at ${50 + Math.sin(t * 0.4) * 8}% 45%, transparent 35%, rgba(60,35,10,0.42) 100%)` }} />;
  return (<svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.35 }}>{Array.from({ length: 14 }, (_, i) => { const x = ((i * 157) % W); const y = (H - ((t * (18 + (i % 4) * 9) + i * 211) % (H + 80))); return <circle key={i} cx={x} cy={y} r={8 + (i % 3) * 7} fill={i % 2 ? pal.acc : pal.fg} opacity={0.35} />; })}</svg>);
};

const Photo: React.FC<{ file: string; th: Theme; t: number; t0: number; box: [number, number, number, number]; cutout?: boolean; whole?: boolean; pal: Pal }> = ({ file, th, t, t0, box, cutout, whole, pal }) => {
  const { fps } = useVideoConfig(); const [x, y, w, h] = box; const p = outExpo(clamp((t - t0) / 0.6)); const push = 1.06 + (t - t0) * 0.012;
  const tilt = cutout ? -2.5 + Math.sin(t * 0.7) * 0.6 : 0;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: `translateY(${(1 - p) * 70}px) rotate(${tilt}deg) scale(${0.94 + p * 0.06})`, opacity: p, boxShadow: cutout ? '0 22px 50px rgba(0,0,0,0.28)' : 'none', border: cutout ? '14px solid #fff' : 'none', overflow: 'hidden', borderRadius: th.motif === 'grid' ? 6 : 0 }}>
      {/\.mp4$/.test(file)
        // real footage (operator 11 Dec): licensed clip, muted, starts when the scene's picture comes in
        ? <Sequence from={Math.max(0, Math.round(t0 * fps))} layout="none"><OffthreadVideo src={staticFile(file)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', filter: th.photo.replace(/brightness\([^)]*\)/, 'brightness(0.85)'), transform: `scale(${1.02 + (t - t0) * 0.004})` }} /></Sequence>
        // whole: a tall picture of a person in a wide frame is shown complete over a blurred copy, never cut at the mouth
        : whole ? <><Img src={staticFile(file)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: `${th.photo} blur(24px)`, transform: 'scale(1.2)' }} /><Img src={staticFile(file)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'contain', filter: th.photo }} /></>
        : <Img src={staticFile(file)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%', filter: th.photo, transform: `scale(${push})` }} />}
      {cutout && <div style={{ position: 'absolute', top: -20, left: w / 2 - 80, width: 160, height: 48, background: `${pal.acc}cc`, transform: 'rotate(-4deg)' }} />}
    </div>
  );
};

const Captions: React.FC<{ sc: Scene; t: number; th: Theme; pal: Pal; y: number; W: number; size: number }> = ({ sc, t, th, pal, y, W, size }) => {
  if (t < sc.voStart || !sc.words.length) return null;
  let i = sc.words.findIndex((w) => t < w.end); if (i < 0) i = sc.words.length - 1;
  const a = Math.floor(i / 5) * 5; const chunk = sc.words.slice(a, a + 5);
  return (
    <div style={{ position: 'absolute', top: y, left: 60, width: W - 120, textAlign: 'center', fontFamily: 'InterN', fontWeight: 900, fontSize: size, lineHeight: 1.15 }}>
      {chunk.map((w, k) => { const on = a + k === i; return <span key={k} style={{ display: 'inline-block', margin: '0 8px', padding: '2px 12px', borderRadius: 10, color: on ? (pal.dark ? '#000' : '#fff') : pal.fg, background: on ? pal.acc === pal.bg ? pal.fg : (th.motif === 'sweep' ? pal.acc : pal.dark ? pal.acc : pal.fg) : 'transparent', textShadow: pal.dark && !on ? '0 3px 12px rgba(0,0,0,0.6)' : 'none' }}>{w.w}</span>; })}
    </div>
  );
};

type SP = { sc: Scene; t: number; th: Theme; pal: Pal; W: number; H: number; P: boolean };
const T = (th: Theme, s: string) => (th.upper ? s.toUpperCase() : s);
const big = (th: Theme, P: boolean, n: number) => (th.display === 'Anton' ? n * 1.18 : n) * (P ? 1 : 0.92);

const Headline: React.FC<SP> = ({ sc, t, th, pal, W, H, P }) => {
  const v = sc.vis; const lines: string[] = String(v.big || '').split('|');
  const photoBox: [number, number, number, number] = P ? [70, 820, W - 140, 520] : [W * 0.52, 150, W * 0.42, H * 0.6];
  const bare = !v.photo; // no picture: the words take the whole screen
  const long = Math.max(...lines.map((l) => l.length)); const word = Math.max(...lines.flatMap((l) => l.split(/\s+/)).map((w) => w.length), 1);
  const fs0 = big(th, P, long > 11 ? 112 : 150); const em = th.display === 'Unbounded' ? 0.84 : 0.56; // the longest word always fits on one line
  const fs = bare ? Math.min(fs0 * (!P ? 1.6 : long > 15 ? 1.1 : 1.3), (W - 140) / (word * em)) : fs0;
  return (<>
    {v.photo && <Photo file={v.photo} th={th} t={t} t0={sc.start + 0.25} whole={v.whole} box={photoBox} cutout={th.motif === 'dots'} pal={pal} />}
    {v.kicker && <Slam t={t} t0={sc.start} dir="left" style={{ position: 'absolute', left: 70, top: bare ? (P ? 380 : 150) : P ? 200 : 120 }}><div style={{ fontFamily: th.mono, fontWeight: 700, fontSize: 34, letterSpacing: 3, color: pal.bg, background: pal.acc, padding: '8px 18px' }}>{v.kicker.toUpperCase()}</div></Slam>}
    <div style={{ position: 'absolute', left: 70, top: bare ? (P ? 480 : 260) : P ? 290 : 220, width: P || bare ? W - 140 : W * 0.46 }}>
      {lines.map((l, i) => <Slam key={i} t={t} t0={sc.start + 0.05 + i * 0.12} back dist={120} style={{ fontFamily: th.display, fontWeight: th.dw, fontSize: fs, lineHeight: 0.98, color: i === lines.length - 1 && lines.length > 1 ? pal.acc : pal.fg, letterSpacing: th.display === 'Anton' ? 1 : -3 }}>{T(th, l)}</Slam>)}
      {v.sub && <Slam t={t} t0={at(sc, v.subAt, 0.6)} style={{ marginTop: 26, fontFamily: th.body, fontWeight: 800, fontSize: P ? 50 : 42, color: pal.fg, opacity: 0.85 }}>{v.sub}</Slam>}
    </div>
  </>);
};

const fmt = (v: string, p: number) => { const m = String(v).match(/^([^\d-]*)([\d,.]+)(.*)$/); if (!m) return v; const n = parseFloat(m[2].replace(/,/g, '')); const dec = (m[2].split('.')[1] || '').length; const cur = n * p; return m[1] + (dec ? cur.toFixed(dec) : Math.round(cur).toLocaleString('en-US')) + m[3]; };
const NumberS: React.FC<SP> = ({ sc, t, th, pal, W: W0, H, P }) => {
  // operator 11 Dec: long-forms show the person or thing being talked about, so a number scene can carry its picture
  const v = sc.vis; const items = v.items || [{ value: v.value, label: v.label, at: v.at }]; const side = !!v.photo && !P; const W = side ? W0 * 0.6 : W0;
  return (<>{side && <Photo file={v.photo} th={th} t={t} t0={sc.start + 0.2} box={[W0 * 0.6, 150, W0 * 0.36, H * 0.62]} pal={pal} cutout={false} />}{v.title && <Slam t={t} t0={sc.start} dir="left" style={{ position: 'absolute', left: 70, top: P ? 200 : 110, fontFamily: th.mono, fontWeight: 700, fontSize: 36, letterSpacing: 2, color: pal.acc }}>{v.title.toUpperCase()}</Slam>}
    {items.slice(0, 3).map((it: any, i: number) => { const said = at(sc, it.at, 0.3 + i * 1.2); const t0 = Math.min(said, sc.start + 0.35 + i * 0.5); const p = outExpo(clamp((t - t0) / Math.max(0.8, said - t0 + 0.4))); const fs = big(th, P, items.length > 1 ? 170 : 230) * (String(it.value).length > 6 ? 0.72 : 1);
      return (<div key={i} style={{ position: 'absolute', left: 70, top: (P ? 300 : 190) + i * (P ? 380 : 270), width: W - 140 }}>
        <Slam t={t} t0={t0} back dist={140} style={{ fontFamily: th.display, fontWeight: th.dw, fontSize: fs, lineHeight: 1, color: i % 2 ? pal.acc : pal.fg, fontVariantNumeric: 'tabular-nums', letterSpacing: -4 }}>{fmt(it.value, p)}</Slam>
        <Slam t={t} t0={t0 + 0.35} dir="left" style={{ fontFamily: th.body, fontWeight: 800, fontSize: P ? 52 : 44, color: pal.fg, marginTop: 6 }}>{it.label}</Slam>
        <div style={{ height: 10, marginTop: 18, width: `${p * 100}%`, background: pal.acc }} />
      </div>); })}</>);
};

const MapS: React.FC<SP> = ({ sc, t, th, pal, W, H, P }) => {
  const v = sc.vis; const m = v.map; if (!m) return null; const s = Math.min(W / m.w, (P ? 1000 : H * 0.8) / m.h); const ox = (W - m.w * s) / 2; const oy = P ? 330 : (H - m.h * s) / 2;
  const cam = 1 + clamp((t - sc.start) / sc.dur) * 0.06;
  return (<>
    {v.title && <Slam t={t} t0={sc.start} dir="left" style={{ position: 'absolute', left: 70, top: P ? 190 : 60, fontFamily: th.display, fontWeight: th.dw, fontSize: big(th, P, 74), color: pal.fg, zIndex: 2 }}>{T(th, v.title)}</Slam>}
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}><g transform={`translate(${ox + (m.w * s) / 2} ${oy + (m.h * s) / 2}) scale(${cam}) translate(${-(m.w * s) / 2} ${-(m.h * s) / 2}) scale(${s})`}>
      {m.base.map((d: string, i: number) => <path key={i} d={d} fill={pal.dark ? '#ffffff14' : '#00000012'} stroke={pal.dark ? '#ffffff40' : '#00000035'} strokeWidth={1 / s} />)}
      {m.hi.map((h: any, i: number) => { const t0 = at(sc, h.at, 0.3 + i * 0.6); const p = clamp((t - t0) / 0.4); return <path key={`h${i}`} d={h.d} fill={pal.acc} opacity={p * 0.92} stroke={pal.fg} strokeWidth={2 / s} />; })}
      {m.hi.map((h: any, i: number) => { const t0 = at(sc, h.at, 0.3 + i * 0.6); const p = outBack(clamp((t - t0) / 0.45)); const r = (1 + ((t - t0) % 1.4) / 1.4 * 2.2); return p > 0 ? (<g key={`p${i}`} transform={`translate(${h.c[0]} ${h.c[1]}) scale(${1 / s})`}>
        <circle r={18 * r} fill="none" stroke={pal.fg} strokeWidth={3} opacity={Math.max(0, 1 - (r - 1) / 2.2)} /><circle r={14 * p} fill={pal.fg} />
        <text x={0} y={-34} textAnchor="middle" style={{ fontFamily: 'InterN', fontWeight: 900, fontSize: 40, fill: pal.fg, paintOrder: 'stroke', stroke: pal.bg, strokeWidth: 8 }} opacity={p}>{h.label}</text></g>) : null; })}
    </g></svg>
  </>);
};

const QuoteS: React.FC<SP> = ({ sc, t, th, pal, W: W0, H, P }) => {
  // the speaker's picture beside their words (landscape long-forms)
  const v = sc.vis; const t0 = Math.min(at(sc, v.at, 0.2), sc.start + 0.9); // the words never wait behind an empty screen
  const side = !!v.photo && !P; const W = side ? W0 * 0.62 : W0;
  return (<>{side && <Photo file={v.photo} th={th} t={t} t0={sc.start + 0.2} box={[W0 * 0.63, 140, W0 * 0.33, H * 0.66]} pal={pal} cutout={false} />}<div style={{ position: 'absolute', left: 80, top: P ? 300 : 170, width: W - 160 }}>
    <Slam t={t} t0={sc.start} style={{ fontFamily: 'Tinos', fontSize: 260, lineHeight: 0.6, color: pal.acc }}>“</Slam>
    <Slam t={t} t0={t0} back style={{ fontFamily: th.serifQuote ? 'Tinos' : th.display, fontStyle: th.serifQuote ? 'italic' : 'normal', fontWeight: th.serifQuote ? 400 : th.dw, fontSize: big(th, P, String(v.quote).length > 70 ? 64 : 84), lineHeight: 1.12, color: pal.fg }}>{T(th, v.quote)}</Slam>
    <Slam t={t} t0={t0 + 0.6} dir="left" style={{ marginTop: 34, fontFamily: th.mono, fontWeight: 700, fontSize: 36, color: pal.acc }}>— {v.who}</Slam>
  </div></>);
};

const ListS: React.FC<SP> = ({ sc, t, th, pal, W, P }) => {
  const v = sc.vis; const items = (v.items || []).slice(0, 5);
  return (<div style={{ position: 'absolute', left: 70, top: P ? 200 : 100, width: W - 140 }}>
    {v.title && <Slam t={t} t0={sc.start} style={{ fontFamily: th.display, fontWeight: th.dw, fontSize: big(th, P, 76), color: pal.fg, marginBottom: 40 }}>{T(th, v.title)}</Slam>}
    {items.map((it: any, i: number) => { const t0 = at(sc, it.at, 0.4 + i * 0.9); const p = outExpo(clamp((t - t0) / 0.5)); return (
      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 28, marginBottom: P ? 34 : 22, opacity: clamp(p * 2), transform: `translateX(${(1 - p) * 120}px)`, filter: `blur(${(1 - p) * 10}px)` }}>
        <div style={{ minWidth: 92, height: 92, borderRadius: th.motif === 'dots' ? 46 : 0, background: pal.acc, color: pal.bg, fontFamily: th.display, fontWeight: th.dw, fontSize: 52, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{it.mark || i + 1}</div>
        <div style={{ fontFamily: th.body, fontWeight: 800, fontSize: P ? 54 : 46, color: pal.fg, lineHeight: 1.12 }}>{it.label}</div></div>); })}
  </div>);
};

const VersusS: React.FC<SP> = ({ sc, t, th, pal, W, H, P }) => {
  const v = sc.vis; const side = (s: any, i: number) => { const t0 = at(sc, s.at, 0.3 + i * 1.2); return (
    <Slam key={i} t={t} t0={t0} dir={i ? 'right' : 'left'} dist={160} style={{ position: 'absolute', left: P ? 70 : 80 + i * (W / 2), top: P ? 260 + i * 640 : 260, width: P ? W - 140 : W / 2 - 160 }}>
      {s.photo && <div style={{ height: P ? 300 : 360, overflow: 'hidden', marginBottom: 24 }}><Img src={staticFile(s.photo)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: th.photo }} /></div>}
      <div style={{ fontFamily: th.display, fontWeight: th.dw, fontSize: big(th, P, 88), color: i ? pal.acc : pal.fg, lineHeight: 1 }}>{T(th, s.label)}</div>
      {s.value && <div style={{ fontFamily: th.body, fontWeight: 800, fontSize: 48, color: pal.fg, marginTop: 12 }}>{s.value}</div>}</Slam>); };
  const vs = outBack(clamp((t - at(sc, v.right?.at, 1.4)) / 0.4));
  return (<>{side(v.left, 0)}{side(v.right, 1)}<div style={{ position: 'absolute', left: P ? W / 2 - 70 : W / 2 - 70, top: P ? 800 : H / 2 - 70, width: 140, height: 140, borderRadius: 70, background: pal.acc, color: pal.bg, fontFamily: th.display, fontWeight: th.dw, fontSize: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${vs})` }}>VS</div></>);
};

const PhotoS: React.FC<SP> = ({ sc, t, th, pal, W, H, P }) => {
  const v = sc.vis; const box: [number, number, number, number] = P ? [0, 0, W, 1250] : [0, 0, W, H];
  return (<>{v.photo && <Photo file={v.photo} th={th} t={t} t0={sc.start} box={box} pal={pal} cutout={false} />}
    <div style={{ position: 'absolute', left: 0, top: P ? 760 : H * 0.45, width: W, height: P ? 520 : H * 0.55, background: `linear-gradient(transparent, ${pal.bg})` }} />
    {v.caption && <Slam t={t} t0={at(sc, v.at, 0.4)} back style={{ position: 'absolute', left: 70, bottom: P ? H - 1390 : 210, width: W - 140, fontFamily: th.display, fontWeight: th.dw, fontSize: big(th, P, String(v.caption).length > 22 ? 72 : 96), lineHeight: 1, color: pal.fg }}>{T(th, v.caption)}</Slam>}</>);
};

const OutroS: React.FC<SP> = ({ sc, t, th, pal, W, P }) => {
  const v = sc.vis; const cta = sc.words.find((w) => w.k === 'follow' || w.k === 'subscribe');
  return (<div style={{ position: 'absolute', left: 70, top: P ? 380 : 200, width: W - 140 }}>
    <Slam t={t} t0={sc.start + 0.05} back dist={140} style={{ fontFamily: th.display, fontWeight: th.dw, fontSize: big(th, P, String(v.q).length > 26 ? 96 : 124), lineHeight: 1.02, color: pal.fg }}>{T(th, v.q)}</Slam>
    <Slam t={t} t0={cta ? cta.start : sc.voStart + 1.6} dir="up" style={{ marginTop: 60, display: 'inline-block', fontFamily: 'InterN', fontWeight: 900, fontSize: 50, padding: '20px 40px', background: pal.acc, color: pal.bg, borderRadius: 100 }}>{v.cta || 'Follow for news every hour'}</Slam>
  </div>);
};

const VIEWS: Record<string, React.FC<SP>> = { headline: Headline, number: NumberS, map: MapS, quote: QuoteS, list: ListS, versus: VersusS, photo: PhotoS, outro: OutroS };

const Chrome: React.FC<{ tl: TL; sc: Scene; t: number; th: Theme; pal: Pal; W: number; H: number; P: boolean }> = ({ tl, sc, t, th, pal, W, H, P }) => (<>
  <div style={{ position: 'absolute', left: 70, top: P ? 96 : 30, display: 'flex', alignItems: 'center', gap: 16, fontFamily: th.mono, fontWeight: 700, fontSize: 28, letterSpacing: 2, color: pal.fg }}>
    <div style={{ width: 18, height: 18, borderRadius: 9, background: '#FF3B30', opacity: 0.55 + 0.45 * Math.abs(Math.sin(t * 3)) }} />NEWS HAPPENING NOW<span style={{ opacity: 0.55 }}>· {tl.date}</span></div>
  {sc.src && sc.vis.type !== 'outro' && <Slam t={t} t0={sc.start + 0.4} dir="left" dist={40} style={{ position: 'absolute', left: 70, top: P ? 1420 : H - 190, fontFamily: th.mono, fontWeight: 700, fontSize: P ? 30 : 24, color: pal.fg, opacity: 0.85, maxWidth: W - 140 }}><span style={{ background: pal.acc, color: pal.bg, padding: '3px 10px', marginRight: 12 }}>SOURCE</span>{sc.src}</Slam>}
  {sc.vis.credit && <div style={{ position: 'absolute', right: 40, top: P ? 1380 : H - 230, fontFamily: th.mono, fontSize: 22, color: pal.fg, opacity: 0.6 }}>{sc.vis.credit}</div>}
</>);

const SceneView: React.FC<{ tl: TL; sc: Scene; i: number; t: number; th: Theme; W: number; H: number; P: boolean; f: number }> = ({ tl, sc, i, t, th, W, H, P, f }) => {
  const pal = th.pals[i % th.pals.length]; const V = VIEWS[sc.vis.type] || Headline; const push = 1 + clamp((t - sc.start) / Math.max(1, sc.dur)) * 0.03;
  return (<AbsoluteFill style={{ background: pal.bg, overflow: 'hidden' }}>
    {sc.vis.bg && <Sequence from={Math.max(0, Math.round(sc.start * 30))} layout="none"><OffthreadVideo src={staticFile(sc.vis.bg)} muted style={{ position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover', filter: th.photo.replace(/brightness\([^)]*\)/, ''), transform: `scale(${1.04 + (t - sc.start) * 0.006})` }} /></Sequence>}
    {sc.vis.bg && <AbsoluteFill style={{ background: pal.bg, opacity: pal.dark ? 0.42 : 0.5 }} />}
    {tl.backdrop && !sc.vis.photo && !sc.vis.bg && sc.vis.type !== 'map' && <Img src={staticFile(tl.backdrop)} style={{ position: 'absolute', inset: -40, width: W + 80, height: H + 80, objectFit: 'cover', filter: `${th.photo} blur(7px)`, opacity: pal.dark ? 0.22 : 0.12, transform: `scale(${1.08 + (t % 30) * 0.004}) translateX(${Math.sin(t * 0.15) * 20}px)` }} />}
    <Motif th={th} t={t} W={W} H={H} pal={pal} />
    <AbsoluteFill style={{ transform: `scale(${push})` }}><V sc={sc} t={t} th={th} pal={pal} W={W} H={H} P={P} /></AbsoluteFill>
    <Chrome tl={tl} sc={sc} t={t} th={th} pal={pal} W={W} H={H} P={P} />
    <Captions sc={sc} t={t} th={th} pal={pal} y={P ? 1540 : H - 130} W={W} size={P ? 62 : 48} />
    <Texture th={th} f={Math.floor(f / 2)} W={W} H={H} pal={pal} />
  </AbsoluteFill>);
};

export const StudioNews: React.FC<{ timeline: TL }> = ({ timeline: tl }) => {
  useFonts();
  const f = useCurrentFrame(); const { width: W, height: H, fps } = useVideoConfig(); const t = f / fps; const P = H > W;
  const th = THEMES[tl.style || 'journalism'] || THEMES.journalism;
  let i = tl.scenes.findIndex((s) => t < s.start + s.dur); if (i < 0) i = tl.scenes.length - 1;
  const cur = tl.scenes[i]; const nx = tl.scenes[i + 1];
  // wipe transition into the next scene: a colour block crosses from an edge (direction alternates)
  const TW = 0.3; const wp = nx ? clamp((t - (nx.start - TW)) / TW) : 0; const dir = (i % 4);
  const clip = dir === 0 ? `inset(0 0 0 ${(1 - wp) * 100}%)` : dir === 1 ? `inset(${(1 - wp) * 100}% 0 0 0)` : dir === 2 ? `inset(0 ${(1 - wp) * 100}% 0 0)` : `inset(0 0 ${(1 - wp) * 100}% 0)`;
  return (<AbsoluteFill style={{ background: '#000' }}>
    <SceneView tl={tl} sc={cur} i={i} t={t} th={th} W={W} H={H} P={P} f={f} />
    {nx && wp > 0 && <AbsoluteFill style={{ clipPath: clip }}><SceneView tl={tl} sc={nx} i={i + 1} t={Math.max(t, nx.start)} th={th} W={W} H={H} P={P} f={f} /></AbsoluteFill>}
  </AbsoluteFill>);
};
export const STYLES = Object.keys(THEMES);
