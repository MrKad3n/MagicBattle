# Item, Slot & Stat Rework — build spec

Approved by the owner on 1 Dec 2026. This file is the source of truth for the rework; the design doc it came from
lives on claude.ai ("Magic Battle — Item, Slot & Stat Rework (Design)"). Paths are relative to `2d/` unless they
start with `3d/`. Follow the repo rules in `CLAUDE.md` (bump `?v=` on every changed script tag, commit only when
asked, version badge on commit).

**Scope of this round:** phases 1–3 below. **Not this round:** the summon framework (phase 4). The Choirwood Staff
item IS built, with its summon stubbed.

---

## 1. What exists today (read before changing anything)

| Part | Where | Notes |
| --- | --- | --- |
| Hotbar | `STATE.spells` (10 slots) in `pages/inventory.html`; `js/core/slot-chooser.js` | A slot holds a rune spell (`kind:'magic'`), a weapon (`{kind:'weapon', weaponId, engraved?}`) or a magical item (`weaponId:'magic'`, per run). `MagicEngine.sanitizeSlots` cleans them. |
| Gear data | `js/core/gear-data.js` (`GEAR_DATA`: ITEMS, VARIANTS, CORRUPTIONS, NIGHTMARE_CORRUPTIONS, GEMS, loot tables) | 49 dungeon items + 3 mythics (`lightstep_blade`, `void_nullification`, `chrono_shard`). |
| Gear runtime | `js/core/gear-system.js` (`GearSystem`, `GearRuntime`) | Slots hard-coded `['staff','robe','relic1','relic2']` in `equipSlotsFor` / `equippedInstances`. Effects are `if` branches per effect `type` in `onCast`, `getDamageMult`, `onDamagingHit`, `tick`, … `RUNE_ITEM_BOOSTS` holds the Lightstep boost (+35% Kinetic / weapon Reinforcement). |
| Player state | `inventory.html`: `defaultPlayerState`, `loadState`, `migrateGearState`, `migrateToRuneMagic`, `computeStats` (~line 1431), `renderStats`, `MAGE_RANKS`, `MAGE_CLASSES` | `baseStats` fixed `{magicPower:10, magicControl:5, manaRegen:100, magicDefence:8}` + `strength`; `equipment {staff, robe, relic1, relic2}`. |
| Stats → magic | `js/magic/magic-engine.js`: `maxManaFromStats`, `deriveProfile`, `defaultMagicProfile` (`techniquePoints: 4`) | Max Output `(60 + 6P + 0.15P²)·1.15`, rune capacity `10 + 3·Control`, `zoneRadiusLimit(control)`. |
| Level | `js/core/player-level.js` (`PlayerLevel.levelOf(xp)`, `hpMul`, `dmgMul`) | |
| Melee | `js/combat/melee-weapons.js` (`MELEE_WEAPONS.order`: sword, daggers, spear, greatsword, gauntlets, hammer, scythe, glaive, whip, chain, staff), `melee-combat.js` (`MeleeMode`), `weapon-arts.js` (Arts on the special, Strength tiers 10/25/50/100 via `powerNow()`), `player-rig.js` | The special is on **R** today; engraved rune specials cast on `attackSwing` of `special`. |
| Game page | `pages/dungeon.html` (huge) | Grep for: `GearRuntime.`, `computeStats`, `castMagicSpell`, `magicProfileForGame`, `runeCasterMult`, `runePowerMult`, `generalDefenceMult`, `strMul`, `gearSpd`, the `R` special key handler, slot selection keys 1–0, `magicStoreItem`, `respawnPlayer`. |
| 3D | `3d/index.html` loads the 2D magic engine, forge, `melee-weapons.js`, cloud save; `3d/js/weapons.js`, `3d/js/main.js` | Must keep working; stance keys come to 3D in phase 2/3. |
| Save | `localStorage.magicBattle_playerData`, `js/core/cloud-save.js` | |

---

## 2. Slots, hands and stances

Eight equipment slots:

