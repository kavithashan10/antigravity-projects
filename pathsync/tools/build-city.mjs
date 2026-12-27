// Turns a raw OpenStreetMap extract of central Tiruchirappalli into the compact city file the app uses.
// Usage: node tools/build-city.mjs <osm.json>      (query is in README.md)
// Output: data/city.json = drivable road graph + street names + packed building outlines.
import { readFileSync, writeFileSync } from 'node:fs';

const osm = JSON.parse(readFileSync(process.argv[2]));
const BOX = { s: 10.7965, n: 10.8345, w: 78.6725, e: 78.7185 };
const LAT0 = (BOX.s + BOX.n) / 2, LON0 = (BOX.w + BOX.e) / 2;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 110600;
const X = (lon) => (lon - LON0) * KX, Y = (lat) => (lat - LAT0) * KY; // metres, x east, y north
const inBox = (p) => p.lat > BOX.s && p.lat < BOX.n && p.lon > BOX.w && p.lon < BOX.e;
const r1 = (v) => Math.round(v * 10) / 10;
const MAIN = /^(trunk|primary|secondary|tertiary)(_link)?$/;
const RANK = { trunk: 4, primary: 4, secondary: 3, tertiary: 2 };

// ---------- 1. raw directed graph of main roads, clipped to the box ----------
const pos = new Map(), adj = new Map(); // adj: node -> Map(node -> edge)
const addEdge = (a, b, e) => { if (!adj.has(a)) adj.set(a, new Map()); if (!adj.has(b)) adj.set(b, new Map()); adj.get(a).set(b, e); };
for (const w of osm.elements) {
  const t = w.tags || {};
  if (w.type !== 'way' || !MAIN.test(t.highway || '')) continue;
  const cls = t.highway.replace('_link', ''), rank = RANK[cls];
  const one = t.oneway === 'yes' || t.junction === 'roundabout' || t.oneway === '1';
  const name = clean(t['name:en'] || t.name || '');
  for (let i = 1; i < w.nodes.length; i++) {
    const a = w.nodes[i - 1], b = w.nodes[i], pa = w.geometry[i - 1], pb = w.geometry[i];
    if (!inBox(pa) || !inBox(pb)) continue;
    pos.set(a, [X(pa.lon), Y(pa.lat)]); pos.set(b, [X(pb.lon), Y(pb.lat)]);
    const e = { rank, name, one, bridge: !!t.bridge };
    if (t.oneway !== '-1') addEdge(a, b, e);
    if (!one || t.oneway === '-1') addEdge(b, a, e);
  }
}
function clean(n) {
  return n.replace(/\s*\(Old NH\s*\w+\)/i, '').replace(/\b(road|street|salai|main|bypass|nagar)\b/gi, (m) => m[0].toUpperCase() + m.slice(1).toLowerCase())
    .replace(/Main Rd$/, 'Main Road').replace(/^(Chennai - Trichy - Dindigul|Nagapattinam - Gudalur - Mysore|Trichy - Pudukkottai.*|Trichy - Madurai.*) Road$/, (m) => ({ C: 'Chennai Road', N: 'Karur Road', T: /Madurai/.test(m) ? 'Madurai Road' : 'Pudukkottai Road' })[m[0]]).trim();
}
const nbrs = (n) => { const s = new Set(adj.get(n)?.keys()); for (const [m, es] of adj) if (es.has(n)) s.add(m); return s; };
const und = new Map(); for (const [a, es] of adj) for (const b of es.keys()) { (und.get(a) || und.set(a, new Set()).get(a)).add(b); (und.get(b) || und.set(b, new Set()).get(b)).add(a); }

// ---------- 2. group junction nodes that are really one junction (dual carriageways, slip roads) ----------
const key = [...und.keys()].filter((n) => und.get(n).size !== 2);
const parent = new Map(key.map((n) => [n, n]));
const find = (n) => { while (parent.get(n) !== n) n = parent.get(n); return n; };
const JOIN = 34;
for (let i = 0; i < key.length; i++) for (let j = i + 1; j < key.length; j++) {
  const a = pos.get(key[i]), b = pos.get(key[j]);
  if (und.get(key[i]).size < 3 || und.get(key[j]).size < 3) continue;
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < JOIN) parent.set(find(key[i]), find(key[j]));
}
const groups = new Map(); for (const n of key) { const r = find(n); (groups.get(r) || groups.set(r, []).get(r)).push(n); }
let nodes = [...groups.values()].map((g) => ({ raw: new Set(g), x: avg(g, 0), y: avg(g, 1) }));
function avg(g, k) { return g.reduce((s, n) => s + pos.get(n)[k], 0) / g.length; }
const nodeOf = new Map(); nodes.forEach((n, i) => n.raw.forEach((r) => nodeOf.set(r, i)));

