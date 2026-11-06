# Building new map areas (EmberFall open world)

A guide for AIs (and people) adding new areas to the open world: where the code is, how roads connect, the rules every new area must follow, and how to check your work. Read all of it before you add a road. The geography in §2 is canon.

---

## 1. How the map works

### The grid
- The world map is `images/worldmaps/coordinate-map.jpg`, with a grid of **columns A–S** (left to right) and **rows 1–13** (top to bottom).
- A coordinate like `J6` is a **point where grid lines cross**, not a square. A1 is the top-left corner; S13 is the bottom-right.
- A **road** is one grid **line** between two neighbouring points. For example `J5 — J4` is the vertical line from J5 to J4, and `I4 — J4` is the horizontal line from I4 to J4.
- North is up. Rows get smaller going north (row 1 is the far north edge).

### Where the grid is used
| What | File | Notes |
|---|---|---|
| Main-menu Grid Map | `index.html` (`MAP_LINE_DESTINATIONS`, ~line 1203) | Every grid line is drawn and hoverable. A line only travels somewhere if it has an entry here, keyed `'C1R1 — C2R2'` (e.g. `'J4 — J5'`, `'I4 — J4'`). The key always lists the **smaller column/row first**: horizontal lines `'I3 — J3'`, vertical lines `'I2 — I3'`. `sealed: true` hides a road until the `ef_frostmere_crossed` flag is set. |
| N-key "where am I" map | `js/world/where-map.js` (`ROADS`) | One entry per road: `{ id, x0, x1, a, b, name, edge }`. `a` is the grid point at x0, `b` the one at x1. `edge` says which ends are walls: `0` both open, `1` open start / closed end, `2` closed start / open end, missing = both closed. |
| The open world itself | `pages/dungeon.html?mode=city&seg=<region id>` | Every road is a stretch of one long side-scrolling world. `seg` picks where you spawn (`region.start` = road start + 900 px). |

### One long world
- All of EmberFall is a single side-scroller, built in `js/world/emberfall/`.
- `emberfall-world.js` has the constants `WORLD_W = 420000`, `BASE = 8800` and `WORLD_H = 10600`.
- **y grows downward.** Heights are written relative to `B` (= `BASE`), so `B - 2000` is 2000 px *above* the base line.
- **The camera can't go above y = 0**, so the highest walkable ground is about `B - 7800` (the crossings' saddles sit at about `B - 7300` to `B - 7600`). If you need higher, raise `BASE` and `WORLD_H` by the same amount; everything is laid out relative to `B`.
- **Each grid road is 22000 px long** and has its own x range. Moving right is always either **north** (for column roads) or **east** (for row roads).

### The road table (current)
This table is also in the header of `emberfall-frontier.js`. Keep the two in sync.

| Grid | Road | x range | Direction | File |
|---|---|---|---|---|
| I6–J6 | The Western Approach | 0 – 22000 | east | `emberfall-layout.js` |
| J6–K6 | EmberFall City | 22000 – 54000 | east | `emberfall-layout-city.js` |
| J6–J5 | The King's North Road | 56000 – 78000 | north | `emberfall-layout-north.js` |
| J5–J4 | The Northwatch Pass | 78000 – 100000 | north | `emberfall-layout-northpass.js` |
| J4–J3 | The Shattered Stair | 100000 – 122000 | north | `emberfall-layout-shatteredstair.js` |
| J3–J2 | The Rimefang Col (mountain crossing) | 122000 – 144000 | north | `emberfall-layout-rimefang.js` |
| J2–J1 | The Lights' Edge | 144000 – 166000 | north | `emberfall-layout-lightsedge.js` |
| I6–I5 | The Upper Millstream | 168000 – 190000 | north | `emberfall-layout-millstream.js` |
| I5–I4 | The Pineward Rise | 190000 – 212000 | north | `emberfall-layout-pineward.js` |
| I4–I3 | The Hollowpine Ascent | 212000 – 234000 | north | `emberfall-layout-hollowpine.js` |
| I3–I2 | The Frostmere Wall (mountain crossing) | 234000 – 256000 | north | `emberfall-layout-frostwall.js` |
| I2–I1 | The Aurora Drift | 256000 – 278000 | north | `emberfall-layout-auroradrift.js` |
| I5–J5 | The Frostline Causeway | 280000 – 302000 | east | `emberfall-layout-causeway.js` |
| I4–J4 | The Highland Traverse | 304000 – 326000 | east | `emberfall-layout-traverse.js` |
| I3–J3 | The Range Foot | 328000 – 350000 | east | `emberfall-layout-rangefoot.js` |
| I2–J2 | The Aurora Fields | 352000 – 374000 | east | `emberfall-layout-aurorafields.js` |
| I1–J1 | The Pale Rim | 376000 – 398000 | east | `emberfall-layout-palerim.js` |

