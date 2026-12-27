// Runs the full comparison and saves every result to data/evidence.json.   Usage: npm run evidence
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { readFileSync, writeFileSync } from 'node:fs'; import { cpus } from 'node:os';
import { City } from '../src/engine/city.js'; import { Trip } from '../src/engine/trip.js';
const FROM = [91, 41, 38, 20], DEST = 73, MODES = ['none', 'signal', 'alert', 'pathsync'];
if (isMainThread) {
  const jobs = [];
  for (const traffic of ['light', 'normal', 'heavy']) for (const from of FROM) for (let s = 101; s <= 110; s++) jobs.push({ set: traffic, traffic, from, seed: s, modes: MODES });
  for (const from of FROM.slice(0, 3)) for (let s = 201; s <= 210; s++) jobs.push({ set: 'blocked', traffic: 'normal', from, seed: s, modes: ['none', 'signal', 'pathsync'], block: true });
  for (const v of [0, 0.1, 0.35, 0.7, 1]) for (const from of FROM.slice(0, 3)) for (let s = 301; s <= 306; s++) jobs.push({ set: 'v2x' + v, traffic: 'heavy', from, seed: s, v2x: v, modes: v ? ['pathsync'] : ['none', 'signal', 'pathsync'] });
  const out = []; let next = 0, done = 0; const n = Math.max(2, cpus().length - 1); const t0 = Date.now();
  await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: 1 }); const feed = () => (next < jobs.length ? w.postMessage(jobs[next++]) : (w.terminate(), ok())); w.on('message', (r) => { out.push(r); if (++done % 20 === 0) console.log(done + '/' + jobs.length, ((Date.now() - t0) / 1000) | 0, 's'); feed(); }); w.on('error', no); feed(); })));
  out.sort((a, b) => a.set.localeCompare(b.set) || a.from - b.from || a.seed - b.seed); writeFileSync(new URL('../data/evidence.json', import.meta.url), JSON.stringify(out)); console.log('trips', out.reduce((a, r) => a + Object.keys(r.time).length, 0));
} else {
  const city = new City(JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url))));
  parentPort.on('message', (j) => {
    const world = Trip.settle(city, { seed: j.seed, traffic: j.traffic, v2x: j.v2x ?? 0.35 }), time = {}; let truth, sum;
    for (const mode of j.modes) { const t = new Trip(city, { seed: j.seed, from: j.from, dest: DEST, mode, world }); if (j.block) { const link = t.amb.route[t.amb.route.length >> 1]; while (t.t < 45) t.step(); t.event('block', { link }); } time[mode] = +t.run().toFixed(1); if (mode === 'none') truth = t; if (mode === 'pathsync') sum = t.summary(truth); }
    const r = (v, k = 1) => (v == null ? null : +v.toFixed(k)); parentPort.postMessage({ set: j.set, from: j.from, seed: j.seed, time, m: { lat: r(sum.latency, 0), resp: r(sum.response), warn: r(sum.warning, 0), ok: r(sum.success, 3), told: sum.reached, tp: sum.tp, fp: sum.fp, fn: sum.fn, rr: sum.reroutes, others: r(sum.others) } });
  });
}
