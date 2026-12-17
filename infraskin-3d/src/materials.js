import * as THREE from 'three';
import { COLORS } from './constants.js';

// Shared materials library to keep draw calls minimal and maintain 60fps.
export function createSharedMaterials() {
  const edgeMat = new THREE.LineBasicMaterial({
    color: COLORS.edgeHex,
    transparent: true,
    opacity: 0.86,
  });

  const faintEdgeMat = new THREE.LineBasicMaterial({
    color: COLORS.edgeHex,
    transparent: true,
    opacity: 0.48,
  });

  const archWall = new THREE.MeshStandardMaterial({
    color: COLORS.archWall,
    roughness: 0.78,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const archWallCut = new THREE.MeshStandardMaterial({
    color: COLORS.archWallShade,
    roughness: 0.82,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const archSlab = new THREE.MeshStandardMaterial({
    color: COLORS.archSlab,
    roughness: 0.80,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const archGround = new THREE.MeshStandardMaterial({
    color: COLORS.archGround,
    roughness: 0.94,
    metalness: 0.0,
  });

  const enclosureMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.enclosure,
    roughness: 0.45,
    metalness: 0.03,
    clearcoat: 0.22,
    clearcoatRoughness: 0.4,
  });

  const amberBandMat = new THREE.MeshStandardMaterial({
    color: COLORS.amberHex,
    roughness: 0.35,
    metalness: 0.35,
  });

  const darkRubberMat = new THREE.MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.82,
    metalness: 0.06,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc2c6ca,
    roughness: 0.26,
    metalness: 0.88,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: COLORS.copper,
    roughness: 0.32,
    metalness: 0.82,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: COLORS.pcbGreen,
    roughness: 0.45,
    metalness: 0.12,
  });

  const chipMat = new THREE.MeshStandardMaterial({
    color: 0x1d1e20,
    roughness: 0.45,
    metalness: 0.25,
  });

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x6b8594,
    roughness: 0.3,
    metalness: 0.15,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: COLORS.foliage,
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7b634b,
    roughness: 0.9,
    metalness: 0.02,
  });

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xd3cab8,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Solar panel procedural grid texture
  const solarCanvas = document.createElement('canvas');
  solarCanvas.width = 256;
  solarCanvas.height = 192;
  const sctx = solarCanvas.getContext('2d');
  sctx.fillStyle = '#182b44';
  sctx.fillRect(0, 0, 256, 192);
  sctx.strokeStyle = '#5f8bb8';
  sctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, 192);
    sctx.stroke();
  }
  for (let y = 0; y <= 192; y += 48) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(256, y);
    sctx.stroke();
  }
  sctx.strokeStyle = 'rgba(255,255,255,0.22)';
  sctx.lineWidth = 1;
  for (let x = 16; x < 256; x += 32) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, 192);
    sctx.stroke();
  }
  const solarTex = new THREE.CanvasTexture(solarCanvas);
  solarTex.colorSpace = THREE.SRGBColorSpace;
  const solarMat = new THREE.MeshPhysicalMaterial({
    map: solarTex,
    roughness: 0.16,
    metalness: 0.35,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
  });

  return {
    edgeMat,
    faintEdgeMat,
    archWall,
    archWallCut,
    archSlab,
    archGround,
    enclosureMat,
    amberBandMat,
    darkRubberMat,
    metalMat,
    copperMat,
    pcbMat,
    chipMat,
    windowMat,
    foliageMat,
    trunkMat,
    roadMat,
    solarMat,
  };
}

// Adds crisp dark architectural edges to any mesh or group of meshes.
export function addArchEdges(object, edgeMat, thresholdAngle = 22) {
  object.traverse((child) => {
    if (!child.isMesh || child.userData.noEdges) return;
    const edges = new THREE.EdgesGeometry(child.geometry, thresholdAngle);
    const line = new THREE.LineSegments(edges, edgeMat);
    line.userData.isArchEdge = true;
    child.add(line);
  });
  return object;
}

// Builds a subtle architectural grid + shadow receiver base disc/plane.
export function createArchitecturalBase(radius = 16, mats) {
  const group = new THREE.Group();
  const discGeo = new THREE.CylinderGeometry(radius, radius, 0.16, 48);
  const disc = new THREE.Mesh(discGeo, mats.archGround);
  disc.position.y = -0.08;
  disc.receiveShadow = true;
  disc.userData.noEdges = true;
  group.add(disc);

  const ringGeo = new THREE.RingGeometry(radius - 0.03, radius, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
    color: COLORS.inkHex,
    transparent: true,
    opacity: 0.2,
  }));
  ring.position.y = 0.005;
  group.add(ring);

  const grid = new THREE.GridHelper(radius * 1.6, 24, 0x9b9282, 0xc7beae);
  grid.position.y = 0.003;
  grid.material.transparent = true;
  grid.material.opacity = 0.28;
  group.add(grid);

  return group;
}

export function statusColorHex(status) {
  if (status === 'red') return COLORS.redHex;
  if (status === 'amber') return COLORS.statusAmberHex;
  return COLORS.greenHex;
}

export function createGlowMat(hex, intensity = 2.4) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.0,
  });
}