| Slot key | Holds |
| --- | --- |
| `main` | any hand item |
| `off` | any hand item (empty while `main` holds a `two` item) |
| `head` | helmets, hoods, crowns |
| `body` | robes, armour, cloaks |
| `feet` | boots, greaves |
| `trinket1`, `trinket2` | rings, charms, amulets (no two copies of a `unique` trinket) |
| `artifact` | relics, mythics |

Hand items carry a `grip`: `one` (either hand), `two` (fills both), `pair` (two of the same family, one per hand,
act as one weapon — gauntlets, twin daggers, dual wands), `offhandOnly`, `mainOnly`.

**Stances** — exactly one is active:

1. `main` — the main-hand item.
2. `off` — the offhand item.
3. `innate` — empty hands; your own loadout of **5** spells.

A `two` or `pair` item is a single stance. Keys:

| Key | Action |
| --- | --- |
| Q | cycle `main` ↔ `off` (skip empty / merged) |
| F | toggle `innate` ↔ the last hand stance |
| 1–5 | select spell in the active loadout |
| click | cast the selected spell (magic stance) or attack (melee stance) |
| E | the item's active (magic item) or the weapon's special (melee item) |
| R | **freed** (was the special) |
| G | reserved for summon commands (unused this round) |

Swapping takes ~0.25 s (no cast and swap in the same frame).

**Loadouts hold spells only.** The old 10-slot hotbar is gone.

- Innate loadout: 5 spells, all of your own techniques.
- Each magic item (staff, wand, tome, orb…) owns a loadout of `loadoutSize` 1–5 spells, saved on the item instance
  (`inst.loadout`). Swapping the item out and back keeps it.
- Melee weapons have **no** loadout.
- Bound spells (`bound: true`) are granted by the item, take a loadout slot, can't be removed.

---

## 3. Item model

`item = base + rolled stats + affixes + abilities`.

- **Base** (`Items.defineBase`): `id, slot ('hand'|'head'|'body'|'feet'|'trinket'|'artifact'), grip, family`
  (melee bases point at a `MELEE_WEAPONS` id), `magic: bool`, `loadoutSize`, `budget` (stat budget per item level),
  `art`. Bases: the 11 melee families, `staff`, `greatstaff` (two), `wand`, `tome` (offhandOnly), `orb`, `shield`
  (offhandOnly), `lantern` (offhandOnly), `hood`, `helm`, `crown`, `robe`, `armor`, `cloak`, `boots`, `greaves`,
  `ring`, `charm`, `amulet`, `relic`.
- **Item level** rolled from where it dropped; stats = `budget(base, ilvl, rarity)`.
- **Rarity:** common 0–1 affixes · uncommon 1–2 · rare 2–3 (sometimes a unique ability) · epic 3–4 (yes) ·
  legendary 4 (signature) · mythic fixed, boss-only.
- **Affixes** (`Items.defineAffix`): rolled lines filtered by slot + tags, with weight and a range by item level.
- **Abilities** (`Items.defineAbility({ id, kind:'active'|'passive'|'proc', params, hooks })`). Hooks: `onEquip`,
  `onUnequip`, `onStance`, `onActivate`, `onCast`, `onSpellHit`, `onMeleeHit`, `onKill`, `onDamaged`, `onDodge`,
  `onParry`, `tick`, `draw`, `modifyStats`, `modifyDamage`.
- **Bus:** `Items.emit(event, ctx)`, called from every point where `dungeon.html` calls `GearRuntime` today.
  Abilities may cast real spells (`MAGIC_WORLD.cast`, `emitEnergy`) so they follow engine physics.
- Magic item fields: `loadoutSize`, `techniques` (see §5), `grants` (see §5).
- **Upgrading** (phase 2): spend ingredients + gold to raise an item to +10, reroll one affix, salvage into
  ingredients. This gives the 56 ingredients a use again.

### Old gear is removed

Delete every old item **except `lightstep_blade`**. Variants, corruptions, nightmare corruptions, the old loot tables
and every `GearRuntime` effect branch that only served removed items go with them. Keep only the hook points the new
bus needs (or replace `GearRuntime` entirely with the bus — your call, but nothing may call a removed function).
Gems: removed with the old gear (open question below).

