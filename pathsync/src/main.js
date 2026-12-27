import { City } from './engine/city.js';
import { Trip, DT } from './engine/trip.js';
import { LABEL, TYPE } from './engine/coordinator.js';
import { CityScene } from './scene.js';
import { initEvidence } from './evidence.js';
import cityJson from '../data/city.json';

const $ = (id) => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const dist = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m');
const PICKUPS = { 41: 'Chathiram Bus Stand', 91: 'Palpannai', 38: 'Rockfort', 20: 'Central Bus Stand', 59: 'Sangiliyandapuram', 9: 'Woraiyur' };
const HOSPITALS = { 73: 'Mahatma Gandhi Memorial Government Hospital', 26: 'Kauvery Hospital, Thennur', 89: 'Apollo Speciality Hospital' };
const SHORT = { 73: 'Government Hospital', 26: 'Kauvery Hospital', 89: 'Apollo Hospital' };
const RIVAL = { none: 'No coordination', signal: 'Signal priority only', alert: 'Vehicle alerts only' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const city = new City(cityJson), scene = new CityScene($('c'), city);
scene.still = still; scene.rebuild = () => { S.redraw = true; };
const newSeed = () => 1 + Math.floor(Math.random() * 9000);
const S = { traffic: 'normal', speed: 4, acc: 0, world: null, ps: null, twin: null, seed: newSeed(), guide: null, view: 'live', ended: false };
const settle = () => { S.world = Trip.settle(city, { seed: S.seed, traffic: S.traffic, v2x: +$('v2x').value / 100 }); };

// ---------- controls ----------
for (const [v, t] of Object.entries(PICKUPS)) $('from').append(new Option(t, v));
for (const [v, t] of Object.entries(HOSPITALS)) $('dest').append(new Option(t, v));
$('from').value = 41; $('dest').value = 73;
const press = (box, b) => box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
$('traffic').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; press($('traffic'), b); S.traffic = b.dataset.v; settle(); };
$('v2x').oninput = () => { $('vv').textContent = $('v2x').value + '%'; S.world.v2x = +$('v2x').value / 100; };
const setSpeed = (v) => { S.speed = v; press($('speed'), $('speed').querySelector(`[data-s="${v}"]`)); };
$('speed').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; setSpeed(+b.dataset.s); if (S.guide) S.guide.hold = 0; };
$('views').onclick = (e) => { const b = e.target.closest('button'); if (b) view(b.dataset.cam); };
function view(m) { press($('views'), $('views').querySelector(`[data-cam="${m}"]`)); if (m === 'overview') scene.overview(); else scene.follow(m === 'close'); }
$('start').onclick = () => begin(false);
$('stop').onclick = $('again').onclick = reset;
$('toev').onclick = () => { reset(); location.hash = 'evidence'; };
$('demo').onclick = () => { // a fixed, repeatable story: the same traffic every time
  S.seed = 203; S.traffic = 'normal'; press($('traffic'), $('traffic').querySelector('[data-v=normal]'));
  $('v2x').value = 35; $('vv').textContent = '35%'; $('from').value = 41; $('dest').value = 73; $('rival').value = 'none';
  settle(); begin(true);
};
// click a junction to use it as the pick-up point
$('c').addEventListener('pointerdown', (e) => { S.down = [e.clientX, e.clientY]; });
$('c').addEventListener('pointerup', (e) => {
  if (S.ps || !S.down || Math.hypot(e.clientX - S.down[0], e.clientY - S.down[1]) > 5) return;
  const r = $('c').getBoundingClientRect(), n = scene.pickNode(e.clientX - r.left, e.clientY - r.top);
  if (n < 0 || HOSPITALS[n]) return;
  if (![...$('from').options].some((x) => +x.value === n)) { $('from').querySelector('[data-own]')?.remove(); const o = new Option(city.nodes[n].name, n); o.dataset.own = 1; $('from').append(o); }
  $('from').value = n;
});

