// Runs trials off the main thread so the page stays smooth.
import { City } from './engine/city.js';
import { Trip } from './engine/trip.js';

let city;
onmessage = ({ data: d }) => {
  if (d.city) { city = new City(d.city); return; }
  for (let i = 0; i < d.n; i++) {
    const seed = d.seed + i, world = Trip.settle(city, { seed, traffic: d.traffic }), time = {};
    for (const mode of ['none', 'signal', 'alert', 'pathsync']) time[mode] = new Trip(city, { seed, from: d.from, dest: 73, mode, world }).run();
    postMessage({ time, i });
  }
  postMessage({ end: 1 });
};
