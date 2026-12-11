// News Happening Now — "poster colour-block" style (bang-motion skill, operator 10 Dec: big numbers stories).
// Style brief: palette = Samsung brand blue #1428A0 (brand) + cream #F3EEE4 (derived: print paper) + coral #FF4D2E
// (derived: heat) + ice #8BE8FF (derived: cooling) + ink #0B0F2A. Display = Unbounded (OFL), sources = JetBrains Mono.
// Signature motion: solid colour blocks slam in from frame edges; giant type cropped by the frame.
// Background motion: live grain + a giant ring turning slowly. Special moment: heat (coral) wiped by cooling (ice).
// Deterministic: everything is a pure function of the frame. Every fact scene shows its source on screen.
import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';

type W = { w: string; start: number; end: number };
type Scene = { id: string; start: number; dur: number; src: string; words: W[]; vis: any };
type TL = { fps: number; total: number; scenes: Scene[]; cues: Record<string, { t: number }>; date: string; region: string };

const C = { blue: '#1428A0', cream: '#F3EEE4', coral: '#FF4D2E', ice: '#8BE8FF', ink: '#0B0F2A', white: '#FFFFFF' };
const DISP = 'Unbounded', SANS = 'InterP', MONO = 'JBMonoP';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const p = (t: number, t0: number, d = 0.45) => clamp((t - t0) / d);

const useFonts = () => {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const F: [string, string, string][] = [[DISP, '500', 'unbounded-500'], [DISP, '700', 'unbounded-700'], [DISP, '900', 'unbounded-900'],
      [SANS, '800', 'inter-800-normal'], [MONO, '400', 'jbmono-400-normal'], [MONO, '700', 'jbmono-700-normal']];
    Promise.all(F.map(([n, w, f]) => new FontFace(n, `url(${staticFile(f + '.ttf')})`, { weight: w }).load()))
      .then((fs) => { fs.forEach((f) => (document.fonts as any).add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

// text entering with directional blur (skill: motion blur on all text in/out)
const Slam: React.FC<{ t: number; t0: number; from?: 'l' | 'r' | 't' | 'b'; dist?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ t, t0, from = 'b', dist = 220, style, children }) => {
  const k = p(t, t0, 0.42), e = outBack(k), v = (1 - e) * dist;
  const dx = from === 'l' ? -v : from === 'r' ? v : 0, dy = from === 't' ? -v : from === 'b' ? v : 0;
  const blur = (1 - outExpo(k)) * 18;
  if (t < t0) return null;
  return <div style={{ ...style, transform: `translate(${dx}px,${dy}px) ${style?.transform || ''}`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined, opacity: clamp(k * 3) }}>{children}</div>;
};

// colour block that slams in from an edge and covers the frame (scene transition with a visible trigger)
const Wipe: React.FC<{ t: number; t0: number; color: string; dir: 'l' | 'r' | 't' | 'b'; dur?: number }> = ({ t, t0, color, dir, dur = 0.38 }) => {
  const k = outExpo(p(t, t0, dur)); if (t < t0) return null;
  const s: React.CSSProperties = { position: 'absolute', background: color };
  if (dir === 'l') Object.assign(s, { left: 0, top: 0, bottom: 0, width: `${k * 100}%` });
  if (dir === 'r') Object.assign(s, { right: 0, top: 0, bottom: 0, width: `${k * 100}%` });
  if (dir === 't') Object.assign(s, { left: 0, right: 0, top: 0, height: `${k * 100}%` });
  if (dir === 'b') Object.assign(s, { left: 0, right: 0, bottom: 0, height: `${k * 100}%` });
  return <div style={s} />;
};

const Grain: React.FC<{ f: number; dark: boolean }> = ({ f, dark }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, mixBlendMode: dark ? 'screen' : 'multiply', opacity: dark ? 0.09 : 0.16 }}>
    <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 12} /><feColorMatrix type="saturate" values="0" /></filter>
    <rect width={1080} height={1920} filter="url(#g)" />
  </svg>
);

