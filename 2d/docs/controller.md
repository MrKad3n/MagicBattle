# Playing with a controller

`js/core/gamepad.js` (loaded by `pages/dungeon.html`) turns any "standard" gamepad the browser knows (Xbox, PlayStation, most others) into the keyboard and mouse events the game already listens to. Nothing in the game reads the pad directly, so every key the game understands works from a pad, and new keys only need a line in the script's `BUTTON_KEYS`.

| Controller | Does | Same as |
|---|---|---|
| Left stick / D-pad | move, climb, aim up and down attacks | W A S D |
| Right stick | aim: a gold reticle orbits the player | the mouse cursor |
| A / Cross | jump | Space |
| B / Circle | dash | Shift |
| X / Square | interact, weapon special, item active | E |
| Y / Triangle | swap hand | Q |
| RT / R2 | cast / attack (hold for a heavy attack or a held spell) | left mouse |
| LT / L2 | guard / block (a tap parries; a shield blocks) | right mouse |
| LB / RB | previous / next spell slot | 1–5 |
| Left stick click | innate hands | F |
| Right stick click | Lightstep backstep | B |
| View / Share | inventory | M |
| Menu / Options | close a window | Escape |

- With the right stick at rest the reticle keeps its last direction; after 1.5 s without aiming it follows the way you walk.
- Moving the real mouse hands aiming back to the mouse at once (the reticle hides).
- A toast says when a controller connects or disconnects; letting go of the window releases every held button.
- Menus outside a run (main menu, inventory pages) are still mouse and keyboard.
- Testing without a pad: replace `navigator.getGamepads` with a function that returns a fake pad object (`{ connected:true, buttons:[{pressed,value}…], axes:[lx,ly,rx,ry] }`) and change its values; the script polls every frame.

## Menus and rebinding

- Menus use `js/core/pad-nav.js`: D-pad / left stick moves the gold ring, **A** presses, **B** goes back, **LB / RB** change tab, the right stick scrolls.
- Esc (Menu / Options button) pauses a run. Pause > Controls rebinds keys and controller buttons, aim reach and the stick dead zone. See `docs/quality-of-life.md`.
