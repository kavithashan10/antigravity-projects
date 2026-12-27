// Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { City } from '../src/engine/city.js'; import { World } from '../src/engine/world.js'; import { Trip } from '../src/engine/trip.js';
const city = new City(JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url))));
const HOSP = 73, go = (o, ev) => { const t = new Trip(city, { dest: HOSP, ...o }); if (ev) { while (t.t < 45) t.step(); ev(t); } t.run(2000); return t; };
const mid = (t) => t.amb.route[t.amb.route.length >> 1];

test('every junction can reach every hospital', () => { for (const h of [73, 26, 89]) for (const n of city.nodes) if (n.i !== h) assert.ok(city.route(n.i, h, (l) => l.len), `${n.i} to ${h}`); });
test('two forks of one world stay identical, so comparisons are fair', () => { const a = Trip.settle(city, { seed: 4 }), b = a.fork(), c = a.fork(); for (let i = 0; i < 400; i++) { b.step(0.25); c.step(0.25); } assert.deepEqual(b.cars.map((x) => [x.link, x.s]), c.cars.map((x) => [x.link, x.s])); });
test('vehicles never overlap or leave their road', () => { const w = new World(city, { seed: 2, traffic: 'heavy' }); for (let i = 0; i < 800; i++) w.step(0.25); for (const l of city.links) for (const arr of w.lanes[l.i]) arr.forEach((c, i) => { assert.ok(c.s >= 0 && c.s <= l.len + 0.01); if (i) assert.ok(arr[i - 1].s - arr[i - 1].len - c.s > -0.35, `overlap on ${l.i}`); }); });
test('conflicting approaches are never green together, even during priority', () => {
  const t = new Trip(city, { seed: 1, from: 41, dest: HOSP }); const last = new Map();
  while (!t.done && t.t < 900) { t.step(); for (const n of city.nodes) { const s = t.world.sig[n.i]; if (!s) continue; const green = n.in.filter((l) => t.world.green(l)); assert.ok(green.length <= 2); const p = last.get(n.i); if (s.state === 'G') { if (p && p.phase !== s.phase) assert.ok(t.world.t - p.t >= 4.9, 'yellow and all-red were skipped'); last.set(n.i, { phase: s.phase, t: t.world.t }); } } }
});
test('PathSync is faster than no coordination, and on average faster than signal priority alone', () => {
  let none = 0, sig = 0, ps = 0, wins = 0; for (let s = 21; s <= 28; s++) { const world = Trip.settle(city, { seed: s, traffic: 'heavy' }), o = { seed: s, from: 41, world }; const a = go({ ...o, mode: 'none' }), b = go({ ...o, mode: 'signal' }), c = go({ ...o, mode: 'pathsync' }); none += a.amb.time; sig += b.amb.time; ps += c.amb.time; wins += c.amb.time < a.amb.time; }
  assert.ok(wins >= 7, `wins ${wins}/8`); assert.ok(ps < sig && sig < none, `${ps} ${sig} ${none}`);
});
test('a blocked road triggers a new route before arrival', () => { const t = go({ seed: 3, from: 41 }, (t) => t.event('block', { link: mid(t) })); assert.ok(t.done); assert.ok(t.ctl.reroutes >= 1); assert.ok(!t.amb.trail.some((l) => t.world.blocks.has(l)), 'drove into the blockage'); });
test('a failed signal changes the intervention to early coordination', () => { const t = new Trip(city, { seed: 3, from: 41, dest: HOSP }); const n = t.amb.route.map((l) => city.links[l].b).filter((x) => city.nodes[x].signal)[4]; t.event('dark', { node: n }); let saw = false; while (!t.done && t.t < 900) { t.step(); if (t.ctl.plans.get(n)?.id === 'hold') saw = true; } assert.ok(t.done && saw); });
test('losing the network does not stop it: nearby signals are still reached by direct radio', () => { const t = go({ seed: 5, from: 41 }, (t) => t.event('cut')); assert.ok(t.done); assert.ok(t.ctl.log.some((x) => x.kind === 'coordinate' && x.t > 46 && x.t < 104)); });
test('it still works with no connected vehicles at all', () => { const o = { seed: 6, from: 41, v2x: 0, traffic: 'heavy' }; const a = go({ ...o, mode: 'none' }), b = go({ ...o, mode: 'pathsync' }); assert.equal(b.ctl.told.size, 0); assert.ok(b.amb.time < a.amb.time); });
