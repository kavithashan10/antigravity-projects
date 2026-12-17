import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildSchoolScene } from './schoolModel.js';

export function createSchoolChapter(mats, { onDashboardUpdate, onAlertState, onStormMood }) {
  const school = buildSchoolScene(mats, { includeInteractive: true });
  const { group, nodes, pulseSystem, scenarioAssets } = school;

  // Scenario state machine: 'healthy' | 'load' | 'monsoon'
  let scenario = 'healthy';
  let scenarioTime = 0;
  let cutaway = true;
  let elapsed = 0;

  // 8-node telemetry history for live sparklines
  const telemetry = nodes.map((n, idx) => ({
    id: n.id,
    label: n.label,
    status: 'green',
    value: idx === 4 ? 15 : 0.1,
    unit: idx === 4 ? '%' : '°',
    history: Array.from({ length: 16 }, () => (idx === 4 ? 15 : 0.1)),
  }));

  let sampleAccum = 0;

  function setCutaway(enabled) {
    cutaway = enabled;
    scenarioAssets.frontGlass.visible = !enabled;
  }

  function reset() {
    scenario = 'healthy';
    scenarioTime = 0;
    scenarioAssets.loadBlock.visible = false;
    scenarioAssets.beamB1Group.position.y = 5.18;
    scenarioAssets.beamB1Group.rotation.z = 0;
    scenarioAssets.wetPatch.visible = false;
    scenarioAssets.rainGroup.visible = false;

    nodes.forEach((n, i) => {
      n.setStatus('green', 4.4);
      pulseSystem.tracks[i].setColor(COLORS.greenHex);
      telemetry[i].status = 'green';
      telemetry[i].value = i === 4 ? 15 : 0.1;
    });

    onAlertState?.({
      health: 96,
      badge: 'GREEN',
      toast: null,
      sms: null,
      workflowStep: null,
    });
    onStormMood?.(false);
    onDashboardUpdate?.(telemetry);
  }

  function triggerLoadTest() {
    reset();
    scenario = 'load';
    scenarioTime = 0;
    scenarioAssets.loadBlock.visible = true;
    scenarioAssets.loadBlock.position.y = 7.4;
    onAlertState?.({
      health: 92,
      badge: 'GREEN',
      toast: 'Applying 10 kg load test on Classroom Beam B1…',
      sms: null,
      workflowStep: 'Monitoring beam deflection…',
    });
  }

  function triggerMonsoonSeepage() {
    reset();
    scenario = 'monsoon';
    scenarioTime = 0;
    scenarioAssets.rainGroup.visible = true;
    scenarioAssets.wetPatch.visible = true;
    scenarioAssets.wetPatch.scale.set(0.15, 1, 0.15);
    onStormMood?.(true);
    onAlertState?.({
      health: 88,
      badge: 'GREEN',
      toast: 'Monsoon water spray / roof seepage started on Slab B2…',
      sms: null,
      workflowStep: 'Detecting moisture climb…',
    });
  }

  reset();

  function update(dt, calm) {
    elapsed += dt;
    pulseSystem.update(dt, calm);

    // Subtle LED blink on nodes
    nodes.forEach((n, i) => {
      if (calm) return;
      const pulse = 4.0 + Math.sin(elapsed * 3.5 + i * 0.8) * 1.1;
      n.ledMat.emissiveIntensity = pulse;
    });

    if (scenario === 'load') {
      scenarioTime += dt;
      const p = Math.min(1, scenarioTime / 3.2);
      // Drop load weight smoothly onto roof over Beam B1
      scenarioAssets.loadBlock.position.y = THREE.MathUtils.lerp(7.4, 5.95, Math.min(1, scenarioTime / 0.8));
      // Beam visibly deflects
      scenarioAssets.beamB1Group.position.y = 5.18 - p * 0.22;
      scenarioAssets.beamB1Group.rotation.z = -p * 0.06;

      const tiltVal = +(0.1 + p * 2.2).toFixed(1);
      telemetry[2].value = tiltVal;

      if (scenarioTime >= 3.2 && telemetry[2].status !== 'amber') {
        telemetry[2].status = 'amber';
        nodes[2].setStatus('amber', 3.4);
        pulseSystem.tracks[2].setColor(COLORS.statusAmberHex);
        onAlertState?.({
          health: 74,
          badge: 'AMBER',
          toast: '10 kg beam load → 2.3° tilt → Amber alert in 3.2 s',
          sms: null,
          workflowStep: 'Headmaster notified · Structural watch active',
        });
      }
    } else if (scenario === 'monsoon') {
      scenarioTime += dt;
      // Rain animation
      if (!calm) {
        for (const d of scenarioAssets.rainDrops) {
          d.position.y -= dt * 7.5;
          if (d.position.y < 5.5) d.position.y = 11.2;
        }
      }

      if (scenarioTime < 2.6) {
        const p = Math.min(1, scenarioTime / 2.2);
        scenarioAssets.wetPatch.scale.set(0.2 + p * 1.4, 1, 0.2 + p * 1.4);
        telemetry[4].value = Math.round(15 + p * 63);
      }

      if (scenarioTime >= 2.2 && scenarioTime < 5.6 && telemetry[4].status !== 'red') {
        telemetry[4].status = 'red';
        telemetry[4].value = 78;
        nodes[4].setStatus('red', 5.0);
        pulseSystem.tracks[4].setColor(COLORS.redHex);
        onAlertState?.({
          health: 42,
          badge: 'RED',
          toast: 'Moisture 15% → 78% (45 s test equiv.) → RED ALERT + SMS!',
          sms: {
            en: '⚠ InfraSkin: Roof slab B2 moisture 78% – inspect immediately',
            hi: '⚠ इन्फ्रास्किन: छत स्लैब B2 में 78% नमी — तुरंत जांच करें',
            ta: '⚠ InfraSkin: கூரை தளம் B2 ஈரப்பதம் 78% – உடனே ஆய்வு செய்க',
          },
          workflowStep: '1/3 Headmaster gets SMS/WhatsApp alert',
        });
      } else if (scenarioTime >= 5.6 && scenarioTime < 8.4) {
        onAlertState?.({
          health: 48,
          badge: 'RED',
          toast: 'Engineer dispatched to inspect Roof Slab B2',
          sms: {
            en: '⚠ InfraSkin: Roof slab B2 moisture 78% – inspect immediately',
            hi: '⚠ इन्फ्रास्किन: छत स्लैब B2 में 78% नमी — तुरंत जांच करें',
            ta: '⚠ InfraSkin: கூரை தளம் B2 ஈரப்பதம் 78% – உடனே ஆய்வு செய்க',
          },
          workflowStep: '2/3 Engineer inspects → Waterproofing repair scheduled',
        });
      } else if (scenarioTime >= 8.4 && scenarioTime < 11.0 && telemetry[4].status === 'red') {
        // Return to green after repair
        telemetry[4].status = 'green';
        telemetry[4].value = 18;
        nodes[4].setStatus('green', 2.6);
        pulseSystem.tracks[4].setColor(COLORS.greenHex);
        scenarioAssets.rainGroup.visible = false;
        scenarioAssets.wetPatch.visible = false;
        onStormMood?.(false);
        onAlertState?.({
          health: 95,
          badge: 'GREEN',
          toast: 'Repair complete — Roof Slab B2 returned to GREEN baseline',
          sms: null,
          workflowStep: '3/3 Repair verified · Building healthy',
        });
      }
    }

    // Update sparkline history every ~0.35s
    sampleAccum += dt;
    if (sampleAccum >= 0.35) {
      sampleAccum = 0;
      telemetry.forEach((item, i) => {
        const jitter = (Math.sin(elapsed * 2.1 + i * 1.7) * 0.04);
        const v = item.status === 'green' && scenario === 'healthy'
          ? +(item.value + jitter).toFixed(2)
          : item.value;
        item.history.push(v);
        if (item.history.length > 16) item.history.shift();
      });
      onDashboardUpdate?.(telemetry);
    }
  }

  return {
    group,
    setCutaway,
    triggerLoadTest,
    triggerMonsoonSeepage,
    reset,
    update,
    getState: () => ({ scenario, cutaway }),
  };
}
