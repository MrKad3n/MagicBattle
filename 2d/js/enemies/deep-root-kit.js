/* =============================================================
   DEEP ROOT HORROR — a raid-scale grapple brawler that fights with corruption magic (window.DeepRootKit)
   -------------------------------------------------------------
   Body: js/enemies/deep-root-rig.js (AI-painted parts, one atlas per star tier). This file is the fight.

   The base boss is 420 x 380 and built like the Inferno Dragon's kit (inferno-dragon.js): a table of MOVES,
   hazards that tick and draw themselves, and `up` (tier + enrage) scaling every attack.

   ARMOUR AND THE CORE  He takes 35% damage (50% once enraged). While the rib gate is OPEN he takes 150%.
   It opens when:  his club lodges in the floor after Timberfall · a Strangler grab misses · the Rot Gaze
   ends · you PARRY his club or his crash · a melee Break lands · you destroy every growth of a Heart Bloom.

   Grapple brawler   Timberfall (three-hit club combo, the last cracks the floor) · Strangler (whip grab:
                     he lifts you and slams you into the ground) · Rootfall (leaping crash, rings of root
                     spikes) · Bramble Rush (a charge that leaves thorns)
   Corruption magic  Blightseed (lobbed pods that bloom into thorn bursts unless you cut them down) ·
                     Rot Gaze (a beam swept across the arena) · Sporecloud (homing spores) · Canopy
                     Collapse (stalactites march across the room, find the gap) · HEART BLOOM (set piece:
                     break the growths that feed him before the bloom)
   Star tiers        ★ Root Prison · ★★ Grasping Deep · ★★★ Worldroot.  The base tier learns Root Prison
                     when it enrages at 50%.
   Your magic: heat burns his corruption away, Anti-Magic and light cleanse it; constructs block thorns,
   the beam and shockwaves. A friendly (necro / Chrono) summon uses the body attacks on enemies only.
   ============================================================= */