Free space starts at **400000**. Raise `WORLD_W` when you go past 420000.

### Junction heights (must match on both sides)
| Point | Height | Ground |
|---|---|---|
| I6 | `B−120` | meadow |
| I5 | `B−520` | pines |
| J5 | `B−1100` | snow |
| I4 | `B−1300` | rock and frost |
| J4 | `B−2000` | high snow |
| I3 | `B−2600` | under the mountains |
| J3 | `B−2900` | under the mountains |
| I2 | `B−2400` | snow valley (blizzard) |
| J2 | `B−2500` | snow valley (blizzard) |
| I1 | `B−2300` | far north rim |
| J1 | `B−2400` | far north rim |

A new road that touches an existing point **must** start or end at that point's height and in the same climate.

---

## 2. Geography (canon)

New areas must match the world map. This is the terrain the owner drew over `coordinate-map.jpg`. Coordinates are grid points; "between rows 2 and 3" means the line runs between those rows. If a design seems to need different terrain, ask the owner first.

**Accuracy:** these positions were read off the owner's drawing and are good to about **one grid point**. When an exact position matters (where a coast or ridge crosses your road), check `images/worldmaps/coordinate-map.jpg` itself.

### Regions (from the map labels)
| Where | Region |
|---|---|
| J2 · M2 | Aurora Fields · Aurorafall |
| J3–K3 | Frostmere Range |
| Q2–Q3 | Dragon's Crown, the Bonefields |
| E4–F4 | Sylvaris Wilds |
| N4–O4, N5 | Cinder Ridge (volcano), Cinderwatch Fortress |
| D6 | Shimmering Vale |
| J6–K6 | EmberFall City |
| G6–G7 | Kingdom of Valedorn, Valedorn Castle |
| Q7 | Iron Marches |
| B8–B9, B10 | FeyWild Fringe, Court of Glass |
| I9–J9 | Verdant Basin |
| N9, M10, O10 | Blackglass Expanse, Obsidian City, Sunken Library |
| F10, D10 | Crownlands, Old Battlefield |
| R11 | Glasslands |
| M12 | Buried Sea |

### Terrain
- **Mountains**, which are natural progression locks (see §4):
  - **Northern range (the Frostmere Range):** runs between rows 2 and 3 from about E2, through H3–I3, K3 and M3, up to N2, O1–Q1 and R1. It then turns down the east edge at S2–S4. Everything north of it is permanent snow.
  - **Valedorn's western arc:** from F5/E6 down through E7, E8 and F9 to about G9.
  - **A short ridge at H9–H10.**
  - **The Iron Marches ring:** from O6/P6 up to Q5–R5, down the east edge at S6–S8, and back round to R9–Q9.
- **Volcanoes (Cinder Ridge):** two arcs, one from N3 to O4 and one from M4 through M5/N5 to N6. There's a lava flow near N6–O5.
- **Hills (small mountains):** M8–N7; L9–K10 (the west edge of the Blackglass); and O7–O8–P8–Q9.
- **Coast (the sea lies outside these lines):**
  - **West coast:** from F1 west along row 2 to C2, down B3–B6 and C7, to D8/D9.
  - **FeyWild Fringe:** cut off by a line from A7 to D8, with its south shore at A11–C10. It's a near-island joined to the land at D8–D9.
  - **South coast:** from D9 down to C11–C12, then east along row 12 (D12 to L12). The Buried Sea lies south of it, with an inlet at I13–K12.
  - **Open sea:** the northwest corner (A1–B2) and the bottom-left islands (A11–B12).
- **Rivers:**
  - **Sylvaris rivers:** C3, D4, E5 to F5, with branches around F3–F5.
  - **A lake or spring at G4:** the source of the main river.
  - **The main river:** G4/G5 → H5 → south through I6, I7, I8 and I9 to I10, between Valedorn and EmberFall.
  - **The Verdant Basin delta:** H9–J10, with channels through H11–J11 into the sea at H12–J12.

