/*
 * MELEE FLOW — what makes a fight up close worth taking (on top of melee-combat.js and melee-duel.js).
 * -------------------------------------------------------------------------
 *   STAMINA      you always have it (a bar under your mana, weapon or not). Strength raises it: +1.6 max and
 *                +0.4% regen per point (200 base, refills in about 3 s). Dashing spends it whatever you hold.
 *   FLOW         every melee hit builds Flow (a riposte, backstab, tempo or juggle builds more). Flow makes your blows
 *                up to +35% stronger and, past half, your swings come out faster. It drains away if you stop hitting.
 *   FINISHER     at full Flow your next charged heavy is a FINISHER: a far bigger blow and a shockwave around you that
 *                staggers everything small, breaks the big ones, and spends the Flow.
 *   SLASHING     any swing cuts enemy bolts out of the air (melee-combat deflects them); the cutting edge is wider now, and a
 *                bolt met on the first frames of a swing is a PERFECT slash: it flies back twice as hard.
 *   JUGGLES      an Uppercut (W + attack) launches smaller foes; every air hit on a launched foe pops it higher and keeps you
 *                aloft, so a combo can stay in the air. A Plunge (S + attack in the air) on a juggled foe SLAMS it into the
 *                ground with a shockwave.
 *   VARIETY      light swings alternate between a high cut, a rising cut and a thrust; heavies step in and finishers leap.
 *   POWER        melee damage is tuned by meleeMul.
 */
