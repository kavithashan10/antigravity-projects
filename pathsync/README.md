# PathSync working model

A working model of PathSync, the adaptive emergency traffic coordination layer by Aegis Mobility. It runs a live traffic simulation on the real road network of central Tiruchirappalli and lets PathSync guide an ambulance through it, next to an identical trip without coordination.

## Run it

Open `index.html` in Chrome or Edge. It is one file and works without internet.

For a 2-minute presentation, choose **Play guided demo**. It tells the same story every time: start, prediction, targeted alert, blocked road and new route, reassessment.

## What is inside

| Path | What it does |
|---|---|
| `src/engine/world.js` | Traffic: every vehicle, queue and signal |
| `src/engine/ambulance.js` | How the ambulance moves and how drivers give way |
| `src/engine/coordinator.js` | **The PathSync decision engine.** Also the two comparison systems |
| `src/engine/trip.js` | One trip, the disruption events and the measurements |
| `src/scene.js`, `src/main.js`, `src/evidence.js`, `src/page.html` | 3D city, controls, charts, layout |
| `data/evidence.json` | Every saved trial result shown on the Evidence page |
| `test/` | Automated tests and the traffic speed calibration |

## Commands

```
npm install
npm run build      build index.html
npm test           run the automated tests (about 1 minute)
npm run evidence   repeat all 696 trips (about 8 minutes)
npm start          preview at http://127.0.0.1:4326
```

## Assumptions to be ready to explain

- Traffic is simulated. No live feed, signal controller or vehicle is connected.
- Major junctions are assumed to have signals, because OpenStreetMap lists very few here.
- How fast drivers react to a siren (2 to 8 s) or an in-car alert (1.2 s) is an estimate. So is the 90 s a fully blocked one-way road holds an ambulance.
- All systems start on the same route, chosen from live traffic as ordinary navigation would.
- The comparison systems are given a fair chance: signal priority asks for green from 300 m out, and ordinary navigation hears about a closed road after two minutes.
- Heavy traffic was calibrated to the 11 to 20 km/h peak-hour speeds reported for the city by Down To Earth.

## Data

Roads, buildings, railway, canals and parks © OpenStreetMap contributors, under the Open Database Licence. To refresh, download the same area from Overpass and run `node tools/build-city.mjs <file>`.
