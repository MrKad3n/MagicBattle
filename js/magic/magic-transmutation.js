/*
 * TRANSMUTATION — the seventh law: energy that changes what passes through it.
 * -------------------------------------------------------------------------
 * Transmutation energy is a GLOB. It cannot be condensed (Compress refuses it), it never leaks, and it moves at half
 * the speed other energy would (magic-engine.js: isTM). Globs never merge: globs of the same caster that touch LINK
 * with soft, stretchy joints and are drawn as one seamless blob (no seams where they join).
 *
 * Three runes make a glob, each with its own effect on whatever passes through it (your energy, another caster's
 * energy, enemy bolts — never Anti-Magic, which ignores transmutation entirely):
 *   Transmute (convert)  → it becomes the chosen technique (Thermal, Kinetic, Light, Gravity; negative power = the
 *                          reverse). Its strength carries over (equivalent exchange); raw energy takes the rune's power.
 *                          Over a grid map it also transmutes the ground it sits on:
 *                            Cold     water → ice, lava → obsidian          Heat   ice → water, obsidian → lava
 *                            Construction  air → stone                      Reverse Construction  stone → air
 *   Revert               → its technique turns to its reverse (power +12 becomes −12); an enemy bolt turns around and
 *                          flies back as yours. Over a grid map it swaps lava ↔ water.
 *   Attune (±1…15)       → its technique power shifts by that much, up to ±25 (the purest form).
 * Every change costs the glob energy in proportion to what changed (an empty glob is gone).
 */
