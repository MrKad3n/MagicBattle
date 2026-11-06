/*
 * ANTI-RANGED TACTICS — how close-range creatures fight a mage who keeps them at a distance.
 * -------------------------------------------------------------------------
 * Every close-range regular (lunging, advancing and brawling ground creatures, in every dungeon) knows one tactic.
 * Each one shuts down a kind of spell and is beaten by another, and every one of them loses to a blade up close:
 *
 *   WALL     raises a barrier in front of itself and pushes forward behind it. It eats spells until it breaks.
 *            Beaten by: piercing / over-compressed spells (they go straight through), spells dropping in from above,
 *            area blasts and zones, and melee (blades tear walls down three times as fast).
 *   SHIELD   turns to face you behind a guard: spells hitting its front do a fifth of their damage.
 *            Beaten by: hits from behind or above, area blasts, piercing spells — and a melee heavy breaks the guard.
 *   BURROW   dives underground and tunnels at you (a moving mound shows where), then erupts under you.
 *            Beaten by: area blasts and zones (they hit it underground for 1.5×), stepping off the mound's line,
 *            and punishing it as it surfaces: it is stunned for a moment.
 *   DODGE    sidesteps a spell it sees coming with a quick lunge toward you.
 *            Beaten by: homing spells, area blasts, zones, spells fired close (no time to react), and melee.
 *   LEAP     jumps over the spell in an arc toward you.
 *            Beaten by: anything that hits it in the air (+50% while it is airborne), area blasts, melee on landing.
 *   DEFLECT  bats a spell aside.
 *            Beaten by: strong spells (too much energy to swat), piercing spells, hits from behind, and melee.
 *
 * And all of them press in harder (a little faster) while you are casting at them from range.
 */
