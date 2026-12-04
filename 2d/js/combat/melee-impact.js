/*
 * MELEE IMPACT — makes the reworked weapons (sword, greatsword, war hammer) hit like they mean it.
 * Loaded after melee-combat.js, melee-duel.js and melee-flow.js.
 * -------------------------------------------------------------------------
 *   DAMAGE       purely what the weapon's move says (and Flow, Strength, gear, the payoffs below): no share-of-health rules.
 *                A ceiling stops any one blow being worth too much of what it hits (see MM.deal below).
 *   ROLES        light: flinches and interrupts anything up to medium size · ender: sends small/medium foes flying, staggers
 *                big ones, cracks a boss's Break gauge · heavy: the same, harder · trip: knocks small/medium foes DOWN
 *                (+30% to everything while they are down) · launch: lifts them into an air combo · plunge: a shockwave
 *                where you land · dash: drives through them.
 *   PAYOFFS      COMBO   the ender crits (×1.4) when the two hits before it connected
 *                BREAKER a heavy straight out of a light that hit: ×1.25, and it always lifts what it can
 *                GROUNDED anything on a tripped foe: ×1.3
 *                SPIKE   a plunge on a launched foe: ×1.5
 *                WALL SPLAT / BOWLED  a foe you send flying hurts itself on walls and knocks over who it hits
 *   FEEL         hitstop and screen shake by role, enemies squash and tilt with every blow, downed foes lie flat with stars.
 *   LANDING      an attack turns you toward the nearest foe in reach and steers its cut to its height; the swing glides
 *                into range from farther away.
 *   ARMOUR       how well a weapon breaks walls and shields goes by its weight: hammer / greatsword far better than a
 *                sword, daggers and whips barely at all (MeleeMode.weightBreak()).
 */
