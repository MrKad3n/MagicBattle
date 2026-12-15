# Quality-of-life features

Where each one lives, so it can be changed later.

| Feature | Where | Notes |
|---|---|---|
| Settings store, remap, accessibility, save code, "Saved" flash, first-time tips, pause menu, defeat recap, on-screen button hints | `js/core/game-settings.js` (`GameSettings`, `RunStats`) | Loaded by the menu, the inventory, the dungeon lists and the game. Stored in `localStorage` `magicBattle_gameSettings`. Opened from the menu's Settings ("Controls, Accessibility and Save backup") and from the pause menu |
| Rebinding | `GameSettings.ACTIONS` | The pages keep listening to the default keys; a rebound key is stopped and re-sent as the default. Taking another action's key swaps the two. Controller buttons are rebound the same way (shoulders, triggers and D-pad are fixed) |
| Controller in a run | `js/core/gamepad.js`, `docs/controller.md` | Reads the rebound buttons, aim reach and dead zone from the settings |
| Controller in menus | `js/core/pad-nav.js` | D-pad / left stick moves a gold ring, A presses, B backs out (closes the top window, an opened dungeon card, or the page), LB / RB change tab, right stick scrolls. In a run it only acts while a window is open (`PadNav.setGate`) |
| Pause menu | Esc in a run (`pages/dungeon.html`, the "quality of life" script) | Pauses a solo run (`window.__paused`); co-op and PvP keep running |
| Defeat recap and Retry | same script, wraps `respawnPlayer` | Kills, damage dealt and taken, biggest hit, time. Not in co-op, PvP or Survival |
| Accessibility | Settings › Accessibility | Screen shake (full / reduced / off), reduce motion, colour-blind assist (experimental colour shift), HUD size, hints and tips on/off |
| Loot filter | Settings › Loot; `addDroppedGear` is wrapped in the same script | Auto-salvage gear at or below a rarity (named items and mythics are never touched); quiet pick-ups below a rarity |
| Save backup | Settings › Save & Data | `MBSAVE1:` + base64 of every `magicBattle_*` key; Restore replaces the progress in this browser |
| Bag: sort, NEW marks, compare, quick-equip | `pages/inventory.html` | Sort (saved), "NEW" on items you have not looked at (cleared on hover), the tooltip compares with what you wear in the slot it would take, right click or double click equips |
| Dungeons / Raids remember | `pages/dungeons.html`, `pages/raids.html` | Last difficulty per realm, "Last played" tag on the realm or raid you entered last |
| Spell card, Spell Frames, Augments | `js/magic/magic-forge.js`, `js/magic/spell-frames.js` | The overview starts with a card (elements by stage name, kind, hit, energy, runes). A new blank spell opens Frames (Bolt, Triple Bolt, Blast + element, stage, size, shape); Augments appends runes to the end of the spell's first chain. Everything is built as ordinary runes |
