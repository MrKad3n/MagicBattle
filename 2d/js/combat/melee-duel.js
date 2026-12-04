/*
 * MELEE DUEL LAYER — how weapons fight, on top of the melee motor (melee-combat.js).
 * -------------------------------------------------------------------------
 * Simple to start, deep to master. Three rules beat each other:
 *   LIGHT  (tap)            fast; beats a HEAVY that is still winding up
 *   HEAVY  (hold, release)  slow, hits through flinching while it swings; breaks a GUARD
 *   GUARD  (hold RMB / Q)   blocks blows from where you face; its first frames are a PARRY that beats a LIGHT
 * and around them:
 *   STAMINA  attacks, dashes and blocks spend it. Run dry and you swing slow and weak; a guard that runs dry BREAKS.
 *   (no tempo: an early click is buffered, never punished)
 *   CLASH    two swings that meet bounce off each other. The heavier blow wins (weapon weight + heavy + charge);
 *            close weights both recoil. Works against creatures, bosses and players.
 *   WEAPONS  each one fights like what it is (see TRAITS): daggers backstab, bleed and dodge instead of blocking;
 *            a spear hits hardest at its tip; a greatsword cannot be flinched mid-swing and smashes guards; a hammer
 *            breaks guards and Break gauges; gauntlets build a combo; a staff guards and counters best …
 * PvP: the one who is struck decides block / parry / clash on their own screen and tells the attacker (pvp-arena.js).
 */
