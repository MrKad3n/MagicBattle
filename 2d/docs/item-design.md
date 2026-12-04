# Item Design Guide — what items are, what they can do, and the rules for making new ones

Everything needed to design and build a new item that fits the game: the model, the slots and hands, every
stat and what it does, rarity and drop rules, the ability system (hooks, kinds, tiers), weapon specials,
magic items and the technique rule, balance guidance taken from the items that exist, and a step-by-step
checklist with templates.

This describes **what the code does today** (`js/items/*.js`). The approved rework spec it grew from is
`docs/item-rework.md` (history and intent; this guide wins where they differ). Art for items — icons, worn
looks, in-hand sprites — is in `docs/image-generation.md`; how worn looks layer on the player is in
`docs/rig-layers.md`.

Paths are relative to `2d/`.

---

## 1. The model in one page

An owned item is an **instance** of a **definition**, which sits on a **base**:

| Layer | What it is | Where |
|---|---|---|
| Base | what kind of thing it is: slot, grip, family, whether it is magic, loadout size | `Items.defineBase` in `item-data.js` |
| Definition | a named, designed item: name, rarity, fixed stats, abilities, special / active, technique rules, art | `Items.defineItem` in `item-data.js` |
| Instance | one owned copy: `{ uid, itemId, ilvl, rarity, base, affixes, abilities, upgrade, stats, loadout }` | created by `Items.createInstance` / `Items.rollInstance` |

`inst.stats` is the total, rebuilt by `Items.recalc(inst)`: **definition stats + rolled budget (`inst.base`) +
affixes, all × (1 + 0.08 × upgrade level)**, rounded.

| File | Job |
|---|---|
| `js/items/item-core.js` | registry, instances, equip rules, stances, the event bus, technique access, item actives |
| `js/items/item-data.js` | the bases and every item definition |
| `js/items/item-affixes.js` | rarities, affixes, the stat budget, rolling, drops, upgrade / reroll / salvage |
| `js/items/item-abilities.js` | weapon-special list, item actives, passives, uniques, signatures |
| `js/items/item-stats.js` | attributes, diminishing returns, derived numbers, Technique Points |
| `js/items/item-runes.js` | reading a rune spell's traits for item rules (technique, reinforce) |
| `js/items/item-icons.js` | the painted icon of each item (and fallback line glyphs) |
| `js/items/item-migrate.js` | save migration; grants the starter weapons and starter clothes once |
| `js/combat/weapon-arts.js` | the *action* of each weapon special (what it does in the world) |
| `js/combat/rig-layers.js`, `item-art.js` | how a worn item and a held item look on the player |

---

## 2. Slots, hands and stances

Eight slots. A definition's base decides which slot it fits (`SLOT_FOR_KIND` in `item-core.js`).

| Slot key | Base slot | Holds |
|---|---|---|
| `main` | `hand` | any hand item |
| `off` | `hand` | any hand item (kept empty while `main` holds a two-handed item) |
| `head` | `head` | hats, hoods, helms, crowns |
| `body` | `body` | robes, armour, cloaks |
| `feet` | `feet` | boots, greaves |
| `trinket1`, `trinket2` | `trinket` | rings, charms, amulets |
| `artifact` | `artifact` | relics and mythics |

**Grips** (`grip` on the base or definition):

| Grip | Meaning |
|---|---|
| `one` | main or off hand |
| `two` | fills both hands; sits in `main`, `off` must be empty |
| `pair` | two of one family act as one weapon (gauntlets, twin daggers); one stance |
| `offhandOnly` | `off` only (shield, lantern, tome) |
| `mainOnly` | `main` only |

Equipping a one-handed item while a two-handed one is in `main` sends the two-hander back to the bag. Equipping
a two-hander empties `off` into the bag. A **unique**-tagged trinket cannot be worn twice.

**Stances** (exactly one is active): `main`, `off`, or `innate` (empty hands: the player's own five spells,
cast with bare hands).

