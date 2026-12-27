// The Evidence page: charts from the saved trial run, plus live trials in a worker.
import runs from '../data/evidence.json';
import workerSrc from 'virtual:worker';

const $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const MODE = { pathsync: ['PathSync', '#d73ad7'], signal: ['Signal priority only', '#2f6fb7'], alert: ['Vehicle alerts only', '#a86400'] };
const SETS = [['light', 'Light traffic'], ['normal', 'Normal traffic'], ['heavy', 'Heavy traffic'], ['blocked', 'Road blocked during the trip']];
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
const clock = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const saved = (r, m) => (1 - r.time[m] / r.time.none) * 100;
const of = (s) => runs.filter((r) => r.set === s);
const sv = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const i in a) e.setAttribute(i, a[i]); e.append(...k); return e; };
const p = (text) => { const e = document.createElement('p'); e.className = 'note'; e.textContent = text; return e; };
let started = false, worker, live = [];

function tip(e, text) {
  const t = $('tip'); t.hidden = !text; if (!text) return; t.textContent = text;
  t.style.left = Math.min(innerWidth - 270, e.clientX + 14) + 'px'; t.style.top = e.clientY + 14 + 'px';
}
const hover = (node, text) => { node.onpointermove = (e) => tip(e, text); node.onpointerleave = () => tip(); return node; };

