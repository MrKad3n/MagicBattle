# Boss rigs from AI-painted parts

How to give a boss a **rig**: a skeleton in code whose bones carry separate painted parts, instead of a sheet of animation frames. Three bosses are built this way and serve as examples:

| Boss | Rig code | Part atlases | Cut spec |
|---|---|---|---|
| Deep Root Horror | `js/enemies/deep-root-rig.js` (new skeleton) | `images/bosses/deeproot-<tier>.png`, `deeproot-objects-all.png` | `tools/deep-root-parts.json`, `tools/deep-root-objects.json` |
| Ignaroth, the Inferno Dragon | `js/enemies/inferno-rig.js` (new skeleton) | `images/bosses/inferno-parts-<tier>.png` | `tools/inferno-parts.json` |
| Seraphel | the skeleton already in `js/enemies/seraphel-kit.js` | `images/enemies/seraphel-parts-<tier>.png` | `tools/seraphel-parts.json` |

`<tier>` is `base`, `alpha`, `elder` or `tyrant`. Raw generations are kept in `tools/sprite-raw/<boss>-*.jpg` so atlases can be re-cut without spending tokens.

General Leonardo settings and the sprite-sheet workflow are in `docs/AIImageGen.MD`. The full prompts used for the Deep Root Horror are in `docs/deep-root-rig-sheet.md`; the other two bosses used the same prompts with their own part lists (below).

## When to use a rig

A rig suits a boss whose attacks need the body to aim, reach or hold a pose for a variable time (a whip that extends to where you stand, a neck that follows a sweeping breath). Regular enemies and mini-bosses keep frame sheets: they are cheaper to make and read fine at small sizes.

## Steps

Every image: **Nano Banana 2.1, 16:9, Medium (2752 x 1536, 64 tokens), Prompt Enhance off**. A boss with four tiers costs 9 images (576 tokens): 1 concept, 2 part sheets, 6 tier edits. Add 64 for a sheet of attack objects if the fight needs painted hazards.

### 1. Concept
One full-body image, side view, **facing RIGHT**, on flat `#00FF00`, "whole creature visible with clear margin". It fixes the design and the style. If the model draws something different from what you described and it looks good, build the rig around the art (the Deep Root Horror was asked for four legs and a whip arm and came back a two-legged giant with a clawed arm).

### 2. Part sheets (base tier)
Attach the concept as the image reference (`&imageGuidance=[{"id":"<image id>","type":"GENERATED","disabled":false,"width":2752,"height":1536}]` on the generate URL) and ask for the body "SEPARATED into individual parts, like a paper-doll cut-out kit". Rules that worked:

- **6 to 10 parts per sheet**, "each part drawn large with clear empty green space around it, no part touching or overlapping another, nothing touching the image edge". Use two sheets; put very large parts (wings, a long tail) on their own sheet.
- **Say how each part lies**: limbs "drawn vertically, shoulder at the TOP" or "drawn horizontally, elbow on the LEFT"; long bendable things (neck, tail, vine, tendril) "one straight horizontal piece, cut flat at both ends"; a wing "root on the RIGHT, feathers reaching LEFT".
- **Say what is NOT on a part**: "the torso only, with NO head, NO arms and NO legs", "the head WITHOUT the lower jaw".
- **Ask for variants on the same sheet** when the fight swaps a part: Seraphel's broken wing, fractured sword and cracked halo sit beside the whole ones.
- The model does not keep to a grid and does not need to. Parts are found as separate blobs.

Part lists used:
- *Inferno Dragon* — A: torso, head (no jaw), lower jaw, neck (straight), foreleg, hind leg. B: tail (straight, base right, tip left), one wing (root bottom-right).
- *Seraphel* — A: helm, torso, tabard, pauldron, gauntlet, upper arm, forearm, thigh, shin, boot. B: wing, broken wing, sword (hilt at top, point down), fractured sword, halo, cracked halo.
- *Deep Root Horror* — see `docs/deep-root-rig-sheet.md`.

### 3. Star tiers
Attach a **base part sheet** as the reference and edit it once per tier:

```
Edit the reference parts sheet. Keep EXACTLY the same separate parts in the same positions, the same sizes, the same
orientation and the same outlines and silhouettes. Do not add, remove, move, merge or resize any part. Change only the
{creature}'s appearance into its {TIER} form, {tier name}: {tier look}. Apply the change to every part. Keep the same
polished hand-painted pixel art style with crisp dark outline. Keep the solid flat pure chroma green #00FF00
background, no text, no labels, no grid lines.
```

For a sheet with variants add "Keep the broken wing broken, the fractured sword fractured…". The parts stay where they were, so one set of cut boxes serves all four tiers.

Tier looks used:

| Boss | Alpha ★ | Elder ★★ | Tyrant ★★★ |
|---|---|---|---|
| Inferno Dragon | the Scorched: brighter amber-gold glow, white-hot veins, gold-tinted horns, claws and spines, pale scars | the Ashen Wyrm: ash-grey weathered scales, cracked obsidian plates, orange rune markings, longer horns and spines | Tyrant of the Caldera: blackened body split by white-hot cracks, crown of obsidian horns, heavy molten plates, crimson and black |
| Seraphel | Dawn Ascendant: brighter white plate, rich gold trim, rose-gold dawn glow | the Sunforged Judge: burnished deep gold and amber, sun-disc ornaments, molten-orange engravings | Wrath of Dawn: plate scorched crimson and black with white-hot cracks, ember-red trim, crimson light |
| Deep Root Horror | amber-gold sap veins, gold thorns | petrified ash-grey wood, violet runes, fungus | charred black, white-violet cracks, crimson thorns |

### 4. Cut and pack — `tools/rig-parts.py`

```
python tools/rig-parts.py find tools/sprite-raw/<boss>-partsA-normal.jpg --preview out.jpg
```
keys out the green, finds every blob and prints its box `[x, y, w, h]` (the preview numbers them). Copy the boxes into a spec, one name per part:

```json
{ "global": "INFERNO_ATLAS", "pad": 10, "width": 2048,
  "tiers": { "base": ["…partsA-normal.jpg", "…partsB-normal.jpg"], "alpha": ["…partsA-alpha.jpg", "…partsB-alpha.jpg"] },
  "parts": { "torso": { "sheet": 0, "box": [132, 44, 1136, 584] }, "wing": { "sheet": 1, "box": [356, 532, 2068, 936] } } }
```

Per-part options:
- `"clear": [[x, y, w, h]]` — erase a neighbour that pokes into this box (sheet coordinates);
- `"isolate": true` — keep only the box's biggest blob. Use it when two boxes overlap (Seraphel's two wings);
- `"fit": [w, h]` — scale the part to fit an atlas cell of that many pixels. Use it when the parts go onto an existing skeleton with fixed sizes.

```
python tools/rig-parts.py pack images/bosses/inferno-parts.png js/enemies/inferno-atlas.js tools/inferno-parts.json --scale 0.5
```
writes `inferno-parts-<tier>.png` for every tier in the spec and a JS file with `window.INFERNO_ATLAS = { parts: { name: [x, y, w, h] } }` (give a `.json` name instead for plain JSON). Every tier has the same layout.

### 5. Seat the parts on the skeleton

**A new skeleton** (`deep-root-rig.js`, `inferno-rig.js` — copy whichever is closer): a `PART` table says how each sprite sits on its bone, in fractions of the sprite:
- a plain part: `{ a:[ax, ay], h }` (or `w`) — the anchor point, and its size in rig units;
- a bone: `{ j:[x, y], t:[x, y], len }` — the joint end, the far end, and the bone's length. The sprite can lie at any angle on the sheet; the rig turns it so `j → t` follows the bone;
- a **strip** (neck, tail, vine, tendril): the long painting is cut into as many slices as the chain has segments and each slice is drawn along its segment, so one painting bends. A strip whose base is on the right of the painting (a tail) is drawn with `rev`, which keeps the belly underneath.

The rig keeps a pose as a handful of numbers (lean, joint angles, jaw, wing lift…), a `targets()` function that returns the pose for what the fight is doing, and eases toward it every frame, faster during strikes. The fight tells the rig what it is doing through one small object (`en._dr.pose` for the Deep Root Horror; the Inferno Dragon's existing `D.anim.row`). The rig publishes joints in world space (`joint(en, 'mouth')`) so effects start at the right place.

**An existing skeleton** (Seraphel): keep the code and replace the art. Pack with `"fit"`, then write each part's metadata in the skeleton's own format. Seraphel's `part()` reads `{ sx, sy, sw, sh, ax, ay, u }`, where `u` is atlas pixels per rig unit; `tools/seraphel-parts.json` holds each part's `unitH` (its height in rig units) and `anchor` (fraction), and the metadata is `ax = anchor.x * sw`, `ay = anchor.y * sh`, `u = sh / unitH`.

Rules that keep it fast and correct:
- no canvas filters per part (slow). For a hit flash draw the body again with `globalCompositeOperation = 'lighter'`;
- load a tier's atlas only when that tier appears; fall back to the base atlas, never request a file that does not exist (the Inferno rig's `TIERS_READY`);
- keep a fallback drawing for the frames before the atlas has loaded;
- bump `?v=` on the script tags and on the image URLs after a change.

### 6. Check it
Look at the rig large before judging it. In the sandbox (`pages/dungeon.html?mode=sandbox`) spawn the boss, then draw it again scaled up over a flat background from a wrapped draw hook, forcing each pose in turn. Check: every part attached at its joint in every pose, nothing dipping through the floor, both phases and all four tiers, the death pose. Then run the real fight for a minute and read the console.

## Leonardo notes
- The page's token count and generation list go stale while generations run: **reload** before deciding whether something went through.
- The history list only keeps a few items in the page; scroll it to reach older generations, and download finished images straight away.
- The prompt box keeps its old text: select all before typing the next prompt.
- A generation's image id (for the reference URL) is the last part of its `/generation/image/…-<id>` link; the id in the CDN URL is the generation id, used for downloading.
- The pane's Leonardo sign-in can expire between sessions; sign in again before a run.

Hand-tuning a finished rig (part placement, poses, keyframes) is done in the Rig Editor: see `docs/rig-editor.md`.