function begin(guided) {
  const from = +$('from').value, dest = +$('dest').value, o = { seed: S.seed, from, dest, world: S.world };
  S.ps = new Trip(city, { ...o, mode: 'pathsync' });
  S.twin = new Trip(city, { ...o, mode: $('rival').value });
  Object.assign(S, { total: S.ps.amb.remaining(), ended: false, acc: 0, logN: -1, route: -1, rk: -1, guide: guided ? { step: 0, hold: 0 } : null });
  $('log').replaceChildren(); $('setup').hidden = true; $('ahead').hidden = false; $('race').hidden = false; $('key').hidden = true; $('credit').hidden = true; $('vf').disabled = $('vc').disabled = false;
  $('rname').textContent = RIVAL[$('rival').value]; setSpeed(4); layout();
  scene.update(S.ps.world, 0, 0.016, S.ps, S.twin); view('follow'); if (guided) say(1); panels();
}
function reset() {
  S.ps = S.twin = S.guide = null; S.seed = newSeed(); settle(); // fresh traffic, nothing left over from the last trip
  $('setup').hidden = false; for (const i of ['ahead', 'race', 'done', 'cap']) $(i).hidden = true; $('key').hidden = $('credit').hidden = false; $('vf').disabled = $('vc').disabled = true;
  scene.setRoute(null); scene.amb.visible = scene.ghost.visible = false; setSpeed(4); layout(); view('overview'); idle();
}

// ---------- events the audience can cause; both trips get the same one ----------
const both = (k, a) => { S.ps.event(k, a); S.twin.event(k, a); return true; };
const EV = {
  block() {
    const a = S.ps.amb; let d = a.link.len - a.s;
    for (let k = a.k + 1; k < a.route.length - 1; k++) { const l = city.links[a.route[k]]; if (d > 350 && l.len > 70) return both('block', { link: l.i }); d += l.len; }
    return false;
  },
  dark() {
    const a = S.ps.amb; let d = a.link.len - a.s;
    for (let k = a.k; k < a.route.length - 1; k++) {
      const n = city.links[a.route[k]].b;
      if (d > 120 && city.nodes[n].signal && !S.ps.world.sig[n].dead) { S.ps.ctl.say('fault', 'Signal has failed', city.nodes[n].name); return both('dark', { node: n }); }
      d += city.links[a.route[k + 1]].len;
    }
    return false;
  },
  surge() { const a = S.ps.amb, l = city.links[a.route[Math.min(a.k + 2, a.route.length - 1)]]; S.ps.ctl.say('fault', 'Extra traffic has arrived', l.name); return both('surge', { link: l.i, n: 30 }); },
  cut() { return both('cut'); },
};
document.querySelector('.break').onclick = (e) => {
  const b = e.target.closest('button'); if (!b || !S.ps || S.ps.done) return;
  if (!EV[b.dataset.ev]()) S.ps.ctl.say('fault', 'Too close to the hospital for that', '');
  panels();
};

// ---------- guided demo: the five demonstration steps from the project brief ----------
const STEPS = [
  ['Ambulance enters emergency mode', 'Two copies of the city start with identical traffic. Magenta uses PathSync. Grey has no coordination.'],
  ['PathSync sees a conflict before arrival', 'It forecasts the queue for the moment the ambulance gets there, not the queue right now.'],
  ['Only the vehicles that matter are alerted', 'Connected vehicles just ahead turn magenta and move left. Everyone else is left alone.'],
  ['The road ahead is blocked, so the plan changes', 'PathSync hears about it early and picks a new route. The other ambulance has not been told.'],
  ['The next conflict is already being checked', 'Twice a second the whole route is reassessed, until the ambulance arrives.'],
];
function say(n) {
  const c = $('cap'); S.guide.step = n; S.guide.hold = 6; c.hidden = false;
  c.querySelector('h3').textContent = STEPS[n - 1][0]; c.querySelector('p').textContent = STEPS[n - 1][1];
  c.querySelectorAll('li').forEach((l, i) => l.classList.toggle('on', i < n));
}
function guide(dt) {
  const g = S.guide; if (!g || S.speed === 0) return; g.hold -= dt; if (g.hold > 0) return;
  const c = S.ps.ctl, L = c.log, a = S.ps.amb;
  if (g.step === 1 && L.some((x) => x.kind === 'predict')) say(2);
  else if (g.step === 2 && L.some((x) => x.text.startsWith('Alert sent'))) say(3);
  else if (g.step === 3 && !g.blocked && S.ps.t > 40) { g.blocked = true; both('block', { link: a.route[Math.max(a.route.length >> 1, a.k + 3)] }); }
  else if (g.step === 3 && c.reroutes) say(4);
  else if (g.step === 4 && S.ps.t > 110 && c.points.length) say(5);
}