(function(root){
	'use strict';
	const TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
	const say = (x, y, text, color) => { if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color }); };
	const burst = (x, y, n, cols, sp) => { if(typeof particles === 'undefined') return; for(let i = 0; i < n; i++){ const a = Math.random() * TAU, v = (sp || 4) * (0.4 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 14 + Math.random() * 14, color: cols[i % cols.length] }); } };
	const cx = (en) => en.x + en.w / 2, cy = (en) => en.y + en.h / 2;

	const TACTIC = {
		// walls
		glacierSentinel: 'wall', rockGolem: 'wall', magmaGolem: 'wall', ironSentinel: 'wall', tombGuardian: 'wall', barkbackBeetle: 'wall',
		// shields
		cinderBeetle: 'shield', crystalScarab: 'shield', glowBeetle: 'shield', slagBrute: 'shield', abyssalGuardian: 'shield',
		// burrowers
		flameSerpent: 'burrow', vineCrawler: 'burrow', darkVineCrawler: 'burrow', desertSerpent: 'burrow', depthSerpent: 'burrow', glacierEel: 'burrow', rootParasite: 'burrow', mudElemental: 'burrow',
		// dodgers
		thornWolf: 'dodge', darkThornWolf: 'dodge', flameSalamander: 'dodge', jungleChameleon: 'dodge', snowboundMimic: 'dodge',
		// leapers
		caveSpider: 'leap', snowBeast: 'leap', magmaImp: 'leap', magmaHarvester: 'leap',
		// deflectors
		ashRevenant: 'deflect', mummyWarrior: 'deflect', frostMantis: 'deflect',
	};
	const INFO = {
		wall: { name: 'Wall', cd: 420, beat: 'Piercing spells, spells from above, area blasts, melee' },
		shield: { name: 'Shield', cd: 330, beat: 'Hits from behind or above, area blasts, piercing spells, a melee heavy' },
		burrow: { name: 'Burrow', cd: 360, beat: 'Area blasts and zones (×1.5 underground), sidestep the mound, punish it surfacing' },
		dodge: { name: 'Dodge', cd: 200, beat: 'Homing spells, area blasts, close-range casts, melee' },
		leap: { name: 'Leap', cd: 260, beat: 'Hit it in the air (+50%), area blasts, melee on landing' },
		deflect: { name: 'Deflect', cd: 170, beat: 'Strong spells, piercing spells, hits from behind, melee' },
	};
	// what each one's barrier / burrow trail looks like
	const LOOK = {
		glacierSentinel: ['#bfe8ff', '#6fb7e6'], rockGolem: ['#a08a6a', '#6a5a44'], magmaGolem: ['#3a2a26', '#ff7a2a'], ironSentinel: ['#9aa4b2', '#5a6270'],
		tombGuardian: ['#d8c08a', '#9a8250'], barkbackBeetle: ['#7a5a36', '#4a3a22'],
		flameSerpent: ['#5a2a14', '#ff6a2a'], vineCrawler: ['#4a5a28', '#2a3a18'], darkVineCrawler: ['#2a2a3a', '#7a4a9a'], desertSerpent: ['#c8a868', '#8a7040'],
		depthSerpent: ['#1a3a5a', '#4a9ac8'], glacierEel: ['#dff2ff', '#8ac8f0'], rootParasite: ['#4a3a22', '#7a9a3a'], mudElemental: ['#5a4028', '#3a2818'],
	};
	const look = (en) => LOOK[en.type] || ['#bcbcbc', '#7a7a7a'];

	const W = () => (typeof MAGIC_WORLD !== 'undefined' ? MAGIC_WORLD : null);
	const S = { walls: [], lastCast: -9999, frame: 0, installed: false };

	function tacticOf(en){
		if(!en || en.dead || !en.typeDef) return null;
		const t = TACTIC[en.necroType || en.type];
		if(!t) return null;
		if(en.isNecroSummon || en.necroFriendly || en._passive || en.isDormant || en._wardenDormant) return null;
		return t;
	}
	function st(en){ return en._ar || (en._ar = { cd: 90 + (Math.random() * 120 | 0), t: 0, kind: tacticOf(en) }); }

	/* the player's spells in flight that will reach this creature soon: { b, t (frames), from } */
	function playerBodies(){
		const w = W(); if(!w || !w.bodies) return [];
		const out = [];
		for(const b of w.bodies){
			if(!b.alive || b.isZone || b.zoneBlob || b.attach || b.anchored || b.reflected === undefined && false) continue;
			if(b.ownerId !== 'player' || b.hostile) continue;
			out.push(b);
		}
		return out;
	}
	function incoming(en, bodies, horizon){
		const ex = cx(en), ey = cy(en), rad = Math.max(en.w, en.h) * 0.6 + 14;
		let best = null;
		for(const b of bodies){
			const vx = b.vx || 0, vy = b.vy || 0, sp2 = vx * vx + vy * vy;
			if(sp2 < 1) continue;
			const rx = ex - b.x, ry = ey - b.y;
			const t = (rx * vx + ry * vy) / sp2;
			if(t < 0 || t > horizon) continue;
			const px = b.x + vx * t, py = b.y + vy * t;
			if(Math.hypot(px - ex, py - ey) > rad) continue;
			if(!best || t < best.t) best = { b, t };
		}
		return best;
	}
	const strong = (b, cap) => { const w = W(); const s = w && w.spellStrength ? w.spellStrength(b) : 0; return s > cap; };
	const pierces = (b) => !!(b && (b.pierce || b.over > 0));
	function blockBody(b){ const w = W(); if(w && w.parryBody) w.parryBody(b, {}); else b.alive = false; }

	/* ---------------- each frame (after the world has moved) ---------------- */
	function tick(){
		if(typeof enemies === 'undefined' || typeof player === 'undefined') return;
		S.frame++;
		const bodies = playerBodies();
		if(bodies.length) S.lastCast = S.frame;
		const casting = S.frame - S.lastCast < 120;
		const P = { x: player.x + player.w / 2, y: player.y + player.h / 2 };
		for(const en of enemies){
			const kind = tacticOf(en); if(!kind){ if(en && en._ar && en._arHidden) unburrow(en, false); continue; }
			const s = st(en); s.kind = kind;
			if(s.cd > 0) s.cd--;
			if(s.inv > 0) s.inv--;
			if(s.air > 0) s.air--;
			if(s.shield > 0){ s.shield--; en.facing = P.x >= cx(en) ? 1 : -1; if(s.shield === 0) say(cx(en), en.y - 14, 'guard down', '#bcd4ff'); }
			if(s.burrow){ tickBurrow(en, s, P); continue; }
			const dist = Math.abs(P.x - cx(en));
			if(dist > 1100) continue;
			const busy = (en.stunTimer || 0) > 0 || (en._kbTimer || 0) > 0 || en._juggleT > 0;
			// pressing in while you shoot from range
			if(casting && !busy && en.onGround !== false && dist > 260 && dist < 900 && !(en.typeDef && en.typeDef.flies)){
				en.x += Math.sign(P.x - cx(en)) * 1.1;
				if(Math.abs(en.vx || 0) > 0.3) en.facing = P.x >= cx(en) ? 1 : -1;
			}
			if(busy || s.cd > 0) continue;
			const horizon = kind === 'dodge' ? 16 : kind === 'leap' ? 24 : kind === 'deflect' ? 9 : 40;
			const inc = incoming(en, bodies, horizon);
			if(!inc){
				// walls and burrows also go up when you are blasting away at range, before a bolt is even close
				if(casting && dist > 300 && (kind === 'wall' || kind === 'burrow' || kind === 'shield') && Math.random() < 0.012) start(en, s, kind, null, P);
				continue;
			}
			start(en, s, kind, inc, P);
		}
		for(let i = S.walls.length - 1; i >= 0; i--) if(!tickWall(S.walls[i], bodies)) S.walls.splice(i, 1);
	}
	function start(en, s, kind, inc, P){
		const toward = Math.sign(P.x - cx(en)) || 1;
		const I = INFO[kind];
		if(kind === 'wall'){
			if(S.walls.some(w => w.owner === en)) return;
			S.walls.push({ owner: en, hp: Math.min(320, Math.max(80, (en.maxHp || 300) * 0.25)), maxHp: 0, life: 260, t: 0, w: 22, h: Math.max(70, en.h * 1.5), hit: new Set(), col: look(en) });
			S.walls[S.walls.length - 1].maxHp = S.walls[S.walls.length - 1].hp;
			en.facing = toward;
			say(cx(en), en.y - 18, '▮ ' + 'Wall', look(en)[0]);
			burst(cx(en) + toward * 30, en.y + en.h, 12, look(en), 4);
		} else if(kind === 'shield'){
			s.shield = 160; en.facing = toward;
			say(cx(en), en.y - 18, '🛡 Guard', '#bcd4ff');
		} else if(kind === 'burrow'){
			if(en.onGround === false && !(en.typeDef && en.typeDef.flies === false)) {}
			s.burrow = { t: 0, max: 150 }; en._arHidden = true; en.stunTimer = Math.max(en.stunTimer || 0, 2);
			say(cx(en), en.y - 10, 'burrows!', look(en)[0]);
			burst(cx(en), en.y + en.h, 16, look(en), 4);
		} else if(kind === 'dodge'){
			en._kbVx = toward * 13; en._kbVy = -7; en._kbTimer = 14; s.inv = 18;
			say(cx(en), en.y - 14, 'dodge', '#d8f0ff');
			s.after = 10;
		} else if(kind === 'leap'){
			en._kbVx = toward * 10.5; en._kbVy = -14; en._kbTimer = 20; s.air = 30;
			say(cx(en), en.y - 14, 'leaps!', '#ffe0a0');
		} else if(kind === 'deflect'){
			const b = inc && inc.b; if(!b) return;
			const front = Math.sign(b.x - cx(en)) === Math.sign(P.x - cx(en));
			if(!front){ s.cd = 40; return; }
			const cap = 30 + (en.maxHp || 300) * 0.06;
			if(pierces(b) || strong(b, cap)){ say(cx(en), en.y - 14, 'too strong!', '#ffb0a0'); s.cd = 90; return; }
			en.facing = toward;
			blockBody(b);
			en.attackAnimTimer = Math.max(en.attackAnimTimer || 0, 18);
			say(cx(en), en.y - 14, 'DEFLECTED', '#e8e8ff');
			burst(b.x, b.y, 10, ['#ffffff', '#d8d8ff'], 5);
		}
		s.cd = I.cd;
	}

	/* ---------------- walls ---------------- */
	function wallRect(w){
		const en = w.owner, f = en.facing || 1;
		return { x: cx(en) + f * (en.w / 2 + 16) - w.w / 2, y: en.y + en.h - w.h, w: w.w, h: w.h };
	}
	function tickWall(w, bodies){
		const en = w.owner;
		if(!en || en.dead || (typeof enemies !== 'undefined' && enemies.indexOf(en) < 0)){ shatter(w, false); return false; }      // its owner is gone
		w.t++; if(w.t > w.life){ shatter(w, false); return false; }
		const r = wallRect(w);
		// spells meet it: piercing ones go through, ones dropping from above clear it, the rest break on it
		for(const b of bodies){
			if(!b.alive || w.hit.has(b)) continue;
			if(b.x < r.x - 6 || b.x > r.x + r.w + 6 || b.y < r.y || b.y > r.y + r.h) continue;
			w.hit.add(b);
			if(pierces(b)){ say(b.x, r.y - 6, 'PIERCED', '#ffe08a'); continue; }
			if((b.vy || 0) > Math.abs(b.vx || 0) * 1.1 && b.y < r.y + 18){ continue; }      // over the top
			const wd = W(); const s = wd && wd.spellStrength ? wd.spellStrength(b) : 20;
			w.hp -= s; w.flash = 6;
			blockBody(b);
			if(w.hp <= 0){ shatter(w, true); return false; }
		}
		// melee tears it down fast
		const M = root.MeleeMode;
		if(M && M.atk && M.phase === 'active' && M.attackRect){
			let box = null; try { box = M.attackRect(M.atk.def); } catch(e){}
			if(box && !w.hit.has(M.atk.id) && box.x < r.x + r.w && box.x + box.w > r.x && box.y < r.y + r.h && box.y + box.h > r.y){
				w.hit.add(M.atk.id);
				w.hp -= (M.atk.def.damage || 40) * (M.weightBreak ? M.weightBreak() : 2); w.flash = 8;      // heavy weapons tear walls down, light ones barely scratch them
				if(typeof spawnImpact === 'function') spawnImpact(r.x + r.w / 2, (box.y + box.h / 2), w.col[0]);
				if(w.hp <= 0){ shatter(w, true); return false; }
			}
		}
		return true;
	}
	function shatter(w, broken){
		const en = w.owner, r = wallRect(w);
		burst(r.x + r.w / 2, r.y + r.h / 2, broken ? 26 : 12, w.col, broken ? 6 : 3);
		if(broken && en && !en.dead){
			say(r.x + r.w / 2, r.y - 10, 'WALL BROKEN', '#ffd27a');
			en.stunTimer = Math.max(en.stunTimer || 0, 45);
			if(typeof shakeScreen === 'function') shakeScreen(4, 8);
		}
	}

	/* ---------------- burrowing ---------------- */
	function tickBurrow(en, s, P){
		const B = s.burrow; B.t++;
		en.stunTimer = Math.max(en.stunTimer || 0, 2);      // its own attacks wait while it tunnels
		en.attackAnimTimer = 0;
		const dx = P.x - cx(en), sp = Math.max(3.2, ((en.typeDef && en.typeDef.moveSpeed) || 2) * 1.7);
		if(Math.abs(dx) > 8) en.x += Math.sign(dx) * Math.min(sp, Math.abs(dx));
		if(S.frame % 4 === 0) burst(cx(en), en.y + en.h, 3, look(en), 2);
		if(B.t >= B.max || Math.abs(dx) < 34) unburrow(en, true);
	}
	function unburrow(en, erupt){
		const s = en._ar; if(s) s.burrow = null;
		en._arHidden = false;
		if(!erupt) return;
		burst(cx(en), en.y + en.h, 26, look(en), 6);
		if(typeof shakeScreen === 'function') shakeScreen(5, 8);
		const P = { x: player.x + player.w / 2 };
		if(Math.abs(P.x - cx(en)) < 64 && Math.abs((player.y + player.h) - (en.y + en.h)) < 80 && typeof damagePlayer === 'function'){
			const dmg = Math.round((14 + (en.maxHp || 300) * 0.015) * ((typeof DIFF_DMG_MULT === 'number') ? DIFF_DMG_MULT : 1));
			if(!(player.iFrames > 0)){ damagePlayer(dmg, []); player._knockbackVx = Math.sign(P.x - cx(en)) * 4; player._knockbackVy = -9; player._knockbackTimer = 14; player.onGround = false; }
		}
		say(cx(en), en.y - 16, 'erupts!', look(en)[0]);
		en.stunTimer = Math.max(en.stunTimer || 0, 36);      // a moment to punish it
	}

	/* ---------------- what spells do to these creatures ---------------- */
	function filterDamage(en, dmg, info){
		const s = en && en._ar; if(!s || !s.kind) return dmg;
		const w = W(), b = w && w.hitSrc;
		const projectile = info && !info.area && !info.dot && info.vx != null;
		const area = info && (info.area || info.dot || info.vx == null);
		if(s.burrow){
			if(area) return dmg * 1.5;
			if((s._missNote || 0) < S.frame){ s._missNote = S.frame + 30; say(cx(en), en.y - 8, 'underground', '#c8b890'); }
			return 0;
		}
		if(s.inv > 0 && projectile && !(b && b.follow)){ if((s._missNote || 0) < S.frame){ s._missNote = S.frame + 20; say(cx(en), en.y - 8, 'dodged', '#d8f0ff'); } return 0; }
		if(s.air > 0 && projectile){ return dmg * 1.5; }
		if(s.shield > 0 && projectile && !pierces(b)){
			const vx = info.vx || 0, vy = info.vy || 0;
			const fromFront = Math.sign(vx) === -(en.facing || 1);
			const fromAbove = vy > Math.abs(vx) * 1.1;
			if(fromFront && !fromAbove){
				if((s._missNote || 0) < S.frame){ s._missNote = S.frame + 20; say(cx(en), en.y - 8, 'guarded', '#bcd4ff'); }
				return dmg * 0.2;
			}
		}
		return dmg;
	}
	/* melee: a heavy breaks a shield; anything stops a burrow from being a hiding place once it surfaces */
	function hookMelee(){
		const M = root.MeleeMode; if(!M || M._arHooked) return;
		M._arHooked = true;
		M.damageListeners.push(function(ev){
			const en = ev.target, s = en && en._ar; if(!s || ev.source !== player) return;
			const heavy = ev.attackType === 'heavy' || ev.attackType === 'downward' || ev.poiseDamage >= 4;
			if(s.shield > 0){
				// by weight: a hammer / greatsword breaks a guard with any blow, a sword or other mid weapon with a heavy,
				// the lightest weapons only wear it down (three heavies) and are mostly turned aside from the front
				const wb = M.weightBreak ? M.weightBreak() : 2;
				const front = Math.sign(en.facing || 1) === -Math.sign(cx(en) - (player.x + player.w / 2));
				let breaks = wb >= 5 || (heavy && wb >= 2);
				if(!breaks && heavy){ s._crack = (s._crack || 0) + (wb >= 1.4 ? 1.5 : 1); if(s._crack >= 3){ breaks = true; } else say(cx(en), en.y - 24, 'cracked', '#bcd4ff'); }
				if(breaks){ s.shield = 0; s._crack = 0; en.stunTimer = Math.max(en.stunTimer || 0, 50); say(cx(en), en.y - 24, 'GUARD BROKEN', '#ffd27a'); ev.amount *= 1 + 0.15 * wb; }
				else if(front) ev.amount *= wb >= 1.4 ? 0.5 : 0.3;
			}
			if(s.burrow){ ev.amount = 0; }
		});
	}

	/* ---------------- drawing ---------------- */
	function drawFor(en){
		const s = en._ar; if(!s || typeof ctx === 'undefined' || typeof camera === 'undefined') return;
		const x = cx(en) - camera.x, base = en.y + en.h - camera.y;
		ctx.save();
		if(s.burrow){
			// the mound: a bulge of earth / snow / ash moving along the ground, cracks ahead of it
			const c = look(en), wob = Math.sin(S.frame * 0.5) * 2;
			ctx.fillStyle = c[0]; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
			ctx.beginPath(); ctx.ellipse(x, base, en.w * 0.55 + 6, 10 + wob, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
			ctx.fillStyle = c[1];
			for(let i = 0; i < 4; i++){ const ox = (i - 1.5) * 9 + Math.sin(S.frame * 0.3 + i) * 2; ctx.fillRect(x + ox - 2, base - 6 - (i % 2) * 4, 4, 4); }
		}
		if(s.shield > 0){
			const f = en.facing || 1, r = Math.max(en.w, en.h) * 0.65 + 8, y = en.y + en.h * 0.5 - camera.y;
			ctx.globalCompositeOperation = 'lighter';
			ctx.strokeStyle = 'rgba(150,200,255,0.35)'; ctx.lineWidth = 9;
			ctx.beginPath(); ctx.arc(x, y, r, f > 0 ? -1 : Math.PI - 1, f > 0 ? 1 : Math.PI + 1); ctx.stroke();
			ctx.strokeStyle = 'rgba(220,240,255,0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
		}
		if(s.air > 0){
			ctx.globalCompositeOperation = 'source-over';
			ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe0a0'; ctx.fillText('AIRBORNE +50%', x, en.y - camera.y - 8);
		}
		ctx.restore();
	}
	function drawWalls(){
		if(typeof ctx === 'undefined' || typeof camera === 'undefined') return;
		for(const w of S.walls){
			const r = wallRect(w), x = r.x - camera.x, y = r.y - camera.y, k = clamp(w.hp / w.maxHp, 0, 1);
			const grow = Math.min(1, w.t / 10), h = r.h * grow, top = y + r.h - h;
			ctx.save();
			const g = ctx.createLinearGradient(x, 0, x + r.w, 0); g.addColorStop(0, w.col[1]); g.addColorStop(0.5, w.col[0]); g.addColorStop(1, w.col[1]);
			ctx.fillStyle = g; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2;
			ctx.beginPath(); ctx.moveTo(x, top + 6); ctx.lineTo(x + r.w * 0.5, top); ctx.lineTo(x + r.w, top + 6); ctx.lineTo(x + r.w, top + h); ctx.lineTo(x, top + h); ctx.closePath(); ctx.fill(); ctx.stroke();
			// cracks as it weakens
			ctx.strokeStyle = 'rgba(0,0,0,' + (0.6 * (1 - k)) + ')'; ctx.lineWidth = 1.5;
			for(let i = 0; i < 3; i++){ const yy = top + h * (0.25 + i * 0.25); ctx.beginPath(); ctx.moveTo(x + 3, yy); ctx.lineTo(x + r.w * 0.5, yy + 6); ctx.lineTo(x + r.w - 3, yy - 3); ctx.stroke(); }
			if(w.flash > 0){ w.flash--; ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x, top, r.w, h); }
			// health bar
			ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 4, top - 9, r.w + 8, 4); ctx.fillStyle = w.col[0]; ctx.fillRect(x - 4, top - 9, (r.w + 8) * k, 4);
			ctx.restore();
		}
	}

	/* ---------------- install ---------------- */
	function install(){
		if(S.installed) return;
		if(typeof window.update !== 'function' || typeof window.drawEnemy !== 'function') return;
		S.installed = true;
		const up0 = window.update;
		const wu = function(){ up0.apply(this, arguments); try { tick(); } catch(e){ console.error(e); } };
		window.update = wu; try { update = wu; } catch(e){}
		const d0 = window.drawEnemy;
		const wd = function(en){
			if(en && en._arHidden){ try { drawFor(en); } catch(e){} return; }      // underground: only its mound shows
			const r = d0.apply(this, arguments);
			if(en && en._ar){ try { drawFor(en); } catch(e){} }
			return r;
		};
		wd._elite = d0._elite; wd._sfHz = d0._sfHz;
		window.drawEnemy = wd; try { drawEnemy = wd; } catch(e){}
		// walls draw once a frame, behind the HUD
		const M = root.MeleeMode;
		if(M && M.paintHud){ const h0 = M.paintHud; M.paintHud = function(c){ try { drawWalls(); } catch(e){} return h0.apply(this, arguments); }; }
		if(typeof MAGIC_HOST !== 'undefined' && MAGIC_HOST.damageEnemy && !MAGIC_HOST.damageEnemy._ar){
			const de0 = MAGIC_HOST.damageEnemy;
			const de = function(en, dmg, info){ const d = filterDamage(en, dmg, info); if(!(d > 0)) return; return de0.call(this, en, d, info); };
			de._ar = true; MAGIC_HOST.damageEnemy = de;
		}
		hookMelee();
	}
	if(document.readyState === 'complete') setTimeout(install, 0); else addEventListener('load', () => setTimeout(install, 0));

	root.AntiRanged = { TACTIC, INFO, tacticOf, install, _S: S };
})(window);
