/*
 * SERAPHEL, THE SEVERED LIGHT — rig, sword and duel kit.
 * -------------------------------------------------------------------------
 * He is drawn as a skeleton (pelvis → chest → head, shoulder → elbow → hand, hip → knee → foot) posed from
 * keyframes like the player's rig, in white-gold plate with feathered wings, a halo and a sword of light.
 * In phase 2 his wings are broken, his halo cracked and his blade fractured.
 *
 * He fights the way the player does (js/combat/melee-duel.js):
 *   Dawnblade Combo       three light cuts — parry them, or out-weigh them with a heavy
 *   Sunbreaker            a slow overhead heavy that glints as it winds up — breaks guards; dodge or parry it
 *   Severed Guard         a sword stance: lights are deflected and he counters at once — a heavy (or a spell) breaks it
 *   Lightstep Lunge       a dash-thrust down a line he shows you first — dodge through it or parry
 *   Severing Flurry (P2)  five quick cuts and a heavy finisher — read the rhythm
 *   Crosslight Execution  (P2) he blinks behind you and cuts across — turn and guard or parry
 * Every swing can be clashed (its weight is set per attack), parried (he staggers), blocked and broken (Break stuns him).
 * He moves 75% faster than before. His light spells keep their patterns with a new look (crescent blades, lances, halos).
 *
 * Star versions (the Spawn Menu's ★ Alpha / ★★ Elder / ★★★ Tyrant, via EliteVariants.apply → applyTier) — HP ×1.8 / ×3.2 / ×5,
 * each with its own painted rig (tools/seraphel-parts.py), and fights that ask for placement and timing rather than speed:
 *   ★   Dawn Ascendant   aims where you are going · his Lunge comes back for a second pass · his crescents fan out ·
 *                        Judgment Lattice: two offset rows of light columns — stand between the first, step into where it was
 *   ★★  Sunforged Judge  + he holds a cut while you dodge and lets it fall as your dodge ends · heavies leave burning
 *                        ground · Halo Prison: a closing ring with one opening · punishes a dodge that ends beside him
 *   ★★★ Wrath of Dawn    + every heavy cuts again a beat later where it fell · Severance: two cuts across the whole
 *                        arena, low (jump) and high (stay down), one after the other · faster and denser everything
 */
