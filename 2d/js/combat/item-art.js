/*
 * ITEM ART — what each hand item looks like in the wizard's hand.
 * ---------------------------------------------------------------------------
 * Painted with Leonardo (Nano Banana 2.1) from the item's own icon sheet as the reference
 * (images/items/icons.png), so the sprite in the hand is the same object as the icon.
 * Keyed with tools/rig-keyer (one whole painted piece per item, nothing cut).
 * Every sprite is upright: tip / head at the top, handle at the bottom.
 *
 *   kind 'long'     a weapon, staff or wand. len = its natural length in RIG UNITS (the character is about 70 units tall;
 *                   see docs/image-generation.md for the size table). It is drawn at the art's true proportions: width
 *                   follows length, never stretched. A melee weapon may scale up or down 12-20% (uniformly) with its attack's
 *                   reach. grip = where the main hand holds it, as a fraction of its length from the butt; back = the second
 *                   hand on a two-handed weapon
 *   kind 'glove'    a gauntlet: drawn on the hand, cuff at the wrist (pivot = the wrist, from the top)
 *   kind 'book' / 'lantern' / 'shield'   held upright in the far hand (pivot = where the hand is, from the top)
 *
 * ItemArt.get(itemId) → the art or null (whip and chain are drawn by their own code).
 */
