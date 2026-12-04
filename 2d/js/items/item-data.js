/* =====================================================================
   ITEM DATA — the bases (what kind of thing an item is) and the items
   that exist so far. Spec: docs/item-rework.md §3, §4, §8.

   Every weapon item names its own special (E): an ability of kind 'active'
   defined in js/combat/weapon-arts.js. No two weapon items share one.
   The 11 family weapons drop with rolled rarity, item level and affixes;
   every player also owns a common one of each (the starters).
   ===================================================================== */
(function (global) {
	'use strict';

	const I = global.Items;
	if (!I) return;

	/* ---------- bases ----------
	   Melee bases point at a MELEE_WEAPONS id through `family`. */
	const MELEE = [
		// family,     grip,   name,               icon, special (E)
		['sword',      'one',  'Apprentice Blade', '🗡️', 'arc_of_dawn'],
		['daggers',    'pair', 'Twin Daggers',     '🔪', 'thousand_cuts'],
		['spear',      'one',  'Spear',            '🔱', 'skypiercer'],
		['greatsword', 'two',  'Greatsword',       '⚔️', 'earthsunder'],
		['gauntlets',  'pair', 'Gauntlets',        '🥊', 'meteor_grip'],
		['hammer',     'two',  'War Hammer',       '🔨', 'quake'],
		['scythe',     'two',  'Scythe',           '🌾', 'reapers_harvest'],
		['glaive',     'two',  'Glaive',           '🪓', 'cyclone'],
		['whip',       'one',  'Whip',             '🪢', 'lightning_lash'],
		['chain',      'one',  'Chain Blade',      '⛓️', 'chain_prison'],
		['staff',      'two',  'Staff',            '🪄', 'pillar_strike']
	];
	for (const [fam, grip] of MELEE) {
		I.defineBase({ id: 'melee:' + fam, slot: 'hand', grip: grip, family: fam, magic: false, loadoutSize: 0, budget: 1 });
	}

	// magic and armour bases (registered now, items come in phase 3)
	I.defineBase({ id: 'staff',      slot: 'hand', grip: 'one',         magic: true, loadoutSize: 3, budget: 1 });
	I.defineBase({ id: 'greatstaff', slot: 'hand', grip: 'two',         magic: true, loadoutSize: 3, budget: 1 });
	I.defineBase({ id: 'wand',       slot: 'hand', grip: 'one',         magic: true, loadoutSize: 2, budget: 1 });
	I.defineBase({ id: 'tome',       slot: 'hand', grip: 'offhandOnly', magic: true, loadoutSize: 4, budget: 1 });
	I.defineBase({ id: 'orb',        slot: 'hand', grip: 'one',         magic: true, loadoutSize: 2, budget: 1 });
	I.defineBase({ id: 'shield',     slot: 'hand', grip: 'offhandOnly', magic: false, budget: 1 });
	I.defineBase({ id: 'lantern',    slot: 'hand', grip: 'offhandOnly', magic: true, loadoutSize: 1, budget: 1 });
	I.defineBase({ id: 'hat',    slot: 'head', budget: 1 });
	I.defineBase({ id: 'hood',   slot: 'head', budget: 1 });
	I.defineBase({ id: 'helm',   slot: 'head', budget: 1 });
	I.defineBase({ id: 'crown',  slot: 'head', budget: 1 });
	I.defineBase({ id: 'robe',   slot: 'body', budget: 1 });
	I.defineBase({ id: 'armor',  slot: 'body', budget: 1 });
	I.defineBase({ id: 'cloak',  slot: 'body', budget: 1 });
	I.defineBase({ id: 'boots',   slot: 'feet', budget: 1 });
	I.defineBase({ id: 'greaves', slot: 'feet', budget: 1 });
	I.defineBase({ id: 'ring',   slot: 'trinket', budget: 1 });
	I.defineBase({ id: 'charm',  slot: 'trinket', budget: 1 });
	I.defineBase({ id: 'amulet', slot: 'trinket', budget: 1 });
	I.defineBase({ id: 'relic',  slot: 'artifact', budget: 1 });

	/* ---------- the 11 family weapons ----------
	   Every player owns a common one of each. They also drop, at any rarity. */
	for (const [fam, grip, name, icon, special] of MELEE) {
		I.defineItem({
			id: 'starter_' + fam, base: 'melee:' + fam, family: fam,
			name: name, icon: icon, rarity: 'common', grip: grip,
			stats: {}, tags: ['starter', 'melee'], special: special, droppable: true,
			desc: 'Fights with the ' + name.toLowerCase() + ' moveset.'
		});
	}

	/* ---------- mythic ----------
	   Lightstep Blade: the old stats mapped onto the new attributes
	   (Power 25, Control 12, Spirit 8, Strength 10). Its rune boost is read by
	   Items.runeItemBoost. E: Lightstep — a dash through foes that leaves a light
	   anchor; B warps back to it. */
	I.defineItem({
		id: 'lightstep_blade', base: 'melee:sword', family: 'sword',
		name: 'Lightstep Blade', icon: '⚔️', rarity: 'mythic', grip: 'one',
		stats: { power: 25, control: 12, spirit: 8, strength: 10 },
		tags: ['mythic', 'special', 'melee'], special: 'lightstep',
		desc: 'A blade of severed light from Seraphel. E dashes through foes and leaves a light anchor; B warps back to it. Kinetic runes and weapon Reinforcement hit 35% harder while it is equipped.'
	});

	/* ---------- phase 3: magic items and the example items (docs/item-rework.md §7, §8) ----------
	   Magic items own a loadout (keys 1–5 while held). `techniques` decides what that loadout may use:
	   'all', a list, or nothing (raw energy only). Grants only work from that item's loadout.
	   Named items drop at their own rarity. */
	const N = (o) => I.defineItem(Object.assign({ droppable: true, tags: [] }, o, { tags: ['named'].concat(o.tags || []) }));

	N({ id: 'choirwood_staff', base: 'greatstaff', name: 'Choirwood Staff', icon: '🎶', rarity: 'epic', grip: 'two', family: 'staff',
		loadoutSize: 3, techniques: ['thermal', 'light'], grants: { techniquePoints: { light: 1 } }, active: 'choir_call',
		stats: { power: 6, spirit: 6 },
		desc: 'A staff grown from a singing tree. Its loadout uses Thermal and Light (+1 Light). E: Call.' });
	N({ id: 'grimoire_of_echoes', base: 'tome', name: 'Grimoire of Echoes', icon: '📖', rarity: 'legendary', grip: 'offhandOnly',
		loadoutSize: 4, techniques: 'all', abilities: ['echoes'], stats: { control: 8, spirit: 6 },
		desc: 'Every technique you know works from its pages. Every fifth spell is cast again for free at 60% size.' });
	N({ id: 'splinterwand', base: 'wand', name: 'Splinterwand', icon: '🪄', rarity: 'uncommon', grip: 'one',
		loadoutSize: 2, techniques: ['kinetic'], abilities: ['splinter'], stats: { power: 4 },
		desc: 'Kinetic only. Its spells fly as three pieces at 45% size.' });
	N({ id: 'cinder_rod', base: 'wand', name: 'Cinder Rod', icon: '🔥', rarity: 'rare', grip: 'one',
		loadoutSize: 2, techniques: ['thermal'], grants: { techniquePoints: { thermal: 2 } }, active: 'kindle', stats: { power: 6 },
		desc: 'Thermal only (+2 Thermal). E: Kindle — your next spell is 50% larger.' });
	N({ id: 'lantern_of_recall', base: 'lantern', name: 'Lantern of Recall', icon: '🏮', rarity: 'rare', grip: 'offhandOnly',
		loadoutSize: 1, techniques: [], active: 'lantern_recall', stats: { spirit: 5 },
		desc: 'Raw energy only. E: plant the lantern; E again within 6 s returns you to it and heals 10%.' });
	N({ id: 'bastion_shield', block: 0.3, base: 'shield', name: 'Bastion Shield', icon: '🛡️', rarity: 'rare', grip: 'offhandOnly',
		active: 'bastion_block', stats: { vitality: 8, magicDefence: 6 },
		desc: 'Held beside your main hand. Hold right click to block: 70% less damage from the front and almost no knockback. E (only when your main hand has no ability): hold to block without the mouse; blocking just as a projectile arrives reflects it.' });
	N({ id: 'ashfang_sword', base: 'melee:sword', family: 'sword', name: 'Ashfang Sword', icon: '🗡️', rarity: 'rare', grip: 'one',
		special: 'ember_rend', stats: { strength: 6 }, tags: ['melee'],
		desc: 'A blade with a smouldering edge. E: Ember Rend.' });
	N({ id: 'twinstar_gauntlets', base: 'melee:gauntlets', family: 'gauntlets', name: 'Twinstar Gauntlets', icon: '🥊', rarity: 'epic', grip: 'pair',
		special: 'meteor_leap', stats: { strength: 10 }, tags: ['melee'],
		desc: 'A pair that fights as one. E: Meteor Leap.' });
	N({ id: 'emberglass_hood', base: 'hood', name: 'Emberglass Hood', icon: '🎩', rarity: 'rare', visual: 'emberglass_hood',
		abilities: ['ember_hood'], stats: { power: 6, control: 4 },
		desc: 'Thermal spells are 10% larger.' });
	N({ id: 'pilgrims_robe', base: 'robe', name: 'Pilgrim\'s Robe', icon: '🥋', rarity: 'common', visual: 'pilgrims_robe',
		stats: { vitality: 8, spirit: 4 }, desc: 'Plain and warm.' });
	N({ id: 'stridewind_boots', base: 'boots', name: 'Stridewind Boots', icon: '👢', rarity: 'uncommon', visual: 'stridewind_boots',
		abilities: ['stridewind'], stats: { agility: 12 },
		desc: 'Dashing through an enemy refunds half the dash cooldown.' });
	N({ id: 'skyhook_greaves', base: 'greaves', name: 'Skyhook Greaves', icon: '🦿', rarity: 'rare', visual: 'skyhook_greaves',
		abilities: ['skyhook'], stats: { agility: 4 },
		desc: 'Jump again in the air; the second jump pushes a small Kinetic burst down.' });
	N({ id: 'stillwater_ring', base: 'ring', name: 'Stillwater Ring', icon: '💍', rarity: 'uncommon', tags: ['unique'],
		abilities: ['stillwater'], stats: {},
		desc: '+40% mana regen after standing still for 1 second.' });
	N({ id: 'hourglass_heart', base: 'relic', name: 'Hourglass Heart', icon: '⏳', rarity: 'legendary',
		abilities: ['hourglass'], stats: {},
		desc: 'Once every 90 s, a lethal hit leaves you at 1 health and slows time for 1.5 s.' });

	/* ---------- more named items ---------- */
	N({ id: 'riftfang', base: 'melee:daggers', family: 'daggers', name: 'Riftfang', icon: '', rarity: 'rare', grip: 'pair',
		special: 'riftstep', abilities: ['riftfang'], stats: { strength: 5, agility: 4 }, tags: ['melee'],
		desc: 'Dual daggers. Every sixth melee hit tears a small rift that damages nearby foes. E: Riftstep — dash a short way forward, leaving a rift where you started that bursts after 0.6 s.' });
	N({ id: 'borrowed_second', base: 'relic', name: 'The Borrowed Second', icon: '', rarity: 'epic',
		abilities: ['borrowed_second'], stats: { vitality: 5 },
		desc: 'Once every 30 s, taking damage while below 25% health slows time for 0.8 s. It buys a moment to react; it never prevents damage.' });
	N({ id: 'stormglass_orb', base: 'orb', name: 'Stormglass Orb', icon: '', rarity: 'rare', grip: 'one',
		loadoutSize: 2, techniques: ['kinetic', 'light'], active: 'overcharge', abilities: ['stormglass'], stats: { power: 5 },
		desc: 'Kinetic and Light only. Lightning spells (Kinetic and Light) are 15% larger. E: Overcharge — your next spell creates one additional, smaller projectile.' });
	N({ id: 'counterweight', block: 0.4, base: 'shield', name: 'The Counterweight', icon: '', rarity: 'rare', grip: 'offhandOnly',
		active: 'brace', stats: { vitality: 6, magicDefence: 4 },
		desc: 'Held beside your main hand. Hold right click to block: 60% less damage from the front and almost no knockback. Blocking a frontal hit takes 1 s off your main weapon\x27s special cooldown. E (only when your main hand has no ability): hold to brace.' });
	N({ id: 'afterimage_greaves', base: 'greaves', name: 'Afterimage Greaves', icon: '', rarity: 'epic', visual: 'afterimage_greaves',
		abilities: ['afterimage'], stats: { agility: 8, strength: 3 },
		desc: 'After you dash, your next melee hit within 1.5 s deals 20% more damage.' });
	N({ id: 'grimoire_of_reversal', base: 'tome', name: 'Grimoire of Reversal', icon: '', rarity: 'legendary', grip: 'offhandOnly',
		loadoutSize: 4, techniques: ['spatial', 'binding'], abilities: ['reversal'], stats: { control: 6 },
		desc: 'Spatial and Binding only. Every fifth spell is followed by an echo of itself that deals 40% of its damage. Echoes never echo.' });

	/* ---------- offensive, magic and defensive additions ---------- */
	N({ id: 'faultline', base: 'melee:greatsword', family: 'greatsword', name: 'Faultline', icon: '', rarity: 'legendary', grip: 'two',
		special: 'faultline', abilities: ['fracture'], stats: { strength: 8, vitality: 4 }, tags: ['melee'],
		desc: 'Every heavy attack stores 20% fracture energy (up to 100%). E: Faultline — release it as a wave along the ground that hits harder, and travels farther, the more is stored.' });
	N({ id: 'ring_of_the_last_cut', base: 'ring', name: 'Ring of the Last Cut', icon: '', rarity: 'epic', tags: ['unique'],
		abilities: ['last_cut'], stats: { strength: 6, agility: 4 },
		desc: 'Deal 15% more melee damage to enemies below 20% health.' });
	N({ id: 'graviton_chain', base: 'melee:chain', family: 'chain', name: 'Graviton Chain', icon: '', rarity: 'legendary', grip: 'one',
		special: 'collapse', stats: { strength: 6, control: 4 }, tags: ['melee'],
		desc: 'A chain weighted with a point of dense matter. E: Collapse — mark a spot at your cursor; after 0.7 s it pulls nearby enemies toward it and bursts.' });
	N({ id: 'eventide_wand', base: 'wand', name: 'Eventide Wand', icon: '', rarity: 'epic', grip: 'one',
		loadoutSize: 2, techniques: ['spatial', 'gravity'], abilities: ['eventide'], active: 'dusk_charge', stats: { power: 7, control: 4 },
		desc: 'Spatial and Gravity only. Spatial spells pull nearby enemies slightly toward their impact point. E: Dusk Charge — your next spell travels more slowly but deals 35% more damage.' });
	N({ id: 'crown_of_convergence', base: 'crown', name: 'Crown of Convergence', icon: '', rarity: 'legendary', visual: 'crown_of_convergence',
		abilities: ['convergence'], stats: { control: 6, spirit: 4 },
		desc: 'While a magic item is in your hand, +1 technique point to one technique that item explicitly permits (the one you have the most points in).' });
	N({ id: 'wisp_lantern', base: 'lantern', name: 'Wisp Lantern', icon: '', rarity: 'rare', grip: 'offhandOnly',
		loadoutSize: 1, techniques: [], active: 'lure', stats: { spirit: 4, control: 3 },
		desc: 'Raw energy only. E: Lure — place a wisp marker ahead of you; after a brief delay it draws nearby enemies toward it. The cooldown begins when the pull ends.' });
	N({ id: 'cloak_of_the_unseen', base: 'cloak', name: 'Cloak of the Unseen', icon: '', rarity: 'epic', visual: 'cloak_of_the_unseen',
		abilities: ['unseen'], stats: { agility: 7, vitality: 4 },
		desc: 'Taking damage grants 20% additional movement speed for 1.5 seconds, with a 10-second cooldown.' });
	N({ id: 'unbroken_seal', base: 'relic', name: 'The Unbroken Seal', icon: '', rarity: 'legendary',
		abilities: ['unbroken_seal'], stats: { vitality: 6 },
		desc: 'Once per 60 seconds, surviving a hit that leaves you below 15% health restores 8% of your maximum health.' });
	N({ id: 'seismic_fists', base: 'melee:gauntlets', family: 'gauntlets', name: 'Seismic Fists', icon: '', rarity: 'rare', grip: 'pair',
		special: 'aftershock', stats: { strength: 7, vitality: 3 }, tags: ['melee'],
		desc: 'Heavy paired gauntlets. E: Aftershock — your slam sends out a shockwave, then a second, weaker one 0.5 s later.' });

	/* ---------- the apprentice's clothes ----------
	   What the wizard wears by default is gear too: every player owns these and starts wearing them
	   (ItemMigrate.linkInnate grants them once). Take one off and the plain under-clothes show. */
	const STARTER_CLOTHES = [
		['apprentice_hat',   'hat',   'Apprentice Hat',   'The pointed blue hat of the academy, buckle polished.'],
		['apprentice_robe',  'robe',  'Apprentice Robe',  'The academy\'s blue robe with gold trim. It takes your cloth colour.'],
		['apprentice_boots', 'boots', 'Apprentice Boots', 'Tall brown boots, folded at the cuff.']
	];
	for (const [id, base, name, desc] of STARTER_CLOTHES) {
		I.defineItem({ id, base, name, icon: '', rarity: 'common', stats: {}, tags: ['starter', 'clothes'],
			droppable: false, visual: id, desc });
	}
	I.STARTER_CLOTHES = STARTER_CLOTHES.map(c => c[0]);

	/* Starter families in the order the Armoury lists them. */
	I.STARTER_FAMILIES = MELEE.map(m => m[0]);
})(typeof window !== 'undefined' ? window : globalThis);
