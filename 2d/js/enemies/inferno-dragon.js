/* =============================================================
   IGNAROTH REBORN — the Inferno Dragon as a raid-scale boss (window.InfernoDragon)
   -------------------------------------------------------------
   Takes over Ignaroth from ignaroth-kit.js: the old kit stays loaded for its fire engine (window.IgFire — the
   turbulent additive flame particles) and as a fallback while the new sheets load; this file replaces
   updateIgnaroth / drawIgnarothSprite / drawIgnarothWorld.

   Art: images/bosses/inferno-<base|alpha|elder|tyrant>.png — 8 × 7 frames of 344 × 219 (see AIImageGen.MD),
   rows idle · fly · breath · tail · roar · dive · death.

   The base dragon is the size the old ★★ Elder was (480 × 360) and fights like a raid boss from the start:
     Inferno Breath (a sweeping flamethrower), Meteor Storm, Comet Dive (crash + fire waves), Walls of Flame (sweep
     the arena — find the gap), Supernova (hide behind the obsidian it raises, or behind your own construct),
     Fire Tornadoes, Tail Inferno, Ember Carpet (bombing run).
   Higher tiers add attacks (★ Magma Eruption, ★★ Phoenix Wraiths, ★★★ Heart of the Volcano) and every attack scales
   with `up` (tier + enrage): more sweeps, more meteors, more dives, more walls, a double Supernova …
   Below 55% it enrages (the base tier also learns Magma Eruption).

   Your magic: cold energy douses its fire (burning ground, tornadoes, the breath stream is cut where it meets it),
   Anti-Magic negates, heat FEEDS it. Constructs catch meteors and are cover from the Supernova.
   Your blade: parry the tail or the comet's crash and it is knocked out of the air, open for a while.
   ============================================================= */
