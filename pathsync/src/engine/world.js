// Vehicle-by-vehicle traffic: car following (Intelligent Driver Model), queues, signals, sirens and alerts.
import { rng } from './city.js';

// Vehicles per lane-km. Calibrated so the settled city-wide speed on main roads is about 30, 24 and 17 km/h;
// published reporting puts Tiruchirappalli's peak-hour speeds at 11 to 20 km/h. See test/calib.mjs.
export const TRAFFIC = { light: 11, normal: 19, heavy: 30 };
const KINDS = [ // Indian mixed traffic: share, length, max acceleration
  ['bike', 0.42, 2.1, 2.2], ['auto', 0.17, 3, 1.3], ['car', 0.33, 4.3, 1.6], ['bus', 0.05, 10.5, 0.9], ['truck', 0.03, 8, 0.8],
];
const YELLOW = 3, ALLRED = 2, MIN_GREEN = 6;
export const SWITCH_TIME = YELLOW + ALLRED;

export class World {
  constructor(city, { seed = 1, traffic = 'normal', v2x = 0.35 } = {}) {
    this.city = city; this.t = 0; this.cars = []; this.blocks = new Map(); this.v2x = v2x; this.seed = seed; this.waiting = 0; // vehicle-seconds spent stopped
    this.lanes = city.links.map((l) => Array.from({ length: l.lanes }, () => []));
    this.flow = city.links.map(() => 0); // smoothed arrivals per second
    const R = (this.R = rng(seed));
    this.sig = city.nodes.map((n) => n.signal ? { phase: Math.floor(R() * n.phases.length), state: 'G', t: R() * 20, want: -1, hold: 0, dead: false } : null);
    this.node = city.nodes.map(() => ({ last: -1, lastT: -9, holdFor: -1, holdUntil: 0, comply: 0 }));
    const density = TRAFFIC[traffic] ?? traffic;
    for (const l of city.links) for (let k = 0; k < l.lanes; k++) {
      const n = Math.round((l.len / 1000) * density * (l.rank === 2 ? 0.75 : 1) * (0.7 + 0.6 * R()));
      for (let j = 0; j < n; j++) this.add(l.i, k, ((j + R() * 0.7) / n) * (l.len - 6) + 3);
    }
  }
  add(link, lane, s) {
    const R = this.R; let r = R(), kind = KINDS[0]; for (const k of KINDS) { if (r < k[1]) { kind = k; break; } r -= k[1]; }
    const c = { id: this.cars.length, kind: kind[0], len: kind[2], a: kind[3], link, lane, s, v: 6, conn: R(), react: 2 + R() * 6, squeeze: R(), comply: R(), want: 0.85 + R() * 0.3, aside: 0, pull: 0, noticed: 0, alert: 0, stuck: 0, wait: 0, next: -1, salt: (R() * 1e9) | 0, hops: 0 };
    const arr = this.lanes[link][lane]; let i = arr.length; while (i > 0 && arr[i - 1].s < s) i--;
    if (i > 0 && arr[i - 1].s - arr[i - 1].len - s < 1 || i < arr.length && s - c.len - arr[i].s < 1) return null;
    arr.splice(i, 0, c); this.cars.push(c); return c;
  }
  fork() { // an exact, independent copy: same vehicles, same queues, same signal timing
    const w = Object.create(World.prototype), copy = new Map(this.cars.map((c) => [c, { ...c }]));
    return Object.assign(w, { city: this.city, t: this.t, waiting: 0, v2x: this.v2x, seed: this.seed, R: rng(this.seed + 7 + Math.round(this.t)), cars: this.cars.map((c) => copy.get(c)), lanes: this.lanes.map((l) => l.map((a) => a.map((c) => copy.get(c)))), blocks: new Map([...this.blocks].map(([k, v]) => [k, { ...v }])), flow: [...this.flow], sig: this.sig.map((x) => x && { ...x }), node: this.node.map((x) => ({ ...x })) });
  }
  connected(c) { return c.conn < this.v2x; }
  pick(c) { // next link for background traffic: prefers bigger roads, avoids U-turns and blocked roads
    const links = this.city.links, l = links[c.link], outs = this.city.nodes[l.b].out; let total = 0;
    const weigh = (o) => (o === l.rev ? 0.0001 : this.blocks.has(o) ? 0.0002 : links[o].rank * links[o].rank); for (const o of outs) total += weigh(o);
    let h = Math.imul(c.salt ^ Math.imul(c.hops + 1, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 15; let r = ((h >>> 0) / 4294967296) * total;
    for (const o of outs) if ((r -= weigh(o)) <= 0) return o; return outs[outs.length - 1];
  }
  green(li) { // may traffic on this approach go?
    const n = this.city.links[li].b, s = this.sig[n]; if (!s || s.dead) return null;
    return s.state === 'G' && this.city.nodes[n].phases[s.phase].links.includes(li);
  }
  requestGreen(li, until) { const n = this.city.links[li].b, s = this.sig[n]; if (!s || s.dead) return false; s.want = this.city.nodes[n].phases.findIndex((p) => p.links.includes(li)); s.hold = until; return true; }
  stepSignals(dt) {
    for (const n of this.city.nodes) {
      const s = this.sig[n.i]; if (!s || s.dead) continue; s.t += dt;
      if (s.want >= 0 && this.t > s.hold) s.want = -1;
      if (s.state === 'G') {
        if (s.want === s.phase) continue;
        if (s.want >= 0 ? s.t >= MIN_GREEN : s.t >= n.phases[s.phase].green) { s.state = 'Y'; s.t = 0; }
      } else if (s.state === 'Y' && s.t >= YELLOW) { s.state = 'R'; s.t = 0; } else if (s.state === 'R' && s.t >= ALLRED) { s.phase = s.want >= 0 ? s.want : (s.phase + 1) % n.phases.length; s.state = 'G'; s.t = 0; }
    }
  }
  mayEnter(c, l, next) {
    const g = this.green(l.i), st = this.node[l.b], now = this.t;
    if (g === false) return false;
    if (st.holdFor >= 0 && st.holdFor !== l.i && now < st.holdUntil && c.comply < st.comply) return false;
    if (g === null && this.city.nodes[l.b].in.length > 2) { const gap = this.sig[l.b]?.dead ? 2.6 : 1.3; if (st.last !== l.i && now - st.lastT < gap) return false; }
    return this.laneFor(next, c.len) >= 0;
  }
  laneFor(li, len) { let best = -1, room = len + 2; const ls = this.lanes[li]; for (let k = 0; k < ls.length; k++) { const a = ls[k], t = a[a.length - 1], r = t ? t.s - t.len : 999; if (r > room) { room = r; best = k; } } return best; }
  step(dt) {
    this.t += dt; this.stepSignals(dt);
    for (const l of this.city.links) {
      const block = this.blocks.get(l.i);
      for (const arr of this.lanes[l.i]) {
        for (let i = 0; i < arr.length; i++) {
          const c = arr[i], lead = arr[i - 1];
          let gap = lead ? lead.s - lead.len - c.s : 1e3, lv = lead ? lead.v : c.v;
          if (block && c.s < block.s && block.s - c.s < gap) { gap = block.s - c.s; lv = 0; }
          if (!lead) {
            const toEnd = l.len - c.s;
            if (toEnd < 60) {
              if (c.next < 0 || this.blocks.has(c.next)) c.next = this.pick(c);
              if (c.wait > 35 && this.green(l.i) !== false && this.laneFor(c.next, c.len) < 0) { // exit is full: take another one, as drivers do
                c.wait = 15; c.hops += 13; const free = this.city.nodes[l.b].out.filter((o) => this.laneFor(o, c.len) >= 0 && !this.blocks.has(o)); if (free.length) c.next = free.find((o) => o !== l.rev) ?? free[0];
              }
              if (!this.mayEnter(c, l, c.next)) { if (toEnd < gap) { gap = toEnd; lv = 0; } }
            }
          }
          let v0 = l.vmax * c.want; if (c.aside > 0.2) v0 = c.alert ? v0 * 0.8 : Math.min(v0, 3.5); // startled drivers brake; forewarned ones move over and keep going
          const s0 = c.alert && c.v < 3 ? 2 : 1.4, sStar = s0 + Math.max(0, c.v * 1.0 + (c.v * (c.v - lv)) / (2 * Math.sqrt(c.a * 2.4)));
          const vr = (c.v / v0) * (c.v / v0), gr = sStar / Math.max(gap, 0.3);
          let acc = c.a * (1 - vr * vr - gr * gr);
          acc = Math.max(-7, acc); c.v = Math.max(0, c.v + acc * dt); let ds = c.v * dt; if (ds > gap - 0.4) { ds = Math.max(0, gap - 0.4); c.v = Math.min(c.v, ds / dt); } c.s += ds; c.front = gap;
          if (c.v < 0.4) { c.wait += dt; this.waiting += dt; } else c.wait = 0;
          c.aside += Math.max(-dt / 2.5, Math.min(dt / 1.6, (c.pull ? 1 : 0) - c.aside)); if (c.aside < 0) c.aside = 0;
        }
        // hand the front vehicle to the next link
        const f = arr[0];
        if (f && f.s >= l.len - 1.2 && f.next >= 0) {
          const k = this.mayEnter(f, l, f.next) ? this.laneFor(f.next, f.len) : -1;
          if (k >= 0) { arr.shift(); this.move(f, f.next, k); const st = this.node[l.b]; st.last = l.i; st.lastT = this.t; }
        }
        // vehicles trapped behind a blockage turn back after a while
        if (block) { const j = arr.findIndex((c) => c.s < block.s && c.wait > 18); if (j >= 0 && l.rev >= 0) { const c = arr[j], k = this.laneFor(l.rev, c.len); if (k >= 0) { arr.splice(j, 1); this.move(c, l.rev, k); } } }
      }
      this.flow[l.i] *= 1 - dt / 45;
    }
  }
  move(c, to, lane) { c.link = to; c.lane = lane; c.s = 0.5; c.next = -1; c.hops++; c.wait = 0; c.pull = 0; c.noticed = 0; c.alert = 0; this.lanes[to][lane].push(c); this.flow[to] += 1 / 45; }
  block(li, s) { this.blocks.set(li, { s: s ?? this.city.links[li].len * 0.55, since: this.t }); }
  surge(li, n = 22) { // pack extra vehicles on to a road
    const l = this.city.links[li]; let added = 0; for (let t = 0; t < n * 5 && added < n; t++) { const c = this.add(li, t % l.lanes, 4 + this.R() * (l.len - 8)); if (c) { c.v = 1; added++; } } return added;
  }
}