### Already built
- **Columns:** J6→J1 and I6→I1.
- **Rows:** I6–J6, J6–K6, I5–J5, I4–J4, I3–J3, I2–J2 and I1–J1.
- **The Frostmere Range is crossed at I3–I2 and J3–J2.** Both crossings need movement magic. A way *around* the range is planned for later, but its route isn't decided yet. Don't build one, or anything that bypasses the locks, without asking the owner.

---

## 3. Making a new road, step by step

1. **Pick the grid line** and check §2: what terrain does it cross, and which built points does it touch?
2. **Pick its x range.** If it continues a column or row that already exists, lay it **end to end** with that road (see "Straight on vs turning" below). Otherwise use the free space from 400000. Update `WORLD_W` if needed.
3. **Create `js/world/emberfall/emberfall-layout-<id>.js`.** Copy the pattern of a recent file (`emberfall-layout-hollowpine.js` is a clean example). Put a header comment giving the grid line, the x range, the direction and what's on the road.
4. **Register the road:** `k.region('<id>', X, 'The Name', 'I4 — I3', { openStart, openEnd })`, plus `k.ends(X, yStart, yEnd, { openStart, openEnd })`.
5. **Lay the ground** with `E.ground([...])`, then add `E.rough`, `E.material`, `E.rockBody`, `E.zone` (climate), and `k.wind` / `k.cold` / `k.blizzard` where they fit.
6. **Add junctions** with `k.junction(...)`, and add the new arrival points to the `J` table in `emberfall-frontier.js`.
7. **Fill it:** districts, props, NPCs, foes, loot, lore (see §5).
8. **Wire it up:**
   - add a `<script>` tag in `pages/dungeon.html` after the other layout files (with a `?v=` number);
   - add a `ROADS` entry in `where-map.js`;
   - add a `MAP_LINE_DESTINATIONS` entry in `index.html`;
   - update the table in the `emberfall-frontier.js` header and in this doc.
9. **Bump the `?v=`** on every script you changed in `pages/dungeon.html`. The browser caches them hard.
10. **Test it** (§7).

### Straight on vs turning
- **Roads on the same grid line run straight into each other, with no sign and no loading.** Lay them end to end in x (one road's `x1` equals the next road's `x0`). Give the meeting ends `openEnd` / `openStart` in both `k.region` and `k.ends`, and make the ground meet at the same height. For example, I5–I4 (Pineward) ends at x 212000 and I4–I3 (Hollowpine) starts there.
- **A signpost (`k.junction`, press L) is only for turning onto a road in another direction** (column ↔ row). Never use a sign to move along the same line; that's the "teleport" the owner doesn't want.
- **Junction arrival points** go in `J` in `emberfall-frontier.js`: `{ x, face }`. Conventions:
  - **Road start:** `X + 760`, facing `1`.
  - **Road end:** `X + 21060`, facing `-1`.
  - **Crossroads at the seam of two column roads:** `X + 20300` on the earlier road, facing `1`.
- **Put the sign itself** about 200 px from the arrival point, and don't overlap lore stones (both use the E/L prompt area).
- **Signs in one `k.junction` list** are spaced 520 px apart.
- **Material and scenery run across seams.** Set the material from `x(0)` to `x(22000)`. Carry groves and scatter a little past the seam (negative `u` is fine), or the join shows as a bare strip.

---

## 4. Terrain rules

### Walking, jumping, launching (measured from the game code)
- **Walkable slope:** up to about 0.6 rise per px (anything under 1 works, but steep slopes feel bad).
- **A plain jump** rises about **360 px** (`jumpPow −20`, gravity 0.55). There is no double jump.
- **A self-cast knockback launch** adds about **49 px per Power point** of height (`Power × 5.2` px/frame, eased over 20 frames).
- **Steep rock has no footing (slip zones).** Inside a `k.slip(x0, x1)` zone, ground steeper than `E.SLIP` (1.25 rise per px, averaged over 20 px) can't be stood on. You slide off downhill and can't jump from it (`collide` in `emberfall-world.js`). This is what lets a cliff face be slanted and jagged and still be a lock.
- **Sliding is real motion:** speed builds with gravity × the rock's steepness (up to 15 px per frame along the slope). You move along the surface and carry a little speed out onto the snow at the bottom. A fall onto steep rock keeps part of its speed.
- **Outside a slip zone, any slope can be climbed** by jumping and pushing into it, because you land on the slope and jump again. Only a rise inside one 8 px column blocks it there. Always put mountain faces inside a slip zone.
- **Build faces with `EmberfallMountains.face(...)`.** Every piece it makes is at least 1.8 steep, and its keys must be **straight segments** (`'l'`). The cosine easing between ordinary keys leaves a tiny flat foothold at every key, and a plain jump can climb those. The crossing files show how: mark the key before the face and every face key `'l'`.
- **A step down you can jump back up** must be **≤ 300 px**. Use this everywhere on the far side of a lock, so nobody gets stranded.

