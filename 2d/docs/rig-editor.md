# Rig Editor

A full-screen editor for placing rig parts and animating the rigged characters by hand. Open it from **Settings → 🦴 Rig Editor** on the main menu (`pages/rig-editor.html`, logic in `js/core/rig-editor.js`).

Rigs it covers: **Player** (the wizard, every weapon), **Seraphel**, **Deep Root Horror**, **Inferno Dragon**. Tiers (base / alpha / elder / tyrant) and boss phases can be switched in the top bar.

## How to use it

- **Top bar:** pick the rig, tier, phase, weapon (player), and the state or attack to look at. Play/pause, speed, zoom, flip, recentre, undo/redo (Ctrl+Z / Ctrl+Y), Import code, Copy code.
- **Left panel:** every part of the rig (eye = show/hide, click to select, orange dot = edited) and the rig's joint offsets.
- **Stage:** drag a selected part to move it; arrow keys nudge it; wheel zooms; right-drag pans. Dragging moves in screen axes; the part sliders move in the part's own (rotated) frame.
- **Right panel:** the sliders of the current pose, then the selected part's `dx, dy, rot, sx, sy`.
- **Timeline:** for animated states, drag the diamonds to retime keyframes, click the track to add one at the playhead, delete the selected one. Three kinds of state exist: *static* (one pose), *anim* (free keyframes over one loop), *cut* (wind-up / strike / follow-through at 0, 0.5, 1).
- Your work is kept as a draft in the browser (`localStorage` key `magicBattle_rigEditorDraft`). It changes nothing in the game by itself.

## Getting your design into the game

1. Click **Copy code**. 
2. Paste it to Claude, or replace the whole of `js/data/rig-edits.js` with it. Reload the game: every rig reads that file at load.
3. To start over, set the file back to `window.RIG_EDITS = { "version": 1 };`.

## The format

```js
window.RIG_EDITS = {
  "version": 1,
  "<rigId>": {                       // player | seraphel | deepRoot | inferno
    "parts": { "<part>": { "dx":0, "dy":0, "rot":0, "sx":1, "sy":1, "hide":false } },
    "poses": { "<state>": [ { "t":0, "p": { "<param>": 0.0 } }, ... ] },
    "skel":  { "<jointKey>": 0 }
  }
};
```

Only what you changed is written. Read through `js/core/rig-edits.js` (`window.RigEdits`: `get, part, sample, sampleKeys, skel, withPart, lerp`).

How each rig uses it:

- **Deep Root / Inferno** (`deep-root-rig.js`, `inferno-rig.js`): poses are sampled into the eased pose targets by pose name (`idle`, `sweep`, `death`...). Part edits apply per part; far-side copies end in `B` (`thighB`, `wingB`). Joint offsets (`clubX/Y`, `neckX/Y`, ...) come from `skel`.
- **Seraphel** (`seraphel-kit.js`): `applyEdits()` rewrites the `POSE` table in place; a single pose takes the key at t=0, a cut takes keys 0 / .5 / 1. Parts: far wing `wingFar`, extra wings `wingExtra`, phase-2 `wing_broken`.
- **Player** (`player-rig.js`, `melee-weapons.js`): body part edits apply in `part()`/`segment()` (back limbs: `sleeveB, handB, legB, bootB`). Melee pose sets (SLASH, CROSS, HEAVY, THRUST, UPPER, DOWN, PUNCH, COMPACT, BACKSTEP, SPIN, OVERHEAD, VAULT, WIDE, LOW, RAM) are rewritten in place from keys 0 / .5 / 1 (`MELEE_POSE_SETS`).

## What can be changed (v3)

- **Every part:** move, turn, scale (negative mirrors), opacity (`alpha`), hide. Number boxes accept any value; the sliders only show a normal range.
- **Every pose number** of every state; sliders reach past the usual range.
- **Skeleton (`skel`):** Deep Root / Inferno joint offsets; Seraphel bone lengths and positions (`hipX, hipY, spine, neck, shFx, shBx, shY, arm1, arm2, thigh, wingLift`); the player's bones (`sk.thigh, sk.shin, sk.spine, sk.upperArm, ...`).
- **Player weapons:** length, thickness and grip (`wpn.<weapon>.len|thin|main`), the resting hold (`rest.<weapon>.arm|w|back|reach`), and the weapon art as a part (`w_<weapon>`). All of these are added to the game's own number.
- **Player everyday poses:** standing, running (a looping walk cycle with keyframes), jumping, falling, dashing (`st_idle`, `st_run`, ...). Their starting values are read from the game's own walk / jump code. Once edited, the pose replaces that code for the state. Casting poses stay automatic (the aim drives them).

## Animating any part and any joint (v4)

- **Animated parts:** in the parts panel, the button under "Placement" switches between *Fixed* (the part sits there in every pose) and *Animated: this pose only*. Animated values are stored in the selected keyframe as `pt.<part>.<dx|dy|rot|sx|sy|alpha>`, so any part (jaw, head, a wing, a leg, the sword...) can move, turn, scale or fade as part of an attack or idle. A ◆ in the parts list marks a part that is animated somewhere. Dragging and arrow keys follow the same switch.
- **Dragon (Inferno):** each of the 5 neck and 9 tail segments has its own bend (`nk0..4`, `tl0..8`), plus neck/tail length and thickness, head X/Y, jaw angle and hinge position, far wing raise, and each leg's angle (`legF, legH, legFB, legHB`).
- **Deep Root:** each of the 12 whip-vine segments (`ws0..11`) and 9 segments of each tendril (`td<j>_<i>`), both feet, hips height, head and jaw position/angle.
- **Seraphel:** each leg and knee (`LF, LB, KF, KB`), back elbow (`EB`), head tilt (`HD`), each wing (`WF, WN`).
- **Player:** animated parts work in every melee set and in the everyday poses.

## Limits

- Attacks that write a pose inline instead of using a named set are not in the list. Draw order (which part is in front) and recolouring are not editable.
- The editor runs the real game in a hidden frame, so it takes a few seconds to load.
- Not play-tested end to end with a long fight; edits were checked by baking a sample into the data file and reading the pose values the game used.
- A new script that reads edits needs its `?v=` bumped in `pages/dungeon.html` (and `pages/inventory.html` for the player).
