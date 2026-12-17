import * as THREE from 'three';
import { COLORS } from './constants.js';

/**
 * Reusable pool of pulsing LoRa signal arcs & travelling glowing orbs.
 */
export function createPulseArcSystem(parentGroup, arcsConfig, colorHex = COLORS.amberHex) {
  const pulseGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const pulseMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 4.6,
  });

  const lineMat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.42,
  });

  const tracks = arcsConfig.map((cfg, idx) => {
    const mid = cfg.from.clone().lerp(cfg.to, 0.5);
    mid.y += cfg.arcHeight ?? 2.0;
    const curve = new THREE.QuadraticBezierCurve3(cfg.from.clone(), mid, cfg.to.clone());
    const pts = curve.getPoints(28);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, lineMat);
    parentGroup.add(line);

    const orb = new THREE.Mesh(pulseGeo, pulseMat.clone());
    parentGroup.add(orb);

    return {
      curve,
      orb,
      line,
      phase: (idx * 0.23) % 1,
      speed: cfg.speed ?? 0.45,
      active: true,
      setColor(hex) {
        orb.material.color.setHex(hex);
        orb.material.emissive.setHex(hex);
      },
    };
  });

  function update(dt, calm = false) {
    for (const t of tracks) {
      if (!t.active) {
        t.orb.visible = false;
        continue;
      }
      t.orb.visible = true;
      if (!calm) {
        t.phase = ((t.phase + dt * t.speed) % 1 + 1) % 1;
      } else {
        t.phase = 0.5;
      }
      t.curve.getPoint(Math.min(0.9999, Math.max(0, t.phase)), t.orb.position);
      const s = 0.75 + Math.sin(t.phase * Math.PI) * 0.65;
      t.orb.scale.setScalar(s);
    }
  }

  return { tracks, update };
}
