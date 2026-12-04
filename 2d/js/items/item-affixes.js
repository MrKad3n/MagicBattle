/* =====================================================================
   ITEM AFFIXES, LEVELS, DROPS AND UPGRADES. Spec: docs/item-rework.md §3, §11 (phase 2).

   - Item level comes from where the item dropped (the enemy's level, or the
     player's level for chests). The base budget grows with item level and rarity.
   - Rarity sets the number of affixes: common 0–1 · uncommon 1–2 · rare 2–3
     (sometimes a unique ability) · epic 3–4 (always one) · legendary 4 (a signature).
   - Upgrading spends ingredients + gold to raise an item to +10 (+8% per level);
     one affix can be rerolled; salvaging turns an item back into ingredients.
   ===================================================================== */
(function (global) {
	'use strict';

	const I = global.Items;
	if (!I) return;

	const RAR = {
		common:    { mult: 1.00, affixes: [0, 1], weight: 52, cost: 1,   salvage: [['arcane_dust', 2]] },
		uncommon:  { mult: 1.15, affixes: [1, 2], weight: 30, cost: 1.5, salvage: [['arcane_dust', 3], ['ice_crystal', 1]] },
		rare:      { mult: 1.30, affixes: [2, 3], weight: 13, cost: 2,   salvage: [['arcane_dust', 4], ['shadow_essence', 1]] },
		epic:      { mult: 1.50, affixes: [3, 4], weight: 4,  cost: 3,   salvage: [['arcane_dust', 5], ['shadow_essence', 1], ['dragon_scale', 1]] },
		legendary: { mult: 1.75, affixes: [4, 4], weight: 1,  cost: 4,   salvage: [['arcane_dust', 6], ['dragon_scale', 1], ['starlight_dew', 1]] },
		mythic:    { mult: 2.00, affixes: [0, 0], weight: 0,  cost: 5,   salvage: [] }
	};
	I.RARITY_INFO = RAR;

	/* ---------- affixes: rolled stat lines, by slot and tags ----------
	   value = random in range × (1 + 0.05 × (item level − 1)), rounded. */
	const A = (id, label, stat, range, slots, tags, weight) => I.defineAffix({ id, label, stat, range, slots, tags: tags || [], weight: weight || 10 });
	const ANY = ['hand', 'head', 'body', 'feet', 'trinket', 'artifact'];
	A('of_might',     '+{v} Strength',          'strength',          [2, 5],   ANY, [], 12);
	A('of_power',     '+{v} Power',             'power',             [2, 5],   ANY, [], 10);
	A('of_focus',     '+{v} Control',           'control',           [1, 4],   ANY, [], 8);
	A('of_vigour',    '+{v} Vitality',          'vitality',          [2, 5],   ANY, [], 10);
	A('of_swiftness', '+{v} Agility',           'agility',           [2, 5],   ANY, [], 10);
	A('of_spirit',    '+{v} Spirit',            'spirit',            [2, 5],   ANY, [], 10);
	A('keen',         '+{v}% weapon damage',    'weaponDamage',      [4, 10],  ['hand'], ['melee'], 14);
	A('precise',      '+{v}% crit chance',      'crit',              [2, 5],   ['hand', 'trinket', 'head'], [], 9);
	A('brutal',       '+{v}% crit damage',      'critDamage',        [10, 25], ['hand', 'trinket'], [], 7);
	A('thirsting',    '+{v}% lifesteal',        'lifesteal',         [1, 3],   ['hand', 'trinket'], [], 5);
	A('tempered',     '−{v}% special cooldown', 'cooldownReduction', [3, 8],   ['hand', 'head', 'trinket', 'artifact'], [], 7);
	A('quick',        '+{v}% attack speed',     'attackSpeed',       [3, 8],   ['hand', 'feet', 'trinket'], [], 7);
	A('warding',      '+{v} Defence',           'magicDefence',      [2, 6],   ['head', 'body', 'feet', 'hand'], [], 8);
	A('flowing',      '+{v} mana regen',        'manaRegen',         [5, 15],  ['body', 'trinket', 'artifact'], [], 6);

	const rnd = (a, b) => a + Math.random() * (b - a);
	const pick = (list, wf) => {
		const total = list.reduce((s, x) => s + wf(x), 0);
		let r = Math.random() * total;
		for (const x of list) { r -= wf(x); if (r <= 0) return x; }
		return list[list.length - 1] || null;
	};
	function affixValue(a, ilvl) {
		return Math.max(1, Math.round(rnd(a.range[0], a.range[1] + 0.999) * (1 + 0.05 * (Math.max(1, ilvl) - 1))));
	}
	/* Affixes that may roll on this item (filtered by slot and tags), minus those it already has. */
	function affixPool(inst) {
		const d = I.def(inst.itemId);
		if (!d) return [];
		const have = new Set((inst.affixes || []).map(x => x.id));
		return I.allAffixes().filter(a => !have.has(a.id) && a.slots.indexOf(d.slot) >= 0 && (!a.tags.length || a.tags.every(t => (d.tags || []).indexOf(t) >= 0)));
	}
	function rollAffix(inst) {
		const a = pick(affixPool(inst), x => x.weight);
		return a ? { id: a.id, value: affixValue(a, inst.ilvl) } : null;
	}
	function affixText(line) {
		const a = I.affix(line.id);
		return a ? a.label.replace('{v}', line.value) : line.id;
	}

	/* ---------- base budget: what the item gives before affixes ----------
	   Weapons: weapon damage %, and a little Strength. Other gear: a main attribute. */
	function budget(d, ilvl, rarity) {
		const m = (RAR[rarity] || RAR.common).mult, L = Math.max(1, ilvl) - 1;
		if (!d) return {};
		if (d.slot === 'hand' && (d.tags || []).indexOf('melee') >= 0) {
			const out = {};
			const wd = Math.round(L * 0.8 * m);
			if (wd) out.weaponDamage = wd;
			const st = Math.round(L * 0.25 * m);
			if (st) out.strength = st;
			return out;
		}
		const main = { head: 'control', body: 'vitality', feet: 'agility', trinket: 'spirit', artifact: 'power', hand: 'power' }[d.slot] || 'power';
		const v = Math.round((2 + L * 0.4) * m);
		return v ? { [main]: v } : {};
	}

	/* ---------- unique abilities by rarity ---------- */
	const UNIQUE_POOL = () => I.allAbilityIds ? I.allAbilityIds('unique') : [];
	const SIGNATURE_POOL = () => I.allAbilityIds ? I.allAbilityIds('signature') : [];

	/* A new instance of an item with a rolled rarity, item level, budget, affixes and ability. */
	function rollInstance(itemId, opts) {
		opts = opts || {};
		const d = I.def(itemId);
		if (!d) return null;
		const rarity = opts.rarity || d.rarity;
		const ilvl = Math.max(1, Math.round(opts.ilvl || 1));
		const inst = I.createInstance(itemId, { ilvl, rarity, base: budget(d, ilvl, rarity) });
		if (rarity === 'mythic') return inst;
		const info = RAR[rarity] || RAR.common;
		const n = Math.round(rnd(info.affixes[0], info.affixes[1]));
		for (let i = 0; i < n; i++) { const a = rollAffix(inst); if (a) inst.affixes.push(a); }
		let ab = null;
		if ((d.tags || []).indexOf('named') >= 0) ab = null;      // named items carry their own abilities
		else if (rarity === 'legendary') ab = pick(SIGNATURE_POOL(), () => 1);
		else if (rarity === 'epic' || (rarity === 'rare' && Math.random() < 0.3)) ab = pick(UNIQUE_POOL(), () => 1);
		if (ab && inst.abilities.indexOf(ab) < 0) inst.abilities.push(ab);
		return I.recalc(inst);
	}

	/* A random drop. `better` (rare chests, elites) and `boss` lift the rarity. */
	function rollRarity(opts) {
		const list = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
		const lift = (opts && opts.boss) ? 3 : (opts && opts.better) ? 1.8 : 1;
		let r = pick(list, x => RAR[x].weight * (x === 'common' ? 1 / lift : Math.pow(lift, list.indexOf(x))));
		if (opts && opts.boss && list.indexOf(r) < 2) r = 'rare';
		return r;
	}
	/* A random drop: usually a family weapon at a rolled rarity; one in four is a named item (at its own
	   rarity, weighted by how rare it is). `better` and `boss` lift the odds. */
	function rollDrop(opts) {
		opts = opts || {};
		const pool = I.allDefs().filter(d => d.droppable);
		const named = pool.filter(d => (d.tags || []).indexOf('named') >= 0);
		const family = pool.filter(d => (d.tags || []).indexOf('named') < 0);
		if (named.length && (Math.random() < 0.25 || !family.length)) {
			const lift = opts.boss ? 3 : opts.better ? 1.8 : 1;
			const d = pick(named, x => (RAR[x.rarity] || RAR.common).weight * (x.rarity === 'common' ? 1 / lift : lift));
			return rollInstance(d.id, { ilvl: opts.ilvl, rarity: d.rarity });
		}
		if (!family.length) return null;
		const d = family[Math.floor(Math.random() * family.length)];
		return rollInstance(d.id, { ilvl: opts.ilvl, rarity: rollRarity(opts) });
	}

	/* ---------- paying with gold and ingredients ---------- */
	function countOf(state, itemId) {
		const e = (state.inventory || []).find(x => x && x.itemId === itemId && !x.uid);
		return e ? e.qty || 0 : 0;
	}
	function canPay(state, cost) {
		if (!state || !cost) return false;
		if ((state.gold || 0) < (cost.gold || 0)) return false;
		return (cost.items || []).every(([id, q]) => countOf(state, id) >= q);
	}
	function pay(state, cost) {
		if (!canPay(state, cost)) return false;
		state.gold = (state.gold || 0) - (cost.gold || 0);
		for (const [id, q] of cost.items || []) {
			const idx = state.inventory.findIndex(x => x && x.itemId === id && !x.uid);
			state.inventory[idx].qty -= q;
			if (state.inventory[idx].qty <= 0) state.inventory.splice(idx, 1);
		}
		return true;
	}
	function give(state, items) {
		for (const [id, q] of items) {
			const e = state.inventory.find(x => x && x.itemId === id && !x.uid);
			if (e) e.qty += q; else state.inventory.push({ itemId: id, qty: q });
		}
	}

	/* ---------- upgrading, rerolling, salvaging ---------- */
	function upgradeCost(inst) {
		const u = inst.upgrade || 0;
		if (u >= I.MAX_UPGRADE) return null;
		const c = (RAR[I.rarityOf(inst)] || RAR.common).cost;
		const items = [['arcane_dust', 2 + u]];
		if (u >= 3) items.push(['shadow_essence', 1]);
		if (u >= 6) items.push(['dragon_scale', 1]);
		if (u >= 9) items.push(['starlight_dew', 1]);
		return { gold: Math.round(60 * (u + 1) * c), items };
	}
	function upgradeItem(state, inst) {
		const cost = upgradeCost(inst);
		if (!cost || !pay(state, cost)) return false;
		inst.upgrade = (inst.upgrade || 0) + 1;
		I.recalc(inst);
		return true;
	}
	function rerollCost(inst) {
		const c = (RAR[I.rarityOf(inst)] || RAR.common).cost;
		return { gold: Math.round(150 * c), items: [['void_shard', 1]] };
	}
	/* Reroll one affix (by index) into a new line: another affix, or the same one with a new value. */
	function rerollAffix(state, inst, idx) {
		if (!inst.affixes || !inst.affixes[idx]) return false;
		if (!pay(state, rerollCost(inst))) return false;
		const old = inst.affixes.splice(idx, 1)[0];
		const fresh = rollAffix(inst) || { id: old.id, value: affixValue(I.affix(old.id), inst.ilvl) };
		inst.affixes.splice(idx, 0, fresh);
		I.recalc(inst);
		return true;
	}
	function salvageYield(inst) {
		const r = I.rarityOf(inst);
		if (r === 'mythic') return null;      // mythics can't be broken down
		const out = (RAR[r] || RAR.common).salvage.map(x => x.slice());
		if (inst.upgrade) out.push(['arcane_dust', inst.upgrade * 2]);
		return out;
	}
	function salvageItem(state, inst) {
		const y = salvageYield(inst);
		if (!y) return false;
		const idx = state.inventory.findIndex(x => x && x.uid === inst.uid);
		if (idx < 0) return false;
		state.inventory.splice(idx, 1);
		give(state, y);
		return true;
	}

	Object.assign(I, {
		budget, rollInstance, rollDrop, rollRarity, rollAffix, affixText, affixPool,
		canPay, pay, give, countOf,
		upgradeCost, upgradeItem, rerollCost, rerollAffix, salvageYield, salvageItem
	});
})(typeof window !== 'undefined' ? window : globalThis);
