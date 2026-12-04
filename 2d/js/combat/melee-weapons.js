/*
 * Melee weapon attack sets.
 * A weapon is an attack set. The player motor only asks for g1 / nair / up / down / special.
 * Differences are range, speed, movement, hitbox shape, knockback, recovery, and air control.
 */
(function(){
	'use strict';

	function pose(o){
		return {
			lean:o.lean||0, head:o.head||0, hat:o.hat||0,
			armF:o.armF||0, armB:o.armB||0,
			legF:o.legF||0, legB:o.legB||0,
			sword:o.sword||0, shift:o.shift||0, crouch:o.crouch||0
		};
	}
	function trio(w, s, f){ return { windup:pose(w), strike:pose(s), follow:pose(f) }; }

	const SLASH = trio(
		{lean:-0.32, head:-0.08, armF:-2.15, armB:0.4, legF:-0.25, legB:0.35, sword:-0.15, shift:-3, crouch:1},
		{lean:0.38, head:0.06, armF:1.2, armB:-0.2, legF:0.5, legB:-0.4, sword:0.15, shift:6, crouch:0},
		{lean:0.12, head:0.02, armF:1.85, armB:0.15, legF:0.2, legB:-0.1, sword:0.3, shift:2, crouch:0}
	);
	const CROSS = trio(
		{lean:0.24, head:0.12, armF:2.05, armB:0.9, legF:0.35, legB:-0.45, sword:0.4, shift:-2, crouch:2},
		{lean:-0.4, head:-0.1, armF:-0.95, armB:-0.7, legF:-0.4, legB:0.55, sword:-0.25, shift:6, crouch:0},
		{lean:-0.12, head:-0.02, armF:-1.7, armB:-0.2, legF:-0.15, legB:0.2, sword:-0.1, shift:3, crouch:0}
	);
	const HEAVY = trio(
		{lean:-0.62, head:-0.22, armF:-2.8, armB:-1.5, legF:-0.5, legB:0.65, sword:-0.55, shift:-6, crouch:4},
		{lean:0.7, head:0.2, armF:1.9, armB:0.9, legF:0.8, legB:-0.8, sword:0.5, shift:8, crouch:3},
		{lean:0.28, head:0.06, armF:2.3, armB:0.35, legF:0.3, legB:-0.3, sword:0.2, shift:2, crouch:3}
	);
	const THRUST = trio(
		{lean:-0.08, head:0.02, armF:0.35, armB:-0.8, legF:-0.15, legB:0.2, sword:0.15, shift:-2, crouch:1},
		{lean:0.55, head:0.12, armF:1.55, armB:-1.4, legF:0.85, legB:-0.7, sword:0.05, shift:8, crouch:0},
		{lean:0.28, head:0.04, armF:1.4, armB:-0.6, legF:0.4, legB:-0.25, sword:0, shift:3, crouch:0}
	);
	const UPPER = trio(
		{lean:0.22, head:0.12, armF:1.7, armB:0.5, legF:0.55, legB:-0.2, sword:0.45, shift:-2, crouch:5},
		{lean:-0.55, head:-0.24, armF:-2.4, armB:-1.3, legF:-0.75, legB:0.9, sword:-0.35, shift:2, crouch:0},
		{lean:-0.16, head:-0.06, armF:-1.45, armB:-0.35, legF:-0.2, legB:0.25, sword:-0.1, shift:0, crouch:0}
	);
	const DOWN = trio(
		{lean:-0.4, head:-0.12, armF:-2.3, armB:-1.15, legF:-0.2, legB:0.4, sword:-0.65, shift:0, crouch:0},
		{lean:0.62, head:0.22, armF:2.2, armB:1.15, legF:0.9, legB:-0.15, sword:0.75, shift:2, crouch:0},
		{lean:0.2, head:0.04, armF:1.35, armB:0.35, legF:0.25, legB:0.1, sword:0.15, shift:0, crouch:0}
	);
	const PUNCH = trio(
		{lean:-0.12, head:0.04, armF:-0.55, armB:0.85, legF:-0.15, legB:0.25, sword:0, shift:-1, crouch:1},
		{lean:0.42, head:0.1, armF:1.55, armB:-1.15, legF:0.45, legB:-0.35, sword:0.05, shift:5, crouch:0},
		{lean:0.12, head:0.02, armF:1.15, armB:-0.3, legF:0.15, legB:-0.05, sword:0, shift:1, crouch:0}
	);
	const COMPACT = trio(
		{lean:-0.16, head:-0.04, armF:-1.35, armB:0.7, legF:-0.2, legB:0.25, sword:-0.1, shift:-1, crouch:1},
		{lean:0.22, head:0.04, armF:0.85, armB:-0.55, legF:0.3, legB:-0.25, sword:0.1, shift:4, crouch:0},
		{lean:0.06, head:0, armF:1.15, armB:0.1, legF:0.1, legB:-0.05, sword:0.05, shift:1, crouch:0}
	);
	const BACKSTEP = trio(
		{lean:-0.35, head:-0.1, armF:-1.7, armB:1.1, legF:-0.55, legB:0.2, sword:-0.2, shift:-8, crouch:2},
		{lean:0.48, head:0.1, armF:1.35, armB:-0.4, legF:0.7, legB:-0.6, sword:0.15, shift:7, crouch:0},
		{lean:0.16, head:0.02, armF:1.6, armB:0.1, legF:0.2, legB:-0.15, sword:0.1, shift:2, crouch:0}
	);
	const SPIN = trio(
		{lean:-0.7, head:-0.16, armF:-2.4, armB:-1.6, legF:-0.4, legB:0.55, sword:-0.4, shift:-2, crouch:1},
		{lean:0.85, head:0.2, armF:2.1, armB:1.5, legF:0.65, legB:-0.7, sword:0.45, shift:4, crouch:0},
		{lean:0.2, head:0.04, armF:2.5, armB:0.4, legF:0.2, legB:-0.2, sword:0.15, shift:1, crouch:1}
	);
	const OVERHEAD = trio(
		{lean:-0.15, head:-0.3, armF:-2.95, armB:-1.8, legF:-0.2, legB:0.35, sword:-0.8, shift:0, crouch:2},
		{lean:0.85, head:0.28, armF:2.35, armB:1.3, legF:0.9, legB:-0.45, sword:0.7, shift:2, crouch:8},
		{lean:0.4, head:0.08, armF:1.7, armB:0.5, legF:0.3, legB:-0.1, sword:0.2, shift:0, crouch:5}
	);
	const VAULT = trio(
		{lean:0.35, head:0.1, armF:1.9, armB:0.4, legF:0.7, legB:-0.2, sword:0.6, shift:1, crouch:5},
		{lean:-0.65, head:-0.2, armF:-1.2, armB:-1.6, legF:-0.8, legB:0.9, sword:-0.4, shift:4, crouch:-4},
		{lean:-0.2, head:-0.06, armF:-0.4, armB:-0.5, legF:-0.2, legB:0.35, sword:-0.1, shift:2, crouch:-2}
	);
	const WIDE = trio(
		{lean:-0.45, head:-0.1, armF:-2.35, armB:-0.4, legF:-0.35, legB:0.45, sword:-0.25, shift:-3, crouch:1},
		{lean:0.55, head:0.12, armF:1.55, armB:0.7, legF:0.55, legB:-0.5, sword:0.3, shift:5, crouch:0},
		{lean:0.18, head:0.04, armF:2.15, armB:0.25, legF:0.2, legB:-0.15, sword:0.15, shift:2, crouch:0}
	);

	const LOW = trio(
		{lean:-0.3, head:-0.04, armF:-1.6, armB:0.6, legF:-0.5, legB:0.6, sword:-0.3, shift:-3, crouch:9},
		{lean:0.5, head:0.1, armF:1.05, armB:-0.4, legF:0.85, legB:-0.75, sword:0.55, shift:9, crouch:11},
		{lean:0.25, head:0.04, armF:1.4, armB:0.05, legF:0.4, legB:-0.35, sword:0.4, shift:3, crouch:7}
	);
	const RAM = trio(
		{lean:-0.25, head:0, armF:0.6, armB:0.9, legF:-0.4, legB:0.5, sword:0.1, shift:-5, crouch:4},
		{lean:0.75, head:0.25, armF:1.1, armB:1.2, legF:0.95, legB:-0.85, sword:0.2, shift:12, crouch:2},
		{lean:0.4, head:0.1, armF:1.0, armB:0.8, legF:0.5, legB:-0.4, sword:0.15, shift:5, crouch:1}
	);
	function A(o){
		const a = {
			id:o.id, name:o.name, next:o.next||null,
			ground:!!o.ground, aerial:!!o.aerial,
			attackType:o.type||'light', poiseDamage:o.poise||1,
			startup:o.su, active:o.ac, cancel:o.ca, recovery:o.re, missRecovery:o.miss==null?3:o.miss,
			damage:o.dmg, hitstop:o.stop==null?2:o.stop, hitstun:o.stun==null?8:o.stun,
			knockback:{x:o.kx==null?5:o.kx, y:o.ky==null?-1.2:o.ky, duration:o.kd==null?10:o.kd},
			windup:o.wind==null?-0.5:o.wind, lunge:o.lunge==null?3:o.lunge,
			canTurn:!!o.turn, canJumpCancel:o.jump!==false, canDashCancel:o.dash!==false, canAttackCancel:o.chain!==false,
			hitbox:{ox:o.ox, oy:o.oy||0, w:o.w, h:o.h},
			fx:o.fx||'arc',
			poses:o.poses||SLASH
		};
		if(o.plunge) a.plunge = o.plunge;
		if(o.hop) a.hop = o.hop;
		if(o.pull) a.pull = o.pull;
		if(o.pullPower) a.pullPower = o.pullPower;
		if(o.pulses){ a.pulses = o.pulses; a.pulseEvery = o.every||3; }
		if(o.steer!=null) a.steer = o.steer;
		if(o.chargeable) a.chargeable = true;
		if(o.interrupt) a.interrupt = true;
		if(o.bounce) a.bounce = true;
		if(o.motion) a.motion = o.motion;
		// the reworked weapons (sword, greatsword, hammer): every move has a job
		if(o.role) a.role = o.role;          // light · ender · heavy · trip · launch · air · plunge · dash
		if(o.wave) a.wave = o.wave;          // a ground shockwave when the blow comes down: {r, mul, side:'front'|'both'}
		if(o.ender) a.ender = true;          // the last hit of the combo: a crit when the chain before it connected
		if(o.auth) a.authored = true;        // strikes where it is drawn, not toward the cursor
		if(o.armor) a.armor = true;          // does not flinch while it swings
		return a;
	}
	function weapon(o){
		return {
			id:o.id, name:o.name, type:o.id, style:o.style||o.id,
			reach:1, attackSpeed:1,
			airControl:o.air, attackSteer:o.steer,
			chargeSpecial:!!o.charge,
			fxColor:o.color,
			moves:o.moves,
			attacks:Object.keys(o.moves)
		};
	}

	/* SWORD — the all-rounder. Every move has a job:
	   tap ×3  Slash → Backhand → Lunging Cleave (the ender crits if the two before it landed, and sends small foes flying)
	   hold    Rising Overhead: breaks guards, launches small foes, staggers big ones
	   S       Low Sweep: trips anything low or small (serpents, spiders, crawlers) — a tripped foe takes +30%
	   W       Rising Slash: launches and carries you up with it for an air combo
	   air     Air Slash ×2 · W Sky Cut · S Plunge (a shockwave where you land)
	   dash    Piercing Dash: through them, untouchable, ×1.5 right after a parry or a perfect dodge
	   R       Cleave */
	const sword = weapon({
		id:'sword', name:'Apprentice Blade', style:'sword', air:0.86, steer:0.3, color:'#e7eef8',
		moves:{
			g1: A({id:'g1', name:'Slash', next:'g2', ground:1, type:'light', role:'light', poise:2, su:4, ac:5, ca:7, re:7, miss:3, dmg:205, stop:3, stun:16, kx:3.5, ky:-1, kd:10, wind:-0.6, lunge:4.2, turn:1, auth:1, ox:34, oy:-4, w:64, h:48, fx:'arc', poses:SLASH}),
			g2: A({id:'g2', name:'Backhand', next:'g3', ground:1, type:'light', role:'light', poise:2, su:4, ac:5, ca:7, re:8, miss:3, dmg:220, stop:3, stun:16, kx:4, ky:-1.4, kd:10, wind:-0.4, lunge:4.8, auth:1, ox:36, oy:0, w:66, h:50, fx:'arc', poses:CROSS}),
			g3: A({id:'g3', name:'Lunging Cleave', ground:1, type:'heavy', role:'ender', ender:1, poise:6, su:7, ac:6, ca:6, re:13, miss:5, dmg:330, stop:8, stun:30, kx:14, ky:-5, kd:18, wind:-1.2, lunge:10, jump:0, chain:0, auth:1, ox:42, oy:-4, w:86, h:62, fx:'cleave', poses:HEAVY}),
			hold: A({id:'hold', name:'Rising Overhead', ground:1, type:'heavy', role:'heavy', poise:7, su:9, ac:6, ca:5, re:15, miss:6, dmg:310, stop:10, stun:36, kx:12, ky:-9, kd:18, wind:-1, lunge:5, jump:0, chain:0, auth:1, ox:38, oy:-12, w:84, h:78, fx:'overhead', poses:OVERHEAD}),
			heavy: A({id:'heavy', name:'Low Sweep', ground:1, type:'light', role:'trip', poise:3, su:5, ac:5, ca:6, re:10, miss:4, dmg:220, stop:4, stun:20, kx:5, ky:-4, kd:12, wind:-0.4, lunge:5, auth:1, ox:32, oy:20, w:80, h:30, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Slash', ground:1, type:'launcher', role:'launch', poise:3, su:5, ac:6, ca:6, re:9, miss:4, dmg:220, stop:5, stun:20, kx:2.4, ky:-15, kd:16, wind:-0.3, lunge:2, turn:1, chain:0, hop:{x:1.6, y:-10.5}, auth:1, ox:32, oy:-12, w:56, h:100, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Slash', next:'nair2', aerial:1, type:'air', role:'air', poise:2, su:3, ac:5, ca:6, re:7, dmg:175, stop:3, stun:16, kx:4, ky:-2, wind:-0.3, lunge:2.4, turn:1, auth:1, ox:32, oy:-2, w:62, h:50, fx:'arc', poses:SLASH}),
			nair2: A({id:'nair2', name:'Air Cross', aerial:1, type:'air', role:'air', poise:3, su:4, ac:5, ca:6, re:8, dmg:200, stop:4, stun:18, kx:6, ky:-2.5, wind:-0.4, lunge:2.8, chain:0, auth:1, ox:30, oy:6, w:62, h:52, fx:'arc', poses:CROSS}),
			up: A({id:'up', name:'Sky Cut', aerial:1, type:'launcher', role:'launch', poise:3, su:4, ac:5, ca:6, re:9, dmg:185, stop:4, kx:2, ky:-13, kd:14, wind:0, lunge:1.2, turn:1, jump:0, chain:0, auth:1, ox:32, oy:-14, w:50, h:86, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Plunge', aerial:1, type:'downward', role:'plunge', poise:5, su:4, ac:10, ca:5, re:10, dmg:295, stop:6, stun:28, kx:3, ky:10, kd:12, wind:0.2, lunge:0.4, plunge:12, jump:0, chain:0, auth:1, wave:{r:95, mul:0.6, side:'both'}, ox:6, oy:30, w:52, h:52, fx:'overhead', poses:DOWN}),
			dash: A({id:'dash', name:'Piercing Dash', ground:1, type:'light', role:'dash', poise:4, su:3, ac:8, ca:6, re:10, miss:4, dmg:250, stop:5, stun:24, kx:9, ky:-3, kd:14, wind:0, lunge:12, chain:0, auth:1, ox:30, oy:-2, w:76, h:44, fx:'thrust', poses:THRUST}),
			special: A({id:'special', name:'Cleave', ground:1, type:'heavy', role:'heavy', poise:7, su:7, ac:10, ca:5, re:14, miss:5, dmg:450, stop:6, stun:14, kx:16, ky:-4, kd:16, wind:-2, lunge:9, jump:0, chain:0, motion:'cleave', ox:20, oy:0, w:92, h:64, fx:'cleave', poses:HEAVY})
		}
	});

	/* TWIN DAGGERS — fast, evasive, a blur of small cuts that bleed. Every move has a job:
	   tap ×3  Quick Cut → Cross Cut → Backstep Strike (an ender that springs you away, crit if the cuts landed)
	   hold    Blade Dance: a lunging flurry that lifts small foes
	   S       Hamstring (trip) · W Rising Nick (launch) · air ×2 · S in the air: Downward Stab
	   dash    Blink Stab: through them, untouchable */
	const daggers = weapon({
		id:'daggers', name:'Twin Daggers', style:'daggers', air:1.3, steer:0.8, color:'#d8fbff',
		moves:{
			g1: A({id:'g1', name:'Quick Cut', next:'g2', ground:1, type:'light', role:'light', poise:1, su:2, ac:3, ca:5, re:4, miss:2, dmg:110, stop:2, stun:12, kx:3, ky:-0.4, kd:8, wind:-0.2, lunge:5.2, turn:1, steer:0.9, auth:1, ox:18, oy:-2, w:32, h:24, fx:'flurry', poses:COMPACT}),
			g2: A({id:'g2', name:'Cross Cut', next:'g3', ground:1, type:'light', role:'light', poise:1, su:2, ac:3, ca:5, re:5, miss:2, dmg:115, stop:2, stun:12, kx:4, ky:-0.8, kd:8, wind:0.2, lunge:6.4, steer:0.9, auth:1, ox:16, oy:0, w:42, h:28, fx:'flurry', poses:CROSS}),
			g3: A({id:'g3', name:'Backstep Strike', ground:1, type:'heavy', role:'ender', poise:4, su:4, ac:5, ca:6, re:8, miss:3, dmg:255, stop:6, stun:28, kx:10, ky:-3, kd:14, wind:-7.2, lunge:11, jump:0, chain:0, ender:1, auth:1, ox:24, oy:-2, w:42, h:30, fx:'arc', poses:BACKSTEP}),
			hold: A({id:'hold', name:'Blade Dance', ground:1, type:'heavy', role:'heavy', poise:5, su:6, ac:8, ca:5, re:12, miss:5, dmg:285, stop:8, stun:34, kx:10, ky:-7, kd:16, wind:-1, lunge:9, jump:0, chain:0, auth:1, ox:18, oy:-4, w:56, h:40, fx:'arc', poses:SPIN}),
			heavy: A({id:'heavy', name:'Hamstring', ground:1, type:'light', role:'trip', poise:2, su:3, ac:4, ca:5, re:7, miss:3, dmg:120, stop:3, stun:20, kx:4, ky:-3, kd:10, wind:-0.4, lunge:5, auth:1, ox:16, oy:16, w:44, h:22, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Nick', ground:1, type:'launcher', role:'launch', poise:2, su:3, ac:4, ca:5, re:7, miss:3, dmg:120, stop:3, stun:18, kx:2, ky:-14, kd:15, wind:-0.2, lunge:2, turn:1, chain:0, hop:{x:1.4, y:-9.5}, auth:1, ox:32, oy:-11, w:34, h:74, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Forward Air Slash', next:'nair2', aerial:1, type:'air', role:'air', poise:1, su:2, ac:4, ca:5, re:4, dmg:95, stop:2, stun:12, kx:3.5, ky:-0.6, wind:0, lunge:3.2, turn:1, steer:1, auth:1, ox:18, oy:-4, w:34, h:24, fx:'flurry', poses:COMPACT}),
			nair2: A({id:'nair2', name:'Backward Air Slash', aerial:1, type:'air', role:'air', poise:1, su:2, ac:4, ca:5, re:5, dmg:95, stop:2, stun:12, kx:-4.5, ky:-0.4, wind:0, lunge:1, steer:1, chain:0, auth:1, ox:-24, oy:2, w:36, h:26, fx:'arc', poses:CROSS}),
			up: A({id:'up', name:'Air Rising Nick', aerial:1, type:'launcher', role:'launch', poise:2, su:2, ac:4, ca:5, re:6, dmg:95, stop:2, kx:1.5, ky:-12, wind:0, lunge:1, turn:1, jump:0, chain:0, auth:1, ox:32, oy:-12, w:28, h:66, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Downward Stab', aerial:1, type:'downward', role:'plunge', poise:3, su:2, ac:8, ca:4, re:6, dmg:190, stop:4, stun:22, kx:1, ky:8, wind:0, lunge:0.4, jump:0, chain:0, plunge:8, auth:1, ox:4, oy:22, w:24, h:44, fx:'thrust', poses:DOWN}),
			dash: A({id:'dash', name:'Blink Stab', ground:1, type:'light', role:'dash', poise:3, su:2, ac:7, ca:5, re:8, miss:3, dmg:160, stop:4, stun:22, kx:9, ky:-2, kd:12, wind:0, lunge:13, chain:0, auth:1, ox:22, oy:-2, w:52, h:24, fx:'thrust', poses:THRUST}),
			special: A({id:'special', role:'light', name:'Flurry', ground:1, poise:1, su:2, ac:18, ca:3, re:18, miss:8, dmg:22, stop:1, stun:4, kx:3, ky:-0.4, wind:1, lunge:8, jump:0, dash:0, chain:0, pulses:7, every:2, steer:1, motion:'flurry', ox:12, oy:0, w:30, h:24, fx:'flurry', poses:CROSS})
		}
	});

	/* SPEAR — keep them at the tip. Longest reach of the one-handers, and every thrust runs through a line of foes.
	   tap ×3  Thrust → Thrust → Piercing Lunge (ender: a long driving lunge that sends the first foe flying into the rest)
	   hold    Skewer: a slow, very long thrust that lifts what it hits
	   S       Shin Sweep (trip) · W Upward Stab (launch) · air ×2 · S in the air: Dive Stab
	   dash    Charging Pierce */
	const spear = weapon({
		id:'spear', name:'Spear', style:'spear', air:0.6, steer:0.14, color:'#f3e2b0',
		moves:{
			g1: A({id:'g1', name:'Thrust', next:'g2', ground:1, type:'light', role:'light', poise:2, su:3, ac:4, ca:6, re:7, miss:3, dmg:230, stop:3, stun:14, kx:5, ky:-0.4, kd:10, wind:-0.3, lunge:2.2, turn:1, auth:1, ox:56, oy:-2, w:84, h:18, fx:'thrust', poses:THRUST}),
			g2: A({id:'g2', name:'Thrust', next:'g3', ground:1, type:'light', role:'light', poise:2, su:3, ac:4, ca:6, re:7, miss:3, dmg:245, stop:3, stun:14, kx:6, ky:-0.6, kd:10, wind:-0.3, lunge:2.6, auth:1, ox:58, oy:0, w:88, h:18, fx:'thrust', poses:THRUST}),
			g3: A({id:'g3', name:'Piercing Lunge', ground:1, type:'heavy', role:'ender', poise:6, su:7, ac:6, ca:5, re:13, miss:5, dmg:445, stop:8, stun:30, kx:14, ky:-3, kd:16, wind:-1, lunge:13, jump:0, chain:0, ender:1, auth:1, ox:62, oy:-2, w:106, h:20, fx:'thrust', poses:THRUST}),
			hold: A({id:'hold', name:'Skewer', ground:1, type:'heavy', role:'heavy', poise:7, su:10, ac:6, ca:5, re:15, miss:6, dmg:475, stop:10, stun:36, kx:15, ky:-7, kd:18, wind:-0.8, lunge:8, jump:0, chain:0, auth:1, ox:70, oy:-2, w:122, h:22, fx:'thrust', poses:THRUST}),
			heavy: A({id:'heavy', name:'Shin Sweep', ground:1, type:'light', role:'trip', poise:3, su:5, ac:5, ca:6, re:9, miss:4, dmg:215, stop:4, stun:20, kx:5, ky:-4, kd:12, wind:-0.4, lunge:3, auth:1, ox:40, oy:20, w:88, h:22, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Upward Stab', ground:1, type:'launcher', role:'launch', poise:3, su:5, ac:5, ca:6, re:9, miss:4, dmg:230, stop:5, stun:20, kx:2, ky:-15, kd:16, wind:-0.2, lunge:0.8, chain:0, hop:{x:1, y:-9.5}, auth:1, ox:32, oy:-14, w:26, h:96, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Aerial Thrust', next:'nair2', aerial:1, type:'air', role:'air', poise:2, su:4, ac:5, ca:5, re:8, dmg:210, stop:3, stun:14, kx:6, ky:-0.6, wind:0, lunge:2, auth:1, ox:52, oy:-4, w:80, h:18, fx:'thrust', poses:THRUST}),
			nair2: A({id:'nair2', name:'Air Follow Thrust', aerial:1, type:'air', role:'air', poise:2, su:4, ac:4, ca:5, re:8, dmg:225, stop:4, stun:16, kx:6, ky:1, wind:0, lunge:1.5, chain:0, auth:1, ox:48, oy:8, w:72, h:18, fx:'thrust', poses:THRUST}),
			up: A({id:'up', name:'Aerial Up Stab', aerial:1, type:'launcher', role:'launch', poise:3, su:4, ac:5, ca:5, re:8, dmg:190, stop:3, kx:1.4, ky:-13, wind:0, lunge:0.4, jump:0, chain:0, auth:1, ox:32, oy:-14, w:24, h:92, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Dive Stab', aerial:1, type:'downward', role:'plunge', poise:5, su:3, ac:9, ca:4, re:9, dmg:325, stop:6, stun:30, kx:1.2, ky:10, wind:0, lunge:0, jump:0, chain:0, plunge:10.5, auth:1, wave:{r:80, mul:0.5, side:'both'}, ox:2, oy:30, w:24, h:64, fx:'thrust', poses:DOWN}),
			dash: A({id:'dash', name:'Charging Pierce', ground:1, type:'light', role:'dash', poise:5, su:4, ac:9, ca:5, re:11, miss:4, dmg:295, stop:6, stun:26, kx:13, ky:-3, kd:14, wind:0, lunge:12, chain:0, auth:1, ox:56, oy:-2, w:100, h:20, fx:'thrust', poses:THRUST}),
			special: A({id:'special', role:'air', name:'Vault', ground:1, type:'air', poise:1, su:5, ac:14, ca:6, re:8, dmg:230, stop:2, kx:8, ky:-6, wind:0, lunge:2, hop:{x:20, y:-8}, motion:'spearVault', ox:36, oy:0, w:64, h:20, fx:'vault', poses:VAULT})
		}
	});

	/* GREATSWORD — slow, wide and decisive: two hits fell most creatures, the ender splits the ground.
	   tap ×3  Heavy Slash → Reverse Sweep → Earthsplitter (shockwave ahead)
	   hold    Colossus Cleave: the biggest blow, sends small and medium foes flying
	   S       Ground Sweep (trip) · W Rising Cleave (launch) · air ×2 · S in the air: Meteor Drop
	   dash    Shoulder Charge: bulldozes, cannot be flinched */
	const greatsword = weapon({
		id:'greatsword', name:'Greatsword', style:'greatsword', air:0.4, steer:0.1, charge:1, color:'#ffe7b0',
		moves:{
			g1: A({id:'g1', name:'Heavy Slash', next:'g2', ground:1, type:'heavy', role:'light', poise:5, su:8, ac:6, ca:6, re:11, miss:5, dmg:300, stop:6, stun:26, kx:8, ky:-2, kd:14, wind:-1.2, lunge:3.2, steer:0.06, auth:1, armor:1, ox:42, oy:-4, w:98, h:66, fx:'cleave', poses:HEAVY}),
			g2: A({id:'g2', name:'Reverse Sweep', next:'g3', ground:1, type:'heavy', role:'light', poise:5, su:8, ac:6, ca:6, re:12, miss:5, dmg:320, stop:6, stun:26, kx:9, ky:-2.5, kd:14, wind:-0.8, lunge:3, steer:0.06, auth:1, armor:1, ox:40, oy:2, w:104, h:64, fx:'cleave', poses:WIDE}),
			g3: A({id:'g3', name:'Earthsplitter', ground:1, type:'heavy', role:'ender', ender:1, poise:9, su:13, ac:6, ca:5, re:19, miss:7, dmg:500, stop:11, stun:40, kx:18, ky:-6, kd:18, wind:-1.4, lunge:3.4, jump:0, dash:0, chain:0, steer:0.04, auth:1, armor:1, wave:{r:150, mul:0.5, side:'front'}, ox:40, oy:8, w:100, h:70, fx:'smash', poses:OVERHEAD}),
			hold: A({id:'hold', name:'Colossus Cleave', ground:1, type:'heavy', role:'heavy', poise:10, su:13, ac:8, ca:5, re:20, miss:8, dmg:535, stop:13, stun:44, kx:22, ky:-8, kd:20, wind:-1, lunge:4, jump:0, dash:0, chain:0, steer:0.04, auth:1, armor:1, ox:40, oy:-6, w:140, h:92, fx:'cleave', poses:HEAVY}),
			heavy: A({id:'heavy', name:'Ground Sweep', ground:1, type:'heavy', role:'trip', poise:6, su:9, ac:6, ca:6, re:13, miss:6, dmg:285, stop:6, stun:26, kx:7, ky:-4, kd:12, wind:-0.6, lunge:3, auth:1, armor:1, ox:38, oy:22, w:124, h:32, fx:'cleave', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Cleave', ground:1, type:'launcher', role:'launch', poise:6, su:9, ac:6, ca:6, re:12, miss:5, dmg:285, stop:7, stun:26, kx:3, ky:-16, kd:16, wind:-0.6, lunge:1.6, chain:0, hop:{x:1, y:-9}, auth:1, ox:32, oy:-13, w:76, h:110, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Cleave', next:'nair2', aerial:1, type:'air', role:'air', poise:5, su:7, ac:6, ca:5, re:11, dmg:270, stop:6, stun:22, kx:8, ky:-1, wind:-0.5, lunge:3, steer:0.06, auth:1, ox:32, oy:2, w:92, h:62, fx:'cleave', poses:WIDE}),
			nair2: A({id:'nair2', name:'Air Crush', aerial:1, type:'heavy', role:'air', poise:6, su:8, ac:6, ca:4, re:12, dmg:285, stop:7, stun:24, kx:9, ky:3, wind:-0.4, lunge:3, jump:0, chain:0, steer:0.05, auth:1, ox:30, oy:10, w:94, h:64, fx:'cleave', poses:HEAVY}),
			up: A({id:'up', name:'Air Rise', aerial:1, type:'launcher', role:'launch', poise:5, su:7, ac:5, ca:5, re:11, dmg:240, stop:6, kx:2, ky:-13, kd:14, wind:0, lunge:0.6, jump:0, chain:0, auth:1, ox:32, oy:-14, w:70, h:96, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Meteor Drop', aerial:1, type:'downward', role:'plunge', poise:9, su:7, ac:10, ca:4, re:13, dmg:425, stop:10, stun:36, kx:5, ky:12, kd:12, wind:0, lunge:0.4, plunge:15, jump:0, chain:0, auth:1, wave:{r:150, mul:0.6, side:'both'}, ox:8, oy:28, w:84, h:64, fx:'overhead', poses:DOWN}),
			dash: A({id:'dash', name:'Shoulder Charge', ground:1, type:'heavy', role:'dash', poise:7, su:4, ac:10, ca:5, re:13, miss:5, dmg:255, stop:7, stun:30, kx:16, ky:-4, kd:16, wind:0, lunge:11, chain:0, auth:1, armor:1, ox:22, oy:0, w:60, h:60, fx:'punch', poses:RAM}),
			special: A({id:'special', name:'Charged Cleave', ground:1, type:'heavy', role:'heavy', poise:10, su:8, ac:10, ca:4, re:18, miss:8, dmg:540, stop:8, stun:18, kx:20, ky:-5, kd:18, wind:0, lunge:1, jump:0, dash:0, chain:0, chargeable:1, motion:'chargeCleave', ox:24, oy:0, w:120, h:78, fx:'cleave', poses:HEAVY})
		}
	});

	/* GAUNTLETS — close, quick and heavy-handed: very fast combos, big stagger on the last blow.
	   tap ×3  Jab → Cross → Haymaker (ender: sends small foes flying, crit if the first two landed)
	   hold    Rocket Punch: a charging blow that drives them across the room
	   S       Low Hook (trip) · W Uppercut (launch) · air ×2 · S in the air: Meteor Fist (shockwave)
	   dash    Dashing Hook */
	const gauntlets = weapon({
		id:'gauntlets', name:'Gauntlets', style:'gauntlets', air:1.15, steer:0.86, color:'#ffe08a',
		moves:{
			g1: A({id:'g1', name:'Jab', next:'g2', ground:1, type:'light', role:'light', poise:2, su:2, ac:2, ca:3, re:3, miss:1, dmg:80, stop:3, stun:12, kx:3, ky:-0.2, kd:8, wind:0, lunge:2.4, turn:1, steer:0.95, auth:1, ox:16, oy:-4, w:26, h:22, fx:'punch', poses:PUNCH}),
			g2: A({id:'g2', name:'Cross', next:'g3', ground:1, type:'light', role:'light', poise:2, su:2, ac:3, ca:3, re:4, miss:1, dmg:90, stop:3, stun:14, kx:5, ky:-1, kd:10, wind:0.2, lunge:4.6, steer:0.9, auth:1, ox:18, oy:-2, w:30, h:24, fx:'punch', poses:PUNCH}),
			g3: A({id:'g3', name:'Haymaker', ground:1, type:'heavy', role:'ender', poise:6, su:5, ac:4, ca:4, re:9, miss:3, dmg:195, stop:9, stun:32, kx:13, ky:-4, kd:15, wind:-0.8, lunge:6, jump:0, chain:0, ender:1, auth:1, ox:20, oy:-2, w:40, h:32, fx:'punch', poses:PUNCH}),
			hold: A({id:'hold', name:'Rocket Punch', ground:1, type:'heavy', role:'heavy', poise:8, su:8, ac:5, ca:4, re:13, miss:5, dmg:210, stop:11, stun:36, kx:17, ky:-6, kd:18, wind:-0.8, lunge:9, jump:0, chain:0, armor:1, auth:1, ox:22, oy:-2, w:46, h:34, fx:'punch', poses:PUNCH}),
			heavy: A({id:'heavy', name:'Low Hook', ground:1, type:'light', role:'trip', poise:3, su:4, ac:4, ca:4, re:8, miss:3, dmg:80, stop:4, stun:20, kx:4, ky:-4, kd:10, wind:-0.3, lunge:3, auth:1, ox:18, oy:16, w:38, h:22, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Uppercut', ground:1, type:'launcher', role:'launch', poise:3, su:3, ac:4, ca:5, re:7, miss:3, dmg:110, stop:5, stun:20, kx:2, ky:-15, kd:14, wind:-0.2, lunge:1.5, turn:1, chain:0, hop:{x:1.4, y:-9.5}, auth:1, ox:32, oy:-11, w:32, h:78, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Forward Punch', next:'nair2', aerial:1, type:'air', role:'air', poise:2, su:2, ac:3, ca:3, re:4, dmg:80, stop:3, stun:12, kx:4, ky:-0.4, wind:0, lunge:2.2, turn:1, steer:1, auth:1, ox:16, oy:-2, w:28, h:22, fx:'punch', poses:PUNCH}),
			nair2: A({id:'nair2', name:'Air Cross', aerial:1, type:'air', role:'air', poise:3, su:2, ac:3, ca:3, re:5, dmg:85, stop:4, stun:14, kx:5, ky:0, wind:0, lunge:2, steer:1, chain:0, auth:1, ox:16, oy:4, w:30, h:24, fx:'punch', poses:PUNCH}),
			up: A({id:'up', name:'Rising Punch', aerial:1, type:'launcher', role:'launch', poise:3, su:3, ac:4, ca:4, re:6, dmg:80, stop:3, kx:1.5, ky:-13, wind:0, lunge:0.8, turn:1, jump:0, chain:0, auth:1, ox:32, oy:-12, w:28, h:70, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Meteor Fist', aerial:1, type:'downward', role:'plunge', poise:5, su:3, ac:8, ca:4, re:8, dmg:155, stop:7, stun:30, kx:2, ky:-9, wind:0, lunge:0, jump:0, chain:0, plunge:9.5, bounce:1, auth:1, wave:{r:95, mul:0.55, side:'both'}, ox:6, oy:20, w:34, h:36, fx:'overhead', poses:DOWN}),
			dash: A({id:'dash', name:'Dashing Hook', ground:1, type:'light', role:'dash', poise:5, su:3, ac:6, ca:4, re:9, miss:3, dmg:135, stop:6, stun:26, kx:12, ky:-3, kd:14, wind:0, lunge:11, chain:0, auth:1, ox:20, oy:-2, w:44, h:32, fx:'punch', poses:PUNCH}),
			special: A({id:'special', role:'heavy', name:'Seize and Slam', ground:1, type:'heavy', poise:6, su:4, ac:70, ca:4, re:14, miss:12, dmg:320, stop:5, stun:20, kx:0, ky:0, wind:0, lunge:3, jump:0, dash:0, chain:0, motion:'grabSlam', ox:36, oy:-2, w:64, h:58, fx:'punch', poses:PUNCH})
		}
	});

	/* WAR HAMMER — crushes: every blow knocks foes around, the ender and the heavy shake the ground on both sides.
	   tap ×3  Hammer Swing → Backswing → Ground Pound (shockwave both ways)
	   hold    Earthshaker: a leaping slam, the widest shockwave
	   S       Knee Breaker (trip) · W Uppercut (launches the farthest) · air ×2 · S in the air: Crater
	   dash    Battering Ram */
	const hammer = weapon({
		id:'hammer', name:'War Hammer', style:'hammer', air:0.4, steer:0.1, color:'#ffb067',
		moves:{
			g1: A({id:'g1', name:'Hammer Swing', next:'g2', ground:1, type:'heavy', role:'light', poise:5, su:8, ac:5, ca:6, re:11, miss:5, dmg:300, stop:6, stun:26, kx:11, ky:-2.5, kd:14, wind:-1.1, lunge:2.4, auth:1, armor:1, ox:36, oy:0, w:84, h:58, fx:'arc', poses:WIDE}),
			g2: A({id:'g2', name:'Backswing', next:'g3', ground:1, type:'heavy', role:'light', poise:5, su:8, ac:5, ca:6, re:12, miss:5, dmg:320, stop:6, stun:26, kx:12, ky:-3, kd:14, wind:-0.8, lunge:2.2, auth:1, armor:1, ox:34, oy:2, w:86, h:58, fx:'arc', poses:SPIN}),
			g3: A({id:'g3', name:'Ground Pound', ground:1, type:'heavy', role:'ender', ender:1, poise:9, su:12, ac:6, ca:5, re:18, miss:7, dmg:490, stop:11, stun:40, kx:10, ky:-7, kd:16, wind:-0.6, lunge:1.2, jump:0, dash:0, chain:0, auth:1, armor:1, wave:{r:165, mul:0.55, side:'both'}, ox:26, oy:20, w:96, h:44, fx:'smash', poses:OVERHEAD}),
			hold: A({id:'hold', name:'Earthshaker', ground:1, type:'heavy', role:'heavy', poise:11, su:15, ac:7, ca:5, re:21, miss:8, dmg:565, stop:13, stun:46, kx:12, ky:-9, kd:18, wind:0, lunge:3, jump:0, dash:0, chain:0, auth:1, armor:1, wave:{r:210, mul:0.6, side:'both'}, ox:24, oy:22, w:100, h:48, fx:'smash', poses:OVERHEAD}),
			heavy: A({id:'heavy', name:'Knee Breaker', ground:1, type:'heavy', role:'trip', poise:6, su:8, ac:5, ca:6, re:12, miss:5, dmg:285, stop:6, stun:26, kx:8, ky:-4.5, kd:12, wind:-0.6, lunge:2.4, auth:1, armor:1, ox:34, oy:22, w:96, h:32, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Uppercut', ground:1, type:'launcher', role:'launch', poise:6, su:9, ac:5, ca:5, re:12, miss:5, dmg:285, stop:7, stun:26, kx:3, ky:-18, kd:18, wind:-0.6, lunge:1.2, chain:0, hop:{x:1, y:-8.5}, auth:1, ox:32, oy:-12, w:68, h:102, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Swing', next:'nair2', aerial:1, type:'heavy', role:'air', poise:5, su:7, ac:5, ca:4, re:11, dmg:275, stop:6, stun:22, kx:10, ky:1, wind:-0.4, lunge:2, auth:1, ox:30, oy:4, w:80, h:56, fx:'arc', poses:WIDE}),
			nair2: A({id:'nair2', name:'Air Backswing', aerial:1, type:'heavy', role:'air', poise:5, su:7, ac:5, ca:4, re:11, dmg:285, stop:6, stun:22, kx:10, ky:3, wind:-0.3, lunge:1.5, chain:0, auth:1, ox:28, oy:10, w:80, h:56, fx:'arc', poses:HEAVY}),
			up: A({id:'up', name:'Air Upswing', aerial:1, type:'launcher', role:'launch', poise:5, su:6, ac:4, ca:4, re:10, dmg:245, stop:5, kx:2, ky:-12, kd:14, wind:0, lunge:0.3, jump:0, chain:0, auth:1, ox:32, oy:-12, w:60, h:86, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Crater', aerial:1, type:'downward', role:'plunge', poise:10, su:5, ac:9, ca:4, re:12, dmg:455, stop:10, stun:36, kx:4, ky:-10, kd:14, wind:0, lunge:0, plunge:16, jump:0, chain:0, bounce:1, auth:1, wave:{r:170, mul:0.6, side:'both'}, ox:4, oy:24, w:64, h:52, fx:'overhead', poses:DOWN}),
			dash: A({id:'dash', name:'Battering Ram', ground:1, type:'heavy', role:'dash', poise:7, su:5, ac:9, ca:5, re:13, miss:5, dmg:275, stop:7, stun:30, kx:17, ky:-4, kd:16, wind:0, lunge:10, chain:0, auth:1, armor:1, ox:24, oy:0, w:62, h:58, fx:'punch', poses:RAM}),
			special: A({id:'special', name:'Overhead Smash', ground:1, type:'heavy', role:'heavy', poise:11, su:16, ac:8, ca:4, re:20, miss:8, dmg:630, stop:9, stun:20, kx:8, ky:8, kd:16, wind:0, lunge:0, jump:0, dash:0, chain:0, interrupt:1, motion:'slam', ox:4, oy:16, w:70, h:36, fx:'overhead', poses:OVERHEAD})
		}
	});

	/* SCYTHE — wide reaping arcs that clear a crowd, and every hit gives some health back.
	   tap ×3  Crescent → Reverse Crescent → Reaping Spin (ender: a full circle, crit if the arcs landed)
	   hold    Harvest: a huge overhead reap that lifts everything in reach
	   S       Low Reap (trip) · W Rising Crescent (launch) · air ×2 · S in the air: Falling Crescent
	   dash    Sweeping Rush */
	const scythe = weapon({
		id:'scythe', name:'Scythe', style:'scythe', air:0.74, steer:0.2, color:'#c6f0d4',
		moves:{
			g1: A({id:'g1', name:'Crescent', next:'g2', ground:1, type:'light', role:'light', poise:2, su:6, ac:6, ca:6, re:9, miss:4, dmg:235, stop:3, stun:14, kx:6, ky:-2, kd:10, wind:-0.8, lunge:2.4, auth:1, ox:26, oy:-2, w:90, h:50, fx:'arc', poses:WIDE}),
			g2: A({id:'g2', name:'Reverse Crescent', next:'g3', ground:1, type:'light', role:'light', poise:2, su:6, ac:6, ca:6, re:10, miss:4, dmg:250, stop:3, stun:14, kx:6, ky:-1.5, kd:10, wind:-1, lunge:1, auth:1, ox:-8, oy:0, w:118, h:50, fx:'arc', poses:SPIN}),
			g3: A({id:'g3', name:'Reaping Spin', ground:1, type:'heavy', role:'ender', poise:6, su:9, ac:10, ca:5, re:15, miss:6, dmg:410, stop:8, stun:30, kx:12, ky:-4, kd:16, wind:0.6, lunge:3.2, jump:0, chain:0, ender:1, auth:1, ox:0, oy:0, w:134, h:74, fx:'spin', poses:SPIN}),
			hold: A({id:'hold', name:'Harvest', ground:1, type:'heavy', role:'heavy', poise:8, su:12, ac:7, ca:5, re:18, miss:7, dmg:455, stop:11, stun:38, kx:14, ky:-9, kd:18, wind:-1.2, lunge:3, jump:0, chain:0, armor:1, auth:1, ox:14, oy:-10, w:140, h:90, fx:'overhead', poses:OVERHEAD}),
			heavy: A({id:'heavy', name:'Low Reap', ground:1, type:'light', role:'trip', poise:3, su:7, ac:5, ca:5, re:11, miss:5, dmg:220, stop:4, stun:20, kx:5, ky:-4, kd:12, wind:-0.6, lunge:1.5, auth:1, ox:10, oy:18, w:108, h:32, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Crescent', ground:1, type:'launcher', role:'launch', poise:3, su:6, ac:5, ca:6, re:10, miss:4, dmg:235, stop:5, stun:20, kx:3, ky:-15, kd:16, wind:-0.4, lunge:1, chain:0, hop:{x:1, y:-9}, auth:1, ox:32, oy:-11, w:82, h:92, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Crescent', next:'nair2', aerial:1, type:'air', role:'air', poise:2, su:5, ac:7, ca:5, re:8, dmg:210, stop:3, stun:14, kx:6, ky:-1, wind:0, lunge:1.6, auth:1, ox:18, oy:-4, w:98, h:52, fx:'arc', poses:WIDE}),
			nair2: A({id:'nair2', name:'Air Reverse', aerial:1, type:'air', role:'air', poise:3, su:5, ac:6, ca:5, re:8, dmg:230, stop:4, stun:16, kx:6, ky:0, wind:0, lunge:1, chain:0, auth:1, ox:-10, oy:4, w:112, h:50, fx:'spin', poses:SPIN}),
			up: A({id:'up', name:'Air Rising Crescent', aerial:1, type:'launcher', role:'launch', poise:3, su:5, ac:5, ca:5, re:8, dmg:190, stop:3, kx:2, ky:-12, wind:0, lunge:0.6, jump:0, chain:0, auth:1, ox:32, oy:-12, w:80, h:86, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Falling Crescent', aerial:1, type:'downward', role:'plunge', poise:5, su:5, ac:8, ca:4, re:9, dmg:300, stop:6, stun:28, kx:4, ky:8, wind:0, lunge:0, jump:0, chain:0, plunge:7, auth:1, wave:{r:110, mul:0.55, side:'both'}, ox:0, oy:18, w:110, h:44, fx:'spin', poses:DOWN}),
			dash: A({id:'dash', name:'Sweeping Rush', ground:1, type:'light', role:'dash', poise:5, su:4, ac:9, ca:5, re:12, miss:4, dmg:265, stop:6, stun:26, kx:11, ky:-3, kd:14, wind:0, lunge:11, chain:0, auth:1, ox:20, oy:-2, w:100, h:52, fx:'arc', poses:WIDE}),
			special: A({id:'special', role:'light', name:'Hook', ground:1, poise:2, su:7, ac:8, ca:6, re:11, dmg:130, stop:3, kx:4, ky:-2, wind:-0.4, lunge:1, pull:'enemy', pullPower:18, motion:'hook', ox:48, oy:0, w:36, h:28, fx:'hook', poses:WIDE})
		}
	});

	/* GLAIVE — the crowd-breaker: long sweeping cuts that knock a whole pack off their feet.
	   tap ×3  Forward Sweep → Spinning Sweep → Forward Cleave (ender: a lunging cleave, crit if the sweeps landed)
	   hold    Sweeping Gale: a huge spinning cut all round you
	   S       Low Sweep (trip) · W Rising Sweep (launch) · air ×2 · S in the air: Falling Sweep
	   dash    Glaive Charge */
	const glaive = weapon({
		id:'glaive', name:'Glaive', style:'glaive', air:0.94, steer:0.42, color:'#b7f0e4',
		moves:{
			g1: A({id:'g1', name:'Forward Sweep', next:'g2', ground:1, type:'light', role:'light', poise:2, su:5, ac:5, ca:6, re:8, miss:4, dmg:215, stop:3, stun:14, kx:6, ky:-1.6, kd:10, wind:-0.5, lunge:5, auth:1, ox:32, oy:-2, w:84, h:46, fx:'arc', poses:WIDE}),
			g2: A({id:'g2', name:'Spinning Sweep', next:'g3', ground:1, type:'light', role:'light', poise:2, su:6, ac:8, ca:6, re:9, miss:4, dmg:215, stop:3, stun:14, kx:6, ky:-1.2, kd:10, wind:1.2, lunge:4, auth:1, ox:0, oy:0, w:116, h:58, fx:'spin', poses:SPIN}),
			g3: A({id:'g3', name:'Forward Cleave', ground:1, type:'heavy', role:'ender', poise:6, su:7, ac:6, ca:5, re:13, miss:5, dmg:385, stop:8, stun:30, kx:13, ky:-4, kd:16, wind:-0.6, lunge:9, jump:0, chain:0, ender:1, auth:1, ox:38, oy:-4, w:94, h:54, fx:'cleave', poses:HEAVY}),
			hold: A({id:'hold', name:'Sweeping Gale', ground:1, type:'heavy', role:'heavy', poise:8, su:9, ac:12, ca:5, re:16, miss:6, dmg:400, stop:10, stun:36, kx:13, ky:-8, kd:18, wind:2, lunge:5, jump:0, chain:0, armor:1, auth:1, ox:0, oy:0, w:150, h:84, fx:'spin', poses:SPIN}),
			heavy: A({id:'heavy', name:'Low Sweep', ground:1, type:'light', role:'trip', poise:3, su:6, ac:5, ca:5, re:10, miss:4, dmg:190, stop:4, stun:20, kx:6, ky:-4, kd:12, wind:-0.4, lunge:4, auth:1, ox:22, oy:18, w:94, h:30, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Sweep', ground:1, type:'launcher', role:'launch', poise:3, su:6, ac:5, ca:6, re:9, miss:4, dmg:205, stop:5, stun:20, kx:4, ky:-15, kd:16, wind:-0.3, lunge:2, chain:0, hop:{x:1.2, y:-9}, auth:1, ox:32, oy:-10, w:78, h:88, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Sweep', next:'nair2', aerial:1, type:'air', role:'air', poise:2, su:4, ac:6, ca:5, re:7, dmg:185, stop:3, stun:14, kx:6, ky:-1, wind:0, lunge:3, auth:1, ox:24, oy:-2, w:92, h:46, fx:'arc', poses:WIDE}),
			nair2: A({id:'nair2', name:'Air Spin', aerial:1, type:'air', role:'air', poise:3, su:5, ac:6, ca:5, re:8, dmg:200, stop:4, stun:16, kx:6, ky:0, wind:0, lunge:2.4, chain:0, auth:1, ox:0, oy:2, w:112, h:52, fx:'spin', poses:SPIN}),
			up: A({id:'up', name:'Air Rising Sweep', aerial:1, type:'launcher', role:'launch', poise:3, su:5, ac:5, ca:5, re:8, dmg:165, stop:3, kx:3, ky:-12, wind:0, lunge:1.5, jump:0, chain:0, auth:1, ox:32, oy:-10, w:80, h:82, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Falling Sweep', aerial:1, type:'downward', role:'plunge', poise:5, su:4, ac:7, ca:4, re:8, dmg:265, stop:6, stun:28, kx:5, ky:7, wind:0, lunge:0, jump:0, chain:0, plunge:7, auth:1, wave:{r:105, mul:0.55, side:'both'}, ox:8, oy:16, w:94, h:40, fx:'cleave', poses:DOWN}),
			dash: A({id:'dash', name:'Glaive Charge', ground:1, type:'light', role:'dash', poise:5, su:4, ac:9, ca:5, re:12, miss:4, dmg:240, stop:6, stun:26, kx:12, ky:-3, kd:14, wind:0, lunge:12, chain:0, auth:1, ox:30, oy:-2, w:90, h:46, fx:'cleave', poses:HEAVY}),
			special: A({id:'special', role:'heavy', name:'Spinning Advance', ground:1, type:'heavy', poise:3, su:4, ac:18, ca:4, re:12, miss:4, dmg:95, stop:2, kx:9, ky:-1, wind:4, lunge:11, pulses:4, every:4, chain:0, motion:'spin', ox:0, oy:0, w:120, h:70, fx:'spin', poses:SPIN})
		}
	});

	/* WHIP — the longest reach; lashes cut off a smaller foe's attack. A ranged weapon: it cannot bat enemy bolts back.
	   tap ×3  Forward Lash → Reverse Lash → Circular Lash (ender: all the way round, crit if the lashes landed)
	   hold    Crackshot: a charged lash with the most reach, that drags the target in
	   S       Ankle Snare (trip) · W Rising Lash (launch) · air ×2 · S in the air: Falling Lash
	   dash    Lash Dash */
	const whip = weapon({
		id:'whip', name:'Whip', style:'whip', air:0.8, steer:0.26, color:'#f0c27a',
		moves:{
			g1: A({id:'g1', name:'Forward Lash', next:'g2', ground:1, type:'light', role:'light', poise:1, su:5, ac:4, ca:7, re:8, miss:3, dmg:165, stop:3, stun:16, kx:4, ky:-0.6, kd:10, wind:-0.6, lunge:0.6, auth:1, ox:66, oy:-4, w:104, h:20, fx:'whip', poses:THRUST}),
			g2: A({id:'g2', name:'Reverse Lash', next:'g3', ground:1, type:'light', role:'light', poise:1, su:5, ac:4, ca:6, re:8, miss:3, dmg:150, stop:3, stun:16, kx:-4, ky:-0.4, kd:10, wind:0.4, lunge:-1, auth:1, ox:-52, oy:0, w:90, h:22, fx:'whip', poses:CROSS}),
			g3: A({id:'g3', name:'Circular Lash', ground:1, type:'heavy', role:'ender', poise:4, su:8, ac:8, ca:5, re:12, miss:5, dmg:325, stop:6, stun:28, kx:9, ky:-3, kd:14, wind:0.2, lunge:0.4, chain:0, ender:1, auth:1, ox:0, oy:0, w:150, h:76, fx:'spin', poses:SPIN}),
			hold: A({id:'hold', name:'Crackshot', ground:1, type:'heavy', role:'heavy', poise:5, su:10, ac:5, ca:5, re:14, miss:5, dmg:345, stop:8, stun:32, kx:12, ky:-5, kd:16, wind:-1, lunge:0.4, jump:0, chain:0, auth:1, ox:86, oy:-4, w:130, h:26, fx:'whip', poses:THRUST}),
			heavy: A({id:'heavy', name:'Ankle Snare', ground:1, type:'light', role:'trip', poise:2, su:5, ac:4, ca:5, re:9, miss:3, dmg:140, stop:3, stun:20, kx:3, ky:-4, kd:10, wind:-0.4, lunge:0.4, auth:1, ox:44, oy:16, w:110, h:20, fx:'whip', poses:WIDE}),
			launcher: A({id:'launcher', name:'Rising Lash', ground:1, type:'launcher', role:'launch', poise:2, su:6, ac:4, ca:6, re:9, miss:3, dmg:150, stop:4, stun:18, kx:2, ky:-14, kd:15, wind:-0.3, lunge:0.3, chain:0, hop:{x:0.8, y:-8.5}, auth:1, ox:32, oy:-14, w:76, h:70, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Lash', next:'nair2', aerial:1, type:'air', role:'air', poise:1, su:4, ac:5, ca:6, re:7, dmg:140, stop:3, stun:14, kx:5, ky:-0.5, wind:0, lunge:0.4, auth:1, ox:58, oy:-6, w:98, h:22, fx:'whip', poses:WIDE}),
			nair2: A({id:'nair2', name:'Air Reverse Lash', aerial:1, type:'air', role:'air', poise:1, su:5, ac:4, ca:5, re:7, dmg:140, stop:3, stun:14, kx:-5, ky:0, wind:0, lunge:0, chain:0, auth:1, ox:-44, oy:4, w:92, h:22, fx:'whip', poses:CROSS}),
			up: A({id:'up', name:'Air Rising Lash', aerial:1, type:'launcher', role:'launch', poise:2, su:5, ac:4, ca:5, re:7, dmg:125, stop:3, kx:1, ky:-11, wind:0, lunge:0.2, jump:0, chain:0, auth:1, ox:32, oy:-14, w:70, h:68, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Falling Lash', aerial:1, type:'downward', role:'plunge', poise:3, su:4, ac:6, ca:4, re:8, dmg:230, stop:5, stun:24, kx:3, ky:6, wind:0, lunge:0, jump:0, chain:0, plunge:5, auth:1, wave:{r:85, mul:0.5, side:'both'}, ox:0, oy:20, w:116, h:32, fx:'whip', poses:DOWN}),
			dash: A({id:'dash', name:'Lash Dash', ground:1, type:'light', role:'dash', poise:3, su:4, ac:7, ca:5, re:10, miss:3, dmg:210, stop:5, stun:22, kx:9, ky:-2, kd:12, wind:0, lunge:10, chain:0, auth:1, ox:60, oy:-2, w:110, h:22, fx:'whip', poses:THRUST}),
			special: A({id:'special', role:'light', name:'Hook and Pull', ground:1, poise:1, su:6, ac:10, ca:6, re:11, dmg:65, stop:2, kx:3, ky:-1, wind:0, lunge:0.4, pull:'grapple', pullPower:16, motion:'whip', ox:78, oy:0, w:40, h:22, fx:'whip', poses:THRUST})
		}
	});

	/* CHAIN BLADE — long, heavy hits that haul a smaller foe in. A ranged weapon: it cannot bat enemy bolts back.
	   tap ×3  Chain Slash → Extended Strike → Recoil Slash (ender: a double-pulse, crit if the strikes landed)
	   hold    Anchor Throw: the whole chain, dragging small foes in and slamming them down
	   S       Chain Sweep (trip) · W Rising Chain (launch) · air ×2 · S in the air: Falling Chain
	   dash    Dragging Rush */
	const chain = weapon({
		id:'chain', name:'Chain Blade', style:'chain', air:0.72, steer:0.24, color:'#d5deea',
		moves:{
			g1: A({id:'g1', name:'Chain Slash', next:'g2', ground:1, type:'light', role:'light', poise:3, su:8, ac:6, ca:7, re:12, miss:5, dmg:225, stop:4, stun:16, kx:8, ky:-1.4, kd:12, wind:-0.7, lunge:1.2, auth:1, ox:44, oy:-2, w:76, h:36, fx:'chain', poses:WIDE}),
			g2: A({id:'g2', name:'Extended Strike', next:'g3', ground:1, type:'light', role:'light', poise:3, su:8, ac:6, ca:7, re:13, miss:5, dmg:245, stop:4, stun:16, kx:9, ky:-1, kd:12, wind:-0.8, lunge:1, auth:1, ox:66, oy:-2, w:92, h:26, fx:'chain', poses:THRUST}),
			g3: A({id:'g3', name:'Recoil Slash', ground:1, type:'heavy', role:'ender', poise:7, su:9, ac:14, ca:6, re:16, miss:6, dmg:205, stop:7, stun:30, kx:11, ky:-3, kd:16, wind:0.4, lunge:0.6, chain:0, ender:1, pulses:2, every:6, auth:1, ox:30, oy:0, w:104, h:40, fx:'chain', poses:SPIN}),
			hold: A({id:'hold', name:'Anchor Throw', ground:1, type:'heavy', role:'heavy', poise:8, su:11, ac:7, ca:5, re:17, miss:6, dmg:365, stop:11, stun:38, kx:-8, ky:-6, kd:18, wind:-1, lunge:0.4, jump:0, chain:0, armor:1, auth:1, ox:80, oy:-2, w:130, h:34, fx:'chain', poses:THRUST}),
			heavy: A({id:'heavy', name:'Chain Sweep', ground:1, type:'light', role:'trip', poise:4, su:8, ac:6, ca:6, re:12, miss:5, dmg:205, stop:5, stun:20, kx:7, ky:-4, kd:12, wind:-0.4, lunge:0.5, auth:1, ox:34, oy:18, w:92, h:24, fx:'chain', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Chain', ground:1, type:'launcher', role:'launch', poise:4, su:9, ac:6, ca:6, re:13, miss:5, dmg:205, stop:5, stun:20, kx:2, ky:-15, kd:16, wind:-0.3, lunge:0.4, chain:0, hop:{x:1, y:-9}, auth:1, ox:32, oy:-11, w:62, h:82, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Chain', next:'nair2', aerial:1, type:'air', role:'air', poise:3, su:7, ac:7, ca:6, re:10, dmg:190, stop:4, stun:16, kx:9, ky:-1, wind:0, lunge:0.8, auth:1, ox:40, oy:-4, w:80, h:32, fx:'chain', poses:WIDE}),
			nair2: A({id:'nair2', name:'Air Recoil', aerial:1, type:'air', role:'air', poise:4, su:7, ac:11, ca:5, re:10, dmg:145, stop:4, stun:16, kx:8, ky:0, wind:0, lunge:0.4, chain:0, pulses:2, every:5, auth:1, ox:26, oy:4, w:96, h:36, fx:'chain', poses:SPIN}),
			up: A({id:'up', name:'Air Rising Chain', aerial:1, type:'launcher', role:'launch', poise:3, su:7, ac:6, ca:5, re:10, dmg:165, stop:3, kx:1.5, ky:-11, wind:0, lunge:0.3, jump:0, chain:0, auth:1, ox:32, oy:-11, w:58, h:76, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Falling Chain', aerial:1, type:'downward', role:'plunge', poise:5, su:7, ac:7, ca:5, re:11, dmg:230, stop:6, stun:28, kx:3, ky:6, wind:0, lunge:0, jump:0, chain:0, plunge:5.5, auth:1, wave:{r:95, mul:0.5, side:'both'}, ox:6, oy:20, w:78, h:38, fx:'chain', poses:DOWN}),
			dash: A({id:'dash', name:'Dragging Rush', ground:1, type:'light', role:'dash', poise:5, su:5, ac:9, ca:5, re:13, miss:5, dmg:215, stop:6, stun:26, kx:-10, ky:-3, kd:14, wind:0, lunge:10, chain:0, auth:1, ox:52, oy:-2, w:100, h:28, fx:'chain', poses:THRUST}),
			special: A({id:'special', role:'light', name:'Grapple', ground:1, poise:2, su:10, ac:12, ca:7, re:16, dmg:150, stun:12, stop:2, kx:3, ky:-1, wind:0, lunge:0.2, pull:'grapple', pullPower:14, motion:'grapple', ox:64, oy:0, w:36, h:24, fx:'chain', poses:THRUST})
		}
	});

	/* STAFF — control: quick jabs, a long spinning ender, and the best guard in the game.
	   tap ×3  Staff Jab → Sweep → Spinning Strike (ender: a full spin that shoves everything back, crit if the jabs landed)
	   hold    Brace Slam: a planted, armoured smash that staggers anything
	   S       Leg Sweep (trip) · W Rising Staff (launch) · air ×2 · S in the air: Staff Drop
	   dash    Vaulting Strike */
	const staff = weapon({
		id:'staff', name:'Staff', style:'staff', air:0.9, steer:0.34, color:'#b9dcff',
		moves:{
			g1: A({id:'g1', name:'Staff Jab', next:'g2', ground:1, type:'light', role:'light', poise:2, su:3, ac:4, ca:6, re:6, miss:3, dmg:155, stop:3, stun:14, kx:5, ky:-0.6, kd:10, wind:-0.3, lunge:2, turn:1, auth:1, ox:34, oy:-4, w:50, h:22, fx:'thrust', poses:THRUST}),
			g2: A({id:'g2', name:'Sweep', next:'g3', ground:1, type:'light', role:'light', poise:2, su:5, ac:5, ca:6, re:8, miss:4, dmg:170, stop:3, stun:14, kx:8, ky:-1, kd:10, wind:-0.5, lunge:1.5, auth:1, ox:20, oy:8, w:78, h:30, fx:'arc', poses:WIDE}),
			g3: A({id:'g3', name:'Spinning Strike', ground:1, type:'heavy', role:'ender', poise:5, su:7, ac:8, ca:6, re:11, miss:5, dmg:325, stop:7, stun:28, kx:14, ky:-3, kd:16, wind:0.8, lunge:2, chain:0, ender:1, auth:1, ox:0, oy:0, w:104, h:56, fx:'spin', poses:SPIN}),
			hold: A({id:'hold', name:'Brace Slam', ground:1, type:'heavy', role:'heavy', poise:8, su:9, ac:6, ca:7, re:14, miss:6, dmg:355, stop:9, stun:34, kx:12, ky:-6, kd:16, wind:-0.6, lunge:0.4, jump:0, chain:0, armor:1, interrupt:1, auth:1, ox:26, oy:-2, w:70, h:56, fx:'overhead', poses:OVERHEAD}),
			heavy: A({id:'heavy', name:'Leg Sweep', ground:1, type:'light', role:'trip', poise:3, su:5, ac:5, ca:6, re:9, miss:4, dmg:155, stop:4, stun:20, kx:5, ky:-4, kd:12, wind:-0.3, lunge:1.5, auth:1, ox:24, oy:16, w:76, h:24, fx:'arc', poses:LOW}),
			launcher: A({id:'launcher', name:'Rising Staff', ground:1, type:'launcher', role:'launch', poise:3, su:5, ac:4, ca:6, re:8, miss:3, dmg:160, stop:4, stun:18, kx:3, ky:-14, kd:15, wind:-0.2, lunge:0.8, chain:0, hop:{x:1, y:-9}, auth:1, ox:32, oy:-11, w:44, h:80, fx:'upper', poses:UPPER}),
			nair: A({id:'nair', name:'Air Jab', next:'nair2', aerial:1, type:'air', role:'air', poise:2, su:3, ac:4, ca:5, re:6, dmg:145, stop:3, stun:12, kx:5, ky:-0.5, wind:0, lunge:1.2, auth:1, ox:32, oy:-4, w:52, h:22, fx:'thrust', poses:THRUST}),
			nair2: A({id:'nair2', name:'Air Sweep', aerial:1, type:'air', role:'air', poise:3, su:4, ac:5, ca:5, re:7, dmg:155, stop:3, stun:14, kx:7, ky:0, wind:0, lunge:1, chain:0, auth:1, ox:10, oy:4, w:82, h:34, fx:'arc', poses:WIDE}),
			up: A({id:'up', name:'Air Rising Staff', aerial:1, type:'launcher', role:'launch', poise:2, su:4, ac:4, ca:5, re:7, dmg:130, stop:3, kx:2, ky:-11, wind:0, lunge:0.5, jump:0, chain:0, auth:1, ox:32, oy:-12, w:38, h:78, fx:'upper', poses:UPPER}),
			down: A({id:'down', name:'Staff Drop', aerial:1, type:'downward', role:'plunge', poise:4, su:3, ac:6, ca:4, re:7, dmg:225, stop:5, stun:26, kx:3, ky:7, wind:0, lunge:0, jump:0, chain:0, plunge:6.5, auth:1, wave:{r:85, mul:0.5, side:'both'}, ox:4, oy:20, w:34, h:44, fx:'thrust', poses:DOWN}),
			dash: A({id:'dash', name:'Vaulting Strike', ground:1, type:'light', role:'dash', poise:4, su:3, ac:7, ca:5, re:9, miss:3, dmg:200, stop:5, stun:24, kx:11, ky:-3, kd:14, wind:0, lunge:10, chain:0, auth:1, ox:30, oy:-2, w:60, h:24, fx:'thrust', poses:THRUST}),
			special: A({id:'special', role:'air', name:'Staff Vault', ground:1, type:'air', poise:1, su:8, ac:8, ca:7, re:8, dmg:115, stop:2, kx:4, ky:-4, wind:0, lunge:0, hop:{x:6, y:-18}, motion:'staffPlant', ox:8, oy:10, w:34, h:36, fx:'vault', poses:VAULT})
		}
	});

	/* The named pose sets above, for the Rig Editor (js/core/rig-edits.js): each is a wind-up, a strike and a follow-through.
	   Edits rewrite them in place (the attacks hold these same objects). Poses an attack writes inline are not in this list. */
	const SETS = { SLASH:SLASH, CROSS:CROSS, HEAVY:HEAVY, THRUST:THRUST, UPPER:UPPER, DOWN:DOWN, PUNCH:PUNCH, COMPACT:COMPACT, BACKSTEP:BACKSTEP, SPIN:SPIN, OVERHEAD:OVERHEAD, VAULT:VAULT, WIDE:WIDE, LOW:LOW, RAM:RAM };
	const SET_DEF = JSON.parse(JSON.stringify(SETS));
	const SLOTS = ['windup','strike','follow'];
	function applyEdits(){
				for(const k in SET_DEF) for(const sl of SLOTS){ for(const kk in SETS[k][sl]) if(!(kk in SET_DEF[k][sl])) delete SETS[k][sl][kk]; Object.assign(SETS[k][sl], SET_DEF[k][sl]); }
		const RE = window.RigEdits, r = RE && RE.get('player');
		if(!r || !r.poses) return;
		for(const k in r.poses){
			if(!SETS[k] || !r.poses[k] || !r.poses[k].length) continue;
			SLOTS.forEach((sl, i) => Object.assign(SETS[k][sl], RE.sampleKeys(r.poses[k], i / 2)));
		}
	}
	applyEdits();
	window.MELEE_POSE_SETS = { sets:SETS, defaults:SET_DEF, slots:SLOTS, applyEdits:applyEdits };

	const order = ['sword','daggers','spear','greatsword','gauntlets','hammer','scythe','glaive','whip','chain','staff'];
	window.MELEE_WEAPONS = {
		order: order,
		weapons: {
			sword:sword, daggers:daggers, spear:spear, greatsword:greatsword, gauntlets:gauntlets,
			hammer:hammer, scythe:scythe, glaive:glaive, whip:whip, chain:chain, staff:staff
		}
	};
})();