const Ring: React.FC<{ t: number; color: string }> = ({ t, color }) => (
  <svg width={1600} height={1600} style={{ position: 'absolute', left: -260, top: 160, transform: `rotate(${t * 9}deg)`, opacity: 0.16 }}>
    <circle cx={800} cy={800} r={700} fill="none" stroke={color} strokeWidth={90} strokeDasharray="420 120" />
    <circle cx={800} cy={800} r={520} fill="none" stroke={color} strokeWidth={6} strokeDasharray="6 26" />
  </svg>
);

const Source: React.FC<{ text: string; dark: boolean; t: number; t0: number }> = ({ text, dark, t, t0 }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, top: 1420, opacity: clamp((t - t0 - 0.3) * 4) }}>
    <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, color: dark ? C.cream : C.ink, background: dark ? 'rgba(255,255,255,0.12)' : 'rgba(11,15,42,0.08)', padding: '8px 14px', letterSpacing: 0.5 }}>SOURCE · {text}</span>
  </div>
);

const Captions: React.FC<{ sc: Scene; t: number; dark: boolean }> = ({ sc, t, dark }) => {
  const ws = sc.words; if (!ws.length) return null;
  let i = ws.findIndex((w) => t >= w.start && t < w.end); if (i < 0) { if (t < ws[0].start) return null; i = ws.length - 1; if (t > ws[i].end + 0.4) return null; }
  const chunks: number[][] = []; let cur: number[] = [];
  ws.forEach((w, k) => { cur.push(k); if (cur.length === 4 || /[.?!,:]$/.test(w.w)) { chunks.push(cur); cur = []; } }); if (cur.length) chunks.push(cur);
  const ch = chunks.find((c) => c.includes(i))!;
  const on = dark ? C.white : C.ink, off = dark ? 'rgba(255,255,255,0.45)' : 'rgba(11,15,42,0.4)';
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 1530, textAlign: 'center' }}>
      {ch.map((k) => <span key={k} style={{ fontFamily: SANS, fontWeight: 800, fontSize: 60, letterSpacing: -1, color: k === i ? on : off, margin: '0 9px', display: 'inline-block', background: k === i ? (dark ? C.coral : C.ice) : 'transparent', padding: '0 10px' }}>{ws[k].w.replace(/[,.:]$/, '')}</span>)}
    </div>
  );
};

// scene backgrounds and whether text on them is light
const BG: Record<string, [string, boolean, string]> = { hook: [C.blue, true, C.cream], deal: [C.cream, false, C.blue], why: [C.coral, false, C.ink], record: [C.cream, false, C.blue], pending: [C.ink, true, C.ice], outro: [C.blue, true, C.cream] };
const DIR: Record<string, 'l' | 'r' | 't' | 'b'> = { deal: 'b', why: 'l', record: 't', pending: 'r', outro: 'b' };

const HookS: React.FC<{ t: number; q: (k: string) => number; s: number }> = ({ t, q, s }) => (
  <>
    <Slam t={t} t0={s - 1} from="l" style={{ position: 'absolute', left: 60, top: 300, fontFamily: DISP, fontWeight: 500, fontSize: 46, color: C.ice }}>Samsung Electronics</Slam>
    <Slam t={t} t0={s - 1} from="r" dist={500} style={{ position: 'absolute', left: 50, top: 420, fontFamily: DISP, fontWeight: 900, fontSize: 200, lineHeight: 0.95, color: C.cream, whiteSpace: 'nowrap', letterSpacing: -10 }}>Biggest</Slam>
    <Slam t={t} t0={s - 1} from="l" dist={400} style={{ position: 'absolute', left: 60, top: 680, fontFamily: DISP, fontWeight: 700, fontSize: 120, color: C.cream, whiteSpace: 'nowrap' }}>deal ever</Slam>
    <Slam t={t} t0={q('hook.big') - 0.1} from="b" dist={300} style={{ position: 'absolute', left: 60, top: 1080, fontFamily: DISP, fontWeight: 900, fontSize: 150, color: C.ice, letterSpacing: -6, whiteSpace: 'nowrap' }}>$14.5B</Slam>
    {t >= q('hook.hist') - 0.05 && <div style={{ position: 'absolute', left: 60, top: 900, transform: `rotate(-4deg) scale(${0.6 + 0.4 * outBack(p(t, q('hook.hist') - 0.05, 0.3))})`, transformOrigin: 'left center', background: C.coral, padding: '22px 34px', fontFamily: DISP, fontWeight: 700, fontSize: 64, color: C.white }}>in its history</div>}
  </>
);

