import { readFileSync } from 'node:fs'; import { City } from '../src/engine/city.js'; import { World } from '../src/engine/world.js';
const city = new City(JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url))));
for (const d of [9.5, 15, 20, 26, 32, 38]) { const w = new World(city, { seed: 3, traffic: d }); const out = []; const T0 = Date.now();
  for (let m = 0; m < 10; m++) { for (let i = 0; i < 240; i++) w.step(0.25); let v = 0, n = 0, st = 0; for (const c of w.cars) if (city.links[c.link].rank >= 3) { v += c.v; n++; st += c.v < 0.5; } out.push((v / n * 3.6).toFixed(1) + '/' + (st / n).toFixed(2)); }
  console.log(d, w.cars.length, 'km/h / share stopped per minute:', out.join(' '), ((Date.now() - T0) / 2400).toFixed(2) + 'ms/step'); }
