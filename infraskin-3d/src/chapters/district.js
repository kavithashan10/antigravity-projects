import * as THREE from 'three';
import { COLORS, DISTRICT_SITES } from '../constants.js';
import { addArchEdges, statusColorHex } from '../materials.js';

export function createDistrictChapter(mats, { onSelectSite }) {
  const group = new THREE.Group();

  // Stylized topographic command terrain using Nano Banana generated satellite contour texture
  const mapGeo = new THREE.PlaneGeometry(18.5, 16.5, 32, 28);
  mapGeo.rotateX(-Math.PI / 2);
  const pos = mapGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.28 + Math.max(0, (Math.hypot(x, z) - 6.8) * 0.11);
    pos.setY(i, Math.max(-0.04, h));
  }
  mapGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xbac7d8,
    roughness: 0.85,
    metalness: 0.08,
  });

  if (typeof window !== 'undefined' && window.__MAP_TEX__) {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(window.__MAP_TEX__);
    tex.colorSpace = THREE.SRGBColorSpace;
    terrainMat.map = tex;
    terrainMat.color.setHex(0xffffff);
    terrainMat.needsUpdate = true;
  }

  const terrain = new THREE.Mesh(mapGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Dark obsidian command plinth frame around the district map
  const mapFrame = new THREE.Mesh(
    new THREE.BoxGeometry(18.8, 0.42, 16.8),
    new THREE.MeshStandardMaterial({ color: 0x111726, roughness: 0.6, metalness: 0.35 })
  );
  mapFrame.position.y = -0.24;
  addArchEdges(mapFrame, new THREE.LineBasicMaterial({ color: COLORS.cyanHex, transparent: true, opacity: 0.4 }));
  group.add(mapFrame);

  // District sites (Schools, Tanks, Bridges, Hospitals, Halls) + glowing beacons
  const siteMarkers = [];
  const schoolGeo = new THREE.BoxGeometry(0.75, 0.42, 0.52);
  const tankGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.78, 12);
  const bridgeGeo = new THREE.BoxGeometry(0.95, 0.2, 0.38);
  const beaconGeo = new THREE.SphereGeometry(0.16, 12, 10);

  for (const site of DISTRICT_SITES) {
    const siteGroup = new THREE.Group();
    siteGroup.position.set(site.pos[0], 0.14, site.pos[2]);

    const meshGeo = site.type === 'Tank' ? tankGeo : site.type === 'Bridge' ? bridgeGeo : schoolGeo;
    const building = new THREE.Mesh(meshGeo, mats.archWall);
    building.position.y = site.type === 'Tank' ? 0.39 : 0.22;
    building.castShadow = true;
    addArchEdges(building, mats.edgeMat);
    siteGroup.add(building);

    const colHex = statusColorHex(site.status);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: site.status === 'green' ? 3.8 : 5.2,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = site.type === 'Tank' ? 1.0 : 0.68;
    siteGroup.add(beacon);

    group.add(siteGroup);
    siteMarkers.push({ site, siteGroup, beacon, beaconMat });
  }

  // Glowing Cyan Selector Reticle
  const selectorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.80, 32),
    new THREE.MeshBasicMaterial({ color: COLORS.cyanHex, side: THREE.DoubleSide })
  );
  selectorRing.rotation.x = -Math.PI / 2;
  selectorRing.position.set(DISTRICT_SITES[0].pos[0], 0.18, DISTRICT_SITES[0].pos[2]);
  group.add(selectorRing);

  // 4 Regional Gateways with expanding 1–2 km cyan LoRa rings
  const gwCoords = [
    [-3.5, 0.16, -2.0],
    [4.0, 0.16, -3.2],
    [-2.8, 0.16, 3.8],
    [4.6, 0.16, 3.4],
  ];
  const rings = [];
  for (let i = 0; i < gwCoords.length; i++) {
    const [gx, gy, gz] = gwCoords[i];
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.05, 8), mats.metalMat);
    mast.position.set(gx, gy + 0.52, gz);
    group.add(mast);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 8),
      new THREE.MeshStandardMaterial({ color: COLORS.cyanHex, emissive: COLORS.cyanHex, emissiveIntensity: 4.5 })
    );
    tip.position.set(gx, gy + 1.06, gz);
    group.add(tip);

    const rMat = new THREE.MeshBasicMaterial({
      color: COLORS.cyanHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.07, 48), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(gx, gy + 0.05, gz);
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
      r.mesh.scale.setScalar(0.4 + r.phase * 3.8);
      r.mat.opacity = (1 - r.phase) * 0.45;
    }
    for (const m of siteMarkers) {
      if (m.site.status !== 'green' && !calm) {
        m.beacon.scale.setScalar(1 + Math.sin(elapsed * 5.0) * 0.18);
      }
    }
    if (!calm) {
      selectorRing.scale.setScalar(1 + Math.sin(elapsed * 4.0) * 0.08);
    }
  }

  return { group, focusSite, update };
}
