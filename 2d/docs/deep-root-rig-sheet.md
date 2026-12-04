# Deep Root Horror — rig parts from Leonardo (Nano Banana 2.1)

How the Deep Root Horror's rig art was made, so the parts can be regenerated or another boss can be rigged the same way.
The general method, for any boss, is in `docs/boss-rig-guide.md`; this file keeps the exact prompts used here.
General Leonardo settings and workflow notes are in `docs/AIImageGen.MD`; this file only covers what is different for a **rig** (separate parts) instead of a sprite sheet (frames).

## What the game loads

| File | What it is |
|---|---|
| `images/bosses/deeproot-base.png`, `-alpha`, `-elder`, `-tyrant` | one atlas of body parts per star tier (2048 x 888), all with the same layout |
| `images/bosses/deeproot-objects-all.png` | attack objects: pod, bloom, stal, dart, bramble, growth |
| `js/enemies/deep-root-atlas.js` | `DEEP_ROOT_ATLAS` and `DEEP_ROOT_OBJECTS`: each part's rectangle in its atlas (generated) |
| `js/enemies/deep-root-rig.js` | the skeleton. `PART` says how each sprite sits on its bone |

Raw generations are kept in `tools/sprite-raw/deepRootHorror-*.jpg` (10 images, 640 tokens).

## Steps

Settings for every image: Nano Banana 2.1, 16:9, **Medium (2752 x 1536, 64 tokens)**, Prompt Enhance off.

1. **Concept.** One full-body image of the boss, side view, facing right, on flat `#00FF00`. This fixes the design and the art style.
2. **Parts sheets (base tier).** With the concept as the image reference, ask for the body "SEPARATED into individual parts, like a paper-doll cut-out kit". Two sheets of about eight parts each keep every part large. The model does not keep to a grid, and it does not need to: parts are found as separate blobs.
3. **Star tiers.** With a base parts sheet as the reference, edit it three times (prompt below). The model keeps every part in the same place, so the same cut boxes work for all four tiers.
4. **Attack objects.** One more sheet with the concept as the reference: "Do NOT draw the creature", six objects.
5. **Cut and pack** with `tools/rig-parts.py` (below).
6. **Seat the parts** in `PART` in `deep-root-rig.js`.

## Prompts

**Concept**
```
2D side-view video game boss character, full body, facing RIGHT, for a dark-fantasy underground root-cavern action platformer.
The Deep Root Horror: a hulking hunched giant made of twisted dark roots and corrupted bark. Asymmetric body: its near arm is a
massive knotted wooden club studded with thorns and dark stones; its far arm is a long thorned whip-vine trailing behind it.
A knotted wooden skull head with broken branch horns, two glowing violet eyes, and a lower jaw split into two thorn-toothed
mandibles. In its chest a dark hollow holds a glowing violet corruption core, guarded by a rib cage of curved root fingers.
Bark armor plates on the shoulders, four thin tendrils rising from its back, a skirt of hanging rootlets at the hips, and four
thick root legs with splayed root-claw feet. Art style: polished hand-painted pixel art, crisp dark outline, consistent top-left
lighting, palette of dark bark brown, bruise purple and glowing violet. Neutral standing pose, whole creature visible with clear
margin. Background: solid flat pure chroma green #00FF00, no gradients, no floor, no cast shadows, no text, no labels.
```
The model drew a two-legged giant with a clawed second arm instead; the rig follows the art, not the prompt.

**Parts sheet A** (reference: the concept)
```
Game asset parts sheet for a rigged 2D boss. Using the creature in the reference image (same design, same art style, same colors,
same level of detail), draw its body SEPARATED into individual parts, like a paper-doll cut-out kit. Exactly 4 columns x 2 rows of
equal-size cells, one part per cell, each part centered in its cell and drawn large with clear empty margin, nothing touching a
cell edge, no part overlapping another. Parts face RIGHT like the reference.
Row 1: (1) the torso only: the rib cage and hips with the skirt of hanging rootlets, the chest hollow EMPTY and dark with no
glowing core, no head, no arms, no legs. (2) the head only: the wooden skull with antlers, glowing violet eyes and upper teeth,
WITHOUT the lower jaw. (3) the lower jaw only: a thorn-toothed wooden jawbone drawn horizontally. (4) one bark shoulder armor
plate with dark stones.
Row 2: (5) the glowing violet corruption core: a round orb wrapped in dark root veins. (6) the huge thorn-studded wooden club
forearm with dark stones, drawn horizontally, elbow end on the LEFT, heavy end on the RIGHT. (7) the long clawed forearm and hand
with root-claw fingers, drawn horizontally, elbow on the LEFT, claws on the RIGHT. (8) one upper arm of twisted roots, drawn
horizontally, a simple thick limb with rounded ends.
Art style: polished hand-painted pixel art, crisp dark outline, top-left lighting, dark bark brown, bruise purple, glowing violet.
Background: solid flat pure chroma green #00FF00 everywhere, no gradients, no shadows, no grid lines, no cell borders, no text,
no labels, no numbers.
```

