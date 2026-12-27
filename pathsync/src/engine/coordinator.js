// PathSync decision engine. Runs twice a second:
// locate -> predict -> analyse -> decide -> coordinate -> reassess
import { rng } from './city.js';
import { SWITCH_TIME } from './world.js';

export const HORIZON = 1500;      // metres of route examined
const MIN_DELAY = 5;              // a predicted loss above this (seconds) is called a conflict
const TICK = 0.5;
export const NET = { good: { loss: 0.03, ms: 90, jitter: 60 }, poor: { loss: 0.25, ms: 520, jitter: 600 }, cut: { loss: 1, ms: 0, jitter: 0 } };
export const LABEL = { signal: 'Signal priority', alert: 'Targeted alert', hold: 'Early coordination', route: 'Route adaptation', none: 'No action needed' };
export const TYPE = { queue: 'Signal queue', cross: 'Crossing traffic', slow: 'Slow traffic', blocked: 'Road blocked', dark: 'Signal failure' };

export class Coordinator {
  constructor(trip) {
    Object.assign(this, { trip, w: trip.world, amb: trip.amb, city: trip.city, acc: 0, points: [], plans: new Map(), seen: new Map(), log: [], inbox: [], told: new Set(), sent: 0, delivered: 0, lat: [], respond: [], warn: [], reroutes: 0, cycles: 0, cutUntil: -1, rand: rng(trip.seed + 99), lastRouteT: -99, knownBlocks: new Map(), routeCheck: null });
  }
  get net() { return this.w.t < this.cutUntil ? 'cut' : this.trip.net; }
  say(kind, text, where) { this.log.push({ t: this.w.t - this.amb.t0, kind, text, where }); }

  // ---- communication: every message can be late or lost, is acknowledged, and is retried up to 3 times ----
  send(direct, deliver) {
    const n = NET[this.net], cut = this.net === 'cut'; let wait = 0;
    for (let i = 0; i < 4; i++) {
      this.sent++; const loss = cut ? (direct ? 0.08 : 1) : n.loss, ms = cut ? 45 + this.rand() * 40 : n.ms + this.rand() * n.jitter;
      if (this.rand() >= loss) { this.delivered++; wait += ms / 1000; this.lat.push(wait * 1000); this.inbox.push({ at: this.w.t + wait, deliver }); return true; }
      wait += 0.3; if (cut && !direct) return false;
    }
    return false;
  }
  step(dt) {
    for (let i = 0; i < this.inbox.length; i++) if (this.inbox[i].at <= this.w.t) { this.inbox[i].deliver(); this.inbox.splice(i--, 1); }
    this.acc += dt; if (this.acc >= TICK) { this.acc = 0; this.cycle(); }
  }

  // ---- sensing: connected vehicles report exactly; detectors and traffic data fill the rest, with error ----
  sense(l) {
    const w = this.w, share = w.v2x, det = this.city.nodes[l.b].signal ? 0.85 : 0.55, conf = this.net === 'cut' ? 0.35 : Math.min(0.98, share + (1 - share) * det);
    let stopped = 0, speed = 0, n = 0, conn = 0; const coming = [];
    for (const arr of w.lanes[l.i]) for (const c of arr) {
      const known = w.connected(c) || ((c.salt % 997) / 997 < det); if (w.connected(c)) conn++; if (!known) continue;
      n++; speed += c.v; if (c.v < 1.5) stopped++; else coming.push(l.len - c.s);
    }
    const fill = 1 / conf; return { stopped: stopped * fill, coming, fill, n: n * fill, conn, speed: n ? speed / n : l.vmax, conf, flow: w.flow[l.i] };
  }
  greenAt(l, u, pri) { // will this approach be green u seconds from now? pri = time priority is requested
    const s = this.w.sig[l.b], ph = this.city.nodes[l.b].phases; if (!s || s.dead) return true;
    const mine = ph.findIndex((p) => p.links.includes(l.i));
    let p = s.phase, t = s.state === 'G' ? ph[p].green - s.t : -(SWITCH_TIME - s.t - (s.state === 'R' ? 3 : 0));
    let at = 0; if (pri != null && mine !== p && s.state === 'G') pri += Math.max(0, 6 - s.t - pri); // the minimum green of the other approach is respected
    if (pri != null && u >= pri + SWITCH_TIME) return true;
    if (pri != null && u >= pri) return mine === p && s.state === 'G';
    if (t < 0) { if (u < -t) return false; at = -t; p = (p + 1) % ph.length; t = ph[p].green; }
    for (let i = 0; i < 20; i++) { if (u < at + t) return p === mine; at += t; if (u < at + SWITCH_TIME) return false; at += SWITCH_TIME; p = (p + 1) % ph.length; t = ph[p].green; }
    return false;
  }
  // Point-queue forecast: how long would the ambulance wait at the end of link l if it arrives in eta seconds?
  forecast(l, s, eta, { pri = null, aside = 0.25 } = {}) {
    const sig = this.w.sig[l.b], rate = 0.42 * l.lanes; let q = s.stopped, arr = [...s.coming].sort((a, b) => a - b), k = 0, u = 0;
    const onIt = this.amb.link === l, gapAhead = onIt ? l.len - this.amb.s : Infinity; if (onIt) arr = arr.filter((d) => d < gapAhead);
    for (; u < eta + 110; u++) {
      while (k < arr.length && arr[k] / (l.vmax * 0.9) <= u && u <= eta) { q += s.fill; k++; }
      if (!onIt && u < eta && u > l.len / l.vmax) q += s.flow;
      const g = sig && !sig.dead ? this.greenAt(l, u, pri) : true;
      if (g) q = Math.max(0, q - (sig?.dead ? 0.35 : rate));
      if (u >= eta && q * (1 - aside) <= 0.8 * l.lanes) { const cross = sig?.dead ? 8 : !g ? 6 : sig ? 0 : 3.5; return { wait: u - eta + cross, queue: q }; }
    }
    return { wait: 110, queue: q };
  }

