/* =====================================================================
   ITEM STATS — attributes, diminishing returns, derived numbers and
   Technique Points. Spec: docs/item-rework.md §6.

   Six attributes. Each level gives 3 attribute points (plus any refunds
   from the save migration). Gear adds on top of the attributes.
   ===================================================================== */
(function (global) {
	'use strict';

	const ATTRIBUTES = ['power', 'control', 'strength', 'vitality', 'agility', 'spirit'];
	const START = { power: 10, control: 5, strength: 0, vitality: 5, agility: 5, spirit: 5 };
	const POINTS_PER_LEVEL = 3;
	/* Secondary stats that only gear or affixes provide. Defence keeps its old
	   baseline so existing combat numbers do not move. */
	const DEFENCE_BASE = 8;

	/* Diminishing returns: full value to 60, ×0.6 from 60 to 100, ×0.35 above 100. */
	function effective(x) {
		x = Math.max(0, Number(x) || 0);
		if (x <= 60) return x;
		if (x <= 100) return 60 + 0.6 * (x - 60);
		return 84 + 0.35 * (x - 100);
	}

	/* Technique Points: 4 base, +1 at level 10, +1 at 25, +1 at 50 (7 from levels). */
	function techniquePoints(level) {
		const L = Math.max(1, Math.floor(Number(level) || 1));
		let tp = 4;
		if (L >= 10) tp++;
		if (L >= 25) tp++;
		if (L >= 50) tp++;
		return tp;
	}

	/* Attribute points earned over a whole career (refunds included). */
	function pointsEarned(level, refund) {
		const L = Math.max(1, Math.floor(Number(level) || 1));
		return POINTS_PER_LEVEL * (L - 1) + Math.max(0, Math.floor(Number(refund) || 0));
	}

	/* Points still to spend. `attrSpent` counts only points spent in the new
	   system, so a migrated save keeps its old Power / Control values. */
	function unspentPoints(state, level) {
		const s = state || {};
		return pointsEarned(level, s.refundPoints) - Math.max(0, Math.floor(Number(s.attrSpent) || 0));
	}

	function baseAttributes(state) {
		const src = (state && state.attributes) || {};
		const out = {};
		for (const k of ATTRIBUTES) out[k] = Number.isFinite(Number(src[k])) ? Number(src[k]) : START[k];
		return out;
	}

	/* Spend one point on an attribute. Returns true when it happened. */
	function spendPoint(state, level, attr) {
		if (!state || ATTRIBUTES.indexOf(attr) < 0) return false;
		if (unspentPoints(state, level) <= 0) return false;
		state.attributes = baseAttributes(state);
		state.attributes[attr] += 1;
		state.attrSpent = (Math.max(0, Math.floor(Number(state.attrSpent) || 0))) + 1;
		return true;
	}

	/* Free respec (Sandbox only, or paid elsewhere by the caller). */
	function respec(state) {
		if (!state) return;
		state.attributes = Object.assign({}, START);
		state.attrSpent = 0;
	}

	/* Derived sheet. `gear` is the summed stat bonuses from equipped items.
	   `opts.sandboxBonus` adds the Sandbox "+100 to all attributes" switch. */
	function compute(state, level, gear, opts) {
		gear = gear || {};
		opts = opts || {};
		const base = baseAttributes(state);
		const bonus = opts.sandboxBonus ? 100 : 0;
		const raw = {};
		for (const k of ATTRIBUTES) raw[k] = base[k] + bonus + (gear[k] || 0);
		const E = {};
		for (const k of ATTRIBUTES) E[k] = effective(raw[k]);

		const defence = DEFENCE_BASE + (gear.magicDefence || 0);
		const moveBonus = Math.min(0.30, 0.004 * E.agility);
		const attackBonus = Math.min(0.40, 0.005 * E.agility);
		const manaRegen = 100 + 4 * E.spirit + (gear.manaRegen || 0);

		return {
			// attributes (effective value after diminishing returns)
			magicPower: E.power,
			magicControl: E.control,
			strength: E.strength,
			vitality: E.vitality,
			agility: E.agility,
			spirit: E.spirit,
			// raw values, for the stat sheet
			raw: raw,
			// derived numbers
			magicDefence: defence,
			manaRegen: manaRegen,
			moveSpeedBonus: moveBonus,
			attackSpeedBonus: attackBonus,
			maxHealth: (500 + 15 * E.vitality + 12 * defence) * 1.5,
			// gear secondary stats, passed through for the bus
			secondary: {
				ward: gear.ward || 0, crit: gear.crit || 0, critDamage: gear.critDamage || 0,
				cooldownReduction: gear.cooldownReduction || 0, lifesteal: gear.lifesteal || 0,
				summonPower: gear.summonPower || 0, summonCap: gear.summonCap || 0, loadoutSlots: gear.loadoutSlots || 0
			},
			techniquePoints: techniquePoints(level)
		};
	}

	/* Sum the stat bonuses of a list of item instances. */
	function sumGear(instances) {
		const out = {};
		for (const inst of instances || []) {
			if (!inst || !inst.stats) continue;
			for (const k of Object.keys(inst.stats)) {
				const v = Number(inst.stats[k]);
				if (Number.isFinite(v)) out[k] = (out[k] || 0) + v;
			}
		}
		return out;
	}

	/* Player level from the save's xp (PlayerLevel is the source of truth). */
	function levelOf(state) {
		const xp = (state && state.xp) || 0;
		return (global.PlayerLevel && global.PlayerLevel.levelOf) ? global.PlayerLevel.levelOf(xp) : 1;
	}

	/* The whole derived sheet for a save: attributes, equipped gear and level.
	   Every page calls this so the numbers match everywhere. */
	function forState(state, opts) {
		const I = global.Items;
		const gear = sumGear(I ? I.equippedInstances(state && state.equipment) : []);
		return compute(state || {}, levelOf(state), gear, opts);
	}

	global.ItemStats = {
		ATTRIBUTES, START, POINTS_PER_LEVEL, DEFENCE_BASE,
		effective, techniquePoints, pointsEarned, unspentPoints,
		baseAttributes, spendPoint, respec, compute, sumGear, levelOf, forState
	};
})(typeof window !== 'undefined' ? window : globalThis);
