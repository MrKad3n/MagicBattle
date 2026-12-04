/* =============================================================
   rig-editor.js — the Rig Editor (pages/rig-editor.html, opened from Settings).

   It runs the real game in a hidden frame (so the rigs have everything they need), stops the game's own loop, and
   draws a rig into the game's canvas itself, in exactly the pose you pick. You can:
     · pick a rig (player, Seraphel, Deep Root Horror, Inferno Dragon), its tier, phase and state / attack
     · move, turn, scale or hide any part (sliders, arrow keys, or drag on the stage) and nudge joints
     · edit a state's pose numbers, and its keyframes on the timeline (free keyframes for the bosses' own states,
       wind-up / strike / follow-through for cuts)
     · play it, scrub it, undo, and copy the code (the whole edit set) to hand over.
   The code is the object in window.RIG_EDITS; it replaces js/data/rig-edits.js. How each rig reads it: js/core/rig-edits.js.
   ============================================================= */
(function(){
	'use strict';
	const $ = (s, el) => (el || document).querySelector(s);
	function h(tag, props){
		const e = document.createElement(tag);
		if(props) for(const k in props){ if(k === 'text') e.textContent = props[k]; else if(k === 'html') e.innerHTML = props[k]; else if(k === 'style') e.style.cssText = props[k]; else if(k.startsWith('on')) e.addEventListener(k.slice(2), props[k]); else if(k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); }
		for(let i = 2; i < arguments.length; i++){ const c = arguments[i]; if(c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
		return e;
	}
	const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
	const r3 = (v) => Math.round(v * 1000) / 1000;
	const DRAFT = 'magicBattle_rigEditorDraft';

	/* ============================================================ adapters: what each rig exposes */
	const NP = (id, label, min, max, step, group) => ({ id, label, min, max, step, group });
	const AP = (id, label, group) => NP(id, label, -3.6, 3.6, 0.01, group);
	const S = (id, label, kind, dur) => ({ id, label, kind, dur: dur || 1 });      // kind: static | anim (free keyframes) | cut (wind-up, strike, follow-through)
	const TIERS = ['Base', '★ Alpha', '★★ Elder', '★★★ Tyrant'];
	const SIZE_K = [1, 1.1, 1.2, 1.3];
	const ADAPTERS = {};

		/* extra numbers for bending chains and moving single joints, added to each rig's own poses (all default to 0 = unchanged) */
	const SEG = (prefix, n, group, labelFn, lim) => Array.from({ length: n }, (_, i) => NP(prefix + i, labelFn(i), -lim, lim, 0.01, group));
	ADAPTERS.deepRoot = {
		label: 'Deep Root Horror', tiers: TIERS, phases: true, range: 150, step: 0.5, zoom: 0.85,
		unit(){ return 1; },
		params: [
			NP('lean', 'Lean', -1, 1, 0.01, 'Body'), NP('crouch', 'Crouch (px)', -40, 100, 0.5, 'Body'), NP('hang', 'Head tilt', -1.3, 1.3, 0.01, 'Body'),
			NP('jaw', 'Jaw open', 0, 1, 0.01, 'Body'), NP('ribs', 'Rib gate open', 0, 1, 0.01, 'Body'), NP('core', 'Core glow', 0, 1, 0.01, 'Body'),
			NP('shake', 'Shake', 0, 5, 0.1, 'Body'), NP('tuck', 'Legs tucked', 0, 1, 0.01, 'Body'),
			AP('a1', 'Upper arm', 'Club arm'), AP('a2', 'Elbow bend', 'Club arm'),
			AP('b1', 'Upper arm', 'Claw arm'), AP('b2', 'Elbow bend', 'Claw arm'),
			AP('wRoot', 'Root angle', 'Whip-vine'), AP('wAng', 'Tip angle', 'Whip-vine'), NP('wCurl', 'Curl', -0.5, 0.5, 0.005, 'Whip-vine'),
			NP('wLen', 'Length', 0.2, 3, 0.01, 'Whip-vine'), NP('wWave', 'Wave', 0, 0.5, 0.01, 'Whip-vine'), NP('wStiff', 'Stiffness', 0, 1, 0.01, 'Whip-vine'),
						NP('tFlare', 'Tendrils raised', 0, 1, 0.01, 'Tendrils'), NP('tDroop', 'Tendrils drooped', 0, 1, 0.01, 'Tendrils'),
			NP('headX', 'Head X', -80, 80, 0.5, 'Head & jaw'), NP('headY', 'Head Y', -80, 80, 0.5, 'Head & jaw'), NP('jawOff', 'Jaw angle', -1.2, 1.2, 0.01, 'Head & jaw'), NP('jawX', 'Jaw X', -40, 40, 0.5, 'Head & jaw'), NP('jawY', 'Jaw Y', -40, 40, 0.5, 'Head & jaw'),
			NP('hipDy', 'Hips up/down', -60, 60, 0.5, 'Legs'), NP('f0x', 'Near foot X', -80, 80, 0.5, 'Legs'), NP('f0y', 'Near foot Y', -80, 80, 0.5, 'Legs'), NP('f1x', 'Far foot X', -80, 80, 0.5, 'Legs'), NP('f1y', 'Far foot Y', -80, 80, 0.5, 'Legs')
		].concat(SEG('ws', 12, 'Whip-vine segments', i => 'Segment ' + (i + 1) + (i === 0 ? ' (root)' : i === 11 ? ' (tip)' : ''), 1.5),
			SEG('td0_', 9, 'Tendril 1 segments', i => 'Segment ' + (i + 1), 1), SEG('td1_', 9, 'Tendril 2 segments', i => 'Segment ' + (i + 1), 1), SEG('td2_', 9, 'Tendril 3 segments', i => 'Segment ' + (i + 1), 1)),
		states: [
			S('idle', 'Idle / walking', 'static'),
			S('windSweep', 'Timberfall — club drawn back', 'static'), S('sweep', 'Timberfall — forward cut', 'anim', 0.5), S('back', 'Timberfall — backhand', 'anim', 0.5),
			S('windOver', 'Timberfall — overhead wind-up', 'static'), S('over', 'Timberfall — overhead slam', 'anim', 0.5), S('stuck', 'Club lodged in the floor (core open)', 'static'),
			S('windClaw', 'Claw — wind-up', 'static'), S('claw', 'Claw — strike', 'anim', 0.5),
			S('windGrab', 'Strangler — whip drawn back', 'static'), S('grab', 'Strangler — whip out', 'static'),
			S('crouch', 'Rootfall — crouch', 'anim', 0.6), S('air', 'Rootfall — in the air', 'anim', 0.8), S('land', 'Rootfall — landing', 'static'),
			S('charge', 'Bramble Rush — charge', 'static'), S('cast', 'Cast (seed pods, spores, collapse)', 'static'), S('plant', 'Plant (heart bloom, root prison)', 'static'),
			S('beam', 'Rot Gaze — beam', 'static'), S('channel', 'Heart Bloom — channel', 'anim', 1.2), S('open', 'Core open (slumped)', 'static'),
			S('roar', 'Roar', 'static'), S('death', 'Death', 'anim', 1.6)
		],
		parts: [['torso', 'Torso'], ['head', 'Head'], ['jaw', 'Jaw'], ['plate', 'Shoulder plate'], ['core', 'Core'], ['ribL', 'Rib gate (back half)'], ['ribR', 'Rib gate (front half)'],
			['club', 'Club'], ['armUp', 'Club arm'], ['armUpB', 'Claw arm (upper)'], ['claw', 'Claw'], ['thigh', 'Thigh (near)'], ['shin', 'Shin (near)'], ['foot', 'Foot (near)'],
			['thighB', 'Thigh (far)'], ['shinB', 'Shin (far)'], ['footB', 'Foot (far)'], ['vine', 'Whip-vine'], ['whipTip', 'Whip tip'], ['tendril', 'Tendril 1'], ['tendril2', 'Tendril 2'], ['tendril3', 'Tendril 3']],
		skel: [['clubX', 'Club shoulder X'], ['clubY', 'Club shoulder Y'], ['clawX', 'Claw shoulder X'], ['clawY', 'Claw shoulder Y'], ['whipX', 'Whip root X'], ['whipY', 'Whip root Y'],
			['neckX', 'Neck / head X'], ['neckY', 'Neck / head Y'], ['coreX', 'Core X'], ['coreY', 'Core Y'], ['hipX', 'Hips X'], ['hipY', 'Hips Y']],
		ready(W){ return !!(W.DeepRootRig && W.DEEP_ROOT_ATLAS); },
		base(W, state, u, V){ return Object.assign({}, W.DeepRootRig.basePose(state, u, V.phase)); },
		render(W, H, V){
			const R = W.DeepRootRig, c = H.ctx, size = SIZE_K[V.tier];
			const en = this._en || (this._en = { x: 0, y: 0, w: 420, h: 380, facing: 1, hp: 10, maxHp: 10, flash: 0, dead: false, deathTimer: 0, type: 'deepRootHorror', _dr: { phase: 1, up: 0, open: false, air: false, pose: {} } });
			en.w = 420 * size; en.h = 380 * size; en.x = V.cx - en.w / 2; en.y = V.cy - en.h; en.facing = V.flip ? -1 : 1;
			en._elite = V.tier ? { tier: V.tier } : null; en._rigSnap = V.snap;
			en.dead = V.state === 'death'; en.deathTimer = V.u * 80; en.hp = en.dead ? 0 : 10;
			const D = en._dr; D.phase = V.phase; D.air = V.state === 'air'; D.pose = { n: V.state === 'idle' ? '' : V.state, u: V.u };
			R.sheet(V.tier); H.camera.x = 0; H.camera.y = 0;
			c.save(); c.translate(V.cx, V.cy); c.scale(V.zoom, V.zoom); c.translate(-V.cx, -V.cy);
			R.step(en); R.draw(en);
			c.restore();
		}
	};

	ADAPTERS.inferno = {
		label: 'Inferno Dragon (Ignaroth)', tiers: TIERS, phases: false, range: 200, step: 1, zoom: 0.65,
		unit(V){ return 1.3 * SIZE_K[V.tier]; },
		params: [
			NP('pitch', 'Body pitch', -0.6, 0.6, 0.01, 'Body'), NP('tuck', 'Legs tucked', 0, 1, 0.01, 'Body'), NP('droop', 'Droop', 0, 1, 0.01, 'Body'),
			NP('n0', 'Neck base angle', -2, 1.5, 0.01, 'Neck & head'), NP('n1', 'Neck tip angle', -2, 1.5, 0.01, 'Neck & head'), NP('head', 'Head tilt', -0.8, 0.8, 0.01, 'Neck & head'), NP('jaw', 'Jaw open', 0, 1, 0.01, 'Neck & head'),
			NP('wRot', 'Wing raise', -1.2, 1.4, 0.01, 'Wings'), NP('wAmp', 'Beat size', 0, 0.8, 0.01, 'Wings'), NP('wSpd', 'Beat speed', 0, 0.3, 0.005, 'Wings'),
						NP('tBase', 'Tail angle', -1.2, 2.2, 0.01, 'Tail'), NP('tCurl', 'Tail curl', -0.4, 0.4, 0.005, 'Tail'), NP('tWave', 'Tail wave', 0, 0.5, 0.01, 'Tail'),
			NP('nLen', 'Neck length ×', 0.3, 2, 0.01, 'Neck segments'), NP('nThick', 'Neck thickness ×', 0.3, 2, 0.01, 'Neck segments'),
			NP('tLen', 'Tail length ×', 0.3, 2, 0.01, 'Tail segments'), NP('tThick', 'Tail thickness ×', 0.3, 2, 0.01, 'Tail segments'),
			NP('headX', 'Head X', -80, 80, 0.5, 'Head & jaw'), NP('headY', 'Head Y', -80, 80, 0.5, 'Head & jaw'), NP('jawOff', 'Jaw angle', -1.2, 1.2, 0.01, 'Head & jaw'), NP('jawX', 'Jaw X', -40, 40, 0.5, 'Head & jaw'), NP('jawY', 'Jaw Y', -40, 40, 0.5, 'Head & jaw'),
			NP('wRotB', 'Far wing raise', -1.2, 1.2, 0.01, 'Wings'),
			NP('legF', 'Near foreleg', -1.5, 1.5, 0.01, 'Legs'), NP('legH', 'Near hind leg', -1.5, 1.5, 0.01, 'Legs'), NP('legFB', 'Far foreleg', -1.5, 1.5, 0.01, 'Legs'), NP('legHB', 'Far hind leg', -1.5, 1.5, 0.01, 'Legs')
		].concat(SEG('nk', 5, 'Neck segments', i => 'Neck segment ' + (i + 1) + (i === 0 ? ' (base)' : i === 4 ? ' (skull)' : ''), 1.2), SEG('tl', 9, 'Tail segments', i => 'Tail segment ' + (i + 1) + (i === 0 ? ' (base)' : i === 8 ? ' (tip)' : ''), 0.8)),
		states: [S('idle', 'Idle hover', 'static'), S('fly', 'Flying', 'static'), S('breath', 'Inferno Breath', 'anim', 1.2), S('tail', 'Tail lash', 'anim', 0.9), S('roar', 'Roar', 'static'),
			S('dive', 'Dive', 'static'), S('open', 'Knocked down (open)', 'static'), S('death', 'Death', 'anim', 1.6)],
		parts: [['torso', 'Torso'], ['neck', 'Neck'], ['head', 'Head'], ['jaw', 'Jaw'], ['tail', 'Tail'], ['wing', 'Wing (near)'], ['wingB', 'Wing (far)'],
			['foreleg', 'Foreleg (near)'], ['forelegB', 'Foreleg (far)'], ['hindleg', 'Hind leg (near)'], ['hindlegB', 'Hind leg (far)']],
		skel: [['neckX', 'Neck base X'], ['neckY', 'Neck base Y'], ['tailX', 'Tail base X'], ['tailY', 'Tail base Y'], ['wingX', 'Wing root X'], ['wingY', 'Wing root Y'],
			['shoulderX', 'Shoulders X'], ['shoulderY', 'Shoulders Y'], ['hipX', 'Hips X'], ['hipY', 'Hips Y']],
		ready(W){ return !!(W.InfernoRig && W.INFERNO_ATLAS); },
		base(W, state, u){ return Object.assign({}, W.InfernoRig.basePose(state, u)); },
		render(W, H, V){
			const R = W.InfernoRig, c = H.ctx, size = SIZE_K[V.tier];
			const en = this._en || (this._en = { x: 0, y: 0, w: 480, h: 360, facing: 1, hp: 10, maxHp: 10, flash: 0, dead: false, deathTimer: 0, vx: 0, vy: 0, type: 'fireDragon', _id: { anim: {}, open: 0, hitFlash: 0, age: 0 } });
			const rows = { idle: 0, fly: 1, breath: 2, tail: 3, roar: 4, dive: 5, death: 6, open: 0 };
			en.w = 480 * size; en.h = 360 * size; en.x = V.cx - en.w / 2; en.y = V.cy - en.h / 2 - 170 * size; en.facing = V.flip ? -1 : 1;
			en._elite = V.tier ? { tier: V.tier } : null; en._rigSnap = V.snap;
			en.dead = V.state === 'death'; en.deathTimer = V.u * 70; en.hp = en.dead ? 0 : 10;
			const D = en._id; D.tier = V.tier; D.open = V.state === 'open' ? 1 : 0; D.anim = { row: rows[V.state] || 0, t: V.u * 100, dur: 100, loop: false };
			R.sheet(V.tier); H.camera.x = 0; H.camera.y = 0;
			const oy = en.y + en.h / 2;      // the rig's origin is the middle of his hitbox
			c.save(); c.translate(V.cx, oy); c.scale(V.zoom, V.zoom); c.translate(-V.cx, -oy);
			R.step(en); R.draw(en, V.tier);
			c.restore();
		},
		originDy(V){ return -170 * SIZE_K[V.tier]; }
	};

	ADAPTERS.seraphel = {
		label: 'Seraphel', tiers: TIERS, phases: true, range: 40, step: 0.1, zoom: 1.2,
		unit(){ return 3; },
		params: [
			NP('lean', 'Lean', -0.6, 0.6, 0.01, 'Body'), NP('L', 'Legs spread', -0.5, 1, 0.01, 'Body'), NP('W', 'Wing spread', 0, 1, 0.01, 'Body'),
						AP('U', 'Sword arm', 'Arms & sword'), AP('E', 'Elbow bend', 'Arms & sword'), AP('S', 'Sword angle', 'Arms & sword'), AP('B', 'Back arm', 'Arms & sword'), AP('EB', 'Back elbow', 'Arms & sword'),
			AP('LF', 'Front leg', 'Legs'), AP('LB', 'Back leg', 'Legs'), AP('KF', 'Front knee bend', 'Legs'), AP('KB', 'Back knee bend', 'Legs'),
			AP('HD', 'Head tilt', 'Head & wings'), AP('WF', 'Far wing', 'Head & wings'), AP('WN', 'Near wing', 'Head & wings')
		],
		states: [S('idle', 'Idle', 'static'), S('glide', 'Gliding', 'static'), S('guard', 'Severed Guard', 'static'), S('stun', 'Staggered', 'static'), S('cast', 'Cast (halo, skyfall…)', 'static'),
			S('release', 'Release (beam, collapse)', 'static'), S('dash', 'Dash / lunge', 'static'), S('slashA', 'Dawnblade cut A', 'cut', 0.9), S('slashB', 'Dawnblade cut B', 'cut', 0.9),
			S('overhead', 'Sunbreaker (overhead)', 'cut', 1.1), S('thrust', 'Lightstep thrust', 'cut', 0.9), S('cross', 'Crosslight cut', 'cut', 0.9)],
		parts: [['helm', 'Helm'], ['halo', 'Halo'], ['halo_cracked', 'Halo (cracked)'], ['torso', 'Torso'], ['tabard', 'Tabard'], ['pauldron', 'Pauldron'],
			['upperArm', 'Upper arm (sword arm)'], ['forearm', 'Forearm (sword arm)'], ['upperArmB', 'Upper arm (back)'], ['forearmB', 'Forearm (back)'],
			['thigh', 'Thigh (near)'], ['shin', 'Shin (near)'], ['boot', 'Boot (near)'], ['thighB', 'Thigh (far)'], ['shinB', 'Shin (far)'], ['bootB', 'Boot (far)'],
			['wing', 'Wing (near)'], ['wingFar', 'Wing (far)'], ['wingExtra', 'Wings (extra pairs)'], ['wing_broken', 'Wing — phase 2'], ['wing_brokenFar', 'Wing (far) — phase 2'],
			['sword', 'Sword'], ['sword_broken', 'Sword — phase 2']],
					skel: [['hipX', 'Hips X', 40, 0.2, 'Skeleton (units)'], ['hipY', 'Hips height', 40, 0.2, 'Skeleton (units)'], ['spine', 'Spine length', 30, 0.2, 'Skeleton (units)'], ['neck', 'Neck / head height', 30, 0.2, 'Skeleton (units)'],
				['shFx', 'Front shoulder X', 20, 0.2, 'Skeleton (units)'], ['shBx', 'Back shoulder X', 20, 0.2, 'Skeleton (units)'], ['shY', 'Shoulders Y', 20, 0.2, 'Skeleton (units)'],
				['arm1', 'Upper arm length', 20, 0.2, 'Skeleton (units)'], ['arm2', 'Forearm length', 20, 0.2, 'Skeleton (units)'], ['thigh', 'Leg length', 25, 0.2, 'Skeleton (units)'], ['wingLift', 'Wings raised (all poses)', 1.5, 0.01, 'Skeleton (units)']],
			ready(W){ return !!(W.SeraphelKit && W.SeraphelKit.previewDraw); },
		base(W, state, u){
			const d = W.SeraphelKit.POSE_DEF[state];
			if(!Array.isArray(d)) return Object.assign({}, d);
			return W.RigEdits.sampleKeys([{ t: 0, p: d[0] }, { t: 0.5, p: d[1] }, { t: 1, p: d[2] }], u);
		},
		render(W, H, V){
			const c = H.ctx;
			c.save(); c.translate(V.cx, V.cy); c.scale(V.zoom, V.zoom); c.translate(-V.cx, -V.cy);
			W.SeraphelKit.previewDraw(c, V.cx, V.cy, 3, { pose: V.pose, tier: V.tier, phase2: V.phase === 2, t: V.snap ? 0 : V.frame, glow: 0, flip: V.flip });
			c.restore();
		}
	};

	const SET_LABELS = { SLASH: 'Slash', CROSS: 'Cross cut', HEAVY: 'Heavy overhead', THRUST: 'Thrust', UPPER: 'Upper cut', DOWN: 'Downward strike', PUNCH: 'Punch', COMPACT: 'Compact cut', BACKSTEP: 'Backstep strike', SPIN: 'Spin', OVERHEAD: 'Overhead', VAULT: 'Vault', WIDE: 'Wide sweep', LOW: 'Low sweep', RAM: 'Ram' };
	ADAPTERS.player = {
		label: 'Player (the wizard)', tiers: null, phases: false, weapons: true, range: 20, step: 0.1, zoom: 3.2,
		unit(V, W){ return this._vis || 1.5; },
		params: [
			NP('lean', 'Lean', -0.9, 0.9, 0.01, 'Body'), NP('head', 'Head tilt', -0.4, 0.4, 0.01, 'Body'), NP('hat', 'Hat tilt', -0.6, 0.6, 0.01, 'Body'),
			NP('shift', 'Hip shift (units)', -12, 12, 0.1, 'Body'), NP('crouch', 'Crouch (units)', -3, 8, 0.1, 'Body'),
			AP('armF', 'Front arm', 'Arms & weapon'), AP('armB', 'Back arm', 'Arms & weapon'), AP('sword', 'Weapon angle', 'Arms & weapon'),
			AP('legF', 'Front leg', 'Legs'), AP('legB', 'Back leg', 'Legs')
		],
					states: [S('st_idle', 'Standing still (everyday)', 'static'), S('st_run', 'Running (walk cycle)', 'anim', 0.7), S('st_jump', 'Jumping (everyday)', 'static'), S('st_fall', 'Falling (everyday)', 'static'), S('st_dash', 'Dashing (everyday)', 'static')]
				.concat(Object.keys(SET_LABELS).map(k => S(k, SET_LABELS[k] + ' (' + k.toLowerCase() + ' set)', 'cut', 0.7))),
			parts(V){
				// the layered wizard (js/combat/rig-layers.js); every layer of a slot takes the slot's edit
				const list = [['head', 'Head'], ['hat', 'Hat'], ['torso', 'Torso'], ['skirt', 'Robe skirt'], ['cape', 'Cape (items)'],
					['upperArm', 'Upper arm (front)'], ['foreArm', 'Forearm (front)'], ['hand', 'Hand (front)'], ['fist', 'Fist (front)'],
					['upperArmB', 'Upper arm (back)'], ['foreArmB', 'Forearm (back)'], ['handB', 'Hand (back)'], ['fistB', 'Fist (back)'],
					['thigh', 'Thigh (front)'], ['shin', 'Shin (front)'], ['boot', 'Boot (front)'], ['thighB', 'Thigh (back)'], ['shinB', 'Shin (back)'], ['bootB', 'Boot (back)']];
				if(V && V.weapon){ list.push(['w_' + (V.weapon === 'daggers' ? 'dagger' : V.weapon), 'Weapon art — ' + V.weapon]); if(V.weapon === 'daggers') list.push(['w_dagger' + 'B', 'Weapon art — back dagger']); }
				return list;
			},
			skel(V){
				const sk = 'Skeleton (units)', out = [['thigh', 'Thigh length'], ['shin', 'Shin length'], ['hipW', 'Hip width'], ['spine', 'Spine length'], ['neck', 'Neck length'], ['shoulderW', 'Shoulder width'], ['shoulderDrop', 'Shoulder drop'],
					['upperArm', 'Upper arm length'], ['foreArm', 'Forearm length'], ['ankleY', 'Ankle height'], ['bootScale', 'Boot size']].map(([k, l]) => ['sk.' + k, l, k === 'bootScale' ? 1 : 12, 0.05, sk]);
				const w = V && V.weapon && V.weapon !== 'daggers' ? V.weapon : V && V.weapon === 'daggers' ? 'dagger' : null;
				if(w){
					const W = 'Weapon — ' + V.weapon + ' (added to the game)';
					out.push(['wpn.' + w + '.len', 'Length', 40, 0.1, W], ['wpn.' + w + '.thin', 'Thickness (± fraction)', 1, 0.01, W], ['wpn.' + w + '.main', 'Front hand grip', 1, 0.01, W]);
					const rn = V.weapon, R = 'Resting hold — ' + V.weapon;
					out.push(['rest.' + rn + '.arm', 'Front arm angle', 2, 0.01, R], ['rest.' + rn + '.w', 'Weapon angle', 2, 0.01, R], ['rest.' + rn + '.back', 'Back arm angle', 2, 0.01, R], ['rest.' + rn + '.reach', 'Arm reach', 0.5, 0.01, R]);
				}
				return out;
			},
		ready(W){ return !!(W.PlayerRig && W.PlayerRig.isReady() && W.MELEE_POSE_SETS); },
					base(W, state, u){
				if(state.startsWith('st_')) return this.capture(W, state.slice(3), u);
				const d = W.MELEE_POSE_SETS.defaults[state];
				return W.RigEdits.sampleKeys([{ t: 0, p: d.windup }, { t: 0.5, p: d.strike }, { t: 1, p: d.follow }], u);
			},
			/* the pose numbers the game's own walk / jump code works out, read back from the solved skeleton (with the edits for it left out) */
			capture(W, st, u){
				const PR = W.PlayerRig, saved = W.RIG_EDITS, r = saved && saved.player;
				const cv = W.document.createElement('canvas'); cv.width = cv.height = 8;
				const who = { w: 38, h: 74, facing: 1, flash: 0 };
				try {
					if(r && r.poses){ const c2 = Object.assign({}, saved); c2.player = Object.assign({}, r, { poses: Object.assign({}, r.poses) }); delete c2.player.poses['st_' + st]; W.RIG_EDITS = c2; }
					const gait = u * Math.PI * 2, o = { grounded: st !== 'jump' && st !== 'fall' && st !== 'dash', state: st, walkPhase: gait, vx: st === 'run' ? 4 : 0, vy: 0, frame: 0 };
					const R = PR.draw(cv.getContext('2d'), 0, 0, who, {}, o);
					const P = R.pose, SKv = PR.SK, ang = (dx, dy) => PR.angOf(dx, dy), LEGL = SKv.thigh + SKv.shin;
					const hipN = SKv.ankleY - LEGL * 0.965;
					const lg = (L) => ang(L.ax - L.hx, L.ay - L.hy);
					const r2 = (v) => Math.round(v * 1000) / 1000;
					return { lean: r2(P.lean), head: r2((P.head.a - P.lean * 0.35) / 0.6), hat: 0, shift: r2(P.hip.x), crouch: r2(P.hip.y - hipN), armF: r2(P.armF.a), armB: r2(P.armB.a), sword: r2(P.weapon ? P.weapon.a : P.armF.a), legF: r2(lg(P.legF)), legB: r2(lg(P.legB)) };
				} finally { W.RIG_EDITS = saved; }
			},
					render(W, H, V){
				const c = H.ctx, PR = W.PlayerRig, everyday = V.state.startsWith('st_');
				const who = this._who || (this._who = { w: 38, h: 74, facing: 1, flash: 0 });
			who.facing = V.flip ? -1 : 1;
			this._vis = PR.scaleFor(who);
			c.save(); c.translate(V.cx, V.cy); c.scale(V.zoom, V.zoom); c.translate(-V.cx, -V.cy);
			PR.draw(c, V.cx - who.w / 2, V.cy - who.h, who, V.pose, everyday ? { grounded: V.state !== 'st_jump' && V.state !== 'st_fall' && V.state !== 'st_dash', state: V.state.slice(3), walkPhase: V.u * Math.PI * 2, vx: V.state === 'st_run' ? 4 : 0, vy: 0, weapon: V.weapon, rest: !!V.weapon, frame: V.snap ? 0 : V.frame } : { grounded: true, state: 'attack', angleLegs: true, weapon: V.weapon, frame: V.snap ? 0 : V.frame, vx: 0, vy: 0 });
			c.restore();
		}
	};

	/* ============================================================ state */
	let win = null, H = null, ready = false;
	let edits = { version: 1 };
	let undoStack = [], redoStack = [];
	const view = { rig: 'deepRoot', tier: 0, phase: 1, state: 'idle', u: 0, playing: false, speed: 1, zoom: 1, flip: false, solo: false, part: null, key: 0, weapon: 'sword', panX: 0, panY: 0, blink: 0, frame: 0 };
	const A = () => ADAPTERS[view.rig];
	const stateDef = () => A().states.find(s => s.id === view.state) || A().states[0];
	const rigEd = (create) => { let r = edits[view.rig]; if(!r && create) r = edits[view.rig] = {}; return r || null; };
	const partsEd = (create) => { const r = rigEd(create); if(!r) return null; if(!r.parts && create) r.parts = {}; return r.parts || null; };
	const keysOf = () => { const r = rigEd(false); return (r && r.poses && r.poses[view.state]) || null; };
	const skelEd = (create) => { const r = rigEd(create); if(!r) return null; if(!r.skel && create) r.skel = {}; return r.skel || null; };

	function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200); }

	/* ---- history ---- */
	function snapshot(){ return JSON.stringify(edits); }
	function commit(before){
		// call with the snapshot taken before the change
		if(before === snapshot()) return;
		undoStack.push(before); if(undoStack.length > 120) undoStack.shift(); redoStack.length = 0;
		saveDraft(); refreshModified();
	}
	function saveDraft(){ try { localStorage.setItem(DRAFT, snapshot()); } catch(e){} }
	function restore(json){ edits = JSON.parse(json); applyToGame(); saveDraft(); rebuildAll(); }
	function undo(){ if(!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); }
	function redo(){ if(!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); }

	/* push the edits into the game frame, so its rigs read them (and rewrite their pose tables) */
	function applyToGame(){
		if(!win) return;
		win.RIG_EDITS = edits;
		try { win.SeraphelKit.applyEdits(); } catch(e){}
				try { win.MELEE_POSE_SETS.applyEdits(); } catch(e){}
		try { win.PlayerRig.applyEdits(); } catch(e){}
	}

	/* ---- keyframes ---- */
	function initKeys(){
		const a = A(), st = stateDef(), W = win, V = { phase: view.phase };
		const mk = (t) => ({ t, p: roundP(a.base(W, st.id, t, V)) });
		const keys = st.kind === 'static' ? [mk(0)] : [mk(0), mk(0.5), mk(1)];
		const r = rigEd(true); if(!r.poses) r.poses = {}; r.poses[st.id] = keys;
		return keys;
	}
	function roundP(p){ const o = {}; for(const k in p) o[k] = r3(p[k]); return o; }
	function curParams(){
		const keys = keysOf();
		if(keys) return win.RigEdits.sampleKeys(keys, stateDef().kind === 'static' ? 0 : view.u);
		return A().base(win, view.state, stateDef().kind === 'static' ? 0 : view.u, { phase: view.phase });
	}
	function selectedKey(){ const k = keysOf(); if(!k) return null; return k[clamp(view.key, 0, k.length - 1)]; }
	function setParam(id, val){
		const before = view._before || snapshot();
		let keys = keysOf(); if(!keys) keys = initKeys();
		const st = stateDef();
		if(st.kind !== 'static'){
			// editing while the playhead sits between keys: edit the nearest key (or the selected one)
			if(view.playing) return;
		}
		const k = selectedKey(); k.p[id] = r3(val);
		applyToGame();
		return before;
	}

	/* ============================================================ UI: top bar */
	function fillSelect(sel, items, value){ sel.innerHTML = ''; items.forEach(([v, t]) => sel.appendChild(h('option', { value: v, text: t }))); if(value != null) sel.value = value; }
	function syncTop(){
		const a = A();
		fillSelect($('#selRig'), Object.keys(ADAPTERS).map(k => [k, ADAPTERS[k].label]), view.rig);
		$('#grpTier').style.display = a.tiers ? '' : 'none';
		if(a.tiers) fillSelect($('#selTier'), a.tiers.map((t, i) => [i, t]), view.tier);
		$('#grpPhase').style.display = a.phases ? '' : 'none';
		$('#selPhase').options[1].textContent = view.rig === 'seraphel' ? '2 (broken wings & blade)' : '2 (enraged)';
		$('#selPhase').value = view.phase;
		$('#grpWeapon').style.display = a.weapons ? '' : 'none';
		if(a.weapons && win && win.MELEE_WEAPONS && !$('#selWeapon').options.length) fillSelect($('#selWeapon'), win.MELEE_WEAPONS.order.map(w => [w, w]), view.weapon);
		const mods = new Set(Object.keys((rigEd(false) && rigEd(false).poses) || {}));
		fillSelect($('#selState'), a.states.map(s => [s.id, (mods.has(s.id) ? '● ' : '') + s.label]), view.state);
		$('#btnPlay').textContent = view.playing ? '❚❚ Pause' : '▶ Play';
		$('#btnPlay').classList.toggle('on', view.playing);
		$('#btnFlip').classList.toggle('on', view.flip);
	}
	function refreshModified(){ syncTop(); buildParts(); buildTimeline(); }

	/* ============================================================ UI: parts (left) */
	function numRow(label, min, max, step, value, def, onInput, onChange){
		const rng = h('input', { type: 'range', min, max, step, value });
		const num = h('input', { type: 'number', step, value: r3(value) });
		const row = h('div', { class: 'row' + (Math.abs(value - def) > 1e-6 ? ' changed' : '') }, h('label', { text: label, title: label }), rng, num);
		rng.addEventListener('input', () => { num.value = r3(+rng.value); row.classList.toggle('changed', Math.abs(+rng.value - def) > 1e-6); onInput(+rng.value); });
		rng.addEventListener('change', () => onChange && onChange());
		num.addEventListener('change', () => { const v = +num.value || 0; rng.value = v; num.value = r3(v); row.classList.toggle('changed', Math.abs(v - def) > 1e-6); onInput(v); onChange && onChange(); });
		row._set = (v) => { rng.value = v; num.value = r3(v); row.classList.toggle('changed', Math.abs(v - def) > 1e-6); };
		return row;
	}
			/* a part's placement is either fixed (parts.<id>) or, with "animate in this pose" on, a number riding on the selected keyframe ('pt.<id>.<prop>') */
	const PT = (id, key) => 'pt.' + id + '.' + key;
	const ptDefault = (key) => (key === 'sx' || key === 'sy' || key === 'alpha') ? 1 : 0;
	function getPartVal(id, key){
		if(view.animPart){ const k = selectedKey(), v = k && k.p[PT(id, key)]; return v == null ? ptDefault(key) : v; }
		const e = (partsEd(false) || {})[id]; return e && e[key] != null ? e[key] : ptDefault(key);
	}
	function setPartVal(id, key, v){
		if(view.animPart){
			let keys = keysOf(); if(!keys) keys = initKeys();
			const name = PT(id, key); keys.forEach(k => { if(k.p[name] == null) k.p[name] = ptDefault(key); });
			selectedKey().p[name] = r3(v); applyToGame();
		} else { const p = partsEd(true); p[id] = p[id] || {}; p[id][key] = r3(v); }
	}
	function animatedParts(){
		const out = new Set(), r = rigEd(false); if(!r || !r.poses) return out;
		for(const s in r.poses) r.poses[s].forEach(k => { for(const n in k.p) if(n.startsWith('pt.')){ const m = /^pt\.(.+)\.[a-z]+$/.exec(n); if(m) out.add(m[1]); } });
		return out;
	}
	let partRows = {};
	function partList(){ const a = A(); return typeof a.parts === 'function' ? a.parts(view) : a.parts; }
function buildParts(){
				const L = $('#left'), a = A(), pe = partsEd(false) || {}, anim = animatedParts();
		L.innerHTML = '';
		L.appendChild(h('h3', { text: 'Parts' }));
		L.appendChild(h('div', { class: 'note', text: 'Pick a part, then use its sliders, the arrow keys, or drag on the stage. The eye hides a part. Parts marked (far)/(back) are the shaded copies.' }));
				partList().forEach(([id, label]) => {
			const e = pe[id], modded = e && (e.dx || e.dy || e.rot || (e.sx != null && e.sx !== 1) || (e.sy != null && e.sy !== 1) || (e.alpha != null && e.alpha !== 1) || e.hide);
			const eye = h('input', { type: 'checkbox', class: 'eye', title: 'Visible' }); eye.checked = !(e && e.hide);
			eye.addEventListener('click', ev => ev.stopPropagation());
			eye.addEventListener('change', () => { const b = snapshot(); const p = partsEd(true); p[id] = p[id] || {}; p[id].hide = !eye.checked; commit(b); });
			const row = h('div', { class: 'part' + (view.part === id ? ' sel' : ''), onclick: () => { view.part = view.part === id ? null : id; view.blink = performance.now() + 900; buildParts(); } }, eye, h('span', { class: 'nm', text: label }), modded ? h('span', { class: 'mod', text: '●' }) : null, anim.has(id) ? h('span', { class: 'mod', title: 'animated in some pose', text: '◆' }) : null);
			L.appendChild(row);
		});
		if(view.part){
			const id = view.part, label = (partList().find(p => p[0] === id) || [])[1], e = pe[id] || {}, R = a.range;
						L.appendChild(h('h3', { text: 'Placement — ' + label }));
			L.appendChild(h('div', { class: 'btns' }, h('button', { class: view.animPart ? 'on' : '', text: view.animPart ? 'Animated: this pose only ✓' : 'Fixed (all poses)', title: 'Fixed: the part sits there in every pose. Animated: the numbers below belong to the selected keyframe of this state, so the part moves with the timeline.', onclick: () => { view.animPart = !view.animPart; buildParts(); } })));
			L.appendChild(h('div', { class: 'note', text: view.animPart ? 'Animated: these numbers are stored in the selected keyframe of ' + stateDef().label + ' (added on top of the fixed placement). Pick another keyframe to give it a different value.' : 'Fixed placement, the same in every pose. Turn on "Animated" to move this part only in the current pose.' }));
			L.appendChild(h('div', { class: 'note', text: 'In the part\'s own frame, in rig units. The number boxes accept any value, past the slider ends.' }));
			partRows = {};
			const mk = (key, lab, min, max, step, def) => {
				let before = null;
									const row = numRow(lab, min, max, step, getPartVal(id, key), def, v => {
					if(before == null) before = snapshot();
					if(view.playing) togglePlay(false);
					setPartVal(id, key, v);
				}, () => { if(before != null){ commit(before); before = null; buildParts(); } });
				partRows[key] = row; L.appendChild(row);
			};
			mk('dx', 'Move X', -R * 2, R * 2, a.step / 5, 0); mk('dy', 'Move Y', -R * 2, R * 2, a.step / 5, 0); mk('rot', 'Turn', -6.3, 6.3, 0.01, 0); mk('sx', 'Scale X (− mirrors)', -4, 6, 0.01, 1); mk('sy', 'Scale Y (− flips)', -4, 6, 0.01, 1); mk('alpha', 'Opacity', 0, 1, 0.01, 1);
			const b = h('div', { class: 'btns' },
				h('button', { text: 'Reset part', onclick: () => { const bf = snapshot(); const p = partsEd(false); if(p) delete p[id]; const ks = keysOf(); if(ks) ks.forEach(k => { for(const n in k.p) if(n.startsWith('pt.' + id + '.')) delete k.p[n]; }); applyToGame(); commit(bf); buildParts(); } }),
				h('button', { text: view.solo ? 'Show all parts' : 'Solo part', class: view.solo ? 'on' : '', onclick: () => { view.solo = !view.solo; buildParts(); } }),
				h('button', { text: 'Blink', onclick: () => { view.blink = performance.now() + 900; } }));
			L.appendChild(b);
		}
				const sk = typeof a.skel === 'function' ? a.skel(view) : a.skel;
		if(sk.length){
			const se = skelEd(false) || {};
			let grp = null;
			sk.forEach(([key, lab, rng, stp, g]) => {
				if(g !== grp){ grp = g; L.appendChild(h('h3', { text: g || 'Joints' })); if(g == null) L.appendChild(h('div', { class: 'note', text: 'Moves where a limb, the neck or the core is attached (everything hanging from it follows).' })); else if(/Skeleton|Weapon|Resting/.test(g)) L.appendChild(h('div', { class: 'note', text: 'Added to the game\'s own number (0 = unchanged).' })); }
				let before = null; const R2 = rng || a.range;
				L.appendChild(numRow(lab, -R2, R2, stp || a.step / 5, se[key] || 0, 0, v => { if(before == null) before = snapshot(); skelEd(true)[key] = r3(v); applyToGame(); }, () => { if(before != null){ commit(before); before = null; } }));
			});
		}
	}

	/* ============================================================ UI: pose (right) */
	let paramRows = {};
	function buildParams(){
		const Rr = $('#right'), a = A(), st = stateDef();
		Rr.innerHTML = '';
		const keys = keysOf();
		Rr.appendChild(h('h3', { text: st.label }));
		const kindNote = st.kind === 'static' ? 'A single pose: the game holds it for as long as this state lasts.' : st.kind === 'cut' ? 'Three poses: wind-up, strike and follow-through. The game blends between them.' : 'An animated state: add keyframes on the timeline to change how it moves.';
		Rr.appendChild(h('div', { class: 'note', text: kindNote + (keys ? '' : ' Not edited yet — this is the pose the game uses today. Move any slider to start editing it.') }));
		if(st.kind !== 'static' && keys){
			const k = selectedKey();
			Rr.appendChild(h('div', { class: 'note', html: 'Editing keyframe <b>' + (st.kind === 'cut' ? ['wind-up', 'strike', 'follow-through'][clamp(view.key, 0, 2)] : '#' + (view.key + 1) + ' at ' + Math.round(k.t * 100) + '%') + '</b>' }));
		}
		paramRows = {};
		const cur = curParams(), base = a.base(win, st.id, st.kind === 'static' ? 0 : (view.playing ? view.u : (selectedKey() ? selectedKey().t : view.u)), { phase: view.phase });
		let group = null;
		const order = []; a.params.forEach(p => { if(order.indexOf(p.group) < 0) order.push(p.group); });
		a.params.slice().sort((x, y) => order.indexOf(x.group) - order.indexOf(y.group)).forEach(p => {
			if(p.group !== group){ group = p.group; Rr.appendChild(h('h3', { text: group })); }
			let before = null;
			const span = p.max - p.min, row = numRow(p.label, p.min - span * 0.5, p.max + span * 0.5, p.step, cur[p.id] != null ? cur[p.id] : 0, base[p.id] != null ? base[p.id] : 0, v => {
				if(before == null) before = snapshot();
				if(view.playing){ togglePlay(false); }
				setParam(p.id, v);
			}, () => { if(before != null){ commit(before); before = null; buildTimeline(); syncTop(); } });
			paramRows[p.id] = row; Rr.appendChild(row);
		});
		Rr.appendChild(h('div', { class: 'btns', style: 'margin-top:12px' },
			h('button', { class: 'warn', text: 'Reset this state', onclick: () => { const b = snapshot(); const r = rigEd(false); if(r && r.poses) delete r.poses[view.state]; applyToGame(); commit(b); view.key = 0; rebuildAll(); } }),
			h('button', { class: 'warn', text: 'Reset whole rig', onclick: () => { if(!confirm('Throw away every edit to ' + a.label + '?')) return; const b = snapshot(); delete edits[view.rig]; applyToGame(); commit(b); view.part = null; rebuildAll(); } })));
	}
	function syncParamValues(){
		const cur = curParams();
		for(const id in paramRows) if(cur[id] != null) paramRows[id]._set(cur[id]);
	}

	/* ============================================================ UI: timeline */
	function buildTimeline(){
		const top = $('#tlTop'), track = $('#track'), st = stateDef(), keys = keysOf();
		top.innerHTML = '';
		[...track.querySelectorAll('.key,.tick,.klabel')].forEach(e => e.remove());
		for(let i = 0; i <= 10; i++) track.appendChild(h('div', { class: 'tick', style: 'left:' + (i * 10) + '%' }));
		top.appendChild(h('b', { text: st.label }));
		top.appendChild(h('span', { class: 'dim', text: st.kind === 'static' ? '· single pose (nothing to animate)' : st.kind === 'cut' ? '· wind-up → strike → follow-through' : '· drag diamonds to retime, click the bar to scrub' }));
		if(st.kind === 'anim'){
			top.appendChild(h('button', { text: '+ Key at playhead', onclick: () => {
				const b = snapshot(); let ks = keysOf(); if(!ks) ks = initKeys();
				const p = roundP(curParams()); ks.push({ t: r3(view.u), p }); ks.sort((x, y) => x.t - y.t); view.key = ks.findIndex(k => k.p === p);
				applyToGame(); commit(b); rebuildAll();
			} }));
			top.appendChild(h('button', { text: 'Delete key', onclick: () => {
				const ks = keysOf(); if(!ks || ks.length <= 1) return;
				const b = snapshot(); ks.splice(clamp(view.key, 0, ks.length - 1), 1); view.key = clamp(view.key, 0, ks.length - 1);
				applyToGame(); commit(b); rebuildAll();
			} }));
		}
		const dur = h('span', { class: 'dim', text: 'Length ' + stateDef().dur + ' s' });
		top.appendChild(dur);
		if(st.kind === 'static'){ $('#head').style.display = 'none'; track.style.opacity = 0.45; }
		else { $('#head').style.display = ''; track.style.opacity = 1; }
		const shown = keys || (st.kind === 'static' ? [{ t: 0 }] : [{ t: 0 }, { t: 0.5 }, { t: 1 }]);
		shown.forEach((k, i) => {
			const d = h('div', { class: 'key' + (keys && i === view.key ? ' sel' : ''), style: 'left:' + (k.t * 100) + '%', title: st.kind === 'cut' ? ['Wind-up', 'Strike', 'Follow-through'][i] : 'Keyframe ' + (i + 1) });
			d.addEventListener('pointerdown', ev => {
				ev.stopPropagation(); if(st.kind === 'static') return;
				togglePlay(false);
				if(!keysOf()) initKeys();
				view.key = i; view.u = keysOf()[i].t; buildParams(); buildTimeline();
				if(st.kind !== 'anim') return;
				const ks = keysOf(), b = snapshot(), rect = track.getBoundingClientRect(), key = ks[i];
				const move = e2 => { const lo = i > 0 ? ks[i - 1].t + 0.01 : 0, hi = i < ks.length - 1 ? ks[i + 1].t - 0.01 : 1; key.t = r3(clamp((e2.clientX - rect.left) / rect.width, lo, hi)); view.u = key.t; applyToGame(); d.style.left = key.t * 100 + '%'; };
				const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); commit(b); buildTimeline(); };
				addEventListener('pointermove', move); addEventListener('pointerup', up);
			});
			track.appendChild(d);
			if(st.kind === 'cut') track.appendChild(h('div', { class: 'klabel', style: 'left:' + (k.t * 100) + '%', text: ['wind-up', 'strike', 'follow'][i] }));
		});
		updateHead();
	}
	function updateHead(){ $('#head').style.left = (view.u * 100) + '%'; }
	function nearestKey(){ const ks = keysOf(); if(!ks) return 0; let b = 0; ks.forEach((k, i) => { if(Math.abs(k.t - view.u) < Math.abs(ks[b].t - view.u)) b = i; }); return b; }
	$('#track').addEventListener('pointerdown', ev => {
		if(stateDef().kind === 'static') return;
		const rect = $('#track').getBoundingClientRect();
		togglePlay(false);
		view.u = clamp((ev.clientX - rect.left) / rect.width, 0, 1); updateHead(); syncParamValues();
		const move = e2 => { view.u = clamp((e2.clientX - rect.left) / rect.width, 0, 1); updateHead(); syncParamValues(); };
		const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); view.key = nearestKey(); buildParams(); buildTimeline(); };
		addEventListener('pointermove', move); addEventListener('pointerup', up);
	});
	function togglePlay(on){
		view.playing = on == null ? !view.playing : on;
		$('#btnPlay').textContent = view.playing ? '❚❚ Pause' : '▶ Play';
		$('#btnPlay').classList.toggle('on', view.playing);
	}

	function rebuildAll(){ syncTop(); buildParts(); buildParams(); buildTimeline(); }

	/* ============================================================ stage */
	function derivedEdits(now){
		const blinkHide = view.part && now < view.blink && Math.floor(now / 110) % 2 === 0;
		if(!(view.solo && view.part) && !blinkHide) return edits;
		const r = Object.assign({}, edits[view.rig] || {}), parts = Object.assign({}, r.parts || {});
		if(view.solo && view.part) partList().forEach(([id]) => { if(id !== view.part) parts[id] = Object.assign({}, parts[id], { hide: true }); });
		if(blinkHide) parts[view.part] = Object.assign({}, parts[view.part], { hide: true });
		r.parts = parts;
		const d = Object.assign({}, edits); d[view.rig] = r; return d;
	}
	let last = performance.now();
	function frame(now){
		requestAnimationFrame(frame);
		const dt = Math.min(0.1, (now - last) / 1000); last = now;
		if(!ready) return;
		const a = A(), st = stateDef();
		view.frame++;
		if(view.playing && st.kind !== 'static'){
			view.u += dt * view.speed / st.dur; if(view.u > 1) view.u -= 1;
			updateHead(); if(view.frame % 4 === 0) syncParamValues();
		}
		try { render(a, st, now); } catch(e){ if(!frame._err){ frame._err = true; console.error(e); toast('Preview error: ' + e.message); } }
	}
	function render(a, st, now){
		const W = win, c = H.ctx, cv = H.canvas;
		const u = st.kind === 'static' ? 0 : view.u;
		W.RIG_EDITS = derivedEdits(now);
		c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		const bg = c.createLinearGradient(0, 0, 0, cv.height); bg.addColorStop(0, '#171d2e'); bg.addColorStop(1, '#0d1019');
		c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
		const k = cv.width / Math.max(1, $('#game').clientWidth);
		const cx = cv.width * 0.5 + view.panX * k, cy = cv.height * 0.8 + view.panY * k;
		view._k = k;
		// ground and a faint grid
		c.save();
		c.strokeStyle = 'rgba(120,140,190,0.10)'; c.lineWidth = 1;
		const gs = 50 * view.zoom * k;
		for(let x = cx % gs; x < cv.width; x += gs){ c.beginPath(); c.moveTo(x, 0); c.lineTo(x, cv.height); c.stroke(); }
		for(let y = cy % gs; y < cv.height; y += gs){ c.beginPath(); c.moveTo(0, y); c.lineTo(cv.width, y); c.stroke(); }
		c.strokeStyle = 'rgba(160,180,230,0.35)'; c.beginPath(); c.moveTo(0, cy); c.lineTo(cv.width, cy); c.stroke();
		c.strokeStyle = 'rgba(160,180,230,0.35)'; c.beginPath(); c.moveTo(cx, cy - 8); c.lineTo(cx, cy + 8); c.stroke();
		c.restore();
		const V = { cx, cy, zoom: view.zoom * k, flip: view.flip, tier: view.tier, phase: view.phase, state: st.id, u, snap: !view.playing, frame: view.frame, weapon: view.weapon, pose: null };
		if(a.base && (view.rig === 'seraphel' || view.rig === 'player')){ V.pose = curParams(); }
		H.camera.x = 0; H.camera.y = 0;
		a.render(W, H, V);
		$('#hud').textContent = a.label + (a.tiers ? ' · ' + a.tiers[view.tier] : '') + ' · ' + st.label + (st.kind !== 'static' ? ' · ' + Math.round(u * 100) + '%' : '') + (keysOf() ? '  ● edited' : '');
	}

	/* dragging on the stage: move the selected part (screen directions), right/middle drag pans, wheel zooms */
	(function(){
		const ov = $('#overlay');
		ov.addEventListener('contextmenu', e => e.preventDefault());
		ov.addEventListener('wheel', e => { e.preventDefault(); view.zoom = clamp(view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 0.3, 6); $('#rngZoom').value = view.zoom; }, { passive: false });
		ov.addEventListener('pointerdown', e => {
			ov.setPointerCapture(e.pointerId);
			const pan = e.button !== 0 || !view.part, sx = e.clientX, sy = e.clientY;
						if(!pan && view.playing) togglePlay(false);
			const e0 = view.part ? { dx: getPartVal(view.part, 'dx'), dy: getPartVal(view.part, 'dy') } : null, before = snapshot();
			const move = ev => {
				const ddx = ev.clientX - sx, ddy = ev.clientY - sy;
				if(pan){ view.panX += ev.movementX; view.panY += ev.movementY; return; }
				const unit = (A().unit({ tier: view.tier }, win) || 1) * view.zoom, s = view.flip ? -1 : 1;
								const nx = e0.dx + ddx / unit * s, ny = e0.dy + ddy / unit;
				setPartVal(view.part, 'dx', nx); setPartVal(view.part, 'dy', ny);
				if(partRows.dx){ partRows.dx._set(r3(nx)); partRows.dy._set(r3(ny)); }
			};
			const up = () => { ov.removeEventListener('pointermove', move); ov.removeEventListener('pointerup', up); if(!pan){ commit(before); } };
			ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', up);
		});
	})();

	addEventListener('keydown', e => {
		if(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
		if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
		if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y'){ e.preventDefault(); redo(); return; }
		if(e.key === ' '){ e.preventDefault(); togglePlay(); return; }
		if(view.part && /^Arrow/.test(e.key)){
			e.preventDefault();
						const st = (e.shiftKey ? 5 : 1) * (A().step / 5 * 2.5), b = snapshot(), s = view.flip ? -1 : 1, id = view.part;
			if(view.playing) togglePlay(false);
			let dx = getPartVal(id, 'dx'), dy = getPartVal(id, 'dy');
			if(e.key === 'ArrowLeft') dx -= st * s; if(e.key === 'ArrowRight') dx += st * s;
			if(e.key === 'ArrowUp') dy -= st; if(e.key === 'ArrowDown') dy += st;
			setPartVal(id, 'dx', dx); setPartVal(id, 'dy', dy);
			commit(b); if(partRows.dx){ partRows.dx._set(r3(dx)); partRows.dy._set(r3(dy)); }
		}
	});

	/* ============================================================ export / import */
	function cleaned(){
		const out = { version: 1 };
		for(const rig in edits){
			if(rig === 'version') continue;
			const r = edits[rig], o = {};
			if(r.parts){
				const parts = {};
				for(const id in r.parts){
					const e = r.parts[id], q = {};
					if(e.dx) q.dx = r3(e.dx); if(e.dy) q.dy = r3(e.dy); if(e.rot) q.rot = r3(e.rot);
					if(e.sx != null && e.sx !== 1) q.sx = r3(e.sx); if(e.sy != null && e.sy !== 1) q.sy = r3(e.sy); if(e.alpha != null && e.alpha !== 1) q.alpha = r3(e.alpha); if(e.hide) q.hide = true;
					if(Object.keys(q).length) parts[id] = q;
				}
				if(Object.keys(parts).length) o.parts = parts;
			}
			if(r.poses){ const poses = {}; for(const s in r.poses) if(r.poses[s] && r.poses[s].length) poses[s] = r.poses[s].map(k => ({ t: r3(k.t), p: roundP(k.p) })); if(Object.keys(poses).length) o.poses = poses; }
			if(r.skel){ const sk = {}; for(const k in r.skel) if(r.skel[k]) sk[k] = r3(r.skel[k]); if(Object.keys(sk).length) o.skel = sk; }
			if(Object.keys(o).length) out[rig] = o;
		}
		return out;
	}
	function codeText(){
		const body = JSON.stringify(cleaned(), null, 1);
		return '/* Rig Editor code. Replace the whole of js/data/rig-edits.js with this (or paste it to Claude, who will). */\nwindow.RIG_EDITS = ' + body + ';\n';
	}
	function modal(title, note, text, okLabel, onOk){
		$('#modalTitle').textContent = title; $('#modalNote').textContent = note; $('#modalText').value = text;
		$('#modalOk').textContent = okLabel; $('#modalOk').onclick = () => { if(onOk(), true) $('#modal').classList.remove('open'); };
		$('#modal').classList.add('open'); $('#modalText').focus(); $('#modalText').select();
	}
	$('#modalCancel').onclick = () => $('#modal').classList.remove('open');
	$('#btnExport').onclick = () => {
		const t = codeText();
		modal('Your rig code', 'Copied to the clipboard when you press the button. It holds every edit to every rig: paste it into chat, or over js/data/rig-edits.js.', t, 'Copy code', () => {
			const ta = $('#modalText'); ta.select();
			try { navigator.clipboard.writeText(ta.value).then(() => toast('Code copied'), () => { document.execCommand('copy'); toast('Code copied'); }); } catch(e){ document.execCommand('copy'); toast('Code copied'); }
		});
		try { navigator.clipboard.writeText(t); toast('Code copied'); } catch(e){}
	};
	$('#btnImport').onclick = () => modal('Import code', 'Paste a rig code (the whole contents of js/data/rig-edits.js, or the JSON object). It replaces the edits you have open; undo brings them back.', '', 'Import', () => {
		const txt = $('#modalText').value.trim(); if(!txt) return;
		try {
			const m = txt.match(/window\.RIG_EDITS\s*=\s*([\s\S]*?);?\s*$/);
			const obj = JSON.parse(m ? m[1] : txt); if(!obj || typeof obj !== 'object') throw new Error('not an object');
			const b = snapshot(); edits = obj; if(!edits.version) edits.version = 1; applyToGame(); commit(b); view.key = 0; rebuildAll(); toast('Imported');
		} catch(e){ toast('That code could not be read: ' + e.message); }
	});

	/* ============================================================ wiring and start-up */
	$('#selRig').onchange = e => { view.rig = e.target.value; const a = A(); view.tier = 0; view.phase = 1; view.state = a.states[0].id; view.part = null; view.key = 0; view.u = 0; view.panX = 0; view.panY = 0; view.zoom = a.zoom || 1; $('#rngZoom').value = view.zoom; togglePlay(false); rebuildAll(); };
	$('#selTier').onchange = e => { view.tier = +e.target.value; };
	$('#selPhase').onchange = e => { view.phase = +e.target.value; buildParams(); };
	$('#selWeapon').onchange = e => { view.weapon = e.target.value; buildParts(); };
	$('#selState').onchange = e => { view.state = e.target.value; view.key = 0; view.u = 0; togglePlay(false); buildParams(); buildTimeline(); };
	$('#btnPlay').onclick = () => { if(stateDef().kind === 'static'){ toast('This state is a single pose; there is nothing to play'); return; } togglePlay(); };
	$('#selSpeed').onchange = e => { view.speed = +e.target.value; };
	$('#rngZoom').oninput = e => { view.zoom = +e.target.value; };
	$('#btnFlip').onclick = () => { view.flip = !view.flip; $('#btnFlip').classList.toggle('on', view.flip); };
	$('#btnRecenter').onclick = () => { view.panX = 0; view.panY = 0; view.zoom = A().zoom || 1; $('#rngZoom').value = view.zoom; };
	$('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;

	function allReady(W){ try { return !!(W.MeleeMode && W.MeleeMode.frame > 3 && W.eval('typeof ctx') === 'object' && Object.keys(ADAPTERS).every(k => ADAPTERS[k].ready(W))); } catch(e){ return false; } }
	function boot(){
		const fr = $('#game');
		fr.src = 'pages/dungeon.html?mode=sandbox&rigeditor=1';
		const t0 = performance.now();
		const iv = setInterval(() => {
			const W = fr.contentWindow;
			if(!W) return;
			if(!allReady(W)){ if(performance.now() - t0 > 60000){ clearInterval(iv); $('#loading').textContent = 'The game did not finish loading. Reload this page.'; } return; }
			clearInterval(iv);
			win = W;
			W.requestAnimationFrame = function(){ return 0; };      // the game's own loop stops after this frame; the editor draws from here on
			H = { ctx: W.eval('ctx'), canvas: W.eval('canvas'), camera: W.eval('camera') };
			try { const d = W.document, st = d.createElement('style'); st.textContent = 'body > *:not(canvas):not(script):not(style){ visibility:hidden !important; } body{ background:#0c0f16 !important; }'; d.head.appendChild(st); d.querySelectorAll('audio,video').forEach(m => { m.muted = true; m.pause(); }); } catch(e){}
			let draft = null; try { draft = localStorage.getItem(DRAFT); } catch(e){}
			let baked = JSON.stringify(W.RIG_EDITS || { version: 1 });
			if(draft && draft !== baked && draft !== '{"version":1}'){ try { edits = JSON.parse(draft); toast('Resumed your unsaved draft'); } catch(e){ edits = JSON.parse(baked); } }
			else edits = JSON.parse(baked);
			if(!edits.version) edits.version = 1;
			applyToGame();
			view.zoom = A().zoom || 1; $('#rngZoom').value = view.zoom;
			ready = true; $('#loading').style.display = 'none';
			rebuildAll();
		}, 400);
		requestAnimationFrame(frame);
	}
	boot();
	window.RigEditor = { view, edits: () => edits, ADAPTERS, cleaned, codeText };
})();