  cycle() {
    const { w, amb, city } = this; if (amb.done) return; this.cycles++;
    // LOCATE: where are we, and what is left of the route
    const points = []; let d = amb.link.len - amb.s, eta = 0;
    this.learnBlocks();
    for (let k = amb.k; k < amb.route.length && d < HORIZON; k++) {
      const l = city.links[amb.route[k]], last = k === amb.route.length - 1, s = this.sense(l), span = k === amb.k ? l.len - amb.s : l.len;
      const free = Math.min(16, l.vmax * 1.2); eta += span / free;
      // PREDICT and ANALYSE: what goes wrong here if nobody acts?
      const p = { link: l.i, node: l.b, dist: d, name: city.nodes[l.b].name, road: l.name, sense: s, span, options: [], type: null, base: 0 };
      const sig = w.sig[l.b];
      if (this.knownBlocks.has(l.i) && !(k === amb.k && amb.s > this.knownBlocks.get(l.i))) { p.type = 'blocked'; p.base = 90; }
      else {
        const moving = s.n >= 4 && s.speed < l.vmax * 0.5 ? (span / Math.max(2.5, s.speed) - span / free) * 0.3 : 0;
        const junction = city.nodes[l.b].in.length > 2 && !last, f = junction ? this.forecast(l, s, eta) : { wait: 0, queue: 0 };
        p.queue = f.queue; p.base = f.wait + moving; p.moving = moving; p.type = sig?.dead ? 'dark' : moving > f.wait ? 'slow' : sig ? 'queue' : 'cross';
      }
      p.eta = eta;
      if (p.base >= MIN_DELAY && !last || p.type === 'blocked') { this.decide(p, l, s); points.push(p); eta += p.after; } else eta += p.base;
      if (p.base >= MIN_DELAY && !this.seen.has(l.b)) { this.seen.set(l.b, { base: p.base, t: w.t, type: p.type, name: p.name, dist: d }); if (p.type !== 'blocked') this.say('predict', `${TYPE[p.type]} ahead: about ${Math.round(p.base)} s would be lost`, p.name); }
      if (k + 1 < amb.route.length) d += city.links[amb.route[k + 1]].len;
    }
    this.eta = this.fullEta(eta, points);
    this.considerRoute(points);
    this.points = points;
    // COORDINATE, then REASSESS on the next cycle
    for (const p of points) this.act(p);
    for (const [n, pl] of this.plans) if (pl.id === 'signal' && pl.status === 'active') { // keep the green until we are through, 90 s at most
      if (w.t - pl.okT < 90 && !w.sig[n].dead) { w.requestGreen(pl.link, w.t + 3); if (!pl.seenGreen && w.green(pl.link)) { pl.seenGreen = 1; this.respond.push(w.t - pl.askT); } } else { this.release(n, pl); pl.status = 'done'; }
    }
    for (const [n, pl] of this.plans) if (pl.status !== 'done' && !amb.route.slice(amb.k).some((i) => city.links[i].b === n)) { pl.status = 'done'; this.release(n, pl); }
  }
  fullEta(partial, points) { const { amb, city } = this; let t = 0, d = amb.link.len - amb.s; for (let k = amb.k + 1; k < amb.route.length; k++) { const l = city.links[amb.route[k]]; d += l.len; if (d >= HORIZON) t += l.len / Math.min(16, l.vmax * 1.1) + 4; } return partial + t; }

