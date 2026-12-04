# Image Generation Guide — player art, items, icons and menu art

Everything needed to make new images for the 2D game that match what is already in it: the tools, the
settings, the style bible, a prompt template for every kind of asset, how to turn a generation into game
files, and where each file is registered. Enemy sprite sheets have their own guide: `docs/AIImageGen.MD`.
How the rig uses the art (slots, pivots, layering) is in `docs/rig-layers.md`.

---

## 1. Tools and settings

| | |
|---|---|
| Site | Leonardo, `app.leonardo.ai` → AI Creation (`/generate`). The account is signed in in the browser pane. |
| Model | **Nano Banana 2.1** (URL `model=google/nano-banana-2.1`). Everything since the rig rework uses it. |
| Prompt Enhance | **Off** (`promptEnhance=OFF`), so the prompt is used word for word. |
| Size | Part / icon / in-hand sheets: **16:9, Medium** (2752×1536). Menu cards: **1:1, Small** (1024). Concept art: 1:1 Medium. |
| Quantity | 2 for anything that will be keyed (pick the cleaner one); 1 for menu cards. |
| Cost | About 64 credits per Medium image, 43 per Small (Nano Banana 2.1). |

A settings URL that opens the page ready to go:

```
https://app.leonardo.ai/generate?model=google/nano-banana-2.1&aspectRatio=16:9&size=MEDIUM&mode=fast&quantity=2&seedEnabled=false&negativePromptEnabled=false&promptEnhance=OFF
```

### Using a reference image (the "editing" workflow)

Most assets are edits of an earlier image, so the style and scale carry over.

- On a generated image, hover and press **Use as reference** → **Image Reference** → **Confirm**.
- Or put it straight into the URL: `&imageGuidance=[{"id":"<image id>","type":"GENERATED","disabled":false,"width":2752,"height":1536}]` (URL-encoded).
  The image id is in the URL after you attach a reference once.
- The reference **sticks** between generations. Check the thumbnail left of the prompt and remove old ones (its menu → trash) before a new job, or load a clean URL with only the `imageGuidance` you want.
- To use a local file (everything is saved in `images/*/source/`), use **Add reference → upload** in the prompt box.

### Practical notes (learned the hard way)

- Leonardo runs about **3–4 jobs at once**. Extra Generate clicks are silently dropped. After queueing several, check that each prompt shows up in the feed, and resubmit the missing ones.
- The feed **lazy-loads**: a tab in the background does not load images (or run animation frames). Bring the tab to the front before reading results.
- Download full resolution by dropping `?w=…` from the `cdn.leonardo.ai/…jpg` URL. File names are cut-off prompts, so match images by their generation id (the folder in the URL).
- Results are JPEG: key with a tolerance (the keyer does), never with an exact colour.

---

## 2. Style bible

**Painted look.** "Clean hand-painted cartoon game art, bold dark outlines, soft cel shading, rich saturated colours." For menu art: "dark fantasy video game menu card illustration, painterly digital art in a rich hand-painted style, dramatic lighting, deep shadows".

**The player (the apprentice).** A young apprentice wizard, side view facing right.
- Messy chestnut-brown hair, bright determined eyes, youthful face.
- Tall pointed deep-blue hat with a gold band and square gold buckle, softly bent tip.
- Deep-blue robe coat with gold trim and a high collar, brown leather belt; below the belt a short skirt flap ending above the knee, slit at the front.
- Long blue sleeves with gold cuffs; bare hands.
- Fitted dark-grey trousers; tall brown leather boots with folded cuffs.
- Under the robe (the base layer): a plain cream linen undershirt tucked into a thin brown cord belt, cream under-sleeves with rolled cuffs, low soft brown leather shoes.
- Concept: `images/melee/source/body2-concept.jpg`.

**Colours.** Cloth blue is recoloured in game with the player's cloth colour (only blue hues, 185°–255°), so painted blue cloth stays blue in the art. Items that should not change colour should not be painted in that blue.

