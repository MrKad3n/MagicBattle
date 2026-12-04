# The layered wizard (player look and item visuals)

The player is drawn by `js/combat/player-rig.js` (skeleton, IK, poses) from the art and layer data in
`js/combat/rig-layers.js`. The old single strip (`images/melee/body.png`, `META.body`) is still loaded: the
classic fallback draw in `melee-combat.js` uses it, and `o.classic = true` forces it.

## The art

- `images/melee/body2.png` — the base wizard, 11 whole parts in one transparent strip.
- `images/melee/source/body2-concept.jpg` — the concept (Leonardo, Nano Banana 2.1).
- `images/melee/source/body2-sheet.jpg` — the parts sheet the strip was keyed from.

How it was made (all in Leonardo, model **Nano Banana 2.1**, prompt enhance off):

1. Concept: one side-view, full-body character on a flat grey background, 1:1.
2. Parts sheet: the concept as the image reference, edited into "a game asset parts sheet for a rigged 2D
   cutout puppet", 16:9, every part separate and complete (including edges normally hidden under other parts),
   on a flat chroma green (#00FF00), in two rows.
3. Fix passes: the sheet itself as the reference, "keep EXACTLY every part the same… change ONLY …".
   (The legs took two passes: the first sheet drew a full leg instead of a shin.)
4. Keyed with `tools/rig-keyer/key-sheet.ps1`: the green is removed, each separate painted blob becomes one cell.
   **Nothing is cut by hand**: if a part is wrong, fix it with another edit pass, not with scissors.

## Slots and draw order

| slot | kind | hangs from | notes |
|---|---|---|---|
| `cape` | rigid | neck, turned with the lean | no base part; for items. Drawn first, behind everything |
| `upperArm` | limb | shoulder → elbow | both arms hang from `torso.sock` (the painted shoulder socket) |
| `foreArm` | limb | elbow → wrist | the cuff covers the wrist |
| `hand` / `fist` | rigid | wrist, along the forearm | `fist` when holding something; the weapon passes through its pivot |
| `upperArmB` / `foreArmB` / `handB` / `fistB` | as above | far shoulder → … | the **far arm**: its own art (`images/melee/body2-far.png`: inner side, painted in shadow, no shoulder cap). It hangs from `torso.sockB`, hidden inside the torso's outline, and always draws behind the body (a two-handed weapon crosses in front of its fist). An empty far slot falls back to the near part, shaded |
| `thigh` | limb | hip → knee | drawn over the shin, so its rounded end reads as the knee |
| `shin` | limb | knee → ankle | mostly inside the boot |
| `boot` | rigid | ankle, turned with the foot | its pivot is inside the shaft, 7.5 units above the sole |
| `head` | rigid | neck | drawn before the torso, so the collar covers the neck |
| `skirt` | rigid | `torso.waist` | sheared and widened by the legs, swings with the cloth spring |
| `torso` | rigid | neck | anchors: `sock` (near shoulder), `sockB` (far shoulder), `waist` (skirt) |
| `hat` | rigid | `head.crown` | swings on the hat spring |

Frame order: cape → back weapon/staff → back arm (shaded) → back leg (shaded) → front leg → head → skirt →
torso → hat → weapon → front arm. Back limbs are the same parts darkened (Rig Editor names end in `B`).

## A part's data

```js
{ sx, sy, sw, sh,   // where it is on its image (px)
  ax, ay,           // the pivot (px): the joint it hangs from
  bx, by,           // limbs only: the far joint. The part is stretched so pivot→far joint spans the bone
  u,                // px per rig unit (its drawn size). Base: 16.5; head 18, hat 18.5
  tint,             // true: recoloured with the player's cloth colour (blue hues only)
  mode,             // items only: 'over' (default), 'replace', 'under'
  crown | sock | waist: [x, y]   // anchors other slots hang from
}
```

A limb's painted joint line does not need to be perfectly vertical: the draw turns it onto the bone.

## What is base and what is an item

- **Base** (`BASE` in rig-layers.js): head and hair, hands, trousers, and the plain under-clothes from
  `images/melee/body2-under.png` (cream shirt, under-sleeves, low shoes). No hat, no robe skirt.
- **The apprentice's clothes are items**: `apprentice_hat`, `apprentice_robe`, `apprentice_boots` (item-data.js,
  `I.STARTER_CLOTHES`). Every save gets them once through `ItemMigrate.linkInnate` (`s.starterClothes`): worn if the
  slot is empty, otherwise into the bag. Their looks reuse the original art (`APPRENTICE` in rig-layers.js).
- Item looks so far: `emberglass_hood` (its face opening was painted chroma green so it keys to a hole),
  `pilgrims_robe`, `stridewind_boots`, `skyhook_greaves` (`images/melee/gear/`).

Part options added for this: `fit` is automatic (an item part with no pivots/size takes them from the apprentice
part of the same slot, scaled to its own size); `ys` stretches a rigid part vertically (the shirt reaches the hips);
`shinExt` on a boot extends the trouser leg into a low shoe.

