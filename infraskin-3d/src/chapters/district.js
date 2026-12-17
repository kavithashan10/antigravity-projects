import * as THREE from 'three';
import { COLORS, DISTRICT_SITES } from '../constants.js';
import { addArchEdges, statusColorHex } from '../materials.js';

export function createDistrictChapter(mats, { onSelectSite }) {
  const group = new THREE.Group();

  // Stylized low-poly district terrain map
  const mapGeo = new THREE.PlaneGeometry(18.5, 16.5, 28, 24);
  mapGeo.rotateX(-Math.PI / 2);
  const pos = mapGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Gentle hills away from central valley
    const h = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.32 + Math.max(0, (Math.hypot(x, z) - 6.5) * 0.12);
    pos.setY(i, Math.max(-0.08, h));
  }
  mapGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xe9e1d2,
    roughness: 0.92,
    flatShading: true,
  });
  const terrain = new THREE.Mesh(mapGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // District border frame
  const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(18.7, 0.35, 16.7), mats.archSlab);
  mapFrame.position.y = -0.22;
  addArchEdges(mapFrame, mats.faintEdgeMat);
  group.add(mapFrame);

  // River ribbon winding through district
  const riverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.5, 0.06, -5.5),
    new THREE.Vector3(-3.0, 0.06, -1.5),
    new THREE.Vector3(1.2, 0.06, 2.2),
    new THREE.Vector3(7.5, 0.06, 6.2),
  ]);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 36, 0.38, 6, false);
  riverGeo.scale(1, 0.15, 1);
  const river = new THREE.Mesh(riverGeo, new THREE.MeshStandardMaterial({ color: COLORS.water, roughness: 0.3 }));
  group.add(river);

  // Road network lines
  const roadCurves = [
    [[-8.5, 0.08, 2.8], [-2.5, 0.08, 1.2], [2.2, 0.08, -0.4], [8.5, 0.08, -2.0]],
    [[-3.6, 0.08, -7.2], [-3.4, 0.08, -2.2], [-0.8, 0.08, 5.8]],
    [[4.2, 0.08, -7.2], [4.2, 0.08, -3.5], [5.6, 0.08, 2.0], [4.8, 0.08, 7.2]],
  ];
  for (const pts of roadCurves) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const rg = new THREE.TubeGeometry(c, 28, 0.11, 5, false);
    rg.scale(1, 0.2, 1);
    group.add(new THREE.Mesh(rg, mats.roadMat));
  }

  // Instanced miniature trees across the district
  const treeCount = 48;
  const dummy = new THREE.Object3D();
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.65, 6), mats.foliageMat, treeCount);
  for (let i = 0; i < treeCount; i++) {
    const a = i * 2.39996;
    const r = 1.8 + Math.sqrt(i / treeCount) * 6.5;
    dummy.position.set(Math.cos(a) * r, 0.35, Math.sin(a) * r);
    dummy.scale.setScalar(0.8 + (i % 3) * 0.22);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  }
  crowns.castShadow = true;
  group.add(crowns);

  // District sites (Schools, Tanks, Bridges) + colored health beacons
  const siteMarkers = [];
  const schoolGeo = new THREE.BoxGeometry(0.75, 0.38, 0.5);
  const tankGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12);
  const bridgeGeo = new THREE.BoxGeometry(0.95, 0.18, 0.36);
  const beaconGeo = new THREE.SphereGeometry(0.16, 12, 10);

  for (const site of DISTRICT_SITES) {
    const siteGroup = new THREE.Group();
    siteGroup.position.set(site.pos[0], 0.16, site.pos[2]);

    const meshGeo = site.type === 'Tank' ? tankGeo : site.type === 'Bridge' ? bridgeGeo : schoolGeo;
    const building = new THREE.Mesh(meshGeo, mats.archWall);
    building.position.y = site.type === 'Tank' ? 0.36 : 0.2;
    building.castShadow = true;
    addArchEdges(building, mats.edgeMat);
    siteGroup.add(building);

    const colHex = statusColorHex(site.status);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: site.status === 'green' ? 4.0 : 5.2,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = site.type === 'Tank' ? 0.95 : 0.65;
    siteGroup.add(beacon);

    group.add(siteGroup);
    siteMarkers.push({ site, siteGroup, beacon, beaconMat });
  }

  // Highlight selector ring
  const selectorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.74, 32),
    new THREE.MeshBasicMaterial({ color: COLORS.inkHex, side: THREE.DoubleSide })
  );
  selectorRing.rotation.x = -Math.PI / 2;
  selectorRing.position.set(DISTRICT_SITES[0].pos[0], 0.18, DISTRICT_SITES[0].pos[2]);
  group.add(selectorRing);

  // 4 Regional Gateways with 1-2 km expanding coverage rings
  const gwCoords = [
    [-3.5, 0.15, -2.0],
    [4.0, 0.15, -3.2],
    [-2.8, 0.15, 3.8],
    [4.6, 0.15, 3.4],
  ];
  const rings = [];
  for (let i = 0; i < gwCoords.length; i++) {
    const [gx, gy, gz] = gwCoords[i];
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 8), mats.darkRubberMat);
    mast.position.set(gx, gy + 0.45, gz);
    group.add(mast);

    const rMat = new THREE.MeshBasicMaterial({
      color: COLORS.amberHex,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.06, 48), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(gx, gy + 0.04, gz);
    group.add(ring);
    rings.push({ mesh: ring, mat: rMat, phase: i * 0.25 });
  }

  function focusSite(siteId) {
    const found = siteMarkers.find((m) => m.site.id === siteId);
    if (!found) return;
    selectorRing.position.set(found.site.pos[0], 0.18, found.site.pos[2]);
    onSelectSite?.(found.site);
  }

  let elapsed = 0;
  function update(dt, calm) {
    elapsed += dt;
    for (const r of rings) {
      if (!calm) r.phase = (r.phase + dt * 0.28) % 1;
      r.mesh.scale.setScalar(0.4 + r.phase * 3.6);
      r.mat.opacity = (1 - r.phase) * 0.42;
    }
    for (const m of siteMarkers) {
      if (m.site.status !== 'green' && !calm) {
        const s = 1 + Math.sin(elapsed * 5.0) * 0.18;
        m.beacon.scale.setScalar(s);
      }
    }
  }

  return { group, focusSite, update };
}