// ---------- panels ----------
function doing(p) {
  if (p.type === 'blocked') return 'Finding another route'; if (!p.choice || !p.plan) return 'Watching';
  const pl = p.plan, n = LABEL[p.choice.id], s = pl.startsIn;
  if (pl.status === 'planned') return pl.id === 'alert' ? `${n} when closer` : s > 1 ? `${n} in ${Math.round(s)} s` : n;
  return pl.status === 'sent' ? `${n} requested` : `${n} active`;
}
const row = ([a, b]) => { const d = el('div'); d.append(el('dt', '', a), el('dd', '', b)); d.lastChild.title = b; return d; };
function idle() {
  $('loop').replaceChildren(...[['Locate', 'Waiting for a trip'], ['Predict', 'Queues up to 1.5 km ahead'], ['Analyse', 'What kind of problem it is'], ['Decide', 'Best action for each one'], ['Coordinate', 'Signals and connected vehicles'], ['Reassess', 'Twice every second']].map(row));
  $('opth').textContent = 'Choosing the action'; $('opts').replaceChildren(el('p', 'note', 'Once a trip starts, the options for the next conflict are compared here.'));
  const li = el('li'); li.style.display = 'block'; li.append(el('span', '', 'No activity yet.')); $('log').replaceChildren(li);
}
function optionRow(o, max, on) {
  const d = el('div', 'opt' + (on ? ' on' : '')), bar = el('i'), w = el('span'); bar.style.width = (o.after / max) * 100 + '%'; w.append(bar);
  d.append(el('span', '', o.id === 'none' ? 'Do nothing' : LABEL[o.id]), w, el('span', '', Math.round(o.after))); return d;
}
function panels() {
  const { ps, twin } = S; if (!ps) return;
  const a = ps.amb, c = ps.ctl, P = ps.done ? [] : c.points, first = P.find((p) => p.options.length) || P[0], n0 = P[0];
  $('loop').replaceChildren(...[
    ['Locate', ps.done ? 'Arrived' : `${a.link.name}, ${dist(a.remaining())} to go`],
    ['Predict', P.length ? `${P.length} conflict${P.length > 1 ? 's' : ''} ahead, ${Math.round(P.reduce((s, p) => s + p.base, 0))} s at risk` : 'Clear ahead'],
    ['Analyse', n0 ? `${TYPE[n0.type]}, ${Math.round(n0.sense.conf * 100)}% visible` : 'Nothing to classify'],
    ['Decide', n0 ? (n0.type === 'blocked' ? LABEL.route : n0.choice ? LABEL[n0.choice.id] : LABEL.none) : LABEL.none],
    ['Coordinate', c.sent ? `${c.sent} message${c.sent > 1 ? 's' : ''}, ${Math.round((c.delivered / c.sent) * 100)}% delivered` : 'No messages needed yet'],
    ['Reassess', `${c.cycles} checks${c.reroutes ? `, ${c.reroutes} new route${c.reroutes > 1 ? 's' : ''}` : ''}`]].map(row));
  if (first?.options.length) {
    $('opth').textContent = `${TYPE[first.type]} at ${first.name}`;
    const all = [{ id: 'none', after: first.base }, ...first.options], max = Math.max(...all.map((o) => o.after), 1);
    $('opts').replaceChildren(el('p', 'note', 'Seconds of delay left after each action'), ...all.map((o) => optionRow(o, max, first.choice?.id === o.id)), el('p', 'note', first.choice ? first.choice.note + '.' : 'No action would save enough time to be worth the disruption.'));
  } else { $('opth').textContent = ps.done ? 'Trip complete' : 'Choosing the action'; $('opts').replaceChildren(el('p', 'note', ps.done ? 'The ambulance has arrived.' : 'No conflict close enough to act on.')); }
  if (c.log.length !== S.logN) {
    S.logN = c.log.length;
    $('log').replaceChildren(...c.log.slice(-14).reverse().map((x) => { const li = el('li', x.kind), d = el('div'); d.append(el('b', '', x.text)); if (x.where) d.append(el('br'), el('span', '', x.where)); li.append(el('time', '', clock(x.t)), d); return li; }));
  }
  $('pts').replaceChildren(...(P.length ? P.slice(0, 3).map((p) => {
    const li = el('li'), d = el('div'); d.append(el('b', '', p.name), el('span', 'w', p.type === 'blocked' ? 'Road blocked' : `${TYPE[p.type]}, would cost ${Math.round(p.base)} s`), el('br'), el('span', 'a', doing(p))); li.append(el('span', 'd', dist(p.dist)), d); return li;
  }) : [el('li', 'one', ps.done ? 'Arrived.' : 'No conflict predicted in the next 1.5 km.')]));
  document.querySelectorAll('.break button').forEach((b) => { b.disabled = ps.done; });
  // the race
  const prog = (t) => (t.done ? 1 : Math.max(0, Math.min(0.995, 1 - t.amb.remaining() / Math.max(S.total, t.amb.remaining() + t.amb.dist))));
  for (const [q, t] of [['.ps', ps], ['.gh', twin]]) { const l = document.querySelector('.lane' + q); l.querySelector('i').style.width = l.querySelector('u').style.left = prog(t) * 100 + '%'; l.lastElementChild.textContent = clock(t.done ? t.amb.time : t.t); }
  const gap = twin.amb.remaining() - ps.amb.remaining();
  $('lead').textContent = ps.done && twin.done ? 'Both have arrived' : ps.done ? `PathSync arrived in ${clock(ps.amb.time)}. The other is still driving` : twin.done ? 'The other ambulance arrived first' : gap > 40 ? `PathSync is ${dist(gap)} closer to the hospital` : gap < -40 ? 'PathSync is on a longer route around the problem' : 'Level so far';
}
function finish() {
  S.ended = true; const { ps, twin } = S, m = ps.summary(twin), d = twin.amb.time - ps.amb.time, nil = 'Not used';
  $('dh').textContent = d > 0.5 ? `PathSync arrived ${d >= 60 ? clock(d) + ' minutes' : Math.round(d) + ' seconds'} sooner` : d > -0.5 ? 'Both arrived together' : `PathSync arrived ${Math.round(-d)} seconds later`;
  $('dp').textContent = `${city.nodes[city.links[ps.amb.trail[0]].a].name} to ${SHORT[ps.amb.dest]}, compared with ${RIVAL[twin.mode].toLowerCase()} in the same traffic.`;
  const list = [['Journey with PathSync', clock(m.time)], [twin.mode === 'none' ? 'Journey without' : RIVAL[twin.mode], clock(twin.amb.time)], ['Message delay, typical', m.latency == null ? nil : Math.round(m.latency) + ' ms'], ['Messages delivered', m.success == null ? nil : Math.round(m.success * 100) + '%'], ['Warning distance, typical', m.warning == null ? nil : dist(m.warning)], ['Response time, typical', m.response == null ? nil : m.response.toFixed(1) + ' s']];
  if (twin.mode === 'none') list.push(['Real conflicts predicted', `${m.tp} of ${m.tp + m.fn}`], ['False alarms', m.fp]);
  list.push(['Extra waiting for others', `${m.others > 0 ? '+' : ''}${m.others.toFixed(1)}%`], ['Connected vehicles alerted', m.reached], ['New routes chosen', m.reroutes]);
  $('dres').replaceChildren(...list.map(([a, b]) => { const x = el('div'); x.append(el('dt', '', a), el('dd', '', b)); return x; }));
  $('done').hidden = false; $('cap').hidden = true; $('again').focus();
}