// One dot per trip, with a line at the middle result
function strip(box, title, sub, rows, modes, places) {
  box.classList.add('chart'); box.replaceChildren(); if (title) { const h = document.createElement('h3'); h.textContent = title; box.append(h); } box.append(p(sub)); if (!rows.length) return;
  const all = modes.flatMap((m) => rows.map((r) => saved(r, m))), lo = Math.min(-10, Math.floor(Math.min(...all) / 10) * 10), hi = Math.max(50, Math.ceil(Math.max(...all) / 10) * 10);
  const W = Math.max(280, box.clientWidth), L = 140, R = 48, rh = 46, H = modes.length * rh + 26, x = (v) => L + ((v - lo) / (hi - lo)) * (W - L - R);
  const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': modes.map((m) => `${MODE[m][0]}: middle saving ${med(rows.map((r) => saved(r, m))).toFixed(0)}%`).join('. ') });
  for (let v = Math.ceil(lo / 20) * 20; v <= hi; v += 20) s.append(sv('line', { x1: x(v), x2: x(v), y1: 4, y2: H - 22, stroke: v ? '#eadfed' : '#8d7897' }), sv('text', { x: x(v), y: H - 5, 'text-anchor': 'middle' }, v + '%'));
  modes.forEach((m, i) => {
    const y = i * rh + 25, vals = rows.map((r) => saved(r, m)), md = med(vals); s.append(sv('text', { x: 0, y: y + 5, class: 'h' }, MODE[m][0]));
    rows.forEach((r, k) => s.append(hover(sv('circle', { cx: x(vals[k]), cy: y + (((k * 7) % 11) - 5) * 2.1, r: 4.2, fill: MODE[m][1], 'fill-opacity': 0.5, stroke: '#fff', 'stroke-width': 0.6 }), `${places[r.from] || 'Trial'}: ${clock(r.time[m])}, compared with ${clock(r.time.none)} with no coordination`)));
    s.append(sv('line', { x1: x(md), x2: x(md), y1: y - 17, y2: y + 17, stroke: '#272525', 'stroke-width': 2.5 }), sv('text', { x: W, y: y + 5, 'text-anchor': 'end', class: 'h' }, md.toFixed(0) + '%'));
  });
  box.append(s);
}
function connectedChart(box) {
  const key = (r) => r.from + '-' + r.seed, base = new Map(of('v2x0').map((r) => [key(r), r.time])), sig = med(of('v2x0').map((r) => saved(r, 'signal')));
  const pts = [0, 0.1, 0.35, 0.7, 1].map((v) => [v, med(of('v2x' + v).map((r) => (1 - r.time.pathsync / base.get(key(r)).none) * 100))]);
  const W = Math.max(280, box.clientWidth), H = 250, L = 42, R = 14, T = 20, B = 46, top = Math.ceil((Math.max(...pts.map((q) => q[1]), sig) + 4) / 5) * 5, x = (v) => L + v * (W - L - R), y = (v) => T + (1 - v / top) * (H - T - B);
  const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Time saved by share of connected vehicles. ' + pts.map((q) => `${q[0] * 100}% connected, ${q[1].toFixed(0)}% saved`).join('. ') });
  for (let v = 0; v <= top; v += 5) s.append(sv('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v ? '#eadfed' : '#8d7897' }), sv('text', { x: L - 7, y: y(v) + 5, 'text-anchor': 'end' }, v + '%'));
  for (const v of [0, 0.25, 0.5, 0.75, 1]) s.append(sv('text', { x: x(v), y: H - 25, 'text-anchor': v === 1 ? 'end' : 'middle' }, v * 100 + '%'));
  s.append(sv('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle' }, 'Share of vehicles that are connected'), sv('line', { x1: L, x2: W - R, y1: y(sig), y2: y(sig), stroke: MODE.signal[1], 'stroke-width': 2, 'stroke-dasharray': '6 5' }), sv('text', { x: W - R, y: y(sig) + 19, 'text-anchor': 'end', class: 'h' }, `Signal priority only, ${sig.toFixed(0)}%`), sv('polyline', { points: pts.map((q) => x(q[0]) + ',' + y(q[1])).join(' '), fill: 'none', stroke: MODE.pathsync[1], 'stroke-width': 2.5 }));
  pts.forEach((q, i) => {
    s.append(hover(sv('circle', { cx: x(q[0]), cy: y(q[1]), r: 6, fill: MODE.pathsync[1], stroke: '#fff', 'stroke-width': 2 }), `${q[0] * 100}% connected: ${q[1].toFixed(1)}% saved`));
    if (i !== 1) s.append(sv('text', { x: x(q[0]) + (i ? 0 : 4), y: y(q[1]) - 12, class: 'h', 'text-anchor': i === 4 ? 'end' : i ? 'middle' : 'start' }, (i ? '' : 'PathSync ') + q[1].toFixed(0) + '%'));
  });
  box.classList.add('chart'); box.replaceChildren(p(`Journey time saved in heavy traffic. Middle of ${of('v2x0').length} trips at each point.`), s);
}
export function initEvidence(cityJson, places) {
  const main = runs.filter((r) => ['light', 'normal', 'heavy'].includes(r.set)), bl = of('blocked'), wins = main.filter((r) => r.time.pathsync < r.time.none).length, sw = main.filter((r) => r.time.pathsync < r.time.signal).length;
  $('evh').textContent = `PathSync was faster in ${wins} of ${main.length} simulated trips`;
  $('evp').textContent = `The middle saving was ${med(main.map((r) => saved(r, 'pathsync'))).toFixed(0)}% of the journey, and ${med(bl.map((r) => saved(r, 'pathsync'))).toFixed(0)}% when a road was blocked on the way. Compared with signal priority alone, the closest system in use today, it was faster in ${sw} of ${main.length}.`;
  $('evkey').replaceChildren(...Object.values(MODE).map(([n, c]) => { const s = document.createElement('span'), i = document.createElement('i'); i.style.background = c; s.append(i, n); return s; }));
  $('evcharts').replaceChildren(); for (const [k, t] of SETS) { const d = document.createElement('div'); $('evcharts').append(d); strip(d, t, `${of(k).length} trips`, of(k), k === 'blocked' ? ['pathsync', 'signal'] : ['pathsync', 'signal', 'alert'], places); }
  connectedChart($('v2xc'));
  const M = [...main, ...bl].map((r) => r.m), m = (k) => med(M.map((x) => x[k]).filter((v) => v != null)), sum = (k) => main.reduce((a, r) => a + r.m[k], 0), tp = sum('tp'), fn = sum('fn'), fp = sum('fp'), pct = (a, b) => `${Math.round((a / b) * 100)}% (${a} of ${b})`;
  $('mt').innerHTML = [['Message delay, sent to received', Math.round(m('lat')) + ' ms'], ['Warning distance', Math.round(m('warn')) + ' m'], ['Response time, request to effect', m('resp').toFixed(1) + ' s'], ['Real conflicts predicted', pct(tp, tp + fn)], ['Predictions that were right', pct(tp, tp + fp)], ['Messages delivered, per attempt', (m('ok') * 100).toFixed(0) + '%'], ['Vehicles alerted per trip', Math.round(m('told'))], ['Change in waiting for all other traffic', M.some((x) => x.others != null) ? (m('others') > 0 ? '+' : '') + m('others').toFixed(1) + '%' : 'Being measured']].map(([a, b]) => `<tr><td>${a}</td><td class="n"><b>${b}</b></td></tr>`).join('') + '<tr><td colspan="2" class="note">Middle values. A real conflict is a junction where the uncoordinated ambulance lost 5 seconds or more.</td></tr>';
  $('evt').innerHTML = '<tr><th>Middle journey time</th><th class="n">Trips</th><th class="n">No coordination</th><th class="n">Alerts only</th><th class="n">Signal priority only</th><th class="n">PathSync</th></tr>' + SETS.map(([k, t]) => { const q = of(k), c = (v) => (q[0].time[v] == null ? 'Not run' : clock(med(q.map((r) => r.time[v])))); return `<tr><td>${t}</td><td class="n">${q.length}</td><td class="n">${c('none')}</td><td class="n">${c('alert')}</td><td class="n">${c('signal')}</td><td class="n"><b>${c('pathsync')}</b></td></tr>`; }).join('');
  if (live.length) drawLive(places, 0); if (started) return; started = true;
  for (const [v, t] of Object.entries(places)) $('tf').append(new Option(t, v));
  let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => !$('evidence').hidden && initEvidence(cityJson, places), 200); });
  $('trun').onclick = () => {
    if (!worker) { worker = new Worker(URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }))); worker.postMessage({ city: cityJson }); }
    const n = +$('tn').value, from = +$('tf').value; live = []; $('trun').disabled = true; $('tout').replaceChildren(p(`Running trial 1 of ${n}`));
    worker.onerror = () => { $('tout').replaceChildren(p('The trials could not start in this browser. Reload the page and try again.')); $('trun').disabled = false; };
    worker.onmessage = ({ data: d }) => { if (d.end) { $('trun').disabled = false; return; } live.push({ time: d.time, from }); drawLive(places, n); };
    worker.postMessage({ n, from, traffic: $('tt').value, seed: 10000 + Math.floor(Math.random() * 1e6) });
  };
}
function drawLive(places, n) {
  const w = live.filter((r) => r.time.pathsync < r.time.none).length;
  strip($('tout'), `PathSync faster in ${w} of ${live.length}`, n && live.length < n ? `Running trial ${live.length + 1} of ${n}` : 'Journey time saved compared with no coordination', live, ['pathsync', 'signal', 'alert'], places);
}