// ---------- 3. walk between junctions to make links ----------
let links = [];
for (const [i, n] of nodes.entries()) for (const r of n.raw) for (const [first, e0] of adj.get(r) || []) {
  let prev = r, cur = first, pts = [pos.get(r), pos.get(first)], rank = e0.rank, names = {}, bridge = 0, guard = 0;
  const tally = (e, a, b) => { const d = Math.hypot(pos.get(a)[0] - pos.get(b)[0], pos.get(a)[1] - pos.get(b)[1]); if (e.name) names[e.name] = (names[e.name] || 0) + d; if (e.bridge) bridge += d; };
  tally(e0, r, first);
  while (!nodeOf.has(cur) && guard++ < 500) {
    const opts = [...(adj.get(cur) || [])].filter(([m]) => m !== prev);
    if (!opts.length) { cur = null; break; }
    const [nx, e] = opts[0]; tally(e, cur, nx); prev = cur; cur = nx; pts.push(pos.get(nx));
  }
  if (cur == null || guard > 499) continue;
  const j = nodeOf.get(cur); if (j === i) continue;
  pts = [[n.x, n.y], ...pts.slice(1, -1), [nodes[j].x, nodes[j].y]];
  let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  links.push({ a: i, b: j, rank, len, pts, name: Object.entries(names).sort((x, y) => y[1] - x[1])[0]?.[0] || '', one: e0.one, bridge: bridge > 30 });
}
// one link per direction between the same two junctions unless they are genuinely different roads
links = links.filter((l, i) => !links.some((m, k) => k < i && m.a === l.a && m.b === l.b && Math.abs(m.len - l.len) < 60));

// ---------- 4. keep the part where you can drive from anywhere to anywhere ----------
const reach = (s, f, t) => { const seen = new Set([s]), q = [s]; while (q.length) { const u = q.pop(); for (const l of links) if (l[f] === u && !seen.has(l[t])) { seen.add(l[t]); q.push(l[t]); } } return seen; };
let best = new Set(); for (let i = 0; i < nodes.length; i += 3) { if (best.has(i)) continue; const A = reach(i, 'a', 'b'), B = reach(i, 'b', 'a'); const C = new Set([...A].filter((v) => B.has(v))); if (C.size > best.size) best = C; }
links = links.filter((l) => best.has(l.a) && best.has(l.b));
// merge pass-through junctions that no longer join anything
for (let changed = true; changed;) {
  changed = false;
  for (let n = 0; n < nodes.length; n++) {
    const inn = links.filter((l) => l.b === n), out = links.filter((l) => l.a === n);
    const around = new Set([...inn.map((l) => l.a), ...out.map((l) => l.b)]);
    if (around.size !== 2 || inn.length > 2 || out.length > 2) continue;
    const made = [];
    for (const p of inn) for (const q of out) if (q.b !== p.a) made.push({ a: p.a, b: q.b, rank: Math.max(p.rank, q.rank), len: p.len + q.len, pts: [...p.pts, ...q.pts.slice(1)], name: p.len > q.len ? p.name || q.name : q.name || p.name, one: p.one, bridge: p.bridge || q.bridge });
    if (!made.length || made.some((m) => m.a === m.b || links.some((l) => l.a === m.a && l.b === m.b))) continue;
    links = links.filter((l) => l.a !== n && l.b !== n).concat(made); changed = true;
  }
}
const used = [...new Set(links.flatMap((l) => [l.a, l.b]))], remap = new Map(used.map((u, i) => [u, i]));
nodes = used.map((u) => nodes[u]);
links = links.map((l) => ({ ...l, a: remap.get(l.a), b: remap.get(l.b) }));