| Key | Action |
|---|---|
| Q | swap `main` ↔ `off` (skips an empty or merged hand) |
| F | toggle `innate` ↔ the last hand stance |
| 1–5 | pick a spell in the active loadout |
| Click | cast the selected spell (magic stance) or attack (melee stance) |
| E | the active item's **active** (magic item, lantern; a shield only when the main hand has none) or the weapon's **special** (melee item); hold-type actives (the shield's block) also fire `onRelease` |
| Shift | dash |

Switching takes 15 frames (0.25 s).

**Shields are the exception.** A shield (base `shield`, offhand) is held beside the main-hand item at all times, in every stance, unless a two-handed item fills both hands. It has no stance (Q skips it), its abilities always act, and it is drawn in the far hand. **Hold right click to block with it** (`melee-duel.js`, `MM.shield()`), even with no weapon in hand: the share of damage taken is the item's `block` (default 0.35; Bastion 0.3, Counterweight 0.4), blocks cost 30% less stamina, and the shove of the blow is damped to 8%. A shield's **E** active works only when the main-hand item has no ability of its own (a weapon always has its special, a magic item may have an active), see `useHandActive` in `dungeon.html`. The hold-E blocks of the Bastion Shield and Counterweight do not stack with the right-click block.

**Acting rule — important for design.** An ability on a **hand** item only acts while that hand is the active
stance. Abilities (and stats counted as "secondary") on `head`, `body`, `feet`, `trinket1/2` and `artifact` items
**always** act. So: a passive that should always work belongs on armour / trinkets / the artifact; an effect
that belongs to a weapon or a held item goes on the hand item.

**Loadouts.** Only magic items have one (`loadoutSize`, stored on the instance as `inst.loadout`); melee weapons
have none. The innate loadout is always five spells and always uses all of the player's own techniques.

---

## 3. What kinds of item exist

| Kind | Base(s) | Slot · grip | Gives / does | What it should *not* do |
|---|---|---|---|---|
| **Melee weapon** | `melee:<family>` (11 families: sword, daggers, spear, greatsword, gauntlets, hammer, scythe, glaive, whip, chain, staff) | hand · family grip | the family's moveset; **its own special on E**; weapon damage and Strength | share a special with another weapon item; have a loadout |
| **Magic item** | `staff`, `greatstaff`, `wand`, `orb`, `tome`, `lantern` | hand | a loadout of 1–5 spells; its own technique list; optionally an **active** (E) and passives | allow every technique without writing `'all'` |
| **Shield / lantern / tome** (off-hand) | `shield`, `lantern`, `tome` | hand · `offhandOnly` | defence, a held active, or a loadout | be useful only while another item is in `main` (they work in their own stance too) |
| **Head** | `hat`, `hood`, `helm`, `crown` | head | attributes, passives, often a spell-size or technique effect; shows on the player | |
| **Body** | `robe`, `armor`, `cloak` | body | the biggest defensive / vitality budget; shows on the player | |
| **Feet** | `boots`, `greaves` | feet | mobility (Agility, dash and jump effects); shows on the player | |
| **Trinket** | `ring`, `charm`, `amulet` | trinket × 2 | small, always-on effects | stack two copies if `unique` |
| **Artifact** | `relic` | artifact | one big effect (a "save you" or a build-defining rule) | |
| **Clothes** (starter) | `hat`, `robe`, `boots` | head / body / feet | nothing (stats `{}`); visual only | drop (`droppable: false`) |

Mythic and signature items are boss-tier: fixed, not salvageable (§6).

---

## 4. Stats

### 4.1 Attributes

Six attributes. The player starts with Power 10, Control 5, Strength 0, Vitality 5, Agility 5, Spirit 5 and gets
**3 points per level**. **Gear adds on top.** Each attribute has diminishing returns: full value to 60,
×0.6 from 60 to 100, ×0.35 above 100 (`ItemStats.effective`).

| Attribute | Drives |
|---|---|
| `power` | Max Output, rune damage `× (1 + 0.08P) / 1.8` |
| `control` | rune capacity `10 + 3 × Control`, zone radius |
| `strength` | melee damage `× (1 + 0.04 × Str)`, weapon-special tiers at 10 / 25 / 50 / 100 |
| `vitality` | max health `(500 + 15 × Vit + 12 × Defence) × 1.5` |
| `agility` | move speed +0.4% each (cap +30%), attack speed +0.5% each (cap +40%), dash |
| `spirit` | max mana, mana regen `100 + 4 × Spirit + gear`, shorter item-active cooldowns (0.5% each, cap 35%) |

### 4.2 Secondary stats (only gear and affixes give these)

Stat keys an item or affix may carry (the `stat` of an affix, the keys of `stats`):

| Key | Effect today |
|---|---|
| `strength`, `power`, `control`, `vitality`, `agility`, `spirit` | attributes (above) |
| `magicDefence` | Defence (base 8) |
| `manaRegen` | added to mana regen |
| `weaponDamage` | +% to melee damage (acting items only) |
| `crit` | % chance for a hit to crit: ×1.5 damage |
| `critDamage` | +% on top of the 1.5× crit |
| `lifesteal` | % of damage dealt returned as health |
| `cooldownReduction` | % off special cooldowns, capped at 40% |
| `attackSpeed` | +% attack speed from gear, capped at +40% (stacks with Agility's own cap) |
| `ward`, `summonPower`, `summonCap`, `loadoutSlots` | **carried through but not used yet** (reserved; the summon framework and loadout slots are later work). Do not put them on an item until they do something. |

Unknown keys are summed and ignored, so a typo silently gives nothing: check the key against this table.

---

## 5. Rarity, level and where items come from

| Rarity | Colour | Stat × | Affixes | Drop weight | Notes |
|---|---|---|---|---|---|
| common | `#cfd6e0` | 1.00 | 0–1 | 52 | |
| uncommon | `#5fd16b` | 1.15 | 1–2 | 30 | |
| rare | `#4aa3ff` | 1.30 | 2–3 | 13 | 30% chance of a **unique** ability (non-named items) |
| epic | `#b36bff` | 1.50 | 3–4 | 4 | always one **unique** ability (non-named items) |
| legendary | `#ffb02e` | 1.75 | 4 | 1 | always one **signature** ability (non-named items) |
| mythic | `#ff5d8f` | 2.00 | 0 | 0 (boss-only, fixed) | cannot be salvaged; designed by hand |

**Item level (`ilvl`).** Comes from where it drops: the enemy's level, or the player's level for chests.
It raises the budget and the affix values (below).

**Budget** (`budget()` in `item-affixes.js`), what an item rolls before affixes, `L = ilvl − 1`, `m` = the rarity
multiplier:
- Melee weapon: `weaponDamage = round(0.8 × L × m)` and `strength = round(0.25 × L × m)`.
- Everything else gets one main attribute of `round((2 + 0.4 × L) × m)`: head → Control, body → Vitality, feet →
  Agility, trinket → Spirit, artifact → Power, other hand items → Power.

**Affix value** = random in the affix's range × `(1 + 0.05 × (ilvl − 1))`, rounded, minimum 1.

**Named items vs family weapons.** The 11 starter weapon items (`starter_<family>`, common, `droppable`) drop
at any rarity with rolled affixes and abilities. **Named** items (tagged `named`) are designed: fixed stats and
abilities, and they roll at **their own rarity**. A drop is a named item one time in four (more with elites and
bosses), otherwise a family weapon. Named items never get a random unique or signature ability: they carry their
own.

**Drops.** `Items.rollDrop({ ilvl, better, boss })`. `better` (elites, rare chests) lifts higher rarities ×1.8
and `boss` ×3 (and a boss drop is at least rare). Only definitions with `droppable: true` can drop. Starter
clothes are not droppable.

**Upgrade, reroll, salvage** (`item-affixes.js`):
- **Upgrade** to +10; each level adds 8% to every number on the item. Cost: gold `60 × (level + 1) × rarity cost`
  and Arcane Dust `2 + level`; +1 Shadow Essence from +3, +1 Dragon Scale from +6, +1 Starlight Dew from +9.
- **Reroll one affix:** gold `150 × rarity cost` + 1 Void Shard.
- **Salvage** returns ingredients by rarity (plus Arcane Dust `2 × upgrade`); mythics refuse.
- Rarity cost: common 1, uncommon 1.5, rare 2, epic 3, legendary 4, mythic 5.

---

## 6. Affixes (the rolled lines)

Defined in `item-affixes.js` with `A(id, label, stat, [min, max], slots, tags, weight)`. A line only rolls on an
item whose slot is in `slots` and which has all of `tags` (the `melee` tag marks melee weapons).

| Affix | Line | Range | Slots | Needs tag |
|---|---|---|---|---|
| of_might | +N Strength | 2–5 | any | |
| of_power | +N Power | 2–5 | any | |
| of_focus | +N Control | 1–4 | any | |
| of_vigour | +N Vitality | 2–5 | any | |
| of_swiftness | +N Agility | 2–5 | any | |
| of_spirit | +N Spirit | 2–5 | any | |
| keen | +N% weapon damage | 4–10 | hand | melee |
| precise | +N% crit chance | 2–5 | hand, trinket, head | |
| brutal | +N% crit damage | 10–25 | hand, trinket | |
| thirsting | +N% lifesteal | 1–3 | hand, trinket | |
| tempered | −N% special cooldown | 3–8 | hand, head, trinket, artifact | |
| quick | +N% attack speed | 3–8 | hand, feet, trinket | |
| warding | +N Defence | 2–6 | head, body, feet, hand | |
| flowing | +N mana regen | 5–15 | body, trinket, artifact | |

To add one: one `A(...)` line. Keep `label` with `{v}` where the number goes, and use a stat key from §4.2.

---

## 7. Abilities

An ability is `Items.defineAbility({ id, kind, tier, name, desc, params, hooks })`. An item lists abilities by
id in `abilities: [...]` (named items), or has them rolled onto the instance.

### 7.1 Kinds and tiers

| `kind` | Meaning |
|---|---|
| `passive` | always on while its item is acting (a number changed, a rule bent) |
| `proc` | triggers on an event (every 5th spell, a lethal hit, a kill) |
| `active` | the E button. A weapon special (in `SPECIALS`) or an item active (`active: '<id>'` on the definition) |

| `tier` | Used for |
|---|---|
| `special` | weapon specials (E) |
| `unique` | rolls on rare (30%) and epic (always) non-named items |
| `signature` | one on every legendary non-named item |
| (none) | belongs to a named item only |

### 7.2 Hooks that exist today

Hooks are called by the bus (`Items.emit`) for every ability on every **acting** item (§2). `ctx` is an object the
game passes; some hooks return a number.

| Hook | Called when | `ctx` / return |
|---|---|---|
| `onActivate(ctx, inst)` | E pressed on an item with this active | `ctx: { player, spirit, maxHealth, facing }`. Return `false` for "not used": no cooldown starts. |
| `onRelease(ctx, inst)` | E released | hold-type actives (block) |
| `tick(ctx, inst)` | every frame | `ctx: { player, hpPct, mana, frame }` |
| `onCast(ev)` | a spell is cast | `{ spell, slot, cost, x, y, facing, frame }` |
| `projMods(ctx, inst)` | as a rune spell is built | change `ctx.size` (×), `ctx.copies` (extra pieces), `ctx.duplicate` (a free echo at that size), `ctx.speed` (x, below 1 slows a spell), `ctx.power` (x damage; Eventide Wand), `ctx.echoDamage` (the echo's share of the spell's damage, default 1; Reversal sets 0.4), `ctx.spell` to read the spell. Echoes are cast straight into the world, so they never pass through `projMods` again and can not echo |
| `onSpellHit(ev)` / `onMeleeHit(ev)` | the player damages something | `{ en, damage, spell }` |
| `modifyDamage(ctx, inst)` | damage dealt | return a multiplier; `ctx: { en, spell (null for melee), hpPct, manaPct }` |
| `modifyIncoming(ctx, inst)` | damage taken | return a multiplier (the shield returns 0.3 when blocking a frontal hit) |
| `modifyManaRegen(ctx, inst)` | mana regen | return a multiplier |
| `onDamaged(ev)` | the player is hurt | |
| `onLethal(ctx, inst)` | a hit would kill | set `ctx.saved = true` to leave the player at 1 HP |
| `onKill({ en })` | an enemy dies | |
| `onStatusApplied`, `onHealed` | a status is applied / the player is healed | |
| `onDoubleJump(ctx)` | an air jump is used | only with a double-jump item |

**Hooks listed in the old spec that are *not* wired:** `onEquip`, `onUnequip`, `onStance`, `onDodge`, `onParry`,
`draw`, `modifyStats`. A new hook needs a call site (`Items.emit('name', ctx)`) in `pages/dungeon.html` or the
combat code; without it the ability never runs.

### 7.3 What an ability may ask of the game (`Items.host`)

`pages/dungeon.html` fills `Items.host` with: `heal(amount)`, `say(text, colour)`, `enemies()`, `perfectBlock()`,
`frontal()`, `slowTime(frames)`, `burstBelow()`. An ability must check that a host function exists before calling
it (the 3D preview and the inventory do not provide them all). Abilities can also cast real spells through the
magic engine so their effects follow its physics.

Per-item runtime counters live in the module's `rt(inst)` map and are never saved.

### 7.4 Rules for abilities

1. **One clear sentence.** `desc` states the exact numbers and conditions; the numbers in `desc` and in the code must match.
2. **Numbers, not mush:** "Thermal spells are 10% larger", never "slightly boosts fire".
3. **Pick the right holder** (§2): always-on effects on armour / trinkets / artifact; weapon and held-item effects on hand items.
4. **No text-art:** no emoji in `say()` messages or anywhere in the UI.
5. **Fail soft.** A throwing hook is caught and logged, but a hook that depends on a missing host function must simply do nothing.
6. **A cooldown costs a decision.** Strong actives: 6–14 s before Strength and Spirit reductions. A planted-marker active (the lantern) starts its cooldown only when it pays off.
7. **PvP.** Damage goes through the shared melee and spell paths, so the PvP 30% cap, boss weak points and Break still apply. Do not bypass them.

---

## 8. Weapon specials (E on a melee weapon)

- **Every weapon item has its own special; no two weapon items share one.** The family only sets the moveset.
- A special is an ability of kind `active`, listed in `SPECIALS` in `item-abilities.js`
  `[id, name, family, cooldownSeconds, description]`. Its *action* is a module in `js/combat/weapon-arts.js`
  keyed by id, which must deal damage through the shared melee path (`MeleeMode.emit`, the `hit()` helper).
- **Strength tiers 10 / 25 / 50 / 100** strengthen each special (the description lists the four stages; the last
  is the named capstone). Write all four for a new special.
- Reduced by `cooldownReduction` (cap 40%).

Existing specials (cooldown in seconds):

| Special | Family | CD | Idea |
|---|---|---|---|
| Arc of Dawn | sword | 8 | a crescent of light flies out → fan of three → cuts explode → WORLDSPLITTER |
| Thousand Cuts | daggers | 6 | cuts mark; marks burst → phantoms → PHANTOM MASSACRE |
| Skypiercer | spear | 4 | on landing, a lance → shockwave → raining lances → HEAVEN LANCE |
| Earthsunder | greatsword | 12 | fissures (stronger with charge) → pillars → TITAN'S VERDICT |
| Meteor Grip | gauntlets | 8 | slam shockwaves → marching quakes → STARFALL |
| Quake | hammer | 14 | stunning ring → aftershocks → CATACLYSM |
| Reaper's Harvest | scythe | 8 | pull in and reap (heals) → twice → SOUL HARVEST |
| Cyclone | glaive | 10 | a drifting whirlwind that pulls → two → TEMPEST |
| Lightning Lash | whip | 6 | lightning jumps foe to foe → STORM LASH |
| Chain Prison | chain | 6 | chains bind and burn → INFERNAL CHAINS |
| Pillar Strike | staff | 4 | shockwave + bolt-eating barrier → pillar → AXIS MUNDI |
| Lightstep | sword | 6 | dash through foes, leave a light anchor; B warps back |
| Ember Rend | sword | 7 | three burning cuts hang, burst after 0.6 s |
| Meteor Leap | gauntlets | 9 | leap to the cursor, land as a meteor |
| Riftstep | daggers | 7 | dash a short way, leaving a rift that bursts after 0.6 s → wider → a second rift where you land → RIFTFALL |
| Faultline | greatsword | 10 | heavy hits store fracture (20% each); E releases a ground wave scaled by it → a wave behind you → pillars and a follow-up → WORLDSEAM |
| Collapse | chain | 9 | mark a spot at the cursor; after 0.7 s pull foes in and burst → wider → stun → second pull → EVENT HORIZON |
| Aftershock | gauntlets | 8 | a slam shockwave, then a weaker one 0.5 s later → wider → a third → marching quakes → GROUNDBREAKER |

---

## 9. Magic items and the technique rule

A magic item decides which **techniques** its loadout may use. **If it does not explicitly allow all of them, the
player cannot use the ones it does not list, even with points in them.**

| `techniques` on the definition | The item's loadout can use |
|---|---|
| `'all'` (must be written; rare, legendary-level) | every technique the player has points in |
| a list, e.g. `['thermal']` | only those: the player's points plus the points the item grants |
| missing or `[]` | raw energy only |

- `grants: { techniquePoints: { light: 1 } }`: points the item adds, **only to a technique it allows, only inside
  its own loadout**. Grants are rare: epic and above, usually +1, mythic up to +2. An item without a loadout never
  grants points.
- `Items.effectiveProfile(mp, inst, tp)` builds the profile for a cast; `Items.blockedReason`, `Items.techniquesText`
  feed the UI. Enforced twice: in the Rune Forge (a blocked technique cannot be saved into that loadout) and at
  cast time.
- Infinity, Construction, Anti-Magic and Transmutation count as techniques.
- **Technique Points:** 4 base, +1 at level 10, 25 and 50 (7 from levels), computed from level. Items add more
  only through `grants`.
- A magic item's passives (`projMods`) act only while it is the active stance, like any hand item.

Loadout sizes in use: wand 2, staff / greatstaff 3, tome 4, orb 2, lantern 1.

---

## 10. Item definition reference

```js
I.defineItem({
  id: 'cinder_rod',            // unique, snake_case; the key everything else uses (icon, visual, held art)
  base: 'wand',                // a defined base: decides slot, grip, magic, loadout size
  name: 'Cinder Rod',
  rarity: 'rare',              // common | uncommon | rare | epic | legendary | mythic
  grip: 'one',                 // only to override the base
  family: 'staff',             // melee weapons: which MELEE_WEAPONS moveset
  stats: { power: 6 },         // fixed stats (§4); scaled only by upgrade level
  abilities: ['ember_hood'],   // passives / procs, by id
  special: 'ember_rend',       // melee weapons: the E special (an ability of kind 'active')
  active: 'kindle',            // magic items, shields, lanterns: the E active
  loadoutSize: 2,              // magic items (usually from the base)
  techniques: ['thermal'],     // 'all' | list | missing  (§9)
  grants: { techniquePoints: { thermal: 2 } },
  tags: ['unique'],            // 'named' is added automatically by N(); 'melee' marks melee weapons;
                               // 'unique' = cannot wear two; 'mythic', 'special', 'starter', 'clothes'
  droppable: true,             // can drop from enemies and chests
  visual: 'emberglass_hood',   // head / body / feet: the worn look on the player (rig-layers.js)
  desc: 'Thermal only (+2 Thermal). E: Kindle — your next spell is 50% larger.'
});
```

`desc` is shown in the item's tooltip and inspect card. Write it as the stats' plain-language summary: what the
item allows, then **E:** what its active does. The `N({...})` helper in `item-data.js` defines a named item
(`droppable: true`, tag `named`).

`icon` on a definition is a legacy fallback; the picture in the UI comes from `item-icons.js` (§12).

---

## 11. Balance guidance

These are not enforced; they are what the existing items do, so a new item feels like part of the set.

**Fixed stat totals of the existing named items**

| Item | Rarity | Fixed stats | Ability weight |
|---|---|---|---|
| Pilgrim's Robe | common | +8 Vit, +4 Spirit | none |
| Stridewind Boots | uncommon | +12 Agility | small mobility rule |
| Splinterwand | uncommon | +4 Power | changes how every spell fires |
| Cinder Rod | rare | +6 Power (+2 Thermal grant) | active, 8 s |
| Emberglass Hood | rare | +6 Power, +4 Control | +10% size for one technique |
| Bastion Shield | rare | +8 Vit, +6 Defence | held block, 0 s |
| Skyhook Greaves | rare | +4 Agility | double jump |
| Lantern of Recall | rare | +5 Spirit | active, 2 s |
| Choirwood Staff | epic | +6 Power, +6 Spirit (+1 Light) | active (stub) |
| Grimoire of Echoes | legendary | +8 Control, +6 Spirit | every 5th spell echoes |
| Hourglass Heart | legendary | none | once-per-90-s lethal save |
| Lightstep Blade | mythic | 25 Power, 12 Control, 8 Spirit, 10 Strength | special + rune boost |
| Riftfang | rare | +5 Str, +4 Agi | every 6th hit makes a rift; special leaves a delayed rift |
| The Counterweight | rare | +6 Vit, +4 Defence | held block; a block shortens the special cooldown |
| Stormglass Orb | rare | +5 Power | lightning spells larger; active adds a smaller projectile |
| The Borrowed Second | epic | +5 Vit | slows time briefly under 25% health, once per 30 s |
| Afterimage Greaves | epic | +8 Agi, +3 Str | a dash empowers the next melee hit |
| Grimoire of Reversal | legendary | +6 Control | every 5th spell echoes at 40% damage |
| Faultline | legendary | +8 Str, +4 Vit | heavy hits store fracture; E releases it as a ground wave |
| Ring of the Last Cut | epic | +6 Str, +4 Agi | +15% melee damage to foes below 20% health |
| Graviton Chain | legendary | +6 Str, +4 Control | E marks a spot; it pulls foes in after 0.7 s |
| Eventide Wand | epic | +7 Power, +4 Control | Spatial spells pull foes toward the impact; E: slower spell, +35% damage |
| Crown of Convergence | legendary | +6 Control, +4 Spirit | +1 technique point to one technique the held magic item permits (`convergence`, read in `Items.effectiveProfile`) |
| Wisp Lantern | rare | +4 Spirit, +3 Control | E plants a wisp; it pulls foes in after 0.8 s; cooldown starts when the pull ends |
| Cloak of the Unseen | epic | +7 Agi, +4 Vit | taking damage: +20% move speed 1.5 s, 10 s cooldown |
| The Unbroken Seal | legendary | +6 Vit | once per 60 s, a hit leaving you under 15% health heals 8% |
| Seismic Fists | rare | +7 Str, +3 Vit | E slams, then a second weaker shockwave follows |

Rules of thumb from that table:
- **Stats shrink as the ability grows.** A legendary's effect is its identity; its stats are small or zero.
- Common/uncommon gear: attributes only, or one tiny rule. Rare: ~10 attribute points plus a rule. Epic: ~12 plus an active.
  Legendary: ~14 or fewer, or none, with a signature rule. Mythic is the exception and is hand-tuned.
- A named drop at rarity R should beat a random same-rarity roll only through its **ability**, not by raw stats.
- A passive that multiplies damage stays within ×1.1–×1.6 and is conditional (low health, full health, every Nth hit).
  Sustain (lifesteal, heals) stays at a few percent.
- Cooldown reduction is capped at 40% and attack speed at +40%: don't stack extra sources to defeat the caps.
- Ask: does this make a **choice**? Two items that are always best together, or one that is always best, are a design bug.

---

## 12. How an item shows up

| Needs | Where | Doc |
|---|---|---|
| A painted icon (bag, doll slot, inspect card) | add a row to `ART` in `js/items/item-icons.js` (and paint it on an icon sheet) | `docs/image-generation.md` §4.6, §5.2 |
| A worn look (head / body / feet) | `visual: '<id>'` on the definition and a look in `ITEM_LOOKS` in `js/combat/rig-layers.js` | `docs/rig-layers.md`, `image-generation.md` §4.5 |
| A held sprite (a hand item) | a row in `ART` in `js/combat/item-art.js` | `image-generation.md` §4.7 |
| A name and a `desc` | the definition | §10 |

**Size.** A held weapon is drawn uniformly scaled from its `len` (rig units) in `js/combat/item-art.js`; never stretched. Use the size table in `docs/image-generation.md` §3b for a new item's `len` and shape.

**The sprite in the hand must be the same object as the icon.** Always paint the held sprite from the item's icon
sheet. Whip and chain are drawn by their own animation code and use their icon only in menus.

---

## 13. Rules (the short list)

1. **Original content only.** No recreations of other games' items, names or art.
2. **Do not invent story.** Item flavour is mechanical; no lore beats or named characters without the owner.
3. **No emoji**, in `desc`, ability messages, names or UI. Line icons and painted art only.
4. **Every weapon item has its own special**; every named item has its own ability (or a deliberate "stats only" role like the Pilgrim's Robe).
5. **Techniques are opt-in.** Never leave `techniques` unset by accident: unset means raw energy only. `'all'` must be written and is legendary-level.
6. **Acting rule.** Hand-item abilities act only in their stance; everything else always acts (§2).
7. **Mythics** are boss-only, never salvaged, never rolled; one-off hand design.
8. **Unique trinkets** carry the `unique` tag.
9. **Use only stat keys from §4.2** that do something today.
10. **Saves.** Item instances live in `localStorage.magicBattle_playerData` (`equipment`, `inventory`) and the cloud save. Never rename an item id that players may own; to retire an item, add its id to `RETIRED` in `item-migrate.js` so it is removed cleanly.
11. **Script caching.** Bump `?v=` on every changed script in `pages/dungeon.html`, `pages/inventory.html` (and `index.html` / `3d/index.html` where the item files load).
12. **Commits** only when the owner asks; the version badge is updated with each commit.

---

## 14. Adding an item — checklist

1. **Design** it on paper: slot, grip, what choice it creates, the one-sentence ability, its rarity, and a stat line
   that follows §11. Compare against two existing items.
2. **Base:** reuse one (§3). A new base is a `defineBase` line (`id, slot, grip, family?, magic?, loadoutSize?`).
3. **Ability / special / active:** define it in `item-abilities.js` (weapon specials: add to `SPECIALS` and write the
   action in `weapon-arts.js`). If it needs a new event or host function, add the call site and a guarded `Items.host` function.
4. **Definition:** add it in `item-data.js` with `N({...})` for a named item, `desc` last.
5. **Affix?** Only if it is a new kind of rolled line.
6. **Art:** icon → held sprite (or worn look) per §12. Test the three together.
7. **Drops:** named items with `droppable: true` join the drop pool at their rarity. Boss-only items: leave `droppable` false and grant them from the boss.
8. **Bump `?v=`s**, then test (§15).
9. **Docs:** add a row to the tables in §3 / §11 if the item sets a precedent.

Templates (copy and change):

```js
// a melee weapon with its own special
N({ id: 'ashfang_sword', base: 'melee:sword', family: 'sword', name: 'Ashfang Sword', rarity: 'rare', grip: 'one',
    special: 'ember_rend', stats: { strength: 6 }, tags: ['melee'],
    desc: 'A blade with a smouldering edge. E: Ember Rend.' });

// a magic item with a technique list and an active
N({ id: 'cinder_rod', base: 'wand', name: 'Cinder Rod', rarity: 'rare', grip: 'one', loadoutSize: 2,
    techniques: ['thermal'], grants: { techniquePoints: { thermal: 2 } }, active: 'kindle', stats: { power: 6 },
    desc: 'Thermal only (+2 Thermal). E: Kindle — your next spell is 50% larger.' });

// armour with a passive and a worn look
N({ id: 'emberglass_hood', base: 'hood', name: 'Emberglass Hood', rarity: 'rare', visual: 'emberglass_hood',
    abilities: ['ember_hood'], stats: { power: 6, control: 4 }, desc: 'Thermal spells are 10% larger.' });

// a passive ability that scales a spell
I.defineAbility({ id: 'ember_hood', kind: 'passive', name: 'Emberglass', desc: 'Thermal spells are 10% larger.',
  hooks: { projMods: (ctx) => { const R = global.ItemRunes;
    if (R && R.isRuneSpell(ctx.spell) && R.runeTraits(ctx.spell).techs.thermal) ctx.size *= 1.1; } } });
```

---

## 15. Testing an item

- **Inventory → Test All** (the button on the inventory page) fills the bag with every starter weapon, the Lightstep
  Blade, one rolled weapon at each rarity (item level 20), one of every named item, ingredients and 5000 gold.
  It **replaces your bag and gear**, so use it in a throwaway save (it does not return the starter clothes).
- Console: `Items.createInstance('id')`, `Items.rollInstance('id', { ilvl: 20, rarity: 'epic' })`,
  `Items.equip(equipment, inst, 'main')`, `Items.equippedInstances(equipment)`, `ItemStats.forState(state)`.
- In a dungeon, `Q` switches to the main hand, `F` back to the innate hands, `E` uses the active or special.
- Check: the stat sheet (inventory right column) changes as expected; the bag tooltip text matches the code; the
  held sprite matches the icon; no console errors; a save and reload keeps the item.

---

## 16. Known gaps (do not rely on these yet)

- Summons (`summonPower`, `summonCap`, the Choirwood Staff's Call): stubbed ("The choir is silent").
- `ward` and `loadoutSlots` stats are not read by the game.
- Gems and sockets were removed with the old gear; no replacement yet.
- **Binding is not a technique.** The Grimoire of Reversal lists `binding` as written in its design, but the engine has no such technique (the ids are thermal, spatial, antimagic, infinity, gravity, kinetic, light, construction), so today it only unlocks Spatial. There is also no lightning technique: Stormglass Orb reads "lightning" as Kinetic and Light.
- The planned item-granted Technique Points ban in the PvP colosseum is undecided (`docs/item-rework.md` §13).
- Whip and chain have no in-hand item art (their own animation draws them).
- Deferred named items: Crown of Many Hands, Warden's Mantle, Ring of the Pact, Gravewhistle, Heart of the Choir (need summons).
