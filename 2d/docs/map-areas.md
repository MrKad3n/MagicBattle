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
- `emberfall-world.js` has the constants `WORLD_W = 1098000`, `BASE = 8800` and `WORLD_H = 10600`.
- **y grows downward.** Heights are written relative to `B` (= `BASE`), so `B - 2000` is 2000 px *above* the base line.
- **The camera can't go above y = 0**, so the highest walkable ground is about `B - 7800` (the crossings' saddles sit at about `B - 7300` to `B - 7600`). If you need higher, raise `BASE` and `WORLD_H` by the same amount; everything is laid out relative to `B`.
- **Each grid road is 22000 px long** and has its own x range. Moving right is always either **north** (for column roads) or **east** (for row roads).

### The road table (current)
This table is also in the header of `emberfall-frontier.js`. Keep the two in sync.

| Grid | Road | x range | Direction | File |
|---|---|---|---|---|
| I6–J6 | The Western Approach | 0 – 22000 | east | `emberfall-layout.js` |
| J6–K6 | EmberFall City | 22000 – 54000 | east | `emberfall-layout-city.js` (its East Gate is open) |
| K6–L6 | The East Road | 54000 – 76000 | east | `emberfall-layout-eastroad.js` |
| L6–M6 | The Burnside (Ashford) | 76000 – 98000 | east | `emberfall-layout-burnside.js` |
| M6–N6 | The Ember Flats | 98000 – 120000 | east | `emberfall-layout-emberflats.js` |
| N6–O6 | The Lava Steps | 120000 – 142000 | east | `emberfall-layout-lavasteps.js` |
| J6–J5 | The King's North Road | 144000 – 166000 | north | `emberfall-layout-north.js` |
| J5–J4 | The Northwatch Pass | 166000 – 188000 | north | `emberfall-layout-northpass.js` |
| J4–J3 | The Shattered Stair | 188000 – 210000 | north | `emberfall-layout-shatteredstair.js` |
| J3–J2 | The Rimefang Col (mountain crossing) | 210000 – 232000 | north | `emberfall-layout-rimefang.js` |
| J2–J1 | The Lights' Edge | 232000 – 254000 | north | `emberfall-layout-lightsedge.js` |
| I6–I5 | The Upper Millstream | 256000 – 278000 | north | `emberfall-layout-millstream.js` |
| I5–I4 | The Pineward Rise | 278000 – 300000 | north | `emberfall-layout-pineward.js` |
| I4–I3 | The Hollowpine Ascent | 300000 – 322000 | north | `emberfall-layout-hollowpine.js` |
| I3–I2 | The Frostmere Wall (mountain crossing) | 322000 – 344000 | north | `emberfall-layout-frostwall.js` |
| I2–I1 | The Aurora Drift | 344000 – 366000 | north | `emberfall-layout-auroradrift.js` |
| I5–J5 | The Kingsline Causeway | 368000 – 390000 | east | `emberfall-layout-causeway.js` |
| I3–J3 | The Range Foot | 416000 – 438000 | east | `emberfall-layout-rangefoot.js` |
| I2–J2 | The Aurora Fields | 440000 – 462000 | east | `emberfall-layout-aurorafields.js` |
| I1–J1 | The Pale Rim | 464000 – 486000 | east | `emberfall-layout-palerim.js` |
| J5–K5 | The Shrine Road | 488000 – 510000 | east | `emberfall-layout-shrineroad.js` |
| K5–L5 | Kettleford | 510000 – 532000 | east | `emberfall-layout-kettleford.js` |
| L5–M5 | The Smokewood | 532000 – 554000 | east | `emberfall-layout-smokewood.js` |
| M5–N5 | The Cinder Flank (CinderWatch) | 554000 – 576000 | east | `emberfall-layout-cinderflank.js` |
| N5–O5 | The Glass Road | 576000 – 598000 | east | `emberfall-layout-glassroad.js` |
| K6–K5 | The Gate Lane | 600000 – 622000 | north | `emberfall-layout-gatelane.js` |
| K5–K4 | The Uplands Lane (Highfold) | 622000 – 644000 | north | `emberfall-layout-uplandslane.js` |
| K4–K3 | The Icefall Vale (dead end) | 644000 – 666000 | north | `emberfall-layout-icefall.js` |
| L6–L5 | The Orchard Climb | 668000 – 690000 | north | `emberfall-layout-orchardclimb.js` |
| L5–L4 | The Steamway | 690000 – 712000 | north | `emberfall-layout-steamway.js` |
| L4–L3 | The Mistwater Gorge (dead end) | 712000 – 734000 | north | `emberfall-layout-mistwater.js` |
| M6–M5 | The Burn Line | 736000 – 758000 | north | `emberfall-layout-burnline.js` |
| M5–M4 | The West Arc Road | 758000 – 780000 | north | `emberfall-layout-westarc.js` |
| M4–M3 | The Cinderfrost Notch (dead end) | 780000 – 802000 | north | `emberfall-layout-cinderfrost.js` |
| N6–N5 | The Crater Road | 804000 – 826000 | north | `emberfall-layout-craterroad.js` |
| N5–N4 | The Sulphur Climb (the Sulphur Camp) | 826000 – 848000 | north | `emberfall-layout-sulphurclimb.js` |
| N4–N3 | The Great Cone (volcano climb, LOCK) | 848000 – 870000 | north | `emberfall-layout-greatcone.js` |
| O6–O5 | The Obsidian Run | 872000 – 894000 | north | `emberfall-layout-obsidianrun.js` |
| O5–O4 | The Shoulder Road | 894000 – 916000 | north | `emberfall-layout-shoulderroad.js` |
| O4–O3 | The Dragonfall Cliffs (LOCK) | 916000 – 938000 | north | `emberfall-layout-dragonfall.js` |
| I4–J4 | The Highland Traverse | 940000 – 962000 | east | `emberfall-layout-traverse.js` (moved here from 392000 so row 4 runs on from it) |
| J4–K4 | The Rangeside | 962000 – 984000 | east | `emberfall-layout-rangeside.js` |
| K4–L4 | The Steamwood (Steamhollow) | 984000 – 1006000 | east | `emberfall-layout-thaw.js` |
| L4–M4 | The Scald Road | 1006000 – 1028000 | east | `emberfall-layout-scaldroad.js` |
| M4–N4 | The Temple Arc (the Ash Temple) | 1028000 – 1050000 | east | `emberfall-layout-templearc.js` |
| N4–O4 | The Summit (volcano crossing, LOCK) | 1050000 – 1072000 | east | `emberfall-layout-summit.js` |
| N3–O3 | The High Ridge (behind the locks) | 1074000 – 1096000 | east | `emberfall-layout-highridge.js` |