(function(root){
	'use strict';
	const ME = root.MagicEngine;
	if(!ME || !ME.Techniques || !ME.defineRune) return;
	const TQ = ME.Techniques, CFG = ME.CONFIG;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
	const TAU = Math.PI * 2;
	const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : (v != null && v !== '' && isFinite(+v) ? +v : d);
	const hexA = ME.hexA;

	const BAL = {
		linkReach: 1.15,      // globs link when their edges come within this × their radii
		spring: 0.045,        // soft-body link stiffness
		damp: 0.12,           // link damping (relative velocity)
		breakAt: 3.2,         // a link snaps past this × its rest length
		costK: 0.35,          // energy a glob spends per point of power it transmutes
		foreignCostK: 0.6,    // … per point of an enemy bolt's damage
		tileCost: 3,          // energy per grid tile it transmutes
		tileEvery: 0.12,      // seconds between ground transmutations
		convertTargets: ['thermal', 'kinetic', 'light', 'gravity', 'construction'],
	};
	const TPC = (pw) => ME.techPowerCost ? ME.techPowerCost(pw) : 2 + Math.abs(pw) * 0.6;      // the energy technique power costs (steep past 5)
	const MODE_COL = { convert: '#5ff2c4', revert: '#c79bff', attune: '#ffd36b', none: '#8fb8b0' };

	/* ================================================================== the technique */
	TQ.register({
		id: 'transmutation', noPower: true, fixedPower: 10, name: 'Transmutation', reversedName: 'Transmutation',
		color: '#5ff2c4', reversedColor: '#c79bff',
		description: 'Energy as a heavy, living glob. It cannot be condensed, never leaks and moves slowly; globs link into one mass instead of merging. Give the glob its effect with the Transmute, Revert or Attune rune right after: anything that passes through is then converted to another technique, reversed, or attuned to more or less technique power (up to ±25).',
		targets: { energy: true, zone: false, spell: false, environment: false, surface: false, enemy: false, self: false, ally: false },
		targetNotes: { zone: 'a glob is loose energy, never a zone', self: 'transmutation cannot be poured into you or a weapon (yet)' },
		balance: { strength: 1 },
		analyze(p, a, node){
			const b = a.ctx.body;
			if(b && !b.foreign){ b.comp = 0; b.tm = { mode: 'none' }; }
			a.extra({ tech: { glob: 'never condensed · never leaks · half speed · links instead of merging', effect: 'none yet — follow with Transmute, Revert or Attune' } });
		},
		onApply(T, b, s, ctx){
			// whatever shape or compression it had melts into a blob, with no effect until a Transmute / Revert / Attune rune gives it one
			b.comp = 0; b.over = 0; b.shape = 'raw'; b.form = 0; b.formPrev = 0;
			const pts = TQ.points(ctx && ctx.api && ctx.api.profile, 'transmutation');
			b.tm = Object.assign({ mode: 'none', acc: TQ.access(Math.max(1, pts)), seed: Math.random() * 100 }, b.tm && b.tm.mode !== 'none' ? b.tm : {});
			b.hideBody = true;
		},
		tick(T, b, s){ globTick(T, b); },
	});

	/* ================================================================== runes
	   On a Transmutation glob (Technique → Transmutation first) they give the glob its effect, for everything that passes
	   through. On any other energy they change that energy itself, right away. */
	const TECH_OPTS = BAL.convertTargets;
	const ptsOf = (prof, id) => TQ.points(prof, id);
	// how far a direct change may take a technique's power: 10 for anyone, more with points in it or in Transmutation
	const capFor = (prof, id) => Math.max(10, TQ.maxPower(ptsOf(prof, id)), TQ.maxPower(ptsOf(prof, 'transmutation')));
	const accPts = (prof, id) => Math.max(1, ptsOf(prof, id), ptsOf(prof, 'transmutation'));
	function domOf(b){ const d = b && b.tech ? ME.dominantTech(b) : null; return d && TQ.get(d.id) && !TQ.get(d.id).layer && d.id !== 'transmutation' ? d : null; }
	function setPower(b, id, tp, prof){
		b.tech = Object.assign({}, b.tech || {}); b.tp = Object.assign({}, b.tp || {});
		ME.setTp(b, id, tp);
		if(tp) b.tech[id] = Math.sign(tp) * TQ.intensity(id, accPts(prof, id), Math.abs(tp)); else delete b.tech[id];
	}
	// the three changes, shared by the forge's preview (analyze) and the cast (exec); returns a note, or null if nothing changed
	function directChange(b, mode, p, prof){
		const dom = domOf(b);
		if(mode === 'convert'){
			const id = p.technique, pw = clamp(Math.round(num(p.power, 10)), -25, 25) || 10;
			b.tech = Object.assign({}, b.tech || {}); ME.convertTech(b, id); b.technique = null;
			setPower(b, id, clamp(pw, -capFor(prof, id), capFor(prof, id)), prof);
			return 'now ' + (pw < 0 ? TQ.get(id).reversedName : TQ.get(id).name) + ' · power ' + ME.tpOf(b, id);
		}
		if(!dom) return null;
		if(mode === 'revert'){
			b.tech = Object.assign({}, b.tech); b.tp = Object.assign({}, b.tp || {});
			for(const k in b.tech){ if(k === 'antimagic') continue; const tp = ME.tpOf(b, k); b.tech[k] = -b.tech[k]; if(tp) b.tp[k] = -tp; }
			return 'reversed · power ' + ME.tpOf(b, dom.id);
		}
		const cap = Math.max(capFor(prof, dom.id), Math.abs(ME.tpOf(b, dom.id)));
		const tp0 = ME.tpOf(b, dom.id), tp1 = clamp(Math.round(tp0 + num(p.shift, 5)), -cap, cap);
		if(tp1 === tp0) return null;
		setPower(b, dom.id, tp1, prof);
		return 'power ' + tp0 + ' → ' + tp1;
	}
	function runeAnalyze(mode, p, a, node){
		const b = a.ctx.body, prof = a.profile;
		if(mode === 'convert' && TECH_OPTS.indexOf(p.technique) < 0){ a.error(node, 'TM_TARGET', 'Choose what it converts into'); return; }
		if(b && ME.isTM(b)){
			// the glob's effect
			if(ptsOf(prof, 'transmutation') <= 0) a.error(node, 'TM_LOCKED', TQ.accessError('transmutation'));
			b.tm = Object.assign({}, b.tm || {}, { mode });
			a.extra({ tech: { technique: 'Transmutation glob — ' + (mode === 'convert' ? 'converts into ' + TQ.get(p.technique).name + ' ' + num(p.power, 10) : mode === 'revert' ? 'reverses' : 'attunes ' + num(p.shift, 5)), note: 'acts on everything that passes through it' } });
			return;
		}
		if(!b) return;
		if(b.foreign){ a.error(node, 'TM_FOREIGN', 'Another caster\'s projectile can only be changed by passing it through a Transmutation glob'); return; }
		if(b.isZone || b.zone){ a.error(node, 'TM_ZONE', 'A zone cannot be transmuted — use energy'); return; }
		if(Math.abs((b.tech && b.tech.antimagic) || 0) >= CFG.tech.minIntensity){ a.error(node, 'TM_ANTI', 'Anti-Magic energy cannot be transmuted'); return; }
		if(mode === 'convert'){
			const cap = capFor(prof, p.technique);
			if(Math.abs(num(p.power, 10)) > cap) a.error(node, 'TM_POWER', 'Power ' + Math.abs(num(p.power, 10)) + ' is past your limit of ' + cap + ' — put more Technique Points into ' + TQ.get(p.technique).name + ' or Transmutation (or use a glob\'s Attune)');
		} else if(!domOf(b)){ a.warn(node, 'TM_RAW', 'This energy has no technique yet — ' + (mode === 'revert' ? 'there is nothing to reverse' : 'there is no power to shift') + ' (add a Technique rune first)'); return; }
		const d0 = domOf(b), tp0 = d0 ? Math.abs(ME.tpOf(b, d0.id)) : 0;
		const note = directChange(b, mode, p, prof);
		// raising technique power costs what that power costs (a Technique rune's price), less what it already had
		if(mode === 'attune'){
			const d1 = domOf(b), tp1 = d1 ? Math.abs(ME.tpOf(b, d1.id)) : 0;
			const extra = Math.max(0, TPC(tp1) - (tp0 ? TPC(tp0) : 0));
			if(extra > 0){ a.report.cost += extra; a.report.upfront += extra; a.report.nodeCost[node.id] = (a.report.nodeCost[node.id] || 0) + extra; }
		}
		a.extra({ tech: { technique: 'Transmuted directly', result: note || 'no change' } });
	}
	function runeExec(mode, api, br, p){
		const b = br.ctx.body;
		if(!api.bodyValid(b)) return api.fail('Energy is gone');
		const prof = api.profile;
		if(ME.isTM(b)){
			if(!TQ.canUse(prof, 'transmutation')) return api.fail(TQ.accessError('transmutation'));
			b.tm = Object.assign(b.tm || { acc: 1, seed: Math.random() * 100 }, { mode, tech: undefined, power: undefined, shift: undefined });
			if(mode === 'convert'){ b.tm.tech = TECH_OPTS.indexOf(p.technique) >= 0 ? p.technique : 'thermal'; b.tm.power = clamp(num(p.power, 10), -25, 25) || 10; }
			if(mode === 'attune') b.tm.shift = clamp(Math.round(num(p.shift, 5)), -15, 15) || 5;
			b.tm.owner = api.owner && api.owner.id;
			ripple(b, Math.random() * TAU, 1);
			api.flashBody && api.flashBody(b);
			return;
		}
		if(b.foreign) return api.fail('Another caster\'s projectile can only be changed by passing it through a Transmutation glob');
		if(b.isZone) return api.fail('A zone cannot be transmuted — use energy');
		if(Math.abs((b.tech && b.tech.antimagic) || 0) >= CFG.tech.minIntensity) return api.note('Anti-Magic energy cannot be transmuted');
		const T = api.T(), d0 = domOf(b), colBefore = d0 ? T.techColor(d0.id, d0.s) : '#ffffff', before = d0 ? b.tech[d0.id] : 0;
		const note = directChange(b, mode, p, prof);
		if(!note) return api.note(mode === 'attune' ? 'Its power is already at the limit' : 'This energy has no technique to reverse');
		const nd = domOf(b);
		if(nd){
			const d = TQ.get(nd.id), s = b.tech[nd.id];
			const ctx = { api, br, params: { technique: nd.id, power: Math.abs(ME.tpOf(b, nd.id)) }, sign: Math.sign(s), points: accPts(prof, nd.id), power: Math.abs(ME.tpOf(b, nd.id)), before };
			// a conversion becomes that technique for real (Construction hardens it, etc.)
			if(mode === 'convert' && d.canApply){ const why = d.canApply(T, b, s, ctx); if(why) return api.fail(why); }
			if(mode === 'convert' && d.onApply) d.onApply(T, b, s, ctx);
			burst(T, b.x, b.y, colBefore, T.techColor(nd.id, nd.s), 14);
			T.ring(b.x, b.y, T.radius(b), T.radius(b) + 24, 14, T.techColor(nd.id, nd.s));
		}
		if(T.remember) T.remember(b, 'transmuted');
		api.flashBody(b);
	}
	ME.defineRune({
		id: 'transmute', name: 'Transmute', glyph: '⚗', category: 'technique',
		description: 'Converts energy into the technique you choose (negative power: its reverse — Thermal −10 is cold). On plain energy it changes that energy right away (up to power 10, more with Technique Points in that technique or in Transmutation). On a Transmutation glob (Technique → Transmutation first) the glob converts everything that passes through it, and over a grid map transmutes the ground: Cold freezes water and lava, Heat melts them back, Construction builds stone, reverse Construction dissolves it.',
		params: [
			{ key: 'technique', label: 'Into', type: 'select', options: TECH_OPTS.map(id => ({ value: id, label: (TQ.get(id) && TQ.get(id).name) || id })), default: 'thermal' },
			{ key: 'power', label: 'Power', type: 'signed', min: -25, max: 25, step: 1, default: 10, nonZero: true, hint: 'The sign picks the technique or its reverse. Directly: up to 10, +5 per Technique Point past the first in it or in Transmutation. A glob: anything up to ±25.' },
		],
		input: { energy: 'required' },
		cost: (p) => 1 + TPC(num(p.power, 10)),
		summary: (p) => { const d = TQ.get(p.technique); return 'into ' + (d ? (num(p.power, 10) < 0 ? d.reversedName : d.name) : '?') + ' · ' + num(p.power, 10); },
		analyze(p, a, node){ runeAnalyze('convert', p, a, node); },
		exec(api, br, p){ return runeExec('convert', api, br, p); }
	});
	ME.defineRune({
		id: 'revert', name: 'Revert', glyph: '↺', category: 'technique',
		description: 'Reverses a technique at the same power (heat → cold, pull → push). On plain energy it reverses that energy right away. On a Transmutation glob the glob reverses everything that passes through it — an enemy bolt turns around and flies back as yours — and over a grid map swaps lava and water.',
		params: [],
		input: { energy: 'required' },
		cost: () => 6,
		summary: () => 'reverse its technique',
		analyze(p, a, node){ runeAnalyze('revert', p, a, node); },
		exec(api, br, p){ return runeExec('revert', api, br, p); }
	});
	ME.defineRune({
		id: 'attune', name: 'Attune', glyph: '⇅', category: 'technique',
		description: 'Shifts a technique\'s power by this much (−15…+15); crossing zero flips it to the reverse. On plain energy it changes that energy right away (up to power 10, more with Technique Points) and costs what the added power costs — steeply more past 5. On a Transmutation glob it attunes everything that passes through, all the way to ±25 — the purest form of a technique.',
		params: [ { key: 'shift', label: 'Shift power by', type: 'signed', min: -15, max: 15, step: 1, default: 5, nonZero: true } ],
		input: { energy: 'required' },
		cost: (p) => 3 + Math.abs(num(p.shift, 5)) * 0.6,      // plus, on energy, what the power it adds costs (see runeAnalyze)
		summary: (p) => (num(p.shift, 5) > 0 ? '+' : '') + num(p.shift, 5) + ' technique power',
		analyze(p, a, node){ runeAnalyze('attune', p, a, node); },
		exec(api, br, p){ return runeExec('attune', api, br, p); }
	});

	/* ================================================================== the glob each tick */
	const GROUPS = new WeakMap();      // W → { t, of: Map(body → group id) }
	function groupOf(T, b){
		const W = T.W; let G = GROUPS.get(W);
		if(!G || G.t !== T.time){
			G = { t: T.time, of: new Map() }; GROUPS.set(W, G);
			const all = W.bodies.filter(o => o.alive && ME.isTM(o));
			const byId = new Map(all.map(o => [o.id, o]));
			for(const o of all){
				if(G.of.has(o)) continue;
				const gid = o.id, stack = [o];
				while(stack.length){ const q = stack.pop(); if(G.of.has(q)) continue; G.of.set(q, gid); for(const lid of (q.tml ? q.tml.keys() : [])){ const m = byId.get(lid); if(m && !G.of.has(m)) stack.push(m); } }
			}
		}
		return G.of.get(b) || b.id;
	}
	function globTick(T, b){
		if(!b.tm) b.tm = { mode: 'none', acc: 1, seed: Math.random() * 100 };
		b.hideBody = true;
		b.comp = 0; b.over = 0;
		const R = T.radius(b), f = T.f || 1;
		// ---- links: touching globs of the same caster bind together, and their joints pull like soft jelly
		if(!b.tml) b.tml = new Map();
		for(const o of T.nearBodies(b.x, b.y, R * 4 + 120, b)){
			if(!ME.isTM(o) || o.ownerId !== b.ownerId || o.tml && o.tml.has(b.id)) { if(o.tml && o.tml.has(b.id) && !b.tml.has(o.id)) b.tml.set(o.id, o.tml.get(b.id)); continue; }
			const Ro = T.radius(o), d = Math.hypot(o.x - b.x, o.y - b.y);
			if(d < (R + Ro) * BAL.linkReach){
				const rest = Math.max((R + Ro) * 0.7, Math.min(d, (R + Ro) * 0.95));
				b.tml.set(o.id, rest); if(!o.tml) o.tml = new Map(); o.tml.set(b.id, rest);
				b.tm.jig = 1; if(o.tm) o.tm.jig = 1;
			}
		}
		for(const [oid, rest] of b.tml){
			const o = T.W.bodies.find(q => q.id === oid);
			if(!o || !o.alive || !ME.isTM(o)){ b.tml.delete(oid); continue; }
			if(b.id > o.id) continue;      // each joint is solved once
			const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 0.001;
			if(d > rest * BAL.breakAt + 120){ b.tml.delete(oid); if(o.tml) o.tml.delete(b.id); b.tm.jig = 1; continue; }
			const nx = dx / d, ny = dy / d, stretch = d - rest;
			const rv = (o.vx - b.vx) * nx + (o.vy - b.vy) * ny;
			const F = (stretch * BAL.spring + rv * BAL.damp) * f;
			const ma = b.anchored || b.immovable ? 0 : 1, mb = o.anchored || o.immovable ? 0 : 1, tot = ma + mb || 1;
			b.vx += nx * F * ma / tot * 2; b.vy += ny * F * ma / tot * 2;
			o.vx -= nx * F * mb / tot * 2; o.vy -= ny * F * mb / tot * 2;
			if(Math.abs(stretch) > rest * 0.15){ b.tm.jig = Math.max(b.tm.jig || 0, 0.4); }
		}
		if(b.tm.jig) b.tm.jig = Math.max(0, b.tm.jig - 0.04 * f);
		// ---- what passes through
		// a linked group changes a passer once per distinct effect (a convert glob and a revert glob joined both act)
		const gid = groupOf(T, b) + ':' + b.tm.mode + ':' + (b.tm.tech || '') + ':' + (b.tm.power || 0) + ':' + (b.tm.shift || 0);
		for(const o of T.nearBodies(b.x, b.y, R + 90, b)){
			if(!o.alive || o.isZone || ME.isTM(o) || o.infSource || o.coreOf) continue;
			if(Math.hypot(o.x - b.x, o.y - b.y) > R + T.radius(o) * 0.4) continue;
			if(!o._tmBy) o._tmBy = new Set();
			if(o._tmBy.has(gid)) continue;
			o._tmBy.add(gid);
			passEnergy(T, b, o);
			if(!b.alive) return;
		}
		for(const p of T.foreign()){
			if(!p || p._dead || p.dead) continue;
			const px = p.x + (p.width ? 0 : 0), py = p.y, pr = Math.max(p.width || 10, p.height || 10) * 0.5;
			if(Math.hypot(px - b.x, py - b.y) > R + pr) continue;
			if(!p._tmBy) p._tmBy = new Set();
			if(p._tmBy.has(gid)) continue;
			p._tmBy.add(gid);
			passForeign(T, b, p);
			if(!b.alive) return;
		}
		// ---- the ground under it (grid maps only)
		if(root.TransmuteWorld && (b.tm.tileT || 0) <= T.time){
			b.tm.tileT = T.time + BAL.tileEvery;
			const op = groundOp(b.tm);
			if(op){
				const n = root.TransmuteWorld.apply(b.x, b.y, R, op, 2);
				if(n > 0){ spend(T, b, n * BAL.tileCost); ripple(b, Math.random() * TAU, 0.6); }
			}
		}
	}
	function groundOp(tm){
		if(tm.mode === 'revert') return 'swap';
		if(tm.mode !== 'convert') return null;
		if(tm.tech === 'thermal') return tm.power < 0 ? 'freeze' : 'heat';
		if(tm.tech === 'construction') return tm.power < 0 ? 'dig' : 'build';
		return null;
	}
	function spend(T, b, amt){
		b.amount -= amt;
		if(b.amount < CFG.minEnergy + 0.5){ T.kill(b, 'spent'); }
	}
	function ripple(b, ang, k){ if(!b.tm) return; (b.tm.rip || (b.tm.rip = [])).push({ a: ang, t: 0, k: k || 1 }); if(b.tm.rip.length > 6) b.tm.rip.shift(); b.tm.jig = Math.max(b.tm.jig || 0, 0.7 * (k || 1)); }
	function burst(T, x, y, c1, c2, n){ for(let i = 0; i < (n || 12); i++){ const a = Math.random() * TAU, v = 1 + Math.random() * 2.5; T.spark(x, y, Math.cos(a) * v, Math.sin(a) * v, i % 2 ? c1 : c2, 16 + Math.random() * 12, 1.5 + Math.random() * 2); } }

	/* ---- energy (yours, or another caster's energy body) passing through a glob */
	function passEnergy(T, g, o){
		const dom = ME.dominantTech(o);
		if(dom && dom.id === 'antimagic'){ return; }                 // Anti-Magic is untouchable
		if(dom && TQ.get(dom.id) && TQ.get(dom.id).layer) return;     // an Infinity layer is not a property to change
		const tm = g.tm, acc = tm.acc || 1;
		const before = dom ? dom.id : null, colBefore = before ? T.techColor(before, dom.s) : '#ffffff';
		let changed = 0;
		const P = Math.abs(T.power(o));
		let price = 0;
		if(tm.mode === 'convert'){
			if(tm.tech === 'construction'){ return; }                 // construction only works on the world and on bolts
			const mag = dom ? Math.abs(ME.tpOf(o, dom.id)) || Math.abs(tm.power) : Math.abs(tm.power);
			const sign = Math.sign(tm.power) || 1;
			if(dom && dom.id === tm.tech && Math.sign(dom.s) === sign) return;
			ME.convertTech(o, tm.tech);
			if(!o.tech) o.tech = {};
			o.tech[tm.tech] = sign * TQ.intensity(tm.tech, 99, mag) * acc;
			ME.setTp(o, tm.tech, sign * mag);
			o.technique = null;
			changed = mag; price = TPC(mag) * 0.5;
		} else if(tm.mode === 'revert'){
			if(!dom) return;                                           // raw energy has nothing to reverse
			for(const k in o.tech){ if(k === 'antimagic') continue; o.tech[k] = -o.tech[k]; if(o.tp && o.tp[k] != null) o.tp[k] = -o.tp[k]; else ME.setTp(o, k, -ME.tpOf(o, k) || 0); }
			changed = Math.abs(ME.tpOf(o, dom.id)); price = changed * 0.5;
		} else if(tm.mode === 'attune'){
			if(!dom) return;
			const tp0 = ME.tpOf(o, dom.id), tp1 = clamp(tp0 + tm.shift, -25, 25);
			if(tp1 === tp0) return;
			ME.setTp(o, dom.id, tp1);
			o.tech[dom.id] = tp1 ? (Math.sign(tp1) * TQ.intensity(dom.id, 99, Math.abs(tp1)) * acc) : 0;
			changed = Math.abs(tm.shift); price = Math.max(0, TPC(Math.abs(tp1)) - TPC(Math.abs(tp0))) + changed * 0.3;
		}
		if(!changed) return;
		const nd = ME.dominantTech(o), colAfter = nd ? T.techColor(nd.id, nd.s) : '#ffffff';
		burst(T, o.x, o.y, colBefore, colAfter, 14);
		T.ring(o.x, o.y, T.radius(o), T.radius(o) + 26, 14, colAfter);
		ripple(g, Math.atan2(o.y - g.y, o.x - g.x), 1);
		if(T.remember) T.remember(o, 'transmuted');
		spend(T, g, (price + P * 0.05) * BAL.costK * 2);      // the glob pays for the power it gives (steeply past 5, like a Technique rune)
	}
	/* ---- an enemy bolt passing through */
	const FOREIGN_LOOK = {
		thermal: [['#ff7a2a', '#ffe680', 'fire', ['burn']], ['#7fd8ff', '#ffffff', 'ice', ['freeze', 'slow']]],
		kinetic: [['#ffd84d', '#ffffff', 'light', ['knockback']], ['#8a8aa0', '#d0d0e0', 'stone', ['slow']]],
		light: [['#fff6c8', '#ffffff', 'light', ['blind']], ['#3a2a5a', '#8a6ad0', 'shadow', []]],
		gravity: [['#6a3ad0', '#c8a8ff', 'void', ['stun']], ['#9adcff', '#ffffff', 'wind', []]],
		construction: [['#8a7a66', '#c8b8a0', 'earth', []], ['#8a7a66', '#c8b8a0', 'earth', []]],
	};
	function passForeign(T, g, p){
		const tm = g.tm, power = num(p.power, num(p.damage, 10));
		let ok = true;
		if(tm.mode === 'convert'){
			const L = (FOREIGN_LOOK[tm.tech] || FOREIGN_LOOK.thermal)[tm.power < 0 ? 1 : 0];
			p.color = L[0]; p.color2 = L[1]; p._efxEl = L[2]; p.effects = L[3].slice();
			const k = Math.abs(tm.power) / 10;
			if(tm.tech === 'kinetic'){ const m = tm.power > 0 ? 1 + 0.35 * k : Math.max(0.25, 1 - 0.3 * k); p.vx *= m; p.vy *= m; }
			else if(tm.tech === 'light' && tm.power > 0){ p.vx *= 1.5; p.vy *= 1.5; }
			else if(tm.tech === 'gravity'){ T.modForeign(p, 'gravity', tm.power > 0 ? 0.35 * k : -0.18 * k, 4); }
			else if(tm.tech === 'construction'){ p.power = Math.max(1, Math.round(power * 0.35)); T.modForeign(p, 'gravity', 0.5, 6); p.effects = []; }
		} else if(tm.mode === 'revert'){
			// its effect reversed: it turns around and flies back at its own side
			p.vx = -(p.vx || 0); p.vy = -(p.vy || 0);
			T.turnForeign(p, 99);
		} else if(tm.mode === 'attune'){
			const m = clamp(1 + tm.shift / 15, 0.15, 2);
			p.power = Math.max(1, Math.round(power * m));
			if(p.width) p.width = Math.max(6, p.width * Math.sqrt(m)); if(p.height) p.height = Math.max(6, p.height * Math.sqrt(m));
		} else ok = false;
		if(!ok) return;
		burst(T, p.x, p.y, '#ffffff', MODE_COL[tm.mode], 12);
		ripple(g, Math.atan2(p.y - g.y, p.x - g.x), 1);
		spend(T, g, Math.max(2, power * BAL.foreignCostK));
	}

	/* ================================================================== drawing: one seamless blob per linked group */
	const CV = { c: null, x: null }, CV2 = { c: null, x: null };
	function off2(w, h){
		if(!CV2.c && typeof document !== 'undefined'){ CV2.c = document.createElement('canvas'); CV2.x = CV2.c.getContext('2d'); }
		if(!CV2.c) return null;
		if(CV2.c.width < w || CV2.c.height < h){ CV2.c.width = Math.max(CV2.c.width, Math.ceil(w)); CV2.c.height = Math.max(CV2.c.height, Math.ceil(h)); }
		CV2.x.setTransform(1, 0, 0, 1, 0, 0); CV2.x.globalCompositeOperation = 'source-over'; CV2.x.clearRect(0, 0, CV2.c.width, CV2.c.height);
		return CV2.x;
	}
	function off(w, h){
		if(!CV.c && typeof document !== 'undefined'){ CV.c = document.createElement('canvas'); CV.x = CV.c.getContext('2d'); }
		if(!CV.c) return null;
		if(CV.c.width < w || CV.c.height < h){ CV.c.width = Math.max(CV.c.width, Math.ceil(w)); CV.c.height = Math.max(CV.c.height, Math.ceil(h)); }
		CV.x.setTransform(1, 0, 0, 1, 0, 0); CV.x.clearRect(0, 0, CV.c.width, CV.c.height);
		return CV.x;
	}
	// a glob's wobbling edge: squash along its motion, jiggle when touched, bulges where things passed through
	function globPath(c, b, x, y, R, t, grow){
		const tm = b.tm || {}, sp = Math.hypot(b.vx, b.vy), ang = Math.atan2(b.vy, b.vx);
		const stretch = Math.min(0.28, sp * 0.03), jig = (tm.jig || 0) * 0.12, seed = tm.seed || 0, N = 28;
		c.moveTo(0, 0); c.beginPath();
		for(let i = 0; i <= N; i++){
			const a = i / N * TAU;
			let r = R * (1 + 0.045 * Math.sin(a * 3 + t * 2.1 + seed) + 0.03 * Math.sin(a * 5 - t * 3.3 + seed * 2) + jig * Math.sin(a * 4 + t * 14));
			for(const q of (tm.rip || [])){ const da = Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a)); r += R * 0.22 * q.k * Math.max(0, 1 - q.t) * Math.exp(-da * da * 3); }
			const along = Math.cos(a - ang);
			r *= 1 + stretch * along * along - stretch * 0.5;
			r += grow;
			const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
			if(i) c.lineTo(px, py); else c.moveTo(px, py);
		}
		c.closePath();
	}
	function linkPath(c, ax, ay, ar, bx, by, br, grow){
		// a soft neck between two joined globs (thinner in the middle when stretched)
		const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
		const w = Math.min(ar, br) * clamp(1.6 - d / ((ar + br) * 1.6), 0.45, 1) * 0.85 + grow;
		const mx = (ax + bx) / 2, my = (ay + by) / 2;
		c.beginPath();
		c.moveTo(ax + nx * ar * 0.8, ay + ny * ar * 0.8);
		c.quadraticCurveTo(mx + nx * w, my + ny * w, bx + nx * br * 0.8, by + ny * br * 0.8);
		c.lineTo(bx - nx * br * 0.8, by - ny * br * 0.8);
		c.quadraticCurveTo(mx - nx * w, my - ny * w, ax - nx * ar * 0.8, ay - ny * ar * 0.8);
		c.closePath();
	}
	function drawGlobs(ctx, vis, camX, camY, t){
		const globs = [];
		for(const b of vis) if(ME.isTM(b) || (b.tm && !b.alive && b.dying != null)) globs.push(b);
		if(!globs.length) return;
		const byId = new Map(globs.map(b => [b.id, b]));
		const seen = new Set();
		for(const g0 of globs){
			if(seen.has(g0)) continue;
			// the linked group
			const grp = [], st = [g0];
			while(st.length){ const q = st.pop(); if(seen.has(q)) continue; seen.add(q); grp.push(q); if(q.tml) for(const id of q.tml.keys()){ const m = byId.get(id); if(m && !seen.has(m)) st.push(m); } }
			drawGroup(ctx, grp, byId, camX, camY, t);
		}
	}
	function drawGroup(ctx, grp, byId, camX, camY, t){
		let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
		const P = grp.map(b => {
			let R = ME.bodyRadius(b) * 1.05;
			if(!b.alive){ R *= 1 + Math.min(1, (b.dying || 0) / 0.35) * 0.6; }
			R *= 0.4 + 0.6 * Math.min(1, b.age * 5);
			const x = b.x - camX, y = b.y - camY;
			x0 = Math.min(x0, x - R * 1.5); y0 = Math.min(y0, y - R * 1.5); x1 = Math.max(x1, x + R * 1.5); y1 = Math.max(y1, y + R * 1.5);
			for(const q of (b.tm && b.tm.rip) || []) q.t += 1 / 30;
			if(b.tm && b.tm.rip) b.tm.rip = b.tm.rip.filter(q => q.t < 1);
			return { b, x, y, R, a: b.alive ? 1 : Math.max(0, 1 - (b.dying || 0) / 0.35) };
		});
		const W = Math.ceil(x1 - x0 + 8), H = Math.ceil(y1 - y0 + 8);
		if(W > 3000 || H > 3000) return;
		const lead = grp[0], tm = lead.tm || {}, col = tm.mode === 'convert' && TQ.get(tm.tech) ? (tm.power < 0 ? TQ.get(tm.tech).reversedColor : TQ.get(tm.tech).color) : MODE_COL[tm.mode] || '#5ff2c4';
		const base = MODE_COL[tm.mode] || '#5ff2c4';
		const c = off(W, H); if(!c) return;
		const ox = -x0 + 4, oy = -y0 + 4;
		const colOf = (b) => { const m = b.tm || {}; return MODE_COL[m.mode] || '#5ff2c4'; };
		const tcolOf = (b) => { const m = b.tm || {}, d = m.mode === 'convert' && TQ.get(m.tech); return d ? (m.power < 0 ? d.reversedColor : d.color) : colOf(b); };
		const shapes = (grow, fill) => {
			for(const q of P){ c.fillStyle = fill || colOf(q.b); globPath(c, q.b, q.x + ox, q.y + oy, q.R, t, grow); c.fill(); }
			for(const q of P){ if(!q.b.tml) continue; for(const id of q.b.tml.keys()){ const o = P.find(r => r.b.id === id); if(!o || o.b.id < q.b.id) continue;
				if(fill) c.fillStyle = fill;
				else { const lg = c.createLinearGradient(q.x + ox, q.y + oy, o.x + ox, o.y + oy); lg.addColorStop(0, colOf(q.b)); lg.addColorStop(1, colOf(o.b)); c.fillStyle = lg; }
				linkPath(c, q.x + ox, q.y + oy, q.R, o.x + ox, o.y + oy, o.R, grow); c.fill(); } }
		};
		// the union: an outline pass grown outward, then the body on top — the outline only survives at the outer edge
		shapes(4, '#04201a');
		shapes(0, null);
		// inside the blob: a gradient body, the target colour swirling, bubbles, a specular highlight
		c.globalCompositeOperation = 'source-atop';
		const gx = (x0 + x1) / 2 + ox, gy = (y0 + y1) / 2 + oy, gr = Math.max(W, H) * 0.6;
		const g = c.createRadialGradient(gx - gr * 0.25, gy - gr * 0.3, 2, gx, gy, gr);
		g.addColorStop(0, hexA('#ffffff', 0.5)); g.addColorStop(0.45, hexA('#ffffff', 0.08)); g.addColorStop(1, hexA('#04201a', 0.25));
		c.fillStyle = g; c.fillRect(0, 0, W, H);
		for(const q of P){
			const seed = (q.b.tm && q.b.tm.seed) || 0;
			// the colour it gives things swirls inside it
			c.strokeStyle = hexA(tcolOf(q.b), 0.6); c.lineWidth = Math.max(2, q.R * 0.12);
			c.beginPath(); c.arc(q.x + ox, q.y + oy, q.R * 0.55, t * 1.3 + seed, t * 1.3 + seed + 2.2); c.stroke();
			c.beginPath(); c.arc(q.x + ox, q.y + oy, q.R * 0.32, -t * 1.9 + seed, -t * 1.9 + seed + 1.6); c.stroke();
			// bubbles rising through it
			for(let i = 0; i < 5; i++){
				const ph = (t * (0.25 + i * 0.07) + i * 0.37 + seed) % 1, bx = q.x + ox + Math.sin(i * 2.1 + seed + t * 0.8) * q.R * 0.5, by = q.y + oy + q.R * (0.6 - ph * 1.2);
				c.fillStyle = hexA('#ffffff', 0.35 * Math.sin(ph * Math.PI)); c.beginPath(); c.arc(bx, by, 1.5 + (i % 3), 0, TAU); c.fill();
			}
			// ripples where something passed through
			for(const r of (q.b.tm && q.b.tm.rip) || []){ c.strokeStyle = hexA('#ffffff', 0.6 * (1 - r.t)); c.lineWidth = 2; c.beginPath(); c.arc(q.x + ox + Math.cos(r.a) * q.R * 0.6, q.y + oy + Math.sin(r.a) * q.R * 0.6, q.R * (0.15 + r.t * 0.8), 0, TAU); c.stroke(); }
			// the specular highlight
			c.fillStyle = hexA('#ffffff', 0.5); c.beginPath(); c.ellipse(q.x + ox - q.R * 0.35, q.y + oy - q.R * 0.42, q.R * 0.28, q.R * 0.14, -0.5, 0, TAU); c.fill();
		}
		// the gel's meniscus: a bright rim just inside the edge, cut from the union itself so it has no seams either
		const r2 = off2(W, H);
		if(r2){
			const save = c; const sh2 = (grow, fill, op) => { r2.globalCompositeOperation = op; r2.fillStyle = fill;
				for(const q of P){ globPath(r2, q.b, q.x + ox, q.y + oy, q.R, t, grow); r2.fill(); }
				for(const q of P){ if(!q.b.tml) continue; for(const id of q.b.tml.keys()){ const o = P.find(r => r.b.id === id); if(!o || o.b.id < q.b.id) continue; linkPath(r2, q.x + ox, q.y + oy, q.R, o.x + ox, o.y + oy, o.R, grow); r2.fill(); } } };
			sh2(0, '#ffffff', 'source-over');
			sh2(-Math.max(3, Math.min(7, P[0].R * 0.1)), '#000000', 'destination-out');
			save.globalCompositeOperation = 'source-atop'; save.globalAlpha = 0.55;
			save.drawImage(CV2.c, 0, 0, W, H, 0, 0, W, H);
			save.globalAlpha = 1;
		}
		c.globalCompositeOperation = 'source-over';
		// onto the world: translucent, so what is behind (and passing through) shows
		ctx.save();
		ctx.globalAlpha = 0.78 * Math.min(1, ...P.map(q => q.a));
		ctx.drawImage(CV.c, 0, 0, W, H, x0 - 4, y0 - 4, W, H);
		ctx.globalAlpha = 1;
		// its mode, faintly, at the heart of the biggest glob
		const big = P.reduce((m, q) => q.R > m.R ? q : m, P[0]);
		if(big.R > 12){
			ctx.font = 'bold ' + Math.round(clamp(big.R * 0.55, 10, 22)) + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			ctx.fillStyle = hexA('#0b1f1a', 0.55);
			const label = tm.mode === 'revert' ? '↺' : tm.mode === 'attune' ? (tm.shift > 0 ? '+' : '') + tm.shift : tm.mode === 'none' ? '' : '⚗';
			ctx.fillText(label, big.x, big.y + 1);
		}
		ctx.restore();
	}

	/* ================================================================== world hook: register the blob layer */
	ME.registerWorldHook({ init(W){ (W.drawHooks || (W.drawHooks = [])).push(drawGlobs); } });

	root.MagicTransmutation = { BAL, groundOp };
})(typeof window !== 'undefined' ? window : globalThis);
