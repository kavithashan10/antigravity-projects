// One emergency trip in one copy of the city. Two trips with the same seed start in identical traffic.
import { World } from './world.js';
import { Ambulance } from './ambulance.js';
import { Coordinator, Reactive } from './coordinator.js';

export const DT = 0.25, WARMUP = 180;
export class Trip {
  constructor(city, { seed = 1, from, dest, traffic = 'normal', v2x = 0.35, net = 'good', mode = 'pathsync', world }) {
    Object.assign(this, { city, seed, net, mode, routeVersion: 0, waits: [], pending: [] });
    this.world = world ? world.fork() : Trip.settle(city, { seed, traffic, v2x });
    // Every mode starts on the same live-traffic route, as ordinary navigation would give
    const w = this.world, cost = (l) => { let q = 0; for (const a of w.lanes[l.i]) for (const c of a) if (c.v < 1.5) q++; return l.len / Math.min(16, l.vmax * 1.2) + (q / (0.42 * l.lanes)) * 0.45 + (w.sig[l.b] ? 5 : 3); };
    this.amb = new Ambulance(w, city.route(from, dest, cost), dest);
    this.ctl = mode === 'pathsync' ? new Coordinator(this) : new Reactive(this, mode);
  }
  static settle(city, o) { const w = new World(city, o); for (let i = 0; i < WARMUP / 0.5; i++) w.step(0.5); return w; } // let real queues form
  get t() { return this.world.t - this.amb.t0; }
  get done() { return this.amb.done; }
  step(dt = DT) {
    this.ctl.step(dt); this.world.step(dt); this.waits.push(this.world.waiting); this.amb.step(dt);
    const a = this.amb, b = this.world.blocks.get(a.link.i);
    if (this.mode !== 'pathsync') for (const [li, x] of this.world.blocks) if (!x.told && this.world.t - x.since > 120) { // ordinary navigation also hears about closures, about two minutes later
      x.told = true; const w = this.world; if (a.route.slice(a.k + 1).includes(li)) { const r = this.city.route(a.link.b, a.dest, (l) => (w.blocks.has(l.i) ? 900 : l.len / l.vmax)); if (r) { a.setTail(r); this.routeVersion++; } } }
    if (this.mode !== 'pathsync' && b && a.s < b.s && a.squeezeT > 6) { // the driver finds the blockage on arrival and turns round
      const w = this.world; if (a.turnBack()) { const r = this.city.route(this.city.links[a.route[a.k]].b, a.dest, (l) => (w.blocks.has(l.i) ? 900 : l.len / l.vmax)); if (r) a.setTail(r); this.routeVersion++; } else if (a.squeezeT > 90) a.s = b.s + 1;
    } else if (this.mode === 'pathsync' && b && a.s < b.s && a.squeezeT > 90) a.s = b.s + 1;
  }
  run(limit = 2400) { while (!this.done && this.t < limit) this.step(); return this.done ? this.amb.time : limit; }
  event(kind, arg) {
    const w = this.world;
    if (kind === 'block') w.block(arg.link, arg.s); if (kind === 'surge') w.surge(arg.link, arg.n);
    if (kind === 'dark' && w.sig[arg.node]) w.sig[arg.node].dead = true; if (kind === 'cut' && this.ctl.say) { this.ctl.cutUntil = w.t + 60; this.ctl.say('fault', 'Network link lost for 60 s. Falling back to direct radio'); }
  }
  summary(truth) { // truth = the uncoordinated trip with the same seed
    const c = this.ctl, med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
    const out = { time: this.amb.time, dist: this.amb.dist, stopped: this.amb.stopped }; if (!(c instanceof Coordinator)) return out;
    Object.assign(out, { latency: med(c.lat), response: med(c.respond), warning: med(c.warn), success: c.sent ? c.delivered / c.sent : null, reached: c.told.size, reroutes: c.reroutes, cycles: c.cycles });
    if (truth) { const n = Math.min(this.waits.length, truth.waits.length) - 1; out.others = (this.waits[n] / truth.waits[n] - 1) * 100; // extra waiting by everyone else over the same minutes
      let tp = 0, fp = 0, fn = 0; const lost = new Map(truth.amb.passes.map((p) => [p.node, p.lost])); lost.delete(this.amb.dest); const mine = new Set(this.amb.passes.map((p) => p.node)); for (const n of lost.keys()) if (!mine.has(n)) lost.delete(n); for (const [n, v] of lost) { const said = c.seen.has(n), real = v >= 5; if (real && said) tp++; else if (real) fn++; else if (said) fp++; } Object.assign(out, { tp, fp, fn }); }
    return out;
  }
}
