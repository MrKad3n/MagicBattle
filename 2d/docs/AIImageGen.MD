# AI Image Generation — Enemy Sprite Sheets

How the enemy sprite sheets in `images/newEnemies/` are made, so any AI (or person) can add new ones that match.
Written for **Leonardo.Ai → Nano Banana 2.1**. The rules work for other image models too.

Bosses drawn as a **rig** (separate painted parts on a skeleton: the Deep Root Horror, the Inferno Dragon, Seraphel) are made differently: see `docs/boss-rig-guide.md`.

---

## 1. Generator settings

| Setting | Value | Why |
|---|---|---|
| Model | **Nano Banana 2.1** | Keeps a character identical across many frames; edits a reference sheet without changing the layout |
| Aspect ratio | **16:9** | An 8 × 6 grid of near-square cells |
| Size | **Small (1376 × 768)**, 43 tokens; Medium (2752 × 1536) costs 64 | Small matches the existing sheets (cinderBeetle, ashRevenant …), so the game needs no rescaling |
| Prompt Enhance | **Off** | Enhancement rewrites the grid / background rules and breaks the layout |
| Number of generations | 1 | Regenerate only the sheets that fail the checks in §5 |

Direct link with these settings:
`https://app.leonardo.ai/generate?model=google/nano-banana-2.1&aspectRatio=16:9&size=SMALL&quantity=1&promptEnhance=OFF`

---

## 2. Sheet layout the game expects

`dungeon.html` reads each enemy sheet as an even grid (`SPRITE_SHEET_META`: `cols`, `rows`). Fire-dungeon sheets use **8 columns × 6 rows**:

| Row | Animation | Notes |
|---|---|---|
| 0 | **Idle** loop | small breathing / hover motion; frame 8 flows back into frame 1 |
| 1 | **Move** loop | walk, crawl, slither or fly; frame 8 flows back into frame 1 |
| 2 | **Attack** | anticipation → strike → follow-through (cast / bite / punch) |
| 3 | **Special** | the enemy's signature move (dash, dive, burrow, slam …) |
| 4 | **Hurt / recover** | recoil on frames 1–3, recover to idle pose by frame 8 |
| 5 | **Death** | collapses / breaks apart; last 2 frames nearly empty (embers, ash) |

Rules every frame must obey:
- The **same character** at the **same scale** in every cell (no zooming in or out between frames).
- It **faces RIGHT** in every frame; the game mirrors it for left.
- Ground creatures stand on **one shared baseline** near the bottom of the cell; flyers sit centred.
- The whole sprite fits **inside its own cell** with a margin. Nothing touches or crosses a cell border, and no frame overlaps a neighbour.
- Background: **flat pure chroma green `#00FF00`** everywhere, keyed out to transparency afterwards. No gradient, floor, shadow, grid lines, text or numbers.

---

## 3. Prompt — normal (base) tier

Fill in the `{…}` parts from the enemy table in §6.

```
2D side-view game sprite sheet of {CREATURE}, for a dark-fantasy volcanic dungeon action platformer.
Exactly 8 columns × 6 rows of equal-size cells (48 frames), read left to right, top to bottom.
The SAME character in every cell: identical design, colors, proportions and scale; it faces RIGHT in every frame.
{ANCHOR}. Every pose fits completely inside its own cell with clear empty margin on all four sides —
nothing touches or crosses a cell edge and no frame overlaps another.
Row 1: idle loop, 8 frames, {IDLE}.
Row 2: movement loop, 8 frames, {MOVE}.
Row 3: attack, 8 frames, anticipation then strike then follow-through: {ATTACK}.
Row 4: special move, 8 frames: {SPECIAL}.
Row 5: hurt — recoils on frames 1–3 then recovers to the idle pose by frame 8.
Row 6: death, 8 frames: {DEATH}; the last two frames are almost empty (fading embers and ash).
Motion is smooth: each frame is a small change from the one before, and the loops in rows 1 and 2 return to their first frame.
Art style: polished hand-painted pixel art, crisp dark outline, consistent top-left lighting, palette {PALETTE}.
Background: solid flat pure chroma green #00FF00 in every cell, no gradients, no floor, no cast shadows,
no grid lines, no borders, no text, no labels, no frame numbers.
```

## 4. Prompt — Alpha / Elder / Tyrant tiers (edit of the base sheet)

