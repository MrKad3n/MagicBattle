/* =====================================================================
   ITEM CORE — registry, instances, equipment slots and grips, stances,
   and the event bus. Spec: docs/item-rework.md §2, §3, §10.

   `Items` replaces the old `GearRuntime`. The query hooks below fold the
   equipped items' abilities and secondary stats into numbers the game asks
   for (damage, crit, lifesteal, cooldowns). Abilities on a hand item only
   act while that hand is the active stance; armour, trinkets and the
   artifact always act.
   ===================================================================== */
(function (global) {
	'use strict';

	/* ---------- registry ---------- */
	const bases = {};      // id -> base (what kind of thing it is)
	const defs = {};       // id -> item definition (a named item, e.g. Lightstep Blade)
	const abilities = {};  // id -> ability (hooks for the bus)
	const affixes = {};    // id -> affix (a rolled stat line)

	/* Slot keys on the player. Hands: main, off. */
	const SLOT_KEYS = ['main', 'off', 'head', 'body', 'feet', 'trinket1', 'trinket2', 'artifact'];
	const HAND_SLOTS = ['main', 'off'];
	const SLOT_FOR_KIND = { hand: HAND_SLOTS, head: ['head'], body: ['body'], feet: ['feet'], trinket: ['trinket1', 'trinket2'], artifact: ['artifact'] };

	/* Rarities, weakest first. */
	const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
	const RARITY_COLORS = { common: '#cfd6e0', uncommon: '#5fd16b', rare: '#4aa3ff', epic: '#b36bff', legendary: '#ffb02e', mythic: '#ff5d8f' };
	const MAX_UPGRADE = 10;

	/* One stance switch takes 0.25 s; no cast and swap in the same frame. */
	const SWITCH_FRAMES = 15;

	function defineBase(b) {
		bases[b.id] = Object.assign({ slot: 'hand', grip: 'one', family: null, magic: false, loadoutSize: 0, budget: 1 }, b);
		return bases[b.id];
	}
	function defineItem(d) {
		const base = bases[d.base] || null;
		defs[d.id] = Object.assign({
			rarity: 'common', slot: base ? base.slot : 'hand', grip: d.grip || (base && base.grip) || 'one',
			magic: !!(base && base.magic), loadoutSize: (base && base.loadoutSize) || 0,
			stats: {}, abilities: [], techniques: [], grants: null, tags: [], icon: '', name: d.id,
			special: null, active: null, droppable: false
		}, d);
		return defs[d.id];
	}
	function defineAbility(a) {
		abilities[a.id] = Object.assign({ kind: 'passive', params: {}, hooks: {}, name: a.id, desc: '' }, a);
		return abilities[a.id];
	}
	function defineAffix(a) {
		affixes[a.id] = Object.assign({ slots: ['hand'], tags: [], weight: 10, stat: null, range: [1, 1], label: a.id }, a);
		return affixes[a.id];
	}
	function def(id) { return defs[id] || null; }
	function base(id) { return bases[id] || null; }
	function ability(id) { return abilities[id] || null; }
	function affix(id) { return affixes[id] || null; }
	function isItem(id) { return !!defs[id]; }
	function allDefs() { return Object.keys(defs).map(k => defs[k]); }
	function allAffixes() { return Object.keys(affixes).map(k => affixes[k]); }
	/* Ability ids of a tier ('unique' rolls on rare/epic items, 'signature' on legendaries). */
	function allAbilityIds(tier) { return Object.keys(abilities).filter(k => abilities[k].tier === tier); }

	/* ---------- instances ---------- */
	function uid(prefix) {
		return (prefix || 'i') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
	}
	/* An instance is one owned copy:
	   { uid, itemId, ilvl, rarity, base (rolled budget stats), affixes: [{id, value}],
	     abilities, upgrade, stats (the totals, recomputed by recalc), loadout } */
	function createInstance(itemId, opts) {
		const d = def(itemId);
		if (!d) return null;
		opts = opts || {};
		const inst = {
			uid: opts.uid || uid('i'),
			itemId: itemId,
			ilvl: opts.ilvl || 1,
			rarity: opts.rarity || d.rarity,
			base: Object.assign({}, opts.base || {}),
			affixes: (opts.affixes || []).map(a => ({ id: a.id, value: a.value })),
			abilities: (opts.abilities || d.abilities || []).slice(),
			upgrade: Math.max(0, Math.min(MAX_UPGRADE, opts.upgrade || 0)),
			stats: {},
			// magic items own a loadout of spells (phase 3); everything else has none
			loadout: d.magic ? (opts.loadout ? opts.loadout.slice(0, d.loadoutSize) : new Array(d.loadoutSize).fill(null)) : null,
			qty: 1
		};
		recalc(inst);
		return inst;
	}
	/* Upgrades raise every number on the item by 8% per level. */
	function upgradeMult(inst) { return 1 + 0.08 * ((inst && inst.upgrade) || 0); }
	/* Recompute an instance's stat totals: item stats + rolled budget + affixes, scaled by its upgrade. */
	function recalc(inst) {
		if (!inst) return inst;
		const d = def(inst.itemId);
		const out = {};
		const add = (k, v) => { v = Number(v); if (Number.isFinite(v) && v) out[k] = (out[k] || 0) + v; };
		for (const k of Object.keys((d && d.stats) || {})) add(k, d.stats[k]);
		for (const k of Object.keys(inst.base || {})) add(k, inst.base[k]);
		for (const a of inst.affixes || []) { const A = affix(a.id); if (A && A.stat) add(A.stat, a.value); }
		const m = upgradeMult(inst);
		for (const k of Object.keys(out)) out[k] = Math.round(out[k] * m);
		inst.stats = out;
		return inst;
	}
	function rarityOf(inst) {
		if (!inst) return 'common';
		const d = def(inst.itemId);
		return inst.rarity || (d && d.rarity) || 'common';
	}
	function displayName(inst) {
		const d = inst && def(inst.itemId);
		if (!d) return 'Unknown item';
		return d.name + (inst.upgrade ? ' +' + inst.upgrade : '');
	}
	function isInstance(o) { return !!(o && typeof o === 'object' && o.uid && o.itemId); }

	/* Add every item definition to a legacy item table (the pages' ITEM_DB), so
	   names, icons and rarities resolve the same way they did for gear. */
	function mergeInto(db) {
		for (const id of Object.keys(defs)) {
			const d = defs[id];
			db[id] = {
				id: id, name: d.name, icon: d.icon, rarity: d.rarity, type: d.slot,
				grip: d.grip, stats: Object.assign({}, d.stats || {}), desc: d.desc || '', tags: d.tags || [], gear: true
			};
		}
		return db;
	}

	/* ---------- equipment ---------- */
	/* Accepts an instance or a bare item id (old saves) and returns an instance. */
	function resolve(raw) {
		if (!raw) return null;
		if (typeof raw === 'string') return createInstance(raw);
		if (isInstance(raw)) return raw;
		if (raw.itemId) return createInstance(raw.itemId, raw);
		return null;
	}
	/* Saves from before phase 2 have no base / affixes / upgrade on their items: fill them in. */
	function normalize(inst) {
		if (!isInstance(inst) || !def(inst.itemId)) return inst;
		if (!inst.base) inst.base = {};
		if (!Array.isArray(inst.affixes)) inst.affixes = [];
		if (!(inst.upgrade >= 0)) inst.upgrade = 0;
		if (!inst.rarity) inst.rarity = def(inst.itemId).rarity;
		if (!inst.ilvl) inst.ilvl = 1;
		const d = def(inst.itemId);
		if (d.magic) {
			if (!Array.isArray(inst.loadout)) inst.loadout = [];
			while (inst.loadout.length < d.loadoutSize) inst.loadout.push(null);
			if (inst.loadout.length > d.loadoutSize) inst.loadout.length = d.loadoutSize;
		}
		return recalc(inst);
	}
	function emptyEquipment() {
		const e = {};
		for (const k of SLOT_KEYS) e[k] = null;
		return e;
	}
	/* Hand items that fill both hands. */
	function isTwoHanded(inst) {
		const d = inst && def(inst.itemId);
		return !!d && (d.grip === 'two' || d.grip === 'pair');
	}
	function mainIsMerged(equipment) {
		return isTwoHanded(equipment && equipment.main);
	}
	/* A shield in the offhand is held at the same time as the main-hand item (never with a two-handed one): it always acts, has no stance of its own,
	   and holding right click blocks with it (melee-duel.js). */
	function isShield(inst) { const d = inst && def(inst.itemId); return !!d && d.base === "shield"; }
	function shieldItem(equipment) {
		const eq = equipment || eqNow();
		return eq && isShield(eq.off) && !mainIsMerged(eq) ? eq.off : null;
	}
	function equippedList(equipment) {
		const out = [];
		for (const k of SLOT_KEYS) if (equipment && equipment[k]) out.push({ slot: k, inst: equipment[k] });
		return out;
	}
	function equippedInstances(equipment) {
		return equippedList(equipment).map(x => x.inst);
	}
	function hasEquipped(equipment, itemId) {
		return equippedInstances(equipment).some(i => i.itemId === itemId);
	}

	/* Which slot an item may go to, given its base. Returns the candidate slot keys. */
	function slotsFor(inst) {
		const d = inst && def(inst.itemId);
		if (!d) return [];
		const cands = (SLOT_FOR_KIND[d.slot] || []).slice();
		if (d.grip === 'offhandOnly') return cands.filter(k => k === 'off');
		if (d.grip === 'mainOnly') return cands.filter(k => k === 'main');
		return cands;
	}

	/* Equip an instance into a slot. Mutates `equipment`. Returns
	   { ok, displaced: [instances bumped out], reason }. */
	function equip(equipment, inst, slotKey) {
		const fail = (reason) => ({ ok: false, displaced: [], reason });
		if (!equipment || !isInstance(inst)) return fail('not an item');
		if (slotsFor(inst).indexOf(slotKey) < 0) return fail('does not fit that slot');
		const d = def(inst.itemId);
		const displaced = [];
		const put = (k, v) => { if (equipment[k]) displaced.push(equipment[k]); equipment[k] = v; };

		if (d.slot === 'hand') {
			if (isTwoHanded(inst)) {
				// both hands: the item sits in main and the offhand must be empty
				put('main', null);
				put('off', null);
				equipment.main = inst;
				return { ok: true, displaced, reason: null };
			}
			// one-handed into main or off; a two-handed main is moved out first
			if (mainIsMerged(equipment)) { displaced.push(equipment.main); equipment.main = null; }
			put(slotKey, inst);
			return { ok: true, displaced, reason: null };
		}
		// a unique trinket can't be worn twice
		if (d.slot === 'trinket' && (d.tags || []).indexOf('unique') >= 0) {
			const other = slotKey === 'trinket1' ? 'trinket2' : 'trinket1';
			if (equipment[other] && equipment[other].itemId === inst.itemId) return fail('unique: you already wear one');
		}
		put(slotKey, inst);
		return { ok: true, displaced, reason: null };
	}

	/* Take the item out of a slot. Returns the instance or null. */
	function unequip(equipment, slotKey) {
		if (!equipment || !equipment[slotKey]) return null;
		const inst = equipment[slotKey];
		equipment[slotKey] = null;
		return inst;
	}

	/* ---------- stances ----------
	   One stance is active: 'main' (main-hand item), 'off' (offhand item) or
	   'innate' (empty hands, the innate loadout of 5 spells). */
	const stance = { current: 'innate', lastHand: 'main', switchFrames: 0 };

	/* Hand stances that exist for this equipment. A two-handed item is one stance. */
	function handStances(equipment) {
		const out = [];
		if (equipment && equipment.main) out.push('main');
		if (equipment && equipment.off && !mainIsMerged(equipment) && !isShield(equipment.off)) out.push("off");
		return out;
	}
	function swapping() { return stance.switchFrames > 0; }
	function tickSwitch() { if (stance.switchFrames > 0) stance.switchFrames--; }
	function setStance(next) {
		if (stance.current === next) return false;
		stance.current = next;
		if (next !== 'innate') stance.lastHand = next;
		stance.switchFrames = SWITCH_FRAMES;
		return true;
	}
	/* Q: cycle main ↔ off, skipping empty and merged hands. From innate, go to the last hand. */
	function cycleHand(equipment) {
		const hands = handStances(equipment);
		if (!hands.length) return { ok: false, stance: stance.current };
		if (stance.current === 'innate') { setStance(hands.indexOf(stance.lastHand) >= 0 ? stance.lastHand : hands[0]); return { ok: true, stance: stance.current }; }
		const i = hands.indexOf(stance.current);
		setStance(hands[(i + 1) % hands.length]);
		return { ok: true, stance: stance.current };
	}
	/* F: toggle innate ↔ the last hand stance. */
	function toggleInnate(equipment) {
		if (stance.current === 'innate') {
			const hands = handStances(equipment);
			if (!hands.length) return { ok: false, stance: 'innate' };
			setStance(hands.indexOf(stance.lastHand) >= 0 ? stance.lastHand : hands[0]);
			return { ok: true, stance: stance.current };
		}
		setStance('innate');
		return { ok: true, stance: 'innate' };
	}
	/* The item in the active hand stance, or null. */
	function activeHandItem(equipment) {
		equipment = equipment || eqNow();
		if (stance.current === 'main') return equipment ? equipment.main : null;
		if (stance.current === 'off') return equipment ? equipment.off : null;
		return null;
	}
	/* Keep the stance valid when equipment changes. */
	function repairStance(equipment) {
		if (stance.current === 'innate') return;
		const hands = handStances(equipment);
		if (hands.indexOf(stance.current) >= 0) return;
		stance.current = 'innate';
	}

	/* ---------- where the equipment lives ----------
	   The pages keep the save in a `let`, so they hand the bus a getter. */
	let source = null;
	function eqNow() {
		try { return typeof source === 'function' ? source() : source; } catch (e) { return null; }
	}
	/* Things the bus can ask the game to do (heal the player, show a number). */
	const host = { heal: null, say: null };

	/* Items whose abilities act right now: every non-hand slot, plus the hand in use. */
	function actingList(equipment) {
		const eq = equipment || eqNow();
		return equippedList(eq).filter(x => (x.slot !== "main" && x.slot !== "off") || x.slot === stance.current || (x.slot === "off" && isShield(x.inst) && !mainIsMerged(eq)));
	}
	/* Secondary stats of the acting items (crit, lifesteal, cooldown reduction, attack speed …). */
	function secondary(equipment) {
		const out = {};
		for (const { inst } of actingList(equipment)) for (const k of ['crit', 'critDamage', 'lifesteal', 'cooldownReduction', 'attackSpeed', 'ward', 'weaponDamage']) {
			const v = inst.stats && inst.stats[k];
			if (v) out[k] = (out[k] || 0) + v;
		}
		return out;
	}

	/* An item's abilities on the bus: its rolled / listed abilities, plus its active (E) — the active's
	   passive hooks (Kindle's bigger spell, a held block) must run too. */
	function abilityIds(inst) {
		const d = def(inst.itemId);
		const ids = (inst.abilities || []).slice();
		if (d && d.active && ids.indexOf(d.active) < 0) ids.push(d.active);
		return ids;
	}

	/* ---------- the bus ----------
	   Items.emit(event, ctx) calls the hook `event` of every ability on an
	   acting item, in slot order. Returns ctx so callers can read changes. */
	function emit(event, ctx, equipment) {
		ctx = ctx || {};
		for (const { inst } of actingList(equipment)) {
			for (const id of abilityIds(inst)) {
				const a = abilities[id];
				if (a && a.hooks && typeof a.hooks[event] === 'function') {
					try { a.hooks[event](ctx, inst, a); } catch (e) { if (global.console) console.error(e); }
				}
			}
		}
		return ctx;
	}
	/* Multiply together what the acting abilities return for a hook. */
	function foldMult(name, ctx, equipment) {
		let m = 1;
		for (const { inst } of actingList(equipment)) {
			for (const id of abilityIds(inst)) {
				const a = abilities[id];
				if (a && a.hooks && typeof a.hooks[name] === 'function') {
					let v = 1; try { v = a.hooks[name](ctx || {}, inst, a); } catch (e) {}
					if (Number.isFinite(v) && v > 0) m *= v;
				}
			}
		}
		return m;
	}

	/* The mythic Lightstep Blade's rune boost: +35% on Kinetic spells and weapon
	   Reinforcement while it is equipped. Read from the rune's traits. */
	const SPELL_BOOSTS = {
		lightstep_blade: { boost: 1.35, test: t => !!(t.techs['kinetic'] || t.techs['kinetic+'] || t.reinforce) }
	};

	const Items = {
		SLOT_KEYS, HAND_SLOTS, RARITIES, RARITY_COLORS, MAX_UPGRADE, SWITCH_FRAMES, stance, host,
		defineBase, defineItem, defineAbility, defineAffix, def, base, ability, affix, isItem, allDefs, allAffixes, allAbilityIds,
		createInstance, recalc, upgradeMult, rarityOf, displayName, isInstance, uid, resolve, normalize, mergeInto,
		emptyEquipment, isTwoHanded, mainIsMerged, isShield, shieldItem, equippedList, equippedInstances, hasEquipped,
		slotsFor, equip, unequip,
		handStances, swapping, tickSwitch, setStance, cycleHand, toggleInnate, activeHandItem, repairStance,
		emit, secondary, actingList,

		/* The special (E) of a weapon item, if it has one: an ability of kind 'active'. */
		specialOf(inst) {
			const d = inst && def(inst.itemId);
			return d && d.special ? ability(d.special) : null;
		},
		/* The active (E) of a non-weapon item (magic items, shields, lanterns). */
		activeOf(inst) {
			const d = inst && def(inst.itemId);
			return d && d.active ? ability(d.active) : null;
		},
		/* Does an acting item carry this ability? */
		hasAbility(id) { return actingList().some(x => (x.inst.abilities || []).indexOf(id) >= 0); },

		/* ----- magic items: technique access (docs/item-rework.md §5) -----
		   The profile a cast uses: the innate loadout uses all your own techniques. A magic item's
		   loadout uses only the techniques it lists ('all' must be written), plus the points it grants
		   to them. Missing or [] means raw energy only. */
		effectiveProfile(mp, inst, techniquePoints) {
			mp = mp || {};
			const tp = techniquePoints != null ? techniquePoints : (mp.techniquePoints || 0);
			const d = inst && def(inst.itemId);
			if (!d || !d.magic) return { magicProfile: mp, techniquePoints: tp };
			const own = mp.allocations || {};
			const tech = d.techniques;
			const allows = (t) => tech === 'all' || (Array.isArray(tech) && tech.indexOf(t) >= 0);
			const al = {};
			for (const t of Object.keys(own)) if (own[t] > 0 && allows(t)) al[t] = own[t];
			let granted = 0;
			const g = (d.grants && d.grants.techniquePoints) || {};
			for (const t of Object.keys(g)) if (allows(t) && g[t] > 0) { al[t] = (al[t] || 0) + g[t]; granted += g[t]; }
			// Crown of Convergence: +1 point to one technique this item explicitly allows (the one you have the most points in)
			if (actingList().some(x => abilityIds(x.inst).indexOf('convergence') >= 0)) {
				const cand = Array.isArray(tech) ? tech.slice() : Object.keys(own).filter(allows);
				cand.sort((a, b) => (own[b] || 0) - (own[a] || 0));
				if (cand.length && (Array.isArray(tech) || (own[cand[0]] || 0) > 0)) { al[cand[0]] = (al[cand[0]] || 0) + 1; granted += 1; }
			}
			return { magicProfile: Object.assign({}, mp, { allocations: al }), techniquePoints: tp + granted };
		},
		/* Why a technique is blocked in this item's loadout (for messages), or null. */
		blockedReason(techId, mp, inst) {
			const d = inst && def(inst.itemId);
			if (!d || !d.magic || d.techniques === 'all') return null;
			const own = (mp && mp.allocations) || {};
			if (!(own[techId] > 0)) return null;
			if (Array.isArray(d.techniques) && d.techniques.indexOf(techId) >= 0) return null;
			return d.name + ' does not allow this technique';
		},
		/* Technique names an item allows, for display. */
		techniquesText(inst) {
			const d = inst && def(inst.itemId);
			if (!d || !d.magic) return '';
			if (d.techniques === 'all') return 'all techniques';
			if (!Array.isArray(d.techniques) || !d.techniques.length) return 'raw energy only';
			const g = (d.grants && d.grants.techniquePoints) || {};
			return d.techniques.map(t => t.charAt(0).toUpperCase() + t.slice(1) + (g[t] ? ' (+' + g[t] + ')' : '')).join(', ') + ' only';
		},

		/* ----- item actives (E): each item keeps its own cooldown; Spirit shortens them ----- */
		activeCd: {},
		activeReady(inst) { return !(Items.activeCd[inst.uid] > 0); },
		useActive(inst, ctx) {
			const a = Items.activeOf(inst);
			if (!a || !a.hooks || typeof a.hooks.onActivate !== 'function') return false;
			if (!Items.activeReady(inst)) { if (typeof host.say === 'function') host.say('Ready in ' + (Items.activeCd[inst.uid] / 60).toFixed(1) + 's', '#ffcc66'); return false; }
			ctx = ctx || {};
			const used = a.hooks.onActivate(ctx, inst, a);
			if (used === false) return false;
			const spirit = ctx.spirit || 0;
			const cd = (a.params && a.params.cooldown) || 0;
			if (cd > 0) Items.activeCd[inst.uid] = Math.round(cd * 60 * (1 - Math.min(0.35, 0.005 * spirit)));
			return true;
		},
		releaseActive(inst, ctx) {
			const a = Items.activeOf(inst);
			if (a && a.hooks && typeof a.hooks.onRelease === 'function') a.hooks.onRelease(ctx || {}, inst, a);
		},

		/* ----- query hooks (what dungeon.html asks the bus) ----- */
		init(src) { source = src; },
		setEquipment(src) { source = src; },
		/* the live equipment (what the page handed to init), e.g. for the rig's worn looks */
		equipmentNow() { return eqNow(); },
		state() { return { castingSlow: false }; },
		consumePending() { return []; },
		tick(ctx) {
			for (const k of Object.keys(Items.activeCd)) if (Items.activeCd[k] > 0) Items.activeCd[k]--;
			emit('tick', ctx);
		},
		/* A lethal hit: an acting item may save you (Hourglass Heart). Returns true when it did. */
		preventDeath(ctx) {
			ctx = ctx || {};
			emit('onLethal', ctx);
			return !!ctx.saved;
		},
		onCast(ev) { emit('onCast', ev); return ev && ev.cooldownFrames; },
		onDamagingHit(ev) {
			emit(ev && !ev.spell ? 'onMeleeHit' : 'onSpellHit', ev);
			const sec = secondary();
			if (sec.lifesteal && ev && ev.damage > 0 && typeof host.heal === 'function') host.heal(ev.damage * sec.lifesteal / 100);
		},
		onPlayerDamaged(ev) { emit('onDamaged', ev); },
		onStatusApplied(en, kind, ev) { emit('onStatusApplied', { en, kind, ev }); },
		onHealed(amount) { emit('onHealed', { amount }); },
		onKill(en) { emit('onKill', { en }); },
		onSecondaryProjectile() {},
		noteCastingSlow() {},
		isSlowSpell() { return false; },
		canCast() { return { ok: true, reason: null }; },
		bloodPay() { return { paid: 0, ok: true }; },
		/* How the acting items change a rune spell as it is cast: size (×), extra copies, a free echo
		   (duplicate at that size). Returns null when nothing changes it. */
		projMods(spell) {
			// echoDamage: the share of the spell's damage a free echo deals (Reversal makes it 0.4). Echoes are cast
			// straight into the world, never through here, so an echo can not make another echo.
			const ctx = { spell, size: 1, copies: 0, duplicate: 0, echoDamage: 1, speed: 1, power: 1 };
			emit('projMods', ctx);
			if (ctx.size === 1 && !ctx.copies && !ctx.duplicate && ctx.speed === 1 && ctx.power === 1) return null;
			return { size: ctx.size, duration: 1, speed: ctx.speed, power: ctx.power, copies: ctx.copies, duplicate: ctx.duplicate, echoDamage: ctx.echoDamage };
		},
		spellTraits() { return null; },
		effectiveControl(c) { return c; },
		modifyManaCost(cost) { return cost; },
		modifyCooldown(cd) { return cd; },
		/* Damage the player deals. Melee (no spell) gets the weapon's damage line; crits apply to both. */
		getDamageMult(ctx) {
			ctx = ctx || {};
			let m = foldMult('modifyDamage', ctx);
			const sec = secondary();
			if (!ctx.spell && sec.weaponDamage) m *= 1 + sec.weaponDamage / 100;
			if (sec.crit && Math.random() * 100 < sec.crit) { m *= 1.5 + (sec.critDamage || 0) / 100; ctx.crit = true; if (typeof host.say === 'function') host.say('Crit!', '#ffe066'); }
			return m;
		},
		/* Special cooldowns: the acting items' Cooldown reduction, capped at 40%. */
		cooldownMult() { return 1 - Math.min(0.4, (secondary().cooldownReduction || 0) / 100); },
		/* Attack speed from gear, as a multiplier (Agility is added by the game). */
		attackSpeedMult() { return 1 + Math.min(0.4, (secondary().attackSpeed || 0) / 100); },
		incomingDamageMult() { return foldMult('modifyIncoming', {}); },
		healMult() { return 1; },
		burnMult() { return 1; },
		freezeDurationMult() { return 1; },
		defenseStatMult() { return 1; },
		maxHpMult() { return 1; },
		maxManaMult() { return 1; },
		manaRegenMult() { return foldMult('modifyManaRegen', {}); },
		moveSpeedMult() { return foldMult('modifyMoveSpeed', {}); },
		runeItemBoost(spell, equipment) {
			const R = global.ItemRunes;
			if (!R || !R.isRuneSpell(spell)) return 1;
			const t = R.runeTraits(spell);
			let m = 1;
			for (const { inst } of equippedList(equipment || eqNow())) {
				const sb = SPELL_BOOSTS[inst.itemId];
				if (sb && sb.test(t)) m *= sb.boost;
			}
			return m;
		}
	};

	global.Items = Items;
})(typeof window !== 'undefined' ? window : globalThis);