(function(){
	'use strict';
	const MM = window.MeleeMode;
	if(!MM || !MM.M || !MM.duel) return;
	const emit = MM.emit, TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
	const cx = (en) => en.x + en.w / 2, cy = (en) => en.y + en.h / 2;
	const say = (x, y, text, color) => { if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color }); };
	const shake = (i, d) => { if(typeof shakeScreen === 'function') shakeScreen(i, d); };
	const spark = (x, y, n, cols, sp) => { if(typeof particles === 'undefined') return; for(let i = 0; i < n; i++){ const a = Math.random() * TAU, v = (sp || 5) * (0.4 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 12 + Math.random() * 14, color: cols[i % cols.length] }); } };
	MM.M.assistRange = Math.max(MM.M.assistRange || 0, 210);

	const I = { comboCrit: 1.4, breaker: 1.25, grounded: 1.3, spike: 1.5, downT: 55, splat: 0.35, bowl: 0.35 };
	MM.impactCfg = I;

	/* ---------- INPUT HELP: W / S / dash attacks that are easy to do and easy to see ---------- */
	const IN = { upAge: 99, downAge: 99, grace: 12 };
	MM.M.dashStrikeWindow = 22;      // a dash attack: any swing in the 22 frames after a dash (was 10)
	const keyUp = () => !!(typeof keys !== 'undefined' && (keys['w'] || keys['arrowup'])), keyDown = () => !!(typeof keys !== 'undefined' && (keys['s'] || keys['arrowdown']));
	/* W or S counts if it was held at any point in the last 12 frames; if both were, the more recent one wins */
	MM.dirNow = function(){
		const u = keyUp() ? 0 : IN.upAge, d = keyDown() ? 0 : IN.downAge;
		const up = u <= IN.grace, down = d <= IN.grace;
		if(up && down) return u <= d ? { up: true, down: false } : { up: false, down: true };
		return { up, down };
	};
	const jump0 = MM.tryJump;
	MM.tryJump = function(){ const was = player.onGround || this.coyote > 0; const r = jump0.apply(this, arguments); if(was) this._lastJumpF = this.frame; return r; };
	const cueLabel = (kind) => {
		const w = MM.weapon && MM.weapon(); if(!w || !w.moves) return null;
		const air = !player.onGround && MM.coyote <= 0 && !(kind === 'up' && MM.frame - (MM._lastJumpF || -99) <= 12);
		const m = kind === 'up' ? (air ? w.moves.up : w.moves.launcher) : kind === 'down' ? (air ? w.moves.down : w.moves.heavy) : kind === 'dash' ? w.moves.dash : null;
		return m ? m.name : null;
	};
	const ROLE_COL = { trip: '#c8f08a', launch: '#9fe6ff', plunge: '#ffb36b', dash: '#bfe8ff', heavy: '#ffd27a', ender: '#ffe066', air: '#e0e8ff' };
	MM.on('attackStart', function(p){
		const d = p && p.attack; if(!d || !d.role || d.role === 'light') return;
		const nm = d.name || d.id; if(/^special/.test(d.id || '')) return;
		say(player.x + player.w / 2, player.y - 34, nm, ROLE_COL[d.role] || '#ffffff');
	});

	/* ---------- MOVES THAT LOOK LIKE WHAT THEY ARE: the arm's motion follows the move's job, not just the weapon ---------- */
	const spec0 = MM.swingSpec;
	MM.swingSpec = function(style, d){
		const r = d && d.role;
		const big = style === 'greatsword' || style === 'hammer', pole = style === 'spear' || style === 'staff' || style === 'glaive';
		if(r === 'dash' && style !== 'whip' && style !== 'chain'){
			// a lunge: the weapon leads, the arm is thrown out straight in front of you
			if(big || style === 'gauntlets') return { kind: 'punch', wind: 0.95, follow: 0.02, ease: 'heavy', ext: 14 };
			return { kind: 'thrust', wind: 0.5, follow: 0.02, ease: 'snap', ext: style === 'spear' ? 24 : 17 };
		}
		if(r === 'trip' && style !== 'whip' && style !== 'chain') return { kind: 'slash', wind: 0.95, follow: 0.7, ease: big ? 'heavy' : 'snap', ext: pole ? 6 : 0 };      // a low, flat cut along the ground
		if(r === 'launch') return { kind: 'rise', wind: big ? 1.25 : 0.85, follow: big ? 2.1 : 1.6, ease: big ? 'heavy' : 'snap', ext: style === 'spear' ? 10 : 2 };      // from low to high
		if(r === 'plunge'){
			if(big || style === 'sword' || style === 'scythe' || style === 'glaive' || style === 'chain' || style === 'whip') return { kind: 'drop', high: -2.8, low: 0.2, ease: 'heavy', ext: 0 };      // brought down overhead
			return { kind: 'thrust', wind: 0.25, follow: 0.02, ease: 'snap', ext: 14 };      // pointed straight down
		}
		return spec0.call(this, style, d);
	};

	/* ---------- who is a regular creature, and how big ---------- */
	const size = (en) => { const p = MM.poiseOf(en); return p >= 12 ? 'boss' : p >= 9 ? 'big' : p >= 6 ? 'medium' : 'small'; };
	function regular(en){
		if(!en || en._pvpProxy || en._meleeDummy) return false;
		if(!en.type || typeof ENEMY_TYPES === 'undefined' || !ENEMY_TYPES[en.necroType || en.type]) return false;      // training dummies and props: flat damage
		if(en.isMiniBoss || en._mb || en.isBoss || (en.bossPhase && en.w > 90)) return false;      // (every creature carries a bossPhase field)
		const t = typeof ENEMY_TYPES !== 'undefined' ? ENEMY_TYPES[en.type] : null;
		if(t && (t.isBoss || t.isMiniBoss)) return false;
		if(baseHp(en, true) >= 5000) return false;      // anything with a boss-sized pool (Elder Treant, mummies, djinns …) takes flat damage
		if(window.MiniBossKit && MiniBossKit.TYPES && MiniBossKit.TYPES[en.type]) return false;
		return MM.poiseOf(en) < 12;
	}
	function baseHp(en, raw){
		const t = typeof ENEMY_TYPES !== 'undefined' ? ENEMY_TYPES[en.necroType || en.type] : null;
		const hp = (t && t.hp) || en.maxHp || en.hp || 100;
		return raw ? hp : Math.min(hp, 2500);      // the health share never counts more than 2500, so no blow can be worth a boss's health
	}
	const reworked = () => { const d = MM.atk && MM.atk.def; return !!(d && d.role); };

	/* ---------- the weight of what you hold: walls and shields ---------- */
	MM.weightBreak = function(){
		const w = this.armed && this.trait ? (this.trait().weight || 2) : 2;
		// lightest (daggers, whip) ×1 · gauntlets ×1.4 · sword / spear / chain / staff ×2 · scythe / glaive ×2.6 · greatsword / hammer ×5
		return w >= 4 ? 5 : w >= 2.5 ? 2.6 : w >= 2 ? 2 : w >= 1.5 ? 1.4 : 1;
	};

	/* ---------- combo bookkeeping ---------- */
	const S = { str: { g1: false, g2: false }, lastLightHit: -999, plunge: null, plungeAt: 0, frame: 0 };
	MM.on('attackStart', function(p){
		const d = p && p.attack; if(!d) return;
		const k = d._key || d.id;
		if(k === 'g1') S.str = { g1: false, g2: false };
		else if(k !== 'g2' && k !== 'g3') S.str = { g1: false, g2: false };
		if(d.role === 'plunge'){ S.plunge = d; S.plungeAt = MM.frame; MM._plungeCd = 54; } else if(!d.aerial) S.plunge = null;
		if(d.role === 'heavy' && MM.frame - S.lastLightHit <= 26) d._breaker = true;
	});

	/* ---------- damage: kill speed and payoffs (runs first, so every later multiplier stacks on top) ---------- */
	MM.damageListeners.unshift(function(ev){
		if(ev.source !== player || !ev.target || ev.attackType === 'parry' || ev.art) return;
		const en = ev.target;
		if(ev.flow) return;
		const def = MM.atk && MM.atk.def; if(!def || !def.role) return;
		let m = 1;
		const tags = [];
		if(def.ender && S.str.g1 && S.str.g2){ m *= I.comboCrit; ev.crit = true; ev._combo = true; tags.push(['COMBO', '#ffe066']); }
		if(def._breaker){ m *= I.breaker; ev._breaker = true; tags.push(['BREAKER', '#ffb36b']); }
		if(en._downT > 0){ m *= I.grounded; tags.push(['GROUNDED', '#c8f08a']); }
		if(def.role === 'plunge' && en._juggleT > 0){ m *= I.spike; tags.push(['SPIKE', '#9fe6ff']); }
		ev.amount *= m;
		ev._role = def.role;
		for(let i = 0; i < tags.length; i++) say(cx(en), en.y - 30 - i * 13, tags[i][0], tags[i][1]);
	});

	/* ---------- the ceiling: no single blow is worth more than a slice of what it hits ---------- */
	const deal0 = MM.deal;
	MM.deal = function(en, amount, ev){
		if(en && ev && !ev.bleed && ev.name !== 'Execution' && amount > 0 && !en._meleeDummy && !en.isSandboxDummy){
			const mx = en.maxHp || en.hp || 1;
			const cap = regular(en) ? mx * 0.6 : mx * 0.08;      // a regular creature at most 60% of its health in one blow; a boss, 8%
			if(amount > cap) amount = Math.max(1, cap);
			if(amount > 6000) amount = 6000;
		}
		return deal0.call(this, en, amount, ev);
	};

	/* ---------- reactions: big and readable ---------- */
	function knock(en, vx, vy, t){ en._kbVx = vx; en._kbVy = vy; en._kbTimer = Math.max(en._kbTimer || 0, t); }
	function interrupt(en){ en._swing = 0; en.attackAnimTimer = 0; en.charging = false; if(en.castTimer) en.castTimer = 0; }
	function fly(en, dir, vx, vy, t, dmg){
		knock(en, dir * vx, vy, t);
		en._flyT = t + 4; en._flyDir = dir; en._flyDmg = dmg; en._flyHit = new Set([en]); en._flyLastX = en.x;
	}
	MM.on('attackHit', function(p){
		const en = p.target, ev = p.event || {}, def = MM.atk && MM.atk.def;
		if(!en || !def || !def.role || en._pvpProxy) return;
		const k = def._key || def.id;
		if(k === 'g1') S.str.g1 = true;
		if(k === 'g2' && S.str.g1) S.str.g2 = true;
		if(def.role === 'light' || def.role === 'air') S.lastLightHit = MM.frame;
		const sz = size(en), boss = sz === 'boss', big = sz === 'big';
		const dir = Math.sign(cx(en) - (player.x + player.w / 2)) || (player.facing || 1);
		const amt = ev.amount || 0, juggled = en._juggleT > 0 && !player.onGround;
		let stop = def.hitstop || 3, sh = 0;
		switch(def.role){
			case 'light': case 'air':
				if(!boss && !big){ interrupt(en); en.stunTimer = Math.max(en.stunTimer || 0, def.stun || 16); if(!juggled) knock(en, dir * (sz === 'small' ? 4.5 : 3), -1.2, 10); }
				else if(big){ en.stunTimer = Math.max(en.stunTimer || 0, 6); }
				sh = 2;
				break;
			case 'ender': case 'heavy': case 'dash': {
				const hv = def.role === 'heavy', dash = def.role === 'dash';
				if(!boss && !big){
					interrupt(en);
					const sp = (hv ? 16 : dash ? 12 : 14) * (sz === 'medium' ? 0.8 : 1);
					const up = ev._breaker && def.knockback && def.knockback.y < -7 ? -9 : (hv ? -5.5 : -4.5);      // a low, fast arc that carries into whatever is behind it
					fly(en, dir, sp, up, hv ? 24 : 21, amt);
					en.stunTimer = Math.max(en.stunTimer || 0, hv ? 60 : 48);
					if(ev._breaker && def.knockback && def.knockback.y < -7){ emit('enemyLaunch', { target: en, event: ev }); }
				} else if(big){
					interrupt(en);
					knock(en, dir * (hv ? 7 : 5), -2, 14);
					en.stunTimer = Math.max(en.stunTimer || 0, hv ? 55 : 42);
					say(cx(en), en.y - 18, 'STAGGERED', '#ffd0a8');
				} else {
					MM.addBreak(en, { poiseDamage: (def.poiseDamage || 6) * (hv ? 1.6 : 1.2), attackType: 'heavy' }, MM.poiseOf(en));
				}
				sh = hv ? 10 : dash ? 6 : 7; stop += ev._combo ? 3 : 0;
				break;
			}
			case 'trip':
				if(!boss && !big){
					interrupt(en);
					knock(en, dir * 3, -4.5, 12);
					en._downT = I.downT; en.stunTimer = Math.max(en.stunTimer || 0, I.downT);
					say(cx(en), en.y - 18, 'DOWN', '#c8f08a');
				} else if(big){ en.stunTimer = Math.max(en.stunTimer || 0, 24); interrupt(en); }
				sh = 4;
				break;
			case 'launch':
				// the heavy weapons lift medium foes too (the motor lifts only the small ones)
				if(sz === 'medium' && (MM.trait().weight || 2) >= 4){ interrupt(en); knock(en, dir * 2, -15, 16); en.stunTimer = Math.max(en.stunTimer || 0, 40); emit('enemyLaunch', { target: en, event: ev }); }
				else if(big){ en.stunTimer = Math.max(en.stunTimer || 0, 20); interrupt(en); }
				sh = 4;
				break;
			case 'plunge':
				if(!boss && !big && !en._slamming){ interrupt(en); knock(en, dir * 4, -3, 10); en._downT = Math.max(en._downT || 0, 40); en.stunTimer = Math.max(en.stunTimer || 0, 40); }
				sh = 8;
				break;
		}
		if(ev.crit) sh += 3;
		MM.hitstop = Math.max(MM.hitstop, stop);
		en._meleeFreeze = Math.max(en._meleeFreeze || 0, stop);
		if(sh) shake(sh, Math.round(4 + sh * 1.2));
		// the squash / tilt the sprite takes
		en._hitT = 10; en._hitDir = dir; en._hitPow = def.role === 'light' || def.role === 'air' ? 0.6 : 1;
		en.flash = Math.max(en.flash || 0, ev.crit ? 12 : 8);
		hitFx(en, def, ev, dir);
	});

	/* ---------- shockwaves (ender / heavy / plunge moves with `wave`) ---------- */
	function wave(def, x, y, hitSet){
		const W = def.wave; if(!W) return;
		fx.push({ kind: 'wave', x, y, R: W.r, t: 0, life: 20, side: W.side, dir: player.facing || 1 });
		shake(Math.min(14, 5 + W.r / 25), 14);
		spark(x, y - 4, 22, ['#ffe0a0', '#ffffff', '#b88a4a', '#7a5a3a'], 7);
		const list = MM.targets(), hit = hitSet || new Set(), f = player.facing || 1;
		for(const en of list){
			if(!en || en.dead || en._pvpProxy || hit.has(en) || en._arHidden) continue;
			const dx = cx(en) - x;
			if(W.side === 'front' && dx * f < -20) continue;
			if(Math.abs(dx) > W.r + en.w * 0.5) continue;
			if(Math.abs((en.y + en.h) - y) > 70 && !en.onGround) continue;      // it rolls along the ground
			hit.add(en);
			const fall = 1 - 0.45 * clamp(Math.abs(dx) / W.r, 0, 1);
			strike(en, def.damage * W.mul * fall, { poiseDamage: (def.poiseDamage || 6), name: def.name + ' (shockwave)' });
			const sz = size(en), dir = Math.sign(dx) || f;
			if(sz === 'small' || sz === 'medium'){ interrupt(en); knock(en, dir * 6, -7, 16); en.stunTimer = Math.max(en.stunTimer || 0, 45); }
			else if(sz === 'big'){ interrupt(en); en.stunTimer = Math.max(en.stunTimer || 0, 30); }
			else MM.addBreak(en, { poiseDamage: 8, attackType: 'heavy' }, MM.poiseOf(en));
			en._hitT = 10; en._hitDir = dir; en._hitPow = 0.8;
		}
	}
	/* a blow that is not the swing itself, through the same pipeline */
	function strike(en, amount, o){
		const dir = Math.sign(cx(en) - (player.x + player.w / 2)) || (player.facing || 1);
		const ev = { source: player, target: en, amount, direction: dir, knockback: { x: 6, y: -4, duration: 12 }, hitstun: 14,
			attackType: 'heavy', attackId: 'impact', weaponId: MM.weapon ? (MM.weapon() || {}).id : 'sword', poiseDamage: o.poiseDamage || 4,
			tags: ['physical', 'melee', 'impact'], name: o.name || 'Impact' };
		if(o.flow) ev.flow = true;
		for(let i = 0; i < MM.damageListeners.length; i++){ try { MM.damageListeners[i](ev); } catch(err){ console.error(err); } }
		MM.applyReaction(en, ev, Math.max(0, ev.amount));
		en.flash = Math.max(en.flash || 0, 10);
		say(cx(en), en.y - 12, Math.round(ev.amount) + '', o.color || '#ffd27a');
		return ev;
	}
	MM.on('attackSwing', function(){
		const d = MM.atk && MM.atk.def;
		if(d && d.wave && !d.aerial && !d._waved){ d._waved = true; S.pending = { def: d, hit: MM.atk.hit, wait: 4 }; }      // after this frame's blade check, so the blow itself lands first
	});
	MM.on('land', function(){
		if(MM._plungeCd > 0) MM._plungeCd = Math.max(MM._plungeCd, 24);      // and a beat after you land from one
		const d = S.plunge;
		if(d && d.wave && MM.frame - S.plungeAt < 150 && !d._waved){ d._waved = true; S.pending = { def: d, hit: (MM.atk && MM.atk.def === d) ? MM.atk.hit : new Set(), land: true, wait: 1 }; }
		S.plunge = null;
	});

	/* ---------- landing the hit: face the nearest foe in reach, cut at its height ---------- */
	const begin0 = MM.beginAttack;
	MM.beginAttack = function(kind, opts){
		// the downward smash has a short cooldown, so it cannot be spammed
		if((kind === 'down' || kind === 'heavyHold') && !player.onGround && this.coyote <= 0 && (this._plungeCd || 0) > 0){
			if(!this._plungeNoteAt || this.frame - this._plungeNoteAt > 40){ this._plungeNoteAt = this.frame; say(player.x + player.w / 2, player.y - 30, 'Smash ready in ' + (this._plungeCd / 60).toFixed(1) + 's', '#ffb36b'); }
			this.buffer = 0;
			return;
		}
		const prev = this.atk;
		begin0.call(this, kind, opts);
		const atk = this.atk;
		if(!atk || atk === prev || atk._impact) return;
		atk._impact = true;
		const def = atk.def;
		if(!def.authored || !def.hitbox) return;
		const px = player.x + player.w / 2, py = player.y + player.h * 0.45;
		const reach = Math.abs(def.hitbox.ox || 0) + (def.hitbox.w || 50) * 0.5;
		const R = reach + 110;
		const list = this.targets();
		let best = null, bs = Infinity;
		const want = player.facing || 1;
		for(let i = 0; i < list.length; i++){
			const en = list[i]; if(!en || en.dead || en.hp <= 0 || en._arHidden || en.necroFriendly) continue;
			const dx = cx(en) - px, dy = cy(en) - py;
			if(Math.abs(dx) > R + en.w * 0.5 || Math.abs(dy) > 130 + en.h * 0.5) continue;
			const behind = dx * want < 0;
			if(behind && Math.abs(dx) > reach * 0.9 + en.w * 0.5) continue;      // turn around only for one right behind you
			const sc = Math.abs(dx) + Math.abs(dy) * 1.5 + (behind ? 60 : 0);
			if(sc < bs){ bs = sc; best = en; }
		}
		if(best){
			const dx = cx(best) - px;
			if(Math.abs(dx) > 6) player.facing = dx > 0 ? 1 : -1;
			def.canTurn = false;      // locked on: the cursor does not swing you away from it during the windup
			if(def.role === 'light' || def.role === 'ender' || def.role === 'air' || def.role === 'heavy' || def.role === 'dash'){
				atk.lockY = clamp((cy(best) - py) / Math.max(30, reach), -0.5, 0.5);
			}
			atk.assist = this.assistSpeed(def, { x: player.facing, y: 0 });
		}
		const f = player.facing || 1, L = Math.hypot(def.hitbox.ox || 0, def.hitbox.oy || 0);
		atk.aim = L > 8 ? { x: (def.hitbox.ox || 0) * f / L, y: (def.hitbox.oy || 0) / L + (atk.lockY || 0) } : { x: f, y: atk.lockY || 0 };
	};

	function wallAhead(en){
		const px = (en._flyDir > 0 ? en.x + en.w + 6 : en.x - 6), py = cy(en);
		try { if(typeof isSolid === 'function' && typeof TILE !== 'undefined' && isSolid(Math.floor(px / TILE), Math.floor(py / TILE))) return true; } catch(e){}
		try { if(typeof projectilePointBlocked === 'function' && projectilePointBlocked(px, py)) return true; } catch(e){}
		try { if(typeof WORLD_W !== 'undefined' && (px <= 4 || px >= WORLD_W - 4)) return true; } catch(e){}
		return false;
	}
	/* ---------- each frame: flying foes, downed foes, the squash ---------- */
	/* what each kind of move leaves in the air while it happens */
	const TRAIL = [];
	function moveTrails(){
		const a = MM.atk, d = a && a.def; if(!d || !d.role || !player) return;
		const ph = MM.phase, f = player.facing || 1, px = player.x + player.w / 2, feet = player.y + player.h;
		const col = (MM.weapon() || {}).fxColor || '#ffffff';
		if(d.role === 'dash' && (ph === 'startup' || ph === 'active')){
			TRAIL.push({ kind: 'ghost', x: player.x, y: player.y, w: player.w, h: player.h, f, t: 0, life: 12, col });
			for(let i = 0; i < 3; i++) TRAIL.push({ kind: 'speed', x: px - f * (14 + Math.random() * 20), y: player.y + 8 + Math.random() * (player.h - 14), len: 34 + Math.random() * 46, f, t: 0, life: 9, col });
		} else if(d.role === 'trip' && ph === 'active' && a.t === d.startup + 1){
			TRAIL.push({ kind: 'dust', x: px + f * 20, y: feet - 2, f, t: 0, life: 18 });
			spark(px + f * 30, feet - 4, 10, ['#d8c8a0', '#a8946a', '#ffffff'], 4);
		} else if(d.role === 'launch' && ph === 'active' && a.t === d.startup + 1){
			TRAIL.push({ kind: 'rise', x: px + f * 24, y: player.y + player.h * 0.7, f, t: 0, life: 16, col });
		} else if(d.role === 'plunge' && ph === 'active'){
			for(let i = 0; i < 2; i++) TRAIL.push({ kind: 'fall', x: px + (Math.random() - 0.5) * 30, y: player.y - 6 - Math.random() * 20, len: 40 + Math.random() * 50, t: 0, life: 9, col });
		} else if((d.role === 'heavy' || d.role === 'ender') && ph === 'startup' && a.t === Math.max(1, d.startup - 3)){
			TRAIL.push({ kind: 'charge', x: px, y: player.y + player.h * 0.45, t: 0, life: 14, col });
		}
	}
	function paintTrails(ctx){
		for(let i = TRAIL.length - 1; i >= 0; i--){
			const o = TRAIL[i]; o.t++;
			if(o.t > o.life){ TRAIL.splice(i, 1); continue; }
			const k = 1 - o.t / o.life, u = o.t / o.life;
			if(o.kind === 'ghost'){
				ctx.globalAlpha = 0.28 * k; ctx.fillStyle = o.col;
				const x = o.x - camera.x, y = o.y - camera.y;
				ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x + 4, y + 2, o.w - 8, o.h - 4, 8); else ctx.rect(x + 4, y + 2, o.w - 8, o.h - 4); ctx.fill();
			} else if(o.kind === 'speed'){
				ctx.globalAlpha = 0.7 * k; ctx.strokeStyle = o.col; ctx.lineWidth = 2;
				const x = o.x - camera.x, y = o.y - camera.y;
				ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - o.f * o.len * (0.5 + u), y); ctx.stroke();
			} else if(o.kind === 'dust'){
				const x = o.x - camera.x, y = o.y - camera.y;
				ctx.globalAlpha = 0.55 * k; ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 6 * k + 1;
				ctx.beginPath(); ctx.ellipse(x + o.f * 40 * u, y, 22 + 70 * u, 7 + 5 * u, 0, o.f > 0 ? Math.PI : 0, o.f > 0 ? Math.PI * 2 : Math.PI); ctx.stroke();
				ctx.globalAlpha = 0.9 * k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
			} else if(o.kind === 'rise'){
				const x = o.x - camera.x, y = o.y - camera.y;
				ctx.globalAlpha = 0.8 * k; ctx.strokeStyle = o.col; ctx.lineWidth = 7 * k + 1;
				ctx.beginPath(); ctx.arc(x, y - 30 * u, 52, o.f > 0 ? -2.2 : -Math.PI + 0.6 - 0.9, o.f > 0 ? -0.6 + 0.0 : -0.9); ctx.stroke();
				ctx.globalAlpha = k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
			} else if(o.kind === 'fall'){
				const x = o.x - camera.x, y = o.y - camera.y;
				ctx.globalAlpha = 0.7 * k; ctx.strokeStyle = o.col; ctx.lineWidth = 2.5;
				ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - o.len * (0.6 + u)); ctx.stroke();
			} else if(o.kind === 'charge'){
				const x = o.x - camera.x, y = o.y - camera.y, r = 70 * k;
				const g = ctx.createRadialGradient(x, y, 2, x, y, r + 4); g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(0.7, o.col); g.addColorStop(1, 'rgba(255,255,255,0)');
				ctx.globalAlpha = 0.35 * k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.fill();
			}
		}
		ctx.globalAlpha = 1;
	}

	function tick(){
		S.frame++;
		try { moveTrails(); } catch(e){}
		if(MM._plungeCd > 0 && MM.hitstop <= 0) MM._plungeCd--;
		IN.upAge = keyUp() ? 0 : Math.min(99, IN.upAge + 1); IN.downAge = keyDown() ? 0 : Math.min(99, IN.downAge + 1);
		// a swing also breaks ash piles, embers and false blooms (what a spell can break)
		if(MM.atk && MM.phase === 'active' && !MM.atk._props && typeof window.rosterKitStrikeProps === 'function'){
			MM.atk._props = true;
			try { if(window.rosterKitStrikeProps(MM.strikeBoxes(MM.atk.def), 40)){ spark(player.x + player.w / 2 + (player.facing || 1) * 40, player.y + player.h * 0.5, 8, ['#ffcc88', '#ffffff'], 5); } } catch(e){}
		}
		if(S.pending && --S.pending.wait <= 0){
			const P = S.pending, d = P.def, f = player.facing || 1; S.pending = null;
			wave(d, player.x + player.w / 2 + (P.land ? 0 : f * Math.max(20, Math.abs(d.hitbox.ox || 0))), player.y + player.h, P.hit);
		}
		if(typeof enemies === 'undefined') return;
		for(const en of enemies){
			if(!en || en.dead) continue;
			if(en._hitT > 0) en._hitT--;
			if(en._downT > 0){ en._downT--; if(en._downT > 0) en.stunTimer = Math.max(en.stunTimer || 0, 1); }
			if(!(en._flyT > 0)) continue;
			en._flyT--;
			const moving = (en._kbTimer || 0) > 2 ? Math.abs((en._kbVx || 0) * (en._kbTimer / 20)) : 0;
			const moved = Math.abs(en.x - en._flyLastX);
			if(moving > 3.5 && moved < moving * 0.25 && wallAhead(en)){
				// it slammed into a wall
				en._flyT = 0; en._kbTimer = 0;
				const d = (en._flyDmg || 40) * I.splat;
				strike(en, d, { name: 'Wall Splat', poiseDamage: 6, color: '#ffb36b', flow: true });
				en.stunTimer = Math.max(en.stunTimer || 0, 70); en._downT = Math.max(en._downT || 0, 45);
				say(cx(en), en.y - 30, 'WALL SPLAT', '#ffb36b');
				shake(8, 12); spark(cx(en) + en._flyDir * en.w * 0.5, cy(en), 18, ['#ffffff', '#ffd27a', '#8a6a4a'], 6);
				fx.push({ kind: 'ring', x: cx(en) + en._flyDir * en.w * 0.5, y: cy(en), t: 0, life: 14, col: '255,200,120' });
				continue;
			}
			en._flyLastX = en.x;
			if(moving < 2) continue;
			// it knocks over whoever it flies into
			for(const o of enemies){
				if(!o || o.dead || en._flyHit.has(o) || o._arHidden) continue;
				if(o.x > en.x + en.w + 12 || o.x + o.w < en.x - 12 || o.y > en.y + en.h + 10 || o.y + o.h < en.y - 10) continue;
				en._flyHit.add(o);
				strike(o, (en._flyDmg || 40) * I.bowl, { name: 'Bowled', poiseDamage: 5, color: '#ffd27a', flow: true });
				const sz = size(o);
				if(sz === 'small' || sz === 'medium'){ interrupt(o); knock(o, en._flyDir * 9, -4, 16); o.stunTimer = Math.max(o.stunTimer || 0, 45); }
				say(cx(o), o.y - 30, 'BOWLED', '#ffd27a');
				shake(5, 8);
			}
		}
	}

	/* ---------- drawing ---------- */
	const fx = [];
	function hitFx(en, def, ev, dir){
		const x = cx(en) - dir * en.w * 0.15, y = cy(en);
		const heavy = def.role !== 'light' && def.role !== 'air';
		const ang = def.role === 'launch' ? -Math.PI / 2 + dir * 0.4 : def.role === 'plunge' ? Math.PI / 2 : def.role === 'trip' ? dir * 0.15 : (dir > 0 ? -0.35 : Math.PI + 0.35);
		fx.push({ kind: 'slash', x, y, a: ang, t: 0, life: heavy ? 12 : 8, L: heavy ? 70 : 46, w: heavy ? 10 : 6, col: ev.crit ? '255,224,102' : heavy ? '255,214,150' : '235,242,255' });
		if(heavy || ev.crit) fx.push({ kind: 'ring', x, y, t: 0, life: heavy ? 14 : 10, col: ev.crit ? '255,224,102' : '255,236,200' });
		spark(x, y, heavy ? 16 : 8, ev.crit ? ['#ffe066', '#ffffff', '#ffb03a'] : ['#ffffff', '#dce7ff', '#ffd27a'], heavy ? 7 : 5);
		if(ev.crit || def.role === 'heavy') flash = Math.max(flash, ev.crit ? 5 : 3);
	}
	let flash = 0;
	const hud0 = MM.paintHud;
	MM.paintHud = function(ctx){
		hud0.call(this, ctx);
		if(typeof camera === 'undefined') return;
		ctx.save();
		ctx.globalCompositeOperation = 'lighter';
		for(let i = fx.length - 1; i >= 0; i--){
			const o = fx[i]; o.t++;
			if(o.t > o.life){ fx.splice(i, 1); continue; }
			const u = o.t / o.life, k = 1 - u, x = o.x - camera.x, y = o.y - camera.y;
			if(o.kind === 'slash'){
				const L = o.L * (0.5 + 0.5 * Math.min(1, u * 3)), c = Math.cos(o.a), s = Math.sin(o.a);
				ctx.strokeStyle = 'rgba(' + o.col + ',' + (0.55 * k) + ')'; ctx.lineWidth = o.w * k + 1; ctx.lineCap = 'round';
				ctx.beginPath(); ctx.moveTo(x - c * L, y - s * L); ctx.lineTo(x + c * L, y + s * L); ctx.stroke();
				ctx.strokeStyle = 'rgba(255,255,255,' + k + ')'; ctx.lineWidth = Math.max(1, o.w * 0.3 * k); ctx.stroke();
			} else if(o.kind === 'ring'){
				const r = 8 + 40 * (1 - k * k);
				ctx.strokeStyle = 'rgba(' + o.col + ',' + (0.8 * k) + ')'; ctx.lineWidth = 4 * k + 0.5;
				ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
			} else if(o.kind === 'wave'){
				const r = 14 + o.R * (1 - k * k);
				ctx.lineWidth = 7 * k + 1;
				for(const side of (o.side === 'front' ? [o.dir] : [-1, 1])){
					ctx.strokeStyle = 'rgba(255,214,140,' + (0.85 * k) + ')';
					ctx.beginPath(); ctx.ellipse(x + side * r * 0.5, y, r * 0.5, 9 + 10 * k, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.stroke();
					// rubble kicked up along the front of the wave
					ctx.fillStyle = 'rgba(200,170,120,' + (0.7 * k) + ')';
					for(let j = 0; j < 3; j++){ const rx = x + side * (r - j * 12), ry = y - (12 + j * 7) * k; ctx.fillRect(rx - 3, ry - 3, 6, 6); }
				}
			}
		}
		ctx.globalCompositeOperation = 'lighter'; paintTrails(ctx); ctx.globalCompositeOperation = 'source-over';
		// what your next attack will be: shown over your head while you hold W / S or are inside a dash-attack window
		if(MM.armed && !MM.atk && MM.hitstun <= 0 && typeof player !== 'undefined'){
			const dr = MM.dirNow(), dashing = MM.dash && MM.dash.t > 0, since = MM._dashEndF != null ? MM.frame - MM._dashEndF : 99;
			const inDash = dashing || since <= MM.M.dashStrikeWindow;
			let kind = inDash ? 'dash' : dr.up ? 'up' : dr.down ? 'down' : null, label = kind ? cueLabel(kind) : null;
			if(label){
				const x = player.x + player.w / 2 - camera.x, y = player.y - camera.y - 26, col = kind === 'dash' ? '#bfe8ff' : kind === 'up' ? '#9fe6ff' : '#ffb36b';
				const arrow = kind === 'dash' ? '⚔' : kind === 'up' ? '↑' : '↓', txt = arrow + ' ' + label;
				ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
				const w = ctx.measureText(txt).width + 18;
				ctx.fillStyle = 'rgba(10,8,22,0.78)'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
				ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x - w / 2, y - 11, w, 22, 11); else ctx.rect(x - w / 2, y - 11, w, 22); ctx.fill(); ctx.stroke();
				ctx.fillStyle = col; ctx.fillText(txt, x, y + 1);
				if(kind === 'dash'){ const left = dashing ? 1 : Math.max(0, 1 - since / MM.M.dashStrikeWindow); ctx.fillStyle = col; ctx.fillRect(x - w / 2 + 6, y + 14, (w - 12) * left, 3); }
				else ctx.fillStyle = col;
			}
		}
		// stars over a downed foe
		if(typeof enemies !== 'undefined'){
			ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
			for(const en of enemies){
				if(!en || en.dead || !(en._downT > 0)) continue;
				const x = cx(en) - camera.x, y = en.y - camera.y - 6;
				for(let j = 0; j < 3; j++){ const a = this.frame * 0.12 + j * TAU / 3; ctx.fillStyle = '#ffe680'; ctx.fillText('★', x + Math.cos(a) * 14, y + Math.sin(a) * 4); }
			}
		}
		if(flash > 0){ flash--; ctx.fillStyle = 'rgba(255,250,235,' + (flash * 0.035) + ')'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
		ctx.restore();
	};

	/* ---------- install: the frame hook, and the squash on the sprite ---------- */
	function install(){
		if(typeof window.update !== 'function' || window.update._impact) return;
		const up0 = window.update;
		const w = function(){ up0.apply(this, arguments); try { tick(); } catch(e){ console.error(e); } };
		w._impact = true; window.update = w; try { update = w; } catch(e){}
		if(typeof window.drawEnemy === 'function' && !window.drawEnemy._impact){
			const d0 = window.drawEnemy;
			const wd = function(en){
				if(!en || typeof ctx === 'undefined' || typeof camera === 'undefined' || (!(en._hitT > 0) && !(en._downT > 0))) return d0.apply(this, arguments);
				const fx0 = cx(en) - camera.x, fy0 = en.y + en.h - camera.y;
				const u = (en._hitT || 0) / 10, p = en._hitPow || 1, dir = en._hitDir || 1;
				ctx.save();
				ctx.translate(fx0, fy0);
				if(en._downT > 0 && !(en.typeDef && en.typeDef.flies)) ctx.rotate(-dir * Math.min(1.35, 0.3 + (55 - Math.min(55, en._downT)) * 0.12));      // falls over, then lies there
				else ctx.rotate(dir * 0.28 * u * p);
				const sq = 0.16 * u * p; ctx.scale(1 + sq, 1 - sq);
				ctx.translate(-fx0, -fy0);
				let r;
				try { r = d0.apply(this, arguments); } finally { ctx.restore(); }
				return r;
			};
			for(const k of Object.keys(d0)) wd[k] = d0[k];
			wd._impact = true;
			window.drawEnemy = wd; try { drawEnemy = wd; } catch(e){}
		}
	}
	if(document.readyState === 'complete') setTimeout(install, 0); else addEventListener('load', () => setTimeout(install, 0));
})();
