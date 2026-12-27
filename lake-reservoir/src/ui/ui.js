import { SCENES, NOTE } from '../copy.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function splitTitleIntoLines(titleEl, text) {
  const words = text.trim().split(/\s+/);
  if (words.length <= 1) {
    titleEl.textContent = '';
    const mask = document.createElement('span');
    mask.className = 'line-mask';
    const inner = document.createElement('span');
    inner.className = 'line-inner';
    inner.style.setProperty('--line-i', '0');
    inner.textContent = text;
    mask.appendChild(inner);
    titleEl.appendChild(mask);
    return;
  }

  titleEl.textContent = '';
  const wordSpans = [];
  for (let i = 0; i < words.length; i += 1) {
    if (i > 0) titleEl.appendChild(document.createTextNode(' '));
    const span = document.createElement('span');
    span.textContent = words[i];
    titleEl.appendChild(span);
    wordSpans.push(span);
  }

  const lines = [];
  let currentLine = [];
  let currentTop = null;

  for (let i = 0; i < wordSpans.length; i += 1) {
    const top = wordSpans[i].getBoundingClientRect().top;
    if (currentTop === null || Math.abs(top - currentTop) <= 4) {
      currentLine.push(words[i]);
      if (currentTop === null) currentTop = top;
    } else {
      lines.push(currentLine.join(' '));
      currentLine = [words[i]];
      currentTop = top;
    }
  }
  if (currentLine.length > 0) {
    lines.push(currentLine.join(' '));
  }

  titleEl.textContent = '';
  for (let i = 0; i < lines.length; i += 1) {
    const mask = document.createElement('span');
    mask.className = 'line-mask';
    const inner = document.createElement('span');
    inner.className = 'line-inner';
    inner.style.setProperty('--line-i', String(i));
    inner.textContent = lines[i];
    mask.appendChild(inner);
    titleEl.appendChild(mask);
  }
}

function createLabelEntry() {
  const root = document.createElement('div');
  root.className = 'label is-right';
  root.hidden = true;

  const dot = document.createElement('span');
  dot.className = 'label-dot';

  const line = document.createElement('span');
  line.className = 'label-line';

  const text = document.createElement('div');
  text.className = 'label-text';

  const nameEl = document.createElement('span');
  nameEl.className = 'label-name';

  const noteEl = document.createElement('span');
  noteEl.className = 'label-note';

  text.append(nameEl, noteEl);
  root.append(dot, line, text);

  return {
    root,
    nameEl,
    noteEl,
    name: '',
    note: '',
    side: 'right',
    visible: false,
    lastSeen: 0,
  };
}

