/* =====================================================================
   ITEM ICONS — drawn line icons for items, slots and attributes, so the
   UI needs no emoji. Each is a 24×24 SVG that takes its colour from CSS
   (`currentColor`): the inventory tints it by rarity.

   ItemIcons.svg(glyph, size)            a glyph by name
   ItemIcons.glyphFor(entry, db)         the glyph an item entry should wear
   ItemIcons.forEntry(entry, db, size)   svg for an item instance / ingredient / scroll
   ItemIcons.SLOT_GLYPH                  the silhouette of an empty equipment slot
   ===================================================================== */
(function (global) {
	'use strict';

	const F = ' fill="currentColor" fill-opacity=".2"';
	const G = {
		sword: '<path d="M20 4L11 13" stroke-width="2.8"/><path d="M8 11l5 5"/><path d="M10.5 14.5L5 20"/><circle cx="4.2" cy="20.8" r="1.2"' + F + '/>',
		greatsword: '<path d="M20.5 3.5L10.5 13.5" stroke-width="3.6"/><path d="M7 10l7 7"/><path d="M10.5 14.5L5 20"/><circle cx="4.2" cy="20.8" r="1.2"' + F + '/>',
		daggers: '<path d="M6 5l8 8" stroke-width="2.4"/><path d="M12 15l4-4"/><path d="M14 13l4 4"/><path d="M18 5l-8 8" stroke-width="2.4"/><path d="M12 15l-4-4"/><path d="M10 13l-4 4"/>',
		spear: '<path d="M4 20L17 7"/><path d="M21 3l-5.5 1.5 4 4z"' + F + '/>',
		glaive: '<path d="M5 21L15 9"/><path d="M15 9c-1-5 3-7 6-6-1 4-3 6-6 6z"' + F + '/>',
		hammer: '<path d="M4.5 19.5L14 10"/><path d="M13 4l7 7-3 3-7-7z"' + F + '/>',
		scythe: '<path d="M6 21L13 6"/><path d="M13 6c5-3 9 0 8 5-1.5-3-4.500-3.500-8-2.500"' + F + '/>',
		whip: '<path d="M5 18c0-6 6-4 7-9s4-6 7-4"/><path d="M3.500 20.500L6 18" stroke-width="3.2"/>',
		chain: '<rect x="3" y="9" width="10" height="6" rx="3"/><rect x="11" y="9" width="10" height="6" rx="3"/>',
		fist: '<path d="M6 13.500V9.800a1.600 1.600 0 0 1 3.200 0 1.600 1.600 0 0 1 3.200 0 1.600 1.600 0 0 1 3.200 0V15a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z"' + F + '/><path d="M9.200 9.800v3M12.400 9.800v3M7 20.500h9"/><path d="M5 12.500l1.500 1"/>',
		staff: '<path d="M5 21L17 8"/><circle cx="19" cy="5.500" r="2.600"' + F + '/><path d="M19 1.500v1M23 5.500h-1M15.500 2.500l.7.7"/>',
		wand: '<path d="M5 20L15 10" stroke-width="2"/><path d="M18 3l.9 2.100L21 6l-2.100.9L18 9l-.9-2.100L15 6l2.100-.9z"' + F + '/>',
		tome: '<path d="M5 4.500A1.500 1.500 0 0 1 6.500 3H19v15H6.500A1.500 1.500 0 0 0 5 19.500z"' + F + '/><path d="M5 19.500A1.500 1.500 0 0 0 6.500 21H19"/><path d="M9 7h6M9 10h4"/>',
		orb: '<circle cx="12" cy="11.500" r="7"' + F + '/><path d="M8.500 8.500a4.500 4.500 0 0 1 3-2"/><path d="M8 20.500h8"/>',
		shield: '<path d="M12 3l7.500 2.800v5.600c0 4.400-3 8-7.500 9.600-4.500-1.600-7.500-5.200-7.500-9.600V5.800z"' + F + '/><path d="M12 7.500v9"/>',
		lantern: '<path d="M9 3h6M10 3v2.200M14 3v2.200"/><rect x="7" y="5.200" width="10" height="13" rx="2.500"' + F + '/><path d="M9.500 21h5"/><path d="M12 9c1.400 1.400 1.600 3 0 4.500-1.600-1.500-1.400-3.100 0-4.500z"/>',
		helm: '<path d="M5 14v-3a7 7 0 0 1 14 0v3"/><path d="M5 14h14l-1.500 6h-11z"' + F + '/><path d="M12 4v7M9 14v3M15 14v3"/>',
		hood: '<path d="M12 3c-4 0-7 3.200-7 7.500 0 3 1.400 5.200 2.500 6.500L5 21h14l-2.500-4c1.100-1.300 2.500-3.500 2.500-6.500C19 6.200 16 3 12 3z"' + F + '/><path d="M9 11.500c0-2 1.300-3.200 3-3.200s3 1.200 3 3.200"/>',
		crown: '<path d="M4 18L3 8l5 4 4-7 4 7 5-4-1 10z"' + F + '/><path d="M4 21h16"/>',
		robe: '<path d="M9 3L6.500 6 3 9l2 3 2-1v10h10V11l2 1 2-3-3.500-3L15 3a3 3 0 0 1-6 0z"' + F + '/><path d="M12 6v15"/>',
		armor: '<path d="M8 3L3 6v5l3 1v9h12v-9l3-1V6l-5-3a4 4 0 0 1-8 0z"' + F + '/><path d="M12 8v12"/>',
		cloak: '<path d="M8 3h8l3 4-2 14H7L5 7z"' + F + '/><path d="M9 3c0 2 1.300 3 3 3s3-1 3-3"/>',
		boots: '<path d="M8 3h6v9l5.300 2.400A2.500 2.500 0 0 1 21 16.700V20H6V12z"' + F + '/><path d="M6 17h15"/>',
		greaves: '<path d="M8 3h6v9l5.300 2.400A2.500 2.500 0 0 1 21 16.700V20H6V12z"' + F + '/><path d="M6 17h15M8 7h6"/>',
		ring: '<circle cx="12" cy="14.500" r="6"' + F + '/><path d="M9.500 6.200L12 3l2.500 3.200-2.500 2.200z"/>',
		charm: '<path d="M12 21c-5-3.600-8-6.400-8-10a4.200 4.200 0 0 1 8-1.800A4.200 4.200 0 0 1 20 11c0 3.600-3 6.400-8 10z"' + F + '/>',
		amulet: '<path d="M5 3c1.500 4 4 6 7 6s5.500-2 7-6"/><path d="M12 9v2"/><path d="M12 11l3.500 4.500L12 21l-3.500-5.500z"' + F + '/>',
		relic: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"' + F + '/><circle cx="12" cy="12" r="3"/>',
		crystal: '<path d="M12 2.500l6 6.500-6 12.500L6 9z"' + F + '/><path d="M6 9h12M12 2.500v19"/>',
		leaf: '<path d="M5 20C5 11 10 5 20 4c0 10-5 16-14 16z"' + F + '/><path d="M5 20L14 11"/>',
		claw: '<path d="M6 20c-1.500-6 1-13 6-17 .5 4 2.500 6 6 8-1 5-5 8-12 9z"' + F + '/>',
		drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"' + F + '/>',
		scroll: '<path d="M7 4h11a2 2 0 0 1 2 2v1H9"/><path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7"/><path d="M9 11h7M9 14h5"/>',
		// attributes
		power: '<path d="M13 2L4.500 13.500H11L10 22l8.500-11.500H12z"' + F + '/>',
		control: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500"' + F + '/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
		strength: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
		vitality: '<path d="M12 21c-5-3.600-8-6.400-8-10a4.200 4.200 0 0 1 8-1.800A4.200 4.200 0 0 1 20 11c0 3.600-3 6.400-8 10z"' + F + '/>',
		agility: '<path d="M4 17l5-5-2-4 4 2 4-4v5l4 3-5 1-1 5-3-4z"' + F + '/>',
		spirit: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"' + F + '/><path d="M10 15a2.500 2.500 0 0 0 2.500 2.500"/>',
		gem: '<path d="M12 3l7 6-7 12L5 9z"' + F + '/>',
		empty: '<circle cx="12" cy="12" r="2" fill="currentColor" fill-opacity=".4"/>'
	};
	// the melee weapon families
	const FAMILY = { sword: 'sword', daggers: 'daggers', spear: 'spear', greatsword: 'greatsword', gauntlets: 'fist', hammer: 'hammer', scythe: 'scythe', glaive: 'glaive', whip: 'whip', chain: 'chain', staff: 'staff' };
	// other bases (item-data.js)
	const BASE = { hat: 'hood', staff: 'staff', greatstaff: 'staff', wand: 'wand', tome: 'tome', orb: 'orb', shield: 'shield', lantern: 'lantern', hood: 'hood', helm: 'helm', crown: 'crown', robe: 'robe', armor: 'armor', cloak: 'cloak', boots: 'boots', greaves: 'greaves', ring: 'ring', charm: 'charm', amulet: 'amulet', relic: 'relic' };
	// what an empty equipment slot looks like
	const SLOT_GLYPH = { main: 'sword', off: 'shield', head: 'helm', body: 'robe', feet: 'boots', trinket1: 'ring', trinket2: 'ring', artifact: 'relic' };

	/* Painted icons (Leonardo, Nano Banana 2.1; packed by tools/rig-keyer Keyer.Icons into an 8-wide atlas of
	   128 px cells). An item with art shows its picture; everything else keeps a line glyph. */
	const ATLAS = 'images/items/icons.png?v=3', ATLAS_COLS = 8, ATLAS_ROWS = 6;
	const ART = [
		'starter_sword', 'starter_daggers', 'starter_spear', 'starter_greatsword', 'starter_gauntlets', 'starter_hammer', 'starter_scythe', 'starter_glaive',
		'starter_whip', 'starter_chain', 'starter_staff', 'lightstep_blade', 'ashfang_sword', 'twinstar_gauntlets', 'choirwood_staff', 'grimoire_of_echoes',
		'splinterwand', 'cinder_rod', 'lantern_of_recall', 'bastion_shield', 'emberglass_hood', 'pilgrims_robe', 'stridewind_boots', 'skyhook_greaves',
		'stillwater_ring', 'hourglass_heart', 'apprentice_hat', 'apprentice_robe', 'apprentice_boots',
		'riftfang', 'borrowed_second', 'stormglass_orb', 'counterweight', 'afterimage_greaves', 'grimoire_of_reversal',
		'ring_of_the_last_cut', 'graviton_chain', 'faultline', 'eventide_wand', 'crown_of_convergence', 'wisp_lantern', 'cloak_of_the_unseen', 'seismic_fists', 'unbroken_seal'
	].reduce((m, id, i) => (m[id] = i, m), {});
	function hasArt(itemId) { return ART[itemId] != null; }
	/* the picture as an inline element sized `size` px (a sprite of the atlas) */
	function art(itemId, size, cls) {
		const i = ART[itemId];
		if (i == null) return '';
		const s = size || 32;
		const x = (i % ATLAS_COLS) * s, y = Math.floor(i / ATLAS_COLS) * s;
		return '<span class="ico ico-art' + (cls ? ' ' + cls : '') + '" aria-hidden="true" style="display:inline-block;width:' + s + 'px;height:' + s + 'px;' +
			'background:url(' + ATLAS + ') -' + x + 'px -' + y + 'px / ' + (ATLAS_COLS * s) + 'px ' + (ATLAS_ROWS * s) + 'px no-repeat"></span>';
	}

	function svg(glyph, size, cls) {
		const s = size || 24;
		return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (G[glyph] || G.crystal) + '</svg>';
	}

	/* The glyph for an inventory entry: an item instance (by its base), or a plain stack (ingredient, scroll). */
	function glyphFor(entry, db) {
		const I = global.Items;
		const d = entry && I && I.def(entry.itemId);
		if (d) {
			const b = I.base(d.base);
			if (b && b.family && FAMILY[b.family]) return FAMILY[b.family];
			if (d.base && BASE[d.base]) return BASE[d.base];
			if (d.family && FAMILY[d.family]) return FAMILY[d.family];
			return BASE[d.slot] || 'relic';
		}
		const id = String((entry && entry.itemId) || '');
		const it = (db && db[id]) || {};
		if (it.type === 'scroll' || /scroll/.test(id)) return 'scroll';
		if (/herb|vine|spore|bark|wood|root|leaf|bloom|flower|thorn/.test(id)) return 'leaf';
		if (/scale|hide|fang|tooth|claw|horn|shell|plate|membrane|silk|wrap|bone|tail|gear|crest|tendril|gland/.test(id)) return 'claw';
		if (/essence|ember|core|heart|ink|eye|wisp|dew|droplet|residue|dust|pearl|amber|plume|feather|coal|lava|magma|ash/.test(id)) return 'drop';
		return 'crystal';
	}
	function forEntry(entry, db, size) {
		const id = entry && entry.itemId;
		if (id && ART[id] != null) return art(id, size);
		return svg(glyphFor(entry, db), size);
	}

	global.ItemIcons = { svg, glyphFor, forEntry, art, hasArt, SLOT_GLYPH, GLYPHS: G };
})(typeof window !== 'undefined' ? window : globalThis);