// ---------- labels on the map ----------
const tags = new Map();
function tag(id, cls, lines) {
  let t = tags.get(id); if (!t) { t = { e: el('div', 'tag ' + cls), s: el('span') }; t.e.append(t.s); $('tags').append(t.e); tags.set(id, t); }
  t.used = true; const key = lines.join('|'); if (t.txt !== key) { t.txt = key; t.s.replaceChildren(...lines.map((h, i) => (i ? el('b', '', h) : document.createTextNode(h)))); t.w = 0; } return t;
}
function labels() {
  for (const t of tags.values()) t.used = false; const put = [];
  const add = (id, cls, lines, p, lift, must) => {
    if (!p.on || p.x < -40 || p.y < 0 || p.x > scene.w + 40 || p.y > scene.h + 30) return;
    const t = tag(id, cls, lines); t.e.hidden = false; const w = (t.w ||= t.s.offsetWidth), h = (t.h = t.s.offsetHeight); let y = p.y - lift;
    for (let k = 0; k < 5; k++) { const hit = put.find((q) => Math.abs(q.x - p.x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < (q.h + h) / 2 + 3); if (!hit) break; if (!must) { t.used = false; return; } y = hit.y - (hit.h + h) / 2 - 4; }
    put.push({ x: p.x, y, w, h }); t.e.style.transform = `translate(${p.x.toFixed(1)}px,${y.toFixed(1)}px)`;
  };
  const { ps, twin } = S, at = (g) => scene.screen(g.position.x, -g.position.z, 4 * g.scale.x), node = (n, z) => scene.screen(city.nodes[n].x, city.nodes[n].y, z);
  if (ps) {
    add('ps', 'ps', ['PathSync'], at(scene.amb), 6, true);
    if (scene.amb.position.distanceTo(scene.ghost.position) > 60) add('gh', 'gh', [RIVAL[twin.mode]], at(scene.ghost), 6, true);
    add('ho', 'ho', [SHORT[ps.amb.dest]], node(ps.amb.dest, 25), 4, true);
    if (!ps.done) for (const p of ps.ctl.points.slice(0, 2)) add('cf' + p.node, 'cf', [TYPE[p.type], doing(p)], node(p.node, 12), 10, true);
  } else {
    const f = +$('from').value, d = +$('dest').value;
    add('fr', 'ps', ['Pick up: ' + city.nodes[f].name], node(f, 20), 6, true); add('ho', 'ho', [SHORT[d]], node(d, 20), 6, true);
  }
  for (const n of [38, 41, 91, 20, 59, 9, 51, 50, 42, 69, 80]) add('pl' + n, 'pl', [city.nodes[n].name], n === 38 ? scene.screen(165, 1405, 112) : node(n, 14), 2, false);
  for (const [k, t] of tags) { t.e.hidden = !t.used; if (tags.size > 60 && !t.used) { t.e.remove(); tags.delete(k); } }
}

// ---------- the four user screens ----------
function device(id, title, parts) { $(id).replaceChildren(el('h2', '', title), ...parts.map((p) => (p instanceof Node ? p : el('div', p[0], p[1])))); }
function screens() {
  const { ps } = S, on = ps && !ps.done, a = ps?.amb, c = ps?.ctl, P = on ? c.points : [], eta = on ? c.eta || 0 : 0;
  $('scrnote').textContent = on ? 'These follow the trip that is running now.' : 'Start a trip on the Live control page. These screens fill in as it runs.';
  const nx = on ? a.ahead(1) : null;
  device('s1', 'Ambulance driver', on ? [['big', dist(a.link.len - a.s)], ['mid', nx ? (nx.name === a.link.name ? `Stay on ${nx.name}` : `Then take ${nx.name}`) : 'Hospital entrance ahead'], ['mid', P[0] ? `${TYPE[P[0].type]} in ${dist(P[0].dist)}. ${doing(P[0])}.` : 'Road is clear. Keep going.'], ['ft', `${Math.round(a.v * 3.6)} km/h, arriving in ${clock(eta)}`]] : [['big', ps?.done ? 'Arrived' : 'No trip'], ['mid', ps?.done ? 'Trip closed.' : 'Directions appear here during a trip.']]);
  let car = null, gap = 0;
  if (on) for (const li of a.route.slice(a.k, a.k + 3)) for (const lane of ps.world.lanes[li]) for (const v of lane) if (v.alert && !car) { const g = li === a.link.i ? v.s - a.s : a.link.len - a.s + v.s; if (g > 0) { car = v; gap = g; } }
  $('s2').classList.toggle('hot', !!car);
  device('s2', 'Driver of a connected vehicle', car ? [['big', 'Move left'], ['mid', `Ambulance ${dist(gap)} behind you. Leave space on your right.`], ['ft', `Sent only to vehicles just ahead. ${c.told.size} alerted so far.`]] : [['big', 'No alert'], ['mid', on ? 'You are not in the way, so nothing is shown.' : 'Drive normally.'], ['ft', on ? `${c.told.size} alerted so far on this trip` : '']]);
  const sg = el('div', 'sig');
  if (on) {
    const seen = new Set();
    for (const li of a.route.slice(a.k)) {
      const n = city.links[li].b, s = ps.world.sig[n]; if (!s || seen.has(n) || seen.size > 4) continue; seen.add(n);
      const g = ps.world.green(li), pl = c.plans.get(n), d = el('div'), i = el('i'); i.style.background = s.dead ? '#2c2230' : g ? '#1fa866' : '#e0323c';
      d.append(i, el('span', '', city.nodes[n].name), el('b', '', s.dead ? 'Failed' : pl?.id === 'signal' && pl.status === 'active' ? 'Priority' : pl?.id === 'signal' && pl.status !== 'done' ? 'Planned' : g ? 'Green' : 'Red')); sg.append(d);
    }
  }
  device('s3', 'Traffic control centre', on ? [sg, ['ft', 'Priority ends as soon as the ambulance has passed']] : [['big', 'Normal'], ['mid', 'All signals are on their usual timing.']]);
  const arr = new Date(Date.now() + eta * 1000);
  device('s4', 'Hospital and dispatch', on ? [['big', clock(eta)], ['mid', `until arrival at ${SHORT[a.dest]}, about ${arr.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`], ['mid', c.reroutes ? `Route changed ${c.reroutes === 1 ? 'once' : c.reroutes + ' times'}. Arrival time updated.` : 'On the original route'], ['ft', `${dist(a.remaining())} to go`]] : [['big', ps?.done ? 'Arrived' : 'Standing by'], ['mid', ps?.done ? `Journey time ${clock(ps.amb.time)}` : 'No ambulance on the way']]);
}

// ---------- layout, page routing, main loop ----------
function layout() {
  const r = $('stage').getBoundingClientRect(), wide = innerWidth > 820; if (!r.width) return;
  scene.resize(r.width, r.height, wide ? [$('left').offsetWidth + 12, $('right').offsetWidth + 12, 0, S.ps ? 95 : 0] : null);
  for (const t of tags.values()) t.w = 0;
}
addEventListener('resize', layout);
function route() {
  const v = { '#screens': 'screens', '#evidence': 'evidence', '#how': 'how' }[location.hash] || 'live'; S.view = v;
  for (const x of ['live', 'screens', 'evidence', 'how']) $(x).hidden = x !== v;
  document.querySelectorAll('nav a').forEach((a) => { if (a.hash === '#' + v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  scrollTo(0, 0); if (v === 'live') layout(); if (v === 'screens') screens(); if (v === 'evidence') initEvidence(cityJson, PICKUPS);
}
addEventListener('hashchange', route);

function advance(dt) {
  const { ps, twin } = S, holding = S.guide && S.guide.hold > 0 && S.speed > 0;
  const speed = !ps ? 2 : !S.speed ? 0 : ps.done && !twin.done ? 24 : holding ? Math.min(S.speed, 1.5) : S.speed; S.acc += dt * speed;
  for (let n = 0; S.acc >= DT; n++) {
    if (n > 14) { S.acc = 0; break; } S.acc -= DT;
    if (!ps) { S.world.step(DT); continue; }
    if (ps.done) ps.world.step(DT); else { ps.step(); afterStep(ps); }
    if (!twin.done) twin.step();
  }
}
function afterStep(ps) { // draw a message arc whenever a signal or junction is contacted
  for (const [n, pl] of ps.ctl.plans) if ((pl.id === 'signal' || pl.id === 'hold') && pl.status !== 'planned' && !pl.drawn) { pl.drawn = true; if (pl.status !== 'done' && S.view === 'live') scene.arc({ x: scene.amb.position.x, y: -scene.amb.position.z }, city.nodes[n]); }
  if (S.route !== ps.routeVersion || S.rk !== ps.amb.k) { S.route = ps.routeVersion; S.rk = ps.amb.k; S.redraw = true; }
}
let last = performance.now(), slow = 0; const times = [];
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; times.push(dt); if (times.length > 120) times.shift();
  guide(dt); advance(dt); const { ps, twin } = S;
  if (S.view === 'live') {
    if (S.redraw && ps) { S.redraw = false; scene.setRoute(ps.amb.route, ps.amb.k, twin.amb.route); }
    scene.update(ps ? ps.world : S.world, S.speed || !ps ? S.acc : 0, dt, ps, twin); scene.render(dt); labels();
  }
  slow += dt; if (slow > 0.25) { slow = 0; if (S.view === 'live') panels(); if (S.view === 'screens') screens(); if (ps?.done && twin.done && !S.ended) finish(); }
}
window.pathsync = { S, scene, city, fps: () => Math.round(times.length / times.reduce((a, b) => a + b, 0)) }; // for testing
setTimeout(() => { settle(); idle(); route(); layout(); scene.update(S.world, 0, 0.016); scene.overview(); if (!still) scene.flight.secs = 2.4; last = performance.now(); requestAnimationFrame(frame); $('load').remove(); }, 30);
