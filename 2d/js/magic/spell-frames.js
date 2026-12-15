/*
 * SPELL FRAMES and AUGMENTS — the easy way into the Rune Forge.
 * -------------------------------------------------------------------------
 * A Frame is "what kind of spell": you pick a kind (Bolt, Triple Bolt, Blast), an element (a technique and its stage), a size and a shape,
 * and the frame builds the ordinary rune tree for it. Nothing here is special to the engine: the result is a normal spell that opens
 * in the forge, where every rune can be edited. An Augment is a small upgrade that adds runes to the end of the spell you already have
 * (it bursts after a delay, takes on an element, splits in three …).
 *
 *   SpellFrames.FRAMES             the kinds, with their options
 *   SpellFrames.build(opts, profile)       → { spell, report, damage }   (opts: frame, tech, stage, size, shape, name)
 *   SpellFrames.AUGMENTS           the upgrades
 *   SpellFrames.applyAugment(spell, id, opts, profile)   → { spell, report } or { error }
 *   SpellFrames.techChoices(profile)       → the techniques (and the highest stage) the player may use
 */
(function(root){
	'use strict';
	const ME = root.MagicEngine;
	if(!ME) return;
	const clone = (o) => JSON.parse(JSON.stringify(o));
	const SIZES = { small: 20, medium: 40, large: 80 };
	const SHAPES = [['arrow', 'Arrow'], ['sphere', 'Orb'], ['lance', 'Lance'], ['spike', 'Spike'], ['disc', 'Disc'], ['star', 'Star']];

	/* the techniques the profile may use, with the highest stage (1–5) its points open */
	function techChoices(profile){
		const out = [];
		for(const t of ME.Techniques.list()){
			if(!ME.Techniques.canUse(profile, t.id) || t.noPower || t.layer) continue;
			const pts = ME.Techniques.points(profile, t.id);
			out.push({ id: t.id, name: t.name, color: t.color, maxStage: Math.max(1, Math.min(5, Math.round(ME.Techniques.maxPower(pts) / 5))), staged: !!(ME.TECH_STAGES && ME.TECH_STAGES[t.id]) });
		}
		return out;
	}

	/* a straight line of runes, south of each other */
	function chain(name, steps){
		const s = ME.blankSpell(name || 'New Spell');
		let parent = null;
		steps.forEach((st, i) => {
			if(i === 0){
				const r = s.nodes[s.rootId];
				r.type = st.type; r.params = Object.assign(ME.paramDefaults(st.type), st.params || {});
				parent = r;
			} else {
				const n = ME.makeNode(st.type, parent.id, 's', 0, i, i);
				Object.assign(n.params, st.params || {});
				if(st.link) Object.assign(n.link, st.link);
				s.nodes[n.id] = n; parent = n;
			}
		});
		s.seq = steps.length + 1;
		return s;
	}
	const FRAMES = [
		{ id: 'bolt',   name: 'Bolt',        desc: 'One shot that flies at your cursor.',           glyph: '➹' },
		{ id: 'triple', name: 'Triple Bolt', desc: 'Three shots side by side, sharing the energy.',  glyph: '⁂' },
		{ id: 'blast',  name: 'Blast',       desc: 'A shot that bursts a moment after it flies.',     glyph: '✸' }
	];
	function build(o, profile){
		o = o || {};
		const frame = o.frame || 'bolt', amount = SIZES[o.size] || SIZES.medium;
		const steps = [{ type: 'generate', params: { amount: Math.round(frame === 'triple' ? amount * 1.5 : amount) } }];
		if(o.tech){
			const td = ME.Techniques.get(o.tech);
			const power = td && td.noPower ? undefined : (Math.max(1, Math.min(5, o.stage || 1)) * 5) * (o.reverse ? -1 : 1);
			steps.push({ type: 'technique', params: Object.assign({ technique: o.tech }, power != null ? { power } : {}) });
		}
		steps.push({ type: 'compress', params: { power: 5, shape: o.shape || 'arrow' } });
		if(frame === 'triple') steps.push({ type: 'divide', params: { count: 3, formation: 'across' } });
		steps.push({ type: 'redirect', params: { toward: 'mouse' } });
		if(frame === 'blast') steps.push({ type: 'discharge', params: { radius: 1.6 }, link: { mode: 'delay', delay: 1 } });
		const names = { bolt: 'Bolt', triple: 'Triple Bolt', blast: 'Blast' };
		let nm = names[frame] || 'Spell';
		if(o.tech){ const td = ME.Techniques.get(o.tech); const st = ME.techStageName && ME.techStageName(o.tech, (o.reverse ? -1 : 1) * (o.stage || 1) * 5); nm = (st || (td && td.name) || '') + ' ' + nm; }
		const spell = chain(o.name || nm.trim(), steps);
		const report = ME.validate(ME.normalize(clone(spell)), profile);
		return { spell, report, damage: damageOf(report) };
	}
	/* the hardest single hit a spell is expected to make (its largest power × the damage per power) */
	function damageOf(rep){
		let p = 0;
		for(const id in (rep.nodeInfo || {})){ const i = rep.nodeInfo[id]; if(i && i.power > p) p = i.power; }
		return Math.round(p * ME.CONFIG.damagePerPower);
	}

	/* the end of the spell's first chain: where an augment adds its runes */
	function chainEnd(spell){
		const N = spell.nodes, kids = {};
		for(const id in N){ const p = N[id].parent; if(p) (kids[p] = kids[p] || []).push(id); }
		for(const k in kids) kids[k].sort((a, b) => ((N[a].order | 0) - (N[b].order | 0)) || (a < b ? -1 : 1));
		let cur = spell.rootId, g = 0;
		while(g++ < 300 && kids[cur] && kids[cur].length) cur = kids[cur][0];
		return N[cur];
	}
	const AUGMENTS = [
		{ id: 'burst1', name: 'Bursts after 1 s',  desc: 'A burst of energy a second after it is cast.',    glyph: '✸', run: (s, o) => append(s, [{ type: 'discharge', params: { radius: 1.5 }, link: { mode: 'delay', delay: 1 } }]) },
		{ id: 'burst2', name: 'Bursts after 2 s',  desc: 'A bigger burst, two seconds after it is cast.',    glyph: '✹', run: (s, o) => append(s, [{ type: 'discharge', params: { radius: 2.2 }, link: { mode: 'delay', delay: 2 } }]) },
		{ id: 'burst_stop', name: 'Bursts when it stops', desc: 'Bursts when the energy has stopped moving.', glyph: '✺', run: (s, o) => append(s, [{ type: 'discharge', params: { radius: 1.6 }, link: { mode: 'condition', cond: { type: 'stopped', timeout: 8 } } }]) },
		{ id: 'imbue', name: 'Imbue an element', desc: 'Gives the energy an element at the end of its flight.', glyph: '✧', needsTech: true, run: (s, o) => append(s, [{ type: 'technique', params: { technique: o.tech, power: Math.max(1, Math.min(5, o.stage || 1)) * 5 } }]) },
		{ id: 'remove_tech', name: 'Back to raw energy', desc: 'Strips any element at the end of the flight.', glyph: '○', run: (s, o) => append(s, [{ type: 'technique', params: { action: 'remove' } }]) }
	];
	function append(spell, steps){
		const s = clone(spell);
		let at = chainEnd(s);
		if(!at || !at.type) return s;
		let seq = s.seq | 0;
		for(const st of steps){
			seq++;
			const n = ME.makeNode(st.type, at.id, 's', (at.gx | 0), (at.gy | 0) + 1, seq);
			Object.assign(n.params, st.params || {});
			if(st.link){ Object.assign(n.link, st.link); if(st.link.cond){ n.link.cond = Object.assign({}, n.link.cond, st.link.cond); } }
			s.nodes[n.id] = n; at = n;
		}
		s.seq = seq + 1;
		return s;
	}
	function applyAugment(spell, id, o, profile){
		const a = AUGMENTS.find(x => x.id === id);
		if(!a) return { error: 'Unknown augment' };
		if(a.needsTech && !(o && o.tech)) return { error: 'Choose an element first' };
		const out = a.run(spell, o || {});
		const report = ME.validate(ME.normalize(clone(out)), profile);
		return { spell: out, report, damage: damageOf(report) };
	}

	root.SpellFrames = { FRAMES, SIZES, SHAPES, build, AUGMENTS, applyAugment, techChoices, damageOf };
})(typeof window !== 'undefined' ? window : globalThis);