  // DECIDE: estimate each option's remaining delay, subtract what it costs other road users, take the best
  decide(p, l, s) {
    const { w, city } = this, sig = w.sig[l.b], share = s.n ? s.conn / Math.max(s.n, s.conn) : w.v2x, opt = (id, after, cost, note, extra = {}) => p.options.push({ id, after: Math.max(0, after), cost, net: p.base - Math.max(0, after) - cost, note, ...extra });
    if (p.type === 'blocked') { p.after = 90; p.choice = null; return; }
    const offline = this.net === 'cut', far = p.dist > 250;
    if (sig && !sig.dead) {
      let best = null; const cross = city.nodes[l.b].in.filter((i) => i !== l.i).reduce((a, i) => a + w.flow[i], 0);
      for (const lead of [6, 10, 15, 20, 26, 34, 44, 56]) { const pri = Math.max(0, p.eta - lead), f = this.forecast(l, s, p.eta, { pri }), cost = cross * lead * 0.22 + lead * 0.03; if (!best || f.wait + cost < best.after + best.cost - 0.3) best = { after: f.wait, cost, lead: Math.min(lead, p.eta) }; }
      opt('signal', best.after + p.moving * 0.8, best.cost, `Green ${Math.round(best.lead)} s before arrival so the queue clears first`, { lead: best.lead });
    }
    if (s.conn > 0) { const reach = Math.min(0.9, share); opt('alert', p.base * (1 - 0.72 * reach), 0.4, `${s.conn} connected ${s.conn === 1 ? 'vehicle' : 'vehicles'} on this road asked to move left`, { reach }); }
    if (!sig || sig.dead) { const comply = w.v2x + (1 - w.v2x) * 0.55; opt('hold', p.base - (p.base - p.moving) * 0.85 * comply, 1 + (sig?.dead ? 1 : 0), 'Side roads held by roadside signs, connected vehicles and police handsets', { comply }); }
    p.options.sort((a, b) => b.net - a.net);
    const old = this.plans.get(l.b); let top = p.options[0];
    if (old && top && old.id !== top.id) { const keep = p.options.find((o) => o.id === old.id); if (keep && keep.net > top.net - (old.status === 'planned' ? 3 : 8) && keep.net > 0) top = keep; } // avoid flip-flopping
    p.choice = top && top.net > 1.5 ? top : null;
    const help = p.choice && p.options.find((o) => o.id === 'alert' && o !== p.choice); p.support = help || null;
    p.after = p.choice ? p.choice.after * (help ? 1 - 0.5 * help.reach : 1) : p.base; p.offline = offline && far;
  }
  act(p) {
    if (!p.choice) return; const { w, amb } = this; let pl = this.plans.get(p.node);
    if (pl && pl.id !== p.choice.id && pl.status !== 'done') { this.say('reassess', `Changed from ${LABEL[pl.id].toLowerCase()} to ${LABEL[p.choice.id].toLowerCase()}`, p.name); this.release(p.node, pl); pl = null; }
    if (!pl || pl.status === 'done') { pl = { id: p.choice.id, status: 'planned', since: w.t, name: p.name, link: p.link }; this.plans.set(p.node, pl); }
    p.plan = pl; const l = this.city.links[p.link], near = p.dist < 250;
    if (pl.id === 'signal') {
      pl.lead = p.choice.lead; pl.startsIn = Math.max(0, p.eta - p.choice.lead - 1);
      if (pl.status === 'planned' && pl.startsIn <= 0 && !(pl.retry > w.t)) {
        const asked = w.t; const live = () => this.plans.get(p.node) === pl && pl.status !== 'done', ok = this.send(near, () => { if (!live()) return; w.requestGreen(p.link, w.t + 12); pl.status = 'active'; pl.okT = w.t; this.say('coordinate', 'Signal controller confirmed priority', p.name); });
        if (ok) { pl.status = 'sent'; pl.askT = asked; this.warn.push(p.dist); this.say('decide', `Signal priority requested ${Math.round(p.dist)} m ahead`, p.name); } else { pl.retry = w.t + 2; if (!pl.warned) { pl.warned = 1; this.say('fault', 'No link to signal controller. Will use direct radio within 250 m', p.name); } }
      }
    }
    if (pl.id === 'hold') {
      pl.startsIn = Math.max(0, p.eta - 11);
      if (pl.status === 'planned' && pl.startsIn <= 0 && !(pl.retry > w.t)) { const asked = w.t, ok = this.send(near, () => { if (this.plans.get(p.node) !== pl || pl.status === 'done') return; pl.status = 'active'; this.respond.push(w.t - asked); this.say('coordinate', 'Side roads are being held', p.name); }); if (ok) { pl.status = 'sent'; this.warn.push(p.dist); this.say('decide', `Early coordination started ${Math.round(p.dist)} m ahead`, p.name); } else pl.retry = w.t + 2; }
      if (pl.status === 'active') Object.assign(w.node[p.node], { holdFor: p.link, holdUntil: w.t + 3, comply: p.choice.comply });
    }
    const alert = pl.id === 'alert' || p.support; pl.told ??= 0;
    if (alert && p.eta < 24) { // only vehicles the ambulance is about to reach
      let first = !pl.told; for (const arr of w.lanes[p.link]) for (const c of arr) {
        if (!w.connected(c) || this.told.has(c.id * 1000 + p.link)) continue; const gap = p.link === amb.link.i ? c.s - amb.s : c.s + p.dist - l.len; if (gap < 0 || gap > 320) continue;
        const key = c.id * 1000 + p.link; if (this.send(gap < 250, () => { if (c.link === p.link) c.alert = w.t; })) { this.told.add(key); pl.told++; c.toldOnce = true; }
      }
      if (first && pl.told) { if (pl.id === 'alert') { pl.status = 'active'; this.warn.push(p.dist); } this.say('coordinate', `Alert sent to ${pl.told} connected ${pl.told === 1 ? 'vehicle' : 'vehicles'} ahead`, p.road); }
    }
  }
  release(node, pl) { const w = this.w; if (pl.id === 'signal' && w.sig[node]) w.sig[node].hold = w.t; if (pl.id === 'hold') w.node[node].holdUntil = w.t; }

