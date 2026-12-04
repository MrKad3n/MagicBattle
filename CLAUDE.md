# Magic Battle — notes for AI assistants

A browser game in plain HTML/JS (no build step), in two modes that share one account, save and magic engine:

- `index.html` (repo root) — the menu that picks **2D** or **3D**.
- `2d/` — the full 2D game. Its entry point is `2d/index.html` (main menu and world map); all play modes run in `2d/pages/dungeon.html`. See the "Project layout" section of `2d/README.md` for the folders. **Every path in the rest of this file is relative to `2d/`** unless it starts with `3d/`.
- `3d/` — the 3D preview (Three.js, vendored in `3d/vendor/three/`): a fire sandbox arena with the rune-magic system, melee, five Fire Dungeon enemies and Ignaroth.
  - `3d/index.html` has `<base href="../2d/">` and loads the 2D game's own `js/magic/*`, Rune Forge, `js/combat/melee-weapons.js` and cloud save. **Nothing is forked**: a change to the magic engine or the weapon sets changes both modes.
  - `3d/js/`: `main.js` (loop, input, camera), `core.js` (shared state; engine px ↔ world units), `magic.js` (engine host + 3D spell renderer), `player.js` + `weapons.js` (melee), `rig.js` (models + auto-rig), `enemies.js`, `boss.js`, `fx.js`, `world.js`, `ui.js`.
  - The engine simulates on the ground plane: engine `(x, y)` px → world `(x / 30, height, y / 30)`.
  - Textures in `3d/assets/tex/` and the character meshes in `3d/assets/models/*.glb` (wizard, imp, serpent, mage, golem, dragon) were generated with Higgsfield (concept image → `sam_3_3d` mesh, 1 credit each; pass a `prompt` and `detection_threshold: 0.2` or the job fails).
  - The meshes arrive with no skeleton. `3d/js/rig.js` gives each one bones and skin weights by rule (joint list + "which joints does this vertex follow"). A missing GLB falls back to the code-built stand-in in `player.js` / `enemies.js` / `boss.js`. The Fire Sprite and the training dummy are still code-built.
  - `3d/tools/viewer.html?m=<name>` shows a model from the front, side and top (use it to read joint positions for a new rig).
  - Tests can drive the game without the page being drawn: `G3D.step(1/60, n)` in the console.
  - To look at one joint, set `G3D.debugCam = { target, pos }` (two `THREE.Vector3`); clear it with `null`.
  - Spells have a height in 3D: a cast flies along the line from the hand to the cursor's point (a foe, chest height over the ground, or up in the air when the cursor is on the sky). `magic.js` keeps that line per cast (`lifts`) and its `hitRect` host hook makes a creature well above or below a body of energy unreachable.
  - The floor is solid to spells: the cursor on the ground is a spot on the floor, and energy that flies down onto it counts as hitting a surface (`isSolid` host hook, `v.onFloor`).
  - **Every other enemy** (62 of them) can be placed from the spawn menu as a model on a stand with no behaviour (`Statue` in `enemies.js`, list in the generated `3d/js/roster.js` — rebuild it with `python 3d/tools/make-roster.py`). A stand shows `3d/assets/models/<id>.glb` when that file exists, or `<id>-alpha.glb` / `-elder.glb` / `-tyrant.glb` for a starred version (falling back to the plain model). With no model it shows the first frame of the enemy's 2D sheet as a card. The existing five use the short names `imp`, `serpent`, `mage`, `golem`, `dragon`. Missing files log a 404 in the console; that is expected.
  - The wizard's hands have wrist and knuckle bones. Weapons mount in the fist through `j.handR` / `j.handL`; if a new weapon sits wrong, adjust the offsets in `Player.setWeapon`.

**Run it:** `python -m http.server 8765` in the repo root, then open http://localhost:8765/.

## Before you work on…
- **The open world or the map** (new areas, roads, terrain, mountains, weather, the main-menu Grid Map, the N-key map): read `docs/map-areas.md` first. It has the road table, junction heights, the canon geography, the toolkit and the testing steps.
- **Enemy sprite sheets:** `docs/AIImageGen.MD`.
- **Any other new image** (player parts, worn items, item icons, in-hand sprites, menu / loading art): `docs/image-generation.md` (Leonardo settings, style bible, prompt templates, keying and where to register the files).
- **The rune-magic engine:** `docs/magic-engine-recent-changes*.md`, `docs/domain-*.md`, `docs/logic-runes.md`.
- **Items, equipment slots, stats, loadouts or weapon specials:** `docs/item-design.md` (what items can do, stat and rarity rules, the ability hooks, balance guidance and the checklist for a new item); `docs/item-rework.md` is the approved rework spec it grew from.
- **The player's look, its parts sheet, or how an item shows on the player:** `docs/rig-layers.md` (slots, pivots, the over / replace / under layering, and the Leonardo → `tools/rig-keyer` pipeline; parts are never cut by hand).

## Rules that are easy to break
- **Story:** the old StoryLine has been removed from the README because the owner is writing a new one. Don't invent major story beats without asking.
- **Map:** every new area must match the geography in `docs/map-areas.md` §2.
  - Roads on the same grid line join end to end with no signpost. Signposts are only for turns.
  - Junction heights must match on both sides.
- **Mountains are progression locks:** a plain jump must never clear a cliff face. Mountain faces are jagged and slanted, and they only work as locks inside a slip zone (`k.slip`) with straight-segment keys. Test with the climb simulation in `docs/map-areas.md` §7.
- **Script caching:** bump the `?v=` on a script's tag in `pages/dungeon.html` (or `index.html`) whenever you change that script; the browser caches hard.
- **Original content only:** no recreations of existing games.
- **Commits:** only commit when the owner asks. Commits are named by version, like `BETA 0.254` (the next number after the latest `BETA` commit, unless the owner names it).
- **Version badge:** every commit also updates the version text in the bottom-left corner to match the commit name, with the date: `BETA 0.3 · Updated 5 Nov 2026`. It's the `#versionBadge` div in the root `index.html`, `3d/index.html`, and in `2d/`: `index.html`, `pages/dungeon.html`, `pages/inventory.html`, `pages/dungeons.html` and `pages/raids.html` (not `legacy/`).
