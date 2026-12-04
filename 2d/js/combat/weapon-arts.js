/*
 * WEAPON ARTS — what a weapon's special (E) unleashes, on top of its own motion. Each Art is an ability keyed by its own id; the item in hand names it.
 * -------------------------------------------------------------------------
 * The power comes from Strength:  damage ×(1 + Strength/20) · size ×(1 + Strength/40, up to ×3.5)
 * and every tier adds something new:   Adept 10 · Master 25 · Grandmaster 50 · Legend 100 (a feat with a name)
 *
 *   sword       Arc of Dawn — a crescent of light flies out · fan of three · the cuts it leaves explode · WORLDSPLITTER: the screen is cut in half
 *   daggers     Thousand Cuts — every cut marks; the marks burst · phantoms strike nearby foes · PHANTOM MASSACRE: every foe in sight, thrice
 *   spear       Skypiercer — on landing, a lance of light thrusts ahead · a shockwave · lances rain on the line · HEAVEN LANCE: a beam from the sky at your cursor
 *   greatsword  Earthsunder — fissures run both ways (stronger the longer you charged) · pillars · more fissures · TITAN'S VERDICT: a wall of force
 *   gauntlets   Meteor Grip — a shockwave from the slam · a second · three marching quakes · STARFALL: you leap and come down as a meteor
 *   hammer      Quake — a ring of force that stuns · aftershocks · fissures · CATACLYSM: everything on the ground for a screen around
 *   scythe      Reaper's Harvest — foes are pulled in and reaped (heals you) · reaps twice · a spectral sweep · SOUL HARVEST: a scythe the size of the sky
 *   glaive      Cyclone — a cutting whirlwind drifts ahead, pulling foes in · lasts longer · two · TEMPEST: a storm
 *   whip        Lightning Lash — lightning jumps foe to foe · more jumps · more · STORM LASH: twelve jumps and bolts from the sky
 *   chain       Chain Prison — chains bind foes around you and burn · longer · they are dragged in and burst · INFERNAL CHAINS: across the screen
 *   staff       Pillar Strike — on landing, a shockwave and a barrier that eats bolts · longer · a pillar of force · AXIS MUNDI: a fortress and a heal
 * In PvP an Art's blow against a player is capped at 30% of their health (pvp-arena.js).
 */