export function createUI({ onExplore, onExit, onDepth, onCut } = {}) {
  const scrollTrack = document.getElementById('scroll-track');
  const copyRegion = document.getElementById('copy-region');
  const gaugeWater = document.getElementById('gauge-water');
  const gaugeMarker = document.getElementById('gauge-marker');
  const gaugeReading = document.getElementById('gauge-reading');
  const labelsEl = document.getElementById('labels');
  const btnExplore = document.getElementById('btn-explore');
  const btnExit = document.getElementById('btn-exit');
  const exploreBar = document.getElementById('explore-bar');
  const depthInput = document.getElementById('core-depth');
  const depthVal = document.getElementById('core-depth-val');
  const exploreStored = document.getElementById('explore-stored');
  const btnCut = document.getElementById('btn-cut');
  let loaderEl = document.getElementById('loader');
  const loaderFill = document.getElementById('loader-fill');

  // Keep scroll track heights synced with SCENES
  if (scrollTrack) {
    const existing = scrollTrack.querySelectorAll('section[data-scene]');
    if (existing.length !== SCENES.length) {
      scrollTrack.textContent = '';
      for (const scene of SCENES) {
        const sec = document.createElement('section');
        sec.dataset.scene = scene.id;
        sec.style.height = `${scene.vh}vh`;
        scrollTrack.appendChild(sec);
      }
    } else {
      for (let idx = 0; idx < SCENES.length; idx += 1) {
        existing[idx].dataset.scene = SCENES[idx].id;
        existing[idx].style.height = `${SCENES[idx].vh}vh`;
      }
    }
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let currentScene = -1;
  let currentBlock = null;
  let enterTimer = 0;
  let leaveTimer = 0;
  let settleTimer = 0;
  let cutOpen = false;
  let frameId = 0;
  const labelMap = new Map();

  function clearTimers() {
    if (enterTimer) {
      clearTimeout(enterTimer);
      enterTimer = 0;
    }
    if (leaveTimer) {
      clearTimeout(leaveTimer);
      leaveTimer = 0;
    }
    if (settleTimer) {
      clearTimeout(settleTimer);
      settleTimer = 0;
    }
  }

  function buildCopyBlock(scene, index) {
    const block = document.createElement('div');
    block.className = 'copy-block';

    const titleEl = document.createElement(index === 0 ? 'h1' : 'h2');
    titleEl.className = 'copy-title';
    titleEl.textContent = scene.title;

    const bodyEl = document.createElement('p');
    bodyEl.className = 'copy-body';
    bodyEl.textContent = scene.body;

    block.append(titleEl, bodyEl);

    if (scene.end && NOTE) {
      const noteEl = document.createElement('p');
      noteEl.className = 'copy-note';
      noteEl.textContent = NOTE;
      block.appendChild(noteEl);
    }

    return { block, titleEl };
  }

  function renderScene(index, animate) {
    const scene = SCENES[index];
    if (!scene || !copyRegion) return;

    clearTimers();

    const staleLeaving = copyRegion.querySelectorAll('.copy-block.is-leaving');
    for (const el of staleLeaving) el.remove();

    const shouldAnimate = animate && !reducedMotion.matches && copyRegion.clientWidth > 0;
    const outgoing = currentBlock;

    if (!shouldAnimate) {
      if (outgoing) outgoing.remove();
      const { block } = buildCopyBlock(scene, index);
      block.classList.add('is-in');
      copyRegion.appendChild(block);
      currentBlock = block;
      return;
    }

    let delay = 0;
    if (outgoing) {
      outgoing.classList.remove('is-in');
      outgoing.classList.add('is-leaving');
      leaveTimer = setTimeout(() => {
        outgoing.remove();
        leaveTimer = 0;
      }, 270);
      delay = 80;
    }

    const { block, titleEl } = buildCopyBlock(scene, index);
    copyRegion.appendChild(block);
    currentBlock = block;

    if (copyRegion.clientWidth > 0) {
      splitTitleIntoLines(titleEl, scene.title);
    }

    // Force layout so initial transform/opacity state is committed before adding .is-in
    void block.offsetWidth;

    const triggerEnter = () => {
      enterTimer = 0;
      if (currentBlock !== block) return;
      block.classList.add('is-in');
      // Unwrap temporary line masks after the rise finishes so resize flows naturally
      settleTimer = setTimeout(() => {
        settleTimer = 0;
        if (currentBlock === block && !block.classList.contains('is-leaving')) {
          titleEl.textContent = scene.title;
        }
      }, 850);
    };

    if (delay > 0) {
      enterTimer = setTimeout(triggerEnter, delay);
    } else {
      requestAnimationFrame(triggerEnter);
    }
  }

  btnExplore?.addEventListener('click', () => {
    onExplore?.();
  });

  btnExit?.addEventListener('click', () => {
    onExit?.();
  });

  depthInput?.addEventListener('input', () => {
    const value = Number(depthInput.value);
    if (depthVal) depthVal.textContent = `${value} ft`;
    onDepth?.(value);
  });

  btnCut?.addEventListener('click', () => {
    cutOpen = !cutOpen;
    btnCut.setAttribute('aria-pressed', String(cutOpen));
    btnCut.textContent = cutOpen ? 'Close the cut' : 'Open the cut';
    onCut?.(cutOpen);
  });

  // Render initial scene immediately behind the loader
  if (SCENES.length > 0) {
    currentScene = 0;
    document.body.classList.toggle('dark', Boolean(SCENES[0].dark));
    renderScene(0, false);
  }

  return {
    setLoading(p) {
      if (!loaderEl || !Number.isFinite(p)) return;
      const progress = clamp(p, 0, 1);
      if (loaderFill) {
        loaderFill.style.transform = `scaleX(${progress})`;
      }
      loaderEl.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
      if (progress >= 1) {
        loaderEl.remove();
        loaderEl = null;
      }
    },

    setScene(i) {
      if (!Number.isInteger(i) || i < 0 || i >= SCENES.length) return;
      document.body.classList.toggle('dark', Boolean(SCENES[i].dark));
      if (i === currentScene) return;
      const animate = currentScene !== -1;
      currentScene = i;
      renderScene(i, animate);
    },

    setGauge({ feet, waterFeet } = {}) {
      if (Number.isFinite(feet)) {
        const clampedFeet = clamp(feet, 0, 500);
        if (gaugeMarker) {
          gaugeMarker.style.top = `${(clampedFeet / 500) * 100}%`;
        }
        if (gaugeReading) {
          gaugeReading.textContent = `${Math.round(clampedFeet)} ft`;
        }
      }

      if (gaugeWater) {
        if (waterFeet === null || waterFeet === undefined || !Number.isFinite(waterFeet)) {
          gaugeWater.hidden = true;
        } else {
          const clampedWater = clamp(waterFeet, 0, 500);
          gaugeWater.style.top = `${(clampedWater / 500) * 100}%`;
          gaugeWater.hidden = false;
        }
      }
    },

    setLabels(list) {
      if (!labelsEl) return;
      frameId += 1;

      if (Array.isArray(list)) {
        for (let k = 0; k < list.length; k += 1) {
          const item = list[k];
          if (!item || item.id == null) continue;

          let entry = labelMap.get(item.id);
          if (!entry) {
            entry = createLabelEntry();
            labelMap.set(item.id, entry);
            labelsEl.appendChild(entry.root);
          }

          entry.lastSeen = frameId;

          const side = item.side === 'left' ? 'left' : 'right';
          if (entry.side !== side) {
            entry.root.classList.toggle('is-left', side === 'left');
            entry.root.classList.toggle('is-right', side === 'right');
            entry.side = side;
          }

          const name = item.name == null ? '' : String(item.name);
          if (entry.name !== name) {
            entry.nameEl.textContent = name;
            entry.name = name;
          }

          const note = item.note == null ? '' : String(item.note);
          if (entry.note !== note) {
            entry.noteEl.textContent = note;
            entry.noteEl.hidden = note === '';
            entry.note = note;
          }

          if (!entry.visible) {
            entry.root.hidden = false;
            entry.visible = true;
          }

          const x = Number.isFinite(item.x) ? item.x : 0;
          const y = Number.isFinite(item.y) ? item.y : 0;
          entry.root.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
      }

      for (const entry of labelMap.values()) {
        if (entry.lastSeen !== frameId && entry.visible) {
          entry.root.hidden = true;
          entry.visible = false;
        }
      }
    },

    setStored(text) {
      if (exploreStored) {
        exploreStored.textContent = text == null ? '' : String(text);
      }
    },

    setExplore(on) {
      const active = Boolean(on);
      const prevActive = document.body.classList.contains('explore');
      document.documentElement.classList.toggle('explore', active);
      document.body.classList.toggle('explore', active);

      if (btnExplore) btnExplore.hidden = active;
      if (btnExit) btnExit.hidden = !active;
      if (exploreBar) exploreBar.hidden = !active;

      if (active && document.activeElement === btnExplore) {
        btnExit?.focus();
      } else if (!active && prevActive) {
        if (
          document.activeElement === btnExit ||
          (exploreBar && exploreBar.contains(document.activeElement))
        ) {
          btnExplore?.focus();
        }
        if (currentScene >= 0) {
          renderScene(currentScene, false);
        }
      }
    },
  };
}