(function(global){
	'use strict';
	const PI = Math.PI, rnd = Math.random;
	const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
	const lerp = (a, b, t) => a + (b - a) * t;
	const easeOut = (u) => { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u); };
	const TYPE = 'deepRootHorror', EL = 'rot';
	const sim = () => (typeof _simTick === 'number' ? _simTick : 0);
	const DIFF = () => (typeof DIFF_DMG_MULT === 'number' ? DIFF_DMG_MULT : 1);
	const EFXok = () => !!global.EFX;
	const Rig = () => global.DeepRootRig;
	const ecx = (en) => en.x + en.w / 2;
	const typeOf = (en) => (en && (en.necroType || en.type)) || '';
	const isDR = (en) => typeOf(en) === TYPE;
	const friendlyOf = (en) => !!(en && (en.isNecroSummon || en.necroFriendly));

	/* ================================================================== tiers */
	const BASE_W = 420, BASE_H = 380;
	const TIER = [
		{ size: 1,    dmg: 1,    cd: 1,    spd: 1 },
		{ size: 1.1,  dmg: 1.2,  cd: 0.88, spd: 1.08 },
		{ size: 1.2,  dmg: 1.4,  cd: 0.78, spd: 1.16 },
		{ size: 1.3,  dmg: 1.65, cd: 0.68, spd: 1.24 },
	];
	const TITLES = ['THE DEEP ROOT HORROR', '★ THE DEEP ROOT HORROR, BLIGHTBORN', '★★ ELDER ROOT HORROR, THE PETRIFIED', '★★★ ROOT TYRANT OF THE HOLLOW DARK'];
	const BANNER_COL = ['#d9b8ff', '#ffd166', '#c9a8ff', '#ff5470'];
	const PACE = 0.78;      // wind-ups, recoveries and the gaps between attacks all run at this fraction of their old length (lower = faster, busier)
	const ARMOR = 0.35, ARMOR_ENRAGED = 0.5, VULN = 1.5;
	const tierOf = (en) => en._elite ? clamp(en._elite.tier | 0, 0, 3) : 0;
	if(typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[TYPE]){ ENEMY_TYPES[TYPE].w = BASE_W; ENEMY_TYPES[TYPE].h = BASE_H; }

	/* ================================================================== world */
	function arenaOf(en, D){
		if(en.isDeepRootBoss && typeof IS_SYLVARIS !== 'undefined' && IS_SYLVARIS && typeof DEEP_ROOT_ARENA !== 'undefined'){
			const A = DEEP_ROOT_ARENA; return { l: A.x + 50, r: A.x + A.w - 60, top: A.y + 40, bot: A.y + A.h };
		}
		const rooms = (typeof dungeon !== 'undefined' && dungeon && dungeon.rooms) || null;
		if(rooms && en.roomId != null && rooms[en.roomId]){ const r = rooms[en.roomId]; return { l: r.x + 50, r: r.x + r.w - 50, top: r.y + 30, bot: D.floor }; }
		const ww = (typeof WORLD_W === 'number') ? WORLD_W : 1e9;
		return { l: Math.max(20, D.homeX - 1400), r: Math.min(ww - 20, D.homeX + 1400), top: D.floor - 900, bot: D.floor };
	}
	function shake(a, b){ if(typeof shakeScreen === 'function') shakeScreen(a, b); }
	function say(x, y, text, color){ if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color: color || '#e2c8ff' }); }
	function banner(D, text, t){ if(D.friendly) return; D.banner = { text, t: t || 130, max: t || 130 }; }
	function dust(x, y, n, spread){
		if(EFXok()){ EFX.debris('earth', x, y, Math.min(14, n)); EFX.smoke(x, y, Math.min(6, n >> 1)); return; }
		if(typeof particles === 'undefined') return;
		for(let i = 0; i < n; i++) particles.push({ x: x + (rnd() - 0.5) * spread, y, vx: (rnd() - 0.5) * 6, vy: -1 - rnd() * 5, life: 20 + rnd() * 20, color: ['#3d2a33', '#5d4148', '#82605c'][i % 3] });
	}
	function burst(x, y, size){ if(EFXok()){ EFX.burst(x, y, EL, size || 1); } }

	/* ================================================================== who he hurts */
	const boxOf = (t, w, h) => ({ x: t.x, y: t.y, w: t.w || w, h: t.h || h, cx: t.x + (t.w || w) / 2, cy: t.y + (t.h || h) / 2, en: t });
	function victims(D){
		const out = [];
		if(D.friendly){
			const pool = (typeof enemies !== 'undefined' ? enemies : []).concat(typeof dummies !== 'undefined' ? dummies : []);
			for(const t of pool){ if(t && !t.dead && t.hp > 0 && t !== D.en && !t._drEnt) out.push(boxOf(t, 32, 32)); }
			return out;
		}
		out.push(boxOf(player, 28, 48));
		if(typeof playerMinions !== 'undefined') for(const t of playerMinions){ if(t && !t.dead && t.hp > 0) out.push(boxOf(t, 28, 28)); }
		return out;
	}
	function target(D){
		if(!D.friendly) return boxOf(player, 28, 48);
		const t = D.tgt;
		if(t && !t.dead && t.hp > 0) return boxOf(t, 32, 32);
		let best = null, bd = 1e9; const cx = ecx(D.en);
		for(const v of victims(D)){ const d = Math.abs(v.cx - cx) - (v.en.typeDef && v.en.typeDef.isBoss ? 400 : 0); if(d < bd){ bd = d; best = v; } }
		D.tgt = best ? best.en : null;
		return best;
	}
	const MM = () => (typeof MeleeMode !== 'undefined' && MeleeMode && MeleeMode.active ? MeleeMode : null);
	/* one blow. Returns true (landed), 'parried', or false (dodged / invulnerable). */
	function harm(D, v, dmg, kx, ky, fx){
		const e = v.en;
		if(e === player){
			if(player.iFrames > 0 || typeof damagePlayer !== 'function') return false;
			const M = MM(), pw = !!(M && M.parryWindow && M.parryWindow());
			const before = (typeof health === 'number') ? health : null;
			damagePlayer(Math.round(dmg * D.dm * DIFF()), fx || []);
			if(pw && M.parry && M.parry.success) return 'parried';
			if(before != null && !(health < before)) return false;
			if((kx || ky) && typeof magicLaunchPlayer === 'function') magicLaunchPlayer(kx || 0, ky || 0);
			return true;
		}
		let d = dmg * D.dm;
		if(D.friendly){ if(typeof necroScaleKitDmg === 'function') d = necroScaleKitDmg(D.en, d * 6); say(e.x + (e.w || 20) / 2, e.y - 10, '' + Math.round(d), '#e2c8ff'); }
		else d = Math.round(d * 0.6 * DIFF());
		e.hp -= d; e.flash = 8;
		if(kx && !(e.typeDef && e.typeDef.isBoss)){ e._kbVx = kx; e._kbVy = ky || -1.5; e._kbTimer = Math.max(e._kbTimer || 0, 14); }
		return true;
	}
	function hitRect(D, x, y, w, h, dmg, kx, ky, once, fx){
		let res = false;
		for(const v of victims(D)){
			if(once && once.has(v.en)) continue;
			if(!(v.x + v.w > x && v.x < x + w && v.y + v.h > y && v.y < y + h)) continue;
			const r = harm(D, v, dmg, typeof kx === 'function' ? kx(v) : kx, ky, fx);
			if(r){ if(once) once.add(v.en); if(res !== 'parried') res = r; }
		}
		return res;
	}
	function hitCirc(D, cx, cy, r, dmg, k, ky, once, fx){
		let res = false;
		for(const v of victims(D)){
			if(once && once.has(v.en)) continue;
			if(Math.hypot(clamp(cx, v.x, v.x + v.w) - cx, clamp(cy, v.y, v.y + v.h) - cy) > r) continue;
			const q = harm(D, v, dmg, k ? (v.cx > cx ? k : -k) : 0, ky, fx);
			if(q){ if(once) once.add(v.en); if(res !== 'parried') res = q; }
		}
		return res;
	}
	function segDist(px, py, x0, y0, x1, y1){ const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1); return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t)); }
	const grounded = (v) => !!(v.en.onGround || v.en.grounded);
	const POISON = () => ['poison'];

	/* ================================================================== your magic against his corruption */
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
	const AFF = { hot: 2.4, antimagic: 3, light: 1.8, spatial: 1.2, kinetic: 0.8, cold: 0.7, gravity: 0, infinity: 0 };
	function note(text, x, y, col){ if(sim() - noteAt < 20) return; noteAt = sim(); say(x, y - 20, text, col); }
	function spend(e, f){ f = Math.min(1, f); e.b.amount *= 1 - f; e.p *= 1 - f; if(e.b.amount < 0.6) e.b.amount = 0; }
	/* 0 = this corruption is destroyed; otherwise what is left of it (0.25 - 1) */
	function meet(x, y, r, power){
		const L = energy(); if(!L.length) return 1;
		let left = power;
		for(const e of L){
			if(e.b.amount <= 0 || Math.hypot(e.x - x, e.y - y) > r + e.r) continue;
			const k = AFF[e.kind] != null ? AFF[e.kind] : 0.6;
			if(k === 0) continue;
			const st = e.p * k;
			if(st >= left){ spend(e, left / st); note(e.kind === 'hot' ? '🔥 Burned away' : e.kind === 'antimagic' ? '⛨ Negated' : '✦ Cleansed', x, y, '#ffe2a8'); if(EFXok()) EFX.burst(x, y, e.kind === 'hot' ? 'fire' : 'light', 1); return 0; }
			left -= st; spend(e, 1);
		}
		return Math.max(0.25, left / power);
	}
	function consIn(x, y, r){ const W = MWd(); return W && W.constructsIn ? W.constructsIn(x - r, y - r, r * 2, r * 2) : []; }
	function hitCons(list, dmg){ const W = MWd(); if(W && W.damageConstruct) for(const c of list) W.damageConstruct(c, dmg, 'nature'); }

	/* ================================================================== hazards */
	function hz(D, o){ o.t = 0; D.hz.push(o); return o; }
	// corruption ground: hurts while you stand in it
	function pool(D, x0, x1, fy, life, dmg){
		if(D.friendly) return null;
		x0 = clamp(x0, D.A.l, D.A.r); x1 = clamp(x1, D.A.l, D.A.r);
		return hz(D, { k: 'pool', x0, x1, fy, life, dmg,
			tick: (h) => {
				if(h.t % 14 === 0){
					if(meet((h.x0 + h.x1) / 2, h.fy - 10, Math.max(30, (h.x1 - h.x0) / 2), h.dmg * 6) === 0) return true;
					for(const v of victims(D)) if(v.cx > h.x0 && v.cx < h.x1 && Math.abs(v.y + v.h - h.fy) < 30 && grounded(v)) harm(D, v, h.dmg, 0, 0, POISON());
				}
				if(EFXok() && h.t % 9 === 0) EFX.emit(EL, h.x0 + rnd() * (h.x1 - h.x0), h.fy - 6, 1, { vy: -1.2 });
				return h.t >= h.life;
			},
			draw: (h) => {
				const a = Math.min(1, h.t / 14) * Math.min(1, (h.life - h.t) / 30), x = h.x0 - camera.x, y = h.fy - camera.y, w = h.x1 - h.x0, g = ctx;
				g.save();
				const gr = g.createLinearGradient(0, y - 30, 0, y + 4);
				gr.addColorStop(0, 'rgba(160,70,240,0)'); gr.addColorStop(0.6, 'rgba(160,70,240,' + (0.28 * a) + ')'); gr.addColorStop(1, 'rgba(60,14,110,' + (0.85 * a) + ')');
				g.fillStyle = gr; g.fillRect(x, y - 30, w, 34);
				g.fillStyle = 'rgba(30,6,56,' + (0.9 * a) + ')'; g.beginPath(); g.ellipse(x + w / 2, y + 1, w / 2, 8, 0, 0, PI * 2); g.fill();
				g.strokeStyle = 'rgba(214,150,255,' + (0.7 * a) + ')'; g.lineWidth = 2; g.stroke();
				g.fillStyle = 'rgba(226,180,255,' + (0.7 * a) + ')';
				for(let b = 0; b < 7; b++){ const bx = x + ((b * 61 + (h.x0 | 0)) % Math.max(1, w | 0)), ph = (h.t * 0.6 + b * 37) % 34; g.beginPath(); g.arc(bx, y - ph, 3 * (1 - ph / 34) + 0.6, 0, PI * 2); g.fill(); }
				g.restore();
			} });
	}
	// a ridge of roots running along the floor (jump it)
	function wave(D, x, fy, dir, spd, range, h, dmg){
		return hz(D, { k: 'wave', x, x0: x, fy, dir, spd, range, h, dmg, once: new Set(),
			tick: (w) => {
				w.x += w.dir * w.spd;
				if(w.t % 3 === 0){ const c = consIn(w.x, w.fy - w.h / 2, 24); if(c.length){ hitCons(c, w.dmg); note('⛨ Blocked', w.x, w.fy - w.h, '#ffd0da'); return true; } }
				hitRect(D, w.x - 28, w.fy - w.h + 8, 56, w.h, w.dmg, w.dir * 7, -6, w.once);
				if(w.t % 4 === 0) dust(w.x, w.fy - 4, 2, 20);
				return Math.abs(w.x - w.x0) > w.range || w.x < D.A.l || w.x > D.A.r;
			},
			draw: (w) => { const R = Rig(); if(R) R.drawPart('spikes', D.tier, w.x, w.fy + 6, w.h * 1.25, { ay: 1, ang: w.dir * 0.22, alpha: Math.min(1, (w.range - Math.abs(w.x - w.x0)) / 80) }); } });
	}
	// root spikes that burst out of the ground after a warning
	function spikeAt(D, x, fy, at, h, dmg, w){
		w = w || 70;
		return hz(D, { k: 'spike', x, fy, at, h, dmg, w, once: new Set(),
			tick: (s) => {
				const up = s.t - s.at;
				if(up === 0){ shake(3, 5); dust(s.x, s.fy - 6, 8, 40); const c = consIn(s.x, s.fy - s.h / 2, s.w / 2); if(c.length){ hitCons(c, s.dmg * 2); s.dud = true; } }
				if(up >= 0 && up < 22 && !s.dud){ const k = clamp((up + 1) / 6, 0, 1); hitRect(D, s.x - s.w / 2, s.fy - s.h * k, s.w, s.h * k, s.dmg, (v) => v.cx > s.x ? 5 : -5, -9, s.once); }
				return up > 40;
			},
			draw: (s, E) => {
				const up = s.t - s.at;
				if(up < 0){ if(E) E.warnRect(s.x - s.w / 2, s.fy - s.h, s.w, s.h, s.t / s.at, EL, { alpha: 0.7 }); return; }
				if(s.dud) return;
				const k = up < 6 ? (up + 1) / 6 : up < 26 ? 1 : clamp(1 - (up - 26) / 14, 0, 1), R = Rig();
				if(R) R.drawPart('spikes', D.tier, s.x, s.fy + 8, s.h * 1.12 * k, { ay: 1, sx: s.w / 70 > 1.4 ? 1.3 : 1 });
			} });
	}
	// a delayed blast in a circle
	function blast(D, x, y, r, at, dmg, boom){
		return hz(D, { k: 'blast', x, y, r, at, dmg,
			tick: (b) => { if(b.t < b.at) return false; hitCirc(D, b.x, b.y, b.r, b.dmg, 7, -8); if(boom) boom(b); return true; },
			draw: (b, E) => { if(E && b.t < b.at) E.warnCircle(b.x, b.y, b.r, b.t / b.at, EL, { flat: 0.42 }); } });
	}
	// a root stalactite dropping from the dark
	function stalactite(D, x, fy, at, dmg){
		return hz(D, { k: 'stal', x, fy, at, dmg, y: fy - 760, v: 0, once: new Set(),
			tick: (s) => {
				if(s.t < s.at) return false;
				s.v = Math.min(s.v + 1.6, 26); s.y += s.v;
				const c = consIn(s.x, s.y - 40, 26); if(c.length){ hitCons(c, s.dmg * 2); note('⛨ Caught', s.x, s.y, '#ffd0da'); dust(s.x, s.y, 10, 40); return true; }
				hitRect(D, s.x - 24, s.y - 150, 48, 150, s.dmg, 0, 4, s.once);
				if(s.y >= s.fy){ shake(4, 6); dust(s.x, s.fy - 6, 12, 50); if(EFXok()) EFX.groundWave(s.x, s.fy, 70, EL); return true; }
				return false;
			},
			draw: (s, E) => {
				if(E) E.warnRect(s.x - 26, s.fy - 700, 52, 700, clamp(s.t / s.at, 0, 1), EL, { alpha: 0.35 });
				const R = Rig(); if(R && s.t > s.at * 0.5) R.drawObject('stal', s.x, s.y + (s.t < s.at ? Math.sin(s.t * 1.3) * 2 : 0), 190, { ay: 1 });
			} });
	}
	function dart(D, x, y, ang, spd, dmg){
		if(typeof spawnEnemyProj !== 'function') return;
		const p = spawnEnemyProj(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, { color: '#d9b8ff', color2: '#7a3fb0', power: Math.round(dmg * D.dm * (D.friendly ? 0.5 : 1)), width: 18, height: 8, shape: 'missile', maxAge: 150, trail: 'none', noZoneNerf: true, _noSplit: true });
		if(p){ p._drStyle = 'dart'; p._efxEl = EL; if(D.friendly && typeof markNecroFriendlyProj === 'function') markNecroFriendlyProj(p, D.en); }
	}
	function spore(D, x, y, ang, dmg){
		if(typeof spawnEnemyProj !== 'function') return;
		const p = spawnEnemyProj(x, y, Math.cos(ang) * 4.2, Math.sin(ang) * 4.2, { color: '#c070ff', color2: '#40108a', power: Math.round(dmg * D.dm * (D.friendly ? 0.5 : 1)), width: 22, height: 22, shape: 'orb', maxAge: 300, trail: 'smoke', effects: ['poison'], homing: true, homingStrength: 0.05, noZoneNerf: true, noWallCollide: true, _noSplit: true });
		if(p){ p._drStyle = 'spore'; p._efxEl = EL; if(D.friendly && typeof markNecroFriendlyProj === 'function') markNecroFriendlyProj(p, D.en); }
	}

	/* ---- things he grows that you can cut down: seed pods, growths, bramble walls (real enemies, so blades and spells hit them) ---- */
	const ENT = {
		pod:     { name: 'Blightseed',  w: 70,  h: 80,  hp: 220, art: 'pod',     ah: 96 },
		growth:  { name: 'Corruption Growth', w: 90, h: 150, hp: 520, art: 'growth', ah: 170 },
		bramble: { name: 'Bramble Wall', w: 70, h: 240, hp: 360, art: 'bramble', ah: 262 },
	};
	const ENT_DEF = {};
	function entDef(kind){
		if(ENT_DEF[kind]) return ENT_DEF[kind];
		const k = ENT[kind];
		return (ENT_DEF[kind] = { name: k.name, w: k.w, h: k.h, hp: k.hp, color: '#3d2a33', color2: '#b46cff', flies: true, moveSpeed: 0, detectRange: 0, xp: 0, spells: [],
			customUpdate: function(){}, customDraw: function(g, e){ drawEnt(e); } });
	}
	function spawnEnt(D, kind, x, fy, o){
		if(typeof enemies === 'undefined') return null;
		o = o || {};
		const t = entDef(kind), hp = Math.round(t.hp * (1 + D.tier * 0.35));
		const e = { type: 'deepRoot_' + kind, typeDef: t, x: x - t.w / 2, y: fy - t.h, w: t.w, h: t.h, vx: 0, vy: 0, hp, maxHp: hp, facing: 1,
			patrol: null, patrolDir: 1, state: 'idle', alertTimer: 0, spellCooldowns: [], currentSpell: 0, flash: 0, dots: [],
			stunTimer: 0, slowTimer: 0, animTimer: 0, attackAnimTimer: 0, dead: false, deathTimer: 0, baseY: fy - t.h, flyOffset: 0,
			charging: false, chargeVx: 0, chargeVy: 0, chargeTimer: 0, chargeCastDone: false, bossPhase: 1, bossPhaseTransition: 0, bossCharging: false,
			_drEnt: kind, _sheetAsked: 1, _rosterNoBestiary: true, _ax: x - t.w / 2, _ay: fy - t.h, _age: 0, _life: o.life || 300, _fy: fy, _o: o };
		enemies.push(e); D.ents.push(e);
		dust(x, fy - 8, 10, 50);
		return e;
	}
	function tickEnts(D){
		for(let i = D.ents.length - 1; i >= 0; i--){
			const e = D.ents[i], o = e._o;
			if(e._gone){ D.ents.splice(i, 1); continue; }
			if(e.dead || e.hp <= 0){ e._gone = true; burst(e.x + e.w / 2, e.y + e.h / 2, 1.2); if(o.onKill) o.onKill(e); D.ents.splice(i, 1); continue; }
			e.x = e._ax; e.y = e._ay; e.vx = 0; e.vy = 0; e._kbTimer = 0; e.stunTimer = 0;
			e._age++;
			if(o.tick) o.tick(e);
			if(e._age > e._life){ e._gone = true; if(o.onExpire) o.onExpire(e); D.ents.splice(i, 1); continue; }
			if(e._drEnt === 'bramble' && e._age > 16){      // a wall: it shoves you out and scratches
				const p = player;
				if(p.x + p.w > e.x && p.x < e.x + e.w && p.y + p.h > e.y && p.y < e.y + e.h){
					const left = (p.x + p.w / 2) < e.x + e.w / 2;
					p.x = left ? e.x - p.w - 0.5 : e.x + e.w + 0.5;
					harm(D, boxOf(p, 28, 48), 10, left ? -6 : 6, -3);
				}
			}
		}
	}
	function drawEnt(e){
		const R = Rig(); if(!R) return;
		const k = ENT[e._drEnt], rise = clamp(e._age / 14, 0, 1), cx = e.x + e.w / 2, fy = e._fy;
		const last = e._life - e._age, pulse = 1 + Math.sin(e._age * (e._drEnt === 'pod' ? 0.2 + e._age / e._life * 0.5 : 0.1)) * 0.05;
		if(e._drEnt !== 'bramble'){ ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(e._age * 0.15); ctx.drawImage(R.glow(), cx - camera.x - 90, fy - camera.y - k.ah * 0.6 - 90, 180, 180); ctx.restore(); }
		R.drawObject(k.art, cx, fy + 6, k.ah * rise, { ay: 1, sx: pulse, sy: 1 / pulse, alpha: (last < 30 && e._drEnt === 'bramble') ? 0.5 + 0.5 * Math.abs(Math.sin(e._age * 0.5)) : 1 });
		if(e.flash > 0){ ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.6, e.flash * 0.1); ctx.drawImage(R.glow(), cx - camera.x - 80, fy - camera.y - k.ah * 0.5 - 80, 160, 160); ctx.restore(); }
	}

	/* ================================================================== movement and pose */
	const pose = (D, n, u, o) => { D.pose = Object.assign({ n, u: u == null ? 1 : u }, o || {}); };
	function face(en, T){ if(T){ const d = T.cx - ecx(en); if(Math.abs(d) > 30) en.facing = d > 0 ? 1 : -1; } return en.facing || 1; }
	function walk(en, D, tx, spd, stop){
		const dx = tx - ecx(en), ad = Math.abs(dx);
		const want = ad > (stop || 0) ? Math.sign(dx) * spd * D.T.spd : 0;
		en.vx = lerp(en.vx || 0, want, 0.16);
	}
	function settle(en, D){      // he stands on the arena floor (a flat floor; his leaps are scripted)
		en.x += en.vx || 0;
		en.x = clamp(en.x, D.A.l, D.A.r - en.w);
		if(!D.air){ en.y = D.floor - en.h; en.vy = 0; en.onGround = true; }
		en.baseY = en.y;
	}
	const joint = (en, name, fx, fy) => { const R = Rig(), j = R && R.joint(en, name); return j || { x: ecx(en) + (en.facing || 1) * fx * en.w / BASE_W, y: en.y + en.h + fy * en.h / BASE_H }; };
	const toLocal = (en, a) => (en.facing || 1) >= 0 ? a : PI - a;
	const local = (D, T, half) => ({ l: Math.max(D.A.l, T.cx - half), r: Math.min(D.A.r, T.cx + half) });
	/* the rib gate swings open for `t` frames; `label` is shown */
	function openCore(en, D, t, label){
		D.atk = null; D.air = false; D.openT = Math.max(D.openT, t); en.y = D.floor - en.h;
		if(label) banner(D, label + ' — strike the core!', 100);
		say(ecx(en), en.y - 30, 'CORE EXPOSED', '#ffd9ff');
		const c = joint(en, 'core', 30, -240); burst(c.x, c.y, 1.6); shake(9, 14);
	}

	/* ================================================================== attacks
	   { name, tier (min), late (the base tier learns it on enrage), every, want(en, D, T), run(en, D, a, T) → true when done, rec, draw } */
	const S = (en) => en.h / BASE_H;
	const MOVES = [
		// TIMBERFALL — three club blows walking you down; the last one cracks the floor and lodges the club
		{ name: 'timberfall', every: 150, rec: 30, want: (en, D, T) => Math.abs(T.cx - ecx(en)) < 420 ? 5 : 0.6, run: (en, D, a, T) => {
			const s = S(en), d = a.d, f = en.facing || 1, cx = ecx(en), feet = en.y + en.h;
			if(a.t === 1){ d.st = 'close'; d.k = 0; d.t0 = 1; d.once = new Set(); banner(D, 'TIMBERFALL', 70); }
			const k = a.t - d.t0, spin = D.up >= 2 ? 1 : 0;
			const front = (reach, hh) => ({ x: f > 0 ? cx : cx - reach, y: feet - hh, w: reach, h: hh });
			const next = (st) => { d.st = st; d.t0 = a.t; d.once = new Set(); };
			const blow = (r, dmg) => {
				const q = hitRect(D, r.x, r.y, r.w, r.h, dmg, f * 10, -5, d.once);
				if(q === 'parried'){ openCore(en, D, 150, 'PARRIED'); return true; }
				return false;
			};
			if(d.st === 'close'){ face(en, T); walk(en, D, T.cx, 3.4, 240 * s); pose(D, 'windSweep', 1); if(Math.abs(T.cx - cx) < 300 * s || k > 46) next('w1'); return false; }
			en.vx *= 0.7;
			if(d.st === 'w1'){ pose(D, 'windSweep', 1); d.box = front(330 * s, 170 * s); if(k >= Math.round(24 * D.tk)) next('s1'); }
			else if(d.st === 's1'){ pose(D, 'sweep', k / 10, { fast: true }); if(k === 1){ en.vx = f * 6; if(EFXok()) EFX.slash(cx + f * 120 * s, feet - 90 * s, f > 0 ? 0.4 : PI - 0.4, 230 * s, 2.2, 'earth'); } if(blow(front(330 * s, 170 * s), 26)) return true; d.box = null; if(k >= 12) next('w2'); }
			else if(d.st === 'w2'){ pose(D, 'sweep', 1); d.box = front(330 * s, 190 * s); if(k >= Math.round(14 * D.tk)) next('s2'); }
			else if(d.st === 's2'){ pose(D, 'back', k / 10, { fast: true }); if(k === 1){ en.vx = f * 5; if(EFXok()) EFX.slash(cx + f * 110 * s, feet - 130 * s, f > 0 ? -0.5 : PI + 0.5, 230 * s, 2.2, 'earth'); } if(blow(front(330 * s, 190 * s), 26)) return true; d.box = null; if(k >= 12) next(spin && !d.spun ? 'w1' : 'w3'); if(d.st === 'w1') d.spun = true; }
			else if(d.st === 'w3'){ pose(D, 'windOver', 1); face(en, T); d.sx = ecx(en) + (en.facing || 1) * 250 * s; d.circ = { x: d.sx, y: feet - 10, r: 150 * s }; if(k >= Math.round(30 * D.tk)) next('s3'); }
			else if(d.st === 's3'){
				pose(D, 'over', k / 8, { fast: true });
				if(k === 8){
					d.circ = null;
					const q = hitCirc(D, d.sx, feet - 30, 150 * s, 38, 11, -8, d.once);
					if(q === 'parried'){ openCore(en, D, 150, 'PARRIED'); return true; }
					shake(13, 18); dust(d.sx, feet - 8, 20, 120); if(EFXok()){ EFX.groundWave(d.sx, feet, 190 * s, 'earth'); EFX.flash(d.sx, feet - 20, 150, EL, 8); }
					for(const sd of [-1, 1]) wave(D, d.sx, D.floor, sd, 9, 520, 70, 22);
					const n = 2 + D.up; for(let i = 1; i <= n; i++) spikeAt(D, d.sx + f * i * 110, D.floor, 10 + i * 8, 150, 24);
					next('stuck');
				}
			}
			else if(d.st === 'stuck'){ pose(D, 'stuck', 1); D.stuck = true; if(k === 1) say(cx, en.y - 30, 'CORE EXPOSED', '#ffd9ff'); if(k >= (D.tier >= 3 ? 70 : 100)){ D.stuck = false; return true; } }
			return false;
		}, draw: (en, D, a, E) => { const d = a.d; if(d.box && E) E.warnRect(d.box.x, d.box.y, d.box.w, d.box.h, clamp((a.t - d.t0) / 20, 0, 1), EL, { alpha: 0.6 }); if(d.circ && E) E.warnCircle(d.circ.x, d.circ.y, d.circ.r, clamp((a.t - d.t0) / 28, 0, 1), EL, { flat: 0.42 }); } },

		// STRANGLER — the whip-vine shoots out; caught, you are lifted and slammed into the ground. A miss leaves him overreached.
		{ name: 'strangler', every: 330, rec: 30, want: (en, D, T) => { const d = Math.abs(T.cx - ecx(en)); return d > 230 && d < 950 ? 3.2 : 0; }, run: (en, D, a, T) => {
			const s = S(en), d = a.d, R = joint(en, 'whipRoot', -52, -255), wind = Math.round(34 * D.tk);
			en.vx *= 0.7;
			if(a.t === 1){ d.st = 'aim'; banner(D, 'STRANGLER — do not be where it lands', 80); }
			if(d.st === 'aim'){
				if(a.t < wind - 8){ face(en, T); d.ang = Math.atan2(T.cy - R.y, T.cx - R.x); d.len = Math.min(Math.hypot(T.cx - R.x, T.cy - R.y) + 90, 980 * s); }
				pose(D, 'windGrab', 1);
				if(a.t >= wind){ d.st = 'shoot'; d.t0 = a.t; }
				return false;
			}
			const k = a.t - d.t0, f = en.facing || 1;
			const whip = (len, ang) => pose(D, 'grab', 1, { fast: true, whip: { ang: toLocal(en, ang), len: len / (12 * 27.5 * s), stiff: 0.95 } });
			if(d.st === 'shoot'){
				const len = d.len * easeOut(k / 12);
				whip(len, d.ang);
				const tx = R.x + Math.cos(d.ang) * len, ty = R.y + Math.sin(d.ang) * len;
				const c = consIn(tx, ty, 30); if(c.length){ hitCons(c, 30); d.len = len; d.st = 'miss'; d.t0 = a.t; return false; }
				for(const v of victims(D)){
					if(segDist(v.cx, v.cy, R.x, R.y, tx, ty) > 42) continue;
					if(harm(D, v, 10, 0, 0)){ d.v = v.en; d.st = 'lift'; d.t0 = a.t; d.n = 0; say(v.cx, v.y - 26, 'SNARED', '#e2c8ff'); break; }
				}
				if(d.st === 'shoot' && k >= 13){ d.st = 'miss'; d.t0 = a.t; say(ecx(en), en.y - 30, 'CORE EXPOSED', '#ffd9ff'); banner(D, 'OVERREACHED — strike the core!', 90); }
				return false;
			}
			if(d.st === 'miss'){ pose(D, 'stuck', 1, { whip: { ang: toLocal(en, d.ang), len: d.len / (12 * 27.5 * s), stiff: 0.3, curl: 0.02 } }); D.stuck = true; if(k >= (D.tier >= 3 ? 70 : 96)){ D.stuck = false; return true; } return false; }
			// lifted, then slammed: the victim rides the whip's tip
			const v = d.v;
			if(!v || v.dead || v.hp <= 0){ return true; }
			const carry = (x, y) => { v.x = clamp(x - (v.w || 28) / 2, D.A.l, D.A.r - (v.w || 28)); v.y = y - (v.h || 48) / 2; v.vx = 0; v.vy = 0; if(v === player){ player.onGround = false; } whip(Math.hypot(x - R.x, y - R.y), Math.atan2(y - R.y, x - R.x)); };
			const top = { x: ecx(en) + f * 40 * s, y: en.y - 150 * s };
			if(d.st === 'lift'){
				if(k === 1){ d.fx = v.x + (v.w || 28) / 2; d.fy = v.y + (v.h || 48) / 2; }
				const u = easeOut(k / 22); carry(lerp(d.fx, top.x, u), lerp(d.fy, top.y, u));
				if(k >= 22){ d.st = 'slam'; d.t0 = a.t; d.side = f; }
				return false;
			}
			if(d.st === 'slam'){
				const dur = 20, u = k / dur, gx = clamp(ecx(en) + d.side * 330 * s, D.A.l + 30, D.A.r - 30), gy = D.floor - (v.h || 48) / 2;
				if(k === 1) d.gx = gx;
				carry(lerp(top.x, d.gx, u * u), lerp(top.y, gy, u * u * u));
				if(k >= dur){
					const bx = boxOf(v, 28, 48); if(v === player) player.iFrames = 0;
					harm(D, bx, 24, 0, 0);
					shake(12, 14); dust(d.gx, D.floor - 6, 16, 90); if(EFXok()) EFX.groundWave(d.gx, D.floor, 150, 'earth');
					for(const sd of [-1, 1]) if(D.up >= 1) wave(D, d.gx, D.floor, sd, 8, 300, 56, 14);
					d.n++;
					if(d.n >= 2 + (D.up >= 2 ? 1 : 0)){ if(v === player && typeof magicLaunchPlayer === 'function') magicLaunchPlayer(d.side * 13, -9); return true; }
					d.st = 'lift'; d.t0 = a.t - 8; d.fx = d.gx; d.fy = gy; d.side = -d.side;
				}
			}
			return false;
		}, draw: (en, D, a, E) => { const d = a.d; if(E && d.st === 'aim' && d.ang != null){ const R = joint(en, 'whipRoot', -52, -255); E.warnLine(R.x, R.y, R.x + Math.cos(d.ang) * d.len, R.y + Math.sin(d.ang) * d.len, 46, clamp(a.t / 30, 0, 1), EL, { alpha: 0.7 }); } } },

		// ROOTFALL — he leaps and comes down on you; rings of root spikes burst outward from the crater
		{ name: 'rootfall', every: 380, rec: 36, want: (en, D, T) => (Math.abs(T.cx - ecx(en)) > 320 || D.floor - (T.y + T.h) > 120) ? 3.4 : 1, run: (en, D, a, T) => {
			const s = S(en), d = a.d, leaps = 1 + (D.up >= 1 ? 1 : 0) + (D.up >= 3 ? 1 : 0), wind = Math.round(30 * D.tk), air = 44;
			if(a.t === 1){ d.k = 0; d.t0 = 1; d.st = 'crouch'; banner(D, 'ROOTFALL — move!', 70); }
			const k = a.t - d.t0;
			en.vx = 0;
			if(d.st === 'crouch'){ face(en, T); pose(D, 'crouch', k / wind); if(k >= wind){ d.st = 'air'; d.t0 = a.t; d.x0 = en.x; d.x1 = en.x; D.air = true; D.shadow = D.floor; dust(ecx(en), D.floor - 8, 16, 120); shake(6, 8); } return false; }
			if(d.st === 'air'){
				const u = k / air;
				if(u < 0.62) d.x1 = clamp(T.cx - en.w / 2, D.A.l, D.A.r - en.w);
				d.tx = d.x1 + en.w / 2;
				en.x = lerp(d.x0, d.x1, easeOut(u)); en.y = D.floor - en.h - 520 * s * 4 * u * (1 - u) * 0.5;
				pose(D, 'air', u, { fast: true });
				if(k >= air){
					D.air = false; en.y = D.floor - en.h; d.st = 'land'; d.t0 = a.t; d.tx = null;
					const cx = ecx(en);
					const q = hitCirc(D, cx, D.floor - 40, 210 * s, 44, 13, -10);
					if(q === 'parried'){ openCore(en, D, 160, 'PARRIED'); return true; }
					shake(17, 24); dust(cx, D.floor - 8, 26, 220); if(EFXok()){ EFX.groundWave(cx, D.floor, 300 * s, 'earth'); EFX.flash(cx, D.floor - 40, 220, EL, 10); }
					for(const sd of [-1, 1]){ wave(D, cx, D.floor, sd, 10, 700, 76, 24); for(let r = 0; r < 3; r++) spikeAt(D, cx + sd * (260 + r * 180) * s, D.floor, 14 + r * 14, 170, 26, 90); }
				}
				return false;
			}
			pose(D, 'land', 1);
			if(k >= 26){ d.k++; if(d.k >= leaps) return true; d.st = 'crouch'; d.t0 = a.t - Math.round(wind * 0.45); }
			return false;
		}, draw: (en, D, a, E) => { const d = a.d; if(E && d.st === 'air' && d.tx != null) E.warnCircle(d.tx, D.floor - 8, 210 * S(en), clamp((a.t - d.t0) / 44, 0, 1), EL, { flat: 0.36 }); } },

		// BRAMBLE RUSH — he charges the length of the room; thorns are left where he ran
		{ name: 'rush', every: 430, rec: 34, want: (en, D, T) => (Math.abs(T.cx - ecx(en)) > 430 && D.floor - (T.y + T.h) < 200) ? 2.6 : 0, run: (en, D, a, T) => {
			const s = S(en), d = a.d, wind = Math.round(36 * D.tk);
			if(a.t === 1){ d.dir = face(en, T); d.st = 'wind'; d.passes = 0; d.once = new Set(); banner(D, 'BRAMBLE RUSH', 60); }
			if(d.st === 'wind'){ en.vx *= 0.6; pose(D, 'charge', 1); d.k = a.t; if(a.t >= (d.w0 || 0) + wind){ d.st = 'run'; d.t0 = a.t; d.lastPool = en.x; } return false; }
			if(d.st === 'run'){
				const k = a.t - d.t0;
				pose(D, 'charge', 1, { fast: true });
				en.vx = d.dir * 15 * D.T.spd; en.facing = d.dir;
				if(k % 4 === 0) dust(ecx(en) - d.dir * 120 * s, D.floor - 6, 3, 40);
				const q = hitRect(D, en.x + en.w * 0.12, en.y + en.h * 0.2, en.w * 0.76, en.h * 0.8, 34, d.dir * 14, -7, d.once);
				if(q === 'parried'){ en.vx = 0; openCore(en, D, 150, 'PARRIED'); return true; }
				if(Math.abs(en.x - d.lastPool) > 150){ pool(D, Math.min(en.x, d.lastPool) + en.w * 0.3, Math.max(en.x, d.lastPool) + en.w * 0.7, D.floor, 260 + D.up * 40, 6); d.lastPool = en.x; }
				const edge = d.dir > 0 ? en.x + en.w >= D.A.r - 4 : en.x <= D.A.l + 4;
				if(edge || k > 90 || (ecx(en) - T.cx) * d.dir > 420){
					en.vx = 0; d.passes++;
					if(edge){ shake(8, 10); dust(ecx(en) + d.dir * en.w * 0.4, D.floor - 60, 12, 80); }
					if(d.passes < 1 + (D.up >= 2 ? 1 : 0)){ d.dir = -d.dir; en.facing = d.dir; d.st = 'wind'; d.w0 = a.t - Math.round(wind * 0.4); d.once = new Set(); return false; }
					d.st = 'skid'; d.t0 = a.t;
				}
				return false;
			}
			en.vx *= 0.8; pose(D, 'land', 1);
			return a.t - d.t0 > 22;
		}, draw: (en, D, a, E) => { const d = a.d; if(E && d.st === 'wind'){ const x0 = d.dir > 0 ? ecx(en) : D.A.l, x1 = d.dir > 0 ? D.A.r : ecx(en); E.warnRect(x0, D.floor - en.h * 0.8, x1 - x0, en.h * 0.8, clamp((a.t - (d.w0 || 0)) / 34, 0, 1), EL, { alpha: 0.45 }); } } },

		// BLIGHTSEED — pods lobbed across the room. Each blooms into a burst of thorns unless you cut it down first.
		{ name: 'blightseed', every: 380, rec: 30, want: () => 2.6, run: (en, D, a, T) => {
			const d = a.d, n = 4 + D.up, wind = Math.round(30 * D.tk);
			en.vx *= 0.7; face(en, T);
			if(a.t === 1){ banner(D, 'BLIGHTSEED — cut the pods before they bloom', 100); d.i = 0; }
			pose(D, 'cast', 1);
			const m = joint(en, 'mouth', 60, -300);
			if(a.t < wind){ if(EFXok() && a.t % 5 === 0) EFX.charge(m.x, m.y, EL, 70, 3, 14); return false; }
			if((a.t - wind) % 8 === 0 && d.i < n){
				const Lc = local(D, T, 720), tx = d.i === 0 ? T.cx : Lc.l + 60 + rnd() * Math.max(1, Lc.r - Lc.l - 120), i = d.i++;
				if(D.friendly){ const ang = Math.atan2(T.cy - m.y, T.cx - m.x); for(let q = -1; q <= 1; q++) dart(D, m.x, m.y, ang + q * 0.14, 10, 12); return false; }
				hz(D, { k: 'lob', x0: m.x, y0: m.y, tx, fy: D.floor, life: 46, rot: rnd() * 6,
					tick: (h) => {
						if(h.t < h.life) return false;
						dust(h.tx, h.fy - 8, 8, 40);
						spawnEnt(D, 'pod', h.tx, h.fy, { life: Math.round((150 - D.up * 12) + i * 10),
							onKill: (e) => { say(e.x + e.w / 2, e.y - 10, 'WITHERED', '#c8ffb0'); },
							onExpire: (e) => {
								const x = e.x + e.w / 2, y = e._fy - 50;
								burst(x, y, 1.6); shake(5, 8);
								hz(D, { k: 'bloom', x, y: e._fy, life: 70, draw: (b) => { const R = Rig(); if(R) R.drawObject('bloom', b.x, b.y + 8, 150 * clamp(b.t / 8, 0, 1), { ay: 1, alpha: clamp((70 - b.t) / 20, 0, 1) }); } });
								const cnt = 8 + D.up * 2; for(let q = 0; q < cnt; q++) dart(D, x, y, -PI + (q + 0.5) * PI / cnt, 8.5, 13);
								pool(D, x - 110, x + 110, e._fy, 240 + D.up * 40, 6);
							} });
						return true;
					},
					draw: (h, E) => {
						const u = h.t / h.life, x = lerp(h.x0, h.tx, u), y = lerp(h.y0, h.fy - 40, u) - 420 * 4 * u * (1 - u) * 0.5, R = Rig();
						if(R) R.drawObject('pod', x, y, 74, { ang: h.rot + h.t * 0.2 });
						if(E) E.warnCircle(h.tx, h.fy - 6, 70, u, EL, { flat: 0.4, alpha: 0.8 });
					} });
			}
			return a.t > wind + n * 8 + 20;
		} },

		// ROT GAZE — the split jaw opens and a beam of rot is swept across the arena; where it lands, the floor is corrupted
		{ name: 'rotgaze', every: 500, rec: 20, want: (en, D, T) => Math.abs(T.cx - ecx(en)) > 240 ? 3 : 1.6, run: (en, D, a, T) => {
			const d = a.d, sweeps = 1 + (D.up >= 2 ? 1 : 0) + (D.up >= 4 ? 1 : 0), wind = Math.round(46 * D.tk), SW = 86, tel = 24;
			en.vx *= 0.7;
			const m = joint(en, 'mouth', 60, -300);
			if(a.t === 1){ d.dir = face(en, T); banner(D, 'ROT GAZE — get behind something or above it', 100); }
			if(a.t < wind){ face(en, T); d.dir = en.facing; pose(D, 'beam', 1, { aim: -0.1 }); if(EFXok() && a.t % 4 === 0) EFX.charge(m.x, m.y, EL, 90, 4, 16); return false; }
			const t = a.t - wind, k = Math.floor(t / (SW + tel));
			if(k >= sweeps){ d.beam = null; d.tele = null; openCore(en, D, D.tier >= 3 ? 60 : 84, null); banner(D, 'SPENT — strike the core!', 80); return true; }
			const u = (t % (SW + tel) - tel) / SW, back = k % 2 === 1, from = back ? 0.1 : 1.15, to = back ? 1.15 : 0.1;
			const angOf = (q) => d.dir > 0 ? q : PI - q;
			if(u < 0){ d.beam = null; d.tele = { a0: angOf(from), a1: angOf(to), p: 1 + u * SW / tel }; pose(D, 'beam', 1, { aim: from * 0.5 }); return false; }
			d.tele = null;
			const q = lerp(from, to, u), ang = angOf(q), ca = Math.cos(ang), sa = Math.sin(ang);
			pose(D, 'beam', 1, { aim: q * 0.5, fast: true });
			let L = 60, gx = m.x, gy = m.y, floorHit = false;
			for(; L < 1500; L += 24){
				const x = m.x + ca * L, y = m.y + sa * L;
				if(y >= D.floor - 4){ gx = x; gy = D.floor; floorHit = true; break; }
				if(x < D.A.l || x > D.A.r){ gx = x; gy = y; break; }
				if(L % 72 === 60){ const c = consIn(x, y, 22); if(c.length){ hitCons(c, 6); gx = x; gy = y; break; } }
				gx = x; gy = y;
			}
			if(t % 4 === 0 && meet((m.x + gx) / 2, (m.y + gy) / 2, L / 2, 30) === 0){ L *= 0.5; gx = m.x + ca * L; gy = m.y + sa * L; floorHit = false; }
			d.beam = { x0: m.x, y0: m.y, x1: gx, y1: gy };
			if(t % 5 === 0) for(const v of victims(D)) if(segDist(v.cx, v.cy, m.x, m.y, gx, gy) < 46) harm(D, v, 10, ca * 5, -3, POISON());
			if(floorHit && t % 10 === 0) pool(D, gx - 70, gx + 70, D.floor, D.up >= 3 ? 320 : 190, 6);
			if(EFXok() && t % 3 === 0) EFX.sparks(EL, gx, gy, 2);
			if(t % 12 === 0) shake(3, 4);
			return false;
		}, draw: (en, D, a, E) => {
			const d = a.d, m = joint(en, 'mouth', 60, -300);
			if(E && d.tele) for(let i = 0; i <= 4; i++){ const ang = lerp(d.tele.a0, d.tele.a1, i / 4); E.warnLine(m.x, m.y, m.x + Math.cos(ang) * 950, m.y + Math.sin(ang) * 950, 40, clamp(d.tele.p, 0, 1), EL, { alpha: 0.5 }); }
			if(d.beam){
				const b = d.beam, g = ctx, w = 30 + Math.sin(a.t * 0.9) * 6;
				g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
				for(const [lw, col] of [[w * 2.2, 'rgba(120,40,210,0.25)'], [w, 'rgba(190,100,255,0.6)'], [w * 0.4, 'rgba(250,230,255,0.95)']]){ g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.moveTo(b.x0 - camera.x, b.y0 - camera.y); g.lineTo(b.x1 - camera.x, b.y1 - camera.y); g.stroke(); }
				const R = Rig(); if(R){ g.globalAlpha = 0.9; g.drawImage(R.glow(), b.x1 - camera.x - 90, b.y1 - camera.y - 90, 180, 180); g.drawImage(R.glow(), b.x0 - camera.x - 60, b.y0 - camera.y - 60, 120, 120); }
				g.restore();
			}
		} },

		// SPORECLOUD — slow homing spores. Parry them, cut them, or lead them into something.
		{ name: 'sporecloud', every: 320, rec: 26, want: () => 2, run: (en, D, a, T) => {
			const n = 3 + D.up, wind = Math.round(26 * D.tk);
			en.vx *= 0.7; face(en, T); pose(D, 'cast', 1);
			const c = joint(en, 'core', 30, -240);
			if(a.t < wind){ if(EFXok() && a.t % 5 === 0) EFX.charge(c.x, c.y, EL, 80, 3, 14); return false; }
			if((a.t - wind) % 7 === 0 && (a.t - wind) / 7 < n){ const i = (a.t - wind) / 7; spore(D, c.x, c.y - 30, -PI / 2 + (i - (n - 1) / 2) * 0.5, 13); if(EFXok()) EFX.sparks(EL, c.x, c.y, 4); }
			return a.t > wind + n * 7 + 16;
		} },

		// CANOPY COLLAPSE — root stalactites drop in a line that marches across the room. One stretch stays clear.
		{ name: 'canopy', every: 540, rec: 30, want: (en, D) => D.friendly ? 0 : 1.9, run: (en, D, a, T) => {
			const d = a.d, passes = 1 + (D.up >= 1 ? 1 : 0) + (D.up >= 3 ? 1 : 0), wind = Math.round(34 * D.tk), gapT = 150;
			en.vx *= 0.7; pose(D, 'cast', 1);
			if(a.t === 1) banner(D, 'CANOPY COLLAPSE — find the gap', 110);
			for(let p = 0; p < passes; p++) if(a.t === wind + p * gapT){
				const Lc = local(D, T, 900), step = 130, cols = Math.max(4, Math.floor((Lc.r - Lc.l) / step)), fromL = p % 2 === 0;
				const gap = clamp(Math.round((T.cx - Lc.l) / step) + (rnd() < 0.5 ? -2 : 2), 1, cols - 2);
				shake(8, 14);
				for(let c = 0; c < cols; c++){
					if(c === gap || c === gap + 1) continue;
					const order = fromL ? c : cols - 1 - c;
					stalactite(D, Lc.l + step * (c + 0.5), D.floor, 44 + order * 5, 30);
				}
				d.gap = { x: Lc.l + step * gap, w: step * 2, until: a.t + 44 + cols * 5 + 30 };
			}
			return a.t > wind + (passes - 1) * gapT + 150;
		}, draw: (en, D, a, E) => { const g = a.d.gap; if(E && g && a.t < g.until) E.warnRect(g.x, D.floor - 60, g.w, 60, 1, 'light', { alpha: 0.3 }); } },

		// HEART BLOOM — he roots himself and plants growths that feed the core. Destroy them all before the bloom and it starves open.
		{ name: 'heartbloom', every: 1300, rec: 30, want: (en, D) => (!D.friendly && D.age > 520) ? 3 : 0, run: (en, D, a, T) => {
			const d = a.d, charge = D.tier >= 3 ? 280 : 330, nG = 3 + (D.tier >= 2 ? 1 : 0);
			en.vx *= 0.6;
			if(a.t === 1){ banner(D, 'THE HEART BLOOMS — break the growths that feed it!', 210); d.g = []; d.done = false; }
			if(a.t < 40){ pose(D, 'plant', 1); return false; }
			if(a.t === 40){
				const Lc = local(D, T, 820), xs = [];
				for(let i = 0; i < nG; i++){ let x, tries = 0; do { x = Lc.l + 90 + rnd() * Math.max(1, Lc.r - Lc.l - 180); tries++; } while(tries < 40 && (xs.some(q => Math.abs(q - x) < 260) || Math.abs(x - ecx(en)) < en.w * 0.6)); xs.push(x); }
				for(const x of xs) d.g.push(spawnEnt(D, 'growth', x, D.floor, { life: charge + 60 }));
				shake(10, 16);
			}
			pose(D, 'channel', clamp((a.t - 40) / charge, 0, 1));
			const alive = d.g.filter(e => e && !e.dead && !e._gone && e.hp > 0);
			d.alive = alive;
			const c = joint(en, 'core', 30, -240);
			if(a.t > 60 && !alive.length){ for(const h of D.hz) if(h.k === 'spike') h.dud = true; openCore(en, D, 230, 'STARVED'); return true; }
			if(a.t % 60 === 0 && a.t < 40 + charge - 40) spikeAt(D, T.cx + (T.en.vx || 0) * 12, grounded(T) ? T.y + T.h : D.floor, 40, 160, 22);
			if(EFXok() && a.t % 6 === 0) EFX.charge(c.x, c.y, EL, 120 + 60 * (a.t / charge), 3, 18);
			if(a.t % 40 === 0) shake(2 + 6 * (a.t / charge), 8);
			if(a.t >= 40 + charge){
				const left = alive.length;
				D.flash = 0.9; shake(20, 28); burst(c.x, c.y, 3);
				for(const v of victims(D)){ if(v.en === player) player.iFrames = 0; harm(D, v, 24 * left, v.cx > ecx(en) ? 12 : -12, -8, POISON()); }
				say(T.cx, T.y - 40, left >= nG ? 'THE BLOOM TAKES YOU' : 'THE BLOOM IS WEAKENED', '#ff8adf');
				for(const e of alive){ const x = e.x + e.w / 2; pool(D, x - 170, x + 170, D.floor, 420, 7); e._gone = true; }
				en.hp = Math.min(en.maxHp, en.hp + en.maxHp * 0.025 * left);
				return true;
			}
			return false;
		}, draw: (en, D, a, E) => {
			const d = a.d, c = joint(en, 'core', 30, -240), g = ctx;
			if(!d.alive) return;
			g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
			for(const e of d.alive){
				const x = e.x + e.w / 2 - camera.x, y = e.y + 40 - camera.y, cxs = c.x - camera.x, cys = c.y - camera.y, my = Math.min(y, cys) - 120;
				for(const [lw, col] of [[10, 'rgba(140,50,220,0.25)'], [3, 'rgba(226,180,255,0.8)']]){ g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + cxs) / 2, my, cxs, cys); g.stroke(); }
				const u = (a.t * 0.02 + e._ax * 0.01) % 1, bx = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * (x + cxs) / 2 + u * u * cxs, by = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * my + u * u * cys;
				g.fillStyle = 'rgba(250,230,255,0.9)'; g.beginPath(); g.arc(bx, by, 6, 0, PI * 2); g.fill();
			}
			g.restore();
		}, front: (en, D, a) => {
			const charge = D.tier >= 3 ? 280 : 330, u = clamp((a.t - 40) / charge, 0, 1), n = (a.d.alive || []).length;
			if(a.t < 40) return;
			const g = ctx, w = 320, x = canvas.width / 2 - w / 2, y = canvas.height * 0.27;
			g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
			g.fillStyle = 'rgba(10,4,16,0.75)'; g.fillRect(x - 3, y - 3, w + 6, 16);
			g.fillStyle = '#b46cff'; g.fillRect(x, y, w * u, 10);
			g.font = 'bold 15px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#f0dcff'; g.fillText('GROWTHS LEFT: ' + n, canvas.width / 2, y + 32);
			g.restore();
		} },

		// ★ ROOT PRISON — bramble walls rise on both sides of you and root spikes hunt you between them. Cut a wall down or dash out.
		{ name: 'prison', tier: 1, late: true, every: 600, rec: 30, want: (en, D, T) => (!D.friendly && Math.abs(T.cx - ecx(en)) > 200) ? 2.2 : 0, run: (en, D, a, T) => {
			const d = a.d, wind = Math.round(30 * D.tk), n = 3 + D.up;
			en.vx *= 0.7; face(en, T); pose(D, a.t < wind + 20 ? 'plant' : 'cast', 1);
			if(a.t === 1){ banner(D, 'ROOT PRISON — break a wall', 100); d.x = T.cx; d.w = []; }
			if(a.t === wind){ for(const sd of [-1, 1]) d.w.push(spawnEnt(D, 'bramble', clamp(d.x + sd * 190, D.A.l + 40, D.A.r - 40), D.floor, { life: 110 + n * 34, tick: D.up >= 3 ? (e) => { e._ax += e._ax + e.w / 2 > d.x ? -0.5 : 0.5; } : null })); shake(8, 12); }
			if(a.t > wind + 30 && (a.t - wind - 30) % 34 === 0 && (a.t - wind - 30) / 34 < n) spikeAt(D, clamp(T.cx + (T.en.vx || 0) * 10, d.x - 150, d.x + 150), D.floor, 30, 170, 26);
			return a.t > wind + 30 + n * 34 + 20;
		}, draw: (en, D, a, E) => { const d = a.d; if(E && a.t < Math.round(30 * D.tk) && d.x != null) for(const sd of [-1, 1]) E.warnRect(d.x + sd * 190 - 35, D.floor - 240, 70, 240, a.t / 30, EL, { alpha: 0.6 }); } },

		// ★★ GRASPING DEEP — root hands burst from the floor under you for a while, while he keeps fighting
		{ name: 'grasping', tier: 2, every: 640, rec: 10, want: (en, D) => D.friendly ? 0 : 1.7, run: (en, D, a, T) => {
			en.vx *= 0.7; pose(D, 'plant', 1);
			if(a.t === 1){
				banner(D, 'GRASPING DEEP — keep moving', 90);
				const n = 4 + D.up;
				for(let i = 0; i < n; i++) hz(D, { k: 'hand', at: 40 + i * 52, x: 0, fy: 0, set: false, once: new Set(),
					tick: (h) => {
						const T2 = target(D); if(!T2) return true;
						if(h.t === h.at - 34){ h.x = T2.cx + (T2.en.vx || 0) * 14; h.fy = grounded(T2) ? T2.y + T2.h : D.floor; h.set = true; }
						if(h.t === h.at){ dust(h.x, h.fy - 6, 10, 50); shake(4, 6); }
						if(h.t >= h.at && h.t < h.at + 16){
							for(const v of victims(D)){ if(h.once.has(v.en) || Math.hypot(v.cx - h.x, v.y + v.h - h.fy) > 70) continue; if(harm(D, v, 20, 0, 0)){ h.once.add(v.en); if(v.en === player){ player.slowTimer = Math.max(player.slowTimer || 0, 70); say(v.cx, v.y - 24, 'GRASPED', '#e2c8ff'); } } }
						}
						return h.t > h.at + 40;
					},
					draw: (h, E) => {
						if(!h.set) return;
						const up = h.t - h.at;
						if(up < 0){ if(E) E.warnCircle(h.x, h.fy - 6, 70, 1 + up / 34, EL, { flat: 0.4 }); return; }
						const k = up < 6 ? (up + 1) / 6 : up < 24 ? 1 : clamp(1 - (up - 24) / 16, 0, 1), R = Rig();
						if(R) R.drawPart('claw', D.tier, h.x - 30, h.fy + 20, 230 * k, { ay: 0, ax: 0.5, ang: PI * 0.88 });
					} });
			}
			return a.t > 34;
		} },

		// ★★★ WORLDROOT — the whole floor erupts in alternating lanes. Stand on bare stone, then cross when it changes.
		{ name: 'worldroot', tier: 3, every: 950, rec: 40, want: (en, D) => (!D.friendly && D.age > 300) ? 2 : 0, run: (en, D, a, T) => {
			const d = a.d, beats = 4 + (D.phase > 1 ? 2 : 0), warn = 50, hold = 22, per = warn + hold + 8, lane = 190;
			en.vx *= 0.6; pose(D, 'channel', (a.t % per) / per);
			if(a.t === 1){ banner(D, 'WORLDROOT — stand on the bare stone', 160); const Lc = local(D, T, 1100); d.l = Lc.l; d.n = Math.ceil((Lc.r - Lc.l) / lane); d.once = new Set(); }
			const b = Math.floor((a.t - 20) / per), k = (a.t - 20) % per;
			if(a.t < 20) return false;
			if(b >= beats) return true;
			d.b = b; d.k = k; d.warn = warn; d.hold = hold;
			if(k === warn){ shake(12, 16); d.once = new Set(); for(let i = b % 2; i < d.n; i += 2) dust(d.l + lane * (i + 0.5), D.floor - 6, 6, lane); }
			if(k >= warn && k < warn + hold) for(let i = b % 2; i < d.n; i += 2) hitRect(D, d.l + lane * i + 6, D.floor - 190, lane - 12, 190, 34, 0, -11, d.once);
			return false;
		}, draw: (en, D, a, E) => {
			const d = a.d, lane = 190, R = Rig(); if(d.b == null) return;
			for(let i = d.b % 2; i < d.n; i += 2){
				const x = d.l + lane * i;
				if(d.k < d.warn){ if(E) E.warnRect(x + 6, D.floor - 190, lane - 12, 190, d.k / d.warn, EL, { alpha: 0.55 }); }
				else if(R){ const u = d.k - d.warn, kk = u < 5 ? (u + 1) / 5 : u < d.hold ? 1 : clamp(1 - (u - d.hold) / 8, 0, 1); for(let q = 0; q < 2; q++) R.drawPart('spikes', D.tier, x + lane * (0.28 + q * 0.44), D.floor + 8, 215 * kk, { ay: 1 }); }
			}
		} },
	];

	/* ================================================================== the brain */
	function init(en){
		const friendly = friendlyOf(en), tier = friendly ? 0 : tierOf(en), T = TIER[tier];
		const cx = ecx(en), feet = en.y + en.h;
		if(!friendly){ en.w = Math.round(BASE_W * T.size); en.h = Math.round(BASE_H * T.size); en.x = cx - en.w / 2; en.y = feet - en.h; }
		// star tiers: EliteVariants keeps the HP it multiplied; size, damage, speed and extra attacks are this kit's (TIER), so its generic boosts are switched off
		if(en._elite){ en._elite.split = false; en._elite.echo = false; en._elite.nova = false; en._elite.enrage = false; en._elite.dmg = 1; en._elite.atk = 1; en._elite.spd = 1; en._elite.gcd = 1; en._elite.cd = 1; en._elite.move = 1; }
		const D = en._dr = {
			en, friendly, tier, T, dm: (friendly ? 0.6 : 1.3) * T.dmg, tk: T.cd * PACE, hz: [], ents: [], atk: null, cd: friendly ? 20 : 45, rec: 0, intro: friendly ? 10 : 110,
			age: 0, phase: 1, up: tier, used: {}, recent: [], pose: { n: friendly ? '' : 'roar', u: 1 }, banner: null, flash: 0,
			openT: 0, stuck: false, open: false, air: false, shadow: 0, floor: feet, homeX: cx, tgt: null, lastArmorFx: -99, deadDone: false,
		};
		D.A = arenaOf(en, D);
		en._stunResist = 99; en.bossPhase = 1;
		if(!friendly){ banner(D, TITLES[tier], 170); shake(12, 30); }
		const R = Rig(); if(R){ R.sheet(tier); R.objects(); }
		return D;
	}
	function pick(en, D, T){
		const list = []; let tot = 0;
		for(const m of MOVES){
			if(m.tier != null && D.tier < m.tier && !(m.late && D.phase > 1 && m.tier <= 1)) continue;
			if(D.friendly && (m.tier != null || m.name === 'heartbloom')) continue;
			if(m.every && D.used[m.name] != null && D.age - D.used[m.name] < m.every * D.T.cd * 0.7 * (D.phase > 1 ? 0.8 : 1)) continue;
			let w = m.want ? m.want(en, D, T) : 1;
			if(D.recent[D.recent.length - 1] === m.name) w *= 0.1;
			if(w > 0){ list.push([m, w]); tot += w; }
		}
		if(!list.length) return null;
		let r = rnd() * tot;
		for(const [m, w] of list){ r -= w; if(r <= 0) return m; }
		return list[0][0];
	}
	function startMove(D, m){ D.atk = { def: m, t: 0, d: {} }; D.used[m.name] = D.age; D.recent.push(m.name); if(D.recent.length > 3) D.recent.shift(); D.stuck = false; }
	function update(en){
		if(!en || !isDR(en) || en.dead || en.hp <= 0) return false;
		if(typeof COOP_GUEST !== 'undefined' && COOP_GUEST) return false;
		const D = en._dr || init(en);
		D.age++;
		en.stunTimer = 0;
		if(D.flash > 0) D.flash *= 0.9;
		if(D.banner && --D.banner.t <= 0) D.banner = null;
		const T = target(D);
		for(let i = D.hz.length - 1; i >= 0; i--){ const h = D.hz[i]; h.t++; let done = false; try { done = h.tick ? h.tick(h) === true : h.t > (h.life || 60); } catch(e){ console.warn('[deeproot]', h.k, e); done = true; } if(done) D.hz.splice(i, 1); }
		tickEnts(D);

		// enrage at half health: every attack a notch deadlier, the ribs crack (armour 50%), the base tier learns Root Prison
		if(D.phase === 1 && en.hp < en.maxHp * 0.5){
			D.phase = 2; en.bossPhase = 2; D.up = D.tier + 1; D.tk = D.T.cd * PACE * 0.85;
			banner(D, D.tier >= 3 ? 'THE HOLLOW DARK WAKES' : 'THE CORRUPTION RUNS WILD', 160);
			D.flash = 0.6; shake(16, 30);
			D.atk = null; D.air = false; D.stuck = false; D.openT = 0; en.y = D.floor - en.h; D.roar = 90; D.rec = 20; D.cd = 20;
			const cx = ecx(en); burst(cx, en.y + en.h * 0.4, 3);
			for(const sd of [-1, 1]){ wave(D, cx, D.floor, sd, 10, 900, 80, 22); pool(D, cx + sd * 260 - 150, cx + sd * 260 + 150, D.floor, 420, 6); }
		}
		const M = global.MeleeMode;
		if(M && en._brokenUntil > M.frame && !D.wasBroken){ D.wasBroken = true; openCore(en, D, 150, 'BROKEN'); }
		if(!(M && en._brokenUntil > M.frame)) D.wasBroken = false;

		if(D.intro > 0){ D.intro--; en.vx = 0; pose(D, 'roar', 1); if(D.intro === 70 || D.intro === 30) shake(9, 20); }
		else if(D.roar > 0){ D.roar--; en.vx = 0; pose(D, 'roar', 1); }
		else if(D.openT > 0){ D.openT--; en.vx *= 0.7; pose(D, 'open', 1); if(D.openT === 0){ D.rec = 20; } }
		else if(D.atk && T){
			const a = D.atk; a.t++;
			let done = false;
			try { done = a.def.run(en, D, a, T); } catch(e){ console.warn('[deeproot]', a.def.name, e); done = true; }
			if(D.atk === a && done){
				D.atk = null; D.air = false; D.stuck = false;
				D.rec = Math.round((a.def.rec || 30) * D.T.cd * PACE * (D.phase > 1 ? 0.75 : 1));
				D.cd = Math.round((20 + rnd() * 20) * D.T.cd * (D.phase > 1 ? 0.7 : 1));
			}
		}
		else {
			D.atk = null;
			pose(D, '', 1);
			if(T){ face(en, T); walk(en, D, T.cx, D.phase > 1 ? 2.6 : 2.0, 250 * en.h / BASE_H); } else en.vx *= 0.8;
			if(D.rec > 0) D.rec--;
			else if(--D.cd <= 0 && T){ const m = pick(en, D, T); if(m) startMove(D, m); else D.cd = 20; }
		}
		D.open = D.openT > 0 || D.stuck;
		settle(en, D);
		const R = Rig(); if(R) R.step(en);
		return true;
	}
	/* armour: every damage path asks this for a multiplier */
	function deepRootOnEnemyHit(en){
		if(!en || en.type !== TYPE || !en._dr || en.dead || en._dr.friendly) return 1;
		const D = en._dr;
		if(D.open) return VULN;
		if(D.age - D.lastArmorFx > 45){ D.lastArmorFx = D.age; say(ecx(en), en.y + en.h * 0.2, 'ARMORED', '#9a8a94'); dust(ecx(en), en.y + en.h * 0.5, 4, 80); }
		return D.phase > 1 ? ARMOR_ENRAGED : ARMOR;
	}

	/* ================================================================== lists, death, reset */
	function all(){
		const out = [];
		if(typeof enemies !== 'undefined') for(const e of enemies) if(e && e._dr && isDR(e)) out.push(e);
		if(typeof playerMinions !== 'undefined') for(const e of playerMinions) if(e && e._dr && isDR(e)) out.push(e);
		return out;
	}
	function clear(D){ D.hz.length = 0; for(const e of D.ents) e._gone = true; D.ents.length = 0; D.banner = null; D.atk = null; D.air = false; D.openT = 0; D.stuck = false; }
	function unsealArena(){
		if(typeof DEEP_ROOT_ARENA === 'undefined' || typeof tileMap === 'undefined') return;
		const A = DEEP_ROOT_ARENA, tx = Math.floor((A.x + A.w - 5) / TILE);
		for(let ty = Math.floor(A.y / TILE); ty < Math.ceil((A.y + A.h) / TILE); ty++){ if(tileMap[ty] && tx < tileMap[ty].length) tileMap[ty][tx] = 1; }
		if(typeof computeTileEdges === 'function') computeTileEdges();
	}
	function housekeeping(){
		const list = all();
		for(const en of list){
			const D = en._dr;
			if((en.dead || en.hp <= 0) && !D.deadDone){
				D.deadDone = true; clear(D); D.open = false; en.y = D.floor - en.h;
				shake(14, 26); burst(ecx(en), en.y + en.h * 0.4, 3);
				if(en.isDeepRootBoss && typeof IS_SYLVARIS !== 'undefined' && IS_SYLVARIS){
					en.spawnX = undefined;      // the story boss stays dead (Sylvaris respawns anything that still has a spawn point)
					if(typeof deepRootBossState !== 'undefined' && deepRootBossState.bossEnemy === en){ deepRootBossState.phase = 'defeated'; unsealArena(); }
				}
			}
		}
		if(typeof enemies !== 'undefined') for(let i = enemies.length - 1; i >= 0; i--){ const e = enemies[i]; if(e && e._drEnt && (e._gone || e.dead)) enemies.splice(i, 1); }
		return list;
	}
	function reset(){
		for(const en of all()) clear(en._dr);
		if(typeof enemies !== 'undefined') for(let i = enemies.length - 1; i >= 0; i--){ if(enemies[i] && enemies[i]._drEnt) enemies.splice(i, 1); }
	}

	/* ================================================================== drawing */
	/* the Sylvaris boss room: a corrupted taproot behind the fight, root arches, roots hanging from the dark */
	function drawArenaBackdrop(g, c){
		if(typeof IS_SYLVARIS === 'undefined' || !IS_SYLVARIS || typeof DEEP_ROOT_ARENA === 'undefined') return;
		const A = DEEP_ROOT_ARENA, vw = canvas.width, vh = canvas.height;
		if(A.x + A.w < c.x || A.x > c.x + vw || A.y + A.h < c.y || A.y > c.y + vh) return;
		const fl = A.y + A.h - c.y, t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
		g.save();
		g.beginPath(); g.rect(A.x - c.x, A.y - c.y, A.w, A.h);
		if(typeof sandboxPlatforms !== 'undefined') for(const p of sandboxPlatforms){ if(p.x + p.w < A.x || p.x > A.x + A.w || p.y < A.y || p.y > A.y + A.h) continue; g.rect(p.x - c.x - 2, p.y - c.y - 2, p.w + 4, p.h + 4); }
		g.clip('evenodd');
		const mx = A.x + A.w / 2 - c.x;
		const glow = g.createRadialGradient(mx, fl - 330, 20, mx, fl - 330, 560);
		glow.addColorStop(0, 'rgba(120,50,190,' + (0.2 + 0.05 * Math.sin(t * 1.3)) + ')'); glow.addColorStop(1, 'rgba(60,20,110,0)');
		g.fillStyle = glow; g.fillRect(mx - 580, fl - 900, 1160, 900);
		g.lineCap = 'round';
		const roots = [[-150, 54, -30], [-70, 70, 40], [10, 84, -20], [100, 62, 50], [170, 44, -40], [-230, 30, 60], [250, 28, -60]];
		for(let i = 0; i < roots.length; i++){
			const r = roots[i], x0 = mx + r[0];
			g.beginPath(); g.moveTo(x0 + r[2], fl - 900);
			g.bezierCurveTo(x0 - r[2] * 2, fl - 620, x0 + r[2] * 2.4, fl - 330, x0 + r[0] * 0.5, fl + 10);
			g.lineWidth = r[1] + 6; g.strokeStyle = 'rgba(8,4,12,0.9)'; g.stroke();
			g.lineWidth = r[1]; g.strokeStyle = i % 2 ? '#21161f' : '#2b1c27'; g.stroke();
			g.lineWidth = Math.max(2, r[1] * 0.08); g.strokeStyle = 'rgba(150,80,220,' + (0.2 + 0.14 * Math.sin(t * 1.6 + i)) + ')'; g.stroke();
		}
		for(const s of [-1, 1]) for(let i = 0; i < 3; i++){
			const ax = mx + s * (520 + i * 190);
			g.beginPath(); g.moveTo(ax - s * 150, fl + 10);
			g.bezierCurveTo(ax - s * 150, fl - 520 - i * 40, ax + s * 150, fl - 520 - i * 40, ax + s * 150, fl + 10);
			g.lineWidth = 30 - i * 6; g.strokeStyle = 'rgba(8,4,12,0.85)'; g.stroke();
			g.lineWidth = 24 - i * 6; g.strokeStyle = '#231821'; g.stroke();
		}
		for(let i = 0; i < 26; i++){
			const hx = A.x + 40 + i * (A.w - 80) / 25 - c.x, len = 150 + ((i * 97) % 190), top = fl - 900, sway = Math.sin(t * 0.8 + i * 1.3) * 10;
			g.beginPath(); g.moveTo(hx, top - 300);
			g.bezierCurveTo(hx + 12, top, hx - 14 + sway * 0.5, top + len * 0.6, hx + sway, top + len);
			g.lineWidth = 9 - (i % 3) * 2; g.strokeStyle = 'rgba(8,4,12,0.9)'; g.stroke();
			g.lineWidth = 6 - (i % 3) * 2; g.strokeStyle = i % 2 ? '#2b1c27' : '#33222d'; g.stroke();
		}
		g.restore();
	}
	/* behind the enemies: the backdrop, hazards and warnings. Deaths and spent growths are tidied here (once a frame, outside the enemy loop). */
	function drawBack(){
		if(typeof ctx === 'undefined') return;
		const list = housekeeping();
		drawArenaBackdrop(ctx, camera);
		const E = global.EFX || null;
		for(const en of list){
			const D = en._dr; if(en.dead) continue;
			for(const h of D.hz) if(h.draw) try { h.draw(h, E); } catch(e){}
			if(D.atk && D.atk.def.draw) try { D.atk.def.draw(en, D, D.atk, E); } catch(e){}
		}
	}
	/* in front of the enemies: his body while it collapses, the flash, the callouts */
	function drawFront(){
		if(typeof ctx === 'undefined') return;
		const list = all(); if(!list.length) return;
		for(const en of list){
			const D = en._dr;
			if(en.dead){ if((en.deathTimer || 0) < 175 && Rig()) Rig().draw(en); continue; }
			if(D.open && !D.friendly){ ctx.save(); ctx.font = 'bold 17px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = D.age % 12 < 6 ? '#ffd9ff' : '#ffffff'; ctx.fillText('⚔ CORE OPEN', ecx(en) - camera.x, en.y - camera.y - 40 * en.h / BASE_H); ctx.restore(); }
			if(D.atk && D.atk.def.front) try { D.atk.def.front(en, D, D.atk); } catch(e){}
			if(D.flash > 0.02){ ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(214,150,255,' + Math.min(0.7, D.flash * 0.7) + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); }
			const B = D.banner;
			if(B){
				const al = Math.min(1, B.t / 20, (B.max - B.t) / 12);
				ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.max(0, al);
				ctx.font = 'bold ' + (canvas.width < 900 ? 19 : 28) + 'px Georgia, serif'; ctx.textAlign = 'center';
				ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(14,4,22,0.85)'; ctx.strokeText(B.text, canvas.width / 2, canvas.height * 0.2);
				ctx.fillStyle = BANNER_COL[D.tier]; ctx.fillText(B.text, canvas.width / 2, canvas.height * 0.2);
				ctx.restore();
			}
		}
	}
	function drawProj(p){
		const R = Rig(); if(!R) return;
		if(p._drStyle === 'dart'){ if(!R.drawObject('dart', p.x, p.y, 20, { ang: Math.atan2(p.vy, p.vx) })){ ctx.fillStyle = '#d9b8ff'; ctx.fillRect(p.x - camera.x - 8, p.y - camera.y - 2, 16, 4); } return; }
		const x = p.x - camera.x, y = p.y - camera.y, r = 26 + Math.sin((p.age || 0) * 0.3) * 4;
		ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(R.glow(), x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); ctx.restore();
		ctx.fillStyle = '#2a0f3c'; ctx.beginPath(); ctx.arc(x, y, 9, 0, PI * 2); ctx.fill();
		ctx.fillStyle = '#f0dcff'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 4, 0, PI * 2); ctx.fill();
	}
	function drawSprite(en){ const R = Rig(); return R ? R.draw(en) : false; }

	/* testing: DeepRootKit.force(en, 'rootfall') starts an attack now; DeepRootKit.names lists them */
	function force(en, name){
		if(!en || !isDR(en)) return false;
		const D = en._dr || init(en), m = MOVES.find(x => x.name === name); if(!m) return false;
		D.intro = 0; D.roar = 0; D.openT = 0; D.rec = 0; D.air = false; en.y = D.floor - en.h;
		startMove(D, m);
		return true;
	}

	global.updateDeepRootHorror = update;
	global.deepRootOnEnemyHit = deepRootOnEnemyHit;
	global.drawDeepRootBack = drawBack;
	global.drawDeepRootFront = drawFront;
	global.drawDeepRootProj = drawProj;
	global.drawDeepRootSprite = drawSprite;
	global.DeepRootKit = { update, force, reset, list: all, names: MOVES.map(m => m.name), MOVES, TIER };
})(typeof window !== 'undefined' ? window : globalThis);