(function(){
	'use strict';
	const MM = window.MeleeMode;
	if(!MM || !MM.emit) return;
	const emit = MM.emit, TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
	const TIER_NAME = ['', 'Adept', 'Master', 'Grandmaster', 'Legend'];

	function strength(){ return Math.max(0, (typeof stats !== 'undefined' && stats && stats.strength) || 0); }
	function powerNow(){ const s = strength(); return { s, T: s >= 100 ? 4 : s >= 50 ? 3 : s >= 25 ? 2 : s >= 10 ? 1 : 0, k: 1 + s / 20, r: 1 + Math.min(2.5, s / 40) }; }
	MM.artPower = powerNow;

	/* ---------- dealing an Art's damage: the same path as a melee blow (boss weak points, gear, Break, PvP) ---------- */
	let serial = 0;
	function hit(en, dmg, o){
		if(!en || en.dead || !(dmg > 0)) return;
		o = o || {};
		if(powerNow().T >= 4) dmg *= 0.5;      // the Strength-100 Arts hit for half
		const dir = o.dir || Math.sign((en.x + en.w / 2) - (player.x + player.w / 2)) || 1;
		const ev = { source: player, target: en, amount: dmg, direction: dir,
			knockback: { x: o.kx != null ? o.kx : 8, y: o.ky != null ? o.ky : -3, duration: 14 }, hitstun: 16,
			attackType: o.type || 'heavy', attackId: 'art' + (serial++), weaponId: MM.weapon().id, poiseDamage: o.poise || 6,
			tags: ['physical', 'melee', 'art'], name: o.name || 'Art', pull: null, pullPower: 0, interrupt: true, bounce: false, art: true };
		for(let i = 0; i < MM.damageListeners.length; i++){ try { MM.damageListeners[i](ev); } catch(e){} }
		const reaction = MM.applyReaction(en, ev, Math.max(0, ev.amount));
		if(o.stun && MM.poiseOf(en) < 12) en.stunTimer = Math.max(en.stunTimer || 0, o.stun);
		if(o.launch && MM.poiseOf(en) < 12){ en._kbVy = -o.launch; en._kbTimer = Math.max(en._kbTimer || 0, 18); }
		emit('attackHit', { event: ev, reaction, target: en });
		return ev.amount;
	}
	const cx = (en) => en.x + en.w / 2, cy = (en) => en.y + en.h / 2;
	function inCircle(en, x, y, r){ const nx = clamp(x, en.x, en.x + en.w), ny = clamp(y, en.y, en.y + en.h); return Math.hypot(nx - x, ny - y) <= r; }
	function inSeg(en, x0, y0, x1, y1, w){
		const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
		const t = clamp(((cx(en) - x0) * dx + (cy(en) - y0) * dy) / L2, 0, 1);
		const px = x0 + dx * t, py = y0 + dy * t;
		return inCircle(en, px, py, w / 2 + Math.min(en.w, en.h) * 0.25);
	}
	const foes = () => MM.targets().filter(e => e && !e.dead && !(e.hp <= 0));
	function area(x, y, r, dmg, o){ let n = 0, total = 0; for(const en of foes()) if(inCircle(en, x, y, r)){ total += hit(en, dmg, o) || 0; n++; } return { n, total }; }
	function band(x0, y0, x1, y1, w, dmg, o){ let total = 0; for(const en of foes()) if(inSeg(en, x0, y0, x1, y1, w)) total += hit(en, dmg, o) || 0; return total; }
	const shake = (a, d) => { if(typeof shakeScreen === 'function') shakeScreen(a, d); };
	function heal(n){ if(typeof health === 'undefined' || typeof maxHealth === 'undefined' || !(n > 0)) return; health = Math.min(maxHealth, health + n); if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x: player.x + player.w / 2, y: player.y - 30, text: '+' + Math.round(n), age: 0, color: '#7dffb5' }); }
	function sparks(x, y, n, colors, sp){ if(typeof particles === 'undefined') return; for(let i = 0; i < n; i++){ const a = Math.random() * TAU, v = (sp || 5) * (0.4 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 16 + Math.random() * 16, color: colors[i % colors.length] }); } }

	function burstAt(x, y, n, cols, sp){ sparks(x, y, n, cols, sp); }
	function sparkRing(x, y, col){ OBJ.push({ kind: 'ring', x, y, r: 150, life: 26, t: 0, col, w: 9, hit: new Set() }); OBJ.push({ kind: 'ring', x, y, r: 90, life: 18, t: 0, col: '#ffffff', w: 5, hit: new Set() }); }
	/* ---------- the live objects an Art leaves in the world, and timed beats ---------- */
	const OBJ = [], LATER = [];
	let flash = 0, dim = 0, banner = null;
	function later(frames, fn){ LATER.push({ t: frames, fn }); }
	function add(o){ o.t = 0; o.hit = o.hit || new Set(); OBJ.push(o); if(OBJ.length > 80) OBJ.shift(); return o; }
	function feat(name, color){ banner = { name, color: color || '#ffe9a8', t: 0, life: 230, sub: 'Strength ' + powerNow().s + ' · ' + (MM.weapon().name || '') }; flash = 10; dim = 70; MM.hitstop = Math.max(MM.hitstop, 10); shake(14, 22); burstAt(player.x + player.w / 2, player.y + player.h / 2, 40, [color || '#ffe9a8', '#ffffff'], 9); }
	const aimOf = () => (MM.atk && MM.atk.aim) || MM.sampleAim();
	const feet = () => ({ x: player.x + player.w / 2, y: player.y + player.h });
	const mid = () => ({ x: player.x + player.w / 2, y: player.y + player.h * 0.45 });
	const cursor = () => ({ x: (typeof mouseScreenX === 'number' ? mouseScreenX : 0) + camera.x, y: (typeof mouseScreenY === 'number' ? mouseScreenY : 0) + camera.y });

	const ARTS = {
		arc_of_dawn(P){
			const a = aimOf(), m = mid(), B = 70 * P.k, n = P.T >= 2 ? 3 : 1;
			for(let i = 0; i < n; i++){
				const ang = Math.atan2(a.y, a.x) + (i - (n - 1) / 2) * 0.28;
				add({ kind: 'wave', x: m.x, y: m.y, vx: Math.cos(ang) * 13, vy: Math.sin(ang) * 13, r: 46 * P.r, life: P.T >= 4 ? 75 : 40, dmg: B * 1.2, col: '#fff1c0', blast: P.T >= 3 ? B : 0, blastR: 90 * P.r });
			}
			if(P.T >= 4){
				later(7, () => {      // the screen is cut almost at once
					const y = player.y + player.h * 0.45, x0 = camera.x - 100, x1 = camera.x + (typeof canvas !== 'undefined' ? canvas.width : 1600) + 100;
					feat('WORLDSPLITTER', '#ffffff');
					band(x0, y, x1, y, 120 * P.r, B * 6, { name: 'Worldsplitter', kx: 14, ky: -6, poise: 20 });
					add({ kind: 'cut', x: x0, y, x1, life: 84, w: 30 * P.r, slow: true, sweep: 7 });      // the cut hangs in the air, widening, then closes
					dim = 90; MM.hitstop = Math.max(MM.hitstop, 14); shake(16, 40);
				});
			}
		},
		thousand_cuts(P){
			const B = 70 * P.k, def = MM.atk && MM.atk.def, dur = def ? def.active + 2 : 20;
			MM._artMarking = true;
			later(dur, () => {
				MM._artMarking = false;
				for(const en of foes()){ const k = en._artMarks || 0; if(!k) continue; en._artMarks = 0; hit(en, B * 0.35 * k, { name: 'Thousand Cuts', kx: 5 }); add({ kind: 'ring', x: cx(en), y: cy(en), r: 50, life: 14, col: '#ff8fb0' }); }
				const blinks = P.T >= 3 ? 5 : P.T >= 2 ? 2 : 0;
				if(blinks){
					const m = mid(), list = foes().filter(e => Math.hypot(cx(e) - m.x, cy(e) - m.y) < 420 * P.r).sort((p, q) => Math.hypot(cx(p) - m.x, cy(p) - m.y) - Math.hypot(cx(q) - m.x, cy(q) - m.y)).slice(0, blinks);
					list.forEach((en, i) => later(i * 4, () => { hit(en, B * 0.8, { name: 'Phantom', kx: 6 }); add({ kind: 'phantom', x0: m.x, y0: m.y, x: cx(en), y: cy(en), life: 14 }); }));
				}
				if(P.T >= 4){
					feat('PHANTOM MASSACRE', '#ff9ab8');
					const m = mid(), all = foes().filter(e => Math.hypot(cx(e) - m.x, cy(e) - m.y) < 1000);
					for(let k = 0; k < 3; k++) all.forEach((en, i) => later(6 + k * 8 + i, () => { hit(en, B * 1.4, { name: 'Phantom Massacre', kx: 4 }); add({ kind: 'phantom', x0: cx(en) - 60 + Math.random() * 120, y0: cy(en) - 80, x: cx(en), y: cy(en), life: 12 }); }));
				}
			});
		},
		skypiercer(P){ landing(() => {
			const a = aimOf(), f = feet(), m = mid(), B = 70 * P.k, dx = Math.sign(a.x) || player.facing || 1, len = 260 * P.r;
			band(m.x, m.y, m.x + dx * len, m.y, 44 * Math.sqrt(P.r), B * 1.3, { name: 'Skypiercer', kx: 10, ky: -2 });
			add({ kind: 'lance', x: m.x, y: m.y, x1: m.x + dx * len, life: 18, w: 18 * Math.sqrt(P.r) });
			if(P.T >= 2){ area(f.x, f.y - 10, 110 * P.r, B * 0.7, { name: 'Skypiercer', ky: -6 }); add({ kind: 'ring', x: f.x, y: f.y - 6, r: 110 * P.r, life: 18, col: '#f3e2b0' }); }
			if(P.T >= 3) for(let i = 1; i <= 5; i++) later(i * 5, () => { const x = m.x + dx * len * i / 5; area(x, m.y, 70 * P.r, B * 0.8, { name: 'Raining Lances', ky: 4 }); add({ kind: 'beam', x, y: m.y, w: 18, life: 14, col: '#ffe9b0' }); });
			if(P.T >= 4){ const c = cursor(); later(14, () => { feat('HEAVEN LANCE', '#fff1c0'); area(c.x, c.y, 160 * P.r, B * 7, { name: 'Heaven Lance', ky: -10, poise: 20 }); add({ kind: 'beam', x: c.x, y: c.y, w: 120 * P.r, life: 40, col: '#ffffff', big: true }); }); }
		}); },
		earthsunder(P){
			const def = MM.atk && MM.atk.def, ch = def && def._charge != null ? def._charge : 0.5, mul = 0.6 + 0.8 * ch, f = feet(), B = 70 * P.k * mul;
			const fiss = (dir, delay, scale) => later(delay, () => add({ kind: 'fissure', x: f.x, y: f.y, vx: dir * 11, life: 36, h: 60 * P.r * scale, dmg: B * 1.4 * scale, pillars: P.T >= 2 }));
			fiss(1, 0, 1); fiss(-1, 0, 1);
			if(P.T >= 3){ fiss(1, 10, 0.8); fiss(-1, 10, 0.8); fiss(1, 20, 0.7); fiss(-1, 20, 0.7); }
			if(P.T >= 4){ const dx = player.facing || 1; later(12, () => { feat("TITAN'S VERDICT", '#ffcf7a'); const x = f.x + dx * 140; band(x, f.y, x, f.y - 700, 220 * P.r, B * 8, { name: "Titan's Verdict", kx: 16, ky: -10, poise: 24 }); add({ kind: 'beam', x, y: f.y - 300, w: 200 * P.r, life: 40, col: '#ffd27a', big: true }); add({ kind: 'crack', life: 60 }); }); }
		},
		meteor_grip(P){
			const B = 70 * P.k, dx = player.facing || 1;
			const quake = (i, delay) => later(delay, () => { const f = feet(), x = f.x + dx * (40 + i * 90); area(x, f.y - 20, 120 * P.r, B * 1.2, { name: 'Meteor Grip', launch: 9, poise: 10 }); add({ kind: 'ring', x, y: f.y - 8, r: 120 * P.r, life: 18, col: '#ffe08a' }); shake(5, 8); });
			quake(0, 4);
			if(P.T >= 2) quake(0, 14);
			if(P.T >= 3){ quake(1, 22); quake(2, 30); }
			if(P.T >= 4){
				later(36, () => { player.vy = -26; player.onGround = false; });
				later(64, () => { player.vy = 34; });
				landing(() => { const f = feet(); feat('STARFALL', '#ffb070'); area(f.x, f.y - 20, 260 * P.r, B * 7, { name: 'Starfall', launch: 14, poise: 24 }); add({ kind: 'ring', x: f.x, y: f.y, r: 260 * P.r, life: 30, col: '#ff9a50', w: 10 }); add({ kind: 'crater', x: f.x, y: f.y, r: 160 * P.r, life: 90 }); }, 70);
			}
		},
		quake(P){
			const f = feet(), B = 70 * P.k;
			const ring = (k, delay) => later(delay, () => { const g = feet(); area(g.x, g.y - 15, 150 * P.r * k, B * 1.3 / k, { name: 'Quake', stun: 40, launch: 6, poise: 14 }); add({ kind: 'ring', x: g.x, y: g.y - 4, r: 150 * P.r * k, life: 20, col: '#ffb067', w: 8, flat: true }); shake(7, 10); });
			ring(1, 2);
			if(P.T >= 2){ ring(1.4, 14); ring(1.8, 26); }
			if(P.T >= 3){ for(const d of [-1, 1]) add({ kind: 'fissure', x: f.x, y: f.y, vx: d * 12, life: 30, h: 50 * P.r, dmg: B, pillars: true }); }
			if(P.T >= 4) later(20, () => { feat('CATACLYSM', '#ffb067'); for(const en of foes()) if(Math.abs(cx(en) - f.x) < 1000 && Math.abs((en.y + en.h) - f.y) < 260) hit(en, B * 6, { name: 'Cataclysm', launch: 16, poise: 24 }); add({ kind: 'quake', life: 70 }); });
		},
		reapers_harvest(P){
			const m = mid(), B = 70 * P.k, R = 220 * P.r;
			for(const en of foes()) if(Math.hypot(cx(en) - m.x, cy(en) - m.y) < R && MM.poiseOf(en) < 12){ en._kbVx = Math.sign(m.x - cx(en)) * 12; en._kbVy = -2; en._kbTimer = 12; }
			add({ kind: 'pull', x: m.x, y: m.y, r: R, life: 14 });
			const reap = (delay) => later(delay, () => { const c = mid(); const res = area(c.x, c.y, 130 * P.r, B * 1.1, { name: "Reaper's Harvest", kx: 7 }); heal(res.total * 0.15); add({ kind: 'reap', x: c.x, y: c.y, r: 130 * P.r, life: 16 }); });
			reap(10); if(P.T >= 2) reap(22);
			if(P.T >= 3){ const a = aimOf(); later(26, () => add({ kind: 'wave', x: mid().x, y: mid().y, vx: (Math.sign(a.x) || 1) * 11, vy: 0, r: 70 * P.r, life: 44, dmg: B * 1.2, col: '#c6f0d4', reap: true })); }
			if(P.T >= 4) later(30, () => { feat('SOUL HARVEST', '#b8ffd0'); let tot = 0; const c = mid(); for(const en of foes()) if(Math.abs(cx(en) - c.x) < 1000) tot += hit(en, B * 6, { name: 'Soul Harvest', kx: 10 }) || 0; heal(Math.min(maxHealth * 0.5, tot * 0.3)); add({ kind: 'reap', x: c.x, y: c.y, r: 900, life: 34, big: true }); });
		},
		cyclone(P){
			const a = aimOf(), m = mid(), B = 70 * P.k, dx = Math.sign(a.x) || player.facing || 1;
			const cyc = (off, big) => add({ kind: 'cyclone', x: m.x + dx * off, y: m.y, vx: dx * (big ? 2 : 3), r: (big ? 260 : 90) * P.r, life: big ? 240 : (P.T >= 2 ? 160 : 100), dmg: B * (big ? 0.6 : 0.3), every: 10 });
			cyc(60, false); if(P.T >= 3) cyc(-60, false);
			if(P.T >= 4) later(10, () => { feat('TEMPEST', '#b7f0e4'); cyc(160, true); });
		},
		lightning_lash(P){
			const a = aimOf(), m = mid(), B = 70 * P.k, jumps = P.T >= 4 ? 12 : 2 + P.T * 2, reach = 260 * P.r;
			let from = { x: m.x, y: m.y }, used = new Set(), first = true, d = B * 0.9;
			for(let i = 0; i < jumps; i++){
				let best = null, bd = 1e9;
				for(const en of foes()){ if(used.has(en)) continue; const dd = Math.hypot(cx(en) - from.x, cy(en) - from.y); if(first && (cx(en) - m.x) * (Math.sign(a.x) || 1) < -20) continue; if(dd < (first ? 420 * P.r : reach) && dd < bd){ bd = dd; best = en; } }
				if(!best) break;
				used.add(best); first = false;
				const src = from, en = best, dmg = d;
				later(i * 3, () => { hit(en, dmg, { name: 'Lightning Lash', stun: 20, kx: 3 }); add({ kind: 'bolt', x0: src.x, y0: src.y, x: cx(en), y: cy(en), life: 12 }); if(P.T >= 4){ hit(en, B * 1.5, { name: 'Storm Lash' }); add({ kind: 'bolt', x0: cx(en) + (Math.random() - 0.5) * 80, y0: camera.y - 20, x: cx(en), y: cy(en), life: 14, big: true }); } });
				from = { x: cx(best), y: cy(best) }; d *= 0.9;
			}
			if(P.T >= 4) feat('STORM LASH', '#d8e8ff');
		},
		chain_prison(P){
			const m = mid(), B = 70 * P.k, R = (P.T >= 4 ? 600 : 200) * P.r, ticks = P.T >= 4 ? 8 : 4;
			const bound = foes().filter(en => Math.hypot(cx(en) - m.x, cy(en) - m.y) < R);
			for(const en of bound){ if(MM.poiseOf(en) < 12) en.stunTimer = Math.max(en.stunTimer || 0, P.T >= 2 ? 110 : 70); else en.slowTimer = Math.max(en.slowTimer || 0, 90); }
			add({ kind: 'chains', x: m.x, y: m.y, list: bound, life: 18 * ticks });
			for(let i = 0; i < ticks; i++) later(10 + i * 18, () => bound.forEach(en => hit(en, B * 0.35, { name: 'Chain Prison', kx: 0, ky: 0, type: 'light', poise: 2 })));
			if(P.T >= 3) later(14 + ticks * 18, () => { const c = mid(); bound.forEach(en => { if(MM.poiseOf(en) < 12){ en._kbVx = Math.sign(c.x - cx(en)) * 14; en._kbTimer = 12; } hit(en, B * 1.5, { name: 'Chains Burst' }); add({ kind: 'ring', x: cx(en), y: cy(en), r: 60, life: 14, col: '#d5deea' }); }); });
			if(P.T >= 4){ feat('INFERNAL CHAINS', '#ff9a6a'); later(20 + ticks * 18, () => bound.forEach(en => hit(en, B * 4, { name: 'Infernal Chains', poise: 20 }))); }
		},
		pillar_strike(P){ landing(() => {
			const f = feet(), B = 70 * P.k;
			area(f.x, f.y - 20, 120 * P.r, B * 1.1, { name: 'Pillar Strike', launch: 7 });
			add({ kind: 'ring', x: f.x, y: f.y - 6, r: 120 * P.r, life: 18, col: '#b9dcff' });
			add({ kind: 'dome', life: P.T >= 4 ? 360 : P.T >= 2 ? 210 : 120, r: (P.T >= 4 ? 160 : 90) * Math.sqrt(P.r) });
			if(P.T >= 3){ band(f.x, f.y, f.x, f.y - 500, 90 * P.r, B * 1.5, { name: 'Pillar of Force', launch: 12 }); add({ kind: 'beam', x: f.x, y: f.y - 250, w: 70 * P.r, life: 22, col: '#cfe6ff' }); }
			if(P.T >= 4){ feat('AXIS MUNDI', '#cfe6ff'); band(f.x, f.y, f.x, f.y - 1100, 180 * P.r, B * 6, { name: 'Axis Mundi', launch: 16, poise: 24 }); add({ kind: 'beam', x: f.x, y: f.y - 500, w: 170 * P.r, life: 40, col: '#ffffff', big: true }); heal(maxHealth * 0.2); }
		}); },
	};
	/* spear and staff unleash when they come down from the vault */
	let pendingLand = null;
	function landing(fn, minFrames){ pendingLand = { fn, t: 0, min: minFrames || 4 }; }

	/* ---------- Lightstep (the Lightstep Blade's special) ----------
	   A dash through foes along your aim that leaves a light anchor where you started; B warps back to it. */
	ARTS.lightstep = function(P){
		const a = aimOf(), m = mid(), dx = Math.sign(a.x) || player.facing || 1, B = 70 * P.k, len = 260 * Math.sqrt(P.r);
		if(typeof lightAnchors !== 'undefined'){
			lightAnchors.push({ x: m.x, y: m.y, timer: (typeof LIGHT_ANCHOR_DURATION !== 'undefined' ? LIGHT_ANCHOR_DURATION : 180) * 2 });
			if(typeof LIGHT_ANCHOR_MAX !== 'undefined' && lightAnchors.length > LIGHT_ANCHOR_MAX) lightAnchors.shift();
		}
		player._knockbackVx = dx * 24; player._knockbackVy = 0; player._knockbackTimer = 11;      // the dash moves through the world's collision like any shove
		add({ kind: 'lance', x: m.x, y: m.y, x1: m.x + dx * len, life: 16, w: 22 });
		later(8, () => { const e = mid(); band(m.x, m.y, e.x, e.y, 70, B * 1.4, { name: 'Lightstep', kx: dx * 6, ky: -2 }); burstAt(e.x, e.y, 16, ['#ffd700', '#ffffff'], 6); });
		if(P.T >= 4) later(12, () => { feat('DAWNBREAK', '#ffe9a8'); const e = mid(); area(e.x, e.y, 260, B * 5, { name: 'Dawnbreak', poise: 20 }); add({ kind: 'ring', x: e.x, y: e.y, r: 260, life: 24, col: '#ffd700', w: 10 }); });
	};

	/* ---------- Ember Rend (Ashfang Sword) ----------
	   Three burning cuts hang in the air ahead of you and burst after 0.6 s (five at Strength 25+). */
	ARTS.ember_rend = function(P){
		const a = aimOf(), m = mid(), dx = Math.sign(a.x) || player.facing || 1, B = 70 * P.k, n = P.T >= 2 ? 5 : 3;
		for(let i = 0; i < n; i++){
			const x = m.x + dx * (60 + i * 55), y = m.y + (i % 2 ? -22 : 18);
			add({ kind: 'ring', x, y, r: 34, life: 36, col: '#ff8a3a', w: 5 });
			later(36, () => { area(x, y, 70 * P.r, B * 1.1, { name: 'Ember Rend', kx: dx * 5, ky: -3 }); add({ kind: 'ring', x, y, r: 80 * P.r, life: 16, col: '#ffb067', w: 8 }); burstAt(x, y, 14, ['#ff8a3a', '#ffe0a0'], 6); });
		}
		if(P.T >= 4) later(40, () => { feat('ASHFALL', '#ffb067'); const c = mid(); area(c.x + dx * 200, c.y, 320, B * 5, { name: 'Ashfall', poise: 20 }); });
	};

	/* ---------- rifts (Riftfang) ----------
	   A violet tear in the air that bursts after `delay` frames and hurts what is near it. Its blow is an Art blow (ev.art),
	   so it never counts as a melee hit and Riftfang's sixth-hit rift can not make rifts of its own. */
	function rift(x, y, o){
		o = o || {};
		const P = powerNow(), B = 70 * P.k, small = !!o.small;
		const R = (small ? 80 : (o.big ? 150 : 110)) * P.r, delay = o.delay != null ? o.delay : (small ? 14 : 36);
		add({ kind: 'ring', x, y, r: R * 0.55, life: delay, col: '#b58cff', w: small ? 4 : 6 });
		add({ kind: 'glow', x, y, r: R * 0.7, life: delay, col: '#8a5cff' });
		later(delay, () => {
			area(x, y, R, B * (small ? 0.8 : 1.2), { name: 'Rift', kx: 0, ky: -3, poise: small ? 3 : 8 });
			add({ kind: 'ring', x, y, r: R * 1.1, life: 16, col: '#d7c2ff', w: small ? 6 : 9 });
			burstAt(x, y, small ? 10 : 18, ['#b58cff', '#ffffff', '#6a3cd8'], 6);
		});
	}

	/* ---------- Riftstep (Riftfang) ----------
	   A short dash forward. The rift is left where you started and bursts after 0.6 s, so a foe that follows you through it is
	   caught. Strength 10: wider · 25: a second rift where you land · 100: RIFTFALL, rifts open under every foe in sight. */
	ARTS.riftstep = function(P){
		const a = aimOf(), m = mid(), dx = Math.sign(a.x) || player.facing || 1;
		rift(m.x, m.y, { delay: 36, big: P.T >= 1 });
		player._knockbackVx = dx * 20; player._knockbackVy = 0; player._knockbackTimer = 9;      // a short dash through the world's collision
		for(let i = 1; i <= 4; i++) later(i * 2, () => { const c = mid(); sparks(c.x - dx * 30, c.y, 4, ['#b58cff', '#ffffff'], 3); });
		if(P.T >= 2) later(11, () => { const e = mid(); rift(e.x, e.y, { delay: 26, big: true }); });
		if(P.T >= 4) later(16, () => { feat('RIFTFALL', '#c6a8ff'); for(const en of foes().slice(0, 40)) rift(cx(en), cy(en), { delay: 20, big: true }); });
	};

	/* ---------- Meteor Leap (Twinstar Gauntlets) ----------
	   Leap toward the cursor and land as a meteor; the shockwave grows with Strength. */
	ARTS.meteor_leap = function(P){
		const c = cursor(), m = mid(), dx = c.x - m.x, B = 70 * P.k;
		// the shove that moves you also sets your height while it lasts, so the leap rises through it
		player._knockbackVx = Math.max(-26, Math.min(26, dx / 14)); player._knockbackVy = -22; player._knockbackTimer = 14; player.onGround = false;
		later(16, () => { player.vy = 30; });
		landing(() => {
			const f = feet(), R = 150 * P.r;
			area(f.x, f.y - 20, R, B * 1.6, { name: 'Meteor Leap', launch: 10, poise: 14 });
			add({ kind: 'ring', x: f.x, y: f.y, r: R, life: 22, col: '#ffd27a', w: 9 }); add({ kind: 'crater', x: f.x, y: f.y, r: R * 0.6, life: 70 });
			shake(8, 12);
			if(P.T >= 4){ feat('TWIN STARS', '#ffe9a8'); area(f.x, f.y - 20, R * 2.2, B * 5, { name: 'Twin Stars', launch: 16, poise: 24 }); }
		}, 12);
	};

	/* ---------- Faultline (the greatsword) ----------
	   Heavy attacks store fracture energy on the item (js/items/item-abilities.js, 'fracture'); E spends all of it in a wave along the ground:
	   faster, taller and harder the more was stored. Strength 10: a wave behind you too · 25: pillars and a follow-up wave · 100: WORLDSEAM. */
	ARTS.faultline = function(P){
		const inst = handItem(), r = inst && window.Items && Items.runtimeOf ? Items.runtimeOf(inst) : null;
		const e = clamp(((r && r.energy) || 0) / 100, 0.15, 1);
		if(r) r.energy = 0;
		const a = aimOf(), f = feet(), dx = Math.sign(a.x) || player.facing || 1, B = 70 * P.k * (0.5 + 2.1 * e);
		const wave = (dir, delay, k) => later(delay, () => add({ kind: 'fissure', x: f.x, y: f.y, vx: dir * (9 + 5 * e), life: Math.round(30 + 34 * e), h: (40 + 70 * e) * P.r * k, dmg: B * 1.3 * k, pillars: P.T >= 3 }));
		wave(dx, 0, 1);
		if(P.T >= 1) wave(-dx, 2, 0.6);
		if(P.T >= 2) wave(dx, 14, 0.7);
		add({ kind: 'ring', x: f.x, y: f.y - 6, r: 70 + 90 * e, life: 16, col: '#ffb067', w: 6, flat: true });
		shake(4 + 8 * e, 8 + 8 * e);
		if(P.T >= 4) later(10, () => { feat('WORLDSEAM', '#ffcf7a'); band(f.x - 1000, f.y - 30, f.x + 1000, f.y - 30, 90 * P.r, B * 3, { name: 'Worldseam', launch: 12, poise: 20 }); add({ kind: 'crack', life: 60 }); });
	};

	/* ---------- Collapse (Graviton Chain) ----------
	   Marks a spot at the cursor (within reach); after 0.7 s it pulls nearby foes in and bursts. Strength 10: wider · 25: the pulled foes are stunned
	   · 50: a second pull · 100: EVENT HORIZON, everything in sight is drawn in and crushed. */
	ARTS.collapse = function(P){
		const c = cursor(), m = mid(), B = 70 * P.k;
		let dx = c.x - m.x, dy = c.y - m.y; const d = Math.hypot(dx, dy) || 1, reach = 520 * Math.sqrt(P.r);
		if(d > reach){ dx *= reach / d; dy *= reach / d; }
		const x = m.x + dx, y = m.y + dy, R = (210 + (P.T >= 1 ? 70 : 0)) * P.r;
		add({ kind: 'glow', x, y, r: R * 0.45, life: 42, col: '#9a7cff' });
		add({ kind: 'ring', x, y, r: R, life: 42, col: '#b9a6ff', w: 4 });
		const pull = (range) => { add({ kind: 'pull', x, y, r: range, life: 16 }); for(let i = 0; i < 14; i++) later(i, () => { for(const en of foes()){ const ex = cx(en), ey = cy(en), dd = Math.hypot(ex - x, ey - y); if(dd < range && dd > 12 && MM.poiseOf(en) < 12){ en._kbVx = Math.sign(x - ex) * clamp(dd / 7 + 3, 3, 15); en._kbVy = clamp((y - ey) / 25, -2, 1); en._kbTimer = 4; } } }); };
		later(42, () => {
			pull(R * 1.2);
			later(15, () => {
				area(x, y, 100 * P.r, B * 1.1, { name: 'Collapse', poise: 8 });
				add({ kind: 'ring', x, y, r: 110 * P.r, life: 16, col: '#d7caff', w: 8 }); burstAt(x, y, 18, ['#9a7cff', '#ffffff'], 6);
				if(P.T >= 2) for(const en of foes()) if(inCircle(en, x, y, 130 * P.r) && MM.poiseOf(en) < 12) en.stunTimer = Math.max(en.stunTimer || 0, 60);
			});
			if(P.T >= 3) later(34, () => { pull(R * 1.2); later(15, () => { area(x, y, 100 * P.r, B * 0.9, { name: 'Collapse', poise: 8 }); add({ kind: 'ring', x, y, r: 110 * P.r, life: 14, col: '#d7caff', w: 8 }); }); });
			if(P.T >= 4) later(20, () => { feat('EVENT HORIZON', '#c6b8ff'); pull(1100); later(22, () => { const e = mid(); area(x, y, 220 * P.r, B * 5, { name: 'Event Horizon', poise: 20 }); add({ kind: 'ring', x, y, r: 260 * P.r, life: 26, col: '#b9a6ff', w: 10 }); }); });
		});
	};

	/* ---------- Aftershock (Seismic Fists) ----------
	   The slam sends out a shockwave, and a second, weaker one follows 0.5 s later from the same spot. Strength 10: wider · 25: a third wave ·
	   50: the quakes march forward · 100: GROUNDBREAKER. */
	ARTS.aftershock = function(P){
		const B = 70 * P.k, dx = player.facing || 1, f0 = feet();
		const wave = (delay, k, step, label) => later(delay, () => {
			const x = f0.x + dx * (40 + step * 90), R = (120 + (P.T >= 1 ? 30 : 0)) * k * P.r;
			area(x, f0.y - 20, R, B * 1.3 * k, { name: label, launch: 8 * k, poise: 10 * k });
			add({ kind: 'ring', x, y: f0.y - 8, r: R, life: 18, col: k < 1 ? '#d9b27a' : '#ffe08a', w: 8 * k + 2, flat: true });
			shake(5 * k + 1, 8);
		});
		wave(4, 1, 0, 'Seismic Fists');
		wave(34, 0.6, P.T >= 3 ? 1 : 0, 'Aftershock');
		if(P.T >= 2) wave(58, 0.45, P.T >= 3 ? 2 : 0, 'Aftershock');
		if(P.T >= 4) later(40, () => { feat('GROUNDBREAKER', '#ffd27a'); const f = feet(); area(f.x, f.y - 20, 260 * P.r, B * 5, { name: 'Groundbreaker', launch: 14, poise: 24 }); add({ kind: 'crater', x: f.x, y: f.y, r: 160 * P.r, life: 90 }); });
	};

	/* ---------- every Art is an ability, keyed by its own id (docs/item-rework.md §4) ----------
	   The ability records (name, family, cooldown) are in js/items/item-abilities.js; this gives them their action. */
	const FAMILY_SPECIAL = {};
	if(window.Items){
		for(const id of Object.keys(ARTS)){
			const ab = Items.ability(id);
			if(!ab) continue;
			ab.hooks.onActivate = (P) => ARTS[id](P);
			const fam = ab.params && ab.params.family;
			if(fam && !FAMILY_SPECIAL[fam] && id !== 'lightstep') FAMILY_SPECIAL[fam] = id;
		}
	}
	/* the item in hand (the game's stance), or null when there is no item system (3D preview, duels) */
	function handItem(){ try { return (window.Items && typeof playerData !== 'undefined' && playerData) ? Items.activeHandItem(playerData.equipment) : null; } catch(e){ return null; } }
	/* the special that E fires right now: the item's own, else its weapon family's */
	function currentSpecial(){
		const inst = handItem();
		const ab = inst && window.Items ? Items.specialOf(inst) : null;
		if(ab) return ab;
		const id = FAMILY_SPECIAL[MM.weapon().id];
		return id && window.Items ? Items.ability(id) : null;
	}
	/* each item keeps its own cooldown */
	MM.specialKey = function(){ const inst = handItem(); return inst ? inst.uid : this.weaponId; };

	/* ---------- the special swings: unleash the Art ---------- */
	MM.on('attackSwing', function(p){
		const d = p.attack; if(!d || !/^special/.test(d._key || d.id || '')) return;
		const sp = currentSpecial();
		const P = powerNow();
		if(sp && sp.hooks && sp.hooks.onActivate) sp.hooks.onActivate(P);
		else return;
		{ const col = MM.weapon().fxColor || '#ffe9a8', m0 = mid();
		  burstAt(m0.x, m0.y, 14 + P.T * 8, [col, '#ffffff'], 6 + P.T);
		  OBJ.push({ kind: 'ring', x: m0.x, y: m0.y, r: 70 + P.T * 22, life: 16, t: 0, col, w: 7, hit: new Set() });
		  OBJ.push({ kind: 'glow', x: m0.x, y: m0.y, r: 90 + P.T * 30, life: 14, t: 0, col, hit: new Set() }); }
		const name = (sp.name || 'Art') + (P.T ? ' · ' + TIER_NAME[P.T] : '');
		if(typeof dmgNumbers !== 'undefined') { dmgNumbers.push({ x: player.x + player.w / 2, y: player.y - 46, text: name + ' · Strength ' + P.s, age: 0, color: '#ffe08a' }); if(P.T >= 4) sparkRing(player.x + player.w / 2, player.y + player.h / 2, '#ffe9a8'); }
	});
	// daggers: every cut of the flurry marks what it struck
	MM.on('attackHit', function(p){ if(MM._artMarking && p.target && !p.event.art){ p.target._artMarks = Math.min(12, (p.target._artMarks || 0) + 1); } });
	// each special has its own cooldown; stronger Arts take longer to come back; gear's Cooldown reduction shortens it
	const cd0 = MM.specialCooldownSec;
	MM.specialCooldownSec = function(id){
		const sp = currentSpecial();
		const base = sp && sp.params && sp.params.cooldown ? sp.params.cooldown : cd0.call(this, id);
		return base * (1 + 0.15 * powerNow().T) * (window.Items && Items.cooldownMult ? Items.cooldownMult() : 1);
	};

	/* ---------- each frame ---------- */
	const late0 = MM.lateUpdate;
	MM.lateUpdate = function(){
		late0.call(this);
		if(this.hitstop > 0 && !dim) return;
		for(let i = LATER.length - 1; i >= 0; i--){ const L = LATER[i]; if(--L.t <= 0){ LATER.splice(i, 1); try { L.fn(); } catch(e){ console.error(e); } } }
		if(pendingLand){ pendingLand.t++; if((player.onGround && pendingLand.t > pendingLand.min) || pendingLand.t > 90){ const fn = pendingLand.fn; pendingLand = null; fn(); } }
		const list = foes();
		for(let i = OBJ.length - 1; i >= 0; i--){
			const o = OBJ[i]; o.t++;
			if(o.t > o.life){ OBJ.splice(i, 1); if(o.kind === 'wave' && o.blast){ area(o.x, o.y, o.blastR, o.blast, { name: 'Severed Light' }); OBJ.push({ kind: 'ring', x: o.x, y: o.y, r: o.blastR, life: 16, t: 0, col: '#ffffff', hit: new Set() }); } continue; }
			if(o.kind === 'wave'){
				o.x += o.vx; o.y += o.vy;
				(o.trail || (o.trail = [])).push({ x: o.x, y: o.y }); if(o.trail.length > 9) o.trail.shift();
				if(o.t % 2 === 0) sparks(o.x - Math.sign(o.vx || 1) * o.r * 0.4, o.y + (Math.random() - 0.5) * o.r, 2, o.reap ? ['#c6f0d4', '#ffffff'] : ['#fff1c0', '#ffd27a'], 2);
				for(const en of list) if(!o.hit.has(en) && inCircle(en, o.x, o.y, o.r * 0.7)){ o.hit.add(en); const d = hit(en, o.dmg, { name: o.reap ? 'Spectral Reap' : 'Arc of Dawn', kx: Math.sign(o.vx) * 8 }); if(o.reap) heal((d || 0) * 0.15); }
			} else if(o.kind === 'fissure'){
				o.x += o.vx; if(o.t % 2 === 0) sparks(o.x, o.y - 4, 3, ['#ffb067', '#8a6a4a', '#ffe0a0'], 4);
				for(const en of list) if(!o.hit.has(en) && Math.abs(cx(en) - o.x) < 26 + en.w / 2 && (en.y + en.h) > o.y - o.h && en.y < o.y + 10){ o.hit.add(en); hit(en, o.dmg, { name: 'Earthsunder', launch: 8, poise: 10 }); }
				if(o.pillars && o.t % 8 === 0) OBJ.push({ kind: 'pillar', x: o.x, y: o.y, h: o.h * 1.4, life: 14, t: 0, hit: new Set() });
			} else if(o.kind === 'cyclone'){
				o.x += o.vx; if(o.t % 3 === 0){ const a = Math.random() * TAU; sparks(o.x + Math.cos(a) * o.r * 0.8, o.y + Math.sin(a) * o.r * 0.4, 1, ['#b7f0e4', '#ffffff'], 3); }
				for(const en of list){ const d = Math.hypot(cx(en) - o.x, cy(en) - o.y); if(d < o.r * 1.5 && MM.poiseOf(en) < 12){ en._kbVx = Math.sign(o.x - cx(en)) * 4; en._kbVy = -1.5; en._kbTimer = 6; } }
				if(o.t % o.every === 0) area(o.x, o.y, o.r, o.dmg, { name: 'Cyclone', kx: 0, ky: -2, type: 'light', poise: 2 });
			} else if(o.kind === 'dome' && MM.foreignProjectiles){
				let ps = null; try { ps = MM.foreignProjectiles(); } catch(e){}
				const c = mid();
				if(ps) for(const p of ps){ if(p && !p.hasHit && Math.hypot(p.x - c.x, p.y - c.y) < o.r){ p.hasHit = true; p.dead = true; p.maxAge = 0; p.age = 9999; sparks(p.x, p.y, 6, ['#cfe6ff', '#ffffff'], 3); } }
			}
		}
		if(flash > 0) flash--;
		if(dim > 0) dim--;
		if(banner && ++banner.t > banner.life) banner = null;
	};

	/* ---------- what you see ---------- */
	const hud0 = MM.paintHud;
	MM.paintHud = function(c){
		if(typeof camera !== 'undefined' && (OBJ.length || dim || flash || banner)){
			const W = c.canvas.width, H = c.canvas.height, X = (x) => x - camera.x, Y = (y) => y - camera.y;
			c.save();
			if(dim){ c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(4,2,10,' + (0.45 * Math.min(1, dim / 20)).toFixed(3) + ')'; c.fillRect(0, 0, W, H); c.restore(); }
			c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
			for(const o of OBJ){
				const u = o.t / o.life, fade = 1 - u;
				if(o.kind === 'wave'){
					const ang = Math.atan2(o.vy, o.vx);
					if(o.trail) for(let i = 0; i < o.trail.length; i++){ const q = o.trail[i], k = (i + 1) / o.trail.length; c.save(); c.translate(X(q.x), Y(q.y)); c.rotate(ang); c.globalAlpha = k * 0.22 * Math.min(1, fade * 2); c.fillStyle = o.reap ? '#9fe8bd' : '#ffe9a8'; c.beginPath(); c.arc(-o.r * 0.4, 0, o.r * k, -1.1, 1.1); c.arc(-o.r * 0.85, 0, o.r * 0.96 * k, 1.05, -1.05, true); c.closePath(); c.fill(); c.restore(); }
					{ const gg = c.createRadialGradient(X(o.x), Y(o.y), 2, X(o.x), Y(o.y), o.r * 1.5); gg.addColorStop(0, o.reap ? 'rgba(170,255,200,0.35)' : 'rgba(255,236,170,0.4)'); gg.addColorStop(1, 'rgba(255,236,170,0)'); c.globalAlpha = Math.min(1, fade * 2); c.fillStyle = gg; c.beginPath(); c.arc(X(o.x), Y(o.y), o.r * 1.5, 0, TAU); c.fill(); }
					c.save(); c.translate(X(o.x), Y(o.y)); c.rotate(ang); c.globalAlpha = Math.min(1, fade * 1.5);
					c.fillStyle = o.reap ? 'rgba(170,255,200,0.75)' : 'rgba(255,236,170,0.8)';
					c.beginPath(); c.arc(-o.r * 0.4, 0, o.r, -1.2, 1.2); c.arc(-o.r * 0.85, 0, o.r * 0.96, 1.1, -1.1, true); c.closePath(); c.fill();
					c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(-o.r * 0.4, 0, o.r, -1.1, 1.1); c.stroke(); c.restore();
				} else if(o.kind === 'glow'){
					const r = o.r * (0.5 + 0.5 * u), gg = c.createRadialGradient(X(o.x), Y(o.y), 0, X(o.x), Y(o.y), r); gg.addColorStop(0, 'rgba(255,255,255,0.55)'); gg.addColorStop(0.35, (o.col || '#ffe9a8')); gg.addColorStop(1, 'rgba(0,0,0,0)');
					c.globalAlpha = fade * 0.7; c.fillStyle = gg; c.beginPath(); c.arc(X(o.x), Y(o.y), r, 0, TAU); c.fill();
				} else if(o.kind === 'ring'){
					{ const rr = o.r * (0.15 + 0.85 * u); if(!o.flat){ const gg = c.createRadialGradient(X(o.x), Y(o.y), rr * 0.6, X(o.x), Y(o.y), rr); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(1, (o.col || '#ffffff')); c.globalAlpha = fade * 0.22; c.fillStyle = gg; c.beginPath(); c.arc(X(o.x), Y(o.y), rr, 0, TAU); c.fill(); } }
					c.globalAlpha = fade; c.strokeStyle = o.col || '#ffffff'; c.lineWidth = (o.w || 5) * fade + 1;
					c.beginPath(); if(o.flat) c.ellipse(X(o.x), Y(o.y), o.r * (0.2 + 0.8 * u), o.r * 0.25 * (0.2 + 0.8 * u), 0, 0, TAU); else c.arc(X(o.x), Y(o.y), o.r * (0.15 + 0.85 * u), 0, TAU); c.stroke();
					c.globalAlpha = fade * 0.9; c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, (o.w || 5) * 0.35 * fade); c.stroke();
				} else if(o.kind === 'cut'){
					const gx1 = o.sweep ? o.x + (o.x1 - o.x) * Math.min(1, o.t / o.sweep) : o.x1; const fa = o.slow ? Math.min(1, u * 8) * Math.pow(fade, 0.75) : fade, sw = o.slow ? (0.5 + 0.5 * Math.sin(Math.min(1, u * 2.2) * Math.PI / 2)) * Math.max(0.15, fade) : fade;
					c.globalAlpha = fa; c.strokeStyle = '#ffffff'; c.lineWidth = o.w * sw + 2; c.beginPath(); c.moveTo(X(o.x), Y(o.y)); c.lineTo(X(gx1), Y(o.y)); c.stroke();
					c.strokeStyle = 'rgba(255,230,160,0.5)'; c.lineWidth = o.w * 3 * sw; c.beginPath(); c.moveTo(X(o.x), Y(o.y)); c.lineTo(X(gx1), Y(o.y)); c.stroke();
				c.globalAlpha = fa * 0.8; { const hg = c.createRadialGradient(X(gx1), Y(o.y), 0, X(gx1), Y(o.y), o.w * 3); hg.addColorStop(0, 'rgba(255,255,255,0.9)'); hg.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = hg; c.beginPath(); c.arc(X(gx1), Y(o.y), o.w * 3, 0, TAU); c.fill(); }
				} else if(o.kind === 'lance'){
					c.globalAlpha = fade; c.strokeStyle = 'rgba(255,230,170,0.6)'; c.lineWidth = o.w * 2.2; c.beginPath(); c.moveTo(X(o.x), Y(o.y)); c.lineTo(X(o.x1), Y(o.y)); c.stroke();
					c.strokeStyle = '#ffffff'; c.lineWidth = o.w * 0.6; c.beginPath(); c.moveTo(X(o.x), Y(o.y)); c.lineTo(X(o.x1), Y(o.y)); c.stroke();
				} else if(o.kind === 'beam'){
					const w = o.w * (o.big ? (0.6 + 0.4 * Math.sin(u * Math.PI)) : fade), top = Y(o.y) - (o.big ? 2000 : 260), bot = Y(o.y) + (o.big ? 120 : 30);
					const g = c.createLinearGradient(X(o.x) - w, 0, X(o.x) + w, 0); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.5, o.col); g.addColorStop(1, 'rgba(255,240,200,0)');
					c.globalAlpha = Math.min(1, fade * 1.6); c.fillStyle = g; c.fillRect(X(o.x) - w, top, w * 2, bot - top);
				} else if(o.kind === 'fissure' || o.kind === 'pillar'){
					const h = o.kind === 'pillar' ? o.h * Math.sin(u * Math.PI) : o.h * (0.6 + 0.4 * Math.random());
					c.globalAlpha = o.kind === 'pillar' ? 0.8 : fade; c.fillStyle = o.kind === 'pillar' ? 'rgba(255,190,110,0.8)' : 'rgba(255,170,80,0.85)';
					c.beginPath(); c.moveTo(X(o.x) - 14, Y(o.y)); c.lineTo(X(o.x), Y(o.y) - h); c.lineTo(X(o.x) + 14, Y(o.y)); c.closePath(); c.fill();
				} else if(o.kind === 'cyclone'){
					c.globalAlpha = Math.min(1, fade * 2) * 0.8; c.strokeStyle = '#b7f0e4'; c.lineWidth = 2;
					for(let i = 0; i < 6; i++){ const rr = o.r * (0.3 + i * 0.13), a0 = o.t * 0.3 + i; c.beginPath(); c.ellipse(X(o.x), Y(o.y) + (i - 3) * o.r * 0.12, rr, rr * 0.28, 0, a0, a0 + 4.2); c.stroke(); }
				} else if(o.kind === 'bolt'){
					const pts = []; { const n = 7; pts.push([X(o.x0), Y(o.y0)]); for(let i = 1; i < n; i++){ const t = i / n; pts.push([X(o.x0 + (o.x - o.x0) * t) + (Math.random() - 0.5) * 22, Y(o.y0 + (o.y - o.y0) * t) + (Math.random() - 0.5) * 22]); } pts.push([X(o.x), Y(o.y)]); }
					for(const pass of [[o.big ? 16 : 10, 'rgba(160,190,255,0.3)', 0.5], [o.big ? 4 : 2.5, o.big ? '#ffffff' : '#d8e8ff', 1]]){ c.globalAlpha = fade * pass[2]; c.strokeStyle = pass[1]; c.lineWidth = pass[0]; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }
				} else if(o.kind === 'phantom'){
					c.globalAlpha = fade; c.strokeStyle = '#ff9ab8'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(o.x0), Y(o.y0)); c.lineTo(X(o.x), Y(o.y)); c.stroke();
					c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(o.x) - 16, Y(o.y) - 16); c.lineTo(X(o.x) + 16, Y(o.y) + 16); c.moveTo(X(o.x) + 16, Y(o.y) - 16); c.lineTo(X(o.x) - 16, Y(o.y) + 16); c.stroke();
				} else if(o.kind === 'pull' || o.kind === 'reap'){
					c.globalAlpha = fade; c.strokeStyle = o.kind === 'pull' ? '#8fe0b0' : '#c6f0d4'; c.lineWidth = o.big ? 10 : 4;
					const r = o.kind === 'pull' ? o.r * (1 - u) : o.r; c.beginPath(); c.arc(X(o.x), Y(o.y), r, o.kind === 'reap' ? u * TAU - 1.5 : 0, o.kind === 'reap' ? u * TAU + 1.5 : TAU); c.stroke();
				} else if(o.kind === 'chains'){
					c.globalAlpha = Math.min(1, fade * 3); c.strokeStyle = '#d5deea'; c.lineWidth = 2; c.setLineDash([6, 4]);
					for(const en of o.list){ if(en.dead) continue; c.beginPath(); c.moveTo(X(cx(en)) + Math.sin(o.t * 0.3) * 4, Y(en.y + en.h) + 30); c.lineTo(X(cx(en)), Y(cy(en))); c.stroke(); }
					c.setLineDash([]);
				} else if(o.kind === 'dome'){
					const c0 = mid(); c.globalAlpha = Math.min(1, fade * 4) * (0.35 + 0.15 * Math.sin(o.t * 0.2)); c.strokeStyle = '#cfe6ff'; c.lineWidth = 3;
					c.beginPath(); c.arc(X(c0.x), Y(c0.y), o.r, 0, TAU); c.stroke(); c.globalAlpha *= 0.3; c.fillStyle = '#9fd0ff'; c.fill();
				} else if(o.kind === 'crater'){
					c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade * 0.6; c.fillStyle = '#2a1a10'; c.beginPath(); c.ellipse(X(o.x), Y(o.y), o.r, o.r * 0.18, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter';
				} else if(o.kind === 'crack' || o.kind === 'quake'){
					c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = fade * 0.7; c.strokeStyle = o.kind === 'crack' ? '#ffffff' : '#ffb067'; c.lineWidth = 2;
					for(let k = 0; k < 6; k++){ let x = W / 2, y = H / 2; c.beginPath(); c.moveTo(x, y); for(let j = 0; j < 6; j++){ x += Math.cos(k * 1.05 + j * 0.4) * 60; y += Math.sin(k * 1.05 + j * 0.3) * 50; c.lineTo(x, y); } c.stroke(); }
					c.restore();
				}
			}
			c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
			if(flash){ c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,255,255,' + (0.07 * flash).toFixed(3) + ')'; c.fillRect(0, 0, W, H); c.restore(); }
			if(banner){
				const L = banner.life || 90, a = Math.min(1, banner.t / 10) * Math.min(1, (L - banner.t) / 40), pop = banner.t < 14 ? 1 + (1 - banner.t / 14) * 0.45 : 1;
				c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.textAlign = 'center'; c.textBaseline = 'middle';
				const fs = Math.round(H * 0.075 * pop), y = H * 0.3;
				// a band of light behind the name, wide at the start and settling
				const bw = W * (0.35 + 0.25 * Math.min(1, banner.t / 18));
				const g = c.createLinearGradient(W / 2 - bw, 0, W / 2 + bw, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(8,4,16,0.62)'); g.addColorStop(1, 'rgba(0,0,0,0)');
				c.fillStyle = g; c.fillRect(W / 2 - bw, y - fs * 0.9, bw * 2, fs * 2.2);
				c.font = 'bold ' + fs + 'px Georgia, serif'; c.shadowColor = banner.color; c.shadowBlur = 26;
				c.lineWidth = 8; c.strokeStyle = 'rgba(10,6,0,0.9)'; c.strokeText(banner.name, W / 2, y);
				const tg = c.createLinearGradient(0, y - fs * 0.5, 0, y + fs * 0.5); tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, banner.color); tg.addColorStop(1, banner.color);
				c.fillStyle = tg; c.fillText(banner.name, W / 2, y);
				c.shadowBlur = 0; c.globalAlpha = a * 0.9; c.fillStyle = banner.color; c.fillRect(W / 2 - bw * 0.7 * Math.min(1, banner.t / 20), y + fs * 0.62, bw * 1.4 * Math.min(1, banner.t / 20), 2);
				if(banner.sub){ c.font = 'bold ' + Math.round(H * 0.026) + 'px sans-serif'; c.fillStyle = '#f1ecff'; c.globalAlpha = a * 0.85; c.fillText(banner.sub, W / 2, y + fs * 0.95); }
				c.restore();
			}
			c.restore();
		}
		hud0.call(this, c);
	};
	/* the toolkit, so a new weapon's special can be written as its own module with the same damage path */
	window.WeaponArts = { ARTS, power: powerNow, currentSpecial, rift,
		toolkit: { hit, area, band, add, later, landing, feat, heal, sparks, burstAt, foes, aimOf, mid, feet, cursor, shake } };
})();