**UI palette** (menus, frames): gold `#d9b95f`, lit gold `#f3dc92`, dark gold `#a8872f`, plates `#07050e` / `#120d22`, ink `#f1ecff`, violet `#6c5ce7` / `#a99cff`. Fonts: Cinzel / Cinzel Decorative, Alegreya Sans.

**Never:** text, labels, numbers, logos or watermarks in the image; emoji anywhere in the game; recreations of existing games; new story beats (the owner writes the story).

---

## 3. The chroma-key rules (every sheet that becomes game parts)

The sheet is keyed by colour and split into its separate painted pieces automatically. Nothing is cut by hand, ever. If a piece is wrong, fix it with another edit pass.

1. Background **flat pure chroma green `#00FF00`**, no gradient, no shadows on it.
2. Every piece **separate and whole**, with **wide gaps**: no two pieces touch. A piece is one connected painting.
3. **Two rows at most**, in the order you list them (the keyer reads top row left → right, then the next row).
4. **Side view facing right**; limbs **straight and vertical**; rounded ends at joints.
5. **Paint the hidden parts too**: the top of the hair under the hat, the top of a thigh under the skirt, a hand's wrist under the cuff. Layers overlap in game.
6. Holes that should be see-through (a hood's face opening) are painted **the same chroma green**.
7. No green in the art itself (it would be keyed out).

Checks after generating: count the pieces, check each is what was asked (the model sometimes swaps parts, for example a "shin" that is a whole leg), check nothing touches.

---

## 3b. Sizes: drawn at true proportions, never stretched

A held item is drawn **uniformly scaled**: its length comes from the item's `len` in `js/combat/item-art.js` (rig units; the character is about 70 units tall) and its width follows from the sprite's own proportions. Nothing is stretched to fit (an attack's reach may scale the whole sprite by at most 12–20%, length and width together). So two things must be right when the art is made: **the shape (height : width)** and the item's **length in the table below**. The absolute pixel size on the sheet does not matter (the keyer scales it), but the proportions do.

| Item | Length (units) | Height : width of the sprite | Notes |
|---|---|---|---|
| Sword | 33 | 4 : 1 | blade and hilt together; guard about a third of the way up from the pommel |
| Dagger | 15 | 4 : 1 | one dagger, not a pair |
| Spear | 72 | 9 : 1 | the longest weapon; slim shaft, leaf head |
| Greatsword | 48 | 4 : 1 | broader than the sword |
| War hammer | 44 | 2.7 : 1 | head about a third as wide as the haft is long |
| Scythe | 50 | 2.3 : 1 | the blade sweeps out to one side |
| Glaive | 50 | 5 : 1 | |
| Staff | 50 | 6.5 : 1 | greatstaffs (Choirwood) are 56 and 3.5 : 1 with a wide head |
| Wand / rod | 18 | 5 : 1 | |
| Gauntlet | 11.5 tall (cuff to knuckles) | 1.8 : 1 | one glove, not a pair |
| Book (tome, grimoire) | 9 tall | 1 : 1 | closed, seen from its cover |
| Orb | 7 across | 1 : 1 | the sphere only, no stand |
| Lantern | 12 tall | 2.2 : 1 | |
| Shield | 17 tall | 1.4 : 1 | seen from the front |

A new item takes the row of its kind. Put its length in `ART` (`len`) and give the sprite the matching **height : width** in the prompt. After keying, `key-sheet.ps1` prints every piece's `height:width`. If one is more than about 15% off the table, repaint it (a fix pass that names the proportion) instead of correcting it in code. `ItemArt.audit()` in the console lists every item's drawn length, width and ratio.

Worn parts (sleeves, legs) are different: they hang between two joints, so their length follows the bone. Paint them at the proportions of the apprentice's part they replace (`fit()` takes the pivots from it).

## 4. Prompt templates

Replace the parts in CAPITALS. Keep the rest word for word: it is what made the current art work.

### 4.1 Concept art (a new character look)

> Character concept art for a 2D side-view fantasy action game. A YOUNG APPRENTICE WIZARD HERO, full body, in strict side profile facing right, calm standing pose, arms hanging slightly away from the body, legs slightly apart, whole figure visible head to toe with space around it. APPEARANCE AND CLOTHES IN DETAIL. Clean hand-painted cartoon game art, bold dark outlines, soft cel shading, rich saturated colours, plain flat light-grey background, no ground shadow, no weapon, no text, no watermark.

1:1 Medium, 2 images.

### 4.2 Body parts sheet (edit of the concept)

Reference: the concept image.

> Edit the reference character into a game asset parts sheet for a rigged 2D cutout puppet. Keep EXACTLY the same character design, colours, outlines and painted style. Show every body part SEPARATED from the others, each one complete and whole, laid out in two neat rows on a flat pure chroma-green background (#00FF00), with wide empty green gaps between parts so no two parts touch or overlap. All parts in side view facing right, limbs drawn straight and vertical. Top row, left to right: 1) the head with its hair and ears and a short neck stub, NO hat, the full top of the hair painted; 2) the hat, alone; 3) the torso from collar to belt with the belt, no arms, no head, no skirt; 4) the skirt flap below the belt, alone, its top edge complete; 5) the upper arm sleeve, shoulder to elbow, vertical; 6) the forearm sleeve with the cuff, elbow to wrist, vertical. Bottom row, left to right: 7) an open bare hand, fingers pointing down; 8) a closed fist; 9) the thigh, hip to knee, vertical; 10) the shin, knee to ankle, vertical; 11) one boot, standing, toe pointing right. Every part fully painted including the edges that are normally hidden under other parts, rounded ends at the joints, clean dark outline around each part, no shadows, no text, no labels, no numbers.

### 4.3 Fix pass (change one part, keep the rest)

Reference: the sheet to fix.

> Edit the reference parts sheet. Keep EXACTLY every part the same, in the same position and size, on the same flat pure chroma-green background (#00FF00), all whole and not touching. Change ONLY THE PART, DESCRIBED BY ITS PLACE ("the dark-grey trouser piece second from the right in the bottom row"). Redraw it as WHAT IT MUST BE, with the details that were wrong spelled out ("a perfectly STRAIGHT lower-leg tube … no knee, no bend, no crease anywhere in the middle"). Same height as it is now, same painted style, outline and shading. No text, no labels.

Name the part by its position, not only its name: the model already got the name wrong once.

### 4.4 The far arm (the arm behind the body)

Reference: the body parts sheet.

> Using the reference parts sheet's character, painted style, outline, colours and part sizes, paint a NEW parts sheet with only the character's FAR arm: the arm on the far side of his body, seen from the side as he faces right, so we see the INNER side of that arm and it sits in the body's shadow. Four separate whole parts on a flat pure chroma-green background (#00FF00), in one row with wide gaps, none touching: 1) the far upper arm sleeve, shoulder to elbow, straight and vertical, a plain rounded top with NO trim and NO shoulder pad (the shoulder is hidden behind the body), shaded a little darker than the near arm; 2) the far forearm sleeve, elbow to wrist, straight and vertical, with its cuff, same darker shading; 3) the far open hand seen from the palm side, thumb toward the viewer, fingers pointing down; 4) the far closed fist seen from the thumb side, fingers curled as if gripping a handle. Same height and width as the near arm parts on the reference. Every part fully painted, rounded ends at the joints, clean dark outline, no shadows on the background, no text, no labels.

Any new body armour needs its far sleeves too (§4.5 lists them).

### 4.5 Worn equipment (a helm, armour, boots …)

Reference: the body parts sheet (`images/melee/source/body2-sheet.jpg`, Leonardo id in §8).

> Using the reference parts sheet's character, painted style, outline and part sizes, paint a NEW sheet of EQUIPMENT parts that fit exactly over that boy's body parts, for a layered 2D paper-doll rig. N separate whole parts on a flat pure chroma-green background (#00FF00), two rows with wide gaps, none touching, all in side view facing right, the same size as the matching body part on the reference. Top row: 1) ITEM NAME: description, which body part it covers ("sized to sit on that head in place of the hat"); … Every part fully painted, clean dark outline, no shadows on the background, no text, no labels.

Slots an item can fill (see `docs/rig-layers.md`), and what each needs:

| Slot | What to paint |
|---|---|
| `hat` | a hat / hood / helm for the head, side view. A hood or open helm: its face opening painted **chroma green**. |
| `head` | only to replace the head itself (e.g. hair that fits under a helm). |
| `torso` | collar to waist, no arms. Must show the shoulder socket circle on the back of the chest like the reference. |
| `skirt` | below the belt, top edge complete. |
| `upperArm`, `foreArm` | near sleeves (vertical tubes; forearm with its cuff). |
| `upperArmB`, `foreArmB` | the far sleeves: inner side, darker, no shoulder cap. **Body armour needs these too.** |
| `hand`, `fist` (+`B`) | gloves (or use the in-hand gauntlet art, §4.7). |
| `thigh`, `shin` | trousers / leg armour. |
| `boot` | one boot, toe right, standing. |
| `cape` | a cape (behind everything, hangs from the neck). |

Body armour = torso + skirt + upperArm + foreArm + upperArmB + foreArmB on one sheet.

### 4.6 Item icons

Reference: an existing icon sheet (`images/items/source/icons-sheet-*.jpg`, ids in §8), so the style matches.

> Game inventory ITEM ICONS for a 2D fantasy action game, painted in exactly the same hand-painted cartoon style, outlines and palette as the reference character sheet. Each item drawn alone, whole, centred in its own cell, angled diagonally where it is long, rich colours, a clean dark outline, on a flat pure chroma-green background (#00FF00), arranged in a grid of 2 rows with wide empty green gaps between items so no two touch. No text, no labels, no frames, no shadows on the background. Items, top row left to right then bottom row: 1) NAME: description; 2) …

Up to 8 per sheet (4 + 4). Pairs (gloves, boots) and sparks are fine: the icon packer merges pieces closer than ~90 px into one icon.

### 4.7 In-hand sprites (what the player holds)

Reference: **the icon sheet that has the item**, so the object in the hand is the icon's object.

> Using EXACTLY the items painted on the reference icon sheet (the very same designs, colours, materials, glows, outlines and hand-painted style), redraw them as IN-HAND sprites for a 2D side-view game character rig. N separate whole items in one row with wide empty gaps, none touching, on a flat pure chroma-green background (#00FF00). Draw every item at its TRUE PROPORTIONS, never stretched or squashed: a sword is about 4 times as tall as it is wide, a dagger 4, a spear 9, a greatsword 4, a war hammer 2.7, a scythe 2.3, a staff 6.5, a wand 5 (use the table in §3b for the item you are drawing), and draw the items at their real relative lengths on the sheet (a spear more than twice a sword, a dagger under half of one). Every long item stands PERFECTLY VERTICAL and straight, not tilted, seen from the side, with its tip or head at the TOP and its handle or grip at the BOTTOM: 1) the ITEM; 2) ONE single … from the pair (only one); … No text, no labels, no shadows on the background.

- Weapons, staffs, wands: vertical, tip at the top.
- Gauntlets: ONE glove, "seen from the side, cuff at the TOP and the closed fist at the BOTTOM".
- Books: "closed and standing upright, seen from its front cover". Lanterns: "hanging upright, ring handle at the TOP". Shields: "standing upright, front face, point at the bottom".

### 4.8 Menu / hub card art

No reference. 1:1 Small, 1 image.

> Dark fantasy video game menu card illustration, painterly digital art in a rich hand-painted style, dramatic lighting, deep shadows, a strong central focal point in the upper two thirds, the lower third darker and calm so text can sit on it, no text, no logo, no watermark, no frame. Scene: NAME, what it is: the setting, the key features, the light colour.

Use the place / boss text already in the game (dungeons.html, raids.html) for the description. Don't invent story.

---

## 5. From generation to game files

### 5.1 Key a parts / in-hand sheet

```powershell
powershell -File tools/rig-keyer/key-sheet.ps1 -Src <sheet.jpg> -Out <images/…/name.png> -Scale <s> -Grids <scratch folder>
```

- Prints each piece's rect `{sx, sy, sw, sh}` in reading order, and writes `grid-<n>.png` views (cell enlarged with a labelled 10 px grid) to read joint pixels.
- Scale used so far: body sheet 0.5, far arm 0.25, under-clothes and armour 0.3, hood 0.2, in-hand sheets 0.25–0.3. Aim for a part about as many pixels as the matching existing part.
- `-MinArea` (default 3000 px at full size) drops sparks and specks.
- `-KeyLo` / `-KeyHi` (default 25 / 70) set the key ramp: how much more green than red/blue a pixel may have and stay opaque / vanish. Art with a **glow painted into it** (a violet blade, a lightning orb) leaves a green haze at the default; key it with `-KeyLo 6 -KeyHi 18`.

### 5.2 Pack icons

```powershell
powershell -NoProfile -Command "Add-Type -AssemblyName System.Drawing; Add-Type -Path 'tools/rig-keyer/Keyer.cs' -ReferencedAssemblies System.Drawing; [Keyer]::Icons(@('sheet1.jpg','sheet2.jpg'), 'images/items/icons.png', 128, 4000, 90)"
```

Every sheet's pieces in order, 8 per row, 128 px cells. A sheet that drew spares (two orbs, a stray robe) can be trimmed by position: add a sixth argument to `Icons(...)`, a list of 0-based piece numbers to keep from the **last** sheet, e.g. `'0,1,2,4,6,7'`. Merge gap 60 works for every sheet so far. **To add icons without reshuffling**, pass all the old sheets first (`images/items/source/icons-sheet-1…4`) and the new one last, then append the new ids to `ART` in `js/items/item-icons.js` in the same order (and bump `ATLAS_ROWS` if a row is added).

### 5.3 Register it

| Asset | File | Register in |
|---|---|---|
| Body parts | `images/melee/body2*.png` | `APPRENTICE` / `BASE` in `js/combat/rig-layers.js` |
| Worn item look | `images/melee/gear/<name>.png` | `ITEM_LOOKS` in `rig-layers.js` + `visual: '<id>'` on the item in `js/items/item-data.js` |
| Icon | `images/items/icons.png` | `ART` list in `js/items/item-icons.js` |
| In-hand sprite | `images/items/held-*.png` | `ART` in `js/combat/item-art.js` (`s` = the sheet letter in `SHEETS`, `kind` long / glove / book / orb / lantern / shield, `grip`, `len`, `pivot`) |
| Menu card | `images/hub/<name>.jpg` | the card's `--art` in `pages/dungeons.html` / `raids.html`; the loading screen's `ART` / `artFor` in `js/core/loading-screen.js` |

Part data: `sx, sy, sw, sh` (from the keyer), `ax, ay` (pivot = the joint it hangs from), `bx, by` (limbs: the far joint), `u` (px per rig unit), anchors `crown`, `sock`, `sockB`, `waist`. **A worn item part can leave out everything except its rect and `mode`**: `fit()` takes the pivots and size from the apprentice's part of the same slot, scaled to the new part. Tune afterwards if needed (and in the Rig Editor).

Then: copy the chosen source JPG to `images/<area>/source/`, bump the `?v=` on every changed script / image path, and look at it in the browser (inventory doll, and a dungeon).

### 5.4 Where things are measured

- Rig units: the skeleton is about 70 units tall (feet at 0, neck at −46). The first body sheet is 16.5 px per unit; head 18, hat 18.5.
- Joint pixels: read from the grid views (`-Grids`). For limbs: the centre of the rounded top (pivot) and the centre of the rounded bottom (far joint).
- Low shoes: their top is below the ankle joint, so give the boot part `shinExt` (units the trouser leg runs on into it). A shirt that must reach the hips: `ys` (vertical stretch).

---

## 6. Recipes that worked (and what went wrong)

| Asset | Passes | Notes |
|---|---|---|
| Player body (`body2.png`) | concept → parts sheet → 2 fix passes | The first sheet drew a whole leg as the "shin"; a fix pass naming only the thigh changed nothing for the shin; a third pass naming the shin **by position** fixed it. |
| Far arm (`body2-far.png`) | 1 pass from the body sheet | "INNER side, in shadow, NO shoulder trim" was the key. |
| Under-clothes (`body2-under.png`) | 1 pass | One of the two results drew trousers instead of far sleeves: check every piece. |
| Armour (`gear/armour1.png`) | 1 pass | One result had an extra piece (10 instead of 9). |
| Emberglass Hood | 2 passes | The first hood covered the face; repainted with the face opening in chroma green so it keys to a hole. |
| Icons (`icons.png`) | 4 sheets of ≤8 | Clean on the first try; pairs merged by the packer. |
| In-hand sprites (`held-a/b/c.png`) | 3 sheets, each from its icon sheet | One result of the named-weapons sheet drew both gloves and a sword on the book: pick the result that follows the list. |
| Riftfang, Stormglass Orb, Counterweight, Borrowed Second, Afterimage Greaves, Grimoire of Reversal | icon sheet (2 results) → in-hand sheet from it → one-boot sheet from the body sheet | One icon result wrote readable text on the book, so the other was used. The first dagger had a green smudge from its painted glow: the other result's dagger and a tighter key ramp fixed it. A sheet of 6 drew 8 pieces (spare orb, spare boots, a robe): picked by position. The boot was keyed as one part and its pivot set 7.3 units above the sole, like the other boots. |
| Faultline, Ring of the Last Cut, Graviton Chain, Eventide Wand, Crown, Wisp Lantern, Cloak, Unbroken Seal, Seismic Fists | 2 icon sheets (5 + 4 items, 2 results each) → 2 in-hand sheets from them (the reference image id comes from "Use as reference") → 1 worn sheet (crown + cloak) from the body sheet | Icons were added to the end of the existing atlas (the old atlas image plus 9 new cells) because an older sheet draws spares that the packer cannot trim. One in-hand result had the greatsword tilted: pieces from two results were combined into one strip. Green glow haze on the wand and lantern: key with `-KeyLo 6 -KeyHi 18`. The crown pivot is near its rim (ay 58), the cloak hangs from its collar (cape slot). |
| Menu cards (`images/hub/`) | 9 single images | 4 of the 9 queued jobs were silently dropped (concurrency); resubmit after checking. |

---

## 7. Checklist for a new item

1. Icon: paint it on an icon sheet (§4.6), pack (§5.2), add to `ART` in `item-icons.js`.
2. Worn item (head / body / feet): equipment sheet from the body sheet (§4.5), key, add to `ITEM_LOOKS`, set `visual` on the item.
3. Hand item: in-hand sprite from its icon sheet (§4.7), key, add to `ART` in `item-art.js`.
4. Bump `?v=`s, test on the inventory doll and in a dungeon (`Q` switches to the main hand).

---

## 8. Reference images

Local copies (upload as references):

| What | File |
|---|---|
| Player concept | `images/melee/source/body2-concept.jpg` |
| Player body parts (the main style / scale reference) | `images/melee/source/body2-sheet.jpg` |
| Far arm | `images/melee/source/body2-far-sheet.jpg` |
| Under-clothes | `images/melee/source/body2-under-sheet.jpg` |
| Armour (hood, Pilgrim's Robe, boots, greaves) | `images/melee/source/armour1-sheet.jpg`, `emberglass-hood-sheet.jpg` |
| Icon sheets 1–4 | `images/items/source/icons-sheet-1-weapons.jpg`, `-2-named.jpg`, `-3-gear.jpg`, `-4-clothes.jpg` |
| In-hand sheets A–C | `images/items/source/held-sheet-a.jpg`, `-b.jpg`, `-c.jpg` |

Leonardo image ids (for the `imageGuidance` URL; they live in the owner's Leonardo account):

| What | Image id |
|---|---|
| Player body parts sheet (final) | `d17a8e55-eaee-473c-a17c-3d89178a1032` |
| Icon sheet 1 (starter weapons) | `688065fb-e4bc-4371-afc6-9b0947f925c7` |
| Icon sheet 2 (whip … grimoire) | `ba72c2f6-82d9-4dc4-ad80-e8f2e4df84c3` |
| Icon sheet 3 (wands, lantern, shield, armour) | `2d28aeee-09ee-4cec-a2b4-4ee0c7edcc7f` |