const DealS: React.FC<{ t: number; q: (k: string) => number; s: number }> = ({ t, q, s }) => {
  const n0 = q('deal.num') - 0.15, val = 14.5 * outExpo(p(t, n0, 0.9));
  return (
    <>
      <Slam t={t} t0={n0} from="t" dist={600} style={{ position: 'absolute', left: 30, top: 250, fontFamily: DISP, fontWeight: 900, fontSize: 215, color: C.blue, letterSpacing: -10, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>${val.toFixed(1)}B</Slam>
      {t >= q('deal.cash') - 0.05 && <div style={{ position: 'absolute', left: 70, top: 600, transform: `scale(${outBack(p(t, q('deal.cash') - 0.05, 0.3))})`, transformOrigin: 'left center', background: C.coral, color: C.white, fontFamily: DISP, fontWeight: 700, fontSize: 58, padding: '14px 30px', borderRadius: 60 }}>all cash · $267.35 a share</div>}
      <Slam t={t} t0={q('deal.name') - 0.1} from="l" dist={700} style={{ position: 'absolute', left: 0, top: 780, width: 900, background: C.ink, padding: '40px 60px' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, color: C.ice, letterSpacing: 2 }}>BUYING</div>
        <div style={{ fontFamily: DISP, fontWeight: 900, fontSize: 92, color: C.cream, lineHeight: 1.05 }}>Modexus<br />Solutions</div>
      </Slam>
      {t >= q('deal.pin') - 0.1 && <div style={{ position: 'absolute', left: 620, top: 1140, display: 'flex', alignItems: 'center', gap: 18, transform: `translateY(${(1 - outBack(p(t, q('deal.pin') - 0.1, 0.35))) * 60}px)`, opacity: clamp((t - q('deal.pin') + 0.1) * 5) }}>
        <svg width={56} height={76}><path d="M28 74 C28 74 4 42 4 26 A24 24 0 0 1 52 26 C52 42 28 74 28 74Z" fill={C.coral} /><circle cx={28} cy={26} r={9} fill={C.cream} /></svg>
        <div style={{ fontFamily: DISP, fontWeight: 700, fontSize: 44, color: C.ink, lineHeight: 1.1 }}>Racine,<br />Wisconsin</div>
      </div>}
    </>
  );
};

const WhyS: React.FC<{ t: number; q: (k: string) => number; s: number }> = ({ t, q, s }) => {
  const cool = q('why.cool') - 0.1, k = outExpo(p(t, cool, 0.7));
  const temp = 1 - k; // thermometer drains as the cooling block wipes the heat away
  return (
    <>
      {/* SPECIAL MOMENT: ice block rises over the coral heat field */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${k * 100}%`, background: C.ice }} />
      <div style={{ position: 'absolute', left: 140, top: 230, width: 620, height: 900, transform: `rotate(${-4 + 2 * k}deg) translateY(${(1 - outBack(p(t, s + 0.15, 0.5))) * 900}px) scale(${1 + 0.05 * p(t, s, 4)})`, boxShadow: '0 30px 60px rgba(11,15,42,0.35)', background: C.white, padding: 16 }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
          <Img src={staticFile('racks.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.15 - 0.08 * p(t, s, 4)})` }} />
          <div style={{ position: 'absolute', inset: 0, background: C.coral, mixBlendMode: 'multiply', opacity: 0.55 * temp }} />
          <div style={{ position: 'absolute', left: 0, bottom: 0, fontFamily: MONO, fontSize: 24, color: C.white, background: 'rgba(11,15,42,0.7)', padding: '6px 10px' }}>Data center racks · D. Coetzee, CC0</div>
        </div>
      </div>
      {/* thermometer */}
      <div style={{ position: 'absolute', left: 860, top: 300, width: 70, height: 760, borderRadius: 40, background: 'rgba(255,255,255,0.35)', border: `6px solid ${C.ink}`, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${20 + 75 * temp}%`, background: temp > 0.5 ? C.coral : C.blue }} />
      </div>
      <Slam t={t} t0={q('why.dc') - 0.15} from="b" dist={200} style={{ position: 'absolute', left: 60, top: 1180, fontFamily: DISP, fontWeight: 900, fontSize: 84, lineHeight: 1.02, color: C.ink, letterSpacing: -3 }}>Cooling for<br />AI data centers</Slam>
    </>
  );
};

const RecordS: React.FC<{ t: number; q: (k: string) => number; s: number }> = ({ t, q }) => {
  const H = 920, base = 1360;
  const bar = (x: number, w: number, val: number, t0: number, col: string, top: string, bottom: string, txt: string) => {
    const h = H * (val / 14.5) * outExpo(p(t, t0, 0.6));
    return (
      <div style={{ position: 'absolute', left: x, top: base - h, width: w, height: h, background: col, overflow: 'hidden' }}>
        {t >= t0 + 0.3 && <div style={{ position: 'absolute', left: 30, top: 26, fontFamily: DISP, fontWeight: 900, fontSize: 96, color: txt, letterSpacing: -4 }}>{top}</div>}
        {t >= t0 + 0.3 && <div style={{ position: 'absolute', left: 32, top: 140, fontFamily: DISP, fontWeight: 500, fontSize: 40, color: txt, lineHeight: 1.15 }}>{bottom}</div>}
      </div>
    );
  };
  return (
    <>
      {bar(560, 460, 14.5, q('record.b') - 0.1, C.blue, '$14.5B', 'Modexus\n2026'.replace('\n', ' · '), C.cream)}
      {bar(60, 460, 8, q('record.a') - 0.1, C.ink, '$8B', 'Harman · 2016', C.cream)}
      <Slam t={t} t0={q('record.b') + 0.2} from="r" style={{ position: 'absolute', left: 60, top: 190, fontFamily: DISP, fontWeight: 700, fontSize: 60, color: C.blue }}>Samsung's record</Slam>
    </>
  );
};

const PendingS: React.FC<{ t: number; q: (k: string) => number; s: number }> = ({ t, q }) => {
  const rows: [string, string][] = [['Shareholder vote', 'pending.c1'], ['Antitrust review', 'pending.c1'], ['U.S. national security review', 'pending.c2']];
  return (
    <>
      {t >= q('pending.stamp') - 0.1 && <div style={{ position: 'absolute', left: 60, top: 260, transform: `rotate(-6deg) scale(${1.6 - 0.6 * outBack(p(t, q('pending.stamp') - 0.1, 0.3))})`, transformOrigin: 'left center', border: `10px solid ${C.coral}`, color: C.coral, fontFamily: DISP, fontWeight: 900, fontSize: 96, padding: '10px 30px', letterSpacing: -2 }}>Not done yet</div>}
      {rows.map(([txt, key], i) => <Slam key={txt} t={t} t0={q(key) + i * 0.15} from="l" dist={300} style={{ position: 'absolute', left: 60, top: 520 + i * 120, display: 'flex', alignItems: 'center', gap: 26 }}>
        <div style={{ width: 62, height: 62, border: `6px solid ${C.ice}` }} />
        <div style={{ fontFamily: DISP, fontWeight: 500, fontSize: i === 2 ? 44 : 52, color: C.cream }}>{txt}</div>
      </Slam>)}
      <Slam t={t} t0={q('pending.date') - 0.15} from="b" dist={500} style={{ position: 'absolute', left: 40, top: 960, whiteSpace: 'nowrap' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, color: C.ice, letterSpacing: 3, marginLeft: 24 }}>EXPECTED TO CLOSE</div>
        <div style={{ fontFamily: DISP, fontWeight: 900, fontSize: 165, color: C.ice, letterSpacing: -8, lineHeight: 1 }}>Mid-2027</div>
      </Slam>
    </>
  );
};

const OutroS: React.FC<{ t: number; q: (k: string) => number; s: number }> = ({ t, s }) => {
  const k = outExpo(p(t, s + 0.1, 0.5));
  return (
    <>
      <div style={{ position: 'absolute', left: 0, top: 330, width: 1080 * 0.5 * k + 20, height: 520, background: C.cream }} />
      <div style={{ position: 'absolute', right: 0, top: 330, width: 1080 * 0.5 * k + 20, height: 520, background: C.coral }} />
      {k > 0.8 && <>
        <div style={{ position: 'absolute', left: 50, top: 470, width: 400, fontFamily: DISP, fontWeight: 900, fontSize: 84, color: C.blue, lineHeight: 1 }}>Smart<br />buy</div>
        <div style={{ position: 'absolute', left: 640, top: 470, width: 400, fontFamily: DISP, fontWeight: 900, fontSize: 62, color: C.white, lineHeight: 1.02 }}>Way too<br />much</div>
        <div style={{ position: 'absolute', left: 470, top: 545, width: 140, height: 140, borderRadius: 70, background: C.ink, color: C.cream, fontFamily: DISP, fontWeight: 900, fontSize: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${outBack(p(t, s + 0.5, 0.35))})` }}>or</div>
      </>}
      <Slam t={t} t0={s + 1.4} from="b" style={{ position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center' }}>
        <span style={{ background: C.cream, color: C.blue, fontFamily: DISP, fontWeight: 700, fontSize: 50, padding: '18px 40px', borderRadius: 60 }}>Follow for hourly news</span>
      </Slam>
    </>
  );
};

const VIEWS: Record<string, React.FC<{ t: number; q: (k: string) => number; s: number }>> = { hook: HookS, deal: DealS, why: WhyS, record: RecordS, pending: PendingS, outro: OutroS };

export const PosterNews: React.FC<{ timeline: TL }> = ({ timeline }) => {
  useFonts();
  const f = useCurrentFrame(), t = f / timeline.fps;
  const idx = Math.max(0, timeline.scenes.findIndex((sc) => t >= sc.start && t < sc.start + sc.dur));
  const sc = timeline.scenes[idx < 0 ? timeline.scenes.length - 1 : idx] || timeline.scenes[timeline.scenes.length - 1];
  const prev = timeline.scenes[idx - 1];
  const q = (k: string) => timeline.cues[k]?.t ?? 1e9;
  const [bg, dark, ring] = BG[sc.vis?.kind || sc.id] || BG.hook;
  // camera: slow push in each scene + short decaying shake on every thud/stamp hit
  const local = t - sc.start;
  const hits = Object.entries(timeline.cues).filter(([k]) => k.startsWith(sc.id + '.') && !k.endsWith('.in')).map(([, v]) => v.t);
  const shake = hits.reduce((a, h) => a + (t >= h && t < h + 0.35 ? Math.sin((t - h) * 70) * 14 * (1 - (t - h) / 0.35) : 0), 0);
  const push = 1 + 0.04 * clamp(local / Math.max(1, sc.dur));
  const View = VIEWS[sc.vis?.kind || sc.id] || HookS;
  const wipeT = sc.start - 0.0;
  return (
    <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 45% at 70% 30%, rgba(255,255,255,${dark ? 0.10 : 0.45}) 0%, transparent 70%)` }} />
      <Ring t={t} color={ring} />
      <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake * 0.4}px) scale(${push})` }}>
        <View t={t} q={q} s={sc.start} />
      </AbsoluteFill>
      {/* transition: next scene's colour slams in from an edge, covering the old scene, during the last 0.38 s */}
      {timeline.scenes[idx + 1] && (() => { const nx = timeline.scenes[idx + 1]; const [nbg] = BG[nx.vis?.kind || nx.id] || BG.hook; return <Wipe t={t} t0={nx.start - 0.22} dur={0.24} color={nbg} dir={DIR[nx.id] || 'b'} />; })()}
      <Grain f={f} dark={dark} />
      {/* masthead */}
      <div style={{ position: 'absolute', left: 60, right: 60, top: 80, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: DISP, fontWeight: 700, fontSize: 32, color: dark ? C.white : C.ink }}><span style={{ display: 'inline-block', width: 18, height: 18, borderRadius: 9, background: C.coral, marginRight: 14, opacity: 0.5 + 0.5 * Math.abs(Math.sin(t * 3)) }} />News Happening Now</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, color: dark ? 'rgba(255,255,255,0.75)' : 'rgba(11,15,42,0.7)' }}>{timeline.region} · {timeline.date}</div>
      </div>
      {sc.id !== 'outro' && <Source text={sc.src} dark={dark} t={t} t0={sc.start} />}
      <Captions sc={sc} t={t} dark={dark} />
    </AbsoluteFill>
  );
};