(function(root){
	'use strict';
	if(typeof ENEMY_TYPES === 'undefined' || !ENEMY_TYPES.seraphel || typeof CAST_FNS === 'undefined') return;
	const TYPE = ENEMY_TYPES.seraphel;
	const TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
	const lerp = (a, b, t) => a + (b - a) * t;
	const easeOut = (t) => 1 - (1 - t) * (1 - t);
	const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
	const easeOutBack = (t) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
	const MM = () => root.MeleeMode || null;
	const say = (x, y, text, color) => { if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color }); };
	const burst = (x, y, n, colors, sp) => { if(typeof particles === 'undefined') return; for(let i = 0; i < n; i++){ const a = Math.random() * TAU, v = (sp || 4) * (0.4 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, life: 14 + Math.random() * 14, color: colors[i % colors.length] }); } };

	/* ---------------- speed and spell list ----------------
	   He flies faster than the Storm Raptor (5.5 × up to 1.48): 8.6 cruising, ~22 closing in, 34 on a lunge. */
	TYPE.moveSpeed = 8.6;
	TYPE.phase1Count = 10;
	TYPE.customDraw = draw;
	const SP = (name, cooldown, range, castFn) => ({ name, cooldown, range, castFn });
	TYPE.spells.length = 0;
	TYPE.spells.push(
		// Phase 1 — "Judgment Begins": a swordsman first, his light second
		SP('dawnCombo', 90, 900, 'sfDawnCombo'),
		SP('lightstepLunge', 140, 1000, 'sfLightstepLunge'),
		SP('sunbreaker', 200, 900, 'sfSunbreaker'),
		SP('dawnDive', 170, 1000, 'sfDawnDive'),
		SP('blinkStrike', 190, 700, 'castBlinkStrike'),
		SP('severedGuard', 260, 700, 'sfSeveredGuard'),
		SP('haloBlades', 220, 800, 'castHaloBlades'),
		SP('radiantRush', 240, 700, 'castRadiantRush'),
		SP('skyfallSpears', 260, 900, 'castSkyfallSpears'),
		SP('phaseStep', 170, 600, 'castPhaseStep'),
		// Phase 2 — "Divine Collapse"
		SP('severingFlurry', 170, 900, 'sfSeveringFlurry'),
		SP('crosslight', 210, 1000, 'sfCrosslight'),
		SP('prismEdge', 200, 900, 'sfPrismEdge'),
		SP('lightstormArena', 300, 1000, 'castLightstormArena'),
		SP('multiBlinkAssault', 260, 800, 'castMultiBlinkAssault'),
		SP('judgmentCage', 320, 900, 'castJudgmentCage'),
		SP('coreOverload', 360, 700, 'castCoreOverload'),
		SP('wingFragmentSwarm', 250, 850, 'castWingFragmentSwarm'),
		SP('divineRushCombo', 290, 750, 'castDivineRushCombo')
	);
	// he attacks 20% less often than before: every cooldown and the pause between attacks are × 1.25 (the star versions speed up again)
	for(const sp of TYPE.spells) sp.cooldown = Math.round(sp.cooldown * 1.25);
	const BASE_GCD = [45, 30], AFTER_GCD = [30, 18];      // phase 1, phase 2 (was 36 / 24 and 24 / 14)

	/* ---------------- star versions ---------------- */
	const TIERS = [
		{ tier: 0, hp: 1, size: 1, dmg: 1, move: 1, gcd: 1, cd: 1, su: 1, lead: 0, chain: 1, hold: 0, pools: false, echo: false, fan: false, punish: false, dirCD: 0, lattice: 0, prison: false, severance: false, wings: 0, blades: 0, swordK: 1 },
		{ tier: 1, title: 'Alpha', name: 'Seraphel, Dawn Ascendant', stars: '★', color: '#ffd36b', hp: 1.8, size: 1.06, dmg: 1.15, move: 1.05, gcd: 0.85, cd: 0.85, su: 0.92, lead: 0.6, chain: 2, hold: 0, pools: false, echo: false, fan: true, punish: false, dirCD: 430, lattice: 2, prison: false, severance: false, wings: 1, blades: 0, swordK: 1.06 },
		{ tier: 2, title: 'Elder', name: 'Seraphel, the Sunforged Judge', stars: '★★', color: '#ffa04a', hp: 3.2, size: 1.12, dmg: 1.3, move: 1.1, gcd: 0.72, cd: 0.72, su: 0.85, lead: 0.85, chain: 3, hold: 16, pools: true, echo: false, fan: true, punish: true, dirCD: 350, lattice: 3, prison: true, severance: false, wings: 2, blades: 0, swordK: 1.12 },
		{ tier: 3, title: 'Tyrant', name: 'Seraphel, Wrath of Dawn', stars: '★★★', color: '#ff5d7a', hp: 5, size: 1.18, dmg: 1.45, move: 1.15, gcd: 0.6, cd: 0.6, su: 0.78, lead: 1, chain: 3, hold: 22, pools: true, echo: true, fan: true, punish: true, dirCD: 290, lattice: 4, prison: true, severance: true, wings: 2, blades: 4, swordK: 1.2 },
	];
	const tierOf = (en) => TIERS[(en && en._sfTier) || 0];
	function applyTier(en, tier, opts){
		opts = opts || {};
		tier = clamp(tier | 0, 0, 3);
		if(!en || en.type !== 'seraphel' || en._sfTier) return en;
		const T = TIERS[tier];
		if(!tier) return en;
		if(!opts.visualOnly){
			const cx = en.x + en.w / 2, feet = en.y + en.h;
			en.w = Math.round(en.w * T.size); en.h = Math.round(en.h * T.size);
			en.x = cx - en.w / 2; en.y = feet - en.h; en.baseY = en.y;
			en.hp = en.maxHp = Math.round(en.maxHp * T.hp);
		}
		en._sfTier = tier;
		// mb: the generic boss-version extras (split shots, echo casts, nova, crown) stay off; his kit does his own.
		// dmg scales his spells cast in the enemy loop; his kit's own blows and hazards apply T.dmg themselves
		en._elite = { mb: true, tier, title: T.title, stars: T.stars, dmg: T.dmg, atk: 1, spd: 1, gcd: 1, cd: 1, move: T.move,
			split: false, echo: false, nova: false, enrage: false, color: T.color, el: 'light', pendingSplit: [], waves: [], splitBudget: 0 };
		en._eliteName = T.name;
		loadAtlas(tier);
		return en;
	}
	const gcdFor = (en) => Math.round(BASE_GCD[en.bossPhase >= 2 ? 1 : 0] * tierOf(en).gcd);
	const cdK = (en) => tierOf(en).cd;

	/* ---------------- poses: angles from straight down, + toward the way he faces ----------------
	   U upper sword arm · E elbow bend · S sword (absolute) · B back arm · lean · L legs spread · W wing spread */
	const P = (U, E, S, B, lean, L, W) => ({ U, E, S, B, lean, L, W: W == null ? 0.5 : W });
	const POSE = {
		idle:     P(0.55, 0.45, 1.05, -0.25, 0.08, 0.2, 0.45),
		glide:    P(0.9, 0.3, 1.45, -0.6, 0.3, 0.35, 0.75),
		guard:    P(1.15, 0.6, 3.14, 1.0, 0.02, 0.25, 0.3),
		stun:     P(0.15, 0.2, 0.25, -0.1, 0.55, 0.1, 0.15),
		cast:     P(2.85, 0.1, 3.14, 2.3, -0.15, 0.4, 1.0),
		release:  P(1.7, 0.1, 1.6, -1.7, 0.25, 0.5, 1.0),
		dash:     P(1.55, 0.05, 1.57, -1.2, 0.6, 0.6, 0.9),
		// cuts: windup → strike → follow
		slashA:   [P(2.6, 0.4, 3.7, -0.4, -0.12, 0.3, 0.7), P(1.0, 0.15, 1.35, -0.8, 0.38, 0.45, 0.85), P(0.35, 0.35, 0.4, -0.5, 0.2, 0.3, 0.6)],
		slashB:   [P(0.15, 0.3, -0.35, 0.4, 0.05, 0.3, 0.6), P(2.0, 0.2, 2.3, -0.5, 0.3, 0.4, 0.85), P(2.5, 0.3, 2.95, -0.2, 0.1, 0.3, 0.6)],
		overhead: [P(3.05, 0.05, 3.2, 2.9, -0.25, 0.35, 1.0), P(1.35, 0.05, 1.6, 1.2, 0.5, 0.55, 0.9), P(0.85, 0.2, 0.75, 0.6, 0.35, 0.4, 0.6)],
		thrust:   [P(-0.55, 0.9, 1.57, 0.9, -0.12, 0.3, 0.4), P(1.57, 0.0, 1.57, -1.3, 0.55, 0.7, 0.95), P(1.4, 0.1, 1.45, -1.0, 0.4, 0.5, 0.7)],
		cross:    [P(-0.9, 0.5, -1.3, 1.4, -0.15, 0.35, 0.9), P(1.9, 0.15, 2.1, -1.5, 0.35, 0.5, 1.0), P(2.3, 0.3, 2.7, -1.1, 0.15, 0.35, 0.6)],
	};
	function lerpPose(a, b, t){ return root.RigEdits ? root.RigEdits.lerpPose(a, b, t) : (function(){ const o = {}; for(const k in a) o[k] = lerp(a[k], b[k], t); return o; })(); }
	/* hand-made edits (js/core/rig-edits.js, made in the Rig Editor): the pose table is rewritten in place, so every move that uses a pose uses the edit.
	   A single pose takes the keyframe at t 0; a cut (wind-up, strike, follow-through) takes the keyframes at t 0, 0.5 and 1. */
	const POSE_DEF = JSON.parse(JSON.stringify(POSE));
	function applyEdits(){
		for(const k in POSE_DEF){
			const d = POSE_DEF[k], tg = POSE[k];
						const wipe = (o, q) => { for(const kk in o) if(!(kk in q)) delete o[kk]; };      // numbers an edit added (extra joints, animated parts) go with the edit
			if(Array.isArray(d)) d.forEach((q, i) => { wipe(tg[i], q); Object.assign(tg[i], q); }); else { wipe(tg, d); Object.assign(tg, d); }
		}
		const RE = root.RigEdits, r = RE && RE.get('seraphel');
		if(!r || !r.poses) return;
		for(const k in r.poses){
			if(!POSE[k] || !r.poses[k] || !r.poses[k].length) continue;
			if(Array.isArray(POSE[k])) POSE[k].forEach((q, i) => Object.assign(q, RE.sampleKeys(r.poses[k], i / 2)));
			else Object.assign(POSE[k], RE.sampleKeys(r.poses[k], 0));
		}
	}
	applyEdits();

	/* ---------------- attacks ---------------- */
	// box: [forward offset of its centre, vertical offset from his centre, width, height]
	const L = (pose, su, ac, rec, dmg, w, lunge, box, extra) => Object.assign({ pose, su, ac, rec, dmg, w, lunge, box }, extra || {});
	/* wave: each cut throws a crescent of light ahead · pillars: light erupts along the ground ahead
	   linger: the cut hangs in the air and bursts · dive: he rises above you and falls on you */
	const ATTACKS = {
		dawnCombo: { approach: true, steps: [
			L('slashA', 7, 5, 4, 95, 4, 9, [58, -6, 100, 84], { wave: true }),
			L('slashB', 6, 5, 4, 95, 4, 9, [58, -14, 100, 96], { wave: true }),
			L('slashA', 8, 6, 12, 120, 5, 12, [62, -4, 110, 90], { wave: true }) ] },
		sunbreaker: { approach: true, steps: [
			L('overhead', 28, 7, 22, 230, 9, 14, [62, 6, 136, 146], { heavy: true, gd: 3, glint: true, quake: true, pillars: 4 }) ] },
		lightstepLunge: { approach: false, steps: [
			L('thrust', 16, 12, 14, 170, 6, 0, [52, 0, 110, 50], { dash: 34, telegraph: true }) ] },
		dawnDive: { approach: false, rise: true, steps: [
			L('overhead', 16, 12, 16, 190, 7, 0, [40, 10, 120, 120], { heavy: true, gd: 2.2, glint: true, dive: 30, quake: true, ring: true }) ] },
		counter: { approach: false, steps: [
			L('slashB', 4, 5, 12, 120, 7, 10, [58, -10, 104, 92], { wave: true }) ] },
		severingFlurry: { approach: true, steps: [
			L('slashA', 5, 4, 1, 70, 4, 6, [56, -6, 96, 84]),
			L('slashB', 5, 4, 1, 70, 4, 6, [56, -12, 96, 92]),
			L('slashA', 5, 4, 1, 70, 4, 6, [56, -6, 96, 84], { wave: true }),
			L('slashB', 5, 4, 1, 70, 4, 6, [56, -12, 96, 92]),
			L('slashA', 5, 4, 4, 70, 4, 6, [56, -6, 96, 84], { wave: true }),
			L('overhead', 20, 7, 20, 220, 9, 12, [62, 6, 136, 146], { heavy: true, gd: 3, glint: true, quake: true, pillars: 3 }) ] },
		crosslight: { approach: false, blink: true, steps: [
			L('cross', 14, 7, 16, 190, 8, 8, [56, -10, 128, 108], { heavy: true, gd: 2.5, glint: true }) ] },
		prismEdge: { approach: true, steps: [
			L('slashA', 6, 5, 3, 85, 4, 8, [58, -6, 100, 84], { linger: true }),
			L('slashB', 6, 5, 3, 85, 4, 8, [58, -14, 100, 96], { linger: true }),
			L('cross', 9, 6, 14, 110, 6, 10, [58, -10, 116, 104], { linger: true, wave: true }) ] },
	};

	function sk(en){ return en._sk || (en._sk = { atk: null, stance: 0, stun: 0, trail: [], ghosts: [], t: 0, stateT: 0, lastState: null, chargeSeen: false, counterQ: false, px: en.x, py: en.y }); }
	const atHome = (en) => !en._sbSpawn && !en._surv && !(typeof IS_SANDBOX !== 'undefined' && IS_SANDBOX);
	/* a light-step: he is simply there, a streak of light where he was */
	function lightStep(en, x, y){
		const ox = en.x + en.w / 2, oy = en.y + en.h / 2;
		burst(ox, oy, 12, ['#ffe8b0', '#ffffff'], 4);
		en.x = x - en.w / 2; en.y = y - en.h / 2; en.baseY = en.y;
		const s = sk(en); s.streak = { x0: ox, y0: oy, x1: en.x + en.w / 2, y1: en.y + en.h / 2, t: 12 };
		burst(en.x + en.w / 2, en.y + en.h / 2, 10, ['#ffffff', '#ffd666'], 5);
	}
	// his blows land harder on the star versions (these run outside the enemy loop, so the boss-version scaling does not apply twice)
	function activeTier(){ if(typeof enemies !== 'undefined') for(const e of enemies) if(e && e.type === 'seraphel' && !e.dead && e._sfTier) return TIERS[e._sfTier]; return TIERS[0]; }
	function lightProj(x, y, vx, vy, o){ if(typeof spawnEnemyProj !== 'function') return null; const k = activeTier().dmg; if(o && o.power && k !== 1) o = Object.assign({}, o, { power: Math.round(o.power * k) }); return spawnEnemyProj(x, y, vx, vy, Object.assign({ color: '#ffe8b0', color2: '#ffffff', trail: 'light' }, o)); }
	/* where you will be in `frames` frames, as far as the star versions read you (the base version aims where you are) */
	function predict(en, frames){
		const k = tierOf(en).lead * frames;
		const vx = clamp(player.vx || 0, -14, 14), vy = player.onGround ? 0 : clamp(player.vy || 0, -12, 12);
		return { x: player.x + player.w / 2 + clamp(vx * k, -280, 280), y: player.y + player.h + clamp(vy * k * 0.5, -120, 120) };
	}
	const dodging = () => { const M = MM(); return !!(M && M.dash && (M.dash.t > 0 || M.dash.inv > 0)); };
	function centre(en){ return { x: en.x + en.w / 2, y: en.y + en.h / 2 }; }
	function faceTo(en){ en.facing = (player.x + player.w / 2) >= (en.x + en.w / 2) ? 1 : -1; return en.facing; }

	function start(en, name){
		const s = sk(en); if(en.dead || s.stun > 0) return;
		const A = ATTACKS[name]; if(!A) return;
		s.stance = 0;
		s.atk = { name, A, i: 0, t: 0, phase: A.approach ? 'approach' : 'step', hit: false, appT: 0 };
		faceTo(en);
		if(A.blink) blinkBehind(en);
		// far away: he light-steps in instead of flying the whole way
		const gap = Math.abs((player.x + player.w / 2) - (en.x + en.w / 2));
		if(A.approach && gap > 330){ const P = predict(en, 10), side = (en.x + en.w / 2) < P.x ? -1 : 1; lightStep(en, P.x + side * 140, player.y + player.h - en.h / 2); faceTo(en); }
		if(A.rise){ const P = predict(en, 16); lightStep(en, P.x - (player.facing || 1) * 60, player.y - 220); faceTo(en); s.atk.diveTo = null; s.atk.mark = { x: P.x, y: player.y + player.h }; }
		en.attackAnimTimer = 30;
	}
	function blinkBehind(en){
		const side = (player.facing || 1);      // behind the way you face (and where you are heading, for the star versions)
		const dx = predict(en, 14).x - side * 110 - en.w / 2, dy = player.y + player.h - en.h;
		if(typeof spawnTelegraph === 'function') spawnTelegraph(dx - 8, dy - 8, en.w + 16, en.h + 16, 26, 'rgba(255,236,180,0.55)', 'rect', '');
		burst(en.x + en.w / 2, en.y + en.h / 2, 14, ['#ffe8b0', '#ffffff'], 4);
		en.x = dx; en.y = dy; en.baseY = dy;
		burst(en.x + en.w / 2, en.y + en.h / 2, 10, ['#ffffff', '#ffd666'], 5);
		faceTo(en);
	}
	CAST_FNS.sfDawnCombo = (en) => start(en, 'dawnCombo');
	CAST_FNS.sfSunbreaker = (en) => start(en, 'sunbreaker');
	CAST_FNS.sfLightstepLunge = (en) => start(en, 'lightstepLunge');
	CAST_FNS.sfSeveringFlurry = (en) => start(en, 'severingFlurry');
	CAST_FNS.sfCrosslight = (en) => start(en, 'crosslight');
	CAST_FNS.sfDawnDive = (en) => start(en, 'dawnDive');
	CAST_FNS.sfPrismEdge = (en) => start(en, 'prismEdge');
	CAST_FNS.sfSeveredGuard = (en) => { const s = sk(en); if(s.stun > 0 || s.atk) return; s.stance = 90; faceTo(en); say(en.x + en.w / 2, en.y - 24, 'Severed Guard', '#cfe6ff'); };

	const storm0 = CAST_FNS.castLightstormArena, overload0 = CAST_FNS.castCoreOverload;
	CAST_FNS.castLightstormArena = function(en){
		if(atHome(en) || !storm0) return storm0 && storm0(en);
		const L0 = player.x - 700, R0 = player.x + 700, gy = player.y + player.h;
		for(let w = 0; w < 3; w++) setTimeout(() => { if(en.dead) return; for(let i = 0; i < 8; i++){ const x = L0 + Math.random() * (R0 - L0); if(typeof spawnTelegraph === 'function') spawnTelegraph(x - 20, gy - 60, 40, 60, 40, 'rgba(255,215,0,0.3)', 'rect', ''); setTimeout(() => { if(!en.dead){ const p = lightProj(x, gy - 520, 0, 13, { color2: '#ffffff', power: 55, width: 18, height: 44, shape: 'spike', maxAge: 70, aoe: true, aoeRadius: 75, aoeMax: 30 }); if(p) p._sfStyle = 'lance'; } }, 420); } }, w * 320);
	};
	CAST_FNS.castCoreOverload = function(en){
		if(atHome(en) || !overload0) return overload0 && overload0(en);
		const cx = player.x + player.w / 2, cy = player.y + player.h / 2 - 40;
		if(typeof spawnTelegraph === 'function') spawnTelegraph(cx - 200, cy - 200, 400, 400, 100, 'rgba(255,255,255,0.2)', 'circle', '💥 OVERLOAD');
		setTimeout(() => { if(en.dead) return; lightStep(en, cx, cy - 60); setTimeout(() => { if(en.dead) return; if(typeof shakeScreen === 'function') shakeScreen(10, 22); const p = lightProj(cx, cy, 0, 0, { power: 100, width: 25, height: 25, shape: 'ring', maxAge: 50, aoe: true, aoeRadius: 300, aoeMax: 50 }); if(p) p._sfStyle = 'halo'; for(let i = 0; i < 16; i++){ const q = i / 16 * TAU, b = lightProj(cx, cy, Math.cos(q) * 7, Math.sin(q) * 7, { power: 50, width: 22, height: 22, shape: 'spike', maxAge: 60 }); if(b) b._sfStyle = 'lance'; } }, 700); }, 900);
	};

	function stagger(en, frames, text, color){
		const s = sk(en);
		s.atk = null; s.stance = 0; s.stun = Math.max(s.stun, frames);
		en._swing = 0; en._clashWeight = 0;
		if(text) say(en.x + en.w / 2, en.y - 30, text, color || '#ffd27a');
		burst(en.x + en.w / 2, en.y + en.h * 0.35, 12, ['#ffe8b0', '#ffffff'], 4);
	}
	/* the cut covers him and the space ahead of him: from just behind his centre to the end of its reach */
	function stepBox(en, step){
		const c = centre(en), f = en.facing || 1, b = step.box;
		const front = b[0] + b[2] / 2, back = -26, cy = c.y + b[1];
		const x0 = f > 0 ? c.x + back : c.x - front, x1 = f > 0 ? c.x + front : c.x - back;
		return { x: x0, y: cy - b[3] / 2, w: x1 - x0, h: b[3] };
	}
	const gapTo = (en) => Math.abs((player.x + player.w / 2) - (en.x + en.w / 2));
	const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

	/* his blow reaches you: the duel layer decides parry / clash / block, then he reacts */
	/* effects of his blade in the world (drawn with him): slash flashes, ground rings, shards */
	function fx(en, o){ const s = sk(en); o.t = 0; (s.fx || (s.fx = [])).push(o); if(s.fx.length > 30) s.fx.shift(); }
	function impact(en, x, y, heavy, blocked){
		const f = en.facing || 1;
		fx(en, { kind: 'slash', x, y, a: f > 0 ? -0.5 : Math.PI + 0.5, life: heavy ? 16 : 11, big: heavy, col: blocked ? '#bfe0ff' : heavy ? '#ffd27a' : '#ffffff' });
		fx(en, { kind: 'ring', x, y, r: heavy ? 90 : 46, life: heavy ? 18 : 12, col: blocked ? '#bfe0ff' : '#fff1c0' });
		burst(x, y, heavy ? 18 : 9, blocked ? ['#cfe6ff', '#ffffff'] : ['#ffffff', '#ffe8b0', '#ffd666'], heavy ? 7 : 5);
	}
	function strike(en, step){
		const M = MM(), c = centre(en);
		const h0 = typeof health !== 'undefined' ? health : 0;
		if(M){ M.incoming = { x: c.x, melee: true, weight: step.w, heavy: !!step.heavy, guardDmg: step.gd || 1, en }; M.lastDefense = null; }
		player.iFrames = 0;      // each cut of a combo is its own blow
		damagePlayer(Math.round(step.dmg * tierOf(en).dmg), step.heavy ? [] : null);
		const ld = M ? M.lastDefense : null;
		if(M) M.incoming = null;
		impact(en, player.x + player.w / 2, player.y + player.h * 0.45, !!step.heavy, !!(ld && (ld.kind === 'block' || ld.kind === 'parry' || ld.kind === 'clash')));
		const parried = !!(ld && ld.kind === 'parry');
		if(parried){ stagger(en, step.heavy ? 95 : 55, step.heavy ? 'Sunbreaker parried!' : 'Parried', '#fff1b0'); if(M.addBreak) M.addBreak(en, { poiseDamage: step.heavy ? 24 : 10, attackType: 'heavy' }, 14); return; }
		if(ld && ld.kind === 'clash'){
			if(ld.r === 'win') stagger(en, 40, 'Overpowered', '#ffd27a');
			else if(ld.r === 'even'){ sk(en).atk = null; en._swing = 0; en.x -= (en.facing || 1) * 30; }
			return;
		}
		if(health < h0 && !ld){
			// a clean hit: heavy blows throw you
			const f = en.facing || 1;
			player._knockbackVx = f * (step.heavy ? 11 : 5); player._knockbackVy = step.heavy ? -7 : -2.5; player._knockbackTimer = step.heavy ? 20 : 12; player.launchVx = 0;
			if(step.heavy && typeof shakeScreen === 'function') shakeScreen(8, 12);
		}
	}

	/* ---------------- each frame ---------------- */
	/* his hazards are drawn whether or not he is on screen (drawEnemy skips him when he is off it): before each Seraphel is drawn */
	function hookDraw(){
		const d0 = root.drawEnemy; if(typeof d0 !== 'function' || d0._sfHz) return;
		const w = function(en){ if(en && en.type === 'seraphel' && en._sk && en._sk.hz && en._sk.hz.length && typeof ctx !== 'undefined'){ try { drawHz(ctx, en._sk, camera, tierOf(en)); } catch(e){} } return d0.apply(this, arguments); };
		w._sfHz = true; w._elite = d0._elite; root.drawEnemy = w;
	}
	function tick(){
		if(typeof enemies === 'undefined') return;
		hookDraw();
		const M = MM();
		for(const en of enemies){
			if(!en || en.type !== 'seraphel') continue;
			const s = sk(en), T = tierOf(en);
			s.t++;
			if(player.onGround) s.groundY = player.y + player.h;
			updateHz(en, s);
			if(en._seraphelState !== s.lastState){ s.lastState = en._seraphelState; s.stateT = s.t; }
			if(en.dead){ s.atk = null; s.stance = 0; en._swing = 0; continue; }
			{ const v = Math.hypot(en.x - s.px, en.y - s.py); if(v > 6 && v < 400 && s.t % 2 === 0){ s.ghosts.push({ x: s.px, y: s.py, f: en.facing || 1, a: 1, pose: s.lastPose || null }); if(s.ghosts.length > 6) s.ghosts.shift(); } s.px = en.x; s.py = en.y;
			  for(const g of s.ghosts) g.a -= 0.12; while(s.ghosts.length && s.ghosts[0].a <= 0) s.ghosts.shift(); if(s.streak && --s.streak.t <= 0) s.streak = null; }
			// his dashes are 75% faster (the same distance in less time)
			if(en.charging && !s.chargeSeen){ s.chargeSeen = true; en.chargeVx *= 1.75; en.chargeVy *= 1.75; en.chargeTimer = Math.max(4, Math.round(en.chargeTimer / 1.75)); }
			if(!en.charging) s.chargeSeen = false;
			// broken (the melee Break gauge) or clashed: he staggers
			if(M && en._brokenUntil > M.frame && s.stun <= 0 && !s._brokeShown){ s._brokeShown = true; stagger(en, 150, null); }
			if(!(M && en._brokenUntil > M.frame)) s._brokeShown = false;
			if(en._clashed){ const r = en._clashed; en._clashed = null; if(r === 'win') stagger(en, 36, 'Clash lost', '#ffd27a'); else if(r === 'even' && s.atk){ s.atk = null; en._swing = 0; } }
			// trail of the blade
			for(let i = s.trail.length - 1; i >= 0; i--) if(s.t - s.trail[i].t > 10) s.trail.splice(i, 1);
			if(s.fx) for(let i = s.fx.length - 1; i >= 0; i--){ if(++s.fx[i].t > s.fx[i].life) s.fx.splice(i, 1); }
			if(s.stun > 0){ s.stun--; en._swing = 0; en.bossGlobalCD = Math.max(en.bossGlobalCD || 0, 20); continue; }
			if(s.counterQ){ s.counterQ = false; start(en, 'counter'); }
			// ★★+: a dodge that ends beside him is answered at once
			{ const dg = dodging(); if(T.punish && !en._passive && s.wasDodge && !dg && !s.atk && s.stance <= 0 && gapTo(en) < 230 && (s.punishCD || 0) <= 0){ s.punishCD = 160; start(en, 'counter'); } s.wasDodge = dg; if(s.punishCD > 0) s.punishCD--; }
			// the star versions' own patterns, chosen from how you are fighting
			if(T.tier && !en._passive && !s.atk && s.stance <= 0){ if(s.dirT == null) s.dirT = 150; if(--s.dirT <= 0 && (en.bossGlobalCD || 0) <= 12){ s.dirT = Math.round(T.dirCD * (en.bossPhase >= 2 ? 0.8 : 1)); director(en, s, T); } }
			if(s.stance > 0){ s.stance--; faceTo(en); en.bossGlobalCD = Math.max(en.bossGlobalCD || 0, 10); if(s.stance === 0) start(en, 'counter'); continue; }
			const a = s.atk; if(!a){ en._swing = 0; en._clashWeight = 0; continue; }
			en.bossGlobalCD = Math.max(en.bossGlobalCD || 0, 12);
			en.attackAnimTimer = 6;
			const step = a.A.steps[a.i];
			if(a.phase === 'approach'){
				a.appT++;
				faceTo(en);
				const reach = step.box[0] + step.box[2] * 0.35;
				const gap = Math.abs((player.x + player.w / 2) - (en.x + en.w / 2));
				if(gap <= reach + 16 || a.appT > 50){ a.phase = 'step'; a.t = 0; }
				continue;
			}
			// a step: startup → active → recovery
			if(a.t === 0){
				faceTo(en); a.hit = false; a.lineX = null; a.held = 0; a.feint = false;
				a.su = Math.max(3, Math.round(step.su * T.su * (a.suK || 1)));
				if(step.telegraph && typeof spawnTelegraph === 'function'){
					const c = centre(en), f = en.facing; const len = step.dash * step.ac + 80;
					a.lineX = { x0: c.x, y: c.y, x1: c.x + f * len };
				}
				if(step.heavy) say(en.x + en.w / 2, en.y - 28, step.dive ? 'Dawn Dive' : step.pose === 'cross' ? 'Crosslight' : 'Sunbreaker', '#ffd27a');
			}
			// ★★+: a cut about to fall is held while you are mid-dodge, and falls as the dodge ends
			if(T.hold && a.t === a.su - 1 && a.held < T.hold && dodging()){ a.held++; a.feint = true; faceTo(en); en._swing = 3; en._clashWeight = step.w; a.phaseName = 'startup'; continue; }
			a.t++;
			const su = a.su, ac = step.ac, rec = step.rec, f = en.facing || 1;
			if(a.t <= su){ en._swing = a.t > su - 4 ? 3 : 0; en._clashWeight = step.w; a.phaseName = 'startup'; }
			else if(a.t <= su + ac){
				a.phaseName = 'active';
				en._swing = 3; en._clashWeight = step.w;
				const u = (a.t - su) / ac;
				if(a.t === su + 1) onSwing(en, step, a);
				if(step.dive){
					if(!a.diveTo){ const P = predict(en, 8); a.diveTo = { x: P.x, y: player.y + player.h - en.h / 2 }; } a.mark = { x: a.diveTo.x, y: a.diveTo.y + en.h / 2 };
					const c = centre(en), dx = a.diveTo.x - c.x, dy = a.diveTo.y - c.y, d = Math.hypot(dx, dy) || 1, v = Math.min(step.dive, d);
					en.x += dx / d * v; en.y += dy / d * v; en.baseY = en.y; if(Math.abs(dx) > 4) en.facing = dx > 0 ? 1 : -1;
					if(d <= step.dive && !a.landed){ a.landed = true; landFx(en, step); }
				}
				else if(step.dash) en.x += f * step.dash;
				else if(step.lunge && gapTo(en) > 46) en.x += f * step.lunge * (1 - u);      // he closes in, never through you
				if(a.t === su + 1 && step.quake && !step.dive){ fx(en, { kind: 'ground', x: en.x + en.w / 2 + f * 70, y: en.y + en.h, r: 130, life: 20 }); }
				if(a.t === su + 1 && step.quake && !step.dive){ if(typeof shakeScreen === 'function') shakeScreen(6, 10); burst(en.x + en.w / 2 + f * 60, en.y + en.h, 18, ['#ffd666', '#ffffff', '#ffe8b0'], 6); if(T.pools) pool(en, en.x + en.w / 2 + f * 80, en.y + en.h); }
				// ★★★: a heavy cuts again where it fell, a beat later
				if(a.t === su + 1 && step.heavy && T.echo){ const b = stepBox(en, step); hz(en, { kind: 'echo', box: { x: b.x, y: b.y, w: b.w, h: b.h }, f, delay: 0, warn: 24, live: 4, dmg: step.dmg * 0.6 }); }
				if(!a.hit && overlap(stepBox(en, step), { x: player.x, y: player.y, w: player.w, h: player.h })){
					a.hit = true;
					strike(en, step);
					if(!s.atk) continue;      // parried / out-clashed: the attack is over
				}
			} else if(a.t <= su + ac + rec){ a.phaseName = 'recovery'; en._swing = 0; }
			else {
				en._swing = 0;
				// ★+: the Lunge comes back — he turns where he stopped and runs the line again, quicker
				if(a.name === 'lightstepLunge' && (a.chain || 1) < T.chain){
					a.chain = (a.chain || 1) + 1; a.suK = 0.7;
					const P = predict(en, 12), side = (en.x + en.w / 2) < P.x ? -1 : 1;
					lightStep(en, P.x + side * 300, player.y + player.h - en.h / 2); faceTo(en); a.t = 0;
					continue;
				}
				a.i++;
				if(a.i >= a.A.steps.length){ s.atk = null; en._clashWeight = 0; en.bossGlobalCD = Math.max(en.bossGlobalCD || 0, Math.round(AFTER_GCD[en.bossPhase >= 2 ? 1 : 0] * T.gcd)); }
				else { a.t = 0; a.phase = a.A.approach ? 'approach' : 'step'; a.appT = 30; }
			}
		}
	}

	/* what a cut throws out as it swings */
	function onSwing(en, step, a){
		const c = centre(en), f = en.facing || 1;
		const reach = step.box[0] + step.box[2] / 2;
		if(step.wave && gapTo(en) > reach + 10){
			// ★+: the crescent comes as a fan of three — the gaps between them are where you stand
			for(const vy of (tierOf(en).fan ? [-2.4, 0, 2.4] : [0])){ const p = lightProj(c.x + f * 40, c.y - 6, f * 15, vy, { power: 45, width: 46, height: 16, shape: 'missile', maxAge: 22 }); if(p) p._sfStyle = 'blade'; }
		}
		if(step.pillars) for(let i = 0; i < step.pillars; i++){
			const x = c.x + f * (110 + i * 95), y = en.y + en.h - 20;
			setTimeout(() => { if(en.dead) return; if(typeof spawnTelegraph === 'function') spawnTelegraph(x - 26, y - 160, 52, 170, 10, 'rgba(255,220,140,0.35)', 'rect', ''); setTimeout(() => { if(en.dead) return; const p = lightProj(x, y - 40, 0, 0, { power: 70, width: 40, height: 80, shape: 'vortex', maxAge: 34, aoe: true, aoeRadius: 70, aoeMax: 26 }); if(p) p._sfStyle = 'pillar'; }, 130); }, i * 70);
		}
		if(step.linger){
			const box = stepBox(en, step), x = box.x + box.w / 2, y = box.y + box.h / 2;
			const p = lightProj(x, y, 0, 0, { power: 0, width: 4, height: 4, shape: 'missile', maxAge: 40 }); if(p){ p._sfStyle = 'cutline'; p._sfAng = step.pose === 'slashB' ? -0.6 : 0.6; p._sfLen = box.w; }
			setTimeout(() => { if(en.dead) return; const q = lightProj(x, y, 0, 0, { power: 80, width: 20, height: 20, shape: 'ring', maxAge: 26, aoe: true, aoeRadius: 95, aoeMax: 24 }); if(q) q._sfStyle = 'halo'; }, 620);
		}
	}
	function landFx(en, step){
		const c = centre(en);
		fx(en, { kind: 'ground', x: c.x, y: en.y + en.h, r: 160, life: 22 });
		if(typeof shakeScreen === 'function') shakeScreen(9, 14);
		burst(c.x, en.y + en.h, 26, ['#ffd666', '#ffffff', '#ffe8b0'], 7);
		if(step.ring){ const p = lightProj(c.x, en.y + en.h - 10, 0, 0, { power: 70, width: 20, height: 20, shape: 'ring', maxAge: 30, aoe: true, aoeRadius: 150, aoeMax: 28 }); if(p) p._sfStyle = 'halo'; }
		if(tierOf(en).pools) pool(en, c.x, en.y + en.h);
	}

	/* ---------------- the star versions' hazards: placed in the world, telegraphed, each hits once ----------------
	   beam      a column of light (Judgment Lattice)
	   pool      burning ground after a heavy (★★+) — hurts while you stand in it; jump it or go round
	   echo      the ghost of a heavy cutting again where it fell (★★★)
	   prison    a ring closing on you with one opening that drifts (Halo Prison)
	   cut       a cut across the whole arena at a height: low (jump it) or high (stay down) (Severance) */
	function hz(en, o){ const s = sk(en); o.t = 0; o.done = false; (s.hz || (s.hz = [])).push(o); if(s.hz.length > 60) s.hz.shift(); return o; }
	function hurt(en, dmg, kx, ky){
		const M = MM();
		if(player.iFrames > 0 || (M && M.dash && M.dash.inv > 0)) return false;
		if(M) M.incoming = null;
		damagePlayer(Math.round(dmg * tierOf(en).dmg), []);
		if(kx || ky){ player._knockbackVx = kx || 0; player._knockbackVy = ky || -4; player._knockbackTimer = 12; player.launchVx = 0; }
		burst(player.x + player.w / 2, player.y + player.h * 0.45, 12, ['#ffffff', '#ffe8b0', '#ffd666'], 5);
		return true;
	}
	const pRect = () => ({ x: player.x + player.w * 0.2, y: player.y + player.h * 0.1, w: player.w * 0.6, h: player.h * 0.85 });
	function pool(en, x, y){ hz(en, { kind: 'pool', x, y, r: 105, delay: 0, warn: 10, live: 150, tick: 0, dmg: 22 }); }
	function groundOf(en){ const s = sk(en); return s.groundY != null ? s.groundY : en.y + en.h; }
	function updateHz(en, s){
		if(!s.hz) return;
		for(let i = s.hz.length - 1; i >= 0; i--){
			const o = s.hz[i];
			o.t++;
			const live = o.t > o.delay + o.warn && o.t <= o.delay + o.warn + o.live, first = o.t === o.delay + o.warn + 1;
			if(o.t > o.delay + o.warn + o.live + 16 || (en.dead && o.t < o.delay + o.warn)){ s.hz.splice(i, 1); continue; }
			if(!live || o.done || en.dead) continue;
			const P = pRect(), pcx = P.x + P.w / 2, pcy = P.y + P.h / 2;
			if(o.kind === 'beam'){
				if(first){ burst(o.x, groundOf(en) - 10, 6, ['#ffffff', '#ffe8b0'], 4); }
				if(Math.abs(pcx - o.x) < o.w / 2 + P.w / 2 && hurt(en, o.dmg, Math.sign(pcx - o.x) * 6, -5)) o.done = true;
			} else if(o.kind === 'pool'){
				const feet = player.y + player.h;
				if(--o.tick <= 0 && Math.abs(pcx - o.x) < o.r && Math.abs(feet - o.y) < 26){ o.tick = 24; hurt(en, o.dmg, 0, -3); }
			} else if(o.kind === 'echo'){
				if(first){ impact(en, o.box.x + o.box.w / 2, o.box.y + o.box.h / 2, true, false); }
				if(overlap(o.box, P) && hurt(en, o.dmg, o.f * 9, -6)) o.done = true;
			} else if(o.kind === 'prison'){
				const u = clamp((o.t - o.delay - o.warn) / o.live, 0, 1), r = lerp(o.r0, o.r1, easeInOut(u));
				const d = Math.hypot(pcx - o.x, pcy - o.y), ang = Math.atan2(pcy - o.y, pcx - o.x), gap = prisonGap(o);
				const inGap = Math.abs(Math.atan2(Math.sin(ang - gap), Math.cos(ang - gap))) < o.gw;
				if(Math.abs(d - r) < 20 && !inGap && hurt(en, o.dmg, Math.cos(ang) * 6, -4)) o.done = true;
				if(o.t === o.delay + o.warn + o.live){
					fx(en, { kind: 'ring', x: o.x, y: o.y, r: 120, life: 18, col: '#fff1c0' }); burst(o.x, o.y, 22, ['#ffffff', '#ffd666'], 7);
					if(!o.done && d < o.r1 + 40 && hurt(en, o.dmg * 1.3, 0, -8)) o.done = true;
				}
			} else if(o.kind === 'cut'){
				if(first){ if(typeof shakeScreen === 'function') shakeScreen(5, 8); }
				if(P.y < o.y1 && P.y + P.h > o.y0 && Math.abs(pcx - o.x) < o.half && hurt(en, o.dmg, 0, -4)) o.done = true;
			}
		}
	}
	const prisonGap = (o) => o.gap + Math.sin(o.t * o.spin) * 0.8;
	/* Judgment Lattice: rows of light columns; each row falls between the last one's columns */
	function lattice(en, waves){
		const T = tierOf(en), P = predict(en, 24), gap = 150, warn = Math.round(46 * T.su), stepT = Math.round(32 * T.su);
		for(let w = 0; w < waves; w++){
			const off = (w % 2) * gap / 2;
			for(let i = -4; i <= 4; i++) hz(en, { kind: 'beam', x: P.x + i * gap + off, w: 46, delay: w * stepT, warn, live: 10, dmg: 60, row: w });
		}
		say(en.x + en.w / 2, en.y - 34, 'Judgment Lattice', '#ffe08a');
		en.attackAnimTimer = 30; en._seraphelState = 'latticeCast';
	}
	/* Halo Prison: a ring closes on you; its opening drifts, so you go to it and out */
	function prison(en){
		const T = tierOf(en), cx = player.x + player.w / 2, cy = player.y + player.h / 2;
		const sides = [0, Math.PI, -Math.PI / 2, -0.6, Math.PI + 0.6];      // never straight down into the floor
		hz(en, { kind: 'prison', x: cx, y: cy, r0: 300, r1: 26, gap: sides[(Math.random() * sides.length) | 0], gw: 0.5, spin: T.tier >= 3 ? 0.06 : 0.035, delay: 0, warn: 40, live: T.tier >= 3 ? 70 : 92, dmg: 55 });
		say(en.x + en.w / 2, en.y - 34, 'Halo Prison', '#ffe08a');
		en.attackAnimTimer = 30; en._seraphelState = 'haloCast';
	}
	/* Severance: two cuts across the arena — low then high (jump, then come down) or high then low (stay down, then jump) */
	function severance(en){
		const g = groundOf(en), x = player.x + player.w / 2, lowFirst = Math.random() < 0.5;
		const low = { y0: g - 64, y1: g + 4, low: true }, high = { y0: g - 250, y1: g - 104, low: false };
		const a = lowFirst ? low : high, b = lowFirst ? high : low;
		hz(en, { kind: 'cut', x, half: 1100, y0: a.y0, y1: a.y1, low: a.low, delay: 0, warn: 50, live: 8, dmg: 70 });
		hz(en, { kind: 'cut', x, half: 1100, y0: b.y0, y1: b.y1, low: b.low, delay: 34, warn: 50, live: 8, dmg: 70 });
		say(en.x + en.w / 2, en.y - 34, 'Severance', '#ff8a7a');
		en.attackAnimTimer = 30; en._seraphelState = 'severCast';
	}
	/* what the star versions reach for: far away → the lattice or a lunge; in the air → Severance; turtling → Sunbreaker */
	function director(en, s, T){
		const M = MM(), far = gapTo(en) > 420, air = !player.onGround, guarding = !!(M && M.guarding);
		const opts = [['lattice', far ? 3 : 1.4]];
		if(T.prison) opts.push(['prison', far ? 1 : 2.2]);
		if(T.severance) opts.push(['severance', air ? 3 : 1.6]);
		opts.push(['lunge', far ? 2 : 0.8]);
		if(guarding) opts.push(['sunbreaker', 3]);
		let pool0 = opts.filter(o => o[0] !== s.lastDir);
		if(!pool0.length) pool0 = opts;      // ★ has a single pattern up close
		let r = Math.random() * pool0.reduce((n, o) => n + o[1], 0), pick = pool0[0][0];
		for(const o of pool0){ if((r -= o[1]) <= 0){ pick = o[0]; break; } }
		s.lastDir = pick;
		if(pick === 'lattice') lattice(en, T.lattice);
		else if(pick === 'prison') prison(en);
		else if(pick === 'severance') severance(en);
		else if(pick === 'lunge') start(en, 'lightstepLunge');
		else start(en, 'sunbreaker');
		en.bossGlobalCD = Math.max(en.bossGlobalCD || 0, pick === 'lattice' || pick === 'severance' ? 50 : 30);
	}
	function drawHz(c, s, cam, T){
		if(!s.hz || !s.hz.length) return;
		const ember = T.tier >= 3, G = ember ? '255,150,80' : '255,214,130', W = ember ? '255,210,170' : '255,240,200';
		c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
		const H = (typeof canvas !== 'undefined') ? canvas.height : 900;
		for(const o of s.hz){
			if(o.t <= o.delay) continue;
			const w0 = o.t - o.delay, warnK = o.kind === 'beam' ? clamp(1 - (o.warn - w0) / 30, 0.12, 1) : clamp(w0 / o.warn, 0, 1), liveT = w0 - o.warn, live = liveT > 0 && liveT <= o.live, after = liveT > o.live ? 1 - (liveT - o.live) / 16 : 1;
			if(o.kind === 'beam'){
				const x = o.x - cam.x;
				if(!live && liveT <= 0){
					// the warning: a faint column with bright edges, filling in as it nears
					c.fillStyle = 'rgba(' + G + ',' + (0.05 + 0.12 * warnK) + ')'; c.fillRect(x - o.w / 2, 0, o.w, H);
					c.strokeStyle = 'rgba(' + W + ',' + (0.25 + 0.55 * warnK) + ')'; c.lineWidth = 1.5;
					c.beginPath(); c.moveTo(x - o.w / 2, 0); c.lineTo(x - o.w / 2, H); c.moveTo(x + o.w / 2, 0); c.lineTo(x + o.w / 2, H); c.stroke();
					c.fillStyle = 'rgba(' + W + ',' + (0.5 * warnK) + ')'; c.fillRect(x - o.w / 2 * warnK, 0, o.w * warnK, 3);
				} else {
					const k = live ? 1 : Math.max(0, after);
					const g = c.createLinearGradient(x - o.w, 0, x + o.w, 0); g.addColorStop(0, 'rgba(' + G + ',0)'); g.addColorStop(0.5, 'rgba(' + W + ',' + (0.85 * k) + ')'); g.addColorStop(1, 'rgba(' + G + ',0)');
					c.fillStyle = g; c.fillRect(x - o.w, 0, o.w * 2, H);
					c.fillStyle = 'rgba(255,255,255,' + (0.95 * k) + ')'; c.fillRect(x - 3, 0, 6, H);
				}
			} else if(o.kind === 'pool'){
				const x = o.x - cam.x, y = o.y - cam.y, k = clamp(Math.min(warnK, after), 0, 1), fl = 0.8 + 0.2 * Math.sin(o.t * 0.3);
				const g = c.createRadialGradient(x, y, 4, x, y, o.r); g.addColorStop(0, 'rgba(' + W + ',' + (0.4 * k * fl) + ')'); g.addColorStop(1, 'rgba(' + G + ',0)');
				c.fillStyle = g; c.beginPath(); c.ellipse(x, y, o.r, o.r * 0.2, 0, 0, TAU); c.fill();
				c.strokeStyle = 'rgba(' + W + ',' + (0.7 * k) + ')'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, o.r, o.r * 0.2, 0, 0, TAU); c.stroke();
				for(let i = 0; i < 5; i++){ const px = x + Math.sin(o.t * 0.05 + i * 1.7) * o.r * 0.8, h = 10 + ((o.t * 2 + i * 13) % 26); c.strokeStyle = 'rgba(' + W + ',' + (0.6 * k) + ')'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, y); c.lineTo(px, y - h); c.stroke(); }
			} else if(o.kind === 'echo'){
				// the ghost of the cut: its outline flickering, then a flash
				const b = o.box, x = b.x - cam.x, y = b.y - cam.y;
				if(liveT <= 0){ c.strokeStyle = 'rgba(' + W + ',' + (0.25 + 0.5 * warnK * (0.6 + 0.4 * Math.sin(o.t * 0.8))) + ')'; c.lineWidth = 2; c.setLineDash([8, 6]); c.strokeRect(x, y, b.w, b.h); c.setLineDash([]); }
				else { const k = Math.max(0, after); c.fillStyle = 'rgba(' + W + ',' + (0.35 * k) + ')'; c.fillRect(x, y, b.w, b.h); }
			} else if(o.kind === 'prison'){
				const u = clamp(liveT / o.live, 0, 1), r = liveT <= 0 ? o.r0 : lerp(o.r0, o.r1, easeInOut(u)), x = o.x - cam.x, y = o.y - cam.y, gap = prisonGap(o), k = liveT <= 0 ? 0.35 + 0.5 * warnK : Math.max(0, after);
				if(liveT > o.live + 16) continue;
				// the ring of light with its opening, small blades running round it, the opening marked with two bright posts
				c.strokeStyle = 'rgba(' + G + ',' + (0.3 * k) + ')'; c.lineWidth = 14; c.beginPath(); c.arc(x, y, r, gap + o.gw, gap + TAU - o.gw); c.stroke();
				c.strokeStyle = 'rgba(255,255,255,' + (0.9 * k) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, gap + o.gw, gap + TAU - o.gw); c.stroke();
				for(let i = 0; i < 18; i++){ const q = gap + o.gw + (i + (o.t * 0.08) % 1) / 18 * (TAU - 2 * o.gw); c.fillStyle = 'rgba(' + W + ',' + k + ')'; c.save(); c.translate(x + Math.cos(q) * r, y + Math.sin(q) * r); c.rotate(q + Math.PI / 2); c.beginPath(); c.moveTo(-7, 0); c.lineTo(0, -3); c.lineTo(7, 0); c.lineTo(0, 3); c.closePath(); c.fill(); c.restore(); }
				for(const e of [gap - o.gw, gap + o.gw]){ c.strokeStyle = 'rgba(160,220,255,' + k + ')'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + Math.cos(e) * (r - 16), y + Math.sin(e) * (r - 16)); c.lineTo(x + Math.cos(e) * (r + 16), y + Math.sin(e) * (r + 16)); c.stroke(); }
			} else if(o.kind === 'cut'){
				const y0 = o.y0 - cam.y, y1 = o.y1 - cam.y, Wd = (typeof canvas !== 'undefined') ? canvas.width : 1600;
				if(liveT <= 0){
					c.fillStyle = 'rgba(255,120,90,' + (0.06 + 0.14 * warnK) + ')'; c.fillRect(0, y0, Wd, y1 - y0);
					c.strokeStyle = 'rgba(255,190,160,' + (0.3 + 0.6 * warnK) + ')'; c.lineWidth = 1.5; c.setLineDash([14, 10]); c.lineDashOffset = -o.t * 2;
					c.beginPath(); c.moveTo(0, y0); c.lineTo(Wd, y0); c.moveTo(0, y1); c.lineTo(Wd, y1); c.stroke(); c.setLineDash([]);
					c.fillStyle = 'rgba(255,230,210,' + (0.8 * warnK) + ')'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText(o.low ? 'JUMP' : 'STAY DOWN', Wd / 2, y0 - 6);
				} else {
					const k = Math.max(0, after), m = (y0 + y1) / 2;
					const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(' + G + ',0)'); g.addColorStop(0.5, 'rgba(' + W + ',' + (0.8 * k) + ')'); g.addColorStop(1, 'rgba(' + G + ',0)');
					c.fillStyle = g; c.fillRect(0, y0, Wd, y1 - y0);
					c.fillStyle = 'rgba(255,255,255,' + k + ')'; c.fillRect(0, m - 2, Wd, 4);
				}
			}
		}
		c.restore();
	}

	/* the boss AI asks before strafing: while he fights up close, he moves himself */
	function steer(en, spd){
		const s = sk(en);
		en._sfLow = !!(s.atk || s.stance > 0);
		if(s.stun > 0){ en.vx = 0; return true; }
		if(s.stance > 0){ en.vx = 0; return true; }
		if(s.atk){
			if(s.atk.phase === 'approach'){ en.vx = (en.facing || 1) * Math.max(22, spd * 2.6); return true; }
			en.vx = 0; return true;
		}
		return false;
	}

	/* ---------------- your blows on him: his stance, and interrupting his light cuts ---------------- */
	function hookMelee(){
		const M = MM(); if(!M || M._sfHooked) return;
		M._sfHooked = true;
		M.damageListeners.unshift(function(ev){
			const en = ev.target; if(!en || en.type !== 'seraphel' || ev.source !== player || ev.art) return;
			const s = sk(en), heavy = !!(ev.hv || ev.attackType === 'heavy' || ev.attackType === 'downward');
			const front = ((player.x + player.w / 2) - (en.x + en.w / 2)) * (en.facing || 1) > -10;
			if(s.stance > 0 && front){
				if(heavy){ stagger(en, 80, 'STANCE BROKEN', '#ffcf5a'); ev.amount *= 1.3; if(M.addBreak) M.addBreak(en, { poiseDamage: 18, attackType: 'heavy' }, 14); }
				else {
					ev.amount *= 0.08; ev.knockback = { x: 0, y: 0, duration: 6 };
					say(en.x + en.w / 2, en.y - 20, 'Deflected', '#cfe6ff');
					burst(en.x + en.w / 2 + (en.facing || 1) * 30, en.y + en.h * 0.4, 10, ['#cfe6ff', '#ffffff'], 5);
					s.stance = 0; s.counterQ = true;
					setTimeout(() => { if(M.onRemoteDefense) M.onRemoteDefense('block', ''); }, 0);      // your blade bounces off his
				}
				return;
			}
			// a heavy that lands while one of his light cuts is still winding up knocks it out of his hands
			const a = s.atk, step = a && a.A.steps[a.i];
			if(heavy && step && !step.heavy && a.phaseName === 'startup'){ stagger(en, 30, 'Interrupted', '#ffe08a'); }
		});
	}

	/* ---------------- his light spells, restyled ---------------- */
	const PALETTE = { '#ffe8b0': 1, '#ffd666': 1, '#ffffff': 1, '#ffaa00': 1 };
	function claimProj(p){
		if(!p || p._sfStyle) return;
		if(typeof enemies === 'undefined' || !enemies.some(e => e && e.type === 'seraphel' && !e.dead)) return;
		if(!PALETTE[p.color] || !PALETTE[p.color2]) return;
		p._sfStyle = p.shape === 'spike' ? 'lance' : p.shape === 'ring' ? 'halo' : p.shape === 'vortex' ? 'pillar' : 'blade';
		p._sfSeed = Math.random() * 10;
	}
	if(typeof spawnEnemyProj === 'function'){
		const spawn0 = spawnEnemyProj;
		root.spawnEnemyProj = spawnEnemyProj = function(x, y, vx, vy, opts){ const p = spawn0.apply(this, arguments); claimProj(p); return p; };
	}
	/* a soft round glow (centre colour fading to a transparent edge colour), painted once per colour pair and then
	   stretched and faded with drawImage — instead of building a new radial gradient for every projectile, every frame */
	const GLOWS = new Map();
	function glow(c, x, y, r, centre, edge, alpha){
		if(r <= 0 || alpha <= 0.003) return;
		const key = centre + '|' + edge;
		let cv = GLOWS.get(key);
		if(!cv){
			cv = document.createElement('canvas'); cv.width = cv.height = 128;
			const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 1, 64, 64, 64);
			gr.addColorStop(0, 'rgba(' + centre + ',1)'); gr.addColorStop(1, 'rgba(' + edge + ',0)');
			g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
			GLOWS.set(key, cv);
		}
		const a0 = c.globalAlpha;
		c.globalAlpha = a0 * Math.min(1, alpha);
		c.drawImage(cv, x - r, y - r, r * 2, r * 2);
		c.globalAlpha = a0;
	}
	function drawProj(p){
		if(typeof ctx === 'undefined' || typeof camera === 'undefined') return false;
		const x = p.x - camera.x, y = p.y - camera.y, t = (p.age || 0), life = Math.max(1, p.maxAge || 60), u = clamp(t / life, 0, 1);
		const sp = Math.hypot(p.vx || 0, p.vy || 0), a = sp > 0.2 ? Math.atan2(p.vy, p.vx) : 0;
		const c = ctx;
		const ember = (typeof enemies !== 'undefined') && enemies.some(e => e && e.type === 'seraphel' && !e.dead && e.bossPhase >= 2);
		const GOLD = ember ? '255,170,100' : '255,214,130', WARM = ember ? '255,200,150' : '255,238,190';
		c.save(); c.globalCompositeOperation = 'lighter';
		if(p._sfStyle === 'blade'){
			// a crescent of light: thick in the middle, tapering to two points, with fading echoes behind it
			const R = Math.max(18, (p.width || 30) * 0.85), spread = 1.15;
			const crescent = (ox, al) => {
				c.save(); c.translate(x - Math.cos(a) * ox, y - Math.sin(a) * ox); c.rotate(a);
				c.beginPath();
				for(let i = 0; i <= 16; i++){ const q = -spread + 2 * spread * i / 16; c.lineTo(Math.cos(q) * R, Math.sin(q) * R); }
				for(let i = 16; i >= 0; i--){ const q = -spread + 2 * spread * i / 16, th = Math.cos(q / spread * Math.PI / 2); c.lineTo(Math.cos(q) * (R - R * 0.38 * th), Math.sin(q) * (R - R * 0.38 * th)); }
				c.closePath();
				const g = c.createRadialGradient(R * 0.5, 0, R * 0.2, R * 0.6, 0, R * 1.1); g.addColorStop(0, 'rgba(255,255,255,' + al + ')'); g.addColorStop(1, 'rgba(' + GOLD + ',' + (al * 0.2) + ')');
				c.fillStyle = g; c.fill();
				c.restore();
			};
			glow(c, x, y, R * 1.6, WARM, GOLD, 0.35);
			crescent(sp * 2.4, 0.18); crescent(sp * 1.2, 0.35); crescent(0, 0.95);
			c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R, -spread * 0.85, spread * 0.85); c.stroke(); c.restore();
		} else if(p._sfStyle === 'lance'){
			// a spear of light: a long tapering shaft, a bright head, a streak behind
			const Lh = Math.max(34, (p.height || 44) * 1.1), W = Math.max(5, (p.width || 16) * 0.42);
			c.translate(x, y); c.rotate(sp > 0.2 ? a : Math.PI / 2);
			const st = c.createLinearGradient(-Lh * 2.2, 0, 0, 0); st.addColorStop(0, 'rgba(' + GOLD + ',0)'); st.addColorStop(1, 'rgba(' + GOLD + ',0.45)');
			c.fillStyle = st; c.beginPath(); c.moveTo(-Lh * 2.2, 0); c.lineTo(0, -W * 1.4); c.lineTo(0, W * 1.4); c.closePath(); c.fill();
			glow(c, Lh * 0.2, 0, Lh * 0.9, WARM, GOLD, 0.5);
			c.fillStyle = 'rgba(' + WARM + ',0.95)'; c.beginPath(); c.moveTo(Lh * 0.75, 0); c.lineTo(Lh * 0.1, -W); c.lineTo(-Lh * 0.55, -W * 0.35); c.lineTo(-Lh * 0.55, W * 0.35); c.lineTo(Lh * 0.1, W); c.closePath(); c.fill();
			c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(Lh * 0.62, 0); c.lineTo(Lh * 0.05, -W * 0.38); c.lineTo(-Lh * 0.45, 0); c.lineTo(Lh * 0.05, W * 0.38); c.closePath(); c.fill();
		} else if(p._sfStyle === 'halo'){
			// a halo blooming out: a flash at its heart, a bright ring with a softer echo, rays turning
			const Rm = Math.max(40, p.aoeRadius || 120), e = easeOut(u), R = 10 + Rm * e, k = 1 - u;
			if(u < 0.35) glow(c, x, y, Rm * 0.6, '255,255,255', GOLD, 0.6 * (1 - u / 0.35));
			const band = c.createRadialGradient(x, y, R * 0.75, x, y, R * 1.05); band.addColorStop(0, 'rgba(' + GOLD + ',0)'); band.addColorStop(0.8, 'rgba(' + WARM + ',' + (0.35 * k) + ')'); band.addColorStop(1, 'rgba(' + GOLD + ',0)');
			c.fillStyle = band; c.beginPath(); c.arc(x, y, R * 1.05, 0, TAU); c.fill();
			c.strokeStyle = 'rgba(255,255,255,' + k + ')'; c.lineWidth = 3 * k + 1; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
			c.strokeStyle = 'rgba(' + WARM + ',' + (0.6 * k) + ')'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, R * 0.82, 0, TAU); c.stroke();
			for(let i = 0; i < 16; i++){ const q = i / 16 * TAU + t * 0.03; c.strokeStyle = 'rgba(' + WARM + ',' + (0.55 * k) + ')'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + Math.cos(q) * R, y + Math.sin(q) * R); c.lineTo(x + Math.cos(q) * (R + 12 + 10 * k), y + Math.sin(q) * (R + 12 + 10 * k)); c.stroke(); }
		} else if(p._sfStyle === 'cutline'){
			// a cut left hanging in the air: a slit of light, brighter and wider as it is about to burst, crackling
			const Lc = p._sfLen || 90, k = clamp(u * 1.2, 0, 1), jit = (k > 0.6 ? 1.5 : 0.5);
			c.translate(x, y); c.rotate(p._sfAng || 0.6);
			c.strokeStyle = 'rgba(' + GOLD + ',' + (0.25 + 0.35 * k) + ')'; c.lineWidth = 6 + 14 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(-Lc / 2, 0); c.lineTo(Lc / 2, 0); c.stroke();
			c.strokeStyle = '#ffffff'; c.lineWidth = 1.5 + 2 * k; c.beginPath(); c.moveTo(-Lc / 2, (Math.random() - 0.5) * jit); c.lineTo(0, (Math.random() - 0.5) * jit); c.lineTo(Lc / 2, (Math.random() - 0.5) * jit); c.stroke();
			for(let i = 0; i < 3; i++){ const px = (Math.random() - 0.5) * Lc; c.fillStyle = 'rgba(255,255,255,' + k + ')'; c.fillRect(px, (Math.random() - 0.5) * 10 * k, 2, 2); }
		} else {
			// a pillar of light: a soft column with a white core, a flare at its top, a ring of light at its foot, motes rising
			const Rr = Math.max(30, p.aoeRadius || 80) * 0.55, h = Rr * 3.2, rise = Math.sin(Math.min(1, u * 1.4) * Math.PI / 2), k = 1 - u * u;
			const top = y - h * rise, bot = y + Rr * 0.4;
			const g = c.createLinearGradient(x - Rr * 0.6, 0, x + Rr * 0.6, 0); g.addColorStop(0, 'rgba(' + GOLD + ',0)'); g.addColorStop(0.5, 'rgba(' + WARM + ',' + (0.8 * k) + ')'); g.addColorStop(1, 'rgba(' + GOLD + ',0)');
			c.fillStyle = g; c.fillRect(x - Rr * 0.6, top, Rr * 1.2, bot - top);
			c.fillStyle = 'rgba(255,255,255,' + (0.9 * k) + ')'; c.fillRect(x - 2, top, 4, bot - top);
			glow(c, x, top, Rr, '255,255,255', GOLD, 0.7 * k);
			c.strokeStyle = 'rgba(' + WARM + ',' + (0.8 * k) + ')'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, bot, Rr * (0.8 + u), Rr * 0.22 * (0.8 + u), 0, 0, TAU); c.stroke();
			for(let i = 0; i < 6; i++){ const my = bot - ((t * 3 + i * 23 + (p._sfSeed || 0) * 7) % (bot - top + 1)); c.fillStyle = 'rgba(255,255,255,' + k + ')'; c.fillRect(x - 1 + Math.sin(t * 0.2 + i) * Rr * 0.4, my, 2, 5); }
		}
		c.restore();
		return true;
	}

	/* ---------------- the rig ---------------- */
	const dir = (a) => ({ x: Math.sin(a), y: Math.cos(a) });
	function poseFor(en, s){
		const ph2 = en.bossPhase >= 2;
		const breath = Math.sin(s.t * 0.07) * 0.06;
		let pose = lerpPose(POSE.idle, POSE.glide, clamp(Math.abs(en.vx || 0) / 6, 0, 1));
		pose.U += breath; pose.S += breath;
		if(en.dead) return POSE.stun;
		if(s.stun > 0) return POSE.stun;
		if(s.stance > 0) return POSE.guard;
		const a = s.atk;
		if(a && a.phase === 'step'){
			const step = a.A.steps[a.i], K = POSE[step.pose], SU = a.su || step.su;
			// wind up (eases in and holds), cut (whips through, slight overshoot), follow through, settle
			if(a.phaseName === 'startup' || a.t <= SU){ const v = clamp(a.t / SU, 0, 1); return lerpPose(pose, K[0], easeInOut(v)); }
			if(a.phaseName === 'active'){ const v = clamp((a.t - SU) / step.ac, 0, 1); return lerpPose(K[0], K[1], easeOutBack(Math.min(1, v * 1.8))); }
			const v = clamp((a.t - SU - step.ac) / Math.max(1, step.rec), 0, 1);
			return v < 0.45 ? lerpPose(K[1], K[2], easeOut(v / 0.45)) : lerpPose(K[2], pose, easeInOut((v - 0.45) / 0.55));
		}
		if(a && a.phase === 'approach') return POSE.dash;
		if(en.charging) return POSE.dash;
		// his spells: a pose for each kind, over the moment it was cast
		const st = en._seraphelState || '', since = s.t - s.stateT;
		if(en.attackAnimTimer > 0 && st){
			if(/blink|cross|Slash|rushCombo|multiBlink/.test(st)){ const K = POSE.slashA, v = clamp(since / 24, 0, 1); return v < 0.5 ? lerpPose(K[0], K[1], v * 2) : lerpPose(K[1], K[2], (v - 0.5) * 2); }
			if(/Charge|dash|Dive|radiant/.test(st)) return POSE.dash;
			if(/Release|Collapse|beam/.test(st)) return POSE.release;
			if(/halo|skyfall|arena|cage|overload|wing|teleport|Summon|Cast|lattice|sever/i.test(st)) return lerpPose(pose, POSE.cast, clamp(since / 14, 0, 1));
		}
		return pose;
	}
	/* the parts are raster paintings (tools/seraphel-parts.py → images/enemies/seraphel-rig.png), stored at 2 px per
	   skeleton unit; limbs hang straight down from their anchor, so a limb pointing at angle a is drawn rotated by -a */
	// AI-painted parts (docs/boss-rig-guide.md): one atlas per version, all cut with the same layout by tools/rig-parts.py from tools/seraphel-parts.json.
	// u = atlas pixels per rig unit for that part (the old hand-drawn atlas was 2 everywhere). The fist is part of the forearm art, so there is no gauntlet part.
	const META_AI = {"wing":{"sx":4,"sy":4,"sw":683,"sh":660,"ax":655.7,"ay":237.6,"u":5.893},"sword":{"sx":691,"sy":4,"sw":110,"sh":363,"ax":55.0,"ay":47.2,"u":3.946},"sword_broken":{"sx":805,"sy":4,"sw":110,"sh":368,"ax":55.0,"ay":47.8,"u":4.0},"wing_broken":{"sx":919,"sy":4,"sw":654,"sh":399,"ax":621.3,"ay":211.5,"u":5.868},"torso":{"sx":1577,"sy":4,"sw":201,"sh":290,"ax":100.5,"ay":208.8,"u":6.591},"tabard":{"sx":1782,"sy":4,"sw":142,"sh":260,"ax":71.0,"ay":15.6,"u":6.19},"thigh":{"sx":1928,"sy":4,"sw":104,"sh":170,"ax":57.2,"ay":20.4,"u":6.296},"upperArm":{"sx":4,"sy":668,"sw":68,"sh":150,"ax":34.0,"ay":21.0,"u":6.818},"forearm":{"sx":76,"sy":668,"sw":79,"sh":150,"ax":33.2,"ay":18.0,"u":6.818},"shin":{"sx":159,"sy":668,"sw":75,"sh":160,"ax":37.5,"ay":16.0,"u":6.4},"boot":{"sx":238,"sy":668,"sw":100,"sh":150,"ax":30.0,"ay":18.0,"u":6.818},"helm":{"sx":342,"sy":668,"sw":185,"sh":240,"ax":114.7,"ay":216.0,"u":6.667},"pauldron":{"sx":531,"sy":668,"sw":142,"sh":150,"ax":105.1,"ay":78.0,"u":5.172},"halo":{"sx":677,"sy":668,"sw":240,"sh":87,"ax":120.0,"ay":43.5,"u":6.692},"halo_cracked":{"sx":921,"sy":668,"sw":240,"sh":87,"ax":120.0,"ay":43.5,"u":6.692}};
	const METAS = [META_AI, META_AI, META_AI, META_AI];
	// one atlas per version (base, ★, ★★, ★★★); a version's atlas loads when it is first spawned, and the base one stands in until then
	const ATLAS_SRC = ['seraphel-parts-base.png', 'seraphel-parts-alpha.png', 'seraphel-parts-elder.png', 'seraphel-parts-tyrant.png'];
	const ATLASES = [];
	function loadAtlas(tier){ if(typeof Image === 'undefined') return null; if(!ATLASES[tier]){ const im = new Image(); im.src = 'images/enemies/' + ATLAS_SRC[tier] + '?v=5'; ATLASES[tier] = im; } return ATLASES[tier]; }
	loadAtlas(0);
	let CUR = 0;      // the version being drawn
	const PXU = 2;
	/* Tints (the shaded far wing and back limbs, the light-gold afterimages, the hit flash) used to be canvas filters
	   on every part, every frame — up to ~150 filtered draws a frame while he moves, each one a temporary layer, and
	   very slow on weaker or software-rendered canvases. Now each tint is baked once into a copy of the atlas and the
	   parts are drawn from that copy with no filter. FX names the tint the next parts are drawn with ('' = none). */
		let FX = '';
	let CURPOSE = null;      // the pose being drawn: its animated part edits ('pt.<part>.<prop>') and extra joint numbers
	const BAKED = new Map();
	function bake(im, fx){
		const key = (im.src || '') + '|' + fx;
		let cv = BAKED.get(key);
		if(cv) return cv;
		cv = document.createElement('canvas');
		cv.width = im.naturalWidth; cv.height = im.naturalHeight;
		const g = cv.getContext('2d');
		if('filter' in g){ g.filter = fx; g.drawImage(im, 0, 0); g.filter = 'none'; }
		else {
			// no canvas filters (older Safari): approximate — darken or lift toward warm light over the parts' own alpha
			g.drawImage(im, 0, 0);
			g.globalCompositeOperation = 'source-atop';
			const b = [...fx.matchAll(/brightness\(([\d.]+)\)/g)].reduce((a, m) => a * parseFloat(m[1]), 1);
			if(/sepia/.test(fx)){ g.fillStyle = 'rgba(255,214,140,0.55)'; g.fillRect(0, 0, cv.width, cv.height); }
			if(b < 1){ g.fillStyle = 'rgba(0,0,0,' + (1 - b).toFixed(2) + ')'; g.fillRect(0, 0, cv.width, cv.height); }
			else if(b > 1){ g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, b - 1); g.drawImage(im, 0, 0); }
		}
		BAKED.set(key, cv);
		return cv;
	}
	function part(c, name, x, y, rot, sx){
		let im = ATLASES[CUR], meta = METAS[CUR];
		if(!im || !im.complete || !im.naturalWidth){ im = ATLASES[0]; meta = METAS[0]; }
		const m = meta[name]; if(!m || !im || !im.complete || !im.naturalWidth) return;
		const src = FX ? bake(im, FX) : im;
		c.save(); c.translate(x, y); if(rot) c.rotate(rot); if(sx) c.scale(sx, sx);
		{
			let en = name;
			if(FX){ if(FX.indexOf('0.74') >= 0) en += 'B'; else if(FX.indexOf('0.7)') >= 0) en += 'Far'; else if(FX.indexOf('0.62') >= 0) en += 'Extra'; }
			const e = root.RigEdits && root.RigEdits.part('seraphel', en);
			if(e){
				if(e.hide){ c.restore(); return; }
				if(e.dx || e.dy) c.translate(e.dx || 0, e.dy || 0);
				if(e.rot) c.rotate(e.rot);
				if(e.sx != null || e.sy != null) c.scale(e.sx == null ? 1 : e.sx, e.sy == null ? 1 : e.sy); if(e.alpha != null) c.globalAlpha *= e.alpha;
			}
			if(CURPOSE && root.RigEdits) root.RigEdits.ptApply(c, CURPOSE, en);
		}
		const u = m.u || PXU;
		c.drawImage(src, m.sx, m.sy, m.sw, m.sh, -m.ax / u, -m.ay / u, m.sw / u, m.sh / u);
		c.restore();
	}
	/* the skeleton for a pose, in his own frame: feet at (0, 0), up is -y, forward is +x */
	function skeleton(pose, t){
		const lean = pose.lean;
		const q = (k) => root.RigEdits ? root.RigEdits.skel('seraphel', k, 0) : 0;      // hand-made skeleton edits (Rig Editor), added to the numbers below
		const hip = { x: q('hipX'), y: -40 + q('hipY') };
		const spine = 24 + q('spine'), neckL = 26.5 + q('neck'), A1 = 14 + q('arm1'), A2 = 13 + q('arm2'), TH = 18 + q('thigh');
		const chest = { x: hip.x + Math.sin(lean) * spine, y: hip.y - Math.cos(lean) * spine };
		const neck = { x: hip.x + Math.sin(lean) * neckL, y: hip.y - Math.cos(lean) * neckL };
		const shF = { x: chest.x + 4 + q('shFx'), y: chest.y + 1.5 + q('shY') }, shB = { x: chest.x - 5 + q('shBx'), y: chest.y + 1.5 + q('shY') };
		const uF = dir(pose.U), eF = { x: shF.x + uF.x * A1, y: shF.y + uF.y * A1 }, fF = dir(pose.U + pose.E), hF = { x: eF.x + fF.x * A2, y: eF.y + fF.y * A2 };
		const uB = dir(pose.B), eB = { x: shB.x + uB.x * A1, y: shB.y + uB.y * A1 }, fB = dir(pose.B + 0.4 + (pose.EB || 0)), hB = { x: eB.x + fB.x * A2, y: eB.y + fB.y * A2 };
		const legs = [-1, 1].map(side => { const la = (side > 0 ? pose.L * 0.6 + 0.15 + (pose.LF || 0) : -pose.L * 0.5 + 0.05 + (pose.LB || 0)); const k = { x: hip.x + Math.sin(la) * TH, y: hip.y + Math.cos(la) * TH }; return { side, la, k, sa: la - 0.35 - (side > 0 ? (pose.KF || 0) : (pose.KB || 0)) }; });
		return { lean, hip, chest, neck, shF, shB, eF, hF, eB, hB, legs };
	}
	function drawRig(c, en, s, pose, ph2, t, glowK){
		const K = skeleton(pose, t), T = tierOf(en);
		const flap = Math.sin(t * (ph2 ? 0.2 : 0.14)) * 0.18 + clamp(Math.abs(en.vx || 0) / 30, 0, 0.25);
		const wing = ph2 ? 'wing_broken' : 'wing';
		// wings grow from his shoulder blades and reach back: the far one a little higher and shaded, the near one over it.
		// Raising a wing is a clockwise turn about its root (its tip is behind him, at -x)
		CURPOSE = pose;
		const X = (k) => pose[k] || 0;      // extra joint numbers (default 0)
		const lift = 0.08 + pose.W * 0.32 + (root.RigEdits ? root.RigEdits.skel('seraphel', 'wingLift', 0) : 0);
		if(T.blades){
			// ★★★: blades of light hang in an arc behind him, points down, drifting; they flare while he strikes
			for(let i = 0; i < T.blades; i++){
				const q = -1.1 + i / (T.blades - 1) * 1.6, bob = Math.sin(t * 0.06 + i * 1.3) * 2.5;
				const bx = K.chest.x - 14 + Math.cos(q + Math.PI) * 26, by = K.chest.y - 18 + Math.sin(q + Math.PI) * 18 + bob;
				c.save(); c.globalAlpha = 0.55 + 0.45 * glowK; part(c, 'sword', bx, by, Math.PI + (i - 1.5) * 0.12 + Math.sin(t * 0.04 + i) * 0.05, 0.42); c.restore();
			}
		}
		if(T.wings){
			// ★: a second, smaller pair below · ★★/★★★: a third pair above — six wings, the seraph's
			const fx0 = FX; FX = (FX ? FX + ' ' : '') + 'brightness(0.62)';
			part(c, wing, K.chest.x - 4, K.chest.y + 12, -0.38 + lift * 0.5 + flap * 0.8, 0.46);
			if(T.wings >= 2) part(c, wing, K.chest.x - 2, K.chest.y - 4, lift + 0.62 + flap * 0.7, 0.44);
			FX = fx0;
		}
		{ const fx0 = FX; FX = (FX ? FX + ' ' : '') + 'brightness(0.7)'; part(c, wing, K.chest.x - 3, K.chest.y + 1, lift + 0.16 + flap + X('WF'), 0.62); FX = fx0; }
		part(c, wing, K.chest.x - 6, K.chest.y + 4, lift + flap * 1.15 + X('WN'), 0.7);
		// back arm and back leg, shaded
		const fxB = FX; FX = 'brightness(0.74)';
		part(c, 'upperArm', K.shB.x, K.shB.y, -pose.B); part(c, 'forearm', K.eB.x, K.eB.y, -(pose.B + 0.4 + X('EB'))); part(c, 'gauntlet', K.hB.x, K.hB.y, -(pose.B + 0.4 + X('EB')));
		const lb = K.legs[0]; part(c, 'thigh', K.hip.x, K.hip.y, -lb.la); part(c, 'shin', lb.k.x, lb.k.y, -lb.sa); part(c, 'boot', lb.k.x + Math.sin(lb.sa) * 17, lb.k.y + Math.cos(lb.sa) * 17, -lb.sa);
		FX = fxB;
		const sway = Math.sin(t * 0.09) * 0.08 - clamp((en.vx || 0) * (en.facing || 1) * 0.015, -0.4, 0.4);
		part(c, 'tabard', K.hip.x, K.hip.y - 2, sway);
		const lf = K.legs[1]; part(c, 'thigh', K.hip.x, K.hip.y, -lf.la); part(c, 'shin', lf.k.x, lf.k.y, -lf.sa); part(c, 'boot', lf.k.x + Math.sin(lf.sa) * 17, lf.k.y + Math.cos(lf.sa) * 17, -lf.sa);
		part(c, 'torso', K.hip.x, K.hip.y + 1, K.lean);
		part(c, 'helm', K.neck.x, K.neck.y + 1, K.lean * 0.6 + X('HD'));
		part(c, 'pauldron', K.shF.x, K.shF.y, K.lean * 0.5);
		// the sword of light (brighter while it strikes or winds up a heavy), then the arm over its grip
		const sK = T.swordK;
		c.save(); if(glowK > 0.4){ c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 * glowK; part(c, ph2 ? 'sword_broken' : 'sword', K.hF.x, K.hF.y, -pose.S, 1.08 * sK); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
		part(c, ph2 ? 'sword_broken' : 'sword', K.hF.x, K.hF.y, -pose.S, sK); c.restore();
		part(c, 'upperArm', K.shF.x, K.shF.y, -pose.U); part(c, 'forearm', K.eF.x, K.eF.y, -(pose.U + pose.E)); part(c, 'gauntlet', K.hF.x, K.hF.y, -(pose.U + pose.E));
		// the halo, over everything: it is always there (afterimages too)
		const hx = K.neck.x - 1 + Math.sin(K.lean) * 18, hy = K.neck.y - 21;
		c.save(); c.globalCompositeOperation = 'lighter';
		glow(c, hx, hy, 18 + 4 * T.tier, T.tier >= 3 ? '255,170,90' : '255,236,170', '255,220,140', T.tier >= 3 ? 0.45 : 0.35);
		part(c, ph2 ? 'halo_cracked' : 'halo', hx, hy, K.lean * 0.4 + Math.sin(t * 0.05) * 0.06, 1.15);
		c.restore();
		const tip = { x: K.hF.x + Math.sin(pose.S) * 68 * sK, y: K.hF.y + Math.cos(pose.S) * 68 * sK };
		return { tip, hand: K.hF };
	}
	/* the Rig Editor: the rig alone at (x, y) (his feet), in an exact pose, at a scale; o = { pose, tier, phase2, t, glow, flip } */
	function previewDraw(c, x, y, scale, o){
		const tier = o.tier || 0;
		CUR = tier; loadAtlas(tier);
		const en = { vx: 0, vy: 0, facing: 1, bossPhase: o.phase2 ? 2 : 1, _sfTier: tier, x: 0, y: 0, w: 30, h: 90, dead: false };
		c.save(); c.translate(x, y); c.scale((o.flip ? -1 : 1) * scale, scale);
		const R = drawRig(c, en, null, o.pose, !!o.phase2, o.t || 0, o.glow || 0);
		c.restore();
		return R;
	}
	function draw(c, en, cam){
		const s = sk(en), ph2 = en.bossPhase >= 2, f = en.facing || 1, T = tierOf(en);
		CUR = T.tier; if(T.tier) loadAtlas(T.tier);
		const S = en.h / 90 * 1.3 / T.size * (1 + (T.size - 1) * 1.6);      // the star versions are drawn a little larger than their hitbox grows
		// smooth: every joint glides toward where the move wants it (fast while cutting), so nothing snaps
		const want = Object.assign({}, poseFor(en, s)), striking = !!(s.atk && s.atk.phaseName === 'active');
		if(!s.sp) s.sp = Object.assign({}, want);
		const kk = s.lastDrawT === s.t ? 0 : (striking ? 0.7 : 0.3); s.lastDrawT = s.t;
				for(const k in s.sp) if(want[k] == null) want[k] = root.RigEdits ? root.RigEdits.ptDef(k) : 0;
		for(const k in want) s.sp[k] += ((want[k]) - (s.sp[k] == null ? (s.sp[k] = root.RigEdits ? root.RigEdits.ptDef(k) : 0) : s.sp[k])) * kk;
		const pose = s.sp; s.lastPose = Object.assign({}, pose);
		const t = s.t;
		const a = s.atk, step = a && a.phase === 'step' ? a.A.steps[a.i] : null;
		const heavyWind = step && step.heavy && a.phaseName === 'startup';
		const SU = a && step ? (a.su || step.su) : 1;
		const hover = Math.sin(t * 0.08) * 2;
		const fx = en.x + en.w / 2 - cam.x, fy = en.y + en.h - cam.y + 4;
		c.save();
		if(en.dead) c.globalAlpha = 0.45;
		if(T.tier && !en.dead){
			// the star versions: a wider aura in their colour, a sigil turning at his feet
			c.save(); c.globalCompositeOperation = 'lighter';
			const col = T.tier >= 3 ? '255,90,70' : T.tier === 2 ? '255,170,80' : '255,220,120';
			const g = c.createRadialGradient(fx, fy - 55 * S, 10, fx, fy - 55 * S, (120 + 30 * T.tier) * S); g.addColorStop(0, 'rgba(' + col + ',' + (0.1 + 0.05 * T.tier) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
			c.fillStyle = g; c.beginPath(); c.arc(fx, fy - 55 * S, (120 + 30 * T.tier) * S, 0, TAU); c.fill();
			c.strokeStyle = 'rgba(' + col + ',0.6)'; c.lineWidth = 2; c.beginPath(); c.ellipse(fx, fy, 50 * S, 11 * S, 0, 0, TAU); c.stroke();
			for(let k = 0; k <= T.tier; k++){ const q = t * 0.03 + k * TAU / (T.tier + 1); c.lineWidth = 3; c.beginPath(); c.ellipse(fx, fy, 60 * S, 14 * S, 0, q, q + 0.8); c.stroke(); }
			c.restore();
		}
		// aura (phase 2), the light-step streak and the lunge's line
		if(ph2 && !en.dead){
			c.save(); c.globalCompositeOperation = 'lighter';
			const g = c.createRadialGradient(fx, fy - 55 * S, 10, fx, fy - 55 * S, 160 * S); g.addColorStop(0, 'rgba(255,160,80,0.2)'); g.addColorStop(1, 'rgba(255,120,40,0)');
			c.fillStyle = g; c.beginPath(); c.arc(fx, fy - 55 * S, 160 * S, 0, TAU); c.fill(); c.restore();
		}
		if(s.streak){
			const k = s.streak.t / 12; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
			c.strokeStyle = 'rgba(255,226,160,' + (0.5 * k).toFixed(3) + ')'; c.lineWidth = 26 * k; c.beginPath(); c.moveTo(s.streak.x0 - cam.x, s.streak.y0 - cam.y); c.lineTo(s.streak.x1 - cam.x, s.streak.y1 - cam.y); c.stroke();
			c.strokeStyle = 'rgba(255,255,255,' + (0.9 * k).toFixed(3) + ')'; c.lineWidth = 4 * k; c.stroke(); c.restore();
		}
		if(a && a.lineX && a.phaseName === 'startup'){
			// the lunge: a ray of light along its path, chevrons running toward where he will go
			const k = clamp(a.t / Math.max(1, SU), 0, 1), x0 = a.lineX.x0 - cam.x, x1 = a.lineX.x1 - cam.x, y = a.lineX.y - cam.y, dirx = Math.sign(x1 - x0) || 1;
			c.save(); c.globalCompositeOperation = 'lighter';
			const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(255,220,140,' + (0.35 * k) + ')'); g.addColorStop(1, 'rgba(255,220,140,0)');
			c.fillStyle = g; c.beginPath(); c.moveTo(x0, y - 18 * k); c.lineTo(x1, y - 3); c.lineTo(x1, y + 3); c.lineTo(x0, y + 18 * k); c.closePath(); c.fill();
			c.strokeStyle = 'rgba(255,255,255,' + (0.6 * k) + ')'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
			for(let i = 0; i < 5; i++){ const u = ((t * 0.05 + i / 5) % 1), cxp = x0 + (x1 - x0) * u; c.strokeStyle = 'rgba(255,236,180,' + (0.8 * k * (1 - u)) + ')'; c.lineWidth = 3; c.beginPath(); c.moveTo(cxp - dirx * 10, y - 9); c.lineTo(cxp, y); c.lineTo(cxp - dirx * 10, y + 9); c.stroke(); }
			c.restore();
		}
		if(a && a.mark && !(a.landed)){
			// the dive: a reticle of light where he will land, closing
			const k = a.phaseName === 'active' ? 1 : clamp(a.t / Math.max(1, step ? SU : 16), 0, 1), x = a.mark.x - cam.x, y = a.mark.y - cam.y;
			c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,214,120,' + (0.5 + 0.4 * k) + ')'; c.lineWidth = 3;
			c.beginPath(); c.ellipse(x, y, 90 - 50 * k, (90 - 50 * k) * 0.28, 0, 0, TAU); c.stroke();
			c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, 120 - 40 * k, (120 - 40 * k) * 0.28, 0, 0, TAU); c.stroke(); c.restore();
		}
		if(heavyWind && step && !step.dive){
			// a heavy winding up: its reach shown on the ground ahead, brightening
			const k = clamp(a.t / SU, 0, 1), reach = (step.box[0] + step.box[2] / 2) * 1, gx = fx, gy = en.y + en.h - cam.y;
			c.save(); c.globalCompositeOperation = 'lighter';
			const g = c.createLinearGradient(gx, 0, gx + f * reach, 0); g.addColorStop(0, 'rgba(255,200,110,' + (0.32 * k) + ')'); g.addColorStop(1, 'rgba(255,200,110,0)');
			c.fillStyle = g; c.beginPath(); c.ellipse(gx + f * reach * 0.5, gy, reach * 0.55, 10, 0, 0, TAU); c.fill(); c.restore();
			if(typeof particles !== 'undefined' && t % 2 === 0){ const an = Math.random() * TAU, r = 50; particles.push({ x: en.x + en.w / 2 + Math.cos(an) * r, y: en.y + en.h * 0.2 + Math.sin(an) * r, vx: -Math.cos(an) * 4, vy: -Math.sin(an) * 4, life: 11, color: '#ffe2a0' }); }
		}
		// afterimages of light where he just was
		for(const g of s.ghosts){
			if(!g.pose) continue;
			c.save(); c.globalAlpha = 0.28 * g.a; FX = 'sepia(1) saturate(3) brightness(1.6)';
			c.translate(g.x + en.w / 2 - cam.x, g.y + en.h - cam.y + 4); c.scale(g.f * S, S);
			drawRig(c, en, s, g.pose, ph2, t, 0);
			FX = '';
			c.restore();
		}
		c.translate(fx, fy + hover); c.scale(f * S, S);
		FX = en.flash > 0 ? 'brightness(2.2)' : '';
		const glowK = heavyWind ? clamp(a.t / SU, 0, 1) : (step && a.phaseName === 'active' ? 1 : 0.2);
		const R = drawRig(c, en, s, pose, ph2, t, glowK);
		FX = '';
		c.restore();
		// the blade's tip in the world: its trail and glint
		const wx = (p) => ({ x: fx + f * S * p.x + cam.x, y: fy + hover + S * p.y + cam.y });
		const tipW = wx(R.tip), handW = wx(R.hand);
		const sampling = a && step && (a.phaseName === 'active' || (a.phaseName === 'startup' && a.t >= SU - 1) || (a.phaseName === 'recovery' && a.t <= SU + step.ac + 4));
		if(sampling && s.lastSample !== s.t){ s.lastSample = s.t; s.trail.push({ x: tipW.x, y: tipW.y, hx: handW.x, hy: handW.y, t: s.t, heavy: !!step.heavy }); if(s.trail.length > 14) s.trail.shift(); }
		drawTrail(c, s, s.trail.length && s.trail[s.trail.length - 1].heavy, cam, ph2 || T.tier >= 3);
		drawFx(c, s, cam);
		if(heavyWind || (step && a.phaseName === 'startup' && a.t > SU - 5)){
			// the glint on the blade: your cue — small and white for a cut, growing gold for a heavy
			let k = heavyWind ? clamp(a.t / SU, 0, 1) : 1 - (SU - a.t) / 5, g = heavyWind ? 10 + 26 * k : 9 * k + 4;
			if(a.feint) g *= 0.75 + 0.35 * Math.sin(t * 0.9);      // held: the glint flickers — it falls when your dodge ends
			glint(c, tipW.x - cam.x, tipW.y - cam.y, g, heavyWind ? '255,226,160' : '255,255,255', t);
		}
		if(s.stance > 0){
			// his guard: a curved ward of light in front of him, a shimmer running across it
			const y = fy - 52 * S, R2 = 54 * S, a0 = f > 0 ? -1.15 : Math.PI - 1.15, a1 = f > 0 ? 1.15 : Math.PI + 1.15;
			c.save(); c.globalCompositeOperation = 'lighter';
			c.strokeStyle = 'rgba(190,225,255,0.22)'; c.lineWidth = 16; c.beginPath(); c.arc(fx, y, R2, a0, a1); c.stroke();
			c.strokeStyle = 'rgba(230,245,255,0.85)'; c.lineWidth = 2.5; c.beginPath(); c.arc(fx, y, R2, a0, a1); c.stroke();
			const sh = a0 + ((t * 0.04) % 1) * (a1 - a0); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 5; c.beginPath(); c.arc(fx, y, R2, sh - 0.12, sh + 0.12); c.stroke();
			c.restore();
		}
		if(T.tier && !en.dead){
			// name plate
			c.save(); c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
			const label = T.stars + ' ' + T.name, ly = fy - (128 + 6 * T.tier) * S;
			c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(label, fx, ly); c.fillStyle = T.color; c.fillText(label, fx, ly); c.restore();
		}
		if(s.stun > 0 && !en.dead){
			c.save(); c.fillStyle = '#fff1b0'; for(let i = 0; i < 3; i++){ const q = t * 0.15 + i * 2.1; c.beginPath(); c.arc(fx + Math.cos(q) * 18, fy - 104 * S + Math.sin(q) * 4, 2.4, 0, TAU); c.fill(); } c.restore();
		}
	}
	/* a star of light: a soft core and four long rays (two short diagonals) */
	function glint(c, x, y, g, rgb, t){
		c.save(); c.globalCompositeOperation = 'lighter';
		const gr = c.createRadialGradient(x, y, 0, x, y, g * 0.7); gr.addColorStop(0, 'rgba(' + rgb + ',0.9)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
		c.fillStyle = gr; c.beginPath(); c.arc(x, y, g * 0.7, 0, TAU); c.fill();
		c.fillStyle = 'rgba(255,255,255,0.95)';
		for(let i = 0; i < 4; i++){ const an = i * Math.PI / 2 + Math.sin(t * 0.1) * 0.08, L = i % 2 ? g : g * 1.25; c.save(); c.translate(x, y); c.rotate(an); c.beginPath(); c.moveTo(0, -1.4); c.lineTo(L, 0); c.lineTo(0, 1.4); c.closePath(); c.fill(); c.restore(); }
		for(let i = 0; i < 4; i++){ const an = Math.PI / 4 + i * Math.PI / 2; c.save(); c.translate(x, y); c.rotate(an); c.beginPath(); c.moveTo(0, -0.8); c.lineTo(g * 0.45, 0); c.lineTo(0, 0.8); c.closePath(); c.fill(); c.restore(); }
		c.restore();
	}
	/* the blade's sweep: a smooth ribbon (Catmull-Rom through the samples) from the middle of the blade to its tip,
	   bright at the newest edge and fading by age; a white-hot cutting edge along the tip's path */
	function catmull(pts, key){
		const out = [];
		for(let i = 0; i < pts.length - 1; i++){
			const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
			for(let k = 0; k < 4; k++){
				const u = k / 4, u2 = u * u, u3 = u2 * u;
				const f = (a, b, c2, d) => 0.5 * ((2 * b) + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u2 + (-a + 3 * b - 3 * c2 + d) * u3);
				out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), hx: f(p0.hx, p1.hx, p2.hx, p3.hx), hy: f(p0.hy, p1.hy, p2.hy, p3.hy), t: p1.t + (p2.t - p1.t) * u });
			}
		}
		out.push(pts[pts.length - 1]);
		return out;
	}
	function drawTrail(c, s, heavy, cam, ph2){
		if(s.trail.length < 2) return;
		const P = catmull(s.trail), now = s.t;
		const outer = heavy ? (ph2 ? [255, 150, 80] : [255, 196, 110]) : (ph2 ? [255, 200, 150] : [255, 236, 190]);
		const m = heavy ? 0.12 : 0.45;
		c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
		for(let i = 1; i < P.length; i++){
			const p = P[i - 1], q = P[i], age = clamp((now - q.t) / 10, 0, 1), k = (1 - age) * (i / P.length);
			c.fillStyle = 'rgba(' + outer + ',' + ((heavy ? 0.4 : 0.22) * k).toFixed(3) + ')';
			c.beginPath(); c.moveTo(p.hx + (p.x - p.hx) * m - cam.x, p.hy + (p.y - p.hy) * m - cam.y); c.lineTo(p.x - cam.x, p.y - cam.y); c.lineTo(q.x - cam.x, q.y - cam.y); c.lineTo(q.hx + (q.x - q.hx) * m - cam.x, q.hy + (q.y - q.hy) * m - cam.y); c.closePath(); c.fill();
		}
		for(let i = 1; i < P.length; i++){
			const p = P[i - 1], q = P[i], age = clamp((now - q.t) / 10, 0, 1), k = (1 - age) * (i / P.length);
			c.strokeStyle = 'rgba(' + outer + ',' + (0.55 * k).toFixed(3) + ')'; c.lineWidth = (heavy ? 12 : 6) * k + 1;
			c.beginPath(); c.moveTo(p.x - cam.x, p.y - cam.y); c.lineTo(q.x - cam.x, q.y - cam.y); c.stroke();
			c.strokeStyle = 'rgba(255,255,255,' + (0.95 * k).toFixed(3) + ')'; c.lineWidth = (heavy ? 3.5 : 2) * k + 0.5;
			c.beginPath(); c.moveTo(p.x - cam.x, p.y - cam.y); c.lineTo(q.x - cam.x, q.y - cam.y); c.stroke();
		}
		c.restore();
	}
	function drawFx(c, s, cam){
		if(!s.fx || !s.fx.length) return;
		c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
		for(const o of s.fx){
			const u = o.t / o.life, k = 1 - u, x = o.x - cam.x, y = o.y - cam.y;
			if(o.kind === 'slash'){
				// a cut of light across what he struck: two crossing blades that flare and thin out
				const L = (o.big ? 70 : 44) * (0.6 + 0.4 * easeOut(Math.min(1, u * 3)));
				for(const da of [0, 1.15]){
					const an = o.a + da;
					c.strokeStyle = 'rgba(255,214,140,' + (0.45 * k) + ')'; c.lineWidth = (o.big ? 16 : 9) * k; c.beginPath(); c.moveTo(x - Math.cos(an) * L, y - Math.sin(an) * L); c.lineTo(x + Math.cos(an) * L, y + Math.sin(an) * L); c.stroke();
					c.strokeStyle = 'rgba(255,255,255,' + k + ')'; c.lineWidth = (o.big ? 4 : 2.5) * k + 0.5; c.stroke();
					if(o.big) break;
				}
			} else if(o.kind === 'ring'){
				c.strokeStyle = o.col; c.globalAlpha = k; c.lineWidth = 5 * k + 1; c.beginPath(); c.arc(x, y, 8 + o.r * easeOut(u), 0, TAU); c.stroke(); c.globalAlpha = 1;
			} else if(o.kind === 'ground'){
				const r = 14 + o.r * easeOut(u);
				const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, 'rgba(255,230,170,' + (0.35 * k) + ')'); g.addColorStop(1, 'rgba(255,200,110,0)');
				c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, TAU); c.fill();
				c.strokeStyle = 'rgba(255,240,200,' + (0.9 * k) + ')'; c.lineWidth = 3 * k + 0.5; c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, TAU); c.stroke();
			}
		}
		c.restore();
	}

	root.SeraphelKit = { previewDraw, applyEdits, POSE_DEF, tick, steer, drawProj, draw, start, ATTACKS, POSE, hookMelee, applyTier, gcdFor, cdK, TIERS, lattice, prison, severance };
	hookMelee();
})(typeof window !== 'undefined' ? window : globalThis);
