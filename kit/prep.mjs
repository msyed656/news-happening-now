// Map scenes: country outlines (Natural Earth 50m, public domain) projected to SVG paths, so the template draws them
// with no network. usage: node kit/prep.mjs <storyDir>   (edits spec.json vis.map in place)
import fs from 'node:fs'; import path from 'node:path';
import { geoMercator, geoPath, geoCentroid, geoBounds, geoArea } from 'd3-geo';
// frame a country on its largest piece of land: Alaska's islands cross the date line and blew the US map up to the whole world
const mainland = (f) => ({ type: 'Polygon', coordinates: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).slice().sort((a, b) => geoArea({ type: 'Polygon', coordinates: b }) - geoArea({ type: 'Polygon', coordinates: a }))[0] });
const D = path.resolve(process.argv[2]); const spec = JSON.parse(fs.readFileSync(`${D}/spec.json`, 'utf8'));
const world = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'geo', 'ne_50m_admin_0_countries.geojson'), 'utf8'));
const key = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const ALIAS = { us: 'United States of America', usa: 'United States of America', unitedstates: 'United States of America', uk: 'United Kingdom', britain: 'United Kingdom', russia: 'Russia', southkorea: 'South Korea', northkorea: 'North Korea', drc: 'Dem. Rep. Congo', congo: 'Congo', ivorycoast: "Côte d'Ivoire", czechia: 'Czechia', uae: 'United Arab Emirates', gaza: 'Palestine', westbank: 'Palestine' };
const find = (n) => { const k = key(ALIAS[key(n)] || n); return world.features.find((f) => [f.properties.NAME, f.properties.ADMIN, f.properties.NAME_LONG, f.properties.NAME_EN, f.properties.SOVEREIGNT].some((x) => key(x) === k)); };
const long = spec.format === 'long'; const w = long ? 1600 : 1000, h = long ? 820 : 1000;
for (const sc of spec.scenes) {
  const v = sc.vis || {}; if (v.type !== 'map') continue;
  const hits = (v.places || []).map((p) => ({ p, f: find(p.name) })).filter((x) => x.f);
  if (!hits.length) { console.log(`map ${sc.id}: no country matched, scene becomes a headline`); sc.vis = { type: 'headline', big: v.title || sc.id, photo: v.photo }; continue; }
  // frame: the highlighted countries, padded so neighbours give context (min span ~25 degrees)
  let [[x0, y0], [x1, y1]] = [[180, 90], [-180, -90]];
  for (const { f } of hits) { const [[a, b], [c, d]] = geoBounds(mainland(f)); if (c < a) { x0 = -180; x1 = 180; } else { x0 = Math.min(x0, a); x1 = Math.max(x1, c); } y0 = Math.min(y0, b); y1 = Math.max(y1, d); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const span = Math.max(25, (x1 - x0) * 1.5, (y1 - y0) * 1.5);
  const box = { type: 'Feature', geometry: { type: 'MultiPoint', coordinates: [[cx - span / 2, Math.max(-80, cy - span / 2.4)], [cx + span / 2, Math.min(80, cy + span / 2.4)]] } };
  const proj = geoMercator().fitSize([w, h], box); const gp0 = geoPath(proj);
  const gp = (f) => { const d = gp0(f); return d && d.replace(/-?\d+\.\d+/g, (n) => (+n).toFixed(1)); }; // round to keep the file small
  const inView = (f) => { const [[a, b], [c, d]] = geoBounds(f); return !(c < cx - span || a > cx + span || d < cy - span || b > cy + span); };
  v.map = { w, h, base: world.features.filter(inView).map((f) => gp(f)).filter(Boolean), hi: hits.map(({ p, f }) => ({ d: gp(f), c: proj(geoCentroid(mainland(f))).map((n) => Math.round(n)), label: p.label || p.name, at: p.at })) };
  console.log(`map ${sc.id}: ${hits.length} highlighted, ${v.map.base.length} outlines`);
}
fs.writeFileSync(`${D}/spec.json`, JSON.stringify(spec, null, 1));