### Mountain locks
- Mountains are **progression locks**. A plain jump must never clear a band; movement magic must.
- **Frostmere Wall (west, easier):** about 5000 px up to the saddle. Six slanted, jagged faces of 580–620 px, with snowfields between them. That needs about Power 5–7 from the top of a jump, or two Power 5 launches.
- **Rimefang Col (east, harder):** about 4400 px up to the notch. Five faces of 710–730 px, plus gusting gales on the snowfields (`k.gale`). That needs about Power 8–9, or two Power 5 launches.
- **Shape a crossing like a real mountain:** foothills → jagged faces with snowfields between them (one can be a hanging bowl or gullet) → a **saddle in a V between two summits** → a long descent with snow slopes and broken rock steps of ≤ 280 px (made with `face(..., { min: 1.9 })` falling) → a moraine → the valley.
  - **Let the code work out the heights.** The crossing files build the profile with small helpers (`climb`, `field`, `drop`, `slope`), and the descent's slopes take whatever height the rock steps don't, so the road lands exactly on the valley floor.
  - **Keep the plan** (`W.plans.<id>` lists the faces, steps and fields) so the content and the tests can find them.
- **Draw the mountains:**
  - `EmberfallMountains.massif(...)` for the mountain itself, rising right behind the path. Put its summits right beside the saddle (within about 250 px, flanks about 1000 px wide), so the saddle sits in a V.
  - `EmberfallMountains.range(...)` for the parallax peaks behind (`hs: 0.8` for the near range).
  - `EmberfallMountains.crags(...)` on every face and step.
  - See §5.
- **Add `k.crest(...)` on the saddle** (it sets the `ef_frostmere_crossed` flag) and strong cold there (`k.cold`, rate 3–4).
- **Test every band** with the climb simulation in §7.

### Climate and ground
- **`E.zone(x0, x1, set, cold0, cold1)`** sets the painted backdrop and the coldness from 0 to 1.
  - **Sets:** `farm`, `north`, `pine`, `frostpine`, `alpine`, and `glacial` (glacial has the aurora sky).
  - **Neighbouring roads must meet with the same set and coldness.**
- **Materials** (`E.material`): `meadow`, `town`, `cobble`, `dirt`, `rock`, `dry`, `cold`, `snow`, `sand`, `flag`, `plank`, `frost`, `ice`, and **`deep`**.
  - **`deep`** is grassless high-mountain snow. Use it on the mountains and everywhere beyond the range.
  - **`snow`** has grass in it. Only use it on the lower roads.
  - **`ice`** blends into `deep` and `snow` at its edges by itself.
- **`E.rockBody(x0, x1)`** gives rock instead of soil under the surface. Use it for mountains and cliffs.

---

## 5. The toolkit (`k` inside a layout builder)

The builder is `function (k) { const { E, W, B, M, bld, house, bush, road, dress, plat, district, grove, scatter, F, talk } = k; ... }`. `x(u)` = `X + u`.

### Land
| Call | Purpose |
|---|---|
| `E.ground([[x, y, 'l'?], ...])` | Height keys; cosine-eased between keys (`'l'` makes the segment straight) |
| `E.rough(x0, x1, amp, seed)` | Noise bumps; feathered at both ends |
| `E.flatten(x0, x1, y)` | A level pad (`bld` does this for you under buildings) |
| `k.ends(X, yStart, yEnd, o)` | Mountain-shoulder walls at closed ends, flat run-ons at open ends |
| `k.stairs(x0, x1)` · `k.ledge(x, y, w)` · `plat(x, y, w, h, o)` | Stair art, thin one-way ledges, platforms |
| `k.cave({ mouth, x, w, h, name, ... })` | A walk-in cave under the ground, with its own floor (returns `{ floor }`) |