**Parts sheet B** (reference: the concept) — same opening and closing lines, with these parts:
thigh (vertical, hip at the top) · shin (vertical, knee at the top) · foot of splayed root claws (toes right) · rib gate (five curved
root ribs seen from the front; the model also drew the two halves separately, which is what the rig uses) · one straight piece of
thorned whip-vine (horizontal, same thickness, cut flat at both ends) · the barbed whip tip (pointing right) · one long thin back
tendril (thick base left, curling tip right) · a cluster of three root spikes bursting up out of the ground.

**Star tier edit** (reference: the base parts sheet; one generation per tier per sheet)
```
Edit the reference parts sheet. Keep EXACTLY the same separate parts in the same positions, the same sizes, the same orientation
and the same outlines and silhouettes. Do not add, remove, move, merge or resize any part. Change only the creature's appearance
into its {TIER} form: {TIER_LOOK}. Apply the change to every part. Keep the same polished hand-painted pixel art style with crisp
dark outline. Keep the solid flat pure chroma green #00FF00 background, no text, no labels, no grid lines.
```

| Tier | `{TIER_LOOK}` |
|---|---|
| ALPHA ★ | a battle-hardened veteran: glowing amber-gold sap veins running through the wood, the violet glow tinged with gold, gold-tinted thorns, antler tips and claws, a few bold pale scars, slightly sharper thorns |
| ELDER ★★ | ancient and petrified: ash-grey weathered wood with cracked dark stone-bark plates, glowing violet rune markings carved into the wood, pale fungus shelves and patches of grey moss, longer curved antlers and thorns |
| TYRANT ★★★ | the apex ruler: charred black wood split by white-violet glowing cracks, crimson thorns and claws, a jagged crown of black thorns on the antlers, heavy dark bark armor, a black, crimson and violet palette |

**Attack objects** (reference: the concept): closed seed pod · the pod burst open into a thorny bloom · hanging root stalactite pointing
down · thorn dart pointing right · tall bramble wall · corruption growth (a glowing bulb held in a claw of roots).

## Cutting and packing

```
python tools/rig-parts.py find tools/sprite-raw/deepRootHorror-partsA-normal.jpg --preview out.jpg
```
keys out the green, finds every separate blob and prints its box `[x, y, w, h]` (the preview numbers them). Copy the boxes into a spec
with a name per part — `tools/deep-root-parts.json` (two sheets, four tiers) and `tools/deep-root-objects.json`. A part whose box
catches a neighbour gets a `"clear": [[x, y, w, h]]` rectangle (sheet coordinates) that is erased from it.

```
python tools/rig-parts.py pack images/bosses/deeproot.png js/enemies/deep-root-atlas.js tools/deep-root-parts.json --scale 0.5
python tools/rig-parts.py pack images/bosses/deeproot-objects.png objects.js tools/deep-root-objects.json --scale 0.5
```
The first writes `deeproot-<tier>.png` for every tier and the JS file with `window.DEEP_ROOT_ATLAS`. The second writes
`deeproot-objects-all.png`; append its one `window.DEEP_ROOT_OBJECTS = ...` line to `deep-root-atlas.js`. Bump `?v=` on the atlas
script tag in `pages/dungeon.html` and on the image URLs in `deep-root-rig.js` (`sheet()` and `objects()`).

## Seating a part on its bone

`PART` in `deep-root-rig.js`, all positions as fractions of the part's sprite:
- a plain part: `{ a:[ax, ay], h }` — the anchor point and its height in rig units (the base body is 420 x 380);
- a bone: `{ j:[x, y], t:[x, y], len }` — the joint end, the far end, and the bone's length in rig units. The sprite may lie at any
  angle on the sheet (the clawed arm is diagonal); the rig turns it so `j → t` follows the bone;
- the whip-vine and the tendril are **strips**: the sprite is cut into as many slices as the chain has segments and each slice is
  drawn along its segment, so one long painting bends.

## Leonardo notes from this run

- The page's token count and generation list go stale while generations run. **Reload** to see what really went through before
  generating again.
- Only two generations run at once; the Generate button stops being a button until a slot frees.
- The prompt box keeps its old text after Generate here: select all before typing the next prompt.
- Setting the reference through the URL (`&imageGuidance=[{"id":"<image id>","type":"GENERATED",...}]`) worked every time.
