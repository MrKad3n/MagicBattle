/* =============================================================
   keybinds.js — the spell-slot instant-cast keybinds, shared by the Settings menu (index.html), the inventory
   (pages/inventory.html, also shown in-game in a frame) and the game (pages/dungeon.html).

   Stored in localStorage magicBattle_slotKeybinds as { slotIndex: key } (cloud-saved like every magicBattle_* key).
   - Always read fresh (get()), so a bind set in the in-game inventory or pulled from the cloud works at once.
   - Keys are normalised (letters lower-case, ' ' → 'space'), and a key can only belong to one slot.
   - The game's own controls can't be bound (movement, jump, interact, inventory …): see RESERVED.
   ============================================================= */
(function (global) {
	'use strict';
	const STORE = 'magicBattle_slotKeybinds';
	// keys the game already uses for its own controls
	const RESERVED = new Set([
		'1', '2', '3', '4', '5',      // the five spells of the active loadout
		'w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space', 'shift',      // move, jump, dash
		'e', 'q', 'f', 'b', 'g', 'm', 'l', 'n', 'j', 'p',      // special / interact, swap hand, innate ↔ hand, backstep, (summons), inventory, turn, map, attack, drop
		'escape', 'enter', 'tab', 'f8', 'f9', 'f5', 'f12', 'meta', 'control', 'alt', 'os', 'contextmenu'
	]);
	const NAMES = { space: 'Space', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→' };

	function norm(key) {
		if (key == null) return '';
		key = String(key);
		if (key === ' ' || key === 'Spacebar') return 'space';
		return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
	}
	function label(key) {
		const k = norm(key);
		if (!k) return '';
		return NAMES[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1));
	}
	function get() {
		let raw = {};
		try { raw = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { raw = {}; }
		const out = {};
		for (const i in raw) { const k = norm(raw[i]); if (k && !RESERVED.has(k)) out[i] = k; }
		return out;
	}
	function save(map) { try { localStorage.setItem(STORE, JSON.stringify(map)); } catch (e) {} }
	/* bind slot → key ('' clears). Returns { ok, reason, moved } — moved: the slot that had this key before */
	function set(slot, key) {
		const map = get();
		const k = norm(key);
		if (!k) { delete map[slot]; save(map); return { ok: true }; }
		if (RESERVED.has(k)) return { ok: false, reason: '"' + label(k) + '" is already a game control' };
		let moved = null;
		for (const i in map) if (map[i] === k && String(i) !== String(slot)) { moved = +i; delete map[i]; }
		map[slot] = k;
		save(map);
		return { ok: true, moved };
	}
	function slotFor(key) {
		const k = norm(key);
		if (!k) return -1;
		const map = get();
		for (const i in map) if (map[i] === k) return +i;
		return -1;
	}
	global.SlotKeybinds = { get, set, slotFor, norm, label, RESERVED };
})(typeof window !== 'undefined' ? window : globalThis);