Free space starts at **1098000** (and 392000–414000, where the Traverse used to be, is empty). Raise `WORLD_W` when you go past it (it is 1098000).

**Columns K–O are laid out in threes** (row 6→5, 5→4, 4→3, end to end), so a column can grow north only by moving what comes after it. J5–O4 moved Orchard Climb +22000, Burn Line +44000, Crater Road +66000, Obsidian Run +88000 and the Traverse +438000; J4–O3 moved every L road +22000, M +44000, N +66000, O +88000, and the Traverse and row 4 +110000.

**If a new road has to continue a line that ends somewhere crowded** (as K6–L6 had to start where the city ends),
shift everything after that point along by a fixed amount: every road file's `X`, the `J` table, the absolute
positions in `emberfall-layout-north.js`, the city's walls and spawn table (`emberfall-city.js`), the J6 crossroads
sign (`emberfall-layout.js`), the old-road zones and junctions near the end of `emberfall-frontier.js`, and
`where-map.js`. That's how the row-6 roads were fitted in (everything past x 54000 moved by 88000).

### Junction heights (must match on both sides)
| Point | Height | Ground |
|---|---|---|
| I6 | `B−120` | meadow |
| I5 | `B−520` | pines |
| J5 | `B−1100` | high farmland |
| I4 | `B−1300` | pines and farmland |
| J4 | `B−2000` | high farmland |
| I3 | `B−2600` | under the mountains |
| J3 | `B−2900` | under the mountains |
| I2 | `B−2400` | snow valley (blizzard) |
| J2 | `B−2500` | snow valley (blizzard) |
| I1 | `B−2300` | far north rim |
| J1 | `B−2400` | far north rim |
| K6 | `B` | the East Gate, farmland |
| L6 | `B−100` | farmland |
| M6 | `B−300` | Ashford, the burn |
| N6 | `B−1200` | the volcano's south flank |
| O6 | `B−700` | the foot of the Iron Marches |
| K5 | `B−600` | hill farms |
| L5 | `B−500` | orchards |
| M5 | `B−900` | ash, the volcano's west flank |
| N5 | `B−1800` | the ridge under CinderWatch |
| O5 | `B−1200` | the glass fields' shoulder |
| K4 | `B−1700` | high farmland |
| L4 | `B−1300` | the Steamwood: forest, hot springs (Steamhollow) |
| M4 | `B−1900` | ash on the western volcano arc |
| N4 | `B−2200` | ash highland under the cone |
| O4 | `B−1600` | the cone's east shoulder (view of the Observatory) |
| N3 | `B−5800` | the great caldera's rim (top of a lock) |
| O3 | `B−5200` | the top of the Dragonfall Cliffs, Dragon's Crown snow (top of a lock) |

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