### Weather and the lock (`emberfall-cold.js`)
| Call | Purpose |
|---|---|
| `k.wind(x0, x1, k)` | Gusting snow (visual) |
| `k.cold(x0, x1, rate, ramp)` | The cold meter fills here: rate 1 ≈ 40 s to full; full = slowed and losing about 7% max HP per second |
| `k.blizzard(x0, x1, k, ramp)` | Whiteout and driving snow. Use it everywhere beyond the range |
| `k.gale(x0, x1, push)` | Shoves the player back toward −x (off ledges) |
| `k.crest(x0, x1, y, name)` | Standing above `y` here sets `ef_frostmere_crossed` |
| `k.campfire(x, y, glow)` | A drawn fire that also warms the player (`'cold'` = dead fire, no warmth) |
| `k.warmth(x, y, r)` | Warmth with no fire drawn (for a fire that's part of a sprite) |

Warmth also comes from being indoors, casting fire spells, and the Warming Draught (`frost_draught`), which is drunk automatically when the meter fills.

### Mountains (`emberfall-mountains.js`)
- `EmberfallMountains.range(W, { xa, ya, reach, px, peaks: [[dx, h, wl, wr], ...], seed, haze, h0, tone })`
  - Draws a parallax range anchored on the world point (xa, ya).
  - Heights and widths are drawn at 55% (`hs`, `ws`).
  - Typical setup: a near range (`px 0.42`, `haze 0`) plus a far one (`px 0.2`, `haze 0.28`, `h0 0.44`).
  - Put the anchor on the saddle, with the tallest peaks either side of it.
- `EmberfallMountains.face(u0, lo, hi, { seed, min, max, chunk })` → `{ pts, end }`
  - The ground keys for a jagged, slanted face from height `lo` to `hi`. Each piece's steepness is between `min` (default 1.8) and `max` (default 6), with the odd near-vertical tooth.
  - Splice `pts` into `E.ground` as straight segments.
- `EmberfallMountains.crags(W, E, x0, x1, { seed, side })`
  - Broken rock spurs along a face, with snowy tops, shadowed undersides and icicles.
  - `side: 1` for a face rising to the right; `-1` for a step down to the right.
- `EmberfallMountains.massif(W, E, { x0, x1, peaks: [[x, above, wl, wr], ...], seed })`
  - The mountain mass itself, drawn just behind the path with no parallax. Its top is the walkable ground plus a profile of summits, with snow, ribs and gullies, and haze.
- `EmberfallMountains.cliff(W, x, top, bottom, { seed, side })`: the older dressing for a perfectly sheer face (buttress, cornice, icicles). Prefer `face` + `crags`.
- `k.slip(x0, x1)`: a slip zone (see §4). Every mountain crossing needs one covering its faces and steps.

### Drawing layers and performance
- **The far layer.** `W.farStructs` is drawn right after the sky, before every building and back prop, in `order` (smaller = farther). Ranges use their parallax as their `order`; the massif uses 1. Anything that is *scenery behind the world* belongs here, not in `W.backStructs` (which draws over back-layer props).
- **Cache static art.** Ranges and the massif are painted once into tiles (ranges at 60% resolution in their own layer; the massif at 50% in world tiles of 1024 px). `crags` are painted once into a canvas. Don't rebuild paths, gradients or texture fills every frame for things that never change.
- **Per-frame effects must batch.** For example, the blizzard strokes its snow in three depth bands, one path each. Don't create a gradient or change the stroke style once per particle.
- **Anchor shading to world heights, not tile heights.** Otherwise each tile's gradient differs and you get vertical seams.

### Scenery and people
| Call | Purpose |
|---|---|
| `district(x, name)` | The place name shown at the top of the screen |
| `grove(x0, x1, every, names, hmin, hmax, seed, o)` / `scatter(...)` | Rows of trees / small flora |
| `bush(name, x, h, o)` / `road(name, x, h, o)` / `dress(name, x, h, o)` | Single props |
| `bld(type, x, spec, o)` / `house(x, spec, o)` | Buildings. `room` makes one you can walk into; `kind` picks the interior: `farm` `barn` `inn` `fort` `lodge` `hermit` `works` … |
| `k.npc(def)` / `k.taskNpc(def, task)` | People. `task` = `{ id, intro, waiting, need(), done, after, reward }` |
| `k.foe(type, x, { range, detect, hp, name, y, cave })` | Enemies. Raise `hp` for harder areas |
| `k.loot(id, x, text, item, o)` · `k.lore(x, label, title, lines, o)` · `k.use(x, label, fn, o)` | Chests, readable stones, things you press E on |
| `k.clearProps(xs, r)` | Removes scattered flora near cliff edges and steps (call it after scatter) |
| `F.flag(k)` / `F.setFlag(k)` | Story flags (`localStorage magicBattle_ef_<k>`) |

### Art that looks right (and art to avoid)
- **Snow and rock:** `boulder-snow0`, `ice0`, `ice1`, `dead-snow0`, `stump-snow0`, `log-snow0`, `icicles0`.
- **Trees, frost to snow:** `pine-frost0/1`, `pine-snow0/1/2`, `spruce-snow0`.
- **Buildings:** `crag` `ruin` `ruinGate` `tower` `marker` `shelter` `aqueduct` `mineMouth` `bridge` `wall`.
- **Avoid on high or snowy ground:**
  - `rock-snow0` and `rock-snow1` look like snowy green hedges, not rocks. They're fine in a snowy forest, but never on bare mountain or snowfield.
  - `rock-cold0` is mossy and green.
  - `bush-snow0`, `heather0` and `fern*` are brush.
  - Big `crag` buildings used as a backdrop read as pillars, not mountains. Use `EmberfallMountains.range` instead.
- **`road('tent')` includes a lit campfire.** Don't use it at an abandoned camp, and don't put a second campfire next to it (use `k.warmth` at the tent's fire instead).
- **Keep boulder props to about 120–190 px** on slopes. Larger ones look like they're floating.

### Enemies by difficulty (frost)
- **Near side:** `snowBeast`, `iceArcher`, `frostWraith`, `crystalScarab`, `glacierSentinel`, at default HP.
- **Beyond the range:** the same, plus `frostMantis`, `cryoMage` and `snowboundMimic`, at about 1.5–2× HP. Named elites are `glacierSentinel` with a `name` and high `hp`.
- `frostboundKnight` is a boss (6800 HP); don't scatter it.

---

## 6. Content rules
- **Write original content.** No recreations of existing games (names, characters, art, music, levels).
- **Match the region:** look at its map label, its neighbours and its climate. A road's look should change gradually along its length, never in one jump.
- **Each road needs a few named districts**, at least one thing to find, one or two people *or* a clear reason why there are none, and foes suited to its difficulty.
- **Abandoned places must look abandoned:** cold fires, no lit tents.
- **Lore must agree with the map.** If a sign says a road goes north, it must go north.
- **Story:** the README's old StoryLine section has been removed, because the owner is writing a new one. Don't build new lore on top of it, and ask before adding major story beats.

---

## 7. Testing

**Run it:** `python -m http.server 8765` from the repo root, then open `http://localhost:8765/pages/dungeon.html?mode=city&seg=<id>`.

### Checks to run in the page console
- **Every junction lands at its partner's height:**
  ```js
  const E = EmberfallWorld, W = E.W, B = W.BASE;
  W.joints.map(j => [j.label, Math.round(B - E.surf(j.x)), Math.round(B - E.surf(j.to))]).filter(a => Math.abs(a[1] - a[2]) > 30)
  ```
- **Seams are flat and have no walls:** at each seam x, the largest `|E.surf(x + 8) − E.surf(x)|` over ±400 px should be 0, and `W.walls` should have nothing near it.
- **Sweep each road for problems:**
  - steps over 60 px that you didn't mean to make;
  - material changes, especially `0` (no surface — a bare strip);
  - props whose ground varies by more than 60 px across their width (they float or stick in a slope).
- **Climb test:** step a fake entity through `E.collide` with jump −20, gravity 0.55, speed 5, and a launch of `Power × 5.2` eased over 20 frames, into each face from `W.plans.<id>`. Let it **retry jumping whenever it's on the ground**: that's what catches a hidden foothold.
- **Snowfield check:** every snowfield in the plan must be walkable, with `|E.slope(x)| ≤ 1.0` everywhere on it.
  - A jump alone must fail.
  - The intended Power must succeed.
  - Walking back over every descent step must succeed.
- **Cold test:** stand a fake player on the saddle and call `EmberfallCold.update(ent, api)` 600 times. The meter should be near full and the crest flag set.

### Screenshots when the browser pane is hidden
A hidden pane throttles the game and caches screenshots:
- Hide `#loadScr`.
- Teleport the player.
- Call `update()` / `render()` yourself about 120 times (the blizzard fades in over frames).
- Toggle a style on the canvas to force a repaint, then screenshot.
- Set the viewport to 800×600 so the whole view fits.

**Clean up** `localStorage.magicBattle_ef_frostmere_crossed` after testing.

### Before you finish
- **No console errors.**
- **The N map** marks the right line.
- **The main-menu Grid Map** line travels to the right place, or shows as sealed when it should.
- **This doc and the frontier header table are updated.**
