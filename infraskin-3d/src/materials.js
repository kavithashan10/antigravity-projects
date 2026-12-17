import * as THREE from 'three';
import { COLORS } from './constants.js';

export function createSharedMaterials() {
  const edgeMat = new THREE.LineBasicMaterial({
    color: COLORS.edgeHex,
    transparent: true,
    opacity: 0.85,
  });

  const faintEdgeMat = new THREE.LineBasicMaterial({
    color: 0x334155,
    transparent: true,
    opacity: 0.42,
  });

  const archWall = new THREE.MeshStandardMaterial({
    color: COLORS.archWall,
    roughness: 0.74,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const archWallCut = new THREE.MeshStandardMaterial({
    color: COLORS.archWallShade,
    roughness: 0.78,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const archSlab = new THREE.MeshStandardMaterial({
    color: COLORS.archSlab,
    roughness: 0.76,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const archGround = new THREE.MeshStandardMaterial({
    color: COLORS.archGround,
    roughness: 0.84,
    metalness: 0.14,
  });

  // Soft-touch matte polycarbonate shell with subtle sheen
  const enclosureMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.enclosure,
    roughness: 0.48,
    metalness: 0.05,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0x9fb8db),
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
  });

  // Brushed anodized aluminium base / accents
  const anodizedMat = new THREE.MeshPhysicalMaterial({
    color: 0x4a5568,
    roughness: 0.30,
    metalness: 0.86,
    clearcoat: 0.25,
    clearcoatRoughness: 0.28,
  });

  const amberBandMat = new THREE.MeshStandardMaterial({
    color: COLORS.copper,
    roughness: 0.28,
    metalness: 0.72,
  });

  const darkRubberMat = new THREE.MeshStandardMaterial({
    color: 0x171b23,
    roughness: 0.82,
    metalness: 0.08,
  });

  // Braided cable material with subtle diagonal weave bump/color canvas
  const braidCanvas = document.createElement('canvas');
  braidCanvas.width = 64;
  braidCanvas.height = 64;
  const bctx = braidCanvas.getContext('2d');
  bctx.fillStyle = '#1b2029';
  bctx.fillRect(0, 0, 64, 64);
  bctx.strokeStyle = '#333b4a';
  bctx.lineWidth = 4;
  for (let i = -64; i < 128; i += 12) {
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 64, 64);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(i + 64, 0);
    bctx.lineTo(i, 64);
    bctx.stroke();
  }
  const braidTex = new THREE.CanvasTexture(braidCanvas);
  braidTex.wrapS = THREE.RepeatWrapping;
  braidTex.wrapT = THREE.RepeatWrapping;
  braidTex.repeat.set(8, 2);
  braidTex.colorSpace = THREE.SRGBColorSpace;
  const braidedCableMat = new THREE.MeshStandardMaterial({
    map: braidTex,
    roughness: 0.72,
    metalness: 0.14,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd0d9e6,
    roughness: 0.22,
    metalness: 0.90,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: COLORS.copper,
    roughness: 0.26,
    metalness: 0.86,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: COLORS.pcbGreen,
    roughness: 0.40,
    metalness: 0.16,
  });

  const chipMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    roughness: 0.42,
    metalness: 0.28,
  });

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x4b748f,
    roughness: 0.2,
    metalness: 0.32,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: COLORS.foliage,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b503b,
    roughness: 0.9,
    metalness: 0.02,
  });

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x8d8272,
    roughness: 0.9,
    metalness: 0.04,
  });

  const terracottaMat = new THREE.MeshStandardMaterial({
    color: COLORS.terracotta,
    roughness: 0.78,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  // Radial circular solar PV texture + subtle crisp radial cells
  const solarCanvas = document.createElement('canvas');
  solarCanvas.width = 512;
  solarCanvas.height = 512;
  const sctx = solarCanvas.getContext('2d');
  sctx.fillStyle = '#09182c';
  sctx.fillRect(0, 0, 512, 512);
  sctx.strokeStyle = '#2d6ea8';
  sctx.lineWidth = 2;
  for (let r = 60; r <= 240; r += 45) {
    sctx.beginPath();
    sctx.arc(256, 256, r, 0, Math.PI * 2);
    sctx.stroke();
  }
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    sctx.beginPath();
    sctx.moveTo(256 + Math.cos(ang) * 40, 256 + Math.sin(ang) * 40);
    sctx.lineTo(256 + Math.cos(ang) * 245, 256 + Math.sin(ang) * 245);
    sctx.stroke();
  }
  sctx.strokeStyle = 'rgba(255,255,255,0.16)';
  sctx.lineWidth = 1;
  for (let x = 32; x < 512; x += 32) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, 512);
    sctx.stroke();
  }
  const solarTex = new THREE.CanvasTexture(solarCanvas);
  solarTex.colorSpace = THREE.SRGBColorSpace;
  const solarMat = new THREE.MeshPhysicalMaterial({
    map: solarTex,
    roughness: 0.14,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    iridescence: 0.35,
    iridescenceIOR: 1.4,
  });

  // Curved optical glass canopy material
  const glassCanopyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.08,
    metalness: 0.02,
    transmission: 0.58,
    transparent: true,
    opacity: 0.45,
    ior: 1.48,
    thickness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.28,
  });

  // Laser-etched OLED / e-ink badge texture
  const oledCanvas = document.createElement('canvas');
  oledCanvas.width = 256;
  oledCanvas.height = 128;
  const octx = oledCanvas.getContext('2d');
  octx.fillStyle = '#070b14';
  octx.fillRect(0, 0, 256, 128);
  octx.strokeStyle = '#2CE6FF';
  octx.lineWidth = 3;
  octx.strokeRect(8, 8, 240, 112);
  octx.fillStyle = '#94a3b8';
  octx.font = 'bold 20px sans-serif';
  octx.fillText('INFRASKIN', 24, 42);
  octx.fillStyle = '#2ED887';
  octx.font = 'bold 42px monospace';
  octx.fillText('96 OK', 24, 96);
  const oledTex = new THREE.CanvasTexture(oledCanvas);
  oledTex.colorSpace = THREE.SRGBColorSpace;
  const oledMat = new THREE.MeshBasicMaterial({ map: oledTex });

  return {
    edgeMat,
    faintEdgeMat,
    archWall,
    archWallCut,
    archSlab,
    archGround,
    enclosureMat,
    anodizedMat,
    amberBandMat,
    darkRubberMat,
    braidedCableMat,
    metalMat,
    copperMat,
    pcbMat,
    chipMat,
    windowMat,
    foliageMat,
    trunkMat,
    roadMat,
    terracottaMat,
    solarMat,
    glassCanopyMat,
    oledMat,
    setGroundColor(hex) {
      archGround.color.setHex(hex);
    },
  };
}

