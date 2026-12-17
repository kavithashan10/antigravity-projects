import { buildSchoolScene } from './schoolModel.js';

export function createImpactChapter(mats) {
  // Healthy school slowly rotating with all 8 green nodes and peaceful pulses
  const school = buildSchoolScene(mats, { includeInteractive: false });
  const { group, pulseSystem, nodes } = school;

  function update(dt, calm) {
    pulseSystem.update(dt, calm);
    if (!calm) {
      group.rotation.y += dt * 0.12;
      nodes.forEach((n, i) => {
        n.ledMat.emissiveIntensity = 2.2 + Math.sin(performance.now() * 0.003 + i) * 0.4;
      });
    }
  }

  return { group, update };
}
