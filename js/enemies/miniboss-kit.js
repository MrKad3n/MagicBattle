/* =============================================================
   MINI-BOSS KIT (window.MiniBossKit) — Frostbound Knight · Magma Warden · Storm Raptor · Elder Treant
   -------------------------------------------------------------
   One engine for all four mini-bosses: new sprite sheets (images/minibosses/<boss>-<tier>.png, built by
   tools/miniboss-art), new movesets, and real differences between the tiers:

     Normal  the moveset, with clear punish windows after big attacks
     ★ Alpha   faster, combos (attacks chain in twos), bigger patterns
     ★★ Elder  new attacks of its own, more mobility, short recovery, a new sheet
     ★★★ Tyrant the Tyrant sheet, every attack, ultimates, a second phase under 55%, relentless AI —
             tougher and deadlier than a dungeon boss

   It takes over a mini-boss once it is awake. Waking stays with the code that owns each place (the Frostbound
   Knight's ice court, the Warden's lever, the Living Wilds arenas, the Sylvaris cave cutscene), so this file
   only acts once the fight has started.

   Every damaging thing is telegraphed: a warning shape fills up before it lands. Hooks (pages/dungeon.html):
     updateEnemies → MiniBossKit.update(en)        (before the old kits)
     drawEnemy     → MiniBossKit.draw(en)
     world pass    → MiniBossKit.drawWorld()       (beside drawIgnarothWorld)
   EliteVariants.apply() hands mini-bosses to MiniBossKit.applyTier().
   ============================================================= */
