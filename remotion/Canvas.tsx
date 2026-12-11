// News Happening Now — CANVAS template ("one map, one camera"). Operator 10 Dec: "make a better design".
// Treatment: the whole Short lives in ONE dark world (the story's map) filmed by ONE continuous camera. UI windows, forms and
// documents float above the map with depth (shadow, tilt, depth-of-field). Premium news-graphics language: near-black stage,
// alert red + white, Inter Black headlines with masked line reveals, JetBrains Mono for data, smooth eased motion.
// Signature moment: the camera dives into a claim form that rewrites itself.
import React, { useEffect, useState } from 'react';
import { AbsoluteFill, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';

const DARK = { bg: '#06080e', land: '#111827', edge: '#2b3852', grid: 'rgba(120,150,200,0.07)', red: '#ff3434', redGlow: 'rgba(255,52,52,0.55)', amber: '#ffb020', white: '#f4f6fb', mute: '#8b96ad', card: '#0f1420', cardEdge: '#253049',
  vig: 'rgba(0,0,0,0.75)', fade: '6,8,14', capDim: 'rgba(244,246,251,0.55)', strike: '#ff6b6b', ring: '#ffd0d0', litEdge: '#ff8a8a', bin: '#7f93bb', lits: ['#ff3434'], mesh: '' };
// bright theme (operator 10 Dec: "two versions, one with bright colours"): same design, light stage, multi-colour accents
const BRIGHT = { bg: '#fff7fd', land: '#ffffff', edge: '#cdbfe8', grid: 'rgba(140,80,220,0.09)', red: '#ff1f8f', redGlow: 'rgba(255,31,143,0.45)', amber: '#00b4ff', white: '#1a1033', mute: '#6d5c90', card: '#ffffff', cardEdge: '#e2d8f5',
  vig: 'rgba(120,40,160,0.18)', fade: '255,247,253', capDim: 'rgba(26,16,51,0.5)', strike: '#7a2cff', ring: '#ff1f8f', litEdge: '#1a1033', bin: '#a079e8', lits: ['#ff1f8f', '#00b4ff', '#ffc400', '#7a2cff', '#00d68f'],
  mesh: 'radial-gradient(ellipse 80% 50% at 0% 0%, rgba(255,31,143,0.28) 0%, transparent 70%), radial-gradient(ellipse 80% 50% at 100% 15%, rgba(255,196,0,0.32) 0%, transparent 70%), radial-gradient(ellipse 90% 55% at 0% 100%, rgba(0,180,255,0.30) 0%, transparent 70%), radial-gradient(ellipse 80% 50% at 100% 95%, rgba(122,44,255,0.22) 0%, transparent 70%)' };
const K: typeof DARK = { ...DARK };
const SANS = 'InterN', MONO = 'JBMono';

type Word = { w: string; start: number; end: number };
type Scene = { id: string; start: number; voStart: number; dur: number; text: string; src: string; sentences: any[]; words: Word[]; vis: any };
type TL = { total: number; scenes: Scene[]; cues: Record<string, { t: number; sfx: string }>; date?: string; region?: string };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t: number, t0: number, d: number) => clamp((t - t0) / d);
const eo = (x: number) => 1 - Math.pow(1 - x, 4);
const eio = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const useFonts = () => {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const F: [string, string, string][] = [[SANS, '400', 'inter-400-normal'], [SANS, '600', 'inter-600-normal'], [SANS, '800', 'inter-800-normal'], [SANS, '900', 'inter-900-normal'], [MONO, '400', 'jbmono-400-normal'], [MONO, '700', 'jbmono-700-normal']];
    Promise.all(F.map(([n, w, f]) => new FontFace(n, `url(${staticFile(f + '.ttf')})`, { weight: w }).load()))
      .then((fs) => { fs.forEach((f) => (document.fonts as any).add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};
const useJSON = (file: string | null) => {
  const [data, setData] = useState<any>(null);
  const [h] = useState(() => (file ? delayRender('json ' + file) : null));
  useEffect(() => { if (!file) return; fetch(staticFile(file)).then((r) => r.json()).then((d) => { setData(d); continueRender(h!); }).catch(() => continueRender(h!)); }, [file, h]);
  return data;
};

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&@';
/** scramble text that resolves left to right */
const scramble = (txt: string, t: number, t0: number, d = 0.6) => { const p = prog(t, t0, d); const f = Math.floor(t * 30);
  return txt.split('').map((ch, i) => (ch === ' ' || i < Math.floor(p * txt.length) ? ch : GL[Math.floor(rnd(i * 7 + f) * GL.length)])).join(''); };

// ---------- continuous FX (always moving, never a static hold) ----------
/** incoming data strikes onto every lit state, repeating; origin off-screen (attackers are unknown, so no country) */
const Strikes: React.FC<{ map: any; lit: Record<string, number>; t: number }> = ({ map, lit, t }) => (
  <g>
    {map.states.filter((s: any) => lit[s.name] !== undefined && t >= lit[s.name] - 0.35).map((s: any, k: number) => {
      const per = 1.3 + rnd(k) * 0.9, ph = rnd(k + 9) * per; const out: any[] = [];
      for (let j = 0; j < 2; j++) { const tt = ((t - lit[s.name] + 0.35 + ph + j * per / 2) % per); const p = clamp(tt / 0.35);
        const dx = 160 + rnd(k * 3 + j) * 120, dy = -380; const x0 = s.c[0] + dx, y0 = s.c[1] + dy;
        const hx = lerp(x0, s.c[0], eo(p)), hy = lerp(y0, s.c[1], eo(p)); const tx = lerp(x0, s.c[0], eo(clamp(p - 0.25)) ), ty = lerp(y0, s.c[1], eo(clamp(p - 0.25)));
        if (p < 1) out.push(<line key={`l${j}`} x1={tx} y1={ty} x2={hx} y2={hy} stroke={K.strike} strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />);
        const imp = clamp((tt - 0.35) / 0.35); if (tt >= 0.35 && imp < 1) out.push(<circle key={`c${j}`} cx={s.c[0]} cy={s.c[1]} r={3 + imp * 26} fill="none" stroke={K.ring} strokeWidth={2} opacity={1 - imp} />);
      }
      return <g key={s.name}>{out}</g>;
    })}
  </g>
);
/** binary glyphs drifting upward in 3 depth layers */
const Binary: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    {Array.from({ length: 54 }).map((_, i) => { const z = 1 + (i % 3); const sp = 30 * z; const y = (((rnd(i) * 2100 - t * sp) % 2100) + 2100) % 2100 - 90; const x = rnd(i + 50) * 1080;
      return <div key={i} style={{ position: 'absolute', left: x, top: y, fontFamily: MONO, fontSize: 14 + z * 7, color: i % 11 === 0 ? K.red : K.bin, opacity: 0.06 + z * 0.05 }}>{rnd(i + Math.floor(t * 4)) > 0.5 ? '1' : '0'}</div>; })}
  </AbsoluteFill>
);
/** radar scan line sweeping down the frame */
const Scan: React.FC<{ t: number }> = ({ t }) => { const p = (t % 3.4) / 3.4; const y = 240 + p * 1180;
  return <div style={{ position: 'absolute', left: 0, right: 0, top: y - 90, height: 90, background: 'linear-gradient(180deg, rgba(255,52,52,0) 0%, rgba(255,52,52,0.10) 85%, rgba(255,120,120,0.55) 100%)', opacity: Math.sin(p * Math.PI), pointerEvents: 'none' }} />; };

// ---------- type ----------
/** masked line reveal: each line slides up out of a mask */
const Lines: React.FC<{ t: number; t0: number; lines: string[]; size: number; color?: string; weight?: number; font?: string; gap?: number; stagger?: number; style?: React.CSSProperties; accent?: number }> = ({ t, t0, lines, size, color = K.white, weight = 900, font = SANS, gap = 0.02, stagger = 0.08, style, accent = -1 }) => (
  <div style={style}>
    {lines.map((l, i) => { const p = eo(prog(t, t0 + i * stagger, 0.5)); return (
      <div key={i} style={{ overflow: 'hidden', lineHeight: 1.0, paddingBottom: size * gap + 4 }}>
        <div style={{ transform: `translateY(${(1 - p) * 110}%)`, fontFamily: font, fontWeight: weight, fontSize: size, letterSpacing: font === SANS ? -size * 0.035 : 0, color: i === accent ? K.red : color }}>{l}</div>
      </div>); })}
  </div>
);
const Chip: React.FC<{ children: React.ReactNode; color?: string; t: number; t0: number; style?: React.CSSProperties }> = ({ children, color = K.red, t, t0, style }) => {
  const p = eo(prog(t, t0, 0.35)); if (p <= 0) return null;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: K.white, background: 'rgba(255,255,255,0.06)', border: `2px solid ${color}`, padding: '8px 18px', clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`, ...style }}>
      <div style={{ width: 12, height: 12, borderRadius: 6, background: color, boxShadow: `0 0 12px ${color}` }} />{children}
    </div>
  );
};

// ---------- world ----------
type Cam = { x: number; y: number; s: number; blur?: number; dim?: number };
const MapWorld: React.FC<{ map: any; lit: Record<string, number>; t: number; dim: number }> = ({ map, lit, t, dim }) => { const order = Object.keys(lit); return (
  <g>
    {map.states.map((s: any) => { const lc = K.lits[Math.max(0, order.indexOf(s.name)) % K.lits.length];
      const t0 = lit[s.name]; const on = t0 !== undefined && t >= t0; const pulse = on ? Math.max(0, 1 - (t - t0) / 0.6) : 0;
      return <path key={s.name} d={s.d} fill={on ? lc : K.land} fillOpacity={on ? 0.92 : 1} stroke={on ? K.litEdge : K.edge} strokeWidth={on ? 1.6 : 1.1} strokeLinejoin="round" style={{ filter: on ? `drop-shadow(0 0 ${6 + pulse * 18}px ${K.redGlow})` : undefined }} opacity={1 - dim * (on ? 0.2 : 0.55)} />;
    })}
    {map.states.filter((s: any) => lit[s.name] !== undefined && t >= lit[s.name]).map((s: any) => {
      const x = t - lit[s.name]; const r = 4 + x * 70; const o = clamp(1 - x / 0.9);
      return o > 0 ? <circle key={'r' + s.name} cx={s.c[0]} cy={s.c[1]} r={r} fill="none" stroke={K.red} strokeWidth={2} opacity={o} /> : null;
    })}
  </g>
); };

// ---------- floating UI ----------
const Window: React.FC<{ w: number; h: number; url: string; t: number; children?: React.ReactNode; glitch?: number }> = ({ w, h, url, children, glitch = 0 }) => (
  <div style={{ width: w, height: h, background: '#fbfcfe', borderRadius: 18, overflow: 'hidden', boxShadow: glitch ? `${glitch / 2}px 0 0 rgba(255,0,60,0.8), ${-glitch / 2}px 0 0 rgba(0,220,255,0.8), 0 60px 120px rgba(0,0,0,0.7)` : '0 60px 120px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08)', position: 'relative', transform: `translateX(${glitch}px) skewX(${glitch / 10}deg)` }}>
    <div style={{ height: 64, background: '#e9edf4', display: 'flex', alignItems: 'center', gap: 12, padding: '0 22px', borderBottom: '1px solid #d4dae6' }}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />)}
      <div style={{ flex: 1, marginLeft: 16, height: 38, borderRadius: 10, background: '#fff', border: '1px solid #d4dae6', fontFamily: MONO, fontSize: 22, lineHeight: '36px', paddingLeft: 16, color: '#6b7488' }}>{url}</div>
    </div>
    {children}
  </div>
);

type SP = { sc: Scene; t: number; tf: number; cue: (k: string) => number; map: any; tl: TL; focusXY?: [number, number] };

// ---------- beats (screen-space overlays; the world/camera is drawn by the root) ----------
const HookUI: React.FC<SP> = ({ sc, t, cue, focusXY = [540, 960] }) => {
  const v = sc.vis; const pull = eio(prog(t, 2.0, 1.3)); // the window rides the camera pull-back down onto the map
  const s = lerp(1, 0.05, pull), x = lerp(540, focusXY[0], pull), y = lerp(900, focusXY[1], pull); const gOn = Math.floor(t * 30) % 9 < 2; const glitch = gOn ? (rnd(Math.floor(t * 30)) - 0.5) * 40 : 0;
  const bannerP = eo(prog(t, -0.4, 0.35));
  return (
    <>
      {pull < 1 ? (
        <div style={{ position: 'absolute', left: x - 440 * s, top: y - 330 * s, width: 880, height: 660, transform: `scale(${s})`, transformOrigin: '0 0', opacity: 1 - prog(t, 3.0, 0.3) }}>
          <Window w={880} h={660} url={v.url || 'unemployment.state.gov/claims'} t={t} glitch={glitch}>
            <div style={{ padding: '46px 50px' }}>
              <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 40, color: '#1b2233', letterSpacing: -1 }}>Unemployment Insurance</div>
              <div style={{ fontFamily: SANS, fontSize: 26, color: '#6b7488', marginTop: 6 }}>File a claim · Check payment status</div>
              <div style={{ marginTop: 40, background: '#fde8e8', borderLeft: `10px solid ${K.red}`, padding: '28px 30px', clipPath: `inset(0 ${(1 - bannerP) * 100}% 0 0)` }}>
                <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 64, color: '#b3121c', letterSpacing: -2 }}>Service unavailable</div>
                <div style={{ fontFamily: SANS, fontSize: 28, color: '#5a1218', marginTop: 8 }}>This site is temporarily offline.</div>
              </div>
              {[86, 70, 78].map((w, k) => <div key={k} style={{ height: 22, marginTop: 26, width: `${w}%`, background: '#edf0f5', borderRadius: 6 }} />)}
            </div>
          </Window>
        </div>
      ) : null}
      <Lines t={t} t0={-0.6} lines={[v.big.replace('!', '')]} size={230} style={{ position: 'absolute', left: 60, top: 215, textShadow: Math.floor(t * 30) % 13 < 2 ? '8px 0 0 rgba(255,0,60,0.85), -8px 0 0 rgba(0,220,255,0.85)' : '0 20px 60px rgba(0,0,0,0.6)', transform: Math.floor(t * 30) % 13 < 2 ? 'translateX(6px)' : undefined }} />
      <div style={{ position: 'absolute', left: 66, top: 200, height: 10, width: 300, background: K.red }} />
      <Lines t={t} t0={cue('sub')} lines={[v.sub]} size={56} weight={600} color={K.mute} style={{ position: 'absolute', left: 66, top: 450 }} />
      {v.tagAt ? <div style={{ position: 'absolute', left: 66, top: 1290 }}><Chip t={t} t0={cue('tag')}>{v.tag}</Chip></div> : null}
    </>
  );
};

const CountUI: React.FC<SP> = ({ sc, t, cue }) => {
  const its = sc.vis.items;
  return (
    <div style={{ position: 'absolute', left: 66, right: 66, top: 210 }}>
      {its.map((it: any, i: number) => {
        const t0 = cue(`n${i}`); const p = eo(prog(t, t0, 0.8)); const val = Math.round(it.num * p); const show = t >= t0 - 0.3; /* rolls up from 0, never a wrong number */
        return show ? (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-end', gap: 26, marginTop: i ? 30 : 0, opacity: eo(prog(t, t0 - 0.3, 0.3)) }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: i ? 170 : 260, lineHeight: 0.9, color: i ? K.amber : K.red, letterSpacing: -8, minWidth: i ? 200 : 330, textShadow: `0 0 50px ${i ? 'rgba(255,176,32,0.35)' : K.redGlow}` }}>{val}</div>
            <div style={{ paddingBottom: 18 }}>
              <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: i ? 52 : 64, color: K.white, letterSpacing: -1.5 }}>{it.label}</div>
              <div style={{ fontFamily: MONO, fontSize: 28, color: K.mute, letterSpacing: 2, textTransform: 'uppercase' }}>{it.sub}</div>
            </div>
          </div>
        ) : null;
      })}
      {/* tally: one bar per state, the offline ones flip amber */}
      <div style={{ display: 'flex', gap: 8, marginTop: 40 }}>
        {Array.from({ length: its[0].num }).map((_, k) => { const a = prog(t, cue('n0') + k * 0.04, 0.2); const off = its[1] && k < its[1].num && t >= cue('n1') + k * 0.07;
          return <div key={k} style={{ flex: 1, height: 70 * a, alignSelf: 'flex-end', background: off ? K.amber : K.red, opacity: 0.9, borderRadius: 3 }} />; })}
      </div>
    </div>
  );
};

const MapUI: React.FC<SP> = ({ sc, t, cue, map }) => {
  const v = sc.vis;
  return (
    <>
      <div style={{ position: 'absolute', left: 66, top: 210 }}>
        <Chip t={t} t0={cue('title')}>LIVE OUTAGES</Chip>
        <Lines t={t} t0={cue('title') + 0.1} lines={v.title.split(' ').length > 3 ? [v.title.split(' ').slice(0, 2).join(' '), v.title.split(' ').slice(2).join(' ')] : [v.title]} size={96} style={{ marginTop: 20 }} />
      </div>
      <div style={{ position: 'absolute', left: 66, right: 66, top: 1236, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 40px' }}>
        {v.states.map(([n]: any, i: number) => { const t0 = cue(`s${i}`); const p = eo(prog(t, t0, 0.3)); return (
          <div key={n} style={{ fontFamily: MONO, fontSize: 32, color: K.white, opacity: p, display: 'flex', gap: 14, alignItems: 'center', transform: `translateX(${(1 - p) * -30}px)` }}>
            <span style={{ color: K.red }}>{String(i + 1).padStart(2, '0')}</span>{n.toUpperCase()}</div>); })}
      </div>
      {v.note ? <div style={{ position: 'absolute', left: 66, top: 1440, fontFamily: SANS, fontSize: 26, color: K.mute, opacity: eo(prog(t, cue('note'), 0.4)) }}>* {v.note}</div> : null}
    </>
  );
};

const FormUI: React.FC<SP> = ({ sc, t, cue }) => {
  const v = sc.vis; const enter = eio(prog(t, sc.start, 0.9)); const tilt = lerp(28, 6, enter) + Math.sin(t * 0.8) * 1.5;
  const fields = [
    { k: 'CLAIMANT', from: 'Name on file', to: 'DECEASED', flagAt: cue('t0') },
    { k: 'EMAIL', from: 'j.doe@mail.com', to: 'x7_q@anon.mail', flagAt: cue('t1') },
    { k: 'BANK ACCOUNT', from: '•••• •••• 4821', to: '•••• •••• 9017', flagAt: cue('t2') },
  ];
  const typed = (a: string, b: string, t0: number) => { // backspace a, type b
    const del = prog(t, t0 - 0.35, 0.35), typ = prog(t, t0, 0.45);
    if (t < t0 - 0.35) return a; if (t < t0) return a.slice(0, Math.round(a.length * (1 - del))); return b.slice(0, Math.round(b.length * typ));
  };
  return (
    <>
      <div style={{ position: 'absolute', left: 66, top: 210 }}>
        <Chip t={t} t0={cue('from')}>{v.from.label.toUpperCase()}</Chip>
      </div>
      <div style={{ position: 'absolute', left: 90, top: 380, width: 900, perspective: 1600 }}>
        <div style={{ transform: `rotateX(${tilt}deg) rotateZ(${lerp(-6, -1.5, enter)}deg) translateY(${(1 - enter) * 500}px)`, transformOrigin: '50% 100%', opacity: enter }}>
          <div style={{ background: '#fbfcfe', borderRadius: 20, padding: '44px 48px', boxShadow: '0 80px 140px rgba(0,0,0,0.75)' }}>
            <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 46, color: '#1b2233', letterSpacing: -1.5 }}>Unemployment claim</div>
            <div style={{ fontFamily: MONO, fontSize: 22, color: '#8a93a6', marginTop: 4 }}>FORM UI-1 · ILLUSTRATION</div>
            {fields.map((f, i) => { const flag = t >= f.flagAt + 0.45; const cur = Math.floor(t * 3) % 2 === 0 && t >= f.flagAt - 0.35 && t < f.flagAt + 0.6;
              return (
                <div key={f.k} style={{ marginTop: 34 }}>
                  <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: '#8a93a6' }}>{f.k}</div>
                  <div style={{ marginTop: 8, height: 84, borderRadius: 10, border: `3px solid ${flag ? K.red : '#d4dae6'}`, background: flag ? '#fff1f1' : '#fff', display: 'flex', alignItems: 'center', padding: '0 24px', fontFamily: MONO, fontSize: 38, color: flag ? '#b3121c' : '#1b2233', boxShadow: flag ? `0 0 0 6px rgba(255,52,52,0.15)` : undefined }}>
                    {typed(f.from, f.to, f.flagAt)}{cur ? <span style={{ width: 4, height: 44, background: '#1b2233', marginLeft: 4 }} /> : null}
                    {flag ? <span style={{ marginLeft: 'auto', fontFamily: SANS, fontWeight: 800, fontSize: 24, color: '#fff', background: K.red, padding: '6px 14px', borderRadius: 6 }}>{i === 0 ? 'FAKE CLAIM' : 'CHANGED'}</span> : null}
                  </div>
                </div>); })}
          </div>
        </div>
      </div>
      {(() => { // the attacker's pointer: glides to each field, clicks, then the field is rewritten
        const pts = fields.map((f, i) => ({ x: 760, y: 628 + i * 150, t: f.flagAt - 0.55 })); let x = 940, y = 1150;
        for (let i = 0; i < pts.length; i++) { const p = eio(prog(t, pts[i].t - 0.45, 0.45)); x = lerp(i ? pts[i - 1].x : 940, pts[i].x, p); y = lerp(i ? pts[i - 1].y : 1150, pts[i].y, p); if (t < pts[i].t) break; }
        const click = pts.map((pp) => prog(t, pp.t, 0.4)).find((c) => c > 0 && c < 1) || 0; const a = eo(prog(t, sc.start + 0.6, 0.3));
        return (
          <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0, opacity: a }}>
            {click > 0 ? <circle cx={x} cy={y} r={10 + click * 60} fill="none" stroke={K.red} strokeWidth={4} opacity={1 - click} /> : null}
            <g transform={`translate(${x} ${y}) scale(${click > 0 && click < 0.3 ? 0.85 : 1})`}>
              <path d="M0 0 L0 62 L16 47 L28 74 L40 69 L28 43 L50 43 Z" fill={K.red} stroke="#fff" strokeWidth={4} strokeLinejoin="round" style={{ filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.6))' }} />
            </g>
          </svg>); })()}
      <div style={{ position: 'absolute', left: 66, right: 66, top: 1215 }}>
        {v.to.map((it: any, i: number) => { const t0 = cue(`t${i}`) + 0.45; return t >= t0 ? <div key={i} style={{ fontFamily: SANS, fontWeight: 800, fontSize: 44, color: K.white, letterSpacing: -1, opacity: eo(prog(t, t0, 0.3)), marginTop: 6 }}><span style={{ color: K.red, fontFamily: MONO }}>→ </span>{it.label}</div> : null; })}
      </div>
    </>
  );
};

const ProbeUI: React.FC<SP> = ({ sc, t, cue }) => {
  const v = sc.vis; const ttl = v.title.replace('U.S. LABOR DEPT. INSPECTOR GENERAL', 'U.S. Department of Labor\nOffice of Inspector General').split('\n');
  return (
    <div style={{ position: 'absolute', left: 66, right: 66, top: 220 }}>
      <Lines t={t} t0={cue('title')} lines={ttl} size={60} weight={800} color={K.white} />
      <div style={{ marginTop: 26 }}><Chip t={t} t0={cue('stamp')} color={K.amber}>{v.stamp}</Chip></div>
      <Lines t={t} t0={cue('q')} lines={[v.q]} size={150} style={{ marginTop: 120 }} />
      <div style={{ marginTop: 20, fontFamily: MONO, fontWeight: 700, fontSize: 96, color: K.red, opacity: t >= cue('a') ? 1 : 0, textShadow: `0 0 40px ${K.redGlow}` }}>
        {scramble(v.a, t, cue('a'), 0.7)}<span style={{ opacity: Math.floor(t * 3) % 2 ? 1 : 0 }}>_</span>
      </div>
    </div>
  );
};

const OutroUI: React.FC<SP> = ({ sc, t, cue }) => {
  const v = sc.vis; const words = v.q.split(' '); const half = Math.ceil(words.length / 2);
  return (
    <>
      <Lines t={t} t0={cue('q')} lines={[words.slice(0, half).join(' '), words.slice(half).join(' ')]} size={128} accent={1} style={{ position: 'absolute', left: 66, top: 220 }} />
      <div style={{ position: 'absolute', left: 66, top: 1300, opacity: eo(prog(t, cue('cta'), 0.4)) }}>
        <div style={{ display: 'inline-block', fontFamily: SANS, fontWeight: 800, fontSize: 48, color: K.bg, background: K.white, padding: '16px 34px', borderRadius: 60, letterSpacing: -1 }}>{v.cta}</div>
      </div>
    </>
  );
};
const UIS: Record<string, React.FC<SP>> = { alarm: HookUI, bignum: CountUI, usmap: MapUI, flow: FormUI, probe: ProbeUI, outro: OutroUI };

// ---------- camera plan per beat type (world coords = the map JSON's 1080x1920 space) ----------
const camFor = (sc: Scene, map: any): { a: Cam; b: Cam } => {
  const C0 = { x: 540, y: 920 };
  const st = (n: string) => map?.states.find((s: any) => s.name === n)?.c || [C0.x, C0.y];
  switch (sc.vis.type) {
    case 'alarm': { const md = st(sc.vis.focus || 'Maryland'); return { a: { x: md[0], y: md[1], s: 6.2, dim: 0.9 }, b: { x: C0.x, y: C0.y + 40, s: 1.12, dim: 0.2 } }; }
    case 'bignum': return { a: { x: C0.x, y: C0.y - 120, s: 1.0, dim: 0.65 }, b: { x: C0.x, y: C0.y - 140, s: 1.05, dim: 0.65 } };
    case 'usmap': return { a: { x: C0.x + 20, y: C0.y + 40, s: 1.18, dim: 0.0 }, b: { x: C0.x + 60, y: C0.y + 40, s: 1.26, dim: 0.0 } };
    case 'flow': { const md = st('Maryland'); return { a: { x: md[0], y: md[1], s: 2.6, blur: 7, dim: 0.6 }, b: { x: md[0] - 20, y: md[1], s: 2.9, blur: 8, dim: 0.65 } }; }
    case 'probe': return { a: { x: C0.x, y: C0.y - 60, s: 1.4, blur: 4, dim: 0.75 }, b: { x: C0.x - 40, y: C0.y - 60, s: 1.5, blur: 4, dim: 0.75 } };
    case 'outro': return { a: { x: C0.x, y: C0.y - 120, s: 1.0, dim: 0.1 }, b: { x: C0.x, y: C0.y - 130, s: 1.04, dim: 0.1 } };
    default: return { a: { x: C0.x, y: C0.y, s: 1, dim: 0.3 }, b: { x: C0.x, y: C0.y, s: 1.03, dim: 0.3 } };
  }
};
const mixCam = (a: Cam, b: Cam, p: number): Cam => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), p)), blur: lerp(a.blur || 0, b.blur || 0, p), dim: lerp(a.dim || 0, b.dim || 0, p) });

const Captions: React.FC<{ sc: Scene; t: number }> = ({ sc, t }) => {
  const ws = sc.words; if (!ws.length) return null;
  let i = ws.findIndex((w) => t >= w.start && t < w.end); if (i < 0) { if (t < ws[0].start) return null; i = ws.length - 1; if (t > ws[i].end + 0.4) return null; }
  const chunks: number[][] = []; let cur: number[] = [];
  ws.forEach((w, k) => { cur.push(k); if (cur.length === 4 || /[.?!,:]$/.test(w.w)) { chunks.push(cur); cur = []; } }); if (cur.length) chunks.push(cur);
  const ch = chunks.find((c) => c.includes(i))!;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1478, textAlign: 'center' }}>
      {ch.map((k) => <span key={k} style={{ fontFamily: SANS, fontWeight: 800, fontSize: 58, letterSpacing: -1, color: k === i ? K.white : K.capDim, margin: '0 9px', display: 'inline-block', borderBottom: k === i ? `6px solid ${K.red}` : '6px solid transparent', paddingBottom: 2 }}>{ws[k].w.replace(/[,.:]$/, '')}</span>)}
    </div>
  );
};

export const CanvasNews: React.FC<{ timeline: TL; theme?: 'dark' | 'bright' }> = ({ timeline, theme }) => {
  Object.assign(K, (theme || (timeline as any).theme) === 'bright' ? BRIGHT : DARK);
  useFonts();
  const f = useCurrentFrame(); const t = f / 30;
  const map = useJSON(`map-${(timeline.scenes.find((s) => s.vis.type === 'usmap') || timeline.scenes[0]).id}.json`);
  const scs = timeline.scenes; const idx = Math.max(0, scs.findIndex((s) => t >= s.start && t < s.start + s.dur)); const sc = scs[idx >= 0 ? idx : scs.length - 1];
  const cue = (k: string) => { const c = timeline.cues[`${sc.id}.${k}`]; if (!c) throw new Error(`cue ${sc.id}.${k}`); return c.t; };
  // camera: ease from the previous beat's end cam into this beat, then drift within it; the hook holds tight then pulls back
  const { a, b } = camFor(sc, map); const local = prog(t, sc.start, sc.dur);
  let cam: Cam;
  if (sc.vis.type === 'alarm') cam = mixCam(a, b, eio(prog(t, 2.0, 1.3)));
  else { const prev = idx > 0 ? camFor(scs[idx - 1], map).b : a; cam = mixCam(mixCam(prev, a, eio(prog(t, sc.start - 0.15, 0.9))), b, local * 0.0); cam = mixCam(cam, b, Math.max(0, local - 0.15) * 0.8); }
  // lit states: named states light on their cue and stay lit for the rest of the film
  const lit: Record<string, number> = {};
  for (const s of scs) if (s.vis.type === 'usmap') s.vis.states.forEach(([n]: any, i: number) => { lit[n] = timeline.cues[`${s.id}.s${i}`].t; });
  const hookFocus = scs[0].vis.type === 'alarm' ? (scs[0].vis.focus || 'Maryland') : null; if (hookFocus && lit[hookFocus] === undefined) lit[hookFocus] = 3.0; else if (hookFocus) lit[hookFocus] = Math.min(lit[hookFocus], 3.0);
  const UI = UIS[sc.vis.type];
  const flash = (idx > 0 ? clamp(1 - (t - sc.start) / 0.07) * 0.25 : 0);
  const clip = sc.vis.clip;
  return (
    <AbsoluteFill style={{ background: K.bg, overflow: 'hidden' }}>
      {K.mesh ? <AbsoluteFill style={{ background: K.mesh }} /> : null}
      {/* world */}
      <AbsoluteFill style={{ filter: cam.blur ? `blur(${cam.blur}px)` : undefined }}>
        <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
          <defs>
            <pattern id="g" width={40} height={40} patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke={K.grid} strokeWidth={1} /></pattern>
          </defs>
          <g transform={`translate(540 960) scale(${cam.s}) translate(${-cam.x} ${-cam.y})`}>
            <rect x={-2000} y={-2000} width={5080} height={5920} fill="url(#g)" />
            {map ? <MapWorld map={map} lit={lit} t={t} dim={cam.dim || 0} /> : null}
            {map ? <Strikes map={map} lit={lit} t={t} /> : null}
          </g>
        </svg>
      </AbsoluteFill>
      {clip ? (
        <Sequence from={Math.round(sc.start * 30)} durationInFrames={Math.ceil(sc.dur * 30)} layout="none">
          <AbsoluteFill style={{ opacity: K.mesh ? 0.14 : 0.22, mixBlendMode: K.mesh ? 'multiply' : 'screen' }}><OffthreadVideo src={staticFile(clip.file)} muted style={{ width: 1080, height: 1920, objectFit: 'cover', filter: 'grayscale(1) contrast(1.4)' }} /></AbsoluteFill>
        </Sequence>
      ) : null}
      <Binary t={t} />
      <Scan t={t} />
      {sc.vis.type === 'probe' && map ? (() => { const lx = 540 + Math.sin(t * 0.9) * 250, ly = 1150 + Math.cos(t * 0.7) * 50, R = 190; const z = cam.s * 2.4;
        const wx = (lx - 540) / cam.s + cam.x, wy = (ly - 960) / cam.s + cam.y; const a = eo(prog(t, sc.start + 0.3, 0.5));
        return (
          <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0, opacity: a }}>
            <defs><clipPath id="lens"><circle cx={lx} cy={ly} r={R} /></clipPath></defs>
            <g clipPath="url(#lens)"><rect x={0} y={0} width={1080} height={1920} fill={K.bg} />
              <g transform={`translate(${lx} ${ly}) scale(${z}) translate(${-wx} ${-wy})`}><MapWorld map={map} lit={lit} t={t} dim={0} /><Strikes map={map} lit={lit} t={t} /></g></g>
            <circle cx={lx} cy={ly} r={R} fill="none" stroke={K.white} strokeWidth={10} />
            <circle cx={lx} cy={ly} r={R + 12} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={3} />
            <line x1={lx + R * 0.72} y1={ly + R * 0.72} x2={lx + R * 1.25} y2={ly + R * 1.25} stroke={K.white} strokeWidth={30} strokeLinecap="round" />
          </svg>); })() : null}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 70% at 50% 50%, rgba(0,0,0,0) 40%, ' + K.vig + ' 100%)' }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(${K.fade},0.85) 0%, rgba(${K.fade},0) 22%, rgba(${K.fade},0) 62%, rgba(${K.fade},0.92) 82%)` }} />
      {UI ? <UI sc={sc} t={t} tf={t} cue={cue} map={map} tl={timeline} focusXY={(() => { const fc = map?.states.find((s: any) => s.name === (sc.vis.focus || 'Maryland'))?.c; const e = camFor(sc, map).b; return fc ? [(fc[0] - e.x) * e.s + 540, (fc[1] - e.y) * e.s + 960] as [number, number] : undefined; })()} /> : null}
      {/* masthead */}
      <div style={{ position: 'absolute', left: 66, right: 66, top: 90, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 14, height: 14, borderRadius: 7, background: K.red, boxShadow: `0 0 12px ${K.red}`, opacity: Math.floor(t * 2) % 2 ? 1 : 0.4 }} />
        <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 30, letterSpacing: 1, color: K.white }}>NEWS HAPPENING NOW</div>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.2)' }} />
        <div style={{ fontFamily: MONO, fontSize: 24, color: K.mute }}>{(timeline.region ? timeline.region + ' · ' : '') + (timeline.date || '')}</div>
      </div>
      {sc.src ? <div style={{ position: 'absolute', left: 66, right: 66, top: 140, fontFamily: MONO, fontSize: 19, color: 'rgba(139,150,173,0.85)', letterSpacing: 1 }}>SOURCE · {sc.src.toUpperCase()}{clip ? ` · ${clip.credit.toUpperCase()}` : ''}</div> : null}
      <Captions sc={sc} t={t} />
      <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.8, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};

export const CanvasBright: React.FC<{ timeline: TL }> = ({ timeline }) => <CanvasNews timeline={timeline} theme="bright" />;