### Biomes (the owner's biome map, `images/worldmaps/biome-map.webp`)
This is canon. Read off the outlines, for the area built so far (decimals are parts of a grid square):
- **EmberFall farmland (green, coldness 0):** I4–K4 and everything south of it to about row 7.5; west edge about column I (I3.6–I5), east edge about L4–L5 (it includes J5, K5, L5, K6 and L6). North edge about row 3.7.
- **Forest:** a strip at I3.7–J3.7, K3.6–L3.7, the pocket K4.3–L4.9 (so L4 and the Steamway), H4, and M5.8–M7.
- **Frostmere Range:** snow begins only at its foot, about row 3.4 (u 12000–13000 on the roads from row 4 to row 3).
- **Aurora Fields (snow):** F2–N2, rows 1.3–2.8.
- **Cinder Ridge:** from about L4.3 east to P5, N3 at its top and N6.5 at its foot. **Exception agreed with the owner:** M6 (Ashford) stays ash although the map shows forest.
- **Dragon's Crown (snow):** from O3 east to S4.

Painted skies follow the local land (`skyLift` in `drawSky`), so high farmland keeps its hills. Use `farm` and `pine` with coldness 0 in green country.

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
- **Columns:** J6→J1 and I6→I1; and K, L, M, N, O from row 6 to row 3.
- **Rows:** I6–J6, J6–K6 (the city) → K6–L6 → … → N6–O6 (row 6 runs straight out of the city's open East Gate), I5–J5, J5–K5 → … → N5–O5, I4–J4 → J4–K4 → … → N4–O4 (row 4 runs straight on from the Traverse), I3–J3, N3–O3, I2–J2 and I1–J1.
- **Cinder Ridge (K5–O6)** is fire country with no lock: easy foes, heat instead of cold. CinderWatch (N5) and the Volcano Observatory (P4–Q4) are landmarks only; both are still entered from the world map.
- **Row 4 east of J (J4–O4):** farmland on the Rangeside, the steaming Steamwood and Steamhollow at L4, fire from about L4.4 east. **The Summit (N4–O4) is a movement-magic lock** over the second volcano (four faces up, five sheer drops down; `W.plans.summit`). The Observatory is still entered from the world map.
- **J4–O3:** J3–M3 is solid mountain (no roads). K4–K3, L4–L3 and M4–M3 are **dead-end valleys** into the range foot (the Icefall Vale, the Mistwater Gorge, the Cinderfrost Notch), each ending at a sheer cliff in a slip zone. **N4–N3 (the Great Cone) and O4–O3 (the Dragonfall Cliffs) are movement-magic locks** (five faces each, 620–680 px; `W.plans.greatcone`, `W.plans.dragonfall`), so the High Ridge (N3–O3) between their tops is only reached with magic and the Summit lock can't be bypassed. M3–N3 is left as mountain. The N3 caldera has the Caldera Warden (`magmaGolem`); the ridge and the cliffs have old dragon bones (`C.bones`), lore only.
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
| `k.heat(x0, x1, rate, ramp)` | The heat meter fills here (rate 1 ≈ 50 s to full; full = slightly slowed and ~2% max HP a second). Eases in and out over `ramp` |
| `k.shade(x0, x1)` | Out of the heat (a town street, a shelter) |
| `k.lava(x0, x1, y, o)` | A lava surface at world `y`: burns at a touch (4% max HP, throws you out). `o.bridge` lays a bridge; `o.flow` scrolls it |
| `k.ash(x0, x1, k)` | Falling ash and rising embers in the air, strength 0..1 |

Cooling comes from shade, rooms, standing in water, casting frost or water spells, and the Cooling Draught (`cool_draught`), which is drunk automatically when the heat is full.

**Cinder Ridge helpers** (`emberfall-cinder.js`, as `global.EmberfallCinder`):
- `C.items(k)`: the block's items and shops (Cooling Draught, obsidian, sulphur, ember honey, char amber, vent glass; four shops).
- `C.stream(k, X, u, w, depth, o)`: a wadeable stream in a dip (it cools you), with an optional footbridge.
- `C.lavaPool(k, X, u, w, depth, o)`: a dip of lava with basalt banks, heat around it, an optional bridge.
- `C.vent(k, X, u)`: a steaming sulphur vent, hot to stand by.
- `C.charGrove(k, x0, x1, …)`: burnt trees, stumps and logs.
- `C.volcano(k, xa, ya, { big, peak })`: Cinder Ridge in the background (the cone, lava veins, a glowing crater and its smoke plume, smoky nearer ridges). Anchor one per road and point `peak` at where the cone should appear.
- Climate: `E.zone(..., 'scorch', 0, 0)` for the edge of the burn and `'ember'` for the volcano country (they tint the sky smoke-brown and orange). **Keep their coldness 0**, or it snows.
- Materials: `M.ash` (grey ash with embers) and `M.basalt` (black rock with glowing cracks). Props can be burnt with `{ char: true }`.
- Ranges and the massif take `snow: false`, `lava: true`, `tone`, `hazeCol` and `footCol` for bare volcanic rock; a range takes `plume: [dx, h]` for a smoking crater.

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
- **Layer order inside the sky.** Ranges (`order` < 1) are drawn by the far hook (`E.setFarHook`) *inside* `drawSky`: after the painted far band, before the painted mid and near bands. So painted hills always sit in front of drawn ranges, never behind them. The massif and anything with `order` ≥ 1 draws after the sky.
- **Drawn-only skies.** The sky sets `peak`, `glacial`, `scorch` and `ember` have no painted bands, no meadow strip and no haze strip. Every road in Frostmere and Cinder Ridge uses one, so **every such road must add its own `range` calls** (a far pale one at px 0.2 and, near the mountains, a nearer one at px 0.4). A road without one has an empty sky. Older roads keep their painted sets.
- **Ranges are anchored to summit height,** not road height (`ya` about 3000–4200 above B), and their ends fade out. Keep one volcano chain per stretch: `C.volcano` is called once for row 6, once for row 5 and once per column. Use `cone: false` when the road climbs the volcano itself.
- **The settle pass.** After every builder runs, props in the new regions are checked: non-reed props in water or lava are removed, props on ground too uneven for them are removed, and the rest are seated (trees at their centre, others at their low side). It's in `emberfall-frontier.js` after `build(kit)`. Add new region ids to its list.
- **Lava and water** lie in hollows: use `C.lavaPool` / `C.stream` (or `C.bowl` for a custom hollow, then `k.lava` / `W.water` at a level inside it). Lava is drawn cut to the ground, so never leave a flat-bottomed trench. `EmberfallFire.spout(W, { x, y, p, o, h, w })` adds a timed lava jet as a hazard.
- **Old bones:** `C.bones(k, x, { len, dir, s, parts: 'whole' | 'ribs' | 'skull' })` draws a huge skeleton lying on the ground (spine, ribs, horned skull), behind the player.
- **Steam and hot springs:** `k.smog(x0, x1, k, { steam: true })` is white steam; `C.steam(k, x0, x1, y)` curls steam off water or ground; `C.stream(..., { hot: true })` is a hot spring (warms you, doesn't cool heat); `EmberfallFire.spout(W, { ..., water: true })` is a geyser (scalds once per burst). Fire-country ruins and towers take `moss: false`; `MT.crags(..., { hot: true })` draws black volcanic crags.
- **Smog:** `k.smog(x0, x1, strength)` adds a brown-grey haze with drifting banks (drawn in `emberfall-cold.js` before the blizzard). Keep it to 0.3–0.5 except at real smoke sources.
- **Camera:** the city camera follows the player's height softly in the air (0.025) and faster on the ground (0.08), snapping only near the screen edges. Don't add per-road camera tweaks.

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

---

## Map Maker (the owner's drawing tool)

`pages/map-maker.html`, opened from **Settings → Map Maker** on the main menu. It shows `images/worldmaps/NewMap.jpg` (the map without the grid or any lines) and lets the owner draw guidelines: line, polyline, freehand, rectangle, ellipse, arrow, label, marker, eraser; colours, widths, dashes, snapping to grid points. The drawing autosaves in `localStorage` (`magicBattle_mapMaker`).

**The code it gives (paste it in chat to import it):** a header line, `BEGIN`, one JSON object per line, `END`. Each object: `t` (line, arrow, poly, free, rect, ellipse, text, dot), `c` colour, `w` width, `d` dashed, `f` filled, `s` text, `p` points as `[col, row]` in **grid units** (col 0 = A ... 18 = S, row 0 = row 1 ... 12 = row 13, so `[9,5]` is J6), and `n` the grid-point names (`J6`, or `~` for a point between grid points). A line between two neighbouring grid points is a road in the table above: `J6 - K6`. To import: read the `n` names, match each line to a road, and follow the rules above (same grid line = joins end to end; signposts only at turns).

**Saved drawings** (Map Maker codes kept for later use) are in `docs/map-drawings/`. `new-map-guidelines-1.txt` is the owner's first set of road guidelines for the new map (80 lines); paste it into Map Maker's "Load a code" box to see it, or read it to import the roads into the game.

**The menu map** (`js/world/new-map.js`, `NewMap.open()`): the main menu's Map card now opens the new map: `images/worldmaps/NewMap.jpg` with the 80 road lines from `docs/map-drawings/new-map-guidelines-1.txt` drawn over it (wheel zooms, drag pans, Esc closes). It replaced the old World Map and Grid Map buttons, which now live in Settings ("Old World Map", "Old Grid Map"). The lines are guidelines only: roads that travel somewhere are added when the open world is rebuilt on this map.