(function(root){
	'use strict';
	const SHEETS = { a: 'images/items/held-a.png?v=1', b: 'images/items/held-b.png?v=1', c: 'images/items/held-c.png?v=1', d: 'images/items/held-d.png?v=1', e: 'images/items/held-e.png?v=1', f: 'images/items/held-f.png?v=1', g: 'images/items/held-g.png?v=1' };
	const ART = {
		// sheet A: the starter weapons
		starter_sword:      { s:'a', sx:6,   sw:71,  sh:288, kind:'long', len:33, grip:0.13 },
		starter_daggers:    { s:'a', sx:83,  sw:55,  sh:214, kind:'long', len:15, grip:0.14 },
		starter_spear:      { s:'a', sx:144, sw:40,  sh:357, kind:'long', len:72, pole:1 },
		starter_greatsword: { s:'a', sx:190, sw:83,  sh:330, kind:'long', len:48, grip:0.15, back:0.06 },
		starter_gauntlets:  { s:'a', sx:279, sw:78,  sh:139, kind:'glove', len:11.5, pivot:0.12 },
		starter_hammer:     { s:'a', sx:363, sw:102, sh:280, kind:'long', len:44, pole:1 },
		starter_scythe:     { s:'a', sx:471, sw:122, sh:278, kind:'long', len:50, pole:1 },
		starter_glaive:     { s:'a', sx:599, sw:63,  sh:332, kind:'long', len:50, pole:1 },
		// sheet B: the staff, the named weapons, the Grimoire
		starter_staff:      { s:'b', sx:6,   sw:54,  sh:350, kind:'long', len:50, pole:1 },
		lightstep_blade:    { s:'b', sx:66,  sw:96,  sh:338, kind:'long', len:34, grip:0.1 },
		ashfang_sword:      { s:'b', sx:168, sw:88,  sh:343, kind:'long', len:34, grip:0.1 },
		twinstar_gauntlets: { s:'b', sx:262, sw:91,  sh:216, kind:'glove', len:13, pivot:0.1 },
		choirwood_staff:    { s:'b', sx:359, sw:100, sh:351, kind:'long', grip:0.28, back:0.14, len:56, pole:1 },
		grimoire_of_echoes: { s:'b', sx:465, sw:140, sh:139, kind:'book', len:9, pivot:0.55 },
		// sheet C: wands, the lantern, the shield
		splinterwand:       { s:'c', sx:6,   sw:37,  sh:213, kind:'long', grip:0.22, len:18 },
		cinder_rod:         { s:'c', sx:49,  sw:45,  sh:203, kind:'long', grip:0.2,  len:18 },
		lantern_of_recall:  { s:'c', sx:100, sw:85,  sh:184, kind:'lantern', len:12, pivot:0.06 },
		bastion_shield:     { s:'c', sx:191, sw:134, sh:188, kind:'shield', len:17, pivot:0.45 },
		// sheet D / E: the Riftfang dagger, Stormglass Orb, Grimoire of Reversal (E) and The Counterweight (D)
		riftfang:           { s:'e', sx:266, sw:68,  sh:327, kind:'long', len:16, grip:0.17 },
		stormglass_orb:     { s:'e', sx:6,   sw:116, sh:117, kind:'orb',  len:7, pivot:1.15 },
		grimoire_of_reversal: { s:'e', sx:128, sw:132, sh:132, kind:'book', len:9, pivot:0.55 },
		counterweight:      { s:'d', sx:394, sw:171, sh:188, kind:'shield', len:18, pivot:0.42 },
		// sheet F / G: Faultline, Eventide Wand, Wisp Lantern, Seismic Fists
		faultline:          { s:'f', sx:6,   sw:121, sh:423, kind:'long', len:48, grip:0.15, back:0.06 },
		eventide_wand:      { s:'f', sx:133, sw:68,  sh:307, kind:'long', len:18, grip:0.22 },
		wisp_lantern:       { s:'g', sx:6,   sw:170, sh:370, kind:'lantern', len:12, pivot:0.06 },
		seismic_fists:      { s:'g', sx:182, sw:192, sh:347, kind:'glove', len:11.5, pivot:0.12 },
	};
	const IMG = {};
	function image(src){
		if(IMG[src]) return IMG[src];
		const e = IMG[src] = { img: null, ready: false };
		if(typeof Image === 'undefined') return e;
		const im = new Image();
		im.onload = () => { e.img = im; e.ready = true; };
		im.src = src;
		return e;
	}
	const CACHE = {};
	function get(itemId){
		const a = ART[itemId];
		if(!a) return null;
		if(CACHE[itemId]) return CACHE[itemId];
		return (CACHE[itemId] = Object.assign({ id: itemId, sy: 6, img: image(SHEETS[a.s]) }, a));
	}
	for(const k in SHEETS) image(SHEETS[k]);

	/* The art for what the player holds, as draw options for PlayerRig.draw:
	   o.weaponArt (the melee weapon in the hand), o.gloveArt (gauntlets), o.heldArt (a magic item in the casting hand),
	   o.offArt (a book, lantern or shield in the other hand while a one-handed weapon is used). */
	function forHands(equipment, hand, style){
		const out = {};
		if(!equipment) return out;
		const act = (hand === 'main' || hand === 'off') ? equipment[hand] : null;
		const a = act && get(act.itemId);
		if(a){
			if(style === 'gauntlets' && a.kind === 'glove') out.gloveArt = a;
			else if(style && a.kind === 'long') out.weaponArt = a;
			else if(!style) out.heldArt = a;
		}
		const off = equipment.off, oa = off && get(off.itemId);
		if(oa && hand === 'main' && style && style !== 'gauntlets' && style !== 'daggers' && /book|lantern|shield/.test(oa.kind)) out.offArt = oa;
		// a shield is held beside the main hand all the time (docs/item-design.md §2), in any stance, unless a two-handed item fills both hands
		else if(oa && oa.kind === "shield" && !(root.Items && root.Items.mainIsMerged(equipment))) out.offArt = oa;
		return out;
	}

	/* every item's drawn size, to check a new sprite: length and width in rig units, and length : width */
	function audit(){
		return Object.keys(ART).map(id => { const a = ART[id], h = a.len != null ? a.len : null; return { id, kind: a.kind, len: h, width: h != null ? +(h * a.sw / a.sh).toFixed(1) : null, ratio: +(a.sh / a.sw).toFixed(2) }; });
	}

	root.ItemArt = { get, forHands, audit, ART, SHEETS };
})(typeof window !== 'undefined' ? window : globalThis);