(function(){
	'use strict';
	const MM = window.MeleeMode;
	if(!MM || !MM.M || !MM.duel) return;
	const D = MM.duel, emit = MM.emit, TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
	const say = (x, y, text, color) => { if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color }); };
	const spark = (x, y, n, cols, sp) => { if(typeof particles === 'undefined') return; for(let i = 0; i < n; i++){ const a = Math.random() * TAU, v = (sp || 5) * (0.4 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 14 + Math.random() * 12, color: cols[i % cols.length] }); } };
	const pc = () => ({ x: player.x + player.w / 2, y: player.y + player.h / 2 });
	const cx = (en) => en.x + en.w / 2, cy = (en) => en.y + en.h / 2;

	const F = {
		meleeMul: 1.08,      // melee overall: +30% over the previous 0.83
		flowMax: 100, flowLight: 8, flowHeavy: 15, flowBonus: 6, flowDecayDelay: 110, flowDecay: 0.45,
		flowDmg: 0.35, flowFast: 0.82,
		finisherMul: 2.4, shockR: 175, shockDmg: 0.85,
		juggleT: 100, jugglePop: -8.5, jugGrav: 0.42,
		slashPad: 22, perfectFrames: 3,
	};
	MM.flowCfg = F;
	Object.assign(MM, { flow: 0, flowT: 0, finisherReady: false, juggles: 0, swingVar: 0 });

	/* ---------------- stamina: Strength raises it; it is always there ---------------- */
	const strength = () => { try { return Math.max(0, (typeof stats !== 'undefined' && stats && stats.strength) || 0); } catch(e){ return 0; } };
	function refreshStamina(){
		const s = strength();
		D.stamMax = Math.round(200 + s * 1.6);      // doubled: 200 base, +1.6 per Strength point
		D.regen = (68 / 60) * (1 + s * 0.004);      // and twice the refill, so a full bar still takes the same ~3 s
		if(MM.stam > D.stamMax) MM.stam = D.stamMax;
	}
	let hudEls = null;
	function staminaHud(){
		if(typeof document === 'undefined') return;
		if(!hudEls){
			const anchor = document.getElementById('manaWrap'); if(!anchor) return;
			const row = document.createElement('div'); row.id = 'staminaWrap'; row.className = 'sp-row';
			row.innerHTML = '<span class="sp-ic">⚡</span><div id="staminaBarBg" class="sp-bar thin"><div id="staminaBarFill" class="sp-fill" style="width:100%;background:linear-gradient(90deg,#b8860b,#ffd36b 70%,#fff1b0)"></div><div id="flowBarFill" style="position:absolute;left:0;bottom:0;height:3px;width:0%;background:linear-gradient(90deg,#7a5cff,#c9a8ff);box-shadow:0 0 6px #b48cff"></div><div id="staminaText" class="sp-txt">Stamina 100 / 100</div></div>';
			row.querySelector('.sp-ic').textContent = '🏃';
			anchor.parentNode.insertBefore(row, anchor.nextSibling);
			hudEls = { fill: row.querySelector('#staminaBarFill'), flow: row.querySelector('#flowBarFill'), text: row.querySelector('#staminaText'), last: '' };
		}
		const u = clamp(MM.stam / D.stamMax, 0, 1), fu = clamp(MM.flow / F.flowMax, 0, 1);
		const key = Math.round(u * 200) + '|' + Math.round(fu * 100) + '|' + D.stamMax + '|' + (MM.exhausted() ? 1 : 0) + (MM.finisherReady ? 1 : 0);
		if(key === hudEls.last) return;
		hudEls.last = key;
		hudEls.fill.style.width = (u * 100).toFixed(1) + '%';
		hudEls.fill.style.filter = MM.exhausted() ? 'hue-rotate(-40deg) saturate(1.6)' : 'none';
		hudEls.flow.style.width = (fu * 100).toFixed(0) + '%';
		hudEls.text.textContent = 'Stamina ' + Math.max(0, Math.round(MM.stam)) + ' / ' + D.stamMax + (MM.finisherReady ? '  ·  FINISHER READY' : fu > 0.02 ? '  ·  Flow ' + Math.round(fu * 100) + '%' : '');
	}

	/* ---------------- each frame ---------------- */
	const tick0 = MM.tickTimers;
	MM.tickTimers = function(){
		tick0.call(this);
		if(this.frame % 30 === 0) refreshStamina();
		if(this.hitstop > 0) return;
		if(this.kbDampT > 0) this.kbDampT--;
		if(this.flowT > 0) this.flowT--;
		else if(this.flow > 0 && !this.finisherReady) this.flow = Math.max(0, this.flow - F.flowDecay);
		else if(this.finisherReady && this.flowT <= 0){ this.flowHold = (this.flowHold || 0) + 1; if(this.flowHold > 360){ this.finisherReady = false; this.flow = 70; this.flowHold = 0; } }
		if(this.frame % 6 === 0) staminaHud();
	};

	/* ---------------- Flow ---------------- */
	function addFlow(n){
		if(MM.finisherReady) { MM.flowT = F.flowDecayDelay; MM.flowHold = 0; return; }
		MM.flow = Math.min(F.flowMax, MM.flow + n);
		MM.flowT = F.flowDecayDelay;
		if(MM.flow >= F.flowMax){
			MM.finisherReady = true; MM.flowHold = 0;
			say(player.x + player.w / 2, player.y - 46, 'FINISHER READY — hold attack', '#c9a8ff');
			spark(player.x + player.w / 2, player.y + player.h / 2, 16, ['#c9a8ff', '#ffffff', '#7a5cff'], 5);
		}
	}
	MM.addFlow = addFlow;

	/* every melee blow: the base buff, Flow's bonus */
	MM.damageListeners.unshift(function(ev){
		if(ev.source !== player || !ev.target || ev.attackType === 'parry') return;
		ev.amount *= F.meleeMul * (1 + F.flowDmg * clamp(MM.flow / F.flowMax, 0, 1)) * (window.PlayerLevel ? PlayerLevel.dmgMul() : 1);      // your level scales along the enemy damage curve
	});

	MM.on('attackHit', function(p){
		const ev = p.event || {}, en = p.target, def = MM.atk && MM.atk.def;
		if(!en || ev.art) return;
		let n = (def && (def._heavy || def.attackType === 'heavy' || def.attackType === 'downward')) ? F.flowHeavy : F.flowLight;
		if(ev.riposte || ev.backstab || (def && def._tempo) || ev.broken) n += F.flowBonus;
		// juggles: an air hit on a launched foe pops it higher and keeps you up with it
		const air = !player.onGround;
		if(en._juggleT > 0 && air && !isBossy(en)){
			if(def && (def.attackType === 'downward' || def.plunge)){ slamDown(en); n += F.flowBonus; }
			else {
				en._kbVy = F.jugglePop; en._kbVx = (player.facing || 1) * 2.5; en._kbTimer = 12;
				en.stunTimer = Math.max(en.stunTimer || 0, 30); en._juggleT = F.juggleT;
				player.vy = Math.min(player.vy, -3.4);
				MM.juggles++; n += 3;
				if(MM.juggles >= 2) say(cx(en), en.y - 30, 'AIR ×' + MM.juggles, '#9fe6ff');
			}
		}
		addFlow(n);
	});
	MM.on('enemyLaunch', function(p){ const en = p && p.target; if(en && !isBossy(en)){ en._juggleT = F.juggleT; MM.juggles = 0; en.stunTimer = Math.max(en.stunTimer || 0, 34); } });
	MM.on('land', function(){ MM.juggles = 0; });
	MM.on('parry', function(){ addFlow(12); });
	MM.on('perfectDodge', function(){ addFlow(10); });
	MM.on('deflect', function(){ addFlow(4); });

	const isBossy = (en) => MM.poiseOf(en) >= 12;

	/* ---------------- attack variety, speed from Flow, the finisher ---------------- */
	/* three ways to throw a light swing: the motor's own high cut, a rising cut, a thrust */
	const VARIANTS = {
		rise: { windup:{lean:0.25, head:0.12, armF:1.75, armB:0.6, legF:0.5, legB:-0.3, sword:0.45, shift:-3, crouch:4},
		        strike:{lean:-0.45, head:-0.18, armF:-2.1, armB:-1.1, legF:-0.55, legB:0.7, sword:-0.35, shift:6, crouch:0},
		        follow:{lean:-0.15, head:-0.05, armF:-1.45, armB:-0.35, legF:-0.2, legB:0.25, sword:-0.1, shift:2, crouch:0} },
		thrust: { windup:{lean:-0.3, head:-0.06, armF:0.35, armB:0.9, legF:-0.35, legB:0.45, sword:0.05, shift:-6, crouch:2},
		          strike:{lean:0.42, head:0.08, armF:1.52, armB:-0.6, legF:0.6, legB:-0.6, sword:0.02, shift:11, crouch:0},
		          follow:{lean:0.2, head:0.04, armF:1.45, armB:-0.2, legF:0.3, legB:-0.2, sword:0.05, shift:5, crouch:0} }
	};
	/* runs after the motor and the duel layer have built the swing (the duel layer marks heavies after the motor's own start) */
	const begin1 = MM.beginAttack;
	MM.beginAttack = function(kind, opts){
		const prev = this.atk;
		begin1.call(this, kind, opts);
		if(this.atk && this.atk !== prev) shapeSwing(this.atk.def);
	};
	function shapeSwing(def){
		if(!def || def._flowSeen) return;
		def._flowSeen = true;
		const key = def._key || def.id, art = /^special/.test(def.id || '');
		if(art) return;
		// light swings rotate through three shapes (and the reach / lunge that suits each)
		if(!def.authored && (key === 'g1' || key === 'g2' || key === 'nair' || key === 'nair1')){      // (the reworked weapons draw each move themselves)
			const v = MM.swingVar++ % 3;
			if(v === 1 && def.poses){ def.poses = VARIANTS.rise; def.knockback = Object.assign({}, def.knockback, { y: (def.knockback.y || 0) - 3 }); def.hitbox = Object.assign({}, def.hitbox, { oy: (def.hitbox.oy || 0) - 10, h: (def.hitbox.h || 30) + 14 }); }
			else if(v === 2 && def.poses){ def.poses = VARIANTS.thrust; def.lunge = (def.lunge || 0) + 3; def.hitbox = Object.assign({}, def.hitbox, { ox: (def.hitbox.ox || 30) + 12, w: (def.hitbox.w || 50) + 18, h: Math.max(20, (def.hitbox.h || 30) - 8) }); }
		}
		// Flow past half: swings come out faster
		if(MM.flow >= F.flowMax * 0.5 || MM.finisherReady){
			def.startup = Math.max(2, Math.round(def.startup * F.flowFast));
			def.recovery = Math.max(3, Math.round(def.recovery * F.flowFast));
		}
		// heavies step in; on the ground they hop forward a little
		if(def._heavy && player.onGround){ player.launchVx = (player.launchVx || 0) + (player.facing || 1) * 4.5; }
		// the FINISHER: a full-Flow charged heavy
		if(def._heavy && MM.finisherReady){
			MM.finisherReady = false; MM.flow = 0; MM.flowHold = 0;
			def._finisher = true;
			def.name = 'FINISHER';
			def.damage = Math.round(def.damage * F.finisherMul);
			def.poiseDamage = (def.poiseDamage || 1) + 6;
			def.hitstop = (def.hitstop || 4) + 4;
			def.armor = true;
			def.hitbox = Object.assign({}, def.hitbox, { w: (def.hitbox.w || 60) * 1.4, h: (def.hitbox.h || 44) * 1.25 });
			if(player.onGround){ player.vy = -7.5; player.onGround = false; }
			player.launchVx = (player.launchVx || 0) + (player.facing || 1) * 6;
			MM.strikeInv = Math.max(MM.strikeInv || 0, def.startup + def.active + 4);
			say(player.x + player.w / 2, player.y - 40, 'FINISHER', '#e0ccff');
		}
	}
	MM.on('attackSwing', function(){
		const def = MM.atk && MM.atk.def;
		if(def && def._finisher && !def._shocked){ def._shocked = true; shockwave(player.x + player.w / 2 + (player.facing || 1) * 30, player.y + player.h, F.shockR, def.damage * F.shockDmg, true); }
	});

	/* a ring of force from (x, y): it hurts everything in reach, staggers what is small, breaks what is big */
	function shockwave(x, y, R, dmg, finisher){
		fxList.push({ kind: 'shock', x, y, R, t: 0, life: 22, col: finisher ? '200,168,255' : '255,214,140' });
		if(typeof shakeScreen === 'function') shakeScreen(finisher ? 12 : 8, finisher ? 18 : 12);
		spark(x, y - 6, finisher ? 30 : 18, finisher ? ['#e0ccff', '#ffffff', '#9a7aff'] : ['#ffe0a0', '#ffffff', '#b88a4a'], 7);
		MM.hitstop = Math.max(MM.hitstop, finisher ? 10 : 6);
		const list = MM.targets();
		for(const en of list){
			if(!en || en.dead || en._pvpProxy) continue;
			const d = Math.hypot(cx(en) - x, (en.y + en.h) - y);
			if(d > R + Math.max(en.w, en.h) * 0.5) continue;
			strikeWith(en, dmg * (1 - 0.4 * clamp(d / R, 0, 1)), { attackType: 'heavy', poiseDamage: finisher ? 10 : 6, knockback: { x: 9, y: -6, duration: 16 }, name: finisher ? 'Finisher Shockwave' : 'Slam' });
			if(!isBossy(en)) en.stunTimer = Math.max(en.stunTimer || 0, finisher ? 70 : 40);
			else MM.addBreak(en, { poiseDamage: finisher ? 18 : 8, attackType: 'heavy' }, MM.poiseOf(en));
		}
	}
	/* a blow that is not a swing (shockwaves) through the same pipeline as one */
	function strikeWith(en, amount, o){
		const dir = Math.sign(cx(en) - (player.x + player.w / 2)) || (player.facing || 1);
		const ev = { source: player, target: en, amount, direction: dir, knockback: o.knockback || { x: 6, y: -3, duration: 12 }, hitstun: 12,
			attackType: o.attackType || 'heavy', attackId: 'flow', weaponId: MM.weapon ? (MM.weapon() || {}).id : 'sword', poiseDamage: o.poiseDamage || 4,
			tags: ['physical', 'melee', 'flow'], name: o.name || 'Strike', flow: true };
		for(let i = 0; i < MM.damageListeners.length; i++){ try { MM.damageListeners[i](ev); } catch(err){ console.error(err); } }
		if(o.exact != null) ev.amount = o.exact;
		MM.applyReaction(en, ev, Math.max(0, ev.amount));
		en.flash = Math.max(en.flash || 0, 10);
		say(cx(en), en.y - 12, Math.round(ev.amount) + '', o.color || '#ffd27a');
		return ev;
	}

	/* ---------------- juggles: launched foes fall under gravity, a plunge slams them ---------------- */
	function slamDown(en){
		en._juggleT = 0; en._slamming = true;
		en._kbVy = 18; en._kbVx = 0; en._kbTimer = 14;
		en.stunTimer = Math.max(en.stunTimer || 0, 40);
		say(cx(en), en.y - 30, 'SLAM', '#ffd27a');
	}
	function updateJuggles(){
		if(typeof enemies === 'undefined' || typeof moveEntityTile !== 'function') return;
		for(const en of enemies){
			if(!en || en.dead) continue;
			if(en._slamming && (en._kbTimer || 0) <= 0){
				// it hit the ground (or the slam ran out): a shockwave where it landed
				en._slamming = false;
				shockwave(cx(en), en.y + en.h, 110, 46 * F.meleeMul, false);
				continue;
			}
			if(!(en._juggleT > 0)) continue;
			en._juggleT--;
			if(en.typeDef && en.typeDef.flies){ continue; }
			if((en._kbTimer || 0) > 0) continue;
			// a launched foe falls (slowly while you keep hitting it) and stays dazed until it lands
			en.vx = (en.vx || 0) * 0.9;
			en.vy = Math.min(9, (en.vy || 0) + F.jugGrav);
			en.onGround = false;
			moveEntityTile(en);
			if(en.onGround){ en._juggleT = 0; en.stunTimer = Math.max(en.stunTimer || 0, 12); }
			else en.stunTimer = Math.max(en.stunTimer || 0, 3);
		}
	}

	/* ---------------- slashing bolts: a wider cutting edge, perfect slashes ---------------- */
	const defl0 = MM.deflectProjectiles;
	MM.deflectProjectiles = function(boxes){
		const pad = F.slashPad;
		const wide = boxes.map(b => ({ x: b.x - pad * 0.5, y: b.y - pad, w: b.w + pad * 1.5, h: b.h + pad * 2 }));
		const before = new Set();
		let list = null; try { list = this.foreignProjectiles ? this.foreignProjectiles() : null; } catch(e){}
		if(list) for(const p of list) if(p && p._meleeDeflect === (this.atk && this.atk.id)) before.add(p);
		defl0.call(this, wide);
		if(!list || !this.atk) return;
		const early = this.atk.t - this.atk.def.startup <= F.perfectFrames;
		for(const p of list){
			if(!p || before.has(p) || p._meleeDeflect !== this.atk.id || p._flowSlashed) continue;
			p._flowSlashed = true;
			if(early){
				p.vx *= 1.6; p.vy *= 1.6;
				if(p.power != null) p.power = Math.round(p.power * 1.6); else if(p.damage != null) p.damage = Math.round(p.damage * 1.6);
				say(p.x, p.y - 22, 'PERFECT SLASH', '#ffffff');
				this.hitstop = Math.max(this.hitstop, 6);
				addFlow(6);
				this.spend(-6);
			} else this.spend(2);
			fxList.push({ kind: 'cut', x: p.x, y: p.y, a: Math.atan2(p.vy, p.vx) + Math.PI / 2, t: 0, life: 12 });
		}
	};

	/* ---------------- drawing: shockwaves and cuts ---------------- */
	const fxList = [];
	const hud0 = MM.paintHud;
	MM.paintHud = function(ctx){
		hud0.call(this, ctx);
		if(typeof camera === 'undefined' || typeof player === 'undefined') return;
		ctx.save();
		for(let i = fxList.length - 1; i >= 0; i--){
			const o = fxList[i]; o.t++;
			if(o.t > o.life){ fxList.splice(i, 1); continue; }
			const u = o.t / o.life, k = 1 - u, x = o.x - camera.x, y = o.y - camera.y;
			ctx.globalCompositeOperation = 'lighter';
			if(o.kind === 'shock'){
				const r = 12 + o.R * (1 - (1 - u) * (1 - u));
				ctx.strokeStyle = 'rgba(' + o.col + ',' + (0.85 * k) + ')'; ctx.lineWidth = 6 * k + 1;
				ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.28, 0, 0, TAU); ctx.stroke();
				ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * k) + ')'; ctx.lineWidth = 2 * k + 0.5; ctx.stroke();
				const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + o.col + ',' + (0.25 * k) + ')'); g.addColorStop(1, 'rgba(' + o.col + ',0)');
				ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.28, 0, 0, TAU); ctx.fill();
			} else if(o.kind === 'cut'){
				const L = 26 * (0.6 + 0.4 * u);
				ctx.strokeStyle = 'rgba(255,255,255,' + k + ')'; ctx.lineWidth = 3 * k + 0.5;
				ctx.beginPath(); ctx.moveTo(x - Math.cos(o.a) * L, y - Math.sin(o.a) * L); ctx.lineTo(x + Math.cos(o.a) * L, y + Math.sin(o.a) * L); ctx.stroke();
			}
		}
		ctx.globalCompositeOperation = 'source-over';
		// the finisher, charged and ready: a violet halo on you
		if(this.finisherReady){
			const x = player.x + player.w / 2 - camera.x, y = player.y + player.h * 0.45 - camera.y;
			ctx.globalCompositeOperation = 'lighter';
			const g = ctx.createRadialGradient(x, y, 4, x, y, 46); g.addColorStop(0, 'rgba(180,140,255,' + (0.18 + 0.1 * Math.sin(this.frame * 0.2)) + ')'); g.addColorStop(1, 'rgba(120,90,255,0)');
			ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 46, 0, TAU); ctx.fill();
		}
		ctx.restore();
	};

	/* ---------------- the update hook (juggles) ---------------- */
	function install(){
		if(typeof window.update !== 'function' || window.update._flow) return;
		const up0 = window.update;
		const w = function(){ up0.apply(this, arguments); try { updateJuggles(); } catch(e){ console.error(e); } };
		w._flow = true;
		window.update = w;
		try { update = w; } catch(e){}
	}
	if(document.readyState === 'complete') install(); else addEventListener('load', install);
	refreshStamina();
})();
