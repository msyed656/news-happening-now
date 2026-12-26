// News Happening Now "Atlas" (3-day trial, from 25 Dec 2026): one paper globe and one camera for the whole Short.
// Look and rules adapted from doorlessai/explainer-video (MIT), styles/geopolitics-chokepoint. Same data as Studio.tsx.
// Canvas + d3-geo only: no WebGL and no new packages. Every frame is a pure function of the frame number.
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { geoBounds, geoCentroid, geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath, geoArea } from 'd3-geo';

type Word = { w: string; k: string; start: number; end: number };
export type Scene = { id: string; start: number; voStart: number; dur: number; text: string; src: string; words: Word[]; vis: any };
export type TL = { design?: string; total: number; scenes: Scene[]; date?: string; region?: string; tone?: string };
const C = { sea0: '#1C5160', sea1: '#0B2531', night: '#06141B', land: '#DBC39A', ink: '#1B1712', cream: '#F7EFDC', paper: '#F4EBD4', gold: '#FFDA36', red: '#FF4A32' };
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const norm = (w: string) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const at = (sc: Scene, word?: string, fb = 0.35) => { const w = word && sc.words.find((x) => x.k === norm(word)); return w ? w.start : sc.voStart + fb; };
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

// ---------- geography ----------
const ALIAS: Record<string, string> = { us: 'United States of America', usa: 'United States of America', unitedstates: 'United States of America', washington: 'United States of America', uk: 'United Kingdom', britain: 'United Kingdom', drc: 'Dem. Rep. Congo', drcongo: 'Dem. Rep. Congo', democraticrepublicofcongo: 'Dem. Rep. Congo', gaza: 'Palestine', westbank: 'Palestine', palestinianterritories: 'Palestine', uae: 'United Arab Emirates', ivorycoast: "Côte d'Ivoire", beijing: 'China', moscow: 'Russia', kyiv: 'Ukraine', bethlehem: 'Palestine', tehran: 'Iran', jerusalem: 'Israel', london: 'United Kingdom', paris: 'France' };
export const key = (s: any) => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
type Place = { f: any; c: [number, number]; r: number; name: string };
let world: any = null; const cache: Record<string, Place | null> = {};
const place = (n: string): Place | null => {
  const k = key(ALIAS[key(n)] || n); if (!k) return null; if (k in cache) return cache[k];
  const f = world.features.find((x: any) => ['NAME', 'ADMIN', 'NAME_LONG', 'NAME_EN'].some((p) => key(x.properties[p]) === k)); if (!f) return (cache[k] = null);
  // frame on the largest piece of land, so overseas islands and the date line never throw the camera off
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const main = polys.map((c: any) => ({ type: 'Polygon', coordinates: c })).sort((a: any, b: any) => geoArea(b) - geoArea(a))[0];
  const c = geoCentroid(main) as [number, number]; const r = Math.max(...main.coordinates[0].map((p: any) => geoDistance(c, p)));
  return (cache[k] = { f, c, r, name: f.properties.NAME });
};
// Names that are not the country they look like: US states count as the United States, seas and part-names count as nothing,
// and people's names or doubles (Jordan, Chad, Georgia) are never read as a country from narration.
const STATES = 'alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|los angeles|chicago|houston|miami|boston|san francisco|philadelphia|seattle|atlanta'.split('|');
const NOT_PLACES = / (?:(?:south|east) china sea|gulf of mexico|sea of japan|indian ocean|northern ireland|new england|little italy) /g;
const SKIP = new Set(['jordan', 'chad', 'georgia', 'jersey', 'guernsey', 'turkey']);
const plain = (text: string) => ` ${text.replace(/U\.S\.A?\.?/g, 'usa').replace(/U\.K\.?/g, 'uk').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim()} `.replace(NOT_PLACES, ' ');
const caucasus = (s: string) => / (tbilisi|georgian|georgians|caucasus) /.test(s);
// a country named in the narration ("U.S." counts); short names must match as whole words
const mentioned = (text: string): Place[] => {
  let s = plain(text); if (!caucasus(s)) STATES.forEach((x) => { s = s.split(` ${x} `).join(' usa '); }); const out: [number, Place][] = [];
  // longest names first, and each match is blanked out, so "Papua New Guinea" never also counts as Guinea
  const add = (n: string) => { if (SKIP.has(key(n)) && !(key(n) === 'georgia' && caucasus(s))) return; const q = ` ${plain(n).trim()} `; const i = q.length > 2 ? s.indexOf(q) : -1; if (i < 0) return; const p = place(n); if (!p) return; s = s.split(q).join(` ${'_'.repeat(q.length - 2)} `); if (!out.some((x) => x[1] === p)) out.push([i, p]); };
  const names: string[] = [...world.features.flatMap((f: any) => [f.properties.NAME, f.properties.NAME_EN || '', f.properties.ADMIN || '']), 'Democratic Republic of Congo', 'DR Congo', 'usa', 'uk', 'britain', 'united states', 'gaza', 'west bank', 'beijing', 'moscow', 'kyiv', 'bethlehem', 'tehran', 'jerusalem', 'london', 'paris'];
  [...new Set(names)].sort((a, b) => b.length - a.length).forEach(add);
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
};
type Cam = { c: [number, number]; s: number };
export type Plan = { cam: Cam; hi: { p: Place; t0: number; label?: string }[] };
export const plan = (tl: TL, W: number): Plan[] => {
  // the story's own country: its region (a state or city counts), else the first country on its maps or in its words
  const all = tl.scenes.map((x) => x.text).join(' '); const inRegion = mentioned(tl.region || '')[0]; const exact = SKIP.has(key(tl.region)) && key(tl.region) !== 'georgia' ? place(tl.region!) : null;
  const home = inRegion || exact || tl.scenes.flatMap((x) => (x.vis.type === 'map' ? x.vis.places || [] : [])).map((x: any) => place(x.name)).find(Boolean) || mentioned(all)[0] || null;
  let last: Cam = { c: home ? home.c : [-35, 25], s: home ? W * 0.62 : W * 0.46 };
  return tl.scenes.map((sc) => {
    const v = sc.vis; let hi: Plan['hi'] = [];
    if (v.type === 'map') hi = (v.places || []).map((x: any, i: number) => ({ p: place(x.name)!, t0: at(sc, x.at, 0.3 + i * 0.6), label: x.label || x.name })).filter((x: any) => x.p);
    else hi = mentioned(sc.text).slice(0, 2).map((p) => ({ p, t0: sc.start + 0.6 }));
    if (hi.length) {
      const cs = hi.map((h) => h.p.c); const c = geoCentroid({ type: 'MultiPoint', coordinates: cs } as any) as [number, number];
      const r = Math.max(...hi.map((h) => geoDistance(c, h.p.c) + h.p.r)); const wide = v.type === 'map' ? 0.4 : 0.34;
      last = { c, s: Math.max(W * 0.56, Math.min(W * 3.6, (W * wide) / Math.sin(Math.min(1.4, Math.max(0.05, r))))) };
    } else if (v.type === 'outro') last = { c: last.c, s: W * 0.5 };
    else if (home) last = { c: home.c, s: W * 0.62 }; // no place named: back to the story's own country
    return { cam: last, hi };
  });
};
const camera = (tl: TL, P: Plan[], i: number, t: number, W: number): Cam => {
  const sc = tl.scenes[i]; const b = P[i].cam; const a: Cam = i ? P[i - 1].cam : { c: [b.c[0] - 95, b.c[1] * 0.3], s: W * 0.36 };
  const D = i ? 1.35 : 1.7; const e = i ? inOut(clamp((t - sc.start) / D)) : outExpo(clamp((t - sc.start) / D));
  const far = geoDistance(a.c, b.c); const c = far < 1e-4 ? b.c : (geoInterpolate(a.c, b.c)(e) as [number, number]);
  const dip = i ? 1 - Math.sin(Math.PI * e) * Math.min(0.55, far * 0.5) : 1; const drift = 1 + clamp((t - sc.start) / Math.max(1, sc.dur)) * 0.07;
  const prev = i ? 1.07 : 1; // the last scene's slow push carries over the cut, so the camera never jumps
  return { c: [c[0] + Math.sin(t * 0.35) * 0.5, c[1]], s: Math.exp(Math.log(a.s * prev) * (1 - e) + Math.log(b.s) * e) * dip * (1 + (drift - 1) * e) };
};