// ---------- 5. junction names and controls ----------
const twoNames = (i) => { const c = {}; for (const l of links) if ((l.a === i || l.b === i) && l.name) c[l.name] = Math.max(c[l.name] || 0, l.rank); return Object.entries(c).sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 2); };
const outNodes = nodes.map((n, i) => {
  const inn = links.filter((l) => l.b === i), major = inn.filter((l) => l.rank >= 3).length;
  return { x: r1(n.x), y: r1(n.y), names: twoNames(i), signal: inn.length >= 3 && major >= 2 };
});

// ---------- 6. side streets (drawn only) and buildings ----------
const simplify = (p, tol) => { if (p.length < 3) return p; let m = 0, k = 0; const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; k = i; } } return m > tol ? [...simplify(p.slice(0, k + 1), tol).slice(0, -1), ...simplify(p.slice(k), tol)] : [a, b]; };
const side = [], water = [], rail = [], parks = [];
const places = [];
for (const e of osm.elements) {
  const t = e.tags || {}, g = e.geometry;
  if (!g) continue;
  const line = () => simplify(g.filter(Boolean).map((p) => [X(p.lon), Y(p.lat)]), 1.5).flatMap((p) => [Math.round(p[0]), Math.round(p[1])]);
  if (/residential|unclassified/.test(t.highway || '') && g.some(inBox)) side.push(line());
  if (t.railway === 'rail' && g.some(inBox) && !t.service) rail.push(line());
  if (t.waterway && g.some(inBox)) water.push(line());
  if (t.leisure === 'park' && g.length > 3 && g.some(inBox)) parks.push(g.flatMap((p) => [Math.round(X(p.lon)), Math.round(Y(p.lat))]));
}
// buildings: int16 stream [height dm, pointCount, x0,y0, dx,dy...] in decimetres offset from box centre / 2
const bs = []; let nb = 0;
for (const e of osm.elements) {
  if (!e.tags?.building || !e.geometry || !inBox(e.geometry[0])) continue;
  let p = e.geometry.map((q) => [X(q.lon), Y(q.lat)]);
  if (p.length < 4) continue; p = p.slice(0, -1);
  let area = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; area += p[i][0] * q[1] - q[0] * p[i][1]; }
  if (area < 0) p.reverse(); area = Math.abs(area / 2);
  if (area < 45) continue;
  { let k = 1, m = 0; p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > m) { m = d; k = i; } }); p = [...simplify(p.slice(0, k + 1), 0.8).slice(0, -1), ...simplify([...p.slice(k), p[0]], 0.8).slice(0, -1)]; } if (p.length < 3) continue;
  const lv = +e.tags['building:levels'] || 0, hsh = (e.id * 2654435761 >>> 0) / 2 ** 32;
  const h = lv ? lv * 3.3 : area > 900 ? 9 + hsh * 8 : 4 + hsh * hsh * 9; // OSM rarely gives heights here, so most are estimated
  bs.push(Math.round(h * 10), p.length, ...p.flatMap((q) => [Math.round(q[0] * 5), Math.round(q[1] * 5)])); nb++;
}
const b64 = Buffer.from(new Int16Array(bs).buffer).toString('base64');
const city = {
  attribution: '© OpenStreetMap contributors (ODbL)', origin: [LAT0, LON0],
  size: [X(BOX.e) * 2, Y(BOX.n) * 2].map(Math.round),
  nodes: outNodes,
  links: links.map((l) => ({ a: l.a, b: l.b, rank: l.rank, len: r1(l.len), name: l.name, one: l.one, bridge: l.bridge, pts: simplify(l.pts, 0.6).flatMap((p) => [r1(p[0]), r1(p[1])]) })),
  side, rail, water, parks, buildings: b64, buildingCount: nb,
};
writeFileSync(new URL('../data/city.json', import.meta.url), JSON.stringify(city));
console.log({ nodes: outNodes.length, signals: outNodes.filter((n) => n.signal).length, links: links.length, km: links.reduce((s, l) => s + l.len, 0) / 1000, buildings: nb, side: side.length, rail: rail.length, water: water.length, kb: JSON.stringify(city).length / 1024 | 0, bk: b64.length / 1024 | 0 });
