// The live scene: Blender's model and animation, with water, earth, stones and weather shaders on top.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import glb from '../assets/model.glb';
import soil from '../assets/tex-soil.webp'; import sand from '../assets/tex-sand.webp'; import rock from '../assets/tex-rock.webp';
import silt from '../assets/tex-silt.webp'; import fields from '../assets/tex-fields.webp';
import { GROUND, EARTH } from './glsl.js';

export const FPS = 24;
const R0 = 564.19;
export const shore = (t) => R0 * 0.9945 * (1 + 0.075 * Math.cos(2 * t + 0.45) + 0.05 * Math.cos(3 * t + 1.3) + 0.022 * Math.cos(5 * t + 2.1));
const dropJS = (d) => { if (d <= 0) return 0; const f = (x) => (x <= 0 ? 0 : x < 80 ? (x * x) / 160 : x - 40); return Math.min(152.4, (f(d) - f(d - 304.8)) / 2); };
export const toY = (m) => (m < 0 ? m * 1.5 : m) * 0.1;
const landH = (x, y, d) => { let k = Math.min(1, d / 120); k = k * k * (3 - 2 * k); return 2.5 * Math.min(1, d / 14) + k * (7 * Math.sin(x / 190 + 1) * Math.cos(y / 170) + 4 * Math.sin((x + y) / 95) + 5); };
// Blender plan position (metres) -> scene position on the ground
export function groundAt(xm, ym, dig = 0) {
  const r = Math.hypot(xm, ym), t = Math.atan2(ym, xm), d = shore(t) - r;
  const m = d < 0 ? landH(xm, ym, -d) : -Math.min(3, d / 5) - dig * dropJS(d - 100.24);
  return { x: xm * 0.1, y: toY(m), z: -ym * 0.1, d };
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function noiseTexture() {
  const d = new Uint8Array(65536), r = rng(1234); for (let i = 0; i < 65536; i++) d[i] = r() * 256;
  const t = new THREE.DataTexture(d, 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
function rippleTexture() {
  const S = 256, h = new Float32Array(S * S), r = rng(51), w = [];
  while (w.length < 26) { const a = r() * 6.283, f = 2 + Math.floor(r() * 10), x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f); if (x || y) w.push([x, y, r() * 6.283, 1 / Math.hypot(x, y)]); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0; for (const q of w) v += Math.sin(6.28318 * (q[0] * x + q[1] * y) / S + q[2]) * q[3]; h[y * S + x] = v; }
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * 2.4, b = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * 2.4, l = 1 / Math.hypot(a, b, 1), i = (y * S + x) * 4;
    d[i] = (-a * l * 0.5 + 0.5) * 255; d[i + 1] = (-b * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export async function createWorld({ renderer, scene, low }) {
  const tl = new THREE.TextureLoader();
  const tex = async (u) => { const t = await tl.loadAsync(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const [tSoil, tSand, tRock, tSilt, tFields] = await Promise.all([soil, sand, rock, silt, fields].map(tex));
  const U = {
    uDig: { value: 0 }, uTrench: { value: 0 }, uFill: { value: 0 }, uLevel: { value: 0 }, uTime: { value: 0 }, uTable: { value: -42 }, uDark: { value: 0 }, uStorm: { value: 0 }, uFlow: { value: 0 },
    tSoil: { value: tSoil }, tSand: { value: tSand }, tRock: { value: tRock }, tSilt: { value: tSilt }, tFields: { value: tFields }, tRipple: { value: rippleTexture() },
    uPx: { value: 1 }, uRain: { value: 0 }, uBub: { value: 0 }, uPlan: { value: 0 }, tNoise: { value: noiseTexture() },
  };
  const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  const root = gltf.scene, N = {};
  root.traverse((o) => { N[o.name] = o; });

  // ---------- ground and cut materials ----------
  const patch = (mat, key, colour) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 zone; varying float vD; varying vec3 vP; varying vec3 vNw;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vP = transformed; vNw = normalize(mat3(modelMatrix) * objectNormal); vD = (zone.x - 0.5) * 2000.0;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vD; varying vec3 vP; varying vec3 vNw;\n${GROUND}${EARTH}`)
        .replace('#include <map_fragment>', colour).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;');
      if (key === 'land') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vD > 96.0) { float sl = 1.5 * uDig * (drop(vD - IN_CORE + 3.0) - drop(vD - IN_CORE - 3.0)) / 6.0; vec2 o = normalize(vP.xz + 1e-4); vec2 j = vec2(vn(vP.xz * 1.3), vn(vP.xz * 1.3 + 40.0)) - 0.5;
          normal = normalize((viewMatrix * vec4(normalize(vec3(-sl * o.x + j.x * 0.16, 1.0, -sl * o.y + j.y * 0.16)), 0.0)).xyz); }`);
    };
    return mat;
  };
  const land = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), 'land', `
    float gR = 0.96; float m = toM(vP.y); vec2 w = vP.xz; vec3 g; float n = vn(w * 0.9); float under = uLevel - m; bool lost = under > 105.0 && uLevel > -150.0;
    if (lost) g = vec3(0.05); else
    if (vD < 2.0 + n * 2.0) {
      vec3 f = texture2D(tFields, w / 42.0 + 0.13).rgb; float l = dot(f, vec3(.3, .6, .1));
      g = mix(vec3(l), f, 0.92) * vec3(0.98, 0.95, 0.80) * 1.22;
      vec3 bank = c3(190., 150., 108.) * det(tSand, w * 0.13, 0.209);
      g = mix(g, c3(108., 122., 72.) * (0.75 + 0.5 * vn(w * 2.0)), smoothstep(-46.0, -26.0, vD) * 0.75);
      g = mix(g, bank, smoothstep(-17.0, -7.0, vD + n * 5.0));
      float path = smoothstep(1.6, 0.8, abs(vD + 30.0 + 4.0 * sin(w.x * 0.11)) * 0.5); g = mix(g, c3(176., 112., 76.), path * 0.85);
    } else {
      vec3 siltC = c3(138., 116., 84.) * det(tSilt, w * 0.12, 0.072);
      vec3 sandC = c3(222., 192., 140.) * det(tSand, w * 0.16, 0.209);
      g = siltC;
      g = mix(g, sandC, smoothstep(85.0, 86.0, vD) * (1.0 - smoothstep(100.0, 101.5, vD)) * max(uDig, 0.25));
      if (vD > 45.0 && vD < 85.0 && uTrench > 0.02) { if (m < -3.5) { float an = atan(w.y, w.x); g = strata(m, vec2(an * length(w), vP.y), an * 24.0) * 0.8; } }
      if (vD > 100.2) { vec3 s = strata(m, w, w.x + w.y * 0.7); g = mix(g, s, smoothstep(0.0, 4.0, -m - 3.0)); }
    }
    // looking down through water: colour is absorbed with depth
    if (under > 0.0 && uLevel > -150.0) { g *= mix(vec3(1.0), vec3(0.50, 0.72, 0.72), min(1.0, under * 0.4)); g = mix(g, vec3(0.012, 0.085, 0.10), 1.0 - exp(-under / 34.0)); gR = 0.6; }
    g *= mix(1.0, 0.55, uDark);
    diffuseColor.rgb = g;`);
  const cut = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), 'cut', `
    float gR = 0.95; float m = toM(vP.y); vec3 g = strata(m, vP.xy, vP.x);
    float below = -m - 3.0;
    if (vD > 85.0 && vD < 100.2 && below < 30.5 && uTrench > 0.01) g = mix(g, c3(226., 194., 142.) * det(tSand, vP.xy * 0.2, 0.209) * (0.94 + 0.1 * vn(vP.xy * vec2(0.6, 9.0))), smoothstep(0.0, 0.4, uTrench));
    // water table: damp ground below it, and a clear wet line
    float damp = smoothstep(uTable + 1.2, uTable - 1.2, m); g *= mix(vec3(1.0), vec3(0.60, 0.70, 0.76), damp);
    float line = 1.0 - smoothstep(0.0, 0.9, abs(m - uTable)); g = mix(g, vec3(0.05, 0.42, 0.52), line * 0.85);
    // the planned core, drawn as a dashed line until it is dug
    if (uPlan > 0.01 && vD > 100.0) { float pm = -3.0 - drop(vD - IN_CORE); float sl = clamp((vD - 100.24) / 160.0, 0.0, 0.5) * (1.0 - smoothstep(305.0, 385.0, vD)); float q = abs(m - pm) / sqrt(1.0 + sl * sl * 2.0); g = mix(g, vec3(0.92, 0.95, 0.93), uPlan * (1.0 - smoothstep(0.55, 0.95, q)) * step(0.42, fract(vP.x * 0.42))); }
    // village wells reaching down to it
    float wx = abs(abs(vP.x) - 74.0);
    if (wx < 0.32 && m > -52.0) { g = m < uTable ? vec3(0.04, 0.30, 0.38) : c3(52., 44., 38.); if (wx > 0.23) g = c3(168., 164., 154.); }
    // water moving out from the trench into the ground
    if (uFlow > 0.01 && m > uTable && below > 28.0) { float s = abs(vD - 65.0); float q = fract(below * 0.045 - uTime * 0.32 + vn(vec2(vP.x * 5.0, 1.0)) * 3.0); g = mix(g, vec3(0.10, 0.52, 0.62), uFlow * smoothstep(34.0, 8.0, s) * smoothstep(0.35, 0.95, q) * 0.55); }
    g *= mix(1.0, 0.5, uDark) * mix(0.72, 1.0, smoothstep(-39.0, -24.0, vP.y));
    diffuseColor.rgb = g;`);
  const side = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), 'side', `
    float gR = 0.95; vec3 nn = abs(vNw); vec2 q = nn.x > nn.z ? vP.zy : vP.xy; vec3 g = strata(toM(vP.y), q, q.x);
    g *= mix(1.0, 0.5, uDark) * mix(0.72, 1.0, smoothstep(-39.0, -24.0, vP.y)); diffuseColor.rgb = g;`);
  for (const [n, m] of [['LAND_back', land], ['LAND_front', land], ['CUT_back', cut], ['CUT_front', cut], ['SIDE_back', side], ['SIDE_front', side]]) {
    const o = N[n], uv = o.geometry.attributes.uv;
    o.geometry.setAttribute('zone', uv || new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 2).fill(0.2), 2));
    if (o.position.length() > 1e-6 || Math.abs(o.scale.x - 1) > 1e-6 || Math.abs(o.quaternion.w) < 0.9999) console.error('unexpected transform on ' + n);
    o.renderOrder = n.startsWith('LAND') ? 0.5 : n.startsWith('CUT') ? 0.2 : 0.3; o.material = m; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
  }

  // a skirt under the land's own edge closes hairline gaps where the two meshes meet
  const skirt = (() => {
    const g = N.LAND_back.geometry, p = g.attributes.position, mo = g.morphAttributes.position, z = g.attributes.zone, ids = [], seen = new Set();
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < 1e-3 && !seen.has(p.getX(i).toFixed(3) + p.getY(i).toFixed(3))) { seen.add(p.getX(i).toFixed(3) + p.getY(i).toFixed(3)); ids.push(i); }
    ids.sort((a, b) => p.getX(a) - p.getX(b));
    const out = new THREE.BufferGeometry(), n = ids.length, P = new Float32Array(n * 6), Z = new Float32Array(n * 4), NR = new Float32Array(n * 6), MO = mo.map(() => new Float32Array(n * 6)), ix = [];
    ids.forEach((i, k) => { P.set([p.getX(i), p.getY(i), -0.015, p.getX(i), -39, -0.015], k * 6); NR.set([0, 0, 1, 0, 0, 1], k * 6); Z.set([z.getX(i), z.getY(i), z.getX(i), z.getY(i)], k * 4); mo.forEach((m, j) => MO[j].set([m.getX(i), m.getY(i), 0, m.getX(i), 0, 0], k * 6)); if (k < n - 1) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } });
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(NR, 3)); out.setAttribute('zone', new THREE.BufferAttribute(Z, 2)); out.setAttribute('uv', new THREE.BufferAttribute(Z.slice(), 2)); out.morphAttributes.position = MO.map((a) => new THREE.BufferAttribute(a, 3)); out.morphTargetsRelative = true; out.setIndex(ix);
    const m = new THREE.Mesh(out, cut); m.renderOrder = 0.4; m.receiveShadow = true; m.frustumCulled = false; return m;
  })();

  // Blender's tracks resolve by object name under this one root
  const bindRoot = new THREE.Group(), world = new THREE.Group();
  bindRoot.add(world, root); scene.add(bindRoot); root.visible = false;
  const front = N.FRONT_HALF;
  for (const n of ['LAND_back', 'CUT_back', 'SIDE_back', 'FRONT_HALF']) world.add(N[n]);

  world.add(skirt);

  // ---------- water: a surface for each half, and the glassy face at the cut ----------
  const waterMat = new THREE.MeshPhysicalMaterial({ roughness: 0.07, metalness: 0, ior: 1.33, transparent: true, envMapIntensity: 0.44 });
  waterMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec3 vP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vP = (modelMatrix * vec4(transformed, 1.0)).xyz; vD = aD;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tRipple; uniform float uRain; varying float vD; varying vec3 vP;\n${GROUND}`)
      .replace('#include <map_fragment>', `
        float deep = uLevel - groundM(vD); if (deep < 0.0) discard;
        vec3 wc = mix(vec3(0.10, 0.30, 0.28), vec3(0.018, 0.145, 0.17), 1.0 - exp(-deep / 3.2)); wc = mix(wc, vec3(0.004, 0.052, 0.075), 1.0 - exp(-max(0.0, deep - 4.0) / 42.0));
        diffuseColor.rgb = wc * mix(1.0, 0.5, uDark); diffuseColor.a = mix(0.35, 0.97, 1.0 - exp(-deep / 1.6));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 q = vP.xz; vec3 a = texture2D(tRipple, q * 0.055 + uTime * vec2(0.010, 0.006)).xyz * 2.0 - 1.0, b = texture2D(tRipple, mat2(0.8, -0.6, 0.6, 0.8) * q * 0.14 + uTime * vec2(-0.016, 0.011)).xyz * 2.0 - 1.0;
          float far = 1.0 - smoothstep(60.0, 260.0, length(vViewPosition)); vec2 sl = (a.xy * 0.10 + b.xy * 0.08) * mix(0.35, 1.0, far);
          if (uRain > 0.02) { vec2 c = floor(q * 1.6), f = fract(q * 1.6) - 0.5; float ph = fract(uTime * 1.1 + h21(c)); float r = length(f); sl += f / max(r, 0.05) * sin((r - ph * 0.5) * 46.0) * smoothstep(0.10, 0.0, abs(r - ph * 0.5)) * (1.0 - ph) * 0.7 * uRain; }
          normal = normalize((viewMatrix * vec4(normalize(vec3(sl.x, 1.0, sl.y)), 0.0)).xyz); }`);
  };
  function halfSurface(t0, t1) {
    const nt = 90, rs = [-2, 0, 4, 10, 20, 40, 60, 85, 110, 150, 210, 280, 360], pos = [], dd = [], idx = [];
    for (let i = 0; i <= nt; i++) {
      const t = t0 + (t1 - t0) * i / nt, R = shore(t);
      for (const r of [...rs.map((d) => R - d), (R - 360) * 0.4, 0]) { pos.push(Math.cos(t) * r * 0.1, 0, -Math.sin(t) * r * 0.1); dd.push(R - r); }
    }
    const n = rs.length + 2;
    for (let i = 0; i < nt; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dd, 1)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(20) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, waterMat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 3; return m;
  }
  const wBack = halfSurface(0, Math.PI), wFront = halfSurface(Math.PI, 2 * Math.PI);
  world.add(wBack); front.add(wFront);
  const faceG = new THREE.BufferGeometry();
  {
    const p = [], d = [], top = [], idx = [], xs = [];
    for (let x = -600; x <= 600; x += 3) xs.push(x);
    xs.forEach((x, i) => {
      const R = shore(x < 0 ? Math.PI : 0);
      for (const k of [1, 0]) { p.push(x * 0.1, 0, 0.02); d.push(R - Math.abs(x)); top.push(k); }
      if (i < xs.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    });
    faceG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); faceG.setAttribute('aD', new THREE.Float32BufferAttribute(d, 1)); faceG.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1)); faceG.setIndex(idx);
  }
  const faceMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GROUND} attribute float aD, aTop; varying vec3 vP; varying float vD;
      void main(){ vD = aD; float g = groundM(aD); float m = aTop > 0.5 ? uLevel : min(uLevel, g); if (aD < 0.0) m = uLevel;
        vec3 p = vec3(position.x, toY(m), position.z); vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${GROUND} varying vec3 vP; varying float vD;
      void main(){ float m = toM(vP.y), d = uLevel - m; if (d < 0.0 || m < groundM(vD) - 0.6) discard;
        vec3 c = mix(vec3(0.16, 0.46, 0.47), vec3(0.030, 0.205, 0.245), 1.0 - exp(-d / 16.0)); c = mix(c, vec3(0.005, 0.060, 0.090), 1.0 - exp(-max(0.0, d - 14.0) / 60.0));
        float ray = vn(vec2(vP.x * 0.30 - vP.y * 0.16 + uTime * 0.05, 2.0)) * 0.6 + vn(vec2(vP.x * 0.85 - vP.y * 0.4 - uTime * 0.07, 5.0)) * 0.4;
        c += vec3(0.22, 0.42, 0.40) * smoothstep(0.50, 0.85, ray) * exp(-d / 46.0) * mix(0.55, 0.8, uDark);
        c += vec3(0.55, 0.75, 0.75) * (1.0 - smoothstep(0.0, 0.5, d)) * 0.5;
        c *= mix(1.0, 0.62, uDark) * mix(1.0, 0.8, uStorm);
        gl_FragColor = vec4(c, mix(0.62, 0.94, 1.0 - exp(-d / 30.0)));
        #include <colorspace_fragment>
      }`,
  });
  const face = new THREE.Mesh(faceG, faceMat); face.frustumCulled = false; face.renderOrder = 4; world.add(face);

  // ---------- the trench fill: graded stones, modelled in Blender, dropped into place ----------
  const stones = [], r = rng(77), bed = -3;
  for (const s of [-1, 1]) {
    const R = shore(s < 0 ? Math.PI : 0), x0 = (R - 84.2) * 0.1, x1 = (R - 45.8) * 0.1;
    const layer = (m0, m1, size, depth, tone) => { // metres below the bed
      const y0 = toY(bed - m1), y1 = toY(bed - m0), st = size * 1.72, sy = size * 1.42; let row = 0;
      for (let y = y0 + size * 0.75; y < y1 + size * 0.1; y += sy, row++) for (let z = 0; z < depth; z++) for (let x = x0 + size * 0.6 + (row % 2) * st * 0.5; x < x1 - size * 0.4; x += st)
        stones.push({ x: s * (x + (r() - 0.5) * size * 0.4), y: y + (r() - 0.5) * size * 0.25, z: -size * (0.62 + z * 1.5) + (r() - 0.5) * size * 0.3, s: size * (0.82 + r() * 0.34), rot: [r() * 6.3, r() * 6.3, r() * 6.3], tone, k: Math.floor(r() * 2), v: r(), lvl: (y - toY(bed - 30)) / (toY(bed) - toY(bed - 30)) });
    };
    layer(16, 30.2, 0.36, 1, 0); layer(5.5, 16, 0.17, 2, 1); layer(0, 5.5, 0.085, 2, 2);
  }
  const tones = [['#7d8586', '#9aa09d', '#6a7072', '#a79c8a'], ['#a9a596', '#8b918f', '#b8ad98', '#949a98'], ['#d8bf92', '#cdb283', '#e0caa0', '#c4a878']];
  const groups = [['STONE_0', (q) => q.tone === 0 && q.k === 0], ['STONE_1', (q) => q.tone === 0 && q.k === 1], ['STONE_2', (q) => q.tone > 0 && q.k === 0], ['STONE_3', (q) => q.tone > 0 && q.k === 1]].map(([n, f]) => {
    const list = stones.filter(f), im = new THREE.InstancedMesh(N[n].geometry, new THREE.MeshStandardMaterial({ roughness: 0.72 }), list.length), c = new THREE.Color();
    list.forEach((q, i) => im.setColorAt(i, c.set(tones[q.tone][Math.floor(q.v * 4)])));
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; world.add(im); return { im, list };
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
  let lastFill = -1;
  function setFill(f) {
    if (Math.abs(f - lastFill) < 1e-4) return; lastFill = f;
    for (const { im, list } of groups) {
      im.visible = f > 0.001; if (!im.visible) continue;
      list.forEach((q, i) => {
        const a = q.lvl * 0.78 + q.v * 0.06, t = Math.min(1, Math.max(0, (f - a) / 0.16)), e = 1 - (1 - t) * (1 - t);
        E.set(q.rot[0] + (1 - e) * 5, q.rot[1], q.rot[2] + (1 - e) * 3); Sc.setScalar(t > 0 ? q.s * Math.min(1, t * 6) : 0);
        im.setMatrixAt(i, M.compose(V.set(q.x, q.y + (1 - t * t) * 7, q.z), Q.setFromEuler(E), Sc));
      });
      im.instanceMatrix.needsUpdate = true;
    }
  }
  const backing = new THREE.Group();
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.6), new THREE.MeshStandardMaterial({ color: '#4d4f4c', roughness: 1 })); b.position.set(s * (shore(s < 0 ? Math.PI : 0) - 65) * 0.1, toY(-18.2), -0.72); backing.add(b); }
  world.add(backing);
  const capG = new THREE.BufferGeometry();
  { const p = [], idx = [], n = 120; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n, R = shore(t); for (const d of [45.5, 65, 84.5]) p.push(Math.cos(t) * (R - d) * 0.1, 0, -Math.sin(t) * (R - d) * 0.1); if (i < n) for (const j of [0, 1]) { const a = i * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } } capG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); capG.setIndex(idx); capG.computeVertexNormals(); }
  const capM = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
  capM.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;\n${GROUND}${EARTH}`).replace('#include <map_fragment>', 'vec3 g = mix(gravelC(vP.xz * 5.0), c3(206., 182., 138.) * det(tSand, vP.xz * 0.2, 0.209), 0.35); float under = uLevel + 3.0; if (under > 0.0) g *= vec3(0.50, 0.72, 0.72); diffuseColor.rgb = g * mix(1.0, 0.55, uDark);'); };
  const cap = new THREE.Mesh(capG, capM); cap.receiveShadow = true; cap.frustumCulled = false; world.add(cap);

  // ---------- planting and buildings ----------
  const plants = { PALM_0: [], PALM_1: [], TREE_0: [], TREE_1: [] }, homes = [], pr = rng(9);
  for (let i = 0; homes.length < 20 && i < 900; i++) {
    const t = (0.12 + pr() * 0.76) * Math.PI, d = 70 + pr() * 130, R = shore(t), x = Math.cos(t) * (R + d), y = Math.sin(t) * (R + d);
    if (Math.abs(x) > 850 || y > 680 || y < 40 || homes.some((h) => Math.hypot(h.x - x, h.y - y) < 62)) continue;
    homes.push({ x, y, a: t });
  }
  const want = low ? 260 : 520;
  for (let i = 0, n = 0; n < want && i < 9000; i++) {
    const t = pr() * Math.PI * 2, R = shore(t), d = 16 + Math.pow(pr(), 1.7) * 300, x = Math.cos(t) * (R + d), y = Math.sin(t) * (R + d);
    if (Math.abs(x) > 882 || Math.abs(y) > 702 || Math.abs(y) < 22 || Math.abs(d - 30) < 6 || homes.some((h) => Math.hypot(h.x - x, h.y - y) < 30)) continue;
    if (Math.sin(x / 70 + 2) * Math.cos(y / 60) + (d < 70 ? 0.9 : 0) < 0.1) continue;
    const kind = d < 90 ? (pr() < 0.78 ? (pr() < 0.5 ? 'PALM_0' : 'PALM_1') : 'TREE_1') : (pr() < 0.35 ? 'PALM_1' : pr() < 0.6 ? 'TREE_0' : 'TREE_1');
    plants[kind].push({ x, y, a: pr() * 6.28, s: (0.85 + pr() * 0.4) * (kind[0] === 'P' ? 0.2 : 0.185), front: y < 0 }); n++;
  }
  const sway = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.uTime; s.uniforms.uStorm = U.uStorm;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uStorm;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float h = max(0.0, position.y - 2.0); float ph = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2]; transformed.x += (sin(uTime * 1.3 + ph) * 0.006 + sin(uTime * 3.1 + ph * 2.0 + position.x) * 0.003) * h * h * 0.16 * (1.0 + uStorm * 5.0); }`);
    };
    m.customProgramCacheKey = () => 'sway'; return m;
  };
  const matOf = {
    bark: sway(new THREE.MeshStandardMaterial({ color: '#85776a', roughness: 1 })),
    frond: sway(new THREE.MeshStandardMaterial({ color: '#6b9440', roughness: 0.75, side: THREE.DoubleSide })),
    leaf: sway(new THREE.MeshStandardMaterial({ color: '#55803a', roughness: 0.85, side: THREE.DoubleSide })),
  };
  for (const [name, list] of Object.entries(plants)) for (const isFront of [false, true]) {
    const set = list.filter((p) => p.front === isFront); if (!set.length) continue;
    N[name].traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, matOf[o.material.name] || o.material, set.length), c = new THREE.Color();
      set.forEach((p, i) => {
        const g = groundAt(p.x, p.y);
        im.setMatrixAt(i, M.compose(V.set(g.x, g.y - 0.02, g.z), Q.setFromEuler(E.set(0, p.a, 0)), Sc.setScalar(p.s)));
        im.setColorAt(i, c.setHSL(0.27 + ((i * 37) % 10) * 0.006, 0.2, 0.78 + ((i * 53) % 10) * 0.022));
      });
      im.castShadow = true; im.frustumCulled = false; (isFront ? front : world).add(im);
    });
  }
  const put = (src, x, y, s, a) => {
    const g = groundAt(x, y), o = src.clone(true);
    o.position.set(g.x, g.y, g.z); o.scale.setScalar(s); o.rotation.set(0, a, 0);
    o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; c.frustumCulled = false; } });
    world.add(o); return o;
  };
  homes.forEach((h) => put(N.HOUSE, h.x, h.y, 0.24, h.a + Math.PI / 2));
  const tw = 1.05, tR = shore(tw) - 135, tower = put(N.TOWER, Math.cos(tw) * tR, Math.sin(tw) * tR, 0.15, 0); tower.position.y = 0.3;
  {
    const pm = new THREE.MeshStandardMaterial({ color: '#b9bcb6', roughness: 0.9 }), b = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.12, 0.5), pm), a = tR + 72;
    b.position.set(Math.cos(tw) * a * 0.1, 0.95, -Math.sin(tw) * a * 0.1); b.rotation.y = tw; b.castShadow = true; world.add(b);
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3), pm), q = tR + 20 + i * 22; p.position.set(Math.cos(tw) * q * 0.1, -0.5, -Math.sin(tw) * q * 0.1); world.add(p); }
  }
  const boats = [[-180, 300, 0.4], [120, 210, 2.2], [-330, 150, 1.1], [260, 330, 2.9]].map(([x, y, a]) => { const o = put(N.BOAT, x, y, 0.34, a); o.position.y = 0; return o; });

  // ---------- machines in the dig ----------
  const exClips = gltf.animations.filter((c) => c.name.startsWith('EX_'));
  const diggers = [[-95, 95, 0.4, 0], [60, 60, 2.6, 34], [250, 70, 2.9, 61], [-300, 110, 0.2, 15]].map(([x, y, a, off]) => {
    const o = put(N.EXCAVATOR, x, y, 0.5, a), mx = new THREE.AnimationMixer(o); exClips.forEach((c) => mx.clipAction(c).play()); return { o, x, y, a, off, mx };
  });
  const trucks = [0, 0.27, 0.52, 0.78].map((off) => ({ o: put(N.TRUCK, 0, 80, 0.46, 0), off }));
  const nrm = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion();
  const sit = (o, x, y, yaw, dig) => {
    const e = 8, c = groundAt(x, y, dig), px = groundAt(x + e, y, dig), py = groundAt(x, y + e, dig);
    nrm.set(-(px.y - c.y) / 0.8, 1, (py.y - c.y) / 0.8).normalize(); o.position.set(c.x, c.y, c.z);
    o.quaternion.setFromUnitVectors(UP, nrm).multiply(qa.setFromAxisAngle(UP, yaw));
  };

  // ---------- rain, storm cloud, seeping drops, air bubbles, fish ----------
  const pts = (n, fill, vs, fs, opt = {}) => {
    const a = new Float32Array(n * 4), q = rng(opt.seed || 5); for (let i = 0; i < n; i++) fill(a, i * 4, q, i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
    const o = new (opt.lines ? THREE.LineSegments : THREE.Points)(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: GROUND + vs, fragmentShader: fs }));
    o.frustumCulled = false; o.renderOrder = opt.order || 6; world.add(o); return o;
  };
  const RN = low ? 2600 : 6000;
  const rain = pts(RN * 2, (a, k, q, i) => { if (i % 2) { a[k] = a[k - 4]; a[k + 1] = a[k - 3]; a[k + 2] = a[k - 2]; a[k + 3] = 1; } else { a[k] = (q() - 0.5) * 178; a[k + 1] = -q() * 72; a[k + 2] = q(); a[k + 3] = 0; } },
    'attribute vec4 a; varying float vA; void main(){ float y = 44.0 - fract(a.z + uTime * 1.15) * 44.0; vec3 p = vec3(a.x - a.w * 0.12, y + a.w * 1.5, a.y); vA = (1.0 - a.w * 0.8) * smoothstep(-0.2, 1.0, y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    'uniform float uRain; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.42, 0.52, 0.56), 0.42 * uRain * vA); }', { lines: true, order: 7 });
  const drops = pts(low ? 700 : 1500, (a, k, q, i) => { a[k] = i % 2 ? 1 : -1; a[k + 1] = 46 + q() * 38; a[k + 2] = q(); a[k + 3] = q(); },
    `attribute vec4 a; varying float vA; uniform float uPx;
     void main(){ float R = a.x > 0.0 ? ${shore(0).toFixed(1)} : ${shore(Math.PI).toFixed(1)}; float k = fract(a.z + uTime * (0.10 + 0.05 * a.w)); float m = mix(-3.0, uTable, k);
       float d = a.y + (a.w - 0.5) * 30.0 * smoothstep(0.55, 1.0, k); vec3 p = vec3(a.x * (R - d) * 0.1, toY(m), 0.10); vA = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.92, 1.0, k));
       vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(uPx * 0.11 / -mv.z * (0.6 + a.w * 0.7), 1.6, 20.0); gl_Position = projectionMatrix * mv; }`,
    'uniform float uFlow; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; q.x *= 2.1 - q.y * 0.9; float r = length(q); float body = smoothstep(0.48, 0.36, r); vec3 c = mix(vec3(0.30, 0.66, 0.74), vec3(0.06, 0.36, 0.46), smoothstep(0.1, 0.45, r)); c = mix(c, vec3(1.0), smoothstep(0.15, 0.02, length(q + vec2(0.10, -0.10)))); gl_FragColor = vec4(c, body * vA * uFlow * 0.82); }', { seed: 8 });
  const bubbles = pts(low ? 900 : 2200, (a, k, q, i) => { const c = i % 7; a[k] = (c - 3) * 4.4 + (q() - 0.5) * 0.9; a[k + 1] = -0.5 - q() * 3.4 - (c % 2) * 2.5; a[k + 2] = q(); a[k + 3] = q(); },
    `attribute vec4 a; varying float vA; uniform float uPx;
     void main(){ float k = fract(a.z + uTime * (0.045 + 0.03 * a.w)); float y = mix(-23.2, toY(uLevel), k); vec3 p = vec3(a.x * (1.0 + k * 0.25) + sin(uTime * 2.0 + a.w * 40.0 + k * 20.0) * (0.10 + k * 0.35), y, a.y * (0.6 + k));
       vA = smoothstep(0.0, 0.04, k) * (1.0 - smoothstep(0.96, 1.0, k)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(uPx * (0.07 + 0.16 * k) * (0.5 + a.w) / -mv.z, 1.2, 30.0); gl_Position = projectionMatrix * mv; }`,
    'uniform float uBub; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); float rim = smoothstep(0.5, 0.44, r) * smoothstep(0.24, 0.46, r); float hi = smoothstep(0.14, 0.0, length(q + vec2(0.16, 0.17))); gl_FragColor = vec4(vec3(0.80, 0.96, 0.97), (rim * 0.75 + hi + 0.10 * step(r, 0.5)) * vA * uBub); }', { seed: 12, order: 5 });
  const fg = new THREE.SphereGeometry(1, 14, 10);
  { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), tail = Math.max(0, -x - 0.55); p.setXYZ(i, x * 1.5 - tail * 1.6, y * 0.55 * (1 - 0.55 * Math.max(0, -x)) * (1 + tail * 3.6), z * 0.24 * (1 - tail * 1.6)); } fg.computeVertexNormals(); }
  const FN = 46, fishM = new THREE.MeshStandardMaterial({ color: '#6fb0b4', roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.9 });
  fishM.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += sin(uTime * 7.0 + position.x * 1.8 + instanceMatrix[3][1] * 5.0) * 0.16 * smoothstep(0.9, -1.9, position.x);'); };
  const fr = rng(31), fish = new THREE.InstancedMesh(fg, fishM, FN), FD = Array.from({ length: FN }, () => ({ r: 5 + fr() * 13, y: -5 - fr() * 13, w: (0.10 + fr() * 0.09) * (fr() < 0.5 ? 1 : -1), p: fr() * 6.28, s: 0.22 + fr() * 0.30, e: 0.28 + fr() * 0.25, c: (fr() - 0.5) * 16 }));
  fish.frustumCulled = false; fish.renderOrder = 5; world.add(fish);
  const cg = new THREE.InstancedBufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  { const c = [], q = rng(3); for (let i = 0; i < 13; i++) c.push((i - 6) * 15 + (q() - 0.5) * 8, 46 + q() * 6, -14 - q() * 46, 20 + q() * 12); cg.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(c), 4)); cg.instanceCount = 13; }
  const clouds = new THREE.Mesh(cg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 c; varying vec2 q; varying float s; void main(){ q = position.xy; s = c.x * 0.13 + c.z * 0.07; vec4 mv = viewMatrix * vec4(c.xyz, 1.0); mv.xy += position.xy * c.w * vec2(1.7, 0.62); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${GROUND} varying vec2 q; varying float s; float fb(vec2 p){ return vn(p) * .55 + vn(p * 2.1 + 3.) * .28 + vn(p * 4.3 + 7.) * .17; }
      void main(){ float n = fb(q * vec2(1.9, 0.9) + s * 9.0 + vec2(uTime * 0.03, 0.0)); float e = 1.0 - smoothstep(0.25, 1.0, length(q)); float a = smoothstep(0.34, 0.72, n * 0.75 + e * 0.5) * e;
        vec3 c = mix(vec3(0.43, 0.50, 0.54), vec3(0.74, 0.79, 0.81), smoothstep(-0.6, 0.6, q.y + n * 0.6 - 0.3)); gl_FragColor = vec4(c, a * uStorm * 0.93); }`,
  }));
  clouds.frustumCulled = false; clouds.renderOrder = 8; world.add(clouds);

  // ---------- Blender's timeline ----------
  const mx = new THREE.AnimationMixer(bindRoot);
  gltf.animations.filter((c) => !c.name.startsWith('EX_')).forEach((c) => mx.clipAction(c).play());
  const MORPHS = ['LAND_back', 'LAND_front', 'CUT_back', 'CUT_front'], KEYS = ['water', 'feet', 'dark', 'storm', 'sun', 'flow', 'table', 'rain', 'bubbles', 'machines', 'gravel'];
  const state = { frame: 0, cutOpen: 0, dig: 0 };
  let shadowKey = '';
  function update(frame, t, over = null) {
    mx.setTime(Math.min(899.9, Math.max(0, frame)) / FPS); state.frame = frame;
    let dig = N.CUT_back.morphTargetInfluences[0], trench = N.CUT_back.morphTargetInfluences[1];
    for (const k of KEYS) state[k] = N['CTRL_' + k].position.x;
    if (over) { // explore mode: the visitor sets the depth and the cut
      Object.assign(state, over.ctrl); dig = over.dig; trench = 1; front.position.set(0, -62 * over.open, 6 * over.open);
      for (const n of MORPHS) { N[n].morphTargetInfluences[0] = dig; N[n].morphTargetInfluences[1] = 1; }
    }
    state.dig = dig; state.cutOpen = Math.min(1, -front.position.y / 40); front.visible = front.position.y > -61;
    skirt.morphTargetInfluences[0] = dig; skirt.morphTargetInfluences[1] = trench; U.uPlan.value = over ? 0 : smooth(158, 186, frame) * (1 - smooth(280, 292, frame)); U.uDig.value = dig; U.uTrench.value = trench; U.uFill.value = smooth(0.75, 1, state.gravel); U.uLevel.value = state.water; U.uTime.value = t; U.uTable.value = state.table; U.uDark.value = state.dark; U.uStorm.value = state.storm; U.uFlow.value = state.flow; U.uRain.value = state.rain; U.uBub.value = state.bubbles;
    const ly = toY(state.water), wetLake = state.water > -158;
    wBack.position.y = wFront.position.y = ly; wBack.visible = wFront.visible = wetLake; face.visible = state.cutOpen > 0.004 && wetLake;
    setFill(state.gravel); backing.visible = state.gravel > 0.5; cap.visible = state.gravel > 0.02; cap.position.y = toY(-33.4 + 30.35 * smooth(0, 0.95, state.gravel));
    rain.visible = state.rain > 0.01; drops.visible = state.flow > 0.01 && state.cutOpen > 0.5; clouds.visible = state.storm > 0.01; bubbles.visible = fish.visible = state.bubbles > 0.01;
    const on = state.machines;
    for (const d of diggers) { d.o.visible = on > 0.01; if (!d.o.visible) continue; sit(d.o, d.x, d.y, d.a, dig); d.o.scale.setScalar(0.5 * on); d.mx.setTime(((t * 19 + d.off) % 96) / 24); }
    for (const k of trucks) {
      k.o.visible = on > 0.01; if (!k.o.visible) continue;
      const p = (t * 0.035 + k.off) % 1, out = p < 0.5, up = out ? p * 2 : 2 - p * 2;
      sit(k.o, 40 + up * 395, out ? 120 : 175, out ? 0 : Math.PI, dig); k.o.scale.setScalar(0.46 * on * smooth(0, 0.04, p)); k.o.getObjectByName('TR_load').visible = out;
    }
    boats.forEach((b, i) => { const g = groundAt(b.position.x * 10, -b.position.z * 10, dig).y; b.position.y = Math.max(ly, g) + Math.sin(t * 1.2 + i) * 0.03; b.rotation.z = Math.sin(t + i * 2) * 0.03; b.visible = state.water > -20 || dig < 0.02; });
    if (fish.visible) {
      FD.forEach((f, i) => {
        const a = f.p + t * f.w, dir = Math.sign(f.w);
        V.set(f.c + Math.cos(a) * f.r, f.y + Math.sin(t * 0.4 + f.p) * 0.5, -1.2 - f.r * f.e * (1 + Math.sin(a)));
        E.set(0, Math.atan2(f.r * f.e * Math.cos(a) * dir, -Math.sin(a) * f.r * dir), 0);
        fish.setMatrixAt(i, M.compose(V, Q.setFromEuler(E), Sc.setScalar(f.s * state.bubbles)));
      });
      fish.instanceMatrix.needsUpdate = true;
    }
    const sk = [Math.round(front.position.y / 5), dig.toFixed(2), Math.round(trench * 25), Math.round(state.gravel * 25), on.toFixed(1), on > 0.01 ? Math.floor(t * 9) : 0].join();
    if (sk !== shadowKey) { shadowKey = sk; renderer.shadowMap.needsUpdate = true; }
    return state;
  }
  return { root, update, cam: N.CAM_scroll, state, U, world, front, N };
}