**Lightstep Blade** → mythic, `sword` family, grip `one`, stats kept (`magicPower 25, magicControl 12, manaRegen 30,
strength 10` → map to the new attributes: Power 25, Control 12, Spirit 8, Strength 10). E special: **Lightstep** — a
dash through foes that leaves a light anchor; B warps back to the last anchor (its old Backstep behaviour). Its
`RUNE_ITEM_BOOSTS` +35% applies to the innate loadout's Kinetic/Reinforcement spells while it is equipped.

---

## 4. Weapon specials (E)

- Every weapon **item** has its own special on E; no two weapon items share one. The family only sets the moveset.
- A special is an ability (`kind:'active'`) with its own cooldown, dealing damage through the same path as melee and
  Weapon Arts (`MeleeMode.emit`, the `hit()` helper in `weapon-arts.js`), so boss weak points, Break and the PvP 30%
  cap still apply.
- The 11 **common starter** weapons take today's Weapon Arts as their specials (Arc of Dawn, Thousand Cuts,
  Skypiercer, Earthsunder, Meteor Grip, Quake, Reaper's Harvest, Cyclone, Lightning Lash, Chain Prison, Pillar
  Strike), with their Strength tiers. Refactor `weapon-arts.js` so each Art is an ability module keyed by id, not by
  weapon family.
- Every new weapon item gets a new special written as its own module.
- **Engraving is removed** (slot-chooser engrave UI, `openEngraveForge`, the `attackSwing` cast). Engraved spells are
  saved to the Spellbook during migration.

---

## 5. Technique access (core rule)

A magic item decides which techniques its loadout may use. **If an item does not explicitly allow all techniques,
you cannot use the ones it doesn't list, even if you have points in them.**

| `techniques` on the item | Its loadout can use |
| --- | --- |
| `'all'` (must be written; rare) | every technique you have points in |
| list, e.g. `['thermal']` | only those — your points + points the item grants |
| missing / `[]` | raw energy only, no techniques |

- The **innate** loadout always uses all of your own techniques.
- Infinity, Construction, Anti-Magic and Transmutation count as techniques.
- Example: you have Gravity 3, Thermal 1; a Cinder Rod lists `['thermal']` and grants +2 Thermal. In the rod's loadout:
  Thermal 3, Gravity blocked. In the innate loadout: Gravity 3, Thermal 1 (the +2 does not apply).

**Item grants** — `grants: { techniquePoints: { light: 1 }, spells: [...], summon: '...' }`:

- **Anything an item grants (technique points, summons, special spells) is usable only from that item's
  loadout/hotbar**, never from the innate loadout or another item.
- Granted points only go to techniques the item allows.
- Technique-point grants are **uncommon**: epic+ only, usually +1, mythic up to +2. Items without a loadout never grant
  points.

**Enforcement, two layers:**

