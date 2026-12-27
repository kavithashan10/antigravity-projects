// Static road network: links (one per driving direction), junctions, signal phases and route search.
export const LANES = { 4: 2, 3: 2, 2: 1 };
export const VMAX = { 4: 13.9, 3: 11.1, 2: 8.9 }; // m/s = 50, 40, 32 km/h

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Junctions people know by a place name (from OpenStreetMap bus stops, suburbs and landmarks)
export const PLACES = { 91: 'Palpannai', 41: 'Chathiram Bus Stand', 48: 'Marakkadai', 30: 'Marakkadai East', 44: 'Singarathoppu', 42: 'Teppakulam', 51: 'Thennur', 53: 'Puthur', 50: 'Palakkarai', 80: 'Melapudur', 81: 'Head Post Office', 9: 'Woraiyur', 69: 'Devadhanam', 59: 'Sangiliyandapuram', 20: 'Central Bus Stand', 18: 'Cantonment', 73: 'Government Hospital', 27: 'Government Hospital Gate', 38: 'Rockfort', 26: 'Thennur High Road', 52: 'Puthur East', 89: 'Bypass South' };
const label = ([a, b]) => !a ? 'Local junction' : !b || a.includes(b.split(' ')[0]) ? `${a} junction` : `${a} and ${b}`;
const tidy = (n) => n.replace(/Bolevard/g, 'Boulevard').replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/ Main Road Flyover| Flyover/, ' Flyover').trim();
export class City {
  constructor(json) {
    this.json = json;
    this.nodes = json.nodes.map((n, i) => ({ ...n, i, in: [], out: [], name: PLACES[i] || label(n.names.map(tidy)) }));
    this.links = json.links.map((l, i) => {
      const pts = []; for (let k = 0; k < l.pts.length; k += 2) pts.push([l.pts[k], l.pts[k + 1]]);
      const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      return { i, a: l.a, b: l.b, rank: l.rank, name: tidy(l.name || 'Local road'), one: l.one, bridge: l.bridge, pts, cum, len: cum[cum.length - 1], lanes: LANES[l.rank], vmax: VMAX[l.rank], rev: -1 };
    });
    for (const l of this.links) {
      this.nodes[l.a].out.push(l.i); this.nodes[l.b].in.push(l.i);
      const r = this.links.find((m) => m.a === l.b && m.b === l.a); if (r) l.rev = r.i;
    }
    for (const n of this.nodes) if (n.signal) n.phases = this.phasesFor(n);
  }
  heading(l, atEnd) { const p = l.pts, k = atEnd ? p.length - 2 : 0; return Math.atan2(p[k + 1][1] - p[k][1], p[k + 1][0] - p[k][0]); }
  // Opposite approaches share a green phase; every other approach gets its own.
  phasesFor(n) {
    const left = [...n.in].sort((a, b) => this.links[b].rank - this.links[a].rank), out = [];
    while (left.length) {
      const a = left.shift(), ha = this.heading(this.links[a], true);
      const k = left.findIndex((b) => Math.abs(Math.abs(angle(ha - this.heading(this.links[b], true))) - Math.PI) < 0.75);
      const group = k >= 0 ? [a, left.splice(k, 1)[0]] : [a];
      out.push({ links: group, green: 12 + 4 * Math.max(...group.map((g) => this.links[g].rank)) });
    }
    return out;
  }
  at(l, s, out = {}) { // position and heading at distance s along link l
    const { pts, cum } = l; let k = 1; while (k < cum.length - 1 && cum[k] < s) k++;
    const f = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1), p = pts[k - 1], q = pts[k];
    out.x = p[0] + (q[0] - p[0]) * f; out.y = p[1] + (q[1] - p[1]) * f; out.h = Math.atan2(q[1] - p[1], q[0] - p[0]); return out;
  }
  // Dijkstra over links. cost(link) returns seconds. Returns a list of link ids.
  route(from, to, cost) {
    const dist = new Float64Array(this.nodes.length).fill(Infinity), via = new Int32Array(this.nodes.length).fill(-1), done = new Uint8Array(this.nodes.length);
    dist[from] = 0;
    for (;;) {
      let u = -1, b = Infinity; for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < b) { b = dist[i]; u = i; }
      if (u < 0 || u === to) break; done[u] = 1;
      for (const li of this.nodes[u].out) {
        const l = this.links[li];
        if (via[u] >= 0 && this.links[via[u]].rev === li) continue; // no U-turns mid-route
        const d = b + cost(l); if (d < dist[l.b]) { dist[l.b] = d; via[l.b] = li; }
      }
    }
    if (!isFinite(dist[to])) return null;
    const path = []; for (let n = to; n !== from;) { path.unshift(via[n]); n = this.links[via[n]].a; }
    return Object.assign(path, { cost: dist[to] });
  }
}
export const angle = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