## Item icons

`images/items/icons.png`: 29 painted icons (Nano Banana 2.1), 8 per row, 128 px cells, packed by
`Keyer.Icons(sheets, out, 128, minArea, mergeGap)` (pieces closer than `mergeGap` px, like a pair of boots, become
one icon). The order is the `ART` list in `js/items/item-icons.js`; `ItemIcons.forEntry` shows the picture when an
item has one and a line glyph otherwise.

## Items in the hand

`js/combat/item-art.js`: every hand item's own sprite, painted (Nano Banana 2.1) with that item's icon sheet as the
reference, so the object in the hand is the icon's object. Sprites are upright (tip at the top) in
`images/items/held-a|b|c.png`. `ItemArt.forHands(equipment, stance, style)` gives the rig `o.weaponArt` (a melee weapon;
drawn at its true proportions: uniform scale from its `len`, following the attack's reach by at most 12-20%), `o.gloveArt` (gauntlets),
`o.heldArt` (a magic item in the casting hand: wands, the book and the lantern in the near hand, staffs and the shield in
the far hand) and `o.offArt` (a book, lantern or shield in the far hand beside a one-handed weapon). Kinds: `long`, `glove`, `book`, `orb` (floats above the near hand), `lantern`, `shield`. Whip and chain are
drawn by their own code. How a melee weapon is drawn (`artShape`, `artGeo`, `drawWeaponArt` in player-rig.js): the grip is an absolute
distance from the butt, so the handle always starts in the fist; the sprite is cut into three rows (butt, a plain "band" of shaft or
blade found from the alpha rows, and the head/tip). Only the band stretches to reach the attack's range, the head keeps its true
proportions. `pole:1` in `ART` lets the band stretch up to 4x (spear, hammer, scythe, glaive, staffs); other weapons up to 1.5x.
The painted shaft must be a straight, plain stretch down the vertical centre of the sprite.

## Render sharpness

The game canvas (`pages/dungeon.html`, `resize()`) is backed by `RENDER_SS` (1.5 to 2) real pixels per logical pixel. `canvas.width/height`
still return the logical size and the 2D context multiplies every transform by `RENDER_SS`, so drawing code is unchanged; use
`canvas.__realW()` for the real pixel width. A new hand item: paint its sprite from its icon, key it, add a row to `ART`.

## Item looks (the layering system)

An item's look is a **layer set**: one image, parts keyed by slot.

```js
RigLayers.define('iron-helm', {
	src: 'images/melee/gear/iron-helm.png?v=1',
	z: 10,                 // later sets draw above earlier ones
	hide: ['hat'],         // slots emptied before this set's parts go in
	parts: {
		hat:  { sx:6, sy:6, sw:300, sh:220, ax:150, ay:160, u:18.5, mode:'replace' },  // the helm takes the hat's place
		head: { sx:312, sy:6, sw:228, sh:240, ax:112, ay:226, u:18, crown:[108, 70], mode:'replace' }  // short hair that fits under it
	}
});
```

Then point the item at it in `js/items/item-data.js`: `visual: 'iron-helm'` (or put the layer set inline).
`RigLayers.outfitFromEquipment()` reads every equipped item's `visual`; `melee-combat.js` passes the result to
the rig as `o.outfit`. Enemy mages that borrow the rig pass no outfit, so they stay in the base look.

How a slot combines:

- `over` — drawn on top; the base stays visible around it (a pauldron on `upperArm`, a glove on `hand`, bracers on `foreArm`).
- `replace` — removes the base and every earlier `over` of that slot (keeps `under`): a helm for `hat`, armour for `torso`, greaves for `boot`.
- `under` — drawn beneath the slot's base (a cape's collar under `torso`).
- `hide: [...]` — empties slots outright (a full helm with no hat).

Body armour usually needs several slots at once (`torso`, `skirt`, `upperArm`, `foreArm`) so the sleeves match.
Anchors follow whatever fills the slot: a replacing torso can move `sock`/`waist`, a replacing head can move `crown`.

### Making an item's art

1. In Leonardo (Nano Banana 2.1), use `images/melee/source/body2-sheet.jpg` (or the Leonardo generation) as the
   image reference and ask for the item's parts in the **same style and scale**, on flat #00FF00, separate and whole,
   each part painted where it sits on the wizard (a pauldron shaped for that upper arm, a helm sized for that head).
2. Key it: `powershell -File tools/rig-keyer/key-sheet.ps1 -Src sheet.jpg -Out images/melee/gear/<id>.png -Grids <tmp dir>`.
3. Read the pivots from the grid views (the same joint points as the base part it covers), define the set, and test
   in the console: `RigLayers.define('x', {...})` then draw with `outfit: ['x']`, or equip the item.
4. Fine-tune in the Rig Editor (Player): part edits apply per slot to every layer in it.