1. **Forge:** when editing a spell for an item's loadout, pass the item's allowed set + granted points to
   `MagicForge` (the Techniques panel shows the stance's effective allocations). A Technique / Reverse Technique /
   Reinforcement rune using a blocked technique is invalid and the spell can't be saved into that loadout.
2. **Cast time:** the profile for a cast is built per stance —
   `effectiveAllocations(stance) = filter(own allocations, allowed) + grants` — and passed to
   `MagicEngine.deriveProfile` (`magicProfile.allocations`). Check how the engine treats a technique with 0
   allocation; a blocked technique must fail cleanly (the same way an un-invested one does), never crash.

---

## 6. Stats

**3 attribute points per level.** Gear adds on top.

| Attribute | Start | Drives |
| --- | --- | --- |
| Power | 10 | Max Output, rune damage (summon damage later) |
| Control | 5 | rune capacity, zone radius, Draw Out control |
| Strength | 0 | melee damage, Weapon Art / special tiers (10/25/50/100), knockback |
| Vitality | 5 | max health, health regen, stagger resistance |
| Agility | 5 | move speed, attack speed, dash cooldown |
| Spirit | 5 | max mana, mana regen, item active cooldowns |

Secondary stats (gear/affixes only): Defence, Ward, Crit chance, Crit damage, Cooldown reduction, Attack speed,
Lifesteal, Summon power, Summon cap, Loadout slots.

| Number | Formula |
| --- | --- |
| Max Output | (60 + 6P + 0.15P²) × 1.15 (unchanged) |
| Rune damage | × (1 + 0.08P) / 1.8 (unchanged) |
| Rune capacity | 10 + 3 × Control (unchanged) |
| Melee damage | × (1 + 0.04 × Strength) (unchanged) |
| Max health | (500 + 15 × Vitality + 12 × Defence) × 1.5 × `PlayerLevel.hp` |
| Max mana | today's `maxManaFromStats` curve with Spirit replacing the Mana Regen term (weight 1.5) |
| Mana regen | 100 + 4 × Spirit + gear |
| Move speed | +0.4% per Agility, cap +30% (Strength's old speed bonus moves here) |
| Attack speed | +0.5% per Agility, cap +40% |

Rules:

- Diminishing returns per attribute: full value to 60, ×0.6 from 60–100, ×0.35 above 100.
- Respec free in the Sandbox; elsewhere gold scaling with level.
- **Technique Points: 4 base, +1 at level 10, +1 at level 25, +1 at level 50 (7 from levels).** More only from rare
  items, scoped to that item's loadout (§5). Compute from `PlayerLevel.level()`; don't store a free-floating count.
- Stat sheet in the inventory shows every derived number, its formula, and base / points / gear parts.
- Remove ranks and classes from the UI. The Strength Test toggle becomes a Sandbox-only "+100 to all attributes".

---

## 7. Choirwood Staff (summons stubbed)

- Two-handed `greatstaff`, epic, `loadoutSize: 3`, `techniques: ['thermal', 'light']`, `grants: { techniquePoints:
  { light: 1 } }`, `staff` melee moveset.
- E: **Call** — bound to the staff. Until summons exist it shows the toast "The choir is silent — summoning arrives
  in a later update." Define the ability so the later summon framework only has to fill in `onActivate`.
- Later (phase 4, not now): `js/items/summons.js` framework (follow/engage/return/hold AI, allies via
  `MAGIC_HOST.getAllies`, threat via `coopAimBegin/End`, reserved mana, cap 2 +1 at Control 20/40), creatures Ember
  Wisp / Stone Warden / Shade Hound, G to command, Chorus passive.

---

## 8. Example items to build (phase 3)

| Item | Slot · grip | Rarity | Techniques | Ability |
| --- | --- | --- | --- | --- |
| Lightstep Blade | hand · one (sword) | mythic | — | E Lightstep dash + anchor; B warps back |
| Choirwood Staff | hand · two | epic | thermal, light; +1 light | loadout 3; E Call (stub) |
| Grimoire of Echoes | hand · offhandOnly | legendary | all | loadout 4; every 5th spell recast free at 60% size |
| Splinterwand | hand · one | uncommon | kinetic | loadout 2; spells fire 3 pieces at 45% size |
| Cinder Rod | hand · one | rare | thermal; +2 thermal | loadout 2; E Kindle: next spell 1.5× size |
| Ashfang Sword | hand · one | rare | — | E Ember Rend: three burning cuts burst after 0.6 s |
| Twinstar Gauntlets | hand · pair | epic | — | E Meteor Leap to the cursor, shockwave scales with Strength |
| Lantern of Recall | hand · offhandOnly | rare | none | loadout 1; E plant lantern, again within 6 s to return + heal 10% |
| Bastion Shield | hand · offhandOnly | rare | — | E hold to block 70% frontal; perfect block reflects projectiles |
| Emberglass Hood | head | rare | — | +6 Power, +4 Control; Thermal spells 10% larger |
| Pilgrim's Robe | body | common | — | +8 Vitality, +4 Spirit |
| Stridewind Boots | feet | uncommon | — | +12 Agility; dashing through an enemy refunds half the dash cooldown |
| Skyhook Greaves | feet | rare | — | double jump; second jump pushes a small Kinetic burst down |
| Stillwater Ring | trinket | uncommon | — | +40% mana regen after 1 s standing still |
| Hourglass Heart | artifact | legendary | — | once per 90 s a lethal hit leaves you at 1 HP and slows time 1.5 s |

Plus the 11 common starter weapons (one per family) with today's Arts as specials. Deferred until summons: Crown of
Many Hands, Warden's Mantle, Ring of the Pact, Gravewhistle, Heart of the Choir.

---

## 9. Save migration (`js/items/item-migrate.js`, versioned `itemSaveVersion: 1`)

Runs once in `loadState` (inventory) and on load in the game / cloud save.

- Delete all old gear from `equipment`, `inventory` and `gearCollection`, except `lightstep_blade` (→ new instance;
  into `main` if it was equipped).
- Old slots 1–5 → innate loadout (spells only). All rune spells from slots, loadouts and `transformSpells` → a new
  `STATE.spellbook`. Weapons in slots → owned weapon items. Engraved specials → their spell into the Spellbook.
- Every player gets the 11 common starter weapons.
- `baseStats` → attributes: Power and Control keep their values; Vitality/Agility/Spirit start at 5; Defence and Mana
  Regen are refunded as points; plus `3 × (level − 1)` unspent points.
- Technique Points recomputed from level; if allocations exceed the new total, clear them to re-spend.
- Keep the old save JSON under `magicBattle_playerData_preItems` for rollback.

---

## 10. Files

New (under `js/items/`, loaded by `pages/dungeon.html`, `pages/inventory.html`, `index.html` where gear is read, and
`3d/index.html`): `item-core.js` (registry, instances, rolling, `Items.emit`, stance + loadout state),
`item-stats.js`, `item-bases.js`, `item-affixes.js`, `item-abilities.js` (incl. weapon specials), `item-data.js`,
`item-migrate.js`.

Changed: `inventory.html` (equipment UI for 8 slots, stat sheet + point spending, loadout editor per item, Spellbook
tab), `dungeon.html` (stance keys, loadouts on 1–5, E/Q/F, bus calls, stats), `slot-chooser.js` (spells only / remove),
`melee-combat.js` (weapon from the active stance; special on E), `weapon-arts.js` (Arts as abilities),
`magic-forge.js` (technique filter per loadout), `gear-system.js` / `gear-data.js` (removed or reduced),
`chest-loot.js` (new roller), `tutorials.js` (update the guides — required by `rune-magic-system` notes),
`3d/js/main.js` + `3d/js/weapons.js` (stance keys).

---

## 11. Phases

1. **Core, slots and stats** — registry, 8 slots, stances/loadouts (F, Q, 1–5), attributes + stat sheet, Technique
   Points at 10/25/50, old gear removed, migration. Playable end to end.
2. **Weapons as items** — 11 melee bases, grips (one/two/pair), specials on E, drops + item levels, affixes,
   upgrade/salvage.
3. **Magic items + technique access** — per-item loadouts, the technique rule in forge and at cast, item grants,
   Choirwood Staff (Call stubbed), the example items.
4. **Later** — summon framework and summon items.

Stop after each phase so the owner can test.

---

## 12. Assumptions (made by the designer — confirm or change)

- Innate loadout uses all your techniques; an item without `techniques` allows raw energy only.
- Item-granted points count only while that item's loadout is active.
- Engraving removed.
- Magical items (compressed energy) stay as temporary hand items for the run, loadout 0.

## 13. Open questions for the owner

- Gold refund for deleted gear (by rarity), or nothing?
- Keep gems as a socket system on new items, or drop them?
- 3 attribute points per level and the 60/100 diminishing thresholds — right pace?
- Lightstep's Backstep on B, or folded into its E special?
- Ban item-granted Technique Points in the PvP colosseum?