export function addArchEdges(object, edgeMat, thresholdAngle = 24) {
  object.traverse((child) => {
    if (!child.isMesh || child.userData.noEdges) return;
    const edges = new THREE.EdgesGeometry(child.geometry, thresholdAngle);
    const line = new THREE.LineSegments(edges, edgeMat);
    line.userData.isArchEdge = true;
    child.add(line);
  });
  return object;
}

export function createArchitecturalBase(radius = 12, mats) {
  const group = new THREE.Group();
  const discGeo = new THREE.CylinderGeometry(radius, radius * 1.02, 0.18, 56);
  const disc = new THREE.Mesh(discGeo, mats.archGround);
  disc.position.y = -0.09;
  disc.receiveShadow = true;
  disc.userData.noEdges = true;
  group.add(disc);

  const ringGeo = new THREE.RingGeometry(radius - 0.04, radius, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
    color: COLORS.cyanHex,
    transparent: true,
    opacity: 0.25,
  }));
  ring.position.y = 0.006;
  group.add(ring);

  const grid = new THREE.GridHelper(radius * 1.55, 22, 0x3b4c6b, 0x243046);
  grid.position.y = 0.004;
  grid.material.transparent = true;
  grid.material.opacity = 0.26;
  group.add(grid);

  return group;
}

export function statusColorHex(status) {
  if (status === 'red') return COLORS.redHex;
  if (status === 'amber') return COLORS.statusAmberHex;
  return COLORS.greenHex;
}
