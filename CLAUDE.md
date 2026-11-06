# Magic Battle — notes for AI assistants

A browser game in plain HTML/JS (no build step). The entry point is `index.html` (main menu and world map); all play modes run in `pages/dungeon.html`. See the "Project layout" section of `README.md` for the folders.

**Run it:** `python -m http.server 8765` in this folder, then open http://localhost:8765/.

## Before you work on…
- **The open world or the map** (new areas, roads, terrain, mountains, weather, the main-menu Grid Map, the N-key map): read `docs/map-areas.md` first. It has the road table, junction heights, the canon geography, the toolkit and the testing steps.
- **Enemy sprite sheets:** `docs/AIImageGen.MD`.
- **The rune-magic engine:** `docs/magic-engine-recent-changes*.md`, `docs/domain-*.md`, `docs/logic-runes.md`.

## Rules that are easy to break
- **Story:** the old StoryLine has been removed from the README because the owner is writing a new one. Don't invent major story beats without asking.
- **Map:** every new area must match the geography in `docs/map-areas.md` §2.
  - Roads on the same grid line join end to end with no signpost. Signposts are only for turns.
  - Junction heights must match on both sides.
- **Mountains are progression locks:** a plain jump must never clear a cliff face. Mountain faces are jagged and slanted, and they only work as locks inside a slip zone (`k.slip`) with straight-segment keys. Test with the climb simulation in `docs/map-areas.md` §7.
- **Script caching:** bump the `?v=` on a script's tag in `pages/dungeon.html` (or `index.html`) whenever you change that script; the browser caches hard.
- **Original content only:** no recreations of existing games.
- **Commits:** only commit when the owner asks. Commits are named by version, like `BETA 0.254` (the next number after the latest `BETA` commit, unless the owner names it).
- **Version badge:** every commit also updates the version text in the bottom-left corner to match the commit name, with the date: `BETA 0.3 · Updated 5 Nov 2026`. It's the `#versionBadge` div in `index.html`, `pages/dungeon.html`, `pages/inventory.html`, `pages/dungeons.html` and `pages/raids.html` (not `legacy/`).