(function(global){
	'use strict';
	const rnd = Math.random;
	const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
	const lerp = (a, b, t) => a + (b - a) * t;
	const sim = () => (typeof _simTick === 'number' ? _simTick : 0);
	const FX = () => global.IgFire || null;
	const EFXok = () => !!global.EFX;
	const DIFF = () => (typeof DIFF_DMG_MULT === 'number' ? DIFF_DMG_MULT : 1);
	const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
	const ecx = (en) => en.x + en.w / 2, ecy = (en) => en.y + en.h / 2;

	/* ================================================================== art */
	const COLS = 8, NROWS = 7, CW = 344, CH = 219;
	const ROWS = { idle: 0, fly: 1, breath: 2, tail: 3, roar: 4, dive: 5, death: 6 };
	const TIER_KEYS = ['base', 'alpha', 'elder', 'tyrant'];
	const BODY_H = 195;        // sheet pixels of the idle body (wings included) that map onto the hitbox height × BODY_K
	const BODY_K = 1.15;
	const IMG = {};
	function sheet(tier){
		const key = TIER_KEYS[tier] || 'base';
		if(IMG[key]) return IMG[key];
		const img = new Image(), src = 'images/bosses/inferno-' + key + '.png?v=2';
		if(global.LAZY_IMG && LAZY_IMG.loadDecoded) LAZY_IMG.loadDecoded(img, src); else img.src = src;
		return (IMG[key] = img);
	}

	/* ================================================================== tiers
	   EliteVariants multiplies HP; size and damage are this kit's (the base already is the old ★★ size) */
	const BASE_W = 480, BASE_H = 360;
	const TIER = [
		{ size: 1,    dmg: 1,    cd: 1,    spd: 1 },
		{ size: 1.1,  dmg: 1.2,  cd: 0.88, spd: 1.1 },
		{ size: 1.2,  dmg: 1.4,  cd: 0.78, spd: 1.18 },
		{ size: 1.3,  dmg: 1.65, cd: 0.68, spd: 1.26 },
	];
	const TITLES = ['IGNAROTH, THE INFERNO DRAGON', '★ IGNAROTH THE SCORCHED', '★★ ELDER IGNAROTH, ASHEN WYRM', '★★★ IGNAROTH, TYRANT OF THE CALDERA'];
	function tierOf(en){ return en._elite ? clamp(en._elite.tier | 0, 0, 3) : 0; }
	if(typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES.fireDragon){ ENEMY_TYPES.fireDragon.w = BASE_W; ENEMY_TYPES.fireDragon.h = BASE_H; }

	/* ================================================================== world */
	function roomOf(en){
		const rooms = (typeof dungeon !== 'undefined' && dungeon && dungeon.rooms) || [];
		if(en.roomId != null && rooms[en.roomId]) return rooms[en.roomId];
		const cx = ecx(en), cy = ecy(en);
		for(const r of rooms) if(cx >= r.x && cx <= r.x + r.w && cy >= r.y - 60 && cy <= r.y + r.h + 60) return r;
		return null;
	}
	function arenaOf(en){
		const r = roomOf(en);
		if(r) return { l: r.x + 40, r: r.x + r.w - 40, top: r.y + 30, bot: r.y + r.h, room: r };
		return { l: ecx(en) - 1300, r: ecx(en) + 1300, top: ecy(en) - 900, bot: ecy(en) + 700, room: null };
	}
	// the surface under x, searching down from fromY: the fire kit's floor, the room's platforms, the room floor
	function floorAt(x, fromY){
		if(typeof fireKitFloorY === 'function'){ const f = fireKitFloorY(x, fromY); if(isFinite(f)) return f; }
		const D = cur, A = D && D.A;
		let best = Infinity;
		const plats = (typeof dungeon !== 'undefined' && dungeon && dungeon.platforms) || [];
		for(const p of plats){
			if(p._gone || x < p.x || x > p.x + p.w || p.y < fromY - 12) continue;
			if(A && A.room && p.roomId != null && p.roomId !== A.room.id) continue;
			if(p.y < best) best = p.y;
		}
		if(best < Infinity) return best;
		if(A && A.room) return A.room.y + A.room.h - 40;
		return typeof GROUND_Y === 'number' ? GROUND_Y : fromY + 300;
	}
	const pFloor = () => floorAt(pcx(), player.y + player.h - 8);
	const pIn = (x, y, w, h) => player.x + player.w > x && player.x < x + w && player.y + player.h > y && player.y < y + h;
	const pInC = (x, y, r) => Math.hypot(clamp(x, player.x, player.x + player.w) - x, clamp(y, player.y, player.y + player.h) - y) < r;
	function segDist(px, py, x0, y0, x1, y1){ const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1); return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t)); }
	function local(D, half){ const h = half || 900; return { l: Math.max(D.A.l, pcx() - h), r: Math.min(D.A.r, pcx() + h) }; }

	/* ================================================================== hurting you */
	const BURN = () => [{ type: 'burn', dmg: 8, interval: 20, ticks: 5, color: '#ff3300' }];
	const MM = () => (typeof MeleeMode !== 'undefined' && MeleeMode && MeleeMode.active ? MeleeMode : null);
	let PARRY_AT = -9;
	function hit(D, dmg, kx, ky){
		if(player.iFrames > 0 || typeof damagePlayer !== 'function') return false;
		const M = MM(), pw = !!(M && M.parryWindow && M.parryWindow());
		damagePlayer(Math.round(dmg * D.dm * DIFF()), BURN());
		if(pw && M.parry && M.parry.success){ PARRY_AT = sim(); return 'parried'; }
		if((kx || ky) && typeof magicLaunchPlayer === 'function') magicLaunchPlayer(kx || 0, ky || 0);
		return true;
	}
	function shake(a, b){ if(typeof shakeScreen === 'function') shakeScreen(a, b); }
	function say(x, y, text, color){ if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color: color || '#ffd08a' }); }
	function banner(D, text, t){ D.banner = { text, t: t || 130, max: t || 130 }; }

	/* ================================================================== your magic against its fire */
	const MWd = () => (typeof MAGIC_WORLD !== 'undefined' && MAGIC_WORLD ? MAGIC_WORLD : null);
	let EN = [], enAt = -1, noteAt = -99;
	function energy(){
		const t = sim(); if(t === enAt) return EN;
		enAt = t; EN = [];
		const W = MWd(), ME = global.MagicEngine;
		if(!W || !ME || !W.bodies || !W.bodies.length || !ME.bodyPower) return EN;
		for(const b of W.bodies){
			if(!b || !b.alive || b.foreign || b.isZone || b.zoneBlob || b.hostile || b.infSource || !(b.amount > 0.6)) continue;
			const d = ME.dominantTech ? ME.dominantTech(b) : null;
			const kind = d ? (d.id === 'thermal' ? (d.s > 0 ? 'hot' : 'cold') : d.id) : 'raw';
			const pw = Math.abs(ME.bodyPower(b)); if(pw <= 0.2) continue;
			EN.push({ b, x: b.x, y: b.y, r: ME.bodyRadius ? ME.bodyRadius(b) : 12, p: pw, kind });
		}
		return EN;
	}
	const AFF = { cold: 2.4, antimagic: 3, spatial: 1.4, kinetic: 1, light: 0.8, hot: -0.5, gravity: 0, infinity: 0 };
	function note(text, x, y, col){ if(sim() - noteAt < 20) return; noteAt = sim(); say(x, y - 20, text, col); }
	function spend(e, f){ f = Math.min(1, f); e.b.amount *= 1 - f; e.p *= 1 - f; if(e.b.amount < 0.6) e.b.amount = 0; }
	// 0 = this fire is put out; otherwise a multiplier on it (fed by heat, thinned by anything else)
	function meet(x, y, r, power){
		const L = energy(); if(!L.length) return 1;
		let left = power, fed = 0;
		for(const e of L){
			if(e.b.amount <= 0 || Math.hypot(e.x - x, e.y - y) > r + e.r) continue;
			const k = AFF[e.kind] != null ? AFF[e.kind] : 0.6;
			if(k === 0) continue;
			if(k < 0){ fed += e.p * -k; spend(e, 0.3); continue; }
			const st = e.p * k;
			if(st >= left){ spend(e, left / st); note(e.kind === 'cold' ? '❄ Doused' : e.kind === 'antimagic' ? '⛨ Negated' : '⛨ Broken', x, y, '#a6e8ff'); if(EFXok()) EFX.burst(x, y, 'ice', 1); return 0; }
			left -= st; spend(e, 1);
		}
		if(fed > 0) note('▲ The fire drinks it', x, y, '#ffb070');
		return Math.max(0.25, left / power) * (1 + Math.min(1, fed / power));
	}
	function consIn(x, y, r){ const W = MWd(); return W && W.constructsIn ? W.constructsIn(x - r, y - r, r * 2, r * 2) : []; }
	function hitCons(list, dmg){ const W = MWd(); if(W && W.damageConstruct) for(const c of list) W.damageConstruct(c, dmg, 'fire'); }

	/* ================================================================== hazards (everything an attack leaves in the world) */
	function hz(D, o){ o.t = 0; D.hz.push(o); return o; }
	// burning ground along the floor
	function fireGround(D, x0, x1, fy, life, dmg){
		return hz(D, { k: 'ground', x0, x1, fy, life, dmg,
			tick: (h) => {
				if(h.t % 14 === 0){
					const m = meet((h.x0 + h.x1) / 2, h.fy - 10, Math.max(30, (h.x1 - h.x0) / 2), h.dmg * 6);
					if(m === 0) return true;
					if(m > 1.05) h.life += 20;
					if(pcx() > h.x0 && pcx() < h.x1 && Math.abs(player.y + player.h - h.fy) < 34) hit(D, h.dmg);
				}
				const F = FX(); if(F && h.t % 3 === 0) F.emit(h.x0 + rnd() * (h.x1 - h.x0), h.fy - 4, { vx: (rnd() - 0.5) * 0.8, vy: -2 - rnd() * 2.5, life: 18 + rnd() * 14, size: 18 + rnd() * 16, grow: 0.99, rise: 0.15, turb: 0.8, smoke: 0.15 });
				return h.t >= h.life;
			},
			draw: (h, E) => { const a = Math.min(1, h.t / 8) * Math.min(1, (h.life - h.t) / 20); E.flameStrip(h.x0, h.x1, h.fy, 'fire', a, { height: 26 }); } });
	}
	// a fire wave running along the floor (jump it)
	function fireWave(D, x, fy, dir, spd, range, h, dmg){
		return hz(D, { k: 'wave', x, x0: x, fy, dir, spd, range, h, dmg, hit: false,
			tick: (w) => {
				w.x += w.dir * w.spd;
				w.fy = floorAt(w.x, w.fy - 60);
				if(w.t % 3 === 0){
					const c = consIn(w.x, w.fy - w.h / 2, 24); if(c.length){ hitCons(c, w.dmg); note('⛨ Blocked', w.x, w.fy - w.h, '#ffd0da'); return true; }
					if(meet(w.x, w.fy - w.h / 2, 26, w.dmg * 1.3) === 0) return true;
				}
				if(!w.hit && Math.abs(pcx() - w.x) < 30 && player.y + player.h > w.fy - w.h + 8 && player.y < w.fy) w.hit = hit(D, w.dmg, w.dir * 7, -6);
				const F = FX(); if(F) F.column(w.x, w.fy, 34, w.h, 2, 10 + w.h / 14);
				return Math.abs(w.x - w.x0) > w.range || w.x < D.A.l || w.x > D.A.r;
			} });
	}
	// a delayed blast in a circle (meteors, crashes). Constructs over the spot catch it.
	function blast(D, x, y, r, at, dmg, boom, opts){
		opts = opts || {};
		return hz(D, { k: 'blast', x, y, r, at, dmg,
			tick: (b) => {
				if(b.t < b.at) return false;
				const c = consIn(b.x, b.y, b.r * 0.6);
				if(c.length){ hitCons(c, b.dmg * 2); note('⛨ Caught', b.x, b.y, '#ffd0da'); }
				else if(pInC(b.x, b.y, b.r)) hit(D, b.dmg, pcx() > b.x ? 7 : -7, -8);
				if(boom) boom(b);
				return true;
			},
			draw: (b, E) => { if(b.t < b.at && !opts.hideTele) E.warnCircle(b.x, b.y, b.r, b.t / b.at, 'fire', { flat: opts.flat == null ? 0.42 : opts.flat }); } });
	}
	function boomFX(x, y, size){
		const F = FX(); if(F){ F.burst(x, y, Math.round(22 * size), 10 * size, 40 * size); F.column(x, y, 60 * size, 160 * size, Math.round(10 * size), 14); }
		if(EFXok()){ EFX.groundWave(x, y, 120 * size, 'fire'); EFX.flash(x, y, 140 * size, 'fire', 8); }
		shake(6 * size, 10);
	}
	function meteor(D, tx, fy, r, at, dmg, pool){
		const sx = tx + (rnd() - 0.5) * 300 + 260, sy = D.A.top - 200;
		blast(D, tx, fy - 10, r, at, dmg, (b) => { boomFX(b.x, fy, 1.1); if(pool) fireGround(D, b.x - r * 0.8, b.x + r * 0.8, fy, pool, 6); if(D.up >= 1) for(let i = 0; i < 3; i++) lob(D, b.x, fy - 30, (rnd() - 0.5) * 9, -8 - rnd() * 4, 14); });
		hz(D, { k: 'fall', sx, sy, tx, ty: fy - 10, at, life: at,
			tick: (h) => { const u = h.t / h.at; if(u > 0.3){ const k = (u - 0.3) / 0.7, x = lerp(h.sx, h.tx, k), y = lerp(h.sy, h.ty, k * k), F = FX(); if(F) for(let i = 0; i < 3; i++) F.emit(x + (rnd() - 0.5) * 20, y + (rnd() - 0.5) * 20, { vx: (rnd() - 0.5) * 2, vy: -2, life: 14 + rnd() * 10, size: 34 + rnd() * 22, grow: 1.01, rise: 0.1, turb: 0.6, smoke: 0.4 }); } return h.t >= h.at; },
			draw: (h, E) => { const u = h.t / h.at; if(u > 0.3){ const k = (u - 0.3) / 0.7; E.glow(lerp(h.sx, h.tx, k), lerp(h.sy, h.ty, k * k), 30, '#fff0a0', 0.9); } } });
	}
	// lobbed fireball (a real projectile: your parry / spells interact with it like any other)
	function lob(D, x, y, vx, vy, dmg){
		if(typeof spawnEnemyProj !== 'function') return;
		const p = spawnEnemyProj(x, y, vx, vy, { color: '#ff5500', color2: '#ffe680', power: Math.round(dmg * D.dm * DIFF()), width: 22, height: 22, gravity: 0.3, maxAge: 160, effects: ['burn'], _noSplit: true });
		if(p){ p._igStyle = 'orb'; p._efxEl = 'fire'; }
	}

	/* ================================================================== movement */
	function steer(en, D, tx, ty, spd, ease){
		const A = D.A;
		tx = clamp(tx, A.l + en.w / 2, A.r - en.w / 2);
		ty = clamp(ty, A.top + en.h / 2, floorAt(tx, ty) - en.h / 2 - 10);
		const dx = tx - ecx(en), dy = ty - ecy(en), d = Math.hypot(dx, dy);
		const v = d > 1 ? Math.min(spd, d * (ease || 0.07)) : 0;
		en.vx = lerp(en.vx || 0, d > 1 ? dx / d * v : 0, 0.14);
		en.vy = lerp(en.vy || 0, d > 1 ? dy / d * v : 0, 0.14);
		en.x += en.vx; en.y += en.vy;
		en.x = clamp(en.x, A.l, A.r - en.w);
		en.baseY = en.y; en.flyOffset = 0;
	}
	function face(en){ const d = pcx() - ecx(en); if(Math.abs(d) > 30) en.facing = d > 0 ? 1 : -1; return en.facing || 1; }
	// its usual perch: off to one side of you, high enough to breathe down
	function perch(en, D, hi){
		if(D.age % 360 === 0 && rnd() < 0.6) D.side = -D.side;
		const tx = pcx() + D.side * (520 + en.w * 0.3), ty = pFloor() - (hi || 300) - en.h * 0.25 + Math.sin(D.age * 0.03) * 30;
		steer(en, D, tx, ty, 7 * D.T.spd);
	}
	// where his fire comes from: the rig's jaw when the rig is drawing him (inferno-rig.js), else a fixed spot on the frame sheet
	function mouth(en){ const R = global.InfernoRig, j = R && R.joint(en, 'mouth'); return j || { x: ecx(en) + (en.facing || 1) * en.w * 0.44, y: en.y + en.h * 0.32 }; }
	function setAnim(D, row, dur, loop){ if(D.anim.row === row && D.anim.loop && loop) return; D.anim = { row, dur: Math.max(8, dur), t: 0, loop: !!loop }; }

	/* ================================================================== attacks
	   { name, row, tier (min), late (enrage for the base tier), every, want(en, D), run(en, D, a) → true when done, rec } */
	const MOVES = [
		// INFERNO BREATH — a flamethrower swept across the arena, setting the floor alight where it lands
		{ name: 'breath', row: ROWS.breath, every: 200, want: () => 3, rec: 34, run: (en, D, a) => {
			const sweeps = 1 + (D.up >= 2 ? 1 : 0) + (D.up >= 4 ? 1 : 0);
			if(a.t === 1){ a.d.k = 0; a.d.dir = face(en); a.d.from = 1.25; a.d.to = 0.12; }
			if(a.t < 40){ perch(en, D, 360); face(en); a.d.dir = en.facing; setAnim(D, ROWS.breath, 40, false); const m = mouth(en); if(EFXok() && a.t % 4 === 0) EFX.charge(m.x, m.y, 'fire', 80, 4, 16); return false; }
			en.vx *= 0.9; en.vy *= 0.9; en.x += en.vx; en.y += en.vy;
			const t = a.t - 40, SW = 80, tel = 26, k = Math.floor(t / (SW + tel));
			if(k >= sweeps) return true;
			const u = (t % (SW + tel) - tel) / SW, m = mouth(en), dir = a.d.dir;
			const back = k % 2 === 1, from = back ? a.d.to : a.d.from, to = back ? a.d.from : a.d.to;
			// angle measured down from horizontal toward the facing side: 1.25 rad steep at its feet → 0.12 rad far out
			const angOf = (q) => dir > 0 ? q : Math.PI - q;
			if(u < 0){
				a.d.tele = { x: m.x, y: m.y, a0: angOf(from), a1: angOf(to), p: 1 + u * SW / tel };
				if(EFXok() && t % 3 === 0) EFX.charge(m.x, m.y, 'fire', 60, 3, 12);
				return false;
			}
			a.d.tele = null;
			setAnim(D, ROWS.breath, 30, true); if(D.anim.t > 22) D.anim.t = 14;
			const ang = angOf(lerp(from, to, u)), ca = Math.cos(ang), sa = Math.sin(ang);
			// the stream: until the floor, a construct, or cold energy that cuts it
			let L = 40, gx = m.x, gy = m.y;
			for(; L < 1300; L += 22){
				const x = m.x + ca * L, y = m.y + sa * L;
				if(y >= floorAt(x, m.y) - 4 || x < D.A.l || x > D.A.r){ gx = x; gy = floorAt(x, m.y); break; }
				if(L % 66 === 0){ const c = consIn(x, y, 20); if(c.length){ hitCons(c, 6); gx = x; gy = y; a.d.blocked = true; break; } }
				gx = x; gy = y;
			}
			if(t % 4 === 0 && meet((m.x + gx) / 2, (m.y + gy) / 2, L / 2, 30) === 0){ L *= 0.5; gx = m.x + ca * L; gy = m.y + sa * L; }
			const F = FX();
			if(F) for(let i = 0; i < 9; i++){ const s = 0.2 + rnd() * 0.8, sp = 16 + rnd() * 10; F.emit(m.x + ca * L * s * 0.15, m.y + sa * L * s * 0.15, { vx: ca * sp + (rnd() - 0.5) * 2.5, vy: sa * sp + (rnd() - 0.5) * 2.5, life: Math.max(10, L / sp * 0.95), size: 26 + rnd() * 30, grow: 1.045, rise: 0.06, drag: 0.995, turb: 0.5, smoke: 0.2 }); }
			if(F && gy >= floorAt(gx, m.y) - 6) F.column(gx, gy, 70, 120, 3, 12);
			if(t % 5 === 0 && segDist(pcx(), pcy(), m.x, m.y, gx, gy) < 54) hit(D, 11, ca * 5, -3);
			if(t % 9 === 0 && gy >= floorAt(gx, m.y) - 6) fireGround(D, gx - 60, gx + 60, gy, D.up >= 3 ? 320 : 170, 6);
			if(t % 12 === 0) shake(3, 4);
			return false;
		} },
		// METEOR STORM — it roars, the sky answers: marked craters, a fire pool in each
		{ name: 'meteors', row: ROWS.roar, every: 360, want: (en, D) => 2.4, rec: 30, run: (en, D, a) => {
			perch(en, D, 420);
			const n = 9 + D.up * 3;
			if(a.t === 1){ banner(D, 'METEOR STORM'); setAnim(D, ROWS.roar, 50, false); }
			if(a.t > 4 && a.t < 44 && EFXok() && a.t % 3 === 0) EFX.charge(ecx(en), ecy(en), 'fire', 140, 5, 20);
			if(a.t === 30) shake(8, 20);
			for(let i = 0; i < n; i++) if(a.t === 40 + i * 9){
				const Lc = local(D, 950), tx = i % 3 === 0 ? pcx() + (player.vx || 0) * 30 : Lc.l + 60 + rnd() * (Lc.r - Lc.l - 120);
				meteor(D, clamp(tx, D.A.l + 40, D.A.r - 40), floorAt(tx, player.y - 200), 96, 52, 36, 150);
			}
			return a.t >= 40 + n * 9 + 50;
		} },
		// COMET DIVE — it climbs out of sight, the line shows, then it falls through you as a comet: crash, fire waves
		{ name: 'comet', row: ROWS.dive, every: 300, want: () => 2.6, rec: 40, run: (en, D, a) => {
			const dives = 1 + (D.up >= 1 ? 1 : 0) + (D.up >= 3 ? 1 : 0);
			if(a.t === 1){ a.d.k = 0; a.d.at = 2; }
			if(a.t === a.d.at && a.d.k < dives){
				a.d.k++; a.d.climb = a.t; a.d.go = a.t + 40; a.d.hit = false; a.d.dove = false;
				setAnim(D, ROWS.fly, 30, true);
			}
			if(a.d.climb != null && a.t < a.d.go){
				steer(en, D, ecx(en) - (en.facing || 1) * 200, D.A.top - en.h, 26, 0.2);
				if(a.t === a.d.go - 22){
					a.d.x0 = clamp(pcx() + (rnd() < 0.5 ? -1 : 1) * 420, D.A.l + 100, D.A.r - 100); a.d.y0 = D.A.top;
					const fy = pFloor(); a.d.x1 = pcx() + (pcx() - a.d.x0) * 0.25; a.d.y1 = fy;
					a.d.tele = true;
				}
				return false;
			}
			if(a.t === a.d.go){
				en.x = a.d.x0 - en.w / 2; en.y = a.d.y0 - en.h; en.facing = a.d.x1 > a.d.x0 ? 1 : -1;
				setAnim(D, ROWS.dive, 26, false); a.d.tele = false; a.d.dove = true;
			}
			if(a.d.dove){
				const dx = a.d.x1 - ecx(en), dy = a.d.y1 - (en.y + en.h), d = Math.hypot(dx, dy), sp = 30 * D.T.spd;
				const F = FX(); if(F) for(let i = 0; i < 6; i++) F.emit(ecx(en) + (rnd() - 0.5) * en.w * 0.5, ecy(en) + (rnd() - 0.5) * en.h * 0.5, { vx: -dx / d * 6 + (rnd() - 0.5) * 3, vy: -dy / d * 6 - 1, life: 20 + rnd() * 12, size: 50 + rnd() * 40, grow: 1.02, rise: 0.1, turb: 0.6, smoke: 0.5 });
				if(d > sp){
					en.x += dx / d * sp; en.y += dy / d * sp;
					if(!a.d.hit && pIn(en.x + en.w * 0.2, en.y + en.h * 0.2, en.w * 0.6, en.h * 0.7)){ a.d.hit = hit(D, 38, en.facing * 10, -8); if(a.d.hit === 'parried'){ crashOpen(en, D, 'PARRIED — IT CRASHES'); return true; } }
					return false;
				}
				// the crash
				en.x = a.d.x1 - en.w / 2; en.y = a.d.y1 - en.h;
				a.d.dove = false;
				const fy = a.d.y1;
				if(pInC(a.d.x1, fy - 40, 190)) hit(D, 44, pcx() > a.d.x1 ? 9 : -9, -10);
				boomFX(a.d.x1, fy, 1.8);
				for(const sd of [-1, 1]) fireWave(D, a.d.x1 + sd * 40, fy, sd, 9 + D.up, 900, 70 + D.up * 10, 26);
				fireGround(D, a.d.x1 - 140, a.d.x1 + 140, fy, 200, 7);
				shake(16, 20);
				a.d.at = a.t + 34;
				if(a.d.k >= dives) a.d.end = a.t + 34;
			}
			return a.d.end != null && a.t >= a.d.end;
		} },
		// WALLS OF FLAME — towering fire sweeps across the arena; each wall has one gap. Be at its height when it passes.
		{ name: 'walls', row: ROWS.roar, every: 520, want: () => 1.8, rec: 30, run: (en, D, a) => {
			perch(en, D, 460);
			const n = 1 + (D.up >= 1 ? 1 : 0) + (D.up >= 3 ? 1 : 0);
			if(a.t === 1){ banner(D, 'WALLS OF FLAME — find the gap'); setAnim(D, ROWS.roar, 50, false); }
			for(let k = 0; k < n; k++) if(a.t === 30 + k * 70){
				const fromL = k % 2 === 0 ? pcx() > (D.A.l + D.A.r) / 2 : pcx() <= (D.A.l + D.A.r) / 2;
				const Lc = local(D, 1100), x0 = fromL ? Lc.l : Lc.r, dir = fromL ? 1 : -1;
				// the wall fills the whole arena, floor to ceiling, so standing in the air or on a ledge is no escape; only its gap is safe
				const fy = D.A.bot, top = D.A.top, gapH = Math.max(110, 160 - D.up * 10);
				const feet = player.y + player.h;
				const gapY = clamp(feet + (rnd() - 0.5) * 520 + 40, top + gapH + 30, fy - 12);      // the gap opens somewhere near you, up or down the screen
				hz(D, { k: 'wall', x: x0, dir, spd: 6 + D.up * 0.6, fy, top, gapY, gapH, end: fromL ? Lc.r : Lc.l, hit: false, warn: 40,
					tick: (w) => {
						if(w.t < w.warn) return false;
						w.x += w.dir * w.spd;
						const F = FX();
						if(F) for(let y = w.fy; y > w.top; y -= 46){ if(y < w.gapY && y > w.gapY - w.gapH) continue; if(rnd() < 0.55) F.emit(w.x + (rnd() - 0.5) * 30, y - rnd() * 40, { vx: w.dir * 2 + (rnd() - 0.5), vy: -3 - rnd() * 3, life: 16 + rnd() * 10, size: 40 + rnd() * 30, grow: 1.0, rise: 0.2, turb: 0.8, smoke: 0.2 }); }
						if(!w.hit && Math.abs(pcx() - w.x) < 34){
							const inGap = player.y > w.gapY - w.gapH - 4 && player.y + player.h < w.gapY + 4;
							if(!inGap) w.hit = hit(D, 34, w.dir * 9, -6);
						}
						return (w.x - w.end) * w.dir > 0;
					},
					draw: (w, E) => {
						if(w.t < w.warn){ const p = w.t / w.warn; E.warnRect(w.x - 20, w.top, 40, w.fy - w.top, p, 'fire'); }
						// the gap glows: a window of cool light in the wall
						const gx = w.x, a2 = w.t < w.warn ? w.t / w.warn : 1;
						E.warnRect(gx - 26, w.gapY - w.gapH, 52, w.gapH, 1, 'light', { alpha: 0.35 * a2 });
						if(w.t >= w.warn){ E.glow(w.x, (w.fy + w.top) / 2, 90, '#ff6a1a', 0.25); }
					} });
			}
			return a.t >= 30 + (n - 1) * 70 + 40;
		} },
		// SUPERNOVA — it raises obsidian and becomes a sun. Behind the obsidian (or your own construct) you live.
		{ name: 'supernova', row: ROWS.roar, every: 1100, want: (en, D) => D.age > 600 ? 3 : 0, rec: 10, run: (en, D, a) => {
			const charge = D.tier >= 3 ? 190 : 230, twice = D.up >= 3;
			if(a.t === 1){
				banner(D, 'SUPERNOVA — get into a blue shadow!', 200);
				setAnim(D, ROWS.roar, 60, false);
				const Lc = local(D, 900), xs = [];
				const nRock = D.tier >= 2 ? 3 : 2;
				for(let i = 0; i < nRock; i++){ let x, tries = 0; do { x = Lc.l + 120 + rnd() * (Lc.r - Lc.l - 240); tries++; } while(tries < 30 && xs.some(q => Math.abs(q - x) < 300)); xs.push(x); }
				a.d.rocks = xs.map((x, i) => ({ x, fy: floorAt(x, player.y - 100), w: 90, h: 190, rise: 0, crumble: D.tier >= 2 && i === 0 ? charge * 0.55 : -1, gone: false }));
				a.d.sun = { x: (local(D, 600).l + local(D, 600).r) / 2, y: Math.max(D.A.top + 160, pFloor() - 500) };
			}
			const sun = a.d.sun;
			steer(en, D, sun.x, sun.y + en.h * 0.8, 12, 0.08);      // it holds the sun over its head
			a.d.charge = charge; a.d.blowAt = twice ? [charge, charge + 90] : [charge];
			if(a.t % 4 === 1){
				a.d.safe = coverBetween(a.d.rocks, sun.x, sun.y, pcx(), pcy(), true);
				// the safe bands on the floor behind each rock, sampled with the real test
				a.d.zones = [];
				for(const r of a.d.rocks){
					if(r.gone || r.rise < 0.6) continue;
					let run = null;
					for(let x = r.x - 900; x <= r.x + 900; x += 10){
						const ok = coverBetween([r], sun.x, sun.y, x, r.fy - 45, true);
						if(ok && !run) run = { x0: x, fy: r.fy };
						if(!ok && run){ run.x1 = x; a.d.zones.push(run); run = null; }
					}
					if(run){ run.x1 = r.x + 900; a.d.zones.push(run); }
				}
			}
			for(const r of a.d.rocks){
				r.rise = Math.min(1, r.rise + 0.05);
				if(r.crumble > 0 && a.t === Math.round(r.crumble) && !r.gone){ r.gone = true; say(r.x, r.fy - r.h, 'THE OBSIDIAN CRACKS', '#ffd08a'); const F = FX(); if(F) F.burst(r.x, r.fy - r.h / 2, 20, 8, 30); }
			}
			const F = FX();
			const blowAt = [charge].concat(twice ? [charge + 90] : []);
			if(a.t < blowAt[blowAt.length - 1]){
				const k = clamp(a.t / charge, 0, 1);
				if(F) for(let i = 0; i < 4; i++){ const ang = rnd() * 6.283, rr = 120 + 60 * k; F.emit(sun.x + Math.cos(ang) * rr, sun.y + Math.sin(ang) * rr, { vx: -Math.cos(ang) * 4, vy: -Math.sin(ang) * 4, life: 24, size: 30 + 30 * k, grow: 0.97, rise: 0, turb: 0.3 }); }
				if(a.t % 30 === 0) shake(3 + k * 6, 10);
			}
			for(let bi = 0; bi < blowAt.length; bi++) if(a.t === blowAt[bi]){
				// on the second blast the sun has moved to the other side: switch sides of your cover
				const covered = coverBetween(a.d.rocks, sun.x, sun.y, pcx(), pcy());
				if(!covered) { hit(D, 80, pcx() > sun.x ? 12 : -12, -10); say(pcx(), player.y - 40, 'INCINERATED', '#ff6a3a'); }
				else say(pcx(), player.y - 40, 'SHELTERED', '#ffe6a0');
				D.flash = 1; shake(18, 26);
				if(F){ F.burst(sun.x, sun.y, 60, 22, 70); for(let i = 0; i < 30; i++){ const ang = rnd() * 6.283; F.emit(sun.x, sun.y, { vx: Math.cos(ang) * 22, vy: Math.sin(ang) * 22, life: 30, size: 70, grow: 1.03, rise: 0, turb: 0.4, smoke: 0.4 }); } }
				if(bi === 0 && twice){ sun.x = pcx() + (pcx() > sun.x ? 600 : -600); sun.x = clamp(sun.x, D.A.l + 200, D.A.r - 200); banner(D, 'AGAIN — FROM THE OTHER SIDE', 90); }
			}
			if(a.t === blowAt[blowAt.length - 1] + 4){ crashOpen(en, D, 'SPENT — IT FALLS'); return true; }
			return false;
		}, draw: (en, D, a, E) => {
			if(!a.d.rocks) return;
			const c = ctx, cam = camera;
			for(const r of a.d.rocks){
				if(r.gone) continue;
				const h = r.h * r.rise, x = r.x - r.w / 2 - cam.x, y = r.fy - h - cam.y;
				const g = c.createLinearGradient(x, 0, x + r.w, 0); g.addColorStop(0, '#111018'); g.addColorStop(0.5, '#2c2638'); g.addColorStop(1, '#0c0b10');
				c.save(); c.fillStyle = g; c.beginPath(); c.moveTo(x + 8, y + h); c.lineTo(x, y + 30); c.lineTo(x + r.w * 0.3, y); c.lineTo(x + r.w * 0.75, y + 14); c.lineTo(x + r.w, y + 46); c.lineTo(x + r.w - 6, y + h); c.closePath(); c.fill();
				c.strokeStyle = 'rgba(170,140,255,0.5)'; c.lineWidth = 2; c.stroke();
				if(r.crumble > 0){ const k = clamp(a.t / r.crumble, 0, 1); c.strokeStyle = 'rgba(255,160,60,' + k + ')'; c.beginPath(); c.moveTo(x + r.w * 0.3, y + 10); c.lineTo(x + r.w * 0.5, y + h * 0.5); c.lineTo(x + r.w * 0.35, y + h); c.stroke(); }
				c.restore();
			}
			const sun = a.d.sun, charge = a.d.charge || 230, next = (a.d.blowAt || [charge]).find(b => b >= a.t) || charge;
			const k = clamp(a.t / charge, 0, 1), left = Math.max(0, next - a.t);
			// sunlight floods the room as it charges (screen space, under the player)
			c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
			const sx = sun.x - cam.x, sy = sun.y - cam.y, lg = c.createRadialGradient(sx, sy, 40, sx, sy, Math.max(canvas.width, canvas.height));
			lg.addColorStop(0, 'rgba(255,200,120,' + (0.35 * k) + ')'); lg.addColorStop(1, 'rgba(255,120,40,' + (0.18 * k) + ')');
			c.fillStyle = lg; c.fillRect(0, 0, canvas.width, canvas.height);
			c.restore();
			// the safe shadows: cool bands on the floor behind the rocks
			for(const z of (a.d.zones || [])){
				const x = z.x0 - cam.x, w = z.x1 - z.x0, y = z.fy - 130 - cam.y;
				c.save();
				const g2 = c.createLinearGradient(0, y, 0, y + 130); g2.addColorStop(0, 'rgba(40,90,200,0)'); g2.addColorStop(1, 'rgba(40,110,230,0.55)');
				c.fillStyle = g2; c.fillRect(x, y, w, 130);
				c.strokeStyle = 'rgba(150,220,255,0.9)'; c.lineWidth = 2; c.setLineDash([10, 6]); c.lineDashOffset = -a.t;
				c.strokeRect(x, y, w, 130); c.setLineDash([]);
				if(w > 40){ c.font = 'bold 15px Arial'; c.textAlign = 'center'; c.fillStyle = '#d8f0ff'; c.strokeStyle = 'rgba(0,20,60,0.8)'; c.lineWidth = 4; c.strokeText('🛡 SAFE', x + w / 2, y + 116); c.fillText('🛡 SAFE', x + w / 2, y + 116); }
				c.restore();
			}
			// light rays from the sun past each rock: the lit side burns
			for(const r of a.d.rocks){ if(r.gone) continue; for(const sd of [-1, 1]){ const ex = r.x + sd * r.w / 2, ey = r.fy - r.h * r.rise, ang = Math.atan2(ey - sun.y, ex - sun.x); E.warnLine(sun.x, sun.y, ex + Math.cos(ang) * 40, ey + Math.sin(ang) * 40, 6, 1, 'fire', { alpha: 0.35 }); } }
			// the sun with its countdown
			E.glow(sun.x, sun.y, 80 + 140 * k, '#ff7a1a', 0.7); E.glow(sun.x, sun.y, 40 + 70 * k, '#fff4c0', 0.95);
			E.warnCircle(sun.x, sun.y, 110, 1 - left / charge, 'fire', { flat: 1 });
		}, front: (en, D, a) => {
			if(!a.d.rocks || !a.d.sun) return;
			const c = ctx, cam = camera, sun = a.d.sun, charge = a.d.charge || 230, next = (a.d.blowAt || [charge]).find(b => b >= a.t) || charge, left = Math.max(0, next - a.t);
			c.save(); c.font = 'bold 44px Georgia, serif'; c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = 'rgba(60,10,0,0.9)'; c.fillStyle = '#fff4c0';
			const secs = Math.ceil(left / 60); if(left > 0){ c.strokeText(String(secs), sun.x - cam.x, sun.y - cam.y + 15); c.fillText(String(secs), sun.x - cam.x, sun.y - cam.y + 15); }
			c.restore();
			// your status, right over your head, and the way to the nearest shadow when you are in the light
			if(left > 0){
				const px = pcx() - cam.x, py = player.y - cam.y - 34, safe = !!a.d.safe, pulse = 0.6 + 0.4 * Math.sin(a.t * 0.4);
				c.save(); c.font = 'bold 16px Arial'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.8)';
				const txt = safe ? '🛡 SAFE' : '☀ EXPOSED'; c.fillStyle = safe ? '#9dffb0' : 'rgba(255,90,60,' + pulse + ')';
				c.strokeText(txt, px, py); c.fillText(txt, px, py);
				if(!safe && a.d.zones && a.d.zones.length){
					let best = null, bd = 1e9; for(const z of a.d.zones){ const zx = clamp(pcx(), z.x0 + 20, z.x1 - 20), d = Math.abs(zx - pcx()) + Math.abs(z.fy - (player.y + player.h)) * 0.5; if(d < bd){ bd = d; best = zx; } }
					if(best != null){ const dir = Math.sign(best - pcx()) || 1; c.fillStyle = 'rgba(160,220,255,' + pulse + ')'; c.beginPath(); c.moveTo(px + dir * 46, py - 6); c.lineTo(px + dir * 30, py - 16); c.lineTo(px + dir * 30, py + 4); c.closePath(); c.fill(); }
				}
				c.restore();
			}
		} },
		// FIRE TORNADOES — spinning pillars of fire that hunt you across the arena (cold puts them out)
		{ name: 'tornadoes', row: ROWS.roar, every: 600, want: () => 1.8, rec: 26, run: (en, D, a) => {
			perch(en, D, 380);
			const n = Math.min(4, 2 + Math.floor(D.up / 2));
			if(a.t === 1) setAnim(D, ROWS.roar, 40, false);
			if(a.t === 30){
				const Lc = local(D, 950);
				for(let i = 0; i < n; i++){
					const x = clamp(i % 2 ? Lc.l + 120 + i * 60 : Lc.r - 120 - i * 60, D.A.l + 80, D.A.r - 80);
					hz(D, { k: 'tornado', x, fy: floorAt(x, player.y - 100), life: 420 + D.up * 60, ph: rnd() * 6, w: 56 + D.up * 6, h: 300,
						tick: (h) => {
							if(h.t % 14 === 0 && meet(h.x, h.fy - h.h / 2, h.w, 60) === 0) return true;
							const dx = pcx() - h.x; h.x += clamp(dx * 0.01, -1.8 - D.up * 0.2, 1.8 + D.up * 0.2) + Math.sin(h.t * 0.04 + h.ph) * 1.2;
							h.fy = floorAt(h.x, h.fy - 80);
							if(D.up >= 2 && Math.abs(dx) < 260) player.x -= Math.sign(dx) * 0.9;      // its draw
							if(h.t % 15 === 0 && Math.abs(dx) < h.w && player.y + player.h > h.fy - h.h){ hit(D, 13, Math.sign(dx) * 3, -9); }
							const F = FX();
							if(F) for(let i = 0; i < 4; i++){ const yy = rnd(), ang = h.t * 0.3 + yy * 12 + i * 1.6, rr = h.w * (0.35 + yy * 0.8); F.emit(h.x + Math.cos(ang) * rr, h.fy - yy * h.h, { vx: -Math.sin(ang) * 3, vy: -3 - rnd() * 2, life: 14 + rnd() * 8, size: 26 + yy * 30, grow: 1.0, rise: 0.15, turb: 0.4, smoke: 0.15 }); }
							return h.t >= h.life;
						},
						draw: (h, E) => { E.glow(h.x, h.fy - 20, h.w * 1.4, '#ff6a1a', 0.35); } });
				}
			}
			return a.t >= 50;
		} },
		// TAIL INFERNO — it drops close and lashes its tail: the floor bursts into running fire both ways (parry the tail!)
		{ name: 'tail', row: ROWS.tail, every: 180, want: (en, D) => Math.abs(pcx() - ecx(en)) < 700 ? 2.6 : 0.6, rec: 30, run: (en, D, a) => {
			if(a.t < 30){ const fy = pFloor(); steer(en, D, pcx() - (en.facing || 1) * (en.w * 0.35), fy - en.h * 0.55, 16, 0.2); face(en); setAnim(D, ROWS.tail, 46, false); return false; }
			if(a.t === 30){
				const dir = en.facing, w = en.w * 1.15, x = dir > 0 ? en.x + en.w * 0.25 : en.x + en.w * 0.75 - w, y = en.y + en.h * 0.3;
				a.d.box = { x, y, w, h: en.h * 0.75 };
			}
			if(a.t === 46){
				const B = a.d.box, fy = floorAt(ecx(en), en.y + en.h * 0.5);
				if(pIn(B.x, B.y, B.w, B.h)){ const r = hit(D, 34, en.facing * 12, -7); if(r === 'parried'){ crashOpen(en, D, 'PARRIED — THE TAIL REBOUNDS'); return true; } }
				const F = FX(); if(F) F.burst(B.x + B.w / 2, B.y + B.h / 2, 24, 12, 40);
				if(EFXok()) EFX.slash(ecx(en) + en.facing * en.w * 0.3, B.y + B.h * 0.4, en.facing > 0 ? 0.2 : Math.PI - 0.2, en.w * 0.6, 2.4, 'fire', { width: 40 });
				for(const sd of [-1, 1]) fireWave(D, ecx(en) + sd * en.w * 0.4, fy, sd, 8 + D.up, 760, 60 + D.up * 8, 24);
				shake(10, 12);
			}
			return a.t >= 66;
		}, draw: (en, D, a, E) => { if(a.d.box && a.t < 46){ const B = a.d.box; E.warnRect(B.x, B.y, B.w, B.h, (a.t - 30) / 16, 'fire'); } } },
		// EMBER CARPET — a bombing run along the arena: shadows mark where the fire falls
		{ name: 'carpet', row: ROWS.fly, every: 420, want: () => 1.8, rec: 30, run: (en, D, a) => {
			const passes = 1 + (D.up >= 1 ? 1 : 0) + (D.up >= 4 ? 1 : 0);
			if(a.t === 1){ a.d.k = 0; a.d.state = 'line'; }
			if(a.d.state === 'line'){
				const Lc = local(D, 1150), fromL = (a.d.k % 2 === 0) === (pcx() > (D.A.l + D.A.r) / 2);
				a.d.x0 = fromL ? Lc.l - 200 : Lc.r + 200; a.d.x1 = fromL ? Lc.r + 200 : Lc.l - 200; a.d.y = Math.max(D.A.top + en.h / 2, pFloor() - 520);
				a.d.state = 'move'; a.d.go = a.t + 50;
			}
			if(a.d.state === 'move'){ steer(en, D, a.d.x0, a.d.y, 30, 0.2); en.facing = a.d.x1 > a.d.x0 ? 1 : -1; setAnim(D, ROWS.fly, 24, true); if(a.t >= a.d.go){ a.d.state = 'run'; } return false; }
			if(a.d.state === 'run'){
				const dir = Math.sign(a.d.x1 - a.d.x0), sp = 15 + D.up;
				en.x += dir * sp; en.y = a.d.y - en.h / 2; en.baseY = en.y;
				if(a.t % 6 === 0){
					const bx = ecx(en) + dir * 120, fy = floorAt(bx, a.d.y);
					if(bx > D.A.l && bx < D.A.r){
						const T = 34;
						blast(D, bx, fy - 10, 70, T, 24, (b) => { boomFX(b.x, fy, 0.8); fireGround(D, b.x - 55, b.x + 55, fy, 140, 6); });
						hz(D, { k: 'bomb', x: ecx(en), y: en.y + en.h * 0.7, tx: bx, fy, T, life: T, draw: (h, E) => { const u = h.t / h.T; E.glow(lerp(h.x, h.tx, u), lerp(h.y, h.fy - 10, u * u), 18, '#ffcf6a', 0.9); } });
					}
				}
				if((ecx(en) - a.d.x1) * dir > 0){ a.d.k++; if(a.d.k >= passes) return true; a.d.state = 'line'; }
			}
			return false;
		} },
		// ★ MAGMA ERUPTION — the floor breaks into lanes of lava geysers, one set then the other
		{ name: 'eruption', tier: 1, late: true, row: ROWS.roar, every: 480, want: () => 2, rec: 30, run: (en, D, a) => {
			perch(en, D, 420);
			if(a.t === 1){
				banner(D, 'MAGMA ERUPTION'); setAnim(D, ROWS.roar, 50, false);
				const Lc = local(D, 1000), lane = 150, n = Math.floor((Lc.r - Lc.l) / lane);
				a.d.l = []; for(let i = 0; i < n; i++){ const x = Lc.l + lane * (i + 0.5); a.d.l.push({ x, fy: floorAt(x, player.y - 120), set: i % 2 }); }
			}
			const waves = 2 + (D.up >= 3 ? 1 : 0);
			for(let w = 0; w < waves; w++) if(a.t === 20 + w * 56){
				for(const L of a.d.l) if(L.set === w % 2) blast(D, L.x, L.fy - 160, 70, 44, 34, () => { const F = FX(); if(F) F.column(L.x, L.fy, 90, 380, 18, 22); }, { hideTele: true });
				a.d.cur = { set: w % 2, at: a.t };
			}
			return a.t >= 20 + waves * 56 + 30;
		}, draw: (en, D, a, E) => { if(!a.d.cur) return; const p = clamp((a.t - a.d.cur.at) / 44, 0, 1); if(p >= 1) return; for(const L of a.d.l) if(L.set === a.d.cur.set) E.warnRect(L.x - 70, L.fy - 380, 140, 380, p, 'magma'); } },
		// ★★ PHOENIX WRAITHS — burning images of the dragon dive out of the sky along marked lines
		{ name: 'wraiths', tier: 2, row: ROWS.roar, every: 560, want: () => 1.8, rec: 26, run: (en, D, a) => {
			perch(en, D, 420);
			const n = 3 + (D.up >= 4 ? 2 : 0);
			if(a.t === 1){ banner(D, 'PHOENIX WRAITHS'); setAnim(D, ROWS.roar, 50, false); }
			for(let i = 0; i < n; i++) if(a.t === 24 + i * 22){
				const fy = pFloor(), tx = pcx() + (i - (n - 1) / 2) * 140, x0 = tx + (i % 2 ? 1 : -1) * 500, y0 = D.A.top;
				hz(D, { k: 'wraith', x0, y0, tx, ty: fy, at: 40, life: 40, tick: (h) => { if(h.t === h.at){ if(segDist(pcx(), pcy(), lerp(h.x0, h.tx, 0.8), lerp(h.y0, h.ty, 0.8), h.tx, h.ty) < 90 || pInC(h.tx, h.ty - 30, 130)) hit(D, 32, 0, -9); boomFX(h.tx, h.ty, 1.2); fireGround(D, h.tx - 90, h.tx + 90, h.ty, 160, 6); } return h.t >= h.at; },
					draw: (h, E) => { const p = h.t / h.at; E.warnLine(h.x0, h.y0, h.tx, h.ty, 120, p, 'fire'); if(p > 0.55){ const k = (p - 0.55) / 0.45; E.ghost(lerp(h.x0, h.tx, k), lerp(h.y0, h.ty, k), 220, 160, 'fire', 0.85); } } });
			}
			return a.t >= 24 + n * 22 + 44;
		} },
		// ★★★ HEART OF THE VOLCANO — it becomes the volcano's heart: you are dragged toward it while fire rains
		{ name: 'heart', tier: 3, late: true, row: ROWS.roar, every: 1400, want: (en, D) => D.phase > 1 ? 6 : 0, rec: 60, run: (en, D, a) => {
			const dur = 280;
			if(a.t === 1){ banner(D, 'HEART OF THE VOLCANO — run from the pull', 180); a.d.c = { x: (local(D, 500).l + local(D, 500).r) / 2, y: pFloor() - 220 }; D.armor = 0.5; }
			const C = a.d.c; steer(en, D, C.x, C.y, 14, 0.1); setAnim(D, ROWS.roar, 60, true);
			if(a.t > 30 && a.t < dur){
				const dx = C.x - pcx(), d = Math.abs(dx);
				player.x += Math.sign(dx) * Math.min(3.4, 1.4 + 900 / Math.max(120, d));
				if(d < 170 && a.t % 10 === 0) hit(D, 18, 0, -4);
				if(a.t % 26 === 0){ const Lc = local(D, 900); meteor(D, Lc.l + rnd() * (Lc.r - Lc.l), pFloor(), 80, 40, 26, 0); }
				const F = FX(); if(F) for(let i = 0; i < 6; i++){ const ang = rnd() * 6.283, rr = 380 + rnd() * 300; F.emit(C.x + Math.cos(ang) * rr, C.y + Math.sin(ang) * rr * 0.5, { vx: -Math.cos(ang) * 9, vy: -Math.sin(ang) * 4.5, life: 30, size: 30, grow: 0.97, rise: 0, turb: 0.4 }); }
			}
			if(a.t === dur){ D.armor = 0; D.flash = 0.8; for(const sd of [-1, 1]) fireWave(D, C.x, pFloor(), sd, 11, 1300, 90, 36); boomFX(C.x, pFloor(), 2.2); }
			return a.t >= dur + 30;
		}, draw: (en, D, a, E) => { if(a.d.c && a.t > 30 && a.t < 280){ E.warnCircle(a.d.c.x, pFloor() - 6, 170, 1, 'fire', { flat: 0.32 }); E.glow(a.d.c.x, a.d.c.y, 200, '#ff4a10', 0.35); } } },
	];
	function coverBetween(rocks, x0, y0, x1, y1, peek){
		for(const r of rocks){
			if(r.gone || r.rise < 0.6) continue;
			const rx = r.x - r.w / 2, ry = r.fy - r.h;
			for(let k = 0.05; k < 1; k += 0.03){ const x = lerp(x0, x1, k), y = lerp(y0, y1, k); if(x > rx && x < rx + r.w && y > ry && y < r.fy) return true; }
		}
		const W = MWd();
		if(W && W.constructAt) for(let k = 0.1; k < 0.97; k += 0.02){ const c = W.constructAt(lerp(x0, x1, k), lerp(y0, y1, k)); if(c){ if(!peek && W.damageConstruct) W.damageConstruct(c, 60, 'fire'); return true; } }
		return false;
	}
	// knocked out of the sky: it slumps to the floor, open (takes more damage) for a while
	function crashOpen(en, D, label){
		D.atk = null; D.open = D.tier >= 3 ? 110 : 150; D.vuln = 1.4;
		banner(D, label + ' — punish it!', 110);
		const F = FX(); if(F) F.burst(ecx(en), ecy(en), 30, 12, 50);
		shake(10, 14);
	}

	/* ================================================================== the brain */
	let cur = null;
	function init(en){
		const tier = tierOf(en), T = TIER[tier];
		// size: the kit's own (EliteVariants scaled the hitbox already — set it from the base instead)
		const cx = ecx(en), cy = ecy(en);
		en.w = Math.round(BASE_W * T.size); en.h = Math.round(BASE_H * T.size);
		en.x = cx - en.w / 2; en.y = cy - en.h / 2;
		if(en._elite){ en._elite.split = false; en._elite.echo = false; en._elite.nova = false; en._elite.enrage = false; }
		const D = en._id = {
			tier, T, dm: 1.4 * T.dmg, A: arenaOf(en), hz: [], atk: null, cd: 60, rec: 0, intro: 150, age: 0, phase: 1, up: tier,
			side: rnd() < 0.5 ? -1 : 1, used: {}, recent: [], anim: { row: ROWS.roar, dur: 70, t: 0, loop: false },
			banner: null, flash: 0, open: 0, vuln: 1, armor: 0, lastHp: en.hp, hitFlash: 0,
		};
		en._stunResist = 99; en.bossPhase = 1;
		banner(D, TITLES[tier], 170);
		shake(12, 30);
		sheet(tier);
		return D;
	}
	function pick(en, D){
		const list = []; let tot = 0;
		for(const m of MOVES){
			if(m.tier != null && D.tier < m.tier && !(m.late && D.phase > 1 && m.tier <= 1)) continue;
			if(m.every && D.used[m.name] != null && D.age - D.used[m.name] < m.every * D.T.cd * (D.phase > 1 ? 0.8 : 1)) continue;
			let w = m.want ? m.want(en, D) : 1;
			if(D.recent[D.recent.length - 1] === m.name) w *= 0.1;
			if(w > 0){ list.push([m, w]); tot += w; }
		}
		if(!list.length) return null;
		let r = rnd() * tot;
		for(const [m, w] of list){ r -= w; if(r <= 0) return m; }
		return list[0][0];
	}
	function update(en){
		if(!en || en.type !== 'fireDragon' || en.dead || en.isNecroSummon || en.necroFriendly) return false;
		if(typeof COOP_GUEST !== 'undefined' && COOP_GUEST) return false;
		const D = en._id || init(en);
		cur = D;
		D.age++; D.anim.t++;
		en.stunTimer = 0; en.animTimer = (en.animTimer || 0) + 1;
		const F = FX(); if(F) F.update();
		// damage taken: armour (the heart), or more while it is open
		if(en.hp < D.lastHp){
			if(D.open > 0) en.hp = D.lastHp - (D.lastHp - en.hp) * D.vuln;
			else if(D.armor > 0) en.hp = D.lastHp - (D.lastHp - en.hp) * (1 - D.armor);
			D.hitFlash = 5;
		}
		D.lastHp = en.hp;
		if(D.hitFlash > 0) D.hitFlash--;
		if(D.flash > 0) D.flash *= 0.9;
		if(D.banner && --D.banner.t <= 0) D.banner = null;
		if(global.InfernoRig && InfernoRig.ready(D.tier)) InfernoRig.step(en);      // keeps the jaw's position current for his fire, even on a frame that is not drawn
		// hazards
		for(let i = D.hz.length - 1; i >= 0; i--){ const h = D.hz[i]; h.t++; let done = false; try { done = h.tick ? h.tick(h) === true : h.t > (h.life || 60); } catch(e){ console.warn('[inferno]', h.k, e); done = true; } if(done) D.hz.splice(i, 1); }
		// enrage at 55%: everything a notch deadlier, the base tier learns the eruption, the tyrant its heart
		if(D.phase === 1 && en.hp < en.maxHp * 0.55){
			D.phase = 2; en.bossPhase = 2; D.up = D.tier + 1;
			banner(D, D.tier >= 3 ? 'THE CALDERA ANSWERS — ITS HEART BURNS' : 'THE INFERNO AWAKENS', 160);
			D.flash = 0.7; shake(16, 30);
			const fy = floorAt(ecx(en), en.y + en.h); boomFX(ecx(en), fy, 2); for(const sd of [-1, 1]) fireWave(D, ecx(en), fy, sd, 10, 1100, 80, 24);
			D.atk = null; D.rec = 30; D.cd = 20; D.used.heart = -99999;
		}
		if(D.intro > 0){
			D.intro--; perch(en, D, 320); face(en);
			const m = mouth(en);
			if(D.intro === 100 || D.intro === 60){ shake(10, 24); if(F) F.burst(m.x, m.y, 30, 14, 50); }
			if(D.anim.t > D.anim.dur) setAnim(D, ROWS.idle, 60, true);
			return true;
		}
		// knocked down and open
		if(D.open > 0){
			D.open--;
			const fy = floorAt(ecx(en), en.y + en.h * 0.5);
			en.vy = Math.min(16, (en.vy || 0) + 0.9); en.vx = (en.vx || 0) * 0.9; en.x += en.vx; en.y += en.vy;
			if(en.y + en.h > fy){ en.y = fy - en.h; en.vy = 0; }
			en.baseY = en.y;
			setAnim(D, ROWS.idle, 90, true);
			if(F && D.age % 4 === 0) F.emit(ecx(en) + (rnd() - 0.5) * en.w * 0.6, en.y + en.h * 0.3, { kind: 'smoke', vx: 0, vy: -1.2, life: 50, size: 50, grow: 1.02, rise: 0.02, drag: 0.98, turb: 0.3 });
			if(D.open === 0) D.vuln = 1;
			return true;
		}
		if(D.atk){
			const a = D.atk; a.t++;
			let done = false;
			try { done = a.def.run(en, D, a); } catch(e){ console.warn('[inferno]', a.def.name, e); done = true; }
			if(D.atk !== a) return true;
			if(done){
				D.atk = null;
				D.rec = Math.round((a.def.rec || 30) * D.T.cd * (D.phase > 1 ? 0.75 : 1));
				D.cd = Math.round((40 + rnd() * 40) * D.T.cd * (D.phase > 1 ? 0.7 : 1));
			}
			return true;
		}
		perch(en, D, 320); face(en);
		setAnim(D, Math.abs(en.vx || 0) > 3 ? ROWS.fly : ROWS.idle, Math.abs(en.vx || 0) > 3 ? 32 : 56, true);
		if(D.rec > 0){ D.rec--; return true; }
		if(--D.cd <= 0){
			const m = pick(en, D);
			if(m){ D.atk = { def: m, t: 0, d: {} }; D.used[m.name] = D.age; D.recent.push(m.name); if(D.recent.length > 3) D.recent.shift(); setAnim(D, m.row, 50, false); }
			else D.cd = 20;
		}
		return true;
	}
	// testing: make it use a named attack now
	function debugAttack(en, name){
		const D = en._id || init(en);
		D.intro = 0; D.open = 0; D.rec = 0;
		const m = MOVES.find(x => x.name === name); if(!m) return false;
		D.atk = { def: m, t: 0, d: {} }; D.used[m.name] = D.age; setAnim(D, m.row, 50, false);
		return true;
	}

	/* ================================================================== drawing */
	function frameOf(en, D){
		if(en.dead) return [ROWS.death, Math.min(7, Math.floor((en.deathTimer || 0) / 10))];
		const A = D.anim, k = A.t / A.dur;
		return [A.row, A.loop ? Math.floor(k * 8) % 8 : Math.min(7, Math.floor(k * 8))];
	}
	const oldSprite = global.drawIgnarothSprite;
	function drawSprite(en){
		const D = en._id, tier = D ? D.tier : tierOf(en);
		// the painted rig (inferno-rig.js) draws him when its atlas is loaded; the frame sheets below are the fallback
		if(global.InfernoRig && InfernoRig.ready(tier)){
			const cx = ecx(en) - camera.x, cy = ecy(en) - camera.y, c = ctx;
			c.save(); c.globalCompositeOperation = 'lighter';
			const g = c.createRadialGradient(cx, cy, 10, cx, cy, en.w * 0.75);
			g.addColorStop(0, 'rgba(255,' + (tier >= 3 ? 40 : 110) + ',20,' + (0.18 + tier * 0.05) + ')'); g.addColorStop(1, 'rgba(255,40,0,0)');
			c.fillStyle = g; c.fillRect(cx - en.w, cy - en.w, en.w * 2, en.w * 2); c.restore();
			InfernoRig.draw(en, tier);
			if(D && D.open > 0){ c.save(); c.font = 'bold 16px Arial'; c.textAlign = 'center'; c.fillStyle = D.age % 12 < 6 ? '#fff2a8' : '#ffffff'; c.fillText('⚔ OPEN', cx, en.y - camera.y - 14); c.restore(); }
			return true;
		}
		const img = sheet(tier);
		if(!img.complete || !img.naturalWidth){ try { return oldSprite ? oldSprite(en) : false; } catch(e){ return false; } }
		const [row, col] = D ? frameOf(en, D) : [en.dead ? ROWS.death : ROWS.idle, 0];
		const s = en.h * BODY_K / BODY_H, dw = CW * s, dh = CH * s;
		const cx = ecx(en) - camera.x, cy = ecy(en) - camera.y;
		const c = ctx;
		c.save();
		// a heat aura under it, hotter with its tier
		c.globalCompositeOperation = 'lighter';
		const g = c.createRadialGradient(cx, cy, 10, cx, cy, en.w * 0.75);
		g.addColorStop(0, 'rgba(255,' + (tier >= 3 ? 40 : 110) + ',20,' + (0.18 + tier * 0.05) + ')'); g.addColorStop(1, 'rgba(255,40,0,0)');
		c.fillStyle = g; c.fillRect(cx - en.w, cy - en.w, en.w * 2, en.w * 2);
		c.globalCompositeOperation = 'source-over';
		if(D && D.hitFlash > 2) c.filter = 'brightness(1.8) saturate(0.7)';
		if(en.dead) c.globalAlpha = Math.max(0, 1 - Math.max(0, (en.deathTimer || 0) - 80) / 60);
		if((en.facing || 1) < 0){ c.translate(cx, 0); c.scale(-1, 1); c.drawImage(img, col * CW, row * CH, CW, CH, -dw / 2, cy - dh / 2, dw, dh); }
		else c.drawImage(img, col * CW, row * CH, CW, CH, cx - dw / 2, cy - dh / 2, dw, dh);
		c.restore();
		if(D && D.open > 0){ c.save(); c.font = 'bold 16px Arial'; c.textAlign = 'center'; c.fillStyle = D.age % 12 < 6 ? '#fff2a8' : '#ffffff'; c.fillText('⚔ OPEN', cx, en.y - camera.y - 14); c.restore(); }
		return true;
	}
	const oldWorld = global.drawIgnarothWorld;
	function drawWorld(){
		if(typeof enemies === 'undefined') return;
		let en = null;
		for(const e of enemies) if(e && e.type === 'fireDragon' && e._id){ en = e; break; }
		if(!en){ if(oldWorld) oldWorld(); return; }
		const D = en._id, E = global.EFX;
		if(en.dead){ D.hz.length = 0; D.banner = null; }
		if(E){
			for(const h of D.hz) if(h.draw) try { h.draw(h, E); } catch(e){}
			if(D.atk && D.atk.def.draw) try { D.atk.def.draw(en, D, D.atk, E); } catch(e){}
			// the breath's sweep, shown before it fires
			const a = D.atk; if(a && a.d && a.d.tele && a.def.name === 'breath'){ const T = a.d.tele, L = 900; for(let k = 0; k <= 4; k++){ const ang = lerp(T.a0, T.a1, k / 4); E.warnLine(T.x, T.y, T.x + Math.cos(ang) * L, T.y + Math.sin(ang) * L, 40, clamp(T.p, 0, 1), 'fire', { alpha: 0.5 }); } }
			if(a && a.def.name === 'comet' && a.d.tele) E.warnLine(a.d.x0, a.d.y0, a.d.x1, a.d.y1, en.w * 0.6, clamp((a.t - (a.d.go - 22)) / 22, 0, 1), 'fire');
		}
		const F = FX(); if(F) F.draw(camera.x, camera.y);
		if(D.flash > 0.02){ ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(255,214,150,' + Math.min(0.7, D.flash * 0.7) + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); }
	}
	// after the enemies and the player: callouts and the readouts you must not lose behind a dragon
	function drawFront(){
		if(typeof enemies === 'undefined') return;
		let en = null;
		for(const e of enemies) if(e && e.type === 'fireDragon' && e._id && !e.dead){ en = e; break; }
		if(!en) return;
		const D = en._id;
		if(D.atk && D.atk.def.front) try { D.atk.def.front(en, D, D.atk); } catch(e){}
		const B = D.banner;
		if(B){
			const al = Math.min(1, B.t / 20, (B.max - B.t) / 12);
			ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.max(0, al);
			ctx.font = 'bold 28px Georgia, serif'; ctx.textAlign = 'center';
			ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(30,6,0,0.85)'; ctx.strokeText(B.text, canvas.width / 2, canvas.height * 0.2);
			ctx.fillStyle = ['#ffcf8a', '#ffd166', '#ff9f5a', '#ff5470'][D.tier]; ctx.fillText(B.text, canvas.width / 2, canvas.height * 0.2);
			ctx.restore();
		}
	}

	global.updateIgnaroth = update;
	global.drawIgnarothSprite = drawSprite;
	global.drawIgnarothWorld = drawWorld;
	global.InfernoDragon = { update, drawSprite, drawWorld, drawFront, debugAttack, MOVES, TIER, sheet };
})(typeof window !== 'undefined' ? window : globalThis);
