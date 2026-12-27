// The ambulance: moves through the same traffic as everyone else and can only pass vehicles that have made way.
const SIREN = 48; // metres at which drivers start to hear it
export class Ambulance {
  constructor(world, route, dest) {
    Object.assign(this, { w: world, route, dest, k: 0, s: 2, v: 0, lane: 0, laneT: 0, done: false, t0: world.t, dist: 0, squeezeT: 0, passes: [], enterT: world.t, trail: [route[0]], stopped: 0 });
  }
  get link() { return this.w.city.links[this.route[this.k]]; }
  ahead(kOff) { const id = this.route[this.k + kOff]; return id == null ? null : this.w.city.links[id]; }
  remaining() { let d = this.link.len - this.s; for (let i = this.k + 1; i < this.route.length; i++) d += this.w.city.links[this.route[i]].len; return d; }
  distTo(k) { let d = this.link.len - this.s; for (let i = this.k + 1; i <= k; i++) d += this.w.city.links[this.route[i]].len; return d; }
  step(dt) {
    if (this.done) return;
    const w = this.w, l = this.link, nx = this.ahead(1); this.laneT += dt;
    // who hears or has been told, and who can actually move over
    const react = (arr, base) => { for (const c of arr) {
      const d = base + c.s - this.s; if (d < -12) { c.pull = 0; c.alert = 0; c.noticed = 0; continue; } if (d > 95) continue;
      const told = c.alert && w.t > c.alert + 1.2; if (d > SIREN && !told) continue;
      c.noticed += dt; const boxed = c.v < 0.5 && c.front < 2.4;
      if (told ? !boxed || c.squeeze < 0.7 || c.noticed > 9 : c.noticed > c.react && (!boxed || c.squeeze < 0.25 && c.noticed > c.react + 3)) c.pull = 1;
    } };
    w.lanes[l.i].forEach((a) => react(a, 0)); if (nx && l.len - this.s < 95) w.lanes[nx.i].forEach((a) => react(a, l.len));
    // clear distance in each lane
    const free = (li, from, base) => w.lanes[li].map((arr) => { for (let i = arr.length - 1; i >= 0; i--) { const c = arr[i]; if (c.s - c.len * 0.3 > from && c.aside < 0.7) return [base + c.s - c.len - from, c.v]; } return [1e3, 99]; });
    let opts = free(l.i, this.s, 0); const rest = l.len - this.s;
    if (nx && rest < 60) { const far = free(nx.i, 0, rest), best = far.reduce((a, b) => (b[0] > a[0] ? b : a)); opts = opts.map((o) => (o[0] > rest ? (best[0] < o[0] ? best : o) : o)); }
    let pick = Math.min(this.lane, opts.length - 1); opts.forEach((o, k) => { if (o[0] > opts[pick][0] + 6 && this.laneT > 1.2) { pick = k; this.laneT = 0; } }); this.lane = pick;
    let [gap, lv] = opts[pick]; gap -= 1;
    let cap = Math.min(18, l.vmax * 1.3);
    // passing vehicles that moved over: slow beside startled drivers, quicker along a lane that was cleared in advance
    let beside = 0; for (const a of w.lanes[l.i]) for (const c of a) if (c.aside > 0.3 && c.s > this.s - 8 && c.s < this.s + 18) beside = Math.max(beside, c.alert && c.aside > 0.85 ? 1 : 2);
    if (beside) cap = Math.min(cap, beside === 1 ? (l.lanes > 1 ? 12.5 : 10) : l.lanes > 1 ? 8.3 : 6.5);
    // junctions: creep through red or uncontrolled crossings unless they have been cleared for us
    const g = w.green(l.i), st = w.node[l.b], held = st.holdFor === l.i && w.t < st.holdUntil, plain = w.city.nodes[l.b].in.length <= 2;
    if (rest < 24 && nx && !plain) { if (g === false) cap = Math.min(cap, 3); else if (g === null && !held) cap = Math.min(cap, w.sig[l.b]?.dead ? 2.5 : 4.5); else cap = Math.min(cap, 11); }
    const block = w.blocks.get(l.i);
    if (block && this.s < block.s) { const d = block.s - this.s - 4; if (d < gap) { gap = d; lv = 0; } if (d < 45 && this.v < 2) { this.squeezeT += dt; } }
    const sStar = 1.5 + Math.max(0, this.v * 0.55 + (this.v * (this.v - Math.min(lv, 30))) / (2 * Math.sqrt(2.4 * 3.2)));
    const acc = Math.max(-7, 2.4 * (1 - (this.v / cap) ** 4 - (gap < 900 ? (sStar / Math.max(gap, 0.3)) ** 2 : 0)));
    this.v = Math.max(0, this.v + acc * dt); let ds = Math.min(this.v * dt, Math.max(0, gap - 0.3)); this.s += ds; this.dist += ds; if (this.v < 1) this.stopped += dt;
    if (this.s >= l.len - 0.5) {
      const end = this.k === this.route.length - 1, took = w.t - this.enterT;
      this.passes.push({ link: l.i, node: l.b, took, lost: Math.max(0, took - l.len / Math.min(18, l.vmax * 1.3)), t: w.t });
      if (end) { this.done = true; this.time = w.t - this.t0; this.v = 0; return; }
      this.k++; this.s = 0.5; this.enterT = w.t; this.trail.push(this.route[this.k]); this.squeezeT = 0; st.last = l.i; st.lastT = w.t;
    }
  }
  // Replace everything after the current link.
  setTail(path) { this.route = [...this.route.slice(0, this.k + 1), ...path]; }
  turnBack() { const l = this.link; if (l.rev < 0) return false; this.route = [...this.route.slice(0, this.k), l.rev]; this.s = Math.max(1, this.w.city.links[l.rev].len - this.s); this.v = 0; this.enterT = this.w.t; this.trail.push(l.rev); this.squeezeT = 0; return true; }
}