(function(root){
	'use strict';
	if(typeof window === 'undefined') return;

	const TYPES = { frostboundKnight: 'knight', magmaWarden: 'warden', stormRaptor: 'raptor', elderTreant: 'treant' };
	// sheet geometry (216-px frames): feet line and body height in sheet pixels
	const META = {
		knight: { footY: 208.5, bodyH: 145, flier: false, el: 'ice' },
		warden: { footY: 208.5, bodyH: 160, flier: false, el: 'magma' },
		raptor: { footY: 108, bodyH: 95, flier: true, el: 'lightning' },
		treant: { footY: 208.5, bodyH: 181, flier: false, el: 'nature' },
	};
	const FRAME = 216, ROWS = { idle: 0, move: 1, attackA: 2, attackB: 3, cast: 4, special: 5, hurt: 6, death: 7 };
	const TIER_KEYS = ['base', 'alpha', 'elder', 'tyrant'];
	// hp/dmg are on top of the type's own numbers; Survival passes its own hp (see applyTier)
	const TIER = [
		{ hp: 1.25, dmg: 1.12, spd: 1.06, cd: 0.86, size: 1.04, rec: 0.85, chain: 1 },
		{ hp: 2.6, dmg: 1.25, spd: 1.12, cd: 0.85, size: 1.12, rec: 0.72, chain: 2 },
		{ hp: 4.5, dmg: 1.5,  spd: 1.22, cd: 0.72, size: 1.22, rec: 0.5,  chain: 3 },
		{ hp: 10,  dmg: 1.85, spd: 1.32, cd: 0.58, size: 1.35, rec: 0.3,  chain: 4 },
	];
	const STARS = ['', '★', '★★', '★★★'];
	const TITLES = {
		knight: ['Frostbound Knight', 'Frostbound Champion', 'Frostbound Paragon', 'Winter Tyrant'],
		warden: ['Magma Warden', 'Magma Warden Alpha', 'Elder Magma Warden', 'Molten Tyrant'],
		raptor: ['Storm Raptor', 'Storm Raptor Alpha', 'Elder Storm Raptor', 'Tempest Sovereign'],
		treant: ['Elder Treant', 'Elder Treant Alpha', 'Ancient Treant', 'Blighted Elder'],
	};
	const TIER_COLOR = ['#e8e8e8', '#ffd166', '#ff9f5a', '#ff4a5e'];

	const rnd = Math.random, TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
	const lerp = (a, b, t) => a + (b - a) * t;
	const owns = (en) => !!(en && TYPES[en.necroType || en.type] && !en.isNecroSummon && !en.necroFriendly);
	const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
	const ecx = (en) => en.x + en.w / 2, ecy = (en) => en.y + en.h / 2;
	const EFXok = () => !!root.EFX;
	const sim = () => (typeof _simTick === 'number' ? _simTick : 0);

	/* ================================================================== sprites */
	const IMG = {};
	function sheet(boss, tier){
		const key = boss + '-' + TIER_KEYS[tier];
		if(IMG[key]) return IMG[key];
		const img = new Image();
		const src = 'images/minibosses/' + key + '.png?v=3';
		if(root.LAZY_IMG && LAZY_IMG.loadDecoded) LAZY_IMG.loadDecoded(img, src); else img.src = src;
		return (IMG[key] = img);
	}
	function prefetch(type, tier){ const b = TYPES[type]; if(b) sheet(b, tier || 0); }

	/* ================================================================== world queries */
	function floorAt(x, y){
		if(typeof fireKitFloorY === 'function'){ const f = fireKitFloorY(x, y); if(isFinite(f)) return f; }
		return (typeof GROUND_Y === 'number') ? GROUND_Y : y + 200;
	}
	function playerFloor(){ return floorAt(pcx(), player.y + player.h - 6); }
	function arenaOf(en){
		const cx = ecx(en), cy = ecy(en);
		const rooms = (typeof dungeon !== 'undefined' && dungeon && dungeon.rooms) || [];
		let room = (en.roomId != null && rooms[en.roomId]) || null;
		if(!room) for(const r of rooms){ if(cx >= r.x && cx <= r.x + r.w && cy >= r.y - 40 && cy <= r.y + r.h + 40){ room = r; break; } }
		if(room) return { l: room.x + 30, r: room.x + room.w - 30, top: room.y + 20 };
		if(typeof IS_SURVIVAL !== 'undefined' && IS_SURVIVAL && root.SurvivalArena){ const B = SurvivalArena.BOUNDS; return { l: B.left + 30, r: B.right - 30, top: B.ceil + 20 }; }
		const half = 1000;
		return { l: cx - half, r: cx + half, top: cy - 900 };
	}

	// the part of the arena around the player that a big pattern should cover (wide arenas would put it off-screen)
	function local(S, half){ const h = half || 820; return { l: Math.max(S.arena.l, pcx() - h), r: Math.min(S.arena.r, pcx() + h), top: Math.max(S.arena.top, pcy() - 760) }; }

	/* ================================================================== damage */
	const DIFF = () => (typeof DIFF_DMG_MULT === 'number' ? DIFF_DMG_MULT : 1);
	const MB_DMG = 1.35;      // every mini-boss blow (and bolt) hits this much harder than its listed number
	function playerIn(x, y, w, h){ return player.x + player.w > x && player.x < x + w && player.y + player.h > y && player.y < y + h; }
	function playerInCirc(x, y, r){ return typeof circRect === 'function' ? circRect(x, y, r, player.x, player.y, player.w, player.h) : Math.hypot(pcx() - x, pcy() - y) < r + 16; }
	// returns true when the blow landed, 'parried' when the melee guard turned it aside (truthy, so a hitbox does not try again)
	function hurt(dmg, eff, kx, ky){
		if(player.iFrames > 0 || typeof damagePlayer !== 'function') return false;
		const M = MM(), pw = !!(M && M.parryWindow && M.parryWindow());
		damagePlayer(Math.round(dmg * MB_DMG * DIFF()), eff || []);
		if(pw && M.parry && M.parry.success){ PARRY_AT = sim(); return 'parried'; }
		if((kx || ky) && typeof magicLaunchPlayer === 'function') magicLaunchPlayer(kx || 0, ky || 0);
		return true;
	}
	let PARRY_AT = -9;
	const MM = () => (typeof MeleeMode !== 'undefined' && MeleeMode && MeleeMode.active ? MeleeMode : null);
	function shake(a, b){ if(typeof shakeScreen === 'function') shakeScreen(a, b); }
	function say(x, y, text, color){ if(typeof dmgNumbers !== 'undefined') dmgNumbers.push({ x, y, text, age: 0, color: color || '#ffffff' }); }
	function banner(en, text){
		const S = en._mb;
		S.banner = { text, t: 120 };
		if(typeof notify === 'function' && S.loud) try { notify(text); } catch(e){}
	}

	/* ================================================================== state */
	function tierOf(en){ return en._elite && en._elite.mb ? en._elite.tier : 0; }
	function init(en){
		const boss = TYPES[en.necroType || en.type], tier = tierOf(en);
		const S = en._mb = {
			boss, tier, T: TIER[tier], key: TIER_KEYS[tier], el: META[boss].el,
			fx: [], atk: null, cd: 70, rec: 0, chain: 0, chainMax: 1, phase: 1, intro: 80, age: 0,
			anim: { row: ROWS.cast, dur: 70, t: 0, loop: false }, arena: arenaOf(en),
			lastHp: en.hp, armor: 0, guard: 0, ultT: 0, used: {}, minions: [], banner: null,
			hover: 0, recent: [], hitFlash: 0, stagger: 0, deadT: 0,
			stun: 0, vuln: 1, posture: 0, postureT: 0, plate: 0, ripo: 0, dark: 0, darkT: 0, flash: 0, blink: 60, furn: [], elems: [], stoke: 0,
		};
		if(boss === 'knight') S.plate = tier >= 1 ? 1 : 0;
		en._stunResist = Math.max(en._stunResist || 0, 4 + tier);
		en.bossPhase = 1;
		sheet(boss, tier);
		return S;
	}
	// the fight starts when you come within its detection range (rooms and cutscenes gate this further up)
	function engage(en, S){
		S.engaged = true; S.intro = 80; S.arena = arenaOf(en);
		setAnim(S, ROWS.cast, 70, false);
		banner(en, (S.tier ? STARS[S.tier] + ' ' : '') + TITLES[S.boss][S.tier].toUpperCase());
		if(EFXok()){ EFX.burst(ecx(en), ecy(en), S.el, 1.8 + S.tier * 0.4); EFX.ring(ecx(en), en.y + en.h, 10, 160 + S.tier * 40, S.el, 32, { flat: 0.3, width: 6 }); }
		shake(6 + S.tier * 2, 14);
	}
	function disengage(en, S){ S.engaged = false; S.atk = null; S.fx.length = 0; S.armor = 0; S.guard = 0; setAnim(S, ROWS.idle, 60, true); }
	function setAnim(S, row, dur, loop){
		if(S.anim.row === row && S.anim.loop && loop) { S.anim.dur = dur; return; }
		S.anim = { row, dur: Math.max(8, dur), t: 0, loop: !!loop };
	}

	/* ================================================================== the effect engine
	   Everything an attack leaves in the world lives in S.fx and is processed inside the boss's own update,
	   so a boss version's damage scaling (EliteVariants' scope) applies to it. */
	function fx(S, o){ o.t = 0; S.fx.push(o); return o; }
	// warning shapes
	function teleCircle(S, x, y, r, dur, el, follow){ return fx(S, { k: 'tele', shape: 'circle', x, y, r, dur, el: el || S.el, follow }); }
	function teleRect(S, x, y, w, h, dur, el){ return fx(S, { k: 'tele', shape: 'rect', x, y, w, h, dur, el: el || S.el }); }
	function teleLine(S, x0, y0, x1, y1, w, dur, el){ return fx(S, { k: 'tele', shape: 'line', x0, y0, x1, y1, w, dur, el: el || S.el }); }
	// a delayed hit: after `at` frames, damage everyone in the shape and play `boom`
	function strikeCircle(S, x, y, r, at, dmg, eff, el, boom, kx, ky){ teleCircle(S, x, y, r, at, el); return fx(S, { k: 'strike', shape: 'circle', x, y, r, at, dmg, eff, el: el || S.el, boom, kx, ky }); }
	function strikeRect(S, x, y, w, h, at, dmg, eff, el, boom, kx, ky, noTele){ if(!noTele) teleRect(S, x, y, w, h, at, el); return fx(S, { k: 'strike', shape: 'rect', x, y, w, h, at, dmg, eff, el: el || S.el, boom, kx, ky }); }
	// a blade blow: the melee guard can parry it (the boss is staggered) or meet it with a swing of your own (a clash)
	function swing(S, x, y, w, h, at, dmg, eff, el, boom, kx, ky, noTele){ const f = strikeRect(S, x, y, w, h, at, dmg, eff, el, boom, kx, ky, noTele); f.melee = true; return f; }
	// a lingering patch on the floor
	function zone(S, x, y, w, h, life, dmg, tick, eff, style, slow){ return fx(S, { k: 'zone', x, y, w, h, life, dmg, tick: tick || 20, eff, style: style || S.el, slow: slow || 0 }); }
	// a jumpable wave that runs along the floor
	function wave(S, x, y, dir, spd, h, range, dmg, eff, style){ return fx(S, { k: 'wave', x, x0: x, y, dir, spd, h, range, dmg, eff, style: style || S.el, hit: false }); }
	// a column that erupts from the floor after a warning
	function pillar(S, x, floor, w, h, at, dmg, eff, style, life){ return fx(S, { k: 'pillar', x, y: floor, w, h, at, life: life || 26, dmg, eff, style: style || S.el, hit: false }); }

	function tickFx(en, S){
		for(let i = S.fx.length - 1; i >= 0; i--){
			const f = S.fx[i]; f.t++;
			let done = false;
			switch(f.k){
				case 'tele':
					if(f.follow){ const p = f.follow(f); if(p){ f.x = p[0]; f.y = p[1]; } }
					done = f.t >= f.dur; break;
				case 'strike':
					if(f.t >= f.at){
						const cx0 = f.shape === 'circle' ? f.x : f.x + f.w / 2, cy0 = f.shape === 'circle' ? f.y : f.y + f.h / 2, rr = f.shape === 'circle' ? f.r : Math.max(f.w, f.h) / 2;
						// lightning looks for a rod: your energy (or a construct) close by takes the bolt instead of you
						if(f.el === 'lightning' && !f.melee){ const R = rod(cx0, cy0, rr + 110); if(R){ rodStrike(R, f.dmg, cx0, cy0); if(f.boom) f.boom(f); done = true; break; } }
						const m = f.melee ? 1 : meet(cx0, cy0, rr, f.dmg * 1.4, f.el);
						if(m > 0){
							const hit = f.shape === 'circle' ? playerInCirc(f.x, f.y, f.r) : playerIn(f.x, f.y, f.w, f.h);
							if(hit){
								if(f.melee && clashing(en)){ clash(en, S); }
								else { const r = hurt(Math.round(f.dmg * Math.min(1.6, m)), f.eff, f.kx ? (pcx() >= cx0 ? f.kx : -f.kx) : 0, f.ky || 0); if(r === 'parried' && f.melee) parried(en, S); }
							}
							if(f.boom) f.boom(f);
						}
						done = true;
					}
					break;
				case 'zone':
					if(f.t % 12 === 0 && f.dmg){
						const m = meet(f.x + f.w / 2, f.y + f.h / 2, Math.max(f.w, f.h) / 2, f.dmg * 6, f.style);
						if(m === 0) f.life = Math.min(f.life, f.t + 8);
						else if(m > 1.05) f.life += 16;
					}
					if(f.t <= f.life){
						if(playerIn(f.x, f.y, f.w, f.h)){
							if(f.dmg && f.t % f.tick === 0) hurt(f.dmg, f.eff);
							if(f.slow) player.slowTimer = Math.max(player.slowTimer || 0, f.slow);
						}
					}
					done = f.t > f.life; break;
				case 'wave': {
					f.x += f.dir * f.spd;
					if(f.t % 3 === 0){
						const W = MWd(), c = W && W.constructAt ? W.constructAt(f.x + f.dir * 14, f.y - f.h * 0.4) : null;
						if(c){ if(W.damageConstruct) W.damageConstruct(c, f.dmg * 1.5, 'impact'); note('⛨ Blocked', f.x, f.y - f.h, '#ffd0da'); if(EFXok()) EFX.burst(f.x, f.y - 20, f.style, 1); done = true; break; }
						if(meet(f.x, f.y - f.h / 2, 26, f.dmg * 1.2, f.style) === 0){ if(EFXok()) EFX.burst(f.x, f.y - 20, f.style, 0.9); done = true; break; }
					}
					const travelled = Math.abs(f.x - f.x0);
					if(!f.hit && Math.abs(pcx() - f.x) < 26 && player.y + player.h > f.y - f.h + 6 && player.y < f.y){ f.hit = hurt(f.dmg, f.eff, f.dir * 7, -5) || f.hit; }
					if(EFXok() && f.t % 3 === 0) EFX.debris(f.style, f.x, f.y - 6, 1, { speed: 4, floor: f.y, scale: 0.7 });
					done = travelled > f.range; break;
				}
				case 'pillar':
					if(f.t === f.at && meet(f.x, f.y - f.h / 2, Math.max(f.w, f.h) / 2, f.dmg * 1.4, f.style) === 0){ if(EFXok()) EFX.burst(f.x, f.y - 20, f.style, 0.8); done = true; break; }
					if(f.t === f.at){
						if(EFXok()){ EFX.burst(f.x, f.y - f.h * 0.4, f.style, 1.2); EFX.debris(f.style, f.x, f.y - 6, 6, { speed: 6, floor: f.y }); }
						shake(3, 6);
					}
					if(f.t >= f.at && f.t < f.at + 8 && !f.hit && playerIn(f.x - f.w / 2, f.y - f.h, f.w, f.h)) f.hit = hurt(f.dmg, f.eff, 0, -8);
					done = f.t >= f.at + f.life; break;
				default:
					if(f.tick) done = f.tick(f, en, S) === true;
					else done = f.t > (f.life || 60);
			}
			if(done) S.fx.splice(i, 1);
		}
	}

	/* ================================================================== drawing the world effects */
	function drawFx(en, S){
		if(!EFXok()) return;
		const E = EFX;
		for(const f of S.fx){
			if(f.front) continue;
			switch(f.k){
				case 'tele': {
					const p = Math.min(1, f.t / f.dur);
					if(f.shape === 'circle') E.warnCircle(f.x, f.y, f.r, p, f.el, { flat: f.flat || 0.42 });
					else if(f.shape === 'rect') E.warnRect(f.x, f.y, f.w, f.h, p, f.el);
					else E.warnLine(f.x0, f.y0, f.x1, f.y1, f.w, p, f.el);
					break;
				}
				case 'zone': {
					const a = Math.min(1, f.t / 8) * Math.min(1, (f.life - f.t) / 20);
					if(f.style === 'magma' || f.style === 'fire') E.flameStrip(f.x, f.x + f.w, f.y + f.h, f.style, a, { height: Math.min(36, f.h + 10) });
					else { E.warnRect(f.x, f.y, f.w, f.h, 1, f.style, { alpha: 0.55 * a }); if((S.age & 7) === 0) E.emit(f.style, f.x + rnd() * f.w, f.y + f.h * 0.5, 1, { speed: 0.6 }); }
					break;
				}
				case 'wave': {
					for(let k = 0; k < 3; k++) E.spike(f.x - f.dir * k * 18, f.y, f.h * (1 - k * 0.28), 22 - k * 4, f.style, { lean: f.dir * 0.15 });
					break;
				}
				case 'pillar': {
					if(f.t < f.at) E.warnRect(f.x - f.w / 2, f.y - f.h, f.w, f.h, f.t / f.at, f.style);
					else {
						const u = Math.min(1, (f.t - f.at) / 6), fade = Math.min(1, (f.at + f.life - f.t) / 10);
						E.spike(f.x, f.y, f.h * u, f.w, f.style, { alpha: fade });
						if(f.style === 'magma' || f.style === 'fire') E.flameStrip(f.x - f.w / 2, f.x + f.w / 2, f.y, f.style, fade, { height: f.h * u, step: 10 });
					}
					break;
				}
				default:
					if(f.draw) f.draw(f, E, en, S);
			}
		}
	}

	/* ================================================================== movement */
	function grounded(en){ return !META[en._mb.boss].flier; }
	function walk(en, S, vx){
		en.vx = vx;
		if(grounded(en)){
			en.vy = (en.vy || 0) + (typeof GRAVITY === 'number' ? GRAVITY : 0.6);
			if(en.vy > 18) en.vy = 18;
			if(typeof moveEntityTile === 'function') moveEntityTile(en); else { en.x += en.vx; en.y += en.vy; }
		} else {
			if(typeof moveEntityTile === 'function') moveEntityTile(en); else { en.x += en.vx; en.y += en.vy; }
		}
		const A = S.arena;
		if(en.x < A.l){ en.x = A.l; en.vx = 0; }
		if(en.x + en.w > A.r){ en.x = A.r - en.w; en.vx = 0; }
	}
	function face(en){ const d = pcx() - ecx(en); if(Math.abs(d) > 6) en.facing = d > 0 ? 1 : -1; return en.facing || 1; }
	function dist(en){ return Math.hypot(pcx() - ecx(en), pcy() - ecy(en)); }
	function hdist(en){ return Math.abs(pcx() - ecx(en)); }
	// fliers steer toward a point
	function flyTo(en, S, tx, ty, spd, ease){
		const dx = tx - ecx(en), dy = ty - ecy(en), d = Math.hypot(dx, dy);
		const v = d > 1 ? Math.min(spd, d * (ease || 0.08)) : 0;
		en.vx = lerp(en.vx || 0, d > 1 ? dx / d * v : 0, 0.18);
		en.vy = lerp(en.vy || 0, d > 1 ? dy / d * v : 0, 0.18);
		const ovx = en.vx, ovy = en.vy;
		if(typeof moveEntityTile === 'function') moveEntityTile(en); else { en.x += en.vx; en.y += en.vy; }
		en.vx = ovx; en.vy = ovy;
		const A = S.arena;
		en.x = clamp(en.x, A.l, A.r - en.w);
		if(en.y < A.top) en.y = A.top;
		en.baseY = en.y; en.flyOffset = 0;
	}

	/* ================================================================== minions */
	function aliveMinions(S){ S.minions = S.minions.filter(m => m && !m.dead && (typeof enemies === 'undefined' || enemies.indexOf(m) >= 0)); return S.minions.length; }
	function summon(en, S, type, x){
		if(typeof makeWorldEnemy !== 'function' || typeof enemies === 'undefined' || !ENEMY_TYPES[type]) return null;
		if(aliveMinions(S) >= 3) return null;
		const fy = floorAt(x, en.y);
		const m = makeWorldEnemy({ type, x: x - ENEMY_TYPES[type].w / 2, y: fy, face: en.facing || 1 });
		if(!m) return null;
		m._worldFoe = false; m.state = 'alert'; m.alertTimer = 99999;
		for(const k of ['_surv', '_wave', '_sbSpawn', 'roomId']) if(en[k] != null) m[k] = en[k];
		if(en._coopKey) m._coopKey = en._coopKey + '_m' + (S.age % 100000) + '_' + S.minions.length;
		m.hp = m.maxHp = Math.round(m.maxHp * (0.6 + S.tier * 0.25));
		enemies.push(m); S.minions.push(m);
		if(EFXok()){ EFX.burst(x, fy - 20, S.el, 1.2); EFX.ring(x, fy, 6, 70, S.el, 20, { flat: 0.3 }); }
		return m;
	}

	/* ================================================================== attack plumbing */
	// an attack = { name, row, dur (animation frames for the 8-frame row), run(en,S,a) → true when finished, rec (recovery) }
	function start(en, S, def){
		S.atk = { def, name: def.name, t: 0, n: 0, d: {} };
		setAnim(S, def.row != null ? def.row : ROWS.attackA, def.dur || 50, false);
		S.used[def.name] = S.age;
		S.recent.push(def.name); if(S.recent.length > 3) S.recent.shift();
		en.attackAnimTimer = 30;
	}
	function finish(en, S, rec){
		S.atk = null;
		S.chain++;
		const r = (rec == null ? 40 : rec) * S.T.rec * (S.phase > 1 ? 0.75 : 1);
		if(S.chain >= S.chainMax){
			const kn = S.boss === 'knight';
			S.chain = 0; S.rec = Math.round((r + 10) * (kn ? 0.6 : 1)); S.cd = Math.round((30 + rnd() * 28) * S.T.cd * (S.phase > 1 ? 0.75 : 1) * (kn ? 0.45 : 1));
			// enraged mini-bosses chain at least two attacks
			S.chainMax = 1 + Math.floor(rnd() * S.T.chain) + (S.phase > 1 && S.T.chain < 2 ? 1 : 0) + (kn ? 1 : 0);
		}
		else { S.rec = Math.round(r * 0.35); S.cd = 2; }
	}
	// pick an attack: weights from each move's own wants(), skipping repeats and moves still on their personal cooldown
	function pick(en, S, moves){
		const d = dist(en), hd = hdist(en);
		const list = [];
		let tot = 0;
		for(const m of moves){
			if(m.tier != null && S.tier < m.tier) continue;
			if(m.phase && S.phase < m.phase) continue;
			if(m.late && S.tier < 2 && S.phase < 2) continue;
			if(m.when && !m.when(en, S)) continue;
			if(m.every && S.used[m.name] != null && S.age - S.used[m.name] < m.every / S.T.cd) continue;
			let w = m.want ? m.want(d, hd, en, S) : 1;
			if(S.recent[S.recent.length - 1] === m.name) w *= 0.15;
			if(w > 0){ list.push([m, w]); tot += w; }
		}
		if(!list.length) return null;
		let r = rnd() * tot;
		for(const [m, w] of list){ r -= w; if(r <= 0) return m; }
		return list[0][0];
	}

	/* ================================================================== shared moves */
	// a ground shockwave pair (jumpable) from x
	function quakeWaves(S, x, y, dmg, range, spd, h, style){
		wave(S, x, y, 1, spd, h, range, dmg, ['stun'], style); wave(S, x, y, -1, spd, h, range, dmg, ['stun'], style);
		if(EFXok()){ EFX.groundWave(x, y, 120, style || S.el); EFX.debris(style || S.el, x, y - 6, 10, { speed: 7, floor: y }); }
		shake(8, 14);
	}
	// meteors / falling objects onto marked circles
	function meteor(S, x, floor, r, at, dmg, eff, style){
		strikeCircle(S, x, floor - 10, r, at, dmg, eff, style, (f) => { if(EFXok()){ EFX.burst(f.x, f.y, style || S.el, 1.6); EFX.debris(style || S.el, f.x, f.y, 8, { speed: 7, floor: floor }); EFX.groundWave(f.x, floor, r, style || S.el); } shake(5, 8); });
		fx(S, { k: 'fall', x, y0: floor - 700, y1: floor - 10, at, style: style || S.el, life: at, draw: (f, E) => { const u = f.t / f.at; if(u > 0.35){ const k = (u - 0.35) / 0.65; E.glow(f.x, lerp(f.y0, f.y1, k * k), 18 + 10 * k, E.pal(f.style).mid, 0.8); E.glow(f.x, lerp(f.y0, f.y1, k * k), 8, E.pal(f.style).core, 1); } } });
	}


	/* ================================================================== your magic and your blade against the mini-bosses
	   Energy (magic-engine bodies) inside a hazard meets it: the counter-kind breaks it and is spent doing it
	   (cold douses fire and magma, heat melts ice and burns the grove, Anti-Magic negates anything, Kinetic shatters ice),
	   the same kind FEEDS it (heat poured into lava makes it last longer). Lightning hunts for a rod: any of your
	   energy or a construct near a strike takes the bolt instead of you. Constructs stop shockwaves.
	   Blades: a parry staggers the boss (the knight's posture breaks, the raptor is grounded), a swing of yours that meets
	   the boss's blow head-on is a CLASH. */
	const MWd = () => (typeof MAGIC_WORLD !== 'undefined' && MAGIC_WORLD ? MAGIC_WORLD : null);
	let EN = [], enAt = -1, noteAt = -99;
	function energy(){
		const t = sim(); if(t === enAt) return EN;
		enAt = t; EN = [];
		const W = MWd(), ME = root.MagicEngine;
		if(!W || !ME || !W.bodies || !W.bodies.length || !ME.bodyPower) return EN;
		for(const b of W.bodies){
			if(!b || !b.alive || b.foreign || b.isZone || b.zoneBlob || b.hostile || b.infSource || !(b.amount > 0.6)) continue;
			const d = ME.dominantTech ? ME.dominantTech(b) : null;
			let kind = 'raw';
			if(d) kind = d.id === 'thermal' ? (d.s > 0 ? 'hot' : 'cold') : d.id;
			const pw = Math.abs(ME.bodyPower(b));
			if(pw <= 0.2) continue;
			EN.push({ b, x: b.x, y: b.y, r: ME.bodyRadius ? ME.bodyRadius(b) : 12, p: pw, kind });
		}
		return EN;
	}
	function aff(el, kind){
		if(kind === 'antimagic') return 3;
		if(kind === 'gravity' || kind === 'infinity') return 0;
		if(el === 'magma' || el === 'fire') return kind === 'cold' ? 2.4 : kind === 'hot' ? -0.5 : kind === 'spatial' ? 1.4 : kind === 'kinetic' ? 1 : kind === 'light' ? 0.8 : 0.6;
		if(el === 'ice') return kind === 'hot' ? 2.4 : kind === 'cold' ? -0.5 : kind === 'kinetic' ? 1.4 : kind === 'spatial' ? 1.4 : 0.6;
		if(el === 'nature' || el === 'earth' || el === 'poison' || el === 'spore') return kind === 'hot' ? 1.8 : kind === 'kinetic' ? 1.2 : 0.7;
		if(el === 'lightning' || el === 'wind') return kind === 'spatial' ? 1.4 : kind === 'light' ? 0.5 : 1;
		return 0.7;
	}
	function note(text, x, y, col){
		if(sim() - noteAt < 20) return;
		noteAt = sim(); say(x, y - 20, text, col);
	}
	function spend(e, f){ f = Math.min(1, f); e.b.amount *= 1 - f; e.p *= 1 - f; if(e.b.amount < 0.6) e.b.amount = 0; }
	const BREAK_NOTE = { cold: ['❄ Doused', '#a6e8ff'], hot: ['🔥 Melted', '#ffc080'], antimagic: ['⛨ Negated', '#e2d4ff'], kinetic: ['✦ Shattered', '#ffffff'] };
	// your energy inside a hazard: 0 = the hazard is broken; otherwise a multiplier on it (below 1 weakened, above 1 fed)
	function meet(x, y, r, power, el){
		const L = energy(); if(!L.length) return 1;
		let left = power, fed = 0;
		for(const e of L){
			if(e.b.amount <= 0 || Math.hypot(e.x - x, e.y - y) > r + e.r) continue;
			const k = aff(el, e.kind);
			if(k === 0) continue;
			if(k < 0){ fed += e.p * -k; spend(e, 0.35); continue; }      // like feeds like: the hazard swallows part of it
			const st = e.p * k;
			if(st >= left){
				spend(e, left / st);
				const N = BREAK_NOTE[e.kind] || ['⛨ Broken', '#ffe6a0'];
				note(N[0], x, y, N[1]);
				if(EFXok()){ EFX.burst(x, y, el, 1.2); EFX.ring(x, y, 6, r + 30, el, 16, { width: 4 }); }
				return 0;
			}
			left -= st; spend(e, 1);
		}
		if(fed > 0) note('▲ Fed', x, y, '#ffb070');
		return Math.max(0.25, left / power) * (1 + Math.min(1, fed / power));
	}
	// lightning: the nearest energy (or construct) takes the bolt
	function rod(x, y, r){
		let best = null, bd = r;
		for(const e of energy()){ if(e.b.amount <= 0 || e.kind === 'gravity') continue; const d = Math.hypot(e.x - x, e.y - y) - e.r; if(d < bd){ bd = d; best = e; } }
		if(best) return best;
		const W = MWd();
		if(W && W.constructsIn){ const cs = W.constructsIn(x - r, y - r, r * 2, r * 2); if(cs && cs.length){ const c = cs[0]; return { con: c, x: (c.bx0 + c.bx1) / 2 || c.x, y: (c.by0 + c.by1) / 2 || c.y }; } }
		return null;
	}
	function rodStrike(R, dmg, x, y){
		if(R.con){ const W = MWd(); if(W && W.damageConstruct) W.damageConstruct(R.con, dmg * 2, 'lightning'); }
		else spend(R, R.kind === 'antimagic' ? 0.2 : Math.min(1, dmg * 1.6 / Math.max(1, R.p)));
		note(R.kind === 'antimagic' ? '⛨ Grounded — negated' : '⚡ Grounded', R.x, R.y, '#cfe6ff');
		if(EFXok()){ EFX.lightning(x, y - 500, R.x, R.y, 'lightning', { width: 5 }); EFX.burst(R.x, R.y, 'lightning', 1.3); }
		// standing on top of the rod still hurts
		if(Math.hypot(pcx() - R.x, pcy() - R.y) < 70) hurt(Math.round(dmg * 0.4), ['stun']);
	}

	/* ---- blades ---- */
	// the player is mid-swing, facing the boss, close enough for the blades to meet
	function clashing(en){
		const M = MM();
		if(!M || !M.atk || M.phase !== 'active') return false;
		const dx = ecx(en) - pcx();
		return dx * (player.facing || 1) > 0 && Math.abs(dx) < en.w / 2 + 170;
	}
	function clash(en, S){
		const dir = Math.sign(ecx(en) - pcx()) || 1;
		say((ecx(en) + pcx()) / 2, Math.min(en.y, player.y) - 20, 'CLASH!', '#ffffff');
		if(EFXok()){ const x = (ecx(en) + pcx()) / 2, y = (ecy(en) + pcy()) / 2; EFX.sparks('light', x, y, 18, { speed: 9 }); EFX.ring(x, y, 4, 90, 'light', 14, { width: 5 }); EFX.flash(x, y, 60, 'light', 6); }
		if(typeof magicLaunchPlayer === 'function') magicLaunchPlayer(-dir * 9, -3);
		en.x += dir * 18;
		posture(en, S, 20);
		shake(6, 8);
		if(S.atk && S.atk.def.blade){ S.atk = null; S.rec = Math.max(S.rec, 24); }
	}
	function parried(en, S){
		if(S.lastParry === sim()) return;
		S.lastParry = sim();
		say(ecx(en), en.y - 40, 'PARRIED!', '#fff2a8');
		if(EFXok()){ EFX.sparks('light', ecx(en) - en.facing * en.w * 0.3, ecy(en), 16, { speed: 8 }); EFX.ring(ecx(en), ecy(en), 10, 120, 'light', 16, { width: 5 }); }
		shake(5, 8);
		if(S.boss === 'raptor') stagger(en, S, 110, 1.5, 'GROUNDED');
		else if(S.boss === 'knight'){ posture(en, S, 36); if(S.stun <= 0) stagger(en, S, 44, 1.3); }
		else stagger(en, S, 36, 1.3);
	}
	// stagger: the boss stops, takes more damage, fliers drop to the floor
	function stagger(en, S, t, vuln, label){
		S.stun = Math.max(S.stun, Math.round(t * (S.tier >= 3 ? 0.7 : 1))); S.vuln = vuln || 1.35;
		S.atk = null; S.rec = 0;
		setAnim(S, ROWS.hurt, 40, false);
		if(label){ banner(en, label + ' — punish it!'); say(ecx(en), en.y - 60, label, '#fff2a8'); }
	}
	// the knight's posture: blows, parries and clashes fill it; full → it breaks into a long stagger
	function posture(en, S, amt){
		if(S.boss !== 'knight') return;
		S.posture += amt * (S.tier >= 3 ? 0.7 : 1); S.postureT = 150;
		if(S.posture >= 100){
			S.posture = 0;
			stagger(en, S, 140, 1.6, 'POSTURE BROKEN');
			if(EFXok()){ EFX.burst(ecx(en), ecy(en), 'ice', 2.2); for(let i = 0; i < 3; i++) EFX.debris('ice', ecx(en), ecy(en), 6, { speed: 8, floor: en.y + en.h }); }
			shake(10, 14);
		}
	}
	// your melee blows on a mini-boss (MeleeMode damage listeners): stance blocks, posture
	function onMeleeHit(ev){
		const en = ev && ev.target;
		if(!en || !en._mb || ev.source !== player) return;
		const S = en._mb;
		if(S.ripo > 0 && (pcx() - ecx(en)) * (en.facing || 1) > 0){
			ev.amount = 0; if(ev.knockback){ ev.knockback.x = 0; ev.knockback.y = 0; }
			S.ripoHit = true; return;
		}
		posture(en, S, (ev.poiseDamage || 2) * 2.4 + (ev.attackType === 'heavy' ? 8 : 0) + (ev.attackType === 'launcher' ? 5 : 0));
	}
	let hooked = false;
	function hookMelee(){
		if(hooked || typeof MeleeMode === 'undefined' || !MeleeMode || !MeleeMode.damageListeners) return;
		hooked = true; MeleeMode.damageListeners.push(onMeleeHit);
	}

	/* ================================================================== FROSTBOUND KNIGHT */
	const KNIGHT = [
		// a string of sword cuts with an uneven rhythm (one beat is held): parry each, or clash it with your own swing
		{ name: 'flurry', blade: true, row: ROWS.attackA, dur: 34, want: (d) => d < 260 ? 4.5 : d < 420 ? 1.2 : 0, rec: 26, run: (en, S, a) => {
			if(a.t === 1){ a.d.n = 0; a.d.hits = 4 + Math.min(2, S.tier) + (S.phase > 1 ? 1 : 0); a.d.next = 2; a.d.end = 999; }
			if(a.t === a.d.next){
				const dir = face(en), last = a.d.n === a.d.hits - 1, held = a.d.n === 1 && S.tier >= 1;
				const at = last ? 18 : held ? 22 : 10 + (a.d.n % 2) * 4, w = last ? 420 : 330;
				const x = dir > 0 ? en.x + en.w * 0.35 : en.x + en.w * 0.65 - w, up = a.d.n % 2 === 0;
				setAnim(S, ROWS.attackA, at + 12, false);
				swing(S, x, en.y - 60, w, en.h + 60, at, last ? 32 : 24, ['freeze'], 'ice', () => {
					if(EFXok()){
						EFX.slash(ecx(en) + dir * 80, ecy(en) - (up ? 10 : 0), dir > 0 ? (up ? -0.5 : 0.1) : Math.PI + (up ? 0.5 : -0.1), last ? 280 : 220, last ? 3 : 2.4, 'ice', { width: last ? 30 : 22, dir: up ? -dir : dir });
						EFX.sparks('ice', ecx(en) + dir * 200, ecy(en), 10, { speed: 7 });
					}
					if(last){ const fy = en.y + en.h; for(let k = 1; k <= 5; k++) pillar(S, ecx(en) + dir * (120 + k * 75), fy, 44, 90 + k * 18, 4 + k * 4, 20, ['freeze'], 'ice', 22); quakeWaves(S, ecx(en) + dir * 120, fy, 18, 420, 8, 44, 'ice'); shake(8, 10); }
				}, last ? 9 : 4, -3);
				walk(en, S, dir * 6);
				a.d.n++;
				if(a.d.n < a.d.hits) a.d.next = a.t + at + 3; else a.d.end = a.t + at + 10;
			} else walk(en, S, (en.vx || 0) * 0.7);
			return a.t >= a.d.end;
		} },
		// a long piercing thrust across the room — parried, it leaves the knight wide open
		{ name: 'piercingThrust', blade: true, row: ROWS.special, dur: 48, want: (d, hd) => hd > 220 && hd < 700 ? 3 : 0.4, rec: 40, run: (en, S, a) => {
			if(a.t === 1){
				face(en); a.d.dir = en.facing;
				const len = Math.min(820, Math.max(400, hdist(en) + 220));
				a.d.x0 = ecx(en); a.d.x1 = clamp(a.d.x0 + a.d.dir * len, S.arena.l + en.w / 2, S.arena.r - en.w / 2);
				a.d.y = ecy(en) - 6;
				teleLine(S, a.d.x0, a.d.y, a.d.x1, a.d.y, 70, 24, 'ice');
				if(EFXok()) EFX.charge(ecx(en) + a.d.dir * 40, a.d.y, 'ice', 70, 10, 26);
			}
			if(a.t >= 28 && a.t < 46){
				walk(en, S, a.d.dir * 30 * S.T.spd);
				if(!a.d.hit && playerIn(en.x - 60, en.y - 10, en.w + 120, en.h + 10)){
					if(clashing(en)){ clash(en, S); return true; }
					a.d.hit = hurt(34, ['freeze'], a.d.dir * 11, -4);
				}
				if(EFXok()){ EFX.emit('ice', ecx(en), a.d.y, 3, { speed: 1.4 }); if(a.t % 2 === 0) EFX.slash(ecx(en) + a.d.dir * 70, a.d.y, a.d.dir > 0 ? 0 : Math.PI, 90, 0.5, 'ice', { width: 10, life: 6 }); }
				if((a.d.dir > 0 && ecx(en) >= a.d.x1) || (a.d.dir < 0 && ecx(en) <= a.d.x1)) a.t = Math.max(a.t, 46);
			} else walk(en, S, 0);
			if(a.t === 46){
				const xa = Math.min(a.d.x0, ecx(en)), xb = Math.max(a.d.x0, ecx(en)), fy = en.y + en.h;
				zone(S, xa, fy - 14, xb - xa, 16, 180, 7, 24, ['freeze'], 'ice', 50);
				for(let x = xa + 50; x < xb; x += 90) pillar(S, x, floorAt(x, en.y), 40, 110, 20 + Math.abs(x - a.d.x0) / 25, 20, ['freeze'], 'ice', 22);
				if(EFXok()) EFX.burst(ecx(en) + a.d.dir * 60, a.d.y, 'ice', 1.3);
			}
			return a.t >= 54;
		} },
		// the greatsword goes up and stays up (a glint marks the real swing), then the floor splits both ways
		{ name: 'feintOverhead', blade: true, row: ROWS.attackB, dur: 60, want: (d) => d < 330 ? 2.6 : 0.3, rec: 44, run: (en, S, a) => {
			walk(en, S, 0);
			const strike = S.tier >= 1 ? 50 : 42;
			if(a.t === 1){
				face(en); a.d.dir = en.facing;
				const w = 400, x = a.d.dir > 0 ? en.x + en.w * 0.3 : en.x + en.w * 0.7 - w;
				swing(S, x, en.y - 90, w, en.h + 90, strike, 44, ['freeze', 'stun'], 'ice', () => {
					const fy = en.y + en.h, sx = ecx(en) + a.d.dir * 120;
					if(EFXok()){ EFX.slash(ecx(en) + a.d.dir * 90, ecy(en) - 30, a.d.dir > 0 ? -1.2 : Math.PI + 1.2, 300, 2, 'ice', { width: 36, dir: a.d.dir }); EFX.burst(sx, fy - 10, 'ice', 2.8); EFX.groundWave(sx, fy, 260, 'ice'); }
					quakeWaves(S, sx, fy, 26, 760 + S.tier * 140, 8, 64, 'ice');
					for(let k = 1; k <= 4; k++) pillar(S, sx + a.d.dir * k * 90, fy, 50, 120 + k * 20, 6 + k * 6, 22, ['freeze'], 'ice', 22);
					shake(12, 16);
				}, 8, -9);
			}
			if(a.t === strike - 14){ say(ecx(en), en.y - 30, '✦', '#ffffff'); if(EFXok()){ EFX.flash(ecx(en) + a.d.dir * 20, en.y - 10, 50, 'light', 8); EFX.ring(ecx(en) + a.d.dir * 20, en.y - 10, 4, 60, 'light', 10, { width: 3 }); } }
			return a.t >= strike + 16;
		} },
		// a crescent of ice flung along the floor — parry it and it flies back into him
		{ name: 'glacialEdge', row: ROWS.attackA, dur: 40, want: (d, hd) => hd > 240 ? 3 : 0.8, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			const n = 2 + Math.min(2, S.tier) + (S.phase > 1 ? 1 : 0);
			for(let k = 0; k < n; k++) if(a.t === 16 + k * 16){
				const dir = face(en); setAnim(S, ROWS.attackA, 30, false);
				const high = k % 2 === 1;
				crescent(en, S, ecx(en) + dir * 50, high ? en.y + en.h * 0.2 : en.y + en.h - 44, dir, 13 + S.tier * 1.5, 28);
				if(EFXok()) EFX.slash(ecx(en) + dir * 50, ecy(en), dir > 0 ? 0 : Math.PI, 130, 2, 'ice', { width: 14 });
			}
			return a.t >= 16 + (n - 1) * 16 + 14;
		} },
		// riposte stance: it waits behind its blade. Strike it and it catches the blow and answers; magic breaks the stance.
		{ name: 'riposteStance', row: ROWS.cast, dur: 24, every: 360, want: (d) => d < 340 ? 1.8 : 0.3, rec: 16, run: (en, S, a) => {
			walk(en, S, 0); face(en);
			if(a.t === 1){ S.ripo = 100; a.d.hp = en.hp; S.ripoHit = false; banner(en, 'RIPOSTE STANCE — do not strike its blade'); if(EFXok()) EFX.ring(ecx(en), ecy(en), 20, 110, 'ice', 24, { width: 6 }); }
			if(S.anim.t >= S.anim.dur - 2) S.anim.t = S.anim.dur - 8;      // hold the planted pose
			if(a.t > 1 && !a.d.go){
				if(S.ripoHit){
					// a blade caught: the answer comes at once
					S.ripo = 0; a.d.go = a.t; say(ecx(en), en.y - 50, 'RIPOSTE!', '#ffffff');
					if(EFXok()) EFX.sparks('light', ecx(en) + en.facing * 30, ecy(en), 14, { speed: 8 });
					for(let k = 0; k < 2; k++){
						const dir = face(en), x = dir > 0 ? en.x + en.w * 0.3 : en.x + en.w * 0.7 - 360;
						swing(S, x, en.y - 50, 360, en.h + 50, 8 + k * 12, 32, ['freeze'], 'ice', () => { if(EFXok()) EFX.slash(ecx(en) + dir * 80, ecy(en), dir > 0 ? (k ? 0.3 : -0.3) : Math.PI + (k ? -0.3 : 0.3), 170, 2.6, 'ice', { width: 18 }); shake(5, 8); }, 9, -4);
					}
					setAnim(S, ROWS.attackA, 28, false);
				} else if(en.hp < a.d.hp - en.maxHp * 0.03){
					// magic broke through the stance
					S.ripo = 0; say(ecx(en), en.y - 50, 'STANCE BROKEN', '#fff2a8'); stagger(en, S, 60, 1.35); return true;
				}
			}
			if(S.ripo > 0) S.ripo--;
			if(a.d.go) return a.t >= a.d.go + 34;
			return S.ripo <= 0;
		} },
		// it leaps and drives the greatsword into the floor: ice spears run out both ways and a ring bursts
		{ name: 'avalancheSlam', row: ROWS.attackB, dur: 56, every: 220, want: (d) => d < 700 ? 2.2 : 0.6, rec: 44, run: (en, S, a) => {
			if(a.t === 1){ face(en); a.d.x0 = en.x; a.d.y0 = en.y; a.d.tx = clamp(lerp(ecx(en), pcx(), 0.5), S.arena.l + en.w / 2, S.arena.r - en.w / 2); teleCircle(S, a.d.tx, floorAt(a.d.tx, en.y), 230, 36, 'ice'); }
			if(a.t > 4 && a.t < 36){ const u = (a.t - 4) / 32, fy = floorAt(a.d.tx, en.y); en.x = lerp(a.d.x0, a.d.tx - en.w / 2, u); en.y = lerp(a.d.y0, fy - en.h, u) - Math.sin(u * Math.PI) * 220; en.vy = 0; }
			else if(a.t !== 36) walk(en, S, 0);
			if(a.t === 36){
				const fy = floorAt(ecx(en), en.y); en.y = fy - en.h;
				if(playerInCirc(ecx(en), fy - 10, 230)) hurt(38, ['freeze', 'stun'], 8, -9);
				if(EFXok()){ EFX.burst(ecx(en), fy - 10, 'ice', 2.4); EFX.groundWave(ecx(en), fy, 200, 'ice'); EFX.ring(ecx(en), fy - 6, 10, 230, 'ice', 24, { flat: 0.3, width: 8 }); EFX.debris('ice', ecx(en), fy - 6, 14, { speed: 9, floor: fy }); }
				shake(12, 18);
				const reach = 7 + Math.min(3, S.tier);
				for(let k = 1; k <= reach; k++) for(const sd of [-1, 1]){ const x = ecx(en) + sd * k * 78; if(x > S.arena.l && x < S.arena.r) pillar(S, x, floorAt(x, en.y), 40, 84 + k * 10, 6 + k * 6, 24, ['freeze'], 'ice', 22); }
			}
			return a.t >= 64;
		} },
		{ name: 'frostWave', row: ROWS.cast, dur: 56, want: (d) => d < 750 ? 2 : 0.5, rec: 38, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ face(en); if(EFXok()) EFX.charge(ecx(en), ecy(en), 'ice', 90, 12, 28); }
			const waves = S.tier >= 3 ? 4 : S.tier >= 1 ? 3 : 2;
			for(let k = 0; k < waves; k++) if(a.t === 30 + k * 26){
				const fy = en.y + en.h;
				quakeWaves(S, ecx(en), fy, 26, 900, 7 + k, 64 + S.tier * 10, 'ice');
				if(k === 0 && EFXok()) EFX.burst(ecx(en) + en.facing * 30, fy - 10, 'ice', 1.4);
			}
			return a.t >= 30 + (waves - 1) * 26 + 18;
		} },
		{ name: 'hailbreaker', row: ROWS.special, dur: 64, want: (d, hd) => hd > 240 ? 2.4 : 0.6, rec: 46, run: (en, S, a) => {
			const leaps = S.tier >= 3 ? 2 : 1;
			if(a.t === 1 || a.d.again === a.t){
				face(en);
				a.d.x0 = en.x; a.d.y0 = en.y; a.d.lock = a.t + 18; a.d.land = a.t + 44; a.d.tx = pcx();
				a.d.tele = teleCircle(S, pcx(), playerFloor(), 120, 44, 'ice', (f) => a.t < a.d.lock ? [pcx(), playerFloor()] : null);
				setAnim(S, ROWS.special, 64, false);
				a.d.n = (a.d.n || 0) + 1;
			}
			if(a.t === a.d.lock) a.d.tx = clamp(pcx(), S.arena.l + en.w / 2, S.arena.r - en.w / 2);
			if(a.t > a.d.lock - 6 && a.t < a.d.land){
				const u = (a.t - (a.d.lock - 6)) / (a.d.land - (a.d.lock - 6));
				const fy = floorAt(a.d.tx, en.y);
				en.x = lerp(a.d.x0, a.d.tx - en.w / 2, u);
				en.y = lerp(a.d.y0, fy - en.h, u) - Math.sin(u * Math.PI) * 260;
				en.vy = 0;
			} else if(a.t !== a.d.land) walk(en, S, 0);
			if(a.t === a.d.land){
				const fy = floorAt(ecx(en), en.y); en.y = fy - en.h;
				if(playerInCirc(ecx(en), fy - 10, 130)) hurt(38, ['freeze'], 9, -7);
				if(EFXok()){ EFX.burst(ecx(en), fy - 10, 'ice', 2); EFX.groundWave(ecx(en), fy, 150, 'ice'); EFX.debris('ice', ecx(en), fy - 6, 12, { speed: 8, floor: fy }); }
				shake(10, 16);
				if(S.tier >= 2) for(let i = 0; i < 6; i++){ const ang = Math.PI + i / 5 * Math.PI; shard(S, ecx(en), fy - 30, Math.cos(ang) * 8, Math.sin(ang) * 8, 18); }
				if(a.d.n < leaps) a.d.again = a.t + 16;
				else a.d.end = a.t + 20;
			}
			return a.t >= (a.d.end || 999);
		} },
		// a fan of ice lances forms over the knight; each locks on (its line shows) and fires in turn
		{ name: 'iceLances', row: ROWS.cast, dur: 56, want: (d) => d > 200 ? 2.2 : 0.8, rec: 28, run: (en, S, a) => {
			walk(en, S, 0);
			const n = 4 + Math.min(2, S.tier) + (S.phase > 1 ? 1 : 0);
			if(a.t === 1){
				face(en); a.d.l = [];
				for(let i = 0; i < n; i++){ const ang = -Math.PI / 2 + (i - (n - 1) / 2) * 0.32; a.d.l.push({ x: ecx(en) + Math.cos(ang) * 110, y: ecy(en) - 30 + Math.sin(ang) * 80, fire: 34 + i * 9, lockA: null }); }
				fx(S, { k: 'lances', list: a.d.l, life: 34 + n * 9 + 4, draw: (f, E) => {
					for(const L of f.list){
						if(f.t >= L.fire) continue;
						const ang = L.lockA != null ? L.lockA : Math.atan2(pcy() - L.y, pcx() - L.x);
						E.bolt(null, L.x, L.y, 9, 'ice', { trail: false, ang });
						if(L.lockA != null) E.warnLine(L.x, L.y, L.x + Math.cos(ang) * 900, L.y + Math.sin(ang) * 900, 22, 1 - (L.fire - f.t) / 16, 'ice');
					}
				} });
			}
			if(a.d.l) for(const L of a.d.l){
				if(a.t === L.fire - 16) L.lockA = Math.atan2(pcy() - L.y, pcx() - L.x);
				if(a.t === L.fire){ shard(S, L.x, L.y, Math.cos(L.lockA) * 15, Math.sin(L.lockA) * 15, 22); if(EFXok()) EFX.flash(L.x, L.y, 26, 'ice', 6); }
			}
			return a.t >= 34 + n * 9 + 6;
		} },
		// late: steps through the cold to just behind you and cleaves (twice when enraged)
		{ name: 'frostStep', late: true, row: ROWS.attackA, dur: 40, every: 360, want: (d) => d > 140 ? 1.8 : 0.6, rec: 30, run: (en, S, a) => {
			if(a.t === 1){ a.d.k = 0; a.d.n = S.phase > 1 || S.tier >= 3 ? 2 : 1; a.d.next = 1; a.d.end = 999; }
			if(a.t === a.d.next){
				const behind = (player.facing || 1) > 0 ? -1 : 1;
				const tx = clamp(pcx() + behind * 120, S.arena.l + en.w / 2, S.arena.r - en.w / 2);
				const gx = ecx(en), gy = ecy(en);
				fx(S, { k: 'ghost', life: 24, draw: (f, E) => E.ghost(gx, gy, en.w, en.h, 'ice', 1 - f.t / 24) });
				if(EFXok()) EFX.burst(gx, gy, 'ice', 1.2);
				en.x = tx - en.w / 2; en.y = floorAt(tx, player.y) - en.h; en.vy = 0;
				face(en);
				const dir = en.facing, x = dir > 0 ? en.x + en.w * 0.4 : en.x + en.w * 0.6 - 230;
				setAnim(S, ROWS.attackA, 30, false);
				swing(S, x, en.y - 20, 230, en.h + 20, 18, 34, ['freeze'], 'ice', () => { if(EFXok()) EFX.slash(ecx(en) + dir * 80, ecy(en), dir > 0 ? 0 : Math.PI, 150, 2.4, 'ice', { width: 16 }); shake(5, 8); }, 8, -4);
				a.d.k++; a.d.next = a.d.k < a.d.n ? a.t + 34 : -1; a.d.end = a.t + 30;
			} else walk(en, S, 0);
			return a.d.k >= a.d.n && a.t >= a.d.end;
		} },
		// ---- late (Elder and up from the start; the base tier once enraged)
		{ name: 'blizzardSigils', late: true, row: ROWS.cast, dur: 60, every: 420, want: (d) => 1.6, rec: 34, run: (en, S, a) => {
			walk(en, S, 0);
			const n = S.tier >= 3 ? 5 : 3;
			if(a.t === 6){
				for(let i = 0; i < n; i++){
					const off = i === 0 ? 0 : (i % 2 ? 1 : -1) * (Math.ceil(i / 2) * 150);
					const x = clamp(pcx() + off, S.arena.l + 40, S.arena.r - 40), fy = floorAt(x, player.y);
					pillar(S, x, fy, 60, 150, 52 + i * 6, 34, ['freeze'], 'ice', 34);
				}
				if(EFXok()) EFX.burst(ecx(en), en.y + 20, 'ice', 1.2);
			}
			return a.t >= 70;
		} },
		{ name: 'frozenEcho', late: true, row: ROWS.attackB, dur: 40, every: 540, want: (d, hd) => hd > 160 ? 1.4 : 0.4, rec: 20, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){
				face(en);
				// an ice double of the knight: it lunges along the marked line a beat later, while the knight keeps fighting
				const dir = en.facing, x0 = ecx(en), x1 = clamp(x0 + dir * 560, S.arena.l, S.arena.r), y = en.y + en.h - 22;
				teleLine(S, x0, y, x1, y, 48, 50, 'ice');
				fx(S, { k: 'echo', x: en.x, y: en.y, w: en.w, h: en.h, dir, x1, life: 90, hit: false,
					tick: (f) => { if(f.t > 50 && f.t < 72){ f.x += f.dir * 26; if(!f.hit && playerIn(f.x, f.y, f.w, f.h)) f.hit = hurt(30, ['freeze'], f.dir * 7, -4); } return f.t > 90; },
					draw: (f, E) => { const a2 = f.t < 50 ? f.t / 50 : 1 - (f.t - 72) / 18; E.ghost(f.x + f.w / 2, f.y + f.h * 0.6, f.w, f.h, 'ice', clamp(a2, 0, 1) * 0.9); } });
			}
			return a.t >= 30;
		} },
		// ---- Tyrant
		{ name: 'shatterRush', tier: 3, row: ROWS.attackB, dur: 30, every: 360, want: (d, hd) => hd > 180 ? 1.6 : 0.6, rec: 40, run: (en, S, a) => {
			if(a.t === 1) a.d.k = 0;
			const k = a.d.k, base = 1 + k * 36;
			if(a.t === base){ face(en); a.d.dir = en.facing; a.d.x1 = clamp(ecx(en) + a.d.dir * 420, S.arena.l, S.arena.r); teleLine(S, ecx(en), en.y + en.h - 22, a.d.x1, en.y + en.h - 22, 44, 18, 'ice'); setAnim(S, ROWS.attackB, 34, false); a.d.hit = false; }
			if(a.t > base + 18 && a.t < base + 32){ walk(en, S, a.d.dir * 28); if(!a.d.hit && playerIn(en.x - 10, en.y, en.w + 20, en.h)) a.d.hit = hurt(30, ['freeze'], a.d.dir * 8, -4); if(EFXok()) EFX.emit('ice', ecx(en), en.y + en.h - 10, 2, { speed: 1.4 }); }
			else walk(en, S, 0);
			if(a.t === base + 34){ a.d.k++; }
			return a.d.k >= 3;
		} },
		{ name: 'absoluteZero', tier: 3, phase: 2, row: ROWS.cast, dur: 170, every: 1500, want: () => 6, rec: 60, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){
				banner(en, 'ABSOLUTE ZERO — reach a glyph');
				S.armor = 0.5;
				// three glyphs, the nearest well away from you, so you have to move
				const A = local(S, 700), gl = [];
				for(let i = 0; i < 3; i++){
					let x, tries = 0;
					do { x = A.l + 80 + rnd() * (A.r - A.l - 160); tries++; } while(tries < 30 && (Math.abs(x - pcx()) < 240 || gl.some(g => Math.abs(g - x) < 220)));
					gl.push(x);
				}
				a.d.glyphs = gl.map(x => ({ x, y: floorAt(x, player.y), r: 78 }));
				fx(S, { k: 'glyphs', life: 150, list: a.d.glyphs, draw: (f, E) => { for(const g of f.list){ E.warnCircle(g.x, g.y - 6, g.r, 1, 'light', { flat: 0.32 }); E.glow(g.x, g.y - 20, g.r * 0.9, '#ffffff', 0.25 + 0.15 * Math.sin(f.t * 0.3)); } } });
				const LA = local(S, 1100); fx(S, { k: 'chill', life: 150, draw: (f, E) => { const p = f.t / 150; E.warnRect(LA.l, LA.top, LA.r - LA.l, floorAt(pcx(), player.y) - LA.top, p * 0.6, 'ice', { alpha: 0.18 + p * 0.22 }); } });
			}
			if(a.t % 8 === 0 && EFXok()) EFX.charge(ecx(en), ecy(en), 'ice', 160, 6, 22);
			if(a.t === 150){
				const safe = a.d.glyphs.some(g => Math.hypot(pcx() - g.x, (player.y + player.h) - g.y) < g.r + 10);
				if(!safe){ hurt(62, ['freeze', 'stun']); say(pcx(), player.y - 30, 'FROZEN', '#c4fcff'); }
				if(EFXok()){ EFX.flash(ecx(en), ecy(en), 900, 'ice', 18); for(let i = 0; i < 12; i++) EFX.burst(S.arena.l + rnd() * (S.arena.r - S.arena.l), floorAt(pcx(), player.y) - rnd() * 300, 'ice', 1.2); }
				shake(16, 24);
				S.armor = 0;
			}
			return a.t >= 170;
		} },
	];
	function shard(S, x, y, vx, vy, dmg, el){
		if(typeof spawnEnemyProj !== 'function') return;
		const p = spawnEnemyProj(x, y, vx, vy, { color: '#9fe9ff', color2: '#ffffff', power: Math.round(dmg * MB_DMG), width: 18, height: 18, shape: 'spike', maxAge: 90, effects: ['freeze'], noWallCollide: true, _noSplit: true });
		if(p) p._efxEl = el || 'ice';
	}

	// the glacial crescent: a travelling blade of ice. A parry sends it back (it strikes the knight), heat melts it,
	// a construct stops it.
	function crescent(en, S, x, y, dir, spd, dmg){
		fx(S, { k: 'crescent', x, y, dir, spd, dmg, life: 110, back: false,
			tick: (f) => {
				f.x += f.dir * f.spd;
				if(f.t % 3 === 0){
					if(meet(f.x, f.y, 34, f.dmg * 1.3, 'ice') === 0) return true;
					const W = MWd(), c = W && W.constructAt ? W.constructAt(f.x, f.y) : null;
					if(c){ if(W.damageConstruct) W.damageConstruct(c, f.dmg * 2, 'impact'); note('⛨ Blocked', f.x, f.y, '#ffd0da'); if(EFXok()) EFX.burst(f.x, f.y, 'ice', 1); return true; }
				}
				if(!f.back){
					const M = MM(), guard = M && M.parryWindow && M.parryWindow() && (f.x - pcx()) * (player.facing || 1) > 0;
					if(Math.abs(pcx() - f.x) < (guard ? 70 : 46) && pcy() > f.y - 80 && pcy() < f.y + 70){
						if(guard){
							// parried: it flies back, faster and ours
							f.back = true; f.dir *= -1; f.spd *= 1.4; M.tryParry && M.tryParry();
							say(pcx(), player.y - 30, 'REFLECTED', '#c4fcff');
							if(EFXok()){ EFX.sparks('light', f.x, f.y, 12, { speed: 8 }); EFX.flash(f.x, f.y, 50, 'light', 6); }
						} else { hurt(f.dmg, ['freeze'], f.dir * 6, -3); if(EFXok()) EFX.burst(f.x, f.y, 'ice', 1.1); return true; }
					}
				} else if((f.x > en.x - 10 && f.x < en.x + en.w + 10 && f.y > en.y - 20 && f.y < en.y + en.h + 20)){
					en.hp -= en.maxHp * 0.035; S.hitFlash = 6; posture(en, S, 34);
					say(ecx(en), en.y - 30, 'OWN BLADE!', '#c4fcff');
					if(EFXok()) EFX.burst(f.x, f.y, 'ice', 1.6);
					return true;
				}
				return f.t >= f.life || f.x < S.arena.l - 40 || f.x > S.arena.r + 40;
			},
			draw: (f, E) => {
				const P = E.pal('ice'), a = Math.min(1, f.t / 4) * Math.min(1, (f.life - f.t) / 10);
				for(let k = 0; k < 5; k++) E.glow(f.x - f.dir * k * 18, f.y, 40 - k * 5, P.outer, 0.35 * a);
				E.slash(f.x, f.y, f.dir > 0 ? 0 : Math.PI, 72, 2.3, f.back ? 'light' : 'ice', { width: 24, life: 2 });
				E.glow(f.x + f.dir * 10, f.y, 12, P.core, 0.9 * a);
				if(f.t % 2 === 0) E.emit('ice', f.x - f.dir * 20, f.y + (Math.random() - 0.5) * 30, 1, { speed: 0.8 });
			} });
	}
	function knightPhase(en, S){
		if(S.tier >= 3 && S.phase === 1 && en.hp < en.maxHp * 0.55){
			S.phase = 2; en.bossPhase = 2; S.used.absoluteZero = -99999;
			banner(en, 'THE GLACIAL THRONE');
			for(let i = 0; i < 2; i++) summon(en, S, 'frostWraith', ecx(en) + (i ? 220 : -220));
			if(EFXok()) EFX.ring(ecx(en), ecy(en), 30, 320, 'ice', 40, { width: 10 });
			shake(14, 24);
		}
		// Tyrant phase 2: a frost shell while its wraiths live
		if(S.phase >= 2 && S.tier >= 3) S.shell = aliveMinions(S) > 0 ? 0.3 : 0;
		// frost plate (Alpha and up, and the base tier once enraged): 30% less damage. Heat poured on it melts it away,
		// cold feeds it, and it regrows while the knight is left alone.
		if(S.tier === 0 && S.phase > 1 && !S._plated){ S._plated = 1; S.plate = 1; say(ecx(en), en.y - 40, 'FROST PLATE', '#c4fcff'); }
		if(S.tier >= 1 || S._plated){
			for(const e of energy()){
				if(e.b.amount <= 0 || Math.abs(e.x - ecx(en)) > en.w / 2 + e.r + 20 || Math.abs(e.y - ecy(en)) > en.h / 2 + e.r + 20) continue;
				if(e.kind === 'hot' && S.plate > 0){ S.plate = Math.max(0, S.plate - e.p * 0.01); spend(e, 0.08); note(S.plate > 0 ? '🔥 Plate melting' : '🔥 PLATE MELTED', ecx(en), en.y - 20, '#ffc080'); }
				else if(e.kind === 'cold'){ S.plate = Math.min(1, S.plate + e.p * 0.004); spend(e, 0.2); }
			}
			if(S.plate < 1 && S.stun <= 0) S.plate = Math.min(1, S.plate + 0.0007);
		}
	}

	/* ================================================================== MAGMA WARDEN */
	const WARDEN = [
		// raises furnaces across the arena: each charges up and births a fire elemental unless you break it first
		{ name: 'raiseFurnaces', row: ROWS.attackB, dur: 60, every: 520, want: (d, hd, en, S) => liveFurnaces(S) < furnaceCap(S) ? (liveFurnaces(S) ? 2.2 : 5) : 0, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){
				banner(en, 'THE FORGE RISES — break the furnaces');
				const want = Math.min(furnaceCap(S) - liveFurnaces(S), S.tier >= 2 ? 3 : 2), A = local(S, 900), xs = [];
				for(let i = 0; i < want; i++){
					let x, tries = 0;
					do { x = A.l + 70 + rnd() * (A.r - A.l - 140); tries++; } while(tries < 40 && (Math.abs(x - pcx()) < 150 || Math.abs(x - ecx(en)) < 160 || xs.some(q => Math.abs(q - x) < 220) || S.furn.some(f => !f.dead && Math.abs(f.x + f.w / 2 - x) < 200)));
					xs.push(x);
				}
				a.d.xs = xs;
				for(const x of xs){ const fy = floorAt(x, player.y); strikeRect(S, x - 46, fy - 110, 92, 110, 40, 24, ['burn'], 'magma', () => { if(EFXok()){ EFX.burst(x, fy - 30, 'magma', 1.8); EFX.debris('magma', x, fy - 6, 10, { speed: 8, floor: fy }); } }, 0, -9); }
			}
			if(a.t === 40){ for(const x of a.d.xs) raiseFurnace(en, S, x); shake(10, 14); }
			return a.t >= 60;
		} },
		// fissures split the whole floor and fill with lava, leaving islands to stand on
		{ name: 'magmaRivers', row: ROWS.attackB, dur: 60, every: 460, want: (d) => 2.4, rec: 34, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){
				const A = local(S, 950), n = 3 + Math.min(2, S.tier) + (S.phase > 1 ? 1 : 0), seg = (A.r - A.l) / n;
				a.d.r = [];
				for(let i = 0; i < n; i++){
					const w = 120 + rnd() * 60 + S.tier * 15, x = A.l + seg * i + rnd() * Math.max(10, seg - w);
					const fy = floorAt(x + w / 2, player.y);
					a.d.r.push({ x, w, fy });
				}
				fx(S, { k: 'fissures', list: a.d.r, life: 46, draw: (f, E) => {
					for(const r of f.list){ const u = f.t / 46; E.warnRect(r.x, r.fy - 18, r.w, 18, u, 'magma'); E.crack([r.x, r.fy - 2, r.x + r.w * 0.3, r.fy - 6, r.x + r.w * 0.7, r.fy - 1, r.x + r.w, r.fy - 4], 'magma', { width: 2 + u * 4 }); }
				} });
				if(EFXok()) EFX.charge(ecx(en), en.y + en.h - 10, 'magma', 120, 14, 30);
			}
			if(a.t === 46){
				for(const r of a.d.r){
					zone(S, r.x, r.fy - 22, r.w, 24, 300 + S.tier * 40, 9, 16, ['burn'], 'magma');
					if(playerIn(r.x, r.fy - 60, r.w, 60)) hurt(22, ['burn'], 0, -9);
					if(EFXok()){ EFX.burst(r.x + r.w / 2, r.fy - 14, 'magma', 1.5); for(let k = 0; k < 3; k++) EFX.debris('magma', r.x + rnd() * r.w, r.fy - 6, 3, { speed: 7, floor: r.fy }); }
				}
				shake(9, 14);
			}
			return a.t >= 60;
		} },
		// slag shells lobbed all over the arena: each blast leaves a burning puddle
		{ name: 'slagArtillery', row: ROWS.cast, dur: 56, want: (d, hd) => hd > 220 ? 2.6 : 1, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			const n = 5 + S.tier + (S.phase > 1 ? 2 : 0);
			if(a.t === 1){ face(en); if(EFXok()) EFX.charge(ecx(en), en.y + 30, 'magma', 90, 12, 24); }
			for(let i = 0; i < n; i++) if(a.t === 14 + i * 6){
				const A = local(S, 800), tx = i === 0 ? pcx() : i === 1 ? pcx() + (player.vx || 0) * 30 : clamp(pcx() + (rnd() - 0.5) * 1000, A.l + 40, A.r - 40);
				const fy = floorAt(tx, player.y), T = 44 + (i % 3) * 6;
				strikeCircle(S, tx, fy - 12, 80, T, 22, ['burn'], 'magma', (f) => { if(EFXok()){ EFX.burst(f.x, fy - 12, 'magma', 1.5); EFX.debris('magma', f.x, fy - 6, 6, { speed: 6, floor: fy }); EFX.groundWave(f.x, fy, 90, 'magma'); } zone(S, f.x - 50, fy - 16, 100, 18, 150, 6, 18, ['burn'], 'magma'); shake(3, 5); });
				const sx = ecx(en), sy = en.y + 10;
				fx(S, { k: 'shell', sx, sy, tx, fy, T, life: T, draw: (f, E) => { const u = f.t / f.T, x = lerp(f.sx, f.tx, u), y = lerp(f.sy, f.fy - 14, u) - Math.sin(u * Math.PI) * 300; E.glow(x, y, 24, E.pal('magma').outer, 0.7); E.glow(x, y, 10, '#fff0a0', 1); if(f.t % 2 === 0) E.emit('magma', x, y, 1, { speed: 0.6 }); } });
			}
			return a.t >= 14 + n * 6 + 10;
		} },
		// a magma lance across the whole room: low beams you jump, high beams you stay under, back to back
		{ name: 'magmaLance', row: ROWS.cast, dur: 70, every: 300, want: (d, hd) => hd > 160 ? 2.4 : 0.8, rec: 36, run: (en, S, a) => {
			walk(en, S, 0);
			const n = 1 + (S.tier >= 1 ? 1 : 0) + (S.phase > 1 ? 1 : 0);
			if(a.t === 1){ face(en); a.d.dir = en.facing; a.d.k = 0; a.d.at = 2; }
			if(a.t === a.d.at && a.d.k < n){
				const low = a.d.k % 2 === 0, fy = en.y + en.h, y = low ? fy - 26 : fy - 150, x0 = ecx(en) + a.d.dir * 40;
				let x1 = a.d.dir > 0 ? S.arena.r : S.arena.l;
				const L = { y, x0, x1, low, on: 0 };
				a.d.L = L; a.d.k++;
				teleLine(S, x0, y, x1, y, low ? 44 : 60, 34, 'magma');
				if(EFXok()) EFX.charge(x0, y, 'magma', 70, 10, 28);
				fx(S, { k: 'lance', L, life: 34 + 26,
					tick: (f) => {
						if(f.t < 34) return false;
						const Ln = f.L, dir = Math.sign(Ln.x1 - Ln.x0);
						// a construct in the line stops it there (and burns), cold energy cuts it short
						const W = MWd();
						if(W && W.constructAt) for(let t = 30; t < Math.abs(Ln.x1 - Ln.x0); t += 26){ const c = W.constructAt(Ln.x0 + dir * t, Ln.y); if(c){ Ln.x1 = Ln.x0 + dir * t; if(f.t % 6 === 0 && W.damageConstruct) W.damageConstruct(c, 12, 'fire'); break; } }
						if(f.t % 6 === 0) for(const e of energy()) if(e.kind === 'cold' && Math.abs(e.y - Ln.y) < 40 + e.r && (e.x - Ln.x0) * dir > 0 && (e.x - Ln.x1) * dir < 0){ Ln.x1 = e.x; spend(e, 0.15); note('❄ Lance split', e.x, e.y, '#a6e8ff'); }
						const half = Ln.low ? 22 : 30;
						if(f.t % 8 === 0 && Math.abs(pcy() - Ln.y) < half + player.h / 2 - 6 && (pcx() - Ln.x0) * dir > 0 && (pcx() - Ln.x1) * dir < 0) hurt(16, ['burn'], dir * 4, -4);
						return f.t >= 34 + 26;
					},
					draw: (f, E) => { if(f.t >= 34){ const Ln = f.L, k = 1 - Math.max(0, f.t - 54) / 6; E.beam(Ln.x0, Ln.y, Ln.x1, Ln.y, (Ln.low ? 16 : 22) * k, 'magma', { speed: 14 }); if(f.t % 3 === 0) E.emit('magma', Ln.x1, Ln.y, 2, { speed: 2 }); } } });
				a.d.at = a.t + 40;
			}
			return a.t >= 2 + n * 40 + 22;
		} },
		// it roars and stokes every furnace: they burn hotter and charge three times as fast
		{ name: 'stokeTheForge', row: ROWS.cast, dur: 50, every: 600, when: (en, S) => liveFurnaces(S) > 0, want: (d, hd, en, S) => 1 + liveFurnaces(S), rec: 26, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ banner(en, 'STOKE THE FORGE'); if(EFXok()) EFX.charge(ecx(en), ecy(en), 'magma', 140, 16, 30); }
			if(a.t === 24){
				S.stoke = 260;
				for(const f of S.furn) if(!f.dead){ const fx0 = ecx(en), fy0 = ecy(en), tx = f.x + f.w / 2, ty = f.y + 20; fx(S, { k: 'stream', life: 30, draw: (q, E) => E.beam(fx0, fy0, tx, ty, 8 * (1 - q.t / 30), 'magma', { speed: 18 }) }); }
				shake(6, 10);
			}
			return a.t >= 50;
		} },
		{ name: 'haymaker', blade: true, row: ROWS.attackA, dur: 40, want: (d) => d < 220 ? 4 : 0, rec: 30, run: (en, S, a) => {
			if(a.t === 1){ face(en); a.d.dir = en.facing; a.d.n = 0; a.d.hits = S.phase > 1 ? 3 : S.tier >= 1 ? 2 : 1; a.d.next = 2; }
			if(a.t === a.d.next){
				const dir = a.d.dir = face(en), x = dir > 0 ? en.x + en.w * 0.5 : en.x + en.w * 0.5 - 210;
				strikeRect(S, x, en.y, 210, en.h, a.d.n ? 14 : 22, 40, ['burn', 'horizontalLaunch'], 'magma', () => { if(EFXok()){ EFX.burst(ecx(en) + dir * 120, ecy(en), 'magma', 1.6); EFX.slash(ecx(en) + dir * 60, ecy(en), dir > 0 ? 0 : Math.PI, 110, 1.6, 'fire', { width: 18 }); } shake(6, 10); }, 11, -6);
				a.d.n++;
				if(a.d.n < a.d.hits){ a.d.next = a.t + (a.d.n === 1 ? 26 : 20); setAnim(S, ROWS.attackA, 34, false); }
				else a.d.end = a.t + 30;
			}
			walk(en, S, a.t % 30 < 10 ? a.d.dir * 2.4 * S.T.spd : 0);
			return a.t >= (a.d.end || 999);
		} },
		{ name: 'magmaSlam', row: ROWS.attackB, dur: 58, want: (d) => d < 700 ? 2.5 : 0.6, rec: 44, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ face(en); if(EFXok()) EFX.charge(ecx(en), en.y + 10, 'magma', 100, 10, 30); }
			if(a.t === 32){
				const fy = en.y + en.h;
				if(playerInCirc(ecx(en), fy - 20, 120)) hurt(36, ['burn'], 8, -8);
				if(EFXok()){ EFX.burst(ecx(en), fy - 10, 'magma', 2); EFX.groundWave(ecx(en), fy, 140, 'magma'); }
				shake(10, 16);
				const dirs = S.tier >= 1 ? [1, -1] : [face(en)];
				for(const dir of dirs){
					for(let i = 1; i <= 5 + S.tier; i++){
						const x = ecx(en) + dir * (40 + i * 92);
						if(x < S.arena.l || x > S.arena.r) break;
						const fy2 = floorAt(x, en.y);
						pillar(S, x, fy2, 54, 120 + S.tier * 20, 22 + i * 7, 30, ['burn'], 'magma', 28);
						if(S.tier >= 3) fx(S, { k: 'later', at: 22 + i * 7 + 28, x, fy: fy2, tick: (f) => { if(f.t === f.at) zone(S, f.x - 40, f.fy - 14, 80, 16, 140, 8, 20, ['burn'], 'magma'); return f.t >= f.at; } });
					}
				}
			}
			return a.t >= 70;
		} },
		{ name: 'overheatCharge', row: ROWS.special, dur: 40, want: (d, hd) => hd > 260 ? 2 : 0.4, rec: 20, run: (en, S, a) => {
			if(a.t === 1){ face(en); a.d.dir = en.facing; const LA = { l: Math.max(S.arena.l, ecx(en) - 900), r: Math.min(S.arena.r, ecx(en) + 900) }; a.d.x1 = a.d.dir > 0 ? LA.r - en.w : LA.l; teleLine(S, ecx(en), en.y + en.h - 30, a.d.x1 + en.w / 2, en.y + en.h - 30, en.h * 0.8, 34, 'magma'); }
			if(a.t > 34 && !a.d.stop){
				walk(en, S, a.d.dir * 14 * S.T.spd);
				if(!a.d.hit && playerIn(en.x - 10, en.y, en.w + 20, en.h)) a.d.hit = hurt(38, ['burn', 'horizontalLaunch'], a.d.dir * 12, -7);
				if(a.t % 6 === 0) zone(S, ecx(en) - 30, en.y + en.h - 14, 60, 16, 110, 6, 20, ['burn'], 'fire');
				if((a.d.dir > 0 && en.x >= a.d.x1 - 2) || (a.d.dir < 0 && en.x <= a.d.x1 + 2) || a.t > 120){
					a.d.stop = a.t;
					// slammed into the wall: dazed — a real punish window (shorter for a Tyrant)
					if(EFXok()){ EFX.burst(ecx(en) + a.d.dir * en.w / 2, ecy(en), 'magma', 1.8); }
					shake(10, 16); say(ecx(en), en.y - 30, 'DAZED', '#ffb347');
					quakeWaves(S, ecx(en), en.y + en.h, 20, 300, 6, 40, 'magma');
				}
			} else walk(en, S, 0);
			return a.d.stop && a.t > a.d.stop + Math.round(70 * S.T.rec + 10);
		} },
		{ name: 'furnaceBreath', row: ROWS.cast, dur: 90, want: (d, hd) => hd < 380 ? 1.8 : 0, rec: 34, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ face(en); a.d.dir = en.facing; teleRect(S, a.d.dir > 0 ? ecx(en) : ecx(en) - 340, en.y - 10, 340, en.h * 0.7, 26, 'fire'); }
			if(a.t > 26 && a.t < 86){
				const x = a.d.dir > 0 ? ecx(en) : ecx(en) - 340;
				if(a.t % 8 === 0 && playerIn(x, en.y - 10, 340, en.h * 0.7)) hurt(9, ['burn']);
				if(EFXok()){ for(let i = 0; i < 2; i++) EFX.emit('fire', ecx(en) + a.d.dir * 30, en.y + 34, 2, { speed: 6, dir: a.d.dir > 0 ? 0 : Math.PI, spread: 0.3 }); }
			}
			return a.t >= 90;
		} },
		// lunges to seize you; caught, you are hoisted overhead and body-slammed into the floor
		{ name: 'moltenGrab', row: ROWS.attackB, dur: 44, every: 300, want: (d) => d < 320 ? 2.2 : 0.3, rec: 34, run: (en, S, a) => {
			if(a.t === 1){ face(en); a.d.dir = en.facing; teleRect(S, a.d.dir > 0 ? ecx(en) : ecx(en) - 260, en.y, 260, en.h, 22, 'magma'); }
			if(!a.d.grab){
				if(a.t > 22 && a.t < 34){
					walk(en, S, a.d.dir * 10);
					if(playerIn(en.x - 20, en.y, en.w + 40, en.h)){ a.d.grab = a.t; hurt(14, ['burn']); say(pcx(), player.y - 30, 'SEIZED', '#ffb347'); }
				} else walk(en, S, 0);
				return a.t >= 50;
			}
			walk(en, S, 0);
			const k = a.t - a.d.grab;
			if(k <= 22){
				player.x = ecx(en) - player.w / 2; player.y = en.y - player.h - Math.sin(k / 22 * Math.PI / 2) * 60; player.vy = 0;
				player.stunTimer = Math.max(player.stunTimer || 0, 4);
				if(EFXok() && k % 3 === 0) EFX.emit('fire', pcx(), pcy(), 2, { speed: 2 });
			}
			if(k === 22) setAnim(S, ROWS.attackA, 30, false);
			if(k === 30){
				const fy = en.y + en.h;
				player.x = ecx(en) + a.d.dir * 70 - player.w / 2; player.y = fy - player.h; player.iFrames = 0;
				hurt(46, ['burn', 'stun'], a.d.dir * 6, -10);
				if(EFXok()){ EFX.burst(pcx(), fy - 10, 'magma', 2.2); EFX.groundWave(pcx(), fy, 150, 'magma'); }
				quakeWaves(S, pcx(), fy, 20, 320, 6, 40, 'magma');
				shake(14, 18);
			}
			return k >= 50;
		} },
		// late: geysers erupt one after another under where you are heading, and leave burning ground
		{ name: 'geyserTrail', late: true, row: ROWS.cast, dur: 70, every: 420, want: () => 1.6, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			const n = 6 + S.tier;
			for(let i = 0; i < n; i++) if(a.t === 16 + i * 12){
				const x = clamp(pcx() + (player.vx || 0) * 16, S.arena.l + 30, S.arena.r - 30), fy = floorAt(x, player.y);
				pillar(S, x, fy, 64, 200, 30, 30, ['burn'], 'magma', 30);
				fx(S, { k: 'later', at: 60, tick: (f) => { if(f.t === f.at) zone(S, x - 34, fy - 14, 68, 16, 120, 7, 20, ['burn'], 'magma'); return f.t >= f.at; } });
			}
			return a.t >= 16 + n * 12 + 20;
		} },
		// ---- late (Elder and up from the start; the base tier once enraged)
		{ name: 'eruptionVents', late: true, row: ROWS.cast, dur: 60, every: 480, want: () => 1.5, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 20){
				const A = local(S, 700), n = S.tier >= 3 ? 7 : 5;
				for(let i = 0; i < n; i++){
					const x = A.l + (i + 0.5) * (A.r - A.l) / n + (rnd() - 0.5) * 60, fy = floorAt(x, player.y);
					pillar(S, x, fy, 70, 220, 40 + (i % 2) * 22 + i * 4, 30, ['burn'], 'magma', 34);
				}
			}
			return a.t >= 66;
		} },
		{ name: 'coreOverdrive', late: true, row: ROWS.cast, dur: 100, every: 560, want: (d) => d > 160 ? 1.6 : 0.3, rec: 44, run: (en, S, a) => {
			walk(en, S, 0);
			const ox = () => ecx(en) + en.facing * 10, oy = () => en.y + en.h * 0.38;
			if(a.t === 1){ face(en); a.d.ang = Math.atan2(pcy() - oy(), pcx() - ox()); }
			if(a.t < 40){ const t2 = Math.atan2(pcy() - oy(), pcx() - ox()); a.d.ang += clamp(t2 - a.d.ang, -0.05, 0.05); }
			const L = 900;
			if(a.t === 1) fx(S, { k: 'beam', life: 100, draw: (f, E) => {
				const x0 = ox(), y0 = oy(), x1 = x0 + Math.cos(a.d.ang) * L, y1 = y0 + Math.sin(a.d.ang) * L;
				if(f.t < 48) E.warnLine(x0, y0, x1, y1, 30, f.t / 48, 'magma'); else if(f.t < 88) E.beam(x0, y0, x1, y1, 16, 'magma', { speed: 12 });
			} });
			if(a.t >= 48 && a.t < 88 && a.t % 5 === 0){
				const x0 = ox(), y0 = oy();
				// distance from the player to the beam line
				const dx = Math.cos(a.d.ang), dy = Math.sin(a.d.ang), px = pcx() - x0, py = pcy() - y0, along = px * dx + py * dy;
				if(along > 0 && along < L && Math.abs(px * dy - py * dx) < 30) hurt(12, ['burn']);
			}
			return a.t >= 96;
		} },
		// ---- Tyrant
		{ name: 'meltdown', tier: 3, phase: 2, row: ROWS.cast, dur: 200, every: 1500, want: () => 6, rec: 60, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ banner(en, 'MELTDOWN — jump the lava, dodge the meteors'); S.armor = 0.5; }
			for(let k = 0; k < 3; k++) if(a.t === 30 + k * 50){
				const A = local(S, 780), fy = floorAt(pcx(), player.y);
				wave(S, A.l, fy, 1, 6.5, 60, A.r - A.l, 26, ['burn'], 'magma');
				wave(S, A.r, fy, -1, 6.5, 60, A.r - A.l, 26, ['burn'], 'magma');
			}
			if(a.t > 20 && a.t < 180 && a.t % 18 === 0){ const x = clamp(pcx() + (rnd() - 0.5) * 360, S.arena.l + 40, S.arena.r - 40); meteor(S, x, floorAt(x, player.y), 80, 48, 30, ['burn'], 'magma'); }
			if(a.t === 200) S.armor = 0;
			return a.t >= 200;
		} },
	];

	/* ---- furnace sentries: real enemies (hit them with spells or blades), each charges up and births a fire elemental,
	        lobs fire at you meanwhile, and bursts when broken — a backdraft that scorches the Warden if he is close ---- */
	function furnaceCap(S){ return Math.min(4, 2 + (S.tier >= 1 ? 1 : 0) + (S.tier >= 3 ? 1 : 0) + (S.phase > 1 ? 1 : 0)); }
	function liveFurnaces(S){ return S.furn.filter(f => f && !f.dead && f.hp > 0).length; }
	function regFurnace(){
		if(typeof ENEMY_TYPES === 'undefined' || ENEMY_TYPES.wardenFurnace) return;
		ENEMY_TYPES.wardenFurnace = { name: 'Warden Furnace', w: 64, h: 96, hp: 260, color: '#3a2a22', color2: '#ff7a12', flies: false, moveSpeed: 0, detectRange: 0, attackRange: 0, xp: 3, spells: [], customUpdate: furnaceTick, customDraw: furnaceDraw };
	}
	function raiseFurnace(en, S, x){
		regFurnace();
		if(typeof makeWorldEnemy !== 'function' || typeof enemies === 'undefined' || !ENEMY_TYPES.wardenFurnace) return null;
		const fy = floorAt(x, en.y);
		const f = makeWorldEnemy({ type: 'wardenFurnace', x: x - 32, y: fy, face: 1 });
		if(!f) return null;
		f._worldFoe = false; f.state = 'alert'; f.alertTimer = 99999;
		f._fx = f.x; f._fy = fy - f.h; f.y = f._fy; f._owner = en; f._heat = rnd() * 20; f._cd = 80 + rnd() * 60; f._rise = 0;
		f.hp = f.maxHp = Math.round(220 + S.tier * 120 + (en.maxHp || 0) * 0.04);
		f._stunResist = 99; f._meleePoise = 99;
		for(const k of ['_surv', '_wave', '_sbSpawn', 'roomId']) if(en[k] != null) f[k] = en[k];
		if(en._coopKey) f._coopKey = en._coopKey + '_f' + (S.age % 100000) + '_' + S.furn.length;
		enemies.push(f); S.furn.push(f);
		return f;
	}
	function furnaceTick(f){
		f.x = f._fx; f.y = f._fy; f.vx = 0; f.vy = 0; f.stunTimer = 0; f.slowTimer = 0;
		f._rise = Math.min(1, (f._rise || 0) + 0.06);
		const en = f._owner, S = en && en._mb;
		if(!S || en.dead){ f.hp = 0; f.dead = true; f.deathTimer = 0; return; }
		const cx0 = f.x + f.w / 2, top = f.y + 16;
		// cold quenches it (heat drops, the iron cracks), heat feeds it
		for(const e of energy()){
			if(e.b.amount <= 0 || Math.abs(e.x - cx0) > f.w / 2 + e.r + 16 || Math.abs(e.y - (f.y + f.h / 2)) > f.h / 2 + e.r + 16) continue;
			if(e.kind === 'cold' || e.kind === 'antimagic'){ f._heat = Math.max(0, f._heat - e.p * 0.6); f.hp -= e.p * 0.5; f.flash = 4; spend(e, 0.12); note('❄ Quenched', cx0, f.y, '#a6e8ff'); }
			else if(e.kind === 'hot'){ f._heat += e.p * 0.2; spend(e, 0.2); note('▲ The furnace drinks it', cx0, f.y, '#ffb070'); }
		}
		const rate = (0.36 + S.tier * 0.1) * (S.stoke > 0 ? 3 : 1) * (S.phase > 1 ? 1.25 : 1);
		f._heat += rate;
		if(f._heat >= 100){
			f._heat = 0;
			S.elems = S.elems.filter(m => m && !m.dead && enemies.indexOf(m) >= 0);
			if(S.elems.length < 3 + Math.min(2, S.tier) && typeof makeWorldEnemy === 'function' && ENEMY_TYPES.fireSprite){
				const m = makeWorldEnemy({ type: 'fireSprite', x: cx0 - ENEMY_TYPES.fireSprite.w / 2, y: f.y, face: en.facing || 1, flyH: 40 });
				if(m){
					m._worldFoe = false; m.state = 'alert'; m.alertTimer = 99999; m.hp = m.maxHp = Math.round(m.maxHp * (0.8 + S.tier * 0.3));
					for(const k of ['_surv', '_wave', '_sbSpawn', 'roomId']) if(en[k] != null) m[k] = en[k];
					enemies.push(m); S.elems.push(m);
					say(cx0, f.y - 20, 'FIRE ELEMENTAL', '#ffb347');
				}
			}
			if(EFXok()){ EFX.burst(cx0, top, 'fire', 1.8); EFX.ring(cx0, top, 6, 80, 'fire', 18, { width: 5 }); }
		}
		// the sentry: a lobbed fireball every few seconds (its mouth glows first)
		if(--f._cd <= 0 && typeof spawnEnemyProj === 'function' && Math.abs(pcx() - cx0) < 900){
			f._cd = 150 - S.tier * 18 - (S.stoke > 0 ? 50 : 0);
			const dx = pcx() - cx0, T = 46, vx = dx / T, vy = (pcy() - top) / T - 0.22 * T / 2;
			const p = spawnEnemyProj(cx0, top, vx, vy, { color: '#ff7a12', color2: '#fff0a0', power: Math.round(15 * MB_DMG * DIFF()), width: 20, height: 20, gravity: 0.22, maxAge: 120, effects: ['burn'], _noSplit: true });
			if(p) p._efxEl = 'fire';
		}
	}
	function furnaceDraw(c, f, cam){
		const x = f.x - cam.x, y = f.y - cam.y, w = f.w, h = f.h, k = f._rise == null ? 1 : f._rise, heat = Math.min(1, (f._heat || 0) / 100);
		const t = sim(), S = f._owner && f._owner._mb, hot = S && S.stoke > 0;
		c.save();
		// heat haze glow behind (outside the rise clip, so it has no edges)
		const gr = w * (1.1 + heat * 0.8), gcx = x + w / 2, gcy = y + h * 0.55 + h * (1 - k);
		c.globalCompositeOperation = 'lighter';
		const g0 = c.createRadialGradient(gcx, gcy, 6, gcx, gcy, gr);
		g0.addColorStop(0, 'rgba(255,140,40,' + (0.25 + heat * 0.35) * k + ')'); g0.addColorStop(1, 'rgba(255,60,0,0)');
		c.fillStyle = g0; c.fillRect(gcx - gr, gcy - gr, gr * 2, gr * 2);
		c.globalCompositeOperation = 'source-over';
		c.beginPath(); c.rect(x - 30, y - 80, w + 60, h + 80); c.clip();
		c.translate(0, h * (1 - k));
		// iron body: a tapered block with a chimney
		const iron = c.createLinearGradient(x, 0, x + w, 0);
		iron.addColorStop(0, '#1b1412'); iron.addColorStop(0.45, '#3d2c24'); iron.addColorStop(1, '#140e0c');
		c.fillStyle = iron; c.strokeStyle = '#0a0606'; c.lineWidth = 3;
		c.beginPath(); c.moveTo(x + 4, y + h); c.lineTo(x + 10, y + 22); c.lineTo(x + w - 10, y + 22); c.lineTo(x + w - 4, y + h); c.closePath(); c.fill(); c.stroke();
		c.fillRect(x + w / 2 - 11, y, 22, 26); c.strokeRect(x + w / 2 - 11, y, 22, 26);
		// bands and rivets
		c.fillStyle = '#5a4234';
		for(const by of [y + 30, y + h - 14]) c.fillRect(x + 8, by, w - 16, 5);
		c.fillStyle = '#a07a5a';
		for(let i = 0; i < 4; i++){ c.beginPath(); c.arc(x + 14 + i * (w - 28) / 3, y + 32, 1.8, 0, Math.PI * 2); c.fill(); }
		// the grille: bars glowing with the charge
		const gx = x + 14, gy = y + 42, gw = w - 28, gh = h - 62;
		const glow = c.createLinearGradient(0, gy + gh, 0, gy);
		const fl = 0.6 + 0.4 * Math.sin(t * 0.3 + f.x);
		glow.addColorStop(0, 'rgba(255,240,160,' + (0.5 + heat * 0.5) + ')'); glow.addColorStop(0.5, 'rgba(255,120,20,' + (0.4 + heat * 0.5) * fl + ')'); glow.addColorStop(1, 'rgba(120,20,0,0.6)');
		c.fillStyle = glow; c.fillRect(gx, gy, gw, gh);
		c.fillStyle = '#120a08';
		for(let i = 0; i <= 4; i++) c.fillRect(gx + i * (gw / 4) - 2, gy, 4, gh);
		c.strokeStyle = '#0a0606'; c.lineWidth = 2; c.strokeRect(gx, gy, gw, gh);
		// flames from the chimney grow with the charge
		c.globalCompositeOperation = 'lighter';
		const fh = 14 + heat * 46 + (hot ? 18 : 0);
		for(let i = 0; i < 5; i++){
			const ox = (i - 2) * 4 + Math.sin(t * 0.4 + i * 1.7) * 3, hh = fh * (0.6 + 0.4 * Math.sin(t * 0.5 + i * 2.1) ** 2);
			const fg = c.createLinearGradient(0, y, 0, y - hh);
			fg.addColorStop(0, 'rgba(255,230,140,0.9)'); fg.addColorStop(0.5, 'rgba(255,110,20,0.6)'); fg.addColorStop(1, 'rgba(180,20,0,0)');
			c.fillStyle = fg; c.beginPath(); c.moveTo(x + w / 2 + ox - 7, y + 2); c.quadraticCurveTo(x + w / 2 + ox, y - hh * 1.2, x + w / 2 + ox + 7, y + 2); c.fill();
		}
		c.globalCompositeOperation = 'source-over';
		if(f.flash > 0){ c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x + 4, y, w - 8, h); f.flash--; }
		c.restore();
		// the charge gauge: a ring that fills toward the next elemental
		if(k >= 1){
			const rx = x + w / 2, ry = y - 26 - fh * 0.3;
			c.save(); c.lineWidth = 4;
			c.strokeStyle = 'rgba(20,10,6,0.7)'; c.beginPath(); c.arc(rx, ry, 11, 0, Math.PI * 2); c.stroke();
			c.strokeStyle = heat > 0.8 ? (t % 8 < 4 ? '#ffffff' : '#ffd166') : '#ff8a2a';
			c.beginPath(); c.arc(rx, ry, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * heat); c.stroke();
			c.fillStyle = '#ffcf80'; c.font = 'bold 10px Arial'; c.textAlign = 'center'; c.fillText('🔥', rx, ry + 4);
			c.restore();
		}
	}
	function wardenPhase(en, S){
		if(S.tier >= 3 && S.phase === 1 && en.hp < en.maxHp * 0.55){
			S.phase = 2; en.bossPhase = 2; S.used.meltdown = -99999;
			banner(en, 'UNSHELLED — the Warden sheds its plates');
			if(EFXok()){ EFX.burst(ecx(en), ecy(en), 'magma', 3); for(let i = 0; i < 8; i++) EFX.debris('magma', ecx(en), ecy(en), 4, { speed: 9, floor: en.y + en.h }); }
			shake(16, 26);
		}
		// Tyrant phase 2: a scorching aura you can see (and step out of)
		if(S.phase >= 2 && S.age % 20 === 0 && playerInCirc(ecx(en), ecy(en), 120)) hurt(7, ['burn']);
		if(S.stoke > 0) S.stoke--;
		// broken furnaces burst: a backdraft scorches the Warden when he stands close
		for(const f of S.furn){
			if(!f || f._boomed || !(f.dead || f.hp <= 0)) continue;
			f._boomed = true;
			const x = f.x + f.w / 2, y = f.y + f.h / 2;
			if(EFXok()){ EFX.burst(x, y, 'magma', 2.2); EFX.debris('magma', x, y, 12, { speed: 9, floor: f.y + f.h }); EFX.ring(x, y, 8, 160, 'magma', 22, { width: 6 }); }
			shake(6, 10);
			if(Math.abs(ecx(en) - x) < 280){ en.hp -= en.maxHp * 0.05; S.hitFlash = 6; say(ecx(en), en.y - 30, 'BACKDRAFT!', '#ffcf80'); stagger(en, S, 50, 1.3); }
		}
		S.furn = S.furn.filter(f => f && !f._boomed);
		// furnaces vent geysers around themselves: the arena itself fights you
		if(S.age % 240 === 120) for(const f of S.furn){ if(f.dead) continue; const x = f.x + f.w / 2 + (rnd() < 0.5 ? -1 : 1) * (70 + rnd() * 70); if(x > S.arena.l && x < S.arena.r) pillar(S, x, floorAt(x, f.y), 56, 150, 40, 18, ['burn'], 'magma', 26); }
	}

	/* ================================================================== STORM RAPTOR (flier) */
	const RAPTOR = [
		// it becomes the bolt: zig-zag lightning dashes through you, each line shown for a blink. A parry grounds it.
		{ name: 'boltDash', blade: true, row: ROWS.special, dur: 30, want: (d) => 4, rec: 26, run: (en, S, a) => {
			const n = 2 + Math.min(3, S.tier) + (S.phase > 1 ? 1 : 0), tele = Math.max(12, 20 - S.tier * 2);
			if(a.t === 1){ a.d.k = 0; a.d.at = 2; }
			if(a.t === a.d.at && a.d.k < n){
				const x0 = ecx(en), y0 = ecy(en), ang = Math.atan2(pcy() - y0, pcx() - x0), over = 260;
				let x1 = pcx() + Math.cos(ang) * over, y1 = pcy() + Math.sin(ang) * over;
				x1 = clamp(x1, S.arena.l + 40, S.arena.r - 40); y1 = clamp(y1, S.arena.top + 40, floorAt(x1, player.y) - 40);
				a.d.L = { x0, y0, x1, y1, go: a.t + tele, hit: false };
				teleLine(S, x0, y0, x1, y1, 30, tele, 'lightning');
				if(EFXok()) EFX.charge(x0, y0, 'lightning', 50, 6, tele);
				a.d.at = a.t + tele + 8; a.d.k++;
				setAnim(S, ROWS.special, tele + 8, false);
			}
			const L = a.d.L;
			if(L && a.t === L.go){
				// a rod in the path takes the bolt: it stops there
				const R = rodOnLine(L.x0, L.y0, L.x1, L.y1);
				if(R){ L.x1 = R.x; L.y1 = R.y; rodStrike(R, 24, R.x, R.y - 1); }
				en.x = L.x1 - en.w / 2; en.y = L.y1 - en.h / 2; en.vx = 0; en.vy = 0; en.baseY = en.y;
				if(segDist(pcx(), pcy(), L.x0, L.y0, L.x1, L.y1) < 46 + player.w / 2){
					if(clashing(en)) clash(en, S);
					else { const r = hurt(26, ['stun'], Math.sign(L.x1 - L.x0) * 6, -4); if(r === 'parried'){ en.x = pcx() + (L.x0 < L.x1 ? 40 : -40) - en.w / 2; en.y = pcy() - en.h / 2; } }
				}
				const Lx = { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1 };
				fx(S, { k: 'streak', L: Lx, life: 34, tick: (f) => { if(f.t > 4 && f.t % 10 === 0 && segDist(pcx(), pcy(), f.L.x0, f.L.y0, f.L.x1, f.L.y1) < 30) hurt(7, ['stun']); return f.t >= 34; },
					draw: (f, E) => { const k = 1 - f.t / 34; E.lightning(f.L.x0, f.L.y0, f.L.x1, f.L.y1, 'lightning', { width: 2 + 7 * k, alpha: k, seed: f.L.x0 | 0 }); E.glow(f.L.x1, f.L.y1, 50 * k, '#cfe6ff', 0.6 * k); } });
				if(EFXok()){ EFX.flash(L.x1, L.y1, 90, 'lightning', 6); EFX.sparks('lightning', L.x1, L.y1, 10, { speed: 7 }); }
				S.flash = Math.max(S.flash, 0.25); shake(4, 5);
			}
			if(!L || a.t !== L.go) { en.vx *= 0.8; en.vy = (en.vy || 0) * 0.8; }
			return a.d.k >= n && a.t >= a.d.at;
		} },
		// BLACKOUT: the sky goes black; only its eyes show. Strikes fall from the dark — each lit by the flash before it.
		{ name: 'blackout', row: ROWS.cast, dur: 40, every: 900, want: (d, hd, en, S) => S.age > 300 ? 2.6 : 0, rec: 30, run: (en, S, a) => {
			hover(en, S);
			const n = 4 + Math.min(3, S.tier) + (S.phase > 1 ? 1 : 0), gap = Math.max(30, 44 - S.tier * 4), start = 50;
			if(a.t === 1){ banner(en, 'BLACKOUT — your magic lights the dark'); S.darkT = start + n * gap + 30; S.darkMax = 0.93; if(EFXok()) EFX.charge(ecx(en), ecy(en), 'lightning', 120, 14, 30); }
			for(let k = 0; k < n; k++) if(a.t === start + k * gap){
				const many = S.tier >= 1 && k % 2 === 1;
				const xs = many ? [pcx() - 170, pcx(), pcx() + 170] : [pcx() + (player.vx || 0) * 14];
				for(const xx of xs){
					const x = clamp(xx, S.arena.l + 30, S.arena.r - 30), fy = floorAt(x, player.y), top = Math.max(S.arena.top, fy - 700);
					const f = strikeRect(S, x - 42, top, 84, fy - top, 30, 30, ['stun'], 'lightning', () => { S.flash = 1; if(EFXok()){ EFX.burst(x, fy - 10, 'lightning', 1.4); EFX.groundWave(x, fy, 110, 'lightning'); } shake(6, 8); });
					f.front = true;
					fx(S, { k: 'darkbolt', front: true, x, top, fy, life: 40, draw: (q, E) => { if(q.t < 30){ E.warnRect(q.x - 42, q.top, 84, q.fy - q.top, q.t / 30, 'lightning', { alpha: 0.6 }); } else E.lightning(q.x, q.top, q.x, q.fy, 'lightning', { width: 7, alpha: 1 - (q.t - 30) / 10 }); } });
				}
			}
			// the teles for the strikes are drawn above the darkness too
			for(const f of S.fx) if(f.k === 'tele' && f.el === 'lightning' && S.darkT > 0) f.front = true;
			return a.t >= start + n * gap + 20;
		} },
		// it climbs out of sight and falls on you as a bolt: the crash ripples out both ways, pillars of lightning around
		{ name: 'thunderCrash', blade: false, row: ROWS.attackB, dur: 60, want: (d) => 2.6, rec: 34, run: (en, S, a) => {
			if(a.t === 1){ a.d.x0 = en.x; a.d.y0 = en.y; teleCircle(S, pcx(), playerFloor(), 150, 34, 'lightning', () => a.t < 24 ? [pcx(), playerFloor()] : null); }
			if(a.t < 22){ en.y -= 9; en.baseY = en.y; }
			if(a.t === 24) a.d.tx = clamp(pcx(), S.arena.l + en.w / 2, S.arena.r - en.w / 2);
			if(a.t === 34){
				const fy = floorAt(a.d.tx, player.y), top = en.y;
				en.x = a.d.tx - en.w / 2; en.y = fy - en.h; en.vy = 0; en.baseY = en.y;
				if(playerInCirc(a.d.tx, fy - 20, 150)) hurt(38, ['stun'], 8, -9);
				quakeWaves(S, a.d.tx, fy, 22, 520 + S.tier * 120, 9, 50, 'lightning');
				for(const sd of [-1, 1]) for(let k = 1; k <= 2 + Math.min(2, S.tier); k++){ const x = a.d.tx + sd * k * 150; if(x > S.arena.l && x < S.arena.r) strikeRect(S, x - 36, fy - 520, 72, 520, 10 + k * 8, 24, ['stun'], 'lightning', () => { if(EFXok()) EFX.lightning(x, fy - 520, x, fy, 'lightning', { width: 6 }); }); }
				if(EFXok()){ EFX.lightning(a.d.tx, top - 200, a.d.tx, fy, 'lightning', { width: 10 }); EFX.burst(a.d.tx, fy - 10, 'lightning', 2.4); EFX.groundWave(a.d.tx, fy, 220, 'lightning'); }
				S.flash = 0.8; shake(14, 18);
			}
			if(a.t > 40) hover(en, S);
			return a.t >= 62;
		} },
		// ball lightning: orbs that hunt you in sharp straight bursts; your energy draws them in (and they burst on it)
		{ name: 'ballLightning', row: ROWS.cast, dur: 44, every: 420, want: (d) => 2, rec: 26, run: (en, S, a) => {
			hover(en, S);
			const n = 3 + Math.min(2, S.tier) + (S.phase > 1 ? 1 : 0);
			if(a.t === 20){
				for(let i = 0; i < n; i++){
					const ang = (i / n) * Math.PI * 2;
					fx(S, { k: 'orb', x: ecx(en) + Math.cos(ang) * 60, y: ecy(en) + Math.sin(ang) * 60, vx: 0, vy: 0, life: 220 + i * 10, next: 18 + i * 6, dash: 0,
						tick: (f) => {
							if(f.t === f.next){
								const R = rod(f.x, f.y, 220), tx = R ? R.x : pcx(), ty = R ? R.y : pcy(), ang2 = Math.atan2(ty - f.y, tx - f.x);
								f.vx = Math.cos(ang2) * (15 + S.tier); f.vy = Math.sin(ang2) * (15 + S.tier); f.dash = 10; f.next = f.t + 34; f.R = R;
							}
							if(f.dash > 0){ f.dash--; f.x += f.vx; f.y += f.vy; } else { f.x += Math.sin(f.t * 0.2) * 0.8; f.y += Math.cos(f.t * 0.17) * 0.8; }
							if(f.R && f.R.b && Math.hypot(f.R.x - f.x, f.R.y - f.y) < f.R.r + 14){ rodStrike(f.R, 16, f.x, f.y); return true; }
							if(Math.hypot(pcx() - f.x, pcy() - f.y) < 30){
								const M = MM();
								if(M && M.parryWindow && M.parryWindow()){ M.tryParry && M.tryParry(); say(f.x, f.y - 20, 'POPPED', '#cfe6ff'); if(EFXok()) EFX.sparks('lightning', f.x, f.y, 10, { speed: 7 }); return true; }
								hurt(18, ['stun']); if(EFXok()) EFX.burst(f.x, f.y, 'lightning', 1); return true;
							}
							return f.t >= f.life;
						},
						draw: (f, E) => { const P = E.pal('lightning'); E.glow(f.x, f.y, 22, P.outer, 0.6); E.glow(f.x, f.y, 9, P.core, 1); if(f.dash > 0) E.lightning(f.x - f.vx * 3, f.y - f.vy * 3, f.x, f.y, 'lightning', { width: 3, branches: false }); else if(f.t % 6 < 3) E.lightning(f.x - 14, f.y + (f.t % 5 - 2) * 4, f.x + 14, f.y, 'lightning', { width: 1.5, branches: false }); } });
				}
				if(EFXok()) EFX.burst(ecx(en), ecy(en), 'lightning', 1.4);
			}
			return a.t >= 44;
		} },
		// late: a storm front rolls across the room — dim skies, rain of bolts sweeping toward you
		{ name: 'stormFront', late: true, row: ROWS.cast, dur: 50, every: 720, want: () => 1.8, rec: 30, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 1){
				banner(en, 'STORM FRONT');
				const A = local(S, 900), fromL = pcx() > (A.l + A.r) / 2;
				a.d.x = fromL ? A.l + 40 : A.r - 40; a.d.dir = fromL ? 1 : -1; a.d.end = fromL ? A.r : A.l;
				S.darkT = 200; S.darkMax = 0.55;
			}
			if(a.t > 30 && a.t % 12 === 0 && (a.d.end - a.d.x) * a.d.dir > 0){
				for(const off of [0, 60]){
					const x = a.d.x + a.d.dir * off, fy = floorAt(x, player.y), top = Math.max(S.arena.top, fy - 640);
					strikeRect(S, x - 30, top, 60, fy - top, 22, 22, ['stun'], 'lightning', () => { S.flash = Math.max(S.flash, 0.4); if(EFXok()) EFX.lightning(x, top, x, fy, 'lightning', { width: 6 }); });
				}
				a.d.x += a.d.dir * 120;
			}
			return a.t >= 30 + 12 * 16;
		} },
		{ name: 'talonRake', blade: true, row: ROWS.attackA, dur: 44, want: (d, hd) => hd < 600 ? 2 : 0.5, rec: 36, run: (en, S, a) => {
			if(a.t === 1){
				const side = pcx() > (S.arena.l + S.arena.r) / 2 ? -1 : 1;
				a.d.y = pcy(); a.d.from = clamp(pcx() + side * 380, S.arena.l + 40, S.arena.r - 40); a.d.to = clamp(pcx() - side * 380, S.arena.l + 40, S.arena.r - 40); a.d.dir = -side;
				teleRect(S, Math.min(a.d.from, a.d.to), a.d.y - 45, Math.abs(a.d.to - a.d.from), 90, 40, 'lightning');
			}
			if(a.t < 30) flyTo(en, S, a.d.from, a.d.y - 10, 12, 0.18);
			if(a.t === 30) en.facing = a.d.dir;
			if(a.t > 40 && a.t < 80){
				en.x += a.d.dir * 18 * S.T.spd; en.y = a.d.y - en.h / 2; en.baseY = en.y;
				if(!a.d.hit && playerIn(en.x, en.y, en.w, en.h)) a.d.hit = hurt(32, ['stun'], a.d.dir * 9, -5);
				if(EFXok() && a.t % 2 === 0) EFX.emit('lightning', ecx(en) - a.d.dir * 30, ecy(en), 2, { speed: 1 });
				if((a.d.dir > 0 && ecx(en) > a.d.to) || (a.d.dir < 0 && ecx(en) < a.d.to)) a.t = Math.max(a.t, 80);
				en.x = clamp(en.x, S.arena.l, S.arena.r - en.w);
			}
			if(a.t >= 80) flyTo(en, S, ecx(en), pcy() - 240, 5, 0.06);
			return a.t >= 96;
		} },
		{ name: 'staticOrbs', row: ROWS.cast, dur: 50, every: 300, want: () => 1.2, rec: 26, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 24){
				const n = S.tier >= 2 ? 3 : 2;
				for(let i = 0; i < n; i++){
					const ox = ecx(en) + (i - (n - 1) / 2) * 60, oy = ecy(en) + 30;
					fx(S, { k: 'orb', x: ox, y: oy, life: 240, zap: 0, cool: 40 + i * 20,
						tick: (f) => {
							const dx = pcx() - f.x, dy = pcy() - f.y, d = Math.hypot(dx, dy) || 1;
							f.x += dx / d * 1.3; f.y += dy / d * 1.3;
							if(f.zap > 0){ if(--f.zap === 0){ if(Math.hypot(pcx() - f.x, pcy() - f.y) < 150) hurt(18, ['stun']); f.flash = 8; f.cool = 60; } }
							else if(--f.cool <= 0 && d < 150){ f.zap = 20; }
							if(f.flash > 0) f.flash--;
							return f.t > f.life;
						},
						draw: (f, E) => {
							E.glow(f.x, f.y, 26, E.pal('lightning').outer, 0.6); E.glow(f.x, f.y, 11, '#ffffff', 0.9);
							if(f.zap > 0) E.warnCircle(f.x, f.y, 150, 1 - f.zap / 20, 'lightning', { flat: 1 });
							if(f.flash > 0) E.lightning(f.x, f.y, pcx(), pcy(), 'lightning', { width: 3 });
						} });
				}
			}
			return a.t >= 44;
		} },
		{ name: 'galeBlast', row: ROWS.special, dur: 48, want: (d) => d < 340 ? 1.6 : 0, rec: 20, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 1){ face(en); teleRect(S, en.facing > 0 ? ecx(en) : ecx(en) - 420, ecy(en) - 140, 420, 280, 22, 'wind'); }
			if(a.t > 22 && a.t < 46){
				const x = en.facing > 0 ? ecx(en) : ecx(en) - 420;
				if(playerIn(x, ecy(en) - 140, 420, 280)){ if(typeof magicLaunchPlayer === 'function' && a.t % 6 === 0) magicLaunchPlayer(en.facing * 9, -3); if(a.t === 24) hurt(10, []); }
				if(EFXok() && a.t % 3 === 0) EFX.emit('wind', ecx(en) + en.facing * 40, ecy(en) + (rnd() - 0.5) * 100, 3, { speed: 7, dir: en.facing > 0 ? 0 : Math.PI, spread: 0.2 });
			}
			return a.t >= 48;
		} },
		// a cyclone starts on the far side and sweeps the floor through you, dragging you toward it
		{ name: 'cyclone', row: ROWS.special, dur: 48, every: 380, want: () => 1.6, rec: 26, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 20){
				const A = local(S, 700), fromL = pcx() > (A.l + A.r) / 2;
				const x0 = fromL ? A.l + 40 : A.r - 40, dir = fromL ? 1 : -1, fy = playerFloor(), spd = 4.2 + S.tier * 0.5;
				fx(S, { k: 'cyclone', x: x0, dir, fy, spd, life: Math.ceil((A.r - A.l) / spd),
					tick: (f) => {
						f.x += f.dir * f.spd; f.fy = floorAt(f.x, player.y);
						const dx = f.x - pcx(), d = Math.abs(dx);
						if(d < 260 && Math.abs(pcy() - (f.fy - 120)) < 200) player.x += Math.sign(dx) * 2.2 * (1 - d / 260);
						if(d < 46 && player.y + player.h > f.fy - 260 && f.t % 14 === 0) hurt(12, ['stun'], 0, -9);
						return f.t >= f.life || f.x < S.arena.l || f.x > S.arena.r;
					},
					draw: (f, E) => {
						for(let k = 0; k < 7; k++){ const h = k / 6, sw = Math.sin(f.t * 0.3 + k) * 10 * h; E.glow(f.x + sw, f.fy - h * 250, 18 + h * 60, E.pal('wind').mid, 0.35); }
						E.glow(f.x, f.fy - 6, 40, '#cfe8ff', 0.4);
					} });
				if(EFXok()) EFX.burst(x0, fy - 60, 'wind', 1.4);
			}
			return a.t >= 40;
		} },
		// late: lightning strikes where you stand, then ripples outward lane by lane
		{ name: 'thunderRipple', late: true, row: ROWS.cast, dur: 60, every: 420, want: () => 1.7, rec: 30, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 10){ a.d.cx = pcx(); a.d.fy = playerFloor(); }
			const rings = 4 + Math.min(1, S.tier);
			for(let k = 0; k < rings; k++) if(a.t === 10 + k * 16){
				for(const sd of (k ? [-1, 1] : [0])){
					const x = clamp(a.d.cx + sd * k * 130, S.arena.l + 30, S.arena.r - 30), fy = a.d.fy, top = Math.max(S.arena.top, fy - 600);
					strikeRect(S, x - 45, top, 90, fy - top, 34, 26, ['stun'], 'lightning', () => { if(EFXok()) EFX.burst(x, fy - 10, 'lightning', 1); });
					fx(S, { k: 'boltfx', x, top, fy, at: 34, life: 46, draw: (f, E) => { if(f.t >= f.at && f.t < f.at + 10) E.lightning(f.x, f.top, f.x, f.fy, 'lightning', { width: 6 }); } });
				}
			}
			return a.t >= 10 + rings * 16 + 40;
		} },
		// ---- late (Elder and up from the start; the base tier once enraged)
		{ name: 'stormCell', late: true, row: ROWS.cast, dur: 56, every: 480, want: () => 1.6, rec: 30, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 20){
				const n = S.tier >= 3 ? 4 : 3;
				for(let i = 0; i < n; i++){
					fx(S, { k: 'cloud', x: pcx() + (i - (n - 1) / 2) * 200, y: Math.max(S.arena.top + 40, pcy() - 520), life: 200, strikes: 0, off: i * 22,
						tick: (f) => {
							f.x += clamp(pcx() + 0 - f.x, -1.2, 1.2) * 0.6;
							const ph = (f.t - f.off) % 60;
							if(f.t > f.off && ph === 1){ f.tx = f.x; f.fy = floorAt(f.tx, player.y); }
							if(f.t > f.off && ph === 40 && f.tx != null){
								if(playerIn(f.tx - 30, f.y, 60, f.fy - f.y)) hurt(30, ['stun']);
								f.bolt = 10; f.strikes++;
								if(EFXok()) EFX.burst(f.tx, f.fy - 10, 'lightning', 1.2);
							}
							if(f.bolt > 0) f.bolt--;
							return f.t > f.life || f.strikes >= 3;
						},
						draw: (f, E) => {
							for(let k = 0; k < 4; k++) E.glow(f.x - 50 + k * 34, f.y + Math.sin(f.t * 0.05 + k) * 6, 46, '#3a4256', 0.5);
							E.glow(f.x, f.y + 10, 70, E.pal('lightning').outer, 0.2);
							const ph = (f.t - f.off) % 60;
							if(f.t > f.off && ph > 1 && ph < 40 && f.tx != null) E.warnRect(f.tx - 30, f.y, 60, f.fy - f.y, ph / 40, 'lightning');
							if(f.bolt > 0) E.lightning(f.tx, f.y, f.tx, f.fy, 'lightning', { width: 6 });
						} });
				}
			}
			return a.t >= 50;
		} },
		{ name: 'chainLightning', late: true, row: ROWS.cast, dur: 60, every: 600, want: () => 1.3, rec: 34, run: (en, S, a) => {
			hover(en, S);
			if(a.t === 16){
				const fy = playerFloor(), xs = [pcx() - 260, pcx() + 30, pcx() + 300].map(x => clamp(x, S.arena.l + 30, S.arena.r - 30));
				fx(S, { k: 'rods', xs, fy, life: 150,
					tick: (f) => {
						if(f.t > 50 && f.t < 130 && f.t % 6 === 0){
							for(let i = 0; i < f.xs.length - 1; i++){
								const x0 = f.xs[i], x1 = f.xs[i + 1], y = f.fy - 40;
								if(pcx() > Math.min(x0, x1) && pcx() < Math.max(x0, x1) && Math.abs(pcy() - y) < 42) hurt(12, ['stun']);
							}
						}
						return f.t > f.life;
					},
					draw: (f, E) => {
						for(const x of f.xs){ E.spike(x, f.fy, 70, 12, 'metal', {}); E.glow(x, f.fy - 70, 14, E.pal('lightning').mid, 0.8); }
						for(let i = 0; i < f.xs.length - 1; i++){
							if(f.t < 50) E.warnLine(f.xs[i], f.fy - 40, f.xs[i + 1], f.fy - 40, 40, f.t / 50, 'lightning');
							else if(f.t < 130) E.lightning(f.xs[i], f.fy - 70, f.xs[i + 1], f.fy - 70 + 30 * Math.sin(f.t * 0.3), 'lightning', { width: 4, seed: f.t * 7 + i });
						}
					} });
			}
			return a.t >= 50;
		} },
		// ---- Tyrant
		{ name: 'eyeOfTheStorm', tier: 3, phase: 2, row: ROWS.special, dur: 40, every: 1500, want: () => 6, rec: 60, run: (en, S, a) => {
			if(a.t === 1) a.d.A = local(S, 900);
			const A = a.d.A || local(S, 900), mid = (A.l + A.r) / 2;
			flyTo(en, S, mid, Math.max(S.arena.top + 60, pcy() - 330), 6, 0.08);
			if(a.t === 1){ banner(en, 'EYE OF THE STORM — find the gaps'); S.armor = 0.5; }
			const lanes = Math.max(4, Math.floor((A.r - A.l) / 170));
			for(let k = 0; k < 5; k++) if(a.t === 30 + k * 50){
				const odd = k % 2, fy = playerFloor();
				for(let i = 0; i < lanes; i++){
					if((i % 2) !== odd) continue;
					const x = A.l + (i + 0.5) * (A.r - A.l) / lanes;
					const top = Math.max(S.arena.top, fy - 700);
					strikeRect(S, x - 60, top, 120, fy - top, 38, 26, ['stun'], 'lightning', (f) => { if(EFXok()){ EFX.burst(f.x + 60, fy - 10, 'lightning', 1.1); } }, 0, 0);
					fx(S, { k: 'boltfx', x, top, fy, at: 38, life: 50, draw: (f, E) => { if(f.t >= f.at && f.t < f.at + 10) E.lightning(f.x, f.top, f.x, f.fy, 'lightning', { width: 7 }); } });
				}
			}
			if(a.t === 280) S.armor = 0;
			return a.t >= 280;
		} },
	];

	function segDist(px, py, x0, y0, x1, y1){ const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1); return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t)); }
	function rodOnLine(x0, y0, x1, y1){
		let best = null, bt = 2;
		for(const e of energy()){
			if(e.b.amount <= 0 || e.kind === 'gravity') continue;
			if(segDist(e.x, e.y, x0, y0, x1, y1) > e.r + 30) continue;
			const t = ((e.x - x0) * (x1 - x0) + (e.y - y0) * (y1 - y0)) / (((x1 - x0) ** 2 + (y1 - y0) ** 2) || 1);
			if(t > 0.05 && t < bt){ bt = t; best = e; }
		}
		return best;
	}
	// a lightning blink: it is simply somewhere else, a bolt between the two places
	function blinkTo(en, S, x, y){
		x = clamp(x, S.arena.l + en.w, S.arena.r - en.w); y = Math.max(S.arena.top + 20, Math.min(y, floorAt(x, player.y) - en.h - 40));
		const ox = ecx(en), oy = ecy(en);
		en.x = x - en.w / 2; en.y = y - en.h / 2; en.vx = 0; en.vy = 0; en.baseY = en.y;
		fx(S, { k: 'blink', life: 14, draw: (f, E) => { const k = 1 - f.t / 14; E.lightning(ox, oy, x, y, 'lightning', { width: 2 + 4 * k, alpha: k, seed: ox | 0 }); } });
		if(EFXok()){ EFX.sparks('lightning', ox, oy, 6, { speed: 5 }); EFX.flash(x, y, 50, 'lightning', 5); }
	}
	function hover(en, S){
		// keep a menacing height above the player, drifting side to side
		S.hover += 0.035;
		const side = Math.sin(S.hover) * 220;
		flyTo(en, S, pcx() + side - en.facing * 120, pcy() - 240 + Math.sin(S.hover * 2.3) * 40, 10 * S.T.spd, 0.09);
		face(en);
		// it never drifts far: it blinks as a bolt to a new perch
		if(!S.atk && --S.blink <= 0){
			S.blink = Math.round((70 + rnd() * 60) / S.T.spd);
			if(dist(en) > 380 || rnd() < 0.6) blinkTo(en, S, pcx() + (rnd() < 0.5 ? -1 : 1) * (200 + rnd() * 140), pcy() - 200 - rnd() * 80);
		}
	}
	function raptorPhase(en, S){
		if(S.tier >= 3 && S.phase === 1 && en.hp < en.maxHp * 0.55){
			S.phase = 2; en.bossPhase = 2; S.used.eyeOfTheStorm = -99999;
			banner(en, 'THE STORM SPLITS — afterimages join the hunt');
			shake(14, 22);
		}
		// Tyrant phase 2: storm afterimages copy its dives (each one marked first)
		if(S.phase >= 2 && S.age % 300 === 150){
			const x = clamp(pcx() + (rnd() < 0.5 ? -1 : 1) * 160, S.arena.l + 40, S.arena.r - 40), fy = playerFloor();
			strikeCircle(S, x, fy - 10, 100, 54, 26, ['stun'], 'lightning', (f) => { if(EFXok()){ EFX.burst(f.x, fy - 10, 'lightning', 1.6); EFX.lightning(f.x, S.arena.top, f.x, fy, 'lightning', { width: 6 }); } shake(5, 8); });
			fx(S, { k: 'after', x: ecx(en), y: ecy(en), tx: x, ty: fy - 40, life: 54, draw: (f, E) => { const u = Math.max(0, (f.t - 30) / 24); E.ghost(lerp(f.x, f.tx, u), lerp(f.y, f.ty, u * u), 90, 70, 'lightning', 0.8); } });
		}
	}

	/* ================================================================== ELDER TREANT */
	const TREANT = [
		// two-hit combo: an overhead smash (with jumpable shockwaves), then a low sweeping backhand you have to jump
		{ name: 'ancientSmash', row: ROWS.attackA, dur: 52, want: (d) => d < 260 ? 4 : 0, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){
				face(en); const dir = a.d.dir = en.facing, x = dir > 0 ? en.x + en.w * 0.4 : en.x + en.w * 0.6 - 240;
				strikeRect(S, x, en.y - 30, 240, en.h + 30, 26, 40, ['stun'], 'earth', () => { const fy = en.y + en.h, sx = ecx(en) + dir * 140; if(EFXok()){ EFX.burst(sx, fy - 10, 'earth', 1.8); EFX.debris('earth', sx, fy - 6, 10, { speed: 7, floor: fy }); } quakeWaves(S, sx, fy, 20, 240 + S.tier * 80, 6, 40, 'nature'); }, 8, -6);
			}
			if(a.t === 40){
				face(en); const dir = a.d.dir = en.facing, fy = en.y + en.h, w = 360 + S.tier * 40, x = dir > 0 ? ecx(en) - 40 : ecx(en) + 40 - w;
				setAnim(S, ROWS.attackB, 40, false);
				strikeRect(S, x, fy - 56, w, 56, 20, 32, ['knockback'], 'nature', () => { if(EFXok()){ EFX.slash(ecx(en) + dir * 120, fy - 30, dir > 0 ? 0.1 : Math.PI - 0.1, 200, 1.4, 'nature', { width: 22 }); EFX.debris('earth', ecx(en) + dir * 180, fy - 6, 8, { speed: 6, floor: fy }); } shake(6, 10); }, 12, -5);
			}
			return a.t >= 70;
		} },
		// a root burrows after you under the floor, bursting up as it goes, then erupts three times where it ends
		{ name: 'rootNetwork', row: ROWS.attackB, dur: 60, every: 260, want: () => 2.6, rec: 26, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ face(en); if(EFXok()) EFX.charge(ecx(en), en.y + en.h - 20, 'nature', 90, 10, 24); }
			if(a.t === 20){
				const life = 130 + S.tier * 20;
				fx(S, { k: 'burrow', x: ecx(en), fy: en.y + en.h, spd: 5.2 + S.tier * 0.8, life, every: Math.max(14, 22 - S.tier * 2),
					tick: (f) => {
						f.x = clamp(f.x + clamp(pcx() - f.x, -f.spd, f.spd), S.arena.l + 20, S.arena.r - 20);
						f.fy = floorAt(f.x, player.y - 10);
						if(f.t % f.every === 0 && f.t < f.life) pillar(S, f.x, f.fy, 50, 110 + S.tier * 14, 16, 26, ['stun'], 'nature', 24);
						if(EFXok() && f.t % 3 === 0) EFX.debris('earth', f.x, f.fy - 4, 1, { speed: 3, floor: f.fy });
						if(f.t === f.life) for(const o of [-80, 0, 80]){ const x = clamp(f.x + o, S.arena.l + 20, S.arena.r - 20); pillar(S, x, floorAt(x, player.y), 64, 170 + S.tier * 20, 26 + Math.abs(o) / 10, 34, ['stun'], 'nature', 32); }
						return f.t >= f.life;
					},
					draw: (f, E) => { E.glow(f.x, f.fy - 4, 28, E.pal('nature').mid, 0.6); E.glow(f.x, f.fy - 2, 10, E.pal('nature').core, 0.9); } });
			}
			return a.t >= 40;      // it keeps hunting you while the treant moves on
		} },
		// seed pods lobbed onto you: each takes root as a thorn bush (slows, stings), then bursts into a fan of thorns
		{ name: 'seedMortar', row: ROWS.cast, dur: 44, want: (d, hd) => hd > 180 ? 2.2 : 0.8, rec: 26, run: (en, S, a) => {
			walk(en, S, 0);
			const n = 3 + Math.min(2, S.tier) + (S.phase > 1 ? 1 : 0);
			if(a.t === 1){ face(en); if(EFXok()) EFX.charge(ecx(en), en.y + 20, 'nature', 80, 10, 22); }
			if(a.t === 20){
				for(let i = 0; i < n; i++){
					const tx = clamp(pcx() + (i - (n - 1) / 2) * 150 + (rnd() - 0.5) * 40, S.arena.l + 40, S.arena.r - 40), fy = floorAt(tx, player.y), T = 40 + i * 4;
					fx(S, { k: 'seed', sx: ecx(en), sy: en.y + 10, tx, fy, T, life: T + 92, landed: false,
						tick: (f) => {
							if(f.t === f.T){
								f.landed = true;
								if(playerInCirc(f.tx, f.fy - 20, 60)) hurt(20, ['stun']);
								if(EFXok()) EFX.burst(f.tx, f.fy - 10, 'nature', 1);
								zone(S, f.tx - 55, f.fy - 40, 110, 40, 150, 6, 20, ['slow'], 'nature', 30);
							}
							if(f.t === f.T + 90){
								for(let k = 0; k < 6; k++){ const ang = -Math.PI * (0.12 + k * 0.152); thorn(S, f.tx, f.fy - 30, Math.cos(ang) * 7.5, Math.sin(ang) * 7.5, 18); }
								if(EFXok()) EFX.burst(f.tx, f.fy - 30, 'nature', 1.4);
							}
							return f.t >= f.T + 92;
						},
						draw: (f, E) => {
							if(!f.landed){ const u = f.t / f.T, x = lerp(f.sx, f.tx, u), y = lerp(f.sy, f.fy - 16, u) - Math.sin(u * Math.PI) * 260; E.warnCircle(f.tx, f.fy - 6, 60, u, 'nature', { flat: 0.4 }); E.glow(x, y, 20, E.pal('nature').outer, 0.7); E.glow(x, y, 9, '#e8ffc0', 1); }
							else { const k = (f.t - f.T) / 90; E.spike(f.tx, f.fy, 34 + 26 * k, 40, 'nature', {}); if(k > 0.6) E.warnCircle(f.tx, f.fy - 30, 150, (k - 0.6) / 0.4, 'nature', { flat: 1, alpha: 0.5 }); }
						} });
				}
			}
			return a.t >= 44;
		} },
		// vines lash down from the canopy around you; get caught and you are reeled in and smashed
		{ name: 'graspingVines', row: ROWS.cast, dur: 70, every: 300, want: (d) => d > 160 ? 1.8 : 0.6, rec: 34, run: (en, S, a) => {
			if(a.t === 1){
				face(en);
				a.d.fy = playerFloor(); a.d.top = Math.max(S.arena.top, pcy() - 520);
				a.d.cols = [-150, 0, 150].map(o => clamp(pcx() + o, S.arena.l + 40, S.arena.r - 40));
				for(const x of a.d.cols) teleRect(S, x - 36, a.d.top, 72, a.d.fy - a.d.top, 40, 'nature');
				fx(S, { k: 'vines', cols: a.d.cols, top: a.d.top, fy: a.d.fy, life: 60, draw: (f, E) => {
					const drop = f.t < 40 ? 0.22 * f.t / 40 : Math.min(1, 0.22 + (f.t - 40) / 6);
					for(const x of f.cols){ const y1 = lerp(f.top, f.fy, drop); E.crack([x, f.top, x + 8 * Math.sin(f.t * 0.2 + x), (f.top + y1) / 2, x, y1], 'nature', { width: 7 }); }
				} });
			}
			walk(en, S, 0);
			if(a.t === 46){
				for(const x of a.d.cols) if(playerIn(x - 36, a.d.top, 72, a.d.fy - a.d.top)){ a.d.grab = true; break; }
				if(a.d.grab){ hurt(16, ['stun']); say(pcx(), player.y - 30, 'GRABBED', '#9dff6a'); a.d.px = player.x; }
				if(EFXok()) for(const x of a.d.cols) EFX.burst(x, a.d.fy - 20, 'nature', 0.9);
				shake(4, 6);
			}
			if(a.d.grab && a.t > 46 && a.t <= 66){
				// reeled in to the treant's fist
				const tx = ecx(en) + en.facing * (en.w * 0.5 + 40) - player.w / 2, u = (a.t - 46) / 20;
				player.x = lerp(a.d.px, tx, u * u); player.vy = Math.min(player.vy || 0, 0);
				player.stunTimer = Math.max(player.stunTimer || 0, 4);
			}
			if(a.d.grab && a.t === 66){
				setAnim(S, ROWS.attackA, 30, false);
				strikeRect(S, en.facing > 0 ? ecx(en) : ecx(en) - 220, en.y - 20, 220, en.h + 20, 8, 38, ['stun'], 'earth', () => { if(EFXok()) EFX.burst(ecx(en) + en.facing * 110, ecy(en), 'earth', 2); shake(10, 14); }, 12, -9);
			}
			return a.t >= (a.d.grab ? 86 : 60);
		} },
		// tears itself out of the ground, crashes down on you, and the roots ripple outward from the landing
		{ name: 'uprootLeap', row: ROWS.special, dur: 64, want: (d, hd) => hd > 280 ? 2.2 : 0.5, rec: 38, run: (en, S, a) => {
			if(a.t === 1){
				face(en); a.d.x0 = en.x; a.d.y0 = en.y; a.d.lock = 24; a.d.land = 54;
				teleCircle(S, pcx(), playerFloor(), 150, 54, 'nature', () => a.t < a.d.lock ? [pcx(), playerFloor()] : null);
				if(EFXok()) EFX.debris('earth', ecx(en), en.y + en.h - 6, 12, { speed: 6, floor: en.y + en.h });
			}
			if(a.t === a.d.lock) a.d.tx = clamp(pcx(), S.arena.l + en.w / 2, S.arena.r - en.w / 2);
			if(a.t > a.d.lock && a.t < a.d.land){
				const u = (a.t - a.d.lock) / (a.d.land - a.d.lock), fy = floorAt(a.d.tx, en.y);
				en.x = lerp(a.d.x0, a.d.tx - en.w / 2, u); en.y = lerp(a.d.y0, fy - en.h, u) - Math.sin(u * Math.PI) * 300; en.vy = 0;
			} else if(a.t !== a.d.land) walk(en, S, 0);
			if(a.t === a.d.land){
				const fy = floorAt(ecx(en), en.y); en.y = fy - en.h;
				if(playerInCirc(ecx(en), fy - 10, 150)) hurt(42, ['stun'], 9, -8);
				if(EFXok()){ EFX.burst(ecx(en), fy - 10, 'earth', 2.4); EFX.groundWave(ecx(en), fy, 180, 'nature'); EFX.debris('earth', ecx(en), fy - 6, 14, { speed: 9, floor: fy }); }
				shake(12, 18);
				const rings = 3 + Math.min(2, S.tier);
				for(let k = 1; k <= rings; k++) for(const sd of [-1, 1]){ const x = ecx(en) + sd * k * 95; if(x > S.arena.l && x < S.arena.r) pillar(S, x, floorAt(x, en.y), 48, 90 + k * 18, 8 + k * 8, 26, ['stun'], 'nature', 24); }
			}
			return a.t >= a.d.land + 24;
		} },
		{ name: 'barkBarrage', row: ROWS.cast, dur: 40, want: (d, hd) => hd > 200 ? 1.4 : 0.3, rec: 26, run: (en, S, a) => {
			walk(en, S, 0);
			const volleys = S.phase > 1 || S.tier >= 2 ? 2 : 1, n = 4 + S.tier;
			for(let v = 0; v < volleys; v++) if(a.t === 22 + v * 22){
				face(en);
				for(let i = 0; i < n; i++){
					const tx = pcx() + (i - (n - 1) / 2) * 90 + (v ? 45 : 0), dx = tx - ecx(en), t = 50;
					thorn(S, ecx(en), en.y + 20, dx / t, -9 - rnd() * 2, 18, 0.36);
				}
				if(EFXok()) EFX.burst(ecx(en), en.y + 20, 'earth', 1);
			}
			return a.t >= 22 + volleys * 22;
		} },
		{ name: 'stompCharge', row: ROWS.special, dur: 40, want: (d, hd) => hd > 300 ? 1.4 : 0.2, rec: 40, run: (en, S, a) => {
			if(a.t === 1){ face(en); a.d.dir = en.facing; a.d.x1 = clamp(ecx(en) + a.d.dir * 560, S.arena.l + en.w, S.arena.r - en.w); teleLine(S, ecx(en), en.y + en.h - 30, a.d.x1, en.y + en.h - 30, en.h * 0.8, 30, 'nature'); setAnim(S, ROWS.special, 40, true); }
			if(a.t > 30 && !a.d.done){
				walk(en, S, a.d.dir * 11 * S.T.spd);
				if(!a.d.hit && playerIn(en.x - 10, en.y, en.w + 20, en.h)) a.d.hit = hurt(36, ['stun'], a.d.dir * 10, -7);
				if(a.t % 12 === 0){ const fy = en.y + en.h; if(EFXok()) EFX.groundWave(ecx(en), fy, 90, 'earth'); shake(3, 5); wave(S, ecx(en), fy, -a.d.dir, 5, 32, 220, 14, ['stun'], 'nature'); }
				if((a.d.dir > 0 && ecx(en) >= a.d.x1) || (a.d.dir < 0 && ecx(en) <= a.d.x1) || a.t > 140) a.d.done = a.t;
			} else walk(en, S, 0);
			return a.d.done && a.t > a.d.done + 16;
		} },
		{ name: 'entanglingRoots', row: ROWS.attackB, dur: 60, every: 420, want: () => 1.2, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 16){
				const x = pcx(), fy = playerFloor(), r = 130;
				fx(S, { k: 'cage', x, fy, r, close: 50, life: 110, caught: false,
					tick: (f) => {
						if(f.t === f.close){
							const inside = Math.abs(pcx() - f.x) < f.r && Math.abs(player.y + player.h - f.fy) < 80;
							if(inside){ hurt(20, ['stun']); player.stunTimer = Math.max(player.stunTimer || 0, 40); f.caught = true; say(pcx(), player.y - 30, 'ROOTED', '#9dff6a'); }
							if(EFXok()) EFX.burst(f.x, f.fy - 20, 'nature', 1.4);
						}
						return f.t > f.life;
					},
					draw: (f, E) => {
						if(f.t < f.close) E.warnCircle(f.x, f.fy - 6, f.r, f.t / f.close, 'nature', { flat: 0.35 });
						const u = f.t < f.close ? f.t / f.close : 1, fade = Math.min(1, (f.life - f.t) / 20);
						for(let i = 0; i < 9; i++){ const xx = f.x - f.r + i * (f.r * 2 / 8); E.spike(xx, f.fy, (40 + 70 * u) * (i === 0 || i === 8 ? 1.3 : u), 16, 'nature', { alpha: fade, lean: (i - 4) * -0.06 * u }); }
					} });
				// a caught player eats a smash a beat later
				fx(S, { k: 'later', at: 52, tick: (f) => { if(f.t === f.at && player.stunTimer > 0){ const fy = playerFloor(); strikeCircle(S, pcx(), fy - 20, 90, 22, 34, ['stun'], 'earth', () => { if(EFXok()) EFX.burst(pcx(), fy - 10, 'earth', 1.8); shake(8, 12); }, 6, -8); } return f.t >= f.at; } });
			}
			return a.t >= 50;
		} },
		// heals while it channels; deal enough damage to break the bloom and stagger it
		{ name: 'lifebloom', row: ROWS.cast, dur: 180, every: 1100, when: (en) => en.hp < en.maxHp * 0.7, want: () => 2.5, rec: 20, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){
				banner(en, 'LIFEBLOOM — hit it hard to break the bloom');
				a.d.dealt = 0; a.d.need = en.maxHp * 0.05; a.d.prev = en.hp;
				fx(S, { k: 'bloom', life: 182, draw: (f, E) => {
					if(S.atk !== a){ f.life = -1; return; }
					const k = Math.min(1, a.d.dealt / a.d.need);
					E.glow(ecx(en), ecy(en), en.w * (0.9 + 0.1 * Math.sin(f.t * 0.2)), E.pal('nature').mid, 0.35);
					E.warnCircle(ecx(en), en.y + en.h - 4, en.w * 0.9, 1 - k, 'nature', { flat: 0.3 });
				} });
			}
			if(en.hp < a.d.prev) a.d.dealt += a.d.prev - en.hp;
			if(a.t % 10 === 0 && a.t < 170){
				en.hp = Math.min(en.maxHp, en.hp + en.maxHp * 0.004);
				if(EFXok()) EFX.emit('nature', ecx(en) + (rnd() - 0.5) * en.w, en.y + en.h * rnd(), 2, { speed: 1 });
			}
			a.d.prev = en.hp; S.lastHp = en.hp;
			if(a.d.dealt >= a.d.need){
				say(ecx(en), en.y - 40, 'BLOOM BROKEN', '#ffe680');
				if(EFXok()) EFX.burst(ecx(en), ecy(en), 'nature', 2.4);
				shake(8, 12);
				fx(S, { k: 'later', at: 1, tick: (f) => { if(f.t === f.at){ S.rec = 110; setAnim(S, ROWS.hurt, 60, false); } return true; } });      // a long punish window
				return true;
			}
			return a.t >= 180;
		} },
		// late: two thorn walls slam up either side of you and the ground inside keeps bursting
		{ name: 'thornWall', late: true, row: ROWS.cast, dur: 60, every: 540, want: (d) => d < 700 ? 1.8 : 0.4, rec: 30, run: (en, S, a) => {
			walk(en, S, 0);
			const bursts = 4 + S.tier;
			if(a.t === 1){
				banner(en, 'THORNWALL');
				a.d.fy = playerFloor();
				a.d.walls = [pcx() - 230, pcx() + 230].map(x => clamp(x, S.arena.l + 20, S.arena.r - 20));
				for(const x of a.d.walls) teleRect(S, x - 28, a.d.fy - 230, 56, 230, 26, 'nature');
			}
			if(a.t === 26){
				for(const x of a.d.walls){
					zone(S, x - 26, a.d.fy - 230, 52, 230, 190, 14, 12, ['knockback'], 'nature');
					fx(S, { k: 'wallfx', x, fy: a.d.fy, life: 190, draw: (f, E) => { const fade = Math.min(1, (f.life - f.t) / 20), g = Math.min(1, f.t / 8); for(let i = 0; i < 4; i++) E.spike(f.x + (i - 1.5) * 13, f.fy, (190 + (i * 23) % 40) * g, 22, 'nature', { alpha: fade, lean: (i - 1.5) * 0.05 }); } });
				}
				shake(6, 10);
			}
			for(let k = 0; k < bursts; k++) if(a.t === 40 + k * 22){
				const x = clamp(pcx() + (rnd() - 0.5) * 80, a.d.walls[0] + 40, a.d.walls[1] - 40);
				pillar(S, x, floorAt(x, player.y), 60, 140, 26, 28, ['stun'], 'nature', 26);
			}
			return a.t >= 40 + bursts * 22 + 10;
		} },
		{ name: 'sporeBloom', late: true, row: ROWS.cast, dur: 56, every: 480, want: () => 1.4, rec: 28, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 24){
				const n = S.tier >= 3 ? 5 : 4;
				for(let i = 0; i < n; i++){
					const x = clamp(pcx() + (i - (n - 1) / 2) * 170 + (rnd() - 0.5) * 50, S.arena.l + 40, S.arena.r - 40), fy = floorAt(x, player.y);
					fx(S, { k: 'shroom', x, fy, at: 60, life: 60, tick: (f) => { if(f.t === f.at){ zone(S, f.x - 70, f.fy - 90, 140, 90, 140, 7, 20, ['poison'], 'poison'); if(EFXok()) EFX.burst(f.x, f.fy - 30, 'spore', 1.4); } return f.t >= f.at; },
						draw: (f, E) => { const u = f.t / f.at; E.warnRect(f.x - 70, f.fy - 90, 140, 90, u, 'poison'); E.glow(f.x, f.fy - 14, 12 + 10 * u, E.pal('spore').mid, 0.8); } });
				}
			}
			return a.t >= 56;
		} },
		{ name: 'saplings', late: true, row: ROWS.cast, dur: 60, every: 900, want: (d, hd, en, S) => aliveMinions(S) < 2 ? 1.5 : 0, rec: 20, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 30){ for(const sd of [-1, 1]) summon(en, S, 'vineCrawler', ecx(en) + sd * 160); }
			return a.t >= 56;
		} },
		// ---- Tyrant
		{ name: 'worldTree', tier: 3, phase: 2, row: ROWS.cast, dur: 220, every: 1500, want: () => 6, rec: 60, run: (en, S, a) => {
			walk(en, S, 0);
			if(a.t === 1){ banner(en, 'THE WORLD TREE — jump the thorns'); S.armor = 0.5; }
			for(let k = 0; k < 4; k++) if(a.t === 30 + k * 44){ quakeWaves(S, ecx(en), en.y + en.h, 24, 1200, 6.5, 56, 'nature'); }
			if(a.t > 20 && a.t < 200 && a.t % 30 === 0){ const x = clamp(pcx() + (player.vx || 0) * 14, S.arena.l + 30, S.arena.r - 30); pillar(S, x, floorAt(x, player.y), 56, 150, 38, 28, ['stun'], 'nature', 30); }
			if(a.t % 30 === 0 && aliveMinions(S)) en.hp = Math.min(en.maxHp, en.hp + en.maxHp * 0.004);
			if(a.t === 220) S.armor = 0;
			return a.t >= 220;
		} },
	];
	function thorn(S, x, y, vx, vy, dmg, grav){
		if(typeof spawnEnemyProj !== 'function') return;
		const p = spawnEnemyProj(x, y, vx, vy, { color: '#6f8a34', color2: '#d8f0a0', power: Math.round(dmg * MB_DMG), width: 20, height: 12, shape: 'spike', gravity: grav == null ? 0.18 : grav, maxAge: 140, effects: ['slow'], noWallCollide: false, _noSplit: true });
		if(p) p._efxEl = 'nature';
	}
	function treantPhase(en, S){
		if(S.tier >= 3 && S.phase === 1 && en.hp < en.maxHp * 0.55){
			S.phase = 2; en.bossPhase = 2; S.used.worldTree = -99999;
			banner(en, 'BLIGHT — the canopy burns');
			shake(14, 24);
		}
		if(S.phase >= 2 && S.tier < 3 && !S._grove){ S._grove = 1; for(const sd of [-1, 1]) summon(en, S, 'vineCrawler', ecx(en) + sd * 180); }
		// Tyrant phase 2: burning leaves keep falling (each one marked)
		if(S.phase >= 2 && S.age % 40 === 0){
			const x = clamp(pcx() + (rnd() - 0.5) * 500, S.arena.l + 30, S.arena.r - 30);
			meteor(S, x, floorAt(x, player.y), 56, 44, 16, ['burn'], 'fire');
		}
	}

	const ENRAGE = {
		knight: 'ENRAGED — the Knight draws on the deep cold',
		warden: 'ENRAGED — the Warden\'s core overheats',
		raptor: 'ENRAGED — the storm answers its call',
		treant: 'ENRAGED — the grove awakens',
	};
	const MOVES = { knight: KNIGHT, warden: WARDEN, raptor: RAPTOR, treant: TREANT };
	const PHASES = { knight: knightPhase, warden: wardenPhase, raptor: raptorPhase, treant: treantPhase };
	// preferred distance and walk speed between attacks
	const STYLE = {
		knight: { range: 130, spd: 2.8, back: 0 },
		warden: { range: 380, spd: 1.6, back: 0.6 },
		raptor: { range: 0, spd: 10, back: 0 },
		treant: { range: 210, spd: 1.6, back: 0 },
	};

	/* ================================================================== the update hook */
	function dormant(en){
		if(en.isDormant || en._wardenDormant || en._jungleDormant || en._jungleHidden) return true;
		if((en.necroType || en.type) === 'frostboundKnight' && typeof frostboundKnightDormant === 'function' && frostboundKnightDormant(en)) return true;
		if((en.type === 'elderTreant') && typeof caveBossState !== 'undefined' && caveBossState && caveBossState.bossEnemy === en && caveBossState.phase === 'cutscene') return true;
		return false;
	}
	function update(en){
		if(!owns(en) || en.dead) return false;
		if(typeof COOP_GUEST !== 'undefined' && COOP_GUEST) return false;
		if(dormant(en)) return false;
		const S = en._mb || init(en);
		S.age++;
		S.anim.t++;
		// engagement: idle until you come close, give up if you run far away (never inside an arena that holds you)
		const detect = Math.max(720, (en.typeDef && en.typeDef.detectRange) || 900);
		const held = !!((typeof IS_SURVIVAL !== 'undefined' && IS_SURVIVAL) || (typeof IS_SANDBOX !== 'undefined' && IS_SANDBOX) || en.roomId != null);
		if(!S.engaged){
			if(held || dist(en) < detect) engage(en, S);
			else {
				if(META[S.boss].flier){ en.vx = (en.vx || 0) * 0.9; en.vy = 0; } else walk(en, S, 0);
				setAnim(S, ROWS.idle, 60, true);
				return true;
			}
		} else if(!held && dist(en) > detect * 1.9){ disengage(en, S); return true; }
		if(S.banner && --S.banner.t <= 0) S.banner = null;
		// living-wilds arena events keep running beside the new moveset
		if(typeof updateJungleMiniBoss === 'function' && (en.type === 'elderTreant' || en.type === 'stormRaptor')){ try { const keep = en._mb; updateJungleMiniBoss(en); en._mb = keep; } catch(e){} }
		hookMelee();
		// damage reduction: guard / ultimate armor / frost shell / frost plate — a staggered boss takes more instead
		const red = Math.max(S.guard > 0 ? 0.8 : 0, S.armor || 0, S.shell || 0, S.plate * 0.3);
		if(en.hp < S.lastHp && S.stun > 0) en.hp = S.lastHp - (S.lastHp - en.hp) * S.vuln;
		else if(en.hp < S.lastHp && red > 0) en.hp = S.lastHp - (S.lastHp - en.hp) * (1 - red);
		if(en.hp < S.lastHp - 1) S.hitFlash = 6;
		S.lastHp = en.hp;
		if(S.guard > 0) S.guard--;
		if(S.hitFlash > 0) S.hitFlash--;
		tickFx(en, S);
		PHASES[S.boss](en, S);
		if(S.phase === 1 && S.tier < 3 && en.hp < en.maxHp * 0.5){
			S.phase = 2; en.bossPhase = 2;
			banner(en, ENRAGE[S.boss]);
			if(EFXok()){ EFX.burst(ecx(en), ecy(en), S.el, 2.6); EFX.ring(ecx(en), en.y + en.h, 10, 240, S.el, 30, { flat: 0.3, width: 8 }); }
			shake(10, 18);
			S.rec = 0; S.cd = 10;
		}
		const fly = META[S.boss].flier;
		if(S.flash > 0) S.flash *= 0.86;
		if(S.darkT > 0){ S.darkT--; S.dark = Math.min(S.darkMax || 0.9, S.dark + 0.05); } else S.dark = Math.max(0, S.dark - 0.04);
		if(S.postureT > 0) S.postureT--; else S.posture = Math.max(0, S.posture - 0.25);
		if(S.stun > 0){
			S.stun--;
			S.atk = null; S.ripo = 0;
			if(fly){
				// grounded: it drops out of the sky and flaps on the floor
				en.vy = Math.min(14, (en.vy || 0) + 0.9); en.vx = (en.vx || 0) * 0.9;
				if(typeof moveEntityTile === 'function') moveEntityTile(en); else { en.x += en.vx; en.y += en.vy; }
				const fy = floorAt(ecx(en), en.y);
				if(en.y + en.h > fy){ en.y = fy - en.h; en.vy = 0; }
				en.baseY = en.y; en.flyOffset = 0;
				if(S.stun === 0){ blinkTo(en, S, pcx() + (rnd() < 0.5 ? -1 : 1) * 240, pcy() - 230); }
			} else walk(en, S, (en.vx || 0) * 0.8);
			if(S.anim.row !== ROWS.hurt || S.anim.t > S.anim.dur) setAnim(S, ROWS.hurt, 40, false);
			if(EFXok() && S.age % 9 === 0) EFX.sparks('light', ecx(en) + (rnd() - 0.5) * en.w * 0.6, en.y + 10, 2, { speed: 2 });
			if(S.stun === 0) S.vuln = 1;
			return true;
		}
		if(S.intro > 0){
			S.intro--;
			if(fly) hover(en, S); else walk(en, S, 0);
			return true;
		}
		if(S.atk){
			const a = S.atk; a.t++;
			let done = false;
			try { done = a.def.run(en, S, a); } catch(e){ console.warn('[minibosses]', S.boss, a.name, e); done = true; }
			if(PARRY_AT === sim() && a.def.blade && S.atk === a) parried(en, S);
			if(S.atk !== a) return true;      // a parry or clash ended it
			if(done) finish(en, S, a.def.rec);
			return true;
		}
		// between attacks: recover (punish window), then reposition, then pick
		if(S.rec > 0){
			S.rec--;
			if(fly) hover(en, S); else walk(en, S, (en.vx || 0) * 0.85);
			setAnim(S, fly ? ROWS.idle : ROWS.idle, fly ? 30 : 60, true);
			return true;
		}
		const st = STYLE[S.boss];
		if(fly){ hover(en, S); setAnim(S, ROWS.idle, 30, true); }
		else {
			const d = pcx() - ecx(en), ad = Math.abs(d);
			face(en);
			let vx = 0;
			if(ad > st.range + 40) vx = Math.sign(d) * st.spd * S.T.spd * (S.phase > 1 ? 1.4 : 1);
			else if(ad < st.range * 0.5 && st.back) vx = -Math.sign(d) * st.spd * st.back;
			walk(en, S, vx);
			setAnim(S, Math.abs(vx) > 0.3 ? ROWS.move : ROWS.idle, Math.abs(vx) > 0.3 ? 48 : 60, true);
		}
		if(--S.cd <= 0){
			const m = pick(en, S, MOVES[S.boss]);
			if(m) start(en, S, m); else S.cd = 20;
		}
		return true;
	}

	/* ================================================================== drawing the boss */
	function frameOf(en, S){
		const A = S.anim;
		if(en.dead) return [ROWS.death, Math.min(7, Math.floor((en.deathTimer || 0) / 9))];
		if(S.hitFlash > 3 && !S.atk) return [ROWS.hurt, 7 - S.hitFlash];
		const k = A.t / A.dur;
		return [A.row, A.loop ? Math.floor(k * 8) % 8 : Math.min(7, Math.floor(k * 8))];
	}
	function draw(en){
		if(!owns(en)) return false;
		if(en._jungleHidden || en._jungleDormant) return true;
		let S = en._mb;
		const boss = TYPES[en.necroType || en.type], tier = S ? S.tier : tierOf(en);
		const img = sheet(boss, tier);
		if(!img.complete || !img.naturalWidth) return false;      // the old drawing covers the moment while the sheet loads
		if(!S){
			// dormant / not yet fought: idle row, no state needed
			S = { anim: { row: ROWS.idle, dur: 70, t: (en._mbIdleT = (en._mbIdleT || 0) + 1), loop: true }, tier, boss, hitFlash: 0, atk: null };
		}
		const M = META[boss], [row, col] = frameOf(en, S);
		const s = en.h / M.bodyH;
		const camx = typeof camera !== 'undefined' ? camera.x : 0, camy = typeof camera !== 'undefined' ? camera.y : 0;
		const cx = ecx(en) - camx, feet = en.y + en.h - camy, cy = ecy(en) - camy;
		const dw = FRAME * s, dh = FRAME * s;
		const dy = M.flier ? cy - dh / 2 : feet - M.footY * s;
		ctx.save();
		// tier aura under the boss
		if(tier && EFXok() && !en.dead){
			const P = EFX.pal(M.el);
			ctx.globalCompositeOperation = 'lighter';
			const g = ctx.createRadialGradient(cx, feet - en.h * 0.4, 4, cx, feet - en.h * 0.4, en.w * (0.9 + tier * 0.25));
			g.addColorStop(0, EFX.rgba(tier >= 3 ? '#ff4a5e' : P.mid, 0.16 + tier * 0.06)); g.addColorStop(1, EFX.rgba(P.outer, 0));
			ctx.fillStyle = g; ctx.fillRect(cx - en.w * 2, feet - en.h * 1.6, en.w * 4, en.h * 2);
			ctx.globalCompositeOperation = 'source-over';
		}
		if(en.flash > 0 || S.hitFlash > 4) ctx.filter = 'brightness(1.9) saturate(0.6)';
		if(en.dead) ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (en.deathTimer || 0) - 70) / 60);
		if((en.facing || 1) === -1){ ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(img, col * FRAME, row * FRAME, FRAME, FRAME, -dw / 2, dy, dw, dh); }
		else ctx.drawImage(img, col * FRAME, row * FRAME, FRAME, FRAME, cx - dw / 2, dy, dw, dh);
		ctx.restore();
		// guard shimmer / armor
		if(EFXok() && S.guard > 0) EFX.warnCircle(ecx(en), ecy(en), en.w * 0.9, 1, 'ice', { flat: 1, alpha: 0.6 });
		if(EFXok() && (S.armor > 0 || S.shell > 0)) EFX.glow(ecx(en), ecy(en), en.w * 1.1, EFX.pal(M.el).core, 0.25);
		// name plate
		if(!en.dead){
			const title = (tier ? STARS[tier] + ' ' : '') + TITLES[boss][tier];
			ctx.save(); ctx.font = 'bold 13px Arial'; ctx.textAlign = 'center';
			const ty = (M.flier ? cy - dh * 0.36 : feet - en.h - 22);
			ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(title, cx, ty);
			ctx.fillStyle = TIER_COLOR[tier]; ctx.fillText(title, cx, ty);
			if(en._mb && en._mb.phase > 1){ ctx.font = 'bold 10px Arial'; ctx.fillStyle = '#ff8a8a'; ctx.strokeText('PHASE II', cx, ty - 14); ctx.fillText('PHASE II', cx, ty - 14); }
			ctx.restore();
		}
		return true;
	}
	function drawWorld(){
		if(typeof enemies === 'undefined') return;
		for(const en of enemies){
			if(!en || !en._mb) continue;
			if(en.dead){
				const S = en._mb;
				if(S.fx.length) S.fx.length = 0; S.banner = null; S.dark = 0; S.darkT = 0; S.flash = 0;
				for(const f of S.furn) if(f && !f.dead){ f.hp = 0; f.dead = true; f.deathTimer = 0; }
				continue;
			}
			try { drawFx(en, en._mb); } catch(e){}
			if(!(en._mb.dark > 0.05)) paintBanner(en);
		}
	}
	function paintBanner(en){
		const B = en._mb.banner;
		if(!B || typeof ctx === 'undefined' || typeof canvas === 'undefined') return;
		const a = Math.min(1, B.t / 20, (120 - B.t) / 12);
		ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.max(0, a);
		ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'center';
		ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(B.text, canvas.width / 2, canvas.height * 0.2);
		ctx.fillStyle = TIER_COLOR[en._mb.tier] === '#e8e8e8' ? '#ffe2a6' : TIER_COLOR[en._mb.tier]; ctx.fillText(B.text, canvas.width / 2, canvas.height * 0.2);
		ctx.restore();
	}


	/* ================================================================== the front layer (after the player): darkness, flashes, posture */
	function drawFront(){
		if(typeof enemies === 'undefined' || typeof ctx === 'undefined' || typeof canvas === 'undefined') return;
		const cam = typeof camera !== 'undefined' ? camera : { x: 0, y: 0 };
		let dark = 0, flash = 0, eyes = null;
		for(const en of enemies){
			const S = en && en._mb; if(!S || en.dead) continue;
			if(S.dark > dark){ dark = S.dark; eyes = en; }
			flash = Math.max(flash, S.flash || 0);
		}
		if(dark > 0.01){
			const c = ctx, W = canvas.width, H = canvas.height, px = pcx() - cam.x, py = pcy() - cam.y;
			c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
			// the dark, with a small circle of sight around you
			const g = c.createRadialGradient(px, py, 70, px, py, 260);
			g.addColorStop(0, 'rgba(4,6,14,0)'); g.addColorStop(1, 'rgba(4,6,14,' + dark + ')');
			c.fillStyle = g; c.fillRect(0, 0, W, H);
			// your magic lights the dark (light-kind energy far more)
			c.globalCompositeOperation = 'destination-out';
			for(const e of energy()){
				const r = (e.kind === 'light' ? 160 : 60) + e.r * 2, ex = e.x - cam.x, ey = e.y - cam.y;
				const h = c.createRadialGradient(ex, ey, 0, ex, ey, r); h.addColorStop(0, 'rgba(0,0,0,' + (e.kind === 'light' ? 0.95 : 0.6) * dark + ')'); h.addColorStop(1, 'rgba(0,0,0,0)');
				c.fillStyle = h; c.fillRect(ex - r, ey - r, r * 2, r * 2);
			}
			c.globalCompositeOperation = 'source-over';
			c.restore();
			// its eyes in the dark
			if(eyes && EFXok()){ const x = ecx(eyes) + eyes.facing * eyes.w * 0.22, y = eyes.y + eyes.h * 0.32; EFX.glow(x, y, 16, '#cfe6ff', 0.9 * dark); EFX.glow(x, y, 5, '#ffffff', dark); }
		}
		// effects that must show above the dark
		for(const en of enemies){
			const S = en && en._mb; if(!S || en.dead || !EFXok()) continue;
			for(const f of S.fx){
				if(!f.front) continue;
				if(f.k === 'tele'){ const p = Math.min(1, f.t / f.dur); if(f.shape === 'circle') EFX.warnCircle(f.x, f.y, f.r, p, f.el, { flat: 0.42 }); else if(f.shape === 'rect') EFX.warnRect(f.x, f.y, f.w, f.h, p, f.el); else EFX.warnLine(f.x0, f.y0, f.x1, f.y1, f.w, p, f.el); }
				else if(f.draw) f.draw(f, EFX, en, S);
			}
		}
		if(dark > 0.05) for(const en of enemies) if(en && en._mb && !en.dead && en._mb.dark > 0.05) paintBanner(en);
		if(flash > 0.02){ const c = ctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(220,235,255,' + Math.min(0.55, flash * 0.55) + ')'; c.fillRect(0, 0, canvas.width, canvas.height); c.restore(); }
		// the knight's posture under its health; the frost plate; a staggered boss's open window
		for(const en of enemies){
			const S = en && en._mb; if(!S || en.dead) continue;
			const x = ecx(en) - cam.x, y = en.y + en.h + 10 - cam.y, c = ctx;
			if(S.boss === 'knight' && (S.posture > 1 || S.plate > 0)){
				c.save();
				const w = 90;
				c.fillStyle = 'rgba(10,14,24,0.75)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
				const k = S.posture / 100;
				c.fillStyle = k > 0.75 ? (S.age % 10 < 5 ? '#ffffff' : '#ffd166') : '#ffcf5a'; c.fillRect(x - w / 2, y, w * k, 5);
				if(S.plate > 0){ c.fillStyle = 'rgba(160,230,255,0.85)'; c.fillRect(x - w / 2, y + 7, w * S.plate, 3); }
				c.font = 'bold 9px Arial'; c.textAlign = 'center'; c.fillStyle = '#ffe9a8'; c.fillText('POSTURE', x, y + 18);
				c.restore();
			}
			if(S.ripo > 0 && EFXok()){ EFX.glow(ecx(en) + en.facing * en.w * 0.4, ecy(en), 40, '#c4fcff', 0.35 + 0.2 * Math.sin(S.age * 0.3)); }
			if(S.stun > 0){ c.save(); c.font = 'bold 13px Arial'; c.textAlign = 'center'; c.fillStyle = S.age % 12 < 6 ? '#fff2a8' : '#ffffff'; c.fillText('⚔ OPEN', x, en.y - cam.y - 18); c.restore(); }
		}
	}

	/* ================================================================== tiers */
	// called by EliteVariants.apply for mini-bosses. opts.hp overrides the HP multiplier (Survival scales from its boss curve).
	function applyTier(en, tier, opts){
		opts = opts || {};
		tier = clamp(tier | 0, 0, 3);
		if(!owns(en) || (en._elite && en._elite.mb)) return en;
		const T = TIER[tier];
		if(!opts.visualOnly){
			const cx = ecx(en), feet = en.y + en.h, mid = ecy(en), fl = !!(en.typeDef && en.typeDef.flies);
			en.w = Math.round(en.w * T.size); en.h = Math.round(en.h * T.size);
			en.x = cx - en.w / 2; en.y = fl ? mid - en.h / 2 : feet - en.h; en.baseY = en.y;
			const hm = opts.hp != null ? opts.hp : T.hp;
			en.hp = en.maxHp = Math.round(en.maxHp * hm);
		}
		const boss = TYPES[en.necroType || en.type];
		en._elite = { mb: true, tier, title: ['', 'Alpha', 'Elder', 'Tyrant'][tier], stars: STARS[tier], dmg: T.dmg, atk: 1, spd: 1, gcd: 1, cd: 1, move: 1,
			split: false, echo: false, nova: false, enrage: false, color: TIER_COLOR[tier], el: META[boss].el, pendingSplit: [], waves: [], splitBudget: 0 };
		en._eliteName = TITLES[boss][tier];
		if(en._mb){ en._mb.tier = tier; en._mb.T = TIER[tier]; en._mb.key = TIER_KEYS[tier]; }
		sheet(boss, tier);
		return en;
	}

	// testing: make a mini-boss use a named attack now
	function debugAttack(en, name){
		if(!owns(en)) return false;
		const S = en._mb || init(en);
		if(!S.engaged) engage(en, S);
		S.intro = 0; S.rec = 0;
		const m = MOVES[S.boss].find(x => x.name === name);
		if(!m) return false;
		start(en, S, m); return true;
	}
	root.MiniBossKit = { owns, update, draw, drawWorld, drawFront, applyTier, prefetch, debugAttack, TYPES, TITLES, TIER, sheet, _moves: MOVES };
})(window);