Attach the **finished base sheet** as the reference image and use:

```
Edit the reference sprite sheet. Keep EXACTLY the same 8 × 6 grid, the same cell positions, the same poses,
the same timing in every row, the same facing (RIGHT) and the same scale and baseline in every frame.
Change only the creature's appearance into its {TIER} form: {TIER_LOOK}.
Apply the change identically to all 48 frames. Keep the solid flat chroma green #00FF00 background,
no text, no labels, no grid lines.
```

Tier looks (keep each enemy's own identity, just escalate it):

| Tier | `{TIER_LOOK}` |
|---|---|
| **Alpha** ★ | battle-hardened veteran: brighter amber-gold glow in its fire, gold-tinted trim and claws, a few bold scars, slightly sharper spikes / horns |
| **Elder** ★★ | ancient: ash-grey weathered hide with cracked obsidian plates, glowing orange rune markings across the body, longer curved horns / spines, slow embers rising off it |
| **Tyrant** ★★★ | apex ruler: blackened body split by white-hot molten cracks, a jagged crown of obsidian horns, crimson-and-black palette, heavy molten armor plates, a dark smoke and ember aura around it |

The game also scales tiers up (Alpha ×1.32, Elder ×1.5, Tyrant ×1.68) and adds its own aura, so the art should not be drawn larger inside the cell.

---

## 5. Checks before a sheet goes in the game

Reject and **regenerate** (tweak the prompt: repeat the cell-margin rule, name the failing row) when:
- the grid is not 8 × 6, cells are uneven, or the background is not flat green;
- any frame is cut off by its cell edge or spills into a neighbour;
- the character changes design, colour or size between frames;
- a row is static (the same pose copied 8 times) or has out-of-order frames.

Fix **by hand** instead when only **one frame** is wrong: replace it with a mirrored or neighbouring frame, or a blend of the frames on either side.

Post-processing (`tools/sprite-pack.py`):
1. Key out `#00FF00` (with despill on the edges) to transparency.
2. Find the 6 row bands (cut at the emptiest line near each even split) and **find the frames** in each band by the
   green gaps between them. Pieces narrower than `--minw` (default 56px) are debris (sparks, a thrown fireball) and are
   merged into the nearest frame — lower it for tiny creatures (`--minw 26` for the fire sprite).
3. **Resample every row to 8 frames** evenly. The model almost never draws exactly 8 per row (10 / 11 is common), and
   evenly picking 8 keeps the motion flowing; a short death row is padded with empty frames.
4. Re-place every frame at **one scale per sheet** on a **shared baseline** (ground) or keeping its bob (flyers, `--fly`).
5. Save as `images/newEnemies/fire/{type}.png` (base) and `{type}-alpha.png`, `-elder.png`, `-tyrant.png`.
6. **Tiers reuse the base sheet's scale**: the base run prints `scale 0.913`; pack its tiers with `--scale 0.913`
   so all four are exactly the same size.
7. One bad frame: `--fix 3,7=3,0` copies output frame (row 3, col 0) over (row 3, col 7) (0-based).
8. `--even`: when the raw sheet already has exactly 8 frames per row (check by eye), cut the columns at the emptiest
   line near each even split instead of finding frames by gaps. Use it when frames nearly touch (a spat glob, a long
   punch, a smoke aura) and the gap search merges two frames. Pack every tier of that enemy with `--even` too.

```
python tools/sprite-pack.py tools/sprite-raw/emberMage-normal-fix.jpg images/newEnemies/fire/emberMage.png --fix 3,7=3,0
python tools/sprite-pack.py tools/sprite-raw/emberMage-alpha.jpg images/newEnemies/fire/emberMage-alpha.png --scale 0.913 --fix 3,7=3,0
```

Raw generations are kept in `tools/sprite-raw/` so sheets can be re-packed without spending tokens.

### Wiring a new sheet into the game
- `dungeon.html` → `SPRITE_SHEET_META[type] = { src:'images/newEnemies/fire/{type}.png', cols:8, rows:6, tiers:true }`.
  `tiers:true` makes Alpha / Elder / Tyrant elites draw `{type}-alpha/-elder/-tyrant.png` (`enemyTierSheet`); a missing
  tier file falls back to the base sheet.
- Re-fit `SPRITE_SCALE[type]` so the creature appears the same size on screen as before (the new cells are framed
  differently from the old sheets): new = old × (old occupancy / new occupancy), see the occupancy script in the commit.

9. `--gridlines`: the model drew dark cell borders (it happened with the Elder Treant and carried into its tier edits):
   a thin band at every even split is painted green before keying. Add "no cell borders, no dark lines between cells"
   to the prompt, but pack with this anyway when you see them.
10. `--strict`: green characters (leaves, moss, poison). The normal key also eats foliage greens; this one removes only
    the bright #00FF00 background and despills only pixels that touch it.
11. `--clip`: one or two frames much wider than the rest (the Frostbound Knight's long ice-sword thrust) would shrink the
    whole sheet. With `--clip` the widest 10% do not set the scale; those frames keep the body where the row has it and
    the overflow (the blade tip) is cropped with a short fade. Short rows are held evenly (1 1 2 3 3 4 …), not looped,
    so a one-shot attack keeps its order.

### Mini-boss sheets (`images/minibosses/<boss>-<tier>.png`)
Mini-bosses (`miniboss-kit.js`) use a different layout: **8 × 8 frames of 216 px** (1728 × 1728), rows
idle · move · attack A · attack B · cast · special · hurt · death (`ROWS` in the kit). Generate them at **1:1, Medium
(2048 × 2048, 64 tokens)** so each cell has enough detail, name all 8 rows in the prompt, and pack with
`--rows 8 --even --size 1728x1728`. Tier files are `-base / -alpha / -elder / -tyrant`. After a new base sheet,
re-fit `META[boss].bodyH` (sheet pixels that map to the hitbox height) so the boss keeps its on-screen size;
`footY` stays 208.5 because the packer puts feet 7 px above the cell bottom.

All four mini-bosses have AI sheets now (raw files `tools/sprite-raw/<type>-normal|alpha|elder|tyrant.jpg`):

| boss | base prompt subject | pack with | base scale | `META.bodyH` |
|---|---|---|---|---|
| `magmaWarden` (warden) | hulking armoured magma juggernaut, furnace-grille chest, horned helm, gauntlet fists | `--even` | 0.724 | 160 |
| `frostboundKnight` (knight) | tall frost-plate knight with a glowing two-handed ice greatsword and frozen cape | `--clip` | 0.795 | 145 |
| `stormRaptor` (raptor, flier) | storm hawk, indigo/electric-blue feathers, lightning-bolt wingtips, golden talons; "it flies, centred in each cell" | `--even --fly` | 0.835 | 95 (width-matched) |
| `elderTreant` (treant) | towering gnarled tree giant, carved angry face, moss canopy, root-claw hands | `--even --gridlines --strict` | 0.818 | 181 |

Row content the kit plays (name every row in the prompt): 1 idle · 2 move · 3 attack A (main melee) · 4 attack B (heavy /
slam / dive) · 5 cast (charging pose) · 6 special (charge / thrust / lightning dash / stomp) · 7 hurt · 8 death.

```
python tools/sprite-pack.py tools/sprite-raw/magmaWarden-normal.jpg images/minibosses/warden-base.png --rows 8 --even --size 1728x1728
python tools/sprite-pack.py tools/sprite-raw/magmaWarden-alpha.jpg images/minibosses/warden-alpha.png --rows 8 --even --size 1728x1728 --scale 0.724
```

### Boss sheets — Ignaroth, the Inferno Dragon (`images/bosses/inferno-<tier>.png`)
A wide flier needs wide cells: **16:9 Medium (2752 × 1536, 64 tokens)**, **8 columns × 7 rows** (344 × 219 cells), rows
idle hover · fly · fire breath · tail lash · roar/cast · dive · death. "It flies, centred in each cell." Pack with
`--cols 8 --rows 7 --even --fly --size 2752x1533` (base scale 0.855; pass `--scale 0.855` to the tiers).
`inferno-dragon.js` maps the idle body height (195 sheet px) onto 1.15 × the hitbox height (`BODY_H`, `BODY_K`).
Tier looks used: Alpha "the Scorched" (gold horns, white-hot spine flame), Elder "Ashen Wyrm" (ash-grey, obsidian plates,
rune markings, second horn pair), Tyrant "of the Caldera" (black with white-hot cracks, crimson fire wings, obsidian crown).
Clear the prompt box before typing each edit — an un-cleared box sends the old prompt with the new one.

### Leonardo workflow notes (learned the hard way)
- Fastest way to set a reference: open the generate page with
  `&imageGuidance=[{"id":"<image id>","type":"GENERATED","disabled":false,"width":W,"height":H}]` in the URL. The
  image id is the last part of the image's `/generation/image/...-<id>` link (not the generation id in the CDN URL).
- After **Generate**, the prompt box empties; wait a second before typing the next prompt or the text lands twice.
- The reference image **stays attached between generations** (and survives a page reload). Remove it before a new base
  sheet, or the new creature inherits the old one's layout / details.
- A reference **cannot be removed while a generation that uses it is still running** — wait for the batch to finish.
- Queue the three tier edits back to back (same reference), then wait once. Results can finish out of order — the
  generation id is time-ordered, so sort by id to know which tier is which, and confirm by eye.
- In the reference picker, use **Your Generations → search** (e.g. "cinder beetle") to find the base sheet.
- When a generation drops props or fades the character in a row (e.g. the mage losing its staff), an **edit of the
  same sheet** that names the broken rows ("Rows 1, 2, 3 and 6 are correct — keep them; redraw row 4 …") is cheaper
  than starting over and keeps every good row.

---

## 6. Fire dungeon enemies

| type | `{CREATURE}` | `{ANCHOR}` | Idle / Move | Attack / Special | Death | Palette |
|---|---|---|---|---|---|---|
| `imp` | a small mischievous fire imp with bat wings, curled horns, a barbed tail and glowing yellow eyes | it flies, centred in each cell | hovering with wing flaps / flying forward with strong wing beats | throws a fireball from its claw / folds its wings and dives forward | bursts into embers | crimson, ember orange, black, yellow eyes |
| `flameSerpent` | a long fire serpent made of glowing magma scales with a flame crest | its belly rests on one shared baseline near the bottom of each cell | coiled, swaying / slithering forward in S-curves | lunges and snaps its jaws / burrows down and erupts upward | collapses into cooling rock | molten orange, deep red, charcoal |
| `emberMage` | a hooded cultist mage in charred robes holding a burning staff | feet on one shared baseline near the bottom of each cell | staff flame flickering, robe swaying / walking with the staff | raises the staff and casts a fireball / draws a glowing fire sigil in the air | robes collapse and burn away | charred black, ember red, gold trim |
| `magmaGolem` | a hulking golem of black basalt with glowing magma cracks and a molten core | feet on one shared baseline near the bottom of each cell | heavy breathing, core pulsing / slow stomping walk | swings both fists down / slams the ground, lava bursting up | crumbles into rubble | basalt black, magma orange, yellow core |
| `fireSprite` | a small living flame spirit with a bright core and flickering wisps | it floats, centred in each cell | flickering, bobbing / drifting forward with a flame trail | flares and shoots a spark / blinks forward as a comet | gutters out into smoke | white-yellow core, orange, red edges |
| `cinderBeetle` | an armoured beetle with a cinder-glowing shell and molten mandibles | its legs stand on one shared baseline near the bottom of each cell | shell glowing, antennae twitching / scuttling forward | snaps its mandibles / curls into a ball and rolls forward | cracks open and cools to ash | dark bronze, ember orange |
| `ashRevenant` | an undead knight of ash and charred armour with a burning sword | feet on one shared baseline near the bottom of each cell | sword lowered, embers drifting / slow armoured walk | overhead sword slash / dashes forward leaving ash | dissolves into a pile of ash | ash grey, charcoal, ember orange |
| `furnaceLeech` (pack `--even`) | a fat glowing furnace leech: a thick segmented worm with dark red armoured ring segments, glowing gaps and a round ringed mouth of small teeth | its body rests on one shared baseline near the bottom of each cell | pulsing, mouth opening / inching forward | latches with its mouth / spits molten slag | deflates and cools | dark red, glowing orange, black |
| `magmaHarvester` (pack `--even`) | a spindly insect-like creature with a black obsidian carapace, a glowing lava abdomen sac and two mantis scythe forearms | its legs stand on one shared baseline near the bottom of each cell | arms twitching / skittering walk | double scythe slash / plunges its arms into the ground | folds up and burns | obsidian, lava orange |
| `magmaWarden` (mini-boss, 8 × 8, see above) | a hulking armoured magma juggernaut: black iron plates with magma cracks, a furnace grille chest with a molten core, curved horns, huge gauntlet fists | feet on one shared baseline near the bottom of each cell | heavy breathing / stomping walk | A: haymaker punch · B: two-fist overhead slam · cast: core flares | shoulder charge | falls to its knees, armour cracks apart | black iron, magma orange, gold-yellow core |

---

## 7. Frost and earth dungeon enemies

Same process as the fire sheets (§1–§5): Small 16:9 base sheet, then the three tier edits with the base as the reference,
packed with `tools/sprite-pack.py` into `images/newEnemies/frost/{type}.png` and `images/newEnemies/earth/{type}.png`
(+ `-alpha / -elder / -tyrant`), tiers packed at the base scale. Wired through `SPRITE_SHEET_META` (`tiers:true`);
`SPRITE_SCALE` was re-fitted from cell occupancy (sizing dimension: width when the hitbox is wider than tall, else height).
In the prompt the world line is "a dark-fantasy frozen ice-cavern dungeon" / "a dark-fantasy underground earth-cavern
dungeon", and the death row ends in "fading frost mist and ice shards" / "settling dust and pebbles". 57 generations, 2,451 tokens.

| type | subject (short) | pack with | base scale |
|---|---|---|---|
| `frostWraith` | hooded translucent ice-blue ghost, wispy tail, cyan eyes, icy claws (flier) | `--fly` | 1.0 |
| `iceArcher` | hooded hunter, slate-blue leather, crystalline ice longbow | delines (see below), `--fix 3,5=3,4` (+ `2,5=2,4` on alpha / elder) | 0.825 |
| `snowBeast` | hunched white-furred yeti, blue-grey skin, short horns | — | 0.928 |
| `cryoMage` | hooded frost sorcerer, navy robes, staff with floating ice crystal | `--fix 3,6=3,4 3,7=3,0` | 0.951 |
| `glacierSentinel` | golem of glacial ice blocks, cyan core, ice hammer fist | `--fix 3,7=3,0` (+ `3,6=3,5` on alpha) | 0.943 |
| `frostMantis` | pale-cyan ice-chitin mantis, crystal scythes | delines | 0.967 |
| `glacierEel` | long pale-blue ice eel that swims through the air (a ground enemy: baseline, no `--fly`) | `--fix 5,3=5,2` | 1.0 |
| `crystalScarab` | beetle with faceted teal crystal shell and horn | delines | 1.0 |
| `snowboundMimic` | lanky white snow-humanoid with ice spikes that folds into an ice crystal | `--fix 5,0=4,7` | 0.951 |
| `rockGolem` | boulder golem, amber cracks, moss | `--strict` | 0.879 |
| `vineCrawler` | low creeping vine creature with a flytrap head (dark olive, not bright green) | `--strict --even --fix 3,3=3,2` | 0.925 |
| `caveSpider` | dark-brown hairy spider, red eyes | — | 0.967 |
| `crystalMage` | hooded sorcerer, purple robes, violet amethyst staff | `--clip --fix 3,4=3,3 3,5=3,3` | 0.892 |
| `mudElemental` | slumped dripping mud creature, amber eyes | — | 0.967 |

Tier looks — frost: Alpha "glowing ice-blue with pale-gold accents, silver-gold trim, scars, sharper icicle spikes"; Elder
"weathered grey-blue, cracked dark glacial-ice plates, glowing cyan runes, longer icicle horns, a little frost mist"; Tyrant
"near-black frozen body split by white-cyan cracks, crown of black-ice horns, navy / black / violet, dark-ice armour".
Earth: Alpha "amber-gold veins and trim, scars"; Elder "weathered grey-brown, cracked dark stone plates, glowing green runes,
curved horns or crystal growths"; Tyrant "obsidian-black with molten amber cracks, crown of dark crystal horns, black /
amber / crimson, stone armour". The first Crystal Mage Elder lost its violet crystal (kept as `crystalMage-elder-rejected.jpg`);
the redo named the mage's look and said to keep the violet crystal in every frame.

**Dark cell borders** (archer, mantis, scarab — the model drew darker-green grid lines, not always on the 8 × 6 splits):
paint every green-dominant pixel (g > 110, r and b < 70) pure #00FF00 before packing — the raw `-fix.png` files in
`tools/sprite-raw/` are those cleaned copies. Unlike `--gridlines` this does not assume where the lines are.

