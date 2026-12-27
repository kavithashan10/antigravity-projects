// The 3D scale model of central Tiruchirappalli and everything that moves on it.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const COL = { sky: 0xecd3f1, ground: 0xe6d6ec, plinth: 0x3a1747, side: 0xf8f2fa, road: 0x4b3357, rail: 0xb9a3c4, water: 0x9fc3dc, park: 0xc9dcc0, magenta: 0xd73ad7, green: 0x1fa866, red: 0xe0323c, amber: 0xffab2e };
const LANE = 3.4, V = (x, y, z = 0) => new THREE.Vector3(x, z, -y);

export class CityScene {
  constructor(canvas, city) {
    this.city = city; this.cam = { mode: 'overview' }; this.arcs = []; this.view = new Map();
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color(COL.sky); s.fog = new THREE.Fog(COL.sky, 5200, 11000);
    this.camera = new THREE.PerspectiveCamera(30, 1, 5, 14000); this.camera.position.set(-1400, 3300, 4300);
    const o = (this.orbit = new OrbitControls(this.camera, canvas)); o.enableDamping = true; o.dampingFactor = 0.09; o.maxPolarAngle = 1.38; o.minDistance = 90; o.maxDistance = 7600; o.target.set(-300, 0, 100);
    s.add(new THREE.HemisphereLight(0xffffff, 0xc9a9d6, 2.1));
    const sun = (this.sun = new THREE.DirectionalLight(0xfff4ea, 2.0)); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const c = sun.shadow.camera; c.left = c.bottom = -900; c.right = c.top = 900; c.near = 100; c.far = 4000; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.2; s.add(sun, sun.target); this.shadowAt = new THREE.Vector3(1e9, 0, 0);
    this.buildGround(); this.buildBuildings(); this.buildRock(); this.buildVehicles(); this.buildSignals();
    this.amb = this.buildAmbulance(false); this.ghost = this.buildAmbulance(true); s.add(this.amb, this.ghost); this.amb.visible = this.ghost.visible = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL.magenta, transparent: true, depthWrite: false })); this.ring.renderOrder = 5; this.ring.visible = false; s.add(this.ring);
    this.blocks = new THREE.Group(); s.add(this.blocks); this.cones = new Map();
  }
  mat(color, o = {}) { return new THREE.MeshLambertMaterial({ color, ...o }); }
  ribbon(lines, y, out = []) { // lines: [{pts:[[x,y]], w, off}] -> flat strips
    for (const { pts, w, off = 0 } of lines) {
      const n = pts.length; if (n < 2) continue; let pl, pr;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const l = [pts[i][0] - dy * (off + w / 2), pts[i][1] + dx * (off + w / 2)], q = [pts[i][0] - dy * (off - w / 2), pts[i][1] + dx * (off - w / 2)];
        if (i) out.push(pl[0], y, -pl[1], pr[0], y, -pr[1], l[0], y, -l[1], l[0], y, -l[1], pr[0], y, -pr[1], q[0], y, -q[1]); pl = l; pr = q;
      }
    }
    return out;
  }
  flat(arr, color, o = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const n = new Float32Array(arr.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); const m = new THREE.Mesh(g, this.mat(color, { side: THREE.DoubleSide, ...o })); m.receiveShadow = true; this.scene.add(m); return m; }
  static pairs(a) { const p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i], a[i + 1]]); return p; }
  clip(list) { const [W, H] = this.city.json.size.map((v) => v / 2 - 4), out = []; for (const raw of list) { let cur = []; const p = CityScene.pairs(raw); for (let i = 0; i < p.length; i++) { const inside = Math.abs(p[i][0]) < W && Math.abs(p[i][1]) < H; if (inside) cur.push(p[i]); else { if (cur.length > 1) out.push(cur); cur = []; } } if (cur.length > 1) out.push(cur); } return out; }
  buildGround() {
    const j = this.city.json, [W, H] = j.size, s = this.scene;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), this.mat(COL.ground)); top.receiveShadow = true; s.add(top);
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, 90, H), this.mat(COL.plinth)); base.position.y = -45.6; s.add(base);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL.sky })); under.position.y = -92; s.add(under);
    const parks = []; for (const raw of j.parks) { const p = CityScene.pairs(raw).slice(0, -1); if (p.some((q) => Math.abs(q[0]) > W / 2 || Math.abs(q[1]) > H / 2)) continue; const v = p.map((q) => new THREE.Vector2(...q)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of t) parks.push(v[i].x, 0.25, -v[i].y); }
    if (parks.length) this.flat(parks, COL.park);
    this.flat(this.ribbon(this.clip(j.water).map((pts) => ({ pts, w: 16 })), 0.35), COL.water);
    this.flat(this.ribbon(this.clip(j.side).map((pts) => ({ pts, w: 5 })), 0.45), COL.side);
    this.flat(this.ribbon(this.clip(j.rail).map((pts) => ({ pts, w: 3 })), 0.6), COL.rail);
    const roads = [], marks = [];
    for (const l of this.city.links) { const w = l.lanes * LANE + 1.6; roads.push({ pts: l.pts, w, off: this.centre(l) }); if (l.rev >= 0 && !l.one) { if (l.i < l.rev) marks.push({ pts: l.pts, w: 0.35 }); } }
    const arr = this.ribbon(roads, 0.9); for (const n of this.city.nodes) { const R = Math.max(...n.in.map((i) => this.city.links[i].lanes * LANE + 2), 5); for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.2832, b = ((k + 1) / 14) * 6.2832; arr.push(n.x, 0.9, -n.y, n.x + Math.cos(a) * R, 0.9, -(n.y + Math.sin(a) * R), n.x + Math.cos(b) * R, 0.9, -(n.y + Math.sin(b) * R)); } }
    this.flat(arr, COL.road); this.flat(this.ribbon(marks, 1), 0xbfa8cb);
  }
  centre(l) { return l.one || l.rev < 0 ? 0 : (l.lanes * LANE) / 2; } // India drives on the left
  lateral(l, lane) { return this.centre(l) + ((l.lanes - 1) / 2 - lane) * LANE; }
  buildBuildings() {
    const bin = atob(this.city.json.buildings), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const d = new Int16Array(u8.buffer);
    // keep buildings off the drawn roads
    const cell = 24, taken = new Set(); for (const l of this.city.links) { const p = {}; for (let s = 0; s < l.len; s += 7) { this.city.at(l, s, p); const o = this.centre(l), x = p.x - Math.sin(p.h) * o, y = p.y + Math.cos(p.h) * o; taken.add(Math.round(x / 7) + ',' + Math.round(y / 7)); } }
    let tris = 0; for (let i = 0; i < d.length; i += 2 + d[i + 1] * 2) tris += d[i + 1] * 2 + d[i + 1] - 2;
    const pos = new Float32Array(tris * 9), nor = new Int8Array(tris * 9), col = new Uint8Array(tris * 9); let k = 0;
    const put = (x, y, z, nx, ny, nz, c) => { pos[k] = x; pos[k + 1] = z; pos[k + 2] = -y; nor[k] = nx * 127; nor[k + 1] = nz * 127; nor[k + 2] = -ny * 127; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2]; k += 3; };
    const roofs = [[255, 253, 255], [250, 243, 252], [244, 233, 248], [255, 246, 250]], base = [205, 180, 216], top = [246, 236, 250]; let n = 0; this.blocksDropped = 0;
    for (let i = 0; i < d.length; ) {
      const h = d[i] / 10, m = d[i + 1], p = []; for (let q = 0; q < m; q++) p.push([d[i + 2 + q * 2] / 5, d[i + 3 + q * 2] / 5]); i += 2 + m * 2; n++;
      let cx = 0, cy = 0, hit = false; for (const q of p) { cx += q[0] / m; cy += q[1] / m; if (taken.has(Math.round(q[0] / 7) + ',' + Math.round(q[1] / 7))) hit = true; } if (hit || Math.hypot(cx - 165, cy - 1405) < 105) { this.blocksDropped++; continue; }
      const roof = roofs[n % 4];
      for (let q = 0; q < m; q++) { const a = p[q], b = p[(q + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L; put(a[0], a[1], 0, nx, ny, 0, base); put(b[0], b[1], 0, nx, ny, 0, base); put(b[0], b[1], h, nx, ny, 0, top); put(a[0], a[1], 0, nx, ny, 0, base); put(b[0], b[1], h, nx, ny, 0, top); put(a[0], a[1], h, nx, ny, 0, top); }
      for (const t of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) for (const v of t) put(p[v][0], p[v][1], h, 0, 0, 1, roof);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, k), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, k), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, k), 3, true));
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; this.scene.add(mesh); this.buildingsDrawn = n - this.blocksDropped;
  }
  buildRock() { // Rockfort, 83 m high, with the temple on top
    const g = new THREE.ConeGeometry(105, 83, 22, 9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 41.5, f = y / 83, a = Math.atan2(p.getZ(i), p.getX(i)), r = (105 * Math.pow(1 - f, 0.55) * (0.86 + 0.14 * Math.sin(a * 3 + f * 5) + 0.06 * Math.sin(a * 7))) || 0; p.setXYZ(i, Math.cos(a) * Math.max(r, f > 0.95 ? 16 : 0), Math.min(y, 78), Math.sin(a) * Math.max(r, f > 0.95 ? 16 : 0) * 0.85); } const flat = g.toNonIndexed(); flat.computeVertexNormals();
    const rock = new THREE.Mesh(flat, this.mat(0xc7a3b4)); rock.position.copy(V(165, 1405)); rock.castShadow = rock.receiveShadow = true; this.scene.add(rock);
    for (const [w, h, y] of [[26, 8, 80], [17, 8, 87], [9, 12, 95]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), this.mat(0xfffaf4)); m.position.copy(V(165, 1405, y)); m.castShadow = true; this.scene.add(m); }
  }
  buildVehicles() {
    const B = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); const col = new Float32Array(g.attributes.position.count * 3).fill(c); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
    const shapes = { // x forward
      bike: [B(1.9, 0.7, 0.5, 0, 0.6, 0, 0.55), B(0.6, 0.9, 0.6, -0.1, 1.25, 0, 1)], auto: [B(2.8, 0.8, 1.4, 0, 0.7, 0, 1), B(2, 0.9, 1.35, -0.2, 1.5, 0, 0.75)],
      car: [B(4.2, 0.8, 1.75, 0, 0.75, 0, 1), B(2.2, 0.65, 1.55, -0.2, 1.45, 0, 0.6)], bus: [B(10.2, 2.5, 2.5, 0, 1.75, 0, 1), B(10.25, 0.7, 2.54, 0, 2.2, 0, 0.5)], truck: [B(5.4, 2.4, 2.3, -1.2, 1.8, 0, 1), B(1.9, 1.9, 2.2, 2.7, 1.4, 0, 0.7)],
    };
    this.inst = {}; const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const [k, g] of Object.entries(shapes)) { const cap = { bike: 3600, auto: 1600, car: 3000, bus: 520, truck: 340 }[k], im = new THREE.InstancedMesh(mergeGeometries(g), m, cap); im.frustumCulled = false; im.setColorAt(0, new THREE.Color()); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; this.scene.add(im); this.inst[k] = im; }
    this.tint = { plain: new THREE.Color(0xfbf6fd), conn: new THREE.Color(0xc9b2ff), told: new THREE.Color(COL.magenta), stop: new THREE.Color(COL.amber), bus: new THREE.Color(0xd9c7e4) };
  }
  buildSignals() {
    this.heads = []; for (const n of this.city.nodes) if (n.signal) for (const li of n.in) { const l = this.city.links[li], p = this.city.at(l, Math.max(0, l.len - 9)), o = this.centre(l) + (l.lanes * LANE) / 2 + 2.2; this.heads.push({ li, n: n.i, x: p.x - Math.sin(p.h) * o, y: p.y + Math.cos(p.h) * o }); }
    const g = mergeGeometries([new THREE.CylinderGeometry(0.28, 0.28, 6, 6).translate(0, 3, 0).toNonIndexed(), new THREE.SphereGeometry(1.5, 12, 8).translate(0, 7, 0).toNonIndexed()]); this.sigMesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), this.heads.length); this.sigMesh.frustumCulled = false; this.sigMesh.setColorAt(0, new THREE.Color()); this.scene.add(this.sigMesh); this.sc = { G: new THREE.Color(COL.green), Y: new THREE.Color(COL.amber), R: new THREE.Color(COL.red), D: new THREE.Color(0x2c2230) };
  }
  buildAmbulance(ghost) {
    const g = new THREE.Group(), M = (c, e) => ghost ? new THREE.MeshLambertMaterial({ color: 0x6d5a77, transparent: true, opacity: 0.8 }) : new THREE.MeshLambertMaterial({ color: c, emissive: e ?? 0 });
    const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = !ghost; g.add(b); return b; };
    const white = M(0xffffff, 0x555055), red = M(0xe0323c, 0x400808), dark = M(0x2a1a3a), mag = M(COL.magenta, 0x501050);
    box(3.7, 2.3, 2.3, -0.9, 1.85, 0, white); box(1.7, 1.25, 2.15, 1.75, 1.3, 0, white); const ws = box(0.9, 0.95, 2.0, 1.35, 2.15, 0, dark); ws.rotation.z = -0.35; box(0.5, 0.5, 2.1, 2.7, 0.95, 0, white);
    box(5.55, 0.34, 2.36, 0.05, 1.35, 0, red); box(3.72, 0.2, 2.34, -0.9, 1.78, 0, mag); for (const z of [1.17, -1.17]) { box(0.3, 0.95, 0.04, -1.2, 2.35, z, red); box(0.95, 0.3, 0.04, -1.2, 2.35, z, red); } box(1.1, 0.06, 0.34, -1, 3.03, 0, red); box(0.34, 0.06, 1.1, -1, 3.03, 0, red);
    const wh = new THREE.CylinderGeometry(0.42, 0.42, 2.4, 14).rotateX(Math.PI / 2); for (const x of [1.75, -1.85]) { const w = new THREE.Mesh(wh, dark); w.position.set(x, 0.45, 0); g.add(w); }
    if (!ghost) { const bl = new THREE.MeshBasicMaterial({ color: 0x3b7bff }), rd = new THREE.MeshBasicMaterial({ color: 0xff3048 }); box(0.4, 0.34, 0.95, 0.75, 3.15, 0.52, bl); box(0.4, 0.34, 0.95, 0.75, 3.15, -0.52, rd); g.userData = { bl, rd }; }
    return g;
  }
  setRoute(route, fromK, ghostRoute) {
    for (const k of ['routeMesh', 'ghostMesh']) if (this[k]) { this.scene.remove(this[k]); this[k].geometry.dispose(); this[k].material.dispose(); this[k] = null; } if (!route) return;
    const strip = (r, w, y, color, opacity) => { const m = this.flat(this.ribbon(r.map((i) => { const l = this.city.links[i]; return { pts: l.pts, w, off: this.centre(l) }; }), y), color); m.material.dispose(); m.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }); m.renderOrder = 2; return m; };
    if (ghostRoute && ghostRoute.some((x) => !route.includes(x))) this.ghostMesh = strip(ghostRoute, this.wide ? 12 : 2.6, 0.98, 0xb9a6c2, 1); this.routeMesh = strip(route.slice(fromK), this.wide ? 16 : 2.6, 1.02, COL.magenta, 1);
  }
  arc(from, to, color = COL.magenta) { const a = V(from.x, from.y, 8), b = V(to.x, to.y, 8), m = a.clone().add(b).multiplyScalar(0.5); m.y += a.distanceTo(b) * 0.28 + 20; const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 40, 2.2, 6), me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true })); this.scene.add(me); this.arcs.push({ me, t: 0, n: g.index.count }); }
  place(l, s, lat, out) { this.city.at(l, Math.min(s, l.len), out); out.x -= Math.sin(out.h) * lat; out.y += Math.cos(out.h) * lat; return out; }
  // Draw one world. frac = simulated seconds since its last step.
  update(world, frac, dt, trip, twin) {
    const dist = this.camera.position.distanceTo(this.orbit.target), k = 1 - Math.exp(-dt * 14), m = this._m ??= new THREE.Matrix4(), p = this._p ??= {}, T = this.tint, counts = { bike: 0, auto: 0, car: 0, bus: 0, truck: 0 };
    const sc = THREE.MathUtils.clamp(dist / 330, 1.25, 4), reset = this.drawn !== world; this.drawn = world; this.vscale = sc;
    for (const c of world.cars) {
      const im = this.inst[c.kind], i = counts[c.kind]; if (i >= im.instanceMatrix.count) continue; counts[c.kind]++;
      const l = this.city.links[c.link]; this.place(l, c.s - c.len / 2 + c.v * frac, this.lateral(l, c.lane) + c.aside * 1.7, p);
      let v = c.draw; if (!v || reset || Math.abs(v.x - p.x) + Math.abs(v.y - p.y) > 90) v = c.draw = { x: p.x, y: p.y, h: p.h }; else { v.x += (p.x - v.x) * k; v.y += (p.y - v.y) * k; let dh = p.h - v.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); v.h += dh * k; }
      const cs = Math.cos(v.h) * sc, sn = Math.sin(v.h) * sc, e = im.instanceMatrix.array, o = i * 16; e[o] = cs; e[o + 1] = 0; e[o + 2] = -sn; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = sc; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = sn; e[o + 9] = 0; e[o + 10] = cs; e[o + 11] = 0; e[o + 12] = v.x; e[o + 13] = 1; e[o + 14] = -v.y; e[o + 15] = 1;
      const col = c.alert ? T.told : c.v < 0.6 ? T.stop : world.connected(c) ? T.conn : c.kind === 'bus' ? T.bus : T.plain, a = im.instanceColor.array; a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b;
    }
    for (const kind in counts) { const im = this.inst[kind]; im.count = counts[kind]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    const hs = THREE.MathUtils.clamp(dist / 520, 1, 4.6); this.heads.forEach((h, i) => { const s = world.sig[h.n], st = s.dead ? 'D' : !this.city.nodes[h.n].phases[s.phase].links.includes(h.li) ? 'R' : s.state; m.makeScale(hs, hs, hs); m.setPosition(h.x, 0, -h.y); this.sigMesh.setMatrixAt(i, m); this.sigMesh.setColorAt(i, this.sc[st]); }); this.sigMesh.instanceMatrix.needsUpdate = this.sigMesh.instanceColor.needsUpdate = true;
    const as = THREE.MathUtils.clamp(dist / 125, 1.9, 22), put = (g, t, scale) => { g.visible = !!t; if (!t) return; const a = t.amb, l = a.link; this.place(l, a.s + (t.done ? 0 : a.v * frac), this.lateral(l, Math.min(a.lane, l.lanes - 1)), p); const v = g.userData.at; if (!v || g.userData.trip !== t) { g.userData.at = { x: p.x, y: p.y, h: p.h }; g.userData.trip = t; } else { v.x += (p.x - v.x) * k; v.y += (p.y - v.y) * k; const dh = p.h - v.h; v.h += Math.atan2(Math.sin(dh), Math.cos(dh)) * k * 0.6; } const q = g.userData.at; g.position.set(q.x, 1.2, -q.y); g.rotation.y = q.h; g.scale.setScalar(scale); };
    put(this.ghost, twin, as * 0.92); put(this.amb, trip, as); const now = performance.now(); if (trip) { const f = Math.floor(now / 160) % 2; this.amb.userData.bl.color.setHex(f ? 0x3b7bff : 0xdfe9ff); this.amb.userData.rd.color.setHex(f ? 0xffd9de : 0xff3048); }
    const lw = dist > 1500; if (trip && lw !== this.wide) { this.wide = lw; this.rebuild?.(); }
    const next = trip?.ctl.points?.[0]; this.ring.visible = !!next && !trip.done; if (next) { const n = this.city.nodes[next.node], w = (now / 1100) % 1; this.ring.position.set(n.x, 2, -n.y); this.ring.scale.setScalar((14 + w * 26) * Math.max(1, dist / 900)); this.ring.material.opacity = 1 - w; }
    for (const [li, b] of world.blocks) if (!this.cones.has(li)) { const g = new THREE.Group(), l = this.city.links[li]; this.place(l, b.s, this.centre(l), p); const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, l.lanes * LANE + 3), this.mat(COL.red, { emissive: 0x500008 })); bar.position.y = 3; const tr = new THREE.Mesh(new THREE.BoxGeometry(9, 3.2, 3), this.mat(COL.amber)); tr.position.set(7, 2, 1); tr.rotation.y = 0.9; g.add(bar, tr); g.position.set(p.x, 1, -p.y); g.rotation.y = p.h; this.blocks.add(g); this.cones.set(li, g); } if (!world.blocks.size && this.cones.size) { this.blocks.clear(); this.cones.clear(); } for (const g of this.cones.values()) g.scale.setScalar(Math.max(1, dist / 500));
    for (let i = this.arcs.length - 1; i >= 0; i--) { const a = this.arcs[i]; a.t += dt; const f = a.t / 1.3; a.me.geometry.setDrawRange(0, Math.floor(Math.min(1, f * 2) * 40) * 36); a.me.material.opacity = f < 0.6 ? 1 : Math.max(0, 1 - (f - 0.6) / 0.4); if (f >= 1) { this.scene.remove(a.me); a.me.geometry.dispose(); this.arcs.splice(i, 1); } }
  }
  fly(target, offset, secs = 1.6) { this.flight = { t: 0, secs: this.still ? 0.01 : secs, a: this.orbit.target.clone(), b: target, pa: this.camera.position.clone().sub(this.orbit.target), pb: offset }; }
  overview() { this.cam.mode = 'overview'; const k = Math.max(1, 1.5 / this.camera.aspect); this.fly(V(-640, -60), new THREE.Vector3(-600, 4150, 4350).multiplyScalar(k)); }
  follow(near) { this.cam.mode = 'follow'; this.fly(this.amb.position.clone(), near ? new THREE.Vector3(-85, 105, 150) : new THREE.Vector3(-210, 350, 400)); }
  render(dt) {
    const o = this.orbit, f = this.flight;
    if (f) { f.t += dt / f.secs; const e = f.t >= 1 ? 1 : 1 - Math.pow(1 - f.t, 3); const b = this.cam.mode === 'follow' ? this.amb.position : f.b; o.target.lerpVectors(f.a, b, e); this.camera.position.copy(o.target).add(f.pa.clone().lerp(f.pb, e)); if (f.t >= 1) this.flight = null; }
    else if (this.cam.mode === 'follow' && this.amb.visible) { const d = this.amb.position.clone().sub(o.target); d.y = 0; o.target.add(d); this.camera.position.add(d); }
    o.update(); const far = this.camera.position.distanceTo(o.target), half = THREE.MathUtils.clamp(far * 1.15, 420, 3300), sh = this.sun.shadow.camera;
    if (Math.abs(half - sh.right) > sh.right * 0.3) { sh.left = sh.bottom = -half; sh.right = sh.top = half; sh.far = 9000; this.sun.shadow.normalBias = half / 700; sh.updateProjectionMatrix(); this.shadowAt.x = 1e9; } // sharper shadows up close, whole city from afar
    if (o.target.distanceTo(this.shadowAt) > half * 0.18) { this.shadowAt.copy(o.target); this.sun.target.position.copy(o.target); this.sun.position.copy(o.target).add(new THREE.Vector3(-2400, 4000, -1900)); this.renderer.shadowMap.needsUpdate = true; }
    this.renderer.render(this.scene, this.camera);
  }
  resize(w, h, inset) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; if (inset) this.camera.setViewOffset(w, h, -(inset[0] - inset[1]) / 2, -(inset[2] - inset[3]) / 2, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); this.w = w; this.h = h; }
  screen(x, y, z = 0) { const v = V(x, y, z).project(this.camera); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, on: v.z < 1 }; }
  pickNode(px, py) { let b = -1, d = 34; for (const n of this.city.nodes) { const p = this.screen(n.x, n.y); const q = Math.hypot(p.x - px, p.y - py); if (p.on && q < d) { d = q; b = n.i; } } return b; }
}