(function(){
	'use strict';
	const MM = window.MeleeMode;
	if(!MM || !MM.M) return;
	const M = MM.M, emit = MM.emit;

	const D = {
		stamMax: 200,
		regen: 68 / 60,         // per frame, once you have not spent any for a moment
		regenDelay: 36,
		guardRegen: 24 / 60,    // while holding a guard
		holdFrames: 9,          // a press held this long becomes a heavy
		chargeMax: 42,          // full charge (frames held)
		lightCost: 4,       // swings cost little
		heavyCost: 14,
		dashCost: 14,
		evadeCost: 16,
		clashMargin: 1.5,
		tempoMul: 1.2,
		exhaustedAt: 10,
	};
	/* how each weapon fights.
	   weight: clash weight · stam: stamina cost × · guard: stamina a block costs × ('evade': this weapon dodges instead)
	   chip: share of a blocked blow that still hurts · guardDmg: how hard it hits a guard · parry: extra parry frames */
	const TRAITS = {
		sword:      { weight: 2,   stam: 1,    guard: 1,    chip: 0.12, guardDmg: 1.2, parry: 3, riposte: 2,
		              note: 'Balanced. The widest parry, and a parried foe eats a ×2 riposte.' },
		daggers:    { weight: 1,   stam: 0.5,  guard: 'evade', chip: 1, guardDmg: 0.6, parry: 0, riposte: 1.6, backstab: 1.7, bleed: true,
		              note: 'Cheap, fast cuts that make foes bleed. ×1.7 from behind. Guard is a dodge: a dodge right through a blow makes your next cut ×1.5.' },
		spear:      { weight: 2,   stam: 0.9,  guard: 1.1,  chip: 0.12, guardDmg: 1.1, parry: 1, riposte: 1.5, tip: [1.35, 0.6],
		              note: 'Keep them at the tip: ×1.35 at full reach, ×0.6 when they are on top of you.' },
		greatsword: { weight: 4,   stam: 1.5,  guard: 0.8,  chip: 0.08, guardDmg: 2.2, parry: -2, riposte: 1.5, armor: true,
		              note: 'Heavy blows cannot be flinched mid-swing and smash guards. A narrow parry; blocks well.' },
		gauntlets:  { weight: 1.5, stam: 0.6,  guard: 1.3,  chip: 0.15, guardDmg: 0.9, parry: 0, riposte: 1.8, combo: 0.08,
		              note: 'Every hit in a row adds 8% (up to +64%). Keep the pressure on.' },
		hammer:     { weight: 4,   stam: 1.6,  guard: 1.2,  chip: 0.12, guardDmg: 2.6, parry: -1, riposte: 1.5, armor: true, breakMul: 2,
		              note: 'Crushes guards and fills Break gauges twice as fast. Heavy blows cannot be flinched.' },
		scythe:     { weight: 2.5, stam: 1.1,  guard: 1.3,  chip: 0.15, guardDmg: 1.2, parry: 0, riposte: 1.5, tip: [1.25, 0.75], reap: 0.06,
		              note: 'Wide reaping arcs, strongest at the blade tip. Every hit gives back 6% of its damage as health.' },
		glaive:     { weight: 2.5, stam: 1,    guard: 1.1,  chip: 0.12, guardDmg: 1.3, parry: 1, riposte: 1.5, sweep: true,
		              note: 'Sweeps knock smaller foes off their feet; it fights crowds best.' },
		whip:       { weight: 1,   stam: 0.7,  guard: 'evade', chip: 1, guardDmg: 0.5, parry: 0, riposte: 1.5, interrupt: true,
		              note: 'Long reach. Any lash cuts off a smaller foe\'s attack mid-windup. Guard is a dodge.' },
		chain:      { weight: 2,   stam: 1,    guard: 1.2,  chip: 0.12, guardDmg: 1.4, parry: 0, riposte: 1.5, drag: true,
		              note: 'Heavy blows drag smaller foes in toward you.' },
		staff:      { weight: 2,   stam: 0.8,  guard: 0.5,  chip: 0.04, guardDmg: 1, parry: 2, riposte: 1.6, counter: true,
		              note: 'The best guard: blocks cost half, a parry knocks the foe down.' },
		magic:      { weight: 2,   stam: 1,    guard: 1,    chip: 0.12, guardDmg: 1.2, parry: 1, riposte: 1.5 },
	};
	MM.TRAITS = TRAITS; MM.duel = D;
	MM.trait = function(){ return TRAITS[this.weapon().id] || TRAITS.sword; };
	/* A shield in the offhand (held beside the main hand): hold right click to block with it, even with no weapon in hand.
	   Damage taken = the shield's block share (default 0.35, so 65% less), blocks cost less stamina, and the shove of the blow is almost all absorbed. */
	const shieldNow = () => { try { return (window.Items && typeof playerData !== "undefined" && playerData && Items.shieldItem) ? Items.shieldItem(playerData.equipment) : null; } catch(e){ return null; } };
	MM.shield = shieldNow;
	const shieldChip = (sh) => { const d = sh && Items.def(sh.itemId); return d && typeof d.block === "number" ? d.block : 0.35; };
	MM.lightLoop = true;

	Object.assign(MM, { stam: D.stamMax, stamT: 0, guarding: false, pressT: 0, heavyCharge: 0, bufferCharge: 0, tempo: 0, mash: 0, offTempo: 0,
		comboHits: 0, comboT: 0, perfect: 0, riposteT: 0, incoming: null, lastDefense: null, blockFlash: 0, guardBrokenT: 0, _pressWas: false, _rmb: false });

	const say = (x, y, text, color) => { if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color }); };
	const pc = () => ({ x: player.x + player.w / 2, y: player.y + player.h / 2 });
	const isBossy = (en) => MM.poiseOf(en) >= 12;
	const swinging = (en) => !!(en && ((en._swing > 0) || (en.attackAnimTimer > 0) || en.charging));
	const enemyWeight = (en) => { if(en._clashWeight > 0) return en._clashWeight; const p = MM.poiseOf(en); return p >= 12 ? 9 : p >= 8 ? 5 : p >= 3 ? 2.5 : 1; };      // a duelling enemy sets each attack's weight

	MM.spend = function(n){ if(!(n > 0)) return; this.stam = Math.max(-20, this.stam - n); this.stamT = D.regenDelay; };
	MM.exhausted = function(){ return this.stam < D.exhaustedAt; };
	MM.parryBonus = function(){ return this.armed ? (this.trait().parry || 0) : 0; };
	MM.moveScale = function(){ return this.guarding ? (shieldNow() ? 0.55 : 0.42) : (this.heavyCharge > 0 && !this.atk ? 0.55 : 1); };

	/* ---------- timers: stamina, guard, bleeding ---------- */
	const tick0 = MM.tickTimers;
	MM.tickTimers = function(){
		tick0.call(this);
		if(this.hitstop > 0) return;
		if(this.stamT > 0) this.stamT--;
		else if(this.stam < D.stamMax) this.stam = Math.min(D.stamMax, this.stam + (this.guarding ? D.guardRegen : D.regen));
		if(this.blockFlash > 0) this.blockFlash--;
		if(this.guardBrokenT > 0) this.guardBrokenT--;
		if(this.perfect > 0) this.perfect--;
		if(this.riposteT > 0) this.riposteT--;
		if(this.comboT > 0){ if(--this.comboT === 0) this.comboHits = 0; }
		if(this.mashT > 0){ if(--this.mashT === 0) this.mash = 0; }
		const sh = shieldNow();
		const held = (this.armed || !!sh) && !!this._rmb;
		const tr = this.armed ? this.trait() : (sh ? TRAITS.magic : null);
		if(this.kbDampT <= 0) this.kbDampMul = 0.25;
		this.guarding = !!(held && tr && (sh || tr.guard !== "evade") && !this.atk && this.dash.t <= 0 && this.hitstun <= 0 && this.guardBrokenT <= 0 && this.stam > 0 && !(this.parry.t > 0 && this.parryWindow()));
		// bleeding (daggers): each stack bleeds a little every half second
		if(this.frame % 30 === 0){
			const list = this.targets();
			for(let i = 0; i < list.length; i++){
				const en = list[i];
				if(!en || en.dead || !(en._bleed > 0)) continue;
				if(--en._bleedT <= 0){ en._bleed = 0; continue; }
				const d = en._bleed * 3;
				this.deal(en, d, { bleed: true });
				say(en.x + en.w / 2, en.y - 4, Math.round(d) + '', '#ff5d6c');
			}
		}
	};

	/* ---------- input: tap = light, hold = charged heavy, guard / evade ---------- */
	const read0 = MM.readInput;
	MM.readInput = function(){
		if(this.uiBlocked()){ this._pressWas = false; this.pressT = 0; this.heavyCharge = 0; return read0.call(this); }
		const pressed = this.armed && (!!this._lmb || !!keys['j']);
		this._lmbWas = this._lmb; this._jWas = !!keys['j'];      // the motor never sees a press: attacks fire on release
		const tr = this.trait();
		const guardEdge = this.armed && !!this._parryEdge;
		if(guardEdge && tr.guard === 'evade' && !shieldNow()){ this._parryEdge = false; this._qWas = true; this.tryEvade(); }
		read0.call(this);
		if(this.hitstun > 0 || this.guarding){ this.pressT = 0; this.heavyCharge = 0; this._pressWas = pressed; return; }
		if(pressed){
			this.pressT++;
			if(this.pressT >= D.holdFrames && !this.heavyCharge && !(this.atk && this.phase === 'startup')){ this.heavyCharge = 1; emit('chargeStart', {}); }
			else if(this.heavyCharge) this.heavyCharge = Math.min(D.chargeMax, this.heavyCharge + 1);
		} else if(this._pressWas){
			const charged = this.heavyCharge;
			this.pressT = 0; this.heavyCharge = 0;
			this.release(charged);
		}
		this._pressWas = pressed;
	};
	MM.release = function(charged){
		const dr = MM.dirNow ? MM.dirNow() : null;      // W / S count if they were held in the last few frames, not only on the exact frame you let go
		const up = dr ? dr.up : !!(keys['w'] || keys['arrowup']), down = dr ? dr.down : !!(keys['s'] || keys['arrowdown']);
		const kind = charged ? 'heavyHold' : (down ? 'down' : (up && !keys[' '] ? 'up' : 'combo'));
		// (no tempo any more: a click too early is simply buffered and comes out as soon as the swing allows)
		if(kind === 'heavyHold') this.bufferCharge = charged;
		if(this.hitstop <= 0 && this.canChain(kind)) this.beginAttack(kind);
		else { this.bufferKind = kind; this.buffer = M.attackBuffer; }
	};
	const canChain0 = MM.canChain;
	MM.canChain = function(kind){ return canChain0.call(this, kind === 'heavyHold' ? 'up' : kind); };

	/* evade (daggers, whip): a short dodge away from where you aim, untouchable while it lasts */
	MM.tryEvade = function(){
		if(this.dash.t > 0 || this.hitstun > 0 || this.evadeCd > 0 || this.stam < 4) return;
		if(this.atk && this.phase !== 'cancel' && this.phase !== 'recovery') return;
		if(this.atk) this.endAttack();
		const aim = this.sampleAim(), dir = aim.x >= 0 ? -1 : 1;
		this.dash.vx = dir * MM.DASH.speed * 0.8; this.dash.vy = 0;
		this.dash.t = 10; this.dash.elapsed = MM.DASH.attackCancel; this.dash.inv = 9;
		this.dash.cd = 22; this.evadeT = 9;
		this.spend(D.evadeCost * this.trait().stam);
		emit('dash', { evade: true });
	};
	const dash0 = MM.tryStartDash;
	MM.tryStartDash = function(up, down){
		const t0 = this.dash.t;
		dash0.call(this, up, down);
		if(this.dash.t > 0 && t0 <= 0) this.spend(D.dashCost);
	};
	/* a blow that lands while you are untouchable mid-dodge: a perfect dodge, your next hit ×1.5 */
	MM.onDodged = function(){
		if(this.dash.t > 0 && this.perfect <= 0){ this.perfect = 75; say(player.x + player.w / 2, player.y - 30, 'Perfect dodge', '#bfe8ff'); emit('perfectDodge', {}); }
	};

	/* ---------- starting an attack: stamina, heavy charge, tempo ---------- */
	const begin0 = MM.beginAttack;
	MM.beginAttack = function(kind, opts){
		let heavy = false, charge = 0;
		opts = opts || {};
		if(kind === 'heavyHold'){
			heavy = true; charge = Math.min(1, (this.bufferCharge || D.holdFrames) / D.chargeMax); this.bufferCharge = 0;
			const air = !player.onGround && this.coyote <= 0, moves = this.weapon().moves || {};
			opts = Object.assign({}, opts, { key: air ? (moves.airHold ? 'airHold' : moves.down ? 'down' : 'nair2') : (moves.hold ? 'hold' : moves.g3 ? 'g3' : 'heavy') });      // a weapon with its own heavy uses it
			kind = air ? 'down' : 'combo';
		}
		const prev = this.atk;
		begin0.call(this, kind, opts);
		const atk = this.atk;
		if(!atk || atk === prev || atk._duel) return;
		atk._duel = true;
		const def = atk.def, tr = this.trait(), isArt = /^special/.test(def.id || '');
		if(isArt){ this.spend(D.heavyCost * 0.6 * tr.stam); return; }
		let cost = (heavy ? D.heavyCost : D.lightCost) * tr.stam;
		this.tempo = 0; this.offTempo = 0; this.mash = 0;
		if(this.exhausted()){
			def.startup = Math.round(def.startup * 1.5); def.damage = Math.round(def.damage * 0.7);
			if(!this._exNoteAt || this.frame - this._exNoteAt > 50){ this._exNoteAt = this.frame; say(player.x + player.w / 2, player.y - 34, 'Exhausted', '#ff8d8d'); }
		}
		this.spend(cost);
		if(heavy){
			def._heavy = true; def._chargeU = charge;
			def.attackType = def.aerial ? 'downward' : 'heavy';
			def.damage = Math.round(def.damage * (1.05 + 0.6 * charge));
			def.poiseDamage = (def.poiseDamage || 1) + 2 + Math.round(3 * charge);
			def.hitstop = (def.hitstop || 2) + 2;
			def.knockback = Object.assign({}, def.knockback, { x: (def.knockback.x || 0) * (1 + 0.5 * charge) });
			def.armor = !!tr.armor || charge >= 0.5;       // hyper armour: it does not flinch while it swings
			def.name = (charge >= 0.95 ? 'Full ' : 'Charged ') + def.name;
		}
	};

	/* hyper armour: a heavy blow keeps going through a hit (you still take it, a little less) */
	const hurt0 = MM.onPlayerHurt;
	MM.onPlayerHurt = function(dmg){
		if(this.lastDefense && this.lastDefense.kind === 'block'){ emit('playerHit', { amount: dmg, blocked: true }); return; }      // chip through a guard: no flinch
		if(this.atk && this.atk.def.armor && (this.phase === 'startup' || this.phase === 'active')){
			emit('playerHit', { amount: dmg, armored: true });
			if(!this._arNoteAt || this.frame - this._arNoteAt > 40){ this._arNoteAt = this.frame; say(player.x + player.w / 2, player.y - 30, 'Armor', '#ffd27a'); }
			return;
		}
		if(this.guardBrokenT <= 0) this.guarding = false;
		hurt0.call(this, dmg);
	};

	/* ---------- the clash: weights decide ---------- */
	MM.myWeight = function(){
		const d = this.atk && this.atk.def, tr = this.trait();
		if(!d) return tr.weight;
		return tr.weight + (d._heavy ? 2 + 2 * (d._chargeU || 0) : 0) + (d.attackType === 'heavy' && !d._heavy ? 1 : 0) + (d._dashStrike ? 1 : 0);
	};
	function clashFx(x, y){
		if(typeof spawnImpact === 'function') spawnImpact(x, y, '#ffffff');
		if(typeof shakeScreen === 'function') shakeScreen(7, 10);
		say(x, y - 24, 'CLASH', '#ffffff');
		MM.hitstop = Math.max(MM.hitstop, 8);
		emit('clash', { x, y });
		emit('cameraImpulse', { strength: 6, kind: 'clash' });
	}
	function recoilMe(k){
		const f = player.facing || 1;
		player.launchVx = (player.launchVx || 0) - f * k;
		MM.kbDampT = 14;      // and whatever knockback the blow itself carries is damped (dungeon player knockback)
		if(MM.atk) MM.endAttack();
	}
	/* resolve my swing meeting `theirW`; returns 'win' | 'even' | 'lose' from my side */
	MM.clashResult = function(theirW){
		const diff = this.myWeight() - theirW;
		return diff >= D.clashMargin ? 'win' : diff <= -D.clashMargin ? 'lose' : 'even';
	};
	MM.applyClash = function(r, x, y){
		clashFx(x, y);
		if(r === 'win'){ this.spend(-6); }
		else if(r === 'even'){ recoilMe(2.5); this.hitstun = Math.max(this.hitstun, 8); this.spend(6); }      // a short step back, not a launch (was 6)
		else { recoilMe(4); this.hitstun = Math.max(this.hitstun, 20); this.spend(14); say(player.x + player.w / 2, player.y - 34, 'Overpowered', '#ff8d8d'); }      // (was 9)
		if(r === 'win') this.kbDampT = 14;
	};
	function clashEnemy(en, r){
		en._clashed = r;      // a duelling enemy (Seraphel) reacts to how the clash went
		if(r === 'lose') return;
		en._swing = 0; en.attackAnimTimer = 0; en.charging = false;
		const boss = isBossy(en), dir = Math.sign((en.x + en.w / 2) - (player.x + player.w / 2)) || 1;
		if(!boss){ en._kbVx = dir * (r === 'win' ? 9 : 6); en._kbVy = -2; en._kbTimer = 12; }
		en.stunTimer = Math.max(en.stunTimer || 0, r === 'win' ? (boss ? 14 : 34) : (boss ? 6 : 14));
		if(r === 'win') MM.addBreak(en, { poiseDamage: 10, attackType: 'heavy' }, MM.poiseOf(en));
	}

	/* my swing reaches a creature that is swinging at me (not a remote player: they decide on their side) */
	const connect0 = MM.connect;
	MM.connect = function(en){
		const atk = this.atk;
		const duelist = en._clashWeight > 0 || isBossy(en);
		const meleeSwing = duelist ? swinging(en) : !!(en._swing > 0 || en.charging);      // a regular's spell cast is not a blade to clash with
		if(atk && !en._pvpProxy && !en._meleeDummy && meleeSwing && !atk._clashed){
			const facingMe = en.facing == null || Math.sign(en.facing) === Math.sign((player.x + player.w / 2) - (en.x + en.w / 2)) || Math.abs((player.x + player.w / 2) - (en.x + en.w / 2)) < 30;
			if(facingMe){
				atk._clashed = true;
				const r = this.clashResult(enemyWeight(en));
				const cx = (player.x + player.w / 2 + en.x + en.w / 2) / 2, cy = Math.min(player.y + player.h * 0.4, en.y + en.h * 0.5);
				clashEnemy(en, r);
				this.applyClash(r, cx, cy);
				if(r === 'lose' || (r === 'even' && duelist)) return;          // a duel: only a winning swing lands. A regular creature: anything it does not outweigh, your blow goes through
				atk._clashWin = r === 'win';
			}
		}
		connect0.call(this, en);
	};

	/* ---------- traits on every blow ---------- */
	MM.damageListeners.unshift(function(ev){
		if(ev.source !== player || !ev.target || ev.attackType === 'parry' || ev.art) return;
		const en = ev.target, tr = MM.trait(), atk = MM.atk, def = atk && atk.def;
		let m = 1;
		if(atk && atk._clashWin) m *= 1.2;
		if(MM.riposteT > 0){ m *= tr.riposte || 1.5; MM.riposteT = 0; ev.riposte = true; say(en.x + en.w / 2, en.y - 26, 'Riposte', '#fff1b0'); }
		if(MM.perfect > 0){ m *= 1.5; MM.perfect = 0; }
		if(tr.backstab && en.facing != null && Math.sign(en.facing) === Math.sign((en.x + en.w / 2) - (player.x + player.w / 2))){ m *= tr.backstab; ev.backstab = true; say(en.x + en.w / 2, en.y - 26, 'Backstab', '#ff9ab0'); }
		if(tr.tip && def && def.hitbox){
			const reach = Math.abs(def.hitbox.ox) + def.hitbox.w * 0.5, P = pc();
			const d = Math.max(0, Math.abs((en.x + en.w / 2) - P.x) - en.w * 0.5) / Math.max(1, reach);
			if(d >= 0.55){ m *= tr.tip[0]; ev.sweet = true; } else if(d <= 0.2) m *= tr.tip[1];
		}
		if(tr.combo){ m *= 1 + Math.min(0.64, tr.combo * MM.comboHits); MM.comboHits++; MM.comboT = 60; }
		if(tr.bleed){ en._bleed = Math.min(6, (en._bleed || 0) + 1); en._bleedT = 8; }
		if(tr.interrupt && !isBossy(en) && swinging(en)){ en._swing = 0; en.attackAnimTimer = 0; en.charging = false; en.stunTimer = Math.max(en.stunTimer || 0, 22); say(en.x + en.w / 2, en.y - 26, 'Interrupted', '#ffe08a'); }
		if(tr.breakMul) ev.poiseDamage = (ev.poiseDamage || 1) * tr.breakMul;
		if(tr.sweep && def && (def.id === 'heavy' || def.id === 'g2' || def._heavy) && MM.poiseOf(en) <= 4){ en._kbVy = -6; en.stunTimer = Math.max(en.stunTimer || 0, 26); }
		if(tr.drag && def && def._heavy && MM.poiseOf(en) <= 6){ ev.pull = 'enemy'; ev.pullPower = 14; }
		ev.amount *= m;
		if(tr.reap && typeof health !== 'undefined' && typeof maxHealth !== 'undefined') health = Math.min(maxHealth, health + ev.amount * tr.reap);
		// what a player's guard needs to know about this blow (sent with it in PvP)
		ev.wg = MM.myWeight(); ev.hv = !!(def && def._heavy); ev.gd = (tr.guardDmg || 1) * (def && def._heavy ? 1.6 : 1);
	});

	/* ---------- being struck: parry → clash → guard ---------- */
	const parry0 = MM.tryParry;
	MM.tryParry = function(amount){
		const ok = parry0.call(this, amount);
		if(ok){
			this.riposteT = 60;
			this.kbDampT = 14;
			this.lastDefense = { kind: 'parry' };
			if(this.armed && this.trait().counter){      // staff: a parry knocks the foe down
				const src = this.findSource();
				if(src && src.en && !isBossy(src.en)){ src.en._kbVy = -7; src.en.stunTimer = Math.max(src.en.stunTimer || 0, 50); }
			}
		}
		return ok;
	};
	/* where the blow came from: a remote player (set by pvp-arena), the nearest creature mid-swing, a bolt, or the nearest creature */
	MM.findSource = function(){
		const P = pc();
		let best = null, bd = 1e9;
		const list = this.targets();
		for(let i = 0; i < list.length; i++){
			const en = list[i]; if(!en || en.dead) continue;
			const d = Math.hypot((en.x + en.w / 2) - P.x, (en.y + en.h / 2) - P.y) - Math.max(en.w, en.h) * 0.5;
			if(swinging(en) && d < 220 && d < bd){ bd = d; best = { x: en.x + en.w / 2, melee: true, weight: enemyWeight(en), heavy: MM.poiseOf(en) >= 8, en }; }
		}
		if(best) return best;
		if(this.foreignProjectiles){
			let ps = null; try { ps = this.foreignProjectiles(); } catch(e){}
			if(ps) for(let i = 0; i < ps.length; i++){
				const p = ps[i]; if(!p || p.hasHit) continue;
				const d = Math.hypot(p.x - P.x, p.y - P.y);
				if(d < 110 && d < bd){ bd = d; best = { x: p.x, projectile: true }; }
			}
		}
		if(best) return best;
		for(let i = 0; i < list.length; i++){
			const en = list[i]; if(!en || en.dead) continue;
			const d = Math.abs((en.x + en.w / 2) - P.x);
			if(d < 180 && d < bd){ bd = d; best = { x: en.x + en.w / 2, en }; }
		}
		return best;
	};
	/* called by damagePlayer: returns what still gets through */
	MM.defend = function(amount){
		if(!this.active || !(amount > 0)) return amount;
		const src = this.incoming || this.findSource();
		const P = pc();
		const front = !src || (src.x - P.x) * (player.facing || 1) >= -14;
		// CLASH: my own swing is out and meets theirs
		const d = this.atk && this.atk.def;
		if(d && src && src.melee && front && !this.atk._clashed && (this.phase === 'active' || (this.phase === 'startup' && this.atk.t >= d.startup - 2))){
			this.atk._clashed = true;
			const r = this.clashResult(src.weight || 2);
			if(src.en && !src.en._pvpProxy) clashEnemy(src.en, r);
			this.applyClash(r, (P.x + src.x) / 2, player.y + player.h * 0.4);
			this.lastDefense = { kind: 'clash', r };
			if(r === 'win'){ this.atk && (this.atk._clashWin = true); return 0; }
			if(r === 'even') return 0;
			return amount * 0.6;
		}
		// GUARD
		if(this.guarding && front){
			const sh = shieldNow(), tr = this.armed ? this.trait() : TRAITS.magic;
			const cost = amount * 0.32 * (sh ? 0.7 : (typeof tr.guard === 'number' ? tr.guard : 1)) * (src && src.heavy ? 1.6 : 1) * (src && src.guardDmg ? src.guardDmg : 1) * (src && src.projectile ? 0.6 : 1);
			this.spend(cost);
			if(this.stam <= 0){
				this.stam = 0; this.guarding = false; this.guardBrokenT = 70;
				this.hitstun = Math.max(this.hitstun, 46); player.stunTimer = Math.max(player.stunTimer || 0, 46);
				say(P.x, player.y - 34, 'GUARD BREAK', '#ff6a6a');
				if(typeof shakeScreen === 'function') shakeScreen(8, 12);
				emit('guardBreak', {});
				this.lastDefense = { kind: 'guardBreak' };
				return amount * 0.5;
			}
			this.blockFlash = 10;
			this.kbDampT = sh ? 22 : 12; this.kbDampMul = sh ? 0.08 : 0.25;
			this.hitstop = Math.max(this.hitstop, 3);
			if(!sh) player.launchVx = (player.launchVx || 0) - (player.facing || 1) * (src && src.heavy ? 5 : 2.5);
			say(P.x, player.y - 28, 'Block', '#bcd4ff');
			emit('block', {});
			this.lastDefense = { kind: 'block' };
			return amount * (sh ? shieldChip(sh) : (tr.chip || 0.12));
		}
		return amount;
	};

	/* ---------- PvP: the other side told us how our blow went ---------- */
	MM.onRemoteDefense = function(kind, r){
		const P = pc(), f = player.facing || 1;
		if(kind === 'block'){ if(this.atk) this.endAttack(); this.hitstun = Math.max(this.hitstun, 10); player.launchVx = (player.launchVx || 0) - f * 3; say(P.x + f * 30, player.y - 20, 'Blocked', '#bcd4ff'); }
		else if(kind === 'clash'){ const mine = r === 'win' ? 'lose' : r === 'lose' ? 'win' : 'even'; this.applyClash(mine, P.x + f * 30, player.y + player.h * 0.4); }
		else if(kind === 'guardBreak'){ say(P.x + f * 30, player.y - 34, 'Guard broken!', '#ffd27a'); this.spend(-15); }
	};

	/* ---------- mouse: right button held is a guard ---------- */
	addEventListener('mousedown', function(e){ if(e.button === 2) MM._rmb = true; }, true);
	addEventListener('mouseup', function(e){ if(e.button === 2) MM._rmb = false; }, true);
	addEventListener('blur', function(){ MM._rmb = false; });

	/* ---------- what you see: stamina, guard, a charging heavy ---------- */
	const hud0 = MM.paintHud;
	MM.paintHud = function(ctx){
		hud0.call(this, ctx);
		if(!this.active || !this.armed || typeof camera === 'undefined' || typeof player === 'undefined') return;
		const x = player.x + player.w / 2 - camera.x, y = player.y + player.h - camera.y + 7;
		ctx.save();
		// stamina: a thin bar under your feet whenever it is not full
		if(this.stam < D.stamMax - 0.5 || this.guarding){
			const w = 46, u = Math.max(0, this.stam) / D.stamMax;
			ctx.fillStyle = 'rgba(8,10,16,0.75)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
			ctx.fillStyle = this.exhausted() ? (this.frame % 12 < 6 ? '#ff5d5d' : '#a83232') : (this.guarding ? '#9fd0ff' : '#ffd36b');
			ctx.fillRect(x - w / 2, y, w * u, 4);
		}
		// guard: a shield arc on the side you face
		if(this.guarding || this.blockFlash > 0){
			const f = player.facing || 1, cx = x + f * 18, cy = player.y + player.h * 0.45 - camera.y;
			ctx.strokeStyle = this.blockFlash > 0 ? 'rgba(255,255,255,' + (0.5 + this.blockFlash / 20) + ')' : 'rgba(159,208,255,0.75)';
			ctx.lineWidth = this.blockFlash > 0 ? 4 : 3;
			ctx.beginPath(); ctx.arc(cx - f * 18, cy, 30, f > 0 ? -1.1 : Math.PI - 1.1 + 0, f > 0 ? 1.1 : Math.PI + 1.1); ctx.stroke();
		}
		// a heavy being charged: a ring that closes as it fills; gold when full
		if(this.heavyCharge > 0){
			const u = this.heavyCharge / D.chargeMax, cy = player.y + player.h * 0.4 - camera.y;
			ctx.strokeStyle = u >= 1 ? '#ffe08a' : 'rgba(255,214,140,0.8)'; ctx.lineWidth = u >= 1 ? 4 : 3;
			ctx.beginPath(); ctx.arc(x, cy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u); ctx.stroke();
			if(u >= 1 && this.frame % 10 < 5){ ctx.fillStyle = 'rgba(255,240,180,0.35)'; ctx.beginPath(); ctx.arc(x, cy, 30, 0, Math.PI * 2); ctx.fill(); }
		}
		ctx.restore();
	};

	/* =====================================================================
	   LOOK AND FEEL — every role reads differently
	   light: a thin, fast, bright cut · heavy: a broad gold arc of the whole blade, a glint while it winds up,
	   dust and shake when it swings · armour: a gold shimmer · hits spark the way the blow travelled ·
	   a block sparks off the shield · a clash bursts white · a parry rings · a broken guard shatters
	   ===================================================================== */
	/* move shapes for the new roles: lights reach a little taller and stay out a little longer (they are your
	   reliable pokes); the heavy finisher winds up longer and sweeps much wider (its threat is readable, its reach is big) */
	(function shapeMoves(){
		const LIGHT = ['g1', 'g2', 'nair', 'nair2', 'launcher', 'up'];
		for(const id in (MM.weapons || {})){
			const mv = MM.weapons[id] && MM.weapons[id].moves; if(!mv) continue;
			for(const k of LIGHT){ const d = mv[k]; if(!d || !d.hitbox || d._duelShaped) continue; d.active += 2; d.hitbox.h = Math.max(d.hitbox.h * 1.3, 56); d.hitbox.w *= 1.1; d._duelShaped = true; }
			const g3 = mv.g3; if(g3 && g3.hitbox && !g3._duelShaped){ g3.startup += 2; g3.active += 2; g3.hitbox.w *= 1.25; g3.hitbox.h *= 1.25; g3._duelShaped = true; }
		}
	})();
	/* a remote player's box, allowing for where they really are: the box you see is a guess half a round trip ahead,
	   so a blow counts against where they were a moment ago too, a little wider the faster they move */
	MM.pvpHurtbox = function(en){
		const vx = en.vx || 0, vy = en.vy || 0, sp = Math.hypot(vx, vy), pad = 12 + Math.min(22, sp * 2.2);
		const bx = en.x - vx * 4, by = en.y - vy * 4;
		const x0 = Math.min(en.x, bx) - pad, y0 = Math.min(en.y, by) - pad * 0.6, x1 = Math.max(en.x, bx) + en.w + pad, y1 = Math.max(en.y, by) + en.h + pad * 0.6;
		return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
	};

	/* the swing trail remembers the hand too, so the whole blade's sweep can be drawn */
	const remember0 = MM.rememberTip;
	MM.rememberTip = function(x, y, hot){
		remember0.call(this, x, y, hot);
		const p = this.trail[this.trail.length - 1];
		if(p && p.hx == null && this._rigHand && typeof camera !== 'undefined'){ p.hx = this._rigHand.x + camera.x; p.hy = this._rigHand.y + camera.y; }
	};
	MM.paintTrail = function(ctx){
		const tr = this.trail; if(!tr || tr.length < 2 || typeof camera === 'undefined') return;
		const d = this.atk && this.atk.def;
		const heavy = !!(d && (d._heavy || d.attackType === 'heavy')), tempo = !!(d && d._tempo), dash = !!(d && d._dashStrike);
		const pts = heavy ? tr : tr.slice(-5);
		if(pts.length < 2) return;
		const C = heavy ? [255, 196, 110] : tempo ? [255, 232, 150] : dash ? [170, 230, 255] : [236, 244, 255];
		const rgba = (a) => 'rgba(' + C[0] + ',' + C[1] + ',' + C[2] + ',' + a.toFixed(3) + ')';
		const cx = camera.x, cy = camera.y;
		ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
		// the swept blade: a band from the middle of the blade (the whole blade for a heavy) to its tip
		const k = heavy ? 0.2 : 0.55;
		for(let i = 1; i < pts.length; i++){
			const a = pts[i - 1], b = pts[i]; if(a.hx == null || b.hx == null) continue;
			const t = i / pts.length;
			const ax = a.hx + (a.x - a.hx) * k, ay = a.hy + (a.y - a.hy) * k, bx = b.hx + (b.x - b.hx) * k, by = b.hy + (b.y - b.hy) * k;
			ctx.fillStyle = rgba((heavy ? 0.34 : 0.16) * t);
			ctx.beginPath(); ctx.moveTo(ax - cx, ay - cy); ctx.lineTo(a.x - cx, a.y - cy); ctx.lineTo(b.x - cx, b.y - cy); ctx.lineTo(bx - cx, by - cy); ctx.closePath(); ctx.fill();
		}
		// the cutting edge, then a white-hot core where the blade is now
		for(let i = 1; i < pts.length; i++){
			const a = pts[i - 1], b = pts[i], t = i / pts.length;
			ctx.strokeStyle = rgba((heavy ? 0.35 : 0.25) + t * 0.6); ctx.lineWidth = heavy ? 3 + t * 11 : 1 + t * 3.5;
			ctx.beginPath(); ctx.moveTo(a.x - cx, a.y - cy); ctx.lineTo(b.x - cx, b.y - cy); ctx.stroke();
		}
		const a = pts[pts.length - 2], b = pts[pts.length - 1];
		ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = heavy ? 3 : 1.5;
		ctx.beginPath(); ctx.moveTo(a.x - cx, a.y - cy); ctx.lineTo(b.x - cx, b.y - cy); ctx.stroke();
		ctx.restore();
		for(let i = 0; i < tr.length; i++) tr[i].life -= heavy ? 0.06 : 0.12;
	};

	/* effects: rings and sparks in world space, a brief white flash for a clash */
	const FX = [];
	function ring(x, y, max, color, w, life){ FX.push({ x, y, max, color, w: w || 3, life: life || 16, t: 0 }); if(FX.length > 28) FX.shift(); }
	function sparks(x, y, dx, dy, n, color, speed, spread){
		if(typeof particles === 'undefined') return;
		const base = Math.atan2(dy, dx);
		for(let i = 0; i < n; i++){
			const a = base + (Math.random() - 0.5) * (spread == null ? 1.4 : spread), v = (speed || 5) * (0.5 + Math.random());
			particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 10 + Math.random() * 12, color });
		}
	}
	const shake = (a, d) => { if(typeof shakeScreen === 'function') shakeScreen(a, d); };
	MM._flash = 0;
	MM.on('attackHit', function(p){
		const ev = p.event, en = p.target; if(!en || ev.attackType === 'parry') return;
		const hx = en.x + en.w / 2, hy = en.y + en.h * 0.45;
		if(ev.art && ev.attackType === 'light'){ sparks(hx, hy, 0, -1, 4, '#ffffff', 3, Math.PI * 2); return; }      // an Art's rapid ticks (cyclone, chains): just a few sparks
		const aim = (MM.atk && MM.atk.aim) || { x: player.facing || 1, y: 0 };
		const heavy = ev.attackType === 'heavy' || ev.attackType === 'downward' || !!(MM.atk && MM.atk.def._heavy);
		const col = ev.backstab ? '#ff7a90' : ev.riposte ? '#fff1b0' : (MM.atk && MM.atk.def._tempo) ? '#ffe08a' : heavy ? '#ffd27a' : '#ffffff';
		if(heavy){ sparks(hx, hy, aim.x, aim.y, 22, col, 8); ring(hx, hy, 74, col, 5, 18); shake(7, 9); }
		else { sparks(hx, hy, aim.x, aim.y, 9, col, 5); ring(hx, hy, 34, col, 2, 10); }
		if(ev.sweet) ring(hx, hy, 48, '#9fe6ff', 2, 12);
	});
	MM.on('attackSwing', function(p){
		if(!p.attack || !(p.attack._heavy || p.attack.attackType === 'heavy')) return;
		shake(3, 5);
		if(player.onGround) sparks(player.x + player.w / 2, player.y + player.h, -(player.facing || 1), -0.3, 10, '#c8b8a0', 3, 0.9);      // dust kicked up by the weight of it
	});
	MM.on('block', function(){
		const f = player.facing || 1, x = player.x + player.w / 2 + f * 26, y = player.y + player.h * 0.42;
		sparks(x, y, f, -0.2, 12, '#cfe6ff', 6, 1.8); ring(x, y, 40, '#bcd4ff', 3, 12);
	});
	MM.on('clash', function(p){
		sparks(p.x, p.y, 0, -1, 30, '#ffffff', 8, Math.PI * 2); sparks(p.x, p.y, 0, -1, 14, '#ffe08a', 6, Math.PI * 2);
		ring(p.x, p.y, 96, '#ffffff', 6, 20); ring(p.x, p.y, 54, '#ffe08a', 3, 14);
		MM._flash = 6;
	});
	MM.on('parry', function(){ ring(player.x + player.w / 2, player.y + player.h * 0.45, 84, '#bfe8ff', 4, 18); MM._flash = Math.max(MM._flash, 4); });
	MM.on('guardBreak', function(){
		const x = player.x + player.w / 2 + (player.facing || 1) * 22, y = player.y + player.h * 0.45;
		sparks(x, y, 0, -1, 20, '#9fd0ff', 6, Math.PI * 2); ring(x, y, 64, '#ff6a6a', 4, 16);
	});
	MM.on('perfectDodge', function(){ ring(player.x + player.w / 2, player.y + player.h * 0.45, 60, '#bfe8ff', 3, 14); });

	const hud1 = MM.paintHud;
	MM.paintHud = function(ctx){
		if(typeof camera !== 'undefined' && typeof player !== 'undefined' && this.active){
			const cx = camera.x, cy = camera.y;
			ctx.save(); ctx.globalCompositeOperation = 'lighter';
			// rings
			for(let i = FX.length - 1; i >= 0; i--){
				const r = FX[i]; r.t++;
				if(r.t > r.life){ FX.splice(i, 1); continue; }
				const u = r.t / r.life;
				ctx.globalAlpha = 1 - u; ctx.strokeStyle = r.color; ctx.lineWidth = r.w * (1 - u * 0.6);
				ctx.beginPath(); ctx.arc(r.x - cx, r.y - cy, 6 + r.max * (1 - (1 - u) * (1 - u)), 0, Math.PI * 2); ctx.stroke();
			}
			ctx.globalAlpha = 1;
			// hyper armour: a gold shimmer over you while the heavy swings
			const d = this.atk && this.atk.def;
			if(d && d.armor && (this.phase === 'startup' || this.phase === 'active')){
				const px = player.x + player.w / 2 - cx, py = player.y + player.h / 2 - cy, pulse = 0.6 + 0.4 * Math.sin(this.frame * 0.6);
				const g = ctx.createRadialGradient(px, py, 6, px, py, player.h * 0.9);
				g.addColorStop(0, 'rgba(255,214,120,' + (0.28 * pulse).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,170,60,0)');
				ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, player.h * 0.9, 0, Math.PI * 2); ctx.fill();
			}
			// a heavy winding up (held, or in its startup): a glint on the blade that grows, light gathering into it
			const tip = this.swordTip;
			const winding = this.heavyCharge > 0 || (d && d._heavy && this.phase === 'startup');
			if(winding && tip){
				const u = this.heavyCharge > 0 ? this.heavyCharge / D.chargeMax : 1, tx = tip.x - cx, ty = tip.y - cy;
				const g = 4 + 12 * u + 3 * Math.sin(this.frame * 0.9);
				ctx.strokeStyle = u >= 1 ? '#fff6d6' : 'rgba(255,226,160,0.85)'; ctx.lineWidth = u >= 1 ? 2.5 : 1.6;
				ctx.beginPath(); ctx.moveTo(tx - g, ty); ctx.lineTo(tx + g, ty); ctx.moveTo(tx, ty - g); ctx.lineTo(tx, ty + g);
				ctx.moveTo(tx - g * 0.45, ty - g * 0.45); ctx.lineTo(tx + g * 0.45, ty + g * 0.45); ctx.moveTo(tx - g * 0.45, ty + g * 0.45); ctx.lineTo(tx + g * 0.45, ty - g * 0.45); ctx.stroke();
				if(this.heavyCharge > 0 && this.frame % 2 === 0 && typeof particles !== 'undefined'){
					const a = Math.random() * Math.PI * 2, r = 34 + Math.random() * 16;
					particles.push({ x: tip.x + Math.cos(a) * r, y: tip.y + Math.sin(a) * r, vx: -Math.cos(a) * r / 9, vy: -Math.sin(a) * r / 9, life: 9, color: '#ffe2a0' });
				}
				if(this.heavyCharge >= D.chargeMax && !this._fullRang){ this._fullRang = true; ring(tip.x, tip.y, 40, '#fff6d6', 3, 12); }
			}
			if(!(this.heavyCharge > 0)) this._fullRang = false;
			ctx.restore();
			// a clash flashes the whole screen for a moment
			if(this._flash > 0){ ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(255,255,255,' + (0.05 * this._flash).toFixed(3) + ')'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); this._flash--; }
		}
		hud1.call(this, ctx);
	};
})();