  // ---- route adaptation ----
  learnBlocks() { // a blockage becomes known when connected vehicles or traffic data report it
    for (const [li, b] of this.w.blocks) if (!this.knownBlocks.has(li)) { const delay = this.net === 'cut' ? 1e9 : 4 + 10 * (1 - this.w.v2x); if (this.w.t - b.since > delay || this.amb.link.i === li && b.s - this.amb.s < 60) { this.knownBlocks.set(li, b.s); this.say('predict', 'Road blocked ahead', this.city.links[li].name); this.lastRouteT = -99; } }
  }
  linkCost(l) { if (this.knownBlocks.has(l.i)) return 900; const s = this.sense(l), free = Math.min(16, l.vmax * 1.2), sig = this.w.sig[l.b]; return l.len / free + (s.stopped / (0.42 * l.lanes)) * 0.2 + (sig ? (sig.dead ? 9 : 3) : 3); } // queues cost less because PathSync will clear most of them
  considerRoute(points) {
    const { amb, w, city } = this; if (w.t - this.lastRouteT < 6) return; this.lastRouteT = w.t;
    const blockedHere = this.knownBlocks.has(amb.link.i) && amb.s < this.knownBlocks.get(amb.link.i); if (blockedHere && amb.link.rev < 0) return; // one-way: nowhere to turn
    const cost = (l) => this.linkCost(l);
    const from = blockedHere && amb.link.rev >= 0 ? amb.link.a : amb.link.b, cand = city.route(from, amb.dest, cost); if (!cand) return;
    if (!blockedHere && cand[0] === amb.link.rev) return;
    const now = amb.route.slice(amb.k + 1).reduce((a, i) => a + cost(city.links[i]), 0) + (blockedHere ? 900 : 0), save = now - cand.cost; this.routeCheck = { now, best: cand.cost, save };
    if (save > 14 && save > now * 0.1) {
      const forced = now > 800; if (blockedHere && amb.link.rev >= 0) amb.turnBack(); amb.setTail(cand); this.reroutes++;
      this.say('decide', forced ? 'New route chosen around the blockage' : `Faster route found, saves about ${Math.round(save)} s`, city.links[cand[0] ?? amb.link.i].name); this.trip.routeVersion++;
    }
  }
}

// What exists today, for comparison. Each one reacts only to what is directly in front of it.
export class Reactive {
  constructor(trip, mode) { Object.assign(this, { trip, w: trip.world, amb: trip.amb, mode, acc: 0, told: new Set(), points: [], log: [] }); }
  step(dt) {
    this.acc += dt; if (this.acc < TICK) return; this.acc = 0; const { w, amb } = this; if (amb.done) return; const l = amb.link;
    if (this.mode === 'signal') for (let k = amb.k, d = l.len - amb.s; k < amb.route.length && d < 300; d += this.trip.city.links[amb.route[++k]]?.len ?? 1e9) w.requestGreen(amb.route[k], w.t + 3); // asks from 300 m out
    if (this.mode === 'alert') for (const li of amb.route.slice(amb.k, amb.k + 2)) for (const arr of w.lanes[li]) for (const c of arr) { const gap = li === l.i ? c.s - amb.s : l.len - amb.s + c.s; if (gap > 0 && gap < 300 && w.connected(c) && !c.alert) { c.alert = w.t; this.told.add(c.id); } }
  }
}
