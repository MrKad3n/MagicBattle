/* =====================================================================
   ITEM SAVE MIGRATION — `itemSaveVersion: 1`. Spec: docs/item-rework.md §9.

   Runs once per save, from the inventory's loadState and from the game /
   cloud-save load. The pre-migration JSON is kept under
   `magicBattle_playerData_preItems` for rollback.
   ===================================================================== */
(function (global) {
	'use strict';

	const SAVE_KEY = 'magicBattle_playerData';
	const BACKUP_KEY = 'magicBattle_playerData_preItems';
	const VERSION = 1;

	/* Every old gear and gem id. Their entries are deleted by the migration. */
	const RETIRED = new Set([
		'absolute_frost_staff', 'absolute_zero_raiment', 'ancient_root_staff', 'ashen_pact', 'ashen_warcloak',
		'canopywalker_cloak', 'chrono_shard', 'cinderwood_wand', 'coalheart_charm', 'colossus_mantle',
		'crown_of_permafrost', 'crown_of_the_inferno', 'cryomancer_mantle', 'embercoil_staff', 'emberheart_ring',
		'eye_of_sylvaris', 'frostbound_vestments', 'frostglass_wand', 'frozen_hourglass', 'glacier_tear',
		'glowseed_charm', 'heart_of_the_caldera', 'heart_of_the_eternal_winter', 'icicle_pendant',
		'infernal_furnace_core', 'infernal_heartplate', 'magma_prism', 'magmaweave_mantle',
		'mantle_of_the_wild_hunt', 'mirror_of_still_water', 'mosswoven_cloak', 'permafrost_scepter',
		'pyroclast_staff', 'rimecaster', 'scorched_apprentice_robes', 'snowveil_robes', 'sporeheart',
		'sylvan_mantle', 'the_wild_pact', 'thornbranch_staff', 'thorncaller', 'treants_bark', 'verdant_prism',
		'vinebound_staff', 'void_nullification', 'volcanic_channeler', 'wispflower', 'worldroot_staff',
		// gems
		'ember_gem', 'cinder_gem', 'inferno_gem', 'rime_gem', 'still_gem', 'glacier_gem', 'root_gem', 'vine_gem',
		'spore_gem', 'precision_gem', 'reservoir_gem', 'bastion_gem', 'momentum_gem', 'execution_gem', 'phase_gem',
		'wild_gem', 'caldera_gem', 'permafrost_gem', 'worldroot_gem'
	]);
	const idOf = (e) => (typeof e === 'string' ? e : (e && e.itemId) || null);
	const isMagic = (sp) => !!(global.MagicEngine && MagicEngine.isMagicSpell(sp));
	const isWeaponSlot = (sp) => !!(sp && sp.kind === 'weapon' && typeof sp.weaponId === 'string');
	const magicCount = (spArr) => (spArr || []).filter(isMagic).length;

	/* Attribute points: Power and Control keep their values; Vitality, Agility and
	   Spirit start at 5; Defence and Mana Regen above their baselines are refunded
	   as points. Old saves set these as constants, so the refund is usually 0. */
	function attributesFrom(old) {
		const b = old.baseStats || {};
		const power = Number.isFinite(+b.magicPower) ? +b.magicPower : 10;
		const control = Number.isFinite(+b.magicControl) ? +b.magicControl : 5;
		const refund = Math.max(0, (+b.magicDefence || 8) - 8) + Math.max(0, Math.floor(((+b.manaRegen || 100) - 100) / 5));
		return {
			attributes: { power, control, strength: 0, vitality: 5, agility: 5, spirit: 5 },
			refund
		};
	}

	/* Named loadouts are gone: the only loadout is the innate one, and it is the
	   same array as `spells` (the spell library reads and writes through it). Call
	   this after every load of a migrated save. */
	function linkInnate(s) {
		if (!s) return;
		if (!Array.isArray(s.spells)) s.spells = new Array(5).fill(null);
		while (s.spells.length < 5) s.spells.push(null);
		if (s.spells.length > 5) s.spells.length = 5;
		s.loadouts = [{ name: 'Innate', type: 'standard', spells: s.spells }];
		// items saved before phase 2 get their rolled fields (budget, affixes, upgrade)
		if (global.Items) {
			for (const k of Object.keys(s.equipment || {})) if (s.equipment[k]) Items.normalize(s.equipment[k]);
			for (const e of s.inventory || []) if (Items.isInstance(e)) Items.normalize(e);
		}
		s.activeLoadoutIdx = 0;
		grantStarterClothes(s);
	}

	/* The apprentice's hat, robe and boots are items (item-data.js). Every save gets them once:
	   worn if that slot is empty, otherwise into the bag. */
	function grantStarterClothes(s) {
		const S = global.Items;
		if (!S || !S.STARTER_CLOTHES || s.starterClothes) return;
		if (!s.equipment) s.equipment = S.emptyEquipment ? S.emptyEquipment() : {};
		if (!Array.isArray(s.inventory)) s.inventory = [];
		for (const id of S.STARTER_CLOTHES) {
			const inst = S.createInstance(id);
			if (!inst) continue;
			const slot = S.def(id).slot;
			if (!s.equipment[slot]) s.equipment[slot] = inst;
			else s.inventory.push(inst);
		}
		s.starterClothes = 1;
	}

	function run(s) {
		if (!s || typeof s !== 'object') return false;
		if ((+s.itemSaveVersion || 0) >= VERSION) return false;
		const S = global.Items;
		const St = global.ItemStats;
		const R = global.ItemRunes;
		if (!S || !St) return false;

		try {
			if (!localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, JSON.stringify(s));
		} catch (e) {}

		const magic = [];       // rune spells found anywhere in the old save
		const seen = new Set();
		const addSpell = (sp) => {
			if (!isMagic(sp)) return;
			const fp = R ? R.spellFingerprint(sp) : JSON.stringify(sp);
			if (seen.has(fp)) return;
			seen.add(fp);
			magic.push(sp);
		};

		/* ---- the old hotbar ----
		   Slots 1–5 become the innate loadout. Every rune spell in the other slots,
		   the named loadouts and the transformation slots goes to the Spellbook.
		   Weapons in slots become owned weapon items. Engraved specials keep their
		   spell in the Spellbook. Magical items (compressed energy) are run-only and
		   are dropped. */
		const oldSlots = Array.isArray(s.spells) ? s.spells : [];
		for (const sp of oldSlots) if (isWeaponSlot(sp) && sp.engraved) addSpell(sp.engraved);
		for (const sp of oldSlots) if (isMagic(sp)) addSpell(sp);
		const innate = new Array(5).fill(null);
		for (let i = 0; i < 5; i++) if (isMagic(oldSlots[i])) innate[i] = oldSlots[i];
		for (const sp of (Array.isArray(s.transformSpells) ? s.transformSpells : [])) addSpell(sp);
		for (const ld of (Array.isArray(s.loadouts) ? s.loadouts : [])) {
			if (ld && Array.isArray(ld.spells)) for (const sp of ld.spells) addSpell(sp);
		}

		/* ---- equipment and inventory ---- */
		const eq = S.emptyEquipment();
		const oldEq = s.equipment || {};
		const oldInv = Array.isArray(s.inventory) ? s.inventory : [];
		const inv = [];

		// Lightstep Blade: into main if it was equipped, otherwise into the inventory
		let lightstepEquipped = false;
		for (const k of ['staff', 'robe', 'relic1', 'relic2']) if (idOf(oldEq[k]) === 'lightstep_blade') lightstepEquipped = true;
		if (lightstepEquipped) eq.main = S.createInstance('lightstep_blade');

		for (const e of oldInv) {
			if (!e) continue;
			const id = idOf(e);
			if (!id) continue;
			if (RETIRED.has(id)) continue;
			if (id === 'lightstep_blade') {
				if (!lightstepEquipped) inv.push(S.createInstance('lightstep_blade'));
				continue;
			}
			inv.push(e);
		}
		/* Every player gets the 11 common starter weapons. */
		const ownedFamilies = new Set(inv.filter(e => e && e.itemId && e.itemId.indexOf('starter_') === 0).map(e => e.itemId.slice(8)));
		for (const fam of S.STARTER_FAMILIES || []) {
			if (ownedFamilies.has(fam)) continue;
			const inst = S.createInstance('starter_' + fam);
			if (inst) inv.push(inst);
			ownedFamilies.add(fam);
		}

		/* ---- attributes and Technique Points ---- */
		const a = attributesFrom(s);
		const level = global.PlayerLevel && PlayerLevel.levelOf ? PlayerLevel.levelOf(s.xp || 0) : 1;
		const tp = St.techniquePoints(level);
		const mp = s.magicProfile || {};
		const spent = Object.keys(mp.allocations || {}).reduce((n, k) => n + (+mp.allocations[k] || 0), 0);
		if (spent > tp) mp.allocations = {};
		mp.techniquePoints = tp;
		s.magicProfile = mp;

		/* ---- write the new shape ---- */
		s.itemSaveVersion = VERSION;
		s.equipment = eq;
		s.inventory = inv;
		s.spells = innate;                 // the innate loadout: 5 spells
		s.spellbook = magic;               // every rune spell the player owned
		s.transformSpells = [];            // transformation slots were folded into the Spellbook
		linkInnate(s);                     // one named loadout, sharing the innate array
		s.attributes = a.attributes;
		s.attrSpent = 0;
		s.refundPoints = a.refund;
		s.mageClass = 'none';
		s.mageClass2 = 'none';
		delete s.gearCollection;
		delete s.baseStats;
		return true;
	}

	global.ItemMigrate = {
		VERSION, SAVE_KEY, BACKUP_KEY, RETIRED,
		run, linkInnate,
		/* Load, migrate if needed, save. Returns the save object (or null). */
		loadAndMigrate() {
			try {
				const raw = localStorage.getItem(SAVE_KEY);
				if (!raw) return null;
				const s = JSON.parse(raw);
				if (run(s)) localStorage.setItem(SAVE_KEY, JSON.stringify(s));
				return s;
			} catch (e) { return null; }
		}
	};
})(typeof window !== 'undefined' ? window : globalThis);
