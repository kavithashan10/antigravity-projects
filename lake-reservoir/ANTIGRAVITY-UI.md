# Antigravity: build the interface

Claude is building the 3D scene (Blender model + three.js) at the same time. You build the interface that sits over it.
**Create or edit only** `src/ui/ui.js`, `src/ui/style.css`, `src/ui/markup.html`. Do not touch anything else and do not run npm.
Aim to finish in about 10 minutes. Leave no server or background task running when you end.

Designs (from Figma, 1440 x 810): `design/1-lake.png`, `3-rings.png`, `4-rain.png`, `5-deep-water.png`. The flat drawing in them stands
in for the live 3D; ignore it. Match the type, the spacing and the gauge. Two fixes to the design: the copy block must always sit in the
clear sky area (top left, max 40% of the width), and the gauge marker must not cover the scale numbers: put it on the right
of the board with the current reading beside it.

## Pieces
- **Copy**: title and body per scene from `src/copy.js` (`SCENES`, `NOTE`). Scene 0 uses the large title. `h1` once, then `h2`.
- **Staff gauge** (the signature element): a red and white depth board, like the one on a real reservoir, 0 to 500 ft, on the right. It is the
  scroll indicator. A marker shows the camera's depth in feet. A thin blue line on the board shows the water level when it is given.
- **Labels**: leader-line callouts (name + note) that Claude positions from 3D points every frame.
- **Explore**: button "Turn the model yourself", top right. In explore mode hide copy and gauge, show "Back to the story", a depth slider
  ("Core depth", 100 to 500 ft, step 50) with the stored volume beside it, and a toggle "Open the cut / Close the cut".
- **Loading**: plain text "Filling the lake" with a thin progress line.

## Type and colour
`Funnel Display` (500, 600) for titles and figures, `Funnel Sans` (400, 500) for the rest; Claude inlines the fonts, just use the families.
mist #D5E1E3, deep #08323B, ink #10272B, ink-soft #47595C, paper #F7FAFA, water #1C7D8E, sand #DCBD86, clay #A8552F, marker #D93A24.
No cards, no glass or blur, no drop shadows, no gradients on text, no all-caps, no small label above titles, no scene numbers, no arrows in
buttons. Text sits directly on the scene. Body text at least 17 px at 1280 wide. Text contrast at least 4.5:1.

## Motion
Copy changes with the scroll: each title's lines rise out of a mask (600 ms, cubic-bezier(.22,1,.36,1)), the body follows; leaving copy goes up and out
in 250 ms. Only transform and opacity. With `prefers-reduced-motion`, just swap. No other animation.

## Contract: `src/ui/ui.js` must export exactly this
```js
import { SCENES, NOTE } from '../copy.js';
export function createUI({ onExplore, onExit, onDepth, onCut }) {
  return {
    setLoading(p),                    // 0..1, removes the loader at 1
    setScene(i),                      // show scene i's copy; toggles body.dark from SCENES[i].dark
    setGauge({ feet, waterFeet }),    // feet: camera depth 0..500; waterFeet: level below full, or null to hide the line
    setLabels(list),                  // [{ id, name, note, x, y, side: 'left'|'right' }] in px; call every frame, reuse DOM, hide missing ids
    setStored(text),                  // explore mode, e.g. '42 billion litres'
    setExplore(on),
  };
}
```
`markup.html` is injected into `<body>` before the script and must include the scroll track: one empty `<section data-scene="id">` per scene
with height `vh` from SCENES (ui.js may create them). The canvas `#gl` is fixed behind everything. Keyboard focus visible, buttons at
least 44 px high. Phone (390 px): copy at the bottom over a plain mist or deep band, gauge slim at the right edge. Check 1280 x 585, 1920 x 1080, 390 x 844.

Reply with what you built and anything Claude must know.