// other designs draw the same globe in their own colours (pal), as a framed map without the full-screen shading
export type GlobePal = { night: string; sea0: string; sea1: string; land: string; glow: string; hi: string };
const PAL: GlobePal = { night: C.night, sea0: C.sea0, sea1: C.sea1, land: C.land, glow: '113,233,237', hi: '255,74,50' };
export const Globe: React.FC<{ pal?: GlobePal; tl: TL; P: Plan[]; i: number; t: number; W: number; H: number; tex: HTMLImageElement; dim: number }> = ({ tl, P, i, t, W, H, tex, dim, pal }) => { const p0 = pal || PAL;
  const ref = React.useRef<HTMLCanvasElement>(null); const k0 = tl.scenes[i].vis.type === 'map' ? 1 : 2 / 3; // behind other scenes the globe is a dimmed backdrop: fewer pixels, half the render time
  React.useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!; g.setTransform(k0, 0, 0, k0, 0, 0); const cam = camera(tl, P, i, t, W); const cx = W / 2, cy = H * 0.44, R = cam.s;
    const pr = geoOrthographic().rotate([-cam.c[0], -cam.c[1], -4]).translate([cx, cy]).scale(R).clipAngle(90).clipExtent([[-40, -40], [W + 40, H + 40]]).precision(0.6);
    const path = geoPath(pr, g as any); const draw = (o: any) => { g.beginPath(); path(o); };
    g.fillStyle = p0.night; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(247,239,220,${0.12 + 0.3 * rnd(k)})`; g.fillRect(rnd(k + 200) * W, rnd(k + 400) * H, 2 + rnd(k + 9) * 2, 2 + rnd(k + 9) * 2); }
    const halo = g.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.16); halo.addColorStop(0, `rgba(${p0.glow},0.42)`); halo.addColorStop(1, `rgba(${p0.glow},0)`); g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, R * 1.16, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    const sea = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.05); sea.addColorStop(0, p0.sea0); sea.addColorStop(1, p0.sea1); g.fillStyle = sea; g.fillRect(0, 0, W, H);
    draw(geoGraticule10()); g.strokeStyle = 'rgba(247,239,220,0.10)'; g.lineWidth = 1.5; g.stroke();
    g.lineJoin = 'round'; draw(world); // shelf bands, then the raised sheet of paper
    [[34, 0.10], [20, 0.14], [9, 0.24]].forEach(([w, a]) => { g.strokeStyle = `rgba(${p0.glow},${a})`; g.lineWidth = w; g.stroke(); });
    g.save(); g.translate(7, 11); g.fillStyle = 'rgba(2,10,14,0.55)'; draw(world); g.fill(); g.restore();
    draw(world); g.fillStyle = p0.land; g.fill(); g.strokeStyle = 'rgba(74,52,24,0.42)'; g.lineWidth = 1.6; g.stroke();
    P[i].hi.forEach(({ p, t0 }) => { const a = outExpo(clamp((t - t0) / 0.6)); if (!a) return; draw(p.f); g.fillStyle = `rgba(${p0.hi},${0.88 * a})`; g.fill(); g.strokeStyle = `rgba(255,246,226,${a})`; g.lineWidth = 4; g.stroke(); });
    // paper fibre that travels with the ground, then side light
    const q = pr([cam.c[0] - 3, cam.c[1] - 3]) || [0, 0]; g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.5; const T = 900; const ox = (((q[0] - cam.c[0] * R * 0.0175) % T) - T) % T, oy = (((q[1] + cam.c[1] * R * 0.0175) % T) - T) % T;
    for (let x = ox; x < W; x += T) for (let y = oy; y < H; y += T) g.drawImage(tex, x, y, T, T);
    g.globalAlpha = 1; const sh = g.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.3, cx, cy, R * 1.02); sh.addColorStop(0, 'rgba(255,255,255,1)'); sh.addColorStop(0.7, 'rgba(190,200,205,1)'); sh.addColorStop(1, 'rgba(24,44,54,1)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
    g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (tl.scenes[i].vis.type === 'map') P[i].hi.forEach(({ p, t0 }) => { if (p.r > 0.06) return; /* a big country is highlighted, not pinned: its middle is not where the story is */ const a = clamp((t - t0) / 0.3); if (!a) return; const m = pr(p.c); if (!m) return;
      for (let k = 0; k < 3; k++) { const u = (((t - t0) * 0.7 + k / 3) % 1); g.beginPath(); g.arc(m[0], m[1], 20 + u * 110, 0, 7); g.strokeStyle = `rgba(${p0.hi},${(1 - u) * 0.85 * a})`; g.lineWidth = 6; g.stroke(); }
      g.beginPath(); g.arc(m[0], m[1], 17 * outExpo(a), 0, 7); g.fillStyle = C.cream; g.fill(); g.lineWidth = 7; g.strokeStyle = `rgb(${p0.hi})`; g.stroke(); });
    if (dim) { g.fillStyle = `rgba(5,18,25,${dim})`; g.fillRect(0, 0, W, H); }
    if (pal) return;
    const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(5,16,22,0.88)'); vg.addColorStop(0.2, 'rgba(5,16,22,0.12)'); vg.addColorStop(0.64, 'rgba(5,16,22,0)'); vg.addColorStop(0.8, 'rgba(5,16,22,0.9)'); vg.addColorStop(1, 'rgba(5,16,22,0.97)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  });
  return <canvas ref={ref} width={Math.round(W * k0)} height={Math.round(H * k0)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />;
};

// ---------- paper, marker, type ----------
export const torn = (seed: number) => { const n = 26; const pts: string[] = []; for (let k = 0; k <= n; k++) pts.push(`${(k / n) * 100}% ${rnd(seed + k) * 9}px`); for (let k = n; k >= 0; k--) pts.push(`${(k / n) * 100}% calc(100% - ${rnd(seed + 60 + k) * 11}px)`); return `polygon(${pts.join(',')})`; };
const Slip: React.FC<{ t: number; t0: number; seed: number; rot?: number; style?: React.CSSProperties; pad?: string; children: React.ReactNode }> = ({ t, t0, seed, rot = -1.6, style, pad = '26px 40px 30px', children }) => {
  const p = outExpo(clamp((t - t0) / 0.5));
  return <div style={{ position: 'absolute', ...style, opacity: clamp(p * 3), transform: `translateY(${(1 - p) * -90}px) rotate(${rot + (1 - p) * 7}deg)`, filter: 'drop-shadow(0 16px 20px rgba(0,0,0,0.5))' }}>
    <div style={{ clipPath: torn(seed), background: `linear-gradient(rgba(244,235,212,0.45), rgba(244,235,212,0.45)), url(${staticFile('paper.png')}) center/cover, ${C.paper}`, color: C.ink, padding: pad }}>{children}</div></div>;
};
const Marker: React.FC<{ p: number; seed?: number; h?: number }> = ({ p, seed = 1, h = 22 }) => (
  <svg viewBox="0 0 1000 40" preserveAspectRatio="none" style={{ display: 'block', width: '100%', height: h, marginTop: 6 }}><path d={`M6 ${22 + rnd(seed) * 6} C 250 ${8 + rnd(seed + 1) * 10}, 620 ${26 + rnd(seed + 2) * 8}, 994 ${14 + rnd(seed + 3) * 8}`} fill="none" stroke={C.gold} strokeWidth={24} strokeDasharray={1010} strokeDashoffset={1010 * (1 - p)} /></svg>);
const Rise: React.FC<{ t: number; t0: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ t, t0, style, children }) => { const p = outExpo(clamp((t - t0) / 0.45)); return <div style={{ ...style, opacity: clamp(p * 2.5), transform: `translateY(${(1 - p) * 90}px)`, filter: p < 0.98 ? `blur(${(1 - p) * 14}px)` : undefined }}>{children}</div>; };
const BIG: React.CSSProperties = { fontFamily: 'InterN', fontWeight: 900, color: C.cream, letterSpacing: -4, lineHeight: 0.98, textShadow: '0 6px 26px rgba(0,0,0,0.65)' };
export const fit = (s: string, max: number, w: number, k = 0.6) => Math.min(max, w / Math.max(1, s.length * k));

const Print: React.FC<{ file: string; t: number; t0: number; box: [number, number, number, number]; rot?: number }> = ({ file, t, t0, box, rot = 1.4 }) => {
  const { fps } = useVideoConfig(); const [x, y, w, h] = box; const p = outExpo(clamp((t - t0) / 0.55)); if (t < t0) return null; const st: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%', transform: `scale(${1.03 + (t - t0) * 0.014})`, filter: 'contrast(1.06) saturate(1.05)' };
  return <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, padding: 18, boxSizing: 'border-box', background: C.paper, opacity: clamp(p * 3), transform: `translateY(${(1 - p) * 160}px) rotate(${rot + (1 - p) * 5}deg)`, boxShadow: '0 26px 60px rgba(0,0,0,0.6)' }}><div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
    {/\.mp4$/.test(file) ? <Sequence from={Math.max(0, Math.round(t0 * fps))} layout="none"><OffthreadVideo src={staticFile(file)} muted style={st} /></Sequence> : <Img src={staticFile(file)} style={st} />}</div></div>;
};

export const count = (v: string, p: number) => { const m = String(v).match(/^([^\d-]*)([\d,.]*\d)(.*)$/); if (!m) return v; const n = parseFloat(m[2].replace(/,/g, '')); const d = (m[2].split('.')[1] || '').length; return m[1] + (p >= 1 ? m[2] : d ? (n * p).toFixed(d) : Math.round(n * p).toLocaleString('en-US')) + m[3]; };
export const half = (sc: Scene) => sc.start + sc.dur * 0.52; // when a long scene's second picture lands on the first
type SP = { sc: Scene; t: number; W: number };
const X = 76;
const Headline: React.FC<SP> = ({ sc, t, W }) => {
  const v = sc.vis; const lines = String(v.big || '').split('|').map((s) => s.trim()).filter(Boolean); const w = W - X * 2; const one = Math.min(...lines.map((l) => fit(l, 150, w, 0.575))); const wrap = one < 96; const fs = wrap ? 98 : one;
  return (<><div style={{ position: 'absolute', left: X, top: 210, width: w }}>
    {v.kicker && <Rise t={t} t0={sc.start} style={{ fontFamily: 'JBMono', fontWeight: 700, fontSize: 36, letterSpacing: 4, color: C.gold, marginBottom: 22 }}>{v.kicker.toUpperCase()}</Rise>}
    {lines.map((l, i) => <Rise key={i} t={t} t0={sc.start + 0.05 + i * 0.14}><span style={{ ...BIG, fontSize: fs, display: 'inline-block', whiteSpace: wrap ? 'normal' : 'nowrap' }}>{l}{i === lines.length - 1 && <Marker p={inOut(clamp((t - sc.start - 0.5) / 0.5))} seed={sc.start + 3} />}</span></Rise>)}
    {v.sub && !wrap && <Rise t={t} t0={at(sc, v.subAt, 0.6)} style={{ marginTop: 20, fontFamily: 'Tinos', fontStyle: 'italic', fontSize: 62, color: C.cream, textShadow: '0 3px 14px rgba(0,0,0,0.8)' }}>{v.sub}</Rise>}
  </div>{v.photo && v.photo !== 'auto' && <Print file={v.photo} t={t} t0={sc.start + 0.2} box={[58, 740, W - 116, 610]} rot={-1.3} />}{v.photo && v.photo2 && <Print file={v.photo2} t={t} t0={half(sc)} box={[58, 740, W - 116, 610]} rot={1.2} />}</>);
};
const NumberS: React.FC<SP> = ({ sc, t, W }) => {
  const v = sc.vis; const items = (v.items || [v]).slice(0, 3); const n = items.length; const step = n > 2 ? 360 : 460; const y0 = n > 1 ? 250 : 285;
  return (<>{v.title && <Rise t={t} t0={sc.start} style={{ position: 'absolute', left: X, top: 190, fontFamily: 'JBMono', fontWeight: 700, fontSize: 36, letterSpacing: 4, color: C.gold }}>{v.title.toUpperCase()}</Rise>}
    {items.map((it: any, i: number) => { const said = at(sc, it.at, 0.3 + i * 1.2); const t0 = Math.min(said, sc.start + 0.3 + i * 0.5); const p = clamp((t - t0) / 0.55); const fs = fit(String(it.value), n > 2 ? 190 : n > 1 ? 280 : 400, W - X * 2, 0.62);
      return <div key={i}><Rise t={t} t0={t0} style={{ position: 'absolute', left: X, top: y0 + i * step }}><span style={{ ...BIG, letterSpacing: -8, fontSize: fs, display: 'inline-block', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{count(it.value, p)}<Marker p={inOut(clamp((t - said) / 0.5))} seed={i * 9 + 2} h={26} /></span></Rise>
        <Slip t={t} t0={t0 + 0.3} seed={i * 31 + 5} rot={i % 2 ? 1.2 : -1.6} style={{ left: X + 6, top: y0 + i * step + fs * 0.98 + 44, maxWidth: W - X * 2 }}><div style={{ fontFamily: 'InterN', fontWeight: 800, fontSize: 52, lineHeight: 1.08 }}>{it.label}</div></Slip></div>; })}</>);
};
const MapS: React.FC<SP & { P: Plan }> = ({ sc, t, W, P }) => (<>
  {sc.vis.title && <div style={{ position: 'absolute', left: X, top: 200, width: W - X * 2 }}><Rise t={t} t0={sc.start}><span style={{ ...BIG, display: 'inline-block', whiteSpace: 'nowrap', fontSize: fit(sc.vis.title, 128, W - X * 2) }}>{sc.vis.title}<Marker p={inOut(clamp((t - sc.start - 0.4) / 0.5))} seed={4} /></span></Rise></div>}
  {P.hi.map((h, i) => { const same = key(h.label) === key(h.p.name); return <Slip key={i} t={t} t0={h.t0 + 0.15} seed={i * 17 + 3} rot={i % 2 ? 1.4 : -1.8} style={{ left: P.hi.length > 1 && i % 2 ? undefined : X, right: P.hi.length > 1 && i % 2 ? X : undefined, top: 1180 - (P.hi.length > 2 ? Math.floor((P.hi.length - 1) / 2) * 150 : 0) + Math.floor(i / 2) * 150, maxWidth: P.hi.length > 1 ? W * 0.45 : W - X * 2 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontFamily: 'InterN', fontWeight: 900, fontSize: P.hi.length > 1 ? 42 : 60, letterSpacing: -1, lineHeight: 1.05 }}><span style={{ flex: 'none', width: 26, height: 26, borderRadius: 13, background: C.red }} />{h.p.name === 'United States of America' ? 'United States' : h.p.name}</div>
    {!same && <div style={{ fontFamily: 'Tinos', fontStyle: 'italic', fontSize: P.hi.length > 1 ? 36 : 48, marginTop: 6 }}>{h.label}</div>}</Slip>; })}</>);
const QuoteS: React.FC<SP> = ({ sc, t, W }) => { const v = sc.vis; const n = String(v.quote).length; return (
  <Slip t={t} t0={sc.start + 0.1} seed={77} rot={-1.4} style={{ left: 60, top: v.bg ? 700 : 400, width: W - 120 }} pad="34px 54px 50px"><div style={{ fontFamily: 'Tinos', fontWeight: 700, fontSize: 170, lineHeight: 0.8, height: 92, color: C.red }}>“</div>
    <div style={{ fontFamily: 'Tinos', fontWeight: 700, fontSize: n > 110 ? 58 : n > 60 ? 70 : 88, lineHeight: 1.1 }}>{v.quote}</div><div style={{ fontFamily: 'InterN', fontWeight: 800, fontSize: 40, marginTop: 28 }}>{v.who}</div></Slip>); };
const ListS: React.FC<SP> = ({ sc, t, W }) => { const v = sc.vis; return (<>{v.title && <Rise t={t} t0={sc.start} style={{ position: 'absolute', left: X, top: 200, width: W - X * 2 }}><span style={{ ...BIG, fontSize: Math.max(76, fit(v.title, 120, W - X * 2)) }}>{v.title}</span></Rise>}
  {(v.items || []).slice(0, 5).map((it: any, i: number) => <Slip key={i} t={t} t0={at(sc, it.at, 0.4 + i * 0.9)} seed={i * 23 + 9} rot={i % 2 ? 0.9 : -1.1} style={{ left: X + (i % 2) * 24, top: 430 + i * 178, width: W - X * 2 - 24 }}><div style={{ display: 'flex', gap: 28, alignItems: 'center', fontFamily: 'InterN', fontWeight: 800, fontSize: 50, lineHeight: 1.06 }}><span style={{ color: C.red, fontWeight: 900, fontSize: 68 }}>{i + 1}</span>{it.label}</div></Slip>)}</>); };
const VersusS: React.FC<SP> = ({ sc, t, W }) => (<>{[sc.vis.left, sc.vis.right].map((s: any, i: number) => s && <Slip key={i} t={t} t0={at(sc, s.at, 0.3 + i * 1.2)} seed={i * 41 + 6} rot={i ? 1.6 : -1.6} pad="44px 50px 52px" style={{ left: i ? 130 : 60, top: i ? 860 : 330, width: W - 190 }}>
  <div style={{ fontFamily: 'InterN', fontWeight: 900, fontSize: fit(s.label, 108, W - 300), letterSpacing: -3, lineHeight: 1, color: i ? '#0D5563' : '#C22A15' }}>{s.label}</div>{s.value && <div style={{ fontFamily: 'Tinos', fontSize: 62, lineHeight: 1.1, marginTop: 20 }}>{s.value}</div>}</Slip>)}</>);
const PhotoS: React.FC<SP> = ({ sc, t, W }) => { const v = sc.vis; return (<>{v.photo && v.photo !== 'auto' && <Print file={v.photo} t={t} t0={sc.start} box={[40, 220, W - 80, 1010]} rot={1.1} />}{v.photo && v.photo2 && <Print file={v.photo2} t={t} t0={half(sc)} box={[40, 220, W - 80, 1010]} rot={-1} />}
  {v.caption && <Slip t={t} t0={at(sc, v.at, 0.4)} seed={51} rot={-2} style={{ left: 60, top: 1130, maxWidth: W - 120 }}><div style={{ fontFamily: 'InterN', fontWeight: 900, fontSize: fit(v.caption, 84, W - 220, 0.56), letterSpacing: -2, whiteSpace: 'nowrap' }}>{v.caption}</div></Slip>}</>); };
const OutroS: React.FC<SP> = ({ sc, t, W }) => { const cta = sc.words.find((w) => w.k === 'follow'); const q = String(sc.vis.q); return (<>
  <Slip t={t} t0={sc.start + 0.05} seed={88} rot={-1.6} style={{ left: 60, top: 300, width: W - 120 }} pad="56px 56px 64px"><div style={{ fontFamily: 'InterN', fontWeight: 900, fontSize: q.length > 60 ? 74 : q.length > 34 ? 92 : 116, lineHeight: 1.02, letterSpacing: -3 }}>{q}</div></Slip>
  <Rise t={t} t0={cta ? cta.start : sc.voStart + 2} style={{ position: 'absolute', left: 60, width: W - 120, top: sc.vis.bg ? 1268 : 1190, textAlign: 'center' }}><span style={{ display: 'inline-block', background: C.gold, color: C.ink, fontFamily: 'InterN', fontWeight: 900, fontSize: 50, padding: '24px 46px' }}>{sc.vis.cta || 'Follow for news every hour'}</span></Rise></>); };
const VIEWS: Record<string, React.FC<any>> = { headline: Headline, number: NumberS, map: MapS, quote: QuoteS, list: ListS, versus: VersusS, photo: PhotoS, outro: OutroS };
const DIM: Record<string, number> = { map: 0, photo: 0.35, outro: 0.25, number: 0.5, headline: 0.42 };

const Captions: React.FC<{ sc: Scene; t: number; W: number }> = ({ sc, t, W }) => {
  if (t < sc.voStart || !sc.words.length) return null; let i = sc.words.findIndex((w) => t < w.end); if (i < 0) i = sc.words.length - 1; const a = Math.floor(i / 5) * 5;
  return <div style={{ position: 'absolute', top: 1530, left: 60, width: W - 120, textAlign: 'center', fontFamily: 'InterN', fontWeight: 900, fontSize: 64, lineHeight: 1.18, color: C.cream, textShadow: '0 3px 14px rgba(0,0,0,0.9)' }}>{sc.words.slice(a, a + 5).map((w, k) => <span key={k} style={{ display: 'inline-block', margin: '0 9px', color: a + k === i ? C.gold : C.cream }}>{w.w}</span>)}</div>;
};

let ready: Promise<HTMLImageElement> | null = null;
const FONTS: [string, string, string, string?][] = [['InterN', 'inter-800-normal.ttf', '800'], ['InterN', 'inter-900-normal.ttf', '900'], ['JBMono', 'jbmono-700-normal.ttf', '700'], ['Tinos', 'tinos-700-normal.ttf', '700'], ['Tinos', 'tinos-400-normal.ttf', '400'], ['Tinos', 'tinos-400-italic.ttf', '400', 'italic']];
export const load = () => (ready ??= Promise.all([
  new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = staticFile('paper.png'); }),
  fetch(staticFile('world.geojson')).then((r) => r.json()).then((j) => { world = j; }),
  ...FONTS.map(([f, file, weight, style]) => new FontFace(f, `url(${staticFile(file)})`, { weight, style: style || 'normal' }).load().then((x) => (document as any).fonts.add(x))),
]).then((r) => r[0] as HTMLImageElement));

export const AtlasNews: React.FC<{ timeline: TL }> = ({ timeline: tl }) => {
  const [tex, setTex] = React.useState<HTMLImageElement | null>(null); const [h] = React.useState(() => delayRender('atlas assets'));
  React.useEffect(() => { load().then((x) => { setTex(x); continueRender(h); }); }, [h]);
  const f = useCurrentFrame(); const { width: W, height: H, fps } = useVideoConfig(); const t = f / fps; const P = React.useMemo(() => (tex ? plan(tl, W) : []), [tex, tl, W]);
  if (!tex) return null;
  let i = tl.scenes.findIndex((s) => t < s.start + s.dur); if (i < 0) i = tl.scenes.length - 1; const sc = tl.scenes[i]; const v = sc.vis; const V = VIEWS[v.type] || Headline;
  const end = sc.start + sc.dur; const out = i < tl.scenes.length - 1 ? Math.pow(clamp((t - end + 0.2) / 0.2), 2) : 0; // paper slides off as the camera moves on
  const full = ['list', 'versus'].includes(v.type) || (v.type === 'number' && (v.items || []).length > 1); // these fill the screen: footage goes behind them, darkened
  const d1 = DIM[v.type] ?? 0.4, d0 = i ? DIM[tl.scenes[i - 1].vis.type] ?? 0.4 : 0;
  return (<AbsoluteFill style={{ background: C.night, overflow: 'hidden' }}>
    <Globe tl={tl} P={P} i={i} t={t} W={W} H={H} tex={tex} dim={d0 + (d1 - d0) * clamp((t - sc.start) / 0.5)} />
    <AbsoluteFill key={sc.id} style={{ transform: `translateX(${-out * W * 1.1}px) rotate(${-out * 3}deg)` }}>
      {v.bg && <Print file={v.bg} t={t} t0={sc.start + 0.1} box={v.type === 'quote' ? [40, 210, W - 80, 620] : full ? [40, 180, W - 80, 1200] : [40, 800, W - 80, 570]} rot={1.2} />}
      {v.bg && full && <AbsoluteFill style={{ background: 'rgba(5,18,25,0.62)', opacity: clamp((t - sc.start - 0.1) / 0.3) }} />}
      <V sc={sc} t={t} W={W} P={P[i]} /></AbsoluteFill>
    <div style={{ position: 'absolute', left: X, top: 104, display: 'flex', alignItems: 'center', gap: 16, fontFamily: 'JBMono', fontWeight: 700, fontSize: 28, letterSpacing: 2, color: C.cream }}><span style={{ width: 18, height: 18, borderRadius: 9, background: C.red, opacity: 0.55 + 0.45 * Math.abs(Math.sin(t * 3)) }} />NEWS HAPPENING NOW<span style={{ opacity: 0.65 }}>{tl.date}</span></div>
    <div style={{ position: 'absolute', left: X, top: 1405, width: W - X * 2, fontFamily: 'JBMono', fontWeight: 700, color: C.cream, textShadow: '0 2px 8px #000' }}>{sc.src && v.type !== 'outro' && <div style={{ fontSize: 28 }}><span style={{ color: C.gold }}>SOURCE </span>{sc.src}</div>}{v.credit && <div style={{ fontSize: 21, opacity: 0.75, marginTop: 6 }}>{v.photo2 && v.credit2 && t >= half(sc) ? v.credit2 : v.credit}</div>}</div>
    <Captions sc={sc} t={t} W={W} />
  </AbsoluteFill>);
};
