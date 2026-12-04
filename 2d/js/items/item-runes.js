/* =====================================================================
   RUNE READING — what a rune spell IS, read from its runes. Used by the
   item bus (Lightstep's rune boost) and the Spellbook (dedupe).
   Moved out of gear-system.js when the old gear was removed.
   ===================================================================== */
(function (global) {
	'use strict';

	/* ---------------- Reading a spell ----------------
	   Gear effects talk about what a spell IS (an area spell, a barrage, a burning spell, a lasting one …).
	   Rune spells (the forge) are read from their runes; the old phase spells keep their old reading. */
	const RUNE_CACHE = new WeakMap();
	function isRuneSpell(spell) { return !!(spell && spell.nodes && spell.rootId); }
	function runeTraits(spell) {
		let t = RUNE_CACHE.get(spell);
		if (t && t.seq === spell.seq) return t;
		t = {
			seq: spell.seq, techs: {}, count: 1, divides: 0, zone: false, domain: false, anchored: false, bound: false,
			construct: false, discharge: false, reinforce: false, homing: false, drawOut: false, slow: false,
			energy: 0, leaves: 0, branches: 0, rotate: false, spatialSelf: false, passive: !!spell.passive, types: []
		};
		const ME = global.MagicEngine, X = ME && ME.expandLibrary ? ME.expandLibrary(spell) : spell;      // a Spell Library rune counts as the runes it holds
		const nodes = Object.values(X.nodes || {});
		const kids = {};
		for (const n of nodes) { if (n.parent) kids[n.parent] = (kids[n.parent] || 0) + 1; }
		for (const n of nodes) {
			const P = n.params || {};
			t.types.push(n.type);
			if (!kids[n.id]) t.leaves++;
			if ((kids[n.id] || 0) > 1) t.branches += kids[n.id] - 1;
			switch (n.type) {
				case 'generate': t.energy += +P.amount || 0; break;
				case 'technique': case 'reverseTechnique': {
					const id = P.technique; if (!id) break;
					const neg = n.type === 'reverseTechnique' || (+P.power || 0) < 0;
					t.techs[id + (neg ? '-' : '+')] = true;
					t.techs[id] = true;
					if (id === 'construction') t.construct = true;
					break;
				}
				case 'divide': t.count *= Math.max(1, +P.count || 1); t.divides++; break;
				case 'split': t.count *= Math.max(2, +P.count || 2); t.divides++; break;
				case 'zone': t.zone = true; break;
				case 'domain': t.domain = true; break;
				case 'anchor': if (P.state === 'bound') t.bound = true; else if (P.state === 'anchored') t.anchored = true; break;
				case 'target': if (P.kind === 'enemy') t.homing = true; if (P.kind === 'self' || P.kind === 'caster') t.selfTarget = true; break;
				case 'redirect': if ((+P.speedPct || 100) <= 60 || P.arrive === 'stop') t.slow = true; break;
				case 'discharge': t.discharge = true; break;
				case 'reinforce': case 'infuse': t.reinforce = true; break;
				case 'drawOut': t.drawOut = true; break;
				case 'rotate': t.rotate = true; break;
			}
		}
		t.count = Math.min(60, t.count);
		t.spatialSelf = !!(t.techs['spatial'] && t.selfTarget);
		RUNE_CACHE.set(spell, t);
		return t;
	}
	function classifySpell(spell) {
		if (isRuneSpell(spell)) {
			const t = runeTraits(spell);
			if (t.construct) return 'summon';
			if (t.spatialSelf || (t.reinforce && !t.discharge && !t.zone && t.count === 1 && t.techs['kinetic'])) return 'movement';
			if (t.discharge || t.zone || t.domain) return 'area';
			if (Object.keys(t.techs).filter(k => /[+-]$/.test(k)).length >= 2 || t.bound) return 'effect';
			return 'projectile';
		}
		if (!spell || !spell.phases || !spell.phases.length) return 'projectile';
		const ph = spell.phases[0];
		const shape = ph.shape || 'missile';
		const beh = ph.behavior || 'straight';
		if (shape === 'summon' || shape === 'allyOrb') return 'summon';
		if (beh === 'teleport' || beh === 'transformation') return 'movement';
		if (shape === 'nova' || shape === 'ring' || shape === 'explosion' || shape === 'meteor' || beh === 'ground' || beh === 'rain' || beh === 'underfoot') return 'area';
		if ((ph.effects && ph.effects.length >= 2) || beh === 'control') return 'effect';
		return 'projectile';
	}

	function spellFingerprint(spell) {
		if (!spell) return '';
		try {
			if (isRuneSpell(spell)) {
				const t = runeTraits(spell);
				return 'r:' + (spell.name || '') + ':' + spell.rootId + ':' + t.types.length + ':' + Object.keys(t.techs).sort().join(',');
			}
			return JSON.stringify({
				n: spell.name || '',
				p: (spell.phases || []).map(ph => [ph.shape, ph.behavior, ph.count, ph.power, (ph.effects || []).slice().sort().join(',')])
			});
		} catch (e) { return String(spell.name || ''); }
	}

	global.ItemRunes = { isRuneSpell, runeTraits, classifySpell, spellFingerprint };
})(typeof window !== 'undefined' ? window : globalThis);
